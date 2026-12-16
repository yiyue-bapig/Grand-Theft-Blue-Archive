import {FrameSkeleton} from './pose-frame'
import * as T from 'three'
import {localBlob} from './resources'
import {satchelYaw,parseSpring,motionUnit,type SpringModel,type SpringLevel} from './spring'
import type {Studio} from './render'
import type {FightPose,TransferPose} from './contracts'
import {runMix,strideMetres,type Grounding,type Grips,type Sole} from './locomotion'
import {StridePose,FlightPose} from './avatar-stride'
import {sampleFight,handTrack,legTrack,type FightFrame} from './kisaki-action'
import {FootPlant,PelvisSupport} from './avatar-feet'
import {Attention} from './avatar-attention'
import {SocialPose} from './social-pose'
import {GearMotion,type GearPose} from './avatar-gear'
import {JointHistory} from './avatar-joints'
import {Drape} from './avatar-drape'
import {BodyKeys,TraversePose} from './avatar-keys'
import {activityFrame,type Activity,type ActivityFrame} from './kisaki-activity'
import {ActivityObjects} from './kisaki-props'
import {waterPose,Swimmer,strokeRate} from './water-pose'
import {PassengerMotion} from './passenger-motion'
import {StuntPose} from './kisaki-stunts'
import type {Tumble} from './kisaki-fall'
import {FallPose} from './kisaki-fall-pose'
import type {Carry,FloorMotion,Gesture} from './kisaki-motion'
export {activitySpan,type Activity} from './kisaki-activity'
import { clamp,cos,sin,atan2,PI,TAU,abs,sat,mix,vec,smooth,damp,max,min,angle } from './math'
import avatarVert from './shaders/avatar.vert?raw'
import avatarFrag from './shaders/avatar.frag?raw'

export const stature=motionUnit
export type PoseState='idle'|'move'|'jump'|'fall'|'swim'|'sit'|'drive'|'hang'|'vault'|'climb'|'ladder'|'slide'|'swing'|'lift'|'crouch'|'boat'|'cycle'|'wave'
export type Motion={
  state:PoseState; speed:number; vy:number; yaw:number
  time:number; dt:number; steering?:number; progress?:number; slope?:number; tilt?:number
  landing?:number; crouch?:number; footY?:[number,number]; look?:number; wave?:number; stride?:number
  lookPitch?:number; localX?:number; localZ?:number
  firstPerson?:boolean; viewPitch?:number; viewYaw?:number
  grounding?:Grounding; grips?:Grips; seatWeight?:number; takeoff?:number; anticipate?:number
  cycleStand?:number; pedaling?:number
  model?:string; oar?:number; effort?:number; tuck?:number; riderShift?:number
  stroke?:number; wading?:number; rain?:number
  diveDepth?:number; diveSpeed?:number; plunge?:number; rod?:number
  balance?:number; sway?:number; floor?:FloorMotion
  ragdoll?:Tumble
  gesture?:Gesture; carry?:Carry
  rungs?:{feet:[Sole,Sole];weight:number;crest?:number;rise?:number}
  transfer?:TransferPose;fight?:FightPose
  surrender?:number
  guided?:number
}
const A=new T.Vector3(),B=new T.Vector3(),X=new T.Vector3(),Y=new T.Vector3(),Z=new T.Vector3()
// Keep arm lengths and shoulder axes in the authored pose, even if a
// later revision of the character changes its proportions.
const xaxis=vec(1,0,0),yaxis=vec(0,1,0),zaxis=vec(0,0,1)
const quat=new T.Quaternion(),quat2=new T.Quaternion()
const pixelSize=new T.Vector2()
const wristPoint=vec(),knuckles=vec(),fingers=vec(),palm=vec()
const gripBasis=new T.Matrix4(),gripOrientation=new T.Quaternion()
const restOrientation=new T.Quaternion()
const landmark=vec(),palmTarget=vec()

