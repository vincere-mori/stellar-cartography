import test from "node:test";
import assert from "node:assert/strict";
import { Vector3, Object3D } from "three";
import { approach, flyTo, clearOrbit } from "../src/approach.js";
import { planeFor, placeMoon } from "../src/moons.js";
import { satellites, moonsOf } from "../src/satellites.js";

const up = new Vector3(0, 1, 0);

test("a moon on the far side stays in view on portrait screens", () => {
  for (const moon of satellites) {
    const plane = planeFor(moon.parent);
    const axis = up.clone().applyQuaternion(plane);
    const guard = moon.parent === "saturn" ? 2.25 : 2.82;
    for (const aspect of [0.38, 0.46, 0.65, 1]) {
      const r = (4.3 * moon.size) / aspect;
      const offset = new Vector3(0, 0.16, 1).setLength(r);
      clearOrbit(offset, axis, moon.axis, guard);
      const body = new Object3D();
      assert.ok(Math.abs(offset.length() - r) < 1e-8);
      for (let i = 0; i < 60; i++) {
        placeMoon(moon, body, plane, (moon.seconds * i) / 60);
        const t = Math.max(0, Math.min(1, -body.position.dot(offset) / (r * r)));
        assert.ok(body.position.addScaledVector(offset, t).length() >= guard - 1e-6, moon.id);
      }
    }
  }
});

test("approaches follow both moving moons and finish without a jump", () => {
  for (const id of ["jupiter", "saturn"]) {
    const plane = planeFor(id);
    const axis = up.clone().applyQuaternion(plane);
    const bodies = moonsOf(id).map((moon) => ({ moon, body: new Object3D() }));
    const update = (t) => bodies.forEach(({ moon, body }) => placeMoon(moon, body, plane, t));
    const pos = (item) => (item ? item.body.position : new Vector3());
    const offset = (item) =>
      item ? new Vector3(0, 0.16, 1).setLength(4.3 * item.moon.size) : new Vector3(0, 3, 10);
    const stops = [null, ...bodies];
    for (const from of stops)
      for (const to of stops) {
        if (from === to) continue;
        let time = 21;
        update(time);
        const target = pos(from).clone();
        const eye = target.clone().add(offset(from));
        const path = approach(eye, target, pos(to).clone(), offset(to), axis, from, 0.1);
        const prev = eye.clone();
        for (let i = 0; path.t < 1 && i < 300; i++) {
          const dt = i % 3 === 0 ? 1 / 30 : 1 / 60;
          time += dt;
          update(time);
          path.origin.copy(pos(from));
          path.focus.copy(pos(to));
          flyTo(path, dt, eye, target);
          assert.ok(eye.length() > (id === "saturn" ? 2.19 : 2.76), id);
          assert.ok(eye.distanceTo(prev) < 0.7);
          prev.copy(eye);
        }
        assert.equal(path.t, 1);
        assert.ok(target.distanceTo(pos(to)) < 1e-8);
        assert.ok(eye.sub(target).distanceTo(offset(to)) < 1e-8);
      }
  }
});

test("turning and zooming partway through a flight steers the final view", () => {
  const target = new Vector3(),
    eye = new Vector3(0, 3, 10);
  const focus = new Vector3(5, 0, 0),
    offset = new Vector3(0, 0, 1);
  const path = approach(eye, target, focus, offset, up, null, 0.45);
  flyTo(path, path.duration / 2, eye, target);
  eye.sub(target).multiplyScalar(0.73).applyAxisAngle(up, 0.33).add(target);
  const previous = eye.clone();
  flyTo(path, 1 / 60, eye, target);
  assert.ok(eye.distanceTo(previous) < 0.25);
  assert.ok(path.t < 1);
  flyTo(path, Infinity, eye, target);
  assert.ok(target.distanceTo(focus) < 1e-8);
  assert.ok(Math.abs(target.distanceTo(eye) - 0.73) < 1e-8);
  assert.ok(eye.x > target.x);
});
