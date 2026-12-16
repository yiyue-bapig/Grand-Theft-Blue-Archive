uniform vec4 streetExpression;
uniform vec4 streetMood;

// A cornea and its matching lash share one atlas index and one blink.
// The four face styles retain their original blink phase.
int eyeIndex(int layer){
  return 8+(layer-30)%4;
}
float blinkAt(float id,float phase){
  float t=mod(phase+clockSec+id*.67,8.4);
  float blink=min(abs(t-1.73),min(abs(t-5.24),abs(t-5.59)+.023));
  return max(clamp(streetExpression.y,0.,1.),1.-smoothstep(.036,.117,blink));
}
float lidClosure(float id,float phase){
  float smile=clamp(streetMood.x,0.,1.);
  float gentle=mix(.301,.243,clamp(streetMood.w,0.,1.))*smile+.093*clamp(streetMood.z,0.,1.);
  return max(gentle,blinkAt(id,phase));
}
