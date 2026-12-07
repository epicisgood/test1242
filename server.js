const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const host = "127.0.0.1";
const port = Number(process.env.PORT || 3000);
const root = __dirname;

function loadEnvironmentFile() {
  let contents;
  try {
    contents = fs.readFileSync(path.join(root, ".env"), "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return;
    throw error;
  }

  for (const line of contents.split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match || process.env[match[1]] !== undefined) continue;

    let value = match[2];
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    } else {
      value = value.replace(/\s+#.*$/, "");
    }
    process.env[match[1]] = value;
  }
}

loadEnvironmentFile();
const apiKey = process.env.OpenRouterApiKey;
const siteUrl = process.env.OPENROUTER_SITE_URL || `http://${host}:${port}`;
const siteName = process.env.OPENROUTER_SITE_NAME || "Reading Quiz Demo";
const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".ttf": "font/ttf"
};
const maxBodyBytes = 64 * 1024;
const maxTextLength = 20000;

function sendJson(response, statusCode, data) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  response.end(JSON.stringify(data));
}

function readRequestBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    let settled = false;
    request.setEncoding("utf8");
    request.on("data", (chunk) => {
      if (settled) return;
      body += chunk;
      if (Buffer.byteLength(body, "utf8") > maxBodyBytes) {
        settled = true;
        reject(Object.assign(new Error("Request body is too large."), { statusCode: 413 }));
        request.resume();
      }
    });
    request.on("end", () => {
      if (!settled) resolve(body);
    });
    request.on("error", (error) => {
      if (!settled) reject(error);
    });
  });
}

async function getOpenRouterAnswer(text) {
  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "HTTP-Referer": siteUrl,
      "X-Title": siteName,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: "openai/gpt-4o",
      messages: [
        {
          role: "system",
          content: [
            "Answer all of the questions in the user's pasted text.",
            "Use only information supported by the question and its choices.",
            "Return a concise numbered Markdown answer like `1. **A** — explanation.`",
            "Sometimes It will not be a multiple-choice question and you must provide a short and simple response for example: 1. Veto Power."
          ].join(" ")
        },
        { role: "user", content: text }
      ],
      max_tokens: 1024,
      temperature: 0.2
    }),
    signal: AbortSignal.timeout(30000)
  });
  const result = await response.json().catch(() => null);

  if (!response.ok) {
    const detail = result && result.error && result.error.message;
    throw new Error(detail || `OpenRouter returned HTTP ${response.status}.`);
  }

  const content = result && result.choices && result.choices[0]
    && result.choices[0].message && result.choices[0].message.content;
  const answer = typeof content === "string"
    ? content.trim()
    : Array.isArray(content)
      ? content.map((part) => typeof part.text === "string" ? part.text : "").join("").trim()
      : "";
  if (!answer) {
    throw new Error("OpenRouter did not return a text response.");
  }
  return answer;
}

async function handleAnswer(request, response) {
  if (request.method !== "POST") {
    return sendJson(response, 405, { error: "Use POST for this endpoint." });
  }
  if (!apiKey) {
    return sendJson(response, 503, { error: "OpenRouter is not configured. Set OpenRouterApiKey in .env and restart the server." });
  }

  let payload;
  try {
    payload = JSON.parse(await readRequestBody(request));
  } catch (error) {
    if (error.statusCode) return sendJson(response, error.statusCode, { error: error.message });
    return sendJson(response, 400, { error: "Request body must be valid JSON." });
  }

  if (!payload || typeof payload.text !== "string" || !payload.text.trim()) {
    return sendJson(response, 400, { error: "Paste some text before requesting an answer." });
  }
  if (payload.text.length > maxTextLength) {
    return sendJson(response, 413, { error: `Text must be ${maxTextLength.toLocaleString()} characters or fewer.` });
  }

  try {
    const answer = await getOpenRouterAnswer(payload.text.trim());
    return sendJson(response, 200, { answer });
  } catch (error) {
    console.error("OpenRouter request failed:", error.message);
    return sendJson(response, 502, { error: "OpenRouter could not generate a response. Check the server log and try again." });
  }
}

function serveStatic(request, response) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, `http://${host}:${port}`).pathname);
  } catch {
    response.writeHead(400);
    return response.end("Invalid URL");
  }
  const relativePath = pathname === "/" ? "index.html" : pathname.slice(1);
  const filePath = path.resolve(root, relativePath);

  if (filePath !== root && !filePath.startsWith(`${root}${path.sep}`)) {
    response.writeHead(403);
    return response.end("Forbidden");
  }

  fs.readFile(filePath, (error, contents) => {
    if (error) {
      response.writeHead(error.code === "ENOENT" ? 404 : 500);
      return response.end(error.code === "ENOENT" ? "Not found" : "Unable to read file");
    }

    response.writeHead(200, {
      "Content-Type": mimeTypes[path.extname(filePath).toLowerCase()] || "application/octet-stream",
      "X-Content-Type-Options": "nosniff"
    });
    response.end(request.method === "HEAD" ? undefined : contents);
  });
}

const server = http.createServer((request, response) => {
  if (request.url === "/api/answer") {
    return handleAnswer(request, response);
  }
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" });
    return response.end("Method not allowed");
  }
  return serveStatic(request, response);
});

server.listen(port, host, () => {
  console.log(`Quiz demo running at http://${host}:${port}`);
  if (!apiKey) console.warn("OpenRouter is not configured. Set OpenRouterApiKey in .env to enable AI responses.");
});
