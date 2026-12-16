import * as T from 'three'
import type { City } from '../city'
import type { Build } from '../geometry'
import { WATER } from '../render'
import { type Pt, sin, cos, max, min, random, TAU, abs, smooth } from '../math'
import light from '../shaders/light.glsl?raw'
import {cascadeColour,cascadeSpray} from './fallsPaint'
import {wheel,wheelFrame} from './fallsWheel'
import {lite} from '../build-mode'

export const ledge=15.4
export const basin=24.7
export const spring=31.9

// The basalt tongues, the split in the sheet and each patch of rotary
// backwash share an exact position. X,Z, pool level, radii and stone height.
export const spillStones=[
  [-4.08,-7.74,ledge,.81,.77,.94],[-3.39,-8.16,ledge,.52,.45,.49],
  [3.72,-8.87,ledge,.99,.66,.96],[4.86,-8.53,ledge,.56,.39,.58],
  [-4.80,-12.08,ledge,.63,.92,.83],[-.78,-7.55,ledge,.28,.41,.31],
  [-4.43,-23.92,basin,.88,.67,.73],[-2.84,-24.36,basin,.47,.72,.51],
  [4.71,-23.81,basin,.72,.98,1.02],[1.36,-22.57,basin,.43,.34,.41],
  [-2.43,-36.47,spring,.72,.61,.66],[1.49,-37.43,spring,.47,.73,.51]
]

// The same path parameter is used by the mesh, the animated striations and
// the surface ripples. Below the lip it measures flight time, not height.
const waterVertex=`
uniform float clockSec;
uniform float breeze;
uniform float windStrength;
attribute vec4 flow;
attribute vec2 channel;
varying vec4 f;
varying vec2 wake;
varying vec2 st;
varying vec3 wp;
void main() {
  f=flow;
  wake=channel;
  st=uv;
  wp=position;
  float run=st.y-clockSec;
  float q=sin(6.1*run+st.x*5.)+.55*sin(8.3*run-4.1*st.x+f.z);
  float edge=smoothstep(.62,.99,abs(f.x));
  wp.x+=(.037+.067*edge)*q+.052*sin(run*1.5+f.z+3.7*st.x);
  float drop=smoothstep(-.02,.54,f.y);
  float crosswind=.68+.22*sin(1.97*breeze+wp.y*.39)+.1*sin(wp.x*.51-breeze);
  wp.x+=crosswind*windStrength*f.y*f.y*drop*(.071+.099*edge+.074*f.w);
  wp.y+=q*.037*(1.-drop);
  wp.z+=q*(.069+.078*edge)*drop;
  wp.y+=channel.x*(.052+.093*q)*(1.-drop);
  wp.z+=channel.y*drop*(.047+.036*q);
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`

