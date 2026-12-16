#include <common>
#include <skinning_pars_vertex>
attribute vec4 paint;
uniform vec2 canvasSize;
uniform bool faceMask;
uniform vec3 sunDir;
uniform float mirrorPass;
uniform float artStyle;
uniform float artMix;
uniform float artInk;
varying vec3 line;
varying float skinMarker;
void main(){
  skinMarker=0.;
  int id=int(paint.w*255.+.5);
  if(id==15||id==18)id=17;
  // The small eye layers and the luminous halo already have hand-drawn
  // edges. Suppress them completely, including during a blink.
  if(id>=28 || mirrorPass>.5 || isOrthographic){
    gl_Position=vec4(2.,2.,2.,1.);
    line=vec3(0.);
    return;
  }
  vec3 transformed=position,objectNormal=normal;
  #include <skinbase_vertex>
  #include <skinning_vertex>
  #include <skinnormal_vertex>
  vec3 norm=normalize(normalMatrix*objectNormal);
  vec4 world=modelMatrix*vec4(transformed,1.);
  vec4 clip=projectionMatrix*viewMatrix*world;
  // Draw the front of the cheek in the original position. Its depth
  // test excludes hair, eyes, glasses and any prop held over the face.
  bool head=id>=24;
  if(faceMask && head && dot(norm,normalize(-(viewMatrix*world).xyz))>.097){
    skinMarker=1.;
    line=vec3(0.);
    gl_Position=clip;
    gl_Position.z-=.00000071*clip.w;
    return;
  }
  bool hair=(id==16 || id==1);
  bool skin=(head || id==2);
  float width=head?mix(.897,1.075,smoothstep(1.238,1.307,uv.y)):
    hair?.885:skin?.712:(id==17||id==23)?.783:.548;
  float nib=artStyle==1.?1.21:artStyle==2.?.731:artStyle==3.?.957:
    artStyle==4.?.68:artStyle==5.?.323:artStyle==6.?1.145:artStyle==7.?.874:.822;
  width*=mix(1.,nib*min(1.64,1.79*artInk),artMix);
  if(artStyle==6.)width*=1.-artMix*(.367*smoothstep(.033,.891,norm.y)+.109*abs(norm.z));
  if(artStyle==7.)width*=1.-artMix*(.246*smoothstep(-.49,.71,norm.y)+.121*abs(norm.z));
  if(artStyle==3.){
    float root=hair?smoothstep(1.36,1.489,position.y):0.;
    float hem=id==17||id==23?1.-smoothstep(.026,.128,abs(position.y-.739)):0.;
    width*=1.+artMix*(.453*root+.412*hem-(head?.171:.052));
  }
  width*=1.-smoothstep(2.1,6.63,clip.w);
  // Offset in pixels. A small depth bias keeps the expanded back surface
  // behind the cheek and any straps crossing the garment.
  clip.xy+=norm.xy*(2.*width*clip.w)/max(canvasSize,vec2(1.));
  float bias=hair?.0038:skin?.00083:.00145;
  clip.z+=abs(projectionMatrix[3].z)*bias/max(.08,clip.w);
  gl_Position=clip;
  float sun=smoothstep(-.31,.629,dot(inverseTransformDirection(norm,viewMatrix),sunDir));
  vec3 dye=skin?vec3(.19,.102,.152):vec3(.083,.049,.108)+paint.rgb*vec3(.123,.085,.114);
  line=dye+vec3(.061,.033,.039)*sun;
  vec3 pigment=skin?vec3(.92,.54,.49):paint.rgb;
  vec3 tone=line*.80+pigment*.118;
  if(artStyle==1.)tone=vec3(.079,.058,.183)+pigment*vec3(.198,.171,.231);
  if(artStyle==2.)tone=line*.69+vec3(.074,.046,.069)+sun*vec3(.127,.065,.023);
  if(artStyle==3.)tone=vec3(.047,.136,.139)+pigment*vec3(.083,.104,.081);
  if(artStyle==4.)tone=vec3(.257,.174,.161)+pigment*vec3(.25,.247,.223);
  if(artStyle==5.)tone=line*.65+pigment*.251;
  if(artStyle==6.)tone=vec3(.057,.032,.094)+pigment*vec3(.179,.086,.111)+vec3(.081,.031,.058)*sun;
  if(artStyle==7.)tone=vec3(.112,.123,.15)+vec3(.134,.105,.082)*sun;
  line=mix(line,tone,artMix);
}
