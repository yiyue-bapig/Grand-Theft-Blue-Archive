import {Quaternion,Vector3,type Box2} from 'three'
import R from '@dimforge/rapier3d-compat'
import type {DriverView,Person} from './contracts'
import {abs,angle,hypot,vec} from './math'
import {moverGroup} from './prop-terrain'

type Driver=DriverView|Person
type Proxy={driver:Driver,body:R.RigidBody,pos:Vector3,yaw:number,seen:boolean,velocity:Vector3,turn:number,fallen:boolean}
const lyingDown=(a:Driver)=>'kind' in a&&a.kind==='cycle'&&abs(a.roll??0)>1
const axis=vec(0,1,0)
const hiddenWalker=['drive','cycle','boat','sit','hang','climb']
// Every continuous proxy sweep is at most 1.52 m. Admit two sweeps early
// to recover the velocity before any contact, including a reversing bow.
const sweep=1.52
function near(window:Box2,p:Vector3,r:number){
  const pad=2*sweep+r
  return p.x>=window.min.x-pad&&p.x<=window.max.x+pad&&p.z>=window.min.y-pad&&p.z<=window.max.y+pad
}

// Position-based kinematics supply Rapier with both translation and angular
// velocity, so a reversing car or a turning bow can catch a sideways object.
// The proxy has no entry in Space and cannot obstruct the real vehicle.
export class PropContacts{
  private proxies=new Map<Driver,Proxy>()
  private owners=new Map<number,Driver>()
  private rot=new Quaternion()
  constructor(private world:R.World){}
  owner(handle:number){return this.owners.get(handle)}
  speedAt(car:DriverView,point:Vector3,normal?:R.Vector){
    const proxy=this.proxies.get(car)
    if(!proxy)return 0
    const {velocity:v,turn,pos}=proxy
    const vx=v.x+turn*(point.z-pos.z),vz=v.z-turn*(point.x-pos.x)
    return normal?abs(normal.x*vx+normal.z*vz):hypot(vx,vz)
  }
  private make(a:Driver,yaw:number){
    const p=a.pos,body=this.world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased()
      .setTranslation(p.x,p.y,p.z).setRotation(this.rot.setFromAxisAngle(axis,yaw)))
    const add=(shape:R.ColliderDesc,x:number,y:number,z:number)=>{
      const c=this.world.createCollider(shape.setTranslation(x,y,z).setFriction(.41)
        .setCollisionGroups(moverGroup),body)
      this.owners.set(c.handle,a)
    }
    if(!('kind' in a))add(R.ColliderDesc.capsule(.451,.251),0,.705,0)
    else if(lyingDown(a)){
      add(R.ColliderDesc.roundCuboid(.46,.099,.72,.047),0,.15,0)
    }else if(a.kind==='cycle'){
      add(R.ColliderDesc.cuboid(.102,.287,.697),0,.314,0)
      add(R.ColliderDesc.capsule(.31,.235),0,.922,0)
    }else if(a.kind==='boat'){
      const points:number[]=[]
      for(const [z,r] of [[-1.7,.46],[-.9,.702],[-.21,.769],[.669,.725],[1.282,.539],[1.791,.086]]){
        for(const s of [-1,1])points.push(s*r*.741,-.332,z*.94,s*r,.48,z)
      }
      const hull=R.ColliderDesc.convexHull(new Float32Array(points))
      if(hull)add(hull,0,0,0)
    }else{
      const w=a.body?.hw??.812,d=a.body?.hd??1.835
      const height=a.body?a.body.top-a.body.bottom:1.43
      // The space between the wheels is open beneath the engine tray.
      add(R.ColliderDesc.roundCuboid(w-.116,.265,d-.11,.086),0,.524,0)
      add(R.ColliderDesc.roundCuboid(w*.756,.25,d*.535,.078),0,height-.335,-.121)
      for(const s of [-1,1])for(const k of [-1,1]){
        add(R.ColliderDesc.cuboid(.102,.204,.251),s*(w-.15),.219,k*d*.644)
      }
    }
    const proxy={driver:a,body,yaw,pos:p.clone(),seen:true,velocity:vec(),turn:0,fallen:lyingDown(a)}
    this.proxies.set(a,proxy)
    return proxy
  }
  private sync(a:Driver,dt:number){
    const p=a.pos,yaw=a.yaw
    if(!Number.isFinite(p.x+p.y+p.z+yaw))return false
    const proxy=this.proxies.get(a)
    if(!proxy||proxy.fallen!==lyingDown(a)){
      if(proxy)this.release(a,proxy)
      this.make(a,yaw)
      return true
    }
    proxy.seen=true
    // A kinematic body retains its last target. Run the first stationary
    // step to settle its inferred velocity, then leave the target alone.
    if(yaw===proxy.yaw&&p.equals(proxy.pos)){
      if(!proxy.turn&&!proxy.velocity.lengthSq())return false
      proxy.velocity.setScalar(0)
      proxy.turn=0
      return true
    }
    const b=proxy.body,q=this.rot.setFromAxisAngle(axis,yaw),turn=angle(yaw-proxy.yaw)
    // Travel, respawn and garage swaps are jumps, never sweeps across town.
    if(p.distanceToSquared(proxy.pos)>sweep**2||abs(turn)>.53){
      b.setTranslation(p,false)
      b.setRotation(q,false)
      proxy.velocity.setScalar(0)
      proxy.turn=0
    }else{
      proxy.velocity.subVectors(p,proxy.pos).multiplyScalar(1/dt)
      proxy.turn=turn/dt
    }
    proxy.pos.copy(p)
    proxy.yaw=yaw
    b.setNextKinematicTranslation(p)
    b.setNextKinematicRotation(q)
    return true
  }
  private release(a:Driver,p:Proxy){
    for(let i=0,n=p.body.numColliders();i<n;i++)this.owners.delete(p.body.collider(i).handle)
    this.world.removeRigidBody(p.body)
    this.proxies.delete(a)
  }
  step(dt:number,walker:Person,cars:DriverView[],active:DriverView|null,paused:boolean,window?:Box2){
    let changed=false
    for(const p of this.proxies.values())p.seen=false
    if(!active&&!paused&&!hiddenWalker.includes(walker.motion.state)&&(!window||near(window,walker.pos,.251)))
      changed=this.sync(walker,dt)
    for(const a of cars){
      if(a.body?.active===false||a.pos.distanceToSquared(walker.pos)>42**2)continue
      if(window&&!near(window,a.pos,Math.max(2,(a.body?.hw??.812)+(a.body?.hd??1.835))))continue
      if(this.sync(a,dt))changed=true
    }
    for(const p of this.proxies.values())if(!p.seen){this.release(p.driver,p);changed=true}
    return changed
  }
  clear(){
    if(!this.proxies.size)return
    for(const p of this.proxies.values())this.release(p.driver,p)
  }
}
