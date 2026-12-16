import {Euler,Matrix4,Quaternion,type Vector3} from 'three'
import {clamp,cos,hypot,max,min,sin,smooth,vec,type XZ} from './math'
import type {Space} from './space'
import type {Pedestrian} from './streetlife'
import type {Reaction} from './streetlife-scuffle'
import {solve} from './student-rig-solve'
import {settleCarry} from './people-carry'

// Two pelvis anchors and both shoulders form a small rigid frame. The
// head, knees, ankles, elbows and wrists have their own mass and contacts.
const joints=[7,13,10,16,2,8,9,14,15,11,12,17,18]
const radii=[.154,.154,.158,.158,.191,.074,.079,.074,.079,.067,.059,.067,.059]
const masses=[.57,.57,.66,.66,.82,1,1.12,1,1.12,1.17,1.39,1.17,1.39]
const rods=[
  [0,1],[2,3],[0,2],[1,3],[0,3],[1,2],[2,4],[3,4],
  [0,5],[5,6],[1,7],[7,8],[2,9],[9,10],[3,11],[11,12],
  // Soft limits keep the chin off the chest, knees apart and joints
  // from folding back on themselves. The limbs may still bend freely.
  [0,4,.533],[1,4,.533],[5,7,.134],[6,8,.116],[0,6,.46],[1,8,.46],
  [2,10,.135],[3,12,.135],[4,9,.23],[4,11,.23],[4,10,.222],[4,12,.222]
]
const chains=[[7,5],[13,7],[10,9],[16,11]]
const axis=vec(),side=vec(),up=vec(0,1,0),down=vec(0,-1,0),across=vec(),forward=vec()
const hip=vec(),shoulder=vec(),chest=vec(),delta=vec(),pole=vec(),target=vec(),normal=vec(),check=vec()
const inverse=new Quaternion(),q=new Quaternion(),orient=new Quaternion(),torso=new Quaternion()
const basis=new Matrix4(),angles=new Euler(),separation:XZ=[0,0]
const loose=()=>joints.map(()=>vec())
const pre=loose(),rotation=chains.map(()=>new Quaternion())
const vertical=vec(),lateral=vec(),direction=vec()
const cloth=[5,6,57,64]
const pocket=vec(.25,-.40,.025).normalize()
const offset=vec(),handle=vec()

// Fold a hanging panel away from the floor in its parent's frame. The
// fabric can slide sideways independently of the impact on the torso.
function drape(out:Quaternion,required:number,rest=down){
  const f=clamp(required,-.97,.86)
  if(rest.dot(normal)>=f)return out.identity()
  direction.copy(rest).addScaledVector(normal,-rest.dot(normal))
  if(direction.lengthSq()<.00001)direction.set(0,0,1)
  direction.normalize().multiplyScalar(Math.sqrt(1-f*f)).addScaledVector(normal,f)
  return out.setFromUnitVectors(rest,direction.normalize())
}

// Constrain the elbow/knee on its actual two-segment IK circle. Rotating
// the bend around the reach axis preserves the planted hand or shoe.
function supportBend(height:number,L:number,R:number,previous:Vector3,advance:boolean,rising:boolean){
  const d=direction.subVectors(target,chest).length()
  if(d<.003||d>=L+R)return
  direction.divideScalar(d)
  const along=(L*L-R*R+d*d)/(2*d),r=Math.sqrt(max(0,L*L-along*along))
  vertical.copy(up).addScaledVector(direction,-direction.y)
  const span=vertical.length()*r
  if(span<.0001)return
  vertical.normalize()
  lateral.crossVectors(direction,vertical).normalize()
  pole.addScaledVector(direction,-pole.dot(direction)).normalize()
  const threshold=clamp((height-chest.y-direction.y*along)/span,-1,1)
  const arc=Math.acos(threshold)
  let angle=clamp(Math.atan2(pole.dot(lateral),pole.dot(vertical)),-arc,arc)
  if(previous.lengthSq()>.5&&r>.024){
    const old=Math.atan2(previous.dot(lateral),previous.dot(vertical))
    const cap=advance?min(1.1,.068/r):0
    let step=angle-old
    // A knee settling onto the tread straddles the -pi/+pi branch.
    // Once the forbidden gap is shallow, allow the short arc through
    // it. The floor clearance pass raises the hip by that last amount.
    // Otherwise the shin can take the long route just before handoff.
    const cross=threshold<-.91||rising&&threshold<-.5
    if(cross)step=Math.atan2(sin(step),cos(step))
    angle=old+clamp(step,-cap,cap)
    if(!cross)angle=clamp(angle,-arc,arc)
  }
  pole.copy(vertical).multiplyScalar(cos(angle)).addScaledVector(lateral,sin(angle))
  previous.copy(pole)
}

