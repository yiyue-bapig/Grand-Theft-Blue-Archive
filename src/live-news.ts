import type {Campus,Module,Page} from './campus-api'
import type {HeatState} from './live-pursuit'
import type {Smash} from './destruct-api'
import type {RushSpec} from './rush-api'
import {openTask} from './task-rules'
import {clockTime} from './sandbox-panel'
import type {Vector3} from 'three'
import {chaseTime as time,fiveClocks,type FiveClock} from './adrenaline-ui'

type Kind='escaped'|'caught'|'down'|'traffic'|'smash'|'task'|'wanted'
type Story={kind:Kind;time:string;zone:string;title:string;detail:string;chase?:boolean}
type Invitation={id:string;name:string;at:Vector3;invited?:boolean;left:number}
const kinds:Kind[]=['escaped','caught','down','traffic','smash','task','wanted']
const isChase=(s:Story)=>s.kind==='escaped'||s.kind==='caught'||s.kind==='wanted'||s.chase===true
const count=(n:number,max=9999999)=>Number.isFinite(n)?Math.min(max,Math.max(0,Math.floor(n))):0
const clean=(raw:unknown,size:number)=>typeof raw==='string'?raw.trim().slice(0,size):''
const wanted='rush:wanted'
const secondsOf=(n:number)=>count(n+1e-7)
function read(h:Campus){
  const raw=h.read('news',null) as {v:number;caught:number;escaped:number;peak:number;longest:number;five:number;items:Story[]}|null
  const data={v:1,caught:0,escaped:0,peak:0,longest:0,five:0,items:[] as Story[]}
  if(raw?.v!==1)return data
  data.caught=count(raw.caught);data.escaped=count(raw.escaped)
  data.peak=count(raw.peak,5);data.longest=count(raw.longest)
  data.five=count(raw.five,data.longest)
  if(Array.isArray(raw.items))for(const s of raw.items.slice(0,24)){
    if(!s||!kinds.includes(s.kind)||!clean(s.title,42)||typeof s.time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(s.time))continue
    const story:Story={time:s.time,kind:s.kind,zone:clean(s.zone,18),title:clean(s.title,42),detail:clean(s.detail,120)}
    if(s.kind==='down'&&s.chase===true)story.chase=true
    data.items.push(story)
  }
  return data
}
const group=(tag:string,cls:string,line='')=>{
  const e=document.createElement(tag)
  e.className=cls;e.textContent=line
  return e
}

