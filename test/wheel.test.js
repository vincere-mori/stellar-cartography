import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { MoonSystem, placeMoon, planeFor } from "../src/moons.js";
import { hitBody, wheelDelta, WheelZoom } from "../src/wheel.js";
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
  assert.ok(scene.wheel.value > 1.7 && scene.wheel.value < 1.8);
  assert.equal(scene.wheel.target, 2);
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

test("the pointer picks the closest visible body and ignores empty sky", () => {
  const points = [
    { id: "jupiter", x: 80, y: 100, r: 29, visible: true },
    { id: "europa", x: 104, y: 103, r: 2, visible: true },
    { id: "io", x: 104, y: 100, r: 5, visible: false },
    { id: "orion", x: 243, y: 140, visible: true },
  ];
  assert.equal(hitBody(points, 104, 100), "europa");
  assert.equal(hitBody(points, 61, 92), "jupiter");
  assert.equal(hitBody(points, 230, 140), "orion");
  assert.equal(hitBody(points, 151, 93), null);
});

test("empty sky zooms around the pointer without entering the Solar System", () => {
  const scene = Object.create(SpaceScene.prototype);
  scene.mode = "map";
  scene.width = 1280;
  scene.height = 640;
  scene.controls = { target: new THREE.Vector3(), minDistance: 38 };
  const camera = (scene.camera = new THREE.PerspectiveCamera(30, 2, 0.1, 900));
  camera.position.z = scene.mapDistance();
  camera.updateMatrixWorld();
  const point = new THREE.Vector3(
    0.5,
    0.25,
    scene.controls.target.clone().project(camera).z,
  ).unproject(camera);
  scene.scroll(0.36, undefined, undefined, 960, 240);
  for (let i = 0; i < 3; i++) {
    scene.advanceDolly(0.1);
    camera.updateMatrixWorld();
    const screen = point.clone().project(camera);
    assert.ok(Math.abs(screen.x - 0.5) < 1e-6 && Math.abs(screen.y - 0.25) < 1e-6);
  }
  assert.ok(camera.position.z < scene.mapDistance());
  assert.equal(scene.wheel, null);
  scene.scroll(-1, undefined, undefined, 960, 240);
  scene.advanceDolly(0.3);
  assert.ok(scene.controls.target.length() < 1e-6);
  assert.equal(camera.position.z, scene.mapDistance());
});

test("the solar marker stops at the overview until the pointer selects a planet", () => {
  const scene = Object.create(SpaceScene.prototype);
  scene.mode = "map";
  scene.scroll(3, "system");
  assert.equal(scene.wheel.target, 1);
  scene.scroll(0.8, "jupiter");
  assert.equal(scene.wheel.id, "jupiter");
  assert.equal(scene.wheel.target, 1.8);
});

test("wheel zoom tracks each moving moon, can reverse halfway and restores the planet", () => {
  for (const moon of satellites) {
    const scene = Object.create(SpaceScene.prototype);
    scene.mode = "orbit";
    scene.activeObject = objects.find((o) => o.id === moon.parent);
    scene.nearest = 2.86;
    scene.camera = new THREE.PerspectiveCamera(44, 1.75, 0.1, 900);
    scene.camera.position.set(0, 0.3, 1).multiplyScalar(scene.orbitDistance(scene.activeObject));
    const start = scene.camera.position.clone();
    scene.controls = { target: new THREE.Vector3(), minDistance: 2.86, update() {} };
    scene.callbacks = { onScrollStart() {}, onScale() {}, onApproach() {}, onMoonStop() {} };
    const item = { moon, body: new THREE.Object3D() };
    const plane = planeFor(moon.parent);
    placeMoon(moon, item.body, plane, 0);
    scene.system = {
      bodies: [item],
      axis: new THREE.Vector3(0, 1, 0).applyQuaternion(plane),
      show: true,
      load() {},
    };
    let time = 0;
    const advance = () => {
      for (let i = 0; i < 110 && scene.wheel; i++) {
        time += 1 / 60;
        placeMoon(moon, item.body, plane, time);
        scene.advanceWheel(1 / 60);
        if (scene.flight) scene.moonFrame(scene.flight.progress);
      }
    };
    scene.scroll(0.48, undefined, moon.id);
    advance();
    assert.ok(scene.flight.lunar, moon.id);
    scene.scroll(-0.48);
    advance();
    assert.equal(scene.system.focus, null);
    assert.ok(scene.camera.position.distanceTo(start) < 1e-6, moon.id);
    scene.scroll(1, undefined, moon.id);
    advance();
    assert.equal(scene.system.focus, item);
    assert.ok(scene.controls.target.distanceTo(item.body.position) < 1e-6, moon.id);
    assert.equal(scene.wheel, null);
    scene.scroll(-1);
    advance();
    assert.equal(scene.system.focus, null);
    assert.ok(scene.controls.target.length() < 1e-6, moon.id);
    assert.ok(scene.camera.position.distanceTo(start) < 1e-6, moon.id);
  }
});

test("the next wheel target can be picked before the current zoom ends", () => {
  const scene = Object.create(SpaceScene.prototype);
  const camera = new THREE.PerspectiveCamera(44, 2, 0.1, 900);
  camera.position.z = 12;
  camera.updateMatrixWorld();
  scene.width = 1200;
  scene.height = 600;
  scene.mode = "flight";
  scene.wheel = new WheelZoom(0.83, "system");
  scene.wheel.target = scene.wheel.request = 1;
  scene.flight = { galactic: true, wide: camera };
  scene.orrery = {
    bodies: new Map([
      [
        "jupiter",
        { id: "jupiter", globe: new THREE.Group(), projected: new THREE.Vector3(), size: 2.24 },
      ],
    ]),
  };
  const id = hitBody(scene.nearbyBodies(), 600, 300);
  assert.equal(id, "jupiter");
  scene.scroll(1, id);
  scene.scroll(0.1, "saturn");
  assert.equal(scene.wheel.id, "jupiter");

  scene.flight = { zoom: {} };
  scene.camera = camera;
  scene.activeObject = objects.find((o) => o.id === id);
  scene.wheel.value = 1.81;
  scene.wheel.request = scene.wheel.target = 2;
  const moon = satellites.find((m) => m.id === "europa");
  const body = new THREE.Object3D();
  body.position.x = 4;
  let loaded;
  scene.system = Object.assign(Object.create(MoonSystem.prototype), {
    show: true,
    bodies: [{ moon, body }],
    load(item) {
      loaded = item.moon.id;
    },
  });
  const x = (1 + body.position.clone().project(camera).x) * 600;
  const target = hitBody(scene.nearbyMoons(), x, 300);
  scene.scroll(1, undefined, target);
  assert.equal(scene.wheel.moon, "europa");
  assert.equal(loaded, "europa");
  assert.equal(scene.wheel.target, 3);
  body.position.set(0, 0, -4);
  assert.equal(hitBody(scene.nearbyMoons(), 600, 300), null);
});
