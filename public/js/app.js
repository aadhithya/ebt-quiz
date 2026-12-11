import {
  CLEAR_STREAK,
  EXAM,
  STATES,
  buildMock,
  finishMock,
  freshProgress,
  generalQuestions,
  isMistake,
  mostMissed,
  normalise,
  pool,
  recordAnswer,
  shuffle,
  stateQuestions,
  toggleBookmark,
  topicOf,
  topicStats,
} from "./core.js";

const STORAGE_KEY = "ebt-progress";
const main = document.querySelector("main");

let questions = [];
let topics = null;
const explanations = {}; // language -> question id -> text
let byId = new Map();
let progress = load();
let session = null; // the practice run on screen
let timer = null;
let keys = {}; // keyboard shortcuts of the current screen

function load() {
  try {
    return normalise(JSON.parse(localStorage.getItem(STORAGE_KEY)));
  } catch {
    return freshProgress();
  }
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    document.querySelector("#warning").hidden = false;
  }
}

// Build an element. Text is always set as text, never parsed as HTML.
function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else if (value !== false && value !== null && value !== undefined) {
      node.setAttribute(key, value === true ? "" : value);
    }
  }
  node.append(...children.flat().filter((c) => c !== null && c !== false && c !== undefined));
  return node;
}

const percent = (value) => `${Math.round(value * 100)}%`;
const myState = () => progress.settings.state;
const myPool = () => pool(questions, myState());
const label = (q) => (q.state ? `${STATES[q.state]} ${q.number}` : `Question ${q.number}`);

function applyTheme() {
  document.documentElement.dataset.theme = progress.settings.theme;
}

// ---------- screens ----------

function tile(href, title, detail) {
  return h("a", { class: "card tile", href }, h("strong", {}, title), h("span", {}, detail));
}

function home() {
  const all = myPool();
  const seen = all.filter((q) => progress.stats[q.id]).length;
  const wrong = all.filter((q) => isMistake(progress.stats[q.id])).length;
  const marked = all.filter((q) => progress.bookmarks.includes(q.id)).length;
  const last = progress.mocks.at(-1);
  return [
    h("h1", {}, "Einbürgerungstest trainer"),
    h(
      "p",
      { class: "muted" },
      `${STATES[myState()]} · ${seen} of ${all.length} questions practised`,
    ),
    h("progress", { max: all.length, value: seen, "aria-label": "Questions practised" }),
    h(
      "div",
      { class: "grid" },
      tile("#/practice/all", "All 300 in order", "Pick up where you left off"),
      tile("#/practice/state", `${STATES[myState()]} questions`, "The 10 for your state"),
      tile(
        "#/mock",
        progress.activeMock ? "Resume mock test" : "Mock test",
        last ? `Last result: ${last.score}/${last.total}` : "33 questions, 60 minutes",
      ),
      tile("#/practice/mistakes", "Mistakes", `${wrong} to practise again`),
      tile("#/practice/bookmarks", "Bookmarks", `${marked} saved`),
      tile("#/stats", "Statistics", "Find your weak areas"),
    ),
  ];
}

const SESSIONS = {
  all: { title: "All 300 in order", ids: () => generalQuestions(questions) },
  state: { title: "State questions", ids: () => stateQuestions(questions, myState()) },
  mistakes: {
    title: "Mistakes",
    ids: () => shuffle(myPool().filter((q) => isMistake(progress.stats[q.id]))),
    empty: `Nothing to repeat. A missed question appears here until you answer it correctly ${CLEAR_STREAK} times in a row.`,
  },
  bookmarks: {
    title: "Bookmarks",
    ids: () => myPool().filter((q) => progress.bookmarks.includes(q.id)),
    empty: "No bookmarks yet. Use the ☆ button on any question.",
  },
  topic: {
    title: "Topic practice",
    ids: (key) => myPool().filter((q) => topicOf(q, topics) === key),
    empty: "No questions in this topic.",
  },
};

function startSession(route, kind, arg) {
  const spec = SESSIONS[kind];
  const ids = spec.ids(arg).map((q) => q.id);
  const resumable = kind === "all" || kind === "state";
  const index = resumable ? Math.max(0, ids.indexOf(progress.cursor[kind])) : 0;
  const title = kind === "topic" ? (topics.labels[arg] ?? spec.title) : spec.title;
  return { route, kind, title, ids, index, chosen: {}, resumable, empty: spec.empty };
}

function goTo(index) {
  session.index = Math.min(Math.max(index, 0), session.ids.length - 1);
  if (session.resumable) {
    progress.cursor[session.kind] = session.ids[session.index];
    save();
  }
  render();
}

