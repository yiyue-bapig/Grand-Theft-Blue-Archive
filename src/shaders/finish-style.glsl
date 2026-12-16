uniform sampler2D eyeReading;
uniform float eyeGain;
uniform float artTag;
float adaptedLight(){
  if(eyeGain<.0001)return 1.;
  vec2 reading=texelFetch(eyeReading,ivec2(0),0).rg;
  return mix(1.,.72+.64*dot(reading,vec2(65280.,255.)/65535.),eyeGain);
}
// Trace the reflected view ray on eligible panes and coachwork only. All
// samples use this frame's resolved colour and depth. Failed traces blend
// continuously into the material's directional reflection.
vec3 reflectedDetail(vec3 base,float tag,vec2 uv,vec2 d,float z,float l,float r,float b,float t,float visibility){
  if(artTag==0.||z>64.||z<.38||visibility<.04)return base;
  if(abs(tag-(artTag>0.?1.8125:85./255.))<.00198)tag=artTag>0.?1.5:221./255.;
  if(abs(tag-(artTag>0.?1.875:89./255.))<.00198)tag=artTag>0.?2.:239./255.;
  bool glass=abs(tag-(artTag>0.?2.:239./255.))<.00198;
  if(!glass&&abs(tag-(artTag>0.?1.5:221./255.))>.00198)return base;
  vec3 view=vec3((uv*2.-1.)*tangent,-1.);
  vec3 tx=vec3(d.x*2.*tangent.x,0.,0.);
  vec3 ty=vec3(0.,d.y*2.*tangent.y,0.);
  vec3 dx=abs(r-z)<abs(l-z)?tx*r+view*(r-z):tx*l+view*(z-l);
  vec3 dy=abs(t-z)<abs(b-z)?ty*t+view*(t-z):ty*b+view*(z-b);
  vec3 normal=normalize(cross(dx,dy));
  vec3 incoming=normalize(view);
  float facing=-dot(normal,incoming);
  if(facing<.063)return base;
  vec3 ray=reflect(incoming,normal);
  vec3 origin=view*z;
  float offset=max(.055,z*.0053);
#ifdef COMPACT_BUILD
  const int steps=8;
  const float stretch=1.69;
  const int refine=2;
#elif defined(LITE_BUILD)
  const int steps=11;
  const float stretch=1.476;
  const int refine=3;
#else
  const int steps=15;
  const float stretch=1.343;
  const int refine=4;
#endif
  vec2 proj=.5/tangent;
  float stride=max(.141,z*.021);
  float travel=offset,prev=offset,epsilon=.064+z*.0095;
  // Refuse an immediate intersection with the receiver. Test front-to-back
  // crossings and refine in view space to avoid pulling in foreground walls.
  bool clearPath=false;
  for(int i=0;i<steps;i++){
    travel+=stride;
    vec3 p=origin+ray*travel;
    if(p.z>-.18||travel>43.)break;
    vec2 at=.5-p.xy*proj/p.z;
    if(max(abs(at.x-.5),abs(at.y-.5))>.497)break;
    float gap=-p.z-linearDepth(at);
    if(gap<-epsilon*.18)clearPath=true;
    if(clearPath&&gap>=0.){
      float end=travel;
      for(int j=0;j<refine;j++){
        float part=.5*(prev+end);
        vec3 v=origin+ray*part;
        vec2 xy=.5-v.xy*proj/v.z;
        if(-v.z<linearDepth(xy))prev=part;
        else end=part;
      }
      vec3 hit=origin+ray*end;
      at=.5-hit.xy*proj/hit.z;
      float error=-hit.z-linearDepth(at);
      float bound=epsilon+stride*.196;
      float confidence=(1.-smoothstep(.21*bound,bound,abs(error)))*
        (1.-smoothstep(.346,.498,max(abs(at.x-.5),abs(at.y-.5))));
      confidence*=smoothstep(.005,.028,length(at-uv))*(1.-smoothstep(19.,43.,end));
      confidence*=visibility*(1.-smoothstep(24.,64.,z))*artMix;
      if(confidence>.003){
        vec3 image=textureLod(frame,at,0.).rgb;
        float grazing=pow(1.-clamp(facing,0.,1.),3.);
        float amount=glass?.239+.492*grazing:.098+.362*grazing;
        float gain=1.-.19*artWeight(0.)+.08*artWeight(2.);
        return mix(base,image,confidence*amount*gain);
      }
      break;
    }
    prev=travel;
    stride*=stretch;
  }
  return base;
}

