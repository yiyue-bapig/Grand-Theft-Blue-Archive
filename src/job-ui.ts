import './job-ui.css'
import {courseCategory,courseUnit,formatTime,type Bulletin,type Course,type Finish,type LocalGame,type MarkRecord,type RunView} from './challenges'
import {zones} from './space'
import {ticketBalance} from './leisure-records'
import {driftMinimum} from './route-rules'

const kinds={race:'竞速',delivery:'配送',trail:'打卡',drift:'漂移',parking:'停车',slalom:'绕桩',
  porcelain:'易碎品',meal:'热餐',tea:'鲜茶',ice:'冷运',photo:'摄影',parkour:'跑酷'}
const typeName=(c:Course)=>kinds[c.rule??c.kind]
const rides={foot:'步行',cycle:'自行车',mini:'糖果小车',sedan:'巡游轿车',boat:'游船'}
const phases={board:'就位',ready:'准备',run:'前往',pickup:'取件',drop:'交件',failed:'未达标'}
const icons={
  race:'<path d="M5 21V3 M5 4C10 1 14 7 20 4V14C14 17 10 11 5 14Z M10 4V13 M15 6V15 M6 9Q9 8 13 9.5T20 10"/>',
  delivery:'<path d="M3 7 12 2 21 7V17L12 22 3 17Z M3 7 12 12 21 7 M12 12V22 M7.5 4.5 16.5 9.5V14"/>',
  trail:'<path d="M8 20H15Q22 20 22 15T16 10H15 M13 8C13 12 8 16 8 16S3 12 3 8a5 5 0 1 1 10 0Z"/><circle cx="8" cy="8" r="1.2"/>',
  skill:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.3"/><path d="M3 11 10 12M21 11 14 12M12 14V21"/>',
  photo:'<path d="M3 7H7L9 4H15L17 7H21V20H3Z"/><circle cx="12" cy="13" r="4"/><path d="M18 10H18.4"/>',
  ticket:'<path d="M2 5H22V10a2 2 0 0 0 0 4V19H2V14a2 2 0 0 0 0-4Z M15 5V7M15 11V13M15 17V19"/>',
  arrow:'<path d="M3 12H21L14 5M21 12 14 19"/>',
  star:'<path d="M12 2 15 8.5 22 9.5 17 14.5 18.2 21.6 12 18.2 5.8 21.6 7 14.5 2 9.5 9 8.5Z"/>'
}
const icon=(key:keyof typeof icons)=>'<svg class="ui-ic" aria-hidden="true" viewBox="0 0 24 24">'+icons[key]+'</svg>'
const safe=(v:string)=>v.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const number=(n:number)=>String(n).padStart(2,'0')
const time=(n:number)=>formatTime(Math.max(0,n))
const distance=(n:number)=>Math.max(0,Math.round(n))+' 米'
const score=(n:number,unit:Finish['unit'])=>unit==='time'?time(n):Math.round(n)+' 分'
const stars=(n:number)=>'<span class="job-stars" role="img" aria-label="'+n+' 星">'+[1,2,3].map(i=>'<i class="'+(i<=n?'earned':'')+'">'+icon('star')+'</i>').join('')+'</span>'
const progress=(r:RunView)=>Math.min(r.course.points.length,r.index+1)+' / '+r.course.points.length
const stage=(r:RunView)=>r.phase==='failed'?phases.failed:r.target.through?'途经':r.phase==='run'&&r.course.kind==='trail'?(r.target.subject?'取景':'打卡'):phases[r.phase]
const change=(e:HTMLElement,v:string)=>{if(e.textContent!==v)e.textContent=v}
const stamp=(record:MarkRecord|undefined,unit:Finish['unit'])=>record&&record.count?
  '<span class="job-mark"><span>本地最佳 <strong>'+score(record.value,unit)+'</strong></span>'+
  '<span>'+stars(record.stars)+'<small>已完成 '+record.count+' 次</small></span></span>':
  '<span class="job-mark blank">'+stars(0)+' 待挑战</span>'
