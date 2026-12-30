import * as THREE from "three";
import { glow, randomGenerator } from "./models.js";

// радиус орбиты и тела, длительность оборота в секундах, начальный угол, строка атласа
export const orbits = [
  ["sun", 0, 3, 0, 0, -1],
  ["mercury", 6.8, 0.58, 44, 2.64, 0],
  ["venus", 10.6, 0.9, 71, 0.48, 1],
  ["earth", 14.5, 1.08, 100, 3.65, 2],
  ["mars", 18.8, 0.78, 133, 1.98, 3],
  ["jupiter", 25.5, 2.24, 210, 5.92, 4],
  ["saturn", 32, 1.83, 280, 3.08, -2],
  ["uranus", 38.5, 1.43, 360, 4.37, 6],
  ["neptune", 45, 1.36, 435, 0.72, 7],
];

const tau = Math.PI * 2;
const { lerp, smoothstep, smootherstep } = THREE.MathUtils;
export function orbitPoint(orbit, time, out) {
  const [, radius, , period, phase] = orbit;
  const angle = period ? phase + (tau * time) / period : 0;
  out.set(radius * Math.cos(angle), 0, -radius * Math.sin(angle));
  return angle;
}

const tilt = (aspect) => THREE.MathUtils.degToRad(lerp(57, 22, smoothstep(aspect, 0.75, 2)));
const centre = (aspect) => lerp(0.18, -0.103, smoothstep(aspect, 0.75, 1.9));

export function systemDistance(aspect) {
  // нижняя точка орбиты Нептуна ближе к камере из-за наклона плоскости
  const a = tilt(aspect);
  const height =
    45 * Math.cos(a) +
    (45 * Math.sin(a) + 1.9) / (Math.tan((14 * Math.PI) / 180) * (0.93 - centre(aspect)));
  return Math.max(height, lerp(201, 216, smoothstep(aspect, 0.8, 1.8)) / aspect);
}
export function systemLens(camera) {
  const shift = centre(camera.aspect);
  camera.projectionMatrix.elements[9] = shift;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}
export function systemEye(aspect) {
  const elevation = tilt(aspect);
  return new THREE.Vector3(0, Math.sin(elevation), Math.cos(elevation)).multiplyScalar(
    systemDistance(aspect),
  );
}

// все восемь орбит используют одну окружность. начало дуги следует за планетой
function orbitPaths() {
  const geometry = new THREE.InstancedBufferGeometry();
  const positions = [],
    colors = [];
  for (let i = 0; i <= 256; i++) {
    const t = i / 256;
    positions.push(Math.cos(t * tau), 0, Math.sin(t * tau));
    const glow = Math.exp(-t * 12);
    colors.push(0.22 + 0.74 * glow, 0.29 + 0.42 * glow, 0.37 + 0.08 * glow);
  }
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.instanceCount = orbits.length - 1;
  const anchors = new THREE.InstancedBufferAttribute(
    new Float32Array(geometry.instanceCount * 2),
    2,
  );
  anchors.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("anchor", anchors);
  const material = new THREE.ShaderMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    uniforms: { opacity: { value: 0.44 } },
    vertexShader: `
      attribute vec2 anchor;
      varying vec3 tint;
      void main(){
        vec2 p=anchor*position.x + vec2(-anchor.y,anchor.x)*position.z;
        tint=color;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p.x,0.,p.y,1.);
      }`,
    fragmentShader: `
      varying vec3 tint;
      uniform float opacity;
      void main(){
        gl_FragColor=vec4(tint, opacity);
        #include <colorspace_fragment>
      }`,
  });
  const lines = new THREE.Line(geometry, material);
  lines.frustumCulled = false;
  return lines;
}

function belt() {
  const random = randomGenerator(252),
    points = [],
    colours = [];
  for (let i = 0; i < 3600; i++) {
    const theta = random() * tau;
    const r = 20 + (random() + random()) * 1.85;
    if (Math.abs(r - 21.3) < 0.07 || Math.abs(r - 22.4) < 0.12) continue;
    points.push(Math.cos(theta) * r, random() * 0.59 - 0.295, Math.sin(theta) * r);
    const l = 0.14 + 0.7 * random() ** 4;
    colours.push(l, l * 0.86, l * 0.72);
  }
  const dust = new THREE.BufferGeometry();
  dust.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  dust.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  return new THREE.Points(
    dust,
    new THREE.PointsMaterial({
      size: 1.15,
      sizeAttenuation: false,
      vertexColors: true,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    }),
  );
}

