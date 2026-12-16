import type {Campus,Module,Page} from './campus-api'
import type {Trial,TrialRun} from './trial-api'
import {streetTrials} from './street-trials'
import {transitTrials} from './transit-trials'

const key=(q:Trial)=>'trial:'+q.id

export default function trials(h:Campus):Module{
  const street=streetTrials(h),transit=transitTrials(h)
  const all=[...street.trials,...transit.trials]
  let active:Trial|undefined, run:TrialRun|undefined, previous=''
  function distance(q:Trial){
    const p=q.at,x=Array.isArray(p)?p[0]:p.x,z=Array.isArray(p)?p[2]:p.z
    return Math.round(Math.hypot(h.pos.x-x,h.pos.z-z))
  }
  function stop(){
    const last=run
    run=undefined
    active=undefined
    last?.cancel()
    h.call('guide:clear')
  }
  function begin(q:Trial){
    const restart=all.find(a=>a.id===q.id)??q
    if(!h.begin({id:key(q),title:q.title,cancel:stop,travel:true,retry:()=>book(restart)}))return false
    active=q
    const session=q.start()
    if(active===q)run=session
    else session.cancel()
    return !!run
  }
  function book(q:Trial){
    if(!h.free||h.pending)return false
    if(!h.book?.(key(q),q.title,q.at,()=>begin(q),q.radius??3.6))return begin(q)
    return !!h.pending
  }
  h.on('trial:join',(q:Trial)=>!!q&&h.free&&!h.pending&&distance(q)<=Math.max(6,q.radius??0)&&begin(q))
  h.on('trial:start',(id:string)=>{
    const q=all.find(item=>item.id===id)
    return !!q&&book(q)
  })
  h.on('award',(id:string)=>{previous=id})
  // Offer a nearby follow-up only on the results page. Never auto-book it.
  h.on('trial:next',(p:Page)=>{
    const q=all.filter(a=>key(a)!==previous).sort((a,b)=>distance(a)-distance(b))[0]
    if(q)p.item('下一站 · '+q.title,q.desc,()=>book(q),distance(q)+' 米')
  })
  h.app('trial','自由挑战','山道、街头、港口与空中航线，自己选路，随时挑战个人纪录',p=>{
    const current=active??all.find(q=>key(q)===h.pending?.id)
    if(current){
      p.title(current.title,current.desc)
      p.row([active?'继续挑战':'前往起点',()=>{if(!active)h.call('mission:navigate');h.resume()},true],
        [active?'结束挑战':'取消接取',()=>{h.cancel();p.refresh(true)}])
    }else p.title('选一条路线','进入起点光圈才开始。途中可以换乘，无法通过地图传送。')
    const locked=!h.free||!!h.pending
    if(locked&&!current)p.button('管理当前活动',()=>h.open('jobs'))
    function section(title:string,list:Trial[]){
      p.section(title)
      for(const q of list){
        const r=h.call<{stars:number,score:number}|undefined>('record',key(q))
        const record=r?'\n'+'★'.repeat(r.stars)+'　最高 '+Math.round(r.score)+' 分':''
        p.item(q.title,q.desc+record,()=>book(q),distance(q)+' 米',locked)
      }
    }
    section('街头与山道',street.trials)
    section('运输与救援',transit.trials)
  })
  return {
    tick(dt,t){
      if(!h.playable)return
      if(run)run.tick(dt,t)
      else if(h.free&&!h.pending&&h.g.input.panel==='play'){
        street.idle?.(dt,t)
        transit.idle?.(dt,t)
      }
    },
    reset(){previous='';street.reset?.();transit.reset?.()}
  }
}
