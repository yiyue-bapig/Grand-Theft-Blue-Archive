import {Mesh} from 'three'
import {Build,GeometrySet,K} from './geometry'
import type {Campus} from './campus-api'
import type {Car} from './motors-chassis'
import {modelOf} from './automobile-models'
import {abs,atan2,angle,clamp,hypot,max,min,vec} from './math'

// A tension-only line. Both chassis still go through the normal tyre, terrain,
// traffic and impact solver. Nothing copies the lead car's position or yaw.
export class TowLine{
  target:Car|null=null
  private lead:Car|null=null
  private cable?:Mesh
  private direction=1
  private slack=1
  private from=vec()
  private to=vec()
  constructor(private h:Campus){}
  private points(a:Car,b:Car,dir:number){
    const ra=a.rig.root,rb=b.rig.root
    this.from.set(0,.478,-a.body.hd+.078).applyQuaternion(ra.quaternion).add(ra.position)
    this.to.set(0,.348,dir*(b.body.hd-.012)).applyQuaternion(rb.quaternion).add(rb.position)
    return this.from.distanceTo(this.to)
  }
  private blocked(a:Car,b:Car,d:number){
    const n=Math.ceil(d/.21),p=this.from,q=this.to
    for(let i=1;i<n;i++){
      const t=i/n
      if(this.h.g.city.space.obstacle(p.x+(q.x-p.x)*t,p.y+(q.y-p.y)*t-.033,
        p.z+(q.z-p.z)*t,.053,.11,a.body,false,b.body))return true
    }
    return false
  }
  private nearest(a:Car){
    let candidate:Car|null=null,near=4.45
    for(const b of this.h.g.fleet.all){
      if(a===b||b.traffic||b.police||b.wear.disabled||b.tumbling||b.rig.root.userData.locked||
        !b.grounded||abs(b.speed)>.86||b.pos.distanceToSquared(a.pos)>121)continue
      const dx=a.pos.x-b.pos.x,dz=a.pos.z-b.pos.z
      if(dx*a.body.s+dz*a.body.c<a.body.hd+.41)continue
      const dir=dx*b.body.s+dz*b.body.c>=0?1:-1
      const d=this.points(a,b,dir)
      if(d>=near||abs(this.to.y-this.from.y)>.98||this.blocked(a,b,d))continue
      const x=this.from.x-this.to.x,z=this.from.z-this.to.z
      if((x*a.body.s+z*a.body.c)<d*.37||(x*b.body.s+z*b.body.c)*dir<d*.26)continue
      candidate=b;near=d;this.direction=dir
    }
    return candidate
  }
  detach(note=''){
    if(!this.target)return false
    this.target.rig.root.userData.tethered=false
    this.target.rig.root.userData.towBrake=false
    if(this.cable){
      this.cable.visible=false
      this.cable.removeFromParent()
    }
    this.target=this.lead=null
    if(note)this.h.say(note)
    return true
  }
  toggle(){
    const h=this.h,a=h.g.fleet.active
    if(!a||modelOf(a)!=='tow')return false
    if(abs(a.speed)>.74||!a.grounded||a.wear.disabled||a.tumbling){
      h.say('请先把救援车停稳');return false
    }
    if(this.detach('拖钩已松开')){h.cue('doorLatch',a.pos,.6);return true}
    const b=this.nearest(a)
    if(!b){
      h.say('让车尾对准未上锁的空车，留出半米到四米，再挂钩。',3200)
      return false
    }
    if(!this.cable){
      const city=h.g.city,set=new GeometrySet(city.space,city.studio.atlas,true),g=new Build(set)
      g.tube([0,0,0],[0,0,1],.025,.025,0x344353,7,K.rubber)
      for(let i=0;i<5;i++){
        const z=.034+i*.215
        g.tube([0,0,z],[0,0,z+.087],.027,.027,0xffb748,7,K.car)
      }
      this.cable=new Mesh(set.get(0,0,0).finish(),city.studio.scenery)
      this.cable.name='牵引绳'
    }
    h.g.city.dynamic.add(this.cable)
    this.cable.visible=true
    this.lead=a;this.target=b
    b.rig.root.userData.tethered=true
    this.slack=max(1.22,this.points(a,b,this.direction))
    this.frame()
    h.cue('doorLatch',b.pos,.74)
    h.say('拖钩已扣紧，缓慢起步。停稳后可松钩。')
    return true
  }
  step(dt:number){
    const a=this.lead,b=this.target
    if(!a||!b)return
    if(a!==this.h.g.fleet.active||!a.body.active||!b.body.active||b.traffic||a.wear.disabled||b.wear.disabled||a.tumbling||b.tumbling){
      this.detach('已解除牵引');return
    }
    this.slack=max(1.22,this.slack-1.28*dt)
    const d=this.points(a,b,this.direction)
    if(d>this.slack+1.74||this.blocked(a,b,d)){
      this.detach('牵引绳受阻或拉得太紧，已松钩');return
    }
    // The unoccupied car has a brake actuator on the tow bar. Apply it
    // before slack lets the rear car coast into the truck's bumper.
    b.rig.root.userData.towBrake=a.brake||d<1.05
    if(d<this.slack-.12)return
    const x=(this.from.x-this.to.x)/d,z=(this.from.z-this.to.z)/d
    const stretch=d-this.slack
    const speed=(a.vel.x-b.vel.x)*x+(a.vel.z-b.vel.z)*z
    // Equal and opposite impulses. The short damping interval absorbs
    // speed differences before a long line can snap tight in a turn.
    const j=clamp((131*stretch+17*speed)*dt,0,28*dt)/(1/a.spec.mass+1/b.spec.mass)
    if(!j)return
    a.vel.x-=j*x/a.spec.mass;a.vel.z-=j*z/a.spec.mass
    b.vel.x+=j*x/b.spec.mass;b.vel.z+=j*z/b.spec.mass
    const error=angle(atan2(this.from.x-b.pos.x,this.from.z-b.pos.z)+(this.direction<0?Math.PI:0)-b.yaw)
    const rate=min(7.6,1.8+hypot(b.vel.x,b.vel.z)*.71)
    const turn=clamp(error*rate*dt,-.028,.028)
    if(abs(turn)>.0001&&b.grounded&&b.clear(b.pos.x,b.pos.y,b.pos.z,b.yaw+turn,0)){
      b.yaw=angle(b.yaw+turn);b.sync()
    }
  }
  frame(){
    if(!this.target||!this.lead||!this.cable)return
    this.cable.scale.z=this.points(this.lead,this.target,this.direction)
    this.cable.position.copy(this.from)
    this.cable.lookAt(this.to)
  }
}
