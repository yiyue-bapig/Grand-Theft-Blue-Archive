#include <common>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
attribute vec3 pigment;
attribute vec4 detail;
attribute float region;
attribute float border;
attribute vec2 relief;
uniform float stroke;
uniform float pixels;
uniform float artStyle;
uniform float artMix;
uniform float artInk;
varying vec3 vN;
varying vec3 vWorld;
varying vec2 vUV;
varying float strength;
varying float threadSize;
varying vec3 vPigment;
varying vec4 vDetail;
flat varying int vRegion;
varying vec3 localP;
varying vec3 vFibre;
varying vec2 vRelief;
uniform vec3 sunDir;

// Curves that were actual embroidery in the sculpt. Their material has
// no outline, because the thread itself is already a piece of line art.
float springThread(int id,vec3 dye,float borderSize){
  if(borderSize>.001)return 0.;
  if(id==8&&dye.r<.17)return .00069;
  if((id==10||id==11)&&dye.g<.57)return dye.r>.74?.00072:.00101;
  if(id==16||id==17)return dye.r<.60?.00153:.00091;
  if(id==15||id==18||id==20)return .0011;
  if(id==19)return .00135;
  if(id>=23&&id<=25&&dye.g<.58)return .00093;
  if(id==26&&dye.g<.6)return .00102;
  return 0.;
}
void main(){
  vPigment=pigment;
  vDetail=detail;
  vRegion=int(region+.5);
  #include <skinbase_vertex>
  mat4 skin=bindMatrixInverse*(skinWeight.x*boneMatX+skinWeight.y*boneMatY+skinWeight.z*boneMatZ+skinWeight.w*boneMatW)*bindMatrix;
  vec3 transformed=(skin*vec4(position,1.)).xyz;
  vec3 objectNormal=mat3(skin)*normal;
  vec3 flow=mat3(skin)*vec3(0.,1.,0.);
  vec4 worldPosition=modelMatrix*vec4(transformed,1.);
  vec3 transformedNormal=normalize(normalMatrix*objectNormal);
  vN=inverseTransformDirection(transformedNormal,viewMatrix);
  // The fibre axis moves with each strand as the head turns.
  vFibre=mat3(modelMatrix)*flow;
  vRelief=vec2(relief.x,(relief.y-128./255.)*2.);
  vUV=uv;vWorld=worldPosition.xyz;localP=position;
  gl_Position=projectionMatrix*viewMatrix*worldPosition;
  strength=(vRegion==27)?0.:border;
  threadSize=0.;
  float distanceZ=max(.05,gl_Position.w);
  vec2 screen=transformedNormal.xy/max(.62,length(transformedNormal.xy));
  screen*=vec2(projectionMatrix[0].x/projectionMatrix[1].y,1.)*(2./max(1.,pixels))*gl_Position.w;
#ifdef INK_ONLY
  {
    float nib=artStyle==1.?1.21:artStyle==2.?.731:artStyle==3.?.957:
      artStyle==4.?.68:artStyle==5.?.323:artStyle==6.?1.145:artStyle==7.?.874:.822;
    float gain=mix(1.,nib*min(1.64,1.79*artInk),artMix);
    if(artStyle==6.){
      // Finer strokes on the upper rim let the hair and pearl lights through.
      gain*=1.-artMix*(.367*smoothstep(.033,.891,transformedNormal.y)+.109*abs(transformedNormal.z));
    }
    if(artStyle==7.)gain*=1.-artMix*(.246*smoothstep(-.49,.71,transformedNormal.y)+.121*abs(transformedNormal.z));
    if(artStyle==3.){
      // Leave the cheek light, press on the crown and the folded hem.
      float root=smoothstep(1.39,1.494,position.y);
      float hem=1.-smoothstep(.021,.096,abs(position.y-.718));
      gain*=1.+artMix*(.428*root+.359*hem-.066);
    }
    // Keep the silhouette wider than a single sample in *every* style.
    // At small apparent widths carry ink strength in colour, avoiding a
    // broken one-pixel dotted line on bare legs, cuffs and the skirt.
    float desired=gain*stroke*strength*min(1.3,4.6/distanceZ);
    float thickness=max(desired,1.19*smoothstep(.025,.17,strength));
    strength=desired;
    gl_Position.xy+=screen*thickness;
    gl_Position.z+=.000016*gl_Position.w;
  }
#else
  #include <shadowmap_vertex>
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    if(vRegion<=7||vRegion==12){
      // Sample the world shadow on a smooth face receiver, leaving tiny
      // cheek triangles and lid normals out of the shadow depth slope.
      // Real hair, nose and brim shading are restored in head space.
      vec3 pad=position;
      if(vRegion<=7)pad.z=mix(.102,pad.z,.12);
      vec3 receiver=(modelMatrix*skin*vec4(pad,1.)).xyz+sunDir*(vRegion==12?.049:.12);
      #pragma unroll_loop_start
      for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
        vDirectionalShadowCoord[ i ]=directionalShadowMatrix[ i ]*vec4(receiver,1.);
      }
      #pragma unroll_loop_end
    }
  #endif
  float diameter=springThread(vRegion,pigment,border);
  if(diameter>0.){
    threadSize=.5*abs(projectionMatrix[1].y)*pixels*diameter/distanceZ;
    gl_Position.xy+=screen*(.69*max(0.,1.38-threadSize));
    gl_Position.z-=.000072/distanceZ;
  }
#endif
}
