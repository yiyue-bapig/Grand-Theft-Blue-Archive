import type * as T from 'three'
import { Euler,Frustum,Matrix4,Quaternion,Sphere,Vector4 } from 'three'
import { compact } from './build-mode'
import { WATER } from './render'
import type { City, Walk } from './city'
import type { BlastReport, CabinTarget, Combatant, DriverView, GameCue, Person, Strike } from './contracts'
import type { Relics } from './relic'
import { abs, angle, atan2, clamp, cos, damp, hypot, max, min, mix, random, sin, smooth, turn, vec, type XZ } from './math'
import { Student, Wardrobe, pedestrianRange,patrolPose,clearPatrolPose,type ReferenceStyle } from './streetlife-model'
import { fitSeat,isDock } from './streetlife-size'
import { studentStride } from './student-rig-stride'
import { RoomStaff,roomTask,type RoomPost } from './student-rig-staff'
import { StreetFighter,PatrolTurns,canSee,inReach } from './streetlife-scuffle'
import { canTouchSeated } from './seated-contact'
import { cueLoadProgress } from './audio-exchange'
import { Memory,RainPlan,neighborhood,reply,schedule,type District,type Identity,type Schedule,type Slot,type StreetMode } from './people-day'
import { Accessories,HandProps,channel,handTalk } from './people-gestures'
import { Company,type Greeting,type Gesture } from './people-company'
import { maxUmbrellas,setUmbrellas } from './climate-surfaces'
import { StreetCells,TrafficContacts,type ContactCue } from './streetlife-traffic'
import { FootRoute, Pavement, type Trail } from './streetlife-path'
import { recoveryFor } from './world-recovery'
import { activityPose, fumes, posts, schoolPosts, smell, type Duty,type Post,type Service } from './streetlife-activities'
import { morningDrill,routine } from './streetlife-routine'
import { ContactShadows, itemHome, itemKit, LooseItem } from './streetlife-items'
import { benchCats, type BenchCat } from './streetlife-cats'
import type {CrowdActions} from './live-crowd'
import type {CrowdFall} from './streetlife-fall'

export type {StreetMode} from './people-day'
type Bench={
  base:T.Vector3,front:T.Vector3,exits:T.Vector3[],yaw:number,blend:number
  pose:{hip:T.Vector3,center:T.Vector3,head:T.Vector3}
  // A seated reaction waits for a clear landing. A negative reply means
  // move away, zero or above requests an ordinary response once on foot.
  reply?:number,at:number,side:number
}
const gearRotation=[2,1,4,3,5]
const width=.231
const neighborRange=1.78,stepMargin=.25
const offsets=[0,.29,-.29,.59,-.59]
const atGrade=(v:number)=>v>-3.03
type Notice='direct'|'watch'|'film'|'cheer'|'yield'
const openPalm=new Quaternion().setFromAxisAngle(vec(1,0,0),-2.95)
const gestureGoal=vec()
const wheelPalm=new Quaternion(),wheelAngle=new Euler()
function steerBoat(figure:Student,c:Company,t:number){
  const wheel=c.helm!,b=figure.bones,turn=wheel.rotation.z
  const roll=clamp(turn,-1,1),speed=c.cruise
  b[1].rotation.set(.12+.108*speed+.018*sin(t*3.1),-.14*roll,.12*roll)
  b[2].rotation.set(-.096-.061*speed+.024*cos(t*3.1),-.24*roll+.038*sin(t*1.73),-.087*roll)
  // Grip points on the tilted wheel, in the same moving frame as the seat.
  for(let s=-1;s<=1;s+=2){
    gestureGoal.set(.221*s,.059,-.004).applyQuaternion(wheel.quaternion)
      .add(wheel.position).sub(c.local).divide(figure.mesh.scale)
    wheelPalm.setFromEuler(wheelAngle.set(-2.02,.26*s,turn*.59-s*.06,'ZXY'))
    figure.reach(s,gestureGoal,wheelPalm,1,.81)
  }
}

// This is a scheduling hint, never a visibility test for rendering. Include
// generous room for a pan, reflected silhouettes, umbrellas and shadows.
class PoseView {
  private readonly planes=new Frustum()
  private readonly next=new Matrix4()
  private readonly last=new Matrix4()
  private readonly bounds=new Sphere()
  private ready=false
  private reflections=false
  zoom=1
  capture(camera:T.PerspectiveCamera,quality:number){
    if(!camera.isPerspectiveCamera)return false
    camera.updateMatrixWorld()
    this.next.copy(camera.projectionMatrix)
    this.next.elements[0]*=.84
    this.next.elements[5]*=.84
    this.next.multiply(camera.matrixWorldInverse)
    if(this.ready&&this.next.equals(this.last)&&this.reflections===(quality>0))return false
    this.ready=true
    this.reflections=quality>0
    this.zoom=clamp(.46631*camera.projectionMatrix.elements[5],1,2.6)
    this.last.copy(this.next)
    this.planes.setFromProjectionMatrix(this.next)
    return true
  }
  includes(p:T.Vector3){
    if(!this.ready)return true
    const ball=this.bounds,y=p.y+.9
    ball.radius=3.6
    ball.center.set(p.x,y,p.z)
    if(this.planes.intersectsSphere(ball))return true
    if(!this.reflections)return false
    // A mirrored point in the main view is the real point in the mirror.
    ball.center.y=2*WATER-y
    if(this.planes.intersectsSphere(ball))return true
    ball.center.y=.088-y
    return this.planes.intersectsSphere(ball)
  }
}

// Streets, flower beds and steps are built by different districts. Check the
// walkable surface at construction time and split a route at genuine gaps.
export function trace(city:City,walk:Walk):Trail[]{
  const {space}=city,{points}=walk
  const parts:Trail[]=[]
  let chain:T.Vector3[]=[],y=walk.y,broken=false
  const finish=()=>{
    if(chain.length>6)parts.push({nodes:chain,closed:walk.closed&&!broken})
    chain=[]
  }
  for(let i=0;i<points.length-(walk.closed?0:1);i++){
    const [ax,az]=points[i],[bx,bz]=points[(i+1)%points.length]
    const len=hypot(bx-ax,bz-az)
    if(len<.02)continue
    const steps=Math.ceil(len/.3)
    for(let j=i?1:0;j<=steps;j++){
      const cx=mix(ax,bx,j/steps),cz=mix(az,bz,j/steps)
      let node:T.Vector3|undefined
      for(const side of offsets){
        const x=cx+side*(bz-az)/len,z=cz-side*(bx-ax)/len
        const hit=space.ground(x,z,y+.249,undefined,false)
        if(!hit.body||!atGrade(hit.height)||hit.height<y-.34)continue
        const b=space.obstacle(x,hit.height+.225,z,width,1.465)
        if(b&&b.feature!=='vehicle')continue
        node=vec(x,hit.height,z)
        break
      }
      if(node){
        y=node.y;chain.push(node)
      }else{
        broken=true;finish();y=walk.y
      }
    }
  }
  if(walk.closed&&!broken&&chain.length)chain.pop()
  finish()
  return parts.sort((a,b)=>b.nodes.length-a.nodes.length)
}

function floorTrim(x:number,z:number){
  // Surface decoration on the paving sits above the collision plane.
  const a=abs(x),b=abs(z)
  if(a<9.5&&b<9.5)return .004
  if(a<7.5&&b<54||a<55&&b<7.5)return .023
  if(b>14&&b<43&&a>14&&a<42)return .034
  return .021
}

