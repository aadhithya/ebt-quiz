import {
  CLEAR_STREAK,
  EXAM,
  STATES,
  buildMock,
  daysUntil,
  finishMock,
  freshProgress,
  generalQuestions,
  isMistake,
  normalise,
  pool,
  recordAnswer,
  shuffle,
  stateQuestions,
  toggleBookmark,
  topicOf,
  topicStats,
  maskDate,
  parseDate,
  showDate,
  REMINDER_TIMES,
  reminderFile,
} from "./core.js";
import { h, icon, meter, ring } from "./ui.js";
import { BUILT, COMMIT } from "./version.js";

const APP_NAME = "EBT Trainer";
const STORAGE_KEY = "ebt-progress";
const APP_URL = "https://ebt.asankar.de";
const REPO_URL = "https://github.com/aadhithya/ebt-quiz";
const ICON_CREDIT = "https://www.flaticon.com/free-icons/germany";
const main = document.querySelector("main");

let questions = [];
let topics = null;
let catalog = null; // edition and link of the BAMF catalogue
const explanations = {}; // language -> question id -> text
let byId = new Map();
let progress = load();
let session = null; // the practice run on screen
let timer = null;
let keys = {}; // keyboard shortcuts of the current screen
const opened = new Set(); // question ids whose explanation the user asked to see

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

const percent = (value) => `${Math.round(value * 100)}%`;
const myState = () => progress.settings.state;
const myPool = () => pool(questions, myState());
const label = (q) => (q.state ? `${STATES[q.state]} ${q.number}` : `Question ${q.number}`);

function applyTheme() {
  const { theme } = progress.settings;
  document.documentElement.dataset.theme = theme;
  const bar = document.querySelector('meta[name="theme-color"]');
  bar.content = theme === "light" ? "#fff8f4" : "#121212";
}

// ---------- screens ----------

// Chrome and Edge hand us their install prompt; iPhones and iPads only allow instructions.
let installPrompt = null;
const installed = () =>
  window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
// How to add the app by hand, for browsers without a prompt of their own; null if we know of no way.
function installHint() {
  const agent = navigator.userAgent;
  const touchMac = agent.includes("Macintosh") && navigator.maxTouchPoints > 1;
  if (/iPad|iPhone|iPod/.test(agent) || touchMac) return "Tap Share, then “Add to Home Screen”.";
  // Only Safari itself says "Version/…"; Chrome-based browsers on a Mac do not.
  if (/Macintosh.*Version\/[\d.]+ Safari/.test(agent)) return "Click Share, then “Add to Dock”.";
  if (agent.includes("Android")) return "Open the browser menu, then “Add to Home screen”.";
  return null;
}

async function promptInstall() {
  const prompted = installPrompt;
  installPrompt = null; // a prompt can be used only once
  await prompted.prompt();
  render({ keepScroll: true });
}

// `dismissible` is the card on Home; Settings always offers it.
function installCard(dismissible) {
  if (installed() || (!installPrompt && !installHint())) return null;
  if (dismissible && progress.settings.installHidden) return null;
  const dismiss = () => {
    progress.settings.installHidden = true;
    save();
    render({ keepScroll: true });
  };
  return h(
    "section",
    { class: "card install" },
    h(
      "div",
      { class: "tile" },
      h("img", { class: "app-icon", src: "icons/icon-192.png", alt: "" }),
      h(
        "span",
        { class: "grow" },
        h("strong", {}, "Add it as an app"),
        h("span", {}, installPrompt ? "Opens like an app and works offline." : installHint()),
      ),
    ),
    (installPrompt || dismissible) &&
      h(
        "div",
        { class: "actions" },
        dismissible && h("button", { class: "link", onclick: dismiss }, "Not now"),
        installPrompt && h("button", { class: "primary", onclick: promptInstall }, "Add"),
      ),
  );
}

// The system's share sheet where there is one, otherwise the link is copied.
function shareButton() {
  const text =
    "Hey! I found EBT Trainer, a free little app for practising for the Einbürgerungstest and Leben in Deutschland. Give it a try, and viel Erfolg!";
  const caption = h("span", {}, `Share ${APP_NAME}`);
  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: APP_NAME, text, url: APP_URL });
        return;
      }
      await navigator.clipboard.writeText(`${text} ${APP_URL}`);
      caption.textContent = "Copied! Paste it to a friend";
    } catch (error) {
      // Closing the share sheet is not a failure.
      if (error.name !== "AbortError") prompt("Copy this link:", APP_URL);
    }
  };
  return h("button", { class: "primary share", onclick: share }, icon("share"), caption);
}

function tile(href, symbol, title, detail) {
  return h(
    "a",
    { class: "card tile", href },
    h("span", { class: "badge" }, icon(symbol)),
    h("span", { class: "grow" }, h("strong", {}, title), h("span", {}, detail)),
    icon("chevron"),
  );
}

