import type {City} from './city'
import {makeCar} from './automobile'
import {Car,type CarType} from './motors-chassis'
import {lanePoint,type Circuit} from './motors-roads'
import {abs,angle,atan2,clamp,cos,max,min,sin,sqrt} from './math'
import {crossing,type Gate,type Trail} from './races-road'

const p=lanePoint()
type Driver={
  car:Car; m:number; lane:number; cruise:number; stuck:number; finished:boolean; cross:number
}
function trafficSpeed(a:Car,b:Car,s:number,c:number,yaw:number){
  if(a===b)return Infinity
  const x=b.pos.x-a.pos.x,z=b.pos.z-a.pos.z
  const f=x*s+z*c
  if(f<=0||f>18||abs(x*c-z*s)>a.body.hw+b.body.hw+.31)return Infinity
  const gap=max(0,f-a.body.hd-b.body.hd-1.25)
  return sqrt(max(0,b.speed*cos(b.yaw-yaw))**2+13*gap)
}

// Project only onto the current bend. Being nudged onto an adjacent leg
// cannot skip half the race, and finding rank never scans the whole ring.
function station(path:Circuit,car:Car,m:number){
  for(let i=0;i<2;i++){
    path.at(m,1,0,p)
    const x=car.pos.x-p.x,z=car.pos.z-p.z
    const along=x*sin(p.yaw)+z*cos(p.yaw)
    m+=clamp(along/max(.6,1-p.curve*(x*cos(p.yaw)-z*sin(p.yaw))),-1,1)
    if(abs(along)<.003)break
  }
  return m
}

