import {type Bone,Euler,Quaternion,type Vector3} from 'three'
import {clamp,cos,half,max,mix,PI,sin,smooth,TAU,vec} from './math'
import {supportPose} from './relic-model'
import {exchangePose,exchangeRotation,exchangeTiming} from './relic-motion'
import {carryRest} from './people-carry'
import {braid,fingers,head,palmOffset,pocket,sides,tail,tieJoint,tip} from './student-rig'
import {type Plant,solve} from './student-rig-solve'

// Model-space offsets and animation curves for each of the five prop
// silhouettes. Hands share the contact points with the player rig.
const accents=[
  {x:.151,y:-.201,z:.234,yaw:.118,tilt:.391,bank:.111,drift:.112,lift:.152,beat:.242,body:.116,swing:.98,turn:-.246,bend:.32},
  {x:.111,y:-.139,z:.169,yaw:-.592,tilt:.149,bank:-.13,drift:.041,lift:.07,beat:.156,body:.108,swing:.59,turn:.198,bend:.18},
  {x:.097,y:-.143,z:.192,yaw:-.817,tilt:.283,bank:.173,drift:.055,lift:.108,beat:.168,body:.092,swing:1.19,turn:.337,bend:.419},
  {x:.168,y:-.101,z:.164,yaw:-.389,tilt:.092,bank:-.055,drift:.036,lift:.038,beat:.161,body:.153,swing:.29,turn:-.092,bend:.134},
  {x:.241,y:-.071,z:.173,yaw:-.501,tilt:-.068,bank:.086,drift:.018,lift:.021,beat:.239,body:.187,swing:.57,turn:-.176,bend:.217}
]
const frame=new Quaternion(),orientation=new Quaternion(),twist=new Quaternion()
const qMain=new Quaternion(),qFar=new Quaternion(),euler=new Euler()
const up=new Quaternion().setFromAxisAngle(vec(1,0,0),-half)
const exchange=vec(),single=vec(),present=new Quaternion()
const hook=vec(),hookQ=new Quaternion(),swingQ=new Quaternion(),neutral=new Quaternion()
const shoulder=vec(),other=vec(),point=vec(),far=vec(),shift=vec(),pole=vec()
const a=vec(),b=vec(),line=vec(),local=vec(),along=vec()
const arc=(t:number,start:number,peak:number,end:number)=>smooth(start,peak,t)*(1-smooth(peak,end,t))
export const freePalm=(id:number)=>id!==12&&id!==13&&id!==20
const radius=(chain:Bone[],k:number)=>chain[k+1].position.length()+chain[k+2].position.length()-.006
function limit(at:Vector3,r:number){
  line.subVectors(point,at)
  if(line.lengthSq()>r*r)point.copy(at).add(line.setLength(r))
}
// A bent elbow also has a minimum reach. Constrain the primary palm to
// a comfortable radius without losing the second contact at narrow turns.
function balanceHands(minimum:number,r:number){
  line.subVectors(point,a)
  if(line.lengthSq()>=minimum*minimum)return
  const d=along.subVectors(b,a).length()
  if(d<1e-6)return
  along.multiplyScalar(1/d)
  line.z=max(.021,line.z)
  line.normalize()
  const projection=line.dot(along)
  const lower=clamp((minimum*minimum+d*d-r*r)/(2*minimum*d),-1,1)
  if(projection<lower){
    line.addScaledVector(along,-projection)
    if(line.lengthSq()<1e-9)line.set(0,-1,0).addScaledVector(along,along.y)
    line.setLength(Math.sqrt(max(0,1-lower*lower))).addScaledVector(along,lower)
  }
  point.copy(a).addScaledVector(line,minimum)
}

// Keep the lower body connected to the same planted soles as the base walk.
// The independent upper-body animation may lower or bank the pelvis.
function ground(chain:Bone[],feet:Plant[],x:number,y:number,z:number,yaw:number,roll:number){
  const root=chain[0]
  root.position.x+=x;root.position.y-=y;root.position.z+=z
  root.rotation.y+=yaw;root.rotation.z+=roll
  frame.copy(root.quaternion).invert()
  for(let i=0;i<2;i++){
    const k=i?13:7,shoe=feet[i]
    line.subVectors(shoe.ankle,root.position).applyQuaternion(frame).sub(chain[k].position)
    pole.copy(shoe.bend).applyQuaternion(frame)
    orientation.setFromEuler(euler.set(shoe.pitch,shoe.yaw,shoe.bank,'YXZ')).premultiply(frame)
    solve(chain,k,line,orientation,pole,1)
  }
}

