import type { Vector3 } from 'three'
import type { City, Interaction } from './city'
import type { FrameInput, GameCue, Person } from './contracts'
import type { Motion, PoseState } from './kisaki'
import { abs, angle, atan2, clamp, cos, damp, hypot, max, min, mix, PI, sat, sin, smooth, vec, type XZ } from './math'
import { Footwork, makeSole, narrow, type Sole } from './locomotion'
import { FloorMotion,gestureTime,type Gesture,type Spill,type Trick } from './kisaki-motion'
import { WATER } from './render'
import { strokeRate } from './water-pose'
import type { Body, FloorSweep, Hit, Substance } from './space'
import type {Tumble} from './kisaki-fall'
import {through,turnDoor,type DoorEnd} from './venue-door'
import {animateEntry,pressEntry,reopenSill,type DoorGuests} from './campus-door'
import {towerDoor,towerLift,updateTowerLift,restoreTowerLift} from './tower-lift'

const emptyParty:DoorGuests=[]

// Model space starts at the sole. The hat is part of the capsule, the halo is free.
// The rig's seated hip joint is .318 m up. The actual thigh contact patch
// and the sole-to-seat clearance come from measuring the skinned vertices.
const radius=.245, height=1.575, crouched=1.31, step=.29, seatOffset=.223
const floatY=WATER-1.02, shallows=WATER-.92, gravity=20, jumpSpeed=6.45
const forward=(a:number)=>vec(sin(a),0,cos(a))
type Action='sit'|'stand'|'swing'|'lift'|'ladder'|'slide'|'hang'|'climb'|'vault'
type Move={
  kind:Action; from:Vector3; to:Vector3; yaw:number; elapsed:number; duration:number
  item?:Interaction; reverse?:boolean; edge?:Vector3; top?:number; body?:Body
  speed?:number; continued?:boolean; startYaw:number; seated?:number; tilt?:number
  approach?:Vector3; walkTime?:number
  quick?:boolean; corner?:{time:number;side:number;turn:number;center:Vector3;target:Vector3}
  turning?:number
}
type Target={item:Interaction;reverse:boolean}

export class Walker implements Person {
  pos=vec()
  vel=vec()
  yaw=PI
  motion:Motion={state:'idle',speed:0,vy:0,yaw:PI,time:0,dt:1/60}
  prompt=''
  promptKey=''
  grounded=false
  swimming=false
  faceCamera=false
  firstPerson=false
  lookPitch=0
  diveDepth=0
  diveSpeed=0
  freestyle=false
  boost={speed:1,jump:1,gravity:1,size:1}
  stature=1
  wet=0
  onTrick?:(name:Trick,value:number)=>void
  onSpill?:(kind:Spill,x:number,z:number,speed:number)=>boolean
  private tumble?:Tumble
  get fallen(){return !!this.tumble}
  get canFall(){return !this.action&&!this.tumble&&!this.floorMove&&!this.swimming&&this.cooldown<=0&&
    (!this.grounded||!this.lowRoof())}
  doorGuests?:()=>DoorGuests|undefined
  surface:Substance|'water'='paving'
  get canBoard(){return !this.action&&!this.tumble&&!this.floorMove&&(this.grounded||this.swimming)}

  private action?:Move
  private floorMove?:FloorMotion
  private cooldown=0
  private rolling=0
  private keyDown=false
  private keyTap=false
  private gesture?:Gesture
  private rest=0
  private steady=0
  private wallRun=0
  private wallDir=0
  private balancing=0
  private beam?:Body
  private ground?:Body
  private lastSafe:Vector3[]=[]
  private jumpBuffer=0
  private grace=0
  private seeking=0
  private landing=0
  private impactAge=0
  private airborneAge=0
  private wave=0
  private stroke=0
  private readonly splashPoint=vec()
  private stable=0
  private yawRate=0
  private pivotDelay=0
  private gaze=0
  private gazePitch=0
  private reach?:Interaction
  private reachAge=0
  private obstruction=0
  private brace=0
  private leftHand=vec()
  private rightHand=vec()
  private duck=false
  private feet=new Footwork()
  private rungs:[Sole,Sole]=[makeSole(),makeSole()]
  private direction=vec()
  private previous=vec()
  private airStep:FloorSweep={start:vec(),support:null,step,takeoff:-Infinity}
  private separation:XZ=[0,0]
  private get space(){return this.city.space}
  constructor(private city:City,private cue:GameCue){
    this.teleport(0,0,5,PI)
  }

  // The venue has mapped pos and attached the destination collision grid.
  // Keep timers, foot phase, relative gaze, buffered input and vertical speed.
  crossDoor(from:DoorEnd,to:DoorEnd){
    const turn=angle(to.yaw-from.yaw+PI),p=this.pos,m=this.motion
    this.tumble=m.ragdoll=undefined
    this.yaw+=turn;m.yaw+=turn
    turnDoor(this.vel,from,to)
    turnDoor(this.direction,from,to)
    through(this.previous,from,to)
    this.feet.crossDoor(from,to,turn)
    if(this.floorMove){
      const a=this.floorMove,c=cos(turn),s=sin(turn),x=a.vx,z=a.vz
      a.vx=c*x+s*z;a.vz=c*z-s*x
    }
    if(this.gesture?.target)through(this.gesture.target,from,to)
    if(m.grips?.left)through(m.grips.left,from,to)
    if(m.grips?.right)through(m.grips.right,from,to)
    // The previous room's furniture and ledges must not pull the player
    // back on the next tick. Portable props rebind in their own after().
    this.action=this.reach=this.beam=undefined
    this.steady=this.balancing=this.wallRun=this.wallDir=0
    this.prompt=this.promptKey=''
    this.airStep.support=null
    through(this.airStep.start,from,to)
    if(Number.isFinite(this.airStep.takeoff))this.airStep.takeoff+=to.floor[1]-from.floor[1]
    const hit=this.space.ground(p.x,p.z,p.y+step)
    if(this.grounded&&hit.body&&abs(hit.height-p.y)<.33){
      this.touch(hit)
      p.y=hit.height
      this.remember()
    }else{
      this.release()
      this.surface=hit.body?.surface??'paving'
    }
    return turn
  }

  restoreDoors(x:number,y:number,z:number){
    restoreTowerLift(this.city,x,y,z)
    for(const a of this.city.actions)if(a.kind==='door'&&!towerDoor(a)&&reopenSill(a,x,y,z))return true
    return false
  }
  teleport(x:number,y:number,z:number,yaw:number){
    this.tumble=undefined
    const old=this.action
    if(old?.kind==='lift'&&old.item){
      const stop=towerLift(old.item)
      if(stop)stop.cancel()
      else old.item.object?.position.copy(old.elapsed<old.duration*.5?old.item.pos:old.item.to)
    }
    restoreTowerLift(this.city,x,y,z)
    this.action=undefined
    this.gesture=this.floorMove=this.beam=undefined
    this.rolling=this.cooldown=this.steady=this.wallRun=this.rest=this.wallDir=this.balancing=0
    this.keyDown=this.keyTap=false
    this.pos.set(x,y,z)
    this.vel.set(0,0,0)
    this.yaw=yaw
    this.prompt=this.promptKey=''
    this.landing=this.jumpBuffer=this.grace=this.seeking=this.stroke=this.wave=this.stable=0
    this.impactAge=this.airborneAge=this.yawRate=this.pivotDelay=this.gaze=this.gazePitch=0
    this.reach=undefined
    this.obstruction=this.brace=0
    this.feet.reset()
    const hit=this.space.ground(x,z,y+step)
    this.touch(hit)
    if(this.grounded&&y-hit.height>.36)this.release()
    else if(this.grounded){this.pos.y=hit.height;this.remember()}
    if(!this.grounded&&y<=WATER+.05&&hit.height<shallows){
      this.swimming=true
      this.pos.y=floatY
      this.surface='water'
    }
    this.duck=this.grounded&&this.lowRoof()
    this.motion={state:this.swimming?'swim':!this.grounded?'fall':this.duck?'crouch':'idle',
      time:this.motion.time,dt:this.motion.dt,vy:0,yaw,speed:0,
      firstPerson:this.firstPerson,viewPitch:this.lookPitch,viewYaw:0}
    if(this.grounded)this.feet.update(this.space,this.pos,this.pos,this.motion)
  }

  recover(){
    const p=this.pos
    let spot:Vector3|undefined
    for(let i=this.lastSafe.length-1;i>=0;i--){
      const a=this.lastSafe[i]
      if(this.space.obstacle(a.x,a.y+.01,a.z,radius+.06,height))continue
      if(abs(this.space.ground(a.x,a.z,a.y+.1,undefined,false).height-a.y)>.12)continue
      spot=a
      if(p.distanceToSquared(a)>.9)break
    }
    const {x,y,z}=spot??vec(0,0,5)
    this.teleport(x,y,z,Number.isFinite(this.yaw)?this.yaw:PI)
  }

  private remember(){
    const p=this.pos,b=this.ground
    if(!b||p.y<WATER+.12||b.feature==='vehicle'||b.feature==='rail'||b.feature==='gate')return
    const prev=this.lastSafe[this.lastSafe.length-1]
    if(prev&&p.distanceToSquared(prev)<1.75)return
    if(this.space.obstacle(p.x,p.y+.015,p.z,radius+.12,height))return
    for(const s of [-.34,.34]){
      if(this.space.ground(p.x+s,p.z,p.y+step,undefined,false).height<p.y-.35||
        this.space.ground(p.x,p.z+s,p.y+step,undefined,false).height<p.y-.35)return
    }
    this.lastSafe.push(p.clone())
    if(this.lastSafe.length>12)this.lastSafe.shift()
  }

  private release(){
    this.diveDepth=this.diveSpeed=0
    this.grounded=this.swimming=false
    this.ground=undefined
  }
  private touch(hit:Hit){
    this.diveDepth=this.diveSpeed=0
    this.airStep.takeoff=-Infinity
    this.ground=hit.body??undefined
    this.grounded=!!hit.body&&hit.height>=shallows
    this.swimming=false
    this.surface=hit.height<WATER-.025?'water':hit.body?.surface??'paving'
  }
  private lowRoof(){
    const p=this.pos
    return this.space.ceiling(p.x,p.z,p.y+crouched,radius,this.ground)<p.y+height
  }
  private hint(key:string,text:string){this.promptKey=key;this.prompt=text}