// A clickable topic with its accuracy; used on the home and statistics screens.
function topicRow(row) {
  const { accuracy } = row;
  return h(
    "a",
    { class: "topic", href: `#/practice/topic/${row.key}` },
    h(
      "span",
      { class: "grow" },
      h("strong", {}, row.label),
      h(
        "span",
        {},
        accuracy === null
          ? `${row.total} questions · not practised yet`
          : `${percent(accuracy)} correct · ${row.seen} of ${row.total} seen`,
      ),
      meter(accuracy ?? 0),
    ),
    h("span", { class: "go" }, "Practise", icon("chevron")),
  );
}

// The four ways to practise and the topic list; used on the home and practice screens.
function practiceTiles() {
  const all = myPool();
  const wrong = all.filter((q) => isMistake(progress.stats[q.id])).length;
  const marked = all.filter((q) => progress.bookmarks.includes(q.id)).length;
  return [
    tile("#/practice/all", "list", "All 300 in order", "Pick up where you left off"),
    tile("#/practice/state", "pin", `${STATES[myState()]} questions`, "The 10 for your state"),
    tile("#/practice/mistakes", "repeat", "Mistakes", `${wrong} to practise again`),
    tile("#/practice/bookmarks", "bookmark", "Saved questions", `${marked} saved`),
  ];
}

function byTopic() {
  const order = Object.keys(topics.labels);
  const rows = topicStats(myPool(), topics, progress).sort(
    (a, b) => order.indexOf(a.key) - order.indexOf(b.key),
  );
  return [h("h2", {}, "Practise by topic"), h("div", { class: "group" }, rows.map(topicRow))];
}

function practiceMenu() {
  return [h("h1", {}, "Practice"), h("div", { class: "grid" }, practiceTiles()), byTopic()];
}

function banner(all, seen) {
  const days = daysUntil(progress.settings.examDate);
  const unseen = all.length - seen;
  let title = APP_NAME;
  let line = `${STATES[myState()]} · questions practised so far`;
  if (days > 0) {
    title = `${days} ${days === 1 ? "day" : "days"} until your test`;
    line = unseen
      ? `About ${Math.ceil(unseen / days)} new questions a day to see them all.`
      : "You have seen every question. Keep your mistakes at zero.";
  } else if (days === 0) {
    title = "Your test is today";
    line = "Viel Erfolg!";
  } else if (days < 0) {
    title = "Your test date has passed";
    line = "Set a new date if you have another one coming.";
  }
  return h(
    "section",
    { class: "card hero" },
    ring(seen / all.length, `${seen}`, `of ${all.length}`),
    h(
      "div",
      {},
      h("h1", {}, title),
      h("p", { class: "muted" }, line),
      h(
        "a",
        { class: "button primary", href: "#/practice/all" },
        seen ? "Continue practising" : "Start practising",
      ),
      (days === null || days < 0) &&
        h(
          "a",
          { class: "button link", href: "#/settings" },
          days === null ? "Add test date" : "Change date",
        ),
    ),
  );
}

const shareNudge = () => [
  h("p", { class: "muted nudge" }, "Know someone taking the test too?"),
  shareButton(),
];

