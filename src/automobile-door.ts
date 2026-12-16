import * as T from 'three'
import type {City} from './city'
import {clamp,cos,damp,max,min,mix,sat,sin,smooth,vec} from './math'
import type {Car} from './automobile-parts'
import {gripX,gripZ,hinge,insideGrip,pivot,pullDepth} from './automobile-body'
import {driverWardrobes,Student,type Wardrobe} from './streetlife-model'
import {compact,lite} from './build-mode'
import {studentPasses} from './student-pass-geometry'
import {haloJoint} from './student-rig'
import type {Reaction} from './streetlife-scuffle'
import type {VehicleWear} from './vehicle-wear'

type Leaf={mesh:T.Mesh;side:number}
type DriverLook=0|1|2
const driverScale=1.05
const seatLift=(c:Car)=>c.mini?.31:.286
const arc=68*Math.PI/180
const sign=(side:number)=>side<0?-1:1

// All landmarks refer to the one occupant currently displayed. The seat is
// projected to road level for the walking handoff. Other points follow bones.
export interface DriverPose {
  visible:boolean
  exit:number
  readonly seat:T.Vector3
  readonly hip:T.Vector3
  readonly center:T.Vector3
  readonly head:T.Vector3
}

/** Re-evaluate against the current root transform, including interpolated frames. */
export function sampleDriver(root:T.Object3D):DriverPose|undefined{
  return root.userData.sampleDriver?.()
}

const handPoint=vec(),shelter=vec(),reachAngle=new T.Euler()
const palm=new T.Quaternion(),cover=new T.Quaternion(),inverse=new T.Quaternion()