  greet(kind?:Gesture['kind'],target?:Vector3){
    if(!this.canBoard||!this.grounded||this.swimming)return false
    this.wave=kind?0:1.36
    this.gesture=kind?{kind,time:0,target:target?.clone()}:undefined
    this.rest=0
    return true
  }

  kickOff(speed:number,vy:number){
    if(!this.grounded||!this.canBoard||this.lowRoof()||!Number.isFinite(speed+vy)||vy<=0)return false
    this.jump(min(20,vy))
    this.seeking=0
    if(speed>=0){
      this.vel.x=min(17,speed)*sin(this.yaw)
      this.vel.z=min(17,speed)*cos(this.yaw)
    }
    return true
  }

  stumble(kind:Spill,x:number,z:number,speed:number){
    if(!this.canBoard||!this.grounded||this.swimming||this.cooldown>0&&kind!=='cycle'||
      !Number.isFinite(x+z+speed)||speed<1)return false
    if(this.onSpill?.(kind,x,z,speed)){
      this.onTrick?.(kind,speed)
      return true
    }
    const length=hypot(x,z)
    const dx=length>.001?x/length:sin(this.yaw),dz=length>.001?z/length:cos(this.yaw)
    const slide=kind==='height'?min(2.44,length):min(5.1,speed*(kind==='bump'?.37:.61))
    const fore=dx*sin(this.yaw)+dz*cos(this.yaw)
    const side=dx*cos(this.yaw)-dz*sin(this.yaw)
    this.beginFloor(new FloorMotion(kind,1,dx*slide,dz*slide,speed,
      abs(side)>.12?Math.sign(side):sin(this.motion.time*3.4)>0?1:-1,fore>=0?1:-1))
    this.onTrick?.(kind,speed)
    this.cue('clothRustle',this.pos,.83)
    return true
  }

  private beginFloor(move:FloorMotion){
    this.floorMove=move
    this.gesture=this.reach=undefined
    this.jumpBuffer=this.seeking=this.wave=this.yawRate=this.landing=this.rolling=this.grace=0
    this.duck=false
    this.vel.set(move.vx,0,move.vz)
  }

  fall(body:Tumble){
    if(!this.canFall)return false
    this.release()
    this.gesture=this.reach=this.beam=undefined
    this.jumpBuffer=this.seeking=this.wave=this.rolling=this.grace=this.landing=this.yawRate=0
    this.steady=this.balancing=this.wallRun=this.wallDir=this.rest=this.stable=0
    this.duck=this.keyTap=this.keyDown=false
    this.prompt=this.promptKey=''
    this.feet.reset()
    this.tumble=this.motion.ragdoll=body
    this.cue('clothRustle',this.pos,.7)
    return true
  }
  stopFall(){
    if(!this.tumble)return
    this.tumble=this.motion.ragdoll=undefined
    this.cooldown=.86
    this.vel.setScalar(0)
    const p=this.pos,floor=this.space.ground(p.x,p.z,p.y+.26)
    if(floor.body&&p.y-floor.height<.34){
      this.touch(floor)
      p.y=floor.height
    }else this.release()
  }
  private tumbleStep(dt:number){
    const a=this.tumble!,prior=a.hits
    const state=a.advance(dt)
    if(state==='recover'){this.recover();return}
    this.pos.copy(a.root)
    this.yaw=a.yaw
    this.vel.copy(a.velocity)
    if(state==='water'){
      this.stopFall()
      this.enterWater(this.motion.time,3.76)
      this.motion.state='swim'
    }else if(state==='stand')this.stopFall()
    else{
      if(a.hits>prior&&a.impact>.41)this.cue('land',this.pos,.23+.4*a.impact)
      this.motion.ragdoll=a
      this.motion.state='idle'
      this.motion.stride=0
    }
    this.motion.yaw=this.yaw
    this.motion.vy=this.vel.y
    if(a.getUp>.61){
      const support=this.space.ground(this.pos.x,this.pos.z,this.pos.y+.26).body
      this.feet.update(this.space,this.pos,this.pos,this.motion,0,support??undefined)
    }
  }

  // Leave doors and pendulums moving when the player walks away or takes a vehicle.
  animateWorld(dt:number,t:number){
    const guests=this.doorGuests?.()??emptyParty
    for(const a of this.city.actions){
      if(a.kind==='door'){
        if(!towerDoor(a))animateEntry(a,dt,t,this.pos,guests)
      }else if(a.kind==='swing'){
        const active=this.action?.item===a&&this.action.kind==='swing'
        const power=damp(a.value??0,active?1:0,active?1.35:1.75,dt)
        a.value=power<.001?0:power
        if(a.object){
          a.object.rotation.order='YXZ'
          a.object.rotation.x=this.swingAngle(a,t)
        }
      }else if(a.kind==='bell'&&a.object&&a.time!=null){
        const age=t-a.time
        a.object.rotation.order='YXZ'
        a.object.rotation.x=.3*sin(8*age)*Math.exp(-1.62*age)
        if(age>4){a.object.rotation.x=0;a.time=undefined}
      }
    }
    updateTowerLift(this.city,dt,this.pos,guests)
  }
  private swingAngle(a:Interaction,t:number){
    const length=max(.8,(a.base?.y??a.pos.y+2.1)-a.pos.y)
    return -.59*(a.value??0)*sin((t-(a.time??0))*Math.sqrt(9.81/length))
  }

  private nearest():Target|undefined{
    const p=this.pos
    let best:Target|undefined,score=Infinity
    for(const a of this.city.actions){
      if(this.swimming&&a.kind!=='ladder')continue
      const twoWay=a.kind==='ladder'
      for(let i=0;i<=(twoWay?1:0);i++){
        const q=i?a.to:a.pos,dy=abs(p.y-q.y)
        if(dy>(this.swimming?1.6:1.24))continue
        let dx=q.x-p.x,dz=q.z-p.z
        // Approach the nearest point of a wide entrance, including either
        // side of the archive's three openings.
        if(a.pair&&a.body){
          const c=cos(a.yaw),s=sin(a.yaw)
          const side=clamp(dz*s-dx*c,-a.body.hw*1.84,a.body.hw*1.84)
          dx+=side*c;dz-=side*s
        }
        const d2=dx*dx+dz*dz
        if(d2>a.range*a.range)continue
        const station=a.kind==='door'?towerDoor(a):a.kind==='lift'?towerLift(a):undefined
        if(station&&!station.near(p))continue
        const d=Math.sqrt(d2)
        const front=(sin(this.yaw)*dx+cos(this.yaw)*dz)/max(.1,d)
        const s=d+.24*dy-.235*front
        if(s>=score)continue
        // A chair, bell or lift behind a solid wall is not reachable. Doors
        // themselves work from either side, including when slid into a pocket.
        let blocked=false
        for(let u=.25;u<d-.14;u+=.2){
          const b=this.space.obstacle(p.x+dx*u/d,p.y+1.04,p.z+dz*u/d,.029,.16,a.body)
          if(b&&(b.feature==='wall'||b.feature==='gate'&&b!==a.pair?.body&&!station)){blocked=true;break}
        }
        if(!blocked){best={item:a,reverse:i===1};score=s}
      }
    }
    return best
  }

  private start(kind:Action,to:Vector3,yaw:number,duration:number,item?:Interaction){
    const a:Move={kind,from:this.pos.clone(),to:to.clone(),yaw,duration,elapsed:0,item,startYaw:this.yaw}
    this.action=a
    this.release()
    this.vel.set(0,0,0)
    this.jumpBuffer=this.grace=this.seeking=this.landing=this.wave=0
    this.yawRate=this.brace=0;this.reach=undefined
    this.duck=false
    return a
  }

  private use(target:Target,t:number){
    const {item:a,reverse}=target
    const {kind,pos,to,yaw}=a
    if(kind==='door'){
      const station=towerDoor(a)
      if(station)station.press()
      else pressEntry(a,this.pos)
      this.reach=a;this.reachAge=0
      this.cue('door',pos,1)
    }else if(kind==='bell'||kind==='look'){
      a.time=t
      if(kind==='bell'){
        this.reach=a;this.reachAge=0
        this.cue('bell',pos,1)
      }else this.wave=1.36
      if(kind==='look'&&a.value===1)this.cue('campusMap',pos,1)
    }else if(kind==='spring'){
      const v=Math.sqrt(2*gravity*max(3.3,to.y-pos.y+1.4))
      const duration=(v+Math.sqrt(v*v-2*gravity*(to.y-pos.y)))/gravity
      if(pos.distanceToSquared(to)>.05){
        this.vel.subVectors(to,this.pos).multiplyScalar(1/duration)
        this.seeking=duration
      }
      this.jump(v)
      this.cue('spring',pos,1)
    }else if(kind==='sit'||kind==='swing'||kind==='ride'){
      const swing=kind==='swing'
      if(swing&&!a.value)a.time=t
      const move=this.start(swing?'swing':'sit',pos,yaw,.37,a)
      const stand=this.standPoint(a),d=stand.distanceTo(move.from)
      if(d>.085&&d<2.26){
        // Use the authored standing side only when the whole short walk
        // is clear. Entering from an alcove must not cut across its wall.
        let clear=true
        for(let j=1,n=Math.ceil(d/.13);j<=n;j++){
          const x=mix(move.from.x,stand.x,j/n),z=mix(move.from.z,stand.z,j/n)
          const y=mix(move.from.y,stand.y,j/n)
          const hit=this.space.ground(x,z,y+step)
          if(!hit.body||abs(hit.height-y)>.16||this.space.obstacle(x,y+.025,z,radius,height)){
            clear=false;break
          }
        }
        if(clear){
          move.approach=stand;move.walkTime=clamp(.075+d/3.7,.12,.625)
          move.duration+=move.walkTime
        }
      }
      this.cue(swing?'swing':'sit',pos,1)
    }else if(kind==='slide'){
      this.start('slide',to,yaw,.24+max(.72,pos.distanceTo(to)/5.1),a)
      this.cue('slide',pos,1)
    }else if(kind==='lift'){
      const stop=towerLift(a)
      if(stop){
        this.start('lift',to,this.yaw,stop.begin(this.pos),a)
        this.cue('lift',this.pos,1)
        return
      }
      a.object?.position.copy(pos)
      this.start('lift',to,yaw,.38+clamp(pos.distanceTo(to)/5.7,.84,6),a)
      this.cue('lift',pos,1)
    }else if(kind==='ladder'){
      const source=reverse?to:pos
      const walk=clamp(.095+hypot(source.x-this.pos.x,source.z-this.pos.z)/4.05,.22,.568)
      const move=this.start('ladder',reverse?pos:to,yaw,walk+.31+abs(to.y-pos.y)/2.43,a)
      move.walkTime=walk
      move.reverse=reverse
      // The authoring anchor is at the first rung. Use the measured pavement
      // elevation (or the waterline), including on the way back down.
      move.edge=pos.clone()
      const floor=this.space.ground(pos.x,pos.z,pos.y+.11)
      move.edge.y=pos.y<WATER+.2?floatY:max(pos.y-1.12,floor.height)
      this.cue('climb',this.pos,.86)
    }
  }

