import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { passage } from "../src/transit.js";
import { SpaceScene } from "../src/scene.js";
import { solarRoute, getObject } from "../src/catalog.js";

test("the departure recedes and the destination approaches in both directions on every solar route", () => {
  const orientation = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.6, 1.2, 0.2));
  for (const [width, height] of [
    [1280, 625],
    [390, 700],
    [844, 342],
  ]) {
    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 900);
    if (width >= 1000) camera.setViewOffset(width, height, -width * 0.105, 0, width, height);
    const a = camera.clone(),
      b = camera.clone();
    const distance = (id) =>
      SpaceScene.prototype.orbitDistance.call({ camera }, getObject(id)) * Math.hypot(1, 0.3);
    for (const from of solarRoute)
      for (const to of solarRoute) {
        if (from === to) continue;
        const direction = Math.sign(solarRoute.indexOf(to) - solarRoute.indexOf(from));
        const start = distance(from),
          end = distance(to);
        let previousA = 0,
          previousB = Infinity;
        for (let i = 0; i <= 100; i++) {
          passage(i / 100, start, orientation, direction, end, camera, a, b);
          a.updateMatrixWorld();
          b.updateMatrixWorld();
          const depthA = -a.matrixWorldInverse.elements[14];
          const depthB = -b.matrixWorldInverse.elements[14];
          assert.ok(depthA > previousA && depthB < previousB);
          previousA = depthA;
          previousB = depthB;
          if (i === 0) {
            const origin = new THREE.Vector3(0, 0, start).applyQuaternion(orientation);
            assert.ok(a.position.distanceTo(origin) < 1e-9);
            assert.ok(a.projectionMatrix.equals(camera.projectionMatrix));
          }
          if (i >= 40 && i <= 60) {
            const x = new THREE.Vector3().project(a);
            const y = new THREE.Vector3().project(b);
            assert.ok((y.x - x.x) * direction > 0.95);
            for (const p of [x, y])
              assert.ok(Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) < 1);
          }
          if (i === 100) {
            const target = new THREE.Vector3(0, 0.3, 1).setLength(end);
            assert.ok(b.position.distanceTo(target) < 1e-9);
            assert.ok(
              Math.abs(b.projectionMatrix.elements[8] - camera.projectionMatrix.elements[8]) <
                1e-10,
            );
          }
        }
      }
  }
});

function departure() {
  const scene = Object.create(SpaceScene.prototype);
  scene.camera = new THREE.PerspectiveCamera(44, 2, 0.1, 3000);
  scene.camera.position.set(0, 3, 10);
  scene.camera.lookAt(0, 0, 0);
  scene.activeObject = getObject("mercury");
  scene.mode = "orbit";
  scene.objectGroup = new THREE.Group();
  scene.scene = new THREE.Scene().add(scene.objectGroup);
  scene.background = new THREE.Points();
  scene.background.material.uniforms = { uTime: { value: 0 } };
  scene.controls = { target: new THREE.Vector3() };
  scene.callbacks = {};
  scene.warm = () => ({ model: new THREE.Group(), ready: false });
  scene.worldPosition = () => new THREE.Vector3();
  return scene;
}

test("late models hold the departure in frame and cancellation releases both scenes", () => {
  const scene = departure();
  const renders = [];
  scene.renderer = {
    autoClear: true,
    render(stage) {
      renders.push(stage);
    },
  };
  scene.startFlight(getObject("venus"));
  const { pair, entry } = scene.flight;
  for (let i = 0; i < 6; i++) scene.travel(0.2);
  assert.ok(scene.flight.progress < 0.1);
  assert.equal(renders.at(-1), pair.departure);
  assert.ok(!renders.includes(pair.stage));
  entry.ready = true;
  for (let i = 0; i < 12; i++) scene.travel(0.2);
  assert.ok(scene.flight.progress > 0.48 && scene.flight.progress < 0.55);
  assert.deepEqual(renders.slice(-3), [scene.scene, pair.departure, pair.stage]);
  assert.ok(scene.renderer.autoClear);
  scene.releasePassage(true);
  assert.equal(scene.objectGroup.parent, null);
  assert.equal(entry.model.parent, null);
});

test("reduced motion skips both transit cameras", () => {
  const scene = departure();
  scene.reducedMotion = true;
  scene.startFlight(getObject("venus"));
  assert.equal(scene.flight.pair, undefined);
  let arrived = false;
  scene.finishFlight = () => {
    arrived = true;
  };
  scene.renderObject = () => {};
  scene.travel(0.01);
  assert.ok(arrived);
});
