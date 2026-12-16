import {Euler,Quaternion,type Bone,type Group,type Vector3} from 'three'
import {clamp,cos,damp,max,mix,sat,sin,smooth,vec,type Pt} from './math'
import {supportPose} from './relic-model'
import {exchangeRotation,exchangeTiming} from './relic-motion'
import {GestureMotion} from './avatar-gesture'
import type {Motion} from './kisaki'

export type GearPose={weight:number;style:number;pulse:number;aim:number;swap:number;reload:number;shoulder?:number}

// Choreography for five fictional costume props. Positions mark the palm
// centre in the avatar frame. The last view uses the same animated skeleton.
interface Silhouette {
  low:Pt;high:Pt;eye:Pt
  angle:Pt;dash:Pt
  spine:Pt;balance:Pt
  rhythm:Pt;elbow:Pt
  change:Pt;flourish:Pt;accent:Pt;hand:Pt;outside:Pt
}
const poses:Silhouette[]=[
  { // Light, loose one-handed arc, the free arm keeps its walking rhythm.
    low:[-.297,1.024,.213],high:[-.218,1.208,.382],eye:[-.145,1.193,.298],
    angle:[.574,-.452,-.181],dash:[-.019,.074,.082],
    spine:[.026,.095,-.016],balance:[-.009,.008,.017],
    rhythm:[.028,.019,.079],elbow:[-1.27,-1.16,.177],
    change:[-.123,1.248,.338],flourish:[-.044,.42,.75],accent:[.138,.021,.265],
    hand:[-.177,-.369,.247],outside:[.174,.307,1.359]
  },
  { // Broad diagonal across the body with a longer, even stride.
    low:[-.169,1.036,.176],high:[-.163,1.154,.214],eye:[-.156,1.208,.262],
    angle:[.198,.397,-.131],dash:[-.018,.023,.029],
    spine:[.144,-.209,-.028],balance:[-.016,.024,.029],
    rhythm:[.016,.011,.032],elbow:[-.917,-1.27,.118],
    change:[-.124,1.257,.313],flourish:[.084,.59,.82],accent:[.088,.014,.227],
    hand:[-.224,-.228,.372],outside:[.15,.107,1.53]
  },
  { // Short, springy profile. Cross-body travel increases at a run.
    low:[-.153,1.012,.206],high:[-.189,1.154,.271],eye:[-.15,1.209,.267],
    angle:[.346,.594,.208],dash:[.033,.099,-.009],
    spine:[.112,-.134,.028],balance:[.012,.029,.023],
    rhythm:[.029,.018,.049],elbow:[-1.27,-.83,.232],
    change:[-.11,1.267,.331],flourish:[.112,.607,.817],accent:[.073,.012,.163],
    hand:[.156,-.349,.276],outside:[.179,.189,1.452]
  },
  { // A slower floating line, with a quiet shoulder and a delayed gaze.
    low:[-.157,1.098,.193],high:[-.134,1.186,.21],eye:[-.151,1.20,.247],
    angle:[.156,.328,.056],dash:[-.009,-.045,.006],
    spine:[.158,-.251,.024],balance:[-.008,.021,.041],
    rhythm:[.011,.006,.019],elbow:[-.823,-1.37,.171],
    change:[-.136,1.248,.297],flourish:[.126,.509,.71],accent:[.117,.018,.391],
    hand:[-.159,-.327,.422],outside:[.15,.107,1.53]
  },
  { // Oversized silhouette high on the right, hips counterbalance the arc.
    low:[-.211,1.143,.178],high:[-.191,1.189,.191],eye:[-.204,1.194,.266],
    angle:[.061,.162,-.05],dash:[.012,-.034,-.024],
    spine:[.209,-.311,.078],balance:[.029,.052,.056],
    rhythm:[.014,.014,.015],elbow:[-.521,-1.48,.074],
    change:[-.151,1.231,.245],flourish:[.104,.647,.42],accent:[.147,.029,.468],
    hand:[-.348,-.17,.274],outside:[.063,.059,.44]
  }
]

const offset=vec(),view=vec(),target=vec(),wrist=vec(),front=vec(),angle=new Euler(0,0,0,'YXZ')
const look=new Quaternion(),gesture=new Quaternion()
const fingerAxis=vec(),knuckleAxis=vec(),centre=vec()
const beat=(q:number,a:number,b:number,c:number,d:number)=>smooth(a,b,q)*(1-smooth(c,d,q))

