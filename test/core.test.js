import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { test } from "node:test";
import {
  STATES,
  buildMock,
  daysUntil,
  finishMock,
  freshProgress,
  isMistake,
  normalise,
  pool,
  recordAnswer,
  toggleBookmark,
  topicStats,
  maskDate,
  parseDate,
  showDate,
  REMINDER_TIMES,
  reminderFile,
} from "../public/js/core.js";

const read = (path) => JSON.parse(readFileSync(new URL(`../public/${path}`, import.meta.url)));
const questions = read("data/questions.json");
const topics = read("data/topics.json");
const byId = new Map(questions.map((q) => [q.id, q]));

test("the catalogue is complete and well formed", () => {
  assert.equal(questions.length, 460);
  assert.equal(byId.size, 460);
  for (const q of questions) {
    assert.equal(q.options.length, 4, q.id);
    assert.doesNotMatch(q.question, /^\d+\./, q.id);
    assert.ok([0, 1, 2, 3].includes(q.correct), q.id);
    if (q.image) {
      assert.ok(existsSync(new URL(`../public/${q.image}`, import.meta.url)), q.id);
      assert.ok(q.width > 0 && q.height > 0, q.id);
    }
    if (!q.state) assert.ok(topics.labels[topics.questions[q.id]], q.id);
  }
  for (const state of Object.keys(STATES)) assert.equal(pool(questions, state).length, 310);
});

test("every question has a German and an English explanation", () => {
  for (const language of ["de", "en"]) {
    const texts = read(`data/explanations.${language}.json`);
    assert.equal(Object.keys(texts).length, 460);
    for (const q of questions) assert.ok(texts[q.id]?.length > 20, `${language} ${q.id}`);
  }
});

test("a mock test has 30 general and 3 state questions without repeats", () => {
  const ids = buildMock(questions, "BY");
  assert.equal(new Set(ids).size, 33);
  assert.equal(ids.filter((id) => byId.get(id).state === null).length, 30);
  assert.equal(ids.filter((id) => byId.get(id).state === "BY").length, 3);
});

test("a mistake clears after two correct answers in a row", () => {
  const p = freshProgress();
  recordAnswer(p, "1", false);
  recordAnswer(p, "1", true);
  assert.ok(isMistake(p.stats["1"]));
  recordAnswer(p, "1", true);
  assert.ok(!isMistake(p.stats["1"]));
  recordAnswer(p, "1", false);
  assert.ok(isMistake(p.stats["1"]));
});

test("finishing a mock scores it and skips unanswered questions in statistics", () => {
  const p = freshProgress();
  const wrong = (byId.get("2").correct + 1) % 4;
  p.activeMock = {
    ids: ["1", "2", "3"],
    answers: { 1: byId.get("1").correct, 2: wrong },
    index: 0,
    startedAt: 0,
  };
  const result = finishMock(p, byId, 90_000);
  assert.equal(result.score, 1);
  assert.equal(result.seconds, 90);
  assert.equal(p.activeMock, null);
  assert.deepEqual(Object.keys(p.stats), ["1", "2"]);
});

test("bookmarks toggle", () => {
  const p = freshProgress();
  toggleBookmark(p, "5");
  assert.deepEqual(p.bookmarks, ["5"]);
  toggleBookmark(p, "5");
  assert.deepEqual(p.bookmarks, []);
});

test("statistics put the weakest topic first", () => {
  const p = freshProgress();
  recordAnswer(p, "1", true); // rights
  recordAnswer(p, "151", false); // postwar
  const rows = topicStats(pool(questions, "BY"), topics, p);
  assert.equal(rows[0].key, "postwar");
  assert.equal(rows[1].key, "rights");
  assert.equal(rows.at(-1).accuracy, null);
});

test("accuracy follows the latest answer, not earlier attempts", () => {
  const p = freshProgress();
  const mine = pool(questions, "BY").filter((q) => q.state === "BY");
  recordAnswer(p, mine[0].id, false);
  for (const q of mine) recordAnswer(p, q.id, true);
  const row = () => topicStats(mine, topics, p)[0];
  assert.equal(row().accuracy, 1);
  recordAnswer(p, mine[0].id, false);
  assert.equal(row().accuracy, 0.9);
});

test("normalise keeps good data and drops bad data", () => {
  const p = freshProgress();
  p.settings = {
    state: "BE",
    theme: "light",
    explain: "de",
    onboarded: true,
    name: "Alex",
    examDate: "2027-01-22",
    installHidden: true,
    reminder: "07:30",
  };
  recordAnswer(p, "1", false);
  assert.deepEqual(normalise(JSON.parse(JSON.stringify(p))), p);
  assert.deepEqual(normalise(null), freshProgress());
  const bad = normalise({
    version: 1,
    settings: { state: "toString" },
    stats: { 1: { right: "x" } },
    bookmarks: [1],
    mocks: [{}],
    activeMock: {},
  });
  assert.deepEqual(bad, freshProgress());
});

test("the countdown counts calendar days", () => {
  const evening = new Date(2026, 11, 11, 23, 30);
  assert.equal(daysUntil("2026-12-12", evening), 1);
  assert.equal(daysUntil("2026-12-11", evening), 0);
  assert.equal(daysUntil("2026-12-10", evening), -1);
  assert.equal(daysUntil("", evening), null);
});

test("name and test date survive a reload, bad values do not", () => {
  const load = (settings) => normalise({ version: 1, settings }).settings;
  const good = load({ name: "Alex", examDate: "2027-01-22" });
  assert.deepEqual([good.name, good.examDate], ["Alex", "2027-01-22"]);
  const bad = load({ name: 5, examDate: "soon" });
  assert.deepEqual([bad.name, bad.examDate], ["", ""]);
});

test("the test date is typed day first", () => {
  assert.equal(maskDate("220127"), "22/01/27");
  assert.equal(maskDate("2201"), "22/01");
  assert.equal(parseDate("05/03/27"), "2027-03-05");
  assert.equal(parseDate("05/03/2027"), "2027-03-05");
  assert.equal(parseDate("31/02/27"), "");
  assert.equal(parseDate("12/31/27"), "");
  assert.equal(parseDate("05/03/202"), "");
  assert.equal(showDate("2027-03-05"), "05/03/27");
  assert.equal(showDate(""), "");
});

test("the calendar reminder repeats daily until the day before the test", () => {
  const noon = new Date(2026, 11, 11, 12, 0);
  const file = reminderFile("2027-01-22", "18:00", "https://example.org", noon);
  assert.match(file, /DTSTART:20261211T180000\r\n/);
  assert.match(file, /RRULE:FREQ=DAILY;UNTIL=20270121T235959\r\n/);
  assert.match(file, /BEGIN:VALARM/);
  // A time that has passed today starts tomorrow.
  assert.match(reminderFile("2027-01-22", "07:30", "x", noon), /DTSTART:20261212T073000/);
  assert.equal(reminderFile("2026-12-12", "07:30", "x", noon), "");
  assert.equal(reminderFile("", "18:00", "x", noon), "");
  assert.deepEqual([REMINDER_TIMES[0], REMINDER_TIMES.at(-1)], ["06:00", "23:30"]);
});