  private standPoint(item:Interaction){
    const p=item.to,dir=forward(item.yaw)
    for(const d of [0,.32,-.21,.64]){
      for(const shift of [0,-.48,.48,-.91,.91]){
        const x=p.x+dir.x*d+dir.z*shift,z=p.z+dir.z*d-dir.x*shift
        const hit=this.space.ground(x,z,p.y+step)
        if(hit.body&&hit.height>=p.y-.48&&!this.space.obstacle(x,hit.height+.01,z,radius,height))
          return vec(x,hit.height,z)
      }
    }
    return p.clone()
  }

  private jump(speed=jumpSpeed){
    const staircase=this.ground?.feature==='stairs'
    this.airStep.takeoff=this.grounded?this.pos.y+step:-Infinity
    this.release()
    this.grace=this.jumpBuffer=0
    this.vel.y=speed
    this.airborneAge=0
    this.landing=0
    this.seeking=staircase?0:max(this.seeking,.6)
    this.cue('jump',this.pos,sat(speed/7))
  }

  // Some thresholds use individual shallow blocks. Looking at the last
  // block in isolation turns two walkable steps into one false ledge.
  private walkableApproach(body:Body,dir:Vector3,distance:number,y:number){
    if(body.feature!=='ground'&&body.feature!=='platform')return false
    const p=this.pos
    for(let d=.055;d<=distance+.091;d+=.055){
      const next=this.space.ground(p.x+dir.x*d,p.z+dir.z*d,y+step,undefined,false)
      if(!next.body||next.height<y-.32)return false
      if(next.body===body)return true
      if(next.body.feature!=='stairs'&&next.body.feature!=='ground'&&next.body.feature!=='platform')return false
      y=next.height
    }
    return false
  }
  // Probe a real edge, then verify head clearance along the whole crest.
  // Thin barriers are crossed, while a deep top remains a valid landing.
  private tryLedge(dir:Vector3,automatic=false,quick=false,run=false){
    const p=this.pos
    if(automatic&&this.ground?.feature==='stairs')return false
    if(this.duck&&this.lowRoof())return false
    const reach=automatic?.52:this.swimming?1.02:.91
    const limit=this.swimming?WATER+.8:p.y+(this.grounded?1.74:1.49)
    const y=p.y+(this.swimming?.6:step)+.012
    let body:Body|null=null,d=.18
    for(;d<=reach;d+=.045){
      body=this.space.obstacle(p.x+dir.x*d,y,p.z+dir.z*d,.03,limit-y+.05)
      if(body)break
    }
    if(!body||body===this.ground||body.noClimb||body.feature==='gate'||body.feature==='tree'||body.feature==='vehicle')return false
    // The visible steps share a continuous profile. Its upper sections
    // aren't new ledges when the jump releases the previous support.
    if(body.feature==='stairs')return false
    if(!this.swimming){
      const floor=this.ground??this.space.ground(p.x,p.z,p.y+.013).body
      // Keep a deliberate vault across a real side rail, but never
      // scramble onto the next landing or the underside of a stairwell.
      if(floor?.feature==='stairs'&&body.feature!=='rail')return false
      // Ledge seeking continues after takeoff. Trace from the real surface
      // underneath the feet, not from the climbing arc of the jump.
      if(floor&&(body===floor||this.walkableApproach(body,dir,d,floor.height(p.x,p.z))))return false
    }
    const x=p.x+dir.x*d,z=p.z+dir.z*d,top=body.height(x,z)
    if(top>limit||top<=y||automatic&&(top>p.y+.91||body.feature==='rail'))return false
    if(!body.separate(x,z,.33,this.separation))return false
    const normal=vec(-this.separation[0],0,-this.separation[1]).normalize()
    if(normal.dot(dir)<.47)return false
    const edge=vec(x,top,z).addScaledVector(normal,-.258)
    if(this.space.obstacle(p.x,p.y+height-.02,p.z,radius-.013,top-p.y+.18,body))return false
    if(this.space.obstacle(edge.x,top+.025,edge.z,radius,height+.10))return false
    const balance=quick&&!run&&narrow(body)
    const box=body.name==='carryStep'&&!run&&!automatic
    const vault=!balance&&(top-p.y<=.925||body.feature==='rail'&&top-p.y<=1.14)
    const destination=vec(x,top,z)
    let found=false
    const axisX=body.hw<body.hd?body.c:body.s,axisZ=body.hw<body.hd?-body.s:body.c
    const projection=normal.x*axisX+normal.z*axisZ
    const spanToLine=abs(projection)<.16?.245:((body.x-x)*axisX+(body.z-z)*axisZ)/projection
    const spans=balance?[spanToLine]:box?[.29,.35,.42]:vault?[.82,.63,.43,.30]:[.42,.32,.58,.78]
    // Prefer a straight step. Near a column allow one shoe-width of lateral
    // adjustment, only if the entire crossing and both feet are still clear.
    const side=dir.x*normal.z-dir.z*normal.x>=0?.275:-.275
    for(const shift of [0,side,-side]){
      for(const span of spans){
        if(balance&&(!Number.isFinite(span)||span<0||span>.77))continue
        destination.set(x+normal.x*span+normal.z*shift,top,z+normal.z*span-normal.x*shift)
        if(balance){
          const offset=(body.x-destination.x)*axisX+(body.z-destination.z)*axisZ
          destination.x+=offset*axisX
          destination.z+=offset*axisZ
        }
        const hit=this.space.ground(destination.x,destination.z,top+.22)
        if((balance||box)&&hit.body!==body)continue
        const rise=hit.height-top
        if(!vault&&rise<-.34)continue
        if(automatic&&hit.height<p.y-.34)continue
        if(rise>=-.92)destination.y=hit.height
        if(this.space.obstacle(destination.x,destination.y+.007,destination.z,radius,height+.05))continue
        const crown=max(top,destination.y)
        let clear=true
        for(let i=0;i<=8;i++){
          const q=i/8
          if(this.space.obstacle(mix(p.x,destination.x,q),crown+.012,mix(p.z,destination.z,q),radius,height+.12)){
            clear=false;break
          }
        }
        if(clear){found=true;break}
      }
      if(found)break
    }
    if(!found)return false
    // On short walls the feet may still be supported while the hands are planted.
    const under=this.space.ground(edge.x,edge.z,p.y+step)
    edge.y=max(under.height,top-1.44)
    if(this.space.obstacle(edge.x,edge.y+.01,edge.z,radius-.023,height,body))return false
    const speed=hypot(this.vel.x,this.vel.z),yaw=atan2(normal.x,normal.z)
    const kind=vault?'vault':this.swimming?'climb':'hang'
    const move=this.start(kind,destination,yaw,vault?clamp(.55-speed*.031-(quick?.06:0),.335,.51):kind==='hang'?quick?.132:.19:.62)
    move.top=top;move.body=body;move.edge=edge;move.speed=speed
    move.quick=quick
    move.continued=quick&&kind==='hang'
    if(balance)move.speed=0
    this.cue('climb',p,vault?.52:1)
    return true
  }

  private drop(){
    const yaw=this.action!.yaw
    this.cue('clothRustle',this.pos,.44)
    this.action=undefined
    this.vel.set(-sin(yaw)*.94,-.36,-cos(yaw)*.94)
    this.jumpBuffer=this.seeking=0
    this.release()
  }

  private shimmy(a:Move,dt:number){
    const s=sin(a.yaw),c=cos(a.yaw),b=a.body!,edge=a.edge!
    const step=(this.direction.x*c-this.direction.z*s)*dt*.95
    if(abs(step)<.001)return
    // Sample both hands. Stop at the last safe grip on a corner rather than
    // continuing around empty space or crossing an adjoining window.
    const dx=c*step,dz=-s*step
    const x=edge.x+dx,z=edge.z+dz
    for(const side of [-.155,.155]){
      const u=x+s*.316+c*side,v=z+c*.316-s*side
      if(!b.contains(u,v)||abs(b.height(u,v)-a.top!)>.08){
        if(this.keyDown)this.turnCorner(a,Math.sign(step))
        return
      }
    }
    const u=a.to.x+dx,v=a.to.z+dz
    const hit=this.space.ground(u,v,a.to.y+.09)
    if(!hit.body||abs(hit.height-a.to.y)>.12||this.space.obstacle(u,hit.height+.01,v,radius,height))return
    const top=b.height(x+s*.315,z+c*.315)
    const under=this.space.ground(x,z,edge.y+.08)
    const y=max(top-1.44,under.height)
    if(abs(y-edge.y)>.12||this.space.obstacle(x,y+.01,z,radius-.022,height,b))return
    a.top=top
    a.to.set(u,hit.height,v)
    edge.set(x,y,z)
    this.motion.look=step<0?-.74:.74
  }