export class Pedestrian extends StreetFighter {
  station?:RoomPost
  readonly sound=vec()
  figure:Student
  readonly pace:number
  private phase=0
  private look=0
  private tilt=0
  private speed=0
  private gain=0
  private stopped=0
  private stopIn=0
  private restAngle=0
  private counter?:number
  private greeting=0
  private wave=0
  private nextWave=0
  private alert=0
  private recoil=0
  private surprise=0
  private readonly route:FootRoute
  private holdTraffic=0
  private corridorCheck=0
  private corridorSide=1
  private indoorCheck=0
  private indoor=false
  private pass=0
  private onRoad=false
  private trim=.02
  private previous=-1
  private lastPose=-1
  private inView=false
  private seated=false
  private bench?:Bench
  private previousTime=0
  private rustleRest=0
  private chimeRest=0
  private scatter=0
  private exitYaw=0
  private vehicleGrace=0
  tumble?:CrowdFall
  private stagger=0
  private slipRest=0
  private noticeKind?:Notice
  private noticeGesture?:Gesture
  private direct=0
  private glance?:T.Vector3
  private glanceRest=0
  role?:Duty
  private service?:Service
  odor=0
  routineWeight=0
  private postYaw=0
  private respond=0
  private postBlend=0
  private smellTurn=0
  private readonly startledBy=vec()
  readonly district:District
  readonly memory=new Memory()
  readonly rainPlan=new RainPlan()
  props=new Accessories()
  private voice=0
  private listen=0
  private page=0
  private snack=0
  private track?:T.Vector3
  private afraidAfter=false
  private conversation=0
  private speaking=false
  private chat?:Pedestrian
  private entry=false
  company?:Company
  gesture?:Gesture
  guest=false
  private inRace=false
  get racing(){return this.inRace}
  set racing(value:boolean){
    if(this.inRace===value)return
    this.inRace=value
    this.life.invalidateRoster()
  }
  get threshold(){return this.cutoff}
  set threshold(value:number){
    this.cutoff=value
    this.life.invalidateRoster()
  }
  get onDuty(){return !!this.station||this.role==='merchant'||this.role==='clerk'||this.role==='guard'||this.role==='exercise'}
  get readyForWalk(){return !this.onDuty&&!this.leaving&&!this.guest&&!this.engaged&&!this.fleeing&&!this.memory.wary}
  get resting(){return this.stopped>0&&!this.onRoad}
  get shopping(){return this.resting&&this.counter!==undefined}
  get seatedHere(){return this.bench?.base}
  get facing(){return this.postYaw}
  get noticing(){return !!this.noticeKind&&this.memory.watch>0}
  get canFilm(){return !this.onRoad&&!this.role&&!this.company&&!this.gesture&&!this.reading&&this.mobile&&
    !this.handsBusy&&this.pass<=0&&this.odor<.08&&this.style<12}
  notice(at:T.Vector3,kind:Notice,seconds:number,happy:boolean){
    if(kind==='direct'&&this.noticeKind===kind){
      this.memory.observe(at,seconds)
      return
    }
    this.stopNoticing()
    this.observe(at,false,kind==='yield')
    if(!this.memory.watch)return
    this.noticeKind=kind
    if(kind==='yield')return
    this.memory.watch=seconds
    if(happy)this.memory.concern=0
    else this.memory.concern=seconds+.25
    if(kind==='film'||kind==='cheer'&&this.canFilm&&this.serial%3===0){
      this.express(kind==='film'?'snap':'cheer',seconds,this.memory.focus)
      this.noticeGesture=this.gesture
    }
    if(!happy&&kind!=='direct'){
      this.sound.copy(at)
      this.alert=max(this.alert,.46)
      this.recoil=max(this.recoil,this.onDuty?.04:.19)
    }
  }
  stopNoticing(cancel=false){
    if(!this.noticeKind)return
    if(cancel){
      if(this.noticeKind==='yield')this.scatter=0
      this.alert=this.recoil=this.memory.alarm=this.memory.concern=0
    }
    if(this.noticeGesture&&this.gesture===this.noticeGesture)this.gesture=undefined
    this.noticeGesture=this.noticeKind=undefined
    this.memory.watch=0
    this.direct=0
  }
  yieldToHorn(at:T.Vector3,distance:number){
    if(this.alert>.5||this.memory.alarm>0||this.pass>0)return
    if(!this.mobile||this.onDuty||distance>(this.onRoad?5.9:3.26)){
      // People already on the pavement glance over without dropping out
      // of their conversation or walking into a storefront.
      if(!this.track&&!this.gesture){
        this.sound.copy(at)
        this.alert=.46+.084*(this.serial%5)
      }
      return
    }
    this.stopNoticing()
    this.hear(at)
    this.pass=max(this.pass,.7)
  }
  override vehicleImpact(power:number,dx:number,dz:number){
    if(this.down)return
    super.vehicleImpact(power,dx,dz)
    const actions=this.life.reactions
    if(!actions?.enabled||this.guest||this.company)return
    this.stopNoticing()
    this.stagger=this.down?0:.56
    actions.impact(this,dx,dz,power)
  }
  loseBalance(power:number,dx:number,dz:number){
    if(this.vehicleGrace>0||this.life.mode==='peace'||this.engaged||this.seated||this.company||this.guest)return false
    this.vehicleImpact(power,dx,dz)
    this.vehicleGrace=1.3
    this.nextWave=5
    this.gesture=undefined
    this.stopTalk()
    return true
  }
  express(kind:Greeting,duration:number,focus?:T.Vector3,contact?:T.Vector3){
    if(this.engaged||this.fleeing)return
    if(this.gesture?.kind===kind&&this.gesture.left>.18){
      const a=this.gesture
      a.focus=focus;a.contact=contact
      if(a.left<duration){a.length+=duration-a.left;a.left=duration}
      return
    }
    this.stopTalk()
    this.gesture={kind,length:duration,left:duration,focus,contact}
    if(kind==='wave')this.greeting=duration
    this.nextWave=duration+2.4
  }
  accompany(){
    this.stopNoticing()
    this.stopTalk()
    this.resetRoute()
    this.stopped=this.greeting=0
    this.rainPlan.reset()
    this.company=new Company(this.pos)
    this.life.invalidateRoster()
    return this.company
  }
  private resetRoute(){
    this.route.clear()
    this.corridorCheck=this.holdTraffic=this.indoorCheck=0
    this.corridorSide=1
    this.indoor=false
  }
  relocate(at:T.Vector3,yaw=this.yaw){
    if(this.tumble)this.clearScene(true)
    this.stopNoticing()
    if(this.bench&&this.company){this.bench.blend=0;this.seated=false}
    if(this.guest)this.previousTime=0
    this.pos.copy(at)
    this.vel.set(0,0,0)
    this.speed=this.alert=this.recoil=this.pass=this.stopped=0
    this.resetRoute()
    this.yaw=yaw
    this.vehicleGrace=.72
    this.onRoad=false
    this.gesture=undefined
  }
  rejoin(){
    if(this.company&&this.company.patrolRole>=0)clearPatrolPose(this.figure)
    this.company=undefined
    this.resetRoute()
    this.life.invalidateRoster()
    this.gesture=undefined
    this.stopIn=3.7
    this.rainPlan.reset()
    const m=this.figure.mesh
    if(m.parent!==this.city.dynamic){
      this.props.finish(this.life.handProps)
      m.removeFromParent()
      m.visible=false
    }
    // A student who finished an outing across town resumes a local route.
    // Leave a home chair available for its reader when that area wakes.
    if(!this.guest&&!this.bench&&!this.role){
      const nearby=this.life.nearestTrail(this.pos)
      if(nearby){
        this.trail=nearby.trail
        this.goal=nearby.goal
      }
    }
  }
  buddy?:Pedestrian
  shifts?:Slot[]
  sceneRest=0
  private get reading(){return this.seated&&this.style%2===1}
  get isPatrolMember(){return !!this.company?.patrol||this.role==='guard'||this.figure.look===2}
  get identity():Identity{
    return this.role??(this.leaving?'driver':isDock(this.style)?'dock':this.reading?'reader':'student')
  }
  get chatting(){return this.conversation>0}
  get eating(){return this.snack>.4}
  get studying(){return this.page>.24}
  get fleeing(){return this.scatter>0||this.afraidAfter||this.bench?.reply===-1}
  get watching(){return this.memory.watch>0&&!this.fleeing&&!this.engaged}
  get mobile(){return !this.seated}
  get seatedWeight(){return this.bench?smooth(0,1,this.bench.blend):0}
  get awayFromSeat(){return !!this.bench&&(this.bench.blend<1||this.bench.reply!==undefined)}
  get pose(){
    if(!this.seated||!this.bench||!this.figure.mesh.visible)return
    const {pose}=this.bench,b=this.figure.bones
    b[0].getWorldPosition(pose.hip)
    b[1].localToWorld(pose.center.set(0,.136,.013))
    b[2].localToWorld(pose.head.set(0,.148,.026))
    return pose
  }
  private get changingSeat(){return this.seated&&this.awayFromSeat}
  private get handsBusy(){return this.engaged||this.reaction.guard>.018||this.changingSeat}
  private get assigned(){return !this.company&&(!!this.role&&this.role!=='visitor'||!!this.bench&&!this.seated)}
  private get home(){return this.bench?.front??this.trail.nodes[0]}
  get atEase(){
    return !this.engaged&&!this.fleeing&&!this.changingSeat&&this.alert<=0&&this.memory.replying<=0&&
      this.memory.watch<=0&&!this.onRoad&&this.odor<.1&&this.pass<=0&&!this.rainPlan.rushing
  }
  get readyToTalk(){
    return !this.company&&!this.gesture&&!this.route.movingAround&&this.atEase&&!this.chatting&&this.memory.nextTalk<=0&&
      (!this.role||this.role==='classmate'||this.role==='merchant')&&(!this.entry||this.elapsed>6)
  }
  get availableForScene(){
    return !this.company&&this.atEase&&!this.chatting&&this.sceneRest<=0&&!this.angry&&this.mobile&&
      (!this.entry||this.elapsed>6||this.life.mode==='chaos')
  }
  leaving=false
  returnGoal?:T.Vector3
  doorAction?:{pose:(clock:number)=>void;boarding:boolean}
  endRecoveryAttempt(){
    this.returnGoal=undefined
    this.doorAction=undefined
    this.scatter=this.recoil=this.alert=this.stopped=0
    this.afraidAfter=false
    this.life.invalidateRoster()
  }
  joinPatrol(){
    this.postBlend=this.respond=this.direct=0
    this.scatter=this.recoil=this.alert=this.stopped=0
    this.afraidAfter=false
    this.gesture=undefined
    this.disengage()
    return this.accompany()
  }
  quitClaim(from:T.Vector3){
    this.doorAction=undefined
    this.returnGoal=undefined
    if(!this.down){
      this.startledBy.copy(from)
      this.scatter=3.15+this.rng()*1.7
      this.alert=this.stopped=this.recoil=0
      this.vehicleGrace=.68
    }
  }
  backInCar(){
    this.doorAction=undefined
    this.returnGoal=undefined
    this.threshold=Infinity;this.elapsed=1e6
    this.life.invalidateRoster()
  }
  elapsed=0
  constructor(private life:StreetLife,readonly serial:number,private city:City,kit:Wardrobe,private rng:()=>number,public trail:Trail,
    private goal:number,private dir:number,private cutoff:number,style:number,driver=false,look?:ReferenceStyle){
    super(style)
    this.route=new FootRoute(serial)
    this.indoorCheck=(serial%13)*.029
    this.pace=.875+rng()*.456
    // One random draw per walker preserves the schedule and route streams.
    const size=driver?1.05:.99+rng()*.02
    this.figure=new Student(kit,style,size,driver,true,look)
    this.pos.copy(trail.nodes[goal])
    this.district=neighborhood(this.pos)
    this.phase=rng();this.gain=rng()*33
    this.stopIn=3.5+rng()*11
    this.stopped=rng()<.2?rng()*3.4:0
    this.restAngle=(rng()-.5)*2
    this.advance(false)
    this.yaw=this.heading()
    this.trim=floorTrim(this.pos.x,this.pos.z)
  }
  scheduled(day:Schedule,density:number){
    if(this.station&&!this.station.available)return false
    if(this.racing)return false
    if(this.company)return true
    if(this.guest)return false
    if(this.leaving&&this.figure.look===2&&this.threshold!==Infinity&&(this.returnGoal||this.elapsed<6))return true
    if(this.threshold>=density)return false
    if(this.shifts)return this.shifts.includes(day.slot)
    if(this.role==='exercise')return day.slot==='drill'
    if(this.role==='classmate')return day.slot!=='quiet'&&day.slot!=='evening'
    if(this.role==='merchant')return day.slot!=='quiet'||this.service==='noodles'
    if(this.role==='visitor')return day.slot!=='quiet'
    if(this.assigned||this.entry||this.leaving)return true
    return this.threshold<density*day.attendance[this.district]
  }
  sit(yaw:number){
    this.seated=true;this.yaw=this.postYaw=yaw
    if(this.reading)this.figure.mesh.name='长椅 · 阅读'
    // Keep the anchor even at a completely obstructed seat. A second
    // landing beside the knees lets someone step around a passing walker.
    const p=this.pos,space=this.city.space,exits:T.Vector3[]=[]
    const s=sin(yaw),c=cos(yaw)
    for(const side of [0,.38,-.38,.56,-.56]){
      for(const step of [.53,.46,.66,.76]){
        const x=p.x+step*s+side*c,z=p.z+step*c-side*s
        const floor=space.ground(x,z,p.y+.211,undefined,false)
        if(!floor.body||floor.body.surface==='road'||abs(floor.height-p.y)>.21)continue
        const block=space.obstacle(x,floor.height+.219,z,.249,1.47)
        if(block&&block.feature!=='vehicle')continue
        exits.push(vec(x,floor.height,z))
        break
      }
    }
    this.bench={base:p.clone(),front:(exits[0]??p).clone(),exits,yaw,blend:1,at:0,side:1,
      pose:{hip:vec(),center:vec(),head:vec()}}
  }
  disturbSeat(at:T.Vector3,reply:number){
    const bench=this.bench!
    this.stopTalk()
    this.vel.set(0,0,0)
    this.yaw=bench.yaw
    this.startledBy.copy(at)
    this.memory.replying=this.greeting=this.wave=this.page=this.snack=this.voice=this.listen=0
    this.scatter=0;this.afraidAfter=false
    this.nextWave=12
    this.surprise=.91
    this.rainPlan.reset()
    bench.reply=this.down?-1:reply
    bench.at=this.elapsed
    const side=(this.pos.x-at.x)*cos(bench.yaw)-(this.pos.z-at.z)*sin(bench.yaw)
    bench.side=abs(side)>.1?Math.sign(side):this.serial%2?1:-1
  }
  private seatClear(front:T.Vector3,player:T.Vector3,positions:T.Vector3[],items:LooseItem[],end?:0|1){
    const {base}=this.bench!,space=this.city.space
    const x=front.x-base.x,z=front.z-base.z,len=x*x+z*z
    if(len<.12||end!==0&&space.obstacle(front.x,front.y+.219,front.z,.247,1.47))return false
    if(end!==1&&space.obstacle(base.x,base.y+.55,base.z,width,1.16))return false
    const blocked=(p:T.Vector3,r:number)=>{
      if(abs(p.y-front.y)>1.04)return false
      const u=p.x-base.x,v=p.z-base.z
      const t=end??clamp((u*x+v*z)/len,0,1)
      return (u-t*x)**2+(v-t*z)**2<r*r
    }
    if(blocked(player,.475))return false
    for(const q of positions)if(q!==this.pos&&blocked(q,.48))return false
    for(const item of items)if(blocked(item.pos,width+item.radius))return false
    // Check above the seat as well as at the feet. Cars and movable props
    // can enter the gap after the first frame of the standing animation.
    return end!==undefined||!space.obstacle(base.x+x*.54,front.y+.55,base.z+z*.54,width,1.16)
  }
  private seatChange(dt:number,player:T.Vector3,positions:T.Vector3[],items:LooseItem[]){
    const bench=this.bench!,{front,base,blend}=bench
    const near=base.distanceToSquared(player)<30**2
    if(this.seated){
      this.yaw=bench.yaw
      this.vel.set(0,0,0)
      this.speed=0
    }else if(this.down&&this.pos.distanceToSquared(front)<.64**2){
      // Keep the leading knee on the aisle side while settling beside a
      // bench, even when the disturbance came from behind the backrest.
      this.yaw=bench.yaw+clamp(angle(this.yaw-bench.yaw),-.76,.76)
    }
    // A permanently occupied aisle should not leave a reader frozen in
    // alarm once the encounter is over and the player has moved away.
    const settled=blend===1&&!this.down&&this.elapsed-bench.at>7&&base.distanceToSquared(player)>5**2
    if(bench.reply!==undefined&&(!this.life.fightingAllowed||this.life.mode==='peace'||settled))bench.reply=undefined
    const alarm=bench.reply!==undefined
    // Keep a slumped reader supported on the seat. If their weight is
    // already over their feet, finish the last step onto the pavement.
    let rise=this.down?blend<.36:!!this.company||alarm||this.life.mode==='chaos'&&near
    if(rise&&blend===0||!rise&&blend===1)return
    if(blend===0){
      if(this.engaged||this.fleeing||this.reaction.guard>.018||this.alert>0||
        this.pos.distanceToSquared(front)>.054**2||!this.seatClear(front,player,positions,items))return
      front.copy(this.pos)
    }else if(blend===1){
      if(alarm&&this.elapsed-bench.at<.115)return
      const landing=bench.exits.find(f=>this.seatClear(f,player,positions,items))
      if(!landing)return
      front.copy(landing)
    }else if(!this.seatClear(front,player,positions,items)){
      // The landing or the seat itself can become occupied mid-step. Head
      // for a clear endpoint instead of snapping across a passing actor.
      const seat=this.seatClear(front,player,positions,items,0)
      const aisle=this.seatClear(front,player,positions,items,1)
      if(!seat&&!aisle)return
      rise=aisle&&(!seat||blend<.5)
    }
    this.stopTalk()
    bench.blend=clamp(blend+dt*(rise?(alarm?-1.91:-1.52):this.down?2.72:1.28),0,1)
    this.pos.lerpVectors(front,base,this.seatedWeight)
    if(!this.company&&this.seated!==(bench.blend>0))this.life.invalidateRoster()
    this.seated=bench.blend>0
    this.yaw=bench.yaw
    this.vel.set(0,0,0)
    this.speed=0
    if(!this.seated&&alarm){
      const response=bench.reply!
      bench.reply=undefined
      if(response>=0&&!this.down&&this.elapsed-bench.at<3.7&&this.life.fightingAllowed&&
        (this.life.mode==='free'||this.life.mode==='chaos')&&canSee(this.city.space,this.pos,player,13.5)){
        this.confront(undefined,response,6.8,.39)
      }else this.afraidAfter=true
    }
  }
  atCrossing(yaw:number,delay:number){
    this.entry=true
    this.stopped=delay
    this.restAngle=angle(yaw-this.heading())
    this.yaw=yaw
  }
  talk(other:Pedestrian,seconds:number,speaker:boolean){
    this.chat=other
    this.speaking=speaker
    this.conversation=seconds
    this.memory.nextTalk=seconds+6.8+this.serial%6
  }
  private stopTalk(){
    if(this.chat?.chat===this){
      this.chat.conversation=0
      this.chat.chat=undefined
    }
    this.chat=undefined
    this.conversation=0
  }
  greet(at:T.Vector3,delay:number){
    if(this.engaged||this.fleeing||this.memory.rest>0||this.memory.alarm>0||this.alert>0||this.onRoad)return
    if(this.memory.wary>0){
      this.memory.observe(at,1)
      return
    }
    const text=this.station?.hello??reply(this.identity,this.service,this.memory.friendly>0,this.life.day,this.life.rain)
    this.stopTalk()
    this.gesture=undefined
    this.memory.greet(delay)
    this.nextWave=10
    return text
  }
  observe(at:T.Vector3,player:boolean,panic:boolean){
    if(this.engaged||this.memory.alarm>1.6)return
    this.stopTalk()
    this.greeting=0
    this.nextWave=8
    if(panic&&this.mobile&&this.role!=='guard'&&this.role!=='clerk'&&this.role!=='merchant'){
      this.startledBy.copy(at)
      this.scatter=1.46+.135*(this.serial%5)
      this.memory.alarmed(player,at,this.scatter+1.3)
    }else{
      this.memory.observe(at,2.1+.3*(this.serial%5))
      if(player)this.memory.remember(6)
    }
  }
  afraid(at:T.Vector3){
    this.afraidAfter=!this.down
    this.startledBy.copy(at)
    this.nextWave=12
  }
  override confront(opponent:StreetFighter|undefined,style:number,duration:number,delay=0){
    const previous=this.relic
    super.confront(opponent,style,duration,delay)
    if(this.relic&&this.relic!==previous)this.life.cue('gearSwap'+this.relic,this.pos,.55)
  }
  protected override loadProgress(style:number,before:number,after:number){
    cueLoadProgress(this.life.cue,style,before,after,this.pos)
  }
  clearScene(reset=false,settle=false){
    // A visible mode change clears the event immediately, but the arm can
    // still carry its school accessory back to the wrist before resuming work.
    const guard=settle&&reset&&this.reload>0?this.reaction.guard:0
    this.disengage(reset)
    if(guard)this.reaction.guard=guard
    this.afraidAfter=false
    if(this.bench){
      this.bench.reply=undefined
      this.scatter=0
      if(this.seated||reset)this.vel.set(0,0,0)
    }
    if(reset){
      if(this.tumble||this.stagger){
        this.life.reactions?.release(this)
        this.vel.set(0,0,0)
      }
      this.stopNoticing()
      this.stagger=0
      this.scatter=this.alert=this.recoil=this.sceneRest=0
      this.memory.wary=this.memory.alarm=this.memory.concern=this.memory.watch=0
    }
  }
  leaveView(){
    this.resetRoute()
    this.stopNoticing()
    this.glance=undefined
    this.glanceRest=this.slipRest=this.stagger=0
    if(this.props.inUse)this.props.finish(this.life.handProps)
    this.figure.releaseDrape()
    if(this.guest)this.snack=0
    if(this.engaged||this.hp<100||this.awayFromSeat)this.clearScene(true)
    if(this.bench&&!this.company){
      const b=this.bench
      if(!this.seated)this.life.invalidateRoster()
      b.reply=undefined
      b.blend=1;this.seated=true
      this.pos.copy(b.base)
      this.yaw=b.yaw
      this.afraidAfter=false
      this.vel.set(0,0,0)
      this.speed=this.page=this.snack=0
    }
    if(this.chat)this.stopTalk()
    this.gesture=undefined
    this.memory.watch=this.memory.replying=this.greeting=this.scatter=this.alert=this.recoil=0
    this.voice=this.listen=this.wave=this.surprise=0
    this.rainPlan.reset()
  }
  assign(role:Duty,yaw:number,service?:Service){
    this.service=service
    this.role=role;this.postYaw=this.yaw=yaw
    this.stopped=0;this.stopIn=6
    this.routineWeight=role==='exercise'?1:0
    this.postBlend=role==='visitor'?0:1
    this.figure.mesh.name=({exercise:'白虎公园 · 晨练',guard:'玄龙门 · 值守',clerk:'玄龙门 · 接待',
      merchant:this.pos.x< -25?'西市长街 · 店员':this.style===20?'玄武商会 · 香料掌柜':'玄武商会 · 食摊掌柜',
      classmate:'梅花园 · 在校学生',visitor:'研究所外 · 路过的同学'})[role]
    if(role==='exercise')this.trim=this.pos.y>.056?.004:.022
  }
  depart(pos:T.Vector3,yaw:number,trail:Trail,goal:number){
    this.clearScene(true)
    this.stopTalk()
    this.memory.friendly=this.memory.replying=this.memory.rest=0
    this.pos.copy(pos);this.yaw=yaw
    this.exitYaw=yaw
    this.trim=.018
    this.returnGoal=undefined;this.doorAction=undefined
    this.figure.mesh.rotation.set(0,yaw,0,'YXZ')
    this.life.invalidateRoster()
    this.leaving=true;this.elapsed=this.previousTime=0
    this.trail=trail;this.goal=goal
    this.threshold=0
    this.vel.set(2.1*sin(yaw),0,2.1*cos(yaw));this.stopped=0
    this.resetRoute()
    this.alert=this.recoil=this.greeting=this.wave=this.scatter=0
    this.speed=2.1;this.surprise=.81;this.vehicleGrace=.26
    this.stopIn=5+this.rng()*3
    this.dir=this.rng()<.5?-1:1
  }
  hear(at:T.Vector3){
    if(this.engaged)return
    const m=this.pos.distanceToSquared(at)
    if(m>225||abs(this.pos.y-at.y)>4.4)return
    this.stopTalk()
    this.memory.observe(at,1.58)
    this.sound.copy(at)
    this.alert=1.58+this.rng()*.61
    this.recoil=m<50?.61:.29
    this.stopped=0
    this.greeting=0
  }
  startled(at:T.Vector3){
    if(this.engaged||this.pos.distanceToSquared(at)>42||abs(this.pos.y-at.y)>1.5)return
    this.hear(at)
    this.memory.alarmed(false,at,2.18)
    this.startledBy.copy(at)
    this.scatter=1.03+(this.style%4)*.138
    this.nextWave=6
  }
  private heading(){
    const p=this.trail.nodes[this.goal]
    return atan2(p.x-this.pos.x,p.z-this.pos.z)
  }
  private rest(delay:number){
    const day=this.life.day
    const rush=this.district==='school'&&(day.slot==='class'||day.slot==='drill')
    const browse=this.district==='market'&&(day.slot==='lunch'||day.slot==='evening')
    const rest=day.rest*(rush?.51:browse?1.3:1)
    this.stopped=delay*rest
    this.stopIn=(7+this.rng()*13)/rest
    this.restAngle=(this.rng()<.5?-1:1)*(.68+this.rng()*.96)
    // Prefer the nearest actual stall or tea counter when stopping. Aim at
    // the closest point on the display rather than its distant centre.
    this.counter=undefined
    const p=this.pos
    let best=3.9**2
    for(const b of this.city.space.near(p.x,p.z)){
      if(!b.active||b.feature!=='prop'||b.surface!=='wood'||b.top<p.y+.67||b.top>p.y+1.19||max(b.hw,b.hd)<.57)continue
      const x=p.x-b.x,z=p.z-b.z
      const u=clamp(b.c*x-b.s*z,-b.hw,b.hw),v=clamp(b.s*x+b.c*z,-b.hd,b.hd)
      const dx=b.c*u+b.s*v-x,dz=b.c*v-b.s*u-z
      const d=dx*dx+dz*dz
      if(d<best){best=d;this.counter=atan2(dx,dz)}
    }
    if(this.counter!==undefined&&(day.slot==='shopping'||day.slot==='evening'))this.stopped+=2.4
  }
  private advance(pause=true){
    const n=this.trail.nodes.length
    if(n<2)return
    if(this.goal+this.dir<0||this.goal+this.dir>=n){
      if(!this.trail.closed){
        this.dir*=-1
        if(pause&&!this.onRoad)this.rest(1.21+this.rng()*4.26)
      }
    }
    this.goal=(this.goal+this.dir+n)%n
  }
  private walk(dt:number,person:Person,cars:DriverView[],positions:T.Vector3[],items:LooseItem[],traffic:TrafficContacts,hitVehicle:ContactCue,distance:number){
    const p=this.pos,v=this.vel,space=this.city.space
    const company=this.company,route=this.route,street=this.life.pavement
    const oldX=p.x,oldZ=p.z,oldY=p.y
    const resumed=route.arrival(p)
    if(resumed&&!company&&!this.assigned){
      this.trail=resumed.trail;this.goal=resumed.goal;this.dir=resumed.dir
      this.stopIn=max(this.stopIn,2.4)
    }
    for(let i=0;!company&&!route.movingAround&&this.trail.nodes.length>1&&i<4;i++){
      const nodes=this.trail.nodes,next=nodes[this.goal]
      const dx=p.x-next.x,dz=p.z-next.z,d=dx*dx+dz*dz
      if(d>=.39**2){
        // A friend or the player can move a walker past the centreline.
        // Skip a passed sample only when still on the same lane and level.
        const near=nodes[this.goal+this.dir]
        if(!near||d>.94**2||abs(next.y-p.y)>.33||dx*(near.x-next.x)+dz*(near.z-next.z)<=0)break
      }
      this.advance()
    }
    const heading=company?atan2(company.goal.x-p.x,company.goal.z-p.z):this.heading(),weather=this.rainPlan
    let hs=sin(heading),hc=cos(heading)
    const far=distance>68&&p.distanceToSquared(person.pos)>68**2
    if((this.indoorCheck-=dt)<=0){
      this.indoorCheck=far?1.3:.53
      this.indoor=!!this.city.inside(p)
    }
    this.stopped=this.onRoad?0:this.stopped-dt
    const leaving=this.leaving&&this.elapsed<.51
    if(company){
      this.stopped=0
    }else if(this.engaged||leaving||this.scatter>0||this.assigned||this.role==='visitor'){
      this.stopped=this.greeting=0
      this.stopIn=max(this.stopIn,2.8)
      this.nextWave=max(this.nextWave,5)
    }else if(this.stopped<=0&&!this.track&&!weather.rushing&&!weather.goal&&!route.movingAround){
      this.stopIn-=dt
      if(this.stopIn<0&&!this.onRoad&&this.alert<=0)this.rest(1.7+this.rng()*3.52)
    }
    const hold=!this.onRoad&&!!this.track&&!this.assigned&&!company
    const paused=(this.stopped>0||hold||weather.waiting||!!this.gesture&&!company&&!this.onRoad)&&!weather.rushing
    const buddy=this.buddy
    const day=this.life.day
    let pace=this.pace*day.speed*(this.onRoad?1.16:weather.rushing?1.76:this.indoor?.86:
      this.district==='school'&&day.slot==='class'?1.24:
      this.district==='market'&&day.slot==='evening'?.86:
      this.district==='park'&&day.slot==='drill'&&this.serial%3===0?1.46:1)
    if(buddy&&!company&&!buddy.company&&!route.movingAround&&!buddy.route.movingAround&&this.atEase&&buddy.atEase&&
         this.dir===buddy.dir&&!weather.goal&&p.distanceToSquared(buddy.pos)<3.6**2){
      const along=(buddy.pos.x-p.x)*hs+(buddy.pos.z-p.z)*hc
      pace=clamp((pace+buddy.pace*day.speed)*.5+along*.65,.16,1.89)
      if(buddy.stopped>0&&along<.15)pace=0
    }
    if(paused)pace=0
    let vx=hs*pace,vz=hc*pace
    const advancing=company?.patrol&&this.relic&&!this.motionLocked
    if(this.engaged&&!advancing){
      vx=sin(this.yaw)*this.forward;vz=cos(this.yaw)*this.forward
    }else if(leaving){
      vx=sin(this.exitYaw)*2.47;vz=cos(this.exitYaw)*2.47
    }else if(this.scatter>0){
      const dx=p.x-this.startledBy.x,dz=p.z-this.startledBy.z
      const d=hypot(dx,dz),speed=clamp(3.51-d*.26,1.5,3)*smooth(.05,.48,this.scatter)
      vx=(d<.06?hs:dx/d)*speed;vz=(d<.06?hc:dz/d)*speed
      // If startled from the front, leave along the aisle instead of
      // trying to walk backwards through the seat or over the backrest.
      if(this.bench){
        const {yaw,side,base}=this.bench,s=sin(yaw),c=cos(yaw)
        if((p.x-base.x)*s+(p.z-base.z)*c<1.37&&vx*s+vz*c<.26*speed){
          vx=(side*c*.89+s*.42)*speed
          vz=(-side*s*.89+c*.42)*speed
        }
      }
    }else if(company){
      const dx=company.goal.x-p.x,dz=company.goal.z-p.z
      const d=hypot(dx,dz),gain=d>.045?min(4.7,company.speed/d):0
      vx=dx*gain;vz=dz*gain
    }else if(this.assigned){
      // A scuffle, car or passer-by can move a student off the mark.
      // Walk back into place rather than snapping feet to the formation.
      const home=this.home,dx=home.x-p.x,dz=home.z-p.z
      const d=hypot(dx,dz),gain=d>.009?min(5.2,1.86/d):0
      vx=dx*gain;vz=dz*gain
    }else if(weather.goal&&!hold){
      const dx=weather.goal.x-p.x,dz=weather.goal.z-p.z
      const rate=min(4.5,1.93/max(.1,hypot(dx,dz)))
      vx=dx*rate;vz=dz*rate
    }else if(this.watching&&!this.onRoad){
      const dx=this.memory.focus.x-p.x,dz=this.memory.focus.z-p.z,d=max(.12,hypot(dx,dz))
      const stand=3.65+.337*(this.serial%5)
      const rate=clamp((d-stand)*.83,-.97,this.memory.wary>0||d>6.8?0:.34)/d
      vx=dx*rate;vz=dz*rate
    }else if(this.memory.wary>0&&!this.onRoad){
      const dx=p.x-person.pos.x,dz=p.z-person.pos.z,d=hypot(dx,dz)
      if(d<2.64&&abs(p.y-person.pos.y)<.8){
        const flee=(2.64-d)*.97/max(.1,d)
        vx+=dx*flee;vz+=dz*flee
      }
    }
    if(this.returnGoal&&!leaving&&!this.engaged&&!this.down){
      const dx=this.returnGoal.x-p.x,dz=this.returnGoal.z-p.z
      const gain=min(6,2.91/max(.03,hypot(dx,dz)))
      vx=dx*gain;vz=dz*gain
      this.scatter=this.stopped=this.recoil=0
    }
    const destination=this.returnGoal??company?.goal??(this.assigned?this.home:weather.goal)
    const request=hypot(vx,vz)
    const seeking=(!this.engaged||advancing)&&!leaving&&this.scatter<=0&&this.recoil<=0&&!this.watching&&!hold&&
      (!paused||!!destination)&&!weather.waiting&&request>.101&&
      (destination?p.distanceToSquared(destination)>.36**2:this.trail.nodes.length>1)
    if(seeking){
      const detour=route.guide(street,dt,p,this.trail,this.goal,this.dir,destination,request,far)
      if(detour){
        const dx=detour.x-p.x,dz=detour.z-p.z,d=hypot(dx,dz)
        if(d<.003)vx=vz=0
        else{
          hs=dx/d;hc=dz/d
          const bend=hs*sin(this.yaw)+hc*cos(this.yaw)
          const rate=min(request,1.36+d*1.49)*(.62+.38*smooth(-.5,.86,bend))
          vx=hs*rate;vz=hc*rate
          if(this.glanceRest<=0&&!company&&!this.role&&this.atEase){
            this.glance=detour
            this.glanceRest=2.29
          }
        }
      }
    }else if(route.movingAround&&(leaving||this.engaged||this.scatter>0||!!destination)){
      route.clear()
    }
    this.smellTurn-=dt
    const scent=this.engaged?0:smell(p.x,p.y,p.z)
    this.odor=damp(this.odor,this.smellTurn>1.4&&!this.engaged?1:smooth(.075,.642,scent),6.3,dt)
    // A companion still covers their nose but follows the player through
    // the institute door. The outward steering is for passers-by only.
    if(scent>0&&!company?.following){
      // Turn round before the entrance and steer along the clear side of
      // the plume. Don't displace an indoor student behind the front wall.
      const x=p.x-fumes.x,z=p.z-fumes.z,r=max(.05,hypot(x,z))
      if(scent>.69&&vx*x+vz*z<0&&this.smellTurn<0&&this.trail.nodes.length>1){
        route.clear()
        this.dir*=-1;this.advance(false);this.stopped=0;this.smellTurn=2.3
        this.nextWave=6
      }
      const away=1.84*smooth(.55,1,scent)
      vx+=away*x/r;vz+=away*z/r
    }
    // A line of classmates behind the same door should slow in sequence.
    // Opposing traffic gets an early, consistent side preference. A narrow
    // aisle with only one shoulder gives the first student right of way.
    const extra=weather.umbrella*.36
    this.corridorCheck-=dt
    for(const q of positions){
      if(q===p||abs(q.x-p.x)>neighborRange||abs(q.z-p.z)>neighborRange||abs(q.y-p.y)>.84)continue
      const dx=p.x-q.x,dz=p.z-q.z,d=hypot(dx,dz),ahead=-dx*hs-dz*hc,off=-dx*hc+dz*hs
      if(d>neighborRange)continue
      const peer=street.walker(q)
      // Companions share one trail of actual player steps. Their slots
      // can briefly point in opposite directions on a landing. Keep the
      // usual personal space without sending one back up the stairs.
      const team=company?.following&&peer?.company?.following
      if(!team&&seeking&&!route.waiting&&!route.givingWay&&q!==buddy?.pos&&ahead>.08&&abs(off)<.68+extra*.4){
        const flow=peer?peer.vel.x*hs+peer.vel.z*hc:0
        if(flow>.23&&abs(off)<.46){
          const brake=max(0,vx*hs+vz*hc-flow-max(0,ahead-.78-extra)*1.31)
          vx-=hs*brake;vz-=hc*brake
        }else{
          if(this.corridorCheck<=0){
            if(peer&&peer.serial<this.serial&&flow<-.24&&route.makeWay(street,p,q,hs,hc)){
              vx=vz=0;this.glance=peer.pos;this.glanceRest=2.22
              continue
            }
            const sx=hc*.48,sz=-hs*.48
            const right=street.sideOpen(p,p.x+sx,p.z+sz)
            const left=street.sideOpen(p,p.x-sx,p.z-sz)
            this.corridorSide=right?1:left?-1:0
            this.corridorCheck=.49
          }
          const side=this.corridorSide
          if(!side&&peer&&this.serial>peer.serial&&flow<.23&&ahead<1.23){
            const stop=max(0,vx*hs+vz*hc)
            vx-=hs*stop;vz-=hc*stop
          }else if(side){
            const push=side*smooth(1.75,.55,d)*smooth(.68,-.03,-side*off)*(flow<-.24?1.64:1.22)
            vx+=hc*push;vz-=hs*push
          }
          if(this.glanceRest<=0&&!company&&!this.role&&this.atEase){
            this.glance=q;this.glanceRest=2.45
          }
        }
      }
      if(d<.748+extra){
        const w=(.748+extra-d)*3.55/(d+.001)
        vx+=dx*w;vz+=dz*w
      }
    }
    for(const item of items){
      const q=item.pos,dx=p.x-q.x,dz=p.z-q.z
      if(abs(dx)>1||abs(dz)>1||abs(q.y-p.y)>.62)continue
      const d=hypot(dx,dz),avoid=max(0,item.radius+.61-d)*(route.active?.36:1)
      vx+=avoid*(dx*2+hc*1.26)
      vz+=avoid*(dz*2-hs*1.26)
    }
    const ax=p.x-person.pos.x,az=p.z-person.pos.z
    if(abs(ax)<1.03&&abs(az)<1.03&&abs(person.pos.y-p.y)<1.3){
      const d=hypot(ax,az),w=max(0,.84-d)*4.7/(d+.001)
      vx+=ax*w;vz+=az*w
      if(d<.48)this.stopped=0
    }
    let danger=false
    this.holdTraffic=max(0,this.holdTraffic-dt)
    this.pass-=dt
    for(const car of cars){
      const dx=p.x-car.pos.x,dz=p.z-car.pos.z
      if(abs(dx)>18||abs(dz)>18||abs(p.y-car.pos.y)>1.5||car.body?.active===false||
          car.body?.solid===false||car.kind==='boat'||!traffic.rolling(car))continue
      const s=sin(car.yaw),c=cos(car.yaw)
      const side=dx*c-dz*s,ahead=(dx*s+dz*c)*(car.speed<0?-1:1)
      const w=(car.body?.hw??.81)+.73,h=(car.body?.hd??1.82)
      if(ahead<=-h-.19)continue
      const speed=abs(car.speed)
      if(abs(side)>=w){
        // Project the time our front foot reaches the lane against the
        // vehicle's swept length, including a reversing car. Wait outside
        // the lane; a walker already in it still clears the nearest side.
        const cross=-(vx*c-vz*s)*Math.sign(side)
        if(!danger&&seeking&&cross>.21&&speed>.69){
          const enter=(abs(side)-w+.22)/cross
          const closing=speed-(vx*s+vz*c)*Math.sign(car.speed)
          const near=ahead-enter*closing
          if(enter<1.12&&near>-h-.41&&near<h+.64+min(1.22,(2*w-.44)/cross)*closing){
            this.holdTraffic=.21
            this.glance=car.pos;this.glanceRest=2.08
          }
        }
        continue
      }
      // Follow ordinary slow vehicles out of the lane. A fast corner or
      // a bike approaching from behind leaves less time to clear it.
      const seen=(dx*sin(this.yaw)+dz*cos(this.yaw))<0
      const notice=(seen?.78:.64)-smooth(5.8,16,speed)*(seen?.362:.308)
      const horizon=h+.68+min(10.3,speed*notice)
      if(ahead>horizon)continue
      danger=true;this.stopped=0
      const sign=abs(side)>.001?Math.sign(side):this.style%2?1:-1
      const avoid=sign*min(3.1,(w-abs(side)+.14)*(speed>.55?3.8:2.53))
      const along=(vx*s+vz*c)*.56
      vx=avoid*c+along*s;vz=-avoid*s+along*c
      if(speed>1.24||ahead<h+.47){
        this.sound.copy(car.pos);this.alert=max(.68,this.alert)
        this.pass=.64
      }
    }
    if(!danger&&this.holdTraffic>0&&seeking){
      vx=vz=0
      route.yielding()
    }
    if(this.recoil>0&&!danger&&!this.engaged&&!leaving&&this.scatter<=0){
      const dx=p.x-this.sound.x,dz=p.z-this.sound.z,d=max(.42,hypot(dx,dz))
      vx=vx*.21+dx/d*1.55;vz=vz*.21+dz/d*1.55
    }
    const length=hypot(vx,vz)
    const cap=company?max(2.93,company.speed):2.93
    if(length>cap){vx*=cap/length;vz*=cap/length}
    const rate=danger||leaving?18:this.engaged?16:9.4
    if(this.motionLocked){
      // Carry a short, decaying impulse through the same street collision
      // solver as walking. Never throw a character over a ledge.
      const friction=Math.exp(-dt*8.3)
      v.x*=friction;v.z*=friction
    }else{
      v.x=damp(v.x,vx,rate,dt);v.z=damp(v.z,vz,rate,dt)
    }
    let mx=v.x*dt,mz=v.z*dt
    if(!danger&&!this.motionLocked&&street.propAt(p,p.x+mx,p.z+mz)){
      if(!street.propAt(p,p.x+mx,p.z))mz=0
      else if(!street.propAt(p,p.x,p.z+mz))mx=0
      else mx=mz=0
    }
    p.x+=mx;p.z+=mz
    this.vehicleGrace=max(0,this.vehicleGrace-dt)
    const strength=traffic.resolve(space,p,mx,mz,width+.006,this,hitVehicle,!this.down&&!this.vehicleGrace&&this.life.mode!=='peace')
    if(strength){
      this.vehicleImpact(strength,traffic.dirX,traffic.dirZ)
      this.vehicleGrace=.89
      this.greeting=this.wave=this.alert=this.scatter=0
      this.nextWave=6
    }
    space.move(p,0,0,width,1.53,.225)
    const hit=space.ground(p.x,p.z,p.y+.249,undefined,false)
    if(!hit.body||!atGrade(hit.height)||hit.height<p.y-.34){
      p.x=oldX;p.z=oldZ
    }else{
      p.y=hit.height
      this.onRoad=hit.body.surface==='road'
      // A walker losing footing on a real descent needs both speed and
      // urgency. A stroll on a stair, ramp or kerb never triggers a fall.
      if(hit.body.tread&&this.life.reactions?.enabled&&this.slipRest<=0&&oldY>p.y+.002&&
         !company&&!this.onDuty&&!this.engaged&&!this.leaving&&this.life.mode!=='peace'&&
         (this.scatter>0||this.pass>0||weather.rushing&&this.life.rain>.6)){
        const {tread,top}=hit.body,speed=hypot(v.x,v.z)
        if(speed>2.06&&Math.floor((top-oldY)/tread)!==Math.floor((top-p.y)/tread)&&
           this.loseBalance(min(.65,.49+(speed-2.06)*.13),v.x/speed,v.z/speed)){
          this.slipRest=9
          this.life.cue('solePivot',p,.73)
        }
      }
    }
    const dx=p.x-oldX,dz=p.z-oldZ,d=hypot(dx,dz)
    const speed=min(d/dt,company?6.8:3.1)
    this.speed=damp(this.speed,this.motionLocked?0:speed,16,dt)
    const stride=studentStride(this.style,this.speed,this.figure.mesh.scale.z)
    const old=this.phase
    this.phase=(this.phase+min(d,.22)/stride)%1
    const step=this.phase<old||old<.5&&this.phase>=.5
    let face=paused?(this.counter??heading+this.restAngle):speed>.086?atan2(dx,dz):this.yaw
    if(this.alert>0&&!danger&&this.speed<1.76){
      const a=atan2(this.sound.x-p.x,this.sound.z-p.z)
      face+=clamp(angle(a-face),-1.55,1.55)
    }
    if(this.assigned&&!danger&&this.scatter<=0&&this.recoil<=0&&p.distanceToSquared(this.home)<.16)face=this.postYaw
    if(hold&&this.track&&!danger&&this.pass<=0&&this.scatter<=0&&this.alert<=0){
      face=atan2(this.track.x-p.x,this.track.z-p.z)
    }
    if(company&&!danger&&this.alert<=0&&this.scatter<=0&&speed<.48){
      const q=this.gesture?.focus??company.focus
      face=company.turn??(q.distanceToSquared(p)>.0064?atan2(q.x-p.x,q.z-p.z):this.yaw)
    }
    if(p.distanceToSquared(person.pos)<9.5**2){
      if(step&&this.speed>.38&&!this.motionLocked&&hit.body){
        this.life.cue('npcStep:'+hit.body.surface,p,clamp(this.speed*.38,.18,.94))
      }
      const pivot=!this.engaged&&abs(angle(face-this.yaw))>1.39
      const hurried=step&&this.speed>1.55&&!this.motionLocked
      if((pivot||hurried||strength>0)&&!this.leaving){
        const bag=this.style<8&&this.style%2===1||this.role==='merchant'
        if(bag&&this.rustleRest<=0){
          this.life.cue('bagRustle',p,strength>.1?.79:pivot?.34:.45)
          this.rustleRest=.67
        }
        if((this.style<8||this.role==='exercise')&&this.chimeRest<=0&&(pivot||this.speed>2.1)){
          this.life.cue('hairChime',p,pivot?.32:.24)
          this.chimeRest=2.6+.19*(this.serial%5)
        }
      }
    }
    if(!this.engaged)this.yaw=turn(this.yaw,face,danger||leaving?13:7.9,dt)
    const trim=hit.body?.name==='harbor:street'?.004:this.role==='exercise'?(p.y>.056?.004:.022):
      (this.role==='merchant'||this.role==='classmate')&&p.y>.04?.006:this.onRoad?.026:floorTrim(p.x,p.z)
    this.trim=damp(this.trim,trim,18,dt)
  }
  tick(dt:number,t:number,person:Person,neighbors:StreetCells<T.Vector3>|undefined,items:StreetCells<LooseItem>,
    distance:number,frame:number,traffic:TrafficContacts,hitVehicle:ContactCue){
    const p=this.pos,memory=this.memory,day=this.life.day
    this.station?.step(dt,this.life.staff,this.life.rain)
    const elapsed=this.previousTime?max(dt,t-this.previousTime):dt
    this.previousTime=t
    this.elapsed+=dt
    if(this.doorAction){
      this.present(t,distance,frame,true)
      return
    }
    this.rustleRest-=elapsed
    this.chimeRest-=elapsed
    this.stagger=max(0,this.stagger-dt)
    this.slipRest=max(0,this.slipRest-dt)
    if(this.glanceRest>0){
      this.glanceRest-=dt
      if(this.glanceRest<1.82||this.engaged||this.company)this.glance=undefined
    }
    this.sceneRest=max(0,this.sceneRest-elapsed)
    memory.tick(elapsed)
    // Recognise a returning player once per encounter. A close pass cannot
    // repeatedly frighten the same witness or prolong the original memory.
    if(memory.wary>0&&(frame+this.serial)%15===0&&!this.returnGoal&&!this.company&&!this.guest&&!this.racing){
      const d=p.distanceToSquared(person.pos)
      if(d>7.5**2)memory.parted=true
      else if(memory.parted&&d<4.8**2&&this.atEase&&!this.gesture&&
          (person.motion.state==='drive'&&this.life.reactions?
            abs(p.y-person.pos.y)<1.56&&this.life.reactions.sees(p,person.pos,Math.sqrt(d)):
            canSee(this.city.space,p,person.pos,4.8))){
        memory.parted=false
        this.notice(person.pos,this.leaving?'yield':'watch',1.56,false)
      }
    }
    if(this.noticeKind&&(!memory.watch||this.engaged||this.noticeGesture&&this.noticeGesture!==this.gesture)){
      this.noticeKind=this.noticeGesture=undefined
    }
    if(this.noticeKind==='direct'||this.direct>0){
      this.direct=damp(this.direct,this.noticeKind==='direct'?1:0,10,dt)
      if(this.direct<.002)this.direct=0
    }
    if(this.gesture&&((this.gesture.left-=elapsed)<=0||this.engaged||this.fleeing))this.gesture=undefined
    this.scatter=max(0,this.scatter-dt)
    if(this.engaged){
      this.recoil=this.greeting=this.wave=this.alert=this.scatter=0
      memory.replying=memory.watch=0
      this.stopTalk()
    }else if(this.afraidAfter){
      this.afraidAfter=false
      this.scatter=this.bench?1.54:this.assigned?.61:2.43
    }
    this.alert-=dt;this.recoil-=dt;this.nextWave-=dt;this.greeting-=dt
    if(this.bench)this.seatChange(dt,person.pos,this.life.positions,this.life.objects)
    const buddy=this.chat
    if(buddy){
      this.conversation-=dt
      if(!this.atEase||!buddy.atEase||this.conversation<=0||p.distanceToSquared(buddy.pos)>4.42**2||
         !buddy.scheduled(day,this.life.density))this.stopTalk()
    }
    this.track=memory.watch>0?memory.focus:memory.replying>0?person.pos:this.gesture?.focus??this.chat?.pos
    const calm=!this.engaged&&!this.fleeing&&!this.changingSeat&&this.alert<=0&&this.odor<.18
    const idle=calm&&!this.assigned&&!this.company&&!this.onRoad&&!this.track&&this.pass<=0
    const weather=this.rainPlan
    weather.update(this.city,p,this.serial,dt,this.life.rain,idle&&this.mobile&&(!this.entry||this.elapsed>6),
      calm&&!this.assigned&&!this.leaving&&(!this.gesture||this.gesture.kind==='watch'))
    if(!this.seated)this.walk(dt,person,traffic.nearby.at(p),neighbors?.at(p)??this.life.positions,items.at(p),traffic,hitVehicle,distance)
    let look=.14*sin(t*.69+this.gain),tilt=.012
    const q=this.alert>0&&!this.engaged?this.sound:this.opponent?.pos??this.track??this.company?.focus??this.glance??person.pos
    const dx=q.x-p.x,dz=q.z-p.z
    const close=dx*dx+dz*dz<(memory.friendly>0?29:14)&&abs(p.y-q.y)<1.53
    const attending=this.alert>0||!!this.track||this.angry||!!this.glance&&(this.holdTraffic>0||this.route.active)
    const target=attending||close?angle(atan2(dx,dz)-this.yaw):0
    const replying=memory.replying>0&&memory.replyIn===0&&calm
    const reading=this.reading&&!this.track&&calm
    if(this.assigned){
      const home=this.station&&this.seated?true:p.distanceToSquared(this.home)<.066
      const available=home&&!this.engaged&&this.scatter<=0&&this.recoil<=0&&this.pass<=0&&this.speed<.44
      this.postBlend=this.handsBusy?0:damp(this.postBlend,available?1:0,available?7.9:16,dt)
      this.routineWeight=this.role==='exercise'?this.postBlend:0
      const acknowledge=available&&(replying||close&&abs(target)<1.245)
      this.respond=damp(this.respond,acknowledge?1:0,6.17,dt)
    }
    if(attending||close&&abs(target)<1.91){
      look=clamp(target*.86,-1.05,1.05)
      tilt=clamp(atan2(p.y-q.y+(this.seated?-.19:.1),max(.65,hypot(dx,dz))),-.23,.21)
      if(!this.role&&!this.track&&!this.glance&&!this.gesture&&!this.company&&memory.wary===0&&this.odor<.08&&calm&&abs(target)<1.02&&this.nextWave<0&&this.speed<1.49){
        this.nextWave=9.4+this.rng()*12.7
        if(memory.friendly>0||this.rng()<.54)this.greeting=.92+this.rng()*.61
      }
    }else if(this.stopped>0&&this.counter!==undefined){
      look=.19*sin(t*1.42+this.gain)
      tilt=.164+.034*sin(t*.93+this.gain)
    }else if(reading){
      const page=smooth(-.8,-.49,sin(t*.551+this.gain))
      look=mix(.37*sin(t+.7*this.gain),.081*sin(t*2.39),page)
      tilt=.052+page*.378
    }else if(this.stopped>0||this.seated){
      look=.51*sin(t*.83+this.gain)
      tilt=.062*sin(t*.93+this.gain)
    }
    const waving=replying&&!this.assigned&&!this.reading||this.greeting>0
    if(waving&&this.wave<.04&&this.chimeRest<=0&&this.style<8&&!this.leaving&&p.distanceToSquared(person.pos)<7**2){
      this.life.cue('hairChime',p,.19)
      this.chimeRest=2.9
    }
    const active=this.chatting&&Math.floor(this.conversation/1.43)%2===(this.speaking?1:0)
    const snack=this.gesture?.kind==='snack'||calm&&!this.track&&!this.role&&!this.reading&&weather.umbrella<.01&&
      (this.seated||this.stopped>.64&&this.speed<.22)&&(day.slot==='lunch'||day.slot==='evening'&&this.district==='market')
    const nod=replying?smooth(.06,.36,memory.replying)*smooth(1.56,1.13,memory.replying):0
    tilt+=nod*(this.role==='guard'?.155:.083)
    if(snack)tilt+=.095
    this.voice=damp(this.voice,active?1:0,8.7,dt)
    this.listen=damp(this.listen,this.chatting&&!active?1:0,7.3,dt)
    this.page=damp(this.page,reading&&tilt>.24?1:0,6.6,dt)
    this.snack=damp(this.snack,snack?1:0,snack?5.6:10,dt)
    this.look=damp(this.look,this.down?0:look,8.1,dt);this.tilt=damp(this.tilt,this.down?0:tilt,5,dt)
    this.wave=damp(this.wave,waving?1:0,11,dt)
    this.surprise=damp(this.surprise,this.recoil>0||this.scatter>.6||this.leaving&&this.elapsed<.59?1:0,13,dt)
    const cheer=max(this.wave,this.voice*.67,this.listen*.49,this.role==='merchant'?this.respond*.6:0,
      this.gesture&&this.gesture.kind!=='watch'&&this.gesture.kind!=='bow'?.94:0)
    memory.express(this.reaction,dt,t+this.gain,cheer,this.surprise,max(this.voice,nod*.53),this.angry)
    if(this.tumble)this.life.reactions?.step(this,dt)
    this.present(t,distance,frame)
  }
  restingPose(dt:number,t:number,frame:number,distance:number){
    this.previousTime=t
    if(this.gesture&&(this.gesture.left-=dt)<=0)this.gesture=undefined
    this.memory.tick(dt)
    this.speed=this.company?.seated?0:this.company?.pinnedSpeed??0
    if(this.speed){
      const stride=studentStride(this.style,this.speed,this.figure.mesh.scale.z)
      this.phase=(this.phase+this.speed*dt/stride)%1
    }
    this.wave=damp(this.wave,this.gesture?.kind==='wave'?1:0,10,dt)
    this.look=.17*sin(t*.69+this.gain)
    this.tilt=.025+.036*cos(t*1.25+this.gain)
    this.surprise=this.page=this.voice=this.listen=0
    this.snack=damp(this.snack,this.gesture?.kind==='snack'?1:0,7,dt)
    this.memory.express(this.reaction,dt,t+this.gain,this.gesture?.kind==='cheer'?1:.2,0,0,false)
    this.present(t,distance,frame)
  }
  present(t:number,distance:number,frame:number,force=false){
    const m=this.figure.mesh,p=this.pos,c=this.company
    const detail=distance/this.life.detailScale
    const sit=c?.seated?c.blend:this.seatedWeight,busy=this.handsBusy
    const parent=c?.root??this.station?.group??this.city.dynamic
    m.position.copy(c?.root?c.local:p)
    const duty=c&&c.patrolRole>=0
    if(duty&&(c.seated||this.doorAction))clearPatrolPose(this.figure)
    if(this.doorAction){
      this.previous=frame
      if(m.parent!==parent)parent.add(m)
      this.figure.view(distance,this.city.studio.quality,this.doorAction.boarding,this.reaction)
      this.doorAction.pose(t)
      this.props.finish(this.life.handProps)
      m.visible=true
      return
    }
    if(!c?.fixed)m.position.y+=(1-sit)*(this.station ? .009 : this.trim)
    const yaw=c?.root?c.yaw:this.yaw
    if(m.rotation.y!==yaw)m.rotation.y=yaw
    if(m.parent!==parent){
      parent.add(m)
      // Never retain the seated bones for the first walking step after
      // dismounting, even on a distant, sparsely sampled actor.
      force=true
    }
    // A distant walker can reuse a pose. An animated prop is sampled every
    // frame, so its hands must stay on the same clock even across a zoom.
    if(compact){
      const visible=this.station?.preview||!!c?.portal||this.life.poseVisible(p)
      const apparent=detail/this.life.poseZoom
      const entering=visible&&!this.inView
      this.inView=visible
      const active=busy||!!this.gesture||this.fleeing||this.wave>.01||this.surprise>.08||this.memory.replying>0||
        this.role==='exercise'&&apparent<36||this.rainPlan.umbrella>.01&&this.rainPlan.umbrella<.99
      if(!force&&!entering&&!active&&apparent>22&&m.visible&&t>=this.lastPose&&t-this.lastPose<.125){
        const stride=visible?(apparent<36?2:apparent<68?3:apparent<98?4:5):(apparent<42?4:7)
        if((frame+this.serial)%stride!==0&&frame-this.previous<stride){
          // Keep fades, garment tiers and outlines on the current camera
          // even when the local bone transforms can be reused.
          this.figure.view(distance,this.city.studio.quality,sit>.5,this.reaction)
          this.figure.reusePose()
          return
        }
      }
      this.lastPose=t
    }else if(!force&&!busy&&detail>36&&m.visible&&(frame+this.style)%3!==0&&frame-this.previous<3){
      this.figure.reusePose()
      return
    }
    this.previous=frame
    this.figure.view(distance,this.city.studio.quality,sit>.5,this.reaction)
    this.figure.pose(t+this.gain,this.phase,this.speed,this.look,this.tilt,this.wave,sit,this.surprise,
      this.tumble?.reaction(this.reaction)??this.reaction)
    if(duty&&!c.seated){
      const bank=this.speed>.24?clamp(angle(atan2(this.vel.x,this.vel.z)-yaw),-1.1,1.1):0
      patrolPose(this.figure,c.patrolRole,this.speed,bank,clamp(1-this.hp*.01,0,1),t,this.engaged)
    }
    const work=this.station
    if(!busy&&(this.assigned||this.odor>.001)&&(!work||work.task==='serveTea'||work.task==='serve'||work.task==='kitchen')){
      const clock=this.role==='exercise'?t:t+this.gain
      activityPose(this.figure.bones,clock,this.style,this.role,this.postBlend*(1-(work?.alert??0)),this.respond,this.odor,this.service)
    }
    if(work)roomTask(work,this.life.handProps,t+this.gain,busy?0:
      work.task==='pack'&&!this.fleeing?1:this.postBlend,this.respond,sit)
    if(!busy&&!work&&detail<25&&(!this.role||this.role==='classmate')){
      handTalk(this.figure,t+this.gain,this.voice,this.listen,this.page,this.props,this.life.handProps)
    }
    if(!this.engaged&&this.role==='exercise'&&this.memory.replying>0){
      this.figure.bones[2].rotation.x+=.124*sin(this.memory.replying*4.2)
    }
    if(this.relic||this.reaction.guard>0)channel(this.figure,this.reaction.guard,this.relic,this.posture,this.pulse,this.reload)
    const umbrella=busy||c?.fixed?0:this.rainPlan.umbrella,snack=busy?0:this.snack
    const serve=this.service==='tea'&&!busy?this.postBlend*(1-(work?.alert??0)):0
    if(umbrella>.018||snack>.02||serve>.01){
      this.props.show(this.life.handProps,this.figure,t+this.gain,sit>.5,umbrella,snack,detail,serve,this.respond)
    }
    if(c?.root)this.props.passenger(this.figure,c.footY,c.footZ)
    if(c?.helm)steerBoat(this.figure,c,t)
    if(this.gesture&&!busy&&detail<42)this.props.gesture(this.life.handProps,this.figure,this.gesture,t,sit>.5)
    if(this.direct>0&&!busy&&this.role==='guard'){
      const wave=sin(t*5.1+this.gain)
      this.figure.reach(1,gestureGoal.set(.245+.071*wave,1.309+.045*wave,.313),openPalm,this.direct,0)
    }
    if(this.tumble)this.tumble.pose(this,this.city.space)
    else if(this.stagger>0&&!this.down&&!this.angry){
      const u=.56-this.stagger,w=smooth(0,.093,u)*smooth(0,.36,this.stagger)
      const s=this.reaction.struck,b=this.figure.bones
      b[1].rotation.z+=s*.23*w*sin(u*11)
      b[2].rotation.x+=.17*w
      b[16].rotation.z+=w*(.47+.19*s)
      b[10].rotation.z-=w*(.47-.19*s)
    }
    this.props.finish(this.life.handProps)
    m.visible=true
  }
  syncView(t:number,frame:number,eye:T.Vector3){
    if(!this.figure.mesh.visible)return
    const visible=this.life.poseVisible(this.pos)
    if(visible&&this.previous!==frame&&(!this.inView||this.pos.distanceToSquared(eye)<=(22*this.life.poseZoom*this.life.detailScale)**2)){
      this.present(t,this.pos.distanceTo(eye),frame,true)
    }
    this.inView=visible
  }
  shadow(shade:ContactShadows){
    if(this.seated||this.company?.seated||this.doorAction?.boarding)return
    const p=this.figure.mesh.position
    shade.add(p.x,p.y,p.z,.347+this.reaction.drop*.176,.348+this.reaction.drop*.202)
  }
}

