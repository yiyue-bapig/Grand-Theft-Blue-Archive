// The dynamic car material replaces the city's generic metal lobe. The
// input retains indirect light, shadowed diffuse and actual lamp spill.
// Body creases and sun incidence control the drawing before fog or grading.
float coachStrip(float y,float level,float width,float feather){
  return 1.-smoothstep(width,width+feather,abs(y-level));
}
float coachFresnel(float cosine,float f0){
  float t=1.-clamp(cosine,0.,1.),q=t*t;
  return f0+(1.-f0)*q*q*t;
}
// Peak-normalized GGX. Spread is increased with pixel footprint to keep
// rain-bright trim on a moving door from flashing at long range.
float coachLobe(float nh,float roughness){
  float a=clamp(roughness,.148,.93);
  float a2=a*a*a*a,h=clamp(nh,0.,1.);
  float d=a2/max(.0001,1.-(1.-a2)*h*h);
  return d*d;
}
// D_GGX multiplied by the visible projected area, including NoL. Use the
// correlated visibility approximation for both lobes on every tier.
float coachSolar(float nh,float nv,float nl,float roughness){
  float v=mix(2.*nv*nl,nv+nl,roughness*roughness);
  float alpha=roughness*roughness;
  return nl*coachLobe(nh,roughness)*.15915494/max(.00001,alpha*alpha*v);
}
// Two diffuse planes with a soft transition. The clear enamel follows
// the actual reflected sun; the narrow glint broadens with pixel size.
vec3 coachPearl(vec3 base,vec3 c,vec3 ray,float up,float rim,float nl,float energy,
                float visible,float alloy,float feather){
  float shade=.034+.127*artShade+.44*feather;
  float key=smoothstep(.49-shade,.536+shade,nl*energy+.163*up);
  vec3 violet=c*vec3(.447,.429,.592)+vec3(.068,.052,.097);
  vec3 warm=c*vec3(1.008,.953,.893)+vec3(.058,.045,.039);
  vec3 enamel=mix(violet,warm,key)*(.71+.29*visible);
  enamel+=vec3(.074,.044,.031)*smoothstep(.13,.62,-up)*(1.-night);
  enamel=mix(enamel,base,.204+.598*night+.115*(1.-visible));
  float slope=ray.y+.135*ray.x*ray.z;
  float bank=coachStrip(slope,.309,.119,.184+feather);
  float lip=coachStrip(slope,.125,.009,.042+feather);
  float openLight=visible*(1.-.61*night)*(1.-.47*cloudCover*cloudCover);
  vec3 fill=mix(horizon,zenith,smoothstep(.02,.94,slope));
  vec3 sky=mix(fill,vec3(.942,.831,.871),.365);
  float returnLight=(.226*bank+.212*lip+.201*rim*rim)*openLight*artMirror;
  float peak=coachLobe(dot(ray,sunDir),.359-.049*wetness+feather*.727);
  float sun=peak*energy*(1.-.967*night)*smoothstep(.0,.26,nl);
  vec3 keyTint=mix(vec3(1.,.957,.823),vec3(1.,.714,.473),dusk);
  vec3 glint=sky*returnLight*(.869+.792*alloy+.214*wetness)+keyTint*sun*.741;
  enamel+=glint*max(vec3(.071),1.-enamel*.81);
  float seam=artInk*smoothstep(.818-feather,.913+feather,rim);
  return mix(enamel,vec3(.085,.068,.132)+.174*enamel,seam*.843);
}
// Dilute each coat colour into a cool shade and an ivory light plane.
// A single unpainted sky accent follows the curvature of the sheet metal.
// No texture-space overlay, even on the near doors or in the reflection.
vec3 coachInk(vec3 base,vec3 c,vec3 ray,float up,float rim,float nl,float energy,
              float visible,float alloy,float feather){
  float level=dot(c,vec3(.291,.603,.106));
  float softness=.036+.134*artShade+feather;
  float front=smoothstep(.11-softness,.13+softness,up+.413*nl*energy);
  float sun=smoothstep(.47-softness,.56+softness,nl*energy);
  vec3 pigment=mix(vec3(level),c,.547);
  vec3 wash=pigment*.538+vec3(.137,.184,.202);
  wash+=front*vec3(.149,.145,.124)+sun*vec3(.152,.134,.096);
  wash*=.755+.245*visible;
  float reserve=coachStrip(ray.y,.339,.019,.054+feather)*artMirror*visible;
  wash=mix(wash,vec3(.999,.988,.96),reserve*(.351+.422*alloy));
  float contour=smoothstep(.845-feather,.943+feather,rim)*artInk;
  wash=mix(wash,vec3(.097,.137,.168),contour*.718);
  return mix(wash*(1.-.586*night),base,.064+.269*night);
}
vec3 vehicleStyle(vec3 rgb,int k,vec3 p,vec3 n,vec3 eye,vec3 c,float dist,float shadow,float rough,
                  float cloud,float skyVisibility){
  if(artMix<.0001||viewMode>.5||(k!=26&&k!=40))return rgb;
  float range=dist/max(.5,detailZoom);
  float nearBody=1.-smoothstep(22.,86.,range);
  float detail=nearBody*(mirrorPass>.5?.32:1.);
  float nv=clamp(dot(n,eye),0.,1.),rim=1.-nv;
  float nl=max(dot(n,sunDir),0.);
  vec3 reflected=reflect(-eye,n);
  float sky=smoothstep(-.22,.34,reflected.y);
  float wet=clamp(wetness,0.,1.);
  float visible=clamp(skyVisibility,0.,1.);
  float lit=clamp(shadow*cloud,0.,1.)*(1.-.27*rain);
  float sun=lit*(1.-.95*night);
  float openLight=visible*(1.-.46*cloudCover*cloudCover)*(1.-.74*night);
  float feather=.016+.03*(1.-artQuality)+.076*(1.-detail);
  float air=.24+.76*artMirror;
  float facing=smoothstep(.0,.33,nl);
  vec3 skyTint=mix(horizon,zenith,sqrt(max(.0,reflected.y)));
  vec3 result=rgb;
  if(k==26){
    // Rubber always turns away from the sky at the footprint. The ink
    // style joins the tyre to the contact shadow instead of outlining it.
    float ground=smoothstep(.02,.8,-n.y);
    if(artStyle>=6.){
      // An opaque tyre carries no reflected bank. Pick out the stamped
      // lettering from the vertex pigment, separate from the rolling lip.
      float tread=smoothstep(.166,.418,dot(c,vec3(.24,.63,.13)));
      float cap=smoothstep(.08-feather,.22+feather,n.y+.4*nl*lit);
      vec3 rubber=artStyle==7.?vec3(.12,.16,.176):vec3(.083,.069,.109);
      rubber+=vec3(.094,.088,.112)*cap+vec3(.166,.152,.131)*tread;
      rubber*=(1.-.47*night)*(1.-.118*wet-.392*artAO*ground);
      return mix(rgb,rubber,artMix);
    }
    float lip=rim*rim*(.35+.65*sky);
    float shine=lip*.106;
    float matte=1.-.087*wet-.26*artAO*ground;
    if(artStyle==1.){
      matte*=mix(.77,1.16,smoothstep(.32-feather,.32+feather,nl*lit));
      shine=.16*smoothstep(.65-feather,.65+feather,rim)*(1.-ground);
    }else if(artStyle==2.){
      shine*=1.24;
      result+=highTint*sun*lip*.155*smoothstep(.16,.87,dot(-eye,sunDir));
    }else if(artStyle==3.){
      matte*=.67-.28*ground;
      shine=.06*smoothstep(.17,.47,n.y);
    }else if(artStyle==4.){
      matte*=1.34-.52*lip*artInk;
      shine=.089*(1.-rim)*(1.-ground);
    }else if(artStyle==5.){
      shine*=.42+.73*wet;
      float highlight=coachLobe(dot(reflected,sunDir),.861-.38*wet);
      result+=highTint*(.023+.086*wet)*sun*highlight*facing*(1.-ground);
    }else shine*=.68;
    result=result*matte+skyTint*shine*openLight*(1.2-.43*rough);
    return mix(rgb,max(result,vec3(0.)),artMix);
  }
  // Dark seals and pearl roofs should not inherit the behaviour of the
  // neutral mid-value alloy used on bezels, hinges and wheel spokes.
  float hi=max(c.r,max(c.g,c.b)),lo=min(c.r,min(c.g,c.b));
  float alloy=(1.-smoothstep(.084,.193,hi-lo))*smoothstep(.26,.535,hi)*(1.-smoothstep(.83,.945,hi));
  if(artStyle==6.)return mix(rgb,coachPearl(rgb,c,reflected,n.y,rim,nl,lit,visible,alloy,feather),artMix);
  if(artStyle==7.)return mix(rgb,coachInk(rgb,c,reflected,n.y,rim,nl,lit,visible,alloy,feather),artMix);
  float skyReturn=air*openLight*(.58+.42*artSurface);
  float alignment=clamp(dot(reflected,sunDir),0.,1.);
  vec3 glint=vec3(0.);
  if(artStyle==0.){
    // The stamped shoulder separates a bright upper panel and a darker
    // lower panel. A short, deliberate ribbon catches the rolled edge.
    float turned=smoothstep(-.17,.19,n.y);
    float shoulder=coachStrip(reflected.y,.184,.037,feather+.026);
    float recess=coachStrip(reflected.y,.048,.021,feather+.055);
    float panel=coachStrip(reflected.y,.49,.133,feather+.093);
    float cut=.145*recess+.131*(1.-turned);
    result*=1.-cut*(.34+.66*visible);
    vec3 silver=mix(vec3(.956,.794,.586),vec3(.704,.875,1.),turned);
    glint=silver*(.195*shoulder+.113*panel+.18*rim*rim)*skyReturn*(.87+.56*alloy+.19*wet);
    glint+=highTint*sun*facing*coachLobe(alignment,.364+feather)*(.207+.207*alloy);
  }else if(artStyle==1.){
    // Paint just two diffuse planes from the actual light and shadow.
    // Preserve local lighting after dusk. Only one sky cut crosses the skin.
    float transition=feather+.053*artShade;
    float day=smoothstep(.291-transition,.291+transition,nl*lit);
    vec3 dark=ambientTint*vec3(.748,.711,.972);
    vec3 paint=c*mix(dark,highTint,day)+vec3(.026,.038,.083)*(1.-day*.79);
    result=mix(rgb,paint,.895*(1.-night)*(.35+.65*visible));
    float stroke=smoothstep(.796-feather,.862+feather,rim)*artInk;
    result=mix(result,result*vec3(.34,.298,.561),stroke);
    float cut=coachStrip(reflected.y,.26,.066,feather);
    glint=vec3(.794,.921,1.)*max(cut*skyReturn,.88*smoothstep(.968,.983,alignment)*sun*facing)
      *(.417+.129*alloy);
  }else if(artStyle==2.){
    // A sun glint moves over the bonnet under the same projected cloud
    // shadow as the road. The blue half of the sky remains on the dark side.
    float grazing=smoothstep(.18,.9,dot(-eye,sunDir))*rim*rim;
    float halo=coachLobe(alignment,.632),core=coachLobe(alignment,.279+feather);
    // The lit skirt of the cloud is broader than the solar disc. Keep
    // this bank beneath the sun as it moves, not across every highlight.
    float bank=coachStrip(reflected.y,sunDir.y-.159,.093,.176+feather);
    float skirt=smoothstep(.638,.893,alignment)*bank;
    float gap=coachStrip(reflected.y,.407,.15,.141+feather);
    vec3 amber=mix(vec3(1.,.868,.69),vec3(1.,.624,.318),dusk);
    result*=.899+.101*facing*lit;
    glint=amber*sun*(.295*grazing+facing*(.112*halo+.219*skirt+.372*core))*(.81+.28*artGlow);
    glint+=skyTint*(.081+.227*rim*rim+.151*gap)*skyReturn*(.826+.285*wet);
  }else if(artStyle==3.){
    // The division follows the slope of the panel, not a moving mirror
    // image. Reserve a narrow gold accent for existing bright hardware.
    float slope=n.y+.29*nl*lit;
    float plane=smoothstep(.117-feather,.117+feather,slope);
    float contour=coachStrip(slope,.107,.009,feather);
    float press=artInk*max(.36*contour,.71*smoothstep(.63,.945,rim));
    vec3 mineral=c*mix(ambientTint*vec3(.624,.8,.862),highTint*vec3(.963,.967,.825),plane);
    result=mix(rgb,mineral,.761*(1.-.83*night)*(.256+.744*visible));
    result=mix(result,vec3(.022,.086,.09)*(.56+.44*visible),press);
    glint=vec3(.946,.688,.319)*alloy*openLight*(.22*plane+.19*contour);
  }else if(artStyle==4.){
    // Dilute the sky wash towards paper on the light side and pool the
    // pigment at its boundary. The local brush is applied in panelFinish.
    float edge=reflected.y+.057;
    float wash=smoothstep(-.169,.55,edge);
    float body=coachStrip(edge,.09,.027,.18+feather);
    vec3 paper=vec3(1.,.949,.823)*(.47+.53*visible);
    float reserve=coachStrip(reflected.y,.515,.021,.095+feather);
    result=mix(rgb,skyTint,.32*wash*skyReturn);
    result=mix(result,paper,(.116+.39*reserve*air)*openLight);
    result*=1.-(.224*body+.256*rim*rim)*(.53+.47*artInk);
  }else{
    // A broad tinted base below a tighter, untinted dielectric film. Work
    // in squared radiance like the rest of this pass. The film attenuates
    // both the inbound light and the outbound response of the lower coat.
    vec3 halfRay=eye+sunDir;
    halfRay*=inversesqrt(max(.00001,dot(halfRay,halfRay)));
    float nh=clamp(dot(n,halfRay),0.,1.);
    float vh=clamp(dot(eye,halfRay),0.,1.);
    float widening=.065*(1.-artQuality)+.194*(1.-detail);
    float coat=clamp(.72*rough-.052*wet+widening,.161,.571);
    float flake=clamp(rough*1.29+.058-.117*alloy+widening,.279,.82);
    float fv=coachFresnel(nv,.042);
    float transmission=(1.-fv)*(1.-coachFresnel(nl,.042));
    vec3 f0=mix(vec3(.032)+.116*c*c,c*c*.88,alloy);
    vec3 baseF=mix(f0,vec3(1.),coachFresnel(vh,0.));
    vec3 beam=vec3(0.);
    if(sun*nl>.001){
      float peak=coachSolar(nh,nv,nl,coat)*coachFresnel(vh,.042);
      vec3 baseSpec=baseF*coachSolar(nh,nv,nl,flake);
      beam=highTint*highTint*sun*min(vec3(1.7),peak+transmission*baseSpec);
    }
    vec3 env=mix(ambientTint*vec3(.37,.339,.304),skyTint,sky);
    // One probe replaces the generic body probe, shared between lobes.
    // The narrow layer uses the current screen reflection at high quality.
    if(artMirror>.001&&mirrorPass<.5&&detail>.01&&artQuality>.01&&envMix>.001){
      vec3 image=siteRadiance(p,reflected,.71+4.2*coat*coat+1.291*(1.-artMirror));
      env=mix(env,image,envMix*detail*(.52+.37*artMirror));
    }
    vec3 reflectedBase=f0*(1.-.68*flake)*transmission;
    vec3 returnLight=env*env*(fv+reflectedBase)*visible*(.716+.24*artMirror);
    vec3 under=rgb*rgb*(1.-f0*.627)*(1.-fv)*(1.-.078*wet);
    result=sqrt(max(vec3(0.),under+returnLight+beam));
  }
  result+=glint*max(vec3(.06),1.-.69*result);
  return mix(rgb,max(result,vec3(0.)),artMix);
}
