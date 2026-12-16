uniform float night;
uniform float artMix;
uniform float artInk;
varying vec3 line;
varying float skinMarker;
void main(){
  if(gl_FrontFacing){
    if(skinMarker<.999)discard;
    gl_FragColor=vec4(0.);
    return;
  }
  if(skinMarker>.01)discard;
  // Preserve the face-mask pass even when the outline slider is at zero.
  if(artMix>=1.&&artInk<=0.)discard;
  gl_FragColor=vec4(line*mix(vec3(1.),vec3(.648,.697,.856),night),1.);
}
