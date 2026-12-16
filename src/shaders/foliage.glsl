uniform float clockSec;
uniform float breeze;
uniform float windStrength;
uniform float foliageGust;
uniform vec4 shockWind;
uniform vec4 rotorWind;
uniform float trample;
uniform vec3 subject;
uniform float driving;
uniform mat4 toVehicle;
uniform vec4 headBulbs;
// Geometry and its near shadow share this deformation. Roots of the grass
// cards and flag attachments stay fixed even in heavy rain.
vec3 foliageOffset(int k,vec3 p,vec3 n,vec2 uv){
  if(k==32){
    float f=sin(p.x*2.8-breeze*3.)+.44*sin(clockSec*5.+p.y*6.);
    return vec3(n.x,0.,n.z)*max(0.,1.-uv.y)*f*(.086+.185*windStrength);
  }
  if(k!=9&&k!=15&&k!=16&&k!=31&&k!=35&&k!=36&&k!=42&&k!=43)return vec3(0.);
  float phase=dot(p.xz,vec2(.49,.32))-breeze*2.;
  float gust=sin(dot(p.xz,vec2(.217,-.114))-breeze*.864);
  float w=sin(phase+.19*gust)+.38*sin(p.y*5.3+clockSec*3.8+p.x);
  float force=(k==9||k==42)?.044:k==43?.065:k==31?.008:k==36?.086:k==35?.055:.022;
  float strength=(.62+1.31*windStrength)*(.985+.26*gust);
  if(k==15){
    if(uv.x< -4.){
      float swing=.076*strength*sin(uv.x*.461-breeze*2.+uv.y*.43);
      float tip=uv.y*uv.y;
      return vec3(swing+.052*foliageGust,.61*swing*swing,swing*.42)*tip;
    }
    return vec3(0.,.032*tanh(.62*w*strength),0.);
  }
  float tip=k==16&&uv.x>1.99?1.-smoothstep(.013,.98,fract(uv.y*4.)):1.;
  // Keep calm-weather canopy movement below a shadow texel. The depth
  // and colour passes still use identical foliage, gust and contact poses.
  if(k==9||k==42||k==43||k==16)strength*=mix(.22,1.,smoothstep(.24,.68,windStrength));
  vec3 movement=vec3(1.,-.118*abs(w),.35+.316*gust)*w*force*strength;
  if(foliageGust>0.)movement+=vec3(1.,-.32,.35)*force*(1.72+.51*gust)*foliageGust;
  if(shockWind.w>0.){
    vec3 v=p-shockWind.xyz;
    float r2=dot(v,v);
    if(r2<72.){
      float pulse=(1.-smoothstep(.6,72.,r2))*shockWind.w;
      movement+=vec3(v.x,-.34,v.z)*inversesqrt(.33+r2)*pulse*min(.58,force*8.);
    }
  }
  // Ground-relative rotor outwash. The shared contact plane keeps the
  // verge under a bridge still when a helicopter lands on its deck.
  if(rotorWind.w>.001){
    vec3 v=p-rotorWind.xyz;
    float r2=dot(v.xz,v.xz);
    if(r2<54.&&v.y>-.64&&v.y<5.){
      float pulse=rotorWind.w*(1.-smoothstep(2.,54.,r2))*(1.-smoothstep(1.4,5.,v.y));
      vec2 roll=v.xz+vec2(-v.z,v.x)*.31;
      float forceJet=(k==16?.28:min(.26,force*3.4))*(.87+.13*w);
      movement+=vec3(roll.x,-1.28,roll.y)*inversesqrt(1.7+r2)*pulse*forceJet;
    }
  }
  // Keep a single final displacement even for the constant blade variant.
  // The D3D compiler can lose the return value on an inner early exit.
  if(k==16&&abs(trample)>.001&&dot(p-subject,p-subject)<=81.){
    vec3 gap=p-subject;
    float weight=abs(trample);
    if(driving>.5){
      vec3 local=(toVehicle*vec4(p,1.)).xyz;
      float wheel=headBulbs.z<1.9?.643:.747;
      float track=abs(abs(local.x)-wheel);
      float recovery=smoothstep(.73,1.,-local.z*trample)*smoothstep(.72,1.,weight);
      float lengthwise=1.-smoothstep(headBulbs.z-.27,headBulbs.z+.25+3.6*recovery,abs(local.z));
      float sweep=lengthwise*(1.-smoothstep(.12,.45,track))*(1.-smoothstep(.28,.82,abs(local.y)));
      vec3 bend=vec3(sign(local.x)*.134,-.143,-.173*sign(trample))*sweep*weight;
      movement+=bend*mat3(toVehicle);
    }else{
      float push=(1.-smoothstep(.18,.69,length(gap.xz)))*(1.-smoothstep(.39,1.,abs(gap.y)));
      movement+=vec3(gap.x,-.165,gap.z)*push*weight*.544;
    }
  }else if((k==9||k==42||k==43)&&trample>.15&&driving<.5){
    vec3 v=p-subject;
    float press=(1.-smoothstep(.06,.77,dot(v.xz,v.xz)))*(1.-smoothstep(.84,1.43,abs(v.y-.6)));
    movement+=vec3(v.x,-.1,v.z)*press*trample*.46;
  }
  return movement*tip;
}
