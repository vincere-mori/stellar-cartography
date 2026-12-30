import { sphere } from "./spheres.js";
import * as THREE from "three";
import { turbulence } from "./nebula.js";
import { surfaceMap, uploadSurface } from "./worlds.js";
import { moonsOf } from "./satellites.js";

const vertexShader = `
 varying vec2 uvMap;
 varying vec3 local,normalEye,eye;
 void main(){
   local=position;
   uvMap=uv;
   normalEye=normalMatrix*normal;
   vec4 point=modelViewMatrix*vec4(position,1.);
   eye=-point.xyz;
   gl_Position=projectionMatrix*point;
 }
`;

const lighting = `
 varying vec2 uvMap;
 varying vec3 local,normalEye,eye;
 uniform highp sampler3D field;
 uniform float clock,infrared;
 vec3 sun(){return normalize(mat3(viewMatrix)*vec3(-.62,.32,.84));}
 float texture3(vec3 p){return texture(field,p/64.).r;}
`;

const surface =
  lighting +
  `
 uniform sampler2D albedo,preview;
 uniform float mapBlend;
 uniform float offset,closeView;
 void main(){
   vec3 p=normalize(local);
   vec3 normal=normalize(normalEye);
   vec3 view=normalize(eye);
   vec3 light=sun();
   vec2 uv=uvMap+vec2(offset,0.);
   vec3 rock=texture2D(albedo,uv).rgb;
   if(mapBlend<1.)rock=mix(texture2D(preview,uv).rgb,rock,mapBlend);
   float grain=texture3(p*635.)-.5;
   float detail=texture3(p*133.)-.5;
   float value=dot(rock,vec3(.28,.59,.13));
   // короткие тени у края ледяных разломов и кратеров
   vec3 dx=dFdx(-eye),dy=dFdy(-eye);
   vec3 a=cross(dy,normal),b=cross(normal,dx);
   float area=dot(dx,a);
   vec3 grad=(dFdx(value)*a+dFdy(value)*b)*sign(area);
   float relief=.00090;
   #if defined(EUROPA) || defined(IO)
     relief=.00036;
   #elif defined(TITAN)
     relief=.00008;
   #endif
   normal=normalize(normal-grad*relief*length(dFdx(-eye))/max(1e-10,length(dFdx(local))*abs(area)));
   float mu=dot(light,normal);
   float rim=1.-max(0.,dot(normalize(normalEye),view));
   float day=pow(max(0.,mu),.68);
   float fill=.39*closeView*max(0.,dot(normal,view))*(1.-smoothstep(.0,.37,mu));
   vec3 color=rock*(.041+day*1.14+fill)*(.995+.10*grain+.054*detail);
   #ifdef EUROPA
     float ice=smoothstep(.46,.77,value);
     color*=mix(vec3(1.02,.94,.87),vec3(.91,1.,1.085),ice);
     color+=vec3(.74,.87,1.)*day*ice*(.12*pow(max(0.,dot(normal,normalize(view+light))),39.)+.12*rim);
   #elif defined(IO)
     float vents=1.-smoothstep(.07,.157,value);
     float embers=smoothstep(.08,.41,grain+detail*.64+.12*sin(clock*1.45+p.x*175.));
     float pele=length(p-vec3(.01,-.33,.944));
     vents+=.91*(1.-smoothstep(.003,.019,pele+grain*.011));
     color+=vec3(1.,.245,.023)*vents*(.23+1.14*embers)*(.99-.46*day);
   #elif defined(TITAN)
     vec3 wind=vec3(p.x*4.,p.y*14.,p.z*4.)+vec3(.069*clock,0.,0.);
     float clouds=.067*texture3(wind)+.031*texture3(wind*3.+clock*.012);
     float band=.045*sin(p.y*11.+clouds*15.)+.026*cos(p.y*29.)+.075*p.y;
     float veil=smoothstep(-.27,.52,mu);
     vec3 amber=mix(vec3(.86,.44,.111),vec3(1.,.735,.324),.5+.5*p.y);
     vec3 sky=amber*(.035+pow(max(0.,mu+.088),.64))*(.91+clouds+band);
     sky=mix(sky,vec3(.87,.75,.51)*(.038+veil),pow(rim,2.7)*.85);
     color=mix(sky+color*.047,color*1.05,infrared);
   #endif
   gl_FragColor=vec4(color,1.);
 }`;

