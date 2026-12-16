import type {Car} from './motors-chassis'
import type {FrameInput,GameCue} from './contracts'
import {max,min,damp} from './math'

/** One press commits a complete jet pulse. The recharge clock belongs to
 * the driver, not the car, so changing vehicles does not grant a free pulse. */
export class Nitro {
  unlimited=false
  amount=1
  cooldown=0
  power=0
  private duration=1.35
  private remaining=0
  private held=false
  private car:Car|null=null
  constructor(private cue:GameCue){}
  readyRace(){
    this.stop()
    this.amount=1;this.cooldown=0;this.held=false
  }
  private end(){
    if(this.car){
      this.car.nitro=this.car.jetKick=0
      if(this.remaining>0)this.cue('nitroEnd',this.car.pos,.8)
    }
    if(this.remaining>0&&!this.unlimited)this.cooldown=.72
    this.remaining=0
  }
  stop(){
    this.end()
    this.car=null;this.power=0
  }
  step(dt:number,car:Car|null,h:FrameInput,stopping:boolean){
    if(car!==this.car){this.stop();this.car=car}
    const held=h.down('ShiftLeft'),pressed=h.tap('ShiftLeft')||held&&!this.held
    this.held=held
    if(this.unlimited){this.amount=1;this.cooldown=0}
    const allowed=car&&!stopping&&!h.tap('KeyF')&&!h.down('Space')&&h.y>=0&&car.speed>=-.05&&
      !car.wear.disabled&&!car.tumbling
    if(!allowed&&this.remaining>0)this.end()
    if(!this.remaining){
      if(this.cooldown>0)this.cooldown=max(0,this.cooldown-dt)
      else this.amount=min(1,this.amount+dt/3.25)
      if(car&&allowed&&car.grounded&&this.amount>=1&&!this.cooldown&&(pressed||this.unlimited&&held)){
        this.duration=car.rig.root.userData.boostDuration??1.35
        this.remaining=this.duration
        this.cue('nitroStart',car.pos,1)
      }
    }
    if(car&&this.remaining>0){
      const age=this.duration-this.remaining
      const force=min(1,this.remaining/.16)
      // Smooth bounded impulse in the first quarter-second, followed by
      // a sustained jet. No instant velocity writes or repeated key pulses.
      car.jetKick=max(0,1-age/.31)**2
      car.nitro=force
      this.power=damp(this.power,force,age<.12?36:19,dt)
      if(this.remaining<=dt+1e-6){
        this.end()
      }else this.remaining-=dt
      if(!this.unlimited)this.amount=this.remaining/this.duration
    }else{
      this.power=damp(this.power,0,17,dt)
      if(this.power<.003)this.power=0
      if(car)car.nitro=car.jetKick=0
    }
  }
}
