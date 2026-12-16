import type {Vector3} from 'three'
import type {DriveOrder} from './patrol-moves'
import type {GameCue} from './contracts'
import type {Parking} from './city'
import type {Car,Traffic} from './motors-chassis'
import type {Body} from './space'
import type {Circuit,Roads} from './motors-roads'
import {lanePoint} from './motors-roads'
import {phaseAt,stopLines,type StopLine} from './motors-signals'
import {nearCrossing} from './road-inlays'
import {abs,angle,atan2,clamp,cos,damp,hypot,max,min,sin,smooth} from './math'

const lane=-1.82
const waypoint=lanePoint(),probe=lanePoint()
const rootHalf=Math.SQRT1_2
const stoppingSpeed=(d:number,a:number)=>Math.sqrt(max(0,2*d*a))

// Cruise, acceleration, time gap, patience and time to try a different
// lane. Keep the same disposition for the driver's whole journey.
const habits=[
  [1,2.7,.34,1.8,3.66],     // commuter
  [.91,2.3,.61,3.25,4.55],  // cautious
  [1.09,3.4,.29,1.19,3.26], // impatient
  [.94,1.97,.48,2.43,4.33], // learner
  [1.03,3.06,.42,2.12,3.54], // experienced
  [1.14,3.55,.38,1.65,3.4], // enthusiast
  [1.01,2.84,.45,2.1,3.87], // local cab
  [.93,2.24,.54,2.85,4.69] // delivery
]

interface Driving {
  holding:boolean
  clearAt:number
  gate?:StopLine
  amber?:StopLine
  nextChoice:number
  acceleration:number
}
const driving=new WeakMap<Traffic,Driving>()
const fork=lanePoint()

// Check the planned exit, rather than the nearest vehicle on another road.
// A shoulder stop or a stream moving in the opposite direction stays clear.
function blocked(path:Circuit,m:number,dir:number,cars:Car[],car:Car,front:number){
  for(let step=front+6;step<=front+34;step+=2.25){
    const a=path.at(m+dir*step,dir,lane,probe)
    for(const o of cars){
      if(o===car||abs(o.speed)>1.05||abs(o.pos.y-car.pos.y)>1.6)continue
      const x=o.pos.x-a.x,z=o.pos.z-a.z
      if(abs(x)>5||abs(z)>5)continue
      const sideways=abs(sin(o.yaw-a.yaw))
      if(abs(x*cos(a.yaw)-z*sin(a.yaw))>car.body.hw+o.body.hw+.27+sideways*o.body.hd)continue
      if(abs(x*sin(a.yaw)+z*cos(a.yaw))<o.body.hd+1.1)return step-front
    }
  }
  return Infinity
}

function divert(roads:Roads,t:Traffic,car:Car,cars:Car[],front:number){
  const here=t.path.at(t.m,t.dir,0,fork)
  for(const alternate of roads.circuits){
    // The two coincident avenue legs use opposite circuit directions.
    // A driver can choose either turn while still going straight ahead.
    const dir=alternate===t.path?-t.dir:t.dir
    const entry=alternate.approach(here,dir)
    if(entry===undefined||Number.isFinite(blocked(alternate,entry,dir,cars,car,front)))continue
    const a=alternate.at(entry,dir,0,probe)
    const x=car.pos.x-a.x,z=car.pos.z-a.z,offset=x*cos(a.yaw)-z*sin(a.yaw)
    if(abs(offset-lane)>1.54)continue
    // Only rebase the guidance coordinates. The body, velocity and
    // steering are preserved and follow the new curve from the next tick.
    t.path=alternate;t.dir=dir;t.m=entry;t.lane=offset;t.obstacle=undefined;t.scan=0
    t.stop=undefined;t.detour=false;t.queue=t.wait=0
    return true
  }
  return false
}

function trafficLimit(roads:Roads,t:Traffic,car:Car,cars:Car[],clock:number,d:Driving){
  const {s,c,hd}=car.body
  if(abs(car.pos.z+64)<44)for(const gate of stopLines){
    const dx=gate.x-car.pos.x,dz=gate.z-car.pos.z
    if(abs(dx)>31||abs(dz)>31||gate.s*s+gate.c*c<.67)continue
    const front=dx*gate.s+dz*gate.c-hd
    if(front<-.26||front>27||abs(dx*gate.c-dz*gate.s)>6)continue
    if(d.gate!==gate){
      d.gate=gate;d.nextChoice=0;d.amber=undefined;d.clearAt=0
    }
    const phase=phaseAt(clock,gate.shift)
    if(phase===2||car.speed<.25)d.amber=undefined
    if(phase===1&&front<car.speed*.24+car.speed*car.speed/7.4)d.amber=gate
    if(!t.pass&&!t.stop&&front<22&&clock>=d.nextChoice){
      d.nextChoice=clock+.41
      const jam=blocked(t.path,t.m,t.dir,cars,car,front+hd)
      const diverted=Number.isFinite(jam)&&divert(roads,t,car,cars,front+hd)
      // Keep a box clear if the car would stop in the middle of it.
      d.clearAt=!diverted&&jam<21?clock+.42:0
    }
    if(clock<d.clearAt||phase!==2&&d.amber!==gate){
      d.holding=true
      return stoppingSpeed(front-.53,3.65)
    }
    return Infinity
  }
  d.gate=undefined;d.amber=undefined
  return Infinity
}

export function collisionStop(car:Car,closing:number,clock:number){
  const t=car.traffic
  if(!t||car.contactLock||car.wear.disabled)return
  const d=car.rig.root.userData
  const pause=clamp(.34*closing+habits[t.order%habits.length][3]*.44,1.65,5.2)
  t.pause=max(t.pause,pause)
  t.horn=max(t.horn,pause+2)
  t.stop=undefined;t.nextStop=clock+18
  t.pass=t.wait=car.backing=0
  d.flashUntil=max(d.flashUntil||0,clock+pause+.6)
}

