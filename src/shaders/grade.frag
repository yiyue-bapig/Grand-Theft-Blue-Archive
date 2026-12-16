uniform sampler2D frame;
uniform sampler2D bloom;
uniform sampler2D glow;
uniform float bloomGain;
uniform float rain;
uniform float cloudCover;
uniform float mist;
uniform float grade;
uniform float artInspect;
uniform float aaMode;
uniform float motionScale;
uniform float wetness;
uniform mat4 cameraWorld;
uniform vec4 burstLight;
uniform vec3 subject;
uniform vec3 soleL;
uniform vec3 soleR;
uniform float stance;
uniform float roomEnclosure;
uniform sampler2D depthMap;
uniform sampler2D ambient;
uniform sampler2D sunlight;
uniform float exposure;
uniform vec2 pixel;
uniform vec2 tangent;
uniform float nearClip;
uniform float farClip;
uniform float night;
uniform float dusk;
uniform float ortho;
uniform float subtle;
uniform float edgePower;
uniform float fullFx;
uniform vec3 sunPoint;
uniform float focusPlane;
uniform float aperture;
uniform float frameTime;
varying vec2 vUv;
flat in float solarVisibility;
float decodeDepth(float z){
  return mix(nearClip*farClip/(farClip-z*(farClip-nearClip)),mix(nearClip,farClip,z),ortho);
}
float linearDepth(vec2 p){
  return decodeDepth(textureLod(depthMap,p,0.).r);
}
float luma(vec3 c){return dot(c,vec3(.27,.62,.11));}
#include <finish_style>
vec3 scattering(vec2 uv,float z){
  vec4 sum=vec4(0.);
  float gate=z/(z+10.);
#ifdef COMPACT_BUILD
  // Four filtered taps reproduce the second moment of the axial kernel.
  // Cap the footprint at the former four-pixel downsample on wider tiles.
  vec2 size=vec2(textureSize(sunlight,0));
  vec2 off=.55014*min(1./size,4.*pixel);
  for(int i=-1;i<=1;i+=2)for(int j=-1;j<=1;j+=2){
    vec4 tap=textureLod(sunlight,uv+vec2(float(i),float(j))*off,0.);
    float w=1.-smoothstep(.018,.167,abs(tap.a-gate));
    sum+=vec4(tap.rgb,1.)*w;
  }
#else
  vec2 off=vec2(.923)/vec2(textureSize(sunlight,0));
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
#ifdef LITE_BUILD
    if(i!=0&&j!=0)continue;
#endif
    // A neighbouring halo fragment may already have returned. These
    // single-level targets must not require cross-fragment derivatives.
    vec4 tap=textureLod(sunlight,uv+vec2(float(i),float(j))*off,0.);
    float w=1.-smoothstep(.018,.167,abs(tap.a-gate));
    if(i==0&&j==0)w*=1.63;
    sum+=vec4(tap.rgb,1.)*w;
  }
