import type {Vector3} from 'three'
import type {GameCue,Person,TransferPose} from './contracts'
import type {Car} from './motors-chassis'
import type {Space} from './space'
import {abs,angle,atan2,clamp,cos,hypot,max,min,mix,PI,sat,sin,smooth,turn,vec,type XZ} from './math'
import {Footwork} from './locomotion'

type Mode=TransferPose['mode']
type Landing={anchor:Vector3,corner:Vector3,open:Vector3,aside:Vector3,driver:Vector3,side:number}
type DoorRigData={doorHandle?:(side:number,open:number,out:Vector3,inside?:boolean)=>Vector3}
const delta:XZ=[0,0]

// Walk around a stationary car, including its bumpers. Each segment is
// checked with the same upright capsule used on foot, so pressing F beside
// a low fence cannot send the avatar straight through it or across the hood.
function ground(space:Space,car:Car,x:number,z:number){
  const h=space.ground(x,z,car.pos.y+.41,car.body,false)
  if(!h.body||h.height<car.pos.y-.53||h.height< -2.9)return
  if(h.body.feature!=='ground'&&h.body.feature!=='platform'&&h.body.feature!=='stairs')return
  if(space.obstacle(x,h.height+.025,z,.245,1.57,car.body))return
  return vec(x,h.height,z)
}
function localPoint(space:Space,car:Car,x:number,z:number){
  const b=car.body
  return ground(space,car,b.x+b.c*x+b.s*z,b.z+b.c*z-b.s*x)
}
function clearStep(space:Space,car:Car,p:Vector3,q:Vector3){
  const n=max(1,Math.ceil(p.distanceTo(q)/.145))
  let y=p.y
  for(let j=1;j<=n;j++){
    const x=mix(p.x,q.x,j/n),z=mix(p.z,q.z,j/n)
    const pt=ground(space,car,x,z)
    if(!pt||abs(pt.y-y)>.295||car.body.separate(x,z,.225,delta))return false
    y=pt.y
  }
  return true
}
export function approach(space:Space,car:Car,start:Vector3,end:Vector3){
  const a=start.clone()
  if(clearStep(space,car,a,end))return [a,end]
  const {hw,hd}=car.body
  // Two routes around the bumpers, with a short shoulder before turning.
  // A single diagonal to the front corner may clip the bonnet.
  const nodes=[a,end]
  for(const t of [1,-1])for(const u of [1,-1,0]){
    const p=localPoint(space,car,(hw+.43)*u,t*(hd+.43))
    if(p)nodes.push(p)
  }
  const dist=nodes.map(()=>Infinity),prev=nodes.map(()=>-1),stop=new Set<number>()
  dist[0]=0
  for(;;){
    let i=-1
    for(let j=0;j<nodes.length;j++){
      if(!stop.has(j)&&dist[j]<8.8&&(i<0||dist[j]<dist[i]))i=j
    }
    if(i<0)return
    if(i===1){
      const route:Vector3[]=[]
      for(let n=1;n>=0;n=prev[n])route.unshift(nodes[n])
      return route
    }
    stop.add(i)
    for(let j=1;j<nodes.length;j++){
      if(stop.has(j))continue
      const d=dist[i]+nodes[i].distanceTo(nodes[j])
      if(d<dist[j]&&clearStep(space,car,nodes[i],nodes[j])){
        dist[j]=d;prev[j]=i
      }
    }
  }
}

function enteringLane(cars:Car[],car:Car,p:Vector3){
  for(const o of cars){
    if(o===car||abs(o.speed)<1.1||abs(o.pos.y-p.y)>1.3)continue
    const dx=p.x-o.pos.x,dz=p.z-o.pos.z
    const f=(dx*o.body.s+dz*o.body.c)*Math.sign(o.speed)
    if(f>0&&f<o.body.hd+.72*abs(o.speed)&&abs(dx*o.body.c-dz*o.body.s)<o.body.hw+.4)return true
  }
  return false
}

