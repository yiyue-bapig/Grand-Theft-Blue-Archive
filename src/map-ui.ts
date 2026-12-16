import './map-ui.css'
import {ActionPins} from './action-pins'
import {dragAxis} from './inputs'
import {Guide,guideInk,type Destination} from './guide'
import {districts,stations} from './districts'
import type {RunView} from './challenges'
import {leisureSites,type LeisureId} from './leisure-sites'
import {leisureRecord,ticketBalance} from './leisure-records'
import {resource} from './resources'
import type { City } from './city'
import {venueAt,venueDirectory,type Venue} from './venue-plans'
import type { Person,DriverView } from './contracts'
import { bambooIsle,gardenNE,gardenNW,gardenSE,gardenSW,mainland,southQuay,tearoomLand,towerLand,westHill,wharf } from './ground'
import { clamp,cos,damp,hypot,PI,sin,TAU,vec,type Pt,type XZ } from './math'

const number=(n:number)=>String(n+1).padStart(2,'0')
const meters=(n:number)=>Math.round(n*10)/10
const icons={
  close:'M5 5l14 14M5 19L19 5',
  location:'M12 1v4m0 14v4M1 12h4m14 0h4M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4',
  game:'M8 14 4 19Q1 20 2 15L4 8Q5 5 8 5H16Q19 5 20 8L22 15Q23 20 20 19L16 14Z M6 10H10 M8 8V12 M15 11H15.2 M17 9H17.2',
  landmark:'M3 18 9 5l6 13H3ZM13 10l3-6 6 14h-4M2 21h20',
  door:'M4 21V3h14v18M4 3l9 3v15H2m14 0h6M10 12v2',
  fit:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5M8 12h8m-4-4v8',
  plus:'M4 12h16M12 4v16',
  minus:'M4 12h16',
  go:'M3 8l9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5',
  cursor:'M7 3l13 10-6 1-2 7z',
  mouse:'M12 2c-4 0-7 3-7 7v6a7 7 0 0 0 14 0V9c0-4-3-7-7-7ZM12 6v4',
  arrow:'M9 5l7 7-7 7',
  next:'M5 5l7 7-7 7M13 5l7 7-7 7'
}
const icon=(name:keyof typeof icons)=>`<svg viewBox="0 0 24 24" aria-hidden="true" class="cm-icon"><path d="${icons[name]}"/></svg>`
const summit=`<svg class="cm-summit" viewBox="0 0 64 64" aria-hidden="true">
  <path fill="#b0e4ff" d="m5 22 17-7 18 7 16-7 4 32-17 7-20-7L5 54Z"/>
  <path fill="white" d="m7 19 15-6 18 6 16-6 3 31-16 7-20-7-18 7Z"/>
  <path fill="#83dcff" d="m10 21 11-4 .6 24-13 5Z"/>
  <path fill="#38acfa" d="m21 17 18 6 2 24-19.4-6Z"/>
  <path fill="#92e7ff" d="m39 23 14-5 2 24-14 5Z"/>
  <path fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="2 4" d="M13 39q5-12 17-5t20-8"/>
  <path fill="#0b72ce" stroke="#fff" stroke-width="2.3" stroke-linejoin="round" d="M31 35Q18 23 18 17a13 13 0 0 1 26 0q0 7-13 18Z"/>
  <path fill="#fff" d="m31 9 2.3 5.8L39 17l-5.7 2.3L31 25l-2.3-5.7L23 17l5.7-2.2Z"/>
  <path fill="#ffdc51" d="m51 38 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z"/>
</svg>`
const contours=`<svg class="cm-contours" viewBox="0 0 224 134" aria-hidden="true">
  <path fill="#e5f6ff" d="M90 0h134v134H16Z"/>
  <path fill="#fff" d="M165 6h50l-25 43ZM122 46h29l-14 24ZM173 90h43l-21 37Z"/>
  <path fill="#88dfff" d="m111 8 14 24H98Zm70 30 21 36h-42Z"/>
  <path fill="none" stroke="#41bbf9" stroke-width="2" d="M136 16h31l-15 27ZM128 71h36l-18 32Z"/>
  <path fill="#fff" d="m183 38 3 10 10 3-10 3-3 10-3-10-10-3 10-3Z"/>
</svg>`
const facing=`<svg viewBox="-17 -17 34 34" aria-hidden="true"><path d="M0-14 11 11 0 6-11 11Z" fill="#56dbff" stroke="white" stroke-width="2.5" stroke-linejoin="round"/><path d="M0-11 8.5 8 0 4Z" fill="#118bdc"/></svg>`

