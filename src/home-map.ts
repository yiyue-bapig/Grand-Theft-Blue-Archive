import {halfW,halfD,furniture,palettes,snap,type Piece,type Point} from './home-plan'

const w=11.5,d=6
const percent=(value:number)=>value*100+'%'
const color=(value:number)=>'#'+value.toString(16).padStart(6,'0')
// The drawing uses the same local coordinates and quarter turns as the
// collision map. Buttons and nudge controls also work without a pointer.
export function floorPlan(items:Piece[],selected:number,player:Point|undefined,
  select:(index:number)=>void,move:(index:number,x:number,z:number)=>void){
  const base=document.createElement('div')
  base.setAttribute('aria-label','休息室布置区，入口在下方')
  base.style.cssText='position:relative;width:100%;aspect-ratio:11.5/6;overflow:hidden;border:1px solid #7caacc;border-radius:10px;box-sizing:border-box;user-select:none;cursor:crosshair;background-color:#eaf6ff;background-image:linear-gradient(#b7d6ec70 1px,transparent 1px),linear-gradient(90deg,#b7d6ec70 1px,transparent 1px);background-size:2.173913% 4.166667%'
  const point=(e:MouseEvent)=>{
    const r=base.getBoundingClientRect()
    return {x:w*((e.clientX-r.left)/r.width-.5),z:d*(e.clientY-r.top)/r.height-5}
  }
  const place=(el:HTMLElement,x:number,z:number)=>{
    el.style.left=percent(.5+x/w)
    el.style.top=percent((z+5)/d)
  }
  const aisle=document.createElement('div')
  aisle.style.cssText='position:absolute;inset:0 43.75%;display:grid;place-content:center;pointer-events:none;background:#ffffffb0;color:#396b8e;font-size:11px;font-weight:600;writing-mode:vertical-lr;letter-spacing:4px'
  aisle.textContent='过道'
  base.append(aisle)
  base.onclick=e=>{
    if(e.target!==base)return
    const q=point(e)
    move(selected,snap(q.x),snap(q.z))
  }
  items.forEach((p,i)=>{
    if(!p.placed)return
    const selectedHere=selected===i,rug=p.kind==='rug'
    const el=document.createElement('button')
    el.type='button'
    const label=(i+1)+' · '+furniture[p.kind].name
    el.title=label
    el.setAttribute('aria-label',label)
    el.setAttribute('aria-pressed',String(selectedHere))
    const paint=palettes[p.style]
    const tone=selectedHere?'#066dbe':color(paint.accent)
    el.style.cssText='position:absolute;box-sizing:border-box;border-radius:5px;margin:0;padding:0;touch-action:none;display:grid;place-content:center;min-width:0;min-height:0;white-space:nowrap;line-height:1;transform:translate(-50%,-50%);font-size:11px;font-weight:750;cursor:grab;'+
      'color:'+(rug?tone:'#fff')+';background:'+(rug?color(paint.cloth)+'66':tone)+';border:'+(rug?'1px dashed '+tone:'1px solid #ffffffa8')+';z-index:'+(rug?1:selectedHere?4:2)
    el.style.height=percent(2*halfD(p)/d)
    el.style.width=percent(2*halfW(p)/w)
    if(selectedHere)el.style.boxShadow='0 0 0 2px #ffb327,0 1px 5px #0c35424d'
    el.textContent=String(i+1)
    if(!rug)el.style.setProperty(['border-bottom','border-right','border-top','border-left'][p.turn],'3px solid '+color(paint.cloth))
    place(el,p.x,p.z)
    let from:Point|undefined,dragged=false
    el.onclick=e=>{e.stopPropagation();if(!dragged)select(i)}
    el.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return
      dragged=false
      from=point(e)
      el.setPointerCapture(e.pointerId)
    }
    el.onpointermove=e=>{
      if(!from||!el.hasPointerCapture(e.pointerId))return
      const q=point(e)
      if(!dragged&&Math.abs(q.x-from.x)+Math.abs(q.z-from.z)<.17)return
      dragged=true
      place(el,snap(p.x+q.x-from.x),snap(p.z+q.z-from.z))
    }
    el.onpointerup=e=>{
      if(!from)return
      const a=from
      from=undefined
      if(!dragged)return
      const q=point(e)
      place(el,p.x,p.z)
      move(i,snap(p.x+q.x-a.x),snap(p.z+q.z-a.z))
    }
    el.onpointercancel=()=>{from=undefined;place(el,p.x,p.z)}
    base.append(el)
  })
  if(player&&Math.abs(player.x)<w/2&&player.z>=-5&&player.z<=1){
    const here=document.createElement('div')
    here.textContent='你'
    here.style.cssText='position:absolute;pointer-events:none;background:#fff;color:#05519d;padding:3px;font-size:11px;border:1px solid #0086e8;border-radius:50%;z-index:5;transform:translate(-50%,-50%)'
    place(here,player.x,player.z)
    base.append(here)
  }
  return base
}
