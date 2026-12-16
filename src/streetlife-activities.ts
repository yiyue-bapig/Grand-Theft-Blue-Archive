import {type Bone,Euler,Quaternion,Vector3} from 'three'
import {abs,clamp,cos,max,mix,sin,smooth,PI,vec} from './math'
import {routine} from './streetlife-routine'
import {legScale,legX,lower,fitJoint} from './streetlife-size'
import {aux,braid,fingers,front,rear,sides,tieJoint} from './student-rig'
import {solve} from './student-rig-solve'

export type Duty='exercise'|'guard'|'clerk'|'merchant'|'visitor'|'classmate'
export type Service='buns'|'sweets'|'tea'|'bakery'|'noodles'
export type Post=[Duty,number,number,number,number,number,Service?]
export const posts:Post[]=[
  // Main landing and upper outer gallery, facing the approach road.
  ['guard',146.87,0,-12.71,-1.4,12],['guard',146.87,0,-7.29,-1.74,13],
  ['guard',160.91,3.6,-12.36,-1.4,13],['guard',160.91,3.6,-7.64,-1.74,12],
  ['clerk',146.1,0,-15.42,-Math.PI/2,14],['clerk',159.921,3.6,-15.42,-Math.PI/2,15],
  ['merchant',17.2,0,-93.08,0,20],['merchant',-17.2,0,-93.08,0,21]
]
for(const [i,z] of [-40,-43.2].entries()){
  for(const [j,x] of [-26,-23,-19,-16].entries())posts.push(['exercise',x,.041,z,0,16+(j+2*i)%4])
}

// Use the work aisles behind the displays, where both feet reach the floor.
// The freestanding produce carts have solid display beds and no such aisle.
export const schoolPosts:Post[]=[
  ['merchant',-53.51,0,-111.164,.048,20,'buns'],
  ['merchant',-91.208,0,-114.483,-.072,21,'sweets'],
  ['merchant',-57.776,0,-100.563,Math.PI+.07,21,'tea'],
  ['merchant',-74.664,0,-73,-.086,20,'bakery'],
  ['merchant',-67.075,.083,-120.56,-Math.PI/2,20,'noodles'],
  // One pair by the playground, the other beside the two art tables.
  ['classmate',-115.094,.076,-9.102,.492,2],
  ['classmate',-114.1,.076,-7.442,-1.236,3],
  ['classmate',-120.26,.161,-34.86,-.777,5],
  ['classmate',-120.48,.161,-31.14,-1.936,6]
]

function lean(b:Bone,weight:number,x:number,y:number,z:number){
  const r=b.rotation
  r.set(mix(r.x,x,weight),mix(r.y,y,weight),mix(r.z,z,weight))
}

// Solve on the actual fitted thigh and shin. Express the target in pelvis
// space so a twist of the waist doesn't twist the shoes on the pavement.
function sole(b:Bone[],s:number,w:number,width:number,fore:number,up=0){
  const k=s<0?7:13
  inverse.copy(b[0].quaternion).invert()
  wrist.set(width*s,lower(.074)+up*.313,fore)
    .sub(b[0].position).applyQuaternion(inverse).sub(b[k].position)
  palm.setFromEuler(pose.set(.241*up,.095*s,0,'YXZ')).premultiply(inverse)
  pole.set(s*(.11+.08*up),.241*up,1).applyQuaternion(inverse)
  solve(b,k,wrist,palm,pole,w)
  b[aux(s)+4].rotation.x*=1-w
}

