import type {Vector3} from 'three'
import type {Piece} from './prop-world'
import type {Campus} from './campus-api'
import type {IncidentScene} from './incident-scene'
import {Shipment} from './incident-cargo'
import {crossed,flat,near,type Plan} from './incident-routes'
import {abs,cos,max,min,sat,sin,vec} from './math'

type Finish=(stars:number,summary:string,score:number)=>void
type Heat={level:number;arrest:number}
export class Round{
  private readonly h:Campus
  private readonly r:Plan
  private readonly prev=vec()
  private readonly taken=new Set<number>()
  private count=0
  private hold=0
  private hold2=0
  private total=0
  private countdown=2.5
  private ready=false
  private rush=false
  private started=false
  private dead=false
  private mistakes=0
  private oldHeat=-1
  private sensitivity=0
  private elapsed=0
  private readonly shipment?:Shipment
  get preparing(){return !this.started&&!!this.r.track&&this.r.id!=='beast'}
  get remaining(){return max(0,this.preparing?30-this.scene.elapsed:this.r.spec[4]-this.elapsed)}
  constructor(readonly scene:IncidentScene,private complete:Finish){
    this.r=scene.plan;this.h=scene.h
    this.prev.copy(this.h.pos)
    if(this.r.id==='gold')this.shipment=new Shipment(scene)
  }
  clear(){
    this.dead=true
    if(this.oldHeat>=0){
      this.h.call('heat:floor',-1)
      this.h.call('heat:set',this.oldHeat)
      this.oldHeat=-1
    }
    this.shipment?.clear()
    this.scene.clear()
  }
  private end(stars:number,summary:string,bonus=0){
    if(this.dead)return
    this.dead=true
    const score=stars?Math.round(max(80,160+190*stars+270*sat(1-this.elapsed/this.r.spec[4])-this.mistakes*22+bonus)):0
    if(stars){
      this.h.call('friend:react',this.h.pos,'cheer',16)
      this.h.call('action:score','event',70+stars*46,this.r.spec[1],this.h.pos,score)
      this.h.call('event:win',this.r.id,this.r.spec[1])
    }
    this.complete(stars,summary+' · '+(this.preparing?this.scene.elapsed:this.elapsed).toFixed(1)+' 秒',score)
  }
  private ranked(message:string){
    const ratio=this.elapsed/this.r.spec[4]+this.mistakes*.087
    this.end(ratio<.53?3:ratio<.82?2:1,message)
  }
  private cue(label?:string){
    this.h.cue('play:hit')
    if(label)this.h.call('action:score','collect',65,label,this.h.pos)
  }
  private info(label:string,detail:string,q:Vector3,fraction:number,show=true){
    this.scene.target(q,label,show)
    this.h.status(this.r.spec[1]+(this.preparing?' · 准备 ':' · ')+Math.ceil(this.remaining)+' 秒',detail,sat(fraction),84)
  }
  private use(label:string,fn:()=>void){
    this.h.offer(label,()=>{if(!this.dead&&this.h.task?.id==='incidents:'+this.r.id)fn()},88)
  }
  private foot(){
    const g=this.h.g
    return !g.active&&g.walker.grounded&&g.walker.canBoard&&!g.walker.swimming
  }
  private close(q:Vector3,r=2.2){return this.foot()&&near(q,this.h.pos,r)}
  caught(){if(this.r.id==='chase'&&this.started)this.end(0,'追逐中被拦停')}
  horn(){
    if(this.dead||!this.h.g.active)return
    this.calm()
  }
  private calm(){
    const animal=this.scene.lion
    if(!animal?.signal(this.h.pos))return
    this.cue('机巧狮回应')
    if(animal.signals>=3)this.ranked('机巧狮平静下来了')
  }
  impact(power:number){
    if(this.dead)return
    if(power>.62&&this.started)this.shipment?.impact()
    if(power>.2&&this.sensitivity<=0&&this.started){
      this.mistakes++
      this.sensitivity=1
    }
  }
  update(dt:number,t:number){
    if(this.dead)return
    if(!this.preparing)this.elapsed+=dt
    this.sensitivity=max(0,this.sensitivity-dt)
    if(this.elapsed>=this.r.spec[4]){this.end(0,'没能在限定时间内完成');return}
    const {h,r,scene}=this
    scene.update(dt,t)
    if(this.preparing&&!this.remaining){this.end(0,'准备时间已过，请在起点备好载具');return}
    this.shipment?.update()
    switch(r.id){
      case 'blackout':this.lamps();break
      case 'beast':{
        const beast=scene.lion!,q=beast.pos
        const ok=beast.ready&&near(h.pos,q,5.25)
        const cue=h.g.active?'鸣笛回应':'安抚机巧狮'
        this.info('机巧狮',beast.signals+'/3 · '+(ok?cue:beast.ready?'灯环变绿，快靠近':'追上它，等灯环变绿'),q,beast.signals/3,false)
        if(ok&&this.foot())this.use(cue,()=>this.calm())
        break
      }
      case 'drop':this.supply();break
      case 'storm':this.rescue();break
      case 'crash':this.road();break
      default:
        if((this.shipment&&this.started)||this.driving(dt)){
          if(this.shipment)this.gold(this.shipment)
          else if(r.id==='crown')this.crown(dt)
          else this.race(dt)
        }
    }
    this.prev.copy(h.pos)
  }
  private driving(dt:number){
    const {h,r}=this,water=r.id==='wave',name=water?'游船':'汽车'
    const rider=water?h.g.rides.active?.kind==='boat':!!h.g.fleet.active
    if(!rider){
      if(!this.started){this.ready=false;this.countdown=2.5}
      this.info('集合点',h.g.active?'先下车，换乘'+name:'在起点按互动键召唤'+name, r.at,0)
      if(!h.g.active&&flat(h.pos,r.at)<11&&(this.foot()||water&&h.g.walker.swimming))this.use('召唤'+name,()=>{
        const yaw=h.g.walker.yaw
        h.g.walker.yaw=r.yaw
        if(!h.summon(water?'boat':'sedan')){
          h.g.walker.yaw=yaw
          h.say('空间不足，请靠近起点再试')
        }
      })
      return false
    }
    const v=h.g.active!
    if(!this.ready){
      if(!near(h.pos,r.at,11)){
        this.info('起跑区','回到起跑区准备发车',r.at,0)
        return false
      }
      this.ready=true
      h.cue('play:count')
    }
    if(this.countdown>0){
      const before=Math.ceil(this.countdown)
      this.countdown-=dt
      if(flat(h.pos,r.at)>13){
        if(!this.rush){this.mistakes+=2;h.say('提前出发，请回到起跑区')}
        this.rush=true;this.ready=false;this.countdown=2.5
        return false
      }
      const next=r.gates[0]
      this.info('前进方向','准备出发 · '+before+' · 对准蓝色标记',next.pos,1-this.countdown/2.5)
      if(this.countdown>0){
        if(Math.ceil(this.countdown)!==before)h.cue('play:count')
        return false
      }
      this.started=this.scene.rolling=true
      this.prev.copy(v.pos)
      if(r.id==='chase'){
        this.oldHeat=h.call<Heat|undefined>('heat:state')?.level??h.g.fleet.stars??0
        h.call('heat:floor',2)
        h.call('heat:set',max(2,this.oldHeat))
      }
      h.cue('play:start')
    }
    return true
  }
  private race(dt:number){
    const {scene,r,h}=this,gates=r.gates,water=r.id==='wave'
    const v=h.g.active!,speed=abs(v.speed)
    if(this.count===gates.length){
      scene.clearTarget()
      const heat=h.call<Heat|undefined>('heat:state')
      if(speed>=3&&this.prev.distanceToSquared(v.pos)<2.25)this.hold+=dt
      h.status('高速追逐 · 尾声','继续行驶 '+Math.ceil(max(0,12-this.hold))+' 秒 · 拦停 '+Math.floor((heat?.arrest??0)*100)+'%',sat(this.hold/12),84)
      if(this.hold>=12)this.ranked('通过六道蓝门，追逐完成')
      return
    }
    const gate=gates[this.count],bonus=water&&this.count%3===1
    const z=(v.pos.x-gate.pos.x)*sin(gate.yaw)+(v.pos.z-gate.pos.z)*cos(gate.yaw)
    const hint=z>1?'漏门，请回到门前正向通过':bonus?'金星门 · 时速 22 公里以上加分':water?'穿过下一对浮标':'沿路线正向穿门'
    const label=(this.count+1)+' / '+gates.length
    this.info(label,label+' · '+hint,gate.pos,this.count/gates.length,false)
    if(speed<.32||!crossed(this.prev,v.pos,gate,water?4.27:4.14))return
    if(bonus&&speed>=6.1){this.total++;this.cue('金星浮标')}
    else this.cue()
    scene.gates[this.count].visible=false
    this.count++
    if(this.count!==gates.length||r.id==='chase')return
    if(water){
      const place=1+scene.pier.filter(b=>b.m>=r.track!.length).length
      this.end(place===1&&this.total>=2?3:place<=2||this.total>=2?2:1,'快艇第 '+place+' 名 · 金星门 '+this.total+' 个')
    }else{
      const place=1+scene.motor.drivers.filter(d=>d.finished).length
      this.end(4-place,'西岭冲线 · 第 '+place+' 名')
    }
  }
  private gold(load:Shipment){
    const {scene,r,h}=this
    const car=h.g.fleet.active,old=load.owner
    if(!car||car.wear.disabled){
      const p=old?.pos??scene.motor.drivers[0].car.pos
      this.info(old?'载货车':'运输车',load.status+(old?'在原车旁停稳新车可转运':'换乘汽车继续回收'),p,load.size/4)
      if(this.foot())this.use('召唤接应车',()=>{if(!h.summon('sedan'))h.say('请在开阔位置召车')})
      return
    }
    const quiet=abs(car.speed)<1.15
    if(old&&old!==car){
      const ready=quiet&&abs(old.speed)<1.15&&near(car.pos,old.pos,6.5)
      this.info('载货车',load.status+'靠近原车并停稳转运',old.pos,load.size/4)
      if(ready)this.use('转运 '+load.size+' 箱到当前车辆',()=>{
        if(h.g.fleet.active!==car||load.owner!==old||!near(car.pos,old.pos,6.5))return
        load.transfer(car)
        this.cue()
      })
      return
    }
    if(!scene.motor.drivers[0]?.placed){
      this.info('出发点','等待运输车驶入',r.at,0)
      return
    }
    let nearest=-1,d=Infinity
    for(let i=0;i<scene.boxes.length;i++){
      const o=scene.boxes[i]
      if(!load.canTake(i))continue
      const q=o.position,f=flat(q,h.pos)
      if(near(h.pos,q,2.89)&&abs(car.speed)>.45&&this.prev.distanceToSquared(h.pos)<2.25){
        this.cue(load.take(i,car)?'回收金箱':undefined)
      }else if(f<d){d=f;nearest=i}
    }
    const n=load.size
    if(load.deliverable){
      const goal=r.gates.at(-1)!.pos
      this.info('金箱接收点',load.status+(n===3?'可补齐第四箱，或停稳交付':'满载，前往接收点停稳交付'),goal,n/4)
      if(quiet&&near(h.pos,goal,5.8))this.use('交还 '+n+' 箱黄金',()=>{
        if(car!==h.g.fleet.active||load.owner!==car||load.size!==n||!near(h.pos,goal,5.8)||abs(car.speed)>=1.15)return
        const perf=h.call<{best:number;assisted:boolean}|undefined>('action:performance')
        const clean=!load.spills&&load.damage<.08
        const fast=this.elapsed<r.spec[4]*.42
        const chain=perf&&!perf.assisted&&perf.best>=3
        const bonus=(clean?70:0)+(fast?70:0)+(chain?50:0)
        const style=load.distance>=185?'绕行':'直送'
        const key='gold:'+style+n
        const pb=!perf?.assisted&&this.elapsed<h.read(key,Infinity)&&h.save(key,this.elapsed)
        const summary=style+n+'/4'+(clean?' · 平稳':'')+(fast?' · 极速':'')+(chain?' · 连击':'')+
          (bonus?' +'+bonus+' 分':'')+(pb?' · 新纪录':'')
        this.end(n===4&&clean&&!this.mistakes?3:n===4?2:1,summary,bonus)
      })
      return
    }
    const q=nearest<0?scene.motor.drivers[0].car.pos:scene.boxes[nearest].position
    this.info(nearest<0?'运输车':'金箱',load.status+(nearest<0?'跟上运输车，等金箱落下':'驾车穿过金箱即可回收'),q,n/4)
  }
  private crown(dt:number){
    const d=this.scene.motor.drivers[0],v=this.h.g.active!
    if(!d?.placed){this.info('发车区','等待车王驶入',this.r.at,0);return}
    const c=d.car,q=c.pos,x=v.pos.x-q.x,z=v.pos.z-q.z
    const lead=x*c.body.s+z*c.body.c,side=abs(x*c.body.c-z*c.body.s)
    const valid=side<=6.6&&cos(v.yaw-c.yaw)>.43&&v.speed>3&&this.prev.distanceToSquared(v.pos)<2.25
    if(this.hold<4){
      const line=valid&&lead< -3&&lead>=-23
      this.hold=max(0,this.hold+(line?dt:-.1*dt))
      this.info('车王',line?'跟车认证中 · '+this.hold.toFixed(1)+'/4 秒':'同向跟在皇冠车后 3 至 23 米',q,this.hold/4)
      if(this.hold>=4){this.hold=4;this.cue('取得超车资格')}
      return
    }
    const ahead=valid&&lead>3.5&&lead<53
    this.hold2=max(0,this.hold2+(ahead?dt:-dt*.8))
    this.info('车王',ahead?'持续领先 · '+this.hold2.toFixed(1)+'/4 秒':lead>=53?'离得太远，靠近车王':'超越皇冠车，保持同向领先',q,this.hold2/4)
    if(this.hold2>=4)this.ranked('移动车王挑战成功')
  }
  private supply(){
    const {scene,h}=this,i=scene.drop,q=this.r.gates[i].pos
    const o=scene.boxes[i],collected=this.taken.has(i)
    if(!o.visible&&i===2){
      const n=this.taken.size
      this.end(n===3?3:n===2?2:0,'拿到补给 '+n+'/3 箱')
      return
    }
    const target=!o.visible?this.r.gates[i+1].pos:q
    const text=!o.visible?(collected?'已拿到，去下一站':'同学先拿到了，去下一站'):!scene.landed?'补给正在降落':'抢先拿到补给'
    this.info('空投 '+(i+1)+'/3',h.g.active?'下车后拾取补给':text+' · 已获 '+this.taken.size+' 箱',target,this.taken.size/3)
    if(o.visible&&scene.landed&&this.close(q))this.use('领取空投',()=>{
      if(collected||!o.visible)return
      this.taken.add(i);o.visible=false
      h.g.walker.greet('pick',q);this.cue('空投到手')
    })
  }
  private rescue(){
    const {h,scene,r}=this
    if(this.count<2){
      const i=this.count,q=scene.guests.get(String(i))!
      this.info('等候的同学',i+'/2 · 靠近后按互动键邀请同行',q,i/3)
      if(near(q,h.pos,h.g.active?4.3:2.5)&&abs(h.g.active?.speed??0)<.82)this.use('邀请同行',()=>{
        if(!scene.escort(i)){h.say('请靠近同学再试');return}
        this.count++;this.cue()
      })
      return
    }
    const dest=r.gates[2].pos
    let count=0
    for(let i=0;i<2;i++)if(scene.aboard(i)||near(scene.guests.get(String(i))!,dest,7))count++
    this.info('避风棚','在棚边集合 · 到场 '+count+'/2 人',dest,.64+count*.18)
    if(count===2&&near(h.pos,dest,4.68)&&abs(h.g.active?.speed??0)<.72)this.use('确认两人到场',()=>{
      for(let i=0;i<2;i++)scene.release(i,dest)
      this.ranked('两位同学都已抵达避风棚')
    })
  }
  private lamps(){
    const {scene,h,count}=this,q=this.r.gates[count].pos
    this.info('应急灯 '+(count+1)+'/4',h.g.active?'停稳下车后点亮':scene.signal?'绿灯 · 现在点亮':'等待绿灯亮起',q,count/4)
    if(this.close(q)&&!this.sensitivity)this.use('点亮应急灯',()=>{
      if(!scene.signal){this.mistakes++;this.sensitivity=.52;h.cue('play:miss');return}
      scene.light(count);this.cue('恢复照明')
      if(++this.count===4)this.ranked('四盏应急灯全部点亮')
    })
  }
  private road(){
    const {scene,h}=this,q=this.r.gates[0].pos
    if(scene.elapsed<2.8){this.info('路边服务点','等待车辆停稳，准备回收散落的货箱',q,0);return}
    const held=h.call<Piece|undefined>('object:held')
    if(this.count<3){
      const n=held?scene.goods.indexOf(held):-1
      if(n>=0&&held){
        this.info('路边服务点','搬到路边交还货箱 · '+this.count+'/3',q,this.count/6)
        if(this.close(q,2.5))this.use('交还货箱',()=>{
          if(h.call('object:remove',held)){this.taken.add(n);this.count++;this.cue()}
        })
        return
      }
      let nearest:Piece|undefined,best=Infinity
      for(const [i,o] of scene.goods.entries()){
        if(this.taken.has(i))continue
        if(o.removed){this.end(0,'货物已移出现场');return}
        const d=o.pos.distanceToSquared(h.pos)
        if(d<best){nearest=o;best=d}
      }
      if(!nearest)return
      const o=nearest
      this.info('散落的货箱',h.g.active?'停车后下车清理':held?'请先腾出双手':o.car?'从车上卸下货箱':'搬回路边 · '+this.count+'/3',o.pos,this.count/6)
      if(!held&&!o.car&&this.close(o.pos,2.05))this.use('拿起货箱',()=>{h.call('object:take',o)})
      return
    }
    const c=scene.motor.wrecks[this.count-3]
    this.info('故障车','检查车辆 · '+(this.count-3)+'/3',c.pos,this.count/6)
    if(this.close(c.pos,c.body.hd+1.23))this.use('协助车辆复位',()=>{
      c.rig.root.userData.indicator=0
      c.wear.reset();this.cue()
      if(++this.count===6)this.ranked('回收货箱 3 个 · 排除故障 3 辆')
    })
  }
}
