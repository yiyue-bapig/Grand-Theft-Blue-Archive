import type {Object3D,Vector3} from 'three'
import type {City,Interaction} from './city'
import {Body} from './space'
import type {Build} from './geometry'
import type {Motion} from './kisaki'
import {abs,clamp,cos,hypot,max,min,sat,sin,smooth,vec} from './math'

const cabins=new WeakMap<City,TowerCab>()
const doors=new WeakMap<Interaction,TowerDoor>()
const lifts=new WeakMap<Interaction,TowerStop>()
export const towerCab=(city:City)=>cabins.get(city)
export const towerDoor=(a:Interaction)=>doors.get(a)
export const towerLift=(a:Interaction)=>lifts.get(a)
export const panelWidth=1.16,panelZ=2.473
type People=readonly {pos:Vector3}[]
type Leaf={mesh:Object3D;body:Body}

// The two sliding leaves share a call button, time and interlock. Even
// when fully open their original capsules must clear the centre aisle.
class TowerDoor{
  phase=0
  hold=0
  private age=0
  constructor(readonly station:TowerStop,readonly action:Interaction,
    private left:Leaf,private right:Leaf){
    doors.set(action,this)
    this.set(0)
  }
  get hint(){
    const {cab}=this.station
    return cab.arriving(this.station)?cab.requestOpen?'取消到站开门':'到站自动开门':
      this.action.open?'合上电梯门':cab.parked(this.station)?'打开电梯门':'呼叫电梯并开门'
  }
  near(p:Vector3){
    const cab=this.station.cab,z=cab.depth(p)
    return z>=1.96&&abs(cab.across(p))<2.82
  }
  press(){this.station.cab.call(this.station)}
  set(phase:number){
    this.phase=this.action.value=phase
    const q=smooth(0,1,phase),cab=this.station.cab
    for(let i=0;i<2;i++){
      const {mesh,body}=i===0?this.left:this.right
      const x=(i?1:-1)*panelWidth*(.5+q)
      body.x=mesh.position.x=cab.origin.x+x*cab.c+panelZ*cab.s
      body.z=mesh.position.z=cab.origin.z-x*cab.s+panelZ*cab.c
      body.active=phase<1
    }
  }
  private blocked(p:Vector3){
    const cab=this.station.cab
    return abs(p.y-this.station.item.pos.y)<1.62&&abs(cab.depth(p)-panelZ)<.424&&
      abs(cab.across(p))<panelWidth+.312
  }
  update(dt:number,p:Vector3,people:People){
    const cab=this.station.cab,a=this.action
    this.hold=max(0,this.hold-dt)
    if(cab.waiting(this.station))a.open=true
    if(!this.phase&&!a.open)return
    if(cab.occupied||cab.busy){
      this.age=0
      a.open=cab.waiting(this.station)||this.hold>0
    }else if(a.open){
      // Remain available to a visitor inside the car or about to leave it.
      const d=cab.depth(p)
      if(abs(p.y-this.station.item.pos.y)<.65&&d> -2.44&&d<3.53&&abs(cab.across(p))<1.82)this.age=0
      else if((this.age+=dt)>3.25)a.open=false
    }else this.age=0
    if(!a.open&&this.phase>0){
      let occupied=this.blocked(p)
      for(let i=0;!occupied&&i<people.length;i++)occupied=this.blocked(people[i].pos)
      if(occupied){a.open=true;this.hold=.56;this.age=0}
    }
    const f=sat(this.phase+(a.open?1:-1)*dt*2.06)
    if(f!==this.phase)this.set(f)
  }
}

class TowerStop {
  readonly door:TowerDoor
  opposite!:TowerStop
  constructor(readonly cab:TowerCab,readonly item:Interaction,action:Interaction,left:Leaf,right:Leaf,readonly landing:Body){
    this.door=new TowerDoor(this,action,left,right)
    landing.camera=landing.solid=false
    lifts.set(item,this)
  }
  get hint(){
    const c=this.cab
    if(!c.occupied)return this.item.name
    if(!c.moving)return c.wait>0?'等同伴上电梯 · 取消乘梯':'取消乘梯'
    return c.to.y>c.from.y?'电梯上行 · 返回大厅':'电梯下行 · 返回观景层'
  }
  near(p:Vector3){
    const z=this.cab.depth(p)
    return z<1.96&&z> -2.19&&abs(this.cab.across(p))<2.19
  }
  begin(p:Vector3){return this.cab.begin(this,p)}
  step(dt:number,p:Vector3,use:boolean,m?:Motion){return this.cab.step(dt,p,use,m)}
  cancel(){this.cab.cancel()}
}

