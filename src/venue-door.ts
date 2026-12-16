import type {Group,Vector3} from 'three'
import {PI,cos,sin,type Pt} from './math'
import type {Venue} from './venue-plans'

/** Origin is the bottom centre of the aperture. +Z points to the visitor
 * approaching this side of the door, +X along the sill to their right. */
export interface DoorEnd {floor:Pt;yaw:number}
export interface DoorView {
  outside:DoorEnd
  room:DoorEnd
  inside:boolean
  width:number
  height:number
  fraction:number
  id:string
  group:Group
  front:Group
}
export const doorWidth=2.04,doorHeight=2.28
// South-quay office steps end 0.9505 m beyond the masonry. Keep their
// front edge behind the opening, including at ankle height.
export function jambDepth(v:Venue){
  if(v.id==='alchemy')return .364
  const office=v.id==='workshop'||v.id==='garage'||v.id==='dealer'
  return office ? .988 : .874
}
export function ends(v:Venue):{outside:DoorEnd;room:DoorEnd}{
  const d=jambDepth(v),[x,y,z]=v.facade
  const curb=(v.id==='workshop'||v.id==='furniture') ? .104 : 0
  return {
    outside:{floor:[x+sin(v.yaw)*d,y+curb,z+cos(v.yaw)*d],yaw:v.yaw},
    room:{floor:[v.center[0],v.center[1],v.center[2]+v.d/2-.105],yaw:PI}
  }
}
export function turnDoor(p:Vector3,from:DoorEnd,to:DoorEnd){
  const a=to.yaw-from.yaw+PI,c=cos(a),s=sin(a)
  return p.set(c*p.x+s*p.z,p.y,c*p.z-s*p.x)
}
export function through(p:Vector3,from:DoorEnd,to:DoorEnd){
  p.set(p.x-from.floor[0],p.y-from.floor[1],p.z-from.floor[2])
  turnDoor(p,from,to)
  return p.set(p.x+to.floor[0],p.y+to.floor[1],p.z+to.floor[2])
}
export function depth(end:DoorEnd,p:Vector3){
  return (p.x-end.floor[0])*sin(end.yaw)+(p.z-end.floor[2])*cos(end.yaw)
}
export function across(end:DoorEnd,p:Vector3){
  return (p.x-end.floor[0])*cos(end.yaw)-(p.z-end.floor[2])*sin(end.yaw)
}
