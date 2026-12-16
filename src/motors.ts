import type {Vector3} from 'three'
import {StreetCells} from './streetlife-traffic'
import type {City,CarKind} from './city'
import type {CabinTarget,DriverView,FrameInput,GameCue,Person} from './contracts'
import {abs,angle,clamp,cos,hypot,max,min,PI,sat,sin,vec} from './math'
import {WATER} from './render'
import {Immersion} from './vehicle-immersion'
import {makeCar} from './automobile'
import {isModel,modelOf,models,type Model} from './automobile-models'
import type {Pedestrian} from './streetlife'
import {Car,type CarType,type Traffic} from './motors-chassis'
import {CarTransfer} from './motor-transfer'
import {Reclaim} from './motor-reclaim'
import {CabinDriver,type DriverState} from './motor-occupants'
import {Roads,lanePoint} from './motors-roads'
import {installSignals} from './motors-signals'
import {flow,chase,clearChase,collisionStop,type PursuitTarget} from './motors-traffic'
import type {Condition,Scar} from './vehicle-wear'
import {recoveryFor} from './world-recovery'
import {beaconZ,patrolFleet} from './patrol-coach'
import {patrolBike} from './patrol-bike'
import {behindCorner,PatrolMoves} from './patrol-moves'

const isCar=(k:CarKind):k is CarType=>k==='mini'||k==='sedan'||k==='patrol'
const names={mini:'小车',sedan:'轿车',patrol:'巡逻车'}
const colours={mini:0x53cabb,sedan:0x4173a8,patrol:0xf6f6f0}
// Long-distance traffic circulates through both districts, while local
// drivers stay on their own ring road. Spread either kind across density steps.
const traffic:[number,number,number,number,number,CarType,number][]=[
  [0,-39,-64,-1,7.7,'mini',0xefad54],
  [0,63,-64,1,8.9,'sedan',0x407693],
  [1,-86,-46,-1,6.1,'mini',0x76b1de],
  [2,133,16,1,7.6,'sedan',0xb76d64],
  [0,-171,-42,1,8.1,'sedan',0xf3efe4],
  [0,191,-79,1,7.5,'mini',0x91cabc],
  [1,-128,-172,-1,7.4,'sedan',0x484e65],
  [0,-103,12,-1,7.7,'mini',0xf5dec4],
  [0,-116,-86,1,8.6,'mini',0xd55a52],
  [2,207,4,-1,7.2,'mini',0xebc95a],
  [0,124,-64,-1,8.3,'sedan',0x6aa5b4],
  [1,-196,-93,1,7.4,'mini',0xc16d98]
]
type Pose=[number,number,number,number]
type CarRecord={id:string;kind:CarType;scars:Scar[];pose?:Pose;condition?:Condition;traffic?:boolean;vacant?:boolean;locked?:boolean;
  driver?:DriverState;released?:boolean;returning?:boolean}
type FleetWear={version:1;active:string|null;cars:CarRecord[]}
function records(data:unknown){
  const d=data as Partial<FleetWear>|null
  const rows=new Map<string,CarRecord>()
  if(d?.version===1&&Array.isArray(d.cars))for(const r of d.cars.slice(0,128)){
    if(!r||!isCar(r.kind)||typeof r.id!=='string'||r.id.length>24||!Array.isArray(r.scars))continue
    const p=r.pose
    const pose=Array.isArray(p)&&p.length===4&&p.every(Number.isFinite)?p:undefined
    const d=r.driver
    const driver=d&&Number.isFinite(d.hp)&&d.hp>=0&&d.hp<=100&&Number.isFinite(d.recover)?d:undefined
    rows.set(r.id,{id:r.id,kind:r.kind,scars:r.scars,pose,condition:r.condition,driver,
      traffic:r.traffic===true,vacant:r.vacant===true,released:r.released===true,locked:r.locked===true,returning:r.returning===true})
  }
  return {rows,active:typeof d?.active==='string'?rows.get(d.active):undefined}
}

