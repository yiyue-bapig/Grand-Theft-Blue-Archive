import type {City} from './city'
import type {Vector3} from 'three'
import type {DriverView, FrameInput, GameCue, Person, TransferPose} from './contracts'
import {abs, angle, atan2, clamp, cos, damp, half, hypot, max, min, mix, PI, sat, sin, smooth, TAU, vec, type XZ} from './math'
import {WATER} from './render'
import {Body} from './space'
import {bicycle, launch, type RideRig} from './rides-models'
import {Footwork,type Grips} from './locomotion'
import {CycleImpact} from './rides-impact'
import {extraRide,RideAction,tunes,type ExtraRide} from './rides-motion'
import {vehicle} from './rides-vehicles'
import {rideDecks} from './motors-ground'
import {recoveryFor} from './world-recovery'

type Kind='cycle'|'boat'
export type Ride=DriverView & {
  kind:Kind
  model:Kind|ExtraRide
  action?:RideAction
  rig:RideRig
  body:Body
  home:{x:number,z:number,yaw:number,dock:string}
  wheel:number
  freewheel?:number
  phase:number
  cadence:number
  effort:number
  balance:number
  steer:number
  angular:number
  pitch:number
  roll:number
  surface:number
  side:number
  visualY:number
  visualPitch:number
  impact?:CycleImpact
  deck:boolean
  lift:number
  vertical:number
  pushX:number
  pushZ:number
}
type Mount={
  ride:Ride;person:Person;enter:boolean;side:number
  outside:Vector3;outsideYaw:number;water:boolean
  approach:Vector3[];length:number;walkTime:number;crossTime:number
  elapsed:number;stand:number;balance:number;feet:Footwork;parkedRoll:number
}

// Longitudinal station and radius of the collision discs. The narrower ends
// allow the bow to nose up to a stair and the bike to clear a tight corner.
const hull:XZ[]=[[-1.27,.583],[-.80,.722],[-.28,.791],[.27,.797],[.84,.691],[1.344,.46]]
const frame:XZ[]=[[-.588,.235],[0,.307],[.56,.292]]
const dockAngles=[0,.29,-.29,.68,-.68,1.08,-1.08,half,-half]
const trim=(x:number,amount:number)=>Math.sign(x)*max(abs(x)-amount,0)
// Reserve room for both the hull and a dismount inside the playable bounds.
const limitX=259.5,limitZ=230.5,limitR=281.5
const parkLean=(r:Ride)=>r.action?.idleRoll??(r.kind==='cycle'?.096:0)
const axle=(r:Ride)=>r.model==='skate'?.277:r.model==='cart'?.369:r.model==='dirtbike'?.706:r.action?.bike?.631:.478

export class SideRides {
  active:Ride|null=null
  all:Ride[]=[]
  prompt=''
  spawnNotice=''
  private clock=0
  private cooldown=0
  private impact=0
  private blocked=0
  private braking=false
  private rails:Body[]=[]
  private person?:Person
  private hit?:Body
  private normal:XZ=[0,0]
  private support=0
  private slope=0
  private onDeck=false
  private extras=new Map<ExtraRide,Ride>()
  private readonly rack=vec()
  readonly shock={ride:null as Ride|null,speed:0,x:0,z:0}
  private get space(){return this.city.space}
  private mount:Mount|null=null
  private readonly railGrip:Grips={kind:'touch',left:vec(),right:vec(),weight:0}
  get transferring(){return this.mount!==null}
  get stopping(){return this.braking||this.transferring}
  get transferRide(){return this.mount?.ride??null}

  constructor(private city:City,private cue:GameCue){
    // The last metre of each landing is submerged but its two handrails
    // rise above water. They matter for the wide hull, not for swimmers.
    for(const b of this.space.all)if(b.feature==='stairs'&&b.surface==='stone'&&
      b.bottom<WATER&&b.top>WATER&&b.cap&&!b.poly){
      for(const side of [-1,1]){
        const x=b.x+b.c*side*b.hw+b.s*.04,z=b.z-b.s*side*b.hw+b.c*.04
        this.rails.push(new Body(x,z,.098,b.hd+.09,WATER-.24,WATER+1,b.yaw,'stone','rail'))
      }
    }
    this.add('cycle',-4.76,5.10,PI,0x29aca5)
    this.add('cycle',5.91,-45.7,0,0xe55449)
    this.add('cycle',-122,93,PI,0x4e9dbf)
    this.add('boat',0,88.26,-half,0x1c8785,'望竹台码头')
    this.add('boat',-126,138.02,half,0x237391,'炼丹术研究所码头')
    this.add('boat',-48.54,102.42,2.53,0xad3832,'竹林西滩')
  }

  private add(kind:Kind,x:number,z:number,yaw:number,color:number,dock='',action?:RideAction){
    const boat=kind==='boat', y=boat?WATER:this.space.ground(x,z,.55,undefined,false).height
    const body=new Body(x,z,action?.spec.hw??(boat?.75:.22),action?.spec.hd??(boat?1.70:.783),
      y,y+1,yaw,boat?'wood':'metal','vehicle')
    body.camera=false
    body.noClimb=true
    const rig=action?vehicle(this.city,action):boat?launch(this.city,color):bicycle(this.city,color)
    body.name=rig.root.name
    const r:Ride={kind,model:action?.id??kind,action,rig,body,home:{x,z,yaw,dock},pos:vec(x,y,z),yaw,speed:0,phase:action?half:.79,wheel:0,
      deck:false,lift:0,vertical:0,pushX:0,pushZ:0,
      cadence:0,effort:0,balance:0,
      roll:boat?0:.096,pitch:0,steer:0,angular:0,surface:0,side:1,visualY:y,visualPitch:0}
    this.all.push(r)
    this.space.dynamic.push(body)
    if(!boat){
      const motion=r.impact=new CycleImpact()
      body.pushCycle=(source,nx,nz,depth,vx,vz,mass)=>{
        if(this.transferRide===r)return -1
        const ridden=this.active===r
        const loss=motion.contact(body,ridden?r.speed:0,ridden,source,nx,nz,depth,vx,vz,mass)
        const strength=loss*mass/(ridden?73:17)
        if(ridden)this.recordShock(r,strength,vx-r.speed*body.s,vz-r.speed*body.c)
        if(action&&!action.bike)motion.fall=motion.bankSpeed=0
        if(strength>.5&&motion.cooldown<=0){
          this.cue('propMetal',r.pos,clamp(strength/11,.16,.94))
          motion.cooldown=.42
        }
        return loss
      }
    }
    const ready=this.reset(r)
    if(!ready&&action)rig.root.visible=body.active=false
    if(ready&&!action){
      // Resolve the authored rack once. The northern lotus path, for
      // example, has a fixed prop on its first candidate. Subsequent
      // returns must target the real, clear position the player saw.
      r.home.x=r.pos.x
      r.home.z=r.pos.z
    }
    return r
  }

