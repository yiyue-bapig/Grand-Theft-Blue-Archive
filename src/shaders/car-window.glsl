// Shared across all pane types. Faults are (horizontal, vertical,
// intensity, seed) in each window's local UVs, anchored to the contact.
uniform vec4 coachState;
uniform vec4 paneFaults[4];
uniform vec3 paneSpan;
// This transparent pass shares the studio values, but does not include
// light.glsl. Keep its only texture unit bound to the existing city probes.
uniform float artStyle,artMix,artSurface,artMirror,artQuality,artInk,artGlow,artAO,artAir;
uniform float cloudCover,mist,blackout,cover;
float paneFresnel(float edge){
  float r=clamp(edge,0.,1.);
  return .043+.957*r*r*r*r*r;
}
float paneReflectance(float setting){
  return smoothstep(0.,.53,setting);
}
vec3 paneSample(vec2 uv,float site,float lod,float phase){
  vec3 colour=vec3(0.);
  if(phase<=.998)colour=textureLod(panoramas,vec3(uv,site),lod).rgb;
  if(phase>=.002){
    vec3 lamps=textureLod(panoramas,vec3(uv,site+8.),lod).rgb;
    if(blackout>.5)lamps=min(lamps,vec3(.136,.161,.212));
    colour=mix(colour,lamps,phase>.998?1.:phase);
  }
  return colour;
}
// Through each avenue the centre probe bridges the regional captures.
// Only finishes that depict a city reflection need to read these images.
// Keep the neutral window at strength zero, including its original probes.
vec3 paneSkyline(vec3 r,float dist){
  vec3 base=mix(horizon,zenith,.35);
  vec3 sky=mix(horizon,zenith,sqrt(max(r.y,0.)));
  bool drawn=artStyle==1.||artStyle==3.||artStyle==4.||artStyle>=6.;
  float reflection=drawn?0.:paneReflectance(artMirror)*envMix;
  if(envMix<.001||artMirror<.001||artQuality<.001)return mix(base,sky,artMix);
  if(artMix>.999&&reflection<.001)return sky;
  vec2 uv=vec2(atan(r.x,r.z+.000001)*.15915494+.5,acos(clamp(r.y,-.99999,.99999))*.31830989);
  vec3 previous=base;
  if(artMix<.999){
    float layer=world.z>70.?6.:world.z>-56.?4.:2.;
    vec3 west=textureLod(panoramas,vec3(uv,layer),2.1).rgb;
    vec3 east=textureLod(panoramas,vec3(uv,3.),2.1).rgb;
    vec3 scene=mix(west,east,smoothstep(-85.,119.,world.x));
    vec3 dark=textureLod(panoramas,vec3(uv,11.),1.8).rgb;
    if(blackout>.5)dark=min(dark,vec3(.136,.161,.212));
    previous=mix(base,mix(scene*vec3(.96,1.,1.07),dark,night+.22*dusk),.78*envMix);
    if(artMix<.0001)return previous;
  }
  if(reflection<.001)return mix(previous,sky,artMix);
  float farView=smoothstep(9.,53.,dist);
  float phase=clamp(night+.216*dusk,0.,1.);
  float lod=clamp(2.91-1.42*artMirror-.659*artQuality+1.23*farView
    +.86*rain+.44*mist+(artStyle==0.?1.15:artStyle==2.?.45:-.329),.48,4.98);
  vec3 skyline=paneSample(uv,0.,lod,phase);
  if(farView<1.&&mirrorPass<.5){
    float x=abs(world.x),z=world.z;
    float local=smoothstep(32.,104.,x);
    float site=world.x<0.?(z>58.?6.:z< -56.?2.:4.):(z< -56.?5.:3.);
    local*=smoothstep(0.,19.,abs(z+56.));
    if(world.x<0.)local*=smoothstep(0.,24.,abs(z-58.));
    if(x<32.&&z< -63.){
      site=1.;
      local=(1.-smoothstep(14.,32.,x))*smoothstep(63.,96.,-z);
    }
    local*=artQuality*(2.-artQuality)*(1.-farView);
    if(local>.005)skyline=mix(skyline,paneSample(uv,site,lod,phase),local);
  }
  skyline*=vec3(.954,1.,1.052)+dusk*vec3(.167,-.031,-.171);
  float veil=clamp(.19*rain+.39*cloudCover*cloudCover+.56*mist+.41*farView*artAir,0.,.94);
  return mix(previous,mix(sky,skyline,reflection*(1.-veil)*(.694+.264*artMirror)),artMix);
}
float paneStroke(float p,float halfWidth,float soft){
  return 1.-smoothstep(halfWidth,halfWidth+soft,abs(p));
}
// Match the convex upper edge of the windscreen. Sun and reflected
// direction affect the sheen independently of the laminated glass tint.
float panePearl(vec2 uv,vec3 ray,float blur){
  float slope=uv.y-.661-.115*uv.x*uv.x+.223*ray.y;
  float bank=paneStroke(slope,.079,.148+blur);
  float crest=paneStroke(slope+.094,.013,blur+.031);
  float spot=paneStroke(uv.x+.55*uv.y-.251*ray.x+.236*ray.z+.23,.123,blur+.061);
  return min(1.,.287*bank+.302*crest+(.247+.31*bank)*spot);
}
void windowFinish(inout vec3 color,inout float strength,vec3 r,float edge,float interior,float sun,float dist){
  if(artMix<.0001)return;
  float frost=paneFresnel(edge);
  float light=(1.-.878*night)*(1.-.67*cloudCover*cloudCover-.25*mist);
  float gleam=artMirror*light;
  float blur=.014+.028*(1.-artQuality)+.084*smoothstep(12.,62.,dist);
  float taper=1.-smoothstep(24.,99.,dist);
  float density=.118+.085*tex.y+.488*frost+.131*sun;
  vec3 tint=color;
  if(artStyle==6.){
    float pearl=panePearl(tex,r,blur);
    float turn=tex.y+.196*r.y-.096*tex.x*tex.x;
    float bank=smoothstep(.22,.426,turn),tip=smoothstep(.557,.881,turn);
    tint=mix(vec3(.163,.126,.236),vec3(.379,.349,.511),bank);
    tint=mix(tint,vec3(.761,.724,.796),tip);
    tint*=.356+.644*light;
    vec3 gold=mix(vec3(1.,.934,.813),vec3(1.,.779,.611),dusk);
    float arc=paneStroke(dot(sunDir,r)-1.,.009,.093+blur);
    float sky=(.12+.88*artMirror)*(.287+.713*light);
    float sheen=clamp(pearl*sky+(.266*arc+.427*sun)*gleam,0.,1.);
    tint=mix(tint,gold,sheen);
    tint*=1.-.472*smoothstep(.77,.986,edge)*artInk;
    density=.268+.268*edge+.321*sheen+.118*tip;
  }else if(artStyle==7.){
    // A single sky opening in a clear blue-grey window. Leave the cabin,
    // rims, wiper path and any actual cracks visible through this pane.
    float curve=tex.y-.152*tex.x+.061*tex.x*tex.x+.17*r.y+.067*r.x;
    float sky=smoothstep(.326-blur,.436+blur,curve);
    float reserve=paneStroke(curve-.592,.037,.023+blur)*artMirror;
    tint=mix(vec3(.205,.317,.356),vec3(.63,.77,.789),sky);
    tint=mix(tint,vec3(1.,.985,.937),.884*reserve);
    tint*=(.389+.611*light)*(1.-.28*artInk*frost);
    density=.222+.186*edge+.198*reserve;
  }else if(artStyle==0.){
    // One reflected bank of sky and its thin bright upper edge follow
    // the curved normal across the entire screen.
    float bank=paneStroke(r.y-.21,.091,.118);
    float lip=paneStroke(r.y-.326,.009,blur);
    tint=mix(tint,horizon,bank*.367*artMirror);
    tint+=vec3(.231,.284,.315)*lip*gleam;
    tint*=mix(vec3(.826,.915,.962),vec3(1.),edge);
    density+=.089*bank+.123*lip;
  }else if(artStyle==1.){
    // A diagonal cutout in the pane's own frame, displaced by the reflected
    // direction. The narrow companion stroke stays parallel while turning.
    float x=tex.x+.491*(tex.y-.5)-.51*r.x+.179*r.z;
    float wide=paneStroke(x+.17,.116,blur);
    float thin=paneStroke(x-.059,.017,blur);
    float slash=max(wide,.69*thin);
    float ink=smoothstep(.63,.78,edge)*artInk;
    vec3 ground=vec3(.153,.241,.424),blue=vec3(.294,.681,.967);
    tint=mix(ground,blue,smoothstep(.046-blur,.046+blur,r.y))*(.27+.73*light);
    tint=mix(tint,vec3(.941,.981,1.),gleam*slash*.938);
    tint*=1.-.446*ink;
    density=.241+.184*edge+.228*ink+.251*slash*artMirror;
  }else if(artStyle==2.){
    // Limit the rolling flash to the reflected sun rather than drawing
    // a permanent coloured stripe on the entire windscreen.
    float angular=clamp(dot(r,sunDir),0.,1.);
    float halo=pow(angular,39.)*gleam;
    float hot=sun*sun*artMirror;
    vec3 amber=mix(vec3(1.,.878,.659),vec3(1.,.684,.453),dusk);
    vec3 flare=amber*(.471*halo+.336*hot)*(.747+.318*artGlow);
    tint+=flare*max(vec3(.042),1.-.8*tint);
    tint=mix(tint,zenith,.197*smoothstep(.081,.699,r.y));
    density+=.213*halo+.105*hot;
  }else if(artStyle==3.){
    // Keep a horizontal reserve of silk between two dark, ruled hems.
    float y=tex.y-.568+.102*r.y;
    float white=paneStroke(y,.076,.033+blur);
    float lintel=paneStroke(y+.105,.009,blur);
    float fibre=smoothstep(.38,.65,tex.y);
    tint=mix(vec3(.056,.182,.215),vec3(.229,.463,.419),fibre);
    tint=mix(tint,vec3(.953,.898,.686),white*(.36+.58*artMirror));
    tint*=(.33+.67*light)*(1.-.548*artInk*lintel);
    density=.325+.114*edge+.215*white+.075*lintel;
  }else if(artStyle==4.){
    // A broad wet edge and a dry paper highlight. Use continuous pane
    // coordinates so the reflection never crawls over the opening door.
    float y=tex.y-.354+.079*r.y-.041*tex.x;
    float reserve=paneStroke(y-.287,.037,.135+blur);
    float pool=paneStroke(y,.014,.086+blur);
    vec3 paper=vec3(.985,.93,.801)*(.246+.754*light);
    tint=mix(tint,paper,.176+.561*reserve*(.42+.58*artMirror));
    tint*=1.-.249*pool;
    density+=.046*pool+.133*reserve-.046*frost;
  }else{
    // Laminated glass gains reflectance towards grazing incidence. Its
    // second, fainter solar image approaches the first head-on.
    float second=pow(clamp(dot(r,sunDir)+.017*(r.y-sunDir.y)*edge,0.,1.),462.);
    tint+=vec3(.696,.839,.963)*.213*second*gleam;
    tint*=mix(vec3(.881,.981,.963),vec3(1.),frost);
    density=.106+.055*tex.y+.759*frost+.137*sun;
  }
  float quarters=mode==9?1.:0.;
  density=mix(density,.514+.305*edge+.059*tex.y,quarters);
  density*=.694+.306*paneReflectance(artMirror);
  float inside=mix(.19,.30,quarters);
  density*=mix(1.,inside,interior);
  // Leave headroom for water, heater traces and existing crack shading.
  density=min(density,mix(.876,.107+.123*quarters,interior));
  // The transparent pass has no city shoulder. Compress one luminance
  // peak for all channels so a sunset flash keeps its amber edge.
  float peak=max(tint.r,max(tint.g,tint.b));
  if(peak>.846){
    float surplus=peak-.846;
    tint*=(.846+.154*surplus/(.154+surplus))/peak;
  }
  color=mix(color,max(tint,vec3(0.)),artMix*(artStyle>=6.?1.:taper));
  strength=mix(strength,density,artMix);
}
void brokenPane(inout vec3 color,inout float strength,float interior,vec2 pixelSpan){
  bool front=mode==1,side=mode==9;
  int pane=front?0:mode==10?1:carLocal.x>0.?2:3;
  vec4 fault=paneFaults[pane];
  // The bus and SUV use several independent panes on each flank.
  if(side&&paneSpan.z>0.&&abs(carLocal.z-(pane==2?paneSpan.x:paneSpan.y))>paneSpan.z)fault.z=0.;
  float damage=coachState.x,burn=coachState.y,wreck=coachState.z;
  float thermal=smoothstep(front?.066:.27,front?.866:.998,burn);
  float power=max(fault.z,max(thermal,.617*smoothstep(.434,.953,damage)));
  if(power<.014&&wreck<.5)return;
  float dist=length(cameraPosition-world);
  float detail=1.-smoothstep(14.,39.,dist);
  // Use metres rather than a square UV. The windscreen slopes back
  // more on the saloon than it does on the two-seater.
  vec2 dims=side?vec2(.298,.579):front?vec2(extent.x-.128,.538*sqrt(1.+paneSlope*paneSlope)):
    vec2(extent.x-.136,.782);
  vec2 offset=(tex-fault.xy)*dims;
  float r=max(.00021,length(offset));
  float angle=atan(offset.y,offset.x+.000013);
  float aa=clamp(.57*length(pixelSpan*dims),.00031,.017);
  float seed=fault.w;
  float spokes=angle*1.59154943+seed;
  float segment=floor(spokes+.5);
  float raySeed=scatter(vec2(segment,seed));
  float bend=.036*sin(r*76.+segment)+.053*sin(r*21.6+seed);
  float spoke=(fract(spokes+.5)-.5+bend)*r*.628319;
  float span=(.065+.554*power)*(.587+.772*raySeed);
  float extentMask=(1.-smoothstep(span*.624,span,r))*detail;
  float radius=r*(1.+.071*sin(angle*7.+seed)+.034*cos(angle*11.));
  float hoop=abs(fract(2.21*log(1.+radius*15.)+raySeed*.285)-.5)*(.031+.39*r);
  float width=.00065+.00083*power;
  float ray=1.-smoothstep(width,width+aa,abs(spoke));
  float thread=(1.-smoothstep(.00052,.00085+aa,hoop))*(.24+.63*raySeed);
  float network=max(ray,thread*(1.-smoothstep(.092,.392,r)))*extentMask;
  float shade=(1.-smoothstep(width,width+aa,abs(spoke-.0028-aa)))*extentMask;
  float core=(1.-smoothstep(.004,.019+.018*power,r))*(.342+.658*raySeed)*detail;
  // The laminated front pane holds until late in a fire. Tempered rear
  // glass can fall away earlier, leaving pointed shards around the gasket.
  float cut=front?max(.165*smoothstep(1.,1.1,fault.z),smoothstep(.742,.997,burn)):
    max(smoothstep(.781,.987,power),smoothstep(.491,.927,burn));
  float margin=min((1.-abs(tex.x))*dims.x,min(tex.y,1.-tex.y)*dims.y);
  float along=(1.-abs(tex.x))*dims.x<min(tex.y,1.-tex.y)*dims.y?tex.y*dims.y:tex.x*dims.x;
  float teeth=along*17.5+seed;
  float tooth=1.-2.*abs(fract(teeth)-.5);
  float jag=.017+(.016+.063*scatter(vec2(floor(teeth),seed)))*tooth;
  float brokenEdge=.024*sin(angle*17.+seed)+.032*(raySeed-.5)+.009*cos(angle*43.);
  float gap=min(margin-jag,max(wreck,cut)*1.961-r+brokenEdge);
  if(cut>.002||wreck>.5){
    if(gap>.0)discard;
    float sharp=(1.-smoothstep(.0004,.0048+aa,-gap))*detail;
    color=mix(color,vec3(.659,.752,.791),sharp*.794);
    strength=max(strength,.58+.31*sharp);
  }
  // Preserve the driver's sight line. A pale broken edge and a darker
  // return read against both a bright sky and the shaded arcade.
  float spread=(.215+.785*power)*(1.-.539*interior);
  float fine=1.-smoothstep(.004,.017,aa);
  float frost=max(core,max(network,shade*.72)*(.54+.46*fine))*spread;
  vec3 tint=mix(vec3(.068,.103,.13),vec3(.859,.942,.979),max(core,network));
  tint*=1.-night*.312;
  color=mix(color,tint,min(1.,frost*1.91));
  strength=max(strength,min(.914,frost*.89));
  if(burn>.001){
    float soot=burn*(.31+.52*(1.-smoothstep(.0,.186,margin)));
    color=mix(color,vec3(.093,.099,.113),soot);
    strength=max(strength,soot*.686);
  }
}
