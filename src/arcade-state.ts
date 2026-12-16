import {gearCapacity,gearCycle,gearLoadTime} from './gear-profile'
import {clamp,max} from './math'

// Per-slot counters are independent of presentation. Switching away never
// transfers a pending refill to another slot, even across a saved game.
export class ArcadeState {
  private readonly counts:number[]=[...gearCapacity]
  private readonly waits:number[]=gearCapacity.map(()=>0)
  private active=0
  private buffered=0
  private reloadTime=0
  private reloadQueued=false
  private lastCue=0
  private triggerLock=false
  get style(){return this.active}
  get ammo(){return this.counts[this.active]}
  get reload(){return this.reloadTime}
  get charging(){return this.reloadTime>0}
  count(index:number){return this.counts[index]}
  select(i:number,pressed=false){
    if(i===this.active||!Number.isInteger(i)||i<0||i>=gearCapacity.length)return false
    this.cancel()
    this.active=i
    this.triggerLock=pressed
    return true
  }
  manual(){
    if(this.active&&this.ammo<gearCapacity[this.active]&&!this.charging)this.reloadQueued=true
  }
  cancel(){
    this.buffered=this.reloadTime=this.lastCue=0
    this.triggerLock=this.reloadQueued=false
  }
  snapshot(){return this.counts.slice()}
  restore(state?:{ammo?:number[];energy?:number[]}){
    this.cancel()
    this.active=0
    for(let i=1;i<gearCapacity.length;i++){
      const amount=state?.ammo?.[i],previous=state?.energy?.[i],cap=gearCapacity[i]
      const n=Number.isFinite(amount)?amount!:Number.isFinite(previous)?previous!*cap:cap
      this.counts[i]=clamp(Math.round(n),0,cap)
      this.waits[i]=0
    }
  }
  step(dt:number,ready:boolean,clear:boolean,tap:boolean,held:boolean){
    for(let i=1;i<this.waits.length;i++)this.waits[i]=max(0,this.waits[i]-dt)
    this.lastCue=max(0,this.lastCue-dt)
    const s=this.active
    if(!s||!ready){
      this.cancel()
      this.triggerLock=held
      return ''
    }
    if(!held)this.triggerLock=false
    if(this.charging){
      this.buffered=0
      this.reloadTime+=dt/gearLoadTime[s]
      if(this.reloadTime>=1){
        this.counts[s]=gearCapacity[s]
        this.reloadTime=0
        return 'full'
      }
      if(tap&&!this.ammo&&!this.lastCue){
        this.lastCue=.38
        return 'empty'
      }
      return ''
    }
    this.buffered=tap?.34:max(0,this.buffered-dt)
    if(!clear)return ''
    if(this.reloadQueued||!this.ammo){
      this.buffered=0
      if(this.waits[s]>max(.08,gearCycle[s]-.213))return ''
      this.reloadQueued=false
      this.reloadTime=Math.min(.99,dt/gearLoadTime[s])
      this.lastCue=.35
      return 'load'
    }
    if(this.waits[s]>0||this.triggerLock||!(this.buffered>0||(s===2||s===3)&&held))return ''
    this.buffered=0;this.counts[s]--;this.waits[s]=gearCycle[s]
    return 'play'
  }
}
