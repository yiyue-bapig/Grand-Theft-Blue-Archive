import * as T from 'three'
import type {DestructKind} from './destruct-api'
import {compact} from './build-mode'
import {cos,sat,sin,TAU,vec} from './math'
import type {ArtUniforms} from './art-direction'

type Splash={id:string,pos:T.Vector3,age:number,power:number,tint:number}
const up=vec(0,1,0),p=vec(),q=new T.Quaternion(),size=vec(),color=new T.Color(),mx=new T.Matrix4()
const arc=vec(),droplet=vec()
const jets=compact?3:6,bursts=compact?10:18,fan=compact?12:22
const tint:Partial<Record<DestructKind,number>>={
  glass:0xd5faff,hydrant:0x89dffa,tile:0xb2c3c7,trash:0xfff3bc,hanging:0xfade90,stand:0xffd084
}
const wet=0x75d4fa,foam=0xd3fdff
const tones=[
  [0xf6bb85,0xffefd0,0xc4bfeb,0xf9f1e7],
  [0x353437,0xb63826,0x5e6061,0xfbf2db]
].map(row=>row.map(c=>new T.Color(c)))
export class FractureFX{
  private spray:Splash[]=[]
  private dust:Splash[]=[]
  private cloud:T.InstancedMesh
  private count=0
  get jets(){return this.spray.length}
  constructor(group:T.Group,private art?:Pick<ArtUniforms,'artStyle'|'artMix'>){
    const mat=new T.MeshBasicMaterial({transparent:true,opacity:.79,depthWrite:false,toneMapped:false})
    const batch=this.cloud=new T.InstancedMesh(new T.OctahedronGeometry(1),mat,jets*(fan+20)+bursts*fan)
    batch.visible=false
    batch.frustumCulled=false
    batch.renderOrder=1
    batch.name='碎屑与水花'
    group.add(batch)
  }
  burst(id:string,pos:T.Vector3,kind:DestructKind,power:number){
    if(this.dust.length===bursts)this.dust.shift()
    this.dust.push({id,pos,age:0,power,tint:tint[kind]??0xe8b175})
  }
  jet(id:string,pos:T.Vector3,power:number){
    if(this.spray.length===jets)this.spray.shift()
    this.spray.push({id,pos,power,tint:wet,age:0})
  }
  clear(id?:string){
    this.spray=this.spray.filter(o=>id&&o.id!==id)
    this.dust=this.dust.filter(o=>id&&o.id!==id)
    if(!this.spray.length&&!this.dust.length)this.cloud.visible=false
    else this.draw()
  }
  tick(dt:number){
    for(let j=this.spray.length-1;j>=0;j--)if((this.spray[j].age+=dt)>=7.8)this.spray.splice(j,1)
    for(let j=this.dust.length-1;j>=0;j--)if((this.dust[j].age+=dt)>=.54)this.dust.splice(j,1)
    if(!this.spray.length&&!this.dust.length)this.cloud.visible=false
  }
  private put(col:number,x:number,y:number,z:number,dir?:T.Vector3){
    if(dir)q.setFromUnitVectors(up,dir.normalize())
    else q.identity()
    color.setHex(col)
    const mode=this.art?.artStyle?.value??0
    if(mode===6||mode===7){
      const mix=this.art!.artMix.value
      const water=col===wet||col===foam||col===0x83c9dc
      const select=water?col===foam?3:2:this.count%5===1?1:0
      color.lerp(tones[mode-6][select],mix)
      if(dir)y*=1.+mix*(mode===7?.58:.26)
    }
    this.cloud.setMatrixAt(this.count,mx.compose(p,q,size.set(x,y,z)))
    this.cloud.setColorAt(this.count++,color)
  }
  draw(){
    if(!this.spray.length&&!this.dust.length)return
    this.count=0
    for(const {age:t,power,pos,tint} of this.dust){
      const fade=1-t/.54
      for(let j=0;j<fan;j++){
        const a=j*2.4,v=(1+power*2.6)*(.67+.4*cos(4*j))
        const h=1.7+1.45*sin(j*3.52)
        const r=(.024+.027*power)*fade
        p.set(pos.x+sin(a)*v*t,pos.y+h*t-5.15*t*t,pos.z+cos(a)*v*t)
        if(p.y<pos.y-.33)continue
        this.put(j%4?tint:0xfffbdd,r*.62,r*2.7,r*.59,arc.set(sin(a)*v,h-t*10.3,cos(a)*v))
      }
    }
    for(const {age:t,pos,power} of this.spray){
      // A flowing core and spreading droplets follow a vertical parabola.
      // Lower the launch speed as the supply tails off, leaving a wet patch.
      const pressure=sat(t*7)*sat((6.8-t)*.71)
      const speed=(6.8+1.35*power+sin(t*13)*.32)*pressure
      if(pressure>.002){
        const h=speed*speed/20.84,drift=.122*pressure
        for(let j=0;j<11;j++){
          const v=(j+.5)/11,r=(.11-.055*v)*pressure
          p.set(pos.x+drift*v*sin(v*5-t*4.3),pos.y+h*v,pos.z+drift*v*cos(v*3-t*3))
          this.put((j+Math.floor(t*19))%4?wet:foam,r,h/11+.072,r)
        }
        for(let j=0;j<fan;j++){
          const a=j*TAU/fan+t*.37
          const v=speed*(.82+.22*cos(14*j)),u=(t*1.31+j*.616)%1
          const f=2*v*u/10.42,w=.25+.76*(.5+.5*cos(j*23))
          p.set(pos.x+sin(a)*f*w,pos.y+v*f-5.21*f*f,pos.z+cos(a)*f*w)
          const r=.044*pressure*(1-.42*u)
          this.put(j%3?foam:wet,r,r*(1.6+4*u),r,droplet.set(sin(a)*w,v-10.42*f,cos(a)*w))
        }
      }
      const spread=sat(t*.8)*sat(7.8-t)
      for(let j=0;j<7;j++){
        const a=j*2.42,r=spread*(.53+.084*sin(j*21))
        p.set(pos.x+sin(a)*r,pos.y-.065,pos.z+cos(a)*r)
        this.put(0x83c9dc,r,.006,r*.88)
      }
    }
    const batch=this.cloud
    batch.count=this.count
    batch.visible=!!this.count
    batch.instanceMatrix.needsUpdate=true
    if(batch.instanceColor)batch.instanceColor.needsUpdate=true
  }
}
