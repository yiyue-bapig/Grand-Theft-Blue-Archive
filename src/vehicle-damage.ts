import type {Vector3} from 'three'
import type {City} from './city'
import type {Fleet} from './motors'
import type {Car} from './motors-chassis'
import type {Body} from './space'
import type {PropWorld} from './prop-world'
import type {GameCue} from './contracts'
import type {StreetLife} from './streetlife'
import {clamp,max,vec} from './math'
import {gearWear,wideImpact} from './gear-profile'

import type {Airframe} from './airframe'
type Target=Car|Airframe
type Seen={value:number;last:number;burn:boolean;seen:number}

// Gameplay reactions live on the simulation clock. Rendering and audio can
// be paused or culled without changing the life of a vehicle or its neighbours.
export class VehicleDamage {
  readonly aircraft:Airframe[]=[]
  private readonly tracked=new Map<Target,Seen>()
  removeAircraft(hull:Airframe){
    const index=this.aircraft.indexOf(hull)
    if(index>=0)this.aircraft.splice(index,1)
    hull.detach()
  }
  private readonly near=vec()
  private readonly center=vec()
  private readonly check=vec()
  private serial=0
  private tremor=0
  onLost?:(car:Car)=>void
  constructor(private city:City,private fleet:Fleet,private life:StreetLife,private props:PropWorld,private cue:GameCue){
    fleet.onWreck=(car,immediate)=>this.blast(car,immediate)
  }
  get shake(){return this.tremor}
  clear(){
    for(const [car,watch] of this.tracked)if(watch.burn)this.cue('carBurnStop',car.pos)
    this.tracked.clear()
    this.tremor=0
  }
  // Return the same object that stopped the scene query. Never replace a
  // delayed contact with whichever car happens to be nearest on arrival.
  contact(body:Body|null,at:Vector3,style:number){
    const loss=gearWear[style]
    if(!loss)return null
    const car=body?.feature==='vehicle'?this.fleet.all.find(c=>c.body===body)??this.aircraft.find(h=>h.parts.includes(body)):undefined
    const direct=car&&body?.active&&at.y>body.bottom-.3&&at.y<body.top+.3&&body.contains(at.x,at.z,.32)?car:null
    const intact=direct&&!direct.wear.wrecked
    if(intact&&style===5){
      // Only the confirmed car gets an immediate transition. A neighbouring
      // vehicle receives the regular single area event from blast().
      if('parts' in direct){
        if(direct.wear.wreck())this.blast(direct,true)
        return direct
      }
      direct.strike(at,loss)
      return this.fleet.wreckNow(direct)?direct:null
    }
    if(intact)direct.takeDamage(loss,at)
    const nearby=style===5?this.spread(at,direct,wideImpact.vehicles,.52,true):null
    return intact?direct:nearby
  }
  private clearPath(a:Vector3,b:Vector3,ignore:Body|undefined,dest:Body){
    const steps=Math.ceil(a.distanceTo(b)/.18)
    for(let j=1;j<steps;j++){
      const p=this.check.lerpVectors(a,b,j/steps)
      const o=this.city.space.obstacle(p.x,p.y-.035,p.z,.048,.07,ignore)
      if(o)return o===dest
    }
    return true
  }
  // Distance is measured to the visible car footprint, not the pivot.
  // Only the initial event can call blast. Neighbours start their own timers.
  private spread(p:Vector3,skip:Target|null,radius:number,loss:number,push=false){
    let nearest:Target|null=null,best=radius
    const cars=this.fleet.all
    for(let i=0;i<cars.length+this.aircraft.length;i++){
      const other:Target=i<cars.length?cars[i]:this.aircraft[i-cars.length]
      const b=other.body
      if(other===skip||!b.active||other.wear.wrecked)continue
      const x=p.x-b.x,z=p.z-b.z
      const u=clamp(x*b.c-z*b.s,-b.hw,b.hw)
      const v=clamp(x*b.s+z*b.c,-b.hd,b.hd)
      this.near.set(b.x+b.c*u+b.s*v,clamp(p.y,b.bottom+.18,b.top-.08),b.z-b.s*u+b.c*v)
      const d=p.distanceTo(this.near)
      if(d>=radius||!this.clearPath(p,this.near,skip?.body,b))continue
      if(skip&&skip.wear.playerCause>0)other.wear.playerCause=7
      const amount=(1-d/radius)**1.27
      if(push&&!('parts' in other))other.pushFromBurst(p,amount)
      other.takeDamage(loss*amount,this.near)
      if(d<best){nearest=other;best=d}
    }
    return nearest
  }
  private blast(car:Target,immediate:boolean){
    const p=this.center.copy(car.pos)
    p.y+=.67
    this.cue('carBlast',car.pos,1)
    const rec=this.tracked.get(car)
    if(rec)rec.burn=false
    this.spread(p,car,immediate?wideImpact.vehicles:5.45,immediate?.59:.42,immediate)
    this.props.pulse(p,immediate?wideImpact.objects:6.3,immediate?17:15,immediate||car.wear.playerCause>0)
    if(this.life.mode!=='peace')this.life.disturb(p,1)
    const near=clamp(1-this.city.studio.camera.position.distanceTo(p)/23,0,1)
    this.tremor=max(this.tremor,.85*near)
    if(!('parts' in car))this.onLost?.(car)
  }
  step(dt:number,t:number){
    const frame=++this.serial
    this.tremor*=Math.exp(-8*dt)
    const cars=this.fleet.all
    for(let i=0;i<cars.length+this.aircraft.length;i++){
      const car:Target=i<cars.length?cars[i]:this.aircraft[i-cars.length]
      const w=car.wear
      if(i>=cars.length&&w.tick(dt))this.blast(car,false)
      if(!car.body.active)continue
      let rec=this.tracked.get(car)
      if(!rec){
        rec={value:w.integrity,last:-1,burn:false,seen:frame}
        this.tracked.set(car,rec)
      }
      rec.seen=frame
      const loss=rec.value-w.integrity
      rec.value=w.integrity
      if(loss>.008&&!w.wrecked&&t-rec.last>.34){
        this.cue('carBreak',car.pos,clamp(.31+loss*3,.32,1))
        rec.last=t
      }
      if(rec.burn!==w.burning){
        if(w.burning)this.cue('carBurn',car.pos,.89)
        else if(!w.wrecked)this.cue('carBurnStop',car.pos)
        rec.burn=w.burning
      }
    }
    for(const [car,rec] of this.tracked)if(rec.seen!==frame){
      if(rec.burn)this.cue('carBurnStop',car.pos)
      this.tracked.delete(car)
    }
  }
}
