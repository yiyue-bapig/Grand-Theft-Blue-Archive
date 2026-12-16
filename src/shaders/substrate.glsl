// All sixteen surfaces are locally packed scans from Poly Haven (CC0).
// Calibration occurs in tools/bake-materials.mjs. Keep pigment relative to
// each authored asset and preserve chromatic as well as scalar variation.
uniform highp sampler2DArray minerals;
uniform highp sampler2DArray normals;
uniform highp sampler2DArray panoramas;
uniform float envMix;
uniform float pbrReady;
uniform float detailZoom;
#ifdef COMPACT_BUILD
// Broad material bands survive a second projection through rippling water.
// Shade the authored pigments directly, without a nested panorama lookup.
vec3 mirrorFinish(int k,inout vec3 c,vec3 n,vec3 eye,float wet,float shadow,float cloud){
  float rim=1.-clamp(dot(eye,n),0.,1.);
  float reflectedY=2.*dot(n,eye)*n.y-eye.y;
  float sky=smoothstep(-.14,.52,reflectedY);
  vec3 reflectedLight=vec3(0.);
  if(k==8||k==27||k==34){
    c*=k==27?.592:.526;
    vec3 glass=mix(ambientTint*.51,skyGradient(.32),sky);
    vec3 light=glass*(.221+.196*sky+.19*rim*rim)*(1.-.27*night);
    light+=vec3(.213,.291,.379)*(.44*sky+.35*rim)*(.89-.63*night);
    if(k!=27)light+=vec3(.93,.66,.32)*(k==34?.665:.2793)*(night+.48*dusk);
    reflectedLight=light;
  }else if(k==7||k==47||k==40){
    vec3 metal=k==40?vec3(.096,.14,.174):vec3(.182,.116,.046);
    if(k!=40)c*=.803*(.936+.117*sin(n.y*7.+.2));
    reflectedLight=metal*(.38*sky+rim*rim)*(.26+.74*shadow)*highTint;
  }else{
    if(k==6||k==50||k==11||k==24||k==21||k==4||k==48)c*=1.-.156*wet;
    if(k==5||k==1||k==23||k==39||k==49)c*=1.-wet*(k==5?.191:.062);
    if(k==2||k==46)c*=1.+vec3(.055,-.011,-.036)*smoothstep(.09,.26,c.r-c.g);
    if(k==3||k==22||k==33)c*=.982;
    if(k==10||k==41)c*=.876;
    reflectedLight=(k==6||k==37||k==50)?
      vec3(.03,.053,.071)*(.64*sky+shadow*cloud*rim)*(1.-.55*night):
      vec3(.024,.037,.052)*rim*rim*sky*highTint;
  }
  // A reduced mirror cannot resolve pores or the local panorama. Preserve
  // the orientation of the architectural highlight in the reflected view.
  bool metalwork=k==7||k==47;
  bool glass=k==8||k==27||k==34;
  bool polish=metalwork||glass||k==46||k==45||k==6||k==50;
  if(artMix>.0&&(polish||wet>.10)){
    float face=max(.0,dot(n,sunDir));
    float key=shadow*cloud*smoothstep(.0,.22,face);
    float spot=max(.0,dot(reflect(-eye,n),sunDir));
    vec3 aim=reflectedLight;
    if(artStyle<.5&&polish){
      vec2 l=eye.xz+sunDir.xz;
      float strip=dot(l,n.xz)*inversesqrt(max(.0001,dot(l,l)));
      float band=smoothstep(metalwork?.976:.944,1.,strip);
      aim+=highTint*key*(.118*band+.07*smoothstep(.9,1.,spot));
    }else if(artStyle==2.){
      aim+=highTint*key*smoothstep(.877,1.,spot)*(.105+.177*smoothstep(.98,1.,spot));
    }else if(artStyle==5.){
      float f=rim*rim*rim*rim*rim;
      float peak=smoothstep(metalwork?.916:.82,1.,spot);
      aim*=.76+.49*f;
      aim+=highTint*(key*peak*.19+f*sky*.072);
    }
    reflectedLight=mix(reflectedLight,aim,artMix);
  }
  return reflectedLight;
}
#endif
vec3 siteRadiance(vec3 p,vec3 d,float lod){
  // A single initialized output keeps the two projection paths defined
  // when ANGLE flattens a material's conditional environment lookup.
  vec3 radiance=vec3(0.);
#ifdef INTERIOR_LIGHTS
  if(chamberRow>=0)radiance=indoorReflection(d,lod);
  else
#endif
  {
  // Local parallax offset is capped, so the approximation stays stable as
  // objects travel beyond their capture cell. We interpolate day and night.
  vec3 origin=vec3(0.,2.7,1.);
  float site=0.;
  if(abs(p.x)<20.8&&p.z< -134.4&&p.z> -155.7&&p.y<10.91){site=7.;origin=vec3(0.,5.,-143.);}
  else if(p.x>117.){site=3.;origin=vec3(135.,3.3,-64.);}
  else if(p.x< -75.&&p.z>73.){site=6.;origin=vec3(-112.,2.6,91.);}
  else if(p.x< -72.&&p.z> -54.){site=4.;origin=vec3(-111.,2.1,-19.);}
  else if(p.z< -66.&&p.x< -30.){site=2.;origin=vec3(-76.,2.6,-105.);}
  else if(p.z< -59.&&p.x>59.){site=5.;origin=vec3(94.,3.14,-71.);}
  else if(p.z< -67.){site=1.;origin=vec3(0.,3.1,-98.);}
  vec3 rel=p-origin;
  vec3 r=normalize(d+rel*min(site==7.?.061:.021,.441/max(.1,length(rel))));
  vec2 uv=vec2(atan(r.x,r.z)*.15915494+.5,acos(clamp(r.y,-.99999,.99999))*.31830989);
  float blend=night+dusk*.195;
  vec3 sky=vec3(0.);
  if(blend<1.){
    sky=textureLod(panoramas,vec3(uv,site),lod).rgb*(1.+vec3(.083,-.124,-.287)*dusk);
  }
  if(blend>0.){
    vec3 lamps=textureLod(panoramas,vec3(uv,site+8.),lod).rgb;
    if(blackout>.5)lamps=min(lamps,vec3(.124,.166,.224));
    sky=mix(sky,lamps,blend);
  }
  float fog=cloudCover*cloudCover*smoothstep(-.24,.77,r.y);
  radiance=mix(sky,skyGradient(.23)*(.798-.218*rain),fog*.556);
  }
  return radiance;
}
struct Relief {
  vec3 pigment;
  float cavity;
  vec2 slope;
  float rough;
};
Relief survey(vec2 st,float index){
  vec4 a=texture(minerals,vec3(st,index));
  vec3 n=texture(normals,vec3(st,index)).xyz;
  return Relief(a.rgb*1.9921875-1.,clamp(1.48256*a.a-.48256,0.,1.),(n.xy-.50196)*2.,n.z);
}
// Derivatives are taken before the per-axis branches so projection changes
// along a smooth rock do not change its mip level.
Relief surveyAxis(vec2 st,float index,vec2 dx,vec2 dy){
  vec4 a=textureGrad(minerals,vec3(st,index),dx,dy);
  vec3 n=textureGrad(normals,vec3(st,index),dx,dy).xyz;
  return Relief(a.rgb*1.9921875-1.,clamp(1.48256*a.a-.48256,0.,1.),(n.xy-.50196)*2.,n.z);
}
vec3 orthogonalDetail(vec3 normal,vec3 p,vec2 st,vec2 slope){
  vec3 x=dFdx(p),y=dFdy(p);
  vec2 u=dFdx(st),v=dFdy(st);
  vec3 ux=cross(y,normal),uy=cross(normal,x);
  vec3 t=ux*u.x+uy*v.x,b=ux*u.y+uy*v.y;
  float l=inversesqrt(max(1.e-16,max(dot(t,t),dot(b,b))));
  return (slope.x*t+slope.y*b)*l;
}
float fifth(float x){float x2=x*x;return x2*x2*x;}
vec3 mineralHalfVector(vec3 v){
  vec3 h=v+sunDir;
  return h*inversesqrt(max(.00001,dot(h,h)));
}