// The inset uses north up (-Z). Cache the real XZ coastline, bridges and smoothed
// street splines once, then move only the viewport and heading at driving speed.
function cartography(city:City){
  const tile=document.createElement('canvas')
  tile.width=tile.height=1536
  const c=tile.getContext('2d')!
  c.scale(3,3);c.translate(256,256)
  c.lineJoin='round';c.lineCap='round'
  function path(points:XZ[],closed=true){
    c.beginPath()
    points.forEach(([x,z],i)=>i?c.lineTo(x,z):c.moveTo(x,z))
    if(closed)c.closePath()
  }
  const islands=[mainland,southQuay,towerLand,wharf,tearoomLand,westHill,bambooIsle,gardenNW,gardenNE,gardenSW,gardenSE]
  for(const outline of islands){
    path(outline)
    c.strokeStyle='#beeefd78';c.lineWidth=6;c.stroke()
    c.strokeStyle='#f8feff';c.lineWidth=1.3;c.stroke()
    c.fillStyle=outline===westHill||outline===bambooIsle?'#abe4cd':outline===tearoomLand?'#e5e4d9':'#d0ecf3'
    c.fill()
  }
  for(const b of city.space.all){
    // Narrow walkways, docks and roof plans fill the gaps between larger polygons.
    if(!b.solid||b.top<-.3||b.hw*b.hd<1)continue
    let color=''
    if(b.feature==='ground'&&b.top<.65&&b.bottom> -2&&!b.cap)color=b.surface==='wood'?'#f4ddbe':'#e4f4fd'
    if(b.feature==='roof'&&b.hw*b.hd>5)color='#84add0'
    if(!color)continue
    c.save()
    if(b.poly)path(b.poly)
    else{
      c.translate(b.x,b.z);c.rotate(-b.yaw);c.beginPath()
      if(b.radius)c.arc(0,0,b.radius,0,TAU)
      else c.rect(-b.hw,-b.hd,b.hw*2,b.hd*2)
    }
    c.fillStyle=color;c.fill();c.restore()
  }
  for(const b of city.space.all)if(b.feature==='tree'&&b.top>1){
    c.beginPath();c.arc(b.x,b.z,clamp(b.radius*3.7,1.2,3.2),0,TAU)
    c.fillStyle='#57bc98c7';c.fill()
  }
  for(const {g,w,d} of city.interiors){
    c.save();c.translate(g.x,g.z);c.rotate(-g.yaw)
    c.fillStyle='#5987b3';c.fillRect(-w/2,-d/2,w,d)
    c.lineWidth=.65;c.strokeStyle='#e6f7ff';c.strokeRect(-w/2,-d/2,w,d);c.restore()
  }
  for(const v of venueDirectory(city)){
    path(v.footprint.map(([x,,z])=>[x,z]))
    c.fillStyle='#5987b3';c.fill()
    c.lineWidth=.65;c.strokeStyle='#e6f7ff';c.stroke()
  }
  for(const [extra,color] of [[1.9,'#5793c9'],[0,'#ffffff']] as const){
    for(const road of city.roads){
      path(road.points,road.loop)
      c.strokeStyle=color;c.lineWidth=road.width+extra;c.stroke()
    }
  }
  c.setLineDash([2.8,2.6]);c.lineWidth=.55;c.strokeStyle='#70b6df'
  for(const road of city.roads){path(road.points,road.loop);c.stroke()}
  return tile
}

// Keep the original point order and distance test, but only inspect road
// segments whose expanded bounds intersect the player's cell. The roads
// are baked once, at the same time as the inset's coastline.
type RoadSegment={road:City['roads'][number];x:number;z:number;dx:number;dz:number;lengthSq:number}
const roadCell=(x:number,z:number)=>Math.floor(x/24)+1024*Math.floor(z/24)
function roadCells(city:City){
  const cells=new Map<number,RoadSegment[]>()
  for(const road of city.roads){
    const points=road.points,n=points.length,r=road.width*.5+2.5
    for(let i=0;i<n-(road.loop?0:1);i++){
      const [x,z]=points[i],[u,v]=points[(i+1)%n],dx=u-x,dz=v-z
      const segment={road,x,z,dx,dz,lengthSq:dx*dx+dz*dz||1}
      const right=Math.floor((Math.max(x,u)+r)/24),bottom=Math.floor((Math.max(z,v)+r)/24)
      for(let a=Math.floor((Math.min(x,u)-r)/24);a<=right;a++){
        for(let b=Math.floor((Math.min(z,v)-r)/24);b<=bottom;b++){
          const key=a+1024*b,cell=cells.get(key)
          if(cell)cell.push(segment)
          else cells.set(key,[segment])
        }
      }
    }
  }
  return cells
}

// A checkpoint, target or route can be edited in place while the actor
// is still. Snapshot only the geometry that appears on this particular map.
class RouteTrace {
  kind:'guide'|'run'|'none'='none'
  readonly end:Pt=[0,0,0]
  readonly points:Pt[]=[]
  readonly colors:string[]=[]
  capture(run:RunView|null|undefined,guide?:Guide,limit=Infinity,activity?:Pt){
    const kind=run?'run':guide?.goal?'guide':activity?'run':'none'
    const target=run?.target.pos??guide?.goal?.at??activity
    let changed=this.kind!==kind
    this.kind=kind
    if(!target)return changed
    const start=run?run.index:guide?.pathStart??0
    const delivery=run?.course.kind==='delivery'||!run&&kind==='run'
    const count=delivery?1:Math.max(0,Math.min(limit,(run?run.course.points.length:guide!.path.length)-start))
    if(this.copy(this.end,target)||this.points.length!==count)changed=true
    for(let i=0;i<count;i++){
      const p=delivery?target:run?run.course.points[start+i].pos:guide!.path[start+i]
      const color=kind==='run'?'':guideInk[guide!.legs[start+i-1]]??guideInk.foot
      if(this.copy(this.points[i]??=[0,0,0],p))changed=true
      if(this.colors[i]!==color){this.colors[i]=color;changed=true}
    }
    if(this.points.length!==count)this.points.length=this.colors.length=count
    return changed
  }
  private copy(out:Pt,p:Pt){
    if(out[0]===p[0]&&out[1]===p[1]&&out[2]===p[2])return false
    out[0]=p[0];out[1]=p[1];out[2]=p[2]
    return true
  }
}

