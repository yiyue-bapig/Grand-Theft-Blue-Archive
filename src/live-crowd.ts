import type {Vector3} from 'three'
import type {Campus,Module} from './campus-api'
import type {DriverView} from './contracts'
import type {Pedestrian} from './streetlife'
import {canSee} from './streetlife-scuffle'
import {CrowdFall} from './streetlife-fall'
import {StreetDispatch} from './streetlife-dispatch'
import {openTask} from './task-rules'
import {abs,clamp,cos,hypot,max,min,sin,vec} from './math'

type Event='alert'|'horn'|'crash'|'shock'|'chase'
type Rules={gravity?:number,elastic?:boolean}
const free=(p:Pedestrian)=>!p.company&&!p.guest&&!p.racing&&!p.awayFromSeat&&p.figure.mesh.visible
const direction=vec()

// Short-lived local events only. The ordinary street owns the residents,
// their routes, time of day, traffic contacts and companion reservations.
export class CrowdActions {
  private readonly spare:CrowdFall[]=[]
  private readonly active=new Set<Pedestrian>()
  private simulated=0
  private readonly audience=new Set<Pedestrian>()
  private readonly focus=vec()
  private readonly last=vec()
  private readonly lastHorn=vec()
  private hornRest=0
  private recent=0
  private peak=0
  private nextChase=0
  private gravity=1
  private elastic=false
  private level=0
  enabled=false
  constructor(private h:Campus){}
  private get life(){return this.h.g.life}
  private get space(){return this.h.g.city.space}
  private get street(){return this.h.free||openTask(this.h.task?.id)}
  tick(dt:number){
    const live=this.street&&!!this.h.g.life
    if(!live&&this.enabled)this.reset()
    this.enabled=live
    if(!live)return
    this.recent=max(0,this.recent-dt)
    if(this.hornRest>0)this.hornRest-=dt
    for(const p of this.active){
      if(!p.tumble&&!p.motionLocked)this.active.delete(p)
    }
    for(const p of this.audience){
      if(!p.noticing)this.audience.delete(p)
    }
    if(this.simulated){
      const flags=this.h.call<Rules|undefined>('action:flags')
      const gravity=flags?.gravity??1
      this.gravity=Number.isFinite(gravity)?clamp(gravity,.35,2):1
      this.elastic=!!flags?.elastic
    }
    this.nextChase-=dt
    if(this.nextChase<=0){
      this.level=this.h.call<{level:number}|undefined>('heat:state')?.level??this.h.g.fleet?.stars??0
      this.nextChase=this.level?.68:.34
      if(this.level>0)this.notice(this.h.pos,min(1,.34+.14*this.level),'chase')
    }
  }
  impact(p:Pedestrian,dx:number,dz:number,power:number){
    if(!this.enabled||this.life.mode==='peace'||!free(p)||!p.mobile)return
    this.active.add(p)
    if(!p.down||this.simulated>=8||p.pos.distanceToSquared(this.h.g.city.studio.camera.position)>36**2)return
    const fall=this.spare.pop()??new CrowdFall()
    fall.start(p,dx,dz,power)
    p.tumble=fall
    this.simulated++
  }
  step(p:Pedestrian,dt:number){
    if(!p.tumble)return
    if(!p.down||!this.enabled||!free(p))this.release(p)
    else p.tumble.step(p,this.space,dt,this.gravity,this.elastic)
  }
  release(p:Pedestrian){
    this.active.delete(p)
    if(!p.tumble)return
    p.tumble.finish(p)
    this.spare.push(p.tumble)
    this.simulated--
    p.tumble=undefined
  }
  bump(p:Pedestrian,velocity:Vector3,power:number){
    if(!this.enabled||!this.street||this.life.mode==='peace'||!p||!free(p)||!p.mobile||
       p.engaged||p.leaving||!Number.isFinite(power)||power<.075)return false
    const x=velocity.x,z=velocity.z,d=hypot(x,z)
    if(!(d>.01&&d<1e4))return false
    if(!p.loseBalance(min(1,power),x/d,z/d))return false
    this.h.cue('clothRustle',p.pos,.32+.48*min(1,power))
    return true
  }
  contact(car:DriverView,at:Vector3,strength:number){
    this.notice(at,.41+.59*strength,'crash',car===this.h.g.active)
  }
  // Look towards the near edge of a cabin. Check the last few metres
  // separately so even a passenger at the far window is masked by walls.
  sees(pos:Vector3,at:Vector3,d:number,vehicle=true){
    const edge=vehicle?min(.86,2.52/max(.01,d)):0,dx=pos.x-at.x,dz=pos.z-at.z
    const focus=this.focus.set(at.x+dx*edge,clamp(at.y,pos.y-.64,pos.y+.36),at.z+dz*edge)
    if(!canSee(this.space,pos,focus,d+1))return false
    for(let m=.08;m<edge*d;m+=.23){
      const b=this.space.obstacle(at.x+m*dx/d,focus.y+1.16,at.z+m*dz/d,.083,.21)
      if(b&&b.feature!=='vehicle')return false
    }
    return true
  }
  notice(at:Vector3,power:number,kind:Event,own=false){
    if(!this.enabled||!this.street||!at||!Number.isFinite(at.x+at.y+at.z+power)||power<=.055)return
    const strength=min(1,power),horn=kind==='horn',chase=kind==='chase',happy=kind==='alert'
    const shock=kind==='shock',accident=kind==='crash'&&strength>=.57
    // A cascade may post both a sound and a dozen prop events at the
    // same point. Refresh a crowd once, still honouring physical contact.
    const repeat=!horn&&this.recent>0&&this.last.distanceToSquared(at)<3.8**2&&strength<this.peak+.19
    if(repeat&&!shock&&!chase)return
    // The player horn arrives as both a vehicle cue and a control event.
    // Nearby impatient drivers should not keep a whole block frozen either.
    if(horn){
      if(this.hornRest>0&&this.lastHorn.distanceToSquared(at)<5**2)return
      this.lastHorn.copy(at);this.hornRest=.75
    }else if(!repeat){this.last.copy(at);this.peak=strength;this.recent=.46}
    const range=horn?12:chase?13+2*this.level:6.45+strength*10.5
    let photographers=0,shakes=0
    for(const p of this.life.visiblePeople){
      const follower=p.company?.following&&!p.guest&&!p.company.fixed&&!p.company.portal&&!p.gesture
      if((!free(p)&&!follower)||p.engaged||p.leaving||!shock&&(p.fleeing||p.memory.replying>0))continue
      const pos=p.pos,dx=pos.x-at.x,dz=pos.z-at.z,d2=dx*dx+dz*dz
      if(d2>range*range||abs(pos.y-at.y)>2.35)continue
      const d=Math.sqrt(d2)
      if(!this.sees(pos,at,d,chase||kind==='crash'||horn))continue
      if(follower){
        // Keep walking with the group. Only the eyes and expression respond.
        if(!happy&&!chase&&d<7.5)p.memory.observe(at,horn?.64:1.16)
        continue
      }
      if(shock&&shakes<5&&d<.72+strength*3.65&&abs(pos.y-at.y)<1.33){
        const force=strength*(1-.18*d)
        direction.set(dx,0,dz)
        if(d<.05)direction.set(sin(p.yaw),0,cos(p.yaw))
        if(this.bump(p,direction,force)){shakes++;continue}
      }
      if(repeat&&shock)continue
      if(horn){
        p.yieldToHorn(at,d)
        continue
      }
      const marshal=p.role==='guard'&&(chase||accident&&d<9)
      // Higher-level incidents disperse the crowd around classrooms and
      // group activities; storefront staff remain at their actual posts.
      const busy=p.district==='school'?2.1:p.district==='park'?1.6:p.district==='market'?1.1:0
      const disperse=this.level>2?4.2+(this.level-2)*2+busy:3.6
      const alarm=!happy&&!marshal&&d<(chase?disperse:1.14+strength*(accident?3.7:2.2))
      if(own&&accident&&d<7.8&&this.life.mode!=='peace')p.memory.remember(12)
      if(!alarm&&!marshal&&(p.memory.watch>1.5||p.gesture&&!p.noticing))continue
      const dry=this.life.rain<.3&&p.rainPlan.umbrella<.1
      // One or two nearby students raise a phone. Others pause, point
      // their gaze or step away, keeping the moving lane open.
      const film=dry&&!alarm&&(!chase||this.level<=1&&d>7)&&strength>.38&&d>(accident?6:2.75)&&d<11.4&&
        photographers<2&&p.canFilm&&(photographers===0||p.serial%3===1)
      if(film)photographers++
      p.notice(at,alarm?'yield':marshal?'direct':film?'film':happy?'cheer':'watch',
        chase?1.16:1.96+strength*(accident?3:1.32)+.16*(p.serial%4),happy)
      this.audience.add(p)
      const mate=p.buddy
      if(alarm&&p.fleeing&&mate&&free(mate)&&!mate.engaged&&!mate.fleeing&&
        (mate.atEase&&!mate.gesture||mate.noticing&&mate.memory.focus.distanceToSquared(at)<.1)&&
        canSee(this.space,mate.pos,p.pos,3.8)){
        // Only the actual walking partner reacts. Secondary observers never
        // publish another event or make the rest of the street run away.
        mate.notice(at,'yield',2,false)
        this.audience.add(mate)
      }
    }
  }
  reset(){
    for(const p of this.active){
      this.release(p)
      if(p.motionLocked&&!p.angry){
        p.clearScene(true)
        p.vel.set(0,0,0)
      }
    }
    for(const p of this.audience)p.stopNoticing(true)
    this.audience.clear()
    this.recent=this.hornRest=this.nextChase=this.level=0
    this.gravity=1;this.elastic=false
    this.enabled=false
  }
}

export default function crowd(h:Campus):Module{
  const actions=new CrowdActions(h)
  const street=new StreetDispatch(h,(at,k,kind)=>actions.notice(at,k,kind))
  h.on('ready',()=>{if(h.g.life)h.g.life.reactions=actions})
  h.on('people:fall',(p:Pedestrian,velocity:Vector3,force:number)=>actions.bump(p,velocity,force))
  h.on('world:alert',(at:Vector3,k:number)=>actions.notice(at,k,h.call('action:fallen')?'crash':'alert'))
  h.on('world:shock',(at:Vector3,k:number)=>actions.notice(at,k,'shock'))
  h.on('world:smash',(event:{pos:Vector3,power:number,player:boolean})=>actions.notice(event.pos,event.power,'crash',event.player))
  h.on('action:crash',(at:Vector3,k:number,own:boolean)=>actions.notice(at,k,'crash',own))
  h.on('action:horn',(at:Vector3)=>actions.notice(at,.41,'horn'))
  function reset(){actions.reset();street.reset()}
  return {tick:dt=>{actions.tick(dt);street.update(dt)},leave:reset,reset}
}