// Vertex pigments, the day/night panoramas and sky swatches are in display
// space. Normal XY, cavity and roughness are data and never use this curve.
vec3 mineralLinear(vec3 rgb){
  vec3 x=max(rgb,vec3(0.));
#ifdef LITE_BUILD
  // Fit the sRGB power segment over [0.04045,1.25], pinning the toe and
  // diffuse white. Round-trip error below white is < 0.06 of one code value.
  vec3 v=((((.05238705*x-.22916851)*x+.60763665)*x+.53736095)*x+.03081851)*x+.00096536;
#else
  vec3 v=pow((x+.055)/1.055,vec3(2.4));
#endif
  return mix(x/12.92,v,step(vec3(.04045),x));
}
vec3 mineralEncode(vec3 rgb){
  vec3 x=max(rgb,vec3(0.));
  return mix(12.92*x,1.055*pow(x,vec3(1./2.4))-.055,step(vec3(.0031308),x));
}

// A copper patina is a dielectric. Detect it in the painted bronze family
// only. Stone, polished jade and glazed tile have no metallic substrate.
float mineralMetal(int k,vec3 c){
  if(k==7)return .934;
  if(k==47)return mix(.065,.881,smoothstep(-.038,.122,c.r-max(c.g,c.b)));
  return k==25?.39:0.;
}
float diffuseShare(int k,vec3 c,float nDotV){
  float edge=fifth(1.-clamp(nDotV,0.,1.));
  float polished=(k==45||k==46||k==6||k==50)?1.:0.;
  float reflected=mix(.038,.049,polished)+(.58+.30*polished)*edge;
  return (1.-mineralMetal(k,c))*(1.-reflected);
}

// Pigment contrast, normal amplitude, finish roughness and joint relief.
// The low-detail end of the dial keeps the large shapes of each scan.
vec4 surfaceProfile(){
  if(artStyle<.5)return vec4(.58,.49,.024,1.08);
  if(artStyle<1.5)return vec4(.87,.72,.038,.63);
  if(artStyle<2.5)return vec4(.655,.702,-.022,.85);
  if(artStyle<3.5)return vec4(.822,.654,.048,.79);
  if(artStyle<4.5)return vec4(.847,.625,.094,.64);
  if(artStyle<5.5)return vec4(1.028,.996,.0,1.11);
  // Broad satin light reads the bevel. The ink painting only uses the
  // last profile as it fades back into the neutral material.
  if(artStyle<6.5)return vec4(.896,.779,.041,1.16);
  return vec4(.759,.603,.074,.68);
}
float reliefRange(float dist){
  if(mirrorPass>.5||viewMode>.5)return 0.;
#ifdef COMPACT_BUILD
  float limit=8.+5.*artQuality;
#else
#ifdef LITE_BUILD
  float limit=11.+9.*artQuality;
#else
  float limit=16.+15.*artQuality;
#endif
#endif
  return 1.-smoothstep(.38*limit,limit,dist/detailZoom);
}

// Project a millimetre of recess onto this surface. Fade continuously
// before grazing incidence, where a height field cannot reveal a side wall.
vec3 recessRay(vec3 p,vec3 n,float dist){
  vec3 v=(cameraPosition-p)/max(dist,.001);
  float nv=clamp(dot(v,n),0.,1.);
  return (n*nv-v)*(.001*smoothstep(.095,.43,nv)/max(.41,nv));
}
vec2 dominantFace(vec3 p,vec3 n){
  vec3 a=abs(n);
  return a.y>max(a.x,a.z)?vec2(p.x,-p.z):a.x>a.z?p.zy:p.xy;
}

// Align the relief ray, joint pitch and scan on each masonry surface.
// One texel of a half-sized atlas still subtends the same world extent.
vec2 masonryScale(int k){
  // Measured widths in metres for marble, pavers, granite, slate and cast
  // concrete. Barrel tiles retain their authored .299 by .483 m courses.
  // A strength adjustment must never move a seam beneath a planted foot.
  return vec2(k==1?1./1.5:k==4?.5:k==23?1./1.802:k==39?1./2.29:k==48?1./1.55:.51);
}

