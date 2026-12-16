import './palette-ui.css'
import {artStyles,type ArtTune} from './art-direction'
import {paletteDrawing} from './palette-art'
import {icon} from './sandbox-art'
import {escapeText,grades} from './sandbox-panel'
import type {Options} from './options'

type Slider=Exclude<keyof ArtTune,'reflection'>
const sliders:Record<Slider,string>={
  strength:'画风强度',line:'轮廓线',softness:'阴影柔度',detail:'材质细节',
  ao:'环境光遮蔽',bloom:'发光材质',shafts:'体积光'
}
const reflections=['关闭','标准','高清']
const fields=Object.keys(sliders) as Slider[]
const valueText=(v:number)=>v===0?'关闭':Math.round(v*100)+'%'
export function isCustom(opt:Options,i:number){
  const a=opt.styles[i],b=artStyles[i].defaults
  return a.reflection!==b.reflection||fields.some(k=>a[k]!==b[k])
}
function range(key:Slider,v:number){
  const text=valueText(v)
  const hint=key==='ao'?' title="调节脚底、车轮和墙角的接触阴影。设为 0% 可关闭实时环境光遮蔽。"':''
  return `<label class="art-fader"${hint}><span>${sliders[key]}</span>
    <input type="range" data-art-tune="${key}" aria-label="${sliders[key]}" min="0" max="1" step=".01"
      value="${v}" style="--progress:${Math.round(v*100)}%" aria-valuetext="${text}"><output>${text}</output>
  </label>`
}

export function palettePanel(opt:Options){
  const id=opt.style,current=opt.styles[id]
  const cards=artStyles.map(({name,description},i)=>`<button class="art-card" data-art-style="${i}"
      title="${escapeText(description)}" aria-pressed="${i===id}" data-custom="${isCustom(opt,i)}">
      ${paletteDrawing(i)}<span>${escapeText(name)}</span>
      <svg class="art-check" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 8 3 3 5-6"/></svg>
    </button>`).join('')
  const mirrors=reflections.map((text,i)=>`<button data-reflection="${i}" aria-pressed="${i===current.reflection}">${text}</button>`).join('')
  return `<section class="setting" id="art-panel" aria-labelledby="art-heading">
    <h3 class="set-label" id="art-heading" aria-label="画风">画风
      <button data-art-view="open" aria-controls="art-peekbar" title="收起设置，在同一机位按左右方向键切换画风">${icon('photo')}看场景</button>
      <button data-art-reset aria-label="恢复当前画风默认参数" ${isCustom(opt,id)?'':'disabled'}>${icon('reset')}恢复本套</button>
    </h3>
    <div class="art-cards" role="group" aria-label="选择画风，可按方向键切换">${cards}</div>
    <p id="art-description" aria-live="polite">${escapeText(artStyles[id].description)}</p>
    <div class="art-strength">
      ${range('strength',current.strength)}
      <button data-art-expand aria-expanded="false" aria-controls="art-parameters">
        ${icon('tune')}<span>详细调节</span>
      </button>
    </div>
    <p id="art-limit" role="status" ${opt.quality===0?'':'hidden'}>轻量画质保留环境光遮蔽，可单独开启 Bloom 泛光。体积光和实时反射暂时关闭，调节值仍会保存。</p>
    <div id="art-parameters" hidden>
      <div class="art-grid">${fields.slice(1).map(k=>range(k,current[k])).join('')}</div>
      <div class="art-reflection"><b>实时反射</b><div class="choices" role="group" aria-label="实时反射">${mirrors}</div></div>
      <p>每套参数独立保存。实时反射影响水面和湿地倒影，高清档在部分画风下还会增强玻璃和车漆反射。人物描线单独生效，环境描线需开启下方的「环境轮廓线」。</p>
    </div>
  </section>`
}

// Leave the paused world visible on small screens, with previous/next
// buttons for comparing looks. Keep the notebook mounted and its scroll.
export const paletteBar=`<div id="art-peekbar" hidden>
  <button data-art-view="prev" aria-label="上一套画风" aria-keyshortcuts="ArrowLeft" title="上一套画风　←">${icon('back')}</button>
  <div class="art-summary" aria-live="polite"><strong></strong><small></small></div>
  <button data-art-view="next" aria-label="下一套画风" aria-keyshortcuts="ArrowRight" title="下一套画风　→">${icon('arrow')}</button>
  <button data-art-view="return">${icon('tune')}继续调节</button>
</div>`

function showSelection(bar:HTMLElement,opt:Options){
  const amount=opt.styles[opt.style].strength
  bar.querySelector('strong')!.textContent=artStyles[opt.style].name
  bar.querySelector('small')!.textContent=amount===0?'画风已关闭':grades[opt.grade]+' · '+valueText(amount)
}

