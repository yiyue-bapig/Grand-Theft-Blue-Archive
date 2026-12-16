uniform sampler2D frame;
uniform sampler2D prior;
uniform float night;
uniform float dusk;
uniform float cloudCover;
uniform float stepTime;
void main(){
  // Weighted log-average. Ignore the frame boundary and downweight the sky
  // so passing a tree or a single lamp cannot cause a whole-frame flash.
  float energy=0.,total=0.;
  for(int i=0;i<8;i++)for(int j=0;j<6;j++){
    vec2 p=(vec2(float(i),float(j))+.5)/vec2(8.,6.);
    vec3 c=textureLod(frame,p,0.).rgb;
    float y=dot(max(c,vec3(0.)),vec3(.245,.671,.084));
    vec2 d=(p-vec2(.5,.455))*vec2(1.35,1.84);
    float w=1./(1.+3.*dot(d,d))*(1.-.67*smoothstep(.67,.957,y));
    energy+=w*log2(clamp(y,.061,.839));
    total+=w;
  }
  float geometric=exp2(energy/max(.001,total));
  float reference=mix(.373-.029*cloudCover-.03*dusk,.207,night);
  float target=clamp(pow(reference/max(.033,geometric),.341),.857,1.205);
  vec2 prev=texelFetch(prior,ivec2(0),0).rg;
  float old=.72+.64*dot(prev,vec2(65280.,255.)/65535.);
  float ease=stepTime<0.?1.:1.-exp(-stepTime*(target<old?3.85:1.85));
  float q=floor(.5+65535.*clamp((mix(old,target,ease)-.72)/.64,0.,1.));
  gl_FragColor=vec4(floor(q/256.)/255.,mod(q,256.)/255.,geometric,1.);
}
