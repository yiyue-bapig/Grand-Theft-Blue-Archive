import type {Activity} from './kisaki-activity'
import type {LeisureId} from './leisure-sites'
import {archive} from './leisure-records'
import {clamp} from './math'

export interface Pad {
  x:number;y:number  // held, right and forward are positive
  dx:number;dy:number // one step for menu choices
  ok:boolean;held:boolean
  aux?:boolean
}
export type PlaySound=(name:string,volume?:number)=>void
export type RoundEnd=ReturnType<typeof archive>&{title:string;score:number}
export const emptyPad:Pad={x:0,y:0,dx:0,dy:0,ok:false,held:false}
export const wrap=(i:number,n:number)=>(i+n)%n
export const unit=(v:number)=>clamp(v,0,1)
export const axis=(v:number,d:number,edge:number,dt:number,limit=1,speed=1.35)=>
  clamp(v+(d||edge)*speed*(edge?Math.max(.034,dt):dt),-limit,limit)

export abstract class Round {
  abstract readonly id:LeisureId
  phase=0
  age=0
  elapsed=0
  turn=0
  total=1
  tip=''
  controls=''
  status=''
  pose:Activity=''
  poseTime=0
  poseHold=Infinity
  finished?:RoundEnd
  endAge=0
  private lastAge=-1
  constructor(public sound:PlaySound,public seed:number){}
  protected abstract update(dt:number,p:Pad):void
  step(dt:number,p:Pad){
    this.elapsed+=dt
    this.poseTime=Math.min(this.poseTime+dt,this.poseHold)
    if(this.finished){this.endAge+=dt;return}
    this.lastAge=this.age
    this.age+=dt
    this.update(dt,p)
  }
  protected select(n:number,index:number,delta:number){
    if(delta)this.sound('play:tick')
    return wrap(index+delta,n)
  }
  protected enter(phase:number,tip:string,controls=''){
    this.phase=phase;this.age=0;this.lastAge=-1
    this.tip=tip;this.controls=controls
  }
  protected crosses(t:number){return this.lastAge<t&&this.age>=t}
  protected animate(name:Activity,hold=Infinity){
    this.pose=name;this.poseTime=0;this.poseHold=hold
  }
  protected finish(title:string,tip:string,points:number,tickets=2,find=-1,art?:number[]){
    if(this.finished)return
    const score=clamp(Math.round(points),0,100)
    this.tip=tip;this.controls='{ok} 再玩一次'
    this.finished={...archive(this.id,score,tickets,find,art),title,score}
    this.sound(score?'play:chime':'play:miss',.68)
  }
}
