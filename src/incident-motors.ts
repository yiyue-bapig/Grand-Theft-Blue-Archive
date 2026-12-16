import type {Campus} from './campus-api'
import type {City} from './city'
import type {Vector3} from 'three'
import {makeCar} from './automobile'
import {isModel} from './automobile-models'
import {Car} from './motors-chassis'
import {lanePoint} from './motors-roads'
import {abs,angle,atan2,clamp,cos,half,hypot,max,min,sin,sqrt} from './math'
import {ground,type Plan} from './incident-routes'

type Shape='mini'|'rally'|'supercar'|'truck'|'patrol'
const paints={mini:0x469ee6,rally:0xff6649,supercar:0x7235cd,truck:0xf9b230,patrol:0xf6f6f0}
const cache=new WeakMap<City,Map<Shape,Car>>()
function borrow(city:City,id:Shape){
  let list=cache.get(city)
  if(!list){list=new Map();cache.set(city,list)}
  let car=list.get(id)
  if(!car){
    const kind=id==='mini'||id==='patrol'?id:'sedan'
    car=new Car(kind,makeCar(city,kind,paints[id],isModel(id)?id:undefined),city.space)
    list.set(id,car)
  }else city.space.dynamic.push(car.body)
  car.wear.reset()
  car.rig.root.userData.player=false
  car.rig.root.userData.indicator=0
  city.dynamic.add(car.rig.root)
  return car
}
function giveBack(city:City,c:Car){
  c.halt()
  c.body.active=c.rig.root.visible=false
  c.rig.root.removeFromParent()
  const bodies=city.space.dynamic,i=bodies.indexOf(c.body)
  if(i>=0)bodies.splice(i,1)
}