export class Fleet {
  active:Car|null=null
  onWreck?:(car:Car,immediate:boolean)=>void
  onDisplaced?:(at:Vector3,yaw:number,look:number)=>Pedestrian|undefined
  private claim?:{car:Car;owner:Pedestrian;traffic?:Traffic;slot:number;officer:boolean;side:number;age:number;action?:Reclaim}
  onDriverExit?:(driver:CabinTarget,at:Vector3,yaw:number)=>void
  onPatrolDisabled?:(car:Car,at:Vector3,yaw:number,driver:CabinTarget)=>boolean|void
  readonly occupants:CabinTarget[]=[]
  private drivers=new Map<Car,CabinDriver>()
  readonly all:Car[]=[]
  prompt=''
  stars=0
  density=.8
  freeResponse=false
  trafficRace=false
  pursuitTarget?:PursuitTarget
  onPursuit?:(level:number)=>void
  onIncident?:(kind:'take'|'contact'|'collision',strength:number,other?:object)=>void
  onSplash?:(pos:Vector3,speed:number)=>void
  private trafficHorn=-10
  private trafficShock=-10
  alertTraffic(pos:Vector3,power:number,horn=false){
    if(!pos||!Number.isFinite(pos.x+pos.y+pos.z+power)||power<=0)return
    let first:Car|undefined,near=Infinity
    for(const car of this.all){
      const t=car.traffic
      if(!t||car.wear.disabled||car===this.transferCar||this.drivers.get(car)?.responding)continue
      const dx=pos.x-car.pos.x,dz=pos.z-car.pos.z
      const ahead=dx*car.body.s+dz*car.body.c,lateral=abs(dx*car.body.c-dz*car.body.s)
      const d=dx*dx+dz*dz
      if(abs(pos.y-car.pos.y)>3.8||d>(7+12*sat(power))**2||lateral>7)continue
      if(horn&&ahead<0||!horn&&lateral>1.28)t.yieldTime=max(t.yieldTime,1.25+sat(power))
      if(!horn&&ahead>0&&lateral<2.48){
        t.pause=max(t.pause,.43+sat(power)*.81)
        car.backing=0
        car.brake=true
      }
      if(!horn&&t.horn<=0&&d<near){first=car;near=d}
    }
    if(first?.traffic&&power>.46&&this.time-this.trafficHorn>1.25){
      first.traffic.horn=6.8
      this.trafficHorn=this.time
      this.cue('horn',first.pos,.42+sat(power)*.31)
    }
  }
  private readonly roadTarget:PursuitTarget={pos:vec(),vel:vec(),yaw:0,speed:0,foot:true}
  private readonly returnTarget:PursuitTarget={pos:vec(),vel:vec(),yaw:0,speed:0,returning:true}
  private readonly footTarget:PursuitTarget={pos:vec(),vel:vec(),yaw:0,speed:0,foot:true}
  patrolReady(car:Car){
    return car!==this.transferCar&&car.police>0&&car.body.active&&!car.rig.root.userData.offDuty&&!car.wear.disabled&&!car.tumbling&&!this.vacant.has(car)&&
      !this.drivers.get(car)?.responding
  }
  private script?:(car:Car,person:Person,input:FrameInput,dt:number)=>boolean
  private scripted?:Car
  private scriptSolid=true
  get scriptedDrive(){return this.script}
  set scriptedDrive(fn:typeof this.script){
    if(this.script!==fn)this.releaseScript()
    this.script=fn
  }
  private releaseScript(){
    if(!this.scripted)return
    this.scripted.body.solid=this.scriptSolid
    this.scripted.contactLock=false
    this.scripted=undefined
  }
  private steerActive(car:Car,person:Person,input:FrameInput,dt:number){
    if(!car.wear.disabled&&this.script?.(car,person,input,dt)&&this.active===car){
      if(this.scripted!==car){
        this.releaseScript()
        this.scripted=car
        this.scriptSolid=car.body.solid
      }
      car.body.solid=false
      car.contactLock=true
      car.sync()
      return
    }
    this.releaseScript()
    if(this.active===car)this.drive(car,person,input,dt)
  }
  people:Vector3[]=[]
  private readonly crossings=new StreetCells<Vector3>(32)
  private player?:Person
  private roads:Roads
  private readonly signals?: (t:number)=>void
  get roadMap(){return this.roads}
  private traffic:Car[]=[]
  private police:Car[]=[]
  private readonly moves=new PatrolMoves()
  private frontWait=0
  private garage=new Map<CarType|Model,Car>()
  onPoolState?:(car:Car,active:boolean)=>void
  onRestoredLock?:(car:Car)=>void
  private roster=new Map<string,Car>()
  private borrowed=new Set<Car>()
  private vacant=new Set<Car>()
  private home=new Map<Car,Pose>()
  private returning=new Set<Car>()
  private nextReturn=0
  private nextPlace=vec()
  private racing=false
  private inCourse=false
  private courseCar?:Car
  isCourseCar(car:Car){return this.courseCar===car}
  private finishes=new Map<Car,Vector3>()
  private sidelined=new Set<Car>()
  private retryParking=0
  private densityStep=-1
  private nearestCar?:Car
  private braking=false
  private slowAfterContact=0
  get yielding(){return this.slowAfterContact>0}
  private transfer?:CarTransfer|Reclaim
  // Valid for one physics tick, until the arrest and impound handlers finish.
  custodyExit?:Reclaim
  get custodyPull(){return this.transfer instanceof Reclaim&&this.transfer.custody?this.transfer:undefined}
  private intercept?:Car
  get transferCar(){return this.transfer?.car??this.intercept??null}
  get transferring(){return !!this.transferCar}
  get stopping(){return this.braking||this.transferring||!!this.active?.wear.disabled||!!this.active?.tumbling}
  private time=0
  private dispatchDelay=0
  private lastBump=-10
  private pairLevel=0
  private pairPoint=vec()
  private rub=false
  private readonly submerged:Car[]=[]
  private readonly sinking=new Map<Car,Immersion>()
  private ripples=(x:number,z:number,k:number)=>this.city.studio.splash?.(x,z,k)
  private startSink(car:Car){
    if(this.sinking.has(car)||!car.body.active)return
    const root=car.rig.root
    const p=car.pos.clone();p.y=WATER
    this.onSplash?.(p,max(0,-car.vel.y))
    this.cue('splash',p,1)
    if(car===this.transferCar)this.cancelTransfer()
    this.visible(car,false)
    car.nitro=car.jetKick=0
    car.rig.update(0,0,0,false,false,this.time,false)
    this.sinking.set(car,new Immersion(root,car.vel,car.rig.height))
    root.userData.sinking=true
    this.city.dynamic.add(root);root.visible=true
  }
  private endSink(car:Car){
    if(!this.sinking.delete(car))return
    const root=car.rig.root
    delete root.userData.sinking
    root.visible=false;root.removeFromParent()
  }
  private lastSkid=-10
  private lastHorn=-10
  private planks=0
  private noise=0
  private escaped=0
  private stopped=0
  private cooldown=0
  private doorBlocked=0
  private get space(){return this.city.space}
  constructor(private city:City,private cue:GameCue){
    this.roads=new Roads(city.roads)
    this.signals=installSignals(city)
    for(const [i,p] of city.parking.entries()){
      if(!isCar(p.kind))continue
      const car=this.make(p.kind,p.tone,'park'+i)
      const {x,y,z}=p.pos
      const h=this.space.ground(x,z,y+.28,car.body,false).height
      if(h>WATER&&car.clear(x,h,z,p.yaw,0))car.place(x,h,z,p.yaw)
      else if(!this.roadside(car,p.pos,p.yaw))continue
      this.home.set(car,[car.pos.x,car.pos.y,car.pos.z,car.yaw])
      this.visible(car,true)
    }
    this.adjustTraffic()
    this.refreshDrivers()
  }
  private interruptDriver=(driver:CabinDriver,car:Car)=>{
    if(this.transferCar!==car)return
    const a=this.transfer,d=car.rig.root.userData
    const open=d.doorOpen||0,progress=d.driverExit||0
    this.cancelTransfer()
    this.cooldown=.33
    this.prompt=''
    if(a?.mode==='take'&&open>0)driver.resume(a.at.side,a.at.driver,open,progress)
  }
  private driverFor(car:Car){
    let driver=this.drivers.get(car)
    if(!driver){
      driver=new CabinDriver(car,this.interruptDriver)
      this.drivers.set(car,driver)
    }
    return driver
  }
  private dropDriver(car:Car,close=true){
    const driver=this.drivers.get(car)
    if(!driver)return
    driver.retire(close)
    this.drivers.delete(car)
    const i=this.occupants.indexOf(driver)
    if(i>=0)this.occupants.splice(i,1)
  }
  private refreshDrivers(){
    this.occupants.length=0
    for(const car of this.all){
      if(car===this.active||!this.occupied(car)){
        this.dropDriver(car)
        continue
      }
      const driver=this.driverFor(car)
      driver.sync()
      this.occupants.push(driver)
    }
  }
  private releaseDriver(car:Car,driver:CabinDriver,at:Vector3){
    const yaw=driver.exitYaw
    car.halt()
    const disabled=car.police>0&&car.wear.burning
    if(disabled){
      // Keep the vehicle in its own patrol slot until recovery. Only the
      // original driver transfers to the street, never a second passenger.
      this.vacant.add(car)
      clearChase(car)
    }else{
      car.traffic=undefined
      car.police=0
      this.borrowed.add(car)
      this.densityStep=-1
    }
    driver.pos.copy(at)
    driver.yaw=yaw
    this.dropDriver(car,false)
    if(disabled&&this.stars&&!car.rig.root.userData.offDuty&&this.onPatrolDisabled?.(car,at,yaw,driver))return
    this.onDriverExit?.(driver,at,yaw)
  }
  private make(kind:CarType,tone:number,id:string,model?:Model){
    const rig=makeCar(this.city,kind,tone,model)
    const car=new Car(kind,rig,this.space)
    car.onCollision=this.recordPair
    this.roster.set(id,car)
    return car
  }
  private pushedUntil=-1
  private recordPair=(a:Car,b:Car,closing:number,slip:number,intoA=0,intoB=0)=>{
    const player=this.active
    if(player&&(player===a||player===b)&&!this.transferring&&!this.scripted&&!this.trafficRace){
      const other=player===a?b:a
      const own=player===a?intoA:intoB,approach=player===a?intoB:intoA
      // Ignore a hit received from behind, a police manoeuvre, or a
      // secondary impact after the player's car has been pushed.
      if(closing>=2.8&&(other.police||approach>own||own<1.5))this.pushedUntil=this.time+2.5
      if(other.traffic&&!other.police&&!other.contactLock&&!this.vacant.has(other)&&
        this.time>=this.pushedUntil&&own>=9&&closing>=8&&own>approach*1.4&&closing>slip*.8)
        this.onIncident?.('collision',sat(closing/16),other)
    }
    // Record the loudest contact once. Either car can integrate last, and
    // the player can also be stationary while another driver slides in.
    if(this.stars)this.moves.contact(a,b)
    if(!a.traffic&&!a.police&&!a.contactLock)this.borrowed.add(a)
    if(!b.traffic&&!b.police&&!b.contactLock)this.borrowed.add(b)
    if(closing>2.8&&!this.trafficRace){
      collisionStop(a,closing,this.time)
      collisionStop(b,closing,this.time)
      // A two-car impact can happen without a player input. Warn the local
      // queue once; do not relay each following bumper touch down the block.
      if(!this.active?.contactLock&&a!==this.active&&b!==this.active&&closing>4.3&&this.time-this.trafficShock>2.8){
        this.trafficShock=this.time
        this.alertTraffic(a.pos,closing*.085)
      }
    }
    if(a!==this.active&&b!==this.active&&this.player&&a.pos.distanceToSquared(this.player.pos)>45**2)return
    const level=closing+(a===this.active||b===this.active?2:0)
    if(level<=this.pairLevel)return
    this.pairLevel=level
    this.pairPoint.copy(a.impactPoint)
    this.rub=slip>max(3,1.5*closing)
  }
  private visible(car:Car,show:boolean){
    if(!show)car.awaitingPatrol=false
    if(show){this.endSink(car);this.returning.delete(car)}
    else recoveryFor(this.city).forget(car)
    if(car.body.active===show)return
    car.rig.root.visible=car.body.active=show
    // An invisible subtree still participates in updateMatrixWorld. Keep
    // the pooled rig and stable collision slot, but only attach live cars.
    if(show){
      this.city.dynamic.add(car.rig.root)
      this.all.push(car)
    }
    else{
      this.dropDriver(car)
      car.rig.root.removeFromParent()
      this.all.splice(this.all.indexOf(car),1)
    }
    if(car.rig.root.userData.garage||car.rig.root.userData.temporary)this.onPoolState?.(car,show)
    // Density changes also happen in a paused menu. Discard the driver's
    // old posture on hide and sample the new road placement immediately.
    const occupied=show&&this.occupied(car)
    car.rig.update(0,car.speed,car.steer,car.brake,occupied&&this.automaticLights,this.time,occupied)
  }
  private placeTraffic(car:Car,offset=0,quiet=false){
    if(car.wear.disabled)return false
    const t=car.traffic!,p=lanePoint()
    const policy=recoveryFor(this.city)
    for(let i=0;i<(quiet?36:20);i++){
      const m=t.m+(offset+i*(quiet?17:6))*t.dir
      t.path.at(m,t.dir,-1.82,p)
      const h=this.space.ground(p.x,p.z,.38,car.body,false).height
      if(quiet&&this.player&&(!policy.canPlace(this.nextPlace.set(p.x,h,p.z),this.player.pos,4.5)||
        policy.occupied(p.x,h,p.z,car.body.hw,car.rig.height,car.body,car.body.hd,p.yaw)))continue
      if(h<=WATER||!car.clear(p.x,h,p.z,p.yaw,.5))continue
      if(this.player&&hypot(this.player.pos.x-p.x,this.player.pos.z-p.z)<5)continue
      car.place(p.x,h,p.z,p.yaw,min(t.cruise,5.5))
      t.lane=-1.82;t.m=m;t.pause=t.wait=t.pass=t.yieldTime=0
      t.scan=t.signalLead=0;t.obstacle=undefined
      t.stop=undefined;t.nextStop=this.time+1+t.order*.32
      car.rig.root.userData.trafficBlink=undefined
      this.visible(car,true)
      return true
    }
    return false
  }
  trafficLevel(level:number){
    this.density=level
    this.adjustTraffic()
    this.refreshDrivers()
  }
  // Only a garage car left at the end of a timed course can be moved
  // off the route. Preserve its transform and damage, including on retry.
  courseClear(race:boolean,starting=race){
    if(this.racing&&this.courseCar&&this.garage.get(this.courseCar.kind)===this.courseCar)
      this.finishes.set(this.courseCar,this.courseCar.pos.clone())
    this.courseCar=undefined
    this.racing=race
    this.inCourse=starting
    if(!race){
      this.resumeParking()
      return
    }
    for(const [car,finish] of this.finishes){
      if(car.pos.distanceToSquared(finish)>4){
        this.finishes.delete(car)
        continue
      }
      if(!car.body.active||car===this.active||car===this.transferCar)continue
      this.visible(car,false)
      this.sidelined.add(car)
    }
  }
  private coversPlayer(car:Car,x:number,h:number,z:number,yaw:number){
    if(!this.player||this.active)return false
    const p=this.player.pos,dx=p.x-x,dz=p.z-z
    return abs(p.y-h)<1.7&&abs(dx*cos(yaw)-dz*sin(yaw))<car.body.hw+.3&&
      abs(dx*sin(yaw)+dz*cos(yaw))<car.body.hd+.3
  }
  private resumeParking(){
    this.retryParking=this.time+.35
    for(const car of this.sidelined){
      const {x,y,z}=car.pos
      // Retry after a passing car clears the finish, without teleporting
      // the parked vehicle or pushing the current driver out of the way.
      if(this.coversPlayer(car,x,y,z,car.yaw)||!car.clear(x,y,z,car.yaw,0))continue
      this.visible(car,true)
      this.sidelined.delete(car)
    }
  }
  private roadCar(i:number){
    if(this.traffic[i])return this.traffic[i]
    const [,,,,,kind,tone]=traffic[i]
    const car=this.traffic[i]=this.make(kind,tone,'road'+i)
    this.routeTraffic(car,i)
    return car
  }
  private routeTraffic(car:Car,i:number){
    const [route,x,z,dir,cruise]=traffic[i]
    const path=this.roads.circuits[route]??this.roads.circuits[0]
    car.traffic={path,m:path.nearest({x,z}),lane:-1.82,dir,cruise,pass:0,passLane:0,yieldTime:0,wait:0,pause:0,horn:0,order:i}
  }
  private adjustTraffic(){
    const count=Math.round(sat(this.density)*traffic.length)
    if(count===this.densityStep||!this.roads.circuits.length||this.transferring)return
    this.densityStep=count
    // A closed-course event or the zero-density slider also clears the
    // occasional shift cars. Keep a vehicle held by an owner or the player.
    if(!count)for(let i=this.all.length-1;i>=0;i--){
      const car=this.all[i]
      if(car.traffic&&car.rig.root.userData.streetService&&!car.wear.disabled)this.finishStreetDriver(car)
    }
    let remaining=count
    for(let i=0;i<traffic.length;i++){
      let car=this.traffic[i]
      // Retain a borrowed car at the spot where the player left it. Draw
      // from the remaining street cars when adjusting the moving population.
      if(car&&(!car.traffic||car.wear.disabled))continue
      if(car&&(this.returning.has(car)||this.sinking.has(car)))continue
      if(!remaining){
        if(car?.traffic)this.visible(car,false)
        continue
      }
      if(!car)car=this.roadCar(i)
      if(car.traffic&&!car.body.active)this.placeTraffic(car)
      if(car.body.active)remaining--
    }
  }
  private passage(car:Car,x:number,z:number){
    const b=car.body,dx=x-b.x,dz=z-b.z
    const n=Math.ceil(hypot(dx,dz)/.18)
    for(let j=1;j<n;j++){
      if(this.space.obstacle(b.x+dx*j/n,b.bottom+.35,b.z+dz*j/n,.135,.99,b))return false
    }
    return true
  }
  canBoard(person:Person){
    this.nearestCar=undefined
    if(this.active||this.transferring||this.cooldown>0||(person as Person&{canBoard?:boolean}).canBoard===false)return Infinity
    const {x,y,z}=person.pos
    let nearest=Infinity
    for(const car of this.all){
      const b=car.body,dx=x-b.x,dz=z-b.z
      const d2=dx*dx+dz*dz
      if(d2>15&&(d2>(b.hd+1.56)**2+(b.hw+1.56)**2||!car.rig.root.userData.model))continue
      const data=car.rig.root.userData
      if(data.patrolBike||(car.police&&data.doorOpen)||car.wear.disabled||car.tumbling||!car.grounded||this.drivers.get(car)?.responding||data.driverDoorOpen||this.claim?.action?.car===car||
        data.locked||data.tethered||abs(car.speed)>(car.traffic||car.police?4.95:3.15)||abs(y-car.pos.y)>.86)continue
      const d=hypot(max(0,abs(dx*b.c-dz*b.s)-b.hw),max(0,abs(dx*b.s+dz*b.c)-b.hd))
      if(d>1.56||d>=nearest||!this.passage(car,x,z))continue
      this.nearestCar=car;nearest=d
    }
    return nearest
  }
  // Keep the last entry side when possible. Check the entire exit capsule,
  // not just the ground below the nearest door, then try the opposite door.
  private exit(car:Car,sideOnly=false){
    const b=car.body
    const test=(u:number,v:number)=>{
      const x=b.x+b.c*u+b.s*v,z=b.z+b.c*v-b.s*u
      if(this.player&&car!==this.active&&hypot(this.player.pos.x-x,this.player.pos.z-z)<.64)return
      const hit=this.space.ground(x,z,b.bottom+.33,b,false)
      if(!hit.body||hit.height<b.bottom-.55||hit.height<=WATER+.2)return
      if(!['ground','platform','stairs'].includes(hit.body.feature))return
      if(this.space.obstacle(x,hit.height+.018,z,.268,1.61)||!this.passage(car,x,z))return
      for(const o of this.all){
        if(o===car||abs(o.speed)<1.1)continue
        const dx=x-o.pos.x,dz=z-o.pos.z
        const f=(dx*o.body.s+dz*o.body.c)*Math.sign(o.speed)
        if(f>0&&f<o.body.hd+.68*abs(o.speed)&&abs(dx*o.body.c-dz*o.body.s)<o.body.hw+.34)return
      }
      return vec(x,hit.height,z)
    }
    const side=car.side
    for(const d of [0,-.6,.6,-1.18,1.18])for(const s of [side,-side]){
      const p=test(s*(b.hw+.49),car.rig.seat.z+d)
      if(p)return p
    }
    if(sideOnly)return
    for(const d of [-1,1])for(const s of [0,side,-side]){
      const p=test(s*b.hw*.8,d*(b.hd+.52))
      if(p)return p
    }
  }
  // Only used when there is no time or clearance for the normal door
  // animation. Never move the failing chassis just to create an exit.
  private escapePoint(car:Car){
    const door=this.exit(car)
    if(door)return door
    const b=car.body
    const test=(x:number,z:number,limit:number)=>{
      const h=this.space.ground(x,z,limit,b,false)
      if(!h.body||h.height<=WATER+.2||!['ground','platform','stairs'].includes(h.body.feature))return
      if(this.space.obstacle(x,h.height+.02,z,.28,1.66))return
      return vec(x,h.height,z)
    }
    for(const d of [2.1,2.95,3.9,5.5,7.5])for(let i=0;i<16;i++){
      const a=car.yaw+PI*i/8
      const p=test(b.x+d*cos(a),b.z-d*sin(a),b.bottom+.65)
      if(p)return p
    }
    let nearest:Vector3|undefined
    for(const n of this.roads.nodes){
      if(nearest&&(n.x-b.x)**2+(n.z-b.z)**2>=nearest.distanceToSquared(car.pos))continue
      const p=test(n.x,n.z,.5)
      if(p)nearest=p
    }
    return nearest??vec(b.x,b.top+.02,b.z)
  }
  private evacuate(person:Person,car:Car){
    if(this.transferCar===car){
      this.cancelTransfer()
      this.cooldown=.33
    }
    if(this.active===car)this.unseat(person,car,this.escapePoint(car))
  }
  private sit(person:Person,car:Car,dt:number){
    person.pos.copy(car.rig.seat).applyQuaternion(car.rig.root.quaternion).add(car.rig.root.position)
    person.vel.copy(car.vel)
    person.yaw=car.yaw
    person.prompt=person.promptKey=''
    person.motion={state:'drive',speed:abs(car.speed),vy:car.vel.y,yaw:car.yaw,dt,time:this.time,
      localZ:car.speed,model:car.kind,
      steering:car.steer,tilt:car.roll,slope:car.pitch}
    this.prompt=car.wear.burning?'车辆起火 · 自动停车 '+Math.ceil(car.wear.fireLeft)+'秒':
      car.tumbling?car.overturned?'扶正车辆':'':
      this.braking?'取消停车':this.doorBlocked>0?'请挪车后下车':'下车'
  }
  private board(person:Person,car:Car){
    recoveryFor(this.city).forget(car)
    this.player=person
    this.dropDriver(car)
    // A garage selection can interrupt a swim, seat or lift. Clear that
    // action before switching control, including the walker's audio state.
    if(person.motion.state==='swim'||(person as Person&{canBoard?:boolean}).canBoard===false){
      const p=this.exit(car)??car.pos
      person.teleport(p.x,p.y,p.z,car.yaw)
    }
    this.active=car;this.braking=false;this.doorBlocked=0
    this.vacant.delete(car)
    this.borrowed.add(car)
    this.finishes.delete(car)
    this.sidelined.delete(car)
    car.rig.root.userData.player=true
    car.halt();car.vel.set(0,0,0)
    this.cue('carIn',car.pos,1)
    this.sit(person,car,1/60)
  }
  eject(person:Person){
    const car=this.active
    if(!car||this.scripted||this.transferring||car.tumbling||!car.grounded||car.wear.disabled||
      hypot(car.vel.x,car.vel.z)<4)return null
    const pos=this.exit(car,true)
    if(!pos)return null
    const velocity=car.vel.clone()
    this.unseat(person,car,pos,car.yaw,true)
    return {velocity,pos}
  }
  private unseat(person:Person,car:Car,p:Vector3,yaw=car.yaw,rolling=false){
    this.releaseScript()
    this.active=null
    this.slowAfterContact=0
    this.cooldown=.33
    this.braking=false;this.doorBlocked=0
    this.prompt=''
    car.rig.root.userData.player=false
    if(rolling)car.nitro=0
    else{car.halt();car.vel.set(0,0,0)}
    if(p===person.pos){
      // A pulled passenger has already covered the entire distance on foot.
      person.vel.setScalar(0);person.motion.transfer=undefined
    }else person.teleport(p.x,p.y,p.z,yaw)
    this.cue('carOut',p,1)
  }
  // Map travel, recovery and restoring a save are immediate. A partially
  // opened door must not leave the character inside an unoccupied vehicle.
  cancelTransfer(){
    const a=this.transfer
    if(this.intercept?.traffic)this.intercept.traffic.pause=.25
    this.intercept=undefined
    this.transfer=undefined
    this.braking=false
    if(!a)return
    if(this.claim?.car===a.car)this.dropClaim()
    a.cancel()
    if(a.mode==='take'){
      if(!a.car.traffic)this.borrowed.add(a.car)
      this.densityStep=-1
    }
    if(this.active&&this.player)this.sit(this.player,this.active,1/60)
    this.prompt=''
  }
  private beginTransfer(person:Person,car:Car,garage=false){
    if(this.drivers.get(car)?.responding||car.wear.wrecked||car.wear.burning&&car!==this.active)return false
    this.player=person
    this.braking=false
    if((car.traffic||car.police)&&abs(car.speed)>.18){
      // Let the existing lane follower brake along its actual bend instead
      // of freezing a moving chassis or chasing a moving door handle.
      this.intercept=car
      car.backing=0
      if(car.traffic)car.traffic.pause=1.3
      person.vel.set(0,0,0)
      person.prompt=person.promptKey=''
      person.motion={state:'idle',yaw:person.yaw,speed:0,vy:0,dt:1/60,time:this.time}
      this.prompt='正在截停'
      return true
    }
    const mode=car===this.active?'exit':this.occupied(car)?'take':'enter'
    this.transfer=CarTransfer.start(this.space,this.all,person,car,mode,this.cue,garage)
    if(!this.transfer){
      this.doorBlocked=1.35
      this.prompt=mode==='exit'?'请挪车后下车':'车门旁空间不足'
      return false
    }
    const transfer=this.transfer,route=car.traffic,slot=car.police
    if(mode==='take'&&(route||slot)&&this.onDisplaced){
      transfer.displaced=()=>{
        // The same chassis moves from the dispatch/traffic driver to the
        // player. Do not let chase steering or dismissal reclaim it remotely.
        const d=car.rig.root.userData,officer=car.kind==='patrol'
        if(slot){
          car.police=0
          car.awaitingPatrol=false
          clearChase(car)
          d.offDuty=true
          this.borrowed.add(car)
        }
        const {side,driver}=transfer.at
        const owner=this.onDisplaced!(driver,car.yaw+side*PI*.46,officer?2:d.driverLook)
        if(!owner)return
        if(officer||Math.random()<.5){
          this.dropClaim()
          owner.returnGoal=driver.clone().addScaledVector(owner.vel,.86)
          this.claim={car,owner,traffic:route,slot,officer,age:0,side}
        }else owner.quitClaim(car.pos)
      }
    }
    this.doorBlocked=0
    this.prompt=this.transfer.status
    return true
  }
  private dropClaim(){
    const claim=this.claim
    if(!claim)return
    claim.action?.cancel()
    if(claim.officer)claim.owner.endRecoveryAttempt()
    else if(claim.owner.returnGoal)claim.owner.quitClaim(claim.car.pos)
    this.claim=undefined
  }
  private reclaim(dt:number,person:Person){
    const claim=this.claim
    if(!claim)return
    const {car,owner,side,action}=claim,b=car.body,goal=owner.returnGoal
    if(!goal||owner.down||owner.engaged||!b.active||car.wear.disabled||car.tumbling||!car.grounded||
      car.traffic||abs(car.speed)>2.6||owner.pos.distanceToSquared(car.pos)>6.25**2||this.scripted||
      !action&&(this.active&&car!==this.active||this.transfer&&this.transfer.car!==car)){
      if(action&&this.transfer===action)this.cancelTransfer()
      else this.dropClaim()
      return
    }
    if(action){
      if(action.boarding){
        if(action.board(dt))this.restoreOwner()
      }else if(this.transfer!==action){
        const result=action.update(dt,this.time)
        if(result==='finished')action.finish()
        else if(result==='blocked')this.dropClaim()
      }
      return
    }
    if(this.transfer?.mode==='take')return
    claim.age+=dt
    const x=(b.hw+.47)*side,z=car.rig.seat.z-(car.kind==='mini'?.61:.33)
    goal.set(car.pos.x+x*b.c+z*b.s,car.pos.y,car.pos.z-x*b.s+z*b.c)
    if(this.transfer)return
    if(claim.age>4.7){this.dropClaim();return}
    if(claim.age<.43||abs(car.speed)>.65||owner.pos.distanceToSquared(goal)>.42**2)return
    const seated=this.active===car
    const sequence=Reclaim.start(this.space,this.all,car,owner,side,this.cue,seated?person:undefined)
    if(sequence){
      claim.action=sequence
      if(seated){this.braking=false;this.transfer=sequence}
    }
  }
  private restoreOwner(){
    const claim=this.claim
    if(!claim)return
    const {car,traffic,owner}=claim
    const d=car.rig.root.userData
    this.claim=undefined
    d.doorOpen=d.driverExit=d.driverReach=0
    delete d.driverEnd
    owner.backInCar()
    if(claim.slot){
      car.police=claim.slot
      clearChase(car)
      this.vacant.delete(car);this.borrowed.delete(car)
      car.backing=0;car.brake=false
      d.player=false;d.offDuty=this.stars<claim.slot
      d.retireAt=this.time+4;d.returnAt=0
      return
    }
    if(!traffic)return
    // Use the original leg where opposite directions share a carriageway.
    const old=traffic.path.at(traffic.m,traffic.dir,0,lanePoint())
    traffic.m+=traffic.dir*((car.pos.x-old.x)*sin(old.yaw)+(car.pos.z-old.z)*cos(old.yaw))
    const p=traffic.path.at(traffic.m,traffic.dir,0,lanePoint())
    traffic.lane=(car.pos.x-p.x)*cos(p.yaw)-(car.pos.z-p.z)*sin(p.yaw)
    traffic.wait=traffic.pass=traffic.yieldTime=traffic.horn=traffic.queue=traffic.scan=0
    traffic.detour=false;traffic.pause=0;traffic.hurry=6
    traffic.stop=undefined;traffic.nextStop=this.time+26
    car.rig.root.userData.flashUntil=0
    car.traffic=traffic;car.backing=0
    this.vacant.delete(car);this.borrowed.delete(car)
    car.brake=false
  }
  private transferStep(dt:number,person:Person){
    const stop=this.intercept
    if(stop){
      this.prompt='正在截停'
      if(stop.police){
        if(!stop.body.active||stop.tumbling||stop.wear.disabled||
           stop.pos.distanceToSquared(person.pos)>(stop.body.hd+2.65)**2){this.cancelTransfer();return}
        if(abs(stop.speed)>.18)stop.drive(dt,0,0,false,true)
      }
      if(abs(stop.speed)>.18)return
      this.intercept=undefined
      this.beginTransfer(person,stop)
    }
    const a=this.transfer
    if(!a)return
    this.prompt=a.status
    const step=a.update(dt,this.time)
    if(step==='blocked'){
      this.cancelTransfer()
      this.doorBlocked=1.35
      this.prompt='车门旁空间不足'
    }else if(step==='finished'){
      this.transfer=undefined
      a.finish()
      if(a instanceof Reclaim&&a.custody)this.custodyExit=a
      if(a.mode==='exit'){
        this.unseat(person,a.car,a instanceof Reclaim?person.pos:a.at.anchor,person.yaw)
      }else{
        this.board(person,a.car)
        if(a.mode==='take'){
          this.densityStep=-1
          if(this.onIncident)this.onIncident('take',1)
          else if(this.freeResponse&&!this.stars)this.pursuit(1)
        }
      }
    }
  }
  pullForCustody(person:Person,officer:Pedestrian,side:number){
    const car=this.active
    if(!car||this.transferring||this.scripted||car.wear.disabled||car.tumbling||!car.grounded||
      hypot(car.vel.x,car.vel.z)>1.32||!officer.company?.patrol||officer.doorAction||officer.motionLocked)return false
    const pull=Reclaim.start(this.space,this.all,car,officer,side,this.cue,person,true)
    if(!pull)return false
    this.dropClaim()
    officer.disengage()
    this.braking=false
    this.transfer=pull
    this.prompt=pull.status
    return true
  }
  exitForCustody(person:Person){
    const car=this.active
    return !!car&&!this.transferring&&!this.scripted&&car.grounded&&!car.tumbling&&
      !car.wear.disabled&&abs(car.speed)<1.5&&hypot(car.vel.x,car.vel.z)<1.5&&this.beginTransfer(person,car)
  }
  leave(person:Person){
    this.cancelTransfer()
    const car=this.active
    if(!car)return true
    if(car.wear.disabled){this.evacuate(person,car);return true}
    let p=this.exit(car)
    if(!p||!car.grounded||car.tumbling){
      this.recover()
      p=this.exit(car)
    }
    if(!p)return false
    this.unseat(person,car,p)
    return true
  }
  // Spawn, rescue and immersion share one conservative placement search.
  // Test in nearest-road order and retain the driver's direction of travel.
  private roadside(car:Car,from:Vector3,yaw:number,needDoor=false){
    const fallback=needDoor?car.pos.clone():null,oldYaw=car.yaw
    const score=(p:{x:number;z:number})=>(p.x-from.x)**2+(p.z-from.z)**2
    const candidates=this.roads.nodes.slice().sort((a,b)=>score(a)-score(b))
    // Leave enough road ahead to pull away, especially just after changing
    // cars. A congested area still allows a stationary recovery.
    for(const rolling of [true,false]){
      for(const n of candidates){
        if(rolling&&score(n)>(Math.sqrt(score(candidates[0]))+14)**2)break
        const f=angle(n.yaw+(cos(n.yaw-yaw)<0?PI:0))
        const x=n.x-cos(f)*1.82,z=n.z+sin(f)*1.82
        const h=this.space.ground(x,z,.38,car.body,false).height
        if(h<=WATER||!car.clear(x,h,z,f,.27))continue
        if(rolling&&!car.clear(x+sin(f)*4.85,h,z+cos(f)*4.85,f,.24))continue
        car.place(x,h,z,f)
        car.suspension(1/60)
        car.sync()
        if(needDoor&&!CarTransfer.room(this.space,this.all,car))continue
        return true
      }
    }
    if(fallback)car.place(fallback.x,fallback.y,fallback.z,oldYaw)
    return false
  }
  recover(){
    this.cancelTransfer()
    this.releaseScript()
    const car=this.active
    if(!car||!this.roadside(car,car.pos,car.yaw))return false
    car.wear.reset()
    this.relight()
    this.braking=false;this.doorBlocked=0
    if(this.player)this.sit(this.player,car,1/60)
    return true
  }
  private reserve(kind:CarType,model?:Model){
    const id=model??kind
    let car=this.garage.get(id)
    if(!car){
      car=this.make(kind,model?models[model].tone:colours[kind],'garage-'+id,model)
      this.garage.set(id,car)
      car.rig.root.userData.garage=true
    }
    return car
  }
  // Drop a personal vehicle off without moving the player. Check the whole
  // footprint, including people and loose cargo, before touching its pose.
  parkCollected(id:Model|'mini'|'sedan',bays:readonly (readonly [number,number,number,number])[]){
    const car=isModel(id)?this.reserve('sedan',id):this.reserve(id)
    if(car===this.active||car===this.transferCar||car===this.courseCar||car.rig.root.userData.tethered||
      this.sinking.has(car)||this.scripted)return null
    for(const [x,y,z,yaw] of bays){
      const h=this.parkHeight(car,x,y,z,yaw)
      if(h===undefined||this.coversPlayer(car,x,h,z,yaw)||
        recoveryFor(this.city).occupied(x,h,z,car.body.hw,car.rig.height,car.body,car.body.hd,yaw))continue
      this.park(car,x,h,z,yaw)
      this.borrowed.add(car)
      return car
    }
    return null
  }
  recall(car:Car){
    if(!car||car===this.active||car===this.transferCar||car===this.courseCar||car.rig.root.userData.tethered||
      this.garage.get(modelOf(car)??car.kind)!==car)return false
    this.recycle(car)
    return true
  }
  // Reserve one vehicle per street role outside the garage and editor pools.
  // These still use the normal wheel, passenger, door and damage updates.
  streetDriver(job:'patrol'|'sports'|'tow'|'taxi'|'truck',path:Traffic['path'],m:number,dir:number,cruise:number){
    const id='street-'+job
    let car=this.roster.get(id)
    if(car&&(car.body.active||this.sinking.has(car)||car===this.transferCar||car===this.active))return
    const p=path.at(m,dir,-1.82,lanePoint())
    const policy=recoveryFor(this.city)
    const at=this.nextPlace.set(p.x,this.space.ground(p.x,p.z,.38,car?.body,false).height,p.z)
    if(at.y<=WATER||!this.player||!policy.canPlace(at,this.player.pos,4.5))return
    if(!car)car=job==='patrol'?this.make('patrol',colours.patrol,id):this.make('sedan',models[job].tone,id,job)
    if(!car.clear(at.x,at.y,at.z,p.yaw,.85)||policy.occupied(at.x,at.y,at.z,car.body.hw,car.rig.height,car.body,car.body.hd,p.yaw))return
    const order=job==='patrol'?34:job==='sports'?32:job==='taxi'?30:job==='truck'?31:33
    this.vacant.delete(car)
    this.borrowed.delete(car)
    car.wear.reset()
    const d=car.rig.root.userData
    d.locked=job==='tow'
    d.streetService=job
    d.offDuty=true
    d.indicator=d.flashUntil=d.driverDoorOpen=d.driverExit=0
    car.traffic={path,m,dir,cruise,lane:-1.82,pass:0,passLane:0,yieldTime:0,wait:0,pause:0,horn:0,order,
      nextStop:job==='taxi'||job==='truck'?this.time+3:undefined}
    car.place(at.x,at.y,at.z,p.yaw,min(cruise,6))
    this.visible(car,true)
    return car
  }
  finishStreetDriver(car:Car){
    if(!car.rig.root.userData.streetService||!car.traffic||car===this.active||car===this.transferCar||
      car.contactLock||car.rig.root.userData.tethered||this.drivers.get(car)?.responding)return false
    this.recycle(car)
    car.traffic=undefined
    return true
  }
  // The service crew may only clear an unattended street wreck. Player
  // vehicles, deliveries, active physics and visible debris retain priority.
  towStreetWreck(car:Car){
    const d=car.rig.root.userData,r=recoveryFor(this.city)
    if(!car.body.active||!car.wear.wrecked||!car.traffic||car===this.active||car===this.transferCar||
      d.streetService||d.garage||d.locked||d.temporary||d.tethered||car.contactLock||car.police||
      !this.player||!r.canPlace(car.pos,this.player.pos,5)||r.retained(car)||car.tumbling||
      r.occupied(car.pos.x,car.pos.y,car.pos.z,car.body.hw,car.rig.height,car.body,car.body.hd,car.yaw))return false
    this.recycle(car)
    return true
  }
  // Editor cars never occupy a player's garage slot. Pool their rigs by
  // kind, including the inactive physics body, across repeated undo/redo.
  addTemporary(kind:'mini'|'sedan',pos:number[],yaw:number){
    if((kind!=='mini'&&kind!=='sedan')||!Array.isArray(pos)||pos.length!==3||!pos.every(Number.isFinite)||!Number.isFinite(yaw))return null
    const [x,y,z]=pos
    if(y<=WATER||y>128||hypot(x,z)>380)return null
    let count=0
    for(const c of this.all)if(c.rig.root.userData.temporary)count++
    if(count>=4)return null
    let car:Car|undefined
    for(let i=0;i<4;i++){
      const id='edit-'+kind+i
      car=this.roster.get(id)
      if(!car)car=this.make(kind,colours[kind],id)
      if(!car.body.active)break
    }
    if(!car||car.body.active||this.coversPlayer(car,x,y,z,yaw))return null
    const r=car.body.hw-.015
    for(const t of [-1,-.5,0,.5,1]){
      const d=t*(car.body.hd-r)
      if(this.space.obstacle(x+sin(yaw)*d,y+.125,z+cos(yaw)*d,r,car.rig.height-.13,car.body))return null
    }
    const data=car.rig.root.userData
    data.temporary=true
    data.locked=false
    data.windowLevel=data.beam=data.indicator=data.flashUntil=0
    car.wear.reset()
    car.place(x,y,z,yaw)
    car.grounded=false
    car.suspension(1/60);car.sync()
    this.visible(car,true)
    return car
  }
  removeTemporary(car:Car){
    const d=car?.rig.root.userData
    if(!d?.temporary||car===this.active||car===this.transferCar||d.tethered)return false
    this.recycle(car)
    return true
  }
  private patrol(i:number){
    if(!this.police[i]&&i===5){
      const bike=new Car('patrol',patrolBike(this.city),this.space)
      bike.onCollision=this.recordPair;bike.police=6
      this.roster.set('patrol5',bike)
      this.police[i]=bike
    }else if(!this.police[i]){
      const index=i,variant=patrolFleet[index]
      const cop=this.make('patrol',variant.tone,'patrol'+index,variant.model)
      const root=cop.rig.root,d=root.userData
      root.name=variant.name
      d.lightOffset=index*.193
      if(index===4&&variant.model){
        d.commandLift=cop.rig.height-1.636
        d.commandOffset=beaconZ(variant.model)+.516
      }
      cop.police=index+1
      this.police[i]=cop
    }
    return this.police[i]
  }
  private savedCar(row:CarRecord){
    const {id,kind}=row
    const existing=this.roster.get(id)
    if(existing)return existing.kind===kind?existing:undefined
    if(id==='garage-'+kind)return this.reserve(kind)
    const model=id.startsWith('garage-')?id.slice(7):''
    if(kind==='sedan'&&isModel(model))return this.reserve(kind,model)
    if(kind==='patrol'&&id==='street-patrol'){
      const car=this.make(kind,colours.patrol,id)
      const d=car.rig.root.userData
      d.streetService='patrol'
      d.offDuty=true
      return car
    }
    if(kind==='sedan'&&id.startsWith('street-')){
      const job=id.slice(7)
      if(job==='taxi'||job==='sports'||job==='truck')return this.make(kind,models[job].tone,id,job)
    }
    const index=traffic.findIndex((t,i)=>id==='road'+i&&t[5]===kind)
    if(index>=0&&this.roads.circuits.length)return this.roadCar(index)
    if(kind==='patrol'&&/^patrol[0-5]$/.test(id))return this.patrol(Number(id.slice(-1)))
  }
  resetDamage(){
    // Repair never cancels an exit already in progress. The passenger
    // should finish stepping out, not jump back onto the driver's seat.
    for(const car of this.vacant){
      // A driver who has already stepped out stays on foot. Leave their
      // repaired car available to board instead of spawning a second driver.
      if(car.traffic){car.traffic=undefined;this.borrowed.add(car)}
      if(car.police)this.visible(car,false)
    }
    this.vacant.clear()
    for(const car of this.roster.values()){
      recoveryFor(this.city).forget(car)
      car.wear.reset()
    }
    this.densityStep=-1
    this.relight()
  }
  repair(car:Car){
    if(!car.body.active||!this.all.includes(car))return false
    recoveryFor(this.city).forget(car)
    // A driver who evacuated the car remains on foot. Restoring an empty
    // cabin must not summon a second driver or restart an abandoned route.
    if(this.vacant.delete(car)){
      car.traffic=undefined
      car.police=0
      this.borrowed.add(car)
      this.densityStep=-1
    }
    car.wear.reset()
    this.relight()
    return true
  }
  wearSnapshot():FleetWear{
    const cars:CarRecord[]=[]
    let active:string|null=null
    for(const [id,car] of this.roster){
      if(car.rig.root.userData.temporary||car.rig.root.userData.streetService&&car.traffic)continue
      if(this.returning.has(car)&&this.home.has(car)){
        cars.push({id,kind:car.kind,scars:[],returning:true})
        continue
      }
      const parked=this.borrowed.has(car)&&(car.body.active||this.sidelined.has(car))&&!car.traffic&&!car.police
      const driver=this.drivers.get(car)
      const impaired=car.wear.integrity<1||car.wear.lost||car.wear.flat||car.wear.engine||car.wear.strut
      if(!parked&&!driver?.responding&&!car.wear.scars.length&&!impaired)continue
      const row:CarRecord={id,kind:car.kind,scars:car.wear.save()}
      if(parked&&car.rig.root.userData.locked)row.locked=true
      if(impaired)row.condition=car.wear.condition()
      if(driver?.responding)row.driver=driver.state()
      if(parked||car.wear.disabled||row.driver)row.pose=[car.pos.x,car.pos.y,car.pos.z,car.yaw]
      if((car.wear.disabled||row.driver)&&car.traffic)row.traffic=true
      if(parked&&this.police.includes(car))row.released=true
      if(this.vacant.has(car))row.vacant=true
      if(car===this.active)active=id
      cars.push(row)
    }
    cars.sort((a,b)=>a.id<b.id?-1:1)
    return {version:1,active,cars}
  }
  restoreWear(data:unknown,person?:Person){
    if(person)this.player=person
    const {rows,active}=records(data)
    for(const car of this.drivers.keys())this.dropDriver(car)
    this.vacant.clear()
    this.densityStep=-1
    for(const car of this.police)if(car&&car.police>this.stars)this.visible(car,false)
    for(const car of this.roster.values()){
      recoveryFor(this.city).forget(car)
      car.wear.reset()
    }
    // Recover the absence of parked cars before restoring any garage car
    // saved in one of those bays, irrespective of record ordering.
    for(const row of rows.values())if(row.returning){
      const car=this.roster.get(row.id)
      if(!car||car===this.active||car===this.transferCar||row.kind!==car.kind||!this.home.has(car))continue
      this.recycle(car)
    }
    for(const row of rows.values()){
      if(row.returning)continue
      const driving=row===active&&this.active?.kind===row.kind
      const car=driving?this.active:this.savedCar(row)
      if(!car||car===this.active&&!driving)continue
      car.rig.root.userData.locked=!!row.locked
      if(row.locked)this.onRestoredLock?.(car)
      car.wear.restore(row.scars,row.condition)
      if(driving){
        if(car.wear.wrecked&&this.player)this.evacuate(this.player,car)
        continue
      }
      if(!row.pose||car===this.transferCar||car.police&&!car.wear.disabled&&!row.driver&&!row.released){
        if(!car.body.active&&car.wear.disabled)car.wear.reset()
        continue
      }
      const [x,y,z,yaw]=row.pose
      const h=this.parkHeight(car,x,y,z,yaw)
      // Never park over a walking player, even if their old parking
      // spot was vacant when this slot was written.
      if(h===undefined||this.coversPlayer(car,x,h,z,yaw)){
        if(!car.body.active&&car.wear.disabled)car.wear.reset()
        continue
      }
      const road=this.traffic.indexOf(car),patrol=this.police.indexOf(car)
      if((car.wear.disabled||row.driver)&&(patrol>=0&&!row.released||row.traffic&&road>=0)){
        if(road>=0&&!car.traffic)this.routeTraffic(car,road)
        if(patrol>=0)car.police=patrol+1
        this.borrowed.delete(car)
        car.place(x,h,z,yaw)
        if(car.traffic)car.traffic.m=car.traffic.path.nearest(car.pos)
        this.visible(car,true)
        if(row.vacant||car.wear.wrecked)this.vacant.add(car)
        else if(row.driver)this.driverFor(car).restore(row.driver)
      }else{
        this.park(car,x,h,z,yaw)
        this.borrowed.add(car)
      }
    }
    // Loading another slot must not inherit a pending vacancy from the
    // previous scene. Give saved occupants priority, then fill empty bays.
    for(const [id,car] of this.roster){
      if(!this.returning.has(car)||rows.has(id))continue
      const home=this.home.get(car)
      if(!home)continue
      const [x,y,z,yaw]=home,h=this.parkHeight(car,x,y,z,yaw)
      if(h===undefined||this.coversPlayer(car,x,h,z,yaw)||
        recoveryFor(this.city).occupied(x,h,z,car.body.hw,car.rig.height,car.body,car.body.hd,yaw))continue
      this.park(car,x,h,z,yaw)
    }
    this.relight()
  }
  private park(car:Car,x:number,h:number,z:number,yaw:number){
    recoveryFor(this.city).forget(car)
    this.dropDriver(car)
    car.police=0
    car.rig.root.userData.driverDoorOpen=0
    this.vacant.delete(car)
    this.sidelined.delete(car)
    this.finishes.delete(car)
    if(car.traffic){
      car.traffic=undefined
      this.densityStep=-1
    }
    car.place(x,h,z,yaw)
    car.suspension(1/60)
    car.sync()
    this.visible(car,true)
  }
  private parkHeight(car:Car,x:number,y:number,z:number,yaw:number){
    if(![x,y,z,yaw].every(Number.isFinite)||hypot(x,z)>300||y>100||y<=WATER)return
    const floor=this.space.ground(x,z,y+.32,undefined,false)
    if(!floor.body||abs(floor.height-y)>.34||floor.height<=WATER+.2||
      !['ground','platform','stairs'].includes(floor.body.feature))return
    const h=floor.height
    if(car.supported(x,h,z,yaw,WATER+.2)&&car.clear(x,h,z,yaw,0))return h
  }
  // A saved car is stationary on load. Probe the centre, tyres and complete
  // body before changing the current driver or the last valid parked pose.
  restore(kind:CarKind,x:number,y:number,z:number,yaw:number,person:Person,wearData?:unknown){
    this.cancelTransfer()
    if(!isCar(kind)||![x,y,z,yaw].every(Number.isFinite)||hypot(x,z)>300||y>100||y<=WATER)return false
    const row=records(wearData).active
    if(row?.condition?.integrity===0&&row.condition.blastAge>=0)return false
    const saved=row?.kind===kind?this.savedCar(row):undefined
    const c=cos(yaw),s=sin(yaw)
    const parked=this.all.find(a=>{
      if(a.kind!==kind||modelOf(a)!==modelOf(saved)||a.traffic||a.police||a.rig.root.userData.tethered||
        a.rig.root.userData.temporary||abs(y-a.pos.y)>.55)return false
      const u=x-a.pos.x,v=z-a.pos.z
      return hypot(u,v)<1.5||cos(yaw-a.yaw)>.84&&abs(u*c-v*s)<a.body.hw&&abs(u*s+v*c)<a.rig.length
    })
    const car=parked??(saved&&(!saved.police||row?.released)?saved:this.reserve(kind))
    const h=this.parkHeight(car,x,y,z,yaw)
    if(h===undefined)return false
    if(this.active&&this.active!==car&&!this.leave(person))return false
    this.park(car,x,h,z,yaw)
    car.wear.reset()
    if(this.inCourse)this.courseCar=car
    this.board(person,car)
    return true
  }
  spawn(kind:CarKind,person:Person,animate=false,model?:string){
    if(!isCar(kind)||model!==undefined&&(!isModel(model)||kind!=='sedan'))return false
    this.cancelTransfer()
    const previous=this.active,from=previous?.pos.clone()??person.pos.clone(),yaw=person.yaw
    const car=this.reserve(kind,model)
    if(car.rig.root.userData.tethered)return false
    if(this.active&&!this.leave(person))return false
    // On an open road the rescue vehicle can start in line with the car it
    // was summoned from. Never move the stranded car to make this possible.
    let ready=false
    if(model==='tow'&&previous&&previous!==car&&previous.grounded&&!animate){
      const d=previous.body.hd+car.body.hd+1.14
      const x=from.x+sin(yaw)*d,z=from.z+cos(yaw)*d
      const h=this.parkHeight(car,x,from.y,z,yaw)
      if(h!==undefined){car.place(x,h,z,yaw);ready=true}
    }
    if(!ready&&!this.roadside(car,from,yaw,animate))return false
    this.sidelined.delete(car)
    this.finishes.delete(car)
    car.wear.reset()
    car.rig.root.userData.locked=false
    this.visible(car,true)
    if(animate)return this.beginTransfer(person,car,true)
    this.board(person,car)
    return true
  }
  pursuit(level:number){
    if(!Number.isFinite(level))return
    if(!level){this.moves.clear();this.frontWait=0;if(this.custodyPull)this.cancelTransfer()}
    if(!this.stars&&level>0)this.dispatchDelay=1.45
    this.stars=clamp(Math.round(level),0,5)
    this.stopped=this.escaped=this.noise=0
    for(const car of this.police)if(car&&car.police>this.stars&&car.body.active&&!car.wear.disabled){
      const d=car.rig.root.userData
      if(d.offDuty)continue
      // Let the existing driver finish the trip after dismissal. Off-road
      // resets and isolated races can release unobserved slots immediately.
      clearChase(car)
      if(car!==this.transferCar&&!car.awaitingPatrol&&(!this.pursuitTarget||!this.roads.nodes.length||!recoveryFor(this.city).inView(car.pos,4.5)&&
        (!this.player||this.player.pos.distanceToSquared(car.pos)>25**2))){
        this.visible(car,false);continue
      }
      d.offDuty=true;d.retireAt=this.time+3+car.police*.3;d.returnAt=0
    }
    this.onPursuit?.(this.stars)
  }
  dismissPatrols(){
    for(const car of this.police)if(car?.police&&car.rig.root.userData.offDuty&&!car.wear.disabled){
      this.visible(car,false)
      car.rig.root.userData.offDuty=false
    }
  }
  private returnPatrols(person:Person,dt:number){
    for(const car of this.police){
      if(!car||car===this.transferCar)continue
      const d=car.rig.root.userData
      if(!d.offDuty||!car.body.active||!car.police||car.wear.disabled||this.drivers.get(car)?.responding)continue
      if(car.awaitingPatrol){
        car.drive(dt,0,0,false,true)
        d.retireAt=this.time+3.5
        d.returnAt=0
        continue
      }
      if(this.time>=d.retireAt){
        d.retireAt=this.time+.5
        if(car.pos.distanceToSquared(person.pos)>25**2&&!recoveryFor(this.city).inView(car.pos,4.5)){
          this.visible(car,false)
          continue
        }
      }
      if(this.time>=d.returnAt){
        // Pick the forward continuation, independent of the shared chase field.
        const {node,yaw}=this.roads.along(this.roads.nearest(car.pos),car.yaw,8+abs(car.speed)*.45)
        d.returnX=node.x-1.74*cos(yaw);d.returnZ=node.z+1.74*sin(yaw)
        d.returnYaw=yaw;d.returnAt=this.time+.24
      }
      const route=this.returnTarget
      route.pos.set(d.returnX,car.pos.y,d.returnZ)
      route.yaw=d.returnYaw
      chase(car,route,this.roads,this.all,0,dt,this.active?undefined:person.pos,this.transfer?.at.anchor)
    }
  }
  private patrols(person:Person,dt:number){
    if(!this.stars||!this.roads.nodes.length)return
    const foot=this.footTarget
    foot.pos.copy(person.pos);foot.vel.copy(person.vel)
    foot.speed=hypot(person.vel.x,person.vel.z);foot.yaw=person.yaw
    const focus:PursuitTarget=this.pursuitTarget??this.active??foot
    const dest=this.roads.nearest(focus.pos)
    this.roads.route(dest)
    let player=focus
    if(focus.roadOnly||focus.foot&&hypot(dest.x-focus.pos.x,dest.z-focus.pos.z)>8){
      player=this.roadTarget
      player.pos.set(dest.x,0,dest.z)
      player.yaw=dest.yaw
      player.search=focus.search
    }
    let nearest=Infinity
    this.moves.update(dt,this.transferring?null:this.active,player,this.stars,this.police,this.roads)
    let relief=!!focus.relief
    const count=min(this.stars,focus.units??5)
    const light=!!this.pursuitTarget&&count>=2&&this.stars<=3
    this.dispatchDelay=max(0,this.dispatchDelay-dt)
    // Once two teams are at a stationary scene, don't keep sending more
    // vehicles into the same street. Existing units continue to drive.
    if(this.pursuitTarget&&!this.dispatchDelay&&(abs(focus.speed)<1.4||player===this.roadTarget)){
      let close=0
      for(const c of this.police)if(c&&this.patrolReady(c)&&c.pos.distanceToSquared(focus.pos)<24**2)close++
      if(close>=2)this.dispatchDelay=1.35
    }
    // Deploy the quicker variants first on a moving call. Keep the same
    // roster, far spawn checks and one shared dispatch cooldown.
    const express=!!this.pursuitTarget&&!!focus.body&&focus.speed>7&&count>=2
    const first=express?min(2,count-1):0
    // The fast unit chases. Later units try the upcoming bends first.
    for(let slot=0;slot<count+(light?1:0);slot++){
      const i=slot===count?5:slot===0?first:slot===first?0:slot
      const held=!!this.pursuitTarget&&(this.dispatchDelay>0||!!focus.search)
      const existing=this.police[i]
      if(existing===this.transferCar||existing?.awaitingPatrol)continue
      if(held&&(!existing?.body.active||existing.rig.root.userData.offDuty))continue
      const cop=this.patrol(i)
      if(this.sinking.has(cop)||!cop.police||cop.wear.disabled||this.drivers.get(cop)?.responding)continue
      const d=cop.rig.root.userData
      if(d.offDuty){
        d.offDuty=false
        clearChase(cop)
        this.dispatchDelay=4.3
      }
      // 长距离任务中仅轮换一辆已远离玩家的车。搜索和自然消星不补车。
      if(relief&&!held&&cop.body.active&&!cop.tumbling&&cop.pos.distanceToSquared(focus.pos)>115**2&&
        cop.pos.distanceToSquared(person.pos)>115**2&&!recoveryFor(this.city).inView(cop.pos,4.5)){
        relief=false
        this.visible(cop,false)
      }
      if(!cop.body.active){
        if(held||d.tryPatrolAt>this.time)continue
        const ahead=slot===1||slot===2||slot===4,dir=player.yaw+(ahead?0:PI)
        const live=!!this.pursuitTarget
        const forward=live&&ahead&&express&&this.stars>=3
        const tries=forward?22:9
        // If the forward roads are in view, give the next corner a chance.
        // Never fill every open slot behind a moving player on the first tick.
        const reserve=forward&&slot===1&&this.police.some(c=>c&&this.patrolReady(c))
        if(reserve&&!this.frontWait)this.frontWait=this.time+3.4
        const wait=reserve&&this.time<this.frontWait
        for(let j=0;j<tries+(wait?0:9);j++){
          // One dispatch clock for all slots, including the escort bike.
          // Prefer a bend beyond the visible street before trying behind.
          const fork=j>=15&&j<tries
          const index=j>=tries?j-tries:fork?j-7:j
          const stretch=live?68+(slot*7)%23+min(8,index)*6+max(0,index-8)*14:24+8*i+index*4
          const {node,yaw}=this.roads.along(dest,j<tries?dir:dir+PI,stretch,fork)
          const f=angle(yaw+PI),x=node.x-cos(f)*1.56,z=node.z+sin(f)*1.56
          const radius=live?60:15
          if(hypot(focus.pos.x-x,focus.pos.z-z)<radius||hypot(person.pos.x-x,person.pos.z-z)<radius||
            focus.gate&&hypot(focus.gate.x-x,focus.gate.z-z)<16)continue
          const y=this.space.ground(x,z,.38,cop.body,false).height
          if(y<=WATER||recoveryFor(this.city).inView(this.nextPlace.set(x,y,z),5)&&
            !(forward&&j<tries&&index>=6&&behindCorner(this.city,x,y,z,cop.body.hd+.68))||
            this.all.some(o=>abs(o.pos.y-y)<2&&hypot(o.pos.x-x,o.pos.z-z)<9)||
            !cop.clear(x,y,z,f,.33))continue
          clearChase(cop)
          const approach=express&&cos(f-player.yaw)>.72?min(18,abs(player.speed)+6):12
          cop.place(x,y,z,f,min(approach,abs(player.speed)+4,cop.spec.top*.87))
          cop.rig.root.userData.elite=i===4
          this.visible(cop,true)
          if(slot===1)this.frontWait=0
          if(live)this.dispatchDelay=5.8-this.stars*.32
          break
        }
      }
      if(!cop.body.active){
        d.tryPatrolAt=this.time+.58
        if(this.pursuitTarget)this.dispatchDelay=slot===1&&this.frontWait>this.time?.61:.45
        continue
      }
      nearest=min(nearest,chase(cop,player,this.roads,this.all,this.stars,dt,
        this.active&&!this.transferring?undefined:person.pos,this.transfer?.at.anchor,this.moves.forCar(cop)))
      if(cop.pos.y<WATER+.05)this.startSink(cop)
    }
    if(this.pursuitTarget)return
    this.stopped=nearest<6.1&&abs(player.speed)<.8?this.stopped+dt:0
    this.escaped=nearest>46?this.escaped+dt:max(0,this.escaped-2*dt)
    if(this.stopped>2.85)this.pursuit(0)
    else if(this.escaped>6.2)this.pursuit(this.stars-1)
  }
  contact(view:DriverView,weight:number,actor?:object){
    if(!(view instanceof Car)||view.wear.disabled)return
    const factor=1-clamp(.02+weight*.206,.02,.25)
    view.speed*=factor
    view.vel.x*=factor;view.vel.z*=factor
    if(view.traffic){
      view.traffic.pause=max(view.traffic.pause,.57+weight*1.24)
      view.brake=true
    }else if(view===this.active){
      this.slowAfterContact=max(this.slowAfterContact,.057+.153*weight)
      if(this.onIncident){
        if(this.time>=this.pushedUntil&&abs(view.speed)>=4.8&&!this.transferring&&!this.scripted)
          this.onIncident('contact',weight,actor)
      }
    }
  }
  propContact(view:DriverView,point:{x:number;y:number;z:number},weight:number){
    if(!(view instanceof Car)||view.wear.wrecked||!Number.isFinite(weight+point.x+point.y+point.z))return
    const v=abs(view.speed),w=sat(weight)
    if(v<.15||w<=0)return
    const rate=1-min(.31,(.036+.29*w)*min(1,v/4.5))
    view.speed*=rate
    view.vel.x*=rate;view.vel.z*=rate
    const f=sat((v-.58)/12)*(.16+.68*w)
    const h=view.pos.y
    view.strike({x:point.x,y:clamp(point.y,h+.275,h+.635),z:point.z},f)
    if(f>.12)view.wear.collision(f*f*.091)
  }
  private drive(car:Car,person:Person,input:FrameInput,dt:number){
    if(car.tumbling)this.braking=false
    else if(input.tap('KeyF')&&!car.wear.disabled)this.braking=!this.braking
    if((input.tap('KeyH')||input.down('KeyH'))&&this.time-this.lastHorn>.48){
      this.cue('horn',car.pos,1)
      this.lastHorn=this.time
    }
    const pedal=input.slow&&car.speed*input.y>4.7?0:clamp(input.y,-1,1)
    car.drive(dt,-input.x,pedal,input.down('Space'),this.braking||this.yielding)
    this.slowAfterContact=max(0,this.slowAfterContact-dt)
    if(car.pos.y<=WATER+.07){
      const p=car.pos.clone();p.y=WATER
      this.unseat(person,car,p,car.yaw,true)
      this.startSink(car)
      return
    }
    if(!car.tumbling&&(this.braking||car.wear.burning)&&hypot(car.vel.x,car.vel.z)<.18&&car.grounded){
      if(this.beginTransfer(person,car))return
      if(car.wear.burning){this.evacuate(person,car);return}
    }
    if(car.impact>.86&&this.time-this.lastBump>.365){
      const glancing=car.hit&&abs(car.speed)>max(2.4,1.38*car.impact)
      const material=!car.hit?'suspension':glancing?'scrape':car.hit.feature==='vehicle'?'fender':'bump'
      this.cue(material,car.hit?car.impactPoint:car.pos,sat((car.impact+(glancing?abs(car.speed)*.19:0))/11))
      this.lastBump=this.time
      if(car.hit?.feature==='vehicle'){
        const other=this.all.find(o=>o.body===car.hit)
        if(other?.traffic)other.traffic.pause=max(other.traffic.pause,.82)
        if(!this.onIncident&&this.freeResponse){
          this.noise+=min(1.15,car.impact*.16)
          if(this.noise>=1.42&&this.stars<5)this.pursuit(this.stars+1)
        }
      }
    }
    this.noise=max(0,this.noise-dt*.053)
    if(car.slide>.08&&this.time-this.lastSkid>.17){
      this.cue('skid',car.pos,car.slide)
      this.lastSkid=this.time
    }
    if(car.surface==='wood'&&car.grounded){
      this.planks+=dt*abs(car.speed)
      if(this.planks>=2.16){
        this.cue('joint',car.pos,sat(abs(car.speed)/12))
        this.planks%=2.16
      }
    }
  }
  private roadLights(lights:boolean){
    const c=this.active?.wear.disabled||this.active?.rig.root.userData.airborne?null:this.active,health=c?.wear.lamps
    const level=c?.rig.root.userData.beam
    this.city.studio.setVehicleLighting?.(c?.rig.root??null,c?.speed??0,level===1?0:level===2?1:level===3?1.44:lights?1:.06,
      c?.brake?1:0,c?.steer??0,health?.x,health?.y,health?.z,health?.w,c?.kind==='mini')
  }
  private get automaticLights(){
    const u=this.city.studio.u
    return u.night.value>.08||u.dusk.value>.56||(u.rain?.value??0)>.56||(u.mist?.value??0)>.55
  }
  private occupied(car:Car){
    return !car.wear.wrecked&&!this.vacant.has(car)&&(!!car.traffic||!!car.police||car===this.active)
  }
  private vacateDriver(car:Car){
    if(this.vacant.has(car)||!car.traffic&&!car.police)return
    if(car.police&&car.wear.burning&&this.stars&&this.onPatrolDisabled&&
       !car.rig.root.userData.offDuty&&!car.rig.root.userData.patrolBike){
      // CabinDriver.step brakes to a stop, checks both exits and plays
      // the existing door and hand-off animation. A wreck interrupts it.
      this.driverFor(car).responding=true
      car.brake=true
      return
    }
    // An interrupted driver already has a checked exit in progress.
    // A fire must not move them to another door or stand them up early.
    if(!car.wear.wrecked&&this.drivers.get(car)?.responding)return
    this.vacant.add(car)
    this.dropDriver(car)
    car.halt()
    if(!car.wear.wrecked)this.cue('alight',this.escapePoint(car),car.yaw+car.side*PI*.46,car.rig.root.userData.driverLook)
  }
  private finishWreck(car:Car,immediate=false){
    recoveryFor(this.city).forget(car)
    if(this.player&&(this.active===car||this.transferCar===car))this.evacuate(this.player,car)
    this.vacateDriver(car)
    car.halt()
    car.rig.root.userData.driverDoorOpen=0
    car.rig.update(0,0,0,false,false,this.time,false)
    this.roadLights(this.automaticLights)
    this.onWreck?.(car,immediate)
  }
  wreckNow(car:Car):boolean{
    if(!this.all.includes(car)||!car.body.active||!car.wear.wreck())return false
    this.finishWreck(car,true)
    return true
  }
  private recycle(car:Car){
    this.endSink(car)
    this.dropDriver(car)
    recoveryFor(this.city).forget(car)
    const home=this.home.get(car),road=this.traffic.indexOf(car)
    car.halt()
    car.wear.reset()
    this.vacant.delete(car)
    this.borrowed.delete(car)
    this.finishes.delete(car)
    this.sidelined.delete(car)
    // Retire the old body immediately. The empty slot and its idle
    // driver must not materialise elsewhere until a safe space is free.
    this.visible(car,false)
    if(home||road>=0){
      const d=car.rig.root.userData
      d.locked=false
      d.indicator=d.flashUntil=d.windowLevel=d.beam=0
      if(road>=0)this.routeTraffic(car,road)
      this.returning.add(car)
      this.nextReturn=0
    }else{
      const patrol=this.police.indexOf(car)
      if(patrol>=0)car.police=patrol+1
    }
  }
  private returnCars(person:Person){
    if(!this.returning.size||this.time<this.nextReturn||this.transferring||this.inCourse)return
    this.nextReturn=this.time+.72
    const policy=recoveryFor(this.city)
    let remaining=Math.round(sat(this.density)*traffic.length)
    for(const c of this.all)if(c.traffic&&!c.wear.disabled)remaining--
    for(const c of this.returning){
      if(c.body.active){this.returning.delete(c);continue}
      const home=this.home.get(c)
      if(home){
        const [x,y,z,yaw]=home
        if(!policy.canPlace(this.nextPlace.set(x,y,z),person.pos,4.5)||
          policy.occupied(x,y,z,c.body.hw,c.rig.height,c.body,c.body.hd,yaw))continue
        const h=this.parkHeight(c,x,y,z,yaw)
        if(h===undefined)continue
        this.park(c,x,h,z,yaw)
      }else if(c.traffic){
        // Don't erase a healthy, visible driver just to honour an older
        // slot's order in the traffic pool.
        if(remaining<=0){this.returning.delete(c);continue}
        if(this.placeTraffic(c,0,true))remaining--
      }
    }
  }
  refreshStreets(){
    // recycle() removes from all; walk the stable pool and reuse normal
    // hidden-bay respawns instead of creating a second car on the spot.
    const policy=recoveryFor(this.city)
    for(const car of this.roster.values()){
      if(!car.body.active||car===this.active||car===this.transferCar||
        car===this.courseCar||car.contactLock||car.awaitingPatrol)continue
      const d=car.rig.root.userData,w=car.wear
      if(d.locked||d.tethered||d.temporary||policy.retained(car))continue
      if(w.disabled){this.recycle(car);continue}
      if(d.garage||d.baseSpec||car.police||this.drivers.get(car)?.responding)continue
      if(car.overturned||this.vacant.has(car)||this.borrowed.has(car))this.recycle(car)
      else if(w.integrity<1||w.scars.length||w.lost||w.flat||w.engine||w.strut){
        policy.forget(car)
        w.reset()
      }
    }
    for(const car of this.sinking.keys())this.endSink(car)
  }
  private streetCondition(car:Car,dt:number,person:Person){
    const {wear,rig:{root:{userData:d}}}=car
    const home=this.home.get(car)
    const changed=wear.integrity<1||wear.scars.length||wear.lost||wear.flat||wear.engine||wear.strut||car.overturned
    const unattended=!car.traffic&&!car.police&&(this.borrowed.has(car)||home&&(
      (car.pos.x-home[0])**2+(car.pos.z-home[2])**2>.28**2||abs(angle(car.yaw-home[3]))>.18))
    if(!changed&&!unattended)return
    const policy=recoveryFor(this.city)
    if(car===this.active||car===this.transferCar||this.inCourse||car===this.courseCar||car.contactLock||
      this.drivers.get(car)?.responding||d.tethered||d.temporary||car.police&&this.stars||
      !wear.wrecked&&(d.locked||d.garage||d.baseSpec)||wear.burning){
      policy.forget(car)
      return
    }
    if(!policy.ready(car,car.pos,dt,wear.wrecked?'wreck':'car',person.pos)||policy.retained(car))return
    // A live road car can continue its trip. Abandoned and wrecked cars
    // leave the road, including their solid and their cabin occupant.
    if(car.traffic&&!car.overturned&&!wear.disabled&&!this.vacant.has(car)){
      policy.forget(car)
      wear.reset()
    }
    else this.recycle(car)
  }
  private conditionStep(dt:number,person:Person){
    // Iterate the stable roster because evacuation can end a pursuit,
    // remove several patrols and change the visible array in one step.
    for(const car of this.roster.values()){
      if(!car.body.active)continue
      const wear=car.wear,blast=wear.tick(dt)
      if(!wear.disabled){
        this.streetCondition(car,dt,person)
        continue
      }
      if(blast){
        this.finishWreck(car)
        continue
      }
      const urgent=wear.fireLeft<=1.35
      if(this.transferCar===car&&this.active!==car||urgent&&this.active===car)this.evacuate(person,car)
      if(urgent)this.vacateDriver(car)
      if(!wear.wrecked)continue
      if(!car.grounded||car.tumbling&&!car.overturned)car.drive(dt,0,0)
      this.streetCondition(car,dt,person)
    }
  }
  relight(){
    const lights=this.automaticLights
    for(const car of this.all){
      const occupied=this.occupied(car)
      car.rig.update(0,car.speed,car.steer,car.brake,lights&&occupied,this.time,occupied)
    }
    this.refreshDrivers()
    this.roadLights(lights)
  }
  update(dt:number,t:number,input:FrameInput,person:Person){
    if(dt<=0)return
    this.custodyExit=undefined
    this.time=t
    this.signals?.(t)
    for(const [car,water] of this.sinking){
      if(water.update(dt,this.ripples))this.recycle(car)
      else car.pos.copy(car.rig.root.position)
    }
    this.pairLevel=0
    for(const car of this.all)car.contactLock=car===this.transfer?.car||car===this.claim?.action?.car
    this.player=person
    this.cooldown=max(0,this.cooldown-dt)
    this.doorBlocked=max(0,this.doorBlocked-dt)
    this.prompt=''
    this.conditionStep(dt,person)
    this.returnCars(person)
    this.adjustTraffic()
    if(!this.racing&&this.sidelined.size&&t>=this.retryParking&&!this.transferring)this.resumeParking()
    if(this.claim)this.reclaim(dt,person)
    if(this.transferring)this.transferStep(dt,person)
    else if(this.active)this.steerActive(this.active,person,input,dt)
    else if(this.canBoard(person)<Infinity&&this.nearestCar){
      const car=this.nearestCar
      const model=modelOf(car)
      this.prompt=this.doorBlocked>0?'车门旁空间不足':(this.occupied(car)?'抢车 · ':'驾驶')+(model?models[model].name:names[car.kind])
      if(input.tap('KeyF'))this.beginTransfer(person,car)
    }
    const lights=this.automaticLights
    if(this.transfer)this.transfer.car.contactLock=true
    if(this.stars)this.patrols(person,dt)
    if(this.police.length)this.returnPatrols(person,dt)
    // Walkers advance after the vehicle phase. Keep the original order
    // and cover the full 16 x 1.36 m yield corridor at every heading,
    // including the shorter reversing and standstill checks.
    const crowded=this.people.length>=32&&this.all.length>=8
    this.crossings.clear()
    if(crowded)for(const p of this.people)this.crossings.add(p,p.x,p.z,16.1)
    for(const car of this.all){
      const driver=this.drivers.get(car)
      if(driver?.responding&&car.police&&car.rig.root.userData.doorOpen){
        car.drive(dt,0,0,false,true)
      }else if(driver?.responding){
        const at=driver.step(dt,this.space,this.all,this.active?undefined:person.pos,this.people,this.cue)
        if(at)this.releaseDriver(car,driver,at)
      }else if(car.traffic&&car!==this.transfer?.car&&!this.vacant.has(car)){
        const pedestrians=crowded?this.crossings.at(car.pos):this.people
        flow(car,this.all,this.active&&!this.transferring?null:person.pos,pedestrians,dt,this.cue,this.transfer?.at.anchor,this.trafficRace,t,
          this.racing||this.stars||this.inCourse||this.trafficRace?undefined:this.city.parking,
          this.signals&&!(this.city.studio.u?.blackout?.value>.5)?this.roads:undefined)
        if(driver&&(car.traffic.stop?.depart||car.rig.root.userData.driverEnd))
          driver.curb(t,dt,this.space,this.all,this.active?undefined:person.pos,pedestrians,this.cue)
        // A long queue at the timber bridge is legitimate. Only check a
        // stale blockage once a second, outside both driving cameras.
        if(!car.wear.disabled&&car.traffic.wait>28&&car.traffic.wait%1<dt&&
          car.pos.distanceToSquared(person.pos)>115*115&&
          recoveryFor(this.city).canPlace(car.pos,person.pos,4.5)){
          this.placeTraffic(car,16,true)
        }
      }else if(car!==this.active&&!car.contactLock&&(!car.police||this.vacant.has(car))&&
          !car.wear.wrecked&&(car.drifting||!car.grounded||car.onDeck)){
        // Locked tyres can still slide. Let an empty vehicle carry its
        // momentum into the next parked car, with full wall/kerb sweeps.
        const data=car.rig.root.userData
        car.drive(dt,0,0,false,!data.tethered||data.towBrake,!data.tethered)
        if(!car.drifting&&car.grounded)car.halt()
      }
      if(car!==this.active&&car.pos.y<WATER+.04){
        this.submerged.push(car)
        continue
      }
      if(!driver?.responding&&car.wear.burning&&car!==this.active&&!this.vacant.has(car)){
        if(car.police)car.drive(dt,0,0)
        if(car.grounded&&abs(car.speed)<.18)this.vacateDriver(car)
      }
      const occupied=this.occupied(car)
      const d=car.rig.root.userData
      if(!car.traffic||driver?.responding||car===this.transferCar||car.wear.disabled)d.trafficBlink=undefined
      if(!occupied&&d.driverDoorOpen)d.driverDoorOpen=max(0,d.driverDoorOpen-3.4*dt)
      car.rig.update(dt,car.speed,car.steer,car.brake,lights&&occupied,t,occupied)
      if(car===this.active&&!this.transferring)this.sit(person,car,dt)
    }
    if(this.pairLevel>0&&this.time-this.lastBump>.365){
      this.cue(this.rub?'scrape':'fender',this.pairPoint,sat(this.pairLevel/14))
      this.lastBump=this.time
    }
    for(const car of this.submerged)this.startSink(car)
    this.submerged.length=0
    this.refreshDrivers()
    this.roadLights(lights)
  }
}
