import {Quaternion,type Bone} from 'three'
import {angle,atan2,clamp,damp,smooth,vec} from './math'

const twist=new Quaternion(),axis=vec(),normal=vec(),ref=vec(),cross=vec()

// The arm rig uses separate roll bones. Rotations around a limb's own axis do
// not displace the joint centre. Undo them at the next bone to keep the
// original wrist pose while distributing twist through the sleeve.
function rollArm(b:Bone[],side:number,dt:number,history:Float64Array){
  const i=side>0?16:45,elbow=b[i+7],hand=b[i+9]
  axis.copy(elbow.position).normalize()
  ref.set(0,0,1).projectOnPlane(axis).normalize()
  normal.copy(b[i+8].position).add(hand.position).normalize().applyQuaternion(elbow.quaternion).projectOnPlane(axis)
  const bend=smooth(.14,.49,normal.length())
  const channel=side>0?0:2
  const target=clamp(atan2(axis.dot(cross.crossVectors(ref,normal)),ref.dot(normal)),-1.31,1.31)*bend*.67
  const angleUpper=history[channel]=damp(history[channel],target,18,dt)
  b[i+1].quaternion.setFromAxisAngle(axis,angleUpper)
  b[i+5].quaternion.setFromAxisAngle(axis,angleUpper*.75)
  b[i+6].quaternion.setFromAxisAngle(axis,angleUpper*.5)
  elbow.quaternion.premultiply(twist.copy(b[i+1].quaternion).invert())
  axis.copy(hand.position).normalize()
  const q=hand.quaternion
  const dot=axis.x*q.x+axis.y*q.y+axis.z*q.z
  // Near a half-turn, the projected axis changes sign. Fade the transfer
  // smoothly instead of suddenly reversing pronation.
  const pronation=clamp(angle(2*atan2(dot,q.w))*.69,-1.14,1.14)*smooth(0,.229,Math.abs(q.w))
  const old=history[channel+1]
  const roll=history[channel+1]=old+clamp(damp(old,pronation,19,dt)-old,-dt*8,dt*8)
  b[i+8].quaternion.setFromAxisAngle(axis,roll)
  hand.quaternion.premultiply(twist.copy(b[i+8].quaternion).invert())
}

// Apply a speed limit only to discontinuities (cancelled actions, lost
// contact or switched IK solutions). Ordinary keyframes stay exact. Each
// group runs before attached accessories and child IK are evaluated.
export class JointHistory {
  private prior=new Map<number,Quaternion>()
  private twist=new Float64Array(4)
  private base=vec()
  reset(){this.prior.clear();this.twist.fill(0)}
  private joint(b:Bone[],i:number,limit:number){
    const q=b[i].quaternion,old=this.prior.get(i)
    if(!old){this.prior.set(i,q.clone());return}
    const delta=old.angleTo(q)
    if(delta>limit)q.slerp(old,1-limit/delta)
    old.copy(q)
  }
  trunk(b:Bone[],dt:number){
    const p=b[4].position
    if(this.prior.size){
      p.x=clamp(p.x,this.base.x-1.98*dt,this.base.x+1.98*dt)
      p.y=clamp(p.y,this.base.y-3.47*dt,this.base.y+3.47*dt)
      p.z=clamp(p.z,this.base.z-2.1*dt,this.base.z+2.1*dt)
    }
    this.base.copy(p)
    for(let i=5;i<=9;i++)this.joint(b,i,dt*(i===5?10:8))
  }
  arm(b:Bone[],side:number,dt:number,reach=0){
    const i=side>0?16:45
    this.joint(b,i-2,dt*13)
    // The elbow folds while the palm reaches a ledge or the next rung.
    // Spare the last few degrees so it settles before taking weight.
    this.joint(b,i,dt*(19+4*reach))
    this.joint(b,i+7,dt*(25+5*reach))
    this.joint(b,i+9,dt*(23+6*reach))
    rollArm(b,side,dt,this.twist)
  }
  leg(b:Bone[],i:number,dt:number,plant=0){
    // Keep all three links at one instant on the swing arc. Clipping
    // just the fastest joint can make a knee lag behind the hip and
    // momentarily pull a descending heel backwards on a steep ramp.
    const thigh=b[i].quaternion,knee=b[i+1].quaternion,shoe=b[i+2].quaternion
    const a=this.prior.get(i),c=this.prior.get(i+1),d=this.prior.get(i+2)
    if(!a||!c||!d){
      this.prior.set(i,thigh.clone())
      this.prior.set(i+1,knee.clone())
      this.prior.set(i+2,shoe.clone())
      return
    }
    const duration=Math.max(thigh.angleTo(a)/(17+8*plant),knee.angleTo(c)/(22+8*plant),shoe.angleTo(d)/(20+7*plant))
    if(duration>dt){
      const lag=1-dt/duration
      thigh.slerp(a,lag);knee.slerp(c,lag);shoe.slerp(d,lag)
    }
    a.copy(thigh);c.copy(knee);d.copy(shoe)
  }
}
