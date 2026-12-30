import { makeEarth } from "./earth.js";
import { makeWorld } from "./worlds.js";
import { makeStar } from "./stars.js";
import { shapes } from "./glyphs.js";
import * as THREE from "three";
import { makeSaturn } from "./saturn.js";
import { makeCloud } from "./nebula.js";

export function randomGenerator(seed = 42) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function particles(positions, colors, sizes, opacity = 1, soft = false) {
  const geometry = new THREE.BufferGeometry();
  const attribute = (data, stride) =>
    new THREE.BufferAttribute(data instanceof Float32Array ? data : new Float32Array(data), stride);
  geometry.setAttribute("position", attribute(positions, 3));
  geometry.setAttribute("color", attribute(colors, 3));
  geometry.setAttribute("size", attribute(sizes, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uHeight: { value: 800 },
      uOpacity: { value: opacity },
      uSoft: { value: soft ? 1 : 0 },
      uTime: { value: 0 },
    },
    vertexShader: `attribute float size;
      varying vec3 vColor; uniform float uHeight; uniform float uTime;
      void main(){ float seed=fract(sin(dot(position,vec3(12.9898,78.233,37.719)))*43758.5453);
        vColor=color*(.82+.18*sin(uTime*(.8+seed*2.2)+seed*6.283)); vec4 mv=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mv; gl_PointSize=clamp(size*uHeight/max(1.,-mv.z),1.,100.); }`,
    fragmentShader: `varying vec3 vColor; uniform float uOpacity; uniform float uSoft;
      void main(){
        vec2 v=gl_PointCoord*2.-1.;
        float r=dot(v,v);
        float core=max(1.-r,0.);
        float a=core*core;
        a*=a;
        gl_FragColor=vec4(vColor,a*mix(1.12*a+.045,.45,uSoft)*uOpacity);
      }`,
    transparent: true,
    depthWrite: false,
    vertexColors: true,
    blending: THREE.AdditiveBlending,
  });
  return new THREE.Points(geometry, material);
}

let halo;
function glowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const context = canvas.getContext("2d");
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.12, "rgba(255,255,255,.65)");
  gradient.addColorStop(0.35, "rgba(255,255,255,.16)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.userData.shared = true;
  return texture;
}
export function glow(color, size, opacity = 0.4) {
  halo ??= glowTexture();
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: halo,
      color,
      opacity,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  sprite.scale.set(size, size, 1);
  return sprite;
}

function dial() {
  const canvas = document.createElement("canvas");
  canvas.width = 128 * shapes.length;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  ctx.strokeStyle = "#efd79d";
  ctx.fillStyle = "#f9e7bf";
  ctx.lineWidth = 2.2;
  for (const path of shapes) {
    ctx.save();
    ctx.translate(52, 16);
    ctx.stroke(new Path2D(path));
    ctx.translate(76, 16);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-3, -3, 6, 6);
    ctx.restore();
    ctx.translate(128, 0);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  const count = 384;
  const ring = new THREE.RingGeometry(42.2, 45.95, count);
  const uv = ring.attributes.uv;
  for (let i = 0; i <= count; i++) {
    uv.setXY(i, (3 * i) / count, 0);
    uv.setXY(i + count + 1, (3 * i) / count, 1);
  }
  const engraving = new THREE.Mesh(
    ring,
    new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
    }),
  );
  engraving.position.y = -1.5;
  engraving.rotation.x = -Math.PI / 2;
  return engraving;
}

// деления и окружности лежат в одной плоскости и отличаются только прозрачностью
function chartLines() {
  const positions = [],
    colors = [];
  const gold = new THREE.Color("#c9b07b");
  function point(r, a, alpha) {
    positions.push(Math.cos(a) * r, -1.5, Math.sin(a) * r);
    colors.push(gold.r, gold.g, gold.b, alpha);
  }
  for (const r of [15, 28, 39.8, 40.15, 42]) {
    const alpha = r > 39 ? 0.36 : 0.13;
    for (let i = 0; i < 192; i++) {
      point(r, (i * Math.PI) / 96, alpha);
      point(r, ((i + 1) * Math.PI) / 96, alpha);
    }
  }
  for (let i = 0; i < 240; i++) {
    const a = (i * Math.PI) / 120;
    point(40.15, a, 0.59);
    point(i % 5 ? 40.56 : i % 10 ? 40.9 : 41.55, a, 0.59);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 4));
  return new THREE.LineSegments(
    geometry,
    new THREE.LineBasicMaterial({ transparent: true, vertexColors: true }),
  );
}

