import {FrameSkeleton} from './pose-frame'
import {Bone,type Matrix4,Quaternion,type SkinnedMesh,type Vector3} from 'three'
import {abs,clamp,max,mix,smooth,type Pt,vec} from './math'
import {armLift,campusFits,dockFit,fitJoint} from './streetlife-size'
import {springDigits} from './spring-template'

// Indices 0..21 are the shared contacts used by the bench, driver, props
// and group activities. Extra joints never interrupt an existing IK chain.
export const head=2,tail=3,pocket=4,front=5,rear=6,limb=7
export const fringeL=19,fringeR=20,tip=21
const firstFinger=22,firstAux=52
export const finger=(side:number,i:number)=>firstFinger+(side>0?15:0)+i*3
export const aux=(side:number)=>firstAux+(side>0?7:0)
export const spine=66,neck=67
export const braid=(side:number)=>side<0?68:70
export const badgeJoint=72,charmJoint=73,tieJoint=74
export const haloJoint=79,carryJoint=80
const rollJoint=(side:number)=>side<0?75:77
export const sides=[-1,1] as const
export type Skin=[number,number,number]|[number,number,number,number,number]
type Joint=[number,number,number,number]
const basic:Joint[]=[
  [-1,0,.778,0],[0,0,.868,0],[1,0,1.231,0],[2,0,1.363,-.104],
  [1,0,1.104,-.138],[0,0,.778,0],[0,0,.778,0]
]
for(const s of sides){
  const k=basic.length
  basic.push([0,.078*s,.778,0],[k,.078*s,.424,0],[k+1,.078*s,.074,0],
    [1,.149*s,1.141,0],[k+3,.19*s,.962,-.006],[k+4,.218*s,.716,0])
}
basic.push([head,-.107,1.303,.077],[head,.107,1.303,.077],[tail,0,1.195,-.189])

// Each finger has its own root, phalanx lengths and fingertip radius.
// The round of the knuckles and their opposing thumb frame a Z-axis grip.
export const digits=springDigits.map(([a,b,c,z],i)=>({
  x:[.218,.221,.222,.222][i],y:[.658,.655,.654,.655][i],
  z:z*.001+.0025,a:a*.001,b:b*.001,c:c*.001,r:[.0061,.007,.0074,.00725][i]
}))
export const thumbLine:Pt[]=[
  [.217,.695,.011],[.209,.681,.025],[.204,.666,.036],[.201,.651,.043]
]
for(const s of sides){
  const palm=s<0?12:18
  for(const {x,y,z,a,b} of digits){
    const i=basic.length
    basic.push([palm,x*s,y,z],[i,x*s,y-a,z],[i+1,x*s,y-a-b,z])
  }
  for(let i=0;i<3;i++){
    const [x,y,z]=thumbLine[i]
    basic.push([i?basic.length-1:palm,x*s,y,z])
  }
}
for(const s of sides){
  const k=s<0?7:13
  // Shoulder cap, elbow, forearm roll, patella, ball of foot, skirt,
  // hip crease. Each bend helper pivots at the actual joint centre.
  for(const j of [k+3,k+4,k+4,k+1])basic.push([...basic[j]])
  basic.push([k+2,.078*s,.015,.085],[0,.078*s,.778,0],[...basic[k]])
}
basic.push([...basic[1]],[...basic[2]])
for(const s of sides)basic.push([head,.148*s,1.379,-.06],[braid(s),.143*s,1.272,-.061])
basic.push([front,.145,.728,.117],[pocket,.274,.731,.086],[1,0,1.146,.116])
for(const s of sides){
  const fore=s<0?11:17
  basic.push([...basic[fore]],[...basic[fore]])
}

export const isArm=(i:number)=>i===carryJoint||i>=10&&i<=12||i>=16&&i<=18||i>=firstFinger&&i<firstAux||
  i>=aux(-1)&&i<aux(-1)+3||i>=aux(1)&&i<aux(1)+3||i>=rollJoint(-1)&&i<rollJoint(1)+2
