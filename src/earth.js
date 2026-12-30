import { sphere } from "./spheres.js";
import * as THREE from "three";
import { turbulence } from "./nebula.js";
import { surfaceMap, vertexShader } from "./worlds.js";

const optics = `
  varying vec3 vPoint, vLocal;
  varying vec2 vTex;
  uniform mat4 modelMatrix;
  uniform float uTime, uPhase, uAngle;
  uniform sampler2D weather;
  uniform highp sampler3D field;
  const float tau=6.2831853;
  vec3 lightDirection(){
    return normalize(vec3(sin(uAngle),.09,cos(uAngle)));
  }
  vec2 coordinates(){
    return vTex+vec2(.25+20./360.-uPhase/tau,0.);
  }
  vec2 wind(vec2 uv, vec3 n){
    float t=uTime;
    float belts=sin(n.y*8.2)*.64+.32*sin(n.y*16.);
    uv.x-=(.00063+.00024*belts)*t;
    uv.y+=.0014*sin(n.y*21.+.086*t+n.x);
    return uv;
  }
  float cover(vec2 uv){
    return smoothstep(.045,.99,texture2D(weather,uv).r);
  }
`;

const ground = `${optics}
  uniform sampler2D dayMap, lights;
  void main(){
    vec3 n=normalize(vLocal);
    vec3 sun=lightDirection();
    vec3 eye=normalize(cameraPosition-vPoint);
    vec3 view=eye*mat3(modelMatrix);
    vec2 uv=coordinates();
    vec3 land=texture2D(dayMap,uv).rgb;
    float incidence=dot(n,sun);
    float noon=max(0.,incidence);
    float day=smoothstep(-.083,.16,incidence);
    float water=smoothstep(.018,.11,land.b-max(land.r,land.g)*.93);
    vec3 ocean=vec3(.016,.091,.184)+land*vec3(.25,.52,.55);
    vec3 albedo=mix(land*vec3(1.02,1.08,1.03),ocean,water);
    vec3 diffuse=albedo*(.19+.97*pow(noon,.55));
    vec3 halfDir=normalize(view+sun);
    float glint=max(0.,dot(n,halfDir));
    float glitter=.79+.36*texture(field,n*10.+uTime*.008).r;
    diffuse+=vec3(1.,.88,.63)*water*glitter*(.44*pow(glint,190.)+.108*pow(glint,29.));
    vec2 flow=wind(uv,n);
    vec3 east=normalize(vec3(n.z,0.,-n.x));
    vec3 north=cross(n,east);
    vec2 offset=vec2(dot(east,sun),dot(north,sun)*2.);
    float shadow=cover(flow+offset*.00116/max(.26,noon));
    diffuse*=1.-shadow*.41;
    diffuse*=mix(vec3(1.12,.61,.38),vec3(1.),smoothstep(-.01,.31,incidence));
    vec3 night=vec3(.002,.005,.017)+albedo*vec3(.041,.055,.085);
    float signal=texture2D(lights,uv).r;
    float glow=textureLod(lights,uv,2.25).r;
    vec3 lamps=mix(vec3(1.,.49,.16),vec3(1.,.91,.69),signal*signal);
    float darkness=1.-smoothstep(-.23,.018,incidence);
    night+=darkness*(lamps*pow(signal,1.28)*.98+vec3(.3,.155,.057)*glow);
    gl_FragColor=vec4(mix(night,diffuse,day),1.);
  }`;

