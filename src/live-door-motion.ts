import type {Campus,Module} from './campus-api'
import type {DoorCamera} from './lens'
import {abs,atan2,clamp,cos,max,min,mix,sin,smooth,vec} from './math'
import {across,depth,type DoorEnd,type DoorView} from './venue-door'
import {reachesDoor} from './venue-view-math'

// Lens coordinates always follow the actor. The renderer chooses which
// side the eye is physically on, even when a long boom spans both rooms.
export default function(h:Campus):Module{
  const {walker,lens,presentation,city}=h.g
  const start=vec()
  let door:DoorView|undefined
  const here=(d:DoorView)=>d.inside?d.room:d.outside
  function attach(d?:DoorView){
    door=d
    lens.door=d?follow:undefined
  }
  const follow:DoorCamera={
    lateral(player){
      const d=door!,e=here(d)
      const lateral=abs(across(e,player))
      const normal=abs(depth(e,player))
      // Retract a side-mounted camera toward the centre of the body
      // before the door frame reaches the shoulder, on either approach.
      const room=max(smooth(.34,2.34,normal),smooth(d.width*.54,d.width,lateral))
      return mix(1,room,d.fraction)
    },
    length(player,length){
      const d=door!
      if(!d.inside)return length
      const z=depth(d.room,player)
      return mix(length,min(length,3.32),smooth(.14,4.9,z))
    },
    pitch(at,yaw,pitch,length){
      const d=door!,e=here(d),heading=cos(yaw-e.yaw)
      if(abs(heading)<.18||pitch<.06)return pitch
      // Signed boom distance to the opening is continuous in both frames.
      // Start dipping before crossing instead of colliding with the lintel
      // and losing several metres of framing in the middle of the stride.
      const t=depth(e,at)/heading
      if(t< -1.98||t>length+2.62)return pitch
      const x=across(e,at)-sin(yaw-e.yaw)*t
      const high=atan2(max(.12,d.height-.384-(at.y-e.floor[1])),length)
      if(pitch<=high)return pitch
      const room=(1-smooth(.39*d.width,.63*d.width,abs(x)))*smooth(.18,.47,abs(heading))
      const cover=smooth(-1.98,.32,t)*(1-smooth(length,length+2.62,t))
      // The door animator already eases the opening fraction.
      return mix(pitch,high,cover*room*d.fraction)
    },
    distance(at,dir,range){
      const d=door!,end=here(d),space=city.space
      const z=depth(end,at),s=sin(end.yaw),c=cos(end.yaw)
      const dz=dir.x*s+dir.z*c,far=z+dz*range
      if(z>=0&&far>=0)return space.cameraDistance(at,dir,range)
      if(z<0&&far>=0){
        // Focus damping can leave its anchor a fraction of a stride in the
        // old room. A forward-facing ray can already point into the new one.
        const t=-z/dz
        start.copy(at).addScaledVector(dir,t)
        return t+space.cameraDistance(start,dir,range-t)
      }
      const t=z>0?-z/dz:0
      // Check the original side first, without letting the old facade
      // truncate a ray which will continue in the other collision grid.
      if(t>.22){
        const local=t-.105
        const hit=space.cameraDistance(at,dir,local)
        if(hit<local-.0001)return hit
      }
      const x=across(end,at)+(dir.x*c-dir.z*s)*t,y=at.y-end.floor[1]+dir.y*t
      const gap=min(d.width*.5*d.fraction-abs(x),y,d.height-y)
      const stop=max(.095,t-.168/max(.1,abs(dz)))
      if(gap<.152)return min(stop,range)
      const clear=h.call<number|undefined>('venue:ray',end,at,dir,range)
      if(clear===undefined||!Number.isFinite(clear))return min(stop,range)
      // Ease the eye in before the lintel or side of a moving panel clips
      // it. A normal walking line through the centre keeps the full radius.
      const reach=clamp(clear,0,range)
      return mix(min(stop,reach),reach,smooth(.152,.362,gap))
    }
  }
  h.on('venue:cross',(from:DoorEnd,to:DoorEnd,d:DoorView)=>{
    const turn=walker.crossDoor(from,to)
    presentation.crossDoor(from,to,turn)
    lens.crossDoor(from,to,turn)
    attach(d)
  })
  h.on('venue:hold-camera',()=>{
    if(!door||h.g.active)return false
    return depth(here(door),lens.cam.position)<.24&&reachesDoor(door,walker.pos,lens.cam.position)
  })
  return {
    after(){attach(h.call<DoorView|undefined>('venue:portal'))},
    leave(){attach()},reset(){attach()}
  }
}
