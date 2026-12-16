import './local-play.css'
import type {Input} from './inputs'
import type {GameCue} from './contracts'
import type {LocalGame} from './challenges'
import type {JobDirector} from './job-director'
import type {ActionKey,ActivityHost,MiniRound,MiniPose} from './activity-spec'
import {activitySpan,type Kisaki} from './kisaki'
import {northRound} from './activity-north'
import {southRound} from './activity-south'
import {zones} from './space'

const commands:[ActionKey,string,string][]=[
  ['left','KeyA','ArrowLeft'],['up','KeyW','ArrowUp'],['down','KeyS','ArrowDown'],
  ['right','KeyD','ArrowRight'],['ok','Space','Enter']
]
const signs={left:'←',right:'→',up:'↑',down:'↓',ok:'空格'}
const write=(el:HTMLElement,v:string)=>{if(el.textContent!==v)el.textContent=v}
export class LocalPlay {
  site:LocalGame|null=null
  round?:MiniRound
  private panel=document.createElement('section')
  private stage:HTMLElement
  private now=0
  private age=0
  private pose:MiniPose=''
  private started=0
  private finished=false
  private endTime=0
  private held=new Set<ActionKey>()
  private el(s:string){return this.panel.querySelector<HTMLElement>('.lg-'+s)!}
  constructor(private actor:Kisaki,private input:Input,private jobs:JobDirector,private cue:GameCue){
    const box=this.panel
    box.className='lg-round'
    box.hidden=true
    box.setAttribute('aria-label','地点小游戏')
    box.innerHTML='<header><span class="lg-number"></span><div><small class="lg-place"></small><strong class="lg-name"></strong></div><div class="lg-counter"><b class="lg-pts"></b> 分<small class="lg-step"></small></div></header>'+
      '<div class="lg-track"><i class="lg-bar"></i></div><div class="lg-board"><div class="lg-stage"></div><div class="lg-result" hidden><b class="lg-star"></b><strong class="lg-grade"></strong><small class="lg-best"></small></div></div>'+
      '<p class="lg-say" aria-live="polite"></p><div class="lg-controls"><span class="lg-keys"></span><span class="lg-hint"></span></div>'+
      '<footer><span class="lg-wasd"></span><span><kbd class="lg-back"></kbd> 离开</span></footer>'
    document.body.append(box)
    this.stage=this.el('stage')
    this.resize()
    window.addEventListener('resize',this.resize)
  }
  private resize=()=>{
    this.panel.style.setProperty('--lg-s',String(Math.min(1.22,(innerWidth-22)/398,(innerHeight-24)/461,Math.max(.79,innerWidth/1480))))
  }
  private animate=(name:MiniPose)=>{
    // Short cues initiate full motions. A new cue may interrupt a motion,
    // but releasing a UI key should not teleport a cup out of her hands.
    if(!name&&this.pose!=='stretch')return
    if(this.pose===name&&name!=='stretch'&&this.now-this.started<.33)return
    this.pose=name;this.started=this.now
  }
  private result=(score:number,stars:number,summary:string)=>{
    if(this.finished||!this.site)return
    this.finished=true
    this.endTime=this.age
    const value=Math.round(score)
    const pb=this.jobs.record(this.site.id,value,stars,'score')
    const record=this.jobs.records[this.site.id]
    this.el('result').hidden=false
    write(this.el('pts'),String(value))
    write(this.el('star'),'★'.repeat(stars)+'☆'.repeat(3-stars))
    write(this.el('grade'),stars?value+' 分':'再接再厉')
    write(this.el('best'),pb?'刷新个人最佳':record?'本地最佳　'+record.value+' 分':'再试一次')
    write(this.el('say'),summary)
    this.el('say').dataset.tone=stars?'ok':'neutral'
    this.hint(['ok'],'再玩一次')
    this.animate('')
  }
  private hint=(keys:ActionKey[],text:string)=>{
    const layout=keys.map(k=>k==='ok'?this.input.label('Space'):signs[k]).join(' ')
    const line=this.el('keys')
    if(line.dataset.layout!==layout){
      line.dataset.layout=layout
      line.replaceChildren(...layout.split(' ').map(k=>{const el=document.createElement('kbd');el.textContent=k;return el}))
    }
    write(this.el('hint'),text)
  }
  begin(site:LocalGame,t:number){
    this.site=site;this.now=t;this.age=0;this.held.clear();this.finished=false
    this.pose='';this.actor.activity=''
    this.el('result').hidden=true
    this.panel.hidden=false
    write(this.el('number'),String(site.zone).padStart(2,'0'))
    write(this.el('place'),zones[site.zone-1].label)
    write(this.el('name'),site.title)
    write(this.el('back'),this.input.label('KeyE'))
    write(this.el('wasd'),['KeyW','KeyA','KeyS','KeyD'].map(k=>this.input.label(k)).join(' ')+' 或方向键')
    const h:ActivityHost={
      stage:this.stage,time:()=>this.now,pose:this.animate,cue:tone=>this.cue('play:'+tone),
      score:(points,step,total)=>{
        write(this.el('pts'),String(Math.round(points)))
        write(this.el('step'),Math.min(step,total)+' / '+total)
        this.el('bar').style.width=100*Math.min(1,step/Math.max(total,1))+'%'
      },
      hint:this.hint,done:this.result,
      say:(message,mode='neutral')=>{
        const line=this.el('say')
        write(line,message)
        if(line.dataset.tone!==mode)line.dataset.tone=mode
      }
    }
    h.score(0,0,1);h.say(site.description);h.hint(['ok'],'确认')
    this.round=site.zone<5?northRound(site.zone,h):southRound(site.zone,h)
    this.cue('play:flip')
  }
  step(dt:number,t:number){
    const {round,input:h,site}=this
    this.now=t
    if(!site||!round)return
    if(h.tap('KeyE')){this.stop();h.clear();return}
    this.age+=dt
    if(this.finished){
      if((h.tap('Space')||h.tap('Enter'))&&this.age>this.endTime+.28)this.begin(site,t)
    }else{
      for(const [key,a,b] of commands){
        const down=h.down(a)||h.down(b)
        if(h.tap(a)||h.tap(b)){
          round.press(key)
          this.held.add(key)
        }
        if(!down&&this.held.delete(key))round.release?.(key)
      }
      round.update(dt,this.age)
    }
    if(this.pose&&this.pose!=='stretch'&&t-this.started>=activitySpan[this.pose])this.pose=''
    this.actor.activity=this.pose
    this.actor.activityTime=this.pose==='stretch'?t:t-this.started
  }
  show(show:boolean){
    this.panel.hidden=!show||!this.site
    document.body.classList.toggle('playing-local',!!this.site&&show)
  }
  stop(){
    this.site=null;this.round=undefined;this.pose=''
    this.actor.activity='';this.actor.activityTime=0
    this.show(false);this.held.clear()
  }
}
