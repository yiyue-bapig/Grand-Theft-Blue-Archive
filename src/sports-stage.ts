import {Group,type Object3D,type Vector3} from 'three'
import type {Campus} from './campus-api'
import type {Motion,Activity} from './kisaki'
import {type Pt,clamp,min,random,vec} from './math'
import {SportArt,type BallKind} from './sports-gear'
import {catchBall,makeHands} from './sports-ball'

export type Play=(dt:number)=>void
export interface Sport{
  id:string;name:string;rules:string;time:number;start:Pt;yaw?:number;indoor?:boolean
  play:(r:Round)=>Play
}
const names=['晴晴','小菱','莉香','小葵','小夏','可可']
export class Round{
  scene=new Group()
  guests:string[]=[]
  clock=0
  run!:Play
  after?:Play
  random:()=>number
  active=true
  private camera=false
  private hands=makeHands()
  private animation?:{name:Activity;time:number;speed:number;duration:number}
  constructor(readonly h:Campus,readonly art:SportArt,readonly spec:Sport,seed:number){
    this.random=random(seed)
    h.g.city.dynamic.add(this.scene)
  }
  get p(){return this.h.pos}
  get w(){return this.h.g.walker}
  get left(){return Math.max(0,this.spec.time-this.clock)}
  get x(){return this.key('X')}
  key(code:string){return this.h.g.input.label(code.length===1?'Key'+code:code)}
  status(detail:string,fraction=this.left/this.spec.time,caption=''){
    this.h.status((caption||this.spec.name)+' · '+Math.ceil(this.left)+' 秒',detail,clamp(fraction,0,1),80)
  }
  add<T extends Object3D>(o:T,p:Vector3){
    o.position.copy(p);this.scene.add(o);return o
  }
  mesh(k:Parameters<SportArt['mesh']>[0],p:Vector3,scale=1){
    const o=this.add(this.art.mesh(k),p)
    if(scale!==1)o.scale.set(scale,1,scale)
    return o
  }
  ball(k:BallKind,p:Vector3){
    const mesh=this.h.call<Object3D|undefined>('object:mesh',k)
    if(!mesh)throw new Error('没有领到比赛用球')
    return this.add(mesh,p)
  }
  player(i:number,p:Vector3,water=false){
    const id='sports:'+this.spec.id+':'+i
    this.guests[i]=id
    const pos=this.h.call<Vector3|null>('friend:guest',id,p,names[i],(i+1)%4)
    if(!pos&&!water)throw new Error('这次没凑齐同学，请稍后再试')
    return pos??p.clone()
  }
  pin(i:number,p:Vector3,yaw:number,seated=false,action?:string,speed=0,helm?:Object3D){
    return this.h.call<Vector3|undefined>('friend:pin',this.guests[i],p,yaw,seated,action,speed,helm)
  }
  move(i:number,p:Vector3,action?:string,focus?:Vector3){
    this.h.call('friend:move',this.guests[i],p,action,focus)
  }
  remove(i:number){
    if(this.guests[i])this.h.call('friend:remove',this.guests[i])
    this.guests[i]=''
  }
  face(a:number){this.w.yaw=this.w.motion.yaw=a}
  hold(p:Vector3,yaw:number,weight=1){
    this.face(yaw)
    catchBall(this.hands,p,yaw)
    this.hands.weight=weight
    this.w.motion.carry=this.hands
  }
  act(name:Activity,duration:number,start=0,speed=1){this.animation={name,time:start,speed,duration}}
  pose(dt:number){
    if(!this.active)return
    const a=this.animation,actor=this.h.g.actor
    if(a){
      a.time+=dt*a.speed
      if(a.time<a.duration){actor.activity=a.name;actor.activityTime=a.time}
      else{this.animation=undefined;if(actor.activity===a.name)actor.activity=''}
    }
    this.after?.(dt)
  }
  view(yaw:number,pitch:number,distance:number){
    this.camera=true
    this.h.g.lens.setLeisure(yaw,pitch,distance)
  }
  place(pos:Vector3,yaw:number,state:Motion['state'],speed=0){
    const w=this.w
    w.pos.copy(pos);w.vel.set(0,0,0);w.yaw=yaw
    w.motion={state,yaw,speed,dt:1/60,time:this.h.time,vy:0}
  }
  end(stars:number,summary:string,score:number){
    if(!this.active)return
    this.active=false
    if(stars)this.h.call('friend:react',this.p,'cheer',8)
    this.h.finish(stars,stars?min(8,stars*2+1):0,summary,Math.max(0,Math.round(score)))
  }
  clear(){
    this.active=false
    if(this.camera)this.h.g.lens.endLeisure()
    this.scene.removeFromParent()
    for(const id of this.guests)if(id)this.h.call('friend:remove',id)
    if(this.animation&&this.h.g.actor.activity===this.animation.name)this.h.g.actor.activity=''
    if(this.w.motion.carry===this.hands)this.w.motion.carry=undefined
  }
}
export const grade=(score:number,a:number,b:number,c:number)=>score>=c?3:score>=b?2:score>=a?1:0
export const ground=(p:Vector3,x:number,z:number)=>vec(p.x+x,p.y,p.z+z)
