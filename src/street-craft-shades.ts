import {DynamicDrawUsage,Float32BufferAttribute,InstancedBufferAttribute,InstancedBufferGeometry,
  Mesh,ShaderMaterial,Sphere,type Group} from 'three'
import type {City} from './city'
import {sin,cos} from './math'
import type {Bay} from './street-craft-sites'

// Shadows projected on the back of the lit pane. The physical mullions,
// bookcases and blinds remain in front, with strictly local depth testing.
const vert=`
attribute vec4 center;
attribute vec4 info;
uniform float clockSec,windStrength,night,dusk,mirrorPass,viewMode;
varying vec2 at;
flat varying vec4 shape;
flat varying vec4 stride;
flat varying vec3 fabric;
void main(){
  float w=info.x,h=info.y,id=info.z,office=info.w;
  vec3 n=vec3(sin(center.w),0.,cos(center.w));
  vec3 right=vec3(n.z,0.,-n.x),up=vec3(0.,1.,0.);
  vec3 eye=cameraPosition-center.xyz;
  float distanceToWindow=length(eye);
  float facing=dot(eye,n)/max(.2,distanceToWindow);
  vec3 world=center.xyz+right*position.x*w+up*position.y*h+n*.011;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  if(viewMode>.5||facing<.053||mirrorPass>.5&&world.y<.18){
    gl_Position=vec4(2.,2.,2.,1.);
    return;
  }
  at=position.xy*vec2(w,h);
  float t=clockSec,idle=.37+.34*id;
  float cycle=fract(t/(13.+id*10.)+id*27.821);
  float dir=id<.5?-1.:1.;
  float resting=smoothstep(.341,.416,cycle)*(1.-smoothstep(.582,.657,cycle));
  float pace=(smoothstep(.085,.425,cycle)+smoothstep(.575,.914,cycle))*.5;
  float sway=.024*cos(t*8.31+id*21.)*(1.-resting);
  float parallax=clamp(dot(eye,right)/max(.28,dot(eye,n)),-.9,.9);
  float offset=(pace-.5)*(w+1.48)*dir-parallax*.105+idle*.088;
  float top=min(1.28,h*.823)*(.851+.13*id);
  float contrast=(.193+.368*night+.30*dusk)*smoothstep(.05,.45,facing);
  float depth=1.-smoothstep(24.,43.,distanceToWindow);
  shape=vec4(w,h,contrast*depth,id);
  stride=vec4(offset,top+sway-.084*resting,dir,resting);
  fabric=vec3(windStrength*(.7+.3*cos(id*42.+t*2.4)),t*1.54+id*31.,office);
}`
const frag=`
varying vec2 at;
flat varying vec4 shape;
flat varying vec4 stride;
flat varying vec3 fabric;
float oval(vec2 p,vec2 radius){
  return (length(p/radius)-1.)*min(radius.x,radius.y);
}
float sleeve(vec2 p,vec2 a,vec2 b,float width){
  vec2 q=p-a,v=b-a;
  float k=clamp(dot(q,v)/max(.0001,dot(v,v)),0.,1.);
  return length(q-v*k)-width*(1.-.34*k);
}
void main(){
  float seed=shape.w,wait=stride.w;
  vec2 uv=vec2((at.x-stride.x)*stride.z,at.y-stride.y);
  float lean=.031+wait*.068;
  float head=oval(uv-vec2(lean,-.159),vec2(.133,.168));
  float nose=oval(uv-vec2(lean+.116,-.184),vec2(.037,.028));
  float bun=oval(uv-vec2(lean-.134,-.09),vec2(.084,.071));
  float neck=oval(uv-vec2(.019,-.323),vec2(.067,.117));
  float body=oval(uv-vec2(-.013,-.882),vec2(.203,.516));
  float shoulders=oval(uv-vec2(.011,-.51),vec2(.204,.146));
  float sway=.105*cos(fabric.y*3.)*(1.-wait);
  vec2 elbow=vec2(.119+sway,-.73);
  vec2 hand=vec2(.233+sway,-.911+wait*.41);
  float arm=min(sleeve(uv,vec2(.03,-.492),elbow,.092),sleeve(uv,elbow,hand,.069));
  float shadow=min(min(min(head,nose),neck),min(min(body,shoulders),arm));
  if(fract(seed*7.81)>.49)shadow=min(shadow,bun);
  vec2 page=uv-hand;
  float book=max(abs(page.x+.28*page.y)-.079,abs(page.y-.08)-.137);
  if(wait>.51)shadow=min(shadow,book);
  float blur=clamp(fwidth(at.x)*.53+.014,.014,.086);
  float person=1.-smoothstep(-blur,blur,shadow);
  float q=at.y/shape.y;
  float x=abs(at.x)/shape.x;
  float ripple=sin(fabric.y+q*5.47)*(.008+.031*fabric.x)*(1.-q);
  float edge=.473-.092*q*q+ripple;
  float fold=.72+.28*sin((x-edge)*134.);
  float shade=smoothstep(edge-.014,edge+.014,x)*fold;
  float blind=mix(shade,.0,fabric.z);
  float mask=max(person,blind*.52);
  if(mask<.015)discard;
  gl_FragColor=vec4(mix(vec3(.139,.075,.105),vec3(.053,.099,.184),fabric.z),
    mask*shape.z);
}`
const buffer=(n:number)=>new InstancedBufferAttribute(new Float32Array(n*4),4).setUsage(DynamicDrawUsage)
export class ShadeBatch{
  private center:InstancedBufferAttribute
  private info:InstancedBufferAttribute
  private geo=new InstancedBufferGeometry()
  private mesh:Mesh<InstancedBufferGeometry,ShaderMaterial>
  private sphere=new Sphere()
  private n=0
  constructor(city:City,root:Group,count:number){
    const g=this.geo,u=city.studio.u
    this.center=buffer(count);this.info=buffer(count)
    g.boundingSphere=new Sphere()
    g.setAttribute('position',new Float32BufferAttribute([-.5,0,0,.5,0,0,.5,1,0,-.5,1,0],3))
    g.setIndex([0,1,2,0,2,3])
    g.setAttribute('center',this.center);g.setAttribute('info',this.info)
    const mat=new ShaderMaterial({uniforms:u,vertexShader:vert,fragmentShader:frag,transparent:true,depthWrite:false})
    this.mesh=new Mesh(g,mat)
    this.mesh.name='窗内 · 下班与晚读'
    this.mesh.renderOrder=3
    root.add(this.mesh)
  }
  begin(){this.n=0;this.geo.boundingSphere!.makeEmpty()}
  add(b:Bay){
    const {p,yaw,width:w,height:h}=b
    this.center.setXYZW(this.n,p.x,p.y,p.z,yaw)
    this.info.setXYZW(this.n++,w,h,b.key,+b.office)
    this.sphere.center.set(p.x+.011*sin(yaw),p.y+h/2,p.z+.011*cos(yaw))
    this.sphere.radius=Math.hypot(w,h)*.5+.01
    this.geo.boundingSphere!.union(this.sphere)
  }
  finish(){
    this.geo.instanceCount=this.n
    this.mesh.visible=this.n>0
    if(this.n)this.info.needsUpdate=this.center.needsUpdate=true
  }
}