// The stone-paver scan has four courses and three irregular head joints
// per course. Match their measured phases, after the atlas Y inversion.
vec2 masonryPhase(vec2 cell,bool brick){
  if(brick){
    float row=mod(floor(cell.y),4.);
    cell.x-=row<1.?.141:row<2.?.307:row<3.?-.129:.398;
  }
  return fract(cell+.5)-.5;
}
// xy are signed bevel slopes, z the recessed bed, w the rounded lip.
// Filter each edge separately so oblique rows fade before they alias.
vec4 jointBevel(vec2 phase,vec2 pixels,vec2 width){
  vec2 d=abs(phase),aa=max(pixels*.58,vec2(.0001));
  vec2 visible=(1.-smoothstep(vec2(.018),vec2(.115),pixels))*width/(width+aa*.76);
  vec2 bed=(1.-smoothstep(.15*width,1.20*width+aa,d))*visible;
  vec2 lip=smoothstep(vec2(0.),width+aa,d)*(1.-smoothstep(width,2.15*width+aa,d))*visible;
  return vec4(-sign(phase)*lip,max(bed.x,bed.y),max(lip.x,lip.y));
}
// Alpha stores ambient visibility. Combine its calibrated deficit with a
// small amount of pigment variation, keeping dark mineral veins shallow.
float stoneRecess(float occluded,float pigment,int k){
  float baseline=k==4?.097:k==39?.183:.047;
  float voids=occluded-baseline;
  return clamp(voids*(k==4?4.35:2.78)-pigment*.19,-.095,1.);
}
float stoneRecess(vec4 texel,int k){
  return stoneRecess(1.48256*(1.-texel.a),dot(texel.rgb,vec3(.26,.64,.10))*1.9921875-1.,k);
}
// Keep the three channels registered, and choose the mip from the
// undisplaced surface. The height estimate does not alter raster depth.
Relief fittedSurface(int k,vec3 p,vec3 n,vec2 uv,vec2 tex,float layer,float dist,float strength,out vec3 bevel){
  bool brick=k==4;
  bool roof=k==6||k==37||k==50;
  bool jointed=roof||brick||k==1||k==23;
  vec2 dx=dFdx(tex),dy=dFdy(tex);
  vec2 pitch=k==1?vec2(2.):brick?vec2(3.,4.):vec2(3.,2.);
  vec2 cell=roof?uv+vec2(k==50?0.:.5,0.):tex*pitch;
  vec2 cx=dFdx(cell),cy=dFdy(cell);
  vec2 pixels=abs(cx)+abs(cy);
  vec3 x=dFdx(p),y=dFdy(p);
  float visible=1.-smoothstep(.012,.059,max(length(dx),length(dy)));
  float amount=strength*visible;
  bevel=vec3(0.);
  Relief data;
  if(amount<=0.)data=surveyAxis(tex,layer,dx,dy);
  else{
    vec3 u=cross(y,n),v=cross(n,x);
    vec2 scale=masonryScale(k);
    vec2 width=roof?vec2(.027,.021):brick?vec2(.032,.044):k==23?vec2(.008,.007):vec2(.0055);
    vec3 ray=recessRay(p,n,dist);
    vec2 slide=dominantFace(ray,n)*scale;
    vec2 cellRay=slide*pitch;
    if(roof){
      // Hip roofs and curved caps carry their own course coordinates.
      // Use the inverse local Jacobian to follow them around corners.
      float det=dot(x,u);
      vec2 delta=cx*dot(ray,u)+cy*dot(ray,v);
      cellRay=clamp(delta*(sign(det)/max(1.e-12,abs(det))),vec2(-.011),vec2(.011));
    }
    float mm=roof?5.6:brick?8.5:k==1?3.6:k==23?4.2:6.7;
    // Never push a fitted lip past the far wall of its own joint. The
    // projection is linear at normal incidence and saturates at 0.8 of
    // the joint width, even on a severely compressed cap-tile UV island.
    vec2 run=jointed?abs(cellRay)/width:abs(slide)/.0045;
    float reach=mm*amount*max(run.x,run.y);
    mm*=inversesqrt(1.+1.5625*reach*reach);
    float depth=0.;
    if(jointed){
      vec2 d=abs(masonryPhase(cell,brick));
      vec2 bed=1.-smoothstep(.2*width,1.85*width+pixels*.5,d);
      depth=max(bed.x,bed.y);
      if(roof&&k!=50)depth=max(depth,.62*(1.-smoothstep(.0,.49,d.x)));
    }
#ifndef COMPACT_BUILD
    if(!roof&&k!=1){
      float scanned=stoneRecess(textureGrad(minerals,vec3(tex,layer),dx,dy),k);
      depth=mix(scanned,depth,brick?.18:k==23?.29:0.);
#ifndef LITE_BUILD
      // A bounded midpoint correction keeps the near lip from folding
      // over the bottom of a deep joint when viewed from the side.
      if(artQuality>.75){
        vec2 mid=tex+slide*(mm*.5*amount*depth);
        float second=stoneRecess(textureGrad(minerals,vec3(mid,layer),dx,dy),k);
        depth=mix(depth,second,.43);
      }
#endif
    }
#endif
    float offset=mm*depth*amount;
    data=surveyAxis(tex+slide*offset,layer,dx,dy);
    float pit=smoothstep(.045,.45,stoneRecess(1.-data.cavity,dot(data.pigment,vec3(.26,.64,.10)),k));
    if(jointed){
      vec2 phase=masonryPhase(cell+cellRay*offset,brick);
      vec4 joint=jointBevel(phase,pixels,width);
      // Trust the actual chipped edges in the paver scan. Its stagger is
      // irregular and the fitted course alone must not cut a second line.
      if(brick){
        joint.x*=smoothstep(.0,.06,abs(phase.y));
        joint*=.12+.88*pit;
      }
      joint*=amount;
      vec3 t=u*cx.x+v*cy.x,b=u*cx.y+v*cy.y;
      float scaleTB=inversesqrt(max(1.e-16,max(dot(t,t),dot(b,b))));
      bevel=(t*joint.x+b*joint.y)*scaleTB*(roof?.116:brick?.155:k==23?.087:.241);
      bevel*=1.+.87*artWeight(0.)+.64*artWeight(6.);
      data.cavity*=1.-joint.z*(roof?.31:k==23?.15:.37);
      data.pigment+=vec3(.038*joint.w-.082*joint.z);
      data.rough+=.109*joint.z-.076*joint.w;
    }
    if(!roof&&k!=1){
      data.cavity*=1.-pit*amount*.125;
      data.rough+=pit*amount*.082;
    }
  }
  return data;
}
void substrate(int k,vec3 p,inout vec3 n,vec2 uv,inout vec3 c,inout float rough,inout float cavity,inout float patina,float dist){
  if(k==12||k==14||k==17||k==19||k==20||k==28||k==29||k==30||k==8||k==27||k==34||k==40||pbrReady<.5)return;
  bool escarpment=k==11||k==24||k==18;
  bool lawn=k==10||k==41;
  // Retain the normal map through the architectural transition. Narrow
  // camera lenses should reveal distant relief at the same projected size.
  float fade=1.-smoothstep(escarpment?172.:116.,escarpment?465.:276.,dist/detailZoom);
  if(k==18&&uv.x< -3.)return;
  if(fade<.001)return;
  vec4 profile=surfaceProfile();
  float drafted=artWeight(0.);
  float film=artWeight(2.);
  float natural=artWeight(5.);
  // At full strength the two illustration-led treatments have their own
  // broad planes. Save the second pore and aggregate layers for close PBR.
  float softCel=artWeight(6.);
  float pores=1.-max(max(drafted,film),softCel);
  float features=artMix*smoothstep(0.,.21,artSurface)*(.25+.94*artSurface);
  float closeDetail=reliefRange(dist)*min(1.12,features*profile.w);
  vec3 an=abs(n);
  bool top=an.y>max(an.x,an.z);
  vec2 st=top?vec2(p.x,-p.z):an.x>an.z?p.zy:p.xy;
  st+=vec2(4.15,-1.62);
  vec3 relief=vec3(0.);
  Relief data;
  float influence=.44,gain=.54,pocket=.28;
  if(escarpment){
    // Blend projections on slopes and cap rocks. The two bands of cliff
    // erosion are deliberately at different world scales and elevations.
    float freq=k==18?.022:k==24?.4995:.174;
    vec3 q=p*freq;
    vec3 w=an*an*an*an;
    w/=max(.00001,dot(w,vec3(1.)));
    float layer=k==18?6.:k==24?10.:6.;
#ifdef LITE_BUILD
    // Fade weak projections to zero before dropping their texture reads.
    // Slopes still interpolate continuously across all significant axes.
    vec3 dx=dFdx(q),dy=dFdy(q);
    w=max(w-.018,vec3(0.));
    w/=max(.00001,dot(w,vec3(1.)));
    Relief neutral=Relief(vec3(0.),1.,vec2(0.),.72);
    Relief a=neutral,b=neutral,d=neutral;
    if(w.x>0.)a=surveyAxis(q.zy,layer,dx.zy,dy.zy);
    if(w.y>0.)b=surveyAxis(vec2(q.x,-q.z),k==24?10.:14.,vec2(dx.x,-dx.z),vec2(dy.x,-dy.z));
    if(w.z>0.)d=surveyAxis(q.xy+vec2(.27,.46),layer,dx.xy,dy.xy);
#else
    Relief a=survey(q.zy,layer);
    Relief b=survey(vec2(q.x,-q.z),k==24?10.:14.);
    Relief d=survey(q.xy+vec2(.27,.46),layer);
#endif
    data.cavity=dot(vec3(a.cavity,b.cavity,d.cavity),w);
    data.pigment=a.pigment*w.x+b.pigment*w.y+d.pigment*w.z;
    data.rough=dot(vec3(a.rough,b.rough,d.rough),w);
    data.slope=vec2(0.);
    relief=vec3(0.,a.slope.y,a.slope.x)*w.x+vec3(b.slope.x,0.,-b.slope.y)*w.y+vec3(d.slope.xy,0.)*w.z;
    if(k!=18){
      // Anchor the finer mineral strata to the hollows in the coarser
      // three-axis scan. Both layers keep their original texture gradients.
      vec2 uvRock=st*.529;
      vec2 rx=dFdx(uvRock),ry=dFdy(uvRock);
      float depth=clamp((1.-data.cavity)*1.39-.072,-.06,1.);
      uvRock+=dominantFace(recessRay(p,n,dist),n)*(.529*8.2*depth*closeDetail);
#ifdef LITE_BUILD
      float fineWeight=1.-smoothstep(11.,29.,dist/detailZoom);
#else
      float fineWeight=1.;
#endif
      fineWeight*=1.-.88*drafted-.71*film;
      Relief fine=Relief(vec3(0.),1.,vec2(0.),.72);
      if(fineWeight>0.)fine=surveyAxis(uvRock,10.,rx,ry);
      data.pigment+=fine.pigment*(.55*fineWeight);
      relief+=orthogonalDetail(n,p,st,fine.slope)*((.62+.16*closeDetail)*fineWeight);
      data.cavity*=mix(1.,fine.cavity,fineWeight);
      data.rough+=closeDetail*(.075*depth+.31*(fine.rough-.76));
    }
    influence=k==18?.43:.92;gain=.88;pocket=.73;
  }else{
    float layer=7.;
    vec2 tex=st*.393;
    if(k==1){layer=2.;tex=st*masonryScale(k);influence=.82;gain=1.36;pocket=.66;}
    else if(k==23){layer=0.;tex=st*masonryScale(k);influence=.601;gain=1.176;pocket=.76;}
    else if(k==39){layer=1.;tex=st*masonryScale(k);influence=.69;gain=1.17;pocket=.67;}
    else if(k==4){layer=13.;tex=st*masonryScale(k);influence=.92;gain=1.21;pocket=.75;}
    else if(k==5){layer=8.;tex=st*.47619;influence=1.28;gain=1.89;pocket=.8;}
    else if(k==13||k==32){
      layer=12.;tex=uv*vec2(1.41,1.21);
      influence=.22;gain=.33;pocket=.18;
    }
    else if(k==2||k==46){
      layer=k==46?3.:15.;
      tex=k==46?uv.yx:uv*1.66667;
      influence=k==46?.61:.841;gain=k==46?.899:1.34;pocket=.58;
    }else if(k==21){
      layer=4.;tex=uv*vec2(.748,.529);influence=1.04;gain=1.29;pocket=.76;
    }else if(lawn){
      layer=5.;tex=st*.29;influence=.9;gain=.91;pocket=.58;
    }else if(k==6||k==37||k==50){
      layer=12.;tex=st*.51;influence=.392;gain=.237;pocket=.22;
    }else if(k==7||k==47||k==25){
      layer=9.;tex=st*.672;gain=k==25?.405:.235;influence=k==25?.367:.249;pocket=.26;
    }else if(k==3||k==22||k==33){
      layer=7.;tex=st;influence=.51;gain=.65;pocket=.20;
    }else if(k==44||k==49||k==45){
      layer=10.;tex=st*(k==45?.941:.65);influence=k==45?.18:.63;gain=k==45?.18:.632;pocket=.44;
    }else if(k==48){
      layer=11.;tex=st*masonryScale(k);influence=.94;gain=.81;pocket=.51;
    }else if(k==0){
      float redness=c.r-max(c.g,c.b);
      if(redness>.102){layer=3.;tex=st.yx*vec2(.42,1.02);influence=.68;gain=1.57;}
      else if(dot(c,vec3(.3,.6,.1))<.43){layer=9.;tex=st*.58;influence=.48;gain=.58;}
      else if(top){layer=10.;tex=st*.247;influence=.54;gain=.54;}
      else {layer=11.;tex=st*.473;influence=.61;gain=.65;}
    }
    vec3 bevel=vec3(0.);
    bool roof=k==6||k==37||k==50;
    bool fitted=k==1||k==4||k==23||k==39||k==48||roof;
    if(fitted&&features>0.&&mirrorPass<.5&&viewMode<.5){
      data=fittedSurface(k,p,n,uv,tex,layer,dist,closeDetail,bevel);
    }else data=survey(tex,layer);
    relief=orthogonalDetail(n,p,tex,data.slope)+bevel;
    if(k==49&&softCel>0.){
      // Hand-cut marble slabs carry the original vein layer and an
      // independent mottled grain. Keep the reflected surface simple.
      influence+=.607*softCel;
      gain+=.579*softCel;
      pocket+=.331*softCel;
      if(mirrorPass<.5&&artSurface>.001){
        vec2 face=mat2(.886,.464,-.464,.886)*st*.422+vec2(.283,.11);
        Relief pits=survey(face,12.);
        float load=softCel*artSurface*(1.-smoothstep(5.,39.,dist/detailZoom));
        data.pigment+=pits.pigment*(.63*load);
        data.cavity*=1.-.34*load*(1.-pits.cavity);
        relief+=orthogonalDetail(n,p,face,pits.slope)*(.63*load);
      }
    }
    if(k==2||k==46){
      influence+=softCel*(k==2?.311:.468);
      gain+=softCel*.332;
    }
#ifdef LITE_BUILD
    // One calibrated scan carries colour, occlusion, normal and roughness.
    // Keep the asphalt's roughness remap at the neutral grit value.
    if(k==5)data.rough=clamp(data.rough*.81+.127,.42,.965);
#else
    if(pores>0.&&(k==1||k==23||k==39||k==49)){
      Relief close=survey(st*.697+vec2(.26,.17),12.);
      relief+=orthogonalDetail(n,p,st,close.slope)*((.102+.065*closeDetail)*pores);
      data.pigment+=close.pigment*(.28*pores);
      data.rough=mix(data.rough,clamp(data.rough+(close.rough-.77)*.53,.13,.93),pores);
    }
    if(k==5){
      float gritTone=0.;
      if(pores>0.){
        Relief grit=survey(st*.159,11.);
        data.pigment+=grit.pigment*(.29*pores);
        relief+=orthogonalDetail(n,p,st,grit.slope)*((.18+.084*closeDetail)*pores);
        gritTone=grit.pigment.x*.22*pores;
      }
      data.rough=clamp(data.rough*.81+.127+gritTone,.42,.965);
    }
#endif
    if(k==26){
      // Vulcanised rubber has no lacquer lobe. A fine matte grain keeps
      // tyres distinct from the polished trim immediately beside them.
      data.rough=.853+.07*data.rough;
      influence=.145;gain=.257;pocket=.19;
    }
#ifndef LITE_BUILD
    if(pores>0.&&(k==6||k==45||k==46||k==47||k==7)){
      // Modulate brushed bronze and enamel by actual world-space grain.
      // Attenuating before Nyquist prevents sparks on distant ornament.
      bool metal=k==7||k==47;
      vec2 polish=metal?st*vec2(.89,6.43):st*2.311;
      float visibility=pores*(1.-smoothstep(.012,.179,max(fwidth(polish.x),fwidth(polish.y))));
      Relief brush=survey(polish,metal?9.:12.);
      relief+=orthogonalDetail(n,p,polish,brush.slope)*visibility*(metal?.197:.092);
      data.rough+=visibility*clamp(brush.pigment.x*.154,-.045,.051);
    }
    // Different scales prevent the same mineral veins and wood fibres
    // from repeating in lockstep across an entire arcade.
    if(pores>0.&&(k==2||k==46||k==49||k==44||k==3||k==22||k==33)){
      bool wood=k==2||k==46;
      vec2 secondary=wood?tex*vec2(.723,1.633)+vec2(.391,.011):
        mat2(.871,-.491,.491,.871)*st*1.46+vec2(.45,.39);
      Relief grain=survey(secondary,wood?15.:7.);
      float weight=pores*(wood?.219:.268);
      data.pigment+=grain.pigment*weight;
      relief+=orthogonalDetail(n,p,secondary,grain.slope)*weight;
      data.rough=mix(data.rough,clamp(data.rough+dot(grain.pigment,vec3(.11)),.096,.987),pores);
    }
    // Raking light catches short pores on lime and fired clay, longer
    // scratches following wooden fibres and the brushing of metal. Sample
    // only the normal/roughness array and suppress subpixel scratches.
    bool timber=k==2||k==46;
    bool brushed=k==7||k==25||k==47;
    if(pores>0.&&artQuality>0.&&features>0.&&mirrorPass<.5&&viewMode<.5&&
       (roof||timber||brushed||k==3||k==22||k==33||k==45)){
      vec2 grainUV=timber?uv*vec2(7.41,1.83):brushed?st*vec2(1.71,13.84):st*3.73;
      vec2 dx=dFdx(grainUV),dy=dFdy(grainUV);
      float amount=pores*closeDetail*(1.-smoothstep(.006,.032,max(length(dx),length(dy))));
      float index=timber?15.:brushed?9.:12.;
      float mean=timber?.60:brushed?.38:.76;
      vec3 pore=vec3(.50196,.50196,mean);
      if(amount>0.)pore=textureGrad(normals,vec3(grainUV,index),dx,dy).xyz;
      float slope=timber?.44:brushed?.31:.12;
      relief+=orthogonalDetail(n,p,grainUV,(pore.xy-.50196)*2.)*amount*slope;
      data.rough+=amount*(pore.z-mean)*(brushed?.31:.44);
    }
#endif
  }
  float albedo=dot(data.pigment,vec3(.26,.64,.10));
  vec3 tuned=mix(vec3(albedo),data.pigment,escarpment?.39:lawn?.72:.37);
  float macro=wind((p.xz+p.y*.57)*.178)-.5;
  patina=albedo+.22*macro;
  influence*=mix(1.,profile.x*(.37+.92*artSurface),artMix);
  gain*=mix(1.,profile.y*(.30+.98*artSurface),artMix);
  // Clear the small marks before the structural bevels disappear. The
  // gradient fades in projected metres, so a zoomed view holds its details.
  float mid=smoothstep(7.,41.,dist/detailZoom);
  float planes=1.-(.78*drafted+.51*film+.61*softCel)*mid;
  float wall=(k==3||k==22||k==33)?1.:0.;
  influence*=planes*(1.-wall*(.21*drafted+.54*film+.54*softCel));
  gain*=planes*(1.-wall*(.28*drafted+.61*film+.48*softCel));
  pocket*=mix(1.,.53+.66*artSurface,artMix)*(1.-mid*(.68*drafted+.45*film));
  patina*=planes;
  c*=clamp(1.+influence*fade*(tuned+macro*(lawn?.52:.112)),vec3(.24),vec3(1.50));
  cavity=mix(1.,data.cavity,fade*pocket);
  rough=mix(rough,data.rough,fade);
  if(k==46)rough=mix(.284,.536,rough);
  if(k==25)rough=.30+rough*.46;
  if(k==7||k==47)rough=clamp(rough+patina*.138,.16,.75);
  if(k==13||k==32)rough=.856;
  relief-=n*dot(n,relief);
  // Limit the normal's tilt on sharp relief. Suppress the very finest
  // component once it is smaller than a pixel, leaving the pigment intact.
  vec3 detail=relief*fade*gain;
  float variance=dot(dFdx(detail),dFdx(detail))+dot(dFdy(detail),dFdy(detail));
  // The colour map and the roughness scan are registered. Soften worn
  // high points without turning the dark grain itself into a mirror.
  float cutStone=k==1||k==4||k==23||k==39||k==48||k==49?1.:0.;
  float polish=k==45||k==46||k==7||k==47?1.:0.;
  float tooth=smoothstep(.006,.136,dot(detail,detail));
  float wear=(.055*cutStone+.032*polish)*(.72*tooth-.34-.46*clamp(albedo,-.5,.5));
  float micro=wear+.041*(1.-data.cavity)+min(.069,.088*variance);
  rough=mix(rough,clamp(rough+fade*(profile.z+artSurface*micro),.135,.97),artMix);
  if(natural>0.){
    // The atlas holds relative finish measurements. Match the dry baseline
    // of each family before the common wear and moisture layers are added.
    float calibrated=rough;
    if(k==1)calibrated=.49+.68*(rough-.39);
    else if(k==23||k==39)calibrated=.73+.83*(rough-(k==23?.52:.44));
    else if(k==4||k==48)calibrated=.77+.77*(rough-.72);
    else if(k==46)calibrated=.255+1.62*(rough-.375);
    else if(k==2)calibrated=.58+.82*(rough-.6);
    else if(k==45)calibrated=.245+.63*(rough-.76);
    else if(k==7||k==47)calibrated=(k==7?.19:.43)+1.12*(rough-.38);
    rough=mix(rough,clamp(calibrated,.105,.956),natural*fade);
  }
  float slopeLimit=inversesqrt(1.+.22*dot(detail,detail)+min(.68,variance*.719));
  n=normalize(n+detail*slopeLimit);
}

