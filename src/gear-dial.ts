import type {GameCue} from './contracts'
import type {Input} from './inputs'
import {gearIcon,gearNames,gearColors} from './gear-symbols'
import './gear-dial.css'

const deg=Math.PI/180
const point=(r:number,a:number)=>[300+r*Math.sin(a*deg),300-r*Math.cos(a*deg)].map(n=>n.toFixed(2)).join(' ')
const arc=(a:number,b:number,r:number)=>'M'+point(r,a)+' A'+r+' '+r+' 0 0 1 '+point(r,b)
// Segment interiors and labels stay upright. Only the narrow outer
// selection markers follow the compass, keeping the thumbnails horizontal.
const slots=[
  [0,-208,134,70,0,-154],
  [166,-103,109,55,177,-50],
  [177,80,110,49,164,134],
  [0,177,162,57,0,231],
  [-177,80,110,49,-164,134],
  [-166,-103,109,55,-177,-50]
]
function sector(i:number){
  const a=i*60,[x,y,w,h,tx,ty]=slots[i]
  const d=arc(a-29.4,a+29.4,257)+' L'+point(134,a+28.8)+' A134 134 0 0 0 '+point(134,a-28.8)+'Z'
  return `<g data-sector="${i}" style="--signal:${gearColors[i]}">
    <path class="gd-pane" d="${d}"/>
    <path class="gd-shade" d="${d}"/>
    <path class="gd-edge" d="${arc(a-27.5,a+27.5,254)}"/>
    <path class="gd-mark" d="${arc(a-6,a+6,254)}"/>
    ${gearIcon(i,[300+x-w*.5,300+y-h*.5,w,h])}
    <text class="gd-label" x="${300+tx}" y="${300+ty}">${gearNames[i]}</text>
    <g transform="translate(${point(278,a)})">
      <rect class="gd-slot" transform="skewX(-12)" x="-18" y="-11" width="36" height="22" rx="5"/>
      <text class="gd-id" y="5">0${i}</text>
    </g>
    <g transform="rotate(${a} 300 300)">
      <path class="gd-seal" d="M295 54l5 5 10-11"/>
      <path class="gd-corner" d="M244 61l4-7m4 5 4-7M344 52l4 7m4-5 4 7"/>
    </g>
  </g>`
}
function frame(){
  return `<svg viewBox="0 0 600 600" class="gd-svg" aria-hidden="true">
    <defs>
      <linearGradient id="gd-day" x2=".34" y2="1">
        <stop stop-color="#ffffff"/><stop offset=".7" stop-color="#eef9ff"/><stop offset="1" stop-color="#d6eeff"/>
      </linearGradient>
      <linearGradient id="gd-blue" x2=".38" y2="1">
        <stop stop-color="#4cdbff"/><stop offset=".52" stop-color="#219de9"/><stop offset="1" stop-color="#0a70cc"/>
      </linearGradient>
      <linearGradient id="gd-hub" x2=".08" y2="1">
        <stop stop-color="#3479b2"/><stop offset=".58" stop-color="#1e436e"/><stop offset="1" stop-color="#142d50"/>
      </linearGradient>
      <pattern id="gd-pattern" patternUnits="userSpaceOnUse" width="27.72" height="16">
        <path d="M0 0h27.72L13.86 8ZM0 16V0l13.86 8z" fill="#6bdbff" fill-opacity=".076"/>
        <path d="M13.86 8v8H0Z" fill="#b0ebff" fill-opacity=".068"/>
      </pattern>
    </defs>
    <circle cx="300" cy="300" r="279" fill="#4083b4" fill-opacity=".23" stroke="#edfaff" stroke-width="1.6"/>
    <circle cx="300" cy="300" r="266" fill="#246799" fill-opacity=".55" stroke="#b9faff" stroke-width="2"/>
    <circle cx="300" cy="300" r="271" fill="none" stroke="#fff" stroke-dasharray="1.5 10.325" stroke-width="4"/>
    <g>${gearNames.map((_,i)=>sector(i)).join('')}</g>
    <g class="gd-info">
      <circle cx="300" cy="300" r="127" fill="url(#gd-hub)" stroke="#fff" stroke-width="3"/>
      <circle cx="300" cy="300" r="124" fill="url(#gd-pattern)"/>
      <path d="${arc(-46,46,119)} ${arc(134,226,119)}" stroke="#6edeff" fill="none" stroke-width="2"/>
      <g transform="translate(300 217)">
        <rect x="-49" y="-14" width="98" height="28" rx="5" fill="#e9faff" transform="skewX(-12)"/>
        <path d="M-63 0l5-5 5 5-5 5Zm116 0 5-5 5 5-5 5Z" fill="#6cebff"/>
        <text y="5" class="gd-code"></text>
      </g>
      <g class="gd-preview"></g>
      <text x="300" y="361" class="gd-title"></text>
      <text x="300" y="392" class="gd-count"></text>
      <path class="gd-tip" d="M286 179 300 161 314 179Z" stroke-linejoin="round"/>
    </g>
  </svg>
  <span class="gd-reader" role="status" aria-atomic="true"></span>
  <div class="gd-foot"><span>移动鼠标或滚轮选择</span><i></i><span>松开 <b>Tab</b> 确认</span><i></i><span>回到中心取消</span></div>`
}
const last=gearNames.length
export class GearDial {
  readonly el=document.createElement('div')
  private sectors:SVGGElement[]
  private header:SVGTextElement
  private name:SVGTextElement
  private preview:SVGGElement
  private reader:HTMLElement
  private quantity:SVGTextElement
  private tip:SVGPathElement
  private since=-1
  private x=0
  private y=0
  private original=0
  hover=-1
  get active(){return this.input.wheeling}
  get waiting(){return this.since>=0}
  constructor(private input:Input,private cue:GameCue,private pick:(i:number)=>void,private help:()=>void,
      private summary?:(index:number)=>string){
    this.el.id='gearDial';this.el.hidden=true
    this.el.setAttribute('role','group');this.el.setAttribute('aria-label','装备轮盘')
    this.el.innerHTML=frame()
    document.body.append(this.el)
    // Let the browser decode the inline thumbnails while the scene links.
    this.el.querySelectorAll<SVGImageElement>('image').forEach(icon=>{
      const img=new Image()
      img.src=icon.href.baseVal
      img.decode?.().catch(()=>{})
    })
    this.sectors=Array.from(this.el.querySelectorAll<SVGGElement>('[data-sector]'))
    this.header=this.el.querySelector('.gd-code')!
    this.name=this.el.querySelector('.gd-title')!
    this.preview=this.el.querySelector('.gd-preview')!
    this.reader=this.el.querySelector('.gd-reader')!
    this.quantity=this.el.querySelector('.gd-count')!
    this.tip=this.el.querySelector('.gd-tip')!
    input.onTabEnd=cancel=>this.finish(cancel)
    input.onDialMove=(dx,dy,absolute)=>this.move(dx,dy,absolute)
    input.onDialSpin=step=>{
      const i=((this.hover<0?this.original:this.hover)+last+step)%last
      const a=i*60*deg
      this.move(92*Math.sin(a),-92*Math.cos(a),true)
    }
  }
  start(equipped:number){
    if(this.waiting)return
    this.since=performance.now();this.original=equipped;this.hover=-2
    this.x=this.y=0
  }
  tick(now:number){
    if(this.active){this.updateCount();return}
    if(!this.waiting||now-this.since<175)return
    this.input.setWheel(true);this.el.hidden=false
    this.select(-1)
    this.cue('dialOpen')
  }
  finish(cancel:boolean){
    if(!this.waiting&&!this.active)return
    if(!cancel)this.tick(performance.now())
    this.since=-1
    if(!this.active){
      if(!cancel)this.help()
      return
    }
    this.input.setWheel(false);this.el.hidden=true
    if(!cancel&&this.hover>=0)this.pick(this.hover)
    this.cue('dialClose')
  }
  private move(dx:number,dy:number,absolute:boolean){
    if(!this.active||!Number.isFinite(dx+dy))return
    this.x=absolute?dx:this.x+dx
    this.y=absolute?dy:this.y+dy
    const r=Math.hypot(this.x,this.y)
    const scale=Math.min(innerWidth*(innerWidth<=620?.96:.81),innerHeight*.8,780)/600
    if(!absolute&&r>122*scale){this.x*=122*scale/r;this.y*=122*scale/r}
    const angle=(Math.atan2(this.x,-this.y)/deg+360)%360
    this.tip.setAttribute('transform','rotate('+angle+' 300 300)')
    const dead=absolute?Math.min(66,51*scale):Math.max(9,22*scale)
    const next=r<dead?-1:Math.round(angle/60)%last
    if(next!==this.hover)this.select(next)
  }
  private updateCount(){
    const n=this.hover<0?this.original:this.hover
    const label=n&&this.summary?this.summary(n):''
    if(this.quantity.textContent!==label)this.quantity.textContent=label
  }
  private select(i:number){
    if(i>=0&&this.hover!==i)this.cue('dialSelect',undefined,i/5)
    this.hover=i
    this.updateCount()
    const n=i>=0?i:this.original
    this.sectors.forEach((s,j)=>{
      s.classList.toggle('gd-now',j===this.original)
      s.classList.toggle('gd-choice',i===j)
    })
    this.header.textContent=i<0?'当前装备':i===this.original?'已装备':'切换至'
    this.reader.textContent=this.header.textContent+' · '+gearNames[n]
    if(this.name.textContent!==gearNames[n]){
      this.name.textContent=gearNames[n]
      this.preview.innerHTML=gearIcon(n,[196,238,208,84])
    }
    this.tip.style.opacity=i<0?'0':'1'
  }
}
