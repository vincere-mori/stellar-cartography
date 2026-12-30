import test from "node:test";
import assert from "node:assert/strict";
import { access } from "node:fs/promises";
import * as THREE from "three";
import { getObject } from "../src/catalog.js";
import { moonsOf, satellites, satelliteLink } from "../src/satellites.js";
import { placeMoon, planeFor } from "../src/moons.js";
import { SpaceScene } from "../src/scene.js";

test("every moon has a parent planet, local maps and a shareable close view", async () => {
  assert.equal(new Set(satellites.map((m) => m.id)).size, 12);
  for (const { parent, id } of satellites) {
    assert.equal(getObject(parent).category, "planet");
    for (const suffix of ["", "-low", "-map"])
      await access(new URL("../assets/" + id + suffix + ".webp", import.meta.url));
    assert.deepEqual(satelliteLink("#" + parent + "/" + id + "/close"), {
      parent,
      id,
      mode: "close",
    });
    assert.deepEqual(satelliteLink("#" + parent + "/moons"), { parent, id: "moons" });
  }
  assert.equal(satelliteLink("#saturn/titan/infrared").mode, "infrared");
  for (const hash of [
    "#venus/moons",
    "#saturn/io",
    "#jupiter/io/infrared",
    "#jupiter/full",
    "#earth/moon/close/x",
    "#jupiter/__proto__",
  ])
    assert.equal(satelliteLink(hash), null);
});

test("moons complete a closed orbit keeping one face towards their planet", () => {
  const body = new THREE.Object3D();
  for (const moon of satellites) {
    const plane = planeFor(moon.parent);
    const inward = () =>
      body.position.clone().negate().normalize().applyQuaternion(body.quaternion.clone().invert());
    placeMoon(moon, body, plane, 0);
    const initial = body.position.clone(),
      face = inward();
    placeMoon(moon, body, plane, moon.seconds / 4);
    assert.ok(Math.abs(body.position.length() - moon.axis) < 1e-6);
    assert.ok(Math.abs(initial.dot(body.position)) < 1e-6);
    assert.ok(face.distanceTo(inward()) < 1e-6);
    placeMoon(moon, body, plane, Math.abs(moon.seconds));
    assert.ok(initial.distanceTo(body.position) < 1e-6);
  }
  const [io, europa, ganymede] = moonsOf("jupiter");
  assert.equal(io.seconds * 2, europa.seconds);
  assert.equal(europa.seconds * 2, ganymede.seconds);
  assert.ok(moonsOf("neptune")[0].seconds < 0);
});

test("close views follow the chosen terrain through a quarter turn, pause and return", () => {
  for (const moon of moonsOf("jupiter").slice(0, 2)) {
    const body = new THREE.Object3D(),
      plane = planeFor("jupiter");
    const scene = Object.create(SpaceScene.prototype);
    scene.mode = "orbit";
    scene.activeObject = getObject("jupiter");
    scene.nearest = 2.86;
    scene.camera = new THREE.PerspectiveCamera(44, 1.6, 0.1, 900);
    scene.camera.position.set(0, 3, 10);
    scene.controls = { target: new THREE.Vector3() };
    scene.system = {
      plane,
      axis: new THREE.Vector3(0, 1, 0).applyQuaternion(plane),
      bodies: [{ moon, body }],
      time: 0,
      load() {},
      update(step) {
        this.time += step;
        placeMoon(moon, body, plane, this.time);
      },
    };
    scene.system.update(0);
    scene.inspectMoon(moon.id, "close");
    for (let i = 0; i < 64; i++) {
      scene.followMoon(0.0625, 0.0625);
      if (scene.motion) scene.advance(0.0625);
    }
    const local = () => body.worldToLocal(scene.camera.position.clone());
    const before = local();
    scene.followMoon(moon.seconds / 4, 0.1);
    assert.ok(before.distanceTo(local()) < 1e-6);
    assert.ok(scene.controls.target.distanceTo(body.position) < 1e-6);
    const paused = scene.camera.position.clone();
    scene.followMoon(0, 0.1);
    assert.ok(paused.distanceTo(scene.camera.position) < 1e-6);
    scene.reducedMotion = true;
    scene.inspectMoon("full");
    assert.equal(scene.controls.minDistance, 2.86);
    assert.equal(scene.controls.target.length(), 0);
    assert.equal(scene.motion, null);
  }
});

test("switching Titan's spectrum preserves a manually framed view", () => {
  const scene = Object.create(SpaceScene.prototype);
  const titan = { moon: moonsOf("saturn").find((m) => m.id === "titan") };
  scene.mode = "orbit";
  scene.system = { bodies: [titan], focus: titan, mode: "full" };
  scene.camera = new THREE.PerspectiveCamera();
  scene.camera.position.set(2.5, 3.6, 7.1);
  const eye = scene.camera.position.clone();
  for (const mode of ["infrared", "close"]) {
    scene.inspectMoon("titan", mode);
    assert.equal(scene.system.mode, mode);
    assert.ok(scene.camera.position.equals(eye));
    assert.ok(!scene.motion);
  }
});
