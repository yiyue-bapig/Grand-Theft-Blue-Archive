import * as T from 'three'
import type {City} from './city'
import type {Car} from './motors-chassis'
import type {Flakes} from './vehicle-damage-draw'
import {hoodBit,trimTemplate} from './vehicle-wear'
import {abs,cos,max,min,random,sin,smooth,vec} from './math'
import {recoveryFor} from './world-recovery'

type Loose={car:Car;bit:number;mesh:T.Mesh;half:T.Vector3;v:T.Vector3;spin:T.Vector3;age:number;still:boolean}
type Shard={car:Car;bit:number;p:T.Vector3;v:T.Vector3;size:number;seed:number;age:number;floor:number}

// An ejected part copies just its own triangles. All channels, including
// the current paint, plate UV and dented normals come from this instance.
// Its little private geometry can be released without touching shared buffers.
function extract(node:T.Mesh,bit:number){
  const source=node.geometry as T.BufferGeometry
  const spec=trimTemplate(source)
  // 车门本身是独立铰接件。使用裁过的索引，撞掉的后视镜不再随门重复飞出。
  const door=bit===256||bit===512
  if(!door&&(!spec||!(spec.panelMask&bit)))return
  const index=door?source.index!:spec!.index
  if(!index)return
  const patches=door?[{bit,from:0,end:min(index.count,source.drawRange.count)}]:spec!.patches
  let count=0
  for(const p of patches)if(p.bit===bit)count+=p.end-p.from
  const geo=new T.BufferGeometry()
  for(const key of ['position','normal','paint','uv']){
    const a=source.getAttribute(key) as T.BufferAttribute,n=a.itemSize
    const dest=key==='paint'?new Uint8Array(count*n):key==='normal'?new Int8Array(count*n):new Float32Array(count*n)
    let pos=0
    for(const p of patches){
      if(p.bit!==bit)continue
      for(let j=p.from;j<p.end;j++){
        const offset=index.array[j]*n
        for(let k=0;k<n;k++)dest[pos++]=a.array[offset+k]
      }
    }
    geo.setAttribute(key,new T.BufferAttribute(dest,n,a.normalized))
  }
  geo.computeBoundingBox()
  const half=geo.boundingBox!.getSize(vec()).multiplyScalar(.5)
  const centre=geo.boundingBox!.getCenter(vec())
  geo.translate(-centre.x,-centre.y,-centre.z)
  node.updateWorldMatrix(true,false)
  centre.applyMatrix4(node.matrixWorld)
  return {geo,centre,half}
}

