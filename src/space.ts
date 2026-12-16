import { abs, clamp, cos, hypot, max, min, sin, type XZ, type Pt } from './math'
import type {Vector3} from 'three'

export type Substance='paving'|'wood'|'grass'|'road'|'metal'|'sand'|'tile'|'stone'|'carpet'
export type Feature='wall'|'ground'|'rail'|'prop'|'roof'|'stairs'|'tree'|'gate'|'vehicle'|'platform'
export type Cap=(x:number,z:number)=>number
export type Hit={ height:number, body:Body|null }
const cell=8, shift=1024
const key=(i:number,j:number)=>i*shift+j
const tile=(p:number)=>Math.floor(p/cell)
const tiny=1e-5
export class Body {
  c=1;s=0
  ex=0;ez=0
  active=true
  solid=true
  traceOnly=false
  // Detachable street fixtures can absorb a strike before wall separation.
  giveWay?:(nx:number,nz:number,closing:number,vx:number,vz:number,source?:Body)=>boolean
  // Cycles remain movable after the initial contact. The callback returns
  // the normal speed taken from the other vehicle, or -1 during a transfer.
  pushCycle?:(source:Body,nx:number,nz:number,depth:number,vx:number,vz:number,mass:number)=>number
  camera=true
  noClimb=false
  radius=0
  // Floor slopes and shapes are evaluated in world coordinates, not local.
  cap?:Cap
  tread?:number // Rise of each visible stair above the continuous walking surface.
  poly?:XZ[]
  name=''
  constructor(public x:number, public z:number,public hw:number,public hd:number,
    public bottom:number,public top:number,public yaw:number,
    public surface:Substance,public feature:Feature){
    this.c=cos(yaw);this.s=sin(yaw)
    this.ex=abs(this.c)*hw+abs(this.s)*hd
    this.ez=abs(this.s)*hw+abs(this.c)*hd
  }
  height(x:number,z:number){return this.cap?this.cap(x,z):this.top}
  contains(x:number,z:number,expand=0){
    const u=x-this.x,v=z-this.z
    if(abs(u)>this.ex+expand||abs(v)>this.ez+expand)return false
    if(this.radius)return u*u+v*v<=(this.radius+expand)**2
    if(this.poly){
      let j=this.poly.length-1, hit=false
      for(let i=0;i<this.poly.length;j=i++){
        const a=this.poly[i],b=this.poly[j]
        if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit
      }
      return hit
    }
    return abs(u*this.c-v*this.s)<=this.hw+expand+tiny&&abs(u*this.s+v*this.c)<=this.hd+expand+tiny
  }
  // Horizontal Minkowski separation between a round actor and a solid.
  separate(x:number,z:number,r:number,out:XZ){
    const u=x-this.x,v=z-this.z
    if(abs(u)>=this.ex+r||abs(v)>=this.ez+r)return false
    if(this.radius){
      const m=hypot(u,v)
      if(m>this.radius+r)return false
      out[0]=m>tiny?u*((this.radius+r)/m-1):r+this.radius
      out[1]=m>tiny?v*((this.radius+r)/m-1):0
      return true
    }
    if(this.poly){
      const inside=this.contains(x,z)
      let dist2=Infinity,nx=0,nz=0
      for(let i=0,j=this.poly.length-1;i<this.poly.length;j=i++){
        const a=this.poly[i],b=this.poly[j]
        const dx=b[0]-a[0],dz=b[1]-a[1]
        const t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1)
        const xx=x-a[0]-dx*t,zz=z-a[1]-dz*t
        const d=xx*xx+zz*zz
        if(d<dist2){nx=xx;nz=zz;dist2=d}
      }
      if(!inside&&dist2>=r*r)return false
      const k=(inside?-r:r)/Math.sqrt(max(tiny,dist2))-1
      out[0]=nx*k;out[1]=nz*k
      return true
    }
    const a=u*this.c-v*this.s,b=u*this.s+v*this.c
    let dx=a-clamp(a,-this.hw,this.hw),dz=b-clamp(b,-this.hd,this.hd)
    const l2=dx*dx+dz*dz
    if(l2>=r*r)return false
    if(l2>tiny){
      const f=r/Math.sqrt(l2)-1
      dx*=f;dz*=f
    }else if(this.hw-abs(a)<this.hd-abs(b)){
      dx=(a>=0?1:-1)*(this.hw-abs(a)+r);dz=0
    }else{
      dz=(b>=0?1:-1)*(this.hd-abs(b)+r);dx=0
    }
    out[0]=this.c*dx+this.s*dz;out[1]=this.c*dz-this.s*dx
    return true
  }
}

