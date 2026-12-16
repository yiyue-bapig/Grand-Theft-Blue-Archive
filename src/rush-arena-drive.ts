import type {Vector3} from 'three'
import type {Campus} from './campus-api'
import type {City} from './city'
import type {RushRound,RushSession} from './rush-api'
import {makeCar} from './automobile'
import {Car} from './motors-chassis'
import {abs,angle,atan2,clamp,cos,half,hypot,max,min,PI,sin,TAU} from './math'
import {ArenaStage,type Court,blue,red,plum} from './rush-arena-stage'

const paint=[blue,red,0xff9146,plum,0xc787f3,0x72bc67,0xffcb45,0x459a93,0xe473aa,0xb26a4e,0x5795cb]
const pool=new WeakMap<City,Car[]>()
function entrant(city:City,i:number){
  let cars=pool.get(city)
  if(!cars)pool.set(city,cars=[])
  if(!cars[i]){
    const kind=i>=3&&i%2?'sedan':'mini'
    cars[i]=new Car(kind,makeCar(city,kind,paint[i]),city.space)
  }else city.space.dynamic.push(cars[i].body)
  const a=cars[i]
  a.rig.root.visible=a.body.active=false
  a.weatherGrip=1;a.elasticity=0
  city.dynamic.add(a.rig.root)
  return a
}

export class Racer {
  alive=true
  outside=0
  struck=-10
  hitter=-1
  points=0
  delay=0
  leap=0
  previousX=0
  previousZ=0
  aimX=0
  aimZ=0
  pace=0
  retreat=0
  idle=0
  thought=0
  overturned=0
  constructor(readonly id:number,readonly team:number,public car:Car){}
  get pos(){return this.car.pos}
  aim(x:number,z:number,speed:number){this.aimX=x;this.aimZ=z;this.pace=speed}
  drive(dt:number){
    const a=this.car,x=this.aimX-a.pos.x,z=this.aimZ-a.pos.z
    const turn=angle(atan2(x,z)-a.yaw),distance=hypot(x,z),v=a.speed
    this.idle=abs(v)<.65&&this.pace>2&&distance>2.4?this.idle+dt:0
    if(this.idle>.69){this.retreat=.71+.04*(this.id%4);this.idle=0}
    this.retreat=max(0,this.retreat-dt)
    const reverse=this.retreat>0||abs(turn)>2.22&&distance<9
    const error=reverse?angle(PI-turn):turn
    const speed=min(this.pace,reverse?6:16.8)*clamp(1.12-abs(error)*.42,.34,1)
    const steer=clamp(error*(1.84+.074*abs(v)),-1,1)
    const brake=speed<.45||v*(reverse?-1:1)>speed+.6
    const pedal=brake?0:clamp((reverse?-speed:speed)-v,-1,1)
    a.drive(dt,steer,pedal,!brake&&!reverse&&abs(turn)>1.05&&v>7.4,brake)
  }
}