  private recordShock(r:Ride,speed:number,x:number,z:number){
    if(speed>2.5)r.action?.crash()
    if(!Number.isFinite(speed+x+z)||speed<this.shock.speed||speed<6.6)return
    const hit=this.shock
    hit.ride=r;hit.speed=speed;hit.x=x;hit.z=z
  }

  recall(r:Ride){
    const index=this.all.indexOf(r)
    if(index<0||this.active===r||this.transferRide===r)return false
    if(!r.action)return this.reset(r)
    r.rig.root.visible=r.body.active=false
    r.impact?.reset()
    r.action.reset()
    this.all.splice(index,1)
    const at=this.space.dynamic.indexOf(r.body)
    if(at>=0)this.space.dynamic.splice(at,1)
    return true
  }

  kick(speed:number){
    const r=this.active
    if(!r||r.kind==='boat'||this.transferring||r.action?.airborne||r.lift>0||!Number.isFinite(speed)||speed<=0)return false
    const room=this.space.ceiling(r.pos.x,r.pos.z,r.pos.y+.31,.41,r.body)-r.pos.y-1.87
    r.vertical=min(7,speed,Math.sqrt(max(0,19.62*room)))
    if(r.vertical<1){r.vertical=0;return false}
    r.lift=.001
    return true
  }

  // Test the complete footprint before committing any part of a step. Deck
  // undersides are evaluated at the rider's height, not their top surface.
  private clear(r:Ride,x:number,y:number,z:number,yaw:number,source?:Body,sliding=false){
    this.hit=undefined
    if(!Number.isFinite(x+y+z+yaw)||abs(x)>limitX||abs(z)>limitZ||x*x+z*z>limitR**2)return false
    const s=sin(yaw),c=cos(yaw),boat=r.kind==='boat',d0=axle(r)
    this.onDeck=false
    let front=0,back=0
    if(!boat){
      const a=this.space.ground(x+s*d0,z+c*d0,y+.47,r.body,false)
      const b=this.space.ground(x-s*d0,z-c*d0,y+.47,r.body,false)
      front=a.height
      back=b.height
      const decks=rideDecks(this.space)
      let lip:Body|undefined
      if(decks?.size)for(const d of decks){
        if(!d.active||!d.solid||d.top<min(front,back))continue
        for(let sign=-1;sign<=1;sign+=2){
          const u=x+s*d0*sign,v=z+c*d0*sign
          if(!d.contains(u,v))continue
          const h=d.height(u,v)
          if(h>y+.47||h<(sign>0?front:back))continue
          this.onDeck=true
          lip=d
          if(sign>0)front=h
          else back=h
        }
      }
      // While the last wheel is on a ramp, continue the clamped deck
      // profile to the leading wheel. The low road under the overhang
      // becomes relevant only after both wheels have cleared the lip.
      if(lip&&abs(front-back)>.61&&r.deck){
        if(front<back)front=min(lip.top,max(back,lip.height(x+s*d0,z+c*d0)))
        else back=min(lip.top,max(front,lip.height(x-s*d0,z-c*d0)))
      }
      const delta=.5*(front+back)-y
      const trail=r.model==='dirtbike',step=trail?.353:.245
      if(min(front,back)<WATER-.12||abs(front-back)>(trail?.767:.61)||
        delta>step||delta< -step&&!(this.active===r&&(r.deck||r.lift>0)&&delta>-8))return false
    }
    this.support=boat?WATER:.5*(front+back)
    this.slope=boat?0:atan2(back-front,2*d0)
    const fly=!boat&&r===this.active&&(r.lift>0||r.deck&&y-this.support>.245)?max(0,y+r.lift-this.support):0
    for(const [d,radius]of r.action?.spec.discs??(boat?hull:frame)){
      const u=x+s*d,v=z+c*d
      // On a break in slope the higher wheel still supports the middle of
      // the frame. Testing straight down from the crank would snag the lip.
      const bottom=boat?WATER-.19:(d===0?max(front,back):this.support+(front-back)*d/(2*d0)+abs(front-back)*.095)+.178+fly
      if(boat)for(const rail of this.rails)if(rail.separate(u,v,radius,this.normal)){
        this.hit=rail
        return false
      }
      const rad=sliding?max(radius,r.body.hw):radius
      const headroom=boat?1.765:sliding&&r!==this.active?r.body.top-r.body.bottom:
        r.action?max(r.action.spec.height,abs(d)<.33||r.model==='cart'?1.61:1.09):d===0?1.61:1.09
      const trail=r.model==='dirtbike',arc=trail?r.action!.lift:0
      const height=headroom+(trail?0:r.action?.lift??0)
      const b=this.space.obstacle(u,bottom+arc+(trail?.073:0),v,rad,height,r.body,false,source)
      if(b){
        this.hit=b
        b.separate(u,v,rad,this.normal)
        return false
      }
    }
    return true
  }

  private reset(r:Ride,boarding=false){
    recoveryFor(this.city).forget(r)
    r.action?.reset()
    r.lift=r.vertical=r.pushX=r.pushZ=0
    r.deck=false
    const {x,z,yaw}=r.home
    const y=r.kind==='boat'?WATER:this.space.ground(x,z,.55,r.body,false).height
    // A moved vehicle may now occupy a former parking spot.
    let placed=false
    for(const offset of [0,2.27,-2.27,4.39,-4.39,6.42,-6.42]){
      const u=x+sin(yaw)*offset,v=z+cos(yaw)*offset
      if(!this.clear(r,u,y,v,yaw))continue
      r.pos.set(u,this.support,v)
      r.yaw=yaw
      r.pitch=this.slope
      r.deck=this.onDeck
      if(boarding){
        this.sync(r,0)
        if(!this.exitPoint(r))continue
      }
      placed=true
      break
    }
    r.speed=r.steer=r.angular=0
    r.impact?.reset()
    r.cadence=r.effort=r.balance=0
    r.roll=r!==this.active?parkLean(r):0
    r.surface=this.paving(r)
    this.sync(r,0)
    return placed
  }

  restorePublic(eye:Vector3){
    for(const r of this.all)if(r!==this.active&&r!==this.transferRide&&r.body.active)
      this.returnPublic(r,eye,0,true)
  }
  private returnPublic(r:Ride,eye:Vector3,dt:number,immediate=false){
    if(r.action)return // A summoned special vehicle belongs to the player.
    const {home,pos,impact}=r
    const moved=(pos.x-home.x)**2+(pos.z-home.z)**2>.16**2||abs(angle(r.yaw-home.yaw))>.13
    const policy=recoveryFor(this.city)
    const moving=impact?.moving||r.pushX||r.pushZ
    if(moving?!immediate:!moved&&!impact?.fall){
      policy.forget(r)
      return
    }
    if(!immediate&&!policy.ready(r,pos,dt,'cycle',eye))return
    const {x,z,yaw}=home
    const y=r.kind==='boat'?WATER:this.space.ground(x,z,.55,r.body,false).height
    // Never choose a fallback pavement for automatic returns: keep the
    // existing pose until both the rack and the current spot are unseen.
    this.rack.set(x,y,z)
    if((immediate?this.rack.distanceToSquared(eye)<9:!policy.canPlace(this.rack,eye,2.5))||
      policy.occupied(x,y,z,r.kind==='boat'?.83:.31,1.16,r.body,r.body.hd,yaw)||!this.clear(r,x,y,z,yaw))return
    this.reset(r)
  }

