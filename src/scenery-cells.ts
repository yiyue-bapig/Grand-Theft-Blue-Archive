import * as T from 'three'
import type {Batch} from './geometry'
import {compact} from './build-mode'
import {CompactUV,type UVFormat} from './compact-uv'

// WebGL reserves index 0xffff for primitive restart. A cell can therefore
// contain 65535 vertices numbered 0..65534.
const capacity=65535
const bins=32

// The city builder owns tightly packed, untransformed Float32 positions.
// Compute the identical box-centred enclosing sphere in two linear passes
// without bounds recomputation, attribute getters or temporary vectors.
export function boundPositions(g:T.BufferGeometry,p:Float32Array){
  if(!p.length){g.computeBoundingBox();g.computeBoundingSphere();return}
  let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity
  for(let i=0;i<p.length;i+=3){
    const x=p[i],y=p[i+1],z=p[i+2]
    if(x<x0)x0=x;if(y<y0)y0=y;if(z<z0)z0=z
    if(x>x1)x1=x;if(y>y1)y1=y;if(z>z1)z1=z
  }
  finishBounds(g,p,x0,y0,z0,x1,y1,z1)
}
function finishBounds(g:T.BufferGeometry,p:Float32Array,x0:number,y0:number,z0:number,x1:number,y1:number,z1:number){
  const box=g.boundingBox=new T.Box3()
  box.min.set(x0,y0,z0);box.max.set(x1,y1,z1)
  const ball=g.boundingSphere=new T.Sphere()
  const c=box.getCenter(ball.center)
  let top=0
  for(let i=0;i<p.length;i+=3){
    const x=p[i]-c.x,y=p[i+1]-c.y,z=p[i+2]-c.z
    top=Math.max(top,x*x+y*y+z*z)
  }
  ball.radius=Math.sqrt(top)
}
const moving=new Uint8Array(256)
// Keep in sync with foliageOffset in shaders/foliage.glsl. Test all three
// corners since the vertex shader displaces each corner independently.
for(const kind of [9,15,16,31,32,35,36,42,43])moving[kind]=1

type Emit=(geometry:T.BufferGeometry,wind:boolean)=>void

// Reuse a single workspace through the city commit. All builder indices stay
// valid until this point, including ones used to edit previously emitted art.
export class SceneryCells {
  private order=new Uint32Array(0)
  private scratch=new Uint32Array(0)
  private local=new Uint32Array(0)
  private vertices=new Uint32Array(0)
  private histogram=new Uint32Array(bins)

  private readonly cache=new Uint32Array(16384)
  private readonly uv=compact?new CompactUV():undefined

  // Reuse only byte-identical vertices in a finished static batch. Hard
  // edges, UV seams and painted corners intentionally stay disconnected.
  // A cache collision costs a possible match, never a changed attribute.
  private weld(b:Batch){
    const table=this.cache
    table.fill(0)
    const ids=this.vertices,n=b.normal
    const pos=new Uint32Array(b.xyz.buffer,b.xyz.byteOffset,b.count*3)
    const uv=new Uint32Array(b.uv.buffer,b.uv.byteOffset,b.count*2)
    const paint=new Uint32Array(b.paint.buffer,b.paint.byteOffset,b.count)
    let merged=false
    for(let i=0;i<b.count;i++){
      const a=i*3
      const hash=Math.imul(pos[a]^Math.imul(pos[a+1],397)^Math.imul(pos[a+2],6637)^paint[i],0x9e3779b9)>>>18
      const v=table[hash]-1,d=v*3
      if(v>=0&&paint[v]===paint[i]&&pos[d]===pos[a]&&pos[d+1]===pos[a+1]&&pos[d+2]===pos[a+2]&&
        n[d]===n[a]&&n[d+1]===n[a+1]&&n[d+2]===n[a+2]&&uv[v*2]===uv[i*2]&&uv[v*2+1]===uv[i*2+1]){
        ids[i]=v
        merged=true
      }else{
        ids[i]=i
        table[hash]=i+1
      }
    }
    if(merged)for(let i=0;i<b.indexCount;i++)b.index[i]=ids[b.index[i]]
  }

  build(b:Batch,emit:Emit,skyline=false){
    const faces=b.indexCount/3
    if(!faces)return
    if(this.order.length<faces){
      this.order=new Uint32Array(faces)
      this.scratch=new Uint32Array(faces)
    }
    if(this.local.length<b.count){
      this.local=new Uint32Array(b.count)
      this.vertices=new Uint32Array(b.count)
    }
    if(!skyline)this.weld(b)
    const {order,scratch}=this,{index,paint}=b
    let still=0,wind=0
    for(let i=0;i<b.indexCount;i+=3){
      if(moving[paint[index[i]*4+3]]||moving[paint[index[i+1]*4+3]]||moving[paint[index[i+2]*4+3]])
        scratch[wind++]=i
      else order[still++]=i
    }
    if(wind)order.set(scratch.subarray(0,wind),still)
    const encoder=skyline?undefined:this.uv
    encoder?.prepare(b)
    const section=(start:number,end:number,moves:boolean)=>{
      if(!encoder)return this.partition(b,start,end,moves,emit,'float')
      const {mid,format}=encoder.divide(b,order,scratch,start,end)
      if(mid>start)this.partition(b,start,mid,moves,emit,format)
      if(mid<end)this.partition(b,mid,end,moves,emit,'float')
    }
    if(still)section(0,still,false)
    if(wind)section(still,faces,true)
  }

