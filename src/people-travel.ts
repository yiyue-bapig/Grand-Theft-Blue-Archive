import type {Vector3,Object3D} from 'three'
import type {Campus,Goal} from './campus-api'
import {abs,atan2,clamp,cos,half,hypot,max,min,PI,sin,smooth,TAU,turn,vec} from './math'
import type {Pedestrian} from './streetlife'
import {Company,Doorways,Footprints,footing,offset,type Greeting} from './people-company'
import {fitSeat} from './streetlife-size'
import type {ReferenceStyle} from './streetlife-model'
import {nature} from './people-notes'
import {canSee} from './streetlife-scuffle'
import {across,depth,through,turnDoor,type DoorEnd,type DoorView} from './venue-door'
import {panelZ,towerCab,type TowerCab} from './tower-lift'

export function point(at:Goal,out=vec()){return Array.isArray(at)?out.fromArray(at):out.copy(at)}
type Role='friend'|'wait'|'escort'|'move'|'pin'|'drop'|'visit'|'queue'
type Seat={base:Vector3,front:Vector3,yaw:number,t:number,via:Vector3[],age:number}
type Crossing={from:DoorEnd,to:DoorEnd,door:DoorView,lane:number,delay:number,speed:number}
type LiftSpot={x:number,z:number,lane:number,stage:'approach'|'enter'|'inside'}
export class Member {
  readonly route:Company
  readonly origin:Vector3
  readonly target=vec()
  readonly previous=vec()
  readonly key:string
  index=-1
  seat?:Seat
  crossing?:Crossing
  lift?:LiftSpot
  lag=0
  wait=0
  check=0
  timeout=0
  constructor(readonly p:Pedestrian,public role:Role,key=''){
    this.origin=p.pos.clone()
    this.target.copy(p.pos)
    this.previous.copy(p.pos)
    this.route=p.accompany()
    this.key=key
  }
  get aboard(){return this.index>=0}
  get follower(){return !this.p.racing&&(this.role==='friend'||this.role==='escort')}
  walk(at=this.p.pos){
    this.index=-1
    this.seat=undefined
    this.crossing=undefined
    this.lift=undefined
    this.route.walk(at)
    this.check=this.lag=0
  }
  pin(at:Vector3,yaw:number,seated:boolean,speed=0,helm?:Object3D){
    if(this.crossing||this.lift)this.walk()
    const p=this.p,c=this.route
    this.index=-1
    c.root=undefined
    c.fixed=true
    c.seated=seated
    c.pinnedSpeed=seated||!Number.isFinite(speed)?0:clamp(speed,0,7)
    p.yaw=yaw
    p.pos.copy(at)
    if(seated)p.pos.y-=fitSeat*p.figure.mesh.scale.y
    c.helm=helm
    if(helm?.parent&&seated){
      c.root=helm.parent
      c.local.copy(at)
      c.root.worldToLocal(c.local)
      c.local.y-=fitSeat*p.figure.mesh.scale.y
      c.yaw=0;c.footY=.08;c.footZ=.396
      c.cruise=clamp(abs(speed)/9,0,1)
      p.gesture=undefined
    }
    p.vel.set(0,0,0)
  }
}