function explanation(q) {
  const language = progress.settings.explain;
  const text = explanations[language]?.[q.id];
  if (!text) return null;
  const choice = (code, name) =>
    h(
      "button",
      {
        "aria-pressed": String(language === code),
        onclick: () => {
          progress.settings.explain = code;
          save();
          render({ keepScroll: true });
        },
      },
      name,
    );
  return h(
    "section",
    { class: "explanation" },
    h("header", {}, h("h3", {}, "Explanation"), choice("en", "English"), choice("de", "Deutsch")),
    h("p", { lang: language }, text),
  );
}

function questionCard(q, { chosen, reveal, onChoose }) {
  const marked = progress.bookmarks.includes(q.id);
  const mark = () => {
    toggleBookmark(progress, q.id);
    save();
    render({ keepScroll: true });
  };
  keys.b = mark;
  const options = q.options.map((text, i) => {
    let state = chosen === i ? "chosen" : "";
    let note = null;
    if (reveal && i === q.correct) [state, note] = ["right", "✓ Correct"];
    else if (reveal && chosen === i) [state, note] = ["wrong", "✗ Your answer"];
    if (onChoose) keys[String(i + 1)] = () => onChoose(i);
    return h(
      "button",
      {
        class: `option ${state}`,
        lang: "de",
        disabled: !onChoose,
        "aria-pressed": String(chosen === i),
        onclick: () => onChoose(i),
      },
      h("span", { class: "key", "aria-hidden": "true" }, String(i + 1)),
      h("span", { class: "text" }, text),
      note && h("span", { class: "note", lang: "en" }, note),
    );
  });
  return h(
    "article",
    { class: "card question" },
    h(
      "header",
      {},
      h("span", { class: "muted" }, `${label(q)} · ${topics.labels[topicOf(q, topics)]}`),
      h(
        "button",
        { class: "star", "aria-pressed": String(marked), onclick: mark },
        marked ? "★ Bookmarked" : "☆ Bookmark",
      ),
    ),
    h("h2", { lang: "de" }, q.question),
    q.image && h("img", { src: q.image, alt: "Illustration for this question" }),
    h("div", { class: "options" }, options),
    reveal && explanation(q),
  );
}

function pager(index, count, go, extra) {
  keys.ArrowLeft = () => index > 0 && go(index - 1);
  keys.ArrowRight = () => index < count - 1 && go(index + 1);
  return h(
    "nav",
    { class: "pager" },
    h("button", { disabled: index === 0, onclick: () => go(index - 1) }, "← Back"),
    extra,
    h("button", { disabled: index === count - 1, onclick: () => go(index + 1) }, "Next →"),
  );
}

function overview(ids, current, classFor, go) {
  return h(
    "div",
    { class: "dots" },
    ids.map((id, i) =>
      h(
        "button",
        {
          class: `dot ${classFor(id)}`,
          "aria-current": i === current ? "true" : null,
          "aria-label": `Go to ${label(byId.get(id))}`,
          onclick: () => go(i),
        },
        String(i + 1),
      ),
    ),
  );
}

function practice() {
  if (!session.ids.length) {
    return [h("h1", {}, session.title), h("p", { class: "card" }, session.empty)];
  }
  const { ids, index, chosen } = session;
  const q = byId.get(ids[index]);
  const answered = chosen[q.id] !== undefined;
  const choose = (i) => {
    if (chosen[q.id] !== undefined) return;
    chosen[q.id] = i;
    recordAnswer(progress, q.id, i === q.correct);
    save();
    render({ keepScroll: true });
  };
  const dotClass = (id) => {
    const s = progress.stats[id];
    if (!s) return "";
    return s.streak > 0 ? "right" : "wrong";
  };
  return [
    h("h1", {}, session.title),
    h("p", { class: "muted" }, `${index + 1} of ${ids.length}`),
    questionCard(q, {
      chosen: chosen[q.id],
      reveal: answered,
      onChoose: answered ? null : choose,
    }),
    pager(index, ids.length, goTo),
    h("details", {}, h("summary", {}, "Jump to a question"), overview(ids, index, dotClass, goTo)),
  ];
}

// ---------- mock test ----------

const remaining = () =>
  Math.max(0, EXAM.minutes * 60 - Math.floor((Date.now() - progress.activeMock.startedAt) / 1000));

const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

function submitMock() {
  finishMock(progress, byId, Date.now());
  save();
  location.hash = `#/result/${progress.mocks.length - 1}`;
}

