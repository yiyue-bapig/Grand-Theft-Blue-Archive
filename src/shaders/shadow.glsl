#include <common>
#include <packing>
#include <shadowmap_pars_fragment>

// All passes use the same penumbra setting. The small style bias vanishes
// at both endpoints so the slider can still select the whole useful range.
float penumbraDial(){
  float amount=clamp(artShade,0.,1.);
  float character=-.31*artWeight(0.)-.91*artWeight(1.)+.43*artWeight(2.)-
                  .53*artWeight(3.)+.69*artWeight(4.)+.08*artWeight(5.);
  character+=.273*artWeight(6.)+.223*artWeight(7.);
  return amount+amount*(1.-amount)*character;
}
// Only projected shadows use this gain. Material ramps use normalized artShade.
float penumbraStrength(){return 1.5*penumbraDial();}

// A street-scale receiver plane is many times wider than a curved
// eyelid or the crown of a cap. Smooth the depth *comparison* only
// on these meshes. Use the same PCF footprint and shadow-map fetches.
float testBlocker(float receiver,float blocker){
  float result=step(receiver,blocker);
#ifdef PORTRAIT_RECEIVER
  if(artStyle>=6.)result=mix(result,smoothstep(-.000072,.000046,blocker-receiver),artMix);
#endif
  return result;
}