// A full-coverage glyph and a portrait have their own hand-authored lines.
// RGB contrast remains a fallback when MSAA resolves or clamps the marker.
float drawnDetail(float tag){
  return float(abs(tag-32./255.)<.0021 || abs(tag-11./255.)<.0019 ||
               abs(tag-36./255.)<.00198 || abs(tag-42./255.)<.00198 ||
               abs(tag-201./255.)<.00198 || abs(tag-1.25)<.002);
}

// Two lobes share one slider. Paper and cel keep a legible contact at
// the foot of an object while leaving more white between larger masses.
float contactDensity(vec2 field,float z,float brightness){
  float white=smoothstep(.57,.945,brightness);
  vec2 weight=vec2(1.,.76);
  if(artStyle==0.)weight=vec2(.99,.95);
  else if(artStyle==1.)weight=vec2(.44,1.04);
  else if(artStyle==2.)weight=vec2(1.15,.84)*(1.-.51*smoothstep(9.,76.,z));
  else if(artStyle==3.)weight=vec2(.54,.77);
  else if(artStyle==4.)weight=vec2(.60,.71);
  else if(artStyle==5.)weight=vec2(1.045,.8);
  else if(artStyle==6.)weight=vec2(.98,1.31)*(1.-.224*white);
  else if(artStyle==7.)weight=vec2(.32,.71)*(1.-.49*white);
  float density=dot(field,mix(vec2(1.,.76),weight,artMix));
  // A soft shoulder leaves room to darken existing recesses all the way
  // to 100%. Put the slider after the shoulder so dark creases never
  // saturate halfway up. Zero skips both passes in the renderer.
  float shaped=density*(1.52+.83*artAO*artAO);
  return shaped*inversesqrt(1.+1.58*shaped*shaped)*artAO*(.84+.16*artAO);
}

