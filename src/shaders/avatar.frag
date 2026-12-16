#include <portrait_style>
uniform float part;
uniform vec4 clothDye;
uniform vec4 bagDye;
uniform float soakedCloth;
uniform float opacity;
uniform vec3 gaze;
uniform vec3 rightDir;
uniform vec2 lipPose;
uniform float eyeMode;
varying vec3 vN;
varying vec3 vWorld;
varying vec2 vUV;
varying vec3 localP;
varying vec3 vFibre;
varying vec2 vRelief;
varying float strength;
varying float threadSize;
varying vec3 vPigment;
varying vec4 vDetail;
flat varying int vRegion;

// The 27 sculpt regions stay constant within each triangle, across all
// wardrobe dyes and poses. Only the clasp/strap material needs a submask.
int springMaterial(int region,vec4 controls){
  if(region==1)return psFace;
  if(region<=7)return psEye;
  if(region==8)return psHair;
  if(region==9)return psLens;
  if(region==12||region==14||region==22)return psSkin;
  if(region==15)return psKnit;
  if((region==24||region==25)&&controls.w>.5)return psMetal;
  if(region==20||region==25)return psSilk;
  if(region==23||region==24||region==26)return psLeather;
  return psCloth;
}

// Pigments in the mesh are display values. The painter mixed the shadow
// colours before applying the display curve, approximated here in light.
vec3 springTint(vec3 a,vec3 b,float t){
  return sqrt(mix(a*a,b*b,clamp(t,0.,1.)));
}
float springLip(float u,float side){
  // The same stroke has a short front portion and two longer side arcs.
  // Only the arc facing the viewer opens out as the head turns.
  float x=abs(u),lat=abs(side);
  float nearSide=smoothstep(-.17,.17,u*side);
  float f=smoothstep(.466,.988,lat);
  float endPoint=8.24+15.76*pow(f,3.12);
  float startPoint=1.18+8.96*smoothstep(.723,.99,lat);
  float visible=smoothstep(-.32,.77,x-startPoint)*smoothstep(-.41,1.51,endPoint-x);
  float farEnd=mix(8.35,4.49,smoothstep(.32,.887,lat));
  float other=smoothstep(-.3,1.65,farEnd-x)*(1.-smoothstep(.759,.924,lat));
  return mix(other,visible,nearSide);
}

vec3 springGarment(vec3 c,int region){
  // Fold distances are in the sculpt's drawing coordinates. Reconstruct
  // the three masks per fragment so a thin seam can cross a large triangle.
  if((region==16||region==17)&&vDetail.w>.5){
    vec3 fold=vec3(vUV*480.-48.,vDetail.z*40.-8.);
    vec3 aa=min(vec3(3.),fwidth(fold)*.36);
    float dark=.66*(1.-smoothstep(-.93-aa.x,.73+aa.x,fold.x));
    // Fold.x contains the former diagonal strap contact baked into the
    // smock. Keep the collar, seams, front and the real-time strap shadow.
    if(region==16&&localP.z<-.025){
      float oldRun=abs(localP.x-.055+.62*(localP.y-1.006));
      dark*=1.-(1.-smoothstep(.028,.051,oldRun))*smoothstep(.856,.912,localP.y)
        *(1.-smoothstep(1.217,1.239,localP.y));
    }
    float soft=.39*(1.-smoothstep(-.62-aa.y,.95+aa.y,fold.y));
    float line=.33*(1.-smoothstep(-1.3-aa.z,.97+aa.z,fold.z));
    c*=mix(vec3(1.),vec3(.885,.779,.824),soft);
    c=springTint(c,vec3(.827,.475,.565),dark);
    c*=mix(vec3(1.),vec3(.828,.761,.797),line);
  }
  bool bag=region>=23&&region<=25;
  vec4 dye=bag?bagDye:clothDye;
  if(dye.w<=.5||vDetail.x<.5)return c;
  vec3 ink=dye.rgb;
  float lum=portraitLuma(c);
  float seam=0.;
  if(!bag){
    bool skirt=region==19;
    bool sleeve=region==17;
    vec2 panel=vec2(localP.x+.45*localP.z,localP.y);
    if(dye.w<1.5){
      if(region==16)ink=mix(ink,vec3(.92,.958,.991),.76);
      if(skirt)seam=1.-smoothstep(.0028,.0055,abs(abs(panel.y-.696)-.010));
      if(sleeve)seam=.58*(1.-smoothstep(.0027,.0051,abs(abs(localP.x)-.383)));
    }else if(dye.w<2.5){
      vec2 cell=abs(fract(panel*19.)-.5);
      vec2 span=fwidth(panel*19.);
      float aa=clamp(span.x+span.y,.024,.24);
      seam=(skirt?.65:.29)*smoothstep(.412-aa,.455+aa,max(cell.x,cell.y));
      seam*=1.-smoothstep(.52,1.1,max(span.x,span.y));
      if(skirt)ink*=.76;
    }else{
      float q=abs(abs(localP.x)-.065)-.61*(localP.y-1.119);
      if(region==16)seam=1.-smoothstep(.003,.009,abs(q));
      if(sleeve)ink=mix(ink,vec3(.904,.97,.977),.48);
      if(skirt)ink*=.68;
    }
    ink=mix(ink,vec3(.985,.954,.813),.84*seam);
  }
  vec3 colour=ink*(.29+.91*lum)+.142*lum*lum;
  return mix(c,colour,vDetail.x*.961);
}