// Both T junctions have tight filtering lanes. Leave the turning area free
// for a driver already in it, then admit the nearest approaching vehicle.
function junctionLimit(car:Car,cars:Car[]){
  if(abs(car.pos.z+64)>23)return Infinity
  const centre=car.pos.x<0?-90.5:132.6
  const dx=centre-car.pos.x,dz=-64-car.pos.z
  if(abs(dx)>23||dx*car.body.s+dz*car.body.c<=0)return Infinity
  const d=hypot(dx,dz)
  if(d<9.1||d>23)return Infinity
  for(const other of cars){
    if(car===other)continue
    const priority=other.police&&!other.wear.disabled&&!other.rig.root.userData.offDuty&&other.speed>3
    if(!other.traffic&&!priority)continue
    const u=centre-other.pos.x,v=-64-other.pos.z
    const range=priority?max(d+1,min(30,other.speed*1.8)):d+1
    if(abs(u)>range||abs(v)>range)continue
    const q=hypot(u,v)
    if(q>=9.1&&u*other.body.s+v*other.body.c<=0)continue
    if(priority){
      // Yield at the approach, never to a patrol following our own lane.
      if(q<range&&abs(other.body.s*car.body.s+other.body.c*car.body.c)<.75)
        return stoppingSpeed(d-10.75,5.6)
    }else if(q<d-.15||abs(q-d)<=.15&&other.traffic!.order<car.traffic!.order)
      return stoppingSpeed(d-10.75,5.6)
  }
  return Infinity
}

// There is a single narrow timber crossing on the west loop. Hold on the
// approach, never in the middle of the bridge, while oncoming cars clear it.
function bridgeLimit(car:Car,cars:Car[]){
  const {x,z}=car.pos,sign=car.body.s+car.body.c>0?1:-1
  if(abs(x-z+126)>8)return Infinity
  const u=(x+z+240)*rootHalf,d=sign>0?-u:u-39.6
  if(d<.25||d>17)return Infinity
  for(const o of cars){
    if(o===car||abs(o.pos.x-o.pos.z+126)>8||sign*(o.body.s+o.body.c)>-.7)continue
    const q=(o.pos.x+o.pos.z+240)*rootHalf
    if(q>-.3&&q<39.9||sign<0&&q<0&&q> -9&&o.speed>2)return stoppingSpeed(d-3.4,5)
  }
  return Infinity
}

function yieldTo(car:Car,p:Vector3,who:'player'|'pedestrian'|'door'){
  const a=p.x-car.pos.x,b=p.z-car.pos.z,{s,c,hd}=car.body
  if(abs(p.y-car.pos.y)>1.5)return Infinity
  const f=a*s+b*c,l=abs(a*c-b*s)
  if(f<0||f>16)return Infinity
  if(who==='door'){
    // Reserve the step beside the door for the whole transfer. Tracking
    // the seat alone lets a passing car accelerate into the landing just
    // before the passenger steps onto the road.
    if(l>car.body.hw+.84)return Infinity
    const gap=f-hd
    return min(stoppingSpeed(gap-1.22,5.1),max(0,gap-.45)/.92)
  }
  const player=who==='player'
  if(!player&&l<4.35&&(nearCrossing(0,p.x,p.z,4.1)||nearCrossing(1,p.x,p.z,4.1)||nearCrossing(2,p.x,p.z,4.1))){
    // Read the same stripes the player sees. Ease off early for a person
    // on the opposite half, then yield before they enter our wheel track.
    if(l<car.body.hw+1.05)return stoppingSpeed(f-hd-2.08,4.6)
    return max(2.8,stoppingSpeed(f-hd-3.4,3.3))
  }
  if(l>(player?3.05:1.36))return Infinity
  if(player&&l>1.45)return max(2.15,stoppingSpeed(f-hd-2.8,3.6))
  return stoppingSpeed(f-hd-(player?.65:1.3),6.7)
}

// Use the local stretch of the circuit. Projecting globally onto a road
// shared by both directions could put a returning car on the outbound leg.
const projection={station:0,offset:0,yaw:0}
function project(t:Traffic,x:number,z:number,m:number){
  const {path,dir}=t
  for(let i=0;;i++){
    const p=path.at(m,dir,0,probe),dx=x-p.x,dz=z-p.z
    const s=sin(p.yaw),c=cos(p.yaw),offset=dx*c-dz*s
    if(i<2){
      const step=(dx*s+dz*c)/max(.48,1-p.curve*offset)
      if(abs(step)>=.001){m+=dir*clamp(step,-4,4);continue}
    }
    // The final tangent and lateral distance are already available when
    // the iteration converges. Both route tracking and avoidance need them.
    projection.station=m;projection.offset=offset;projection.yaw=p.yaw
    return projection
  }
}

type Neighbour={o:Car;f:number;u:number;radius:number;length:number;dot:number;parked:boolean}
const nearby:Neighbour[]=[]
const observations=new WeakMap<Car,Neighbour>()
function observe(car:Car,cars:Car[],t:Traffic){
  const {dir,m}=t
  let count=0
  const s=sin(waypoint.yaw),c=cos(waypoint.yaw)
  for(const o of cars){
    if(o===car||abs(o.pos.y-car.pos.y)>1.6)continue
    const dx=o.pos.x-car.pos.x,dz=o.pos.z-car.pos.z
    if(abs(dx)>43||abs(dz)>43)continue
    const ahead=dx*s+dz*c
    if(ahead< -(o.police?32:11))continue
    const dist=hypot(dx,dz)
    if(dist>43)continue
    const {station,offset:u,yaw}=project(t,o.pos.x,o.pos.z,m+dir*(ahead<0?-dist:dist))
    if(abs(u)>8)continue
    const dot=cos(o.yaw-yaw),across=abs(sin(o.yaw-yaw))
    let q=observations.get(o)
    if(!q){
      q={o,f:0,u:0,radius:0,length:0,dot:0,parked:false}
      observations.set(o,q)
    }
    q.f=dir*(station-m);q.u=u;q.dot=dot
    q.radius=abs(dot)*o.body.hw+across*o.body.hd
    q.length=abs(dot)*o.body.hd+across*o.body.hw
    const queued=(t.detour||t.pass>0&&t.queue)&&(o.traffic||o.police)&&abs(o.speed)<.48&&dot>-.46
    q.parked=!!queued||(!o.traffic&&!o.police||!!o.traffic?.stop?.depart||o.wear.disabled||o.tumbling)&&abs(o.speed)<.85
    nearby[count++]=q
  }
  if(nearby.length>count)nearby.length=count
}

