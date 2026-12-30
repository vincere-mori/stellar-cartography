import * as THREE from "three";

// один отсчёт даёт три независимых значения шума
let fieldTexture;
export function turbulence() {
  if (fieldTexture) return fieldTexture;
  const n = 64;
  const data = new Uint8Array(n ** 3 * 4);
  let seed = 5284;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    data[i] = seed >>> 24;
  }
  const texture = new THREE.Data3DTexture(data, n, n, n);
  texture.userData.shared = true;
  texture.format = THREE.RGBAFormat;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  fieldTexture = texture;
  return texture;
}

const medium = `
  precision highp sampler3D;
  uniform sampler3D uField;
  uniform float uTime;
  varying vec3 vWorld;
  vec3 field(vec3 p) { return textureLod(uField,p/64.,0.).rgb - .5; }

  float bell(float x) {return exp(-x*x);}
  float fog(float r) {return 1.-smoothstep(.05,1.,r);}
  vec4 sampleGas(vec3 p) {
    // смещение слоёв газа на разных масштабах
    #if defined(PLEIADES)
      p.xy+=vec2(.14,.06)*sin(uTime*.18+p.z*.68);
    #elif defined(EAGLE)
      p.x+=.108*sin(.23*uTime+.8*p.y+.19*p.z);
    #elif defined(CRAB)
      p*=1.+.019*sin(uTime*.42);
    #else
      p.y+=.14*cos(uTime*.185+p.x*.76);
    #endif
    float fade=1.-smoothstep(7.4,8.94,max(abs(p.x),max(abs(p.y),abs(p.z))));
    if(fade<=0.)return vec4(0.);
    #if defined(PLEIADES)
      // шум смещает каждую координату не более чем на 0.161
      vec3 q=p/vec3(7.46,5.96,4.85);
      if(dot(q,q)>1.64)return vec4(0.);
    #elif defined(CRAB)
      vec3 q=(p+vec3(.35*p.y,0.,0.))/vec3(5.05,5.76,3.9);
      // за 2.5 радиусами вклад ядра меньше одной миллиардной
      if(dot(q,q)>6.25)return vec4(0.);
    #endif
    vec3 a=field(p*.41+vec3(.008,-.005,.004)*uTime);
    vec3 b=field(p*1.21+2.4*a);
    vec3 w=p+1.54*a+.55*b;
    vec3 k=field(w*2.6);
    vec3 f=field(w*6.1+.64*k);
    vec3 g=field(w*14.7+f)+.55*field(w*35.1+2.*k);
    vec3 n=a+.63*b+.44*k+.31*f+.185*g;
    float grain=max(0.,1.+n.g*2.4);
    float gas=0.,dust=0.;
    vec3 light=vec3(0.);
    #if defined(ORION)
      vec3 q=p-vec3(-.55,.43,.8);
      float radius=length((p+2.48*n+vec3(.35*p.y,0.,.13*p.x))/vec3(8.35,6.2,4.85));
      float zone=fog(radius);
      float hot=exp(-dot(q,q)*.27);
      float wisps=bell((p.z-2.86+1.29*a.z+.36*b.g)*1.91);
      if(zone<=0.){
        vec3 glow=vec3(.58,.91,1.2)*hot*(.45+grain)*.45;
        glow+=vec3(.67,.88,.93)*wisps*hot*grain*.37;
        return vec4(glow*fade,0.);
      }
      float cavity=length((q+.62*n)/vec3(4.05,2.34,2.65));
      float edge=cavity-.91+.16*n.r;
      float back=bell((q.z+1.5+.46*p.y+n.r)*.66);
      float wall=bell(edge*5.)+.6*bell((edge-.34)*11.);
      gas=zone*(.05+wall*1.2+back)*(.08+grain*grain*.56);
      vec3 rose=mix(vec3(.56,.055,.155),vec3(1.5,.49,.32),.5+.45*n.b);
      vec3 blue=mix(vec3(.055,.39,.61),vec3(.49,.94,1.12),back);
      light=gas*mix(rose,blue,1.-smoothstep(.41,1.16,cavity+.35*n.r));
      light+=vec3(.58,.91,1.2)*hot*(.45+grain)*.45;
      light+=vec3(1.,.44,.24)*zone*wall*grain*.46;
      float lane=p.y-.44*p.x-1.15+1.52*n.x;
      float plume=bell(lane*1.15)*bell((p.z-2.35+.7*n.z)*.8)*smoothstep(-3.,1.4,p.x);
      vec3 ribs=field(vec3(p.xy*vec2(3.7,13.)+3.*w.xy+.63*f.xy,p.z*.3));
      float ridge=n.b+.35*ribs.g+.55*a.x;
      float dense=smoothstep(.06,.44,ridge)*wisps;
      dust=zone*(8.*plume+2.3*smoothstep(.04,.54,n.z)*smoothstep(.3,1.3,cavity)+5.2*dense);
      light+=vec3(.87,.34,.22)*wisps*zone*bell((ridge-.075)*17.)*(grain+.4);
      light+=vec3(.67,.88,.93)*wisps*hot*grain*.37;
      gas*=.74;
    #elif defined(EAGLE)
      float r=length((p+n*1.32)/vec3(8.5,8.,6.4));
      float veil=fog(r)*(.15+.55*grain);
      float skirt=(p.y+3.8-.33*p.x)+1.71*n.y+.98*n.x;
      float front=max(skirt,length(p.xz-vec2(.8,.6))-5.23+2.*n.r);
      float cap=-p.y-5.75+.8*n.z;
      float spur=length((p-vec3(-2.81,3.45,1.55))/vec3(.37,1.34,.58));
      front=min(front,max(spur*.6-.51+.85*n.y,cap));
      float warp=1.12*n.x+.45*n.y+.13*g.r;
      // все три столпа ограничены по глубине и обрезаны снизу
      float bound=max(abs(p.z-1.13)-.76-2.83+warp,cap);
      if(bound<min(front,3.)){
        float nearest=20.;
        for(int j=0;j<3;j++){
          float i=float(j);
          float h=j==0?4.79:j==1?2.36:1.43;
          float y=clamp((p.y+5.)/(5.+h),0.,1.);
          float axis=(i-1.)*3.37+1.31-1.96*y+.35*sin(y*8.+i*4.);
          axis+=j==0?.72*bell((y-.91)*9.) : -.21*sin(1.5*p.y)+.43*bell((y-.91)*8.);
          vec2 crossP=vec2(p.x-axis,p.z-1.13+sin(i*5.+y*3.)*.76);
          float width=mix(1.93,.25,y)+.48*bell((y-.91)*16.)-.12*i;
          width+=.29*sin(y*13.+i*9.)+.13*sin(p.y*4.4+i);
          float tip=max(0.,p.y-h);
          nearest=min(nearest,length(vec3(crossP,tip*1.34))-width);
        }
        front=min(front,max(nearest+warp,cap));
      }
      float glow=bell((front-.09)*7.1);
      float tips=smoothstep(-4.,4.,p.y);
      float cloud=veil*bell((p.z+2.4)*.44);
      vec3 tint=mix(vec3(.038,.34,.44),vec3(.06,.49,.72),tips);
      light=tint*cloud*(1.+grain*.95)+vec3(1.52,.8,.315)*glow*(.13+tips)*(.22+grain)*(.71+b.g);
      light+=vec3(.74,.207,.062)*bell(front*1.7)*(.22+grain)*.33;
      dust=5.*(1.-smoothstep(-.38,.14,front))*(.6+grain*.35);
      light+=vec3(.14,.068,.05)*dust*(.15+grain*.63);
      gas=cloud*.84+glow;
    #elif defined(CRAB)
      float r=length(q);
      float shell=bell((r-.83+.138*n.x)*6.8);
      float net=bell((n.y+.09)*21.)+.43*bell((n.z-.21)*34.);
      float fiber=shell*net*(.12+grain*.37);
      float core=exp(-r*r*3.7);
      vec3 torus=vec3(p.x,p.y*.54-p.z*.84,p.y*.84+p.z*.54);
      float wave=length(torus.xy)+.23*n.r;
      float winds=bell(torus.z*2.4)*bell((wave-1.2)*1.29)*(.56+.44*cos(14.*wave-uTime*.51));
      light=vec3(.064,.345,.54)*core*(.23+grain*.32)+vec3(.27,.55,.82)*winds;
      light+=vec3(1.12,.28,.06)*fiber+vec3(.14,.29,.32)*shell*grain*.22;
      gas=core*.19+fiber*.62+shell*.08;
      dust=(core+shell*1.25)*smoothstep(.16,.55,n.z)*1.4;
    #else
      float clouds=fog(length(q+.12*n));
      if(clouds<=0.)return vec4(0.);
      vec3 r=p+.27*a+.097*b+.041*k;
      float bend=r.x*.41+r.y+.36*sin(.6*r.x);
      vec3 fil=field(vec3(.48*r.x,6.*bend,.89*r.z));
      float streak=field(vec3(1.35*r.x,18.*bend+fil.y,1.76*r.z)).r;
      float silk=pow(max(.0,.49+fil.x+.46*streak+.42*n.g),2.4);
      float layer=bell((r.z-.49+.18*r.x+.07*r.y)*2.85);
      float veil=bell((r.z-.34*r.y+1.26)*1.74);
      vec3 d=p-vec3(2.,-2.5,0.);
      float young=1./(.45+dot(d,d));
      d=p-vec3(-3.,1.2,1.);
      young+=.94/(.39+dot(d,d));
      d=p-vec3(-.5,-.2,1.3);
      young+=.84/(.68+dot(d,d));
      float knot=bell((p.y+1.79+.43*r.x+.23*b.z)*1.43);
      float threads=silk*(layer*1.8+veil+.025)*(1.05+.31*n.x);
      float crosswind=field(vec3(r.x*9.+r.y*4.6,r.y*.93,r.z*2.)).x;
      gas=clouds*(.16*grain+threads+veil*knot*(.51+crosswind)*1.45);
      light=mix(vec3(.075,.29,.97),vec3(.48,.87,1.38),min(.87,young*.51))*gas*(.43+2.25*young);
      dust=gas*.24+clouds*smoothstep(.07,.57,n.r)*layer*2.45;
    #endif
    return max(vec4(light,gas+dust),0.)*fade;
  }`;