const waterFragment=light+cascadeColour+`
varying vec4 f;
varying vec2 wake;
varying vec2 st;
varying vec3 wp;
// Blend two advected fields. Changing the travel time multiplier directly
// would scrub minutes of motion whenever strength moves by a single tick.
float curtainNoise(vec2 flowUV,vec2 brushUV,float amount){
  float flow=0.;
  if(amount<1.)flow=wind(flowUV);
  if(amount>0.)flow=mix(flow,wind(brushUV),amount);
  return flow;
}
void main(){
  // Derivatives must be taken before the jagged edges of the curtain
  // discard pixels. At a grazing angle the projected area can approach 0.
  vec3 crossFlow=cross(dFdx(wp),dFdy(wp));
  float footprint=.64*fwidth(st.x)+1.18*fwidth(st.y);
  if(mirrorPass>.5 && wp.y< -3.06) discard;
  float dist=distance(wp,cameraPosition);
  float d=f.y;
  float drop=smoothstep(-.07,.45,d);
  float edge=abs(f.x);
  float farView=max(viewMode,smoothstep(70.,165.,dist));
  float v=st.y-clockSec;
  float u=st.x;
  vec2 q=vec2(u,v);
  // Reshape the entire sheet before computing normals or highlights.
  // The advected Y coordinate is travel time. Narrower Y frequencies stretch
  // the same mass of water into long, tapered strokes below the lip.
  float cel=artWeight(1.),ink=artWeight(3.),wash=artWeight(4.);
  float pearl=artWeight(6.),scroll=artWeight(7.);
  float drawn=cel+ink+wash+pearl+scroll;
  float simplify=artQuality<.25?artMix:drawn;
  vec2 stretch=ink>0.?vec2(.94,.46):cel>0.?vec2(2.35,1.78):vec2(2.09,2.17);
  if(pearl>0.)stretch=vec2(1.67,1.12);
  if(scroll>0.)stretch=vec2(.62,.285);
  float low=curtainNoise(q*vec2(1.46,3.4)+f.z,q*vec2(1.46,stretch.x)+f.z,drawn);
  float fine=drawn>=1.?low:mix(wind(q*vec2(6.4,12.7)+f.z*.63),low,drawn);
  q.x+=.243*low+.07*fine+(.043-.034*drawn)*sin(5.*q.x+13.*v);
  float band=curtainNoise(q*vec2(2.7,2.9)+f.z,q*vec2(2.7,stretch.y)+f.z,drawn);
  float wide=.64*band+.36*low;
  float mid=drawn>=1.?wide:mix(wind(q*vec2(10.8,9.75)-f.z),wide,drawn);
  float grain=.47*fine+.53*mid;
  float broken=simplify>=1.?grain:mix(wind(q*vec2(32.,23.)+71.2),grain,simplify);
  float lacy=.34*low+.30*band+.22*mid+.14*fine;
  float rivulet=wind(vec2(u*1.76+.33*low,d*1.9+f.z));
  float lip=1.-smoothstep(.01,.23,abs(d+0.026));
  float white=.85*smoothstep(.76,1.13,d+low*.168)+.41*lip;
  white+=smoothstep(.76,1.05,edge+.145*mid)*.55;
  if(edge>.84 && d>.06 && edge+(.105+.18*f.w)*(lacy-.15)>1.0) discard;
  float rapids=smoothstep(.48,.77,lacy+.14*(broken-.44));
  float lines=smoothstep(.52,.71,band*.29+mid*.29+low*.24+broken*.18);
  float gap=smoothstep(.33,.71,low)*.48+.17*mid+.35*rivulet;
  vec3 deep=mix(vec3(.072,.343,.413),vec3(.313,.673,.659),gap);
  vec3 water=mix(deep,vec3(.526,.78,.801),drop*.42+rapids*.27);
  float lateral=curtainNoise(q*vec2(2.5,35.),q*vec2(1.29,11.),drawn);
  float ripple=smoothstep(.59,.9,.53*lateral+.34*low+.18*mid);
  vec3 eye=(cameraPosition-wp)/max(.0001,dist);
  float area=dot(crossFlow,crossFlow);
  vec3 curvature=area>1.e-16?crossFlow*inversesqrt(max(1.e-16,area)):vec3(0.,1.,0.);
  float micro=(1.-drawn)*(1.-.68*farView*artMix);
  vec3 n=normalize(curvature+micro*vec3((mid-.5)*.47,.13*(fine-.5),(lateral-.5)*.4));
  float grazing=clamp(1.-abs(dot(eye,n)),.0,1.);
  float fresnel=grazing*grazing;
  water=mix(water,horizon,.19*fresnel+.086*ripple);
  float foam=.25*lines+.213*rapids+.132*broken+white*.66;
  foam+=.53*ripple*(1.-drop)+.077*drop;
  foam+=.28*smoothstep(.54,.76,rivulet)*drop;
  foam+=.46*smoothstep(.81,.98,broken)*smoothstep(.42,.67,lacy);
  float strings=simplify>=1.?mid:mix(wind(vec2(q.x*31.,q.y*9.+rivulet*3.)),mid,simplify);
  float breaks=simplify>=1.?fine:mix(wind(vec2(q.x*7.73,5.7*q.y+strings*2.7)),fine,simplify);
  foam+=.35*smoothstep(.68,.9,strings*.65+.35*fine)*drop;
  foam-=.27*smoothstep(.54,.87,breaks)*smoothstep(.52,.85,d);
  // Splits in the water start narrow at the rim, expand gradually in
  // flight and dissolve into drifting spray near the landing.
  float lane=wind(vec2(u*2.44+low*.61,f.z-v*.87));
  vec2 shift=vec2(2.9*lane+2.*mid,0.);
  float rib=curtainNoise(vec2(17.*u,3.4*v)+shift,vec2(6.3*u,.54*v)+shift,drawn);
  float sprayLine=smoothstep(.41,.86,rib*.72+.31*fine);
  float separation=wake.y*drop*(1.-smoothstep(.63,1.,d));
  float rivet=smoothstep(.29,.79,lane)*.39+.13*fine;
  float punch=separation*smoothstep(.36,.84,low*.57+mid*.36+fine*.23);
  float film=smoothstep(.69,1.07,d)*.68+smoothstep(.16,.95,wake.x)*.53;
  float rush=drawn>=1.?band:mix(wind(vec2(9.7*q.x+.49*low,q.y*18.6+6.*fine)),band,drawn);
  float wisp=smoothstep(.49,.82,rush+rivet*.31);
  foam+=film*(.41*wisp-.071)+.269*sprayLine*drop+.51*wake.x;
  foam-=.112*drop*lane+.17*separation;
  if(drawn>0.){
    float broad=smoothstep(.32,.77,.53*low+.32*band+.15*lane);
    float plane=.58*broad+.61*white+.45*wake.x+.36*film-.24*separation;
    plane+=drop*(.129+.134*lane)+(1.-drop)*.51*ripple;
    float openPaper=1.-smoothstep(.67,.96,edge+.086*(rivulet-.5));
    foam=mix(foam,plane,cel);
    foam=mix(foam,.31*plane+.40*drop*openPaper+.13*white+.33*ripple*(1.-drop),ink);
    foam=mix(foam,.55*plane+.33*band+.11*lane,wash);
    // Vary the width of each braid in the flow coordinates. Long pale
    // ribbons in ink separate at a projecting stone and rejoin below it.
    float spine=smoothstep(.31,.75,rib+.31*lane-.19*mid);
    foam=mix(foam,.66*plane+.29*drop*spine+.22*white-.09*separation,pearl);
    float ribbons=drop*(.29+.314*openPaper+.38*spine-.31*separation);
    foam=mix(foam,ribbons+.37*white+.37*film+.237*lane+.35*ripple*(1.-drop),scroll);
  }
  water+=vec3(.16,.145,.102)*sprayLine*drop-.065*separation;
  vec3 rgb=mix(water,vec3(.911,.976,.986),saturate1(foam-.067*farView));
  vec3 outward=dot(eye,n)>0.?n:-n;
  vec4 localLight=probe(wp,outward);
  float outside=smoothstep(.17,.87,localLight.r);
  float daylight=sunlightAt(wp)*mix(1.,outside,artWeight(2.)+artWeight(5.));
  float lightWash=(.88+.12*localLight.r)*(.94+.06*localLight.g);
  float beam=.47+.29*daylight;
  beam=mix(beam,.13+.84*daylight,artWeight(2.));
  beam=mix(beam,.24+.67*daylight*(.54+.46*abs(dot(n,sunDir))),artWeight(5.));
  vec3 shade=mix(ambientTint,highTint,beam)*lightWash;
  rgb*=shade;
  rgb+=vec3(.036,.057,.067)*(.78+.44*drop);
  float glint=drawn>=1.?0.:pow(max(0.,dot(reflect(-eye,n),sunDir)),58.+64.*artWeight(5.))*daylight;
  rgb+=highTint*glint*.38;
  rgb+=vec3(.047,.081,.087)*fresnel*(1.-.7*night);
  // Backlit threads are brightest where the curtain stretches thin.
  float sheen=smoothstep(.59,.87,rib)*smoothstep(.24,.73,rush)*drop;
  rgb+=vec3(.12,.18,.165)*sheen*daylight*(1.-.71*night)*(1.-farView);
  float back=smoothstep(-.11,.93,dot(-eye,sunDir))*daylight;
  float tracer=mix(ripple,sprayLine*.64+rib*.36,drop);
  tracer=mix(tracer,mix(ripple,.67*lane+.33*rib,drop),drawn);
  tracer=mix(tracer,mix(lateral,rib*.58+lane*.42,drop),pearl);
  tracer=mix(tracer,mix(ripple,.86*rib+.14*low,drop),scroll);
  rgb=cascadeWater(rgb,shade,vec4(foam-.067*farView,gap-.172*separation,tracer,lacy),
      vec4(grazing,glint,back,footprint+.181*farView),drop);
  if(rain>.02&&d<.02&&dist<48.)rgb+=rain*splashPattern(wp.xz,clockSec)*.21*(1.-smoothstep(29.,48.,dist));
  float curtain=gl_FrontFacing?.795:.41;
  float opacity=mix(1.,min(.992,curtain+.31*foam+.097*fresnel),drop);
  opacity*=1.-.63*punch;
  float thin=drop*(1.-saturate1(foam));
  opacity=clamp(opacity+thin*(.091*artWeight(1.)+.041*artWeight(3.)+.079*pearl+.171*scroll-
    .139*artWeight(5.)*(1.-fresnel)),0.,1.);
  if(opacity<.22&&edge>.81)discard;
  gl_FragColor=vec4(aerial(rgb,wp,dist),opacity);
}`