const haze =
  lighting +
  `
 void main(){
   vec3 n=normalize(normalEye);
   float c=clamp(dot(n,normalize(eye)),0.,1.);
   float h=1.-sqrt(1.-c*c);
   float day=smoothstep(-.45,.62,dot(n,sun())-.15);
   vec3 tint=mix(vec3(.31,.63,1.),vec3(1.,.73,.395),smoothstep(.009,.034,h));
   float detached=exp(-abs(h-.013)*390.);
   float opacity=(smoothstep(.004,.044,h)+.19*detached)*(1.-smoothstep(.046,.14,h));
   gl_FragColor=vec4(tint*(.044+day),min(opacity,1.)*(1.-infrared));
 }`;

// частицы летят по коротким баллистическим дугам над Пеле и южным полюсом Энцелада
function ejecta(io, clock) {
  const samples = new Float32Array(3 * 4600);
  let seed = 153;
  for (let i = 0; i < samples.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    samples[i] = seed / 4294967296;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(samples, 3));
  const material = new THREE.ShaderMaterial({
    uniforms: { clock },
    defines: io ? { PELE: 1 } : {},
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    vertexShader: `
    uniform float clock;
    varying float alpha;
    void main(){
      float t=fract(position.x+clock*(.25+.06*position.y));
      float a=position.y*6.283185;
      float speed=position.z;
      vec2 dir=vec2(cos(a),sin(a));
      #ifdef PELE
        float height=4.*t*(1.-t)*(.105+.051*speed);
        vec2 drift=dir*t*(.12+.17*speed);
        float visible=.25+.1*cos(clock*.81)+.067*sin(clock*1.91);
      #else
        float height=t*(.18+.35*speed);
        vec2 drift=vec2((floor(6.*speed)-2.5)*.047,.015*cos(31.*speed))*(1.+t);
        drift+=dir*t*(.031+.041*fract(53.*speed));
        float visible=.7+.22*sin(clock*.79+a);
      #endif
      vec4 v=modelViewMatrix*vec4(normalize(vec3(drift,1.))*(1.+height),1.);
      float scale=length(modelMatrix[0].xyz)/max(.01,-v.z);
      gl_PointSize=clamp(5.*scale,1.,5.);
      alpha=visible*smoothstep(.0,.14,t)*(1.-t)*smoothstep(.025,.16,scale)*.39;
      gl_Position=projectionMatrix*v;
    }`,
    fragmentShader: `
     varying float alpha;
     void main(){
       float falloff=1.-smoothstep(.0,.5,length(gl_PointCoord-.5));
       gl_FragColor=vec4(.59,.79,1.,alpha*falloff);
     }`,
  });
  const spray = new THREE.Points(geometry, material);
  const normal = io ? new THREE.Vector3(0.01, -0.33, 0.944) : new THREE.Vector3(0, -1, 0);
  spray.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal.normalize());
  spray.frustumCulled = false;
  spray.renderOrder = 3;
  return spray;
}

export function moonBody(moon) {
  const geometry =
    moon.parent === "mars" ? new THREE.SphereGeometry(1, 128, 80) : sphere(1, 128, 80);
  if (moon.parent === "mars") {
    const position = geometry.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i);
      const shape =
        0.038 * Math.sin(v.x * 7 + v.y * 3) * Math.cos(v.z * 6) +
        0.018 * Math.sin(v.z * 13 + v.y * 15);
      v.multiplyScalar(1 + shape);
      position.setXYZ(i, v.x * 1.19, v.y * 0.83, v.z * 0.94);
    }
    geometry.computeVertexNormals();
  }
  const uniforms = {
    albedo: { value: null },
    preview: { value: null },
    mapBlend: { value: 0 },
    field: { value: turbulence() },
    clock: { value: 0 },
    infrared: { value: 0 },
    closeView: { value: 0 },
    offset: {
      value:
        { io: 0.535, europa: 0.147, titan: 0.314, triton: 0.25, phobos: 0.09 }[moon.id] ?? 0.25,
    },
  };
  const globe = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({
      uniforms,
      defines: ["europa", "io", "titan"].includes(moon.id) ? { [moon.id.toUpperCase()]: 1 } : {},
      vertexShader,
      fragmentShader: surface,
    }),
  );
  globe.scale.setScalar(moon.size);
  if (moon.id === "io" || moon.id === "enceladus")
    globe.add(ejecta(moon.id === "io", uniforms.clock));
  if (moon.id === "titan") {
    const air = new THREE.Mesh(
      sphere(1.047, 128, 80),
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader,
        fragmentShader: haze,
        transparent: true,
        depthWrite: false,
      }),
    );
    air.renderOrder = 4;
    globe.add(air);
  }
  return globe;
}

