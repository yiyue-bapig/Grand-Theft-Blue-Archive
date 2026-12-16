import type {Vector3} from 'three'
import type {City} from './city'
import type {Gate} from './races-road'
import {abs,clamp,cos,hypot,max,PI,sin} from './math'

export type Pilot={mode:'heli',yaw:number,grounded:boolean,speed:number,position:Vector3,height:number}
const turn=[0,0,-.39,.27,.52,-.21,0,-.48]
const climb=[0,2,4,-2,-3,1,0,-2]
const choices=[0,.5,-.5,1,-1,1.54,-1.54,2.1,-2.1,PI]
const height=(f:Pilot)=>1.38

// Select a traversable arc ahead of the current pilot. Sample the whole
// leg, including the rotor margin. Reject gates inside a tower or beyond
// the outdoor volume, even when flying towards the edge of the island.
export function flightGate(city:City,f:Pilot,n:number):Gate|undefined{
  const p=f.position,space=city.space,r=6.46
  const angle=f.yaw+turn[n%turn.length],up=climb[n%climb.length]
  const travel=clamp(f.speed*3.6,66,93)
  let best:Gate|undefined,cost=Infinity
  for(const scale of [1,.72]){
    for(const yawChange of choices){
      if(abs(yawChange)*8+(1-scale)*16>=cost)continue
      const yaw=angle+yawChange,s=sin(yaw),c=cos(yaw),distance=scale*travel
      const x=p.x+s*distance,z=p.z+c*distance
      if(abs(x)>249||abs(z)>222||x*x+z*z>266**2)continue
      const y=p.y+height(f)
      const desired=clamp(y+up,10.8,79)
      let needed=0
      // Give a low pilot time to clear the take-off area. The near leg
      // shares the same lateral clearance as the actual aircraft.
      const steps=Math.ceil(distance/4)
      for(let j=2;j<=steps;j++){
        const u=j/steps,along=u*distance
        const cx=p.x+s*along,cz=p.z+c*along
        const width=j===steps?r:3.89
        for(const side of [-width,0,width]){
          const floor=space.ground(cx+c*side,cz-s*side,84,undefined,false).height
          const limit=floor+(j===steps?r+.75:1.92)
          needed=max(needed,y+(limit-y)/u)
        }
      }
      const level=max(desired,needed)
      if(level>79||level-y>max(17,travel*.29))continue
      const weight=abs(yawChange)*8+(1-scale)*16+max(0,level-desired)
      if(weight>=cost)continue
      best={pos:[x,level,z],yaw,facing:yaw,label:'空中补给圈',action:'supply',water:false,
        length:distance,cumulative:distance,radius:r}
      if(weight===0)return best
      cost=weight
    }
  }
  return best
}

// Check the segment against the plane of the upright hoop. Passing above,
// beside it, or hovering behind the hoop never awards another pickup.
export function flyThrough(f:Pilot,target:Gate,prev:Vector3){
  if(f.grounded)return false
  const p=f.position,[x,y,z]=target.pos,c=cos(target.yaw),s=sin(target.yaw)
  const before=(prev.x-x)*s+(prev.z-z)*c,after=(p.x-x)*s+(p.z-z)*c
  if(!(before<0&&after>=0||before>0&&after<=0))return false
  const u=before/(before-after),dx=prev.x+u*(p.x-prev.x)-x,dz=prev.z+u*(p.z-prev.z)-z
  const dy=prev.y+u*(p.y-prev.y)+height(f)-y
  return hypot(dx*c-dz*s,dy)<target.radius-.24
}

export function altitudeHint(f:Pilot,target:Gate){
  const dy=target.pos[1]-f.position.y-height(f)
  return abs(dy)<target.radius*.55?'平飞':(dy>0?'升 ':'降 ')+Math.round(abs(dy))+' 米'
}
