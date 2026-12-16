import type {Vector3} from 'three'
import {abs,clamp,damp,hypot,max,min,mix,sat,sin,smooth} from './math'

export type Carry={
  kind:'hand'|'box'|'push'|'umbrella'
  left?:Vector3; right?:Vector3; weight?:number
}
export const gestureTime={five:.86,dance:3.6,photo:2.5,pick:.45,throw:.5,collar:1.71}
export type Gesture={kind:keyof typeof gestureTime; time:number; target?:Vector3}
export type Spill='bump'|'cycle'|'wet'|'height'
export type FloorMove='roll'|'skid'|'slope'|Spill
export type Trick=FloorMove|'wall'|'balance'|'corner'|'mount'|'vault'|'rail'|'lower'

// Integrate the free hip and two angular springs in simulation time. The
// planted hand and the hip progressively take over the landing impulse.
// Animation drives the return to a kneeling support, then both feet.
export class FloorMotion {
  time=0
  distance=0
  travel=0
  down=0
  bend=0
  bank=0
  bounce=0
  recovery=0
  side:number
  readonly spill:boolean
  private vy=0
  private pitchRate=0
  private rollRate=0
  private riseTime=0
  private stand=0
  private force=0
  private lastImpact=0
  private quick=false
  private sign=1
  get progress(){return sat(this.time/this.duration)}
  constructor(public kind:FloorMove,public duration:number,public vx:number,public vz:number,
    impulse=0,side=1,fore=1){
    this.side=side
    this.spill=kind!=='roll'&&kind!=='skid'&&kind!=='slope'
    if(!this.spill)return
    const k=this.force=clamp(impulse/11,.38,1.47)
    this.sign=kind==='height'?1:kind==='wet'?-1:fore
    this.vy=kind==='height'?3.3:1.49*k
    this.pitchRate=(1.74+1.15*k)*this.sign
    this.rollRate=-(1.24+2.38*k)*side
    this.riseTime=.46+.27*k
    this.stand=.57+.12*k
    this.duration=this.riseTime+this.stand
  }
  advance(dt:number,quick:boolean){
    this.time+=dt
    if(!this.spill)return
    if(quick)this.quick=true
    if(this.quick&&this.time>.32&&this.time<this.riseTime){
      this.riseTime=this.time
      this.duration=this.riseTime+this.stand
    }
    const k=this.force,weight=smooth(0,.3,this.time)
    const rise=this.recovery=sat((this.time-this.riseTime)/this.stand)
    const reach=smooth(0,.43,rise),up=smooth(.27,1,rise)
    const rest=.612-.183*reach-.429*up
    const n=Math.ceil(dt*120)
    for(let j=0;j<n;j++){
      const h=dt/n
      this.vy+=h*(13.4+3.1*k)
      this.down+=h*this.vy
      if(this.down>rest){
        const hit=this.vy
        this.down=rest
        this.vy=hit>1?-hit*.16:0
        if(hit>1){
          this.pitchRate-=hit*.26*this.sign
          this.rollRate+=hit*.35*this.side
          this.lastImpact=this.time
        }
      }
      const pitch=mix((this.sign>0?.68:-.46)*weight,.67,reach)*(1-up)
      const roll=-this.side*(.47+min(.24,.19*k))*weight*(1-.74*reach)*(1-up)
      this.pitchRate+=h*(132*(pitch-this.bend)-16*this.pitchRate)
      this.rollRate+=h*(103*(roll-this.bank)-13*this.rollRate)
      this.bend+=h*this.pitchRate
      this.bank+=h*this.rollRate
    }
    this.bounce=this.lastImpact?max(0,1-(this.time-this.lastImpact)*5.8)*min(1,k):0
    this.bend*=1-smooth(.67,1,rise)
    this.bank*=1-smooth(.67,1,rise)
  }
  steer(dx:number,dz:number,grade:number,wet:number,dt:number){
    const speed=hypot(this.vx,this.vz)
    if(!speed)return
    const slide=!this.spill&&this.kind!=='roll'
    const target=slide?clamp((dx*this.vz-dz*this.vx)/speed,-.7,.7):0
    const arc=target*dt*2.36
    const decel=this.spill?10.8-2*wet:slide?(this.kind==='slope'?3.54:6.04)-1.7*wet+grade*17:3.21
    const scale=clamp(speed-decel*dt,0,slide?8.6:speed)/speed
    const {vx,vz}=this
    this.vx=(vx+arc*vz)*scale;this.vz=(vz-arc*vx)*scale
    if(slide)this.bank=damp(this.bank,-target*.47,12,dt)
  }
}
