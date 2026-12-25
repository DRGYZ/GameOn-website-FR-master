const { test } = require("node:test");
const assert = require("node:assert/strict");
const { runInNewContext } = require("node:vm");
const { readFileSync } = require("node:fs");
const path = require("node:path");

function game(AudioContext) {
  const events = {};
  const button = { focus() { this.focused = true; }, dataset: {},
    getBoundingClientRect: () => ({ left: 0, right: 100, top: 0, bottom: 80 }),
    addEventListener: (key, fn) => { events[key] = fn; } };
  const scores = [];
  const best = { hidden: true };
  const status = {};
  const sound = { parentElement: {}, addEventListener(key, fn) { this[key] = fn; } };
  const soundStatus = {};
  const clearTimes = { hidden: true, addEventListener(key, fn) { this[key] = fn; } };
  const duel = { hidden: true, addEventListener(key, fn) { this[key] = fn; } };
  const target = { hidden: true };
  function scoreCell() {
    return {
      dataset: {},
      setAttribute(name, value) { this[name] = value; },
      removeAttribute(name) { delete this[name]; },
      style: {
        setProperty(name, value) { this[name] = value; },
        removeProperty(name) { delete this[name]; },
      },
    };
  }
  const cells = Array.from({ length: 8 }, scoreCell);
  const scoreboard = { hidden: true, querySelectorAll: () => cells };
  const elements = { "#clear-times": clearTimes, "#duel-scores": scoreboard, "#duel": duel, "#duel-target": target, "#reaction-sound": sound, "#sound-status": soundStatus, "#reaction-best": best, "#reaction": button, "#reaction-status": status,
    "#reaction-scores": { children: Array.from({ length: 3 }, (_, index) => ({
      ...scoreCell(),
      set textContent(value) {
        if (value) scores[index] = value;
        else scores.splice(index);
      },
    })) } };
  let now = 0;
  let signal;
  let frame;
  function paint() {
    const callback = frame;
    frame = null;
    callback?.();
  }
  function go() {
    signal();
    paint();
  }
  runInNewContext(readFileSync(path.join(__dirname, "../warmup.js"), "utf8"), {
    document: { querySelector: key => elements[key], createElement: () => ({}), addEventListener() {} },
    window: { AudioContext, addEventListener(key, fn) { events["window-" + key] = fn; } },
    performance: { now: () => now },
    setTimeout: fn => { signal = fn; },
    clearTimeout: () => { signal = null; },
    requestAnimationFrame: fn => { frame = fn; return 1; },
    cancelAnimationFrame: () => { frame = null; },
  });
  return { rounds: elements["#reaction-scores"].children, marked: () => elements["#reaction-scores"].children.map(s => s.dataset.median === "true"),
    clearTimes, scoreboard, cells, duel, target, events, sound, soundStatus, button, status, best, scores, advance(ms) { now += ms; }, expire: () => signal(), paint, go, run(ms) {
    events.click();
    go();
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

test("long holds finish on pointerup even when the browser omits click", () => {
  const { events, go, status, scores, advance, button } = game();
  const press = { isPrimary: true, button: 0, clientX: 20, clientY: 10 };
  events.pointerdown(press);
  events.pointerup(press);
  events.click({ detail: 1 });
  assert.equal(button.dataset.phase, "waiting");
  events.pointerdown(press);
  advance(1500);
  go();
  events.pointerup(press);
  assert.match(status.textContent, /Trop tôt/);
  assert.deepEqual(scores, []);
});

test("cancelled gestures and releases outside the target do not score or restart", () => {
  const { events, go, scores, advance, button } = game();
  const press = { isPrimary: true, button: 0, clientX: 20, clientY: 10 };
  events.click();
  go();
  events.pointerdown(press);
  events.pointercancel();
  events.pointerup(press);
  events.pointerdown(press);
  events.pointerup({ ...press, clientX: -1 });
  assert.deepEqual(scores, []);
  advance(182);
  events.pointerdown(press);
  advance(400);
  events.pointerup(press);
  events.click({ detail: 1 });
  assert.deepEqual(scores, ["182 ms"]);
  assert.equal(button.dataset.phase, "idle");
});

test("only complete sets can improve the best median on this page", () => {
  const { run, events, best, status } = game();
  run(201);
  run(280);
  assert(best.hidden);
  run(410);
  assert.equal(best.hidden, false);
  assert.match(best.textContent, /280 ms/);
  events.click();
  events.blur();
  [100, 308, 315].forEach(run);
  assert.match(best.textContent, /280 ms/);
  assert.doesNotMatch(status.textContent, /Nouvelle/);
  [220, 270, 320].forEach(run);
  assert.match(best.textContent, /270 ms/);
  assert.match(status.textContent, /Nouvelle/);
  assert(game().best.hidden);
});

test("a delayed frame adds no reaction time and can still be cancelled", () => {
  const { events, button, advance, expire, paint, scores } = game();
  events.click();
  expire();
  assert.equal(button.dataset.phase, "waiting");
  events.click();
  paint();
  assert.equal(button.dataset.phase, "idle");
  events.click();
  expire();
  advance(120);
  paint();
  advance(210);
  events.click();
  assert.deepEqual(scores, ["210 ms"]);
});

test("a second pointer cannot cancel a primary false start", () => {
  const { events, go, status, scores, advance } = game();
  const press = { pointerId: 1, isPrimary: true, button: 0, clientX: 20, clientY: 10 };
  events.click();
  events.pointerdown(press);
  events.pointercancel({ pointerId: 2 });
  advance(300);
  go();
  advance(120);
  events.pointerup(press);
  events.click({ detail: 1 });
  assert.match(status.textContent, /Trop tôt/);
  assert.deepEqual(scores, []);
});

test("releasing a pointer after keyboard activation cannot start another round", () => {
  const { events, go, scores, advance, button } = game();
  const press = { pointerId: 1, isPrimary: true, button: 0, clientX: 20, clientY: 10 };
  events.click();
  go();
  advance(200);
  events.pointerdown(press);
  advance(20);
  events.keydown({ key: " ", preventDefault() {} });
  events.pointerup(press);
  events.click({ detail: 1 });
  assert.deepEqual(scores, ["220 ms"]);
  assert.equal(button.dataset.phase, "idle");
});

test("blur during a held press also consumes its trailing click", () => {
  const { events, button, status } = game();
  const press = { pointerId: 7, isPrimary: true, button: 0, clientX: 20, clientY: 10 };
  events.click();
  events.pointerdown(press);
  events.blur();
  events.pointerup(press);
  events.click({ detail: 1 });
  assert.equal(button.dataset.phase, "idle");
  assert.match(status.textContent, /interrompue/);
});

test("browser shortcuts never start a round or interrupt a signal", () => {
  const { events, button, go } = game();
  for (const modifier of ["shiftKey", "altKey", "ctrlKey", "metaKey"]) {
    events.keydown({ key: "Enter", [modifier]: true, preventDefault: assert.fail });
    events.click({ detail: 0 });
  }
  assert.equal(button.dataset.phase, undefined);
  events.click();
  go();
  events.keydown({ key: " ", ctrlKey: true, preventDefault: assert.fail });
  assert.equal(button.dataset.phase, "ready");
});

test("sound requires opt-in and fires once per painted signal, never on a false start", () => {
  const calls = [];
  class AudioContext {
    state = "running";
    currentTime = 2;
    resume() { calls.push("resume"); return Promise.resolve(); }
    close() { calls.push("close"); return Promise.resolve(); }
    createGain() {
      return { gain: { setValueAtTime() {}, linearRampToValueAtTime() {} }, connect() {} };
    }
    createOscillator() {
      return { frequency: {}, connect: target => target,
        start: t => calls.push(t), stop: t => calls.push(t) };
    }
  }
  const { sound, events, run, expire, paint } = game(AudioContext);
  run(222);
  assert.deepEqual(calls, []);
  sound.checked = true;
  sound.change();
  events.click();
  expire();
  events.click();
  paint();
  assert.deepEqual(calls, ["resume"]);
  run(201);
  events["window-pagehide"]();
  assert.equal(sound.checked, false);
  assert.deepEqual(calls, ["resume", 2, 2.1, "close"]);
});

test("blocked audio leaves the visual game playable", async () => {
  assert(game().sound.parentElement.hidden);
  const { sound, soundStatus, run, scores } = game(class {
    resume() { return Promise.reject(new Error("blocked")); }
    close() { return Promise.resolve(); }
  });
  sound.checked = true;
  sound.change();
  await Promise.resolve();
  assert.equal(sound.checked, false);
  assert.match(soundStatus.textContent, /indisponible/);
  run(301);
  assert.deepEqual(scores, ["301 ms"]);
});

test("a local challenge compares the last series, keeps the record and handles ties", () => {
  const { run, button, status, scores, best, duel, target, events } = game();
  assert(duel.hidden);
  [120, 110, 125, 300, 240, 280].forEach(run);
  assert(!duel.hidden);
  duel.click();
  assert.equal(button.dataset.phase, "idle");
  assert(button.focused && !duel.hidden && !target.hidden);
  assert.equal(duel.textContent, "Annuler le défi");
  assert.match(target.textContent, /280 ms/);
  assert.deepEqual(scores, []);
  events.click();
  events.blur();
  [100, 290, 200].forEach(run);
  assert.match(status.textContent, /J2 gagne de 80 ms/);
  assert.match(best.textContent, /120 ms/);
  assert(target.hidden);
  duel.click();
  [210, 180, 200].forEach(run);
  assert.match(status.textContent, /Égalité/);
  duel.click();
  [240, 220, 290].forEach(run);
  assert.match(status.textContent, /J1 gagne de 40 ms/);
  [300, 320, 340].forEach(run);
  assert.match(status.textContent, /^Médiane 320 ms/);
});

test("queued keyboard and pointer events score the press, including a queued false start", () => {
  const { events, go, advance, scores, status } = game();
  const key = timeStamp => events.keydown({ key: " ", timeStamp, preventDefault() {} });
  advance(1000);
  events.click();
  go();
  advance(250);
  key(990);
  assert.match(status.textContent, /Trop tôt/);
  events.click();
  go();
  advance(250);
  key(1450);
  events.click();
  go();
  advance(250);
  events.pointerdown({ isPrimary: true, button: 0, timeStamp: 1670 });
  events.click({ detail: 1 });
  events.click();
  go();
  advance(250);
  key(1750000000000);
  assert.deepEqual(scores, ["200 ms", "170 ms", "250 ms"]);
});

test("the optional pass result belongs to a completed solo series or both duel players", () => {
  const { run, button, duel } = game();
  assert.equal(button.dataset.result, undefined);
  [220, 290, 200].forEach(run);
  assert.equal(button.dataset.result, "220 ms");
  duel.click();
  assert.equal(button.dataset.result, undefined);
  [201, 202, 205].forEach(run);
  assert.equal(button.dataset.result, "J1 220 ms · J2 202 ms");
  run(222);
  assert.equal(button.dataset.result, undefined);
});

test("cancelling a partial challenge restores the entire prior series and its pass", () => {
  const { run, duel, button, target, events, paint, scores } = game();
  [310, 260, 320].forEach(run);
  duel.click();
  run(120);
  events.click();
  duel.click();
  paint();
  assert.equal(button.dataset.phase, "idle");
  assert.deepEqual(scores, ["310 ms", "260 ms", "320 ms"]);
  assert.equal(button.dataset.result, "310 ms");
  assert(target.hidden);
  assert(!duel.hidden);
  events.click();
  assert.deepEqual(scores, []);
});

test("a rematch explains the role switch and cancellation restores the exact outcome once", () => {
  const { run, duel, status } = game();
  [210, 230, 240].forEach(run);
  duel.click();
  [330, 300, 290].forEach(run);
  const win = status.textContent;
  assert.match(win, /J1 gagne de 70 ms/);
  assert.match(duel.textContent, /J2.*300 ms/);
  duel.click();
  assert.match(status.textContent, /J2 devient J1/);
  run(222);
  duel.click();
  assert.equal(status.textContent, "Défi annulé · " + win);
  run(100);
  duel.click();
  assert.equal(status.textContent, "Reprise annulée · " + win);
  assert.match(duel.textContent, /J2.*300 ms/);
});

test("a finished duel shows both series in playing order and survives a cancelled rematch", () => {
  const { run, duel, cells, scoreboard } = game();
  [310, 260, 320].forEach(run);
  assert(scoreboard.hidden);
  duel.click();
  [205, 190, 210].forEach(run);
  const rounds = () => cells.map(cell => Number(cell.textContent));
  const expected = [310, 205, 260, 190, 320, 210, 310, 205];
  assert.deepEqual(rounds(), expected);
  assert(!scoreboard.hidden);
  duel.click();
  run(222);
  assert(scoreboard.hidden);
  duel.click();
  assert(!scoreboard.hidden);
  assert.deepEqual(rounds(), expected);
  duel.click();
  [240, 230, 250].forEach(run);
  assert.deepEqual(rounds(), [205, 240, 190, 230, 210, 250, 205, 240]);
  run(201);
  assert(scoreboard.hidden);
});

test("a solo replay can be undone until all three new rounds finish", () => {
  const { run, button, duel, scores, scoreboard, target } = game();
  [310, 260, 320].forEach(run);
  [170, 140].forEach(run);
  assert.equal(duel.textContent, "Annuler la reprise");
  assert(target.hidden && scoreboard.hidden);
  assert.equal(button.dataset.result, undefined);
  duel.click();
  assert.deepEqual(scores, ["310 ms", "260 ms", "320 ms"]);
  assert.equal(button.dataset.result, "310 ms");
  [102, 110, 150].forEach(run);
  assert.equal(button.dataset.result, "110 ms");
  assert(scoreboard.hidden);
  duel.click();
  assert.match(target.textContent, /110 ms/);
});

test("clear times cancels a queued rematch and removes both players from the next pass", () => {
  const { clearTimes, run, duel, scores, best, cells, target, events, button, expire, paint } = game();
  assert.ok(clearTimes.hidden);
  run(150);
  assert.ok(!clearTimes.hidden);
  clearTimes.click();
  assert.deepEqual(scores, []);
  [180, 170, 140].forEach(run);
  duel.click();
  [210, 230, 220].forEach(run);
  duel.click();
  events.click();
  expire();
  clearTimes.click();
  paint();
  assert.equal(button.dataset.phase, "idle");
  assert.equal(button.dataset.result, undefined);
  assert.ok(best.hidden && target.hidden && duel.hidden && clearTimes.hidden);
  assert.ok(cells.every(cell => cell.textContent === ""));
  assert.deepEqual(scores, []);
  [300, 410, 350].forEach(run);
  assert.equal(button.dataset.result, "350 ms");
  assert.match(best.textContent, /350 ms/);
});

test("printing or leaving the page discards a pending signal but keeps completed rounds", () => {
  for (const event of ["window-beforeprint", "window-pagehide"]) {
    const { run, events, button, scores, expire, paint, go } = game();
    run(217);
    events.click();
    expire();
    events[event]();
    paint();
    assert.equal(button.dataset.phase, "idle");
    events.click();
    go();
    events[event]();
    assert.equal(button.dataset.phase, "idle");
    run(236);
    assert.deepEqual(scores, ["217 ms", "236 ms"]);
  }
});

test("Escape interrupts a signal without throwing away completed rounds or accepting a held pointer", () => {
  const { events, button, run, scores, go } = game();
  run(222);
  events.click();
  go();
  events.pointerdown({ pointerId: 1, isPrimary: true, button: 0 });
  events.keydown({ key: "Escape", preventDefault() {} });
  events.pointerup({ pointerId: 1, isPrimary: true, button: 0, clientX: 10, clientY: 10 });
  events.click({ detail: 1 });
  assert.equal(button.dataset.phase, "idle");
  assert.deepEqual(scores, ["222 ms"]);
  events.keydown({ key: "Escape", preventDefault: assert.fail });
  run(300);
  assert.deepEqual(scores, ["222 ms", "300 ms"]);
});

test("the marked rounds explain a median win even when the other player is fastest", () => {
  const { run, cells, duel, status, clearTimes } = game();
  [104, 330, 340].forEach(run);
  duel.click();
  [245, 245, 300].forEach(run);
  assert.match(status.textContent, /J2 gagne de 85 ms/);
  assert.equal(cells[4].style["--elapsed"], "100%");
  assert.equal(cells[7].style["--elapsed"], cells[1].style["--elapsed"]);
  assert.equal(parseFloat(cells[0].style["--elapsed"]), 10400 / 340);
  const marked = cells.filter(cell => cell.dataset.median === "true");
  assert.deepEqual(marked, [cells[1], cells[2]]);
  assert.deepEqual(marked.map(cell => cell.textContent), ["245", "330"]);
  clearTimes.click();
  assert(cells.every(cell => cell.dataset.median === undefined));
  assert(cells.every(cell => cell.style["--elapsed"] === undefined));
});

test("a tied solo median marks one round and a new identical series has its own identity", () => {
  const { run, button, marked, clearTimes } = game();
  [450, 204, 204].forEach(run);
  assert.deepEqual(marked(), [false, true, false]);
  const first = button.dataset.series;
  [204, 450, 204].forEach(run);
  assert.notEqual(button.dataset.series, first);
  assert.deepEqual(marked(), [true, false, false]);
  clearTimes.click();
  assert.deepEqual(marked(), [false, false, false]);
});

test("solo bars share a scale and a replay removes the median description", () => {
  const match = game();
  [100, 400, 200].forEach(match.run);
  assert.deepEqual(match.rounds.map(cell => cell.style["--elapsed"]), ["25%", "100%", "50%"]);
  assert.deepEqual(match.rounds.map(cell => cell["aria-describedby"]), [undefined, undefined, "median-cue"]);
  match.events.click();
  assert(match.rounds.every(cell => !cell.style["--elapsed"] && !cell["aria-describedby"]));
});

test("the last round hint distinguishes a possible win from a possible tie", () => {
  for (const [first, second, hint] of [
    [180, 190, /valider la victoire/],
    [210, 220, /J1 garde/],
    [200, 200, /valider l’égalité/],
    [210, 200, /200 ms ou moins pour égaliser/],
    [200, 190, /Moins de 200 ms pour gagner, sinon égalité/],
    [210, 190, /Moins de 200 ms pour gagner. À 200 ms, égalité/],
  ]) {
    const { run, duel, status, button } = game();
    [190, 210, 200].forEach(run);
    duel.click();
    run(first);
    run(second);
    assert.match(status.textContent, hint);
    assert.equal(button.dataset.result, undefined);
    run(200);
    assert.match(status.textContent, first < 200 && second < 200 ? /J2 gagne/ :
      first > 200 && second > 200 ? /J1 gagne/ : /Égalité/);
  }
});
