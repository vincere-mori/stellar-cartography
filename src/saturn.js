import { sphere } from "./spheres.js";
import * as THREE from "three";

// оптическая толщина вдоль радиуса колец
function radialProfile(random) {
  const size = 8192;
  const values = new Uint8Array(size * 4);
  const bands = Array.from({ length: 320 }, () => [
    2.35 + random() * 2.36,
    0.001 + random() ** 4 * 0.026,
    (random() - 0.54) * 0.64,
  ]);
  const stripes = new Float32Array(size);
  for (const [center, scale, depth] of bands) {
    const start = Math.max(0, Math.floor(((center - 3 * scale - 2.25) * size) / 2.5));
    const end = Math.min(size, Math.ceil(((center + 3 * scale - 2.25) * size) / 2.5));
    for (let i = start; i < end; i++) {
      const d = (2.25 + (i / size) * 2.5 - center) / scale;
      if (Math.abs(d) < 3) stripes[i] += depth * Math.exp(-d * d);
    }
  }
  for (let i = 0; i < size; i++) {
    const r = 2.25 + (i / size) * 2.5;
    let tau = 0;
    if (r < 2.47) tau = 0.027;
    else if (r < 3.05) tau = 0.135;
    else if (r < 3.89) tau = 1.28 + 0.57 * Math.cos(r * 12.8);
    else if (r < 4.045) tau = 0.045;
    else if (r < 4.54) tau = 0.59 + 0.12 * Math.cos(r * 39);
    else if (Math.abs(r - 4.65) < 0.009) tau = 0.32;
    const stripe = stripes[i];
    const waves = Math.sin(427 * r + 17 * Math.sin(r * 3)) * 0.063 + Math.sin(833 * r) * 0.051;
    tau *= Math.max(0.05, 1 + stripe + waves + 0.21 * (random() - 0.5));
    if (Math.abs(r - 4.426) < 0.009 || Math.abs(r - 4.522) < 0.003) tau *= 0.05;
    values[4 * i] = Math.min(255, tau * 96);
    values[4 * i + 1] = THREE.MathUtils.clamp(
      159 + 123 * stripe + waves * 139 + random() * 20,
      0,
      255,
    );
    values[4 * i + 2] = r < 3.05 ? 221 : r < 3.89 ? 137 : 73;
    values[4 * i + 3] = 255;
  }
  const profile = new THREE.DataTexture(values, size, 1);
  profile.minFilter = THREE.LinearMipmapLinearFilter;
  profile.magFilter = THREE.LinearFilter;
  profile.generateMipmaps = true;
  profile.needsUpdate = true;
  return profile;
}

const lighting = `
  uniform sampler2D uRings;
  uniform float uTime;
  varying vec3 vP;
  varying vec3 eye;
  const vec3 sun=vec3(-.792,.342,.506);
  vec3 rings(float r){
    vec3 t=texture(uRings,vec2((r-2.25)/2.5,.5)).rgb;
    t.x*=2.656*step(2.25,r)*step(r,4.75);
    return t;
  }
`;