  // The roads and lotus inlay have matching colliders. Only the thin strips
  // over the bridge and the tops of individual stair treads need an offset.
  private paving(r:Ride){
    if(r.kind==='boat')return 0
    const {x,y,z}=r.pos
    if(abs(x)<9.51&&abs(z)<9.51)return 0
    if(abs(y)<.055&&(abs(x)<7.7&&abs(z)<54||abs(z)<7.7&&abs(x)<55))return .019
    const b=this.space.ground(x,z,y+.175,r.body,false).body
    if(b?.feature==='stairs'&&b.surface!=='sand')return .072
    if(b?.surface==='road')return 0
    return .011
  }

  private sync(r:Ride,dt:number){
    const {pos:p,body:b,rig,kind,yaw,action}=r,boat=kind==='boat',active=this.active===r
    const t=this.clock+r.home.x*.357
    // Smooth the visual frame while keeping both wheel probes authoritative
    // for collision. A teleport resets the filter. Wave crests remain slow
    // with the motor running, including when driving against the waves.
    const lift=r.lift+(action?.lift??0)
    const y=p.y+lift+r.surface+(boat?.013*sin(t*1.76)+.005*sin(2.42*t+p.z*.26):0)
    const tilt=boat?.006*sin(t*1.36)-.0055*max(0,r.speed):r.pitch+(r.model==='moto'||r.model==='dirtbike'?action!.deckPitch:0)
    const reset=dt===0||abs(y-r.visualY)>.32
    r.visualY=reset?y:clamp(damp(r.visualY,y,boat?18:24,dt),y-.043,y+.043)
    const pitch=r.visualPitch=reset?tilt:damp(r.visualPitch,tilt,boat?12:21,dt)
    const roll=boat?r.roll+.008*sin(t*1.72):r.roll
    rig.root.position.set(p.x,r.visualY,p.z)
    rig.root.rotation.set(pitch,yaw,roll,'YXZ')
    const mount=this.mount?.ride===r?this.mount:null
    rig.root.userData.ridden=active||!!mount
    // A falling frame pivots on the tyres and rests on the pedal and bar.
    const tip=!boat&&!active?smooth(.19,1.41,abs(roll)):0
    if(tip){
      const shift=.5*sin(roll)*tip
      rig.root.position.x+=cos(yaw)*shift
      rig.root.position.z-=sin(yaw)*shift
      rig.root.position.y+=max(.026*(1-cos(roll)),.16*abs(sin(roll))-.146*cos(roll),.293*abs(sin(roll))-1.09*cos(roll))
    }
    rig.pose(r.steer,r.wheel,r.phase,active,t,r.speed,tip?max(tip,mount?.stand??0):mount?.stand)
    b.x=p.x
    b.z=p.z
    b.bottom=p.y+lift+(boat?-.22:0)
    if(!boat)b.hw=(action?.spec.hw??.22)+.32*tip
    b.top=p.y+lift+(action?.spec.height??(boat?.445:1.096))-.67*tip
    b.yaw=yaw
    b.c=cos(yaw)
    b.s=sin(yaw)
    b.ex=abs(b.c)*b.hw+abs(b.s)*b.hd
    b.ez=abs(b.s)*b.hw+abs(b.c)*b.hd
    this.space.relocated(b)
    if(mount||!active||!this.person)return
    const a=this.person
    a.pos.copy(rig.seat).applyQuaternion(rig.root.quaternion).add(rig.root.position)
    a.yaw=yaw
    a.vel.set(r.speed*b.s,-r.speed*sin(pitch)+r.vertical+(action?.rise??0),r.speed*b.c)
    a.motion={state:r.model==='jetski'?'cycle':kind,speed:abs(r.speed),vy:a.vel.y,yaw,time:this.clock,dt:dt||1/60,
      model:r.model,localZ:r.speed,steering:r.steer,progress:r.phase,tilt:roll,slope:pitch,
      look:clamp(r.angular*.237,-.49,.49),lookPitch:boat?.041:.106,
      cycleStand:r.balance,pedaling:r.effort}
    action?.pose(a,rig,r.speed,r.steer)
    a.prompt=a.promptKey=''
    this.prompt=this.braking?'取消停靠':this.blocked>0?(boat?'移到开阔水面后下船':'移到开阔处下车'):(boat?'下船':'下车')
  }

  // Prevent boarding through a railing, from the deck of a bridge above a
  // boat, or through the wall of a narrow alley.
  private passage(r:Ride,x:number,y:number,z:number){
    const p=r.pos,dx=x-p.x,dz=z-p.z
    const h=r.kind==='boat'?WATER+.48:p.y+.58
    const n=Math.ceil(hypot(dx,dz)/.17)
    for(let i=1;i<n;i++){
      const t=i/n
      if(this.space.obstacle(p.x+dx*t,h+(y-h)*t,p.z+dz*t,.105,.49,r.body))return false
      if(r.kind==='boat'&&this.rails.some(b=>b.contains(p.x+dx*t,p.z+dz*t,.12)))return false
    }
    return true
  }
  private distance(r:Ride,person:Person){
    if(!r.body.active||r.impact?.moving)return Infinity
    const {x,y,z}=person.pos,b=r.body,boat=r.kind==='boat'
    if(y<r.pos.y-(boat?1.55:.74)||y>r.pos.y+(boat?1.18:1.26))return Infinity
    const dx=x-b.x,dz=z-b.z
    if(dx*dx+dz*dz>15)return Infinity
    if(r.impact?.fall&&!this.clear(r,r.pos.x,r.pos.y,r.pos.z,r.yaw))return Infinity
    const u=dx*b.c-dz*b.s,v=dx*b.s+dz*b.c
    const d=hypot(max(0,abs(u)-b.hw),max(0,abs(v)-b.hd))
    if(d>(boat?1.94:1.34)||!this.passage(r,x,max(r.pos.y+.27,y+.47),z))return Infinity
    return d
  }
  canBoard(person:Person){
    if(this.active||this.transferring||this.cooldown>0)return Infinity
    let best=Infinity
    for(const r of this.all)best=min(best,this.distance(r,person))
    return best
  }