function sphere(texture, row) {
  return new THREE.ShaderMaterial({
    uniforms: { atlas: { value: texture }, row: { value: row }, opacity: { value: 1 } },
    transparent: true,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 n, sun;
      void main(){
        n=normalMatrix*normal;
        vUv=uv;
        sun=-(modelViewMatrix*vec4(0.,0.,0.,1.)).xyz;
        sun+=viewMatrix[3].xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 n,sun;
      varying vec2 vUv;
      uniform sampler2D atlas;
      uniform float row,opacity;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      void main(){
        vec3 N=normalize(n);
        float rim=1.-max(0.,N.z);
        vec3 colour;
        if(row== -1.){
          float grain=hash(floor(vUv*vec2(256.,128.)));
          float cells=hash(floor(vUv*vec2(57.,31.)));
          float waves=sin(68.*N.x+sin(32.*N.y))*cos(45.*N.y+sin(25.*N.z));
          colour=mix(vec3(1.,.31,.04),vec3(1.,.99,.72),clamp(.76-.89*rim+.17*(grain-.5)+.18*(cells-.5)+.135*waves,0.,1.));
          colour+=vec3(.2,.07,.015);
        }else{
          vec2 uv=vec2(vUv.x,1.-(row+mix(.98,.02,vUv.y))/8.);
          colour=texture2D(atlas,uv).rgb;
          if(row== -2.)colour=vec3(.91,.79,.62)*(.96+.07*sin(67.*vUv.y)+.035*sin(137.*vUv.y));
          if(row==0.)colour*=1.22;
          if(row==3.)colour*=vec3(1.43,1.15,.92);
          if(row==7.)colour*=vec3(.53,.7,1.22);
          if(row==2.)colour=colour*1.37+vec3(.025,.08,.16);
          float lit=dot(N,normalize(normalize(sun)+vec3(-.28,.37,.89)));
          float phase=smoothstep(-.5,.55,lit);
          colour=colour*(.18+.47*phase+.5*sqrt(max(lit,0.)));
          colour+=vec3(.37,.58,.76)*rim*rim*(.06+.43*phase);
        }
        gl_FragColor=vec4(colour,opacity);
      }`,
  });
}

function rings() {
  const geometry = new THREE.RingGeometry(1.25, 2.26, 100);
  return new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      forceSinglePass: true,
      uniforms: { opacity: { value: 1 } },
      vertexShader: `varying vec2 point;
      void main(){point=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `
      varying vec2 point;uniform float opacity;
      void main(){
        float r=length(point);
        float bands=.79+.12*sin(45.*r)+.09*sin(121.*r);
        float alpha=(r<1.52?.34:r<1.93?.94:r<2.01?.08:.61);
        gl_FragColor=vec4(vec3(1.,.87,.69)*bands,alpha*opacity);
      }`,
    }),
  );
}

export class Orrery {
  constructor(onAtlasReady) {
    this.layer = new THREE.Scene();
    this.curtain = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: { alpha: { value: 0 } },
        transparent: true,
        depthTest: false,
        depthWrite: false,
        vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}",
        fragmentShader:
          "uniform float alpha;void main(){gl_FragColor=vec4(.01176,.02745,.06275,alpha);}",
      }),
    );
    this.curtain.frustumCulled = false;
    this.bodies = new Map();
    this.time = 0;
    this.rate = 1;
    this.dust = belt();
    this.paths = orbitPaths();
    this.layer.add(this.dust, this.paths);
    this.beacon = glow("#ffad40", 1, 1);
    this.beacon.visible = false;
    this.beacon.renderOrder = 3;
    this.layer.add(this.beacon);
    this.atlas = new THREE.TextureLoader().load(
      new URL("../assets/orbits.webp", import.meta.url).href,
      onAtlasReady,
    );
    this.atlas.wrapS = THREE.RepeatWrapping;
    const geometry = new THREE.SphereGeometry(1, 32, 20);
    for (const orbit of [...orbits, ["moon", 2.05, 0.31, 19, 0.25, 5]]) {
      const [id, , size, , , row] = orbit;
      const globe = new THREE.Mesh(geometry, sphere(this.atlas, row));
      globe.scale.setScalar(size);
      globe.rotation.z = id === "uranus" ? 1.7 : id === "earth" ? 0.4 : 0.07;
      const body = { id, orbit, size, globe, projected: new THREE.Vector3() };
      if (id === "saturn") {
        body.rings = rings();
        body.rings.scale.setScalar(size);
        body.rings.rotation.set(-1.6, 0.27, 0.2);
        globe.rotation.z = -0.29;
        body.rings.renderOrder = 2;
        this.layer.add(body.rings);
      }
      if (id === "uranus") {
        const line = new THREE.RingGeometry(1.84, 1.89, 72);
        body.rings = new THREE.Mesh(
          line,
          new THREE.MeshBasicMaterial({
            color: "#a7dcd7",
            transparent: true,
            opacity: 0.33,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        );
        body.rings.rotation.set(0.08, 1.27, 0.2);
        body.rings.renderOrder = 2;
        this.layer.add(body.rings);
      }
      this.bodies.set(id, body);
      this.layer.add(globe);
    }
    this.aura = [glow("#ff7423", 29, 0.68), glow("#ffae48", 13, 0.95)];
    for (const halo of this.aura) {
      halo.renderOrder = -1;
      this.layer.add(halo);
    }
    this.update(0);
  }

  resize(aspect) {
    const small = 1 - smoothstep(aspect, 0.7, 1.75);
    for (const body of this.bodies.values()) {
      const factor = body.id === "sun" ? 0.18 : body.orbit[2] < 1.4 ? 0.68 : 0.39;
      body.size = body.orbit[2] * (1 + small * factor);
      body.globe.scale.setScalar(body.size);
      if (body.rings) body.rings.scale.setScalar(body.size);
    }
  }

  update(dt) {
    this.time += dt * this.rate;
    this.dust.rotation.y = this.time * 0.039;
    const anchors = this.paths.geometry.attributes.anchor;
    let index = 0;
    for (const { id, orbit, globe, rings } of this.bodies.values()) {
      orbitPoint(orbit, this.time, globe.position);
      if (id === "moon") globe.position.add(this.bodies.get("earth").globe.position);
      if (rings) rings.position.copy(globe.position);
      if (id !== "sun" && id !== "moon") anchors.setXY(index++, globe.position.x, globe.position.z);
      globe.rotation.y = -1.9 + this.time * (id === "jupiter" ? 0.17 : 0.065);
    }
    anchors.needsUpdate = true;
  }

  appear(t, distance) {
    this.fade(null, 0, smoothstep(t, 0.055, 0.38));
    const glow = 1 - smoothstep(t, 0.19, 0.55);
    this.beacon.visible = glow > 0;
    this.beacon.scale.setScalar(distance * 0.058);
    this.beacon.material.opacity = glow;
  }

  fade(target, t, overall = 1, blend = 1) {
    this.beacon.visible = false;
    const rest = overall * (1 - smoothstep(t, 0.21, 0.65));
    this.dust.visible = this.paths.visible = rest > 0;
    this.paths.material.uniforms.opacity.value = this.dust.material.opacity = 0.44 * rest;
    for (const { id, globe, rings } of this.bodies.values()) {
      const selected = id === target || (id === "moon" && target === "earth");
      const alpha = selected ? 1 - blend * smoothstep(t, 0.07, 0.22) : rest;
      globe.visible = alpha > 0;
      globe.material.uniforms.opacity.value = alpha;
      if (rings) rings.visible = globe.visible;
      if (id === "saturn") rings.material.uniforms.opacity.value = alpha;
      if (id === "uranus") rings.material.opacity = alpha * 0.33;
      if (id === "sun")
        for (const [index, halo] of this.aura.entries()) {
          halo.visible = globe.visible;
          halo.material.opacity = alpha * (index ? 0.95 : 0.68);
        }
    }
  }
}

