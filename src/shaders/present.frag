// Resolve motion on the finished scene, including outlines and bloom.
// Never feed a streak or a detail boost into temporal history.
uniform sampler2D imageMap;
uniform sampler2D colour;
uniform highp sampler2D zBuffer;
uniform vec2 texel;
uniform float fine;
uniform float temporal;
uniform float motionScale;
uniform float motionLimit;
uniform float nearClip;
uniform float farClip;
uniform mat4 previousClip;
uniform vec4 eyeShift;
varying vec2 vUv;

vec3 sharpen(vec4 s){
  vec3 c=s.rgb;
  if(temporal>.5&&s.a>0.){
    vec2 diagonal=texel*.5;
    vec3 a=textureLod(imageMap,vUv-diagonal,0.).rgb;
    vec3 b=textureLod(imageMap,vUv+diagonal,0.).rgb;
    diagonal.x=-diagonal.x;
    vec3 d=textureLod(imageMap,vUv-diagonal,0.).rgb;
    vec3 e=textureLod(imageMap,vUv+diagonal,0.).rgb;
    vec3 detail=c-.25*(a+b+d+e);
    float spread=dot(max(max(a,b),max(d,e))-min(min(a,b),min(d,e)),vec3(.25,.625,.125));
    float amount=(.31+.09*fine)*(1.-smoothstep(.048,.22,spread));
    c+=clamp(detail*amount,vec3(-.012),vec3(.012));
  }
  return c;
}

float inverseDepth(float d){return (1.-d)/nearClip+d/farClip;}
void main(){
  vec4 source=textureLod(imageMap,vUv,0.);
  if(motionScale<=0.){gl_FragColor=vec4(sharpen(source),1.);return;}
  // The grade pass labels the player, followed vehicle, hands, water
  // and emissive rings before history blending can mix their coverage.
  float mask=textureLod(colour,vUv,0.).a;
  if(mask<.42){gl_FragColor=vec4(sharpen(source),1.);return;}
  float d=textureLod(zBuffer,vUv,0.).r;
  float invZ=inverseDepth(d);
  vec2 ndc=vUv*2.-1.;
  vec4 prev=previousClip*vec4(ndc,d*2.-1.,1.);
  // Relative translation is in the last clip column. Strip it to get
  // the angular velocity of a ray at infinity, independent of hit depth.
  vec3 ray=prev.xyw-eyeShift.xyw*invZ;
  if(ray.z<=.02){gl_FragColor=vec4(sharpen(source),1.);return;}
  vec2 swing=(ray.xy/ray.z-ndc)*(.5*motionScale);
  vec2 path=prev.w>.02?(prev.xy/prev.w-ndc)*(.5*motionScale):swing;
  float spin=length(swing/texel);
  float travel=length(path/texel);
  float turn=smoothstep(.7,3.2,spin)*smoothstep(.14,.72,spin/max(travel,.01));
  // A third-person orbit can almost cancel rotation at the focal plane.
  // Retain a peripheral sweep there, without blurring the tracked subject.
  float side=smoothstep(.035,1.04,dot(ndc,ndc));
  float minimum=spin*turn*(.36+.39*side);
  if(travel<minimum)path=swing*(minimum/max(.001,spin));
  float reach=mix(.76+.24*side,.69+.77*side,turn);
  reach*=1.-smoothstep(43.,235.,1./invZ)*(1.-turn)*.87;
  reach*=smoothstep(.32,.76,1./invZ);
  if(mask<.49)reach*=mix(.44,.86,turn);
  path*=reach;
  float span=length(path/texel);
  if(span<1.){gl_FragColor=vec4(sharpen(source),1.);return;}
  // Soft limit in screen heights. Keep the default visible during a
  // regular pan and leave room at the top of the slider for fast turns.
  float cap=max(.1,motionLimit*reach/texel.y*mix(1.,1.69/(1.+9.35*motionLimit),turn));
  float gain=inversesqrt(1.+span*span/(cap*cap));
  span*=gain;
  float amount=smoothstep(1.,3.5,span);
  if(amount<.001){gl_FragColor=vec4(sharpen(source),1.);return;}
  vec2 radius=.5*path*gain;
  // Stratify long paths and use complementary offsets on opposite sides.
  // Adjacent scenery shares angular motion even across a depth edge.
  // During translation keep a foreground object from leaking onto the road.
  const int maxPairs=20;
  int pairs=min(fine>.5?maxPairs:17,2+int(span*.31));
  float jitter=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  jitter*=.72*smoothstep(18.,62.,span);
  // Lower the centre weight on long paths so high-contrast thin
  // edges do not imprint a stationary line over the streak.
  float sum=1.-.56*smoothstep(27.,89.,span);
  vec3 acc=source.rgb*sum;
  for(int signDir=-1;signDir<=1;signDir+=2){
    float direction=float(signDir);
    for(int i=1;i<=maxPairs;i++){
      if(i>pairs)break;
      float t=(float(i)+direction*jitter)/(float(pairs)+.5);
      t*=.93+.07*t;
      vec2 tap=vUv+radius*(direction*t);
      if(any(greaterThanEqual(abs(tap-.5),vec2(.5)-.5*texel)))break;
      vec4 sampleAt=textureLod(imageMap,tap,0.);
      float id=temporal>.5?texelFetch(colour,ivec2(tap/texel),0).a:sampleAt.a;
      if(id<.42)break;
      float weight=1.-.62*t*t;
      if(turn<.98){
        float other=inverseDepth(textureLod(zBuffer,tap,0.).r);
        float separation=abs(invZ-other)/max(invZ,other);
        float agree=1.-smoothstep(.09,.42,separation);
        if(agree<=0.&&turn<.18)break;
        weight*=mix(agree,1.,turn);
      }
      acc+=weight*sampleAt.rgb;
      sum+=weight;
    }
  }
  vec3 result=acc/sum;
  if(amount<.999)result=mix(sharpen(source),result,amount);
  gl_FragColor=vec4(result,1.);
}

