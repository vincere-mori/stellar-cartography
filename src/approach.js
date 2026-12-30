import * as THREE from "three";

const { clamp, smootherstep, lerp } = THREE.MathUtils;

// поднимаем камеру над орбитой, если на дальнем участке ей помешает планета
export function clearOrbit(offset, axis, orbit, radius) {
  const distance = offset.length();
  if (orbit - distance >= radius) return;
  const tangent = Math.sqrt(orbit * orbit - radius * radius);
  const reach =
    distance > tangent
      ? (distance * tangent) / orbit
      : (orbit * orbit + distance * distance - radius * radius) / (2 * orbit);
  const height = offset.dot(axis);
  if (distance * distance - height * height <= reach * reach) return;
  const up = Math.sqrt(distance * distance - reach * reach);
  offset
    .addScaledVector(axis, -height)
    .setLength(reach)
    .addScaledVector(axis, height < 0 ? -up : up);
}

export function approach(eye, target, focus, offset, axis, source, minDistance) {
  const origin = target.clone();
  const start = eye.clone().sub(origin);
  const span = origin.distanceTo(focus);
  const reach = Math.max(start.length(), offset.length());
  const distance = Math.log(reach / Math.min(start.length(), offset.length()));
  const duration =
    span < 0.01 ? 0.7 + 0.22 * distance : 2.14 + 0.32 * Math.log1p(span) + 0.15 * distance;
  const side = start.dot(axis) + offset.dot(axis) < 0 ? -1 : 1;
  const lift = axis.clone().multiplyScalar(side);
  // вид сверху раскрывает орбиты между уходом и подлётом
  const height = Math.min(1, span / 2) * Math.max(3.45, span * 0.61);
  const turn = new THREE.Vector3().crossVectors(axis, focus.clone().sub(origin)).normalize();
  lift.addScaledVector(turn, 0.18).normalize();
  const turnAxis = new THREE.Vector3().crossVectors(start, offset);
  if (turnAxis.lengthSq() < 1e-10) {
    turnAxis.crossVectors(
      start,
      Math.abs(start.y) < 0.9 * start.length()
        ? new THREE.Vector3(0, 1, 0)
        : new THREE.Vector3(1, 0, 0),
    );
  }
  turnAxis.normalize();
  return {
    turnAxis,
    angle: start.angleTo(offset),
    spin: 0,
    axis,
    t: 0,
    duration,
    origin,
    start,
    focus,
    offset,
    source,
    lift,
    height,
    minDistance,
    previous: start.clone(),
    rotation: new THREE.Quaternion(),
    zoom: 1,
    direction: new THREE.Vector3(),
    steer: new THREE.Quaternion(),
  };
}

// изменения через OrbitControls накапливаются поверх траектории
export function flyTo(m, dt, eye, target) {
  const v = m.direction.subVectors(eye, target);
  if (v.distanceToSquared(m.previous) > 1e-12) {
    m.zoom = clamp(
      (m.zoom * v.length()) / m.previous.length(),
      m.minDistance / m.offset.length(),
      120 / m.offset.length(),
    );
    m.steer.setFromUnitVectors(m.previous.normalize(), v.normalize());
    m.rotation.premultiply(m.steer).normalize();
  }
  m.t = Math.min(1, m.t + dt / m.duration);
  const t = 0.58 * m.t + 0.42 * smootherstep(m.t, 0, 1);
  const k = smootherstep(t, 0, 1);
  const rise = Math.sin(Math.PI * t) ** 2;
  const r = Math.exp(lerp(Math.log(m.start.length()), Math.log(m.offset.length()), k));

  v.copy(m.start)
    .normalize()
    .applyAxisAngle(m.turnAxis, m.angle * k);
  if (m.spin) v.applyAxisAngle(m.axis, m.spin * k);
  target.lerpVectors(m.origin, m.focus, smootherstep(t, 0.09, 0.91));
  v.multiplyScalar(r)
    .addScaledVector(m.lift, m.height * rise)
    .applyQuaternion(m.rotation)
    .multiplyScalar(m.zoom);
  if (t === 1) v.copy(m.offset).applyQuaternion(m.rotation).multiplyScalar(m.zoom);
  eye.copy(target).add(v);
  m.previous.copy(v);
}
