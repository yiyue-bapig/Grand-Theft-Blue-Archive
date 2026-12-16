import * as T from 'three'
import type {Cluster} from './geometry'

// The low-resolution mirror sees broad forms. Share all colour, UV,
// normal and position buffers with the original. Only the triangle list
// differs. Keep atlas cards, lettering and the land/water seam intact.
const grid=new Float32Array(64)
for(const k of [0,2,4,6,7,11,21,25,31,36,37,44,45,46,47,48,50])grid[k]=.28
grid[11]=.48
grid[21]=.22
grid[51]=.105
grid[18]=3.4

export function mirrorGeometry(c:Cluster){
  if(c.mesh instanceof T.InstancedMesh||c.tier===3)return
  const g=c.mesh.geometry
  const src=g.index!.array,pos=g.attributes.position.array,paint=g.attributes.paint.array,uv=g.attributes.uv
  if(src.length<1200)return
  const n=pos.length/3
  const map=new Uint16Array(n)
  // Fixed-size, direct-mapped hash. A collision evicts a candidate and
  // costs one potential simplification, never a false vertex match.
  const mask=(n<8192?4096:16384)-1
  const keys=new Float64Array(mask+1),ids=new Uint16Array(mask+1)
  for(let i=0;i<n;i++){
    const k=paint[i*4+3],step=grid[k],j=i*3
    map[i]=i
    if(!step||k===18&&uv.getX(i)<-4||pos[j+1]<-.25&&pos[j+1]>-3.25)continue
    const x=Math.round(pos[j]/step),y=Math.round(pos[j+1]/step),z=Math.round(pos[j+2]/step)
    const key=((x*65536+y)*65536+z)*64+k
    const slot=(Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791)^k)&mask
    if(ids[slot]&&keys[slot]===key)map[i]=ids[slot]-1
    else{keys[slot]=key;ids[slot]=i+1}
  }
  const tri=new Uint16Array(src.length)
  let total=0
  for(let j=0;j<src.length;j+=3){
    const a=map[src[j]],b=map[src[j+1]],d=map[src[j+2]]
    if(a===b||b===d||d===a)continue
    const k=paint[4*a+3]
    // Decorative petals and grass tufts sit on top of solid base layers.
    if(c.tier>0&&(k===15||k===16||k===35))continue
    tri[total++]=a;tri[total++]=b;tri[total++]=d
  }
  if(total>src.length*.88)return
  const coarse=new T.BufferGeometry()
  for(const name in g.attributes)coarse.setAttribute(name,g.attributes[name])
  coarse.setIndex(new T.BufferAttribute(tri.slice(0,total),1))
  coarse.boundingBox=g.boundingBox;coarse.boundingSphere=g.boundingSphere
  return coarse
}