void main(){
  // Tag 32 preserves the silhouette for postprocessing. Tag 36 protects
  // the halo from grading, ink, exposure changes and sky illumination.
  float avatarTag=mirrorPass<.5?32./255.:1.;
  if(mirrorPass<.5&&eyeMode>0.){
    if(eyeMode>1.5)discard;
    if(!(vRegion==17||vRegion==22||(vRegion==18&&vDetail.y>.5)))discard;
  }
  if(mirrorPass>.5&&vWorld.y<(mirrorPass>1.5?.153:-3.03))discard;
  if(opacity<.997&&hash21(floor(gl_FragCoord.xy))>opacity)discard;
#ifdef INK_ONLY
  if(strength<.026||vRegion==27)discard;
#else
  if(part==10.||vRegion==27){
    float core=smoothstep(.858,.969,portraitLuma(vPigment));
    gl_FragColor=vec4(portraitHalo(vPigment,core),mirrorPass<.5?36./255.:1.);
    return;
  }
#endif
  vec3 eyeDir=portraitUnit(cameraPosition-vWorld);
  vec3 up=cross(gaze,rightDir);
  float sideView=dot(eyeDir,rightDir);
  float lateral=abs(sideView),alt=dot(eyeDir,up);
  float forward=dot(eyeDir,gaze);
  vec3 n=portraitUnit(vN);
  selectLighting(vWorld,n);
#ifdef INK_ONLY
  if(vRegion==1){
    float lip=vDetail.x*(1.-smoothstep(.54,.912,lateral));
    float chin=vDetail.y*smoothstep(.105,.275,-alt);
    float bridge=vDetail.z*(1.-smoothstep(.872,.959,lateral));
    float tip=vDetail.w*(1.-smoothstep(.734,.81,lateral))*(1.-.432*smoothstep(.27,.62,-alt));
    if((1.-lip)*(1.-chin)*(1.-bridge)*(1.-tip)<.35)discard;
  }
  float lightEdge=smoothstep(-.31,.67,dot(n,sunDir));
  vec3 ink=mix(vec3(.114,.084,.156),vec3(.067,.051,.103),night);
  ink+=vec3(.078,.045,.054)*lightEdge*(1.-.73*night);
  vec3 accent=vPigment;
  if(vRegion==1||vRegion==12||vRegion==14||vRegion==22)ink=mix(ink,vec3(.332,.152,.218),.72-.49*night);
  if(vRegion==10||vRegion==11)ink=mix(ink,vec3(.629,.331,.238),.69-.34*night);
  ink=portraitInk(ink,accent,lightEdge)*mix(1.,1.-.363*night,artMix);
  if(artStyle>=6.){
    float exposed=smoothstep(-.114,.73,lightEdge);
    vec3 pencil=artStyle==6.?vec3(.299,.183,.242):vec3(.305,.303,.346);
    ink=mix(ink,pencil,(.31+.379*exposed)*artMix*(1.-.63*night));
  }
  vec3 substrate=vPigment*mix(vec3(.832,.787,.872),vec3(.998,.965,.934),lightEdge);
  substrate*=mix(vec3(1.),vec3(.65,.671,.812),night);
  float opacityInk=clamp(.765*strength,.09,1.);
  if(vRegion==14||vRegion==15||vRegion==18||vRegion==22)opacityInk*=.79;
  ink=mix(substrate,ink,opacityInk);
  gl_FragColor=vec4(aerial(ink,vWorld,length(cameraPosition-vWorld)),avatarTag);
#else
  vec3 c=vPigment;
  if(!gl_FrontFacing)n=-n;
  int kind=springMaterial(vRegion,vDetail);
  float rim=1.-min(1.,abs(dot(n,eyeDir)));
  float sun=dot(n,sunDir);
  vec3 patchNormal=n*.5;
  if(vRegion<=7)patchNormal=mix(patchNormal,gaze*.216+up*.045,artMix);
  vec4 field=probe(vWorld,patchNormal);
  // Use the same continuous coordinate across the two garment regions.
  float cap=0.;
  if(vRegion==16||vRegion==17){
    float x=abs(localP.x);
    cap=smoothstep(.029,.080,x)*(1.-smoothstep(.180,.248,x))
      *smoothstep(1.009,1.078,localP.y)*(1.-smoothstep(1.207,1.25,localP.y));
  }
  float cloud=sunlightAt(vWorld),shadow=occlusion(cap);
  if(vRegion<=7){
    // Pose-aware light and fringe masks supply the shape break. Attenuate
    // tiny local PCF fluctuations on skin under the broad hat.
    shadow=mix(smoothstep(.26,.95,field.x),shadow,chamberRow>=0?.8:.24);
  }
  float inLight=shadow*(.19+.81*cloud);
  float facing=dot(gaze,sunDir);
  float capWidth=.105*cap;
  float bright=smoothstep(.055-capWidth,.108+capWidth,sun)*inLight;
  float skinLight=clamp(.59*bright+.41*smoothstep(-.47,.51,sun),0.,1.);
  vec3 key=mix(highTint,vec3(1.016,1.,1.),.34);
  vec3 shade=mix(ambientTint,vec3(.881,.856,.96),.52);
  shade+=cloudCover*vec3(.039,.028,.017)*(1.-.58*night);
  vec3 lit=mix(shade,key,skinLight);
  float shine=smoothstep(.82,.96,rim);
  vec3 edgeColor=vec3(1.,.91,.72)*.19*shine*smoothstep(.25,.55,sun)*(.21+.79*inLight);
  float backLight=smoothstep(.22,.92,dot(eyeDir,-sunDir))*inLight;
  vec3 faceMasks=artStyle>=6.?vec3(vRelief,1.):vec3(0.);
  vec3 materialN=n,paintPoint=localP;
  float footprint=length(fwidth(localP)),rate=fwidth(sun);
  float scatter=1.-smoothstep(.76,.984,forward);
  if(threadSize>0.){
    // Match the area of each fine thread: reduce contrast instead of
    // dropping alternate pixels once its diameter is below one pixel.
    vec3 paper=vec3(.912,.904,.938);
    if(vRegion==8)paper=vec3(.291,.276,.376);
    if(vRegion==10||vRegion==11)paper=vec3(.965,.847,.523);
    if(vRegion==16||vRegion==17){
      paper=vec3(.985,.736,.802);
      if(clothDye.w>.5)paper=mix(paper,clothDye.rgb,.86);
    }
    if(vRegion==19)paper=vec3(.261,.314,.432);
    if(vRegion>=23&&vRegion<=25)paper=bagDye.w>.5?bagDye.rgb:vec3(.968,.836,.524);
    if(vRegion==26&&c.r>c.g+.12)paper=vec3(.935,.713,.786);
    c=springTint(paper,c,clamp(.72*threadSize,.104,1.));
  }
  if(kind==psFace){
    // Distances refer to the new eye line, jaw and fringe in head space.
    float side=dot(rightDir,sunDir);
    vec2 q=vec2(localP.x/.0991,(localP.y-1.368)/.0896);
    float fringe=(vUV.x-.5)*128.;
    float fringeAA=min(3.,.51*fwidth(fringe));
    float bangs=1.-smoothstep(-.79-fringeAA,.67+fringeAA,fringe);
    float nose=1.-smoothstep(.912,1.06,vUV.y*8.);
    c=springTint(c,vec3(.976,.875,.863),.81*nose);
    c=springTint(c,vec3(.898,.733,.718),.45*bangs);
    c=springTint(c,vec3(1.,.965,.957),.112*scatter);
    faceMasks=portraitBoundary(q,vec3(side,dot(up,sunDir),facing),footprint*11.16,-1.);
    faceMasks.y=mix(faceMasks.y,bangs,.68);
    materialN=portraitCheek(q,n,rightDir,up,gaze);
    if(artStyle==6.)paintPoint=vec3(q,side);
    float direct=clamp((.48+.52*faceMasks.x-.36*bangs)*(.65+.35*inLight),0.,1.);
    lit=mix(vec3(.956,.786,.856),vec3(1.011,.984,.961),direct)*mix(vec3(1.),vec3(.808,.833,.981),night);
    lit+=vec3(.033,.016,.002)*dusk+vec3(.041,.022,.015)*rim*rim*backLight;
    edgeColor*=.24;
  }else if(kind==psEye){
    lit=mix(vec3(1.),vec3(.94,.945,1.),night);
    edgeColor=vec3(0.);
    if(vRegion==2){
      float lid=(vUV.x-.5)*128.;
      float aa=min(3.,.42*fwidth(lid));
      vec3 blue=mix(vec3(.878,.898,.922),vec3(.796,.816,.886),vUV.y);
      c=springTint(c,blue,1.-smoothstep(-.49-aa,.48+aa,lid));
    }else if(vRegion==3||vRegion==4){
      // Iris, outer rim, pupil and white flecks are separate surfaces.
      // Keep their colour ramps. The secondary reflection only opens up
      // when the camera approaches the side of the cornea.
      vec2 iris=vUV*2.-1.;
      float aa=clamp(length(fwidth(iris))*.64,.006,.45);
      // The source stores squared distance to an oblique corneal fleck.
      // Interpolating a squared radius over a coarse triangle can erase
      // its centre. Reconstruct the ellipse from each iris' local frame.
      vec2 fleck=vec2(5.97883*iris.x*sign(localP.x)+.56316*iris.y-.84467,
                      10.47474*iris.y+1.42565);
      float curve=min(vDetail.x*6.,dot(fleck,fleck));
      float softness=min(.54,aa*2.4);
      float gloss=(1.-smoothstep(.61-softness,1.14+softness,curve))*(1.-smoothstep(.13,.34,aa));
      float grazing=smoothstep(.494,.762,lateral);
      bool ring=vDetail.y>.5;
      vec3 skyTint=vRegion==4?vec3(.627,.671,.757):ring?vec3(.596,.635,.741):vec3(.839,.89,.933);
      float bloom=(vRegion==4?.121:ring?.081:.126)*scatter;
      if(vRegion==3&&!ring){
        bloom+=.071*smoothstep(.19,.695,alt);
        c=mix(c,portraitIris(c,iris,vec2(sideView,alt),aa,inLight),.26);
      }
      c=springTint(c,vec3(.98,1.,1.),.953*gloss*grazing);
      c=springTint(c,skyTint,bloom);
    }else if(vRegion==5){
      c=springTint(c,mix(vec3(.467,.529,.635),vec3(.976,.792,.749),vDetail.x),
                   mix(.032,.228,vDetail.x)*scatter);
    }else if(vRegion==6&&vDetail.x>.5){
      float u=(vUV.x-.5)*50.;
      float coverage=springLip(u,sideView);
      if(coverage<.39)discard;
      vec3 rouge=mix(vec3(.506,.247,.282),vec3(.667,.384,.392),.44*smoothstep(13.,23.,abs(u)));
      c=mix(rouge,vec3(.765,.525,.522),.082*smoothstep(.18,.74,alt));
    }else if(vRegion==6&&localP.z>.102){
      // Tiny sculpted nose stroke. Warm it into the peach stamp so it
      // doesn't turn into a pair of dark dots under single sampling.
      c=springTint(c,vec3(.954,.736,.711),.82);
    }else if(vRegion==7)lit*=1.12;
  }else if(kind==psHair){
    // Signed crown-shadow and highlights follow the artist's lock layout.
    // The eyebrow seen through the bangs fades toward the profile.
    if(vUV.x>.001){
      vec2 arc=(vUV-.5)*320.;
      // Taper the painted lower edge along the strand. Interpolating the
      // tiny notches in the original curve alone makes the light zigzag
      // across wide triangles on the bangs.
      float t=localP.x/.0007868;
      float span=18.4+1.12*sin(.178*t)+2.43*sin(.076*t)
        -5.4*exp(-portraitSquare((t+37.)*.218))-6.6*exp(-portraitSquare((t-1.)*.174));
      float lower=mix(arc.y,arc.x-span,.71);
      vec2 aa=min(vec2(3.),fwidth(vec2(arc.x,lower))*.49);
      float band=1.-smoothstep(-1.84-aa.y,1.84+aa.y,lower);
      float hat=1.-smoothstep(-.61-aa.x,.60+aa.x,arc.x);
      c=springTint(c,vec3(.565,.545,.651),band*vDetail.x);
      c=springTint(c,vec3(.224,.212,.298),hat);
      float distanceToBrow=(vDetail.y-.5)*48.;
      float pen=min(2.,.36*fwidth(distanceToBrow));
      float brow=smoothstep(-.157-pen,.157+pen,2.*vDetail.z-abs(distanceToBrow));
      c=springTint(c,vec3(.157,.169,.227),brow*vDetail.w*smoothstep(.38,.99,forward)*.985);
    }
    if(artMix<1.){
      lit=mix(shade*.918,key,smoothstep(-.084,.021,sun)*(.424+.576*inLight));
      vec3 h=portraitUnit(eyeDir+sunDir);
      float band=dot(n,h);
      float resolved=1.-smoothstep(.0018,.013,footprint);
      float streak=cos(223.*localP.x+126.*localP.z+localP.y*9.)*resolved;
      float alignment=portraitAlong(n,portraitUnit(vFibre),h);
      float spec=1.-smoothstep(.045,.19,abs(alignment+.12+.052*streak));
      float arc=smoothstep(.175,.499,band)*(.42+.58*inLight);
      edgeColor+=vec3(.096,.09,.136)*spec*arc*(1.-.358*night);
      edgeColor+=vec3(.055,.067,.124)*rim*rim*(.34+.43*max(.0,n.y)+.23*spec);
      edgeColor+=vec3(.193,.149,.104)*backLight*smoothstep(.511,.94,rim);
    }
  }else if(kind==psSkin){
    if(vRegion==12)c=springTint(c,vec3(.835,.655,.643),.52*smoothstep(.2,.72,-alt));
    lit=mix(vec3(.962,.812,.876),key*1.012,.24+.76*skinLight);
    lit*=mix(vec3(1.),vec3(.896,.92,1.),night);
    edgeColor*=.49;
  }else{
    c=springGarment(c,vRegion);
    lit=mix(shade,key,bright*.823+.177*skinLight);
    if(artMix<1.){
      float satin=pow(max(0.,dot(n,portraitUnit(eyeDir+sunDir))),kind==psMetal?59.:26.);
      edgeColor+=highTint*inLight*satin*(kind==psMetal?.284:kind==psLeather?.096:.023);
      edgeColor+=vec3(.048,.05,.059)*pow(rim,3.3)*(.34+.66*skinLight);
      edgeColor+=vec3(.113,.096,.076)*smoothstep(.56,.957,rim)*backLight;
      lit*=.957+.060*smoothstep(-.48,.81,sun);
    }
  }
  vec3 outputColor=c*lit+edgeColor;
  outputColor=portraitMaterial(kind,outputColor,c,materialN,eyeDir,vFibre,paintPoint,
    footprint,rate,faceMasks,shadow*cloud,field);
  // The hem holds water longer than the shoulders. Model coordinates keep
  // the drying edge attached to the garment through turns and stair steps.
  if(soakedCloth>0.&&vRegion>=16&&vRegion<=20){
    float film=smoothstep(.0,.52,soakedCloth-.42*smoothstep(.64,1.26,localP.y));
    outputColor*=1.-film*.147;
    outputColor+=vec3(.022,.029,.036)*film*rim*rim*(.32+.68*inLight);
  }
  if(kind==psFace){
    // The two lip strokes are 0.3–0.85 mm wide. Cover the gap between
    // samples when their projection becomes subpixel. The actual sculpt
    // handles close-ups, profiles and the open mouth.
    float px=max(.00012,fwidth(localP.y));
    float gate=smoothstep(.00048,.00105,px)*smoothstep(.69,.916,forward)
      *smoothstep(.069,.083,localP.z)*(1.-smoothstep(.019,.152,lipPose.x));
    float x=abs(localP.x);
    float base=1.31065+.00024*smoothstep(.0007,.0022,x)-.00076*smoothstep(.0024,.0075,x);
    float change=lipPose.y*mix(-.00052,.0031,smoothstep(.0004,.0078,x));
    float height=abs(localP.y-base-change);
    float w=.66*px;
    float sides=1.-smoothstep(.0066-w,.0073+w,x);
    float mask=1.-smoothstep(.00033-w,.00042+w,height);
    float coverage=sides*mask*min(.96,.00155/px)*gate;
    vec3 lip=mix(vec3(.506,.247,.282),vec3(.288,.164,.204),night);
    outputColor=mix(outputColor,lip,coverage);
  }
  float support=(vRegion==1||vRegion>=8)?1.-artWeight(5.):1.;
  if(artStyle>=6.)support*=1.-artMix;
  outputColor*=mix(vec3(1.),vec3(.887,.915,.966),rain*support);
  float shadeFactor=(1.-field.r)*(.086+.16*night)*(1.-.62*inLight);
  outputColor*=1.-shadeFactor*support;
  vec3 bounce=vec3(1.,.545,.265)*support*min(field.a,1.)*(.087+.354*night+.19*dusk);
  if(vRegion<=7)bounce*=.58;
  outputColor+=c*bounce*(.68+.32*rim);
  if(vRegion>=8)outputColor+=bounce*rim*rim*.21;
  float reflected=smoothstep(-.35,.17,field.r)*(1.-.852*night);
  vec3 ground=mix(vec3(.044,.046,.057),vec3(.067,.036,.026),.5+.5*field.b);
  outputColor+=c*ground*max(0.,-n.y)*reflected*(1.-.6*inLight)*support;
  outputColor=interiorFinish(portraitFinish(outputColor),n,eyeDir,0.,false);
  if((patrolCount>0||patrolWash.w>0.)&&chamberRow<0&&viewMode<.5)
    outputColor+=patrolSpill(vWorld,n,eyeDir,c,.035,0.)*(vRegion<=7?.31:.78);
  gl_FragColor=vec4(aerial(outputColor,vWorld,length(cameraPosition-vWorld)),avatarTag);
#endif
}
