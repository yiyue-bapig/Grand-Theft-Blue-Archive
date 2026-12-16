import {Euler,Quaternion,type Vector3} from 'three'
import type {GameCue,Person} from './contracts'
import type {Car} from './motors-chassis'
import type {Space} from './space'
import type {Pedestrian} from './streetlife'
import {returnSpace} from './motor-transfer'
import {PI,angle,hypot,min,mix,sin,smooth,vec} from './math'

type Staging=NonNullable<ReturnType<typeof returnSpace>>
const palm=new Quaternion(),rot=new Euler(),target=vec()

// One clock drives the door, both actors and the hand contacts. The player
// can move again as soon as their shoes are planted outside the car.
export class Reclaim {
  readonly mode='exit' as const
  boarding=false
  private elapsed=0
  private climb=0
  private footPhase=0
  private pace=0
  private grip=0
  private hold=0
  private tug=0
  private door=0
  private free=false
  private readonly handle=vec()
  private readonly shoulder=vec()
  private readonly wrist=vec()
  private readonly from=vec()
  private readonly entry=vec()
  private readonly before=vec()
  private readonly seat=vec()
  private readonly startYaw:number
  private readonly facing:number
  private readonly extra:number
  private readonly duration:number
  get progress(){return this.elapsed/this.duration}
  get status(){if(this.custody)return this.elapsed<.8?'巡查员正在开门':'巡查员正在拉你下车'
    return this.elapsed<.76?'原司机正在开门':'原司机正在抢回车辆'}
  static start(space:Space,cars:Car[],car:Car,owner:Pedestrian,side:number,cue:GameCue,player?:Person,custody=false){
    const at=returnSpace(space,cars,car,side,owner.pos,!!player)
    if(!at||!custody&&!car.rig.root.userData.boardDriver)return
    return new Reclaim(car,owner,at,cue,player,custody)
  }
  private constructor(readonly car:Car,readonly owner:Pedestrian,readonly at:Staging,
    private cue:GameCue,private player?:Person,readonly custody=false){
    const d=car.rig.root.userData
    this.from.copy(owner.pos)
    this.startYaw=owner.yaw
    this.facing=car.yaw-at.side*1.32
    this.extra=at.side<0?.38:0
    this.duration=player?2.04+this.extra:.995
    this.free=!!d.doorless||!d.doorHandle||car.wear.doorGone(at.side)
    d.driverSide=d.doorSide=car.side=at.side
    d.doorOpen=d.driverDoorOpen=d.driverExit=d.driverReach=0
    car.halt();car.brake=true
    owner.doorAction=this
  }
  cancel(){
    this.car.rig.root.userData.doorOpen=0
    this.owner.doorAction=undefined
    this.car.brake=false
  }
  finish(){
    if(this.custody){this.cancel();return}
    this.boarding=true
    this.entry.copy(this.owner.pos)
    this.car.rig.root.userData.boardPoint(this.entry)
  }
  update(dt:number,time:number):'running'|'finished'|'blocked'{
    const {car,owner,at}=this,root=car.rig.root,d=root.userData
    if(!(this.custody?owner.company?.patrol:owner.returnGoal)||owner.down||owner.engaged||car.wear.disabled||!car.body.active)return 'blocked'
    const last=this.elapsed,t=this.elapsed=min(this.duration,last+dt),side=at.side
    this.free=this.free||car.wear.doorGone(side)
    const closeAt=1.98+this.extra
    const open=smooth(.31,.795,t)*(this.custody?1-smooth(1.67+this.extra,closeAt,t):1)
    if(this.custody&&!this.free&&last<closeAt&&t>=closeAt)this.cue('doorLatch',car.pos,.74)
    this.door=d.doorOpen=this.free?0:open
    if(!this.free&&last<.31&&t>=.31)this.cue('doorLatch',car.pos,.86)
    this.grip=this.free?0:smooth(.065,.302,t)*(1-smooth(.54,.727,t))
    if(this.grip)d.doorHandle(side,open,this.handle,false).applyQuaternion(root.quaternion).add(root.position)
    const u=t-this.extra
    this.hold=this.player?smooth(.81,1.10,u)*(1-smooth(1.39,1.59,u)):0
    const draw=smooth(1.082,1.605,u)
    this.tug=this.hold*smooth(1.064,1.372,u)
    this.before.copy(owner.pos)
    owner.pos.lerpVectors(this.from,at.latch,smooth(0,.305,t)).lerp(at.arc,smooth(.298,.728,t))
    if(this.grip){
      const follow=smooth(.08,.294,t)*(1-smooth(.544,.735,t))
      const out=side*(.317-.144*open),z=-.175-.14*open
      owner.pos.x=mix(owner.pos.x,this.handle.x+out*car.body.c+z*car.body.s,follow)
      owner.pos.z=mix(owner.pos.z,this.handle.z+z*car.body.c-out*car.body.s,follow)
    }
    if(this.player){
      owner.pos.lerp(at.brace,smooth(.676,1.063,t)).lerp(at.back,draw).lerp(at.step,smooth(1.6,2.04,u))
    }else owner.pos.lerp(at.step,smooth(.68,.995,t))
    owner.vel.subVectors(owner.pos,this.before).multiplyScalar(1/dt)
    this.pace=min(2.95,hypot(owner.vel.x,owner.vel.z))
    this.footPhase=(this.footPhase+this.pace*dt/1.18)%1
    const look=this.facing+side*(.27*this.hold+(.053+.49*open)*this.grip)
    owner.yaw=this.startYaw+angle(look-this.startYaw)*smooth(0,.295,t)
    if(this.player){
      if(last<1.09&&t>=1.09)this.cue('takeCar',car.pos,.85)
      const actor=this.player,slide=smooth(1.068,1.613,u),stagger=smooth(1.537,2.023,u)
      const rise=smooth(1.15,1.635,u),lift=sin(PI*slide)
      const twist=smooth(.938,1.47,u),pull=smooth(.792,1.102,u)*(1-smooth(1.46,1.865,u))
      const stumble=sin(PI*stagger)
      this.seat.copy(car.rig.seat)
      if(this.extra)this.seat.x*=1-2*smooth(.811,1.103+this.extra,t)
      this.seat.applyQuaternion(root.quaternion).add(root.position)
      this.before.copy(actor.pos)
      actor.pos.lerpVectors(this.seat,at.threshold,slide).lerp(at.anchor,stagger)
      actor.pos.y+=.093*lift+.047*sin(2*PI*stagger)**2
      actor.vel.subVectors(actor.pos,this.before).multiplyScalar(1/dt)
      actor.yaw=car.yaw+side*(1.32*twist+.27*stumble)
      const pace=stagger?min(4.4,hypot(actor.vel.x,actor.vel.z)):0
      actor.motion={state:rise<.51?'drive':pace>.05?'move':'idle',time,dt,yaw:actor.yaw,vy:actor.vel.y,
        speed:pace,stride:pace,model:car.kind,steering:car.steer*(1-twist),
        tilt:car.roll*(1-rise),slope:car.pitch*(1-rise),look:side*.69*(smooth(.28,.8,t)-twist),
        lookPitch:.23*stumble,transfer:{kind:car.kind,mode:'exit',phase:t/this.duration,side,
          seat:1-rise,reach:0,step:lift,pull:0,yanked:pull,stumble,heldWrist:this.wrist}}
      // Both rigs solve toward the same wrist in world space. The second
      // hand braces the sleeve as the passenger rotates through the door.
      const p=actor.pos,b=car.body,r=side*mix(.448,.358,twist),along=-.021-.132*twist
      this.wrist.set(p.x+r*b.c+along*b.s,p.y+1.019-.279*(1-rise)-.061*lift,p.z-r*b.s+along*b.c)
      this.shoulder.copy(this.wrist)
      this.shoulder.x-=side*.059*b.c+.094*b.s
      this.shoulder.z+=side*.059*b.s-.094*b.c
      this.shoulder.y+=.057
    }
    return t>=this.duration?'finished':'running'
  }
  board(dt:number){
    const d=this.car.rig.root.userData,was=this.climb
    this.climb=min(1,was+dt/(1.24+this.extra))
    this.door=d.doorOpen=this.free?0:1-smooth(.696,.969,this.climb)
    if(!this.free&&was<.95&&this.climb>=.95)this.cue('doorLatch',this.car.pos,.74)
    return this.climb>=1
  }
  pose(time:number){
    const {owner,at,car}=this,figure=owner.figure,m=figure.mesh,side=at.side
    m.visible=true
    if(this.boarding){
      const t=this.climb,handle=this.free?0:smooth(.594,.732,t)*(1-smooth(.89,1,t))
      // Reuse the cabin footwell, steering wheel and moving door handle
      // constraints on this exact street skeleton until the latch closes.
      car.rig.root.userData.boardDriver(figure,time,side,this.entry,1-smooth(0,.878,t),handle)
      owner.pos.copy(m.position)
      owner.vel.setScalar(0)
      return
    }
    m.position.copy(owner.pos);m.position.y+=.018
    m.rotation.set(0,owner.yaw,0,'YXZ')
    const bend=this.hold-this.tug
    figure.pose(time,this.footPhase,this.pace,.09*side,.12+.14*bend,0,0,.26*this.hold)
    const b=figure.bones
    const fold=.32*bend+.209*this.grip+.108*this.tug
    b[0].rotation.x+=fold
    b[0].position.y-=.074*bend+.118*this.grip+.041*this.tug
    b[1].rotation.x+=.32*bend+.29*this.grip-.07*this.tug
    b[1].rotation.y+=side*(.267*this.grip-.16*this.hold)
    b[2].rotation.x-=.24*bend+.11*this.grip
    for(const leg of [7,13]){
      const brace=.402*bend+.528*this.grip+.273*this.tug
      b[leg].rotation.x-=brace+fold
      b[leg+1].rotation.x+=brace*1.62
    }
    const reach=(arm:number,to:Vector3,gain:number)=>{
      if(gain<.001)return
      target.copy(to).sub(m.position).applyAxisAngle(m.up,-owner.yaw).divide(m.scale)
      palm.setFromEuler(rot.set(-1.53,arm*.65,-arm*.22,'YXZ'))
      figure.reach(arm,target,palm,gain,.74)
    }
    reach(side,this.handle,this.grip)
    reach(side,this.wrist,this.hold)
    reach(-side,this.shoulder,this.hold)
  }
}
