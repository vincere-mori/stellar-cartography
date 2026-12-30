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
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("size", new THREE.Float32BufferAttribute(sizes, 1));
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
      void main(){float d=length(gl_PointCoord-.5)*2.; if(d>1.)discard;
        float a=mix(exp(-d*d*7.)+.12*exp(-d*3.),exp(-d*d*5.)*.45,uSoft);
        a*=1.-smoothstep(.65,1.,d);gl_FragColor=vec4(vColor,a*uOpacity);}`,
    transparent: true,
    depthWrite: false,
    vertexColors: true,
    blending: THREE.AdditiveBlending,
  });
  return new THREE.Points(geometry, material);
}

export function glow(color, size, opacity = 0.4) {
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
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texture,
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
  canvas.width = 1536;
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

export function makeGalaxy() {
  const texture = new THREE.TextureLoader().load(
    new URL("../assets/milky-way.webp", import.meta.url).href,
  );
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const disk = new THREE.Mesh(
    new THREE.PlaneGeometry(96, 96),
    new THREE.MeshBasicMaterial({
      map: texture,
      color: "#dbf9ef",
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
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
  for (let i = 0; i < 39000; i++) {
    const bulge = i < 5200;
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
    const color = bulge
      ? warm.clone().lerp(white, random() * 0.5)
      : cold
          .clone()
          .lerp(white, random() * 0.75)
          .lerp(warm, Math.max(0, 1 - r / 18) * 0.4);
    color.multiplyScalar(bulge ? 0.42 + random() * 0.42 : 0.36 + random() * 0.7);
    colors.push(color.r, color.g, color.b);
    sizes.push((bulge ? 0.055 : 0.08) + Math.pow(random(), 7) * 0.22);
    if (!bulge && !diffuse && random() < 1 / 6) {
      dustPositions.push(x, y - 0.1, z);
      const c = new THREE.Color(i % 13 === 0 ? "#b2889e" : "#628c96");
      dustColors.push(c.r, c.g, c.b);
      dustSizes.push(0.9 + random() * 2.1);
    }
  }
  group.add(particles(dustPositions, dustColors, dustSizes, 0.17, true));
  group.add(particles(positions, colors, sizes, 0.84));
  const core = glow("#e8c497", 22, 0.32);
  core.position.y = 0.5;
  group.add(core);
  const coreSmall = glow("#fff0d2", 6, 0.35);
  coreSmall.position.y = 0.6;
  group.add(coreSmall);
  const grid = new THREE.Group();
  for (const radius of [15, 28, 39.8, 40.15, 42]) {
    const points = Array.from(
      { length: 193 },
      (_, i) =>
        new THREE.Vector3(
          Math.cos((i / 192) * Math.PI * 2) * radius,
          -1.5,
          Math.sin((i / 192) * Math.PI * 2) * radius,
        ),
    );
    grid.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(points),
        new THREE.LineBasicMaterial({
          color: "#c9b07b",
          transparent: true,
          opacity: radius > 39 ? 0.36 : 0.13,
        }),
      ),
    );
  }
  const ticks = [];
  for (let i = 0; i < 240; i++) {
    const a = (i * Math.PI) / 120;
    for (const r of [40.15, i % 5 ? 40.56 : i % 10 ? 40.9 : 41.55])
      ticks.push(new THREE.Vector3(Math.cos(a) * r, -1.5, Math.sin(a) * r));
  }
  grid.add(
    new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(ticks),
      new THREE.LineBasicMaterial({ color: "#c9b07b", transparent: true, opacity: 0.59 }),
    ),
  );
  grid.add(dial());
  group.add(grid);
  return group;
}

export function makeBackground() {
  const random = randomGenerator(922);
  const positions = [],
    colors = [],
    sizes = [];
  for (let i = 0; i < 4800; i++) {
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
    sizes.push(0.34 + Math.pow(random(), 10) * 1.35);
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

function makeStar(red = false) {
  const group = new THREE.Group();
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uRed: { value: red ? 1 : 0 } },
    vertexShader: `varying vec3 vPosition;varying vec3 vNormal;varying vec3 vView;
      void main(){vPosition=position;vNormal=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);vView=-mv.xyz;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `${noiseGLSL}
      uniform float uTime;uniform float uRed;varying vec3 vPosition;varying vec3 vNormal;varying vec3 vView;
      void main(){vec3 p=normalize(vPosition);float t=uTime*.022;
        float turbulence=fbm(p*13.+t*.3);
        vec3 q=p*173.+fbm(p*48.)*2.+vec3(t,-t,t);
        float grain=noise(q);
        float granules=smoothstep(.16,.72,grain)*.58+.32*noise(q*2.8)+.17*noise(q*6.2);
        float islands=fbm(p*8.5+2.);
        float spots=.36*smoothstep(.64,.76,islands)+.72*smoothstep(.743,.79,islands+.065*grain);
        float bright=clamp(.71*granules+.49*turbulence-spots*1.2,0.,1.);
        vec3 cool=mix(vec3(.74,.19,.025),vec3(.48,.065,.018),uRed);
        vec3 hot=mix(vec3(1.35,1.05,.55),vec3(1.15,.47,.18),uRed);
        vec3 col=mix(cool,hot,bright);float limb=pow(max(dot(normalize(vNormal),normalize(vView)),0.),.32);
        gl_FragColor=vec4(col*(.48+.6*limb),1.);}`,
  });
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(2.45, 96, 64), material);
  sphere.userData.spin = 0.014;
  group.add(sphere);
  const corona = glow(red ? "#da5434" : "#efac52", 12, 0.65);
  group.add(corona);
  group.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(2.56, 64, 48),
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uRed: { value: red ? 1 : 0 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: `varying vec3 vNormal,vView,vPosition;void main(){vNormal=normalize(normalMatrix*normal);vPosition=position;vec4 mv=modelViewMatrix*vec4(position,1.);vView=-mv.xyz;gl_Position=projectionMatrix*mv;}`,
        fragmentShader: `${noiseGLSL} varying vec3 vNormal,vView,vPosition;uniform float uTime,uRed;void main(){float rim=pow(1.-max(dot(normalize(vNormal),normalize(vView)),0.),3.);float plasma=fbm(vPosition*17.+uTime*.06);gl_FragColor=vec4(mix(vec3(1.,.48,.08),vec3(1.,.15,.03),uRed),rim*(.2+plasma*.7));}`,
      }),
    ),
  );
  const random = randomGenerator(55);
  for (let i = 0; i < 18; i++) {
    const a = random() * Math.PI * 2;
    const curve = new THREE.CatmullRomCurve3(
      Array.from({ length: 33 }, (_, j) => {
        const t = j / 32,
          angle = a + t * (0.16 + (i % 4) * 0.08);
        const r = 2.43 + Math.sin(t * Math.PI) * (0.2 + (i % 5) * 0.13);
        return new THREE.Vector3(Math.cos(angle) * r, Math.sin(angle) * r, -0.3 + t * 0.6);
      }),
    );
    group.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(curve, 48, 0.009, 6, false),
        new THREE.ShaderMaterial({
          uniforms: {
            uTime: { value: 0 },
            uOffset: { value: i },
            uRed: { value: red ? 1 : 0 },
          },
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
          fragmentShader: `varying vec2 vUv;uniform float uTime,uOffset,uRed;void main(){float flow=.5+.5*sin(vUv.x*30.-uTime*1.8+uOffset);float edge=pow(sin(vUv.y*3.14159),2.);gl_FragColor=vec4(mix(vec3(1.,.55,.13),vec3(1.,.2,.05),uRed),(.35+flow*.65)*edge);}`,
        }),
      ),
    );
    const loop = group.children[group.children.length - 1];
    loop.rotation.y = (random() - 0.5) * 2.4;
    loop.rotation.x = (random() - 0.5) * 1.2;
  }
  return group;
}

