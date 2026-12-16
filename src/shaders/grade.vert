varying vec2 vUv;
#ifdef QUAD_SUN
uniform highp sampler2D depthMap;
uniform vec2 pixel;
uniform vec3 sunPoint;
flat out float solarVisibility;
#endif
void main(){
  vUv=uv;
  gl_Position=vec4(position.xy,0.,1.);
#ifdef QUAD_SUN
  // The lens samples one and the same sun disc from the current frame.
  // Attribute-free visibility is constant on both triangles of the quad.
  solarVisibility=0.;
  if(sunPoint.z>.01&&all(greaterThan(sunPoint.xy,vec2(.001)))&&all(lessThan(sunPoint.xy,vec2(.999)))){
    float cover=0.;
    vec2 optical=vec2(pixel.y/pixel.x,1.);
#ifdef LITE_BUILD
#ifdef COMPACT_BUILD
    // Centre plus an equilateral ring: zero centroid and the same mean
    // squared radius as the five-point disc. No per-fragment trigonometry.
    vec2 radius=.008/optical;
    cover=smoothstep(.99994,.999999,textureLod(depthMap,sunPoint.xy,0.).r);
    cover+=smoothstep(.99994,.999999,textureLod(depthMap,sunPoint.xy+radius*vec2(0.,1.15470054),0.).r);
    cover+=smoothstep(.99994,.999999,textureLod(depthMap,sunPoint.xy+radius*vec2(-1.,-.57735027),0.).r);
    cover+=smoothstep(.99994,.999999,textureLod(depthMap,sunPoint.xy+radius*vec2(1.,-.57735027),0.).r);
    cover*=sunPoint.z*.25;
#else
    // Match the centre, outer radius and total weight of the sun probe.
    for(int i=0;i<5;i++){
      float a=2.39996*float(i);
      vec2 p=sunPoint.xy+vec2(cos(a),sin(a))*.004*sqrt(2.*float(i))/optical;
      cover+=smoothstep(.99994,.999999,textureLod(depthMap,p,0.).r);
    }
    cover=cover*sunPoint.z/5.;
#endif
#else
    for(int i=0;i<9;i++){
      float a=2.39996*float(i);
      vec2 p=sunPoint.xy+vec2(cos(a),sin(a))*.004*sqrt(float(i))/optical;
      cover+=smoothstep(.99994,.999999,textureLod(depthMap,p,0.).r);
    }
    cover=cover*sunPoint.z/9.;
#endif
    solarVisibility=cover;
  }
#endif
}
