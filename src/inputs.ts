import {clamp} from './math'
import type {FrameInput} from './contracts'

export const bindings:Record<string,string>={
  KeyW:'前进 · 油门',KeyS:'后退 · 刹车',KeyA:'向左',KeyD:'向右',
  ShiftLeft:'冲刺 · 汽车氮气 · 直升机前倾',AltLeft:'慢走',ControlLeft:'蹲行 · 松手',
  Space:'跳跃 · 攀上 · 手刹 · 直升机后仰',KeyE:'互动 · 起身',KeyF:'上下车 · 抢车 · 上下机',
  KeyQ:'打招呼 · 长按社交',KeyH:'鸣笛',KeyC:'换肩 · 车头视角',KeyB:'第一人称',KeyR:'轻按换弹 · 长按脱困',
  KeyM:'学院地图',KeyP:'自由摄影',KeyT:'切换时段',KeyG:'载具',
  KeyV:'隐藏界面',KeyL:'保存位置',
  KeyI:'防御 · 聚焦',KeyU:'闪避',
  KeyN:'校园手机',KeyJ:'活动与委托',KeyK:'自由建造',KeyY:'载具特技 · 功能',
  KeyO:'跳水 · 潜水 · 收竿',KeyZ:'自由动作',KeyX:'搬运 · 使用道具',Digit1:'沙盒 · 载具跳跃',Digit2:'沙盒 · 载具翻转',
  Digit3:'倒地 · 高速跳车'
}
const combat=new Set(['KeyI','KeyU'])
const recoveryHoldMs=680
const reserved=new Set(['F1','F2','F3','F5','F11','F12','PrintScreen','Escape','Tab','Enter','MetaLeft','MetaRight','Unidentified'])
const canBind=(code:string)=>/^[A-Za-z][A-Za-z0-9]*$/.test(code)&&!reserved.has(code)
type KeyboardCapture={lock:(keys:string[])=>Promise<void>,unlock:()=>void}
const keyboard=()=>(navigator as Navigator&{keyboard?:KeyboardCapture}).keyboard
// Only subscribe while a physical Ctrl is held in the game. A windowed
// browser may consume Ctrl+W before any keydown for W reaches this page.
function guardClose(e:BeforeUnloadEvent){
  e.preventDefault()
  e.returnValue=true
}
// Captured pointers can travel beyond the viewport. Clamp the actual endpoints,
// then rebase on a jump, rather than turning a whole-screen wrap into a flick.
export function dragAxis(next:number,old:number,size:number){
  const a=clamp(old,0,size),b=clamp(next,0,size),delta=b-a
  const edge=Math.min(a,b,size-a,size-b)<Math.min(32,size*.09)
  return Math.abs(delta)>size*(edge?.39:.62)?0:delta
}
// Some locked mouse drivers expose a synthetic recentring delta. Ignore it
// independently per axis, preserving e.g. a vertical pan during a horizontal wrap.
function relativeAxis(delta:number,size:number,previous:number){
  const d=Math.abs(delta)
  if(!Number.isFinite(delta)||d>Math.max(96,Math.min(480,size*.42)))return 0
  if(delta*previous<0&&d>Math.max(146,Math.abs(previous)*9))return 0
  return delta
}
export const displayKey=(name:string)=>({
  Space:'空格',ShiftLeft:'Shift',ControlLeft:'Ctrl',AltLeft:'Alt',Escape:'Esc',
  ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→', Backquote:'~'
} as Record<string,string>)[name]??name.replace(/^Key|^Digit/,'')
export type Panel='play'|'menu'|'map'|'photo'|'phone'
export type Choice='home'|'garage'|'tuning'|'keys'|'jobs'|'sandbox'

