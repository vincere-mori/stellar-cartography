import test from "node:test";
import assert from "node:assert/strict";
import { journey } from "../src/transit.js";

test("the first and last frames match the stationary cameras", () => {
  assert.deepEqual(journey(0), { aim: 0, dive: 0, speed: 0, cover: 0, remaining: 1 });
  assert.deepEqual(journey(1), { aim: 1, dive: 1, speed: 0, cover: 0, remaining: 0 });
});

test("the star field covers the scene change, even with a delayed frame", () => {
  for (const t of [0.44, 0.45, 0.46, 0.48, 0.5]) assert.equal(journey(t).cover, 1);
});

test("both cameras advance continuously with bounded opacity", () => {
  let previous = journey(0);
  for (let i = 1; i <= 300; i++) {
    const frame = journey(i / 300);
    for (const [name, value] of Object.entries(frame)) {
      assert.ok(value >= 0 && value <= 1);
      assert.ok(Math.abs(value - previous[name]) < 0.04);
    }
    assert.ok(frame.aim >= previous.aim && frame.dive >= previous.dive);
    assert.ok(frame.remaining <= previous.remaining);
    previous = frame;
  }
});
