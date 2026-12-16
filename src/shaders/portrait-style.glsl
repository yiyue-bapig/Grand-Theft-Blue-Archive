// Shared material response for Spring and the four pedestrian patterns.
// Pigment is sampled before light. All fine marks are in the undeformed
// character frame. Only illumination and the view vector are in world space.
const int psFace=0;
const int psSkin=1;
const int psHair=2;
const int psCloth=3;
const int psLeather=4;
const int psMetal=5;
const int psEye=6;
const int psLens=7;
const int psSilk=8;
const int psKnit=9;

float portraitLuma(vec3 c){return dot(c,vec3(.255,.659,.086));}
vec3 portraitUnit(vec3 v){return v*inversesqrt(max(.00001,dot(v,v)));}
float portraitSquare(float x){return x*x;}

// q is measured from the eye line, normalized by the eye-to-chin distance.
// The authored nose tip sits at y = -.27 on both meshes. This is a small
// analytic distance field. Mirror the light in head space, never the UVs.
float portraitPlane(float line,float footprint){
  float spread=.038+.148*artShade;
  if(artStyle==1.)spread=.003+.038*artShade;
  if(artStyle==2.)spread=.133+.224*artShade;
  if(artStyle==3.)spread=.018+.093*artShade;
  if(artStyle==4.)spread=.158+.246*artShade;
  if(artStyle==5.)spread=.193+.302*artShade;
  if(artStyle==6.)spread=.024+.118*artShade;
  if(artStyle==7.)spread=.047+.162*artShade;
  float penumbra=spread+min(.158,footprint)+.042*cloudCover;
  return smoothstep(-penumbra,penumbra,line);
}
vec3 portraitBoundary(vec2 q,vec3 localSun,float pixel,float role){
  float side=localSun.x;
  float u=abs(q.x);
  float y=q.y;
  float temple=smoothstep(.53,.98,u);
  float cheek=1.-smoothstep(.03,.48,abs(y+.31));
  float chin=1.-smoothstep(-1.,-.62,y+.091*q.x*q.x);
  float aa=min(.125,pixel);
  // The nose projects a small shadow opposite the light. Leave room
  // between it and the moving upper lip at y = -.62.
  float nose=1.-smoothstep(.36,1.+aa*6.,length(vec2(
    (q.x+side*.081)*12.5,(y+.267+localSun.y*.071)*10.6)));
  nose*=smoothstep(-.27,.43,localSun.z)*(.32+.68*abs(side));
  float slope=.974-.284*temple-.137*chin+.089*cheek;
  float dist=q.x*side*slope+localSun.z*(.88-.26*temple);
  dist+=.074+.18*localSun.y-.082*y-.086*temple-.286*chin-.207*nose;
  if(artStyle==6.){
    // A curved cheek cut and a second little notch below the eye socket.
    // The break bends toward the nose at glancing light. Keep the mouth free.
    float dip=1.-smoothstep(.018,.203,abs(y+.173));
    dist+=abs(side)*(.119*cheek-.151*dip-.079*temple);
  }
  float key=portraitPlane(dist,.64*aa);
  // Five cuts. The loose centre locks and the much higher edge of
  // the shop assistant's scarf are fitted to the original hairline.
  float strand=q.x+.132*side;
  float arch=smoothstep(.21,.49,abs(strand));
  float hem=role<0.?.146+.221*arch:role<1.?.177+.043*arch:
    role<2.?.13+.092*arch:role<3.?.248-.085*arch:.711-.266*arch;
  float flutter=.024*sin(17.*strand)+.013*sin(29.*strand);
  float gap=hem-y+.027-localSun.y*.112+flutter*(1.-smoothstep(.05,.13,aa));
  if(artStyle==6.){
    float parting=abs(strand-.113);
    float fringeTip=1.-smoothstep(.01,.126,parting);
    gap+=.051*smoothstep(.12,.258,parting)-.067*fringeTip-.078;
  }
  float fringe=portraitPlane(-gap,.66*aa);
  return vec3(key,fringe,nose);
}

// Smooth only the planes facing the viewer. The actual tip, eyelids,
// profile and chin silhouette remain geometric. The normal follows
// the pose, including an independently turned or tilted head.
vec3 portraitCheek(vec2 q,vec3 n,vec3 right,vec3 up,vec3 front){
  float amount=artStyle==5.?.22:artStyle==2.?.49:artStyle==0.?.63:.82;
  float gate=smoothstep(.064,.681,dot(n,front));
  vec3 proxy=portraitUnit(front+.682*q.x*right+(.594*q.y-.131)*up);
  return portraitUnit(mix(n,proxy,gate*amount));
}
// Shoulder on the display-referred curve. Highlights can still seed bloom.
vec3 portraitFinish(vec3 c){
  if(artMix<=0.)return c;
  if(artStyle==6.){
    // Pearl rims and hair ornaments can illuminate their own soft glow.
    vec3 top=max(c-.952,vec3(0.));
    return mix(c,max(c-top+top/(1.+3.69*top),vec3(0.)),artMix);
  }
  vec3 high=max(c-.864,vec3(0.));
  return mix(c,max(c-high+high/(1.+4.72*high),vec3(0.)),artMix);
}

vec3 portraitInk(vec3 oldLine,vec3 pigment,float light){
  vec3 line=oldLine;
  if(artStyle==0.)line=oldLine*.80+pigment*.118;
  if(artStyle==1.)line=vec3(.079,.058,.183)+pigment*vec3(.198,.171,.231);
  if(artStyle==2.)line=oldLine*.69+vec3(.074,.046,.069)+light*vec3(.127,.065,.023);
  if(artStyle==3.)line=vec3(.047,.136,.139)+pigment*vec3(.083,.104,.081);
  if(artStyle==4.)line=vec3(.257,.174,.161)+pigment*vec3(.25,.247,.223);
  if(artStyle==5.)line=oldLine*.65+pigment*.251;
  if(artStyle==6.)line=vec3(.057,.032,.094)+pigment*vec3(.179,.086,.111)+vec3(.081,.031,.058)*light;
  if(artStyle==7.)line=vec3(.112,.123,.15)+vec3(.134,.105,.082)*light;
  return mix(oldLine,line,artMix);
}

