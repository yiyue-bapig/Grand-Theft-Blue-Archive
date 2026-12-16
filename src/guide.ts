import type {Vector3} from 'three'
import type {City} from './city'
import type {DriverView} from './contracts'
import {vec,hypot,clamp,type Pt} from './math'
import {GuidePath} from './guide-path'
import './guide.css'

export type Leg='foot'|'car'|'boat'|'lift'|'swim'
export type Destination={at:Pt;name:string;pin?:boolean}
export const guideInk:Record<Leg,string>={car:'#ffe136',boat:'#8ae4ff',swim:'#68e7ff',foot:'#65f3c4',lift:'#f8acff'}
const legNames={car:'驾驶',boat:'水上',swim:'过水',foot:'步行',lift:'换层'}
const icon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3 21 21 12 16 3 21Z"/></svg>'
function pathType(ride:DriverView|null){
  return !ride||ride.kind==='cycle'?'foot':ride.kind==='boat'?'boat':'car'
}
function fmt(m:number){
  if(m>999)return (m*.001).toFixed(1)+' km'
  return Math.max(1,Math.ceil(m))+' m'
}
const write=(el:Element,str:string)=>{if(str!==el.textContent)el.textContent=str}
export class Guide {
  goal?:Destination
  path:Pt[]=[]
  legs:Leg[]=[]
  note=''
  metres=0
  private plan?:GuidePath
  private pending=0
  private at=vec()
  private lastAt=vec()
  private nextPoint=vec()
  private mark=vec()
  private look=vec()
  private mode:'foot'|'car'|'boat'='foot'
  private idx=1
  private pathLeft=0
  private info=document.createElement('div')
  private beacon=document.createElement('div')
  private label:HTMLElement
  private caption:HTMLElement
  private remaining:HTMLElement
  private action:HTMLElement
  private arrow:HTMLElement
  private lastRun=false
  private shown=false
  private signal=''
  private left=''
  private top=''
  private turn=''
  private delayed=0
  private complete=false
  onArrive?:(name:string)=>void
  constructor(private city:City){
    this.info.className='walk-guide'
    this.info.innerHTML='<div>'+icon+'<b></b><span></span></div><small></small>'
    this.info.hidden=true
    this.beacon.className='walk-marker'
    this.beacon.innerHTML='<div><i></i><u></u></div><span></span>'
    this.beacon.hidden=true
    this.label=this.info.querySelector('b')!
    this.caption=this.info.querySelector('small')!
    this.remaining=this.info.querySelector('span')!
    this.action=this.beacon.querySelector('span')!
    this.arrow=this.beacon.querySelector('div')!
    document.body.append(this.info,this.beacon)
  }
  prepare(dest:Destination){
    if(this.pending)window.cancelIdleCallback(this.pending)
    this.pending=0
    if(this.same(dest)||!window.requestIdleCallback||typeof Worker==='undefined')return
    this.pending=window.requestIdleCallback(()=>{
      this.pending=0
      this.plan??=new GuidePath(this.city)
      this.plan.prepare(dest.at)
    })
  }
  closeMap(){
    if(this.pending)window.cancelIdleCallback(this.pending)
    this.pending=0
    this.plan?.close()
  }
  same(dest:Destination){
    const goal=this.goal
    return !!goal&&dest.name===goal.name&&dest.at.every((v,i)=>Math.abs(goal.at[i]-v)<.1)
  }
  setGoal(dest?:Destination){
    this.goal=dest
    this.path=[];this.legs=[];this.idx=1;this.delayed=0;this.complete=false
    this.note='';this.metres=0;this.visible(false)
  }
  clear(){
    this.setGoal()
  }
  restore(v:unknown){
    const g=v as Destination
    if(!g||!Array.isArray(g.at)||g.at.length!==3||!g.at.every(Number.isFinite)||
      Math.abs(g.at[0])>270||Math.abs(g.at[2])>243||Math.abs(g.at[1])>148||
      typeof g.name!=='string'||!g.name||g.name.length>28){this.clear();return}
    this.setGoal({at:[...g.at],name:g.name,pin:g.pin===true})
  }
  private visible(show:boolean,marker=show){
    if(!this.shown&&!show)return
    if(this.shown!==show){
      this.info.hidden=!show
      this.shown=show
      // Reapply the marker when returning from the map or a paused route.
      this.signal=this.left=this.top=''
      this.turn=this.arrow.style.transform
    }
    if(this.beacon.hidden===marker)this.beacon.hidden=!marker
  }
  private solve(p:Vector3,mode:'foot'|'boat'|'car'){
    if(!this.goal)return
    this.plan??=new GuidePath(this.city)
    this.path=this.plan.solve(p,this.goal.at,mode)
    this.legs=this.plan.legs.slice()
    this.note=this.plan.note
    this.mode=mode;this.idx=1
    this.complete=this.plan.complete
    if(!this.path.length)this.path=[p.toArray()]
    this.lastAt.copy(p)
    this.delayed=.29
    this.measure()
  }
  private measure(){
    this.pathLeft=0
    for(let i=this.idx+1;i<this.path.length;i++){
      const a=this.path[i-1],b=this.path[i]
      this.pathLeft+=hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
    }
  }
  // Used by the full-size map and the driving inset. Truncate passed junctions.
  // The inset can traverse the live arrays without allocating their tails.
  get pathStart(){return this.idx}
  get points(){return this.path.slice(this.idx)}
  get ways(){return this.legs.slice(this.idx-1)}
  update(p:Vector3,ride:DriverView|null,display:boolean,paused:boolean,dt:number){
    const goal=this.goal
    if(!goal||paused){this.visible(false);this.lastRun=paused;return}
    const mode=pathType(ride)
    this.delayed-=dt
    const end=this.at.fromArray(goal.at)
    const d2=hypot(p.x-end.x,p.z-end.z),dy=Math.abs(p.y-end.y)
    if(d2<(ride?4.4:1.96)&&dy<2.35){
      this.onArrive?.(goal.name);this.clear();return
    }
    const moved=p.distanceToSquared(this.lastAt)
    if(!this.path.length||this.mode!==mode||this.lastRun||
        (this.delayed<=0&&moved>(ride?45:18.5))||moved>48**2)
      this.solve(p,mode)
    this.lastRun=false
    const far=this.path.length-1
    const next=this.nextPoint.fromArray(this.path[this.idx]??goal.at)
    const radius=ride&&ride.kind!=='cycle'?Math.min(6,3+Math.abs(ride.speed)*.095):1.67
    while(this.idx<far&&next.distanceToSquared(p)<radius*radius){
      this.idx++;this.measure();next.fromArray(this.path[this.idx])
    }
    const distance=next.distanceTo(p)
    this.metres=this.pathLeft+distance
    const marker=this.complete||(this.path.length>=2&&(this.idx!==far||distance>=radius))
    this.visible(display,display&&marker)
    if(!display)return
    const way=this.legs[this.idx-1]??mode,signal=guideInk[way]??guideInk.foot
    if(this.signal!==signal){
      this.signal=signal
      this.info.style.setProperty('--nav-ink',signal)
      this.beacon.style.setProperty('--nav-ink',signal)
    }
    write(this.label,goal.name)
    write(this.remaining,this.complete?fmt(this.metres):'直距 '+fmt(d2))
    const text=this.note||((ride?.kind==='cycle'&&way==='foot'?'骑行':ride&&way==='foot'?'下车后步行':legNames[way])+'　·　M 查看地图')
    write(this.caption,text)
    if(!marker)return
    const cam=this.city.studio.camera
    this.mark.copy(next);this.mark.y+=this.idx===far?1.62:1
    this.look.copy(this.mark).applyMatrix4(cam.matrixWorldInverse)
    this.mark.project(cam)
    const front=this.look.z<-.05
    let x=this.mark.x,y=-this.mark.y
    const edge=!front||Math.abs(x)>.84||Math.abs(y)>.66
    if(!front){x=Math.sign(this.look.x||1);y=clamp(-this.look.y/(Math.abs(this.look.z)+1),-.34,.5)}
    const s=Math.max(1,Math.abs(x)/.84,Math.abs(y)/.66)
    x=clamp(x/s,-.84,.84);y=clamp(y/s,-.66,.66)
    if(x<-.49&&y>.35)y=.28
    if(x<-.5&&y<-.49)y=-.42
    if(!Number.isFinite(x+y)){x=0;y=-.6}
    const left=((x+1)*50).toFixed(2)+'%',top=((y+1)*50).toFixed(2)+'%'
    if(this.left!==left)this.beacon.style.left=this.left=left
    if(this.top!==top)this.beacon.style.top=this.top=top
    this.beacon.classList.toggle('guide-edge',edge)
    this.beacon.classList.toggle('guide-end',this.idx===far)
    const turn=edge?'rotate('+Math.atan2(x*innerWidth,-y*innerHeight)+'rad)':''
    if(this.turn!==turn)this.arrow.style.transform=this.turn=turn
    write(this.action,fmt(distance))
  }
}