// Use freed parking spaces and four straight kerbside pickup areas. Only
// interested drivers look for a space, and only while cruising. Nothing
// is reserved on the map, so a player can always use the same bay.
const pickup=[[44,-68.9],[38,-59.1],[-126,-105],[138,-2]]
function findStop(car:Car,t:Traffic,bays:Parking[],clock:number,people:Vector3[]){
  t.nextStop=clock+.62
  const s=sin(waypoint.yaw),c=cos(waypoint.yaw)
  candidate:for(let i=0;i<bays.length+pickup.length;i++){
    const b=bays[i],p=pickup[i-bays.length]
    if(b&&b.kind!=='mini'&&b.kind!=='sedan')continue
    const x=b?b.pos.x:p[0],z=b?b.pos.z:p[1]
    const dx=x-car.pos.x,dz=z-car.pos.z,forward=dx*s+dz*c
    if(forward<17||forward>24||abs(dx*c-dz*s)>6)continue
    const q=project(t,x,z,t.m+t.dir*forward)
    if(q.offset> -4.72||q.offset< -6.3||abs(angle(q.yaw-waypoint.yaw))>.12||
      b&&abs(cos(b.yaw-q.yaw))<.96)continue
    // No errands in an empty district. Keep the actual kerb clear, too.
    let active=false
    for(const p of people){
      if(abs(p.y-car.pos.y)>1.6)continue
      const d=(p.x-x)**2+(p.z-z)**2
      if(d<3.1**2)continue candidate
      if(d<17**2)active=true
    }
    if(!active)continue
    // Both arcs must fit, including their noses. Check again when
    // someone pulls into the bay after the turn signal came on.
    for(let j=-12;j<=10;j+=2){
      const u=j<0?smooth(4,14,-j):smooth(2,12,j)
      const a=t.path.at(q.station+t.dir*j,t.dir,q.offset+(lane-q.offset)*u,probe)
      if(!car.clear(a.x,car.pos.y,a.z,a.yaw,.27))continue candidate
    }
    t.stop={m:q.station,lane:q.offset,depart:0}
    t.nextStop=clock+58+7*t.order
    return
  }
}

// Stationary scenery is absent from the car list. Probe the actual swept
// footprint periodically, so a bollard can be seen before the bumper hits.
function obstruction(car:Car,t:Traffic,dt:number){
  t.scan=(t.scan??0)-dt
  if(t.scan<=0){
    t.scan=.21
    t.obstacle=undefined
    scan:for(let d=3;d<=20;d+=2.1){
      for(const n of nearby){
        if(abs(n.f-d)<n.length+car.body.hd+.6&&abs(n.u-lane)<n.radius+car.body.hw+.45)continue scan
      }
      const m=t.m+t.dir*d,p=t.path.at(m,t.dir,lane,probe)
      if(!car.clear(p.x,car.pos.y,p.z,p.yaw,.06)){
        t.obstacle=m
        break
      }
    }
  }
  return t.obstacle===undefined?Infinity:(t.obstacle-t.m)*t.dir
}

// A lane is usable only if the car fits alongside the whole obstruction.
// Prefer the nearer edge of our own lane. Do not weave between two vehicles
// whose side-by-side clearances overlap.
const passOffsets=[-2.77,-.81,-.12,.56,1.2,1.88,2.59]
function passLane(car:Car,t:Traffic,at:number){
  const {hw}=car.body
  candidate:for(const offset of passOffsets){
    for(const n of nearby){
      if(n.parked&&abs(n.f-at)<n.length+6&&abs(n.u-offset)<n.radius+hw+.4)continue candidate
    }
    for(let d=-3;d<=4;d+=1.75){
      const p=t.path.at(t.m+t.dir*(at+d),t.dir,offset,probe)
      if(!car.clear(p.x,car.pos.y,p.z,p.yaw,.105))continue candidate
    }
    return offset
  }
}

// The circuit is a steering reference only. Follow a point ahead of the
// bonnet, then integrate the signed arc travelled by the actual wheels.
// At rest both the centre and heading remain exactly fixed.
function roll(car:Car,t:Traffic,dt:number,speed:number,offset:number){
  const {spec,pos,body}=car
  const v=abs(speed),reverse=speed<0
  // The inside lane of a hairpin is tighter than the centre line. Start
  // turning earlier for long-wheelbase cars instead of crossing the centre
  // line at the exit while the steering is still on full lock.
  const curve=t.path.curveAt(t.m+t.dir*5.8,t.dir)
  const early=(spec.base>2.3?2.17:.91)*smooth(.19,.39,curve*t.lane)
  const reach=clamp(3.16+.32*v+min(1.37,abs(offset-t.lane)*.64)-6*abs(waypoint.curve)+early,2.67,6.85)
  const advance=(reverse?-reach:reach)/max(.67,1-waypoint.curve*t.lane)
  const p=t.path.at(t.m+t.dir*advance,t.dir,offset,probe)
  const dx=p.x-pos.x,dz=p.z-pos.z
  const curvature=2*(dx*body.c-dz*body.s)/max(2,dx*dx+dz*dz)
  const radius=spec.base*(1+(v/spec.turn)**2)
  const wheel=clamp(Math.atan(curvature*radius)/spec.lock,-1,1)
  car.steer+=clamp(damp(car.steer,wheel,9.4,dt)-car.steer,-3.6*dt,3.6*dt)
  const ds=speed*dt,turn=ds*Math.tan(car.steer*spec.lock)/radius
  const heading=car.yaw+turn*.5
  const sx=ds*sin(heading),sz=ds*cos(heading),x=pos.x+sx,z=pos.z+sz
  const yaw=angle(car.yaw+turn)
  if(!ds||!car.clear(x,pos.y,z,yaw,.012)){
    if(ds&&car.trafficImpact(x,z,yaw,dt,speed)){
      const line=project(t,pos.x,pos.z,t.m)
      t.m=line.station;t.lane=line.offset
      return
    }
    car.brake=true
    car.speed=0
    car.vel.set(0,0,0)
    return
  }
  const start=t.m+t.dir*ds*cos(heading-waypoint.yaw)/max(.48,1-waypoint.curve*t.lane)
  const line=project(t,x,z,start)
  t.m=line.station
  t.lane=line.offset
  car.vel.set(sx/dt,0,sz/dt)
  pos.x=x;pos.z=z
  car.yaw=yaw;car.speed=speed
  car.suspension(dt)
  car.sync()
}