  private board(r:Ride,person:Person,side?:number){
    recoveryFor(this.city).forget(r)
    const {pos:p,body:b}=r
    r.side=side??((person.pos.x-p.x)*b.c-(person.pos.z-p.z)*b.s>=0?1:-1)
    this.active=r
    r.action?.reset()
    r.lift=r.vertical=r.pushX=r.pushZ=0
    r.impact?.reset()
    this.person=person
    this.braking=false
    this.blocked=0
    r.speed=r.steer=r.roll=r.angular=0
    r.cadence=r.effort=r.balance=0
    this.cue(r.kind+'In',p,1)
    if(r.kind==='boat')this.city.studio.splash(p.x,p.z,.58)
    this.sync(r,0)
  }

  // Prefer a walkable stair or beach to deep water. The whole candidate
  // capsule and the path to it must be free, including other parked rides.
  private exitPoint(r:Ride){
    const {pos:p,body:b}=r,boat=r.kind==='boat'
    let best=Infinity,chosen:ReturnType<typeof vec>|undefined
    for(const a of dockAngles)for(const sign of [r.side,-r.side]){
      const dx=cos(a)*sign,dz=sin(a)
      const start=min((b.hw+.39)/(abs(dx)||.001),(b.hd+.39)/(abs(dz)||.001))
      for(let d=start;d<=(boat?3.02:2.22);d+=.225){
        const x=p.x+d*(b.c*dx+b.s*dz),z=p.z+d*(b.c*dz-b.s*dx)
        const ground=this.space.ground(x,z,p.y+(boat?.85:.365),b,false)
        const swim=ground.height<WATER-.92
        if(!boat&&(swim||abs(ground.height-p.y)>.51))continue
        if(!swim&&(!ground.body||!['ground','platform','stairs'].includes(ground.body.feature)))continue
        const y=swim?WATER:ground.height
        const cost=d+.21*abs(a)+(sign!==r.side?.37:0)+(swim?10:boat?max(0,WATER+.12-y)*4:0)
        if(cost>=best)continue
        if(this.space.obstacle(x,swim?WATER-.89:y+.045,z,.284,swim?1.69:1.63))continue
        if(!this.passage(r,x,max(p.y+.29,y+.49),z))continue
        if(!swim&&[[.23,0],[-.23,0],[0,.23],[0,-.23]].some(([u,v])=>
          this.space.ground(x+u,z+v,y+.245,b,false).height<y-.38))continue
        best=cost
        chosen=vec(x,swim?WATER-1.02:y,z)
      }
    }
    return chosen
  }

  // Sample a path to the side of the saddle / gunwale. When starting at the
  // bow or behind a wheel, go around its outside corner before turning in.
  // A dock farther out can have a gap of water. Keep the launch step on
  // solid stone there and cross the gap as part of the boarding arc.
  private approach(r:Ride,start:Vector3,side:number,water:boolean){
    const boat=r.kind==='boat',b=r.body
    const width=boat?(water?b.hw+(r.model==='boat'?.337:r.model==='jetski'?.261:.284):1.055):
      max(b.hw+.284,r.impact?.fall?.82:.518)
    const point=(u:number,v:number)=>vec(b.x+b.c*u+b.s*v,start.y,b.z+b.c*v-b.s*u)
    const front=(start.x-b.x)*b.s+(start.z-b.z)*b.c
    const corner=point(side*width,front)
    const build=(stops:Vector3[])=>{
      const path=[start]
      for(const q of stops){
        const a=path[path.length-1]
        const n=Math.ceil(hypot(q.x-a.x,q.z-a.z)/.14)
        for(let j=1;j<=n;j++){
          const p=vec().lerpVectors(a,q,j/n)
          const prev=path[path.length-1]
          const floor=this.space.ground(p.x,p.z,water?WATER+.3:prev.y+.27,b,false)
          if(water){
            if(floor.height>=WATER-.92)return
            p.y=WATER-1.02
          }else{
            if(!floor.body||floor.height<prev.y-.32||floor.height<WATER-.92)return
            p.y=floor.height
          }
          if(b.separate(p.x,p.z,.204,this.normal))return
          if(this.space.obstacle(p.x,p.y+.17,p.z,.221,1.394,b))return
          if(boat&&this.rails.some(rail=>rail.contains(p.x,p.z,.19)))return
          path.push(p)
        }
      }
      const last=path[path.length-1]
      if(!this.passage(r,last.x,max(r.pos.y+.29,last.y+.49),last.z))return
      return path
    }
    for(const gap of boat?[0,.22,.45,.7,.93,1.16,1.4]:[0,.165]){
      const rail=water&&!r.action?.standing
      const handle=rail?(r.model==='jetski'?-.214:r.model==='row'?-.242:-.236):r.rig.seat.z
      const target=point(side*(width+gap),handle)
      const path=build([target])??build([corner,target])
      if(path)return path
    }
    // In a passage barely wider than the frame only a lengthwise step fits.
    return [start]
  }

  private startTransfer(r:Ride,person:Person,out?:Vector3){
    const enter=!out,boat=r.kind==='boat',b=r.body
    const outside=out??person.pos.clone()
    const water=boat&&outside.y<WATER-.93
    const lateral=(outside.x-b.x)*b.c-(outside.z-b.z)*b.s
    const side=abs(lateral)<.04?r.side:lateral>0?1:-1
    const approach=this.approach(r,outside,side,water)
    const length=approach.reduce((sum,p,i)=>i?sum+approach[i-1].distanceTo(p):0,0)
    const outsideYaw=enter?person.yaw:r.yaw+(boat?side*1.1:0)
    const turnTime=abs(angle(r.yaw-side*(boat?1.21:.269)-outsideYaw))/8.2
    const walkTime=length<.06?0:clamp(.105+length/(water?2.44:2.95),max(.225,turnTime),1.07)
    const crossTime=r.action?.standing&&!water?.641:boat?(water?(r.action?.standing?1.207:1.396):1.072):.931
    this.mount={ride:r,person,enter,side,outside,outsideYaw,water,approach,length,walkTime,crossTime,
      elapsed:0,stand:enter?0:1,balance:enter?0:r.balance,feet:new Footwork(),parkedRoll:enter?r.roll:parkLean(r)}
    this.braking=false
    this.blocked=0
    r.speed=r.angular=0
    r.cadence=r.effort=0
    this.progressTransfer(this.mount,0)
  }

