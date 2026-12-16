import type {Body} from './space'
import {abs,clamp,damp,hypot,max,min,sat} from './math'

// Extra world-space velocity survives wheel steering. The rider still owns
// pedalling and braking, and a parked cycle can coast without either.
export class CycleImpact {
  vx=0
  vz=0
  spin=0
  lean=0
  fall=0
  bankSpeed=0
  moving=false
  cooldown=0
  source?:Body
  nx=0
  nz=0
  depth=0
  reset(){
    this.vx=this.vz=this.spin=this.lean=this.fall=this.bankSpeed=0
    this.moving=false
    this.release()
  }
  release(){
    this.source=undefined
    this.depth=0
  }
  contact(b:Body,rideSpeed:number,ridden:boolean,source:Body,nx:number,nz:number,depth:number,
          vx:number,vz:number,mass:number){
    const across=nx*b.c-nz*b.s,along=nx*b.s+nz*b.c
    // Measure the overlap along the common tangent. A centred push through
    // the frame has no turning arm. A wheel clip has a large one.
    const centre=(source.x-b.x)*nz-(source.z-b.z)*nx
    const span=abs(nz*source.s-nx*source.c)*source.hd+abs(nx*source.s+nz*source.c)*source.hw
    const width=abs(across)*b.hd+abs(along)*b.hw
    const lever=-clamp((max(-width,centre-span)+min(width,centre+span))*.5,-.74,.74)
    const relX=vx-this.vx-rideSpeed*b.s,relZ=vz-this.vz-rideSpeed*b.c
    const closing=relX*nx+relZ*nz-this.spin*lever
    if(depth>this.depth){
      this.depth=depth;this.source=source;this.nx=nx;this.nz=nz
    }
    this.moving=true
    if(closing<=0)return 0
    const weight=ridden?73:17,inertia=ridden?.265:.31
    const change=closing*(this.fall?1.01:1.095)/(1+weight/mass+lever*lever/inertia)
    const shear=clamp(relX*nz-relZ*nx,-change*.21,change*.21)
    this.vx+=nx*change+nz*shear
    this.vz+=nz*change-nx*shear
    const cap=ridden?10.5:19
    const factor=min(1,cap/max(.001,hypot(this.vx,this.vz)))
    this.vx*=factor;this.vz*=factor
    this.spin=clamp(this.spin+(change*lever-.21*shear)/inertia,ridden?-2.7:-5.9,ridden?2.7:5.9)
    const side=abs(across)>.1?-Math.sign(across):Math.sign(lever)||1
    if(!ridden&&!this.fall&&closing>3.1-1.45*abs(across)){
      this.fall=side
      this.bankSpeed=side*min(6.6,1.65+change*.42)
    }
    if(!this.fall)this.lean=clamp(this.lean+side*.054*change,-.34,.34)
    return change*weight/mass
  }
  slow(dt:number,ridden:boolean,roll:number){
    const down=!!this.fall&&abs(roll)>.95
    const speed=hypot(this.vx,this.vz)
    const drag=ridden?4.7:down?5.1:1.55
    const keep=speed>.001?max(0,1-dt*(drag/speed+(ridden?2.45:down?.88:.64))):0
    this.vx*=keep;this.vz*=keep
    this.spin=damp(this.spin,0,down?4.2:ridden?5:2.1,dt)
    this.lean=damp(this.lean,0,ridden?5.6:7,dt)
    if(abs(this.spin)<.025)this.spin=0
    if(abs(this.lean)<.003)this.lean=0
  }
  bank(roll:number,dt:number,idle=.096){
    if(!this.fall)return damp(roll,idle+this.lean,12,dt)
    const side=this.fall,limit=1.432
    if(abs(roll-side*limit)<.001&&this.bankSpeed===0)return side*limit
    this.bankSpeed+=side*(4.7+12*sat(roll*side))*dt
    const next=roll+dt*this.bankSpeed
    if(next*side<limit)return next
    this.bankSpeed=abs(this.bankSpeed)>.94?-this.bankSpeed*.18:0
    return side*limit
  }
}