// A single prefiltered site probe is shared by both lobes at intermediate
// strength. Distant lower-resolution silhouettes fall back to the sky.
vec3 mineralEnvironment(vec3 pos,vec3 refl,float rough,float distant,float coat,float metal){
  float level=smoothstep(-.18-rough*.41,.33+rough*.31,refl.y);
  vec3 top=skyGradient(sqrt(max(.0,refl.y)));
  vec3 env=mix(vec3(.38,.327,.26)*ambientTint,top,level);
#ifdef LITE_BUILD
  // Blend distant metalwork back into the same sky used for matte
  // surfaces. Close lacquer and car paint still use local reflections.
  float reflectionMix=artMirror>0.?envMix*(1.-smoothstep(.0,.54,distant)):0.;
  if((coat>.5||metal>.06)&&reflectionMix>.0){
    vec3 local=siteRadiance(pos,refl,.65+rough*rough*13.);
    env=mix(env,local*(1.18+.12*metal),reflectionMix*.86);
  }
#else
  if((coat>.5||metal>.06)&&envMix>.0&&artMirror>0.){
    vec3 local=siteRadiance(pos,refl,.65+rough*rough*13.);
    env=mix(env,local*(1.18+.12*metal),envMix*.86);
  }
#endif
  return env;
}

// Neutral path for style strength zero. Preserve the common baseline and
// allow intermediate strength without a second panorama lookup.
vec3 neutralLobes(int k,vec3 c,vec3 n,vec3 view,float rough,float sun,float sky,float ao,
                  float metal,float coat,float distant,float nv,float nl,vec3 refl,vec3 env){
#ifdef COMPACT_BUILD
  // In shade the direct GGX lobe and the two lacquer streaks are zero.
  // The rough sky lobe and local environment remain visible in shadow.
  vec3 f0=mix(vec3(.031+.018*coat),c*c,metal);
  vec3 beam=vec3(0.);
  float nh=0.;
  if(sun>0.&&(nl>0.||coat>.5)){
    vec3 h=mineralHalfVector(view);
    nh=clamp(dot(n,h),0.,1.);
    float vh=clamp(dot(view,h),0.,1.);
    float r2=rough*rough,aa=r2*r2;
    float l=nh*nh*(aa-1.)+1.;
    float d=aa/(3.141593*l*l);
    float v=.5/max(.0001,mix(2.*nl*nv,nl+nv,r2));
    vec3 f=f0+(1.-f0)*fifth(1.-vh);
    float limit=k==1||k==23||k==39||k==5?.71:mix(2.96,.84,distant);
    beam=min(vec3(limit),d*v*f*nl)*highTint*highTint*sun;
  }
#else
  vec3 h=mineralHalfVector(view);
  float nh=clamp(dot(n,h),0.,1.),vh=clamp(dot(view,h),0.,1.);
  vec3 f0=mix(vec3(.031+.018*coat),c*c,metal);
  float aa=rough*rough*rough*rough;
  float l=nh*nh*(aa-1.)+1.;
  float d=aa/(3.141593*l*l);
#ifdef LITE_BUILD
  // Fast correlated Smith visibility. Retain the GGX distribution,
  // Fresnel, material roughness, and the normal variance at the horizon.
  float v=.5/max(.0001,mix(2.*nl*nv,nl+nv,rough*rough));
#else
  float v=.5/max(.0001,nl*sqrt(nv*nv*(1.-aa)+aa)+nv*sqrt(nl*nl*(1.-aa)+aa));
#endif
  vec3 f=f0+(1.-f0)*fifth(1.-vh);
  float limit=k==1||k==23||k==39||k==5?.71:mix(2.96,.84,distant);
  vec3 beam=min(vec3(limit),d*v*f*nl)*highTint*highTint*sun;
#endif
  float fresnel=fifth(1.-nv);
  vec3 envF=mix(f0,max(f0,vec3(1.-rough)),fresnel);
  vec3 ambient=envF*env*env*(1.-rough*.69)*sky*ao;
  // A transparent coat over glazes and lacquer carries a neutral sky
  // reflection on top of the tinted, rougher base material.
  vec3 varnish=vec3(0.);
  if(coat>.5){
    float polish=(.047+.37*fresnel)*smoothstep(-.3,.47,refl.y)*ao;
    float skyBand=exp(-abs(refl.y-.213)*11.);
    vec3 cap=skyGradient(smoothstep(.015,.923,refl.y));
    varnish=(cap*cap*.65+skyBand*vec3(.225,.253,.286))*polish*sky;
#ifdef COMPACT_BUILD
    if(sun>0.){
#endif
    float power=mix(198.,61.,distant);
    float streak=pow(nh,power)*power/198.+.22*pow(nh,36.);
    varnish+=highTint*highTint*streak*sun*(.17+.31*metal);
#ifdef COMPACT_BUILD
    }
#endif
    // A curved reflection from the broad sky strip defines the silhouette
    // even when the very narrow solar glint misses the camera.
    float fringe=smoothstep(.31,.496,refl.y)*(1.-smoothstep(.532,.878,refl.y));
    varnish+=mix(vec3(.027,.041,.062),vec3(.067,.052,.031),metal)*
      fringe*(.33+.67*fresnel)*sky*ao*(1.-.6*night)*(1.-.57*cloudCover);
  }
  return beam*(.86+metal*.7)+ambient+varnish;
}

