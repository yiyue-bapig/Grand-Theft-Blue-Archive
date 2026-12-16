import type {Campus,Module,Page} from './campus-api'
import {type Pt} from './math'
import {Shift} from './career-shift'
import {ids,trades,eventJobs,near,nearestRoad,order,request,type Changes,type Stop,type Trade,type Order} from './career-orders'

type Entry={xp:number,count:number,best:number,stars:number,boost:boolean}
type Diary=Record<Trade,Entry>
type Receipt={id:Trade,head:string,summary:string,lines:string[],fees:string}
const grade=(xp:number)=>xp>=36?3:xp>=16?2:xp>=6?1:0
const ranks=['见习','熟手','骨干','金牌']
const level=(e:Entry)=>ranks[grade(e.xp)]
const rankInfo=(e:Entry)=>{
  const rank=grade(e.xp)
  return level(e)+(rank===3?' · 满级':' · '+e.xp+' / '+[6,16,36][rank]+' 经验')+
    (rank?' · 职级奖 +'+Math.ceil(rank/2)+' 券':'')
}
const integer=(n:number,max=999999)=>Number.isSafeInteger(n)&&n>0?Math.min(max,n):0
const rideIds=new Set(['electric','boat','food'])
const taskId=(id:Trade)=>'careers:'+id
const price=(s:Stop)=>s.action==='deliver'&&s.value?' · 保温 '+s.value+' 秒':s.action==='serve'?' · 火候 '+s.value+'%':''
const caption=(s:Stop)=>s.label+(s.clue?' · '+s.clue+'侧':'')
const initial=(h:Campus):Diary=>{
  const saved=h.read<Diary>('careers',{} as Diary)
  const diary={} as Diary
  for(const id of ids){
    const e=saved?.[id]
    diary[id]={xp:integer(e?.xp),count:integer(e?.count),best:integer(e?.best,100),stars:integer(e?.stars,3),boost:e?.boost===true}
  }
  return diary
}
export default function(h:Campus):Module{
  const diary=initial(h)
  let batch=Math.floor(Math.random()*0x7fffffff)
  let run:Shift|undefined,preview:Order|undefined,last:Receipt|undefined
  let chosen:Stop|undefined,waiting:{job:Order,entry:Stop}|undefined
  let next:Order|undefined,chain=0,invite=0
  let board:Order[]=[]
  let details=false
  const g=h.g
  function changes(id:Trade):Changes{
    if(id==='parcel'&&h.call('venue:inside')==='garage'){
      const [x,y,z]=h.call<Pt>('venue:door','garage')
      return {pickup:{label:'南埠转运仓 · 门外揽件区',pos:[x,y,z+2.98]}}
    }
    if(id==='rescue'){
      const cars=g.fleet.all.filter(c=>c!==g.fleet.active&&c.body.active&&!c.wear.disabled&&
        !c.traffic&&!c.police&&!c.contactLock&&c.pos.y> -1&&c.pos.y<14&&Math.abs(c.speed)<.5)
      cars.sort((a,b)=>a.wear.integrity-b.wear.integrity||a.pos.distanceToSquared(h.pos)-b.pos.distanceToSquared(h.pos))
      return {cars}
    }
    if(id==='repair'){
      const damage=g.props.inspect().filter(o=>o.changed&&o.kind!=='float'&&!o.id.startsWith('hand-')).map(o=>({
        label:nearestRoad(o.x,o.z)+(o.kind==='pole'?' · 路灯':' · 设施'),pos:[o.x,o.y,o.z] as Pt,stand:o.id
      }))
      const p=h.pos
      damage.sort((a,b)=>near(a,p.x,p.y,p.z)-near(b,p.x,p.y,p.z))
      return {damage}
    }
    return {}
  }
  const make=(id:Trade)=>order(id,++batch,h.pos.toArray(),changes(id))
  function first(job:Order){
    if(chosen&&job===preview&&job.stages[0].stops.includes(chosen))return chosen
    const {x,y,z}=h.pos
    let stop=job.stages[0].stops[0]
    for(const s of job.stages[0].stops)if(near(s,x,y,z)<near(stop,x,y,z))stop=s
    return stop
  }
  // A parked car, a toppled pole or a moored boat can occupy the actual
  // service point. Place the start circle beside it, still within reach.
  function meeting(s:Stop):Pt{
    const [x,y,z]=s.pos,space=g.city.space,water=y< -3
    const test=(u:number,v:number):Pt|undefined=>{
      const hit=space.ground(u,v,y+.45,undefined,false)
      if(water?hit.height>y-.56:!hit.body||Math.abs(hit.height-y)>.54)return
      const floor=water?y:hit.height
      if(!space.obstacle(u,floor+.19,v,.35,1.46,g.active?.body))return [u,floor,v]
    }
    const base=test(x,z)
    if(base&&!s.car&&!s.stand)return base
    const r=s.car?2.3:s.stand ? .98 :water?3.3:Math.min(1.65,s.radius*.4)
    for(let i=0;i<12;i++){
      const a=(s.car?.yaw||0)+Math.PI*i/6
      const found=test(x+r*Math.cos(a),z-r*Math.sin(a))
      if(found)return found
    }
    return base??[x,y,z]
  }
  const gap=(job:Order)=>{
    const {x,y,z}=h.pos
    const room=h.call<string>('venue:inside')
    const door=room&&h.call<Pt>('venue:door',room)
    return Math.round(door?near(first(job),...door):near(first(job),x,y,z))
  }
  function drawBatch(){
    board=ids.map(make)
    board.sort((a,b)=>Number(diary[b.id].boost)-Number(diary[a.id].boost)||gap(a)-gap(b))
  }
  function suggested(id:Trade){
    if(h.pos.y< -1)return make('tour')
    const options:Trade[]=['taxi','food','parcel','bus','stall']
    const list=options.filter(k=>k!==id).map(make)
    return list.sort((a,b)=>gap(a)-gap(b))[0]
  }
  function settle(r:Shift){
    if(run!==r)return
    const {id,job,stars,score}=r,e=diary[id]
    const gradePay=Math.ceil(grade(e.xp)/2),link=Math.min(2,Math.floor(++chain/2))
    const extras=[job.base+' 基础',stars+' 评价']
    if(gradePay)extras.push(gradePay+' 职级')
    if(link)extras.push(link+' 连单')
    if(r.specialty)extras.push('1 '+r.specialty)
    if(r.merit)extras.push('1 '+r.merit)
    if(e.boost)extras.push(id==='supply'?'1 商会折扣':'1 街头协作')
    const total=job.base+stars+gradePay+link+Number(!!r.specialty)+Number(!!r.merit)+Number(e.boost)
    const before=level(e)
    const xp=stars+Number(h.call('friend:count')>0)
    e.count++
    e.xp+=xp
    e.best=Math.max(e.best,score)
    e.stars=Math.max(e.stars,stars)
    e.boost=false
    h.save('careers',diary)
    const summary=(id==='photo'?'构图 ':'服务 ')+r.service+(id!=='photo'?' · 平稳 '+r.safety:'')+' · 时效 '+r.timeScore
    const up=before===level(e)?'':' · 晋升'+level(e)
    last={id,head:r.name+' · '+score+' 分 · 连续 '+chain+' 单'+up,summary:summary+' · 用时 '+Math.round(r.clock)+' 秒',
      lines:r.log.slice(),fees:extras.join(' + ')+'　应得 '+total+' 券 · 经验 +'+xp+(xp>stars?'（含同伴协助）':'')}
    board=[]
    preview=undefined
    details=false
    h.finish(stars,total,summary+up,score)
    h.call('career:done',id,stars,score,h.pos.clone())
    next=suggested(id)
    invite=14
  }
  function spawn(job:Order){
    const [,name,model]=trades[job.id]
    if(!model)return
    if(h.call('venue:inside')){h.say('请先到室外再召唤'+name);return}
    const ok=h.call<boolean>(rideIds.has(model)?'ride:spawn':'car:spawn',model)
    if(!ok)h.say('附近空间不足，可在'+(model==='boat'?'水边':'路旁')+'再召唤'+name)
    else h.say('已乘上'+name+' · 行驶 12 米可获专车奖')
  }
  function start(job:Order,entry=first(job),arrival?:Pt){
    if(run||!h.free){h.say('请先结束进行中的活动');return false}
    if(!arrival&&h.pending){h.say('已有待开始的活动，可在任务栏取消');return false}
    const id=taskId(job.id),title=trades[job.id][0]+' · '+job.title
    if(h.book){
      const at=arrival??meeting(entry)
      const radius=Math.min(2.3,Math.max(1,entry.radius-near(entry,...at)-.12))
      if(h.book(id,title,at,()=>start(job,entry,at),radius)){
        if(h.pending?.id!==id)return false
        waiting={job,entry}
        preview=chosen=undefined
        details=false
        invite=0
        return true
      }
    }
    waiting=undefined
    const r=new Shift(h,job,settle)
    const cancel=()=>{
      if(run!==r)return
      const complete=r.done
      r.cleanup()
      run=undefined
      if(!complete){chain=0;next=undefined}
      preview=undefined
      board=[]
    }
    const retry=()=>{if(run===r)h.cancel();start(job)}
    if(!h.begin({id,title,travel:true,cancel,retry}))return false
    run=r
    invite=0
    preview=next=undefined
    details=false
    h.say(r.name+' · '+r.target().label+'　'+r.target().verb)
    return true
  }
  function showStop(p:Page,s:Stop,active?:Shift){
    const desc=s.verb+price(s)
    if(!active){p.text(caption(s)+'　'+desc);return}
    const pinned=active.pin===s
    p.item(caption(s),desc+' · '+Math.round(active.gap(s))+' 米',()=>{
      if(run!==active||!active.stops.includes(s))return
      active.navigate(pinned?undefined:s)
      h.resume()
    },pinned?'取消导航':'导航')
  }
  function showPlan(p:Page,job:Order,active?:Shift){
    for(let i=active?.currentStep??0;i<job.stages.length;i++){
      const stage=job.stages[i],now=active?.currentStep===i?active:undefined
      const entries=now?.stops??stage.stops,n=now?.left??stage.need
      const title=entries.length===1?entries[0].verb:
        job.id==='supply'?'每类选一家 · 还需 '+n+' 类':job.id==='lost'?'按线索查找':
        n===entries.length?'任意顺序 · '+n+' 站':'任选 '+n+' 站'
      p.section('第 '+(i+1)+' 步　'+title)
      for(const s of entries){
        if(!active&&h.book&&preview===job&&i===0&&entries.length>1){
          p.item(caption(s),s.verb+price(s),()=>{chosen=s;p.refresh(true)},first(job)===s?'起点':'设为起点')
        }else showStop(p,s,now)
      }
    }
    if(active?.log.length){
      p.section('办理记录')
      for(const s of active.log)p.text(s)
    }
  }
  const describe=(j:Order)=>j.title+' · '+first(j).label+' '+gap(j)+' 米 · '+j.steps+' 站'
  function transports(p:Page,job:Order){
    const buttons:[string,()=>void][]=[['车行换乘',()=>h.call('venue:use','dealer')],['轻骑与船',()=>h.open('bikes')]]
    if(trades[job.id][1])buttons.unshift(['召唤'+trades[job.id][1],()=>{h.resume();spawn(job)}])
    p.row(...buttons)
  }
  function draw(p:Page){
    if(h.pending){
      if(waiting&&taskId(waiting.job.id)===h.pending.id){
        const {job,entry}=waiting
        p.title(h.pending.title,'前往「'+entry.label+'」，进入光圈后自动开始。'+trades[job.id][3])
        p.row(['继续赶路',()=>h.resume(),true],['任务栏',()=>h.open('jobs')])
        transports(p,job)
        p.text('到场后按 '+g.input.label('KeyE')+' '+entry.verb+'。可自由换乘，取消请到任务栏。')
        showPlan(p,job)
      }else{
        p.title('职业大厅','已有活动待开始 · '+h.pending.title+'。可在任务栏查看或取消。')
        p.button('查看任务栏',()=>h.open('jobs'))
      }
      return
    }
    if(run){
      const r=run,job=r.job
      p.title(r.name+' · '+job.title,trades[r.id][3])
      p.text('已办理 '+r.work+' / '+job.steps+' · '+r.timing+' · 平稳 '+r.safety)
      p.row(['继续',()=>h.resume()],['就近导航',()=>{r.navigate();r.navigate(r.target());h.resume()}],
        ['放弃委托',()=>{h.cancel();p.refresh(true)}])
      transports(p,job)
      p.text('额外 1 券 · '+request(job))
      p.text('可自由换乘。点下方站点更改导航，沿途也可先办其他站。')
      showPlan(p,job,r)
      return
    }
    if(details&&last){
      p.title(last.head,last.summary)
      p.text(last.fees)
      p.row(['返回职业大厅',()=>{details=false;p.refresh(true)}],['同职业新单',()=>{preview=make(last!.id);details=false;p.refresh(true)}])
      for(const s of last.lines)p.text(s)
      if(next)p.item('顺路接单 · '+trades[next.id][0],describe(next),takeNext,'接单',!h.free)
      return
    }
    if(preview){
      const job=preview,id=job.id,[name,vehicle,,about]=trades[id],e=diary[id]
      p.title(name+' · '+job.title,about)
      if(h.book)p.text('起点 · '+first(job).label+'（'+gap(job)+' 米）。接单后自行前往，进入光圈自动开始。'+
        (job.stages[0].stops.length>1?'下方可换起点。':''))
      p.text(rankInfo(e)+' · 已完成 '+e.count+' 单 · 最佳 '+e.best+' 分')
      p.text('站间约 '+job.metres+' 米 · 参考 '+job.par+' 秒 · 超时仍可结算')
      p.text('基础 '+job.base+' 券 · 评价 1 至 3 券'+(vehicle?' · '+vehicle+'行驶 12 米 +1 券':'')+
        (e.boost?' · 街头协作 +1 券':''))
      p.text('额外 1 券 · '+request(job))
      p.row(['接下此单',()=>start(job),true,!h.free],['换一单',()=>{preview=make(id);p.refresh(true)}],['职业大厅',()=>{preview=undefined;p.refresh(true)}])
      if(!h.free)p.text('结束当前活动后即可接单。')
      showPlan(p,job)
      return
    }
    if(!board.length)drawBatch()
    p.title('职业大厅','接单后自行前往起点，进入光圈自动开始。首站办理后计时，可步行、换乘或游泳。带同伴完成额外获得 1 点经验。')
    if(last)p.item(last.head,last.summary,()=>{details=true;p.refresh(true)},'结算明细')
    if(next)p.item('顺路接单 · '+trades[next.id][0],describe(next),takeNext,'接单',!h.free)
    p.row(['换一批',()=>{drawBatch();p.refresh(true)}])
    p.section('可选委托 · '+ids.length+' 项')
    for(const j of board){
      const e=diary[j.id]
      p.item(trades[j.id][0]+(e.boost?' · 协作加奖':''),describe(j),()=>{preview=j;p.refresh(true)},
        level(e)+(e.stars?' '+'★'.repeat(e.stars):''))
    }
  }
  const takeNext=()=>{if(next)start(next)}
  h.app('careers','职业大厅','十二种自由委托、连单与职业成绩',draw)
  h.on('venue:use',(id:string)=>{
    if(id!=='garage')return
    if(!run&&!h.pending){
      details=false
      chosen=undefined
      preview=make('parcel')
    }
    h.open('careers')
    return true
  })
  h.on('career:start',(id:Trade)=>ids.includes(id)&&start(make(id)))
  h.on('event:done',(event:string,stars:number)=>{
    const id=eventJobs[event]
    if(!ids.includes(id)||!(stars>0))return
    const e=diary[id]
    e.xp+=1
    e.boost=true
    h.save('careers',diary)
    board=[]
  })
  h.on('photo',()=>run?.shutter())
  h.on('ride:serve',()=>run?.serve())
  return {
    tick(dt){
      if(waiting&&!h.pending){waiting=undefined;board=[]}
      if(run)run.tick(dt)
      else if(next&&invite>0&&h.playable&&h.free&&!h.pending){
        invite-=dt
        h.offer('顺路接单 · '+trades[next.id][0]+' · '+first(next).label,takeNext,25)
      }
    }
  }
}