export async function makeGalaxy() {
  const texture = await new THREE.TextureLoader().loadAsync(
    new URL("../assets/milky-way.webp", import.meta.url).href,
  );
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 2;
  const disk = new THREE.Mesh(
    new THREE.PlaneGeometry(96, 96),
    new THREE.MeshBasicMaterial({
      map: texture,
      color: "#dbf9ef",
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
      transparent: true,
      depthWrite: false,
      opacity: 0.79,
    }),
  );
  disk.rotation.x = -Math.PI / 2;
  disk.renderOrder = -1;
  const group = new THREE.Group();
  group.add(disk);
  const random = randomGenerator(1851);
  const positions = [],
    colors = [],
    sizes = [];
  const dustPositions = [],
    dustColors = [],
    dustSizes = [];
  const warm = new THREE.Color("#efd2a5"),
    cold = new THREE.Color("#59a7a5"),
    white = new THREE.Color("#ccd4df");
  const color = new THREE.Color(),
    dust = [new THREE.Color("#b2889e"), new THREE.Color("#628c96")];
  for (let i = 0; i < 39000; i++) {
    if (i && i % 6000 === 0) await yieldFrame();
    const bulge = i % 15 < 2;
    const r = bulge ? Math.pow(random(), 1.4) * 9 : 3 + Math.pow(random(), 0.75) * 37;
    const arm = i % 4;
    const scatter = random() + random() + random() - 1.5;
    const diffuse = !bulge && random() < 0.28;
    const angle =
      bulge || diffuse
        ? random() * Math.PI * 2
        : (arm * Math.PI) / 2 +
          r * 0.1375 +
          scatter * (0.21 + 3 / r) +
          Math.sin(r * 0.75 + arm) * 0.045;
    const x = Math.cos(angle) * r,
      z = Math.sin(angle) * r;
    const y = (random() + random() - 1) * (bulge ? 0.25 + r * 0.24 : 0.45 + r * 0.013);
    positions.push(x, y, z);
    if (bulge) color.copy(warm).lerp(white, random() * 0.5);
    else
      color
        .copy(cold)
        .lerp(white, random() * 0.75)
        .lerp(warm, Math.max(0, 1 - r / 18) * 0.4);
    color.multiplyScalar(bulge ? 0.42 + random() * 0.42 : 0.36 + random() * 0.7);
    colors.push(color.r, color.g, color.b);
    sizes.push((bulge ? 0.055 : 0.08) + Math.pow(random(), 7) * 0.22);
    if (!bulge && !diffuse && random() < 1 / 6) {
      dustPositions.push(x, y - 0.1, z);
      const c = dust[i % 13 === 0 ? 0 : 1];
      dustColors.push(c.r, c.g, c.b);
      dustSizes.push(0.9 + random() * 2.1);
    }
  }
  const haze = particles(dustPositions, dustColors, dustSizes, 0.17, true);
  const stars = particles(positions, colors, sizes, 0.84);
  group.add(haze, stars);
  group.userData.setDensity = (level) => {
    // сохраняем яркость рукавов при меньшем числе частиц
    const count = level === 2 ? 1 : level === 1 ? 0.6 : 0.32;
    const mist = level === 2 ? 1 : level === 1 ? 0.44 : 0.18;
    stars.geometry.setDrawRange(0, Math.floor(sizes.length * count));
    haze.geometry.setDrawRange(0, Math.floor(dustSizes.length * mist));
    stars.material.uniforms.uOpacity.value = 0.84 / Math.sqrt(count);
    haze.material.uniforms.uOpacity.value = 0.17 / Math.sqrt(mist);
  };
  const core = glow("#e8c497", 22, 0.32);
  core.position.y = 0.5;
  group.add(core);
  const coreSmall = glow("#fff0d2", 6, 0.35);
  coreSmall.position.y = 0.6;
  group.add(coreSmall);
  group.add(chartLines(), dial());
  for (const part of group.children) {
    part.updateMatrix();
    part.matrixAutoUpdate = false;
  }
  return group;
}

