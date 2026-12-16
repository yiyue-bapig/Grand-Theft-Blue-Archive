import * as T from 'three'
import {compact,lite} from './build-mode'
import {cos,sin,TAU,random,tint} from './math'

// A seamless cut of short bent leaves. Red keeps the original weather
// field byte for byte, green carries the undergrowth. Mip filtering averages
// the sward to its local tone without a second sampler or a second ground.
export function turfNoise(){
  const wind=random(8843),rng=random(85311),data=new Uint8Array(256*256*2)
  for(let i=0;i<data.length;i+=2){
    data[i]=Math.floor(wind()*256)
    data[i+1]=87+46*rng()
  }
  for(let clump=0;clump<655;clump++){
    const x=rng()*256,z=rng()*256,angle=rng()*TAU
    const length=7+12*rng()
    for(let leaf=0;leaf<5;leaf++){
      const b=angle+(rng()-.5)*3.8,dx=cos(b),dz=sin(b)
      const reach=length*(.46+.65*rng()),bend=(rng()-.5)*.85
      const light=105+113*rng()
      for(let j=0;j<=reach;j++){
        const t=j/reach,r=j*bend*t,xx=x+dx*j-dz*r,zz=z+dz*j+dx*r
        const width=1.28-t*.89
        for(let side=-1;side<=1;side++){
          const u=Math.floor(xx-side*dz*width)&255,v=Math.floor(zz+side*dx*width)&255
          const k=(u+v*256)*2+1
          const tone=side===1?57+62*t:light*(.59+.63*t)
          data[k]=Math.min(255,.28*data[k]+.72*tone)
        }
      }
    }
  }
  return data
}

// The first run retains the original blades byte for byte. Fill the largest
// gaps between them on High. Both use the same transform, wind and terrain
// normal, including at a block edge. The preset only changes the index count.
const baseGroups=compact?9:lite?11:13
const fineGroups=compact?14:18
const baseCount=baseGroups*4*9
function bladePatch(){
  const rng=random(1738432)
  const centres:number[]=[]
  const pos:number[]=[],norm:number[]=[],paint:number[]=[],uv:number[]=[],idx:number[]=[]
  for(let i=0;i<fineGroups;i++){
    const a=i*2.399963,r=.411*Math.sqrt((i+.38)/baseGroups)
    let cx=cos(a)*r,cz=sin(a)*r
    if(i>=baseGroups){
      let best=0
      for(let j=0;j<60;j++){
        const b=j*2.399963+.73,rad=.433*Math.sqrt((j+.5)/60)
        const x=cos(b)*rad,z=sin(b)*rad
        let gap=Infinity
        for(let k=0;k<centres.length;k+=2)gap=Math.min(gap,(x-centres[k])**2+(z-centres[k+1])**2)
        if(gap>best){best=gap;cx=x;cz=z}
      }
    }
    centres.push(cx,cz)
    const rise=.112+.094*rng(),tone=.835+.161*rng()
    const lean=TAU*rng(),dx=cos(lean),dz=sin(lean)
    for(let k=0;k<4;k++){
      const b=a+k*2.4+rng()*.64,u=cos(b),v=sin(b)
      const offset=.018+.064*rng(),x=cx+u*offset,z=cz+v*offset
      const h=rise*(.63+.62*rng()),w=.0075+.0085*rng(),bow=.16+.66*rng()
      const tx=(.35*dx+u*bow)*h,tz=(.35*dz+v*bow)*h
      const sw=sin(b+.38),cw=cos(b+.38),base=pos.length/3
      const color=tint(0xf5ffd3,tone)
      const point=(side:number,t:number,arc:number,light:number)=>{
        pos.push(x+tx*arc-sw*w*side,h*t-.017,z+tz*arc+cw*w*side)
        norm.push(.23*u+.11*side,1,.23*v-.11*side)
        const c=tint(color,light)
        paint.push(c>>>16,(c>>>8)&255,c&255,52)
        uv.push(x,z)
      }
      point(-1,0,0,.72);point(1,0,0,.77)
      point(-.68,.58,.36,.982);point(.68,.58,.36,.921)
      point(0,1,1,1.122)
      idx.push(base,base+1,base+2,base+1,base+3,base+2,base+2,base+3,base+4)
    }
  }
  return {
    position:new T.Float32BufferAttribute(pos,3),
    normal:new T.Float32BufferAttribute(norm,3),
    paint:new T.Uint8BufferAttribute(paint,4,true),
    uv:new T.Float32BufferAttribute(uv,2),
    index:new T.Uint16BufferAttribute(idx,1)
  }
}

type Tile={matrices:number[],tones:number[]}
export class LawnBlades{
  readonly root=new T.Group()
  private tiles=new Map<number,Tile>()
  private blocks:T.InstancedMesh[]=[]
  private transform=new T.Matrix4()
  private sight=new T.Frustum()
  private nearest=new T.Vector3()
  plant(x:number,y:number,z:number,dx:number,dz:number,angle:number,spread:number,height:number,tint:number){
    const cell=Math.floor(x/12)*1024+Math.floor(z/12)
    let tile=this.tiles.get(cell)
    if(!tile)this.tiles.set(cell,tile={matrices:[],tones:[]})
    const c=cos(angle)*spread,s=sin(angle)*spread
    this.transform.set(c,0,s,x, c*dx-s*dz,height,s*dx+c*dz,y, -s,0,c,z, 0,0,0,1)
      .toArray(tile.matrices,tile.matrices.length)
    tile.tones.push(tint>>>16,(tint>>>8)&255,tint&255)
  }
  install(scene:T.Scene,mat:T.Material){
    this.root.name='草坪 · 弯叶'
    this.root.visible=false
    const patch=bladePatch()
    for(const {matrices,tones} of this.tiles.values()){
      const geo=new T.BufferGeometry()
      geo.setIndex(patch.index)
      geo.setDrawRange(0,baseCount)
      geo.setAttribute('position',patch.position)
      geo.setAttribute('normal',patch.normal)
      geo.setAttribute('paint',patch.paint)
      geo.setAttribute('uv',patch.uv)
      // Use the existing instance layout; this slot holds the local
      // pigment instead of the three dimensions of an architectural trim.
      geo.setAttribute('boxSpan',new T.InstancedBufferAttribute(new Uint8Array(tones),3,true))
      const block=new T.InstancedMesh(geo,mat,tones.length/3)
      block.instanceMatrix.array.set(matrices)
      block.receiveShadow=true
      block.computeBoundingBox()
      block.boundingSphere=block.boundingBox!.expandByScalar(.48).getBoundingSphere(new T.Sphere())
      block.matrixAutoUpdate=block.matrixWorldAutoUpdate=false
      this.blocks.push(block)
      this.root.add(block)
    }
    this.tiles.clear()
    scene.add(this.root)
  }
  present(camera:T.Camera,quality:number,zoom:number){
    const reach=(quality===2?(compact?42:47):22+4*quality)*Math.min(1.48,zoom)
    this.sight.setFromProjectionMatrix(this.transform.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    this.show(camera.position,reach,this.sight,quality===2)
    return reach
  }
  show(eye:T.Vector3,range:number,sight?:T.Frustum,fine=false){
    this.root.visible=true
    for(const block of this.blocks){
      // Test the swept box, not the centre of a twelve metre tile. The
      // shader still shrinks each leaf independently about its own root.
      const b=block.boundingBox!
      block.visible=eye.distanceToSquared(b.clampPoint(eye,this.nearest))<range*range&&(!sight||sight.intersectsBox(b))
      if(block.visible)block.geometry.drawRange.count=fine?block.geometry.index!.count:baseCount
    }
  }
}
