import type {SkinnedMesh} from 'three'
import {abs,clamp,cos,damp,max,min,mix,sin,smooth,PI} from './math'
import type {Space,Body} from './space'
import type {Plant} from './student-rig-solve'

// Different bearing and timing for the two school uniforms, the attendants
// and the counter staff. The fixed hand (satchel, case, spoon) has its own IK.
export const bearing=[
  {bounce:1.04,twist:1.12,spread:1.10,arc:1.06,raise:1.05,drop:.006,carriage:.024},
  {bounce:.91,twist:.92,spread:.94,arc:.92,raise:.94,drop:.011,carriage:.012},
  {bounce:.82,twist:.74,spread:.79,arc:.91,raise:.87,drop:0,carriage:-.018},
  {bounce:1,twist:1.03,spread:1,arc:1.12,raise:1,drop:.008,carriage:.02}
]

// Heading follows the path gradually. A pedestrian moving around something
// can take a sideways or reverse step before her shoulders have caught up.
export class Travel {
  forward=1
  across=0
  // Air and fabric lag the shoulders. The second link lags the first.
  carry=0
  follow=0
  lean=0
  bank=0
  stop=1
  start=0
  heel=0
  speed=0
  moving=false
  private x=0
  private z=0
  advance(dt:number,dx:number,dz:number,heading:number,speed:number,turn:number,lean:number,seat:number){
    if(dt===0)return
    const d=Math.hypot(dx,dz)
    if(!(dt>0&&dt<=.18&&d<.7)||seat>.02){
      this.speed=speed
      this.moving=false
      this.forward=1
      this.across=this.lean=this.bank=this.x=this.z=0
      this.stop=1
      this.start=+!!(speed>.1&&seat<.02)
      this.heel=this.carry=this.follow=0
      return
    }
    const c=cos(heading),s=sin(heading),advance=dx*s+dz*c,lateral=dx*c-dz*s
    const go=d>dt*.078&&speed>.04
    this.start=clamp(this.start+(go||speed>.122?6.7:-5)*dt,0,1)
    if(go){
      const k=this.moving?13.3:26
      this.forward=damp(this.forward,advance/d,k,dt)
      this.across=damp(this.across,lateral/d,k,dt)
      this.stop=0
    }else this.stop=min(1,this.stop+dt*2.74)
    this.moving=go
    // The same world-space displacement yields the same impulse even on
    // a sparsely sampled actor. Bound the velocity before differencing it.
    const vx=clamp(dx/dt,-4.6,4.6),vz=clamp(dz/dt,-4.6,4.6)
    const dvx=vx-this.x,dvz=vz-this.z
    this.x=damp(this.x,vx,8,dt)
    this.z=damp(this.z,vz,8,dt)
    this.lean=damp(this.lean,clamp((dvx*s+dvz*c)*.091+.007*lean,-.215,.189),14,dt)
    this.bank=damp(this.bank,clamp(-(dvx*c-dvz*s)*.087-turn*.014,-.162,.162),12,dt)
    this.carry=damp(this.carry,-.58*this.lean+.077*abs(this.bank),13,dt)
    this.follow=damp(this.follow,this.carry,8.3,dt)
    this.heel=damp(this.heel,clamp((this.speed-speed)*.78,0,.24),14,dt)
    this.speed=speed
  }
}

// On a stop the lifted shoe lands and the load-bearing shoe closes.
// Cache both ankle arcs before foot roll
// and floor fitting so solving the same instant twice is idempotent.
export class ClosingStep {
  private x=0
  private y=0
  private z=0
  private yaw=0
  private pitch=0
  private support=false
  private pending=false
  step(foot:Plant,phase:number,stance:number,stop:number,enabled:boolean,s:number,width:number,z:number){
    const a=foot.ankle
    if(!enabled){this.pending=false;return}
    if(stop===0){
      this.x=a.x;this.y=a.y;this.z=a.z
      this.pitch=foot.pitch;this.yaw=foot.yaw
      this.support=phase<stance
      this.pending=true
    }else if(this.pending&&stop<1){
      const t=this.support?smooth(.37,.98,stop):smooth(0,.58,stop)
      const arc=sin(t*PI)
      const lift=min(.033,Math.hypot(this.x-s*width,this.z-z)*.16)
      a.set(mix(this.x,s*width,t)+s*.012*arc,this.y*(1-t)+lift*arc,mix(this.z,z,t))
      foot.yaw=mix(this.yaw,s*.133,t)
      foot.pitch=mix(this.pitch,0,t)
    }else this.pending=false
  }
}