  private turnCorner(a:Move,side:number){
    const b=a.body!,p=a.edge!
    if(b.radius||b.poly||b.cap||min(b.hw,b.hd)<.28)return
    const s=sin(a.yaw),c=cos(a.yaw)
    const sx=Math.sign((c*side-s)*b.c-(-s*side-c)*b.s)*b.hw
    const sz=Math.sign((c*side-s)*b.s+(-s*side-c)*b.c)*b.hd
    const center=vec(b.x+b.c*sx+b.s*sz,p.y,b.z-b.s*sx+b.c*sz)
    if(center.distanceToSquared(p)>.19)return
    const turn=-side*PI*.5
    const target=vec(center.x+s*.204-side*c*.384,a.top!,center.z+c*.204+side*s*.384)
    const top=this.space.ground(target.x,target.z,a.top!+.08)
    if(top.body!==b||this.space.obstacle(target.x,target.y+.01,target.z,radius,height))return
    // Clear the swept capsule along the outside of the corner and verify
    // the second hand's new ledge before releasing the first.
    for(let i=0;i<=12;i++){
      const yaw=a.yaw+turn*sat(i/10),along=max(0,i-10)*.102
      const x=center.x-sin(yaw)*.292+s*along,z=center.z-cos(yaw)*.292+c*along
      if(this.space.obstacle(x,p.y+.01,z,radius,height,b))return
    }
    a.corner={side,time:0,turn,center,target}
    a.from.copy(p)
    a.startYaw=a.yaw
    this.cue('clothRustle',p,.43)
  }

  private roundCorner(a:Move,dt:number){
    const turn=a.corner!,q=sat((turn.time+=dt)/.57)
    const yaw=a.startYaw,arc=smooth(.17,.83,q)
    this.yaw=a.yaw=yaw+turn.turn*arc
    const reach=.292,advance=.204*smooth(.79,1,q)
    const x=turn.center.x-sin(a.yaw)*reach+sin(yaw)*advance
    const z=turn.center.z-cos(a.yaw)*reach+cos(yaw)*advance
    const lead=smooth(0,.22,q),p=a.edge!
    p.set(mix(a.from.x,x,lead),a.from.y-.041*sin(PI*q),mix(a.from.z,z,lead))
    this.motion.look=turn.side*.74*(1-smooth(.57,1,q))
    if(q>=1){
      a.to.copy(turn.target)
      a.corner=undefined
      a.turning=.34
      this.onTrick?.('corner',1)
    }
  }

  private lower(){
    const p=this.pos,dir=this.direction
    if(dir.lengthSq()<.15)return false
    const b=this.ground
    const length=b&&narrow(b)?.42+min(b.hw,b.hd):.42
    const q=p.clone().addScaledVector(dir,length)
    const hit=this.space.ground(q.x,q.z,p.y-.3)
    const drop=p.y-hit.height
    if(!hit.body||drop<.73||drop>1.88||hit.height<WATER||hit.body.feature==='vehicle')return false
    if(this.space.obstacle(q.x,hit.height+.01,q.z,radius,height+drop))return false
    if(this.space.obstacle((q.x+p.x)/2,p.y+.01,(q.z+p.z)/2,radius,height))return false
    q.y=hit.height
    const a=this.start('climb',q,atan2(-dir.x,-dir.z),.39+drop*.119)
    a.reverse=true
    this.cue('climb',this.pos,.46)
    return true
  }

  private finish(){
    const {x,y,z}=this.pos
    const hit=this.space.ground(x,z,y+step)
    this.action=undefined
    this.vel.set(0,0,0)
    if(hit.height>=y-.36&&hit.height>=shallows){
      this.pos.y=hit.height
      this.touch(hit)
    }
  }

  private palm(side:number,base:Vector3,yaw:number,width:number,y:number,forward:number){
    const s=sin(yaw),c=cos(yaw)
    return (side>0?this.leftHand:this.rightHand).set(
      base.x+c*width*side+s*forward,y,base.z-s*width*side+c*forward)
  }

  private ropes(item:Interaction,angle:number,weight:number){
    const length=(item.base?.y??item.pos.y+2.1)-item.pos.y
    const y=item.pos.y+length+(.811-length)*cos(angle)-.042*sin(angle)
    const z=(.811-length)*sin(angle)+.042*cos(angle)
    const left=this.palm(1,item.pos,item.yaw,.324,y,z)
    const right=this.palm(-1,item.pos,item.yaw,.324,y,z)
    this.motion.grips={kind:'swing',left,right,weight}
  }

  private lip(a:Move,weight:number){
    const at=a.edge??a.to,y=(a.top??a.from.y)+.014
    const reach=a.reverse?.376:.304
    const left=this.palm(1,at,a.yaw,.165,y,reach)
    const right=this.palm(-1,at,a.yaw,.165,y,reach)
    if(a.corner){
      const b=a.body!
      for(const hand of [left,right]){
        const dx=hand.x-b.x,dz=hand.z-b.z
        const x=clamp(dx*b.c-dz*b.s,.012-b.hw,b.hw-.012)
        const z=clamp(dx*b.s+dz*b.c,.012-b.hd,b.hd-.012)
        hand.x=b.x+x*b.c+z*b.s;hand.z=b.z-x*b.s+z*b.c
      }
    }
    this.motion.grips={kind:'edge',left,right,weight}
  }

  private rung(a:Move,weight:number,crest:number){
    const top=a.item!.to.y-.03
    // The first rung is 22 cm below the platform and the rest are 31 cm
    // apart. Alternate hands, retaining a stationary palm for half a cycle,
    // then reach out to the curved rails at the lip.
    for(const side of [1,-1]){
      const first=top-.22-(side<0?.31:0)
      const wish=this.pos.y+1.245
      const q=(wish-first)/.62,n=Math.floor(q),u=q-n
      const rail=smooth(top-.42,top+.078,wish)
      const y=first+.62*(n+smooth(.26,.74,u))
      const front=mix(.247,.235,rail)-.085*sin(PI*smooth(.26,.74,u))
      this.palm(side,a.edge!,a.yaw,mix(.163,.395,rail),min(y,top+.571),front)
      // Three rungs below each hand, the opposite foot changes support.
      // Withdraw the toe during the swing, then put its ball on the top
      // face of the next 51 mm bar in either travel direction.
      const t=q-1.5,k=Math.floor(t),transfer=smooth(.258,.742,t-k)
      const arc=sin(PI*transfer),foot=this.rungs[side>0?0:1]
      foot.x=side*(.119+.014*arc)
      foot.z=.196-.123*arc
      foot.y=first+.62*(k+transfer)+.026+.034*arc-this.pos.y
      foot.pitch=.157*arc
      foot.roll=0
      foot.plant=1-arc
    }
    this.motion.grips={kind:'ladder',left:this.leftHand,right:this.rightHand,weight}
    const contact=weight*(1-smooth(top-.677,top-.235,this.pos.y))*
      smooth(a.item!.pos.y-1.045,a.item!.pos.y-.621,this.pos.y)
    if(crest>0){
      // Cross the rail once the foot clears it. Hold the leading sole
      // near the lip while the hips pass, plant the trailing shoe at the
      // exit and collect the leading foot last. Reverse the same contacts
      // on the way down. These are pose targets only, never capsule motion.
      const exit=a.item!.to,p=this.pos,edge=a.edge!
      const distance=(exit.x-edge.x)*sin(a.yaw)+(exit.z-edge.z)*cos(a.yaw)
      const left=(exit.x-p.x)*sin(a.yaw)+(exit.z-p.z)*cos(a.yaw)
      // finish() snaps the 3 cm exit tolerance to the floor this tick.
      const h=crest===1&&!a.reverse?0:top-p.y
      const release=smooth(.665,.984,crest),landing=smooth(.364,.788,crest)
      const [lead,follow]=this.rungs
      lead.x=.083+.035*(1-smooth(.12,.35,crest))
      lead.z=mix(.063,clamp(left-.457*distance,-.276,.255),smooth(0,.228,crest))*(1-release)
      const toeUp=1-smooth(.104,.344,crest),collect=sin(PI*release)
      lead.y=h+.173*toeUp+.116*collect
      lead.pitch=-.096*toeUp+.121*collect
      lead.plant=1-max(toeUp,collect)
      follow.x=-.083-.041*(1-landing)
      follow.z=mix(-.145,min(.252,left),landing)
      follow.y=h+.137*(1-landing)+.104*sin(PI*landing)
      follow.pitch=.224*(1-landing)
      follow.plant=landing
      if(a.reverse&&crest===1){
        // A short approach from the edge is often too short for a
        // complete walking cycle. Take two alternating steps onto the
        // departure mark; neither planted shoe follows the moving root.
        const dx=exit.x-a.from.x,dz=exit.z-a.from.z
        const distance=hypot(dx,dz)
        const along=dx*sin(a.yaw)+dz*cos(a.yaw),across=dx*cos(a.yaw)-dz*sin(a.yaw)
        const q=1-sat(hypot(exit.x-p.x,exit.z-p.z)/max(.001,distance))
        for(const side of [1,-1]){
          const foot=side>0?lead:follow
          const step=side>0?smooth(0,.596,q):smooth(.404,1,q)
          const rise=sin(PI*step)*sat(distance/.241)
          foot.x=side*.081+clamp((step-q)*across,-.074,.074)
          foot.z=clamp((step-q)*along,-.261,.261)
          foot.pitch=.081*rise
          foot.y=h+.067*rise
          foot.plant=1-rise
        }
      }
      this.motion.rungs={feet:this.rungs,weight:smooth(0,.19,crest),crest,rise:-h}
    }else if(a.reverse&&a.edge!.y>shallows&&a.duration-a.elapsed<.19){
      const settle=sat(1-(a.duration-a.elapsed)/.19)
      for(const side of [1,-1]){
        const foot=this.rungs[side>0?0:1]
        const lower=side>0?smooth(.027,.741,settle):smooth(.178,.949,settle)
        foot.x=mix(foot.x,side*.081,lower)
        foot.z=mix(foot.z,0,lower)
        foot.pitch*=1-lower
        foot.y=mix(foot.y,.023*sin(PI*lower),lower)
        foot.plant=mix(foot.plant,1,lower)
      }
      this.motion.rungs={feet:this.rungs,weight:max(contact,smooth(0,.811,settle))}
    }else this.motion.rungs={feet:this.rungs,weight:contact}
  }

