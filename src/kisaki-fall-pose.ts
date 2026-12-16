import {Euler,Matrix4,Quaternion,type Bone,type Group,type Vector3} from 'three'
import {clamp,cos,damp,max,min,mix,sin,smooth,vec,PI} from './math'
import {support} from './locomotion'
import {drapeOnFloor} from './kisaki-stunts'
import type {Tumble} from './kisaki-fall'
import type {Body} from './space'

const a=vec(),p=vec(),to=vec(),from=vec(),y=vec(0,1,0)
const delta=new Quaternion(),inverse=new Quaternion(),rotate=new Quaternion()
const angles=new Euler()
const left=vec(),forward=vec(),end=vec(),pole=vec(),hinge=vec(),start=vec(),line=vec()
const firstLink=vec(),lastLink=vec(),axis=vec(),across=vec(),grounded=new Quaternion()
const footPlane=[new Quaternion(),new Quaternion()],previous=new Quaternion()
const basis=new Matrix4()
const joints=[4,5,6,7,8,9,14,16,17,23,24,25,43,45,46,52,53,54,99,100,101,102,103,104,105,106]
const pads=[
  [4,.138],[6,.128],[7,.145],[8,.092],[9,.153],[16,.088],[45,.088],
  [23,.073],[52,.073],[25,.045],[54,.045],[100,.063],[104,.063],
  [101,.074],[105,.074],[102,.018],[106,.018]
]
const brim=[[0,.113,0],[0,.073,.115],[0,0,.192],[.171,-.063,.012],[-.171,-.063,.012],
  [0,-.09,-.176],[.104,.061,-.107],[-.104,.061,-.107]]

// 从当下骨架朝向转到受约束的世界方向。只转关节，不改骨长。
function aim(bone:Bone,target:Vector3,localEnd:Vector3){
  bone.getWorldPosition(p)
  to.subVectors(target,p)
  if(to.lengthSq()<1e-7)return
  bone.parent!.getWorldQuaternion(inverse).invert()
  to.applyQuaternion(inverse).normalize()
  from.copy(localEnd).applyQuaternion(bone.quaternion).normalize()
  bone.quaternion.premultiply(delta.setFromUnitVectors(from,to))
}

// A straight interpolation from prone to kneeling swings both shins through
// the ground. Move each contact instead, then reconstruct the two links on
// their original lengths. Blend the bend plane from the last physical pose.
function chain(b:Bone[],i:number,arm:boolean,original:Vector3,u:number,floor:number,s:number,supine=false){
  const joint=arm?i+7:i+1
  b[i].getWorldPosition(start)
  firstLink.copy(b[joint].position)
  lastLink.copy(b[arm?i+9:i+2].position)
  if(arm){
    firstLink.add(b[i+1].position)
    lastLink.add(b[i+8].position)
  }
  const upper=firstLink.length(),lower=lastLink.length()
  line.subVectors(end,start)
  const len=line.length()
  if(len<1e-6)return
  line.multiplyScalar(1/len)
  const d=clamp(len,arm?.104:.179,upper+lower-.00032)
  const along=(upper*upper-lower*lower+d*d)/(2*d)
  const bend=Math.sqrt(max(0,upper*upper-along*along))
  axis.subVectors(original,start).projectOnPlane(line).normalize()
  pole.projectOnPlane(line).normalize()
  pole.lerp(axis,1-u)
  if(!arm){
    pole.addScaledVector(left,s*1.86*u*(1-u))
    // On the back the first knee motion is upward, including when a
    // nearly straight physical leg leaves its bend plane indeterminate.
    if(supine)pole.y+=1.8*(1-smooth(.371,.948,u))
    pole.projectOnPlane(line)
  }
  if(pole.lengthSq()<.002) pole.copy(left).multiplyScalar(s).projectOnPlane(line)
  pole.normalize()
  hinge.copy(start).addScaledVector(line,along)
  // The knee can rotate on a circle around the hip-to-ankle line. Clip
  // only the part below the supporting surface instead of raising the pelvis.
  if(hinge.y+pole.y*bend<floor){
    axis.copy(y).projectOnPlane(line)
    const span=axis.length()
    if(span>.0001){
      axis.multiplyScalar(1/span)
      across.crossVectors(line,axis)
      const height=clamp((floor-hinge.y)/max(.0001,bend*span),-1,1)
      const outward=across.dot(left)*s
      const sign=Math.sign(pole.dot(across)+outward*(arm?.063:1.47))||1
      pole.copy(axis).multiplyScalar(height).addScaledVector(across,sign*Math.sqrt(1-height*height))
    }
  }
  hinge.addScaledVector(pole,bend)
  aim(b[i],hinge,firstLink)
  aim(b[joint],end,lastLink)
}