const tau = Math.PI * 2;
const yAxis = new THREE.Vector3(0, 1, 0);
function pathLine(axis) {
  const points = [];
  for (let i = 0; i <= 256; i++) {
    const t = (tau * i) / 256;
    points.push(new THREE.Vector3(axis * Math.sin(t), 0, axis * Math.cos(t)));
  }
  const line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({
      color: 0x98cbc9,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    }),
  );
  return line;
}

export function planeFor(parent) {
  const tilts = {
    jupiter: [0.045, 0, -0.056],
    saturn: [0, 0, -0.32],
    earth: [0.08, 0, 0.04],
    mars: [-0.09, 0, -0.26],
    uranus: [0.07, 0.37, 1.706],
    neptune: [0.38, 0, -0.39],
  };
  return new THREE.Quaternion().setFromEuler(new THREE.Euler(...tilts[parent]));
}

export function placeMoon(moon, body, plane, time) {
  const angle = moon.phase + (tau * time) / moon.seconds;
  body.position
    .set(Math.sin(angle) * moon.axis, 0, Math.cos(angle) * moon.axis)
    .applyQuaternion(plane);
  // одна сторона спутника всегда обращена к планете
  body.quaternion.setFromAxisAngle(yAxis, angle - moon.phase).premultiply(plane);
}

const orbitOpacity = 0.115;

export class MoonSystem {
  constructor(parent, container, select, shadows, renderer, spare) {
    this.spare = spare;
    this.renderer = renderer;
    this.plane = planeFor(parent);
    this.axis = yAxis.clone().applyQuaternion(this.plane);
    this.group = new THREE.Group();
    this.time = 0;
    this.shadows = shadows;
    this.bodies = moonsOf(parent).map((moon) => {
      const body = moonBody(moon);
      const line = pathLine(moon.axis);
      line.quaternion.copy(this.plane);
      this.group.add(line, body);
      const button = document.createElement("button");
      button.className = "moon-label";
      button.dataset.moon = moon.id;
      button.setAttribute("aria-label", moon.name + " крупным планом");
      button.innerHTML = "<span>" + moon.name + "</span>";
      button.hidden = true;
      button.onclick = () => select(moon.id);
      container.append(button);
      const entry = { moon, body, line, button };
      this.load(entry, "low");
      return entry;
    });
    this.update(0, 0);
  }

  load(entry, resolution) {
    const hi = resolution === "map";
    if (hi && entry.hd) return entry.hd;
    const task = surfaceMap(entry.moon.id + "-" + resolution, "passage1", this.spare)
      .then(async (texture) => {
        if (hi && !this.disposed) await uploadSurface(this.renderer, texture, () => this.disposed);
        const u = entry.body.material.uniforms;
        if (this.disposed || (!hi && u.albedo.value)) return texture.dispose();
        if (hi) {
          u.albedo.value = texture;
          if (!u.preview.value) u.mapBlend.value = 1;
        } else u.preview.value = texture;
      })
      .catch((error) => {
        console.warn("Не удалось загрузить текстуру", entry.moon.name, error);
        if (hi) entry.hd = null;
      });
    if (hi) entry.hd = task;
    return task;
  }