function surface(space:Space,x:number,z:number,y:number,limit:number){
  let best:Body|undefined,h=y-limit
  for(const b of space.near(x,z)){
    if(!b.active||b.top<h||b.bottom>y+limit||
       b.feature!=='ground'&&b.feature!=='platform'&&b.feature!=='stairs'&&b.feature!=='roof'||
       !b.contains(x,z))continue
    const height=b.height(x,z)
    if(height>=h&&height<=y+limit){h=height;best=b}
  }
  return best
}

// The movement capsule follows continuous ramps. The shoe lands on the
// visible tread, or follows the actual ramp tangent for a continuous slope.
// Sample only the local walking level; higher floors and props never pull
// an ankle away from the hips. The centre's trim is also used by both feet.
export class Footing {
  distance=Infinity
  weight=0
  private space?:Space
  private center=0
  private dx=0
  private dz=0
  constructor(private mesh:SkinnedMesh,space?:Space){
    if(space?.near)this.space=space
  }
  begin(amount:number){
    const {space,mesh:m}=this
    this.weight=space&&amount>0?amount*(1-smooth(14,24,this.distance)):0
    if(!this.weight||!space)return
    const {x,y,z}=m.position,b=surface(space,x,z,y,.114)
    if(!b){this.weight=0;return}
    this.center=b.height(x,z)
    this.dx=cos(m.rotation.y)*m.scale.z;this.dz=sin(m.rotation.y)*m.scale.z
  }
  adjust(shoe:Plant,flight:number,travelX:number,travelZ:number,contactX:number,contactZ:number){
    if(!this.weight)return
    const space=this.space!,m=this.mesh,center=this.center
    // Sample the sole centre *before* the pivot from heel to toe. The
    // ankle itself can cross a riser even when the shoe has not moved.
    const a=shoe.ankle,x=m.position.x+contactX*this.dx+contactZ*this.dz
    const z=m.position.z+contactZ*this.dx-contactX*this.dz
    const b=surface(space,x,z,center,.298)
    if(!b)return
    const y=b.height(x,z),rise=b.tread
    if(!b.cap&&!rise&&y===center)return
    const sole=this.weight/m.scale.y
    let top=rise?b.top-Math.floor((b.top-y)/rise+.00001)*rise:y
    if(rise){
      // Predict both ends of this stride on the continuous walking
      // surface. Lifting between the two treads rather than following
      // each intermediate tread keeps the pelvis from jolting.
      if(flight>0&&flight<1){
        const tx=travelX*this.dx+travelZ*this.dz,tz=travelZ*this.dx-travelX*this.dz
        const u=smooth(0,1,flight)
        const dy=clamp((b.height(x+tx*.1,z+tz*.1)-y)*10,-.8,.8)
        const start=b.top-Math.floor((b.top-y+dy*u)/rise+.00001)*rise
        const end=b.top-Math.floor((b.top-y-dy*(1-u))/rise+.00001)*rise
        const arc=sin(PI*flight)**2
        top=mix(start,end,dy>0?smooth(0,.89,flight):smooth(.11,1,flight))
        top+=arc*min(rise*.74,abs(dy)*.39)
      }
    }else if(b.cap){
      const heading=m.rotation.y+shoe.yaw,c=cos(heading),s=sin(heading)
      const dz=clamp((b.height(x+s*.054,z+c*.054)-y)/.054,-.51,.51)
      const dx=clamp((b.height(x+c*.054,z-s*.054)-y)/.054,-.4,.4)
      const contact=1-.75*sin(PI*flight)**2
      shoe.pitch-=Math.atan(dz)*this.weight*contact
      shoe.bank=Math.atan(dx)*this.weight*contact
      top+=.035*(dz*dz+dx*dx)*contact
    }
    a.y+=clamp(top-center,-.283,.319)*sole
  }
}
