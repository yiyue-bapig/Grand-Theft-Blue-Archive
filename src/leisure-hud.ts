import './leisure.css'
import type {PerspectiveCamera} from 'three'
import {vec} from './math'
import type {Input} from './inputs'
import type {LeisureSite} from './leisure-sites'
import type {LeisureRound} from './leisure-rounds'
import {ticketBalance} from './leisure-records'
import {Board} from './leisure-board'
import {zones} from './space'

function write(e:HTMLElement,v:string){if(e.textContent!==v)e.textContent=v}
export class LeisureHud{
  private panel=document.createElement('section')
  private label=document.createElement('div')
  private cross=document.createElement('div')
  private board:Board
  private point=vec()
  private get=(n:string)=>this.panel.querySelector<HTMLElement>('.lr-'+n)!
  constructor(private input:Input,private camera:PerspectiveCamera){
    this.panel.className='lr-card'
    this.label.className='lr-label'
    this.cross.className='lr-cross'
    this.panel.hidden=this.label.hidden=this.cross.hidden=true
    this.panel.setAttribute('aria-label','校园休闲')
    this.panel.innerHTML='<header><div><small class="lr-place"></small><strong class="lr-title"></strong></div>'+
      '<div class="lr-purse"><svg viewBox="0 0 36 25" fill="none"><path fill="currentColor" d="M1 1h34v8a4 4 0 0 0 0 7v8H1v-8a4 4 0 0 0 0-7z"/><path stroke="#18375a" stroke-width="1.5" d="M10 12h10m-5-5v10m11-13v17"/></svg>校园券 <b class="lr-balance"></b></div></header>'+
      '<div class="lr-row"><b class="lr-status"></b><small class="lr-step"></small></div>'+
      '<canvas width="1008" height="510" aria-hidden="true"></canvas>'+
      '<p class="lr-tip" aria-live="polite"></p><div class="lr-ctrl"></div>'+
      '<footer><span class="lr-keys"></span><span>Esc 菜单　<kbd class="lr-back"></kbd> 离开</span></footer>'
    this.board=new Board(this.panel.querySelector('canvas')!)
    document.body.append(this.panel,this.label,this.cross)
    this.resize()
    window.addEventListener('resize',this.resize)
  }
  private resize=()=>{
    const scale=Math.min((innerWidth-20)/380,(innerHeight-24)/441,1.25,Math.max(.77,innerWidth/1470))
    this.panel.style.setProperty('--lr-z',String(scale))
  }
  private controls(text:string){
    const node=this.get('ctrl')
    const labels:Record<string,string>={move:'方向键',lr:'← →',ud:'↑ ↓',ok:this.input.label('Space'),aux:this.input.label('KeyQ')}
    const key=text+labels.ok+labels.aux
    if(node.dataset.key===key)return
    node.dataset.key=key
    node.replaceChildren()
    for(const token of text.split(/(\{\w+\})/)){
      if(!token.startsWith('{')){node.append(token);continue}
      const k=document.createElement('kbd')
      k.textContent=labels[token.slice(1,-1)]
      node.append(k)
    }
  }
  present(r:LeisureRound|undefined,site:LeisureSite|undefined,resume:boolean){
    const open=!!r&&!!site
    if(this.panel.hidden===open){
      this.panel.hidden=!open
      document.body.classList.toggle('playing-leisure',open)
    }
    this.cross.hidden=!open||r.id!=='view'||!!r.finished
    if(!open)return
    const end=r.finished
    const h=this.input
    write(this.get('title'),site.title)
    write(this.get('place'),zones[site.zone-1].name+'  /  校园休闲')
    write(this.get('balance'),String(ticketBalance()))
    write(this.get('back'),h.label('KeyE'))
    write(this.get('keys'),['KeyW','KeyA','KeyS','KeyD'].map(k=>h.label(k)).join(' ')+' 或方向键')
    write(this.get('tip'),resume?'按住确认键继续，进度和力度已保留。':r.tip)
    this.panel.classList.toggle('is-result',!!end)
    let status=r.status,step=r.total>1?Math.min(r.turn+1,r.total)+' / '+r.total:''
    if(end){
      status=end.title
      const pts=['vend','food','view','chime'].includes(r.id)?'':end.score+' 分'
      const tickets=end.delta?(end.delta>0?'＋':'－')+Math.abs(end.delta)+' 券':''
      step=[pts,tickets].filter(Boolean).join('　')||'已完成'
      if(!end.saved)step+=' · 本次有效'
    }
    write(this.get('status'),status)
    write(this.get('step'),step)
    this.controls(resume?'按住 {ok} 继续':r.controls||'操作中…')
    this.board.draw(r,h.label('Space'))
  }
  guide(s:LeisureSite|undefined){
    const e=this.label
    if(!s){e.hidden=true;return}
    const v=this.point.set(...s.pos)
    v.y+=1.98;v.project(this.camera)
    if(v.z<0||v.z>1||Math.abs(v.x)>.85||Math.abs(v.y)>.73){e.hidden=true;return}
    e.style.left=(.5+v.x*.5)*innerWidth+'px'
    e.style.top=(.5-v.y*.5)*innerHeight+'px'
    e.hidden=false
    write(e,s.title)
  }
}