export abstract class ArenaDrive implements RushRound{
  readonly h:Campus
  readonly stage:ArenaStage
  readonly drivers:Racer[]=[]
  readonly player:Racer
  readonly last:boolean
  private density:number
  private flow:boolean
  private closed=false
  private original?:Car['onCollision']
  private pins=new Set<string>()
  private nextSound=0
  private lost=0
  private byCar=new Map<Car,Racer>()
  private oldGrip=1
  private oldElastic=0
  countdown=2.8
  time=0
  ended=false
  protected drove=false
  constructor(readonly s:RushSession,readonly site:Court,count:number){
    const h=this.h=s.h,{city,fleet}=h.g
    this.last=site.id.startsWith('last')
    this.stage=new ArenaStage(city,site)
    this.density=fleet.density;this.flow=fleet.freeResponse
    s.cleanup(()=>this.dispose())
    fleet.trafficLevel(0);fleet.freeResponse=false
    const kind=this.last?'sedan':'mini'
    if(!this.spawn(kind)||!fleet.active)throw Error('请在起点附近腾出发车位')
    this.stage.build()
    this.player=new Racer(0,0,fleet.active)
    this.attach(fleet.active)
    this.drivers.push(this.player)
    for(let i=1;i<count;i++){
      const a=entrant(city,i-1)
      const d=new Racer(i,this.last?i:i>>1,a)
      this.drivers.push(d)
      this.byCar.set(a,d)
      a.onCollision=this.contact
    }
    h.cue('play:count')
  }
  private spawn(kind:'mini'|'sedan'){
    return this.h.call<boolean|undefined>('car:spawn',kind)??this.h.summon(kind)
  }
  private attach(a:Car){
    this.h.call('car:stock',a,true)
    this.oldGrip=a.weatherGrip;this.oldElastic=a.elasticity
    this.h.g.nitro.readyRace()
    this.original=a.onCollision
    a.onCollision=this.contact
    this.player.car=a
    this.byCar.set(a,this.player)
  }
  private detach(a:Car){
    this.byCar.delete(a)
    a.onCollision=this.original
    a.weatherGrip=this.oldGrip;a.elasticity=this.oldElastic
    this.h.call('car:stock',a,false)
  }
  private contact=(a:Car,b:Car,speed:number,slip:number,intoA?:number,intoB?:number)=>{
    const l=this.byCar.get(a),r=this.byCar.get(b)
    if(!l||!r){this.original?.(a,b,speed,slip,intoA,intoB);return}
    if(this.ended||this.countdown>0||speed<1.25||l.delay||r.delay)return
    if(speed>2.7){
      l.struck=r.struck=this.time
      l.hitter=r.id;r.hitter=l.id
      if(this.time>this.nextSound&&(l===this.player||r===this.player)){
        this.nextSound=this.time+.29
        this.h.cue('fender',a.impactPoint,min(1,speed/15))
      }
    }
    this.contactRule(l,r,speed)
  }
  protected contactRule(_a:Racer,_b:Racer,_speed:number){}
  protected abstract think(d:Racer):void
  protected abstract rules(dt:number):void
  protected abstract status():void
  protected controls(){}
  protected pin(key:string,p:Vector3,label:string,kind='goal'){
    key='arena:'+key
    this.pins.add(key);this.h.call('action:pin',key,p,kind,label)
  }
  protected announce(title:string,text:string){
    this.h.call('action:notice',title,text)
  }
  protected reward(kind:string,points:number,text:string){
    this.h.call('action:score',kind,points,text,this.player.pos)
  }
  protected finish(stars:number,points:number,text:string){
    if(this.ended)return
    this.ended=true
    if(stars>0)this.s.finish(stars,Math.round(points),text)
    else this.s.fail(text,Math.round(points))
  }
  private snap(a:Car){
    const {walker:w,presentation,lens,fleet,rides}=this.h.g
    w.pos.copy(a.rig.seat).applyQuaternion(a.rig.root.quaternion).add(a.pos)
    w.yaw=w.motion.yaw=a.yaw
    w.vel.copy(a.vel)
    w.motion.speed=0
    lens.reset(a.yaw)
    presentation.snap(fleet.all,rides.all,w.pos,a.yaw)
  }
  protected setCar(d:Racer,x:number,z:number,yaw:number){
    const a=d.car,q=this.site
    a.wear.reset()
    a.place(q.x+x,q.y,q.z+z,yaw)
    a.suspension(1/60);a.sync()
    a.body.active=a.rig.root.visible=true
    d.previousX=a.pos.x;d.previousZ=a.pos.z
    d.retreat=d.outside=d.overturned=d.thought=d.idle=0
    d.aim(a.pos.x,a.pos.z,0)
    if(d===this.player)this.snap(a)
    else a.rig.update(0,0,0,false,false,this.h.time,true)
  }
  protected shutdown(d:Racer){
    d.alive=false
    if(d===this.player)return
    d.car.halt();d.car.body.active=d.car.rig.root.visible=false
  }
  protected renew(d:Racer){
    const {x,y,z,w,d:depth}=this.site
    for(let i=0;i<16;i++){
      const a=TAU*((d.id*3+i)%16)/16
      const px=sin(a)*(w-5),pz=cos(a)*(depth-5)
      if(!d.car.clear(x+px,y,z+pz,a+PI,.37))continue
      this.setCar(d,px,pz,a+PI)
      d.delay=1.35
      if(d===this.player)this.announce('备用车就位','稍后继续参赛')
      return
    }
    d.delay=.3
  }
  private recover(dt:number){
    const {fleet}=this.h.g
    if(this.last){this.finish(0,0,'驾驶席已空，退出本轮');return}
    this.lost+=dt
    if(this.lost>5)return this.finish(0,0,'找不到可用的备用车')
    this.s.status('正在调派备用车',0)
    if(this.lost<1.05||this.h.g.transferring)return
    const a=this.player.car
    this.detach(a)
    if(this.spawn('mini')&&fleet.active){
      this.attach(fleet.active)
      this.renew(this.player)
      this.lost=0
    }else this.attach(a)
  }
  tick(dt:number){
    if(this.ended||this.closed)return
    const {h,player:p}=this,{fleet}=h.g
    if(fleet.active!==p.car){this.recover(dt);return}
    if(fleet.density>0)fleet.trafficLevel(0)
    fleet.freeResponse=false
    // Damage may arrive outside a chassis step. Replace a stopped vehicle
    // before ordinary street evacuation can move its driver off the deck.
    if(!this.last&&p.car.wear.disabled)this.renew(p)
    h.use('KeyF')
    if(this.countdown>0){
      h.block()
      const n=Math.ceil(this.countdown)
      this.countdown=max(0,this.countdown-dt)
      this.s.status('准备发车 · '+n,0)
      if(!this.countdown)h.cue('play:start')
      else if(Math.ceil(this.countdown)!==n)h.cue('play:count')
      return
    }
    if(p.delay>0)h.block()
    else{
      if(h.down('KeyW')||h.down('KeyS')||h.down('ShiftLeft')||h.hit('KeyE'))this.drove=true
      this.controls()
    }
    for(const d of this.drivers){
      if(!d.alive)continue
      d.previousX=d.pos.x;d.previousZ=d.pos.z
      d.leap=max(0,d.leap-dt)
      const a=d.car
      if(this.site.id==='last-tower')a.elasticity=.79
      else a.elasticity=this.last?0:.24
      const tea=this.site.id==='last-tea'
      if(d!==p)a.weatherGrip=p.car.weatherGrip
      if(tea)a.weatherGrip=.83
    }
  }
  after(dt:number,t:number){
    if(this.ended||this.closed||this.countdown>0||this.h.g.fleet.active!==this.player.car)return
    this.time+=dt
    const {site:q}=this
    for(const d of this.drivers){
      if(!d.alive)continue
      const a=d.car
      if(d.delay>0)d.delay=max(0,d.delay-dt)
      if(d!==this.player){
        a.wear.tick(dt)
        if(d.delay>0)a.drive(dt,0,0,false,true)
        else{
          if((d.thought-=dt)<=0){this.think(d);d.thought=.086+(d.id%3)*.012}
          d.drive(dt)
        }
        a.rig.update(dt,a.speed,a.steer,a.brake,true,t,true)
      }
      d.overturned=a.overturned?d.overturned+dt:0
      if(!this.last&&(a.wear.disabled||d.overturned>1.55||a.pos.y<q.y-.47||
        abs(a.pos.x-q.x)>q.w+1.2||abs(a.pos.z-q.z)>q.d+(q.id==='soccer'?3.6:1.2)))this.renew(d)
    }
    this.rules(dt)
    if(!this.ended)this.status()
  }
  private returnCar(a:Car){
    const {site:q,h}=this,[x,y,z]=q.at
    const yaw=q.id==='last-tea'?-1.08:q.id==='cargo'?half:0
    a.wear.reset()
    for(const d of [0,3.1,5.6,8.6])for(let i=0;i<(d?8:1);i++){
      const u=x+d*sin(i*PI/4),v=z+d*cos(i*PI/4)
      const g=h.g.city.space.ground(u,v,y+.45,a.body,false)
      if(!g.body||abs(g.height-y)>.35||!a.clear(u,g.height,v,yaw,.15))continue
      a.place(u,g.height,v,yaw);a.suspension(1/60);a.sync()
      if(h.g.fleet.active===a)this.snap(a)
      return true
    }
    return false
  }
  private returnWalker(){
    // Cancelling during a replacement may leave the driver on foot.
    // Check the returned vehicle as well as other traffic at the entrance.
    const {h}=this,[x,y,z]=this.site.at,space=h.g.city.space
    for(const radius of [0,2.4,3.6,5.8,8.2])for(let i=0;i<(radius?12:1);i++){
      const a=i*PI/6,u=x+sin(a)*radius,v=z+cos(a)*radius
      const floor=space.ground(u,v,y+.35,undefined,false)
      if(!floor.body||abs(floor.height-y)>.32||space.obstacle(u,floor.height+.035,v,.35,1.78))continue
      if(h.go([u,floor.height,v],a+PI))return
    }
  }
  dispose(){
    if(this.closed)return
    this.closed=true
    const {h}=this,{fleet}=h.g
    for(const key of this.pins)h.call('action:pin',key,null)
    const bodies=h.g.city.space.dynamic
    for(const d of this.drivers){
      if(d===this.player)continue
      this.shutdown(d)
      d.car.rig.root.removeFromParent()
      d.car.onCollision=undefined
      const i=bodies.indexOf(d.car.body)
      if(i>=0)bodies.splice(i,1)
    }
    this.stage.dispose()
    if(this.player){
      const a=this.player.car
      this.detach(a)
      h.g.nitro.stop()
      if(!this.returnCar(a)){
        if(fleet.active===a)fleet.recover()
        else h.call('car:recall',a)
      }
      if(!fleet.active&&!h.g.transferring)this.returnWalker()
    }
    fleet.freeResponse=this.flow;fleet.trafficLevel(this.density)
  }
}
