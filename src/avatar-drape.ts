import {Quaternion,type Bone,type Vector3} from 'three'
import {satchelYaw} from './spring'
import {abs,atan2,clamp,cos,damp,max,min,mix,sin,smooth,TAU,vec} from './math'

const stem=vec(),next=vec(),tangent=vec(),goal=vec()
const head=new Quaternion(),parent=new Quaternion(),correction=new Quaternion()
const leftLeg=vec(),rightLeg=vec(),surface=vec()

// Implicit damped spring. The denominator keeps the integration stable
// at a slow simulation tick and the same constants also work in replay.
class Spring {
  value=0
  speed=0
  step(target:number,frequency:number,drag:number,dt:number){
    const k=frequency*frequency
    this.speed=(this.speed+k*dt*(target-this.value))/(1+dt*(drag+k*dt))
    this.value+=dt*this.speed
    return this.value
  }
  reset(){this.value=this.speed=0}
}

type Dynamics={
  dt:number;t:number;phase:number;run:number;move:number;seat:number;swim:number;air:number
  turn:number;push:number;landing:number;bend:number;step:number;lean:number;bob:number
  wind:number;impact:number;strap:number;brim:number;vertical:number;side:number;carry:number
  braking:number;transfer:number
}
// The inner pleat is driven at rows 0 / 2. The longer outer smock has
// its first bend one row lower in the chain (rows 1 / 4). Match their
// physical fold height, then let the flared hem release below the coat.
const inner=[.759,.165,.071,.022,.009]
const outer=[.042,.755,.126,.061,.054]
// The full sleeve sweeps past the first third of the hair chain. Lift this
// section ahead of the backswing, then recover the curl below the elbow.
const shoulderArc=[.66,.34,-.08,-.13,-.23,-.26,-.18,-.12,0,0,0,0]
const strapParents=[171,170,7,6]
const hipFrame=new Quaternion(),purseFrame=new Quaternion(),bagCentre=vec(),wrist=vec()
const panels=Array.from({length:14},(_,i)=>{
  const a=i*TAU/14
  return {x:sin(a),z:cos(a),a}
})

// Distance to the nearer thigh in lower-body coordinates. Radius includes
// a few millimetres for interpolation between the fourteen fabric panels.
function clearance(p:Vector3,hip:Vector3,along:Vector3,radius:number,normal:Vector3){
  surface.copy(p).sub(hip)
  const length=along.lengthSq()
  const u=clamp(surface.dot(along)/length,0,1)
  surface.addScaledVector(along,-u)
  const gap=radius*radius-surface.lengthSq()
  if(gap<=0)return 0
  // Intersect a ray along the fabric normal with the thigh cylinder.
  // A simple radial displacement is too short when the leg is raised.
  const slope=normal.dot(along),b=surface.dot(normal)
  const a=u>0&&u<1?max(.14,1-slope*slope/length):1
  return (Math.sqrt(b*b+a*gap)-b)/a
}

