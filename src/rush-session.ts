import type {Campus,Goal,Module} from './campus-api'
import type {RushRound,RushSession,RushSpec} from './rush-api'
import {clamp,vec} from './math'

export type RushResult={id:string,title:string,summary:string,stars:number,points:number,reward:number}
type Run={
  spec:RushSpec
  stage?:RushRound
  end?:RushResult
  stopping:boolean
  hooks:(()=>void)[]
  statusAt:number
  markAt:number
}
const key=(s:RushSpec)=>'rush:'+s.id

/** A round is suspended between booking and arrival. Never attach a
 * temporary track, emit a countdown or take the car from a remote player. */
export class RushControl implements Module{
  private current?:Run
  private point=vec()
  private sequence=0
  last?:RushResult
  constructor(private h:Campus,readonly list:readonly RushSpec[]){
    h.on('rush:list',()=>list)
    h.on('rush:active',()=>this.current?.spec.id)
    h.on('rush:result',()=>this.last)
    h.on('rush:seat',(id:string)=>list.some(q=>key(q)===id&&!q.foot))
    h.on('rush:start',(id:string)=>this.book(id))
  }
  book(id:string){
    const q=this.list.find(v=>v.id===id||key(v)===id),h=this.h
    if(!q||this.current)return false
    if(h.pending){
      h.say('已接取「'+h.pending.title+'」，可在任务栏取消接取')
      return false
    }
    if(!h.free){h.say('请先结束当前活动或换乘');return false}
    const task=key(q),start=()=>this.start(q)
    if(h.book?.(task,q.title,q.at,start,q.radius??(q.foot?1.88:2.8)))return !!h.pending
    return start()
  }
  private start(spec:RushSpec){
    const h=this.h,id=key(spec)
    if(this.current||!h.free||h.pending)return false
    const run:Run={spec,hooks:[],stopping:false,statusAt:-1,markAt:-1}
    if(!h.begin({id,title:spec.title,cancel:()=>this.dispose(run),retry:()=>this.book(spec.id)}))return false
    this.current=run
    const active=()=>this.current===run&&!run.stopping&&h.task?.id===id
    const conclude=(stars:number,points:number,summary:string)=>{
      if(!active()||run.end)return
      const rank=Number.isFinite(stars)?clamp(Math.floor(stars),0,3):0
      const value=Number.isFinite(points)?clamp(points,0,999999999):0
      run.end={id,title:spec.title,summary,stars:rank,points:value,reward:[0,4,7,11][rank]}
    }
    const session:RushSession={
      h,id,finish:conclude,fail:(reason,n=0)=>conclude(0,n,reason),
      status:(text,fraction,title)=>{
        if(active()){run.statusAt=this.sequence;h.status(title??spec.title,text,fraction,94)}
      },
      target:(goal:Goal,title:string)=>{
        if(!active())return
        if(Array.isArray(goal))this.point.fromArray(goal)
        else this.point.copy(goal)
        if(!Number.isFinite(this.point.x+this.point.y+this.point.z))return
        h.target(this.point,title)
        h.call('action:pin','rush:target',this.point,'goal',title)
        run.markAt=this.sequence
      },
      cleanup:fn=>{if(active())run.hooks.push(fn);else fn()},
      on:(name,fn)=>{
        if(!active())return
        const wrapped=(...args:any[])=>active()&&!run.end?fn(...args):undefined
        h.on(name,wrapped)
        run.hooks.push(()=>h.off?.(name,wrapped))
      }
    }
    try{
      if(!['escape','wanted'].includes(spec.id)){
        h.call('heat:floor',0)
        session.cleanup(()=>h.call('heat:floor',-1))
      }
      const stage=spec.start(session)
      if(!active()){stage?.dispose();return false}
      run.stage=stage
      if(!run.end){
        h.call('action:sfx','start',h.pos,.76)
        h.call('action:notice',spec.title,spec.area)
      }
      return true
    }catch(err){
      h.cancel()
      h.say('场地准备失败，已收回临时设施')
      console.warn('Cannot start activity',id,err)
      return false
    }
  }
  private dispose(run:Run){
    if(run.stopping||this.current!==run)return
    run.stopping=true
    this.current=undefined
    const call=(fn:()=>void)=>{
      try{fn()}catch(err){console.warn('Round cleanup',run.spec.id,err)}
    }
    if(run.stage)call(()=>run.stage!.dispose())
    for(let i=run.hooks.length-1;i>=0;i--)call(run.hooks[i])
    run.hooks.length=0
    this.h.call('action:pin','rush:target',null,'goal')
    this.h.call('action:clearNotice',run.spec.title)
  }
  tick(dt:number,t:number){
    const r=this.current
    if(!r||!r.stage||r.end)return
    this.sequence++
    r.stage.tick?.(dt,t)
  }
  after(dt:number,t:number){
    const r=this.current
    if(!r||!r.stage)return
    if(!r.end)r.stage.after?.(dt,t)
    if(this.current!==r)return
    const h=this.h
    if(!r.end){
      if(r.statusAt!==this.sequence)h.status(r.spec.title,'活动进行中　·　任务栏可重试或结束',undefined,55)
      if(r.markAt>=0&&r.markAt<this.sequence-1){h.call('action:pin','rush:target',null,'goal');r.markAt=-1}
      return
    }
    // Tear down after physics. Calling finish from a collision callback
    // could otherwise delete a collider while its grid is being iterated.
    const result=this.last=r.end
    const balance=h.tickets
    h.finish(result.stars,result.reward,result.summary,result.points)
    if(Number.isFinite(balance)&&Number.isFinite(h.tickets))result.reward=h.tickets-balance
    h.call('action:sfx',result.stars?'win':'fail',h.pos,.92)
    h.call('action:notice',result.stars?'★'.repeat(result.stars)+'　'+result.title:'挑战结束',
      result.stars?Math.round(result.points)+' 分　·　+'+result.reward+' 校园券':result.summary)
  }
  pose(dt:number,t:number){this.current?.stage?.pose?.(dt,t)}
  frame(dt:number,t:number){this.current?.stage?.frame?.(dt,t)}
  reset(){
    if(this.current)this.dispose(this.current)
    this.last=undefined
  }
}