function landing(space:Space,cars:Car[],car:Car,side:number,take:boolean):Landing|undefined{
  const {hw}=car.body,mini=car.kind==='mini'
  const data=car.rig.root.userData
  const dz=data.cabZ??0,lift=data.cabY??0
  const z=(mini?-.43:-.115)+dz
  const at=(d:number,v:number)=>localPoint(space,car,side*(hw+d),v)
  const free=data.doorless||car.wear.doorGone(side)
  // Start closer to a high cab, preserving the checked door sweep and
  // the same .245 m capsule clearance on both the approach and the return.
  const high=smooth(.55,.85,lift)
  const anchor=at(free?.37:.421-.088*high,z-(free?.091:.185)),standing=free?anchor:at(.65,z-.063)
  if(!anchor||!standing||enteringLane(cars,car,anchor)||enteringLane(cars,car,standing))return
  // Step clear of the moving rear corner before following the opening
  // handle forward. Retain the short route in a narrow parking space.
  let corner=standing,open=standing
  const back=at(.704-.058*high,z-.271),handle=at(.684,z+(mini?.267:.237))
  if(!free&&back&&handle&&clearStep(space,car,anchor,back)&&clearStep(space,car,back,handle)&&
      !enteringLane(cars,car,back)&&!enteringLane(cars,car,handle)){
    corner=back;open=handle
  }
  // The leading edge rotates on the A pillar. Sample its complete sweep,
  // and leave room for the outer door skin, arm and mirror.
  const hinge=(mini?.506:.714)+dz,span=mini?1.096:.97
  const b=car.body
  if(!free)for(let k=1;k<=6;k++)for(const f of [.36,.72,1]){
    const theta=1.187*k/6,u=side*(hw+.035+span*f*sin(theta)),v=hinge-span*f*cos(theta)
    if(space.obstacle(b.x+b.c*u+b.s*v,b.bottom+.32+lift,b.z+b.c*v-b.s*u,.1,1.04,b))return
  }
  let aside=open,driver=open
  if(take){
    const forward=car.rig.seat.z
    const room=at(.86,forward-1.035)??at(.57,forward-.995)
    const out=at(.64,forward-.164)
    if(!room||!out||!clearStep(space,car,open,room)||enteringLane(cars,car,room))return
    aside=room;driver=out
  }
  return {anchor,corner,open,aside,driver,side}
}

// The departing NPC uses the same door arc, road clearance and floor
// limits as the player, without requiring space for a second person.
export function driverLanding(space:Space,cars:Car[],car:Car,side:number){
  if(!landing(space,cars,car,side,false))return
  const p=localPoint(space,car,side*(car.body.hw+.64),car.rig.seat.z-.164)
  if(p&&!enteringLane(cars,car,p))return p
}

// Reserve separate strips of pavement for the owner stepping back and
// the displaced player regaining balance. A clear door alone is not enough.
export function returnSpace(space:Space,cars:Car[],car:Car,side:number,from:Vector3|undefined,taken:boolean){
  const door=landing(space,cars,car,side,false)
  if(!door)return
  const z=car.rig.seat.z,at=(out:number,ahead:number)=>localPoint(space,car,side*(car.body.hw+out),z+ahead)
  const latch=at(.42,car.kind==='mini'?-.61:-.33)
  const arc=at(.94,-.348),brace=at(.32,-.296),back=at(.995,-.606),step=at(.545,-.31)
  if(!latch||!arc||!brace||!back||!step)return
  for(const [a,b] of [[from??latch,latch],[latch,arc],[arc,brace],[brace,back],[back,step]]){
    if(!clearStep(space,car,a,b)||enteringLane(cars,car,b))return
  }
  if(!taken)return {anchor:step,side,latch,arc,brace,back,step,threshold:step}
  const threshold=at(.39,-.067)
  if(!threshold)return
  for(const [d,v] of [[1.8,-.15],[1.58,-.255],[1.44,-.054]]){
    const anchor=at(d,v)
    if(anchor&&clearStep(space,car,threshold,anchor)&&!enteringLane(cars,car,anchor))
      return {anchor,side,latch,arc,brace,back,step,threshold}
  }
}

