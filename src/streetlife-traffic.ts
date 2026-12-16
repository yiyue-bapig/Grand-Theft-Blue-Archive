import type {Vector3} from 'three'
import type {DriverView} from './contracts'
import type {Space} from './space'
import {abs,angle,clamp,cos,hypot,max,min,sin,smooth,vec} from './math'

interface Touch {last:number;cool:number;side:number}
interface Track {
  car:DriverView
  x:number;y:number;z:number;a:number
  dx:number;dy:number;dz:number;da:number
  width:number;length:number;radius:number
  frame:number
  still:number
  contacts:WeakMap<object,Touch>
}
export type ContactCue=(driver:DriverView,at:Vector3,strength:number,actor?:object)=>void

// Insert into every cell touched by a conservative square. A point query
// reads just one list, in simulation order, with no sorting or duplicates.
// Reuse the arrays when the same part of town is visited again.
export class StreetCells<T> {
  private readonly cells=new Map<number,T[]>()
  private readonly used:T[][]=[]
  private readonly empty:T[]=[]
  constructor(private readonly size:number){}
  clear(){
    for(const cell of this.used)cell.length=0
    this.used.length=0
  }
  add(value:T,x:number,z:number,r:number){
    // Keep exact boundary contacts despite rounding at negative cell edges.
    r+=1e-8
    const x0=Math.floor((x-r)/this.size),x1=Math.floor((x+r)/this.size)
    const z0=Math.floor((z-r)/this.size),z1=Math.floor((z+r)/this.size)
    for(let dx=0;dx<=x1-x0;dx++)for(let dz=0;dz<=z1-z0;dz++){
      const key=(x0+dx)*65536+z0+dz
      let cell=this.cells.get(key)
      if(!cell){cell=[];this.cells.set(key,cell)}
      if(!cell.length)this.used.push(cell)
      cell.push(value)
    }
  }
  atXZ(x:number,z:number){
    return this.cells.get(Math.floor(x/this.size)*65536+Math.floor(z/this.size))??this.empty
  }
  at(p:Vector3){return this.atXZ(p.x,p.z)}
}

