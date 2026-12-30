import { sphere } from "./spheres.js";
import { turbulence } from "./nebula.js";
import * as THREE from "three";

const noise = `
  uniform highp sampler3D uField;
  float noise(vec3 p){
    vec3 f=fract(p);
    return textureLod(uField,(floor(p)+f*f*(3.-2.*f)+.5)/64.,0.).r;
  }
  float fbm(vec3 p){
    float n=0.,a=.5;
    for(int i=0;i<5;i++){n+=noise(p)*a;p=p*2.03+3.1;a*=.5;}
    return n;
  }
`;

function surface() {
  return `${noise}
  varying vec3 pos,eye;
  uniform float uTime;
  uniform float uRed;
  vec3 cellHash(vec3 p){
    p=fract(p*vec3(.1031,.103,.0973));
    p+=dot(p,p.yxz+33.33);
    return fract((p.xxy+p.yxx)*p.zyx);
  }
  float cells(vec3 p){
    vec3 f=fract(p),i=floor(p);
    vec2 best=vec2(5.);
    float seed=0.;
    for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){
      vec3 b=vec3(x,y,z);
      vec3 h=cellHash(i+b);
      vec3 diff=b+.15+.70*h-f;
      float d=dot(diff,diff);
      if(d<best.x){seed=h.y;best.y=best.x;best.x=d;}
      else best.y=min(best.y,d);
    }
    float line=sqrt(best.y)-sqrt(best.x);
    return (.58+.42*seed)*smoothstep(.0,.18,line);
  }
  float spot(vec3 p, vec3 center,float r,float grain){
    vec3 q=(p-normalize(center))/r;
    // за краем полутени результат нулевой даже при максимальном смещении
    if(dot(q,q)>2.09)return 0.;
    float d=length(q)+.37*(grain-.5)+.18*(noise(p*175.)-.5);
    float rays=noise(normalize(q)*38.+d*3.+grain*1.7);
    rays=mix(rays,noise(normalize(q)*85.+grain*2.),.34);
    float umbra=1.-smoothstep(.31,.58,d);
    float fringe=(1.-smoothstep(.55,1.17,d))*(.16+.58*rays);
    return max(umbra*.98,fringe);
  }
  void main(){
    vec3 p=normalize(pos);
    float mu=max(0.,dot(p,normalize(eye)));
    float t=uTime*.064;
    vec3 drift=vec3(t,-.67*t,.54*t);
    float whorl=fbm(p*8.5+drift*.07);
    vec3 q=p+vec3(whorl-.5,noise(p*19.+drift*.25)-.5,noise(p*14.)-.5)*.023;
    float folds=fbm(q*51.+drift*.26);
    float lanes=fbm(vec3(q.x,q.y*.55,q.z)*17.+folds*.82);
    float facula=smoothstep(.54,.77,lanes);
    float micro=noise(p*662.+drift*.78);
    vec3 g=q*mix(298.,183.,uRed)+.74*folds+drift*.29+.22*(micro-.5);
    float blend=smoothstep(.5,1.95,length(fwidth(g)));
    float granules=blend>=1. ? .53 : mix(cells(g),.53,blend);
    float dark=spot(p,vec3(-.23,.27,1.),.061,folds);
    dark=max(dark,spot(p,vec3(-.15,.25,1.),.026,folds));
    dark=max(dark,spot(p,vec3(.46,.53,1.),.043,folds));
    dark=max(dark,spot(p,vec3(.66,-.09,.8),.032,folds));
    dark=max(dark,spot(p,vec3(.15,-.26,-1.),.093,folds));
    dark=max(dark,spot(p,vec3(-1.,.31,-.44),.065,folds));
    float network=pow(max(.0,1.-abs(2.*lanes-1.)),8.);
    float fibrils=fbm(q*vec3(67.,185.,62.)+lanes*4.+drift*.4);
    float value=.30+granules*.28+.27*folds+.14*micro+.26*(whorl-.5)+.13*network;
    vec3 col=mix(vec3(.72,.134,.012),vec3(1.19,.97,.53),value);
    col+=vec3(.25,.31,.19)*(facula*.73+network*.12)*fibrils;
    if(uRed>.5){
      float belts=fbm(q*vec3(5.,10.,5.)+folds*.35);
      float cool=smoothstep(.54,.72,belts+fibrils*.062);
      dark=max(cool*.60,dark*.48);
      col=mix(vec3(.32,.019,.019),vec3(1.32,.31,.081),value*.78+fibrils*.28);
      float plume=smoothstep(.54,.83,whorl+folds*.23);
      col+=vec3(1.04,.44,.28)*plume*(facula+.32*network+.27)*(.4+fibrils);
      col+=vec3(1.,.72,.78)*pow(max(.0,facula*fibrils*1.26),3.);
      vec3 flare=p-normalize(vec3(.56,.38,1.));
      float pulse=pow(.5+.5*cos(uTime*.64),6.);
      col+=vec3(1.1,.92,.98)*(.21+pulse)*exp(-dot(flare,flare)*161.)*(.32+2.4*fibrils);
    }
    float umbra=smoothstep(.65,.97,dark);
    vec3 warmCore=vec3(.28,.093,.032)*(.63+.44*folds+.34*granules);
    col=mix(col*(1.-.82*dark), warmCore, umbra*(1.-uRed));
    col*=.36+.70*pow(mu,.55);
    col+=mix(vec3(.64,.26,.04),vec3(.65,.08,.015),uRed)*pow(1.-mu,5.)*(.57+fibrils);
    gl_FragColor=vec4(col,1.);
  }`;
}

