import type {CarRig,DriverView} from './contracts'
import type {Vector3} from 'three'
import type {CarKind} from './city'
import {Body,type Space,type Substance} from './space'
import {abs,angle,clamp,cos,damp,hypot,max,min,mix,PI,sat,sin,smooth,vec,type XZ} from './math'
import type {Circuit} from './motors-roads'
import {VehicleWear,landingLoss,impactLoss} from './vehicle-wear'
import {DriveGround,rideDecks,step} from './motors-ground'

export type CarType=Extract<CarKind,'mini'|'sedan'|'patrol'>
export interface Traffic {
  nextStop?:number;stop?:{m:number;lane:number;depart:number;checked?:boolean}
  hurry?:number;queue?:number;retry?:number;detour?:boolean
  path:Circuit;dir:number;m:number;lane:number;cruise:number;pause:number
  pass:number;passLane:number;yieldTime:number;wait:number;horn:number;order:number
  scan?:number;obstacle?:number;signalLead?:number
}
const specs={
  mini:  {base:2.04,top:20.4,power:8.2,brake:16.5,lock:.663,grip:13.5,turn:7.8,mass:920,rebound:.19,crush:1.07},
  sedan: {base:2.62,top:25.4,power:7.3,brake:12.6,lock:.578,grip:16.3,turn:9.1,mass:1460,rebound:.145,crush:1},
  patrol:{base:2.62,top:26.5,power:8.5,brake:14.3,lock:.609,grip:15.4,turn:9.5,mass:1810,rebound:.11,crush:.86}
}
const axles=[1,-1]
const discs=[1,-1,0,.5,-.5]
const approach=(n:number,to:number,by:number)=>n+clamp(to-n,-by,by)
const chassis=new WeakMap<Body,Car>()
const normalGravity=16.5,quarter=PI*.5
type Dynamics=typeof specs.sedan

// The interpolated camera view shares only the body with the physics
// instance. Read its tyre loads here, never overwrite the sampled pose.
export const carForBody=(body:Body)=>chassis.get(body)
class Tumble{
  phase=0
  age=0
  localBank=0
  rest=0
  righting=0
  from=0
  to=0
  radius=0
  constructor(public spin:number){}
}

// A critically damped spring keeps a change in wheel height from instantly
// reversing the cabin's velocity at the trailing edge of a short road seam.
// Integrating the closed form also works for the shorter sweeps under boost.
class SuspensionAxis {
  rate=0
  follow(current:number,target:number,omega:number,dt:number,limit:number){
    const error=current-target,decay=Math.exp(-omega*dt)
    const c=(this.rate+omega*error)*dt
    this.rate=(this.rate-omega*c)*decay
    const travel=(error+c)*decay
    if(abs(travel)>limit){
      this.rate=0
      return target+clamp(travel,-limit,limit)
    }
    return target+travel
  }
}

// A symmetric separating-axis test keeps either driver from pushing the
// other's bumper through a wall when their cars meet at an oblique angle.
function separateCar(a:Body,x:number,z:number,s:number,c:number,b:Body,out:XZ,margin=0){
  const dx=x-b.x,dz=z-b.z
  if(abs(dx)>b.ex+a.hd+a.hw+margin||abs(dz)>b.ez+a.hd+a.hw+margin)return false
  const u=abs(c*b.c+s*b.s),v=abs(c*b.s-s*b.c)
  const ax=dx*c-dz*s,az=dx*s+dz*c,bx=dx*b.c-dz*b.s,bz=dx*b.s+dz*b.c
  const pad=margin-.025
  const left=a.hw+u*b.hw+v*b.hd+pad-abs(ax)
  const front=a.hd+u*b.hd+v*b.hw+pad-abs(az)
  const side=b.hw+u*a.hw+v*a.hd+pad-abs(bx)
  const end=b.hd+u*a.hd+v*a.hw+pad-abs(bz)
  const depth=min(left,front,side,end)
  if(depth<=0)return false
  if(depth===left){const k=ax<0?-depth:depth;out[0]=c*k;out[1]=-s*k}
  else if(depth===front){const k=az<0?-depth:depth;out[0]=s*k;out[1]=c*k}
  else if(depth===side){const k=bx<0?-depth:depth;out[0]=b.c*k;out[1]=-b.s*k}
  else{const k=bz<0?-depth:depth;out[0]=b.s*k;out[1]=b.c*k}
  return true
}

