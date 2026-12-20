// One texel per scale. Displacement lives in specimen space so the flight
// simulation survives camera movements, resizes and changes of destination.
export const quad = /* glsl */ `
varying vec2 screen;
void main(){screen=uv;gl_Position=vec4(position.xy,0.,1.);}
`
const common = /* glsl */ `
uniform sampler2D plateA,plateB,offsets,velocities;
uniform float time,travel,quiet;
uniform int kind;
uniform vec2 pen;
float sat(float n){return clamp(n,0.,1.);}
vec3 hash3(float n){
 vec3 p=fract(vec3(n)*vec3(.1031,.1030,.0973));
 p+=dot(p,p.yzx+33.33);
 return fract((p.xxy+p.yzz)*p.zyx);
}

// Five paths chosen to echo the contour of each species. A sustain
// resolves the curve, a short note reveals just a fragment of it.
vec2 path(float t,float layer,float spread){
 float d=layer*18.+57.*spread;
 if(kind==1){
   float ebb=sin(time*1.5+3.*t+layer)*31.;
   return vec2((355.+d+ebb)*sin(t),(201.+.6*d+ebb)*sin(2.*t));
 }
 if(kind==2){
   float thread=t*3.+time*1.74+layer*.45;
   return vec2(cos(t)*(270.+d)+72.*sin(thread),
               (244.+.52*d)*sin(t)+49.*cos(thread));
 }
 float rho=190.-139.*cos(4.*t)+62.*cos(2.*t)+d+48.*cos(time*2.-3.*t);
 if(kind==3){
   rho=178.+100.*cos(5.*t+time*.8)+d+34.*sin(time*2.+9.*t);
 }
 if(kind==4)rho=207.+108.*pow(abs(cos(7.*t-time*.57)),4.)+d;
 return vec2(cos(t),.83*sin(t))*rho;
}
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
`
export const integrate =
  common +
  /* glsl */ `
uniform float dt,force,radius,beat,clearInk;
uniform vec2 flow,hit;
layout(location=0) out vec4 nextP;
layout(location=1) out vec4 nextV;
void main(){
 ivec2 at=ivec2(gl_FragCoord.xy);
 vec3 rest=mix(texelFetch(plateA,at,0),texelFetch(plateB,at,0),travel).xyz;
 vec4 p=texelFetch(offsets,at,0), v=texelFetch(velocities,at,0);
 vec3 seed=hash3(float(at.x+at.y*512));
 vec2 d=rest.xy-pen;
 float r=length(d);
 float touch=(1.-smoothstep(radius*.45,radius*(.8+.32*seed.y),r))*force;
 float pulse=(1.-smoothstep(0.,175.,length(rest.xy-hit)))*beat;
 float strength=max(pulse,touch);
 p.w=max(strength,p.w-dt*(.67+.32*seed.x));
 v.w=max(strength,v.w*(1.-clearInk));
 // Small independent variations in drag give the flock a leading edge.
 vec3 goal=vec3(0.);
 if(p.w>0.){
  // Curl into silk-like ribbons. Neighbours share a streamline,
  // separated by a small amount of out-of-plane turbulence.
  float band=floor(seed.z*5.);
  float a=(rest.x+rest.y)*.012+time*(1.65+.09*band)+band*1.257;
  float loose=pow(seed.y,5.);
  vec2 dir=vec2(cos(a),sin(a));
  float reach=100.+69.*sin(3.*a+band)+92.*loose;
  vec2 orbit=dir*reach+vec2(sin(a*2.1),cos(a*3.))*44.;
  if(kind==1)orbit.y*=.51;
  if(kind==2)orbit+=vec2(54.*sin(2.*a),-90.*seed.z);
  if(kind==3)orbit=dir*(113.+77.*cos(a*5.)+76.*loose);
  if(kind==4)orbit=dir*(145.+98.*pow(abs(sin(7.*a)),4.));
  vec2 plume=turn(.4+1.3*p.w)*(rest.xy-hit)*.86;
  vec2 target=mix(plume+dir*(123.+136.*loose),orbit-d+flow*.24,touch);
  // A sustained touch at the thorax winds the entire colony into a
  // species-specific orbit. Recover the original pose on release.
  float bloom=smoothstep(355.,750.,radius)*force;
  if(bloom>0.){
    float theta=atan(rest.y,rest.x)+time*.76+band*.06+.28*loose;
    vec2 knot=path(theta,band,loose);
    target=mix(target,knot-rest.xy+pen*.35,bloom);
  }
  goal.xy=target*p.w;
  goal.z=p.w*(135.+160.*loose+96.*sin(a*2.+seed.x*.57));
 }
 float spring=64.+seed.x*46.;
 float damper=mix(13.,6.,p.w);
 v.xyz+=(goal*(1.-quiet*.91)-p.xyz)*spring*dt;
 v.xyz*=exp(-damper*dt);
 p.xyz+=dt*v.xyz;
 if(dot(p.xyz,p.xyz)<.002&&p.w==0.){p.xyz=vec3(0.);v.xyz=vec3(0.);}
 nextP=p;nextV=v;
}
`
export const scales =
  common +
  /* glsl */ `
uniform sampler2D dyeA,dyeB;
uniform float lift,opening,shade,ink,angle,shimmer;
uniform vec3 accent;
out vec3 pigment;
out vec2 coord;
out float flying;
void main(){
 int id=gl_InstanceID;
 ivec2 at=ivec2(id%512,id/512);
 vec4 p=texelFetch(offsets,at,0);
 vec3 seed=hash3(float(id));
 vec4 a=texelFetch(plateA,at,0), b=texelFetch(plateB,at,0);
 vec3 ca=texelFetch(dyeA,at,0).rgb,cb=texelFetch(dyeB,at,0).rgb;
 float t=smoothstep(0.,1.,sat(travel*1.38-.38*seed.y));
 float exists=mix(abs(a.w),abs(b.w),t);
 if(exists<.018){gl_Position=vec4(2.,2.,2.,1.);return;}
 if(a.w==0.){a=b;ca=cb;}
 if(b.w==0.){b=a;cb=ca;}
 vec4 nest=mix(a,b,t);
 vec3 base=nest.xyz;
 vec3 col=mix(ca,cb,t);
 float side=sign(base.x), reach=abs(base.x), hind=step(nest.w,0.);
 float yaw=atan(base.y-20.,base.x);
 float r=length(base.xy);
 float flap=(.137+.116*sin(time*1.75-.0028*r+side*.23-hind*.14)
           +.032*sin(time*4.5-.007*r)+lift*.43)*(1.-quiet);
 flap+=opening*(1.-quiet)*1.04;
 float close=1.-smoothstep(0.,124.,distance(base.xy,pen));
 float ripple=sin(r*.039-time*3.+sin(yaw*8.));
 vec3 pos=base;
 pos.x*=cos(flap);
 pos.z+=sin(flap)*reach+close*(14.+ripple*7.)+sin(r*.014)*6.;
 pos.y+=.024*reach*sin(flap*4.-.2);
 float n=seed.y*2.-1.;
 float arc=sin(t*3.141593);
 float wave=arc*(1.-quiet);
 if(wave>.0001){
   float theta=yaw+wave*(2.35+1.65*seed.x)+t*3.14;
   vec2 wind=path(theta,floor(seed.x*5.),n);
   wind=turn((t-.5)*1.7)*wind;
   pos.xy=mix(pos.xy,wind,wave);
   pos.z+=wave*(seed.y*550.-222.+137.*sin(theta*3.));
 }
 pos+=p.xyz;
 // Give a subset of lifted scales an articulated pair of miniature wings.
 float air=smoothstep(15.,129.,length(p.xyz)+wave*319.);
 float moth=step(.994,seed.x)*air;
 float spin=air*mix(time*2.2+seed.z*14.,1.4*sin(time*1.9+seed.y*8.),moth);
 float size=mix(.91,1.12,seed.x)*exists*mix(1.,.115+seed.z*.43,air)+moth*(3.45+3.65*seed.y);
 vec2 uv=position.xy;
 vec2 local=uv*vec2(1.71,2.52);
 float beat=(.65+.6*sin(time*(10.+seed.z*8.)+seed.y*13.))*moth;
 float tilt=.09+.21*n+.3*close*ripple+air*n*(1.46-1.17*moth);
 local.x*=cos(beat)*(1.+.83*moth);local.y*=1.-.12*moth;
 vec2 shift=turn(yaw-1.5708+spin+.18*n)*vec2(local.x,local.y*cos(tilt));
 pos.xy+=shift*size;
 pos.z+=size*(abs(uv.x)*2.*sin(beat)-local.y*sin(tilt));
 coord=uv;flying=moth;
 // Structural colour and velvet occlusion. A broad travelling band of light
 // breaks into small bright pinpoints when the scales stand up.
 float sheen=sin(5.*flap+angle*side*4.+yaw*4.+r*.013+tilt*1.7);
 float glint=pow(sat(.52+.48*sheen),10.);
 float fleck=pow(seed.z,13.);
 float inked=texelFetch(velocities,at,0).w*ink;
 vec3 thin=.55+.45*cos(vec3(0.,2.,4.)+sheen*2.9+r*.008+time*.25);
 col=mix(col,col.gbr*.65+thin*.36,inked*.87);
 float shadow=1.-.7*exp(-max(0.,reach-14.)*.026);
 shadow*=1.-hind*.56*(1.-smoothstep(-45.,7.,-base.y+12.*sin(reach*.02)));
 float glow=(shimmer+close*.54+p.w*.43);
 pigment=col*shadow*(.91+tilt*.41+.095*sheen+.07*sin(yaw*38.+r*.003)+.17*seed.y)
   +mix(vec3(1.,.84,.61),thin,.51)*glint*(.06+.33*fleck)
   +thin*(glow*(.25+.72*fleck))+accent*moth*.16;
 if(shade>.5){
  pos.xy+=vec2(.29,-.56)*(pos.z+42.);
  pigment=vec3(1.);
 }
 gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
}
`
export const enamel = /* glsl */ `
in vec3 pigment;
in vec2 coord;
in float flying;
void main(){
 vec2 u=coord;
 float x=abs(u.x);
 if(flying>.5){
  float edge=1.-pow(abs(u.y-.64)*1.51,2.)*.83;
  float lower=.74-pow(abs((u.y+.39)*1.76),2.);
  if(x>max(edge,lower)||u.y>x*1.26+.08||u.y<-.72*x-.58)discard;
  vec3 c=mix(pigment,vec3(.06,.035,.06),.24);
  float rib=sin(18.*atan(u.y,x));
  c*=.96+.12*rib;
  if(x>max(edge,lower)-.12||x<.058)c*=.29;
  if(abs(length(vec2(x-.41,u.y+.45))-.11)<.046)c+=vec3(.53,.41,.22);
  if(abs(x-max(edge,lower)+.20)<.036)c+=vec3(.53,.38,.17);
  if(length(u-vec2(sign(u.x)*.56,.39))<.1)c+=vec3(.55,.42,.28);
  gl_FragColor=vec4(c,1.);
 }else{
  if(x>.99-.42*pow(abs(u.y-.19),4.))discard;
  // Keep the micro-comb below the pixel frequency of the display.
  float detail=1.-smoothstep(.13,.65,fwidth(u.x));
  float groove=cos(u.x*13.+.36*sin(u.y*4.))*detail;
  float tip=.86+.053*cos(u.x*13.);
  if(u.y>tip+.08 && detail>.5)discard;
  vec3 c=pigment*(.94+.09*u.y+groove*.085)+.026*smoothstep(.71,.88,u.y);
  c+=detail*(.081*smoothstep(tip-.14,tip,u.y)+.032*max(0.,groove));
  c*=1.-detail*.21*(1.-smoothstep(-.91,-.22,u.y));
  gl_FragColor=vec4(c,1.);
 }
}
`
export const shadow = /* glsl */ `
varying vec2 screen;
uniform sampler2D mask;
uniform vec2 direction;
uniform float last,opacity;
void main(){
 vec4 v=vec4(0.);
 for(int i=-9;i<=9;i++){
  float f=float(i);
  v+=texture2D(mask,screen+direction*f)*(.099*exp(-f*f*.03125));
 }
 if(last>.5)gl_FragColor=vec4(.14,.079,.025,v.a*opacity);
 else gl_FragColor=v;
}
`
