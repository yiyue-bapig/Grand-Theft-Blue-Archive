import {Box3,DynamicDrawUsage,InstancedMesh,Matrix4,type Frustum} from 'three'
import type {SolidOcclusion} from './solid-occlusion'

// A city-wide instance list may span both banks of the lake. Keep all
// simulation slots intact and submit the visible subset in slot order.
// Only for rigid batches with no other varying per-instance attributes.
const transform=new Matrix4()

// Three can visit the shadow list and the following colour list under
// the same upload serial. Separate their buffers. The simulation's full
// buffer also stays available for portal and whole-island passes.
class Stream {
  readonly mesh:InstancedMesh
  private readonly ids:Int32Array
  private version=-1
  constructor(m:InstancedMesh){
    const size=m.instanceMatrix.count
    this.ids=new Int32Array(size)
    const draw=this.mesh=new InstancedMesh(m.geometry,m.material,size)
    draw.instanceMatrix.setUsage(DynamicDrawUsage)
    draw.name=m.name
    draw.visible=draw.frustumCulled=draw.matrixAutoUpdate=draw.matrixWorldAutoUpdate=false
    draw.boundingSphere=m.boundingSphere
    m.add(draw)
  }
  show(m:InstancedMesh,items:Int32Array,count:number){
    const draw=this.mesh,src=m.instanceMatrix
    draw.layers.mask=m.layers.mask
    draw.visible=true
    draw.matrixWorld.copy(m.matrixWorld)
    draw.material=m.material
    draw.receiveShadow=m.receiveShadow
    draw.castShadow=m.castShadow
    let changed=this.version!==src.version||draw.count!==count
    for(let j=0;j<count&&!changed;j++)if(this.ids[j]!==items[j])changed=true
    if(!changed)return
    this.version=src.version
    draw.count=count
    const output=draw.instanceMatrix.array,full=src.array
    for(let i=0;i<count;i++){
      const index=this.ids[i]=items[i]
      for(let j=0;j<16;j++)output[i*16+j]=full[index*16+j]
    }
    draw.instanceMatrix.needsUpdate=true
  }
  dispose(){this.mesh.removeFromParent();this.mesh.dispose()}
}

export class InstanceWindow {
  private readonly shape:Box3
  private readonly basis=new Matrix4()
  private readonly boxes:Box3[]=[]
  private readonly items:Int32Array
  private colour?:Stream
  private depth?:Stream
  private focus?:Stream
  private middle?:Stream
  private version=-1
  private count=0
  private mask=0
  constructor(private readonly mesh:InstancedMesh){
    const geo=mesh.geometry
    if(!geo.boundingBox)geo.computeBoundingBox()
    this.shape=geo.boundingBox!.clone().expandByScalar(.12)
    this.items=new Int32Array(mesh.instanceMatrix.count)
  }
  private update(){
    const m=this.mesh
    if(this.version===m.instanceMatrix.version&&this.count===m.count&&this.basis.equals(m.matrixWorld))return
    this.version=m.instanceMatrix.version
    this.basis.copy(m.matrixWorld)
    this.count=m.count
    for(let i=0;i<m.count;i++){
      m.getMatrixAt(i,transform)
      transform.premultiply(this.basis)
      const box=this.boxes[i]??=new Box3()
      box.copy(this.shape).applyMatrix4(transform)
    }
  }
  crop(view:Frustum,clip:number,walls?:Pick<SolidOcclusion,'hidden'>,shadow=false,focus=false,middle=false){
    const m=this.mesh
    if(!m.visible||!m.layers.mask||!m.count||shadow&&!m.castShadow||!m.parent||this.mask)return
    this.update()
    let n=0
    for(let i=0;i<this.count;i++){
      const b=this.boxes[i]
      if(b.max.y<clip||!view.intersectsBox(b)||walls?.hidden(b))continue
      this.items[n++]=i
    }
    if(n===this.count)return
    if(n){
      const stream=middle?(this.middle??=new Stream(m)):focus?(this.focus??=new Stream(m)):shadow?(this.depth??=new Stream(m)):(this.colour??=new Stream(m))
      stream.show(m,this.items,n)
    }
    this.mask=m.layers.mask
    m.layers.mask=0
  }
  restore(){
    if(!this.mask)return
    this.mesh.layers.mask=this.mask
    if(this.depth)this.depth.mesh.visible=false
    if(this.focus)this.focus.mesh.visible=false
    if(this.middle)this.middle.mesh.visible=false
    if(this.colour)this.colour.mesh.visible=false
    this.mask=0
  }
  dispose(){this.restore();this.colour?.dispose();this.depth?.dispose();this.focus?.dispose();this.middle?.dispose()}
}
