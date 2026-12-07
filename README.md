# Reading quiz demo

A local quiz demo using the supplied banner and bundled Roboto fonts. It is independent and not affiliated with Google. The Roboto font files and their SIL Open Font License are in `assets`.

## Run locally

Requires Node.js 18 or newer. From this folder, run:

```powershell
npm start
```

Then open http://127.0.0.1:3000.

The page displays three randomly selected multiple-choice questions and one optional free-response question. Their answers are optional. Paste a multiple-choice question into the final field to request an AI response.

## Configure OpenRouter

Set `OpenRouterApiKey` in the ignored `.env` file:

```text
OpenRouterApiKey=your_openrouter_api_key
```

The key is read only by the local server and is never included in browser code. Pasted question text is sent to OpenRouter using the `openai/gpt-4o` model when Submit is used; avoid pasting sensitive information. You can optionally set `OPENROUTER_SITE_URL` and `OPENROUTER_SITE_NAME` for the request attribution headers.
