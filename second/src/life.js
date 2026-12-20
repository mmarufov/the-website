import * as T from 'three'
import { vec, randomizer, uniforms, clamp, smooth, rad } from './util.js'

function geometry(points, indices, attrs = {}) {
  let g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setIndex(indices)
  for (const [key, [arr, n]] of Object.entries(attrs))
    g.setAttribute(key, new T.Float32BufferAttribute(arr, n))
  return g
}
const end = `
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
}`
function shader(v, f, u = {}, overrides = {}) {
  return new T.ShaderMaterial({
    uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), ...u },
    vertexShader: '#include <fog_pars_vertex>\n' + v,
    fragmentShader: '#include <fog_pars_fragment>\n' + f + end,
    fog: true,
    side: T.DoubleSide,
    ...overrides,
  })
}
// Bodies are lofted from a series of elliptical sections, plus four ribbon fins.
// Instance coordinates live in the local frame of a revolving school.
export function school(seed, count, width, height, size, tint) {
  const rnd = randomizer(seed)
  const p = [],
    idx = [],
    tone = []
  for (let i = 0; i <= 11; i++) {
    let u = i / 11
    for (let j = 0; j < 8; j++) {
      const a = (j / 8) * Math.PI * 2
      let h = Math.sin(Math.pow(u, 1.28) * Math.PI) ** 0.78
      p.push(u - 0.5, h * 0.134 * Math.cos(a), h * 0.079 * Math.sin(a))
      tone.push(0.42 - 0.24 * Math.cos(a) + 0.54 * (j === 2 || j === 6 ? 1 : 0))
      const k = i * 8 + j,
        b = i * 8 + ((j + 1) % 8)
      if (i) idx.push(k, b, b - 8, b - 8, k - 8, k)
    }
  }
  for (let s of [-1, 1]) {
    const a = tone.length
    p.push(
      -0.38,
      0,
      0,
      -0.62,
      0.144 * s,
      0,
      -0.54,
      s * 0.022,
      0.012,
      -0.44,
      -0.015 * s,
      0,
      0.22,
      0.035 * s,
      0,
      -0.09,
      s * 0.21,
      0.032 * s,
      0.014,
      0.05 * s,
      0,
    )
    tone.push(0.35, 0.12, 0.2, 0.42, 0.24, 0.22, 0.38)
    idx.push(a, a + 1, a + 2, a, a + 2, a + 3, a + 4, a + 5, a + 6)
  }
  const g = geometry(p, idx, { tone: [tone, 1] })
  const props = []
  for (let i = 0; i < count; i++) {
    const u = rnd(-1, 1),
      theta = rnd(0, 6.283),
      r = Math.sqrt(rnd()) * (1 - u * u * 0.76)
    props.push(
      u * width,
      r * Math.cos(theta) * height,
      r * Math.sin(theta) * height * 1.2,
      rnd(0.42, 1.46) * size,
    )
  }
  g.setAttribute('fish', new T.InstancedBufferAttribute(new Float32Array(props), 4))
  const m = shader(
    `
 attribute float tone;
 attribute vec4 fish;
 uniform float clock, pulse, W;
 uniform vec3 probe;
 varying float c;
 void main(){
 float s=fish.x/W;
 vec3 center=fish.xyz;
 center.x+=sin(clock*.39+s*3.)*W*.115;
 center.y+=sin(center.x*.35+clock*.34)*W*.127;
 center.z+=2.4*cos(s*3.+clock*.16);
 vec3 d=center-probe;
 float wave=(pulse*18.-length(d));
 float startle=exp(-abs(wave)*.24)*step(0.,pulse);
 center+=normalize(d+.01)*2.05*startle;
 vec3 pos=position;
 float k=clock*(5.+fish.w)+fish.y*17.;
 pos.z+=sin(k+position.x*6.)*.118*(.5-position.x);
 pos.y+=position.x*(.23*cos(center.x*.35+clock*.34)+startle*.6);
 c=tone*(.55+.56*pow(.5+.5*cos(k*.68),6.)+startle*4.);
 vec4 mvPosition=modelViewMatrix*vec4(center+pos*fish.w,1.);
 gl_Position=projectionMatrix*mvPosition;
 #include <fog_vertex>
 }`,
    `varying float c;uniform vec3 tint;
 void main(){gl_FragColor=vec4(tint*c,1.);
 `,
    uniforms({ clock: 0, pulse: -1, W: width, tint: new T.Color(tint), probe: vec() }),
  )
  const mesh = new T.InstancedMesh(g, m, count)
  mesh.frustumCulled = false
  return {
    group: mesh,
    update(t, pulse, origin) {
      m.uniforms.clock.value = t
      m.uniforms.pulse.value = pulse
      mesh.worldToLocal(m.uniforms.probe.value.copy(origin))
    },
  }
}