float row3(sampler2D map,ivec2 at,float z,float dx,vec3 weight){
  float a=unpackRGBAToDepth(texelFetch(map,at-ivec2(1,0),0));
  float b=unpackRGBAToDepth(texelFetch(map,at,0));
  float c=unpackRGBAToDepth(texelFetch(map,at+ivec2(1,0),0));
  return dot(weight,vec3(testBlocker(z-dx,a),testBlocker(z,b),testBlocker(z+dx,c)));
}
// Compare packed depths before interpolation. The near map uses a
// quadratic B-spline centred on the nearest texel. Its outer weight goes
// to zero where the footprint moves to the next texel.
float shortFilter(sampler2D map,vec3 q,vec2 size,float bias,vec2 gradient){
  vec2 tc=q.xy*size;
  vec2 base=floor(tc);
  vec2 t=tc-base;
  vec2 a=.5*(1.-t)*(1.-t),b=.5*t*t;
  // Move equal weight onto both sides of the quadratic kernel. The
  // correction goes to zero across texel boundaries and keeps the light's
  // centroid on the receiver even on a steeply sloping roof.
  vec2 edge=min(t,1.-t);
  vec2 delta=.5*edge*edge*smoothstep(0.,1.5,penumbraStrength());
  a+=delta;b+=delta;
  vec3 wx=vec3(a.x,1.-a.x-b.x,b.x);
  vec3 wy=vec3(a.y,1.-a.y-b.y,b.y);
  ivec2 centre=ivec2(clamp(base,vec2(1.),size-2.));
  vec2 slope=gradient/size;
  float depth=q.z+bias+dot(slope,vec2(centre)+.5-tc);
  // Named lanes avoid emulated vector indexing on D3D-backed WebGL.
  return dot(wy,vec3(row3(map,centre-ivec2(0,1),depth-slope.y,slope.x,wx),
                     row3(map,centre,depth,slope.x,wx),
                     row3(map,centre+ivec2(0,1),depth+slope.y,slope.x,wx)));
}
// Retain the projected receiver plane on the far cascade too. This avoids
// broad bands on sloping roofs without a separate penumbra search.
float farPlaneFilter(sampler2D map,vec3 q,vec2 size,float bias,vec2 gradient){
  vec2 tc=q.xy*size-.5;
  float result=1.;
  if(artShade<=0.){
    ivec2 p=ivec2(clamp(floor(tc+.5),vec2(0.),size-1.));
    float z=q.z+bias+dot(gradient/size,vec2(p)-tc);
    result=step(z,unpackRGBAToDepth(texelFetch(map,p,0)));
  }else{
    ivec2 base=ivec2(clamp(floor(tc),vec2(0.),size-2.));
    vec2 f=fract(tc),slope=gradient/size;
    float depth=q.z+bias+dot(slope,vec2(base)-tc);
    float a=step(depth,unpackRGBAToDepth(texelFetch(map,base,0)));
    float b=step(depth+slope.x,unpackRGBAToDepth(texelFetch(map,base+ivec2(1,0),0)));
    float c=step(depth+slope.y,unpackRGBAToDepth(texelFetch(map,base+ivec2(0,1),0)));
    float d=step(depth+slope.x+slope.y,unpackRGBAToDepth(texelFetch(map,base+ivec2(1,1),0)));
    float nearest=mix(mix(a,b,step(.5,f.x)),mix(c,d,step(.5,f.x)),step(.5,f.y));
    result=mix(nearest,mix(mix(a,b,f.x),mix(c,d,f.x),f.y),smoothstep(0.,.42,penumbraStrength()));
  }
  return result;
}
float row4(sampler2D map,ivec4 col,int row,vec4 receiver,vec4 weight){
  float a=unpackRGBAToDepth(texelFetch(map,ivec2(col.x,row),0));
  float b=unpackRGBAToDepth(texelFetch(map,ivec2(col.y,row),0));
  float c=unpackRGBAToDepth(texelFetch(map,ivec2(col.z,row),0));
  float d=unpackRGBAToDepth(texelFetch(map,ivec2(col.w,row),0));
  return dot(weight,vec4(testBlocker(receiver.x,a),testBlocker(receiver.y,b),
                         testBlocker(receiver.z,c),testBlocker(receiver.w,d)));
}
// Symmetric subtexel interpolation for reflections and the middle cascade.
vec4 shadowWeights(float t,float softness){
  float s=1.-t;
  float outer=.22*softness,centre=1.-2.*outer;
  return vec4(outer*s,centre*s+outer*t,centre*t+outer*s,outer*t);
}
// Compare the blocker with the projected receiver plane at the centre of
// each tap. Using one reference depth for all taps causes parallel stripes
// on pavements at sunrise, particularly at the edge of a shadow cascade.
float canopyFilter(sampler2D map,vec3 q,vec2 size,float bias,vec2 gradient){
  vec2 tc=q.xy*size-.5,f=fract(tc);
  vec2 inv=1./size;
  // Estimate a penumbra from the depth gap. Feather high eaves on the
  // ground while preserving sharp contact at the foot of a column.
  float behind=0.;
  for(int k=0;k<4;k++){
    vec2 corner=vec2(k%2,k/2);
    vec2 dp=(corner-f)*inv;
    vec2 weight=mix(1.-f,f,corner);
    float z=unpackRGBAToDepth(texelFetch(map,ivec2(floor(tc)+corner),0));
    behind+=weight.x*weight.y*smoothstep(.00026,.0139,q.z+bias+dot(gradient,dp)-z);
  }
  float softness=penumbraStrength()*mix(.66,1.,behind);
  vec4 offsets=vec4(-1.,0.,1.,2.);
  vec4 wx=shadowWeights(f.x,softness),wy=shadowWeights(f.y,softness);
  vec4 ix=floor(tc.x)+offsets,iy=floor(tc.y)+offsets;
  vec4 gx=gradient.x*inv.x*(offsets-f.x);
  vec4 gy=gradient.y*inv.y*(offsets-f.y);
  ivec4 columns=ivec4(clamp(ix,0.,size.x-1.));
  ivec4 rows=ivec4(clamp(iy,0.,size.y-1.));
  float z=q.z+bias;
  vec4 bands=vec4(row4(map,columns,rows.x,z+(gx+gy.x),wx),
                  row4(map,columns,rows.y,z+(gx+gy.y),wx),
                  row4(map,columns,rows.z,z+(gx+gy.z),wx),
                  row4(map,columns,rows.w,z+(gx+gy.w),wx));
  return dot(wy,bands);
}
// Nine probes reject flat regions before the wider edge-only integration.
float wideShadow(sampler2D map,vec3 q,vec2 size,float bias,vec2 gradient,float span,out float radius){
  vec2 tc=q.xy*size,local=fract(tc)-.5,slope=gradient/size;
  ivec2 c=ivec2(floor(tc));
  float z=q.z+bias-dot(local,slope);
  float strength=penumbraStrength();
  // Bound the integration cost even for very dense contact maps.
  float spread=clamp(.0405*strength*size.x/span,1.2,1.35+3.1*strength);
  int stride=int(floor(.83*spread+.5));
  float sum=0.,count=0.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    ivec2 d=ivec2(i,j)*stride;
    float gap=z+dot(vec2(d),slope)-unpackRGBAToDepth(texelFetch(map,c+d,0));
    if(gap>0.){sum+=min(3.,gap*357.);count+=1.;}
  }
  float distanceToCaster=sum/max(1.,count);
  radius=mix(1.2,spread,smoothstep(.015,1.95,distanceToCaster));
  float value=1.-count/9.;
  if(count>0.&&count<9.){
    float total=0.,weight=0.;
    int range=int(ceil(radius-.5));
    for(int y=-range;y<=range;y++){
      float dy=(float(y)-local.y)/radius;
      float row=1.-dy*dy;
      for(int x=-range;x<=range;x++){
        float dx=(float(x)-local.x)/radius;
        float w=row-dx*dx;
        if(w>0.){
          ivec2 tap=ivec2(x,y);
          float depth=unpackRGBAToDepth(texelFetch(map,c+tap,0));
          total+=w*w*testBlocker(z+dot(vec2(tap),slope),depth);
          weight+=w*w;
        }
      }
    }
    value=total/max(.0001,weight);
    if(strength<.24){
      float centre=unpackRGBAToDepth(texelFetch(map,c,0));
      value=mix(testBlocker(z,centre),value,smoothstep(0.,.24,strength));
    }
  }
  return value;
}
// Follow the two sides of a shadow step in light space. A negative end
// means the dark row became light, a positive one means the opposite.
// All offsets use fixed texel centres and the local receiving plane.
float stepEnd(sampler2D map,ivec2 lo,ivec2 normal,ivec2 along,vec2 slope,float z){
  float end=0.;
  float rise=dot(vec2(normal),slope),run=dot(vec2(along),slope);
  // Sample the first four neighbours without skips to protect thin posts.
  // On long runs bracket the step, then bisect to its exact texel pair.
  int last=0,i=1,stop=0;
  int limit=min(48,along.x+along.y>0?textureSize(map,0).x-2-lo.x*abs(along.x)-lo.y*abs(along.y):
                   lo.x*abs(along.x)+lo.y*abs(along.y)-1);
  for(int k=0;k<15;k++){
    if(i>limit)break;
    ivec2 at=lo+i*along;
    float d=z+float(i)*run;
    float a=unpackRGBAToDepth(texelFetch(map,at,0));
    float b=unpackRGBAToDepth(texelFetch(map,at+normal,0));
    if(a>=d||b<d+rise){
      stop=i;
      end=(a>=d?-1.:1.)*(float(i)-.5);
    }else last=i;
    if(stop>0&&stop-last<=1)break;
    i=stop>0?(last+stop)/2:i+(i<4?1:i<8?2:i<16?4:i<32?8:16);
  }
  return end;
}
float contourFilter(sampler2D map,vec3 q,vec2 size,float bias,vec2 gradient,vec2 footprint,float span){
  float value=1.,radius=0.;
  if(artShade<=0.)value=farPlaneFilter(map,q,size,bias,gradient);
  else if(mirrorPass>.5)value=canopyFilter(map,q,size,bias,gradient);
  else value=wideShadow(map,q,size,bias,gradient,span,radius);
  // Retain the regular filter in flat regions, reflections and subpixel
  // detail. The wider search is only needed on magnified silhouettes.
  float resolve=1.-smoothstep(1.15,1.95,max(footprint.x,footprint.y));
  if(mirrorPass<.5&&resolve>0.&&(radius<1.5||abs(value-.5)<.38)&&
     (penumbraStrength()<.24||(value>.0001&&value<.9999))){
    vec2 tc=q.xy*size,local=fract(tc)-.5,slope=gradient/size;
    ivec2 c=ivec2(floor(tc));
    float z=q.z+bias-dot(local,slope);
    float mid=unpackRGBAToDepth(texelFetch(map,c,0));
    vec4 gap=z+vec4(-slope.x,slope.x,-slope.y,slope.y)-vec4(
      unpackRGBAToDepth(texelFetch(map,c-ivec2(1,0),0)),
      unpackRGBAToDepth(texelFetch(map,c+ivec2(1,0),0)),
      unpackRGBAToDepth(texelFetch(map,c-ivec2(0,1),0)),
      unpackRGBAToDepth(texelFetch(map,c+ivec2(0,1),0)));
    vec4 lit=step(gap,vec4(0.));
    vec2 dir=lit.yw-lit.xz;
    if(dot(dir,dir)>.5){
      if(abs(dir.x*dir.y)>.5){
        // A corner sample touches transitions on both axes. Resolve the
        // dominant direction from the diagonal neighbours.
        vec4 diag=step(z+vec4(-slope.x-slope.y,slope.x-slope.y,-slope.x+slope.y,slope.x+slope.y),
          vec4(unpackRGBAToDepth(texelFetch(map,c+ivec2(-1,-1),0)),
               unpackRGBAToDepth(texelFetch(map,c+ivec2( 1,-1),0)),
               unpackRGBAToDepth(texelFetch(map,c+ivec2(-1, 1),0)),
               unpackRGBAToDepth(texelFetch(map,c+ivec2( 1, 1),0))));
        dir+=vec2(diag.y+diag.w-diag.x-diag.z,diag.z+diag.w-diag.x-diag.y);
      }
      vec2 n=abs(dir.x)>abs(dir.y)?vec2(sign(dir.x),0.):vec2(0.,sign(dir.y));
      vec2 t=n.yx;
      float light=step(z,mid);
      ivec2 lo=c-ivec2(light*n);
      float ref=z-light*dot(slope,n);
      float l=stepEnd(map,lo,ivec2(n),-ivec2(t),slope,ref);
      float r=stepEnd(map,lo,ivec2(n), ivec2(t),slope,ref);
      // Same-facing turns and very short runs are usually decoration,
      // thin ribs or a corner. Do not straighten those.
      if(l*r<0.){
        float count=abs(l)+abs(r);
        float m=sign(r)/count;
        vec2 axis=normalize(n-m*t);
        float distanceToEdge=dot(axis,local)+dot(axis,n)*(light-.5-.5*m*(abs(l)-abs(r)));
        // Average the blocking taps only. A directional source widens
        // the penumbra with distance while contact edges stay narrow.
        float blockers=5.-light-dot(lit,vec4(1.));
        float separation=(max(z-mid,0.)+dot(max(gap,vec4(0.)),vec4(1.)))*357./max(1.,blockers);
        float reach=smoothstep(.03,2.6,separation);
        float strength=penumbraStrength();
        float width=mix(.08,max(mix(.63,1.,reach),.82*radius),smoothstep(0.,.3,strength));
        // Integrate four fixed subsamples over the pixel footprint.
        // No rotating offsets or camera history to drag a moving silhouette.
        vec2 d=.25*axis*footprint;
        vec4 taps=distanceToEdge+vec4(d.x+d.y,d.x-d.y,-d.x+d.y,-d.x-d.y);
        float fitted=dot(smoothstep(-width,width,taps),vec4(.25));
        float coverage=1.-smoothstep(0.,.3,strength)*smoothstep(.68,1.2,abs(distanceToEdge));
        value=mix(value,fitted,coverage*resolve*smoothstep(1.,3.,count));
      }
    }
  }
  return value;
}
float outerFilter(sampler2D map,vec3 q,vec2 size,float bias,vec2 gradient,bool horizon){
  bool simple=artShade<=0.;
#ifdef LITE_BUILD
  simple=simple||(horizon&&mirrorPass>.5);
#endif
  float filtered=1.;
  if(simple)filtered=farPlaneFilter(map,q,size,bias,gradient);
  else if(penumbraStrength()>1.&&!horizon&&mirrorPass<.5)filtered=canopyFilter(map,q,size,bias,gradient);
  else filtered=shortFilter(map,q,size,bias,gradient);
  return filtered;
}
vec2 receiverPlane(vec3 q){
  vec3 plane=cross(dFdx(q),dFdy(q));
  float z=plane.z;
  float denom=z<.0?min(z,-1.e-14):max(z,1.e-14);
  return clamp(-plane.xy/denom,vec2(-5.),vec2(5.));
}
#ifdef INTERIOR_LIGHTS
// Compare with the room's downward depth projection only. A wide penumbra
// belongs to tall furniture, a much tighter one to the feet of a chair.
float ceilingLight(){
  if(int(ceilingRow)!=chamberRow)return 1.;
  vec3 q=(ceilingMatrix*vec4(chamberPos,1.)).xyz;
  if(q.z<=0.||q.z>=1.||max(abs(q.x-.5),abs(q.y-.5))>.499)return 1.;
  float below=0.;
  if(artShade<=0.){
    float centre=unpackRGBAToDepth(textureLod(ceilingDepth,q.xy,0.));
    float gap=q.z-centre;
    below=16.*step(.016,gap)*(1.-.52*smoothstep(.08,.88,gap));
  }else{
    // Anchor the kernel to texel centres, including at the silhouette.
    // The old centre-only depth test jumped to a different footprint on
    // either side of a desk leg. Blend contact and distant taps instead.
    ivec2 size=textureSize(ceilingDepth,0);
    vec2 tc=q.xy*vec2(size),inv=1./vec2(size);
    ivec2 centre=ivec2(floor(tc));
    float k=penumbraStrength(),core=.76+.69*k;
    float radius=min(2.5,core+.87*k);
    float total=0.,fine=0.,weights=0.,reach=0.;
    for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){
      ivec2 at=clamp(centre+ivec2(i,j),ivec2(0),size-1);
      vec2 delta=vec2(at)+.5-tc;
      float d2=dot(delta,delta),weight=max(0.,1.-d2/(radius*radius));
      if(weight<=0.)continue;
      float z=unpackRGBAToDepth(texelFetch(ceilingDepth,at,0));
      float gap=q.z+dot(delta*inv,ceilingSlope)-z;
      float occult=smoothstep(.004,.021,gap)*(1.-.47*smoothstep(.08,.88,gap));
      float tight=max(0.,1.-d2/(core*core));
      weights+=tight*tight;
      fine+=occult*tight*tight;
      below+=occult*weight;
      reach+=weight*smoothstep(.012,.21,gap);
      total+=weight;
    }
    below=16.*mix(fine/max(.0001,weights),below/total,smoothstep(.02,.36,reach/total));
  }
