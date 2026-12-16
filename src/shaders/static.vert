#include <common>
#include <shadowmap_pars_vertex>
attribute vec4 paint;
#ifdef USE_INSTANCING
attribute vec3 boxSpan;
uniform float blackout;
uniform float grassReach;
#endif
uniform float cellSpace;
varying vec3 vWorld;
varying vec3 vAnchor;
varying vec2 vSpanMoment;
varying vec3 vN;
varying vec3 vPigment;
varying vec2 vUv;
flat varying int kind;
void main(){
  kind=int(paint.a*255.+.5);
  vUv=uv;
  vPigment=paint.rgb;
  vec4 worldPosition=vec4(position,1.);
#ifdef USE_INSTANCING
  worldPosition=instanceMatrix*worldPosition;
  if(kind==52){
    // The contour tapers along a curved blade anchored on the local slope.
    // The full near field is invariant to viewing angle and camera motion.
    vec3 root=(instanceMatrix*vec4(uv.x,0.,uv.y,1.)).xyz;
    float d=distance(root,cameraPosition)/grassReach;
    float size=1.-smoothstep(.59,1.,d);
    vec3 up=normalize(cross(instanceMatrix[2].xyz,instanceMatrix[0].xyz));
    vN=normalize(up+mat3(instanceMatrix)*vec3(normal.x,0.,normal.z));
    vPigment*=boxSpan;
    vUv=vec2(-2.,0.);
    kind=16;
    float flex=smoothstep(.0,.19,position.y+.017);
    vec3 drift=foliageOffset(16,root,vN,vec2(0.))*flex*.66;
    worldPosition.xyz=root+size*(worldPosition.xyz-root+drift);
  }else{
  // Three only supplies the instance define to this stage. Pole lights
  // and door fixtures lose power here, independent vehicle lights do not.
  if(blackout>.5&&(kind==12||kind==17)){
    kind=45;
    vPigment*=.58;
  }
  // These normals are axis aligned in the unit box. Use its unscaled
  // orientation and the same physical UV lengths as Build.box.
  vN=normalize(mat3(instanceMatrix)*normal);
  vec2 span=abs(normal.y)>.5?boxSpan.xz:(abs(normal.x)>.5?boxSpan.zy:boxSpan.xy);
  vUv=uv*span;
  if((kind==2||kind==46)&&span.x>span.y)vUv=vUv.yx;
  }
#else
  if(cellSpace>.5){
    vN=normalize(normal);
  }else{
    worldPosition=modelMatrix*worldPosition;
    vN=inverseTransformDirection(normalize(normalMatrix*normal),viewMatrix);
  }
  if(cellSpace!=1.)worldPosition.xyz+=foliageOffset(kind,worldPosition.xyz,vN,uv);
#endif
  vWorld=worldPosition.xyz;
  // For a panel with coordinates 0..L, interpolating U^2 gives L*U.
  // This recovers both real ends in the fragment without per-box metadata.
  vSpanMoment=vUv*vUv;
  // Strokes belong to the rest pose of sliding doors, petals and twig cards.
  // Static instanced beams use their scaled position, not the unit cube.
#ifdef USE_INSTANCING
  vAnchor=vWorld;
#else
  vAnchor=position;
#endif
  vec4 eyePosition=viewMatrix*worldPosition;
  gl_Position=projectionMatrix*eyePosition;
  // Lettering and panes sit only millimetres above their backing. At the
  // far side of the lake that spacing is below one hardware depth step.
  // Reserve a few clip-space ulps for those exposed faces. Keep the
  // real positions for shadows, material projection and oblique reflections.
  if((kind==14||kind==34||kind==8)&&gl_Position.w>24.&&dot(vN,cameraPosition-vWorld)>0.){
    float offset=kind==14?min(.00000048*gl_Position.w,.000082):min(.00000021*gl_Position.w,.000036);
    gl_Position.z-=offset*smoothstep(24.,62.,gl_Position.w);
  }
  // Both directional shadow projections use the same world-space normal.
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    #pragma unroll_loop_start
    for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
      vDirectionalShadowCoord[ i ]=directionalShadowMatrix[ i ]*
        (worldPosition+vec4(vN*directionalLightShadows[ i ].shadowNormalBias,0.));
    }
    #pragma unroll_loop_end
  #endif
}
