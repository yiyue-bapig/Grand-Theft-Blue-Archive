import type {Mesh,Object3D,Vector3} from 'three'
import type {Campus} from './campus-api'
import type {Piece} from './prop-world'
import {lanePoint} from './motors-roads'
import {WATER} from './render'
import {clamp,cos,damp,max,min,PI,sin,smooth,TAU,vec} from './math'
import {SetPieces} from './incident-art'
import {Lion} from './incident-beast'
import {MotorShow} from './incident-motors'
import {flat,ground,type Plan} from './incident-routes'

export type Weather={mode:string;owner:string;left:number}
type Skiff={rig:ReturnType<SetPieces['boat']>;m:number;v:number;seat:Vector3}
const flag='incidents:'
const owner='events'
export function blocked(h:Campus,id:string){
  const w=h.call<Weather|null>('action:storm')
  return (id==='storm'||id==='blackout')&&!!w&&w.owner!==owner&&w.mode!==id
}
// One scene works both as independent street activity and as the challenge.
// Nothing is created while a scheduled booking is waiting to start.
export class IncidentScene{
  readonly kit:SetPieces
  readonly motor:MotorShow
  readonly guide
  readonly pier:Skiff[]=[]
  readonly guests=new Map<string,Vector3>()
  readonly goods:Piece[]=[]
  readonly boxes:Mesh[]=[]
  readonly green:Mesh[]=[]
  readonly gates:Mesh[]=[]
  readonly lion?:Lion
  readonly id
  readonly valid:boolean
  elapsed=0
  rolling=false
  freight=0
  signal=false
  drop=-1
  landed=false
  contested=false
  private chute?:Object3D
  private amber:Mesh[]=[]
  private trophy?:Mesh
  private wet=false
  private lastAlert=-1
  private announced=-1
  private posted=-1
  private label=''
  private clean=false
  private wake=0
  private point=lanePoint()
  private pins=new Set<string>()
  private lamp=0
  private marker:Mesh
  constructor(readonly h:Campus,readonly plan:Plan,readonly live:boolean){
    const {id,at,gates,spec}=plan
    const kit=this.kit=new SetPieces(h.g.city)
    this.id=id
    this.motor=new MotorShow(h,plan,live)
    this.guide=kit.at('beacon',at,2.08)
    this.guide.visible=!live
    this.marker=kit.at('beacon',at,2.07)
    this.marker.visible=false
    this.valid=this.motor.ready
    if(id==='storm'||id==='blackout'){
      const old=h.call<Weather|null>('action:storm')
      if(!old||old.owner===owner){
        this.wet=h.call('action:weather',id,(live?spec[4]:92)+2,owner)!==false
        this.valid=this.wet
      }else this.valid=old.mode===id
    }
    if(id==='wave'){
      for(let i=0;i<2;i++){
        const rig=kit.boat(i)
        this.pier.push({rig,m:i?8:3.6,v:0,seat:vec()})
      }
    }
    if(id==='sprint'||id==='chase'||id==='wave'){
      for(const [i,q] of gates.entries()){
        const shape=id!=='wave'?'arch':i%3===1?'prize':'buoy'
        this.gates.push(kit.at(shape,q.pos,0,q.yaw))
      }
    }
    if(id==='crown'||id==='gold')this.trophy=kit.at('crown',at)
    if(id==='gold'&&live){
      for(const q of gates.slice(0,-1)){
        const box=kit.at('case',q.pos,.12)
        box.visible=false
        box.userData.floor=q.pos.y
        this.boxes.push(box)
      }
      const q=gates.at(-1)!
      const goal=kit.at('arch',q.pos,0,q.yaw)
      goal.visible=false
      this.gates.push(goal)
    }
    if(id==='drop'){
      this.chute=kit.at('chute',at)
      for(const q of gates){
        const box=kit.at('case',q.pos,13)
        box.visible=false
        this.boxes.push(box)
      }
      this.guest('rival',at.clone().add(vec(1.3,0,0)),'空投社同学')
    }
    if(id==='storm'){
      kit.at('refuge',gates[2].pos)
      this.guest('0',gates[0].pos,'避雨同学')
      this.guest('1',gates[1].pos,'赶路同学')
      this.guest('desk',gates[2].pos.clone().add(vec(1,0,0)),'值班同学')
      if(live&&(!this.guests.has('0')||!this.guests.has('1')))this.valid=false
    }
    if(id==='blackout'){
      for(const q of gates){
        kit.at('console',q.pos)
        this.green.push(kit.at('green',q.pos,1.95))
        this.amber.push(kit.at('amber',q.pos,1.95))
      }
      this.guest('crew',at.clone().add(vec(1,0,1.1)),'社团志愿者')
    }
    if(id==='crash'){
      const q=gates[0].pos
      kit.at('barrier',q)
      this.guest('service',q.clone().add(vec(1.7,0,.25)),'道路服务员',2)
      this.guest('owner',gates[2].pos,'送货同学')
      if(this.valid)for(const [i,c] of this.motor.wrecks.entries()){
        const p=c.pos.clone()
        p.z+=1.79
        p.x+=1.3+i*1.61
        p.y=ground(h.g.city,p.x,p.z)+.15
        const o=h.call<Piece|undefined>('object:add','carton',p.toArray(),i*.319)
        if(!o){this.valid=false;break}
        this.goods.push(o)
      }
    }
    if(id==='beast')this.lion=new Lion(h,plan,kit)
    if(!live)this.rolling=true
    if(!this.valid)return
    this.pin('start',at,'event',spec[1])
    h.call('action:sfx','event',at,live?.83:.59)
    h.call('friend:react',at,'watch',16)
    this.update(0,h.time)
  }
  private pin(id:string,p:Vector3,kind:string,label:string){
    const key=flag+id
    this.pins.add(key)
    this.h.call('action:pin',key,p,kind,label)
  }
  guest(id:string,p:Vector3,label:string,look?:number){
    const a=this.h.call<Vector3|null>('friend:guest',flag+id,p,label,look)
    if(a)this.guests.set(id,a)
    return a??p
  }
  walk(id:string,p:Vector3,kind?:string){
    this.h.call('friend:move',flag+id,p,kind,this.h.pos)
  }
  escort(i:number){return this.h.call<boolean>('friend:escort',flag+i)}
  aboard(i:number){return this.h.call<boolean>('friend:seated',flag+i)}
  release(i:number,at:Vector3){
    if(this.h.call('friend:drop',flag+i,at))this.guests.delete(String(i))
  }
  target(p:Vector3,label:string,show=true){
    this.h.target(p,label)
    this.marker.visible=show
    if(show){
      this.marker.position.copy(p);this.marker.position.y+=1.47+.11*sin(this.elapsed*4)
      this.marker.rotation.y=this.elapsed*2
    }
    if(this.elapsed-this.posted>.28||this.label!==label){
      this.pin('goal',p,'goal',label)
      this.posted=this.elapsed
      this.label=label
    }
  }
  clearTarget(){
    this.marker.visible=false
    if(this.pins.delete(flag+'goal'))this.h.call('action:pin',flag+'goal',null,'goal')
    this.label=''
    this.posted=-1
  }
  private water(dt:number,t:number){
    const {plan:r,h}=this
    const wake=(this.wake-=dt)<0
    if(wake)this.wake=.41
    for(let i=0;i<this.pier.length;i++){
      const b=this.pier[i],obj=b.rig.root,limit=r.track!.length
      const sailing=this.rolling&&(!this.live||b.m<limit+12)
      b.v=damp(b.v,sailing?(i?5.8:6.9):0,1.12,dt)
      b.m+=dt*b.v
      const a=r.track!.at(b.m,1,i?-1.87:1.87,this.point)
      obj.position.set(a.x,WATER+.062*sin(t*3.2+i),a.z)
      obj.rotation.set(-b.v*.008,a.yaw,clamp(-a.curve*b.v*.17,-.118,.118),'YXZ')
      b.rig.pose(clamp(a.curve*9,-1,1),0,0,true,t,b.v)
      b.seat.set(0,.458,-.28).applyQuaternion(obj.quaternion).add(obj.position)
      const id='boat'+i
      const p=h.call<Vector3|undefined>('friend:pin',flag+id,b.seat,a.yaw,true,undefined,b.v,b.rig.helm)
      if(p&&!this.guests.has(id))this.guests.set(id,p)
      if(wake&&b.v>1&&flat(obj.position,h.pos)<77){
        h.g.studio.splash(a.x-1.9*sin(a.yaw),a.z-1.9*cos(a.yaw),.53)
      }
    }
  }
  private dropSupplies(){
    const {gates}=this.plan
    const i=Math.floor(this.elapsed/14)%3,age=this.elapsed%14,a=gates[i].pos
    if(this.drop!==i){
      this.boxes.forEach((o,j)=>o.visible=j===i)
      this.drop=i;this.contested=false
      this.walk('rival',a.clone().add(vec(1.55,0,-7.5)),'watch')
    }
    const box=this.boxes[i],fall=Math.min(1,age/4.2),silk=this.chute!
    box.position.set(a.x+sin(fall*TAU)*1.21,a.y+.064+11.45*(1-fall),a.z+sin(fall*PI)*1.15)
    box.rotation.z=.166*sin(fall*2*TAU)
    silk.position.copy(box.position)
    silk.visible=age>.07&&age<4.58
    silk.scale.setScalar(smooth(.05,.68,age)*(1-smooth(4.16,4.58,age)))
    this.landed=fall===1
    if(this.landed&&!this.contested){
      this.contested=true
      this.walk('rival',a)
      this.h.call('action:sfx','event',a,.35)
    }
    const pc=this.guests.get('rival')
    if(box.visible&&(age>=11.9||age>=7.64&&pc&&flat(pc,a)<1.25)){
      box.visible=false;this.walk('rival',a,'cheer')
    }
  }
  light(i:number){
    this.lamp=i+1
    this.h.call('storm:light',this.plan.gates[i].pos,180)
  }
  update(dt:number,t:number){
    if(this.clean)return
    const {h,id,motor,elapsed,plan:r}=this
    this.elapsed+=dt
    this.guide.rotation.y=t*1.33
    this.guide.position.y=r.at.y+2.13+.166*sin(2*t)
    motor.step(dt,t,elapsed,this.rolling)
    if(this.pier.length)this.water(dt,t)
    if(id==='drop')this.dropSupplies()
    if(this.lion)this.lion.step(dt,t)
    const d=motor.drivers[0]
    if(this.trophy&&d){
      const c=d.car
      this.trophy.position.copy(c.pos)
      this.trophy.position.y+=c.rig.height+.21+.08*sin(t*3.7)
      this.trophy.rotation.y=t
      this.trophy.visible=d.placed
      if(id==='gold'&&this.live&&this.rolling&&d.placed){
        while(this.freight<this.boxes.length&&d.m>=r.gates[this.freight].m){
          const i=this.freight++
          this.boxes[i].visible=true
          this.boxes[i].userData.time=this.elapsed
          h.call('action:sfx','event',r.gates[i].pos,.27)
        }
        for(const o of this.boxes)if(o.visible&&o.parent===this.kit.root){
          const age=this.elapsed-o.userData.time
          o.position.y=o.userData.floor+.082+1.02*max(0,1-age)+.24*absWave(age)
          o.rotation.y=t
        }
      }
    }
    if(id==='blackout'){
      const stage=this.live?this.lamp:Math.floor(this.elapsed/3)%4
      this.signal=sin(this.elapsed*3.35+stage*1.7)>.31
      this.green.forEach((o,i)=>{
        o.visible=i===stage&&this.signal||this.live&&i<stage
        this.amber[i].visible=!o.visible
      })
    }
    if(!this.live&&this.elapsed-this.lastAlert>=8&&flat(h.pos,r.at)<50){
      this.lastAlert=this.elapsed
      h.call('friend:react',this.lion?.pos??r.at,id==='sprint'||id==='wave'?'cheer':'watch',14)
    }
    if(this.elapsed-this.announced>.26){
      this.announced=this.elapsed
      if(d&&d.placed)this.pin('rival',d.car.pos,'rival',id==='gold'?'黄金运输车':id==='crown'?'移动车王':'领跑车')
      if(this.lion)this.pin('rival',this.lion.pos,'rival','机巧狮')
      if(this.pier.length)this.pin('rival',this.pier[0].rig.root.position,'rival','领航艇')
    }
  }
  clear(){
    if(this.clean)return
    this.clean=true
    for(const key of this.pins)this.h.call('action:pin',key,null,'event')
    for(const key of this.guests.keys())this.h.call('friend:remove',flag+key)
    for(const o of this.goods)this.h.call('object:remove',o)
    for(const o of this.boxes)o.removeFromParent()
    if(this.wet)this.h.call('action:weather','clear',0,owner)
    this.motor.clear()
    this.kit.clear()
  }
}
const absWave=(t:number)=>max(0,1-t*.63)*Math.abs(sin(t*7))
