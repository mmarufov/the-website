// Screen-space light transport. The refracting ceiling, suspended shafts and
// high-frequency surface glints share the same advected noise coordinates.
import * as T from 'three'
import { quadV, at, uniforms, clamp } from './util.js'
const shared = `
varying vec2 vUv;
uniform float time, dive, aspect, light, day, glow, rose;
uniform sampler2D field;
uniform vec2 sun;
vec4 n(vec2 p){return texture2D(field,p);}
vec2 warp(vec2 p){
 vec2 a=n(p*.53+vec2(time*.005,-time*.011)).rg-.5;
 vec2 b=n(p*1.37+vec2(-time*.014,time*.006)).gb-.5;
 return a+.35*b;
}
float bands(vec2 pos) {
 vec4 a=n(pos*vec2(.82,.13)+vec2(time*.004,0.));
 vec4 b=n(pos*vec2(.29,.21)+vec2(-time*.004,.01));
 return pow(clamp(.025+.25*a.b+.31*a.g+.32*a.r+.33*b.g+.29*b.r,0.,1.3),3.);
}
`
const background =
  shared +
  `
void main(){
 vec2 uv=vUv;
 float t=time;
 vec2 delta=uv-sun; delta.x*=aspect;
 float l=length(delta);
 float radius=length(delta*vec2(.74,1.53));
 float glow1=exp(-radius*1.88);
 float glow2=exp(-l*5.);
 vec2 base=vec2(uv.x*aspect,uv.y);
 vec2 sh=base*.28+vec2(dive*.07,time*.002);
 float dust=n(sh).r*.65+n(sh*.35-.025*time).g*.35;
 vec3 sky=mix(vec3(.005,.06,.12),vec3(.015,.345,.45),day);
 sky=mix(sky,vec3(.06,.37,.285),rose);
 vec3 ink=mix(vec3(.003,.009,.024),vec3(.004,.048,.104),day);
 ink+=glow*vec3(.026,.008,.063);
 vec3 fog=mix(ink,sky,clamp((uv.y*.86+glow1*.7+.15*dust)*(.4+day*.42),0.,1.));
 vec3 beam=mix(vec3(.23,.87,1.),vec3(1.,.83,.51),rose);
 beam=mix(beam,vec3(.31,.33,1.),glow);
 fog+=beam*(glow1*.52+glow2*.54)*light*(.78+dust*.35);
 // A water plane with perspective compression, wavelets, caustic folds and a hot solar disc.
 float h=uv.y-.484+.03*sin(dive*4.);
 if(h>0. && day>.001){
 vec2 p=vec2(delta.x+.18,1.)/(h+.015);
 p*=vec2(.29,.4);
 p+=vec2(-t*.009,dive*.18);
 vec2 a=warp(p*.74);
 vec2 q=p+a*.112;
 vec4 w=n(q+vec2(.006*t,.003*t));
 vec2 ripple=warp(q*2.3+vec2(-t*.013,0.));
 float r=length((delta+vec2(a.x*.39+ripple.x*.19,a.y*.18+ripple.y*.11))*vec2(.7,1.32));
 float lit=.4*w.r+.27*w.g+.15*w.b+.28*ripple.x+.1;
 float highlight=smoothstep(.45,.865,lit+exp(-r*3.6)*.5);
 float ridge=1.-smoothstep(.003,.048,abs(w.g+.37*ripple.y-.57));
 float edge=smoothstep(.145,.52,h);
 fog*=1.-edge*day*.52;
 fog+=day*edge*((.08+.25*highlight+.09*ridge)*beam+vec3(.43,.68,.81)*(.15+ridge*.18+highlight*.62)*exp(-r*3.5));
 fog+=vec3(1.,1.,.94)*day*(.53*exp(-r*10.)+.28*exp(-l*10.));
 }
 fog+=vec3(.85,.98,1.)*light*.25*exp(-l*3.25);
 fog*=1.-.18*pow(1.-uv.y,2.);
 gl_FragColor=vec4(fog,1.);
}`
const post =
  shared +
  `
uniform sampler2D art, zbuffer, shine;
uniform vec2 texel, focus;
uniform vec3 origin;
uniform mat4 inverseProjection, cameraWorld;
uniform float listen, pulse, travel, loud, grain, vignette;
uniform vec3 seaTint;
vec3 reconstruct(vec2 uv,float z){
 vec4 v=inverseProjection*vec4(vec3(uv,z)*2.-1.,1.);
 return v.xyz/v.w;
}
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
 vec2 uv=vUv;
 vec2 dv=uv-focus; dv.x*=aspect;
 vec2 center=(uv-.5)*vec2(aspect,1.);
 vec2 p=(uv-sun)*vec2(aspect,1.);
 float sunD=length(p);
 float age=pulse;
 float dist=length(dv);
 float swash=0.;
 float echo=0.;
 if(age>=0.&&age<4.6){
 for(int i=0;i<3;i++){
 float delay=float(i)*.46;
 float k=(age-delay)*.68;
 float x=k-dist;
 if(k>0.){
 float fade=smoothstep(0.,.085,k)*exp(-k*2.);
 swash+=fade*exp(-abs(x)*34.)*sin(x*79.);
 echo+=fade*(exp(-abs(x)*146.)+.18*exp(-abs(x)*36.));
 }
 }
 }
 vec2 delta=center*vec2(1./aspect,1.);
 uv=clamp(uv+dv*vec2(1./aspect,1.)*swash*.028+travel*.006*delta*dot(center,center),vec2(.001),vec2(.999));
 float z=texture2D(zbuffer,uv).r;
 vec3 eye=reconstruct(uv,z);
 float depth=-eye.z;
 vec3 rgb=texture2D(art,uv).rgb;
 // Lateral spectral spread increases at the lens edge and at a pressure front.
 vec2 aberration=delta*(.0013*dot(center,center)+.0035*abs(swash)+.0015*travel);
 rgb.r=texture2D(art,uv+aberration).r;
 rgb.b=texture2D(art,uv-aberration).b;
 vec3 bloom=texture2D(shine,uv).rgb;
 rgb+=bloom*.29;
 float shaftX=p.x/max(.25,1.37-uv.y);
 float streaks=bands(vec2(shaftX*1.6+dive*.11,uv.y*.24));
 float scatter=exp(-length(p*vec2(.78,.9))*1.32)*smoothstep(1.,31.,depth);
 vec3 shaftColor=mix(vec3(.36,.87,1.),vec3(1.,.84,.52),rose);
 shaftColor=mix(shaftColor,vec3(.24,.54,1.),glow);
 rgb+=light*shaftColor*(streaks-.245)*scatter*.54;
 if(z<.99997){
 vec3 world=(cameraWorld*vec4(eye,1.)).xyz;
 vec2 proj=(world.xz+.3*world.y)*.038;
 vec2 ripple=warp(proj*.95);
 float fold=n(proj+ripple*.091-time*.009).g;
 float caustic=pow(max(0.,1.-abs(fold-.53)*4.),3.);
 rgb+=.14*day*caustic*(rgb+.024)*vec3(.44,.9,1.)*exp(-depth*.04);
 // Real distance from the transmitter, so a ping scans the ridges and animals in 3D.
 if(age>=0. && age<5.){
 float d=length(world-origin);
 float wave=age*18.-d;
 float contours=pow(.5+.5*cos(17.*d),9.);
 float edge=clamp(length(vec2(dFdx(depth),dFdy(depth)))*22.,0.,1.);
 float trace=exp(-abs(wave)*1.7)+exp(-abs(wave)*.16)*(.53*contours+.76*edge);
 rgb+=vec3(.18,.9,1.)*trace*exp(-.035*d)*smoothstep(1.1,3.8,d);
 }
 }
 if(listen>.0001){
 vec3 w=(cameraWorld*vec4(eye,1.)).xyz;
 float boundary=clamp(length(vec2(dFdx(depth),dFdy(depth)))*6.,0.,1.);
 float cols=pow(.5+.5*cos(w.y*37.),7.);
 float grid=pow(.5+.5*cos(w.x*21.),8.)*cols;
 float ring=length(center);
 float scan=pow(.5+.5*cos((depth+1.5*time)*2.65),13.);
 float rim=exp(-abs(ring-.321)*430.)+exp(-abs(ring-.36)*910.);
 float arc=atan(center.y,center.x);
 vec3 night=vec3(.004,.044,.071)+vec3(.07,.32,.4)*rim*(.4+.6*step(.24,cos(arc*132.)));
 vec3 light=mix(vec3(.24,.89,1.),vec3(1.,.64,.31),scan*.92);
 if(z<.99997)night+=light*(.53*boundary+.42*cols+.36*grid+.42*scan)*exp(-.039*depth);
 night+=sqrt(max(rgb,vec3(0.)))*vec3(.18,.38,.48);
 night*=1.-smoothstep(.19,.72,ring)*.76;
 rgb=mix(rgb,night,listen);
 }
 rgb+=vec3(.27,.9,1.)*echo*.64;
 rgb+=vec3(.05,.32,.42)*loud*exp(-dist*3.);
 rgb*=1.-vignette*smoothstep(.09,.86,length((vUv-.5)*vec2(1.11,1.)));
 rgb=(rgb-.15)*1.045+.15;
 rgb+=vec3(-.002,.004,.012);
 rgb+=grain*(hash(gl_FragCoord.xy+fract(time*.31)*120.)-.5);
 gl_FragColor=vec4(rgb,1.);
}`
const blur = `varying vec2 vUv;
uniform vec2 dir;
uniform sampler2D source;
uniform float bright;
vec3 sampleAt(vec2 p){
 vec3 c=texture2D(source,p).rgb;
 return c*mix(1.,smoothstep(.59,1.04,max(max(c.r,c.b),c.g)),bright);
}
void main(){
 vec3 sum=.227*sampleAt(vUv);
 sum+=.316*( sampleAt(vUv-dir*1.385)+sampleAt(vUv+dir*1.385));
 sum+=.0703*(sampleAt(vUv-dir*3.23)+sampleAt(vUv+dir*3.23));
 gl_FragColor=vec4(sum,1.);
}`
export function makeWater(renderer, scene, camera, field) {
  const a = new T.WebGLRenderTarget(1, 1, { depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType) })
  // Use Three's direct-display path for the offscreen beauty pass. RGBA8
  // stores display values, including ACES and the sRGB transfer, exactly once.
  a.isXRRenderTarget = true
  a.texture.colorSpace = T.SRGBColorSpace
  a.texture.internalFormat = 'RGBA8'
  const b = new T.WebGLRenderTarget(1, 1, { depthBuffer: false }),
    c = b.clone()
  const u = uniforms({
    time: 0,
    aspect: 1,
    light: 1,
    day: 1,
    glow: 0,
    rose: 0,
    dive: 0,
    field,
    sun: new T.Vector2(0.68, 1.07),
    art: a.texture,
    zbuffer: a.depthTexture,
    shine: c.texture,
    texel: new T.Vector2(),
    focus: new T.Vector2(),
    origin: new T.Vector3(),
    inverseProjection: camera.projectionMatrixInverse,
    cameraWorld: camera.matrixWorld,
    travel: 0,
    pulse: -1,
    listen: 0,
    loud: 0,
    grain: 0.032,
    vignette: 0.59,
  })
  const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2)
  function plane(fragmentShader, uniforms = u) {
    const obj = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        vertexShader: quadV,
        fragmentShader,
        uniforms,
        depthWrite: false,
        depthTest: false,
        toneMapped: false,
      }),
    )
    obj.frustumCulled = false
    return obj
  }
  const ceiling = plane(background)
  ceiling.renderOrder = -1000
  scene.add(ceiling)
  const fx = plane(post)
  const pass1 = plane(blur, uniforms({ source: a.texture, bright: 1, dir: new T.Vector2() }))
  const pass2 = plane(blur, uniforms({ source: b.texture, bright: 0, dir: new T.Vector2() }))
  function resize(w, h) {
    a.setSize(w, h)
    const sw = Math.round(w / 5),
      sh = Math.round(h / 5)
    b.setSize(sw, sh)
    c.setSize(sw, sh)
    pass1.material.uniforms.dir.value.set(1.55 / sw, 0)
    pass2.material.uniforms.dir.value.set(0, 1.55 / sh)
    u.texel.value.set(1 / w, 1 / h)
    u.aspect.value = w / h
  }
  function render() {
    renderer.setRenderTarget(a)
    renderer.render(scene, camera)
    renderer.setRenderTarget(b)
    renderer.render(pass1, flat)
    renderer.setRenderTarget(c)
    renderer.render(pass2, flat)
    renderer.setRenderTarget(null)
    renderer.render(fx, flat)
  }
  function preflight(group) {
    renderer.setRenderTarget(a)
    const done = renderer.compileAsync(group, camera, scene)
    renderer.setRenderTarget(null)
    return done
  }
  return { resize, render, u, preflight, ceiling }
}
