import type {Bone} from 'three'
import type {Motion} from './kisaki'
import {clamp,cos,damp,max,min,mix,PI,sin,smooth,TAU} from './math'

export type Aim=(side:number,x:number,y:number,z:number,weight:number,up:number,roll:number,pole:number,heading?:number,centre?:boolean)=>void
type Reach=(side:number,x:number,y:number,z:number,weight:number,poleY?:number,forward?:number)=>void

// Radians per second. The physics event, the arm cycle and the flutter
// kick all follow this one clock, even if several ticks are rendered at once.
export const strokeRate=(speed:number,depth:number)=>
  (2.32+1.56*smooth(.03,1.27,speed)+2.82*smooth(1.17,3.47,speed))*(1-.19*smooth(.09,.97,depth))

// A continuous hand path in the thorax frame. The units here are the
// original armature units used by Kisaki.reach. +Y points past the head,
// +Z into the water. The final column guides the elbow during recovery.
// Keys span entry, catch, press, finish, release, elbow lead and extension.
const crawl=[
  [.87,4.27,1.51,.19], [1.26,3.13,2.75,.36], [1.58,1.22,3.76,.45],
  [1.01,-1.64,3.58,.15], [1.33,-3.69,1.19,-.24],
  [2.25,-2.68,-.61,-.29], [2.58,-.12,-1.34,-.17], [1.81,2.91,-.45,.06]
]
const submerged=[
  [.57,4.46,.42,.1], [.73,4.35,.77,.28], [1.64,3.48,1.94,.44],
  [2.08,1.34,2.72,.26], [1.77,-1.74,2.71,-.25],
  [1.14,-3.33,1.57,-.49], [.91,-.11,1.93,-.31], [.8,3.42,1.27,.02]
]
function spline(q:number,keys:number[][],column:number){
  const i=Math.floor(q),u=q-i
  const a=keys[(i+7)&7][column],b=keys[i&7][column],c=keys[(i+1)&7][column],d=keys[(i+2)&7][column]
  return b+.5*u*((c-a)+u*(2*a-5*b+4*c-d+u*(3*(b-c)-a+d)))
}

