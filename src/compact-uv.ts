import {BufferAttribute,DataUtils,Float16BufferAttribute} from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type {Batch,Cluster} from './geometry'

// WebGL2 converts both attribute formats to the shader's original vec2.
// Keep the original float coordinates until all procedural edits are done.
const special=1,wide=2,exact=4
export type UVFormat='float'|'half'|'unit'

// The input is already Float32. Round to the nearest binary16 value
// including subnormals, then check the actual decoded error below.
function half(bits:number,x:number){
  const magnitude=bits&0x7fffffff,sign=(bits>>>16)&0x8000
  if(magnitude<0x38800000)return sign|Math.round(Math.abs(x)*16777216)
  return sign|((magnitude-0x38000000+0x1000)>>>13)
}

export class CompactUV {
  private values=new Uint16Array(0)
  private flags=new Uint8Array(0)
  prepare(b:Batch){
    if(this.flags.length<b.count){
      this.flags=new Uint8Array(b.count)
      this.values=new Uint16Array(b.count*2)
    }
    const bits=new Uint32Array(b.uv.buffer,b.uv.byteOffset,b.count*2)
    for(let i=0;i<b.count;i++){
      const k=b.paint[i*4+3]
      // Calligraphy, lettering and the skyline use exact atlas coordinates
      // or negative material selectors. Do not requantize any of them.
      if(k===14||k===30||k===18){this.flags[i]=special|exact;continue}
      const error=k===42||k===43?.00008:k===16||k===51||k===13||k===32?.00012:
        k===2||k===6||k===21||k===46||k===50?.00049:.001
      let flags=0
      for(let j=i*2;j<i*2+2;j++){
        const x=b.uv[j]
        if(!(Math.abs(x)<=65504)){flags=special|exact;break}
        if(x<0||x>1)flags|=wide
        const h=this.values[j]=half(bits[j],x)
        const y=DataUtils.fromHalfFloat(h)
        if(Math.abs(y-x)>error||k===16&&j===i*2&&(x>1.99)!==(y>1.99))flags|=special
      }
      this.flags[i]=flags
    }
  }

  // A single outlier should not force an entire district's trim to use
  // full floats. Keep small groups intact to avoid tiny extra draw calls.
  divide(b:Batch,order:Uint32Array,scratch:Uint32Array,start:number,end:number){
    let all=0
    const flags=this.flags,index=b.index
    for(let i=start;i<end;i++){
      const j=order[i]
      all|=flags[index[j]]|flags[index[j+1]]|flags[index[j+2]]
    }
    if(!(all&(wide|exact)))return {mid:end,format:'unit' as const}
    if(!(all&special))return {mid:end,format:'half' as const}
    if(end-start<2048)return {mid:start,format:'float' as const}
    let mid=start,n=0
    for(let i=start;i<end;i++){
      const j=order[i]
      if((flags[index[j]]|flags[index[j+1]]|flags[index[j+2]])&special)scratch[n++]=j
      else order[mid++]=j
    }
    order.set(scratch.subarray(0,n),mid)
    return {mid:mid-start<2048?start:mid,format:'half' as const}
  }
  encode(b:Batch,vertices:Uint32Array,size:number,format:UVFormat){
    const unit=format==='unit'
    const attribute=unit?new BufferAttribute(new Uint16Array(size*2),2,true):
      new Float16BufferAttribute(size*2,2)
    const dst=attribute.array
    for(let i=0;i<size;i++){
      const v=vertices[i]*2
      dst[i*2]=unit?Math.round(b.uv[v]*65535):this.values[v]
      dst[i*2+1]=unit?Math.round(b.uv[v+1]*65535):this.values[v+1]
    }
    return attribute
  }
}

// Nearby small parts can share one draw, including mixed UV precisions.
// Keep each wind/shadow tier independent. Never widen a large batch just
// because a handful of vertices fit its index buffer.
export function joinPrecisionCells(cells:Cluster[]){
  const bins=cells.filter(c=>c.tier!==4&&c.mesh.geometry.attributes.position.count<=30000).map(c=>({
    parts:[c],n:c.mesh.geometry.attributes.position.count,bounds:c.mesh.geometry.boundingBox!.clone()
  })).sort((a,b)=>a.n-b.n)
  const merged=bins[0]?.bounds.clone()
  if(!merged)return
  for(let i=0;i<bins.length;i++){
    const a=bins[i],first=a.parts[0]
    if(a.n>12500)continue
    let pick=-1,score=Infinity
    for(let j=i+1;j<bins.length;j++){
      const b=bins[j],other=b.parts[0]
      if(first.tier!==other.tier||first.wind!==other.wind||a.n+b.n>32000)continue
      merged.copy(a.bounds).union(b.bounds)
      const {min,max}=merged
      const x=max.x-min.x,y=max.y-min.y,z=max.z-min.z
      if(x>64||z>64||y>52)continue
      const extra=x+y+z-(b.bounds.max.x-b.bounds.min.x+b.bounds.max.y-b.bounds.min.y+b.bounds.max.z-b.bounds.min.z)
      if(b.n>12500&&extra>10)continue
      const rank=extra+.4*(x+y+z)+Math.abs(b.n-a.n)*.0006
      if(rank<score){score=rank;pick=j}
    }
    if(pick===-1)continue
    const b=bins[pick]
    b.parts.push(...a.parts)
    b.n+=a.n;b.bounds.union(a.bounds)
    a.parts.length=0
  }
  const removed=new Set<Cluster>()
  for(const {parts} of bins){
    if(parts.length<2)continue
    const geometries=parts.map(c=>c.mesh.geometry)
    const format=geometries[0].attributes.uv
    const mixed=geometries.some(g=>g.attributes.uv.constructor!==format.constructor||g.attributes.uv.normalized!==format.normalized)
    if(mixed)for(const g of geometries){
      const uv=g.attributes.uv
      if(uv.array instanceof Float32Array)continue
      const data=new Float32Array(uv.count*2)
      for(let i=0;i<uv.count;i++){
        data[i*2]=uv.getX(i)
        data[i*2+1]=uv.getY(i)
      }
      g.setAttribute('uv',new BufferAttribute(data,2))
    }
    const first=parts[0],g=mergeGeometries(geometries)
    if(!g)continue
    // BufferGeometryUtils copies half-float bits into an ordinary Uint16
    // attribute. Restore its GPU type without touching those bit patterns.
    if(!mixed&&format instanceof Float16BufferAttribute)
      g.setAttribute('uv',new Float16BufferAttribute(g.attributes.uv.array,2))
    g.computeBoundingBox()
    g.computeBoundingSphere()
    if(first.wind){
      g.boundingBox!.expandByScalar(.6)
      g.boundingSphere!.radius+=.6
    }
    first.mesh.geometry=g
    first.center=g.boundingSphere!.center
    first.radius=g.boundingSphere!.radius
    for(let i=1;i<parts.length;i++){
      parts[i].mesh.removeFromParent()
      removed.add(parts[i])
    }
  }
  let count=0
  for(const c of cells)if(!removed.has(c))cells[count++]=c
  cells.length=count
}
