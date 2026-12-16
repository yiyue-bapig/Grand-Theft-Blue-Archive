import type {Object3D} from 'three'
import type {Campus} from './campus-api'
import type {Car} from './motors-chassis'
import {formatTime} from './challenges'
import {abs,hypot,smooth,vec} from './math'
import {car,maxTime,vehicles,watercraft,xyz,type Piece,type Vehicle} from './editor-course'
import {decode,passes,Recording,samplePose,type Tape} from './editor-replay'
import type {Layout} from './editor-world'

export const clock=(ms:number)=>formatTime(ms/1000)
export type Opponent='best'|'friend'|'off'
type Shadow=ReturnType<Layout['art']['ghost']>
export class Trial{
  private ride
  private stock?:Car
  private previous=vec()
  private root?:Object3D
  private recording=new Recording()
  private shadow?:Shadow
  private path?:DataView
  private goal?:Tape
  private tickNo=-120
  private index=0
  private ms=0
  private split=''
  private splitAt=0
  private lost=false
  started=false
  constructor(private h:Campus,private field:Layout,private vehicle:Vehicle,private points:Piece[],
    private rival:Opponent,private best:Tape|undefined,private friend:Tape|undefined,
    private save:(winner:Tape)=>boolean){
    this.ride=h.g.active
    this.goal=rival==='best'?best:rival==='friend'?friend:undefined
    if(this.goal)this.path=decode(this.goal)
  }
  grid(start:Piece){
    const {x,y,z,yaw}=start,h=this.h,g=h.g,v=this.vehicle
    if(v!=='foot'){
      if(car(v)){
        // Roadside summoning alone can move a grid to a different street.
        // Check the full footprint and align the actual garage car exactly.
        if(!h.call('car:spawn',v))return false
        const c=g.fleet.active
        if(!c||!c.clear(x,y,z,yaw,.02)||!c.supported(x,y,z,yaw,-2.99))return false
        c.place(x,y,z,yaw)
        c.suspension(1/60);c.sync()
        this.stock=c
        h.call('car:stock',c,true)
        g.fleet.cancelTransfer()
        g.nitro.readyRace()
      }else if(!h.call('ride:spawn',v)||!g.rides.active||g.rides.active.model!==v)return false
    }else{
      if(g.active||g.city.space.obstacle(x,y+.04,z,.24,1.44))return false
      g.walker.teleport(x,y,z,yaw)
    }
    const at=h.pos
    if(hypot(at.x-x,at.z-z)>2.9||abs(at.y-y)>1.4||watercraft(v)&&y> -2.2)return false
    this.ride=g.active
    this.root=g.fleet.active?.rig.root??g.rides.active?.rig.root
    if(this.path)this.shadow=this.field.art.ghost(this.root,this.rival==='friend')
    g.lens.reset(yaw);g.actor.reset(g.walker.yaw)
    g.presentation.snap(g.fleet.all,g.rides.all,g.walker.pos,g.walker.yaw)
    g.studio.resetMotion()
    this.started=true
    this.previous.copy(at)
    return true
  }
  stop(){
    this.started=false
    if(this.stock){this.h.call('car:stock',this.stock,false);this.stock=undefined}
    if(this.shadow){
      this.shadow.node.removeFromParent()
      this.shadow.mat.dispose()
      this.shadow=undefined
    }
  }
  leave(){if(this.started)this.lost=true}
  tick(){
    if(!this.started)return
    this.h.use('KeyF')
    if(this.tickNo<0)this.h.block()
  }
  after(dt:number,t:number){
    if(!this.started)return
    const h=this.h,g=h.g,p=g.rides.active?.rig.root.position??h.pos,pt=this.points[this.index],last=this.index===this.points.length-1
    if(g.active!==this.ride||g.transferring||g.fleet.active?.wear.disabled){
      h.finish(0,0,'已离开指定载具或车辆无法行驶，请重试')
      return
    }
    if(this.lost||p.distanceToSquared(this.previous)>9){h.finish(0,0,'离开赛道，本次不计时');return}
    const label=last?'终点':'计时点 '+(this.index+1)
    h.target(xyz(pt),label)
    if(this.tickNo<0){
      const sec=Math.ceil(-this.tickNo/60)
      h.status('准备出发　'+sec,vehicles[this.vehicle]+' · 按顺序通过赛点',1+this.tickNo/120,90)
      this.previous.copy(p)
      if(this.tickNo%60===0)h.cue('play:count')
      if(++this.tickNo===0){
        this.recording.sample(0,p,this.ride?.yaw??g.walker.yaw,this.root)
        h.cue('play:start');h.say('出发！',730)
      }
      return
    }
    this.field.after(dt,t)
    this.ms=Math.round(++this.tickNo*1000/60)
    const pass=passes(this.previous,p,pt,this.vehicle==='foot'?2:2.85)
    this.recording.sample(this.ms,p,this.ride?.yaw??g.walker.yaw,this.root,pass&&last)
    this.previous.copy(p)
    const goal=this.goal?' · '+(this.rival==='best'?'个人':'好友')+' '+clock(this.goal.ms):''
    const points=this.field.score?' · 靶分 '+this.field.score:''
    h.status(clock(this.ms)+goal,label+'  '+(this.index+1)+' / '+this.points.length+this.split+points,this.index/this.points.length,86)
    if(pass){
      h.cue('play:hit',p)
      this.field.hide(pt)
      this.split=' · 上段 '+clock(this.ms-this.splitAt)
      this.splitAt=this.ms
      if(++this.index===this.points.length){
        const record=!this.best||this.ms<this.best.ms
        const ok=!record||this.save(this.recording.finish(this.ms))
        const goal=this.friend?.ms??this.best?.ms
        let msg=clock(this.ms)+(record?' · 个人最佳':'')+points
        if(this.friend){
          const diff=this.ms-this.friend.ms
          msg+=diff===0?' · 与好友持平':' · 比好友'+(diff<0?'快':'慢')+(abs(diff)/1000).toFixed(2)+' 秒'
        }
        if(!ok)msg+=' · 本次纪录仅保留至关闭游戏'
        h.finish(!goal||this.ms<=goal?3:this.ms<=goal*1.2?2:1,0,msg,maxTime-this.ms)
        return
      }
    }
    if(this.ms>=maxTime)h.finish(0,0,'超过 5 分钟，请缩短路线后重试')
  }
  frame(){
    if(!this.shadow||!this.goal||!this.path)return
    const {node,mat}=this.shadow,h=this.h
    node.visible=false
    if(!h.g.opt.ghost||this.ms<=0||this.ms>=this.goal.ms)return
    samplePose(node,this.path,this.ms,this.goal.ms)
    const d=node.position.distanceTo(h.pos)
    if(d>135)return
    const len=this.ride?.body?.hd??.48
    mat.opacity=.39*smooth(len*.62,len*1.72,d)*smooth(.8,2.8,node.position.distanceTo(h.g.studio.camera.position))
    node.visible=mat.opacity>.01
  }
}