export class StreetLife {
  reactions?:CrowdActions
  density=1
  rain=0
  fightingAllowed=true
  readonly handProps:HandProps
  get day(){return schedule(this.city.studio.hour)}
  private rules:StreetMode='free'
  get mode(){return this.rules}
  set mode(mode:StreetMode){
    if(mode===this.rules)return
    this.rules=mode
    this.peace()
    if(mode==='peace')this.targets.length=0
  }
  readonly targets:Combatant[]=[]
  // A seated driver stays out of the walking avoidance and route lists.
  // Fleet owns the driver until the physical exit animation completes.
  cabinTargets:readonly CabinTarget[]=[]
  onRelic:(from:T.Vector3,to:T.Vector3,style:number,player:boolean,onPeer?:()=>void)=>boolean|void=()=>{}
  onFeedback:(text:string,at:T.Vector3)=>void=()=>{}
  onCounter:(from:T.Vector3,power:number)=>void=()=>{}
  onVehicleContact:ContactCue=()=>{}
  onPlayerContact:ContactCue=()=>{}
  onPlayerConflict?:(guard:boolean,target?:Combatant,blast?:BlastReport)=>boolean
  private traffic=new TrafficContacts()
  private readonly neighbors=new StreetCells<T.Vector3>(6)
  private readonly obstacles=new StreetCells<LooseItem>(8)
  private readonly speakers=new StreetCells<Pedestrian>(8)
  private playerLast=vec()
  private following=false
  private contact(car:DriverView,at:T.Vector3,strength:number){
    if(this.reactions)this.reactions.contact(car,at,strength)
    else for(const p of this.crowd)p.startled(at)
  }
  private alertCrowd:ContactCue=(car,at,strength,actor)=>{
    this.contact(car,at,strength)
    this.onVehicleContact(car,at,strength,actor)
  }
  private alertPlayer:ContactCue=(car,at,strength)=>{
    this.contact(car,at,strength)
    this.onPlayerContact(car,at,strength)
  }
  private counterRest=0
  private readonly patrolTurns=new PatrolTurns()
  private socialRest=.35
  private sceneRest=0
  private nextStyle=0
  private feedbackRest=0
  private replyRest=0
  private relicPool?:Relics
  readonly positions:T.Vector3[]=[]
  readonly objects:LooseItem[]=[]
  readonly cats:BenchCat[]
  private readonly rng=random(724972)
  private readonly kit:Wardrobe
  readonly staff:RoomStaff
  private readonly people:Pedestrian[]=[]
  private readonly guestPool:Pedestrian[][]=[[],[],[],[]]
  private readonly presentToday:Pedestrian[]=[]
  private rosterDay?:Schedule
  private rosterDensity=-1
  get residents():readonly Pedestrian[]{return this.people}
  get visiblePeople():readonly Pedestrian[]{return this.crowd}
  invalidateRoster(){this.rosterDay=undefined}
  private sleep(p:Pedestrian){
    const m=p.figure.mesh
    if(m.visible)m.removeFromParent()
    if(m.visible||p.engaged||p.hp<100||p.chatting||!p.company&&p.awayFromSeat)p.leaveView()
    m.visible=false
  }
  // The roster changes at shift boundaries or on a join/leave. Keep the
  // stable serial table for saved contacts, but never sweep pooled guests or
  // off-duty students on an ordinary movement step.
  private roster(day:Schedule){
    const list=this.presentToday
    if(day===this.rosterDay&&this.density===this.rosterDensity)return list
    this.rosterDay=day;this.rosterDensity=this.density
    list.length=0
    for(const p of this.people){
      if(p.scheduled(day,this.density))list.push(p)
      else this.sleep(p)
    }
    return list
  }
  nearestTrail(at:T.Vector3){
    let goal=0,trail:Trail|undefined,best=18**2
    for(const path of this.trails)for(let i=0;i<path.nodes.length;i++){
      const p=path.nodes[i],d=p.distanceToSquared(at)
      if(d<best&&abs(p.y-at.y)<.7){goal=i;trail=path;best=d}
    }
    if(trail)return {goal,trail}
  }
  // Pool per reference style. A rider stays the same student on the
  // pavement and aboard a vehicle, including after changing vehicles.
  guestAt(at:T.Vector3,look:ReferenceStyle){
    const pool=this.guestPool[look]
    let p=pool.find(q=>!q.company)
    if(!p){
      const id=[0,1,14,21][look]
      p=new Pedestrian(this,this.people.length,this.city,this.kit,random(9721+this.people.length),
        {nodes:[at.clone()],closed:false},0,1,0,id)
      p.guest=true
      this.people.push(p)
      pool.push(p)
    }
    p.clearScene(true)
    p.relocate(at)
    p.figure.mesh.name='等候的同学'
    return p
  }
  releaseGuest(p:Pedestrian){
    if(!p.guest)return
    p.rejoin()
    p.leaveView()
    p.figure.mesh.visible=false
    p.figure.mesh.removeFromParent()
  }
  readonly assembly:Pedestrian[]=[]
  private activityTime=0
  get activities(){
    const morning=morningDrill(this.city.studio.hour)
    const {section,beat}=routine(this.activityTime)
    const day=this.day
    const count=(role:Duty)=>this.assembly.filter(p=>p.role===role&&p.scheduled(day,this.density)).length
    return {morning,section,beat,exercising:morning?count('exercise'):0,guards:count('guard'),
      clerk:count('clerk'),merchants:count('merchant'),avoiding:this.crowd.filter(p=>p.odor>.34).length,
      slot:day.slot,period:day.label,mode:this.mode,active:this.crowd.length,
      talking:this.crowd.filter(p=>p.chatting).length,reading:this.crowd.filter(p=>p.studying).length,
      eating:this.crowd.filter(p=>p.eating).length,returningWave:this.crowd.filter(p=>p.memory.replying>0).length,
      umbrellas:this.crowd.filter(p=>p.rainPlan.umbrella>.35).length,sheltering:this.crowd.filter(p=>p.rainPlan.waiting).length,
      watching:this.crowd.filter(p=>p.watching).length,fleeing:this.crowd.filter(p=>p.fleeing).length,
      shopping:this.crowd.filter(p=>p.shopping||p.gesture?.kind==='shop').length,
      phones:this.crowd.filter(p=>p.gesture?.kind==='phone'||p.gesture?.kind==='snap').length,
      pairs:this.crowd.filter(p=>p.buddy&&p.serial<p.buddy.serial&&this.crowd.includes(p.buddy)).length,
      conflicts:this.crowd.filter(p=>p.angry).length,
      relics:this.crowd.filter(p=>p.relic).length,reloading:this.crowd.filter(p=>p.reload>0).length}
  }
  private readonly trails:Trail[]=[]
  readonly pavement:Pavement
  private readonly shade:ContactShadows
  private readonly crowd:Pedestrian[]=[]
  private frame=0
  constructor(private city:City,readonly cue:GameCue){
    this.pavement=new Pavement(city.space,this.trails,this.neighbors,this.obstacles)
    this.kit=new Wardrobe(city)
    this.handProps=new HandProps(city)
    const routes=city.walks.slice()
    const lotus=city.walks.some(w=>w.points[0]?.[0]===-3&&w.points[0]?.[1]===-58)
    if(city.roads.length){
      const cross=(a:XZ,b:XZ)=>routes.push({points:[a,b],count:1,closed:false,y:0})
      for(const x of [-41,0,68])cross([x,-71.77],[x,-56.62])
      cross([-93.77,-32],[-79.27,-32]);cross([-118,5.03],[-118,19.48])
      cross([126.38,-33],[140.06,-33]);cross([170,37.35],[170,50.19])
    }
    if(city.markers.some(m=>m.name==='西市棚架')){
      // Shorter shopping rounds spend more time near the actual counters.
      for(const points of [
        [[-103.79,-98.2],[-103.47,-94.55],[-103.29,-92.04]],
        [[-91.66,-97],[-93.34,-102.46],[-89.4,-105.7],[-80.62,-105.3],[-75.7,-102.15]],
        [[-57.79,-102.14],[-60.9,-104.58],[-69.49,-105.57],[-74.05,-103.18]],
        [[-51.24,-103.27],[-49.45,-105.58],[-42.85,-108.08],[-36.2,-110.35]]
      ] as XZ[][])routes.push({points,count:1,closed:false,y:0})
    }
    for(const walk of routes){
      const parts=trace(city,walk)
      this.trails.push(...parts)
      if(!parts.length)continue
      const total=parts.reduce((sum,p)=>sum+p.nodes.length,0)
      const count=min(walk.count,max(1,Math.floor(total/11)))
      for(let i=0;i<count;i++){
        let at=Math.floor((i+.32+.36*this.rng())/count*total)
        for(const trail of parts){
          if(at>=trail.nodes.length){at-=trail.nodes.length;continue}
          const threshold=(i+.16+this.rng()*.65)/count
          let dir=this.rng()<.5?-1:1
          if(lotus&&i===1&&(walk===routes[0]||walk===routes[1]||walk===routes[2])){
            // Keep the central rosette unobstructed and introduce the first
            // pair on the two approaches to the crossing.
            const anchor=walk===routes[0]?vec(-3,0,-5.67):walk===routes[1]?vec(3,0,-.49):vec(-13.1,0,2.04)
            for(let j=0;j<trail.nodes.length;j++){
              if(trail.nodes[j].distanceToSquared(anchor)<trail.nodes[at].distanceToSquared(anchor))at=j
            }
            dir=walk===routes[2]?-1:1
          }
          // Give the two approach routes a brief natural pause before the
          // students continue on their existing paths on opposite sides.
          const entry=lotus&&i===1&&(walk===routes[0]||walk===routes[1])
          const ped=this.create(trail,at,dir,entry?0:threshold,false,entry?(walk===routes[0]?0:1):undefined)
          if(entry)ped.atCrossing(walk===routes[0]?.426:-.365,walk===routes[0]?5.67:3.41)
          break
        }
      }
    }
    let bench=0
    for(const a of city.actions){
      if(a.kind!=='sit'||a.name!=='坐下'||bench++%3!==1)continue
      const p=a.pos,hit=city.space.ground(p.x,p.z,p.y+.034,undefined,false)
      if(!hit.body||hit.body.hw<.94||hit.body.feature!=='prop')continue
      const side=(bench%2?-.55:.55)
      const point=vec(p.x+cos(a.yaw)*side,p.y,p.z-sin(a.yaw)*side)
      const ped=this.create({nodes:[point],closed:false},0,1,this.rng()*.98)
      ped.pos.y-=fitSeat*ped.figure.mesh.scale.y
      ped.sit(a.yaw)
    }

    const entries=city.items.slice()
    if(lotus){
      entries.push({type:'ball',pos:[-4.89,0,-12.6]},{type:'basket',pos:[1.43,.103,79.26]})
    }
    const build=itemKit(city)
    const itemCue:GameCue=(name,at,strength)=>{
      cue(name,at,strength)
      if(at&&strength&&strength>2.6)this.disturb(at,min(1,strength*.105))
    }
    for(const {type,pos} of entries){
      const home=itemHome(city,type,pos,this.objects)
      if(!home)continue
      this.objects.push(new LooseItem(city,itemCue,type,home,build(type),this.rng()*6.28))
    }
    this.cats=benchCats(city,this.kit.mat,this.people.map(a=>a.pos))
    this.assignDuties()
    this.companions(lotus)
    const staffRng=random(604458)
    this.staff=new RoomStaff(city,(style,at,yaw,role,service)=>{
      const p=new Pedestrian(this,this.people.length,city,this.kit,staffRng,{nodes:[at.clone()],closed:false},0,1,0,style)
      p.assign(role,yaw,service)
      this.people.push(p)
      return p
    },()=>this.invalidateRoster())
    this.shade=new ContactShadows(city,this.people.length+this.objects.length+this.cats.length+20)
  }
  private assignDuties(){
    const space=this.city.space
    // Ignore missing districts in the isolated movement fixtures. Keep
    // independent random streams so normal students retain their routes.
    const rng=random(237259)
    const place=(role:Duty,style:number,trail:Trail,index:number,dir:number,face?:number,stream=rng,service?:Service)=>{
      const p=new Pedestrian(this,this.people.length,this.city,this.kit,stream,trail,index,dir,0,style)
      p.assign(role,face??p.yaw,service)
      this.people.push(p);this.assembly.push(p)
    }
    const post=([role,x,y,z,yaw,id,service]:Post,stream:()=>number)=>{
      const floor=space.ground(x,z,y+.165,undefined,false)
      if(!floor.body||abs(floor.height-y)>.16||space.obstacle(x,floor.height+.225,z,width,1.53))return
      place(role,id,{nodes:[vec(x,floor.height,z)],closed:false},0,1,yaw,stream,service)
    }
    for(const p of posts)post(p,rng)
    for(const side of [-1,1]){
      const points:XZ[]=[]
      for(const [u,v] of [[1.17,1.56],[1.73,2.68],[2.46,3.68],[4.95,5.14],[6.23,5.74]]){
        points.push([fumes.x+.83205*u*side-.5547*v,fumes.z+.5547*u*side+.83205*v])
      }
      const trail=trace(this.city,{points,closed:false,count:1,y:0})[0]
      if(trail)place('visitor',side===1?1:4,trail,Math.floor(trail.nodes.length*(side===1?.21:.54)),-1)
    }
    const school=random(728167)
    const market=this.city.markers.some(m=>m.name==='西市棚架')
    const kindergarten=this.city.markers.some(m=>m.name==='梅花园主楼')
    for(const p of schoolPosts)if(p[0]==='merchant'?market:kindergarten)post(p,school)
  }
  private companions(lotus:boolean){
    // Independent lanes keep companions abreast. Only accept pairs when both
    // traces reach the same stretch, without placing one on a different floor.
    const rng=random(64623)
    const pair=(slots:Slot[],a:XZ,b:XZ,height:number,style:number,threshold:number)=>{
      const yaw=atan2(b[0]-a[0],b[1]-a[1]),x=.522*cos(yaw),z=-.522*sin(yaw)
      const lane=(s:number)=>trace(this.city,{points:[[a[0]+x*s,a[1]+z*s],[b[0]+x*s,b[1]+z*s]],
        closed:false,count:1,y:height})[0]
      const l=lane(-1),r=lane(1)
      if(!l||!r||abs(l.nodes.length-r.nodes.length)>5)return
      const index=Math.floor(.33*min(l.nodes.length,r.nodes.length))
      const sep=l.nodes[index].distanceToSquared(r.nodes[index])
      if(sep<.66**2||sep>1.56**2)return
      const make=(trail:Trail,id:number)=>{
        const p=new Pedestrian(this,this.people.length,this.city,this.kit,rng,trail,index,1,threshold,id)
        p.figure.mesh.name=slots.includes('evening')?'西市 · 结伴逛街':'放学同行的同学'
        p.shifts=slots
        this.people.push(p)
        return p
      }
      const first=make(l,style),second=make(r,style+1)
      first.buddy=second;second.buddy=first
    }
    if(lotus){
      pair(['home'],[-3,-18],[-3,-3.5],0,2,.14)
      pair(['lunch','home'],[23,2],[5,2],0,4,.37)
    }
    if(this.city.markers.some(m=>m.name==='梅花园主楼')){
      pair(['class','home'],[-118,-21],[-118,-2],.076,6,.2)
    }
    if(this.city.markers.some(m=>m.name==='西市棚架')){
      pair(['lunch','shopping','evening'],[-88,-107],[-67,-107],0,2,.22)
      pair(['home','evening'],[-38,-106.6],[-56,-106.6],0,6,.32)
      pair(['evening'],[-82.8,-114],[-82.8,-87],0,0,.55)
    }
  }
  private create(trail:Trail,i:number,dir:number,threshold:number,driver=false,uniform?:number,look?:ReferenceStyle){
    const {x,z}=trail.nodes[i],serial=this.people.length
    const dock=x< -89&&z>18
    const field=(x>120||dock)&&serial%5<3
    const style=uniform??(field?8+(serial*3+1)%4:(serial*5+3)%8)
    const ped=new Pedestrian(this,serial,this.city,this.kit,this.rng,trail,i,dir,threshold,driver?0:style,driver,look)
    this.people.push(ped)
    return ped
  }
  horn(pos:T.Vector3){
    if(this.reactions)this.reactions.notice(pos,.41,'horn')
    else for(const ped of this.crowd)ped.hear(pos)
    for(const cat of this.cats)cat.hear(pos)
  }
  private feedback(text:string,at:T.Vector3,direct=false){
    if(direct?this.replyRest>0:this.feedbackRest>0||at.distanceToSquared(this.playerLast)>12**2)return
    this.onFeedback(text,at)
    this.feedbackRest=direct?2.8:7.2
    if(direct)this.replyRest=1.64
  }
  wave(at:T.Vector3,yaw?:number,onReply?:(p:Pedestrian,answer:string)=>string|void){
    const replies=this.crowd.filter(p=>{
      if(p.guest&&onReply)return false
      const x=p.pos.x-at.x,z=p.pos.z-at.z
      if(yaw!==undefined&&x*x+z*z>2.4**2&&x*sin(yaw)+z*cos(yaw)<-.15)return false
      return canSee(this.city.space,at,p.pos,11.65)
    }).sort((a,b)=>a.pos.distanceToSquared(at)-b.pos.distanceToSquared(at))
    let count=0
    for(const ped of replies){
      const answer=ped.greet(at,.112+.038*(ped.serial%4)+.094*count)
      if(!answer)continue
      if(!count){
        this.feedback(onReply?.(ped,answer)||answer,ped.pos,true)
        this.cue('npcWave',ped.pos,.86)
      }
      if(++count===4)break
    }
    for(const cat of this.cats)cat.greet(at)
    return count
  }
  disturb(at:T.Vector3,strength=1){
    if(!Number.isFinite(strength)||strength<=.04)return
    const k=min(1,strength),range=3.8+5.7*k
    for(const p of this.crowd){
      if(p.engaged||p.memory.watch>.65||!canSee(this.city.space,p.pos,at,range))continue
      p.observe(at,false,k>.54&&p.pos.distanceToSquared(at)<(1.51+k*2.28)**2)
    }
    for(const cat of this.cats)cat.hear(at)
  }
  private socialize(at:T.Vector3){
    const day=this.day
    this.socialRest=day.slot==='home'?.8:1.22
    // Every potential partner is within 4m. Insertion order preserves the
    // serial tie-break and a newly paired speaker is still checked below.
    const index=this.speakers
    index.clear()
    for(const p of this.crowd){
      if(p.pos.distanceToSquared(at)<=52**2&&p.readyToTalk)index.add(p,p.pos.x,p.pos.z,4)
    }
    for(const a of this.crowd){
      if(a.pos.distanceToSquared(at)>48**2||!a.readyToTalk)continue
      const booth=a.role==='merchant'||a.role==='classmate'
      let closest:Pedestrian|undefined,best=(a.buddy?3.1:booth?3.92:2.68)**2
      for(const b of index.at(a.pos)){
        if(b===a||!b.readyToTalk||a.buddy&&b!==a.buddy||b.buddy&&b.buddy!==a)continue
        if(a.role==='merchant'&&b.role==='merchant'||!a.mobile&&!b.mobile)continue
        const d=a.pos.distanceToSquared(b.pos)
        if(d<best&&d>.62**2&&canSee(this.city.space,a.pos,b.pos,4)){
          closest=b;best=d
        }
      }
      if(!closest)continue
      const seconds=(a.buddy?3.31:3.86)+.46*(a.serial%5)
      a.talk(closest,seconds,true)
      closest.talk(a,seconds,false)
      if(a.pos.distanceToSquared(at)<8.7**2)this.cue('npcChat',a.pos,.67)
    }
  }
  private bystanders(target:Combatant,player:boolean,pursuit=false){
    const at=target.pos
    let helper:Pedestrian|undefined
    for(const p of this.crowd){
      if(p===target||p.engaged||pursuit&&p.isPatrolMember||!canSee(this.city.space,p.pos,at,11))continue
      const d=p.pos.distanceToSquared(at),mate=p.buddy===target
      if(player&&!helper&&this.mode!=='daily'&&p.role==='guard'&&d<8**2&&
        this.fightingAllowed&&canSee(this.city.space,p.pos,this.playerLast,13.5)){
        helper=p
        p.confront(undefined,this.styleFor(p),5.25,.81)
        continue
      }
      // Friends notice each other's distress, bystanders at the edge turn
      // to watch, and the closest walkers make room before looking back.
      p.observe(at,player,mate||d<((this.mode==='daily'?4.1:2.6)+p.serial%3*.47)**2)
    }
    for(const cat of this.cats)cat.hear(at)
    if(helper)this.feedback('附近的护卫注意到了动静',helper.pos)
  }
  private react(target:Combatant,from:T.Vector3,power:number,side:number,gear:boolean,move?:Strike,blast?:BlastReport){
    // A delayed event can arrive after the player has jumped or boarded.
    // Keep the target checks and peace mode independent of the player's pose.
    if((!this.fightingAllowed&&!blast)||this.mode==='peace')return false
    if(target.cabin){
      const ok=this.reactInCar(target,from,power,side,gear,move)
      if(ok)this.bystanders(target,true,this.onPlayerConflict?.(false,target,blast))
      return ok
    }
    if(!(target instanceof Pedestrian)||!this.targets.includes(target))return false
    // Equipment already checked the ray to the actual contact point. A
    // second test against the target's feet would reject upper galleries.
    const distance=target.pos.distanceToSquared(from)
    if(!Number.isFinite(distance)||!gear&&!(target.seatedWeight>0?
      canTouchSeated(this.city.space,from,target,2.1):inReach(this.city.space,from,target.pos,2.1)))return false
    if(target.company){
      if(!target.company.patrol||target.doorAction||!target.receive(from,power,side,move,false))return false
      this.onPlayerConflict?.(true,target,blast)
      return true
    }
    const kind=target.identity,chaos=this.mode==='chaos'
    const answer=distance<15.9**2&&(chaos||this.mode==='free'&&(kind==='guard'||kind==='dock'||
      kind==='student'&&target.style!==2&&target.style!==5||kind==='driver'))
    const former=target.opponent
    if(!target.receive(from,power,side,move,answer&&target.mobile))return false
    const pursuit=this.onPlayerConflict?.(kind==='guard',target,blast)
    if(target.seatedWeight>0)target.holdRecovery(3.2)
    target.memory.alarmed(true,from,3.7)
    if(former)former.disengage()
    // A guard can be hit just before the local patrol roster is refreshed.
    // Leave the hit reaction intact, but let the pursuit own the response.
    if(pursuit&&target.isPatrolMember){
      target.disengage()
      this.bystanders(target,true,true)
      return true
    }
    const equipped=kind==='guard'||gear||chaos&&(!!target.role||target.serial%3!==0)
    const response=answer&&!target.down?(equipped?this.styleFor(target):0):-1
    if(!target.mobile)target.disturbSeat(from,response)
    else if(!target.down){
      if(response>=0)target.confront(undefined,response,kind==='guard'?8.4:6.8)
      else target.afraid(from)
    }
    this.bystanders(target,true,pursuit)
    return true
  }
  strike(target:Combatant,from:T.Vector3,power:number,side:number,move?:Strike){
    return this.react(target,from,power,side,false,move)
  }
  relicHit(target:Combatant,from:T.Vector3,power:number,side=1,blast?:BlastReport){
    return this.react(target,from,power,side,true,undefined,blast)
  }
  private styleFor(p:Pedestrian){
    // Preserve an existing prop throughout a scene. A briefcase or serving
    // spoon already occupies one wrist, so those actors use a free hand.
    if(p.relic)return p.relic
    if(p.style===12||p.style===13||p.style===20)return 1
    return gearRotation[this.nextStyle++%gearRotation.length]
  }
  private startScene(at:T.Vector3){
    // Peer encounters are opt-in. Player-caused reactions are handled by
    // react() and bystanders() independently of this timer.
    this.sceneRest=1.26
    const near=this.crowd.filter(p=>p.availableForScene&&p.pos.distanceToSquared(at)<29**2)
    near.sort((a,b)=>a.pos.distanceToSquared(at)-b.pos.distanceToSquared(at))
    for(const a of near){
      for(const b of near){
        if(a===b||a.pos.distanceToSquared(b.pos)<1.62**2||
           !canSee(this.city.space,a.pos,b.pos,13.3))continue
        const duration=7.5
        a.confront(b,this.styleFor(a),duration,.31)
        b.confront(a,this.styleFor(b),duration,1.22)
        a.sceneRest=b.sceneRest=duration+2.22
        this.bystanders(a,false)
        this.sceneRest=3.12
        this.feedback('附近有人起了争执，路人正让开',a.pos)
        return
      }
    }
  }
  presentRelics(pool:Relics){
    this.relicPool=pool
    for(const p of this.crowd){
      if(!p.relic||!p.figure.mesh.visible)continue
      pool.npc(p.figure.mesh,p.figure.bones[18],p.relic,p.reaction.guard,p.pulse,p.reload,p.hasVisibleInsert)
    }
  }
  private release(p:Pedestrian,player:T.Vector3){
    const other=p.opponent
    const from=p.pos.clone(),to=(other?.pos??player).clone()
    if(!this.relicPool?.npcTip(p.figure.mesh,from)){
      from.x+=sin(p.yaw)*.61
      from.y+=1.16
      from.z+=cos(p.yaw)*.61
    }
    to.y+=p.company?.patrolCar?.76:1.1
    if(!other&&!p.company?.patrol)this.counterRest=1.55
    // The animation may schedule its own contact. Plain callbacks and
    // headless fixtures retain the immediate response.
    const arrive=p.peerReaction()
    if(this.onRelic(from,to,p.relic,!other&&!p.company?.patrolCar,arrive)!==true)arrive?.()
  }
  peace(){
    for(const p of this.people)p.clearScene(this.mode==='peace',p.figure.mesh.visible)
    this.counterRest=0
    this.sceneRest=this.mode==='chaos'?1.25:0
    this.following=false
  }
  private reactInCar(target:Combatant,from:T.Vector3,power:number,side:number,gear:boolean,move?:Strike){
    const driver=target as CabinTarget
    if(!driver.live||!driver.cabin.active||
      !this.cabinTargets.includes(driver)||!Number.isFinite(from.x+from.y+from.z+power)||power<=0||
      !gear&&!canTouchSeated(this.city.space,from,driver,2.1))return false
    return driver.receive(from,power,side,move)
  }
  // A requested stop transfers the car to the player. The former passenger
  // walks away to the nearest pavement and joins that route.
  depart(pos:T.Vector3,yaw:number,former?:CabinTarget,driverLook?:number){
    if((this.density<=0&&driverLook!==2)||(former&&former.hp<=0))return
    let trail=this.trails[0],goal=0,best=Infinity
    const start=vec(pos.x+sin(yaw)*1.98,pos.y,pos.z+cos(yaw)*1.98)
    for(const path of this.trails){
      for(let i=0;i<path.nodes.length;i++){
        const node=path.nodes[i],d=node.distanceToSquared(start)
        if(d<best&&abs(node.y-pos.y)<.49){goal=i;trail=path;best=d}
      }
    }
    if(!trail||best>20**2){
      trail={nodes:[start,vec(pos.x+sin(yaw)*5,pos.y,pos.z+cos(yaw)*5)],closed:false}
      goal=0
    }
    let retire:Pedestrian|undefined,n=0
    for(const p of this.people)if(p.leaving){
      n++
      if(!p.returnGoal&&!p.company&&!p.doorAction&&(!retire||p.elapsed>retire.elapsed))retire=p
    }
    const requested=driverLook??former?.frame?.userData.driverLook
    const look:ReferenceStyle=requested===1||requested===2||requested===3?requested:0
    const ped=n>=8&&retire?retire:this.create(trail,goal,1,0,true,undefined,look)
    if(ped.figure.look!==look){
      // Reuse the logical pedestrian slot without carrying the previous
      // driver's skeleton, hair attachments or hand props into the new ride.
      const old=ped.figure.mesh
      ped.props.finish(this.handProps)
      old.removeFromParent()
      old.skeleton.dispose()
      ped.figure=new Student(this.kit,0,1.05,true,true,look)
      ped.props=new Accessories()
    }
    ped.depart(pos,yaw,trail,goal)
    if(former&&this.mode!=='peace'){
      ped.hp=clamp(former.hp,1,100)
      ped.holdRecovery(3.2)
      ped.memory.alarmed(true,this.playerLast,4.2)
      ped.afraid(this.playerLast)
    }else if(!former&&this.mode!=='peace'){
      // The driver may immediately try to reclaim the car. Never interrupt
      // that sequence. Only remember the player until they meet again.
      ped.memory.remember(48)
      for(const other of this.crowd){
        if(other===ped||other.leaving||other.company||other.guest||other.racing||other.engaged||
            other.fleeing||other.awayFromSeat||!canSee(this.city.space,other.pos,pos,8.2))continue
        other.observe(pos,false,other.pos.distanceToSquared(pos)<2.86**2)
        other.memory.remember(19)
      }
    }
    return ped
  }
  private readonly viewEye=vec(1e5,0,0)
  private readonly poseView=compact?new PoseView():undefined
  get poseZoom(){return this.poseView?.zoom??1}
  get detailScale(){return this.city.studio.quality===2?(compact?1.3125:1.75):1}
  poseVisible(p:T.Vector3){
    // The driving view can also show a rear-view mirror.
    return !this.fightingAllowed||!this.poseView||this.poseView.includes(p)
  }
  private readonly nearbyUmbrellas:Pedestrian[]=[]
  private readonly covers=Array.from({length:maxUmbrellas},()=>new Vector4())
  private readonly shownCovers:Vector4[]=[]
  private shadeRain(cam:T.Vector3){
    const near=this.nearbyUmbrellas,points=this.shownCovers
    if(this.rain<=.01&&!points.length)return
    near.length=points.length=0
    if(this.rain>.01){
      for(const p of this.crowd)if(p.props.shading&&p.figure.mesh.visible)near.push(p)
      if(near.length>maxUmbrellas)near.sort((a,b)=>a.pos.distanceToSquared(cam)-b.pos.distanceToSquared(cam))
      for(let i=0;i<min(maxUmbrellas,near.length);i++){
        const p=near[i]
        points.push(p.props.cover(this.covers[i],p.figure.mesh.scale.x))
      }
    }
    setUmbrellas(this.city,points)
  }
  private viewQuality=-1
  private viewDensity=-1
  private viewDay?:Schedule
  private viewPhoto=false
  // Simulation advances before Lens.update. At a camera cut, the old eye
  // can be hundreds of metres away. Resolve the new view immediately,
  // without ticking navigation, traffic or interactions for a second time.
  resolveView(t:number,photo:boolean){
    const s=this.city.studio,cam=s.camera.position,range=pedestrianRange[s.quality]
    const day=this.day
    const moved=compact&&this.poseView?.capture(s.camera,s.quality)
    if(!photo&&!this.viewPhoto&&s.quality===this.viewQuality&&this.viewDensity===this.density&&this.viewDay===day&&
        this.viewEye.distanceToSquared(cam)<1){
      // Lens rotation and zoom need not change camera position or coincide
      // with a simulation tick. Refresh new arrivals before any draw pass.
      if(moved)for(const p of this.crowd)p.syncView(t,this.frame,cam)
      this.shadeRain(cam)
      return
    }
    this.viewEye.copy(cam);this.viewQuality=s.quality
    this.viewDensity=this.density;this.viewPhoto=photo;this.viewDay=day
    this.activityTime=t
    const zoom=photo?clamp(.46631/Math.tan(s.camera.fov*Math.PI/360),1,2.6):1
    for(const item of this.objects){item.present(cam,zoom);item.shadow(this.shade)}
    for(const cat of this.cats){cat.present(cam,this.density,zoom);cat.shadow(this.shade)}
    const limit=(range*zoom)**2
    for(const p of this.roster(day)){
      if(p.station?.preview){p.present(t,p.station.previewRange/zoom,this.frame,true);continue}
      const d2=(p.company?.portal??p.pos).distanceToSquared(cam),m=p.figure.mesh
      if(d2>limit||p.station&&d2>p.station.range2*zoom*zoom){
        if(m.visible){p.props.finish(this.handProps);m.visible=false;m.removeFromParent()}
      }else{
        const d=Math.sqrt(d2)/zoom
        p.present(t,d,this.frame,true)
        if(d<44*this.detailScale)p.shadow(this.shade)
      }
    }
    this.shadeRain(cam)
    this.shade.finish()
  }
  update(dt:number,t:number,person:Person,cars:DriverView[]){
    if(dt<=0)return
    this.activityTime=t
    this.frame++
    this.traffic.begin(cars,dt)
    const {studio}=this.city,cam=studio.camera.position
    const day=this.day,conflicts=this.mode==='free'||this.mode==='chaos'
    this.viewEye.copy(cam)
    const draw=pedestrianRange[studio.quality]**2
    this.positions.length=this.crowd.length=this.targets.length=0
    this.counterRest-=dt
    this.patrolTurns.begin(dt)
    this.feedbackRest=max(0,this.feedbackRest-dt)
    this.replyRest=max(0,this.replyRest-dt)
    this.socialRest-=dt
    if(this.mode==='chaos')this.sceneRest-=dt
    let contender:Pedestrian|undefined,closest=1.12**2
    for(const p of this.roster(day)){
      if(p.station?.preview){
        p.restingPose(dt,t,this.frame,p.station.previewRange)
        continue
      }
      const view=p.company?.portal??p.pos
      const limit=p.station?.range2??draw
      if(view.distanceToSquared(cam)>limit&&view.distanceToSquared(person.pos)>limit){
        this.sleep(p)
        continue
      }
      if(p.company?.fixed){
        const d=view.distanceTo(cam)
        p.restingPose(dt,t,this.frame,d)
        if(d<44*this.detailScale)p.shadow(this.shade)
        continue
      }
      this.crowd.push(p);this.positions.push(p.pos)
      const patrol=p.company?.patrol&&!p.doorAction&&this.mode!=='peace'
      if(this.mode!=='peace'&&(!p.company||patrol))this.targets.push(p)
      if(patrol){
        const unit=p.company!
        if(p.mobile&&(this.fightingAllowed||unit.patrolCar?.active))this.patrolTurns.consider(p,unit,person.pos)
      }else if(!p.company&&p.mobile&&this.counterRest<=0&&conflicts&&this.fightingAllowed&&!p.opponent&&p.canAnswer()){
        const d=p.pos.distanceToSquared(person.pos)
        if(d<closest&&inReach(this.city.space,p.pos,person.pos,1.12)){
          contender=p;closest=d
        }
      }
    }
    if(this.mode!=='peace'){
      for(const d of this.cabinTargets){
        if(d.live&&d.cabin.active)this.targets.push(d)
      }
    }
    const m=person.motion,p=person.pos,prev=this.playerLast
    const onFoot=(this.fightingAllowed||this.mode==='peace')&&(person as Person&{grounded?:boolean}).grounded!==false&&
      !m.transfer&&(m.state==='idle'||m.state==='move'||m.state==='crouch'||m.state==='wave')
    if(onFoot&&this.following&&p.distanceToSquared(prev)<.77**2){
      this.traffic.resolve(this.city.space,p,p.x-prev.x,p.z-prev.z,.25,person,this.alertPlayer,this.mode!=='peace')
    }
    this.following=onFoot;prev.copy(p)
    this.patrolTurns.start(p,this.city.space)
    if(contender&&this.fightingAllowed){
      contender.signal()
      this.counterRest=1.55
    }
    if(this.mode==='chaos'&&this.sceneRest<=0)this.startScene(p)
    if(this.socialRest<=0)this.socialize(p)
    for(const item of this.objects)item.update(dt,t,person,cars,this.objects,this.shade)
    for(const cat of this.cats)cat.update(dt,t,person.pos,cam,this.density,this.shade)
    // Loose items can push each other, so index only their final positions.
    // A walking neighbor is read in turn order, including its movement this
    // step. Padding covers a normal step without rebuilding any lists.
    this.obstacles.clear()
    this.neighbors.clear()
    if(!this.crowd.length){
      this.shade.finish()
      return
    }
    this.pavement.begin(this.traffic,cars,recoveryFor(this.city).footObstacles,onFoot?p:undefined)
    for(const item of this.objects)this.obstacles.add(item,item.pos.x,item.pos.z,1)
    for(const q of this.crowd)this.pavement.add(q,neighborRange+stepMargin)
    let nearby:StreetCells<T.Vector3>|undefined=this.neighbors
    for(const ped of this.crowd){
      const {x,z}=ped.pos,d=ped.pos.distanceTo(cam)
      const patrol=ped.company?.patrol&&!ped.doorAction&&this.mode!=='peace'
      const car=patrol?ped.company?.patrolCar:undefined
      const damage=ped.cycle(dt,person.pos,this.city.space,
        patrol?this.fightingAllowed||!!car?.active:conflicts&&(!!ped.opponent||this.fightingAllowed),
        !patrol&&this.counterRest<=0,car)
      if(damage>0)this.onCounter(ped.pos,damage)
      if(ped.released)this.release(ped,person.pos)
      ped.tick(dt,t,person,nearby,this.obstacles,d,this.frame,this.traffic,this.alertCrowd)
      // A large contact correction may leave the padded cells. Retain the
      // original exact scan for the remainder of this simulation step.
      if(abs(ped.pos.x-x)>stepMargin||abs(ped.pos.z-z)>stepMargin)nearby=undefined
      if(d<44*this.detailScale)ped.shadow(this.shade)
    }
    this.shade.finish()
  }
}
