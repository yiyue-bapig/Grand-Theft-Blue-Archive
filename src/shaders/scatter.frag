#include <common>
#include <packing>
varying vec2 vUv;
uniform vec3 sunDir;
uniform vec3 sunTone;
uniform vec3 eye;
uniform float night;
uniform float blackout;
uniform float dusk;
uniform float rain;
uniform float mist;
uniform float roomEnclosure;
uniform float cloudCover;
uniform float artStyle;
uniform float artMix;
uniform float artQuality;
uniform sampler2D windNoise;
uniform float breeze;
uniform float cloudPhase;
uniform vec2 shadeCentre;
uniform sampler2D nearMap;
uniform sampler2D farMap;
uniform sampler2D depths;
uniform mat4 worldMatrix;
uniform mat4 closeShadow;
uniform mat4 fieldShadow;
uniform vec2 tangent;
uniform vec2 clip;
uniform highp sampler3D irradiance;

float beamWeight(float id){return artStyle==id?artMix:0.;}
// The two samples are in a horizontal plane projected along the light.
// Use an explicit LOD even on silhouettes, where implicit mip gradients
// can depend on an unrelated building behind the current fragment.
// Keep in step with the other copy of this block (sky-style-check.mjs).
vec2 sunFootprint(vec3 p){
  return (p.xz-sunDir.xz*(p.y/max(.12,sunDir.y)))*.016+cloudPhase*vec2(.012,-.006);
}
float projectedBank(vec2 st){
  float sheet=textureLod(windNoise,st/256.,0.).r;
  float lobe=textureLod(windNoise,(st*2.31+vec2(3.41,7.11))/256.,0.).r;
  return sheet*.69+lobe*.31;
}
float cloudWindow(float field){
  return smoothstep(.358+.23*cloudCover,.526+.16*cloudCover,field);
}
float cloudTransmission(float field){
  float gap=smoothstep(.15+cloudCover*.24,.66+cloudCover*.18,field);
  float floorLight=.807-.396*cloudCover;
  float base=mix(floorLight,1.,gap);
  float value=base;
  if(artStyle==2.)value=mix(base,.214+.786*cloudWindow(field),artMix*(1.-.67*night));
  else if(artStyle==1.||artStyle==3.)value=mix(base,.96-.207*cloudCover,artMix);
  else if(artStyle==5.)value=mix(base,exp(-(1.-gap)*(.289+cloudCover*.656)),artMix);
  else if(artStyle==6.)value=mix(base,.916-.164*cloudCover+(.084+.136*cloudCover)*gap,artMix);
  else if(artStyle==7.)value=mix(base,.979-.23*cloudCover,artMix);
  return value;
}
float skyGap(vec3 p){
  return cloudTransmission(projectedBank(sunFootprint(p)));
}
// Scattering becomes more directional in clear light. A wet street
// broadens the lobe, while the visibility integral still carves out the
// silhouettes of trees and rooflines.
float beamPhase(float a,float g){
  float h=1.+g*g-2.*g*a;
  return (1.-g*g)/(h*sqrt(h));
}
float surfaceDepth(vec2 uv){
  float z=textureLod(depths,uv,0.).r;
  return clip.x*clip.y/(clip.y-z*(clip.y-clip.x));
}
float lightPath(vec3 nearQ,vec3 farQ){
  vec2 edge=abs(nearQ.xy-shadeCentre);
  float visibility=1.;
  if(max(edge.x,edge.y)<.40&&nearQ.z>.0&&nearQ.z<1.){
    visibility=step(nearQ.z-.00008,unpackRGBAToDepth(textureLod(nearMap,nearQ.xy,0.)));
  }else{
    vec2 a=abs(farQ.xy-.5);
    if(max(a.x,a.y)<=.498)visibility=step(farQ.z-.00015,unpackRGBAToDepth(textureLod(farMap,farQ.xy,0.)));
  }
  return visibility;
}
void main(){
  vec2 xy=vUv*2.-1.;
  vec3 way=vec3(xy*tangent,-1.);
  vec3 rd=mat3(worldMatrix)*normalize(way);
  float depth=surfaceDepth(vUv);
  if(roomEnclosure>=.999){
    gl_FragColor=vec4(0.,0.,0.,depth/(depth+10.));
    return;
  }
  float distanceAlongRay=depth*length(way);
  float cap=min(105.,distanceAlongRay);
  vec3 nearEye=(closeShadow*vec4(eye,1.)).xyz;
  vec3 farEye=(fieldShadow*vec4(eye,1.)).xyz;
  vec3 nearDir=(closeShadow*vec4(rd,0.)).xyz;
  vec3 farDir=(fieldShadow*vec4(rd,0.)).xyz;
  float cel=beamWeight(1.),film=beamWeight(2.),jade=beamWeight(3.);
  float wash=beamWeight(4.),photo=beamWeight(5.);
  float softSun=beamWeight(6.),scroll=beamWeight(7.);
  float angleCos=clamp(dot(rd,sunDir),-1.,1.),a=max(0.,angleCos);
  float phase=.098+.353*pow(a,3.5)+1.24*pow(a,18.);
  float g=.618+.057*film+.076*photo-.112*cel-.103*jade-.139*wash-.063*mist-.042*rain;
  g-=.047*softSun+.198*scroll;
  float forward=.063+beamPhase(angleCos,g)*(.126-.064*cel+.013*film-.019*photo);
  phase=mix(phase,forward,artMix);
  phase*=1.-.69*cel-.75*jade-.38*wash;
  // A broad warm shoulder catches the light outside the bright shaft;
  // on the scroll only a shallow veil of mist crosses the dark marks.
  phase=mix(phase,.081+.131*pow(a,3.)+.479*pow(a,22.),softSun);
  phase*=1.-.774*scroll;
  float extinction=.026+artMix*(.022*mist+.012*rain)+.006*photo-.007*film;
  extinction+=.004*softSun+.012*scroll;
  // Sample the projected cloud field only outside the march. Overcast
  // daylight changes the sun, never the light of a streetlamp.
  vec3 gaps=vec3(1.);
#ifdef COMPACT_BUILD
  bool sampleBanks=film>.001;
#else
  bool sampleBanks=artMix>.001&&cel+jade+scroll<.999;
#endif
  if(artQuality>.24&&sampleBanks){
    gaps.x=skyGap(eye+rd*(cap*.153));
    gaps.z=skyGap(eye+rd*(cap*.782));
    gaps.y=.5*(gaps.x+gaps.z);
#ifndef LITE_BUILD
    if(artQuality>.75&&film>.001)gaps.y=skyGap(eye+rd*(cap*.456));
#endif
    gaps=mix(vec3(1.),gaps,artMix);
  }
#ifndef COMPACT_BUILD
  else if(artQuality>.24&&cel+jade+scroll>=.999)gaps=vec3(cloudTransmission(.5));
#endif
  float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float lightSum=0.,haze=0.,headlight=0.;
  bool lamps=night+dusk>.08&&blackout<.5;
  bool headlights=driving>.5&&any(notEqual(lampStrength.xy,vec2(0.)));
  vec3 roadEye=vec3(0.),roadDir=vec3(0.);
  if(headlights){
    roadEye=(toVehicle*vec4(eye,1.)).xyz;
    roadDir=mat3(toVehicle)*rd;
  }
#ifdef LITE_BUILD
#ifdef COMPACT_BUILD
  // Narrow headlight cones still need the finer longitudinal spacing.
  // The same quadrature integrates the wider shafts in either mode.
  int count=headlights?16:12;
#else
  // Distance and integration weights below both use the same step count.
  const int count=16;
#endif
#else
  const int count=28;
#endif
  for(int i=0;i<count;i++){
    float f=(float(i)+noise)/float(count);
    float x=f*(.35+.65*f);
    float distance=cap*x;
    float weight=(.35+1.30*f)*cap/float(count);
    vec3 p=eye+rd*distance;
    float vis=lightPath(nearEye+nearDir*distance,farEye+farDir*distance);
    float lampWeight=0.,energy=0.;
    if(lamps&&distance<56.){
      vec3 s=(p.xzy+vec3(240.,192.,5.25))/vec3(480.,384.,48.);
      float valid=smoothstep(.0,.029,min(min(s.x,1.-s.x),min(min(s.y,1.-s.y),min(s.z,1.-s.z))));
      if(valid>0.){
        float aura=textureLod(irradiance,s,0.).a;
        lampWeight=valid*aura*aura;
      }
    }
    if(headlights&&distance<37.){
      vec3 local=roadEye+roadDir*distance;
      float ahead=local.z-headBulbs.z;
      if(ahead>.01&&ahead<headBulbs.w&&abs(local.y)<2.7&&abs(local.x)<8.){
        vec3 q=local-headBulbs.xyz;
        energy=reflectorBeam(q,vec4(1.,0.,0.,0.),false);
        q.x+=2.*headBulbs.x;
        energy+=reflectorBeam(q,vec4(0.,1.,0.,0.),false);
      }
    }
    // A fully occluded sample can still scatter a streetlamp or either
    // headlight. Only skip the vapour lookup when all three sources vanish.
    if(vis==0.&&lampWeight==0.&&energy==0.)continue;
    vec2 parcel=(p.xz+p.y*vec2(.39,-.22))*.116+vec2(.094,-.021)*breeze;
    float vapour=textureLod(windNoise,parcel/256.,0.).r;
    float density=(1.-smoothstep(.6,38.,p.y))*.84+.16;
    float low=1.-smoothstep(.76,12.,p.y);
    density*=.83+.34*vapour+low*mist*(.623+vapour*.713);
#ifdef LITE_BUILD
    float bankLight=mix(gaps.x,gaps.z,smoothstep(.153,.782,x));
#else
    float bankLight=mix(gaps.x,gaps.y,smoothstep(.153,.456,x))
                     +(gaps.z-gaps.y)*smoothstep(.456,.782,x);
#endif
    lightSum+=vis*weight*density*bankLight/(1.+distance*extinction);
    if(lampWeight!=0.)haze+=lampWeight*weight*density*(1.-smoothstep(35.,56.,distance));
    if(energy!=0.)headlight+=energy*weight*(.65+.35*vapour);
  }
  vec3 colour=vec3(1.,.924,.817)*sunTone;
  colour+=vec3(-.108,.032,.155)*cel+vec3(.118,.009,-.076)*film;
  colour+=vec3(.035,.042,-.085)*jade+vec3(.034,.021,.016)*wash;
  colour=mix(colour,sunTone,.82*photo);
  colour=mix(colour,mix(vec3(1.084,.912,.703),vec3(.694,.752,1.),night),softSun);
  colour=mix(colour,mix(vec3(.963,.934,.872),vec3(.725,.76,.801),night),scroll);
  vec3 beams=colour*phase*lightSum*(.00419+.00413*dusk)*(1.-.78*night);
  beams*=1.-.881*cloudCover*cloudCover;
  vec3 amber=vec3(1.,.494,.193)+vec3(-.036,.113,.125)*artMix;
  amber+=vec3(.036,-.032,-.064)*film+vec3(.012,.079,-.038)*jade;
  amber+=vec3(-.016,.081,.149)*photo;
  amber=mix(amber,vec3(1.046,.692,.41),softSun);
  amber=mix(amber,vec3(.787,.455,.334),scroll);
  vec3 head=vec3(.718,.852,1.)+vec3(.166,.078,-.047)*photo;
  head+=vec3(.162,.045,-.107)*(wash+jade);
  head=mix(head,vec3(.979,.938,.854),softSun+.71*scroll);
  beams+=amber*haze*(.0097*night+.0046*dusk)*(1.+rain*.258);
  beams+=head*headlight*(.0015+.0052*night+.0037*dusk+.0096*mist+.0052*rain);
  // Preserve channel ratios near bright lamps. Alpha is the depth gate for
  // the bilateral upsample, not a second multiplier for the air control.
  vec3 packedLight=beams*(2.5*(1.-roomEnclosure));
  float peak=max(packedLight.r,max(packedLight.g,packedLight.b));
  float excess=max(0.,peak-.68);
  packedLight*=1.-artMix*excess*excess/(max(.001,peak)*(.32+excess));
  gl_FragColor=vec4(min(vec3(1.),packedLight),depth/(depth+10.));
}
