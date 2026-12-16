import type {Vector3} from 'three'
import type {Body,Space} from './space'
import {WATER} from './render'
import {abs,clamp,cos,damp,hypot,max,min,mix,sat,sin,smooth,vec,type XZ} from './math'

export type AirMode='heli'
export type Command={
  yaw:number;forward:number;side:number;lift:number
  wind?:Vector3;gravity?:number
}
// The interior scenery starts at +88. Leave space above the mast and
// beneath the hull, including when leaning into turns.
export const skyLimit=84.4
const controlRate=1/3
type Probe=[ahead:number,low:number,high:number,radius:number]
const helicopter:Probe[]=[
  [0,.008,.43,.992],[.94,.013,.43,.735],[-.92,.013,.43,.735],
  [0,.344,2.142,1.01],[.9,.376,2.027,.855],[1.53,.6,1.745,.62],
  [-.929,.369,2.088,.805],[-1.67,.727,1.69,.518],[-2.49,.912,1.707,.448],
  [-3.23,1.23,1.774,.454],[-3.95,1.4,1.808,.951],[-4.69,1.091,2.31,.56],
  [0,2.079,2.636,.752],[0,2.03,3.017,3.182]
]
const landingPoints:XZ[]=[[-.651,-.86],[.651,-.86],[.651,.85],[-.651,.85]]
const footPoints:XZ[]=[[-.169,0],[.169,0],[0,.182],[0,-.182]]
const disc:XZ[]=Array.from({length:16},(_,n)=>[sin(n*Math.PI/8),cos(n*Math.PI/8)])
export function legalFloor(b:Body|null){
  return !!b&&!b.noClimb&&b.feature!=='prop'&&b.feature!=='rail'&&b.feature!=='vehicle'&&
    b.feature!=='tree'&&b.feature!=='gate'&&(b.feature!=='wall'||b.hw>1.6&&b.hd>1.6)
}
// Evaluate the centre, four feet and head clearance using the same
// analytic roof slopes and moving sill heights as the walking controller.
export function landing(space:Space,x:number,z:number,y:number,yaw:number,mode:AirMode|'foot'){
  if(!Number.isFinite(x+z+y+yaw)||abs(x)>262||abs(z)>235||x*x+z*z>281**2)return
  const hit=space.ground(x,z,y+.182,undefined,false),floor=hit.height
  if(floor<WATER+.05||floor>skyLimit-.1||!legalFloor(hit.body)||
    space.obstacle(x,floor+.061,z,.291,1.665))return
  const heli=mode==='heli',s=sin(yaw),c=cos(yaw)
  for(const [u,v] of heli?landingPoints:footPoints){
    const a=x+u*c+v*s,b=z-u*s+v*c
    const f=space.ground(a,b,floor+.241,undefined,false)
    if(!legalFloor(f.body)||abs(f.height-floor)>(heli?.137:.202))return
  }
  return floor
}

export class Flight {
  readonly position=vec()
  readonly velocity=vec()
  readonly mode:AirMode
  readonly rotor=true
  readonly space:Space
  private readonly rim:XZ=[0,0]
  private readonly nearby:Body[]=[]
  private readonly seen=new Set<Body>()
  private pitchRate=0
  private rollRate=0
  private collective=0
  private turnDemand=0
  private turning=0
  yaw=0
  pitch=0
  roll=0
  speed=0
  thrust=0
  rpm=0
  flooded=false
  abandoned=false
  age=0
  airTime=0
  distance=0
  crossed=0
  high=0
  height=0
  floor=0
  grounded=true
  landing=false
  blocked=false
  landed=false
  touchSpeed=0
  impact=0
  constructor(space:Space,mode:AirMode,at:Vector3,yaw:number){
    this.space=space
    this.mode=mode
    this.position.copy(at)
    this.floor=at.y
    this.yaw=yaw
  }

