varying vec3 vWorld;
uniform vec4 lakeScreen;
uniform vec4 lakeBounds;
varying vec4 vLakeAxes;
flat varying float vLakeLevel;
uniform mat4 mirrorMatrix;
uniform sampler2D reflection;
uniform sampler2D shores;
#ifndef COMPACT_BUILD
uniform sampler2D reliefMap;
#endif
uniform float reflectOn;
uniform vec4 rings[12];
uniform vec3 stormWind;

// A Hermite remap removes the grid corners in the bilinear wind map.
// Pick the mip from the original footprint, not the remapped position.
float lakeNoise(vec2 x,float visible){
  vec2 dx=dFdx(x)/256.,dy=dFdy(x)/256.;
  float sampleValue=.5;
  if(visible>0.){
    vec2 u=fract(x);
    vec2 uv=floor(x)+u*u*(3.-2.*u)+.5;
    sampleValue=textureGrad(windNoise,uv/256.,dx,dy).r;
  }
  return sampleValue;
}

// Adapt a thin contour to the projected width of the water in a pixel.
float lakeLine(float s,float width,float pixel){
  float w=width+pixel;
  return (1.-smoothstep(w*.22,w,abs(s)))*width/w;
}
// An expanding train of capillary waves from each raindrop. Opposing
// slopes on the two sides of the crest distort the reflected image as the
// ring opens. Average the very narrow troughs out beyond their footprint.
float rainRings(vec2 q,float t,float pixel,inout vec2 slope){
  vec2 grid=q*1.435,cell=floor(grid);
  float seed=hash21(cell);
  vec2 centre=.21+.58*vec2(hash21(cell+vec2(4.,5.)),hash21(cell-vec2(7.,2.)));
  float f=fract(t*(.78+.7*seed)+seed*43.);
  vec2 delta=fract(grid)-centre;
  float d=length(delta);
  float arc=d-.213*f;
  float band=lakeLine(arc,.023,pixel*.637);
  float trough=lakeLine(arc+.029,.023,pixel*.637);
  float trail=lakeLine(arc+.062,.019,pixel*.722);
  float mask=smoothstep(.17,.41,seed)*smoothstep(0.,.11,f)*(1.-f);
  mask*=rain*(1.-smoothstep(.024,.122,pixel));
  slope+=delta/max(.043,d)*(.071*band-.052*trough+.032*trail)*mask;
  return (.998*band+.36*trail)*mask;
}

// A moving crest, a lower trough and a faint trailing arc from each
// paddle stroke, footfall or landing. Displacement also bends the reflection.
float wakes(vec2 q,float t,float pixel,float distortion,inout vec2 slope){
  float froth=0.;
  if(distance(subject.xz,q)<18.){
    for(int i=0;i<12;i++){
      float age=t-rings[i].z;
      if(age<0.||age>1.51||rings[i].w<.001)continue;
      vec2 diff=q-rings[i].xy;
      float d2=dot(diff,diff);
      if(d2>6.76)continue;
      float dist=sqrt(d2);
      float s=dist-.046-age*1.46+distortion*(.014+.027*age);
      float u=lakeLine(s,.047+.033*age,pixel);
      float v=lakeLine(s+.074+.033*age,.051+.034*age,pixel);
      float back=lakeLine(s+.186+.068*age,.038+.031*age,pixel);
      float power=rings[i].w*smoothstep(0.,.062,age)*(1.-smoothstep(.04,1.50,age));
      slope+=diff/max(.08,dist)*(.153*u-.101*v+.053*back)*power;
      froth+=(.49*u+.12*back)*power;
    }
  }
  return min(.70,froth);
}

// Fresnel power for unpolarised light at the air/water interface.
// Passing cosines on the two sides also makes this reciprocal from below.
float lakeDielectric(float air,float water){
  float rs=(air-1.333*water)/max(.0001,air+1.333*water);
  float rp=(1.333*air-water)/max(.0001,1.333*air+water);
  return .5*(rs*rs+rp*rp);
}

