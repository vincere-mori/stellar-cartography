import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { wheelDelta, WheelZoom } from "../src/wheel.js";
import { flybyRoute } from "../src/transit.js";
import { orbits, Flyby } from "../src/orrery.js";
import { objects, solarRoute, atlasOrder, mapObjects } from "../src/catalog.js";
import { satellites, satelliteLink } from "../src/satellites.js";
import { parseView } from "../src/views.js";
import { SpaceScene } from "../src/scene.js";

test("wheel input works in pixels, lines and pages", () => {
  for (const [deltaMode, deltaY] of [
    [0, -320],
    [1, -10],
    [2, -0.5],
  ])
    assert.equal(wheelDelta({ deltaMode, deltaY }, 640), 320 / 660);
});

test("zoom holds between scales and immediately reverses a long scroll", () => {
  for (const fps of [15, 30, 60, 144]) {
    const wheel = new WheelZoom(0, "earth");
    wheel.push(0.47);
    for (let i = 0; i < fps; i++) wheel.step(1 / fps, 0, 1);
    assert.equal(wheel.value, 0.47);
    wheel.push(1.53);
    const current = wheel.step(1 / fps, 0, 1);
    wheel.push(-0.15);
    assert.ok(wheel.step(1 / fps, 0, 1) < current);
    wheel.push(-1);
    for (let i = 0; i < 2 * fps; i++) wheel.step(1 / fps, 0, 1);
    assert.equal(wheel.value, 0);
  }
});

test("one scroll crosses both scales, waits for a model and returns to the galaxy", () => {
  const scene = Object.create(SpaceScene.prototype);
  scene.mode = "map";
  scene.models = new Map([["neptune", {}]]);
  scene.camera = new THREE.PerspectiveCamera();
  scene.controls = { minDistance: 1 };
  scene.callbacks = { onScrollStart: () => {}, onScale: () => {} };
  scene.startGalaxy = (back) => {
    scene.flight = { galactic: true, back };
  };
  scene.startFlight = (object, back) => {
    scene.flight = { object, zoom: { back }, entry: { ready: back } };
  };
  const stops = [];
  scene.finishFlight = function () {
    const f = this.flight;
    this.mode = f.galactic ? (f.back ? "map" : "system") : f.zoom.back ? "system" : "orbit";
    if (this.mode === "orbit") {
      this.activeObject = f.object;
      this.camera.position.z = f.object.radius * Math.hypot(1, 0.3);
    }
    stops.push(this.mode);
    this.flight = this.wheel = null;
  };
  const run = () => {
    for (let i = 0; i < 210; i++) if (scene.wheel) scene.advanceWheel(1 / 60);
  };
  scene.scroll(2, "neptune");
  run();
  assert.equal(scene.flight.object.id, "neptune");
  assert.ok(scene.wheel.value > 1 && scene.wheel.value < 1.5);
  scene.flight.entry.ready = true;
  run();
  scene.scroll(-2);
  run();
  assert.deepEqual(stops, ["system", "orbit", "system", "map"]);
});

test("flybys follow the order of orbits in either direction, without a second Earth on lunar flights", () => {
  const worlds = ["venus", "earth", "mars", "jupiter", "saturn", "uranus"];
  assert.deepEqual(flybyRoute("mercury", "neptune"), worlds);
  assert.deepEqual(flybyRoute("neptune", "mercury"), worlds.reverse());
  assert.deepEqual(flybyRoute("moon", "saturn"), ["mars", "jupiter"]);
  assert.deepEqual(flybyRoute("moon", "earth"), []);
  assert.deepEqual(flybyRoute("uranus", "neptune"), []);
});

test("the camera clears every globe and ring, and all intermediate planets enter the frame", () => {
  const bodies = new Map(
    orbits.map((orbit) => [
      orbit[0],
      {
        orbit,
        globe: new THREE.Mesh(),
        rings: ["saturn", "uranus"].includes(orbit[0]) ? new THREE.Mesh() : null,
      },
    ]),
  );
  const ids = flybyRoute("sun", "neptune");
  const route = new Flyby({ bodies, fade() {} }, ids);
  for (const aspect of [0.46, 1, 1.78, 2.6]) {
    for (const direction of [-1, 1]) {
      const seen = new Set();
      for (let i = 0; i < 850; i++) {
        const id = route.update(i / 60, aspect, direction);
        route.camera.updateMatrixWorld();
        route.layer.updateMatrixWorld();
        for (const { group, id: name } of route.bodies) {
          if (!group.visible) continue;
          const position = group.getWorldPosition(new THREE.Vector3());
          const radius = group.scale.x * (name === "saturn" ? 2.26 : name === "uranus" ? 1.89 : 1);
          assert.ok(position.distanceTo(route.camera.position) > radius);
          position.project(route.camera);
          if (name === id && Math.max(Math.abs(position.x), Math.abs(position.y)) < 0.75)
            seen.add(id);
        }
      }
      assert.deepEqual([...seen], ids);
    }
  }
});

test("every atlas object has a map or orbit entry and an addressable view", () => {
  const all = new Set([...objects, ...satellites].map((o) => o.id));
  assert.equal(all.size, 27);
  assert.equal(satellites.length, 12);
  assert.deepEqual(new Set(atlasOrder), new Set(objects.map((o) => o.id)));
  assert.deepEqual(new Set([...solarRoute, ...mapObjects.map((o) => o.id)]), new Set(atlasOrder));
  for (const id of atlasOrder) assert.equal(parseView("#" + id + "/full").id, id);
  for (const { parent, id } of satellites) {
    assert.ok(solarRoute.includes(parent));
    assert.equal(satelliteLink("#" + parent + "/" + id).id, id);
  }
});

test("a long scroll only decelerates at the requested destination", () => {
  const wheel = new WheelZoom(0.985, "earth");
  wheel.push(1);
  assert.equal(wheel.step(1 / 60, 0, 1), 1);
  assert.ok(wheel.step(1 / 60, 1, 2) > 1.015);
  wheel.push(-1);
  assert.equal(wheel.step(1 / 60, 1, 2), 1);
  assert.ok(wheel.step(1 / 60, 0, 1) < 0.985);
});

test("frames arriving once a second do not stretch each wheel segment into ten seconds", () => {
  for (const fps of [1, 2, 5, 10, 30, 60, 120]) {
    const wheel = new WheelZoom(0, "saturn");
    wheel.push(2);
    for (const start of [0, 1]) {
      for (let i = 0; i < Math.ceil(1.6 * fps); i++) wheel.step(1 / fps, start, start + 1);
      assert.equal(wheel.value, start + 1);
    }
  }
});