export class Input implements FrameInput {
  pressed=new Set<string>()
  tapped=new Set<string>()
  keys:Record<string,string>={}
  panel:Panel='play'
  hold=false
  dragging=false
  locked=false
  sensitivity=1
  mouseX=0;mouseY=0
  scroll=0
  toggleRun=false
  runFlag=false
  private pointerDown=0
  private dragDistance=0
  private lastX=0
  private lastY=0
  private dragId=-1
  private dragButton=-1
  private lastDX=0
  private lastDY=0
  private lastMouse=-Infinity
  private unlocking=false
  private rightDragLock=false
  private lockTicket=0
  private held=new Map<string,string>()
  private pending=''
  wheeling=false
  canHandleGear:()=>boolean=()=>false
  captureMouse:()=>boolean=()=>false
  onWheel:(delta:number)=>boolean=()=>false
  piloting:()=>boolean=()=>false
  canToggleRun:()=>boolean=()=>true
  onTabEnd:(cancel:boolean)=>void=()=>{}
  onTapR:()=>void=()=>{}
  private rSince=-1
  private recoveryPending=false
  onDialMove:(dx:number,dy:number,absolute:boolean)=>void=()=>{}
  onDialSpin:(step:number)=>void=()=>{}
  onAction:(code:string)=>boolean=()=>false
  onPointerLost:()=>void=()=>{}
  onStart:()=>void=()=>{}
  onBind:(success:boolean)=>void=()=>{}
  onInputNotice:(message:string)=>void=()=>{}
  private keyboardTicket=0
  private keyboardActive=false
  private ctrlWarned=false
  private pointerWarned=false
  private connected=false
  constructor(public canvas:HTMLCanvasElement,deferred=false){
    this.loadBindings()
    if(!deferred)this.connect()
  }
  connect(){
    if(this.connected)return
    this.connected=true
    const canvas=this.canvas
    document.addEventListener('fullscreenchange',()=>{
      if(document.fullscreenElement===document.documentElement)this.protectKeys()
      else this.releaseKeys()
    })
    window.addEventListener('pagehide',()=>this.releaseKeys())
    window.addEventListener('keydown',e=>{
      const code=this.canonical(e.code)
      if(e.isComposing||e.metaKey||e.code==='F5'||e.code==='F11'||e.code==='F12'||e.code==='PrintScreen')return
      if(this.pending){
        if(e.repeat)return
        e.preventDefault()
        this.setBinding(code);return
      }
      const action=this.actionFor(code)
      if((this.panel==='play'||this.panel==='photo')&&code==='ControlLeft'&&!e.repeat){
        window.addEventListener('beforeunload',guardClose)
        if(!this.ctrlWarned&&!document.fullscreenElement){
          this.ctrlWarned=true
          this.onInputNotice('Ctrl + W 可能关闭页面，建议在 Esc 菜单选择「全屏游玩」')
        }
      }
      if(!action)return
      if(this.panel!=='play'&&combat.has(action))return
      if((this.panel==='menu'||this.panel==='map'||this.panel==='phone')&&!['Escape','KeyM','F1','KeyG','KeyN','KeyJ','KeyK'].includes(action))return
      if((e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement||e.target instanceof HTMLSelectElement||e.target instanceof HTMLElement&&e.target.isContentEditable)&&action!=='Escape')return
      if(!(code in bindings)&&!(action in bindings)&&!['Escape','F1','F2','F3','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter','Tab','PageUp','PageDown'].includes(action))return
      if(e.code==='Tab'&&(e.altKey||e.ctrlKey&&!this.keyboardActive))return
      e.preventDefault()
      if(e.repeat||this.held.has(e.code))return
      this.onStart()
      this.press(e.code,action)
    })
    window.addEventListener('keyup',e=>{
      if(!e.ctrlKey)window.removeEventListener('beforeunload',guardClose)
      this.release(e.code)
    })
    canvas.addEventListener('contextmenu',e=>e.preventDefault())
    canvas.addEventListener('auxclick',e=>e.preventDefault())
    canvas.addEventListener('pointerdown',e=>{
      if(e.button!==0&&e.button!==2){e.preventDefault();return}
      this.onStart()
      if(this.panel!=='play'&&this.panel!=='photo')return
      if(this.wheeling||this.locked||this.dragging||e.isPrimary===false)return
      this.dragId=e.pointerId;this.dragButton=e.button
      this.dragging=true;this.lastX=e.clientX;this.lastY=e.clientY
      this.pointerDown=performance.now();this.dragDistance=0
      try{canvas.setPointerCapture(e.pointerId)}catch{}
    })
    window.addEventListener('pointerup',e=>{
      if(!this.dragging||e.pointerId!==this.dragId)return
      const click=this.dragButton===0&&e.button===0&&e.pointerType!=='touch'
        &&this.dragDistance<5&&performance.now()-this.pointerDown<220
      this.endDrag()
      if(click&&!this.wheeling&&!this.locked&&this.panel==='play'){
        this.press('mouse0','Mouse0');this.release('mouse0')
        this.lock()
      }
    })
    canvas.addEventListener('lostpointercapture',e=>{if(e.pointerId===this.dragId)this.endDrag()})
    window.addEventListener('pointercancel',e=>{
      if(e.pointerId===this.dragId)this.endDrag()
      if(e.pointerType==='mouse')this.releaseButtons()
    })
    window.addEventListener('pointermove',e=>{
      if(this.locked||!this.dragging||e.pointerId!==this.dragId)return
      const samples=e.getCoalescedEvents?.()
      if(samples?.length)for(const s of samples)this.drag(s)
      else this.drag(e)
    })
    document.addEventListener('mousemove',e=>{
      if(this.panel!=='play')return
      if(!this.locked||document.pointerLockElement!==canvas){
        if(this.wheeling)this.onDialMove(e.clientX-innerWidth/2,e.clientY-innerHeight/2,true)
        return
      }
      if(e.timeStamp-this.lastMouse>55)this.lastDX=this.lastDY=0
      this.lastMouse=e.timeStamp
      const dx=relativeAxis(e.movementX,window.innerWidth,this.lastDX)
      const dy=relativeAxis(e.movementY,window.innerHeight,this.lastDY)
      // A rejected outlier must not pin a genuine rapid change of direction.
      if(e.movementX)this.lastDX=dx
      if(e.movementY)this.lastDY=dy
      if(this.wheeling)this.onDialMove(dx,dy,false)
      else{this.mouseX+=dx;this.mouseY+=dy}
    })
    // Mouse events report each button in a chord. Pointer events only fire
    // down/up for the first/last button, so they cannot track guard + attack.
    canvas.addEventListener('mousedown',e=>{
      if(e.button!==0)e.preventDefault()
      if(this.panel!=='play'||this.wheeling)return
      if(e.button!==0&&e.button!==2)return
      const captured=this.locked&&document.pointerLockElement===canvas
      if(e.button===0&&!captured&&!this.captureMouse()&&!this.canHandleGear())return
      e.preventDefault()
      const action=this.piloting()?(e.button===0?'BankLeft':'BankRight'):(e.button===0?'Mouse0':'KeyI')
      this.press('mouse'+e.button,action)
      if(!captured){
        // The first sustained press after choosing an item must survive
        // acquisition of pointer lock. Only a real mouseup releases it.
        this.dragButton=-1
        this.lock(e.button===2)
      }
    })
    window.addEventListener('mouseup',e=>{
      if(e.button!==0&&e.target===canvas)e.preventDefault()
      this.release('mouse'+e.button)
      if(e.button===2&&this.rightDragLock&&this.locked)this.unlock()
    })
    canvas.addEventListener('wheel',e=>{
      if(this.panel!=='play'&&this.panel!=='photo')return
      e.preventDefault()
      if(this.wheeling){if(e.deltaY)this.onDialSpin(Math.sign(e.deltaY));return}
      if(this.panel==='play'&&this.onWheel(e.deltaY))return
      this.scroll+=clamp(e.deltaY/110,-1.7,1.7)
    },{passive:false})
    document.addEventListener('pointerlockchange',()=>{
      const previous=this.locked
      this.locked=document.pointerLockElement===canvas
      const deliberate=this.unlocking
      this.unlocking=false
      this.resetPointer(this.locked)
      // A drag from a free cursor is temporary, including the case where
      // the user already released the button while permission was pending.
      if(!this.locked)this.rightDragLock=false
      else if(this.panel!=='play'||this.rightDragLock&&!this.held.has('mouse2'))this.unlock()
      if(previous&&!this.locked&&!deliberate&&this.panel==='play')this.onPointerLost()
    })
    window.addEventListener('blur',()=>this.clear())
    window.addEventListener('focus',()=>this.resetPointer())
  }
  async toggleFullscreen(){
    try{
      if(document.fullscreenElement)await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    }catch{
      this.onInputNotice('浏览器未允许切换全屏，仍可使用当前模式游玩')
    }
  }
  private releaseKeys(){
    this.keyboardTicket++
    this.keyboardActive=false
    try{keyboard()?.unlock()}catch{}
    this.clear()
  }
  private async protectKeys(){
    const ticket=++this.keyboardTicket
    this.keyboardActive=false
    try{
      const device=keyboard()
      if(!device?.lock)throw new Error()
      // Capture game bindings only. Escape still opens the menu, and the
      // browser's long Escape gesture can always leave immersive mode.
      await device.lock([...new Set([...Object.values(this.keys),'Escape','Tab','F1','F3'])])
      if(ticket!==this.keyboardTicket)return
      this.keyboardActive=true
      this.onInputNotice('全屏键盘已启用 · 短按 Esc 打开菜单，长按退出全屏')
    }catch{
      if(ticket===this.keyboardTicket)this.onInputNotice('键盘锁定不可用，Ctrl + W 仍可能关闭页面')
    }
  }
  private drag(e:PointerEvent){
    const x=e.clientX,y=e.clientY
    if(!Number.isFinite(x)||!Number.isFinite(y))return
    this.dragDistance+=Math.hypot(x-this.lastX,y-this.lastY)
    this.mouseX+=dragAxis(x,this.lastX,window.innerWidth)
    this.mouseY+=dragAxis(y,this.lastY,window.innerHeight)
    this.lastX=x;this.lastY=y
  }
  private endDrag(){
    const id=this.dragId
    this.dragId=this.dragButton=-1;this.dragging=false
    if(id>=0&&this.canvas.hasPointerCapture(id))this.canvas.releasePointerCapture(id)
  }
  private press(source:string,action:string){
    if(this.held.has(source))return
    if(!this.pressed.has(action)){
      if(this.onAction(action))return
      if(action==='KeyR')this.rSince=this.panel==='play'&&!this.wheeling?performance.now():-1
      if(action==='ShiftLeft'&&this.toggleRun&&this.canToggleRun())this.runFlag=!this.runFlag
      this.tapped.add(action)
    }
    this.held.set(source,action)
    this.pressed.add(action)
  }
  private release(source:string){
    const action=this.held.get(source)
    if(!action)return
    this.held.delete(source)
    for(const other of this.held.values())if(other===action)return
    this.pressed.delete(action)
    if(action==='KeyR'){
      if(this.rSince>=0&&this.panel==='play'&&!this.wheeling){
        if(performance.now()-this.rSince<recoveryHoldMs)this.onTapR()
        else this.recoveryPending=true
      }
      this.rSince=-1
    }
    if(action==='Tab')this.onTabEnd(false)
  }
  // Both edges use the same real-time threshold, even when simulation speed
  // is changed. Never recover twice if a keyup follows a completed hold.
  consumeRecovery(){
    if(this.recoveryPending){this.recoveryPending=false;return true}
    if(this.rSince<0||performance.now()-this.rSince<recoveryHoldMs)return false
    this.rSince=-1
    return true
  }
  private releaseButtons(){this.release('mouse0');this.release('mouse2')}
  private resetPointer(preserveButtons=false){
    this.endDrag()
    if(!preserveButtons)this.releaseButtons()
    this.mouseX=this.mouseY=this.lastDX=this.lastDY=this.scroll=0
    this.lastMouse=-Infinity
  }
  setWheel(show:boolean){
    this.wheeling=show
    this.rSince=-1;this.recoveryPending=false
    this.resetPointer()
    for(const key of ['Mouse0','BankLeft','BankRight','KeyI','KeyU','KeyF','KeyE','Space','KeyQ'])this.tapped.delete(key)
  }
  lock(rightDrag=false){
    if(document.pointerLockElement||this.panel!=='play')return
    this.rightDragLock=rightDrag
    const ticket=++this.lockTicket
    const failed=()=>{
      if(ticket!==this.lockTicket||this.pointerWarned||document.pointerLockElement)return
      this.pointerWarned=true
      this.onInputNotice('鼠标未锁定，可拖动镜头 · 若右键触发 Edge 手势，可在浏览器设置中关闭鼠标手势')
    }
    const fallback=()=>{
      if(ticket!==this.lockTicket||this.panel!=='play'||document.pointerLockElement)return
      try{this.canvas.requestPointerLock()?.catch(failed)}catch{failed()}
    }
    try{
      this.canvas.requestPointerLock({unadjustedMovement:true})?.catch(e=>{
        if(e.name==='NotSupportedError'||e.name==='TypeError')fallback()
        else failed()
      })
    }catch{fallback()}
  }
  private unlock(){
    if(document.pointerLockElement!==this.canvas)return
    this.unlocking=true
    document.exitPointerLock()
  }
  switchTo(mode:Panel){
    this.panel=mode
    this.clear()
    if(mode!=='play')this.unlock()
  }
  canonical(c:string){return c.replace(/^(Shift|Alt|Control)Right$/,'$1Left')}
  private actionFor(code:string){
    const bound=Object.keys(this.keys).find(k=>this.keys[k]===code)
    return bound??(Object.hasOwn(bindings,code)?'':code)
  }
  loadBindings(data?:Record<string,string>){
    // Keep explicit assignments from older saves. A new action whose default
    // was already taken inherits the unused key, just like a manual swap.
    const actions=Object.keys(bindings),used=new Set<string>()
    const keys:Record<string,string>={}
    for(const a of actions){
      const code=this.canonical(data?.[a]??'')
      if(code!==a&&canBind(code)&&!used.has(code)){keys[a]=code;used.add(code)}
    }
    for(const a of actions)if(!keys[a]&&!used.has(a)){keys[a]=a;used.add(a)}
    const spare=actions.filter(a=>!used.has(a))
    this.keys=Object.fromEntries(actions.map(a=>[a,keys[a]??spare.shift()!]))
    if(this.keyboardActive)this.protectKeys()
  }
  listen(code:string){this.pending=code}
  setBinding(code:string){
    const key=this.pending;this.pending=''
    if(!Object.hasOwn(bindings,key)||!canBind(code)){this.onBind(false);return}
    const old=this.keys[key]
    for(const k in this.keys)if(this.keys[k]===code)this.keys[k]=old
    this.keys[key]=code
    if(this.keyboardActive)this.protectKeys()
    this.onBind(true)
  }
  label(code:string){return displayKey(this.keys[code]??code)}
  down=(c:string)=>this.pressed.has(c)
  tap=(c:string)=>this.tapped.has(c)
  get run(){return this.toggleRun?this.runFlag:this.down('ShiftLeft')}
  get slow(){return this.down('AltLeft')}
  get x(){return Number(this.down('KeyD'))-Number(this.down('KeyA'))}
  get y(){return Number(this.down('KeyW'))-Number(this.down('KeyS'))}
  clear(){
    window.removeEventListener('beforeunload',guardClose)
    this.rSince=-1;this.recoveryPending=false
    if(this.pressed.has('Tab')||this.wheeling)this.onTabEnd(true)
    this.lockTicket++;this.resetPointer()
    this.held.clear();this.pressed.clear();this.tapped.clear()
    this.pending=''
  }
  blocked():FrameInput{
    return {tap:()=>false,down:()=>false,x:0,y:0,slow:false,run:false}
  }
}