// Drive the same suspension, steering and tyre contact model as free traffic.
// Only a small moving window of the route is used for the progress estimate.
export class Pilot{
  private sample=lanePoint()
  private stalled=0
  private drift=0
  private gap=0
  private last=0
  private reverse=0
  private avoid=0
  private canPass=true
  private lane:number
  placed=false
  finished=false
  constructor(readonly car:Car,readonly route:Plan,public m:number,private side:number,public cruise:number){
    this.lane=side
  }
  place(city:City,at:number,allowShift=true,walker?:Vector3){
    const c=this.car
    for(const j of allowShift?[0,5.7,-5.7,11.4,17.1]:[0]){
      const p=this.route.track!.at(at+j+this.route.origin,1,this.side,this.sample)
      const y=ground(city,p.x,p.z)
      if(walker&&abs(walker.y-y)<2&&hypot(walker.x-p.x,walker.z-p.z)<c.body.hd+.53)continue
      if(y< -1||!c.clear(p.x,y,p.z,p.yaw,.08))continue
      this.m=at+j;this.stalled=this.reverse=this.avoid=0;this.lane=this.side
      this.drift=this.side
      c.wear.reset();c.place(p.x,y,p.z,p.yaw)
      c.rig.root.visible=c.body.active=this.placed=true
      return true
    }
    return false
  }
  private progress(){
    const {car,route:r}=this
    for(let i=0;i<2;i++){
      const p=r.track!.at(r.origin+this.m,1,0,this.sample)
      const x=car.pos.x-p.x,z=car.pos.z-p.z
      this.drift=x*cos(p.yaw)-z*sin(p.yaw)
      const along=x*sin(p.yaw)+z*cos(p.yaw)
      this.m+=clamp(along/max(.62,1-p.curve*this.drift),-.95,.95)
      if(abs(along)<.002)break
    }
  }
  private consider(b:Car){
    const a=this.car
    if(a===b||!b.body.active||abs(a.pos.y-b.pos.y)>1.43)return
    const x=b.pos.x-a.pos.x,z=b.pos.z-a.pos.z
    if(x*x+z*z>25**2)return
    // Project traffic onto the bend before comparing lanes. In a corner the
    // normal to the bonnet can point straight into the adjacent lane.
    const r=this.route,path=r.track!
    let d=x*a.body.s+z*a.body.c,lateral=0,yaw=0
    for(let i=0;i<3;i++){
      const p=path.at(r.origin+this.m+d,1,0,this.sample)
      const dx=b.pos.x-p.x,dz=b.pos.z-p.z
      yaw=p.yaw
      lateral=dx*cos(yaw)-dz*sin(yaw)
      const along=dx*sin(yaw)+dz*cos(yaw)
      d+=clamp(along/max(.64,1-p.curve*lateral),-7,7)
      if(abs(along)<.03)break
    }
    if(d< -8||d>24)return
    const c=cos(b.yaw-yaw),s=abs(sin(b.yaw-yaw))
    const width=a.body.hw+b.body.hw*abs(c)+b.body.hd*s+.19
    if(abs(lateral+this.side)<width)this.canPass=false
    if(d<.2||abs(lateral-this.drift)>width)return
    const dist=d-a.body.hd-b.body.hd*abs(c)-b.body.hw*s
    if(dist<this.gap){this.gap=dist;this.last=max(0,b.speed*c)}
  }
  private scan(h:Campus,rivals:Pilot[]){
    this.gap=Infinity;this.last=0;this.canPass=true
    for(const c of h.g.fleet.all)this.consider(c)
    for(const rival of rivals)this.consider(rival.car)
    if(this.gap<19.5&&this.last+1<this.cruise&&this.canPass&&this.avoid<=0)this.avoid=3.55
  }
  step(h:Campus,drivers:Pilot[],dt:number,stopAt:number,t:number){
    const {car:c,route:r}=this,path=r.track!,v=max(0,c.speed)
    if(!this.placed){
      if((this.stalled-=dt)<=0&&!this.place(h.g.city,this.m,true,h.g.active?undefined:h.pos))this.stalled=.6
      return
    }
    this.avoid=max(0,this.avoid-dt)
    this.scan(h,drivers)
    this.lane+=clamp((this.avoid>0?-this.side:this.side)-this.lane,-dt*3.15,dt*3.15)
    const m=this.m+r.origin
    let desired=min(this.cruise,sqrt(max(0,stopAt-this.m)*9),sqrt(this.last**2+13*max(0,this.gap-.87)))
    if(this.avoid>0&&this.drift*this.side>-.8)desired=min(desired,7.8)
    let waiting=false
    if(!h.g.active&&abs(h.pos.y-c.pos.y)<2&&h.pos.distanceToSquared(c.pos)<18**2){
      const x=h.pos.x-c.pos.x,z=h.pos.z-c.pos.z
      const d=x*c.body.s+z*c.body.c
      if(d>0&&abs(x*c.body.c-z*c.body.s)<2){
        desired=min(desired,sqrt(12*max(0,d-c.body.hd-1.52)))
        waiting=true;this.reverse=0
      }
    }
    // Look through the bend for the braking point, not just the next sample.
    for(let d=0;d<=23;d+=3){
      const k=path.curveAt(m+d,1),bend=max(.004,abs(k)/max(.54,1-k*this.lane))
      const steering=c.spec.turn**2*max(.18,Math.tan(c.spec.lock)*.86/(bend*c.spec.base)-1)
      desired=min(desired,sqrt(min(8.5/bend,steering)+12*max(0,d-4)))
    }
    const p=path.at(m+clamp(3.15+v*.305,3.4,8),1,this.lane,this.sample)
    const dx=p.x-c.pos.x,dz=p.z-c.pos.z,curvature=2*(dx*c.body.c-dz*c.body.s)/max(2,dx*dx+dz*dz)
    const steer=Math.atan(curvature*c.spec.base*(1+(v/c.spec.turn)**2))/c.spec.lock
    desired*=1-.65*clamp(abs(angle(atan2(dx,dz)-c.yaw))-.47,0,1)
    this.reverse=max(0,this.reverse-dt)
    if(this.reverse>0)c.drive(dt,-steer,-.56)
    else{
      const stop=desired<.35||v>desired+.37
      c.drive(dt,steer,stop?0:clamp(desired-v,0,1),false,stop)
    }
    this.progress()
    this.finished||=this.m>=r.gates.at(-1)!.m
    const stuck=!waiting&&this.m<stopAt-2&&(abs(c.speed)<.42&&this.reverse<=0||abs(this.drift)>4.2||c.wear.disabled)
    this.stalled=stuck?this.stalled+dt:0
    if(this.stalled>2&&this.stalled<2+dt*1.1&&!c.wear.disabled&&this.gap>2)this.reverse=.82
    if(this.stalled>4&&h.pos.distanceToSquared(c.pos)>18**2){
      if(!this.place(h.g.city,this.m-6))this.stalled=3
    }
    if(c.pos.distanceToSquared(h.pos)<145**2)c.rig.update(dt,c.speed,c.steer,c.brake,true,t,true)
  }
}