  private progressTransfer(m:Mount,dt:number){
    const {ride:r,person:a,enter,side,water,walkTime,crossTime,approach}=m
    const boat=r.kind==='boat',span=walkTime+crossTime
    const phase=sat((m.elapsed+=dt)/span)
    // Reverse the same sweep for a dismount so hands, feet and vehicle stay
    // on the same side of the frame in both directions.
    const time=enter?m.elapsed:span-m.elapsed
    const f=sat((time-walkTime)/crossTime)
    const seat=boat?smooth(.55,.967,f):smooth(.24,.887,f)
    const step=smooth(.135,.478,f)*(1-smooth(.536,.904,f))
    // From the water: catch the gunwale, press down, release it at waist
    // height and move to the controls. A passenger arriving from a dry pier
    // steps over the side and can go straight to the second contact.
    const rail=boat&&water&&f<.54&&!r.action?.standing
    const reach=boat?(rail?smooth(.008,.176,f)*(1-smooth(.282,.414,f)):smooth(.631,.941,f)):
      smooth(.012,r.model==='food'?.407:.255,f)*(1-smooth(.525,.905,f))
    m.stand=smooth(.096,.374,f)
    r.steer=damp(r.steer,0,10,dt)
    r.balance=m.balance*smooth(.708,.968,f)
    r.roll=boat?damp(r.roll,0,8,dt):m.parkedRoll*(1-m.stand)-.072*r.balance
    this.sync(r,dt)
    const root=r.rig.root
    const anchor=walkTime?approach[approach.length-1]:m.outside
    const target=vec().copy(r.rig.seat).applyQuaternion(root.quaternion).add(root.position)
    const facing=r.yaw-side*(boat?(water&&!r.action?.standing?1.502:1.21):.269)
    const before=a.pos.clone()
    const walking=time<walkTime&&walkTime>0
    let stride=0
    if(walking){
      const u=sat(time/walkTime),h=smooth(0,1,u)
      let left=h*m.length
      for(let i=1;i<approach.length;i++){
        const p=approach[i-1],q=approach[i],len=p.distanceTo(q)
        if(left>len&&i<approach.length-1){left-=len;continue}
        a.pos.lerpVectors(p,q,sat(left/max(.00001,len)))
        break
      }
      if(dt>0)stride=min(5.8,hypot(a.pos.x-before.x,a.pos.z-before.z)/dt)
      const dir=enter?1:-1
      const course=atan2((anchor.x-m.outside.x)*dir,(anchor.z-m.outside.z)*dir)
      const turn=angle(course-m.outsideYaw)*smooth(.25,1.08,m.length)
      const head=m.outsideYaw+turn
      a.yaw=mix(m.outsideYaw+turn*smooth(0,.39,u),head+angle(facing-head),smooth(.39,1,u))
    }else{
      const inward=smooth(boat?.217:.137,boat?.86:.79,f)
      a.pos.lerpVectors(anchor,target,inward)
      if(boat){
        const crest=max(anchor.y+.105,r.pos.y+.444)
        const raise=water&&!r.action?.standing?
          .286*smooth(.036,.284,f)+.714*smooth(.25,.571,f):smooth(.04,water?.495:.412,f)
        const settle=smooth(.547,.963,f)
        const ceiling=this.space.ceiling(a.pos.x,a.pos.z,r.pos.y+.41,.175,r.body)
        a.pos.y=min(mix(mix(anchor.y,crest,raise),target.y,settle),ceiling-1.54+.421*seat)
      }else a.pos.y=mix(anchor.y,target.y,seat)+step*.071-.017*sin(PI*smooth(.644,.946,f))
      const base=walkTime?facing:m.outsideYaw+angle(facing-m.outsideYaw)*smooth(0,.269,f)
      a.yaw=base+angle(r.yaw-base)*smooth(.302,.851,f)
    }
    // Land vehicle and jet grips rotate with the fork. The food trike
    // carries its entire front assembly further forward.
    const dirt=r.model==='dirtbike',jet=r.model==='jetski',row=r.model==='row'
    const fork=r.steer*(dirt?.354:.27),grip=fork+side*.407
    const travel=dirt?r.rig.seat.y-.595:0
    const wheel=.271-side*r.steer*.95
    const hand=boat&&!jet?vec(side*.257*cos(wheel),.686+.257*sin(wheel)*cos(-.27),.112+.257*sin(wheel)*sin(-.27)):dirt?vec(
      .28*side*cos(fork)-.158*sin(fork),1.165+travel,
      .44-.38*travel-.158*cos(fork)-.28*side*sin(fork)):vec(
      .223*side*cos(fork)-.088*sin(fork)+.062*side*cos(grip),jet?.893:1.122,
      (r.model==='food'?.705:.35)-.088*cos(fork)-.223*side*sin(fork)-.062*side*sin(grip))
    hand.applyQuaternion(root.quaternion).add(root.position)
    const standing=r.action?.standing
    const transfer:TransferPose={kind:r.kind,mode:enter?'enter':'exit',phase,seat:standing?0:seat,step,reach:standing?0:reach,side,pull:0,hand}
    if(dt>0)a.vel.subVectors(a.pos,before).multiplyScalar(1/dt)
    else a.vel.set(0,0,0)
    a.prompt=a.promptKey=''
    a.motion={state:water&&f<(standing?.198:.128)?'swim':walking?'move':standing?'crouch':r.kind,
      speed:stride,stride:water?0:stride,vy:a.vel.y,yaw:a.yaw-(r.action?.board?1.037*seat:0),time:this.clock,dt:dt||1/60,
      model:r.model,localZ:r.speed,steering:r.steer,progress:r.phase,tilt:root.rotation.z*seat,slope:root.rotation.x*seat,transfer,
      look:clamp(angle(facing-a.yaw),-.689,.689)*(1-seat),lookPitch:.186*step+.095*reach*(1-seat),
      cycleStand:r.balance,pedaling:0,crouch:standing?.285*seat:0}
    if(rail){
      const grip=this.railGrip
      grip.weight=reach
      for(let s=-1;s<=1;s+=2){
        const palm=s>0?grip.left!:grip.right!
        const z=(jet?-.214:row?-.242:-.236)+s*side*(jet?.055:.109)
        palm.set(side*(jet?.407:row?.586:.766),jet?.398:row?.264:.342,z)
          .applyQuaternion(root.quaternion).add(root.position)
      }
      transfer.hand=side>0?grip.left:grip.right
      if(reach>.001)a.motion.grips=grip
    }else if(row&&reach>.001){
      r.action!.pose(a,r.rig,r.speed,r.steer)
      const grip=a.motion.grips!
      grip.weight=reach
      transfer.hand=side>0?grip.left:grip.right
    }
    if(!water&&f<.137)m.feet.update(this.space,a.pos,before,a.motion)
    this.prompt=boat?(enter?'正在登船':'正在下船'):(enter?'正在上车':'正在下车')
    if(phase<1)return
    this.mount=null
    if(enter)this.board(r,a,side)
    else this.dismount(r,a,m.outside,m.outsideYaw)
  }

  cancelTransfer(){
    const m=this.mount
    if(!m)return
    this.mount=null
    this.braking=false
    this.prompt=''
    const r=m.ride
    r.roll=m.enter&&r.kind==='cycle'?m.parkedRoll:0
    r.balance=m.enter?0:m.balance
    r.roll-=.072*r.balance
    r.steer=0
    this.sync(r,0)
    if(m.enter)m.person.teleport(m.outside.x,m.outside.y,m.outside.z,m.outsideYaw)
  }

