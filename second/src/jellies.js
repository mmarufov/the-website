// The Choir. A bell, inner organs, four spiralling oral arms and a tapered
// fringe share the same travelling pressure wave. One instanced mesh per LOD.
import * as THREE from 'three'
import { randomizer } from './util.js'

function anatomy(level, animals) {
  const random = randomizer(817)
  const pos = [],
    organ = [],
    index = []
  const grid = (cols, rows, type, a = 0, b = 0, c = 0) => {
    const base = pos.length / 3
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j <= cols; j++) {
        pos.push(j / cols, i / rows, type)
        organ.push(a, b, c)
        if (!i || !j) continue
        const v = base + i * (cols + 1) + j
        index.push(v - cols - 2, v - 1, v - cols - 1, v - cols - 1, v - 1, v)
      }
    }
  }
  // Geometric detail falls with the angle subtended by an animal. Only the
  // nearer bells need individual capillaries and tightly folded arm edges.
  grid(1, 1, 5)
  const whiskers = [12, 23, 54][level]
  for (let i = 0; i < whiskers; i++) {
    const long = i % 3 === 0
    const a = (i + random(-0.16, 0.16)) / whiskers
    const len = long ? random(2.53, 4.83) : random(0.87, 2.65)
    grid(1, [12, 47, 101][level], 2, a, len, long ? 0.85 : random(0.24, 0.62))
  }
  for (let i = 0; i < 4; i++) {
    const a = i * 0.25 + 0.119
    grid([2, 9, 16][level], [19, 94, 215][level], 1, a, random(1.95, 2.66), random(0.8, 1.12))
  }
  if (level) for (let i = 0; i < 4; i++) grid([0, 14, 28][level], [0, 10, 22][level], 3, 0.25 * i, 0, 0)
  grid([24, 80, 224][level], [10, 21, 52][level], 0)
  const geometry = new THREE.InstancedBufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geometry.setAttribute('organ', new THREE.Float32BufferAttribute(organ, 3))
  geometry.setIndex(index)
  geometry.setAttribute(
    'place',
    new THREE.InstancedBufferAttribute(Float32Array.from(animals.flatMap((a) => a.slice(0, 4))), 4),
  )
  geometry.setAttribute(
    'style',
    new THREE.InstancedBufferAttribute(Float32Array.from(animals.flatMap((a) => a.slice(4, 8))), 4),
  )
  geometry.instanceCount = animals.length
  return geometry
}