const cranial=(i:number)=>i===head||i===tail||i>=fringeL&&i<=tip||i>=braid(-1)&&i<badgeJoint
const campus=campusFits.map((_,role)=>basic.map(([parent,x,y,z],i):Joint=>{
  const q=fitJoint(x,y,z,cranial(i),role)
  if(isArm(i))q[1]+=armLift(y)
  return [parent,...q]
}))
const dock=basic.map(([parent,x,y,z],i):Joint=>[parent,...dockFit.fitJoint(x,y,z,cranial(i))])
const grip=[...campus,dock,basic].map((joints,index)=>{
  const [,x,y,z]=joints[18]
  const at:Pt=index===5?[.2,.648,0]:index===4?dockFit.fitJoint(.2,.648,0,false):fitJoint(.2,.648,0,false)
  if(index<4)at[1]+=armLift(.648)
  return vec(at[0]-x,at[1]-y,at[2]-z)
})

export function palmOffset(role:number,side:number,out=vec()){
  out.copy(grip[role])
  out.x*=side
  return out
}

const roll=new Quaternion(),unit=new Quaternion(),local=new Quaternion()
function twist(q:Quaternion,axis:Vector3){
  const t=(q.x*axis.x+q.y*axis.y+q.z*axis.z)/max(1e-10,axis.lengthSq())
  return roll.set(axis.x*t,axis.y*t,axis.z*t,q.w).normalize()
}

// Evaluate these during normal matrix propagation so poses layered after
// walking (desk work, holding a phone or opening a door) get the same bends.
class Follow extends Bone {
  constructor(private driven:Bone,private ratio:number,private axis?:Vector3){super()}
  override updateMatrix(){
    const q=this.driven.quaternion
    this.position.copy(this.driven.position)
    // Only the final rotation belongs to the bone. Three synchronizes its
    // Euler angles on every quaternion mutation, including intermediate ones.
    if(this.axis){
      const t=twist(q,this.axis).invert()
      if(this.ratio<0)local.copy(q).multiply(t).slerp(unit,-this.ratio)
      else local.identity().slerp(t,this.ratio).premultiply(q)
    }else local.identity().slerp(q,this.ratio)
    this.quaternion.copy(local)
    super.updateMatrix()
  }
}

const skullPose=new Quaternion(),heading=new Quaternion()
// Follow the centre of the floating crown through the entire body chain.
// Keep all the yaw but only a few degrees of combined pitch and roll.
// Swing/twist avoids a 180° yaw jump during a deep bow.
class HaloFollow extends Bone {
  constructor(private chain:Bone[]){super()}
  override updateMatrix(){
    const b=this.chain
    skullPose.multiplyQuaternions(b[0].quaternion,b[1].quaternion).multiply(b[head].quaternion)
    heading.set(0,skullPose.y,0,skullPose.w).normalize()
    const q=local.copy(skullPose).invert().multiply(heading)
    const tilt=q.angleTo(unit)
    this.quaternion.copy(q.slerp(unit,Math.min(.14,.065/(tilt||1))))
    super.updateMatrix()
  }
}

