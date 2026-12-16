import type {City} from './city'
import type {Input} from './inputs'
import type {Walker} from './walker'
import type {GameCue} from './contracts'
import type {Lens} from './lens'
import type {Kisaki} from './kisaki'
import {activitySpan} from './kisaki-activity'
import {angle,clamp,cos,hypot,mix,sin,smooth,vec,type Pt} from './math'
import {WATER} from './render'
import {canColors} from './leisure-market'
import {leisureRecord} from './leisure-records'
import {startRound,type LeisureRound} from './leisure-rounds'
import {buildPlaces} from './leisure-places'
import {LeisureHud} from './leisure-hud'
import type {LeisureSite} from './leisure-sites'
import type {Pad} from './leisure-round'
import type {FoodKind} from './kitchen-recipes'
export {leisureSites,type LeisureSite} from './leisure-sites'

const framing:Record<LeisureSite['id'],[number,number,number]>={
  feed:[-.381,.612,3.54],kick:[-.326,.291,3.54],fish:[-.423,.829,4.14],skip:[-.351,.729,3.94],
  food:[-.824,.275,2.76],goods:[-.904,.218,2.496],bell:[-.846,.17,3.22],paint:[-.97,.171,2.38],
  chime:[-.756,.126,3.06],prism:[-.84,.256,2.72],tea:[-.967,.294,2.67],
  vend:[-.773,.218,3.23],claw:[-.798,.227,3.27],view:[-.982,.123,2.59]
}
type Place=ReturnType<typeof buildPlaces>[number]
type Approach={from:Pt;yaw:number;elapsed:number;duration:number;distance:number}
export class Leisure{
  readonly places:Place[]
  private hud:LeisureHud
  private near?:LeisureSite
  private offered?:Place
  private current?:Place
  private approach?:Approach
  private walker?:Walker
  private time=0
  private pauseHold=false
  private held=false
  private impact=vec()
  round?:LeisureRound
  onConsume?:(kind:FoodKind)=>number
  prompt=''
  get site(){return this.current?.site}
  get active(){return !!this.current}
  constructor(private city:City,private actor:Kisaki,private input:Input,private cue:GameCue,private lens:Lens){
    this.places=buildPlaces(city,actor)
    this.hud=new LeisureHud(input,city.studio.camera)
  }
  // Reject a shortcut through shop counters, railings or a different storey.
  private reachable(w:Walker,site:LeisureSite,dist:number){
    const [x,y,z]=site.pos,p=w.pos
    for(let i=1,n=Math.max(1,Math.ceil(dist/.16));i<=n;i++){
      const u=mix(p.x,x,i/n),v=mix(p.z,z,i/n)
      const h=this.city.space.ground(u,v,y+.31).height
      if(Math.abs(h-y)>.29||this.city.space.obstacle(u,h+.073,v,.212,1.51))return false
    }
    return true
  }
  prepare(_dt:number,t:number,w:Walker,walk:boolean){
    this.time=t
    this.prompt=''
    this.offered=this.near=undefined
    let closest=13
    const p=w.pos
    for(const place of this.places){
      const {site:s,root}=place
      const [x,y,z]=s.pos
      const d=hypot(x-p.x,y-p.y,z-p.z)
      root.visible=d<93||this.lens.photo
      if(d<41&&place!==this.current)place.animate(null,t)
      if(!walk||this.active||d>=closest||Math.abs(p.y-y)>2.25)continue
      closest=d
      this.near=s
      if(d<=s.radius&&Math.abs(p.y-y)<.29&&this.reachable(w,s,d)){
        this.offered=place
        this.prompt=s.title
      }
    }
  }
  use(w:Walker,t:number){
    const offer=this.offered
    if(!offer||this.active)return false
    this.time=t;this.walker=w
    this.current=offer;this.near=this.offered=undefined
    this.prompt=w.prompt=w.promptKey=''
    const s=offer.site,dist=w.pos.distanceTo(offer.root.position)
    this.approach={from:w.pos.toArray(),yaw:w.yaw,elapsed:0,duration:Math.max(.126,dist/3.11),distance:dist}
    w.vel.set(0,0,0)
    this.input.clear()
    return true
  }
  private cueRound=(name:string,level=1)=>{
    const r=this.round,s=this.site
    if(s&&name==='leisure:splash'&&(r?.id==='fish'||r?.id==='skip')){
      const reach=r.id==='skip'?r.z:r.distance
      const side=r.id==='skip'?-.14:-.118
      const x=s.pos[0]+cos(s.yaw)*side+sin(s.yaw)*reach
      const z=s.pos[2]-sin(s.yaw)*side+cos(s.yaw)*reach
      this.city.studio.splash(x,z,.46*level)
      this.cue(name,this.impact.set(x,WATER,z),level)
    }else this.cue(name,this.walker?.pos,level)
  }
  private begin(){
    const s=this.current!.site
    const count=leisureRecord(s.id)?.count??0
    this.round=startRound(s.id,this.cueRound,count)
    this.actor.activity=''
    this.actor.activityCan=0
    this.held=this.pauseHold=false
    const [offset,pitch,radius]=framing[s.id]
    this.lens.setLeisure(s.yaw+offset,pitch,radius)
    this.cueRound('play:flip',.64)
  }
  private pad():Pad{
    const h=this.input
    const axis=(down:Input['down'],a:string,b:string)=>Number(down(a)||down(b))
    return {
      x:axis(h.down,'ArrowRight','KeyD')-axis(h.down,'ArrowLeft','KeyA'),
      y:axis(h.down,'ArrowUp','KeyW')-axis(h.down,'ArrowDown','KeyS'),
      dx:axis(h.tap,'ArrowRight','KeyD')-axis(h.tap,'ArrowLeft','KeyA'),
      dy:axis(h.tap,'ArrowUp','KeyW')-axis(h.tap,'ArrowDown','KeyS'),
      ok:h.tap('Space')||h.tap('Enter'),held:h.down('Space')||h.down('Enter'),aux:h.tap('KeyQ')
    }
  }
  step(dt:number,t:number,w:Walker){
    const current=this.current
    if(!current)return
    this.time=t
    if(this.input.tap('KeyE')){this.stop();return}
    const s=current.site
    if(this.approach){
      const a=this.approach
      const u=clamp((a.elapsed+=dt)/a.duration,0,1)
      const [x,y,z]=a.from,[i,j,k]=s.pos
      w.pos.set(mix(x,i,u),mix(y,j,u),mix(z,k,u))
      w.yaw=a.yaw+angle(s.yaw-a.yaw)*smooth(0,.85,u)
      const speed=a.distance/a.duration
      w.motion={state:speed>.3?'move':'idle',yaw:w.yaw,dt,time:t,speed,stride:speed,vy:0}
      if(u<1)return
      this.approach=undefined
      w.teleport(...s.pos,s.yaw)
      this.begin()
    }
    const p=this.pad()
    if(this.pauseHold&&!p.held)return
    this.pauseHold=false;this.held=p.held
    if(this.round?.finished&&this.round.endAge>=.29&&p.ok){
      this.begin();p.ok=p.held=false
    }
    const r=this.round!
    const wasPose=r.pose,finished=r.finished
    r.step(dt,p)
    // A round publishes its ticket receipt only on completion. Never heal on
    // a preview, an early exit, or subsequent frames of the results screen.
    if(!finished&&r.finished){
      const meal=r.id==='tea'?'tea':r.id==='vend'||r.id==='food'?
        (!r.trial&&r.finished.delta===-r.price?r.drink?'drink':'meal':null):null
      const gained=meal&&this.onConsume?.(meal)
      if(gained)r.tip+='　生命 +'+gained
    }
    if(r.id==='view'&&!r.finished){
      if(!this.lens.firstPerson)this.lens.toggleEye()
      this.lens.yaw=s.yaw-r.x;this.lens.pitch=-r.y
    }else if(r.id==='view'&&!finished){
      this.lens.setLeisure(s.yaw-1.175,.119,2.65)
    }else if(r.pose!==wasPose&&(r.pose==='sip'||r.pose==='sample')){
      this.lens.setLeisure(s.yaw-1.514,.092,1.731)
    }
    this.actor.activity=r.pose&&r.poseTime<activitySpan[r.pose]?r.pose:''
    this.actor.activityTime=r.poseTime
    this.actor.activityCan=r.id==='vend'?canColors[r.choice]:0
    current.animate(r,t)
  }
  show(live:boolean,visible:boolean){
    // switchTo() clears the physical keyboard. Never release a charged shot
    // as a side-effect of opening the pause menu.
    const r=this.round
    if(this.lens.photo)for(const place of this.places)place.root.visible=true
    if(!live&&r&&this.held&&r.phase===1&&['kick','paint','skip','tea'].includes(r.id))this.pauseHold=true
    this.hud.present(live&&visible?r:undefined,this.site,this.pauseHold)
    this.hud.guide(live&&visible&&!this.prompt&&!this.active?this.near:undefined)
  }
  stop(){
    if(!this.current)return
    this.current.animate(null,this.time)
    const w=this.walker
    if(this.approach&&w)w.teleport(w.pos.x,w.pos.y,w.pos.z,w.yaw)
    this.actor.activity='';this.actor.activityTime=this.actor.activityCan=0
    this.lens.endLeisure()
    this.current=this.offered=this.near=undefined
    this.approach=this.round=this.walker=undefined
    this.prompt=''
    this.held=this.pauseHold=false
    this.input.clear()
    this.show(false,false)
  }
}