const vertex = `
  varying vec3 vP,eye;
  void main(){
    vP=position;
    vec3 local=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
    eye=local-vP;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;

function weather(noise) {
  return `${lighting}
    ${noise}
    float band(float y,float center,float width){float d=(y-center)/width;return exp(-d*d);}
    vec2 vortex(vec2 p,vec2 center,vec2 scale,float speed){
      vec2 q=(p-center)/scale;
      float a=exp(-dot(q,q))*speed;
      return center+mat2(cos(a),sin(a),-sin(a),cos(a))*q*scale;
    }
    void main(){
      vec3 p=normalize(vP);
      vec3 n=normalize(p/vec3(1.,.9,1.));
      vec3 view=normalize(eye*vec3(1.,.9,1.));
      float t=uTime*.031;
      float lng=atan(p.x,p.z)+t;
      float latitude=asin(p.y);
      vec2 flow=vec2(lng,latitude);
      flow.x=mod(flow.x+3.14159,6.28318)-3.14159;
      flow=vortex(flow,vec2(-.26,.38),vec2(.25,.048),3.75);
      flow=vortex(flow,vec2(.11,.42),vec2(.12,.024),-2.95);
      flow=vortex(flow,vec2(.53,-.31),vec2(.19,.036),-3.3);
      flow=vortex(flow,vec2(-.47,-.56),vec2(.18,.026),2.85);
      vec3 q=vec3(sin(flow.x),flow.y,cos(flow.x));
      float whorl=fbm(q*vec3(9.,68.,9.));
      float billow=fbm(q*vec3(74.,210.,74.)+3.6*whorl);
      float eddies=band(flow.y,.4,.09)+.56*band(flow.y,-.32,.052)+.33*band(flow.y,.69,.12);
      float y=flow.y+.016*(whorl-.5)+eddies*(.038*(whorl-.5)+.012*(billow-.5))+.003*(noise(q*vec3(37.,210.,37.))-.5);
      float comb=fbm(vec3(y*143.,q.x*1.7,q.z*1.7))-.5;
      float threads=fbm(vec3(y*606.,q.x*11.,q.z*11.))-.5;
      float streak=fbm(vec3(y*1850.,q.x*65.,q.z*65.))-.5;
      float lat=abs(y);
      vec3 color=mix(vec3(1.,.87,.635),vec3(.68,.57,.41),smoothstep(.03,.88,lat));
      color+=vec3(.051,.065,.076)*band(lat,.14,.076);
      color-=vec3(.115,.142,.114)*band(lat,.31,.037);
      color+=vec3(.065,.052,.066)*band(lat,.49,.03);
      color-=vec3(.077,.084,.074)*band(lat,.64,.072);
      color+=vec3(.057,.051,.048)*band(lat,.83,.037);
      color+=.17*comb+.098*threads+.06*streak+.067*(whorl-.5);
      color+=eddies*(.31*(billow-.5)+.13*(whorl-.5)+.045*noise(q*645.));
      color+=vec3(.09,.12,.14)*band(y,.39,.061)*smoothstep(.32,.79,whorl);
      color=mix(color,vec3(.29,.41,.425)+.14*comb+.06*threads,smoothstep(.99,1.57,lat));
      if(p.y>.87){
        float theta=atan(p.x,p.z)+t+.029*(whorl-.5);
        float r=length(p.xz);
        float hex=r*cos(mod(theta+.523599,1.047198)-.523599);
        float swirl=theta+3.9*exp(-8.*r)+.09*whorl;
        vec2 polar=vec2(sin(swirl),cos(swirl))*r;
        float curls=fbm(vec3(polar*58.,r*10.));
        float fine=fbm(vec3(polar*214.+curls*3.5,r*53.));
        hex=mix(r,hex,smoothstep(.07,.24,r));
        hex+=.013*(curls-.5)+.006*(fine-.5)+.006*sin(theta*13.+curls);
        float clouds=fbm(vec3(105.*hex,5.*sin(theta+r*13.),5.*cos(theta+r*13.)));
        vec3 pole=mix(vec3(.053,.18,.196),vec3(.38,.535,.498),clouds);
        pole+=.23*(curls-.5)+.14*(fine-.5);
        color=mix(color,pole,1.-smoothstep(.224,.262,hex));
        color+=vec3(.26,.24,.16)*band(hex,.255,.006);
        color-=vec3(.15,.185,.17)*band(hex,.231,.009);
        color+=vec3(.16,.185,.145)*band(r,.057,.009);
        color*=.25+.75*smoothstep(.015,.048,r);
      }
      vec3 origin=vP*vec3(1.,.9,1.);
      float d=-origin.y/sun.y;
      float radius=length((origin+sun*d).xz);
      float transmission=exp(-rings(radius).x/sun.y);
      float sh=d>0.?mix(.13,1.,transmission):1.;
      float mu=max(dot(n,sun),0.);
      float incidence=max(dot(n,view),0.);
      float limb=pow(1.-incidence,3.6);
      vec3 ambient=vec3(.039,.051,.078)+vec3(.059,.049,.033)*band(p.y,0.,.65);
      vec3 col=color*(ambient+pow(mu,.58)*sh*1.018);
      col+=vec3(.32,.43,.56)*limb*(.07+mu*sh);
      gl_FragColor=vec4(col,1.);
    }`;
}

const ringFragment = `${lighting}
  void main(){
    vec3 p=vec3(vP.x,0.,-vP.y);
    vec3 view=normalize(vec3(eye.x,eye.z,-eye.y));
    vec3 profile=rings(length(p));
    vec3 a=p/vec3(2.,1.8,2.),b=normalize(sun/vec3(2.,1.8,2.));
    float d=max(0.,dot(-a,b));
    float shadow=smoothstep(.984,1.014,length(a+d*b));
    float alpha=1.-exp(-profile.x/max(abs(view.y),.036));
    vec3 ice=mix(vec3(.96,.91,.82),vec3(.72,.596,.47),profile.z);
    float lit=view.y>=0. ? .98 : .29+.65*exp(-profile.x*2.4);
    float turn=uTime*.081*pow(3./length(p),1.5);
    float azimuth=atan(p.z,p.x)-turn;
    float grain=sin(194.*azimuth+length(p)*60.)*.25+.5;
    lit*=.98+.023*sin(4.*azimuth+length(p)*13.);
    float fine=(grain-.5)*.19*(1.-smoothstep(.001,.01,fwidth(length(p))));
    vec3 color=ice*(profile.y*.91+.35+fine)*lit*(.085+.915*shadow);
    gl_FragColor=vec4(color,alpha);
  }`;

export function makeSaturn(random, noise) {
  const group = new THREE.Group();
  group.rotation.z = -0.32;
  const uniforms = { uRings: { value: radialProfile(random) }, uTime: { value: 0 } };
  const planet = new THREE.Mesh(
    sphere(2, 192, 128),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: vertex,
      fragmentShader: weather(noise),
    }),
  );
  planet.scale.y = 0.9;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(2.25, 4.75, 512),
    new THREE.ShaderMaterial({
      uniforms,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      vertexShader: vertex,
      fragmentShader: ringFragment,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.renderOrder = 1;
  group.add(planet, ring);
  return group;
}