// One chassis for the player and patrols. A traffic car keeps the same body,
// transform and appearance when its driver gets out and the player takes over.
export class Car implements DriverView {
  readonly pos=vec()
  readonly vel=vec()
  readonly body:Body
  readonly wear:VehicleWear
  readonly spec
  readonly tyres:{A:number;track:number;tread:number;radius:number}
  private readonly clearance:number
  private readonly blade:boolean
  private readonly springRate:number
  private widthDelta=0
  get widthExtra(){return this.widthDelta}
  set widthExtra(v:number){
    if(!Number.isFinite(v))return
    const width=clamp(v,0,.12)
    if(this.widthDelta===width)return
    this.widthDelta=width
    if(!this.tumbling)this.body.hw=this.span
    this.inverseMoment=3/(this.spec.mass*(this.span**2+this.body.hd**2))
    this.sync()
  }
  private get span(){return this.rig.width*.5+this.widthDelta}
  get rideHeight(){return this.wear.rideHeight}
  set rideHeight(v:number){
    if(!Number.isFinite(v))return
    const value=clamp(v,-.05,.05)
    if(this.wear.rideHeight===value)return
    this.wear.rideHeight=value
    this.trial.step=this.ground.step=this.clearance+value
    this.wear.revision++
    this.sync()
  }
  get roof(){return this.rig.height+this.wear.rideHeight}
  driftAngle=0
  gravityScale=1
  puddle=0
  private pitchInput=0
  private rollInput=0
  private neutralTime=0
  private slopeRelease=false
  private odometer=0
  spring=1
  offroad=0
  tireGrip=1
  boostFactor=1
  weatherGrip=1
  elasticity=0
  landingSpeed=0
  private tumble?:Tumble
  private rolloverLock=0
  private climb=0
  private ascent=0
  private crest=0
  private crestFlight=false
  private get height(){return this.tumble?this.tumble.radius*2:this.roof}
  get tumbling(){return !!this.tumble}
  get overturned(){
    return !!this.tumble?.rest&&!this.tumble.righting&&this.grounded&&this.vel.x*this.vel.x+this.vel.z*this.vel.z<.25
  }
  get righting(){return !!this.tumble?.righting}
  get onDeck(){return this.ground.body?.name==='movingDeck'}
  get grip(){
    const f=this.wear.flat
    const rubber=f?(1-(f&3?.125:0)-(f&12?.177:0)-(f===15?.13:0)):1
    return clamp(this.weatherGrip*this.tireGrip*rubber*(1-.135*this.wear.strut),.28,1.65)
  }
  puncture(i:number){return this.wear.puncture(i)}
  traffic?:Traffic
  police=0
  awaitingPatrol=false
  side=1
  speed=0
  nitro=0
  jetKick=0
  yaw=0
  steer=0
  brake=false
  pitch=0
  roll=0
  grounded=true
  surface:Substance='paving'
  slide=0
  impact=0
  readonly impactPoint=vec()
  hit?:Body
  stuck=0
  backing=0
  private yawRate=0
  private shock=0
  private inverseMoment:number
  contactLock=false
  onCollision?:(a:Car,b:Car,speed:number,slip:number,intoA?:number,intoB?:number)=>void
  get skidding(){return this.shock>0||this.tumbling}
  get drifting(){return this.skidding||this.vel.x*this.vel.x+this.vel.z*this.vel.z>.001||abs(this.yawRate)>.025}
  private heaveAxis=new SuspensionAxis()
  private pitchAxis=new SuspensionAxis()
  private rollAxis=new SuspensionAxis()
  private hand=0
  private shift=0
  private offset:XZ=[0,0]
  private readonly movingSolids:Body[]=[]
  private ground:DriveGround
  private trial:DriveGround
  constructor(readonly kind:CarType,readonly rig:CarRig&{wear?:VehicleWear;resetPose?:(speed:number)=>void},private space:Space){
    this.spec={...specs[kind],...rig.root.userData.modelSpec} as Dynamics
    this.ground=new DriveGround(space);this.trial=new DriveGround(space)
    this.wear=rig.wear??new VehicleWear(rig.width,rig.length)
    const data=rig.root.userData
    this.springRate=data.model==='kart'?1.39:data.model==='sports'||data.model==='supercar'?1.23:
      data.model==='monster'||data.model==='rally'?.86:this.spec.mass>2400?.9:1
    this.wear.axleHalf=this.spec.base*.5
    this.wear.doorless=!!data.doorless
    this.wear.tracked=data.model==='dozer'
    const wheel=data.wheelDims??rig.root.getObjectByName?.('前轮')?.position
    this.tyres=data.wheelDims??{
      track:abs(wheel?.x??0)||rig.width*.4,radius:wheel?.y||(kind==='mini'?.269:.314),
      tread:kind==='mini'?.18:rig.width>1.96?.248:.209
    }
    this.tyres.A=this.spec.base*.5
    this.wear.tireRadius=this.tyres.radius
    this.clearance=data.model==='monster'?.49:step
    this.blade=data.model==='dozer'
    this.ground.step=this.trial.step=this.clearance
    const b=this.body=new Body(0,0,rig.width*.5,rig.length*.5,0,rig.height,0,'metal','vehicle')
    this.inverseMoment=3/(this.spec.mass*(b.hw*b.hw+b.hd*b.hd))
    b.name=kind;b.noClimb=true;b.active=false
    chassis.set(b,this)
    space.dynamic.push(b)
    rig.root.visible=false
    rig.root.userData.player=false
  }
  sync(){
    const b=this.body,p=this.pos
    b.x=p.x;b.z=p.z
    b.yaw=this.yaw;b.s=sin(this.yaw);b.c=cos(this.yaw)
    b.ex=abs(b.c)*b.hw+abs(b.s)*b.hd
    b.ez=abs(b.s)*b.hw+abs(b.c)*b.hd
    this.space.relocated(b)
    const t=this.tumble,h=this.roof*.5,root=this.rig.root
    b.bottom=p.y;b.top=p.y+this.height
    root.position.copy(p)
    root.rotation.set(this.pitch,this.yaw,this.roll,'YXZ')
    root.userData.airborne=!this.grounded||!!t
    root.userData.rearLock=this.hand
    if(t){
      // Subtract the rotated local pivot. The road frame is retained on
      // a bank so the roof never cuts through a sloping deck at rest.
      const u=h*sin(this.roll)-t.radius*sin(t.localBank)
      const rise=t.radius*cos(t.localBank)-h*cos(this.roll)
      const dz=rise*sin(this.pitch)
      root.position.x+=u*b.c+dz*b.s
      root.position.z+=dz*b.c-u*b.s
      root.position.y+=rise*cos(this.pitch)
    }
  }
  place(x:number,y:number,z:number,yaw:number,speed=0){
    this.pos.set(x,y,z)
    this.yaw=angle(yaw)
    this.speed=speed
    this.vel.set(sin(yaw)*speed,0,cos(yaw)*speed)
    this.shock=this.yawRate=this.hand=this.shift=this.steer=this.slide=this.impact=this.nitro=this.jetKick=0
    this.tumble=undefined
    this.body.hw=this.span
    this.pitchInput=this.rollInput=this.neutralTime=this.driftAngle=this.odometer=this.puddle=0
    this.slopeRelease=false
    this.landingSpeed=this.rolloverLock=this.climb=this.ascent=this.crest=0
    this.crestFlight=false
    this.contactLock=false
    this.heaveAxis.rate=this.pitchAxis.rate=this.rollAxis.rate=0
    this.wear.settle()
    this.rig.resetPose?.(speed)
    this.pitch=this.roll=this.stuck=this.backing=0
    this.hit=undefined
    this.grounded=true
    this.ground.locate(x,y,z)
    this.brake=false
    this.sync()
  }
  // Use the same skid, suspension and traffic recovery as a side impact.
  pushFromBurst(origin:Vector3,weight:number){
    if(weight<.045||this.tumble||this.contactLock||this.wear.disabled||!this.body.active)return
    const x=this.pos.x-origin.x,z=this.pos.z-origin.z,length=hypot(x,z)
    if(length<.03)return
    const nx=x/length,nz=z/length
    const side=nx*this.body.c-nz*this.body.s,along=nx*this.body.s+nz*this.body.c
    const force=weight*clamp(Math.sqrt(1460/this.spec.mass),.53,1.45)
    this.wear.jolt(min(1,force),side*.81,along*.6)
    if(force<.12)return
    this.vel.x+=nx*force*5.4
    this.vel.z+=nz*force*5.4
    this.yawRate=clamp(this.yawRate+side*along*force*1.62,-2.3,2.3)
    this.shock=max(this.shock,min(.76,.12+.57*force))
    if(this.traffic)this.traffic.pause=max(this.traffic.pause,.31+this.shock)
    if(force>.49)this.jump(.28*(force-.42)**2)
  }
  takeDamage(loss:number,point:Vector3){
    if(this.wear.wrecked||loss<=0||!Number.isFinite(loss+point.x+point.y+point.z))return
    this.strike(point,min(1,.15+1.95*loss))
    this.wear.damage(loss)
    if(this.wear.disabled)this.nitro=0
  }
  halt(){
    this.slopeRelease=false
    this.pitchInput=this.rollInput=this.driftAngle=this.neutralTime=0
    this.wear.load.setScalar(0)
    this.shock=this.speed=this.vel.x=this.vel.z=this.yawRate=this.nitro=this.slide=this.backing=0
    this.steer=this.hand=this.shift=this.impact=0
    this.hit=undefined
    this.brake=false
  }
  // Convert a world witness point and the direction towards the obstacle
  // into the car frame. This also handles props and the car being struck.
  strike(point:{x:number;y:number;z:number},force:number,nx?:number,nz?:number,shear=0){
    if(this.rig.root.userData.player&&force>.1)this.wear.playerCause=7
    const s=sin(this.yaw),c=cos(this.yaw)
    const dx=point.x-this.pos.x,dz=point.z-this.pos.z
    const x=dx*c-dz*s,z=dx*s+dz*c
    const u=nx===undefined||nz===undefined?x/this.body.hw:nx*c-nz*s
    const v=nx===undefined||nz===undefined?z/this.body.hd:nx*s+nz*c
    if(this.tumble){
      // A car that lands on its roof exposes its opposite panels. Undo
      // the same translation and rotation used by sync for this witness.
      const t=this.tumble,h=this.roof*.5,dy=point.y-this.pos.y
      const sp=sin(this.pitch),cp=cos(this.pitch),sr=sin(this.roll),cr=cos(this.roll)
      const a=x-h*sr+t.radius*sin(t.localBank),b=dy*cp+z*sp+h*cr-t.radius*cos(t.localBank)
      const side=a*cr+b*sr
      let across=u*cr+v*sp*sr
      if(abs(across)+abs(v)<.05)across=side
      this.wear.strike(side,b*cr-a*sr,z*cp-dy*sp,across,v*cp,force,shear)
      return
    }
    this.wear.strike(x,point.y-this.pos.y,z,u,v,force,shear)
  }
  // Two cars a bumper apart on a steep hill can have centre heights more
  // than a roof apart. Compare their layers at the shared footprint while
  // keeping physically separate levels of a bridge independent.
  private meets(other:Car,probe:DriveGround,y:number){
    let a=y,b=other.pos.y
    if(abs(a-b)>1&&(this.grounded||probe===this.trial)&&probe.body&&other.grounded&&other.ground.body){
      const x=(probe.x+other.pos.x)*.5,z=(probe.z+other.pos.z)*.5
      const here=probe.height(x,z),there=other.ground.height(x,z)
      if(probe.connected)a=here
      if(other.ground.connected)b=there
    }
    return b+other.height>a+step&&b<a+(probe===this.trial?this.roof:this.height)-.075
  }
  // Check the whole footprint, including both bumpers, before spawning a car.
  clear(x:number,y:number,z:number,yaw:number,margin=.08){
    const r=this.body.hw-.025,axial=this.body.hd-r
    const s=sin(yaw),c=cos(yaw)
    const road=this.trial
    if(!road.locate(x,y,z))return false
    // All five discs use the same trial pose. Cull distant moving bodies
    // once using the car separation test's conservative outer bounds.
    const moving=this.movingSolids
    let count=0
    for(const b of this.space.dynamic){
      if(!b.active||!b.solid||b===this.body)continue
      if(abs(x-b.x)>b.ex+this.body.hd+this.body.hw+margin||
        abs(z-b.z)>b.ez+this.body.hd+this.body.hw+margin)continue
      const other=chassis.get(b)
      if(b.pushCycle){
        if(this.cycleHeight(b,road.y)&&separateCar(this.body,x,z,s,c,b,this.offset,margin))return false
      }else if(other){
        if(separateCar(this.body,x,z,s,c,b,this.offset,margin)&&this.meets(other,road,y))return false
      }else moving[count++]=b
    }
    if(moving.length>count)moving.length=count
    for(const offset of discs){
      const a=x+s*offset*axial,b=z+c*offset*axial
      for(let pass=count?0:1;pass<2;pass++){
        const bodies=pass?this.space.near(a,b):moving
        for(const o of bodies){
          if(!o.active||!o.solid||o===this.body||o===road.body&&!o.cap)continue
          if(o.top<=road.y-3||o.bottom>=road.y+this.roof+3)continue
          if(!o.separate(a,b,r+margin,this.offset)||chassis.has(o))continue
          if(!road.passes(o,a,b,r+margin,this.offset[0],this.offset[1],this.roof))return false
        }
      }
      if(abs(offset)===1){
        road.contactHeight(a,b)
        if(!road.connected)return false
      }
    }
    return true
  }
  supported(x:number,y:number,z:number,yaw:number,minY=-Infinity){
    const g=this.trial,s=sin(yaw),c=cos(yaw)
    if(!g.locate(x,y,z))return false
    for(const axle of axles)for(const side of axles){
      const u=this.body.hw*.8*side,v=this.spec.base*.5*axle
      const floor=g.height(x+u*c+v*s,z-u*s+v*c)
      if(!g.connected||floor<=minY)return false
    }
    return true
  }
  private headroom(height=this.roof){
    const p=this.pos,b=this.body,r=b.hw-.034,d=max(0,b.hd-r)
    const decks=rideDecks(this.space),low=p.y+height-.09
    let cap=Infinity
    for(const k of discs){
      const x=p.x+k*d*b.s,z=p.z+k*d*b.c
      let roof=this.space.ceiling(x,z,low,r,b)
      if(decks?.size)for(const o of decks){
        if(o.active&&o.solid&&o.bottom>=low&&o.bottom<roof&&o.contains(x,z,r))roof=o.bottom
      }
      cap=min(cap,roof-height-.012)
    }
    return cap
  }
  jump(height=2.6){
    if(!Number.isFinite(height)||height<=0||!this.grounded||this.tumble||this.contactLock||this.wear.disabled)return false
    const room=this.headroom()-this.pos.y
    if(room<.14)return false
    this.vel.y=Math.sqrt(2*normalGravity*min(24*this.gravityScale,room*this.gravityScale,height))
    this.grounded=false
    this.heaveAxis.rate=this.pitchAxis.rate=this.rollAxis.rate=0
    return true
  }
  rollOver(amount=1){
    if(!Number.isFinite(amount)||abs(amount)<.1||this.tumble||this.wear.disabled||this.contactLock||this.rolloverLock>0)return false
    const h=this.roof*.5,w=this.span,room=this.headroom()
    if(room-this.pos.y<2*(hypot(w,h)-h)-.1)return false
    const force=min(1.65,abs(amount))
    const t=this.tumble=new Tumble(Math.sign(amount)*(2.32+7.4*force+4.55*smooth(.78,1,force)))
    t.radius=h;t.localBank=this.roll
    if(this.grounded)this.vel.y=max(this.vel.y,force*1.65)
    this.grounded=false
    this.heaveAxis.rate=this.pitchAxis.rate=this.rollAxis.rate=this.nitro=0
    return true
  }
  right(){
    const t=this.tumble,p=this.pos
    if(!t||!this.overturned||this.wear.wrecked)return false
    const width=this.body.hw,w=this.span,h=this.roof*.5,r=min(w,h)*.19
    // Test the widest phase of the arc, not just the final upright pose.
    this.body.hw=r+hypot(w-r,h-r)
    const ok=this.headroom(this.height)-p.y>=2*this.body.hw-this.height&&
      this.clear(p.x,p.y,p.z,this.yaw,.008)&&this.supported(p.x,p.y,p.z,this.yaw)
    this.body.hw=width
    if(!ok)return false
    this.halt()
    t.from=t.phase
    t.to=Math.round(t.from/(2*PI))*2*PI
    t.righting=.001
    return true
  }
  // An impulse acting across the vehicle can lift a pair of tyres. A
  // straight bumper impact has no roll moment, including under boost.
  private trip(nx:number,nz:number,dv:number,closing:number){
    if(this.tumble||closing<14||dv<8.5||this.rolloverLock>0)return
    const side=nx*cos(this.yaw)-nz*sin(this.yaw)
    const delta=dv*abs(side),limit=clamp(24.8*this.span/(this.roof+.14),9.6,15.6)
    if(abs(side)>.61&&delta>limit)this.rollOver(-Math.sign(side)*min(1.2,.47+(delta-limit)*.074))
  }
  // Rolling uses the support function of a rounded rectangular cross
  // section. Away from the road the centre follows a parabola, with no
  // change of momentum when the lowest corner changes. On the road the
  // offset of that corner supplies the gravitational restoring torque.
  private tumbleStep(t:Tumble,dt:number){
    const p=this.pos,v=this.vel,b=this.body,w=this.span,h=this.roof*.5
    const gravity=normalGravity*this.gravityScale
    const road=this.ground,rounded=min(w,h)*.19,was=this.grounded,previous=t.phase
    const old=t.radius,s=sin(this.yaw),c=cos(this.yaw)
    road.follow(p.x,p.y,p.z,was)
    this.surface=road.body?.surface??'paving'
    const a=road.height(p.x+w*c,p.z-w*s),l=road.connected
    const d=road.height(p.x-w*c,p.z+w*s)
    const bank=l&&road.connected?Math.atan((a-d)/(2*w)):0
    const z=this.spec.base*.5
    const f=road.height(p.x+z*s,p.z+z*c),front=road.connected
    const back=road.height(p.x-z*s,p.z-z*c)
    const pitch=front&&road.connected?-Math.atan((f-back)/(2*z)):0
    t.localBank=damp(t.localBank,bank,was?19:4,dt)
    this.pitch=damp(this.pitch,pitch,was?19:4,dt)
    if(t.righting){
      t.righting+=dt
      t.phase=mix(t.from,t.to,smooth(0,.76,t.righting))
    }else if(!t.rest){
      if(was){
        const sn=sin(previous),cs=cos(previous)
        const arm=(w-rounded)*Math.sign(sn)*cs-(h-rounded)*Math.sign(cs)*sn
        t.spin-=gravity*arm*dt/(old*old+(w*w+h*h)/3)
        t.age+=dt
      }
      t.spin*=Math.exp(-(was?.88:.071)*dt)
      t.phase+=t.spin*dt
    }
    const sn=abs(sin(t.phase)),cs=abs(cos(t.phase))
    t.radius=rounded+(w-rounded)*sn+(h-rounded)*cs
    b.hw=rounded+(w-rounded)*cs+(h-rounded)*sn
    const floor=road.y+(this.surface==='wood'?.027:0)
    let y=p.y+old-t.radius+(v.y-.5*gravity*dt)*dt
    if(v.y>0){
      const cap=this.headroom(old*2)+2*(old-t.radius)
      if(y>cap){y=cap;v.y*=-.12}
    }
    v.y=max(-29,v.y-gravity*dt)
    this.grounded=y<=floor+.002||was&&p.y-floor<.27&&v.y<=0
    p.y=this.grounded?floor:y
    this.roll=t.localBank+t.phase
    this.wear.wheels.fill(-.056)
    if(!this.grounded)return
    const face=Math.round(t.phase/quarter),stop=face*quarter
    const crossed=(previous-stop)*(t.phase-stop)<=0&&previous!==stop
    if(!t.righting&&!t.rest&&(!was||crossed)){
      const impact=max(0,-v.y)+abs(t.spin)*.64
      if(impact*.7>this.impact){
        this.impact=impact*.7
        this.impactPoint.copy(p)
        this.hit=undefined
      }
      this.landingSpeed=max(this.landingSpeed,-v.y)
      const power=sat(impact/11),side=-Math.sign(sin(t.phase))
      if(impact>2.4){
        if(this.rig.root.userData.player)this.wear.playerCause=7
        if(cs<.9)this.wear.strike(side*w,.76,.21,side,0,min(1,.32+.74*power),t.spin*.065)
        else if(cos(t.phase)<0)this.wear.strike(0,.79,b.hd,0,1,.43+.48*power)
        this.wear.collision(.014+power*.065)
        this.wear.jolt(power,side*.6)
      }
      if(crossed)t.spin*=.64+.22*smooth(5,8.3,abs(t.spin))
      else t.spin*=.88
      const rebound=-v.y*this.elasticity*.68
      if(!was&&rebound>2.35&&!this.wear.disabled){
        v.y=rebound
        p.y+=.002
        this.grounded=false
        return
      }
    }
    v.y=0
    if(t.righting?t.righting>=.76:!t.rest&&(crossed&&abs(t.spin)<2.82||abs(t.phase-stop)<.08&&abs(t.spin)<.52||t.age>4.2)){
      if(face%4===0||t.righting){
        this.tumble=undefined;b.hw=w
        this.roll=t.localBank
        this.wear.wheels.fill(0);this.wear.jolt(.81)
        this.rolloverLock=.9
        return
      }
      t.spin=0;t.phase=stop;t.rest=.001
      this.roll=t.localBank+stop
      t.radius=face%2?w:h;b.hw=face%2?h:w
    }
    if(t.rest&&!t.righting){
      t.rest+=dt
      if(t.rest>2.4&&!this.rig.root.userData.player&&!this.wear.disabled&&!this.right())t.rest=1.45
    }
  }
  // Four wheel contacts supply a road plane. The centre probe decides whether
  // an overhanging axle is supported, so a slow car can still roll off a quay.
  suspension(dt:number){
    if(this.tumble){this.tumbleStep(this.tumble,dt);return}
    if(this.traffic&&!this.skidding)this.wear.load.setScalar(0)
    const gravity=normalGravity*this.gravityScale
    const p=this.pos,s=sin(this.yaw),c=cos(this.yaw),base=this.spec.base
    const side=this.tyres.track
    const spring=this.spring*this.springRate*(1-.22*this.wear.strut)
    const middle=this.ground,oldY=middle.y,wasSlope=!!middle.body?.cap
    const continuous=middle.follow(p.x,p.y,p.z,this.grounded||this.crestFlight)
    this.surface=middle.body?.surface??'paving'
    const sp=sin(this.pitch),cp=cos(this.pitch),sr=sin(this.roll),cr=cos(this.roll)
    let sloped=!!middle.body?.cap||abs(this.pitch)+abs(this.roll)>.06
    let contacts=0,total=0,forward=0,lateral=0,diagonal=0,missingK=0,missingJ=0
    const wheels=this.wear.wheels
    for(const k of axles)for(const j of axles){
      const u=k*base*.5,v=j*side
      const forwardArm=u*cp+v*sr*sp,sideArm=v*cr
      const x=p.x+s*forwardArm+c*sideArm,z=p.z+c*forwardArm-s*sideArm
      const h=middle.height(x,z)
      const i=(k>0?2:0)+(j>0?1:0)
      if(!middle.connected){missingK=k;missingJ=j;wheels[i]=-Infinity;continue}
      if(middle.curved||abs(h-middle.y)>step)sloped=true
      const sag=this.wear.flat?this.tyres.radius*(1-this.wear.tireScale(i)):0
      const y=h+(middle.surface==='wood'?.027:0)-sag
      wheels[i]=y
      total+=y
      forward+=k*y
      lateral+=j*y
      diagonal+=k*j*y
      contacts++
    }
    // With three contacts, continue the measured plane through the free
    // corner. Flattening the entire chassis for a single missing sample made
    // the view lurch over diagonal bridge approaches and the edges of ramps.
    if(contacts===3){
      const y=clamp(-missingK*missingJ*diagonal,middle.y-1.8,middle.y+1.8)
      forward+=missingK*y
      lateral+=missingJ*y
    }
    let target=middle.y
    if(contacts===4)target=clamp(.25*total,middle.y-.134,middle.y+.23)
    else if(contacts>=3||middle.y>=p.y-.36&&contacts>0)target=clamp(total/contacts,middle.y,middle.y+.18)
    let falling=!this.grounded||!continuous&&p.y-target>.21
    const speed=abs(this.speed)
    // Track the actual upward motion over the road, including oblique climbs.
    // A compressive normal force can push up but cannot pull the vehicle
    // down over a convex crest. Require a run-up, not a single kerb sample.
    if(this.grounded&&continuous&&dt>0&&speed>10&&contacts>=3&&(wasSlope||this.crest>0)&&!this.onDeck&&!this.contactLock){
      const rise=middle.y-oldY,up=rise/dt
      const coast=min(this.crest-gravity*dt*.5,(speed-10)*.65,5.55)
      if(this.ascent>.38&&abs(this.roll)<.3&&coast>2.1&&coast>up+.55&&p.y+coast*dt>target+.001){
        this.vel.y=coast+gravity*dt*.5
        falling=this.crestFlight=true
      }
      if(!falling&&up>.35&&wasSlope){
        this.ascent=min(3,this.ascent+rise)
        this.crest=max(this.crest-gravity*dt,min(up,12))
      }else if(!falling&&this.ascent>.38&&this.crest>0){
        // A substep may land exactly on the seam. Keep the upward speed
        // as the front axle rolls from a ramp onto the first flat slab.
        this.crest=max(0,this.crest-gravity*dt)
      }else this.ascent=this.crest=0
    }else this.ascent=this.crest=0
    if(falling&&this.grounded&&!this.crestFlight&&speed>5)
      this.vel.y=max(this.vel.y,min(13,max(this.climb,-this.speed*Math.tan(this.pitch))))
    this.climb=continuous&&middle.body?.cap&&dt>0?max(0,(middle.y-oldY)/dt):0
    let next=p.y
    if(falling){
      next+=(this.vel.y-.5*gravity*dt)*dt
      this.vel.y=max(-29,this.vel.y-gravity*dt)
      if(this.vel.y>0){
        const cap=this.headroom()
        if(next>cap){
          next=cap
          this.impact=max(this.impact,this.vel.y*.45)
          this.wear.jolt(sat(this.vel.y/10))
          this.vel.y*=-.15
        }
      }
    }
    if(falling&&next>target){
      this.grounded=false
      this.heaveAxis.rate=this.pitchAxis.rate=this.rollAxis.rate=0
      p.y=next
      const nose=-Math.sign(this.speed)*clamp(this.vel.y*.032,-.26,.19)
      const air=smooth(.04,.62,next-target)
      this.pitch=damp(this.pitch,nose+this.pitchInput*air,this.crestFlight?7.5:3.7,dt)
      this.roll=damp(this.roll,this.rollInput*air,4.2,dt)
      const droop=clamp(.065/spring,.034,.086)
      wheels.fill(-droop)
      return
    }
    // A landing on a receding road is softer than the same drop on a flat.
    const closing=this.crestFlight&&contacts>=3?max(0,forward/(base*2*cp)*this.speed-this.vel.y):-this.vel.y
    const soft=this.crestFlight&&closing<6.5
    this.crestFlight=false
    if(closing>3){
      const landing=closing
      this.landingSpeed=max(this.landingSpeed,landing)
      this.wear.roadWave=max(this.wear.roadWave,sat((landing-2.7)/8.2))
      if(!soft)this.impact=max(this.impact,landing*.56)
      this.impactPoint.set(p.x,target,p.z)
      this.wear.jolt(sat(landing/(10*this.spring)),clamp(-this.roll*3,-.75,.75),clamp(this.pitch*3,-.75,.75))
      if(landing>8){
        if(this.rig.root.userData.player)this.wear.playerCause=7
        this.wear.hardLanding(landing*(1-.68*this.elasticity)*(1-.21*sat(this.offroad)),this.pitch,this.roll)
        this.wear.collision(landingLoss(landing)*(1-.79*this.elasticity))
      }
      const bounce=landing*this.elasticity*.808
      if(bounce>2.35&&!this.wear.disabled){
        this.vel.y=bounce
        p.y=target+.002
        this.grounded=false
        wheels.fill(.029)
        return
      }
    }
    this.vel.y=0
    if(falling)this.heaveAxis.rate=0
    const rise=continuous&&sloped?middle.y-oldY:0
    p.y=falling?target:this.heaveAxis.follow(p.y+rise,target,32*spring,dt,sloped?.038:.085)
    this.grounded=true
    const grade=contacts>=3?forward/(base*2*cp):0
    const pitch=-Math.atan(grade)
    const bank=contacts>=3?(lateral/(4*side)-grade*sr*sp)/cr:0
    const roll=Math.atan(bank*cos(pitch))
    const rate=(sloped?35+min(85,abs(this.speed)*3.5):25)*spring
    this.pitch=this.pitchAxis.follow(this.pitch,clamp(pitch,-1.1,1.1),rate,dt,sloped?.062:.26)
    this.roll=this.rollAxis.follow(this.roll,clamp(roll,-.92,.92),rate,dt,sloped?.054:.22)
    // The residual after subtracting the sprung road plane is independent
    // suspension travel, not another pitch signal for the chase camera.
    const pitchSin=sin(this.pitch),rollSin=sin(this.roll),pitchCos=cos(this.pitch)
    for(let i=0;i<4;i++){
      const z=(i<2?-.5:.5)*base,x=(i%2?side:-side)
      wheels[i]=clamp(wheels[i]-p.y+z*pitchSin-x*rollSin*pitchCos,this.wear.flat?-.135:sloped?-.086:-.042,.032)
    }
  }
  // Equal and opposite impulses at a common point. The displaced car
  // moves only through its normal wheel sweep, never by shifting a lane
  // target or teleporting a chassis through another car or a nearby wall.
  private pair(other:Car,s:number,c:number,nx:number,nz:number){
    const a=this.body,b=other.body,p=this.pos,v=this.vel,w=other.vel
    const locked=other.wear.wrecked||other.contactLock
    const ma=1/this.spec.mass,mb=locked?0:1/other.spec.mass
    const ia=this.inverseMoment,ib=locked?0:other.inverseMoment
    // Project both support faces onto tangent (nz, -nx). Parallel
    // bumpers share the overlap midpoint. An oblique corner narrows
    // toward its support vertex, continuously through parallel contact.
    const ax=c*nx-s*nz,az=s*nx+c*nz,bx=b.c*nx-b.s*nz,bz=b.s*nx+b.c*nz
    const da=a.hw*abs(ax)+a.hd*abs(az),db=b.hw*abs(bx)+b.hd*abs(bz)
    const wa=a.hw*abs(az)+a.hd*abs(ax),wb=b.hw*abs(bz)+b.hd*abs(bx)
    const dx=b.x-p.x,dz=b.z-p.z,mid=dx*nz-dz*nx
    const lo=max(-wa,mid-wb),hi=min(wa,mid+wb)
    const qa=smooth(.016,.23,min(abs(ax),abs(az)))
    const qb=smooth(.016,.23,min(abs(bx),abs(bz)))
    const xa=-Math.sign(ax)*a.hw*az+Math.sign(az)*a.hd*ax
    const xb=mid+Math.sign(bx)*b.hw*bz-Math.sign(bz)*b.hd*bx
    const tangent=clamp(mix(mix((lo+hi)*.5,xa,qa),xb,qb),lo,hi)
    const plane=(dx*nx+dz*nz+db-da)*.5
    // For positive yaw a lever (x,z) has world velocity (+z,-x).
    const ra=-tangent,rb=mid-tangent,ta=plane,tb=plane-dx*nx-dz*nz
    // Signed approach speeds before the shared impulse. Either vehicle can
    // be integrated first, so solver order must not decide responsibility.
    const intoA=-(v.x*nx+v.z*nz),intoB=w.x*nx+w.z*nz
    const vx=v.x-w.x,vz=v.z-w.z
    const closing=-(vx*nx+vz*nz+this.yawRate*ra-other.yawRate*rb)
    if(closing<=.0001)return
    const slip=vx*nz-vz*nx+this.yawRate*ta-other.yawRate*tb
    const inverse=ma+mb,normalMass=inverse+ra*ra*ia+rb*rb*ib
    const elastic=max(this.elasticity,other.elasticity)
    const bounce=mix((this.spec.rebound+other.spec.rebound)*.5,.94,elastic)*smooth(1.2,5,closing)
    const normal=(1+bounce)*closing/normalMass
    const coupled=ra*ta*ia+rb*tb*ib
    // Smooth bumpers slide past one another. Limit the tangential
    // impulse so the two contact patches do not act as a welded hitch.
    const friction=clamp(-(slip+normal*coupled)/(inverse+ta*ta*ia+tb*tb*ib),-.11*normal,.11*normal)
    const jx=nx*normal+nz*friction,jz=nz*normal-nx*friction
    v.x+=jx*ma;v.z+=jz*ma
    this.yawRate=clamp(this.yawRate+(ra*normal+ta*friction)*ia,-5.2,5.2)
    this.speed=v.x*s+v.z*c
    if(!locked){
      w.x-=jx*mb;w.z-=jz*mb
      other.yawRate=clamp(other.yawRate-(rb*normal+tb*friction)*ib,-5.2,5.2)
      other.speed=w.x*b.s+w.z*b.c
    }
    const y=clamp(p.y+.47,b.bottom+.025,b.top-.025)
    const point=this.witness.set(p.x+nx*plane+nz*tangent,y,p.z+nz*plane-nx*tangent)
    const scrape=sat((abs(slip)-2.2)/10)*smooth(.16,.82,closing)
    this.receive(other,point,closing,normal*ma,-nx,-nz,slip,scrape)
    if(!locked)other.receive(this,point,closing,normal*mb,nx,nz,-slip,scrape)
    if(closing>.86)this.onCollision?.(this,other,closing,abs(slip),intoA,intoB)
  }
  private readonly witness=vec()
  private receive(other:Car,point:Vector3,closing:number,change:number,nx:number,nz:number,slip:number,scrape:number){
    if(closing>this.impact){
      this.impact=closing;this.hit=other.body;this.impactPoint.copy(point)
    }
    if(change>.06){
      this.shock=max(this.shock,min(.95,.14+.062*change))
      if(this.traffic&&closing>1.1){
        this.traffic.pause=max(this.traffic.pause,.45+this.shock)
        this.traffic.pass=this.traffic.signalLead=this.backing=0
        this.traffic.scan=0
      }
    }
    const force=sat((change-.54)/8.2+.26*scrape)
    if(force<=.045)return
    if(other.rig.root.userData.player||other.wear.playerCause>6)this.wear.playerCause=7
    this.strike(point,force,nx,nz,clamp(slip/11,-1,1))
    this.trip(nx,nz,change,closing)
    const crush=max(0,change*1.65-1.72)
    const loss=min(.49,(crush*(.0023+.00052*crush)+.014*scrape)*this.spec.crush)
    if(loss>.001)this.wear.collision(loss)
    if(this.wear.disabled)this.nitro=0
  }
  private cycleHeight(b:Body,y:number){
    return b.bottom<y+this.height-.08&&b.top>y+.13
  }
  // Only enter the collision solver if a normal traffic steering step
  // would actually overlap a car. Keep the upstream scenery/road checks.
  trafficImpact(x:number,z:number,yaw:number,dt:number,speed:number){
    const s=sin(yaw),c=cos(yaw)
    for(const b of this.space.mobileNear(x,z,this.body.hd+this.body.hw+.1)){
      if(b===this.body||!b.active||!b.solid)continue
      const other=chassis.get(b)
      if(b.pushCycle){
        if(!this.cycleHeight(b,this.pos.y)||!separateCar(this.body,x,z,s,c,b,this.offset,.012))continue
      }else if(!other||!separateCar(this.body,x,z,s,c,b,this.offset)||!this.meets(other,this.ground,this.pos.y))continue
      const px=this.pos.x,pz=this.pos.z
      this.vel.set((x-px)/dt,0,(z-pz)/dt)
      this.yawRate=angle(yaw-this.yaw)/dt
      this.yaw=yaw;this.speed=speed
      this.pos.x=x;this.pos.z=z
      this.impact=0;this.hit=undefined
      this.contacts(s,c,px,pz)
      this.suspension(dt);this.sync()
      this.speed=this.vel.x*this.body.s+this.vel.z*this.body.c
      return true
    }
    return false
  }
  // A rounded chassis slides along walls; sweeping <= 42 cm per substep
  // keeps even narrow posts within a tyre-radius test at maximum speed.
  private contacts(s:number,c:number,previousX:number,previousZ:number){
    const p=this.pos,v=this.vel,r=this.body.hw-.025,axial=this.body.hd-r
    const high=p.y+this.height-.075
    const road=this.ground
    const following=!!road.body&&(this.grounded||this.crestFlight)&&abs(road.y-p.y)<.28
    const pitchSin=sin(this.pitch)
    const startX=p.x,startZ=p.z
    for(let iter=0;iter<3;iter++){
      let any=false
      for(const t of discs){
        const arm=t*axial
        let x=p.x+s*arm,z=p.z+c*arm
        // Step clearance only applies while the wheels support the chassis.
        // Once airborne, catch the bank before the rear axle drops below it.
        const low=p.y+(this.grounded?road.step+max(0,-arm*pitchSin):.006)
        const reach=t===0?this.body.hd+this.body.hw:r
        for(let pass=0;pass<2;pass++){
          let colliders=pass?this.space.near(x,z):this.space.mobileNear(x,z,reach)
          for(let i=0;i<colliders.length;i++){
            const b=colliders[i]
            if(!b.active||!b.solid||b===this.body)continue
            if(following&&b===road.body&&!b.cap)continue
            if(abs(x-b.x)>b.ex+reach||abs(z-b.z)>b.ez+reach)continue
            const vehicle=chassis.get(b)
            if(b.pushCycle){
              if(t!==0||!this.cycleHeight(b,p.y)||!separateCar(this.body,p.x,p.z,s,c,b,this.offset))continue
            }else if(vehicle){
              if(t!==0||!separateCar(this.body,p.x,p.z,s,c,b,this.offset)||!this.meets(vehicle,road,p.y))continue
            }else{
              if(b.bottom>=high+3||b.top<=p.y-3)continue
              if(!following&&(b.bottom>=high||b.height(x,z)<=low))continue
              if(!b.separate(x,z,r,this.offset))continue
              if(this.crestFlight&&b===road.body&&b.cap&&road.passes(b,x,z,r,this.offset[0],this.offset[1],this.height-.075))continue
              if(following&&road.passes(b,x,z,r,this.offset[0],this.offset[1],this.height-.075))continue
            }
            const dx=this.offset[0],dz=this.offset[1],length=hypot(dx,dz)
            if(length<.00001)continue
            // A collision can move both bodies and re-enter the solver
            // through a bicycle or another vehicle. Resume in the original
            // ordered list before any callback invalidates this bucket.
            if(!pass&&colliders!==this.space.dynamic){
              i=this.space.dynamic.indexOf(b)
              colliders=this.space.dynamic
            }
            const nx=dx/length,nz=dz/length,into=-(nx*v.x+nz*v.z)
            if(b.pushCycle){
              // The two-wheeler takes the displacement. Keep the car's
              // glancing velocity and apply only the opposing impulse here.
              const loss=b.pushCycle(this.body,-nx,-nz,length,v.x,v.z,this.spec.mass)
              if(loss>=0){
                v.x+=nx*loss;v.z+=nz*loss
                const lever=clamp((b.z-p.z)*nx-(b.x-p.x)*nz,-this.body.hd,this.body.hd)
                this.yawRate+=lever*loss*this.spec.mass*this.inverseMoment
                if(loss>.045&&into>1.6){
                  this.strike(this.witness.set(b.x,b.bottom+.37,b.z),min(.27,loss*.43),-nx,-nz)
                }
                continue
              }
            }
            if(b.giveWay&&into>0&&b.giveWay(-nx,-nz,into,v.x,v.z,this.body)){
              const resist=min(1.7,into*.14)*(this.blade&&t>0&&!(this.wear.lost&4)&&this.rig.root.userData.bladeRaised!==true?.34:1)
              v.x+=nx*resist;v.z+=nz*resist
              this.strike(this.witness.set(x-nx*r,p.y+.47,z-nz*r),min(.38,into*.024),-nx,-nz)
              continue
            }
            any=true
            p.x+=dx;p.z+=dz;x+=dx;z+=dz
            if(vehicle){this.pair(vehicle,s,c,nx,nz);continue}
            if(into<=0)continue
            // Preserve an initial impact, without a long series of rebounds
            // when the throttle stays depressed against a wall.
            const rebound=smooth(2.4,7,into)*into
            const dv=into+mix(min(2.35,.14*rebound),.93*rebound,this.elasticity)
            const slide=1-min(.16,into*.025)
            v.x=(v.x+dv*nx)*slide;v.z=(v.z+dv*nz)*slide
            const lever=arm
            const spin=lever*(nx*c-nz*s)
            this.yawRate=this.yawRate*.66+clamp(spin*into*.11,-1.3,1.3)
            if(into>this.impact){
              this.impact=into;this.hit=b
              const y=clamp(p.y+.47,b.bottom+.025,b.top-.025)
              this.impactPoint.set(p.x+s*lever-nx*r,y,p.z+c*lever-nz*r)
              const tangent=v.x*nz-v.z*nx
              const closing=into
              const scrape=sat((abs(tangent)-2.2)/10)*smooth(.16,.82,into)
              const force=sat((closing-1.05)/15+.29*scrape)
              if(force>.045){
                const shear=clamp(tangent/11,-1,1)
                // A flat barrier square to the car loads both bumper
                // mounts. Test their actual support against the obstacle
                // so a narrow post or an angled rub cannot break both.
                if(!this.tumble&&!b.radius&&force>.31&&abs(nx*s+nz*c)>.996){
                  const point=this.impactPoint,u=this.body.hw*.61
                  for(const sign of axles){
                    const off=u*sign
                    if(b.contains(point.x+c*off,point.z-s*off,.023)){
                      this.wear.strike(off,y-p.y,lever,-nx*c+nz*s,-nx*s-nz*c,force*.78,shear)
                    }
                  }
                }
                this.strike(this.impactPoint,force,-nx,-nz,shear)
                this.trip(-nx,-nz,dv,closing)
                const loss=impactLoss(closing,scrape,(this.blade&&t>0&&!(this.wear.lost&4)&&this.rig.root.userData.bladeRaised!==true?.52:1))
                if(loss>.001){
                  this.wear.collision(loss)
                  if(this.wear.disabled)this.nitro=0
                }
              }
            }
          }
        }
      }
      // The rear bumper can still be above the bank as the centre clears a
      // quay. Ease it away from the edge as the suspension unloads.
      const dx=p.x-startX,dz=p.z-startZ
      const limit=this.grounded?.5:.23
      if(dx*dx+dz*dz>limit*limit){
        if(this.grounded){
          p.x=previousX;p.z=previousZ
          this.yaw=this.body.yaw
          this.yawRate=v.x=v.z=0
        }else{
          const k=limit/hypot(dx,dz)
          p.x=startX+dx*k;p.z=startZ+dz*k
        }
        break
      }
      if(!any)break
    }
  }
  drive(dt:number,steering:number,pedal:number,handbrake=false,stop=false,parked=false){
    if(!(dt>0&&Number.isFinite(dt)))return
    if(this.wear.wrecked){
      this.halt()
      if(!this.grounded||this.tumble&&!this.overturned){this.suspension(dt);this.sync()}
      return
    }
    const emergency=this.wear.burning
    if(emergency){
      this.nitro=pedal=0
      stop=true
      handbrake=false
      steering*=.6
    }
    const b=this.body,spec=this.spec,v=this.vel,p=this.pos
    this.impact=this.landingSpeed=0;this.hit=undefined
    this.rolloverLock=max(0,this.rolloverLock-dt)
    const old=this.speed,oldX=v.x,oldZ=v.z
    this.shock=max(0,this.shock-dt)
    const skid=smooth(0,.29,this.shock)
    let along=v.x*b.s+v.z*b.c,cross=v.x*b.c-v.z*b.s
    const velocity=abs(along),grass=this.surface==='grass'||this.surface==='sand'
    const traction=this.grip,rough=grass?1-sat(this.offroad):0
    if(this.tumble){
      this.nitro=this.steer=steering=pedal=0
      stop=handbrake=false
      this.yawRate=damp(this.yawRate,0,this.grounded?4.6:1.2,dt)
      if(this.grounded){
        const speed=hypot(along,cross),k=max(0,1-(5.7+speed*.73)*dt/max(.001,speed))
        along*=k;cross*=k
      }
    }
    this.shift=max(0,this.shift-dt)
    this.steer=damp(this.steer,clamp(steering,-1,1),abs(steering)<.05?15:8.7,dt)
    this.hand=damp(this.hand,handbrake?1:0,handbrake?12:6.8,dt)
    // 在空中只改变姿态。油门抬头、反向压头，拉手刹可收回侧倾。
    const driver=this.rig.root.userData.player&&!parked&&!this.contactLock&&!emergency
    const airborne=driver&&!stop&&!handbrake&&!this.tumble
    this.pitchInput=airborne?-.203*clamp(pedal,-1,1):0
    this.rollInput=airborne?.295*this.steer:0
    const braking=stop||along*pedal<-.15
    const boost=along>=0&&pedal>=0&&!stop&&!handbrake&&!this.tumble?sat(this.nitro)*this.boostFactor:0
    const demand=boost>0?max(pedal,boost):pedal
    this.brake=handbrake||braking
    const flat=this.wear.flat
    const front=(flat&4?1:0)+(flat&8?1:0),rear=(flat&1?1:0)+(flat&2?1:0)
    // 只在玩家上坡行驶或主动拉过手刹后允许回溜。进入移交、自动停车或平路即解除。
    const grade=sin(this.pitch)*6.4*this.gravityScale
    const hill=driver&&this.grounded&&this.ground.body?.cap&&!this.tumble&&!stop&&abs(grade)>1.32
    if(!hill)this.slopeRelease=false
    else if(handbrake||demand*grade<-.15)this.slopeRelease=true
    this.neutralTime=this.slopeRelease&&!handbrake&&abs(demand)<.02?this.neutralTime+dt:0
    const rolling=this.neutralTime>.284
    if(this.grounded&&!this.tumble){
      if(braking){
        const hold=parked||stop&&abs(grade)>1.32&&velocity<3?max(traction,.83):traction
        along=approach(along,0,(parked?6.6:spec.brake+(emergency?10:0))*dt*(1-.16*rough)*hold)
        if(velocity>.2)this.shift=.155
      }else if(abs(demand)>.02&&this.shift<=0&&!handbrake){
        const strain=max(1-smooth(.18,.62,this.wear.integrity),this.wear.engine*.78)
        const top=(demand>0?spec.top:7.2)*(1-.33*rough)*(1-.23*strain)/(1+.21*front+.15*rear)
        const power=(demand>0?spec.power:4.9)*(1-.37*strain)
        const accel=power*(1-(velocity/top)**2)
        // Decay naturally after releasing boost instead of snapping to the
        // ordinary top speed. Reverse never borrows the extra traction.
        along+=max(-4.8,accel)*demand*dt*min(1.12,.4+.6*traction)
      }else{
        along=approach(along,0,(.86+.076*velocity)*dt)
      }
      if(handbrake)along=approach(along,0,9.65*dt*max(.64,traction))
      if(grass)along=approach(along,0,(.11+.57*rough)*dt)
      if(flat)along=approach(along,0,(.52+.058*velocity)*(front+rear)*dt)
      if(abs(along)>.12||rolling){
        // A low gear trades speed for torque on steep approaches. Leave
        // useful drive torque available when reversing uphill on grass.
        const resistance=grade*demand<0?min(abs(grade),demand<0?1.83:3.2):abs(grade)
        if(!handbrake&&!stop||abs(along)>.48)along+=Math.sign(grade)*resistance*dt
      }
      if(!rolling&&(braking||handbrake||abs(demand)<.02)&&abs(along)<.04)along=0
      const curve=Math.tan(this.steer*spec.lock)/(spec.base*(1+(velocity/spec.turn)**2))
      // 破胎一侧的滚阻更大。相对轮胎一同损坏时，偏航相互抵消。
      const pull=flat?((flat&8?.48:0)-(flat&4?.48:0)+(flat&2?.21:0)-(flat&1?.21:0))*
        Math.sign(along)*smooth(.45,13,velocity)*(braking?1.22:1):0
      const response=along*curve*(1+this.hand*.78)*mix(1,Math.sqrt(traction),smooth(3,14,velocity))
      const d=this.wear.bogies
      const toe=this.wear.strut?((d[3]-d[2])*.109+(d[1]-d[0])*.043)*Math.sign(along)*
        smooth(1,15,velocity)*(braking?1.45:1):0
      const yawSpeed=clamp(response*(1-.108*front)+pull+toe,-2.6,2.6)
      this.yawRate=damp(this.yawRate,yawSpeed,mix(velocity<1?21:12,2.65,skid),dt)
    }else if(!this.tumble)this.yawRate=damp(this.yawRate,airborne?this.steer*.29:0,2.9,dt)
    if(boost>0){
      // Engine torque still needs traction. The jet thrust acts along
      // the vehicle even as its wheels leave the road, with no extra lift.
      const limit=spec.top*(1-.16*rough)+18*this.boostFactor
      const push=(18+93*this.jetKick)*boost*clamp(Math.sqrt(1460/spec.mass),.66,1.18)
      along+=max(0,min(limit-along,push*dt*(1-smooth(limit*.73,limit,along))))
    }
    const delta=this.yawRate*dt
    this.yaw=angle(this.yaw+delta)
    const s=sin(this.yaw),c=cos(this.yaw)
    // Rotate the tyre frame under the existing momentum. Locking the rear
    // axle removes lateral grip without making the car pivot on the spot.
    const lateral=cross*cos(delta)-along*sin(delta)
    along=along*cos(delta)+cross*sin(delta)
    // 纵向制动和横向负荷共用轮胎抓地力，切入弯道时逐渐突破附着极限。
    const bend=abs(this.yawRate*along)
    const limit=13.6*traction*(1-.36*rough)
    const used=smooth(.78,1.66,bend/limit+(braking?.37:0))
    const grip=mix(spec.grip*(1-.4*rough),1.95,max(this.hand,skid))*traction*min(1,traction)*
      (1-.34*used)*(1-.13*rear)
    const pivot=this.yawRate*spec.base*.36*(1-this.hand)*(1-skid)
    cross=this.grounded&&!this.tumble?damp(lateral,pivot,grip,dt):lateral
    const rollingOnTyres=this.grounded&&!this.tumble
    this.driftAngle=rollingOnTyres?Math.atan2(cross-pivot,max(.45,abs(along))):0
    this.slide=rollingOnTyres?sat((abs(cross-pivot)+this.hand*velocity*.29-1.5)/4+used*.12):0
    v.x=along*s+cross*c;v.z=along*c-cross*s
    const count=max(1,Math.ceil(hypot(v.x,v.z)*dt/.42))
    const interval=dt/count
    for(let i=0;i<count;i++){
      const x=p.x,z=p.z
      p.x+=v.x*interval;p.z+=v.z*interval
      this.contacts(s,c,x,z)
      if(v.x===0&&v.z===0){
        this.suspension(interval*(count-i))
        break
      }
      this.suspension(interval)
    }
    this.speed=v.x*s+v.z*c
    if(!rolling&&this.grounded&&abs(this.speed)<.035&&abs(old)<.09&&hypot(v.x,v.z)<.09&&abs(this.yawRate)<.12&&(!demand||stop||handbrake)){
      this.speed=v.x=v.z=this.yawRate=0
    }
    this.loadTransfer(dt,oldX,oldZ,boost)
    this.sync()
  }
  private loadTransfer(dt:number,lastX:number,lastZ:number,boost:number){
    const wear=this.wear
    const s=sin(this.yaw),c=cos(this.yaw)
    const dx=this.vel.x-lastX,dz=this.vel.z-lastZ
    const longitudinal=(dx*s+dz*c)/dt,lateral=(dx*c-dz*s)/dt
    const v=abs(this.speed)
    if(boost>0)wear.jetHeat=sat(wear.jetHeat+(1.36+this.jetKick)*boost*dt)
    if(!this.grounded||this.tumble){
      this.driftAngle=this.slide=0
      wear.load.set(0,0,0,1)
      return
    }
    const compression=clamp(this.roof*(1+.23*wear.strut)/(this.spring*this.springRate*1.54),.56,1.61)
    const pitch=clamp(-longitudinal*.00221*compression,-.032,.047)
    // Use the lateral force that actually made it through the tyres.
    // Slick streets and handbrake slides can turn the nose well before
    // the tyres bite again. Keep that distinct from a loaded corner.
    const roll=clamp(lateral*compression*(.003+.00145*smooth(7,20,v)),-.076,.076)
    const brake=this.brake?max(0,-longitudinal*Math.sign(this.speed)):0
    if(v>.35&&(brake||this.slide>.05)){
      const energy=v*(brake*.0024+this.slide*.017)
      wear.brakeHeat=sat(wear.brakeHeat+dt*energy)
    }
    this.odometer=(this.odometer+v*dt/this.tyres.radius)%(2*PI)
    const bump=wear.flat?smooth(.4,4,v)*sin(this.odometer)*.006:0
    wear.load.set(pitch,roll,bump-.003*sat((abs(lateral)+abs(longitudinal))*.067),1)
  }
}