// Additional glints stay inside the artist's iris. The radius and gaze
// already include morphs and lid motion. Never move a pupil or eyelid here.
vec3 portraitIris(vec3 ink,vec2 p,vec2 gazeDelta,float width,float direct){
  if(artMix<=0.)return ink;
  float r=length(p);
  float visible=(1.-smoothstep(.835,.99,r))*(1.-smoothstep(.097,.316,width));
  vec2 q=p-vec2(-.234,.313)-gazeDelta*vec2(.157,.099);
  vec2 shape=q*vec2(1.3,2.95);
  float box=1.-smoothstep(.088-width,.157+width,length(shape));
  float crescent=smoothstep(.057,.652,p.y)*(1.-smoothstep(.019,.223,abs(r-.692)));
  float sky=clamp(.32+.68*direct-.12*cloudCover,0.,1.);
  if(artStyle==6.){
    // The lid casts a curved shade over the upper iris. A fleck and a
    // warm crescent echo the pale ground reflected in the cornea.
    float cap=1.-smoothstep(-.281-width,.083+width,p.y+.24*p.x*p.x);
    float band=1.-smoothstep(.041,.128+width,abs(r-.724));
    float wedge=band*smoothstep(.241,.624,p.y-.163*p.x);
    vec2 image=p-vec2(-.324,-.136)-gazeDelta*vec2(.124,.071);
    float glass=1.-smoothstep(.062,.123+width,length(vec2(.814*image.x,1.21*image.y)));
    float fleck=1.-smoothstep(.018,.051+width,length(q-vec2(.671,.009)));
    float glint=smoothstep(.852,.988,min(ink.x,min(ink.y,ink.z)));
    vec3 paint=ink*mix(vec3(.829,.848,.874),vec3(.449,.372,.487),cap);
    paint*=1.-.377*smoothstep(.683,.879,r);
    paint+=vec3(.376,.241,.168)*wedge*(.62+.38*sky);
    paint+=vec3(.013,.011,.041)*(1.-cap);
    paint=mix(paint,vec3(1.122,1.101,1.14),max(max(glass,fleck)*(.635+.365*sky),glint*.471));
    return mix(ink,paint,visible*artMix);
  }
  if(artStyle==7.){
    // Reserve the light in the eye and pool pine soot around the limbus.
    float rim=smoothstep(.623,.85,r);
    vec3 wash=mix(vec3(.039,.041,.053),ink,.63+.28*smoothstep(-.34,.51,p.y));
    wash*=1.-.43*rim;
    wash=mix(wash,vec3(1.,.973,.88),max(.69*box,smoothstep(.81,.993,portraitLuma(ink))));
    return mix(ink,wash,visible*artMix);
  }
  vec3 tint=mix(vec3(.215,.411,.643),vec3(.208,.173,.459),night);
  if(artStyle==1.)tint=vec3(.149,.628,.943);
  if(artStyle==2.)tint=mix(vec3(.429,.695,.893),vec3(1.,.588,.222),dusk);
  if(artStyle==3.)tint=vec3(.197,.604,.537);
  if(artStyle==4.)tint=vec3(.724,.534,.371);
  vec3 colour=ink*(1.+(.079-.105*smoothstep(-.411,.15,-p.y))*(1.-r));
  colour+=tint*crescent*(.147+.137*artGlow)*sky;
  float spark=artStyle==4.?.13:artStyle==5.?.41:.28;
  if(artStyle==5.){
    // A gently curved reflection of the horizon in the cornea. It breaks
    // at the limbus, independent of the geometric blink and pupil masks.
    float glimmer=1.-smoothstep(.013,.076+width,abs(p.y+.336-.215*p.x*p.x));
    colour+=tint*glimmer*sky*(.074+.112*artSurface);
  }
  colour=mix(colour,vec3(1.033,1.015,.997),box*sky*spark*(.51+.83*artGlow));
  return mix(ink,colour,artMix*visible);
}

// Each ring has its own painted pigment. Model the bevel with a fixed
// highlight, independent of the sky, palette, exposure and bloom gain.
vec3 portraitHalo(vec3 pigment,float core){
  float edge=smoothstep(.03,.96,core);
  return mix(pigment*(.969+.031*edge),vec3(1.),.108*edge);
}

// Press short folds into the main face of a garment before measuring
// light. Never flatten the polished buckle or the clear lens of a pair
// of glasses. Reflections still see the real view vector.
vec3 portraitPanel(vec3 n,vec3 axis,float amount){
  float rise=dot(n,axis);
  return portraitUnit(n-axis*(rise*(1.-abs(rise))*amount));
}
float portraitWarp(vec3 p){
  return p.x+.49*p.z+.013*sin(13.*p.y+18.*p.z);
}
float portraitAlong(vec3 n,vec3 axis,vec3 h){
  vec3 flow=axis-n*dot(axis,n);
  return dot(flow,h)*inversesqrt(max(.042,dot(flow,flow)));
}
vec3 portraitMineral(vec3 dye,float light){
  float value=portraitLuma(dye);
  float red=smoothstep(.025,.228,dye.x-max(dye.y,dye.z));
  float gold=smoothstep(.084,.339,min(dye.x,dye.y)-dye.z);
  vec3 stone=mix(vec3(.039,.096,.139),vec3(.114,.609,.548),smoothstep(.087,.645,value));
  stone=mix(stone,vec3(.985,.944,.811),smoothstep(.474,.98,value));
  stone=mix(stone,vec3(.962,.268,.162)*(.62+.64*value),red);
  stone=mix(stone,vec3(.994,.712,.29)*(.38+.71*value),gold);
  return mix(dye,stone,.504+.23*(1.-light));
}

// Translucent pigments collect on one side of the terminator. The wash
// follows the unposed surface. It never reads a neighbouring face pixel.
float portraitWash(vec3 p,float pixel){
  float u=portraitWarp(p);
  float shape=sin(51.*u+22.*p.y)+.57*sin(63.*p.y-33.*u);
  float stroke=sin(151.*u-48.*p.z+1.82*shape);
  float wet=.51*shape+.28*stroke;
  #ifndef LITE_BUILD
    if(artQuality>.26&&pixel<.009){
      float grain=sin(461.*u+2.51*stroke)*sin(613.*p.y-198.*p.z);
      wet+=.329*grain*(1.-smoothstep(.0012,.009,pixel));
    }
  #endif
  return wet*artSurface*(1.-smoothstep(.008,.041,pixel));
}
// The weave and roughness both attach to the garment. The outline uses
// the same skeleton, so no camera-space pattern can float over moving arms.
float portraitWeave(vec3 p,float width){
  float resolve=1.-smoothstep(.0012,.0059,width);
  if(resolve<=0.||artSurface<=0.)return 0.;
  vec2 thread=vec2(p.x+.413*p.z,p.y-.283*p.z)*vec2(1477.,1746.);
  float weave=sin(thread.x+.36*sin(thread.y))*sin(thread.y);
  #ifndef LITE_BUILD
    if(artQuality>.72)weave=.71*weave+.29*cos(thread.x*.4+thread.y*1.417);
  #endif
  return resolve*artSurface*weave;
}