// Keep the shore transition separate from the capsule. Water never moves
// a player's collision volume, the camera or the entrance to a ladder.
export class Swimmer {
  private depth=0
  private immersion=0
  private carry=0
  private stroke=0
  private effort=0
  private weight=0
  private drive=0
  private pitch=0
  private steer=0
  private reachIn=0
  private leading=1
  private laps=0
  get shore(){return this.immersion}
  get active(){return this.weight}
  get open(){return this.weight*(.56+.21*this.effort+.197*this.reachIn)}
  reset(){
    this.depth=this.immersion=this.carry=this.stroke=this.effort=this.weight=0
    this.drive=this.steer=this.reachIn=this.pitch=this.laps=0
    this.leading=1
  }
  update(m:Motion,b:Bone[],weight:number,pace:number,phase:number,rate:number,dt:number){
    // Fade the swimming stroke out before the boarding/climbing arms lock.
    const tr=m.transfer
    const cover=tr?max(tr.reach,tr.seat):(m.grips?.weight??0)
    // The plunge closes into a streamline before contact. Keep the
    // remaining reach through entry while free swimming takes over.
    this.carry=m.plunge??(m.state==='swim'?max(0,this.carry-dt*3.14):0)
    const plunge=smooth(0,.942,this.carry)
    const w=this.weight=mix(weight,1,plunge)*(1-cover)
    const wet=this.immersion=damp(this.immersion,m.wading??0,12,dt)
    if(wet>.001&&w<1&&!tr&&!m.grips){
      const resistance=wet*(1-w)*smooth(.05,1.65,m.speed)
      b[6].rotation.x+=.072*resistance
      b[6].rotation.z+=.031*resistance*sin(m.time*3.6)
      b[8].rotation.x-=.065*resistance
      b[4].position.y+=.016*resistance
    }
    if(w<.001){
      this.depth=this.effort=this.laps=0
      this.leading=1
      return
    }
    // Body roll starts at the pelvis. The raised shoulder leads the
    // recovering elbow; a short side breath follows on alternate sides.
    const deep=this.depth=damp(this.depth,smooth(.06,.92,m.diveDepth??0),13,dt)
    const climb=clamp((m.diveSpeed??0)*.112,-.56,.48)
    const glide=this.reachIn=m.state==='swim'?plunge:smooth(.014,.347,this.carry)
    const effort=this.effort=max(smooth(.005,.67,pace),deep*.45,glide)
    const speed=this.drive=pace
    if(phase<this.stroke-PI){
      this.laps=(this.laps+1)%3
      if(!this.laps)this.leading*=-1
    }
    this.stroke=phase
    const cycle=phase+(this.leading<0?PI:0)
    const roll=-sin(phase-.218)*(1-glide)
    const breath=this.laps===1?smooth(.17,.96,-sin(cycle+.18))*(1-deep)*effort:0
    const steer=this.steer=clamp(rate*.105,-.43,.43)*(1-glide)
    const bob=cos(phase*2-.24)
    const entry=m.state==='swim'?1.49:1.026+.528*smooth(-.8,5,-m.vy)
    this.pitch=mix(mix(.196+.043*cos(m.time*3.45+.66),1.023+.221*speed,effort)+deep*(.134+climb),entry,glide)
    const trim=this.pitch+.028*bob*effort
    b[4].position.y+=w*(.062*effort+.026*deep+.013*bob+.014*breath-.072*glide)
    b[4].position.x+=w*(.021*roll*effort-.022*steer)
    b[4].position.z-=w*.021*effort
    b[5].rotation.y+=w*(.091*effort*roll+.078*steer)
    b[5].rotation.z+=w*(.078*effort*roll+.028*sin(m.time*3.45))
    const upperRoll=(.19+.13*speed)*roll*(1-.37*deep)*effort
    b[6].rotation.x=mix(b[6].rotation.x,.708*trim,w)
    b[6].rotation.y=mix(b[6].rotation.y,.32*upperRoll+.45*steer,w)
    b[6].rotation.z=mix(b[6].rotation.z,.138*effort*roll+.13*steer,w)
    b[7].rotation.x=mix(b[7].rotation.x,.292*trim,w)
    b[7].rotation.y=mix(b[7].rotation.y,upperRoll+.084*steer,w)
    b[7].rotation.z=mix(b[7].rotation.z,.041*effort*roll,w)
    const face=mix(-trim*(.909-.405*deep-.092*speed)+.22*(m.lookPitch??0),-.13,glide)
    const turn=.56*(m.look??0)+.282*steer+.396*this.leading*breath-.43*upperRoll
    b[8].rotation.x=mix(b[8].rotation.x,.478*face,w)
    b[9].rotation.x=mix(b[9].rotation.x,.522*face-.049*breath,w)
    b[8].rotation.y=mix(b[8].rotation.y,.355*turn,w)
    b[9].rotation.y=mix(b[9].rotation.y,.645*turn,w)
    b[9].rotation.z=mix(b[9].rotation.z,-.135*roll*effort-.19*breath*this.leading,w)
  }
  // The circular sculling action of the soles becomes a six-beat flutter
  // as the body pitches toward horizontal, with the ankle trailing the knee.
  thigh=0; knee=0; toe=0; spread=0; yaw=0
  kick(side:number){
    const s=this.stroke+(side<0?PI:0),e=this.effort
    const tread=s+side*.21
    const pulse=3*s-.58,energy=.56+.44*this.drive
    const turn=side*this.steer
    this.thigh=mix(-.39+.31*cos(tread),this.pitch-.176+(.174+.074*energy)*cos(pulse)*energy,e)
    this.knee=mix(1.172+.391*cos(tread-.93),.282+(.128+.082*energy)*cos(pulse-.97),e)
    this.toe=mix(.63+.22*sin(tread-.46),min(1.929,this.pitch+.499+.089*cos(pulse-1.5)),e)
    this.spread=side*mix(.283+.126*sin(tread+.51),.044+.028*sin(s)+.064*turn,e)
    this.yaw=side*mix(.291+.204*sin(tread),.037-.045*turn,e)
    if(this.reachIn>0){
      this.thigh=mix(this.thigh,this.pitch-.202,this.reachIn)
      this.knee=mix(this.knee,.157,this.reachIn)
      this.toe=mix(this.toe,this.pitch+.326,this.reachIn)
      this.spread*=1-this.reachIn
      this.yaw*=1-this.reachIn
    }
  }
  arm(side:number,b:Bone[],reach:Reach){
    const w=this.weight
    if(w<.001)return
    const a=this.stroke+(side<0?PI:0),q=a*8/TAU
    const e=this.effort,d=this.depth,g=this.reachIn
    const recovery=smooth(.057,.959,-sin(a))*(1-d)*(1-g)
    const torso=b[side>0?14:43]
    torso.rotation.y-=side*w*e*(.083+.083*cos(a-.17))*(1-g)
    torso.rotation.z+=side*w*(.056+.169*recovery)*e
    const x=mix(spline(q,crawl,0),spline(q,submerged,0),d)
    const y=mix(spline(q,crawl,1),spline(q,submerged,1),d)
    const z=mix(spline(q,crawl,2),spline(q,submerged,2),d)
    const pole=mix(spline(q,crawl,3),spline(q,submerged,3),d)
    // Open on a lateral arc. A straight interpolation from the overhead
    // position to the trailing hand would cross the ribcage mid-sweep.
    const fan=sin(g*PI)
    reach(side,mix(mix(2.69+.94*sin(a),x+side*.312*this.steer,e),-.327,g)+1.462*fan,
      mix(mix(-1.227+.29*cos(2*a),y,e),4.576,g),
      mix(mix(1.23+1.307*cos(a-.43),z,e),.386,g)+.826*fan,w,mix(mix(-.843,pole,e),.21,g),-.046-.178*recovery)
    const hand=b[side>0?25:54]
    hand.rotation.x-=w*(.163+.119*cos(a-.37)+.17*recovery)
    hand.rotation.z+=side*w*(.134*sin(a)-.074*recovery)
    hand.rotation.y-=side*w*.115*cos(a-.48)
  }
}

