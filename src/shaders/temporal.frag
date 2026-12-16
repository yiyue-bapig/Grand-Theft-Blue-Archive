// Post-grade temporal resolve. History RGB is display encoded, its spare
// byte holds log eye depth. Never feed the presentation sharpen back.
uniform sampler2D colour;
uniform sampler2D historyMap;
uniform highp sampler2D zBuffer;
uniform vec2 texel;
uniform vec2 subpixel;
uniform vec2 clipRange;
uniform mat4 reproject;
uniform vec4 subjectShift;
uniform float trust;
uniform float fine;
varying vec2 vUv;
float grey(vec3 c){return dot(c,vec3(.25,.625,.125));}
float packedDepth(float z){return clamp(.34+log2(max(.006,z))/17.,.004,1.);}

// Fold the central taps of a cubic filter into one bilinear read. The
// nearest-depth test below is independent of the colour interpolation.
vec3 cubicHistory(vec2 uv){
  vec2 t=uv/texel-.5, f=fract(t), mid=uv-f*texel;
  vec2 a=-.5*f*(1.-f)*(1.-f), b=-.5*f*f*(1.-f);
  vec2 m=1.-a-b;
  vec2 p=mid+texel*f*(.5+f*(2.-1.5*f))/m;
  vec3 sum=textureLod(historyMap,p,0.).rgb*(m.x*m.y);
  sum+=(textureLod(historyMap,vec2(mid.x-texel.x,p.y),0.).rgb*a.x+
        textureLod(historyMap,vec2(mid.x+2.*texel.x,p.y),0.).rgb*b.x)*m.y;
  sum+=(textureLod(historyMap,vec2(p.x,mid.y-texel.y),0.).rgb*a.y+
        textureLod(historyMap,vec2(p.x,mid.y+2.*texel.y),0.).rgb*b.y)*m.x;
  return sum/(1.-(a.x+b.x)*(a.y+b.y));
}
void main(){
  vec2 uv=vUv;
  vec4 sampleNow=textureLod(colour,uv,0.);
  float z=textureLod(zBuffer,uv,0.).r;
  float eye=clipRange.x/(1.-z+z*(clipRange.x/clipRange.y));
  float id=sampleNow.a;
  // Water and emissive rings must follow the live reflection and pose.
  // Clear their history so newly exposed scenery cannot inherit them.
  if(id<.15){
    gl_FragColor=vec4(id<.01?sampleNow.rgb:textureLod(colour,uv-subpixel,0.).rgb,0.);
    return;
  }
  gl_FragColor=vec4(sampleNow.rgb,packedDepth(eye));
  if(trust<=0.)return;
  // Use unjittered motion. A stationary sample must reference the exact
  // same history pixel on all eight phases, including a change in FOV.
  vec4 old=reproject*vec4(2.*(uv+subpixel)-1.,z*2.-1.,1.);
  bool tracked=id<.37;
  if(tracked)old+=subjectShift/eye;
  if(old.w<=0.)return;
  vec2 q=.5+.5*old.xy/old.w-subpixel;
  if(any(lessThan(q,.5*texel))||any(greaterThan(q,1.-.5*texel)))return;
  vec2 delta=(q-uv)/texel;
  float speed=length(delta);
  float depth=texelFetch(historyMap,ivec2(q/texel),0).a;
  float mismatch=smoothstep(.0038,.010,abs(depth-packedDepth(eye*old.w)));
  float moving=smoothstep(.28,3.25,speed);
  float quick=smoothstep(5.,54.,speed);
  bool actor=id<.62;
  vec3 centre=sampleNow.rgb;
  vec3 now=centre;
  // During rapid pans, favour a spatially centred sample over a long trail.
  float follow=max(quick*.82,actor?.24+.64*moving:0.);
  if(follow>.001)now=mix(centre,textureLod(colour,uv-subpixel,0.).rgb,follow);
  gl_FragColor.rgb=now;
  if(depth==0.||speed>128.)return;

  vec2 ex=vec2(texel.x,0.),ey=vec2(0.,texel.y);
  vec3 a=textureLod(colour,uv-ex,0.).rgb,b=textureLod(colour,uv+ex,0.).rgb;
  vec3 c=textureLod(colour,uv-ey,0.).rgb,d=textureLod(colour,uv+ey,0.).rgb;
  vec3 lo=min(centre,min(min(a,b),min(c,d)));
  vec3 hi=max(centre,max(max(a,b),max(c,d)));
  if(fine>.5){
    vec3 e=textureLod(colour,uv+ex+ey,0.).rgb,f=textureLod(colour,uv+ex-ey,0.).rgb;
    vec3 g=textureLod(colour,uv-ex+ey,0.).rgb,h=textureLod(colour,uv-ex-ey,0.).rgb;
    lo=mix(lo,min(lo,min(min(e,f),min(g,h))),.52);
    hi=mix(hi,max(hi,max(max(e,f),max(g,h))),.52);
  }
  float contrast=grey(hi-lo);
  vec3 history;
  if(fine>.5)history=cubicHistory(q);
  else history=textureLod(historyMap,q,0.).rgb;
  // Clip along the line to the colour box to avoid tint shifts on outlines.
  vec3 mid=(lo+hi)*.5;
  vec3 radius=(hi-lo)*.5+vec3(.004+.006*(1.-moving));
  vec3 excess=abs(history-mid)/radius;
  vec3 clipped=mid+(history-mid)/max(1.,max(excess.r,max(excess.g,excess.b)));
  // Allow narrow specular lines to survive a subpixel step. At larger
  // displacements or disocclusions use the neighbourhood bounds strictly.
  float lock=(1.-moving)*(1.-mismatch)*step(.9,id);
  clipped=mix(clipped,clamp(history,clipped-.065,clipped+.065),.73*lock);
  float reject=smoothstep(.028,.16,grey(abs(history-clipped)));
  // At a stationary railing the pixel legitimately alternates between
  // foreground and sky. Reject a mismatched depth more strongly in motion.
  float silhouette=smoothstep(.055,.24,contrast)*(1.-moving);
  float weight=trust*(1.-.68*quick)*(1.-.86*reject);
  weight*=1.-mismatch*(actor&&!tracked?.94:.96-.83*silhouette);
  if(actor){
    float change=smoothstep(.045,.28,grey(abs(history-centre)));
    if(tracked)weight*=mix(.92,.49,moving)*(1.-(.19+.5*moving)*change);
    else weight*=mix(.68,.26,moving)*(1.-.69*change);
  }else if(id<.9)weight*=.87-.19*moving;
  gl_FragColor.rgb=mix(now,clipped,weight);
}