function route(c:Course,i:number,b:Bulletin){
  const live=b.run?.course.id===c.id,unit=courseUnit(c),group=courseCategory(c)
  const points=c.kind==='delivery'?c.points.filter(p=>!p.through).length+' 站':c.points.length+(c.rule==='photo'?' 张':' 个地点')
  const control=!b.run?'<button data-action="jobStart" data-arg="'+safe(c.id)+'" aria-label="接取'+safe(c.name)+'">接取'+icon('arrow')+'</button>':
    live?'<span class="job-tag">'+(b.run?.phase==='failed'?'未达标':'进行中')+'</span>':''
  return '<article data-group="'+group+'" class="job-card'+(live?' current':'')+'">'+
    '<header><span class="job-icon">'+icon(c.rule==='photo'?'photo':group)+'</span><div><h3>'+safe(c.name)+'</h3>'+
    '<small>'+typeName(c)+'　·　'+rides[c.vehicle]+'　·　'+points+'</small></div><b>'+number(i+1)+'</b></header>'+
    '<p>'+safe(c.description)+'</p>'+
    '<div class="job-times"><span>三星 <b>'+score(c.gold,unit)+'</b></span><span>二星 <b>'+score(c.silver,unit)+'</b></span><span>'+
      (c.rule==='drift'?'一星 '+driftMinimum+' 分':'完成获一星')+'</span></div>'+
    '<footer>'+stamp(b.records[c.id],unit)+control+'</footer></article>'
}
function local(g:LocalGame,b:Bulletin){
  const zone=zones[g.zone-1]
  return '<article class="job-card local"><header><span class="job-icon">'+number(g.zone)+'</span><div><h3>'+safe(g.title)+'</h3>'+
    '<small>'+safe(zone?.label??'学院')+'</small></div></header><p>'+safe(g.description)+'</p>'+
    '<footer>'+stamp(b.records[g.id],'score')+
    (!b.run?'<button data-action="jobVisit" data-arg="'+safe(g.id)+'" aria-label="前往'+safe(g.title)+'">前往'+icon('arrow')+'</button>':'')+
    '</footer></article>'
}
function liveCard(r:RunView){
  const failed=r.phase==='failed'
  return '<section class="job-active"><header><small>'+(failed?'未达标':'进行中')+'</small><strong>'+safe(r.course.name)+'</strong><time>'+time(r.elapsed)+'</time></header>'+
    '<p>'+(failed?safe(r.meter?.label??'请重试'):stage(r)+'　'+safe(r.target.label)+'　'+progress(r)+(r.meter?'　'+safe(r.meter.label):''))+'</p>'+
    '<div><button data-action="jobRetry">重试</button><button data-action="jobCancel">放弃任务</button></div></section>'
}
export type JobSection='courses'|'games'
export function jobBoard(b:Bulletin,section:JobSection){
  const games=section==='games'
  const counter=(items:{id:string}[])=>'<small>'+items.filter(i=>b.records[i.id]?.count>0).length+' / '+items.length+'</small>'
  const groups=[['all','全部'],['skill','车技'],['race','竞速'],['delivery','配送'],['trail','探索']]
  const tabs=games?'':'<div class="job-filters" role="group" aria-label="路线类型">'+groups.map(([id,name])=>{
    const count=id==='all'?b.courses.length:b.courses.filter(c=>courseCategory(c)===id).length
    return '<label><input name="route-group" type="radio" value="'+id+'"'+(id==='all'?' checked':'')+'><span>'+name+' <small>'+count+'</small></span></label>'
  }).join('')+'</div>'
  return '<div class="job-page">'+(b.run?liveCard(b.run):'')+
    '<div class="job-controls"><div class="job-categories choices" role="group" aria-label="任务分类与已完成数">'+
    '<button data-jobs="courses" aria-pressed="'+!games+'">路线任务'+counter(b.courses)+'</button>'+
    '<button data-jobs="games" aria-pressed="'+games+'">九区小游戏'+counter(b.games)+'</button></div>'+tabs+'</div>'+
    '<div class="job-award"><span>'+icon('ticket')+'校园券 <b>'+ticketBalance()+'</b></span><span>'+(games?'达成一星 +1 券':'完成路线 +3 券')+'</span></div>'+
    (b.run?'<p class="job-note">完成或放弃当前任务后，可以切换到其他活动。</p>':games?'<p class="job-note">更多休闲活动可在地图查看。</p>':'')+
    (games?[...b.games].sort((a,b)=>a.zone-b.zone).map(g=>local(g,b)).join(''):b.courses.map((c,i)=>route(c,i,b)).join(''))+
    '</div>'
}

