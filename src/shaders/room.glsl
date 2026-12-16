// Fragment-local light transport for the inhabited shell. The two sides of
// a threshold can coexist in one batch. Neither camera nor player position
// is used to select a receiver's lights.
uniform int enclosureCount;
uniform vec4 enclosureCentre[9];
uniform vec4 enclosureAxes[9];
uniform float enclosureRow[9];
uniform highp sampler2D lampGrid;
uniform float ceilingRow;
uniform highp sampler2D ceilingDepth;
uniform mat4 ceilingMatrix;

int chamberRow;
vec3 chamberKey,chamberSky,chamberAmbient,chamberPeak,chamberUp,chamberSpill;
vec3 chamberSpot,chamberWarm,chamberPos;
vec3 chamberLocal,chamberWindow;
vec2 ceilingSlope;
vec4 chamberFrame;
vec4 chamberBounce;
float chamberHour,chamberDusk,chamberWet,chamberRain,chamberCloud,chamberFog,chamberSnow,chamberBay;
float chamberStrength,chamberReach,chamberPower;
vec4 indirectPlane(vec2 uv,int row){
  vec2 at=clamp(uv,0.,1.)*30.;
  ivec2 i=ivec2(min(at,vec2(29.)));
  int col=63+i.y*31+i.x;
  vec2 f=at-vec2(i);
  return mix(mix(texelFetch(lampGrid,ivec2(col,row),0),
                 texelFetch(lampGrid,ivec2(col+1,row),0),f.x),
             mix(texelFetch(lampGrid,ivec2(col+31,row),0),
                 texelFetch(lampGrid,ivec2(col+32,row),0),f.x),f.y);
}
void selectLighting(vec3 p,vec3 normal){
  chamberRow=-1;
  chamberPos=p;
  chamberKey=sunDir;
  chamberSky=horizon;
  chamberUp=zenith;
  chamberAmbient=ambientTint;
  chamberPeak=highTint;
  chamberHour=night;
  chamberDusk=dusk;
  chamberFog=mist;
  chamberCloud=cloudCover;
  chamberWet=wetness;
  chamberSnow=snow;
  chamberRain=rain;
  chamberStrength=1.;
  chamberPower=1.;
  chamberSpot=vec3(0.);
  chamberSpill=vec3(0.);
  chamberWarm=vec3(1.);
  chamberFrame=vec4(0.);
  chamberLocal=vec3(0.);
  chamberWindow=vec3(0.);
  chamberBay=0.;
  ceilingSlope=vec2(0.);
  chamberBounce=vec4(1.);
  chamberReach=0.;
  if(enclosureCount==0)return;
  vec4 axes=vec4(0.);
  vec3 localRoom=vec3(0.);
  for(int i=0;i<9;i++){
    if(i>=enclosureCount)break;
    vec4 cell=enclosureCentre[i];
    vec3 a=p-cell.xyz;
    if(a.y<-.092||a.y>cell.w+.039||max(abs(a.x),abs(a.z))>26.)continue;
    vec4 axis=enclosureAxes[i];
    vec2 q=mat2(axis.z,axis.w,-axis.w,axis.z)*a.xz;
    vec2 b=abs(q)-abs(axis.xy);
    if(max(b.x,b.y)>.036)continue;
    if(axis.x<0.&&(abs(q.x)+abs(q.y))*.70710678>axis.y+.036)continue;
    chamberRow=int(enclosureRow[i]);
    axes=axis;
    localRoom=vec3(q.x,a.y,q.y);
    break;
  }
  if(chamberRow<0)return;
  int r=chamberRow;
  vec4 scheme=texelFetch(lampGrid,ivec2(0,r),0);
  vec4 openings=texelFetch(lampGrid,ivec2(1,r),0);
  vec2 scale=abs(axes.xy);
  chamberFrame=axes;
  // The upward shadow camera axis is minus local Z. Convert receiver
  // slope into shadow depth per unit UV before testing neighbours.
  vec2 facingRoom=mat2(axes.z,axes.w,-axes.w,axes.z)*normal.xz;
  ceilingSlope=facingRoom*vec2(1.,-1.)*scale*2.*abs(ceilingMatrix[1].z)*
    smoothstep(.28,.63,normal.y)/max(.28,normal.y);
  vec2 uv=localRoom.xz/scale*.5+.5;
  vec2 edges=scale-abs(localRoom.xz);
  vec4 low=indirectPlane(uv,r);
  vec4 high=indirectPlane(uv,r+1);
  vec4 bounce=mix(low,high,smoothstep(.13,2.21,localRoom.y));
  float frame=min(edges.x,edges.y);
  float foot=(1.-abs(normal.y))*(1.-smoothstep(.0,.54,localRoom.y));
  float joint=(1.-smoothstep(0.,.87,frame))*max(.25,normal.y);
  bounce.a*=1.-.138*foot-.172*joint;
  float windowGap=openings.x>0.?edges.x:scale.y-localRoom.z;
  if(axes.x<0.)windowGap=min(frame,scale.y-dot(abs(localRoom.xz),vec2(.70710678)));
  float day=max(.035,1.-.947*night-.48*dusk)*(1.-.45*cloudCover);
  float windowWeight=day*abs(openings.x)*(.14+.86*exp(-max(0.,windowGap)*.45));
  // Diffuse light comes through the two actual side bays. A wide cone
  // softens their edges farther into the room. Never project the sun map.
  float spread=1.+.39*windowGap;
  if(openings.w>0.){
    vec2 dist=abs(vec2(abs(localRoom.z)-openings.w,localRoom.y-1.97));
    vec2 clear=1.-smoothstep(vec2(1.1,.73),vec2(1.52,1.1)+spread,dist);
    windowWeight*=.23+.77*clear.x*clear.y;
    chamberLocal=localRoom;
    chamberBay=openings.w;
  }
  float entrance=(1.-smoothstep(.71,2.4,abs(localRoom.x)))*(1.-smoothstep(0.,2.6,scale.y-localRoom.z));
  windowWeight+=day*entrance*.31*step(.01,abs(openings.x));
  vec3 skylight=mix(vec3(.86,.937,1.),vec3(1.,.798,.599),dusk);
  skylight=mix(skylight,vec3(.62,.76,.88),rain*.57);
  chamberWindow=skylight*day*abs(openings.x);
  float electric=1.-blackout;
  vec3 fixtures=vec3(0.),vectorSum=vec3(0.);
  float pool=0.;
  for(int i=0;i<12;i++){
    if(i>=int(openings.y))break;
    vec4 bulb=texelFetch(lampGrid,ivec2(2+i*2,r),0);
    vec4 source=texelFetch(lampGrid,ivec2(3+i*2,r),0);
    vec3 tint=source.rgb;
    vec3 offset=bulb.xyz-localRoom;
    vec3 toward=vec3(offset.x*axes.z+offset.z*axes.w,offset.y,offset.z*axes.z-offset.x*axes.w);
    float range=dot(toward,toward);
    vec3 l=toward*inversesqrt(.013+range);
    float rel=bulb.w/(1.+range*.20);
    // Slow display washes and hearth light are local to the fixtures.
    // Power cuts leave a small warm pool at the staffed counters.
    if(source.a>2.5){
      chamberSpill+=tint*blackout*rel*.92;
    }else if(source.a>1.5){
      rel*=.94+.13*sin(clockSec*2.24+bulb.x*3.);
    }else if(source.a>.5){
      rel*=1.+.118*sin(clockSec*6.13)+.071*sin(clockSec*10.28+bulb.z);
      chamberSpill+=tint*rel*(.33+.65*blackout);
    }
    float facing=clamp(.28+.72*dot(normal,l),.03,1.);
    float beam=rel*(.35+.65*max(0.,l.y));
    fixtures+=tint*rel*facing;
    // Light from the actual game panels washes across the carpet. A
    // horizontal screen radiates towards a player in front of it and
    // leaves a dark band immediately behind each machine.
    if(openings.z>.5){
      float coverage=(1.-smoothstep(0.,.8,-offset.y-1.88))*
        (.31+.69*smoothstep(-.61,.86,-offset.z));
      chamberSpill+=tint*tint*electric*rel*rel*facing*coverage;
    }else if(bulb.y<2.4){
      chamberSpill+=tint*electric*rel*rel*facing*.263;
    }
    vectorSum+=l*beam*rel;
    pool+=beam;
  }
  // A large emitter above the play area and the nearest practicals form
  // a continuous key. It cannot follow the sun or flip between two bulbs.
  vec3 fixedKey=vec3(.29*axes.z+.34*axes.w,.9,.34*axes.z-.29*axes.w);
  chamberKey=normalize(fixedKey+vec3(vectorSum.x,max(-.52,vectorSum.y),vectorSum.z)*.93);
  float keyEnergy=clamp(.37+.42*pool,.32,1.17);
  vec3 lamp=mix(scheme.rgb,vec3(1.),.25);
  vec3 spill=fixtures/(1.+.79*pool);
  float access=mix(1.,bounce.a,.75);
  vec3 bounceHue=mix(vec3(.56,.581,.615),vec3(.805,.736,.651),scheme.r-scheme.b+.16);
  vec3 diffuse=lamp*vec3(.328,.359,.425)+bounce.rgb*.351+bounceHue*.113;
  chamberAmbient=(diffuse+spill*.129)*scheme.a*electric*access+skylight*windowWeight*.365;
  chamberPeak=(lamp*(.683+.318*keyEnergy)+.142*spill)*scheme.a*electric+skylight*windowWeight*.229;
  chamberAmbient+=vec3(.159,.202,.294)*blackout;
  chamberAmbient+=min(chamberSpill,vec3(1.))*blackout*.18;
  chamberPeak+=vec3(.32,.389,.5)*blackout;
  chamberSky=chamberAmbient*.78;
  chamberUp=mix(chamberAmbient,chamberPeak,.37);
  chamberHour=.072+.067*night+.236*openings.z+.71*blackout;
  chamberDusk=0.;
  chamberWet=0.;
  chamberSnow=0.;
  chamberRain=0.;
  chamberCloud=0.;
  chamberFog=0.;
  chamberStrength=clamp(.485+.276*keyEnergy+.135*windowWeight,.41,.89);
  chamberReach=windowWeight;
  chamberPower=electric;
  chamberSpot=spill*electric;
  chamberWarm=scheme.rgb;
  chamberBounce=bounce;
}
vec3 indoorReflection(vec3 d,float lod){
  float top=smoothstep(-.05,.67,d.y);
  float soften=clamp(lod*.125,0.,1.);
  vec3 base=mix(chamberAmbient*.37,chamberPeak*.73,top);
  float glint=smoothstep(.84-.14*soften,.989,dot(d,chamberKey));
  float row=smoothstep(.48,.68,d.y)*(1.-smoothstep(.72,.93,d.y));
  vec3 reflected=base+(glint*.53+row*.15)*(1.-.73*soften)*chamberPeak*chamberPower;
  // Project the reflected view ray onto the matching wall, so panes
  // slide across polished counters but never appear on the wrong wall.
  if(chamberBay>0.){
    vec2 v=mat2(chamberFrame.z,chamberFrame.w,-chamberFrame.w,chamberFrame.z)*d.xz;
    float run=(abs(chamberFrame.x)-sign(v.x)*chamberLocal.x)/max(.005,abs(v.x));
    vec2 pane=chamberLocal.zy+run*vec2(v.y,d.y);
    vec2 edge=abs(vec2(abs(pane.x)-chamberBay,pane.y-1.97));
    float rough=.07+soften*(.39+.096*run);
    vec2 fade=1.-smoothstep(vec2(1.5,1.04)-rough,vec2(1.5,1.04)+rough,edge);
    reflected+=chamberWindow*fade.x*fade.y*(1.-.78*soften)*(.94/(1.+.016*run*run));
  }
  return reflected;
}
vec3 interiorFinish(vec3 c,vec3 n,vec3 v,float specular,bool glow){
  if(chamberRow<0)return c;
  vec3 tint=chamberWarm;
  float light=mix(.735,1.,chamberPower);
  float ink=artWeight(7.);
  vec3 fill=chamberSpot*mix(vec3(1.),tint,.28);
  fill=mix(fill,vec3(dot(fill,vec3(.299,.587,.114))),ink*.91);
  vec3 result=c*light*(.977+.175*fill);
  vec3 pool=chamberSpill/(1.+chamberSpill);
  pool=mix(pool,vec3(dot(pool,vec3(.299,.587,.114))),ink*.92);
  result+=pool*(.065+.197*c);
  if(glow)return result+chamberPower*(c*.291+tint*.14);
  if(specular<=0.)return result;
  vec3 facet=reflect(-v,n);
  float shine=smoothstep(.881,.998,dot(facet,chamberKey));
  result+=specular*indoorReflection(facet,1.)*(.14+.32*shine)*(.35+.65*artMirror)*(1.-.87*ink);
  return result;
}
// Material functions consume these per-fragment values in place of the
// exterior light uniforms. Sky and water compile without the room program.
#define sunDir chamberKey
#define ambientTint chamberAmbient
#define highTint chamberPeak
#define horizon chamberSky
#define zenith chamberUp
#define night chamberHour
#define dusk chamberDusk
#define cloudCover chamberCloud
#define wetness chamberWet
#define rain chamberRain
#define mist chamberFog
#define snow chamberSnow