// All students follow the same four eight-count exercises. A small lead
// for the supporting foot and a delay in each wrist keep the rhythm while
// allowing the four outfits in a line to have individual timing.
function drill(b:Bone[],clock:number,weight:number,style:number){
  const time=clock+.027*sin(style*1.77)
  const {lift,open,bend,twist,squat,knee}=routine(time)
  const stride=routine(time+.068),hands=routine(time-.077)
  const sway=sin(3.09*clock+style*1.67)
  const shift=-.091*stride.knee-.038*stride.bend
  const hips=.767-.222*squat-.016*abs(knee)-.004*abs(twist)
  const hip=b[0].position
  hip.set(mix(hip.x,shift*legX,weight),mix(hip.y,lower(hips),weight),mix(hip.z,-.139*squat*legScale,weight))
  lean(b[0],weight,0,.125*twist,-.034*bend)
  lean(b[1],weight,.402*squat+.076*abs(knee)-.042*lift,.628*twist,-.343*bend)
  lean(b[2],weight,-.23*squat-.065*lift,.138*twist,.041*bend+.016*sway)
  lean(b[3],weight,.174+.063*sway-.157*squat,-.274*twist,.38*bend)
  lean(b[21],weight,.078*sway,.092*twist,.147*bend)
  lean(b[front],weight,-.562*squat-.848*abs(knee),.037*twist,.093*bend)
  lean(b[rear],weight,.106+.226*squat,-.076*twist,.081*bend)
  lean(b[tieJoint],weight,-.04-.286*hands.squat,.089*hands.twist,.271*hands.bend)
  for(let j=0;j<2;j++){
    const side=j?1:-1,k=7+j*6
    const raise=max(0,knee*side)
    sole(b,side,weight,.116*legX,.249*raise,raise)
    lean(b[aux(side)+5],weight,-.359*squat-.763*raise,.011*side,.094*side*raise)
    lean(b[braid(side)],weight,.11-.195*hands.squat,-.238*hands.twist,.315*hands.bend)
    const spread=.058+1.38*open+1.17*lift-.72*max(0,bend*side)-.46*squat
    b[k+3].position.y+=weight*(.018*lift+.01*open)
    lean(b[k+3],weight,.021-1.56*squat-.69*raise,.065*side,side*spread)
    lean(b[k+4],weight,-.195+.124*open-.74*raise,.028*side,side*(.026+.14*hands.lift))
    lean(b[k+5],weight,-.021+.147*hands.lift,.24*side*open,side*(.043*sway+.196*hands.lift))
    fingers(b,side,.14+.28*raise,.42*open+.22*lift,0,0,weight)
  }
}

// Solve in the chest frame. The pose is driven by the contact point of the
// fingers on the earpiece or the centre of a handle, not by the wrist pivot.
// All directions in the arm chain are measured after the garment fitting.
const hipHeight=lower(.778)
const body=(x:number,y:number,z:number)=>vec(...fitJoint(x,y,z,false))
const chest=body(0,.868,0)
const ear=vec(...fitJoint(.16,1.323,.028,true,2)).sub(vec(...fitJoint(0,1.231,0,true,2)))
const fingertip=vec(.00398,-.11451,.02294)
const handle=body(-.2,.648,0).sub(body(-.218,.716,0))
const hand=body(.204,.651,.008).sub(body(.218,.716,0))
const palmGoal=vec(),pole=vec(),along=vec(),bend=vec(),unit=vec(),wrist=vec(),offset=vec()
const pose=new Euler(),palm=new Quaternion(),upper=new Quaternion(),fore=new Quaternion(),inverse=new Quaternion(),roll=new Quaternion()
function reach(b:Bone[],k:number,w:number,contact:Vector3){
  const elbow=b[k+1].position,lower=b[k+2].position,L=elbow.length(),R=lower.length()
  wrist.copy(palmGoal).sub(b[k].position).sub(offset.copy(contact).applyQuaternion(palm))
  const d=clamp(wrist.length(),abs(L-R)+.001,L+R-.0005)
  along.copy(wrist).normalize()
  pole.addScaledVector(along,-pole.dot(along)).normalize()
  const ratio=(d*d+L*L-R*R)/(2*d)
  bend.copy(along).multiplyScalar(ratio).addScaledVector(pole,Math.sqrt(max(0,L*L-ratio*ratio)))
  upper.setFromUnitVectors(unit.copy(elbow).normalize(),offset.copy(bend).normalize())
  inverse.copy(upper).invert()
  along.multiplyScalar(d).sub(bend).applyQuaternion(inverse).normalize()
  fore.setFromUnitVectors(unit.copy(lower).normalize(),along)
  inverse.multiplyQuaternions(upper,fore).invert().multiply(palm)
  // Place axial roll through the forearm rather than pinching the wrist seam.
  // The twist axis runs along the actual forearm, so neither contact moves.
  const t=unit.x*inverse.x+unit.y*inverse.y+unit.z*inverse.z
  roll.set(unit.x*t,unit.y*t,unit.z*t,inverse.w).normalize()
  fore.multiply(roll)
  inverse.premultiply(roll.invert())
  b[k].quaternion.slerp(upper,w)
  b[k+1].quaternion.slerp(fore,w)
  b[k+2].quaternion.slerp(inverse,w)
}

function postLegs(b:Bone[],w:number,phase:number,spread:number,load=0){
  // Keep the shoes level while changing the weight on each leg.
  const shift=.014*sin(phase*.86)+load*.029,kneel=.007+.002*cos(phase*1.63)+abs(load)*.014
  const y=hipHeight-kneel
  b[0].position.x=mix(b[0].position.x,shift,w)
  b[0].position.y=mix(b[0].position.y,y,w)
  b[0].position.z=mix(b[0].position.z,.014*abs(load),w)
  lean(b[0],w,0,-.031*load,-.327*shift)
  for(const s of sides)sole(b,s,w,.078*legX+spread,.024*s)
}

