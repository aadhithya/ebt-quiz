// Pure quiz logic: no DOM, no storage. Everything here is covered by test/core.test.js.

export const STATES = {
  BW: "Baden-Württemberg",
  BY: "Bayern",
  BE: "Berlin",
  BB: "Brandenburg",
  HB: "Bremen",
  HH: "Hamburg",
  HE: "Hessen",
  MV: "Mecklenburg-Vorpommern",
  NI: "Niedersachsen",
  NW: "Nordrhein-Westfalen",
  RP: "Rheinland-Pfalz",
  SL: "Saarland",
  SN: "Sachsen",
  ST: "Sachsen-Anhalt",
  SH: "Schleswig-Holstein",
  TH: "Thüringen",
};

export const EXAM = {
  general: 30,
  regional: 3,
  minutes: 60,
  passNaturalisation: 17,
  passOrientation: 15,
};

// A missed question leaves the mistakes list after this many correct answers in a row.
export const CLEAR_STREAK = 2;

export function freshProgress() {
  return {
    version: 1,
    settings: {
      state: "BY",
      theme: "dark",
      explain: "en",
      onboarded: false,
      examDate: "",
      name: "",
      installHidden: false,
      reminder: "18:00",
    },
    stats: {},
    bookmarks: [],
    mocks: [],
    cursor: {},
    activeMock: null,
  };
}