// Distances relative to the middle depth. On a projected plane, reciprocal
// depths are linear. Reject its slope before separating creases and gaps.
// Never trace a line from colour contrast alone, e.g. the eyes or sign text.
vec3 sheetInk(vec3 colour,vec4 delta,float z,float contrast,float protect,
              float emission,float motion,float coc){
  if(edgePower==0.||artInk==0.||ortho>.5)return colour;
  vec2 a=delta.xz,b=delta.yw;
  float gap=max(max(a.x,b.x),max(a.y,b.y));
  float base=(.037*(1.-smoothstep(53.,147.,z))+
              .214*(1.-smoothstep(9.,85.,z)))*smoothstep(.033,.141,gap)*2.36;
  vec3 tint=colour*vec3(.363,.389,.501)+vec3(.012,.009,.019);
  vec3 pigment=tint;
  float line=base;
  if(artMix>0.){
    // Numerator of a/(1+a) + b/(1+b), without divisions. This cancels
    // steeply receding floors and roof tiles as well as shallow ramps.
    vec2 bend=a+b+2.*a*b;
    vec2 crest=min(max(a,b),bend);
    float stepOut=max(crest.x,crest.y);
    float border=smoothstep(.012,.063,stepOut);
    // Opposing jumps mark a leaf, slat or strand only one pixel wide.
    float isolated=smoothstep(.008,.054,max(min(a.x,b.x),min(a.y,b.y)));
    border*=1.-isolated*.73;
    if(artStyle==6.){
      // Short, plum-coloured pen lines follow a convex turn; do not put a
      // dark strip over an edge that already carries a sunlit rim.
      float fold=smoothstep(.0018,.012,stepOut)*(1.-smoothstep(.014,.053,gap));
      line=(.54*border+.193*fold)*(1.-smoothstep(7.,58.,z))*(1.-.51*smoothstep(.44,.85,luma(colour)));
      pigment=vec3(.065,.045,.083)+colour*vec3(.269,.231,.34);
    }else if(artStyle==7.){
      // A single fine boundary. Fade isolated grass/leaf pixels before
      // they can become a second dotted outline in the distance.
      float fold=smoothstep(.003,.014,stepOut)*(1.-smoothstep(.013,.043,gap));
      float shoulder=smoothstep(.018,.074,min(crest.x,crest.y));
      float pressure=(1.-.88*isolated)*(1.-smoothstep(8.,68.,z+mist*16.));
      line=(border*(.69+.22*shoulder)+fold*.247)*pressure;
      pigment=vec3(.083,.089,.104)+colour*vec3(.123,.132,.137);
    }else if(artStyle==1.||artStyle==3.){
      // A diagonal staircase covers only 1/sqrt(2) as much length per
      // foreground texel as an axial edge. Pay back the missing ink on
      // the two-sided corners. This uses the same four depth samples.
      float corner=smoothstep(.012,.063,min(crest.x,crest.y));
      float footprint=max(2.*pixel.y*tangent.y,.00028);
      float ridge=smoothstep(1.02,3.35,stepOut/footprint)*
                  (1.-smoothstep(.008,.033,gap))*(1.-smoothstep(9.,46.,z));
      ridge*=1.-smoothstep(.18,.45,contrast);
      if(artStyle==1.){
        // Use the reverse edge as a fractional second stroke. It only
        // covers the immediate background, leaving the sky and hair clean.
        vec2 back=min(-min(a,b),-bend);
        float reverse=smoothstep(.033,.16,max(back.x,back.y))*
                      (1.-smoothstep(.42,.82,max(back.x,back.y)));
        reverse*=.178+.065*smoothstep(.033,.16,min(back.x,back.y));
        line=max((.868+.252*corner)*border,.443*ridge+1.12*reverse)*(1.-smoothstep(14.,106.,z));
        pigment=colour*vec3(.233,.231,.384)+vec3(.038,.024,.083);
      }else{
        float fade=1.-smoothstep(14.,89.,z+mist*31.);
        line=max((.747+.237*corner)*border,.314*ridge)*fade;
        pigment=colour*vec3(.159,.292,.266)+vec3(.013,.047,.038);
      }
    }else{
      float band=1.-smoothstep(6.,72.,z);
      if(artStyle==0.)line=.46*border*band;
      else if(artStyle==2.)line=.28*border*band;
      else if(artStyle==4.){
        line=.27*border*band;
        pigment=colour*vec3(.519,.455,.372)+vec3(.095,.063,.046);
      }else line=.18*border*band;
    }
    line*=1.-.92*protect;
    // Existing FXAA certifies strong printed edges. Do not paint a
    // second dark line across the resolved transition or force it black.
    line*=1.-.36*smoothstep(.38,.81,contrast);
  }
  float weight=mix(base,line,artMix)*edgePower*artInk*(1.-.63*motion)*
               (1.-(.493-.405*artWeight(7.))*emission)*(1.-smoothstep(.36,1.63,coc));
  return mix(colour,mix(tint,min(colour,pigment),artMix),clamp(weight,0.,1.));
}

// A narrow dark deposit forms on the dense side. The opposite lip accepts
// a little neighbouring pigment. The footprint comes from the AA stencil,
// depth edges and different coverage tags reject the entire exchange.
vec3 wick(vec3 colour,vec3 here,vec4 patchMean,float gap,float visibility){
  float local=1.-smoothstep(.0018,.010,gap);
  local*=1.-smoothstep(.15,.32,patchMean.a);
  vec3 push=patchMean.rgb-here;
  // Keep a hard boundary between different materials of equal luminance.
  local*=1.-smoothstep(.15,.31,max(abs(push.r),max(abs(push.g),abs(push.b))));
  float change=luma(push);
  float pool=smoothstep(.004,.066,change);
  float bleed=smoothstep(.002,.049,-change);
  vec3 deposit=colour*vec3(.075,.096,.118)*pool;
  vec3 flow=clamp(push,vec3(-.096),vec3(.096))*(.29+.24*wetness)*bleed;
  float amount=artMix*smoothstep(.22,.4,artMix);
  return colour+(flow-deposit)*(local*visibility*amount*(.65+.61*artSurface));
}