// Looking up from a dive, the sky is compressed into Snell's window.
// Outside it, the surface reflects the dim colour of the water below.
// The final grade already attenuates the path back to the diver.
vec3 lakeBelow(vec3 eye,vec3 n,float exposed,float light,float cloud,
               float shallow,float froth,float grain){
  float water=clamp(-dot(n,eye),0.,1.);
  float k=1.-1.333*1.333*(1.-water*water);
  float blur=clamp(.76*fwidth(k),.009,.19);
  float air=sqrt(max(0.,k));
  vec3 ray=-1.333*eye+(air-1.333*water)*n;
  ray=normalize(vec3(ray.x,max(ray.y,.001),ray.z));
  float open=smoothstep(-blur,blur,k)*(1.-lakeDielectric(air,water));
  vec3 sky=cloudSkyVisible(ray,false,open>.0);
  vec3 shelter=mix(ambientTint,highTint,.52*light*cloud);
  vec3 depth=mix(vec3(.044,.224,.305),vec3(.16,.43,.435),shallow);
  depth+=vec3(.026,.069,.072)*grain;
  depth+=artWeight(1.)*vec3(.041,.044,.16)+artWeight(3.)*vec3(.022,.057,-.043);
  depth+=artWeight(4.)*vec3(.122,.133,.105);
  float rim=lakeLine(k,.079,blur);
  if(artStyle==1.){
    open=mix(open,smoothstep(.36,.48,open),artMix);
    depth=mix(depth,mix(vec3(.056,.164,.387),vec3(.119,.426,.672),smoothstep(.36,.47,shallow+.21*grain)),artMix);
  }else if(artStyle==3.){
    depth=mix(depth,mix(vec3(.045,.195,.238),vec3(.211,.446,.345),shallow),artMix);
    rim+=artMix*.38*lakeLine(k+.13,.04,blur);
  }else if(artStyle==4.){
    depth*=1.-artMix*.19*lakeLine(grain-.11,.21,blur);
  }else if(artStyle==6.){
    float shelf=smoothstep(.27-blur,.27+blur,shallow+.28*grain);
    depth=mix(depth,mix(vec3(.182,.166,.283),vec3(.397,.621,.662),shelf),artMix);
    open=mix(open,smoothstep(.094,.56,open),artMix);
    rim+=artMix*artInk*.49*lakeLine(k-.134,.081,blur);
  }
  vec3 col=mix(depth*shelter,sky*vec3(.85,.963,1.),open*(.23+.77*exposed));
  float shaft=pow(clamp(dot(ray,sunDir),0.,1.),24.)*cloud*light*open*artAir;
  col+=vec3(.095,.142,.137)*shaft*exposed*(1.-.82*night);
  col+=vec3(.118,.237,.228)*shelter*rim*(.31+.69*exposed);
  col=mix(col,vec3(.784,.939,.946)*shelter,min(.55,froth));
  if(artStyle==7.&&artMix>0.){
    // A clear oval in an otherwise ink-dark ceiling. Wavelets split
    // the lip of the oval into ribbons of wash and untouched paper.
    vec3 paper=mix(vec3(.968,.942,.875),vec3(.419,.465,.521),night);
    float swell=smoothstep(-.22,.19,grain+.37*shallow);
    float arc=lakeLine(k+.139-.07*grain,.036+.025*swell,blur);
    float reach=dot(sky,vec3(.22,.69,.09))*open*(.41+.59*exposed);
    vec3 strokes=mix(vec3(.086,.101,.118),paper,clamp(.024+.138*swell+.77*reach+.15*shaft,0.,1.));
    strokes=mix(strokes,paper,min(.82,.75*rim+.72*froth));
    col=mix(col,strokes*(1.-artInk*.75*arc),artMix);
  }
  return mix(mix(horizon,depth*shelter,.38),col,artMix);
}

