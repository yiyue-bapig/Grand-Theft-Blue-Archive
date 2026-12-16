import * as T from 'three'
import {Build,GeometrySet} from './geometry'
import type {City} from './city'
import type {DestructKind,DestructSite} from './destruct-api'
import type {Fragment} from './destruct-parts'
import {destructionModel} from './breakable-models'
import {cos,hypot,min,sin,TAU,vec} from './math'

export const maxTemporary=128
const hidden=new T.Matrix4().makeTranslation(0,-500,0)
const up=vec(0,1,0)
const scratch=new T.Matrix4()
const pale=new T.LineBasicMaterial({color:0xd6ffff,toneMapped:false})
const dark=new T.LineBasicMaterial({color:0x503121})
function cracks(kind:DestructKind){
  const glass=kind==='glass'
  const lines:number[]=[]
  for(const side of [-1,1]){
    const z=side*(glass?.026:.386)
    const x=glass?.092:0,y=glass?1.13:.401
    for(let j=0;j<8;j++){
      const a=j*TAU/8+.24
      let u=x,v=y
      for(let k=1;k<=4;k++){
        const angle=a+.245*sin(j*2.2+k*4.24)
        const l=glass?.139:.081
        const tx=u+cos(angle)*l,ty=v+sin(angle)*l
        lines.push(u,v,z,tx,ty,z)
        if(k===2)lines.push(tx,ty,z,tx+cos(a+1.17)*l,ty+sin(a+1.17)*l,z)
        u=tx;v=ty
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(lines,3))
  return geo
}
export type DisplaySlot={
  index:number
  home:T.Matrix4
  base?:T.Mesh
  crack?:T.LineSegments
}
// One draw for each intact model, even when the course places many identical
// crates. Reuse returned slots so repeated bookings do not grow the buffers.
export class Display{
  private slots:DisplaySlot[]=[]
  private solid:T.InstancedMesh
  private base?:T.BufferGeometry
  private cracks?:T.BufferGeometry
  private probe:T.Mesh
  private hits:T.Intersection[]=[]
  readonly parts:Fragment[]
  readonly model
  readonly radius:number
  constructor(private city:City,private group:T.Group,kind:DestructKind,n:number){
    const build=()=>new Build(new GeometrySet(city.space,city.studio.atlas,true))
    const g=build(),model=this.model=destructionModel(g,kind)
    this.radius=.5*hypot(model.w,model.h,model.d)
    if(model.base){
      const b=build()
      model.base(b)
      model.base(g)
      this.base=b.geo.get(0,0,0).finish()
    }
    this.parts=model.parts.map(part=>{
      const local=build()
      part.draw(local)
      part.draw(g.at(...part.at,part.yaw??0))
      return {...part,geo:local.geo.get(0,0,0).finish()}
    })
    const geo=g.geo.get(0,0,0).finish(),size=n+maxTemporary
    geo.setAttribute('boxSpan',new T.InstancedBufferAttribute(new Float32Array(size*3).fill(1),3))
    const mesh=this.solid=new T.InstancedMesh(geo,city.studio.scenery,size)
    this.probe=new T.Mesh(geo,city.studio.scenery)
    if(kind==='glass'||kind==='timber')this.cracks=cracks(kind)
    mesh.name='街景 · '+kind
    mesh.count=0
    // Slots may be reused in another district. Matrix uploads never require
    // a bounds recomputation or expose a hidden instance to the main camera.
    mesh.boundingSphere=new T.Sphere(vec(),405)
    mesh.castShadow=true
    mesh.receiveShadow=true
    this.group.add(mesh)
    city.studio.worldPass?.batch(mesh)
  }
  add(site:DestructSite){
    const slot={index:this.solid.count++,home:new T.Matrix4().makeRotationY(site.yaw).setPosition(site.x,site.y,site.z)}
    this.slots.push(slot)
    this.write(slot,slot.home)
    return slot
  }
  private write(slot:DisplaySlot,m:T.Matrix4){
    this.solid.setMatrixAt(slot.index,m)
    this.solid.instanceMatrix.needsUpdate=true
  }
  remove(slot:DisplaySlot){
    // Compact the instance range too. Returning to free play must not keep
    // submitting all of the hidden course geometry to the renderer.
    const last=this.slots.pop()!
    this.solid.count--
    if(last!==slot){
      this.solid.getMatrixAt(last.index,scratch)
      this.slots[slot.index]=last
      last.index=slot.index
      this.write(last,scratch)
    }
    slot.base?.removeFromParent()
    slot.crack?.removeFromParent()
  }
  set(slot:DisplaySlot,site:DestructSite,broken:boolean,damaged:boolean){
    this.write(slot,broken?hidden:slot.home)
    if(broken&&this.base&&!slot.base){
      slot.base=new T.Mesh(this.base,this.city.studio.scenery)
      slot.base.receiveShadow=true
      slot.base.applyMatrix4(slot.home)
      this.group.add(slot.base)
    }
    if(slot.base)slot.base.visible=broken
    if(damaged&&this.cracks&&!slot.crack){
      slot.crack=new T.LineSegments(this.cracks,site.kind==='glass'?pale:dark)
      slot.crack.applyMatrix4(slot.home)
      this.group.add(slot.crack)
    }
    if(slot.crack){
      slot.crack.visible=damaged&&!broken
      slot.crack.quaternion.setFromAxisAngle(up,site.yaw)
    }
  }
  shake(slot:DisplaySlot,radians:number){
    scratch.makeRotationX(radians).premultiply(slot.home)
    this.write(slot,scratch)
    slot.crack?.quaternion.setFromRotationMatrix(scratch)
  }
  pick(slot:DisplaySlot,ray:T.Raycaster){
    const mesh=this.probe
    mesh.matrixWorld.copy(slot.home)
    this.hits.length=0
    mesh.raycast(ray,this.hits)
    const before=ray.far
    for(const hit of this.hits)ray.far=min(ray.far,hit.distance)
    return ray.far<before
  }
}