// Base colours and the hand-painted uniforms arrive in sRGB.
// Keep lighting and all specular lobes in a common linear space, returning
// to the display convention used by the existing scene target just once.
vec3 portraitLinear(vec3 c){
  vec3 pos=max(c,vec3(0.));
  return mix(pos/12.92,pow((pos+.055)/1.055,vec3(2.4)),step(vec3(.04045),pos));
}
vec3 portraitDisplay(vec3 c){
  vec3 pos=max(c,vec3(0.));
  return mix(12.92*pos,1.055*pow(pos,vec3(.41666667))-.055,step(vec3(.0031308),pos));
}
float portraitPow5(float x){
  float two=x*x;
  return two*two*x;
}
float portraitLobe(float rough,float nh,float nv,float nl){
  float a=rough*rough;
  float a2=a*a;
  float denom=1.+(a2-1.)*nh*nh;
  float density=a2/max(.000001,3.141593*denom*denom);
  float k=(rough+1.)*(rough+1.)*.125;
  float geometry=.25/(mix(nv,1.,k)*mix(nl,1.,k));
  return density*geometry;
}
vec3 portraitPhoto(int kind,vec3 dye,vec3 n,vec3 v,vec3 axis,vec3 p,float pixel,
                   vec3 masks,float visible,vec4 field,float wet,float contact){
  float exposed=clamp(field.x,0.,1.);
  bool face=kind==psFace;
  bool skin=face||kind==psSkin;
  bool metal=kind==psMetal;
  bool leather=kind==psLeather;
  bool hair=kind==psHair;
  float nl=dot(n,sunDir);
  float direct=max(.0,nl);
  float nv=clamp(dot(n,v),.0,1.);
  float rim=1.-nv;
  vec3 h=portraitUnit(v+sunDir);
  float nh=clamp(dot(n,h),0.,1.);
  float vh=clamp(dot(v,h),0.,1.);
  float fine=artSurface*(1.-smoothstep(.0015,.009,pixel));
  float weave=kind==psCloth?portraitWeave(p,pixel):0.;
  vec3 paint=portraitLinear(dye)*(1.+.081*weave-wet*(skin?.016:.112));
  float rough=metal?.256:leather?.338:hair?.412:skin?.56:.715;
  rough*=1.-.16*wet-.083*weave;
  vec3 base=metal?mix(paint,vec3(.982,.854,.62),.22):vec3(skin?.028:.042);
  vec3 fr=mix(base,vec3(1.),portraitPow5(1.-vh));
  vec3 sky=portraitLinear(mix(ambientTint,horizon,.17+.247*max(n.y,.0)));
  vec3 light=portraitLinear(highTint);
  // Hemispheric skylight plus a warm return under the chin. Occlusion
  // reduces the indirect path only. Sky extinction is shared with scenery.
  vec3 ambient=sky*(.617+.324*exposed+.126*n.y+.071*snow);
  vec3 ground=mix(vec3(.083,.085,.108),vec3(.165,.076,.035),clamp(.5+.5*field.z,0.,1.));
  ambient+=ground*(1.-night)*(.224+.776*max(.0,-n.y))*(.61+.39*exposed);
  float incidence=direct;
  if(skin){
    // Suppress hard nose triangles without losing the head turn.
    float skinWrap=smoothstep(-.542,.916,nl);
    incidence=mix(direct,skinWrap,.435);
    if(face)incidence=mix(incidence,masks.x,.398)*(1.-.384*masks.y-.15*masks.z);
    ambient=mix(ambient,vec3(.791,.606,.57)*(.952-.524*night),face?.613:.399);
    float transport=(1.-smoothstep(.041,.648,abs(nl+.093)))*visible;
    ambient+=vec3(.16,.045,.019)*transport;
    ambient+=vec3(.177,.053,.033)*rim*rim*visible*max(0.,-dot(v,sunDir));
  }
  // field.w already follows blackout and indoor visibility. Add the
  // local lamp before transfer, never on top of the display colour.
  float lamp=min(field.w,1.)*(.059+.472*night+.214*dusk);
  vec3 practical=vec3(1.,.437,.172)*lamp;
  ambient*=1.-contact*(skin?.29:.48);
  ambient+=practical*(face?.437:skin?.623:1.)*(.81+.19*rim);
  vec3 result=paint*(ambient+light*incidence*visible*.816)*(vec3(1.)-fr)*(metal?.287:1.);
  if(hair){
    // Two tangent-space lobes. The secondary reflection passes through
    // the lock, inherits its dye, and moves with the skinned fibre axis.
    float warp=portraitWarp(p);
    float strand=fine*sin(723.*warp+19.*p.y);
    float shift=.034*strand+.041*sin(71.*warp)*(1.-smoothstep(.011,.053,pixel));
    float along=portraitAlong(n,axis,h)+shift;
    float white=1.-smoothstep(.008,.142-.043*wet,abs(along+.102));
    float inner=1.-smoothstep(.018,.272,abs(along-.162));
    vec3 glint=vec3(.194,.181,.168)*white+(.189*paint+.014)*inner;
    result*=1.+.064*strand;
    result+=glint*light*visible*smoothstep(.04,.86,nh)*(.58+.42*artSurface);
  }else{
    float lobe=portraitLobe(rough,nh,nv,direct);
    if(skin){
      lobe+=.121*portraitLobe(.324-.045*wet,nh,nv,direct);
      lobe*=smoothstep(.331,.742,portraitLuma(dye));
    }
    vec3 spec=fr*lobe;
    result+=light*visible*direct*spec*(.654+.422*artSurface);
  }
  vec3 r=reflect(-v,n);
  vec3 reflected=portraitLinear(mix(horizon,zenith,smoothstep(.013,.956,r.y)));
  vec3 fresnel=mix(base,vec3(1.),portraitPow5(rim));
  result+=reflected*fresnel*exposed*(metal?.843:leather?.524:hair?.298:skin?.061:.136);
  if(kind==psCloth)result+=sky*rim*rim*(.037+.111*artSurface)*(.48+.52*visible);
  if(!skin)result+=practical*rim*rim*(metal?.394:leather?.214:.087);
  return portraitDisplay(result);
}