// A shallow standing wave rolls away from each impact and breaks up into
// patches of lace. The same advected coordinates drive displacement and foam.
const impactVertex=`
uniform float clockSec;
uniform sampler2D windNoise;
attribute vec3 mat;
varying vec3 wp;
varying vec4 v;
varying vec2 adv;
varying float cuff;
void main(){
  wp=position;
  float x=uv.x*mat.x;
  float d=uv.y;
  float t=clockSec;
  cuff=step(mat.z,0.);
  float size=abs(mat.z);
  adv=vec2(x*.73+mat.y,(d*4.4-t*2.7)*size);
  if(cuff>.5)adv=wp.xz*vec2(1.234,2.41)+vec2(mat.y,-t*1.734);
  float wave=texture2D(windNoise,adv*.012).r;
  float chop=texture2D(windNoise,(adv.yx+vec2(t*.55,-t*.23))*.021).r;
  float crest=(1.-smoothstep(.12,.69,d))*(1.-smoothstep(.52,1.,abs(uv.x)));
  float ridge=sin(d*28.-t*9.7+wave*3.);
  if(cuff>.5){
    crest=(1.-smoothstep(.22,.91,d))*(.68+.29*ridge);
    wp.y+=size*crest*(.027+.064*wave);
    wp.z+=(wave-.49)*.161*d;
  }else{
    wp.y+=max(.016,(.16+.123*ridge+.29*wave+.117*chop)*crest)*size;
    wp.z+=(wave-.45)*.54*crest;
  }
  v=vec4(uv,crest,wave);
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`
const impactFragment=light+cascadeColour+`
varying vec3 wp;
varying vec4 v;
varying vec2 adv;
varying float cuff;
// A smoothly deformed field of bubbles. Separate cell centres by the
// distance to the second-nearest one to get branching foam membranes.
float alveoli(vec2 p){
  vec2 id=floor(p),inside=fract(p);
  float d0=8.,d1=8.;
  for(int y=-1;y<=1;y++){
    for(int x=-1;x<=1;x++){
      vec2 cell=vec2(float(x),float(y));
      vec2 centre=cell+.15+.7*vec2(hash21(id+cell),hash21(id+cell+23.74));
      float d=dot(centre-inside,centre-inside);
      d1=min(d1,max(d,d0));d0=min(d,d0);
    }
  }
  return 1.-smoothstep(.024,.123,d1-d0);
}
void main(){
  float footprint=.53*fwidth(adv.x)+.17*fwidth(adv.y);
  if(mirrorPass>.5 && wp.y< -3.06)discard;
  float t=clockSec;
  vec2 q=adv+vec2(.27*v.w,.47*v.w);
  float surge=wind(q*1.67);
  float eddy=wind(q*4.7+vec2(-surge,t*.71));
  float chop=wind(q*8.3+vec2(eddy+t*.37,v.w));
  float cel=artWeight(1.),ink=artWeight(3.),wash=artWeight(4.);
  float pearl=artWeight(6.),scroll=artWeight(7.);
  float drawn=cel+ink+wash+pearl+scroll;
  float froth=drawn>=1.?surge:mix(wind(q*21.78-vec2(t,1.3*t)),surge,drawn);
  float depth=v.y+.13*abs(v.x)+.36*(surge-.51)+.26*(eddy-.41);
  float bank=1.-smoothstep(.52,.996,abs(v.x)+.24*(chop-.41));
  float edge=1.-smoothstep(.42,1.,v.y);
  float distanceToEye=distance(wp,cameraPosition);
  float lace=1.-smoothstep(.018,.23,abs(eddy-.49+chop*.29));
  float bubble=smoothstep(.31,.71,.26*eddy+.49*chop+.25*froth);
  float drift=(1.-smoothstep(.1,.64,depth))*.79;
  float simplify=artQuality<.25?artMix:drawn;
  float mesh=simplify>=1.?lace*.74:mix(alveoli(q*2.24+vec2(eddy,1.35*surge)),lace*.74,simplify);
  float foamLine=mesh*(1.-smoothstep(32.,98.,distanceToEye));
  float a=bank*edge*min(1.,drift+.41*lace+.337*bubble+.11*v.z+.37*foamLine);
  a*=smoothstep(0.,.23,v.y+.09);
  if(cuff>.5){
    float crest=1.-smoothstep(.14,.69,depth);
    a=edge*smoothstep(.03,.24,v.y)*min(.96,.29+.49*crest+.43*foamLine+.46*bubble);
  }
  // Leave gaps between ink rings and retain broad flat tongues of white
  // around the base of the cel sheet. Painted surfaces skip Voronoi cells.
  float crest=depth+.09*(surge-.5);
  float width=clamp(footprint,.028,.19);
  float ring=1.-smoothstep(.033,.067+width,abs(crest-.33));
  float stripe=1.-smoothstep(.017,.034+width,abs(crest-.678));
  float white=clamp(.43*lace+.57*bubble+.44*v.z+.14*eddy+.43*foamLine,0.,1.);
  white=mix(white,.78*(1.-smoothstep(.26,.51,crest))+.41*v.z+.25*stripe,cel);
  white=mix(white,.88*ring+.61*stripe+.2*v.z,ink);
  white=mix(white,.61*surge+.31*(1.-crest)+.21*ring,wash);
  white=mix(white,.519*bubble+.481*(1.-smoothstep(.19,.66,crest))+.214*ring,pearl);
  white=mix(white,.653*drift+.581*stripe+.374*ring+.152*surge,scroll);
  vec3 result=mix(vec3(.21,.569,.578),vec3(.944,.992,.99),white);
  float film=artWeight(2.),photo=artWeight(5.);
  float cloud=film+photo>0.?sunlightAt(wp):1.;
  vec3 shade=mix(ambientTint,highTint,mix(.77,.21+.65*cloud,film+photo));
  result*=shade;
  result+=vec3(.028,.036,.05);
  vec3 eye=(cameraPosition-wp)/max(distanceToEye,.0001);
  float back=smoothstep(-.11,.93,dot(-eye,sunDir))*cloud;
  result=cascadeWater(result,shade,vec4(white,.51*surge+.49*eddy,
    max(foamLine,.68*lace+.32*chop),.61*surge+.39*froth),vec4(1.-abs(eye.y),.31*back*foamLine,back,footprint),0.);
  a=mix(a,smoothstep(.21-width,.31+width,a)*.82*edge,cel);
  a=mix(a,edge*bank*min(1.,.09+.42*ring+.49*stripe+.21*drift),ink);
  a=mix(a,.78*a+.14*edge*ring,wash);
  a=mix(a,min(.979,a*.861+bank*edge*(.251*ring+.19*stripe*surge)),pearl);
  a=mix(a,bank*edge*min(.96,.18*drift+(.31+.64*eddy)*(ring+.867*stripe)),scroll);
  gl_FragColor=vec4(aerial(result,wp,distanceToEye),a);
}`

