import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { sphere, setDetail } from "../src/spheres.js";
import { uploadSurface } from "../src/worlds.js";
import { getObject } from "../src/catalog.js";
import { makeObject, disposeGroup, prepareCrab } from "../src/models.js";
import { SpaceScene } from "../src/scene.js";

test("distant bodies share coarse grids and regain full detail on approach", () => {
  const camera = new THREE.PerspectiveCamera(44, 2, 0.1, 900);
  const full = sphere(2.45, 160, 96);
  const planet = new THREE.Mesh(full);
  const ring = new THREE.Mesh(new THREE.RingGeometry(3, 4, 100));
  const band = ring.geometry;
  const model = new THREE.Group().add(planet, ring);
  const moonFull = sphere(1, 128, 80);
  const body = new THREE.Mesh(moonFull);
  body.scale.setScalar(0.15);
  body.position.z = 5;
  const moons = { bodies: [{ body }] };

  camera.position.z = 230;
  setDetail(camera, 640, model, moons);
  assert.ok(planet.geometry.index.count < full.index.count / 20);
  assert.equal(planet.geometry.parameters.radius, 2.45);
  camera.position.z = 10;
  setDetail(camera, 640, model, moons);
  assert.equal(planet.geometry, full);
  assert.notEqual(body.geometry, moonFull);
  camera.position.z = 5.6;
  setDetail(camera, 640, model, moons);
  assert.equal(body.geometry, moonFull);
  assert.equal(ring.geometry, band);
});

test("uploads cover every row once and build mipmaps on the last strip", async (t) => {
  const old = globalThis.requestAnimationFrame;
  let frame = 0;
  globalThis.requestAnimationFrame = (cb) => cb(++frame);
  t.after(() => {
    if (old) globalThis.requestAnimationFrame = old;
    else delete globalThis.requestAnimationFrame;
  });
  const data = new Uint8Array(1024 * 1030 * 4);
  const texture = new THREE.DataTexture(data, 1024, 1030);
  texture.generateMipmaps = true;
  const copies = [];
  const renderer = {
    initTexture(map) {
      assert.equal(map.source.dataReady, false);
    },
    copyTextureToTexture(strip, map, region, position) {
      assert.equal(strip.image.data.byteOffset, position.y * 1024 * 4);
      assert.equal(strip.image.data.byteLength, strip.image.height * 1024 * 4);
      copies.push([frame, position.y, strip.image.height, map.generateMipmaps]);
    },
  };
  await uploadSurface(renderer, texture, () => false);
  assert.deepEqual(copies, [
    [1, 0, 512, false],
    [2, 512, 512, false],
    [3, 1024, 6, true],
  ]);
  assert.equal(texture.source.dataReady, true);

  copies.length = 0;
  await uploadSurface(renderer, texture, () => copies.length === 1);
  assert.equal(copies.length, 1);
  assert.equal(texture.source.dataReady, true);
  assert.equal(texture.generateMipmaps, true);
});

test("only sustained slow frames in auto mode reduce detail in flight", () => {
  for (const quality of ["auto", "high", "low"]) {
    const scene = Object.create(SpaceScene.prototype);
    let changes = 0;
    Object.assign(scene, {
      mode: "flight",
      quality,
      flight: {},
      lastFrame: 0,
      fpsStart: 0,
      frames: 0,
      time: 0,
      travel() {},
      applyQuality() {
        changes++;
      },
    });
    scene.frame(150);
    scene.frame(167);
    assert.equal(changes, 0);
    for (let n = 1; n <= 15; n++) scene.frame(167 + n * 40);
    assert.equal(changes, quality === "auto" ? 1 : 0);
  }
});