  update(step, dt) {
    this.time += step;
    for (const [index, item] of this.bodies.entries()) {
      const { moon, body, line, button } = item;
      placeMoon(moon, body, this.plane, this.time);
      if (this.shadows) {
        const { x, y, z } = body.position;
        this.shadows[index].set(x, y, z, moon.size);
      }
      const u = body.material.uniforms;
      u.clock.value = this.time;
      if (u.albedo.value && u.mapBlend.value < 1) {
        u.mapBlend.value = dt === 0 ? 1 : Math.min(1, u.mapBlend.value + dt * 3);
        if (u.mapBlend.value === 1) {
          u.preview.value?.dispose();
          u.preview.value = null;
        }
      }
      const showSurface = item === this.focus && this.mode === "infrared";
      const blend = dt === 0 ? 1 : 1 - Math.exp(-6 * dt);
      u.infrared.value = THREE.MathUtils.lerp(u.infrared.value, showSurface ? 1 : 0, blend);
      u.closeView.value = THREE.MathUtils.lerp(
        u.closeView.value,
        item === this.focus && this.mode === "close" ? 1 : 0,
        blend,
      );
      const opacity = this.focus || !this.show ? 0 : this.wide ? 0.31 : orbitOpacity;
      line.material.opacity = THREE.MathUtils.lerp(line.material.opacity, opacity, blend);
      line.visible = line.material.opacity > 0.003;
      if ((this.focus || !this.show) && !button.hidden) button.hidden = true;
    }
  }

  setLunarScale(factor) {
    const { body, moon, line } = this.bodies[0];
    line.material.opacity = this.show ? orbitOpacity * factor : 0;
    body.visible = factor > 0;
    body.scale.setScalar(moon.size * factor);
    if (this.shadows) this.shadows[0].w = moon.size * factor;
  }

  project(camera, width, height, planetRadius, labels = true) {
    if (!this.show || this.focus) return [];
    const visible = [];
    this.projected = [];
    const ray = new THREE.Vector3();
    const projected = new THREE.Vector3();
    for (const { body, button, moon } of this.bodies) {
      const length = ray.subVectors(body.position, camera.position).length();
      ray.normalize();
      const along = -camera.position.dot(ray);
      const blocked =
        along > 0 &&
        along < length &&
        camera.position.lengthSq() - along * along < planetRadius * planetRadius;
      projected.copy(body.position).project(camera);
      const x = (1 + projected.x) * width * 0.5,
        y = (1 - projected.y) * height * 0.5;
      const size = (moon.size * height * camera.projectionMatrix.elements[5]) / (2 * length);
      this.projected.push({
        id: moon.id,
        x,
        y,
        r: size,
        visible: !blocked && projected.z >= -1 && projected.z <= 1,
      });
      if (!labels) continue;
      const hide =
        blocked ||
        projected.z > 1 ||
        projected.z < -1 ||
        x < 10 ||
        x > width - 10 ||
        y < 60 ||
        y > height - 55;
      if (button.hidden !== hide) button.hidden = hide;
      if (hide) continue;
      visible.push({ x, y, size, button });
    }

    if (!labels) return this.projected;
    // сначала ставим подписи у нижних спутников, оставляя место соседям
    visible.sort((a, b) => b.y - a.y);
    const occupied = [];
    for (const { x, y, size, button } of visible) {
      const label = button.firstChild;
      const left = THREE.MathUtils.clamp(x, 40, width - 40);
      const gap = size + 15;
      const candidates = [
        [left, y + gap],
        [left, y - gap],
        [x - size - 45, y],
        [x + size + 45, y],
      ];
      const spot = candidates.find(
        ([u, v]) =>
          u >= 39 &&
          u <= width - 39 &&
          v > 58 &&
          v < height - (width < 760 ? 90 : 69) &&
          !occupied.some(([a, b]) => Math.abs(a - u) < 82 && Math.abs(b - v) < 23) &&
          !visible.some(
            (m) =>
              m.button !== button &&
              Math.abs(m.x - u) < 40 + m.size &&
              Math.abs(m.y - v) < 12 + m.size,
          ),
      );
      if (label.hidden === Boolean(spot)) label.hidden = !spot;
      if (spot) {
        occupied.push(spot);
        label.style.left = (22 + spot[0] - x).toFixed(1) + "px";
        label.style.top = (12 + spot[1] - y).toFixed(1) + "px";
      }
      button.style.setProperty("--ring", Math.max(32, 2 * size + 11).toFixed(1) + "px");
      button.style.transform =
        "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) translate(-50%,-50%)";
    }
  }

  dispose() {
    this.disposed = true;
    for (const { button } of this.bodies) button.remove();
  }
}