const vertex = /*glsl*/ `
  attribute vec4 place,style;
  attribute vec3 organ;
  uniform float clock,ping,swell;
  uniform vec3 transmitter;
  varying vec3 param;
  varying vec3 sight;
  varying vec4 identity;
  varying vec4 tissue;
  const float TAU=6.283185307;
  mat2 spin(float a) {
    return mat2(cos(a),sin(a),-sin(a),cos(a));
  }
  float pump(float time) {
    float w=sin(time);
    return .14+.86*pow(.5+.5*w,2.32);
  }
  vec3 cap(float a, float v, float phase){
    float fold=sin(16.*a+.137*sin(a*5.+phase));
    float pinch=pow(.5+.5*fold,4.);
    float edge=v*v*v*v;
    float muscle=pump(phase-.72*v);
    float opening=v*1.77;
    float diameter=sin(opening)*(1.-.18*muscle*(.25+v*v));
    diameter*=1.+v*v*(.036*sin(8.*a+.3)+.014*cos(4.*a+phase*.3))-.054*pinch*edge;
    diameter+=.017*edge*sin(a*34.+phase);
    float y=.77*cos(opening)*(.88+.21*muscle)-.093*edge+.093*pinch*edge;
    y+=.019*edge*sin(35.*a+phase*1.26)+.036*v*v*sin(a*8.+.55*phase);
    return vec3(diameter*cos(a),y,diameter*sin(a));
  }
  void main(){
    float id=style.z;
    float seed=id*7.412;
    float t=clock*(.831+.11*sin(seed))+seed;
    float phase=1.944*t;
    float u=position.x,v=position.y,part=position.z;
    float x=2.*u-1.;
    float a=organ.x*TAU;
    float portrait=(1.-smoothstep(.62,.94,projectionMatrix[1][1]/projectionMatrix[0][0]))*step(2.,place.w);
    float size=place.w*(1.-.297*portrait);
    vec3 anchor=place.xyz+portrait*vec3(-.09,1.41,.0);
    float d=length((modelMatrix*vec4(anchor,1.)).xyz-transmitter);
    float age=ping-d*.054-.083*fract(seed);
    float response=age<0.?0.:smoothstep(0.,.2,age)*exp(-.95*age);
    float activeWave=ping>=0.?response:swell;
    float swim=pump(phase);
    vec3 centre=anchor+size*vec3(.19*sin(.67*t),.19*sin(.83*t)+.126*sin(phase-.91),.17*cos(.51*t));
    vec3 p;
    float reach=0.;
    float lag=0.;
    if(part==0.){
      p=cap(u*TAU,v,phase);
      lag=v;
    }
    if(part==1.) {
      float lengthwise=organ.y*v;
      float twist=a+.67*sin(1.7*t+5.1*v)+1.19*v;
      float radial=.104+.161*sin(2.78*v)+.11*v+.059*sin(v*7.+a-.97*t);
      float y=.123-lengthwise;
      vec2 axis=vec2(cos(twist),sin(twist));
      vec2 base=axis*radial;
      float wind=a*2.24+v*11.8+sin(v*8.-1.24*t)-1.28*t;
      float fold=v*92.2+1.39*sin(v*11.8+1.3*t-a)+x*.67-1.23*t;
      float ripple=sin(fold)+.33*sin(fold*1.74)+.13*cos(2.26*fold+.45*x);
      float taper=smoothstep(0.,.21,v+.155)*(1.-smoothstep(.58,1.04,v));
      float flare=(.151+.028*sin(4.7*v+.82*t)+.013*sin(24.*v))*taper*organ.z;
      float roll=x*(.89+.67*sin(v*24.+a+.58*t))+.39*ripple*x;
      vec2 edge=spin(wind+roll)*vec2(x*flare,ripple*x*x*.038*taper);
      base+=edge+spin(wind)*vec2(.025*ripple*x*x*taper,.029*x*x*taper);
      y+=taper*(.024*x*x*ripple+.041*x*sin(wind))+.046*sin(a+v*5.+1.82*t);
      p=vec3(base.x,y,base.y);
      reach=lengthwise;
      lag=.53+lengthwise*.69;
    }
    if(part==2.) {
      p=cap(a,1.,phase);
      float l=v*organ.y;
      float w=a*4.3+v*2.3;
      float radial=1.+.207*sin(l*2.6+.69*t+a)*smoothstep(0.,1.,l)-.161*l;
      p.xz*=radial;
      p.x+=v*(.37*sin(l*2.49-1.41*t+a)+.091*cos(l*4.+w-.9*t))+.029*sin(l*12.+a+t)*v;
      p.z+=v*(.53*cos(l*2.19-1.32*t+2.*a)+.078*sin(l*5.1+w));
      p.y-=l*(.92+.075*cos(l+.56*t+a));
      p.y+=v*.23*sin(l*2.27+a-1.2*t);
      reach=l;
      lag=1.+l*.62;
    }
    if(part==3.) {
      float theta=u*TAU;
      float dome=3.14159265*v;
      float gather=sin(6.*theta+.67*t+v*4.23)+.57*sin(theta*12.7-7.*v+1.23*t);
      float width=sin(dome)*(.147+.032*sin(phase)+.027*gather);
      vec2 ovum=spin(a+.13*sin(t))*vec2(.13+.13*sin(dome)+width*cos(theta),width*.68*sin(theta));
      p=vec3(ovum.x,.237+.245*cos(dome)+.035*gather*sin(dome),ovum.y);
      lag=.5*v;
    }
    if(part==5.)p=vec3(0.);
    float curl=.11*reach*reach;
    p.x+=.135*reach*sin(.91*t-1.93*reach)+curl*.31+.073*reach*sin(.613*t-.662*reach);
    p.z+=.21*reach*sin(1.11*t-1.415*reach);
    p.y+=.12*min(reach,1.3)*cos(phase-1.61*reach);
    p.yz=spin(style.x+.137*sin(.45*t+.143*reach))*p.yz;
    p.xy=spin(style.y-.43*portrait+.154*cos(.53*t-.117*reach))*p.xy;
    vec4 mv=modelViewMatrix*vec4(centre+size*p,1.);
    if(part==2.) {
      // Camera-facing thread. Compensation keeps a fine filament visible
      // when its true projected width is much smaller than one pixel.
      float thick=size*mix(.003,.0093,organ.z)*(1.-.74*v);
      float projected=max(thick,-mv.z*.000656);
      mv.x+=projected*x;
      tissue.w=clamp(thick/projected,.26,1.)*organ.z;
    } else {
      tissue.w=1.;
    }
    if(part==5.)mv.xy+=(position.xy-.5)*size*4.8;
    param=position;
    sight=mv.xyz;
    identity=vec4(style.w,activeWave,lag,t);
    float front=age*2.64-lag;
    tissue.x=age<0.?0.:exp(-7.5*abs(front))*(1.-smoothstep(1.,2.9,age));
    tissue.y=swim;
    tissue.z=organ.x;
    gl_Position=projectionMatrix*mv;
  }
`