export function reef(seed, forest) {
  const rnd = randomizer(seed),
    group = new T.Group()
  const base = new T.IcosahedronGeometry(1, 4),
    pos = base.attributes.position
  for (let i = 0; i < pos.count; i++) {
    let a = vec().fromBufferAttribute(pos, i)
    let d = 1.2
    for (let s of [2, 4, 8, 16, 32])
      d += (0.52 / s) * Math.sin(a.x * s + 0.4) * Math.cos(a.z * s) * Math.sin(a.y * s + 0.54)
    a.multiplyScalar(d)
    pos.setXYZ(i, a.x, a.y, a.z)
  }
  base.computeVertexNormals()
  const stone = shader(
    `
 varying vec3 p,N;varying float salt;
 void main(){
 vec4 point=modelMatrix*instanceMatrix*vec4(position,1.);
 p=point.xyz;N=normalize(mat3(modelMatrix*instanceMatrix)*normal);
 salt=instanceMatrix[3].y;
 vec4 mvPosition=viewMatrix*point;
 gl_Position=projectionMatrix*mvPosition;
 #include <fog_vertex>
 }`,
    `
 varying vec3 p,N;varying float salt;uniform float forest;
 void main(){
 vec3 n=normalize(N);
 float s=.6+.28*sin(p.y*7.+p.z+.4*sin(p.x*13.))+.05*sin(33.*p.x+p.z*16.);
 float lit=clamp(dot(n,normalize(vec3(.5,.9,-.2))),0.,1.);
 vec3 shade=vec3(.003,.01,.022);
 vec3 moss=mix(vec3(.016,.061,.072),vec3(.038,.118,.061),forest);
 vec3 col=mix(shade,moss,s*lit*lit)*(.45+.55*smoothstep(-8.,-3.,salt));
 gl_FragColor=vec4(col,1.);
 `,
    uniforms({ forest: forest ? 1 : 0 }),
  )
  const rocks = new T.InstancedMesh(base, stone, 146)
  const dummy = new T.Object3D()
  for (let i = 0; i < rocks.count; i++) {
    const cliff = i < 28 && forest,
      r = rnd(1, 4.5)
    if (cliff) dummy.position.set((i % 2 ? 1 : -1) * rnd(11, 19), rnd(-7, 1), rnd(-18, 3))
    else dummy.position.set(rnd(-24, 24), rnd(-12, -9), rnd(-18, 12))
    dummy.scale.set(1.45 * r, cliff ? rnd(5, 11) : r, r * 1.1)
    dummy.rotation.set(rnd(-0.24, 0.24), rnd(-3, 3), rnd(-0.27, 0.27))
    dummy.updateMatrix()
    rocks.setMatrixAt(i, dummy.matrix)
  }
  group.add(rocks)
  const pts = [],
    indices = [],
    colors = [],
    params = []
  function blade(x, y, z, h, w, k, curl, phi, olive, twist) {
    const sections = h > 6 ? 24 : 9
    for (let j = 0; j <= sections; j++) {
      const u = j / sections,
        a = phi + twist * u + Math.sin(u * 14 + k) * 0.58
      const width = w * (0.055 + Math.pow(Math.sin(u * 3.14159), 0.58)) * (0.8 + 0.2 * Math.sin(u * 57 + k))
      const center = Math.sin(k + u * 6) * u * h * 0.084
      for (let s = -1; s <= 1; s++) {
        const offset = width * s
        pts.push(
          x + Math.cos(a) * offset + center + curl * u * u,
          y + u * h + Math.abs(s) * width * 0.28 * Math.sin(u * 33),
          z + Math.sin(a) * offset + center * 0.6,
        )
        colors.push(olive * (s == 0 ? 0.7 : 1), s == 0 ? 0.3 : 0.8, u)
        params.push(k, u, h)
        let i = pts.length / 3 - 1
        if (j && s > -1) indices.push(i - 4, i - 3, i, i - 4, i, i - 1)
      }
    }
  }
  for (let i = 0; i < (forest ? 850 : 320); i++) {
    let x = rnd(-21, 21),
      z = rnd(-23, 7)
    if (Math.abs(x) < 9 && z > -9) x += (x < 0 ? -1 : 1) * 10
    let h = forest ? rnd(7, 29) : rnd(0.4, 2.1),
      y = forest ? -9 : rnd(-7.5, -5.6)
    let k = rnd(0, 7)
    blade(x, y, z, h, rnd(0.13, 0.48), k, rnd(-2.1, 2.6), rnd(0, 5), rnd(0.3, 1), rnd(1, 11))
    if (forest && i < 380) {
      for (let j = 0; j < 11; j++) {
        let u = j / 13
        blade(
          x + Math.sin(k + u * 6) * u * h * 0.084,
          y + h * u,
          z,
          rnd(1.3, 4.6),
          rnd(0.105, 0.32),
          k,
          rnd(-2.6, 2.6),
          rnd(0, 5),
          rnd(0.4, 1),
          rnd(1, 7),
        )
      }
    }
  }
  const kelp = geometry(pts, indices, { tint: [colors, 3], params: [params, 3] })
  const mat = shader(
    `
 attribute vec3 tint,params;
 uniform float clock;
 varying vec3 vColor;varying vec3 at;
 void main(){
 vec3 p=position;float k=params.x;float u=params.y;
 p.x+=sin(clock*.71+p.y*.26+p.z*.32)*1.14*smoothstep(-9.,4.,p.y)+.08*u*sin(clock+k);
 p.z+=sin(clock*.41+p.y*.58+p.x*.22)*.51+u*.14*sin(2.*clock+k);
 vColor=tint;at=p;
 vec4 mvPosition=modelViewMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*mvPosition;
 #include <fog_vertex>
 }`,
    `
 varying vec3 vColor;varying vec3 at;uniform float clock;
 void main(){
 vec3 nm=normalize(cross(dFdx(at),dFdy(at)));
 float vein=abs(nm.y*.8+nm.z*.33+nm.x*.5);
 float back=smoothstep(-6.,8.,at.y)*(.24+.76*sin(at.x*.61+.2*clock)*sin(at.x*.61+.2*clock));
 vec3 col=vec3(.002,.024,.021)+mix(vec3(.01,.05,.028),vec3(.29,.39,.059),vColor.x)*(.1+2.*back)*(.08+vein*vein)*vColor.y;
 gl_FragColor=vec4(col,1.);
 `,
    uniforms({ clock: 0 }),
  )
  group.add(new T.Mesh(kelp, mat))
  return {
    group,
    update(t) {
      mat.uniforms.clock.value = t
    },
  }
}

