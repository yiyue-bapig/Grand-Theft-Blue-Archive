import type {Vector3} from 'three'
import type {Interaction} from './city'
import {abs,cos,sin,mix,sat,smooth} from './math'

export type DoorGuests=readonly {pos:Vector3}[]

// The world-space doors stay in their own building. Measure distance to
// the closed aperture, not the panel currently hidden in its wall pocket.
export function atSill(a:Interaction,x:number,y:number,z:number,pad=.37){
  const b=a.body
  if(!b||y+1.58<=b.bottom||y>=b.top)return false
  const dx=x-a.pos.x,dz=z-a.pos.z
  const c=a.hinge?cos(a.yaw):b.c,s=a.hinge?sin(a.yaw):b.s
  return abs(dx*s+dz*c)<b.hd+pad&&abs(dx*c-dz*s)<(a.pair?b.hw*2:b.hw)+.26
}
function holds(a:Interaction,p:Vector3,guests:DoorGuests){
  if(atSill(a,p.x,p.y,p.z))return true
  for(const {pos:q} of guests)if(atSill(a,q.x,q.y,q.z,.58))return true
  return false
}
function movePanel(a:Pick<Interaction,'body'|'object'|'to'>,from:Vector3,t:number){
  const b=a.body
  if(b){
    b.x=mix(from.x,a.to.x,t);b.z=mix(from.z,a.to.z,t)
    b.active=t<1
  }
  a.object?.position.lerpVectors(from,a.to,t)
}
type Leaf=NonNullable<Interaction['pair']>
// Rotate around the two jambs. The physics centre travels half a panel
// width from the fixed pin while the mesh origin stays on the pin.
function swing(leaf:Leaf,frame:number,hand:number,angle:number){
  const {body:b,object,base}=leaf
  object.rotation.y=b.yaw=frame-hand*angle
  b.c=cos(b.yaw);b.s=sin(b.yaw)
  b.x=base.x-hand*b.hw*b.c;b.z=base.z+hand*b.hw*b.s
  b.ex=abs(b.c)*b.hw+abs(b.s)*b.hd
  b.ez=abs(b.s)*b.hw+abs(b.c)*b.hd
}
function place(a:Interaction,v:number){
  const f=smooth(0,1,v)
  if(a.hinge&&a.pair){
    const angle=a.hinge*1.536
    const u=v+.167*sin(v*Math.PI)
    swing(a as Leaf,a.yaw,-1,angle*smooth(0,.96,u))
    swing(a.pair,a.yaw,1,angle*smooth(.04,1,u))
  }else{
    movePanel(a,a.base??a.pos,f)
    if(a.pair)movePanel(a.pair,a.pair.base,f)
  }
  a.value=v
}
function clips(a:Interaction,p:Vector3){
  const left=a.body!,right=a.pair!.body
  if(p.y>=left.top||p.y+1.58<=left.bottom)return false
  return left.contains(p.x,p.z,.244)||right.contains(p.x,p.z,.244)
}
function obstructed(a:Interaction,p:Vector3,guests:DoorGuests){
  if(clips(a,p))return true
  for(const guest of guests)if(clips(a,guest.pos))return true
  return false
}
export function pressEntry(a:Interaction,p:Vector3){
  if(a.hinge&&!a.value){
    // Push away from the visitor on either side. Never change the swing
    // direction partway through travel, even when E reverses the motion.
    a.hinge=(p.x-a.pos.x)*sin(a.yaw)+(p.z-a.pos.z)*cos(a.yaw)>=0?1:-1
  }
  a.open=!a.open
  a.time=undefined
}
export function reopenSill(a:Interaction,x:number,y:number,z:number){
  if(atSill(a,x,y,z)){
    a.open=true
    a.time=undefined
    place(a,1)
    return true
  }
  return false
}
export function animateEntry(a:Interaction,dt:number,t:number,p:Vector3,guests:DoorGuests){
  const v=a.value??0
  if(!a.open&&!v)return
  if(a.open){
    if(p.distanceToSquared(a.pos)<36)a.time=undefined
    else if(a.time===undefined)a.time=t
    else if(t-a.time>.85)a.open=false
  }
  if(!a.open&&holds(a,p,guests)){a.open=true;a.time=undefined}
  if(v===(a.open?1:0))return
  if(a.hinge){
    const already=obstructed(a,p,guests)
    place(a,sat(v+dt*(a.open?1.19:-.97)))
    if(!already&&obstructed(a,p,guests)){
      place(a,v)
      a.open=true;a.time=undefined
    }
  }else place(a,sat(v+dt*(a.open?2.28:-1.82)))
}
