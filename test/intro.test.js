import test from "node:test";
import assert from "node:assert/strict";
import { startIntro } from "../src/intro.js";

function setup(t, reduced = false, direct = false) {
  let now = 0;
  const timers = new Map();
  let timerId = 0;
  const dialog = {
    open: false,
    classList: { add() {}, remove() {} },
    querySelector: () => null,
    handlers: {},
    showModal() {
      this.open = true;
    },
    close() {
      this.open = false;
    },
    addEventListener(name, handler) {
      this.handlers[name] = handler;
    },
  };
  let skip;
  const nodes = {
    "#intro": dialog,
    "#intro-skip": {
      addEventListener(name, handler) {
        skip = handler;
      },
    },
  };
  const originalDocument = globalThis.document;
  const originalMedia = globalThis.matchMedia;
  globalThis.document = {
    querySelector: (selector) => nodes[selector],
    querySelectorAll: () => Array.from({ length: 4 }, () => ({ classList: { add() {} } })),
    body: { classList: { add() {} } },
  };
  globalThis.matchMedia = () => ({ matches: reduced });
  t.after(() => {
    globalThis.document = originalDocument;
    globalThis.matchMedia = originalMedia;
  });
  t.mock.method(performance, "now", () => now);
  t.mock.method(globalThis, "setTimeout", (callback, delay) => {
    timers.set(++timerId, { callback, at: now + delay });
    return timerId;
  });
  t.mock.method(globalThis, "clearTimeout", (id) => timers.delete(id));
  let reveals = 0;
  const intro = startIntro(() => reveals++, direct);
  return {
    intro,
    reveals: () => reveals,
    dialog,
    skip: () => skip(),
    advance(ms) {
      now += ms;
      for (const [id, timer] of [...timers])
        if (timer.at <= now && timers.has(id)) {
          timers.delete(id);
          timer.callback();
        }
    },
  };
}

test("intro closes automatically only after both loading and the sequence finish", (t) => {
  const view = setup(t);
  view.advance(6500);
  assert.equal(view.dialog.open, true);
  view.intro.ready();
  view.advance(2350);
  assert.equal(view.dialog.open, false);
});

test("skip removes the delay but waits for renderer readiness", (t) => {
  const view = setup(t);
  view.skip();
  assert.equal(view.dialog.open, true);
  view.intro.ready();
  assert.equal(view.dialog.open, false);
});

test("reduced motion does not impose an intro delay", (t) => {
  const view = setup(t, true);
  view.intro.ready();
  assert.equal(view.dialog.open, false);
});

test("renderer failure dismisses the intro so the error remains accessible", (t) => {
  const view = setup(t);
  view.intro.fail();
  view.advance(3000);
  assert.equal(view.dialog.open, false);
});

test("the compass animation finishes automatically after the map is ready", (t) => {
  const view = setup(t);
  view.intro.ready();
  view.advance(2450);
  assert.equal(view.dialog.open, true);
  view.advance(100);
  assert.equal(view.dialog.open, true);
  view.advance(1500);
  assert.equal(view.dialog.open, true);
  view.dialog.handlers.animationend({ animationName: "open-dial" });
  assert.equal(view.dialog.open, false);
});

test("the render loop starts once, even when skipping during the opening", (t) => {
  const view = setup(t);
  view.intro.ready();
  view.advance(2300);
  assert.equal(view.reveals(), 0);
  view.advance(400);
  assert.equal(view.reveals(), 1);
  view.skip();
  view.advance(2000);
  assert.equal(view.reveals(), 1);
  assert.equal(view.dialog.open, false);
});

test("cancelling the loader waits for the map before revealing it", (t) => {
  const view = setup(t);
  let cancelled = false;
  view.dialog.handlers.cancel({
    preventDefault() {
      cancelled = true;
    },
  });
  assert.equal(cancelled, true);
  assert.equal(view.reveals(), 0);
  view.intro.ready();
  assert.equal(view.reveals(), 1);
  assert.equal(view.dialog.open, false);
});

test("direct links open as soon as their model is ready", (t) => {
  const view = setup(t, false, true);
  assert.equal(view.dialog.open, true);
  view.intro.ready();
  assert.equal(view.dialog.open, false);
  assert.equal(view.reveals(), 1);
});
