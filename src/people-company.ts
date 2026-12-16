import type {Object3D,Vector3} from 'three'
import type {City,Interaction} from './city'
import type {Body} from './space'
import {towerDoor} from './tower-lift'
import {abs,cos,hypot,max,min,sin,vec} from './math'

export type Greeting='wave'|'watch'|'cheer'|'dance'|'kick'|'five'|'portrait'|'bow'|'phone'|'snap'|'snack'|'shop'
export type Gesture={kind:Greeting,left:number,length:number,focus?:Vector3,contact?:Vector3}

// A walking instruction shares StreetLife's terrain, traffic and neighbour
// solver. Only a real seat or an explicitly posed actor can bypass walking.
export class Company {
  readonly goal=vec()
  readonly focus=vec()
  readonly local=vec()
  root?:Object3D
  // While a companion walks up to a doorway, their mesh still belongs
  // to the old floor. Use the mapped position for camera distance only.
  portal?:Vector3
  footY=0
  footZ=0
  fixed=false
  following=false
  patrol=false
  patrolLevel=0
  patrolIndex=0
  patrolRole=-1
  patrolReadyAt=0
  patrolCar?:Body
  helm?:Object3D
  cruise=0
  seated=false
  blend=1
  speed=3.6
  pinnedSpeed=0
  yaw=0
  turn?:number
  constructor(at:Vector3){
    this.goal.copy(at)
    this.focus.copy(at)
  }
  walk(at:Vector3){
    this.helm=undefined
    this.root=undefined
    this.portal=undefined
    this.footY=0
    this.pinnedSpeed=0
    this.fixed=this.seated=false
    this.blend=1
    this.goal.copy(at)
    this.turn=undefined
  }
}

// Ground checks also reject a walk over a counter or a jump across water.
// Leave enough space under low eaves to fit the standing figure.
export function footing(city:City,x:number,z:number,y:number,lift=.238){
  const g=city.space.ground(x,z,y+lift,undefined,false)
  if(!g.body||g.height<=-3.03||g.height<y-.34||g.body.feature==='rail'||g.body.feature==='prop'||
    g.body.feature==='tree'||g.body.feature==='wall'||g.body.feature==='roof'||
    city.space.obstacle(x,g.height+.21,z,.25,1.42))return
  return g.height
}
function clear(city:City,a:Vector3,b:Vector3){
  const dx=b.x-a.x,dz=b.z-a.z,n=max(1,Math.ceil(hypot(dx,dz)/.31))
  let y=a.y
  for(let i=1;i<=n;i++){
    const floor=footing(city,a.x+dx*i/n,a.z+dz*i/n,y)
    if(floor===undefined)return false
    y=floor
  }
  return abs(y-b.y)<.32
}

// Breadcrumbs preserve the actual corner taken by the player. The trail is
// only sampled while somebody is following, and is shared by the whole party.
export class Footprints{
  private points=Array.from({length:52},()=>vec())
  private count=0
  private index=0
  clear(){this.count=0}
  record(at:Vector3){
    if(this.count){
      const d=this.points[this.index].distanceToSquared(at)
      if(d<.49**2)return
      if(d>5**2)this.clear()
    }
    this.index=(this.index+1)%this.points.length
    this.points[this.index].copy(at)
    this.count=min(this.count+1,this.points.length)
  }
  aim(city:City,from:Vector3,target:Vector3,out:Vector3){
    if(from.distanceToSquared(target)<9**2&&clear(city,from,target))return out.copy(target)
    // Probe forwards from the nearest footprint, cutting only across
    // shortcuts on the same walkable surface. Avoid scanning a lost trail.
    let near=-1,d=9**2
    const n=this.points.length
    for(let i=0;i<this.count;i++){
      const p=this.points[(this.index+n-i)%n],s=from.distanceToSquared(p)
      if(s<d){near=i;d=s}
    }
    if(near<0)return out.copy(target)
    for(let i=max(0,near-8);i<=near;i++){
      const p=this.points[(this.index+n-i)%n]
      if(clear(city,from,p))return out.copy(p)
    }
    return out.copy(target)
  }
}

export function offset(out:Vector3,p:Vector3,yaw:number,side:number,ahead:number){
  const c=cos(yaw),s=sin(yaw)
  return out.set(p.x+side*c+ahead*s,p.y,p.z-side*s+ahead*c)
}

// Unlike the remote shop floors, both sides of a campus doorway share
// terrain and collision bodies. Adjust just the walking goal and let the
// pedestrian solver handle the threshold, pillars and sloping floors.
export class Doorways{
  private readonly doors:Interaction[]
  constructor(city:City){
    this.doors=city.actions?.filter(a=>a.kind==='door'&&a.body&&!towerDoor(a))??[]
  }
  guide(leader:Vector3,goal:Vector3){
    let best=3.5**2,near:Interaction|undefined
    for(const a of this.doors){
      if(!a.open||abs(a.pos.y-leader.y)>.51)continue
      const d=a.pos.distanceToSquared(leader)
      if(d<best){near=a;best=d}
    }
    if(!near)return
    const base=near.pair?near.pos:near.base??near.pos,c=cos(near.yaw),s=sin(near.yaw)
    const x=leader.x-base.x,z=leader.z-base.z
    const front=x*s+z*c,side=x*c-z*s
    if(abs(front)<.24||abs(side)>near.body!.hw*(near.pair?2:1)+.55)return
    const dx=goal.x-base.x,dz=goal.z-base.z,lateral=dx*c-dz*s
    const direction=front>0?1:-1
    if((dx*s+dz*c)*direction>.79)return
    // A stationary leader one stride beyond the opening leaves the
    // rear student on the sill. Stand beside or just beyond the leader.
    const ahead=abs(front)<1.42&&abs(lateral-side)<.64?abs(front)+.94:.9
    offset(goal,base,near.yaw,lateral,ahead*direction)
  }
}
