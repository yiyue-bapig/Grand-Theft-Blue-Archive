import type {Vector3} from 'three'
import type {Campus} from './campus-api'
import type {Body} from './space'
import type {City} from './city'
import type {Pedestrian} from './streetlife'
import type {Car} from './motors-chassis'
import {approach,driverLanding,returnSpace} from './motor-transfer'
import {seatsOf} from './automobile-models'
import {fitSeat} from './streetlife-size'
import {recoveryFor} from './world-recovery'
import {canSee} from './streetlife-scuffle'
import {escorting} from './custody'
import {haloJoint} from './student-rig'
import {Doorways,Footprints,footing} from './people-company'
import {abs,atan2,cos,hypot,max,min,PI,sin,smooth,vec} from './math'

// 门、楼层和围墙都参与判断，避免隔着建筑或桥板直接结算。
export function sameSpace(city:City,a:Vector3,b:Vector3,ignore?:Body,source?:Body){
  const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z
  if(abs(dy)>3.4)return false
  const n=Math.ceil(hypot(dx,dz)/.34)
  for(let i=1;i<n;i++){
    const f=i/n
    if(city.space.obstacle(a.x+dx*f,a.y+.97+dy*f,a.z+dz*f,.065,.135,ignore,false,source))return false
  }
  return true
}

// Reuse the disembark animation in the passenger seat, with the same road
// clearance and hinge sweep as a normal transfer. Each car carries one guest.
class Arrival{
  private phase=0
  readonly boarding=true
  private end:Vector3
  private halo:Vector3
  constructor(readonly car:Car,readonly member:Pedestrian,private landing:Vector3,readonly entering=false){
    const data=car.rig.root.userData
    data.doorSide=-1;data.doorOpen=.01
    this.halo=member.figure.bones[haloJoint].position.clone()
    this.end=data.boardPoint(landing.clone())
    member.doorAction=this
  }
  pose(clock:number){
    const q=this.member,m=q.figure.mesh,t=this.phase
    const step=this.entering?1-smooth(.2,.82,t):smooth(.06,.88,t)
    const reach=this.entering?smooth(0,.15,t)*(1-smooth(.23,.37,t))+
      smooth(.68,.79,t)*(1-smooth(.9,1,t)):smooth(.62,.78,t)*(1-smooth(.84,.97,t))
    this.car.rig.root.userData.boardDriver(q.figure,clock,-1,this.end,.23+.77*step,reach,true)
    q.pos.copy(m.position)
    q.vel.setScalar(0)
  }
  step(dt:number){
    const data=this.car.rig.root.userData
    this.phase=min(1,this.phase+dt/(this.entering?1.62:1.28))
    data.doorOpen=(.01+.99*smooth(0,.3,this.phase))*(1-smooth(.75,1,this.phase))
    return this.phase>=1
  }
  finish(h:Campus,interrupted=false){
    const q=this.member,car=this.car,data=car.rig.root.userData
    if(!h.g.transferring||h.g.fleet.active!==car)data.doorOpen=0
    const halo=q.figure.bones[haloJoint]
    halo.position.copy(this.halo);halo.scale.y=1
    q.doorAction=undefined
    q.figure.mesh.rotation.set(0,0,0)
    if(!this.entering&&!interrupted)q.relocate(this.landing,car.yaw-.88)
    if(this.phase>=1)h.cue?.('doorLatch',car.pos,.56)
  }
}

type ReturnTrip={
  member:Pedestrian;car?:Car;door?:Arrival;retry:number;elapsed:number
  last:Vector3;stalled:number;seated:boolean
}

// Rows contain the uniform for each occupied place, not a spawn quota.
const uniforms=[[],[0,0],[0,1,0],[1,0,1,0],[1,2,0,2,1,0],[1,2,3,0,2,1,0,2]]
const pace=[0,4.49,5.18,5.91,6.64,7.12]
const sectors=Array.from({length:8},(_,i)=>vec(sin(i*PI/4),0,cos(i*PI/4)))
type Assignment={sector:number;until:number}