const sprayVertex=`
uniform float clockSec;
uniform float breeze;
uniform float windStrength;
attribute vec4 meta;
attribute vec3 velocity;
varying vec2 coords;
varying vec4 particle;
varying vec3 wp;
void main(){
  float age=fract(clockSec/meta.x+meta.y);
  float kind=meta.w;
  if(kind>4.5)age=min(1.,4.22*age);
  vec3 offset=velocity*age;
  if(kind<.5)offset.y=velocity.y*4.*age*(1.-age);
  if(kind>4.5)offset.y*=age;
  else if(kind>3.5)offset.y*=3.9*(1.-age);
  else if(kind>2.5)offset.y*=age;
  // The finest drops hang in the crosswind. Liquid foam on the surface
  // follows the current and retains its contact with the landing.
  float drift=kind<.5?.116:kind<1.5?1.54:kind<2.5?0.:kind<3.5?.24:kind<4.5?.43:0.;
  float gust=.83+.29*sin(breeze*1.66+position.y*.37+position.z*.82);
  offset.xz+=vec2(1.,.41)*gust*windStrength*drift*age*age;
  wp=position+offset;
  vec4 mv=viewMatrix*vec4(wp,1.);
  float size=meta.z;
  if(kind>.5)size*=.61+age*.87;
  if(kind>4.5){
    mv.xy+=uv*size*vec2(.82,1.43)*(1.-step(.998,age));
  } else if(kind>3.5) {
    mv.xy+=uv*size*vec2(1.,.591);
  } else if(kind>2.5) {
    mv.xy+=uv*size*vec2(.39,1.5+age*1.61);
  } else if(kind>1.5) {
    mv+=viewMatrix*vec4(uv.x*size,0.,uv.y*size*.75,0.);
  } else {
    mv.xy+=uv*size*vec2(1.,kind<.5?1.5:.91);
  }
  // Evaluate the scattering angle across the full mist sheet. The centre
  // of an individual billboard is too coarse for a narrow sunbow.
  if((kind>.5&&kind<1.5)||(kind>3.5&&kind<4.5))wp=cameraPosition+mv.xyz*mat3(viewMatrix);
  particle=vec4(age,kind,meta.y,meta.z);
  coords=uv;
  gl_Position=projectionMatrix*mv;
}`
const sprayFragment=light+cascadeSpray+`
varying vec2 coords;
varying vec4 particle;
varying vec3 wp;
void main() {
  if(mirrorPass>.5 && wp.y< -3.06) discard;
  float r=dot(coords,coords);
  if(r>1.)discard;
  float age=particle.x;
  float kind=particle.y;
  float seed=particle.z*63.;
  float fade=smoothstep(.0,.165,age)*(1.-smoothstep(.55,1.,age));
  float alpha=1.-smoothstep(.52,1.,r);
  vec3 tint=vec3(.948,1.,1.);
  if(kind>4.5){
    tint=mix(vec3(.33,.695,.756),tint,1.-r*.74);
  }else if(kind>3.5) {
    vec2 billow=coords*3.5+vec2(seed-age*1.97,-age*3.4);
    float curl=wind(billow+wind(billow.yx*2.5));
    float spray=wind(billow*3.75+vec2(.0,age*3.1));
    alpha=smoothstep(.41,.85,curl+.21*spray+.24*(1.-r))*pow(1.-r,1.35)*.6;
  } else if(kind>2.5) {
    alpha*=.52;
  } else if(kind>1.5) {
    float froth=wind(coords*4.+seed);
    alpha*=.43+.56*smoothstep(.14,.68,froth);
    tint=mix(vec3(.54,.77,.78),tint,froth*.79+.19);
  } else if(kind>.5){
    float fluffy=wind(coords*2.8+vec2(seed,age*2.27));
    alpha=pow(1.-r,1.76)*(.155+.21*fluffy);
  }
  float back=0.;
  tint*=mix(ambientTint,highTint,.77);
  if((kind>.5&&kind<1.5)||(kind>3.5&&kind<4.5)){
    // Dispersion on the anti-solar side of the mist. The narrow colour
    // bands follow the eye and sun, fading away as clouds cover the sun.
    vec3 eye=(cameraPosition-wp)/max(.0001,distance(cameraPosition,wp));
    float cosine=dot(eye,sunDir);
    vec3 band=vec3(1.)-smoothstep(vec3(.002),vec3(.017),abs(vec3(cosine)-vec3(.736,.748,.761)));
    float clear=smoothstep(.09,.33,sunDir.y)*(1.-cloudCover)*(1.-mist)*(1.-night);
    float physical=artWeight(2.)+artWeight(5.);
    float lightAtMist=physical>0.?sunlightAt(wp):1.;
    float aperture=mix(1.,lightAtMist,physical);
    back=smoothstep(-.29,.98,-cosine)*aperture;
    tint*=mix(vec3(1.),vec3(.65+.43*aperture),physical);
    clear*=aperture*(1.-artWeight(1.)-artWeight(3.)-.79*artWeight(4.)-artWeight(6.)-artWeight(7.));
    tint+=clear*(band*.33-.086*max(max(band.r,band.g),band.b));
    alpha*=1.+.16*rain+.105*mist;
  }
  cascadeMist(tint,alpha,kind,r,particle.z,back);
  gl_FragColor=vec4(aerial(tint,wp,distance(wp,cameraPosition)),alpha*fade);
}`