export class GearMotion {
  readonly motion=new GestureMotion()
  weight=0
  support=0
  aim=0
  pulse=0
  lift=0
  pitch=0
  heading=0
  roll=0
  lean=0
  twist=0
  bank=0
  drop=0
  shift=0
  spread=0
  head=0
  focus=0
  leftWeight=0
  exchangeWeight=0
  rightPole=-1
  leftPole=-1
  leftForward=0
  leftAngle=0
  open=0
  tight=0
  shoulder=0
  private swap=0
  private reload=0
  private glide=0
  private camera=0
  private shoulderMix=0
  private portrait=0
  private pitchView=0
  private yawView=0
  private gait=0
  private age=10
  private prior=0
  private accent=0
  private wind=0
  private arc=0
  private cover=0
  private returnLift=0
  private eyeY=0
  private liftEye=0
  private pose=poses[0]
  private blend=1
  private running=0
  private select=0
  private handTurn=new Quaternion()
  private contact=vec()
  readonly rotation=new Quaternion()
  readonly right=vec()
  readonly left=vec()
  reset(){
    this.weight=this.support=this.aim=this.pulse=this.lift=this.swap=this.reload=this.glide=0
    this.pitch=this.heading=this.roll=this.lean=this.twist=this.bank=this.drop=this.shift=this.spread=0
    this.camera=this.shoulderMix=this.pitchView=this.yawView=this.gait=this.running=this.prior=this.accent=0
    this.open=this.tight=this.focus=this.head=this.shoulder=this.leftWeight=this.exchangeWeight=0
    this.leftForward=0
    this.motion.reset()
    this.arc=this.cover=this.returnLift=this.wind=this.liftEye=0
    this.age=10;this.select=0;this.blend=1
  }
  update(pose:GearPose,m:Motion,dt:number,allowed:number,move:number,run:number,phase:number,aspect:number){
    const style=clamp(Math.round(pose.style),0,5)
    const was=this.weight
    this.weight=style?sat(pose.weight)*allowed:0
    if(!style||this.weight<.0005){this.reset();return}
    const form=this.pose=poses[style-1]
    const fresh=was<.0005||!this.select
    const switched=style!==this.select
    const spring=fresh?999:style===5?14:style===4?18:26
    if(switched){this.age=10;this.prior=0;this.motion.reset()}
    this.select=style
    this.camera=damp(this.camera,m.firstPerson?1:0,fresh?999:19,dt)
    // The lightest prop is small enough to disappear behind the back.
    // Carry the pose across the chest when looking over the other shoulder.
    const side=sat(.5-.5*(pose.shoulder??1))
    this.shoulderMix=fresh?side:this.shoulderMix+
      clamp(damp(this.shoulderMix,side,11,dt)-this.shoulderMix,-3.65*dt,3.65*dt)
    const other=style===1?this.shoulderMix:0
    this.portrait=1-smooth(.565,1.11,aspect)
    this.blend=1-Math.exp(-(spring+17*this.camera)*dt)
    const viewWeight=max(this.camera,this.aim,.48*this.lift)
    const pitchInput=mix(m.lookPitch??0,m.viewPitch??m.lookPitch??0,viewWeight)
    const yawInput=mix(m.look??0,m.viewYaw??m.look??0,viewWeight)
    this.pitchView=damp(this.pitchView,clamp(pitchInput,-.931,1.238),fresh?999:45,dt)
    this.yawView=damp(this.yawView,clamp(yawInput,-.71,.71),fresh?999:33,dt)
    this.aim=damp(this.aim,sat(pose.aim),fresh?999:24,dt)
    this.swap=damp(this.swap,sat(pose.swap),33,dt)
    this.gait=damp(this.gait,move,16,dt)
    this.running=damp(this.running,run,18,dt)
    // A visual accent starts on the rising edge and finishes on its own
    // clock. Repeated beats can overlap without snapping the wrists.
    const input=sat(pose.pulse)
    this.age=input-this.prior>.22?dt*.71:this.age+dt
    this.prior=input
    const q=this.age/form.accent[2]
    const progress=sat(pose.reload??0)
    const motion=this.motion
    motion.sample(style,q,progress,dt,m.state==='jump'||m.state==='fall',m.vy,m.landing??0,this.camera)
    exchangeRotation(style,progress,angle)
    this.handTurn.setFromEuler(angle)
    this.pulse=sat(.71*motion.hand+.43*motion.shoulder)
    this.accent=motion.hand+.106*motion.shoulder
    const r=progress
    const {touch,release,present,land,finish}=exchangeTiming[style]
    this.reload=damp(this.reload,beat(r,0,touch+.016,land,finish),52,dt)
    this.wind=damp(this.wind,beat(r,0,touch*.74,touch,release)-.52*beat(r,present,land,land+.02,finish),38,dt)
    this.glide=damp(this.glide,motion.exchange,48,dt)
    // Small silhouettes need time to clear the sleeve in both shoulder views.
    const primary=style===1,short=primary||style===3
    const pass=beat(r,touch,release,present,land)
    const linger=short?beat(r,touch-.024-.049*other,release-.121+.038*other,present+.104,land+.025):pass
    this.arc=damp(this.arc,mix(linger,pass,this.camera),42,dt)
    this.cover=damp(this.cover,beat(r,0,touch+.023,land+.015,finish),51,dt)
    this.returnLift=damp(this.returnLift,beat(r,present,land,land+.023,finish),38,dt)
    const lifted=max(this.aim,1-smooth(.117,.422+form.accent[2]*.5,this.age))
    this.lift=damp(this.lift,lifted, lifted>this.lift?32:12,dt)
    const stage=this.lift*(1-this.reload*.85)*(1-this.swap*.93)
    this.liftEye=stage
    const eye=this.camera,relax=1-stage,step=this.gait*(1-.76*stage)
    const overhead=eye*smooth(.039,.718,-this.pitchView)
    const bounce=.42+.58*run,quiet=step*bounce*(1-.52*eye)
    this.support=damp(this.support,primary?smooth(.41,.95,this.aim):1,spring,dt)
    const gather=beat(progress,0,touch,land+.034,1)
    this.leftWeight=max(this.support,motion.exchange,gather)
    this.exchangeWeight=this.weight*motion.exchange
    this.open=sat(.062*this.glide+.14*this.swap+.282*motion.relax+.116*(gather-motion.exchange))
    this.tight=(.147+.193*stage+.173*this.pulse)*(1-.32*this.reload)
    this.shoulder=stage*.049+.026*this.wind+.038*motion.rise+.026*motion.air
    // Stagger the head, thorax, and hips through the costume change.
    this.lean=damp(this.lean,form.spine[0]+.036*stage+.046*this.reload+.054*motion.load-.039*motion.rise-
      eye*(.071*smooth(.27,1.02,this.pitchView)+.045*run),spring,dt)
    // From behind, the hands pass beside the hair and the wide sleeve.
    // Turn the chest first so the elbows can follow without stretching.
    const outside=(1-eye)*this.arc*(style===5?.61:primary?mix(1.252,-1.03,other):short?1.15:1)
    this.twist=damp(this.twist,form.spine[1]-.478*outside+mix(-.105,.103,eye)*this.reload-.115*this.swap+
      this.yawView*(.22+.12*eye)+.021*sin(phase-.48)*step+motion.turn,spring,dt)
    this.bank=damp(this.bank,form.spine[2]+(short?.198:.127)*outside+.056*this.glide-.046*this.returnLift+.35*motion.cant+
      .022*quiet*sin(phase)+.056*overhead,spring,dt)
    this.shift=damp(this.shift,form.balance[0]-.04*outside+.021*this.glide-.017*this.returnLift+.016*motion.load-
      .021*motion.chest,spring,dt)
    this.drop=damp(this.drop,form.balance[1]*(1-.74*overhead)+.021*motion.chest+
      .021*this.glide+.027*motion.pressure-.009*this.returnLift,spring,dt)
    this.spread=damp(this.spread,form.balance[2]*(1+.38*stage),spring,dt)
    this.head=.12*this.reload+.092*motion.load-.057*motion.head+(style===4?.061:style===5?-.042:.018)*stage-
      .051*this.returnLift
    this.focus=stage+.24*this.accent
    this.rightPole=damp(this.rightPole,form.elbow[0]+.18*this.reload+.109*this.swap+.127*motion.shoulder,spring,dt)
    this.leftPole=damp(this.leftPole,form.elbow[1]+.13*this.glide-.311*motion.display+.099*motion.rise,spring,dt)
    // The free arm comes around the front of the tunic as it crosses
    // the chest. Return to the original elbow plane for the open pose.
    this.leftForward=primary?(1-eye)*(beat(r,0,.048,touch+.045,release-.095)+
      beat(r,present+.111,land-.004,finish,1)):0
    this.leftAngle=damp(this.leftAngle,form.elbow[2]-.21*this.glide+.095*this.arc,spring,dt)
    const axis=.127*step*run*relax
    const rotationPitch=form.angle[0]*relax+.015*stage
    const pitch=mix(rotationPitch+axis,.088-.049*stage+.055*smooth(.27,1,this.pitchView),eye)+
      this.pitchView*mix(.42+.53*stage,1,eye)+form.rhythm[1]*2*quiet*cos(phase*2-.22)
    const turn=mix(form.angle[1]*relax+(primary?-.073:style===3?-.045:.023)*stage+.142*run*relax*(primary?-.51:1),
      (style===5?.031:.073)-.044*stage,eye)
    const [dip,across,tilt]=form.flourish
    const lowered=mix(pitch,dip+this.pitchView*mix(.42,1,eye),this.reload)
    // When looking up the shoulders can no longer follow both hands.
    // Keep the larger silhouettes cradled near the shoulders through the arc.
    this.pitch=damp(this.pitch,lowered+overhead*this.reload*(style===5?.61:.092)+
      .461*this.swap-.094*this.wind-.059*this.returnLift+
      .071*motion.load-.11*motion.rise+.054*motion.air,spring+eye*13,dt)
    const profile=mix(form.outside[1],.781,other)-.235*this.arc
    const viewTurn=mix(across,style===5?.117:-.121+(style===4?.09:-.18)*overhead,this.portrait)
    this.heading=damp(this.heading,mix(turn,mix(profile,viewTurn,eye),this.cover)+this.yawView*mix(.52,1,eye)+
      quiet*form.rhythm[0]*sin(phase)-.27*this.swap+.52*motion.turn,spring+eye*13,dt)
    const turnOut=tilt-mix(form.outside[2],-.41,other)*outside
    this.roll=damp(this.roll,mix(form.angle[2]*(.19+.81*relax),turnOut,this.reload)+.053*quiet*sin(phase-.14)-
      .39*this.swap-.085*this.wind+.128*tilt*this.arc+.58*motion.cant,spring,dt)
    this.rotation.setFromEuler(angle.set(this.pitch-form.accent[0]*this.accent,
      this.heading+.46*motion.roll,this.roll+motion.roll))
    this.contact.fromArray(supportPose[style]).lerp(motion.target,motion.exchange)
  }
  private screen(p:Vector3,x:number,y:number,z:number){
    p.set(x,y,z).applyQuaternion(look)
    p.x+=.035*sin(this.yawView)
    p.z+=.035*cos(this.yawView)
    p.y+=this.eyeY
    return p
  }
  position(drop:number,forward:number,lateral:number,time:number,phase:number,shoulder:Vector3,bend:number,root:Group,chest:Bone){
    const {low,high,eye,dash,rhythm,change,accent}=this.pose
    const motion=this.motion
    const stage=this.liftEye,step=this.gait*(1-.76*stage),run=this.running
    const speed=step*(.38+.62*run),flow=speed*sin(phase-.17),bob=speed*cos(phase*2-.71)
    const swing=step*(.33+.67*run)*cos(phase-.32)
    target.set(
      mix(low[0],high[0],stage)+lateral*.67+dash[0]*run*(1-stage)+rhythm[0]*flow,
      mix(low[1],high[1],stage)+drop+.005*sin(2.12*time)+dash[1]*run*(1-stage)-rhythm[1]*bob,
      mix(low[2],high[2],stage)+forward*.56+dash[2]*run*(1-stage)+rhythm[2]*swing)
    target.y-=.143*sin(this.pitchView)
    const other=this.select===1?this.shoulderMix:0
    const crossing=.226*other*(1-other)
    target.lerp(offset.set(-.267+lateral*.39-mix(this.pose.outside[0],-.48,other)*this.arc,
      change[1]-.047+drop+mix(.061,-.027,other)*this.arc,
      mix(.201+.022*other,.187,this.support)+forward+(mix(-.051,.03,other)+crossing)*this.arc),this.reload)
    // In first person the camera is independent from the head bone.
    // Follow the camera frame without inheriting the full gait oscillation.
    if(this.camera>.001){
      const down=smooth(.23,1.115,this.pitchView),up=smooth(.087,.783,-this.pitchView)
      this.eyeY=1.348-.362*bend
      const large=this.select===5?1:this.select===4?.57:0
      const clearance=this.select===5?beat(-this.pitchView,-.016,.204,.53,.85):0
      const spread=this.select===4?.034:this.select===1?.065:this.select===3?.067:.045
      const x=mix(eye[0]+.031*stage,change[0],this.cover)+.28*rhythm[0]*flow-
        (.068-.019*this.portrait)*down+.016*large*up+.013*clearance-
        spread*this.cover*this.portrait*(.74+.26*this.arc)
      const y=mix(eye[1]+(.024-.019*large)*stage,change[1],this.reload)-1.348-
        .34*rhythm[1]*bob+.003*sin(time*2.14)+(.036+.024*large)*up+.023*clearance+
        .013*this.arc
      // A steep downward view can otherwise fold the wrist back into
      // the shoulder as the torso rises through a running step.
      const z=mix(eye[2]+(.043-.032*this.support)*stage,change[2],this.reload)-.035+
        .263*rhythm[2]*swing-(.066-.038*this.reload)*up+(.117+.084*motion.display)*down
      look.setFromEuler(angle.set(this.pitchView,this.yawView,0))
      target.lerp(this.screen(view,x,y,z),this.camera)
    }
    target.x+=.19*motion.roll-.047*this.swap+.017*motion.load-.026*motion.rise
    if(this.select===5){
      // Let the main arm fold in as the other wrist returns to the front.
      const fold=(1-this.camera)*this.reload
      target.x+=.071*fold
      target.y+=.045*this.camera*this.returnLift
      target.z-=.03*fold
    }
    target.y+=.022*this.wind+.029*this.returnLift+.88*accent[1]*this.accent-.145*this.swap-.014*this.arc+
      .019*motion.rise-.006*motion.load+motion.drift(this.camera)
    target.z+=.025*this.returnLift-.016*this.wind-accent[1]*(1.37*this.accent+.51*motion.chest)+
      .016*motion.load-.021*motion.rise
    // The wrist travels around the rib cage when the view pitches down.
    // Correct in chest space, including the current moving shoulder frame.
    front.set(-.019,0,-.064).applyQuaternion(this.rotation)
    wrist.copy(target).add(front)
    chest.worldToLocal(root.localToWorld(wrist))
    const room=1.126-Math.hypot(wrist.x/.14,(wrist.y-.052)/.229,wrist.z/.105)
    if(room>0){
      wrist.x-=.154*room
      wrist.z+=.053*room
      target.copy(root.worldToLocal(chest.localToWorld(wrist))).sub(front)
    }
    if(this.leftWeight>.003){
      // Use the current contact and wrist roll for the reach limit.
      // The left palm and the moving artwork share the same local path.
      this.hand(1,fingerAxis,knuckleAxis)
      centre.crossVectors(knuckleAxis,fingerAxis)
      offset.copy(this.contact).applyQuaternion(this.rotation).add(target)
        .addScaledVector(fingerAxis,-.064).addScaledVector(centre,.019)
        .addScaledVector(knuckleAxis,-.003).sub(shoulder)
      const span=offset.length()
      if(span>.437)target.addScaledVector(offset,-this.leftWeight*clamp((span-.437)/span,0,.27))
      const floor=mix(.132+forward*.63,.112-.042*smooth(.382,1.06,this.pitchView),this.camera)
      target.z=max(floor,target.z)
    }
    this.right.lerp(target,this.blend)
  }
  hand(side:number,fingers:Vector3,knuckles:Vector3){
    if(side<0){
      fingers.set(0,0,1)
      knuckles.set(0,1,0)
    }else{
      fingers.set(-cos(this.leftAngle),sin(this.leftAngle),0)
      knuckles.set(0,0,1)
      if(this.motion.exchange>.001){
        const [x,y,z]=this.pose.hand
        const f=this.motion.exchange
        const turn=this.select===1?this.shoulderMix*(1-this.camera)*this.arc:0
        const outward=(this.select===1?mix(1.48,-1.05,this.shoulderMix):this.select===3?1.23:0)*(1-this.camera)
        gesture.setFromEuler(angle.set(f*(x+.115*this.wind+.16*turn),f*(y-.182*this.arc+.419*turn),
          f*(z+(.204+outward)*this.arc-.156*this.motion.relax)))
        gesture.premultiply(this.handTurn).premultiply(this.rotation)
        fingers.applyQuaternion(gesture)
        knuckles.applyQuaternion(gesture)
        return
      }
    }
    fingers.applyQuaternion(this.rotation)
    knuckles.applyQuaternion(this.rotation)
  }
  finger(index:number){
    // Offset the release across the four fingers so the open palm fans
    // out softly, then gather the fingertips in the opposite order.
    const phase=(index-1.5)*.136
    return sat(this.open+phase*(this.cover-this.returnLift)*this.glide)
  }
  exchange(anchor:Group,root:Group,hand:Bone){
    offset.set(.036,-.056,.003)
    anchor.position.copy(root.worldToLocal(hand.localToWorld(offset)))
    anchor.quaternion.copy(this.rotation)
  }
  attach(anchor:Group,root:Group,hand:Bone){
    offset.set(-.036,-.056,.003)
    root.worldToLocal(hand.localToWorld(offset))
    anchor.position.copy(offset)
    anchor.quaternion.copy(this.rotation)
    this.left.copy(this.contact).applyQuaternion(this.rotation).add(anchor.position)
    this.left.x+=.245*(1-this.leftWeight)*this.leftForward
  }
}