export class Outing {
  readonly members:Member[]=[]
  readonly friends:Member[]=[]
  private readonly guests=new Map<string,Member>()
  private readonly footprints=new Footprints()
  private readonly doors:Doorways
  private readonly cab?:TowerCab
  private lifting=false
  private readonly near=vec()
  private readonly aim=vec()
  private readonly another=vec()
  private readonly rideSeat:Vector3[]=[]
  private readonly riders:Member[]=[]
  private readonly doorActors:Pedestrian['figure']['mesh'][]=[]
  private readonly walking:Pedestrian[]=[]
  private exit?:DoorEnd
  private seatChange=false
  private vehicle:Campus['g']['active']=null
  private displaced=false
  private rest=0
  private lastRest=false
  private next=0
  private syncDance=false
  get dancing(){return this.syncDance||this.h.g.walker.motion.gesture?.kind==='dance'}
  set dancing(on:boolean){this.syncDance=on}
  constructor(private h:Campus){
    this.doors=new Doorways(h.g.city)
    this.cab=towerCab(h.g.city)
    h.on('friend:walkers',()=>{
      this.walking.length=0
      for(const m of this.members)if(m.follower&&!m.aboard)this.walking.push(m.p)
      return this.walking
    })
    h.on('venue:hold-company',()=>{
      for(const m of this.members)if(m.crossing)return true
      return false
    })
    h.on('venue:company',()=>{
      this.doorActors.length=0
      for(const m of this.members)if(m.follower&&!m.aboard&&m.p.figure.mesh.visible)this.doorActors.push(m.p.figure.mesh)
      return this.doorActors
    })
    h.on('friend:guest',(key:string,at:Goal,name?:string,look?:ReferenceStyle)=>this.guest(key,at,name,look)?.p.pos??null)
    h.on('friend:move',(key:string,to:Goal,action?:Greeting,focus?:Goal)=>{
      const m=this.guests.get(key)
      if(!m)return
      if(m.role==='escort')this.unlist(m)
      m.role='move'
      const c=m.route
      if(c.fixed)m.walk()
      point(to,c.goal)
      c.speed=5.7
      point(focus??to,c.focus)
      if(action)m.p.express(action,action==='dance'?3.6:action==='kick'?.59:1.45,c.focus)
      return m.p.pos
    })
    h.on('friend:pin',(key:string,at:Goal,yaw:number,seated:boolean,action?:Greeting,speed?:number,helm?:Object3D)=>{
      const m=this.guests.get(key)??this.guest(key,at,undefined,undefined,true)
      if(!m)return
      if(m.role==='escort')this.unlist(m)
      m.role='pin'
      m.pin(point(at,this.near),yaw,seated,speed,helm)
      if(action)m.p.express(action,action==='kick'?.59:1.51)
      return m.p.pos
    })
    h.on('friend:seated',(key:string)=>!!this.guests.get(key)?.aboard&&this.vehicle===h.g.active)
    h.on('friend:board',(key:string)=>this.escort(key,true))
    h.on('friend:escort',(key:string)=>this.escort(key,false))
    h.on('friend:remove',(key:string)=>{const m=this.guests.get(key);if(m)this.remove(m)})
    h.on('friend:drop',(key:string,to?:Goal)=>this.drop(key,to))
    h.on('friend:aboard',()=>this.aboard)
    h.on('friend:seats',()=>max(0,this.seats().length-this.aboard))
    h.on('friend:count',()=>this.friends.length)
    h.on('friend:racing',(id:number,away:boolean)=>{
      const p=h.g.life.residents[id]
      if(!p||p.guest||p.leaving)return false
      p.racing=away
      const m=this.member(p)
      if(m){
        this.unlist(m)
        if(away&&m.role!=='friend')this.remove(m)
        else if(away){if(m.aboard||m.seat)this.disembark(m);m.walk()}
        else{m.lag=5;m.check=0}
      }
      return true
    })
    h.on('friend:dance',(on:boolean)=>{
      this.dancing=!!on
      if(!on)for(const {p} of this.friends)if(p.gesture?.kind==='dance')p.gesture.left=.21
      return this.friends.length
    })
  }
  member(p:Pedestrian){
    for(const m of this.members)if(m.p===p)return m
  }
  private unlist(m:Member){
    this.seatChange=true
    const index=this.riders.indexOf(m)
    if(index>=0)this.riders.splice(index,1)
  }
  add(p:Pedestrian,type:Role,key=''){
    let m=this.member(p)
    if(m){m.role=type;m.timeout=0;m.check=0}
    else{m=new Member(p,type,key);this.members.push(m)}
    if(key)this.guests.set(key,m)
    if(type==='friend'&&!this.friends.includes(m)){
      this.friends.push(m)
      this.seatChange=true
    }
    return m
  }
  remove(m:Member){
    const i=this.members.indexOf(m)
    if(i<0)return
    if(m.role==='friend'||m.role==='escort')this.unlist(m)
    if(m.p.guest){
      this.guests.delete(m.key)
      this.h.g.life.releaseGuest(m.p)
    }else{
      if(m.aboard||m.seat)this.disembark(m)
      const p=m.p
      // An assigned post can be on a different level after a phone call.
      // Restore its resident directly when a return walk is impossible.
      if(m.lift&&this.cab?.moving||(p.seatedHere||p.role||p.buddy||p.pos.y>75)&&p.pos.distanceToSquared(m.origin)>7**2){
        p.relocate(m.origin)
      }
      p.rejoin()
      if(p.seatedHere&&p.pos.distanceToSquared(p.seatedHere)<.03)p.leaveView()
      if(m.role==='friend'){
        const j=this.friends.indexOf(m)
        if(j>=0)this.friends.splice(j,1)
      }
    }
    this.members.splice(i,1)
    if(!this.members.length){
      this.vehicle=null
      this.lifting=false
      this.exit=undefined
      this.doorActors.length=0
      this.walking.length=0
      this.seatChange=this.lastRest=false
      this.footprints.clear()
    }
  }
  private guest(key:string,at:Goal,name?:string,look?:ReferenceStyle,exact=false){
    const previous=this.guests.get(key)
    if(previous){
      if(previous.role!=='drop')return previous
      this.remove(previous)
    }
    if(this.guests.size>=12){
      const leaving=this.members.find(m=>m.role==='drop')
      if(leaving)this.remove(leaving)
    }
    if(!key||this.guests.size>=12)return
    const v=point(at)
    if(!Number.isFinite(v.x+v.y+v.z))return
    const pos=exact?v:this.freeSpot(v,0,6.2)
    if(!pos)return
    const style=look===0||look===1||look===2||look===3?look:(this.next++%2?1:0)
    const p=this.h.g.life.guestAt(pos,style)
    if(name)p.figure.mesh.name=name
    const m=this.add(p,'wait',key)
    m.route.focus.copy(this.h.pos)
    return m
  }
  private escort(key:string,mustSeat:boolean){
    const available=this.seats().length
    let needed=0
    for(const m of this.members)if(m.role==='escort'&&m.key!==key)needed++
    if(mustSeat&&needed>=available)return false
    const m=this.guests.get(key)??this.guest(key,this.h.pos,undefined,undefined,available>needed)
    if(!m)return false
    this.seatChange=true
    m.role='escort'
    if(!m.aboard&&m.route.fixed)m.walk()
    this.arrange()
    return !mustSeat||m.aboard
  }
  private drop(key:string,to?:Goal){
    const m=this.guests.get(key)
    if(!m)return false
    this.unlist(m)
    const dock=to?point(to):undefined
    if(m.route.fixed&&!this.disembark(m,dock)){
      this.remove(m)
      return true
    }
    m.role='drop'
    const destination=dock??offset(this.aim,m.p.pos,m.p.yaw,1.5,3.2)
    const goal=this.freeSpot(destination,0,3,m.p)
    m.walk(goal??m.p.pos)
    m.route.focus.copy(this.h.pos)
    m.route.speed=1.94
    m.timeout=6.7
    m.p.express('wave',1.44,this.h.pos)
    return true
  }
  get aboard(){
    return this.vehicle&&this.h.g.active===this.vehicle?this.riders.length:0
  }
  private seats(){
    const g=this.h.g
    if(g.fleet.active){
      return this.h.call<Vector3[]>('car:seats',g.fleet.active)??[]
    }
    this.rideSeat.length=0
    if(g.rides.active){
      const s=this.h.call<Vector3|null>('ride:seat')
      if(s)this.rideSeat.push(s)
    }
    return this.rideSeat
  }
  private arrange(){
    const {g}=this.h,r=g.fleet.active??g.rides.active
    if(g.transferring)return
    this.seatChange=false
    this.riders.length=0
    const seats=this.seats(),frame=r?(r.rig.root.userData.passengerFrame?.()??r.rig.root):undefined
    let next=0,followers=0
    // Commission riders board first. A person without a seat stays on
    // shore, never standing in the driver's lap or on top of the roof.
    for(let pass=0;pass<2;pass++)for(const m of this.members){
      if(m.p.racing||(pass===0?m.role!=='escort':m.role!=='friend'))continue
      const c=m.route,p=m.p
      followers++
      if(r&&next<seats.length){
        if(!m.aboard){
          if(m.crossing||m.lift)m.walk()
          p.gesture=undefined
          p.rainPlan.reset()
          p.props?.ride?.(r,0)
          m.seat=undefined
        }
        c.fixed=c.seated=true
        c.blend=1
        c.root=frame
        m.index=next
        c.local.copy(seats[next++])
        c.yaw=r.kind==='cycle'?half:0
        // A compressed car cushion is 25cm above the avatar root. On a
        // boat the stern seat is 33cm higher. Tuck the feet into the well.
        const scale=p.figure.mesh.scale.y,y=c.local.y
        c.local.y+=(g.fleet.active?.25:.33)-fitSeat*scale
        c.footY=r.kind==='cycle'?0:((g.fleet.active?y+.047:y+.18)-c.local.y)/scale
        c.footZ=g.fleet.active?(m.index?.403:.467):.302
        p.vel.set(0,0,0)
        this.riders.push(m)
      }else if(m.aboard)this.disembark(m)
    }
    if(r&&r!==this.vehicle&&this.friends.length&&next<followers){
      this.h.say('座位有限，没坐上的同伴会在你下车后集合')
    }
    this.vehicle=r
    if(next)this.positionRiders()
  }
  // Seat allocation only changes with the roster or vehicle. During the
  // ride update just the world positions once, after suspension has moved.
  private positionRiders(){
    const g=this.h.g,r=g.fleet.active??g.rides.active
    if(!r||r!==this.vehicle)return
    const chassis=r.rig.root
    for(const m of this.riders){
      const c=m.route,p=m.p,frame=c.root!
      p.pos.copy(c.local)
      if(frame!==chassis)p.pos.applyQuaternion(frame.quaternion).add(frame.position)
      p.pos.applyQuaternion(chassis.quaternion).add(chassis.position)
      p.yaw=r.yaw+c.yaw
    }
  }
  private disembark(m:Member,destination?:Vector3){
    const g=this.h.g
    const shore=destination&&g.rides.active?.kind==='boat'?this.freeSpot(destination,1.26,2.2,m.p):undefined
    const spot=shore??(m.seat?this.freeSpot(m.seat.front,0,1.34,m.p):undefined)??
      this.freeSpot(g.walker.pos,.85,5.5,m.p)??(destination?this.freeSpot(destination,0,2.2,m.p):undefined)
    m.walk()
    if(spot){
      m.p.relocate(spot,g.walker.yaw)
      m.route.goal.copy(spot)
      return true
    }
    // No clear dock at this point. Resume from the last safe ground.
    m.p.relocate(m.origin)
    m.route.goal.copy(m.origin)
    m.lag=4
    return false
  }
  private occupied(at:Vector3,who?:Pedestrian,r=.64){
    const {life,walker}=this.h.g
    if(at.distanceToSquared(walker.pos)<r*r)return true
    for(const p of life.visiblePeople)if(p!==who&&p.pos.distanceToSquared(at)<r*r)return true
    for(const m of this.members)if(m.p!==who&&!m.aboard&&m.p.pos.distanceToSquared(at)<r*r)return true
    for(const c of life.cats)if(c.mesh.visible&&at.distanceToSquared(c.mesh.position)<r*r)return true
    return false
  }
  freeSpot(at:Vector3,start=0,limit=4,p?:Pedestrian,connected=false){
    const city=this.h.g.city
    const a=this.h.g.walker.yaw+Math.PI+(p?.serial??0)*2.4
    for(let r=start;r<=limit;r+=.63){
      const n=r===0?1:12
      for(let j=0;j<n;j++){
        const angle=a+j*TAU/n,x=at.x+r*sin(angle),z=at.z+r*cos(angle)
        const y=footing(city,x,z,at.y,at.y< -2.5?1.56:.31)
        if(y===undefined||this.occupied(this.another.set(x,y,z),p))continue
        if(connected&&!canSee(city.space,at,this.another,limit+.5))continue
        return this.another.clone()
      }
    }
  }
  regroup(m:Member){
    if(m.p.racing)return false
    if(m.aboard)return true
    const w=this.h.g.walker
    if(w.swimming)return false
    const seat=w.motion.state==='sit'
    const origin=seat?offset(this.aim,w.pos,w.yaw,0,1.84):w.pos
    const at=this.freeSpot(origin,seat?0:1.45,4.6,m.p,true)
    if(!at)return false
    m.walk(at)
    m.p.relocate(at,w.yaw)
    m.p.express('wave',1.13,w.pos)
    return true
  }
  private selectSeat(m:Member){
    const {city,walker:w}=this.h.g
    let best=4.7**2
    for(const a of city.actions){
      if(a.kind!=='sit'||a.pos.distanceToSquared(w.pos)>best||abs(a.pos.y-w.pos.y)>.88)continue
      const b=city.space.ground(a.pos.x,a.pos.z,a.pos.y+.044,undefined,false).body
      if(!b||b.feature!=='prop')continue
      for(const s of [0,.61,-.61,1.16,-1.16]){
        if(abs(s)>b.hw-.22)continue
        const base=offset(this.near,a.pos,a.yaw,s,0)
        if(!b.contains(base.x,base.z,-.055)||this.occupied(base,m.p,.59))continue
        if(this.members.some(q=>q!==m&&q.seat&&q.seat.base.distanceToSquared(base)<.57**2))continue
        const f=offset(this.aim,base,a.yaw,0,.71)
        const y=footing(city,f.x,f.z,base.y-.45)
        if(y===undefined)continue
        f.y=y
        if(this.occupied(f,m.p,.52))continue
        best=a.pos.distanceToSquared(w.pos)
        const dx=m.p.pos.x-a.pos.x,dz=m.p.pos.z-a.pos.z
        const along=dx*sin(a.yaw)+dz*cos(a.yaw),side=dx*cos(a.yaw)-dz*sin(a.yaw)
        const via:Vector3[]=[]
        if(along<b.hd+.23){
          // Walk around the nearer armrest before approaching the seat.
          const end=(side<0?-1:1)*(b.hw+.49)
          for(const distance of [-b.hd-.49,b.hd+.52]){
            if(distance<0&&along>-.2)continue
            const v=offset(vec(),a.pos,a.yaw,end,distance)
            const height=footing(city,v.x,v.z,y)
            if(height===undefined)continue
            v.y=height
            via.push(v)
          }
        }
        m.seat={base:base.clone(),front:f.clone(),yaw:a.yaw,t:0,via,age:0}
        break
      }
    }
  }
  private sit(m:Member,dt:number,sitting:boolean){
    const s=m.seat
    if(!s)return false
    if(!sitting&&s.t===0){m.walk();return false}
    const p=m.p,c=m.route
    if(sitting&&s.t===0&&p.pos.distanceToSquared(s.front)>.245**2){
      if((s.age+=dt)>7){m.walk();return false}
      if(s.via.length&&p.pos.distanceToSquared(s.via[0])<.28**2)s.via.shift()
      c.goal.copy(s.via[0]??s.front)
      c.focus.copy(s.base)
      return true
    }
    s.t=clamp(s.t+dt*(sitting?1.42:-1.72),0,1)
    const blend=smooth(0,1,s.t)
    c.fixed=true;c.seated=true;c.blend=blend
    p.pos.lerpVectors(s.front,s.base,blend)
    p.pos.y-=blend*fitSeat*p.figure.mesh.scale.y
    p.vel.set(0,0,0)
    p.yaw=s.yaw
    if(!sitting&&!s.t)m.walk()
    return true
  }
  cross(from:DoorEnd,to:DoorEnd,door:DoorView){
    const w=this.h.g.walker
    this.footprints.clear()
    this.exit=to
    this.displaced=this.dancing=false
    const origin=this.near.fromArray(from.floor)
    const group=this.members.filter(m=>m.follower&&!m.aboard)
      .sort((a,b)=>a.p.pos.distanceToSquared(origin)-b.p.pos.distanceToSquared(origin))
    const lane=min(.51,door.width*.5-.34)
    let left=0,right=0
    for(const m of group){
      const {p,route:c}=m
      const speed=clamp(max(w.vel.length(),p.vel.length()),2.6,5.2)
      m.walk()
      m.wait=m.timeout=0
      m.previous.copy(p.pos);m.target.copy(p.pos);c.focus.copy(p.pos)
      // A player can turn around in the opening while the last student
      // is still approaching. That student is already on the right floor.
      if(abs(p.pos.y-to.floor[1])<1.1)continue
      if(abs(p.pos.y-from.floor[1])>1.1||p.pos.distanceToSquared(origin)>8**2){
        this.regroup(m)
        continue
      }
      const side=across(from,p.pos)
      const l=abs(side)<.18?left<=right:side<0
      const delay=(l?left++:right++)*.31
      m.crossing={from,to,door,lane:l?-lane:lane,delay,speed}
      p.relocate(p.pos)
      p.rainPlan.reset()
      c.portal=through(p.pos.clone(),from,to)
      c.fixed=true
    }
  }
  private passDoor(m:Member,dt:number){
    const a=m.crossing!,{p,route:c}=m,{from,to,lane,speed}=a
    if((a.delay-=dt)>0)return
    // The previous room's collision bodies have already been detached.
    // Keep the feet on its floor until the centre of the doorway, then
    // rotate the actual pose and velocity into the new frame exactly once.
    const inbound=!!c.portal,end=inbound?from:to
    // A player can slip through the centre before the two shoulder
    // lanes have opened. Wait outside the sliding leaves in that case.
    if(inbound&&a.door.fraction*a.door.width*.5<abs(lane)+.25&&depth(from,p.pos)<.45){
      p.vel.set(0,0,0);c.pinnedSpeed=0
      return
    }
    const wide=inbound&&abs(across(from,p.pos))>.66
    const at=offset(this.aim,this.near.fromArray(end.floor),end.yaw,inbound?lane:-lane,wide?.54:inbound?0:.54)
    const x=at.x-p.pos.x,z=at.z-p.pos.z,d=hypot(x,z)
    if(d>.0001){
      const k=min(speed,d/dt)/d
      p.vel.set(x*k,0,z*k)
      p.pos.addScaledVector(p.vel,dt)
      p.pos.y+=(at.y-p.pos.y)*k*dt
      p.yaw=turn(p.yaw,atan2(x,z),14,dt)
    }
    c.pinnedSpeed=speed
    if(d<=speed*dt&&!wide){
      p.pos.copy(at)
      if(inbound){
        through(p.pos,from,to)
        turnDoor(p.vel,from,to)
        p.yaw+=to.yaw-from.yaw+PI
        c.portal=undefined
      }else{
        const y=footing(this.h.g.city,p.pos.x,p.pos.z,p.pos.y,.31)
        if(y===undefined&&this.regroup(m))return
        if(y!==undefined)p.pos.y=y
        m.walk()
      }
    }
    if(c.portal)through(c.portal.copy(p.pos),from,to)
    c.goal.copy(p.pos);c.focus.copy(p.pos)
    m.previous.copy(p.pos);m.target.copy(p.pos)
  }
  private boardLift(cab:TowerCab){
    this.lifting=true
    this.footprints.clear()
    // Split the approach by side. The central aisle stays clear of the
    // player's stop. Only reserve places for companions on this landing.
    const list=this.members.filter(({follower,p,aboard})=>follower&&!aboard&&p.mobile&&
      abs(p.pos.y-cab.from.y)<.39&&abs(cab.across(p.pos))<4.5&&cab.depth(p.pos)>-2.21&&cab.depth(p.pos)<7.6)
    list.sort((a,b)=>cab.across(a.p.pos)-cab.across(b.p.pos))
    let wait=0
    for(let i=0;i<list.length;i++){
      const m=list[i],{p,route:c}=m,x=cab.across(p.pos),z=cab.depth(p.pos)
      const side=list.length===1?(x<0?-1:1):i===0?-1:i===list.length-1?1:0
      const stage=z<1.96?'inside':z>panelZ+.41||abs(x)>.78?'approach':'enter'
      m.walk()
      m.timeout=m.wait=0
      m.lift={stage,x:side?side*1.42:clamp((i-list.length*.5+.5)*.74,-1.47,1.47),
        z:side?-.52:1.32,lane:side*.62}
      if(stage!=='inside')wait=max(wait,.4+hypot(x-side*.62,z-1.54)/3.35)
      p.gesture=undefined;p.rainPlan.reset();p.vel.set(0,0,0)
      c.fixed=true
    }
    if(wait)cab.wait=max(cab.wait,min(2.6,wait))
  }
  private walkIntoLift(m:Member,dt:number,cab:TowerCab){
    const {p,route:c}=m,a=m.lift!
    const entry=a.stage!=='inside'
    const z=a.stage==='approach'?panelZ+.61:entry?1.55:a.z
    const to=offset(c.goal,cab.position,cab.yaw,entry?a.lane:a.x,z)
    c.focus.copy(cab.stand)
    c.pinnedSpeed=0
    if(a.stage==='enter'&&cab.open<.8)return
    const dx=to.x-p.pos.x,dz=to.z-p.pos.z,d=hypot(dx,dz)
    if(d>.012){
      const next=this.aim.copy(p.pos),u=min(1,dt*(entry?3.84:2.7)/d)
      if(entry){
        const {city}=this.h.g
        city.space.move(next,dx*u,dz*u,.242,1.52,.225)
        const y=footing(city,next.x,next.z,next.y)
        if(y===undefined)return
        next.y=y
      }else next.lerp(to,u)
      c.pinnedSpeed=hypot(next.x-p.pos.x,next.z-p.pos.z)/dt
      p.pos.copy(next)
      p.yaw=turn(p.yaw,atan2(dx,dz),12,dt)
    }else if(entry)a.stage=a.stage==='approach'?'enter':'inside'
    else p.yaw=turn(p.yaw,cab.yaw,7,dt)
  }
  private syncLift(cab:TowerCab){
    if(!this.lifting){
      if(cab.occupied)this.boardLift(cab)
      return
    }
    const done=!cab.occupied&&!cab.moving
    for(const m of this.members){
      if(!m.lift)continue
      const p=m.p
      // Never pull a latecomer up the shaft through a closed door.
      if(cab.moving&&m.lift.stage!=='inside'){
        if(cab.depth(p.pos)>2.13||abs(cab.across(p.pos))>1.98){m.walk();continue}
        m.lift.stage='inside'
      }
      if(m.lift.stage==='inside'){
        p.pos.y=m.route.goal.y=p.figure.mesh.position.y=cab.position.y
        m.route.focus.y=cab.position.y
      }
      if(done){
        m.walk()
        m.previous.copy(p.pos);m.target.copy(p.pos)
        m.route.focus.copy(this.h.g.walker.pos)
      }
    }
    if(done){
      this.lifting=false
      this.footprints.clear()
    }
  }
  private follow(m:Member,i:number,dt:number,sitting:boolean){
    const {g}=this.h,{walker:w}=g,c=m.route,p=m.p
    if(!p.mobile||m.aboard||g.transferring)return
    if(m.lift&&this.cab){this.walkIntoLift(m,dt,this.cab);return}
    if(this.lifting){c.goal.copy(p.pos);return}
    if(m.crossing){this.passDoor(m,dt);return}
    if(this.sit(m,dt,sitting))return
    if(g.active||w.swimming){
      if(!m.wait){c.goal.copy(p.pos);m.wait=1}
      c.focus.copy(w.pos)
      return
    }
    if(m.wait){m.wait=0;m.check=0}
    if(m.timeout>0){
      m.timeout=max(0,m.timeout-dt)
      if(p.pos.distanceToSquared(w.pos)<64)return
    }
    if((m.check-=dt)>0)return
    const d=p.pos.distanceTo(w.pos)
    m.check=.115+.014*(i%3)
    const layer=1+Math.floor(i/3)
    const moving=hypot(w.vel.x,w.vel.z)
    const shy=nature(p)===1,pace=nature(p)===4?1.15:1
    const side=(i%3===2?0:i%3?1:-1)*((shy?1.23:1.04)+.17*(layer-1))
    const back=(i%3===2?1.7:moving<2.15&&!shy?.27:.79)+(layer-1)*1.73
    offset(m.target,w.pos,w.yaw,side,sitting?1.35+back*.74:-back)
    const exit=this.exit
    if(exit&&depth(exit,m.target)<.43){
      // When the leader stops on the sill, keep the group clear of the
      // opening, including the rear follower whose usual spot is behind it.
      const x=across(exit,m.target)
      offset(m.target,this.near.fromArray(exit.floor),exit.yaw,x,abs(x)<.55?1.63:.72)
    }else if(!exit)this.doors.guide(w.pos,m.target)
    const cab=this.cab
    if(cab&&abs(cab.position.y-w.pos.y)<.36&&cab.position.distanceToSquared(w.pos)<6**2){
      const z=cab.depth(w.pos),x=cab.across(w.pos)
      if(z>panelZ+.18&&abs(x)<2.1&&cab.depth(m.target)<panelZ+.65){
        // The rear slot can still be in the car after the player stops
        // on the landing. Pass on the open side instead of blocking it.
        const side=cab.across(m.target)
        if(abs(side-x)<.55&&z<panelZ+1.45){
          offset(m.target,cab.position,cab.yaw,x+(x>0?-.68:.68),z+.94)
        }else offset(m.target,cab.position,cab.yaw,side,panelZ+.88)
      }
    }
    const y=footing(g.city,m.target.x,m.target.z,w.pos.y)
    if(y!==undefined)m.target.y=y
    else m.target.copy(w.pos)
    c.focus.copy(w.pos)
    c.turn=this.dancing?w.yaw:undefined
    this.footprints.aim(g.city,p.pos,m.target,c.goal)
    c.speed=clamp((moving*1.06+.81*max(0,d-1))*pace,1.75,6.6)
    const lost=d>12||abs(w.pos.y-p.pos.y)>3||m.target.distanceToSquared(p.pos)>2.1**2&&p.pos.distanceToSquared(m.previous)<.047**2
    m.lag=lost?m.lag+m.check:max(0,m.lag-m.check)
    m.previous.copy(p.pos)
    if(m.lag>(d>21?1.4:4.2)&&w.grounded){
      if(!this.regroup(m))m.check=.63
    }
    if(this.dancing&&moving<.4&&d<4)p.express('dance',.78)
  }
  tick(dt:number){
    if(!this.members.length)return
    const {g}=this.h,w=g.walker
    const sitting=w.motion.state==='sit'&&!g.active
    const changed=sitting!==this.lastRest
    this.lastRest=sitting
    if(this.exit&&this.near.fromArray(this.exit.floor).distanceToSquared(w.pos)>6**2)this.exit=undefined
    if(this.seatChange||g.active!==this.vehicle)this.arrange()
    if(this.vehicle&&this.riders.length&&!g.transferring){
      for(const rider of this.riders)rider.p.props?.ride?.(this.vehicle,dt)
    }
    if(this.cab?.occupied&&!this.lifting)this.boardLift(this.cab)
    if(sitting)this.rest-=dt
    let i=0
    for(let j=this.members.length-1;j>=0;j--){
      const m=this.members[j],p=m.p
      m.route.following=m.follower
      if(m.route.following){
        if(!i&&!this.lifting&&!g.active&&w.grounded&&!w.swimming&&!sitting)this.footprints.record(w.pos)
        if(this.displaced&&!g.active&&!m.aboard&&p.mobile){
          if(p.pos.distanceToSquared(w.pos)>6**2)this.regroup(m)
          else m.lag=0
        }
        if(sitting&&!m.seat&&!m.crossing&&(changed||this.rest<=0))this.selectSeat(m)
        this.follow(m,i++,dt,sitting)
      }else if(m.role==='wait'){
        m.wait-=dt
        if(!p.figure.mesh.visible&&p.pos.distanceToSquared(w.pos)>=32**2)continue
        m.route.focus.copy(w.pos)
        if(m.wait<=0&&p.pos.distanceToSquared(w.pos)<32**2){
          p.express('wave',1.42,w.pos)
          m.wait=4.4+p.serial%3
        }
      }else if(m.role==='drop'||m.role==='visit'||m.role==='queue'){
        if((m.timeout-=dt)<=0)this.remove(m)
        else if(m.role==='drop'&&p.pos.distanceToSquared(m.route.goal)<.47**2)m.timeout=min(m.timeout,1.66)
      }
    }
    if(!i)this.footprints.clear()
    if(sitting&&this.rest<=0)this.rest=1.65
    this.displaced=false
  }
  after(){
    if(!this.members.length)return
    if(this.cab&&(this.cab.occupied||this.lifting))this.syncLift(this.cab)
    if(this.seatChange||this.h.g.active!==this.vehicle)this.arrange()
    else if(this.riders.length&&!this.h.g.transferring)this.positionRiders()
  }
  sampleLift(){
    if(!this.lifting||!this.cab?.moving)return
    // The camera and carriage interpolate between fixed steps. Match the
    // visible deck without changing any pedestrian's simulation position.
    const y=this.cab.viewY
    for(const m of this.members)if(m.lift?.stage==='inside')m.p.figure.mesh.position.y=y
  }
  leave(){
    this.displaced=true
    this.lifting=false
    this.exit=undefined
    this.dancing=false
    this.footprints.clear()
    for(let i=this.members.length-1;i>=0;i--){
      const m=this.members[i]
      if(m.crossing||m.lift)m.walk()
      if(m.follower||m.role==='friend'){m.timeout=m.check=0;m.lag=5}
      else if(!m.p.guest)this.remove(m)
    }
  }
  reset(){
    this.leave()
    while(this.members.length)this.remove(this.members[this.members.length-1])
    this.vehicle=null
  }
}