export function makeBackground() {
  const random = randomGenerator(922);
  const positions = [],
    colors = [],
    sizes = [];
  for (let i = 0; i < 8400; i++) {
    const angle = random() * Math.PI * 2,
      y = random() * 2 - 1;
    const r = 180 + random() * 120,
      flat = Math.sqrt(1 - y * y);
    positions.push(Math.cos(angle) * flat * r, y * r, Math.sin(angle) * flat * r);
    const c = new THREE.Color().setHSL(
      0.56 + random() * 0.12,
      0.08 + random() * 0.25,
      0.4 + random() * 0.45,
    );
    colors.push(c.r, c.g, c.b);
    sizes.push(0.51 + Math.pow(random(), 9) * 1.92);
  }
  return particles(positions, colors, sizes, 0.75);
}

const noiseGLSL = `
  float hash(vec3 p){p=fract(p*.3183099+vec3(.1,.2,.3));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
      mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
  float fbm(vec3 p){float n=0.,a=.5;for(int i=0;i<5;i++){n+=noise(p)*a;p=p*2.03+3.1;a*=.5;}return n;}
`;

function* filaments(random, incremental = false) {
  const hull = new THREE.IcosahedronGeometry(1, 4);
  const edges = new THREE.EdgesGeometry(hull);
  const vertices = edges.getAttribute("position");
  const p = new THREE.Vector3(),
    start = new THREE.Vector3(),
    end = new THREE.Vector3();
  const maxPoints = vertices.count * 136;
  const positions = new Float32Array(maxPoints * 3),
    colors = new Float32Array(maxPoints * 3),
    sizes = new Float32Array(maxPoints);
  let n = 0;
  for (let i = 0; i < vertices.count; i += 2) {
    if (incremental && i && i % 192 === 0) yield;
    start.fromBufferAttribute(vertices, i);
    end.fromBufferAttribute(vertices, i + 1);
    const bright = 0.35 + 0.65 * random() ** 2;
    const thickness = 0.026 + 0.075 * random();
    const phase = random() * 6.28;
    const split = random() > 0.4;
    for (let j = 0; j < 136; j++) {
      const t = j / 135;
      p.lerpVectors(start, end, t).normalize();
      const { x, y, z } = p;
      const a =
        Math.sin(11 * y + 6 * z) +
        0.5 * Math.cos(28 * z - 13 * x) +
        0.15 * Math.sin(78 * y + 22 * x);
      const b =
        Math.cos(8 * x + 9 * z) +
        0.35 * Math.sin(23 * y + 13 * x) +
        0.18 * Math.cos(77 * x + 42 * y);
      const radius = 4.14 + 0.43 * Math.sin(7 * x + 3 * y + 6 * z) + 0.27 * a * b;
      for (let branch = 0; branch <= (split ? 1 : 0); branch++) {
        const fork = branch * Math.sin(t * Math.PI) * 0.17;
        const r = radius + fork;
        p.set(
          x * r - 0.35 * y * r + 0.24 * a - fork,
          y * r * 1.15 + 0.18 * b + fork * b,
          z * r * 0.78 + 0.29 * b,
        );
        const k =
          bright *
          (0.61 + 0.29 * Math.sin(12 * t + phase + a) + random() * 0.15) *
          (branch ? 0.42 : 1);
        p.toArray(positions, n * 3);
        colors[n * 3] = k;
        colors[n * 3 + 1] = k * (0.31 + 0.23 * bright);
        colors[n * 3 + 2] = k * 0.19;
        sizes[n++] = thickness * (0.48 + random() * 0.63);
      }
    }
  }
  hull.dispose();
  edges.dispose();
  const strands = particles(
    positions.subarray(0, n * 3),
    colors.subarray(0, n * 3),
    sizes.subarray(0, n),
    0.48,
  );
  strands.renderOrder = 2;
  return strands;
}

const seeds = { orion: 31, crab: 152, eagle: 852, pleiades: 451 };

export function yieldFrame() {
  return globalThis.scheduler?.yield?.() ?? new Promise((resolve) => setTimeout(resolve, 0));
}
export async function prepareCrab() {
  const random = randomGenerator(seeds.crab);
  const stream = filaments(random, true);
  let part = stream.next();
  while (!part.done) {
    await yieldFrame();
    part = stream.next();
  }
  return makeNebula("crab", random, part.value);
}

