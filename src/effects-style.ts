// Shared by the transparent meshes. Their own local coordinates travel with
// the particles, so bristles and catchlights don't swim across the viewport.
export const effectStyle=`
uniform float artStyle,artMix;
const vec3 paperFX=vec3(.978,.954,.899);
const vec3 blackFX=vec3(.067,.072,.084);
const vec3 sealFX=vec3(.774,.183,.106);
const vec3 pearlFX=vec3(1.035,.992,.929);
const vec3 apricotFX=vec3(1.,.785,.587);
const vec3 lilacFX=vec3(.555,.501,.711);
bool paintFX(){return artStyle>=6. && artMix>0.;}
bool brushFX(){return artStyle==7.;}
// Vary the loaded edge, open up dry channels and narrow the tip. The path
// parameter is continuous across neighbouring tyre and tailpipe segments.
float bristleFX(float x,float path,float grit){
  float run=x*9.6+.32*grit+.23*sin(1.77*path+x*4.);
  float split=abs(fract(run)-.5);
  float feather=smoothstep(.36,.88,abs(x))+.27;
  float aa=clamp(fwidth(run)*.51,.014,.5);
  float gap=1.-smoothstep(.116-aa,.117+aa,split);
  return 1.-clamp(feather*(.74+.55*grit),0.,.97)*gap*(1.-smoothstep(.13,.48,aa));
}
`
