import type {Campus,Page} from './campus-api'
import type {City} from './city'
import type {Car} from './motors-chassis'
import {Circuit,lanePoint} from './motors-roads'
import {crossing,type Trail,type Gate} from './races-road'
import {Signs,bayLength,bayWidth} from './races-signs'
import {abs,cos,half,hypot,sin,type Pt} from './math'
import {Book,licenses,type License} from './progress-book'

const exams={
  road:{name:'街区驾驶证',car:'mini',limit:80,par:32,
    rules:'山海大道 · 小车。圆圈内停稳一秒，穿门时保持 12 至 45 公里/时，最后按箭头泊车。'},
  slalom:{name:'绕桩驾驶证',car:'kart',limit:62,par:24,
    rules:'东岸直道 · 卡丁车。交替穿过五道窄门，偏离门心会扣分，最后平行停进车位。'},
  rally:{name:'山路驾驶证',car:'rally',limit:85,par:35,
    rules:'西岸环线 · 拉力车。顺弯穿门，速度尽量保持在 18 至 60 公里/时，驶过方格旗完赛。'}
}
export function route(city:City,id:License){
  const points:Gate[]=[]
  const floor=(x:number,z:number):Pt=>[x,city.space.ground(x,z,.51,undefined,false).height,z]
  const path:Trail={points,start:[0,0,0],yaw:0,origin:0,distance:0}
  const gate=(x:number,z:number,label:string,action:Gate['action'],radius:number,yaw:number)=>{
    const from=points.at(-1)?.pos??path.start,pos=floor(x,z)
    const length=hypot(x-from[0],z-from[2])
    path.distance+=length
    points.push({pos,label,action,radius,yaw,facing:yaw,length,cumulative:path.distance,water:false})
  }
  if(id==='road'){
    path.start=floor(-76,-62.28);path.yaw=half
    gate(-56,-62.28,'直道测速','gate',2.34,half)
    gate(-35,-62.28,'一号停车点','stop',2.59,half)
    gate(-9,-62.28,'公园测速','gate',2.34,half)
    gate(12,-62.28,'二号停车点','stop',2.59,half)
    gate(34,-62.28,'出口测速','gate',2.34,half)
    gate(58,-62.28,'驶入车位','bay',2.6,half)
  }else if(id==='slalom'){
    path.start=floor(207,-55)
    for(let i=0;i<5;i++)gate(i%2?208.6:205.4,-41+i*12,'绕桩 '+(i+1),'gate',1.69,0)
    gate(207,23,'平行停车','bay',2.6,0)
  }else{
    const track=new Circuit(city.roads.find(r=>r.loop)!.points)
    const a=track.at(25,1,0,lanePoint())
    path.start=floor(a.x,a.z);path.yaw=a.yaw
    const lengths=[14,32,48,59,70,84,103,126,146,168,192,215]
    for(const [i,d] of lengths.entries()){
      track.at(25+d,1,0,a)
      gate(a.x,a.z,i===lengths.length-1?'山岭终点':'山路弯道 '+(i+1),'gate',3.73,a.yaw)
    }
  }
  return path
}

export function parked(car:Car,g:Gate){
  if(!car.grounded||car.tumbling||abs(car.speed)>.39)return false
  const x=car.pos.x-g.pos[0],z=car.pos.z-g.pos[2]
  if(abs(car.pos.y-g.pos[1])>.73)return false
  if(g.action==='stop')return hypot(x,z)<g.radius
  const cs=cos(g.facing),sn=sin(g.facing),a=car.yaw-g.facing
  const side=abs(cos(a)),fore=abs(sin(a)),w=car.body.hw,d=car.body.hd
  return cos(a)>.92&&abs(x*cs-z*sn)+w*side+d*fore<bayWidth/2&&abs(x*sn+z*cs)+d*side+w*fore<bayLength/2
}

