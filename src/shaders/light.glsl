// Painted palette shared by the island, characters, sky and the reflected view.
#ifdef CITY_PRESET
#define artStyle CITY_PRESET
#else
uniform float artStyle;
#endif
uniform float artMix;
uniform float artInk;
uniform float artShade;
uniform float artSurface;
uniform float artAO;
uniform float artGlow;
uniform float artAir;
uniform float artMirror;
uniform float artQuality;
uniform float snow;
float artWeight(float id){return artStyle==id?artMix:0.;}
uniform vec3 sunDir;
uniform vec3 horizon;
uniform vec3 zenith;
uniform vec3 ambientTint;
uniform vec3 highTint;
uniform float dusk;
uniform float night;
uniform float clockSec;
uniform float viewMode;
uniform float hazeScale;
uniform float mirrorPass;
uniform float wetness;
uniform float rain;
uniform float cloudCover;
uniform float mist;
uniform float windStrength;
uniform float blackout;
uniform float breeze;
uniform float cloudPhase;
uniform vec2 shadeCentre;
uniform vec2 contactCentre;
uniform vec2 middleCentre;
uniform sampler2D cumulus;
uniform sampler2D windNoise;
uniform highp sampler3D irradiance;
uniform vec3 subject;
uniform vec4 patrolWash;
// The tip is a world-space hit on the receiving surface. An overhead
// diffuse bounce has no disc, outline or projected decal.
vec3 searchWash(vec3 p,vec3 n){
  vec3 r=patrolWash.xyz-p;
  float d=dot(r.xz,r.xz)+.81*r.y*r.y;
  float f=max(0.,1.-d*.03125);
  float power=patrolWash.w*f*f*(.19+.81*max(n.y,0.));
  return mix(vec3(.70,.88,1.),vec3(1.,.958,.856),step(.9,patrolWash.w))*power;
}
#ifdef INTERIOR_LIGHTS
#define ENCLOSURE_BINDINGS
uniform int patrolCount;
uniform vec4 patrolLamps[3];
vec3 patrolSpill(vec3 p,vec3 n,vec3 eye,vec3 dye,float gloss,float film){
  vec3 light=vec3(0.);
  vec3 pigment=.069+.406*dye;
  vec3 mirror=reflect(-eye,n);
  for(int j=0;j<3;j++){
    if(j>=patrolCount)break;
    vec4 bulb=patrolLamps[j];
    vec3 delta=bulb.xyz-p;
    float d=dot(delta,delta);
    if(d>100.||abs(delta.y)>5.4)continue;
    vec3 L=delta*inversesqrt(max(.016,d));
    float nl=max(0.,dot(n,L));
    float shade=.075+.925*nl;
    float fade=1.-.01*d;
    float fall=abs(bulb.w)*fade*fade/(1.+.106*d);
    vec3 hue=bulb.w>0.?vec3(1.,.067,.074):vec3(.062,.39,1.);
    // Road normals spread the reflection towards the eye. The narrow
    // lobe follows metal and paint even on a dry day.
    float h=max(0.,dot(mirror,L));
    h*=h;h*=h;h*=h;
    float shine=h*h*(gloss*h*h*.58+film*(.87+.54*rain));
    light+=hue*fall*(pigment*shade+shine*smoothstep(0.,.23,nl));
  }
  if(patrolWash.w>0.)light+=searchWash(p,n)*pigment;
  light*=.72+.35*night+.16*dusk;
  float peak=max(light.x,max(light.y,light.z));
  light*=1./(1.+1.27*peak);
  return mix(light,vec3(dot(light,vec3(.299,.587,.114))),.94*artWeight(7.));
}
#endif
float hash21(vec2 p) {
  vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
  p3+=dot(p3,p3.yzx+19.19);
  return fract((p3.x+p3.y)*p3.z);
}
float wind(vec2 v) {return texture2D(windNoise,v/256.).r;}
float splashPattern(vec2 world,float t){
  vec2 g=world*1.435,u=floor(g);
  float id=hash21(u);
  vec2 ctr=.21+.58*vec2(hash21(u+vec2(4.,5.)),hash21(u-vec2(7.,2.)));
  float f=fract(t*(.78+.7*id)+id*43.);
  float r=length(fract(g)-ctr);
  float h=1.-smoothstep(.004,.024,abs(r-.213*f));
  return h*(1.-f)*smoothstep(0.,.12,f)*smoothstep(.17,.41,id);
}
float saturate1(float x){return clamp(x,0.,1.);}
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
float sunlightVisible(vec3 p,bool needed){
  float transmission=0.;
#ifdef INTERIOR_LIGHTS
  if(chamberRow>=0)transmission=chamberStrength;
  else
#endif
  if(needed){
    // Flat and mineral colour use an even skylight between cast shadows.
    float field=(artMix==1.&&(artStyle==1.||artStyle==3.||artStyle==7.))?.5:projectedBank(sunFootprint(p));
    transmission=cloudTransmission(field)*(1.-.776*cloudCover*cloudCover)*(1.-.21*mist);
  }
  return transmission;
}
float sunlightAt(vec3 p){return sunlightVisible(p,true);}
// Transport from the static city: sky visibility, occluding mass, reflected
// warm/cool tint and indirect intensity of every fixed light. Sample from
// outside the surface rather than from the inside of the voxelized wall.
vec4 probe(vec3 p,vec3 n){
#ifdef INTERIOR_LIGHTS
  if(chamberRow>=0)return vec4(.43+.21*chamberReach,chamberBounce.a,
    .72*(chamberWarm.r-chamberWarm.b),0.);
#endif
  vec3 q=(p.xzy+vec3(240.,192.,5.25)+n.xzy*.658+vec3(0.,0.,.113))/vec3(480.,384.,48.);
  vec4 v=texture(irradiance,q);
  v.r=sqrt(clamp(v.r*1.228,.0,1.));
  v.g=1.-smoothstep(.29,.81,v.g)*.345;
  v.b=(v.b-.502)*2.;
  v.a*=v.a*1.64;
  v.a*=1.-blackout;
  float edge=smoothstep(.0,.051,min(min(q.x,1.-q.x),min(min(q.y,1.-q.y),1.-q.z)));
  return mix(vec4(1.,1.,0.,0.),v,edge);
}
// Sample an isotropic shell of small stellar discs. A 3-D lattice avoids
// the pinching of a longitude map directly overhead and at its wrap seam.
#ifdef SKY_RAYS
vec3 nightStars(vec3 d){
  vec3 q=d*162.;
  vec3 cell=floor(q);
  vec2 key=cell.xy+cell.z*vec2(19.,37.);
  float id=hash21(key);
  vec3 offset=vec3(hash21(key+3.62),hash21(key+9.88),hash21(key-6.29));
  vec3 delta=fract(q)-(.378+.244*offset);
  float size=.096+.069*smoothstep(.993,1.,id);
  float pix=clamp(max(length(dFdx(q)),length(dFdy(q))),.019,.65);
  float axial=dot(delta,d);
  float rad=length(delta-d*axial);
  float fall=1.-smoothstep(max(.0,size-.61*pix),size+.62*pix,rad);
  float flux=fall*min(1.,size*1.58/pix)*(.859+.141*sin(clockSec*1.9+id*1987.));
  vec3 stellar=mix(vec3(.72,.864,1.),vec3(1.,.887,.687),offset.g);
  float slab=1.-smoothstep(.088,.211,abs(axial));
  return stellar*step(.958,id)*flux*slab;
}
#endif
uniform vec3 lowSky;
uniform vec3 highSky;
vec3 skyGradient(float t){
#ifdef INTERIOR_LIGHTS
  if(chamberRow>=0)return mix(chamberSky,chamberUp,t);
#endif
  return mix(lowSky,highSky,t);
}
// Pool colour just inside the edge of a wash. Directions are projected
// from the sky sphere rather than the screen, so the stroke follows the
// same piece of cloud through a camera pan or reflection.
#ifdef SKY_RAYS
float skyBrush(vec2 st,vec2 dx,vec2 dy){
  vec2 wide=vec2(.52,1.74);
  float stroke=textureGrad(windNoise,st*wide,dx*wide,dy*wide).r;
  vec2 tooth=vec2(2.29,5.54);
  float fine=textureGrad(windNoise,st*tooth,dx*tooth,dy*tooth).r;
  return .69*stroke+.31*fine-.5;
}
#endif
// World-space stratus used by the cinematic style. At d==sunDir all
// points along this ray give exactly the same coordinates as the surface
// shadow at origin. Reflected rays use the reflected eye as their origin.
float projectedCover(vec3 origin,vec3 d){
  float travel=max(0.,172.-origin.y)/max(.115,d.y);
  return 1.-cloudWindow(projectedBank(sunFootprint(origin+d*travel)));
}
#ifdef SKY_RAYS
// Regroup the baked density and integrated light into whole cloud faces.
// A soft lilac shelf curves up into a sunlit cream rim. It is the edge of
// the cloud, not the surrounding sky, that gets the strongest warm light.
vec3 softVault(vec3 d,vec3 cloud,vec3 layer,float altitude,float radial,float filterWidth,vec3 stars){
  float sunward=max(0.,1.-.5*radial*radial);
  float haze=pow(sunward,5.)*(1.-.78*cloudCover);
  float dawn=smoothstep(-.29,.54,sunDir.x);
  float warm=dusk*(1.-.46*dawn);
  float fall=1.-smoothstep(.0,.41,altitude);
  vec3 pearl=mix(vec3(1.,.934,.807),vec3(1.,.671,.439),warm);
  pearl=mix(pearl,vec3(.483,.543,.725),night);
  vec3 sky=mix(lowSky,highSky,sqrt(altitude));
  sky=mix(sky,pearl,(.17*fall+.29*haze+.34*warm*fall*haze)*(1.-.61*night));
  float feather=clamp(.035+.127*artShade+filterWidth*5.,.04,.229);
  float wet=cloudCover*(.74+.26*rain);
  float mass=cloud.r+.137*(layer.r-.44)+.088*cloud.b+.134*wet;
  float canopy=smoothstep(.236-feather,.246+feather,mass);
  float cover=canopy*smoothstep(-.016,.107,altitude);
  float shelf=smoothstep(.254,.838,layer.r)*(1.-.531*layer.g);
  float key=cloud.g/max(.002,cloud.r)+.077*haze-.184*shelf;
  float shoulder=smoothstep(.347-feather,.426+feather,key);
  float cap=smoothstep(.632-feather,.711+feather,key);
  float core=.12+.282*shoulder+.417*cap+.181*smoothstep(.15,.947,key);
  float lining=(1.-smoothstep(.27,.54+feather,mass))*(.38+.62*cap);
  vec3 lilac=mix(vec3(.553,.573,.739),vec3(.573,.419,.573),warm);
  lilac=mix(lilac,vec3(.121,.148,.249),night);
  vec3 cream=mix(vec3(1.,.995,.945),vec3(1.,.811,.637),warm);
  cream=mix(cream,vec3(.354,.419,.592),night);
  vec3 cloudLight=mix(lilac,cream,core);
  cloudLight=mix(cloudLight,pearl,lining*(.4+.58*haze));
  cloudLight=mix(cloudLight,lilac,(.36+.21*shelf)*wet);
  vec3 vapour=mix(lilac,cream,.522+.386*layer.g);
  sky=mix(sky,vapour,.16*cloud.b+.18*layer.b);
  sky+=stars*night*smoothstep(.032,.26,altitude)*(1.-wet)*.784;
  float backing=smoothstep(.272,.783,layer.r)*(.187+.44*wet);
  sky=mix(sky,vapour,backing);
  sky=mix(sky,mix(lilac,vapour,.28+.26*fall),wet*.8);
  vec3 result=mix(sky,cloudLight,cover);
  float opening=(1.-.79*cover)*(1.-.81*backing)*(1.-.88*wet*wet);
  float radius=.019+.006*night+.009*warm;
  float disc=1.-smoothstep(radius-filterWidth,radius+filterWidth,radial);
  vec3 keyLight=mix(vec3(1.,.996,.945),vec3(.934,.914,1.),night);
  float corona=.42*pow(sunward,68.)+.294*pow(sunward,494.);
  result=mix(result,pearl,opening*corona*(1.-.61*night));
  result=mix(result,keyLight,opening*disc);
  result=mix(result,vapour,(.702*mist+.17*snow)*fall);
  result=mix(lowSky,result,smoothstep(-.07,.099,d.y));
  return clamp(result,0.,1.);
}
// Paper remains unpainted through most of the sky. A narrow, loaded brush
// deposits ink on a torn edge, then trails out horizontally into dry fibres.
// Coordinates are angular, so the strokes pan with the clouds in the mirror.
vec3 scrollVault(vec3 d,vec3 cloud,vec3 layer,float altitude,float radial,float filterWidth,vec3 stars,float stroke){
  float page=smoothstep(.023,.99,altitude);
  vec3 paper=mix(vec3(.966,.944,.892),vec3(.243,.264,.295),night);
  paper=mix(paper,lowSky,.12+.24*night);
  paper=mix(paper,highSky,page*(.227+.382*night));
  paper+=vec3(.03,-.017,-.068)*dusk;
  vec3 ink=mix(vec3(.165,.159,.16),vec3(.028,.033,.039),night);
  float dry=stroke*(.52+.48*artSurface);
  float wet=cloudCover*(.52+.48*rain);
  float watery=.061*dry+.054*(layer.r-.28);
  float v=altitude+.057*d.x+.041*d.z+watery;
  float strand=abs(v-.211-.068*layer.b);
  float tail=1.-smoothstep(.003,.061+.088*layer.r,strand);
  float fleck=1.-smoothstep(.001,.006+filterWidth,abs(strand-.041+.013*dry));
  float crest=.36*tail+.112*fleck;
  float mass=.74*cloud.r+.26*layer.r+.268*dry+.123*wet;
  float edge=1.-smoothstep(.016,.099+.039*wet,abs(mass-.47));
  float load=smoothstep(.33,.911,mass);
  float core=smoothstep(.156,.942,cloud.g/max(.001,cloud.r));
  float fibre=smoothstep(-.304,.064,dry+.134*layer.r);
  float pool=(.218+.51*wet)*load+.135*edge*fibre+.164*cloud.b;
  float cover=clamp(crest*fibre+pool,0.,.967)*smoothstep(-.023,.103,altitude);
  float fade=1.-smoothstep(.012,.453,altitude);
  vec3 result=mix(paper,ink,(.012+.348*wet)*page);
  result+=stars*night*page*.259*(1.-wet);
  result=mix(result,ink,cover*(.96-.746*core));
  result=mix(result,paper,fade*(.237+.714*mist));
  float radius=.049+.014*dusk-.01*night;
  float tooth=radial+.0024*dry;
  float disc=1.-smoothstep(radius-filterWidth,radius+filterWidth,tooth);
  float border=1.-smoothstep(.0007,.0022+filterWidth,abs(tooth-radius+.0015));
  float bruise=1.-smoothstep(radius,radius+.013,radial);
  vec3 seal=mix(vec3(.868,.187,.099),vec3(.713,.116,.056),dusk);
  seal=mix(seal,vec3(.997,.954,.827),night);
  seal=mix(seal,ink,border*(.231-.132*night)*fibre);
  seal+=dry*(.107-.061*night);
  float opening=(1.-.936*wet*wet)*(1.-.62*mist)*(1.-.67*cover);
  result=mix(result,seal,opening*mix(.12*bruise,1.,disc));
  result=mix(paper,result,smoothstep(-.043,.085,d.y));
  return clamp(result,0.,1.);
}
vec3 cloudSkyRay(vec3 d,bool detail,bool needed,vec3 origin) {
  float modern=artWeight(0.),cel=artWeight(1.),film=artWeight(2.);
  float jade=artWeight(3.),wash=artWeight(4.),photo=artWeight(5.);
  float softSun=artWeight(6.),scroll=artWeight(7.);
  float altitude=clamp(d.y,.0,1.);
  float azimuth=atan(d.x,dot(d.xz,d.xz)<1e-12?1.:-d.z);
  vec2 vault=vec2(azimuth*.15915494+.5,1.-asin(min(altitude,.99999))*.63661977);
  // Keep clear space above the half-real roofline. In natural light,
  // taller cloud heads collect above a diffuse layer after a shower.
  // Warp only between the horizon and pole to keep both seams closed.
  vault.x+=.034*cel*d.z+.046*jade*d.x-.026*wash*d.z;
  vault.x+=.021*softSun*d.x+.103*scroll*d.z;
  float lift=.56*film-.79*jade-.28*wash+.13*cel-.143*modern;
  lift+=photo*(.177+.129*wetness*(1.-rain));
  lift-=.392*softSun+.634*scroll;
  vault.y+=vault.y*(1.-vault.y)*lift;
  vec2 uv=vault+vec2(breeze*.00051,0.);
  vec2 du=dFdx(uv),dv=dFdy(uv);
  // The offset bank must converge on the same pole as the primary one.
  // Otherwise every azimuth samples a different cloud directly overhead.
  float capShift=.107*mix(1.,smoothstep(.0,.24,vault.y),artMix);
  vec2 drift=vec2(1.-vault.x+breeze*.00087+.372,vault.y*.83+capShift);
  float driftDx=dFdx(drift.y),driftDy=dFdy(drift.y);
  vec2 paper=(d.xz/(.25+altitude)*61.+vec2(breeze*.19,0.))/256.;
  vec2 paperDx=dFdx(paper),paperDy=dFdy(paper);
  // Evaluate the screen-space derivatives before an edge-only branch.
  float radial=length(sunDir-d);
  float filterWidth=clamp(fwidth(radial),.0002,.017);
  // The stellar footprint also uses derivatives. Evaluate it on an
  // entire quad before the optional water-fallback path diverges.
  vec3 stars=vec3(0.);
  if(detail&&night>0.)stars=nightStars(d);
  vec3 outputSky=vec3(0.);
  if(needed){
    du.x-=round(du.x);dv.x-=round(dv.x);
    vec3 cloud=textureGrad(cumulus,uv,du,dv).rgb;
    vec3 layer=textureGrad(cumulus,drift,vec2(-du.x,driftDx),vec2(-dv.x,driftDy)).rgb;
    vec3 paintedSky=vec3(0.);
    if(softSun>0.)paintedSky=softVault(d,cloud,layer,altitude,radial,filterWidth,stars);
    if(scroll>0.){
      float textureStroke=layer.b-.07;
      if(artQuality>.24)textureStroke=skyBrush(paper,paperDx,paperDy);
      paintedSky=scrollVault(d,cloud,layer,altitude,radial,filterWidth,stars,textureStroke);
    }
    if(softSun+scroll<1.){
      float frontCover=0.;
      if(film>0.)frontCover=projectedCover(origin,d);
      float dir=clamp(dot(sunDir,d),-1.,1.),start=max(0.,dir);
      float glow=pow(start,5.)*(1.-.68*cloudCover);
      float vertical=pow(altitude,.546-.108*cel-.096*film+.161*jade+.091*wash-.076*photo);
      vertical=mix(vertical,1.-exp(-altitude*2.56),photo*.71);
      vec3 base=mix(lowSky,highSky,vertical);
      float brush=layer.b-.12;
      if(wash>.001&&artQuality>.24)brush=skyBrush(paper,paperDx,paperDy);
      base+=brush*(.098*wash+.022*jade)*(1.-.69*night);
      // The sunward sky is warmer and the opposite twilight horizon retains
      // a cooler belt. Preserve the paler, easterly light at dawn.
      float dawn=smoothstep(-.3,.42,sunDir.x);
      float twilight=dusk*(1.-.54*cloudCover);
      float band=(1.-smoothstep(.035,.34,altitude))*smoothstep(-.05,.09,altitude);
      base+=vec3(.098,.037,-.027)*twilight*glow*(artMix+.62*film)*(1.-.47*dawn);
      base+=vec3(.023,-.067,.042)*twilight*band*(1.-start)*(artMix+.49*photo);
      float highHaze=layer.b*(.104+.38*cloudCover)*(1.-.93*cel-.84*jade);
      base+=mix(vec3(.115,.112,.096),vec3(.059,.072,.122),night)*highHaze;
      base+=vec3(.19,.155,.105)*glow*(.76+dusk*1.45)*(1.-.84*night)*(1.-.44*artMix);
      base=mix(base,mix(vec3(.97,.982,1.),vec3(.27,.33,.54),night),cloud.b*(.492-.458*cel-.296*jade+.198*photo));
      if(photo>0.){
        // The long, grazing solar path broadens the aerosol lobe close to
        // the horizon. Keep the zenith dark enough to read the cirrus.
        float aerosol=(1.-night)*(1.-cloudCover*.77)*(.072+.29*wetness+.363*(1.-vertical));
        base+=vec3(.472,.348,.215)*(glow*aerosol*photo);
      }
      if(detail&&night>0.){
        float flux=1.-.55*wash-.38*jade-.17*photo+.26*artMix*blackout;
        base+=stars*night*smoothstep(.02,.33,altitude)*(1.-cloudCover)*flux;
      }
      // Model a darker inner shelf under the white upper reaches. Use a second
      // cloud octave at a 2:1 scale so it wraps with the full painted panorama.
      vec2 foldUV=uv*vec2(2.,1.372)+vec2(.246,-.386);
      vec2 foldScale=vec2(2.,1.372);
      // The inexpensive path needs only the primary bank and its moving
      // background. No build defines are required by the standalone sky.
      float coarse=max(cel+jade+film,artMix*(1.-smoothstep(0.,.48,artQuality)));
      vec3 folds=layer;
      if(coarse<.999)folds=mix(textureGrad(cumulus,foldUV,du*foldScale,dv*foldScale).rgb,layer,coarse);
      float shelf=smoothstep(.213,.817,folds.r)*(.47+.53*(1.-folds.g));
      float contrast=cloud.g/max(cloud.r,.0001);
      // The atlas stores integrated luminance and density separately. Probe
      // towards the current sun for the crest and a broader, shaded shoulder.
      vec2 rimUV=vec2(dot(sunDir.xz,vec2(-d.z,d.x))*.0031,(d.y-sunDir.y)*.0071);
      float thin=cloud.r*(.62+.38*cloud.r);
      if(coarse<.999)thin=mix(textureGrad(cumulus,uv+rimUV,du,dv).r,thin,coarse);
      float lining=clamp((cloud.r-thin)*3.1,0.,1.)*smoothstep(.135,.853,cloud.r);
      float shoulder=cloud.r-thin;
      if(artQuality>.75&&detail&&mirrorPass<.5&&modern+photo>.001){
        float broad=textureGrad(cumulus,uv+4.6*rimUV,du,dv).r;
        shoulder=mix(shoulder,cloud.r-broad,.73);
      }
      float relief=shoulder*(.13*modern+.26*film+.31*photo);
      float lit=smoothstep(.091,1.088,contrast-(.268+.088*film+.076*photo)*shelf+.042*glow+relief+brush*.19*wash);
      lit*=1.-.174*shelf;
      float bands=(smoothstep(.13,.196,lit)+smoothstep(.36,.425,lit)+
          smoothstep(.609,.678,lit)+smoothstep(.837,.91,lit))*.25;
      float core=mix(lit,bands,.276);
      float edgeDensity=mix(cloud.r,smoothstep(.103,.897,cloud.r),.562);
      float border=4.*cloud.r*(1.-cloud.r);
      // Decide silhouette and internal lighting before colour. A white cell
      // has a hard underside; the wash pools at its wet edge; volume clouds
      // instead reveal the baked integrated optical thickness.
      if(modern>0.){
        float planes=.136+.31*smoothstep(.14,.34,lit)+.52*smoothstep(.59,.77,lit);
        core=mix(core,mix(planes,lit,.27),modern);
        edgeDensity=mix(edgeDensity,smoothstep(.215,.667,cloud.r+.106*(layer.r-.43)),modern*.82);
      }else if(cel>0.){
        float aa=min(.19,.026+filterWidth*12.+.05*artShade);
        float mass=cloud.r+.104*(layer.r-.41);
        float key=.09+.72*smoothstep(.426-aa,.426+aa,lit)+.19*smoothstep(.789-aa,.789+aa,lit);
        core=mix(core,key,cel);
        edgeDensity=mix(edgeDensity,smoothstep(.332-aa,.332+aa,mass),cel);
        lining=mix(lining,1.-smoothstep(.32,.32+2.22*aa,mass),cel);
      }else if(film>0.){
        float windowEdge=4.*frontCover*(1.-frontCover);
        float diffusion=.47+.51*lit;
        float veil=smoothstep(.069,.158,altitude)*(1.-.67*night);
        float aperture=smoothstep(.535,.994,start);
        float density=clamp(frontCover+windowEdge*(cloud.r-.44)*.3*(1.-aperture),0.,1.);
        float opaque=mix(max(cloud.r,density*.89),density,aperture);
        edgeDensity=mix(edgeDensity,mix(cloud.r,opaque,veil),film);
        core=mix(core,mix(lit,diffusion-.164*density,veil*density),film);
        lining=mix(lining,max(border*.65,windowEdge)*smoothstep(.123,.81,start),film);
      }else if(jade>0.){
        float veil=smoothstep(.18,.8,cloud.r)*(.262+.304*layer.r);
        edgeDensity=mix(edgeDensity,veil,jade);
        core=mix(core,.286+.682*lit,jade);
      }else if(wash>0.){
        float pigment=clamp(.876*cloud.r+.13*layer.r+brush*.242,0.,1.);
        float wetEdge=1.-smoothstep(.024,.154+.099*rain,abs(pigment-.435));
        edgeDensity=mix(edgeDensity,smoothstep(.026,.821,pigment),wash);
        core=mix(core,clamp(.193+.716*lit-.235*wetEdge+.144*brush,0.,1.),wash);
      }else if(photo>0.){
        float scatter=clamp(.072+.876*lit+.125*shoulder+.113*glow*(1.-cloud.r),0.,1.);
        edgeDensity=mix(edgeDensity,cloud.r,photo);
        core=mix(core,scatter,photo);
      }
      vec3 shade=mix(vec3(.533,.667,.842),vec3(.494,.401,.588),dusk);
      vec3 top=mix(vec3(.956,.971,1.),vec3(1.049,.797,.612),dusk);
      shade+=vec3(-.063,-.018,.112)*cel+vec3(-.096,-.073,-.029)*film;
      shade+=vec3(-.064,.035,-.188)*jade+vec3(.126,.067,-.022)*wash;
      shade+=vec3(-.033,-.077,-.141)*photo;
      top+=vec3(.034,-.006,-.087)*(film+jade)+vec3(.036,-.012,-.123)*wash;
      top-=vec3(.032,.047,.066)*photo;
      vec3 skyCloud=mix(shade,top,core);
      skyCloud+=(.049*glow+.029*(1.-smoothstep(.32,.89,cloud.r)))*(1.-.96*cel);
      vec3 silver=mix(vec3(.261,.222,.144),vec3(.318,.186,.114),dusk);
      silver+=vec3(.154,.086,.028)*film+vec3(.089,.025,-.048)*jade;
      skyCloud+=silver*lining*(.17+.83*pow(start,1.87))*(1.-artMix*.81*rain);
      vec3 nightCloud=mix(vec3(.132,.176,.34),vec3(.32,.408,.61),core);
      nightCloud=mix(nightCloud,mix(highSky,lowSky,.52+.48*core)+.047*core,.76*photo+.52*jade+.58*wash);
      skyCloud=mix(skyCloud,nightCloud,night);
      skyCloud-=border*(.064+.091*brush)*(wash+.44*jade)*(1.-.57*night);
      float cover=edgeDensity*smoothstep(-.04,.11,altitude);
      // Soft weather fronts fill gaps behind the main, higher contrast shapes.
      // Unlike a flat desaturation this leaves visible relief even under rain.
      float front=min(1.,cloudCover*1.493+(.224*film+.34*wash+.23*photo)*(1.-cloudCover));
      float backing=layer.r*front*smoothstep(-.027,.181,altitude);
      backing*=1.-film*smoothstep(.53,.992,start)*(1.-cloudCover);
      vec3 lower=mix(vec3(.581,.692,.823),vec3(.116,.165,.287),night);
      vec3 upper=mix(vec3(.97,.971,.985),vec3(.267,.361,.5),night);
      vec3 deck=mix(lower,upper,smoothstep(.013,.981,layer.g/max(.001,layer.r)));
      deck*=1.+vec3(.196,.013,-.107)*dusk;
      deck*=1.-.161*shelf;
      deck=mix(deck,lowSky,.38*jade+.29*wash+.12*photo);
      deck+=vec3(.057,.051,.042)*snow*artMix*(1.-.6*night);
      base=mix(base,deck,backing*.92);
      base=mix(base,lowSky,(1.-night)*.18*(1.-smoothstep(.0,.38,altitude)));
      vec3 result=mix(base,skyCloud,cover);
      if(jade>0.){
        // Broad reserved silk between the mountain ridges. Both horizontal
        // cuts are angular, so the marks stay put during camera rotation.
        float bend=altitude-.017*d.x-.009*d.z-.024*brush;
        float first=abs(bend-.128);
        float second=abs(bend-.287-.024*d.z);
        float ribbon=(1.-smoothstep(.003,.021,first))*(.68+.31*d.x)
                    +(1.-smoothstep(.001,.012,second))*(.38-.25*d.z);
        float dryLine=1.-smoothstep(.0006,.0023+filterWidth,abs(bend-.105));
        vec3 silk=mix(vec3(1.,.963,.796),vec3(.276,.351,.414),night);
        result=mix(result,silk,ribbon*jade*(.804-.38*rain));
        result-=jade*dryLine*(.081-.053*night)*(.5+.5*d.x);
      }
      float discRadius=mix(.0177,.0232,night)*(1.-.17*modern+.165*cel+.57*jade+.19*wash-.51*photo);
      float disk=1.-smoothstep(discRadius-filterWidth,discRadius+filterWidth,radial);
      float shafts=(1.-.87*cover)*(1.-.875*backing)*(1.-.797*cloudCover*cloudCover);
      shafts*=1.-artMix*min(.85,.36*rain+.42*mist+.40*snow);
      vec3 discColor=mix(vec3(1.21,.952,.645),vec3(.808,.885,1.),night);
      vec3 ember=mix(vec3(1.164,1.094,1.018),vec3(1.179,.949,.689),dusk*(1.-.55*dawn));
      ember=mix(ember,vec3(1.095,.528,.289),jade);
      ember=mix(ember,vec3(1.146,1.021,.88)-vec3(0.,.115,.14)*dusk*(1.-.79*dawn),wash);
      vec3 lunar=mix(vec3(.855,.896,.962),vec3(.992,.884,.667),jade+.65*wash);
      discColor=mix(discColor,mix(ember,lunar,night),artMix);
      if(night>.001&&disk>.0){
        vec2 moon=(d.xz-sunDir.xz)*187.;
        float sea=textureLod(windNoise,(moon+vec2(.74,1.47))/256.,0.).r;
        discColor*=1.-night*(.092*smoothstep(.47,.84,sea)+.062*radial/discRadius);
      }
      float halo=.164*pow(start,32.)+.304*pow(start,212.);
      halo*=1.+.34*film-.58*jade-.47*wash-.33*cel-.27*photo;
      vec3 haloTint=mix(vec3(1.,.815,.512),vec3(.726,.847,1.),night);
      // Bright haze veils part of the underlying sky. Purely adding the
      // daylight halo would make it brighter than the disc at sunset.
      vec3 hazeLight=mix(vec3(1.094,.973,.858),vec3(1.057,.736,.426),twilight*(1.-.53*dawn));
      haloTint=mix(haloTint,hazeLight-result,artMix*(1.-night));
      result+=haloTint*halo*shafts;
      result=mix(result,discColor+result*mix(1.-.935*night,.028,artMix),disk*shafts);
      // Preserve the blue of the unlit cloud edges near the solar disk.
      float bow=pow(start,16.)*(1.-pow(start,82.));
      result+=vec3(.062,.028,.007)*bow*(1.-night)*(1.-.9*jade);
      // A broken front after rain leaves an opalescent band near the sun.
      float damp=wetness*(1.-rain)*(1.-cloudCover)*(1.-night);
      result+=vec3(.066,.085,.139)*damp*bow*(film+.47*modern)*shafts;
      result=mix(lowSky,result,smoothstep(-.08,.12,d.y));
      vec3 overcast=mix(vec3(.747,.821,.875),vec3(.119,.167,.249),night);
      overcast+=vec3(.172,.113,.054)*(1.-vertical)*dusk;
      overcast*=1.-.186*rain-.141*vertical;
      overcast=mix(overcast,mix(lowSky,highSky,.26*vertical),
                   .10*modern+.17*cel+.15*film+.37*jade+.39*wash+.13*photo);
      overcast+=vec3(.079,.069,.059)*snow*artMix*(1.-.65*night);
      float cloudWeight=cloudCover*cloudCover;
      result=mix(result,overcast*(.568-.078*shelf)+result*(.421-.074*rain),cloudWeight);
      vec3 veil=mix(mix(lowSky,overcast,.627),vec3(.204,.265,.37),night);
      veil=mix(veil,lowSky,.36*artMix*night);
      result=mix(result,veil,mist*(1.-smoothstep(.02,.592,altitude))*.82);
      // Soft shoulder in display colour. Keep cloud folds visible up to the
      // bright disc, without clipping the colour of thin sun-facing edges.
      vec3 excess=max(result-.884,vec3(0.));
      outputSky=result-artMix*excess*excess/(.116+excess);
    }
    outputSky=mix(outputSky,paintedSky,softSun+scroll);
  }
  return outputSky;
}
vec3 cloudSkyVisible(vec3 d,bool detail,bool needed){
  return cloudSkyRay(d,detail,needed,cameraPosition);
}
vec3 cloudSky(vec3 d,bool detail){return cloudSkyVisible(d,detail,true);}
#endif
// All surface paths use the live sky endpoints, including mirror views.
vec3 airPerspectiveTint(vec3 dir){
  float y=.15+.27*max(dir.y,0.);
  vec3 ambient=skyGradient(y);
  vec3 airTint=mix(ambient,vec3(.42,.661,.796),(.59-.31*artMix)*(1.-night)*(1.-dusk));
  float facing=clamp(dot(sunDir,dir),0.,1.);
  float weight=1.-artMix*(.57*cloudCover+.31*mist);
  float sunward=pow(facing,5.)*(1.-night)*weight;
  airTint+=vec3(.116,.09,.065)*sunward;
  // Near the key light the distant banks pick up pearly mist. Leave the
  // opposing view cooler to keep the silhouette of the middle hills.
  airTint+=artWeight(2.)*(vec3(.118,.063,-.01)*sunward+vec3(.03,-.02,.04)*(1.-night));
  airTint=mix(airTint,mix(vec3(.957,.917,.739),vec3(.148,.211,.25),night),.78*artWeight(3.));
  airTint=mix(airTint,mix(vec3(1.,.966,.858),vec3(.284,.327,.441),night),.47*artWeight(4.));
  vec3 lowTint=mix(vec3(.76,.844,.882),vec3(.173,.245,.367),night);
  lowTint+=vec3(.212,.053,-.064)*dusk;
  lowTint=mix(lowTint,ambient,.30*artMix+.19*artWeight(3.)+.13*artWeight(4.));
  lowTint+=vec3(.073,.061,.048)*snow*artMix*(1.-.57*night);
  airTint=mix(airTint,lowTint,.37*cloudCover+.5*mist);
  airTint*=1.-rain*vec3(.209,.167,.11);
  if(artStyle==6.){
    vec3 sunHaze=mix(vec3(1.,.952,.828),vec3(1.,.735,.534),dusk);
    sunHaze=mix(sunHaze,vec3(.326,.367,.553),night);
    vec3 sky=mix(ambient,sunHaze,.177+.464*sunward);
    sky=mix(sky,lowTint,.224*cloudCover+.537*mist);
    airTint=mix(airTint,sky*(1.-.178*rain),artMix);
  }else if(artStyle==7.){
    vec3 paper=mix(vec3(.966,.944,.892),vec3(.243,.264,.295),night);
    paper=mix(paper,lowSky,.12+.24*night)+vec3(.03,-.017,-.068)*dusk;
    airTint=mix(airTint,paper*(1.-.121*rain-.037*cloudCover+.043*snow),artMix);
  }
  return airTint;
}
// Extinction precedes weather. Clear-day silhouette layers are still
// attenuated by the same humidity integral in a shower or a fog bank.
float aerialPlanes(float base,float dist,float elevation,float ribbons){
  float shape=base;
  if(artStyle==0.){
    // Cut planes stay readable through a second row of shopfronts.
    shape=base*(.66+.265*smoothstep(102.,285.,dist));
  }else if(artStyle==1.){
    // Rack the background into three colour keys. Long transition zones
    // keep the colour of a parapet continuous while the car moves.
    shape=.118*smoothstep(73.,119.,dist)+.218*smoothstep(181.,252.,dist)
          +.295*smoothstep(361.,478.,dist)+.126*smoothstep(586.,865.,dist);
  }else if(artStyle==2.){
    float brightValley=(1.-smoothstep(9.,136.,elevation))*smoothstep(43.,204.,dist);
    shape=.78*base+.118*smoothstep(24.,157.,dist);
    shape+=(1.-shape)*brightValley*(.248+.93*ribbons);
  }else if(artStyle==3.){
    // Two tapering horizontal gaps follow the mountain range, in metres.
    // The first slips over the foothills, the second divides the peaks.
    float lower=1.-smoothstep(1.25,9.+22.*ribbons,abs(elevation-21.-57.*ribbons));
    float upper=1.-smoothstep(2.85,16.-46.*ribbons,abs(elevation-69.+113.*ribbons));
    float veil=lower*(.74+1.68*ribbons)+upper*(.67-2.05*ribbons);
    float layer=.118*smoothstep(58.,168.,dist)+.286*smoothstep(195.,442.,dist)
               +.312*smoothstep(467.,769.,dist);
    shape=layer+(1.-layer)*veil*smoothstep(108.,277.,dist);
  }else if(artStyle==4.){
    // Let paper show through the larger distant forms. A subtle tidal
    // line sits inside each wash, anchored to its physical position.
    float stain=smoothstep(88.,209.,dist);
    float pool=1.-smoothstep(.008,.071,abs(ribbons+.026));
    shape=base*.8+.103*smoothstep(17.,102.,dist)+stain*(.073-.072*pool);
  }else if(artStyle==6.){
    // Keep local colour in the foreground, with a warm low-lying haze
    // between the second and third row of trees and the distant mountains.
    float valley=1.-smoothstep(12.,128.,elevation);
    float shelf=valley*smoothstep(52.,178.,dist)*(1.-smoothstep(235.,521.,dist));
    shape=base*(.452+.437*smoothstep(98.,639.,dist))+.016*shelf;
  }else if(artStyle==7.){
    // Reserve wide gaps of white between the foothills. Near silhouettes
    // stay dark. Above the rolling bank, mountain peaks emerge in pale ink.
    float grade=.184*smoothstep(16.,98.,dist)+.213*smoothstep(81.,208.,dist)
               +.295*smoothstep(166.,452.,dist)+.234*smoothstep(391.,765.,dist);
    float valley=1.-smoothstep(5.,71.,elevation-184.*ribbons);
    float seam=1.-smoothstep(1.56,12.,abs(elevation-46.-121.*ribbons));
    float veil=smoothstep(79.,252.,dist)*(.719*valley+.322*seam);
    shape=grade+(1.-grade)*veil;
  }else{
    // Less aerosol above the valley. Keep colour separation between the
    // near bank (~350 m) and the skyline at 650-900 m on clear days.
    float altitude=smoothstep(11.,174.,elevation);
    shape=base*(.88-.174*altitude)+.046*smoothstep(310.,740.,dist);
  }
  return mix(base,min(.975,shape),artMix);
}
vec3 surfaceAtmosphere(vec3 rgb,vec3 pos,vec3 dir,float distanceToEye){
  float dist=max(0.,distanceToEye-7.);
#ifdef INTERIOR_LIGHTS
  if(chamberRow>=0)dist=0.;
#endif
  // Keep both the near path and the map path explicitly initialized on
  // ANGLE when this function is inlined into the shared scene shader.
  vec3 result=rgb;
  if(viewMode>.5)result=mix(rgb,airPerspectiveTint(dir),.026);
  else if(dist>0.){
    float low=1.-smoothstep(3.,72.,pos.y);
    float density=.00166+(low*.00059+.00047)*smoothstep(70.,350.,dist);
    float factor=1.-exp(-pow(dist*density*hazeScale,1.30));
    float humidity=mist*mist*.0118+rain*.00163;
    float ribbons=0.;
    float band=low*smoothstep(93.,319.,dist)*(1.-smoothstep(460.,720.,dist));
    bool extra=artMix>0.&&((dist>43.&&artStyle>=2.&&artStyle<=4.)||(dist>79.&&artStyle==7.));
    if(band>0.||extra||humidity>0.){
      vec2 st=(pos.xz*.032+vec2(breeze*.036,0.))/256.;
      ribbons=(textureLod(windNoise,st,0.).r-.5)*.162;
    }
    factor=clamp(factor+(ribbons+.117)*band,0.,.975);
    factor=aerialPlanes(factor,dist,pos.y,ribbons);
    // Integrate a shallow exponential layer along the segment. The treetops
    // emerge from low fog when the camera rises above the street.
    if(humidity>0.){
      float h0=max(0.,cameraPosition.y),h1=max(0.,pos.y);
      float dh=(h1-h0)*.058;
      float thickness=abs(dh)<.002?exp(-h0*.058):(exp(-h0*.058)-exp(-h1*.058))/dh;
      float path=dist*(.212+.788*thickness)*(1.+ribbons*1.552);
      factor=1.-(1.-factor)*exp(-path*humidity);
    }
    vec3 extinction=vec3(factor);
    if(artStyle==5.)extinction+=vec3(-.23,-.056,.212)*(factor*(1.-factor)*(1.-mist)*artMix);
    result=mix(rgb,airPerspectiveTint(dir),extinction);
  }
  return result;
}
vec3 aerial(vec3 rgb,vec3 pos,float distanceToEye){
  vec3 ray=pos-cameraPosition;
  vec3 dir=ray*inversesqrt(max(1e-8,dot(ray,ray)));
  return surfaceAtmosphere(rgb,pos,dir,distanceToEye);
}