// The pillar's long reflected strip follows its azimuth. A conventional
// half-vector point highlight vanishes on a vertical cylinder at high sun.
vec3 enamelBands(int k,vec3 c,vec3 n,vec3 view,vec3 refl,float nv,float rough,float sun,
                 float exposure,float distant,float variance,vec3 env){
  bool brass=k==7||k==47;
  bool fired=k==6||k==37||k==50||k==45;
  bool lacquer=k==46||(k==2&&c.r-c.g>.115);
  bool polished=brass||fired||lacquer||k==25;
  float edge=(1.-nv)*(1.-nv);
  float skyBand=smoothstep(-.23,.21,refl.y);
  if(!polished){
    float satin=clamp(.85-rough,.0,.52);
    return vec3(.033,.051,.078)*(satin*(.12+edge)*skyBand*exposure);
  }
  vec3 l=view+sunDir;
  vec3 h=l*inversesqrt(max(dot(l,l),.00001));
  float nh=max(.0,dot(n,h));
  vec2 axis=l.xz*inversesqrt(max(dot(l.xz,l.xz),.00001));
  float vertical=1.-smoothstep(.02,.31,abs(n.y));
  float shape=mix(nh,max(0.,dot(n.xz,axis)),vertical*.965);
  float width=(brass?.005:lacquer?.015:.023)*(1.+.38*rough-.29*wetness*exposure);
  float blur=.0024+variance*.79+.022*distant;
  float broad=smoothstep(1.-width*6.-blur,1.-width*2.1,shape);
  float glint=smoothstep(1.-width-blur,1.-width*.08+blur,shape);
  float range=(1.-.56*distant)/(1.+variance*48.);
  float skyLine=1.-smoothstep(.016,.053+blur*3.,abs(refl.y-.264));
  float roll=smoothstep(.135,.21,refl.y)*(1.-smoothstep(.47,.56,refl.y));
  float window=smoothstep(.68,.808,1.-nv)*(1.-smoothstep(.937,.99,1.-nv));
  float reflected=roll*.09+skyLine*.117+window*.092;
  vec3 pale=brass?vec3(1.,.695,.265):vec3(.76,.89,1.);
  vec3 top=mix(pale*.072,env*env,brass?.37:fired?.043:.098);
  vec3 trim=(top*(.12+.49*edge+.31*skyBand)+pale*reflected*(brass?1.:.41))*exposure*(1.-.68*night);
  float energy=(brass?.83:lacquer?.37:.226)*sun*(.4+.6*smoothstep(.0,.33,dot(n,sunDir)));
  return trim+highTint*highTint*pale*((.189*broad+.794*glint)*range*energy);
}