#ifdef PORTRAIT_RECEIVER
  return 1.-.35*below/16.;
#else
  return 1.-.78*below/16.;
#endif
}
#endif
float boundary(vec2 uv,vec2 centre){
  vec2 d=abs(uv-centre);
  return smoothstep(.68,.83,2.*max(d.x,d.y));
}
float sunVisibility(float curved){
  float direct=1.;
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    DirectionalLightShadow s0=directionalLightShadows[0];
    vec3 c0=vDirectionalShadowCoord[0].xyz;
    vec2 g0=receiverPlane(c0);
#ifdef PORTRAIT_RECEIVER
    if(artStyle>=6.){
      g0=mix(g0,clamp(g0,vec2(-.112),vec2(.112))*.79,artMix);
      c0.z-=.000042*artMix;
    }
#endif
    // Slopes inferred from a single triangle jump between adjacent faces
    // of a curved sleeve. Ease out the planar offset there, keeping the
    // shadow map, its tap count and the occlusion by external casters.
    g0*=1.-curved;
    c0.z-=.00016*curved;
    float w0=boundary(c0.xy,contactCentre);
    vec2 footprint0=fwidth(c0.xy)*s0.shadowMapSize;
    #if NUM_DIR_LIGHT_SHADOWS > 1
      vec3 c1=vDirectionalShadowCoord[1].xyz;
      vec2 g1=receiverPlane(c1)*(1.-curved);
      c1.z-=.00016*curved;
      float w1=boundary(c1.xy,shadeCentre);
      vec2 footprint1=fwidth(c1.xy)*directionalLightShadows[1].shadowMapSize;
    #endif
    #if NUM_DIR_LIGHT_SHADOWS > 3
      vec3 c2=vDirectionalShadowCoord[2].xyz,c3=vDirectionalShadowCoord[3].xyz;
      vec2 g2=receiverPlane(c2)*(1.-curved),g3=receiverPlane(c3)*(1.-curved);
      float w2=boundary(c2.xy,middleCentre);
      c2.z-=.00016*curved;
      c3.z-=.00006*curved;
    #endif
    // Centre-relative bands never overlap each other. The receiver reads
    // a single map in each core and only its two neighbours on transitions.
    if(w0<1.&&c0.z>0.&&c0.z<1.){
#ifdef COMPACT_BUILD
#ifdef LITE_BUILD
      if(mirrorPass>.5)direct=farPlaneFilter(directionalShadowMap[0],c0,s0.shadowMapSize,s0.shadowBias,g0);
      else
#endif
#endif
      direct=contourFilter(directionalShadowMap[0],c0,s0.shadowMapSize,s0.shadowBias,g0,footprint0,12.);
    }
    #if NUM_DIR_LIGHT_SHADOWS > 1
      if(w0>0.&&w1<1.&&c1.z>0.&&c1.z<1.){
        DirectionalLightShadow s1=directionalLightShadows[1];
        direct=mix(direct,contourFilter(directionalShadowMap[1],c1,s1.shadowMapSize,s1.shadowBias,g1,footprint1,40.),w0);
      }
    #endif
    #if NUM_DIR_LIGHT_SHADOWS > 3
      if(w1>0.&&w2<1.&&c2.z>0.&&c2.z<1.){
        DirectionalLightShadow s2=directionalLightShadows[2];
        direct=mix(direct,outerFilter(directionalShadowMap[2],c2,s2.shadowMapSize,s2.shadowBias,g2,false),w1);
      }
      if(w2>0.){
        DirectionalLightShadow s3=directionalLightShadows[3];
        vec2 edge=abs(c3.xy-.5);
        float distant=1.;
        if(max(edge.x,edge.y)<.498&&c3.z>0.&&c3.z<1.){
          distant=outerFilter(directionalShadowMap[3],c3,s3.shadowMapSize,s3.shadowBias,g3,true);
        }
        direct=mix(direct,distant,w2);
      }
    #endif
  #endif
  // Shape the final fractional coverage after blending the cascades.
  // This monotone curve preserves full shade and unobstructed light.
  float softness=penumbraDial();
  float shape=artMix*(.84-1.60*softness);
  // Keep optical coverage for the physical model. The ink and animation
  // paths prefer a defined core with a small continuously filtered edge.
  shape*=1.-.74*artWeight(5.);
  float printed=(.61*artWeight(1.)+.37*artWeight(3.))*(1.-softness);
  printed+=(.331*artWeight(6.)+.421*artWeight(7.))*(1.-softness);
  float v=clamp(direct,0.,1.);
  // Stabilize the perceptual midpoint on textured paving without clipping
  // the tails of a wide penumbra. Coverage here is in linear light.
  v=mix(v,smoothstep(.305,.415,v),.165*smoothstep(0.,.3,penumbraStrength()));
  shape*=.45;printed*=.4;
  float soft=v+shape*v*(1.-v)*(2.*v-1.);
  return artShade<=0.?direct:mix(soft,smoothstep(.206,.794,v),printed);
}
float occlusion(float curved){
  float value=1.;
#ifdef INTERIOR_LIGHTS
  if(chamberRow>=0)value=ceilingLight();
  else value=sunVisibility(curved);
#else
  value=sunVisibility(curved);
#endif
  return value;
}
float occlusion(){
  return occlusion(0.);
}
