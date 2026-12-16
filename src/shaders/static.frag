varying vec3 vWorld;
varying vec3 vAnchor;
varying vec2 vSpanMoment;
varying vec3 vN;
varying vec3 vPigment;
varying vec2 vUv;
flat varying int kind;
uniform sampler2D calligraphy;
#define PAINTED_TREE 1
#include <crowns>
uniform sampler2D meadowMap;
uniform sampler2D wetReflection;
uniform mat4 wetMatrix;
uniform float wetReflectOn;
uniform float cover;
uniform vec3 soleL;
uniform vec3 soleR;
uniform float stance;
uniform vec4 detailBand;
uniform float coverageSamples;
uniform float temporalTags;
uniform float motionOwner;
uniform vec3 detailEye;
uniform mat4 diningRoom;
uniform float cellSpace;
uniform float portableLight;
uniform int backupCount;
uniform vec4 backupLights[6];

// The coach material shares the city's lighting and the same shader key
// for all models, but never draws grass, shore foam, roofs or waterfalls.
#ifdef COACH_PARTS
const bool cityModel=false;
#else
const bool cityModel=true;
#endif
#include <district_style>

// Backup lamps have their own power source. Give struck faces a local
// pool of light, with a small cool fill around the visitor even when the
// hand lamp is off. The height cutoff separates bridges and room floors.
vec3 backupSpill(vec3 p,vec3 n,vec3 c){
  vec3 v=subject+vec3(0.,1.18,0.)-p;
  float r2=dot(v,v);
  float fill=1.-smoothstep(.5,12.,r2);
  float carry=portableLight*(1.-smoothstep(1.,52.,r2))/(1.+.16*r2);
  vec3 light=vec3(.105,.157,.24)*fill+vec3(.91,.96,1.)*carry*
    (.29+.71*max(0.,dot(n,v)*inversesqrt(max(.01,r2))));
  for(int i=0;i<6;i++){
    if(i>=backupCount)break;
    vec4 source=backupLights[i];
    v=source.xyz-p;
    r2=dot(v,v);
    if(r2>51.||abs(v.y)>3.85)continue;
    float fall=1.-r2/51.;
    float angle=max(0.,dot(n,v)*inversesqrt(max(.016,r2)));
    light+=vec3(1.53,.98,.408)*source.w*fall*fall*(.20+.8*angle)/(1.+.178*r2);
  }
  return light*(c+.063);
}

// Snow rests on sun-exposed horizontal surfaces. A stable, metre-scale
// variation keeps small drifts on roofs and uneven patches on the paving.
vec3 frost(vec3 c,int k,vec3 p,vec3 normal,float sky){
  if(p.y>85.||p.y<-.23||sky<.63||normal.y<.32)return c;
  bool roof=k==6||k==37||k==50;
  bool garden=k==10||k==31||k==41||k==42||k==43;
  if(!roof&&!garden&&k!=1&&k!=2&&k!=5&&k!=11&&k!=23&&k!=24&&k!=39&&k!=48)return c;
  float drift=wind(p.xz*.532+vec2(.03,.21)*p.y);
  float slope=smoothstep(.32,.88,normal.y+drift*.12);
  float powder=cover*slope*smoothstep(.63,.92,sky)*(.64+.32*drift);
  if(k==5)powder*=.81;
  return mix(c,vec3(.854,.939,1.)*(.94+.081*drift),powder);
}

vec4 lampTexel(int id){
  return texelFetch(lampGrid,ivec2(id&1023,id>>10),0);
}
// The diffuse probe carries light around a corner. Direct light and its
// view-dependent highlights only reach surfaces facing the lantern.
vec2 lampResponse(vec3 p,vec3 n,vec3 mirror,float rough,float wet){
  ivec2 tile=ivec2(floor(p.xz*.25))+ivec2(64,48);
  if(any(lessThan(tile,ivec2(0)))||any(greaterThanEqual(tile,ivec2(128,96))))return vec2(0.);
  ivec2 span=ivec2(lampTexel(tile.x+128*tile.y).xy);
  vec2 energy=vec2(.0);
  float gloss=mix(rough,.2,wet);
  float focus=mix(51.,7.,gloss);
  float cinema=artWeight(2.),measured=artWeight(5.);
  focus*=1.+cinema*.62+measured*(.138+.68*wet);
  for(int j=0;j<span.y;j++){
    vec4 point=lampTexel(span.x+j);
    vec3 v=point.xyz-p;
    float r2=dot(v,v);
    if(r2>=100.)continue;
    vec3 L=v*inversesqrt(max(.015,r2));
    float angle=max(.0,dot(n,L));
#ifdef LITE_BUILD
    // Both diffuse and specular response vanish behind the receiving plane.
    if(angle<=0.)continue;
#endif
    float fall=1.-r2*.01;
    float down=smoothstep(1.8,5.65,v.y)*max(.0,n.y);
    // Lift the spill at the foot of a high, suspended row of lamps.
    // Long lateral rays retain a tighter radius than light from above.
    float energyIn=point.w*fall*fall*(1.+down*1.56)/(1.+r2*.204);
    // Film light has a concentrated core and a pool of reflected light.
    // A real lamp dies away faster away from its own footprint.
    energyIn*=1.+cinema*(.661*fall-.38)+measured*(1.86/(1.+.165*r2)-.316);
    float spec=pow(max(.0,dot(mirror,L)),focus);
    energy+=energyIn*vec2(angle,spec*smoothstep(.0,.24,angle));
  }
  return energy/(1.+energy*vec2(.53,.87)*(1.-.315*measured-.177*cinema));
}

