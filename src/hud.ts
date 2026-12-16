import './hud.css'
import './game-input.css'
import {Input,bindings,type Choice} from './inputs'
import {sceneDetail} from './build-mode'
import {store,worldModes,type Options,type WorldMode} from './options'
import {resolutions,sceneSize} from './display'
import {icon,lotus} from './sandbox-art'
import {gearColors,gearIcon,gearNames} from './gear-symbols'
import {gearCapacity} from './gear-profile'
import {fireDuration} from './vehicle-wear'
import {
  button,cars,choices,clockTime,escapeText,grades,group,hudSwitch,kbd,modes,mood,
  rangeText,sandboxPanel,saveButtons,saves,skies,slider,toggleRow,vehicles,weatherIcon
} from './sandbox-panel'
import type {DriverView} from './contracts'
import {clamp} from './math'
import {bytes} from './resources'
import {JobPanel,jobBoard,type JobSection} from './job-ui'
import {adjustPalette,clickPalette,paletteKey,palettePanel,paletteBar} from './palette-ui'
import type {Bulletin,RunView,Finish} from './challenges'
export {lotus,clockTime}

type Callback=(code:string,arg?:string)=>void
export type ActionHud={
  aircraft?:boolean;car:boolean;nitro:number;boost:number;cooldown:number
  integrity?:number;fireLeft?:number
  transition:string;phase:number
  combat:boolean;hp:number;target:number;combo:number;guard:boolean;hit:number;hurt:number;status:string
}
const tabs:Record<Choice,[string,string]>={
  home:['漫游','home'],
  sandbox:['沙盒','sandbox'],
  jobs:['任务','flag'],
  garage:['载具','sedan'],
  tuning:['设置','tune'],
  keys:['操作','keys']
}
const find=<E extends HTMLElement=HTMLElement>(q:string)=>document.querySelector<E>(q)!
const hide=(el:HTMLElement,hidden:boolean)=>{if(el.hidden!==hidden)el.hidden=hidden}
const write=(el:HTMLElement,s:string)=>{if(el.textContent!==s)el.textContent=s}
const dial=(el:HTMLElement,level:number,key='--fill')=>{
  const v=String(Math.round(clamp(level,0,1)*1000)*.001)
  if(el.style.getPropertyValue(key)!==v)el.style.setProperty(key,v)
}
const track='<i class="action-track"><i></i></i>'