const fragment = /*glsl*/ `
  varying vec3 param;
  varying vec3 sight;
  varying vec4 identity;
  varying vec4 tissue;
  const float TAU=6.283185307;
  float rand(vec2 p){
    vec3 v=fract(p.xyx*vec3(.13721,.18654,.12779));
    v+=dot(v,v.yxz+19.19);
    return fract((v.x+v.y)*v.z);
  }
  float line(float x,float width){
    return 1.-smoothstep(0.,width,abs(x));
  }
  float freckles(vec2 p){
    vec2 h=floor(p);
    vec2 q=fract(p)-.5;
    vec2 jitter=vec2(rand(h+.662),rand(h+.442))-.5;
    q+=.49*jitter;
    float r=rand(h);
    float d=length(q*vec2(.87,1.));
    float e=min(.19,length(fwidth(p))*.37);
    return (1.-smoothstep(.14*r,.2*r+.035+e,d))*(.29+.71*r);
  }
  void main(){
    float u=param.x, v=param.y;
    float kind=floor(param.z+.5);
    float tint=identity.x, reply=identity.y, lag=identity.z, t=identity.w;
    float flash=tissue.x;
    float swim=tissue.y;
    float pulse=.5+.5*cos(1.944*t-lag*2.);
    float range=exp(-.074*max(0.,-sight.z-13.8));
    vec3 rim=mix(vec3(1.,.347,.203),vec3(.16,.66,1.),tint);
    vec3 silk=mix(vec3(.832,.055,.28),vec3(.477,.21,.935),tint);
    vec3 fire=mix(vec3(1.,.661,.438),vec3(.41,.92,1.),tint);
    vec3 cold=vec3(.135,.641,1.);
    vec3 n=normalize(cross(dFdx(sight),dFdy(sight)));
    vec3 view=normalize(-sight);
    float edge=1.-abs(dot(n,view));
    float relief=pow(max(0.,edge),2.33);
    vec3 rgb=vec3(0.);
    float a=0.;
    if(kind==0.) {
      float angle=u*TAU;
      float phi=angle+.041*sin(v*6.4+.67*t)+.011*cos(v*14.-t);
      float ridges=pow(.5+.5*cos(16.*phi+v*2.036+.26),16.);
      float lace=sin(angle*16.+v*5.21)+.25*sin(36.*phi+v*18.);
      float thread=pow(max(0.,.5+.5*cos(32.*phi+.31*sin(v*27.+t))),38.);
      float capillary=pow(max(0.,.5+.5*cos(96.*angle+sin(v*13.-t)*1.84)),12.);
      float dots=freckles(vec2(u*86.+.71*sin(7.*v),v*19.))+.35*freckles(vec2(u*113.-.45*cos(19.*v),v*27.42));
      float blush=.3+.25*lace+.35*sin(6.39*v-t+sin(8.*phi));
      float lappet=line(1.-v,.037)+.4*line(.94-v,.014);
      float ring=pow(.5+.5*sin(angle*32.-t),3.);
      float interior=pow(max(0.,1.-v),.53);
      float intensity=.5+.5*sin(3.8*v-1.944*t+.27*lace);
      float spec=pow(abs(dot(n,normalize(vec3(.4,.68,.58)))),21.);
      float blue=pow(max(0.,.5+.5*cos(angle*8.+8.*v+.6*t)),2.);
      vec3 luminous=mix(rim,cold,.42*blue);
      vec3 bruise=mix(silk*.42,rim,.33+.37*blush);
      rgb=mix(bruise,luminous,relief*.73);
      rgb+=silk*(.24*intensity+.29*interior);
      rgb+=fire*(dots*(.67+.57*swim)+ridges*(.23+.33*intensity)+thread*.31+capillary*.099);
      rgb+=luminous*relief*.52+fire*(.32+.81*ring)*lappet;
      rgb+=vec3(.91,.94,1.)*spec*.61;
      rgb=mix(rgb,vec3(.13,.78,1.26)*(.61+1.05*dots+relief*.87),reply*.77);
      rgb+=vec3(.36,.81,.96)*flash;
      rgb+=cold*(.24*edge+.075*intensity)*blue;
      rgb+=fire*.28*thread*intensity;
      rgb*=.977;
      a=.235+.43*relief+.22*blush+.37*dots+.12*ridges+.47*lappet+.17*thread+.094*reply;
    }
    if(kind==1.) {
      float hem=abs(2.*u-1.);
      float stitch=pow(hem,4.);
      float stripe=pow(.5+.5*cos(v*194.+1.88*sin(u*13.19)+3.*t),4.);
      float veins=.5+.5*cos(36.*u+v*9.+.74*sin(t+27.*v));
      float foam=freckles(vec2(u*8.+1.21*sin(v*13.),v*72.));
      float illumination=.5+.5*dot(n,normalize(vec3(.21,.72,.47)));
      rgb=mix(silk*.39,rim,.125+.37*illumination+.17*relief);
      rgb+=fire*(.31*relief+.59*foam+.087*veins+.59*stripe*stitch+.083);
      rgb+=mix(cold,fire,pulse)*(.47*stitch+.33*flash+.23*reply+.164*line(.5-u,.046));
      rgb*=1.-.36*v;
      a=(.195+.23*relief+.29*stitch+.21*foam+.116*veins+.26*line(.5-u,.047))*(1.-smoothstep(.79,1.,v));
    }
    if(kind==2.) {
      float core=1.-smoothstep(.08,1.,abs(2.*u-1.));
      float bead=pow(max(0.,.5+.5*sin(v*115.+3.*t+tissue.z*47.)),9.);
      float heat=pow(pulse,5.)+.35*swim;
      rgb=mix(silk,fire,.35+.41*bead+.23*heat);
      rgb+=cold*(.18+.43*heat+.76*reply+flash*1.33);
      a=tissue.w*(.29+.39*core+.16*bead+.48*flash)*(1.-smoothstep(.47,1.,v));
    }
    if(kind==3.) {
      float band=.5+.5*sin(16.*u*TAU+.36*sin(v*8.+t));
      rgb=mix(silk*.61,rim,.41)+fire*(relief*.43+band*.15+.27*pulse);
      rgb=mix(rgb,cold*(.46+.37*band),.73*reply)+cold*flash;
      a=(.41-.26*relief+.09*swim)*(.64+.36*band);
    }
    if(kind==5.) {
      float dist=length(vec2((u-.5)*4.,(v-.5)*5.));
      rgb=mix(silk,rim,.32)+cold*reply;
      a=exp(-dist*dist*1.25)*(.14+.17*swim+.14*reply);
    }
    float near=smoothstep(.76,3.7,-sight.z);
    gl_FragColor=vec4(rgb,clamp(a*near*range,0.,1.));
  }
`

