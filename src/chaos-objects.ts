import R from '@dimforge/rapier3d-compat'
import {Mesh,MeshBasicMaterial,RingGeometry} from 'three'
import type {Campus} from './campus-api'
import type {Piece} from './prop-world'
import type {Car} from './motors-chassis'
import {compact} from './build-mode'
import {abs,cos,half,max,min,sin,TAU,vec} from './math'

type Surface={body:R.RigidBody,parts:[R.Collider,number,R.CoefficientCombineRule][]}
// A throw or a sleep transition may replace the rigid body while retaining
// its Piece. Never write a saved coefficient to a recycled Rapier handle.
export class Trampolines{
  private tracked=new Map<Piece,Surface>()
  private due=0
  constructor(private h:Campus){
    for(const name of ['object:add','object:kick','object:move','object:drop'])h.on(name,()=>{this.due=0})
  }
  update(dt:number){
    if((this.due-=dt)>0)return
    this.due=.21
    for(const [o,s] of this.tracked)if(o.body!==s.body||o.removed)this.tracked.delete(o)
    const list=this.h.g.props?.objects?.()??this.h.call<Piece[]>('object:list')
    if(!list)return
    for(const o of list){
      const body=o.body
      if(!body||o.held||o.car||o.removed||this.tracked.has(o)||!body.isValid())continue
      const parts:Surface['parts']=[]
      for(let i=0;i<body.numColliders();i++){
        const c=body.collider(i)
        parts.push([c,c.restitution(),c.restitutionCombineRule()])
        c.setRestitution(.976)
        c.setRestitutionCombineRule(R.CoefficientCombineRule.Max)
      }
      this.tracked.set(o,{body,parts})
    }
  }
  clear(){
    for(const [o,s] of this.tracked){
      if(o.body!==s.body||o.removed||!s.body.isValid())continue
      for(const [c,n,rule] of s.parts)if(c.isValid()){
        c.setRestitution(n)
        c.setRestitutionCombineRule(rule)
      }
    }
    this.tracked.clear();this.due=0
  }
}

type ShowerCar={car:Car,ttl:number}
const warning=1.24
// Share the existing temporary fleet pool with the editor. Each drop first
// gets an empty column and a visible landing mark, then checks it again.
export class CarShower{
  private list:ShowerCar[]=[]
  private marker?:Mesh<RingGeometry,MeshBasicMaterial>
  private pivot=vec()
  private next=.25
  private warning=0
  private serial=0
  constructor(private h:Campus){}
  get count(){return this.list.length}
  private available(x:number,z:number,y:number){
    const {g,pos}=this.h
    if(abs(x)>251||abs(z)>222||x*x+z*z>278*278||y< -2.85||y>50||
      (x-pos.x)**2+(z-pos.z)**2<5.2**2||abs(pos.y-y)>6)return false
    if(g.city.space.obstacle(x,y+.17,z,2.32,21))return false
    for(const p of g.fleet.people??[])if((x-p.x)**2+(z-p.z)**2<3.5**2&&abs(p.y-y)<3)return false
    return true
  }
  private plan(){
    const h=this.h,{city,active,walker}=h.g,p=h.pos
    const heading=active?.yaw??walker.yaw
    for(let i=0;i<12;i++){
      const a=heading+(i===0?0:(i%2?-1:1)*TAU*(i+1)/24)+(.4*Math.random()-.2)
      const r=8.5+Math.random()*5+min(9,abs(active?.speed??0)*.51)
      const x=p.x+sin(a)*r,z=p.z+cos(a)*r
      const hit=city.space.ground(x,z,p.y+4,undefined,false)
      if(!hit.body||hit.body.feature!=='ground'&&hit.body.feature!=='platform'||!this.available(x,z,hit.height))continue
      const flag=this.marker??=new Mesh(new RingGeometry(1.88,2.14,32).rotateX(-half),
        new MeshBasicMaterial({color:0xffab49,toneMapped:false,transparent:true,depthWrite:false}))
      this.pivot.set(x,hit.height,z)
      flag.name='车辆雨 · 落点'
      flag.position.set(x,hit.height+.092,z)
      flag.renderOrder=5
      city.dynamic.add(flag)
      this.warning=warning
      h.cue('play:count',flag.position,.48)
      return
    }
  }
  private release(){
    this.marker?.removeFromParent()
    const {x,y,z}=this.pivot
    if(!this.available(x,z,y))return
    const kind=this.serial++%3===2?'sedan':'mini'
    const car=this.h.call<Car|null>('car:add',kind,[x,y+12.2+Math.random()*4.3,z],Math.random()*TAU)
    if(!car)return
    car.rig.root.userData.locked=true
    car.vel.y=-1.85
    if(this.serial%4===0)car.rollOver(this.serial%8===0?.42:-.42)
    this.list.push({car,ttl:7.6})
  }
  private collect(dt:number,all=false){
    const h=this.h
    for(let i=this.list.length-1;i>=0;i--){
      const m=this.list[i],c=m.car
      // addTemporary unlocks a freshly borrowed rig. A submerged car can
      // have returned to the pool and be in the editor again by this tick.
      if(!c.body.active||!c.rig.root.userData.locked){this.list.splice(i,1);continue}
      if(!all&&(m.ttl-=dt)>0&&c.pos.distanceToSquared(h.pos)<52**2)continue
      if(!h.call('car:remove',c)){m.ttl=0;continue}
      this.list.splice(i,1)
    }
  }
  update(dt:number){
    this.collect(dt)
    if(this.warning>0){
      this.warning=max(0,this.warning-dt)
      const marker=this.marker!
      marker.scale.setScalar(1+.43*this.warning/warning)
      marker.material.opacity=.74+.25*cos(this.warning*19)
      if(!this.warning){this.release();this.next=1.02}
    }else if((this.next-=dt)<=0&&this.list.length<(compact?2:3)){
      this.plan()
      this.next=.85
    }
  }
  clear(){
    this.marker?.removeFromParent()
    this.warning=0;this.next=.25
    this.collect(0,true)
  }
}