// Keep these nodes outside the speed text and contextual prompt, which are
// replaced each time their labels change. All inherit the roam layer visibility.
class ActionPanel {
  nitro=find('#nitro')
  charge=find('#charge-state')
  condition=find('#car-condition')
  integrityValue=find('#integrity-value')
  fire=find('#fire-alert')
  fireTime=find('#fire-countdown')
  action=find('#board-progress')
  boardLabel=find('#board-label')
  fight=find('#melee')
  player=find('#hp-player')
  target=find('#hp-target')
  health=find('#hp-value')
  chain=find('#combo')
  combo=find('#combo-value')
  status=find('#fight-state')
  guard=find('#guard-state')
  mark=find('#hit-mark')
  hurt=find('#hurt-shade')
  equipment=find('#equipment')
  equipCount=find('#equipment-ammo')
  equipMax=find('#equipment-capacity')
  equipName=find('#equipment-name')
  equipMode=find('#equipment-mode')
  equipIcon=find('#equipment-icon')
  private style=0
  private ammo=-1
  private focused=false
  private reload=0
  private mode:'idle'|'car'|'transfer'|'fight'='idle'
  private aircraft=false
  private integrity?:number
  private fireLeft?:number
  private fuel=NaN
  private boost=NaN
  private cooldown=NaN
  constructor(private roam:HTMLElement){}
  equip(style:number,ammo:number,focus:number,reload:number){
    const capacity=gearCapacity[style]
    if(!capacity)style=0
    const focused=focus>.1
    if(this.style===style&&(!style||this.ammo===ammo&&this.focused===focused&&this.reload===reload))return
    this.ammo=ammo;this.focused=focused;this.reload=reload
    if(this.style!==style){
      this.style=style
      hide(this.equipment,style===0)
      this.equipment.dataset.style=String(style)
      if(style){
        write(this.equipName,gearNames[style])
        write(this.equipMax,String(capacity))
        this.equipIcon.innerHTML=gearIcon(style)
        this.equipment.style.setProperty('--gear-tint',gearColors[style])
        this.equipment.style.setProperty('--unit',(100/capacity).toFixed(5)+'%')
      }
    }
    if(!style)return
    const left=clamp(Math.floor(ammo),0,capacity),loading=reload>0
    write(this.equipCount,String(left))
    write(this.equipMode,loading?'换弹 '+Math.floor(clamp(reload,0,1)*100)+'%':focused?'聚焦':'')
    this.equipment.classList.toggle('focused',focused)
    this.equipment.classList.toggle('reloading',loading)
    this.equipment.classList.toggle('low',!loading&&left<=capacity*.2)
    dial(this.equipment,loading?reload:left/capacity)
  }
  private carStatus(d:ActionHud){
    const health=d.integrity??NaN,seconds=d.fireLeft??0
    hide(this.condition,!Number.isFinite(health))
    if(!this.condition.hidden){
      const fraction=clamp(health,0,1)
      // A positive sliver of durability must not read as a wreck.
      const percent=fraction===0?0:Math.max(1,Math.round(fraction*100))
      write(this.integrityValue,percent+'%')
      dial(this.condition,fraction)
      this.condition.classList.toggle('worn',fraction<=.5)
      this.condition.classList.toggle('critical',fraction<=.25||seconds>0)
    }
    hide(this.fire,!Number.isFinite(seconds)||seconds<=0)
    if(!this.fire.hidden){
      const time=Math.min(fireDuration,seconds)
      // Count simulation time, including slow motion and pauses, never wall time.
      const tenths=Math.max(1,Math.ceil(time*10-1e-8))
      write(this.fireTime,(tenths/10).toFixed(1)+' s')
      this.fire.classList.toggle('imminent',time<=2)
      dial(this.fire,time/fireDuration)
    }
  }
  update(d:ActionHud){
    const mode=d.transition?'transfer':d.car?'car':d.combat?'fight':'idle'
    const changed=this.mode!==mode
    if(changed){
      this.mode=mode
      this.roam.classList.toggle('changing',mode==='transfer')
      this.roam.classList.toggle('fighting',mode==='fight')
      hide(this.action,mode!=='transfer')
      hide(this.fight,mode!=='fight')
      if(mode!=='fight'){hide(this.mark,true);hide(this.hurt,true)}
      if(mode!=='car'){hide(this.condition,true);hide(this.fire,true);hide(this.nitro,true)}
    }
    if(mode==='idle')return
    if(mode==='transfer'){
      write(this.boardLabel,d.transition)
      dial(this.action,d.phase)
      return
    }
    if(mode==='car'){
      // Health and boost have separate clocks. Only the values actually
      // displayed in the boost row are cached while a warning replaces it.
      if(changed||d.integrity!==this.integrity||d.fireLeft!==this.fireLeft||this.aircraft!==!!d.aircraft){
        this.aircraft=!!d.aircraft
        this.condition.firstChild!.textContent=this.aircraft?'机体耐久 ':'车况 '
        write(this.fire.querySelector('b')!,this.aircraft?'直升机起火':'车辆起火')
        this.integrity=d.integrity;this.fireLeft=d.fireLeft
        this.carStatus(d)
        hide(this.nitro,this.aircraft||!this.fire.hidden||(d.integrity??1)<=0)
      }
      if(this.nitro.hidden||!changed&&d.nitro===this.fuel&&d.boost===this.boost&&d.cooldown===this.cooldown)return
      this.fuel=d.nitro;this.boost=d.boost;this.cooldown=d.cooldown
      const active=d.boost>.05,cooling=!active&&d.cooldown>0
      this.nitro.classList.toggle('active',active)
      this.nitro.classList.toggle('cooling',cooling)
      write(this.charge,active?'喷射中':cooling?'冷却 '+(Math.ceil(d.cooldown*10)/10).toFixed(1)+'s':d.nitro<.995?'回充中':'就绪')
      dial(this.nitro,d.nitro)
      dial(this.nitro,d.boost,'--thrust')
      return
    }
    hide(this.mark,d.hit<=0)
    hide(this.hurt,d.hurt<=0)
    if(!this.mark.hidden)dial(this.mark,d.hit)
    if(!this.hurt.hidden)dial(this.hurt,d.hurt)
    const hp=clamp(Math.ceil(d.hp),0,100)
    write(this.health,String(hp))
    dial(this.player,d.hp/100)
    this.player.classList.toggle('low',hp<=25)
    hide(this.target,d.target<0)
    if(!this.target.hidden)dial(this.target,d.target/100)
    hide(this.guard,!d.guard)
    hide(this.chain,d.combo<2)
    if(!this.chain.hidden)write(this.combo,String(d.combo))
    write(this.status,d.status||(d.guard?'防御中':'徒手格斗'))
  }
}