function makeNebula(type, random = randomGenerator(seeds[type]), strands) {
  const group = new THREE.Group();
  const cloud = makeCloud(type);
  cloud.renderOrder = 1;
  group.add(cloud);
  const starPositions = [],
    starColors = [],
    starSizes = [];
  const centers = [
    [-3, 1.2, 1],
    [1.6, 2, -0.4],
    [3, -0.8, 0.8],
    [-0.5, -0.2, 1.3],
    [-1.6, -2.1, -0.6],
    [2, -2.5, 0],
    [0, 3.1, 0],
  ];
  if (type === "crab") group.add(strands ?? filaments(random).next().value);
  const anchors = {
    orion: [
      [-0.98, 0.64, 1.23],
      [-0.24, 0.79, 1.31],
      [-0.09, 0.27, 1.37],
      [-0.67, 0.1, 1.29],
      [3.6, -0.84, 2.4],
    ],
    pleiades: centers,
    eagle: [
      [-2.95, 4.86, 1.85],
      [0.44, 3.83, 2.02],
      [4.75, 2.48, 1.39],
      [-3.5, -1.97, 2.15],
      [-0.88, -0.61, 2.29],
    ],
    crab: [
      [0, 0, 0],
      [-0.36, 0.21, 0.2],
    ],
  }[type];
  const field = type === "pleiades" ? 4900 : 3200;
  for (let i = 0; i < field; i++) {
    const p = anchors[i] || [(random() - 0.5) * 24, (random() - 0.5) * 17, (random() - 0.5) * 15];
    if (type === "pleiades" && i >= anchors.length && i < 1600) {
      const primary = anchors[i % anchors.length];
      for (let j = 0; j < 3; j++) p[j] = primary[j] + (random() + random() + random() - 1.5) * 4.65;
    }
    const color = new THREE.Color().setHSL(
      random() > 0.22 ? 0.57 + 0.08 * random() : 0.08,
      0.65,
      0.74 + random() * 0.23,
    );
    starPositions.push(...p);
    starColors.push(color.r, color.g, color.b);
    starSizes.push(0.016 + (type === "pleiades" ? 0.164 : 0.122) * random() ** 11);
    if (i < anchors.length) {
      const halo = glow("#99cdff", type === "pleiades" ? 3.39 : 1.7, 0.42);
      halo.position.set(...p);
      halo.renderOrder = 2;
      group.add(halo);
    }
  }
  const stars = particles(starPositions, starColors, starSizes, 0.87);
  stars.renderOrder = 2;
  group.add(stars);
  const flares = particles(
    anchors.flat(),
    anchors.flatMap(() => [1.35, 1.59, 2.1]),
    anchors.map((_, i) => (type === "pleiades" ? 2.81 : 1.23) / (1 + i * 0.24)),
    1,
  );
  flares.material.fragmentShader = `
    varying vec3 vColor;
    void main(){
      vec2 q=abs(gl_PointCoord-.5)*2.;
      float d=length(q);
      float points=exp(-min(q.x,q.y)*86.-d*4.);
      points+=.14*exp(-abs(q.x-q.y)*118.-d*6.);
      gl_FragColor=vec4(vColor,(exp(-d*d*395.)+.15*exp(-d*6.)+points*.53)*(1.-smoothstep(.8,1.,d)));
    }`;
  flares.renderOrder = 3;
  group.add(flares);
  if (type === "crab") {
    group.add(glow("#9fd9ff", 3.5, 0.7));
    const pulsar = glow("#f0fbff", 0.23, 1);
    pulsar.renderOrder = 3;
    group.add(pulsar);
  }
  return group;
}

export function makeObject(object, deferMaps = false) {
  if (object.model === "sun" || object.model === "proxima")
    return makeStar(
      object.model === "proxima",
      randomGenerator(object.id === "sun" ? 319 : 736),
      glow,
    );
  if (object.model === "saturn") return makeSaturn(randomGenerator(603), noiseGLSL);
  if (object.category === "planet" || object.category === "moon") {
    const model = object.id === "earth" ? makeEarth() : makeWorld(object.model);
    if (!deferMaps) model.userData.ready = model.userData.loadMaps();
    return model;
  }
  if (object.model === "blackhole") return new THREE.Group();
  return makeNebula(object.model);
}