// A broad shoulder and a tiny solar core. Both disappear the instant the
// receiving point enters structural shadow and dim with the same cloud mask.
vec3 cinemaGlints(int k,vec3 c,vec3 refl,float nv,float rough,float sun,float exposure,
                  float variance,float metal,vec3 env){
  bool tiled=k==6||k==37||k==50||k==45;
  float finish=clamp(1.-rough,.0,1.);
  float edge=(1.-nv)*(1.-nv);
  float reflectivity=clamp(metal+(tiled?.385:k==46?.457:.048)+.26*wetness*finish,.0,1.);
  float alignment=max(0.,dot(refl,sunDir));
  float width=.0024+rough*rough*.048+variance;
  float shoulder=smoothstep(1.-width*9.-.058,1.-width*.76,alignment);
  float core=smoothstep(1.-width,1.,alignment);
  float focus=finish*finish/(1.+variance*31.);
  float key=(.376*shoulder+2.8*core)*focus*sun;
  vec3 dye=mix(vec3(1.),max(vec3(.18),c),metal*.68);
  vec3 glint=highTint*highTint*(key*reflectivity)*dye;
  vec3 air=env*env*(.042+.41*metal+edge*.345);
  return glint+air*(.165+.79*reflectivity)*exposure*(.43+.61*finish);
}