export class Hud {
  root=find('#overlay')
  private loc:HTMLElement
  private time:HTMLElement
  private tips:HTMLElement
  private speed:HTMLElement
  private vehicleName:HTMLElement
  private reverse:HTMLElement
  private speedValue:HTMLElement
  private film:HTMLElement
  private focusSlider:HTMLInputElement
  private focusRead:HTMLElement
  private lastFocus=NaN
  private key:HTMLElement
  private toast:HTMLElement
  private menu:HTMLElement
  private content:HTMLElement
  private help:HTMLElement
  private perf:HTMLElement
  private stars:HTMLElement
  private photo:HTMLElement
  private awaitingBind:HTMLButtonElement|null=null
  private prevMinute=-1
  private prevWeather=-1
  private prevAuto=false
  private panelWeather=-1
  private prevTip=''
  private prevTipKey=''
  private bindingStamp=''
  private prevArea=''
  private toastExpire=0
  private hintsEnd=performance.now()+18500
  private prevStar=0
  private prevSpeed=-1
  private prevKind=''
  private reversing=false
  private riding=false
  private wheeling=false
  private tab:Choice='home'
  private hour=14.6
  actualWeather=-1
  private get activeWeather(){return this.actualWeather<0?this.opt.weather:this.actualWeather}
  private diag=''
  private wanted=0
  private hidden=false
  private readonly actions:ActionPanel
  private readonly jobPanel:JobPanel
  private jobSection:JobSection='courses'
  jobs:()=>Bulletin=()=>({courses:[],games:[],records:{},run:null})
  booked:()=>string=()=>''
  readonly glass={distance:4,automatic:true,aperture:0,exposure:0}
  constructor(public input:Input,public opt:Options,public action:Callback){
    this.root.innerHTML=`
      <div id="roam">
        <div class="locator"><div class="seal">${lotus}
          <svg class="school-spark" aria-hidden="true" viewBox="0 0 24 24">
            <path d="M12 1Q13 10 23 12Q13 13 12 23Q10 13 1 12Q10 10 12 1Z"
              fill="var(--campus-sun)" stroke="white" stroke-width="1.6" stroke-linejoin="round"/>
            <circle cx="20" cy="4" r="2.25" fill="white"/>
          </svg>
        </div>
          <div><div id="loc"></div><div id="skytime"></div></div>
        </div>
        <div id="roam-tools">
          <div id="keybar"></div>
          <div id="equipment" role="group" aria-label="当前装备" hidden>
            <span id="equipment-icon"></span>
            <div class="equipment-details">
              <div class="equipment-line"><b id="equipment-name"></b></div>
              <div class="equipment-count">
                <strong id="equipment-level"><b id="equipment-ammo"></b><small> / <span id="equipment-capacity"></span></small></strong>
                <span id="equipment-mode"></span>
              </div>
              ${track}
            </div>
          </div>
        </div>
        <div id="drive-info">
          <div id="speed" hidden><span id="vehicle-name"></span><b><small id="reverse"></small><output id="speed-value"></output></b><em>km/h</em></div>
          <div id="car-condition" hidden>车况 ${track}<b id="integrity-value"></b></div>
          <div id="fire-alert" hidden>
            <svg class="ui-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 2 20h20Z M12 9v5m0 3v.2"/></svg>
            <div role="alert"><b>车辆起火</b><small>爆炸倒计时</small></div>
            <strong id="fire-countdown" role="timer"></strong>
          </div>
          <div id="nitro" hidden>
            <div><kbd id="nitro-key">Shift</kbd>${icon('surge')}氮气<span id="charge-state"></span></div>
            ${track}
          </div>
        </div>
        <div id="board-progress" hidden><b id="board-label"></b>${track}</div>
        <div id="hurt-shade" hidden></div>
        <div id="hit-mark" hidden>${icon('connect')}</div>
        <div id="melee" hidden>
          <div class="action-top">
            <span id="guard-state" hidden>${icon('guard')}</span><strong id="fight-state"></strong>
            <span id="combo" hidden><b id="combo-value"></b> 连击</span>
          </div>
          <div id="hp-player">妃咲 ${track}<b id="hp-value"></b></div>
          <div id="hp-target" hidden>对手 ${track}</div>
        </div>
        <div id="stars" role="img" hidden><b>玄龙门</b>${icon('star').repeat(5)}</div>
        <div id="tip" hidden></div>
      </div>
      <div id="notice" role="status" hidden></div><div id="perf" hidden></div>
      <div id="sheet" hidden>
        <div id="paper" role="dialog" aria-modal="true" aria-labelledby="paper-title">
          <div class="paper-head">
            <h2 id="paper-title">GTA：山海经</h2>
            <button class="ui-close" data-action="resume" aria-label="返回游戏">${icon('close')}</button>
          </div>
          <nav aria-label="漫游菜单">${Object.entries(tabs).map(([k,[label,glyph]])=>
            '<button data-tab="'+k+'" aria-controls="menu-content">'+icon(glyph)+label+'</button>').join('')}</nav>
          <div id="menu-content"></div>
          <div class="paper-bottom two">
            <button data-full class="menu-link">${icon('keys')}<span>全屏游玩</span></button>
            <button data-action="resume" class="go">${kbd('Esc')} 返回游戏 ${icon('arrow')}</button>
          </div>
          ${paletteBar}
        </div>
      </div>
      <div id="cameraUI" hidden>
        <div class="photo-title">${icon('photo')} 自由摄影</div>
        <div class="crop c1"></div><div class="crop c2"></div><div class="crop c3"></div><div class="crop c4"></div>
        <div class="film-settings" id="film" hidden>
          <div class="film-title"><b>镜头</b><button data-action="resetFilm">重置参数</button></div>
          <label><span>曝光补偿</span><input type="range" data-film="exposure" min="-1" max="1" step=".05" value="0"><output>0 EV</output></label>
          <label><span>景深强度</span><input type="range" data-film="aperture" min="0" max="6.5" step=".1" value="0"><output>关</output></label>
          <label><span>焦点距离</span><input type="range" data-film="distance" min="-0.8" max="5" step=".01" value="1.39"><output id="focusRead">4.0 m</output></label>
          <button id="refocus" data-action="autoFocus" aria-pressed="true">跟随妃咲对焦</button>
        </div>
        <div class="photo-tools">
          <div class="photo-hints" id="photo-hints"></div>
          <div class="photo-controls">
            <button data-action="time" title="切换时段"><span id="pTime"></span></button>
            <button id="pWeather" data-weather="cycle" title="切换天气">晴朗</button>
            <button data-action="film" aria-expanded="false">镜头参数</button>
            <button data-action="rollL" aria-label="向左倾斜"> ↶ </button><button data-action="roll0">回正</button><button data-action="rollR" aria-label="向右倾斜"> ↷ </button>
            <button id="photo-hide" data-action="hidePhoto">隐藏 V</button>
            <button data-action="shutter" class="take">${icon('camera')} 保存照片</button>
            <button id="photo-quit" data-action="resume">退出 P</button>
          </div>
        </div>
      </div>`
    this.loc=find('#loc');this.time=find('#skytime');this.tips=find('#tip')
    this.speed=find('#speed');this.key=find('#keybar');this.menu=find('#sheet')
    this.toast=find('#notice');this.content=find('#menu-content')
    this.perf=find('#perf');this.stars=find('#stars');this.photo=find('#cameraUI')
    this.help=find('#roam')
    this.vehicleName=find('#vehicle-name');this.reverse=find('#reverse');this.speedValue=find('#speed-value')
    this.film=find('#film');this.focusSlider=find<HTMLInputElement>('[data-film=distance]');this.focusRead=find('#focusRead')
    this.actions=new ActionPanel(this.help)
    this.jobPanel=new JobPanel(this.help)
    this.input.onInputNotice=message=>this.notify(message,4200)
    const full=find<HTMLButtonElement>('.paper-bottom [data-full]')
    full.disabled=!document.fullscreenEnabled
    full.title=full.disabled?'浏览器未开放全屏':'全屏游玩可申请键盘锁定，减少快捷键冲突'
    document.addEventListener('fullscreenchange',()=>{
      write(full.querySelector('span')!,document.fullscreenElement?'退出全屏':'全屏游玩')
    })
    this.menu.addEventListener('keydown',paletteKey)
    this.root.addEventListener('click',e=>{
      const target=e.target as HTMLElement
      if(target.id==='sheet'){this.action('resume');return}
      const btn=target.closest<HTMLButtonElement>('button')
      if(!btn||btn.disabled)return
      const d=btn.dataset
      if(this.awaitingBind){
        this.input.listen('')
        this.awaitingBind.textContent=this.input.label(this.awaitingBind.dataset.bind!)
        this.awaitingBind.classList.remove('recording')
        this.awaitingBind=null
      }
      if(d.full!==undefined){
        btn.blur()
        const resume=!document.fullscreenElement&&this.input.panel==='menu'
        this.input.toggleFullscreen()
        if(resume)this.action('resume')
        return
      }
      if(btn.closest('#art-panel,#art-peekbar')){
        if(clickPalette(btn,this.opt))this.change()
        return
      }
      if(d.jobs==='courses'||d.jobs==='games'){
        if(this.jobSection!==d.jobs){
          this.jobSection=d.jobs
          this.renderTab();this.content.scrollTop=0
          this.content.querySelector<HTMLButtonElement>('[data-jobs="'+d.jobs+'"]')?.focus({preventScroll:true})
        }
        return
      }
      if(d.action?.startsWith('job')){
        if(this.tab!=='jobs'||this.input.panel!=='menu'||this.menu.hidden)return
        const active=!!this.jobs().run
        if((d.action==='jobRetry'||d.action==='jobCancel')!==active)return
        this.action(d.action,d.arg)
        if(this.tab==='jobs'&&!this.menu.hidden&&this.input.panel==='menu')this.renderTab()
        return
      }
      if(d.action==='film'){
        this.film.hidden=!this.film.hidden
        this.lastFocus=NaN
        btn.setAttribute('aria-expanded',String(!this.film.hidden));return
      }
      if(d.action==='autoFocus'){
        this.glass.automatic=!this.glass.automatic
        btn.setAttribute('aria-pressed',String(this.glass.automatic));return
      }
      if(d.action==='resetFilm'){
        Object.assign(this.glass,{distance:4,automatic:true,exposure:0,aperture:0})
        find('#refocus').setAttribute('aria-pressed','true')
        for(const s of this.photo.querySelectorAll<HTMLInputElement>('[data-film]')){
          if(s.dataset.film==='distance')continue
          s.value='0';s.nextElementSibling!.textContent=s.dataset.film==='aperture'?'关':'0 EV'
        }
        return
      }
      if(d.weather){
        this.opt.weather=d.weather==='cycle'?(this.activeWeather+1)%skies.length:+d.weather
        this.opt.autoWeather=false
        this.actualWeather=-1
        this.content.querySelector('[data-toggle="autoWeather"]')?.setAttribute('aria-pressed','false')
        this.change()
        this.markButtons('weather',this.opt.weather)
        this.photoWeather()
        return
      }
      if(d.worldMode&&worldModes.includes(d.worldMode as WorldMode)){
        this.opt.worldMode=d.worldMode as WorldMode
        this.markButtons('world-mode',d.worldMode)
        write(find('#mode-note'),modes[this.opt.worldMode].description)
        this.change()
        return
      }
      if(d.action==='preset'){
        this.setClock(Number(d.arg))
        return
      }
      if(d.action){
        this.action(d.action,d.arg)
        // Save in place. Neither the selected tab nor its scroll position changes.
        if(d.action==='save'&&!this.menu.hidden){
          const slot=find('#save-buttons')
          slot.innerHTML=saveButtons()
          slot.querySelector<HTMLButtonElement>('[data-action="save"]')?.focus({preventScroll:true})
        }
        return
      }
      if(d.tab||d.go){
        const tab=(d.tab||d.go) as Choice
        this.open(tab,this.hour,this.wanted)
        if(d.go)this.menu.querySelector<HTMLButtonElement>('[data-tab="'+tab+'"]')?.focus({preventScroll:true})
        return
      }
      if(d.bind){
        this.input.listen(d.bind)
        this.awaitingBind=btn
        btn.classList.add('recording')
        btn.textContent='请按键'
        return
      }
      if(d.toggle==='hud'){
        const hidden=this.toggle()
        if(!hidden)this.hint()
        btn.setAttribute('aria-pressed',String(!hidden))
        return
      }
      if(d.toggle){
        const k=d.toggle as keyof Options
        if(typeof this.opt[k]!=='boolean')return
        if(k==='autoWeather'&&this.opt.autoWeather){
          this.opt.weather=this.activeWeather
          this.actualWeather=-1
        }
        Object.assign(this.opt,{[k]:!this.opt[k]})
        btn.setAttribute('aria-pressed',String(this.opt[k]))
        if(k==='adaptive')this.updateRenderSize()
        this.change()
        return
      }
      if(d.quality!==undefined){
        this.opt.quality=+d.quality as Options['quality']
        this.markButtons('quality',d.quality)
        this.markButtons('aa',this.opt.aa[this.opt.quality])
        this.updateArtNotes()
        this.change()
        return
      }
      if(d.aa!==undefined){
        const mode=+d.aa
        if(mode===0||mode===1||mode===2){
          this.opt.aa[this.opt.quality]=mode
          this.markButtons('aa',mode)
          this.change()
        }
        return
      }
      if(d.resolution!==undefined){
        const value=resolutions[+d.resolution]
        if(value!==undefined&&value!==this.opt.resolution){
          this.opt.resolution=value
          this.markButtons('resolution',d.resolution)
          this.updateRenderSize()
          this.change()
        }
        return
      }
      if(d.grade!==undefined){
        this.opt.grade=+d.grade
        this.markButtons('grade',d.grade)
        this.change()
      }
    })
    this.root.addEventListener('input',e=>{
      const slider=e.target as HTMLInputElement,k=slider.dataset.opt
      if(slider.dataset.artTune!==undefined){
        if(adjustPalette(slider,this.opt))this.change()
        return
      }
      const lens=slider.dataset.film
      if(lens){
        const v=slider.valueAsNumber,out=slider.nextElementSibling!
        if(lens==='distance'){
          this.lastFocus=NaN
          this.glass.distance=Math.exp(v)
          this.glass.automatic=false
          find('#refocus').setAttribute('aria-pressed','false')
          out.textContent=this.glass.distance.toFixed(1)+' m'
        }else if(lens==='aperture'){
          this.glass.aperture=v
          out.textContent=v>0?Math.round(v*100/6.5)+'%':'关'
        }else{
          this.glass.exposure=v
          out.textContent=(v>0?'+':'')+v.toFixed(2)+' EV'
        }
        return
      }
      if(!k||!Number.isFinite(slider.valueAsNumber))return
      const v=slider.valueAsNumber
      if(k==='time'){
        this.setClock(v)
      }else if(typeof this.opt[k as keyof Options]==='number'){
        const text=rangeText(k,v)
        slider.nextElementSibling!.textContent=text
        slider.setAttribute('aria-valuetext',text)
        slider.style.setProperty('--progress',((v-Number(slider.min))/(Number(slider.max)-Number(slider.min))*100).toFixed(2)+'%')
        if(k==='renderScale'){
          this.updateRenderSize(v)
          return
        }
        Object.assign(this.opt,{[k]:k==='bloom'||k==='bloomLow'?2*v:v})
        this.change()
      }
    })
    // During a drag only update the preview. Reallocate GPU targets once
    // on release (or on a committed keyboard step).
    this.root.addEventListener('change',e=>{
      const range=e.target as HTMLInputElement
      if(range.dataset.opt!=='renderScale'||!Number.isFinite(range.valueAsNumber))return
      this.opt.renderScale=range.valueAsNumber
      this.updateRenderSize()
      this.change()
    })
    window.addEventListener('resize',()=>this.updateRenderSize())
    this.root.addEventListener('pointerup',e=>{
      if(e.target instanceof HTMLInputElement&&e.target.dataset.film)e.target.blur()
    })
    this.input.onBind=success=>{
      const code=this.awaitingBind?.dataset.bind
      this.awaitingBind=null
      if(success){this.opt.keys={...this.input.keys};this.change()}
      this.renderTab()
      if(code)this.content.querySelector<HTMLButtonElement>('[data-bind="'+code+'"]')?.focus({preventScroll:true})
    }
    this.updateKeys()
  }
  private updateRenderSize(scale=this.opt.renderScale){
    const label=this.content.querySelector<HTMLElement>('#scene-size')
    if(!label)return
    const {w,h}=sceneSize(this.opt.resolution,scale)
    label.textContent=(this.opt.adaptive?'最高 ':'')+w+' × '+h
  }
  private updateArtNotes(){
    const note=this.content.querySelector<HTMLElement>('#art-limit')
    if(note)note.hidden=this.opt.quality!==0
    const summary=this.content.querySelector<HTMLElement>('#quality-summary')
    if(summary)summary.textContent=this.qualitySummary()
    const bloom=this.content.querySelector<HTMLElement>('#bloom-control')
    if(bloom)bloom.innerHTML=this.bloomControl()
  }
  private qualitySummary(){
    if(sceneDetail!==this.opt.quality)return '重开游戏后更新模型、材质与植被'
    return ['降低绘制负担','日常漫游 · 默认','精细阴影 · 更远的场景细节'][this.opt.quality]
  }
  private bloomControl(){
    return slider(this.opt,'Bloom 泛光',this.opt.quality===0?'bloomLow':'bloom',0,1,.005)
  }
  private markButtons(key:string,selected:string|number){
    for(const b of this.content.querySelectorAll('button[data-'+key+']'))
      b.setAttribute('aria-pressed',String(b.getAttribute('data-'+key)===String(selected)))
  }
  private setClock(hour:number){
    const time=clockTime(hour),phase=mood(hour)
    this.hour=hour
    this.action('setTime',String(hour))
    write(find('#localTime'),time)
    const range=find<HTMLInputElement>('[data-opt="time"]')
    range.value=String(hour)
    range.setAttribute('aria-valuetext',time)
    if(this.menu.dataset.mood!==String(phase)){
      this.menu.dataset.mood=String(phase)
      this.content.querySelectorAll('[data-action="preset"]').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===phase)))
      find('[data-weather="0"]').innerHTML=weatherIcon(0,hour)+skies[0]
    }
  }
  private photoWeather(){
    this.panelWeather=this.activeWeather
    find('#pWeather').innerHTML=weatherIcon(this.activeWeather,this.hour)+skies[this.activeWeather]
  }
  change(){
    store('options',this.opt)
    this.action('options')
    this.updateKeys()
  }
  updateKeys(){
    const stamp=JSON.stringify(this.input.keys)
    if(this.bindingStamp===stamp)return
    this.bindingStamp=stamp
    this.prevTip=''
    const key=(s:string)=>kbd(this.input.label(s))
    const tag=(s:string,n:string)=>'<span>'+key(s)+n+'</span>'
    this.key.innerHTML=tag('KeyN','手机')+tag('KeyJ','活动')+tag('KeyM','地图')+tag('KeyG','载具')+tag('KeyB','视角')+
      '<span class="tab-help">'+kbd('Tab')+'短按提示 · 长按装备轮盘</span>'+tag('Escape','菜单')+
      '<span class="gear-hint">'+key('KeyR')+'换弹</span><span class="gear-hint tab-help">'+kbd('Tab')+'轮盘</span>'+
      (document.fullscreenEnabled?'<button data-full title="申请键盘锁定，减少快捷键冲突">'+icon('keys')+'全屏游玩</button>':'')
    write(find('#nitro-key'),this.input.label('ShiftLeft'))
    write(find('#photo-hide'),'隐藏 '+this.input.label('KeyV'))
    write(find('#photo-quit'),'退出 '+this.input.label('KeyP'))
    const move=['KeyW','KeyA','KeyS','KeyD'].map(k=>this.input.label(k)).join('')
    find('#photo-hints').innerHTML='<span>拖动旋转</span><span>'+kbd(move)+' 移动</span><span>'+
      key('KeyQ')+' 降 '+key('KeyE')+' 升</span><span>'+key('ShiftLeft')+' 加速</span><span>滚轮变焦</span>'
  }
  equipment(style:number,ammo:number,focus:number,reload=0){
    if(this.input.panel!=='play'||this.hidden)return
    this.actions.equip(style,ammo,focus,reload)
  }
  actionState(data:ActionHud){
    if(this.input.panel!=='play'||this.hidden)return
    this.actions.update(data)
  }
  jobState(run:RunView|null){
    this.jobPanel.update(run,this.input.panel==='play'&&!this.hidden)
  }
  finish(result:Finish){
    const {style,styles}=this.opt
    this.jobPanel.finish(result,this.jobs(),styles[style]?.strength>0?style:0)
  }
  notify(message:string,ms=2100){
    this.toast.textContent=message
    this.toast.hidden=false;this.toastExpire=performance.now()+ms
  }
  hint(){this.hintsEnd=performance.now()+14800}
  toggle(){this.hidden=!this.hidden;return this.hidden}
  get isHidden(){return this.hidden}
  open(tab:Choice,hour:number,wanted:number){
    this.hour=hour;this.wanted=wanted
    this.tab=tab;this.menu.hidden=false;this.photo.hidden=true;this.help.hidden=true
    this.menu.dataset.mood=String(mood(hour))
    if(tab==='jobs'&&this.jobs().run)this.jobSection='courses'
    this.renderTab()
    this.content.scrollTop=0
  }
  close(){
    this.awaitingBind=null
    find('#art-peekbar').hidden=true
    this.menu.hidden=true;this.photo.hidden=true;this.help.hidden=this.hidden
  }
  photography(hour:number){
    this.help.hidden=true;this.menu.hidden=true
    this.hour=hour;this.photo.hidden=false
    find('#pTime').textContent=clockTime(hour)
    this.photoWeather()
  }
  focus(metres:number){
    if(!this.glass.automatic)return
    this.glass.distance=clamp(metres,.45,148)
    if(this.photo.hidden||this.film.hidden||this.lastFocus===this.glass.distance)return
    this.lastFocus=this.glass.distance
    this.focusSlider.value=String(Math.log(this.glass.distance))
    write(this.focusRead,this.glass.distance.toFixed(1)+' m')
  }
  togglePhoto(){this.photo.hidden=!this.photo.hidden}
  private renderTab(){
    find('#art-peekbar').hidden=true
    this.menu.querySelectorAll<HTMLElement>('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===this.tab)))
    this.content.classList.toggle('job-open',this.tab==='jobs')
    const opt={...this.opt,weather:this.activeWeather},key=(c:string)=>kbd(this.input.label('Key'+c))
    const boost=kbd(this.input.label('ShiftLeft'))
    this.panelWeather=opt.weather
    let html=''
    if(this.tab==='jobs')html=jobBoard(this.jobs(),this.jobSection)
    if(this.tab==='sandbox')html=sandboxPanel(opt,this.hour,!this.hidden,this.wanted)
    if(this.tab==='home'){
      const board=this.jobs(),completed=board.courses.filter(c=>board.records[c.id]?.count>0).length
      const task=board.run?'进行中 · '+escapeText(board.run.course.name):'路线任务　'+completed+' / '+board.courses.length
      html='<div class="two home-places">'+button('phone','校园手机'+key('N'),'sandbox','main')+button('phone','活动与委托'+key('J'),'flag','jobs')+'</div>'+
        '<div class="two home-places">'+button('map','学院地图'+key('M'),'map')+button('photo','自由摄影'+key('P'),'photo')+'</div>'+
        '<button data-go="jobs" class="route-link">'+icon('flag')+'<span>'+task+'</span><b>查看任务</b>'+icon('arrow')+'</button>'+
        saves(opt)
    }
    if(this.tab==='garage'){
      html='<div class="two home-places">'+button('phone','车行与改装','sedan','workshop')+button('phone','轻骑与租船','map','bikes')+'</div>'+group('选择载具',vehicles(true)+
        '<p class="explain">默认就近换乘。附近没有合适位置时，水上载具会前往可用码头，自由漫游时直升机会优先使用附近的起降点。</p>'+
        '<p class="explain">汽车按一次 '+boost+' 强推，松键后仍会喷完。刹车可中断，回充至就绪后可再次点按。</p>'+
        '<p class="explain">车况显示在速度表下方。起火后会出现爆炸倒计时，请尽快下车。</p>')
    }
    if(this.tab==='tuning'){
      html=palettePanel(opt)+group('画面品质',choices(['轻量','均衡','精致'],opt.quality,'quality')+
          '<div class="art-reflection" role="group" aria-label="抗锯齿"><b>抗锯齿</b>'+choices(['关闭','FXAA','TAA'],opt.aa[opt.quality],'aa')+'</div>'+
          '<div id="bloom-control">'+this.bloomControl()+'</div>'+
          toggleRow(opt,'环境轮廓线','edge')+slider(opt,'运动模糊','motionBlur'),
          '<span class="set-context" id="quality-summary" aria-live="polite">'+this.qualitySummary()+'</span>')+
        group('场景分辨率',choices(resolutions.map(h=>h+'p'),resolutions.indexOf(opt.resolution),'resolution')+
          slider(opt,'渲染比例','renderScale',.5,1,.01)+toggleRow(opt,'自动调节分辨率','adaptive')+
          '<p class="explain">渲染比例只影响三维场景。开启自动调节后，帧率持续偏低时会降低比例，稳定后逐步恢复至所选值。</p>',
          '<span class="set-context" id="scene-size"></span>')+
        group('附加调色',choices(grades,opt.grade,'grade'),'<span class="set-context">全画风共用</span>')+
        group('镜头',slider(opt,'转向灵敏度','sensitivity',.18,2.5)+slider(opt,'步行动感','shake')+
          toggleRow(opt,'驾驶时自动回正','auto')+toggleRow(opt,'加速时拓宽视野','dynamic'))+
        group('声音',slider(opt,'总音量','volume')+slider(opt,'背景音乐','music'))+
        group('界面与竞速',hudSwitch(!this.hidden)+toggleRow(opt,'显示帧率','stats')+toggleRow(opt,'显示个人最佳影子车','ghost'))
    }
    if(this.tab==='keys'){
      html='<div class="key-quick">'+
        '<p><b>全屏</b><span>用「全屏游玩」并允许锁定键盘，可减少 Ctrl + W 等快捷键冲突。短按 Esc 打开菜单，长按退出全屏。若右键滑动仍触发 Edge 操作，可在浏览器设置中关闭「鼠标手势」。</span></p>'+
        '<p><b>轮盘</b><span>短按 '+kbd('Tab')+' 查看按键提示，长按打开轮盘，松开确认。</span></p>'+
        '<p><b>装备</b><span>右键聚焦。轻按 '+key('R')+' 换弹，空仓自动补充。长按 '+key('R')+' 脱困。</span></p>'+
        '<p><b>徒手</b><span>单击鼠标左键随机出招，按住右键或 '+key('I')+' 格挡，按 '+key('U')+' 闪避。</span></p>'+
        '<p><b>镜头</b><span>拖动鼠标或按方向键转动视角，滚轮缩放。</span></p>'+
        '<p><b>载具</b><span>靠近低速来车按 '+key('F')+' 抢车。汽车点按 '+boost+' 氮气强推，刹车中断。按 '+kbd(this.input.label('Digit3'))+' 高速跳车或原地倒地。</span></p></div>'+
        toggleRow(opt,'步行时按一次 '+escapeText(this.input.label('ShiftLeft'))+' 持续跑','toggleRun')+
        group('自定义按键','<p class="explain">点击键位后按下新键。若已有绑定，两个键位会自动交换。</p>'+
          '<div class="binds">'+Object.entries(bindings).map(([c,name])=>'<div class="pair"><span>'+escapeText(name)+'</span><button data-bind="'+c+'" aria-label="更改 '+escapeText(name)+' 的按键">'+escapeText(this.input.label(c))+'</button></div>').join('')+'</div>'+
          button('resetKeys','恢复默认按键','load'))
    }
    this.content.innerHTML=html
    if(this.tab==='sandbox'||this.tab==='jobs'){
      const nav=document.createElement('div')
      nav.className='two home-places'
      nav.innerHTML=button('phone','校园手机','sandbox','main')+(this.tab==='jobs'?button('phone','更多活动与委托','flag','jobs'):button('phone','自由建造与特技','flag','sandbox'))
      this.content.prepend(nav)
      if(this.tab==='jobs'&&this.booked()){
        const head=document.createElement('button')
        head.className='route-link'
        head.dataset.action='unbook'
        head.innerHTML=icon('flag')+'<span></span><b>取消接取</b>'
        head.querySelector('span')!.textContent='待到场 · '+this.booked()
        this.content.prepend(head)
        for(const b of this.content.querySelectorAll<HTMLButtonElement>('[data-action="jobStart"]'))b.disabled=true
      }
    }
    if(this.tab==='tuning')this.updateRenderSize()
    if(this.tab==='home'){
      const details=document.createElement('details'),title=document.createElement('summary')
      details.className='recording-credits'
      title.textContent='制作人员与第三方许可'
      details.append(title)
      details.ontoggle=async()=>{
        if(!details.open||details.querySelector('pre'))return
        const list=document.createElement('pre')
        details.append(list)
        list.tabIndex=0
        list.setAttribute('aria-label','项目与素材来源')
        const embedded=document.getElementById('campus-credits')?.textContent
        if(embedded){list.textContent=embedded.trim();return}
        try{
          const parts=await Promise.all(['local/credits.txt','sound/credits.txt'].map(async name=>
            new TextDecoder().decode(await bytes(name))))
          list.textContent=parts.join('\n\n')
        }catch{list.textContent='暂时无法读取制作说明。'}
      }
      this.content.append(details)
    }
  }
  update(area:string,hour:number,stars:number,car:DriverView|null,prompt:string,promptKey:string,perf:string){
    const now=performance.now()
    if(!this.toast.hidden&&(now>this.toastExpire||this.hidden&&this.input.panel==='play'))this.toast.hidden=true
    const shown=this.input.panel==='play'&&!this.hidden
    hide(this.perf,!shown||!this.opt.stats)
    if(!this.perf.hidden&&this.diag!==perf){this.perf.textContent=perf;this.diag=perf}
    hide(this.help,!shown)
    if(!shown){
      if(!this.menu.hidden&&stars!==this.wanted){
        this.wanted=stars
        if(this.tab==='sandbox')this.content.querySelectorAll<HTMLButtonElement>('[data-action="pursuit"]').forEach(b=>
          b.setAttribute('aria-pressed',String(Number(b.dataset.arg)===stars)))
      }
      // Automatic weather can select a new target while the controls are open.
      // Preserve focus and slider input by changing only the displayed selection.
      if(this.panelWeather!==this.activeWeather){
        this.panelWeather=this.activeWeather
        if(!this.menu.hidden)this.markButtons('weather',this.activeWeather)
        else if(this.input.panel==='photo')this.photoWeather()
      }
      return
    }
    if(area!==this.prevArea){
      this.loc.textContent=area;this.prevArea=area
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
        this.loc.animate([{opacity:.1,transform:'translateX(-7px)'},{opacity:1,transform:'none'}],
          {duration:270,easing:'cubic-bezier(.2,.75,.25,1)'})
      }
    }
    const minute=Math.floor(hour*60+.001),weather=this.activeWeather,auto=this.opt.autoWeather
    if(minute!==this.prevMinute||weather!==this.prevWeather||auto!==this.prevAuto){
      this.time.innerHTML=weatherIcon(weather,hour)+clockTime(hour)+'<span>'+skies[weather]+(auto?' · 自动':'')+'</span>'
      this.prevMinute=minute;this.prevWeather=weather;this.prevAuto=auto
    }
    hide(this.stars,stars===0)
    if(this.prevStar!==stars){
      this.stars.setAttribute('aria-label','玄龙门通缉 '+stars+' 星')
      this.stars.dataset.rank=String(stars)
      this.stars.querySelectorAll('svg').forEach((star,i)=>star.classList.toggle('earned',i<stars))
      this.prevStar=stars
    }
    hide(this.key,now>this.hintsEnd||!!car)
    if(this.riding!==!!car){
      this.riding=!!car
      this.help.classList.toggle('riding',this.riding)
      hide(this.speed,!car)
    }
    if(this.wheeling!==this.input.wheeling){
      this.wheeling=this.input.wheeling
      this.help.classList.toggle('wheeling',this.wheeling)
    }
    if(car){
      const at=Math.round(Math.abs(car.speed)*3.6),reverse=car.speed<-.2
      if(this.prevKind!==car.kind){this.vehicleName.textContent=cars[car.kind];this.prevKind=car.kind}
      if(this.reversing!==reverse){this.reverse.textContent=reverse?'R ':'';this.reversing=reverse}
      if(this.prevSpeed!==at){this.speedValue.textContent=String(at);this.prevSpeed=at}
    }
    hide(this.tips,!prompt||!!car&&Math.abs(car.speed)>2.15&&(prompt==='下车'||prompt==='下船'))
    if(prompt!==this.prevTip||promptKey!==this.prevTipKey){
      const c=promptKey==='Ctrl'?'ControlLeft':promptKey.length===1?'Key'+promptKey:promptKey
      this.tips.innerHTML=(c?kbd(this.input.label(c)):'')+escapeText(prompt)
      this.prevTip=prompt;this.prevTipKey=promptKey
    }
  }
}
