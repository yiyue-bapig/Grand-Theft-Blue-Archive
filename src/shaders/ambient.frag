// Screen-space diffuse visibility. Sample both halves of a plane through
// the eye and integrate only the arc blocked above the receiver's tangent.
// R is visibility, A is the short-range contact lobe, GB is a depth guide.
varying vec2 vUv;
uniform sampler2D depthMap;
uniform sampler2D frame;
uniform mat4 cameraWorld;
uniform vec3 subject;
uniform float stance;
uniform vec2 pixel;
uniform vec2 tangent;
uniform float nearClip;
uniform float farClip;
uniform float ortho;
uniform float artQuality;
// In view coordinates, a dot with this axis gives a height in metres.
vec3 vertical(){return vec3(cameraWorld[0].y,cameraWorld[1].y,cameraWorld[2].y);}
bool avatarSample(float tag){
  // The opaque player writes 32, the ground 255. MSAA resolves their
  // boundary to 1, 2 or 3 covered samples out of four (two on compact).
  float coverage=(1.-tag)*(4.*255./223.);
  return (coverage>.98&&coverage<4.02&&abs(coverage-round(coverage))<.012)
    ||abs(tag-36./255.)<.002;
}
float linearDepth(vec2 p){
  float z=textureLod(depthMap,p,0.).r;
  return nearClip*farClip/(farClip-z*(farClip-nearClip));
}
vec3 viewPoint(vec2 p,float z){
  return vec3((p*2.-1.)*tangent*z,-z);
}
vec3 derivativeAt(vec2 p,vec3 centre,vec2 offset){
  vec2 a=p+offset,b=p-offset;
  float za=linearDepth(a),zb=linearDepth(b);
  // A one-sided difference keeps a narrow post from bending the floor.
  // At the screen edge the out-of-bounds neighbour repeats this pixel.
  // It cannot be used to infer a flat tangent on a sloping surface.
  float da=abs(centre.z+za)+(max(abs(a.x-.5),abs(a.y-.5))>.5?farClip:0.);
  float db=abs(centre.z+zb)+(max(abs(b.x-.5),abs(b.y-.5))>.5?farClip:0.);
  return da<db?
    viewPoint(a,za)-centre:centre-viewPoint(b,zb);
}
vec3 arcSine(vec3 x){
  vec3 a=min(abs(x),vec3(1.));
  return sign(x)*(1.57079633-sqrt(1.-a)*(1.57079633+a*(-.2121144+a*(.074261-.0187293*a))));
}
// The projected normal is (cos beta, sin beta). h stores the cosines of
// the two horizon angles relative to the eye. Integrate cos(theta-beta)
// times sin(theta) from each horizon out to the projected tangent.
float blockedArc(vec2 h,vec2 normal){
  vec3 a=arcSine(vec3(h,normal.y));
  vec2 wedge=a.xy+h*sqrt(max(vec2(0.),1.-h*h));
  return .5*(normal.x*dot(h,h)+normal.y*(wedge.x-wedge.y+2.*a.z));
}
// A hit can raise a horizon only on the visible side of the tangent.
// The second measurement resolves cuffs, tyres and furniture feet even
// where the broader architectural shadow already fills the slice.
vec2 sampleHorizon(vec2 uv,vec3 p,vec3 eye,vec3 n,float bias,float span,float base,float ground,float flatness){
  if(max(abs(uv.x-.5),abs(uv.y-.5))>.5)return vec2(base,0.);
  vec3 line=viewPoint(uv,linearDepth(uv))-p;
  float d2=dot(line,line),height=dot(n,line)-bias;
  if(height<=0.||d2>=7.84)return vec2(base,0.);
  // The silhouette of a slender moving leg can fill an entire horizon
  // slice, then vanish on the next pixel. Replace only that occluder on
  // local receivers. The full-resolution pass integrates the two shoes
  // and body continuously. A kerb or bicycle still raises the horizon.
  // Tiny depth/normal errors on receding paving can otherwise raise an
  // entire horizon. Test real height only on confirmed level surfaces.
  float contribution=1.;
  if(flatness>0.){
    contribution=mix(1.,smoothstep(.002,.009,dot(vertical(),line)),flatness);
    if(contribution<=0.)return vec2(base,0.);
  }
  if(ground>0.){
    float tag=textureLod(frame,uv,0.).a;
    if(avatarSample(tag)){
      if(ground>=1.)return vec2(base,0.);
      contribution*=1.-ground;
    }
  }
  float inverse=inversesqrt(max(d2,1.e-9));
  float cosine=height*inverse;
  float h=clamp(dot(eye,line)*inverse,base,1.);
  // Isolated depth jumps behind hair, railings and foliage do not fill
  // the entire missing volume to the ground. Bound their solid angle.
  float extent=.138+4.7*span;
  float weight=contribution*(1.-smoothstep(extent,2.35*extent,abs(line.z)))*smoothstep(.032,.193,cosine);
  // Three physical scales, in metres. Close contacts up to 15 cm,
  // the body of an object to 80 cm, then wall/eave shelter out to 2.8 m.
  float fall=1.-.42*smoothstep(.0225,.64,d2)-.58*smoothstep(.64,7.84,d2);
  float nearContact=max(0.,cosine-.04)*(1.-smoothstep(.0064,.0625,d2));
  return vec2(mix(base,h,weight*fall),nearContact*weight);
}
void main(){
  // Half resolution lands exactly between depth texels. Bias ties the
  // same way here and in the reconstruction pass at every resolution.
  vec2 uv=(floor(vUv/pixel+.001)+.5)*pixel;
  float z=linearDepth(uv);
  if(z>=152.||ortho>.5){gl_FragColor=vec4(1.,1.,1.,0.);return;}
  vec3 p=viewPoint(uv,z);
  vec3 dx=derivativeAt(uv,p,vec2(pixel.x,0.));
  vec3 dy=derivativeAt(uv,p,vec2(0.,pixel.y));
  vec3 n=cross(dx,dy);
  n*=inversesqrt(max(1.e-22,dot(n,n)));
  float ground=0.,flatness=0.;
  // A 2.5 m radius and 1.1 m half-height fit in this depth interval.
  if(stance>.5&&abs(z-dot(cameraWorld[2].xyz,cameraWorld[3].xyz-subject))<2.76){
    vec3 rel=(cameraWorld*vec4(p,1.)).xyz-subject;
    float range2=dot(rel.xz,rel.xz);
    if(range2<6.25&&abs(rel.y)<1.1){
      vec3 axis=vertical();
      float up=dot(axis,n);
      if(up>.22&&!avatarSample(textureLod(frame,uv,0.).a)){
        ground=(1.-smoothstep(2.25,6.25,range2))*(1.-smoothstep(.6,1.1,abs(rel.y)))*smoothstep(.22,.6,up);
        // At a level crossing the sub-pixel samples of two neighbouring
        // paving faces can straddle a seam. The actual walk plane is a
        // better reference there. Retain the measured tangent on ramps.
        float level=(1.-smoothstep(.004,.009,abs(rel.y)))*smoothstep(.64,.95,up);
        flatness=ground*max(level,smoothstep(.986,.999,up));
        if(flatness>0.)n=normalize(mix(n,axis,flatness));
      }
    }
  }
  vec3 eye=normalize(-p);
  float face=max(.0001,dot(eye,n));
  bool fine=artQuality>.75,low=artQuality<.25;
#ifdef COMPACT_BUILD
  int slices=fine?3:2;
#else
  int slices=fine?4:low?2:3;
#endif
  int steps=fine?4:low?2:3;
  float turn=3.14159265/float(slices);
  // Within each near-field 2x2 group the four probe directions share one
  // angular interval. Uncorrelated depth and angle ramps used to beat
  // against one another at half resolution, most visibly under shoes.
  float closeRange=1.-smoothstep(8.,21.,z);
  vec2 parity=mod(floor(gl_FragCoord.xy),2.);
  float stratum=2.*abs(parity.x-parity.y)+parity.y;
  float phase=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  if(low)phase=.18+.64*phase;
  phase=mix(phase,(stratum+.5+.43*(phase-.5))*.25,closeRange);
  vec2 dir=vec2(cos(turn*phase),sin(turn*phase));
  mat2 rotate=mat2(cos(turn),sin(turn),-sin(turn),cos(turn));
  float stepSize=2.*pixel.y*tangent.y*z;
  float reach=min(2.48/stepSize,(fine?.292:.227)/pixel.y);
  float bias=.00108+.117*stepSize;
  float ambientLoss=0.,contact=0.;
  float jitter=fract(dot(gl_FragCoord.xy,vec2(.75487766,.56984029)));
  for(int i=0;i<4;i++){
    if(i>=slices)break;
    vec3 tangentDir=normalize(vec3(dir,0.)-eye*dot(eye.xy,dir));
    vec2 projected=vec2(face,dot(n,tangentDir));
    float amplitude=length(projected);
    projected/=amplitude;
    vec2 tangentHorizon=vec2(-projected.y,projected.y);
    vec2 front=vec2(tangentHorizon.x,0.),back=vec2(tangentHorizon.y,0.);
    for(int j=0;j<4;j++){
      if(j>=steps)break;
      float radial=mix(jitter-.5,.42*(jitter-.5),closeRange);
      float t=(float(j)+.5+(low?.31:.52)*radial)/float(steps);
      float radius=1.42+float(j)+t*t*sqrt(t)*reach;
      vec2 offset=round(dir*radius)*pixel;
      float span=radius*stepSize;
      front=max(front,sampleHorizon(uv+offset,p,eye,n,bias,span,tangentHorizon.x,ground,flatness));
      back=max(back,sampleHorizon(uv-offset,p,eye,n,bias,span,tangentHorizon.y,ground,flatness));
      jitter=fract(jitter+.61803399);
    }
    ambientLoss+=amplitude*max(0.,blockedArc(vec2(front.x,back.x),projected));
    contact+=.5*(front.y+back.y);
    dir=rotate*dir;
  }
  float visibility=1.-clamp(ambientLoss/float(slices),0.,1.)*(1.-smoothstep(57.,152.,z));
  contact=contact*(1.-smoothstep(13.,48.,z))/float(slices);
  float guide=floor(65535.*z/(z+25.)+.5);
  gl_FragColor=vec4(visibility,floor(guide/256.)/255.,mod(guide,256.)/255.,contact);
}