function home() {
  const all = myPool();
  const rows = topicStats(all, topics, progress);
  const right = rows.reduce((sum, r) => sum + r.right, 0);
  const seen = rows.reduce((sum, r) => sum + r.seen, 0);
  const mocks = progress.mocks.length;
  if (!seen && !mocks) {
    return [
      greeting(),
      banner(all, seen),
      installCard(true),
      h("h2", {}, "Get started"),
      h(
        "div",
        { class: "grid" },
        tile(
          "#/practice/all",
          "list",
          "1. Practise some questions",
          "Your strong and weak topics show up here",
        ),
        tile("#/mock", "exam", "2. Take a mock test", "See whether you would pass today"),
      ),
      shareNudge(),
    ];
  }
  const passed = progress.mocks.filter((m) => m.score >= EXAM.passNaturalisation).length;
  const last = progress.mocks.at(-1);
  const wrong = all.filter((q) => isMistake(progress.stats[q.id])).length;
  // A topic is only judged once a few of its questions have been answered.
  const judged = rows.filter((r) => r.seen >= 5);
  const weak = judged.filter((r) => r.accuracy < 0.8).slice(0, 3);
  const strong = judged
    .filter((r) => r.accuracy >= 0.8)
    .reverse()
    .slice(0, 3);
  const figure = (value, text, caption, title) =>
    h("div", { class: "card figure" }, ring(value, text, caption), h("span", {}, title));
  const list = (title, items) =>
    items.length > 0 && [h("h2", {}, title), h("div", { class: "group" }, items.map(topicRow))];
  return [
    greeting(),
    banner(all, seen),
    installCard(true),
    h("h2", {}, "Stats"),
    h(
      "div",
      { class: "figures" },
      figure(seen ? right / seen : 0, seen ? percent(right / seen) : "–", "", "Correct"),
      figure(
        last ? last.score / last.total : 0,
        last ? `${last.score}` : "–",
        last ? `of ${last.total}` : "",
        "Last mock",
      ),
      figure(mocks ? passed / mocks : 0, `${passed}`, `of ${mocks}`, "Mocks passed"),
    ),
    !judged.length &&
      h(
        "p",
        { class: "card muted" },
        "Answer at least 5 questions in a topic to see how you are doing in it.",
      ),
    (wrong > 0 || weak.length > 0) && [
      h("h2", {}, "Needs practice"),
      wrong > 0 &&
        tile("#/practice/mistakes", "repeat", "Practise your mistakes", `${wrong} waiting`),
      weak.length > 0 && h("div", { class: "group" }, weak.map(topicRow)),
    ],
    list("Going well", strong),
    mocks > 0 && [
      h("h2", {}, "Recent mock tests"),
      h(
        "div",
        { class: "group" },
        progress.mocks
          .map((m, i) =>
            h(
              "a",
              { class: "topic", href: `#/result/${i}` },
              h(
                "span",
                { class: "grow" },
                h(
                  "strong",
                  {},
                  `${m.score}/${m.total} · ${m.score >= EXAM.passNaturalisation ? "passed" : "not passed"}`,
                ),
                h(
                  "span",
                  {},
                  new Date(m.at).toLocaleDateString("en-GB", { day: "numeric", month: "long" }),
                ),
              ),
              h("span", { class: "go" }, "Review", icon("chevron")),
            ),
          )
          .reverse()
          .slice(0, 3),
      ),
      mocks > 3 &&
        !progress.activeMock &&
        h("a", { class: "button link", href: "#/mock" }, `Show all ${mocks}`),
    ],
    shareNudge(),
  ];
}

const nameInput = () =>
  h("input", {
    type: "text",
    value: progress.settings.name,
    maxLength: 40,
    autocomplete: "given-name",
    oninput: (event) => {
      progress.settings.name = event.target.value.trim();
      save();
    },
  });

const greeting = () =>
  progress.settings.name && h("h1", { class: "greeting" }, `Hallo, ${progress.settings.name}!`);

// Our own field: the browser's date input shows the order of the browser's language.
function dateField() {
  const error = h("span", { class: "error", role: "alert" });
  const input = h("input", {
    type: "text",
    inputMode: "numeric",
    placeholder: "DD/MM/YY",
    "aria-label": "Test date",
    maxLength: 10,
    value: showDate(progress.settings.examDate),
    oninput: () => {
      input.value = maskDate(input.value);
      error.textContent = "";
      progress.settings.examDate = parseDate(input.value);
      save();
    },
    onblur: () => {
      const wrong = input.value && !parseDate(input.value);
      error.textContent = wrong ? "Enter a real date as DD/MM/YY." : "";
    },
  });
  // The calendar button is the browser's date input, invisible, so a tap opens its own picker.
  const picker = h("input", {
    type: "date",
    "aria-label": "Choose test date",
    value: progress.settings.examDate,
    onclick: () => {
      try {
        picker.showPicker();
      } catch {
        // Older browsers open the picker by themselves.
      }
    },
    onchange: () => {
      input.value = showDate(picker.value);
      error.textContent = "";
      progress.settings.examDate = picker.value;
      save();
    },
  });
  return h(
    "div",
    { class: "field" },
    "Test date",
    h(
      "span",
      { class: "date-row" },
      input,
      h("span", { class: "calendar" }, icon("calendar"), picker),
    ),
    error,
  );
}

let step = null; // onboarding page; chosen on the first render

function themePicker() {
  const choice = (theme, name) =>
    h(
      "button",
      {
        "aria-pressed": String(progress.settings.theme === theme),
        onclick: () => {
          progress.settings.theme = theme;
          save();
          applyTheme();
          render({ keepScroll: true });
        },
      },
      name,
    );
  return h(
    "span",
    { class: "segmented wide", role: "group", "aria-label": "Appearance" },
    choice("dark", "Dark"),
    choice("light", "Light"),
  );
}

// First visit: about you (all optional), then the federal state.
function showStep(next) {
  step = next;
  render();
}

