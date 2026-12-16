import {Quaternion,Vector3} from 'three'
import type {City} from './city'
import type {Body} from './space'
import type {Campus} from './campus-api'

type Point={x:number,y:number,z:number}
type Part={pos:Point,removed?:boolean}
type Kind=keyof typeof cleanup
// Horizontal distances are deliberate. A trip upstairs, a fly-over or a
// bedroom on a portal floor must not clear the road directly underneath.
const cleanup={
  car:[120,60,4.5],wreck:[120,60,4.5],cycle:[100,60,2.5],fixture:[120,90,5.5],
  loose:[75,45,1.2],fragment:[40,15,1.6]
} as const
type Timer={age:number,next:number,hidden:boolean,sector?:number,large?:boolean}
const distance2=(a:Point,b:Point)=>(a.x-b.x)**2+(a.z-b.z)**2

/**
 * Single policy for the independent vehicle, street and Rapier worlds.
 * Only changed, non-owned objects acquire timers, keyed by the live object
 * (never by a reusable physics handle). No wall clock or background task.
 * The owner performs the actual restore and retires the timer on success.
 */
class StreetRecovery{
  private timers=new WeakMap<object,Timer>()
  private sectors=new Map<number,Set<Timer>>()
  private detached=new WeakMap<object,number>()
  private budget=Infinity
  private local=new Vector3()
  private inverse=new Quaternion()
  private campus?:Campus
  private blocked=false
  // Foot planners can avoid loose scenery, without turning it into a
  // second, immovable collider for tyres, the player or the physics solver.
  readonly footObstacles:Body[]=[]
  constructor(private city:City){}
  begin(h:Campus){
    this.campus=h
    const g=h.g
    this.budget=Number.isFinite(h.time)?16:Infinity
    this.blocked=!!(h.task||h.free===false||g.jobs?.run||g.games?.site||g.leisure?.active||g.joiningActivity||
      g.transferring||h.pos.y>83&&h.call('venue:portal'))
  }
  forget(entity:object){
    const timer=this.timers.get(entity)
    if(!timer)return
    this.timers.delete(entity)
    if(timer.sector===undefined)return
    const group=this.sectors.get(timer.sector)
    if(group?.delete(timer)&&!group.size)this.sectors.delete(timer.sector)
  }
  private schedule(entity:object,kind:Kind,at:Point,seconds:number){
    const timer:Timer={age:0,next:seconds,hidden:false}
    this.timers.set(entity,timer)
    // A pile-up is still one scene, not a set of independently respawning
    // props. Group fixed damage and wrecks within one street block. A
    // travelling car or dozens of fragments cannot promote a small incident.
    if(kind==='wreck'||kind==='fixture'){
      const sector=timer.sector=Math.round(at.x/32)*1024+Math.round(at.z/32)
      let group=this.sectors.get(sector)
      if(!group)this.sectors.set(sector,group=new Set())
      group.add(timer)
      if(group.size>=5)for(const other of group){
        if(!other.large){other.large=true;other.hidden=false;other.next=120}
      }
    }
    return timer
  }
  get viewer(){return this.campus?.pos??this.city.studio.camera.position}
  /** Check with an inflated sphere, including during an in-place camera
   * turn. Use the live transform, not last frame's projection-view matrix. */
  inView(p:Point,radius:number){
    // The driver's rear camera sees a second, very wide cone. Allow for
    // its position near the boot and its downward pitch even on a ramp.
    const game=this.campus?.g,rear=game?.lens?.firstPerson&&game.fleet?.active
    if(rear&&!rear.rig.root.userData.doorless){
      const {x,z,s,c}=rear.body,dx=p.x-x,dz=p.z-z,back=-dx*s-dz*c
      if(back> -radius&&back<510+radius&&Math.abs(dx*c-dz*s)<1.4*back+radius*3&&
        Math.abs(p.y-rear.pos.y)<.72*back+radius+3)return true
    }
    const c=this.city.studio.camera
    if(!c?.isPerspectiveCamera)return false
    const v=this.local.set(p.x,p.y,p.z).sub(c.position).applyQuaternion(this.inverse.copy(c.quaternion).invert())
    const depth=-v.z
    if(depth < -radius||depth>c.far+radius)return false
    const ty=Math.tan(c.fov*Math.PI/360)/c.zoom,tx=ty*c.aspect
    return Math.abs(v.x)<=(depth+radius)*tx+radius&&Math.abs(v.y)<=(depth+radius)*ty+radius
  }
  // A return close to any piece cancels the whole assembly's absence.
  // Delay expensive visibility and free-space probes to the end of the
  // interval. Two clear probes avoid popping during a quick look away.
  ready(entity:object,at:Point,dt:number,kind:Kind,eye:Point,parts?:readonly Part[],paused=false){
    if(!(dt>0))return false
    const [range,seconds,radius]=cleanup[kind]
    const timer=this.timers.get(entity)
    const limit=timer?.large?150**2:range*range
    let nearest=distance2(at,eye)
    if(parts)for(const part of parts)if(!part.removed)nearest=Math.min(nearest,distance2(part.pos,eye))
    if(nearest<limit){
      if(timer?.large&&nearest>=range*range){
        timer.age=0;timer.next=120;timer.hidden=false
        return false
      }
      this.forget(entity)
      return false
    }
    if(this.blocked||paused)return false
    const clock=timer??this.schedule(entity,kind,at,seconds)
    clock.age+=dt
    if(clock.age<clock.next)return false
    clock.next=clock.age+.38
    let hidden=!this.inView(at,radius)
    if(hidden&&parts)for(const piece of parts)if(!piece.removed&&this.inView(piece.pos,radius)){hidden=false;break}
    const canCommit=hidden&&clock.hidden
    clock.hidden=hidden
    if(!canCommit)return false
    // Spread simultaneous collider rebuilds over a few fixed steps.
    if(this.budget<=0){clock.next=clock.age+.048;return false}
    this.budget-=kind==='fragment'?1:3
    return true
  }
  /** For reintroducing a body at a different location. Keep the new
   * location out of view too, and don't pop up just behind the camera. */
  canPlace(at:Point,eye:Point,radius:number){
    return !this.blocked&&distance2(at,eye)>(24+radius)**2&&!this.inView(at,radius)
  }
  stillHidden(entity:object,at:Point,parts:readonly Part[]){
    return !this.blocked&&this.timers.get(entity)?.hidden&&!this.inView(at,5.5)&&
      !parts.some(o=>!o.removed&&this.inView(o.pos,5.5))
  }
  /** Dynamic bodies other than Space solids, e.g. a standing passenger,
   * a detached lamp or someone's cargo, can still occupy a free bay. */
  occupied(x:number,y:number,z:number,w:number,height:number,ignore?:object,depth?:number,yaw=0,vacating?:ReadonlySet<Body>){
    const people=this.campus?.g.life?.positions,loose=this.campus?.g.life?.objects
    const s=Math.sin(yaw),c=Math.cos(yaw),d=depth??w
    // Use the whole rectangle in a parking bay. A kerbside parcel outside
    // the doors must not reserve the entire circumscribed circle forever.
    const overlaps=(p:Point,r:number)=>{
      const a=x-p.x,b=z-p.z
      if(depth===undefined)return a*a+b*b<(w+r)**2
      const u=Math.max(0,Math.abs(a*c-b*s)-w),v=Math.max(0,Math.abs(a*s+b*c)-d)
      return u*u+v*v<r*r
    }
    if(people)for(const p of people){
      if(p.y<y+height&&p.y+1.57>y&&overlaps(p,.31))return true
    }
    if(loose)for(const o of loose){
      if(o!==ignore&&o.pos.y<y+height&&o.pos.y+.66>y&&overlaps(o.pos,o.radius))return true
    }
    for(const b of this.footObstacles){
      if(b===ignore||!b.active||b.bottom>=y+height||b.top<=y||vacating?.has(b))continue
      if(depth===undefined){
        if(b.contains(x,z,w))return true
        continue
      }
      const a=x-b.x,k=z-b.z,along=Math.abs(c*b.c+s*b.s),across=Math.abs(c*b.s-s*b.c)
      if(Math.abs(a*c-k*s)<w+along*b.hw+across*b.hd&&Math.abs(a*s+k*c)<d+along*b.hd+across*b.hw&&
        Math.abs(a*b.c-k*b.s)<b.hw+along*w+across*d&&Math.abs(a*b.s+k*b.c)<b.hd+along*d+across*w)return true
    }
    return false
  }
  panel(car:object,add:boolean){
    const count=(this.detached.get(car)??0)+(add?1:-1)
    if(count>0)this.detached.set(car,count)
    else this.detached.delete(car)
  }
  retained(car:object){
    // Someone can be examining a dropped panel long after the car that
    // shed it has driven away. Keep that part's own visibility protection.
    return this.detached.has(car)||!!this.campus?.call<readonly unknown[]>('object:cargo',car)?.length
  }
}
const worlds=new WeakMap<City,StreetRecovery>()
export function recoveryFor(city:City){
  let policy=worlds.get(city)
  if(!policy)worlds.set(city,policy=new StreetRecovery(city))
  return policy
}
