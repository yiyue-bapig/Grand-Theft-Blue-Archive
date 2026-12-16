import type {HeatState} from './live-pursuit'
import {clamp} from './math'
import {chaseTime,fiveClocks} from './adrenaline-ui'
import './adrenaline-ui.css'

export type ScoreView={
  score:number;count:number;multiplier:number;action:string
  added:number;seconds:number;window:number;display:number;record:boolean;assisted:boolean
}
const make=(name:string)=>{
  const el=document.createElement('div')
  el.className=name;el.hidden=true
  return el
}
const show=(el:HTMLElement,on:boolean)=>{if(el.hidden===on)el.hidden=!on}
const text=(el:Element,s:string)=>{if(el.textContent!==s)el.textContent=s}
const alerts=['','日常巡查','区域追捕','紧急戒严','全面追捕','全城戒严']

// Shared with the ordinary HUD. Hiding the UI or entering photo mode hides
// everything together without replacing the selected target of a mission.
export class ActionOverlay{
  private box=make('ax-stack')
  private chain=make('ax-combo')
  private heat=make('ax-heat')
  private banner=make('ax-banner')
  private points:Element
  private factor:Element
  private name:Element
  private tag:Element
  private line:HTMLElement
  private sub:Element
  private timer:Element
  private survival:HTMLElement
  private elapsed:Element
  private personal:Element
  private bar:HTMLElement
  private stars=document.getElementById('stars')
  private progress=-2
  private duration=0
  private start=-1
  private at=-1
  private id=''
  constructor(){
    this.heat.innerHTML='<b></b><time></time><span><i></i></span><small hidden><strong></strong><em></em></small>'
    this.chain.innerHTML='<small></small><div><strong></strong><em></em></div><b></b><span><i></i></span>'
    this.banner.innerHTML='<b></b><span></span>'
    this.points=this.chain.querySelector('strong')!
    this.factor=this.chain.querySelector('em')!
    this.name=this.chain.querySelector('b')!
    this.tag=this.chain.querySelector('small')!
    this.line=this.chain.querySelector('i')!
    this.sub=this.heat.querySelector('b')!
    this.timer=this.heat.querySelector('time')!
    this.survival=this.heat.querySelector('small')!
    this.elapsed=this.survival.children[0]
    this.personal=this.survival.children[1]
    this.bar=this.heat.querySelector('i')!
    this.box.append(this.heat,this.chain)
    document.querySelector('#roam')?.append(this.box,this.banner)
  }
  inform(t:number,title:string,detail='',seconds=2.18){
    if(!title)return false
    const escaped=title==='追逐结束'
    this.banner.classList.toggle('ax-escape',escaped)
    const same=this.id===title&&t-this.start<.65
    this.id=title;this.duration=escaped?1.77:clamp(seconds,.8,6)
    if(!same)this.start=t
    text(this.banner.children[0],escaped?'摆脱追逐':title)
    text(this.banner.children[1],detail)
    return true
  }
  clear(title?:string){
    if(title&&this.id!==title)return
    this.duration=0;this.id=''
    show(this.banner,false)
  }
  frame(t:number,s:ScoreView,heat:HeatState|undefined,requested:boolean,enabled:boolean){
    const banner=requested&&this.duration>0&&t>=this.start&&t-this.start<this.duration
    show(this.banner,banner)
    if(banner){
      const age=t-this.start
      const f=clamp(Math.min(age/.13,(this.duration-age)/.27),0,1)
      this.banner.style.opacity=String(f)
      this.banner.style.transform='translate(-50%,'+Math.round((f-1)*13)+'px)'
    }
    const wanted=!!heat?.level,combo=!!(enabled&&s.score>0&&(s.display>0||s.seconds>0))
    show(this.box,requested&&(wanted||combo))
    if(!requested)return
    show(this.chain,combo);show(this.heat,wanted)
    if(wanted&&heat){
      const phase=heat.stage==='closing'?'close':heat.stage==='search'?'search':heat.stage==='dispatch'?'dispatch':'live'
      const searching=phase==='search',closing=phase==='close'
      if(this.heat.dataset.phase!==phase){
        this.heat.dataset.phase=phase
        if(this.stars)this.stars.dataset.phase=phase
      }
      const ratio=closing?heat.arrest:searching&&!heat.locked?heat.escape:-1
      const percent=ratio<0?-1:Math.floor(clamp(ratio,0,1)*100)
      const label=closing?'正在围堵':searching?heat.locked?'任务追逐':'搜索中':
        phase==='dispatch'?'巡查出动':heat.lit?'空中巡查':heat.boat?'水上巡查':heat.control?'道路管制':alerts[heat.level]
      text(this.sub,label)
      const clock=heat.level===5?fiveClocks.get(heat):undefined
      const total=Math.floor(heat.seconds+1e-7)
      text(this.timer,percent<0?chaseTime(total):percent+'%')
      show(this.survival,!!clock)
      if(clock){
        const elapsed=Math.floor(clock.seconds+1e-7)
        const ahead=clock.best>0&&elapsed>clock.best
        const same=percent<0&&elapsed===total
        text(this.elapsed,same?clock.wanted?'挑战最佳':'五星最佳':'五星 '+chaseTime(elapsed))
        text(this.personal,ahead?'新纪录':clock.best?(same?'':'最佳 ')+chaseTime(clock.best):
          clock.wanted?(elapsed<20?'目标 0:20':'可收分'):'首次计时')
        this.survival.classList.toggle('ax-best',ahead)
      }
      if(this.progress!==percent){
        if(this.progress<0||percent<0)show(this.bar.parentElement!,percent>=0)
        this.progress=percent
        this.bar.style.transform='scaleX('+Math.max(0,percent)/100+')'
      }
    }
    if(combo){
      const live=s.seconds>0
      text(this.tag,(s.assisted?'实验室 · ':'')+(live?s.count+' 连招':s.record?'刷新纪录':'连招结算'))
      text(this.points,String(s.score))
      text(this.factor,'×'+s.multiplier.toFixed(1))
      text(this.name,live?s.action+'  +'+s.added:s.count+' 连招　'+s.action)
      this.line.style.transform='scaleX('+(live?s.seconds/s.window:1).toFixed(3)+')'
      if(this.at!==s.count||!live){
        this.chain.classList.toggle('ax-earned',!live)
        this.at=live?s.count:-1
      }
    }
  }
}