function welcomeIntro() {
  const hint = installHint();
  const offer = installPrompt || hint;
  const point = (title, text) => h("li", {}, h("strong", {}, title), h("span", {}, text));
  return [
    h("img", { class: "logo", src: "icons/icon-192.png", alt: "" }),
    h("h1", {}, "Willkommen!"),
    h("p", {}, `${APP_NAME} helps you prepare for the Einbürgerungstest and Leben in Deutschland.`),
    h(
      "ul",
      { class: "card points" },
      point("Private", "No account, no ads, no tracking. What you enter stays on this device."),
      point("Free and open source", "Anyone can read the code on GitHub."),
      point("Works offline", "After your first visit you don't need internet."),
    ),
    offer &&
      h(
        "section",
        { class: "card" },
        h("strong", {}, "Add it as an app (optional)"),
        h(
          "p",
          {},
          "It is quicker to open from your home screen or Dock. The browser works just as well.",
        ),
        installPrompt
          ? h("button", { class: "primary", onclick: promptInstall }, "Add app")
          : h("p", { class: "hint" }, hint, " Then open it from there to set it up."),
      ),
    h(
      "div",
      { class: "start" },
      h(
        "button",
        { class: "primary", onclick: () => showStep(1) },
        offer ? "Continue in browser" : "Continue",
      ),
    ),
  ];
}

// A daily reminder in your own calendar. A list of times keeps the 24-hour clock everywhere.
function reminderCard() {
  const message = h("span", { class: "muted", role: "status" });
  const choose = (event) => {
    progress.settings.reminder = event.target.value;
    message.textContent = "";
    save();
  };
  const add = () => {
    const { examDate, reminder } = progress.settings;
    const file = reminderFile(examDate, reminder, APP_URL);
    if (!file) {
      message.textContent = examDate
        ? "There are no days left to remind you before your test."
        : "Add your test date first, so the reminders run up to it.";
      return;
    }
    const url = URL.createObjectURL(new Blob([file], { type: "text/calendar" }));
    h("a", { href: url, download: "ebt-trainer-reminder.ics" }).click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    message.textContent = "Open the file to add it to your calendar.";
  };
  return h(
    "div",
    { class: "card form" },
    h("strong", {}, "Daily reminder"),
    h("span", {}, "Get a nudge from your calendar every day until your test."),
    h(
      "span",
      { class: "select" },
      h(
        "select",
        { "aria-label": "Reminder time", onchange: choose },
        REMINDER_TIMES.map((time) =>
          h("option", { value: time, selected: time === progress.settings.reminder }, time),
        ),
      ),
      icon("chevron"),
    ),
    h("button", { onclick: add }, icon("calendar"), "Add to calendar"),
    message,
  );
}

function welcomeAbout() {
  return [
    h("img", { class: "logo", src: "icons/icon-192.png", alt: "" }),
    h("h1", {}, "About you"),
    h("p", {}, "Everything here is optional, and you can change it later in Settings."),
    h("div", { class: "card form" }, h("label", {}, "Your name", nameInput())),
    h(
      "div",
      { class: "card form" },
      dateField(),
      h("span", { class: "muted" }, "We count down the days and suggest how much to practise."),
    ),
    reminderCard(),
    h("div", { class: "card form" }, h("strong", {}, "Appearance"), themePicker()),
    h(
      "p",
      { class: "muted credit" },
      "App icon: ",
      h("a", { href: ICON_CREDIT, target: "_blank", rel: "noopener" }, "MEDZ on Flaticon"),
    ),
    h(
      "div",
      { class: "start" },
      h("button", { class: "primary", onclick: () => showStep(2) }, "Continue"),
    ),
  ];
}