const clouds = `${optics}
  uniform sampler2D lights;
  void main(){
    vec3 n=normalize(vLocal);
    vec2 uv=wind(coordinates(),n);
    float moisture=texture2D(weather,uv).r;
    if(moisture < .035) discard;
    vec3 p=n*2.8+vec3(.0017*uTime,.0004*uTime,0.);
    vec3 billows=texture(field,p).xyz-.5;
    vec3 wisps=texture(field,p*4.1+.035*billows).xyz-.5;
    float detail=billows.x*.28+wisps.y*.16+texture(field,p*13.3+.11*wisps).r*.092-.046;
    float density=smoothstep(.025,.94,moisture+detail*min(1.,moisture*3.));
    vec3 sun=lightDirection();
    float incidence=dot(sun,n);
    float light=smoothstep(-.105,.22,incidence);
    vec3 east=normalize(vec3(n.z,0.,-n.x));
    vec2 towards=vec2(dot(sun,east),2.*dot(sun,cross(n,east)));
    float ridge=texture2D(weather,uv+towards*.00088).r;
    float relief=moisture-ridge;
    float shadow=max(0.,ridge-moisture)*smoothstep(-.05,.18,incidence);
    float rim=pow(1.-clamp(dot(normalize(cameraPosition-vPoint),mat3(modelMatrix)*n),0.,1.),4.);
    vec3 pearl=mix(vec3(.019,.028,.053),vec3(.98,.984,1.),
      light*(.57+.44*sqrt(max(0.,incidence))));
    pearl*=.95+.28*relief+.17*detail-.32*shadow;
    pearl+=vec3(.37,.185,.072)*textureLod(lights,coordinates(),2.8).r*(1.-light);
    pearl+=vec3(.47,.16,.048)*exp(-abs(incidence+.002)*13.);
    gl_FragColor=vec4(pearl,min(.98,density*(.93+.13*rim)));
  }`;

// интегрируем только видимый отрезок луча от верхней границы атмосферы до поверхности
const air = `${optics}
  void main(){
    vec3 ray=normalize(vPoint-cameraPosition);
    vec3 start=vPoint/2.45;
    vec3 sun=mat3(modelMatrix)*lightDirection();
    float b=-dot(ray,start);
    float h2=dot(start,start)-b*b;
    float lengthAir=h2<1. ? b-sqrt(max(0.,1.-h2)) : 2.*b;
    float stepSize=lengthAir/7.;
    vec3 q=start+ray*(stepSize*.5);
    vec3 scattered=vec3(0.);
    float transmission=1.;
    float forward=pow(max(0.,dot(ray,sun)),11.);
    for(int i=0;i<7;i++){
      float h=max(0.,length(q)-1.);
      float mu=dot(normalize(q),sun);
      float horizon=mu+sqrt(2.*h)*.82;
      float density=exp(-h*164.)*stepSize;
      float blue=smoothstep(-.075,.21,horizon);
      float dusk=exp(-abs(horizon+.018)*20.);
      vec3 color=vec3(.165,.53,1.)*(blue+.023)+vec3(1.,.32,.064)*dusk;
      color+=vec3(.72,.81,1.)*forward*blue;
      scattered+=transmission*density*color*13.;
      transmission*=exp(-density*8.);
      q+=ray*stepSize;
    }
    gl_FragColor=vec4(scattered,1.);
  }`;

export function makeEarth() {
  const group = new THREE.Group();
  group.rotation.set(0.1, 0, -0.13);
  const uniforms = {
    uTime: { value: 0 },
    uPhase: { value: 0 },
    uAngle: { value: -1.34 },
    dayMap: { value: null },
    lights: { value: null },
    weather: { value: null },
    field: { value: turbulence() },
  };
  function shell(radius, fragmentShader, options) {
    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      ...options,
    });
    const mesh = new THREE.Mesh(sphere(radius, 192, 112), material);
    mesh.renderOrder = group.children.length;
    group.add(mesh);
  }
  shell(2.45, ground);
  shell(2.463, clouds, { transparent: true, depthWrite: false });
  shell(2.54, air, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  group.userData.loadMaps = (spare) =>
    Promise.all(
      ["earth-map", "earth-lights", "earth-clouds"].map((name) => surfaceMap(name, "", spare)),
    ).then(([day, lights, weather]) => {
      uniforms.dayMap.value = day;
      uniforms.lights.value = lights;
      uniforms.weather.value = weather;
    });
  group.userData.spinRate = 0.026;
  return group;
}