  // Static grid buckets have a 1.6 m margin. Four corner samples cover
  // the complete swept rotor/tail envelope, including on a tile seam.
  private collect(bodies:Body[],y:number){
    const p=this.position,r=5.42,top=y+3.69
    for(let i=0;i<bodies.length;i++){
      const b=bodies[i]
      if(!b.active||!b.solid||b.bottom>=top||b.top<y-.567||
        abs(b.x-p.x)>b.ex+r||abs(b.z-p.z)>b.ez+r||this.seen.has(b))continue
      this.seen.add(b)
      this.nearby.push(b)
    }
  }
  private scan(y=this.position.y){
    const {x,z}=this.position,space=this.space
    this.seen.clear()
    this.nearby.length=0
    {
      const a=space.near(x-3.98,z-3.98),b=space.near(x+3.98,z-3.98)
      const c=space.near(x-3.98,z+3.98),d=space.near(x+3.98,z+3.98)
      this.collect(a,y)
      if(b!==a)this.collect(b,y)
      if(c!==a&&c!==b)this.collect(c,y)
      if(d!==a&&d!==b&&d!==c)this.collect(d,y)
    }
    this.collect(space.dynamic,y)
  }
  private clear(x:number,y:number,z:number,yaw:number){
    if(abs(x)>261||abs(z)>234||x*x+z*z>280**2)return false
    const s=sin(yaw),c=cos(yaw),probes=helicopter
    for(let n=0;n<this.nearby.length;n++){
      const b=this.nearby[n]
      if(b.top<=y+.006||b.bottom>y+3.017)continue
      // Traffic can roll under the tail between steps. Permit separation
      // straight up from a vehicle already underneath the skids. Sideways
      // motion, descending and any overhead obstruction still collide.
      if(b.feature==='vehicle'&&y>this.position.y&&b.bottom<=this.position.y+.008&&
        x===this.position.x&&z===this.position.z)continue
      for(let j=0;j<probes.length;j++){
        const q=probes[j],a=y+q[1]
        if(b.bottom>=y+q[2]||b.top<=a)continue
        const u=x+s*q[0],v=z+c*q[0]
        if(!b.separate(u,v,q[3],this.rim))continue
        if(!b.cap||b.height(u,v)>a)return false
        // Curved roofs can rise through a blade tip even when the cabin
        // and hub are clear. Only the broad disc needs extra cap samples.
        if(q[3]>2.5&&b.feature==='roof')for(const [dx,dz] of disc){
          const tx=u+dx*q[3],tz=v+dz*q[3]
          if(b.contains(tx,tz)&&b.height(tx,tz)>a)return false
        }
      }
    }
    return true
  }
  valid(){
    const p=this.position
    this.scan()
    return this.clear(p.x,p.y,p.z,this.yaw)
  }
  canTouchdown(){
    const p=this.position,y=landing(this.space,p.x,p.z,p.y,this.yaw,this.mode)
    if(y===undefined)return false
    this.scan(y)
    return this.clear(p.x,y+.017,p.z,this.yaw)
  }
  private vertical(dy:number){
    if(!dy)return
    const p=this.position,v=this.velocity
    let y=clamp(p.y+dy,WATER,skyLimit)
    if(dy<0){
      const f=this.space.ground(p.x,p.z,p.y+.052,undefined,false)
      if(f.height>WATER+.05&&y<=f.height+.018){
        const floor=landing(this.space,p.x,p.z,p.y,this.yaw,this.mode)
        if(floor!==undefined&&this.clear(p.x,floor+.017,p.z,this.yaw)){
          this.touchSpeed=hypot(v.y,v.x*.41,v.z*.41)
          this.landed=!this.grounded&&this.airTime>.35
          this.grounded=true
          p.y=floor+.017
          // The skids absorb the vertical impact before horizontal friction
          // brings a running landing to a halt. A hover touchdown stays put.
          v.y=0
          v.multiplyScalar(this.abandoned||this.landing||this.speed<1.3?0:.56)
          this.turnDemand=this.turning=0
          return
        }
        y=max(y,f.height+.063)
        this.blocked=true
        this.impact=max(this.impact,abs(v.y))
        v.y=0
      }
    }
    if(!this.clear(p.x,y,p.z,this.yaw)){
      let lo=0,hi=1
      for(let j=0;j<6;j++){
        const m=(lo+hi)*.5
        if(this.clear(p.x,p.y+(y-p.y)*m,p.z,this.yaw))lo=m
        else hi=m
      }
      y=p.y+(y-p.y)*lo
      this.impact=max(this.impact,abs(v.y))
      v.y=0;this.blocked=true
    }
    if(y<=WATER+.001)this.flooded=true
    if(y>=skyLimit){
      this.blocked=true;v.y=0
    }
    p.y=y
  }
  private lateral(dx:number,dz:number,da:number){
    const p=this.position,v=this.velocity
    if(da&&this.clear(p.x,p.y,p.z,this.yaw+da))this.yaw+=da
    if(!dx&&!dz)return
    const x=p.x+dx,z=p.z+dz
    if(this.clear(x,p.y,z,this.yaw)){
      p.x=x;p.z=z
      return
    }
    this.blocked=true
    // Preserve the tangential component when sliding along an arcade.
    if(this.clear(x,p.y,p.z,this.yaw))p.x=x
    else{this.impact=max(this.impact,abs(v.x));v.x=0}
    if(this.clear(p.x,p.y,z,this.yaw))p.z=z
    else{this.impact=max(this.impact,abs(v.z));v.z=0}
  }
  step(dt:number,input:Command){
    if(!(dt>0)||this.flooded)return
    const p=this.position,v=this.velocity,ox=p.x,oz=p.z
    this.age+=dt
    this.landed=this.blocked=false
    this.impact=0
    const lifting=this.landing?-1:clamp(input.lift,-1,1)
    this.rpm=clamp(this.rpm+dt*(this.abandoned?-.39:1.04),0,1)
    if(lifting>0&&this.rpm>.8&&!this.abandoned)this.grounded=false
    const down=this.grounded,driving=!down&&!this.landing&&!this.abandoned
    const s=sin(this.yaw),c=cos(this.yaw)
    const along=v.x*s+v.z*c,slip=v.x*c-v.z*s
    const cruise=smooth(5,32,this.speed),advance=smooth(1.8,19,along)
    const diagonal=driving?1/max(1,hypot(input.forward,input.side)):0
    const authority=smooth(.025,1.82,this.height)
    const pitchStick=input.forward*diagonal,bankStick=input.side*diagonal
    // Forward speed loads the disc. A flare briefly pitches farther back
    // than a sustained reverse command, so braking can finish in a hover.
    const targetPitch=pitchStick*authority*(pitchStick<0?.539+.222*advance:.689-.063*cruise)
    const targetBank=bankStick*authority*(.721+.113*cruise)
    // Critically damped tilt: keep the full stick angles and ease the
    // angular rates through press, release and reversal without bouncing.
    // Peak rate of a critically damped step is angle * response / e.
    const pitchResponse=down?9.6:6.08*controlRate
    const bankResponse=down?9.6:7.36*controlRate
    this.pitchRate+=dt*pitchResponse*(pitchResponse*(targetPitch-this.pitch)-2*this.pitchRate)
    this.rollRate+=dt*bankResponse*(bankResponse*(targetBank-this.roll)-2*this.rollRate)
    this.pitch+=this.pitchRate*dt
    this.roll+=this.rollRate*dt

    // Tail rotor input slews the fuselage at a hover. At speed the bank
    // and the airflow across the tail steer a wider, coordinated arc.
    const yaw=driving?clamp(input.yaw,-1,1)*smooth(.06,1.16,this.height):0
    const windVane=clamp(slip*.056,-.63,.63)*advance*(yaw?.32:1)
    const arc=-sin(this.roll)*(.982-.251*cruise)*advance
    const turn=driving?yaw*mix(1.615,.735,cruise)+arc+windVane:0
    this.turnDemand=damp(this.turnDemand,turn*controlRate,yaw?5.25:7.1,dt)
    this.turning=damp(this.turning,this.turnDemand,yaw?7.6:9.3,dt)
    const gravity=clamp(input.gravity??1,.3,1.7)
    const load=cos(this.pitch)*cos(this.roll)
    const drive=down||this.abandoned?0:1
    const spool=smooth(.74,1,this.rpm)
    this.collective=damp(this.collective,down?0:lifting*spool,lifting>0?3.82:lifting<0?5.1:3.6,dt)
    const push=drive*(13.97+7.54*this.collective)
    const wind=drive*smooth(.41,3.5,this.height)*.43
    const fwd=sin(this.pitch)*cos(this.roll)*push
    const side=-sin(this.roll)*push
    const flare=smooth(.03,.63,-this.pitch)*advance
    const drag=down?3.35:this.landing?2.46:.093+.00855*this.speed
    const cross=slip*(.35+.23*cruise)
    const brake=flare*(3.8+2.65*cruise)
    v.x+=dt*((fwd-brake)*s+(side-cross)*c+(input.wind?.x??0)*wind-v.x*drag)
    v.z+=dt*((fwd-brake)*c-(side-cross)*s+(input.wind?.z??0)*wind-v.z*drag)

    // Climb builds progressively off the pad. Tilt spends lift on travel.
    // A flare converts momentum into a short lift, then loses that assist.
    const collective=this.collective
    const thrust=-.48+(collective>0?10.43:8.05)*collective
    let vertical=thrust-(1-load)*(18.5+30.8*max(0,collective))+flare*4.8+advance*.48
    // Scale net climb after the disc tilt and flare. Reducing collective
    // itself would also cut forward thrust and force a dive in cruise.
    if(vertical>0)vertical*=controlRate
    if(this.landing)vertical=this.speed>1.2?0:-min(6.2,max(.66,this.height*1.58))
    if(vertical<0&&this.floor>WATER+.05)vertical=max(vertical,-max(.51,this.height*2.67))
    if(this.abandoned)vertical=-14
    v.y=down?0:damp(v.y,vertical*(vertical>0?1/Math.sqrt(gravity):Math.sqrt(gravity)),this.abandoned?1.12:this.landing?2.42:1.96,dt)
    this.scan()
    if(down&&this.speed>0){
      const x=p.x+v.x*dt,z=p.z+v.z*dt
      const y=landing(this.space,x,z,p.y,this.yaw,this.mode)
      if(v.lengthSq()<.125||y===undefined||abs(y+.017-p.y)>.096||!this.clear(x,y+.017,z,this.yaw))v.setScalar(0)
      else p.set(x,y+.017,z)
    }
    const n=max(1,Math.ceil((v.length()+abs(this.turning)*5.24)*dt/.152))
    for(let i=0;i<n;i++){
      this.vertical(v.y*dt/n)
      if(this.grounded||this.flooded)break
      this.lateral(v.x*dt/n,v.z*dt/n,this.turning*dt/n)
    }
    this.speed=hypot(v.x,v.z)
    const traveled=hypot(p.x-ox,p.z-oz)
    this.distance+=traveled
    this.crossed+=traveled
    this.airTime=this.grounded?0:this.airTime+dt
    this.floor=max(WATER,this.space.ground(p.x,p.z,p.y+.074,undefined,false).height)
    this.height=max(0,p.y-this.floor)
    this.high=max(this.high,p.y)
    this.thrust=damp(this.thrust,this.rpm*(this.grounded?.21:clamp(.5+.27*this.collective+.21*sat(this.speed/22),.12,1)),8,dt)
  }
}