function welcomeState() {
  // Preselect only if this browser already has progress from before this screen existed.
  let picked = Object.keys(progress.stats).length ? myState() : null;
  const go = h(
    "button",
    {
      class: "primary",
      disabled: !picked,
      onclick: () => {
        if (picked !== myState()) delete progress.cursor.state;
        progress.settings.state = picked;
        progress.settings.onboarded = true;
        save();
        render();
      },
    },
    "Start practising",
  );
  const buttons = Object.entries(STATES).map(([code, name]) => {
    const button = h(
      "button",
      {
        class: "choice",
        "aria-pressed": String(code === picked),
        onclick: () => {
          picked = code;
          for (const other of buttons) other.setAttribute("aria-pressed", String(other === button));
          go.disabled = false;
        },
      },
      h("img", { class: "flag", src: `flags/${code}.png`, alt: "" }),
      name,
    );
    return button;
  });
  return [
    h("h1", {}, "Where do you live?"),
    h(
      "p",
      {},
      "Your test includes questions about your federal state. You can change this later in Settings.",
    ),
    h("div", { class: "choices", role: "group", "aria-label": "Federal state" }, buttons),
    h(
      "div",
      { class: "start" },
      go,
      h("button", { class: "link", onclick: () => showStep(1) }, "Back"),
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
    title: "Saved questions",
    ids: () => myPool().filter((q) => progress.bookmarks.includes(q.id)),
    empty: "No saved questions yet. Use the bookmark icon on any question to save it.",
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
  // Each of these keeps its own place. Mistakes and saved questions change between visits.
  const cursor = { all: "all", state: "state", topic: `topic:${arg}` }[kind];
  // The saved place, or else the first question never answered.
  let index = 0;
  if (cursor) {
    index = ids.indexOf(progress.cursor[cursor]);
    if (index < 0) index = ids.findIndex((id) => !progress.stats[id]);
    index = Math.max(0, index);
  }
  const title = kind === "topic" ? (topics.labels[arg] ?? spec.title) : spec.title;
  return { route, kind, title, ids, index, chosen: {}, cursor, empty: spec.empty };
}

function goTo(index) {
  session.index = Math.min(Math.max(index, 0), session.ids.length - 1);
  if (session.cursor) {
    progress.cursor[session.cursor] = session.ids[session.index];
    save();
  }
  render();
}

function explanation(q, answered) {
  const language = progress.settings.explain;
  const text = explanations[language]?.[q.id];
  if (!text) return null;
  const open = answered && opened.has(q.id);
  const toggle = h(
    "button",
    {
      class: "reveal",
      disabled: !answered,
      "aria-expanded": String(open),
      onclick: () => {
        if (open) opened.delete(q.id);
        else opened.add(q.id);
        render({ keepScroll: true });
      },
    },
    open ? "Hide explanation" : "Show explanation",
  );
  if (!open) return h("section", { class: "explanation" }, toggle);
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
    h(
      "header",
      {},
      toggle,
      h("span", { class: "segmented" }, choice("en", "English"), choice("de", "Deutsch")),
    ),
    h("p", { lang: language }, text),
  );
}

// Screens are redrawn on every tap. Reusing the picture keeps it from loading again and jumping.
const pictures = new Map();

function picture(q) {
  if (!pictures.has(q.id)) {
    const image = h("img", {
      width: q.width,
      height: q.height,
      src: q.image,
      alt: "Illustration for this question",
    });
    image.decoding = "sync";
    pictures.set(q.id, image);
  }
  return pictures.get(q.id);
}

function questionCard(q, { chosen, reveal, onChoose, explain = reveal }) {
  const marked = progress.bookmarks.includes(q.id);
  const mark = () => {
    toggleBookmark(progress, q.id);
    save();
    render({ keepScroll: true });
  };
  keys.b = mark;
  const options = q.options.map((text, i) => {
    let state = chosen === i ? "chosen" : "";
    let mark = String(i + 1);
    let note = null; // read out by screen readers; sighted users see the colour and the mark
    if (reveal && i === q.correct) [state, mark, note] = ["right", "✓", "Correct"];
    else if (reveal && chosen === i) [state, mark, note] = ["wrong", "✗", "Your answer, wrong"];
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
      h("span", { class: "key", "aria-hidden": "true" }, mark),
      h("span", { class: "text" }, text),
      note && h("span", { class: "hidden-text", lang: "en" }, note),
    );
  });
  // Not where the page title already names the topic.
  const showTopic = !/^#\/practice\/(topic|state)/.test(location.hash);
  return h(
    "article",
    { class: "card question" },
    showTopic && h("span", { class: "muted kicker" }, topics.labels[topicOf(q, topics)]),
    h(
      "header",
      {},
      h("h2", { lang: "de" }, q.question),
      h(
        "button",
        {
          class: "bookmark",
          "aria-label": "Save question",
          title: marked ? "Remove from saved questions" : "Save this question",
          "aria-pressed": String(marked),
          onclick: mark,
        },
        icon(marked ? "bookmarkFill" : "bookmark"),
      ),
    ),
    q.image && picture(q),
    h("div", { class: "options" }, options),
    explain && explanation(q, reveal),
  );
}

// `finish`, if given, replaces "Next" on the last question.
// `finish`, if given, replaces "next" on the last question. `map` is the grid of all
// questions, shown above the strip when the progress in its middle is tapped.
function pager(index, count, go, { finish, map }) {
  const last = index === count - 1;
  keys.ArrowLeft = () => index > 0 && go(index - 1);
  keys.ArrowRight = () => !last && go(index + 1);
  const arrow = (name, disabled, step) =>
    h(
      "button",
      {
        class: `arrow ${step < 0 ? "previous" : ""}`,
        "aria-label": name,
        disabled,
        onclick: () => go(index + step),
      },
      icon("chevron"),
    );
  const panel = h("div", { class: "jump", hidden: true }, map);
  const backdrop = h("div", { class: "backdrop", hidden: true, onclick: () => show(false) });
  const toggle = h(
    "button",
    {
      class: "count",
      "aria-label": `Question ${index + 1} of ${count}. Jump to a question`,
      "aria-expanded": "false",
      onclick: () => show(panel.hidden),
    },
    h("span", {}, `${index + 1} of ${count}`, icon("chevron")),
    meter((index + 1) / count),
  );
  function show(open) {
    panel.hidden = backdrop.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    const current = panel.querySelector("[aria-current]");
    if (open) panel.scrollTop = current.offsetTop - panel.clientHeight / 2;
  }
  keys.Escape = () => show(false);
  return [
    backdrop,
    h(
      "nav",
      { class: "pager" },
      panel,
      arrow("Previous question", index === 0, -1),
      toggle,
      last && finish
        ? h("button", { class: "primary", onclick: finish }, "Finish")
        : arrow("Next question", last, 1),
    ),
  ];
}

