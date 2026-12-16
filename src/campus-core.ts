import type {Campus,Task,Page,Goal,Module,Install} from './campus-api'
import type {Game} from './game'
import type {FrameInput,GameCue} from './contracts'
import type {CarKind} from './city'
import {load,store} from './options'
import {ticketBalance,grantTickets,spendTickets} from './leisure-records'
import {clamp,type Pt} from './math'
import {Phone} from './phone'
import {CampusDisplay} from './campus-display'
import {MissionStart} from './mission-start'
import {worldRuns} from './action-time'
import type {PerformanceScore} from './task-rules'

type Callback=(...a:any[])=>any
type Entry={title:string,stars:number,score:number,count:number}
type Log=Record<string,Entry>
function readLog():Log{
  const log:Log=Object.create(null)
  for(const [id,v] of Object.entries((load('live:records')||{}) as Log)){
    if(id.length<=80&&v&&typeof v.title==='string'&&Number.isFinite(v.score)&&Number.isSafeInteger(v.count)&&v.count>0&&Number.isInteger(v.stars)){
      log[id]={title:v.title.slice(0,54),stars:clamp(v.stars,0,3),score:v.score,count:v.count}
    }
  }
  return log
}
const coord=(pos:Goal):Pt=>Array.isArray(pos)?[...pos]:[pos.x,pos.y,pos.z]
class Controls implements FrameInput{
  used=new Set<string>()
  stopped=false
  constructor(private g:Game){}
  down=(k:string)=>!this.stopped&&!this.used.has(k)&&this.g.input.down(k)
  tap=(k:string)=>!this.stopped&&!this.used.has(k)&&this.g.input.tap(k)
  label=(k:string)=>this.g.input.label(k)
  get x(){return Number(this.down('KeyD'))-Number(this.down('KeyA'))}
  get y(){return Number(this.down('KeyW'))-Number(this.down('KeyS'))}
  get run(){return !this.stopped&&!this.used.has('ShiftLeft')&&this.g.input.run}
  get slow(){return this.down('AltLeft')}
}