// обе проекции совпадают по положению центра и видимому радиусу сферы
const relative = new THREE.Vector3();
const shift = new THREE.Vector3();

export function zoomCameras(t, wide, eye, body, detail, orientation, distance, offset, target) {
  const k = smootherstep(t, 0, 1);
  const pos = body.globe.position;
  const view = wide.projectionMatrix.elements;
  const lens = detail.projectionMatrix.elements;
  wide.position.copy(eye);
  if (target) wide.lookAt(target);
  else wide.lookAt(0, 0, 0);
  wide.updateMatrixWorld();
  relative.copy(pos).applyMatrix4(wide.matrixWorldInverse);
  const start = -relative.z;
  const ratio = (((body.id === "saturn" ? 2 : 2.45) / body.size) * lens[5]) / view[5];
  const depth = start * Math.pow(distance / (ratio * start), k);
  const x = ((relative.x * view[0]) / start) * (1 - k) + offset * k;
  const y = ((relative.y * view[5]) / start - view[9]) * (1 - k);
  shift
    .set(x / view[0], (y + view[9]) / view[5], -1)
    .multiplyScalar(depth)
    .applyQuaternion(wide.quaternion);
  wide.position.subVectors(pos, shift);
  detail.quaternion.copy(wide.quaternion).slerp(orientation, k);
  detail.position.set(0, 0, depth * ratio).applyQuaternion(detail.quaternion);
  lens[8] = -x;
  lens[9] = -y;
  detail.projectionMatrixInverse.copy(detail.projectionMatrix).invert();
}