class Exam{
  private car?:Car
  private density=0
  private flow=false
  private index=0
  private time=0
  private stop=0
  private lastX=0
  private lastZ=0
  private hit=-1
  private penalty=0
  private nextWarning=0
  private count=1.6
  private ended=false
  private get cfg(){return exams[this.id]}
  constructor(private h:Campus,readonly id:License,private trail:Trail,private signs:Signs){}
  start(){
    const {h,trail:r}=this,g=h.g,fleet=g.fleet
    this.density=fleet.density;this.flow=fleet.freeResponse
    h.call('heat:floor',0)
    fleet.freeResponse=false;fleet.trafficLevel(0)
    if(!h.go(r.start,r.yaw)||!h.call('car:spawn',this.cfg.car)){
      this.fail('暂时找不到合适的发车位，请清空起点附近。')
      return
    }
    const c=fleet.active
    if(!c||h.call('car:model')!==this.cfg.car){this.fail('未能分配考试用车。');return}
    this.car=c
    h.call('car:stock',c,true)
    const [x,y,z]=r.start
    let found=false
    // A previously parked vehicle stays where its owner left it.
    for(const back of [0,4.8,9.7])for(const offset of [0,1.9,-1.9]){
      if(found)break
      const u=x-back*sin(r.yaw)+offset*cos(r.yaw),v=z-back*cos(r.yaw)-offset*sin(r.yaw)
      const py=g.city.space.ground(u,v,y+.41,c.body,false).height
      if(abs(py-y)>.41||!c.supported(u,py,v,r.yaw,-2.9)||!c.clear(u,py,v,r.yaw,.04))continue
      c.place(u,py,v,r.yaw)
      c.suspension(1/60);c.sync()
      g.walker.pos.copy(c.rig.seat).applyQuaternion(c.rig.root.quaternion).add(c.pos)
      g.walker.yaw=g.walker.motion.yaw=c.yaw
      g.lens.reset(c.yaw)
      g.presentation.snap(fleet.all,g.rides.all,g.walker.pos,c.yaw)
      found=true
    }
    if(!found){this.fail('起点车道被占，请移开车辆或物件后重试。');return}
    this.lastX=c.pos.x;this.lastZ=c.pos.z
    this.signs.set(r,0)
    h.say(this.cfg.rules,3900)
    h.cue('play:count')
  }
  clear(){
    if(this.ended)return
    this.ended=true
    this.signs.hide()
    const fleet=this.h.g.fleet
    fleet.freeResponse=this.flow
    fleet.trafficLevel(this.density)
    if(this.car)this.h.call('car:stock',this.car,false)
    this.h.call('heat:floor',-1)
  }
  private fail(text:string){if(!this.ended)this.h.finish(0,0,text,0)}
  private next(){
    if(++this.index<this.trail.points.length){
      this.h.cue('play:chime')
      this.signs.set(this.trail,this.index)
      this.stop=0
      return
    }
    const score=Math.max(0,Math.round(1000-this.penalty-5*Math.max(0,this.time-this.cfg.par)))
    if(score<600){this.fail('考核 '+score+' 分，达到 600 分可领证。');return}
    const stars=score>=900?3:score>=760?2:1
    this.h.finish(stars,stars*2,'通过'+this.cfg.name+'考核 · '+score+' 分 · '+this.time.toFixed(1)+' 秒',score)
  }
  private mark(cost:number,reason:string){
    this.penalty+=cost
    if(cost>=12)this.h.say(reason+' · 扣 '+cost+' 分',1150)
  }
  tick(dt:number){
    const h=this.h
    if(!h.playable||this.ended||!this.car)return
    if(h.g.fleet.active!==this.car||this.car.wear.disabled){this.fail('考试车无法继续行驶，已结束考核。');return}
    h.use('KeyE','KeyF','ShiftLeft','KeyY')
    const gate=this.trail.points[this.index],s=this.cfg
    h.target(gate.pos,gate.label)
    if(this.count>0){
      h.use('KeyW','KeyA','KeyS','KeyD')
      this.count-=dt
      h.status(s.name,'就位 · '+Math.ceil(this.count)+' 秒后发车',0,82)
      return
    }
    this.time+=dt
    if(this.time>=s.limit){this.fail('考核超时，已通过 '+this.index+' 处标记。');return}
    const help=gate.action==='bay'?'按箭头把整车停进框内':gate.action==='stop'?'在圆圈内停稳 1 秒':
      this.id==='road'?'门前保持 12 至 45 公里/时':this.id==='rally'?'穿门保持 18 至 60 公里/时':'穿过金色窄门正中'
    h.status(s.name+' · '+Math.ceil(s.limit-this.time)+' 秒',help+' · 已扣 '+this.penalty+' 分',
      (this.index+this.stop)/this.trail.points.length,82)
  }
  after(dt:number){
    const c=this.car
    if(!c||this.ended||!this.h.playable||this.h.g.fleet.active!==c)return
    const x=this.lastX,z=this.lastZ
    this.lastX=c.pos.x;this.lastZ=c.pos.z
    if(this.count>0)return
    if(hypot(x-c.pos.x,z-c.pos.z)>2.7){this.fail('考试车已离开原路线，请重新开始。');return}
    if(c.impact>2.6&&c.hit&&this.time-this.hit>.8){
      this.mark(60,'车身发生碰撞')
      this.hit=this.time
    }
    const g=this.trail.points[this.index]
    if(g.action!=='gate'){
      this.stop=parked(c,g)?this.stop+dt:0
      if(this.stop>=1)this.next()
      return
    }
    const t=crossing(g,x,z,c)
    if(t===undefined)return
    if(t<0||c.speed<=0||cos(c.yaw-g.yaw)<.35||!c.grounded||c.tumbling){
      if(this.time>=this.nextWarning){
        this.h.say('错过检查门，退回门前再正向通过。')
        this.nextWarning=this.time+2
      }
      return
    }
    if(this.id==='slalom'){
      const offset=abs(x+(c.pos.x-x)*t-g.pos[0])
      if(offset>.55)this.mark(Math.round(42*(offset-.55)),'偏离门心')
    }else{
      const v=abs(c.speed)*3.6,road=this.id==='road'
      if(v<(road?12:18)||v>(road?45:60))this.mark(46,'通过速度不符')
    }
    this.next()
  }
}

