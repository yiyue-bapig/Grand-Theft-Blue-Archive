import * as T from 'three'
import type {Campus} from './campus-api'
import type {Member,Outing} from './people-travel'
import {fitSeat} from './streetlife-size'
import {PI,abs,angle,clamp,cos,damp,max,min,mix,sat,sin,smooth,vec} from './math'
import {WATER} from './render'
import type {Flight} from './flight-motion'
import {pilot,riders,shuttle} from './flight-model'

type Craft=ReturnType<typeof shuttle>

export class FlightView {
  private heli?:Craft
  private craft?:Craft
  private readonly focus=vec()
  private readonly dir=vec()
  private readonly temp=vec()
  private readonly pilotOffset=vec(...pilot)
  private readonly quat=new T.Quaternion()
  private readonly rot=new T.Euler(0,0,0,'YXZ')
  private readonly aboard:Member[]=[]
  private party?:Outing
  private radius=0
  private airClock=0
  private testAt=0
  canLand=false
  private eyeWas=false
  private lensDistance=0
  private bank=0
  private elevation=0
  private lookLag=0
  private free=false
  constructor(private h:Campus){}
  get passengers(){return this.aboard.length}
  // Dismissing a friend from the phone while airborne must not leave the
  // pedestrian at the last animated seat position. A new route (e.g. a
  // race) owns its rider as soon as it has replaced this cabin.
  release(){
    const root=this.craft?.root
    if(!root)return
    for(let i=this.aboard.length-1;i>=0;i--){
      const m=this.aboard[i],p=m.p
      if(this.party?.friends.includes(m)&&!p.racing&&m.route.root===root)continue
      this.aboard.splice(i,1)
      if(p.figure.mesh.parent===root){
        this.h.g.city.dynamic.add(p.figure.mesh)
        p.figure.mesh.position.copy(p.pos)
      }
      if(m.route.root!==root)continue
      m.walk(m.origin)
      if(!p.racing&&(!p.company||p.company===m.route)){
        p.relocate(m.origin)
        p.figure.mesh.position.copy(p.pos)
      }
    }
  }
  enter(f:Flight,at:T.Vector3){
    const {g}=this.h
    this.craft=this.heli??=shuttle(g.city)
    this.broken(false)
    this.beginDoor(at)
    this.craft.root.visible=true
    g.studio.scene.add(this.craft.root)
    this.radius=0;this.testAt=0
    this.lensDistance=this.bank=this.elevation=this.lookLag=0;this.free=false
    this.party=this.h.call<Outing|undefined>('flight:party')
    this.aboard.length=0
    if(this.party){
      for(const m of this.party.friends){
        if(m.p.racing||m.lift||m.crossing||this.aboard.length>=riders.length)continue
        m.walk()
        const idx=this.aboard.length,c=m.route,scale=m.p.figure.mesh.scale.y
        c.local.fromArray(riders[idx])
        c.local.y+=.224-fitSeat*scale
        c.footY=(.513-c.local.y)/scale
        c.footZ=.347
        c.fixed=c.seated=true;c.blend=1;c.yaw=0
        c.root=this.craft.root
        m.p.vel.set(0,0,0);m.p.gesture=undefined
        this.aboard.push(m)
      }
    }
    this.place(f)
    g.actor.reset?.(f.yaw)
    g.actor.root.scale.setScalar(1)
    g.actor.root.position.copy(g.walker.pos)
    g.actor.root.rotation.set(f.pitch,f.yaw,f.roll,'YXZ')
    g.studio.resetMotion?.()
  }
  private readonly arrival=vec()
  private readonly hand=vec()
  private startYaw=0
  phase=1
  move:0|1|-1=0
  private door=0
  private boardTime=1.62
  private sidePoint=vec()
  beginDoor(at:T.Vector3,exit=false){
    const w=this.h.g.walker
    this.move=exit?-1:1
    this.phase=exit?1:0
    this.arrival.copy(exit?at:w.pos)
    this.sidePoint.copy(at)
    this.startYaw=exit?w.yaw+1.23:w.yaw
    this.boardTime=1.56+min(.55,this.arrival.distanceTo(at)*.32)
  }
  advanceDoor(dt:number){
    if(!this.move)return false
    this.phase=clamp(this.phase+this.move*dt/this.boardTime,0,1)
    this.door=smooth(.142,.392,this.phase)*(1-smooth(.766,.98,this.phase))
    if(this.phase===1&&this.move===1)this.move=0
    return this.phase===0&&this.move===-1
  }
  private crossing(f:Flight,dt:number,time:number){
    const {walker:w}=this.h.g,a=this.phase
    const step=smooth(.32,.574,a),inward=smooth(.49,.78,a),seat=smooth(.52,.788,a)
    const reach=smooth(.015,.175,a)*(1-smooth(.4,.612,a))+.68*smooth(.69,.83,a)*(1-smooth(.91,1,a))
    const s=sin(f.yaw),c=cos(f.yaw)
    const x=mix(-1.43,-1.015,step)+(pilot[0]+1.015)*inward
    const z=mix(.27,pilot[2],step)
    const y=mix(-.017,.245,step)+(pilot[1]-.245)*inward+.052*sin(PI*step)+.047*sin(PI*inward)
    const target=this.temp.set(c*x+s*z,y,c*z-s*x).add(f.position)
    const walk=smooth(0,.23,a)
    w.pos.copy(this.arrival).lerp(this.sidePoint,walk).lerp(target,smooth(.22,.4,a))
    const face=f.yaw+1.23*(1-smooth(.422,.756,a))
    w.yaw=face+angle(this.startYaw-face)*(1-walk)
    const hinge=f.yaw+1.26*this.door
    this.hand.set(-c*.805+s*.964-.661*sin(hinge),.777,s*.805+c*.964-.661*cos(hinge)).add(f.position)
    const m=w.motion
    m.state=seat>.01?'drive':a<.23&&this.move>0?'move':'idle'
    m.speed=a<.22?min(2.65,this.arrival.distanceTo(this.sidePoint)*2.5):0
    m.yaw=w.yaw;m.time=time;m.dt=dt;m.vy=0;m.stride=m.speed
    m.slope=.173*sin(PI*inward);m.tilt=-.078*sin(PI*step)
    m.seatWeight=seat;m.steering=0;m.firstPerson=false
    m.transfer={kind:'sedan',mode:this.move>0?'enter':'exit',side:-1,seat,step:sin(PI*step),reach,
      phase:this.move>0?a:1-a,pull:sin(PI*this.door)*.55,hand:this.hand}
  }
  // The simulation and rendered rig use exactly the same seat offsets.
  place(f:Flight){
    const craft=this.craft
    if(!craft)return
    const {walker:w}=this.h.g
    const q=this.quat.setFromEuler(this.rot.set(f.pitch,f.yaw,f.roll,'YXZ'))
    craft.root.position.copy(f.position)
    craft.root.quaternion.copy(q)
    if(!this.move)w.pos.copy(this.pilotOffset).applyQuaternion(q).add(f.position)
    w.vel.copy(f.velocity)
    w.yaw=f.yaw;w.grounded=w.swimming=false
    w.prompt=w.promptKey=''
    if(this.aboard.length)this.release()
    for(const m of this.aboard){
      m.p.pos.copy(m.route.local).applyQuaternion(q).add(f.position)
      m.p.yaw=f.yaw
      m.route.focus.copy(w.pos)
    }
    if(!f.grounded&&f.height<17&&f.speed<9&&f.age>=this.testAt){
      this.testAt=f.age+.109
      this.canLand=f.canTouchdown()
    }
  }
  motion(f:Flight,dt:number,t:number){
    const {walker:w,lens}=this.h.g
    const m=w.motion
    if(this.move){this.crossing(f,dt,t);return}
    m.transfer=undefined
    m.state='drive'
    m.speed=f.speed;m.vy=f.velocity.y;m.stride=0;m.time=t;m.dt=dt
    m.yaw=f.yaw;m.slope=f.pitch;m.tilt=f.roll
    m.seatWeight=1;m.steering=f.roll
    m.look=clamp(angle(lens.yaw-f.yaw),-.9,.9)
    m.lookPitch=clamp(lens.pitch,-.4,.56)
    m.firstPerson=lens.firstPerson
  }
  pose(f:Flight,t:number){
    const {actor}=this.h.g,b=actor.bones
    actor.root.scale.setScalar(1)
    if(!b?.[105])return
    if(this.move){
      const lift=sin(PI*smooth(.29,.575,this.phase))
      const follow=sin(PI*smooth(.485,.75,this.phase))
      b[103].rotation.x-=.75*lift;b[104].rotation.x+=.93*lift
      b[99].rotation.x-=.46*follow;b[100].rotation.x+=.61*follow
      b[7].rotation.x+=.26*max(follow,lift)
      b[9].rotation.x-=.11*follow
      return
    }
    b[7].rotation.z-=f.roll*.32
    b[9].rotation.x-=f.pitch*.29
    b[8].rotation.z-=f.roll*.36
  }
  follow(f:Flight,dt:number,lastYaw:number,free:boolean){
    const {lens}=this.h.g
    this.free=free
    const before=lens.yaw
    if(lens.firstPerson)lens.yaw+=f.yaw-lastYaw
    if(!free){
      // Track part of the course rather than swinging in lockstep with
      // the nose. Fade the course term away when backing up or hovering.
      const s=sin(f.yaw),c=cos(f.yaw),v=f.velocity
      const along=v.x*s+v.z*c,cross=v.x*c-v.z*s
      const course=clamp(Math.atan2(cross,max(1,along)),-.91,.91)*smooth(1.8,16,along)
      const aim=f.yaw+(lens.firstPerson?0:.46*course)
      const rate=lens.firstPerson?6.4:mix(4.65,3.6,smooth(8,32,f.speed))
      const delta=angle(aim-lens.yaw)*(1-Math.exp(-rate*dt))
      lens.yaw+=clamp(delta,-3.58*dt,3.58*dt)
      lens.pitch=damp(lens.pitch,lens.firstPerson?0:.119,2.87,dt)
    }
    this.lookLag=angle(lens.yaw-before)
  }
  private camera(f:Flight,dt:number){
    const {g}=this.h,{lens,actor,studio}=g
    if(lens.photo||g.input.panel==='photo')return
    const cam=studio.camera,root=this.craft!.root
    const first=lens.firstPerson&&!this.move
    const k=smooth(3,32,f.speed),flying=smooth(.12,5,f.height)
    const frac=g.presentation?.alpha??1
    const orientation=this.rot.setFromQuaternion(root.quaternion,'YXZ')
    const a=lens.yaw-this.lookLag*(1-frac)
    const tracking=this.free||this.move?0:1
    const rise=clamp(f.velocity.y/9,-1,1)
    const pitch=(.057+.134*(1-flying)+.274*f.pitch-.107*rise)*tracking
    this.elevation=damp(this.elevation,clamp(pitch,-.166,.363),3.96,dt)
    this.bank=damp(this.bank,f.roll*tracking*(.31+.165*k),5.34,dt)
    const b=clamp(lens.pitch+(first?orientation.x:this.elevation),-.95,1.38)
    const forward=this.dir.set(sin(a)*cos(b),-sin(b),cos(a)*cos(b))
    const focus=this.focus.copy(root.position)
    focus.y+=1.29
    if(this.move)focus.lerp(this.temp.copy(actor.root.position).setY(actor.root.position.y+.88),1-smooth(.23,.92,this.phase))
    const desired=mix(4.12,11.19+1.64*k,smooth(0,1,this.phase))
    const limit=first?0:g.city.space.cameraDistance(focus,this.temp.copy(forward).negate(),desired)
    this.radius=this.radius?min(limit,damp(this.radius,limit,5.24,dt)):limit
    const eye=first||this.radius<(this.move?.52:3.18)
    if(eye!==this.eyeWas){
      this.eyeWas=eye
      this.lensDistance=0
      studio.resetMotion?.()
    }
    if(eye){
      cam.position.set(0,this.move?1.29:.898,.146).applyQuaternion(actor.root.quaternion).add(actor.root.position)
      cam.lookAt(this.temp.copy(cam.position).add(forward))
      cam.rotateZ(-orientation.z*.81)
      actor.fade(1,1)
    }else{
      cam.position.copy(focus).addScaledVector(forward,-this.radius)
      cam.position.y=max(WATER+.32,cam.position.y)
      // Keep the aircraft below centre in the chase view. The skids and
      // pad stay in frame when the pilot pulls back for the final flare.
      focus.y+=min(this.radius*.083,1.04)*smooth(.18,1,this.phase)
      cam.lookAt(focus)
      cam.rotateZ(-this.bank)
      actor.fade(1)
    }
    const target=(eye?69:55)+k*(eye?2.31:5.38)
    this.lensDistance=this.lensDistance?damp(this.lensDistance,target,8,dt):target
    if(abs(cam.fov-this.lensDistance)>.001){cam.fov=this.lensDistance;cam.updateProjectionMatrix()}
    cam.updateMatrixWorld()
  }
  frame(f:Flight,dt:number){
    const craft=this.craft
    if(!craft)return
    const {g}=this.h,{root}=craft
    root.visible=true
    if(!this.move){
      root.quaternion.copy(g.actor.root.quaternion)
      root.position.copy(g.actor.root.position).sub(this.temp.copy(this.pilotOffset).applyQuaternion(root.quaternion))
    }
    craft.door(this.door)
    this.airClock+=dt*f.rpm*(1+.093*f.thrust)
    craft.spin(this.airClock,f.thrust,f.rpm)
    this.camera(f,dt)
  }
  broken(value:boolean){this.heli?.broken(value)}
  get root(){return this.heli?.root}
  staticPose(f:Flight,dt:number){
    const heli=this.heli
    if(!heli)return
    heli.root.position.copy(f.position)
    heli.root.rotation.set(f.pitch,f.yaw,f.roll,'YXZ')
    this.airClock+=f.rpm*dt
    heli.door(0);heli.spin(this.airClock,0,f.rpm)
  }
  remove(){this.heli?.root.removeFromParent()}
  leave(regroup:boolean,keep=false){
    const {g}=this.h,root=this.craft?.root,party=this.party
    if(!root)return
    this.release()
    for(const m of this.aboard){
      if(m.route.root!==root)continue
      const person=m.p
      m.walk()
      if(person.figure.mesh.parent===root)g.city.dynamic.add(person.figure.mesh)
      if(!party?.friends.includes(m))continue
      if(!regroup||!party.regroup(m))person.relocate(m.origin)
      person.figure.mesh.position.copy(person.pos)
    }
    this.aboard.length=0
    this.party=undefined
    if(!keep)root.removeFromParent()
    this.move=0;this.door=0;this.phase=1
    this.craft?.door(0)
    g.walker.motion.transfer=undefined
    this.craft=undefined
    g.actor.fade(1)
    g.studio.resetMotion?.()
  }
}