const hidden=(el:HTMLElement,value:boolean)=>{if(el.hidden!==value)el.hidden=value}
// Keep interaction prompts at the bottom. The timer, checkpoint and result
// share one anchor so that switching tasks never stacks duplicate panels.
export class JobPanel{
  private dock=document.createElement('div')
  private counter=document.createElement('div')
  private viewfinder=document.createElement('div')
  private subject=document.createElement('i')
  private until=0
  private launch=0
  private current=''
  private previous=''
  private shotX=NaN
  private shotY=NaN
  private gauge=''
  private fill=''
  private behind?:boolean
  private readonly el:Record<string,HTMLElement>={}
  constructor(roam:HTMLElement){
    roam.parentElement?.addEventListener('change',event=>{
      const target=event.target
      if(!(target instanceof HTMLInputElement)||target.name!=='route-group')return
      const list=target.closest('#menu-content')
      if(list)list.scrollTop=0
    })
    this.counter.id='job-go';this.dock.id='job-dock'
    this.dock.hidden=this.counter.hidden=true
    this.counter.setAttribute('role','status')
    this.dock.innerHTML=`
      <section id="job-live" hidden>
        <header><b id="job-kind"></b><strong id="job-name"></strong><time id="job-clock"></time></header>
        <div id="job-track"><i id="job-fill"></i></div>
        <div class="job-next"><b id="job-stage"></b><strong id="job-target"></strong><span id="job-distance"></span></div>
        <div class="job-detail"><span id="job-hint"></span><b id="job-index"></b></div>
        <div id="job-parking" hidden>
          <svg viewBox="0 0 106 88" aria-label="车位俯视辅助">
            <path d="M4 44H102M53 3V85" stroke="#c4efff78" stroke-dasharray="3 3"/>
            <path d="M40 21H66V67H40Z" fill="#52deff35" stroke="#98ecff" stroke-width="1.6"/>
            <path d="M47 17L53 11L59 17M47 74L53 68L59 74" fill="none" stroke="#bff2ff" stroke-width="1.8"/>
            <g id="job-car">
              <rect x="-6.7" y="-13" width="13.4" height="26" rx="3" fill="currentColor" stroke="#18375a" stroke-width="1.5"/>
              <path d="M-5 -5Q0 -8 5 -5L4 -2H-4ZM-4 5H4L5 8H-5Z" fill="#215782"/>
              <path d="M-5 -10H-2M2 -10H5" stroke="white" stroke-width="1.8"/>
              <path d="M-5 10H-2M2 10H5" stroke="#cd503d" stroke-width="1.8"/>
            </g>
          </svg>
          <div><b id="job-bay"></b><span id="job-offset"></span><span id="job-length"></span></div>
        </div>
        <div id="job-meter" hidden>
          <div class="job-detail"><strong id="job-load"></strong><span id="job-readout"></span></div>
          <div><i id="job-gauge"></i></div>
        </div>
        <div class="job-detail" id="job-split" hidden><span id="job-record"></span><b id="job-gap"></b></div>
      </section>
      <section id="job-result" role="status" hidden>
        <header><b id="job-badge"></b><strong id="job-title"></strong></header>
        <div class="job-next"><span id="job-score"></span><span id="job-rank"></span></div>
        <div id="job-summary"></div><div id="job-best"></div>
      </section>`
    for(const e of this.dock.querySelectorAll<HTMLElement>('[id]'))this.el[e.id.slice(4)]=e
    this.viewfinder.id='job-sight'
    this.viewfinder.hidden=true
    this.viewfinder.innerHTML='<svg viewBox="0 0 100 100"><path d="M3 24V12H15M85 12H97V24M97 76V88H85M15 88H3V76M46 50H54M50 46V54"/></svg>'
    this.viewfinder.append(this.subject)
    roam.append(this.viewfinder,this.dock,this.counter)
  }
  finish(f:Finish,b:Bulletin,style=0){
    const e=this.el
    const entry=b.courses.find(c=>c.name===f.title)??b.games.find(g=>g.title===f.title)
    const mark=entry&&b.records[entry.id]
    const best=f.newBest?f.value:mark?.value
    e.result.classList.toggle('impressed',style===7&&f.stars>0)
    e.result.classList.toggle('gilded',style===6&&f.stars>0)
    change(e.badge,f.newBest?'新纪录':f.stars>0?'完成':'再试一次')
    change(e.title,f.title)
    change(e.score,score(f.value,f.unit))
    e.rank.innerHTML=stars(f.stars)
    change(e.summary,f.text)
    change(e.best,best==null?'':'本地最佳　'+score(best,f.unit))
    e.best.hidden=best==null
    this.until=performance.now()+5100
    this.launch=0
    this.current=this.previous=''
  }
  update(r:RunView|null,visible:boolean){
    // With neither a run nor a pending result all three surfaces are already
    // hidden. A new result sets until even if the menu is open at that instant.
    if(!r&&!this.until&&!this.current)return
    const now=performance.now(),e=this.el
    const shot=r?.shot
    hidden(this.viewfinder,!visible||!shot)
    if(visible&&shot){
      this.viewfinder.classList.toggle('framed',shot.framed)
      const x=Math.max(5,Math.min(95,50+50*shot.x)),y=Math.max(8,Math.min(92,50-50*shot.y))
      if(x!==this.shotX){this.shotX=x;this.subject.style.left=x+'%'}
      if(y!==this.shotY){this.shotY=y;this.subject.style.top=y+'%'}
    }
    if(!visible||(!r&&now>=this.until)){
      hidden(this.dock,true);hidden(this.counter,true)
      if(!r){
        this.current=this.previous=''
        if(now>=this.until)this.until=0
      }
      return
    }
    hidden(this.dock,false)
    hidden(e.live,!r);hidden(e.result,!!r)
    if(!r){hidden(this.counter,true);return}
    this.until=0
    if(this.current!==r.course.id){
      this.current=r.course.id
      this.previous=''
      this.launch=0
      change(e.kind,typeName(r.course));change(e.name,r.course.name)
    }
    if(this.previous==='ready'&&r.phase!=='ready')this.launch=now+540
    this.previous=r.phase
    const count=r.phase==='ready'?Math.max(0,Math.ceil(r.countdown)):0
    hidden(this.counter,r.phase!=='ready'&&now>=this.launch)
    if(!this.counter.hidden){
      change(this.counter,count?String(count):'出发')
      this.counter.classList.toggle('started',!count)
    }
    change(e.clock,time(r.elapsed))
    change(e.stage,stage(r))
    change(e.target,r.target.label)
    change(e.hint,r.hint)
    change(e.distance,distance(r.distance))
    change(e.index,progress(r))
    const bay=r.bay
    hidden(e.parking,!bay)
    if(bay){
      // The diagram faces along the target arrow. Near the bay, both axes
      // share the same scale. Farther away, pin the car to the chart edge.
      const x=53-Math.max(-5.2,Math.min(5.2,bay.side))*7.3
      const y=44-Math.max(-3.88,Math.min(3.88,bay.forward))*7.3
      const a=(bay.turn*180/Math.PI).toFixed(1)
      const transform='translate('+x.toFixed(1)+' '+y.toFixed(1)+') rotate('+a+')'
      if(e.car.getAttribute('transform')!==transform)e.car.setAttribute('transform',transform)
      e.parking.classList.toggle('lined',bay.aligned)
      change(e.bay,bay.aligned?'车身已对齐':'车位俯视')
      change(e.offset,Math.abs(bay.side)<.08?'横向居中':'车位在'+(bay.side>0?'右':'左')+' '+Math.abs(bay.side).toFixed(1)+' 米')
      change(e.length,Math.abs(bay.forward)<.08?'纵向居中':(bay.forward>0?'后方':'前方')+' '+Math.abs(bay.forward).toFixed(1)+' 米')
    }
    const meter=r.meter
    hidden(e.meter,!meter)
    if(meter){
      e.meter.classList.toggle('warning',!!meter.warning)
      change(e.load,meter.label)
      change(e.readout,meter.detail)
      const t='scaleX('+meter.fraction.toFixed(3)+')'
      if(this.gauge!==t)e.gauge.style.transform=this.gauge=t
    }
    hidden(e.split,r.best==null)
    if(!e.split.hidden){
      change(e.record,'个人最佳　'+score(r.best!,courseUnit(r.course)))
      const delta=r.delta
      change(e.gap,delta==null?'':Math.abs(delta)<.005?'分段持平':(delta<0?'快 ':'慢 ')+Math.abs(delta).toFixed(2)+' 秒')
      const behind=delta!=null&&delta>0
      if(this.behind!==behind){this.behind=behind;e.gap.style.color=behind?'#b54b25':'#00776b'}
    }
    const fraction=Math.max(0,Math.min(1,r.index/Math.max(1,r.course.points.length)))
    const fill='scaleX('+fraction+')'
    if(this.fill!==fill)e.fill.style.transform=this.fill=fill
  }
}
