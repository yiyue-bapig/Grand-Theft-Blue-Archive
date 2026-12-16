import {Quaternion,type Bone,type Vector3} from 'three'
import {atan2,clamp,cos,damp,hypot,max,mix,PI,sat,sin,smooth,vec} from './math'
import type {Motion} from './kisaki'
import type {FightFrame} from './kisaki-action'
import type {ActivityFrame} from './kisaki-activity'

const axis=vec(0,1,0),inverse=new Quaternion(),ankle=new Quaternion()
const at=vec(),hip=vec()

// The Spring stance has closer ankles than hips. Preserve that transverse
// taper while solving the sagittal lengths and the slight knee bend.
export class FootPlant {
  readonly side:number
  readonly root:number
  readonly thighLength:number
  readonly shinLength:number
  readonly thighRest:number
  readonly shinRest:number
  readonly offsetX:number
  private readonly ball:number
  readonly target=vec()
  plant=0
  thigh=0
  hinge=0
  bank=0
  toe=0
  roll=0
  pitch=0
  yaw=0
  private strideYaw=0
  private release=0
  private arrival=0
  constructor(private index:number,private bind:Vector3[]){
    this.side=index===0?1:-1
    this.root=index===0?103:99
    const upper=bind[this.root+1],lower=bind[this.root+2]
    this.thighLength=hypot(upper.y,upper.z)
    this.shinLength=hypot(lower.y,lower.z)
    this.thighRest=atan2(-upper.z,-upper.y)
    this.shinRest=atan2(-lower.z,-lower.y)
    this.offsetX=upper.x+lower.x
    // Distance along the shoe from its ankle to the sole flexion seam.
    this.ball=bind[this.root+3].z
  }
  reset(){this.strideYaw=0}
  prepare(m:Motion,phase:number,stride:number,move:number,run:number,bend:number,footHold:number,action?:FightFrame,act?:ActivityFrame){
    const side=this.side,i=this.index,q=(phase+i*.5)%1
    const sole=m.grounding?.feet[i],contact=m.grounding?.contact??mix(.548,.313,run)
    const swing=sole?.swing??sat((q-contact)/max(.001,1-contact)),arc=sin(PI*swing)
    const rear=sat(-(m.localZ??0)/max(.19,m.speed))
    const sideStep=sat(Math.abs(m.localX??0)/max(.19,m.speed))
    const rock=move*(1-.51*sideStep)*(1-.27*bend)
    const load=swing>0?1-smooth(.02,.39,swing):smooth(.697*contact,contact,q)
    const strike=swing>0?smooth(.829,1,swing):1-smooth(0,.093-.017*run,q)
    // Roll heel to toe when advancing, but transfer load in the other
    // direction when backing up. A lateral shuffle stays flatter.
    const grade=m.grounding?.grade??0
    const stairs=m.grounding?.stairs??0
    // Push off harder uphill, keeping the forward shoe flatter as it
    // takes weight on a descent. All stance rotation still pivots on
    // the supporting heel or ball, not the ankle.
    const toeOff=mix((.362+.224*run+.071*grade)*load,.212*strike,rear)*rock
    const heelStrike=mix(.187-.123*run,.12,rear)*mix(strike,load,rear)*rock*
      (1-.49*max(0,-grade)-.32*max(0,stairs))
    this.plant=sole?.plant??(1-arc*move)
    this.release=sole&&!m.rungs&&!m.model&&!m.transfer?1-this.plant:0
    this.arrival=this.release*smooth(.778,.982,swing)
    const stance=(1-move)*(action?.w??0)
    const room=.056*stance+(act?.w??0)*(.027*(act?.open??0)+.032*(act?.squat??0))
    const front=clamp(stride*contact*.49,.24,.41)*(q<contact?1-2*q/contact:-cos(PI*swing))
    const x=(sole?.x??side*.078)+side*room
    const z=(sole?.z??(front-.041*arc)*move)+.126*side*stance
    const y=sole?.y??((m.footY?.[i]??0)+arc*(.132+.171*run)*move)
    const lateral=clamp((m.localX??0)*.077,-.232,.232)
    this.strideYaw=sole?.yaw??damp(this.strideYaw,lateral+(m.grounding?.turn??0)*.139,10+16*(1-this.plant),m.dt)
    this.yaw=side*(.09-.063*move+.076*bend+.09*stance)+this.strideYaw
    const sy=sin(this.yaw),cy=cos(this.yaw)
    const tilt=sole?.pitch??0,edge=sole?.roll??0
    const nx=-sin(edge),ny=cos(tilt)*cos(edge),nz=sin(tilt)*cos(edge)
    // Express the actual floor normal in the planted shoe frame. On a
    // ramp a planted toe still points uphill after the body has turned.
    const basePitch=atan2(sy*nx+cy*nz,ny)
    this.roll=Math.asin(clamp(sy*nz-cy*nx,-1,1))
    const flex=toeOff-heelStrike
    const toeWeight=swing>0?mix(1-rear,rear,smooth(.289,.757,swing)):smooth(-.007,.007,flex)
    // The rounded heel contacts just behind the ankle. The forefoot rolls
    // onto its seam, a little farther forward under the stronger push-off.
    const pivot=mix(-.012,this.ball+.008*run,toeWeight)
    const sprint=m.grounding?.sprint??0
    // Clear a riser in mid-swing and then reach for the lower tread.
    // Fade before first contact so neither planted target is lifted.
    const passing=arc*smooth(.02,.28,swing)*(1-smooth(.65,.904,swing))*this.release*rock
    this.pitch=basePitch+flex+(.142+.389*run+.334*sprint)*arc*(1-smooth(.31,.819,swing))*rock-.144*stairs*passing
    this.toe=-toeOff*.82*(1-smooth(0,.22,swing))
    // Solve the ankle about the stationary heel / ball contact
    // including all three axes. The ankle's 72.8 mm offset is measured
    // from this rig's bind pose, and travels with the rolled sole.
    const h=.0728*cos(this.roll),ax=-.0728*sin(this.roll)
    const ay=h*cos(this.pitch)+pivot*(sin(this.pitch)-sin(basePitch))
    const az=h*sin(this.pitch)+pivot*(cos(basePitch)-cos(this.pitch))
    const heading=sole?.yaw??0
    this.target.set(x+ax*cy+az*sy-.0274*sin(heading),y+ay+.046*max(0,stairs)*passing,z+az*cy-ax*sy-.0274*cos(heading))
    if(m.rungs){
      // The climbing pose blends in independently from rung contact. A
      // zero-weight rung must have no influence while approaching the ladder.
      const rung=m.rungs.feet[i],w=sat(m.rungs.weight/max(.001,1-footHold))
      this.target.x=mix(this.target.x,rung.x,w)
      this.target.y=mix(this.target.y,rung.y+.0728,w)
      this.target.z=mix(this.target.z,rung.z-.0274,w)
      this.pitch=mix(this.pitch,rung.pitch,w)
      this.roll=mix(this.roll,rung.roll,w)
      this.plant=mix(this.plant,rung.plant,w)
      this.toe*=1-w
    }
  }
  // A planted shoe sets an upper limit on pelvic height. Both legs share
  // the same correction to avoid alternating pops on stairs and landings.
  compression(b:Bone[]){
    const p=this.hipPoint(b)
    const x=this.target.x-p.x,z=this.target.z-p.z
    const reach=this.thighLength+this.shinLength-.003
    const vertical=Math.sqrt(max(.01,reach*reach-x*x-z*z))
    return clamp(p.y-this.target.y-vertical,0,.14)*sat(this.plant*1.53+this.arrival)
  }
  private hipPoint(b:Bone[]){
    return hip.copy(this.bind[this.side>0?83:88]).applyQuaternion(b[5].quaternion).add(b[5].position).add(b[4].position)
  }
  solve(b:Bone[]){
    const L=this.thighLength,R=this.shinLength
    at.copy(this.target).sub(this.hipPoint(b))
    if(this.release>.001){
      // As the shin swings out, soften the approach to full extension
      // by lifting the free ankle along its arc. Clamping the length
      // alone would make the knee snap straight one frame before impact.
      const length=L+R-.016*this.release
      const demand=-at.y-Math.sqrt(max(.01,length*length-at.x*at.x-at.z*at.z))
      at.y+=.5*this.release*(demand+Math.sqrt(demand*demand+.00085))
    }
    at.applyQuaternion(inverse.copy(b[5].quaternion).invert())
    at.applyAxisAngle(axis,-this.yaw)
    const radius=max(.01,hypot(at.x,at.y))
    // A folded leg can bring the projected ankle closer to the hip than
    // their rest offset. Keep the transition out of that pose finite.
    this.bank=clamp(atan2(at.x,-at.y)-Math.asin(clamp(this.offsetX/radius,-1,1)),-.75,.75)
    const down=Math.sqrt(max(.001,radius*radius-this.offsetX*this.offsetX))
    const d=clamp(hypot(down,at.z),.113,L+R-.00006)
    this.hinge=Math.acos(clamp((d*d-L*L-R*R)/(2*L*R),-1,1))
    this.thigh=-atan2(at.z,down)-atan2(R*sin(this.hinge),L+R*cos(this.hinge))
  }
  apply(b:Bone[],thigh:number,hinge:number,pitch:number,outward:number,pivot:number,free:number){
    const i=this.root,upper=b[i],knee=b[i+1],shoe=b[i+2]
    const bank=this.bank*(1-free)+outward
    const yaw=this.yaw*(1-free)+pivot
    upper.rotation.set(thigh-this.thighRest,yaw,bank,'YZX')
    knee.rotation.set(clamp(hinge,.018,2.61)-this.shinRest+this.thighRest,0,0)
    // Compensate all three pelvic axes. Releasing the foot progressively
    // returns control of its roll to the free limb on steps and in flight.
    shoe.rotation.set(pitch,yaw,this.roll*(1-free)+bank*free*.45,'YXZ')
    ankle.copy(b[5].quaternion).multiply(upper.quaternion).multiply(knee.quaternion).invert()
    shoe.quaternion.premultiply(ankle)
    b[i+3].rotation.x=this.toe*(1-free)
  }
}

export class PelvisSupport {
  private drop=0
  reset(){this.drop=0}
  adjust(b:Bone[],feet:FootPlant[],weight:number,dt:number){
    const need=max(feet[0].compression(b),feet[1].compression(b))*weight
    // Ease into extension more slowly than compression. Limiting the error
    // at touchdown prevents the lower leg from hovering over a descending step.
    this.drop=damp(this.drop,need,need>this.drop?39:19,dt)
    this.drop=max(need-.013,this.drop)
    b[4].position.y-=this.drop*weight
  }
}
