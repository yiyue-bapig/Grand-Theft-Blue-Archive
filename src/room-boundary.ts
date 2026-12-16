import type {City} from './city'
import {abs,max,min} from './math'

export type InteriorBounds=City['interiors'][number]
// The viewing deck has eight equal faces with a railing 14.471 m from the
// centre. Its old rectangular directory footprint is deliberately smaller.
export const galleryApothem=14.4

// Signed horizontal distance to the last crossed wall plane. At a corner
// this is a conservative lower bound, useful for limiting sideways drift.
export function roomEdge(room:InteriorBounds,x:number,z:number){
  const {g}=room
  const a=x-g.x,b=z-g.z
  const u=abs(a*g.c-b*g.s),v=abs(a*g.s+b*g.c)
  return room.tag==='六和阁观景层'?
    max(u,v,(u+v)*Math.SQRT1_2)-galleryApothem:max(u-room.w*.5,v-room.d*.5)
}

// Fade atmospheric particles at the facade in world coordinates, regardless
// of which side of a doorway the camera or the player occupies. Include the
// lift shaft between the two public floors without registering another room.
export function clearance(city:City,x:number,y:number,z:number,limit=1){
  if(!city.interiors?.length)return limit
  let space=limit
  for(const room of city.interiors){
    const {g}=room
    const extent=.5*(room.w+room.d)+limit
    if(abs(g.x-x)>extent||abs(g.z-z)>extent)continue
    const h=y-g.y
    if(h<-.15-limit)continue
    if(h>room.h-limit&&h<18+limit&&room.tag==='六和阁大厅'){
      const a=x-g.x,b=z-g.z
      space=min(space,max(max(abs(a*g.c-b*g.s),abs(a*g.s+b*g.c+8.31))-2.4,h-18,-h-.15))
    }
    if(h>room.h+limit)continue
    space=min(space,max(roomEdge(room,x,z),h-room.h,-h-.15))
  }
  return space
}
