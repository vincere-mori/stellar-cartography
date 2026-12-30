import * as THREE from "three";

const lighting = {
  day: -0.28,
  night: -2.32,
  dawn: -1.52,
  clouds: -0.82,
};

// при выборе ракурса мягко возвращаем нужную долготу под камеру
export function animateModel(group, seconds, dt, view, snap = false) {
  const data = group.userData;
  const blend = snap ? 1 : 1 - Math.exp(-dt * 6);
  const detail = view !== "full";
  if (data.spinRate) {
    const angle = data.phase || 0;
    data.phase = detail
      ? THREE.MathUtils.lerp(angle, 0, blend)
      : THREE.MathUtils.euclideanModulo(angle + dt * data.spinRate + Math.PI, Math.PI * 2) -
        Math.PI;
  }
  group.traverse((child) => {
    const u = child.material?.uniforms;
    if (u?.uTime) u.uTime.value = seconds;
    if (u?.uPhase) u.uPhase.value = data.phase;
    if (child.userData.spin && !detail) child.rotation.y += child.userData.spin * dt;
  });
  const u = group.children[0]?.material?.uniforms;
  if (u?.uAngle)
    u.uAngle.value = THREE.MathUtils.lerp(u.uAngle.value, lighting[view] ?? -1.34, blend);
  if (u?.uRadar)
    u.uRadar.value = THREE.MathUtils.lerp(u.uRadar.value, view === "radar" ? 1 : 0, blend);
}