export function disposeGroup(group, spare) {
  const geometries = new Set(),
    materials = new Set(),
    textures = new Set();
  group.traverse((child) => {
    if (child.geometry && !child.geometry.userData.shared) geometries.add(child.geometry);
    if (child.material)
      for (const material of [].concat(child.material)) {
        materials.add(material);
        if (material.map) textures.add(material.map);
        for (const uniform of Object.values(material.uniforms || {}))
          if (uniform.value?.isTexture) textures.add(uniform.value);
      }
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
  for (const texture of textures) {
    if (texture.userData.shared) continue;
    if (spare && texture.userData.reserved) {
      texture.image.data = null;
      texture.source.dataReady = false;
      spare.push(texture);
    } else texture.dispose();
  }
}

export const blackHoleFragment = `
  precision highp float;
  uniform vec3 uCamera;
  uniform mat4 uWorld,uProjection;
  uniform float uTime;
  uniform vec2 uResolution;
  ${noiseGLSL}
  vec3 sky(vec3 d){
    vec3 p=d*410.,cell=floor(p);
    float s=hash(cell);
    float star=smoothstep(.91,1.,s)*exp(-38.*dot(fract(p)-.5,fract(p)-.5));
    vec3 tint=mix(vec3(.56,.73,.99),vec3(1.,.82,.58),hash(cell+1.7));
    return vec3(.006,.011,.022)+star*tint*.96;
  }
  vec3 plasma(vec3 pos,vec3 ray,float r){
    vec2 dir=pos.xz/r;
    float a=atan(dir.y,dir.x)-uTime*.34*pow(3./r,1.5);
    vec2 flow=vec2(sin(a+r*.48),cos(a+r*.48));
    float swirl=fbm(vec3(flow*4.2,r*3.43));
    float grain=fbm(vec3(flow*15.7+swirl,r*11.1));
    float ring=r+.083*(swirl-.5)+.032*(grain-.5);
    float striae=noise(vec3(ring*61.,flow*4.4));
    float threads=noise(vec3(ring*158.,flow*8.2));
    float density=.39*swirl+.24*grain+.22*striae+.15*threads;
    float emission=.11+3.3*pow(density,2.71)+2.8*smoothstep(.61,.87,swirl)*grain;
    float velocity=dot(vec3(-dir.y,0.,dir.x),-ray);
    float beam=pow(1.+.39*velocity*sqrt(3./r),3.);
    float heat=1.-smoothstep(2.4,7.9,r);
    vec3 color=mix(vec3(.69,.127,.027),vec3(1.62,.88,.39),heat);
    color=mix(color,vec3(2.63,2.22,1.76),smoothstep(.78,1.,heat)*(.21+.62*density));
    return color*emission*beam*(.63+1.8*heat);
  }
  void main(){
    vec2 uv=gl_FragCoord.xy/uResolution*2.-1.;
    vec4 view=uProjection*vec4(uv,1.,1.);
    vec3 dir=normalize((uWorld*vec4(normalize(view.xyz/view.w),0.)).xyz);
    vec3 p=uCamera,v=dir,col=vec3(0.);
    float trans=1.;
    bool hit=false;
    for(int i=0;i<128;i++){
      float r2=dot(p,p);
      if(r2<1.05*1.05){hit=true;break;}
      if(r2>121.&&dot(p,v)>0.)break;
      float r=sqrt(r2);
      float stepSize=clamp((r-1.)*.102,.028,1.5);
      vec3 angular=cross(p,v);
      v=normalize(v-1.5*dot(angular,angular)*p/(r*r*r*r*r)*stepSize);
      vec3 nextP=p+v*stepSize;
      if(p.y*nextP.y<0.){
        float f=abs(p.y)/(abs(p.y)+abs(nextP.y));
        vec3 crossP=mix(p,nextP,f);
        float diskR=length(crossP.xz);
        if(diskR>2.19&&diskR<8.75){
          float fade=smoothstep(2.19,2.84,diskR)*(1.-smoothstep(5.87,8.75,diskR));
          col+=plasma(crossP,v,diskR)*fade*trans;
          trans*=1.-.93*fade;
        }
      }
      p=nextP;
    }
    if(!hit)col+=sky(v)*trans;
    float impact=length(cross(uCamera,dir));
    float d=abs(impact-2.68);
    float photon=.79*exp(-d*98.)+.16*exp(-d*14.);
    col+=vec3(1.,.78,.49)*photon;
    col=col/(.87+col);
    gl_FragColor=vec4(pow(col,vec3(.81)),1.);
  }
`;