  private clearLip(a:Move,f:number,vault:boolean){
    const edge=a.edge!,p=this.pos
    const plane=(edge.x-p.x)*sin(a.yaw)+(edge.z-p.z)*cos(a.yaw)+.258
    for(let i=0;i<2;i++){
      const foot=this.rungs[i],lead=i===0,side=lead?1:-1
      // The leading knee rises before the trailing leg. Keep the toes
      // behind the wall until there is actual clearance over its edge.
      const start=vault?(lead?.117:.183):(lead?.043:.196)
      const apex=vault?(lead?.442:.529):(lead?.438:.578)
      const release=lead?.872:.965
      const up=smooth(start,apex,f),down=smooth(apex,release,f)
      const tuck=up*(1-down)
      const lift=lead?vault?.322:.391:vault?.236:.279
      const front=lead?.279*smooth(start+.063,apex+.135,f):-.188*up
      const z=front*(1-smooth(.681,1,f))
      foot.x=side*(.081+(lead?.071:.054)*tuck)
      foot.y=lift*tuck
      const clearance=p.y+foot.y-a.top!
      const crossed=max(smooth(-.033,.166,clearance),smooth(.386,.565,f))
      foot.z=mix(min(z,plane-.128),z,crossed)
      foot.pitch=tuck*(lead?-.095:.284)
      foot.roll=side*.049*tuck
      foot.plant=1-smooth(0,.067,tuck)
    }
    this.motion.rungs={feet:this.rungs,weight:1}
  }

  private interact(dt:number){
    const item=this.reach
    if(!item)return
    this.reachAge+=dt
    const bell=item.kind==='bell',end=bell?.72:.433,p=this.pos
    if(this.reachAge>=end||!this.grounded){this.reach=undefined;return}
    const b=item.pair&&item.object&&item.pair.object.position.distanceToSquared(p)<item.object.position.distanceToSquared(p)?
      item.pair.body:item.body
    const target=this.rightHand
    if(bell&&item.object){
      target.set(0,-1.085,0)
      item.object.localToWorld(target)
    }else if(b){
      // Touch the moving face closest to the shoulder, on either side.
      const dx=p.x-b.x,dz=p.z-b.z
      const x=clamp(dx*b.c-dz*b.s-.123*cos(this.yaw-b.yaw),-b.hw+.02,b.hw-.02)
      const z=(dx*b.s+dz*b.c>=0?1:-1)*(b.hd+.017)
      target.set(b.x+b.c*x+b.s*z,p.y+1.039,b.z-b.s*x+b.c*z)
    }else target.copy(item.pos).addScaledVector(forward(this.yaw),.05).y=p.y+1.025
    const dx=target.x-p.x,dz=target.z-p.z,d=hypot(dx,dz)
    const delta=angle(atan2(dx,dz)-this.yaw)
    const w=smooth(0,.25,this.reachAge/end)*(1-smooth(.47,1,this.reachAge/end))
    this.motion.look=mix(this.motion.look??0,clamp(delta,-1.1,1.1),w)
    this.motion.lookPitch=mix(this.motion.lookPitch??0,clamp(atan2(p.y+1.31-target.y,d),-.58,.62),w)
    // Keep the interaction available at the full prompt range. Outside
    // arm's reach, let the solver indicate the object without overextension.
    const weight=w*(1-.39*smooth(.48,1.27,d))*(1-smooth(1.4,2.61,abs(delta)))
    this.motion.grips={kind:'touch',right:target,weight}
  }

  private perform(dt:number,t:number,jump:boolean,use:boolean,ctrl:boolean,input:FrameInput&{label?(code:string):string}){
    const a=this.action!,p=this.pos,m=this.motion
    const item=a.item!,kind=a.kind
    a.elapsed+=dt
    const f=sat(a.elapsed/a.duration),q=smooth(0,1,f)
    m.state=kind==='stand'?'idle':kind
    m.progress=f
    const yawTime=min(a.duration,kind==='sit'||kind==='swing'?.302:kind==='ladder'?.219:.177)
    this.yaw=a.startYaw+angle(a.yaw-a.startYaw)*smooth(0,yawTime,a.elapsed)
    const moving=this.direction.lengthSq()>.1
    if(kind==='swing'||kind==='sit'){
      const swing=kind==='swing'
      const walk=a.walkTime??0
      const approach=walk?smooth(0,walk,a.elapsed):1
      const u=sat((a.elapsed-walk)/(a.duration-walk)),seat=smooth(.08,.94,u)
      m.seatWeight=seat
      const target=a.to.clone()
      if(swing){
        const angle=this.swingAngle(item,t)
        const length=(item.base?.y??a.to.y+2.1)-a.to.y
        m.slope=angle*.46*seat
        target.y+=length*(1-cos(angle))-.21*cos(m.slope)
        target.addScaledVector(forward(a.yaw),-sin(angle)*length-.21*sin(m.slope))
        this.ropes(item,angle,smooth(.075,.83,u))
      }else{
        const floor=this.space.ground(target.x+sin(a.yaw)*.4,target.z+cos(a.yaw)*.4,target.y-.1)
        target.y=max(target.y-seatOffset,min(target.y-.177,floor.height+.151))
      }
      p.lerpVectors(a.from,a.approach??a.from,approach).lerp(target,smooth(0,1,u))
      p.y+=.035*sin(PI*u)
      if(approach<1){
        m.speed=m.stride=hypot(p.x-this.previous.x,p.z-this.previous.z)/dt
        m.state='move'
      }
      this.hint('E',swing?'离开秋千':'起身')
      if(use||jump||ctrl||moving&&a.elapsed>walk+.31){
        const out=this.standPoint(item)
        const duration=swing?clamp(.106+p.distanceTo(out)*.189,.272,.548):.272
        const stand=this.start('stand',out,a.yaw,duration,item)
        stand.seated=seat;stand.tilt=m.slope
        this.cue('clothRustle',p,.36)
      }
    }else if(kind==='stand'){
      m.seatWeight=(a.seated??1)*(1-smooth(.055,.877,f))
      m.slope=(a.tilt??0)*(1-q)
      if(item.kind==='swing')this.ropes(item,this.swingAngle(item,t),(a.seated??1)*(1-smooth(0,.421,f)))
      p.lerpVectors(a.from,a.to,q)
      p.y+=.058*sin(PI*f)
      if(f>=1)this.finish()
    }else if(kind==='lift'){
      const stop=towerLift(item)
      if(stop){
        if(stop.step(dt,p,use,m)){this.finish();this.cue('lift',p,1)}
        else this.hint('E',stop.hint)
        return
      }
      const approach=smooth(0,.30,a.elapsed)
      const progress=smooth(.30,a.duration-.08,a.elapsed)
      p.lerpVectors(a.from,item.pos,approach).lerp(a.to,progress)
      if(approach<1)m.speed=m.stride=min(5.8,hypot(p.x-this.previous.x,p.z-this.previous.z)/dt)
      item.object?.position.lerpVectors(item.pos,a.to,progress)
      this.hint('E','返回上一层')
      if(use&&a.elapsed>.3){
        const origin=item.pos.clone()
        const reverse=this.city.actions.find(i=>i.kind==='lift'&&i.pos.distanceToSquared(a.to)<.05&&i.to.distanceToSquared(origin)<.05)
        if(reverse){
          a.item=reverse;a.to=origin
          a.elapsed=.3+(a.duration-.38)*(1-(a.elapsed-.3)/(a.duration-.38))
        }
      }else if(f>=1){this.finish();this.cue('lift',p,1)}
    }else if(kind==='slide'){
      const entry=smooth(0,.24,a.elapsed),v=sat((a.elapsed-.24)/(a.duration-.24))
      const u=v*(.52+.48*v)
      p.lerpVectors(a.from,item.pos,entry).lerp(a.to,u)
      const offset=(seatOffset-.056*sin(PI*u))*entry*(1-smooth(.87,1,u))
      m.seatWeight=entry*(1-smooth(.857,1,u))
      m.slope=.125*sin(PI*u)
      p.y=mix(mix(a.from.y,item.pos.y,entry),a.to.y,.5-.5*cos(PI*u))-offset*cos(m.slope)
      p.addScaledVector(forward(a.yaw),-offset*sin(m.slope))
      if(f>=1){this.finish();this.vel.copy(forward(a.yaw)).multiplyScalar(2.63)}
      else if(jump||ctrl){this.drop();if(jump)this.jump(4.8)}
    }else if(kind==='ladder'){
      const walk=a.walkTime!,approach=smooth(0,walk,a.elapsed),v=sat((a.elapsed-walk)/(a.duration-walk))
      const u=a.reverse?1-v:v
      const top=item.to,low=a.edge!
      // Keep the torso outside a tall platform for the entire vertical climb.
      // Turn over the lip in a fixed interval independent of ladder height.
      const crest=1-min(.38,.38/(a.duration-walk))
      const h=smooth(crest,1,u)
      p.lerpVectors(low,top,h)
      p.y=mix(low.y,top.y,sat(u/crest))+.103*sin(PI*h)
      p.lerp(a.from,1-approach)
      m.progress=(p.y-low.y)/1.24
      if(walk>.25&&approach<.93){
        m.state=a.from.y<WATER-.92?'swim':'move'
        m.speed=min(5.8,hypot(p.x-this.previous.x,p.z-this.previous.z)/dt)
        m.stride=m.state==='swim'?0:m.speed
      }else this.rung(a,approach*(1-smooth(.037,.56,h))*smooth(0,.21,a.duration-a.elapsed),h)
      this.hint('Ctrl','松开梯子')
      if(ctrl||use||jump)this.drop()
      else if(f>=1){
        this.finish()
        if(!this.grounded&&p.y<=WATER+.06)this.enterWater(t,1)
      }
    }else if(kind==='hang'){
      if(a.turning)a.turning=max(0,a.turning-dt)
      if(a.corner)this.roundCorner(a,dt)
      else if(f>=1&&moving)this.shimmy(a,dt)
      p.lerpVectors(a.from,a.edge!,q)
      m.progress=sat((1.44-(a.top!-p.y))/.43)
      this.lip(a,smooth(.09,.8,f))
      const corner=this.freestyle?'　'+(input.label?.('KeyZ')??'Z')+' 横移转角':''
      this.hint('Space','翻上去　'+(input.label?.('ControlLeft')??'Ctrl')+' 松手'+corner)
      if(jump)a.continued=true
      if(ctrl||use||!a.body?.active||!a.corner&&!a.turning&&this.direction.dot(forward(a.yaw))<-.65)this.drop()
      else if(f>=1&&a.continued&&!a.corner){
        if(this.space.obstacle(a.to.x,a.to.y+.01,a.to.z,radius,height)){this.drop();return}
        a.from.copy(p);a.kind='climb';a.duration=a.quick?.409:.55;a.elapsed=0;a.startYaw=this.yaw
        this.cue('climb',p,.89)
      }
    }else if(kind==='climb'&&a.reverse){
      m.progress=1-f
      p.lerpVectors(a.from,a.to,smooth(0,.5,f))
      p.y=mix(a.from.y,a.to.y,smooth(.39,1,f))
      this.lip(a,smooth(.25,.69,f)*(1-smooth(.908,1,f)))
      if(f>=1){this.finish();this.impactAge=0;this.landing=.17;this.onTrick?.('lower',a.from.y-a.to.y)}
      else if(use||jump)this.drop()
    }else{
      const vault=kind==='vault'
      const top=max(a.to.y,a.top!)+(vault?.136:.085)
      if(vault){
        // Step across very low obstacles. On a hand vault, get close to
        // the lip and load the knees before pushing up past the hands.
        const edge=a.edge!,plant=smooth(.609,.834,a.top!-a.from.y)
        const ahead=(edge.x-a.from.x)*sin(a.yaw)+(edge.z-a.from.z)*cos(a.yaw)
        const approach=ahead>.006?smooth(0,.216,f)*plant:0
        p.lerpVectors(a.from,edge,approach).lerp(a.to,smooth(.08+.176*plant,1,f))
        p.y=mix(a.from.y,top,smooth(.177*plant,.46+.078*plant,f))+(a.to.y-top)*smooth(.606,1,f)
        m.crouch=plant*.782*smooth(0,.132,f)*(1-smooth(.252,.478,f))
        this.lip(a,plant*smooth(0,.161,f)*(1-smooth(.259,.452,f)))
      }else{
        p.lerpVectors(a.from,a.to,smooth(.369,1,f))
        p.y=mix(a.from.y,top,smooth(0,.69,f))+(a.to.y-top)*smooth(.76,1,f)
        this.lip(a,(a.from.y<WATER?smooth(0,.19,f):1)*(1-smooth(.308,.548,f)))
      }
      this.clearLip(a,f,vault)
      if(ctrl&&f<.51)this.drop()
      else if(f>=1){
        this.finish()
        const speed=a.quick&&this.ground&&narrow(this.ground)?0:
          moving?clamp(a.speed??0,1.54,a.quick?5.72:4.9):this.grounded?0:1.7
        this.vel.copy(forward(a.yaw)).multiplyScalar(speed)
        this.impactAge=0;this.landing=vault?.32:.18
        if(a.body&&a.from.y>WATER)this.onTrick?.(vault?a.body.feature==='rail'?'rail':'vault':'mount',a.top!-a.from.y)
      }
    }
  }