// The bamboo handle and both IK targets use the same local pivot. The rod
// rises through the rear palm and the forward hand cups its first wrap.
export function rodAngle(lift:number){return .22+lift*1.12}
export const rodYaw=.058
export function gripHeight(lift:number,seated:boolean){return (seated?.59:.977)+.128*lift}
export function gripReach(lift:number,seated:boolean){return (seated?.341:.293)-.054*lift}

export function waterPose(m:Motion,b:Bone[],aim:Aim){
  if(m.rod!==undefined){
    const f=m.rod,a=rodAngle(f),seated=m.state==='boat'
    const y=gripHeight(f,seated),z=gripReach(f,seated)
    b[6].rotation.x+=.054-.108*f
    b[7].rotation.y-=.105
    b[9].rotation.x+=.081-.087*f
    // Counter the wrist roll already applied to seated hands. Both palms
    // then lie on the shaft, even through the seated steering pose.
    const lateral=seated?.02:0,base=y-(seated?.018:-.003)
    aim(-1,-.059+lateral,base,z+.002,1,a*.36,1.16,-.74,.42,true)
    aim(1,-.052+sin(rodYaw)*cos(a)*.133-lateral,base+sin(a)*.133,z+cos(a)*.133+.003,1,a*.57,1.24,-.88,-.52,true)
    for(let i=0;i<12;i++){
      const bend=i%3===2?.67:.98
      b[30+i].rotation.z=-bend
      b[59+i].rotation.z=bend
    }
  }
}
