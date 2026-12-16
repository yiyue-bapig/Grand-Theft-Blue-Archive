uniform mat4 toVehicle;
uniform vec4 headBulbs;
uniform vec4 rearBulbs;
uniform vec4 lampStrength;
uniform vec4 lightStops[17];
uniform float lampSteer;
uniform float driving;

vec4 beamEnd(float slope){
  float index=clamp(slope*(8./.72)+8.,0.,16.);
  int k=min(15,int(index));
  return mix(lightStops[k],lightStops[k+1],index-float(k));
}
// The reflector projects a wide, low fan under a much tighter cut-off.
// Measure distance in the car frame so the fan follows a ramp and its crest.
float reflectorBeam(vec3 q,vec4 channel,bool tail){
  float strength=dot(lampStrength,channel);
  if(strength==0.)return 0.;
  float z=abs(q.z);
  float throwDist=tail?rearBulbs.w:headBulbs.w;
  if(z>=throwDist)return 0.;
  float aim=q.x-(tail?0.:lampSteer)*z;
  float hot=aim/(.22+.157*z);
  float edge=aim/(.245+(tail?.604:.414)*z);
  float width=.36*exp(-hot*hot)+.64*(1.-smoothstep(.24,1.,abs(edge)));
  float below=(q.y+z*(tail?.19:.087))/(.21+z*(tail?.47:.257));
  float height=1.-smoothstep(.51,1.51,abs(below));
  float cutoff=1.-smoothstep(.074+z*.057,.214+z*(tail?.4:.136),q.y);
  float range=dot(beamEnd(q.x/max(.23,z)),channel);
  float shadow=1.-smoothstep(range+.024,range+.19+z*.032,z);
  float falloff=(1.-smoothstep(.55,1.,z/throwDist))/(1.+z*z*(tail?.22:.0132));
  return width*height*cutoff*shadow*falloff*strength;
}
vec3 vehicleIllumination(vec3 p,vec3 n,vec3 reflected,vec3 albedo,float rough,float wet){
  vec3 v=(toVehicle*vec4(p,1.)).xyz;
  if(abs(v.x)>10.||abs(v.y)>4.||v.z< -6.2||v.z>21.)return vec3(0.);
  vec3 q;
  float power;
  vec3 colour;
  if(v.z>headBulbs.z+.025){
    q=v-headBulbs.xyz;
    power=reflectorBeam(q,vec4(1.,0.,0.,0.),false);
    q.x+=2.*headBulbs.x;
    power+=reflectorBeam(q,vec4(0.,1.,0.,0.),false);
    colour=vec3(.939,.963,.977);
    q.x=v.x;
  }else if(v.z<rearBulbs.z-.025){
    q=v-rearBulbs.xyz;
    power=reflectorBeam(q,vec4(0.,0.,1.,0.),true);
    q.x+=2.*rearBulbs.x;
    power+=reflectorBeam(q,vec4(0.,0.,0.,1.),true);
    colour=vec3(.868,.133,.055);
    q.x=v.x;
  }else return vec3(0.);
  vec3 L=-normalize(q);
  float lambert=max(.0,dot(L,mat3(toVehicle)*n));
  float spec=pow(max(0.,dot(L,mat3(toVehicle)*reflected)),mix(72.,9.,rough));
  float facing=smoothstep(.0,.11,lambert);
  vec3 diffuse=(albedo+.074)*(.269+.724*sqrt(lambert));
  return (diffuse+(.065+.32*wet+.188*(1.-rough))*spec)*facing*power*colour;
}