// 使用已有的玄龙门制服和步行解算，独占自己的临时成员。
export class Rounds{
  // Dispatched members occupy the front of the list. Existing residents
  // join in place at the back and never consume a spawn or return-car seat.
  readonly people:Pedestrian[]=[]
  private locals=new Map<Pedestrian,string>()
  private relieved=new Set<Pedestrian>()
  private review=0
  private get deployed(){return this.people.length-this.locals.size}
  isLocal(q:Pedestrian){return this.locals.has(q)}
  private releaseLocal(q:Pedestrian,defer=false){
    const name=this.locals.get(q)
    if(name===undefined)return
    this.locals.delete(q)
    this.assignments.delete(q)
    if(this.atDoor?.member===q)this.atDoor=undefined
    if(this.lead===q)this.lead=undefined
    q.figure.mesh.name=name
    q.disengage()
    if(q.company){
      q.company.patrol=false
      q.company.patrolCar=undefined
      q.company.goal.copy(q.pos)
      if(defer)this.relieved.add(q)
      else q.rejoin()
    }
  }
  private localResponse(focus:Vector3,level:number,indoors:boolean){
    const {life,city}=this.h.g
    const room=city.inside(focus)
    // A recalled, still walking passenger can turn back before a new
    // vehicle is dispatched. Never interrupt a door or seating animation.
    for(let i=this.trips.length-1;i>=0&&this.deployed<uniforms[level].length;i--){
      const t=this.trips[i],q=t.member
      if(!q.company||t.door||t.seated||q.motionLocked||escorting(q)||
         q.pos.distanceToSquared(focus)>46**2||indoors)continue
      if(t.car){
        t.car.awaitingPatrol=false
        this.partners.set(q,t.car)
        this.used.add(t.car)
      }
      this.trips.splice(i,1)
      this.enlist(q,level)
      this.route=0
    }
    for(const q of life.visiblePeople??[]){
      if(q.figure.look!==2||q.company||q.guest||q.racing||q.returnGoal||q.doorAction||
         q.motionLocked||q.station?.preview||this.locals.has(q)||q.pos.distanceToSquared(focus)>46**2)continue
      if(indoors&&(city.inside(q.pos)!==room||abs(q.pos.y-focus.y)>3.4))continue
      this.locals.set(q,q.figure.mesh.name)
      q.joinPatrol()
      this.enlist(q,level,true)
      this.route=0
    }
  }
  private exiting:Arrival[]=[]
  private used=new Set<Car>()
  private partners=new Map<Pedestrian,Car>()
  private trips:ReturnTrip[]=[]
  private assignments=new WeakMap<Pedestrian,Assignment>()
  private lead?:Pedestrian
  private atDoor?:{car:Car;member:Pedestrian;side:number;latch:Vector3}
  private nextDoor=0
  pullDriver(car:Car){
    const d=this.atDoor,g=this.h.g
    if(!d||d.car!==car||d.member.pos.distanceToSquared(d.latch)>.49**2||!d.member.company?.patrol)return false
    return g.fleet.pullForCustody(g.walker,d.member,d.side)
  }
  private assignDoor(car:Car){
    const {city,fleet}=this.h.g
    const last=this.atDoor
    this.atDoor=undefined
    // Prefer the driver's side. If a wall or traffic blocks the full
    // door and stumble arc, check the far side before assigning a run.
    for(const side of [1,-1]){
      const at=returnSpace(city.space,fleet.all,car,side,undefined,true)
      if(!at)continue
      let best=Infinity
      for(const q of this.people){
        if(q.doorAction||q.motionLocked||q.fleeing||abs(q.pos.y-at.latch.y)>.9)continue
        const d=q.pos.distanceToSquared(at.latch)
        if(d>16**2)continue
        const cost=d+(q===last?.member?0:4)
        if(cost>=best)continue
        best=cost;this.atDoor={car,member:q,side,latch:at.latch}
      }
      if(this.atDoor)return
    }
  }
  private direction=vec()
  private trail=new Footprints()
  private doors:Doorways
  private aim=vec()
  private spawn=vec()
  private next=0
  private waiting=0
  private nextWalk=0
  private route=0
  constructor(private h:Campus){
    this.doors=new Doorways(h.g.city)
  }
  private retire(i:number){
    const j=this.exiting.findIndex(a=>a.member===this.people[i])
    if(j>=0)this.exiting.splice(j,1)[0].finish(this.h)
    if(this.locals.has(this.people[i]))this.releaseLocal(this.people[i])
    else this.h.g.life.releaseGuest(this.people[i])
    const old=this.partners.get(this.people[i])
    if(old)this.used.delete(old)
    this.partners.delete(this.people[i])
    this.people.splice(i,1)
  }
  clear(){
    for(const q of this.relieved)q.rejoin()
    this.relieved.clear()
    while(this.people.length)this.retire(this.people.length-1)
    for(const trip of this.trips){
      trip.door?.finish(this.h,true)
      if(trip.car)trip.car.awaitingPatrol=false
      this.h.g.life.releaseGuest(trip.member)
    }
    this.trips.length=0
    this.trail.clear()
    this.used.clear()
    this.lead=this.atDoor=undefined;this.nextDoor=0
    this.next=this.route=this.waiting=this.nextWalk=0
  }
  private available(car:Car){
    const d=car.rig.root.userData
    return car!==this.h.g.fleet.transferCar&&car.police>0&&car.body.active&&!car.wear.disabled&&!car.tumbling&&
      !d.patrolBike&&!d.doorless&&!d.driverExit&&!car.wear.doorGone(-1)&&!!d.boardDriver
  }
  private reserve(trip:ReturnTrip,car:Car){
    trip.car=car
    car.awaitingPatrol=true
  }
  dismiss(from=0){
    // Reserve original rides before the fleet decides which vehicles can
    // leave. A member who arrived on foot can use a spare passenger seat.
    const first=this.trips.length,end=this.deployed
    if(!from){
      for(let i=end;i<this.people.length;i++)this.releaseLocal(this.people[i],true)
      this.people.length=end
      this.review=0
    }
    for(let i=from;i<end;i++){
      const q=this.people[i]
      if(!q.company)continue
      q.company.patrol=false
      q.company.patrolLevel=q.company.patrolIndex=0
      q.company.patrolCar=undefined
      q.disengage()
      q.gesture=undefined
      const door=this.exiting.find(a=>a.member===q)
      if(door)this.exiting.splice(this.exiting.indexOf(door),1)
      const trip:ReturnTrip={member:q,door,retry:0,elapsed:0,last:q.pos.clone(),stalled:0,seated:false}
      const car=this.partners.get(q)
      this.partners.delete(q)
      if(car&&(!from||car.rig.root.userData.offDuty)&&this.available(car)&&!car.awaitingPatrol&&
        q.pos.distanceToSquared(car.pos)<65**2)this.reserve(trip,car)
      this.trips.push(trip)
    }
    for(let i=first;i<this.trips.length;i++){
      const t=this.trips[i]
      if(!t.car&&!from)this.findRide(t)
    }
    this.people.splice(from,end-from)
    if(from)return
    this.exiting.length=0
    this.used.clear();this.partners.clear();this.trail.clear()
    this.lead=this.atDoor=undefined;this.nextDoor=0
    this.next=this.route=this.waiting=this.nextWalk=0
  }
  private findRide(t:ReturnTrip,except?:Car){
    const {fleet}=this.h.g
    let best:Car|undefined,distance=47**2
    for(const car of fleet.all){
      if(car===except||car.awaitingPatrol||!this.available(car)||this.trips.some(r=>r.car===car))continue
      if(!car.rig.root.userData.offDuty&&(except||!fleet.patrolReady(car)))continue
      const d=car.pos.distanceToSquared(t.member.pos)
      if(d<distance){distance=d;best=car}
    }
    if(best)this.reserve(t,best)
  }
  private seated(t:ReturnTrip,car:Car){
    const q=t.member,r=q.company!,seat=seatsOf(car)[0],scale=q.figure.mesh.scale.y
    r.fixed=r.seated=t.seated=true
    r.root=car.rig.root.userData.passengerFrame?.()??car.rig.root
    r.local.copy(seat);r.local.y+=.25-fitSeat*scale
    r.yaw=0;r.footY=(seat.y+.047-r.local.y)/scale;r.footZ=.467
    q.pos.copy(car.pos);q.vel.setScalar(0)
    car.awaitingPatrol=false
  }
  private walkAway(t:ReturnTrip){
    const q=t.member,r=q.company!,g=this.h.g
    if(q.pos.distanceToSquared(this.h.pos)>28**2&&!recoveryFor(g.city).inView(q.pos,2))return true
    if(t.retry>0)return false
    t.retry=1
    const path=g.life.nearestTrail(q.pos)
    if(path){
      const {trail,goal}=path,n=trail.nodes.length
      const index=goal+12<n?goal+12:max(0,goal-12)
      r.goal.copy(trail.nodes[index])
    }else{
      const yaw=atan2(q.pos.x-this.h.pos.x,q.pos.z-this.h.pos.z)
      r.goal.set(q.pos.x+sin(yaw)*9,q.pos.y,q.pos.z+cos(yaw)*9)
    }
    r.focus.copy(r.goal);r.speed=1.95
    return false
  }
  returns(dt:number){
    const g=this.h.g
    for(const q of this.relieved)if(!escorting(q)){
      q.rejoin();this.relieved.delete(q)
    }
    for(let i=this.trips.length-1;i>=0;i--){
      const t=this.trips[i],q=t.member,r=q.company,car=t.car
      if(escorting(q))continue
      if(!r||t.seated&&(!car?.body.active||!car.police||car.wear.wrecked)){
        if(car)car.awaitingPatrol=false
        if(r)g.life.releaseGuest(q)
        this.trips.splice(i,1)
        continue
      }
      if(t.seated){q.pos.copy(car!.pos);continue}
      t.elapsed+=dt;t.retry-=dt
      if(!car){
        if(t.door){t.door.finish(this.h,true);t.door=undefined}
        if(this.walkAway(t)){g.life.releaseGuest(q);this.trips.splice(i,1)}
        continue
      }
      if(!this.available(car)||t.elapsed>28||t.stalled>7||t.door&&abs(car.speed)>1.7){
        t.door?.finish(this.h,true);t.door=undefined
        car.awaitingPatrol=false;t.car=undefined;t.retry=t.stalled=t.elapsed=0
        this.findRide(t,car)
        continue
      }
      if(t.door){
        if(t.door.step(dt)){
          t.door.finish(this.h)
          if(t.door.entering)this.seated(t,car)
          else t.retry=.32
          t.door=undefined
        }
        continue
      }
      if(q.motionLocked||t.retry>0)continue
      t.retry=.17
      if(q.pos.distanceToSquared(t.last)>.16){t.last.copy(q.pos);t.stalled=0}
      else t.stalled+=.17
      if(abs(car.speed)>.25){r.goal.copy(q.pos);r.focus.copy(car.pos);continue}
      const at=driverLanding(g.city.space,g.fleet.all,car,-1)
      if(!at){r.goal.copy(q.pos);r.focus.copy(car.pos);continue}
      const distance=q.pos.distanceTo(at)
      r.focus.copy(car.pos)
      if(distance<.27&&abs(q.pos.y-at.y)<.22&&!car.rig.root.userData.doorOpen){
        t.door=new Arrival(car,q,q.pos.clone(),true)
        this.h.cue?.('doorLatch',car.pos,.55)
        continue
      }
      const path=distance<8.7?approach(g.city.space,car,q.pos,at):undefined
      r.goal.copy(path?.[1]??at)
      r.speed=min(3.42,max(1.22,distance*1.55))
    }
  }
  private enlist(q:Pedestrian,level:number,local=false){
    const route=q.company??q.accompany(),index=local?this.people.length:this.deployed
    route.following=route.patrol=true
    route.patrolLevel=level
    route.patrolIndex=index
    const team=uniforms[level]
    let role=local?0:team[index]
    if(role===3&&this.people.some(p=>p.company?.patrolRole===3))role=2
    route.patrolRole=role
    q.figure.mesh.name=role===3?'玄龙门 · 特勤队长':role===2?'玄龙门 · 特勤成员':role===1?'玄龙门 · 机动巡查':'玄龙门 · 巡查员'
    this.assignments.set(q,{sector:-1,until:0})
    if(local)this.people.push(q)
    else this.people.splice(index,0,q)
  }
  private assign(yaw:number,level:number){
    const q=this.h.g.life.guestAt(this.spawn,2)
    if(!q)return
    q.relocate(this.spawn,yaw)
    this.enlist(q,level)
    return q
  }
  disabled(car:Car,level:number,at:Vector3,yaw:number){
    if(!uniforms[level]?.length||this.deployed>=uniforms[level].length||
        this.h.g.life.mode==='peace'||!this.h.g.life.guestAt||this.used.has(car)&&this.exiting.some(a=>a.car===car))return false
    this.spawn.copy(at)
    if(!this.assign(yaw,level))return false
    this.used.add(car)
    this.waiting=0
    return true
  }
  private passenger(p:Vector3,level:number){
    const {life,city,fleet}=this.h.g
    if(!life?.guestAt||!fleet.all)return false
    // A driver-door request wins over starting a passenger exit on this tick.
    if(this.h.g.input?.tap('KeyF')&&!fleet.active&&fleet.canBoard(this.h.g.walker)<Infinity)return false
    for(const car of fleet.all){
      if(!fleet.patrolReady(car)||this.used.has(car)||abs(car.speed)>.78||car.pos.distanceToSquared(p)>23**2)continue
      const data=car.rig.root.userData
      if(data.patrolBike||!data.boardDriver||!data.boardPoint||data.doorless||data.doorOpen||data.driverDoorOpen||data.driverExit||car.wear.doorGone(-1))continue
      const at=driverLanding(city.space,fleet.all,car,-1)
      if(!at||at.distanceToSquared(p)<1||life.positions?.some(q=>q.distanceToSquared(at)<.65))continue
      this.spawn.copy(at)
      const seated=this.trips.findIndex(t=>t.car===car&&t.seated)
      let member:Pedestrian|undefined
      if(seated>=0){
        member=this.trips.splice(seated,1)[0].member
        member.company!.walk(at)
        this.enlist(member,level)
      }else member=this.assign(car.yaw,level)
      if(!member)return false
      this.partners.set(member,car)
      this.exiting.push(new Arrival(car,member,at))
      this.used.add(car)
      this.h.cue?.('doorLatch',car.pos,.55)
      return true
    }
    return false
  }
  private recruit(p:Vector3,yaw:number,level:number,moving:boolean){
    const {life,city}=this.h.g
    if(!life?.guestAt)return
    const id=this.deployed
    const eye=city.studio.camera
    const close=eye?.position?.distanceToSquared(p)<11**2
    if(close&&eye?.getWorldDirection)eye.getWorldDirection(this.direction)
    else this.direction.set(sin(yaw),0,cos(yaw))
    const view=close?eye.position:p
    const policy=recoveryFor(city)
    for(const r of [36,42,34])for(let i=0;i<12;i++){
      const a=yaw+(moving?0:PI+id*1.53)+Math.ceil(i*.5)*(i%2?1:-1)*(id%2?1:-1)*PI/6
      const x=p.x+sin(a)*r,z=p.z+cos(a)*r
      if(abs(x)>257||abs(z)>228)continue
      if(!eye?.isPerspectiveCamera&&(x-view.x)*this.direction.x+(z-view.z)*this.direction.z>0)continue
      const y=footing(city,x,z,p.y,.49)
      if(y===undefined)continue
      const at=this.spawn.set(x,y,z)
      if(policy.inView(at,4.5)||city.inside(at)||this.people.some(q=>q.pos.distanceToSquared(at)<8**2)||
         !sameSpace(city,at,p,this.h.g.active?.body))continue
      if(life.positions?.some(q=>q.distanceToSquared(at)<.84))continue
      return !!this.assign(atan2(p.x-x,p.z-z),level)
    }
  }
  private roundCar(from:Vector3,goal:Vector3){
    // A passenger can start against a parked car. Move clear of its
    // side before cutting towards the player, even in a bumper-to-bumper gap.
    const {fleet}=this.h.g
    for(const car of fleet.all){
      const b=car.body
      if(!b.active||!b.solid||abs(car.speed)>1.2||abs(from.y-car.pos.y)>1.2||
        !b.contains(from.x,from.z,.96))continue
      const u=(from.x-b.x)*b.c-(from.z-b.z)*b.s
      const v=(from.x-b.x)*b.s+(from.z-b.z)*b.c
      const end=(goal.x-b.x)*b.s+(goal.z-b.z)*b.c
      if(abs(u)<b.hw-.08||abs(v)>b.hd+.24&&v*(end-v)>0)continue
      const side=(u>0?1:-1)*(b.hw+1.04)
      const far=(end>v?1:-1)*(b.hd+.88)
      if(abs(end-v)<.35||!b.contains(from.x+(goal.x-from.x)*.34,from.z+(goal.z-from.z)*.34,.57))continue
      goal.set(b.x+b.c*side+b.s*far,from.y,b.z-b.s*side+b.c*far)
      return
    }
  }
  private deploy(dt:number,focus:Vector3,level:number,fast:boolean){
    const {fleet,active,walker}=this.h.g
    this.waiting+=dt
    this.nextWalk-=dt
    if((this.next-=dt)>0)return
    // Check for a safe passenger exit independently of player speed.
    this.next=.17
    if(this.passenger(focus,level)){
      this.waiting=0
      this.next=level<3?3.8:level===3?2.45:1.37
      return
    }
    if(this.nextWalk>0||active&&fast)return
    const running=!active&&fast
    const delay=running?max(2.65,8.8-level*1.23):this.deployed?max(3.3,11.7-level*1.68):
      level<4?8.75:level===4?6.2:4.5
    if(this.waiting<delay)return
    // Keep the door handoff whenever a passenger is about to get out.
    const keepDoor=!running&&this.deployed<2
    if(this.waiting<delay+(running?1.37:keepDoor?7.8:4.25)&&fleet.all.some(c=>fleet.patrolReady(c)&&
      !this.used.has(c)&&!c.rig.root.userData.patrolBike&&c.pos.distanceToSquared(focus)<(keepDoor?55:26)**2))return
    const yaw=running?atan2(walker.vel.x,walker.vel.z):active?.yaw??walker.yaw
    if(this.recruit(focus,yaw,level,running))this.waiting=0
    this.nextWalk=.82
  }
  private chooseLead(focus:Vector3){
    let best=Infinity,lead:Pedestrian|undefined
    for(const q of this.people){
      if(q.doorAction||q.motionLocked)continue
      const d=q.pos.distanceToSquared(focus)
      if(d>=best)continue
      const cost=d+(q===this.lead?0:3.4)+(abs(q.pos.y-focus.y)>.8?90:0)
      if(cost<best){best=cost;lead=q}
    }
    this.lead=lead
  }
  private slot(q:Pedestrian,a:Assignment,focus:Vector3,mask:number,radius:number){
    // Keep the closest reachable place rather than giving every member the
    // same destination. A small bias prevents swapping places each tick.
    let best=Infinity,chosen=-1
    const dx=q.pos.x-focus.x,dz=q.pos.z-focus.z
    for(let n=0;n<8;n++){
      if(mask&(1<<n))continue
      const u=sectors[n].x*radius,v=sectors[n].z*radius
      const cost=(u-dx)**2+(v-dz)**2+(n===a.sector?0:3.5)
      if(cost>=best)continue
      const y=footing(this.h.g.city,focus.x+u,focus.z+v,focus.y,.34)
      if(y===undefined)continue
      this.aim.set(focus.x+u,y,focus.z+v)
      best=cost;chosen=n
    }
    a.sector=chosen
    return chosen<0?mask:mask|(1<<chosen)
  }
  step(dt:number,level:number,focus:Vector3,deploy:boolean,fast:boolean,search:boolean,respond:boolean,roomFocus?:Vector3){
    const g=this.h.g,limit=uniforms[level].length
    for(let i=this.exiting.length-1;i>=0;i--){
      const a=this.exiting[i]
      if(!g.fleet.patrolReady(a.car)||abs(a.car.speed)>1.7||a.step(dt)){
        a.finish(this.h)
        this.exiting.splice(i,1)
      }
    }
    for(let i=this.people.length-1;i>=0;i--){
      const q=this.people[i]
      const center=roomFocus&&this.isLocal(q)?roomFocus:focus
      if(!q.company||q.station&&!q.station.available||!q.doorAction&&q.pos.distanceToSquared(center)>78**2&&
        (!q.figure.mesh.visible||!recoveryFor(g.city).inView(q.pos,3)))this.retire(i)
    }
    if(this.deployed>limit)this.dismiss(limit)
    if((this.review-=dt)<=0){
      this.review=.14
      if((deploy||roomFocus)&&g.life.mode!=='peace')this.localResponse(roomFocus??focus,level,!!roomFocus)
    }
    if(deploy&&!search&&!g.transferring){
      this.trail.record(focus)
      if(this.deployed<limit)this.deploy(dt,focus,level,fast)
    }
    // Break off immediately when the encounter changes. Keep the existing
    // animation clock running between the less frequent path updates.
    const car=g.fleet.active
    const ready=respond&&!search&&!g.transferring&&g.life.mode!=='peace'&&g.combat?.hp!==0
    const canAct=(q:Pedestrian)=>ready&&(deploy||!!roomFocus&&this.locals.has(q))&&
      (!g.active||!!car&&!car.wear.disabled)
    for(let i=0;i<this.people.length;i++){
      const q=this.people[i],route=q.company!
      route.patrolLevel=level
      route.patrolIndex=i
      const acting=canAct(q)
      if(!acting||route.patrolCar!==car?.body){
        if(q.angry)q.disengage()
        route.patrolCar=acting?car?.body:undefined
      }
    }
    if((this.route-=dt)>0)return
    this.route=level>=4?.096:.117
    this.chooseLead(roomFocus??focus)
    const speed=car?abs(car.speed):hypot(g.walker.vel.x,g.walker.vel.z)
    const moving=!search&&deploy&&speed>1.65
    if(car&&speed<1.35&&deploy&&!search&&!g.transferring&&this.lead&&!car.wear.disabled&&
        car.grounded&&!car.tumbling&&g.life.mode!=='peace'&&car.pos.distanceToSquared(focus)<1.5**2){
      if(this.h.time>=this.nextDoor||this.atDoor&&this.atDoor.car!==car){
        this.assignDoor(car);this.nextDoor=this.h.time+.32
      }
    }else{this.atDoor=undefined;this.nextDoor=0}
    let occupied=0
    for(let i=0;i<this.people.length;i++){
      const q=this.people[i],route=q.company!
      if(q.doorAction)continue
      const target=roomFocus&&this.locals.has(q)?roomFocus:focus
      route.focus.copy(target)
      const x=target.x-q.pos.x,z=target.z-q.pos.z,d=hypot(x,z)
      if(car&&this.atDoor?.member===q){
        if(q.angry)q.disengage()
        const latch=this.atDoor.latch
        const path=d<8.5?approach(g.city.space,car,q.pos,latch):undefined
        route.goal.copy(path?.[1]??latch)
        if(!path)this.roundCar(q.pos,route.goal)
        route.speed=4.85
        continue
      }
      const primary=q===this.lead,info=this.assignments.get(q)!
      // The lead member still approaches for arrest. Proximity and low stars
      // no longer override an escalated pursuit with a melee-only reaction.
      const gap=g.active?3.25:.88
      const close=canAct(q)&&!q.motionLocked&&d<(q.angry?15.4:11.6+level*.58)&&abs(q.pos.y-target.y)<1.4
      const act=close&&canSee(g.city.space,q.pos,target,15.5,car?.body)
      if(act){
        info.until=this.h.time+.38
        const style=route.patrolRole>=2?2:1
        if(!q.angry||q.relic!==style){
          q.gesture=undefined
          q.confront(undefined,style,90,.07+(i%3)*.09)
        }
      }else if(q.angry&&(!close||!q.relic||this.h.time>info.until))q.disengage()
      const top=pace[level]-(i%3)*.08
      route.speed=min(search?2.13:top,max(1.5,(d-gap)*2.2,moving?speed+.79:0))
      if(act&&!moving)route.speed=min(route.speed,primary?2.4+level*.24:1.85)
      if(car&&!fast&&deploy&&!search&&d<13){
        // Walk along the near side to the door instead of trying to reach
        // a point inside the bumper of either stopped car.
        const {c,s,hw}=car.body
        const side=(z*s-x*c<0?-1:1)*(hw+1.15)
        const along=primary&&!this.atDoor?0:(i%2?-1:1)*min(car.body.hd,1.25+.21*i)
        route.goal.set(target.x+side*c+along*s,target.y,target.z-side*s+along*c)
        this.roundCar(q.pos,route.goal)
        continue
      }
      if(d<.001||!moving&&d<gap+.12&&(primary||!act)||!deploy&&abs(q.pos.y-target.y)>2.5){
        route.goal.copy(q.pos)
        if(search){
          const yaw=this.h.time*1.32+i*2.094
          route.focus.set(q.pos.x+sin(yaw)*3,q.pos.y,q.pos.z+cos(yaw)*3)
        }
        if(d<2.35&&!fast)q.express('watch',.38,route.focus)
        continue
      }
      const offset=primary?0:(i%2?1:-1)*(.73+.32*(i%4))
      const follow=moving&&!g.active&&primary?.36:gap
      this.aim.set(target.x-(x*follow+z*offset)/d,target.y,target.z-(z*follow-x*offset)/d)
      if(!g.active&&moving&&d<26){
        this.aim.x+=g.walker.vel.x*.22
        this.aim.z+=g.walker.vel.z*.22
      }else if(!moving&&!primary&&deploy&&!g.active&&!search&&d<12&&act){
        occupied=this.slot(q,info,target,occupied,i<3?3.35:4.8+(i%2)*.88)
      }
      this.trail.aim(g.city,q.pos,this.aim,route.goal)
      if(deploy&&d<16)this.roundCar(q.pos,route.goal)
      this.doors.guide(target,route.goal)
    }
  }
}
