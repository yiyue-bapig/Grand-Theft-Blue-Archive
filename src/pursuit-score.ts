// Automatic reports only. Mission floors and manual star selection do not
// have to wait for a score threshold or for the next escalation window.
const threshold=[0,100,250,500,900,1500]
const delay=[0,6,12,20,30,0]
type Encounter={last:number;total:number;down:boolean}
export class PursuitScore{
  private points=0
  private time=0
  private next=0
  private last=-20
  private roadUntil=0
  private roadMax=0
  private recent=new WeakMap<object,number>()
  private fights=new WeakMap<object,Encounter>()
  private lastConflict=-10
  private incidents:number[]=[]
  get active(){return this.points>0}
  get warned(){return this.points>=60}
  select(level:number){
    this.points=threshold[level]
    this.next=this.time+delay[level]
  }
  tick(dt:number,level:number,search:boolean){
    this.time+=dt
    if(this.time-this.last>10&&this.points>threshold[level])
      this.points=Math.max(threshold[level],this.points-dt*(search?10:5))
  }
  // One accident can involve several cars and pedestrians over multiple
  // physics steps. Keep its strongest consequence, never their sum.
  accident(points:number,actor?:object){
    if(!(points>0))return 0
    if(actor){
      const last=this.recent.get(actor)
      this.recent.set(actor,this.time)
      if(last!==undefined&&this.time-last<10)return 0
    }
    if(this.time>=this.roadUntil){this.roadUntil=this.time+2.5;this.roadMax=0}
    const delta=Math.max(0,points-this.roadMax)
    this.roadMax+=delta
    return delta
  }
  conflict(guard:boolean,actor?:{down:boolean}){
    const now=this.time
    if(now-this.lastConflict<.55)return 0
    let e=actor&&this.fights.get(actor)
    if(!e||now-e.last>15){
      e={last:now,total:0,down:false}
      if(actor)this.fights.set(actor,e)
    }
    e.last=now
    let value=e.total?(guard?25:15):(guard?150:100)
    if(actor?.down&&!e.down){value+=guard?120:60;e.down=true}
    value=Math.min(value,(guard?310:185)-e.total)
    if(value<=0)return 0
    this.lastConflict=now;e.total+=value
    return value
  }
  report(level:number,value:number,ceiling:number,serious=false){
    if(!(value>0)||!Number.isFinite(value)||level>=ceiling)return false
    this.last=this.time
    const events=this.incidents
    if(serious&&(!events.length||this.time-events[events.length-1]>=4)){
      events.push(this.time)
      if(events.length>3)events.shift()
    }
    const goal=threshold[level+1]
    // Escalate only on a new event. Excess points cannot queue more stars.
    const needed=level>=3?level-1:0
    const allowed=!needed||serious&&events.length>=needed&&this.time-events[events.length-needed]<=30
    if(this.points+value>=goal&&this.time+1e-7>=this.next&&allowed){
      this.select(level+1)
      return true
    }
    this.points=Math.min(goal-1,this.points+value)
    return false
  }
}
