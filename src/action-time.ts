import type {Game} from './game'
import type {Panel} from './inputs'
import {abs,clamp,damp,max,min,smooth} from './math'

// The two overlays own input, but the street keeps its fixed timestep.
export const worldRuns=(p:Panel)=>p==='play'||p==='menu'||p==='phone'

export type ActionFlags={
  gravity?:number;elastic?:boolean;traffic?:boolean;freeze?:boolean
  hero?:boolean;giant?:boolean;chaos?:boolean;active?:string
}

// Wall time is used only for the brief camera accent. World time, collision
// and activity clocks continue to consume the very same 60 Hz steps.
export class ActionTime {
  private duration=0
  private remaining=0
  private ratio=1
  private cooldown=0
  private motion=1
  private keepMoving=0
  strength=0
  enabled=true
  clear(){
    this.remaining=this.strength=this.keepMoving=0
    this.motion=this.ratio=1
  }
  accent(ratio:number,seconds:number){
    if(!this.enabled||this.cooldown>0||!(seconds>0&&ratio>0)||!Number.isFinite(seconds+ratio))return false
    this.duration=this.remaining=clamp(seconds,.09,.92)
    this.ratio=clamp(ratio,.22,.95)
    this.cooldown=3.5
    return true
  }
  rate(dt:number,g:Game){
    const input=g.input
    if(!worldRuns(input.panel))return 0
    this.cooldown=max(0,this.cooldown-dt)
    const forced=!!g.jobs.run||!!g.games.site||g.leisure.active||g.live.editing
    if(forced)this.clear()
    else if(!this.enabled){
      // Disabling cinematic accents must not unfreeze the laboratory clock.
      this.duration=this.remaining=this.strength=0
      this.ratio=1
    }
    if(input.wheeling)return .13
    let rate=1
    if(this.remaining>0){
      const u=1-this.remaining/this.duration
      this.strength=smooth(0,.12,u)*(1-smooth(.48,1,u))
      rate=1-this.strength*(1-this.ratio)
      this.remaining=max(0,this.remaining-dt)
    }else this.strength=0
    if(!forced&&g.live.call<ActionFlags|undefined>('action:flags')?.freeze){
      const moving=!!(input.x||input.y||input.tapped.size||input.down('Space')||input.down('Mouse0')||
        input.down('KeyE')||g.transferring||g.walker.motion.state==='lift')
      if(moving)this.keepMoving=.16
      else this.keepMoving=max(0,this.keepMoving-dt)
      const pace=g.active?abs(g.active.speed):g.walker.motion.speed
      const speed=Number.isFinite(pace)?pace:0
      const desired=this.keepMoving>0?1:max(.034,smooth(.01,g.active?5:1.82,speed))
      // Immediately wake from stasis on input, including a one-tick tap.
      this.motion=moving?1:damp(this.motion,desired,13,dt)
      rate=min(rate,this.motion)
    }else this.motion=1
    return rate
  }
}