function guard(b:Bone[],w:number,phase:number,ack:number,style:number){
  const sway=sin(phase*1.67)
  const adjust=(style===12?.038:-.043)+.041*sin(phase*1.233)+.023*ack
  const listen=max(smooth(.26,.84,ack),smooth(.226,.817,cos(phase*.76)))
  const scan=clamp(sin(phase*.798)*1.26,-1,1)*(1-listen)
  postLegs(b,w,phase,.044,.42*listen)
  lean(b[1],w,.007+.007*sway+.034*ack,.046*ack+.104*scan,.004*sway-.021*listen)
  b[2].rotation.y*=1-.693*w*listen
  b[2].rotation.y+=w*(.319*scan+.027*(1-listen)*sin(phase*2.161))
  b[2].rotation.x+=w*(.063*ack+.014*sway)
  b[2].rotation.z-=.047*listen*w
  b[16].position.y+=.017*w*listen
  // Negative-X hand carries the case. Cancel the arm and chest rotation at
  // the wrist so the bottom remains horizontal while the guard looks around.
  lean(b[10],w,.071+.014*sway,-.043,-.102)
  lean(b[11],w,-.109-.019*sway,.061,.016)
  inverse.multiplyQuaternions(b[0].quaternion,b[1].quaternion).multiply(b[10].quaternion).multiply(b[11].quaternion).invert()
  b[12].quaternion.slerp(inverse,w)
  fingers(b,-1,1,0,0,0,w)
  // Keep one fingertip on the receiver as the head turns. A small change
  // of wrist angle adjusts the earpiece without crossing the side fringe.
  palmGoal.copy(ear).applyQuaternion(b[2].quaternion).add(b[2].position)
  palm.setFromEuler(pose.set(-2.943+.326*adjust,.043,.934+adjust,'ZXY'))
  palm.premultiply(b[2].quaternion)
  pole.set(1,-1.038,.809)
  reach(b,16,w*listen,fingertip)
  fingers(b,1,.23+.389*listen,.01,listen,0,w)
}

function counterStaff(b:Bone[],w:number,phase:number,ack:number,role:Duty,style:number,service?:Service){
  const wave=sin(phase*2.29),breath=sin(phase*1.697)
  const nod=ack*smooth(.431,.968,cos(phase*2.164))
  const load=role==='clerk'?.47*ack:style===20?.73*wave:-.46*ack+.29*breath
  postLegs(b,w,phase,.026,load)
  if(role==='clerk'){
    // Trace a line in the ledger with the index finger, then direct arriving
    // visitors to the entrance. Both hands are free of the guard's case.
    const t=((phase*.56)%1+1)%1
    const line=smooth(0,.77,t)*(1-smooth(.77,1,t))
    const write=(1-ack)*sin(t*PI)*sin(t*13*PI)
    lean(b[1],w,.114-.09*ack+.023*nod,-.063*wave+.093*ack,.013*breath)
    b[2].rotation.x+=w*((1-ack)*.218+.103*nod+.012*write)
    b[2].rotation.y+=w*(1-ack)*(.074-.142*line)
    for(let j=0;j<2;j++){
      const s=j?1:-1,k=j?16:10,point=j?ack:0
      lean(b[k],w,-1.271-.115*line-.093*point,.124*s,s*(.142+.62*point))
      lean(b[k+1],w,-.597+.146*line-.185*point,-.119*s,-s*(.381+.146*wave))
      lean(b[k+2],w,.836-.217*point+(j?.117*write:0),-.973*s,.021*s+(j?.053*write:0))
      fingers(b,s,.32+.24*(1-point),.04,j?1-ack:.32,0,w)
    }
    return
  }
  if(style===20){
    // The spoon points back from the fitted grip along local -Z. Keep its
    // bowl outside the headscarf, with the far hand resting on the hip.
    const greet=smooth(.19,.921,sin(phase*.993))
    const offer=service==='buns'?(.28+.62*greet):service==='bakery'?.9*ack*greet:
      service==='noodles'?.52+.362*wave:0
    lean(b[1],w,.019+.026*nod+.052*offer,.009+.019*wave-.092*offer,-.024+.011*breath)
    b[2].rotation.y*=1-.381*w
    b[2].rotation.x+=w*(.067*nod-.031)
    palmGoal.set(-.365-.009*ack,1.27-chest.y+.009*breath+.023*ack,.153+.019*wave+.009*ack)
    palm.setFromEuler(pose.set(-.167-.024*wave-.064*ack,-.802+.022*breath,-2.966,'YXZ'))
    pole.set(-.701,-1,.376)
    reach(b,10,w,handle)
    fingers(b,-1,1,0,0,0,w)
    // Lift the hand before extending it over the edge of the counter.
    const tray=service==='bakery'?0:offer
    const rise=.198*tray+.106*sin(Math.PI*tray)
    palmGoal.set(.151+.107*tray,.916-chest.y+.006*wave+rise,.067+.383*tray)
    palm.setFromEuler(pose.set(-.108-1.465*tray,.459-.3*tray,-1.103-.16*tray,'ZXY'))
    pole.set(1-.65*tray,.016-1.065*tray,-.402+.57*tray)
    reach(b,16,w,hand)
    fingers(b,1,.22*(1-offer),.54*offer,0,0,w)
    if(service==='bakery'&&offer>.001){
      lean(b[16],w*offer,-.612,.079,.674)
      lean(b[17],w*offer,-2.073,.128,-.29)
      lean(b[18],w*offer,-.231,.901,.274*sin(phase*6.42))
    }
    return
  }
  // A greeting on one side, palm up over the counter on the other.
  lean(b[1],w,.087+.061*nod,.037*wave,.018*breath)
  b[2].rotation.x+=w*(.117*(1-ack)+.102*nod)
  const pour=service==='tea'?smooth(-.656,.677,breath):0
  const display=service==='sweets'?smooth(-.61,.35,cos(phase*1.091)):0
  const offer=.42+.4*ack+.152*wave
  lean(b[10],w,-.516-.687*offer,-.09,-.146)
  lean(b[11],w,-1.625+.896*offer,-.178,.186)
  lean(b[12],w,.441+.03*breath,-1.13,.156)
  lean(b[16],w,-.891+.333*ack,.062,.247+.296*ack)
  lean(b[17],w,-1.049-1.229*ack,.107,-.247+.079*wave)
  lean(b[18],w,.326-.612*ack,.92+.421*ack,-.187+.327*ack*sin(phase*7.68))
  fingers(b,-1,.21-.13*ack,.35*ack,0,0,w)
  fingers(b,1,.14*(1-ack),.6*ack,0,0,w)
  if(pour+display>.001){
    lean(b[16],w*(pour+display),-1.052+.526*pour,.159,.342)
    lean(b[17],w*(pour+display),-1.093-.663*pour,.08,-.222-.23*pour)
    lean(b[18],w*(pour+display),.309+.26*pour,.808,-.293+.418*pour)
    b[2].rotation.x+=w*pour*.07
  }
}

