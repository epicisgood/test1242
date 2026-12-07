const questionPool = [
  {
    prompt: "Which outcome is most likely when the legislative and executive branches are controlled by opposing parties?",
    options: [
      "Legislative gridlock",
      "Abolition of judicial review",
      "Automatic passage of the president's agenda",
      "Suspension of federal elections"
    ]
  },
  {
    prompt: "What is the primary purpose of checks and balances in the U.S. Constitution?",
    options: [
      "To let one branch control all federal policy",
      "To prevent any one branch from becoming too powerful",
      "To give states authority over federal courts",
      "To remove Congress from the lawmaking process"
    ]
  },
  {
    prompt: "Which action is an example of Congress checking the executive branch?",
    options: [
      "The Senate confirms a presidential nominee",
      "A state court interprets a state constitution",
      "The president vetoes a bill",
      "A governor issues an executive order"
    ]
  },
  {
    prompt: "What does judicial review allow the Supreme Court to do?",
    options: [
      "Write the federal budget",
      "Appoint members of Congress",
      "Determine whether laws or government actions are constitutional",
      "Veto state elections"
    ]
  },
  {
    prompt: "Which principle divides governmental power between the national and state governments?",
    options: [
      "Federalism",
      "Popular sovereignty",
      "Judicial review",
      "Separation of powers"
    ]
  },
  {
    prompt: "A president rejects a bill passed by Congress. Which constitutional check is being used?",
    options: [
      "Judicial review",
      "The veto",
      "Impeachment",
      "Ratification"
    ]
  }
];

const questionContainer = document.querySelector("#questions");
const form = document.querySelector("#quiz-form");
const readingText = document.querySelector("#reading-text");
const answerApiUrl = "https://sat.pizzahost.net/api/personal/answer";
const submitButton = document.querySelector("#submit-button");
const statusMessage = document.querySelector("#form-status");
const answerCard = document.querySelector("#answer-card");
const answerContent = document.querySelector("#answer-content");

function addFreeResponseQuestion() {
  const card = document.createElement("section");
  card.className = "form-card question-card";

  const label = document.createElement("label");
  label.className = "question-title";
  label.htmlFor = "frq-response";
  label.textContent = "3. Briefly explain how checks and balances can limit the power of the federal government.";

  const response = document.createElement("textarea");
  response.id = "frq-response";
  response.className = "expandable-text";
  response.name = "frqResponse";
  response.rows = 1;
  response.wrap = "off";
  response.maxLength = 20000;
  response.placeholder = "Your answer";

  card.append(label, response);
  questionContainer.append(card);
}

function renderQuestions() {
  const shuffled = [...questionPool];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  questionContainer.replaceChildren();

  shuffled.slice(0, 3).forEach((question, questionIndex) => {
    const card = document.createElement("section");
    card.className = "form-card question-card";

    const title = document.createElement("h2");
    title.className = "question-title";
    title.id = `question-${questionIndex + 1}-title`;
    const questionNumber = questionIndex < 2 ? questionIndex + 1 : 4;
    title.textContent = `${questionNumber}. ${question.prompt}`;
    card.append(title);

    const options = document.createElement("div");
    options.className = "option-list";
    options.setAttribute("role", "radiogroup");
    options.setAttribute("aria-labelledby", title.id);

    question.options.forEach((option, optionIndex) => {
      const label = document.createElement("label");
      label.className = "option";

      const input = document.createElement("input");
      input.type = "radio";
      input.name = `question-${questionIndex + 1}`;
      input.value = String.fromCharCode(65 + optionIndex);

      const text = document.createElement("span");
      text.textContent = option;
      label.append(input, text);
      options.append(label);
    });

    card.append(options);
    questionContainer.append(card);

    if (questionIndex === 1) {
      addFreeResponseQuestion();
    }
  });
}

function displayAnswer(text) {
  answerContent.replaceChildren();
  text.split(/\r?\n/).filter(Boolean).forEach((line) => {
    const paragraph = document.createElement("p");
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    parts.forEach((part) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        const bold = document.createElement("strong");
        bold.textContent = part.slice(2, -2);
        paragraph.append(bold);
      } else {
        paragraph.append(document.createTextNode(part));
      }
    });
    answerContent.append(paragraph);
  });
  answerCard.hidden = false;
  answerCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
}
form.addEventListener("submit", async (event) => {
  event.preventDefault();

  submitButton.disabled = true;
  statusMessage.textContent = "Getting a response...";
  answerCard.hidden = true;

  try {
    const response = await fetch(answerApiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: readingText.value })
    });
    const result = await response.json().catch(() => null);

    if (!response.ok) {
      throw new Error(result && result.error || `The AI request failed (HTTP ${response.status}).`);
    }
    if (!result || typeof result.answer !== "string" || !result.answer.trim()) {
      throw new Error(result && result.error || "The answer service returned no answer.");
    }

    displayAnswer(result.answer);
    statusMessage.textContent = "";
  } catch (error) {
    statusMessage.textContent = error instanceof TypeError
      ? "Could not reach the answer service. Check your connection and the service's CORS settings."
      : error.message;
  } finally {
    submitButton.disabled = false;
  }
});

renderQuestions();
