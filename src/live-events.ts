import type {Campus,Module,Page} from './campus-api'
import {events,liveSite,odds,type EventSpec,type Site} from './live-event-sites'
import {artLibrary} from './live-event-art'
import {Encounter} from './live-event-run'
import {abs,max,min} from './math'

// A notice has no world objects. Only an active Encounter owns props and NPCs.
type Notice={site:Site;left:number}
type Ledger={enabled?:boolean;scores?:Record<string,number>}
const interval=()=>60+Math.random()*120
const key='events'
const scoreStars=(n:number)=>n>=805?'★★★':n>=610?'★★':'★'

export default function(h:Campus):Module {
  const library=artLibrary(h),notices:Notice[]=[]
  const data=h.read<Ledger>(key,{}),scores:Record<string,number>={}
  for(const s of events){
    const n=data?.scores?.[s.id]
    if(n&&Number.isSafeInteger(n)&&n>0&&n<=1000)scores[s.id]=n
  }
  let enabled=data?.enabled!==false,active:Encounter|undefined,marked:Notice|undefined
  let elapsed=0,next=interval(),impact=0,last='',job='',jobTTL=0,tab=0
  const save=()=>h.save(key,{enabled,scores})
  const clearGuide=()=>{
    if(marked)h.call('guide:clear',marked.site.s.name)
    marked=undefined
  }
  const forget=(n:Notice)=>{
    if(marked===n)clearGuide()
    const i=notices.indexOf(n)
    if(i>=0)notices.splice(i,1)
  }
  const find=(id:string)=>notices.find(n=>n.site.s.id===id)
  function fresh(site:Site){
    return !site.car||site.car.body.active&&!site.car.wear.disabled&&site.car!==h.g.fleet.active&&
      site.car.pos.distanceToSquared(site.pts[3])<=.7
  }
  function post(s:EventSpec){
    const old=find(s.id)
    if(old)return old
    if(notices.length>=3)return
    const site=liveSite(h,s)
    if(!site||notices.some(n=>n.site.at.distanceToSquared(site.at)<10**2))return
    const n={site,left:228}
    notices.push(n);last=s.id
    return n
  }
  function generate(){
    const festival=h.call<{meteor:boolean;market:string;stage:boolean}>('festival:state')
    const options:{s:EventSpec;rank:number}[]=[]
    for(const s of events){
      if(s.id===last||find(s.id))continue
      let weight=odds(h,s,impact>0,job)
      if(!weight)continue
      if(s.id==='star'&&festival?.meteor||s.id==='light'&&festival?.market==='night'||
        s.id==='music'&&festival?.stage||s.id==='sale'&&festival?.market==='morning')weight*=2.4
      // Sample a weighted order. A blocked parking space or a duplicate
      // location simply defers to the next candidate, without another timer.
      options.push({s,rank:-Math.log(max(1e-9,Math.random()))/weight})
    }
    options.sort((a,b)=>a.rank-b.rank)
    for(const {s} of options)if(post(s))break
    elapsed=impact=0;next=interval()
  }
  function start(s:EventSpec,local?:Notice,reserved?:Site){
    if(!h.free||active){h.say('请先结束当前活动');return false}
    const id='events:'+s.id
    const notice=find(s.id),advertised=notice?.site
    // Keep the actual stranded car and service points selected at booking.
    // Choosing a second car from the player's new position would move the
    // job to a different street as soon as they arrived at the marker.
    const site=reserved??local?.site??(advertised&&fresh(advertised)?advertised:liveSite(h,s))
    if(!site||!fresh(site)){h.say('附近没有可用的停车位，稍后再试');return false}
    if(local&&(h.pending||!notices.includes(local)||h.pos.distanceToSquared(site.at)>7**2))return false
    const radius=s.id==='music'?1.26:s.id==='race'||s.id==='taxi'?3.4:2.3
    if(!local&&h.book?.(id,s.name,site.at,()=>start(s,undefined,site),radius)){
      if(h.pending?.id===id){
        // The circle replaces the street invitation. There is no session,
        // waiting guest, pickup or timer to leave behind on cancellation.
        marked=undefined
        if(notice)forget(notice)
      }
      return true
    }
    let scene:Encounter|undefined
    const cancel=()=>{
      scene?.destroy()
      if(active===scene)active=undefined
      scene=undefined
    }
    if(!h.begin({id,title:s.name,cancel,retry:()=>{if(scene&&active===scene)h.cancel();start(s)}}))return false
    // Only an explicit retry (or a legacy host without a booking service)
    // needs repositioning. Physical arrival keeps the current view and ride.
    if(!local&&!reserved&&!h.go(site.at,site.yaw)){
      h.cancel();h.say('现场暂时无法落脚，请稍后再试');return false
    }
    clearGuide()
    const old=find(s.id)
    if(old)forget(old)
    active=scene=new Encounter(h,site,library())
    h.say(s.how,3500)
    scene.start((stars,score,msg)=>{
      if(!active||active!==scene)return
      if(stars){
        scores[s.id]=max(scores[s.id]??0,score)
        save()
        h.call('event:done',s.id,stars,score,h.pos.clone())
      }
      h.finish(stars,stars?2+stars*2:0,msg,score)
    })
    return !!active
  }
  function track(n:Notice){
    if(!notices.includes(n)||!fresh(n.site)){h.refresh();return}
    if(marked===n){clearGuide();h.refresh();return}
    h.call('incidents:stop')
    clearGuide();marked=n
    h.call('guide',n.site.at,n.site.s.name)
    h.resume()
  }
  function draw(p:Page){
    p.title('街头见闻','手机接单后，进入金色光圈自动开始。路过集合点也可按互动键直接参加。')
    if(active){
      const s=active.site.s
      p.section('进行中 · '+s.name)
      p.text(s.how)
      p.row(['继续',()=>h.resume()],['重试',()=>h.call('task:retry')],['退出活动',()=>{h.cancel();p.refresh()}])
      return
    }
    if(h.pending){
      p.section('待到场 · '+h.pending.title)
      const expected=events.find(s=>h.pending?.id==='events:'+s.id)
      if(expected)p.text(expected.place+' · 进入光圈自动开始，限时 '+expected.limit+' 秒。'+expected.how)
      p.row(['继续赶路',()=>h.resume()],['查看任务栏',()=>h.open('jobs')])
    }
    const busy=!h.free||!!h.pending
    p.row(['街头动态',()=>{tab=0;p.refresh()},tab===0],['指定体验 · '+Object.keys(scores).length+'/20',()=>{tab=1;p.refresh()},tab===1])
    if(!tab){
      p.section('活动邀请 · '+notices.length+'/3')
      if(!notices.length)p.text(enabled?'自由漫游中每隔 1 至 3 分钟出现一项活动。时间、天气、附近街区和出行方式都会影响活动。':'随机活动已暂停，可随时指定体验。')
      for(const n of notices){
        const {s,at}=n.site,dist=Math.round(h.pos.distanceTo(at))
        p.item(s.name+' · '+dist+' 米',s.place+' · '+s.how,()=>track(n),marked===n?'取消导航':'导航 · '+Math.ceil(n.left)+' 秒',busy)
        p.row(['接单前往',()=>start(s),false,busy],['忽略',()=>{forget(n);p.refresh()}])
      }
      p.button(enabled?'随机活动已开启':'重新开启随机活动',()=>{
        enabled=!enabled
        if(!enabled)for(const n of notices.slice())forget(n)
        elapsed=0;next=interval();save();p.refresh()
      },enabled)
      p.row(['职业委托',()=>h.open('careers')],['竞速活动',()=>h.open('races')],['节庆天气',()=>h.open('festival')])
      return
    }
    p.text('点击活动接单，不限时段和天气。到场后才开始计时，可在任务栏取消。')
    for(const s of events){
      const record=scores[s.id]
      const badge=h.pending?.id==='events:'+s.id?'待到场':record?scoreStars(record)+' '+record:'接单'
      p.item(s.name+' · '+s.place,s.how+'（'+s.limit+' 秒）',()=>start(s),badge,busy)
    }
  }
  function tick(dt:number){
    if(active){
      if(h.playable)active.tick(dt)
      return
    }
    if(!enabled||!h.playable||!h.free||h.pending||h.call('incidents:active',true))return
    if((jobTTL-=dt)<=0)job=''
    elapsed+=dt
    impact=max(0,impact-dt)
    const before=notices.length,prior=last
    for(let i=notices.length-1;i>=0;i--){
      const n=notices[i]
      if((n.left-=dt)<=0||!fresh(n.site))forget(n)
    }
    if(elapsed>=next&&notices.length<3&&h.pos.y<70)generate()
    if((notices.length!==before||last!==prior)&&h.call('page')===key)h.refresh()
    let nearest:Notice|undefined,distance=Infinity
    for(const n of notices){
      const site=n.site,d=h.pos.distanceToSquared(site.at)
      if(d<distance&&abs(site.at.y-h.pos.y)<1.75){nearest=n;distance=d}
    }
    if(marked&&h.g.map.guide.goal?.name!==marked.site.s.name)marked=undefined
    if(marked)h.target(marked.site.at,marked.site.s.name)
    if(nearest){
      const n=nearest,{s}=n.site
      if(distance<(h.g.active?5.8**2:3.05**2)&&abs(h.g.active?.speed??0)<2.7){
        h.offer('参加 · '+s.name,()=>start(s,n),45)
      }
    }
  }
  function reportImpact(speed:number){
    if(!Number.isFinite(speed)||speed<3)return
    if(active){active.impact(speed);return}
    if(!h.free||!enabled)return
    impact=80
    next=min(next,max(60,elapsed+4))
  }
  h.on('car:impact',(_car,speed:number)=>reportImpact(speed))
  h.on('guide',(_p:unknown,label:string)=>{marked=notices.find(n=>n.site.s.name===label)})
  h.on('begin',()=>{marked=undefined})
  h.on('ride:impact',reportImpact)
  h.on('career:done',(id:string)=>{job=id;jobTTL=180})
  h.on('event:start',(id:string)=>{
    const s=events.find(v=>v.id===id)
    return !!s&&start(s)
  })
  h.on('event:list',()=>notices.map(n=>({id:n.site.s.id,name:n.site.s.name,at:n.site.at.clone(),left:n.left})))
  h.app(key,'街头见闻','附近活动、导航与 20 种街头体验',draw)
  return {
    tick,after(){active?.after()},
    reset(){
      if(active)h.cancel()
      for(const n of notices.slice())forget(n)
      elapsed=impact=jobTTL=0;next=interval();last=job=''
    }
  }
}