// Accept stored or imported data, dropping anything that has the wrong shape.
export function normalise(data) {
  const clean = freshProgress();
  if (!isObject(data) || data.version !== 1) return clean;
  const { settings, stats, bookmarks, mocks, cursor, activeMock } = data;
  if (isObject(settings)) {
    if (Object.hasOwn(STATES, settings.state)) clean.settings.state = settings.state;
    if (settings.theme === "light") clean.settings.theme = "light";
    if (settings.explain === "de") clean.settings.explain = "de";
    clean.settings.onboarded = settings.onboarded === true;
    clean.settings.installHidden = settings.installHidden === true;
    if (REMINDER_TIMES.includes(settings.reminder)) clean.settings.reminder = settings.reminder;
    if (typeof settings.name === "string") clean.settings.name = settings.name.slice(0, 40);
    if (/^\d{4}-\d{2}-\d{2}$/.test(settings.examDate)) clean.settings.examDate = settings.examDate;
  }
  if (isObject(stats)) {
    for (const [id, s] of Object.entries(stats)) {
      if (isObject(s) && [s.right, s.wrong, s.streak].every(Number.isInteger)) {
        clean.stats[id] = { right: s.right, wrong: s.wrong, streak: s.streak };
      }
    }
  }
  if (Array.isArray(bookmarks)) {
    clean.bookmarks = bookmarks.filter((id) => typeof id === "string");
  }
  if (Array.isArray(mocks)) {
    clean.mocks = mocks.filter(
      (m) => isObject(m) && [m.at, m.score, m.total].every(Number.isFinite),
    );
  }
  if (isObject(cursor)) {
    for (const [key, id] of Object.entries(cursor)) {
      if (typeof id === "string") clean.cursor[key] = id;
    }
  }
  if (
    isObject(activeMock) &&
    Array.isArray(activeMock.ids) &&
    isObject(activeMock.answers) &&
    Number.isFinite(activeMock.startedAt) &&
    Number.isInteger(activeMock.index)
  ) {
    clean.activeMock = activeMock;
  }
  return clean;
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export const generalQuestions = (questions) => questions.filter((q) => q.state === null);

export const stateQuestions = (questions, state) => questions.filter((q) => q.state === state);

// The 310 questions that matter to someone living in `state`.
export const pool = (questions, state) => [
  ...generalQuestions(questions),
  ...stateQuestions(questions, state),
];

export function shuffle(items, random = Math.random) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function buildMock(questions, state, random = Math.random) {
  return [
    ...shuffle(generalQuestions(questions), random).slice(0, EXAM.general),
    ...shuffle(stateQuestions(questions, state), random).slice(0, EXAM.regional),
  ].map((q) => q.id);
}

export function recordAnswer(progress, id, isRight) {
  const s = progress.stats[id] ?? { right: 0, wrong: 0, streak: 0 };
  progress.stats[id] = {
    right: s.right + (isRight ? 1 : 0),
    wrong: s.wrong + (isRight ? 0 : 1),
    streak: isRight ? s.streak + 1 : 0,
  };
}

export const isMistake = (stat) => Boolean(stat) && stat.wrong > 0 && stat.streak < CLEAR_STREAK;

export function toggleBookmark(progress, id) {
  const at = progress.bookmarks.indexOf(id);
  if (at === -1) progress.bookmarks.push(id);
  else progress.bookmarks.splice(at, 1);
}

// Score the running mock, add its answers to the statistics and store the result.
export function finishMock(progress, byId, now) {
  const mock = progress.activeMock;
  let score = 0;
  for (const id of mock.ids) {
    const chosen = mock.answers[id];
    if (chosen === undefined) continue; // unanswered: no point, but nothing learned either
    const isRight = chosen === byId.get(id).correct;
    if (isRight) score++;
    recordAnswer(progress, id, isRight);
  }
  const result = {
    at: now,
    score,
    total: mock.ids.length,
    seconds: Math.min(Math.round((now - mock.startedAt) / 1000), EXAM.minutes * 60),
    ids: mock.ids,
    answers: mock.answers,
  };
  progress.mocks.push(result);
  progress.activeMock = null;
  return result;
}

export const topicOf = (question, topics) =>
  question.state ? "regional" : topics.questions[question.id];

// Per-topic accuracy: the share of practised questions whose latest answer was right.
// Weakest first; topics with no answers yet go last.
export function topicStats(questions, topics, progress) {
  const rows = new Map();
  for (const q of questions) {
    const key = topicOf(q, topics);
    if (!rows.has(key)) {
      rows.set(key, { key, label: topics.labels[key], total: 0, seen: 0, right: 0 });
    }
    const row = rows.get(key);
    row.total++;
    const s = progress.stats[q.id];
    if (!s) continue;
    row.seen++;
    if (s.streak > 0) row.right++;
  }
  return [...rows.values()]
    .map((row) => ({ ...row, accuracy: row.seen ? row.right / row.seen : null }))
    .sort((a, b) => (a.accuracy ?? 2) - (b.accuracy ?? 2));
}

// Whole days from `now` to the test date ("YYYY-MM-DD"), negative once it has passed.
export function daysUntil(date, now = new Date()) {
  if (!date) return null;
  const today = new Date(now).setHours(0, 0, 0, 0);
  return Math.round((new Date(`${date}T00:00:00`) - today) / 86400000);
}

// The test date is typed day first and stored as "YYYY-MM-DD".
export function maskDate(text) {
  const digits = text.replace(/\D/g, "").slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join("/");
}

// "DD/MM/YY" or "DD/MM/YYYY" to "YYYY-MM-DD"; "" if it is not a real date.
export function parseDate(text) {
  const match = /^(\d\d)\/(\d\d)\/(\d\d|20\d\d)$/.exec(text);
  if (!match) return "";
  const [, day, month, short] = match;
  const year = short.length === 2 ? `20${short}` : short;
  const date = new Date(Date.UTC(year, month - 1, day));
  const real = date.getUTCMonth() === month - 1 && date.getUTCDate() === Number(day);
  return real ? `${year}-${month}-${day}` : "";
}

export function showDate(iso) {
  return iso ? `${iso.slice(8)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}` : "";
}

// Half hours from 06:00 to 23:30, offered as reminder times.
export const REMINDER_TIMES = Array.from({ length: 36 }, (_, i) => {
  const hour = String(6 + Math.floor(i / 2)).padStart(2, "0");
  return `${hour}:${i % 2 ? "30" : "00"}`;
});

// A calendar file with one practice reminder a day, from now until the day before the test.
// Times carry no time zone, so they ring at that hour wherever you are. "" if no day is left.
export function reminderFile(examDate, time, url, now = new Date()) {
  if (!examDate) return "";
  const pad = (n) => String(n).padStart(2, "0");
  const day = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  const [hour, minute] = time.split(":").map(Number);
  const first = new Date(now);
  first.setHours(hour, minute, 0, 0);
  if (first <= now) first.setDate(first.getDate() + 1);
  const last = new Date(`${examDate}T00:00:00`);
  last.setDate(last.getDate() - 1);
  if (day(first) > day(last)) return "";
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, "");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//EBT Trainer//EN",
    "BEGIN:VEVENT",
    "UID:daily-practice@ebt.asankar.de",
    `DTSTAMP:${stamp}`,
    `DTSTART:${day(first)}T${pad(hour)}${pad(minute)}00`,
    "DURATION:PT15M",
    `RRULE:FREQ=DAILY;UNTIL=${day(last)}T235959`,
    "SUMMARY:Practise for your test",
    `DESCRIPTION:A few questions a day. If you added EBT Trainer as an app open it from there. Otherwise: ${url}`,
    `URL:${url}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "DESCRIPTION:Practise for your test",
    "TRIGGER:PT0S",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