  private dismount(r:Ride,person:Person,out:Vector3,yaw:number){
    this.active=null
    this.person=undefined
    this.cooldown=.20
    this.prompt=''
    r.roll=parkLean(r)
    r.action?.reset()
    r.lift=r.vertical=0
    r.balance=0
    r.impact?.reset()
    this.sync(r,0)
    person.teleport(out.x,out.y,out.z,yaw)
    this.cue(r.kind+'Out',out,1)
    if(r.kind==='boat'){
      this.city.studio.splash(out.x,out.z,.92)
      if(out.y<=WATER)this.cue('splash',out,.68)
    }
  }

  leave(person:Person,animate=false){
    this.cancelTransfer()
    const r=this.active
    if(!r)return true
    this.braking=false
    r.speed=r.angular=0
    const out=this.exitPoint(r)
    if(!out){
      this.blocked=1.4
      this.sync(r,0)
      return false
    }
    if(animate)this.startTransfer(r,person,out)
    else {r.steer=0;this.dismount(r,person,out,r.yaw)}
    return true
  }

  pushRow(person:Person,apply=false){
    if(this.active||this.transferring)return false
    const r=this.extras.get('row')
    if(!r||this.distance(r,person)>.95)return false
    if(!apply)return true
    const x=r.pos.x-person.pos.x,z=r.pos.z-person.pos.z
    const d=max(.1,hypot(x,z))
    if(!this.advance(r,.084*x/d,.084*z/d,r.yaw))return false
    r.pushX=2.38*x/d;r.pushZ=2.38*z/d
    this.city.studio.splash(r.pos.x,r.pos.z,.63)
    this.sync(r,0)
    return true
  }

  recover(){
    this.cancelTransfer()
    if(!this.active)return false
    this.braking=false
    this.blocked=0
    return this.reset(this.active)
  }

  // When called from the map, reuse a real parked vehicle. Find a clear,
  // level footprint near the player first, with enough room to pull away.
  private summon(r:Ride,person:Person,animate=false){
    const p=person.pos,boat=r.kind==='boat'
    const dist=boat?[0,1.6,3,4.9,7.2,9]:[0,.9,1.75,2.8,4.1]
    const beside=boat?1.18:max(.553,r.body.hw+.31)
    if(animate)dist.unshift(beside)
    const dirs=12
    const q=vec()
    for(const radius of dist)for(let i=0;i<(radius?dirs:1);i++){
      if(radius===beside&&i>=2)break
      const d=person.yaw+(radius===beside?(i?half:-half):TAU*Math.ceil(i/2)*(i%2?-1:1)/dirs)
      const x=p.x+sin(d)*radius,z=p.z+cos(d)*radius
      let y=WATER
      if(boat){
        // Someone on a bridge should appear on open water, never directly
        // below the solid deck or under the roof of a quayside building.
        if(p.y>WATER+1.1&&this.space.ceiling(x,z,WATER,.85,r.body)<WATER+3.85)continue
      }else{
        const a=this.space.ground(x,z,p.y+.44,r.body,false)
        if(!a.body||abs(p.y-a.height)>.85||a.height<WATER+.15||
          !['ground','platform','stairs'].includes(a.body.feature))continue
        y=a.height
        if(this.city.inside(q.set(x,y,z)))continue
      }
      for(const yaw of boat?[person.yaw,d,d+half,d-half,person.yaw+PI]:[person.yaw,d+half,d-half]){
        const lead=boat?.9:.57
        if(!this.clear(r,x+sin(yaw)*lead,y,z+cos(yaw)*lead,yaw))continue
        // Avoid launching bow first against a retaining wall when a boat
        // is requested from a bridge. Check the full hull along the channel.
        if(boat&&p.y>WATER+.35){
          let blocked=false
          for(let t=1.8;t<9;t+=.85){
            if(!this.clear(r,x+sin(yaw)*t,y,z+cos(yaw)*t,yaw)){blocked=true;break}
          }
          if(blocked)continue
        }
        if(!this.clear(r,x,y,z,yaw)||abs(this.slope)>.28)continue
        r.yaw=angle(yaw)
        r.pos.set(x,this.support,z)
        r.pitch=this.slope
        r.deck=this.onDeck
        r.surface=this.paving(r)
        this.sync(r,0)
        return true
      }
    }
    return false
  }
  spawn(kind:Kind,person:Person,animate=false,model?:string){
    this.spawnNotice=''
    this.cancelTransfer()
    if(this.active&&!this.leave(person))return false
    const p=person.pos
    const stations=this.all.filter(r=>r.model===kind)
      .sort((a,b)=>p.distanceToSquared(a.pos)-p.distanceToSquared(b.pos))
    const base=stations.find(station=>!animate||extraRide(model)||
      station.body.active&&this.clear(station,station.pos.x,station.pos.y,station.pos.z,station.yaw)&&this.exitPoint(station))??stations[0]
    if(!base)return false
    let nearest=base
    if(extraRide(model)&&tunes[model].water===(kind==='boat')){
      const {x,z,yaw,dock}=base.home
      nearest=this.extras.get(model)??this.add(kind,x,z,yaw,0,dock,new RideAction(model))
      this.extras.set(model,nearest)
      nearest.home={x,z,yaw,dock}
    }
    const original={pos:nearest.pos.clone(),yaw:nearest.yaw,pitch:nearest.pitch,surface:nearest.surface}
    const local=this.summon(nearest,person,animate)
    if(!local){
      const canStay=nearest.body.active&&this.clear(nearest,nearest.pos.x,nearest.pos.y,nearest.pos.z,nearest.yaw)
      if(nearest.action||!canStay||animate&&!this.exitPoint(nearest)){
        // A pier can already contain several rentals. Search real docks
        // in order, including clearance for the boarding animation.
        const home=nearest.home
        let placed=false
        for(const station of stations){
          if(station!==base&&!nearest.action)continue
          if(nearest.action)nearest.home={...station.home}
          if(this.reset(nearest,animate)){placed=true;break}
        }
        if(!placed){
          nearest.home=home
          nearest.pos.copy(original.pos);nearest.yaw=original.yaw
          nearest.pitch=original.pitch;nearest.surface=original.surface
          this.sync(nearest,0)
          if(!canStay)return false
        }
      }
    }
    if(!this.all.includes(nearest)){
      this.all.push(nearest)
      this.space.dynamic.push(nearest.body)
    }
    nearest.body.active=nearest.rig.root.visible=true
    if(kind==='boat'&&p.y>WATER+.35){
      const {x,z}=nearest.pos
      const dock=this.all.find(r=>r.model==='boat'&&hypot(x-r.home.x,z-r.home.z)<8)?.home.dock
      const distance=Math.round(hypot(x-p.x,z-p.z))
      const where=dock??(local?'附近水域':'游船停泊处')
      this.spawnNotice='已前往'+where+'登船'+(distance>=10?' · '+distance+' 米':'')
    }
    if(animate){
      // A summon on dry land may send the player to a distant pier. Always
      // start on a free landing or in the water, never inside the hull.
      const beside=this.distance(nearest,person)<Infinity&&
        !nearest.body.separate(p.x,p.z,.243,this.normal)&&
        !this.space.obstacle(p.x,p.y+.091,p.z,.244,1.47,nearest.body)&&
        (person as Person&{canBoard?:boolean}).canBoard!==false
      if(!beside){
        const point=this.exitPoint(nearest)
        if(!point){
          // A caller can be on a bench or inside a narrow opening. Avoid
          // relocating a parked ride onto them if no safe approach exists.
          nearest.pos.copy(original.pos)
          nearest.yaw=original.yaw
          nearest.pitch=original.pitch
          nearest.surface=original.surface
          this.spawnNotice=''
          this.sync(nearest,0)
          return false
        }
        person.teleport(point.x,point.y,point.z,nearest.yaw)
      }
      this.startTransfer(nearest,person)
    }else this.board(nearest,person)
    return true
  }

