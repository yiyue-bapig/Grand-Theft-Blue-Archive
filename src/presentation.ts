import {Object3D,Quaternion,Vector3} from 'three'
import type {Kisaki} from './kisaki'
import type {DriverView} from './contracts'
import {clamp,mix,vec} from './math'
import {through,type DoorEnd} from './venue-door'

const vertical=vec(0,1,0),doorRotation=new Quaternion()

type Vehicle=DriverView & {rig:{root:Object3D}}

// Simulation owns the colliders and gameplay coordinates. Only the scene
// graph is sampled between fixed ticks. Always restore it before another
// tick, even when several renders occurred without a simulation step.
class Span {
  private readonly from=vec()
  private readonly to=vec()
  private readonly qa=new Quaternion()
  private readonly qb=new Quaternion()
  private moved=false
  private rotated=false
  constructor(readonly node:Object3D){this.start();this.end()}
  start(){
    this.from.copy(this.node.position)
    this.qa.copy(this.node.quaternion)
  }
  crossDoor(from:DoorEnd,to:DoorEnd,turn:number){
    const q=doorRotation.setFromAxisAngle(vertical,turn)
    through(this.from,from,to);through(this.to,from,to)
    through(this.node.position,from,to)
    this.qa.premultiply(q);this.qb.premultiply(q)
    this.node.quaternion.premultiply(q)
  }
  end(snap=false){
    this.to.copy(this.node.position)
    this.qb.copy(this.node.quaternion)
    const d=this.to.distanceToSquared(this.from)
    this.moved=!snap&&d>1e-14&&d<2.25
    this.rotated=!snap&&d<2.25&&1-Math.abs(this.qa.dot(this.qb))>1e-11
    return this.moved||this.rotated
  }
  apply(k:number){
    if(this.moved)this.node.position.lerpVectors(this.from,this.to,k)
    if(this.rotated)this.node.quaternion.slerpQuaternions(this.qa,this.qb,k)
  }
  restore(){
    if(this.moved)this.node.position.copy(this.to)
    if(this.rotated)this.node.quaternion.copy(this.qb)
  }
}

class VehicleSpan {
  private readonly parts:Span[]=[]
  readonly changing:Span[]=[]
  readonly view:DriverView
  beforeSpeed=0
  live=false
  constructor(readonly vehicle:Vehicle){
    const root=vehicle.rig.root
    // Includes sprung body, wheels, handlebars, pedals and door hinges.
    // Submeshes sharing a parent keep their authored local matrices.
    root.traverse(n=>{
      if(n===root||n.type==='Group'||n.name==='前轮'||n.name==='后轮'||n.name==='方向盘'||n.name==='通勤乘客')this.parts.push(new Span(n))
    })
    this.view={pos:root.position,kind:vehicle.kind,body:vehicle.body,speed:vehicle.speed,yaw:vehicle.yaw}
    this.beforeSpeed=vehicle.speed
  }
  begin(){
    this.beforeSpeed=this.vehicle.speed
    for(const p of this.parts)p.start()
  }
  end(){
    this.changing.length=0
    for(const p of this.parts)if(p.end(!this.live))this.changing.push(p)
    if(!this.live)this.beforeSpeed=this.vehicle.speed
  }
  display(k:number){
    for(const p of this.changing)p.apply(k)
    const rotation=this.vehicle.rig.root.rotation
    this.view.yaw=rotation.y
    this.view.pitch=rotation.x
    this.view.roll=rotation.z
    this.view.speed=mix(this.beforeSpeed,this.vehicle.speed,k)
  }
}

export class Presentation {
  private readonly actorSpans:Span[]
  private readonly animated:Span[]=[]
  private readonly pool=new Map<DriverView,VehicleSpan>()
  private shown=false
  private priorStyle=0
  private priorExchange=0
  private fraction=1
  get alpha(){return this.shown?this.fraction:1}
  constructor(private actor:Kisaki){
    // The grip lives under the avatar root, outside the bone hierarchy.
    // Sample it on the very same tick as the wrist that positioned it.
    this.actorSpans=[new Span(actor.root),new Span(actor.gearAnchor),new Span(actor.exchangeAnchor),...actor.bones.map(b=>new Span(b))]
  }
  restore(){
    if(!this.shown)return
    for(const p of this.animated)p.restore()
    for(const o of this.pool.values())if(o.live)for(const p of o.changing)p.restore()
    this.shown=false
  }
  begin(){
    this.restore()
    this.priorStyle=this.actor.gearPose.style
    this.priorExchange=this.actor.gearPose.reload??0
    for(const p of this.actorSpans)p.start()
    for(const o of this.pool.values())if(o.live)o.begin()
  }
  // Rebase the start sample before finish() captures the end of the tick.
  // Children are local to the actor. Vehicles stay in their original scene.
  crossDoor(from:DoorEnd,to:DoorEnd,turn:number){
    this.actorSpans[0].crossDoor(from,to,turn)
    this.actor.crossDoor(turn)
  }
  finish(cars:readonly Vehicle[],rides:readonly Vehicle[],force=false){
    // Keep the original fixed-step endpoints. Only interpolate and restore
    // transforms that actually changed, including children of parked cars.
    this.animated.length=0
    for(const p of this.actorSpans)if(p.end(force))this.animated.push(p)
    for(const o of this.pool.values())if(!o.vehicle.rig.root.visible||o.vehicle.rig.root.userData.sinking)o.live=false
    for(const group of [cars,rides])for(const v of group){
      let s=this.pool.get(v)
      if(!s){s=new VehicleSpan(v);this.pool.set(v,s)}
      if(force)s.live=false
      s.end();s.live=true
    }
  }
  sample(alpha:number){
    const k=this.fraction=clamp(alpha,0,1)
    for(const m of this.pool.values())if(m.live)m.display(k)
    for(const p of this.animated)p.apply(k)
    this.shown=true
  }
  // Sample the detachable meshes on the same timeline as both wrists.
  // A cancel, swap, or completed gesture must release them immediately.
  get exchange(){
    const {style,reload=0}=this.actor.gearPose
    return this.shown&&style===this.priorStyle&&reload>this.priorExchange&&reload-this.priorExchange<.05?
      mix(this.priorExchange,reload,this.fraction):reload
  }
  view(driver:DriverView|null):DriverView|null{
    if(!driver)return null
    const span=this.pool.get(driver)
    return this.shown&&span?.live?span.view:driver
  }
  // Explicit travel, spawn and recovery are discontinuities. Do not
  // interpolate across the map or back to the previous vehicle.
  snap(cars:readonly Vehicle[],rides:readonly Vehicle[],pos:Vector3,yaw:number){
    this.actor.root.position.copy(pos)
    this.priorStyle=0
    this.actor.root.rotation.set(0,yaw,0,'YXZ')
    this.finish(cars,rides,true)
    this.shown=false
  }
}