// Linear reflected radiance. The diffuse share is applied once by the
// caller. A glaze replaces the rough interface instead of adding a second
// white reflection, and copper oxide gives way to a diffuse substrate.
vec3 measuredLobes(int k,vec3 c,vec3 n,vec3 view,float rough,float sun,float exposure,
                   float metal,float distant,float nv,float nl,vec3 env){
  bool fired=k==6||k==37||k==50||k==45||k==46;
  bool stone=k==1||k==23||k==39||k==5||k==4||k==11||k==48||k==49;
  float film=stone?wetness*(1.-smoothstep(.24,.48,rough)):0.;
  vec3 f0=vec3(mix(fired?.049:.038,.021,film));
  if(metal>.0){
    vec3 base=min(mineralLinear(c),vec3(.995));
    if(k==7)base=mix(base,vec3(.986,.738,.291),.61);
    else if(k==47)base=mix(base,vec3(.774,.418,.226),metal*.57);
    f0=mix(f0,base,metal);
  }
  float alpha=rough*rough;
  float gg=alpha*alpha;
  float fresnel=fifth(1.-nv);
  vec3 envF=f0+(max(vec3(1.-rough),f0)-f0)*fresnel;
  // Energy scattered below the local horizon grows with roughness. Only
  // this indirect contribution is affected by the baked ambient cavity.
  vec3 reflected=mineralLinear(env)*envF*(1.-.567*alpha)*exposure;
  if(sun<=.0||nl<=.0)return reflected;
  vec3 h=mineralHalfVector(view);
  float nh=clamp(dot(n,h),0.,1.),vh=clamp(dot(view,h),0.,1.);
  float slope=nh*nh*(gg-1.)+1.;
  float d=gg/(3.14159265*slope*slope);
#ifdef LITE_BUILD
  float v=.5/max(.0001,mix(2.*nl*nv,nl+nv,alpha));
#else
  float v=.5/max(.0001,nl*sqrt(nv*nv*(1.-gg)+gg)+nv*sqrt(nl*nl*(1.-gg)+gg));
#endif
  vec3 f=f0+(1.-f0)*fifth(1.-vh);
  // The incoming palette is calibrated to a diffuse white reference.
  // Bound only the narrow, sub-pixel part of the solar image.
  float limit=stone?mix(.95,1.94,film):mix(3.18,1.04,distant);
  vec3 beam=min(vec3(limit),f*(3.14159265*d*v*nl));
  return reflected+beam*mineralLinear(highTint)*sun;
}

