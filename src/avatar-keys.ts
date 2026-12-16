import type {Bone,Vector3} from 'three'
import type {Motion} from './kisaki'
import {abs,angle,clamp,cos,damp,mix,PI,sat,sin,smooth,TAU} from './math'

// Each row is a normalized instant, lateral weight shift in metres, then
// trunk lean, shoulder yaw, head pitch, arm sweep and elbow flexion in radians.
type Key=[number,number,number,number,number,number,number]
const vault:Key[]=[
  [0,0,0,0,0,0,0],
  [.082,.008,.087,-.044,.038,-.183,-.09],
  [.155,.024,.169,-.073,.074,-.282,-.16],
  [.266,.009,.114,.028,.011,-.04,-.204],
  [.411,-.031,.025,.151,-.112,.386,-.223],
  [.534,-.049,-.073,.232,-.134,.511,-.278],
  [.667,-.012,-.131,.116,.036,.278,-.166],
  [.786,.028,-.052,-.081,.163,-.156,-.173],
  [.913,.022,.098,-.141,.093,-.248,-.284],
  [1,0,0,0,0,0,0]
]
const climb:Key[]=[
  [0,0,0,0,0,0,0],
  [.082,.016,-.056,-.082,-.082,-.104,-.082],
  [.179,-.019,.136,.056,-.115,-.085,-.228],
  [.304,-.047,.204,.151,-.046,.112,-.299],
  [.443,-.055,.19,.217,.087,.294,-.257],
  [.546,-.024,.159,.191,.167,.445,-.164],
  [.681,.031,.068,.09,.19,.319,-.059],
  [.83,.04,-.103,-.106,.083,-.202,-.153],
  [.938,.019,.032,-.138,.061,-.165,-.21],
  [1,0,0,0,0,0,0]
]
const sit:Key[]=[
  [0,0,0,0,0,0,0],
  [.214,.016,.139,.066,.064,-.114,-.063],
  [.52,.019,.248,.027,.108,-.183,-.124],
  [.872,-.006,.056,-.029,.048,.039,-.041],
  [1,0,0,0,0,0,0]
]
function tangent(rows:Key[],i:number,j:number){
  const a=rows[i-1],b=rows[i],c=rows[i+1]
  if(!a||!c)return 0
  const s=(b[j]-a[j])/(b[0]-a[0]),t=(c[j]-b[j])/(c[0]-b[0])
  return s*t>0?2*s*t/(s+t):0
}

// Monotone cubic interpolation keeps velocity continuous through a key
// and avoids overshoot at each change of direction. Read the same curves
// backwards for lowering over an edge and standing up from a bench.
export class BodyKeys {
  private sample=new Float64Array(7)
  get shift(){return this.sample[1]}
  get lean(){return this.sample[2]}
  get twist(){return this.sample[3]}
  get pitch(){return this.sample[4]}
  get sweep(){return this.sample[5]}
  get flex(){return this.sample[6]}
  read(state:string,progress:number,seat:number,contact:number){
    const bench=state==='sit'||state==='idle'&&seat>.001
    const rows=bench?sit:state==='climb'?climb:state==='vault'?vault:null
    if(!rows){this.sample.fill(0);return}
    const t=clamp(bench?seat:progress,0,1)
    let k=0
    while(k<rows.length-2&&rows[k+1][0]<t)k++
    const a=rows[k],b=rows[k+1]
    const dt=b[0]-a[0],u=(t-a[0])/dt,u2=u*u,u3=u2*u
    const h=2*u3-3*u2+1,v=(u3-2*u2+u)*dt,w=(u3-u2)*dt
    for(let j=1;j<=6;j++){
      // Both palms can stay planted while the ribs rotate in front of
      // the pelvis. Release control of the arms to contact IK first.
      const restraint=j>=5||bench?1:j===4?.27:.54
      this.sample[j]=(h*a[j]+(1-h)*b[j]+v*tangent(rows,k,j)+w*tangent(rows,k+1,j))*
        (1-contact*restraint)
    }
  }
}

