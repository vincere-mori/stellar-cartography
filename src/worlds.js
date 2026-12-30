import * as THREE from "three";

const colors = {
  moon: [0, 0, 0],
  mars: [0.86, 0.42, 0.23],
  jupiter: [0.9, 0.72, 0.51],
  neptune: [0.34, 0.71, 1],
};

const vertexShader = `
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
  uniform vec3 haze;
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
    vec3 sun=normalize(vec3(-.62,.32,.84));
    vec2 uv=vTex+vec2(.25,0.);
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
    float zoom = smoothstep(.3, .92, 1.-length(cameraPosition-vPoint)*.25);
    vec3 surface=n;
    if(zoom>0.){
    #if defined(JUPITER) || defined(NEPTUNE)
      vec2 p = (uv-vec2(.53333,.37778))*vec2(39.,28.5);
      float radius=length(p);
      float core=1.-smoothstep(.76,1.46,radius);
      float a = 7.*radius+.12*uTime+.46*curls(p*4.);
      vec2 rolled = mat2(cos(a),sin(a),-sin(a),cos(a))*p;
      float threads=curls(rolled*19.+curls(rolled*8.)*1.8);
      vec2 q=p*vec2(10.,37.);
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
      vec2 q=uv*vec2(13400.,6700.);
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
    #ifdef MOON
      float k=pow(diffuse,.59)*smoothstep(-.065,.04,light);
      vec3 color=base*(.033+k*.99);
    #else
      vec3 color=base*(.03+1.08*pow(diffuse,.58));
      float edge=pow(1.-ndv,3.4)*smoothstep(-.34,.48,light);
      color=mix(color,haze,edge*.26)+haze*edge*.15;
    #endif
    gl_FragColor=vec4(color,1.);
  }`;

// карты загружаются только при выборе объекта
async function surfaceMap(name) {
  const url = new URL("../assets/" + name + ".webp", import.meta.url);
  const map = await new THREE.TextureLoader().loadAsync(url.href);
  map.wrapS = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

export function makeWorld(name) {
  const group = new THREE.Group();
  const scale = name === "jupiter" ? 0.935 : name === "neptune" ? 0.983 : 1;
  const uniforms = {
    uTime: { value: 0 },
    albedo: { value: null },
    slope: { value: null },
    loaded: { value: false },
    haze: { value: new THREE.Vector3(...colors[name]) },
  };
  const material = new THREE.ShaderMaterial({
    defines: { [name.toUpperCase()]: 1 },
    uniforms,
    vertexShader,
    fragmentShader,
  });
  const geometry = new THREE.SphereGeometry(2.45, 160, 96);
  const globe = new THREE.Mesh(geometry, material);
  globe.scale.y = scale;
  group.rotation.x = -0.28;
  group.rotation.z = { moon: 0.09, mars: -0.26, jupiter: -0.056, neptune: -0.39 }[name];
  group.add(globe);
  group.userData.ready = Promise.all([
    surfaceMap(name + "-map"),
    name === "moon" ? surfaceMap("moon-normal") : null,
  ]).then(([color, slope]) => {
    uniforms.albedo.value = color;
    uniforms.slope.value = slope;
    uniforms.loaded.value = true;
  });
  return group;
}