// These cars have the normal four wheel contacts and collision solver.
// Keep them out of the persistent traffic roster and remove their bodies
// between races. Their meshes share the city's existing car prototypes.
export class Pack {
  private pool:Car[]=[]
  drivers:Driver[]=[]
  private path!:Circuit
  private finish=0
  private end!:Gate
  private escort=false
  private origin=0
  player=0
  get tail(){return this.drivers.at(-1)!}
  get behind(){return this.tail.m-this.player}
  get place(){
    let rank=1
    for(const d of this.drivers)if(d.finished||d.m>this.player)rank++
    return rank
  }
  // Each driver's fraction within the latest tick breaks close finishes
  // in physical crossing order, independent of the update order.
  result(fraction:number){
    let rank=1
    for(const d of this.drivers)if(d.finished&&d.cross<fraction)rank++
    return rank
  }
  constructor(private city:City){}
  private put(d:Driver,m:number){
    const a=d.car
    this.path.at(m,1,d.lane,p)
    const y=this.city.space.ground(p.x,p.z,.42,a.body,false).height
    if(!a.clear(p.x,y,p.z,p.yaw,.08))return false
    a.place(p.x,y,p.z,p.yaw)
    a.wear.reset()
    d.m=m;d.stuck=0
    return true
  }
  start(r:Trail,escort:boolean,look?:number){
    this.path=r.track!
    this.escort=escort
    this.origin=this.player=r.origin
    this.end=r.points.at(-1)!
    const end=this.end.pos
    this.finish=this.path.nearest({x:end[0],z:end[2]})
    if(this.finish<this.origin)this.finish+=this.path.length
    const add=(i:number,kind:CarType,color:number,gap:number,lane:number,cruise:number)=>{
      let a=this.pool[i]
      if(!a)a=this.pool[i]=new Car(kind,makeCar(this.city,kind,color),this.city.space)
      else this.city.space.dynamic.push(a.body)
      const d:Driver={car:a,m:0,lane,cruise,stuck:0,finished:false,cross:Infinity}
      this.drivers.push(d)
      let clear=false
      for(const offset of [0,2,4,6,-2,-4]){
        if(this.put(d,this.origin+gap+offset)){clear=true;break}
      }
      if(!clear)return false
      a.rig.root.visible=a.body.active=true
      this.city.dynamic.add(a.rig.root)
      a.rig.update(0,0,0,false,true,0,true)
      return true
    }
    if(escort)return add(3,'patrol',0xf6f6f0,24,-1.55,10.6)&&add(4,'patrol',0xf6f6f0,12,-1.55,12)
    // The invited classmate takes the yellow or blue car corresponding
    // to the seated driver family already built for that chassis.
    const blue=look===1||look===3
    return add(0,'mini',0xffc343,blue?6.5:0,blue?-2:2,blue?12.3:15.2)&&
      add(1,'sedan',0x539bdb,blue?0:6.5,blue?2:-2,blue?15.2:12.3)&&
      add(2,'mini',0xef7964,6.5,2,17.6)
  }
  clear(){
    const list=this.city.space.dynamic
    for(const {car} of this.drivers){
      car.halt()
      car.body.active=car.rig.root.visible=false
      car.rig.root.removeFromParent()
      const i=list.indexOf(car.body)
      if(i>=0)list.splice(i,1)
    }
    this.drivers.length=0
  }
  // Brake before each tight corner. The permissible wheel angle falls
  // with speed, so a long sedan starts braking earlier.
  private pilot(d:Driver,player:Car,dt:number){
    const {car:a,m,lane}=d,v=max(0,a.speed),path=this.path
    a.weatherGrip=player.weatherGrip
    let speed=d.cruise
    if(this.escort&&d===this.tail){
      const leader=this.drivers[0]
      speed=clamp(leader.car.speed+.88*(leader.m-m-11.8),0,d.cruise)
    }
    // Leave enough space beyond the finish for the player to clear the
    // line even at the back of the legal 20 m following window.
    const runout=this.escort?d===this.tail?24:36:26
    if(d.finished)speed=min(speed,sqrt(13*max(0,this.finish+runout-m)))
    // Probe the curvature under the front axle and across the braking distance.
    for(let s=0;s<=24;s+=3){
      const k=path.curveAt(m+s,1)
      const bend=abs(k)/max(.58,1-k*lane)
      const cap=min(8.9/max(.006,bend),a.spec.turn**2*max(.22,Math.tan(a.spec.lock)*.88/(max(.006,bend)*a.spec.base)-1))
      speed=min(speed,sqrt(cap+14*max(0,s-5)))
    }
    path.at(m,1,0,p)
    const s=sin(p.yaw),c=cos(p.yaw)
    // Use measured longitudinal and sideways separation for following and
    // overtaking. A slower driver leaves the opposite lane free.
    speed=min(speed,trafficSpeed(a,player,s,c,p.yaw))
    for(const other of this.drivers)speed=min(speed,trafficSpeed(a,other.car,s,c,p.yaw))
    const look=clamp(3.2+.31*v-3.5*abs(p.curve),3.1,8)
    path.at(m+look/max(.67,1-p.curve*lane),1,lane,p)
    const x=p.x-a.pos.x,z=p.z-a.pos.z
    const curvature=2*(x*a.body.c-z*a.body.s)/max(2,x*x+z*z)
    const error=abs(angle(atan2(x,z)-a.yaw))
    speed*=1-.65*clamp((error-.44)/1.36,0,1)
    const steer=Math.atan(curvature*a.spec.base*(1+(v/a.spec.turn)**2))/a.spec.lock
    const brake=a.speed>speed+.38||speed<.35
    const beforeX=a.pos.x,beforeZ=a.pos.z
    a.drive(dt,steer,brake?0:clamp((speed-a.speed)*.95,0,1),false,brake)
    d.m=station(path,a,m)
    if(d.finished){d.cross=-1;return}
    if(abs(d.m-this.finish)<2){
      const f=crossing(this.end,beforeX,beforeZ,a)
      if(f!==undefined&&f>=0){d.finished=true;d.cross=f;return}
    }
    path.at(d.m,1,0,p)
    const lost=abs((a.pos.x-p.x)*cos(p.yaw)-(a.pos.z-p.z)*sin(p.yaw))>4.6||a.wear.disabled||d.m>this.finish+1
    d.stuck=lost||v<.48&&speed>1?d.stuck+dt:0
    if(d.stuck>2.4){
      // Recovery loses progress. Never grant an unearned finish for a spin.
      for(let back=6;back<25;back+=5)if(this.put(d,max(this.origin,min(this.finish,m)-back)))break
    }
  }
  step(player:Car,dt:number,time:number){
    this.player=station(this.path,player,this.player)
    for(const d of this.drivers){
      this.pilot(d,player,dt)
      const a=d.car
      a.rig.update(dt,a.speed,a.steer,a.brake,true,time,true)
    }
  }
}
