import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { SpaceScene } from "../src/scene.js";
import { getObject, mapObjects, mapId, solarRoute } from "../src/catalog.js";
import {
  Orrery,
  orbits,
  orbitPoint,
  systemEye,
  systemLens,
  galaxyZoom,
  zoomCameras,
} from "../src/orrery.js";

const screens = [390 / 699, 0.85, 1, 1.28, 1.4, 1.75, 1280 / 626, 2.6];
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} vs ${b}`);

test("the solar system is one galactic location with all eight planets", () => {
  assert.deepEqual(
    orbits.map((o) => o[0]),
    solarRoute.filter((id) => id !== "moon"),
  );
  assert.equal(mapObjects.length, 7);
  for (const id of solarRoute) assert.equal(mapId(id), "sun");
  for (const object of mapObjects) assert.equal(mapId(object.id), object.id);
});

test("all eight orbits close, stay separate and fit the overview", () => {
  for (const aspect of screens) {
    const camera = new THREE.PerspectiveCamera(28, aspect, 0.1, 1200);
    camera.position.copy(systemEye(aspect));
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    systemLens(camera);
    let last = 0;
    for (const orbit of orbits) {
      const [, r, size, period] = orbit;
      if (r) assert.ok(r - size > last);
      last = r + size;
      const initial = new THREE.Vector3(),
        point = new THREE.Vector3();
      orbitPoint(orbit, 0, initial);
      for (let i = 1; i <= 120; i++) {
        orbitPoint(orbit, (i * period) / 120, point);
        near(point.length(), r);
        if (i === 120) near(initial.distanceTo(point), 0);
        point.project(camera);
        assert.ok(Math.max(Math.abs(point.x), Math.abs(point.y)) < 1, orbit[0] + " " + aspect);
      }
    }
  }
});

test("the Sun tracks its galactic position during the whole change of scale", () => {
  for (const aspect of screens) {
    const map = new THREE.PerspectiveCamera(30, aspect, 0.1, 1200);
    const wide = new THREE.PerspectiveCamera(28, aspect, 0.1, 60000);
    const eye = systemEye(aspect),
      start = new THREE.Vector3(25, 35, 90);
    const sun = new THREE.Vector3(...getObject("sun").position);
    let last = Infinity;
    for (let i = 0; i <= 100; i++) {
      const t = i / 100;
      const opacity = galaxyZoom(t, map, start, new THREE.Vector3(), sun, wide, eye);
      map.updateMatrixWorld();
      wide.updateMatrixWorld();
      assert.ok(wide.position.length() <= last);
      last = wide.position.length();
      if (i === 0) near(start.distanceTo(map.position), 0);
      if (i === 100) near(eye.distanceTo(wide.position), 0);
      if (opacity < 1) {
        const a = sun.clone().project(map),
          b = new THREE.Vector3().project(wide);
        near(a.x, b.x);
        near(a.y, b.y);
      }
    }
  }
});

test("zoom follows a moving planet without a jump in centre or radius", () => {
  for (const aspect of screens)
    for (const orbit of orbits) {
      const [id, , size] = orbit;
      const body = { id, size, globe: new THREE.Group() };
      const wide = new THREE.PerspectiveCamera(28, aspect, 0.1, 1200);
      const detail = new THREE.PerspectiveCamera(44, aspect, 0.1, 900);
      systemLens(wide);
      const eye = systemEye(aspect);
      const end = new THREE.Vector3(0, 3, 10);
      const rotation = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(1, 0, 0),
        -Math.atan(0.3),
      );
      const offset = aspect > 1.5 ? 0.21 : 0;
      for (let i = 0; i <= 100; i++) {
        orbitPoint(orbit, i / 30, body.globe.position);
        zoomCameras(i / 100, wide, eye, body, detail, rotation, end.length(), offset);
        wide.updateMatrixWorld();
        detail.updateMatrixWorld();
        const a = body.globe.position.clone().project(wide),
          b = new THREE.Vector3().project(detail);
        near(a.x, b.x);
        near(a.y, b.y);
        const z = -body.globe.position.clone().applyMatrix4(wide.matrixWorldInverse).z;
        near(
          (wide.projectionMatrix.elements[5] * size) / z,
          (detail.projectionMatrix.elements[5] * (id === "saturn" ? 2 : 2.45)) /
            detail.position.length(),
        );
        if (i === 0) near(eye.distanceTo(wide.position), 0);
        if (i === 100) near(end.distanceTo(detail.position), 0);
      }
    }
});

function makeOrrery(t) {
  const previous = globalThis.document;
  const context = { createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} };
  globalThis.document = { createElement: () => ({ getContext: () => context }) };
  t.after(() => {
    if (previous) globalThis.document = previous;
    else delete globalThis.document;
  });
  t.mock.method(THREE.TextureLoader.prototype, "load", () => new THREE.Texture());
  return new Orrery();
}

test("one set of orbit lines keeps all eight highlights on their planets", (t) => {
  const system = makeOrrery(t);
  const geometry = system.paths.geometry;
  assert.equal(geometry.instanceCount, 8);
  assert.equal(geometry.attributes.position.count, 257);
  const anchors = geometry.attributes.anchor;
  for (const dt of [0, 4, 47, 312]) {
    system.update(dt);
    for (const [i, [id]] of orbits.slice(1).entries()) {
      const { x, z } = system.bodies.get(id).globe.position;
      assert.equal(anchors.getX(i), Math.fround(x));
      assert.equal(anchors.getY(i), Math.fround(z));
    }
  }
});

test("the Sun stays visible while the galactic marker turns into the orbit view", (t) => {
  const system = makeOrrery(t);
  system.appear(0, 3000);
  assert.equal(system.paths.visible, false);
  assert.equal(system.dust.visible, false);
  assert.equal(system.beacon.material.opacity, 1);
  assert.equal(system.dust.material.opacity, 0);
  system.appear(0.36, 900);
  assert.ok(system.beacon.material.opacity > 0 && system.beacon.material.opacity < 1);
  assert.ok(system.dust.material.opacity > 0);
  system.appear(1, 116);
  assert.equal(system.paths.visible, true);
  assert.equal(system.dust.visible, true);
  assert.equal(system.beacon.visible, false);
  assert.equal(system.dust.material.opacity, 0.44);
});

test("cancelling a load prevents a late GPU upload", async (t) => {
  const scene = Object.create(SpaceScene.prototype);
  scene.models = new Map();
  scene.camera = new THREE.PerspectiveCamera();
  let uploads = 0;
  scene.renderer = {
    compileAsync: async () => {},
    initTexture: () => uploads++,
  };
  const texture = new THREE.Texture();
  let disposed = false;
  texture.addEventListener("dispose", () => {
    disposed = true;
  });
  t.mock.method(THREE.TextureLoader.prototype, "loadAsync", async () => texture);
  const object = getObject("mercury");
  const entry = scene.warm(object);
  scene.flight = { object, entry };
  scene.releasePassage(true);
  await entry.done;
  assert.equal(scene.models.size, 0);
  assert.equal(uploads, 0);
  assert.ok(disposed);
});

test("the orbit globe stays visible until the detailed planet takes over", (t) => {
  const system = makeOrrery(t);
  const jupiter = system.bodies.get("jupiter").globe;
  system.fade("jupiter", 0.68, 1, 0);
  assert.equal(jupiter.visible, true);
  assert.equal(jupiter.material.uniforms.opacity.value, 1);
  assert.equal(system.bodies.get("saturn").rings.visible, false);
  system.fade("jupiter", 0.71, 1, 0.5);
  near(jupiter.material.uniforms.opacity.value, 0.5);
  system.fade("jupiter", 0.74, 1, 1);
  assert.equal(jupiter.visible, false);
});
