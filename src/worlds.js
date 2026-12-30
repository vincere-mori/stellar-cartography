import { sphere } from "./spheres.js";
import * as THREE from "three";

const colors = {
  mercury: [0, 0, 0],
  venus: [1, 0.87, 0.6],
  uranus: [0.54, 0.91, 0.98],
  moon: [0, 0, 0],
  mars: [0.86, 0.42, 0.23],
  jupiter: [0.9, 0.72, 0.51],
  neptune: [0.34, 0.71, 1],
};

export const vertexShader = `
  varying vec3 vPoint;
  varying vec3 vLocal;
  varying vec2 vTex;
  void main() {
    vTex=uv;
    vLocal=position;
    vec4 p=modelMatrix*vec4(position,1.);
    vPoint=p.xyz;
    gl_Position=projectionMatrix*viewMatrix*p;
  }`;

const fragmentShader = `
  varying vec3 vPoint;
  varying vec3 vLocal;
  varying vec2 vTex;
  uniform mat4 modelMatrix;
  uniform sampler2D albedo;
  uniform float uTime;
  uniform float uPhase;
  #ifdef VENUS
    uniform sampler2D radar;
    uniform float uRadar;
  #endif
  uniform vec3 haze;
  #ifdef JUPITER
    uniform vec4 satellites[4];
  #endif
  uniform bool loaded;
  #ifdef MOON
    uniform sampler2D slope;
  #endif

  float hash(vec2 p){
    vec3 q = fract(p.xyx*vec3(.1031,.103,.0973));
    q += dot(q,q.yxz+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float noise(vec2 p){
    vec2 cell=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(cell),hash(cell+vec2(1,0)),f.x),
               mix(hash(cell+vec2(0,1)),hash(cell+1.),f.x),f.y)-.5;
  }
  float curls(vec2 q){
    mat2 m=mat2(1.69,-1.25,1.25,1.69);
    float a=noise(q);
    q=m*q+a;
    a+=.55*noise(q);
    q=m*q+a;
    a+=.3*noise(q);
    return a+.18*noise(m*q);
  }

  void main(){
    vec3 n=normalize(vLocal);
    vec3 view=normalize(cameraPosition-vPoint);
    vec3 sun=normalize(vec3(-.62+.099*sin(uTime*.12),.32,.84));
    vec2 uv=vTex+vec2(.25-uPhase/6.283185,0.);
    #ifdef MERCURY
      uv.x-=.054;
    #elif defined(VENUS)
      float stream=.006*sin(n.y*17.+uTime*.16)+.004*cos(31.*n.y-uTime*.29);
      uv.x+=stream*(1.-uRadar);
    #elif defined(URANUS)
      uv.x+=.006*cos(n.y*42.+uTime*.49);
      uv.y+=.00086*sin(n.y*21.+n.x*6.-uTime*.25);
    #endif
    #ifdef MARS
      uv.x-=.225;
    #endif
    #if defined(JUPITER) || defined(NEPTUNE)
      float longitude=uv.x*6.283185;
      float flow=sin(uv.y*113.)*.65+sin(uv.y*54.)*.35;
      uv.x+=.0014*flow*sin(.24*uTime+longitude*2.);
      uv.y+=.00038*sin(longitude*11.+flow*3.+.29*uTime);
    #endif
    vec3 base=loaded?texture2D(albedo,uv).rgb:vec3(.54);
    #ifdef VENUS
      if(loaded)base=mix(base,texture2D(radar,uv).rgb,uRadar);
    #endif
    float zoom = smoothstep(.3, .92, 1.-length(cameraPosition-vPoint)*.25);
    vec3 surface=n;
    if(zoom>0.){
    #if defined(JUPITER) || defined(NEPTUNE)
      vec2 p = vec2(fract(uv.x-.03333)-.5,uv.y-.37778)*vec2(39.,28.5);
      float radius=length(p);
      float core=1.-smoothstep(.76,1.46,radius);
      float a = 7.*radius+.12*uTime+.46*curls(p*4.);
      vec2 rolled = mat2(cos(a),sin(a),-sin(a),cos(a))*p;
      float threads=curls(rolled*19.+curls(rolled*8.)*1.8);
      vec2 q=vec2(62.*sin(longitude)+31.*cos(longitude),p.y*37.+2.*cos(longitude));
      q.y+=2.7*curls(q*.23);
      float streaks=curls(q+vec2(0.,1.7*curls(q*.61)));
      #ifdef JUPITER
        float detail=mix(streaks,threads,core);
        base+=detail*vec3(.17,.17,.149)*zoom;
        base+=.08*zoom*core*cos(radius*107.+threads*11.);
      #else
        base+=(streaks*.095+core*.049*threads)*zoom;
      #endif
    #else
      float az=uv.x*6.283185;
      vec2 q=vec2(2133.*sin(az),uv.y*6700.+1347.*cos(az));
      float powder=curls(q)+.45*curls(q*4.);
      vec3 blur=textureLod(albedo,uv,1.5).rgb;
      base+=zoom*(.073*powder+.46*(base-blur));
    #endif
    }
    #ifdef MOON
      vec3 east=normalize(vec3(n.z,0.,-n.x));
      vec3 north=cross(n,east);
      vec3 normal=loaded?texture2D(slope,uv).xyz*2.-1.:vec3(0.,0.,1.);
      surface=normalize(n*normal.z+east*normal.x+north*normal.y);
      base=(base-.48)*1.15+.48;
    #elif defined(MARS)
      base=pow(base,vec3(.81,1.,1.17))*vec3(1.16,1.02,.92);
      float frost=smoothstep(.94,1.,abs(n.y));
      base=mix(base,vec3(.9,.84,.76),frost*.68);
    #endif
    mat3 world=mat3(modelMatrix);
    vec3 facing=normalize(world*n);
    vec3 bump=normalize(world*surface);
    float ndv=clamp(dot(facing,view),0.,1.);
    float light=dot(facing,sun);
    float diffuse=max(0.,dot(bump,sun));
    #if defined(MOON) || defined(MERCURY)
      float k=pow(diffuse,.59)*smoothstep(-.065,.04,light);
      #ifdef MERCURY
        base=pow(base,vec3(.87,.9,.93));
      #endif
      vec3 color=base*(.033+k*.99);
    #else
      vec3 color=base*(.03+1.08*pow(diffuse,.58));
      float edge=pow(1.-ndv,3.4)*smoothstep(-.34,.48,light);
      color=mix(color,haze,edge*.26)+haze*edge*.15;
    #endif
    #ifdef JUPITER
      for(int i=0;i<4;i++){
        vec3 toMoon=satellites[i].xyz-vPoint;
        float height=dot(toMoon,sun);
        float miss=length(toMoon-height*sun);
        float r=satellites[i].w;
        if(height>0. && r>0.)color*=.23+.77*smoothstep(.67*r,1.09*r,miss);
      }
    #endif
    gl_FragColor=vec4(color,1.);
  }`;