function translationOnly(matrix:Matrix4){
  const e=matrix.elements
  return e[0]===1&&e[5]===1&&e[10]===1&&e[15]===1&&e[1]===0&&e[2]===0&&e[3]===0&&
    e[4]===0&&e[6]===0&&e[7]===0&&e[8]===0&&e[9]===0&&e[11]===0
}
// These rigs bind with neutral rotations and unit scales. Right multiplying
// by a bind offset only changes the last column, even for a moving vehicle
// parent. Keep the full Three.js path available after a different rebind.
class StudentSkeleton extends FrameSkeleton {
  private offsetsOnly?:boolean
  override calculateInverses(){
    super.calculateInverses()
    this.offsetsOnly=undefined
  }
  protected override writePose(){
    const {bones,boneInverses,boneMatrices:out,boneTexture}=this
    this.offsetsOnly??=boneInverses.every(translationOnly)
    if(!this.offsetsOnly)return super.writePose()
    let changed=boneTexture===null
    for(let i=0,k=0;i<bones.length;i++,k+=16){
      const m=bones[i].matrixWorld.elements,d=boneInverses[i].elements
      const x=d[12],y=d[13],z=d[14]
      const tx=m[0]*x+m[4]*y+m[8]*z+m[12]
      const ty=m[1]*x+m[5]*y+m[9]*z+m[13]
      const tz=m[2]*x+m[6]*y+m[10]*z+m[14]
      const tw=m[3]*x+m[7]*y+m[11]*z+m[15]
      // A second view can reuse the uploaded palette only if every float
      // agrees. Stop comparing on the first difference (usually the hip).
      if(!changed&&out[k+12]===Math.fround(tx)&&out[k+13]===Math.fround(ty)&&
          out[k+14]===Math.fround(tz)&&out[k+15]===Math.fround(tw)){
        let j=0
        while(j<12&&out[k+j]===Math.fround(m[j]))j++
        if(j===12)continue
      }
      changed=true
      for(let j=0;j<12;j++)out[k+j]=m[j]
      out[k+12]=tx;out[k+13]=ty;out[k+14]=tz;out[k+15]=tw
    }
    if(changed&&boneTexture)boneTexture.needsUpdate=true
  }
}
export function bindStudent(mesh:SkinnedMesh,bones:Bone[],role:number){
  mesh.userData.rigRole=role
  const joints=role===5?basic:role===4?dock:campus[role]
  const labels=['pelvis','chest','head','hair','pack','hem.front','hem.back']
  for(const s of sides){
    for(const name of ['thigh','shin','ankle','upperArm','forearm','wrist'])labels.push(name+(s>0?'.L':'.R'))
  }
  labels.push('fringe.R','fringe.L','hair.tip')
  for(const s of sides)for(const part of ['little','ring','middle','index','thumb']){
    for(let i=1;i<=3;i++)labels.push(part+'.'+i+(s>0?'.L':'.R'))
  }
  for(const s of sides)for(const part of ['shoulder','elbow','roll','knee','toe','hem','hip']){
    labels.push(part+(s>0?'.L':'.R'))
  }
  labels.push('lumbar','neck','braid.R','braid.tip.R','braid.L','braid.tip.L')
  labels.push('badge','charm','tie')
  labels.push('roll.lower.R','roll.middle.R','roll.lower.L','roll.middle.L')
  for(let i=0;i<joints.length;i++){
    const [parent,x,y,z]=joints[i]
    let b:Bone
    if(i===spine||i===neck)b=new Follow(bones[i===spine?1:2],.46)
    else if(i>=rollJoint(-1)){
      const fore=i<rollJoint(1)?11:17
      b=new Follow(bones[fore],i%2===1?.28:.56,bones[fore+1].position)
    }else if(i>=firstAux&&i<spine){
      const k=i<aux(1)?7:13
      switch((i-firstAux)%7){
        case 0:b=new Follow(bones[k+3],.43);break
        case 1:b=new Follow(bones[k+4],-.5,bones[k+5].position);break
        case 2:b=new Follow(bones[k+4],.84,bones[k+5].position);break
        case 3:b=new Follow(bones[k+1],.5);break
        case 6:b=new Follow(bones[k],.49);break
        default:b=new Bone()
      }
    }else b=new Bone()
    b.name=labels[i]
    if(parent<0){b.position.set(x,y,z);mesh.add(b)}
    else{
      const [,px,py,pz]=joints[parent]
      b.position.set(x-px,y-py,z-pz)
      bones[parent].add(b)
    }
    bones.push(b)
  }
  const halo=new HaloFollow(bones)
  const [,hx,hy,hz]=joints[head]
  const at=mesh.geometry.userData.haloAnchor as Pt|undefined
  if(at)halo.position.set(at[0]-hx,at[1]-hy,at[2]-hz)
  halo.name='halo'
  bones[head].add(halo)
  bones.push(halo)
  // A carried accessory can temporarily follow the torso without
  // changing the bind pose or shaking the fingers of the free hand.
  const carry=new Bone()
  carry.name='carry'
  bones[12].add(carry)
  bones.push(carry)
  mesh.bind(new StudentSkeleton(bones))
}