export class CampusCore implements Campus{
  readonly phone:Phone
  readonly controls:Controls
  readonly display=new CampusDisplay()
  readonly mission=new MissionStart(this)
  get pending(){return this.mission.pending}
  book(id:string,title:string,at:Goal,start:()=>void,radius?:number){
    return this.mission.book(id,title,at,start,radius)
  }
  private hooks=new Map<string,Callback[]>()
  private modules:Module[]=[]
  private ticking:Module[]=[]
  private updating:Module[]=[]
  private posing:Module[]=[]
  private drawing:Module[]=[]
  private isEditor:()=>boolean=()=>false
  private records=readLog()
  private last?:{title:string,stars:number,amount:number,summary:string,retry?:()=>void}
  private offerAction?:()=>void
  private rank=-Infinity
  private tickActive=false
  prompt=''
  task:Task|null=null
  unlimited=false
  constructor(readonly g:Game,readonly cue:GameCue){
    this.controls=new Controls(g)
    this.phone=new Phone(this)
    this.on('record',(id:string)=>this.records[id])
    this.on('records',()=>this.records)
    this.on('guide',(p:Goal,label:string)=>{
      const path=this.g.map.guide,dest={at:coord(p),name:label}
      if(!path.same(dest))path.setGoal(dest)
    })
    this.on('guide:clear',(name?:string)=>{const a=g.map.guide;if(!name||name===a.goal?.name)a.clear()})
    this.on('friend:photo',()=>g.mode('photo'))
    this.on('page',()=>this.phone.id)
    this.on('task:history',()=>this.last)
    this.on('mission:cancel',()=>this.mission.cancel())
    this.on('mission:navigate',()=>this.mission.navigate())
    this.on('task:retry',()=>{
      const retry=this.task?.retry??(!this.task?this.last?.retry:undefined)
      if(!retry)return false
      const current=this.task?.id
      if(this.pending)return false
      this.cancel()
      // Retrying an open route away from its start puts the circle back.
      // A roadside rival may no longer exist by the time we try again.
      this.mission.dispatching=current?.startsWith('trial:')?'':current??''
      try{retry()}finally{this.mission.dispatching=''}
      return !!this.task||!!this.pending
    })
    g.input.captureMouse=()=>!!this.call('action:fly')||!!this.call('object:held')||this.editing
    g.input.onWheel=delta=>!this.editing&&!!this.call('object:wheel',delta)
  }
  init(list:Install[]){
    for(const install of list)this.modules.push(install(this))
    // Avoid probing optional hooks for inactive stages on every step.
    this.ticking=this.modules.filter(m=>m.tick)
    this.updating=this.modules.filter(m=>m.after)
    this.posing=this.modules.filter(m=>m.pose)
    this.drawing=this.modules.filter(m=>m.frame)
    this.isEditor=this.hooks.get('editor:active')?.[0]??this.isEditor
    this.call('ready')
  }
  get pos(){return this.g.active?.pos??this.g.walker.pos}
  get time(){return this.g.elapsed}
  get zone(){return this.g.area()}
  get tickets(){return ticketBalance()}
  get editing(){return this.isEditor()}
  private get available(){
    const g=this.g
    return !(g.jobs.run||g.games.site||g.leisure.active||g.joiningActivity||g.transferring||g.input.wheeling||this.editing)
  }
  get free(){return !this.task&&this.available}
  get playable(){return worldRuns(this.g.input.panel)&&this.available}
  app(id:string,title:string,desc:string,draw:(p:Page)=>void){this.phone.add(id,title,desc,draw)}
  open(id='main'){this.phone.open(id)}
  back(){this.phone.back()}
  resume(){if(this.g.input.panel!=='play')this.g.mode('play')}
  refresh(){this.phone.refresh()}
  say(text:string,ms=2200){
    if(this.phone.id)this.phone.notify(text,ms)
    else this.g.hud.notify(text,ms)
  }
  pay(n:number){
    if(!Number.isSafeInteger(n)||n<0)return false
    if(this.unlimited||spendTickets(n)){this.phone.updateBalance();return true}
    this.say('还差 '+(n-this.tickets)+' 张校园券，可通过活动获得')
    return false
  }
  earn(n:number){const total=grantTickets(n);this.phone.updateBalance();return total}
  begin(task:Task){
    if(this.pending){this.say('请先在任务栏取消「'+this.pending.title+'」');return false}
    if(!this.free){
      this.say(this.task?'请先在活动页结束「'+this.task.title+'」':'请先结束当前活动或换乘')
      return false
    }
    if(this.call('action:fly')&&!this.call('action:land')){
      this.say('请先找到安全落点再开始活动')
      return false
    }
    this.task=task
    this.display.reset()
    this.resume()
    this.g.map.guide.clear()
    this.call('begin',task.id)
    return true
  }
  finish(stars:number,tickets:number,summary:string,score=0){
    const task=this.task
    if(!task)return
    const {title,id,retry}=task
    const old=this.records[id]
    stars=Number.isFinite(stars)?clamp(Math.round(stars),0,3):0
    score=Number.isFinite(score)?score:0
    const before=this.tickets,base=this.earn(tickets)
    const run=this.call<PerformanceScore|undefined>('action:performance')
    if(run?.points)summary+=' · '+(run.assisted?'实验':'')+'特技 '+run.points+' 分 · '+run.best+' 连'
    const receipt=this.last={title,stars,amount:base,summary,retry}
    if(stars>0){
      this.records[id]={title,count:Math.min((old?.count??0)+1,999999),score:Math.max(old?.score??score,score),stars:Math.max(old?.stars??0,stars)}
      this.save('records',this.records)
    }
    this.cancel()
    this.call('award',id,stars,base,score)
    // Show the amount actually added to the purse, including a local
    // reputation bonus and respecting the 999-ticket cap.
    receipt.amount=this.tickets-before
    const bonus=receipt.amount-base
    if(bonus>0)receipt.summary+=' · 声望加奖 '+bonus+' 券'
    this.say((stars?'★'.repeat(stars)+'　':'')+receipt.summary+(receipt.amount?'　+'+receipt.amount+' 校园券':''),4200)
    this.refresh()
  }
  cancel(){
    if(this.pending){this.mission.cancel();return}
    const task=this.task
    if(!task)return
    this.task=null
    this.prompt='';this.rank=-Infinity;this.offerAction=undefined
    this.display.reset()
    task.cancel()
    this.call('end',task.id)
  }
  offer(text:string,fn:()=>void,priority=45){
    if(priority>this.rank){this.rank=priority;this.prompt=text;this.offerAction=fn}
  }
  interact(near:boolean){
    if(this.controls.stopped||!this.offerAction||this.rank<50&&near){this.prompt='';return false}
    if(!this.hit('KeyE')||this.g.input.panel!=='play'||this.g.input.wheeling)return false
    this.use('KeyE')
    this.offerAction()
    return true
  }
  status(title:string,detail='',fraction?:number,priority=40){this.display.status(title,detail,fraction,priority)}
  target(pos:Goal,label:string){this.display.target(pos,label)}
  go(pos:Goal,yaw=this.g.walker.yaw){
    if(this.g.jobs.run||this.g.transferring)return false
    const [x,y,z]=coord(pos)
    if(!Number.isFinite(x+y+z+yaw)||Math.abs(x)>265||Math.abs(z)>238||y< -14||y>155)return false
    this.g.teleport(x,y,z,yaw)
    return true
  }
  summon(kind:CarKind,animate=false,model?:string){
    if(this.g.jobs.run||this.g.transferring)return false
    return this.g.summon(kind,animate,model)
  }
  hour(hour:number){if(Number.isFinite(hour))this.g.setHour(hour)}
  hit(k:string){return this.g.input.tap(k)&&!this.g.input.wheeling}
  down(k:string){return this.g.input.down(k)&&!this.g.input.wheeling}
  use(...keys:string[]){for(const k of keys)this.controls.used.add(k)}
  block(){this.controls.stopped=true}
  on(name:string,fn:Callback){
    const a=this.hooks.get(name)
    if(a)a.push(fn)
    else this.hooks.set(name,[fn])
  }
  off(name:string,fn:Callback){
    const a=this.hooks.get(name)
    if(!a)return
    // A cancellation can run inside a listener. Swap the array so that
    // dispatch of the other subscriptions on this tick remains stable.
    const next=a.filter(listener=>listener!==fn)
    if(next.length)this.hooks.set(name,next)
    else this.hooks.delete(name)
  }
  call<R=any>(name:string,...args:any[]):R{
    const a=this.hooks.get(name)
    let result:any
    if(a)for(let i=0;i<a.length;i++){
      const r=a[i](...args)
      if(r!==undefined)result=r
    }
    return result
  }
  save(key:string,data:unknown){return store('live:'+key,data)}
  read<T>(key:string,fallback:T):T{return load('live:'+key)??fallback}
  tick(dt:number,t:number){
    this.tickActive=true
    this.controls.used.clear()
    this.controls.stopped=this.g.input.panel!=='play'
    this.prompt='';this.rank=-Infinity;this.offerAction=undefined
    this.display.reset()
    if(this.pending)this.mission.update(t)
    for(const m of this.ticking)m.tick!(dt,t)
    if(this.g.input.panel!=='play'||this.editing)this.block()
    if(this.call('object:held'))this.use('Mouse0','KeyI','KeyU')
    this.tickActive=false
  }
  after(dt:number,t:number){for(const m of this.updating)m.after!(dt,t)}
  pose(dt:number,t:number){for(const m of this.posing)m.pose!(dt,t)}
  frame(dt:number,t:number){
    for(const m of this.drawing)m.frame!(dt,t)
    this.mission.frame()
    this.display.frame(this.g)
  }
  leave(){
    this.display.reset()
    if(!this.tickActive){this.prompt='';this.offerAction=undefined}
    for(const m of this.modules)m.leave?.()
  }
  reset(){
    this.cancel()
    for(const m of this.modules)m.reset?.()
  }
}
