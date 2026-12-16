import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {compact,lite} from './build-mode'
import type {City} from './city'
import type {DebrisStage,DestructMaterial,DestructPart,DestructSite} from './destruct-api'
import {abs,clamp,cos,max,min,sin,TAU,vec} from './math'
import {WATER} from './render'
import {recoveryFor} from './world-recovery'

export type Fragment=DestructPart&{geo:T.BufferGeometry,hull?:R.ColliderDesc}
type Chip={
  mesh:T.Mesh
  id:string
  body:R.RigidBody
  handle:number
  pos:T.Vector3
  prev:T.Vector3
  q:T.Quaternion
  old:T.Quaternion
  mass:number
  player:boolean
  age:number
  life:number
  velocity:T.Vector3
  sleeping:boolean
  isolated:boolean
}
const up=vec(0,1,0)
const density:Record<DestructMaterial,number>={wood:47,metal:84,glass:76,tile:91,fruit:102,reed:26,cloth:15}
const limit=compact?52:lite?76:112
const released=0x0002ffff,isolated=0x0002fffb
const scratch=vec()
// Retain a bounded pool of visual slots, not native bodies. A retired slot has
// no collider in the shared solver, including during cancellation or a retry.
export class Fragments{
  private pile:Chip[]=[]
  private free:T.Mesh[]=[]
  readonly byCollider=new Map<number,Chip>()
  awake=0
  get count(){return this.pile.length}
  remains(id:string){return this.pile.some(o=>o.id===id)}
  constructor(private city:City,private group:T.Group,private stage:DebrisStage){}
  private remove(i:number){
    const part=this.pile[i]
    if(!part.sleeping)this.awake--
    this.byCollider.delete(part.handle)
    this.stage.world.removeRigidBody(part.body)
    this.stage.dirty()
    part.mesh.visible=false
    this.free.push(part.mesh)
    this.pile.splice(i,1)
  }
  clear(id?:string){
    for(let i=this.pile.length-1;i>=0;i--)if(!id||this.pile[i].id===id)this.remove(i)
  }
  emit(site:DestructSite,parts:Fragment[],push:T.Vector3,force:number,player:boolean,gravity=1,elastic=false,temporary=false){
    const {world}=this.stage,c=cos(site.yaw),s=sin(site.yaw)
    for(const [i,part] of parts.entries()){
      if(this.pile.length>=limit){
        // Reuse unseen fragments first. On a crowded street don't snap a
        // visible pane out from under the player to emit another chip.
        const policy=recoveryFor(this.city)
        let index=this.pile.findIndex(o=>o.sleeping&&!policy.inView(o.pos,1.3))
        if(index<0)index=this.pile.findIndex(o=>!policy.inView(o.pos,1.3))
        if(index<0)break
        this.remove(index)
      }
      const {geo,at:[x,y,z],size:[w,h,d],material}=part
      const p=vec(site.x+c*x+s*z,site.y+y,site.z+c*z-s*x)
      const q=new T.Quaternion().setFromAxisAngle(up,site.yaw+(part.yaw??0))
      const mesh=this.free.pop()??new T.Mesh(geo,this.city.studio.scenery)
      if(!mesh.parent)this.group.add(mesh)
      mesh.geometry=geo
      mesh.visible=true
      mesh.scale.setScalar(1)
      mesh.castShadow=mesh.receiveShadow=true
      mesh.position.copy(p)
      mesh.quaternion.copy(q)
      mesh.name='散落部件 · '+site.kind
      this.stage.cover(p)
      const ball=material==='fruit',mass=clamp(w*h*d*density[material],.075,6.6)
      const a=(i+.37)*TAU/parts.length+site.yaw
      const falling=site.kind==='hanging'||site.kind==='tile'
      const spread=(.65+force*(ball?4.2:2.74))*(.83+.23*cos(i*17))*(falling?.31:1)
      const speed=(.96+force*(falling?1.9:6.8))*clamp(1.05-mass*.06,.65,1)
      const lift=falling?.34+.81*force:.94+force*(1.7+1.25*sin(a*7))+(ball?.7:0)
      const v=vec(push.x*speed+sin(a)*spread,lift,push.z*speed+cos(a)*spread)
      const spin=(3.1+force*8.2)/max(.86,Math.sqrt(mass))
      const body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p.x,p.y,p.z)
        .setRotation(q).setGravityScale(gravity).setLinvel(v.x,v.y,v.z)
        .setAngvel({x:spin*cos(a),y:spin*sin(i*2.3),z:-spin*sin(a)})
        .setAngularDamping(ball?.89:1.34).setLinearDamping(ball?.23:.34)
        .setCanSleep(true).setCcdEnabled(true))
      // Narrow the coarse part hulls slightly. Adjacent slats touch in the
      // intact drawing, but may not start interpenetrating in the solver.
      // Glass is a tessellated pane. Exact triangular prisms prevent the
      // overlapping bounds of eight facets from launching each other.
      if(material==='glass'&&!part.hull){
        part.hull=R.ColliderDesc.convexHull(new Float32Array(geo.getAttribute('position').array))??undefined
      }
      const shape=part.hull??(ball?R.ColliderDesc.ball(max(.025,.45*min(w,h,d))):
        R.ColliderDesc.cuboid(max(.014,w*.436),max(.014,h*.436),max(.014,d*.436)))
      const col=world.createCollider(shape.setMass(mass).setCollisionGroups(isolated)
        .setRestitution(elastic?.78:ball?.44:material==='glass'?.24:.16).setFriction(ball?.48:.71)
        .setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS|R.ActiveEvents.COLLISION_EVENTS).setContactForceEventThreshold(2.4),body)
      const chip:Chip={mesh,id:site.id,body,handle:col.handle,pos:p,prev:p.clone(),q,old:q.clone(),mass,
        player,age:0,life:temporary?(compact?8:13+(i%3)):0,velocity:v,sleeping:false,isolated:true}
      this.pile.push(chip)
      this.byCollider.set(col.handle,chip)
      this.awake++
    }
    this.stage.dirty()
  }
  pulse(at:T.Vector3,radius:number,power:number,player:boolean){
    for(const chip of this.pile){
      const d=chip.pos.distanceTo(at)
      if(d>=radius)continue
      const impulse=scratch.subVectors(chip.pos,at)
      impulse.y=max(impulse.y,.185)
      impulse.setLength(min(11,power)*(1-d/radius)*chip.mass)
      chip.body.applyImpulse(impulse,true)
      if(chip.sleeping){chip.sleeping=false;this.awake++}
      chip.player=player
    }
  }
  // Read poses after the solver releases its event queue. Old physical props
  // can wake a retired island on a later step, just like a vehicle proxy can.
  step(){
    for(let i=this.pile.length-1;i>=0;i--){
      const o=this.pile[i],b=o.body
      if(b.isSleeping()){
        if(!o.sleeping){
          o.sleeping=true
          o.mesh.position.copy(o.pos)
          o.mesh.quaternion.copy(o.q)
          this.awake--
        }
        continue
      }
      if(o.sleeping){o.sleeping=false;this.awake++}
      const p=b.translation(),q=b.rotation(),v=b.linvel()
      if(!Number.isFinite(p.x+p.y+p.z+q.w)||abs(p.x)>270||abs(p.z)>242||p.y<WATER-1.1||p.y>129){
        this.remove(i)
        continue
      }
      const speed=o.velocity.set(v.x,v.y,v.z).length()
      if(speed>20)b.setLinvel(o.velocity.setLength(20),false)
      o.prev.copy(o.pos)
      o.old.copy(o.q)
      o.pos.set(p.x,p.y,p.z)
      o.q.set(q.x,q.y,q.z,q.w)
      this.stage.cover(o.pos)
      if(o.isolated&&o.age>.26){
        o.isolated=false
        b.collider(0).setCollisionGroups(released)
      }
      if(o.age>3&&speed<.09&&o.q.angleTo(o.old)<.006)b.sleep()
    }
  }
  tick(dt:number,eye:T.Vector3){
    const policy=recoveryFor(this.city)
    for(let i=this.pile.length-1;i>=0;i--){
      const o=this.pile[i]
      o.age+=dt
      if(!o.life){
        if(policy.ready(o,o.pos,dt,'fragment',eye))this.remove(i)
      }else if(o.age>=o.life)this.remove(i)
      else if(o.age>o.life-.56)o.mesh.scale.setScalar((o.life-o.age)/.56)
      else if(o.mesh.scale.x!==1)o.mesh.scale.setScalar(1)
    }
  }
  sample(alpha:number){
    if(!this.awake)return
    for(const o of this.pile)if(!o.sleeping){
      o.mesh.position.lerpVectors(o.prev,o.pos,alpha)
      o.mesh.quaternion.slerpQuaternions(o.old,o.q,alpha)
    }
  }
}