// Interpolate between three real rotations around each joint rather than
// collapsing the cross-section at 90 degrees. Bias the flexor crease toward
// the centre and spread the weights over the convex side.
function hinge(a:number,mid:number,b:number,t:number):Skin{
  // Smooth the derivative at the centre while keeping most of the weight
  // on the half-angle joint. A full linear crossfade would flatten the bend.
  const d=2*t-1,blend=max(0,.29-abs(d))
  const side=blend*blend/(4*.29),right=max(0,d)+side
  return [a,mid,1-abs(d)-2*side,b,right]
}
export function legSkin(k:number,y:number,z:number):Skin{
  const helper=aux(k===7?-1:1)
  if(y>.628)return hinge(k,helper+6,0,smooth(.665,.795,y))
  if(y<.137)return [k+2,k+1,smooth(.064,.127,y)]
  const radius=.051+.017*clamp(z/.049,-1,1)
  return hinge(k+1,helper+3,k,smooth(.424-radius,.424+radius,y))
}
export function footSkin(k:number,z:number):Skin{
  return [k+2,aux(k===7?-1:1)+4,smooth(.065,.105,z)]
}
export function armSkin(k:number,x:number,y:number,z:number,sleeved=false):Skin{
  const helper=aux(k===7?-1:1)
  if(y>1.052){
    const join=smooth(1.052,1.165,y)
    const outer=smooth(.083,.222,abs(x))
    const amount=join*(1-outer*.87)
    return hinge(k+3,helper,1,amount)
  }
  if(y<.729&&!sleeved)return [k+5,k+4,smooth(.699,.723,y)]
  if(y<.9){
    // Several short increments preserve the sleeve radius when an
    // earpiece or umbrella requires substantial forearm rotation.
    const j=rollJoint(k===7?-1:1)
    const t=clamp((y-.749)/.151,0,1)*3
    if(t<1)return [k+4,j,t]
    if(t<2)return [j,j+1,t-1]
    return [j+1,helper+2,t-2]
  }
  const radius=.051-.014*clamp(z/.042,-1,1)
  return hinge(helper+2,helper+1,k+3,smooth(.962-radius,.962+radius,y))
}
// Blend from the actual finger pose, including spread and knuckle flexion.
// Blending the curl alone would pop the thumb on the first frame of a reach.
function digitPose(b:Bone,w:number,x:number,y:number,z:number){
  const r=b.rotation
  if(r.z===z&&r.x===x&&r.y===y)return
  if(w===1)r.set(x,y,z)
  else r.set(mix(r.x,x,w),mix(r.y,y,w),mix(r.z,z,w))
}
export function fingers(bones:Bone[],side:number,curl:number,spread=0,point=0,fist=0,w=1){
  const base=finger(side,0),grip=clamp(curl,0,1)
  for(let n=0;n<4;n++){
    const i=base+3*n
    const hold=grip*(n===3?1-point:1)
    const relax=(1-hold)*(1-spread)*(1-.27*n)*(n===3?1-point:1)
    const open=spread*(1-hold)
    digitPose(bones[i],w,-(n-1.5)*(.036*(1-hold)+.115*open),
      side*(1.5-n)*(.031+.046*open),-side*(.139*relax+.205*hold-.073*open+.784*fist))
    digitPose(bones[i+1],w,0,0,-side*(.223*relax+hold*(1.366+.033*(2-n))-.027*open+.218*fist))
    digitPose(bones[i+2],w,0,0,-side*(.123*relax+hold*(1.285+.029*n)-.313*fist))
  }
  const t=base+12
  digitPose(bones[t],w,.32*grip-.174*spread+.253*fist,-side*(.13+.417*grip),-side*(.042+.12*grip+.089*fist))
  digitPose(bones[t+1],w,.409*grip-.132*spread,side*.087*grip,-side*(.18+.13*grip))
  digitPose(bones[t+2],w,.374*grip,0,-side*.12*grip)
}
