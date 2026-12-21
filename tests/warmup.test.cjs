const { test } = require("node:test");
const assert = require("node:assert/strict");
const { runInNewContext } = require("node:vm");
const { readFileSync } = require("node:fs");
const path = require("node:path");

function game() {
  const events = {};
  const button = { dataset: {}, addEventListener: (key, fn) => { events[key] = fn; } };
  const scores = [];
  const status = {};
  const elements = { "#reaction": button, "#reaction-status": status,
    "#reaction-scores": { append: item => scores.push(item.textContent), replaceChildren: () => scores.length = 0 } };
  let now = 0;
  let signal;
  runInNewContext(readFileSync(path.join(__dirname, "../warmup.js"), "utf8"), {
    document: { querySelector: key => elements[key], createElement: () => ({}), addEventListener() {} },
    window: { addEventListener() {} },
    performance: { now: () => now },
    setTimeout: fn => { signal = fn; },
    clearTimeout: () => { signal = null; },
  });
  return { events, button, status, scores, advance(ms) { now += ms; }, go() { signal(); }, run(ms) {
    events.click();
    signal();
    now += ms;
    events.click();
  } };
}

test("false starts, lost focus and repeated keys cannot record a score", () => {
  const { events, scores, button } = game();
  events.click();
  events.keydown({ key: " ", repeat: true, preventDefault() {} });
  assert.equal(button.dataset.phase, "waiting");
  events.click();
  assert.equal(button.dataset.phase, "idle");
  events.click();
  events.blur();
  assert.equal(button.dataset.phase, "idle");
  assert.deepEqual(scores, []);
});

test("three rounds report median and best, then replay clears the board", () => {
  const { run, events, status, scores } = game();
  [310, 450, 204].forEach(run);
  assert.match(status.textContent, /310 ms .*204 ms/);
  assert.deepEqual(scores, ["310 ms", "450 ms", "204 ms"]);
  events.click();
  assert.deepEqual(scores, []);
});

test("a press held before GO is a false start even when released after it", () => {
  const { events, advance, go, status, scores } = game();
  events.click();
  events.pointerdown({ isPrimary: true, button: 0 });
  advance(500);
  go();
  advance(20);
  events.click({ detail: 1 });
  assert.match(status.textContent, /Trop tôt/);
  assert.deepEqual(scores, []);
});

test("press duration does not inflate the recorded reaction", () => {
  const { events, advance, go, scores } = game();
  events.click();
  go();
  advance(180);
  events.pointerdown({ isPrimary: true, button: 0 });
  advance(150);
  events.click({ detail: 1 });
  assert.deepEqual(scores, ["180 ms"]);
});
