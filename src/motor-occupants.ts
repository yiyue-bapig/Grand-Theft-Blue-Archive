import type {Vector3} from 'three'
import type {CabinTarget,GameCue,Strike} from './contracts'
import type {DriverPose} from './automobile-door'
import type {Car} from './motors-chassis'
import type {Space} from './space'
import {abs,clamp,hypot,max,min,PI,sin,smooth,vec} from './math'
import {driverLanding} from './motor-transfer'

export type DriverState={hp:number;recover:number}
const restTime=3.12

// One instance belongs to one driver, not the reusable vehicle slot. Keep
// the target and its vectors stable through braking, opening and stepping out.
export class CabinDriver implements CabinTarget {
  readonly pos=vec()
  readonly style=0
  yaw=0
  hp=100
  down=false
  angry=false
  responding=false
  seatedWeight=1
  private retired=false
  private recover=0
  private grace=0
  private wait=0
  private retreat=false
  private opener=0
  private inspection=0
  private side=1
  private readonly end=vec()
  private readonly localEnd=vec()
  constructor(private car:Car,private interrupt:(driver:CabinDriver,car:Car)=>void){}
  get isPatrolMember(){return this.car.kind==='patrol'}
  get cabin(){return this.car.body}
  get frame(){return this.car.rig.root}
  get live(){
    const car=this.car
    return !this.retired&&car.body.active&&!car.wear.wrecked&&!!(car.traffic||car.police)&&!this.frame.userData.player
  }
  get pose(){
    const p=this.frame.userData.driverPose as DriverPose|undefined
    return p?.visible&&this.live?p:undefined
  }
  sync(){
    const root=this.frame,d=root.userData,p=this.pose
    const t=d.driverExit||0,side=d.driverSide<0?-1:1
    const progress=side<0?clamp((t-.23)/.77,0,1):t
    this.seatedWeight=1-smooth(.426,.936,progress)
    this.yaw=this.car.yaw+side*PI*(.5*smooth(.059,.493,progress)-.04*smooth(.64,1,progress))
    if(p)this.pos.copy(p.seat)
    else{
      // The coarse vehicle model can be in use before the wardrobe loads.
      this.pos.copy(this.car.rig.seat)
      if(side<0)this.pos.x*=1-2*smooth(0,.34,t)
      this.pos.y=0
      if(d.driverEnd)this.pos.lerp(d.driverEnd,smooth(.194,.858,progress))
      this.pos.applyQuaternion(root.quaternion).add(root.position)
    }
  }
  state():DriverState{return {hp:this.hp,recover:this.recover}}
  restore(saved:DriverState){
    this.responding=true
    this.hp=saved.hp
    this.down=!this.hp
    this.recover=this.down?clamp(saved.recover,.1,restTime):0
    this.angry=!this.down
    this.wait=.18
    this.car.brake=true
    const d=this.frame.userData
    this.opener=d.driverReach=0
    d.driverDown=+this.down;d.driverAnger=+this.angry
  }
  receive(from:Vector3,power:number,side:number,move?:Strike){
    if(!this.live||this.down||this.grace>0||!Number.isFinite(power)||power<=0)return false
    if(!this.responding){
      this.inspection=0
      this.responding=true
      this.interrupt(this,this.car)
    }
    this.hp=max(0,this.hp-power)
    this.down=!this.hp
    this.angry=!this.down
    if(this.down)this.recover=restTime
    const b=this.cabin,d=this.frame.userData
    const lateral=(this.pos.x-from.x)*b.c-(this.pos.z-from.z)*b.s
    d.driverHit=1
    d.driverSway=abs(lateral)>.12?Math.sign(lateral):side<0?-1:1
    d.driverAnger=+this.angry
    this.car.backing=0
    this.car.brake=true
    // Further contacts affect this same person without restarting an
    // open door or resetting the progress of a completed step.
    if(!d.driverDoorOpen)this.wait=move==='push'||move==='rush'?.32:.22
    return true
  }
  // A pre-existing takeover may already have opened the door. Take
  // ownership of that animation before cancelling the player's approach.
  resume(side:number,end:Vector3,open:number,progress:number){
    const d=this.frame.userData
    this.side=d.driverSide=side
    this.end.copy(end)
    d.driverEnd=this.localEnd.copy(end).sub(this.car.pos).applyQuaternion(this.frame.quaternion.clone().invert())
    d.driverDoorOpen=open
    d.driverExit=progress
    // A takeover may yield a door already halfway through its arc. Advance
    // only the remaining angle and do not play a second opening sound.
    this.opener=open>0?.115:0
    d.driverReach=open>0?1-smooth(.13,.4,progress):0
  }
  retire(close=true){
    this.retired=true
    this.seatedWeight=0
    const d=this.frame.userData
    this.opener=d.driverReach=d.driverHit=d.driverAnger=d.driverDown=d.driverSway=0
    if(!this.responding&&!this.inspection)return
    d.driverExit=0
    if(close)d.driverDoorOpen=0
    delete d.driverEnd
  }
  private safeExit(space:Space,cars:Car[],player:Vector3|undefined,people:Vector3[],side:number){
    const p=driverLanding(space,cars,this.car,side)
    if(!p)return
    // Keep the swinging door and the first step clear of the walking
    // player and other pedestrians, which are not static Space bodies.
    const b=this.cabin
    const blocked=(a:Vector3)=>{
      if(abs(a.y-p.y)>1.48)return false
      const x=a.x-b.x,z=a.z-b.z,u=side*(x*b.c-z*b.s)-b.hw,v=x*b.s+z*b.c
      return u>-.19&&u<1.29&&v>-.96&&v<.96
    }
    if(!(player&&blocked(player))&&!people.some(blocked))return p
  }
  // A stop uses the ordinary cabin passenger for the entire short step
  // onto the pavement and back. Keep the pose short of the final hand-off.
  curb(clock:number,dt:number,space:Space,cars:Car[],player:Vector3|undefined,people:Vector3[],cue:GameCue){
    const stop=this.car.traffic?.stop,d=this.frame.userData
    if(!this.inspection){
      if(!stop?.depart||stop.checked||this.car.wear.doorGone(-1))return
      stop.checked=true
      const at=this.safeExit(space,cars,player,people,-1)
      if(!at)return
      this.resume(-1,at,0,0)
      cue('doorLatch',this.car.pos,.72)
    }else if(stop&&clock+1.86<stop.depart&&Math.floor(clock*4)!==Math.floor((clock-dt)*4)&&
      !this.safeExit(space,cars,player,people,-1)){
      stop.depart=clock+1.85
    }
    const inside=!stop?.depart||clock+1.86>stop.depart
    this.inspection=clamp(this.inspection+dt*(!stop||this.car.skidding?-4:inside?-1:1),0,1.6)
    const p=this.inspection
    d.driverDoorOpen=smooth(0,.42,p)
    d.driverExit=.994*smooth(.28,1.58,p)
    d.driverReach=smooth(0,.17,p)*(1-smooth(.35,.87,p))
    if(!p){delete d.driverEnd;this.opener=0}
  }
  step(dt:number,space:Space,cars:Car[],player:Vector3|undefined,people:Vector3[],cue:GameCue){
    const car=this.car,d=this.frame.userData
    d.driverHit=max(0,(d.driverHit||0)-dt/.46)
    this.grace=max(0,this.grace-dt)
    this.wait=max(0,this.wait-dt)
    if(this.down){
      this.recover=max(0,this.recover-dt)
      d.driverDown=smooth(0,.32,restTime-this.recover)*smooth(0,.55,this.recover)
      if(!this.recover){
        this.down=false
        this.hp=50
        this.grace=.74
        this.wait=.15
      }
    }
    if(!car.grounded||abs(car.speed)>.04||hypot(car.vel.x,car.vel.z)>.04){
      car.drive(dt,0,0,false,true)
      if(!car.grounded||hypot(car.vel.x,car.vel.z)>.04)return
    }
    car.halt()
    car.brake=true
    if(d.driverEnd){
      // An approaching vehicle or pedestrian may take the reserved spot
      // mid-step. Retrace the path before trying the other door.
      if(this.down||!this.safeExit(space,cars,player,people,this.side))this.retreat=true
      if(this.retreat){
        d.driverExit=max(0,d.driverExit-dt/(this.side<0?1.05:.82))
        if(!d.driverExit)d.driverDoorOpen=max(0,d.driverDoorOpen-dt*4)
        d.driverReach=this.down?0:(1-smooth(.13,.4,d.driverExit))*smooth(0,.23,d.driverDoorOpen)
        if(!d.driverDoorOpen&&!d.driverExit){
          delete d.driverEnd
          this.retreat=false
          this.opener=d.driverReach=0
          this.wait=.19
        }
        return
      }
    }else{
      if(this.down||this.wait>0)return
      for(const side of [1,-1]){
        const at=this.safeExit(space,cars,player,people,side)
        if(!at)continue
        this.resume(side,at,0,0)
        break
      }
      if(!d.driverEnd){this.wait=.21;return}
    }
    // Release the wheel, turn and find the handle before moving the door.
    // A missing panel has no handle or hinge to animate.
    const free=d.doorless||car.wear.doorGone(this.side)
    if(!free&&this.opener<.115){
      this.opener+=dt
      d.driverReach=smooth(0,.115,this.opener)
      if(this.opener<.115)return
      cue('doorLatch',car.pos,1)
    }
    if(!free)d.driverDoorOpen=min(1,d.driverDoorOpen+dt*(3.17+1.17*sin(PI*d.driverDoorOpen)))
    if(free||d.driverDoorOpen>.78)d.driverExit=min(1,d.driverExit+dt/(this.side<0?1.17:.91))
    d.driverReach=free?0:1-smooth(.13,.4,d.driverExit)
    if(d.driverExit===1)return this.end
  }
  get exitYaw(){return this.car.yaw+this.side*PI*.46}
}