function mockScreen() {
  const mock = progress.activeMock;
  if (!mock) {
    const start = () => {
      progress.activeMock = {
        ids: buildMock(questions, myState()),
        answers: {},
        index: 0,
        startedAt: Date.now(),
      };
      save();
      render();
    };
    return [
      h("h1", {}, "Mock test"),
      h(
        "div",
        { class: "card" },
        h(
          "p",
          {},
          `Like the real test: ${EXAM.general} general questions and ${EXAM.regional} for ${STATES[myState()]}, in ${EXAM.minutes} minutes. No feedback until you hand in.`,
        ),
        h(
          "p",
          {},
          `Pass mark: ${EXAM.passNaturalisation} correct for naturalisation (Einbürgerungstest), ${EXAM.passOrientation} for the orientation course test (Leben in Deutschland).`,
        ),
        h("button", { class: "primary", onclick: start }, "Start mock test"),
      ),
    ];
  }
  if (remaining() === 0) {
    submitMock();
    return [];
  }
  const { ids, answers } = mock;
  const index = Math.min(Math.max(mock.index, 0), ids.length - 1);
  const q = byId.get(ids[index]);
  const go = (i) => {
    mock.index = i;
    save();
    render();
  };
  const choose = (i) => {
    answers[q.id] = i;
    save();
    render({ keepScroll: true });
  };
  const done = Object.keys(answers).length;
  const handIn = () => {
    const open = ids.length - done;
    if (!open || confirm(`${open} questions are unanswered. Hand in anyway?`)) submitMock();
  };
  const cancel = () => {
    if (!confirm("Discard this mock test? It will not be saved.")) return;
    progress.activeMock = null;
    save();
    render();
  };
  const time = h("strong", { class: "clock", role: "timer" }, clock(remaining()));
  timer = setInterval(() => {
    time.textContent = clock(remaining());
    if (remaining() === 0) submitMock();
  }, 1000);
  return [
    h("h1", {}, "Mock test"),
    h("p", { class: "status" }, `${index + 1} of ${ids.length} · ${done} answered · `, time),
    questionCard(q, { chosen: answers[q.id], reveal: false, onChoose: choose }),
    pager(index, ids.length, go, h("button", { class: "primary", onclick: handIn }, "Hand in")),
    overview(ids, index, (id) => (answers[id] === undefined ? "" : "chosen"), go),
    h("button", { class: "link", onclick: cancel }, "Discard test"),
  ];
}

function result(n) {
  const mock = progress.mocks[n];
  if (!mock?.ids) return [h("h1", {}, "Result not found")];
  const passed = mock.score >= EXAM.passNaturalisation;
  let verdict = "Not passed";
  if (passed) verdict = "Passed";
  else if (mock.score >= EXAM.passOrientation) {
    verdict = "Passed Leben in Deutschland, not the naturalisation mark";
  }
  const missed = mock.ids.filter((id) => mock.answers[id] !== byId.get(id)?.correct);
  const view = [
    h("h1", {}, "Mock test result"),
    h(
      "div",
      { class: `card score ${passed ? "right" : "wrong"}` },
      h("strong", {}, `${mock.score} / ${mock.total}`),
      h("span", {}, verdict),
      h("span", { class: "muted" }, `Time used: ${clock(mock.seconds)}`),
    ),
    h("a", { class: "button primary", href: "#/mock" }, "New mock test"),
    h("h2", {}, missed.length ? `Review ${missed.length} missed` : "Nothing missed"),
    missed
      .filter((id) => byId.has(id))
      .map((id) => questionCard(byId.get(id), { chosen: mock.answers[id], reveal: true })),
  ];
  delete keys.b; // with several cards on screen the shortcut would be ambiguous
  return view;
}

// ---------- statistics and settings ----------

function stats() {
  const all = myPool();
  const rows = topicStats(all, topics, progress);
  const right = rows.reduce((sum, r) => sum + r.right, 0);
  const answers = rows.reduce((sum, r) => sum + r.right + r.wrong, 0);
  const seen = rows.reduce((sum, r) => sum + r.seen, 0);
  const passed = progress.mocks.filter((m) => m.score >= EXAM.passNaturalisation).length;
  const figure = (value, text) =>
    h("div", { class: "card figure" }, h("strong", {}, value), h("span", {}, text));
  const missed = mostMissed(all, progress);
  return [
    h("h1", {}, "Statistics"),
    h(
      "div",
      { class: "grid" },
      figure(`${seen}/${all.length}`, "questions practised"),
      figure(answers ? percent(right / answers) : "–", "answers correct"),
      figure(`${passed}/${progress.mocks.length}`, "mock tests passed"),
    ),
    h("h2", {}, "Topics, weakest first"),
    h(
      "div",
      { class: "card" },
      rows.map((r) =>
        h(
          "a",
          { class: "topic", href: `#/practice/topic/${r.key}` },
          h("span", {}, r.label),
          h(
            "span",
            { class: "muted" },
            r.accuracy === null
              ? "not practised yet"
              : `${percent(r.accuracy)} correct · ${r.seen}/${r.total} seen`,
          ),
          h("progress", { max: 1, value: r.accuracy ?? 0, "aria-label": `${r.label} accuracy` }),
        ),
      ),
    ),
    h("p", { class: "muted" }, "Topics are this app's own grouping, not part of the catalogue."),
    missed.length > 0 && [
      h("h2", {}, "Most often missed"),
      h(
        "ol",
        { class: "card" },
        missed.map((q) =>
          h(
            "li",
            {},
            h("span", { lang: "de" }, q.question),
            h("span", { class: "muted" }, ` ${label(q)} · missed ${progress.stats[q.id].wrong}×`),
          ),
        ),
      ),
    ],
    progress.mocks.length > 0 && [
      h("h2", {}, "Mock test history"),
      h(
        "ul",
        { class: "card" },
        progress.mocks
          .map((m, i) =>
            h(
              "li",
              {},
              h(
                "a",
                { href: `#/result/${i}` },
                `${new Date(m.at).toLocaleString()}: ${m.score}/${m.total}`,
              ),
            ),
          )
          .reverse(),
      ),
    ],
  ];
}

