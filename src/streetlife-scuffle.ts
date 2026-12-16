import type {Vector3} from 'three'
import type {Combatant,Strike} from './contracts'
import type {Body,Space} from './space'
import type {Company} from './people-company'
import {gearCapacity,gearCycle,gearLoadTime,gearPeer} from './gear-profile'
import {abs,atan2,clamp,cos,damp,hypot,max,min,sin,smooth,turn,vec} from './math'

// The contact window and the visible arm extension share one clock.
// A missed swing spends the same recovery time as a successful one.
const contact=.49, finish=.9, stand=3.56
export interface Reaction {
  guard:number
  wind:number
  swing:number
  hurt:number
  drop:number
  hand:number
  struck:number
  move?:Strike
  hitBy?:Strike
  smile?:number
  worried?:number
  surprised?:number
  talk?:number
}
export function inReach(space:Space,a:Vector3,b:Vector3,range:number){
  if(abs(a.y-b.y)>.77||!(a.distanceToSquared(b)<=range*range))return false
  for(let t=.12;t<1;t+=.14){
    const x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t
    if(space.obstacle(x,a.y+(b.y-a.y)*t+.78,z,.096,.46))return false
  }
  return true
}

// Shared line of sight for a wave, a conversation or a street event. Use
// head height so a waist-high stall still permits an exchange with its clerk.
export function canSee(space:Space,a:Vector3,b:Vector3,range:number,occupied?:Body){
  const d=a.distanceToSquared(b)
  if(!(d<=range*range)||abs(a.y-b.y)>1.42)return false
  const n=Math.ceil(Math.sqrt(d)/.24)
  for(let i=1;i<n;i++){
    const t=i/n
    if(space.obstacle(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t+1.16,a.z+(b.z-a.z)*t,.083,.21,occupied))return false
  }
  return true
}

const replies:Strike[]=['jab','cross','palm','hook','backhand','push','frontKick','sideKick']
// Only the first beat of a short reaction needs a turn from StreetLife.
// The group cannot keep interrupting the player by acting all at once.
const phrase=[0,1,3,4,1,1]

// Each member recovers on their own clock. Give the next animation to the
// earliest ready member, not always the one first in the scene graph.
const teamGap=[0,1.65,1.22,.96,.78,.65]
const personalGap=[0,1.9,1.6,1.37,1.17,1.02]
const anticipation=.36
export class PatrolTurns{
  private clock=0
  private next=0
  private streak=0
  private best=Infinity
  private actor?:StreetFighter
  private unit?:Company
  begin(dt:number){
    this.clock+=dt
    this.best=Infinity
    this.actor=this.unit=undefined
    if(this.clock-this.next>1)this.streak=0
  }
  consider(p:StreetFighter,c:Company,player:Vector3){
    if(!c.patrol||this.clock<this.next||this.clock<c.patrolReadyAt||!p.canLeadPatrol())return
    const dist=p.pos.distanceToSquared(player)
    if(dist>(p.relic?15.9**2:1.12**2))return
    const score=c.patrolReadyAt+.018*c.patrolIndex+.004*dist
    if(score>=this.best)return
    this.actor=p;this.unit=c;this.best=score
  }
  start(player:Vector3,space:Space){
    const p=this.actor,c=this.unit
    if(!p||!c||!c.patrol)return
    const level=clamp(c.patrolLevel|0,1,5)
    if(!(p.relic?canSee(space,p.pos,player,15.9,c.patrolCar):inReach(space,p.pos,player,1.12))){
      c.patrolReadyAt=this.clock+.18
      return
    }
    const rest=personalGap[level]+.031*(c.patrolIndex%3)
    p.leadPatrol(rest)
    c.patrolReadyAt=this.clock+rest
    this.next=this.clock+teamGap[level]
    // A short opening after three high-star starts leaves time to recover,
    // even if other members are already waiting. Missed turns never pile up.
    if(level<4)this.streak=0
    else if(++this.streak===3){this.next+=.35;this.streak=0}
  }
}

