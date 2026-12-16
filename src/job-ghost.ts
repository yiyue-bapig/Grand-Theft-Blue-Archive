import * as T from 'three'
import type {City} from './city'
import type {Course} from './challenges'
import type {DriverView} from './contracts'
import {Build,GeometrySet,K} from './geometry'
import {coachwork} from './automobile-body'
import {dimensions} from './automobile-parts'
import {chassis,crankset,pedal,steering,wheel} from './rides-cycle'
import {fittings,helm,hull} from './rides-launch'
import {abs,angle,clamp,cos,hypot,mix,sin,smooth,TAU,type Pt} from './math'

type Kind='mini'|'sedan'|'cycle'|'boat'
type Ride=DriverView & {rig?:{root:T.Object3D};pitch?:number;roll?:number;steer?:number}
// Fixed units keep the on-disk representation small and canonical. Last field
// is a cut before this sample (reset, missed ride or other discontinuity).
// ms, millimetres x/y/z, yaw/pitch/roll x 10000, steer x 1000, cm/s, cut.
type Frame=[number,number,number,number,number,number,number,number,number,number]
type Tape={version:1;route:string;kind:Kind;time:number;frames:Frame[];checksum:string}
const maxSamples=3001,maxTime=300000,period=100,round=Math.round
const prefix='shanhai:roam:2:ghost:'
const supported=(v:string):v is Kind=>v==='mini'||v==='sedan'||v==='cycle'||v==='boat'
const checksum=(s:string)=>{
  let h=0x811c9dc5
  for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619)
  return (h>>>0).toString(36)
}
const signature=(course:Course)=>{
  const mm=(p:Pt)=>p.map(n=>round(n*1000))
  return checksum(JSON.stringify([course.id,course.vehicle,mm(course.start),round(angle(course.yaw)*10000),
    course.points.map(c=>[...mm(c.pos),round(c.radius*1000)])]))
}
const digest=(route:string,kind:Kind,t:number,frames:Frame[])=>checksum(JSON.stringify([route,kind,t,frames]))
const distance=(a:Frame,b:Frame)=>hypot(a[1]-b[1],a[2]-b[2],a[3]-b[3])*.001
const split=(a:Frame,b:Frame)=>{
  const ms=b[0]-a[0]
  return ms>218||distance(a,b)>.74+.054*ms
}
function valid(f:Frame){
  return Array.isArray(f)&&f.length===10&&f.every(Number.isSafeInteger)&&f[0]>=0&&f[0]<=maxTime&&
    abs(f[1])<300000&&abs(f[3])<300000&&f[2]>-12000&&f[2]<128000&&abs(f[4])<=31416&&
    abs(f[5])<=15709&&abs(f[6])<=15709&&abs(f[7])<=1000&&abs(f[8])<=6500&&(f[9]===0||f[9]===1)
}
function decode(raw:string,route:string,kind:Kind):Tape|null{
  if(raw.length>260000)return null
  let tape:Tape
  try{tape=JSON.parse(raw)}catch{return null}
  if(!tape||tape.version!==1||tape.kind!==kind||tape.route!==route||!Number.isSafeInteger(tape.time))return null
  const f=tape.frames
  if(!Array.isArray(f)||f.length<2||f.length>maxSamples)return null
  for(let i=0;i<f.length;i++){
    if(!valid(f[i]))return null
    if(i&&(f[i][0]-f[i-1][0]<period||(!f[i][9]&&split(f[i-1],f[i]))))return null
  }
  if(tape.time!==f[f.length-1][0]||tape.checksum!==digest(route,kind,tape.time,f))return null
  return tape
}

// Interpolate at rendering time, not once per 100 ms sample. The harmonic
// tangents keep each coordinate monotone at apexes and on changing slopes.
function position(frames:Frame[],i:number,k:1|2|3,u:number){
  const a=frames[i],b=frames[i+1],p=frames[i-1],q=frames[i+2]
  const t=b[0]-a[0],delta=b[k]-a[k]
  const tangent=(d:number)=>delta*d<=0?0:2*delta*d/(delta+d)
  const left=p&&!a[9]?tangent((a[k]-p[k])*t/(a[0]-p[0])):delta
  const right=q&&!q[9]?tangent((q[k]-b[k])*t/(q[0]-b[0])):delta
  const v=1-u
  return (a[k]+delta*u*u*(3-2*u)+left*v*v*u-right*v*u*u)*.001
}

