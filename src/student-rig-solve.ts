import {type Bone,Quaternion,type Vector3,type SkinnedMesh} from 'three'
import {abs,angle,clamp,cos,max,min,sin,smooth,vec} from './math'

const axis=vec(),pole=vec(),joint=vec(),direction=vec(),rest=vec()
const first=new Quaternion(),lower=new Quaternion(),end=new Quaternion(),rotation=new Quaternion()

// The point is measured from the first joint in its parent frame. Solve
// in the fitted skeleton, including asymmetrical upper and lower lengths.
export function solve(bones:Bone[],k:number,delta:Vector3,orientation:Quaternion,
    bend:Vector3,amount:number,arm=false){
  const a=bones[k],b=bones[k+1],c=bones[k+2]
  const L=b.position.length(),R=c.position.length()
  const length=delta.length()
  const d=clamp(length,abs(L-R)+.0002,L+R-.00012)
  axis.copy(delta).divideScalar(length||1)
  if(axis.lengthSq()<.5)axis.set(0,-1,0)
  pole.copy(bend).addScaledVector(axis,-axis.dot(bend))
  if(pole.lengthSq()<1e-7){
    pole.set(1,0,0)
    if(abs(axis.x)>.96)pole.set(0,0,1)
    pole.addScaledVector(axis,-pole.dot(axis))
  }
  pole.normalize()
  const h=(L*L-R*R+d*d)/(2*d)
  joint.copy(axis).multiplyScalar(h).addScaledVector(pole,Math.sqrt(max(0,L*L-h*h)))
  first.setFromUnitVectors(rest.copy(b.position).divideScalar(L||1),direction.copy(joint).normalize())
  direction.copy(axis).multiplyScalar(d).sub(joint).applyQuaternion(rotation.copy(first).invert()).normalize()
  lower.setFromUnitVectors(rest.copy(c.position).divideScalar(R||1),direction)
  end.multiplyQuaternions(first,lower).invert().multiply(orientation)
  if(arm){
    // Let the radius turn towards the prop. The roll does not change the
    // solved elbow or wrist position, and its skin fades up the forearm.
    const r=end.x*rest.x+end.y*rest.y+end.z*rest.z
    rotation.set(rest.x*r,rest.y*r,rest.z*r,end.w).normalize()
    lower.multiply(rotation)
    end.premultiply(rotation.invert())
  }
  a.quaternion.slerp(first,amount)
  b.quaternion.slerp(lower,amount)
  c.quaternion.slerp(end,amount)
}

export class Plant {
  readonly ankle=vec()
  readonly bend=vec()
  pitch=0
  bank=0
  yaw=0
  toe=0
  private active=false
  private x=0
  private z=0
  private heading=0
  private shiftX=0
  private shiftZ=0
  private turn=0
  private last=2
  ground(m:SkinnedMesh,phase:number,stance:number,moving:boolean,speed:number,releaseTime=.234,resample=false){
    const foot=this.ankle
    if(!moving){
      this.shiftX=this.shiftZ=this.turn=0
      this.active=false
      return
    }
    // Airborne feet only fade their previous correction. Reproject the
    // ground contact exclusively for the supporting foot.
    const planted=phase<stance
    if(planted&&!resample){
      const c=cos(m.rotation.y),s=sin(m.rotation.y)
      const dx=foot.x*m.scale.x,dz=foot.z*m.scale.z
      const x=m.position.x+dx*c+dz*s,z=m.position.z+dz*c-dx*s
      if(!this.active||phase<this.last){
        this.x=x
        this.z=z
        this.heading=m.rotation.y+this.yaw
        this.shiftX=this.shiftZ=this.turn=0
        this.active=true
        this.last=phase
        return
      }
      // During a start the intended stride grows from zero. Move the
      // anchor with that early shift until the supporting leg takes load.
      const settle=smooth(.25,.85,speed)
      this.x+=(x-this.x)*(1-settle)
      this.z+=(z-this.z)*(1-settle)
      const ex=this.x-x,ez=this.z-z
      const reach=Math.hypot(ex,ez)
      // Release a contact gracefully on a pivot or a collision. An abrupt
      // relocation must not drag a foot all the way to the previous tile.
      // Limit the displacement, never reverse it as a corner gets tighter.
      // Reversing the correction would make a planted foot jump forward.
      const gain=reach<=.116?1:(.116+.066*Math.tanh((reach-.116)/.066))/reach
      this.shiftX=(ex*c-ez*s)*gain/m.scale.x
      this.shiftZ=(ez*c+ex*s)*gain/m.scale.z
      const side=Math.sign(foot.x)
      this.shiftX=side*max(.017-abs(foot.x),side*this.shiftX)
      this.turn=clamp(angle(this.heading-m.rotation.y-this.yaw),-.34,.34)*gain
    }
    const release=planted?speed:speed*(1-smooth(stance,min(.992,stance+releaseTime),phase))
    foot.x+=this.shiftX*release
    foot.z+=this.shiftZ*release
    this.yaw+=this.turn*release
    this.active=planted
    this.last=phase
  }
  // Roll about the heel at contact and about the ball of the foot on exit.
  // Keep the front of the sole parallel to the pavement until toe-off.
  roll(height:number,ball:number,toeHeight:number,heel:number,stance:number){
    const p=this.pitch,front=p>0
    if(p===0){
      this.ankle.y+=height
      this.toe=0
      return
    }
    const radius=front?ball:heel,h=front?height-toeHeight:height
    const s=sin(p),c=cos(p)
    const offset=h*s+radius*(1-c)
    this.ankle.x+=offset*sin(this.yaw)
    this.ankle.z+=offset*cos(this.yaw)
    this.ankle.y+=height+h*(c-1)+radius*s
    this.toe=front?-p*stance:0
  }
}