export class CarTransfer {
  private pathIndex=1
  private elapsed=0
  private walkSpeed=0
  private entryYaw=0
  private readonly before=vec()
  private readonly feet=new Footwork()
  private unlatch=false
  private announced=false
  displaced?:()=>void
  private vacated=false
  private readonly hand=vec()
  private readonly seat=vec()
  private readonly original=vec()
  private readonly driverEnd=vec()
  private readonly duration:number
  private readonly delay:number
  private readonly doorTime:number
  private readonly across:number
  private readonly sill:number
  private readonly bolsters:number
  private readonly tmp=vec()
  private constructor(
    private space:Space,
    private cars:Car[],
    private person:Person,
    readonly car:Car,
    readonly mode:Mode,
    readonly at:Landing,
    private path:Vector3[],
    private cue:GameCue
  ){
    this.original.copy(person.pos)
    this.entryYaw=person.yaw
    this.driverEnd.copy(at.driver).sub(car.pos).applyQuaternion(car.rig.root.quaternion.clone().invert())
    this.delay=mode==='take'?.79:0
    const free=car.rig.root.userData.doorless||car.wear.doorGone(at.side)
    this.sill=car.rig.root.userData.cabY??0
    this.bolsters=clamp(.5*car.rig.width-car.rig.seat.x-.51,0,.32)
    this.doorTime=(free&&!this.delay?.888:mode==='exit'?1.12:1.224)+.31*smooth(.173,.842,this.sill)
    this.across=at.side<0?.374:0
    this.duration=this.delay+this.doorTime+this.across
    car.side=at.side
    car.speed=0;car.vel.set(0,0,0);car.brake=true
    person.vel.set(0,0,0)
    person.prompt=person.promptKey=''
    const data=car.rig.root.userData
    data.doorSide=data.driverSide=at.side
    data.doorOpen=data.driverExit=data.driverReach=0
    data.driverEnd=this.driverEnd
  }
  static start(space:Space,cars:Car[],person:Person,car:Car,mode:Mode,cue:GameCue,garage=false){
    if(!car.grounded||car.tumbling||car.wear.wrecked||mode!=='exit'&&car.wear.burning)return
    // Driver's seat is always local +X. Use the opposite door only when
    // the normal opening or route is obstructed.
    for(const side of [1,-1]){
      const at=landing(space,cars,car,side,mode==='take')
      if(!at)continue
      const path=garage||mode==='exit'?[at.anchor]:approach(space,car,person.pos,at.anchor)
      if(!path)continue
      if(garage)person.teleport(at.anchor.x,at.anchor.y,at.anchor.z,car.yaw-side*1.15)
      return new CarTransfer(space,cars,person,car,mode,at,path,cue)
    }
  }
  static room(space:Space,cars:Car[],car:Car){
    return !!(landing(space,cars,car,1,false)||landing(space,cars,car,-1,false))
  }
  get approaching(){return this.pathIndex<this.path.length}
  get status(){
    if(this.mode==='exit'&&this.car.wear.burning)return '车辆起火 · 正在撤离'
    if(this.approaching)return this.car.rig.root.userData.doorless||this.car.wear.doorGone(this.at.side)?'走向座位':'走向车门'
    if(this.mode==='exit')return '正在下车'
    return this.mode==='take'&&!this.vacated?'正在抢车':'正在上车'
  }
  finish(){
    const {car}=this,d=car.rig.root.userData
    d.doorOpen=d.driverExit=d.driverDoorOpen=d.driverReach=0
    delete d.driverEnd
    car.brake=false
  }
  cancel(){
    const {car,person,space}=this
    this.finish()
    if(this.mode==='exit')return
    for(const spot of [person.pos,this.at.anchor,this.original]){
      if(car.body.separate(spot.x,spot.z,.235,delta))continue
      const p=ground(space,car,spot.x,spot.z)
      if(!p)continue
      person.teleport(p.x,p.y,p.z,person.yaw)
      return
    }
    const p=this.at.anchor
    person.teleport(p.x,p.y,p.z,person.yaw)
  }
  private approach(dt:number,t:number){
    const {path,person,car,space}=this
    const p=person.pos,end=path[this.pathIndex]
    this.before.copy(p)
    const dir=this.tmp.copy(end).sub(p),d=hypot(dir.x,dir.z)
    const final=this.pathIndex===path.length-1
    const ahead=final?car.yaw-this.at.side*1.178:
      atan2(path[this.pathIndex+1].x-end.x,path[this.pathIndex+1].z-end.z)
    const heading=d>.0001?atan2(dir.x,dir.z):ahead
    const corner=angle(ahead-heading)
    const near=1-smooth(0,final?.59:.48,d)
    const target=heading+corner*near*(final?.82:.51)
    // Anticipate an actual checked turn around the bumper. Only change
    // the pace and facing, never round a corner through the collision box.
    const desired=final?min(4.41,Math.sqrt(.31+2*16*d)):
      4.41-1.63*near*smooth(.34,1.64,abs(corner))
    this.walkSpeed=min(desired,this.walkSpeed+dt*28)
    const step=min(this.walkSpeed*dt,d)
    const nextYaw=turn(person.yaw,target,15.7,dt)
    person.yaw+=clamp(nextYaw-person.yaw,-dt*12.9,dt*12.9)
    this.entryYaw=person.yaw
    if(d>.0001){
      dir.multiplyScalar(step/d).add(p)
      const next=ground(space,car,dir.x,dir.z)
      if(!next||abs(next.y-p.y)>.3||car.body.separate(dir.x,dir.z,.216,delta))return 'blocked'
      person.vel.copy(next).sub(p).multiplyScalar(1/dt)
      p.copy(next)
    }
    if(d<step+.001)this.pathIndex++
    person.motion={state:'move',yaw:person.yaw,speed:step/dt,vy:0,dt,time:t,stride:step/dt,
      look:clamp(angle(target-person.yaw),-.81,.81),lookPitch:.172*near}
    this.feet.update(space,p,this.before,person.motion)
    return 'running'
  }
  update(dt:number,t:number):'running'|'finished'|'blocked'{
    if(this.car.wear.wrecked||this.mode!=='exit'&&this.car.wear.burning)return 'blocked'
    if(!(dt>0))return 'running'
    if(this.approaching)return this.approach(dt,t)
    const {car,mode,person,at,doorTime,delay}=this
    const exiting=mode==='exit',taking=mode==='take'
    const now=this.elapsed=min(this.duration,this.elapsed+dt)
    const phase=now/this.duration
    // Reverse the same continuous path for getting out. A takeover adds
    // time with the door fully open while the previous driver steps away.
    const direction=exiting?this.duration-now:now
    const local=direction-clamp(direction-doorTime*.329,0,delay)
    const q=sat(local/doorTime)
    const free=car.rig.root.userData.doorless||car.wear.doorGone(at.side)
    const door=free?0:smooth(.072,.333,q)*(1-smooth(.747,.987,q))
    const lift=smooth(.331,.473,q)*(1-smooth(.561,.733,q))
    const slide=smooth(.338,.748,q)
    const settle=smooth(.364,.707,q)
    const pull=taking?smooth(.36,.682,now)*(1-smooth(.87,1.168,now)):0
    const former=taking?smooth(.433,.997,now):0
    const stepBack=smooth(.083,.288,q)
    const {side}=at,data=car.rig.root.userData
    data.doorOpen=door
    data.driverExit=former
    if(door>.012&&!this.unlatch){this.unlatch=true;this.cue('doorLatch',car.pos,1)}
    if(taking&&!this.announced&&now>=.36){this.announced=true;this.cue('takeCar',car.pos,1)}
    if(taking&&!this.vacated&&former===1){
      this.vacated=true
      car.traffic=undefined
      if(this.displaced)this.displaced()
      else this.cue('alight',at.driver,car.yaw+side*PI*.46,car.rig.root.userData.driverLook)
    }
    // Feet stay alongside the rear edge of the swinging door. Once the
    // leading leg is in, turn and lower the hips onto the live seat frame.
    this.seat.copy(car.rig.seat)
    if(this.across){
      // A wall may force use of the passenger door. Close it while the
      // handle is within reach, then lift above the console and slide over.
      const cross=smooth(this.duration-this.across,this.duration,direction)
      this.seat.x*=2*cross-1
      this.seat.y+=sin(PI*cross)*.083
    }
    // Sit on the outboard bolster to catch the inside pull. Slide back
    // along the cushion with the door, keeping the arm within its reach.
    const bolster=free?0:smooth(.482,.698,q)*(1-smooth(.756,.924,q))
    // Wide cabs place the same steering controls farther from the door.
    // Stay on the outside cushion long enough to close it before returning
    // to driving position. This offset depends on the model, not tyre tuning.
    const extra=free?0:this.bolsters*smooth(.455,.67,q)*(1-smooth(.875,.992,q))
    this.seat.x+=side*(.272*bolster+extra)
    this.seat.z+=(car.kind==='mini'?.109:.161)*bolster
    const root=car.rig.root
    this.seat.applyQuaternion(root.quaternion).add(root.position)
    this.before.copy(person.pos)
    const retreat=at.corner===at.open?stepBack:smooth(.082,.204,q)
    person.pos.copy(at.anchor).lerp(at.corner,retreat).lerp(at.open,smooth(.166,.334,q))
      .lerp(at.aside,pull).lerp(this.seat,slide)
    person.pos.y+=lift*.083-.021*sin(PI*smooth(.563,.815,q))+
      this.sill*(smooth(.264,.54,q)-slide)
    person.vel.subVectors(person.pos,this.before).multiplyScalar(1/dt)
    const face=car.yaw-side*(1.178-.39*stepBack+.38*pull)*(1-smooth(.325,.721,q))
    const exitYaw=car.yaw+side*.27
    person.yaw=exiting?face+angle(exitYaw-face)*(1-smooth(0,.151,q)):
      face+angle(this.entryYaw-(car.yaw-side*1.178))*(1-smooth(0,.219,now))
    const high=smooth(.164,.686,this.sill)
    const reach=free?0:smooth(.008,.096+.047*high,q)*(1-smooth(.348-(exiting?.078:.028)*high,.58,q))*(1-pull)
      +smooth(.6,.746,q)*(1-smooth(.902,.99,q))
    const fn=(data as DoorRigData).doorHandle
    if(fn&&reach>0){
      fn(side,door,this.hand,q>=.6).applyQuaternion(root.quaternion).add(root.position)
    }
    const transfer:TransferPose={kind:car.kind,mode,phase,side,seat:settle,reach,step:lift,pull}
    if(fn&&reach>0)transfer.hand=this.hand
    const pace=q<.338?min(4.5,hypot(person.vel.x,person.vel.z)):0
    person.motion={state:settle>=.5?'drive':pace>.083?'move':'idle',time:t,dt,speed:pace,vy:person.vel.y,yaw:person.yaw,
      steering:car.steer,tilt:car.roll*settle,slope:car.pitch*settle,transfer,stride:pace,model:car.kind,
      riderShift:this.sill,crouch:(.356+.143*smooth(.008,.043,-this.sill))*(1-high)*reach*(1-pull)*(1-smooth(.274,.44,q)),
      look:side*(.394*reach*settle-.237*lift-.175*pull),lookPitch:.232*lift+(.103-.328*high*(1-settle))*reach}
    if(q<=.362){
      this.feet.update(this.space,person.pos,this.before,person.motion)
      // The shuffle alongside the open door is a short, upright reach.
      // Retain the locked soles while easing the normal walking bob.
      const g=person.motion.grounding,stretch=smooth(.557,.84,this.sill)*reach
      if(g&&stretch>.001)person.motion.grounding={...g,move:g.move*(1-.73*stretch),run:g.run*(1-stretch)}
    }else this.feet.reset()
    if(phase<1)return 'running'
    if(exiting&&(!ground(this.space,car,at.anchor.x,at.anchor.z)||enteringLane(this.cars,car,at.anchor)))return 'blocked'
    return 'finished'
  }
}