// Walking follows a continuous ramp. Fingers and shoes rest on the top
// surface of the visible tread instead. Ignore roofs and unrelated floors.
function ground(space:Space,x:number,z:number,base:number){
  let y=base-.85
  for(const b of space.near(x,z)){
    if(!b.active||b.top<y||b.bottom>base+.94||!b.contains(x,z))continue
    let h=b.height(x,z)
    if(h>base+(b.feature==='stairs'?.94:.285))continue
    if(b.tread)h=b.top-Math.floor((b.top-h)/b.tread+.00001)*b.tread
    y=max(h,y)
  }
  return y<=base-.85?base:y
}

function foldCarry(p:Pedestrian,space:Space,w:number){
  if(p.style!==12&&p.style!==13&&p.style!==20)return
  const f=p.figure,prop=f.bones[80],spoon=p.style===20
  settleCarry(f.bones,f.look,p.style,w)
  // Pivot the occupied belt hook around its grip, never detach the item.
  f.gripOffset(-1,offset)
  prop.localToWorld(check.copy(offset))
  normal.copy(up).applyQuaternion(prop.getWorldQuaternion(inverse).invert())
  const {x,y,z}=normal
  const depth=spoon?.049*Math.abs(x)+.027*Math.abs(y)+max(.363*z,-.119*z):
    max(.099*x,-.013*x)+max(.322*y,-.013*y)+.161*Math.abs(z)
  const penetration=ground(space,check.x,check.z,p.pos.y)+depth*f.mesh.scale.y-check.y
  if(penetration<=-.05)return
  if(spoon)axis.set(x,y,0).normalize()
  else axis.set(x>.36?1:-1,0,0)
  if(axis.lengthSq()<.5)axis.set(0,1,0)
  handle.copy(offset).applyQuaternion(prop.quaternion).add(prop.position)
  q.setFromUnitVectors(axis,normal)
  prop.quaternion.multiply(orient.identity().slerp(q,smooth(-.05,.018,penetration)*smooth(0,.42,w)))
  prop.position.copy(handle).sub(offset.applyQuaternion(prop.quaternion))
}