export class MotorShow{
  readonly drivers:Pilot[]=[]
  readonly wrecks:Car[]=[]
  private crashed=false
  private lastHit=0
  private finished=false
  constructor(private h:Campus,readonly route:Plan,private live:boolean){
    const {city}=h.g,r=route
    const driver=(shape:Shape,m:number,lane:number,speed:number)=>{
      const d=new Pilot(borrow(city,shape),route,m,lane,speed)
      this.drivers.push(d)
      d.place(city,m,true,h.g.active?undefined:h.pos)
    }
    switch(r.id){
      case 'sprint':driver('rally',6,1.55,14.8);driver('mini',12,-1.55,16.1);break
      case 'gold':driver('truck',10,-1.35,8.55);break
      case 'crown':driver('supercar',13,-1.5,12.4);break
      case 'chase':
        if(!live){driver('mini',20,-1.52,15);driver('patrol',7,-1.52,16.8)}
        break
      case 'crash':{
        const cars=[borrow(city,'rally'),borrow(city,'mini'),borrow(city,'truck')]
        this.wrecks.push(...cars)
        // Stage only a free lane. Never relocate a parked or occupied car.
        for(const z of [-62.22,-65.72])for(const x of [-24,-32,-16,-40,-8]){
          const slots=[x,x-8.1,x-17.4]
          if(!cars.every((c,i)=>c.clear(slots[i],ground(city,slots[i],z),z,half,.28)))continue
          if(slots.some(u=>hypot(h.pos.x-u,h.pos.z-z)<3.1))continue
          cars.forEach((c,i)=>{
            c.place(slots[i],ground(city,slots[i],z),z,half,[0,5.5,10.8][i])
            c.body.active=c.rig.root.visible=true
            c.rig.root.userData.indicator=2
          })
          return
        }
        break
      }
    }
  }
  get ready(){return this.wrecks.every(c=>c.body.active)}
  step(dt:number,t:number,clock:number,go:boolean){
    const {h,route:r}=this
    if(this.finished)return
    if(this.wrecks.length){
      for(const c of this.wrecks){
        if(!c.body.active)continue
        const stop=clock>1.56||c.impact>1
        c.drive(dt,0,0,false,stop,clock>2.6)
        c.rig.update(dt,c.speed,c.steer,true,true,t,clock<2.6)
        if(c.impact>1&&clock-this.lastHit>.24){
          h.call('action:sfx','event',c.pos,.59)
          h.call('world:alert',c.pos,.62)
          this.lastHit=clock
          if(!this.crashed){this.crashed=true;h.call('friend:react',c.pos,'watch',19)}
        }
      }
    }
    for(const d of this.drivers){
      if(!go){d.car.rig.update(dt,0,0,true,true,t,true);continue}
      const limit=this.live&&r.id!=='crown'?r.gates.at(-1)!.m+(r.id==='gold'?5:18):Infinity
      d.step(h,this.drivers,dt,limit,t)
    }
  }
  clear(){
    if(this.finished)return
    this.finished=true
    for(const d of this.drivers)giveBack(this.h.g.city,d.car)
    for(const car of this.wrecks)giveBack(this.h.g.city,car)
    this.drivers.length=this.wrecks.length=0
  }
}