  private advance(r:Ride,dx:number,dz:number,yaw:number,sliding=false){
    const p=r.pos
    // Probe a fast front wheel between ticks. Reject the entire move on
    // contact, so a glancing slide starts at the same pre-impact pose.
    if(r.action&&!sliding&&dx*dx+dz*dz>.0484&&
      !this.clear(r,p.x+dx*.5,p.y,p.z+dz*.5,r.yaw+angle(yaw-r.yaw)*.5))return false
    if(!this.clear(r,p.x+dx,p.y,p.z+dz,yaw,sliding?r.impact?.source:undefined,sliding))return false
    if(!sliding&&r===this.active&&(r.lift>0||r.deck&&p.y-this.support>.245)){
      r.lift=max(0,r.lift+p.y-this.support)
      if(!r.lift)r.vertical=0
    }
    p.set(p.x+dx,this.support,p.z+dz)
    r.pitch=this.slope
    r.deck=this.onDeck
    r.yaw=yaw
    return true
  }

  // Consume contacts once per simulation tick even when the player is in
  // another vehicle. Only the body currently pushing us is excluded from
  // the sweep. The wheels still test kerbs, banks, walls and railings.
  private slideCycle(r:Ride,m:CycleImpact,dt:number){
    const ridden=this.active===r
    const x=r.pos.x,z=r.pos.z
    const gap=min(.68,max(0,m.depth-(m.vx*m.nx+m.vz*m.nz)*dt))
    const dx=m.vx*dt+m.nx*gap,dz=m.vz*dt+m.nz*gap
    const n=max(1,Math.ceil((hypot(dx,dz)+abs(m.spin)*dt*.8)/.11))
    for(let i=0;i<n;i++){
      const yaw=angle(r.yaw+m.spin*dt/n)
      if(this.advance(r,dx/n,dz/n,yaw,true))continue
      const obstacle=this.hit,len=hypot(...this.normal)
      if(obstacle&&len>.000001){
        const nx=this.normal[0]/len,nz=this.normal[1]/len
        const vn=min(0,m.vx*nx+m.vz*nz)
        if(obstacle.pushCycle&&vn<-.25)
          obstacle.pushCycle(r.body,-nx,-nz,len,m.vx,m.vz,ridden?73:17)
        m.vx=(m.vx-1.16*vn*nx)*.72
        m.vz=(m.vz-1.16*vn*nz)*.72
        const cut=min(0,dx*nx+dz*nz)
        this.advance(r,(dx-cut*nx)/n,(dz-cut*nz)/n,r.yaw,true)
      }else m.vx=m.vz=0
      m.spin*=-.18
      break
    }
    m.release()
    const travel=(r.pos.x-x)*sin(r.yaw)+(r.pos.z-z)*cos(r.yaw)
    const spin=travel/(r.action?.spec.radius??.3)
    r.wheel=(r.wheel+spin)%TAU
    // Wheel rotation is visual only. The frame can settle and return to
    // sleep while the unloaded hub runs down for another second or two.
    if(!ridden&&m.fall&&r.model==='cycle'&&dt>0){
      const roll=clamp(spin/dt,-24,24)
      if(abs(roll)>abs(r.freewheel??0))r.freewheel=roll
    }
    if(!ridden){
      const before=r.roll
      r.roll=m.bank(before,dt,parkLean(r))
      if(m.fall&&abs(before)<1.41&&abs(r.roll)>=1.41)this.cue('cycleContact',r.pos,.52)
      r.steer=damp(r.steer,clamp(m.spin*.19,-1,1),9,dt)
      r.surface=this.paving(r)
    }
    m.slow(dt,ridden,r.roll)
    m.moving=!!(m.vx||m.vz||m.spin||m.lean||m.bankSpeed||
      !ridden&&abs(r.roll-(m.fall?1.432*m.fall:parkLean(r)))>.001)
    if(!m.moving)r.steer=0
    this.sync(r,dt)
  }

  restoreCycles(){
    for(const r of this.all)if(r.impact&&r!==this.active&&r!==this.transferRide)this.reset(r)
  }