// Head-space: p.xy are facial landmarks, p.z is the signed side of
// the light. The hat controls direct illumination. A broad bounce from
// the pavement can still enter from below, including just under the brim.
vec3 portraitCream(vec3 dye,vec3 n,vec3 v,vec3 p,vec3 masks,float visible,
                   float contact,float width,vec4 field){
  float side=clamp(p.z,-1.,1.);
  float aa=min(.147,width*7.2);
  float front=clamp(dot(n,v),0.,1.);
  float facing=smoothstep(-.828,.867,dot(n,sunDir));
  float lamp=min(1.,field.w)*(.074+.356*night+.203*dusk);
  float openSky=.279+.721*clamp(field.x,0.,1.);
  float day=(1.-.966*night)*(1.-.65*cloudCover)*openSky;
  float fringe=masks.y;
  float jaw=smoothstep(.67,.974,-p.y);
  float light=masks.x*(1.-.91*fringe)*(.35+.65*facing);
  float direct=visible*light;
  float sideWall=smoothstep(.57,.978,abs(p.x));
  float under=-p.y-.178-.229*p.x*p.x+.261*side*p.x;
  float lift=smoothstep(-.206-aa,.259+aa,under);
  float soft=smoothstep(-.144-aa,.194+aa,under);
  float planar=(.23+.56*lift+.21*soft)*(.691+.309*facing);
  float ground=planar*(.39+.61*openSky);
  float shape=.213+.658*ground+.252*direct+.159*light;
  shape*=1.-.176*jaw-.314*sideWall-.27*fringe;
  vec3 deep=mix(vec3(.733,.573,.559),vec3(.423,.389,.549),night);
  vec3 sun=mix(vec3(1.049,.992,.905),vec3(.772,.788,.949),night);
  vec3 skin=dye*mix(deep,sun,clamp(shape,0.,1.));
  // Short warm penumbra, narrowing at the nose. At grazing angles the
  // ink under the ear is left untouched. No white mark follows the camera.
  float strength=abs(side);
  float centre=side*.326+.108*side/(.162+strength);
  float x=(p.x-centre)/(.243+.091*strength);
  float y=(p.y+.409+.082*p.x*p.x-.057*side*x)/(.121+.031*strength);
  float w=x*x+y*y;
  float softSpot=1.-smoothstep(.0,2.26+aa,w);
  float edge=.048+.368*artShade+aa*1.27;
  float spot=1.-smoothstep(.76-edge,.877+edge,w);
  float catchlight=(.208*softSpot+.792*spot)*(1.-.88*masks.z)*(1.-.86*fringe);
  float source=(.153+.316*strength+.268*direct+.111*light)*day+.124*lamp;
  source*=smoothstep(.059,.537,front)*(.659+.341*artGlow);
  vec3 cream=mix(vec3(1.122,1.076,.958),vec3(.941,.9,.992),night);
  skin=mix(skin,cream,min(.732,source*catchlight)*smoothstep(.247,.762,portraitLuma(dye)));
  // A small warm band where light leaves the cheek, plus a little
  // translucent light on the outer edge. Lamp colour follows the probe.
  float edgeWarm=4.*lift*(1.-lift)*(.49+.51*light);
  skin+=vec3(.044,.012,.0)*edgeWarm*day;
  skin+=vec3(.129,.057,.021)*(1.-smoothstep(.096,.371,front))*direct*day;
  skin+=dye*(vec3(.47,.277,.167)*lamp+vec3(.044,.011,.002)*dusk*lift);
  return skin*(1.-.089*contact-.139*masks.z-.041*fringe);
}

// Textile lighting for the soft cel preset. Keep the main painted planes
// independent of the camera. Pressing a seam changes diffuse irradiance;
// a round edge does not turn a sleeve into polished hardware.
vec3 portraitTextile(int kind,vec3 dye,vec3 normalIn,vec3 v,vec3 fibre,vec3 p,float width,
                     float rate,float visible,vec4 field,float wet,float contact,vec3 relief){
  bool knit=kind==psKnit;
  bool silk=kind==psSilk;
  vec3 n=portraitPanel(normalIn,fibre,knit?.076:.169);
  float nl=dot(n,sunDir);
  float nv=clamp(dot(n,v),0.,1.);
  float sky=clamp(field.x,0.,1.);
  float day=(1.-.89*night)*(1.-.46*cloudCover);
  float aa=min(.126,.49*rate);
  float softness=(knit?.098:.056)+.149*artShade+aa;
  float curve=relief.y*relief.z;
  float recess=clamp(relief.x*relief.z+.231*smoothstep(.031,.576,-curve),0.,1.);
  float seam=curve*(.37+.63*artSurface);
  float access=1.-.783*recess;
  float up=clamp(.48+.52*n.y,0.,1.);
  float roundness=smoothstep(-.747,.96,nl);
  float plane=smoothstep(.046-softness,.13+softness,nl+.089*seam);
  float key=plane*visible;
  float tone=.124*up+.116*mix(up,roundness,visible)+.673*key+.085*roundness*key;
  float pale=smoothstep(.618,.933,portraitLuma(dye));
  vec3 shade=mix(vec3(.555,.511,.679),vec3(.352,.362,.557),night);
  shade=mix(shade,ambientTint,.162);
  vec3 lit=mix(vec3(1.066,1.007,.951),vec3(.751,.782,.986),night);
  lit=mix(lit,highTint,.283);
  vec3 light=mix(shade,lit,clamp(tone,0.,1.));
  // A warm, low-frequency return on downward folds. Indoor local lights
  // illuminate the pigment through the same path as skylight.
  float foot=max(0.,-n.y);
  float warm=clamp(.5+.5*field.z,0.,1.);
  vec3 bounce=mix(vec3(.044,.043,.064),vec3(.129,.073,.036),warm);
  light+=bounce*(.24+.76*foot)*(.44+.56*sky)*(1.-.78*key)*day;
  light+=vec3(1.,.714,.496)*min(1.,field.w)*(.031+.253*night+.141*dusk)*(.68+.32*up);
  vec3 colour=dye*light*(1.+.091*seam-.061*wet);
  // Subtle warp and weft on the resting garment. Fade each pattern before
  // it becomes narrower than two pixels. No screen noise on distant crowds.
  if(width<.0036&&artSurface>0.){
    float u=(p.x+.41*p.z)*1164.;
    float t=(p.y-.27*p.z)*1366.;
    float weft=sin(u+.31*sin(t))*sin(t)*(1.-smoothstep(.00071,.00208,width));
    float yarn=weft*(silk?.007:.016);
    if(knit)yarn+=.021*cos(.618*u+.367*sin(.52*t))*(1.-smoothstep(.0012,.0036,width));
    colour*=1.+yarn*artSurface;
  }
  // The nap scatters a little coloured light at grazing angles. A bright
  // rim appears only when the light really shines from behind the fabric.
  float nap=smoothstep(.312,.987,1.-nv);
  float back=smoothstep(.336,.938,-dot(v,sunDir));
  float fuzz=nap*(knit?.042:.024)*(.48+.52*up)*(.34+.66*sky);
  float edge=nap*back*day*visible*smoothstep(-.303,.479,nl)*(.04+.037*artGlow);
  float lustre=0.;
  if(silk){
    // Only a satin ribbon gets a broad, directional sheen. Its axis is
    // carried through the pose by the character's skin weights.
    vec3 h=portraitUnit(v+sunDir);
    float along=abs(portraitAlong(n,fibre,h));
    float band=1.-smoothstep(.034,.536+aa,along);
    lustre=(.068+.087*artSurface)*band*smoothstep(.033,.819,dot(n,h))*key;
  }
  vec3 tint=(.242+.758*dye)*lit;
  colour+=tint*(fuzz+edge+lustre)*access*(1.-.632*pale);
  // Preserve the close shadow of overlapping lapels at low AO settings;
  // the broad room-contact term has already been scaled by the slider.
  float pocket=artAO*(.958-.41*artAO)*recess;
  colour*=1.-(.295*contact+pocket)*vec3(.957,1.,.914);
  // Roll all three channels together. A white cuff keeps a warm face and
  // a cool underside without bleaching a pink sleeve or clipping its dye.
  float peak=max(max(colour.x,colour.y),colour.z);
  float excess=max(0.,peak-.925);
  return colour*(1.-excess*(1.-1./(1.+11.4*excess))/max(.925,peak));
}

