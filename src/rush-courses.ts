import {Quaternion} from 'three'
import type {RushRound,RushSession,RushSpec} from './rush-api'
import type {Car} from './motors-chassis'
import type {FrameInput,Person} from './contracts'
import {clamp,cos,half,max,min,vec,type Pt} from './math'
import {Skyway,SkyDrive,TrackFrame,deckSide,skyGrid,raceLimit,requiredMarks,ringSpeed,type SkyEvent} from './rush-skyway'
import {SkyObjects} from './rush-ribbon'
import {rooftop} from './rush-rooftop'

const events:Record<SkyEvent,string>={
  pad:'踏上加速带',coin:'云纹徽章',clean:'穿过风轮',ring:'凌云巨环',
  landing:'跨岛着陆',wall:'贴壁疾驰',helix:'云端螺旋',deck:'踏准横移桥',
  mill:'风轮碰撞　+2 秒',fall:'脱离赛道',respawn:'返回存档门　+3 秒',rim:'擦碰护栏'
}
const threshold=Math.ceil(ringSpeed*3.6)
class SkyRace implements RushRound{
  readonly course=new Skyway()
  readonly drive=new SkyDrive(this.course,(event,points,value)=>this.event(event,points,value))
  private objects:SkyObjects
  private density:number
  private flow:boolean
  private car?:Car
  private home!:Pt
  private heading=0
  private count=3
  private closed=false
  private focus=vec()
  private boom=new Quaternion()
  private target=new TrackFrame()
  private note=''
  private remaining=0
  private stopped=0
  private snap=false
  constructor(private s:RushSession){
    const h=s.h,g=h.g,f=g.fleet
    this.objects=new SkyObjects(g.city,this.course)
    s.cleanup(()=>this.dispose())
    this.density=f.density;this.flow=f.freeResponse
    f.trafficLevel(0);f.freeResponse=false
    if(f.scriptedDrive||!h.summon('sedan',false,'sports')||!f.active)throw Error('无法准备特技赛车')
    const c=this.car=f.active
    this.home=[c.pos.x,c.pos.y,c.pos.z];this.heading=c.yaw
    h.call('car:stock',c,true)
    g.nitro.readyRace()
    this.objects.install()
    this.objects.update(this.drive)
    c.place(...this.drive.position,half)
    f.scriptedDrive=this.steer
    this.align(c)
    s.on('rush:recover',()=>{
      if(!this.count&&!this.closed){
        this.drive.reset()
        this.write(c,0,true)
        c.sync()
        this.align(c)
      }
      return true
    })
    h.cue('play:count')
  }
  private align(c:Car){
    const {walker:w,presentation,lens,fleet,rides,studio}=this.s.h.g
    w.pos.copy(c.rig.seat).applyQuaternion(c.rig.root.quaternion).add(c.rig.root.position)
    w.yaw=w.motion.yaw=c.yaw
    w.motion.slope=c.pitch;w.motion.tilt=c.roll;w.motion.steering=c.steer
    w.vel.copy(c.vel);w.motion.speed=0
    this.boom.copy(c.rig.root.quaternion)
    lens.reset(c.yaw)
    presentation.snap(fleet.all,rides.all,w.pos,c.yaw)
    studio.resetMotion?.()
    this.snap=false
  }
  private event(kind:SkyEvent,points:number,value:number){
    const h=this.s.h,d=this.drive
    const name=events[kind]
    if(kind==='respawn'){
      h.g.nitro.stop()
      this.snap=true
    }
    if(kind==='mill'||kind==='rim')h.cue('fender',this.car?.pos,.72)
    if(kind==='coin'||kind==='ring'||kind==='deck')h.cue('play:hit')
    if(kind==='fall'||kind==='respawn')h.cue('play:miss')
    if(kind==='ring'||kind==='wall'||kind==='helix'||kind==='deck'||kind==='clean'||kind==='coin'){
      h.call('action:score',kind==='coin'?'collect':'stunt',min(300,points),name,this.car?.pos,value)
    }
    if(kind==='pad'||kind==='rim')return
    this.note=kind==='fall'&&d.strip.part==='ring'?'失速　入环需 '+threshold+' km/h':
      name+(kind==='landing'?' '+Math.round(value)+' 米':'')+(points?' +'+points:'')
    this.remaining=kind==='respawn'?1.6:1.1
  }
  private write(a:Car,steering:number,brake:boolean){
    const d=this.drive
    a.pos.fromArray(d.position)
    a.vel.fromArray(d.velocity)
    const slip=clamp(d.lateral/(d.speed+5),-.194,.194)*max(0,cos(d.frame.pitch))*cos(d.frame.roll)
    a.yaw=d.frame.yaw-slip;a.pitch=d.frame.pitch;a.roll=d.frame.roll
    a.grounded=!d.flying;a.speed=d.speed
    a.surface='road';a.brake=brake;a.steer=-steering*.34
  }
  private steer=(a:Car,_person:Person,input:FrameInput,dt:number)=>{
    if(this.closed||a!==this.car)return false
    const brake=input.down('Space')||input.y<0
    if(!this.count)this.drive.step(dt,{gas:input.y,turn:input.x,brake,nitro:a.nitro})
    this.write(a,input.x,brake||!!this.count)
    return true
  }
  tick(dt:number){
    const h=this.s.h
    h.use('KeyF','KeyE')
    if(this.count){
      h.block()
      const n=Math.ceil(this.count)
      this.count=max(0,this.count-dt)
      if(this.count<1e-6){this.count=0;h.cue('play:start')}
      else if(Math.ceil(this.count)!==n)h.cue('play:count')
    }
    this.stopped=!this.count&&this.drive.speed<.53?this.stopped+dt:0
    this.remaining=max(0,this.remaining-dt)
  }
  private guide(){
    const d=this.drive,h=this.s.h,course=this.course,k=(s:string)=>h.g.input.label(s)
    const steer=k('KeyA')+' / '+k('KeyD'),gas=k('KeyW')
    const {deck,loop}=course
    const end=course.length-6
    const next=course.features.find(q=>q.kind==='coin'&&q.at>d.distance&&!d.has(q))
    const span=deck.start-d.distance
    let label=d.strip.name,side=0,at=min(end,d.distance+22)
    let tip=this.remaining?this.note:label+'　'+steer+' 选线'
    if(d.distance<loop.start){
      tip=gas+' 压住两段加速带　入环 '+threshold+' km/h'
    }else if(d.strip===loop){
      tip='过环勿刹车　保持贴轨'
    }else if(next&&next.at-d.distance<55){
      at=next.at;side=next.side
      label=(side>0?'右':'左')+'侧徽章'
      tip=k(side>0?'KeyD':'KeyA')+'　'+label+(course.features.some(m=>m.kind==='mill'&&m.at===at)?' · 避开风轮':'')
    }else if(span<59&&d.distance<deck.end){
      at=min(deck.end-.15,max(deck.start+4,d.distance+13))
      side=deckSide(d.time+max(0,span)/max(1,d.speed))
      label='横移浮桥'
      tip=(span>0?'对准黄边桥面':'保持在桥上')+'　'+steer
    }else if(d.strip.part==='launch'||course.strips.some(p=>p.part==='launch'&&p.start>d.distance&&p.start-d.distance<39)){
      tip='居中加速起跳　'+gas+' + '+k('ShiftLeft')
    }else if(end-d.distance<56)tip='冲线　'+(d.marks>=requiredMarks?'已集齐通关徽章':'至少收集两枚徽章')
    if(this.stopped>3.5)tip=gas+' 继续加速　长按 '+k('KeyR')+' 复位'
    if(d.falling||this.remaining&&this.note===events.respawn)tip=this.note
    const progress=d.distance/end
    if(this.count){
      this.s.status(gas+' 加速　'+steer+' 选线　收集至少 2 枚徽章',0,'特技起跑　'+Math.ceil(this.count))
    }else{
      const text='特技赛　'+max(0,raceLimit-d.elapsed).toFixed(1)+' 秒　徽章 '+d.marks+'/7'
      this.s.status(tip+'　'+d.points+' 分',progress,text)
    }
    this.s.target(course.sample(at,this.target).at(side,.32),label)
  }
  after(){
    const d=this.drive,s=this.s,c=this.car
    if(!c||s.h.g.fleet.active!==c||c.wear.disabled){s.fail('赛车已离场',d.points);return}
    if(this.snap)this.align(c)
    if(d.timeout){s.fail('未在 '+raceLimit+' 秒内完成环岛赛',d.points);return}
    if(d.done){
      const {stars,score}=d.result
      if(!stars)s.fail('只收集到 '+d.marks+' 枚徽章，沿左右两侧至少收集 2 枚',score)
      else s.finish(stars,score,d.elapsed.toFixed(1)+' 秒　徽章 '+d.marks+'/7　碰撞 '+d.hits+'　复位 '+d.falls)
      return
    }
    this.guide()
  }
  frame(dt:number){
    this.objects.update(this.drive)
    const g=this.s.h.g,a=this.car
    if(!a||g.input.panel!=='play'||g.fleet.active!==a)return
    // Normal horizon stabilisation cannot look down a vertical road. Use
    // the interpolated chassis basis all the way through the inverted arc.
    const cam=g.studio.camera,rig=a.rig.root
    this.boom.slerp(rig.quaternion,1-Math.exp(-22*max(0,dt)))
    // Preserve the bonnet camera already selected by Lens. The first
    // person camera has to rotate about the seat, not a world-up axis.
    const bonnet=this.focus.set(0,1.24,a.body.hd-.45).applyQuaternion(rig.quaternion).add(rig.position)
      .distanceToSquared(cam.position)<.045
    const eye=g.lens.firstPerson
    const q=eye||bonnet?rig.quaternion:this.boom
    if(eye)cam.position.copy(a.rig.seat).add(this.focus.set(0,.885,.022)).applyQuaternion(q).add(rig.position)
    else if(!bonnet)cam.position.set(0,3.65,-7.38).applyQuaternion(q).add(rig.position)
    this.focus.set(0,eye?1.07:bonnet?.44:1,eye||bonnet?20:6.1).applyQuaternion(q).add(rig.position)
    cam.up.set(0,1,0).applyQuaternion(q)
    cam.lookAt(this.focus)
    cam.up.set(0,1,0)
    cam.updateMatrixWorld()
  }
  dispose(){
    if(this.closed)return
    this.closed=true
    const h=this.s.h,g=h.g,f=g.fleet,a=this.car
    this.objects.clear()
    try{
      if(a){
        g.nitro.stop()
        a.place(...this.home,this.heading)
        a.suspension(1/60);a.sync()
        if(f.active===a){
          if(!a.clear(...this.home,this.heading,0))f.recover()
          this.align(a)
        }
        h.call('car:stock',a,false)
      }
    }finally{
      if(f.scriptedDrive===this.steer)f.scriptedDrive=undefined
      f.freeResponse=this.flow;f.trafficLevel(this.density)
    }
  }
}

const stunt:RushSpec={
  id:'stunt',title:'全地图超级特技赛',area:'山海大道西口',at:skyGrid,
  description:'限时 125 秒。油门冲上两道加速带，穿越 37 米巨环、贴壁弯道和两座跨岛跳台。方向随赛道转动，左右选线通过横移桥、避开风轮，至少收集 2 枚金色徽章。集齐 5 枚、碰撞与复位各不多于一次，73 秒内完赛可得三星。',
  start:s=>new SkyRace(s)
}
export default [rooftop,stunt] satisfies RushSpec[]