export class Kisaki {
  static async load(studio:Studio){
    const blob=await localBlob('local/spring.bin')
    const data=blob.stream().pipeThrough(new DecompressionStream('gzip'))
    return new Kisaki(studio,parseSpring(await new Response(data).arrayBuffer()))
  }
  root=new T.Group()
  gearPose:GearPose={weight:0,style:0,pulse:0,aim:0,swap:0,reload:0}
  readonly gearAnchor=new T.Group()
  readonly exchangeAnchor=new T.Group()
  get exchangeWeight(){return this.gear.exchangeWeight}
  readonly activityAnchor=new T.Group()
  readonly clothDye=new T.Vector4(0,0,0,0)
  readonly bagDye=new T.Vector4(0,0,0,0)
  private gear=new GearMotion()
  private history=new JointHistory()
  private stunts=new StuntPose()
  private fallPose=new FallPose()
  private aim=this.aimHand.bind(this)
  private readonly swimReach=this.reach.bind(this)
  private readonly swimmer=new Swimmer()
  private readonly passenger=new PassengerMotion()
  bones:T.Bone[]=[]
  mesh:T.SkinnedMesh
  outline:T.SkinnedMesh
  bind:T.Vector3[]=[]
  named:Record<string,T.Bone>={}
  private uniforms={
    clothDye:{value:this.clothDye},bagDye:{value:this.bagDye},
    soakedCloth:{value:0},
    pixels:{value:1080},opacity:{value:1},gaze:{value:vec()},rightDir:{value:vec()},lipPose:{value:new T.Vector2()},eyeMode:{value:0}
  }
  private phase=0
  private speed=0
  private drape=new Drape()
  private turnRate=0
  private landing=0
  private armDrive=0
  private strideDir=1
  private sideDrive=0
  private gait=new StridePose()
  private flight=new FlightPose()
  private feet:FootPlant[]
  private support=new PelvisSupport()
  private attention=new Attention()
  private social=new SocialPose()
  private prevYaw=PI
  private sit=0
  private swimming=0
  private stroke=0
  private swimSpeed=0
  private bending=0
  private airborne=0
  private crouching=0
  private grip=0
  private climbForm=0
  private keys=new BodyKeys()
  private traverse=new TraversePose()
  private running=0
  private wave=0
  private drive=0
  private prevMorph=new Float32Array(27)
  private goalMorph=new Float32Array(27)
  private pos:T.BufferAttribute
  private readonly levels:T.BufferGeometry[]
  private lod=0
  private readonly upperAxis: T.Vector3
  private readonly lowerAxis: T.Vector3
  private readonly upperLength:number
  private readonly lowerLength:number
  private readonly faceStart:number
  private readonly faceCount:number
  private lastBeat=-1
  activity:Activity=''
  activityCan=0
  activityTime=0
  get idleGesture(){return this.stunts.active||max(this.attention.hat,this.attention.bag,this.attention.flick)>.015}
  private warmup=0
  private drillTime=0
  private objects?:ActivityObjects
  onFoot?:(side:number)=>void
  constructor(public studio:Studio,public m:SpringModel){
    const geometry=(l:SpringLevel,level:number)=>{
      const geo=new T.BufferGeometry()
      const xyz=new T.BufferAttribute(l.position.map(v=>v*stature),3)
      if(level===0)xyz.setUsage(T.DynamicDrawUsage)
      geo.setAttribute('position',xyz)
      geo.setAttribute('normal',new T.BufferAttribute(l.normal,3))
      geo.setAttribute('relief',new T.BufferAttribute(l.relief,2,true))
      geo.setAttribute('pigment',new T.BufferAttribute(l.pigment,3,true))
      geo.setAttribute('detail',new T.BufferAttribute(l.detail,4,true))
      geo.setAttribute('region',new T.BufferAttribute(l.region,1))
      geo.setAttribute('uv',new T.BufferAttribute(l.uv,2))
      geo.setAttribute('skinIndex',new T.BufferAttribute(l.joints,4))
      geo.setAttribute('skinWeight',new T.BufferAttribute(l.skinWeight,4))
      geo.setAttribute('border',new T.BufferAttribute(l.border,1))
      geo.setIndex(new T.BufferAttribute(l.index,1))
      l.materials.forEach((mat,i)=>geo.addGroup(mat.start,mat.length,i))
      return geo
    }
    this.levels=m.lods.map(geometry)
    const geo=this.levels[0]
    this.pos=geo.getAttribute('position') as T.BufferAttribute
    let minFace=m.position.length/3,maxFace=-1
    for(const shape of m.morphs)for(const i of shape.indices){
      minFace=min(minFace,i);maxFace=max(maxFace,i)
    }
    this.faceStart=3*minFace
    this.faceCount=3*max(0,maxFace+1-minFace)
    const materials=m.materials.map((mat,i)=>{
      const material=studio.lit(avatarVert,avatarFrag,{uniforms:{...this.uniforms,stroke:{value:0},part:{value:i}}})
      material.name=mat.name
      return material
    })
    this.root.name='妃咲 · 春日'
    this.mesh=new T.SkinnedMesh(geo,materials);this.mesh.frustumCulled=false
    this.mesh.castShadow=true;this.mesh.receiveShadow=true
    this.root.add(this.mesh)
    this.gearAnchor.name='右手 · 掌心'
    this.exchangeAnchor.name='左手 · 外观交替'
    this.activityAnchor.name='右手 · 互动'
    this.root.add(this.gearAnchor,this.exchangeAnchor,this.activityAnchor)
    this.bones=m.bones.map(b=>{
      const bone=new T.Bone()
      bone.name=b.name
      this.named[b.name]=bone
      return bone
    })
    for(const b of m.bones){
      const bone=this.bones[b.i]
      bone.position.fromArray(b.xyz)
      if(b.parent>=0)bone.position.sub(A.fromArray(m.bones[b.parent].xyz))
      bone.position.multiplyScalar(stature)
      this.bind.push(bone.position.clone())
      ;(b.parent>=0?this.bones[b.parent]:this.mesh).add(bone)
    }
    this.feet=[new FootPlant(0,this.bind),new FootPlant(1,this.bind)]
    const axis=(from:number,to:number)=>vec().fromArray(m.bones[to].xyz).sub(A.fromArray(m.bones[from].xyz))
    this.upperAxis=axis(16,23)
    this.lowerAxis=axis(23,25)
    this.upperLength=this.upperAxis.length()
    this.lowerLength=this.lowerAxis.length()
    this.upperAxis.normalize();this.lowerAxis.normalize()
    const rig=new FrameSkeleton(m.palette.map(i=>this.bones[i]))
    this.mesh.bind(rig)
    const outlineMat=studio.lit(avatarVert,avatarFrag,{defines:{INK_ONLY:1},side:T.BackSide,depthWrite:false,uniforms:{...this.uniforms,stroke:{value:1.125}}})
    this.outline=new T.SkinnedMesh(geo,outlineMat)
    this.outline.frustumCulled=false;this.outline.renderOrder=2
    this.outline.bind(rig,this.mesh.bindMatrix)
    this.root.add(this.outline)
    studio.scene.add(this.root)
  }
  // Hysteresis uses projected size. Narrow portrait lenses retain the face
  // mesh, including during a zoom. All passes share one pose and one LOD.
  detailFor(camera:T.PerspectiveCamera){
    this.uniforms.pixels.value=this.studio.renderer.getDrawingBufferSize(pixelSize).y
    const d=camera.position.distanceTo(A.copy(this.root.position).addScaledVector(yaxis,.98))
      *Math.tan(camera.fov*Math.PI/360)/(.57735*camera.zoom)
    const level=this.uniforms.eyeMode.value>0?0:d>(this.lod===2?32:40)?2:d>(this.lod?13:16)?1:0
    if(level===this.lod)return
    this.lod=level
    this.mesh.geometry=this.outline.geometry=this.levels[level]
  }
  get heldOpacity(){return this.uniforms.eyeMode.value>1.5?0:this.uniforms.opacity.value}
  // The frame of reference changed. There was no physical turn to impart
  // to the shoulders, eyes, hair springs or the gait.
  crossDoor(turn:number){this.prevYaw+=turn}
  fade(value:number,eyeMode=0){
    this.uniforms.eyeMode.value=eyeMode
    this.uniforms.opacity.value=value
    this.outline.visible=value>.72
    this.mesh.visible=value>.025
    if(this.objects)this.objects.group.visible=this.mesh.visible&&this.objects.group.userData.shown
  }
  reset(yaw=PI){
    this.stunts.active=false
    this.bones[4].quaternion.identity()
    this.speed=this.running=this.turnRate=0
    this.drape.reset()
    this.gait.reset()
    this.flight.reset()
    this.traverse.reset()
    this.swimming=this.airborne=this.drive=this.crouching=this.bending=this.sit=this.wave=this.grip=0
    this.prevYaw=yaw
    this.phase=this.landing=this.sideDrive=this.armDrive=0
    this.climbForm=0
    this.stroke=this.swimSpeed=0
    this.swimmer.reset()
    this.passenger.reset()
    this.lastBeat=-1
    this.strideDir=1
    this.attention.reset()
    this.uniforms.soakedCloth.value=0
    this.social.reset()
    this.gear.reset()
    this.history.reset()
    this.support.reset()
    for(const foot of this.feet)foot.reset()
    this.activity='';this.activityTime=this.warmup=this.drillTime=this.activityCan=0
    if(this.objects)this.objects.group.visible=this.objects.group.userData.shown=false
  }
  private expressions(time:number,action?:FightFrame,transfer?:TransferPose,act?:ActivityFrame){
    const goal=this.goalMorph
    goal.fill(0)
    const attention=this.attention,smile=attention.smile+.66*this.wave
    goal[0]=max(attention.blink,.64*this.landing)
    goal[1]=smile*.27*(1-goal[0])
    goal[17]=smile*.73
    goal[18]=.047*(1-smile)
    goal[23]=.53*smile
    goal[25]=.065*attention.breath+.18*this.airborne
    goal[9]=.066*this.running*(1+.45*sin(5*time))+.087*this.landing+.113*this.wave
    const focus=this.gear.focus*this.gear.weight
    goal[6]=.162*this.airborne+.095*this.running+.203*focus
    goal[21]=.267*focus+.092*this.grip
    goal[25]+=.093*this.gear.open*this.gear.weight
    goal[0]=max(goal[0],.116*this.gear.pulse*this.gear.weight)
    if(action){
      const {w,expression,impact,guard,coil}=action
      goal[0]=max(goal[0],expression*w*.79)
      goal[1]*=1-w
      goal[6]=(.278+.37*impact+.135*guard)*w*(1-expression)
      goal[9]=(.327*impact+.135*expression)*w
      goal[21]=(.635+.226*coil)*w*(1-expression)
      goal[22]=.684*expression*w
      goal[17]*=1-w;goal[23]*=1-w
    }else if(transfer){
      goal[6]=.178*transfer.reach
      goal[9]=.262*transfer.pull
      goal[21]=.43*transfer.pull
    }else if(act){
      const {w,blink,smile,focus,mouth}=act
      goal[0]=max(goal[0],blink*w)
      goal[1]*=1-w
      goal[9]=mouth*w
      goal[17]=smile*w
      goal[18]*=1-smile*w
      goal[21]=.39*w*focus
      goal[23]=.46*w*smile
      goal[25]*=1-w
    }
    this.social.expression(goal)
    // The eyelid arcs share vertices. A full blink owns both contours.
    goal[1]=min(goal[1],1-goal[0])
    goal[2]=clamp(goal[2],0,1-goal[0]-goal[1])
    const available=max(0,1-goal[0]-goal[1]-goal[2])
    goal[6]*=available
    goal[8]*=available
    let dirty=false
    const a=this.pos.array
    for(let i=0;i<goal.length;i++){
      const change=goal[i]-this.prevMorph[i]
      if(abs(change)<.001)continue
      const morph=this.m.morphs[i]
      for(let j=0;j<morph.indices.length;j++){
        const off=morph.indices[j]*3
        for(let c=0;c<3;c++)a[off+c]+=morph.deltas[j*3+c]*stature*change
      }
      this.prevMorph[i]=goal[i];dirty=true
    }
    if(dirty){
      this.pos.clearUpdateRanges()
      this.pos.addUpdateRange(this.faceStart,this.faceCount)
      this.pos.needsUpdate=true
      const applied=this.prevMorph
      this.uniforms.lipPose.value.set(applied[9],applied[17]-.72*applied[18])
    }
  }
  // Solve shoulders in the thorax frame. Both arms keep the artist's original
  // joint lengths; the elbow pole is biased outward and behind the hand.
  private reach(side:number,x:number,y:number,z:number,weight:number,poleY=-.7,forward=0){
    const first=this.bones[side>0?16:45],elbow=this.bones[side>0?23:52]
    const L=this.upperLength,R=this.lowerLength
    const v=A.set(x*side,y,z)
    const d=clamp(v.length(),.89,L+R-.015)
    v.normalize()
    const pole=B.set(.86*side,poleY,-.56+1.9*forward)
    pole.addScaledVector(v,-pole.dot(v)).normalize()
    const a=(L*L-R*R+d*d)/(2*d)
    const mid=X.copy(v).multiplyScalar(a).addScaledVector(pole,Math.sqrt(max(0,L*L-a*a)))
    const from=Y.copy(this.upperAxis);from.x*=side
    quat.setFromUnitVectors(from,mid.normalize())
    const rel=Z.copy(v).multiplyScalar(d).addScaledVector(mid,-L).normalize().applyQuaternion(quat2.copy(quat).invert())
    from.copy(this.lowerAxis);from.x*=side
    quat2.setFromUnitVectors(from,rel)
    first.quaternion.slerp(quat,weight)
    elbow.quaternion.slerp(quat2,weight)
  }
  // Follow the actual rounded steering rim. The knuckle line is tangent to
  // the rim while the palm faces its centre. A bicycle uses the fork pivot
  // and curved grips instead. Solve the elbow first, then compensate for
  // the forearm's roll so the wrist stays on the controls through turns.
  private hold(side:number,steer:number,boat:boolean,cycle:boolean,weight:number,tr:TransferPose|undefined,origin:T.Vector3,m:Motion){
    if(cycle){
      const dirt=m.model==='dirtbike',travel=dirt?(m.riderShift??0):0
      const a=steer*(dirt?.354-.13*sat(m.speed/15):.27),b=.407*side+a
      const x=.223*side,z=dirt?-.134:-.088,pivot=dirt?.551-travel*.38:.465
      knuckles.set(-side*cos(b),0,side*sin(b))
      fingers.set(sin(b),0,cos(b))
      wristPoint.set(x*cos(a)+z*sin(a),.57,pivot+z*cos(a)-x*sin(a))
        .addScaledVector(knuckles,-.062)
      if(tr?.hand){
        // Transform the moving grip before solving the arm. Solving the
        // rider's hands twice on a rising bike can fold an elbow upward.
        const target=A.copy(tr.hand).sub(origin).applyQuaternion(quat.copy(this.root.quaternion).invert())
        if(side!==tr.side){
          target.x+=side*.559*cos(a)
          target.z-=side*.559*sin(a)
          target.x=side*clamp(side*target.x,.105,.405)
        }
        wristPoint.lerp(target,1-smooth(.77,1,tr.seat))
      }
    }else{
      const a=.271-side*steer*(boat?.95:.719),b=boat?-.27:.092
      const r=boat?.257:.256
      knuckles.set(-side*sin(a),cos(a)*cos(b),cos(a)*sin(b))
      fingers.set(0,-sin(b),cos(b))
      wristPoint.set((boat?0:.006)+side*(r*cos(a)),
        (boat?.553:.585)+r*sin(a)*cos(b),(boat?.394:.393)+r*sin(a)*sin(b))
    }
    this.palmToWrist(side)
    this.solveWrist(side,weight,-.7)
  }
  private palmToWrist(side:number){
    palm.crossVectors(knuckles,fingers)
    wristPoint.addScaledVector(fingers,-.064).addScaledVector(palm,.019*side).addScaledVector(knuckles,-.003)
  }
  // A wrist target is expressed in the avatar root's frame. The forearm
  // twists independently so the thumb and knuckles keep their orientation.
  private aimHand(side:number,x:number,y:number,z:number,weight:number,up:number,roll:number,pole:number,heading=0,centre=false){
    wristPoint.set(x,y,z)
    fingers.set(0,sin(up),cos(up)).applyAxisAngle(yaxis,heading)
    knuckles.set(-side*sin(roll),cos(roll)*cos(up),-cos(roll)*sin(up)).applyAxisAngle(yaxis,heading)
    if(centre)this.palmToWrist(side)
    this.solveWrist(side,weight,pole)
  }
  private solveWrist(side:number,weight:number,pole:number,forward=0){
    const upper=this.bones[side>0?16:45],hand=this.bones[side>0?25:54]
    // Blend in the avatar frame before rotating the elbow. Interpolating
    // against the already-moving forearm can reverse the shortest arc.
    if(weight<1){
      this.root.getWorldQuaternion(restOrientation).invert()
      restOrientation.multiply(hand.getWorldQuaternion(quat))
    }
    this.root.localToWorld(wristPoint)
    // The clavicle contributes the last centimetres of reach. The arm
    // solver then works relative to the new shoulder, preserving length.
    landmark.copy(wristPoint)
    upper.parent!.worldToLocal(landmark)
    const stretch=smooth(.285,.48,landmark.length())*weight
    if(stretch>.001){
      const shoulder=this.bones[side>0?14:43]
      shoulder.rotation.y-=side*clamp(landmark.z*.74,-.14,.344)*stretch
      shoulder.rotation.z+=side*clamp(landmark.y*.78,-.082,.31)*stretch
      // Reaching across the chest can put the wrist just beyond the new
      // arm span. Use the remaining clavicle arc instead of stretching a
      // joint or letting the hand slip past its moving contact surface.
      shoulder.worldToLocal(landmark.copy(wristPoint))
      const socket=Y.copy(upper.parent!.position)
      const maxReach=(this.upperLength+this.lowerLength-.018)*stature
      if(landmark.distanceToSquared(socket)>maxReach*maxReach){
        const l=socket.length(),d=landmark.length()
        const limit=Math.acos(clamp((d*d+l*l-maxReach*maxReach)/(2*l*d),-1,1))
        const theta=socket.angleTo(landmark)
        if(theta>limit){
          quat.setFromUnitVectors(socket.normalize(),landmark.normalize())
          shoulder.quaternion.multiply(quat2.identity().slerp(quat,weight*min(.28,theta-limit)/theta))
        }
      }
    }
    upper.parent!.worldToLocal(wristPoint)
    wristPoint.sub(upper.position).multiplyScalar(1/stature)
    this.reach(side,side*wristPoint.x,wristPoint.y,wristPoint.z,weight,pole,forward)
    palm.crossVectors(knuckles,fingers)
    const bend=.711
    X.copy(fingers).multiplyScalar(side*cos(bend)).addScaledVector(palm,sin(bend))
    Y.copy(fingers).multiplyScalar(-sin(bend)).addScaledVector(palm,side*cos(bend))
    gripBasis.makeBasis(X,Y,knuckles)
    gripOrientation.setFromRotationMatrix(gripBasis)
    if(weight<1)gripOrientation.slerp(restOrientation,1-weight)
    hand.parent!.getWorldQuaternion(quat).invert()
    this.root.getWorldQuaternion(quat2)
    hand.quaternion.copy(quat.multiply(quat2).multiply(gripOrientation))
  }
  private contact(side:number,grips:Grips,origin:T.Vector3){
    const point=side>0?grips.left:grips.right
    if(!point||grips.weight<.001)return 0
    const {kind,weight}=grips
    const edge=kind==='edge',ladder=kind==='ladder',swing=kind==='swing',brace=kind==='brace'||kind==='wall'
    palmTarget.copy(point).sub(origin).applyQuaternion(quat.copy(this.root.quaternion).invert())
    if(edge)this.traverse.hand(side,palmTarget)
    const elevation=clamp(atan2(palmTarget.y-1.13,max(.088,palmTarget.z)), -.56,1.27)
    const up=brace?1.06:swing?.34:edge?-.125:ladder?.691+elevation*.264:elevation*.57
    const heading=kind==='wall'?side*1.43:swing?-side*.78:clamp(atan2(palmTarget.x-side*.12,max(.088,palmTarget.z)),-.81,.81)*.53
    const {x,y,z}=palmTarget
    this.aimHand(side,x,y,z,weight,up,edge||ladder||brace?1.46:swing?.08:.71,swing?-.88:-.54,heading,true)
    return weight*(brace?.03:swing||ladder?.94:edge?.67:.36)
  }
  pose(m:Motion,origin=this.root.position){
    const {state,speed,vy,yaw,time:t}=m
    const dt=clamp(m.dt,.001,.05)
    const b=this.bones
    b[4].quaternion.identity()
    const tr=m.transfer,action=m.fight?sampleFight(m.fight,t):undefined
    const activity=!tr&&!action&&(state==='idle'||state==='move'||state==='wave')?this.activity:''
    if(activity==='stretch'){
      this.drillTime=this.activityTime
      this.warmup=damp(this.warmup,1,15,dt)
    }else{
      this.drillTime+=dt
      this.warmup=activity||tr||action||state!=='idle'?0:damp(this.warmup,0,22,dt)
    }
    const act=this.warmup>.003?activityFrame('stretch',this.drillTime,this.warmup):
      activity?activityFrame(activity,this.activityTime):undefined
    const boarding=tr?.kind==='boat'&&!!m.model
    const strideStep=tr?sat(tr.step):0,reach=tr&&!(boarding&&tr.seat>.18)?sat(tr.reach):0,pull=tr?sat(tr.pull):0
    const cycle=m.model==='jetski'||(tr?tr.kind==='cycle':state==='cycle')
    const boat=!cycle&&(tr?tr.kind==='boat':state==='boat')
    this.root.rotation.set(m.slope??0,yaw,m.tilt??0,'YXZ')
    this.studio.renderer.getDrawingBufferSize(pixelSize)
    const inSeat=state==='sit'||state==='drive'||state==='swing'||state==='boat'||state==='slide'||state==='cycle'
    const airborne=state==='jump'||state==='fall'
    const climbing=state==='climb'||state==='ladder'||state==='vault'||state==='hang'
    const moving=state==='move'||state==='crouch'
    const stride=m.stride??(moving?speed:0)
    this.drive=tr?cycle?0:sat(tr.seat):damp(this.drive,state==='drive'||state==='boat'?1:0,19,dt)
    this.sit=tr?sat(tr.seat):m.seatWeight!=null?sat(m.seatWeight):damp(this.sit,inSeat?1:0,19,dt)
    this.swimming=damp(this.swimming,state==='swim'?1:0,14,dt)
    this.swimSpeed=damp(this.swimSpeed,state==='swim'?smooth(.14,3.17,speed):0,7,dt)
    this.stroke=m.stroke??(this.stroke+dt*strokeRate(speed,m.diveDepth??0))%TAU
    this.airborne=damp(this.airborne,airborne?1:0,airborne?19:17,dt)
    this.grip=damp(this.grip,climbing?1:0,17,dt)
    this.climbForm=damp(this.climbForm,state==='ladder'?1:0,18,dt)
    this.wave=damp(this.wave,m.wave??(state==='wave'?1:0),10,dt)
    this.crouching=damp(this.crouching,m.crouch??(state==='crouch'?1:0),17,dt)
    const old=this.speed
    this.speed=damp(this.speed,stride,15,dt)
    const ground=m.grounding
    const movingMix=ground?.move??smooth(.05,1.37,this.speed)
    const run=this.running=ground?.run??damp(this.running,runMix(this.speed),16,dt)
    const seat=this.sit,swim=this.swimming,air=this.airborne,grab=this.grip,wave=this.wave
    const footHold=ground?0:grab*(1-sat(m.rungs?.weight??0))
    const turnDelta=angle(yaw-this.prevYaw)
    this.turnRate=damp(this.turnRate,clamp(turnDelta/dt,-5.2,5.2),9,dt)
    this.prevYaw=yaw
    const rate=this.turnRate
    const strideLength=strideMetres(this.speed)
    const lastPhase=this.phase
    this.phase=ground?ground.phase*TAU:this.phase+TAU*dt*this.speed/strideLength
    const phi=this.phase
    const beat=Math.floor(phi/PI)
    if(beat===this.lastBeat+1&&this.lastBeat>=0&&phi>lastPhase&&phi-lastPhase<1.01&&movingMix>.3&&moving)this.onFoot?.(beat%2)
    this.lastBeat=beat
    const gear=this.gear,attention=this.attention
    gear.update(this.gearPose,m,dt,(1-(action?.w??0))*(1-(act?.w??0))*(1-max(swim,seat,grab,wave,reach)),
      movingMix,run,phi,pixelSize.x/max(1,pixelSize.y))
    const special=this.stunts.active=!!(m.floor||m.balance||m.carry||m.gesture||m.rod!==undefined)
    const resting=state==='idle'&&!special&&!action&&!act&&!tr&&!m.grips&&gear.weight<.02&&movingMix<.08&&seat<.01
    const soaked=this.uniforms.soakedCloth
    soaked.value=swim>.001?max(soaked.value,swim):max(0,soaked.value-dt*.086)
    attention.update(t,dt,resting,m.look??0,m.lookPitch??0,rate,max(gear.weight,act?.w??0,action?.w??0),
      m.carry?0:m.rain,swim>.96,ground?run:0)
    this.strideDir=damp(this.strideDir,m.localZ!=null&&speed>.17?clamp(m.localZ/speed,-1,1):1,14,dt)
    this.sideDrive=damp(this.sideDrive,m.localX!=null&&speed>.17?clamp(m.localX/speed,-1,1):0,15,dt)
    this.armDrive=damp(this.armDrive,movingMix,14,dt)
    const idle=1-movingMix
    const wander=sin(t*.91)+.37*sin(t*1.73)
    const breathing=attention.breath
    const bend=this.crouching
    const gait=this.gait,flight=this.flight
    gait.sample(m,dt,phi/TAU,movingMix,run,this.strideDir,this.sideDrive,rate)
    flight.sample(m,dt,phi/TAU,airborne)
    const bob=gait.bob
    this.landing=damp(this.landing,m.landing??0,(m.landing??0)>this.landing?31:13,dt)
    const landing=this.landing
    const prog=m.progress??0
    const keys=this.keys
    keys.read(state,prog,tr?0:seat,m.grips?.weight??0)
    const restFoot=cycle&&(!m.model||m.model==='cycle')?sat(m.cycleStand??0)*seat:0,pedal=cycle?seat*(m.pedaling??0):0
    const helm=boat?this.drive*(m.steering??0):0
    const mount=state==='climb'||state==='vault'?sin(prog*PI):0
    this.bending=damp(this.bending,landing*.39,16,dt)
    const duck=tr?strideStep*(cycle?.24:boat?.282:.432)+.172*reach*(1-this.sit)-.248*pull:0
    const lean=mix(gait.lean,flight.lean,air)+.236*bend+.37*mount+
      (.293+.473*this.swimSpeed)*swim+.05*this.drive+keys.lean+
      this.bending+.011*attention.inhale+duck+.094*(ground?.grade??0)+.084*(ground?.block??0)+
      gear.weight*gear.lean+.068*pedal+
      (boat?.108*this.drive+.114*abs(helm):0)
    const hips=this.bind[4]
    const settle=-.477*seat-.239*bend-.213*landing-.117*mount-flight.load*air-gait.lower-gear.weight*gear.drop
    const lateral=gait.shift+.004*idle*sin(t*1.74)+attention.shift+keys.shift+gear.weight*gear.shift
    const balance=1-.61*gear.weight*gear.support
    const strideTwist=gait.twist*balance
    const counter=((.137+.071*run)*gait.counter+.084*gait.yaw+flight.twist*air)*balance
    const loading=gait.tilt+flight.tilt*air
    const bank=gait.bank
    const headAngle=attention.glance
    b[4].position.set(hips.x+lateral,hips.y+settle+(.007*breathing-.009)*idle+bob*movingMix*(1-air),
      hips.z+.031*seat-.081*bend-.061*landing+gait.advance)
    b[5].rotation.set(.019*run-.051*bend,-(.113+.035*run)*strideTwist-gait.yaw-.56*air*flight.twist+.226*gear.weight*gear.twist,
      -loading-attention.shift*.82-.27*gear.weight*gear.bank)
    b[6].rotation.set(lean*.682,.439*counter+.54*attention.shoulders+.029*rate+.407*gear.weight*gear.twist,
      .006*idle*wander+bank+.401*loading+attention.shift*.78+.67*gear.weight*gear.bank)
    b[7].rotation.set(lean*.318,.012*wander+.561*counter+.46*attention.shoulders+keys.twist+
      (.083+.14*this.swimSpeed)*swim*sin(this.stroke-.387)+
      .593*gear.weight*gear.twist,.433*loading+.26*attention.bank+.33*gear.weight*gear.bank)
    b[8].rotation.set(-lean*.39+.044*run+.38*attention.pitch+.32*gear.weight*gear.head,
      .36*headAngle-.308*counter-.29*gear.weight*gear.twist,.008*wander-.28*bank-.19*gear.weight*gear.bank)
    b[9].rotation.set(-lean*.54+.012*cos(2*phi)*movingMix-.054*swim+.008*idle*sin(t*1.25)+.62*attention.pitch+keys.pitch,
      headAngle*.64-.496*counter-.537*gear.weight*gear.twist-.48*keys.twist,
      -.081*wave+.74*attention.bank-.47*bank-.54*loading-.46*gear.weight*gear.bank)
    b[9].rotation.x+=.68*gear.weight*gear.head
    const reaction=balance*(1-max(seat,swim,grab,air))
    b[7].rotation.x+=.082*gait.shoulderLag*reaction
    b[8].rotation.x-=.047*gait.shoulderLag*reaction
    b[9].rotation.y+=gait.headLead*reaction
    if(gear.weight>.001){
      // Wrist, shoulder, sternum and head respond in succession. Keep
      // the base translation upstream of foot IK so a planted sole stays put.
      const {weight:w,motion:g}=gear
      b[4].position.z+=w*(.014*g.load-.018*g.chest-.011*g.rise)
      b[5].rotation.y+=w*(.026*g.chest-.034*g.rise)
      b[6].rotation.x-=w*(.043*g.chest+.023*g.rise)
      b[6].rotation.z-=w*.029*g.chest
      b[7].rotation.x-=w*.064*g.shoulder
      b[7].rotation.y-=w*(.079*g.shoulder-.043*g.rise)
      b[7].rotation.z+=w*(.037*g.shoulder+.013*g.touch)
      b[8].rotation.x+=w*(.038*g.chest-.023*g.head)
      b[9].rotation.x+=w*(.027*g.head+.052*g.touch)
      b[9].rotation.y+=w*(.079*g.display+.048*g.chest)
      b[9].rotation.z-=w*(.023*g.head+.053*g.cant)
    }
    if(cycle){
      b[4].position.x+=.051*restFoot+.009*pedal*sin(prog)
      b[4].position.y-=.026*restFoot+.006*pedal*cos(2*prog)
      b[5].rotation.z-=.065*restFoot+.031*pedal*sin(prog-.38)
      b[6].rotation.z+=.139*restFoot+.042*pedal*sin(prog)
      b[7].rotation.y+=.041*pedal*cos(prog)
    }
    if(boat){
      b[7].rotation.y-=.116*helm
      b[6].rotation.z-=.079*helm
      b[8].rotation.z+=.061*helm
    }
    if(climbing||grab>.001)this.traverse.trunk(m,b,grab,this.climbForm,dt)
    if(!m.model&&(m.grips?.kind==='touch'||m.grips?.kind==='brace')){
      const w=m.grips.weight,touch=m.grips.kind==='touch'
      b[6].rotation.x+=(touch?.154:.086)*w
      b[7].rotation.y+=touch?.126*w:0
      b[4].position.y-=.025*w
      b[4].position.z+=touch?.025*w:-.026*w
      b[9].rotation.x-=.069*w
    }
    if(tr){
      const s=tr.side,interact=reach*(1-seat)
      b[4].position.x+=s*(.052*strideStep-.031*interact)
      b[4].position.y-=.066*interact+(cycle?.009:boat?.045:.115)*strideStep
      b[4].position.z-=.076*pull
      b[6].rotation.z+=s*(.128*strideStep+.062*interact-.2*reach*seat)
      b[7].rotation.y-=s*(.201*interact-.314*pull-.214*reach*seat)
      b[8].rotation.x+=.19*strideStep+.098*interact
      if(tr.yanked||tr.stumble){
        const tug=tr.yanked??0,catchStep=tr.stumble??0
        b[4].position.y-=.085*catchStep
        b[6].rotation.z-=s*(.19*tug-.12*catchStep)
        b[7].rotation.y+=s*.32*tug
        b[8].rotation.x+=.33*catchStep-.12*tug
        b[9].rotation.z+=s*.14*tug
      }
      b[9].rotation.y+=s*(.186*seat*reach-.084*interact)
    }
    if(action){
      const {w,shift,drop,advance,twist,roll,bend,expression}=action
      b[4].position.x+=w*shift
      b[4].position.y-=w*drop
      b[4].position.z+=w*advance
      b[5].rotation.y+=twist*w*.27
      b[6].rotation.x+=bend*w*.7
      b[6].rotation.y+=twist*w*.59
      b[6].rotation.z+=roll*w*.61
      b[7].rotation.x+=bend*w*.3
      b[7].rotation.y+=twist*w*.41
      b[7].rotation.z+=roll*w*.39
      b[8].rotation.y-=twist*w*.33
      b[8].rotation.x+=w*(.04-.32*bend+.134*expression)
      b[9].rotation.x+=w*(-.421*bend+.147*expression)
      b[9].rotation.y-=twist*w*.43
      b[9].rotation.z-=roll*w*.375
    }
    if(act){
      const {w,lean,roll,twist,drop,shift,advance,pitch,look}=act
      b[4].position.x+=shift*w
      b[4].position.y-=drop*w
      b[4].position.z+=advance*w
      b[5].rotation.y+=twist*w*.18
      b[6].rotation.x+=lean*.62*w
      b[6].rotation.y+=twist*.574*w
      b[6].rotation.z+=roll*.646*w
      b[7].rotation.x+=lean*.38*w
      b[7].rotation.y+=twist*.426*w
      b[7].rotation.z+=roll*.354*w
      b[8].rotation.x+=(pitch-lean*.57)*.43*w
      b[9].rotation.x+=(pitch-lean*.57)*.57*w
      b[9].rotation.y+=w*(look-twist*.44)
      b[9].rotation.z-=.18*roll*w
    }
    if(!action&&!tr&&!act){
      if(special)this.stunts.trunk(m,b)
      const stairs=ground?.stairs??0
      if(abs(stairs)>.001){
        const load=sin(phi-.39)
        b[4].position.y-=abs(stairs)*(.026+.014*load*load)
        b[4].position.x+=.019*stairs*load
        b[4].position.z+=.033*stairs
        b[6].rotation.x+=stairs*.077
        b[7].rotation.z-=.044*load*stairs
        b[9].rotation.x+=abs(stairs)*.072-stairs*.097
      }
    }
    this.social.body(m,b,action,act,wave,seat)
    this.passenger.trunk(m,b,seat,rate,dt)
    this.swimmer.update(m,b,swim,this.swimSpeed,this.stroke,rate,dt)
    this.history.trunk(b,dt)
    b[11].rotation.set(clamp(attention.tilt+(act?act.pitch*act.w*.18:0)+.056*gear.weight*gear.open,-.048,.048),
      clamp(attention.gaze+(act?act.look*act.w*.33:0)+.049*gear.weight*gear.motion.display,-.078,.078),0)
    b[12].quaternion.copy(b[11].quaternion)
    const stepPhase=phi/TAU
    for(const leg of this.feet){
      leg.prepare(m,stepPhase,strideLength,movingMix,run,bend,footHold,action,act)
      if(tr)this.passenger.riseToHandle(leg)
      const extraWidth=gear.spread*gear.weight*idle
      leg.target.x+=leg.side*extraWidth*.57
      leg.target.z+=leg.side*extraWidth
      if(special&&!action&&!tr&&!act)this.stunts.foot(m,leg)
    }
    const hold=ground?0:grab*(1-sat((m.rungs?.crest??0)*4))
    this.support.adjust(b,this.feet,1-max(seat,swim,air,hold,strideStep),dt)
    if(gear.weight>.001){
      landmark.copy(this.bind[13]).add(this.bind[15])
      this.root.worldToLocal(b[7].localToWorld(landmark))
      gear.position(b[4].position.y-hips.y,b[4].position.z-hips.z,lateral,t,phi,landmark,bend,this.root,b[7])
    }
    for(const side of [-1,1]){
      const idx=side===1?0:1
      const leg=this.feet[idx]
      const planted=this.passenger.support(m,leg,seat,restFoot)
      leg.solve(b)
      const a=phi+idx*PI
      const L=leg.thighLength,R=leg.shinLength
      let {hinge,thigh}=leg
      // Give the planted shoe back to IK on the touchdown tick. The
      // upper body can continue its counter-motion as the knees compress.
      const freeAir=ground?0:air
      let tip=leg.pitch,free=max(freeAir,seat,swim,footHold)
      thigh=mix(thigh,flight.thigh(side),freeAir)
      hinge=mix(hinge,flight.hinge(side),freeAir)
      tip=mix(tip,flight.ankle(side),freeAir)
      const relaxedSeat=seat*(1-this.drive)*(cycle?0:1)
      thigh=mix(thigh,-1.49-.18*this.drive+side*.052*this.drive+.021*side*relaxedSeat,seat)
      hinge=mix(hinge,1.45-.37*this.drive+.036*sin(t*1.8+idx*PI)*relaxedSeat,seat)
      tip=mix(tip,-.066-.18*this.drive+.048*side*relaxedSeat,seat)
      if(state==='swing'||state==='slide'){
        const slide=state==='slide'
        // The pendulum's own angle drives the legs, including when its
        // acceleration changes or the rider returns to a moving seat.
        hinge=mix(hinge,slide?.536+.061*side:.941+1.44*(m.slope??0)+.046*side,seat)
        tip=mix(tip,slide?-.21+.036*side:-.127+.31*(m.slope??0),seat)
      }
      if(cycle){
        const q=prog+idx*PI,v=.469-.134*cos(q),f=.126+.134*sin(q)
        const h=Math.acos(clamp((v*v+f*f-L*L-R*R)/(2*L*R),-1,1))
        thigh=mix(thigh,-atan2(f,v)-atan2(R*sin(h),L+R*cos(h)),seat)
        hinge=mix(hinge,h,seat)
        tip=mix(tip,0,seat)
      }
      if(this.swimmer.active>.001){
        const water=this.swimmer
        water.kick(side)
        thigh=mix(thigh,water.thigh,water.active)
        hinge=mix(hinge,water.knee,water.active)
        tip=mix(tip,water.toe,water.active)
      }
      const climbPhase=idx*PI+prog*TAU*2
      const brace=state==='hang'?.112*sin(1.96*t+idx*PI)+.044*sin(3.01*t-.66):0
      const lead=side>0?1.063:.437
      const grabThigh=mix(-.42-lead*mount+brace,-.86+.47*sin(climbPhase),this.climbForm)
      thigh=mix(thigh,grabThigh,footHold)
      hinge=mix(hinge,mix(.72+.73*mount-brace*.67,1.13-.51*sin(climbPhase-.146),this.climbForm),footHold)
      tip=mix(tip,.26-.128*mount+.084*this.climbForm*cos(climbPhase),footHold)
      let outward=side*(.038*seat+.069*freeAir+.064*footHold),pivot=side*(.053*seat+.04*freeAir)
      outward-=.116*flight.lateral*freeAir
      if(this.swimmer.active>.001){
        outward=mix(outward,this.swimmer.spread,this.swimmer.active)
        pivot=mix(pivot,this.swimmer.yaw,this.swimmer.active)
      }
      if(cycle){
        outward+=side*.059*seat
        if(side>0){
          thigh=mix(thigh,-.147,restFoot)
          hinge=mix(hinge,.154,restFoot)
          tip=mix(tip,.398,restFoot)
          outward+=.081*restFoot
          pivot+=.175*restFoot
        }
      }
      if(tr){
        const crossing=side*tr.side<0
        const lift=crossing?strideStep:cycle?strideStep*.075:boat?strideStep*.37:
          max(strideStep*.097,smooth(.42,.86,seat)*smooth(.067,.657,strideStep))
        const leadOut=cycle?.512:boat?.286:.24
        if(cycle&&!crossing){
          // Keep the near shoe under the hips until the other shoe has
          // cleared the step-through frame, then tuck it onto the pedal.
          const plant=strideStep*(1-smooth(.42,.895,seat))
          thigh=mix(thigh,-.11,plant)
          hinge=mix(hinge,.21,plant)
          tip=mix(tip,.057,plant)
        }
        thigh=mix(thigh,cycle?-1.79:boat?-1.35:-1.966,lift)
        hinge=mix(hinge,cycle?2.185:boat?1.68:2.51,lift)
        tip=mix(tip,cycle||boat?.32:.06,lift)
        outward+=side*lift*leadOut
        pivot-=side*.24*lift
        free=max(free,lift)
      }
      if(action){
        const {w,floor}=action
        if(side<0){
          thigh=mix(thigh,-1.032,w*floor)
          hinge=mix(hinge,2.56,w*floor)
          tip=mix(tip,.378,w*floor)
          free=max(free,w*floor)
        }
        const track=legTrack(action,side)
        thigh=mix(thigh,track.thigh,track.weight)
        hinge=mix(hinge,track.hinge,track.weight)
        tip=mix(tip,track.tip,track.weight)
        outward+=track.outward
        pivot+=track.pivot
        free=max(free,track.weight)
      }
      if(act){
        const raised=max(0,act.knee*side)*act.w
        if(act.name==='kick'){
          const {kick,backswing,follow}=act
          thigh=mix(thigh,-.365+.634*backswing-.559*kick-.437*follow,raised)
          hinge=mix(hinge,.852+.501*backswing+.103*kick-.142*follow,raised)
          tip=mix(tip,.227+.352*backswing-.294*kick-.177*follow,raised)
          outward+=raised*.166
          pivot+=raised*.151
        }else{
          thigh=mix(thigh,-1.32,raised)
          hinge=mix(hinge,1.37,raised)
          tip=mix(tip,.391,raised)
        }
        free=max(free,raised)
        pivot-=act.twist*.078*act.w
      }
      thigh-=this.social.seatedLift
      hinge+=this.social.swingLeg(side)
      tip+=this.social.relaxToe(side)
      if(planted>0){
        thigh=mix(thigh,leg.thigh,planted)
        hinge=mix(hinge,leg.hinge,planted)
        tip=mix(tip,leg.pitch,planted)
        free*=1-planted
        outward*=1-planted
        pivot*=1-planted
      }
      leg.apply(b,thigh,hinge,tip,outward,pivot,free)
      this.history.leg(b,leg.root,dt,ground?leg.plant*(1-free):0)
      // Natural counter-swing and anticipation in shoulders, elbows and fingers.
      const upper=b[side>0?16:45],elbow=b[side>0?23:52],hand=b[side>0?25:54]
      const carry=gear.weight*(side>0?gear.leftWeight:1)
      const swingDrive=this.armDrive*(1-.72*carry)
      const sweep=gait.sweep(side,run)*swingDrive+side*gait.lag*(1-carry)
      const flick=side<0?attention.flick:0,shake=side<0?attention.shake:0
      const relax=.075+run*.386+.024*sin(t*1.63+idx)+.167*landing+.173*gait.stop-
        .164*gait.shoulderLag*reaction-.167*flick
      const armSwing=mix(relax+sweep,flight.arm(side),air)
      const armPitch=mix(armSwing,-.21,seat)-lean*.62+keys.sweep*(climbing?side:1)
      const armRoll=.183*flight.lateral*air+side*(-.588+.004*movingMix+.111*bend+flight.spread*air+.081*seat+.179*landing+
        .089*abs(this.sideDrive)+.026*attention.breath+.051*gait.stop+.058*max(0,sweep)+.32*flick+.053*shake)
      const crossBody=(.056+.153*run)*max(0,-sweep)
      upper.rotation.set(armPitch,side*(.045-crossBody)+.043*sin(a)*movingMix+.091*this.sideDrive,armRoll,'XYZ')
      const loose=-.19-gait.curl(side,run)*swingDrive-.057*breathing-.121*gait.stop-.322*flick+.134*shake
      const curl=mix(mix(loose,flight.elbow(side),air),-.86,seat)+keys.flex
      elbow.quaternion.setFromAxisAngle(zaxis,-armRoll)
      elbow.quaternion.multiply(quat.setFromAxisAngle(xaxis,curl)).multiply(quat.setFromAxisAngle(zaxis,armRoll))
      hand.rotation.set(gait.wrist(side,.148*sin(a-.53))*swingDrive+.032*breathing+.129*gait.stop-.297*shake,
        .078*side,-.117*side-.068*sin(a-.72)*swingDrive+.142*shake)
      const shoulder=b[side>0?14:43]
      shoulder.rotation.set(.015*attention.inhale-.043*sweep,side*(.147*sweep-.036*air-.067*landing),
        side*(.023*attention.inhale+gait.lift+.032*sin(a-.3)*swingDrive+.094*air))
      shoulder.rotation.y-=side*carry*(.058+.107*gear.lift)
      shoulder.rotation.z+=side*carry*(gear.shoulder+.013*sin(a-.61)*movingMix)
      if(carry>.001){
        const g=gear.motion
        const echo=side<0?g.shoulder:.63*g.chest
        shoulder.rotation.x+=carry*(.087*echo+.053*g.load)
        shoulder.rotation.y+=carry*side*(.154*echo-.061*g.rise)
        shoulder.rotation.z+=carry*side*(.096*echo+.042*g.rise)
      }
      this.social.shoulder(shoulder,side,action,act)
      if(grab>.001)this.traverse.shoulder(shoulder,side,grab)
      b[side>0?24:53].quaternion.identity()
      b[side>0?17:46].quaternion.identity()
      let grasp=tr?smooth(.28,.97,seat):cycle?seat:this.drive
      if(cycle&&tr)grasp=max(grasp,smooth(.02,.46,seat),reach*(side===tr.side?1:.57+.43*smooth(0,.46,seat)))
      if(boarding)grasp=m.grips?0:tr.reach
      if(m.model==='row'||m.model==='cart'||m.model==='skate'||m.model==='surf')grasp=0
      if(grasp>.001)this.hold(side,m.steering??0,boat,cycle,grasp,tr,origin,m)
      if(this.social.bench>.001)this.social.lap(this.root,b,side,this.aim)
      if(state==='slide'&&seat>.002){
        const arc=sin(PI*prog)
        this.aimHand(side,side*(.262+.061*arc),.516+.225*arc+.039*side,
          .153-.125*arc,seat,.031+.328*arc,1.211,-.63,side*.442)
      }
      if(this.swimmer.shore>.001&&!action&&!m.grips&&!tr&&gear.weight<.02){
        const lift=this.swimmer.shore*(1-swim)
        upper.rotation.z+=side*.348*lift
        upper.rotation.x-=.162*lift
      }
      if(this.swimmer.active>.001)this.swimmer.arm(side,b,this.swimReach)
      if(grab>.001&&!m.grips&&climbing){
        const y=state==='ladder'?2.42+1.16*sin(climbPhase+PI):3.03-4.87*prog
        this.reach(side,.57,y,2.65-1.52*mount,grab,-.08)
      }
      if(state==='swing'&&!m.grips)this.reach(side,2.51,1.87,.76+7.4*sin((m.slope??0)*1.174),seat)
      if(m.grips)grasp=max(grasp,m.model?
        this.passenger.grip(m,side,origin,this.root.quaternion,this.aim):this.contact(side,m.grips,origin))
      if(this.social.wave>.001&&side<0)this.social.hello(this.aim)
      if(tr&&!cycle&&!boarding){
        const door=side===tr.side
        const grip=door?reach*(boat?1-smooth(.5,1,seat):1):max(strideStep*.82,pull*.96)*(1-seat)
        if(grip>.001){
          // The handle follows a rotating door. Convert with the current
          // simulation anchor, independently of render interpolation.
          const to=tr.hand
          let x=side*(door?.213:.156),y=.887-.38*seat,z=.329,heading=0
          if(door&&to){
            palmTarget.copy(to).sub(origin).applyQuaternion(quat.copy(this.root.quaternion).invert())
            x=palmTarget.x;y=palmTarget.y;z=palmTarget.z
            heading=clamp(atan2(x-side*.105,max(.017,z)), -1.41,1.41)
          }
          if(door)shoulder.rotation.z+=side*.563*this.passenger.highDoor
          this.aimHand(side,x,y,z,grip,door&&to&&!boat?clamp((y-.868)*1.49-.454,-.454,.716):-.454,.66,-.58,heading,door&&!!to)
          grasp=max(grasp,grip*(door?.816:.28))
        }
        if(tr.yanked||tr.stumble){
          const tug=tr.yanked??0,catchStep=tr.stumble??0
          const strength=max(tug,catchStep)
          const caught=side===tr.side
          palmTarget.set(side*(.26+.18*catchStep+(caught?.14:0)*tug),.85+.2*tug,.245+(caught?.065:.17)*tug)
          if(caught&&tr.heldWrist&&tug>0){
            const grabbed=A.copy(tr.heldWrist).sub(origin).applyQuaternion(quat.copy(this.root.quaternion).invert())
            palmTarget.lerp(grabbed,tug)
          }
          this.aimHand(side,palmTarget.x,palmTarget.y,palmTarget.z,strength,-.36,.19,-.76)
          grasp=max(grasp,.23*tug)
        }else if(pull>.001){
          this.aimHand(side,side*.147,1.082+.046*pull,.362-.127*pull,pull,.046,.38,-.814)
          grasp=max(grasp,pull*.94)
        }
      }
      let fist=0
      if(action){
        const track=handTrack(action,side,this.social.eye)
        const hands=smooth(.035,.81,action.w)
        this.aimHand(side,track.x,track.y,track.z,hands,track.angle,track.roll,track.pole,track.heading)
        fist=hands*track.close
        grasp=max(grasp,fist)
      }
      let pinch=0
      if(side<0&&attention.hat>.002){
        const {hat,brim}=attention
        // Approach the actual left edge of the hat ornament with the
        // index and thumb, sliding along the brim before releasing.
        landmark.set(-.196+.031*brim,-.098+.008*brim,.18+.026*brim)
        this.root.worldToLocal(b[166].localToWorld(landmark))
        this.aimHand(side,landmark.x-.077*(1-hat),landmark.y,
          landmark.z+.092*(1-hat),hat,.686+.083*brim,1.04,-.72,2.2)
        pinch=.79*brim
        grasp=.243*hat
      }
      if(side>0&&attention.bag>.002){
        const {bag,strap}=attention
        landmark.set(.061-.096*strap,.093+.028*strap,.221-.041*strap).applyAxisAngle(yaxis,satchelYaw)
        this.root.worldToLocal(b[172].localToWorld(landmark))
        this.aimHand(side,landmark.x+.056*(1-bag),landmark.y,landmark.z+.048*(1-bag),
          bag,-.667-.101*strap,.104,-.91,-1.716)
        pinch=.56*strap
        grasp=.18*bag+.39*strap
      }
      if(carry>.001){
        const right=side<0
        wristPoint.copy(right?gear.right:gear.left)
        gear.hand(side,fingers,knuckles)
        this.palmToWrist(side)
        this.solveWrist(side,carry,right?gear.rightPole:gear.leftPole,right?0:gear.leftForward)
        grasp=max(grasp,carry*(right?.918:.676*(1-gear.open)))
        fist=carry*(right?gear.tight:.084*(1-gear.open))
      }
      if(act){
        if(act.name==='stretch'){
          // Follow the class using the shoulder's rest angle.
          // The arm passes through horizontal before the overhead reach.
          const {open,lift,roll,squat,w}=act
          b[side>0?14:43].rotation.z=side*(.108*open+.143*lift)*w
          upper.rotation.z+=side*(1.356*open+.886*lift)*w
          upper.rotation.x+=(-.483*squat+.083*lift)*w
          upper.rotation.y-=.122*open*side*w
          elbow.quaternion.slerp(quat.setFromAxisAngle(xaxis,-.078-.23*squat),w*open)
          hand.rotation.z+=side*w*(.124*open+.154*lift)
          hand.rotation.y+=.085*w*roll
        }else{
          const target=side>0?act.left:act.right
          if(target){
            const w=act.w*target.weight
            const pastBag=side>0?smooth(.02,.33,w)*(1-smooth(.441,.84,w)):0
            this.aimHand(side,target.x+.079*pastBag,target.y,target.z+.061*pastBag,w,target.up,target.roll,target.pole,target.heading)
            grasp=max(grasp,w*target.grip)
            pinch=w*target.pinch
          }
        }
      }
      let gesture=0
      if(special&&!action&&!tr&&!act){
        gesture=this.stunts.hand(m,b,side,origin,this.aim)
        if(gesture>0)grasp=gesture
        else if(gesture<0)grasp=0
      }
      if(m.surrender&&!tr&&!m.grips){
        const t=smooth(0,1,m.surrender)
        shoulder.rotation.z+=side*.12*t
        const lower=m.guided??0
        this.aimHand(side,side*(.287-.16*lower),1.24-.34*lower,.132+.196*lower,t,1.23-.71*lower,1.19-.53*lower,-.72,side*.11,true)
        grasp=0;gesture=-t
      }
      const supportHand=m.grips?.kind==='edge'&&(state==='vault'||state==='climb')
      this.history.arm(b,side,dt,supportHand?1.68:this.climbForm)
      if(side<0&&gear.weight>.001)this.gear.attach(this.gearAnchor,this.root,hand)
      if(side>0&&gear.weight>.001)this.gear.exchange(this.exchangeAnchor,this.root,hand)
      if(side<0&&act){
        landmark.set(-.036,-.056,.003)
        this.activityAnchor.position.copy(this.root.worldToLocal(hand.localToWorld(landmark)))
        const float=act.name==='cast'?.018*sin(t*3.28):0
        this.activityAnchor.rotation.set(act.anchorPitch+float,act.anchorYaw,0,'YXZ')
      }
      const thumb=side>0?27:56
      const fan=side>0?gear.open*carry:0
      b[thumb].rotation.set(.782*fist+.43*pinch+.136*fan,side*(fist*.42+.21*pinch+.242*fan),
        -side*(grasp*1.051+.255*pinch-.196*fan))
      b[thumb+1].rotation.set(.165*grasp+.133*fist,.135*fist*side,-.249*side*grasp)
      b[thumb+2].rotation.set(.21*grasp,0,-.179*side*grasp)
      if(carry>.001){
        // The small hands have different thumb rest axes. Curl each
        // towards its palm, particularly in the foreground camera.
        const contact=carry*(1-gear.open)
        if(side<0){
          b[thumb].rotation.x+=.293*carry
          b[thumb].rotation.y-=.111*carry
          b[thumb].rotation.z+=.411*carry
          b[thumb+1].rotation.z-=.106*carry
        }else{
          b[thumb].rotation.x+=.28*contact
          b[thumb].rotation.y+=.21*contact
          b[thumb].rotation.z+=.113*contact
        }
      }
      for(let f=0;f<4;f++){
        const first=(side>0?30:59)+3*f
        const openness=max(this.swimmer.open,-gesture,wave*(side<0?1:0),action?.open??0,m.grips?.kind==='brace'?m.grips.weight:0,
          fan?gear.finger(f)*carry:0)
        const close=(.187+.036*f+.037*sin(t*1.76+.39*f+side)+.49*run+.73*this.drive+
          .15*air+(cycle?.67*seat:0))*(1-.92*openness)
        for(let j=0;j<3;j++){
          const finger=b[first+j]
          const gripBend=(j===0?.736:j===1?.775:.919)+fist*(j===0?.438:j===1?.493:-.075)+(f===0?.315:-.141)*pinch
          finger.rotation.set(-close*(j===1?1.12:.76)*.31*(1-grasp),
            j===0?side*(f-1.5)*(.029+.083*openness)*(1-grasp):0,
            -side*mix(close*(j===1?.98:.64),gripBend-(f===3?.224:f===2?.046:0),grasp))
          if(gesture<0&&m.gesture?.kind==='photo'){
            if(f>1)finger.rotation.z=side*gesture*.95
            else if(j===0)finger.rotation.y+=side*gesture*(f===0?.197:-.177)
          }
          if(side<0&&carry>.001){
            const bend=(j===0?1.278+.031*f:j===1?1.144+.037*f:.887-.027*f)+.054*gear.tight
            finger.rotation.z=mix(finger.rotation.z,bend,carry)
          }
        }
      }
    }
    if(m.rod!==undefined)waterPose(m,b,this.aim)
    if(m.ragdoll)this.fallPose.apply(m.ragdoll,b,this.root,dt)
    b[169].position.copy(this.bind[169])
    this.drape.update(b,this.bind,{
      dt,t,phase:phi,move:movingMix,run,air,seat,swim,turn:rate,step:strideStep,
      carry:gear.weight*(.63+.37*gear.lift),
      braking:gait.stop,transfer:gait.tilt,
      impact:m.ragdoll?.impact??(action?action.w*action.impact:gear.pulse*gear.weight),wind:act?.wind??0,
      landing:max(landing,m.floor?.bounce??0),bend,lean,bob,vertical:vy,side:this.sideDrive,
      push:ground?.push??clamp((this.speed-old)*5,-1,1),strap:attention.strap,brim:attention.brim
    })
    if(m.floor?.kind==='roll')this.stunts.roll(m.floor,b)
    else if(m.floor)this.stunts.ground(m.floor,b)
    if(m.ragdoll)this.fallPose.clearance(m.ragdoll,b,dt)
    this.expressions(t,action,tr,act)
    if(act&&act.prop>.002&&!this.objects){
      this.objects=new ActivityObjects(this.studio)
      this.root.add(this.objects.group)
    }
    if(this.objects){
      const shown=!!act&&act.prop>.002
      if(shown&&act)this.objects.update(act,this.root,b,this.activityCan)
      this.objects.group.userData.shown=shown
      this.objects.group.visible=this.mesh.visible&&shown
    }
    b[9].getWorldQuaternion(quat)
    this.uniforms.gaze.value.set(0,0,1).applyQuaternion(quat)
    this.uniforms.rightDir.value.set(1,0,0).applyQuaternion(quat)
  }
}