export function flowingWater(city:City,g:Build){
  const rng=random(574231)
  const gust=random(748622)
  const verts:number[]=[],uv:number[]=[],flow:number[]=[],channel:number[]=[],ix:number[]=[]
  const centers:number[]=[],corners:number[]=[],meta:number[]=[],motion:number[]=[],faces:number[]=[]
  const surface:number[]=[],wash:number[]=[],surfaceUV:number[]=[],impactIndex:number[]=[]
  function particle(pos:Pt,vel:Pt,life:number,size:number,kind:number,frame=g,phase=kind>3.5?gust():rng()){
    const first=centers.length/3,p=frame.p(...pos)
    for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      centers.push(...p)
      corners.push(a,b)
      motion.push(frame.c*vel[0]+frame.s*vel[2],vel[1],frame.c*vel[2]-frame.s*vel[0])
      meta.push(life,phase,size,kind)
    }
    faces.push(first,first+1,first+2,first,first+2,first+3)
  }
  function curtain(x:number,lip:number,top:number,bottom:number,length:number,throat:number,back:number,dx=0){
    const phase=rng()*31.4
    const height=top-bottom+.14
    const flight=Math.sqrt(2*height/9.81)
    const cols=Math.ceil((throat>5?6.4:4.23)*throat)+4,rows=throat>5?34:25,head=Math.ceil(back*1.44)
    const dividers=spillStones.filter(stone=>stone[2]===top&&throat>5)
    for(let j=-head;j<=rows;j++){
      const t=j<0?0:j/rows,z0=j<0?back*j/head:t*length
      const shift=dx*t+.162*sin(1.7*t+phase)
      const w=throat*(1+.14*t+.07*t*t-.14*sin(t*3.35))
      const flood=throat>5&&j<0?Math.min(1,-j*.59):0
      for(let i=0;i<=cols;i++){
        const p=i*2/cols-1
        const u=throat*p*.5
        const noise=.155*sin(2.93*u+phase)+.083*sin(5.6*u+t*5.7+phase)
        const a=i===0||i===cols?.09*sin(t*23.+p*5.):0
        let xx=x+shift+(w*.5+flood*1.18)*p+a
        let chop=0,split=0,peel=0
        for(const [bx,bz,,rx,rz]of dividers){
          // Water rises ahead of an obstacle, then fans out to either side.
          // Use source coordinates downstream to keep the two ribbons joined.
          const across=(x+u-bx)/rx,down=(lip+z0-bz)/rz
          const bow=(1-smooth(.45,1.93,abs(across)))*(1-smooth(.39,1.65,abs(down)))
          const tail=smooth(-.83,.28,down)*(1-smooth(.21,1.85,abs(across)))*(1-smooth(1.5,8.4,down*.59))
          chop=max(chop,bow)
          split=max(split,tail*(1-smooth(.05,.97,abs(across))))
          peel+=Math.tanh(across*1.45)*rx*(.46*bow+.36*tail)
        }
        xx+=peel
        const yy=top-height*t*t+.093*sin(u*1.5+phase+t)+noise*.41
          -flood*(.092+.33*Math.pow(Math.abs(p),16))
        const zz=lip+z0+noise+.23*sin(u*1.18+phase+t*3.3)+.042*sin(t*16+u)
        const k=verts.length/3
        verts.push(...g.p(xx,yy+chop*.077,zz-.183*split))
        uv.push(u,flight*z0/length)
        flow.push(p,j<0?j*.085:t,phase,throat<2?1:0)
        channel.push(chop,split)
        if(i>0&&j>-head)ix.push(k-cols-2,k-1,k,k,k-cols-1,k-cols-2)
      }
    }
    // Aerosol, ballistic droplets and patches of foam travel at different speeds.
    const scale=max(.33,Math.min(1,throat*.139))
    const landing=lip+length
    const count=throat>5?39:8,sections=throat>5?17:8
    for(let j=0;j<=sections;j++){
      const t=j/sections
      for(let i=0;i<=count;i++){
        const k=surface.length/3
        const u=i/count*2-1
        const xx=x+dx+u*throat*(.732+.221*t)
        const zz=landing+scale*(t*5.34-.86-u*u*1.28*t)+.16*sin(xx*2.9+phase)
        surface.push(...g.p(xx,bottom+(bottom===WATER?.025:.108),zz))
        surfaceUV.push(u,t)
        wash.push(throat,phase,scale)
        if(j>0&&i>0)impactIndex.push(k-count-2,k-1,k,k,k-count-1,k-count-2)
      }
    }
    for(let i=0;i<7+throat*5;i++){
      const side=i%2===0?1:-1
      const edge=i%3===0?side*(.48+.049*rng()):rng()-.5
      const p:Pt=[x+edge*throat,top,lip]
      particle(p,[dx+edge*(throat*.22+.8*rng()),-height,length*(1.04+.19*rng())],
        flight*(.97+rng()*.09),.025+.041*rng(),3)
    }
    for(let i=0;i<throat*15;i++){
      const x0=x+dx+(rng()-.5)*throat*1.24
      const h=(.09+rng()**2*2.18)*scale
      const p:Pt=[x0,bottom+.103,landing+(rng()-.28)*1.37*scale]
      particle(p,[(rng()-.5)*3.3*scale,h,(.28+2.8*rng())*scale],
        2*Math.sqrt(2*h/9.81),(.011+.052*rng())*scale,0)
    }
    for(let i=0;i<5+throat*4;i++){
      const p:Pt=[x+dx+(rng()-.5)*throat*1.2,bottom+.16,landing+(rng()-.43)*1.7*scale]
      particle(p,[(rng()-.5)*4*scale,(.97+3.23*rng())*scale,1.74*scale],1.9+rng()*1.6,(1.22+rng()*1.68)*scale,1)
    }
    for(let i=0;i<5+throat*7;i++){
      const p:Pt=[x+dx+(rng()-.5)*throat*1.24,bottom+.115+.097*rng(),landing+(rng()-.57)*1.53*scale]
      particle(p,[(rng()-.5)*3.2*scale,.011,(1+3.4*rng())*scale],1.75+rng()*1.28,(.37+.63*rng())*scale,2)
    }
    for(let i=0;i<throat*5;i++){
      const u=(i/(throat*5)-.5)*1.23
      const p:Pt=[x+dx+u*throat,bottom+.11,landing+.51*scale+gust()*.26]
      particle(p,[(gust()-.5)*.57,.17+scale*.39*gust(),.77*scale],.65+.73*gust(),
        (.64+.63*gust())*scale,4)
    }
  }
  curtain(0,-6.9,ledge,WATER,6.9,10.7,12.3,.37)
  curtain(-6.81,-7.7,ledge,WATER,6.39,1.68,8.6,-.59)
  curtain(6.28,-7.5,ledge,WATER,4.83,.89,8.5,.71)
  curtain(.38,-22,basin,ledge,5.8,11.73,9.9,-.82)
  curtain(6.81,-22.7,basin,ledge,5.89,1.36,6.8,-.71)
  curtain(-.62,-35.2,spring,basin,6.2,7.7,7.1,.97)
  curtain(-5.52,-6.88,ledge,WATER,7.42,.492,2.33,-1.07)
  curtain(5.72,-7.17,ledge,WATER,6.74,.662,2.45,.44)
  curtain(-5.984,-22.38,basin,ledge,5.47,.623,3.15,-.876)
  curtain(3.36,-35.28,spring,basin,6.03,.536,3.04,.452)

  // U-shaped wakes at individual rocks. Finger-like lobes run farther
  // downstream than the breaking wave on the upstream face.
  const whirl=random(108283)
  for(const [x,z,y,rx,rz,h]of spillStones){
    const phase=TAU*whirl()
    const sections=10,arcs=33
    for(let j=0;j<=sections;j++)for(let i=0;i<=arcs;i++){
      const t=j/sections,a=TAU*i/arcs,c=cos(a),s=sin(a)
      const r=.49+.163*sin(3*a+phase)+t*(1.378+.236*cos(5*a+phase))
      const side=c*rx*r
      const fore=s*rz*r+.155*t+.651*max(0,s)*t*t
      const cy=.063+.115*(1-t)+.038*sin(c*3.1+s*2.2+phase)
      const k=surface.length/3
      surface.push(...g.p(x+side,y+cy,z+fore))
      surfaceUV.push(c,t)
      wash.push(rx,phase,-min(1,.56+rx*.47))
      if(i>0&&j>0)impactIndex.push(k-arcs-2,k-1,k,k,k-arcs-1,k-arcs-2)
    }
    for(let i=0;i<33;i++){
      const a=TAU*whirl(),s=sin(a),c=cos(a),period=.29+.461*whirl()
      const origin:Pt=[x+c*.84*rx,y+.088,z+s*.744*rz]
      const rise=(.19+.67*whirl()**2)*h
      particle(origin,[c*rx*(.66+whirl()),rise,1.26*rz+.31*whirl()],period,.019+.023*whirl(),0)
      if(i%6===0)particle(origin,[c*.26,.06,.64],period+.312,.123+.27*whirl(),2)
    }
  }
  // The lower basin is wider than its incoming sheet. Short curtains of
  // drift break across the scree at both ends and cling to the wet rock.
  for(const [x,y,z,length,r] of [
    [-6.6,WATER,.34,3.64,1.27],[6.99,WATER,.35,3.18,1.12],
    [-6.42,ledge,-16.37,2.93,.83],[5.94,ledge,-15.97,3.86,.93],
    [-3.59,basin,-28.74,2.72,.96],[3.72,basin,-28.83,3.55,.86]
  ]){
    const side=x>0?1:-1
    for(let i=0;i<63;i++){
      const p:Pt=[x-side*.48*whirl(),y+.14,z+(whirl()-.5)*length]
      const h=(.134+whirl()**2*1.56)*r
      particle(p,[side*(.169+1.31*whirl())*r,h,(.76+whirl())*r],
        2*Math.sqrt(2*h/9.81),(.019+.053*whirl())*r,0)
      if(i%3===0)particle(p,[side*.55,.27+.6*whirl(),.865],.88+.642*whirl(),(.34+.599*whirl())*r,4)
      if(i%6===0)particle(p,[side*(.38+whirl()),.62+1.43*whirl(),1.81*r],2.6+whirl(),1.236*r,1)
    }
  }
  // Each cup reaches the same angle at a fixed interval. A droplet starts
  // at its actual rim, retaining tangential speed as it falls into the tray.
  // Both the splash and discharge share the existing spray draw call.
  const axle=wheelFrame(city.g),jitter=random(601872),drops=lite?14:28
  const speed=TAU/(wheel.cups*wheel.period),flight=wheel.period/4.22
  for(let i=0;i<drops;i++){
    const time=.608*i/drops,theta=speed*time
    const x=3.005*sin(theta)-.216*cos(theta),y=3.005*cos(theta)+.216*sin(theta)
    particle([x,y,-.408],[y*speed*flight,-4.905*flight*flight,-.211],wheel.period,.019+.012*jitter(),5,axle,1-time/wheel.period)
    const rise=.037+.223*jitter()
    particle([-.93+.73*jitter(),WATER+.012-wheel.y,(jitter()-.5)*.46],
      [-.084-.397*jitter(),rise,(jitter()-.5)*.17],2*Math.sqrt(2*rise/9.81),.017+.022*jitter(),0,axle,jitter())
  }
  const attr=(data:number[],size:number)=>new T.Float32BufferAttribute(data,size)
  const sheet=new T.BufferGeometry(),foam=new T.BufferGeometry()
  sheet.setAttribute('position',attr(verts,3))
  sheet.setAttribute('uv',attr(uv,2))
  sheet.setAttribute('flow',attr(flow,4))
  sheet.setAttribute('channel',attr(channel,2))
  sheet.setIndex(ix)
  foam.setAttribute('position',attr(centers,3))
  foam.setAttribute('uv',attr(corners,2))
  foam.setAttribute('meta',attr(meta,4))
  foam.setAttribute('velocity',attr(motion,3))
  foam.setIndex(faces)
  foam.computeBoundingSphere()
  foam.boundingSphere!.radius+=7
  const uniforms=city.studio.u
  const water=new T.Mesh(sheet,new T.ShaderMaterial({
    uniforms,vertexShader:waterVertex,fragmentShader:waterFragment,side:T.DoubleSide,
    transparent:true,forceSinglePass:true
  }))
  water.name='三叠泉'
  water.renderOrder=4
  const lace=new T.BufferGeometry()
  lace.setAttribute('position',attr(surface,3))
  lace.setAttribute('uv',attr(surfaceUV,2))
  lace.setAttribute('mat',attr(wash,3))
  lace.setIndex(impactIndex)
  const eddies=new T.Mesh(lace,new T.ShaderMaterial({
    uniforms,vertexShader:impactVertex,fragmentShader:impactFragment,transparent:true,
    depthWrite:false,side:T.DoubleSide,forceSinglePass:true
  }))
  eddies.name='跌水回波'
  eddies.renderOrder=9
  const spray=new T.Mesh(foam,new T.ShaderMaterial({
    uniforms,vertexShader:sprayVertex,fragmentShader:sprayFragment,transparent:true,depthWrite:false,
    side:T.DoubleSide,forceSinglePass:true
  }))
  spray.name='飞溅的水雾'
  spray.renderOrder=12
  city.dynamic.add(water,eddies,spray)
  city.studio.prepareEffect?.('falls',new T.Mesh(sheet,[water.material,eddies.material,spray.material]))
}
