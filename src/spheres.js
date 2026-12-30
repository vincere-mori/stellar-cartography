import * as THREE from "three";

const grids = new Map();
const levels = new WeakMap();
const axis = new THREE.Vector3();

// одна сетка на размер и детализацию, материалы и вращение у тел свои
export function sphere(radius, columns, rows) {
  const key = [radius, columns, rows].join("/");
  if (!grids.has(key)) {
    const meshes = [
      [28, 18],
      [64, 40],
      [columns, rows],
    ].map(([x, y]) => new THREE.SphereGeometry(radius, x, y));
    for (const geometry of meshes) {
      geometry.userData.shared = true;
      levels.set(geometry, meshes);
    }
    grids.set(key, meshes);
  }
  return grids.get(key)[2];
}

function choose(mesh, scale) {
  const meshes = levels.get(mesh.geometry);
  if (!meshes) return;
  const pixels = mesh.geometry.parameters.radius * scale;
  mesh.geometry = meshes[pixels < 26 ? 0 : pixels < 102 ? 1 : 2];
}

export function setDetail(camera, height, model, system) {
  const focal = height * 0.5 * camera.projectionMatrix.elements[5];
  axis.set(0, 0, 1).applyQuaternion(camera.quaternion);
  const depth = axis.dot(camera.position);
  for (const mesh of model.children) choose(mesh, focal / depth);
  if (!system) return;
  for (const { body } of system.bodies) {
    const scale = (focal * body.scale.x) / (depth - axis.dot(body.position));
    choose(body, scale);
    for (const child of body.children) choose(child, scale);
  }
}