export class TowerCab {
  readonly origin=vec()
  readonly from=vec()
  readonly to=vec()
  readonly stand=vec()
  readonly position:Vector3
  readonly deck:Body
  readonly c:number
  readonly s:number
  readonly yaw:number
  readonly stops:TowerStop[]=[]
  occupied=false
  moving=false
  requestOpen=false
  wait=0
  camera=0
  private departure?:TowerStop
  private target?:TowerStop
  private speed=0
  private elapsed=0
  private approach=0
  private entry=vec()
  private probe=vec()
  constructor(city:City,shaft:Build,private car:Object3D){
    this.yaw=shaft.yaw;this.c=cos(this.yaw);this.s=sin(this.yaw)
    this.position=car.position
    this.origin.copy(this.position)
    const {x,y,z}=this.position
    this.deck=new Body(x,z,2.369,2.369,y-.261,y,this.yaw,'metal','platform')
    this.deck.name='movingDeck'
    this.deck.camera=false
    city.space.dynamic.push(this.deck)
    this.from.copy(this.position);this.to.copy(this.position)
    cabins.set(city,this)
  }
  station(item:Interaction,action:Interaction,left:Leaf,right:Leaf,landing:Body){
    const stop=new TowerStop(this,item,action,left,right,landing)
    if(this.stops.length){
      this.stops[0].opposite=stop
      stop.opposite=this.stops[0]
    }
    this.stops.push(stop)
  }
  private syncDeck(){
    this.deck.top=this.position.y
    this.deck.bottom=this.position.y-.261
    // Keep both landing anchors available for saved routes while idle.
    // During a trip only the moving floor may support the passenger.
    for(const stop of this.stops)stop.landing.active=!this.moving
  }
  get open(){return smooth(0,1,max(this.stops[0].door.phase,this.stops[1].door.phase))}
  get busy(){return !!this.target}
  get viewY(){return this.position.y+(this.car.children[0]?.position.y??0)}
  sample(player:Vector3,lifting:boolean){
    // Presentation samples the rider between simulation ticks. The car's
    // public position must stay physical for the next step and companions.
    const delta=lifting?player.y-this.position.y:0
    const offset=abs(delta)<.29?delta:0
    for(const mesh of this.car.children)mesh.position.y=offset
  }
  across(p:Vector3){return (p.x-this.origin.x)*this.c-(p.z-this.origin.z)*this.s}
  depth(p:Vector3){return (p.x-this.origin.x)*this.s+(p.z-this.origin.z)*this.c}
  parked(a:TowerStop){return !this.moving&&abs(a.item.pos.y-this.position.y)<.001}
  arriving(a:TowerStop){return this.target===a&&!this.occupied}
  waiting(a:TowerStop){
    return this.occupied&&a===this.departure&&!this.moving&&(this.wait>0||this.elapsed<.243&&a.door.phase>0)
  }
  private close(){
    for(const stop of this.stops){
      stop.door.action.open=false
      stop.door.hold=0
    }
  }
  call(stop:TowerStop){
    if(this.occupied)return
    if(this.arriving(stop)){
      this.requestOpen=!this.requestOpen
      return
    }
    if(this.parked(stop)&&!this.busy){
      stop.door.action.open=!stop.door.action.open
      return
    }
    this.close()
    this.departure=stop.opposite
    this.target=stop
    this.from.copy(this.position);this.to.copy(stop.item.pos)
    this.requestOpen=true
  }
  private resetAt(stop:TowerStop,open:boolean){
    this.close()
    this.occupied=this.moving=this.requestOpen=false
    this.departure=this.target=undefined
    this.wait=this.elapsed=this.speed=this.camera=0
    this.from.copy(stop.item.pos);this.to.copy(stop.item.pos)
    this.position.copy(stop.item.pos)
    this.syncDeck()
    this.sample(this.position,false)
    stop.door.action.open=open
    for(const other of this.stops)other.door.set(other===stop&&open?1:0)
  }
  restore(x:number,y:number,z:number){
    const p=this.probe.set(x,y,z),d=this.depth(p)
    if(abs(this.across(p))>2.338||d< -2.34||d>panelZ+.456)return
    for(const stop of this.stops)if(abs(y-stop.item.pos.y)<.49){
      this.resetAt(stop,d>panelZ-.472)
      return
    }
  }
  begin(stop:TowerStop,p:Vector3){
    // Saves and map arrivals may place the walker directly on a landing.
    // A normal approach through a call door already has the car here.
    if(!this.parked(stop)||this.busy)this.resetAt(stop,false)
    this.occupied=true;this.moving=false
    this.elapsed=this.speed=this.wait=0
    this.departure=stop
    this.target=stop.opposite
    this.from.copy(stop.item.pos);this.to.copy(stop.opposite.item.pos)
    this.requestOpen=true
    this.entry.copy(p)
    const x=clamp(this.across(p),-.57,.57),z=clamp(this.depth(p),-.45,.293)
    this.stand.set(this.origin.x+x*this.c+z*this.s,p.y,this.origin.z-x*this.s+z*this.c)
    this.approach=clamp(.2+this.entry.distanceTo(this.stand)*.31,.21,.81)
    return 3.64
  }
  cancel(){
    if(!this.target)return
    if(!this.moving&&this.departure){
      this.departure.door.action.open=true
      this.departure=this.target=undefined
    }
    this.wait=0
    this.occupied=false
  }
  private advance(dt:number){
    const target=this.target!
    this.moving=true
    // Bound acceleration in both directions. Reversing first brakes to
    // zero, so the passenger and carried objects have no velocity jump.
    const delta=this.to.y-this.position.y,accel=19
    // Invert the remaining discrete braking distance. For n steps at
    // speed v, v-a*dt, ... the total is n*dt*(v-(n-1)*a*dt/2).
    const n=max(1,Math.ceil(Math.sqrt(.25+2*abs(delta)/(accel*dt*dt))-.5))
    const goal=Math.sign(delta)*min(8.18,abs(delta)/(dt*n)+.5*(n-1)*accel*dt)
    this.speed+=clamp(goal-this.speed,-accel*dt,accel*dt)
    const step=this.speed*dt
    if(abs(delta)>1e-9&&(step*delta<0||abs(step)<abs(delta)-1e-9)){
      this.position.y=clamp(this.position.y+step,this.stops[0].item.pos.y,this.stops[1].item.pos.y)
      this.syncDeck()
      return false
    }
    this.position.copy(target.item.pos)
    this.speed=this.wait=0
    this.occupied=this.moving=false
    this.syncDeck()
    this.target=this.departure=undefined
    target.door.action.open=this.requestOpen
    this.requestOpen=false
    return true
  }
  step(dt:number,p:Vector3,use:boolean,m?:Motion){
    if(!this.occupied||!this.target)return true
    this.elapsed+=dt
    this.wait=max(0,this.wait-dt)
    this.camera=smooth(0,.59,this.elapsed)
    if(use){
      if(!this.moving){this.cancel();return true}
      this.departure=this.target
      this.target=this.target.opposite
      this.from.copy(this.departure.item.pos);this.to.copy(this.target.item.pos)
    }
    if(!this.moving){
      const px=p.x,pz=p.z
      p.lerpVectors(this.entry,this.stand,smooth(0,this.approach,this.elapsed))
      if(m)m.speed=m.stride=hypot(p.x-px,p.z-pz)/dt
      if(this.wait>0||this.elapsed<this.approach||this.open>0)return false
    }
    const done=this.advance(dt)
    p.y=this.stand.y=this.position.y
    return done
  }
  update(dt:number,p:Vector3,people:People){
    for(const stop of this.stops)stop.door.update(dt,p,people)
    if(!this.occupied){
      this.camera=max(0,this.camera-dt*1.63)
      if(this.target&&!this.open)this.advance(dt)
    }
  }
}
export function updateTowerLift(city:City,dt:number,p:Vector3,people:People=[]){
  cabins.get(city)?.update(dt,p,people)
}
export function restoreTowerLift(city:City,x:number,y:number,z:number){
  cabins.get(city)?.restore(x,y,z)
}
