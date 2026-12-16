import {Table,type Round} from './pastime-display'
import './pastime-games.css'

function element<K extends keyof HTMLElementTagNameMap>(tag:K,parent:HTMLElement,label=''){
  const el=document.createElement(tag)
  if(label)el.textContent=label
  parent.append(el)
  return el
}
const write=(el:HTMLElement,text:string)=>{if(el.textContent!==text)el.textContent=text}

/** The world is paused in the phone. This local clock stops on page leave,
 *  window blur or visibility loss. It never borrows simulated world time. */
export function cabinet(root:HTMLElement,title:string,create:()=>Round,finish:(g:Round)=>string,back:()=>void){
  let round=create()
  const arcade=round.kind==='pin'||round.kind==='brick'
  const bar=element('div',root),score=element('strong',bar),toggle=element('button',bar,'开始')
  toggle.className='pt-primary'
  const screen=element('canvas',root)
  screen.width=720;screen.height=arcade?768:720;screen.tabIndex=0
  screen.setAttribute('aria-label',title+'，方向键操作，空格确认')
  const table=new Table(screen.getContext('2d')!)
  const note=element('span',root),controls=element('div',root),actions=element('div',root)
  note.setAttribute('aria-live','polite')
  const again=element('button',actions,'重新开始'),list=element('button',actions,'换游戏')
  const events=new AbortController(),opts={signal:events.signal}
  let active=false,started=false,disposed=false,settled=false
  let fid=0,elapsed=0,stamp=0,lastTrail=false
  const pressed=new Set<string>()
  const pointers=new Map<number,string>()
  function input(){
    if(round.kind!=='pin'&&round.kind!=='brick')return
    round.left=pressed.has('ArrowLeft')
    round.right=pressed.has('ArrowRight')
    for(const code of pointers.values()){
      if(code==='ArrowLeft')round.left=true
      if(code==='ArrowRight')round.right=true
    }
  }
  function release(){
    pressed.clear();pointers.clear();input()
  }
  function stop(){
    active=false
    if(fid)cancelAnimationFrame(fid)
    fid=0
    release()
  }
  function schedule(){
    if(!fid&&active&&(round.kind!=='five'||round.thinking>0))fid=requestAnimationFrame(frame)
  }
  function display(redraw=true){
    if(disposed)return
    if(redraw)table.paint(round,started&&!active&&!round.ended)
    if(round.ended){
      if(settled)return
      settled=true;stop()
      write(score,round.score+' 分 · '+('★'.repeat(round.stars)||'练习'))
      write(note,round.ended+'　'+finish(round))
      write(toggle,'再来一局')
      again.hidden=true
      controls.hidden=true
      return
    }
    write(score,round.detail)
    write(note,started&&!active?'暂停中 · 点击继续':round.info)
    write(toggle,active?'暂停':started?'继续':'开始')
  }
  function frame(now:number){
    fid=0
    if(disposed||!active)return
    if(!root.isConnected){stop();return}
    elapsed+=Math.max(0,Math.min(.1,(now-stamp)/1000))
    stamp=now
    const dynamic=arcade||round.kind==='five'&&round.thinking>0||round.kind==='pairs'&&round.trail>0
    while(elapsed>=1/120&&!round.ended){round.step(1/120);elapsed-=1/120}
    display(dynamic||lastTrail||!!round.ended)
    lastTrail=dynamic
    schedule()
  }
  function play(){
    if(disposed||active)return
    if(settled){
      round=create();started=settled=false
      controls.hidden=again.hidden=false
    }
    if(!started&&arcade)round.key('Space')
    started=active=true
    elapsed=0;stamp=performance.now()
    display()
    screen.focus({preventScroll:true})
    schedule()
  }
  function pause(){if(active){stop();display()}}
  function action(code:string){
    if(disposed||settled)return
    if(!active){play();if(arcade&&code==='Space')return}
    if(code==='ArrowLeft'||code==='ArrowRight')input()
    round.key(code)
    display()
    schedule()
    screen.focus({preventScroll:true})
  }
  toggle.onclick=()=>active?pause():play()
  again.onclick=()=>{
    stop();round=create()
    started=settled=false
    play()
  }
  list.onclick=back
  const codes=arcade?['ArrowLeft','Space','ArrowRight']:['KeyH','Space','KeyU'].slice(0,round.buttons.length)
  function hold(btn:HTMLElement,e:PointerEvent,code:string){
    e.preventDefault()
    btn.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,code)
    action(code)
  }
  function lift(e:PointerEvent){
    pointers.delete(e.pointerId)
    input()
  }
  for(let i=0;i<round.buttons.length;i++){
    const code=codes[i],btn=element('button',controls,round.buttons[i])
    if(arcade&&code!=='Space'){
      btn.onpointerdown=e=>hold(btn,e,code)
      btn.onlostpointercapture=lift
      btn.onclick=e=>{
        if(e.detail)return
        pressed.add(code);action(code)
        window.setTimeout(()=>{pressed.delete(code);input()},130)
      }
    }else btn.onclick=()=>action(code)
  }
  const local=(e:PointerEvent)=>{
    const r=screen.getBoundingClientRect()
    return [(e.clientX-r.left)*360/r.width,(e.clientY-r.top)*(screen.height/2)/r.height]
  }
  screen.onpointerdown=e=>{
    if(disposed||settled||e.button!==0)return
    const [x,y]=local(e)
    if(!active)play()
    if(round.kind==='pin'){
      if(round.ready)round.key('Space')
      hold(screen,e,x<180?'ArrowLeft':'ArrowRight')
    }else if(round.kind==='brick'){
      screen.setPointerCapture(e.pointerId)
      round.aim=x
      if(round.ready)round.key('Space')
    }else round.pointer(x,y)
    display()
    schedule()
  }
  screen.onpointermove=e=>{
    if(round.kind==='brick'&&screen.hasPointerCapture(e.pointerId))round.aim=local(e)[0]
  }
  screen.onlostpointercapture=lift
  screen.onkeydown=e=>{
    if(e.altKey||e.metaKey||e.ctrlKey)return
    const code=e.code==='Enter'?'Space':e.code
    if(code==='KeyP'){
      e.preventDefault();e.stopPropagation()
      if(!e.repeat){if(active)pause();else play()}
      return
    }
    if(!(codes.includes(code)||!arcade&&(code==='ArrowUp'||code==='ArrowDown'||code==='ArrowLeft'||code==='ArrowRight')))return
    e.preventDefault();e.stopPropagation()
    if(e.repeat&&(arcade||!code.startsWith('Arrow')))return
    if(settled){if(code==='Space')play();return}
    pressed.add(code)
    action(code)
  }
  window.addEventListener('keyup',e=>{pressed.delete(e.code);input()},opts)
  window.addEventListener('blur',pause,opts)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()},opts)
  display()
  return ()=>{disposed=true;stop();events.abort()}
}