// The response is layered on the seated skeleton. The head follows the
// chest, a forearm follows the cheek, then both hands find the rim again.
class DriverMotion {
  readonly face:Reaction={guard:0,wind:0,swing:0,hurt:0,drop:0,hand:1,struck:1}
  pitch=0
  yaw=0
  roll=0
  bow=0
  cant=0
  lag=0
  sink=0
  look=0
  private down=0
  private sway=0
  private hit=0
  private previous=0
  private startle=0
  private tuck=0
  private shelter=0
  private anger=0
  private load=0
  private bank=0
  private turn=0
  private glance=0
  reset(){
    this.pitch=this.yaw=this.roll=this.bow=this.cant=this.lag=this.sink=this.look=0
    this.down=this.sway=this.hit=this.previous=this.startle=this.tuck=this.shelter=this.anger=0
    this.load=this.bank=this.turn=this.glance=0
  }
  update(data:Record<string,unknown>,dt:number,exit:number,time:number,speed:number,steer:number,body:T.Group){
    const hurt=sat(Number(data.driverHit)||0),collapse=sat(Number(data.driverDown)||0)
    const side=clamp(Number(data.driverSway)||0,-1,1)
    const anger=sat(Number(data.driverAnger)||0)
    this.hit=hurt>this.previous?hurt:max(0,this.hit-dt/.46)
    this.previous=hurt
    const q=1-this.hit,free=1-smooth(.04,.77,exit)
    const kick=smooth(0,.135,q)*(1-smooth(.145,.42,q))
    const recoil=smooth(.074,.31,q)*(1-smooth(.423,1,q))
    const arms=smooth(.095,.397,q)*(1-smooth(.59,.984,q))
    if(this.hit>.02||collapse||anger)this.sway=damp(this.sway,side,this.sway*side<0?6.5:22,dt)
    // A restored driver may already be resting on the seat when the
    // paused world is first drawn. Do not replay the fall on resume.
    if(dt===0&&!hurt&&!this.down)this.down=collapse
    this.down=damp(this.down,collapse,collapse>this.down?15:8,dt)
    this.anger=damp(this.anger,anger,10,dt)
    this.startle=damp(this.startle,kick,49,dt)
    this.tuck=damp(this.tuck,recoil,recoil<this.tuck?10:27,dt)
    this.shelter=damp(this.shelter,arms,arms<this.shelter?10:31,dt)
    const low=this.down*free,fresh=(1-this.down)*free
    const flinch=this.startle*fresh,duck=this.tuck*fresh,alert=this.anger*fresh
    const follow=this.sway
    // Fold into the available space beside the wheel. As the two
    // gestures overlap, draw the chin back to clear the cap visor.
    this.pitch=-.17*flinch+.194*duck+.186*low+.036*alert*(1-duck)-.23*low*duck
    this.yaw=.237*follow*(flinch-.65*duck)-.13*alert*follow
    this.roll=-follow*(.177*flinch+.255*duck)+.548*low
    this.bow=-.145*flinch+.261*duck+.53*low
    this.cant=follow*(.037*flinch-.14*duck)+.103*low
    this.lag=.15*(duck-flinch)-.11*low
    this.sink=.011*flinch+.032*duck+.062*low
    this.look=-follow*(.155*flinch+.254*alert)+.048*duck*follow
    // Look into a bend before the shoulders follow. Fore/aft transfer comes
    // from the sprung body, so braking and hard landings settle just once.
    const moving=smooth(.45,4.6,Math.abs(speed)),signal=steer*moving
    this.glance=damp(this.glance,signal,13,dt)
    this.turn=damp(this.turn,this.glance,7.8,dt)
    this.bank=damp(this.bank,clamp(body.rotation.z*1.72,-.087,.087),10,dt)
    this.load=damp(this.load,clamp(body.rotation.x*1.89,-.067,.095),12.4,dt)
    const drive=fresh*(1-max(flinch,duck))*(1-smooth(.02,.25,exit))
    const breath=.006*sin(1.871*time+Number(data.driverLook||0)*2.03)
    this.pitch+=(this.load+breath)*drive
    this.yaw+=.144*this.turn*drive
    this.roll+=(this.bank-.053*this.turn)*drive
    this.bow-=.352*(this.load+breath)*drive
    this.cant-=.574*this.bank*drive
    this.lag-=.082*drive*this.load
    this.look+=(.218*this.glance-.079*this.turn)*drive
    this.sink+=drive*max(0,this.load)*.071
    const face=this.face
    face.guard=.35*alert;face.hurt=.82*flinch+.57*duck;face.drop=low
    face.worried=.71*duck;face.surprised=flinch
  }
  hand(figure:Student,c:Car,s:number,steer:number,weight:number,pull:number,open:number,handle?:T.Vector3){
    const m=figure.mesh,b=figure.bones
    const upper=b[s>0?16:10]
    const shrug=(.021*this.startle+.033*this.tuck)*(1-this.down)*weight
    upper.position.y+=shrug*(.88+.12*s*this.sway)
    upper.position.z+=.46*shrug
    const angle=.161-s*steer*.719,dy=.226*sin(angle)
    handPoint.set(c.seat.x+.006+s*.226*cos(angle),c.seat.y+.585+dy*cos(.092),c.seat.z+.393+dy*sin(.092))
      .sub(m.position).applyQuaternion(inverse.copy(m.quaternion).invert()).divide(m.scale)
    palm.setFromEuler(reachAngle.set(-2.01,s*.294,-steer*.44-s*.03,'ZXY'))
    if(pull>.001&&handle){
      shelter.copy(handle).sub(m.position).applyQuaternion(inverse).divide(m.scale)
      // Push through the initial arc and let go as the door swings away.
      // Keep the elbow bent rather than chasing an unreachable handle.
      const detach=smooth(.147,.61,open)
      shelter.set(mix(shelter.x,.296*s,detach),mix(shelter.y,.623,detach),mix(shelter.z,.228,detach))
      handPoint.lerp(shelter,pull)
      handPoint.y+=.047*sin(Math.PI*pull)
      palm.slerp(cover.setFromEuler(reachAngle.set(-1.27,s*1.203,-s*.219,'YXZ')),pull)
    }
    const low=this.down,guard=this.shelter*(1-low)*(.773+.227*s*this.sway)
    if(guard>.0001){
      // Bring the palm around the cheek instead of crossing the face.
      shelter.set(.168*s,.093,.081)
      cover.setFromEuler(reachAngle.set(-2.82,s*.128,-s*.248,'ZXY'))
      for(let i=2;i>=0;i--){
        shelter.applyQuaternion(b[i].quaternion).add(b[i].position)
        cover.premultiply(b[i].quaternion)
      }
      handPoint.lerp(shelter,guard)
      handPoint.x+=s*.061*sin(Math.PI*guard)
      palm.slerp(cover,guard)
    }
    if(low>.0001){
      handPoint.lerp(shelter.set(s*.138,.702,.294),low)
      palm.slerp(cover.setFromEuler(reachAngle.set(-1.143,s*.19,-s*.49)),low)
    }
    figure.reach(s,handPoint,palm,weight,.744-.59*guard-.448*low)
  }
}