for (const stage of ["galactic", "zoom", "lunar", "deep"])
  test(stage + " flight keeps the refresh rate and resolution", () => {
    const scene = Object.create(SpaceScene.prototype);
    let frames = 0;
    Object.assign(scene, {
      mode: "flight",
      quality: "auto",
      flight: { [stage]: true },
      lastFrame: 0,
      nextIdleFrame: 0,
      fpsStart: 0,
      frames: 0,
      time: 0,
      travel() {
        frames++;
      },
      applyQuality() {
        assert.fail("unexpected resolution change");
      },
    });
    for (let n = 1; n <= 36; n++) scene.frame((n * 1000) / 144);
    assert.equal(frames, 36);
    for (let n = 1; n <= 15; n++) scene.frame(250 + n * 40);
    assert.equal(frames, 51);
    assert.ok(!scene.flight.light);
  });

test("the opening prepares planet geometry without requesting surface maps", async (t) => {
  const loads = [];
  t.mock.method(THREE.TextureLoader.prototype, "loadAsync", async (url) => {
    loads.push(url.split("/").pop());
    return new THREE.Texture();
  });
  const jupiter = makeObject(getObject("jupiter"), true);
  const earth = makeObject(getObject("earth"), true);
  assert.deepEqual(loads, []);
  await jupiter.userData.loadMaps();
  assert.deepEqual(loads, ["jupiter-map.webp"]);
  await earth.userData.loadMaps();
  assert.equal(loads.length, 4);
});

test("moon disposal returns the reserved texture once and releases its CPU copy", () => {
  const map = new THREE.DataTexture(new Uint8Array(32), 4, 2);
  map.userData.reserved = true;
  const group = new THREE.Group();
  const uniforms = { albedo: { value: map } };
  group.add(new THREE.Mesh(undefined, new THREE.ShaderMaterial({ uniforms })));
  group.add(new THREE.Mesh(undefined, new THREE.ShaderMaterial({ uniforms })));
  const spare = [];
  disposeGroup(group, spare);
  assert.equal(spare.length, 1);
  assert.equal(spare[0], map);
  assert.equal(map.image.data, null);
  assert.equal(map.source.dataReady, false);
});

test("preparing the Crab in batches preserves every filament and background star", async (t) => {
  const previous = globalThis.document;
  const ctx = { createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} };
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  t.after(() => {
    if (previous) globalThis.document = previous;
    else delete globalThis.document;
  });
  const staged = await prepareCrab();
  const direct = makeObject(getObject("crab"));
  const points = (group) => group.children.filter((child) => child.isPoints);
  const clouds = points(staged);
  assert.equal(clouds[0].geometry.attributes.position.count, 164288);
  for (const [i, mesh] of points(direct).entries()) {
    for (const attr of ["position", "size", "color"])
      assert.deepEqual(
        clouds[i].geometry.attributes[attr].array,
        mesh.geometry.attributes[attr].array,
      );
  }
  const sprites = staged.children.filter((child) => child.isSprite);
  assert.equal(new Set(sprites.map((sprite) => sprite.material.map)).size, 1);
  assert.equal(sprites[0].material.map.userData.shared, true);
  disposeGroup(direct);
  disposeGroup(staged);
});

test("only decoded surfaces drop the CPU copy after the final transfer", async (t) => {
  const old = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = (cb) => cb(0);
  t.after(() => {
    if (old) globalThis.requestAnimationFrame = old;
    else delete globalThis.requestAnimationFrame;
  });
  for (const immediate of [true, false]) {
    let rows = 0;
    const texture = new THREE.DataTexture(new Uint8Array(1024 * 1024 * 4), 1024, 1024);
    texture.userData.surface = true;
    const renderer = {
      initTexture(tex) {
        assert.ok(tex.image.data);
        if (immediate) rows += tex.image.height;
      },
      copyTextureToTexture(strip, tex) {
        assert.ok(tex.image.data);
        rows += strip.image.height;
      },
    };
    await uploadSurface(renderer, texture, () => false, immediate);
    assert.equal(rows, 1024);
    assert.equal(texture.image.data, null);
    assert.equal(texture.image.width, 1024);
  }
});