export class Drape {
  private pitch=new Spring()
  private side=new Spring()
  private ends=new Spring()
  private trail=new Spring()
  private float=new Spring()
  private bag=new Spring()
  private satchel=new Spring()
  private hem=new Spring()
  private rawY=0
  private chest=0
  private ready=false
  private hems=panels.map(()=>new Spring())
  private elevation=new Float32Array(14)
  private extra=new Float64Array(28)
  private gap=new Float64Array(28)
  private normals=panels.map(()=>vec())
  private lastHead=0
  reset(){
    this.lastHead=0
    this.pitch.reset();this.side.reset();this.ends.reset();this.trail.reset()
    this.float.reset();this.bag.reset()
    this.hem.reset();this.satchel.reset()
    this.rawY=this.chest=0;this.ready=false
    this.extra.fill(0);this.gap.fill(0)
    for(const p of this.hems)p.reset()
  }
  private clearThighs(b:Bone[],bind:Vector3[],dt:number,flex:number){
    for(let j=0;j<14;j++){
      const {x,z}=panels[j]
      const elevation=this.elevation[j]
      // As the knee rises above the hip, the thigh normal swings past
      // vertical and points partly back towards the body. Pushing only
      // up would drive the front of the coat through the raised thigh.
      const y=smooth(.34,1.24,elevation)
      const sweep=smooth(1.36,2.4,elevation)
      this.normals[j].set(x*smooth(.24,.84,abs(x))*(1-.46*y),y,z*(1-.98*y-1.13*sweep)).normalize()
    }
    for(let k=0;k<2;k++){
      const base=k?257:173,first=k*14
      for(let j=0;j<14;j++){
        const direction=this.normals[j]
        const radius=(k?.102:.088)+.016*direction.y+flex
        let gap=0
        parent.identity();stem.setScalar(0)
        for(let row=0;row<6;row++){
          const i=base+j+row*14
          stem.add(next.copy(bind[i]).applyQuaternion(parent))
          gap=max(gap,clearance(stem,bind[83],leftLeg,radius,direction),clearance(stem,bind[88],rightLeg,radius,direction))
          parent.multiply(b[i].quaternion)
        }
        this.gap[first+j]=clamp(gap,0,k?.166:.139)
      }
      for(let j=0;j<14;j++){
        const i=first+j
        const adjacent=max(this.gap[first+(j+1)%14],this.gap[first+(j+13)%14])
        const pitch=this.elevation[j]
        // The front hems are only millimetres apart. Once the coat lies
        // across a lap, its outer fold must follow the skirt immediately.
        const overlap=k?this.extra[j]+.017*smooth(.83,1.38,pitch)+.019*smooth(1.29,1.68,pitch):0
        const target=max(this.gap[i],.62*adjacent,overlap)
        const lift=this.extra[i]=max(target,damp(this.extra[i],target,24,dt))
        b[base+j].position.copy(bind[base+j]).addScaledVector(this.normals[j],lift)
      }
    }
  }
  update(b:Bone[],bind:Vector3[],m:Dynamics){
    const {dt,t,phase,move,run,air,seat,swim,turn,step,impact,wind,landing}=m
    const yaw=b[8].rotation.y+b[9].rotation.y
    const headTurn=clamp((yaw-this.lastHead)/dt,-3,3)
    this.lastHead=yaw
    // Resolve the inertia of loose objects from the posed body, including
    // the IK correction on the support leg. The ribbon, outer pleats and
    // satchel lag at different rates through braking and landing.
    const weight=clamp(max(move,air,landing,m.braking),0,1)*(1-seat)*(1-swim)
    const shoulder=b[6].rotation.y+b[7].rotation.y
    const rotation=this.ready?weight*clamp((shoulder-this.chest)/dt,-4,4):0
    const rise=this.ready?weight*clamp((b[4].position.y-this.rawY)/dt,-2,2):0
    this.ready=true
    this.rawY=b[4].position.y
    this.chest=shoulder
    const hem=this.hem.step(.018*rotation-.043*rise+.173*m.transfer-.041*m.braking,15.4,17.2,dt)
    const strap=this.satchel.step(.036*rotation-.115*rise+.17*m.braking,14.7,15.8,dt)
    const flow=.071*run+.018*move+.046*air+.053*swim+.045*m.push+.011*sin(t*2.11)+
      .052*step+.086*impact+.077*landing+.034*clamp(-m.vertical*.14,-1,1)-.023*m.braking-.009*rise
    const pitch=this.pitch.step(.8*flow,11.8,14.4,dt)
    const side=this.side.step(clamp(-.012*turn-.011*headTurn-.016*m.side,-.082,.082)+
      .006*sin(t*2.35)+.023*wind-.006*rotation,10.1,12.1,dt)
    const end=this.ends.step(pitch,8.1,8.9,dt)
    const trail=this.trail.step(side,7.2,7.3,dt)
    const bounce=this.float.step(-.26*m.bob*move+.024*landing+.009*air+.007*sin(t*2.14),9.7,11.5,dt)
    head.copy(b[8].quaternion).multiply(b[9].quaternion)
    const liftHair=.256*move+.771*run+.73*swim
    // Keep both ponytails behind the shoulders even when the head looks
    // across the body. Work in chest space so this also holds while seated.
    for(let k=0;k<2;k++){
      const start=k===0?138:150,s=k===0?1:-1
      const shoulder=k===1?m.carry:0
      stem.copy(bind[9]).applyQuaternion(b[8].quaternion).add(bind[8])
      stem.add(next.copy(bind[start]).applyQuaternion(head))
      parent.copy(head)
      for(let j=0;j<12;j++){
        const i=start+j,f=j/11,lag=.44*j
        const wave=.003*sin(2.08*t-lag+s*.29)+.006*move*sin(phase-lag)+.009*wind*sin(5.27*t-lag)
        const swing=mix(side,trail,f)*(1-.38*f)
        b[i].rotation.set(mix(pitch,end,f)*(1-.61*f)+wave+(j===0?.054*seat:0)+liftHair*shoulderArc[j],
          -.116*yaw*(1-f)+.004*sin(t-lag),swing+s*(.006*sin(2.03*t-lag)+.004*run)+.34*wave+
          shoulder*(.087*(1-smooth(0,4,j))-.026*smooth(3,7,j)))
        if(j===11)break
        tangent.copy(bind[i+1]).applyQuaternion(b[i].quaternion)
        next.copy(tangent).applyQuaternion(parent).add(stem)
        // At rest the beads sit just behind the ears. Expand the clearance
        // below the shoulder instead of forcing the whole S-curve backwards.
        const chest=1-smooth(.123,.235,next.y)
        const lower=1-smooth(-.19,.15,next.y)
        const width=abs(next.x)
        const centre=1-smooth(.114,.24,width)
        const margin=-.084-.038*lower-.014*centre-.015*seat-.021*shoulder
        const push=clamp((next.z-margin)*chest,0,.023)
        const spread=clamp((.086+.052*lower-.021*shoulder-width)*chest,0,.012)
        if(push>0||spread>0){
          next.z-=push
          next.x+=s*spread
          goal.copy(next).sub(stem).applyQuaternion(correction.copy(parent).invert()).normalize()
          b[i].quaternion.premultiply(correction.setFromUnitVectors(tangent.normalize(),goal))
        }
        parent.multiply(b[i].quaternion)
        stem.add(next.copy(bind[i+1]).applyQuaternion(parent))
      }
    }
    for(let i=108;i<=112;i++){
      const wave=.007*sin(t*2.73-.82*(i-108))
      b[i].rotation.set(-.014-.168*pitch+wave,0,.44*side+.31*wave)
    }
    for(let i=118;i<=127;i++){
      const s=i<123?-1:1
      b[i].rotation.set(-.014-.22*end+.009*sin(t*2.02+i),-.023*yaw,
        side*.72+s*(.009+.013*landing)+.007*cos(t*3.1-i))
    }
    // The inside pleats follow the nearer thigh immediately. The longer
    // outer panels release later, with their own delayed fold at the hem.
    leftLeg.copy(bind[104]).applyQuaternion(b[103].quaternion)
    rightLeg.copy(bind[100]).applyQuaternion(b[99].quaternion)
    // Use the final knee vector, including abduction and pivot. The raw
    // flexion angle alone gives a false low thigh during a side kick.
    const left=-atan2(leftLeg.z,-leftLeg.y),right=-atan2(rightLeg.z,-rightLeg.y)
    for(let j=0;j<14;j++){
      const {x,z,a}=panels[j]
      const ratio=smooth(-.39,.39,x)
      const leg=mix(right,left,ratio),kick=max(-left,-right,0)
      const near=max(0,mix(-rightLeg.x,leftLeg.x,ratio)*2.83)
      const front=max(0,z),back=max(0,-z)
      const raised=max(-leg,kick*(1-abs(x))*.92,0)
      this.elevation[j]=min(1,front*1.266)*raised+back*max(0,leg)
      const clearance=min(1,front*1.266)*(raised*(1.036+.043*seat)+.042*run)+
        back*(max(0,leg)*.91+.312*seat)+.037+.058*m.bend+.021*step
      const demand=clamp(clearance+near*abs(x)*.35,0,2.33)
      const follow=this.hems[j].step(demand,21,25,dt)
      const lift=max(.93*demand,follow)
      const swing=abs(x)*(.032+.157*lift+.61*near+.043*seat)
      for(let r=0;r<5;r++){
        const flap=.008*sin(t*2.29+a*3-.64*r)+.013*move*sin(2*phase-.56*r+j*.31)+.17*pitch
        for(let layer=0;layer<2;layer++){
          const node=b[(layer?257:173)+j+r*14]
          const strength=layer?outer[r]:inner[r]
          const raise=layer?max(lift,follow):lift
          const lag=hem*(layer?.65:.32)*r*.25
          node.rotation.set(-clamp(1.36*z,-1,1)*raise*strength+flap*(layer?.64:1)+x*lag,
            .028*side+.003*run*cos(a+t*6)-lag*.34,x*swing*strength+.133*trail+.008*x+z*lag)
        }
      }
    }
    this.clearThighs(b,bind,dt,.014*smooth(.055,.44,abs(left)+abs(right))+.006*swim)
    const room=clamp(-left-.33,0,1.28)
    const bag=this.bag.step(.103*run+.083*step+.105*landing+.114*m.strap+.163*room,15.1,16.7,dt)
    b[166].rotation.set(.035*m.brim,0,side*.27+.018*m.brim)
    // BrimContact.R (167) must move rigidly with the hat. The loose
    // ribbon is on the opposite side and has its own secondary motion.
    b[168].rotation.set(.027*sin(3.28*t)+.04*sin(2*phase)*run-.078*m.brim+.53*hem,0,.16*trail)
    b[169].position.y=bind[169].y+bounce
    b[169].rotation.set(-.26*m.lean-.135*b[9].rotation.x,.028*sin(t*1.21),.022*sin(t*1.82)-.084*turn*.15)
    // The lower strap and satchel slide around the hip, independent of arm
    // IK. Resolve the wrist in the pelvis frame, including seated poses.
    hipFrame.copy(b[5].getWorldQuaternion(parent)).invert()
    wrist.copy(b[25].getWorldPosition(stem)).sub(b[5].getWorldPosition(next)).applyQuaternion(hipFrame)
    const rear=smooth(.02,.245,-wrist.z)*smooth(.37,.16,wrist.x)
    const sway=.08*step+.14*strap+.18*trail
    const angle=satchelYaw+.385*rear+.094*move+.075*run+.084*swim-.24*m.strap+sway
    const radius=.199+.024*move+.016*swim+.016*bag+.018*landing
    bagCentre.set(cos(angle)*radius,.013+.046*bag+.01*step+.018*seat,-sin(angle)*radius-.011)
    b[170].rotation.set(.024*step+.06*end,0,.005+bag*.18)
    b[171].rotation.set(.032*hem,.28*(angle-satchelYaw),.014)
    // Convert the hip-space contact back through the chest and both strap
    // controls. The bag's independent tilt lags behind the cloth.
    // Raise the front of the strap with the pocket when a running knee
    // lifts the fabric. Seated poses already pull the strap taut.
    const liftStrap=max(0,this.extra[16]-.026)*move*(1-seat)
    b[171].position.copy(bind[171])
    b[171].position.y+=liftStrap*1.84
    b[171].position.z+=liftStrap*.54
    stem.copy(b[171].position)
    for(let j=1;j<4;j++){
      const i=strapParents[j]
      stem.applyQuaternion(b[i].quaternion).add(bind[i])
    }
    hipFrame.copy(b[6].quaternion).multiply(b[7].quaternion)
      .multiply(b[170].quaternion).multiply(b[171].quaternion).invert()
    b[172].position.copy(bagCentre).applyQuaternion(b[5].quaternion).add(bind[5]).sub(stem).applyQuaternion(hipFrame)
    purseFrame.setFromAxisAngle(next.set(0,1,0),angle)
    b[172].rotation.set(.043*run*cos(phase+.55)+.014*sin(t*2.05)+.12*strap,.071*trail-.06*hem,-.24*bag)
    b[172].quaternion.premultiply(hipFrame.multiply(b[5].quaternion).multiply(purseFrame))
      .multiply(correction.setFromAxisAngle(next,-satchelYaw))
    b[107].rotation.set(.024*sin(2.37*t)+.112*pitch,0,.061*side)
  }
}