// Project into this frame's reflected view. The clamp and the maximum
// three extra texel rows stay inside the scissor set by Studio.mirror().
vec3 lakeMirror(vec3 eye,vec3 r,float dist,float contact,float gust,float exposed){
  vec2 uv=vec2(.5),offset=vec2(0.);
  float useMirror=0.;
  if(artMirror>.0&&reflectOn>.0){
    vec2 anchor=gl_FragCoord.xy*lakeScreen.xy+lakeScreen.zw;
    vec2 plane=anchor*2.-1.;
    vec4 shift=mirrorMatrix*vec4(r-vec3(-eye.x,eye.y,-eye.z),0.);
    vec2 delta=(shift.xy-plane*shift.w)*min(1.73,dist*gl_FragCoord.w);
    offset=delta*vec2(.034,.064)*(1.-.58*contact);
    offset*=1.+artMix*(artSurface-.5)*.37+.21*artWeight(2.)+.19*artWeight(5.);
    // Painted reflections bend into broad ranks instead of breaking in
    // both axes. Keep the waterline rooted to the unperturbed plane.
    offset*=vec2(1.)-vec2(.65,.12)*(artWeight(1.)+artWeight(3.)+artWeight(4.));
    // Long swells leave the bridge reflection legible. In brush mode
    // the short pulses of reflected ink spread across the main stroke.
    offset*=vec2(1.)+vec2(-.14,-.23)*artWeight(6.)+vec2(.26,-.78)*artWeight(7.);
    // Keep the horizon and hull contact anchored while retaining local
    // ripples. Never fetch unpainted texels outside this frame's crop.
    float ripple=mix(.24,.88,smoothstep(.035,.48,eye.y))*(1.-.45*contact);
    uv=anchor+clamp(offset*ripple,vec2(-.015,-.021),vec2(.015,.021));
    vec2 border=min(uv-lakeBounds.xy,lakeBounds.zw-uv);
    vec2 guard=3.5/vec2(textureSize(reflection,0));
    useMirror=reflectOn*smoothstep(0.,.012,min(border.x-guard.x,border.y-guard.y));
  }
  // Use the virtual camera's cloud origin even when the reflection pass
  // is off or the perturbed ray falls outside the mirror target.
  vec3 origin=vec3(cameraPosition.x,2.*vLakeLevel-cameraPosition.y,cameraPosition.z);
  vec3 ray=normalize(vec3(r.x,max(r.y,.001),r.z));
  vec3 sky=vec3(0.);
  float ink=artWeight(1.)+artWeight(3.)+artWeight(6.)+artWeight(7.);
  float washSky=(reflectOn<=0.||artMirror<=0.)?smoothstep(.72,1.,ink+artWeight(4.)):0.;
  if(washSky<1.)sky=cloudSkyRay(ray,false,useMirror<1.,origin);
  if(washSky>0.){
    // No mirror pass on the lowest quality. A broad sky wash avoids
    // resolving fine clouds just to reduce them to one painted tone.
    vec3 tint=mix(skyGradient(.31+.59*ray.y),horizon,.32*cloudCover);
    sky=mix(sky,tint,washSky);
  }
  sky*=mix(vec3(.52,.66,.73),vec3(1.),exposed);
  vec3 reflected=sky;
  if(useMirror>0.){
#ifdef COMPACT_BUILD
    if(artQuality<.75||ink>=1.){
#else
    if(ink>=1.){
#endif
      reflected=textureLod(reflection,uv,0.).rgb;
    }else{
      float wash=artWeight(4.);
      float radius=.56+gust*.42+rain*.82;
      radius*=1.+artMix*(.5-artMirror)*.37-.37*artWeight(0.);
      vec2 texel=1./vec2(textureSize(reflection,0));
      // Pull the two outer taps along the paper stroke. The central sample
      // still defines the structure and the pair only bleeds across its edge.
      vec2 spread=vec2(offset.x*.074,min(3.,radius)*texel.y);
      spread=mix(spread,vec2((2.35+1.5*gust+2.*rain)*texel.x,.32*texel.y),wash);
      spread*=1.-smoothstep(.72,1.,ink);
#ifdef LITE_BUILD
      // An asymmetric two-tap filter with a zero first moment. The smaller
      // mirror target already averages a larger area at each sample.
      if(artQuality<.75){
        vec3 core=textureLod(reflection,uv-spread*.26,0.).rgb;
        reflected=mix(core,textureLod(reflection,uv+spread*.74,0.).rgb,.26);
      }else
#endif
      {
        vec3 core=textureLod(reflection,uv,0.).rgb;
        vec3 soft=.5*(textureLod(reflection,uv-spread,0.).rgb+textureLod(reflection,uv+spread,0.).rgb);
        reflected=mix(core,soft,.26+.18*gust+.16*rain+.22*artWeight(4.));
      }
    }
  }
  return mix(sky,reflected,useMirror);
}

// An outer broken thread follows the swash back from the masonry. The
// broad layer accumulates against the bank rather than tracing a fixed line.
float lakeFoam(float bank,float contact,float swell,float broken,float pixel,float rough){
  float lace=lakeLine(bank-.782,.074,.42*pixel);
  float foam=(.105*contact+.28*lace)*broken;
  float trail=lakeLine(bank-.589+.054*swell,.035,.34*pixel);
  float surge=smoothstep(.19,.84,broken+.127*swell);
  float froth=.139*contact*broken+surge*(.56*lace+.197*trail);
  froth*=.78+.46*rough;
  if(artStyle==1.)froth=.78*smoothstep(.135,.26,froth)+.11*contact;
  if(artStyle==3.)froth=.32*lace+.69*trail*broken;
  if(artStyle==4.)froth=lakeLine(bank-.795,.139,.42*pixel)*(.22+.49*broken);
  return mix(foam,froth,artMix)*(1.-smoothstep(.09,.48,pixel));
}

// Keep the drawing media independent of the dielectric material. Exposure,
// shade, bank distance and the actual reflection are the common observations.
// No bed samples, microfacet highlights or fine normal map at full strength.
vec3 lakePaper(vec3 echo,vec3 incident,float shoal,float bank,float exposed,
               float fres,float key,float drift,float arc,float broken,
               float grain,float pixel,float width){
  float lit=dot(echo,vec3(.229,.67,.101))/(1.-.51*night);
  float scale=.35+1.06*artInk;
  float detail=1.-smoothstep(.054,.44,pixel);
  float strokes=detail*smoothstep(.22,.67,broken+.21*drift);
  float crease=artInk*detail;
  float shade=smoothstep(.0,.85,1.-exposed+.77*shoal);
  vec3 result=vec3(0.);
  // A broad connected reflection from the trestle, very few tone steps
  // within it, and short white ripple tops with a narrow indigo underside.
  if(artStyle==1.){
    float cut=.045+.088*artShade;
    float dark=1.-smoothstep(.406-cut,.406+cut,lit+.06*arc);
    float turquoise=smoothstep(.45-width,.45+width,shoal+.31*drift+.114*arc);
    vec3 base=mix(vec3(.127,.634,.894),vec3(.369,.861,.898),turquoise);
    base=mix(base,vec3(.078,.294,.599),dark*(.69+.21*fres));
    base*=incident*mix(vec3(.76,.82,1.03),vec3(1.),smoothstep(.38-cut,.38+cut,key));
    result=mix(base,echo,.105+.13*fres);
    float stripe=lakeLine(arc-.348,.192,pixel*2.);
    float edge=lakeLine(arc-.186,.055*scale,pixel*2.);
    result=mix(result,vec3(.057,.168,.481)*incident,edge*strokes*artInk);
    vec3 paper=mix(vec3(.57,.821,.985),vec3(.983,1.,1.),key);
    result=mix(result,paper*incident,stripe*strokes*(.71+.28*key));
  }else if(artStyle==3.){
    // The open water stays mostly bare silk. The bank's dark reflection
    // and pier shadows carry the ink down into the light ground.
    float depth=smoothstep(-.34,.64,drift+.67*shade);
    vec3 silk=mix(vec3(.893,.863,.656),vec3(.581,.752,.611),depth);
    silk=mix(silk,vec3(.195,.397,.428),night*.94);
    float stain=(1.-smoothstep(.177,.618,lit))*(.12+.79*shade);
    vec3 ink=vec3(.034,.191,.188)*incident;
    result=mix(silk*incident,ink,stain);
    result=mix(result,echo,.033+.191*shade);
    float thin=lakeLine(arc-.491,.033*scale,pixel*1.54);
    float thick=lakeLine(arc-.668,(.041+.048*broken)*scale,pixel*1.26);
    float swash=lakeLine(bank-.682,.062*scale,.37*pixel);
    float stroke=max((.6*thin+thick)*strokes,swash*detail);
    result=mix(result,ink,min(.85,stroke*artInk));
    vec3 gold=vec3(.973,.794,.392)*incident;
    float gilt=lakeLine(arc-.787,.04*scale,pixel*1.10);
    result=mix(result,gold,gilt*strokes*artInk*(.36+.64*key));
  }else{
    // The bridge's wash and the lake's wash have independent wet edges.
    // Concentrate pigment in the shadow side of each contour. The narrow
    // unpainted strip and granular interior travel with the water itself.
    float wet=.065+.086*rain+.025*artShade;
    float wash=.68*shoal+.57*drift+.211*arc;
    float level=.58*smoothstep(-.14,.14,wash)+.42*smoothstep(.35,.59,wash);
    vec3 paper=vec3(.997,.949,.826)*incident;
    result=mix(vec3(.265,.548,.627),vec3(.667,.843,.727),level)*incident;
    float shadow=lit+.086*arc+.075*grain;
    float canopy=1.-smoothstep(.3-wet,.484+wet,shadow);
    result=mix(result,vec3(.174,.331,.414)*incident,canopy*(.37+.24*shade));
    result=mix(result,echo,.161+.153*fres);
    float deposit=lakeLine(shadow-.332,wet,.41*pixel)+lakeLine(wash-.411,wet*.68,.54*pixel);
    result*=1.-min(1.,deposit)*(.093+.18*crease);
    result+=vec3(.059,.061,.046)*grain*incident*detail;
    float drag=lakeLine(arc+.112,.238+.074*rain,pixel*1.35);
    result=mix(result,paper,drag*strokes*(.32+.28*grain));
  }
  return result;
}

// The water bottom has a pearl-coloured shelf under a cool glaze. Break
// the shelf into connected planes, then turn each wave toward the actual
// source to pick out two rows of sun flecks. Both fade under a bridge.
vec3 lakePearl(vec3 echo,vec3 incident,vec3 r,float shoal,float key,float exposed,
               float fres,float roll,float crest,float crestY,float chips,float pixel){
  float fade=1.-smoothstep(.055,.49,pixel);
  float scatter=.045+.14*artShade+min(.164,.39*pixel);
  float bed=shoal+.233*roll+.088*crest;
  float slope=smoothstep(.38-scatter,.38+scatter,bed);
  float sand=smoothstep(.79-scatter,.79+scatter,bed);
  vec3 mineral=mix(vec3(.275,.497,.615),vec3(.531,.731,.718),slope);
  mineral=mix(mineral,vec3(.883,.791,.627),sand*.73);
  float turning=key*(.58+.42*exposed)+.124*crest;
  float lit=smoothstep(.425-scatter,.425+scatter,turning);
  vec3 deep=mix(vec3(.345,.268,.436),vec3(.613,.573,.666),.55*shoal+.45*exposed);
  vec3 body=mix(deep,mineral,.16+.84*lit)*incident;
  // Under the reflected silhouette the incident skylight is occluded.
  float value=dot(echo,vec3(.244,.662,.094));
  float silhouette=1.-smoothstep(.277,.622,value+.095*crestY);
  float reflectionWeight=.213+.47*fres+.19*silhouette;
  vec3 base=mix(body,echo*vec3(.959,.937,.995),reflectionWeight);
  float lip=lakeLine(crest-.371,.091+.139*chips,pixel*1.71);
  float fringe=lakeLine(crest-.129,.051,pixel*1.67)*artInk;
  float glaze=lakeLine(crestY+.551,.17,.97*pixel);
  float tip=fade*smoothstep(.33,.83,chips+.16*roll);
  vec3 cream=mix(vec3(1.,.947,.804),vec3(1.,.726,.45),dusk);
  cream=mix(cream,vec3(.699,.786,.982),night);
  base=mix(base,deep*incident,fringe*tip*.77);
  base=mix(base,cream*incident,(lip*.54+.19*glaze)*tip*(.34+.66*lit));
  float path=clamp(dot(r,sunDir),0.,1.);
  float halo=smoothstep(.786,.995,path);
  float narrow=smoothstep(.971,.9994,path);
  float reflected=smoothstep(.53,.85,lip*chips+glaze*.47);
  float sun=(.12*halo+(.71*reflected+.18*lip)*halo*fade+.39*narrow);
  return base+cream*sun*key*(.44+.72*artGlow)*(1.-.53*rain)*(1.-.713*night)*(1.-viewMode);
}

// Ink collects below the shaded face of a reflected pier. Charge a
// brush near its heel, taper to several dry hairs, and lift away leaving
// the rest of the lake bare. The paper and ink use separate coordinates.
vec3 lakeScroll(vec3 echo,float shoal,float swash,float exposed,float fres,float key,
                float drift,float arc,float broken,float tooth,float pixel){
  float fade=1.-smoothstep(.035,.46,pixel);
  vec3 paper=mix(vec3(.976,.956,.898),vec3(.487,.519,.569),night);
  paper*=1.-.083*cloudCover-.047*rain;
  vec3 ink=mix(vec3(.105,.103,.125),vec3(.041,.052,.081),night);
  float pressure=clamp(.47+.77*drift+.47*broken,0.,1.);
  float shadow=.44*(1.-exposed)+.21*(1.-key)+.28*shoal+.29*fres;
  float density=dot(echo,vec3(.224,.661,.115))/(1.-.514*night);
  float mass=.732-density+.089*arc+.093*tooth;
  float bleed=.038+.076*artShade+.066*rain+min(.12,.52*pixel);
  float fog=smoothstep(-.091-bleed,.066+bleed,mass);
  float wash=smoothstep(.197-bleed,.197+bleed,mass);
  float edge=lakeLine(mass-.213,.054,pixel*.51);
  float shade=(.074+.136*shadow)*fog+(.133+.46*shadow)*wash;
  // Ink recedes in the open channel. Keep three parallel broken fibres
  // mostly in the lee of each stroke, with a thin sliver of white above.
  float load=fade*artInk*(.22+.78*smoothstep(.31,.79,pressure));
  float inkLine=lakeLine(arc-.286,.063+.132*pressure,pixel*1.36);
  float hair=lakeLine(arc-.091,.036+.042*pressure,pixel*1.4);
  float split=lakeLine(arc-.383,.023+.036*broken,pixel*1.45);
  float toothMask=smoothstep(-.22,.218,tooth);
  float shore=lakeLine(swash-.767,.047+.055*pressure,pixel*.46);
  float white=lakeLine(arc-.542,.09+.048*pressure,pixel*1.31);
  float seam=.71*inkLine+.39*hair-.52*split*toothMask;
  float marks=load*(.28*edge+.89*shore+seam*(.31+.69*pressure));
  float dark=clamp(.017+.173*shadow+shade+marks,0.,.975);
  dark*=1.-.767*white*fade*broken;
  vec3 ground=mix(paper,ink,dark);
  // Only the reflected vermilion itself is allowed to stain the paper.
  float red=smoothstep(.053,.257,echo.r-max(echo.g,echo.b))*(.15+.54*load);
  return mix(ground,mix(vec3(.712,.175,.109),vec3(.523,.215,.151),night),red);
}

vec3 lakeBed(vec3 trans,vec2 drift,float wave,float grain){
  float water=drift.x+.55*drift.y;
  vec3 old=vec3(.057,.338,.399)+vec3(.47,.436,.261)*trans+vec3(.019,.053,.044)*water;
  vec3 pigment=old;
  if(artStyle==0.){
    pigment=vec3(.042,.303,.398)+vec3(.55,.514,.327)*trans;
    pigment+=vec3(.021,.073,.062)*water;
  }else if(artStyle==2.){
    pigment=vec3(.024,.257,.427)+vec3(.416,.619,.412)*trans;
    pigment+=vec3(.016,.095,.083)*water+vec3(.013,.039,.052)*wave;
  }else if(artStyle==5.){
    vec3 deep=vec3(.042,.213,.24)+vec3(.018,.051,.042)*water;
    vec3 sand=vec3(.601,.664,.565)+vec3(.09,.082,.065)*grain;
    pigment=sqrt(mix(deep*deep,sand*sand,trans));
  }
  return mix(old,pigment,artMix);
}

// An anisotropic path of direct solar glitter. Across the sun's azimuth
// the strip is narrow. In depth several ranks of wave faces catch light.
// Replace unresolved flecks by their mean rather than flashing at distance.
float lakeCinema(vec3 h,float glint,float sheen,float ridge,
                 float fragments,float arc,float pixel,float cloud){
  vec2 side=vec2(sunDir.z,-sunDir.x);
  float off=dot(h.xz,side);
  float across=off*off/max(.031,dot(side,side));
  float trail=exp(-153.*across-8.4*dot(h.xz,h.xz));
  float spark=lakeLine(arc-.434,.128,pixel*1.51)*(.21+.79*fragments);
  float glimmer=mix(.074+.189*ridge+.563*spark,.142,smoothstep(.065,.39,pixel));
  float path=trail*(.31+.69*cloud);
  return (.26+.16*dusk)*sheen+1.57*glint+path*glimmer*(1.21+.64*dusk);
}

void main(){
  vec3 p=vWorld,ray=cameraPosition-p;
  float dist=max(length(ray),.001);
  vec3 eye=ray/dist;
  vec2 q=p.xz;
  float t=breeze;
  float pixel=max(length(dFdx(q)),length(dFdy(q)));
  float closeWater=1.-smoothstep(.028,.144,pixel);
  float cloud=sunlightAt(p);
  float light=occlusion();
  vec4 field=probe(p,vec3(0.,1.,0.));
  float exposed=smoothstep(.32,.81,field.r);
  float studio=artWeight(0.),cel=artWeight(1.),film=artWeight(2.);
  float jade=artWeight(3.),wash=artWeight(4.),photo=artWeight(5.);
  float pearl=artWeight(6.),scroll=artWeight(7.);
  float paint=cel+jade+wash+pearl+scroll;
  float detail=artMix*(artSurface-.5);
  float soft=artMix*artShade;

  float glow=1.+artMix*(artGlow-.5)*.44;
  light=mix(light,smoothstep(.14,.86,light),cel*(1.-artShade));

  // The fine shore map locates contact. A wider level measures the shelf
  // even along very small islands. No repeating square on the open lake.
  vec2 edgeUV=(q+vec2(256.,240.))/512.;
  vec2 margin=min(edgeUV,1.-edgeUV);
  float pad=smoothstep(0.,.034,min(margin.x,margin.y));
  float bank=texture2D(shores,edgeUV).r*pad;
  float shelf=textureLod(shores,edgeUV,4.65).r*pad;
  float contact=smoothstep(.71,1.,bank);
  float shallow=smoothstep(.018,.92,.75*bank+1.17*shelf);

  // World-space wave trains. Integrated breeze keeps the crests continuous
  // when a squall starts. Its wind vector adds a downwind capillary slope.
  vec2 tide=vLakeAxes.xy,crossSea=vLakeAxes.zw;
  vec2 drift=vec2(lakeNoise(tide*.137+vec2(.026,-.043)*t,1.),
                  lakeNoise(crossSea*.206+vec2(-.084,.055)*t,1.))-.5;
  float gust=smoothstep(-.36,.37,drift.x+.69*drift.y);
  float squall=clamp(length(stormWind.xz)/24.,0.,1.);
  float rough=clamp(.49*windStrength+.32*gust+.29*rain+.24*squall,0.,1.);
  // The strength slider cross-fades displacements, never coordinates.
  // Scaling a world position by the slider would drag all wave fronts
  // past the player, especially on the outer islands.
  float a=lakeNoise(tide*vec2(.74,2.96)+drift*1.17+vec2(.13,-.97)*t,1.)-.5;
  float b=lakeNoise(crossSea*vec2(.56,2.14)+drift.yx*.89+vec2(-.27,-.76)*t,1.)-.5;
  vec2 period=vec2(tide.y*2.38,crossSea.y*4.71);
  vec2 phase=drift*3.7-vec2(1.68,2.34)*t;
  vec2 ranks=period;
  if(studio>0.)ranks*=.66;
  if(cel>0.)ranks=vec2(tide.y*1.86,tide.y*3.27+.471*crossSea.y);
  if(jade>0.)ranks=vec2(tide.y*1.07,tide.y*2.19+.083*crossSea.y);
  if(wash>0.)ranks=vec2(tide.y*1.64,tide.y*2.95+.31*crossSea.y);
  if(photo>0.)ranks*=vec2(1.16,1.29);
  if(pearl>0.)ranks=vec2(tide.y*2.84-.39*crossSea.y,crossSea.y*2.17+.92*tide.y);
  if(scroll>0.)ranks=vec2(tide.y*1.53+.17*crossSea.y,tide.y*4.27+.11*crossSea.y);
  vec2 swell=sin(ranks+phase);
  if(artMix<1.)swell=mix(sin(period+phase),swell,artMix);
  swell*=1.-smoothstep(.27,.98,pixel);
  // Long soft fronts give the brush a grain along the wind. Keep wind
  // texture for the ends of strokes and the pressure in the hairline.
  float flatness=cel*.32+jade*.73+wash*.58+studio*.35+pearl*.196+scroll*.223;
  a=mix(a,.66*drift.x+.18*swell.y,flatness);
  b=mix(b,.51*drift.y+.48*a+.11*swell.x,flatness);
  float fine=1.-smoothstep(.059,.364+artQuality*.117,pixel);
#ifdef COMPACT_BUILD
  float g=.313*sin((period.x+phase.x)*2.97+1.89*a+2.48*b)*fine;
#else
  float g=(lakeNoise((tide+drift*.31)*vec2(1.83,8.4)+vec2(.43,-1.92)*t,fine*(1.-cel-jade-pearl-scroll))-.5)*fine;
#endif
  g=g*(1.-cel-jade)+cel*.28*swell.y+jade*.24*a;
  if(pearl>0.)g=mix(g,.27*swell.y+.34*b,pearl);
  if(scroll>0.)g=mix(g,.43*sin(4.37*(ranks.y+phase.y)+2.61*a+3.07*drift.y)*fine,scroll);
#ifdef COMPACT_BUILD
  vec2 micro=vec2(g,-a)*.79;
#else
  vec2 fineUV=tide*vec2(.029,.085)+t*vec2(.0027,.0085);
  vec2 dx=dFdx(fineUV),dy=dFdy(fineUV);
#ifdef LITE_BUILD
  vec2 micro=vec2(g,-a)*.79;
  bool fineWaves=artQuality>.75;
#else
  vec2 micro=vec2(0.);
  bool fineWaves=artQuality>.0;
#endif
  if(closeWater>0.&&fineWaves&&paint+studio<1.)micro=textureGrad(reliefMap,fineUV,dx,dy).rg-.5;
#endif
  vec2 slope=vec2(-.408,.913)*(.077*a+.018*swell.x+.042*g)
            +vec2(.783,.622)*(.065*b+.012*swell.y);
  slope+=micro*vec2(.019,.026)*(1.+rain*1.64)*closeWater*(1.+detail+.38*photo);
  float wave=.57*swell.x+.37*swell.y+.49*a+.31*b;
  float broken=smoothstep(.19,.72,.43+.54*b+.41*g+.29*drift.x);
  float arc=swell.x+.46*a+.137*swell.y+.19*drift.x;
  float width=clamp(.023+.024*soft+.63*pixel,.023,.252);
  vec2 along=vec2(-.408,.913);
  if(studio>0.){
    // Keep the main bridge silhouette continuous. Two differently sized
    // trains catch light mostly in the open water below its reflection.
    vec2 low=along*(.053*a+.019*swell.x)+vec2(.783,.622)*(.019*b+.006*swell.y);
    slope=mix(slope,low*(.34+.66*exposed),studio);
  }else if(cel>0.){
    float tile=smoothstep(.15-width,.15+width,arc)-.5;
    slope=mix(slope,along*(.044*tile+.013*b),cel);
  }else if(jade>0.){
    slope=mix(slope,along*(.012*arc+.017*drift.x),jade);
  }else if(wash>0.){
    slope=mix(slope,along*(.033*arc+.045*a)+vec2(.016*b,.009*b),wash);
  }else if(pearl>0.){
    float roll=smoothstep(-.36-width,.37+width,arc)-.5;
    vec2 facets=along*(.067*roll+.027*a)+vec2(.783,.622)*(.014*swell.y+.022*b);
    slope=mix(slope,facets*(.74+.26*exposed),pearl);
  }else if(scroll>0.){
    float wavelet=lakeLine(arc-.297,.127+.12*broken,pixel*1.23);
    vec2 brush=along*(.017*swell.x+.012*drift.y)+vec2(.049,-.017)*wavelet*broken;
    slope=mix(slope,brush,scroll);
  }
  slope*=(.82+.38*gust)*(.79+.21*exposed)*(1.-.35*contact)*(.92+.361*windStrength);
  slope*=1.+.44*detail+.26*film+.17*photo;
  slope+=stormWind.xz*(.0017*artMix*exposed*(g+.56*swell.y));
  float rip=wakes(q,clockSec,.45*pixel,a+b+g,slope);
  float drops=0.;
  if(rain>.001&&dist<51.){
    vec2 dropSlope=vec2(0.);
    float visible=exposed*(1.-smoothstep(14.,51.,dist));
    drops=rainRings(q,clockSec,pixel,dropSlope)*visible;
    slope+=dropSlope*visible;
  }
  vec3 n=normalize(vec3(slope.x,1.,slope.y));
  float swash=bank+.104*a+.072*g+.037*swell.y+artMix*(.047*swell.x+.031*b);
  float foam=lakeFoam(swash,contact,swell.x,broken,pixel,rough);
  if(cameraPosition.y<vLakeLevel){
    vec3 under=lakeBelow(eye,n,exposed,light,cloud,shallow,foam+rip+drops*.28,wave);
    gl_FragColor=vec4(under,1.);
    return;
  }

  vec3 r=reflect(-eye,n);
  float nv=clamp(dot(n,eye),0.,1.);
  float fres=pow(1.-nv,3.42);
  vec3 mirror=lakeMirror(eye,r,dist,contact,gust,exposed);

  vec3 col=vec3(0.);
  float shoal=clamp(shallow*1.08+.11*drift.x+.074*drift.y,0.,1.);
  vec3 incident=mix(ambientTint*vec3(.85,.945,.96),highTint,light*(.134+.756*cloud));
  float fragments=smoothstep(-.29,.15,g+b*.354+.201*swell.x);
  vec3 sun=mix(vec3(1.,.947,.804),vec3(1.,.734,.447),dusk);
  sun=mix(sun,vec3(.62,.81,1.),night);
  float daylight=light*cloud*(1.-.56*rain)*(1.-.793*night)*(1.-viewMode);
  if(paint<1.){
    // Snell refraction at the air/water boundary followed by selective
    // attenuation along the slant path. The bottom pattern lives on the
    // refracted footprint rather than sticking to the moving surface.
    float depth=mix(3.12,.33,shoal)+photo*(.54-.64*shoal);
    float eta=1./1.333;
    float cosine=sqrt(1.-eta*eta*(1.-nv*nv));
    vec3 through=-eta*eye+(eta*nv-cosine)*n;
    float path=depth/mix(.694+.306*nv,max(.53,-through.y),artMix);
    vec3 absorption=mix(vec3(1.79,.97,.71),vec3(1.41,.716,.601),photo);
    vec3 trans=exp(-absorption*path);
    vec3 bed=lakeBed(trans,drift,wave,.81*g+.43*b);
    vec2 refracted=mat2(.913,-.408,.408,.913)*through.xz*path;
    vec2 bottom=tide*.93+vec2(a,b)*.21+drift*.65+slope*depth*1.12;
    bottom+=artMix*(refracted+.0174*swell*depth);
    float pool=(.19+.81*shoal)*(.3+.7*nv)*(1.-smoothstep(.12,.42,pixel));
    pool*=light*cloud*(1.-rain*.46);
    float folds=lakeNoise(bottom*1.21+t*vec2(.11,.055),pool);
#ifdef LITE_BUILD
    float intersect=.5+.41*b+.22*swell.y;
    if(artQuality<.75)folds+=.13*a+.061*swell.x;
    else{
      intersect=lakeNoise(bottom.yx*1.74-t*vec2(.056,.08),pool);
      folds=.66*folds+.34*intersect;
    }
#else
    float intersect=lakeNoise(bottom.yx*1.74-t*vec2(.056,.08),pool);
    folds=.66*folds+.34*intersect;
#endif
    float caustic=lakeLine(folds-.521,.043,pixel*.42);
    float caustic2=lakeLine(folds-.593,.024,pixel*.42);
    // Crossing caustic folds brighten most at the junctions, using the
    // existing second octave instead of another read from the wind map.
    float crossing=lakeLine(intersect-.474+(folds-.5)*.37,.032,pixel*.54);
    caustic2=mix(caustic2,crossing*(1.21+.91*caustic),photo+.84*studio+.63*film);
    float caustics=(caustic+.372*caustic2)*pool*(1.+.83*detail);
    caustics=mix(caustics,.62*pool*smoothstep(.61,.97,caustic+.17*caustic2),studio);
    // Depth and the refracted footprint decide which sand ripples can still
    // be seen. Project detail onto the bottom, not the surface normal.
    if(photo>0.){
      float sand=(folds+.5*intersect-.75)*pool;
      bed+=vec3(.12,.078,.033)*photo*sand*trans;
      caustics*=1.+photo*(.71*trans.g+.32*crossing);
    }
    bed+=vec3(.108,.157,.091)*caustics;
    float mass=mix(.174,.64*artAO,artMix);
    bed*=incident*mix(1.,field.g,mass)*(.94+.06*exposed);
    bed*=1.-contact*.184;

    float mirrorWeight=(.205+.59*fres)*(1.-shallow*.083)*(1.-rain*.105);
    mirrorWeight+=.046*film;
    float arch=smoothstep(.163,.57,dot(mirror,vec3(.24,.65,.11)));
    float band=smoothstep(.24,.38,arc)*smoothstep(.31,.67,broken);
    mirrorWeight=mix(mirrorWeight,.214+.46*fres+.23*(1.-arch)-.14*band,studio);
    col=mix(bed,mirror,mirrorWeight);
    if(photo>0.){
      // Approximate scene-linear energy in this display-space renderer.
      float F=lakeDielectric(nv,cosine);
      col=mix(col,sqrt(mix(bed*bed,mirror*mirror,F)),photo);
    }

    // Convolve the glint with the projected footprint of the wave slopes.
    // A long-tailed microfacet lobe replaces the painted spark in photo mode.
    vec3 halfRay=sunDir+eye;
    vec3 h=halfRay*inversesqrt(max(.00001,dot(halfRay,halfRay)));
    vec2 miss=h.xz-n.xz;
    vec2 grad=fwidth(slope);
    float blur=min(.00157,.24*dot(grad,grad)+pixel*pixel*.00068);
    float variance=.000144+blur;
    float glint=.000144/variance*exp(-dot(miss,miss)/variance);
    float alignment=clamp(dot(r,sunDir),.0,1.);
    float sheen=pow(alignment,118.-47.*film);
    float ridge=smoothstep(.32,.59,.69*a+.51*g+.34*b+.104*swell.x);
    float glitter=.174*sheen+.972*glint;
    if(photo>0.){
      float alpha=.012+.017*rough+.006*detail;
      float area=alpha*alpha+blur;
      float nh=clamp(dot(h,n),.0,1.);
      float fac=area/max(area,1.-nh*nh*(1.-area));
      float mask=2.*nv/(nv+sqrt(area+(1.-area)*nv*nv));
      glitter=mix(glitter,.114*sheen+fac*fac*mask*(alpha*alpha/area),photo);
    }
    if(studio>0.){
      float seam=lakeLine(arc-.31,.031,pixel*1.45);
      float edge=seam*smoothstep(.36,.68,broken);
      float glintBand=.19*smoothstep(.13,.31,sheen)+.64*smoothstep(.28,.61,glint);
      glitter=mix(glitter,glintBand+(.129*band+.27*edge)*(.49+.51*fres),studio);
    }else if(film>0.){
      glitter=mix(glitter,lakeCinema(h,glint,sheen,ridge,fragments,arc,pixel,cloud),film);
    }
    col+=sun*glow*daylight*glitter;
    col+=highTint*ridge*(.046+.083*fres)*light*closeWater*cloud*(1.-studio-photo-film);
  }
  if(paint>0.){
    vec3 drawn;
    if(pearl>0.){
      drawn=lakePearl(mirror,incident,r,shoal,light*cloud,exposed,fres,
                      drift.x+.33*drift.y,arc,swell.y+.32*b,broken,pixel);
    }else if(scroll>0.){
      drawn=lakeScroll(mirror,shoal,swash,exposed,fres,light*cloud,
                       drift.x+.56*drift.y,arc,broken,g+.27*b,pixel);
    }else{
      drawn=lakePaper(mirror,incident,shoal,swash,exposed,fres,light*cloud,
                      drift.x+.44*drift.y,arc,broken,g+.23*b,pixel,width);
    }
    drawn*=mix(1.,field.g,artAO*.58);
    col=mix(col,drawn,paint);
  }
  col*=1.-artMix*artAO*.31*lakeLine(swash-.916,.044,pixel*.38);
  col=mix(col,col*vec3(.908,.998,1.087),snow*artMix*.67);

  // Split light from real lanterns into glimmering fragments on facets.
  // Dark water stays dark at night when the scene loses power.
  float evening=night+.48*dusk;
  float lamp=smoothstep(.34,.90,mirror.r)*smoothstep(.01,.21,mirror.r-mirror.b);
  float electric=evening*(1.-blackout);
  vec3 lamps=mirror*lamp*(.156+.173*fragments)+vec3(.147,.077,.027)*field.a;
  lamps=mix(lamps,vec3(.352,.126,.058)*(lamp*(.43+.55*fragments)+.29*field.a),scroll);
  col+=glow*electric*lamps;
  col+=mix(vec3(.224,.312,.339),vec3(.12,.199,.256),night)*drops*(1.-scroll);
  vec3 rim=mix(ambientTint,highTint,light*cloud*.77)*vec3(.84,.974,.943);
  rim=mix(rim,vec3(.968,.857,.594)*incident,jade*.71);
  rim=mix(rim,vec3(.985,.961,.862)*incident,wash);
  rim=mix(rim,vec3(1.,.957,.846)*incident,pearl);
  if(scroll>0.){
    float line=artInk*smoothstep(.032,.321,drops+foam+rip);
    vec3 paper=mix(vec3(.997,.977,.922),vec3(.623,.661,.714),night);
    vec3 wet=mix(paper,vec3(.064,.071,.091),line*(.44+.56*broken));
    col=mix(col,wet,scroll*min(.91,drops*1.08+foam*1.41+rip*1.74));
    rim=mix(rim,wet,scroll);
  }
  col=mix(col,rim,min(.78,foam+rip));
  if(patrolWash.w>0.&&viewMode<.5)
    col+=searchWash(p,n)*(.073+.18*fragments)*(.81+.19*night)*(1.-.54*scroll);
  // The unmultisampled targets store display-range colour. Soften the
  // glints before that write while leaving the HDR highlight range intact.
#ifdef LITE_BUILD
  const float hdrThreshold=.75;
#else
  const float hdrThreshold=.25;
#endif
  if(artQuality<hdrThreshold){
    float peak=max(col.r,max(col.g,col.b));
    float excess=max(0.,peak-.866);
    col*=1.-artMix*excess*excess/((.134+excess)*max(.866,peak));
  }
  // A planar reflection has the depth of the reflected scene, not the
  // nearby water surface used by the main camera's motion vectors.
  gl_FragColor=vec4(aerial(col,p,dist),64./255.);
}