  private enterWater(t:number,impact:number){
    this.release()
    this.swimming=true
    this.surface='water'
    this.pos.y=floatY+.03*sin(t*3.6)
    this.stroke=0
    this.vel.y=0
    this.grace=this.seeking=this.jumpBuffer=this.landing=0
    this.cue('splash',this.pos,clamp(impact/12,.27,1))
  }

  private turnToward(target:number,dt:number){
    const delta=angle(target-this.yaw)
    const rate=this.swimming?8.6:this.duck?10.5:15.4
    const desired=clamp(delta*(this.swimming?9.8:18),-rate,rate)
    // Accelerate the body through large changes of direction. The camera
    // and the input vector stay immediate, including a one-tick sidestep.
    this.yawRate=damp(this.yawRate,desired,29,dt)
    if(this.yawRate*delta<0)this.yawRate=0
    this.yaw+=Math.sign(delta)*min(abs(delta),abs(this.yawRate)*dt)
    if(abs(delta)>1.72&&this.grounded&&!this.pivotDelay){
      this.pivotDelay=.411
      this.cue('solePivot',this.pos,.47+.49*sat(this.vel.length()/5.8))
    }
  }

  private contact(wall:Body){
    const p=this.pos,dir=this.direction
    if(!wall.separate(p.x,p.z,radius+.076,this.separation))return
    const d=hypot(...this.separation)
    if(d<.00001)return
    const sx=-this.separation[0]/d,cz=-this.separation[1]/d
    const into=sx*dir.x+cz*dir.z
    this.obstruction=smooth(.48,.979,into)
    if(!this.obstruction||this.reach||wall.feature==='vehicle'||wall.feature==='tree')return
    const y=min(p.y+(this.duck?.841:1.071),wall.height(p.x,p.z)-.057)
    const face=sx*sin(this.yaw)+cz*cos(this.yaw)
    if(face<.55||y<p.y+.704||wall.bottom>y)return
    const yaw=atan2(sx,cz)
    const left=this.palm(1,p,yaw,.171,y+.015,radius-.016)
    const right=this.palm(-1,p,yaw,.171,y-.046,radius-.016)
    const l=wall.contains(left.x,left.z,.022),r=wall.contains(right.x,right.z,.022)
    if(!l&&!r)return
    this.motion.grips={kind:'brace',left:l?left:undefined,right:r?right:undefined,weight:0}
  }

  private grade(dx:number,dz:number){
    const b=this.ground
    if(!b?.cap||b.tread)return 0
    const p=this.pos,d=.12/(hypot(dx,dz)||1)
    return clamp((b.height(p.x+dx*d,p.z+dz*d)-b.height(p.x-dx*d,p.z-dz*d))/.24,-.85,.85)
  }

  private floorSweep(rise:number){
    // Keep the origin on a rooftop even after landing. Otherwise a
    // neighbouring eave can shove a stationary player on the next tick.
    if(this.swimming||this.grounded&&this.ground?.feature!=='roof')return
    const sweep=this.airStep,p=this.pos
    sweep.start.copy(p)
    sweep.step=this.grounded?rise:step
    if(this.grounded||this.vel.y<=0||p.y>=sweep.takeoff)sweep.takeoff=-Infinity
    sweep.support=this.ground??this.space.ground(p.x,p.z,p.y+rise).body
    return sweep
  }

  // A short hip or curled corner can climb more than the normal step
  // allowance in a single stride. Follow the surface over a shorter
  // horizontal distance. Stop sampling at its edge so running off an
  // eave remains a free jump and a higher, separate roof remains solid.
  private roofStride(b:Body|null|undefined,dx:number,dz:number,dt:number){
    if(!b?.cap||b.feature!=='roof'||!(dx||dz))return 1
    const p=this.pos
    const limit=min(step*.5,dt*4.2)
    const rise=(q:number)=>b.height(p.x+q*dx,p.z+q*dz)-p.y
    const within=(h:number)=>h<=limit&&(!this.grounded||h>=-limit)
    if(!b.contains(p.x+dx,p.z+dz)||within(rise(1)))return 1
    let low=0,high=1
    for(let j=0;j<8;j++){
      const q=(low+high)/2
      if(within(rise(q)))low=q
      else high=q
    }
    return low
  }

  private newStunt(run:boolean){
    const d=this.direction,v=this.vel,speed=hypot(v.x,v.z)
    const moving=d.lengthSq()>.01
    const dir=moving?d:forward(this.yaw)
    if(this.tryLedge(dir,false,true,run))return true
    if(!this.keyTap)return false
    if(this.ground&&narrow(this.ground)&&moving&&this.lower())return true
    const grade=this.grade(dir.x,dir.z),slope=grade<-.085
    if((speed>3.78||slope&&moving)&&!this.lowRoof()){
      const velocity=slope?max(3.6,speed):speed+.84
      const dx=slope?dir.x:v.x/speed,dz=slope?dir.z:v.z/speed
      this.beginFloor(new FloorMotion(slope?'slope':'skid',slope?.98:.78,dx*velocity,dz*velocity))
      this.cue('slide',this.pos,.83)
      return true
    }
    if(!moving&&speed<.18)this.greet('collar')
    return false
  }

  private continueFloor(dt:number,jump:boolean,ctrl:boolean){
    const a=this.floorMove!,p=this.pos,v=this.vel,m=this.motion,dir=this.direction
    const oldX=p.x,oldZ=p.z
    const grade=this.grade(a.vx,a.vz)
    if(!a.spill&&a.kind!=='roll'&&grade<-.08&&this.keyDown){
      a.kind='slope'
      a.duration=min(3.4,max(a.duration,a.time+.42))
    }
    a.advance(dt,this.keyTap||jump)
    const f=a.progress
    a.steer(dir.x,dir.z,grade,this.wet,dt)
    const stride=this.roofStride(this.ground,a.vx*dt,a.vz*dt,dt)
    const wall=this.space.move(p,a.vx*dt*stride,a.vz*dt*stride,radius,height,.15,undefined,this.floorSweep(.15))
    const floor=this.space.ground(p.x,p.z,p.y+.15)
    const d=hypot(p.x-oldX,p.z-oldZ)
    const blocked=!!wall&&d<dt*hypot(a.vx,a.vz)*.42
    if(!floor.body||floor.height<max(p.y-.216,shallows)||floor.height>p.y&&this.space.ceiling(p.x,p.z,p.y+.3,radius,floor.body)<floor.height+height){
      // A slide can leave a ledge. Never carry the recovery animation
      // into empty space, or through the ceiling of a low underpass.
      if(a.spill||floor.height>p.y){
        p.set(oldX,p.y,oldZ)
        a.vx=a.vz=0
        if(!this.ground?.active){this.release();this.floorMove=undefined;return}
      }else{
        this.floorMove=undefined
        this.release()
        v.set(a.vx,-.35,a.vz)
        m.state='fall'
        if(a.distance>1.15)this.onTrick?.(a.kind,a.distance)
        return
      }
    }else{
      p.y=floor.height
      this.touch(floor)
      a.distance+=d
      if(wall){
        a.vx=clamp((p.x-oldX)/dt,-8.6,8.6)
        a.vz=clamp((p.z-oldZ)/dt,-8.6,8.6)
      }
    }
    v.set(a.vx,0,a.vz)
    m.floor=a
    m.state='crouch'
    m.speed=min(8.6,d/dt)
    m.stride=0
    m.crouch=0
    m.lookPitch=a.spill?.21:.05
    if(!a.spill){
      if(a.kind!=='roll'){
        a.travel=damp(a.travel,grade,18,dt)
        m.slope=-Math.atan(a.travel)
      }
      if(m.speed>.31)this.turnToward(atan2(a.vx,a.vz),dt)
      if(a.kind!=='roll'&&f<.8&&blocked){
        if(m.speed<.2)a.duration=min(a.duration,a.time+.167)
      }
    }else if(a.bounce&&a.bounce>.83&&!a.travel){
      this.cue('land',p,.69)
      a.travel=1
    }
    const exit=!a.spill&&a.kind!=='roll'&&a.time>.13&&(jump||ctrl)
    if(f>=1||exit){
      if(!a.spill&&a.distance>1.12)this.onTrick?.(a.kind,a.distance)
      this.floorMove=undefined
      this.cooldown=a.spill?1.82:.18
      this.feet.reset()
      if(a.spill)v.set(0,0,0)
      if(exit&&jump&&!this.lowRoof()){
        if(!this.tryLedge(dir.lengthSq()>.1?dir:forward(this.yaw),false,true,true))this.jump()
      }
    }
  }