export function frameSystem(orrery, camera, width, height) {
  const points = [];
  for (const body of orrery.bodies.values()) {
    const pos = body.projected.copy(body.globe.position).project(camera);
    const x = ((pos.x + 1) * width) / 2,
      y = ((1 - pos.y) * height) / 2;
    const distance = camera.position.distanceTo(body.globe.position);
    const r =
      ((body.size * height * camera.projectionMatrix.elements[5]) / (2 * distance)) *
      (body.rings ? 1.55 : 1);
    points.push({
      id: body.id,
      x,
      y,
      r,
      visible: pos.z < 1 && pos.z > -1 && x > -r && x < width + r && y > -r && y < height + r,
    });
  }
  return points;
}

export function galaxyZoom(t, map, start, target, sun, wide, eye, center) {
  map.position.copy(start);
  map.lookAt(target);
  map.updateMatrixWorld();
  const point = relative.copy(sun).applyMatrix4(map.matrixWorldInverse);
  const depth = Math.max(0.5, -point.z);
  const pan = smootherstep(t, 0, 0.61);
  const zoom = Math.pow(4.5, smootherstep(t, 0, 0.7));
  shift
    .set(point.x * (1 - pan), point.y * (1 - pan), -depth)
    .divideScalar(zoom)
    .applyQuaternion(map.quaternion);
  map.position.copy(sun).sub(shift);
  const x = (point.x / depth) * map.projectionMatrix.elements[0] * (1 - pan);
  const y = (point.y / depth) * map.projectionMatrix.elements[5] * (1 - pan);
  const open = smootherstep(t, 0.04, 1);
  const factor = Math.pow(26, 1 - open);
  wide.position.copy(eye).multiplyScalar(factor);
  if (center) {
    wide.position.addScaledVector(center, 1 - factor);
    wide.lookAt(center);
  } else wide.lookAt(0, 0, 0);
  systemLens(wide);
  wide.projectionMatrix.elements[8] = -x;
  map.projectionMatrix.elements[9] = wide.projectionMatrix.elements[9] * pan;
  wide.projectionMatrix.elements[9] = map.projectionMatrix.elements[9] - y;
  return smootherstep(t, 0.12, 0.69);
}

// копии используют геометрию и материалы общего плана
export class Flyby {
  constructor(orrery, planets) {
    orrery.fade(null, 0);
    this.layer = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(44, 1, 0.1, 120);
    this.bodies = planets.map((id, i) => {
      const { globe, rings, orbit } = orrery.bodies.get(id);
      const group = new THREE.Group();
      const ball = globe.clone();
      ball.position.setScalar(0);
      ball.scale.setScalar(1);
      group.add(ball);
      if (rings) {
        const band = rings.clone();
        band.position.setScalar(0);
        band.scale.setScalar(1);
        if (id === "saturn") band.rotation.x = -1.24;
        group.add(band);
      }
      this.layer.add(group);
      return { id, group, ball, radius: orbit[2], time: 3.15 + i * 1.12 };
    });
  }

  update(time, aspect, direction) {
    const camera = this.camera;
    if (camera.aspect !== aspect) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }
    // смещение относительно Солнца задаёт боковой свет на всей траектории
    camera.position.set(120, -54, direction > 0 ? 72 : 35);
    this.layer.position.copy(camera.position);
    const lens = camera.projectionMatrix.elements;
    let nearest = null;
    for (const [i, item] of this.bodies.entries()) {
      const { id, group, ball, radius } = item;
      const age = time - item.time;
      group.visible = age > -3 && age < 0.95;
      if (!group.visible) continue;
      const side = direction * (i % 2 === 0 ? 1 : -1);
      const lift = [0.16, -0.25, -0.14, 0.21][i % 4];
      const scale = Math.min(1, aspect * (id === "saturn" ? 0.74 : 0.9));
      const x = side * 0.55;
      const z = 17 * (1 - age);
      group.position.set((17 * x) / lens[0], (17 * lift) / lens[5], -z);
      group.scale.setScalar((0.55 + 0.68 * radius) * scale * smoothstep(age, -3, -1.45));
      ball.rotation.y = -1.9 + age * 0.18;
      if (age > -0.72 && age < 0.39) nearest = id;
    }
    return nearest;
  }
}
