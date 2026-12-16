import {Raycaster, type Intersection, type Object3D, type Vector3} from 'three'
import type {CabinTarget, Combatant} from './contracts'
import type {Space} from './space'
import {abs,clamp,hypot,max,min,vec} from './math'

// The seat stays in the pedestrian layer. A cabin occupant shares the car's
// transform, but never its health, silhouette or lifetime.
export function canTouchSeated(space:Space,from:Vector3,target:Combatant,range:number){
  const b=target.cabin,p=target.pos
  if(target.live===false||target.down||target.hp<=0||b&&!b.active)return false
  const dx=p.x-from.x,dz=p.z-from.z,dy=p.y-from.y
  const d=hypot(dx,dz)
  if(!(d<=range+(b?.135:.045))||abs(dy)>(b?.86:.68))return false
  if(b){
    // Only grant a nearby, occupied opening. Never reach across a whole
    // car, through its flat ends, or into an empty seat.
    const x=(from.x-b.x)*b.c-(from.z-b.z)*b.s
    const seated=(p.x-b.x)*b.c-(p.z-b.z)*b.s
    if((target.seatedWeight??1)>.32&&(abs(x)<b.hw-.08||x*seated<0))return false
  }
  const n=Math.max(3,Math.ceil(d/.103))
  for(let j=1;j<n;j++){
    const u=j/n,y=from.y+dy*u+(b?.914:.79)
    if(space.obstacle(from.x+dx*u,y,from.z+dz*u,.077,.36,b))return false
  }
  return true
}

const delta=vec(),contact=vec(),fallback=vec(),sample=vec()
const query=new Raycaster(),hits:Intersection[]=[]
const panels=new WeakMap<Object3D,Object3D[]>()
// Use opaque scene geometry in place of the coarse vehicle physics box
// only after the view overlaps the seat. Transparent panes are not panels.
function covered(frame:Object3D,origin:Vector3,end:Vector3){
  let opaque=panels.get(frame)
  if(!opaque){
    opaque=[]
    frame.traverse(node=>{
      if(node.name==='车身与内饰'||node.name==='驾驶侧车门'||node.name==='副驾侧车门')opaque!.push(node)
    })
    panels.set(frame,opaque)
  }
  if(!opaque.length)return false
  const span=delta.subVectors(end,origin).length()
  if(span<.085)return false
  query.set(origin,delta.multiplyScalar(1/span))
  query.near=.015;query.far=span-.038
  for(const mesh of opaque){
    mesh.updateWorldMatrix(true,false)
    hits.length=0
    query.intersectObject(mesh,false,hits)
    if(hits.length){hits.length=0;return true}
  }
  return false
}
function overlaps(origin:Vector3,dir:Vector3,center:Vector3,r:number){
  const t=delta.subVectors(center,origin).dot(dir)
  if(t<=.045)return Infinity
  const rr=r*r-delta.lengthSq()+t*t
  return rr>0?max(.045,t-Math.sqrt(rr)):Infinity
}
// Match the visible pose, including the blend while getting to one's feet.
// The same gameplay result applies everywhere on the silhouette.
export function pickSeated(target:Combatant,origin:Vector3,dir:Vector3,limit:number){
  const b=target.cabin
  if(target.live===false||b&&!b.active||target.hp<=0||target.down)return Infinity
  const blend=clamp(target.seatedWeight??1,0,1)
  const pad=min(b?.025:.078,target.pos.distanceTo(origin)*.0026)
  const pose=target.pose
  let nearest=Infinity
  if(pose){
    nearest=min(overlaps(origin,dir,pose.head,(b?.164:.188)+pad),
      overlaps(origin,dir,pose.center,(b?.195:.227)+pad))
    nearest=min(nearest,overlaps(origin,dir,sample.lerpVectors(pose.center,pose.head,.46),.164+pad))
    nearest=min(nearest,overlaps(origin,dir,sample.lerpVectors(pose.center,pose.hip,.68),.197+pad))
    if(!b){
      nearest=min(nearest,overlaps(origin,dir,pose.hip,.21+pad))
      sample.copy(pose.hip)
      sample.x+=Math.sin(target.yaw)*.239*blend
      sample.z+=Math.cos(target.yaw)*.239*blend
      sample.y=target.pos.y+.34
      nearest=min(nearest,overlaps(origin,dir,sample,.223+pad))
    }
  }else{
    fallback.copy(target.pos)
    fallback.y+=b?1.06:1.19-.237*blend
    nearest=overlaps(origin,dir,fallback,.277+pad)
    fallback.y-=.306
    nearest=min(nearest,overlaps(origin,dir,fallback,.22+pad))
  }
  if(!(nearest<limit))return Infinity
  const frame=(target as CabinTarget).frame
  if(b&&frame&&covered(frame,origin,contact.copy(origin).addScaledVector(dir,nearest)))return Infinity
  return nearest
}

// Camera sweeps normally skip every vehicle when following a car. Here
// only the specific seat's coarse collider may be replaced, never the
// surrounding traffic, railings or a wall between the player and the seat.
export function cabinClear(space:Space,from:Vector3,to:Vector3,driver:Combatant){
  const body=driver.cabin,frame=(driver as CabinTarget).frame
  if(!body?.active||driver.live===false)return false
  if(frame&&covered(frame,from,to))return false
  const n=Math.ceil(from.distanceTo(to)/.093)
  for(let i=1;i<n;i++){
    const v=sample.lerpVectors(from,to,i/n)
    if(space.obstacle(v.x,v.y-.027,v.z,.028,.054,body))return false
  }
  return true
}