// The replay has no body in Space, lights, shadows, audio or interaction.
// It is composited over the opaque scene, but cannot be seen through walls.
const vertex=`
attribute vec4 paint;
uniform float mirrorPass,viewMode;
varying vec3 viewAxis;
varying vec3 at;
varying float height;
varying float value;
flat varying float band;
void main(){
  vec4 eye=modelViewMatrix*vec4(position,1.);
  viewAxis=normalize(normalMatrix*normal);
  at=eye.xyz;
  height=(modelMatrix*vec4(position,1.)).y;
  value=dot(paint.rgb,vec3(.28,.58,.14));
  band=floor(paint.a*255.+.5);
  gl_Position=projectionMatrix*eye;
  if(mirrorPass>.5||viewMode>.5)gl_Position=vec4(2.,2.,2.,1.);
}`
const fragment=`
uniform float alpha,seconds,base;
varying vec3 viewAxis;
varying vec3 at;
varying float height;
varying float value;
flat varying float band;
void main(){
  float eye=abs(dot(normalize(viewAxis),normalize(-at)));
  float rim=pow(max(0.,1.-eye),2.1);
  float h=height-base;
  float wave=.5+.5*sin(35.*h-seconds*3.1);
  vec3 shade=mix(vec3(.02,.425,.45),vec3(.32,.974,.82),value*.78+rim*.22);
  float opacity=.063+.17*rim+.036*wave;
  if(band==27.)opacity*=.46;
  if(band==26.)shade*=.68;
  if(band==7.)opacity+=.036;
  if(band>=200.||band==12.){opacity=.32;shade=vec3(.72,1.,.87);}
  if(band==91.){opacity=.53;shade=vec3(.63,1.,.905);}
  if(band==92.){opacity=.75;shade=vec3(.79,1.,.89);}
  gl_FragColor=vec4(shade,opacity*alpha*smoothstep(.52,1.47,-at.z));
}`
const glass=0x35cebf,ice=0xc9ffed
const line=91,arrow=92
const sides=[-1,1]
// A pair of swept chevrons points along local +Z. Sloping them up towards
// the nose makes the direction readable in a low chase view as well.
function chevrons(g:Build,h:number,z:number,size:number){
  for(const s of sides)for(let i=0;i<2;i++){
    const tip=z-i*.235*size,y=h-.043*i*size
    const p=(x:number,v:number):Pt=>[x*s*size,y+v*size*.32,tip+v*size]
    g.quad(p(0,0),p(.37,-.213),p(.37,-.325),p(0,-.108),ice,arrow)
  }
}
type Model={node:T.Group;animate:(distance:number,steer:number,speed:number,time:number)=>void}
function silhouette(city:City,kind:Kind,material:T.ShaderMaterial):Model{
  const node=new T.Group()
  node.name='个人最佳 · '+kind
  const part=(draw:(g:Build)=>void,parent:T.Object3D=node)=>{
    const geo=new GeometrySet(city.space,city.studio.atlas,true)
    draw(new Build(geo))
    const mesh=new T.Mesh(geo.get(0,0,0).finish(),material)
    mesh.renderOrder=10
    parent.add(mesh)
    return mesh
  }
  // Reuse the designers' curves but only construct independent, unlit
  // geometry. Creating a normal ride here would insert a second collider.
  if(kind==='boat'){
    part(g=>{
      hull(g,glass);fittings(g,glass)
      for(const s of sides){
        const rail:Pt[]=[[s*.25,.53,-1.687],[s*.676,.45,-1.21],[s*.76,.395,-.37],
          [s*.733,.418,.46],[s*.66,.5,.923],[s*.511,.55,1.231],[s*.277,.68,1.527],[0,.812,1.743]]
        for(let j=1;j<rail.length;j++)g.rod(rail[j-1],rail[j],.015,ice,line)
      }
      chevrons(g,.996,.14,1.08)
    })
    const control=part(g=>helm(g,glass))
    control.position.set(0,.686,.112)
    control.rotation.set(-.27,0,0,'XZY')
    return {node,animate(_d,steer){control.rotation.z=-steer*.95}}
  }
  if(kind==='cycle'){
    part(g=>{chassis(g,glass);chevrons(g,1.262,.052,.638)})
    const rear=part(wheel)
    rear.position.set(0,.30,-.478)
    const fork=part(g=>steering(g.at(0,0,-.35),glass))
    fork.position.z=.35
    const front=rear.clone();front.position.z=.128;fork.add(front)
    const crank=part(g=>crankset(g,glass));crank.position.set(0,.30,.062)
    const pedals=sides.map(s=>{
      const p=part(pedal,crank)
      p.position.set(.138*s,.134*s,0)
      return p
    })
    return {node,animate(d,steer){
      rear.rotation.x=front.rotation.x=d/.3
      fork.rotation.y=steer*.27
      crank.rotation.x=d*2.35
      for(const p of pedals)p.rotation.x=-crank.rotation.x
    }}
  }
  const c=dimensions(kind,glass)
  part(g=>{
    coachwork(g,c,true)
    for(const s of sides){
      g.rod([s*(c.W-.027),.363,-c.A+c.R+.03],[s*(c.W-.027),.363,c.A-c.R-.03],.016,ice,line)
      const frame:Pt[]=[[s*(c.W-.104),.842,c.front],[s*(c.W-.164),1.405,c.mini?.31:.28]]
      if(!c.mini)frame.push([s*(c.W-.216),1.44,-.721],[s*(c.W-.101),.886,c.rear])
      for(let j=1;j<frame.length;j++)g.rod(frame[j-1],frame[j],.017,ice,line)
      g.rod([s*.124,.658,-c.B-.06],[s*.462,.658,-c.B-.06],.018,ice,line)
    }
    chevrons(g,c.mini?1.393:1.664,c.mini?-.38:.108,1.04)
  })
  const wheels:T.Mesh[]=[]
  // The distant shell already has tires. Only the vanes and outer rim
  // need to spin; the swept design gives a clear indication of motion.
  const pattern=part(g=>{
    const p=(a:number,r:number):Pt=>[0,r*cos(a)*c.R,r*sin(a)*c.R]
    for(let j=0;j<32;j++)g.rod(p(j*TAU/32,.755),p((j+1)*TAU/32,.755),.009,ice,line,4)
    for(let i=0;i<6;i++){
      const a=i*TAU/6
      g.quad(p(a-.2,.13),p(a+.075,.636),p(a+.32,.636),p(a+.18,.13),ice,i===0?arrow:line)
    }
  })
  for(const s of sides)for(const dir of sides){
    const rim=wheels.length===0?pattern:pattern.clone()
    rim.position.set(s*(c.track+c.tread*.5+.009),c.R,dir*c.A)
    if(rim!==pattern)node.add(rim)
    wheels.push(rim)
  }
  return {node,animate(d){for(const wheel of wheels)wheel.rotation.x=d/c.R}}
}