export function flow(car:Car,cars:Car[],foot:Vector3|null,people:Vector3[],dt:number,cue:GameCue,door?:Vector3,racing=false,clock=0,bays?:Parking[],roads?:Roads){
  if(car.wear.wrecked){car.halt();return}
  const t=car.traffic!,{hd,hw}=car.body
  let dvr=driving.get(t)
  if(!dvr){
    dvr={holding:false,clearAt:0,nextChoice:0,acceleration:0}
    driving.set(t,dvr)
  }
  dvr.holding=false
  const obey=roads&&!racing&&!t.hurry&&!t.stop?.depart&&!car.skidding&&car.grounded
  const light=obey?trafficLimit(roads,t,car,cars,clock,dvr):Infinity
  const {path,dir,m}=t
  if(car.skidding||!car.grounded){
    t.stop=undefined
    car.drive(dt,0,0,false,true)
    const line=project(t,car.pos.x,car.pos.z,m)
    t.m=line.station;t.lane=line.offset
    t.pause=max(0,t.pause-dt)
    car.rig.root.userData.trafficBlink=0
    return
  }
  const here=path.at(m,dir,0,waypoint)
  let bend=max(.01,abs(here.curve)/max(.47,1-here.curve*t.lane)),turn=here.curve
  for(let i=1;i<4;i++){
    const k=path.curveAt(m+dir*i*2.8,dir)
    if(i<=2&&abs(k)>abs(turn))turn=k
    bend=max(bend,abs(k)/max(.47,1-k*t.lane))
  }
  const traction=min(1,car.grip),wet=clamp(1-(car.weatherGrip??1),0,.48)
  const [pace,accel,seconds,patience,reroute]=habits[t.order%habits.length]
  const engine=car.wear.engine||0
  t.hurry=max(0,(t.hurry??0)-dt)
  // Once queued, stay committed while reversing for steering room. Only
  // the waiting driver treats stationary traffic as an obstruction.
  t.retry=max(0,(t.retry??0)-dt)
  if(!dvr.holding&&!t.pause&&!t.pass&&t.wait>reroute&&!racing&&!car.wear.disabled){
    t.detour=true;t.queue=4.6
  }else if(t.detour&&!t.pass&&car.backing<=0){
    t.queue=max(0,(t.queue??0)-dt)
    if(!t.queue||car.speed>2.5)t.detour=false
  }
  const speedFactor=racing?1.55:t.hurry?1.38:pace*(1-.38*wet)
  const bridge=bridgeLimit(car,cars)
  let target=min(t.cruise*speedFactor*(1-.52*engine)*Math.sqrt(traction),Math.sqrt(5.7*traction/bend),bridge,light,junctionLimit(car,cars))
  let crossing=door?yieldTo(car,door,'door'):Infinity
  if(foot)crossing=min(crossing,yieldTo(car,foot,'player'))
  for(const p of people)crossing=min(crossing,yieldTo(car,p,'pedestrian'))
  if(bridge<Infinity||crossing<.6)dvr.holding=true
  observe(car,cars,t)
  // A real queue at a light, crossing or bridge isn't a parked vehicle.
  for(const n of nearby)if(n.f>0&&n.f<19&&n.dot>.7&&abs(n.u-t.lane)<1.55&&
    n.o.traffic&&driving.get(n.o.traffic)?.holding){
    dvr.holding=true;n.parked=false
  }
  if(dvr.holding){
    t.detour=false;t.queue=0
    if(car.backing>0)car.backing=0
  }
  t.yieldTime=max(0,t.yieldTime-dt)
  t.pause=max(0,t.pause-dt)
  t.horn=max(0,t.horn-dt)
  // 普通交通车走车道解算，也要响应轮胎状态。靠边时仍按原曲率转向，
  // 超车中的车辆先完成并线，修复以后再平滑回到原车道。
  const flat=car.wear.flat
  if(flat||engine>.67){
    t.yieldTime=max(t.yieldTime,.68)
    target=min(target,flat&(flat-1)?1.65:engine>.67?2.56:3.25)
    car.rig.root.userData.flashUntil=clock+.25
  }
  let at=obstruction(car,t,dt),gap=at-1.8
  for(const n of nearby){
    if(n.parked&&abs(n.u-lane)<n.radius+hw+.27&&n.f>0&&n.f<at){
      at=n.f
      gap=at-hd-n.length
    }
    if(n.dot<-.55&&n.o.traffic&&(n.o.traffic.pass>0||n.o.traffic.lane>-.95))t.yieldTime=.73
    // 巡逻车从后方驶近时逐渐向本侧让行。已有超车路线优先完成。
    if(n.o.police&&!n.o.wear.disabled&&!n.o.rig.root.userData.offDuty&&n.dot>.74&&
      n.f<1&&-n.f<min(32,11+1.45*(n.o.speed-car.speed))&&n.o.speed>car.speed+1.1&&abs(n.u-t.lane)<2.6)
      t.yieldTime=max(t.yieldTime,1.38)
  }
  // Keep the chosen line until the rear axle is beyond the obstacle.
  // A car waiting for a gap leaves enough approach road to steer out later.
  if(t.pass&&t.detour&&t.wait>4.7&&car.backing<=0&&t.retry===0){
    t.pass=0;t.retry=.55
  }
  t.pass=max(0,t.pass-max(0,car.speed)*dt)
  t.signalLead=max(0,(t.signalLead??0)-dt)
  if(at<=20&&!dvr.holding&&!t.pass&&!t.pause&&!car.wear.burning&&!t.stop?.depart){
    const line=passLane(car,t,at)
    const busy=line===undefined||nearby.some(n=>!n.parked&&n.f> -5&&
      abs(n.u-line)<n.radius+hw+.32&&(n.dot<-.43||n.f<at+7))
    const room=busy?10:t.detour?4.75+.44*abs(line-t.lane):min(10.8,5.3+abs(line-t.lane)*1.5)
    if(!busy&&gap>=room){
      t.passLane=line
      t.pass=at+hd+4
      t.signalLead=t.detour?.23:gap>room+3?.28:0
      if(t.detour){t.retry=2;car.backing=0}
    }else{
      target=min(target,stoppingSpeed(gap-room,5.1))
      // A newly parked car may be too close for the front corner to swing.
      // Back up only if there is a clear path behind, and never for a queue.
      if(!busy&&t.wait>.64&&car.backing<=0&&(!foot||foot.distanceToSquared(car.pos)>36)&&
        !people.some(p=>p.distanceToSquared(car.pos)<36)&&
        !nearby.some(n=>n.f<=0&&(!t.detour||-n.f<hd+n.length+max(.65,room-gap+.81))&&abs(n.u-t.lane)<n.radius+hw+.54)){
        car.backing=clamp((room+.4-gap)/1.82,.55,4.9)
      }
    }
  }
  if(t.pass>0){
    // A bus-length barrier or a row of parked cars can extend beyond the
    // first clear sample. Keep checking the home lane before merging back.
    if(at<=11)t.pass=max(t.pass,at+hd+3.2)
    target=min(target,5.55)
    if(at<10&&abs(t.passLane-t.lane)>.66)target=min(target,max(1.8,gap*1.05))
  }
  if(t.yieldTime>0)target=min(target,5.6)
  let line=t.pass>0?t.passLane:t.yieldTime>0?-2.77:lane
  if((!bays||t.pass||t.hurry||t.pause||car.backing>0||car.wear.disabled||t.wait>1.3)&&!t.stop?.depart)t.stop=undefined
  else if(bays&&!t.stop&&t.nextStop!==undefined&&clock>=t.nextStop&&car.speed>3&&bend<.016&&
    !t.yieldTime&&at>25&&people.length&&abs(t.lane-lane)<.22)findStop(car,t,bays,clock,people)
  let signal=0,parked=false
  const stop=t.stop
  if(stop){
    const gap=(stop.m-t.m)*dir
    if(!stop.depart&&gap<.16&&car.speed<.14)stop.depart=clock+4.3+t.order%4
    if(stop.depart){
      // Signal and wait for a gap before swinging out into passing traffic.
      if(clock>=stop.depart&&(abs(t.lane-lane)<.35||!nearby.some(n=>n.f> -max(7,n.o.speed*1.65)&&n.f<8&&abs(n.u-lane)<n.radius+hw+.35))){
        t.stop=undefined
      }else{
        parked=true
        line=t.lane
        target=0
        if(clock<stop.depart-.75)car.rig.root.userData.flashUntil=clock+.14
        else signal=1
      }
    }else if(nearby.some(n=>abs(n.f-gap)<5&&abs(n.u-stop.lane)<n.radius+hw+.3))t.stop=undefined
    else{
      signal=-1
      line=lane+(stop.lane-lane)*(1-smooth(9,17,gap))
      target=min(target,max(3.3,.36*gap),stoppingSpeed(gap-.08,2.8))
    }
  }
  for(const n of nearby){
    const {o,f,dot,radius,length,u}=n
    if(f<=0||f>21)continue
    if(o.traffic&&!o.wear.disabled&&abs(dot)<.74){
      const dx=o.pos.x-car.pos.x,dz=o.pos.z-car.pos.z
      const cross=sin(here.yaw-o.yaw)
      if(abs(cross)>.65){
        const us=(dx*o.body.c-dz*o.body.s)/cross
        const them=(dx*cos(here.yaw)-dz*sin(here.yaw))/cross
        if(us>0&&us<17&&them>0&&them<17){
          if(us>them+.3||abs(us-them)<=.3&&t.order>o.traffic.order)
            target=min(target,stoppingSpeed(us-hd-o.body.hw-.82,5.6))
          continue
        }
      }
    }
    if(abs(u-line)>hw+radius+.18)continue
    const lead=max(0,o.speed*dot)
    const spacing=dvr.holding?1.55:o.traffic&&dot>.7&&lead<1.15&&!t.pass?5.96:.63
    const stopAt=max(0,f-hd-length-spacing-lead*(seconds+.7*wet+(o.brake?.26:0)))
    target=min(target,Math.sqrt(lead*lead+2*5.7*traction*stopAt))
  }
  target=min(target,crossing)
  if(t.pause>0||car.wear.burning){target=0;car.backing=0}
  if(car.wear.burning)t.pass=t.yieldTime=0
  if(abs(car.steer)>.81)target=min(target,4.33+5*(1-abs(car.steer)))
  if(car.backing>0){
    if(nearby.some(n=>n.f<=0&&n.f> -(t.detour?hd+n.length+.73:7)&&abs(n.u-t.lane)<n.radius+hw+.6)||
      foot&&foot.distanceToSquared(car.pos)<32||door&&door.distanceToSquared(car.pos)<36||
      people.some(p=>p.distanceToSquared(car.pos)<30))car.backing=0
    else{
      car.backing-=dt
      target=-1.82
    }
  }
  const brake=car.speed>crossing+.85?14.3:car.wear.burning?13:racing?11.4:8.7
  const requested=(racing?4.8:t.hurry?5.53:accel)*traction*(1-.58*engine)
  // Take up drive progressively from rest, preserving the full braking
  // response for sudden stops, reverse clearance and crossing pedestrians.
  dvr.acceleration=target<=car.speed||t.pause>0?0:min(requested,dvr.acceleration+dt*(5+accel*1.6))
  const speed=car.speed+clamp(target-car.speed,-brake*dt*(.58+.42*traction),dt*(car.speed<0||car.speed>1?requested:dvr.acceleration))
  car.brake=target>=0&&target<car.speed-.4||abs(speed)<.16
  const intent=(t.pass>0&&t.pass<1.7?lane:line)-t.lane
  const manoeuvre=t.pass>0||t.yieldTime>0||abs(t.lane-lane)>.3
  const d=car.rig.root.userData
  d.trafficBlink=signal||(manoeuvre&&abs(intent)>.24?Math.sign(intent):abs(turn)>.047?Math.sign(turn):undefined)
  roll(car,t,dt,speed,speed<0||car.wear.burning?t.lane:t.signalLead>0?lane:line)
  if(car.speed<=0&&!parked||t.pause>0||car.wear.disabled)d.trafficBlink=0
  t.wait=!dvr.holding&&(!parked||stop&&clock>stop.depart+5)&&abs(car.speed)<.25?t.wait+dt:0
  if(!car.wear.disabled&&t.wait>patience&&t.horn<=0&&(!foot||car.pos.distanceToSquared(foot)>9)){
    cue('horn',car.pos,t.wait>8?.68:.5)
    t.horn=4.7+patience*1.37
  }
}

