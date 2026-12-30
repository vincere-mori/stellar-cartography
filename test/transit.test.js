import test from "node:test";
import assert from "node:assert/strict";
import { advanceFlight, journey } from "../src/transit.js";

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

test("a low frame rate does not stretch the flight", () => {
  for (const fps of [1, 5, 15, 30, 60, 144]) {
    let progress = 0;
    for (let frame = 0; frame < Math.ceil(fps * 3.15) + 1; frame++) {
      progress = advanceFlight(progress, 1 / fps, true);
    }
    assert.equal(progress, 1);
  }
  assert.equal(advanceFlight(0, 3.15, true), 1);
});

test("a slow shader holds the camera under cover until the object is ready", () => {
  const waiting = advanceFlight(0.22, 4, false);
  assert.equal(journey(waiting).cover, 1);
  assert.equal(advanceFlight(waiting, 1, false), waiting);
  assert.equal(advanceFlight(waiting, 1.8, true), 1);
});