  private partition(b:Batch,start:number,end:number,wind:boolean,emit:Emit,format:UVFormat){
    const {order,local,vertices}=this
    let size=0
    // One-based map. Count the actual vertices of this subset, not its
    // index count: carved panels can share a large number of vertices.
    for(let i=start;i<end;i++){
      const offset=order[i]
      for(let j=offset;j<offset+3;j++){
        const v=b.index[j]
        if(!local[v]){
          vertices[size]=v
          local[v]=++size
        }
      }
    }
    if(size<=capacity){
      const whole=format==='float'&&start===0&&end*3===b.indexCount&&size===b.count&&size<capacity
      const g=whole?b.finish():this.pack(b,start,end,size,format)
      for(let i=0;i<size;i++)local[vertices[i]]=0
      if(wind){
        g.boundingBox!.expandByScalar(.6)
        g.boundingSphere!.radius+=.6
      }
      emit(g,wind)
      return
    }
    const mid=this.divide(b,start,end,size)
    this.partition(b,start,mid,wind,emit,format)
    this.partition(b,mid,end,wind,emit,format)
  }

  // Choose a cut on the longest axis with a small histogram. Aim for a
  // balanced number of final cells on either side, without sorting faces.
  private divide(b:Batch,start:number,end:number,size:number){
    const {xyz,index}=b,{vertices,local,histogram,order,scratch}=this
    let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity
    for(let i=0;i<size;i++){
      const v=vertices[i],j=v*3,x=xyz[j],y=xyz[j+1],z=xyz[j+2]
      local[v]=0
      if(x<x0)x0=x
      if(y<y0)y0=y
      if(z<z0)z0=z
      if(x>x1)x1=x
      if(y>y1)y1=y
      if(z>z1)z1=z
    }
    const dx=x1-x0,dy=y1-y0,dz=z1-z0
    const axis=dy>dx&&dy>dz?1:dz>dx?2:0
    const lo=axis===0?x0:axis===1?y0:z0,span=Math.max(dx,dy,dz)
    const cells=Math.ceil(size/capacity),share=Math.floor(cells/2)/cells
    const fallback=start+Math.floor((end-start)*share)
    if(span<1e-6)return fallback
    histogram.fill(0)
    const scale=bins/span
    for(let i=0;i<size;i++){
      const k=Math.floor((xyz[vertices[i]*3+axis]-lo)*scale)
      histogram[Math.min(bins-1,k)]++
    }
    const target=size*share
    let below=0,cut=0,error=Infinity
    for(let i=0;i<bins-1;i++){
      below+=histogram[i]
      const d=Math.abs(below-target)
      if(d<error){cut=i+1;error=d}
    }
    // Assign whole triangles by centroid. Within each child, preserve the
    // original order and winding, including geometry spanning the cut.
    const plane=3*(lo+cut/scale)
    let mid=start,right=0
    for(let i=start;i<end;i++){
      const t=order[i]
      const sum=xyz[index[t]*3+axis]+xyz[index[t+1]*3+axis]+xyz[index[t+2]*3+axis]
      if(sum<plane)order[mid++]=t
      else scratch[right++]=t
    }
    order.set(scratch.subarray(0,right),mid)
    // A few long beams, or coincident triangles, can make a spatial cut
    // nearly empty. Bound recursion and avoid tiny batches in that case.
    return Math.min(mid-start,right)<(end-start)*.1?fallback:mid
  }

  private pack(b:Batch,start:number,end:number,size:number,format:UVFormat){
    const {order,vertices,local}=this
    const index=new Uint16Array((end-start)*3)
    for(let i=start,d=0;i<end;i++){
      const s=order[i]
      index[d++]=local[b.index[s]]-1
      index[d++]=local[b.index[s+1]]-1
      index[d++]=local[b.index[s+2]]-1
    }
    const xyz=new Float32Array(size*3),normal=new Int8Array(size*3)
    const uv=format==='float'?new Float32Array(size*2):null,paint=new Uint8Array(size*4)
    const src=new Uint32Array(b.paint.buffer,b.paint.byteOffset,b.count)
    const dst=new Uint32Array(paint.buffer)
    let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity
    // Copy already quantized bytes verbatim. Passing them back through
    // Batch.point would quantize normals twice and could lose paint IDs.
    for(let i=0;i<size;i++){
      const v=vertices[i],s=v*3,d=i*3
      const x=b.xyz[s],y=b.xyz[s+1],z=b.xyz[s+2]
      xyz[d]=x;xyz[d+1]=y;xyz[d+2]=z
      if(x<x0)x0=x;if(y<y0)y0=y;if(z<z0)z0=z
      if(x>x1)x1=x;if(y>y1)y1=y;if(z>z1)z1=z
      normal[d]=b.normal[s];normal[d+1]=b.normal[s+1];normal[d+2]=b.normal[s+2]
      if(uv){uv[i*2]=b.uv[v*2];uv[i*2+1]=b.uv[v*2+1]}
      dst[i]=src[v]
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(xyz,3))
    g.setAttribute('normal',new T.BufferAttribute(normal,3,true))
    g.setAttribute('paint',new T.BufferAttribute(paint,4,true))
    g.setAttribute('uv',uv?new T.BufferAttribute(uv,2):this.uv!.encode(b,vertices,size,format))
    g.setIndex(new T.BufferAttribute(index,1))
    finishBounds(g,xyz,x0,y0,z0,x1,y1,z1)
    return g
  }
}