// Distant cars of a given kind share one resting skeleton in model space.
// The body, outfit, hair, glasses and halo all use the same wardrobe as
// the close-up. No extra pose updates or mesh copies per distant occupant.
const passengers=new WeakMap<Wardrobe,Map<DriverLook,Student>>()
const haloRest=new WeakMap<T.Bone,T.Vector3>()
function driver(kit:Wardrobe,look:DriverLook){
  const person=new Student(kit,0,driverScale,true,false,look)
  const halo=person.bones[haloJoint]
  haloRest.set(halo,halo.position.clone())
  person.mesh.userData.driverLook=look
  return person
}
function passengerPattern(kit:Wardrobe,look:DriverLook,c:Car){
  let pool=passengers.get(kit)
  if(!pool)passengers.set(kit,pool=new Map())
  let seated=pool.get(look)
  if(!seated){
    seated=driver(kit,look)
    seated.view(52,1,true)
    disembark(seated,c,0,1,0,c.seat,0,0,0,c.seat,new DriverMotion(),0)
    seated.mesh.position.setScalar(0)
    seated.mesh.scale.setScalar(1)
    seated.mesh.updateMatrixWorld(true)
    pool.set(look,seated)
  }
  return seated
}

// Keep the hand on the handle throughout the arc. A damaged door uses the
// nearest grip vertex as a witness. Resolve it once, only after a dent.
export function doorMechanism(city:City,c:Car,root:T.Group,body:T.Group,leaves:Leaf[],wear:VehicleWear){
  // Resistance near the latch delays a dented door without changing the
  // transfer duration. Use the same travel for the pull point and the mesh.
  const angle=(s:number,u:number)=>{
    const t=clamp(u,0,1),jam=s>0?wear.hinges.x:wear.hinges.y
    return -s*arc*t*(1-jam*(.061+.46*(1-t)))
  }
  const data=root.userData,hx=pivot(c),hz=hinge(c),grip=gripX(c),lift=data.cabY??0,dz=data.cabZ??0
  const look:DriverLook=c.patrol?2:c.mini?0:1
  data.driverLook=look
  const commuter=new T.Group()
  commuter.name='通勤乘客'
  commuter.userData.driverLook=look
  body.add(commuter)
  const grips=leaves.map(({mesh,side})=>({
    side,geometry:mesh.geometry,rest:mesh.geometry.getAttribute('position'),witness:[-1,-1]
  }))
  data.doorHingeX=hx;data.doorHingeZ=hz
  data.doorHandle=(side:number,open:number,out=new T.Vector3(),inside=false)=>{
    const s=sign(side),a=angle(s,open)
    let x=s*((inside?c.W-.178-pullDepth(c):grip)-hx)
    const z=(inside?insideGrip(c)+dz*.5:gripZ(c)+dz)-hz,y=(inside?.659:.713)+lift
    const leaf=grips.find(d=>d.side===s),p=leaf?.geometry.getAttribute('position')
    if(leaf&&p&&p!==leaf.rest){
      const {rest,witness}=leaf,slot=inside?1:0
      if(witness[slot]<0){
        let best=Infinity
        for(let i=0;i<rest.count;i++){
          const d=(rest.getX(i)-x)**2+(rest.getY(i)-y)**2+(rest.getZ(i)-z)**2
          if(d<best){witness[slot]=i;best=d}
        }
      }
      x+=p.getX(witness[slot])-rest.getX(witness[slot])
    }
    return out.set(s*hx+x*cos(a)+z*sin(a),y,hz+z*cos(a)-x*sin(a))
      .applyQuaternion(body.quaternion).add(body.position)
  }
  // Keep the street actor and skeleton until fully seated. These two
  // samples use the same suspension transform as the regular cabin rig.
  data.boardPoint=(point:T.Vector3)=>body.worldToLocal(point)
  data.boardDriver=(student:Student,clock:number,side:number,end:T.Vector3,t:number,closing:number,passenger=false)=>{
    const m=student.mesh,halo=student.bones[haloJoint]
    if(!haloRest.has(halo))haloRest.set(halo,halo.position.clone())
    const u=side<0?sat((t-.23)/.77):t
    const rise=smooth(.426,.936,u),slide=smooth(.194,.858,u)
    const sx=passenger?-c.seat.x:mix(c.seat.x,-c.seat.x,side<0?smooth(0,.34,t):0)
    ground.set(mix(sx,end.x,slide),end.y*rise,mix(c.seat.z,end.z,slide)+.053*sin(Math.PI*smooth(.06,.884,u)))
    if(closing>0){
      data.doorHandle(side,data.doorOpen,pullPoint,true)
      pullPoint.sub(body.position).applyQuaternion(inverse.copy(body.quaternion).invert())
    }
    m.rotation.set(0,0,0)
    disembark(student,c,clock,side,t,end,data.doorOpen,u,rise,ground,motion,0,closing,pullPoint,true)
    body.localToWorld(m.position)
    m.quaternion.premultiply(body.getWorldQuaternion(inverse))
  }
  let figure:Student|undefined,occupied=false
  const fallback=vec(),ground=vec(),pullPoint=vec(),motion=new DriverMotion()
  const farHead=vec(0,.882,.022),farChest=vec(0,.582,.014),farHip=vec(0,.31,0)
  const pose:DriverPose={visible:false,exit:0,seat:vec(),hip:vec(),center:vec(),head:vec()}
  data.driverPose=pose
  const sample=data.sampleDriver=()=>{
    pose.visible=occupied&&root.visible&&data.player!==true&&data.driverExit!==1
    if(!pose.visible)return pose
    if(figure?.mesh.visible){
      const b=figure.bones
      b[2].updateWorldMatrix(true,false)
      pose.hip.setFromMatrixPosition(b[0].matrixWorld)
      pose.center.set(0,.175,.015).applyMatrix4(b[1].matrixWorld)
      pose.head.set(0,.101,.014).applyMatrix4(b[2].matrixWorld)
    }else{
      commuter.updateWorldMatrix(true,false)
      pose.hip.copy(farHip).applyMatrix4(commuter.matrixWorld)
      pose.center.copy(farChest).applyMatrix4(commuter.matrixWorld)
      pose.head.copy(farHead).applyMatrix4(commuter.matrixWorld)
    }
    pose.seat.copy(ground).applyMatrix4(root.matrixWorld)
    return pose
  }
  return (clock:number,visible:boolean,dt=0,steer=0,speed=0)=>{
    const side=sign(data.doorSide),other=sign(data.driverSide??side)
    for(const leaf of leaves){
      const open=leaf.side===side?data.doorOpen||0:0
      const second=leaf.side===other?data.driverDoorOpen||0:0
      leaf.mesh.rotation.y=angle(leaf.side,Math.max(open,second))
    }
    const t=pose.exit=sat(data.driverExit||0)
    occupied=visible&&t<1
    if(!occupied){
      if(figure)figure.mesh.visible=false
      commuter.visible=pose.visible=false
      motion.reset()
      return
    }
    motion.update(data,dt,t,clock,speed,steer,body)
    const kit=driverWardrobes.get(city)
    const distance=kit?root.position.distanceTo(city.studio.camera.position):Infinity
    const quality=city.studio.quality
    const range=quality===2?(compact?71:107):compact?38:lite?51:65
    const close=kit&&root.parent&&(t>0||data.driverReach>0||distance<range+(figure?.mesh.visible?6:0))
    const end=data.driverEnd??fallback.set(other*(c.W+.58),0,c.seat.z-.18)
    const progress=other<0?sat((t-.23)/.77):t
    const rise=smooth(.426,.936,progress)
    const slide=smooth(.194,.858,progress),sx=mix(c.seat.x,-c.seat.x,other<0?smooth(0,.34,t):0)
    ground.set(mix(sx,end.x,slide),end.y*rise,mix(c.seat.z,end.z,slide)+.053*sin(Math.PI*smooth(.06,.884,progress)))
    commuter.visible=!close
    if(!close||!kit){
      if(figure)figure.mesh.visible=false
      if(kit&&!commuter.children.length){
        const seated=passengerPattern(kit,look,c)
        const template=seated.mesh
        const person=new T.SkinnedMesh(template.geometry,look===2?kit.glasses:kit.mat)
        person.bindMode=T.DetachedBindMode
        person.bind(template.skeleton,template.bindMatrix)
        person.boundingSphere=template.boundingSphere
        person.scale.setScalar(driverScale)
        person.position.y=seatLift(c)-seated.bones[0].position.y*driverScale
        person.castShadow=person.receiveShadow=true
        person.name='驾驶员远景'
        person.userData.rigRole=template.userData.rigRole
        person.userData.driverLook=look
        if(compact)studentPasses(person,kit.camera)
        commuter.add(person)
        farHead.set(0,.101,.014).applyMatrix4(seated.bones[2].matrixWorld).multiplyScalar(driverScale).add(person.position)
        farChest.set(0,.175,.015).applyMatrix4(seated.bones[1].matrixWorld).multiplyScalar(driverScale).add(person.position)
        farHip.copy(seated.bones[0].position).multiplyScalar(driverScale).add(person.position)
      }
      commuter.rotation.set(motion.pitch,other*Math.PI*.46*smooth(.059,.493,progress)+motion.yaw,motion.roll,'YXZ')
      commuter.position.set(0,-seatLift(c),0).applyQuaternion(commuter.quaternion)
      commuter.position.x+=ground.x
      commuter.position.y+=mix(c.seat.y+seatLift(c),end.y+.794,rise)-motion.sink
      commuter.position.z+=ground.z
      sample()
      return
    }
    if(!figure){
      // Share the pedestrian mesh, wardrobe and limb proportions with the
      // driver who takes over on foot at the selected safe pavement point.
      figure=driver(kit,look)
      figure.mesh.name='驾驶员'
      body.add(figure.mesh)
    }
    figure.mesh.visible=true
    figure.view(min(distance,74),city.studio.quality,rise<.5,motion.face)
    // Use the very same handle as the hand-off animation, including a dent
    // or an elevated cab. A forced passenger hand-off never drives the latch.
    const pull=sat(data.driverReach||0)*(other>0?1:smooth(.115,.255,t))
    if(pull) {
      data.doorHandle(other,data.driverDoorOpen||0,pullPoint,true)
      pullPoint.sub(body.position).applyQuaternion(inverse.copy(body.quaternion).invert())
    }
    disembark(figure,c,clock,other,t,end,max(data.doorOpen||0,data.driverDoorOpen||0),progress,rise,ground,motion,steer,pull,pullPoint)
    sample()
  }
}

