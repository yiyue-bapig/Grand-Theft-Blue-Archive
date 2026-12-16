import * as T from 'three'
import type {Person,DriverView} from './contracts'
import type {Input} from './inputs'
import {PI,sin,cos,hypot,abs,clamp,min,max,smooth,mix,damp,turn,angle,vec} from './math'
import {WATER} from './render'
import {ViewFeedback} from './lens-feedback'
import {cameraStep} from './avatar-stride'
import {WaterCamera} from './water-camera'
import type {City} from './city'
import type {Kisaki} from './kisaki'
import {carForBody} from './motors-chassis'
import {through,turnDoor,type DoorEnd} from './venue-door'
import {towerCab} from './tower-lift'

export interface DoorCamera{
  distance(at:T.Vector3,dir:T.Vector3,range:number):number
  lateral(p:T.Vector3):number
  length(p:T.Vector3,requested:number):number
  pitch(at:T.Vector3,yaw:number,angle:number,length:number):number
}
const upDoor=vec(0,1,0),turnLens=new T.Quaternion()

const magnify=(fov:number,factor:number)=>360/PI*Math.atan(Math.tan(fov*PI/360)/factor)
// Composition allowance for each animated silhouette, from small to full
// forearm length. It is shared by the whole camera, never by one mesh.
const foregroundSpace=[0,0,.75,.21,.87,1]
type ViewChange={from:T.Vector3;yaw:number;field:number;age:number;duration:number}
export class Lens {
  door?:DoorCamera
  private lastView:DriverView|null=null
  private focus=vec()
  private from=vec()
  private pos=vec()
  private ray=vec()
  private radius=3.72
  private targetRadius=3.72
  outcome=0
  private boomLength=3.72
  private readonly waterCamera=new WaterCamera()
  private autoUntil=0
  private focusHeight=1.226
  private cockpit=false
  firstPerson=false
  private eyeHeight=1.341
  private eyeY=0
  private headBob=0
  private magnification=1
  private zoom=1
  private closeUp=0
  private side=0
  private carrySide=1
  private carryAxis=1
  private shoulderLimit=1
  private foreground=0
  private viewChange?:ViewChange
  private restoreEye=false
  private sceneNear?:number
  private viewOrigin=vec()
  private viewRay=vec()
  private leisure?:{yaw:number;pitch:number;radius:number;eye:boolean;side:number;carrySide:number}
  private freeYaw=0;private freePitch=0
  private freeAt=vec()
  private snap=true
  private wasTransfer=false
  private transferAge=Infinity
  private lastHeading=PI
  private entrySide=1
  private returnToWheel=0
  reverseCourse=false
  private rearChase=false
  private carChase=0
  private trafficLift=0
  private chaseIncline=0
  private corner=0
  private slipYaw=0
  private roadFrame=new T.Quaternion()
  private roadAngles=new T.Euler()
  private roadUp=vec(0,1,0)
  private rollCentre=vec()
  private duelAngle=0
  private duelSide=0
  private duelCentre=vec()
  private manualOrbit=0
  opponent:T.Vector3|null=null
  playingLocal=false
  transferring=false
  boost=0
  pursuit=0
  strike=0
  hurt=0
  private freeFov=48
  private freeBank=0
  private feedback=new ViewFeedback()
  private lookYaw=PI
  private lookPitch=.114
  get yaw(){return this.lookYaw+this.feedback.yaw}
  set yaw(value:number){this.lookYaw=value-this.feedback.yaw}
  get pitch(){return this.lookPitch+this.feedback.pitch}
  set pitch(value:number){this.lookPitch=value-this.feedback.pitch}
  photo=false
  auto=true
  shake=.28
  dynamic=true
  constructor(public city:City,public actor:Kisaki,public input:Input){}
  get cam(){return this.city.studio.camera}
  crossDoor(from:DoorEnd,to:DoorEnd,turn:number){
    const cam=this.cam
    this.lookYaw+=turn
    this.eyeY+=to.floor[1]-from.floor[1]
    through(this.focus,from,to);through(this.pos,from,to)
    turnDoor(this.duelCentre,from,to)
    if(this.viewChange){
      this.viewChange.yaw+=turn
      turnDoor(this.viewChange.from,from,to)
    }
    if(this.photo){
      through(this.freeAt,from,to)
      this.freeYaw+=turn
    }
    if(this.leisure)this.leisure.yaw+=turn
    through(cam.position,from,to)
    cam.quaternion.premultiply(turnLens.setFromAxisAngle(upDoor,turn))
    cam.updateMatrixWorld(true)
  }
  get shoulderSide(){return this.carryAxis}
  // Optical magnification in play mode. Free photography owns a separate
  // focal length and neither mode changes the saved third-person distance.
  get zoomFactor(){return this.magnification}
  set zoomFactor(v:number){this.magnification=Number.isFinite(v)?clamp(v,1,8):1}
  kick(style:number):void{
    if(this.photo||this.playingLocal||this.leisure||this.transferring||this.lastView||
      this.input.wheeling||this.input.panel==='map'||this.input.panel==='menu'||
      this.actor.gearPose.weight<=.02)return
    this.feedback.add(style)
  }
  clearKick():void{
    const active=this.feedback.active
    this.feedback.clear()
    if(active&&!this.photo&&!this.lastView)this.alignView()
  }
  private alignView(){
    const a=this.yaw,b=this.pitch,cam=this.cam
    cam.lookAt(this.from.copy(cam.position).add(this.ray.set(sin(a)*cos(b),-sin(b),cos(a)*cos(b))))
  }
  private takeHeading(){
    // Inherit the displayed angle when leaving an automatic close-up.
    // The outgoing orbit must not continue to rotate the player's view.
    this.lookYaw+=this.duelAngle
    this.duelAngle=this.duelSide=0
  }
  reset(yaw=PI,pitch=.114){
    this.waterCamera.reset()
    this.feedback.clear()
    this.reverseCourse=this.rearChase=false
    this.frameHands(false)
    this.yaw=yaw;this.pitch=pitch;this.snap=true;this.lastView=null
    this.lastHeading=yaw;this.wasTransfer=false;this.returnToWheel=this.carChase=this.trafficLift=this.chaseIncline=0
    this.corner=this.slipYaw=0
    this.transferAge=Infinity
    this.duelAngle=this.duelSide=this.manualOrbit=0;this.duelCentre.set(0,0,0)
    this.side=0;this.carrySide=this.carryAxis=1;this.targetRadius=3.72;this.cockpit=false;this.autoUntil=0
    this.shoulderLimit=1
    this.viewChange=undefined
    this.headBob=this.closeUp=this.foreground=0;this.zoom=this.magnification=1
  }
  setLeisure(yaw:number,pitch:number,radius:number){
    // A round can change composition more than once. Restore the view the
    // player brought to the first shot, even after a first-person activity.
    this.leisure??={yaw:this.lookYaw,pitch:this.lookPitch,radius:this.targetRadius,
      eye:this.firstPerson,side:this.side,carrySide:this.carrySide}
    this.firstPerson=false
    this.reset(yaw,pitch)
    this.targetRadius=radius
  }
  endLeisure(){
    const before=this.leisure
    if(!before)return
    this.leisure=undefined
    this.reset(before.yaw,before.pitch)
    this.firstPerson=before.eye
    this.targetRadius=before.radius
    this.side=before.side;this.carrySide=this.carryAxis=before.carrySide
  }
  frameStation(zone:number,heading:number){
    if(this.firstPerson){this.reset(heading,.083);return}
    // The interaction panel sits to the right. Frame a three-quarter view
    // so the shopkeeper or the machine stays visible beside the avatar.
    const [offset,pitch,radius]=[
      [PI,.136,5.3],[-.52,.165,3.86],[-.34,.148,3.64],[-.41,.165,3.9],
      [-.54,.196,3.52],[-.42,.256,3.6],[-.36,.097,3.8],[0,.065,3.62],[-.42,.285,3.75]
    ][zone-1]
    this.reset(heading+offset,pitch)
    this.targetRadius=radius;this.side=1
  }
  changeView(driver:DriverView|null){
    if(this.firstPerson){this.toggleEye();return}
    if(driver&&driver.kind!=='cycle'&&driver.kind!=='boat')this.cockpit=!this.cockpit
    else if(!driver&&this.actor.gearPose.weight>.02)this.carrySide*=-1
    else this.side=this.side===0?1:this.side===1?-1:0
  }
  toggleEye(){
    const held=this.actor.gearPose.weight>.02&&!this.lastView&&!this.leisure&&
      !this.playingLocal&&!this.transferring&&!this.photo
    if(!held)this.clearKick()
    if(held&&this.magnification<1.9){
      // Snapshot the displayed offset, not a preset. A second tap can
      // reverse the movement partway through, even near a wall.
      const from=this.cam.position.clone().sub(this.actor.root.position)
      const previous=this.viewChange
      const duration=previous?clamp(previous.age+.05,.123,.237):.237
      this.viewChange={from,yaw:this.yaw+this.duelAngle,field:this.cam.fov,age:0,duration}
    }else this.viewChange=undefined
    this.duelAngle=this.duelSide=0;this.duelCentre.set(0,0,0)
    this.firstPerson=!this.firstPerson
    this.cockpit=false;this.side=0;this.snap=true
    if(!held)this.pitch=this.firstPerson?(this.lastView?.177:.036):.114
    if(this.firstPerson&&this.lastView&&!this.transferring)this.yaw=this.lastView.yaw
    return this.firstPerson
  }
  photoStart(){
    this.clearKick()
    this.viewChange=undefined
    this.frameHands(false)
    this.photo=true
    this.freeAt.copy(this.cam.position)
    const ray=this.cam.getWorldDirection(this.ray)
    this.freePitch=-Math.asin(clamp(ray.y,-1,1));this.freeYaw=Math.atan2(ray.x,ray.z)
    this.fov=this.cam.fov;this.freeBank=0
    this.actor.fade(1)
  }
  photoStop(){
    this.photo=false;this.snap=true
    this.cam.up.set(0,1,0)
  }
  get fov(){return this.freeFov}
  set fov(f:number){this.freeFov=clamp(f,17,84)}
  get bank(){return this.freeBank}
  set bank(f:number){this.freeBank=clamp(f,-.7,.7)}
  private fovTo(v:number){
    if(abs(v-this.cam.fov)>.0001){this.cam.fov=v;this.cam.updateProjectionMatrix()}
  }
  private frameHands(active:boolean){
    // Preserve the scene's usual depth precision outside a close-up of
    // the hands, including in the photo camera and inside a vehicle.
    if(!active&&this.sceneNear===undefined)return
    const cam=this.cam,previous=this.sceneNear??cam.near
    this.sceneNear=active?previous:undefined
    const near=active?min(previous,.055):previous
    if(cam.near!==near){cam.near=near;cam.updateProjectionMatrix()}
  }
  private shoulderRoom(p:T.Vector3,velocity:T.Vector3,lift:number,yaw:number,pitch:number,side:number,dt:number){
    // A shoulder can pass completely through a thin wall while the central
    // corridor remains clear. Measure lateral room along the arm before
    // shortening its length, and start tucking in just ahead of a corner.
    const space=this.city.space,s=sin(yaw),c=cos(yaw),sign=Math.sign(side)
    const width=abs(side),limit=width+.112
    const tangent=this.ray.set(-c*sign,0,s*sign)
    const clearance=(x:number,y:number,z:number)=>{
      if(!space.obstacle(x,y-.095,z,limit+.105,.19,undefined,true))return 1
      const free=space.cameraDistance(this.pos.set(x,y,z),tangent,limit)
      return free<limit?max(.074,free-.042):1
    }
    const length=max(this.boomLength,this.radius)
    const dx=-s*cos(pitch),dz=-c*cos(pitch),dy=sin(pitch)
    let room=1
    for(let d=0;d<=length+.35;d+=.35){
      const x=p.x+dx*d,y=p.y+max(.51,lift+dy*d),z=p.z+dz*d
      if(d>0&&space.obstacle(x,y-.095,z,.105,.19,undefined,true))break
      room=min(room,clearance(x,y,z))
      if(room<.085)break
    }
    const lead=velocity.lengthSq()>.12?clearance(p.x+velocity.x*.207,p.y+lift,p.z+velocity.z*.207):1
    const target=min(room,lead)
    this.shoulderLimit=this.snap?room:min(room,damp(this.shoulderLimit,target,target<this.shoulderLimit?15:8.6,dt))
    return room
  }
  private blendView(dt:number,player:T.Vector3,yaw:number,pitch:number,eye:number){
    const change=this.viewChange
    if(!change)return
    change.age+=dt
    if(change.age>=change.duration){this.viewChange=undefined;return}
    const w=smooth(0,change.duration,change.age),delta=yaw-change.yaw
    const {x,y,z}=change.from,cam=this.cam
    // Orbit both endpoints with current input. The camera follows the
    // interpolated avatar during the cut and never lags the mouse.
    this.viewOrigin.set(x*cos(delta)+z*sin(delta),y,z*cos(delta)-x*sin(delta)).add(player)
    cam.position.lerp(this.viewOrigin,1-w)
    this.viewOrigin.set(player.x,player.y+eye,player.z)
    const d=this.viewRay.subVectors(cam.position,this.viewOrigin).length()
    let safe=d
    if(d>.16){
      this.viewRay.multiplyScalar(1/d)
      safe=min(d,this.door?this.door.distance(this.viewOrigin,this.viewRay,d):
        this.city.space.cameraDistance(this.viewOrigin,this.viewRay,d))
      cam.position.copy(this.viewOrigin).addScaledVector(this.viewRay,safe)
    }
    this.viewRay.set(sin(yaw)*cos(pitch),-sin(pitch),cos(yaw)*cos(pitch))
    cam.lookAt(this.viewOrigin.copy(cam.position).add(this.viewRay))
    // Only switch to the first-person cut when actually crossing the head.
    // Never dither the silhouette as the camera approaches a wall.
    this.actor.fade(1,safe<.32?1:0)
  }
  aim(dt:number,t:number,driver:DriverView|null,piloting=false){
    const h=this.input
    if(this.feedback.active&&(driver||this.playingLocal||this.leisure||this.transferring||
      this.actor.gearPose.weight<=.02))this.clearKick()
    if(h.wheeling&&!this.photo){
      h.mouseX=h.mouseY=h.scroll=0
      return
    }
    const turn=(piloting||this.playingLocal)&&!this.photo?0:dt*1.88
    const scoped=!this.photo&&!driver&&!this.playingLocal&&this.magnification>1.001
    const gain=scoped?1/this.magnification:1
    const dx=(h.mouseX*.00298*h.sensitivity+turn*(Number(h.down('ArrowRight'))-Number(h.down('ArrowLeft'))))*gain
    const dy=(h.mouseY*.00254*h.sensitivity+turn*(Number(h.down('ArrowDown'))-Number(h.down('ArrowUp'))))*gain
    if(this.photo){
      this.freeYaw-=dx;this.freePitch=clamp(this.freePitch+dy,-1.48,1.55)
      this.fov+=h.scroll*2.8
    }else {
      const held=!driver&&!this.playingLocal&&!this.leisure&&!this.transferring&&this.actor.gearPose.weight>.02
      if(abs(dx)+abs(dy)>.000001){
        this.autoUntil=t+(driver?1.74:2.63);this.returnToWheel=0
        this.takeHeading()
        this.manualOrbit=t+.92
      }else if(held&&this.duelAngle)this.takeHeading()
      this.lookYaw-=dx
      const eye=this.firstPerson||scoped
      const lo=eye?-1.194:driver?-.31:-.324,hi=eye?1.293:1.158
      this.lookPitch=clamp(this.lookPitch+dy,min(lo,this.lookPitch),max(hi,this.lookPitch))
      if(!eye)this.lookPitch=damp(this.lookPitch,clamp(this.lookPitch,lo,hi),13,dt)
      if(!scoped&&h.scroll)this.targetRadius=clamp(this.targetRadius+h.scroll*(driver?.64:.35),driver?3.5:1.52,driver?13:7.3)
      // The fixed simulation samples the camera between aim and update.
      // Include current input and the last displayed gesture in that ray.
      if(held)this.alignView()
    }
    h.mouseX=h.mouseY=h.scroll=0
  }
  private follow(dt:number,t:number,p:Person,d:DriverView|null){
    const changing=!!d&&this.transferring
    const finish=this.wasTransfer&&!changing
    // Two driving tests mark their backing legs. Keep the existing manual
    // orbit timeout, cockpit and first-person controls authoritative.
    const rear=!!d&&this.reverseCourse&&this.auto&&!this.firstPerson&&!this.cockpit&&!changing
    if(rear!==this.rearChase){
      this.rearChase=rear
      if(d&&d===this.lastView&&!changing&&!finish)
        this.returnToWheel=this.auto&&!this.firstPerson&&!this.cockpit&&t>this.autoUntil?2.3:0
    }
    if(changing!==this.wasTransfer||changing&&this.lastView!==d)this.transferAge=0
    this.transferAge+=dt
    const ease=smooth(0,.272,this.transferAge)
    const arcRate=min(4.18,15.2/max(1,this.radius))*(.14+.86*ease)
    if(changing){
      if(!this.wasTransfer||this.lastView!==d){
        this.cockpit=false
        const v=this.actor.root.position
        const side=(v.x-d.pos.x)*cos(d.yaw)-(v.z-d.pos.z)*sin(d.yaw)
        this.entrySide=p.motion.transfer?.side??(abs(side)>.11?Math.sign(side):1)
        this.targetRadius=d.kind==='cycle'?3.34:d.kind==='boat'?4.97:4.5
        this.carChase=0
      }
      this.entrySide=p.motion.transfer?.side??this.entrySide
      if(t>this.autoUntil){
        const heading=this.firstPerson?p.yaw:d.yaw-this.entrySide*(d.kind==='cycle'?1.24:1.03)
        const pitch=this.firstPerson?.084+.144*(p.motion.transfer?.step??0):.21
        const yaw=turn(this.yaw,heading,this.firstPerson?10.5:6.55,dt)
        const limit=dt*(this.firstPerson?7.4:arcRate)
        this.yaw=this.snap?heading:this.yaw+clamp(yaw-this.yaw,-limit,limit)
        this.pitch=this.snap?pitch:damp(this.pitch,pitch,6.6,dt)
      }
    }else if(this.lastView!==d||finish){
      this.cockpit=false
      this.snap=this.snap||!finish
      this.targetRadius=d?d.kind==='cycle'?4.52:d.kind==='boat'?6.72:7.415:3.72
      this.returnToWheel=finish&&d?.86:0
      if(this.firstPerson){
        if(!finish){
          this.pitch=d?.177:.023
          this.yaw=d?.yaw??p.yaw
        }
      }else if(!finish){
        this.pitch=d?.kind==='cycle'?.15:d?.245:.088
        if(d)this.yaw=rear?d.yaw+PI:d.yaw
      }
    }else if(d){
      // Integrate heading from the *displayed* car. A relative free-look
      // offset in the cabin survives both bends and the -PI / PI seam.
      if(this.firstPerson||this.cockpit)this.yaw+=angle(d.yaw-this.lastHeading)
      if((this.returnToWheel>0||this.auto&&abs(d.speed)>.4)&&t>this.autoUntil){
        const heading=turn(this.yaw,rear?d.yaw+PI:d.yaw,this.returnToWheel>0?5.76:5.38,dt)
        this.yaw=this.returnToWheel>0&&!this.firstPerson?
          this.yaw+clamp(heading-this.yaw,-arcRate*dt,arcRate*dt):heading
        this.pitch=damp(this.pitch,this.firstPerson?.177:d.kind==='cycle'?.157:.234,2.45,dt)
      }
      if(this.cockpit)this.yaw=turn(this.yaw,d.yaw,22,dt)
      this.returnToWheel=max(0,this.returnToWheel-dt)
    }
    this.lastView=d;this.wasTransfer=changing
    if(d)this.lastHeading=d.yaw
  }
  private photoStep(dt:number,dive=0){
    const i=this.input,a=this.freeYaw,b=this.freePitch
    const speed=(i.run?17:i.slow?1.25:5.61)*dt
    const dx=sin(a)*cos(b)*i.y-cos(a)*i.x,dz=cos(a)*cos(b)*i.y+sin(a)*i.x
    const dy=Number(i.down('KeyE'))-Number(i.down('KeyQ'))-sin(b)*i.y
    this.freeAt.addScaledVector(this.ray.set(dx,dy,dz).clampLength(0,1),speed)
    this.freeAt.y=clamp(this.freeAt.y,dive>.1?WATER-7.3:WATER+.2,185)
    this.freeAt.x=clamp(this.freeAt.x,-263,271);this.freeAt.z=clamp(this.freeAt.z,-231,227)
    // The separately loaded shop floors have no exterior behind their walls.
    // Keep the photo camera within their shell. All outdoor views, including
    // the upper pavilion and free flight over it, retain the original range.
    const floor=this.actor.root.position.y>86&&this.city.interiors.find(r=>r.g.y>=88)
    if(floor){
      const {g,w,d,h}=floor
      this.freeAt.x=clamp(this.freeAt.x,g.x-w/2+.34,g.x+w/2-.34)
      this.freeAt.y=clamp(this.freeAt.y,g.y+.18,g.y+h-.34)
      this.freeAt.z=clamp(this.freeAt.z,g.z-d/2+.34,g.z+d/2-.34)
    }
    this.cam.position.copy(this.freeAt)
    this.cam.lookAt(this.pos.copy(this.freeAt).add(this.ray.set(sin(a)*cos(b),-sin(b),cos(a)*cos(b))))
    this.cam.rotateZ(this.freeBank)
    this.fovTo(this.freeFov)
    this.actor.fade(1)
  }
  update(dt:number,t:number,p:Person,driver:DriverView|null){
    if(this.photo){this.photoStep(dt,p.motion.diveDepth);return}
    const ragdoll=!driver&&p.motion.ragdoll
    if(ragdoll&&this.firstPerson){
      this.restoreEye=true
      this.toggleEye()
    }else if(!ragdoll&&this.restoreEye){
      this.restoreEye=false
      if(!this.firstPerson)this.toggleEye()
    }
    if(this.feedback.active&&(driver||this.playingLocal||this.leisure||this.transferring||
      this.actor.gearPose.weight<=.02||p.motion.state==='swim'||p.motion.fight))this.clearKick()
    this.follow(dt,t,p,driver)
    const cam=this.cam
    const m=p.motion,ride=driver!==null,changing=this.transferring&&ride
    const door=ride||this.leisure?undefined:this.door
    const player=this.actor.root.position
    const sitting=m.state==='sit'||m.state==='swing'||m.state==='slide'
    const swimming=m.state==='swim'&&!changing
    const dive=swimming?m.diveDepth??0:0,waterline=WATER-dive
    const seat=m.seatWeight??(sitting?1:0)
    const footView=!ride&&!sitting&&!swimming&&!this.leisure&&!this.playingLocal&&!m.transfer&&!m.fight
    const cab=towerCab(this.city)
    const lifting=!!cab&&m.state==='lift'&&footView
    if(cab&&(lifting||cab.camera>0))cab.sample(player,lifting)
    const cabMix=cab&&footView&&abs(cab.position.y-player.y)<.43&&
      abs(cab.depth(player))<2.47&&abs(cab.across(player))<2.36?cab.camera:0
    const stature=footView?this.actor.root.scale.y:1
    // Track the shift in weight without rolling the camera with the spine.
    const floor=footView?m.floor:undefined
    const tuck=floor?floor.spill?floor.down:
      .52*smooth(0,.17,floor.time)*smooth(0,.23,floor.duration-floor.time):0
    const zoom=ride||this.playingLocal?1:this.magnification
    const gear=this.actor.gearPose
    const carry=ride||this.playingLocal||this.leisure||swimming?0:smooth(.025,.93,gear.weight)
    const framing=foregroundSpace[gear.style]??0
    this.foreground=this.snap?framing:damp(this.foreground,framing,16,dt)
    const concealed=carry>0&&gear.style===4&&gear.aim>.8
    if(ride||this.playingLocal||swimming||sitting||this.leisure||zoom>=1.9)this.viewChange=undefined
    this.frameHands(!concealed&&carry>0&&(this.firstPerson||!!this.viewChange))
    const close=zoom>=1.9?1:0
    this.closeUp=this.snap?close:damp(this.closeUp,close,16,dt)
    this.zoom=this.snap?zoom:Math.exp(damp(Math.log(this.zoom),Math.log(zoom),16,dt))
    const scope=smooth(0,.983,this.closeUp)
    const shoulder=smooth(1,1.22,this.zoom)*(1-scope)
    if(swimming&&!this.firstPerson&&dive<.36)this.pitch=Math.max(this.pitch,-.037)
    // Resolve the actual field for this frame first. A change in optical
    // magnification or a handoff can otherwise magnify the previous
    // frame's angular offset for one frame.
    const speed=abs(driver?.speed??m.speed)
    const impulse=ride?0:this.shake*(this.hurt*2.35-this.strike*1.38)
    const belted=changing?m.transfer?.seat??0:ride?1:0
    const car=driver&&driver.kind!=='cycle'&&driver.kind!=='boat'?driver:null
    const body=car?.body,chassis=body&&carForBody(body)
    const rolling=chassis?.tumbling?chassis:undefined
    // Filter actual load and slip independently. Offset only the rendered
    // trailing view, never the input yaw or the driver's steering frame.
    if(!this.dynamic||!this.auto||!car||!chassis||this.firstPerson||this.cockpit||
      this.snap||this.rearChase||this.playingLocal||this.leisure){
      this.corner=this.slipYaw=0
    }else{
      const follow=chassis.grounded&&!rolling&&!changing&&t>this.autoUntil&&this.returnToWheel<=0
      const blend=follow?smooth(6,19,car.speed)*(.57+.43*this.pursuit):0
      const load=clamp(chassis.wear.load.y*17,-1,1)
      this.corner=damp(this.corner,load*blend,follow?6.3:10,dt)
      this.slipYaw=damp(this.slipYaw,clamp(chassis.driftAngle,-.52,.52)*blend*.39,follow?6.9:11,dt)
    }
    const bend=min(1,abs(this.corner)+abs(this.slipYaw)*2.4)
    let field:number
    if(this.firstPerson){
      const wide=this.dynamic?(smooth(4,18,speed)*3.5+this.boost*8)*(1-scope):0
      field=magnify(65+4*belted+impulse+wide,this.zoom)
    }else{
      const base=changing?52:ride?58:51.5
      const wide=this.dynamic?(ride?smooth(6,22,speed)*6+this.boost*12+this.pursuit*2.4*smooth(6,18,speed)+1.54*bend:smooth(3.3,5.8,speed)*3.2):0
      const goal=magnify(mix(base+impulse+wide,51.5,scope),this.zoom)
      field=this.snap||this.viewChange?goal:damp(cam.fov,goal,scope>.001?24:this.boost>.01?9.2:5.5,dt)
    }
    const change=this.viewChange
    if(change){
      const w=smooth(0,change.duration,change.age+dt)
      field=360/PI*Math.atan(mix(Math.tan(change.field*PI/360),Math.tan(field*PI/360),w))
    }
    this.fovTo(field)
    if(this.feedback.active&&this.input.panel!=='menu'&&this.input.panel!=='map')
      this.feedback.step(dt,cam.fov,this.shake)
    // At arm's length a directly rear view hides the other participant.
    // Ease to a clear three-quarter view and centre the pair, preserving
    // the player's original travel axis and any manual camera choice.
    if(carry>.01&&this.duelAngle)this.takeHeading()
    const other=!ride&&carry<=.01&&!this.firstPerson&&zoom<=1.001&&m.fight&&t>=this.manualOrbit?this.opponent:null
    const dx=other?other.x-player.x:0,dz=other?other.z-player.z:0
    const strength=other?(1-smooth(1.42,2.92,hypot(dx,dz)))*(1-smooth(2.39,4.1,m.speed)):0
    const off=angle(Math.atan2(dx,dz)-this.yaw)
    if(strength>.025&&!this.duelSide)this.duelSide=off>.055?-1:1
    if(!strength&&abs(this.duelAngle)<.021)this.duelSide=0
    const offset=this.duelSide*strength*clamp(.917-abs(off),0,.917)
    this.duelAngle=ride||this.firstPerson?0:damp(this.duelAngle,offset,strength?8.3:6.48,dt)
    this.duelCentre.x=ride?0:damp(this.duelCentre.x,dx*strength*.46,9,dt)
    this.duelCentre.z=ride?0:damp(this.duelCentre.z,dz*strength*.46,9,dt)
    const a=this.yaw+this.duelAngle+this.slipYaw
    // Use the interpolated chassis basis for the seat and bonnet. Project
    // the slope along the view direction, so looking sideways or backwards
    // does not inherit the forward tilt. Keep the horizon free of body roll.
    const tall=body?max(0,(rolling?.rig.height??(body.top-body.bottom))-1.65):0
    let incline=0
    if(car){
      this.roadFrame.setFromEuler(this.roadAngles.set((car.pitch??0)*belted,car.yaw,(car.roll??0)*belted,'YXZ'))
      const n=this.roadUp.set(0,1,0).applyQuaternion(this.roadFrame)
      // During a roll the car's local up vector crosses the horizon. The
      // eye stays fixed to the seat, the camera horizon stays with the road.
      incline=rolling?(car.pitch??0)*cos(a-car.yaw):Math.atan2(n.x*sin(a)+n.z*cos(a),n.y)
    }
    const chase=incline*(incline<0?.64:.96)*smooth(.018,.135,abs(incline))
    this.chaseIncline=!car||this.snap?chase:damp(this.chaseIncline,chase,10.7,dt)
    const b=clamp(this.pitch+(this.firstPerson?incline:this.chaseIncline),-1.48,1.48)
    if(rolling){
      const h=rolling.rig.height*.5
      this.rollCentre.copy(rolling.rig.root.position).addScaledVector(this.roadUp,h)
      this.rollCentre.y-=h
    }
    const raw=rolling?this.rollCentre:driver?.pos??player
    const duck=clamp(m.crouch??0,0,1)
    let focusHeight=swimming?1.31-.32*smooth(0,.76,dive):ride?driver.kind==='boat'?1.25:driver.kind==='cycle'?1.46:1.22:mix(1.225-.235*duck,.92,seat)
    if(footView)focusHeight=focusHeight*stature-.67*tuck
    if(ragdoll)focusHeight=clamp(ragdoll.focus,.54,1.27)
    const low=m.fight?.move==='down'?smooth(0,.19,m.fight.phase):m.fight?.move==='rise'?1-smooth(.04,.94,m.fight.phase):0
    if(changing)focusHeight=mix(swimming?1.31:1.181,driver.kind==='boat'?.89:.98,m.transfer?.seat??0)
    else if(low)focusHeight-=.39*low
    else if(car&&!this.firstPerson)focusHeight+=tall
    // Derive shake from actual stance and compression, so feet stopped on
    // a wall or a moving platform never create a phantom walking rhythm.
    const gait=m.grounding
    const step=gait?cameraStep(gait):0
    const force=ride?0:this.shake*(step-.105*(m.landing??0)+.023*(m.takeoff??0))
    this.headBob=this.snap?force:damp(this.headBob,force,23,dt)
    const bump=this.headBob*(1-scope)
    if(this.firstPerson){
      // Use seat space to retain suspension and steering, but keep head
      // motion independent of the eye bones and the hand animation.
      const radius=mix(.035,driver?.kind==='boat'?.079:.022,belted)
      const walking=m.state==='swim'?1.34:mix(1.348-.362*duck-low*.46,.868,seat)*stature-.87*tuck
      const level=mix(walking,driver?.kind==='cycle'?.909:driver?.kind==='boat'?.938:.885,belted)
      this.eyeHeight=this.snap?level:damp(this.eyeHeight,level,16,dt)
      const ground=player
      // The station support at the top of the open shaft is reserved for
      // a parked car. It is not a descending ceiling over a moving rider.
      const top=lifting?Infinity:this.city.space.ceiling(ground.x,ground.z,ground.y+.54,.106,driver?.body)
      const wanted=ground.y+this.eyeHeight
      // A small step can be absorbed by the knees. In a vehicle retain
      // the exact rendered seat transform, including its suspension.
      this.eyeY=this.snap||lifting||ride&&!changing||abs(this.eyeY-wanted)>.62?wanted:
        clamp(damp(this.eyeY,wanted,29,dt),wanted-.116,wanted+.097)
      const eyeY=clamp(this.eyeY+bump,waterline+.206,max(waterline+.26,top-.152))
      this.ray.set(sin(a)*cos(b),-sin(b),cos(a)*cos(b))
      cam.position.set(ground.x+sin(a)*radius,eyeY,ground.z+cos(a)*radius)
      if(car){
        cam.position.addScaledVector(this.roadUp,this.eyeHeight)
        cam.position.y-=this.eyeHeight
      }
      // Leave space for the full forearm and keep its silhouette below the
      // horizon. Translate the whole eye in its own frame, so the wrist,
      // fingers and held object stay together during turns and gestures.
      const framed=carry*(1-scope)
      const narrow=1-smooth(.82,1.54,cam.aspect)
      const space=framed*this.foreground
      // Looking up foreshortens the arm. Give larger silhouettes a
      // little extra room without changing the direction of the view.
      const high=smooth(.18,.71,-b)
      const retreat=.075+.031*high+.008*shoulder+.031*narrow
      const up=space*(.054+.034*high*this.foreground)
      // In a tall window follow the hands sideways instead of widening
      // the vertical field or moving the principal point off centre.
      const portrait=framed*(1-smooth(.565,1.11,cam.aspect))
      const left=.042*space-portrait*(.078+.026*this.foreground**4+.024*smooth(.26,1,b))
      cam.position.addScaledVector(this.ray,-min(.218+.022*high,retreat*framed+(.115+.017*high)*space))
      cam.position.x+=cos(a)*left+sin(a)*sin(b)*up
      cam.position.y+=cos(b)*up-.007*framed
      cam.position.z+=cos(a)*sin(b)*up-sin(a)*left
      cam.position.y=clamp(cam.position.y,waterline+.206,max(waterline+.26,top-.088))
      cam.lookAt(this.from.copy(cam.position).add(this.ray))
      const hands=ride||m.state!=='idle'||!!m.fight||!!this.actor.activity||!!m.grips||
        this.actor.idleGesture||this.actor.gearPose.weight>.02||(m.wave??0)>.2||b>.58
      if(concealed)this.actor.fade(1,2)
      else this.actor.fade(1-scope,hands?1:2)
      this.blendView(dt,player,a,b,walking)
      this.snap=false
      return
    }
    // Light magnification retains a three-quarter shoulder view. Only the
    // long lens moves to eye level. Reduce the offset beside a wall before
    // testing the boom, or its starting point could end up inside a room.
    this.carryAxis=this.snap?this.carrySide:damp(this.carryAxis,this.carrySide,11.6,dt)
    const right=carry>.01?this.carryAxis:this.side<0?-1:1
    const normalSide=car?-this.corner*min(.43,this.radius*.06):this.side*.49
    const carried=mix(normalSide,.913*this.carryAxis,carry)
    let side=mix(mix(carried,right*.497,shoulder),.078,scope)
    if(cabMix){side*=1-cabMix;focusHeight-=.162*cabMix}
    if(door)side*=door.lateral(player)
    const lift=focusHeight+bump+.119*scope+.071*shoulder+.019*carry*(1-scope)*(1-shoulder)
    if(!ride){
      // Leave room for the whole shoulder on narrow windows and at the
      // closest wheel distance. The camera axis remains at image centre.
      const room=.55*cam.aspect*Math.tan(cam.fov*PI/360)*min(this.targetRadius,this.radius)
      side=clamp(side,-max(.078,room),max(.078,room))
    }
    let room=1
    if(carry>.01&&abs(side)>.137){
      room=this.shoulderRoom(player,p.vel,lift,a,b,side,dt)
      side=clamp(side,-this.shoulderLimit,this.shoulderLimit)
    }else if(!ride&&abs(side)>.137){
      const sign=Math.sign(side)
      const eye=this.pos.set(player.x,player.y+lift,player.z)
      const tangent=this.ray.set(-cos(a)*sign,0,sin(a)*sign)
      side=sign*min(abs(side),this.city.space.cameraDistance(eye,tangent,abs(side)))
    }
    const share=changing?mix(.79,.071,m.transfer?.seat??0):0
    const x=mix(raw.x,player.x,share)-side*cos(a)+this.duelCentre.x,z=mix(raw.z,player.z,share)+side*sin(a)+this.duelCentre.z
    this.focusHeight=this.snap?lift:damp(this.focusHeight,lift,14,dt)
    const target=this.from.set(x,mix(raw.y,player.y,share)+this.focusHeight,z)
    if(this.snap||this.focus.distanceToSquared(target)>25)this.focus.copy(target)
    const preY=this.focus.y
    // A velocity-dependent horizontal offset avoids a chase spring
    // drifting away from a car between fixed steps or on irregular frames.
    if(driver&&!changing&&this.returnToWheel<.61){
      this.carChase=damp(this.carChase,clamp(driver.speed*.022,-.13,.54)+(this.dynamic?this.boost*.48:0),9.3,dt)
      this.focus.x=x-sin(driver.yaw)*this.carChase
      this.focus.z=z-cos(driver.yaw)*this.carChase
    }else this.focus.lerp(target,1-Math.exp(-dt*(changing?16:24+scope*42)))
    if(room<1){
      const across=-(this.focus.x-player.x)*cos(a)+(this.focus.z-player.z)*sin(a)
      const excess=across-clamp(across,-room,room)
      this.focus.x+=cos(a)*excess
      this.focus.z-=sin(a)*excess
    }
    this.focus.y=mix(damp(preY,target.y,swimming?7.4:m.state==='jump'||m.state==='fall'?9.2:15.3,dt),target.y,cabMix)
    if(driver&&this.cockpit&&!rolling){
      this.pos.set(0,1.24+tall,body?body.hd-.45:driver.kind==='mini'?1.28:1.72).applyQuaternion(this.roadFrame).add(driver.pos)
      cam.position.copy(this.pos)
      const pitch=incline+.072
      cam.lookAt(this.pos.add(this.ray.set(sin(a)*cos(pitch),-sin(pitch),cos(a)*cos(pitch))))
      this.actor.fade(0)
      this.snap=false
      return
    }
    // Solve for the elevation above trailing roofs, using the projected
    // half extents of each passing body. The arm length remains independent
    // of moving traffic. Buildings and walls retain the solid sweep below.
    let liftOver=0
    if(driver&&driver.kind!=='boat'){
      const dx=-sin(a),dz=-cos(a)
      for(const box of this.city.space.dynamic){
        if(!box.active||!box.camera||box.feature!=='vehicle'||box===driver.body||abs(box.bottom-driver.pos.y)>1.82)continue
        const wx=box.x-this.focus.x,wz=box.z-this.focus.z
        const along=dx*wx+dz*wz
        if(along<.05||along>this.targetRadius+4.2)continue
        const dot=abs(dx*box.s+dz*box.c),perp=abs(dx*box.c-dz*box.s)
        const margin=abs(dx*wz-dz*wx)-box.hw*dot-box.hd*perp
        if(margin>1.23)continue
        const near=along-box.hd*dot-box.hw*perp
        const k=(1-smooth(.05,1.22,margin))*(1-smooth(this.targetRadius-.3,this.targetRadius+.77,near))*smooth(.05,1.21,along)
        const pitch=Math.atan2(box.top+.31-this.focus.y,max(1.42,near))
        liftOver=max(liftOver,k*clamp(pitch-b,0,.48))
      }
    }
    this.trafficLift=driver&&!this.snap?damp(this.trafficLift,liftOver,this.trafficLift<liftOver?8.4:4.1,dt):liftOver
    const boom=b+this.trafficLift
    const dir=this.ray.set(-sin(a)*cos(boom),sin(boom),-cos(a)*cos(boom))
    // Ease changes in the requested framing independently of the hard
    // collision limit. Switching from chase to the door no longer shortens
    // the arm by several metres during one frame.
    const normalLength=max(body?body.hd+2:0,mix(this.targetRadius*(1+.52*(stature-1)),max(1.52,this.targetRadius-.535),carry))
    let length=mix(mix(normalLength,min(2.46,normalLength),shoulder),.162,scope)+this.outcome*1.7+.34*bend
    // An indoor framing preference must enter the spring before collision
    // clipping. A doorway has no wall across its open centre.
    if(!door&&!ride&&!this.leisure&&this.city.inside(p.pos))length=min(length,3.32)
    const response=mix(1.58,changing?8.5:12,smooth(0,.272,this.transferAge))
    this.boomLength=this.snap?length:damp(this.boomLength,length,scope>.001?31:response,dt)
    let desired=this.boomLength
    // Do not feed bridge clearance back into the normal vertical spring.
    const freeHeight=this.focus.y
    if(swimming||driver?.kind==='boat'){
      desired=this.waterCamera.fit(this.city.space,this.focus,dir,desired,a,boom,dt,this.snap,driver?.yaw)
    }else this.waterCamera.reset()
    if(door){
      desired=door.length(player,desired)
      if(carry<.01&&!scope&&!swimming){
        const pitch=door.pitch(this.focus,a,boom,desired)
        if(pitch!==boom)dir.set(-sin(a)*cos(pitch),sin(pitch),-cos(a)*cos(pitch))
      }
    }
    if(cabMix)desired=mix(desired,min(desired,1.694),cabMix)
    if(!ride&&swimming)desired=Math.min(desired,4.28)
    // Keep the boom below the opaque surface when snorkelling. Flattening
    // the boom near the surface leaves enough room to see the swimmer.
    if(dive>.37&&dir.y>0){
      const slope=max(0,(WATER-.13-this.focus.y)/max(.01,desired))
      if(dir.y>slope){
        const flat=Math.sqrt(1-slope*slope)
        dir.set(-sin(a)*flat,slope,-cos(a)*flat)
      }
    }
    if(dir.y<-.003){
      // An uphill boom can lie below the car but still well above the
      // road. The swept camera probe below guards the actual ground.
      const floor=dive>.37?WATER-7.28:max(waterline+.173,ride?raw.y+.35+min(0,this.chaseIncline)*desired:player.y+.47)
      desired=min(desired,max(.62,(this.focus.y-floor)/-dir.y))
    }
    const safe=door?door.distance(this.focus,dir,desired):
      this.city.space.cameraDistance(this.focus,dir,desired,driver?.body)
    const radius=min(desired,safe)
    if(this.snap)this.radius=radius
    else {
      const limit=swimming||driver?.kind==='boat'?this.radius+5.5*dt:Infinity
      this.radius=min(limit,radius+.036,damp(this.radius,radius,radius<this.radius?36:6.79,dt))
    }
    this.pos.copy(this.focus).addScaledVector(dir,this.radius)
    this.pos.y=Math.max(dive>.37?WATER-7.28:waterline+.15,this.pos.y)
    if(!ride&&dive<=.37)this.pos.y=Math.max(this.pos.y,player.y+.51)
    cam.position.copy(this.pos)
    if(carry>.01&&this.duelAngle===0)this.alignView()
    else if(this.radius>.245)cam.lookAt(this.focus)
    else cam.lookAt(this.from.copy(this.pos).addScaledVector(dir,-1))
    if(this.corner&&this.shake)cam.rotateZ(.034*this.shake*this.corner)
    if(concealed)this.actor.fade(1,2)
    else this.actor.fade(1-smooth(.22,.694,scope))
    this.focus.y=freeHeight
    this.blendView(dt,player,a,b,1.348-.362*duck)
    this.snap=false
  }
}