// Smooth volume inside a drawn break between sky fill and direct light.
// Local curvature comes from the reduced character surface including the collar,
// strap, bow and separate hair pieces. A procedural student can use the
// same response with neutral relief and a pose-dependent normal.
vec3 portraitSatin(int kind,vec3 dye,vec3 normalIn,vec3 v,vec3 fibre,vec3 p,float width,float rate,
                   float visible,vec4 field,float wet,float contact,vec3 relief){
  bool hair=kind==psHair;
  bool skin=kind==psSkin;
  bool metal=kind==psMetal;
  float radius=1.-smoothstep(.0021,.013,width);
  float pocket=relief.x*relief.z;
  float curvature=relief.y*relief.z;
  float inside=smoothstep(.045,.625,-curvature);
  float raised=smoothstep(.16,.768,curvature);
  float cavity=clamp(pocket+.21*inside,0.,1.);
  float occlude=artAO*(.32*contact+cavity*(skin?.43:hair?.84:.67));
  float accessibility=1.-.858*cavity;
  float sky=clamp(field.x,0.,1.);
  float day=(1.-.89*night)*(1.-.46*cloudCover);
  float sunEnergy=day*(.22+.78*visible);
  float lamp=min(1.,field.w)*(.047+.386*night+.184*dusk);
  vec3 n=normalIn;
  if(hair)n=portraitPanel(n,fibre,.157);
  float nl=dot(n,sunDir);
  float nv=clamp(dot(n,v),0.,1.);
  float back=smoothstep(-.34,.923,-dot(v,sunDir));
  vec3 h=portraitUnit(v+sunDir);
  float nh=clamp(dot(n,h),0.,1.);
  float aa=min(.14,.512*rate);
  float edge=.027+.124*artShade+aa;
  float raw=smoothstep(-.56,.916,nl);
  float sun=smoothstep(.046-edge,.155+edge,nl)*visible;
  float turn=smoothstep(-.331,.679,nl);
  float crown=clamp(n.y*.551+.491,0.,1.);
  float foot=clamp(.039-.896*n.y,0.,1.);
  float mid=.177+.341*raw+.159*crown+.323*sun;
  // When the surface already faces away from the sun its irradiance
  // must not depend on a jagged self-shadow on the rounded cap.
  float shape=.38*smoothstep(.236-edge,.381+edge,mid-.22*(1.-visible)*turn)+.62*mid;
  float tone=clamp(.421*shape+.291*sun+.251*raw+.057*curvature,0.,1.);
  tone*=.789+.211*max(0.,nl);
  float pale=smoothstep(.62,.936,portraitLuma(dye));
  vec3 pearl=mix(vec3(1.146,1.072,.941),vec3(.741,.81,1.101),night);
  vec3 direct=mix(vec3(1.104,1.003,.901),vec3(.764,.805,1.028),night);
  direct=mix(direct,highTint,.263);
  vec3 cool=mix(vec3(.502,.438,.567),vec3(.344,.339,.521),night);
  cool=mix(cool,ambientTint,.141);
  vec3 bounce=mix(vec3(.111,.077,.056),vec3(.042,.039,.077),night)*(.62+.38*foot);
  float key=sun*smoothstep(-.197,.426,nl);
  float rim=(1.-smoothstep(.072-aa,.272+aa,nv))*smoothstep(-.24,.483,nl)*visible;
  float wrap=portraitSquare(1.-nv);
  float satin=1.-.853*cavity;
  vec3 result=vec3(0.);
  if(hair){
    // A low-gloss lavender plane under a second shifted, much narrower
    // reflection. The tooth pattern belongs to the lock and never to
    // screen coordinates. At a distance only the broad lobe survives.
    float run=portraitAlong(n,fibre,h);
    float warp=p.x+.467*p.z+.009*sin(17.57*p.y+13.*p.x);
    float part=sin(111.*warp-7.61*p.y+.717*curvature);
    float wave=sin(64.*warp+4.1*p.y+.731*part);
    float bend=radius*(.084*part+.037*wave+.041*curvature);
    float shift=run+.063+bend;
    float broad=1.-smoothstep(.09,.433+aa,abs(shift));
    float thin=1.-smoothstep(.006,.076+aa,abs(shift+.132));
    float crest=smoothstep(.32,.959,.714*part+.47*wave+.433*curvature);
    float cleft=smoothstep(.48,.966,-.674*part+.546*wave-.379*curvature);
    float baseFacing=smoothstep(-.057,.761,nh);
    float y=p.y-1.424+.431*p.x*p.x+.009*run+.006*dot(fibre,v);
    float band=1.-smoothstep(.0038,.022+width,abs(y));
    float roll=1.-smoothstep(.045,.124+width,abs(y));
    float sparkle=0.;
    if(width<.013&&abs(y)<.061){
      // Small asymmetric facets share a slanted upper edge inside
      // each lock. Skip valleys, rather than dotting the entire fringe.
      float path=417.*warp+132.*y-.966*wave+1.107*part;
      float tooth=.66*sin(path)+.42*part+.489*crest;
      float base=y+.002*part-.002*wave-.003*crest;
      float a=.00061+width*.61;
      float lip=.0021+.0047*crest+.0024*tooth;
      float tip=smoothstep(-lip-a,-lip+a,base);
      tip*=1.-smoothstep(.00096-a,.0012+a,base-.0021*tooth);
      sparkle=tip*smoothstep(.168,.59,tooth)*radius*(1.-.8*cleft);
    }
    float plane=smoothstep(-.016-edge,.131+edge,nl+.108*curvature);
    float body=.363*raw+.376*plane+.261*crown;
    vec3 lavender=mix(vec3(.361,.293,.478),vec3(.96,.849,1.052),body*(.67+.33*visible));
    lavender*=mix(vec3(1.),vec3(.69,.708,.892),night);
    result=dye*mix(lavender,direct,sun*.274);
    result*=1.+artSurface*((.189*crest-.317*cleft)*radius+.142*curvature);
    float tail=1.-smoothstep(.731,1.32,p.y);
    result+=vec3(.095,.063,.128)*(.486*tail+.431*wrap+.307*roll)*day*(1.-.715*pale);
    vec3 gleam=mix(vec3(.851,.772,.984),pearl,pale*.78);
    float coat=(.172*band+.071*roll+.159*broad+.097*thin)*(.433+.567*baseFacing);
    float skyLight=(.373+.627*visible)*(.486+.514*sky)*(.489+.511*day);
    float grazing=smoothstep(.174,.964,nh)*smoothstep(-.036,.625,nl);
    float fringe=(.138*band+.124*broad)*(.287+.713*crest)*grazing*radius;
    result+=gleam*skyLight*satin*(coat+fringe+sparkle*(.723+.639*artSurface))*(1.-.52*pale);
    result+=pearl*back*wrap*day*(.081+.37*key)*accessibility;
  }else if(skin){
    // Rounded limbs with a narrow warm penumbra and soft sky bounce.
    // Preserve the cool reflected light below a hem and beside a cuff.
    float blend=.562*raw+.242*turn+.196*crown;
    float fall=clamp(.128+.463*blend+.303*key+.036*curvature,0.,1.);
    vec3 warm=mix(vec3(.789,.619,.587),vec3(.492,.443,.578),night);
    vec3 ivory=mix(vec3(.978,.907,.805),vec3(.67,.711,.93),night);
    float grazing=1.-smoothstep(.026,.82,nv);
    float underHem=smoothstep(.569,.709,p.y)*(1.-smoothstep(.74,.83,p.y));
    result=dye*mix(warm,ivory,fall)*(1.-.107*underHem-.057*grazing);
    result+=vec3(.082,.048,.021)*day*4.*fall*(1.-fall)*(.743+.257*foot);
    result+=pearl*sunEnergy*(.046*wrap+.048*smoothstep(.711,.996,nh)*turn);
  }else{
    // Preserve crisp reflected strips on buckles and leather shoes.
    vec3 light=mix(cool,direct,tone);
    light+=bounce*(1.-.382*tone)*(.433+.567*sky);
    result=dye*light*(1.-.112*pale*tone);
    float face=smoothstep(.026,.711,nl);
    float ring=smoothstep(.367,.891,1.-nv);
    float shine=smoothstep(.74,.956,nh);
    float point=smoothstep(.928-aa,.991+aa,nh);
    float reflected=reflect(-v,n).y;
    float spec=.0;
    if(metal){
      float strip=smoothstep(.026,.104,reflected)*(1.-smoothstep(.211,.283,reflected));
      result*=.081+.83*smoothstep(-.456,.412,reflected);
      spec=.546*strip+.879*point+.332*ring;
    }else{
      spec=.068*shine+.221*point+.108*ring+.081*raised;
      spec+=.078*smoothstep(.218,.337,reflected);
    }
    result+=pearl*spec*satin*(.143+.857*key)*(.575+.425*artGlow);
    result+=pearl*ring*face*day*(.052+.101*key)*artSurface*accessibility;
    result+=vec3(.073,.063,.097)*wrap*(.431+.569*sky);
  }
  // Shadowed gaps stay coloured. Close contact is independent of the
  // coarse directional shadow map, so tiny seams survive in all builds.
  result*=1.-occlude*vec3(.969,1.,.903);
  float intensity=(.196+.627*back+.094*pale)*(.625+.53*artGlow);
  float edgeGain=skin?.51:kind==psLeather?.304:1.;
  result+=pearl*rim*intensity*edgeGain*accessibility*(.74+.26*day);
  result+=vec3(1.,.734,.547)*lamp*(dye*(skin?.338:.612)+.286*wrap+.086*crown);
  return result;
}

