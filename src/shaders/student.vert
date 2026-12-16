#include <common>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
attribute vec4 paint;
uniform vec4 portraitFit[4];
varying vec3 wN,wP,base,local;
varying vec3 headX,headY,headZ;
varying vec3 restPoint;
varying float phase;
flat varying int tag;
void main(){
  vec3 transformed=position,objectNormal=normal;
  restPoint=position;
  tag=int(paint.a*255.+.5);
  local=vec3(uv,position.z);
  phase=(length(modelMatrix[0].xyz)-.927)*241.33;
  if(tag>=30&&tag<38){
    // Eyeballs and lashes carry their fully closed Y/Z in texture space.
    // The iris stays put as the eyelid slides across the curved eye.
    int id=eyeIndex(tag);
    vec4 inverseFit=portraitFit[id-8];
    float closed=lidClosure(float(id),phase);
    transformed.yz=mix(position.yz,uv,closed);
    local.xy=transformed.xy*inverseFit.xy+inverseFit.zw;
  }
  #include <skinbase_vertex>
  #include <skinning_vertex>
  #include <skinnormal_vertex>
  vec4 worldPosition=modelMatrix*vec4(transformed,1.);
  vec3 transformedNormal=normalize(normalMatrix*objectNormal);
  wP=worldPosition.xyz;
  wN=inverseTransformDirection(transformedNormal,viewMatrix);
  // Facial surfaces are rigid on the head. The same basis follows the
  // spring joints on hanging locks. Shared animal materials also have a
  // valid fallback when used without a skeleton.
  mat3 axes=mat3(modelMatrix);
  #ifdef USE_SKINNING
    axes=axes*mat3(skinMatrix);
  #endif
  headX=normalize(axes[0]);
  headY=normalize(axes[1]);
  headZ=normalize(axes[2]);
  base=paint.rgb;
  gl_Position=projectionMatrix*viewMatrix*worldPosition;
  #include <shadowmap_vertex>
}
