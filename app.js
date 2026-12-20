(() => {
  "use strict";

  const RECORDS_KEY = "askback.records.v1";
  const SETTINGS_KEY = "askback.settings.v1";
  const app = document.getElementById("app");
  const engineBadge = document.getElementById("engine-badge");
  const settingsForm = document.getElementById("settings-form");
  const settingsStatus = document.getElementById("settings-status");
  const endpointInput = document.getElementById("settings-endpoint");
  const apiKeyInput = document.getElementById("settings-api-key");
  const modelInput = document.getElementById("settings-model");

  let records = loadRecords();
  let settings = loadSettings();
  let view = "home";
  let session = null;
  let rephraseToken = 0;

  const tagLookup = new Map(window.ASKBACK_STUCK_TAGS.map((tag) => [tag.value, tag]));
  const tagFromValue = (value) => tagLookup.get(value) || null;
  const questionFromId = (id) => window.ASKBACK_QUESTIONS.find((question) => question.id === id);

  function readStorage(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_error) {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (_error) {
      // The app remains usable when storage is blocked or unavailable.
    }
  }

  function loadRecords() {
    const saved = readStorage(RECORDS_KEY, []);
    return Array.isArray(saved) ? saved.filter((record) => record && typeof record === "object") : [];
  }

  function loadSettings() {
    const saved = readStorage(SETTINGS_KEY, {});
    if (!saved || typeof saved !== "object") return { endpoint: "", apiKey: "", model: "" };
    return {
      endpoint: typeof saved.endpoint === "string" ? saved.endpoint : "",
      apiKey: typeof saved.apiKey === "string" ? saved.apiKey : "",
      model: typeof saved.model === "string" ? saved.model : ""
    };
  }

  function escapeHTML(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function normalizeForMatch(value) {
    return String(value ?? "")
      .normalize("NFKC")
      .toLocaleLowerCase()
      .replace(/[\s\p{P}]+/gu, "");
  }

  function includesKeyword(text, keyword) {
    const normalizedText = normalizeForMatch(text);
    const normalizedKeyword = normalizeForMatch(keyword);
    return normalizedKeyword.length > 0 && normalizedText.includes(normalizedKeyword);
  }

  function matchesAnswerPoints(text, question) {
    return question.answerPoints.every((point) => point.keywords.some((keyword) => includesKeyword(text, keyword)));
  }

  function matchesCheckpoint(text, groups) {
    return groups.every((group) => group.some((keyword) => includesKeyword(text, keyword)));
  }

  function hasLLMSettings() {
    return Boolean(settings.endpoint.trim() && settings.apiKey.trim() && settings.model.trim());
  }

  function updateEngineBadge() {
    engineBadge.textContent = hasLLMSettings()
      ? "Engine: local rules + LLM rephrasing (your key)"
      : "Engine: local rule engine (no API key)";
  }

  function formatDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Unknown date";
    return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  }

  function formatDuration(seconds) {
    const safeSeconds = Math.max(0, Number(seconds) || 0);
    if (safeSeconds < 60) return `${safeSeconds}s`;
    const minutes = Math.floor(safeSeconds / 60);
    const remaining = safeSeconds % 60;
    return `${minutes}m ${remaining}s`;
  }

  function formatTag(value) {
    const tag = tagFromValue(value);
    return tag ? `${tag.value} · ${tag.label}` : "未标记 / Unspecified";
  }

  function saveRecords() {
    writeStorage(RECORDS_KEY, records);
  }

  function createSession(questionId) {
    return {
      questionId,
      stage: "attempt",
      startedAt: Date.now(),
      rounds: 0,
      hintsUsed: 0,
      currentLevel: 0,
      ladderFails: [0, 0, 0],
      assemblyFails: 0,
      stuckTag: "",
      selectedTriage: "",
      lastResponse: "",
      triageText: "",
      lastFeedback: "",
      validation: "",
      rephraseKey: "",
      rephrasedText: "",
      resultMessage: "",
      resultSolved: false,
      recordSaved: false
    };
  }

  function currentQuestion() {
    return session ? questionFromId(session.questionId) : null;
  }

  function startSession(questionId) {
    const question = questionFromId(questionId);
    if (!question) return;
    rephraseToken += 1;
    session = createSession(question.id);
    view = "session";
    render();
    app.focus();
  }

  function startLadder() {
    session.stage = "ladder";
    session.currentLevel = 0;
    session.hintsUsed = 1;
    session.ladderFails = [0, 0, 0];
    session.lastResponse = "";
    session.lastFeedback = "";
    session.validation = "";
    session.rephraseKey = "";
    session.rephrasedText = "";
    render();
  }

  function getLocalTutorText() {
    if (!session) return "";
    if (session.stage === "triage") return "Where exactly did you get stuck?";
    if (session.stage === "ladder") return currentQuestion().ladder[session.currentLevel].question;
    if (session.stage === "assembly") return "Now write the full answer in your own words, including every checkpoint you found.";
    return "";
  }

  function requestRephrase(localText) {
    if (!session || !hasLLMSettings() || !localText) return;
    const requestKey = `${session.stage}|${session.currentLevel}|${localText}`;
    if (session.rephraseKey === requestKey) return;
    session.rephraseKey = requestKey;
    session.rephrasedText = "";
    const token = ++rephraseToken;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8000);

    fetch(settings.endpoint.trim(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${settings.apiKey.trim()}`
      },
      body: JSON.stringify({
        model: settings.model.trim(),
        messages: [
          {
            role: "system",
            content: "Rephrase the provided tutor prompt as a Socratic question. Never reveal the answer or any checkpoint. Keep the meaning and language."
          },
          { role: "user", content: localText }
        ],
        temperature: 0.2
      }),
      signal: controller.signal
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload) => {
        const text = payload && payload.choices && payload.choices[0] && payload.choices[0].message
          ? payload.choices[0].message.content
          : "";
        if (token !== rephraseToken || !session || typeof text !== "string" || !text.trim()) return;
        session.rephrasedText = text.trim();
        render();
      })
      .catch(() => {
        // Keep the local question when the optional rephrasing request fails.
      })
      .finally(() => window.clearTimeout(timeout));
  }

  function tutorText(localText) {
    return session && session.rephrasedText && session.rephraseKey.endsWith(`|${localText}`)
      ? session.rephrasedText
      : localText;
  }

  function recordSession(solved) {
    if (!session || session.recordSaved) return;
    const question = currentQuestion();
    const endedAt = Date.now();
    const record = {
      id: `record-${endedAt}-${Math.random().toString(36).slice(2, 8)}`,
      questionId: question.id,
      questionStem: question.stem,
      date: new Date(endedAt).toISOString(),
      rounds: session.rounds,
      hintsUsed: session.hintsUsed,
      stuckTag: session.stuckTag || "",
      solved: Boolean(solved),
      seconds: Math.round((endedAt - session.startedAt) / 1000)
    };
    records = [record, ...records];
    saveRecords();
    session.recordSaved = true;
  }

  function finishSession(solved, message) {
    session.resultSolved = Boolean(solved);
    session.resultMessage = message;
    recordSession(solved);
    session.stage = "result";
    session.validation = "";
    rephraseToken += 1;
    render();
  }

  function advanceHint(manual) {
    if (!session || session.stage !== "ladder" || session.currentLevel >= 2) return;
    session.currentLevel += 1;
    session.hintsUsed += 1;
    session.ladderFails[session.currentLevel] = 0;
    session.lastResponse = "";
    session.validation = "";
    session.rephraseKey = "";
    session.rephrasedText = "";
    session.lastFeedback = manual ? "Let’s use a stronger hint and keep the checkpoint yours." : session.lastFeedback;
    render();
  }

  function handleAttempt(form) {
    const text = String(new FormData(form).get("attempt") || "").trim();
    session.validation = "";
    if (!text) {
      session.validation = "Write an attempt before submitting.";
      render();
      return;
    }
    if (matchesAnswerPoints(text, currentQuestion())) {
      session.rounds = 0;
      session.hintsUsed = 0;
      finishSession(true, "You found the full structure in your first attempt.");
      return;
    }
    session.rounds += 1;
    session.initialAttempt = text;
    session.stage = "triage";
    session.lastResponse = "";
    session.lastFeedback = "";
    render();
  }

  function handleTriage(form) {
    const data = new FormData(form);
    const freeText = String(data.get("triageText") || "").trim();
    session.stuckTag = freeText ? "" : session.selectedTriage;
    session.triageText = freeText;
    startLadder();
  }

  function handleLadder(form) {
    const text = String(new FormData(form).get("ladderAnswer") || "").trim();
    session.validation = "";
    if (!text) {
      session.validation = "Write what you think before checking the checkpoint.";
      render();
      return;
    }
    const level = session.currentLevel;
    const ladderStep = currentQuestion().ladder[level];
    session.rounds += 1;
    session.lastResponse = text;
    session.ladderFails[level] += 1;

    if (matchesCheckpoint(text, ladderStep.checkpointGroups)) {
      session.lastFeedback = "Good. You identified that checkpoint yourself.";
      if (level < 2) {
        advanceHint(false);
      } else {
        session.stage = "assembly";
        session.lastResponse = "";
        session.validation = "";
        session.rephraseKey = "";
        session.rephrasedText = "";
        render();
      }
      return;
    }

    session.lastFeedback = ladderStep.followUp;
    if (session.ladderFails[level] >= 2) {
      session.lastFeedback = `${ladderStep.followUp} We’ll move to the next hint level so you are not trapped here.`;
      if (level < 2) {
        advanceHint(false);
      } else {
        session.stage = "assembly";
        session.lastResponse = "";
        session.validation = "";
        session.rephraseKey = "";
        session.rephrasedText = "";
        render();
      }
      return;
    }
    render();
  }

  function handleAssembly(form) {
    const text = String(new FormData(form).get("assemblyAnswer") || "").trim();
    session.validation = "";
    if (!text) {
      session.validation = "Write the full answer before checking it.";
      render();
      return;
    }
    session.rounds += 1;
    session.assemblyFails += 1;
    session.lastResponse = text;
    if (matchesAnswerPoints(text, currentQuestion())) {
      finishSession(true, "Solved. You assembled every checkpoint yourself.");
      return;
    }
    if (session.assemblyFails < 2) {
      session.lastFeedback = "One or more answer points are still missing. Re-read the checkpoints and try once more.";
      render();
      return;
    }
    session.lastFeedback = "Here is the worked answer for your mistake book.";
    session.stage = "worked";
    render();
  }

  function chooseFinalTag(value) {
    if (!tagFromValue(value)) return;
    session.stuckTag = value;
    finishSession(false, "The worked answer is saved with your selected stuck point.");
  }

  function renderHome() {
    const cards = window.ASKBACK_QUESTIONS.map((question) => {
      const preview = question.stem.split("\n")[1] || question.stem;
      return `
        <article class="question-card">
          <div class="card-kicker">${escapeHTML(question.subject)} · ${escapeHTML(question.chapter)}</div>
          <h2>${escapeHTML(question.chapter)}</h2>
          <p class="stem-preview">${escapeHTML(preview)}</p>
          <p class="pitfall-line"><span>Pitfall</span> ${escapeHTML(question.pitfall)}</p>
          <button class="button button-primary" type="button" data-action="start-question" data-question-id="${escapeHTML(question.id)}">Start</button>
        </article>`;
    }).join("");

    const tagCounts = new Map();
    records.forEach((record) => {
      if (record.stuckTag && tagFromValue(record.stuckTag)) {
        tagCounts.set(record.stuckTag, (tagCounts.get(record.stuckTag) || 0) + 1);
      }
    });
    const recurring = [...tagCounts.entries()].find(([, count]) => count >= 2);
    const aggregate = [...tagCounts.entries()].sort((a, b) => b[1] - a[1]).map(([value, count]) => {
      const tag = tagFromValue(value);
      return `<span class="tag-stat">${escapeHTML(tag.value)} <strong>${count}</strong><small>${escapeHTML(tag.label)}</small></span>`;
    }).join("");

    const recordList = records.length
      ? records.map((record) => {
        const question = questionFromId(record.questionId);
        const title = question ? `${question.subject} · ${question.chapter}` : "Archived question";
        const stem = question ? question.stem : (record.questionStem || "");
        const status = record.solved ? "Solved" : "Unsolved";
        return `
          <li class="record-row">
            <div class="record-question">
              <strong>${escapeHTML(title)}</strong>
              <span>${escapeHTML(stem)}</span>
            </div>
            <div class="record-meta">
              <span>${escapeHTML(formatDate(record.date))}</span>
              <span>${escapeHTML(status)}</span>
              <span>Rounds ${Number(record.rounds) || 0}</span>
              <span>Hints ${Number(record.hintsUsed) || 0}</span>
              <span>${escapeHTML(formatTag(record.stuckTag))}</span>
            </div>
          </li>`;
      }).join("")
      : `<li class="empty-state">No sessions yet. Records appear here after your first attempt.</li>`;

    app.innerHTML = `
      <section class="home-view" aria-labelledby="home-title">
        <div class="intro-block">
          <p class="eyebrow">Socratic tutoring for wrong answers</p>
          <h1 id="home-title">Find the missing step.</h1>
          <p>AskBack keeps the answer out of reach until your own checkpoints are in place.</p>
          <p>Choose a demo question, make an attempt, and let each question back guide the next move.</p>
          <p>Your session ends as a mistake-book record you can use next time.</p>
        </div>
        <div class="question-grid">${cards}</div>
        <section class="mistake-book" aria-labelledby="mistake-book-title">
          <div class="section-heading">
            <div>
              <p class="eyebrow">Your local history</p>
              <h2 id="mistake-book-title">Mistake book</h2>
            </div>
            <button class="button button-quiet" type="button" data-action="clear-records" ${records.length ? "" : "disabled"}>Clear records</button>
          </div>
          ${recurring ? `<p class="recurring-note">Recurring stuck point: ${escapeHTML(recurring[0])} — next session starts by checking this first.</p>` : ""}
          ${aggregate ? `<div class="tag-stats" aria-label="Aggregate counts by tag">${aggregate}</div>` : ""}
          <ul class="record-list">${recordList}</ul>
        </section>
      </section>`;
  }

  function renderQuestionPanel(question) {
    return `
      <section class="question-panel">
        <div class="question-meta"><span>${escapeHTML(question.subject)}</span><span>${escapeHTML(question.chapter)}</span></div>
        <p class="question-stem">${escapeHTML(question.stem)}</p>
        <p class="gloss"><span>EN gloss</span> ${escapeHTML(question.glossEN)}</p>
      </section>`;
  }

  function renderMessage(kind, text, level) {
    const label = kind === "tutor" ? "Tutor asks" : "You wrote";
    const pill = kind === "tutor" && Number.isInteger(level)
      ? `<span class="hint-pill">Hint ${level + 1}/3</span>`
      : "";
    return `
      <article class="message ${kind}">
        <div class="message-meta"><span class="message-label">${label}</span>${pill}</div>
        <p>${escapeHTML(text)}</p>
      </article>`;
  }

  function renderProgress(active) {
    return `<div class="progress-wrap" aria-label="Checkpoint progress">
      <span class="progress-label">Checkpoints</span>
      <span class="progress-dots">${[0, 1, 2].map((index) => `<span class="progress-dot ${index < active ? "is-active" : ""}" aria-label="${index < active ? "Complete" : "Upcoming"} checkpoint ${index + 1}"></span>`).join("")}</span>
    </div>`;
  }

  function renderValidation() {
    return session && session.validation ? `<p class="form-status error" role="alert">${escapeHTML(session.validation)}</p>` : "";
  }

  function renderAttempt(question) {
    return `
      <section class="session-step">
        <div class="step-heading"><span class="step-number">Step 0</span><h2>Attempt</h2></div>
        <p class="step-copy">Try the question before asking for a hint. Your first answer can be incomplete.</p>
        <form data-form="attempt" class="response-form">
          <label for="attempt-input">Write your attempt (or say where you got stuck)</label>
          <textarea id="attempt-input" name="attempt" rows="6" placeholder="Write what you know so far"></textarea>
          <div class="form-actions">
            <button class="button button-primary" type="submit">Submit attempt</button>
            <button class="button button-secondary" type="button" data-action="start-questioning">I'm stuck — start questioning</button>
          </div>
          ${renderValidation()}
        </form>
      </section>`;
  }

  function renderTriage() {
    const localText = getLocalTutorText();
    requestRephrase(localText);
    const triageOptions = [
      ["方法不对", "I don't know where to start"],
      ["概念不清", "I know the idea, not the steps"],
      ["计算失误", "I did the steps, answer feels wrong"]
    ];
    return `
      <section class="session-step">
        <div class="step-heading"><span class="step-number">Step 1</span><h2>Locate the stuck point</h2></div>
        <div class="dialogue-column">
          ${renderMessage("tutor", tutorText(localText))}
          ${session.initialAttempt ? renderMessage("student", session.initialAttempt) : ""}
        </div>
        <form data-form="triage" class="response-form">
          <fieldset class="chip-fieldset">
            <legend>Quick reply</legend>
            <div class="chip-list">${triageOptions.map(([value, label]) => `<button type="button" class="reply-chip ${session.selectedTriage === value ? "is-selected" : ""}" data-action="triage-chip" data-tag="${escapeHTML(value)}">${escapeHTML(label)}</button>`).join("")}</div>
          </fieldset>
          <label for="triage-text">Or tell me in your own words</label>
          <textarea id="triage-text" name="triageText" rows="3" placeholder="This will stay untagged in the mistake book">${escapeHTML(session.triageText)}</textarea>
          <div class="form-actions">
            <button class="button button-primary" type="submit">Continue to hints</button>
          </div>
          ${renderValidation()}
        </form>
      </section>`;
  }

  function renderLadder() {
    const level = session.currentLevel;
    const step = currentQuestion().ladder[level];
    const localText = step.question;
    requestRephrase(localText);
    return `
      <section class="session-step">
        <div class="step-heading"><span class="step-number">Step 2</span><h2>Checkpoint ladder</h2></div>
        ${renderProgress(level)}
        <div class="dialogue-column">
          ${renderMessage("tutor", tutorText(localText), level)}
          ${session.lastResponse ? renderMessage("student", session.lastResponse) : ""}
          ${session.lastFeedback ? `<p class="tutor-feedback">${escapeHTML(session.lastFeedback)}</p>` : ""}
        </div>
        <form data-form="ladder" class="response-form">
          <label for="ladder-input">Answer this checkpoint</label>
          <textarea id="ladder-input" name="ladderAnswer" rows="5" placeholder="Put the checkpoint into your own words">${escapeHTML(session.lastResponse)}</textarea>
          <div class="form-actions">
            <button class="button button-primary" type="submit">Check this checkpoint</button>
            ${level < 2 ? `<button class="button button-secondary" type="button" data-action="stronger-hint">Show me a stronger hint</button>` : ""}
          </div>
          ${renderValidation()}
        </form>
      </section>`;
  }

  function renderAssembly() {
    const localText = getLocalTutorText();
    requestRephrase(localText);
    return `
      <section class="session-step">
        <div class="step-heading"><span class="step-number">Step 3</span><h2>Final assembly</h2></div>
        ${renderProgress(3)}
        <div class="dialogue-column">
          ${renderMessage("tutor", tutorText(localText))}
          ${session.lastResponse ? renderMessage("student", session.lastResponse) : ""}
          ${session.lastFeedback ? `<p class="tutor-feedback">${escapeHTML(session.lastFeedback)}</p>` : ""}
        </div>
        <form data-form="assembly" class="response-form">
          <label for="assembly-input">Write the full answer</label>
          <textarea id="assembly-input" name="assemblyAnswer" rows="8" placeholder="Assemble every checkpoint in one answer">${escapeHTML(session.lastResponse)}</textarea>
          <div class="form-actions"><button class="button button-primary" type="submit">Check full answer</button></div>
          ${renderValidation()}
        </form>
      </section>`;
  }

  function renderWorkedAnswer() {
    const question = currentQuestion();
    const tagNextStep = session.stuckTag
      ? `<p class="existing-tag">Stuck point already tagged as <strong>${escapeHTML(formatTag(session.stuckTag))}</strong>.</p><button class="button button-primary" type="button" data-action="save-worked">Save as unsolved record</button>`
      : `<fieldset class="tag-fieldset"><legend>Pick the stuck-point tag</legend><div class="tag-choice-list">${window.ASKBACK_STUCK_TAGS.map((tag) => `<button class="tag-choice" type="button" data-action="choose-tag" data-tag="${escapeHTML(tag.value)}"><span>${escapeHTML(tag.value)}</span><small>${escapeHTML(tag.label)}</small></button>`).join("")}</div></fieldset>`;
    return `
      <section class="session-step worked-answer">
        <div class="step-heading"><span class="step-number">Review</span><h2>Worked answer</h2></div>
        <p class="step-copy">Your answer missed a checkpoint twice. Read the reference, then name the stuck point that should start your next attempt.</p>
        <div class="answer-points">
          ${question.answerPoints.map((point, index) => `<p><strong>${index + 1}</strong>${escapeHTML(point.text)}</p>`).join("")}
        </div>
        <div class="reference-block"><p><strong>Source</strong>${escapeHTML(question.source)}</p><p><strong>Exam note</strong>${escapeHTML(question.examNote)}</p></div>
        <div class="worked-next-step">${tagNextStep}</div>
      </section>`;
  }

  function renderResult() {
    const question = currentQuestion();
    const solved = session.resultSolved;
    const status = solved ? "Solved" : "Unsolved";
    return `
      <section class="result-card ${solved ? "is-solved" : "is-unsolved"}" aria-labelledby="result-title">
        <p class="eyebrow">Session complete</p>
        <h2 id="result-title">${escapeHTML(status)}</h2>
        <p class="result-message">${escapeHTML(session.resultMessage)}</p>
        <dl class="summary-grid">
          <div><dt>Rounds</dt><dd>${session.rounds}</dd></div>
          <div><dt>Hints used</dt><dd>${session.hintsUsed}</dd></div>
          <div><dt>Time</dt><dd>${formatDuration(Math.round((Date.now() - session.startedAt) / 1000))}</dd></div>
          <div><dt>Stuck point</dt><dd>${escapeHTML(formatTag(session.stuckTag))}</dd></div>
        </dl>
        <p class="pitfall-reminder"><strong>Pitfall reminder</strong>${escapeHTML(question.pitfall)}</p>
        <div class="form-actions">
          <button class="button button-primary" type="button" data-action="home">Back to questions</button>
          <button class="button button-secondary" type="button" data-action="retry-question" data-question-id="${escapeHTML(question.id)}">Retry this question</button>
        </div>
      </section>`;
  }

  function renderSession() {
    const question = currentQuestion();
    if (!question) {
      view = "home";
      render();
      return;
    }
    let content = "";
    if (session.stage === "attempt") content = renderAttempt(question);
    if (session.stage === "triage") content = renderTriage();
    if (session.stage === "ladder") content = renderLadder();
    if (session.stage === "assembly") content = renderAssembly();
    if (session.stage === "worked") content = renderWorkedAnswer();
    if (session.stage === "result") content = renderResult();

    app.innerHTML = `
      <section class="session-view" aria-labelledby="session-title">
        <div class="session-topline">
          <button class="back-link" type="button" data-action="home">← Back to questions</button>
          <span class="session-engine">Local checkpoints stay in control</span>
        </div>
        <h1 id="session-title" class="visually-hidden">${escapeHTML(question.subject)} ${escapeHTML(question.chapter)}</h1>
        ${renderQuestionPanel(question)}
        ${content}
      </section>`;
  }

  function render() {
    updateEngineBadge();
    if (view === "home") renderHome();
    else renderSession();
  }

  function handleClick(event) {
    const actionTarget = event.target.closest("[data-action]");
    if (!actionTarget) return;
    const action = actionTarget.dataset.action;
    if (action === "home") {
      rephraseToken += 1;
      view = "home";
      session = null;
      render();
      app.focus();
      return;
    }
    if (action === "start-question" || action === "retry-question") {
      startSession(actionTarget.dataset.questionId);
      return;
    }
    if (action === "clear-records") {
      records = [];
      saveRecords();
      render();
      return;
    }
    if (action === "start-questioning") {
      session.rounds = 0;
      session.stage = "triage";
      session.initialAttempt = "";
      session.lastFeedback = "";
      session.validation = "";
      render();
      return;
    }
    if (action === "triage-chip") {
      session.selectedTriage = actionTarget.dataset.tag || "";
      session.triageText = "";
      session.validation = "";
      render();
      return;
    }
    if (action === "stronger-hint") {
      advanceHint(true);
      return;
    }
    if (action === "choose-tag") {
      chooseFinalTag(actionTarget.dataset.tag || "");
      return;
    }
    if (action === "save-worked") {
      finishSession(false, "The worked answer is saved so you can revisit this stuck point.");
    }
  }

  function handleSubmit(event) {
    if (event.target === settingsForm) {
      event.preventDefault();
      settings = {
        endpoint: endpointInput.value.trim(),
        apiKey: apiKeyInput.value,
        model: modelInput.value.trim()
      };
      rephraseToken += 1;
      writeStorage(SETTINGS_KEY, settings);
      updateEngineBadge();
      settingsStatus.textContent = "Saved.";
      if (session) {
        session.rephraseKey = "";
        session.rephrasedText = "";
        render();
      }
      return;
    }
    const form = event.target.closest("form[data-form]");
    if (!form || !session) return;
    event.preventDefault();
    const formType = form.dataset.form;
    if (formType === "attempt") handleAttempt(form);
    if (formType === "triage") handleTriage(form);
    if (formType === "ladder") handleLadder(form);
    if (formType === "assembly") handleAssembly(form);
  }

  function initializeSettingsForm() {
    endpointInput.value = settings.endpoint;
    apiKeyInput.value = settings.apiKey;
    modelInput.value = settings.model;
    settingsForm.addEventListener("submit", handleSubmit);
  }

  app.addEventListener("click", handleClick);
  app.addEventListener("submit", handleSubmit);
  initializeSettingsForm();
  render();
})();
