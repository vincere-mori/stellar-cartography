import * as THREE from "three";
import { solarRoute } from "./catalog.js";

export function advanceFlight(progress, seconds, ready) {
  const next = progress + seconds / 3.15;
  // под звёздным полем можно дождаться шейдеров, не показывая пустую сцену
  return Math.min(next, ready ? 1 : 0.45);
}

export function journey(t) {
  const smooth = THREE.MathUtils.smootherstep;
  const departure = Math.min(1, t / 0.43);
  const arrival = Math.max(0, (t - 0.48) / 0.52);
  return {
    aim: smooth(t, 0, 0.32),
    dive: departure ** 2.8,
    cover: smooth(t, 0.12, 0.42) * (1 - smooth(t, 0.51, 0.84)),
    speed: smooth(t, 0.02, 0.45) * (1 - smooth(t, 0.48, 0.95)),
    remaining: (1 - arrival) ** 3,
  };
}

// координаты вдоль луча логарифмические, поэтому ближние звёзды расходятся быстрее
export function transitLayer() {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uAspect: { value: 1 },
      uTime: { value: 0 },
      uCover: { value: 0 },
      uSpeed: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    depthTest: false,
    vertexShader: `
      varying vec2 vUv;
      void main(){
        vUv=uv-.5;
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uAspect,uTime,uCover,uSpeed;
      float hash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 f=fract(p),i=floor(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      vec3 stream(float a,float z,float r,float sectors,float seed,float width){
        float x=a*sectors+seed;
        float y=z+hash(vec2(floor(x),seed))*9.;
        vec2 key=vec2(floor(x),floor(y));
        float n=hash(key);
        float intensity=hash(key+seed);
        float dx=abs(fract(x)-(.13+.74*n))*r*6.28318/sectors;
        float tail=fract(y)-.57;
        float len=(.025+.30*uSpeed)*(.28+.72*intensity);
        float along=abs(tail)/len;
        float streak=exp(-along*(tail<0.?2.2:18.))*(1.-smoothstep(.34,.42,abs(tail)));
        float line=exp(-dx/width)*streak;
        float glow=exp(-dx/(width*5.))*exp(-along*5.);
        vec3 colour=mix(vec3(.27,.69,.77),vec3(.96,.98,.90),intensity);
        if(n<.19)colour=vec3(1.,.68,.34);
        return colour*(line+.19*glow)*intensity*intensity;
      }
      void main(){
        vec2 p=vUv*vec2(uAspect,1.);
        float r=max(length(p),.00001);
        float a=atan(p.y,p.x)/6.283185+.5;
        float z=log(r)+2.8-uTime;
        vec2 ray=p/r;
        float clouds=noise(ray*3.+z*.36);
        float fog=noise(ray*13.+clouds*3.+z*.53);
        float fibres=noise(ray*69.+fog*4.+z);
        float haze=pow(.2+.8*fog,3.)*(.45+fibres);
        vec3 mist=mix(vec3(.03,.49,.47),vec3(.41,.56,.84),clouds);
        vec3 col=vec3(.008,.023,.046)+mist*haze*exp(-1.3*r)*.73;
        vec3 dust=stream(a,z*1.35,r,386.,2.12,.00055)*.68;
        dust+=stream(a,z*.83,r,157.,9.36,.0012)*.89;
        dust+=stream(a,z*.62,r,43.,6.8,.002)*.86;
        col+=dust*smoothstep(.02,.19,r);
        col+=vec3(.09,.44,.43)*exp(-r*9.)*(.65+clouds);
        col+=vec3(.98,.91,.66)*exp(-r*44.);
        col+=vec3(.78,.94,1.)*exp(-abs(p.y)*675.-abs(p.x)*8.)*.69;
        float alpha=max(uCover,uSpeed*min(1.,length(col)*.55));
        gl_FragColor=vec4(col,alpha);
      }`,
  });
  const scene = new THREE.Scene();
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  screen.frustumCulled = false;
  scene.add(screen);
  return scene;
}

const { smoothstep, smootherstep } = THREE.MathUtils;
const orbitAngle = -Math.atan(0.3);
const arrival = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), orbitAngle);
const tilt = new THREE.Quaternion();
const down = new THREE.Vector3(0, 0, 1);

// модели остаются в локальных системах координат, чтобы сохранить тени и атмосферу.
// оба прохода рисуем с одной ориентацией и общей глубиной.
function frameBody(camera, viewer, x, y, depth) {
  // сдвиг оптической оси уменьшает растяжение дисков у края экрана
  const lens = camera.projectionMatrix.copy(viewer.projectionMatrix).elements;
  const pan = 0.76;
  lens[8] += 2 * x * pan;
  lens[9] += 2 * y * pan;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.quaternion.copy(viewer.quaternion);
  camera.position
    .set((x * 2 * (1 - pan)) / lens[0], (y * 2 * (1 - pan)) / lens[5], 1)
    .multiplyScalar(depth)
    .applyQuaternion(camera.quaternion);
}

export function flybyRoute(from, to) {
  const order = solarRoute.filter((id) => id !== "moon");
  const index = (id) => order.indexOf(id === "moon" ? "earth" : id);
  const a = index(from),
    b = index(to);
  const planets = order.slice(Math.min(a, b) + 1, Math.max(a, b));
  if (a > b) planets.reverse();
  return planets;
}

export function passage(
  t,
  start,
  orientation,
  direction,
  distance,
  viewer,
  outgoing,
  incoming,
  duration = 5.8,
) {
  const k = smoothstep(t, 0, 1);
  const arc = Math.sin(k * Math.PI);
  const center = -viewer.projectionMatrix.elements[8] / 2;
  const heading = viewer.quaternion.copy(orientation).slerp(arrival, smootherstep(t, 0, 0.9));
  heading.multiply(tilt.setFromAxisAngle(down, -direction * 0.075 * arc));
  viewer.position.set(0, 0, THREE.MathUtils.lerp(start, distance, k)).applyQuaternion(heading);

  // расстояния сжаты, а видимый размер меняется за счёт перспективы
  const dx = direction * (0.57 - 0.066 * arc);
  const dy = viewer.aspect < 0.96 ? 0.285 : 0.162;
  const drift = center * 2 * k * (1 - k);
  if (duration > 5.8) {
    const time = duration * t;
    const leave = smoothstep(time, 0, 3.5);
    const approach = 1 - smoothstep(duration - time, 0, 3.5);
    // во время пролёта цель остаётся вдалеке, возле точки схода
    const out = 1 - leave;
    const look = smoothstep(time, 0, 3);
    frameBody(
      outgoing,
      viewer,
      (direction * 0.72 + center) * leave,
      -dy * leave,
      start / (0.025 + 0.975 * out * out),
    );
    frameBody(
      incoming,
      viewer,
      (center - direction * 0.57 * (1 - look)) * (1 - approach),
      dy * (1 - look),
      distance / (0.02 + 0.98 * approach ** 1.45),
    );
    return;
  }
  const fromX = (dx + center) * k + drift;
  const toX = (center - dx) * (1 - k) + drift;
  const fromY = -dy * k + 0.032 * arc;
  const toY = dy * (1 - k) + 0.032 * arc;
  const depthOut = start / ((1 - k) ** 1.35 * 0.99 + 0.01);
  const depthIn = distance / (k ** 1.35 * 0.99 + 0.01);
  frameBody(outgoing, viewer, fromX, fromY, depthOut);
  frameBody(incoming, viewer, toX, toY, depthIn);
}