float grain(vec2 p) {
#ifdef LITE_BUILD
  // Match the combined variance of the two grain frequencies.
  return (wind(p*1.3)-.5)*.08944;
#else
  return (wind(p*1.3)-.5)*.08+(wind(p*9.)-.5)*.04;
#endif
}
vec3 projectPigment(vec3 c,int k) {
  // Sun-bleached stone next to charcoal metalwork, mineral pigments on timber.
  float y=dot(c,vec3(.31,.58,.11));
  float red=smoothstep(.09,.35,c.r-max(c.g,c.b));
  float green=smoothstep(.03,.23,c.g-max(c.r,c.b));
  float pigment=k==45||k==46||k==49?.894:k==2||k==7||k==47?.853:.801;
  c=mix(vec3(y),c,pigment);
  c*=1.-.135*smoothstep(.37,.97,y);
  c*=mix(vec3(1.),vec3(.921,.89,.82),red);
  c+=green*vec3(.029,.011,.024);
  if(k==7)c=mix(c,vec3(.889,.686,.357),.26);
  if(k==6||k==37)c*=vec3(.84,.842,.80);
  if(k==1||k==23||k==39)c=mix(c,vec3(dot(c,vec3(.24,.67,.09))),.28);
  return c;
}
#ifdef COMPACT_BUILD
// Keep derivatives outside the visibility branch so detail that fades in
// across one quad always uses the same mip level as its neighbours.
float visibleNoise(vec2 st,float amount){
  vec2 uv=st/256.;
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  if(amount<=0.)return .5;
  return .5+amount*(textureGrad(windNoise,uv,dx,dy).r-.5);
}
// The water and wet-ground cameras share the visible scene's palette,
// animated sunlight, local irradiance and air. Their smaller images only
// resolve broad surface shading and the luminous cores of fixtures.
vec3 reflectedScene(int k,bool foliage,vec3 p,vec3 n,vec3 eye,vec3 c,float dist,float shadow,vec4 field,float cloud){
  float ndot=dot(n,sunDir);
  if(cover>.001&&chamberRow<0)c=frost(c,k,p,n,field.r);
  float wet=wetness*smoothstep(.21,.835,field.r)*smoothstep(-.04,.8,n.y);
  float overcast=cloudCover*cloudCover;
  vec3 day=ambientTint*(1.+vec3(.117,.088,.024)*overcast);
  vec3 light,add=vec3(0.);
  if(foliage){
    float sun=(.2+.8*shadow)*(.55*smoothstep(-.14,.03,ndot)+.45*smoothstep(.43,.51,ndot));
    light=mix(day*vec3(.698,.853,.933),highTint*vec3(1.095,1.027,.894),sun*cloud);
    light*=(.73+.27*field.r)*(.8+.2*field.g);
    if(k!=9&&k!=31)light+=.095*highTint;
    add=vec3(.098,.077,.014)*max(0.,sun-.39)*cloud;
    c*=1.-.069*wet;
  }else if(k==17){
    light=vec3(1.06);
  }else if(k==18){
    light=mix(day*vec3(.716,.836,.911),highTint,(.57*max(ndot,0.)+.06)*cloud);
    c=mix(c,horizon,(1.-smoothstep(5.,130.,p.y))*.14);
    if(vUv.x< -9.)add=vec3(1.2,.85,.36)*(night+.48*dusk)*(1.-blackout);
  }else if(k==19||k==20){
    light=mix(ambientTint,highTint,.63);
    // Retain the moving white water at its original speed. The fine
    // second octave becomes a mean contribution in the smaller image.
    float streak=wind(vec2(vUv.x*4.5,vUv.y*.53+clockSec*3.4))+.17;
    c=mix(c,vec3(.97,1.,1.),smoothstep(.6,1.09,streak)*.85+vUv.y*.008);
    add=vec3(.045,.073,.098);
  }else{
    float up=n.y*.5+.5;
    float soft=mix(shadow,.68,.701*overcast);
    float low=(1.-smoothstep(.07,1.15,p.y))*(1.-abs(n.y));
    vec3 fill=day*(.68+.32*up)*(1.-.16*low)*(.866+.134*soft);
    fill+=vec3(.094,.066,.042)*(.91-.81*up)*(1.-night*.8);
    fill*=mix(vec3(.766,.702,.669),vec3(1.),field.r)*field.g;
    fill*=1.+vec3(.164,-.043,-.121)*field.b;
    fill+=vec3(.086,.042,.006)*(1.-field.r)*(1.-night);
    fill+=vec3(.076,.041,.019)*(1.-up)*(.52+.48*field.r)*field.g*(1.-night*.86);
    fill+=vec3(.028,.052,.083)*max(n.y,0.)*field.r*(1.-soft);
    vec3 direct=max(vec3(.012),highTint*highTint*1.158-ambientTint*ambientTint*.55);
    float sun=shadow*cloud*smoothstep(-.085,.179,ndot)*(1.-.27*rain);
    light=sqrt(fill*fill+direct*sun*(.108+.98*pow(max(.0,ndot),.761)));
    if(k==14){
      light=max(light,vec3(.82,.755,.705)*(.97-.37*night));
    }else if(k==12||k==28){
      float amount=.9*night+.54*dusk;
      light=mix(light,vec3(1.075,1.04,1.),.27+.7*amount);
      add=vec3(.26,.135,.01)*amount;
    }else if(k==51){
      float amount=.87*night+.69*dusk;
      float silk=sin(clamp(vUv.y,0.,1.)*3.1415926);
      float facing=clamp(dot(eye,n),0.,1.);
      c=vPigment*(.86+.14*silk);
      light=mix(light,vec3(.993,.86,.79),.26+amount*.56);
      add=vec3(1.,.413,.087)*silk*.405*(.599+.364*facing);
      add+=vec3(.156,.216,.102)*(silk*silk*silk*silk)*(.28+.72*facing);
      add*=.33+amount*.82;
    }else{
      add=mirrorFinish(k,c,n,eye,wet,soft,cloud);
      if(k==29||k==30)light=mix(light,highTint,.12);
    }
  }
  vec3 rgb=c*light+add;
  // The voxel field includes every local light. Retain the warm pool
  // without walking the per-tile lamp list for a second specular lobe.
  if(k!=51&&k!=28&&k!=12&&k!=17&&k!=18){
    float pool=field.a*(.136+.153*(1.-field.r)+.338*dusk+.509*night);
    rgb+=c*vec3(1.,.585,.261)*min(1.21,pool)*field.g+vec3(.028,.012,.005)*pool;
  }
  if(p.y<-1.85)rgb=mix(rgb,vec3(.09,.40,.46)*highTint,.5*smoothstep(1.85,3.74,-p.y));
  if(k==15&&vUv.x>2.5)rgb=mix(rgb,vPigment*mix(ambientTint,highTint,.79)*1.06,.58);
  return rgb;
}
#endif
// Apply the car finish exactly once, after choosing the visible or
// reflected surface. Expanding the entire car program twice in a compact
// edition fragment can exhaust the D3D compiler's stack at link time.
struct PanelInput {vec3 n;vec3 dye;float rough;float sky;};
vec3 detailedScene(int k,bool foliage,vec3 p,vec3 geom,vec3 eye,vec3 c,float dist,
    float shadow,vec4 field,float drawn,out float cloud,out PanelInput panel){
  vec3 n=geom,drawnPigment=c;
  vec2 uv=vUv;
  float rough=.72;
  float patina=0.;
  // Enamel, mineral and lacquered joinery get different edge profiles.
  // The UV moment is valid only on a planar face starting at zero. Reject
  // cylinder sections and atlas strips whose inferred extent is not constant.
  bool wood=lacquered(k),ornament=gilded(k)||k==45||k==25;
  bool reveal=panes(k)||plastered(k)||k==48;
  bool softCel=artStyle==6.&&drawn>0.;
  bool brush=artStyle==7.&&drawn>0.;
  bool plant=foliage||cityModel&&(k==10||k==41||(k==18&&uv.x> -5.&&uv.x< -4.001));
  float edgeMask=0.,groove=0.;
  vec2 taper=vec2(0.);
  if(artMix>0.&&viewMode<.5&&(wood||ornament||reveal)&&dist<46.*detailZoom){
    vec2 span=vSpanMoment/max(uv,vec2(.00001));
    vec2 derivative=max(fwidth(uv),vec2(.00001));
    vec2 valid=step(vec2(.00002),derivative)*(1.-smoothstep(vec2(.01),vec2(.08),fwidth(span)/derivative));
    valid*=smoothstep(vec2(.039),vec2(.112),span);
    vec2 d=max(vec2(0.),min(uv,span-uv));
    vec2 direction=sign(uv-span*.5);
    if(softCel||brush){
      // Build.box uses [0,L]. The six flats of Build.bevel use
      // [-L/2,+L/2], for which the interpolated second moment is
      // constant. Negative UVs must never collapse to a false joint.
      vec2 halfSpan=sqrt(max(vSpanMoment,vec2(0.)));
      vec2 slope=fwidth(vSpanMoment)/derivative;
      vec2 centered=(1.-smoothstep(vec2(.004),vec2(.039),slope/max(halfSpan,vec2(.031))));
      vec2 centerValid=step(vec2(.00002),derivative)*smoothstep(vec2(.039),vec2(.112),2.*halfSpan);
      valid=mix(valid*step(vec2(.00001),uv),centerValid,centered);
      d=mix(d,max(vec2(.0),halfSpan-abs(uv)),centered);
      direction=mix(direction,sign(uv),centered);
      span=mix(span,2.*halfSpan,centered);
    }
    float range=(1.-smoothstep(18.,46.,dist/detailZoom))*artMix;
    float width=(wood?.0126:ornament?.0065:.0173)*(1.+.495*artWeight(0.)-.267*artWeight(5.));
    vec2 aa=derivative*.6;
    vec2 fade=valid*range*min(vec2(1.),vec2(width*1.4)/derivative);
    vec2 edge=(1.-smoothstep(max(vec2(0.),vec2(width*.31)-aa),vec2(width)+aa,d))*fade;
    taper=edge*direction;
    edgeMask=max(edge.x,edge.y);
    if(artStyle==0.||artStyle==3.||artStyle==1.||softCel||brush){
      float inset=ornament?.014:wood?.036:.081;
      vec2 crease=(1.-smoothstep(vec2(0.),vec2(.0038)+aa,abs(d-inset)))*fade;
      crease*=min(vec2(1.),.009/derivative)*smoothstep(vec2(.254),vec2(.396),span);
      groove=max(crease.x,crease.y);
      // Board profiles are aligned with the physical ends of one panel.
      // The opposed bevel signs make a warm lip on one side of the inset
      // and a narrow turning shadow on its opposite side. Reject warped
      // or cylindrical UVs so pillars keep their uninterrupted grain.
      if(softCel&&wood){
        float fieldWidth=min(span.x,span.y);
        float stop=min(valid.x,valid.y)*smoothstep(.16,.37,fieldWidth)*range;
        float joint=min(.064,.13*fieldWidth);
        vec2 lip=1.-smoothstep(vec2(.0),vec2(.011)+aa,abs(d-joint+.014));
        vec2 roll=1.-smoothstep(vec2(.0),vec2(.021)+aa,abs(d-joint-.019));
        vec2 bevel=(.84*lip-.92*roll)*stop*min(vec2(1.),.027/derivative);
        taper+=bevel*direction;
        vec2 recess=(1.-smoothstep(vec2(.0),vec2(.009)+aa,abs(d-joint)))*min(vec2(1.),.015/derivative);
        groove=max(groove,max(recess.x,recess.y)*stop);
      }
    }
  }
  float cavity=1.;
  if(drawn<1.||softCel&&!plant&&mirrorPass<.5){
#ifdef COACH_PARTS
    // Coachwork has its own clear layer and panelFinish. Anchor the trim
    // grain to the moving car. One atlas pair covers upholstery, wood,
    // rubber and metal without triplanar terrain or masonry parallax.
    if(k!=40&&k!=27&&k!=14&&k!=17&&pbrReady>.5&&dist<72.*detailZoom){
      bool rubber=k==26;
      float layer=rubber||k==13?12.:k==2?15.:k==45?10.:9.;
      vec2 st=k==13?uv*vec2(1.41,1.21):(vAnchor.xy+vAnchor.z*vec2(.627,.881))*(rubber?1.79:.76);
      Relief mat=survey(st,layer);
      float influence=(1.-smoothstep(21.,72.,dist/detailZoom))*(.32+.68*artSurface);
      patina=dot(mat.pigment,vec3(.26,.64,.10));
      rough=mix(rough,rubber?.853+.07*mat.rough:k==13?.856:mat.rough,influence);
      c*=1.+clamp(patina,-.8,.8)*influence*(wood?.472:.167);
      cavity=mix(1.,mat.cavity,.186*influence);
      n=normalize(n+orthogonalDetail(n,p,st,mat.slope)*.215*influence);
    }
#else
    if(!foliage&&k!=15&&k!=51)substrate(k,p,n,uv,c,rough,cavity,patina,dist);
#endif
    if(artMix>0.&&viewMode<.5&&(wood||ornament||reveal)&&dist<46.*detailZoom){
      float slope=panes(k)?-.516:(artStyle==5.?.582:.411);
      vec3 bevel=orthogonalDetail(geom,p,uv,taper);
      n=normalize(n+bevel*slope);
      float wear=edgeMask*(.44+.56*artSurface);
      rough=mix(rough,max(.185,rough*.618),wear);
      if(artStyle==0.){
        c*=1.-.184*groove;
        c+=mix(vec3(.026,.042,.063),vec3(.106,.087,.061),float(wood||ornament))*wear;
      }else if(artStyle==5.){
        c=mix(c,c*.75+vec3(.164,.135,.103),wear*(.283+.341*smoothstep(.0,.34,patina)));
      }
    }
    if(cityModel&&k==6){
      // Half-round covers and recessed runoff channels share an exact pitch
      // with the near-field ridge mesh. Round their normals before direct light.
      float across=fract(uv.x+.5)-.5;
      float slope=sin(across*6.2831853);
      float tooth=1.-smoothstep(.03,.09,fract(uv.y));
      float tileVis=1.-smoothstep(.14,.57,max(fwidth(uv.x),fwidth(uv.y)));
      n=normalize(n+orthogonalDetail(n,p,uv,vec2(slope*(.52-.56*abs(across)),tooth*.39))*tileVis*
        mix(1.,artSurface*(1.29-.43*artWeight(1.)-.23*artWeight(4.)),artMix));
      rough=.41+rough*.16;
    }
    if(k==7||k==47||k==45||k==46)rough=mix(.24,.52,rough);
    if(k==40)rough=.315;
    if(k==44||k==49)rough*=.727;
    if(cityModel&&(k==1||k==23||k==39)){
      float mottling=wind(p.xz*.294+vec2(1.87,1.04))*1.06+patina*.77;
      c*=.949+.071*mottling;
      rough=clamp(rough*.79+.088+.135*(mottling-.5),.19,.84);
    }
    if(cityModel&&k==49&&dist<42.){
      // A fine mineral seam within the stone itself. The masks run in
      // metres across cut faces and strip out long before they reach a pixel.
      vec2 st=p.xz+vec2(.32,-.71)*p.y;
      float strata=wind(st*1.762+vec2(2.32,-1.58));
      float vein=wind(st*vec2(4.76,1.977)+vec2(.53,2.41)*strata);
      float core=abs(vein-.492+patina*.134);
      float width=clamp(fwidth(vein),.001,.4);
      float visible=(1.-smoothstep(.019,.174,width))*(1.-smoothstep(13.,42.,dist));
      float seam=(1.-smoothstep(.003,.038+width*.52,core))*visible;
      float jade=smoothstep(.014,.083,c.g-c.r);
      c*=1.+visible*(strata-.447)*.071;
      c*=1.-mix(vec3(.061,.082,.091),vec3(.126,.082,.076),jade)*seam;
      rough=clamp(rough+visible*(strata-.5)*.166+.069*seam,.24,.862);
    }
  }
  if(softCel)drawnPigment=c;
  float ndot=dot(n,sunDir);
  float low=1.-smoothstep(.07,1.15,p.y);
  float up=n.y*.5+.5;
  float sun=shadow*smoothstep(-.085,.179,ndot);
#ifdef COMPACT_BUILD
  // Leaves scatter even on the back face. Glass has its own sun glint.
  bool glazingSurface=k==8||k==27||k==34;
  cloud=sunlightVisible(p,drawn>0.||foliage||k==18||(glazingSurface?shadow:sun)>0.);
  float fine=1.-smoothstep(24.,56.,dist/detailZoom);
#else
  cloud=sunlightAt(p);
#endif
  float bounce=1.-.16*low*(1.-abs(n.y));
  bool vehiclePanel=cellSpace<.5&&viewMode<.5&&(k==40||k==26);
  bool solid=!foliage&&k!=14&&k!=12&&k!=17&&k!=18&&k!=19&&k!=20&&k!=28&&!panes(k)&&k!=51;
  float physical=solid&&!vehiclePanel&&viewMode<.5?artWeight(5.):0.;
  float moisture=wetness*smoothstep(.21,.835,field.r)*smoothstep(-.04,.8,geom.y);
  if(physical>0.&&wetness>.0){
    // Crevices hold the first water. Vertical plaster and covered timber dry
    // quickly; standing puddles are treated once more below the curb.
    float pocket=clamp(.31-patina*.91+1.33*(1.-cavity),.0,1.);
    float face=clamp(geom.y*.94+.121*rain,.0,1.);
    float damp=smoothstep(.21,.84,field.r)*wetness*face;
    moisture=mix(moisture,damp*(.418+.582*smoothstep(.046,.626,pocket+wetness*.231)),physical);
    if(lacquered(k)||k==21){
      c*=1.-physical*moisture*.153;
      rough=mix(rough,max(.175,rough*.607),moisture*physical);
    }
  }
  float softShadow=mix(shadow,.68,.701*cloudCover*cloudCover);
  float skyVisibility=(.58+.42*softShadow)*(.30+.70*field.r)*field.g;
  vec3 daylight=mix(ambientTint,ambientTint*vec3(1.117,1.088,1.024),cloudCover*cloudCover);
  float rim=1.-clamp(dot(eye,n),0.,1.);
  vec3 mirror=reflect(-eye,n);
  vec3 rgb=vec3(0.);
  vec3 radiance=vec3(0.);
  if(drawn<1.){
    if(k==6||k==50||k==11||k==24||k==21||k==4||k==48){
      c*=1.-.156*moisture;
      rough=mix(rough,.226,moisture*.77);
    }
    if(k==5||k==1||k==23||k==39||k==49){
      // Wet pores retain their own normal below a finer, clear surface coat.
      rough=mix(rough,max(.213,rough*.637),moisture);
      c*=1.-moisture*(k==5?.191:.062);
    }
    vec3 light=vec3(0.),incoming=vec3(0.);
    if(!foliage&&k!=17&&k!=18&&k!=19&&k!=20){
      vec3 lightColor=daylight*(.68+.32*up)*bounce*(.866+.134*softShadow);
      lightColor+=vec3(.094,.066,.042)*(.91-.81*up)*(1.-night*.8);
      lightColor*=mix(vec3(.766,.702,.669),vec3(1.),field.r)*field.g;
      lightColor*=1.+vec3(.164,-.043,-.121)*field.b;
      lightColor+=vec3(.086,.042,.006)*(1.-field.r)*(1.-night);
      // Keep the lower face of a roof cool in the shade, but pick up warm
      // diffuse bounce from paving and neighbouring red pillars.
      float underside=(1.-up)*(.52+.48*field.r)*field.g;
      lightColor+=vec3(.076,.041,.019)*underside*(1.-night*.86);
      lightColor+=vec3(.028,.052,.083)*max(geom.y,0.)*field.r*(1.-softShadow);
      float openSide=smoothstep(-.94,.6,dot(geom.xz,-sunDir.xz));
      vec3 glancing=mix(vec3(.049,.075,.117),vec3(.058,.081,.132),night);
      lightColor+=glancing*openSide*(1.-abs(geom.y))*field.r*(1.-softShadow)*.628;
      // Directional colour spill from mineral paving, red joinery and gardens.
      // The local voxel records the predominant pigment as a signed value.
      vec3 bounceHue=mix(vec3(.034,.103,.083),vec3(.142,.054,.016),smoothstep(-.25,.25,field.b));
      lightColor+=bounceHue*abs(field.b)*(1.-.72*up)*field.g*(1.-.78*night);
      vec3 direct=max(vec3(.012),highTint*highTint*1.158-ambientTint*ambientTint*.55);
      incoming=campusIncident(k,geom,n,lightColor,direct,cavity,ndot,sun,cloud,dist);
      light=sqrt(max(incoming,vec3(.0)));
    }
    vec3 add=vec3(0.);
    float highlight=max(0.,dot(sunDir,mirror));
    if(cityModel&&(k==1||k==4||k==23||k==39||k==49||k==44||k==48)){
      if(k==4&&p.y<.1){
        float moss=(1.-smoothstep(-2.61,-1.15,p.y+patina*.9+wind(p.xz*.84)*.57));
        c=mix(c,vec3(.16,.255,.212),moss*.57);
      }
      // Limestone and the inlaid shell scatter a little blue skylight near
      // grazing angles. Honed paving has a softer, less saturated reflection.
      float satin=smoothstep(.19,.916,rim)*(1.-.611*rough)*skyVisibility;
      vec3 shade=k==49?vec3(.047,.076,.086):vec3(.027,.039,.055);
      add+=shade*satin*highTint*(1.-.79*moisture);
    }else if(k==45){
      float cool=smoothstep(-.26,.23,mirror.y);
      float flash=smoothstep(.102,.191,mirror.y)*(1.-smoothstep(.216,.339,mirror.y));
      add+=vec3(.055,.087,.109)*(.67*cool+.64*flash)*skyVisibility*(1.-.57*night);
      c*=vec3(.976,1.016,1.021);
    }else if(plastered(k)){
#ifdef COMPACT_BUILD
      float grainTone=visibleNoise((p.xz+p.y*vec2(.14,.85))*1.3,fine)-.5;
      c*=.926+.071*smoothstep(.0,1.65,uv.y)+grainTone*(.08944*.26);
      float lime=visibleNoise(vec2((p.x+p.z)*2.72,p.y*.53)+patina*.63,uv.y<1.217?1.:0.);
#else
      c*=.926+.071*smoothstep(.0,1.65,uv.y)+grain(p.xz+p.y*vec2(.14,.85))*.26;
      float lime=wind(vec2((p.x+p.z)*2.72,p.y*.53)+patina*.63);
#endif
      float stain=(1.-smoothstep(.03,.644+lime*.573,uv.y))*(1.-abs(geom.y));
      c*=1.-vec3(.074,.058,.056)*stain*(.71+.72*wetness)*smoothstep(.208,.696,lime);
    }else if(cityModel&&k==5){
#ifdef COMPACT_BUILD
      c*=.968+(visibleNoise(p.xz*1.3,fine)-.5)*(.08944*.76);
#else
      c*=.968+grain(p.xz)*.76;
#endif
      add+=vec3(.034,.045,.063)*rim*rim*sun*cloud;
    }else if(k==2||k==46){
#ifdef COMPACT_BUILD
      float grainVis=1.-smoothstep(.007,.055,max(fwidth(uv.x),fwidth(uv.y)));
      float fibre=visibleNoise(uv.yx*vec2(61.,2.31)+patina*.52,grainVis>0.?fine:0.);
#else
      float fibre=wind(uv.yx*vec2(61.,2.31)+patina*.52);
      float grainVis=1.-smoothstep(.007,.055,max(fwidth(uv.x),fwidth(uv.y)));
#endif
      c*=1.+.141*(fibre-.49)*grainVis;
      c=mix(c,c*vec3(1.055,.989,.964),smoothstep(.09,.26,c.r-c.g));
      if(k==46){
        float coat=pow(rim,3.2)*field.r;
        add+=vec3(.044,.025,.023)*coat*softShadow;
        add+=vec3(.039,.046,.064)*coat*smoothstep(-.44,.56,mirror.y);
      }
    }else if(k==13||k==32){
      vec2 weft=uv*vec2(279.,234.);
      float thread=(sin(weft.x)*sin(weft.y))*(1.-smoothstep(.44,2.55,length(fwidth(weft))));
      c*=1.+.051*thread;
      add+=highTint*pow(rim,3.4)*(.019+.12*sun);
    }else if(cityModel&&(k==6||k==37)){
      float r=uv.x;
      float aa=max(.01,fwidth(r));
      float mask=1.-smoothstep(.17,.56,max(aa,fwidth(uv.y)));
      float roll=cos(6.2831853*r);
      float lip=1.-smoothstep(.02,.052+fwidth(uv.y),fract(uv.y));
      float cell=hash21(floor(uv+vec2(0.,.03)));
      c*=1.+(.148*roll+.071*max(0.,roll)-.288*lip+.164*(cell-.5))*mask;
      float glaze=smoothstep(.174,.958,mirror.y)*(.64+.36*roll*mask);
      add+=vec3(.028,.052,.069)*sun*rim*cloud;
      add+=vec3(.037,.061,.075)*glaze*skyVisibility*(1.-.552*night);
    }else if(cityModel&&k==50){
      float seam=fract(uv.y);
      float detail=1.-smoothstep(.12,.68,fwidth(uv.y));
      float band=1.-smoothstep(.023,.084,seam);
      float lip=1.-smoothstep(.027,.067,1.-seam);
      c*=1.+detail*(.124*lip-.272*band-.186*pow(abs(2.*uv.x-1.),3.));
      rough=.403+rough*.17;
      float crest=1.-smoothstep(.106,.386,abs(uv.x-.5));
      float clear=1.-smoothstep(.094,.475,fwidth(uv.x));
      float lustre=.306+.694*mix(.44,crest,clear);
      add+=vec3(.031,.054,.071)*lustre*skyVisibility*(1.-.54*night);
    }else if(k==7||k==40||k==47){
      vec3 reflection=reflect(-eye,n);
      float flash=.21*smoothstep(.02,.33,reflection.y);
      add+=mix(vec3(1.,.90,.59),vec3(.86,.94,1.),float(k==40))*flash*.29*(.26+.74*shadow);
      if(k==40){
        // The upper clearcoat and the underlying metallic paint carry
        // distinct highlights, with a broad band across curved fenders.
        float line=smoothstep(.036,.108,reflection.y)*(1.-smoothstep(.118,.316,reflection.y));
        add+=vec3(.095,.143,.185)*pow(rim,3.)*(.66+.34*field.r);
        add+=vec3(.063,.078,.103)*line*(1.-.61*night)*(.52+.48*field.r);
        c*=1.+.059*(up-.5);
      }
      if(vehiclePanel)add*=1.-artMix;
      if(k==7||k==47){
        c*=.936+.117*sin(n.y*7.+.2);
        float edge=smoothstep(.47,.963,rim);
        vec3 hue=k==47?vec3(.152,.086,.038):vec3(.206,.137,.057);
        add+=hue*edge*(.26+.74*softShadow)*highTint;
        float polish=smoothstep(.086,.219,mirror.y)*(1.-smoothstep(.252,.571,mirror.y));
        add+=vec3(.116,.078,.028)*polish*(.47+.53*softShadow)*skyVisibility*highTint;
        if(k==47){
          float oxide=smoothstep(.56,.77,wind(p.xz*7.45+p.y*4.26)+patina*.73);
          c=mix(c,c*vec3(.58,.928,1.116),oxide*(1.-up)*.68);
          rough+=oxide*.061;
        }
      }
    }else if(k==8||k==27||k==34){
      vec3 ref=reflect(-eye,n);
      float glint=smoothstep(.12,.68,ref.y);
      float band=smoothstep(.148,.19,ref.y)*(1.-smoothstep(.2,.267,ref.y));
      c*=k==27?.592:.526;
      float far=smoothstep(27.,136.,dist/detailZoom);
      float fres=.11+.89*pow(rim,3.42);
      float streak=.0;
      if(rain>.01&&dist<44.){
        vec2 pane=vec2(dot(p.xz,vec2(-geom.z,geom.x)),p.y);
        float flake=wind(pane*vec2(76.1,2.42)+vec2(7.,clockSec*.97));
        streak=rain*smoothstep(.112,.739,field.r)*smoothstep(.641,.932,flake)*(1.-smoothstep(11.,44.,dist));
        ref=normalize(ref+vec3(geom.z,.14,-geom.x)*streak*.057);
      }
      vec3 sky=skyGradient(sqrt(max(.0,ref.y)));
      vec3 glazing=sky*.58;
      if(artMirror>0.)glazing=siteRadiance(p,ref,(k==27?.85:1.166)+1.33*far+streak*1.14);
      glazing=mix(glazing,sky,.24*glint);
      add+=glazing*envMix*(.245+.294*fres+.203*glint)*(1.-.27*night);
      add+=vec3(.213,.291,.379)*(.436*glint+.265*band+.35*rim)*(.89-.63*night);
      add+=vec3(1.,.95,.86)*pow(highlight,86.)*shadow*cloud*.69;
      add+=vec3(.083,.101,.114)*streak*(.23+.77*glint);
      if(artStyle==0.&&artMix>0.){
        // A clean sky band and dark joint run across a whole bay. They
        // change with the reflected direction and end at the actual frame.
        float high=smoothstep(.03,.13,ref.y);
        float breakLine=smoothstep(.116,.133,ref.y)*(1.-smoothstep(.146,.19,ref.y));
        float sheen=smoothstep(.318,.386,ref.y)*(1.-smoothstep(.46,.627,ref.y));
        vec3 glass=.31*glazing*(.59+.41*high)+.13*sky*high;
        glass+=vec3(.091,.144,.21)*(.47+sheen+1.116*breakLine)*(.23+.77*field.r);
        glass+=vec3(.18,.186,.178)*pow(highlight,46.)*cloud*shadow;
        add=mix(add,glass*(.347+.653*(1.-night)),.94*artMix);
      }else if(artStyle==2.&&artMix>0.){
        // Sample the moving bank seen from the pane, not from the eye.
        // The occlusion and the solar image have separate footprints.
        float skyPart=smoothstep(-.072,.474,ref.y)*field.r;
        float bank=0.;
        if(artMirror>0.&&ref.y>.03&&mirrorPass<.5&&night<1.)
          bank=projectedCover(p,ref)*smoothstep(.03,.146,ref.y);
        vec3 vault=mix(sky,min(vec3(1.212),highTint*1.16),.89*bank);
        vec3 scene=mix(glazing*.735,vault,skyPart);
        float sunSpot=pow(highlight,86.)+.316*pow(highlight,17.);
        vec3 shine=(scene+vec3(.057,.091,.173))*(.24+.23*glint+.33*fres);
        shine+=sunSpot*shadow*cloud*highTint*1.19;
        add=mix(add,shine+streak*vec3(.05,.07,.1),artMix);
      }else if(artStyle==5.&&artMix>0.){
        float gate=.045+.955*fifth(rim);
        vec3 pane=glazing*mix(.9,1.26,gate)+sky*streak*.116;
        vec3 transmitted=light*c*(1.-gate);
        vec3 sheet=mineralLinear(transmitted)+mineralLinear(pane)*(.164+.789*gate)*field.r;
        sheet+=pow(highlight,159.)*mineralLinear(highTint)*cloud*shadow*.717;
        add=mix(add,mineralEncode(sheet),artMix);
        light*=1.-artMix;
      }
#ifdef COMPACT_BUILD
      if(k!=27&&night+dusk>0.){
#else
      if(k!=27){
#endif
        float warm=k==34?1.:.42;
        // Stable occupancy per window bay, with staggered closing at dusk.
        vec2 facade=vec2(p.x+p.z,p.y);
        float key=hash21(floor(facade/vec2(3.29,3.51)));
        float occupancy=smoothstep(.076,.36,key+.13*dusk);
        vec3 lamp=mix(vec3(.93,.66,.32),vec3(.536,.783,.956),smoothstep(.736,.894,key));
        float gain=.55+.23*wind(p.xz+p.y);
        add+=mix(vec3(.93,.66,.32),lamp*(.26+.99*occupancy),artMix)*
          warm*gain*(night+.48*dusk)*(1.-blackout);
      }
    }else if(foliage){
      float leafy=ndot+(wind(p.xz*4.+p.y)-.5)*.212;
      float sunLeaf=(.2+.8*shadow)*(.55*smoothstep(-.14,.03,leafy)+.45*smoothstep(.43,.51,leafy));
      light=mix(daylight*vec3(.698,.853,.933),highTint*vec3(1.095,1.027,.894),sunLeaf*cloud);
      float canopy=(.73+.27*field.r)*(.8+.2*field.g);
      light*=canopy;
      float back=pow(max(.0,dot(-sunDir,eye)),3.72)*(.266+.734*shadow);
      float through=(.346+.654*max(0.,-ndot))*(.379+.621*shadow);
      float leafHue=smoothstep(-.02,.128,c.g-c.r);
      vec3 scattering=mix(vec3(.397,.149,.082),vec3(.236,.286,.062),leafHue);
      add+=scattering*highTint*(back+.23*through)*(1.-.9*night)*cloud;
      add+=vec3(.098,.077,.014)*max(0.,sunLeaf-.39)*cloud;
      float wax=smoothstep(.832,.986,highlight)*shadow*cloud;
      add+=vec3(.128,.145,.135)*wax*(.39+moisture)*field.r;
      c*=1.-.069*moisture;
      // Leaves transmit the same sunlight as their branch. Broad crown masses
      // in the base look, silver lining in backlight, thin-surface transmission
      // and view-dependent wax in the natural look.
      if(artStyle==0.&&artMix>0.){
        float group=wind((p.xz+p.y*.48)*.967);
        float face=smoothstep(.03,.235,leafy*.418+group*.84-.386);
        vec3 crown=mix(daylight*vec3(.726,.827,.976),highTint*vec3(1.085,1.07,.919),
            (.141+.859*face)*(.159+.841*shadow)*cloud);
        light=mix(light,crown*canopy,artMix*.706);
        add*=1.-.36*artMix;
      }else if(artStyle==2.&&artMix>0.){
        float against=pow(max(.0,dot(-eye,sunDir)),3.);
        float translucence=(.46+.54*through)*shadow*cloud;
        light*=mix(vec3(1.),mix(vec3(.707,.81,.946),vec3(1.212,1.119,.91),sunLeaf*cloud),artMix);
        add+=vec3(.501,.359,.084)*against*translucence*artMix*(1.-night);
      }else if(artStyle==5.&&artMix>0.){
        float transmission=max(0.,-ndot)*(.132+.633*back);
        float key=(max(.0,ndot)+transmission)*cloud*shadow;
        vec3 ambient=daylight*(.598+.29*up)*canopy;
        vec3 pigment=mineralLinear(c)*(.74+.26*field.g);
        vec3 energy=pigment*(mineralLinear(ambient)+mineralLinear(highTint)*key);
        vec3 leaf=mineralEncode(energy+vec3(.022,.029,.018)*wax*(.41+moisture));
        add=mix(add,leaf,artMix);light*=1.-artMix;
      }
      if(k==31){
#ifdef COMPACT_BUILD
        float shoots=visibleNoise(uv*vec2(15.3,10.7)+p.zx*2.418,fine)*.72+visibleNoise(p.xz*6.83,fine)*.28;
#else
        float shoots=wind(uv*vec2(15.3,10.7)+p.zx*2.418)*.72+wind(p.xz*6.83)*.28;
#endif
        c*=.852+.298*shoots;
        add+=vec3(.078,.095,.023)*smoothstep(.496,.811,shoots)*sunLeaf*(1.-night);
      }
      if(k==35||k==16||k==36||k==42||k==43)light+=.095*highTint*(1.-artWeight(5.));
    }else if(cityModel&&(k==10||k==41)){
#ifdef COMPACT_BUILD
      float v=wind(.46*p.xz)+.35*visibleNoise(p.xz*2.35,fine);
      c*=.867+.227*(v-.68)+(visibleNoise(p.xz*1.3,fine)-.5)*(.08944*1.28);
#else
      float v=wind(.46*p.xz)+.35*wind(p.xz*2.35);
      c*=.867+.227*(v-.68)+grain(p.xz)*1.28;
#endif
      c+=vec3(.031,.021,.0)*smoothstep(.64,.72,v);
    }else if(cityModel&&(k==11||k==24)){
      c*=1.+grain(uv*1.2)*.85;
      float seam=wind(vec2((p.x+p.z)*.51,p.y*5.16+wind(p.xz*.86)));
      c*=.892+.135*seam+.066*wind(p.xz*2.41);
      c=mix(c,vec3(.19,.341,.239),.37*smoothstep(.35,.90,n.y+patina*1.12)*smoothstep(.41,.72,seam));
      light*=.965+.035*up;
    }else if(cityModel&&k==51){
      float lampAmount=.87*night+.69*dusk;
      float silk=sin(clamp(vUv.y,.0,1.)*3.1415926);
      float rib=1.-smoothstep(.01,.138,abs(fract(vUv.x*24.+.5)-.5));
      float visibility=1.-smoothstep(.13,.58,fwidth(vUv.x)*24.);
      float fiber=wind(vUv*vec2(183.,610.))-.5;
      float shine=.33+lampAmount*.82;
      c=vPigment*(1.-.232*rib*visibility+.116*fiber-.14*(1.-silk));
      light=mix(light,vec3(.993,.86,.79),.26+lampAmount*.56);
      // Paper glows amber at the core and stays pigmented near the hoops.
      // Bamboo ribs transmit less green/blue, even where red has rolled off.
      float core=pow(max(.0,silk),4.28)*(1.-.72*rim);
      float fold=.5+.5*cos(150.79645*vUv.x);
      add+=vec3(1.,.413,.087)*silk*shine*.405*(.963-.364*rim);
      add+=vec3(.156,.216,.102)*shine*core;
      add*=1.-(vec3(.316,.629,.732)*rib+.121*fold)*visibility;
      add*=1.+.095*fiber;
      vec2 fk=vec2(vUv.x*16.,(min(vUv.y,1.-vUv.y)-.106)*10.5);
      vec2 df=abs(vec2(fract(fk.x)-.5,fk.y));
      float a=max(.009,max(fwidth(fk.x),fwidth(fk.y))*.54);
      float lineA=abs(max(df.x-.417,df.y-.36));
      float lineB=abs(max(df.x-.161,df.y-.143));
      float sd=min(min(lineA,lineB),abs(df.y-.507));
      float key=(1.-smoothstep(.038-a,.038+a,sd))*(1.-smoothstep(.06,.22,a));
      c=mix(c,vec3(.97,.704,.261),key*.76);
      add*=1.-key*.45;
      if(artStyle==2.&&artMix>0.){
        // Camera sees the hot source through the centre of the shade. A
        // dark cap and a strip of warmer light accentuate its curvature.
        float litBulb=smoothstep(.212,.899,silk*(1.-rim*.9));
        float band=exp(-36.*abs(vUv.y-.57));
        add=mix(add,add*(.63+.69*litBulb)+vec3(.56,.318,.074)*shine*
                (litBulb+.23*band)*(1.-.8*rib*visibility),artMix);
      }else if(artStyle==5.&&artMix>0.){
        float edge=smoothstep(.013,.436,silk);
        vec3 transmission=mix(vec3(.353,.087,.039),vec3(1.05,.446,.102),core);
        add=mix(add,transmission*(.152+lampAmount)*edge*(1.-.48*rib*visibility),artMix);
      }
    }else if(k==12||k==28){
      float amount=.9*night+.54*dusk;
      light=mix(light,vec3(1.075,1.04,1.),.27+.7*amount);
      add+=vec3(.26,.135,.01)*amount;
    }else if(k==14){
      light=max(light,vec3(.82,.755,.705)*(.97-.37*night));
    }else if(k==17){
      light=vec3(1.06);
    }else if(cityModel&&k==18){
      if(uv.x< -9.)add+=vec3(1.2,.85,.36)*(night+.48*dusk)*(1.-blackout);
      float low=1.-smoothstep(5.,130.,p.y);
      light=mix(daylight*vec3(.716,.836,.911),highTint,(.57*max(ndot,0.)+.06)*cloud);
      c=mix(c,horizon,low*.14);
      if(uv.x> -3.){
        // A cool, exposed ridge and a warm sunward face remain legible
        // through the aerial perspective, well beyond the last shadow map.
        float ridge=smoothstep(.43,.69,ndot)*smoothstep(9.,68.,p.y);
        float fold=wind((p.xz*.047+vec2(p.y*.019,-p.y*.031)));
        float edgeLight=.58+.42*smoothstep(.27,.736,fold);
        add+=mix(vec3(.138,.129,.088),vec3(.228,.117,.056),dusk)*ridge*
             edgeLight*cloud*(1.-.899*night);
        c*=.973+.068*fold;
      }
    }else if(cityModel&&(k==19||k==20)){
      vec2 v=vec2(uv.x*4.5,uv.y*.53+clockSec*3.4);
      float streak=wind(v)+.34*wind(v*3.5+clockSec*1.72);
      c=mix(c,vec3(.97,1.,1.),smoothstep(.6,1.09,streak)*.85+uv.y*.008);
      light=mix(ambientTint,highTint,.63);
      add=vec3(.045,.073,.098);
    }else if(k==29||k==30){
      light=mix(light,highTint,.12);
    }
    if(cityModel&&cover>.001&&chamberRow<0)c=frost(c,k,p,geom,field.r);
    rgb=c*light;
    if(solid&&(!vehiclePanel||artMix<1.)){
      float openSky=mix(skyVisibility,field.r*field.g,physical);
      vec3 specular=specularResponse(k,p,c,n,eye,rough,sun*cloud*(1.-.27*rain),openSky,cavity);
      if(vehiclePanel)specular*=1.-artMix;
      if(physical>0.){
        radiance=mineralLinear(c)*incoming*diffuseShare(k,c,dot(n,eye))+specular;
      }
      if(physical<1.){
        if(gilded(k))rgb*=.803;
        rgb=sqrt(max(vec3(.0),rgb*rgb+specular));
      }
    }
    if(physical<1.)rgb+=add;
    if(artStyle==0.&&edgeMask>0.){
      float lip=.638*smoothstep(.14,.602,ndot)*shadow*cloud+.117*field.r;
      vec3 accent=gilded(k)?vec3(.357,.247,.12):vec3(.201,.221,.242);
      rgb+=accent*edgeMask*lip*(1.-.46*night);
    }
    if(artStyle==2.&&edgeMask>0.){
      float back=pow(max(.0,dot(-eye,sunDir)),3.);
      float daylightRim=shadow*cloud*max(0.,ndot)*(.294+.733*back);
      rgb+=highTint*edgeMask*daylightRim*(1.-.68*night);
    }
  }
  if(drawn>0.){
    if(cityModel&&cover>.001&&chamberRow<0)drawnPigment=frost(drawnPigment,k,p,geom,field.r);
    vec3 painting=vec3(0.);
    if(softCel||brush){
      if(plant)painting=paintedTree(k,drawnPigment,p,geom,eye,field,shadow,cloud,dist,moisture);
      else if(cityModel&&(k==51||k==19||k==20))
        painting=drawnLight(k,drawnPigment,geom,eye,shadow,brush);
      else if(softCel)painting=teaLight(k,drawnPigment,p,geom,n,eye,field,shadow,cloud,dist,
        moisture,rough,cavity,edgeMask,groove);
      else painting=monochromeSurface(k,drawnPigment,p,geom,eye,field,shadow,cloud,dist,moisture,edgeMask,groove);
    }else{
      painting=illustrate(k,drawnPigment,p,geom,eye,field,shadow,cloud,dist,foliage,moisture);
      if(artStyle==1.)painting*=1.-artInk*(.246*edgeMask+.089*groove);
      else if(artStyle==3.){
        painting*=1.-.473*edgeMask*artInk;
        if(wood||ornament)painting+=vec3(.291,.176,.047)*groove*(.352+.648*shadow);
      }else painting*=1.-vec3(.11,.146,.132)*edgeMask;
    }
    rgb=mix(rgb,painting,drawn);
    c=mix(c,drawnPigment,drawn);
    if(!softCel)rough=mix(rough,.858,drawn);
    // Let the same blend drive local lamps and shallow road reflections.
    // Only soft cel keeps the substrate at full strength.
    if(!softCel&&drawn<1.){
      cavity=mix(cavity,1.,drawn);
      patina*=1.-drawn;
      n=normalize(mix(n,geom,drawn));
      rim=1.-clamp(dot(eye,n),0.,1.);
      mirror=reflect(-eye,n);
    }
  }
  if(k!=51&&k!=28&&k!=12&&k!=17&&k!=18){
    // Here the fixed lantern probe already includes the six pendant fills.
    // Recover texture in the additional night spill, feathering across the
    // wall thickness and the two open doorways. Emissive silk stays intact.
    float overlap=0.;
    if(night+dusk>.001&&field.a>.0001){
      vec3 room=(diningRoom*vec4(p,1.)).xyz;
      float passage=(1.-smoothstep(.128,.216,abs(room.x)))*(1.-smoothstep(.44,.72,room.y));
      float insideRoom=1.-smoothstep(.973,1.012,max(abs(room.x),abs(room.y)));
      float wall=1.-smoothstep(.973,1.012,abs(room.z));
      float doorway=1.-smoothstep(.869,1.129,abs(room.z));
      overlap=insideRoom*mix(wall,doorway,passage)*(night+.72*dusk);
    }
    float pool=field.a*(.136+.153*(1.-field.r)+.338*dusk+.509*night);
    pool*=1.-.56*overlap;
    vec3 warm=vec3(1.,.585,.261);
    if(drawn>0.){
      // Stepped direct pools, gold on a dark mineral ground or diffuse
      // patches of pigment. The energy comes from this street's lamps.
      if(brush){
        pool=mix(pool,.286*smoothstep(.045,.736,pool),drawn);
        warm=mix(warm,vec3(1.,.864,.681),drawn);
      }else if(softCel){
        pool=mix(pool,.724*pool+.129*smoothstep(.118,.42,pool),drawn);
        warm=mix(warm,vec3(1.,.697,.412),drawn);
      }else if(artStyle==1.){
        pool=mix(pool,.206*smoothstep(.104,.141,pool)+.473*smoothstep(.336,.389,pool),drawn);
        warm=mix(warm,vec3(1.,.615,.389),drawn);
      }else if(artStyle==3.){
        float litPaper=smoothstep(.128,.384,pool);
        warm=mix(warm,vec3(.91,.661,.321),drawn);
        pool=mix(pool,.67*pool+.11*litPaper,drawn);
      }else{
        warm=mix(warm,vec3(1.,.701,.446),drawn);
        pool=mix(pool,.434*sqrt(max(.0,pool))+.39*pool,drawn);
      }
    }else if(artStyle==2.){
      pool*=1.-.245*artMix;
    }
    if(physical>0.){
      float lamp=pool*field.g;
      radiance+=mineralLinear(c)*vec3(1.,.435,.114)*(.27+.53*night)*lamp*diffuseShare(k,c,dot(n,eye));
    }
    vec3 receptor=brush?mix(c,vec3(inkValue(c)),drawn):c;
    rgb+=receptor*warm*min(1.21,pool)*field.g;
    rgb+=vec3(.028,.012,.005)*pool;
#ifdef LITE_BUILD
    // Keep every fixed light in the irradiance field. Fade only individual
    // glints and direct spill; a zoom lens extends the visible range.
    float lampEnd=min(146.,76.*detailZoom)*(mirrorPass>.5?.614:1.);
    if(night+dusk>.001&&dist<lampEnd&&field.a>.0001&&(mirrorPass<.5||drawn<1.)){
      vec2 lamp=lampResponse(p,n,mirror,rough,moisture);
      float local=(night+.62*dusk)*(1.-smoothstep(.598*lampEnd,lampEnd,dist))*field.g;
      if(mirrorPass>.5)local*=1.-drawn;
#else
    if(night+dusk>.001&&dist<146.&&field.a>.0001){
      vec2 lamp=lampResponse(p,n,mirror,rough,moisture);
      float local=(night+.62*dusk)*(1.-smoothstep(101.,146.,dist))*field.g;
#endif
      local*=1.-.54*overlap;
      float top=smoothstep(.68,.99,geom.y);
      float metal=(k==7||k==47||k==40||k==46)?.8:0.;
      float lustre=.065+metal+.26*top+.11*rim+.34*moisture;
      vec3 diffuse=c*vec3(.612,.302,.114)*lamp.x*(.79+.66*top);
      vec3 glint=vec3(1.,.645,.322)*lamp.y*lustre*(1.-.51*rough);
      if(drawn>0.){
        if(brush){
          diffuse=mix(diffuse,vec3(.263,.214,.152)*smoothstep(.012,.478,lamp.x)*(.29+inkValue(c)),drawn);
        }else if(softCel){
          diffuse=mix(diffuse,(c+.105)*vec3(.646,.426,.219)*smoothstep(.0,.968,lamp.x),drawn*.69);
        }else if(artStyle==1.){
          float spot=smoothstep(.185,.217,lamp.x)+.533*smoothstep(.565,.594,lamp.x);
          diffuse=mix(diffuse,(c+.092)*vec3(.416,.269,.127)*spot,drawn);
        }else if(artStyle==3.){
          float bronze=1.-smoothstep(.035,.063,abs(lamp.x-.441));
          diffuse=mix(diffuse,(.192*bronze*artInk+.278*smoothstep(.28,.66,lamp.x))*
            vec3(1.,.678,.215)*(c+.19),drawn);
        }else{
          diffuse=mix(diffuse,(c+.19)*vec3(.473,.289,.156)*sqrt(max(.0,lamp.x)),drawn);
        }
        glint*=1.-drawn*(softCel?.299:.931);
      }else if(artStyle==2.){
        diffuse*=1.+artMix*.426*(1.-overlap);
        glint*=1.+artMix*(.76+.87*moisture);
      }
      if(physical>0.){
        float amount=local*(.681+.614*top);
        vec3 chroma=vec3(1.,.423,.1);
        vec3 incident=mineralLinear(c)*diffuseShare(k,c,dot(n,eye))*lamp.x;
        radiance+=(incident+vec3(lamp.y*lustre*(1.-rough*.51)))*chroma*amount;
      }
      rgb+=local*(diffuse+glint)*cavity;
    }
  }
  if(physical>0.)rgb=mix(rgb,mineralEncode(radiance),physical);
  if(cityModel&&mirrorPass<.5&&viewMode<.5&&moisture>.01&&geom.y>.857&&p.y>-.26&&p.y<.26){
    float glisten=pow(1.-clamp(eye.y,0.,1.),2.71);
    // The film under snow or mist is below both thresholds. Pool, drops,
    // edgeWet and valid are exactly zero; retain the original sky glint.
    if(wetness<=.1){
      float wet=moisture*(.21+.21*rain);
      float gloss=.146+.44*glisten+.015*rain;
      rgb=mix(rgb*(1.-wet*.26),skyGradient(1.-glisten)*.84,wet*gloss);
    }else{
      float breakup=wind(p.xz*.657)*.55+wind(p.xz*1.737)*.33+wind(p.xz*6.3)*.12;
      float pool=smoothstep(.422,.61,breakup);
      pool=smoothstep(.12,.57,wetness)*smoothstep(.18,.78,pool-(1.-wetness)*.25);
      float wet=moisture*clamp(.21+.67*pool+.21*rain,.0,1.);
      vec4 pclip=wetMatrix*vec4(p.x,.044,p.z,1.);
      vec2 rc=.5+.5*pclip.xy/max(.001,pclip.w);
      float valid=wetReflectOn*smoothstep(.1,.23,wetness)*smoothstep(.0,.041,min(min(rc.x,rc.y),min(1.-rc.x,1.-rc.y)));
      float gloss=.146+.44*glisten+.117*pool+.015*rain;
#ifdef LITE_BUILD
      float drops=0.;
      if(rain>0.&&pool>0.&&dist<32.)drops=splashPattern(p.xz,clockSec)*rain*(1.-smoothstep(9.,32.,dist))*pool;
#else
      float drops=splashPattern(p.xz,clockSec)*rain*(1.-smoothstep(9.,32.,dist))*pool;
#endif
      vec2 ripple=(n.xz+vec2(breakup-.5,patina)*.049)*vec2(.038,.093)*(.91-.49*pool);
#ifdef LITE_BUILD
      // Reuse the filtered centre sample on the smaller targets.
      vec3 glow=skyGradient(1.-glisten)*.84;
      if(valid>0.){
        rc+=ripple+vec2(.0011,.0035)*drops;
        vec3 wetLight=textureLod(wetReflection,rc,0.).rgb;
        if(artQuality>.75){
          vec2 delta=vec2(.0012,.0073)*(1.-.78*pool);
          wetLight=.42*wetLight+.29*(textureLod(wetReflection,rc-delta,0.).rgb+textureLod(wetReflection,rc+delta,0.).rgb);
        }
        glow=mix(glow,wetLight,valid);
      }
#else
      vec2 delta=vec2(.0012,.0073)*(1.-.78*pool);
      ripple+=vec2(.0011,.0035)*drops;
      rc+=ripple;
      vec3 glow=skyGradient(1.-glisten)*.84;
      if(valid>0.){
        vec3 wetLight=textureLod(wetReflection,rc,0.).rgb*.42;
        wetLight+=.29*(textureLod(wetReflection,rc-delta,0.).rgb+textureLod(wetReflection,rc+delta,0.).rgb);
        glow=mix(glow,wetLight,valid);
      }
#endif
      float response=1.+.23*artWeight(2.)+.217*artWeight(5.)-.331*artWeight(4.)-.43*artWeight(3.)-.219*artWeight(1.);
      if(drawn>0.){
        if(brush){
          // Use the reflected scene and the waterline itself. A second
          // dry brush mask on the paving turns clean rain into dirt.
          vec3 returnInk=mix(vec3(.081,.107,.139),brushPaper(0.),smoothstep(.034,.939,inkValue(glow)));
          glow=mix(glow,mix(returnInk,glow,.165+.706*powderShade(glow)),drawn*.809);
        }else if(softCel){
          float shimmer=smoothstep(.162,.791,inkValue(glow));
          glow*=mix(vec3(1.),vec3(.839,.868,.951)+shimmer*vec3(.327,.247,.163),drawn);
          pool=mix(pool,smoothstep(.272,.564,pool),drawn*.48);
        }else if(artStyle==1.){
          // Shallow water becomes a pair of broad shapes with one bright
          // rim. Sample the same reflected frame, then simplify its value.
          pool=mix(pool,smoothstep(.21,.291,pool),drawn);
          float level=inkValue(glow);
          vec3 painted=mix(vec3(.106,.204,.373),vec3(.599,.811,1.003),smoothstep(.282,.313,level));
          painted+=vec3(.412,.212,.065)*smoothstep(.391,.501,glow.r-glow.b);
          glow=mix(glow,painted,drawn*(.76-.24*night));
        }else{
          float mark=brushAt(p.xz*vec2(.237,.079));
          float width=artStyle==3.?.029:.153;
          pool=mix(pool,smoothstep(.47-width,.47+width,pool+mark*.59),drawn*.81);
          if(artStyle==3.){
            vec3 streak=mix(vec3(.156,.339,.373),vec3(.958,.791,.441),smoothstep(.272,.65,glow.r));
            glow=mix(glow,streak*(.79+.47*mark),drawn*.719);
          }else glow*=1.+.57*drawn*mark;
        }
        float reflective=smoothstep(.203,.702,pool)*(.623+.377*glisten);
        wet=mix(wet,wet*reflective,drawn);
      }else if(artStyle==2.){
        float point=smoothstep(.259,.818,max(glow.r,glow.b));
        glow*=1.+point*night*.577*artMix;
      }else if(artStyle==5.){
        // A patch of wet, rough paving still has its own horizon; only
        // the pooled fraction acquires a clean grazing reflection.
        float coat=.048+.952*fifth(1.-clamp(eye.y,0.,1.));
        gloss=mix(gloss,clamp(.079+.212*pool+.64*coat,.08,.88),artMix);
        wet=min(1.,wet*(1.+.22*pool*artMix));
      }
      rgb=mix(rgb*(1.-wet*.26),glow,min(.883,wet*gloss*response));
      rgb+=drops*wet*vec3(.18,.212,.25);
      float edgeWet=4.*pool*(1.-pool)*(1.-smoothstep(6.,24.,dist));
      vec3 rimColor=vec3(.019,.025,.035)+artWeight(1.)*vec3(.119,.178,.21)+artWeight(3.)*vec3(.085,.068,.033);
      rgb+=rimColor*edgeWet*moisture*glisten;
    }
  }
  if(blackout>.5&&dist<68.)rgb+=backupSpill(p,geom,c);
  if(stance>.01&&geom.y>.33&&distance(p.xz,subject.xz)<1.1&&abs(p.y-subject.y)<.72){
    vec3 L=p-soleL,R=p-soleR;
    float nearL=(1.-smoothstep(.065,.273,abs(L.y)))*exp(-dot(L.xz,L.xz)*65.);
    float nearR=(1.-smoothstep(.065,.273,abs(R.y)))*exp(-dot(R.xz,R.xz)*65.);
    float soft=exp(-dot(p.xz-subject.xz,p.xz-subject.xz)*5.7)*(1.-smoothstep(.04,.64,abs(p.y-subject.y)));
    float footprint=exp(-207.*min(dot(L.xz,L.xz),dot(R.xz,R.xz)));
    float contact=.322*max(nearL,nearR)+.188*soft+.162*footprint*max(nearL,nearR);
    rgb*=1.-vec3(1.,.958,.914)*contact;
  }
  if(p.y<-1.85)rgb=mix(rgb,vec3(.09,.40,.46)*highTint,.5*smoothstep(1.85,3.74,-p.y));
  if(k==15&&vUv.x>2.5)rgb=mix(rgb,vPigment*mix(ambientTint,highTint,.79)*1.06,.58*(1.-artWeight(7.)));
  panel=PanelInput(n,c,rough,skyVisibility);
  return rgb;
}

void main(){
  vec3 p=vWorld;
  if(mirrorPass>.5&&p.y<(mirrorPass>1.5?.171:-3.05))discard;
  vec3 n=normalize(vN);
  vec3 ray=cameraPosition-p;
  float dist=length(ray);
  // Fade the actual surface, not an entire 48 m batch at once. The range
  // for a reflection uses the unreflected eye, matching the CPU bounds.
  float coverage=1.;
  if(detailBand.x>0.&&viewMode<.5){
    vec2 limits=(mirrorPass>.5?detailBand.zw:detailBand.xy)*detailZoom;
    float rangeToEye=mirrorPass>.5?distance(detailEye,p):dist;
    if(rangeToEye>=limits.y)discard;
    coverage=1.-smoothstep(limits.x,limits.y,rangeToEye);
  }
  vec3 eye=ray/max(.001,dist);
  int k=kind;
  // The normal represents the tuft's upward light response on both
  // sides. Flipping it at grazing angles made whole strips flash dark.
  bool meadowSurface=cityModel&&k==16&&(vUv.x>1.99||vUv.x< -1.99);
  if(!meadowSurface&&k!=42&&k!=43&&dot(n,eye)<-.001)n=-n;
  vec3 c=vPigment;
  if(blackout>.5){
    // Keep independent vehicle bulbs and moving signals. Extinguish both
    // the facade mesh and its lit reflection, including the compact pass.
    bool fixedLight=cellSpace>.5||p.y>85.;
    if(k==8||k==34)k=27;
    if(k==28||k==51||fixedLight&&(k==12||k==17)){
      k=45;
      c*=.58;
    }
  }
  float cutout=1.,cutLevel=.37;
  if(cityModel&&(k==42||k==43)){
    vec4 leaf=leafImprint(vUv);
    cutout=leaf.a;cutLevel=.33;
    c*=leaf.rgb;
  }else if(cityModel&&k==10&&n.y>.31){
    // Small leaves under the upright tufts. The texture is grounded in
    // world space and its fine strokes stay off the clean ink treatment.
    vec2 st=mat2(.502,.251,-.251,.502)*p.xz;
    float blades=texture2D(windNoise,st).g-.46;
    float strength=(.65+.35*artSurface)*(1.-artWeight(7.))*(1.-.57*artWeight(3.));
    c*=1.+vec3(.84,.77,.69)*blades*strength;
  }else if(cityModel&&k==16&&vUv.x>1.99){
    // Keep the same painted area while filtering. Ordinary tufts fill
    // in between neighbouring leaves as they shrink, flower stems do
    // the opposite. Follow projected texel size, never a metre threshold.
    vec2 uv=vUv-vec2(2.,0.);
    vec2 dx=dFdx(uv),dy=dFdy(uv);
    float footprint=1024.*sqrt(max(dot(dx,dx),dot(dy,dy)));
    float fine=smoothstep(1.3,10.,footprint);
    float tile=floor(uv.y*4.)*4.+floor(uv.x*4.);
    float thin=tile>=12.?.30:tile>=10.?.24:tile>=6.?.405:.488;
    vec4 sprig=textureGrad(meadowMap,uv,dx,dy);
    cutout=sprig.a;
    cutLevel=mix(.405,thin,fine);
    c*=sprig.rgb;
  }else if(cityModel&&k==18&&vUv.x> -5.0&&vUv.x< -4.001){
    vec4 tree=texture(paintedMap,vec3(clamp(vUv+vec2(5.,0.),.001,.999),1.));
    cutout=tree.a;cutLevel=.38;
    c*=tree.rgb;
  }
  if(cutout<1.){
    if(coverageSamples>1.&&mirrorPass<.5){
      // Let narrow twigs cover a fraction of the multisamples as they
      // approach a pixel in width. Keep the source atlas's empty areas clear.
      coverage*=smoothstep(cutLevel-.23,cutLevel+.27,cutout);
      if(coverage<=.01)discard;
    }else if(cutout<cutLevel)discard;
  }
  if(k==14){
    vec4 lettering=texture2D(calligraphy,vUv);
    if(coverageSamples>1.&&mirrorPass<.5){
      coverage*=smoothstep(.124,.708,lettering.a);
      if(coverage<=.01)discard;
    }else if(lettering.a<.36)discard;
    c=lettering.rgb;
  }
  // Quantize the same deterministic coverage before the material and
  // shadow lookups. A fully rejected leaf or faded trim needs neither.
  if(coverage<1.){
    float samples=mirrorPass>.5?1.:coverageSamples;
    float dither=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
    coverage=floor(coverage*samples+dither)/samples;
    if(coverage<=0.)discard;
  }
  vec3 geom=n;
  selectLighting(p,geom);
  bool foliage=cityModel&&(k==9||k==16||k==31||k==35||k==36||k==42||k==43);
  vec3 localPigment=c;
  if(k!=14&&k!=17&&k!=12&&k!=18&&k!=20&&k!=28)c=projectPigment(c,k);
  c=artBase(c,localPigment,k,foliage);
  float drawn=paintedAmount(k);
  // Shadow receiver and voxel lighting both use the geometric surface.
  // Evaluate once, including a partially painted compact reflection.
  float shadow=1.;
  if(k!=18&&k!=17&&k!=20)shadow=occlusion();
  vec4 field=probe(p,geom);
  // A partially painted mirror shares the world shadow, voxel sample,
  // silhouette lighting and air column with its own simplified base.
  float cloud=1.;
  PanelInput panel=PanelInput(n,c,.32,field.r);
  bool coat=cellSpace<.5&&viewMode<.5&&(k==40||k==26);
#ifdef COMPACT_BUILD
  vec3 rgb=vec3(0.);
  float echoAmount=1.;
  if(mirrorPass>.5&&drawn<1.){
    cloud=sunlightAt(p);
    rgb=reflectedScene(k,foliage,p,n,eye,c,dist,shadow,field,cloud);
    coat=coat&&artStyle>=6.;
    echoAmount=drawn;
    drawn=1.;
  }
  if(echoAmount>0.){
    vec3 detail=detailedScene(k,foliage,p,geom,eye,c,dist,shadow,field,drawn,cloud,panel);
    rgb=mix(rgb,detail,echoAmount);
  }
#else
  vec3 rgb=detailedScene(k,foliage,p,geom,eye,c,dist,shadow,field,drawn,cloud,panel);
#endif
  if(coat)rgb=vehicleStyle(rgb,k,p,panel.n,eye,panel.dye,dist,shadow,panel.rough,cloud,panel.sky);
  rgb=districtFinish(rgb,k,foliage,p,geom,eye,c,dist,shadow,cloud,field);
  if(chamberRow>=0){
    float spec=panes(k)?.63:gilded(k)?.31:k==40?.38:lacquered(k)?.11:
      k==1||k==39||k==45?.16:k==2?.061:0.;
    spec*=1.-.64*smoothstep(.26,.84,panel.rough);
    rgb=interiorFinish(rgb,panel.n,eye,spec,k==12||k==17||k==28||k==51);
  }else if((patrolCount>0||patrolWash.w>0.)&&viewMode<.5&&dist<64.&&k!=12&&k!=17&&k!=28&&k!=51){
    float gloss=coat||panes(k)?.84:.26*(1.-panel.rough);
    float film=wetness*smoothstep(.21,.835,field.r)*smoothstep(.44,.91,geom.y);
    rgb+=patrolSpill(p,panel.n,eye,panel.dye,gloss,film);
  }
  // Roll off luminance together. Per-channel clamping bleaches gold and
  // red lanterns to yellow-white and loses their different radiances.
  float peak=max(rgb.r,max(rgb.g,rgb.b));
  float overload=max(peak-.873,0.);
  rgb*=1.-overload*overload/((overload+.421)*max(.001,peak));
  vec3 color=surfaceAtmosphere(rgb,p,-eye,dist);
  if(artTag!=0.&&mirrorPass<.5&&coverage==1.&&dist<65.){
    if(panes(k)&&abs(geom.y)<.68)coverage=artTag>0.?2.:239./255.;
    else if(k==40&&cellSpace<.5)coverage=artTag>0.?1.5:221./255.;
  }
  if(k==14&&mirrorPass<.5&&coverage==1.&&artMix>0.&&((artStyle>=1.&&artStyle<=4.)||artStyle>=6.))
    coverage=coverageSamples>1.?1.25:201./255.;
  // Opaque pixels only. Keep glass and enamel distinguishable for SSR.
  // Multisampled HDR values remain above one for alpha-to-coverage.
  if(motionOwner>.5&&mirrorPass<.5&&viewMode<.5){
    // A device with MSAA but no float colour target clamps HDR tags.
    if(coverage==1.)coverage=motionOwner>1.5?254./255.:coverageSamples>1.?1.75:81./255.;
    else if(artTag!=0.){
      if(coverage==1.5||coverage==221./255.)coverage=artTag>0.?1.8125:85./255.;
      else if(coverage==2.||coverage==239./255.)coverage=artTag>0.?1.875:89./255.;
    }
  }
  // Mark moving vegetation and traffic without overwriting glass / portrait IDs.
  if(temporalTags>.5&&coverage==1.){
    if(foliage||cutout<1.)coverage=165./255.;
    else if(coat)coverage=178./255.;
  }
  gl_FragColor=vec4(color,coverage);
}
