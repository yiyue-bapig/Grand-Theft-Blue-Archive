import {Quaternion,type Vector3} from 'three'
import type {Campus} from './campus-api'
import type {Car} from './motors-chassis'
import type {Piece} from './prop-world'
import {abs,clamp,cos,half,hypot,max,min,sin,vec} from './math'

type Deck={x:number,y:number,z:number,w:number,d:number}
type Slot={
  car:Car;item:Piece;local:Vector3;rest:Vector3;velocity:Vector3;prior:Vector3
  shown:Vector3;frame:Quaternion;offset:Vector3
  q:Quaternion;w:number;d:number;slideX:number;slideZ:number;limit:number
}
const axis=vec(0,1,0)
const sports:Deck={x:0,y:.822,z:-1.392,w:1.14,d:.694}
const mini:Deck={x:0,y:.844,z:-1.081,w:1.17,d:.789}
const sedan:Deck={x:0,y:.905,z:-1.698,w:1.33,d:.739}
const suv:Deck={x:0,y:1.948,z:-.36,w:1.14,d:.926}
const parked=(car:Car)=>car.body.active&&!car.traffic&&!car.tumbling&&!car.wear.disabled&&
  !car.rig.root.userData.locked&&abs(car.speed)<.63

// Slots are authored in the car's own frame. A spring models the small
// movement allowed by straps. A large change of velocity breaks the restraint
// and hands the true pre-impact velocity back to the free rigid body.
export class PropCargo{
  private slots=new Map<Piece,Slot>()
  private spill=vec()
  private deckPosition=vec()
  private deckRotation=new Quaternion()
  constructor(private h:Campus){}
  private deck(car:Car):Deck|undefined{
    const tray=this.h.call<Deck|undefined>('car:cargo',car)
    if(tray)return tray
    const model=this.h.call<string>('car:model',car)||car.kind
    if(model==='bus'||model==='tow'||model==='patrol'||model==='kart'||model==='dozer')return
    if(model==='sports')return sports
    if(model==='mini')return mini
    if(model==='sedan'||model==='taxi')return sedan
    if(model==='suv')return suv
    return {x:0,y:car.rig.height+.013,z:-.36,w:1.14,d:.926}
  }
  nearest(p:Vector3,unload=false){
    if(unload&&!this.slots.size)return
    let best=2.19**2,target:Car|undefined
    for(const car of this.h.g.fleet.all){
      if(!parked(car)||p.distanceToSquared(car.pos)>(car.body.hd+2.4)**2||abs(p.y-car.pos.y)>1.36)continue
      const x=p.x-car.pos.x,z=p.z-car.pos.z
      const side=abs(x*car.body.c-z*car.body.s),back=x*car.body.s+z*car.body.c
      if(back>-.21)continue
      const d=(max(0,side-car.body.hw*.7))**2+(back+car.body.hd*.8)**2
      if(d>=best||(unload?!this.last(car):!this.deck(car)))continue
      best=d
      target=car
    }
    return target
  }
  items(car:Car){
    const list:Piece[]=[]
    for(const o of this.slots.keys())if(!o.removed&&o.car===car)list.push(o)
    return list
  }
  last(car:Car){
    let item:Piece|undefined
    for(const o of this.slots.keys())if(o.car===car&&!o.removed)item=o
    return item
  }
  forget(o:Piece){this.slots.delete(o)}
  private fit(o:Piece,car:Car,tray:Deck){
    const {x,y,z,w,d}=tray
    // Try a regular packing first. The final sweep fills mixed-size gaps
    // without moving cargo already on board.
    const others=this.items(car)
    if(others.length>=(d>1?12:3))return
    for(const turn of [false,true]){
      const width=turn?o.form.d:o.form.w,depth=turn?o.form.w:o.form.d
      if(width>w||depth>d)continue
      const nx=Math.floor((w+.036)/(width+.036)),nz=Math.floor((d+.036)/(depth+.036))
      for(let pass=0;pass<2;pass++){
        const cols=pass?Math.ceil((w-width)*10)+1:nx,rows=pass?Math.ceil((d-depth)*10)+1:nz
        for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
          const px=x+(cols===1?0:(i/(cols-1)-.5)*(w-width))
          const pz=z+(rows===1?0:(.5-j/(rows-1))*(d-depth))
          if(others.some(a=>{
            const s=this.slots.get(a)!
            return abs(s.rest.x-px)<(width+s.w)*.5+.031&&abs(s.rest.z-pz)<(depth+s.d)*.5+.031
          }))continue
          return {rest:vec(px,y+o.form.h*.5+.005,pz),w:width,d:depth,q:new Quaternion().setFromAxisAngle(axis,turn?half:0)}
        }
      }
    }
  }
  load(o:Piece,car:Car,restore=false){
    if(!car?.body||!o?.form||o.removed||!restore&&!parked(car))return false
    if(o.car===car)return true
    const tray=this.deck(car)
    if(!tray)return false
    const fit=this.fit(o,car,tray)
    if(!fit||!this.h.g.props.attach(o,car))return false
    const s:Slot={...fit,car,item:o,local:fit.rest.clone(),prior:car.pos.clone(),velocity:car.vel.clone(),
      shown:vec(Infinity,0,0),frame:new Quaternion(),offset:vec(),
      slideX:0,slideZ:0,limit:(tray.d>1?6.8:4.5)+min(1.25,o.form.mass*.14)}
    this.slots.set(o,s)
    this.position(o,s,true)
    return true
  }
  private position(o:Piece,s:Slot,tick:boolean){
    const {root}=s.car.rig
    const {mesh}=o
    const camera=this.h.g.studio.camera.position
    // Far away, keep the simulation pose authoritative but skip the
    // intermediate display pose. The final visibility test remains 115 m.
    if(!tick&&(!root.visible||root.position.distanceToSquared(camera)>120**2&&s.local.lengthSq()<25)){
      mesh.visible=false
      return
    }
    // Riders, cargo and the bed all follow the sprung frame. Keep the
    // inertial displacement in deck coordinates across ride-height changes.
    const frame=root.userData.passengerFrame?.()
    const offset=frame?this.deckPosition.copy(s.local).applyQuaternion(frame.quaternion).add(frame.position):s.local
    const rotation=frame?this.deckRotation.multiplyQuaternions(root.quaternion,frame.quaternion):root.quaternion
    if(!s.shown.equals(root.position)||!s.frame.equals(rotation)||!s.offset.equals(offset)){
      mesh.position.copy(offset).applyQuaternion(root.quaternion).add(root.position)
      mesh.quaternion.multiplyQuaternions(rotation,s.q)
      s.shown.copy(root.position)
      s.frame.copy(rotation)
      s.offset.copy(offset)
    }
    if(tick){
      if(!o.pos.equals(mesh.position))o.pos.copy(mesh.position)
      if(!o.rotation.equals(mesh.quaternion))o.rotation.copy(mesh.quaternion)
    }
    mesh.visible=root.visible&&mesh.position.distanceToSquared(camera)<115**2
  }
  private eject(o:Piece,s:Slot,impact:boolean){
    const car=s.car,p=this.spill.copy(o.pos),v=s.velocity
    if(impact){
      const side=s.local.x>=0?1:-1
      const offset=side*(car.body.hw+o.form.w*.54+.1)-s.local.x
      p.x+=offset*car.body.c;p.z-=offset*car.body.s
      p.y=max(p.y,car.pos.y+o.form.h*.5+.41)
      v.x+=side*car.body.c*1.7;v.z-=side*car.body.s*1.7
      v.y=max(.24,min(3,v.y+1.19))
    }else v.set(0,0,0)
    this.slots.delete(o)
    if(!this.h.g.props.place(o,p,o.rotation,v))this.h.g.props.removeObject(o)
    this.h.call('object:spill',o,car)
  }
  update(dt:number){
    if(!this.slots.size)return
    let spills=0
    for(const s of this.slots.values()){
      const {item:o,car,velocity:v,prior,local,rest}=s
      if(o.removed||o.car!==car){this.slots.delete(o);continue}
      if(!car.body.active){this.eject(o,s,false);continue}
      const dvx=v.x-car.vel.x,dvz=v.z-car.vel.z
      const jumped=prior.distanceToSquared(car.pos)>2.5**2
      const limit=car.rig.root.userData.gateOpen?s.limit*.67:s.limit
      if(!jumped&&(hypot(dvx,dvz)>limit||car.tumbling||car.wear.disabled)){
        if(car===this.h.g.fleet.active)spills++
        this.eject(o,s,true)
        continue
      }
      if(!dvx&&!dvz&&!s.slideX&&!s.slideZ&&local.equals(rest)){
        v.copy(car.vel)
        prior.copy(car.pos)
        this.position(o,s,true)
        continue
      }
      const c=cos(car.yaw),b=sin(car.yaw),k=1/(1+dt*14)
      s.slideX=jumped?0:k*(s.slideX+(dvx*c-dvz*b)*.265-(local.x-rest.x)*dt*131)
      s.slideZ=jumped?0:k*(s.slideZ+(dvx*b+dvz*c)*.265-(local.z-rest.z)*dt*131)
      local.x=rest.x+clamp(local.x-rest.x+s.slideX*dt,-.041,.041)
      local.z=rest.z+clamp(local.z-rest.z+s.slideZ*dt,-.061,.061)
      local.y=rest.y+min(.022,(abs(s.slideX)+abs(s.slideZ))*.074)
      v.copy(car.vel)
      prior.copy(car.pos)
      this.position(o,s,true)
    }
    if(spills)this.h.say(spills+' 件货物滑落 · 停稳后可重新装车',1900)
  }
  frame(){
    if(!this.slots.size)return
    for(const s of this.slots.values())if(!s.item.removed&&s.item.car===s.car)this.position(s.item,s,false)
  }
  reset(){this.slots.clear()}
}