class RoadMap {
  readonly root=document.createElement('div')
  private readonly canvas=document.createElement('canvas')
  private readonly arrow=document.createElement('div')
  private readonly place=document.createElement('span')
  private tile?:HTMLCanvasElement
  private context?:CanvasRenderingContext2D
  private roads?:ReturnType<typeof roadCells>
  private readonly trace=new RouteTrace()
  private lastTime=0
  private radius=48
  private x=Infinity
  private z=Infinity
  private angle=Infinity
  private pulse=-1
  constructor(private city:City,private signals:ActionPins){
    this.root.className='cm-inset'
    this.root.hidden=true
    this.canvas.width=this.canvas.height=420
    this.arrow.innerHTML=facing
    this.root.append(this.canvas,this.arrow,this.place)
    document.body.append(this.root)
    // Rasterise the road network during spare time after the first frame.
    // Immediate boarding can still populate the same cache synchronously.
    window.requestIdleCallback?.(()=>this.prepare(),{timeout:2200})
  }
  private prepare(){
    this.tile??=cartography(this.city)
    this.roads??=roadCells(this.city)
  }
  update(active:DriverView|null,visible:boolean,run?:RunView|null,walker?:Person,guide?:Guide,activity?:Pt){
    const actor=active??walker
    const now=performance.now(),pins=this.signals
    const moved=actor&&pins.update(now,actor.pos.x,actor.pos.z,actor.pos.y)
    if(!visible||!actor||!active&&!guide?.goal&&!activity&&!pins.needed){
      if(!this.root.hidden)this.root.hidden=true
      return
    }
    const {pos:{x,z},yaw}=actor,speed=active?.speed??walker?.motion.speed??0
    if(this.angle!==yaw){
      this.angle=yaw
      this.arrow.style.transform=`rotate(${PI-yaw}rad)`
    }
    const desired=48+clamp(Math.abs(speed)*2,0,42)
    const radius=this.root.hidden?desired:damp(this.radius,desired,3.5,(now-this.lastTime)*.001)
    const changed=this.trace.capture(run,guide,10,activity)
    const pulse=pins.heat?Math.floor(now/550):-1
    if(!this.root.hidden&&!changed&&!moved&&this.pulse===pulse){
      if(this.trace.kind==='none'){
        if(Math.abs(x-this.x)+Math.abs(z-this.z)<.025&&Math.abs(radius-this.radius)<.03)return
      }else if(x===this.x&&z===this.z&&radius===this.radius){
        // Keep the original per-frame zoom clock even when the image is identical.
        this.lastTime=now
        return
      }
    }
    this.pulse=pulse
    this.lastTime=now;this.x=x;this.z=z;this.radius=radius
    if(this.root.hidden)this.root.hidden=false
    if(!this.tile)this.prepare()
    const c=this.context??=this.canvas.getContext('2d')!
    c.setTransform(2,0,0,2,210,210);c.clearRect(-105,-105,210,210)
    c.save()
    c.beginPath()
    c.roundRect(-95,-95,190,190,18)
    c.strokeStyle='#356b9b9c';c.lineWidth=10;c.stroke()
    c.strokeStyle='#ffffff';c.lineWidth=7;c.stroke()
    c.clip()
    c.fillStyle='#5ab6df';c.fillRect(-95,-95,190,190)
    const k=95/radius
    c.drawImage(this.tile!,-(256+x)*k,-(256+z)*k,512*k,512*k)
    c.fillStyle='#ffffff38'
    for(let n=-2;n<=2;n++){
      c.fillRect(-95,n*36-.35,190,.7);c.fillRect(n*36-.35,-95,.7,190)
    }
    let name='',nearest=Infinity
    for(const spot of this.city.spots){
      const u=spot.pos[0]-x,v=spot.pos[2]-z,d=hypot(u,v)
      if(d<nearest){nearest=d;name=spot.name}
      if(Math.max(Math.abs(u*k),Math.abs(v*k))>88||d*k<16)continue
      c.save();c.translate(u*k,v*k);c.rotate(PI/4)
      c.fillStyle='#137dc7';c.fillRect(-4,-4,8,8)
      c.strokeStyle='#fff';c.lineWidth=1.4;c.strokeRect(-4,-4,8,8)
      c.fillStyle='#fff';c.fillRect(-1.5,-1.5,3,3);c.restore()
    }
    const {kind,points,colors,end}=this.trace
    if(kind==='guide'){
      let px=0,pz=0
      c.lineCap='round';c.lineJoin='round'
      for(let pass=0;pass<2;pass++){
        px=pz=0
        for(let i=0;i<points.length;i++){
          const a=(points[i][0]-x)*k,b=(points[i][2]-z)*k
          // The widest stroke extends 3.2 units beyond its centre line.
          if(!(px>99&&a>99||px< -99&&a< -99||pz>99&&b>99||pz< -99&&b< -99)){
            c.beginPath();c.moveTo(px,pz);c.lineTo(a,b)
            c.strokeStyle=pass?colors[i]:'#1a4679'
            c.lineWidth=pass?3.35:6.4
            c.stroke()
          }
          px=a;pz=b
        }
      }
      const [a,,b]=end
      const m=Math.max(1,Math.abs((a-x)*k)/82,Math.abs((b-z)*k)/82)
      c.save();c.translate((a-x)*k/m,(b-z)*k/m);c.rotate(PI/4)
      c.fillStyle='#7dffdb';c.fillRect(-5,-5,10,10)
      c.strokeStyle='#1e4d79';c.lineWidth=2;c.strokeRect(-5,-5,10,10)
      c.restore()
    }
    if(kind==='run'){
      c.beginPath();c.moveTo(0,0)
      for(const [a,,b] of points)c.lineTo((a-x)*k,(b-z)*k)
      c.strokeStyle='#1f4c71';c.lineWidth=6;c.stroke()
      c.lineWidth=3;c.strokeStyle='#ffe566';c.stroke()
      const [a,,b]=end
      const m=Math.max(1,Math.abs((a-x)*k)/81,Math.abs((b-z)*k)/81)
      c.save();c.translate((a-x)*k/m,(b-z)*k/m);c.rotate(PI/4)
      c.fillStyle='#ffe566';c.fillRect(-5,-5,10,10)
      c.strokeStyle='#1f4c71';c.lineWidth=1.8;c.strokeRect(-5,-5,10,10)
      c.restore()
    }
    pins.inset(c,x,z,actor.pos.y,k,now)
    nearest=Infinity
    const cell=this.roads!.get(roadCell(x,z))
    if(cell)for(const s of cell){
      const u=x-s.x,v=z-s.z
      const t=clamp((u*s.dx+v*s.dz)/s.lengthSq,0,1)
      const d=hypot(u-t*s.dx,v-t*s.dz)
      if(d<nearest&&d<s.road.width*.5+2.5){nearest=d;name=s.road.name}
    }
    c.restore()
    c.beginPath();c.roundRect(-14,-104,28,20,6)
    c.fillStyle='#245082';c.fill()
    c.lineWidth=2;c.strokeStyle='#fff';c.stroke()
    c.fillStyle='#fff';c.textAlign='center';c.font='bold 14px "Segoe UI",sans-serif';c.fillText('N',0,-89)
    if(this.place.textContent!==name)this.place.textContent=name
  }
}