// A vertical climb uses the authored rungs. Horizontal hand-over-hand
// travel is measured at the ledge (the body is still moving into contact
// on the first few frames), so pausing also pauses the grip sequence.
export class TraversePose {
  private attached=false
  private prevX=0
  private prevZ=0
  private yaw=0
  private reach=0
  private distance=0
  private handA=0
  private handB=0
  private liftA=0
  private liftB=0
  private charge=0
  step=0
  hang=0
  reset(){
    this.attached=false
    this.reach=this.distance=this.charge=this.step=this.hang=0
    this.handA=this.handB=this.liftA=this.liftB=0
  }
  trunk(m:Motion,b:Bone[],grip:number,ladder:number,dt:number){
    const {grips,state,rungs,time}=m,p=m.progress??0
    const high=state==='hang'&&grips?.kind==='edge'
    this.hang=damp(this.hang,high?grip:0,16,dt)
    if(!grip&&!high&&!this.attached&&this.hang<.001)return
    let slide=0
    if(high&&grips?.left&&grips?.right){
      const x=(grips.left.x+grips.right.x)*.5,z=(grips.left.z+grips.right.z)*.5
      if(this.attached&&abs(angle(m.yaw-this.yaw))<.02)
        slide=clamp((x-this.prevX)*cos(m.yaw)-(z-this.prevZ)*sin(m.yaw),-dt,dt)
      this.prevX=x;this.prevZ=z;this.yaw=m.yaw
      this.attached=true
    }else this.attached=false
    this.reach=damp(this.reach,sat(abs(slide)/(dt*.887)),slide?25:16,dt)
    this.distance+=slide
    const stride=.268,q=this.distance/stride
    const hand=q-Math.floor(q),other=(hand+.5)%1
    const left=smooth(.497,.988,hand),right=smooth(.497,.988,other)
    const reach=this.reach*this.hang
    this.handA=reach*clamp((left-hand+.247)*stride-.059,-.118,0)
    this.handB=reach*clamp((right-other+.247)*stride+.059,0,.118)
    this.liftA=.032*reach*sin(PI*left)
    this.liftB=.032*reach*sin(PI*right)
    const side=sin(TAU*hand)*reach
    const steady=this.hang*(1-this.reach)
    const effort=steady*(.5+.5*sin(time*2.91))
    const highFoot=rungs&&state==='ladder'?clamp((rungs.feet[0].y-rungs.feet[1].y)/.31,-1,1):0
    const highHand=grips?.kind==='ladder'&&grips.left&&grips.right?
      clamp((grips.left.y-grips.right.y)/.31,-1,1):0
    const rungPhase=rungs&&state==='ladder'?mix(highFoot,-highHand,.4):sin(2*TAU*p-.42)
    this.step=damp(this.step,rungPhase*ladder,27,dt)
    this.charge=damp(this.charge,highHand*ladder,18,dt)
    const pull=state==='hang'?grip:grip*(1-smooth(.18,.89,p))
    const load=this.step
    const rail=m.grips?.kind==='edge'?m.grips.weight:0
    const vault=state==='vault'?sin(PI*p):0
    if(rungs?.crest){
      const h=rungs.crest,plant=smooth(0,.298,h)
      const transfer=sin(PI*plant)+.56*sin(PI*smooth(.381,.83,h))
      const exit=1-smooth(.761,1,h)
      b[4].position.y-=plant*((rungs.rise??0)+.046*exit)+.033*transfer
      b[4].position.x+=plant*exit*(.049-.093*smooth(.565,.848,h))
      b[6].rotation.x+=.249*plant*exit
      b[7].rotation.y+=.185*plant*exit-.252*transfer
      b[9].rotation.x+=.052*transfer
    }
    b[4].position.x+=.038*load+.02*side+.008*steady*sin(time*2.023)
    b[4].position.y+=.017*load*load+.015*effort-.015*abs(side)-.036*vault*vault
    b[4].position.z+=.019*effort+.021*reach-.026*ladder
    b[5].rotation.y-=.159*load+.106*side+.099*vault
    b[5].rotation.z-=.055*load
    b[6].rotation.y+=.112*load+.047*side+.012*effort
    b[6].rotation.x+=.02*ladder+.031*effort
    b[7].rotation.y+=.072*load+.141*side
    b[7].rotation.z+=.086*this.charge+.046*side+.031*effort
    b[8].rotation.x-=.109*pull+.075*ladder-.013*effort
    b[9].rotation.x-=.117*pull+.072*ladder+.035*rail
    b[9].rotation.y-=.095*load+.119*side
  }
  shoulder(b:Bone,side:number,grip:number){
    b.rotation.z+=side*(.108*grip-.033*this.hang)+.071*this.charge
    b.rotation.y-=side*.105*grip-.021*this.step
  }
  hand(side:number,point:Vector3){
    point.x+=side>0?this.handA:this.handB
    point.y+=side>0?this.liftA:this.liftB
  }
}
