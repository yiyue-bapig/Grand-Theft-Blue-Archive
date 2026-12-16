import type {Campus,Module,Page} from './campus-api'
import type {Vector3} from 'three'
import {catalog,flat,near,plan,taskId,type Kind,type Plan,type Spec} from './incident-routes'
import {IncidentScene,blocked,type Weather} from './incident-scene'
import {Round} from './incident-round'
import {abs,max,min} from './math'
import {outageHours,outageTime} from './outage'

type Saved={v:1;enabled:boolean}
type Listing={id:Kind;plan:Plan;elapsed:number;stage?:IncidentScene}
const locate=(id:string)=>catalog.find(s=>s[0]===id)
const key='incidents',span=91
const label=(s:Listing)=>(s.stage?'围观 · ':'集合点 · ')+s.plan.spec[1]
const invitation='incidents:invite'

export default function install(h:Campus):Module{
  const saved=h.read<Saved|null>(key,null)
  let enabled=saved?.v===1?saved.enabled!==false:true
  let show:Listing|undefined,round:Round|undefined,pick:Spec|undefined,watching=false
  let remaining=93+Math.random()*52,preferred:Kind|undefined,last:Kind|undefined
  let sample=0,road=0
  let nextOutage=0
  const tooEarly=(id:Kind)=>id==='blackout'&&!outageHours(h.g.studio.hour)
  const unavailable='全城停电仅在'+outageTime+'开放'
  function daylight(){
    if(show?.id==='blackout')close()
    if(h.pending?.id===taskId('blackout')||h.task?.id===taskId('blackout')){
      h.cancel()
      h.say('天亮了，街区已恢复供电。本次事件结束，不影响已有记录。')
    }
  }
  const interval=()=>{remaining=142+Math.random()*102;preferred=undefined}
  function close(){
    if(!show)return
    h.call('guide:clear',label(show))
    if(show.stage)show.stage.clear()
    else h.call('action:pin',invitation,null,'event')
    show=undefined;watching=false
    interval()
  }
  function state(){
    const scene=round?.scene??show
    return scene?{id:scene.id,name:scene.plan.spec[1],at:scene.plan.at.clone(),playing:!!round,
      invited:!!show&&!show.stage,left:max(0,round?.remaining??span-scene.elapsed)}:null
  }
  function clearArea(){
    return h.free&&!h.pending&&!h.g.transferring&&!h.call('venue:inside')&&
      !h.call('action:fly')&&!h.call('waters:diving')&&!h.call('wardrobe:fitting')&&
      !h.call<{active:string}|undefined>('action:flags')?.active
  }
  function watch(spec:Spec,manual:boolean){
    if(tooEarly(spec[0])){if(manual)h.say(unavailable);return false}
    if(!clearArea()||round||show&&(!manual||show.stage))return false
    const r=plan(h.g.city,spec)
    if(blocked(h,r.id)){if(manual)h.say('先在风暴与停电页结束当前临时天气');return false}
    // The scheduler publishes only a meeting point. Only an explicit
    // spectator request can borrow vehicles or change the weather here.
    if(show)close()
    const stage=manual?new IncidentScene(h,r,false):undefined
    if(stage&&!stage.valid){
      stage.clear()
      h.say('活动地点暂被占用，请稍后再试')
      return false
    }
    show={id:r.id,plan:r,elapsed:0,stage};last=r.id
    if(r.id==='blackout')nextOutage=h.time+600
    if(manual)navigate()
    else{
      h.call('action:pin',invitation,r.at,'event',spec[1])
      h.call('action:notice',spec[1]+' · '+spec[2],'可在集合点或手机「全城大事件」报名')
      if(h.call('page')===key)h.refresh()
    }
    return true
  }
  function navigate(){
    if(!show||h.pending)return
    if(watching){h.call('guide:clear',label(show));watching=false;h.refresh();return}
    watching=true
    h.call('guide',show.plan.at,label(show))
    h.resume()
  }
  function start(spec:Spec,arrived=false){
    if(spec[0]==='drop'&&h.call('action:fly')){h.say('请先着陆并下机，再从地面参加空投争夺');return false}
    if(tooEarly(spec[0])){h.say(unavailable);return false}
    if(round||!h.free)return false
    const r=plan(h.g.city,spec),id=taskId(r.id),radius=r.id==='wave'?4.4:r.track?3.25:2.45
    if(blocked(h,r.id)){
      h.say('当前临时天气由别的活动控制，请在结束后再参加')
      return false
    }
    if(h.book?.(id,spec[1],r.at,()=>start(spec,true),radius)){
      if(h.pending?.id===id){
        close()
        pick=undefined
        return true
      }
      return false
    }
    let session:Round|undefined
    const cancel=()=>{
      session?.clear()
      if(round===session)round=undefined
      interval()
    }
    if(!h.begin({id,title:spec[1],travel:r.id==='gold',cancel,retry:()=>start(spec)}))return false
    close()
    if(!arrived&&!near(h.pos,r.at,radius)&&!h.go(r.at,r.yaw)){
      h.cancel();h.say('无法抵达起点');return false
    }
    const scene=new IncidentScene(h,r,true)
    if(!scene.valid){
      scene.clear();h.cancel();h.say('现场空间不足，请清空车道或腾出物品栏再试');return false
    }
    session=round=new Round(scene,(stars,msg,score)=>{
      if(round===session&&h.task?.id===id)h.finish(stars,stars?2+2*stars:0,msg,score)
    })
    last=r.id
    if(r.id==='blackout')nextOutage=h.time+600
    h.say(spec[3],3950)
    return true
  }
  function playlist(){
    const p=h.pos,g=h.g
    const weather=h.call<Weather|null>('action:storm')
    const streets=h.call<{at:Vector3;name:string}[]>('event:list')??[]
    if(streets.some(n=>near(n.at,p,19)||n.name&&n.name===g.map?.guide.goal?.name)){
      remaining=16
      return
    }
    let best=Infinity,spec:Spec|undefined
    for(const s of catalog){
      const id=s[0]
      // Supply drops are opt-in, including the spectator version.
      if(id==='drop'||last===id||weather&&(id==='storm'||id==='blackout'))continue
      // No night multiplier. Allow at most one automatic outage per ten
      // minutes of simulated play. Do not announce right before sunrise.
      if(id==='blackout'&&(tooEarly(id)||h.time<nextOutage||
        g.opt.autoCycle&&g.studio.hour>=3&&g.studio.hour<5))continue
      const at=plan(g.city,s).at,d=flat(p,at)
      if(streets.some(n=>flat(n.at,at)<22))continue
      let w=1/(1+(d/80)**2)
      if(id===preferred)w*=14
      if(id==='wave'&&(g.active?.kind==='boat'||g.walker.swimming))w*=9
      if(id==='storm'&&g.climate.rain>.22)w*=3
      if(g.fleet.active&&(id==='sprint'||id==='chase'||id==='crown'))w*=3
      if(!g.active&&id==='beast')w*=2
      const priority=-Math.log(max(.00001,Math.random()))/w
      if(priority<best){spec=s;best=priority}
    }
    if(!spec||!watch(spec,false))remaining=24
  }
  function suggest(id:Kind){
    if(!enabled||!h.free||show||h.pending||round)return
    preferred=id;remaining=min(remaining,49+Math.random()*27)
  }
  function tick(dt:number,t:number){
    if((round?.scene.id==='blackout'||show?.id==='blackout'||h.pending?.id==='incidents:blackout')&&
        !outageHours(h.g.studio.hour))daylight()
    if(round){
      if(h.playable)round.update(dt,t)
      return
    }
    if(show){
      const s=show.plan.spec
      if(h.task||h.pending||h.g.jobs.run||h.g.games.site||
          h.g.leisure.active||h.call('editor:active')||h.call('venue:inside')){
        close();return
      }
      if(watching&&h.g.map?.guide.goal?.name!==label(show))watching=false
      if(!h.playable)return
      if((show.elapsed+=dt)>=span){close();if(h.call('page')===key)h.refresh();return}
      show.stage?.update(dt,t)
      if(near(h.pos,show.plan.at,show.id==='wave'?5.6:4.2)&&abs(h.g.active?.speed??0)<3.3){
        h.offer('报名 · '+s[1],()=>start(s),46)
      }
      return
    }
    if(!enabled||!h.playable||!h.free||h.pending)return
    if((sample-=dt)<=0){
      sample=.6
      if(goodSpeed())road+=sample
      else road=0
      if(road>7){suggest('crown');road=0}
    }
    if((remaining-=dt)>0)return
    if(!clearArea()||h.g.combat.busy||h.g.fleet.stars>0||h.g.city.inside(h.pos)||h.g.walker.pos.y>65){remaining=19;return}
    playlist()
  }
  function goodSpeed(){return h.g.fleet.active&&abs(h.g.fleet.active.speed)>18}
  function page(p:Page){
    p.title('全城大事件','报名后自行前往金色光圈，到场开始。选「只看演出」可单独开启旁观。')
    if(round){
      const s=round.scene.plan.spec
      p.section('进行中 · '+s[1])
      p.text(s[3]+(round.preparing?'　准备剩余 ':'　剩余 ')+Math.ceil(round.remaining)+' 秒')
      p.row(['继续',()=>h.resume()],['重试',()=>h.call('task:retry')],['退出事件',()=>{h.cancel();p.refresh(true)}])
      return
    }
    if(h.pending){
      p.section('待到场 · '+h.pending.title)
      p.row(['继续赶路',()=>h.resume()],['查看任务栏',()=>h.open('jobs')])
      return
    }
    if(show){
      const r=show.plan,s=r.spec
      p.section((show.stage?'正在旁观 · ':'活动邀请 · ')+s[1]+' · '+Math.ceil(span-show.elapsed)+' 秒')
      p.text(s[2]+' · '+Math.round(flat(h.pos,r.at))+' 米。'+s[3])
      p.row(['报名参加',()=>start(s),false,!h.free],[watching?'取消导航':show.stage?'导航旁观':'导航集合点',navigate,false,!h.free],
        [show.stage?'结束现场':'忽略邀请',()=>{close();p.refresh()}])
    }else p.text('空投争夺仅在主动报名到场或选择「只看演出」后出现。其他随机事件的集合点会标在地图上。')
    p.button(enabled?'随机大事件已开启':'随机大事件已关闭',()=>{
      enabled=!enabled
      if(!enabled)close()
      interval()
      if(!h.save(key,{v:1,enabled}))h.say('本机存储空间不足，本次设置仍然有效')
      p.refresh()
    },enabled)
    p.section('指定体验')
    for(const s of catalog){
      const record=h.call<{stars:number;score:number}|undefined>('record',taskId(s[0]))
      if(tooEarly(s[0])){
        p.item(s[1]+' · '+s[2],outageTime+'开放。可在漫游菜单中调整时段。',()=>{},'仅限夜间',true)
        continue
      }
      p.item(s[1]+' · '+s[2],s[3]+'　'+s[4]+' 秒',()=>{pick=pick===s?undefined:s;p.refresh()},
        record?'★'.repeat(record.stars)+' '+record.score:'选择',!h.free)
      if(pick===s&&s[0]==='gold'){
        p.text('金箱跟车走。重撞会掉箱，换车时在原车旁停稳转运。三箱即可交付，满载无损可争三星。')
        for(const route of ['直送','绕行']){
          const best=[3,4].map(n=>{
            const time=h.read<number>('gold:'+route+n,0)
            return time>0&&Number.isFinite(time)?n+' 箱 '+time.toFixed(2)+' 秒':''
          }).filter(Boolean)
          if(best.length)p.text(route+'最佳　'+best.join('　'))
        }
      }
      if(pick===s)p.row(['报名去现场',()=>start(s),true,!h.free],['只看演出',()=>{
        if(!watch(s,true))h.say('结束当前事件或离开室内后再试')
      },false,!clearArea()||!!show?.stage])
    }
    p.row(['街头见闻',()=>h.open('events')],['日常竞速',()=>h.open('races')])
  }
  h.app(key,'全城大事件','路上对决、空投、极端天气与机巧狮',page)
  h.on('incidents:state',state)
  h.on('clock:daylight',daylight)
  h.on('incidents:active',(stagedOnly=false)=>!!round||!!show&&(!stagedOnly||!!show.stage))
  h.on('incidents:start',(id:string)=>{const s=locate(id);return !!s&&start(s)})
  h.on('incidents:watch',(id:string)=>{const s=locate(id);return !!s&&watch(s,true)})
  h.on('incidents:stop',()=>{if(show){close();return true}return false})
  h.on('guide',(_p:Vector3,name:string)=>{
    if(h.pending)close()
    else if(show&&name!==label(show))watching=false
  })
  h.on('action:horn',()=>{round?.horn()})
  h.on('action:crash',(_p:Vector3,power:number,player:boolean)=>{
    if(!player)return
    if(round)round.impact(power)
    else if(power>.61)suggest('crash')
  })
  h.on('world:smash',(ev:{player:boolean;chain:number})=>{if(ev?.player&&ev.chain>=3)suggest('beast')})
  h.on('heat:caught',()=>{round?.caught()})
  h.on('begin',()=>{close()})
  return {tick,reset(){if(round)h.cancel();close();pick=undefined;interval()}}
}