export class CrowdFall {
  readonly points=loose()
  private readonly last=loose()
  private readonly velocity=loose()
  private readonly hinge=chains.map(()=>vec())
  private readonly previousPose=Array.from({length:19},()=>new Quaternion())
  private readonly previousHip=vec()
  private posed=-1
  private readonly length=rods.map(()=>0)
  private readonly surface=joints.map(()=>0)
  private readonly origin=vec()
  private yaw=0
  private turn=1
  private rise=0
  private settled=false
  private readonly falling:Reaction={guard:0,wind:0,swing:0,hurt:0,drop:0,hand:1,struck:1}
  age=0
  start(p:Pedestrian,dx:number,dz:number,power:number){
    this.age=0
    this.posed=-1
    for(const v of this.hinge)v.set(0,0,0)
    this.origin.copy(p.pos)
    this.yaw=p.yaw
    this.turn=dx*cos(p.yaw)-dz*sin(p.yaw)<0?-1:1
    this.rise=1.8+.12*(p.serial%4)
    this.settled=false
    const {mesh,bones}=p.figure
    this.previousHip.copy(bones[0].position)
    for(let i=0;i<this.previousPose.length;i++)this.previousPose[i].copy(bones[i].quaternion)
    // Traffic can separate the pedestrian from a moving vehicle between
    // two poses. Start from the exact previous pose at the corrected root.
    delta.copy(p.pos).sub(mesh.position)
    delta.y+=.018
    for(let i=0;i<joints.length;i++){
      const a=this.points[i]
      bones[joints[i]].localToWorld(a.set(0,i===4?.15:0,0)).add(delta)
      const arm=i>8,foot=i===6||i===8,s=i===0||i===2||i===5||i===6||i===9||i===10?-1:1
      const along=(i===4?2.38:i===2||i===3?2.04:arm?1.58:foot?-.84:i>=5?-.35:.25)*power
      const twist=(arm?s*.92:foot?s*.22:.36*this.turn)*power
      this.velocity[i].set(dx*along+dz*twist,foot?0:power*(arm?.98:.42),dz*along-dx*twist)
    }
    for(let i=0;i<rods.length;i++){
      const [a,b,limit]=rods[i]
      this.length[i]=limit?limit*mesh.scale.y:this.points[a].distanceTo(this.points[b])
    }
    // A compact shared bounding sphere also covers the horizontal pose.
    if(mesh.boundingSphere)mesh.boundingSphere.radius=2.12
  }
  finish(p:Pedestrian){
    const sphere=p.figure.mesh.boundingSphere
    if(sphere)sphere.radius=1.25
  }
  reaction(ordinary:Reaction){
    if(this.age>1.5)return ordinary
    this.falling.drop=ordinary.drop*smooth(.42,1.5,this.age)
    this.falling.struck=ordinary.struck
    return this.falling
  }
  step(p:Pedestrian,space:Space,dt:number,gravity:number,elastic:boolean){
    this.age+=dt
    p.yaw=this.yaw
    if(this.age>=2.78)return
    const xyz=this.points,h=p.pos.y,scale=p.figure.mesh.scale.y
    delta.copy(p.pos).sub(this.origin)
    this.origin.copy(p.pos)
    if(this.settled&&delta.lengthSq()<1e-10)return
    this.settled=false
    // When landing on a backpack the shoulder rests slightly higher.
    const look=p.figure.look
    across.subVectors(xyz[3],xyz[2]).normalize()
    axis.subVectors(xyz[2],xyz[0]).normalize()
    const pack=smooth(.12,.84,forward.crossVectors(across,axis).y)*(look===3?.136:look===1?.024:0)
    // The walking capsule owns translation and obstacle sweeping. Particle
    // velocities describe motion relative to it, never a second shove.
    for(let i=0;i<xyz.length;i++){
      const a=xyz[i],v=this.velocity[i]
      a.add(delta)
      this.last[i].copy(a)
      v.y-=9.81*gravity*dt
      a.addScaledVector(v,dt)
      this.surface[i]=ground(space,a.x,a.z,h)+(radii[i]+(i===2||i===3?pack:0))*scale
    }
    for(let pass=0;pass<6;pass++){
      for(let j=0;j<rods.length;j++){
        const [l,r,limit]=rods[j],a=xyz[l],b=xyz[r]
        const d=axis.subVectors(b,a).length(),rest=this.length[j]
        if(d<1e-6||limit&&d>=rest)continue
        const f=(d-rest)/(d*(masses[l]+masses[r]))
        a.addScaledVector(axis,masses[l]*f)
        b.addScaledVector(axis,-masses[r]*f)
      }
      // Keep knees on their own side of the hips. An outward arm can
      // still fall across the torso without taking a knee through it.
      across.subVectors(xyz[1],xyz[0]).normalize()
      across.y=0
      for(let j=5;j<9;j++){
        const s=j<7?-1:1
        const side=axis.subVectors(xyz[j],xyz[s<0?0:1]).dot(across)*s
        if(side<-.032)xyz[j].addScaledVector(across,min(.014,-.032-side)*s)
      }
      // A soft tether keeps a resting body near its gameplay collider,
      // including on a long flight of steps or a moving contact.
      const x=(xyz[0].x+xyz[1].x)*.5-p.pos.x,z=(xyz[0].z+xyz[1].z)*.5-p.pos.z,d=hypot(x,z)
      if(d>.286){
        const w=(d-.286)/d
        for(const a of xyz){a.x-=w*x;a.z-=w*z}
      }
      for(let i=0;i<xyz.length;i++){
        const a=xyz[i],r=(radii[i]+(i===2||i===3?pack:0))*scale
        if(pass===2||pass===5){
          for(const b of space.near(a.x,a.z)){
            if(!b.active||!b.solid||b.bottom>a.y+r||b.top<a.y-r||b.feature==='stairs'||
               b.feature==='ground'||b.top<=h+.285||b.height(a.x,a.z)<=a.y-r)continue
            if(b.separate(a.x,a.z,r,separation)){a.x+=separation[0];a.z+=separation[1]}
          }
          this.surface[i]=ground(space,a.x,a.z,h)+r
        }
        a.y=max(a.y,this.surface[i])
      }
    }
    let energy=0
    for(let i=0;i<xyz.length;i++){
      const a=xyz[i],v=this.velocity[i],vy=v.y
      v.subVectors(a,this.last[i]).multiplyScalar(.986/dt).clampLength(0,7.4)
      if(a.y-this.surface[i]<.002){
        v.x*=.58;v.z*=.58
        v.y=vy<-.92?-vy*(elastic?.43:.092):0
      }
      energy=max(energy,v.lengthSq())
    }
    this.settled=this.age>1.18&&energy<.004
  }
  pose(p:Pedestrian,space:Space){
    const t=this.age,w=smooth(.018,.19,t)*(1-smooth(this.rise,2.77,t))
    const xyz=this.points,{mesh:m,bones:b}=p.figure,scale=m.scale.y
    if(t<.19){
      // Start exactly at the interrupted action, including a shopkeeper's
      // raised serving hand and a marshal listening at her earpiece.
      b[0].position.lerp(this.previousHip,1-w)
      for(let i=0;i<this.previousPose.length;i++)b[i].quaternion.slerp(this.previousPose[i],1-w)
    }
    if(w<=0)return
    if(w<1)for(let n=0;n<chains.length;n++){
      const [k,i]=chains[n]
      b[k+1].getWorldPosition(pre[i])
      b[k+2].getWorldPosition(pre[i+1])
      b[k+2].getWorldQuaternion(rotation[n])
    }
    hip.addVectors(xyz[0],xyz[1]).multiplyScalar(.5)
    shoulder.addVectors(xyz[2],xyz[3]).multiplyScalar(.5)
    axis.subVectors(shoulder,hip).normalize()
    across.subVectors(xyz[3],xyz[2]).add(side.subVectors(xyz[1],xyz[0])).normalize()
    forward.crossVectors(across,axis).normalize()
    across.crossVectors(axis,forward).normalize()
    inverse.copy(m.quaternion).invert()
    q.setFromRotationMatrix(basis.makeBasis(across,axis,forward)).premultiply(inverse)
    b[0].position.lerp(hip.sub(m.position).applyQuaternion(inverse).divideScalar(scale),w)
    b[0].quaternion.slerp(q,w)
    const push=smooth(this.rise-.28,this.rise+.35,t)
    b[0].getWorldQuaternion(inverse).invert()
    normal.copy(up).applyQuaternion(inverse)
    const tuck=.055+.17*push+.134*smooth(.25,.94,normal.z)
    b[1].quaternion.slerp(q.setFromEuler(angles.set(tuck,.062*this.turn,-.043*this.turn)),w)
    b[0].getWorldPosition(check)
    const fold=smooth(0,.66,w)
    drape(q,(ground(space,check.x,check.z,p.pos.y)+.218*scale-check.y)/(.31*scale))
    for(const i of cloth)b[i].quaternion.slerp(q,fold)
    b[5].position.z*=1-fold
    // Resolve the neck in the actual fitted chest frame. A flexible neck
    // allows the head to settle independently on the next tread.
    b[1].getWorldQuaternion(torso)
    if(p.figure.look===1||p.figure.look===3){
      normal.copy(up).applyQuaternion(inverse.copy(torso).invert())
      b[4].getWorldPosition(check)
      const height=(check.y-ground(space,check.x,check.z,p.pos.y))/scale
      if(p.figure.look===1)drape(q,(.201-height)/.47,pocket)
      else drape(q,(.173-height)/.338)
      b[4].quaternion.slerp(q,fold)
    }
    b[2].getWorldPosition(chest)
    axis.subVectors(xyz[4],chest).normalize().applyQuaternion(inverse.copy(torso).invert())
    q.setFromUnitVectors(up,axis)
    if(q.w<.96)q.slerp(orient.identity(),1-.56/(2*Math.acos(clamp(q.w,-1,1))))
    b[2].quaternion.slerp(q,w)

    for(let n=0;n<chains.length;n++){
      const [k,i]=chains[n]
      const arm=k===10||k===16,s=k<13?-1:1
      const parent=b[arm?1:0]
      parent.getWorldQuaternion(inverse).invert()
      b[k].getWorldPosition(chest)
      target.copy(xyz[i+1])
      if(arm){
        // Spread a palm for support on the rising side, then tuck the
        // other arm in. The two sides exchange roles on the opposite fall.
        const brace=push*(this.turn===s?.31:1)
        target.lerp(check.set(p.pos.x+.26*s*cos(p.yaw)+.26*sin(p.yaw),
          p.pos.y+.075,p.pos.z-.26*s*sin(p.yaw)+.26*cos(p.yaw)),brace)
        normal.subVectors(target,xyz[i])
        normal.y=max(normal.y,-.065)
        if(normal.lengthSq()<.0001)normal.copy(forward)
        orient.setFromUnitVectors(down,normal.normalize())
      }else{
        orient.setFromEuler(angles.set(-.13,p.yaw+s*.28,s*.31,'YXZ'))
      }
      if(w<1){
        target.lerp(pre[i+1],1-w)
        orient.slerp(rotation[n],1-w)
      }
      target.y=max(target.y,ground(space,target.x,target.z,p.pos.y)+(arm?.058:.081)*scale)
      delta.subVectors(target,chest).applyQuaternion(inverse).divideScalar(scale)
      pole.copy(xyz[i])
      // Lead the foot with its knee and the wrist with its elbow on
      // recovery. Both constraints have reached the animation by the
      // time the procedural body passes back to the walking skeleton.
      if(w<1)pole.lerp(pre[i],1-(t>.2?w*w:w))
      const height=ground(space,pole.x,pole.z,p.pos.y)+radii[i]*scale
      pole.sub(chest)
      supportBend(height,b[k+1].position.length()*scale,b[k+2].position.length()*scale,this.hinge[n],this.posed!==t,t>this.rise)
      solve(b,k,delta,orient.premultiply(inverse),pole.applyQuaternion(inverse),1,arm)
      if(arm)p.figure.curlHand(s,.17)
    }
    this.posed=t
    foldCarry(p,space,w)
    // During the two cross-fades FK and IK arcs can dip below the floor.
    // Correct from the rendered skeleton, not just the particle centres.
    let lift=0
    for(let i=0;i<joints.length;i++){
      b[joints[i]].localToWorld(check.set(0,i===4?.15:0,0))
      lift=max(lift,ground(space,check.x,check.z,p.pos.y)+radii[i]*scale-check.y)
    }
    if(lift>0)b[0].position.y+=lift/scale
  }
}