function settings() {
  const setState = (event) => {
    progress.settings.state = event.target.value;
    delete progress.cursor.state;
    save();
  };
  const setTheme = (event) => {
    progress.settings.theme = event.target.value;
    save();
    applyTheme();
  };
  const option = (value, text, selected) =>
    h("option", { value, selected: value === selected }, text);
  const exportData = () => {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(progress)], { type: "application/json" }),
    );
    h("a", { href: url, download: "ebt-progress.json" }).click();
    URL.revokeObjectURL(url);
  };
  const importData = async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (data?.version !== 1) throw new Error("not a progress file");
      if (!confirm("Replace your current progress with this file?")) return;
      progress = normalise(data);
      save();
      applyTheme();
      render();
    } catch {
      alert("That file is not a progress export from this app.");
    }
  };
  const reset = () => {
    if (!confirm("Delete all progress, bookmarks and mock results?")) return;
    progress = { ...freshProgress(), settings: progress.settings };
    save();
    render();
  };
  return [
    h("h1", {}, "Settings"),
    h(
      "div",
      { class: "card form" },
      h(
        "label",
        {},
        "Federal state",
        h(
          "select",
          { onchange: setState },
          Object.entries(STATES).map(([code, name]) => option(code, name, myState())),
        ),
      ),
      h(
        "label",
        {},
        "Theme",
        h(
          "select",
          { onchange: setTheme },
          option("dark", "Dark", progress.settings.theme),
          option("light", "Light", progress.settings.theme),
        ),
      ),
    ),
    h("h2", {}, "Your data"),
    h(
      "div",
      { class: "card form" },
      h(
        "p",
        {},
        "Progress is stored only in this browser. Export it to back it up or move it to another device.",
      ),
      h("button", { onclick: exportData }, "Export progress"),
      h(
        "label",
        {},
        "Import progress",
        h("input", { type: "file", accept: ".json", onchange: importData }),
      ),
      h("button", { class: "danger", onclick: reset }, "Reset progress"),
    ),
    h(
      "p",
      { class: "muted" },
      "Unofficial study aid. Questions: BAMF Gesamtfragenkatalog, Stand 07.05.2025. The catalogue has no answer key or explanations; both come from community sources.",
    ),
  ];
}

// ---------- routing ----------

function render({ keepScroll = false } = {}) {
  clearInterval(timer);
  keys = {};
  const route = location.hash.replace(/^#\/?/, "");
  const [page, kind, arg] = route.split("/");
  let view;
  if (page === "practice" && Object.hasOwn(SESSIONS, kind)) {
    if (session?.route !== route) session = startSession(route, kind, arg);
    view = practice();
  } else {
    session = null;
    if (page === "mock") view = mockScreen();
    else if (page === "result") view = result(Number(kind));
    else if (page === "stats") view = stats();
    else if (page === "settings") view = settings();
    else view = home();
  }
  const y = window.scrollY;
  main.replaceChildren(...view.flat(Infinity).filter(Boolean));
  window.scrollTo(0, keepScroll ? y : 0);
  for (const link of document.querySelectorAll("#menu a")) {
    const current = page === "result" ? "mock" : route;
    link.toggleAttribute("data-active", link.getAttribute("href") === `#/${current}`);
  }
}

async function start() {
  applyTheme();
  const get = async (url) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url}: ${response.status}`);
    return response.json();
  };
  try {
    [questions, topics, explanations.de, explanations.en] = await Promise.all(
      ["questions", "topics", "explanations.de", "explanations.en"].map((name) =>
        get(`data/${name}.json`),
      ),
    );
  } catch (error) {
    main.textContent = `Could not load the questions (${error.message}).`;
    return;
  }
  byId = new Map(questions.map((q) => [q.id, q]));
  window.addEventListener("hashchange", () => render());
  window.addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (["SELECT", "INPUT"].includes(event.target.tagName)) return;
    keys[event.key]?.();
  });
  render();
}

start();