export type DisplayReach=(side:number,point:Vector3,orientation:Quaternion,weight:number,curl:number)=>void
export function displayPose(chain:Bone[],feet:Plant[],id:number,role:number,reach:DisplayReach,
    time:number,phase:number,speed:number,turn:number,style:number,weight:number,power:number,flash:number,reload:number){
  const spec=accents[style-1]
  if(!spec||weight<=.001||!supportPose[style])return 0
  const w=smooth(.013,.821,weight)
  if(w===0)return 0
  const focus=clamp(power,0,1),pulse=clamp(flash,0,1)
  const small=role===4,scale=small?.805:role===5?.962:1
  const occupied=!freePalm(id)
  const two=style!==1&&!occupied
  const beat=phase*TAU,walk=smooth(.019,1.46,speed),run=smooth(1.49,2.76,speed)
  const rest=sin(1.96*time+.413*id)
  const lilt=spec.swing*walk*sin(beat-.111*style)
  const bounce=spec.swing*walk*sin(beat*2-.33*style)
  const floating=.015*rest+.027*lilt+.009*turn
  // Anticipation, downward arc, rebound and recovery.
  // Both endpoints exactly match the ordinary pose, including the fingers.
  const t=clamp(reload,0,1)
  const {touch,release,present:appear,land,finish}=exchangeTiming[style]
  const transfer=exchangePose(style,t,exchange,true)
  // The belt hand crosses a longer arc than the supporting hand. Spread
  // its motion over the whole interval following release from the loop.
  const enter=clamp((t-.046)/(touch-.046),0,1)
  const show=occupied?mix(enter,smooth(0,1,enter),.31)*(1-smooth(land+.02,.922,t))*smooth(.42,.88,weight):transfer
  const handover=arc(t,release-.078,(release+appear)*.5,appear+.079)
  const rise=arc(t,0,touch,release)
  const dip=smooth(touch,release-.024,t)*(1-smooth(appear,land,t))
  const lift=arc(t,appear,land,finish)
  const nod=arc(t,appear+.038,land+.046,finish+.024)
  const settle=arc(t,land,land+.093,1)
  const sweep=sin(PI*t)**2
  const phaseOffset=sin(TAU*t)*sweep
  const weightShift=(style===5?1:style===4?.76:style===3?.46:.55)
  // Stagger the pulse across the body. Pose against the game clock so
  // sparse street updates do not lose the rebound or advance it twice.
  const age=clamp((1-pulse)*(style===3?1.308:1),0,1)
  const flick=.27*pulse**4+.91*arc(age,0,.152,.541)-.232*arc(age,.433,.674,.965)
  const impact=.092*pulse**3+.966*arc(age,.016,.243,.66)-.253*arc(age,.512,.742,1)
  const follow=arc(age,.093,.381,.794)-.232*arc(age,.661,.854,1)
  const echo=arc(age,.17,.492,.849)-.315*arc(age,.728,.894,1)
  const reaction=spec.beat*flick,body=spec.body*impact
  const after=spec.body*follow,trail=spec.body*echo
  const flutter=style===3?.009*sin(11.1*time)*focus:0
  ground(chain,feet,w*scale*(.0094*weightShift+.005*lilt-.022*dip+.013*lift-.043*body),
    w*scale*(.004+.009*weightShift+.023*dip+.007*settle+.068*body),
    w*scale*(.006*focus-.102*body-.011*dip),w*(.017-.066*sweep+.123*body),w*(.012*lilt-.02*weightShift))
  const chest=chain[1].rotation,skull=chain[head].rotation
  const chestTurn=.162*spec.yaw+(.121-.192*spec.turn)*dip-.073*lift+.023*lilt+.294*body
  // Give broad silhouettes room outside the cheek and hair, with the
  // neck counter-rotating to preserve the character's line of sight.
  const bank=style===5?.129:style===4?.077:0
  const counter=style===5?.172:style===4?.111:0
  chest.x+=w*((style===5?.082:style===4?.042:-.039)+.031*focus+.134*dip-.067*lift+.024*settle-body)
  chest.y+=w*(chestTurn+counter)
  chest.z+=w*(bank-.019*weightShift+.038*lilt+.085*phaseOffset-.317*body)
  skull.x+=w*(.133*dip-.042*rise-.077*nod+.028*settle-.031*focus+.43*body-.219*after-.012*run)
  skull.y+=w*(-counter-.817*chestTurn-.092*dip-.024*lilt)
  skull.z+=w*(-.96*bank+.018*weightShift-.018*lilt-.068*phaseOffset+.148*after)
  // In a deep bow carry part of the nod in the eyes. This leaves room for
  // the fringe even when a forward step coincides with the upper gesture.
  const bow=smooth(.21,.48,chain[0].rotation.x+chest.x+skull.x)
  const room=two?bow*(style===3?1.09:small?.85:.53):0
  skull.x-=w*room*.171
  chain[tail].rotation.x+=w*(.39*after-.23*trail+.062*dip-.047*nod)
  chain[tip].rotation.z+=w*(.09*phaseOffset+.013*turn-.341*trail)
  chain[pocket].rotation.z+=w*(.084*phaseOffset-.024*lilt+.263*trail)
  chain[tieJoint].rotation.x-=w*(.082*nod+.44*after-.11*trail)
  for(const s of sides){
    chain[braid(s)].rotation.z+=w*(.059*phaseOffset+.012*turn-.21*after*s)
    chain[braid(s)+1].rotation.x+=w*(.035*settle-.328*trail)
    const k=s<0?10:16
    const side=s>0?1:two?.873:.19+.696*show
    chain[k].position.y+=w*scale*(side*(.009*focus+.008*rise-.007*dip+.079*body)+(s<0?.012*lift-.007*handover:0))
    chain[k].position.z+=w*scale*(side*(.012*focus-.142*body+.007*lift)+(s<0?.024*show:0))
  }

  frame.multiplyQuaternions(chain[0].quaternion,chain[1].quaternion)
  shift.copy(chain[1].position).applyQuaternion(chain[0].quaternion).add(chain[0].position)
  shoulder.copy(chain[16].position).applyQuaternion(frame).add(shift)
  other.copy(chain[10].position).applyQuaternion(frame).add(shift)
  const angle=mix(spec.yaw,style===5?-.333:style===4?-.238:-.057,focus)+floating+.243*phaseOffset
    +spec.turn*show-.044*dip+.083*reaction
  const pitch=spec.tilt*(1-.94*focus)+.029*bounce+.051*run-.055*rise+.149*dip-.092*lift+.052*settle-reaction
  const roll=spec.bank*(1-.68*focus)+.036*lilt+.029*turn+.392*phaseOffset-spec.bend*dip+.107*lift-.263*reaction
  orientation.setFromEuler(euler.set(pitch,angle,roll,'YXZ'))
  point.set(scale*(spec.x+.018*room+(small&&two?.031:0)+.01*lilt+.012*rest+.026*dip-.014*lift-(two?0:.091*show))-.04*reaction,
    (shoulder.y+other.y)*.5+scale*(spec.y-.021*room-(small&&two?.041:0)+spec.lift*focus+.008*rest+.012*bounce+flutter
      +.026*rise-.038*dip+.038*lift-.024*settle+(two?.095:.22)*reaction),
    scale*(spec.z+spec.drift*focus+.016*walk*cos(beat-.274)-.011*run+.015*rise+.038*dip-.009*lift)
      -(two?.126:.193)*reaction)
  qMain.copy(orientation).multiply(up)
  // Project into the intersection of the two reachable palm regions. In
  // particular the shorter dock pattern must never stretch a forearm to
  // meet the same rigid prop. Both contacts follow one orientation.
  a.copy(shoulder).add(palmOffset(role,1,local).applyQuaternion(qMain))
  const mainRadius=radius(chain,16)
  if(two||show>0){
    // The same local path drives the two visible meshes. Transform it
    // through the moving prop once, before solving either arm. This
    // also works on a frame reached by a camera cut or a time jump.
    shift.fromArray(supportPose[style]);shift.x*=-1
    if(two)shift.lerp(exchange,show)
    else shift.copy(exchange)
    shift.applyQuaternion(orientation)
    qFar.setFromEuler(euler.set(-.961+.093*dip,-.084-.089*phaseOffset,1.12+.098*lift,'ZXY'))
      .premultiply(orientation)
    if(show>0){
      present.setFromEuler(euler.set(-1.134+.147*dip-.105*lift,-.113-.145*phaseOffset,
        .52+spec.bend+.142*handover,'ZXY'))
      exchangeRotation(style,t,euler,true)
      swingQ.setFromEuler(euler).slerp(neutral,.58)
      present.premultiply(swingQ).premultiply(orientation)
      qFar.slerp(present,two?show:1)
      // Let the forearm share the rotation at the outer edge of the arc.
      // Resolve the wrist offset again below so the palm stays on its mark.
      const wristDir=along.copy(chain[12].position).normalize().applyQuaternion(qFar)
      const approach=line.addVectors(point,shift).sub(other).normalize()
      swingQ.setFromUnitVectors(wristDir,approach).slerp(neutral,1-.654*show)
      qFar.premultiply(swingQ)
    }
    if(!two){
      limit(a,mainRadius)
      single.copy(point)
    }
    b.copy(other).add(palmOffset(role,-1,local).applyQuaternion(qFar)).sub(shift)
    const r=radius(chain,10)
    for(let i=0;i<4;i++){limit(a,mainRadius);limit(b,r)}
    balanceHands(.133*scale,r)
    if(!two)point.lerp(single,1-show)
    far.addVectors(point,shift)
  }else limit(a,mainRadius)
  // The fingers open between the two silhouettes, then curl around the
  // incoming colour. The carried bag or spoon can now return to the wrist.
  const curl=.814+.067*lift-.635*handover
  reach(1,point,qMain,w,.958-.047*sweep+.04*flick)
  if(two){
    const support=smooth(.094,.821,weight)
    reach(-1,far,qFar,support,mix(.71+.117*focus-.133*dip,curl,show))
  }else if(occupied){
    // Keep the existing hand-held school accessory level.
    twist.copy(frame).multiply(chain[10].quaternion).multiply(chain[11].quaternion).invert()
    chain[12].quaternion.slerp(twist,w)
    fingers(chain,-1,1,0,0,0,w)
  }else{
    const upper=chain[10].rotation,fore=chain[11].rotation,wrist=chain[12].rotation
    upper.x=mix(upper.x,-.23+.108*lilt-.331*sweep-.181*phaseOffset,w)
    upper.z=mix(upper.z,-.216-.126*walk-.182*lift-.142*dip,w)
    fore.x=mix(fore.x,-.901-.217*focus-.295*sweep+.095*rest,w)
    fore.z=mix(fore.z,.329+.038*rest+.202*dip-.187*lift,w)
    wrist.x=mix(wrist.x,.167+.122*dip-.059*reaction,w)
    wrist.z=mix(wrist.z,.054-.194*phaseOffset+.238*dip,w)
    fingers(chain,-1,.36+.048*rest-.18*lift,.154+.314*lift,0,0,w)
  }
  if(occupied){
    // Pass the school accessory to its belt loop before crossing the
    // torso, and match the same contact again on the way back.
    // The bag is already near the belt while the other hand is busy.
    // On interruption, return to this contact before easing the arm down.
    const place=smooth(0,.032,t)*(1-smooth(.96,1,t))
    const grasp=mix(.702*w,smooth(.013,.225,weight),place)
    carryRest(id,hook,hookQ)
    hook.applyQuaternion(chain[0].quaternion).add(chain[0].position)
    hookQ.premultiply(chain[0].quaternion)
    if(show>0){
      const round=4*show*(1-show)
      hook.lerp(far,show)
      hook.x-=.057*round;hook.z+=.086*round*show
      hookQ.slerp(qFar,Math.min(show,smooth(.046,touch+.049,t)))
    }
    reach(-1,hook,hookQ,grasp,mix(1,curl,show))
  }else if(!two&&show>0)reach(-1,far,qFar,w*show,curl)
  if(handover>0)fingers(chain,-1,curl,.49*handover,0,0,handover*w)
  return w*(.466*dip-.126*nod-.081*focus+.218*room+.44*after)
}