function disembark(figure:Student,c:Car,clock:number,side:number,t:number,end:T.Vector3,open:number,progress:number,rise:number,
  ground:T.Vector3,motion:DriverMotion,steer:number,pull=0,handle?:T.Vector3,entering=false){
  const seat=c.seat,model=figure.mesh,b=figure.bones
  const turn=smooth(.059,.493,progress)
  const release=smooth(0,.23,t)
  const lean=sin(Math.PI*smooth(.06,.884,progress))
  const look=side*(.28*max(.69*pull,smooth(.1,1,open))+.43*release)*(1-turn)
  const step=smooth(.64,1,progress)
  figure.pose(clock,step*.46,.532*sin(step*Math.PI),look+motion.look,.09*lean,0,1-rise,.53*step)
  const seated=seat.y+seatLift(c)-.553*model.scale.y
  model.position.set(ground.x,mix(seated,end.y+.018,rise)+.052*lean-motion.sink,ground.z)
  model.rotation.y=entering?-side*1.32*turn:side*(Math.PI*.5*turn-.04*Math.PI*step)
  const stepDown=smooth(.39,.96,seat.y),brace=smooth(.11,.51,progress)*(1-smooth(.56,.91,progress))
  b[1].rotation.x+=.292*lean+motion.pitch+.041*pull+.094*brace*stepDown
  b[1].rotation.y+=side*(.188*lean+.239*pull)+motion.yaw
  b[1].rotation.z+=motion.roll-side*(.08*pull+.089*brace)
  b[2].rotation.x+=motion.bow-.14*lean+.061*stepDown*brace
  b[2].rotation.z+=motion.cant+side*(.047*pull+.064*brace)
  b[3].rotation.x+=motion.lag
  // At rest the full ring sits inside the panoramic opening. Lower it
  // with the head while ducking under the windscreen or a door rail.
  if(!c.mini){
    const halo=b[haloJoint],duck=smooth(.01,.131,Math.abs(motion.pitch)+Math.abs(motion.roll))*sat(3*(motion.face.hurt+motion.face.drop))
    const fold=max(smooth(.012,.238,progress),duck)*(1-smooth(.58,.89,progress))
    halo.position.copy(haloRest.get(halo)!)
    if(fold>0){
      inverse.multiplyQuaternions(b[0].quaternion,b[1].quaternion).multiply(b[2].quaternion).invert()
      halo.position.lerp(shelter.set(0,.333,-.014).applyQuaternion(inverse),fold)
    }
    halo.scale.y=mix(1,.34,fold)
  }
  // Leading foot crosses the sill first. The other knee stays tucked until
  // the first foot takes the load, then opens into the initial walking step.
  for(let j=0;j<2;j++){
    const s=j?1:-1,k=7+6*j
    const leading=side===s
    const lift=smooth(leading?.058:.112,leading?.248:.299,progress)
      *(1-smooth(leading?.35:.446,leading?.561:.716,progress))
    const leg=b[k],knee=b[k+1],foot=b[k+2]
    const leave=smooth(leading?.365:.477,leading?.631:.821,progress)
    // Keep the seated shoes on the footwell, lift them past the .322m
    // kick plate, and land the leading foot before the hips finish rising.
    leg.rotation.x=mix(-1.696-(.277+.114*stepDown)*lift,leg.rotation.x,leave)
    leg.rotation.y-=s*.069*lift
    knee.rotation.x=mix(1.13+.073*lift,knee.rotation.x,leave)
    const plant=leading?smooth(.434,.605,progress)*(1-smooth(.785,.966,progress)):0
    if(plant>0){
      const down=b[0].position.y+(model.position.y-end.y-.089)/model.scale.y
      const ahead=clamp((end.x-model.position.x)*side/model.scale.z,.055,.384)
      const bend=Math.acos(clamp((down*down+ahead*ahead-.354**2-.35**2)/(.708*.35),-1,1))
      leg.rotation.x=mix(leg.rotation.x,-Math.atan2(ahead,down)-.496*bend,plant)
      knee.rotation.x=mix(knee.rotation.x,bend,plant)
    }
    foot.rotation.x=-leg.rotation.x-knee.rotation.x-.229*(1-leave)*(1-plant)
    const arm=b[k+3],fore=b[k+4],handPull=leading?pull:0,grip=max(1-release,handPull)
    // Draw the elbows in above the cushion. Let the trailing hand stay
    // tucked until the leading foot clears the door sill.
    const tucked=smooth(0,.2,t)*(1-smooth(.41,.92,progress))
    arm.rotation.x=mix(arm.rotation.x,-.722,grip)-(leading?.45:.26)*lean
    arm.rotation.z=mix(arm.rotation.z,s*.088,grip)+s*((leading?.23:.41)*lean+.167*stepDown*brace)
    fore.rotation.x=mix(fore.rotation.x,-1.508,grip)
    fore.rotation.z=mix(fore.rotation.z,-s*.04,grip)
    arm.rotation.x=mix(arm.rotation.x,leading?-.406:-.251,tucked)
    arm.rotation.z=mix(arm.rotation.z,s*(leading?.336:.114),tucked)
    fore.rotation.x=mix(fore.rotation.x,leading?-1.28:-1.63,tucked)
    fore.rotation.z+=s*(leading?-.107:.246)*tucked
    if(grip>.001)motion.hand(figure,c,s,steer,grip,handPull,open,handle)
  }
}