function overview(ids, current, classFor, go) {
  return h(
    "div",
    { class: "dots" },
    ids.map((id, i) => {
      const saved = progress.bookmarks.includes(id);
      return h(
        "button",
        {
          class: `dot ${classFor(id)}`,
          "aria-current": i === current ? "true" : null,
          "aria-label": `Go to ${label(byId.get(id))}${saved ? ", saved" : ""}`,
          onclick: () => go(i),
        },
        String(i + 1),
        saved && icon("bookmarkFill"),
      );
    }),
  );
}

function summary() {
  const answered = Object.entries(session.chosen);
  const right = answered.filter(([id, i]) => byId.get(id).correct === i).length;
  const again = () => {
    session = null;
    opened.clear();
    render();
  };
  // What to do next: weak topics first, then ones not tried yet. Never the set just finished.
  const current = session.route.split("/")[2];
  const rank = (row) => (row.accuracy === null ? 1 : row.accuracy < 0.8 ? 0 : 2);
  const topicsNext = topicStats(myPool(), topics, progress)
    .filter((row) => row.key !== current)
    .sort((x, y) => rank(x) - rank(y))
    .slice(0, 3);
  const wrong = myPool().filter((q) => isMistake(progress.stats[q.id])).length;
  return [
    h(
      "section",
      { class: "card done" },
      answered.length > 0 && ring(right / answered.length, `${right}`, `of ${answered.length}`),
      h("h1", {}, "Set finished"),
      h(
        "p",
        { class: "muted" },
        answered.length
          ? `${session.title}: ${right} correct, ${answered.length - right} wrong this time.`
          : `${session.title}: no questions answered this time.`,
      ),
      h("button", { onclick: again }, "Start again"),
    ),
    h("h2", {}, "Practise next"),
    wrong > 0 &&
      session.kind !== "mistakes" &&
      tile("#/practice/mistakes", "repeat", "Practise your mistakes", `${wrong} waiting`),
    h("div", { class: "group" }, topicsNext.map(topicRow)),
  ];
}

