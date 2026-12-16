varying vec2 vUv;
uniform sampler2D src;
uniform vec2 axis;
uniform float night;
uniform float prefilter;
uniform float bloomBoost;
vec4 prefiltered(vec4 tap){
  vec3 c=tap.rgb;
  float l=dot(c,vec3(.29,.61,.1));
  float peak=max(max(c.r,c.g),c.b);
  float film=artWeight(2.);
  // White paper and painted cel highlights are not light sources.
  // Film favours sunlit glints. Other media reserve spill for hot cores.
  float threshold=.703-.211*night-.051*film+.058*artWeight(5.)+
       .043*artWeight(0.)+(.14+.119*night)*artWeight(1.)+
       (.179+.121*night)*artWeight(3.)+(.126+.103*night)*artWeight(4.);
  threshold+=(.107+.045*night)*artWeight(6.)+(.231+.173*night)*artWeight(7.);
  float gate=smoothstep(threshold-.109*bloomBoost,.967+.029*artMix-.076*bloomBoost,mix(l,peak,.452-.16*artMix+.04*film));
  // A red silk lantern can be luminous without approaching white. Preserve
  // its warm colour at night, while keeping ordinary painted pillars dark.
  if(night!=0.){
    float lamp=smoothstep(.821,1.104,c.r)*smoothstep(.22,.645,c.r-c.b)*night;
    gate=max(gate,lamp*.886);
  }
  if(artStyle==6.&&artMix>0.){
    float trim=(1.-smoothstep(.001,.012,abs(tap.a-32./255.)))*smoothstep(.714,.984,l);
    gate=mix(gate,max(gate,.837*trim),artMix);
  }else if(artStyle==7.&&artMix>0.){
    // Preserve clean paper, let only lanterns and warm lamps spill.
    gate*=1.-artMix*(1.-smoothstep(.132,.51,c.r-c.b)*.88);
  }
  // Rings are emissive even in ink. Preserve the source RGB and avoid
  // clipping the saturated core to white in the 8-bit blur targets.
  float delta=min(abs(tap.a-36./255.),abs(tap.a-42./255.));
  float halo=1.-smoothstep(.0017,.0058,delta);
  gate=max(gate,halo*1.29);
  return vec4(c*(gate+.016*(1.-artMix)*(1.-gate)),0.);
}
void main(){
  vec4 centre=texture2D(src,vUv);
  vec4 nearA=texture2D(src,vUv+axis*1.384615);
  vec4 nearB=texture2D(src,vUv-axis*1.384615);
  vec4 farA=texture2D(src,vUv+axis*3.230769);
  vec4 farB=texture2D(src,vUv-axis*3.230769);
  // Only the first pass reads the original scene. The three subsequent
  // passes already contain the selected highlights.
  if(prefilter!=0.){
    centre=prefiltered(centre);
    nearA=prefiltered(nearA);nearB=prefiltered(nearB);
    farA=prefiltered(farA);farB=prefiltered(farB);
  }
  vec4 c=centre*.227027;
  c+=(nearA+nearB)*.316216;
  c+=(farA+farB)*.070270;
  gl_FragColor=c;
}