// карты загружаются только при выборе объекта
async function loadTexture(url, spare = []) {
  if (
    typeof Worker === "function" &&
    typeof OffscreenCanvas === "function" &&
    url.protocol !== "file:" &&
    !url.pathname.endsWith("-low.webp")
  ) {
    const result = await new Promise((resolve) => {
      const worker = new Worker(new URL("./texture-worker.js", import.meta.url));
      worker.onmessage = ({ data }) => {
        worker.terminate();
        resolve(data);
      };
      worker.onerror = () => {
        worker.terminate();
        resolve(null);
      };
      worker.postMessage(url.href);
    }).catch(() => null);
    if (result) {
      const index = spare.findIndex(
        ({ image }) => image.width === result.width && image.height === result.height,
      );
      if (index !== -1) {
        const [prepared] = spare.splice(index, 1);
        prepared.image.data = new Uint8Array(result.pixels);
        return prepared;
      }
      const map = new THREE.DataTexture(new Uint8Array(result.pixels), result.width, result.height);
      map.generateMipmaps = true;
      map.magFilter = THREE.LinearFilter;
      map.minFilter = THREE.LinearMipmapLinearFilter;
      map.needsUpdate = true;
      return map;
    }
  }
  return new THREE.TextureLoader().loadAsync(url.href);
}

// первая частичная запись в текстуру нового размера может задержать кадр
export function primeSurfaces(renderer) {
  const spare = [];
  if (
    typeof Worker !== "function" ||
    typeof OffscreenCanvas !== "function" ||
    navigator.deviceMemory <= 2 ||
    navigator.connection?.saveData
  )
    return spare;
  const sizes = [4096, 3072, 2048];
  // дневная и ночная стороны Земли и Луна используют три отдельные карты
  if (navigator.deviceMemory >= 8 && matchMedia("(pointer: fine)").matches) sizes.push(4096, 4096);
  const pixel = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  for (const width of sizes) {
    if (width > renderer.capabilities.maxTextureSize) continue;
    const texture = new THREE.DataTexture(null, width, width / 2);
    texture.wrapS = THREE.RepeatWrapping;
    texture.anisotropy = 4;
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.needsUpdate = true;
    allocate(renderer, texture);
    renderer.copyTextureToTexture(pixel, texture);
    texture.userData.reserved = true;
    spare.push(texture);
  }
  pixel.dispose();
  return spare;
}

function allocate(renderer, texture) {
  const { width, height } = texture.image;
  texture.source.dataReady = false;
  // резервируем уровни сразу, иначе драйвер построит их для пустого изображения
  const levels = 1 + Math.floor(Math.log2(Math.max(width, height)));
  texture.mipmaps = Array.from({ length: levels }, (_, i) => ({
    width: Math.max(1, width >> i),
    height: Math.max(1, height >> i),
  }));
  texture.generateMipmaps = false;
  renderer.initTexture(texture);
}