function practice() {
  if (!session.ids.length) {
    return [h("h1", {}, session.title), h("p", { class: "card" }, session.empty)];
  }
  if (session.finished) return summary();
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
  const finish = () => {
    session.finished = true;
    // Next visit starts from the first question again.
    if (session.cursor) {
      delete progress.cursor[session.cursor];
      save();
    }
    render();
  };
  const dotClass = (id) => {
    const s = progress.stats[id];
    if (!s) return "";
    return s.streak > 0 ? "right" : "wrong";
  };
  return [
    h("h1", {}, session.title),
    questionCard(q, {
      chosen: chosen[q.id],
      reveal: answered,
      onChoose: answered ? null : choose,
      explain: true,
    }),
    pager(index, ids.length, goTo, { finish, map: overview(ids, index, dotClass, goTo) }),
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
    const past = progress.mocks;
    const passed = past.filter((m) => m.score >= EXAM.passNaturalisation).length;
    const best = Math.max(0, ...past.map((m) => m.score));
    const fact = (value, text) =>
      h("div", { class: "card fact" }, h("strong", {}, String(value)), h("span", {}, text));
    const rules = h(
      "div",
      { class: "facts" },
      fact(EXAM.general + EXAM.regional, "questions"),
      fact(EXAM.minutes, "minutes"),
      fact(EXAM.passNaturalisation, "to pass"),
    );
    const about = h(
      "p",
      { class: "muted centred" },
      `Like the real test: ${EXAM.general} general questions and ${EXAM.regional} for ${STATES[myState()]}. No feedback until you hand in. The orientation course test (Leben in Deutschland) needs ${EXAM.passOrientation}.`,
    );
    const button = h(
      "div",
      { class: "dock" },
      h("button", { class: "primary", onclick: start }, "Start mock test"),
    );
    if (!past.length) {
      return [
        h("h1", {}, "Mock test"),
        h(
          "div",
          { class: "intro" },
          h("span", { class: "badge big" }, icon("exam")),
          h("h2", {}, "Would you pass today?"),
        ),
        rules,
        about,
        button,
      ];
    }
    const row = (m, i) => {
      const ok = m.score >= EXAM.passNaturalisation;
      return h(
        "a",
        { class: "topic", href: `#/result/${i}` },
        h("span", { class: `mark ${ok ? "right" : "wrong"}` }, String(m.score)),
        h(
          "span",
          { class: "grow" },
          h("strong", {}, ok ? "Passed" : "Not passed"),
          h(
            "span",
            {},
            `${new Date(m.at).toLocaleDateString("en-GB", { day: "numeric", month: "long" })} · ${clock(m.seconds)} used`,
          ),
        ),
        icon("chevron"),
      );
    };
    return [
      h("h1", {}, "Mock test"),
      h(
        "div",
        { class: "facts" },
        fact(`${best}/${EXAM.general + EXAM.regional}`, "best score"),
        fact(`${passed}/${past.length}`, "passed"),
        fact(EXAM.passNaturalisation, "to pass"),
      ),
      h("h2", {}, "Your tests"),
      h("div", { class: "group" }, past.map(row).reverse()),
      button,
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
    const question = open
      ? `${open} questions are unanswered. Hand in anyway?`
      : "Hand in your test? You cannot change your answers afterwards.";
    if (confirm(question)) submitMock();
  };
  const cancel = () => {
    if (!confirm("Discard this mock test? It will not be saved.")) return;
    progress.activeMock = null;
    save();
    render();
  };
  const label = h("div", { class: "sub" });
  const time = h("div", { class: "time", role: "timer" });
  const card = h(
    "section",
    { class: "timer" },
    h(
      "div",
      { class: "top" },
      h("div", {}, label, time),
      h("div", { class: "sub end" }, `${done} answered`),
    ),
  );
  const tick = () => {
    const left = remaining();
    const low = left <= 5 * 60;
    card.classList.toggle("low", low);
    label.textContent = low ? "Almost out of time" : "Time left";
    time.textContent = clock(left);
  };
  tick();
  timer = setInterval(() => {
    tick();
    if (remaining() === 0) submitMock();
  }, 1000);
  return [
    card,
    questionCard(q, { chosen: answers[q.id], reveal: false, onChoose: choose }),
    pager(index, ids.length, go, {
      map: overview(ids, index, (id) => (answers[id] === undefined ? "" : "chosen"), go),
    }),
    h("button", { class: "primary wide", onclick: handIn }, "Hand in"),
    h("button", { class: "danger discard wide", onclick: cancel }, "Discard test"),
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

function settings() {
  const setState = (event) => {
    progress.settings.state = event.target.value;
    delete progress.cursor.state;
    save();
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
      progress.settings.onboarded = true;
      save();
      applyTheme();
      render();
    } catch {
      alert("That file is not a progress export from this app.");
    }
  };
  const reset = () => {
    if (!confirm("Delete all progress, saved questions and mock results?")) return;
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
          "span",
          { class: "select" },
          h(
            "select",
            { onchange: setState },
            Object.entries(STATES).map(([code, name]) => option(code, name, myState())),
          ),
          icon("chevron"),
        ),
      ),
      h("label", {}, "Your name", nameInput()),
      dateField(),
      h("strong", {}, "Appearance"),
      themePicker(),
    ),
    installCard(false),
    reminderCard(),
    h("h2", {}, "Know someone taking the test?"),
    h(
      "div",
      { class: "card sharing" },
      h("p", {}, "Send them EBT Trainer. It is free, and preparing is nicer together."),
      shareButton(),
    ),
    h("h2", {}, "Your data"),
    h(
      "div",
      { class: "card form data" },
      h(
        "p",
        {},
        "Progress is stored only in this browser. Export it to back it up or move it to another device.",
      ),
      h("button", { class: "primary", onclick: exportData }, "Export progress"),
      h(
        "label",
        { class: "file" },
        "Import progress",
        h("input", { type: "file", accept: ".json", onchange: importData }),
      ),
      h("button", { class: "danger", onclick: reset }, "Reset progress"),
    ),
    h("h2", {}, "About"),
    about(),
  ];
}

function about() {
  const longDate = (date) =>
    date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const [day, month, year] = catalog.edition.split(".").map(Number);
  const edition = longDate(new Date(year, month - 1, day));
  const fact = (name, value) =>
    h("div", { class: "row" }, h("span", {}, name), h("span", { class: "value" }, value));
  const link = (name, value, href) =>
    h(
      "a",
      { class: "row", href, target: "_blank", rel: "noopener" },
      h("span", {}, name),
      h("span", { class: "value" }, value, icon("chevron")),
    );
  const section = (title, ...rows) => [h("h3", {}, title), h("div", { class: "group" }, rows)];
  return [
    section(
      "Questions and answers",
      fact("Source", "BAMF catalogue"),
      fact("Edition", edition),
      link("Catalogue", "Open PDF", catalog.url),
      fact("Answers and explanations", "Community projects"),
    ),
    section(
      "Disclaimer",
      h(
        "p",
        { class: "note-text" },
        "This is not an official app and is not connected to the BAMF or any authority. It is provided as is, with no warranties or guarantees.",
      ),
    ),
    section(
      "Privacy",
      h(
        "p",
        { class: "note-text" },
        "What you enter stays on your device. No account, no ads, no tracking. Hosted on ",
        h(
          "a",
          {
            href: "https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement",
            target: "_blank",
            rel: "noopener",
          },
          "GitHub Pages",
        ),
        ".",
      ),
    ),
    section(
      "General",
      BUILT && fact("Build date", longDate(new Date(`${BUILT}T00:00:00`))),
      COMMIT && link("Commit", COMMIT, `${REPO_URL}/commit/${COMMIT}`),
      link("Open source", "GitHub", REPO_URL),
      link("Made by", "asankar.de", "https://asankar.de"),
      link("App icon", "MEDZ on Flaticon", ICON_CREDIT),
    ),
  ];
}

