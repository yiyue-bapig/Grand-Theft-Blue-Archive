import {type Bone,Matrix4,Quaternion,type Vector3} from 'three'
import {clamp,damp,max,mix,smooth,vec} from './math'
import {braid,head,sides,tail,tieJoint,tip} from './student-rig'
import type {Reaction} from './streetlife-scuffle'

// Palm direction and finger line in the chest frame. The upper hand is
// open near the face. The lower hand stays between the body and the book.
function palm(s:number,high:boolean){
  const y=high?vec(.287*s,-.85,-.432):vec(.728*s,-.317,-.632)
  const x=high?vec(-.466,.086*s,-.879*s):vec(-.04,.861*s,-.506*s)
  y.normalize()
  x.addScaledVector(y,-x.dot(y)).normalize()
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,vec().crossVectors(x,y)))
}
const upper=sides.map(s=>palm(s,true)),lower=sides.map(s=>palm(s,false))

// Seated reactions keep all contacts below the waist in the bench pose.
// Separate response times let a shrug start immediately, palms rise a
// moment later, and the hands settle after the face has turned back.
export class SeatedResponse {
  private side=1
  private shoulder=0
  private palms=0
  private sweep=0
  private tuck=0
  impact=0
  recoil=0
  cover=0
  fold=0
  step(dt:number,seat:number,alarm:number,reaction?:Reaction){
    if(!seat){
      this.impact=this.shoulder=this.palms=this.sweep=this.tuck=this.recoil=this.cover=this.fold=0
      return
    }
    const amount=clamp(reaction?.hurt??0,0,1.29)
    const hurt=clamp(amount*1.3,0,1)
    const drop=clamp(reaction?.drop??0,0,1)
    const alert=clamp(max(hurt,alarm*.874,(reaction?.surprised??0)*.618,(reaction?.guard??0)*.674),0,1)
    const side=(reaction?.struck??1)<0?-1:1
    // An interaction can arrive between simulation and camera sampling.
    // Start a fresh cue once without advancing it on repeated view passes.
    if(dt===0&&(alert>0&&!this.shoulder||drop>0&&!this.tuck))dt=1/60
    const jump=!(dt>=0&&dt<.24)
    if(jump||this.palms+this.shoulder<.016)this.side=side
    if(jump){
      this.impact=amount
      this.shoulder=this.palms=alert
      this.sweep=alert
      this.tuck=drop
    }else if(dt>0){
      this.impact=damp(this.impact,amount,16,dt)
      if(hurt>.02)this.side=damp(this.side,side,18,dt)
      this.shoulder=damp(this.shoulder,alert,alert>this.shoulder?31:10,dt)
      this.palms=damp(this.palms,alert,alert>this.palms?17:6.8,dt)
      this.sweep=damp(this.sweep,this.palms,11,dt)
      this.tuck=damp(this.tuck,drop,16,dt)
    }
    this.fold=seat*this.tuck
    this.recoil=seat*this.shoulder*(1-this.tuck)
    this.cover=seat*max(this.palms*(1-this.tuck),this.tuck*.81)
  }
  upperBody(b:Bone[]){
    const a=this.recoil,h=this.cover,f=this.fold,s=this.side
    const wave=a-h,settle=this.palms-this.sweep,torso=b[1].rotation,neck=b[head].rotation
    torso.x+=-.216*a-.052*wave+.353*f
    torso.y+=s*(.192*a-.092*f)
    torso.z-=s*(.096*a+.122*f)
    // Lift the gaze from the page before leaning into a protective curl.
    neck.x=mix(neck.x,-.056+.049*h,a)
    neck.x=mix(neck.x,.238,f)
    neck.y=neck.y*(1-.42*a-.51*f)-s*(.272*a+.089*f)
    neck.z-=s*(.061*a-.046*f-.074*settle)
    b[tail].rotation.x+=.201*wave-.109*f
    b[tip].rotation.z+=(.148*wave+.135*settle)*s
    b[tieJoint].rotation.x-=.138*f+.05*h
    for(const side of sides){
      const k=braid(side)
      b[k].rotation.z-=side*(.146*wave+.041*f)
      b[k+1].rotation.x+=.081*h-.059*f+.113*settle
    }
  }
  shoulderLift(arm:Bone,s:number,scale:number){
    const raised=.5+.5*this.side*s
    arm.position.y+=scale*((.019+.016*raised)*this.recoil+.009*this.fold)
    arm.position.z+=scale*(.012*this.recoil+.024*this.fold)
    arm.position.x-=s*scale*(.012*this.cover+.006*this.fold)
  }
  hand(i:number,s:number,scale:number,book:boolean,target:Vector3,out:Quaternion){
    const near=.5+.5*this.side*s
    const lifted=(.168+.824*near)*(1-this.tuck)
    const forward=(book?.211:.194)+.047*(this.palms-this.sweep)
    target.set(s*(.058+.063*lifted+.012*this.tuck),
      .154+.166*lifted-.047*this.tuck+.012*this.recoil,
      forward+.032*lifted-.018*this.tuck).multiplyScalar(scale)
    out.copy(lower[i]).slerp(upper[i],lifted)
    return this.cover*(.756+.244*near)
  }
}
