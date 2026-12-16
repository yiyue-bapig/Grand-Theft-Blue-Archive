import type {Vector3} from 'three'
import {abs,clamp,cos,hypot,max,min,sat,sin,vec} from './math'
import type {BallKind} from './sports-gear'

export const gravity=10.42
export const kindName={basketball:'篮球',football:'足球',volleyball:'排球'}
export const gap=(a:Vector3,b:Vector3)=>hypot(a.x-b.x,a.z-b.z)
export const heading=(a:Vector3,b:Vector3)=>Math.atan2(b.x-a.x,b.z-a.z)
export const keyPower=(seconds:number)=>1-abs(1-seconds%2)
export const sweet=(p:number)=>p>=.54&&p<=.74
export const powerHint=(p:number)=>Math.round(p*100)+'% · '+(sweet(p)?'现在松开！':p<.54?'继续蓄力':'稍等回落')
export const drift=(p:number)=>p-clamp(p,.55,.73)
export function localPoint(out:Vector3,o:Vector3,yaw:number,x:number,y:number,z:number){
  return out.set(o.x+cos(yaw)*x+sin(yaw)*z,o.y+y,o.z+cos(yaw)*z-sin(yaw)*x)
}
export function relative(out:Vector3,o:Vector3,yaw:number,p:Vector3){
  const x=p.x-o.x,z=p.z-o.z
  return out.set(x*cos(yaw)-z*sin(yaw),p.y-o.y,x*sin(yaw)+z*cos(yaw))
}
// Integrate with the same free-flight gravity and drag as a loose campus
// ball. The no-drag branch is exact for manually simulated tournament balls.
export function launch(v:Vector3,p:Vector3,goal:Vector3,t:number,loose=false){
  const k=.078,travel=loose?-Math.expm1(-k*t)/k:t
  v.subVectors(goal,p).multiplyScalar(1/travel)
  v.y+=gravity*(loose?(t/travel-1)/k+.004:t*.5)
  return v
}
export function flight(p:Vector3,v:Vector3,dt:number){
  p.addScaledVector(v,dt)
  p.y-=.5*gravity*dt*dt
  v.y-=gravity*dt
}
export function basketTarget(out:Vector3,from:Vector3,hoop:Vector3,power:number,error=0){
  const d=max(.1,gap(hoop,from)),s=(hoop.x-from.x)/d,c=(hoop.z-from.z)/d
  const depth=drift(power)*max(2.9,d*.74)
  return out.set(hoop.x+depth*s+error*c,hoop.y,hoop.z+depth*c-error*s)
}
export const airtime=(a:Vector3,b:Vector3)=>clamp(1.04+gap(a,b)*.048,1.13,1.68)

// Local coordinates use the front normal (+Z) of the physical fixture.
// A plane crossing is interpolated between steps so fast, low shots count
// once and only once. Metal contacts reflect around the actual post normal.
export const enum Contact {None, Rebound, Score, Net}
export function strike(k:BallKind,old:Vector3,p:Vector3,v:Vector3):Contact{
  const basket=k==='basketball',soccer=k==='football'
  const r=basket?.12:soccer?.11:.107
  const column=basket?0:soccer?1.95:3.8,top=basket?3.48:soccer?2.15:2.4
  const x=p.x-(p.x>0?column:-column),z=p.z
  const reach=r+(basket?.096:.054)
  if(p.y<top&&p.y>-.04&&x*x+z*z<reach*reach){
    const d=hypot(x,z)||1,vn=(x*v.x+z*v.z)/d
    if(vn<0){
      v.x-=1.72*x*vn/d;v.z-=1.72*z*vn/d
      return Contact.Rebound
    }
  }
  if(basket){
    // Backboard face at z=.59, centre of the orange hoop at z=.95.
    if(abs(p.x)<1.01&&p.y>2.746&&p.y<3.946&&
       (old.z>=.71&&p.z<.71&&v.z<0||old.z<=.335&&p.z>.335&&v.z>0)){
      v.z*=-.68
      return Contact.Rebound
    }
    const dx=p.x,dz=p.z-.95,dy=p.y-3.05,d=hypot(dx,dz)
    if(old.y>3.05&&dy<=0&&v.y<0){
      const t=(old.y-3.05)/(old.y-p.y)
      if(hypot(old.x+(p.x-old.x)*t,old.z+(p.z-old.z)*t-.95)<.152){
        v.multiplyScalar(.42);v.y=min(-1.34,v.y)
        return Contact.Score
      }
    }
    if(d>.151&&abs(dy)<.133&&hypot(d-.25,dy)<.124){
      const k=(d-.25)/d,nx=k*dx,nz=k*dz
      const vn=(nx*v.x+dy*v.y+nz*v.z)/max(.0001,nx*nx+dy*dy+nz*nz)
      if(vn<0){
        v.x-=1.62*nx*vn;v.y-=1.62*dy*vn;v.z-=1.62*nz*vn
        return Contact.Rebound
      }
    }
    return Contact.None
  }
  const crossed=old.z>0&&p.z<=0||old.z<0&&p.z>=0
  if(abs(p.x)<=column+.076&&hypot(p.z,p.y-2.15)<r+.045){
    if(p.z*v.z+(p.y-2.15)*v.y<0){
      v.z*=-.53;v.y=abs(v.y)*.47
      return Contact.Rebound
    }
  }
  if(!crossed)return Contact.None
  if(soccer&&old.z<0)return Contact.None
  const t=sat(old.z/(old.z-p.z)),u=old.x+(p.x-old.x)*t,y=old.y+(p.y-old.y)*t
  if(abs(u)>column-.06||y<0)return Contact.None
  if(!soccer){
    if(y>2.15+r)return old.z>0?Contact.Score:Contact.None
    if(y<1.34-r)return Contact.None
  }else if(y>2.15-r)return Contact.None
  const goal=soccer&&old.z>0
  v.z*=goal?-.34:-.24;v.x*=.27;v.y*=.21
  return goal?Contact.Score:Contact.Net
}
export function catchBall(hands:{left:Vector3;right:Vector3},p:Vector3,yaw:number){
  localPoint(hands.left,p,yaw,.119,-.038,-.043)
  localPoint(hands.right,p,yaw,-.119,-.038,-.043)
}
export const makeHands=()=>({kind:'box' as const,left:vec(),right:vec(),weight:1})