const focus={x:0,z:0}
type Pass={car:Car;s:number;c:number;offset:number;hold:number;rolling:boolean}
type PursuitDrive={x:number;z:number;blocked:number;retry:number;pass?:Pass;reverse:number;lock:number;
  drop:number;delivered:boolean}
const patrolDrive=new WeakMap<Car,PursuitDrive>()
// Pick a continuous strip beside the queue. Check the full chassis before
// committing, including the space beyond the first stopped car.
function passLine(car:Car,block:Car,roads:Roads,yaw:number,cars:Car[],rolling:boolean){
  const s=sin(yaw),c=cos(yaw)
  if(s*car.body.s+c*car.body.c<.67)return
  const home=roads.nearest(block.pos)
  const side=(block.pos.x-home.x)*c-(block.pos.z-home.z)*s
  const width=abs(cos(block.yaw-yaw))*block.body.hw+abs(sin(block.yaw-yaw))*block.body.hd
  for(const sign of side>0?[-1,1]:[1,-1]){
    const offset=sign*(width+car.body.hw+.88)
    if(abs(side+offset)>3.16)continue
    const x=block.pos.x+offset*c,z=block.pos.z-offset*s
    if(!car.clear(x,car.pos.y,z,yaw,.19)||!car.clear(x+3*s,car.pos.y,z+3*c,yaw,.14))continue
    if(rolling&&(!car.clear(x+9*s,car.pos.y,z+9*c,yaw,.2)||
      !car.clear(x+15*s,car.pos.y,z+15*c,yaw,.2)))continue
    const reach=(x-car.pos.x)*s+(z-car.pos.z)*c
    if(cars.some(o=>{
      if(o===car||o===block||abs(o.pos.y-car.pos.y)>1.6)return false
      const a=o.pos.x-x,b=o.pos.z-z
      if(abs(a*c-b*s)>o.body.hw+car.body.hw+.36)return false
      const f=a*s+b*c,closing=-o.speed*(o.body.s*s+o.body.c*c)
      return f> -reach-3&&f<(rolling?18:6)+max(0,closing)*(rolling?2.1:1.6)
    }))continue
    return {car:block,s,c,offset,hold:0,rolling}
  }
}
// Desired lane, preview time, speed scale and following gap. The chassis
// still decides the achievable turning radius, acceleration and mass.
const profiles=[
  [-1.6,.44,1,4.78],
  [-1.85,.34,.96,5.4],
  [-1.43,.51,1.24,5.85],
  [-2.03,.49,.91,6.24],
  [-1.7,.58,.8,7.05],
  [-2.4,.31,1.07,5.52]
]
export function clearChase(car:Car){
  patrolDrive.delete(car)
  car.stuck=car.backing=0
}
export type PursuitTarget={
  pos:Vector3;vel:Vector3;yaw:number;speed:number;body?:Body
  foot?:boolean;roadOnly?:boolean;search?:boolean;press?:boolean;units?:number;gate?:Body;relief?:boolean;returning?:boolean
}
export function chase(car:Car,player:PursuitTarget,roads:Roads,cars:Car[],level:number,dt:number,foot?:Vector3,door?:Vector3,order?:DriveOrder){
  if(car.wear.disabled)return Infinity
  if(car.tumbling){car.drive(dt,0,0);return Infinity}
  const x=car.pos.x,z=car.pos.z,dx=player.pos.x-x,dz=player.pos.z-z
  const distance=hypot(dx,dz),slot=car.police
  const v=abs(car.speed),lead=clamp(distance/28,0,1)
  const elite=slot===5
  const intercept=(slot===3||elite)&&cos(car.yaw-player.yaw)<-.3
  focus.x=player.pos.x+player.vel.x*lead*(intercept?.77:.22)
  focus.z=player.pos.z+player.vel.z*lead*(intercept?.77:.22)
  const [laneBias,preview,multiplier,clearance]=profiles[slot-1]??profiles[0]
  const grip=clamp(car.grip,.46,1)
  const p=player.returning?waypoint:roads.aim(car.pos,5.3+v*preview,laneBias,waypoint)
  if(player.returning){
    p.x=focus.x;p.z=focus.z;p.yaw=player.yaw;p.curve=abs(angle(player.yaw-car.yaw))
  }
  // Use the free lane alongside the actual checkpoint. Its local +X is
  // the verified opening, regardless of which way the patrol is driving.
  const gate=player.gate
  if(gate){
    const rx=gate.x-x,rz=gate.z-z
    const heading=car.body.s*gate.s+car.body.c*gate.c
    const along=(rx*gate.s+rz*gate.c)*Math.sign(heading)
    if(abs(heading)>.64&&along> -5&&along<max(27,1.65*v)&&abs(rx*gate.c-rz*gate.s)<7){
      const offset=(gate.x-p.x)*gate.c-(gate.z-p.z)*gate.s+3.38
      p.x+=gate.c*offset;p.z-=gate.s*offset
    }
  }
  const bend=smooth(.20,1.1,p.curve)
  const blend=smooth(10,22-9*bend,distance)
  const direct=blend<1
  let qx=focus.x+(p.x-focus.x)*blend,qz=focus.z+(p.z-focus.z)*blend
  const urgency=player.search||player.returning?0:max(0,(level-2)/3)
  const stretch=urgency*smooth(4,15,abs(player.speed))*(1-bend)
  let target=min((15.9+1.6*level+stretch*4.85)*multiplier,car.spec.top,
    5+abs(player.speed)+distance*(.32+.11*stretch))
  // Close the gap under normal tyre and engine limits. The curve and
  // stopping-distance terms below still apply, even at five stars.
  if(player.body&&!player.search&&!player.returning&&distance>22&&level>=2){
    const follow=clamp((level-1)*.25,0,1)*smooth(22,48,distance)
    const cruise=max(0,player.speed)+2.8+follow*8.6
    target+=smooth(22,35,distance)*max(0,min(car.spec.top,cruise,18.3+level*4.2)-target)
  }
  if(player.foot)target=min(target,10.5+urgency*2.6)
  if(player.search){
    // Get to the last known stretch before slowing to search it.
    const sweep=player.foot?0:smooth(8,38,distance)*(3.2+2.15*level)
    target=min(6+slot*.33+sweep,5+distance*.43,car.spec.top)
  }
  target*=(1-.61*bend*blend)*Math.sqrt(grip)
  const gap=player.returning?Infinity:distance-max(car.body.hd+(player.body?.hd??1.1)+.48,player.foot?5.9:clearance)
  if(player.returning)target=8.6
  // 迎面支援先在自己一侧完成交会，再回头跟进，避免直接横穿到对面车道。
  const crossing=!order&&!!player.body&&distance<clamp((v+player.speed)*1.22,26,62)&&player.speed>2.3&&cos(car.yaw-player.yaw)<-.66&&
    dx*player.body.s+dz*player.body.c<2.8
  if(crossing){
    const s=-player.body!.s,c=-player.body!.c
    const side=dx*c-dz*s
    const width=car.body.hw+player.body!.hw+1.13
    const middle=roads.nearest(car.pos)
    const inward=(middle.x-x)*c-(middle.z-z)*s
    const sign=abs(side)>.85?Math.sign(side):inward>0?-1:1
    const step=clamp(side-sign*width,-3.5,3.5)
    qx=x+s*6.7+c*step;qz=z+c*6.7-s*step
    target=min(target,6.9)
    car.backing=0
  }
  if(direct){
    const playerSpeed=intercept?0:max(0,player.speed*cos(player.yaw-car.yaw))
    target=min(target,playerSpeed+stoppingSpeed(gap,6*grip))
    if(player.body&&!crossing&&playerSpeed>0&&dx*car.body.s+dz*car.body.c>0){
      // Retain braking distance relative to the moving car, including
      // abrupt stops after a boost. Never close the final gap by sliding.
      const room=max(0,gap-v*.14)
      target=min(target,Math.sqrt(playerSpeed**2+1.5*car.spec.brake*grip*room))
    }
  }
  // Patrol cars use the normal chassis. Commit to one road-relative line
  // beside the closest obstacle until the back bumper is beyond it.
  let drive=patrolDrive.get(car)
  if(!drive){drive={x,z,blocked:0,retry:0,reverse:0,lock:0,drop:0,delivered:false};patrolDrive.set(car,drive)}
  if(order&&!drive.pass&&drive.reverse<=0){
    qx=order.x;qz=order.z
    target=order.speed
  }
  const needsRoom=!order&&gap>2&&!crossing&&!car.rig.root.userData.doorOpen
  if(!needsRoom||hypot(drive.x-x,drive.z-z)>.64){
    drive.x=x;drive.z=z;drive.blocked=0
  }else drive.blocked+=dt
  drive.retry-=dt
  let pass=drive.pass,block:Car|undefined,nearest=max(21,v*.45+v*v/(16*grip)),waiting=crossing
  let reverseClear=true
  if(pass){
    let o=pass.car,a=o.pos.x-x,b=o.pos.z-z
    pass.hold+=dt
    // Stay out until the whole stationary queue has been passed. Moving
    // back into the gap between two parked cars wedges the rear axle.
    if(a*pass.s+b*pass.c<1.6)for(const other of cars){
      if(other===car||other===o||other.body===player.body||abs(other.speed)>.72||abs(other.pos.y-car.pos.y)>1.5)continue
      const u=other.pos.x-o.pos.x,w=other.pos.z-o.pos.z,f=u*pass.s+w*pass.c,side=u*pass.c-w*pass.s
      if(f<1||f>12||abs(side)>.82||abs(pass.offset-side)<car.body.hw+other.body.hw+.47)continue
      pass.offset-=side;pass.car=o=other;a=o.pos.x-x;b=o.pos.z-z;pass.hold=0
      break
    }
    if(pass.rolling&&o.traffic)o.traffic.yieldTime=max(.85,o.traffic.yieldTime)
    if(!o.body.active||abs(o.speed)>(pass.rolling?8.5:1.8)||a*pass.s+b*pass.c< -o.body.hd-car.body.hd-1.1||
      hypot(a,b)>(pass.rolling?32:24)||pass.s*car.body.s+pass.c*car.body.c<.46||pass.hold>7||!needsRoom){
      drive.pass=pass=undefined
    }
  }
  for(const o of cars){
    if(o===car||o.body===player.body||o===pass?.car||abs(o.pos.y-car.pos.y)>1.5)continue
    const a=o.pos.x-x,b=o.pos.z-z,f=a*car.body.s+b*car.body.c
    if(f>nearest||f< -car.body.hd-o.body.hd-3)continue
    const across=a*car.body.c-b*car.body.s
    const dot=car.body.c*o.body.c+car.body.s*o.body.s
    const width=abs(dot)*o.body.hw+abs(car.body.c*o.body.s-car.body.s*o.body.c)*o.body.hd
    if(abs(across)>width+car.body.hw+.28)continue
    if(f<0){
      if(f> -car.body.hd-o.body.hd-.74-max(0,-car.speed)*.36)reverseClear=false
      continue
    }
    if(pass&&abs((o.pos.x-pass.car.pos.x)*pass.c-(o.pos.z-pass.car.pos.z)*pass.s-pass.offset)>
      o.body.hw+car.body.hw+.4&&abs(o.speed)<.85)continue
    nearest=f;block=o
  }
  if(block){
    const dot=cos(block.yaw-car.yaw)
    const headOn=dot<-.62&&block.police&&!block.wear.disabled
    const yieldLane=headOn&&(block.police<slot||patrolDrive.get(block)?.pass?.car===car)
    const stuckAhead=drive.blocked>.56+slot*.09
    const rolling=urgency>0&&!!block.traffic&&block.traffic.yieldTime>0&&block.traffic.lane< -2.12&&
      dot>.965&&block.speed>.85&&block.speed<=7.8&&nearest>=10&&p.curve<.13&&distance>nearest+16
    if(!pass&&needsRoom&&!yieldLane&&drive.retry<=0&&nearest<=(rolling?28:21)&&(player.returning||distance>nearest+5)&&
      (rolling||abs(block.speed)<.85&&p.curve<.55&&(stuckAhead||block.wear.disabled||
        !block.traffic&&(!block.police||!patrolDrive.has(block)||nearest>10&&!headOn)))){
      drive.retry=.37
      pass=drive.pass=passLine(car,block,roads,p.yaw,cars,rolling)
      // A tight nose-to-tail stop needs a little turning space first.
      if(pass&&nearest<8.3&&reverseClear&&v<.6){
        drive.reverse=min(1.75,.53+(8.3-nearest)*.33)
        drive.lock=0
      }
    }
    if(block!==pass?.car){
      waiting=true
      const speed=max(0,block.speed*dot)
      const room=nearest-car.body.hd-block.body.hd
      const buffer=(player.returning||distance>nearest+7)&&speed<1.1?3.75:1.32
      target=min(target,speed+stoppingSpeed(room-buffer-v*.32,6*grip),max(0,(room-buffer+.39)*1.28))
      if(yieldLane&&stuckAhead&&reverseClear&&nearest<8.4&&drive.reverse<=0){
        drive.reverse=1.28;drive.lock=0
      }
    }
  }
  if(pass){
    const {car:o,s,c,offset}=pass
    const shift=(o.pos.x-x)*c-(o.pos.z-z)*s+offset,reach=pass.rolling?4.75+v*.34:3.15+v*.26
    qx=x+s*reach+c*shift;qz=z+c*reach-s*shift
    target=min(target,pass.rolling?(abs(shift)>1?10:14+urgency*3):abs(shift)>1?3.35:5.8)
  }
  const err=angle(atan2(qx-x,qz-z)-car.yaw)
  target*=1-.77*smooth(.33,1.5,abs(err))
  if(foot||door){
    const gap=foot?foot.distanceToSquared(car.pos):Infinity
    const near=door?door.distanceToSquared(car.pos):Infinity
    if(foot)target=min(target,yieldTo(car,foot,'player'))
    if(door)target=min(target,yieldTo(car,door,'door'))
    if(near<5.3**2||!player.returning&&gap<5.3**2){target=0;waiting=true;car.backing=0}
  }
  // Running no longer makes a pursuer pace the player forever. Let the
  // original passenger step out, then rejoin the road once the door shuts.
  const doorOpen=car.rig.root.userData.doorOpen
  if(doorOpen){drive.delivered=true;drive.drop=0}
  if(drive.drop<0)drive.drop=min(0,drive.drop+dt)
  if(!player.foot||player.roadOnly||player.search||player.returning)drive.drop=0
  else if(!drive.delivered&&!car.rig.root.userData.patrolBike&&level>=2&&drive.drop===0&&
    abs(player.speed)>1.4&&distance<8+min(4,v*v/(2*car.spec.brake))&&abs(player.pos.y-car.pos.y)<1.1)drive.drop=1.85
  if(drive.drop>0||doorOpen){
    if(!doorOpen&&v<.56&&(drive.drop-=dt)<=0)drive.drop=-4
    waiting=true;target=0;drive.reverse=drive.blocked=car.stuck=0
  }
  const canReverse=needsRoom&&reverseClear&&(!foot||foot.distanceToSquared(car.pos)>5.3**2)&&
    (!door||door.distanceToSquared(car.pos)>5.3**2)
  if(!canReverse)drive.reverse=0
  car.stuck=!waiting&&canReverse&&drive.reverse<=0&&abs(err)>2.4?car.stuck+dt:0
  // A sealed two-lane queue stays put. Only back from a stopped car when
  // there is a real passing line, or when yielding to an opposing driver.
  if(canReverse&&drive.reverse<=0&&(!waiting&&drive.blocked>1.2||car.stuck>.85)){
    if(drive.blocked>1.2&&v>3&&car.grounded&&!car.skidding)car.halt()
    drive.reverse=1.23;drive.lock=abs(err)>.38?-Math.sign(err):0
  }
  if(drive.reverse>0){
    drive.reverse-=dt
    drive.blocked=car.stuck=0
    car.drive(dt,drive.lock,car.speed< -2.65?0:-.85)
  }else{
    const curvature=2*sin(err)/max(1,hypot(qx-x,qz-z))
    // Look ahead along the axle arc. For a turn beyond a right angle
    // use the existing full-lock turn, without flipping at a lane seam.
    const steer=pass||abs(err)<1.25?
      clamp(Math.atan(curvature*car.spec.base*(1+(v/car.spec.turn)**2))/car.spec.lock,-1,1):Math.sign(err)
    const stop=target<.3||car.speed>target+.7
    if(stop&&v<.12&&car.grounded&&!car.skidding){car.halt();car.brake=true}
    else car.drive(dt,steer,stop?0:clamp((target-car.speed)*.65,0,1),false,stop)
  }
  return distance
}