const none:Body[]=[]
// Preserve simulation order even after a moving car crosses a cell seam.
// Recheck identity and extent each tick for edits, save restores and spawns.
// Most ticks only touch the buckets of a handful of moving vehicles.
const reach=4,slack=.42
type Bounds={x0:number;x1:number;z0:number;z1:number;order:number}
class MobileGrid {
  private readonly cells=new Map<number,Body[]>()
  private readonly free:Body[][]=[]
  private readonly stored=new WeakMap<Body,Bounds>()
  private readonly order:Body[]=[]
  private size=-1
  start(all:Body[]){
    if(this.size!==all.length){this.size=-1;return}
    for(let i=0;i<all.length;i++){
      if(this.order[i]!==all[i]){this.size=-1;return}
      this.changed(all[i])
    }
  }
  changed(b:Body){
    if(this.size<0)return
    const a=this.stored.get(b)
    if(!a||this.order[a.order]!==b)return
    if(b.x-b.ex-reach>=a.x0*cell&&b.x+b.ex+reach<(a.x1+1)*cell&&
       b.z-b.ez-reach>=a.z0*cell&&b.z+b.ez+reach<(a.z1+1)*cell)return
    for(let u=a.x0;u<=a.x1;u++)for(let v=a.z0;v<=a.z1;v++){
      const id=key(u,v),row=this.cells.get(id)!
      const index=row.indexOf(b)
      for(let i=index+1;i<row.length;i++)row[i-1]=row[i]
      row.pop()
      if(!row.length){this.cells.delete(id);this.free.push(row)}
    }
    this.insert(b,a,true)
  }
  private insert(b:Body,a:Bounds,sorted:boolean){
    const ex=b.ex+slack+reach,ez=b.ez+slack+reach
    a.x0=tile(b.x-ex);a.x1=tile(b.x+ex)
    a.z0=tile(b.z-ez);a.z1=tile(b.z+ez)
    for(let u=a.x0;u<=a.x1;u++)for(let v=a.z0;v<=a.z1;v++){
      const id=key(u,v)
      let row=this.cells.get(id)
      if(!row){row=this.free.pop()??[];this.cells.set(id,row)}
      let at=row.length
      if(sorted)while(at&&this.stored.get(row[at-1])!.order>a.order){
        row[at]=row[at-1];at--
      }
      row[at]=b
    }
  }
  private build(all:Body[]){
    for(const list of this.cells.values()){list.length=0;this.free.push(list)}
    this.cells.clear()
    this.order.length=all.length
    for(let i=0;i<all.length;i++){
      const b=this.order[i]=all[i]
      let a=this.stored.get(b)
      if(!a)this.stored.set(b,a={x0:0,x1:0,z0:0,z1:0,order:0})
      a.order=i
      this.insert(b,a,false)
    }
    this.size=all.length
  }
  at(all:Body[],x:number,z:number){
    if(this.size!==all.length)this.build(all)
    return this.cells.get(key(tile(x),tile(z)))??none
  }
}
// A sloped floor can rise during the horizontal part of an airborne tick.
// If the feet started above that same profile, the contact belongs to the
// vertical solver, not to the nearest edge of the entire stair rectangle.
// Use one rule for both separation and landing, including adjoining slabs.
export type FloorSweep={start:Vector3;support:Body|null;step:number;takeoff:number}
function belowFeet(b:Body,top:number,limit:number,sweep?:FloorSweep){
  if(top<=limit+tiny)return true
  if(!sweep||top>sweep.start.y+sweep.step+tiny)return false
  const {start,support}=sweep
  // A curved roof is a single broad collider. After takeoff its next
  // tile can already be above the previous feet. Keep that contact in
  // the vertical solver only if we began above this same roof surface.
  // A player under an eave or beside a higher roof still hits its side.
  if(b.feature==='roof'&&b.cap)
    return b===support||b.contains(start.x,start.z)&&b.height(start.x,start.z)<=limit+tiny
  // The first riser and its landing may differ from the paving by a few
  // centimetres. Keep the walking clearance across this seam only. Walls,
  // railings, vehicles and storeys overhead retain their normal solids.
  if(b.feature==='stairs')return true
  if(b.feature==='platform'||b.feature==='ground'){
    if(support?.feature==='stairs'||top<=sweep.takeoff+tiny)return true
    // With individual treads, the capsule rim can meet the next riser
    // before its centre crosses it. Measure from the tread underneath,
    // never granting another whole step above the airborne feet.
    if(support&&(support.feature==='ground'||support.feature==='platform')&&
      top<=support.height(start.x,start.z)+sweep.step+tiny)return true
  }
  return b.feature==='ground'&&!!b.cap&&b.height(start.x,start.z)<=limit+tiny
}
export class Space {
  grid=new Map<number,Body[]>()
  all:Body[]=[]
  dynamic:Body[]=[]
  private readonly mobiles=new MobileGrid()
  private indexing=false
  // Only the coordinated movement phase uses buckets. Editing, loading
  // saves and ad hoc queries can freely replace or splice the live array.
  beginMotion(){
    this.indexing=this.dynamic.length>=12
    if(this.indexing)this.mobiles.start(this.dynamic)
  }
  endMotion(){this.indexing=false}
  relocated(b:Body){if(this.indexing)this.mobiles.changed(b)}
  mobileNear(x:number,z:number,r=0){
    return this.indexing&&r<=reach?this.mobiles.at(this.dynamic,x,z):this.dynamic
  }
  private readonly eyeStill:Body[]=[]
  private readonly eyeMoving:Body[]=[]
  private scratch:XZ=[0,0]
  private rim:XZ=[0,0]
  insert(b:Body){
    this.all.push(b)
    // Pad broad phase so a capsule only needs to consult one bucket.
    const x0=tile(b.x-b.ex-1.6), x1=tile(b.x+b.ex+1.6)
    const z0=tile(b.z-b.ez-1.6), z1=tile(b.z+b.ez+1.6)
    for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){
      const id=key(i,j)
      let arr=this.grid.get(id)
      if(!arr){arr=[];this.grid.set(id,arr)}
      arr.push(b)
    }
    return b
  }
  near(x:number,z:number){return this.grid.get(key(tile(x),tile(z)))??none}
  polygon(pts:XZ[],bottom:number,top:number,surface:Substance,feature:Feature='ground',cap?:Cap){
    const xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1])
    const x0=min(...xs),x1=max(...xs),z0=min(...zs),z1=max(...zs)
    const b=new Body((x0+x1)/2,(z0+z1)/2,(x1-x0)/2,(z1-z0)/2,bottom,top,0,surface,feature)
    b.poly=pts;b.cap=cap
    return this.insert(b)
  }
  ground(x:number,z:number,limit=1e4,ignore?:Body,mobile=true,sweep?:FloorSweep):Hit{
    let height=-20,body:Body|null=null
    const broad=sweep?sweep.start.y+sweep.step:limit
    const local=this.near(x,z)
    for(let pass=0;pass<(mobile?2:1);pass++){
      const arr=pass?this.mobileNear(x,z):local
      for(let i=0;i<arr.length;i++){
        const b=arr[i]
        if(!b.active||b===ignore||b.top<height||b.bottom>broad||!b.contains(x,z))continue
        const h=b.height(x,z)
        if(h>=height&&belowFeet(b,h,limit,sweep)){height=h;body=b}
      }
    }
    return {height,body}
  }
  ceiling(x:number,z:number,y:number,r=.17,ignore?:Body){
    let best=Infinity
    for(const b of this.near(x,z))if(b.active&&b.solid&&b!==ignore&&b.bottom>=y-.01&&b.bottom<best&&b.contains(x,z,r))best=b.bottom
    return best
  }
  obstacle(x:number,y:number,z:number,r:number,h:number,ignore?:Body,camera=false,source?:Body){
    for(let pass=0;pass<2;pass++){
      const arr=pass?this.mobileNear(x,z,r):this.near(x,z)
      for(let i=0;i<arr.length;i++){
        const b=arr[i]
        if(!b.active||!b.solid||b===ignore||b===source||camera&&!b.camera||b.bottom>=y+h||b.top<=y+.001)continue
        // Passing traffic is handled by raising the chase camera. It
        // must not collapse the camera arm to the vehicle on a crossing.
        if(camera&&ignore?.feature==='vehicle'&&b.feature==='vehicle')continue
        if(b.cap&&b.height(x,z)<=y+.001)continue
        if(b.separate(x,z,r,this.scratch))return b
      }
    }
    return null
  }
  move(pos:Vector3,dx:number,dz:number,r:number,h:number,step:number,ignore?:Body,sweep?:FloorSweep){
    pos.x+=dx;pos.z+=dz
    const y=pos.y
    let contact:Body|null=null
    for(let iter=0;iter<4;iter++){
      let changed=false
      for(let pass=0;pass<2;pass++){
        let arr=pass?this.mobileNear(pos.x,pos.z,r):this.near(pos.x,pos.z)
        for(let i=0;i<arr.length;i++){
          const b=arr[i]
          if(!b.active||!b.solid||b===ignore||b.bottom>=y+h||b.top<=y+step+tiny)continue
          if((b.cap||sweep)&&belowFeet(b,b.height(pos.x,pos.z),y+step,sweep))continue
          if(!b.separate(pos.x,pos.z,r,this.scratch))continue
          // A change in height can bring an eave or a rooftop post into
          // contact with the capsule rim. Resist further inward motion
          // without pushing out the whole previous horizontal overlap.
          if(sweep&&(b.feature==='roof'||b.feature==='prop'&&sweep.support?.feature==='roof')&&
            !b.contains(sweep.start.x,sweep.start.z)&&
            b.separate(sweep.start.x,sweep.start.z,r,this.rim)){
            const old=hypot(...this.rim),depth=hypot(...this.scratch)
            if(depth<=old+tiny)continue
            const fraction=(depth-old)/depth
            this.scratch[0]*=fraction;this.scratch[1]*=fraction
          }
          pos.x+=this.scratch[0];pos.z+=this.scratch[1]
          // An ejection may cross a bucket edge. Finish the remainder
          // of that pass in the canonical list, just as before.
          if(pass&&arr!==this.dynamic){i=this.dynamic.indexOf(b);arr=this.dynamic}
          changed=true;contact=b
        }
      }
      if(!changed)break
    }
    return contact
  }
  cameraDistance(at:Vector3,dir:Vector3,range:number,ignore?:Body,contact?:{body:Body|null}){
    if(contact)contact.body=null
    const end=range+.08
    if(end<=.16)return range
    // A camera boom traverses tens of samples in just one or two cells.
    // Filter each list once against the swept box. Retain the original
    // sampling order, cap tests and exact first contact at every 10 cm.
    const a=at.x+end*dir.x,b=at.y+end*dir.y,c=at.z+end*dir.z
    const x0=min(at.x,a)-.106,x1=max(at.x,a)+.106
    const z0=min(at.z,c)-.106,z1=max(at.z,c)+.106
    const y0=min(at.y,b)-.096,y1=max(at.y,b)+.096
    let last:Body[]|undefined
    for(let d=.16;d<end;d+=.1){
      const x=at.x+d*dir.x,y=at.y+d*dir.y,z=at.z+d*dir.z
      const local=this.near(x,z)
      if(last!==local){
        for(let pass=last?0:1;pass>=0;pass--){
          const list=pass?this.dynamic:local,out=pass?this.eyeMoving:this.eyeStill
          out.length=0
          for(let i=0;i<list.length;i++){
            const o=list[i]
            if(!o.active||(!o.solid&&!(contact&&o.traceOnly))||o===ignore||!o.camera||o.bottom>=y1||o.top<=y0||
              o.x+o.ex<x0||o.x-o.ex>x1||o.z+o.ez<z0||o.z-o.ez>z1||
              ignore?.feature==='vehicle'&&o.feature==='vehicle')continue
            out.push(o)
          }
        }
        last=local
      }
      const low=y-.095
      for(let pass=0;pass<2;pass++){
        const list=pass?this.eyeMoving:this.eyeStill
        for(let i=0;i<list.length;i++){
          const o=list[i]
          if(o.bottom>=low+.19||o.top<=low+.001||o.cap&&o.height(x,z)<=low+.001)continue
          if(o.separate(x,z,.105,this.scratch)){
            if(contact)contact.body=o
            return max(.14,d-.1)
          }
        }
      }
    }
    return range
  }
}
export interface Spot {
  name:string
  label:string
  pos:Pt
  heading:number
  zone:string
}
export const zones:Spot[]=[
  {name:'白虎公园',label:'白虎公园',pos:[-21,.072,-37.52],heading:Math.PI,zone:'中央广场'},
  {name:'玄武商会',label:'玄武商会',pos:[0,0,-76],heading:Math.PI,zone:'商会中庭'},
  {name:'西市长街',label:'西市长街',pos:[-77,0,-103],heading:-1.5,zone:'市集'},
  {name:'飞瀑水巷',label:'飞瀑水巷',pos:[94,0,-93],heading:2.82,zone:'山涧'},
  {name:'六和阁',label:'六和阁',pos:[139.64,0,-10],heading:Math.PI/2,zone:'玄龙门'},
  {name:'梅花园主楼',label:'梅花园主楼',pos:[-103,0,-12],heading:-2.36,zone:'梅花园'},
  {name:'炼丹术研究所',label:'炼丹术研究所',pos:[-124,0,110],heading:2.77,zone:'南埠'},
  {name:'竹林',label:'竹林',pos:[32,0,129],heading:1.83,zone:'昆仑山入口'},
  {name:'茶园',label:'茶园',pos:[-170,0,-115],heading:1.5,zone:'西岭'}
]
