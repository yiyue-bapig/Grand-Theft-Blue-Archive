import type {Car} from './motors-chassis'
import type {IncidentScene} from './incident-scene'
import {truckBed,modelOf} from './automobile-models'
import {abs,cos,max,sin,vec} from './math'
import {ground} from './incident-routes'
import {WATER} from './render'

// Keep each case in exactly one place. Reuse its original mesh on the truck
// bed or road; a closed boot stores it out of sight. Never mutate plan.gates
// (shared by retries) or put mission items into the persistent prop store.
export class Shipment{
  owner?:Car
  private loaded=new Set<number>()
  private credited=0
  private last=vec()
  private integrity=1
  private lastSpill=-2
  private optional=-1
  damage=0
  spills=0
  distance=0
  constructor(private s:IncidentScene){}
  get size(){return this.loaded.size}
  private get kg(){return this.size*42}
  get status(){return this.size+'/4 箱 · '+this.kg+' kg · '}
  get deliverable(){return this.size>=3&&this.s.freight===4}
  private markBonus(i:number){
    if(i===this.optional)return
    this.optional=i
    this.s.h.call('action:pin','incidents:extra',i<0?null:this.s.boxes[i].position,'treasure','追加金箱')
  }
  clear(){
    this.markBonus(-1)
    if(this.owner)this.s.h.call('car:gold',this.owner,0)
    this.owner=undefined
    this.loaded.clear()
  }
  transfer(car:Car){
    const {s}=this
    if(this.owner!==car){
      if(this.owner)s.h.call('car:gold',this.owner,0)
      this.owner=car
      this.last.copy(car.pos)
      this.integrity=car.wear.integrity
    }
    s.h.call('car:gold',car,this.kg)
    const bed=modelOf(car)==='truck'&&!s.h.call<unknown[]>('object:cargo',car)?.length
    const frame=car.rig.root.userData.passengerFrame?.()??car.rig.root
    let slot=0
    for(const i of this.loaded){
      const box=s.boxes[i]
      box.visible=bed
      if(bed){
        frame.add(box)
        box.position.set(slot%2?.41:-.41,truckBed.y-.03,truckBed.z+(slot<2?.46:-.46))
        box.rotation.y=0
        box.scale.setScalar(.85)
        slot++
      }else if(box.parent!==s.kit.root)s.kit.root.add(box)
    }
  }
  canTake(i:number){
    const o=this.s.boxes[i]
    return o.visible&&!this.loaded.has(i)&&this.s.elapsed>=(o.userData.unlock??0)
  }
  take(i:number,car:Car){
    this.loaded.add(i)
    this.transfer(car)
    const first=!(this.credited&(1<<i))
    this.credited|=1<<i
    return first
  }
  private drop(i:number){
    const {s,owner:c,last:p}=this
    if(!c)return
    const box=s.boxes[i],q=box.position
    this.loaded.delete(i)
    s.kit.root.add(box)
    box.visible=true
    box.scale.setScalar(1)
    // Use clear ground behind the last known car position. A missing car,
    // a flooded bank or a wall must never strand the delivery.
    q.copy(s.plan.gates[i].pos)
    for(let j=0;j<8;j++){
      const angle=c.yaw+Math.PI*.25*(j+i*2)
      const x=p.x-sin(angle)*(c.body.hd+1.55),z=p.z-cos(angle)*(c.body.hd+1.55)
      const y=ground(s.h.g.city,x,z,p.y)
      if(y<WATER+.35||abs(y-p.y)>1.4||s.h.g.city.space.obstacle(x,y+.12,z,.6,.85))continue
      if(s.boxes.some(b=>b!==box&&b.visible&&b.parent===s.kit.root&&(b.position.x-x)**2+(b.position.z-z)**2<1.6))continue
      q.set(x,y,z)
      break
    }
    box.userData.floor=q.y
    box.userData.time=s.elapsed
    box.userData.unlock=s.elapsed+.68
    this.spills++
  }
  impact(){
    const {owner:c,s}=this
    if(!c||s.h.g.fleet.active!==c||s.elapsed-this.lastSpill<1.15)return
    this.lastSpill=s.elapsed
    for(const i of this.loaded){this.drop(i);break}
    if(this.size)this.transfer(c)
    else this.clear()
    s.h.say('撞落 1 箱 · 驾车返回拾取')
    s.h.cue('play:miss')
  }
  update(){
    const c=this.owner
    if(c){
      const moved=c.pos.distanceTo(this.last)
      this.damage+=max(0,this.integrity-c.wear.integrity)
      this.integrity=c.wear.integrity
      if(!c.body.active||c.wear.wrecked||c.traffic||c.pos.y<WATER+.1||moved>12){
        for(const i of this.loaded)this.drop(i)
        this.clear()
        this.s.h.say('金箱已卸在路边 · 开车重新拾取')
      }else{
        this.last.copy(c.pos)
        if(c===this.s.h.g.fleet.active)this.distance+=moved
      }
    }
    this.s.gates[0].visible=this.deliverable
    this.markBonus(this.deliverable&&this.size===3?this.s.boxes.findIndex((_,i)=>!this.loaded.has(i)):-1)
  }
}