interface Place {
  title:string
  short:string
  pos:Pt
  zone:number
  outline?:Pt[]
  venue?:Venue
  visit?:{id:string;description:string;extra?:LeisureId}
}
type Marker={place:Place;point:XZ;pin:HTMLButtonElement;row:HTMLButtonElement;stem:HTMLElement;tag:HTMLElement}
const planWidth=450,planHeight=450/1.575
const labelOffsets:XZ[]=[[0,-33],[0,33],[0,-47],[0,47],[1,0],[-1,0],[0,-68],[0,68],[1,-38],[-1,-38],[1,38],[-1,38],[0,-103],[0,103]]

/** Fixed high-resolution plates from Studio.draw(..., true). Only the player,
 * destinations, compass and floor plans are dynamic. */
export class CampusMap {
  readonly signals=new ActionPins()
  run:RunView|null=null
  activity?:Pt
  activityLocked=false
  onVisit?:(id:string)=>void
  readonly guide:Guide
  private active:DriverView|null=null
  private readonly routeLayer=document.createElementNS('http://www.w3.org/2000/svg','g')
  private readonly trace=new RouteTrace()
  private routeScale=0
  private readonly route=document.createElementNS('http://www.w3.org/2000/svg','svg')
  private readonly root=document.createElement('section')
  private readonly inset:RoadMap
  private readonly view=document.createElement('div')
  private image=new Image()
  private plate=''
  private loading?:HTMLImageElement
  private readonly position=vec()
  private readonly projection=vec()
  private readonly narrow=window.matchMedia('(max-width:675px),(max-aspect-ratio:9/10)')
  private readonly places:Place[][]
  private mode=0
  private index=0
  private markers:Marker[]=[]
  private zoom=1
  private dx=0
  private dy=0
  private width=0
  private height=0
  private base=1
  private start?:{id:number;x:number;y:number}
  private readonly player=document.createElement('div')
  private readonly footprint=document.createElementNS('http://www.w3.org/2000/svg','svg')
  private readonly outline=document.createElementNS('http://www.w3.org/2000/svg','polygon')
  private el<T extends HTMLElement=HTMLElement>(cls:string){return this.root.querySelector<T>('.cm-'+cls)!}