  private balance(dt:number){
    const b=this.ground,m=this.motion,p=this.pos
    if(!b||!this.grounded||!this.freestyle||!narrow(b)){this.beam=undefined;this.balancing=0;return}
    if(this.beam!==b){this.steady=0;this.beam=b}
    const along=b.hw<b.hd?b.s:b.c,across=b.hw<b.hd?b.c:-b.s
    const delta=(p.x-this.previous.x)*along+(p.z-this.previous.z)*across
    this.steady+=delta
    this.balancing=min(1,this.balancing+dt*6.1)
    m.balance=this.balancing
    m.sway=clamp(((p.x-b.x)*across-(p.z-b.z)*along)/min(b.hw,b.hd),-1,1)
    if(abs(this.steady)>2.64){
      this.steady=0
      this.onTrick?.('balance',2.64)
    }
  }

  private wallHand(dt:number){
    const m=this.motion,p=this.pos
    if(!m.grips&&this.grounded&&this.keyDown&&m.speed>1.58&&!m.balance){
      const c=cos(this.yaw),s=sin(this.yaw)
      for(const side of [-1,1]){
        const wall=this.space.obstacle(p.x+c*.39*side,p.y+.91,p.z-s*.39*side,.142,.24)
        if(!wall||wall.feature==='tree'||wall.feature==='vehicle'||
          !wall.separate(p.x,p.z,.564,this.separation))continue
        const [x,z]=this.separation,d=hypot(x,z)
        if(d<.008||abs((x*s+z*c)/d)>.51)continue
        const hand=side>0?this.leftHand:this.rightHand
        const reach=(.548-d)/d
        hand.set(p.x-x*reach+s*.09,p.y+1.002+.035*sin(m.time*7),p.z-z*reach+c*.09)
        if(!wall.contains(hand.x,hand.z,.05))continue
        this.wallRun=this.wallDir===side?this.wallRun+dt*m.speed:0
        this.wallDir=side
        m.grips={kind:'wall',weight:smooth(0,.46,this.wallRun),
          left:side>0?hand:undefined,right:side<0?hand:undefined}
        if(this.wallRun>2.04&&this.wallRun-dt*m.speed<=2.04)this.onTrick?.('wall',2)
        return
      }
    }
    this.wallDir=this.wallRun=0
  }

  private travel(dt:number,t:number,input:FrameInput,ctrl:boolean,camYaw:number){
    const p=this.pos,v=this.vel,dir=this.direction
    const swim=this.swimming,ground=this.grounded
    this.duck=ground&&(ctrl||this.lowRoof())
    let speed=swim?(input.run?3.34:input.slow?1.1:2.25):
      this.duck?1.14:input.slow?1.5:input.run?5.8:3.4
    const boost=this.freestyle&&!swim
    const gravityY=gravity*(boost?this.boost.gravity:1)
    this.stature=boost&&!this.ground?.tread&&!this.duck&&!this.floorMove?this.boost.size:1
    if(this.stature>1&&this.space.obstacle(p.x,p.y+.02,p.z,radius*this.stature,height*this.stature,this.ground))
      this.stature=1
    if(boost)speed*=this.boost.speed
    const moving=dir.lengthSq()>.0001
    if(this.freestyle&&ground&&this.ground&&narrow(this.ground)){
      const b=this.ground,x=b.hw<b.hd?b.c:b.s,z=b.hw<b.hd?-b.s:b.c
      const side=dir.x*x+dir.z*z
      if(moving&&abs(side)<.43){
        const adjust=side+clamp(((p.x-b.x)*x+(p.z-b.z)*z)*4,-.37,.37)
        dir.x-=adjust*x;dir.z-=adjust*z
      }
      speed=min(speed,input.run?3.12:2.13)
    }
    if(this.freestyle&&this.wet>.74&&ground&&moving&&v.x*dir.x+v.z*dir.z<-4.58&&
      this.surface!=='grass'&&this.surface!=='sand'&&this.surface!=='carpet'&&
      hypot(v.x,v.z)>5.09&&this.space.ceiling(p.x,p.z,p.y+.96)>p.y+5&&
      this.stumble('wet',v.x,v.z,hypot(v.x,v.z)))return
    if(this.faceCamera&&!swim)this.turnToward(camYaw,dt)
    else if(moving)this.turnToward(atan2(dir.x,dir.z),dt)
    else this.yawRate=0
    const acceleration=swim?8.8:ground?(moving?32:39):moving?12.7:3.8
    const dx=dir.x*speed-v.x,dz=dir.z*speed-v.z
    const factor=min(1,acceleration*dt/(hypot(dx,dz)||1))
    v.x+=dx*factor;v.z+=dz*factor
    const bodyH=this.duck?crouched:height*max(1,this.stature)
    const bodyR=radius*max(1,this.stature)
    const rise=ground?step:swim?.62:.013
    const ox=p.x,oz=p.z
    const sweep=this.floorSweep(rise)
    const stride=this.roofStride(sweep?sweep.support:this.ground,v.x*dt,v.z*dt,dt)
    v.x*=stride;v.z*=stride
    const wall=this.space.move(p,v.x*dt,v.z*dt,bodyR,bodyH,rise,undefined,sweep)
    if(p.x*p.x+p.z*p.z>285*285){
      const k=285/hypot(p.x,p.z)
      p.x*=k;p.z*=k
    }
    let impact=0,closing=0,kx=0,kz=0
    if(wall){
      if(ground&&moving)this.contact(wall)
      // Remove the blocked component immediately. Keep tangential speed for
      // gliding down alleys, and keep externally moved vehicles from adding speed.
      const vx=(p.x-ox)/dt,vz=(p.z-oz)/dt
      const scale=min(1,hypot(v.x,v.z)/max(.001,hypot(vx,vz)))
      // A sliding panel may still hold the capsule for a few frames after
      // pressing E. Wait at its surface without knocking down the runner.
      const shop=wall.feature==='gate'
      if(!shop&&this.freestyle&&ground&&input.run&&this.ground?.feature!=='stairs'&&wall.feature!=='stairs'){
        kx=vx*scale-v.x;kz=vz*scale-v.z
        impact=hypot(kx,kz)
        // 用迎墙分量判断冲撞。恰好在这一步末端碰墙时，本帧损失的位移很小。
        if(impact>.006)closing=-(v.x*kx+v.z*kz)/impact
      }
      v.x=vx*scale;v.z=vz*scale
    }
    const hit=this.space.ground(p.x,p.z,p.y+rise,undefined,true,sweep)
    if(swim){
      if(hit.height>=shallows){
        this.touch(hit);p.y=hit.height
        this.cue('splash',p,.26)
      }else{
        p.y=damp(p.y,floatY-this.diveDepth+.03*sin(t*3.6),8,dt)
        // The hand going into the water sets both the splash and its audio
        // position. Treading still advances the scull, but makes no wake.
        const speed=hypot(p.x-ox,p.z-oz)/dt
        const last=this.stroke,q=last+dt*strokeRate(speed,this.diveDepth)
        this.stroke=q%(2*PI)
        if(this.diveDepth<.16&&p.y>WATER-1.156&&speed>.32&&(q>=2*PI||last<PI&&q>=PI)){
          const travel=smooth(.28,1.92,speed),side=q>=2*PI?1:-1
          const forward=.176+.535*travel,across=side*(.315-.166*travel)
          const c=cos(this.yaw),s=sin(this.yaw)
          this.splashPoint.set(p.x+across*c+forward*s,WATER,p.z-across*s+forward*c)
          this.cue('swim',this.splashPoint,sat(speed/3.2))
        }
      }
      return
    }
    const oldY=p.y
    // On a continuous beach the walking limit lies 10 cm above the
    // floating origin. Begin to swim before gravity can put that origin
    // underneath the sand cap and force a horizontal wall separation.
    if(ground&&oldY<=shallows+.15&&hit.height<shallows){
      this.enterWater(t,0)
      p.y=damp(oldY,p.y,13,dt)
      return
    }
    if(ground&&hit.height>=oldY-.32&&hit.height>=shallows){
      this.touch(hit)
      p.y=hit.height
      v.y=0
      if(hit.height>oldY&&this.space.ceiling(p.x,p.z,oldY+.16,radius,hit.body??undefined)<p.y+bodyH){
        p.set(ox,oldY,oz)
        this.touch(this.space.ground(ox,oz,oldY+.01))
        v.x=v.z=0
      }
      if(closing>4.76&&this.onSpill?.('bump',kx,kz,closing))this.onTrick?.('bump',closing)
      else if(impact>4.76)this.stumble('bump',kx,kz,impact)
      return
    }
    if(ground&&ctrl&&this.lower())return
    this.release()
    v.y=max(-27,v.y-gravityY*dt)
    p.y+=v.y*dt
    if(v.y>0){
      const ceiling=this.space.ceiling(p.x,p.z,oldY+.2,bodyR)
      if(p.y+bodyH>ceiling){p.y=max(oldY,ceiling-bodyH-.001);v.y=0}
    }
    // At a low ceiling the rising floor can catch the feet before the
    // apex. Resolve the crossing in Y on this tick, never from inside the
    // staircase on the next tick.
    if(hit.height>=shallows&&p.y<=hit.height){
      if(hit.height>oldY&&this.space.ceiling(p.x,p.z,oldY+.16,radius,hit.body??undefined)<hit.height+bodyH){
        p.set(ox,oldY,oz)
        v.x=v.z=v.y=0
        const back=this.space.ground(ox,oz,oldY+.013)
        if(back.height>=oldY-.013){this.touch(back);p.y=back.height}
        return
      }
      // An upward jump starting on a shallow threshold can cross its
      // riser before the first vertical tick. Retain the takeoff impulse.
      if(v.y>0&&sweep&&hit.height<=sweep.takeoff){
        p.y=hit.height
        return
      }
      if(v.y<-2.5){
        this.landing=sat((-v.y-1.7)/10)
        this.impactAge=0
        this.cue(hit.height<WATER?'splash':'land',p,clamp(-v.y/12,.22,1))
      }
      const dropSpeed=-v.y
      this.touch(hit)
      p.y=hit.height;v.y=0;this.seeking=0
      if(this.freestyle&&dropSpeed>4.4&&!this.lowRoof()){
        if(hit.body?.tread&&dropSpeed>8.31&&!this.keyDown&&!this.rolling&&
          this.onSpill?.('height',v.x,v.z,dropSpeed)){
          this.onTrick?.('height',dropSpeed)
          return
        }
        const travel=hypot(v.x,v.z)
        if((this.keyDown||this.rolling||input.run&&travel>3.4&&dropSpeed>8.1)&&dropSpeed<(this.rolling?18:12.6)){
          const run=clamp(travel+.94,3.7,6.8)
          const x=travel>.6?v.x/travel:sin(this.yaw),z=travel>.6?v.z/travel:cos(this.yaw)
          if(!this.space.obstacle(p.x+x*.52,p.y+.11,p.z+z*.52,.34,1.2)){
            this.beginFloor(new FloorMotion('roll',.692,x*run,z*run))
            this.cue('clothRustle',p,.84)
          }
        }else if(dropSpeed>11.85)this.stumble('height',v.x,v.z,dropSpeed)
      }
    }else if(hit.height<shallows&&p.y<=max(floatY,hit.height))this.enterWater(t,-v.y)
    else if(v.y<=0&&hit.height>=shallows){
      // Prepare the legs only when the fall is actually going to reach
      // this floor, independent of the jump or platform height.
      const time=(v.y+Math.sqrt(v.y*v.y+2*gravityY*(p.y-hit.height)))/gravityY
      this.motion.anticipate=(1-smooth(.017,.146,time))*smooth(.78,3.81,-v.y)
    }
  }

