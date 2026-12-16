import * as T from 'three'
import type {City} from './city'
import type {Body} from './space'
import {Build,GeometrySet,K} from './geometry'
import type {Pt} from './math'

type Style='classic'|'paper'|'electric'|'beacon'
type Template={
  style:Style,h:number,base:number,lit:T.BufferGeometry,dark?:T.BufferGeometry
  bulbs:{pos:Pt,power:number}[]
}
export type StreetLamp={
  body:Body,template:Template,home:T.Matrix4,lights:{bulb:T.Vector4,power:number}[]
  batch?:T.InstancedMesh,slot:number
}
type Draw=(builder:Build,lights:Pick<City,'lamp'>)=>void

// Standing fixtures share geometry by casting and height. Only a detached
// lamp needs its own draw, physics object and unpowered glass finish.
export class LampBank{
  readonly poles:StreetLamp[]=[]
  private patterns=new Map<string,Template>()
  add(city:City,base:Build,body:Body,style:Style,h:number,bridge:boolean,draw:Draw,variant=''){
    const key=style+'/'+h+'/'+bridge+'/'+variant
    let template=this.patterns.get(key)
    const lift=bridge?.182:0
    if(!template){
      const batch=new GeometrySet(city.space,city.studio.atlas,true)
      const bulbs:Template['bulbs']=[]
      draw(new Build(batch),{lamp:(g,x,y,z,power=1)=>bulbs.push({pos:g.p(x,y,z),power})})
      const lit=batch.get(0,0,0).finish()
      lit.translate(0,-(h+lift)*.5,0)
      template={style,h:h-lift,base:lift,lit,bulbs}
      this.patterns.set(key,template)
    }
    const lights:StreetLamp['lights']=[]
    for(const {pos,power} of template.bulbs){
      const idx=city.studio.lights?.length
      city.lamp(base,...pos,power)
      const bulb=city.studio.lights?.[idx]
      if(bulb)lights.push({bulb,power})
    }
    const home=new T.Matrix4().makeRotationY(base.yaw).setPosition(base.x,base.y+(h+lift)*.5,base.z)
    this.poles.push({body,lights,template,home,slot:0})
  }
  commit(city:City){
    for(const template of this.patterns.values()){
      const poles=this.poles.filter(p=>p.template===template)
      const span=new Float32Array(poles.length*3).fill(1)
      template.lit.setAttribute('boxSpan',new T.InstancedBufferAttribute(span,3))
      const mesh=new T.InstancedMesh(template.lit,city.studio.scenery,poles.length)
      mesh.castShadow=mesh.receiveShadow=true
      mesh.name='路灯 · '+template.style
      for(const [i,p] of poles.entries()){
        mesh.setMatrixAt(i,p.home)
        p.batch=mesh
        p.slot=i
      }
      mesh.computeBoundingSphere()
      city.interactives.add(mesh)
      city.studio.worldPass?.batch(mesh)
    }
  }
}

const hidden=new T.Matrix4().makeTranslation(0,-500,0)
export function standLamp(city:City,p:StreetLamp,standing:boolean){
  if(p.body.active===standing)return
  p.body.active=standing
  if(p.batch){
    p.batch.setMatrixAt(p.slot,standing?p.home:hidden)
    p.batch.instanceMatrix.needsUpdate=true
  }
  for(const {bulb,power} of p.lights)city.studio.switchLamp?.(bulb,standing?power:0)
}
export function unlitLamp(t:Template){
  if(t.dark)return t.dark
  const g=t.lit.clone()
  g.deleteAttribute('boxSpan')
  const paint=g.getAttribute('paint').array
  for(let j=3;j<paint.length;j+=4){
    if(paint[j]===K.lamp||paint[j]===K.silk||paint[j]===K.spark){
      paint[j]=paint[j]===K.silk?K.cloth:K.enamel
      for(let k=j-3;k<j;k++)paint[k]*=.63
    }
  }
  return t.dark=g
}