// Thin mineral colour on ivory. Keep solid cloth clean. The line
// turns only at a fold in the mesh, a real shadow or a change of pigment.
// No coordinate-dependent pattern on the face, hair, bag or costume.
vec3 portraitCalligraphy(int kind,vec3 dye,vec3 n,vec3 v,float rate,
                         vec3 masks,float visible,vec4 field,float wet,float contact){
  float nl=dot(n,sunDir);
  float nv=clamp(dot(n,v),0.,1.);
  float lamp=min(1.,field.w)*(.024+.24*night+.109*dusk);
  vec3 ivory=mix(vec3(1.,.989,.953),vec3(.715,.761,.865),night);
  vec3 soot=mix(vec3(.064,.078,.116),vec3(.037,.052,.092),night);
  float reach=.274+.726*visible;
  float key=smoothstep(-.573,.816,nl)*reach;
  if(kind==psFace||kind==psSkin){
    float tone=kind==psFace?(.58*masks.x*reach+.42*key)*(1.-.39*masks.y-.32*masks.z):key;
    vec3 rosy=mix(vec3(.897,.809,.795),vec3(.572,.55,.677),night);
    vec3 flesh=dye*mix(rosy,ivory,.184+.806*tone);
    flesh+=vec3(.031,.029,.02)*tone+dye*vec3(.331,.211,.107)*lamp;
    return flesh*(1.-.072*contact);
  }
  float y=portraitLuma(dye);
  float aa=.025+.136*artShade+min(.107,rate*.49);
  float pool=smoothstep(-.025-aa,.093+aa,nl)*reach;
  float rim=smoothstep(.672,.987,1.-nv)*artInk;
  float shade=.44*key+.56*pool;
  float diluted=.058+.876*y;
  float amount=diluted*(.758+.242*shade)+.066*shade;
  float darkHair=kind==psHair?1.-smoothstep(.33,.772,y):0.;
  amount=mix(amount,.043+.217*y+.115*shade,darkHair);
  // Reserve a thin unpainted glint where a curved lock or leather trim
  // reflects the sky. Follow the actual surface rather than a brush noise.
  float ray=reflect(-v,n).y;
  float gleam=smoothstep(.145,.257,ray)*(1.-smoothstep(.308,.534,ray));
  float sheen=kind==psHair?.187:kind==psMetal?.374:kind==psLeather?.161:.028;
  amount+=gleam*sheen*artSurface*(.29+.71*key);
  float fold=(1.-smoothstep(.0,.071+aa,abs(nl+.037)))*reach;
  amount*=1.-.122*contact-.031*wet-.29*rim-.054*fold*artInk;
  float cavity=masks.x*masks.z*artAO;
  amount*=1.-.392*cavity;
  vec3 ink=mix(soot,ivory,clamp(amount,0.,1.));
  // Gently separate the original outfits. Use vermilion sparingly on
  // painted red motifs. Pink cloth is below this saturation threshold.
  float rose=smoothstep(.352,.696,dye.x-max(dye.y,dye.z));
  float yellow=smoothstep(.176,.44,min(dye.x,dye.y)-dye.z);
  float colour=.226+.36*smoothstep(.511,.844,y);
  vec3 petal=ink+(dye-vec3(y))*colour*(.73+.27*shade)*(1.-.67*darkHair);
  vec3 cinnabar=mix(vec3(.507,.126,.127),vec3(.849,.27,.18),shade);
  vec3 gold=mix(vec3(.64,.48,.303),vec3(.999,.879,.584),shade+.146*gleam);
  petal=mix(petal,cinnabar*(1.-.271*night),.91*rose);
  petal=mix(petal,gold*(1.-.261*night),kind==psMetal?.835:.636*yellow);
  return max(vec3(.021),petal+lamp*vec3(.246,.154,.073));
}