// Gestures are layered last, so leaving the assigned area, giving way and
// taking a hit can transition cleanly back to the ordinary street animation.
export function activityPose(b:Bone[],clock:number,style:number,role:Duty|undefined,
    weight:number,response:number,odor:number,service?:Service){
  if(odor>.001){
    // Cover the nose with a sleeve and turn away from the doorway.
    const s=style%2?1:-1,k=s>0?13:7
    lean(b[k+3],odor,-1.23,-s*.59,-s*.30)
    lean(b[k+4],odor,-1.96,s*.16,-s*.30)
    lean(b[k+5],odor,.364,s*.72,s*.174)
    lean(b[2],odor,.215,-.296*s,-.068*s)
    b[1].rotation.x+=.12*odor
  }
  if(weight<.001||!role||role==='visitor')return
  if(role==='exercise'){drill(b,clock,weight,style);return}
  const phase=clock+style*.89
  if(role==='guard')guard(b,weight,phase,response,style)
  else if(role==='classmate'){
    const nod=smooth(.506,.961,sin(phase*2.46)),s=style%2?-1:1,k=s>0?16:10
    const talk=smooth(.019,.919,sin(phase*1.092))*(1-response)
    const tell=sin(phase*4.276)
    b[2].rotation.x+=weight*(.077*nod-.014)
    b[2].rotation.y+=weight*(1-response)*.185*sin(phase*.88)
    b[1].rotation.z+=weight*(.019*cos(phase*1.34)+.044*talk*s)
    b[1].rotation.y-=weight*.071*s*talk
    lean(b[k],weight*talk,-.417-.139*tell,-.041*s,s*(.204+.139*tell))
    lean(b[k+1],weight*talk,-1.246+.296*tell,.149*s,-s*.316)
    lean(b[k+2],weight*talk,.26-.112*tell,1.24*s,.319*s)
    fingers(b,s,.087,.41,.128,0,weight*talk)
  }else counterStaff(b,weight,phase,response,role,style,service)
}

// Main entrance in quay coordinates. The odour dissipates on either
// side of the outdoor approach, sparing students inside the building.
export const fumes={x:-115.1198,z:113.1796}
export function smell(x:number,y:number,z:number){
  if(y>1.4||y<-.44||abs(x-fumes.x)>6.1||abs(z-fumes.z)>6.1)return 0
  const dx=x-fumes.x,dz=z-fumes.z
  const front=-.5547*dx+.83205*dz
  if(front<.05)return 0
  return (1-smooth(3.12,6.1,Math.sqrt(dx*dx+dz*dz)))*smooth(.05,.48,front)
}