  update(dt:number,t:number,input:FrameInput,camYaw:number){
    if(!(dt>0))return
    const p=this.pos
    if(!Number.isFinite(p.x+p.y+p.z)||p.y<-16)this.recover()
    this.previous.copy(p)
    this.stature=1
    this.obstruction=0
    this.pivotDelay=max(0,this.pivotDelay-dt)
    this.prompt=this.promptKey=''
    this.motion={state:'idle',speed:0,vy:0,yaw:this.yaw,dt,time:t}
    const m=this.motion
    if(this.tumble){
      if(input.tap('KeyZ'))this.tumble.recoverSoon()
      this.tumbleStep(dt)
      return
    }
    const jump=input.tap('Space'),use=input.tap('KeyE')
    const ctrl=input.down('ControlLeft')||input.down('ControlRight')
    this.keyTap=this.freestyle&&input.tap('KeyZ')
    this.keyDown=this.keyTap||this.freestyle&&input.down('KeyZ')
    this.cooldown=max(0,this.cooldown-dt)
    this.rolling=this.keyTap&&!this.grounded?.31:max(0,this.rolling-dt)
    const s=sin(camYaw),c=cos(camYaw),dir=this.direction
    dir.set(s*input.y-c*input.x,0,c*input.y+s*input.x).clampLength(0,1)
    const moving=dir.lengthSq()>.001
    this.jumpBuffer=jump?.12:max(0,this.jumpBuffer-dt)
    this.grace=this.grounded?.1:max(0,this.grace-dt)
    this.seeking=max(0,this.seeking-dt)
    this.impactAge+=dt
    if(this.impactAge>.313)this.landing=0
    this.wave=max(0,this.wave-dt)
    if(this.grounded&&!this.action&&input.tap('KeyQ'))this.greet()
    let started=false
    if(!this.action&&!this.floorMove&&(this.grounded||this.swimming)){
      const near=this.nearest()
      if(near){
        const {item:a,reverse}=near
        const station=a.kind==='door'?towerDoor(a):a.kind==='lift'?towerLift(a):undefined
        this.hint('E',station?.hint??(reverse?'沿梯下去':a.kind==='door'&&a.open?'合上门':a.name))
        if(use||jump&&this.swimming&&a.kind==='ladder'){
          this.use(near,t);started=true
        }
      }
    }
    if(!this.action&&!this.floorMove&&!started&&!ctrl&&this.grounded&&(this.keyTap||this.keyDown&&moving)&&
      !jump&&!this.rolling)started=this.newStunt(input.run)
    if(!this.action&&!this.floorMove&&!started&&!ctrl){
      if(this.jumpBuffer>0){
        const canJump=this.grace>0&&!this.lowRoof()
        if(!this.tryLedge(moving?dir.clone().normalize():forward(this.yaw),false,false,input.run)&&canJump)
          this.jump(jumpSpeed*(this.freestyle?this.boost.jump:1))
      }else if(moving&&this.seeking>0&&!this.grounded&&!this.swimming){
        this.tryLedge(dir.clone().normalize())
      }else if(moving&&this.grounded&&input.run&&!input.slow){
        this.tryLedge(dir.clone().normalize(),true)
      }
    }
    if(this.floorMove){
      this.continueFloor(dt,jump,ctrl)
      this.stable=0
    }else if(this.action){
      const first=this.action.elapsed===0
      this.perform(dt,t,!first&&jump,!first&&use,ctrl,input)
      this.stable=0
    }else{
      this.travel(dt,t,input,ctrl,camYaw)
      if(this.tumble){
        m.state='idle'
        m.stride=0
        m.yaw=this.yaw
        return
      }
      const speed=hypot(p.x-this.previous.x,p.z-this.previous.z)/dt
      m.speed=min(6.2,speed)
      const state:PoseState=this.swimming?'swim':!this.grounded?(this.vel.y>0?'jump':'fall'):
        this.duck?'crouch':m.speed>.071?'move':this.wave>.1?'wave':'idle'
      m.state=state
      m.crouch=this.duck?1:0
      m.landing=this.landing*(.29+.71*smooth(0,.061,this.impactAge))*(1-smooth(.061,.303,this.impactAge))
      if(this.grounded||this.swimming)this.airborneAge=0
      else {
        this.airborneAge+=dt
        if(this.vel.y>0)m.takeoff=1-smooth(.013,.171,this.airborneAge)
      }
      m.wave=smooth(0,.36,this.wave)
      const delta=angle(camYaw-this.yaw)
      // Fade the camera bias near the seam behind the head. The gaze
      // leads a change of heading before the torso catches up.
      const glance=clamp(delta,-1.15,1.15)*(1-smooth(2.17,PI,abs(delta)))
      const lead=moving&&!this.faceCamera?angle(atan2(dir.x,dir.z)-this.yaw):0
      this.gaze=damp(this.gaze,clamp(glance*(this.faceCamera?.92:moving?.26:.39)+lead*.74,-1.24,1.24),17,dt)
      this.gazePitch=damp(this.gazePitch,clamp(this.lookPitch,-.83,.91)*(this.faceCamera?.89:.42),11,dt)
      m.look=this.gaze;m.lookPitch=this.gazePitch
      this.interact(dt)
      this.brace=damp(this.brace,m.grips?.kind==='brace'?this.obstruction:0,20,dt)
      if(m.grips?.kind==='brace')m.grips.weight=this.brace
      m.stride=this.grounded?m.speed:0
      if(!this.floorMove&&this.freestyle){
        this.balance(dt)
        this.wallHand(dt)
      }
      if(this.grounded){
        this.stable+=dt
        if(this.stable>=.28){this.remember();this.stable=0}
      }else this.stable=0
    }
    m.vy=this.action?clamp((p.y-this.previous.y)/dt,-14,14):this.vel.y
    m.yaw=this.yaw
    // Keep the camera pose separate from the delayed head/eye animation.
    // Hands use the displayed view even as the torso finishes a turn.
    m.firstPerson=this.firstPerson
    m.viewPitch=this.lookPitch
    m.viewYaw=angle(camYaw-this.yaw)
    if(this.swimming){m.diveDepth=this.diveDepth;m.diveSpeed=this.diveSpeed;m.stroke=this.stroke}
    else if(this.grounded&&p.y<WATER-.025)m.wading=sat((WATER-p.y-.025)/.895)
    if(this.floorMove&&!m.floor){m.floor=this.floorMove;m.stride=0}
    if(m.state==='idle'&&!m.floor&&!m.grips&&!this.gesture&&this.freestyle){
      this.rest+=dt
      if(this.rest>14.2)this.greet('collar')
    }else this.rest=0
    if(this.gesture){
      const g=this.gesture
      g.time+=dt
      if(g.time>=gestureTime[g.kind]||this.action||m.floor||!this.grounded||
        (g.kind==='collar'||g.kind==='photo'||g.kind==='dance')&&moving)this.gesture=undefined
      else m.gesture=g
    }
    if(!m.floor&&(m.state==='move'||m.state==='lift'&&m.stride||this.grounded&&!this.action&&
        (m.state==='idle'||m.state==='wave'||m.state==='crouch'))){
      this.feet.update(this.space,p,this.previous,m,this.obstruction,this.ground,input.run&&!input.slow)
    }else this.feet.reset()
  }
}