export function makeJellies() {
  const group = new THREE.Group()
  const uniforms = {
    clock: { value: 0 },
    ping: { value: -1 },
    swell: { value: 0 },
    transmitter: { value: new THREE.Vector3() },
  }
  const material = new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  })
  material.forceSinglePass = true
  const add = (level, specs) => {
    const mesh = new THREE.Mesh(anatomy(level, specs), material)
    mesh.frustumCulled = false
    mesh.renderOrder = level
    group.add(mesh)
  }
  const rand = randomizer(422)
  const choir = []
  // Keep a clear corridor around the submersible on the arrival shot.
  const occupied = [
    [-5.03, 1.72, 3.77],
    [-8.55, 2.3, 1.19],
    [-0.13, 2.9, 1.72],
    [-8.25, -4.6, 1.96],
    [5.84, -4.72, 1.89],
    [0.19, -0.97, 2.54],
  ]
  for (let i = 0; i < 148 && choir.length < 34; i++) {
    const x = rand(-11, 11),
      y = rand(-7.2, 7.48)
    if (x > 3.46 && y > -3.81 && y < 4.3 && x < 9) continue
    const z = rand(-38, -10.5),
      scale = (14 - z) / 14,
      r = rand(0.43, 1.15)
    if (occupied.some(([px, py, size]) => Math.hypot(x - px, y - py) < size + (0.73 * r) / scale)) continue
    occupied.push([x, y, 0.68 + r / scale])
    choir.push([
      x * scale,
      y * scale - 0.14 * z,
      z,
      r,
      rand(-0.67, 0.61),
      rand(-0.56, 0.8),
      i + 5,
      rand(0.03, 0.98),
    ])
  }
  choir.sort((a, b) => a[2] - b[2])
  add(0, choir)
  add(1, [
    [-15.25, 6.33, -9.47, 1.31, 0.27, -0.41, 4, 0.79],
    [-0.31, 5.68, -7.64, 1.64, -0.24, -0.34, 2, 0.42],
    [7.71, -5.84, -4.81, 1.86, 0.41, -0.17, 1.5, 0.73],
    [-8.25, -4.57, 0.03, 1.48, -0.32, -0.33, 1, 0.72],
  ])
  add(2, [[-4.74, 1.66, 0.95, 2.63, 0.34, 0.277, 0.135, 0.132]])
  return {
    group,
    update(t, power = 0, age = -1, source) {
      if (source) uniforms.transmitter.value.copy(source)
      uniforms.clock.value = t
      uniforms.ping.value = age
      uniforms.swell.value = power
    },
    dispose() {
      for (const mesh of group.children) mesh.geometry.dispose()
      material.dispose()
    },
  }
}