const actorMargin=1.1
// The same shape cast applies to the rider, traffic and pedestrians. Use
// physics transforms, never the interpolated mesh or the speedometer.
export class TrafficContacts {
  private history=new WeakMap<DriverView,Track>()
  private sweeps:Track[]=[]
  private readonly moving=new StreetCells<Track>(8)
  readonly nearby=new StreetCells<DriverView>(24)
  private frame=0
  private clock=0
  private dt=1/60
  private next=vec()
  private start=vec()
  private owner?:Track
  private foundAt=vec()
  private nx=0
  private nz=0
  private relative=0
  private force=0
  dirX=0
  dirZ=0
  rolling(car:DriverView){
    // Idling, wheel spin against a wall and a queued car have the same
    // footprint as a parked vehicle. Do not push walkers sideways forever.
    return abs(car.speed)>.34&&(this.history.get(car)?.still??0)<.39
  }
  begin(cars:DriverView[],dt:number){
    this.dt=dt;this.clock+=dt;this.frame++
    this.sweeps.length=0
    this.moving.clear()
    this.nearby.clear()
    for(const car of cars){
      const {x,y,z}=car.pos
      if(car.body?.active===false||!Number.isFinite(x+y+z+car.yaw))continue
      // Avoidance also sees parked cars, bikes and boats. Speed can change
      // during a contact, so only the position is indexed here.
      this.nearby.add(car,x,z,18)
      if(car.kind==='boat'||car.body?.solid===false)continue
      let row=this.history.get(car)
      if(!row){
        const width=car.body?.hw??(car.kind==='cycle'?.22:.85)
        const length=car.body?.hd??(car.kind==='cycle'?.783:car.kind==='mini'?1.68:2.1)
        row={car,x,y,z,a:car.yaw,width,length,radius:hypot(width,length),frame:this.frame,
          dx:0,dy:0,dz:0,da:0,still:0,contacts:new WeakMap()}
        this.history.set(car,row)
        continue
      }
      row.dx=x-row.x;row.dy=y-row.y;row.dz=z-row.z
      row.da=car.yaw===row.a?0:angle(car.yaw-row.a)
      row.x=x;row.y=y;row.z=z;row.a=car.yaw
      row.still=row.frame===this.frame-1&&abs(row.dx)+abs(row.dz)+abs(row.da)<dt*.077?row.still+dt:0
      if(!row.dx&&!row.dz&&!row.da){row.frame=this.frame;continue}
      const travel=hypot(row.dx,row.dz)
      // If a car appeared, respawned or switched district, don't sweep a
      // phantom vehicle all the way between those two positions.
      const valid=row.frame===this.frame-1&&travel<dt*53+.09&&abs(row.dy)<.78&&abs(row.da)<.55
      row.frame=this.frame
      if(valid&&travel+abs(row.da)*row.radius>dt*.014){
        this.sweeps.push(row)
        // Include both ends of the sweep, all orientations of the corners
        // and the full displacement of a normally moving pedestrian.
        const reach=row.radius+.012+actorMargin+max(abs(row.dx),abs(row.dz))
        this.moving.add(row,x,z,reach)
      }
    }
  }
  private sweep(row:Track,p:Vector3,px:number,pz:number,r:number){
    const x=p.x-row.x,z=p.z-row.z
    const vx=row.dx-px,vz=row.dz-pz
    const reach=row.radius+r+.012
    if(abs(x)>reach+abs(vx)||abs(z)>reach+abs(vz)||abs(p.y-row.y)>.89)return
    // Bound corner travel as well as translation. A rotating bumper can
    // enter the capsule even if the vehicle centre barely translates.
    const samples=max(1,Math.ceil((hypot(vx,vz)+row.radius*abs(row.da))/.066))
    const w=row.width,h=row.length
    for(let j=0;j<=samples;j++){
      const back=(samples-j)/samples
      const u=x+vx*back,v=z+vz*back,a=row.a-back*row.da,c=cos(a),s=sin(a)
      const side=u*c-v*s,fwd=u*s+v*c
      if(abs(side)>w+r||abs(fwd)>h+r||abs(p.y-row.y+row.dy*back)>.77)continue
      const xx=clamp(side,-w,w),zz=clamp(fwd,-h,h)
      let nx=side-xx,nz=fwd-zz
      const d=hypot(nx,nz)
      if(d>r)continue
      if(d>.00001){nx/=d;nz/=d}
      else if(w-abs(side)<h-abs(fwd))nx=side<0?-1:1
      else nz=fwd<0?-1:1
      const normalX=c*nx+s*nz,normalZ=c*nz-s*nx
      // Velocity at the contact patch includes yaw about the chassis.
      const cx=(row.dx+row.da*(c*zz-s*xx))/this.dt
      const cz=(row.dz-row.da*(c*xx+s*zz))/this.dt
      const out=cx*normalX+cz*normalZ
      const speed=hypot(cx,cz)
      const closing=out-(px*normalX+pz*normalZ)/this.dt
      const slide=abs(cx*normalZ-cz*normalX)
      const impact=out>-.22&&speed>.56&&(closing>.36||slide>2.15&&closing>-.19)
      const force=impact?(.103+.897*smooth(.36,14,max(0,closing)+min(10,slide)*.109))*
        (row.car.kind==='cycle'?.65:1)*(.57+.43*abs(nz)):0
      if(!this.owner||force>this.force){
        this.owner=row
        this.foundAt.set(p.x-px*back,p.y,p.z-pz*back)
        this.force=force;this.relative=speed
        this.nx=normalX;this.nz=normalZ
      }
      break
    }
  }
  // Require walkable support along the whole escape path, not only at its
  // endpoint. This keeps wall corners, quay edges and short steps solid.
  private place(space:Space,p:Vector3,row:Track,x:number,z:number,r:number){
    const d=hypot(x-p.x,z-p.z),n=max(1,Math.ceil(d/.112))
    let y=p.y
    for(let k=1;k<=n;k++){
      const a=p.x+(x-p.x)*k/n,b=p.z+(z-p.z)*k/n
      const floor=space.ground(a,b,y+.24,undefined,false)
      if(!floor.body||floor.height<y-.31||floor.height< -3.03)return false
      y=floor.height
      if(space.obstacle(a,y+.218,b,r,1.35,row.car.body))return false
    }
    this.next.set(x,y,z)
    return true
  }
  private clearBody(space:Space,p:Vector3,row:Track,lock:Touch,r:number){
    const c=cos(row.a),s=sin(row.a),rx=p.x-row.x,rz=p.z-row.z
    const u=c*rx-s*rz,v=s*rx+c*rz,w=row.width,h=row.length
    const sx=this.start.x-row.x,sz=this.start.z-row.z
    const oldU=c*sx-s*sz,oldV=s*sx+c*sz
    const side=this.nx*c-this.nz*s,forward=this.nx*s+this.nz*c
    const frontal=abs(forward)>.56
    const sign=abs(u)>.038?Math.sign(u):side<0?-1:1
    if(!lock.side)lock.side=sign
    // Redirect a front contact along the bumper. Preserve that choice
    // between frames, so the actor doesn't flicker left/right at centre.
    const edge=frontal?(v<0?-1:1):sign
    const slide=clamp(this.relative*.53+.89,1.1,14.4)*this.dt
    const clearance=r+.012
    const move=(sideSign:number,distance:number)=>{
      const a=frontal?u+sideSign*distance:v+sideSign*distance
      const over=max(0,abs(a)-(frontal?w:h))
      const reach=(frontal?h:w)+Math.sqrt(max(0,clearance*clearance-over*over))
      const b=edge*(over>=clearance?abs(frontal?v:u):max(abs(frontal?v:u),reach))
      const e=frontal?a:b,f=frontal?b:a
      return this.place(space,this.start,row,row.x+c*e+s*f,row.z+c*f-s*e,r)
    }
    let free=move(lock.side,frontal?slide:0)
    if(!free&&frontal&&move(-lock.side,slide)){lock.side*=-1;free=true}
    if(!free)free=move(lock.side,0)
    // A wall immediately in front of the pedestrian may leave only one
    // opening along a corner. Pick the nearest accessible one.
    for(let d=.12;!free&&d<2.8;d+=.12){
      if(move(lock.side,d))free=true
      else if(move(-lock.side,d)){free=true;lock.side*=-1}
    }
    if(!free){
      // If the intended endpoint itself was across a bank or behind a
      // wall, slide from the last supported point parallel to the bumper.
      // Don't let the general minimum-distance push cross that boundary.
      for(const step of [0,.2,-.2,.48,-.48,.84,-.84]){
        for(const k of [lock.side,-lock.side]){
          const e=frontal?k*(w+clearance):oldU+step
          const f=frontal?oldV+step:k*(h+clearance)
          if(this.place(space,this.start,row,row.x+c*e+s*f,row.z+c*f-s*e,r)){
            free=true;lock.side=k;break
          }
        }
        if(free)break
      }
    }
    p.copy(free?this.next:this.start)
    const turn=frontal?lock.side*.88:0
    const x=this.nx+turn*c,z=this.nz-turn*s,l=max(.01,hypot(x,z))
    this.dirX=x/l;this.dirZ=z/l
  }
  // p already contains the character's intended endpoint. px and pz
  // describe just this simulation step's horizontal motion.
  resolve(space:Space,p:Vector3,px:number,pz:number,r:number,actor:object,cue:ContactCue,react=true){
    this.owner=undefined;this.force=0
    if(!this.sweeps.length)return 0
    const rows=r+max(abs(px),abs(pz))<=actorMargin?this.moving.at(p):this.sweeps
    for(const row of rows)this.sweep(row,p,px,pz,r)
    const row=this.owner as Track|undefined
    if(!row)return 0
    let lock=row.contacts.get(actor)
    if(!lock){
      lock={last:-10,cool:0,side:0}
      row.contacts.set(actor,lock)
    }
    const fresh=this.clock-lock.last>.285
    if(fresh)lock.side=0
    lock.last=this.clock
    this.start.set(p.x-px,p.y,p.z-pz)
    this.clearBody(space,p,row,lock,r)
    if(!react||!this.force||!fresh||this.clock<lock.cool)return 0
    lock.cool=this.clock+1.16
    cue(row.car,this.foundAt.clone(),this.force,actor)
    return this.force
  }
}
