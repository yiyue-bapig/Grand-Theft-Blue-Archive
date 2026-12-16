import type {Vector3} from 'three'
import type {Campus} from './campus-api'
import {Body} from './space'
import {WATER} from './render'
import {launch} from './rides-models'
import {angle,atan2,clamp,cos,damp,hypot,max,min,sin,TAU,vec} from './math'

const pilot='heat:cutter:pilot'
const arcs=[0,-.42,.42,-.88,.88,-1.46,1.46]

// One pooled launch, using the same hull, gap and overhead constraints as
// a player craft. The mounted student follows the seat, including roll.
export class HarbourPatrol{
  private rig?:ReturnType<typeof launch>
  private body?:Body
  private yaw=0
  private turn=0
  private speed=0
  private throttle=0
  private steer=0
  private next=0
  private spray=0
  private idle=0
  private seat=vec()
  readonly pos=vec()
  constructor(private h:Campus){}
  get active(){return !!this.body}
  clear(){
    if(this.body){
      this.rig!.root.removeFromParent()
      this.h.call('friend:remove',pilot)
      this.body.active=false
      const list=this.h.g.city.space.dynamic,k=list.indexOf(this.body)
      if(k>=0)list.splice(k,1)
      this.body=undefined
    }
    this.next=this.idle=this.spray=this.turn=this.steer=this.speed=this.throttle=0
  }
  private free(x:number,z:number,a:number){
    if(absBound(x,z))return false
    const {space}=this.h.g.city,s=sin(a),c=cos(a)
    for(let k=-1;k<=1;k++){
      const u=x+s*k*1.02,v=z+c*k*1.02
      if(space.obstacle(u,WATER-.19,v,k?.71:.82,1.77,this.body)||
        space.ground(u,v,WATER+.12,undefined,false).height>WATER-.18)return false
    }
    return true
  }
  private deploy(goal:Vector3){
    const {city}=this.h.g
    for(let i=0;i<20;i++){
      const a=(this.h.g.active?.yaw??this.h.g.walker.yaw)+TAU*((7*i)%20)/20
      const distance=i<10?36:26
      const x=goal.x-distance*sin(a),z=goal.z-distance*cos(a)
      if(!this.free(x,z,a)||!this.free(x+3*sin(a),z+3*cos(a),a))continue
      if(!this.rig){
        this.rig=launch(city,0x173d7a)
        this.rig.root.name='玄龙门 · 水上巡查'
      }
      const b=this.body=new Body(x,z,.75,1.70,WATER-.22,WATER+.48,a,'metal','vehicle')
      b.noClimb=true;b.camera=false;b.name=this.rig.root.name
      city.space.dynamic.push(b)
      city.dynamic.add(this.rig.root)
      this.pos.set(x,WATER,z)
      this.yaw=a;this.speed=4
      this.h.call('friend:guest',pilot,this.pos,'玄龙门 · 水巡队',2)
      return true
    }
    return false
  }
  near(target:Vector3,ignore?:Body){
    const d=this.pos.distanceToSquared(target)
    if(d>28**2)return false
    const n=Math.ceil(Math.sqrt(d))
    for(let j=1;j<n;j++){
      const x=this.pos.x+(target.x-this.pos.x)*j/n,z=this.pos.z+(target.z-this.pos.z)*j/n
      if(this.h.g.city.space.obstacle(x,WATER+.05,z,.2,.92,this.body,false,ignore))return false
    }
    return true
  }
  private plan(goal:Vector3,search:boolean,elite:boolean){
    const x=goal.x-this.pos.x,z=goal.z-this.pos.z,d=hypot(x,z)
    const desired=angle(atan2(x,z)-this.yaw)
    let best=-Infinity
    for(const arc of arcs){
      const a=this.yaw+arc,s=sin(a),c=cos(a)
      let run=0
      for(let j=1;j<=6;j++){
        const k=j*1.35
        if(!this.free(this.pos.x+s*k,this.pos.z+c*k,a))break
        run=k
      }
      const score=run+4*cos(arc-desired)+.9*cos(arc-this.steer)
      if(score<=best)continue
      best=score
      this.steer=run<1?1.35:arc+clamp(angle(desired-arc),-.23,.23)
      this.throttle=min(search?4:elite?13.8:11.2,max(0,d-4.45)*1.22,run*1.77)
    }
  }
  update(goal:Vector3,dt:number,t:number,wet:boolean,search:boolean,elite:boolean){
    this.next-=dt
    if(!this.active){
      if(!wet||search||this.next>0)return
      if(!this.deploy(goal)){this.next=1.37;return}
    }
    this.idle=wet?0:this.idle+dt
    if(this.idle>6||goal.distanceToSquared(this.pos)>105**2){this.clear();this.next=3;return}
    if(this.next<=0){
      if(wet)this.plan(goal,search,elite)
      else this.throttle=this.steer=0
      this.next=.21
    }
    this.speed=damp(this.speed,this.throttle,this.speed>this.throttle?4.4:1.23,dt)
    this.turn=damp(this.turn,clamp(2.7*this.steer,-1.32,1.32),4.3,dt)
    const a=this.yaw+this.turn*dt,x=this.pos.x+sin(a)*this.speed*dt,z=this.pos.z+cos(a)*this.speed*dt
    if(this.free(x,z,a)){
      this.yaw=a;this.pos.set(x,WATER,z)
    }else{
      this.speed=this.throttle=0
      if(this.free(this.pos.x,this.pos.z,a))this.yaw=a
    }
    const b=this.body!,{city}=this.h.g
    b.x=this.pos.x;b.z=this.pos.z;b.yaw=this.yaw;b.c=cos(this.yaw);b.s=sin(this.yaw)
    b.ex=Math.abs(b.c)*b.hw+Math.abs(b.s)*b.hd
    b.ez=Math.abs(b.s)*b.hw+Math.abs(b.c)*b.hd
    city.space.relocated(b)
    const {root}=this.rig!
    root.position.copy(this.pos);root.position.y+=.036*sin(t*2.47)
    root.rotation.set(-.006*this.speed,this.yaw,.015*cos(t*2)-.009*this.speed*this.turn,'YXZ')
    this.rig!.pose(this.turn,0,0,true,t,this.speed)
    this.seat.set(0,.458,-.28).applyQuaternion(root.quaternion).add(root.position)
    this.h.call('friend:pin',pilot,this.seat,this.yaw,true,undefined,this.speed,this.rig!.helm)
    if((this.spray-=dt)<0&&this.speed>1){
      city.studio.splash?.(b.x-1.94*b.s,b.z-1.94*b.c,.51)
      this.spray=.24
    }
  }
}
function absBound(x:number,z:number){return Math.abs(x)>263||Math.abs(z)>231}