export class BestLap{
  private course:Course|null=null
  private kind:Kind='mini'
  private key=''
  private route=''
  private previous:Tape|null=null
  private distance:number[]=[]
  private index=0
  private fresh:Frame[]=[]
  private readonly last:Frame=[0,0,0,0,0,0,0,0,0,0]
  private bad=false
  private cut=false
  private tick=-1
  private readonly sessions=new Map<string,Tape>()
  private readonly models=new Map<Kind,Model>()
  private readonly material:T.ShaderMaterial
  private model:Model|null=null
  saved=false
  get hasGhost(){return this.previous!==null}
  get bestTime(){return (this.previous?.time??0)*.001}
  get visible(){return !!this.model?.node.visible}
  constructor(private city:City){
    const {viewMode,mirrorPass}=city.studio.u
    this.material=new T.ShaderMaterial({
      uniforms:{alpha:{value:1},seconds:{value:0},base:{value:0},viewMode,mirrorPass},
      vertexShader:vertex,fragmentShader:fragment,
      transparent:true,depthTest:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true
    })
  }
  private read(){
    const temporary=this.sessions.get(this.key)
    let disk:Tape|null=null
    try{
      const raw=localStorage.getItem(this.key)
      if(raw!==null){
        disk=decode(raw,this.route,this.kind)
        if(!disk)localStorage.removeItem(this.key)
      }
    }catch{/* A file URL may have session-only storage. */}
    if(temporary?.route===this.route&&(!disk||temporary.time<disk.time))return temporary
    return disk
  }
  begin(course:Course){
    this.cancel()
    this.saved=false
    if(course.kind!=='race'||!supported(course.vehicle))return
    this.course=course;this.kind=course.vehicle
    this.key=prefix+course.id
    this.route=signature(course)
    this.previous=this.read()
    if(!this.previous)return
    const f=this.previous.frames,d=this.distance
    d[0]=0
    for(let i=1;i<f.length;i++){
      const delta=f[i][9]?0:distance(f[i-1],f[i])
      d[i]=d[i-1]+(f[i-1][8]+f[i][8]<0?-delta:delta)
    }
    let model=this.models.get(this.kind)
    if(!model){
      model=silhouette(this.city,this.kind,this.material)
      this.models.set(this.kind,model)
    }
    this.model=model
    model.node.visible=false
    this.city.dynamic.add(model.node)
  }
  record(elapsed:number,vehicle:DriverView|null){
    if(!this.course||this.bad)return
    const ms=round(elapsed*1000)
    if(!Number.isFinite(ms)||ms<0||ms<this.tick||ms>maxTime){this.bad=true;return}
    this.tick=ms
    if(!vehicle||vehicle.kind!==this.kind){this.cut=true;return}
    // Retain only a scratch endpoint between samples, so crossing a finish
    // gate between two tenths still captures the true time and final pose.
    const ride=vehicle as Ride,root=ride.rig?.root
    const p=ride.pos,last=this.last
    last[0]=ms
    last[1]=round(p.x*1000)
    last[2]=round((root?.position.y??p.y)*1000)
    last[3]=round(p.z*1000)
    last[4]=round(angle(ride.yaw)*10000)
    last[5]=round((root?.rotation.x??ride.pitch??0)*10000)
    last[6]=round((root?.rotation.z??ride.roll??0)*10000)
    last[7]=round((ride.steer??0)*1000)
    last[8]=round(ride.speed*100)
    last[9]=+this.cut
    if(!valid(last)){this.bad=true;return}
    const prev=this.fresh.at(-1)
    if(!prev||ms-prev[0]>=period){
      if(this.fresh.length>=maxSamples){this.bad=true;return}
      if(prev&&split(prev,last))last[9]=1
      this.fresh.push([...last])
      this.cut=false
    }
  }
  finish(newBest:boolean){
    this.saved=false
    try{
      if(!this.course||this.bad||this.fresh.length<2||this.tick!==this.last[0])return
      if(!newBest&&this.previous&&this.tick>=this.previous.time)return
      // Multiple tabs can race the same course. Re-read before committing
      // instead of replacing a faster run that finished while we were out.
      const prior=this.read()
      if(prior&&prior.time<=this.tick)return
      const frames=this.fresh
      if(frames[frames.length-1][0]!==this.tick){
        const penultimate=frames[frames.length-2]
        const end:Frame=[...this.last]
        if(frames[frames.length-1][9]||split(penultimate,end))end[9]=1
        frames[frames.length-1]=end
      }
      const route=this.route,kind=this.kind,time=this.tick
      const tape:Tape={route,kind,time,frames,version:1,checksum:digest(route,kind,time,frames)}
      try{
        localStorage.setItem(this.key,JSON.stringify(tape))
        this.sessions.delete(this.key)
        this.saved=true
      }catch{
        // Never evict game saves or the leaderboard to make space for a lap.
        this.sessions.set(this.key,tape)
      }
    }finally{this.cancel()}
  }
  cancel(){
    if(this.model){
      this.model.node.visible=false
      this.model.node.removeFromParent()
    }
    this.model=null;this.previous=null;this.course=null
    this.fresh=[];this.distance=[];this.index=0
    this.tick=-1;this.bad=this.cut=false
  }
  update(elapsed:number,vehicle:DriverView|null,show:boolean){
    const model=this.model,tape=this.previous
    if(!model||!tape)return
    const node=model.node,frames=tape.frames,t=elapsed*1000
    node.visible=false
    if(!show||!vehicle||vehicle.kind!==this.kind||!Number.isFinite(t)||t<frames[0][0]||t>=tape.time)return
    let i=this.index
    while(i>0&&t<frames[i][0])i--
    while(i<frames.length-2&&t>=frames[i+1][0])i++
    this.index=i
    const a=frames[i],b=frames[i+1]
    if(b[9])return
    const u=clamp((t-a[0])/(b[0]-a[0]),0,1)
    node.position.set(position(frames,i,1,u),position(frames,i,2,u),position(frames,i,3,u))
    const yaw=a[4]*.0001+angle((b[4]-a[4])*.0001)*u
    node.rotation.set(mix(a[5],b[5],u)*.0001,yaw,mix(a[6],b[6],u)*.0001,'YXZ')
    // The ghost may overtake from behind or cross the player's view.
    // Fade at BOTH ends of the camera boom so neither gets a faceful.
    const eye=this.city.studio.camera.position
    const separation=node.position.distanceTo(vehicle.pos)
    const len=this.kind==='cycle'?1.55:this.kind==='sedan'?4.34:3.48
    const cameraDistance=node.position.distanceTo(eye)
    const alpha=smooth(len*.51,len*1.26,separation)*smooth(len*.5,len*1.19,cameraDistance)
      *(1-smooth(105,155,cameraDistance))*smooth(0,336,tape.time-t)*smooth(0,175,t-frames[0][0])
    if(alpha<.008)return
    const uniform=this.material.uniforms
    uniform.alpha.value=alpha
    uniform.seconds.value=elapsed
    uniform.base.value=node.position.y
    model.animate(mix(this.distance[i],this.distance[i+1],u),mix(a[7],b[7],u)*.001,mix(a[8],b[8],u)*.01,elapsed)
    node.visible=true
  }
}