  private drive(r:Ride,dt:number,input:FrameInput){
    const boat=r.kind==='boat',brake=this.braking||input.down('Space')
    const action=r.action
    if(r.lift>0){
      r.lift=max(0,r.lift+(r.vertical-4.905*dt)*dt)
      r.vertical=r.lift?r.vertical-9.81*dt:0
      if(!r.lift)this.cue('cycleContact',r.pos,.46)
    }
    const gear=clamp(input.y,-1,1),steer=clamp(-input.x,-1,1)
    const reverse=r.speed*gear<-.015
    const limit=gear<0?(boat?2.6:1.72):input.slow?2.9:input.run?(boat?9.4:11.8):(boat?6.8:7.65)
    const drag=boat?.32:.255
    const accel=boat?3.7:4.72
    const v0=r.speed
    if(action)r.speed=action.drive(v0,r.pitch,gear,brake,input,dt)
    else if(brake||reverse)r.speed=trim(v0,(brake?(boat?7.8:12.3):(boat?5.23:8.6))*dt)
    else if(gear!==0){
      const goal=gear*limit
      const step=dt*(abs(v0)>limit?3.5:accel*(1-.56*sat(abs(v0)/limit)))
      r.speed+=clamp(goal-v0,-step,step)
    }else r.speed=trim(v0,(drag+(boat?.081:.031)*v0*v0)*dt)
    if(!action&&!boat&&!brake&&abs(r.speed)>.23)r.speed=clamp(r.speed+dt*4.73*sin(r.pitch),-2.1,12.2)
    if(boat){
      // Ease off the motor near the outer lake. Steering and an inward
      // throttle are always available instead of ejecting the rider.
      const {x,z}=r.pos,u=sin(r.yaw)*r.speed,v=cos(r.yaw)*r.speed
      const edge=min(x*u>0?limitX-abs(x):20,z*v>0?limitZ-abs(z):20,
        x*u+z*v>0?limitR-hypot(x,z):20)
      if(edge<10)r.speed=clamp(r.speed,-edge,edge)
    }
    const v=abs(r.speed)
    r.steer=damp(r.steer,steer,boat?5.7:11.6,dt)
    // The launch can turn in place at idle. Bike turning radius follows the
    // wheelbase and grows at speed, with a little low-speed foot steering.
    const rate=action?action.yawRate(v):boat?.674+.51*sat(v/3.8):min(2.16,.28+v*.69)-.51*sat((v-4.2)/6)
    r.angular=damp(r.angular,r.steer*rate*(r.speed<-.045?-1:1),boat?4.3:15,dt)
    const da=r.angular*dt,heading=r.yaw+da*.5
    const travel=r.speed*dt,dx=sin(heading)*travel,dz=cos(heading)*travel
    const yaw=angle(r.yaw+da)
    const x=r.pos.x,z=r.pos.z
    if((abs(travel)>1e-8||abs(da)>1e-8)&&!this.advance(r,dx,dz,yaw)){
      const contact=this.hit
      const n=hypot(...this.normal)||1,nx=this.normal[0]/n,nz=this.normal[1]/n
      const into=dx*nx+dz*nz
      if(!boat&&contact?.pushCycle&&into<0){
        const loss=contact.pushCycle(r.body,-nx,-nz,n,dx/dt,dz/dt,73)
        if(loss>=0){
          this.recordShock(r,loss,dx/dt,dz/dt)
          r.speed=trim(r.speed,loss)
          this.sync(r,dt)
          return
        }
      }
      // Glancing blows lose their normal velocity; head-on stops leave
      // steering and reverse available, even pressed against a quay.
      let slid=false
      if(contact&&into<0&&abs(into)<abs(travel)*.96){
        const sx=dx-nx*into,sz=dz-nz*into
        slid=this.advance(r,sx,sz,yaw)||this.advance(r,sx,sz,r.yaw)
      }
      if(slid){
        if(!boat&&contact)this.recordShock(r,max(0,-into/dt),dx/dt,dz/dt)
        r.speed*=.979
      }
      else if(!this.advance(r,dx,dz,r.yaw)){
        if(!boat&&contact)this.recordShock(r,max(0,-into/dt),dx/dt,dz/dt)
        action?.crash()
        this.advance(r,0,0,yaw)
        if(v>1.27&&this.impact<=0){
          this.cue(r.kind==='boat'?'hullContact':'cycleContact',r.pos,sat(v/9))
          this.impact=.53
        }
        r.speed=0
      }
    }
    const distance=hypot(r.pos.x-x,r.pos.z-z)*Math.sign(r.speed)
    r.wheel=(r.wheel+distance/(action?.spec.radius??.3))%TAU
    if(action?.bike){
      r.balance=damp(r.balance,1-smooth(.08,.83,abs(r.speed)),11,dt)
    }else if(!boat&&!action){
      // The freewheel carries the crank through the end of a stroke while
      // the rims keep rolling. Use the exact same phase for both pedals
      // and ankles. A stopped rider can put the left foot on the ground.
      const pedaling=gear!==0&&!brake&&!reverse&&abs(distance)>.00001
      const cadence=pedaling?clamp(distance/max(dt,.0001)/.828,-4.5,11.86):0
      r.cadence=damp(r.cadence,cadence,pedaling?14:brake?14.5:7.6,dt)
      r.effort=damp(r.effort,pedaling?.55+.45*sat(abs(r.speed)/6.15):0,11,dt)
      r.phase=(r.phase+r.cadence*dt)%TAU
      const support=pedaling?0:1-smooth(.08,.71,abs(r.speed))
      r.balance=damp(r.balance,support,support>r.balance?8.4:18,dt)
    }
    const bank=action?action.tilt(r.speed,r.steer):(boat?.054:-.285)*r.steer*sat(abs(r.speed)/4.35)
    r.roll=damp(r.roll,bank-.072*r.balance+(r.impact?.lean??0),boat?4.72:10.85,dt)
    if(!boat)r.surface=damp(r.surface,this.paving(r),20,dt)
    if(input.tap('KeyH'))this.cue(boat?'boatHorn':'cycleBell',r.pos,1)
    this.sync(r,dt)
    if(this.person&&dt>0){
      this.person.vel.x=(r.pos.x-x)/dt
      this.person.vel.z=(r.pos.z-z)/dt
    }
  }

  update(dt:number,t:number,input:FrameInput,person:Person){
    const current=this.active
    const x=current?.pos.x??0,z=current?.pos.z??0
    this.clock=t
    this.impact=max(0,this.impact-dt)
    this.blocked=max(0,this.blocked-dt)
    this.cooldown=max(0,this.cooldown-dt)
    this.prompt=''
    for(const r of this.all){
      if(r===this.transferRide||!r.body.active)continue
      const m=r.impact
      if(m){
        m.cooldown=max(0,m.cooldown-dt)
        if(m.moving)this.slideCycle(r,m,dt)
        if(r.freewheel){
          if(r===current||!m.fall||abs(r.freewheel)<.16)r.freewheel=0
          else if(abs(r.roll)>1.15){
            r.freewheel*=Math.exp(-2.18*dt)
            r.wheel=(r.wheel+r.freewheel*dt)%TAU
            r.rig.pose(r.steer,r.wheel,r.phase,false,t,0,1)
          }
        }
      }else if(r!==this.active){
        if(r.pushX||r.pushZ){
          const clear=this.advance(r,dt*r.pushX,dt*r.pushZ,r.yaw)
          const keep=clear&&hypot(r.pushX,r.pushZ)>.027?Math.exp(-1.07*dt):0
          r.pushX*=keep;r.pushZ*=keep
        }
        if(!r.action||r.pos.distanceToSquared(person.pos)<90**2||r.pushX||r.pushZ)this.sync(r,dt)
      }
      if(r!==current)this.returnPublic(r,person.pos,dt)
    }
    if(this.mount){
      this.progressTransfer(this.mount,dt)
      return
    }
    if(this.active){
      if(input.tap('KeyF'))this.braking=!this.braking
      const impact=this.active.impact
      if(this.braking&&!this.active.action?.airborne&&!this.active.lift&&abs(this.active.speed)<.52&&
        (!impact||hypot(impact.vx,impact.vz)<.52))this.leave(person,true)
      else{
        this.drive(this.active,dt,input)
        if(impact&&dt>0){
          person.vel.x=(this.active.pos.x-x)/dt
          person.vel.z=(this.active.pos.z-z)/dt
        }
      }
      return
    }
    if(this.cooldown>0)return
    let near:Ride|undefined,best=Infinity
    for(const r of this.all){
      const distance=this.distance(r,person)
      if(distance<best){best=distance;near=r}
    }
    if(near){
      this.prompt=near.action?(near.action.board?'踏上':near.model==='cart'?'推起':'登上')+near.action.spec.name:
        near.kind==='boat'?'登上游船':near.impact?.fall?'扶起并骑车':'骑自行车'
      if(input.tap('KeyF'))this.startTransfer(near,person)
    }
  }
}