// Full-strength colour is built directly from pigments. oldRGB only
// participates while cross-fading from the common, zero-strength model.
vec3 portraitMaterial(int kind,vec3 oldRGB,vec3 pigment,vec3 n,vec3 v,vec3 axis,
                      vec3 p,float width,float rate,vec3 masks,float visible,vec4 field){
  if(artMix<=0.)return oldRGB;
  bool face=kind==psFace;
  bool skin=face||kind==psSkin;
  bool hair=kind==psHair;
  bool metal=kind==psMetal;
  bool hide=kind==psLeather;
  float exposed=clamp(field.x,0.,1.);
  float contact=clamp(1.-field.y,0.,1.)*artAO;
  float wet=exposed*(.66*rain+.34*wetness);
  float day=1.-night;
  vec3 sky=mix(ambientTint,horizon,.282);
  if(kind==psEye||kind==psLens){
    // Inked mouths, eyelashes, corneas and glasses keep their animation
    // and their original local shading, including the blinking mask.
    vec3 colour=oldRGB*mix(vec3(1.),sky,.092*(1.-visible));
    if(artStyle==6.){
      float luma=portraitLuma(pigment);
      vec3 shine=mix(vec3(.756,.606,.737),vec3(1.,.983,1.012),smoothstep(.034,.79,luma));
      colour=oldRGB*shine;
      if(kind==psLens)colour+=vec3(.078,.063,.111)*smoothstep(.147,.271,reflect(-v,n).y);
    }
    if(artStyle==7.){
      float a=kind==psLens?.66:.124;
      vec3 tint=mix(vec3(.041,.038,.05),vec3(.993,.953,.901),clamp(portraitLuma(oldRGB),0.,1.));
      colour=mix(oldRGB,tint,a);
    }
    if(kind==psLens){
      float edge=portraitSquare(1.-clamp(dot(n,v),0.,1.));
      colour+=mix(sky,highTint,.416)*(.014+.167*edge)*(.35+.65*artGlow);
    }
    return mix(oldRGB,colour,artMix);
  }
  vec3 fibre=portraitUnit(axis);
  if(artStyle==6.){
    vec3 satin=vec3(0.);
    if(face){
      satin=portraitCream(pigment,n,v,p,masks,visible,contact,width,field);
    }else if(kind==psCloth||kind==psKnit||kind==psSilk){
      satin=portraitTextile(kind,pigment,n,v,fibre,p,width,rate,visible,field,wet,contact,masks);
    }else{
      satin=portraitSatin(kind,pigment,n,v,fibre,p,width,rate,visible,field,wet,contact,masks);
    }
    return mix(oldRGB,satin,artMix);
  }
  if(artStyle==7.){
    return mix(oldRGB,portraitCalligraphy(kind,pigment,n,v,rate,masks,visible,field,wet,contact),artMix);
  }
  if(artStyle==5.){
    return mix(oldRGB,portraitPhoto(kind,pigment,n,v,fibre,p,width,masks,
      visible,field,wet,contact),artMix);
  }
  if(hair||kind==psCloth){
    float press=artStyle==1.?.783:artStyle==3.?.539:artStyle==4.?.617:artStyle==2.?.076:.289;
    n=portraitPanel(n,fibre,press);
  }
  float nv=clamp(dot(n,v),0.,1.);
  float rim=1.-nv;
  float nl=dot(n,sunDir);
  float back=smoothstep(.017,.911,-dot(v,sunDir));
  float aa=min(.188,.61*rate);
  float fine=artSurface*(1.-smoothstep(.0016,.013,width));
  vec3 h=portraitUnit(v+sunDir);
  float nh=clamp(dot(n,h),0.,1.);
  float warm=clamp(.5+.5*field.z,0.,1.);
  float down=max(-n.y,0.)*(.21+.79*exposed);
  float dark=1.-.543*smoothstep(.391,.912,portraitLuma(pigment));
  vec3 result;
  if(artStyle==1.){
    // Combine the terminator and cast shadow first, then make ONE
    // decision. Two constant swatches, no blended third shadow.
    float threshold=skin?.171:hair?.233:metal?.298:.38;
    float crease=face?masks.x-.5:nl-threshold;
    if(face)crease=min(crease,.54-masks.y);
    float gate=visible-(.427-.283*cloudCover);
    float spread=.005+.036*artShade+aa;
    float key=smoothstep(-spread,spread,min(crease,gate));
    vec3 ink=mix(vec3(.606,.601,.872),ambientTint,.223)*(.726+.274*day);
    vec3 light=mix(vec3(1.064,1.024,1.026),highTint,.374)*(.751+.249*day);
    if(skin){
      ink=mix(vec3(.945,.708,.807),vec3(.631,.586,.822),night);
      light=mix(vec3(1.021,1.002,.982),vec3(.834,.832,.984),night);
      if(face)ink=mix(ink,light,.172);
    }
    float y=portraitLuma(pigment);
    vec3 dye=skin?pigment:max(vec3(0.),mix(vec3(y),pigment,1.128));
    result=dye*mix(ink,light,key);
    if(face)result-=dye*vec3(.021,.068,.046)*masks.z;
    if(hair){
      // A single broken ribbon along the coiffure. Gaps follow locks,
      // not arbitrary screen-space grains.
      float u=portraitWarp(p);
      float lock=sin(158.*u);
      float breakUp=smoothstep(-.86,-.39,lock);
      float band=abs(portraitAlong(n,fibre,h)+.071+.048*lock*fine);
      float lobe=1.-smoothstep(.064-aa*.36,.079+aa*.49,band);
      float ribbon=lobe*mix(1.,breakUp,fine)*smoothstep(.18,.516,nh);
      result+=vec3(.291,.289,.336)*dark*ribbon*key;
    }
    if(hide||metal){
      float glint=smoothstep(.94-aa*.26,.959+aa*.44,nh);
      result+=light*key*glint*(metal?.331:.177);
    }
    result*=1.-.092*contact;
  }else if(artStyle==3.){
    // Mineral washes over a light silk ground. Ink follows roots and
    // folds. Only gilt clasps and trim carry a specular accent.
    float stroke=0.;
    float dry=0.;
    float lock=0.;
    if(!skin&&!metal){
      float u=portraitWarp(p);
      float gate=1.-smoothstep(.004,.024,width);
      float phase=(hair?147.:83.)*u+1.13*sin(17.*p.y+15.*p.z);
      lock=sin(phase)*gate;
      float lengthwise=sin(31.*p.y+2.09*sin(12.*u));
      float line=1.-smoothstep(.008,(hair?.161:.059)+aa,1.+lock);
      // Pick out the occasional folded edge and let the broad fabric stay
      // quiet. Regular stripes would double up the costume's seam art.
      float turn=hair?1.:.37+.247*(1.-nv)+.23*(1.-abs(nl));
      stroke=line*(.37+.63*smoothstep(.007,.834,lengthwise))*gate*turn;
      if(kind==psCloth){
        float tuft=sin(25.7*u+9.4*p.y+2.2*sin(40.*p.z));
        float warp=sin(158.3*u+.83*tuft+17.*p.y);
        stroke+=.127*gate*smoothstep(-.17,.914,tuft)*smoothstep(.282,.81,warp);
      }
      dry=smoothstep(.64,.997,lock)*smoothstep(-.1,.921,lengthwise)*gate*turn;
    }
    float x=face?masks.x-.5:nl+(hair?.108:.032)*lock;
    float shallow=smoothstep(-.264,.933,x+.143);
    float spread=.024+.131*artShade+aa;
    float wash=smoothstep(-spread,spread,x+.007);
    float key=(.39*shallow+.61*wash)*(.258+.742*visible);
    vec3 ink=mix(vec3(.419,.659,.704),ambientTint,.218)*(.694+.306*day);
    vec3 silk=mix(vec3(1.034,.973,.781),highTint,.162)*(.686+.314*day);
    if(skin){
      vec3 dim=mix(vec3(.932,.798,.719),vec3(.615,.694,.761),night);
      result=pigment*mix(dim,silk+vec3(-.011,.004,.087),.161+.839*key);
      if(face)result*=1.-.057*masks.y-.032*masks.z;
    }else{
      vec3 stone=portraitMineral(pigment,key);
      if(kind==psCloth)stone=mix(stone,pigment,.304);
      result=stone*mix(ink,silk,key);
      float pool=1.-smoothstep(.1,.405,nv);
      float pressure=(stroke*(.282+.45*(1.-key))+.259*pool)*(.517+.483*artInk);
      result=mix(result,vec3(.043,.102,.111),min(.797,pressure));
      result+=silk*dry*(.106+.198*key)*artSurface;
      if(metal)result=mix(result,vec3(1.,.796,.361),.248+.49*key);
    }
    result*=1.-.437*contact;
  }else if(artStyle==4.){
    // Local watercolour uses a wet middle, a fine pigment deposit on
    // the shadow edge, and a dry paper reserve on the brightest plane.
    float paint=skin?0.:portraitWash(p,width);
    float diffuse=face?masks.x-.5:nl-.081;
    float dist=diffuse+.208*paint-.456*(1.-visible);
    float spread=.157+.396*artShade+aa;
    float wetSide=smoothstep(-spread,spread,dist);
    float shade=smoothstep(-.722,.816,dist);
    float key=.613*wetSide+.387*shade;
    float line=1.-smoothstep(.003,.071+aa+.089*artShade,abs(dist+.051));
    float reserve=smoothstep(.46,.991,dist+.253*paint);
    vec3 paper=mix(vec3(1.006,.963,.866),vec3(.659,.683,.852),night);
    vec3 wash=mix(ambientTint,vec3(.749,.682,.739)*(.672+.328*day),.614);
    vec3 dye=mix(pigment,paper,.103+.081*key+.047*paint);
    if(skin){
      wash=mix(wash,paper*vec3(.972,.822,.926),.72);
      dye=mix(pigment,paper,.042);
    }
    result=dye*mix(wash,paper+vec3(.027,.018,.03),.162+.838*key);
    if(face)result*=1.-.069*masks.y-.032*masks.z;
    if(!skin){
      float dry=smoothstep(.328,.894,paint)*reserve;
      result=mix(result,paper,(.076+.141*dark)*reserve+.137*dry);
      float deposit=line*(.068+.096*artSurface)+.111*(1.-wetSide);
      result*=1.-deposit+.031*paint;
      if(metal)result=mix(result,paper,.27*reserve);
    }
    result*=1.-.225*contact;
  }else if(artStyle==2.){
    // Film light: surfaces and the lake receive the same cloud attenuation.
    // A real blocker cancels direct illumination and the warm hair edge.
    float wrap=smoothstep(-.669,1.026,nl);
    float plane=smoothstep(-.138-.213*artShade,.841,nl);
    float direct=face?.794*masks.x+.206*wrap:mix(plane,wrap,skin?.564:.227);
    if(face)direct*=1.-.393*masks.y-.233*masks.z;
    vec3 fill=mix(ambientTint,sky,.423)*vec3(.821,.921,1.031);
    vec3 key=highTint*vec3(1.137,1.016,.936);
    if(skin){
      fill=mix(fill,vec3(.921,.783,.826)*(.768+.232*day),face?.688:.471);
      key=mix(key,vec3(1.098,.961,.87)*(.736+.264*day),.354);
    }
    fill+=vec3(.117,.071,.042)*down*day;
    result=pigment*mix(fill*(1.-.431*contact),key,direct*visible);
    float shoulder=smoothstep(.187,.894,rim);
    float sunSide=smoothstep(-.514,.261,nl);
    float scatter=back*shoulder*sunSide*visible;
    vec3 light=mix(vec3(1.218,.753,.381),vec3(.521,.685,1.019),night);
    float glow=hair?.821:skin?.206:hide?.421:.524;
    result+=light*scatter*glow*(.613+.462*artAir);
    if(hair){
      float arc=abs(portraitAlong(n,fibre,h)+.083);
      float band=1.-smoothstep(.008,.244,arc);
      result+=light*(band*.173*nh+.473*scatter*shoulder)*visible*dark;
    }else if(!skin){
      float gleam=portraitSquare(smoothstep(metal?.873:.731,.996,nh));
      result+=key*gleam*(metal?.437:hide?.231:.084)*visible;
      result+=light*scatter*smoothstep(.773,.939,rim)*.262;
    }
  }else{
    // Art-directed material planes. The two smooth breaks control the
    // value design, while only trim, leather and fibre receive tight glints.
    float spread=.044+.087*artShade+aa;
    float lo=smoothstep(.06-spread,.06+spread,nl);
    float hi=smoothstep(.602-spread,.602+spread,nl);
    float broad=smoothstep(-.563,.896,nl);
    float key=.516*lo+.264*hi+.22*broad;
    if(skin)key=mix(key,broad,.558);
    if(face)key=(.773*masks.x+.227*broad)*(1.-.414*masks.y-.192*masks.z);
    vec3 fill=mix(ambientTint,vec3(.739,.793,.951)*(.543+.457*day),.428);
    vec3 sun=mix(highTint,vec3(1.117,1.028,.959)*(.524+.476*day),.322);
    if(skin){
      fill=mix(fill,vec3(.96,.782,.817)*(.712+.288*day),face?.781:.549);
      sun=mix(sun,vec3(1.026,.987,.964)*(.784+.216*day),.661);
    }
    fill+=mix(vec3(.069,.063,.054),vec3(.122,.07,.042),warm)*down*day;
    fill+=sky*exposed*(.031+.031*snow)*(.41+.59*n.y);
    result=pigment*mix(fill*(1.-.383*contact),sun,key*(.139+.861*visible));
    if(hair){
      float u=portraitWarp(p);
      float lock=sin(107.*u);
      float shift=.049*lock+.023*sin(719.*u+16.*p.y)*fine;
      float align=portraitAlong(n,fibre,h)+shift;
      float band=1.-smoothstep(.02,.211,abs(align+.113));
      float glint=1.-smoothstep(.011,.059,abs(align+.107));
      float point=smoothstep(.271,.773,nh);
      result+=sun*(band*.151+glint*.12*fine)*point*(.164+.836*visible)*dark;
      result+=sky*rim*rim*.119;
    }else if(!skin){
      float cut=metal?.934:hide?.89:.794;
      float stripe=smoothstep(cut,.996,nh);
      float pin=smoothstep(.973,1.,nh);
      float weave=kind==psCloth?portraitWeave(p,width):0.;
      result*=1.+.026*weave-.063*wet;
      result+=sun*visible*(stripe*(metal?.251:hide?.113:.047)+pin*(metal?.19:.018));
      result+=sky*rim*rim*(metal?.284:hide?.188:.087)*(.32+.68*exposed);
    }else{
      float softness=4.*key*(1.-key);
      result+=pigment*vec3(.076,.023,.011)*softness*visible;
    }
  }
  return mix(oldRGB,result,artMix);
}