function filaments(random) {
  const positions = [],
    colors = [],
    sizes = [];
  const hull = new THREE.IcosahedronGeometry(1, 4);
  const edges = new THREE.EdgesGeometry(hull);
  const vertices = edges.getAttribute("position");
  const p = new THREE.Vector3();
  for (let i = 0; i < vertices.count; i += 2) {
    const start = new THREE.Vector3().fromBufferAttribute(vertices, i);
    const end = new THREE.Vector3().fromBufferAttribute(vertices, i + 1);
    const bright = 0.35 + 0.65 * random() ** 2;
    const thickness = 0.026 + 0.075 * random();
    const phase = random() * 6.28;
    const split = random() > 0.4;
    for (let j = 0; j < 136; j++) {
      const t = j / 135;
      for (let branch = 0; branch <= (split ? 1 : 0); branch++) {
        p.lerpVectors(start, end, t).normalize();
        const { x, y, z } = p;
        const fork = branch * Math.sin(t * Math.PI) * 0.17;
        const a =
          Math.sin(11 * y + 6 * z) +
          0.5 * Math.cos(28 * z - 13 * x) +
          0.15 * Math.sin(78 * y + 22 * x);
        const b =
          Math.cos(8 * x + 9 * z) +
          0.35 * Math.sin(23 * y + 13 * x) +
          0.18 * Math.cos(77 * x + 42 * y);
        const r = 4.14 + 0.43 * Math.sin(7 * x + 3 * y + 6 * z) + 0.27 * a * b + fork;
        p.set(
          x * r - 0.35 * y * r + 0.24 * a - fork,
          y * r * 1.15 + 0.18 * b + fork * b,
          z * r * 0.78 + 0.29 * b,
        );
        const k =
          bright *
          (0.61 + 0.29 * Math.sin(12 * t + phase + a) + random() * 0.15) *
          (branch ? 0.42 : 1);
        positions.push(p.x, p.y, p.z);
        colors.push(k, k * (0.31 + 0.23 * bright), k * 0.19);
        sizes.push(thickness * (0.48 + random() * 0.63));
      }
    }
  }
  hull.dispose();
  edges.dispose();
  const strands = particles(positions, colors, sizes, 0.48);
  strands.renderOrder = 2;
  return strands;
}

