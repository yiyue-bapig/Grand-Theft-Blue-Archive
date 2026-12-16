import {Group,Mesh,type BufferGeometry} from 'three'
import type {City} from './city'
import {Build,GeometrySet,K} from './geometry'
import {cos,half,PI,sin} from './math'
import type {Gate,Trail} from './races-road'

const deep=0x143860,blue=0x218fe0,sky=0x92e2ff,white=0xf3fcff,gold=0xffc138
export const bayWidth=3.6,bayLength=6.8
function draw(b:Build,g:Gate,active:boolean,finish:boolean){
  const r=g.radius,color=active?gold:sky
  if(g.action==='supply'){
    // One mesh per hoop, readable from either side in daylight or a blackout.
    const arc=(j:number,radius:number,z=0):[number,number,number]=>[sin(j*PI/20)*radius,cos(j*PI/20)*radius,z]
    for(let i=0;i<40;i++){
      b.beam(arc(i,r),arc(i+1,r),.28,.24,i%5===0?white:gold,K.lamp)
      if(i%5!==0)b.beam(arc(i,r+.32),arc(i+1,r+.32),.16,.09,blue,K.lamp)
      if(i%10===0){
        for(const d of [-1,1])b.beam(arc(i+1.05*d,r+.88),arc(i,r+.38),.18,.17,sky,K.lamp)
      }
    }
    return
  }
  if(g.action==='bay'||g.action==='reverse'){
    for(const s of [-1,1]){
      b.flat(s*bayWidth/2,.01,0,.12,bayLength,color,K.lamp)
      b.flat(0,.01,s*bayLength/2,bayWidth,.12,color,K.lamp)
      b.flat(s*bayWidth/2,.007,0,.23,bayLength+.11,deep)
      b.flat(0,.007,s*bayLength/2,bayWidth+.11,.23,deep)
      b.beam([0,.03,1.9],[.86*s,.03,.87],.2,.012,color,K.lamp)
      for(const side of [-1,1]){
        b.box(s*bayWidth/2,.01,side*bayLength/2,.13,.38,.13,blue,K.enamel)
        b.box(s*bayWidth/2,.39,side*bayLength/2,.137,.13,.137,white,K.lamp)
      }
    }
    b.flat(0,.027,0,.26,3.6,color,K.lamp)
    return
  }
  if(g.action==='bag'){
    b.bevel(0,.19,0,.68,.72,.4,active?gold:blue,K.enamel,.043)
    for(const s of [-1,1]){
      b.box(.18*s,.83,0,.052,.32,.049,deep)
      b.box(.14*s,.54,0,.17,.069,.42,white,K.lamp)
      b.flat(s*r,.04,0,.11,.9,color,K.lamp)
    }
    b.box(0,1.15,0,.41,.056,.051,deep)
    b.flat(0,.04,0,2*r,.1,color,K.lamp)
    return
  }
  const stop=['cycle','boat','stop','dish'].includes(g.action)
  if(stop){
    for(let j=0;j<16;j++){
      const yaw=j*PI/8
      b.at(r*sin(yaw),0,r*cos(yaw),yaw).flat(0,.03,0,r*.33,.14,color,K.lamp)
    }
    b.flat(0,.03,0,1.18,.27,color,K.lamp)
    b.flat(0,.03,0,.27,1.18,color,K.lamp)
  }else if(!g.water){
    b.flat(0,.018,0,2*r,.14,color,K.lamp)
    if(active)for(const s of [-1,1])b.beam([0,.03,-.51],[s*.87,.03,-1.19],.18,.016,color,K.lamp)
  }
  for(const s of [-1,1]){
    const f=b.at(r*s,0,0)
    if(g.water)f.post(0,-.27,0,.54,.56,blue,10,K.enamel,.36)
    else f.box(0,0,0,.37,.12,.36,deep,K.rubber)
    const y=active||finish?2.82:1.41
    f.box(0,.11,0,.112,y-.1,.112,blue,K.enamel)
    f.box(0,.2,0,.14,.54,.14,color,K.lamp)
    f.box(0,y-.3,0,.142,.33,.142,color,K.lamp)
    if(finish){
      for(let i=0;i<5;i++)for(let j=0;j<4;j++)
        f.box(-s*(i+.5)*.168,y-(j+1)*.168,0,.17,.17,.056,(i+j)%2?deep:white,K.enamel)
    }else{
      f.box(-s*.18,y-.86,0,.34,.89,.055,active?deep:blue,K.enamel)
      for(const z of [-.044,.044]){
        const face=f.at(-s*.18,y-.44,z)
        for(const side of [-1,1])face.beam([-.104*s,0,0],[.104*s,.188*side,0],.067,.04,color,K.lamp)
      }
    }
  }
}

// The whole gate, including its floor paint and the two flags, is one
// mesh. Only the active gate and the next two bends need to be visible.
export class Signs {
  private root=new Group()
  private shapes=new Map<string,BufferGeometry>()
  private shown:Mesh[]=[]
  constructor(private city:City){}
  set(trail:Trail,index:number){
    this.root.clear()
    if(!this.root.parent)this.city.dynamic.add(this.root)
    const {points}=trail
    for(let i=index;i<points.length&&i<index+3;i++){
      const g=points[i],main=i===index,finish=i+1===points.length
      if(!main&&['bay','reverse','cycle','boat','dish','stop'].includes(points[index].action))break
      if(g.action==='air')continue
      const key=[g.action,g.radius,+main,+finish,+g.water].join('/')
      let geo=this.shapes.get(key)
      if(!geo){
        const local=new GeometrySet(this.city.space,this.city.studio.atlas,true)
        draw(new Build(local),g,main,finish)
        this.shapes.set(key,geo=local.get(0,0,0).finish())
      }
      const m=this.shown[i-index]??=new Mesh(geo,this.city.studio.scenery)
      m.geometry=geo
      m.position.fromArray(g.pos)
      m.position.y+=g.water?.07:.062
      m.rotation.y=g.action==='bay'||g.action==='reverse'||g.action==='bag'?g.facing:
        g.action==='back'?-half:g.yaw
      this.root.add(m)
    }
  }
  hide(){this.root.removeFromParent()}
}
