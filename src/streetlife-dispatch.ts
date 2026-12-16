import type {Campus} from './campus-api'
import type {Car,Traffic} from './motors-chassis'
import {lanePoint,type Circuit} from './motors-roads'
import type {Vector3} from 'three'
import {abs,hypot,min} from './math'
import {recoveryFor} from './world-recovery'

type Job='patrol'|'truck'|'sports'|'taxi'|'tow'
type Run={car:Car,left:number}
type Rescue={truck:Car,wreck:Car,work:number,age:number}
type Pair={lead:Car,escort:Car,left:number}
type Reaction=(at:Vector3,amount:number,kind:'chase'|'crash')=>void

// Traffic runs use the real street fleet, not mission props. They never
// acquire the player's pursuit state, activity icons or start/finish gates.
export class StreetDispatch{
  private readonly runs=new Set<Run>()
  private readonly spot=lanePoint()
  private pair?:Pair
  private rescue?:Rescue
  private towRest=0
  private reports=0
  private delay=18
  private turn=0
  private step=0
  private nextStop=new WeakMap<Car,number>()
  constructor(private h:Campus,private react:Reaction){}
  private street(point:Vector3,maxGap:number){
    let route:Circuit|undefined,station=0
    for(const path of this.h.g.fleet.roadMap.circuits){
      const at=path.nearest(point)
      const p=path.at(at,1,0,this.spot)
      const gap=hypot(p.x-point.x,p.z-point.z)
      if(gap<maxGap){maxGap=gap;route=path;station=at}
    }
    if(route)return {route,station}
  }
  private dispatch(job:Job,path:Circuit,station:number,dir:number,speed:number,seconds:number){
    const car=this.h.g.fleet.streetDriver(job,path,station,dir,speed)
    if(car)this.runs.add({car,left:seconds})
    return car
  }
  private retire(run:Run,force=false){
    const {h}=this,{car}=run
    if(!car.body.active||!car.traffic){
      // A takeover belongs to the driver's ordinary reclaim sequence.
      if(car.body.active&&!car.traffic&&run.left> -9&&!force)return
      this.runs.delete(run)
      return
    }
    if(!force){
      const policy=recoveryFor(h.g.city)
      if(car.wear.burning||policy.retained(car)||!policy.canPlace(car.pos,h.pos,5))return
    }
    if(h.g.fleet.finishStreetDriver(car))this.runs.delete(run)
  }
  private endChase(){
    if(!this.pair)return
    const {lead,escort}=this.pair
    escort.rig.root.userData.offDuty=true
    if(lead.traffic)lead.traffic.cruise=8.4
    if(escort.traffic)escort.traffic.cruise=8
    this.pair=undefined
  }
  private schedule(){
    const h=this.h,f=h.g.fleet
    if(this.runs.size>=2||this.rescue)return false
    const near=this.street(h.pos,37)
    if(!near)return false
    const {route,station}=near
    const enabled=h.g.opt?.flow!==false&&h.g.life.mode==='free'&&h.read?.<{enabled?:boolean}|null>('incidents',null)?.enabled!==false
    const chase=enabled&&this.turn%4===0&&this.runs.size===0
    const job=chase?'sports':this.turn%2===0?'patrol':this.turn%4===1?'taxi':'truck'
    for(const delta of [37,51,66,81]){
      for(const dir of [1,-1]){
        const at=station-dir*delta
        const lead=this.dispatch(job,route,at,dir,chase?14.8:job==='truck'?6.8:8.3,chase?31:34)
        if(!lead)continue
        if(chase){
          const escort=this.dispatch('patrol',route,at-dir*14,dir,15.6,33)
          if(!escort){
            // Both must have a free staging position before the next frame.
            f.finishStreetDriver(lead)
            this.runs.clear()
            continue
          }
          escort.rig.root.userData.offDuty=false
          this.pair={lead,escort,left:20}
          h.call('news:traffic','街头追逐','赤鸢跑车与玄龙门巡逻车驶过街区，路人纷纷避让。',h.zone)
        }
        this.turn++
        return true
      }
    }
    return false
  }
  private escort(dt:number,free:boolean){
    if(!this.pair)return
    const {escort,lead}=this.pair,a=lead.traffic,b=escort.traffic
    const gap=escort.pos.distanceTo(lead.pos)
    if(!free||this.h.g.life.mode!=='free'||this.h.g.opt?.flow===false||(this.pair.left-=dt)<=0||!a||!b||!lead.body.active||!escort.body.active||
      lead.wear.disabled||escort.wear.disabled||gap>49||lead===this.h.g.fleet.transferCar){
      this.endChase()
      return
    }
    b.cruise=min(16.4,a.cruise+(gap-14)*.23)
    if(lead.pos.distanceToSquared(this.h.pos)<33**2){
      this.react(lead.pos,.55,'chase')
      this.h.g.fleet.alertTraffic(escort.pos,.65,true)
    }
  }
  private inspect(c:Car,t:Traffic,seconds:number){
    if(c.wear.disabled||!c.grounded||t.stop||c.contactLock||c.tumbling||c.skidding||abs(c.speed)>.11)return
    t.stop={m:t.m,lane:t.lane,depart:this.h.time+seconds}
    c.rig.root.userData.flashUntil=this.h.time+seconds-.55
    return true
  }
  private roadside(dt:number){
    const h=this.h,f=h.g.fleet
    this.towRest-=dt;this.reports-=dt
    let candidate:Car|undefined,best=51**2
    for(const c of f.all){
      const t=c.traffic
      if(!t||c===f.transferCar||c.police||c.rig.root.userData.streetService||!c.body.active)continue
      const d=c.pos.distanceToSquared(h.pos)
      if(d>51**2)continue
      if(c.wear.wrecked){
        if(!this.rescue&&this.towRest<=0&&d<best&&c.grounded&&!c.tumbling&&!c.rig.root.userData.tethered){
          candidate=c;best=d
        }
      }else if(t.pause>1.95&&c.wear.integrity<.985&&this.reports<=0&&
        (this.nextStop.get(c)??0)<=h.time&&this.inspect(c,t,5.8)){
        this.reports=4.2
        this.nextStop.set(c,h.time+28)
        this.react(c.pos,.77,'crash')
      }
    }
    if(!candidate||this.runs.size>=3)return
    this.towRest=4
    const near=this.street(candidate.pos,6.5)
    if(!near)return
    const {route,station}=near
    const d=route.at(station,1,0,this.spot)
    const side=(candidate.pos.x-d.x)*Math.cos(d.yaw)-(candidate.pos.z-d.z)*Math.sin(d.yaw)
    const dir=side>0?-1:1
    for(const back of [34,45,62,83,105]){
      const truck=this.dispatch('tow',route,station-dir*back,dir,9.45,56)
      if(!truck)continue
      this.rescue={truck,wreck:candidate,age:0,work:0}
      this.towRest=63
      h.call('news:traffic','道路清障','云梯救援车已出发，前往街区处理事故车辆。',h.zone)
      break
    }
  }
  private service(dt:number,free:boolean){
    const current=this.rescue
    if(!current)return
    const {truck,wreck}=current,t=truck.traffic
    if(!free||!t||!truck.body.active||!wreck.body.active||truck.wear.disabled||
      !wreck.wear.wrecked||(current.age+=dt)>44){
      if(t)t.cruise=7.4
      this.rescue=undefined
      return
    }
    const d=truck.pos.distanceTo(wreck.pos)
    truck.rig.root.userData.flashUntil=this.h.time+.93
    if(d>17){t.cruise=8.8;return}
    t.cruise=d>11?3.2:1.5
    if((d<11||d<16.5&&abs(truck.speed)<.12)&&current.work<7.5){
      t.pause=.75
      if(abs(truck.speed)<.12){
        if(!current.work)this.inspect(truck,t,7.1)
        current.work+=dt
      }
    }
    // The normal city recovery policy keeps the wreck in sight until
    // both the obstruction and the truck are well clear of the camera.
    if(current.work>=7.5&&this.h.g.fleet.towStreetWreck(wreck)){
      t.cruise=7.4
      this.rescue=undefined
    }
  }
  update(dt:number){
    const h=this.h,f=h.g.fleet
    if(!f?.streetDriver||!f.roadMap.circuits.length||dt<=0)return
    this.step+=dt
    if(this.step<.32)return
    dt=this.step;this.step=0
    const free=h.free&&!h.pending&&!f.stars&&f.density>=1/24&&!h.call('incidents:active')&&
      !h.call('venue:inside')&&!h.call('action:fly')&&!h.call('waters:diving')&&abs(h.pos.y)<8
    this.escort(dt,free)
    this.service(dt,free)
    for(const run of this.runs){
      const car=run.car
      run.left-=dt
      if(!free||!car.body.active||run.left<=0||car.pos.distanceToSquared(h.pos)>133**2)this.retire(run)
    }
    if(!free)return
    this.roadside(dt)
    if((this.delay-=dt)<=0)this.delay=this.schedule()?42+Math.random()*21:6
  }
  reset(){
    this.endChase()
    this.rescue=undefined
    for(const run of this.runs)this.retire(run,true)
    this.runs.clear()
    this.step=this.reports=this.towRest=0
    this.nextStop=new WeakMap()
    this.delay=18
  }
}