export class TrimDebris{
  private loose:Loose[]=[]
  private glass:Shard[]=[]
  constructor(private city:City,private group:T.Group,private flakes:Flakes){}
  private drop(i:number){
    const {car,mesh}=this.loose[i]
    recoveryFor(this.city).panel(car,false)
    mesh.removeFromParent()
    mesh.geometry.dispose()
    this.loose.splice(i,1)
  }
  clear(){
    while(this.loose.length)this.drop(this.loose.length-1)
    this.glass.length=0
  }
  release(car:Car,mask:number){
    const root=car.rig.root,low=this.city.studio.quality===0
    const rng=random((root.id*311+car.wear.revision*17)|0)
    for(let bit=1;bit<=hoodBit;bit=bit===8?256:bit*2){
      if(!(mask&bit))continue
      const door=bit===256||bit===512,hood=bit===hoodBit
      const blade=car.wear.tracked&&bit===4
      const name=blade?'液压铲斗':bit===1||bit===256?'驾驶侧车门':bit===2||bit===512?'副驾侧车门':'车身与内饰'
      let node=root.getObjectByName(name) as T.Mesh|undefined
      let patch=node&&extract(node,bit)
      if(!patch&&bit<4){
        node=root.getObjectByName('车身与内饰') as T.Mesh|undefined
        patch=node&&extract(node,bit)
      }
      if(!node||!patch)continue
      if(this.loose.length>=(low?4:8)){
        const policy=recoveryFor(this.city)
        const first=this.loose.findIndex(o=>!policy.inView(o.mesh.position,1.6))
        if(first<0){patch.geo.dispose();continue}
        this.drop(first)
      }
      const mesh=new T.Mesh(patch.geo,this.city.studio.scenery)
      mesh.name=blade?'脱落的铲斗':hood?'脱落的引擎盖':door?'脱落的车门':bit<4?'脱落的后视镜':'脱落的保险杠'
      mesh.position.copy(patch.centre)
      mesh.rotation.order='YXZ'
      node.getWorldQuaternion(mesh.quaternion)
      this.group.add(mesh)
      const side=bit===1||bit===256?1:bit===2||bit===512?-1:rng()*2-1
      const v=vec((door?3.5:2.3)*side,(hood?3.8:1.1)+rng()*1.35,hood?-1.28:bit===4?1.55:bit===8?-1.55:-.71)
        .applyQuaternion(root.quaternion).addScaledVector(car.vel,door?.54:.43)
      const spin=vec(hood?-5.64:door?1.91:(rng()-.5)*19,side*(1.45+2*rng()),side*(door?-4.83:bit<4?9.6:1.86))
      this.loose.push({car,bit,mesh,half:patch.half,v,spin,age:0,still:false})
      recoveryFor(this.city).panel(car,true)
    }
    if(!(mask&240))return
    const window=root.getObjectByName('风挡与车灯') as T.Mesh<T.BufferGeometry,T.ShaderMaterial>|undefined
    const faults=window?.material.uniforms?.paneFaults?.value as T.Vector4[]|undefined
    if(!window||!faults)return
    window.updateWorldMatrix(true,false)
    const {position,paint,uv}=window.geometry.attributes
    const index=window.geometry.index!.array
    const span=window.material.uniforms.paneSpan.value as T.Vector3
    for(let i=0;i<4;i++){
      const bit=16<<i
      if(!(mask&bit))continue
      // Project the UV of the fracture onto the real pane, including raised
      // truck and bus windows. The lamp pools share this draw but no pane ID.
      const fault=faults[i],mode=i===0?1:i===1?10:9
      const origin=vec()
      let found=false
      for(let k=0;k<index.length;k+=3){
        const a=index[k],b=index[k+1],c=index[k+2]
        if(paint.array[a*4+3]!==mode||i>=2&&(position.getX(a)>0)!==(i===2))continue
        if(i>=2&&span.z>0&&abs((position.getZ(a)+position.getZ(b)+position.getZ(c))/3-span.getComponent(i-2))>span.z)continue
        const x=uv.getX(a),y=uv.getY(a),bx=uv.getX(b)-x,by=uv.getY(b)-y
        const cx=uv.getX(c)-x,cy=uv.getY(c)-y,det=bx*cy-by*cx
        if(abs(det)<1e-8)continue
        const m=((fault.x-x)*cy-(fault.y-y)*cx)/det,n=(bx*(fault.y-y)-by*(fault.x-x))/det
        if(m<-.001||n<-.001||m+n>1.001)continue
        origin.fromBufferAttribute(position,a).multiplyScalar(1-m-n)
          .addScaledVector(vec().fromBufferAttribute(position,b),m)
          .addScaledVector(vec().fromBufferAttribute(position,c),n).applyMatrix4(window.matrixWorld)
        found=true
        break
      }
      if(!found)continue
      const out=i===2?1:i===3?-1:0,end=i===0?1:i===1?-1:0
      for(let n=0;n<(low?7:14)&&this.glass.length<54;n++){
        const seed=rng()*6.28
        const v=vec(out*2.2+3.8*(rng()-.5),rng()*3.5+.37,end*1.8+3.3*(rng()-.5))
          .applyQuaternion(root.quaternion).addScaledVector(car.vel,.31)
        const x=origin.x+v.x*.52,z=origin.z+v.z*.52
        const floor=this.city.space.ground(x,z,origin.y+.15,car.body,false).height+.013
        this.glass.push({car,bit,p:origin.clone(),v,seed,size:.018+.046*rng(),floor,age:0})
      }
    }
  }
  step(dt:number){
    if(!this.loose.length&&!this.glass.length)return
    const {space}=this.city,policy=recoveryFor(this.city)
    for(let i=this.loose.length-1;i>=0;i--){
      const o=this.loose[i],{mesh,v,half,spin}=o
      const p=mesh.position
      o.age+=dt
      if(p.y< -5||!o.car.body.active||!(o.car.wear.lost&o.bit)||policy.ready(o,p,dt,'fragment',policy.viewer)){
        this.drop(i)
        continue
      }
      if(o.still||dt<=0)continue
      for(let left=dt;left>1e-6;left-=1/60){
        const t=min(left,1/60)
        mesh.rotateX(t*spin.x);mesh.rotateY(t*spin.y);mesh.rotateZ(t*spin.z)
        mesh.updateMatrix()
        const a=mesh.matrix.elements
        const radius=abs(a[1])*half.x+abs(a[5])*half.y+abs(a[9])*half.z
        const lastX=p.x,lastZ=p.z
        if(space.move(p,v.x*t,v.z*t,.082,.099,.02,o.car.body)){
          const x=p.x-lastX-v.x*t,z=p.z-lastZ-v.z*t
          const j=1.43*min(0,v.x*x+v.z*z)/max(.000001,x*x+z*z)
          v.x-=x*j;v.z-=z*j
        }
        const floor=space.ground(p.x,p.z,p.y+.12,o.car.body,false).height+radius+.004
        const cap=space.ceiling(p.x,p.z,p.y,.085,o.car.body)-radius
        const gravity=16.5*o.car.gravityScale
        p.y+=(v.y-.5*gravity*t)*t;v.y-=gravity*t
        if(p.y>cap&&cap>floor){p.y=cap;v.y=-abs(v.y)*.27}
        if(p.y>floor)continue
        p.y=floor
        v.y=max(0,-v.y*.33)
        v.x*=.7;v.z*=.7
        spin.multiplyScalar(.64)
        if(v.lengthSq()<.065&&spin.lengthSq()<.18){
          o.still=true
          break
        }
      }
    }
    for(let i=this.glass.length-1;i>=0;i--){
      const g=this.glass[i],{p,v,seed,size}=g
      const t=g.age+=dt
      if(t>1.19||!(g.car.wear.lost&g.bit)||!g.car.body.active){
        this.glass.splice(i,1)
        continue
      }
      p.addScaledVector(v,dt)
      const gravity=16.5*g.car.gravityScale
      p.y-=.5*gravity*dt*dt;v.y-=gravity*dt
      if(p.y<g.floor){
        p.y=g.floor
        v.y=max(0,-v.y*.24);v.x*=.42;v.z*=.42
      }
      const glitter=sin(t*22+seed)
      this.flakes.add(p,seed+19*t,seed+6*t,seed+11*t,size,.004,size*(.55+.26*cos(seed)),
        glitter>.32?0xecffff:0x92cde8,(.75+.22*glitter)*(1-smooth(.64,1.19,t)))
    }
  }
}