// Delegate to the normal click route so keyboard changes redraw the paused
// scene and persist exactly once. Do not handle arrows on range inputs.
export function paletteKey(e:KeyboardEvent){
  if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.isComposing)return
  const btn=e.target
  if(!(btn instanceof HTMLButtonElement))return
  const step=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0
  const bar=btn.closest('#art-peekbar')
  let target:HTMLButtonElement|null=null
  if(bar&&step){
    target=bar.querySelector(step>0?'[data-art-view="next"]':'[data-art-view="prev"]')
  }else if(btn.dataset.artStyle!==undefined){
    const id=Number(btn.dataset.artStyle),count=artStyles.length
    const vertical=e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0
    const delta=step||(vertical?vertical*Number(getComputedStyle(btn.parentElement!).getPropertyValue('--art-cols')):0)
    const next=e.key==='Home'?0:e.key==='End'?count-1:delta?(id+count+delta)%count:-1
    if(next>=0)target=btn.parentElement!.querySelector('[data-art-style="'+next+'"]')
  }
  if(!target)return
  e.preventDefault()
  e.stopPropagation()
  if(e.repeat)return
  if(!bar)target.focus()
  target.click()
}

function markCustom(panel:HTMLElement,opt:Options){
  const custom=isCustom(opt,opt.style)
  panel.querySelector<HTMLElement>('[data-art-style="'+opt.style+'"]')!.dataset.custom=String(custom)
  panel.querySelector<HTMLButtonElement>('[data-art-reset]')!.disabled=!custom
}
function fillRange(input:HTMLInputElement,v:number){
  const text=valueText(v)
  input.setAttribute('aria-valuetext',text)
  input.style.setProperty('--progress',Math.round(v*100)+'%')
  input.nextElementSibling!.textContent=text
}

function updatePanel(panel:HTMLElement,bar:HTMLElement,opt:Options){
  const id=opt.style,tune=opt.styles[id]
  panel.querySelectorAll<HTMLElement>('[data-art-style]').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===id)))
  panel.querySelectorAll<HTMLElement>('[data-reflection]').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===tune.reflection)))
  panel.querySelector('#art-description')!.textContent=artStyles[id].description
  showSelection(bar,opt)
  panel.querySelectorAll<HTMLInputElement>('[data-art-tune]').forEach(input=>{
    const v=tune[input.dataset.artTune as Slider]
    input.value=String(v)
    fillRange(input,v)
  })
  markCustom(panel,opt)
}

// Ignore invalid input rather than letting a DOM attribute create new keys
// on a persisted options object. Shared by the two presentation modes.
export function artChoice(opt:Options,d:DOMStringMap){
  const id=opt.style
  if(d.artReset!==undefined)opt.styles[id]={...artStyles[id].defaults}
  else if(d.reflection!==undefined){
    const level=Number(d.reflection)
    if(!Number.isInteger(level)||level<0||level>=reflections.length||level===opt.styles[id].reflection)return false
    opt.styles[id].reflection=level
  }else{
    const count=artStyles.length
    const n=d.artView==='prev'?(id+count-1)%count:d.artView==='next'?(id+1)%count:Number(d.artStyle)
    if(!Number.isInteger(n)||n<0||n>=count||n===id)return false
    opt.style=n
  }
  return true
}
export function artSlider(opt:Options,k:string,v:number){
  if(!fields.includes(k as Slider)||!Number.isFinite(v))return false
  opt.styles[opt.style][k as Slider]=Math.round(Math.min(1,Math.max(0,v))*100)/100
  return true
}
export function adjustPalette(input:HTMLInputElement,opt:Options){
  const panel=input.closest<HTMLElement>('#art-panel'),key=input.dataset.artTune
  if(!panel||!key||!artSlider(opt,key,input.valueAsNumber))return false
  fillRange(input,opt.styles[opt.style][key as Slider])
  markCustom(panel,opt)
  return true
}

export function clickPalette(btn:HTMLButtonElement,opt:Options){
  const paper=btn.closest('#paper'),panel=paper?.querySelector<HTMLElement>('#art-panel'),bar=paper?.querySelector<HTMLElement>('#art-peekbar')
  if(!panel||!bar)return false
  const d=btn.dataset
  if(d.artExpand!==undefined){
    const params=panel.querySelector<HTMLElement>('#art-parameters')!
    params.hidden=!params.hidden
    btn.setAttribute('aria-expanded',String(!params.hidden))
    if(!params.hidden)params.scrollIntoView({block:'nearest'})
    return false
  }
  if(d.artView==='open'||d.artView==='return'){
    const show=d.artView==='open'
    showSelection(bar,opt)
    bar.hidden=!show
    const next=show?bar.querySelector<HTMLButtonElement>('[data-art-view="return"]'):panel.querySelector<HTMLButtonElement>('[data-art-view="open"]')
    next?.focus({preventScroll:true})
    return false
  }
  if(!artChoice(opt,d))return false
  updatePanel(panel,bar,opt)
  if(d.artReset!==undefined)panel.querySelector<HTMLButtonElement>('[aria-pressed="true"][data-art-style]')?.focus({preventScroll:true})
  return true
}