export class School{
  private exam?:Exam
  private signs?:Signs
  constructor(private h:Campus,private book:Book){}
  start(id:License,path=route(this.h.g.city,id)){
    const h=this.h,key='progress:'+id,retry=()=>this.start(id,path),title=exams[id].name+'考核'
    if(h.book?.(key,title,path.start,retry))return
    if(!h.begin({id:key,title,retry,cancel:()=>{this.exam?.clear();this.exam=undefined}}))return
    this.exam=new Exam(h,id,path,this.signs??=new Signs(h.g.city))
    this.exam.start()
  }
  tick(dt:number){this.exam?.tick(dt)}
  after(dt:number){this.exam?.after(dt)}
  page(p:Page){
    const h=this.h
    p.section('驾驶执照 · '+this.book.data.licenses.length+' / 3')
    p.text('步行进起点光圈后自动分配考试车。满分 1000，600 分合格，760 分二星，900 分三星。碰撞扣 60 分，错过检查门可以折返。')
    p.text('任一执照解锁专属车漆。全通过可收藏超跑、怪兽卡车和推土机方案。所有车型均可直接试驾。')
    if(this.exam||h.pending?.id.startsWith('progress:'))p.button('去任务栏',()=>h.open('jobs'))
    for(const id of licenses){
      const s=exams[id],best=h.call<{score:number}|undefined>('record','progress:'+id)?.score
      const badge=this.book.data.licenses.includes(id)?'已通过'+(best?' · '+best:''):'接取'
      p.item(s.name,s.rules+' 限时 '+s.limit+' 秒，超过 '+s.par+' 秒后每秒扣 5 分。',()=>this.start(id),badge,!h.free||!!h.pending)
    }
  }
}
