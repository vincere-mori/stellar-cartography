import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { animateModel } from "../src/motion.js";
import { getObject, solarRoute, objects } from "../src/catalog.js";
import { makeObject, randomGenerator } from "../src/models.js";
import { makeStar } from "../src/stars.js";
import { makeCloud } from "../src/nebula.js";
import { SpaceScene } from "../src/scene.js";
import { views } from "../src/views.js";

test("the Sun, eight planets and the Moon follow their order in the atlas", () => {
  const planets = solarRoute.filter((id) => getObject(id).category === "planet");
  assert.deepEqual(planets, [
    "mercury",
    "venus",
    "earth",
    "mars",
    "jupiter",
    "saturn",
    "uranus",
    "neptune",
  ]);
  assert.equal(solarRoute.indexOf("moon"), solarRoute.indexOf("earth") + 1);
  assert.equal(objects.length, 16);
});

test("Earth has separate terrain, clouds and air and can hold a city in view", async (t) => {
  const maps = [];
  t.mock.method(THREE.TextureLoader.prototype, "loadAsync", async (url) => {
    maps.push(url.split("/").pop());
    return new THREE.Texture();
  });
  const earth = makeObject(getObject("earth"));
  await earth.userData.ready;
  const layers = earth.children;
  assert.deepEqual(maps, ["earth-map.webp", "earth-lights.webp", "earth-clouds.webp"]);
  const radii = layers.map((mesh) => mesh.geometry.parameters.radius);
  assert.ok(radii[0] < radii[1] && radii[1] < radii[2]);
  const u = layers[0].material.uniforms;
  animateModel(earth, 1, 1, "full");
  const phase = u.uPhase.value;
  assert.ok(phase > 0);
  animateModel(earth, 1, 0, "full");
  assert.equal(u.uPhase.value, phase);
  animateModel(earth, 1, 0, "night", true);
  assert.equal(u.uPhase.value, 0);
  assert.ok(Math.cos(u.uAngle.value) < 0);
  animateModel(earth, 2, 0.2, "day", true);
  assert.ok(Math.cos(u.uAngle.value) > 0.8);
  assert.equal(layers[1].material.uniforms.uTime.value, 2);
});

test("the new planets animate and Venus exposes its radar layer only on request", async (t) => {
  t.mock.method(THREE.TextureLoader.prototype, "loadAsync", async () => new THREE.Texture());
  for (const id of solarRoute.filter((id) => id !== "sun" && id !== "saturn")) {
    const model = makeObject(getObject(id));
    await model.userData.ready;
    const u = model.children[0].material.uniforms;
    animateModel(model, 1, 1, "full");
    assert.notEqual(u.uPhase.value, 0, id);
    for (const [slug] of views[id]) {
      animateModel(model, 1, 0, slug, true);
      assert.equal(u.uPhase.value, 0, id);
      if (id === "venus") assert.equal(u.uRadar.value, slug === "radar" ? 1 : 0);
    }
  }
});

test("the sunspot camera follows the rotating surface and holds its longitude", () => {
  const star = makeStar(false, randomGenerator(319), () => new THREE.Object3D());
  animateModel(star, 120, 120, "full");
  const scene = Object.create(SpaceScene.prototype);
  scene.mode = "orbit";
  scene.camera = new THREE.PerspectiveCamera();
  scene.controls = { target: new THREE.Vector3() };
  scene.objectGroup = star;
  const spots = views.sun.find(([slug]) => slug === "spots");
  scene.inspect(spots);
  const target = scene.motion.to.clone();
  assert.ok(Math.abs(star.rotation.y) > 1);
  animateModel(star, 121, 1, scene.view);
  assert.ok(star.worldToLocal(target).distanceTo(new THREE.Vector3(...spots[2])) < 1e-6);
  assert.equal(star.children[0].material.uniforms.uTime.value, 121);
});

test("the clouds in deep space and Saturn's rings use the same animation clock", () => {
  const saturn = makeObject(getObject("saturn"));
  animateModel(saturn, 12, 0.1, "full");
  for (const mesh of saturn.children) assert.equal(mesh.material.uniforms.uTime.value, 12);
  for (const id of ["crab", "orion", "eagle", "pleiades"]) {
    const cloud = makeCloud(getObject(id).model);
    animateModel(cloud, 15, 0.1, "full");
    assert.equal(cloud.material.uniforms.uTime.value, 15, id);
  }
});