#endif
  return sum.rgb*(.4/max(1.,sum.a));
}
// Reconstruct both AO lobes on the receiver's plane. Inverse depth is
// linear on a projected plane, so a steeply receding floor can still be
// filtered without pulling a railing, hair strand or shoe into the floor.
// Evaluate the horizontal and vertical kernels once. The bilateral part
// (depth rejection and contact weight) still uses every individual tap.
vec4 axisWeights(float base,float centre,bool low,bool fine,float nearWeight){
  vec4 offset=base+vec4(0.,1.,2.,3.)-centre;
  vec4 curve=max(vec4(0.),1.-offset*offset*(fine?.25:.44444444));
  vec4 support=low?max(vec4(0.),1.-abs(offset)):curve*curve;
  // This tent cancels alternating probe phases on a plane at subpixel
  // camera positions. Preserve the box-convolved variant on fine.
  vec4 tent=fine?.25*clamp(2.-abs(offset),0.,2.):.5*clamp(1.5-abs(offset),0.,1.);
  return mix(support,tent,nearWeight);
}
vec2 bilateral(vec2 uv,float z,vec2 slope){
  ivec2 size=textureSize(ambient,0);
  vec2 grid=uv*vec2(size)-.5;
  vec2 spacing=1./(vec2(size)*pixel);
  vec2 point=uv/pixel;
  bool low=artQuality<.25;
#ifdef COMPACT_BUILD
  bool fine=false;
#else
  bool fine=artQuality>.75;
#endif
  float closeRange=1.-smoothstep(8.,21.,z);
  int count=low&&closeRange<=0.?2:fine?4:3;
  ivec2 base=ivec2(floor(grid+(count==3?.5:0.)))-(count==2?0:1);
  vec4 wx=axisWeights(float(base.x),grid.x,low,fine,closeRange);
  vec4 wy=axisWeights(float(base.y),grid.y,low,fine,closeRange);
  float tolerance=.011+.00265*z;
  vec2 total=vec2(0.),sum=vec2(0.);
  for(int j=0;j<4;j++){
    if(j>=count)break;
    for(int i=0;i<4;i++){
      if(i>=count)break;
      ivec2 pos=base+ivec2(i,j);
      ivec2 at=clamp(pos,ivec2(0),size-1);
      float footprint=wx[i]*wy[j];
      vec4 s=texelFetch(ambient,at,0);
      float guide=dot(s.gb,vec2(65280.,255.)/65535.);
      float depth=25.*guide/max(.000012,1.-guide);
      vec2 source=floor((vec2(at)+.5)*spacing+.001)+.5;
      float error=abs(z-depth*(1.+dot(slope,source-point)));
      float w=1.-smoothstep(tolerance*.2,tolerance,error);
      // Keep contacts slightly sharper than the surrounding shelter.
      vec2 weight=w*footprint*vec2(1.,mix(.5+.5*footprint,1.,closeRange));
      total+=weight;
      sum+=weight*vec2(1.-s.r,s.a);
    }
  }
  return sum/max(vec2(.15),total);
}
// Local contrast filtering keeps hair and ceramic roof edges readable in motion.
vec3 filtered(vec2 uv,float z,vec4 sampleAt,out vec4 patchMean){
  vec3 centre=sampleAt.rgb;
  // Rotate the existing four-tap AA stencil onto the depth cross for
  // wet pigment. A diagonal tap could otherwise pick the unrelated side
  // of an occluder whose tip falls between the horizontal and vertical taps.
  float skew=1.-smoothstep(.0,.22,artWeight(4.));
  vec4 swTap,seTap,nwTap,neTap;
#ifdef COMPACT_BUILD
  // Integer endpoint stencils. Only a partial wash needs bilinear taps.
  if(skew==1.||skew==0.){
    ivec2 size=textureSize(frame,0);
    ivec2 at=ivec2(uv*vec2(size));
    ivec2 major=ivec2(1,int(skew)),minor=ivec2(-int(skew),1);
    swTap=texelFetch(frame,clamp(at-major,ivec2(0),size-1),0);
    seTap=texelFetch(frame,clamp(at-minor,ivec2(0),size-1),0);
    nwTap=texelFetch(frame,clamp(at+minor,ivec2(0),size-1),0);
    neTap=texelFetch(frame,clamp(at+major,ivec2(0),size-1),0);
  }else
#endif
  {
    vec2 major=vec2(1.,skew)*pixel,minor=vec2(-skew,1.)*pixel;
    swTap=textureLod(frame,uv-major,0.);
    seTap=textureLod(frame,uv-minor,0.);
    nwTap=textureLod(frame,uv+minor,0.);
    neTap=textureLod(frame,uv+major,0.);
  }
  vec3 sw=swTap.rgb,se=seTap.rgb,nw=nwTap.rgb,ne=neTap.rgb;
  float a=luma(sw),b=luma(se),c=luma(nw),e=luma(ne),centreY=luma(centre);
  float top=max(max(a,b),max(c,e)),bottom=min(min(a,b),min(c,e));
  float hi=max(centreY,top),lo=min(centreY,bottom);
  patchMean=vec4((sw+se+nw+ne)*.25,hi-lo);
  if(artStyle==4.&&artMix>0.){
    // Marked lettering and partial coverage also reject neighbouring paint.
    vec2 tags=max(abs(vec2(swTap.a,seTap.a)-1.),abs(vec2(nwTap.a,neTap.a)-1.));
    if(max(abs(sampleAt.a-1.),max(tags.x,tags.y))>.002)patchMean.a=1.;
  }
  if(aaMode!=1.||hi-lo<max(.042,hi*.122))return centre;
  vec2 dir=vec2((e-a)*skew+c-b,(c-b)*skew+a-e);
  float fade=1./(min(abs(dir.x),abs(dir.y))+max(.01,(a+b+c+e)*.03125));
  dir=clamp(dir*fade,-5.,5.)*pixel;
  // These targets have a single level. Explicit LOD also avoids implicit
  // derivatives when adjacent fragments take different branches.
  vec3 first=.5*(textureLod(frame,uv-dir*.16667,0.).rgb+textureLod(frame,uv+dir*.16667,0.).rgb);
  vec3 last=first*.5+.25*(textureLod(frame,uv-dir*.5,0.).rgb+textureLod(frame,uv+dir*.5,0.).rgb);
  float lastY=luma(last);
  vec3 colour=mix(centre,lastY<lo||lastY>hi?first:last,.819);
  // If one pixel is much lighter or darker than all its neighbours there
  // is no stable edge direction. Bound its contrast on the distant roofs.
  float outlier=max(centreY-top,bottom-centreY);
  float damp=smoothstep(.091,.322,outlier)*smoothstep(15.,96.,z)*(1.-ortho);
  if(artStyle>=6.&&abs(sampleAt.a-32./255.)<.0021){
    // Soften a lone pixel on a subpixel seam. Continuous outlines and
    // the bright specks in an iris have no dark outlier to reject.
    damp=max(damp,.819*artMix*smoothstep(.099,.343,bottom-centreY));
  }
  return mix(colour,patchMean.rgb,damp*.345);
}
bool playerPixel(float tag){return abs(tag-32./255.)<.0021||abs(tag-36./255.)<.00198;}
// Project a rounded occluder's solid angle onto the ground hemisphere.
// Distance softens a lifted foot and spreads its shadow continuously.
float groundLobe(vec3 delta,float r2){
  float inv=inversesqrt(dot(delta,delta)+r2);
  return r2*inv*inv*max(0.,delta.y*inv);
}
float footField(vec2 uv,float z,vec2 slope){
  vec3 ray=vec3((uv*2.-1.)*tangent,-1.);
  vec3 p=(cameraWorld*vec4(ray*z,1.)).xyz;
  vec3 offset=subject-p;
  float range2=dot(offset.xz,offset.xz);
  if(range2>=4.||abs(offset.y)>=.94)return 0.;
  // Inverse-depth differences reconstruct the same upward-facing
  // receiver as the horizon pass, without sampling the shoe's normal.
  vec2 size=2.*pixel*tangent;
  vec3 dx=vec3(size.x,0.,0.)-ray*slope.x;
  vec3 dy=vec3(0.,size.y,0.)-ray*slope.y;
  float up=(mat3(cameraWorld)*normalize(cross(dx,dy))).y;
  float floorWeight=smoothstep(.31,.71,up)*(1.-smoothstep(.49,.94,abs(offset.y)));
  if(floorWeight<=0.)return 0.;
  vec3 heel=vec3(0.,.077,0.);
  float left=groundLobe(soleL+heel-p,.0036);
  float right=groundLobe(soleR+heel-p,.0036);
  float body=groundLobe(offset+vec3(0.,.68,0.),.0361);
  return floorWeight*(1.-smoothstep(1.,4.,range2))*(body+left+right);
}
// The existing colour target carries a material ID. Never sample across a
// held object, halo, water surface or the vehicle followed by this camera.
bool motionHold(float tag){
  if(tag<.38||abs(tag-1.8125)<.066||abs(tag-254./255.)<.0018)return true;
  // Unlit background + 1/4 or 2/4 MSAA avatar coverage. The remaining
  // 3/4 and 4/4 cases fall in the low ID range above.
  return abs(tag-144./255.)<.005||abs(tag-199./255.)<.0041;
}
vec3 look(vec3 colour,vec2 uv){
  if(grade<.5||ortho>.5)return colour;
  float y=luma(colour);
  float saturation=max(colour.r,max(colour.g,colour.b))-min(colour.r,min(colour.g,colour.b));
  float gentle=1.-smoothstep(.374,.794,saturation);
  float warm=1.-step(.51,abs(grade-2.));
  float jade=1.-step(.51,abs(grade-3.));
  float gain=.078-.017*night-.032*rain-.019*cloudCover;
  colour=mix(vec3(y),colour,1.+gentle*(gain-.022*warm-.013*jade));
  // Lift the toe in moonlit alleys, with a cooler penumbra in daylight.
  // Preserve neutral whites in lettering and specular highlights.
  float shadow=1.-smoothstep(.077,.596,y);
  float shoulder=smoothstep(.388,.837,y)*(1.-smoothstep(.856,1.107,y));
  float mid=smoothstep(.066,.34,y)*(1.-smoothstep(.62,.884,y));
  float contrast=.069-.027*night+.016*jade-.012*mist;
  colour+=(y-.421)*contrast;
  colour+=mix(vec3(.012,.025,.049),vec3(.009,.017,.038),night)*shadow;
  colour+=vec3(.017,.005,-.013)*shoulder*(1.-night)*(1.-.56*cloudCover);
  colour+=vec3(.008,.016,.022)*night*mid;
  if(warm!=0.)colour+=warm*(vec3(.039,.012,-.026)*mid+vec3(.039,.018,-.019)*shoulder+vec3(.012,.002,.009)*shadow);
  if(jade!=0.)colour+=jade*(vec3(-.022,.017,.021)*mid+vec3(-.006,.018,.006)*shadow+vec3(.004,.013,.002)*shoulder);
  vec2 q=uv-.5;
  colour*=1.-dot(q,q)*(.144+.054*night);
  return colour+vec3(.004,.002,.001);
}
void main(){
  vec2 uv=vUv;
  vec4 source=textureLod(frame,uv,0.);
  // Inspection samples the scene's own display-encoded RGB. No automatic
  // exposure, detail, FXAA, contours or additional colour grade run here.
  if(artInspect>.5){
    vec3 signal=clamp(source.rgb,0.,1.);
    if(artInspect>1.5)signal=vec3(dot(signal,vec3(.2126,.7152,.0722)));
    gl_FragColor=vec4(signal,1.);
    return;
  }
  // The authored rings emit into bloom, but the core bypasses palette
  // remapping, exposure, aerial tint and the grade's highlight shoulder.
  if(abs(source.a-36./255.)<.0018||abs(source.a-42./255.)<.0018){
    gl_FragColor=vec4(source.rgb,aaMode==2.||motionScale>0.?0.:1.);
    return;
  }
  float depth=textureLod(depthMap,uv,0.).r;
  float z=decodeDepth(depth);
  float materialID=source.a;
  vec4 patchMean;
  vec3 c=filtered(uv,z,source,patchMean);
  // Reuse the outline/AO depth cross. Choose a one-sided derivative at
  // discontinuities so rails and people are not treated as the road plane.
  vec2 d=pixel*mix(clamp(.00102/pixel.y,.88,1.55),1.,smoothstep(.0,.22,artWeight(4.)));
  float l=linearDepth(uv-vec2(d.x,0.)),r=linearDepth(uv+vec2(d.x,0.));
  float b=linearDepth(uv-vec2(0.,d.y)),t=linearDepth(uv+vec2(0.,d.y));
  bool right=uv.x<d.x||(uv.x<1.-d.x&&abs(z-r)<abs(z-l));
  bool above=uv.y<d.y||(uv.y<1.-d.y&&abs(z-t)<abs(z-b));
  vec2 slope=vec2(right?z/r-1.:1.-z/l,above?z/t-1.:1.-z/b);
  slope/=max(vec2(1.),round(d/pixel));
  float coc=aperture==0.?0.:clamp(abs(1.-focusPlane/max(.2,z))*aperture,0.,6.5);
  if(coc>.69){
    float sum=1.;
    for(int j=0;j<14;j++){
      float th=float(j)*2.39996;
      vec2 off=vec2(cos(th),sin(th))*pixel*coc*sqrt(float(j+1)/14.);
      // Foreground blur accepts every tap. On the far side of the focus
      // plane the original binary gate rejects nearer occluders.
      vec2 tap=uv+off;
      if(z>focusPlane&&linearDepth(tap)<focusPlane*.83)continue;
      c+=textureLod(frame,tap,0.).rgb;
      sum+=1.;
    }
    c/=sum;
  }
  float protect=drawnDetail(materialID);
  if((fullFx>.5||artQuality<.25)&&ortho<.5&&artAO>0.&&z<152.){
    vec2 occl=bilateral(uv,z,slope);
    // The contact cylinder fits in a 2.22 m sphere. Reject distant depths
    // before reconstructing the receiver in world space.
    if(stance>.5&&abs(z-dot(cameraWorld[2].xyz,cameraWorld[3].xyz-subject))<2.24&&!playerPixel(materialID)){
      float local=footField(uv,z,slope);
      occl.x+=(1.-occl.x)*local;
    }
    float soft=contactDensity(occl,z,luma(c));
    // The skin and portrait shaders already handle local cavities.
    float portrait=1.-smoothstep(.00036,.00182,abs(materialID-11./255.));
    soft*=1.-max(portrait*(.82+.098*night),protect*(.5+.164*artMix));
    // Treat local reflections and headlamps downstream of the ambient
    // term. Preserve bright highlights and the darkest night values.
    vec3 shade=mix(vec3(.769,.718,.657),vec3(.732,.707,.765),artWeight(6.));
    shade=mix(shade,vec3(.654,.636,.605),artWeight(7.));
    float highlights=smoothstep(.806,1.14,max(c.r,max(c.g,c.b)));
    float diffuse=(.72+.28*smoothstep(.03,.21,luma(c)))*(1.-.846*highlights);
    float focus=1.-.69*smoothstep(.5,3.68,coc);
    c*=1.-shade*soft*diffuse*focus;
  }
  if(artTag!=0.&&ortho<.5){
    c=reflectedDetail(c,materialID,uv,d,z,l,r,b,t,1.-smoothstep(.17,1.3,coc));
  }
  // Reuse scene depth and the lamp receiver normal. The idle path
  // needs no additional texture samples, light passes or render targets.
  bool headlightsOn=driving>.5&&any(notEqual(lampStrength,vec4(0.)))&&z<42.;
  bool flashOn=burstLight.w>.001&&abs(dot(cameraWorld[2].xyz,cameraWorld[3].xyz-burstLight.xyz)-z)<6.;
  if((headlightsOn||flashOn)&&ortho<.5&&depth<1.){
    // The four depth taps used for contour ink also recover the receiver
    // plane. Use the side least likely to span a kerb, windscreen or railing.
    vec3 view=vec3((uv*2.-1.)*tangent,-1.);
    vec3 p=(cameraWorld*vec4(view*z,1.)).xyz;
    vec3 tx=vec3(d.x*2.*tangent.x,0.,0.);
    vec3 ty=vec3(0.,d.y*2.*tangent.y,0.);
    vec3 dx=abs(r-z)<abs(l-z)?tx*r+view*(r-z):tx*l+view*(z-l);
    vec3 dy=abs(t-z)<abs(b-z)?ty*t+view*(t-z):ty*b+view*(z-b);
    vec3 n=mat3(cameraWorld)*normalize(cross(dx,dy));
    if(flashOn){
      vec3 toward=burstLight.xyz-p;
      float d2=dot(toward,toward);
      float receiver=max(0.,dot(n,toward)*inversesqrt(.012+d2));
      float energy=max(0.,1.-d2/36.);
      float power=burstLight.w*energy*energy*receiver/(1.+.31*d2);
      c+=vec3(1.,.52,.145)*(.35+min(c,vec3(.75)))*power*(1.24+.52*night);
    }
    if(headlightsOn){
      vec3 ray=mat3(cameraWorld)*normalize(view);
      vec3 pigment=clamp(c*(1.+night*.72),.086,.931);
      float film=wetness*smoothstep(.45,.949,n.y);
      vec3 spot=vehicleIllumination(p,n,reflect(ray,n),pigment,.664-film*.424,film);
      spot=mix(spot,vec3(.973,.879,.731)*luma(spot),artWeight(7.));
      c+=spot*(.313+.641*night+.263*dusk+.117*cloudCover);
    }
  }
  vec4 delta=(vec4(l,r,b,t)-z)/max(z,.01);
  vec4 jump=abs(delta);
  float boundary=max(max(jump.x,jump.y),max(jump.z,jump.w));
  if(artStyle==4.&&artMix>.22&&ortho<.5&&depth<1.){
    float crisp=(1.-smoothstep(.32,1.25,coc))*(1.-protect);
    c=wick(c,source.rgb,patchMean,boundary,crisp);
  }
  float emission=smoothstep(.806,1.14,max(c.r,max(c.g,c.b)));
  c=sheetInk(c,delta,z,patchMean.a,protect,emission,0.,coc);
  if(bloomGain>0.){
    vec3 haze=textureLod(bloom,uv,0.).rgb;
    vec3 wash=fullFx>.5?textureLod(glow,uv,0.).rgb:vec3(0.);
    float lum=luma(c);
    vec3 tight=haze*(.141+.299*night+.09*dusk);
    vec3 broad=wash*(.123+.198*night+.089*dusk);
    float width=1.+(.473+.91*night)*artWeight(2.)-.79*artWeight(1.)-.86*artWeight(3.)
                   -.49*artWeight(4.)-.38*artWeight(5.)-.82*artWeight(7.)-.34*artWeight(6.);
    float mask=1.-.52*protect*artMix;
    if(artStyle==6.&&artMix>0.){
      // Halation hugs hair pins, satin and glass. Keep the halo narrow on
      // faces and inky creases. The wide lobe is reserved for lit air.
      float warm=smoothstep(.071,.367,haze.r-haze.b);
      tight*=mix(vec3(1.),mix(vec3(1.41,1.32,1.57),vec3(1.57,1.32,1.103),warm),artMix);
      mask=mix(mask,.58+.491*smoothstep(.076,.394,lum),artMix);
    }
    c+=(tight+broad*width)*max(.0,.88-.801*lum)*subtle*(1.+.126*mist)*bloomGain*1.83*mask;
  }
  if(fullFx>.5&&artAir>0.&&roomEnclosure<.999){
    vec3 air=scattering(uv,z);
    c+=air*max(0.,1.-.718*luma(c))*artAir*1.72;
  }
  // Lens ghosts belong to the film camera, not to paper and cel media.
  float lensGain=mix(1.,artStyle==2.?1.:artStyle==5.?.34:artStyle==0.?.32:0.,artMix);
  if(fullFx>.5&&subtle!=0.&&lensGain>0.&&bloomGain>0.&&sunPoint.z>.01&&all(greaterThan(sunPoint.xy,vec2(.001)))&&all(lessThan(sunPoint.xy,vec2(.999)))){
    float cover=solarVisibility;
    vec2 optical=vec2(pixel.y/pixel.x,1.);
    if(cover>0.){
      vec2 lens=(uv-sunPoint.xy)*optical;
      float rLens=length(lens);
      float optics=cover*subtle*(1.-.83*night)*min(bloomGain,1.)*1.817*lensGain;
      optics*=1.-.69*protect*artMix;
      c+=vec3(.19,.125,.062)*optics*exp(-rLens*3.6);
      vec2 axis=sunPoint.xy-.5;
      vec2 echo=(uv-.5+.54*axis)*optical;
      float ring=exp(-abs(length(echo)-.106)*99.);
      float glint=exp(-abs(lens.y)*226.-rLens*7.);
      c+=optics*(vec3(.041,.069,.073)*ring+vec3(.156,.109,.058)*glint+vec3(.076,.04,.025)*exp(-dot(echo,echo)*180.));
    }
  }
  c*=exposure*adaptedLight();
  // Small-radius detail restoration is restricted to a single depth plane.
  // This brings the texture back through antialiasing without dark halos.
  float restore=(1.-smoothstep(.001,.022,boundary))*(1.-smoothstep(.3,1.,coc));
  float etch=artStyle==4.?0.:artStyle==1.?.19:artStyle==3.?.35:artStyle==2.?.68:artStyle==6.?.48:artStyle==7.?.13:1.;
  restore*=artSurface*1.32*mix(1.,etch,artMix)*(1.-.43*protect*artMix);
  if(restore!=0.){
#ifdef LITE_BUILD
    // The cross at radius 1.21 interpolates texels one and two. Match its
    // second moment on the diagonal footprint without extra frame reads.
    restore*=1.-.841*smoothstep(34.,112.,z)*(1.-ortho);
    vec3 detail=(source.rgb-patchMean.rgb)*.815;
#else
    vec2 radius=pixel*1.21;
    vec3 neighbour=(textureLod(frame,uv+vec2(radius.x,0.),0.).rgb+
      textureLod(frame,uv-vec2(radius.x,0.),0.).rgb+
      textureLod(frame,uv+vec2(0.,radius.y),0.).rgb+
      textureLod(frame,uv-vec2(0.,radius.y),0.).rgb)*.25;
    restore*=1.-.841*smoothstep(34.,112.,z)*(1.-ortho);
    vec3 detail=source.rgb-neighbour;
#endif
    float confidence=1.-smoothstep(.072,.233,abs(luma(detail)));
    c+=clamp(detail,vec3(-.074),vec3(.074))*restore*(.151+.174*confidence)*exposure;
  }
  c=look(c,uv);
  // Camera-space attenuation keeps fauna, clothing and stone in the same
  // water column. The dry pass uses none of the depth reconstruction below.
  float submerged=-3.1-cameraWorld[3].y;
  if(submerged>0.&&ortho<.5){
    vec3 ray=mat3(cameraWorld)*vec3((uv*2.-1.)*tangent,-1.);
    vec3 hit=cameraWorld[3].xyz+ray*z;
    float metres=length(ray)*z;
    float shaft=clamp(.45+normalize(ray).y*.6,0.,1.);
    float daylight=(1.-.69*night)*(1.-.27*cloudCover);
    vec3 pool=mix(vec3(.042,.235,.331),vec3(.24,.73,.78),shaft)*(.37+.63*daylight);
    vec3 transmission=exp(-vec3(.113,.044,.038)*metres);
    vec3 under=mix(pool,c*vec3(.84,1.07,1.105),transmission*(1.-smoothstep(9.,23.,metres)));
    if(metres<15.){
      vec2 p=hit.xz+hit.y*vec2(.42,.22);
      float a=sin(p.x*2.16+sin(2.64*p.y+frameTime*.95)+frameTime*.62);
      float b=cos(p.y*2.53+sin(2.86*p.x-frameTime*.91)-frameTime*.77);
      float shine=1.-smoothstep(.015,.156,abs(a+b));
      under+=vec3(.092,.151,.113)*shine*daylight*(1.-smoothstep(4.,15.,metres));
    }
    vec3 depthInk=mix(vec3(.098,.114,.127),vec3(.927,.904,.843),smoothstep(.12,.725,luma(under)));
    c=mix(c,mix(under,depthInk,artWeight(7.)),smoothstep(.0,.145,submerged));
  }
  // Gentle, hue-preserving shoulder on clouds and enamel.
  float peak=max(c.r,max(c.g,c.b));
  float shoulder=.862-(.063*artWeight(5.)+.052*artWeight(2.)-.082*artWeight(7.)-.015*artWeight(6.))*(1.-ortho);
  if(peak>shoulder){
    float headroom=1.-shoulder;
    c*=(1.-headroom*exp(-(peak-shoulder)/headroom))/peak;
  }
  // Static, sub-code-value dither suppresses contours in the sky gradient.
  c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)*(.927/255.)*subtle;
  // The temporal resolve and final shutter share this coverage mask.
  // Values below .42 stay sharp when the view rotates.
  float confidence=1.;
  if(aaMode==2.||motionScale>0.){
    if(abs(materialID-64./255.)<.002)confidence=.08;
    else if(playerPixel(materialID)||(materialID>=80./255.&&materialID<90./255.)||
       abs(materialID-1.8125)<.066)confidence=.29;
    else if(motionHold(materialID))confidence=.395;
    else if(abs(materialID-116./255.)<.002||
       abs(materialID-178./255.)<.002)confidence=.46;
    else if(abs(materialID-165./255.)<.002)confidence=.8;
    else if(abs(materialID-1.)>.002&&abs(materialID-201./255.)>.002)confidence=.53;
  }
  gl_FragColor=vec4(c,confidence);
}