vec3 specularResponse(int k,vec3 pos,vec3 c,vec3 n,vec3 view,float rough,float sun,float sky,float ao){
  float metal=k==7?.836:k==47?.89:k==25?.33:k==40?.407:k==49?.094:.0;
  float coat=(k==40||k==7||k==46||k==45||k==47)?1.:0.;
  float distant=smoothstep(39.,139.,distance(cameraPosition,pos)/detailZoom);
  vec3 dx=dFdx(n),dy=dFdy(n);
  float variance=min(.105,.084*(dot(dx,dx)+dot(dy,dy)));
  float nv=clamp(dot(n,view),.02,1.),nl=max(0.,dot(n,sunDir));
  float legacy=clamp(sqrt(rough*rough*(1.-.457*coat)+variance),.187+.182*distant,.95);
  float measured=clamp(sqrt(rough*rough+variance),.165+.225*distant,.975);
  float strength=k==40?0.:artMix;
  vec3 refl=reflect(-view,n);
  float weight=k==40?0.:artWeight(5.);
  float conductor=mix(metal,mineralMetal(k,c),weight);
  vec3 env=mineralEnvironment(pos,refl,mix(legacy,measured,weight),distant,coat,conductor);
  vec3 original=vec3(0.);
  if(strength<1.)original=neutralLobes(k,c,n,view,legacy,sun,sky,ao,metal,coat,distant,nv,nl,refl,env);
  if(strength<=0.)return original;
  vec3 result=vec3(0.);
  if(artStyle<.5)result=enamelBands(k,c,n,view,refl,nv,measured,sun,sky*ao,distant,variance,env);
  else if(artStyle==2.)result=cinemaGlints(k,c,refl,nv,measured,sun,sky*ao,variance,metal,env);
  else if(artStyle==5.)result=measuredLobes(k,c,n,view,measured,sun,sky*ao,conductor,distant,nv,nl,env);
  return mix(original,result,strength);
}