const vertex = `
  varying vec3 pos,eye;
  void main(){
    pos=position;
    eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz-position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;

function prominences(random, red, uniforms) {
  const vertices = [],
    params = [];
  const center = new THREE.Vector3(),
    side = new THREE.Vector3(),
    across = new THREE.Vector3();
  const p = new THREE.Vector3();
  for (let i = 0; i < 27; i++) {
    const angle = random() * Math.PI * 2;
    const z = random() * 0.94 - 0.36;
    center.set(Math.cos(angle), Math.sin(angle), z).normalize();
    if (i === 0) center.set(red ? 0.91 : -0.91, 0.36, 0.22).normalize();
    if (i === 1) center.set(red ? -0.9 : 0.9, 0.29, 0.36).normalize();
    side
      .set(-center.y, center.x, 0)
      .normalize()
      .applyAxisAngle(center, (random() - 0.5) * 1.7);
    across.crossVectors(center, side);
    const extent = (i === 0 ? 0.34 : 0.038 + random() ** 2 * 0.235) * (red ? 1.23 : 1);
    const rise = extent * (i === 0 ? 1.84 : 0.64 + random() * 1.14);
    const phase = random() * 6.28;
    const strands = i < 2 ? 37 : 9;
    const steps = extent > 0.22 ? 300 : 126;
    for (let j = 0; j < strands; j++) {
      const breadth = extent * (0.58 + 0.51 * random());
      const height = rise * (0.66 + random() * 0.48);
      const bend = extent * (random() - 0.5);
      const seed = random();
      for (let k = 0; k < steps; k++) {
        const t = k / (steps - 1),
          theta = Math.PI * t;
        const arc = Math.sin(theta);
        const curl =
          (Math.sin(theta * 4 + phase + seed) * 0.071 +
            0.017 * Math.sin(theta * 11 + phase + seed * 4) +
            0.005 * Math.sin(theta * 34 + phase)) *
          extent;
        p.copy(center).multiplyScalar(2.405 + height * arc);
        p.addScaledVector(side, breadth * Math.cos(theta) + curl + arc * bend * 0.54);
        p.addScaledVector(across, bend * 0.63 + curl * 2 + arc * extent * 0.73);
        vertices.push(p.x, p.y, p.z);
        params.push(t, seed + phase, extent);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("flow", new THREE.Float32BufferAttribute(params, 3));
  const cloud = new THREE.Points(
    geometry,
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
      uniform float uHeight,uTime;
      attribute vec3 flow;
      varying float strength;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        float t=flow.x,phase=flow.y;
        float pulse=.5+.5*sin(t*14.-uTime*.89+phase*9.);
        strength=(.026+.116*pulse)*(.68-.36*smoothstep(.18,.29,flow.z))*(.32+fract(phase)*.81);
        strength*=.74+.26*sin(phase+uTime*.77);
        gl_PointSize=clamp((.012+flow.z*.093)*uHeight/max(.2,-mv.z),1.,37.);
        gl_Position=projectionMatrix*mv;
      }`,
      fragmentShader: `
      varying float strength;
      uniform float uRed;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float d=dot(p,p);
        vec3 fire=mix(vec3(1.,.42,.069),vec3(1.,.145,.07),uRed);
        vec3 core=mix(vec3(1.,.84,.38),vec3(1.,.54,.47),uRed);
        gl_FragColor=vec4(fire*exp(-d*19.)+core*exp(-d*135.),strength);
      }`,
    }),
  );
  cloud.renderOrder = 2;
  return cloud;
}

export function makeStar(red, random, glow) {
  const star = new THREE.Group();
  const uniforms = {
    uField: { value: turbulence() },
    uTime: { value: 0 },
    uHeight: { value: 800 },
    uRed: { value: red ? 1 : 0 },
  };
  const disk = new THREE.Mesh(
    sphere(2.45, 160, 112),
    new THREE.ShaderMaterial({ uniforms, vertexShader: vertex, fragmentShader: surface() }),
  );
  star.add(disk);
  const atmosphere = new THREE.Mesh(
    sphere(3.58, 96, 64),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: vertex,
      transparent: true,
      side: THREE.BackSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fragmentShader: `${noise}
      varying vec3 pos,eye;
      uniform float uTime,uRed;
      void main(){
        vec3 ray=normalize(eye);
        vec3 foot=pos-ray*dot(ray,pos);
        float h=max(length(foot)-2.45,0.);
        vec3 p=normalize(foot);
        float a=fbm(p*8.+uTime*.014);
        float b=fbm(p*135.+h*1.3+a*.67-uTime*.062);
        float fringe=exp(-h*26.)*(.33+.88*b)+exp(-h*6.)*(.22+.52*a);
        float rays=exp(-h*3.7)*pow(.24+a,4.)*(.18+b);
        vec3 fire=mix(vec3(1.,.49,.09),vec3(1.,.105,.035),uRed);
        gl_FragColor=vec4(fire,(.82*fringe+.45*rays)*(1.-smoothstep(.72,1.1,h)));
      }`,
    }),
  );
  star.add(
    atmosphere,
    prominences(random, red, uniforms),
    glow(red ? "#ee5438" : "#ffab34", 13, 0.49),
  );
  star.userData.spin = red ? 0.016 : 0.012;
  return star;
}