export async function uploadSurface(renderer, texture, cancelled, immediate = false) {
  const bytesPerFrame = 2 * 1024 * 1024;
  if (
    !texture.isDataTexture ||
    texture.image.data.byteLength <= bytesPerFrame ||
    (immediate && texture.source.dataReady)
  ) {
    renderer.initTexture(texture);
    if (texture.userData.surface) texture.image.data = null;
    return;
  }
  const { width, height, data } = texture.image;
  const rows = Math.max(1, Math.floor(bytesPerFrame / (width * 4)));
  const strip = new THREE.DataTexture(null, width, rows);
  const offset = new THREE.Vector2();
  try {
    if (texture.source.dataReady) allocate(renderer, texture);
    for (let y = 0; y < height; y += rows) {
      await new Promise(requestAnimationFrame);
      if (cancelled()) return;
      const end = Math.min(height, y + rows);
      strip.image.height = end - y;
      strip.image.data = data.subarray(y * width * 4, end * width * 4);
      texture.generateMipmaps = end === height;
      renderer.copyTextureToTexture(strip, texture, null, offset.set(0, y));
    }
    // после последней полосы полноразмерный буфер процессору уже не нужен
    if (texture.userData.surface) texture.image.data = null;
  } finally {
    texture.generateMipmaps = true;
    texture.mipmaps = [];
    texture.source.dataReady = true;
    strip.dispose();
  }
}

export async function surfaceMap(name, version = "", spare) {
  const url = new URL("../assets/" + name + ".webp", import.meta.url);
  if (version) url.searchParams.set("v", version);
  const map = await loadTexture(url, spare);
  if (map.isDataTexture) map.userData.surface = true;
  map.wrapS = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

export function makeWorld(name) {
  const group = new THREE.Group();
  const scale =
    name === "uranus" ? 0.977 : name === "jupiter" ? 0.935 : name === "neptune" ? 0.983 : 1;
  const uniforms = {
    uTime: { value: 0 },
    uPhase: { value: 0 },
    albedo: { value: null },
    slope: { value: null },
    loaded: { value: false },
    haze: { value: new THREE.Vector3(...colors[name]) },
  };
  if (name === "jupiter")
    uniforms.satellites = { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 0, 0)) };
  if (name === "venus") {
    uniforms.radar = { value: null };
    uniforms.uRadar = { value: 0 };
  }
  const material = new THREE.ShaderMaterial({
    defines: { [name.toUpperCase()]: 1 },
    uniforms,
    vertexShader,
    fragmentShader,
  });
  const geometry = sphere(2.45, 160, 96);
  const globe = new THREE.Mesh(geometry, material);
  globe.scale.y = scale;
  group.rotation.x = -0.28;
  group.rotation.z = {
    mercury: 0.02,
    venus: 0.05,
    uranus: 1.706,
    moon: 0.09,
    mars: -0.26,
    jupiter: -0.056,
    neptune: -0.39,
  }[name];
  group.add(globe);
  group.userData.spinRate = {
    moon: 0.011,
    mars: 0.024,
    mercury: 0.016,
    venus: -0.037,
    jupiter: 0.046,
    neptune: 0.029,
    uranus: 0.031,
  }[name];
  if (name === "uranus") {
    group.rotation.set(0.07, 0.37, 1.706);
    uranianRings(group, uniforms);
  }
  group.userData.loadMaps = (spare) =>
    Promise.all([
      surfaceMap(name + "-map", "", spare),
      name === "moon" ? surfaceMap("moon-normal", "", spare) : null,
      name === "venus" ? surfaceMap("venus-radar", "", spare) : null,
    ]).then(([color, slope, radar]) => {
      if (radar) uniforms.radar.value = radar;
      uniforms.albedo.value = color;
      uniforms.slope.value = slope;
      uniforms.loaded.value = true;
    });
  return group;
}

function uranianRings(group, uniforms) {
  const bands = [1.49, 1.63, 1.65, 1.67, 1.75, 1.79, 1.85, 1.87, 1.9, 1.96, 2.01, 2.65, 3.82];
  const ringMaterial = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fragmentShader: `
      varying vec3 vPoint,vLocal;
      uniform float uTime;
      void main(){
        vec3 sun=normalize(vec3(-.62,.32,.84));
        float shadow=length(vPoint-sun*min(0.,dot(vPoint,sun)));
        float radius=length(vPoint)/2.45;
        float a=atan(vLocal.y,vLocal.x);
        float dust=.73+.14*cos(a*9.-uTime*.29)+.12*sin(474.*radius+a);
        vec3 tint=radius<2.2 ? vec3(.78,.83,.8) : (radius>3.?vec3(.39,.56,.77):vec3(.74,.47,.33));
        float brightness=radius>2.1 ? .16 : (radius>1.99 ? .8 : .42);
        gl_FragColor=vec4(tint,brightness*dust*smoothstep(2.41,2.54,shadow));
      }`,
  });
  for (const r of bands) {
    const width = r > 2.1 ? 0.065 : r > 1.99 ? 0.019 : 0.009;
    const band = new THREE.Mesh(
      new THREE.RingGeometry(2.45 * r, 2.45 * (r + width), 384),
      ringMaterial,
    );
    band.rotation.x = -Math.PI / 2;
    group.add(band);
  }
}