function makeNebula(type) {
  const seed = { orion: 31, crab: 152, eagle: 852, pleiades: 451 }[type];
  const random = randomGenerator(seed);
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
  if (type === "crab") group.add(filaments(random));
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
    const color = new THREE.Color().setHSL(
      random() > 0.22 ? 0.57 + 0.08 * random() : 0.08,
      0.65,
      0.74 + random() * 0.23,
    );
    starPositions.push(...p);
    starColors.push(color.r, color.g, color.b);
    starSizes.push(0.016 + 0.122 * random() ** 11);
    if (i < anchors.length) {
      const halo = glow("#99cdff", type === "pleiades" ? 4.32 : 1.7, 0.42);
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
    anchors.map((_, i) => (type === "pleiades" ? 2.25 : 1.23) / (1 + i * 0.24)),
    1,
  );
  flares.material.fragmentShader = `
    varying vec3 vColor;
    void main(){
      vec2 q=abs(gl_PointCoord-.5)*2.;
      float d=length(q);
      float points=exp(-min(q.x,q.y)*86.-d*4.);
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

export function makeObject(object) {
  if (object.model === "sun" || object.model === "proxima")
    return makeStar(object.model === "proxima");
  if (object.model === "saturn") return makeSaturn(randomGenerator(603), noiseGLSL);
  if (object.model === "blackhole") return new THREE.Group();
  return makeNebula(object.model);
}

export function disposeGroup(group) {
  const geometries = new Set(),
    materials = new Set(),
    textures = new Set();
  group.traverse((child) => {
    if (child.geometry) geometries.add(child.geometry);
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
  for (const texture of textures) texture.dispose();
}

export const blackHoleFragment = `
  precision highp float;
  uniform vec3 uCamera;uniform mat4 uWorld;uniform mat4 uProjection;
  uniform float uTime;uniform vec2 uResolution;
  ${noiseGLSL}
  vec3 sky(vec3 d){vec3 cell=floor(d*650.);float s=hash(cell);float star=pow(s,190.);
    return vec3(.012,.018,.027)+vec3(.47,.58,.73)*star;}
  void main(){vec2 uv=gl_FragCoord.xy/uResolution*2.-1.;
    vec4 view=uProjection*vec4(uv,1.,1.);vec3 dir=normalize((uWorld*vec4(normalize(view.xyz/view.w),0.)).xyz);
    vec3 p=uCamera,v=dir,col=vec3(0.);float alpha=0.;bool hit=false;
    for(int i=0;i<150;i++){
      float r=length(p);if(r<1.05){hit=true;break;}if(r>65.)break;
      float stepSize=clamp((r-1.)*.10,.025,.8);
      vec3 angular=cross(p,v);v=normalize(v-1.5*dot(angular,angular)*p/pow(r,5.)*stepSize);
      vec3 nextP=p+v*stepSize;
      if(p.y*nextP.y<0.){
        float f=abs(p.y)/(abs(p.y)+abs(nextP.y));vec3 crossP=mix(p,nextP,f);float diskR=length(crossP.xz);
        if(diskR>2.2&&diskR<8.5){
          float a=atan(crossP.z,crossP.x);float spin=uTime*.18/sqrt(diskR);
          float grain=fbm(vec3(diskR*3.,sin(a-spin)*9.,cos(a-spin)*9.));
          float rings=.55+.45*fbm(vec3(diskR*11.,sin(a-spin+diskR*.6)*3.,cos(a-spin+diskR*.6)*3.));float fade=smoothstep(2.2,2.65,diskR)*(1.-smoothstep(6.,8.5,diskR));
          float intensity=(.25+grain*1.2)*rings*fade;float beaming=1.+dot(normalize(vec3(-crossP.z,0.,crossP.x)),-v)*.78;
          vec3 hot=mix(vec3(2.28,1.56,.85),vec3(.88,.27,.066),smoothstep(2.2,8.5,diskR));
          float opacity=.82*fade;col+=hot*intensity*beaming*(1.-alpha);alpha+=opacity*(1.-alpha);
        }
      }
      p=nextP;
    }
    if(!hit)col+=sky(v)*(1.-alpha);
    float impact=length(cross(uCamera,dir));float photon=exp(-pow(abs(impact-2.68)*8.,2.))*.35;
    col+=vec3(1.,.65,.32)*photon;col=col/(.7+col);col=pow(col,vec3(.8));
    gl_FragColor=vec4(col,1.);
  }
`;