export default function news(h:Campus):Module{
  const log=read(h)
  let records=false,refreshing=false,lastCrash=-Infinity,lastDamage=-Infinity
  let fiveAt=-1,bestFive=0,origin='',cause='',district='',streetJob=''
  let timer:FiveClock|undefined,eligible=false,priorWanted=0
  let lost:{seconds:number;peak:number}|undefined
  const bestWanted=()=>count(h.call<{score:number}|undefined>('record',wanted)?.score??0)
  const heat=()=>h.call<HeatState|undefined>('heat:state')
  const street=()=>!h.task||openTask(h.task.id)
  const challenge=(id:string)=>/^(rush:(wanted|escape)|incidents:chase)$/.test(id)
  const incident=()=>h.call<Invitation|null>('incidents:state')
  const events=()=>h.call<Invitation[]>('event:list')??[]
  // Refresh an open page only after dispatch has finished. Several events
  // can refer to the same frame (including a task and a pursuit ending).
  function refresh(){
    if(refreshing||h.call('page')!=='news')return
    refreshing=true
    queueMicrotask(()=>{refreshing=false;if(h.call('page')==='news')h.refresh()})
  }
  function publish(kind:Kind,title:string,detail:string,zone=h.zone,chase?:boolean){
    const story:Story={kind,title:clean(title,42),detail:clean(detail,120),zone:clean(zone,18),time:clockTime(h.g.studio.hour)}
    if(chase)story.chase=true
    if(!story.title)return
    log.items.unshift(story)
    // Reserve room for twelve pursuit outcomes even on a very busy street.
    let rank=0
    const remove=log.items.findIndex(s=>isChase(s)===isChase(story)&&++rank>12)
    if(remove>=0)log.items.splice(remove,1)
    log.items.length=Math.min(24,log.items.length)
    h.save('news',log)
    refresh()
    return story
  }
  h.on('news:traffic',(title:string,detail:string,place:string)=>{
    if(h.time-lastCrash<12||!clean(title,42))return
    lastCrash=h.time;publish('traffic',title,detail,place||h.zone)
  })
  h.on('world:smash',(e:Smash)=>{
    if(!e?.player||!(e.chain>=3)||h.time-lastDamage<28||!street()||h.call('editor:active'))return
    lastDamage=h.time
    publish('smash','街边多处设施受损','沿街已有 '+count(e.chain)+' 件物品接连损坏。可在职业大厅接取街区维护委托。')
  })
  h.on('heat:changed',(n:number,old:number,place:string,reason:string)=>{
    const state=heat()
    if(old===5&&fiveAt>=0){
      bestFive=Math.max(bestFive,h.time-fiveAt);fiveAt=-1
      if(state)fiveClocks.delete(state)
      timer=undefined
    }
    if(n){
      if(!old){origin=place||h.zone;cause=reason;bestFive=0;eligible=street();lost=undefined}
      district=place||h.zone
      if(n===5&&old!==5){
        fiveAt=h.time
        const mission=h.task?.id===wanted
        if(state&&(eligible||mission)){
          timer={seconds:0,best:mission?priorWanted:log.five,wanted:mission}
          fiveClocks.set(state,timer)
        }
      }
      if(street()&&h.task)streetJob=h.task.id
    }else if(state&&eligible&&h.g.combat?.hp===0){
      // Snapshot the clock before the injury transition clears the heat state.
      lost={seconds:state.seconds,peak:state.peak}
    }
    refresh()
  })
  h.on('heat:district',(place:string)=>{district=place;refresh()})
  // Zero stars can mean a suspended activity or the player's manual reset.
  // Credit records only on a terminal event from a free/open-world pursuit.
  let receipt:Story|undefined
  function durationLine(seconds:number,stars:number){
    const duration=secondsOf(seconds),streak=stars===5?Math.min(duration,secondsOf(bestFive)):0
    const record=log.five>0&&streak>log.five?' · 五星新纪录':
      log.longest>0&&duration>log.longest?' · 追逐新纪录':''
    log.peak=Math.max(log.peak,stars)
    log.longest=Math.max(log.longest,duration)
    log.five=Math.max(log.five,streak)
    return '追逐 '+time(duration)+(stars===5?' · 连续五星 '+time(streak):'')+record
  }
  function result(kind:'escaped'|'caught',seconds:number,peak:number,isolated=false){
    if(isolated||!count(peak,5)||!Number.isFinite(seconds))return
    lost=undefined
    const stars=count(peak,5),zone=district||h.zone
    log[kind]=count(log[kind]+1)
    const road=origin&&origin!==zone?'从'+origin+'到'+zone:'在'+zone
    const outcome=kind==='caught'?'被玄龙门拦下':'成功脱身'
    const story=publish(kind,stars+' 星追逐 · '+outcome,road+'，'+durationLine(seconds,stars)+(cause?'。起因 · '+cause:''),zone)
    receipt=kind==='caught'?story:undefined
    origin=cause=district='';bestFive=0;fiveAt=-1
  }
  h.on('heat:caught',(s:number,n:number,isolated:boolean)=>result('caught',s,n,isolated))
  h.on('heat:escaped',(s:number,n:number,isolated:boolean)=>result('escaped',s,n,isolated))
  h.on('care:down',(reason:string)=>{
    const trip=lost
    lost=undefined
    const why=clean(reason,32)||'漫游途中暂时失去行动能力'
    receipt=trip?publish('down',trip.peak+' 星追逐 · 倒下送医',durationLine(trip.seconds,trip.peak)+'。'+why,
      district||h.zone,true):publish('down','送往梅花园医务室',why)
  })
  // Only record what recovery actually charged, including a zero balance
  // or a disabled penalty. Keep the report separate from all payments.
  h.on('care:paid',(kind:string,paid:number,held:boolean)=>{
    if(!receipt||kind!==receipt.kind)return
    const charge=count(paid,5)
    receipt.detail=receipt.detail.slice(0,86)+'　'+(kind==='down'?'医疗费':'罚款')+' '+charge+' 券'+(held?'　车辆已送南埠车辆保管场':'')
    receipt=undefined
    h.save('news',log)
    refresh()
  })
  h.on('begin',(id:string)=>{
    if(id===wanted)priorWanted=bestWanted()
    streetJob=openTask(id)&&heat()?.level?id:''
    refresh()
  })
  h.on('award',(id:string,stars:number,_tickets:number,score:number)=>{
    if(!stars||!challenge(id)&&id!==streetJob)return
    const title=h.call<{title:string}|undefined>('record',id)?.title
    if(!title)return
    if(id===wanted){
      const s=secondsOf(score)
      publish('wanted',title+' · '+count(stars,3)+' 星评价','五星生存 '+time(s)+
        (priorWanted&&s>priorWanted?' · 新纪录，原纪录 '+time(priorWanted):' · 个人最佳 '+time(bestWanted())))
      return
    }
    publish('task',title+' · '+count(stars,3)+' 星',id===streetJob?'遭遇追逐，仍顺利完成街头委托。':'追逐挑战完成，成绩已写入活动纪录。')
  })

  function timeline(p:Page,items:Story[]){
    if(!items.length){p.text(records?'暂无追逐结算记录。':'街区暂时平静。发生事件后，最新消息会出现在这里。');return}
    const list=group('ol','cp-news')
    for(const entry of items){
      const row=group('li',entry.kind)
      row.append(group('time','',entry.time),group('small','',entry.zone),group('b','',entry.title),group('p','',entry.detail))
      list.append(row)
    }
    p.node(list)
  }
  function history(p:Page){
    const grid=group('div','cp-news-record')
    for(const [label,v] of [['被捕',log.caught],['脱身',log.escaped],['最高星级',log.peak],['最长追逐',time(log.longest)],['连续五星',time(log.five)]] as const){
      const cell=group('div','')
      cell.append(group('b','',String(v)),group('small','',label))
      grid.append(cell)
    }
    p.node(grid)
    p.text('以上统计包含自然结束的漫游追逐和开放委托。手动结束不计入。')
    const best=bestWanted()
    p.text('全城公敌单独计时 · '+(best?'五星生存最佳 '+time(best):'坚持满 20 秒后可收分。'))
    p.row(['追逐特技',()=>h.open('adrenaline')],['九区声望',()=>h.call('progress:open','districts')])
    const next=h.call<RushSpec[]|undefined>('rush:list')?.find(q=>q.id===(log.peak>=4?'wanted':'escape'))
    if(next&&h.free&&!h.pending)p.item(next.title+' · '+next.area,'前往金色光圈参加独立挑战，成绩单独统计。',()=>{
      if(h.free&&!h.pending)h.call('rush:start',next.id)
    },'接取')
    p.section('最近记录')
    timeline(p,log.items.filter(isChase))
  }
  function desk(p:Page){
    const pending=h.pending??h.task
    const busy=!h.free||!!h.pending
    const report=log.items[0]
    if(pending)p.item(pending.title,h.pending?'已接取，抵达金色光圈后开始。':'活动进行中。',()=>h.open('jobs'),'任务栏')
    else if(!busy){
      const current=incident()
      const d=(v:Invitation)=>Math.round(Math.hypot(v.at.x-h.pos.x,v.at.z-h.pos.z))
      const local=events().sort((a,b)=>d(a)-d(b))[0]
      const alert=current?.invited?current:local
      if(alert){
        const big=alert===current
        p.item(alert.name,(big?'全城大事件':'街头见闻')+' · 集合点约 '+d(alert)+' 米，接取后自行前往。',()=>{
          const active=big?incident():events().find(v=>v.id===alert.id)
          if(!active||active.id!==alert.id||big&&!active.invited||active.left<=0){
            h.say('本次邀请已结束');p.refresh();return
          }
          if(h.free&&!h.pending)h.call(big?'incidents:start':'event:start',alert.id)
        },'接取')
      }
      if(report?.kind==='traffic'||report?.kind==='smash'){
        const crash=report.kind==='traffic'
        p.item(crash?'车辆救援':'街区维护',crash?'接一单拖车委托，送车主去服务站。':'出发整理路边设施，完成后领取校园券。',()=>{
          if(h.free&&!h.pending)h.call('career:start',crash?'rescue':'repair')
        },'接单')
      }
    }
    p.row(['街头见闻',()=>h.open('events')],['全城大事件',()=>h.open('incidents')],['极限挑战',()=>h.open('rush')])
    p.section('街区动态')
    timeline(p,log.items.slice(0,12))
  }
  h.app('news','城市快讯','查看街区动态、追逐纪录与活动邀请',p=>{
    const active=heat()
    p.title(records?'玄龙门执勤记录':'山海经快讯',active?.level?
      (active.district||h.zone)+' · '+active.level+' 星追逐中　'+active.cause:h.zone+'　·　'+clockTime(h.g.studio.hour))
    p.row(['街区动态',()=>{records=false;p.refresh(true)},!records],['追逐记录',()=>{records=true;p.refresh(true)},records])
    if(records)history(p)
    else desk(p)
  })
  h.on('care:record',()=>{records=true;h.open('news');return true})
  h.on('page:enter',(id:string)=>{if(id==='main')records=false})
  return {
    after(dt){
      if(!timer)return
      if(!timer.wanted)timer.seconds=h.time-fiveAt
      else if(h.playable||h.g.transferring)timer.seconds+=dt
    },
    reset(){
      const state=heat()
      if(state)fiveClocks.delete(state)
      timer=lost=undefined;eligible=false
      origin=cause=district=streetJob='';receipt=undefined;fiveAt=-1;bestFive=0;lastCrash=lastDamage=-Infinity
    }
  }
}