export class FallPose{
  private saved=joints.map(()=>new Quaternion())
  private prior=joints.map(()=>new Quaternion())
  private base=vec()
  private rest=[vec(),vec()]
  private last?:Tumble
  private correction=0
  private tread?:Body

  private ground(m:Tumble,v:Vector3,r=.018){
    const b=this.tread?.contains(v.x,v.z,r)?this.tread:
      m.space.ground(v.x,v.z,max(v.y+.19,m.root.y+.17),undefined,false).body
    if(!b)return -20
    if(!b.tread)return b.height(v.x,v.z)
    const x=v.x-r*b.s,z=v.z-r*b.c
    const h=support(b,x,z),drop=(h-b.height(x,z))/b.tread
    return min(b.top,h+b.tread*(1-smooth(0,.32,drop)))
  }
  private recover(m:Tumble,b:Bone[],t:number){
    const prone=m.face==='front',supine=m.face==='back'
    const side=m.face==='left'?1:m.face==='right'?-1:m.left.y<0?1:-1
    const brace=smooth(.027,.382,t),gather=smooth(.054,.472,t)
    const load=sin(PI*clamp(t/.654,0,1)),rise=smooth(.529,.93,t)
    const press=smooth(.245,.455,t)*(1-smooth(.493,.721,t))
    const settle=smooth(.687,.838,t)*(1-smooth(.838,.989,t))
    const loaded=smooth(.154,.334,t)*(1-smooth(.507,.644,t))
    b[105].getWorldQuaternion(footPlane[0])
    b[101].getWorldQuaternion(footPlane[1])
    // The camera eases toward the exit heading for longer than the palm
    // stays planted. Use the same world frame for torso and support points.
    const facing=prone?m.up:supine?a.copy(m.up).negate():m.front
    forward.copy(facing).setY(0)
    if(forward.lengthSq()<.0361)forward.set(sin(m.yaw),0,cos(m.yaw))
    else forward.normalize()
    left.set(forward.z,0,-forward.x)
    const heading=Math.atan2(forward.x,forward.z),relative=heading-m.yaw
    const kneel=(i:number,x:number,y:number,z:number,w:number)=>{
      b[i].quaternion.slerp(rotate.setFromEuler(angles.set(x,y,z,'YXZ')),w)
    }
    // Support is transferred in sequence. From a prone fall the palms
    // catch first, from a supine fall one shoulder peels up after the head.
    const roll=supine?.72:prone?.128:.424
    const twist=side*(.216*load-.119*press)
    kneel(4,.196+.115*press,relative+twist*.52,side*roll*load*(1-.77*press),gather)
    const hip=b[4]
    hip.position.lerp(a.set(side*(.045*load-.034*press),.361+.019*brace-.014*press,
      -.024+.074*press).applyAxisAngle(y,relative),gather)
    kneel(6,.419+.158*press+.452*loaded,twist,.121*side*load,brace)
    kneel(7,.219+.211*press+.056*loaded,-.167*side*load,-.129*side*load,brace)
    kneel(8,-.124-.241*press-.214*loaded,.073*side*load,0,brace)
    kneel(9,-.056-.213*press+.109*settle,-.11*side*load,-.12*side*load,brace)

    for(let k=0;k<2;k++){
      const s=k?-1:1,arm=k?45:16,leg=k?99:103
      const planted=s===side,fold=smooth(planted?.091:.061,planted?.49:.427,t)
      const foot=smooth(planted?.636:.541,planted?.896:.859,t)
      const pitch=(planted?.02:.942)*(1-foot)
      const z=planted?.248:-.287
      end.copy(m.root).addScaledVector(left,s*(planted?.163:.151)).addScaledVector(forward,z)
      const floor=this.ground(m,end,.039)
      const reach=planted?.081:.146
      end.y=max(m.root.y-.174,floor)+reach
      end.lerp(this.rest[k],foot)
      end.lerp(m.points[14+k].p,1-fold)
      // Lift the unweighted ankle just long enough to bring it in under
      // the hips. The other shoe has a distinct, longer contact interval.
      const passing=planted&&prone||!planted&&supine
      end.addScaledVector(left,s*sin(PI*fold)*(passing?.196:.049))
      // Clear the long toe on the crossing leg. Otherwise the toe can
      // lever the whole pelvis up as this knee folds under the body.
      end.y+=sin(PI*fold)*(passing?.069:.018)+sin(PI*foot)*(planted?.029:.103)
      pole.copy(forward).addScaledVector(left,s*mix(planted?.138:.324,.034,foot))
      chain(b,leg,false,m.points[12+k].p,fold,max(floor,m.root.y-.194)+.077,s,supine)
      b[leg+2].parent!.getWorldQuaternion(grounded).invert()
      const ankle=rotate.setFromEuler(angles.set(pitch,heading+s*(.088+.204*(1-foot)),0,'YXZ'))
      grounded.multiply(footPlane[k].slerp(ankle,smooth(.046,.303,t)))
      b[leg+2].quaternion.copy(grounded)
      b[leg+3].rotation.x=-.58*pitch*fold

      const lean=planted?smooth(.118,.488,t):brace
      const base=planted?.442:.038
      end.copy(m.root).addScaledVector(left,s*(planted?.194:.229))
        .addScaledVector(forward,planted?.247:.43)
      end.y=max(m.root.y-.097,this.ground(m,end,.036))+base
      end.lerp(m.points[k+8].p,1-lean)
      end.y+=sin(PI*lean)*(planted?.123:.034)+rise*(planted?.114:.462)
      end.addScaledVector(forward,-.186*rise)
      pole.copy(left).multiplyScalar(s*.86).addScaledVector(forward,-.93)
      pole.y=planted?-.77:.027
      chain(b,arm,true,m.points[6+k].p,lean,m.root.y+.078,s)
      const hand=b[arm+9]
      previous.copy(hand.quaternion)
      if(planted){
        a.copy(hand.getWorldPosition(p)).addScaledVector(forward,.067).addScaledVector(left,-.017*s)
        a.y-=.041
        aim(hand,a,pole.set(.036*s,-.056,.003))
      }else{
        // Plant the broad palm, not the edge of a randomly rolled wrist.
        // Align the knuckle line first, then pitch the fingertips slightly.
        axis.copy(left).multiplyScalar(-s)
        line.copy(forward).addScaledVector(y,-.095).normalize()
        pole.crossVectors(axis,line)
        firstLink.copy(line).multiplyScalar(s*cos(.711)).addScaledVector(pole,sin(.711))
        lastLink.copy(line).multiplyScalar(-sin(.711)).addScaledVector(pole,s*cos(.711))
        hand.parent!.getWorldQuaternion(inverse).invert()
        hand.quaternion.copy(inverse).multiply(rotate.setFromRotationMatrix(basis.makeBasis(firstLink,lastLink,axis)))
      }
      hand.quaternion.slerp(previous,1-lean)
    }
  }
  clearance(m:Tumble,b:Bone[],dt:number){
    const under=m.space.ground(m.root.x,m.root.z,m.root.y+.27).body
    this.tread=under?.tread?under:undefined
    let lift=0
    const check=(node:number,v:Vector3,pad:number)=>{
      b[node].localToWorld(v)
      lift=max(lift,this.ground(m,v,.015+pad*.51)+pad-v.y)
    }
    const palm=smooth(.21,.387,m.getUp)*(1-smooth(.512,.649,m.getUp))
    for(const [id,r] of pads)check(id,p.setScalar(0),id===25||id===54?r-.009*palm:r)
    for(const off of brim)check(166,p.fromArray(off),.012)
    for(let panel=0;panel<14;panel++){
      check(243+panel,p.setScalar(0),.017)
      check(327+panel,p.setScalar(0),.014)
    }
    for(const side of [-1,1]){
      const hand=side>0?25:54
      check(hand,p.set(.046*side,-.07,.003),.042-.033*palm)
      check(hand-2,p.set(.141*side,-.123,0),.075)
      check(hand+4,p.setScalar(0),.024)
      for(let j=0;j<4;j++)check(hand+7+j*3,p.setScalar(0),.015)
      const shoe=side>0?105:101
      for(const x of [-.028,.028]){
        check(shoe,p.set(x,-.061,-.052),.008)
        check(shoe,p.set(x,-.069,.031),.004)
      }
      check(shoe+1,p.set(0,-.016,.051),.004)
      for(const x of [-.032,.032])check(shoe+1,p.set(x,-.016,.019),.003)
    }
    // 冲击时即刻托住接触点，移开时逐渐释放，避免在台阶前沿抖动。
    const requested=min(.65,lift)
    this.correction=max(requested,damp(this.correction,requested,22,dt))
    b[4].position.y+=this.correction*(1-smooth(.9,1,m.getUp))
    for(const [root,tip] of [[138,149],[150,161],[170,172]]){
      let floor=this.ground(m,b[tip].getWorldPosition(p),root===170?.148:.104)
      if(this.tread)for(let i=root;i<tip;i++){
        const ground=this.ground(m,b[i].getWorldPosition(p),.066)
        if(ground>=p.y-.139)floor=max(floor,ground)
      }
      drapeOnFloor(b,root,tip,floor)
      if(this.tread){
        const edge=this.ground(m,b[tip].getWorldPosition(p),root===170?.148:.104)
        if(edge>floor+.012)drapeOnFloor(b,root,tip,edge)
      }
    }
    // 光环保持在头部上方，不会随着人物翻滚钻进地面。
    const head=b[9].getWorldQuaternion(inverse).invert()
    rotate.identity().slerp(head.multiply(b[4].parent!.getWorldQuaternion(delta)),
      smooth(.013,.23,m.time)*(1-smooth(.3,.87,m.getUp)))
    b[169].position.applyQuaternion(rotate)
    b[169].quaternion.premultiply(rotate)
  }
  apply(m:Tumble,b:Bone[],root:Group,dt:number){
    const first=m!==this.last
    if(first){this.last=m;this.correction=0}
    const t=m.getUp,n=m.points,hip=b[4]
    const start=smooth(0,.108,m.time),rise=smooth(.473,.981,t)
    const poseWeight=start*(1-rise)
    this.base.copy(hip.position)
    if(t>0){
      b[105].getWorldPosition(this.rest[0])
      b[101].getWorldPosition(this.rest[1])
    }
    for(let i=0;i<joints.length;i++){
      const q=b[joints[i]].quaternion
      this.saved[i].copy(q)
      if(first)this.prior[i].copy(q)
      q.identity()
    }
    hip.position.copy(root.worldToLocal(a.copy(m.hip)))
    hip.quaternion.copy(root.getWorldQuaternion(rotate)).invert().multiply(m.orientation)
    // 脊柱带动下颌内收，腕、踝跟随各自独立的触地位置。
    b[6].rotation.x=.071+.087*m.impact
    b[7].rotation.y=.083*m.front.y
    aim(b[8],n[3].p,y)
    b[8].quaternion.rotateTowards(delta.identity(),max(0,b[8].quaternion.angleTo(delta)-.58))
    b[9].rotation.x=.058+.14*n[3].impact
    for(let s=0;s<2;s++){
      const side=s?-1:1,leg=s?99:103,arm=s?45:16
      aim(b[leg],n[12+s].p,b[leg+1].position)
      aim(b[leg+1],n[14+s].p,b[leg+2].position)
      aim(b[leg+2],n[16+s].p,a.set(0,-.04,.108))
      aim(b[arm],n[6+s].p,a.addVectors(b[arm+1].position,b[arm+7].position))
      aim(b[arm+7],n[8+s].p,a.addVectors(b[arm+8].position,b[arm+9].position))
      aim(b[arm+9],n[18+s].p,a.set(.036*side,-.056,.003))
    }
    if(t>0)this.recover(m,b,t)
    hip.position.lerp(this.base,1-poseWeight)
    for(let i=0;i<joints.length;i++){
      const id=joints[i],q=b[id].quaternion,old=this.prior[i]
      q.slerp(this.saved[i],1-poseWeight)
      if(t<.94){
        const maxChange=dt*(id<=9?15:23)
        const change=old.angleTo(q)
        if(change>maxChange)q.slerp(old,1-maxChange/change)
      }
      old.copy(q)
    }
    // Limiting a parent's angular velocity changes a planted shoe's world
    // orientation. Restore its sole plane as the knee passes under the hip.
    if(t>.18&&t<.72){
      const lock=smooth(.18,.31,t)*(1-smooth(.54,.72,t))
      for(let k=0;k<2;k++){
        const ankle=b[k?101:105]
        ankle.parent!.getWorldQuaternion(inverse).invert()
        ankle.quaternion.slerp(inverse.multiply(footPlane[k]),lock)
      }
    }
    if(t>=.99)this.last=undefined
  }
}