export function makeCloud(type) {
  return new THREE.Mesh(
    new THREE.BoxGeometry(18, 18, 18),
    new THREE.ShaderMaterial({
      defines: { [type.toUpperCase()]: 1 },
      side: THREE.BackSide,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: { uField: { value: turbulence() }, uTime: { value: 0 }, uSteps: { value: 96 } },
      vertexShader: `
        varying vec3 vWorld;
        void main(){
          vWorld=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
        }`,
      fragmentShader: `${medium}
        uniform int uSteps;
        void main(){
          vec3 dir=normalize(vWorld-cameraPosition);
          vec3 a=(-vec3(9.)-cameraPosition)/dir,b=(vec3(9.)-cameraPosition)/dir;
          vec3 lo=min(a,b),hi=max(a,b);
          float begin=max(0.,max(lo.x,max(lo.y,lo.z)));
          float end=min(hi.x,min(hi.y,hi.z));
          if(end<=begin)discard;
          float stride=(end-begin)/float(uSteps);
          float offset=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
          vec3 p=cameraPosition+dir*(begin+stride*offset);
          float trans=1.;
          vec3 sum=vec3(0.);
          for(int i=0;i<128;i++) {
            if(i>=uSteps || trans<.007) break;
            vec4 gas=sampleGas(p);
            float attenuation=exp(-gas.a*stride);
            sum+=trans*gas.rgb*stride*(.5+.5*attenuation);
            trans*=attenuation;
            p+=dir*stride;
          }
          sum=pow(1.-exp(-sum*1.02),vec3(.83));
          float opacity=max(1.-trans,max(sum.r,max(sum.g,sum.b)));
          if(opacity<.003) discard;
          gl_FragColor=vec4(sum/opacity,opacity);
        }`,
    }),
  );
}