  constructor(private city:City,private onTravel:(index:number,room?:string)=>void,private onClose:()=>void){
    this.guide=new Guide(city)
    this.inset=new RoadMap(city,this.signals)
    const zones=city.spots.map(({name,label,pos},zone)=>({title:label,short:name,pos,zone}))
    const rooms:Place[]=city.interiors.map(({tag,g,w,d})=>{
      const pos=g.p(0,0,0)
      const outline=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,z])=>g.p(x*w*.5,0,z*d*.5))
      const owner=districts.findIndex(d=>d.rooms.includes(tag))
      return {title:tag,short:tag,pos,zone:owner>=0&&zones[owner]?owner:this.nearest(zones,pos),outline}
    })
    // Each storefront has a street-level destination, even when the room
    // itself is on a separate floor. Never project a staging height here.
    for(const venue of venueDirectory(city)){
      const {tag,door:pos,footprint:outline}=venue
      rooms.push({title:tag,short:tag,pos,zone:this.nearest(zones,pos),outline,venue})
    }
    rooms.sort((a,b)=>a.zone-b.zone||a.pos[1]-b.pos[1])
    const activities:Place[]=[...stations,...leisureSites].map(a=>{
      const extra=leisureSites.find(b=>b.id===a.id)
      return {title:a.title,short:a.title,pos:a.pos,zone:a.zone-1,
        visit:{id:a.id,description:a.description,extra:extra?.id}}
    }).sort((a,b)=>a.zone-b.zone)
    this.places=[zones,rooms,activities]
    const root=this.root
    root.hidden=true
    root.className='cm-map'
    root.setAttribute('role','dialog')
    root.setAttribute('aria-label','学院地图')
    root.innerHTML=`
      <aside class="cm-directory">
        <header class="cm-header">${contours}${summit}<div><small>GTA：山海经 <b>MAP</b></small><h1>漫游地图</h1></div></header>
        <nav class="cm-tabs" aria-label="地点分类">
          <button type="button">${icon('landmark')}<span>地标</span> <small>${String(zones.length).padStart(2,'0')}</small></button>
          <button type="button" ${rooms.length?'':'disabled'}>${icon('door')}<span>室内</span> <small>${String(rooms.length).padStart(2,'0')}</small></button>
          <button type="button">${icon('game')}<span>活动</span> <small>${String(activities.length).padStart(2,'0')}</small></button>
        </nav>
        <div class="cm-list"></div>
        <footer class="cm-detail">
          <div class="cm-zone"></div>
          <div class="cm-selected"></div>
          <div class="cm-about"></div>
          <button type="button" class="cm-activity" hidden></button>
          <div class="cm-coordinates"></div>
          <div class="cm-buttons">
            <button type="button" class="cm-finish"></button>
            <button type="button" class="cm-travel"></button>
          </div>
        </footer>
      </aside>
      <div class="cm-stage">
        <button type="button" class="cm-here" title="定位到我的位置">${icon('location')}我的位置 <small></small></button>
        <button type="button" class="cm-routebar" title="取消导航" hidden><b></b><small></small>${icon('close')}</button>
        <button type="button" class="cm-close" aria-label="关闭地图" title="关闭地图">${icon('close')}</button>
        <div class="cm-tools">
          <button type="button" title="放大" aria-label="放大">${icon('plus')}</button>
          <button type="button" title="全图" aria-label="全图">${icon('fit')}</button>
          <button type="button" title="缩小" aria-label="缩小">${icon('minus')}</button>
        </div>
        <div class="cm-tips">${icon('cursor')}拖动平移 ${icon('mouse')}滚轮缩放　右键标记</div>
        <div class="cm-compass"><span>N</span><i></i></div>
        <div class="cm-ruler"><span></span><i></i></div>
      </div>`
    document.body.append(root)
    this.view.className='cm-view'
    this.image.className='cm-image'
    this.image.alt=''
    this.image.draggable=false
    this.image.onload=()=>{if(!root.hidden)this.layout()}
    this.updatePlate()
    this.player.className='cm-player'
    this.player.innerHTML=facing
    this.player.setAttribute('aria-label','我的位置')
    this.footprint.classList.add('cm-footprint')
    this.footprint.append(this.outline)
    this.route.classList.add('cm-route')
    this.route.append(this.routeLayer,this.signals.layer)
    this.view.append(this.image,this.route,this.footprint,this.player)
    this.el('stage').prepend(this.view)
    this.el('tabs').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{
      if(i===this.mode)return
      this.zoom=1;this.dx=this.dy=0;this.showList(i)
    })
    this.el('close').onclick=()=>this.onClose()
    this.el('activity').onclick=()=>{
      const zone=this.markers[this.index].place.zone
      if(!this.run)this.onVisit?.(stations[zone].id)
    }
    this.el('finish').onclick=()=>{
      if(this.run)return
      const place=this.markers[this.index].place
      const dest=this.destination(place)
      if(this.guide.same(dest)){this.guide.clear();this.select(this.index,false)}
      else {this.guide.setGoal(dest);this.onClose()}
    }
    this.el('routebar').onclick=()=>{
      this.guide.clear();this.select(this.index,false)
    }
    this.el('travel').onclick=()=>{
      const place=this.markers[this.index].place
      if(place.visit){
        if(!this.run)this.onVisit?.(place.visit.id)
        return
      }
      this.onTravel(place.zone,this.mode===1?place.title:undefined)
    }
    this.el('here').onclick=()=>this.focus(this.project(this.position.toArray()))
    this.el('tools').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{
      if(i===1){this.zoom=1;this.dx=this.dy=0;this.layout()}
      else this.scale(i===0?1.4:1/1.4)
    })
    this.view.onwheel=e=>{
      e.preventDefault()
      const b=this.view.getBoundingClientRect()
      this.scale(Math.exp(-clamp(e.deltaY*(e.deltaMode?16:1),-250,250)*.002),e.clientX-b.left,e.clientY-b.top)
    }
    this.view.oncontextmenu=e=>{
      e.preventDefault()
      if(this.run||this.start)return
      const clicked=this.markers.find(({pin})=>pin.contains(e.target as Node))
      const b=this.view.getBoundingClientRect()
      const dest=clicked?this.destination(clicked.place):this.groundPin(e.clientX-b.left,e.clientY-b.top)
      if(!dest)return
      this.guide.setGoal(dest)
      this.guide.update(this.position,this.active,false,false,0)
      this.select(this.index,false)
    }
    this.view.onpointerdown=e=>{
      if(this.start||e.button!==0||!e.isPrimary||(e.target as Element).closest('button'))return
      try{this.view.setPointerCapture(e.pointerId)}catch{return}
      this.start={id:e.pointerId,x:e.clientX,y:e.clientY}
      this.view.classList.add('cm-drag')
    }
    this.view.onpointermove=e=>{
      if(this.start?.id!==e.pointerId)return
      // Pan from the current (possibly zoomed or clamped) map position.
      // Each physical sample is its own anchor after crossing a screen edge.
      const samples=e.getCoalescedEvents?.()
      for(const {clientX:x,clientY:y} of samples?.length?samples:[e]){
        if(!Number.isFinite(x)||!Number.isFinite(y))continue
        this.dx+=dragAxis(x,this.start.x,window.innerWidth)
        this.dy+=dragAxis(y,this.start.y,window.innerHeight)
        this.start.x=x;this.start.y=y
      }
      this.layout()
    }
    const stop=(e:PointerEvent)=>{
      if(this.start?.id===e.pointerId)this.endDrag()
    }
    this.view.onlostpointercapture=this.view.onpointercancel=this.view.onpointerup=stop
    window.addEventListener('blur',()=>this.endDrag())
    new ResizeObserver(()=>{if(!root.hidden)this.resize()}).observe(this.view)
  }

  private destination(place:Place):Destination{
    return {at:[...place.pos],name:place.title}
  }
  // Invert the inclined plan camera, then reproject the terrain twice. A
  // shelf on the tea hill should land on the slope, not on the shore below.
  private groundPin(sx:number,sy:number):Destination|undefined{
    const k=this.base*this.zoom
    const u=(sx-this.width*.5-this.dx)/k,v=(sy-this.height*.5-this.dy)/k
    const [ox,oy]=this.project([0,0,0]),i=this.project([1,0,0]),j=this.project([0,0,1])
    const a=i[0]-ox,b=j[0]-ox,c=i[1]-oy,d=j[1]-oy,det=a*d-b*c
    if(Math.abs(det)<1e-6)return
    let x=0,z=0,y=0
    for(let n=0;n<3;n++){
      const [hx,hy]=this.project([0,y,0])
      x=((u-hx)*d-(v-hy)*b)/det
      z=((v-hy)*a-(u-hx)*c)/det
      if(Math.abs(x)>252||Math.abs(z)>223)return
      let best=-3.1
      for(const t of this.city.space.near(x,z)){
        if(!t.active||!['ground','stairs','platform'].includes(t.feature)||!t.contains(x,z))continue
        const top=t.height(x,z)
        if(top<28&&top>best)best=top
      }
      y=best
    }
    return {at:[x,y,z],name:'我的标记',pin:true}
  }
  updatePlate(){
    const h=this.city.studio.hour
    const name=h<5||h>=19?'night':h<10?'morning':h>=16.85?'dusk':'day'
    if(this.plate===name)return
    this.plate=name
    const src=resource('art/atlas-'+name+'.webp')
    if(!this.image.hasAttribute('src')){
      this.image.src=src
      void this.image.decode().catch(()=>{})
      return
    }
    // Keep the last complete plate visible until the new sky has decoded.
    // Rapid scrubbing of the clock cannot install stale frames out of order.
    const next=this.loading=new Image()
    next.className='cm-image';next.alt='';next.draggable=false;next.src=src
    void next.decode().then(()=>{
      if(this.loading!==next)return
      this.image.replaceWith(next)
      this.image=next;this.loading=undefined
      if(!this.root.hidden)this.layout()
    }).catch(()=>{if(this.loading===next){this.loading=undefined;this.plate=''}})
  }
  open(person:Person){
    this.inset.root.hidden=true
    const v=venueAt(person.pos.x,person.pos.y,person.pos.z)
    if(v)this.position.fromArray(v.door)
    else this.position.copy(person.pos)
    this.guide.update(this.position,this.active,false,!!this.run,0)
    this.root.hidden=false
    this.city.studio.setOrtho(1575,1000)
    this.updatePlate()
    const {night,dusk}=this.city.studio.u
    this.el('stage').style.setProperty('--cm-night',String(clamp(night.value+dusk.value*.4,0,1)))
    this.zoom=1;this.dx=this.dy=0
    this.el('here').querySelector('small')!.textContent=`X ${meters(person.pos.x)}　Z ${meters(person.pos.z)}`
    const origin=this.project([0,0,0])
    const angle=(yaw:number)=>{
      const p=this.project([sin(yaw),0,cos(yaw)])
      return Math.atan2(p[0]-origin[0],origin[1]-p[1])
    }
    this.player.style.transform=`rotate(${angle(person.yaw)}rad)`
    const north=angle(PI)
    this.el('compass').style.transform=`rotate(${north}rad)`
    this.el('compass').querySelector('span')!.style.transform=`rotate(${-north}rad)`
    // The previous opening may have used a different viewport or camera.
    // Lay out the newly selected list just once, after measuring the view.
    this.width=this.height=this.routeScale=0
    this.showList(0)
    this.resize()
  }
  close(){
    this.guide.closeMap()
    this.endDrag()
    this.root.hidden=true
  }
  private endDrag(){
    if(!this.start)return
    const {id}=this.start
    this.start=undefined
    this.view.classList.remove('cm-drag')
    if(this.view.hasPointerCapture(id))this.view.releasePointerCapture(id)
  }
  update(person:Person,active:DriverView|null,visible:boolean,dt=0){
    this.active=active
    if(this.root.hidden){
      const inside=venueAt(person.pos.x,person.pos.y,person.pos.z)
      this.guide.update(active?.pos??person.pos,active,visible,!!this.run||!!inside,dt)
    }
    this.inset.update(active,visible&&this.root.hidden,this.run,person,this.run?undefined:this.guide,this.activity)
  }
  private nearest(places:Place[],[x,y,z]:Pt){
    let best=Infinity,index=0
    places.forEach(({pos},i)=>{
      const d=hypot(x-pos[0],y-pos[1],z-pos[2])
      if(d<best){best=d;index=i}
    })
    return index
  }
  // Camera-space metres are independent of any letterbox padding in the capture.
  private project(p:Pt):XZ{
    const v=this.projection.fromArray(p).applyMatrix4(this.city.studio.planCam.matrixWorldInverse)
    return [v.x,-v.y]
  }
  private resize(){
    const w=this.view.clientWidth,h=this.view.clientHeight
    if(w===this.width&&h===this.height)return
    this.width=w;this.height=h
    this.base=Math.min(w/planWidth,h/planHeight)
    this.layout()
  }
  private scale(factor:number,x=this.width*.5,y=this.height*.5){
    const zoom=clamp(this.zoom*factor,1,5)
    this.dx+=(x-this.width*.5-this.dx)*(1-zoom/this.zoom)
    this.dy+=(y-this.height*.5-this.dy)*(1-zoom/this.zoom)
    if(zoom===1)this.dx=this.dy=0
    this.zoom=zoom;this.layout()
  }
  private focus([x,y]:XZ){
    this.zoom=Math.max(this.zoom,2.15)
    this.dx=-x*this.base*this.zoom;this.dy=-y*this.base*this.zoom
    this.layout()
  }
  private showList(mode:number){
    this.mode=mode
    this.el('tabs').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(mode===i)))
    const list=this.el('list')
    list.replaceChildren()
    this.markers.forEach(m=>m.pin.remove())
    this.markers=this.places[mode].map((place,i)=>{
      const row=document.createElement('button'),pin=document.createElement('button')
      row.type=pin.type='button'
      row.className='cm-entry';pin.className='cm-pin'
      const ordinal=mode===1&&this.places[mode].length<16?icon('door'):number(i)
      if(place.visit){
        row.dataset.visit=pin.dataset.visit=place.visit.id
        if(place.visit.extra&&leisureRecord(place.visit.extra))row.classList.add('cm-done')
      }
      const distance=Math.round(this.position.distanceTo(vec(...place.pos)))
      row.innerHTML=`<b>${ordinal}</b><span></span><small>${distance} m</small>${icon('arrow')}`
      row.querySelector('span')!.textContent=place.title
      pin.innerHTML=`<i></i><span><b>${ordinal}</b><em></em></span>`
      pin.querySelector('em')!.textContent=place.short
      pin.setAttribute('aria-label',place.title)
      row.title=pin.title=place.title
      row.onclick=pin.onclick=()=>this.select(i,true)
      list.append(row);this.view.append(pin)
      return {place,point:this.project(place.pos),pin,row,stem:pin.querySelector('i')!,tag:pin.querySelector('span')!}
    })
    this.select(this.nearest(this.places[mode],this.position.toArray()),false)
  }
  private select(index:number,interactive:boolean){
    const repeat=index===this.index
    this.index=index
    this.markers.forEach(({pin,row},i)=>{
      pin.classList.toggle('cm-active',i===index)
      row.setAttribute('aria-pressed',String(i===index))
    })
    const {place,point,row}=this.markers[index],zone=this.city.spots[place.zone]
    row.scrollIntoView({block:'nearest',inline:'nearest'})
    this.el('zone').textContent=place.venue?'室内   /   '+place.venue.district:'区域  '+number(place.zone)+'   /   '+zone.zone
    this.el('selected').textContent=place.title
    const district=districts[place.zone],g=stations[place.zone]
    const intro=place.visit?.description??place.venue?.hint??(this.mode?district.hint:district.about)
    this.el('about').textContent=intro
    const quick=this.el<HTMLButtonElement>('activity')
    quick.hidden=!!this.run||!this.onVisit||!!place.visit||this.activityLocked
    quick.textContent='◇　'+g.title+(place.zone===0?(this.city.studio.hour>=6&&this.city.studio.hour<9?' · 集体':' · 单练'):'')+'　↗'
    quick.title=district.hint
    this.el('coordinates').innerHTML=place.pos.map((n,i)=>`<span><b>${'XYZ'[i]}</b>${meters(n)}</span>`).join('')
    this.el('travel').innerHTML=`${icon('go')}<span></span>${icon('next')}`
    if(place.visit){
      const rec=place.visit.extra&&leisureRecord(place.visit.extra)
      this.el('coordinates').textContent='校园券 × '+ticketBalance()+
        (rec?'　已玩 '+rec.count+' 次　最高 '+rec.best+' 分':place.visit.extra?'　自由体验':'　限时挑战')
    }
    const travel=this.el<HTMLButtonElement>('travel')
    const mark=this.el<HTMLButtonElement>('finish'),bar=this.el('routebar')
    mark.hidden=!!this.run
    const destination=this.destination(place)
    if(!this.run&&!this.root.hidden)this.guide.prepare(destination)
    const selected=this.guide.same(destination)
    mark.innerHTML=icon(selected?'close':'location')+(selected?'取消':'导航')
    mark.title=selected?'取消导航':'沿路前往'+place.title
    bar.hidden=!this.guide.goal||!!this.run
    if(!bar.hidden){
      bar.querySelector('b')!.textContent=this.guide.goal!.name
      bar.querySelector('small')!.textContent='取消导航'
    }
    travel.disabled=!!this.run||this.activityLocked
    travel.querySelector('span')!.textContent=travel.disabled?'任务进行中':place.visit?'前往活动地点':'快速传送'
    travel.title=this.run?'在 Esc 菜单的任务页放弃或完成当前任务后可传送':place.visit?'前往'+place.title:this.mode?'进入'+place.title:'传送至'+zone.label
    if(this.activityLocked)travel.title='在手机活动页结束当前活动后可传送'
    if(interactive&&(repeat||this.zoom>1.02||this.dx||this.dy))this.focus(point)
    else this.layout()
  }
  private layoutRoute(cx:number,cy:number,k:number){
    const changed=this.trace.capture(this.run,this.guide,Infinity,this.activity)
    const {kind,points:positions,end,colors}=this.trace
    const layer=this.routeLayer
    if(kind==='none'){
      if(changed)layer.replaceChildren()
      return
    }
    // Pan the existing layer as a whole. Reproject only on scale or route
    // changes, or after a new opening updates the player and camera.
    const transform='translate('+cx+' '+cy+')'
    if(layer.getAttribute('transform')!==transform)layer.setAttribute('transform',transform)
    if(!changed&&k===this.routeScale)return
    this.routeScale=k
    const local=(p:Pt):XZ=>{
      const [x,y]=this.project(p)
      return [x*k,y*k]
    }
    const pts=[local(this.position.toArray()),...positions.map(local)]
    const [u,v]=local(end)
    const points=pts.map(p=>p.join(',')).join(' ')
    if(kind==='run'){
      layer.innerHTML='<polyline points="'+points+'" fill="none" stroke="#225277" stroke-width="6"/><polyline points="'+points+'" fill="none" stroke="#ffe566" stroke-width="3" stroke-dasharray="7 3"/><circle cx="'+u+'" cy="'+v+'" r="8" stroke="#23517b" stroke-width="3" fill="#ffe566"/>'
    }else{
      const glow=pts.slice(1).map(([x,y],i)=>'<path d="M'+pts[i].join(' ')+' L'+x+' '+y+'" fill="none" stroke="'+colors[i]+'" stroke-linecap="round" stroke-width="3.3"/>')
      layer.innerHTML='<polyline points="'+points+'" fill="none" stroke="#1a4679" stroke-width="6" stroke-linejoin="round"/>'+glow.join('')+
        '<circle cx="'+u+'" cy="'+v+'" r="10" stroke="#1a4679" stroke-width="3" fill="#7dffdb"/><circle cx="'+u+'" cy="'+v+'" r="4" fill="#1a4679"/>'
    }
  }
  private layout(){
    const {width:w,height:h,zoom}=this
    if(!w||!h||!this.markers.length)return
    const k=this.base*zoom
    // The horizontal axis of the plan camera is level, so its units are true metres.
    const scale=[100,50,25,10,5,2,1].find(n=>n*k<=116)??1
    const ruler=this.el('ruler'),reading=ruler.querySelector('span')!
    if(reading.textContent!==scale+' m')reading.textContent=scale+' m'
    ruler.style.width=scale*k+'px'
    const mx=Math.max(0,(planWidth*k-w)*.5)+w*.065,my=Math.max(0,(planHeight*k-h)*.5)+h*.065
    this.dx=clamp(this.dx,-mx,mx);this.dy=clamp(this.dy,-my,my)
    const cx=w*.5+this.dx,cy=h*.5+this.dy
    const iw=this.image.naturalWidth,ih=this.image.naturalHeight
    if(iw&&ih){
      const s=Math.min(iw/planWidth,ih/planHeight)
      this.image.style.width=iw*k/s+'px';this.image.style.height=ih*k/s+'px'
      this.image.style.left=cx+'px';this.image.style.top=cy+'px'
    }
    const screen=([x,y]:XZ):XZ=>[cx+x*k,cy+y*k]
    this.layoutRoute(cx,cy,k)
    this.signals?.layout(cx,cy,k,p=>this.project(p))
    const [px,py]=screen(this.project(this.position.toArray()))
    this.player.style.left=px+'px';this.player.style.top=py+'px'
    const active=this.markers[this.index]
    const outline=active.place.outline?.map(p=>screen(this.project(p)).join(',')).join(' ')??''
    if(this.outline.getAttribute('points')!==outline)this.outline.setAttribute('points',outline)
    const compact=w<620||this.mode!==0&&this.markers.length>15&&this.zoom<2.12
    this.view.classList.toggle('cm-compact',compact)
    const occupied=[[px,py,38,38],...this.markers.map(m=>[...screen(m.point),12,12])]
    occupied.push([115,45,215,51],[w-38,43,66,56])
    if(this.narrow.matches)occupied.push([w-68,h-32,124,44])
    else occupied.push([w-40,h-85,65,155])
    // Give the active label first choice and keep adjacent floors separately clickable.
    for(let i=-1;i<this.markers.length;i++){
      if(i===this.index)continue
      const m=i<0?active:this.markers[i]
      const [x,y]=screen(m.point)
      const hidden=x<-8||x>w+8||y<-8||y>h+8
      if(m.pin.hidden!==hidden)m.pin.hidden=hidden
      if(hidden)continue
      const labelW=compact&&m!==active?32:Math.min(188,51+15*m.place.short.length)
      const labelH=30
      let u=x,v=y-33,placed=false
      const clear=(a:number,b:number,gap=5)=>{
        for(const [ox,oy,ow,oh] of occupied){
          if(Math.abs(ox-a)<(ow+labelW)*.5+gap&&Math.abs(oy-b)<(oh+labelH)*.5+gap)return false
        }
        return true
      }
      for(const [a,b] of labelOffsets){
        u=clamp(x+a*(labelW*.5+20),labelW*.5+5,w-labelW*.5-5);v=y+b
        if(v<18||v>h-18)continue
        if(clear(u,v)){placed=true;break}
      }
      if(this.mode===1&&!placed){
        // Several port doors can project almost onto one another. When
        // ordinary offsets fail, fan the remaining badges into the nearest
        // free cells without changing the position of any street pin.
        u=clamp(x,labelW/2+5,w-labelW/2-5)
        v=clamp(y-33,18,h-18)
        let best=Infinity
        const left=Math.max(labelW/2+5,x-228),right=Math.min(w-labelW/2-5,x+228)
        for(let b=Math.max(18,y-196);b<=Math.min(h-18,y+196);b+=12){
          for(let a=left;a<=right;a+=12){
            const d=(a-x)**2+(b-y)**2
            if(d>=best||!clear(a,b))continue
            best=d;u=a;v=b;placed=true
          }
        }
        // On phones the remaining slots may sit between grid samples.
        // Try the nearest corners of occupied rectangles, keeping the
        // complete clickable badge inside the viewport without overlap.
        if(!placed&&compact){
          const xs=[labelW/2+5,w-labelW/2-5],ys=[18,h-18]
          for(const [ox,oy,ow,oh] of occupied){
            const halfW=(ow+labelW)*.5+1,halfH=(oh+labelH)*.5+1
            xs.push(ox-halfW,ox+halfW)
            ys.push(oy-halfH,oy+halfH)
          }
          for(const a of xs){
            if(a<xs[0]||a>xs[1])continue
            for(const b of ys){
              if(b<ys[0]||b>ys[1])continue
              const d=(a-x)**2+(b-y)**2
              if(d>=best||!clear(a,b,.9))continue
              best=d;u=a;v=b;placed=true
            }
          }
        }
      }
      const badge=this.mode!==1||placed||m===active
      if(this.mode===1)m.tag.style.visibility=m.stem.style.visibility=badge?'':'hidden'
      if(badge)occupied.push([u,v,labelW,labelH])
      m.pin.style.left=x+'px';m.pin.style.top=y+'px'
      m.tag.style.left=u-x+6+'px';m.tag.style.top=v-y+6+'px'
      m.stem.style.width=hypot(u-x,v-y)+'px'
      m.stem.style.transform=`rotate(${Math.atan2(v-y,u-x)}rad)`
    }
  }
}
