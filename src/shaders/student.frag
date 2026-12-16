#include <portrait_style>
uniform sampler2D portraits;
uniform vec2 streetCoverage;
varying vec3 wN,wP,base,local;
varying vec3 headX,headY,headZ;
varying vec3 restPoint;
varying float phase;
flat varying int tag;
vec2 eyeShift(float id){
  float glance=clockSec*.65+phase+id;
  float q=floor(glance);
  float gaze=mix(sin(q*4.58),sin((q+1.)*4.58),smoothstep(.36,.44,fract(glance)));
  return vec2(.0063*gaze+.0014*sin(phase+clockSec*3.11),.0026*sin(phase*.78+clockSec*1.53))
    -.024*streetExpression.zw;
}
// Student expressions are laid out on a neutral head using metres. The
// mouth is a single contour, so closing it cannot leave a second lip or
// isolated dark marks at the corners. Cover subpixel strokes continuously.
vec3 mouthPaint(vec3 colour,vec2 xy,float role){
  float smile=clamp(streetMood.x,0.,1.);
  float startle=clamp(streetMood.y,0.,1.);
  float worry=clamp(streetMood.z,0.,1.);
  float talk=clamp(streetMood.w,0.,1.);
  float tension=clamp(max(streetExpression.x,streetExpression.y),0.,1.);
  float neutral=role==0.?-.00046:role==1.?.00125:role==2.?-.00031:.00086;
  float curve=neutral*(1.-worry)+.00376*smile-.00223*worry-.00124*tension;
  float width=(role==2.?.00918:role==0.?.0108:.01175)+.00441*smile+.00094*talk-.00561*startle;
  vec2 q=xy-vec2(0.,1.271);
  float u=q.x/max(width,.0048);
  float x=clamp(u,-1.,1.);
  float arch=curve*(x*x-.36)+(role==3.?.00091*x:0.);
  float aa=clamp(.585*length(fwidth(q)),.00016,.0063);
  float ends=1.-smoothstep(.71,1.,abs(x));
  float amount=max(.00519*startle,.00622*talk)*(1.-.64*tension);
  float open=amount*pow(max(0.,1.-x*x),mix(.784,.552,startle));
  float centre=q.y-arch+.251*open;
  float stroke=(.00031+.00039*ends)*(1.-.31*talk);
  float sd=length(vec2(max(0.,abs(q.x)-width),max(0.,abs(centre)-open)))-stroke;
  float cover=(1.-smoothstep(-aa,aa,sd))*clamp((stroke+open)*1.82/aa,.135,1.);
  vec3 lip=mix(vec3(.53,.242,.281),vec3(.563,.278,.284),smile);
  vec3 inside=mix(vec3(.459,.157,.201),vec3(.832,.382,.406),
      1.-smoothstep(-.00217,.00028,centre+.00063*x*x));
  float teeth=(1.-smoothstep(.00023,.00092,abs(centre-open*.6)))*smoothstep(.0025,.0056,open);
  inside=mix(inside,vec3(.997,.906,.863),teeth*(.176+.76*smile));
  lip=mix(lip,inside,smoothstep(.00052,.0026,open));
  return mix(colour,lip,cover*.962);
}
// Skin and iris paintings occupy matching columns of the two-row atlas.
vec2 portraitTile(int id){return vec2(float(id-8),0.);}
// A circular source maps to a convex, slightly taller patch on each cornea.
// The two eyes look in the same direction and share the same sky highlight.
vec3 cornea(vec2 xy,int id,vec3 sclera,vec3 view,float sun){
  vec2 glance=clamp(eyeShift(float(id))*.255,vec2(-.006,-.0049),vec2(.006,.0049));
  vec2 q=vec2(xy.x-sign(xy.x)*.054,1.336-xy.y)+glance;
  float focus=1.-.056*clamp(streetMood.y,0.,1.);
  vec2 size=vec2(.0166,.0192);
  vec2 p=q/(size*focus);
  float radius=length(p),aa=clamp(.478*length(fwidth(p)),.008,.418);
  vec2 tile=(vec2(256.,64.)+clamp(p,-1.041,1.041)*52.)/512.;
  vec2 st=(tile+portraitTile(id)+vec2(0.,1.))/vec2(4.,2.);
  vec3 ink=texture2D(portraits,st).rgb;
  float luma=dot(ink,vec3(.24,.653,.107));
  ink=mix(vec3(luma),ink,1.133);
  ink*=.915+.111*smoothstep(-.144,.467,p.y);
  // Restore the lower iris bounce under the upper-lid shadow. Keep the
  // small hand-painted reflections white against a more saturated iris.
  float ring=smoothstep(.39-aa,.636+aa,radius)*(1.-smoothstep(.704-aa,.892+aa,radius));
  float lower=ring*smoothstep(.04,.671,p.y);
  vec3 sky=mix(id==8?vec3(.118,.084,.032):vec3(.048,.094,.137),vec3(.081,.064,.116),night);
  ink+=sky*lower*(.45+.55*sun);
  float glint=smoothstep(.716,.947,min(ink.r,min(ink.g,ink.b)));
  ink=mix(ink,vec3(1.028,1.025,1.04),glint*.79);
  vec2 bounce=p-vec2(.471+.068*dot(view,headX),.207+.041*dot(view,headY));
  ink+=vec3(.088,.098,.141)*exp(-dot(bounce,bounce)*35.)*(.68+.32*sun);
  float point=1.-smoothstep(.075-aa,.122+aa,length(bounce*vec2(.86,1.12)));
  ink=mix(ink,vec3(1.048,1.038,1.07),point*(1.-smoothstep(.1,.337,aa)));
  ink=portraitIris(ink,p,vec2(dot(view,headX),dot(view,headY)),aa,sun);
  float mask=1.-smoothstep(.989-aa,1.004+aa,radius);
  return mix(sclera,ink,mask);
}
// A portrait is lit as a cheek plane rather than a collection of tiny
// nose and lip facets. Its terminator follows the actual animated head.
vec3 faceLight(vec2 xy,vec3 n,vec3 sunLocal,float shadow,float cloud){
  float side=xy.x/.113;
  float elevation=clamp((xy.y-1.267)/.155,0.,1.);
  float line=side*sunLocal.x+sunLocal.z*.867+sunLocal.y*.176;
  // Put a small bend in the painted cheek boundary below the eye.
  float cheek=1.-smoothstep(.0,.046,abs(xy.y-1.302));
  line+=.105-.148*elevation-.044*side*side+.047*cheek;
  float penumbra=.025+.039*(1.-cloud)+.124*night+min(.073,.43*fwidth(line));
  float key=smoothstep(-penumbra,penumbra,line);
  float wrap=smoothstep(-.594,.714,dot(n,sunDir));
  // Diffuse moonlight keeps the narrow nose, upper lip and hollow of
  // the cheek from picking up angular bands from the shadow receiver.
  float horizonLight=cloud*mix(.49+.51*shadow,.871+.129*shadow,night);
  float direct=(.851*key+.149*wrap)*(.32+.68*horizonLight);
  direct=mix(direct,.571+.121*key+.075*wrap,night*.587);
  vec3 dim=mix(vec3(.963,.777,.842),vec3(.668,.67,.836),night);
  vec3 bright=mix(vec3(1.012,.989,.979),vec3(.768,.801,.937),night);
  vec3 tone=mix(dim,bright,.371+.629*direct);
  tone+=vec3(.021,.007,-.013)*dusk*direct;
  tone+=vec3(.043,.007,-.017)*key*(1.-key)*cloud*(1.-.87*night);
  // The fringe only cools the forehead. No dark band extends through the eyes.
  float temple=smoothstep(.5,.953,abs(side));
  float fringe=smoothstep(1.355,1.423,xy.y+.0074*temple+.0032*sin(92.*xy.x));
  tone*=1.-vec3(.035,.065,.041)*fringe*(.26+.74*cloud);
  float jaw=1.-smoothstep(1.237,1.259,xy.y-.015*side*side);
  tone*=1.-vec3(.021,.057,.041)*jaw;
  return tone;
}
void main(){
  if(mirrorPass>.5&&wP.y<(mirrorPass>1.5?.153:-3.03))discard;
  // Both levels of one skeleton use the same sample locations. Use
  // complementary coverage, preserving depth writes through the blend.
  if(streetCoverage.x>0. || streetCoverage.y<1.){
    // Keep each 2x2 depth derivative on one surface. An independent
    // distribution avoids coupling coverage to the ambient-occlusion kernel.
    float sampleAt=hash21(floor(gl_FragCoord.xy*.5)+vec2(19.,7.));
    if(sampleAt<streetCoverage.x || sampleAt>=streetCoverage.y)discard;
  }
  if(tag==28){
    float core=(1.-smoothstep(.12,.79,abs(local.x)))*clamp(local.y,0.,1.);
    gl_FragColor=vec4(portraitHalo(base,core),mirrorPass<.5?42./255.:1.);
    return;
  }
  vec3 n=normalize(wN),v=normalize(cameraPosition-wP);
  if(dot(n,v)<0.)n=-n;
  selectLighting(wP,n);
  float d=length(cameraPosition-wP),sun=dot(n,sunDir),edge=1.-clamp(dot(v,n),0.,1.);
  bool face=tag>=24&&tag<=27;
  bool eyeSurface=tag>=30&&tag<38;
  bool animal=tag==4||(tag>=20&&tag<=22);
  bool garment=tag==15||tag==17||tag==18||tag==23;
  float cloud=animal?1.:sunlightAt(wP);
  float shadow=occlusion(),sh=shadow*cloud,key=sh*smoothstep(-.01,.072,sun);
  vec3 sunLocal=vec3(dot(sunDir,headX),dot(sunDir,headY),dot(sunDir,headZ));
  vec3 shade=mix(ambientTint,vec3(.86,.83,.946),.42);
  vec3 high=mix(highTint,vec3(1.03,1.,.99),.28);
  if(!animal)shade+=vec3(.034,.031,.029)*cloudCover*(1.-.56*night);
  vec3 lit=mix(shade,high,key*.82+.18*smoothstep(-.5,.72,sun));
  vec3 col=base;
  float opacity=1.;
  vec3 faceMasks=vec3(0.);
  vec3 materialN=n;
  vec3 paintPoint=restPoint;
  vec3 cloth=base;
  bool legacy=artMix<1.;
  float rate=fwidth(sun);
  float width=length(fwidth(restPoint));
  float rim=smoothstep(.75,.98,edge);
  if(face){
    int id=tag-16;
    float role=float(id-8);
    vec2 uv=vec2(.5+local.x/.3,(1.525-local.y)/.3);
    vec4 mood=clamp(streetMood,0.,1.);
    float guard=clamp(streetExpression.x,0.,1.);
    float side=abs(uv.x-.5);
    float brow=(1.-smoothstep(.044,.097,abs(uv.y-.457)))*smoothstep(.034,.082,side);
    float tilt=clamp((side-.161)*.177,-.016,.016);
    uv.y+=brow*((guard-mood.z)*tilt+.017*mood.y+.009*mood.x-.004*mood.w);
    vec2 tile=(clamp(uv,.012,.988)+portraitTile(id))/vec2(4.,2.);
    vec3 skin=texture2D(portraits,tile).rgb;
    vec2 cheek=(vec2(abs(local.x),local.y)-vec2(.069,1.308))/vec2(.027,.0124);
    float flush=exp(-dot(cheek,cheek));
    skin+=vec3(.009,-.033,-.027)*flush*(.341+.89*mood.x+.38*mood.w+.68*mood.y);
    skin=mouthPaint(skin,local.xy,role);
    col=mix(base,skin,smoothstep(.012,.047,local.z));
    if(artMix>0.){
      // Eye line, bridge and chin live in the unfitted portrait atlas.
      vec2 q=vec2(local.x/.113,(local.y-1.336)/.105);
      faceMasks=portraitBoundary(q,sunLocal,width*11.58,role);
      materialN=portraitCheek(q,n,headX,headY,headZ);
      if(artStyle==6.)paintPoint=vec3(q,sunLocal.x);
    }
    if(legacy)lit=faceLight(local.xy,n,sunLocal,shadow,cloud);
    if(legacy&&(tag==24||tag==25)){
      // A little warm bounce reaches the deep sockets under the school's
      // longer bangs. Keep it above the cheek hatch and away from the nose.
      float lift=(1.-smoothstep(.017,.048,abs(local.y-1.344)))*(1.-smoothstep(.089,.115,abs(local.x)));
      lit+=lift*mix(vec3(.065,.079,.044),vec3(.037,.052,.077),night);
    }
  }else if(eyeSurface){
    if(tag<34){
      col=cornea(local.xy,eyeIndex(tag),base,v,sh);
      // Preserve the painted lid shadow and sclera. Directional lighting
      // modulates their overall value without drawing a nose shadow on them.
      lit=mix(vec3(.942,.918,.962),vec3(1.002,.992,1.),.31+.69*sh);
      lit*=mix(vec3(1.),vec3(.812,.854,.989),night);
    }else{
      lit=mix(vec3(.963,.927,.987),vec3(.779,.785,.974),night);
      lit+=vec3(.033,.026,.013)*sh;
    }
  }else if(legacy&&tag==16){
    // Hair ribbons are painted in a common root-to-tip coordinate. Keep
    // the broad reflection continuous over the crown, and filter the finer
    // comb marks before they can turn into sparkling lines in the distance.
    float u=local.x,t=local.y;
    float strand=u+.011*sin(t*5.92+u*3.)+.017*sin(11.*t+u);
    float comb=.46*sin(strand*148.)+.34*sin(strand*89.)+.2*sin(strand*232.);
    float fade=1.-smoothstep(.003,.036,fwidth(strand));
    float blond=smoothstep(.421,.874,dot(base,vec3(.26,.63,.11)));
    float wave=t+.033*sin(strand*5.1)+.003*comb*fade;
    float lift=.036*dot(headY,v)+.022*sunLocal.y;
    float notch=.006*sin(strand*42.)+.004*comb*fade;
    float broad=1.-smoothstep(.024,.053,abs(wave-.613+lift+notch));
    float upper=1.-smoothstep(.006,.017,abs(wave-.576+lift+.64*notch));
    float side=smoothstep(-.33,.654,sun);
    float axis=smoothstep(.09,.631,dot(n,headY));
    float cell=smoothstep(-.049,.014,sun);
    float coverage=.108+.092*side+.684*(.365+.635*sh)*cell+.083*axis;
    vec3 cool=mix(shade*vec3(.798,.812,.951),shade*vec3(1.027,.893,.964),blond);
    cool+=vec3(.037,.019,.006)*blond*(1.-night);
    lit=mix(cool,high,coverage);
    col*=1.+(.015*comb+.009*cos(23.*strand))*fade;
    float band=(.113*broad+.043*upper*fade)*(.47+.53*sh);
    vec3 sheen=mix(vec3(.866,.841,1.),vec3(1.,.912,.819),blond);
    col+=sheen*band*(1.-.466*blond);
    float back=smoothstep(.239,.82,dot(v,-sunDir))*sh;
    col+=sheen*(.032+.106*back)*smoothstep(.476,.991,edge)*(1.-.32*blond);
    col*=1.-.037*rain;
  }else if(garment){
    if(legacy){
      float litFold=smoothstep(-.34,.79,sun);
      float palette=smoothstep(.018,.064,sun)*(.28+.72*sh);
      lit=mix(shade*.912,high,.097+litFold*.205+.698*palette);
      // Pale linen catches a soft warm return from the ground even on
      // the unlit side. Keep hand-painted darts and the ochre piping.
      float ivory=smoothstep(.737,.94,min(base.r,min(base.g,base.b)));
      lit+=vec3(.101,.078,.044)*ivory*(1.-.937*palette)*(1.-.761*night);
      col+=vec3(.052,.042,.043)*pow(max(0.,dot(n,portraitUnit(v+sunDir))),14.);
      float warp=sin(local.x*436.9)*sin(local.y*315.3);
      col*=1.+warp*(.009-.004*ivory)*(1.-smoothstep(.001,.009,length(fwidth(local.xy))));
    }
    if(tag==23){
      float w=max(.008,fwidth(local.x));
      float line=(1.-smoothstep(.024,.076+w*.49,abs(fract(local.x)-.5)))*(1.-smoothstep(.25,.81,w));
      vec3 thread=vec3(.121,.121,.124)*line;
      col+=thread;
      cloth+=thread;
    }
  }else if(tag==29){
    // The real moving eyelids show through the glass. Fresnel reflection
    // and the dark gradient at the rim take over at an oblique angle.
    vec3 r=reflect(-v,n);
    float lensU=local.x-(local.x>1.5?2.:0.);
    float y=local.y+.33*r.y;
    float strip=lensU+.42*local.y+.26*r.x-.073*r.y;
    float flash=1.-smoothstep(.016,.091,abs(strip-1.064));
    float thin=1.-smoothstep(.005,.018,abs(strip-.938));
    vec2 border=abs(vec2(lensU,local.y)*2.-1.);
    float frame=smoothstep(.64,1.,max(border.x,border.y));
    float reflection=smoothstep(.22,.877,y)*(flash+.52*thin);
    float front=smoothstep(.12,.68,dot(v,headZ));
    float transmission=(.187+.041*night)*front*(1.-.53*frame)*(1.-.59*reflection)*(1.-.93*edge*edge);
    opacity=1.-transmission;
    vec3 gradient=mix(vec3(.023,.022,.073),vec3(.132,.121,.24),smoothstep(.17,1.06,y));
    col=mix(gradient,base,.144)+vec3(.199,.199,.281)*reflection;
    col+=mix(horizon,zenith,smoothstep(.05,.9,r.y))*(.013+.22*pow(edge,3.));
    lit=mix(vec3(1.),vec3(.812,.785,.935),night);
  }else if(legacy&&tag==19){
    lit=mix(shade*.94,high,.18+.5*smoothstep(-.48,.69,sun)+.32*key);
    col+=vec3(.174,.13,.119)*pow(max(0.,dot(n,portraitUnit(v+sunDir))),17.)*(.46+.54*sh);
    col+=vec3(.049,.051,.072)*rim;
  }else if(legacy&&tag==1){
    lit=mix(shade*.96,high,.12+.88*smoothstep(-.12,-.042,sun)*(.48+.52*sh));
    float glint=dot(n,portraitUnit(v+sunDir));
    float streak=smoothstep(.686,.765,glint)*(1.-smoothstep(.837,.855,glint));
    float band=local.y+.005*sin(102.*local.x+43.*local.z)+.003*cos(251.*local.x+24.*local.z);
    float satin=smoothstep(1.437,1.442,band)*(1.-smoothstep(1.458,1.463,band));
    col+=vec3(.125,.113,.133)*(streak*.35+satin*.63)*(.38+sh*.62);
    col+=vec3(.084,.064,.09)*rim;
  }else if(legacy&&tag==2){
    float wrap=smoothstep(-.46,.35,sun);
    float warm=.17*sh+.209*wrap+.568*(.33+.67*sh)*smoothstep(-.087,-.016,sun);
    vec3 skinShade=mix(vec3(.932,.768,.831),vec3(.617,.632,.821),night);
    vec3 skinKey=mix(mix(high,vec3(.994,.981,.963),.659),vec3(.769,.827,.984),night);
    lit=mix(skinShade,skinKey,.133+.867*warm);
    float collar=smoothstep(1.157,1.204,local.y)*(1.-smoothstep(1.253,1.269,local.y))*
      (1.-smoothstep(.047,.071,abs(local.x)))*(1.-smoothstep(.058,.083,abs(local.z)));
    vec3 bounce=mix(vec3(.988,.886,.91),vec3(.705,.731,.896),night);
    lit=mix(lit,bounce,collar*.638);
    col+=vec3(.029,.011,.008)*rim+.013*smoothstep(.64,.96,dot(n,portraitUnit(v+sunDir)));
  }else if(legacy&&tag==3){
    col+=vec3(.25,.21,.12)*smoothstep(.68,.72,dot(portraitUnit(v+sunDir),n));
  }else if(tag==21){
    // The rim, limbus, radial iris and catchlights share a curved cornea.
    vec2 p=local.xy;
    float r=length(p),angle=atan(p.y,p.x);
    float rays=sin(angle*31.)*.038+sin(angle*46.)*.046;
    col*=.83+.23*smoothstep(-.34,.8,-p.y)+rays;
    col+=vec3(.185,.165,.086)*smoothstep(.18,.87,-p.y);
    vec3 pupil=vec3(.089,.072,.119)+.076*smoothstep(.05,.65,p.y);
    col=mix(pupil,col,smoothstep(.642,.696,length(p*vec2(1.49,.884))));
    col=mix(col,vec3(.133,.091,.163),smoothstep(.78,.965,r));
    col=mix(col,vec3(.976,.989,1.),1.-smoothstep(.149,.174,length(p-vec2(-.29,.36))));
    col+=vec3(.753,.837,.83)*(1.-smoothstep(.042,.082,length(p-vec2(.297,-.246))));
    col+=vec3(.133,.126,.077)*(1.-smoothstep(.025,.054,abs(r-.721)))*smoothstep(.12,.73,-p.y);
    lit=mix(vec3(1.),vec3(.87,.89,.97),night);
  }else if(tag==20||tag==22){
    float s=abs(local.x),t=local.y;
    if(tag==20){
      float bib=1.-smoothstep(.433,.486,s+.15*cos(t*6.1)+.033*sin(s*19.+t*16.));
      col=mix(col,vec3(1.,.94,.846),bib*smoothstep(-.018,.022,local.z));
      float bars=smoothstep(.55,.94,sin(s*31.+6.*t));
      col*=1.-bars*.282*smoothstep(.622,.921,s)*smoothstep(.17,.42,t);
    }
    float grain=sin(228.*s+sin(t*42.)*2.6)*sin(68.*t+66.*s);
    col*=1.+.037*grain*(1.-smoothstep(.003,.017,length(fwidth(local.xy))));
    lit=mix(shade*.975,high,.21+.42*key+.37*smoothstep(-.44,.62,sun));
    col+=vec3(.091,.071,.054)*rim;
  }else if(tag==4){
    // Tabby markings mapped to the curved brow and cheek surfaces.
    float x=abs(local.x),y=local.y;
    float brow=min(x-.129*(y-.36),abs(x-.315+.051*y)-.194*(y-.446));
    float cheek=min(abs(y-.27*x+.286),abs(y-.35*x+.54))-.154*(x-.72);
    float stripes=1.-smoothstep(-.004,.014,min(brow,cheek));
    col*=mix(vec3(1.),vec3(.65,.532,.498),stripes);
    float blaze=(.047+.113*(.18-y))*(1.-smoothstep(.064,.21,y));
    float muzzle=length(vec2(.674*(x-.163),y+.39))-.224;
    float whiteFur=1.-smoothstep(-.028,.028,min(min(x-blaze,y+.334+.408*x),muzzle));
    col=mix(col,vec3(1.,.946,.865),whiteFur*smoothstep(.081,.126,local.z));
    col+=vec3(.02,-.067,-.018)*(1.-smoothstep(.067,.269,length(vec2(x-.561,y+.199))));
    col*=1.+.023*sin(x*198.+y*46.)*sin(y*37.)*(1.-smoothstep(1.4,4.3,d));
    lit=mix(shade,high,.21+.53*key+.26*smoothstep(-.38,.52,sun));
  }
  float ink=smoothstep(.84,.99,edge)*(1.-smoothstep(3.,10.,d));
  float rimGain=eyeSurface?0.:face?.184:tag==16?.35:tag==2?.414:1.;
  vec3 rgb=col*lit+vec3(.094,.078,.056)*rim*smoothstep(.18,.61,sun)*rimGain*cloud;
  // Sample a common patch of reflected light across the whole face.
  // A nose, a cheek and the two lids must not pick unrelated probe cells.
  vec4 field=probe(wP,face||eyeSurface?headZ*.216+headY*.045:n*.5);
  if(!animal){
    int materialClass=face?psFace:eyeSurface?psEye:tag==29?psLens:
      (tag==16||tag==1)?psHair:tag==2?psSkin:tag==3?psMetal:tag==19?psLeather:psCloth;
    if(artStyle==6.){
      if(tag==15)materialClass=psKnit;
      if(tag==18)materialClass=psSilk;
    }
    // Restore patterned fabric and the drawn lips before re-lighting.
    // On hair and leather, recompute the reflected bands from the pigment.
    vec3 pigment=face||eyeSurface?col:cloth;
    rgb=portraitMaterial(materialClass,rgb,pigment,materialN,v,headY,paintPoint,
      width,rate,faceMasks,sh,field);
    if(materialClass!=psLens)col=mix(col,pigment,artMix);
  }else if(artStyle>=6.){
    // Keep the painted tabby markings and small catchlights.
    rgb=portraitMaterial(tag==21?psEye:psHair,rgb,col,n,v,headY,restPoint,
      width,rate,faceMasks,sh,field);
  }
  float response=face?.34:eyeSurface?.201:tag==2?.49:tag==29?.26:1.;
  if(!animal&&!eyeSurface&&tag!=29)response*=1.-artWeight(5.);
  if(artStyle>=6.)response*=1.-artMix;
  float shelter=(1.-field.r)*(.086+.16*night)*(1.-.62*sh);
  vec3 warmth=vec3(1.,.545,.265)*min(1.,field.a)*(.087+.354*night+.19*dusk);
  rgb*=mix(vec3(1.),vec3(.887,.915,.966),rain*response);
  rgb*=1.-shelter*response;
  rgb+=col*warmth*response*(.68+.32*rim);
  if(tag==16||tag==1||tag==19||garment||tag==3)
    rgb+=warmth*rim*rim*(tag==16?.24:.18)*response;
  float outlineGain=animal?1.:mix(1.,min(1.42,artInk*1.73)*(artStyle==5.?.41:1.),artMix);
  if(artStyle==6.)outlineGain*=1.-.34*artMix;
  if(face||tag==2||tag==16||tag==1){
    bool hair=tag==16||tag==1;
    float footprint=min(.113,fwidth(edge)*.662);
    float contour=smoothstep(.882-footprint,.99,edge)*(1.-smoothstep(2.4,7.,d));
    vec3 outline=hair?base*vec3(.443,.329,.465)+vec3(.021,.012,.036):vec3(.537,.287,.358);
    outline=portraitInk(outline,base,key);
    outline*=mix(vec3(1.),vec3(.569,.628,.818),night);
    rgb=mix(rgb,outline,contour*(hair?.668:.493)*outlineGain);
  }else if(!eyeSurface){
    vec3 edgeLine=vec3(.162,.096,.184);
    if(!animal)edgeLine=portraitInk(edgeLine,base,key);
    rgb=mix(rgb,edgeLine,ink*.43*outlineGain);
  }
  if(!animal||artStyle>=6.)rgb=portraitFinish(rgb);
  rgb=interiorFinish(rgb,n,v,0.,false);
  if((patrolCount>0||patrolWash.w>0.)&&chamberRow<0&&viewMode<.5&&d<64.)
    rgb+=patrolSpill(wP,n,v,col,.035,0.)*(face||eyeSurface?.31:.78);
  // Keep the portrait mask and actual lens transparency intact.
  if(mirrorPass<.5&&!animal&&!face&&tag!=29)opacity=116./255.;
  gl_FragColor=vec4(aerial(rgb,wP,d),opacity);
}