export class StreetFighter implements Combatant {
  readonly pos=vec()
  readonly vel=vec()
  yaw=0
  hp=100
  angry=false
  down=false
  windup=0
  readonly reaction:Reaction={guard:0,wind:0,swing:0,hurt:0,drop:0,hand:1,struck:1}
  private stun=0
  private hitDuration=0
  private fallen=0
  private punching=0
  private wait=0
  private hostile=0
  private grace=0
  private recoveryDelay=0
  // Preserve the visible loss through stand-up and vehicle handoff. Do not
  // force a stagger again when transferring the same character to the street.
  holdRecovery(seconds:number){
    this.recoveryDelay=max(this.recoveryDelay,seconds)
  }
  private chasing=0
  private impact=0
  private recoilYaw=0
  private reply=0
  private remaining=0
  get hasVisibleInsert(){return this.remaining>0}
  private phraseLeft=0
  private patrolCue=false
  private peerRest=0
  private meeting=0
  // An angry actor without a peer is responding to the player. Peer scenes
  // can only affect their two participants, even if the player walks between.
  opponent?:StreetFighter
  relic=0
  posture=0
  pulse=0
  reload=0
  released=false
  constructor(readonly style:number){}
  get engaged(){return this.angry||this.down||this.stun>0}
  get motionLocked(){return this.down||this.stun>0}
  protected loadProgress?(style:number,before:number,after:number):void
  // Only the simulation advances this clock. A natural ending crosses 1,
  // whereas cancellation goes straight to 0 using the previous prop's ID.
  private setProgress(after:number){
    const before=this.reload
    if(before===after)return
    this.reload=after<1?after:0
    this.loadProgress?.(this.relic,before,after)
  }
  private abortSwing(){
    this.windup=this.punching=0
    this.patrolCue=false
    this.phraseLeft=0
    this.reaction.swing=this.reaction.wind=0
  }
  disengage(reset=false){
    this.meeting++
    this.angry=false
    this.hostile=this.chasing=0
    this.opponent=undefined
    this.setProgress(0)
    this.relic=this.pulse=this.posture=this.remaining=this.peerRest=0
    this.released=false
    this.abortSwing()
    if(reset){
      this.hp=100
      this.recoveryDelay=this.grace=this.stun=this.fallen=this.wait=0
      this.down=false
      const f=this.reaction
      f.guard=f.hurt=f.drop=0
      f.move=f.hitBy=undefined
    }
  }
  confront(opponent:StreetFighter|undefined,style:number,duration:number,delay=0){
    if(this.down)return
    if(this.opponent!==opponent||style!==this.relic){
      this.meeting++
      this.abortSwing()
      this.setProgress(0)
      this.pulse=this.posture=this.peerRest=0
      this.remaining=gearCapacity[style]
      this.reaction.move=undefined
      // Allow the prop to enter the pose before the first discrete event.
      if(style)delay+=.56
    }
    this.angry=true
    this.opponent=opponent
    this.relic=style
    this.hostile=duration
    this.wait=max(this.wait,delay)
  }
  receive(from:Vector3,power:number,side:number,move?:Strike,answer=true){
    if(this.down||this.grace>0||!Number.isFinite(power)||power<=0)return false
    this.setProgress(0)
    this.abortSwing()
    const f=this.reaction
    f.struck=side<0?-1:1
    f.hitBy=move
    this.hp=max(0,this.hp-power)
    this.impact=clamp(power/33,.51,1.3)
    const a=this.recoilYaw=atan2(from.x-this.pos.x,from.z-this.pos.z)
    const push=move==='push'||move==='rush',kick=move==='frontKick'||move==='sideKick'
    const spin=f.struck*(move==='backhand'?-.41:move==='palm'?.23:move==='sideKick'?.33:move==='hook'?.19:0)
    const force=this.hp?(1.55+2.54*this.impact)*(push?1.82:kick?1.32:1):4.8
    this.vel.set(-sin(a+spin)*force,0,-cos(a+spin)*force)
    this.stun=this.hitDuration=.167+.172*this.impact+(push?.18:kick?.068:0)
    this.wait=max(this.relic?this.wait:0,this.stun+.18)
    this.chasing=0
    if(this.hp===0){
      this.down=true
      this.fallen=0
      this.disengage()
    }else if(answer){
      this.angry=true
      if(!this.opponent)this.hostile=7.2
    }else this.disengage()
    return true
  }
  vehicleImpact(strength:number,dx:number,dz:number){
    if(this.down)return
    this.disengage()
    const fall=strength>=.455
    this.impact=.51+strength*.79
    this.stun=this.hitDuration=.24+strength*.46
    this.reaction.struck=dx*cos(this.yaw)-dz*sin(this.yaw)<0?-1:1
    this.reaction.hitBy=undefined
    this.reaction.hurt=this.impact
    this.recoilYaw=atan2(-dx,-dz)
    const push=2.28+strength*6.8
    this.vel.set(dx*push,0,dz*push)
    this.hp=fall?0:max(1,this.hp-Math.ceil(strength*21))
    this.down=fall
    this.fallen=0
  }
  canAnswer(){
    return this.angry&&!this.relic&&this.stun<=0&&!this.down&&this.wait<=0&&this.punching===0
  }
  canLeadPatrol(){
    if(!this.relic)return this.canAnswer()&&!this.opponent
    return this.angry&&!this.motionLocked&&!this.opponent&&!this.reload&&!this.patrolCue&&
      !this.phraseLeft&&this.remaining>0&&this.wait<=anticipation&&this.hostile>gearLoadTime[this.relic]+.27
  }
  leadPatrol(rest:number){
    if(!this.relic)this.signal(rest)
    else{this.wait=anticipation;this.patrolCue=true}
  }
  // Interrupting a wind-up cancels the contact, including patrol turns.
  signal(rest=1.67+(this.style%3)*.14){
    this.reaction.move=replies[(this.style+3*this.reply++)%replies.length]
    this.reaction.hand*=-1
    this.punching=.00001
    this.wait=rest
  }
  // The visible events use the common arcade timing table. Limit full-body
  // reactions between peers so both characters can finish an animation.
  peerReaction(){
    const other=this.opponent,id=this.meeting
    if(!other)return
    let pending=true
    return ()=>{
      if(!pending)return
      pending=false
      if(this.meeting===id&&this.opponent===other&&other.opponent===this)other.reactToPeer(this)
    }
  }
  private reactToPeer(other:StreetFighter){
    if(this.peerRest>0||this.opponent!==other||!this.angry||this.motionLocked||this.reload>0)return
    if(this.receive(other.pos,gearPeer[other.relic],this.style%2?1:-1)){
      this.peerRest=1.44
    }
  }
  private playGear(dt:number,to:Vector3,space:Space,turnAvailable:boolean,occupied?:Body){
    const style=this.relic
    const duration=gearCycle[style]
    this.pulse=max(0,this.pulse-dt/clamp(duration*.91,.124,.31))
    this.posture=damp(this.posture,this.motionLocked||this.reload>0?0:1,10,dt)
    if(this.motionLocked)return
    if(this.hostile<=0&&!this.reload)return
    // Player replies share one turn across the crowd. A short encounter
    // can end with unused beats, so allow a final gesture as it winds down.
    const closing=!this.opponent&&!this.phraseLeft&&this.hostile<gearLoadTime[style]+.27&&
      this.remaining<gearCapacity[style]
    if(this.reload||this.remaining<=0||closing){
      if(!this.reload){
        if(this.pulse>=.1||this.reaction.guard<=.94)return
        this.phraseLeft=this.windup=0
      }
      this.setProgress(min(1,this.reload+dt/gearLoadTime[style]))
      if(!this.reload){
        this.remaining=gearCapacity[style]
        this.wait=max(this.wait,this.hostile<.4?.44:.18)
      }
      return
    }
    const permitted=!!this.opponent||turnAvailable||this.patrolCue||this.phraseLeft>0
    this.windup=permitted?smooth(.42,.02,this.wait)*this.posture:0
    if(this.wait>0||!permitted)return
    this.patrolCue=false
    if(!canSee(space,this.pos,to,15.9,occupied)){
      this.wait=.31
      this.phraseLeft=0
      return
    }
    this.released=true
    this.pulse=1
    this.windup=0
    this.remaining--
    if(!this.opponent){
      if(!this.phraseLeft)this.phraseLeft=phrase[style]
      this.phraseLeft--
    }
    // Carry fractional fixed-step error into the next beat. A blocked or
    // paused actor never accumulates a backlog of events to play on return.
    this.wait=duration+max(-dt,this.wait)
  }
  cycle(dt:number,player:Vector3,space:Space,allowed:boolean,turnAvailable=true,occupied?:Body){
    this.released=false
    if(!this.engaged&&this.hp===100&&this.reaction.guard===0&&this.grace<=0)return 0
    const f=this.reaction
    const rival=this.opponent,to=rival?.pos??player
    const dx=to.x-this.pos.x,dz=to.z-this.pos.z,d=hypot(dx,dz)
    this.wait-=dt
    this.peerRest-=dt
    this.grace-=dt
    this.recoveryDelay=max(0,this.recoveryDelay-dt)
    if(this.angry){
      this.hostile-=dt
      // Allow the pair to finish the last gesture together, but always
      // honour a mode change, departure, or explicit interruption now.
      const finished=this.hostile<=0&&!this.reload&&!rival?.reload
      if(!allowed||finished||d>(this.relic?17:10.7)||abs(to.y-this.pos.y)>1.64||
         rival&&(!rival.angry||rival.opponent!==this||rival.down))this.disengage()
    }
    this.stun=max(0,this.stun-dt)
    f.hurt=this.stun>0?this.impact*smooth(0,.7,this.stun/this.hitDuration):0
    if(this.down){
      this.fallen+=dt
      f.drop=smooth(.079,.52,this.fallen)*(1-smooth(stand-.81,stand,this.fallen))
      if(this.fallen>=stand){
        this.down=false;this.hp=100
        this.grace=.85
      }
    }else if(!this.angry&&this.stun<=0&&!this.recoveryDelay)this.hp=min(100,this.hp+dt*12)
    const weight=this.angry&&!this.motionLocked?1:0
    f.guard=damp(f.guard,weight,10,dt)
    if(f.guard<.002)f.guard=0
    this.chasing=this.angry&&!this.relic&&!this.motionLocked&&!this.punching?clamp((d-.81)*5,-.96,3.02):0
    if(this.motionLocked)this.yaw=turn(this.yaw,this.recoilYaw,18,dt)
    else if(this.angry&&this.punching<.27)this.yaw=turn(this.yaw,atan2(dx,dz),14,dt)
    if(this.relic){
      this.playGear(dt,to,space,turnAvailable,occupied)
      return 0
    }
    if(!this.punching)return 0
    const prev=this.punching,t=this.punching+=dt
    this.windup=t<contact?t/contact:0
    f.wind=smooth(0,.27,t)*(1-smooth(.34,contact,t))
    f.swing=smooth(.327,contact,t)*(1-smooth(.542,.836,t))
    if(t>=finish)this.abortSwing()
    if(prev>=contact||t<contact)return 0
    // Commit to the telegraphed direction. A sidestep or a solid wall
    // between the two characters makes the swing miss.
    if(dx*sin(this.yaw)+dz*cos(this.yaw)<d*.59||!inReach(space,this.pos,to,1.22))return 0
    return 8+this.style%5
  }
  get forward(){
    return this.punching?(this.punching<contact?.68*this.reaction.swing:-.13):this.chasing
  }
}