// ---------- updates ----------

// A new release has downloaded and taken over, but this page still runs the old one.
let updateReady = false;

// Asks for the reload, except during a mock test, where it waits until that is over.
function offerUpdate() {
  if (!updateReady || progress.activeMock || document.querySelector("dialog.update")) return;
  const box = h(
    "dialog",
    { class: "update", oncancel: (event) => event.preventDefault() },
    h("h2", {}, "Update ready"),
    h("p", {}, "Reload to get the new version. Your progress is saved."),
    h("button", { class: "primary", onclick: () => location.reload() }, "Reload"),
  );
  document.body.append(box);
  box.showModal();
}

// ---------- routing ----------

// The timer shrinks to one line once the page is scrolled. The space it gives up is added
// below it. The page must never get shorter, not even for a moment, or the browser pulls
// the scroll position back from the end.
function collapseTimer() {
  const card = document.querySelector(".timer");
  if (!card) return;
  const was = card.classList.contains("compact");
  if (window.scrollY > (was ? 8 : 40) === was) return;
  if (was) {
    card.classList.remove("compact");
    card.style.marginBottom = "";
    return;
  }
  const full = card.offsetHeight;
  card.style.marginBottom = `${12 + full}px`;
  card.classList.add("compact");
  card.style.marginBottom = `${12 + full - card.offsetHeight}px`;
}
window.addEventListener("scroll", collapseTimer, { passive: true });

function render({ keepScroll = false } = {}) {
  clearInterval(timer);
  keys = {};
  const route = location.hash.replace(/^#\/?/, "");
  const [page, kind, arg] = route.split("/");
  let view;
  const { onboarded } = progress.settings;
  document.querySelector("#menu").hidden = !onboarded;
  if (!onboarded) {
    step ??= installed() ? 1 : 0;
    view = [welcomeIntro, welcomeAbout, welcomeState][step]();
  } else if (page === "practice" && Object.hasOwn(SESSIONS, kind)) {
    if (session?.route !== route) session = startSession(route, kind, arg);
    view = practice();
  } else {
    session = null;
    if (page === "mock") view = mockScreen();
    else if (page === "result") view = result(Number(kind));
    else if (page === "practice") view = practiceMenu();
    else if (page === "settings") view = settings();
    else view = home();
  }
  const y = window.scrollY;
  main.replaceChildren(...view.flat(Infinity).filter(Boolean));
  window.scrollTo(0, keepScroll ? y : 0);
  collapseTimer();
  offerUpdate();
  for (const link of document.querySelectorAll("#menu a")) {
    // Screens inside a tab keep that tab highlighted.
    const current = page === "result" ? "mock" : page;
    link.toggleAttribute("data-active", link.getAttribute("href") === `#/${current}`);
  }
}

// Registered at once: the browser may fire this before the questions have loaded.
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
  const page = location.hash.replace(/^#\/?/, "");
  const showsOffer = progress.settings.onboarded ? ["", "settings"].includes(page) : step === 0;
  if (byId.size && showsOffer) {
    render({ keepScroll: true });
  }
});

async function start() {
  applyTheme();
  // Only available over https or on localhost; the app works without it.
  // On a first visit there is no earlier version to replace.
  let hadWorker = Boolean(navigator.serviceWorker?.controller);
  navigator.serviceWorker?.addEventListener("controllerchange", () => {
    updateReady = hadWorker;
    hadWorker = true;
    offerUpdate();
  });
  navigator.serviceWorker
    ?.register("sw.js")
    .then((registration) => {
      // An installed app is often only resumed, which does not look for a new release.
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden) registration.update().catch(() => {});
      });
    })
    .catch(() => {});
  const get = async (url) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url}: ${response.status}`);
    return response.json();
  };
  try {
    [questions, topics, catalog, explanations.de, explanations.en] = await Promise.all(
      ["questions", "topics", "catalog", "explanations.de", "explanations.en"].map((name) =>
        get(`data/${name}.json`),
      ),
    );
  } catch (error) {
    main.textContent = `Could not load the questions (${error.message}).`;
    return;
  }
  byId = new Map(questions.map((q) => [q.id, q]));
  for (const link of document.querySelectorAll("#menu a")) link.prepend(icon(link.dataset.icon));
  window.addEventListener("hashchange", () => {
    opened.clear();
    render();
  });
  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    render({ keepScroll: true });
  });
  window.addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (["SELECT", "INPUT"].includes(event.target.tagName)) return;
    keys[event.key]?.();
  });
  render();
}

start();
