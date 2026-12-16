import * as T from 'three'
import type {Batch,Cluster,Level} from './geometry'

// Only group rigid, closed trim with the standard box UVs. All original
// faces are emitted first: builders may use their indices until city.commit.
const rigid=new Set([0,1,2,3,4,6,7,11,12,22,23,25,27,28,33,37,38,39,44,45,46,47,48,49,50])
const stride=9
const pending=new WeakMap<Batch,number[]>()
export function rememberBox(b:Batch,k:number,x:number,y:number,z:number,w:number,h:number,d:number,c:number,s:number){
  if(!rigid.has(k)||Math.min(w,h,d)<.009||Math.max(w,h,d)>6)return
  let row=pending.get(b)
  if(!row)pending.set(b,row=[])
  row.push(b.indexCount,x,y,z,w,h,d,c,s)
}

// One immutable instance set per profitable 48 m cell and visibility tier.
// Colour varies by instance. Dimensions preserve face-space grain orientation.
export function collectBoxes(data:Batch,tier:Level,mat:T.Material,group:T.Object3D,
  shadow:boolean,clusters:Cluster[]){
  const row=pending.get(data)
  if(!row)return
  pending.delete(data)
  const count=row.length/stride
  if(count<480)return
  const cube=new T.BoxGeometry(1,1,1).translate(0,.5,0)
  const colours=new Uint8Array(count*4),spans=new Float32Array(count*3)
  const mesh=new T.InstancedMesh(cube,mat,count)
  const matrix=new T.Matrix4()
  let src=0,dst=0
  for(let i=0;i<count;i++){
    const j=i*stride
    const start=row[j],x=row[j+1],y=row[j+2],z=row[j+3]
    const w=row[j+4],h=row[j+5],d=row[j+6],c=row[j+7],s=row[j+8]
    const at=4*data.index[start]
    colours.set(data.paint.subarray(at,at+4),i*4)
    spans[3*i]=w;spans[3*i+1]=h;spans[3*i+2]=d
    mesh.setMatrixAt(i,matrix.set(c*w,0,s*d,x, 0,h,0,y, -s*w,0,c*d,z, 0,0,0,1))
    if(start>src){
      data.index.copyWithin(dst,src,start)
      dst+=start-src
    }
    src=start+36
  }
  data.index.copyWithin(dst,src,data.indexCount)
  data.indexCount=dst+data.indexCount-src
  cube.setAttribute('paint',new T.InstancedBufferAttribute(colours,4,true))
  cube.setAttribute('boxSpan',new T.InstancedBufferAttribute(spans,3))
  mesh.computeBoundingBox()
  const bounds=mesh.boundingBox!.expandByScalar(.001)
  const sphere=mesh.boundingSphere=bounds.getBoundingSphere(new T.Sphere())
  mesh.castShadow=shadow&&tier===1
  mesh.receiveShadow=true
  mesh.name='分区装饰 · '+tier+' · '+count
  group.add(mesh)
  clusters.push({mesh,tier,center:sphere.center,radius:sphere.radius,wind:false,bounds})
}