export function snow(scene, n) {
  const r = randomizer(232),
    p = [],
    life = []
  for (let i = 0; i < n; i++) {
    p.push(r(-27, 27), r(-27, 27), r(-27, 27))
    life.push(r(0, 7), r(0.5, 1.5), r(0, 1))
  }
  const geom = new T.BufferGeometry()
  geom.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geom.setAttribute('life', new T.Float32BufferAttribute(life, 3))
  const m = new T.ShaderMaterial({
    uniforms: uniforms({ time: 0, pixel: 1, amount: 1, pulse: -1, origin: vec() }),
    vertexShader: `
 attribute vec3 life;varying float intensity;varying float bubble;varying float nearness;
 uniform vec3 origin;uniform float time,pixel,pulse,amount;
 void main(){
 vec3 point=position+vec3(sin(time*.33+life.x)+.18*time,.29*time*life.y,.51*cos(time+life.y*17.));
 vec3 direction=mod(point-cameraPosition+27.,54.)-27.;
 vec3 p=cameraPosition+direction;
 vec3 delta=p-origin;
 float wave=exp(-abs(length(delta)-pulse*18.)*.73)*step(0.,pulse);
 vec4 mv=viewMatrix*vec4(p+normalize(delta)*wave*.57,1.);
 float z=-mv.z;
 gl_Position=projectionMatrix*mv;
 bubble=step(.97,life.z);
 nearness=1.-smoothstep(.5,5.,z);
 gl_PointSize=clamp(pixel*life.y*(.76+19./max(.4,z))*(1.+2.28*bubble+wave),1.,48.);
 intensity=(.12+.46*pow(.5+.5*sin(life.x*11.+.7*time),4.))*smoothstep(.3,2.,z)*(1.-smoothstep(9.,25.,length(direction)))*(amount+wave*7.);
 }`,
    fragmentShader: `
 varying float intensity, bubble,nearness;
 void main(){
 vec2 p=gl_PointCoord-.5;float r=length(p)*2.;
 float k=exp(-r*r*(3.4-nearness))*(1.-smoothstep(.66,1.,r));
 if(bubble>.5)k=k*.34+exp(-abs(r-.77)*13.)*.72+.66*exp(-length(p+vec2(.13,.22))*16.);
 gl_FragColor=vec4(.62,.88,1.,k*intensity);
 }`,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  })
  const dust = new T.Points(geom, m)
  dust.frustumCulled = false
  dust.renderOrder = 9
  scene.add(dust)
  return m.uniforms
}
export function lamps(group) {
  const u = uniforms({ strength: 1 })
  for (const side of [-1, 1]) {
    const dir = vec(1, -0.115, side * 0.075).normalize(),
      root = vec(2.19, -0.46, side * 1.355)
    const m = new T.ShaderMaterial({
      uniforms: u,
      vertexShader: `
 varying vec2 v; varying float facing;
 void main(){
 v=uv;
 vec4 pos=modelViewMatrix*vec4(position,1.);
 facing=abs(dot(normalize(-pos.xyz),normalize(normalMatrix*normal)));
 gl_Position=projectionMatrix*pos;
 }`,
      fragmentShader: `
 varying vec2 v;varying float facing;uniform float strength;
 void main(){
 float f=pow(1.-v.y,3.6);
 gl_FragColor=vec4(.66,.92,1.,strength*f*(.006+pow(facing,1.36)*.39));
 }`,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
      transparent: true,
    })
    const cone = new T.Mesh(new T.CylinderGeometry(3.2, 0.146, 17, 52, 1, true), m)
    cone.quaternion.setFromUnitVectors(vec(0, 1, 0), dir)
    cone.position.copy(root).addScaledVector(dir, 8.54)
    group.add(cone)
    const g = document.createElement('canvas')
    g.width = g.height = 128
    const ctx = g.getContext('2d'),
      grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [x, i] of [
      [0, 1],
      [0.095, 0.88],
      [0.19, 0.45],
      [0.36, 0.17],
      [0.67, 0.05],
      [1, 0],
    ])
      grad.addColorStop(x, 'rgba(180,238,255,' + i + ')')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 128, 128)
    const s = new T.Sprite(
      new T.SpriteMaterial({
        map: new T.CanvasTexture(g),
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    )
    s.scale.setScalar(2.24)
    s.position.copy(root).addScaledVector(dir, 0.19)
    group.add(s)
  }
  return u
}
