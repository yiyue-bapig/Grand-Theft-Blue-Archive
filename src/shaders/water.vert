#include <common>
#include <shadowmap_pars_vertex>
varying vec3 vWorld;
varying vec4 vLakeAxes;
flat varying float vLakeLevel;
void main(){
  vec4 wp=modelMatrix*vec4(position,1.);
  vec4 worldPosition=wp;
  vec3 transformedNormal=normalize(normalMatrix*normal);
  #include <shadowmap_vertex>
  vWorld=wp.xyz;
  // The lake is one quad. Interpolate two linear wave coordinates, not
  // their phases. Shore, wakes and the planar camera share the same level.
  vLakeAxes=vec4(mat2(.913,-.408,.408,.913)*wp.xz,
                 mat2(.622,.783,-.783,.622)*wp.xz);
  vLakeLevel=modelMatrix[3].y;
  gl_Position=projectionMatrix*viewMatrix*wp;
}
