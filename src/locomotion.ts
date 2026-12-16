import type {Vector3} from 'three'
import {abs,angle,atan2,clamp,cos,damp,hypot,max,min,mix,PI,sat,sin,smooth,TAU,vec} from './math'
import type {Body,Space} from './space'
import type {Motion} from './kisaki'
import {through,type DoorEnd} from './venue-door'

// Sole targets are in the avatar's yaw frame, metres from the simulation
// origin to the sole beneath the ankle. +X is the character's left side.
export interface Sole {
  x:number; y:number; z:number
  pitch:number; roll:number; plant:number
  yaw?:number; swing?:number
}
export interface Grounding {
  phase:number; contact:number; run:number; move:number; turn:number; push:number; block:number; grade:number
  stairs:number
  brake?:number; sidePush?:number; sprint?:number
  feet:[Sole,Sole]
}
export interface Grips {
  kind:'edge'|'ladder'|'swing'|'touch'|'brace'|'wall'
  left?:Vector3; right?:Vector3; weight:number
}

export function narrow(b:Body){
  return !b.cap&&!b.poly&&!b.radius&&max(b.hw,b.hd)>.61&&min(b.hw,b.hd)<.306&&
    (b.feature==='wall'||b.feature==='rail'||b.feature==='platform'||b.feature==='prop'||b.feature==='roof')
}

// Project the sole onto the top of a rectangular beam even during a pivot.
// Only the transverse direction is constrained, so forward locks survive.
function onBeam(b:Body,x:number,z:number){
  const ax=b.hw<b.hd?b.c:b.s,az=b.hw<b.hd?-b.s:b.c
  const offset=(x-b.x)*ax+(z-b.z)*az,limit=max(.002,min(b.hw,b.hd)-.047)
  return clamp(offset,-limit,limit)-offset
}

// The capsule rides a ramp for uninterrupted control. Shoes stand on its
// actual horizontal treads. Other caps (including unstepped ramps) retain
// their normal. The heel and toe must not sample the opposite side of a lip.
export function support(b:Body,x:number,z:number){
  const y=b.height(x,z),rise=b.tread
  return rise?b.top-Math.floor(max(0,(b.top-y)/rise-1e-6))*rise:y
}
function floor(space:Space,p:Vector3,x:number,z:number,s:number,c:number,sole:Sole,dt:number,snap:boolean){
  const hit=space.ground(x,z,p.y+.292)
  const b=hit.body
  let pitch=0,roll=0,h=p.y
  if(b&&hit.height>p.y-.33){
    h=support(b,x,z)
    if(b.cap){
      const sample=(u:number,v:number)=>{
        const a=x+c*u+s*v,d=z-s*u+c*v
        return b.contains(a,d)?support(b,a,d):h
      }
      const back=sample(0,-.048),front=sample(0,.108)
      if(b.tread){
        // Keep the ball of the shoe above the nosing when stepping uphill.
        h=max(h,front,back)
      }else{
        pitch=clamp(atan2(back-front,.156),-.54,.54)
        roll=clamp(atan2(sample(.049,0)-sample(-.049,0),.098),-.39,.39)
      }
    }
  }
  sole.pitch=snap?pitch:damp(sole.pitch,pitch,31,dt)
  sole.roll=snap?roll:damp(sole.roll,roll,31,dt)
  return clamp(h-p.y,-.215,.293)
}

export const makeSole=():Sole=>({x:0,y:0,z:0,pitch:0,roll:0,plant:1})

// One stride is two footfalls. The change from walking to jogging happens
// before the fast run. At speed most extra distance comes from flight,
// not from stretching the leg farther beyond the hip.
export function runMix(speed:number){
  return .63*smooth(1.62,3.53,speed)+.37*smooth(3.33,5.72,speed)
}
export function strideMetres(speed:number){
  return .634+.341*min(speed,1.5)+.445*clamp(speed-1.5,0,1.9)+.351*max(0,speed-3.4)
}

class Step {
  // Stance uses a world-space lock. A swing has its own release phase so
  // a change of gait cannot restart or rewind an airborne foot.
  pin=vec()
  last=vec()
  release=.548
  startX=0
  startZ=0
  heading=0
  startYaw=0
  settleYaw=0
  settleSwing=0
  down=true
  settled=false
  elevation=0
  height=0
}

// Also used by the short, collision-checked walks to a door or saddle.
// All gait channels advance on simulation ticks, never on render frames.
export class Footwork {
  private step=[new Step(),new Step()]
  private data:Grounding={phase:.25,contact:.548,run:0,move:0,turn:0,push:0,block:0,grade:0,stairs:0,feet:[makeSole(),makeSole()]}
  private heights:[number,number]=[0,0]
  private fresh=true
  private vx=0
  private vz=0
  private previousYaw=0
  private stopTime=0
  private restFirst=0
  private nextHeel=0
  private speed=0
  private cross=0
  crossDoor(from:DoorEnd,to:DoorEnd,turn:number){
    if(this.fresh)return
    for(const foot of this.step){
      through(foot.pin,from,to)
      through(foot.last,from,to)
      foot.heading+=turn
    }
    const c=cos(turn),s=sin(turn),x=this.vx,z=this.vz
    this.vx=c*x+s*z;this.vz=c*z-s*x
    this.previousYaw+=turn
  }
  reset(){
    if(!this.fresh)this.nextHeel=(this.data.phase+.068)%1<.5?1:0
    this.fresh=true
    this.vx=this.vz=this.speed=this.stopTime=this.cross=0
    const g=this.data
    g.move=g.push=g.run=g.sprint=g.turn=g.block=g.grade=g.stairs=g.sidePush=g.brake=0
    // Start mid-stance, with one shoe under the hip and one ready to lift.
    g.phase=Math.floor(g.phase)+.25
  }
  update(space:Space,p:Vector3,previous:Vector3,m:Motion,block=0,support?:Body,sprintHeld=false){
    const g=this.data,dt=max(m.dt,.0001),s=sin(m.yaw),c=cos(m.yaw)
    const da=this.fresh?0:angle(m.yaw-this.previousYaw)
    this.previousYaw=m.yaw
    const dx=p.x-previous.x,dz=p.z-previous.z
    const d=hypot(dx,dz),v=min(6.2,d/dt)
    const ux=d>.00001?dx/d:0,uz=d>.00001?dz/d:0
    const vx=ux*v,vz=uz*v
    const arriving=this.fresh&&(m.landing??0)>.012&&v>.35
    if(arriving){
      // Horizontal momentum survived the jump. Don't read the return
      // to ground as a new acceleration from rest.
      this.vx=vx;this.vz=vz;this.speed=v
      g.move=smooth(.07,1.26,v)
      g.run=runMix(v)
    }
    m.localX=vx*c-vz*s
    m.localZ=vx*s+vz*c
    const turn=clamp(da/(dt*6.25),-1,1)
    g.turn=damp(g.turn,turn,16,dt)
    const thrust=((vx-this.vx)*s+(vz-this.vz)*c)/(dt*30)
    const lateralImpulse=((vx-this.vx)*c-(vz-this.vz)*s)/(dt*32)
    const lostSpeed=hypot(this.vx,this.vz)-v
    g.push=damp(g.push,clamp(thrust,-1,1),14,dt)
    g.sidePush=damp(g.sidePush??0,clamp(lateralImpulse,-1,1),12,dt)
    g.brake=damp(g.brake??0,sat(lostSpeed/(32*dt))*smooth(.24,3.1,this.speed),lostSpeed>.01?24:10,dt)
    g.block=damp(g.block,block,block>g.block?18:11,dt)
    const grade=d>.001?clamp((p.y-previous.y)/d*1.9,-1,1):0
    g.grade=damp(g.grade,grade,12,dt)
    g.stairs=damp(g.stairs,support?.tread?grade:0,15,dt)
    this.vx=vx;this.vz=vz
    this.speed=damp(this.speed,v,21,dt)
    g.run=damp(g.run,runMix(this.speed),19,dt)
    const active=v>.034||abs(da)>.004
    const weight=smooth(.04,1.17,v)
    g.move=damp(g.move,weight,v>.05?22:17,dt)
    const lateral=abs(ux*c-uz*s)
    const backward=max(0,-(ux*s+uz*c))
    this.cross=damp(this.cross,lateral*weight,17,dt)
    const wading=sat(m.wading??0),duck=sat(m.crouch??0)
    // The sprint clip is a deliberate input. A sliding, pushed or
    // backpedalling actor must not snap into the forward run by speed.
    // Preserve the terrain-specific footfall on steep grades and stairs.
    const dash=sprintHeld&&!m.balance&&m.state==='move'&&support?.feature!=='stairs'?
      smooth(2.43,4.72,v)*smooth(.22,.86,ux*s+uz*c)*(1-wading)*(1-duck)*(1-smooth(.2,.74,abs(g.grade))):0
    const last=g.sprint??0
    const sprint=g.sprint=arriving?dash:damp(last,dash,dash>last?20:15,dt)
    const short=1-.175*lateral-.138*backward-.124*abs(g.grade)-.124*duck-.069*wading
    const travel=.6*this.speed+.4*v
    const stride=max(.48,mix(strideMetres(travel),2.78+.335*(travel-5.8),sprint)*short)
    const downhill=max(0,-g.grade)
    const span=.611-.107*this.cross-.062*backward-.055*abs(g.grade)-.091*duck-.028*downhill
    const contact=g.contact=min(mix(.592-.072*abs(g.turn)*(1-weight),.283,g.run),(span-.063*sprint)/stride)
    // A downhill landing is underneath the hip. Extending the heel as
    // far as on level ground would force the knee straight, then pop it
    // back to full compression as soon as the torso passed the ankle.
    const lead=(.5-.071*g.run*(1-lateral)-.103*downhill)*stride*contact
    const beam=support&&m.balance&&narrow(support)?support:undefined
    const width=beam?.034:.078+.028*duck*weight+.047*this.cross+.013*wading-.014*sprint
    // Measured travel keeps a planted shoe fixed even during acceleration
    // or a wall slide. A stationary pivot makes small alternating steps.
    let advance=v*dt/stride+abs(da)*(1-weight)/2.043
    if(active){
      if(arriving){
        g.phase=Math.floor(g.phase)+this.nextHeel*.5+.012-advance
      }else if(this.stopTime>.24||this.fresh){
        // Initiate a sidestep with the outside foot. Keep the phase
        // monotonic so transitions cannot retrigger a stale shoe sound.
        const start=m.localX>.15||turn>.3&&weight<.25?.75:.25
        g.phase=Math.ceil(g.phase-start)+start
      }else if(g.brake>.19&&lostSpeed>.03){
        // A sprint can stop while neither foot is planted. Finish the
        // forward heel's arc under deceleration instead of freezing it
        // mid-air until both shoes shuffle to a halt.
        const remaining=.5-(g.phase%.5)
        if(remaining<.276&&!this.step[0].down&&!this.step[1].down)
          advance=max(advance,min(remaining,dt*2.41))
      }
      this.stopTime=0
      g.phase+=advance
    }else{
      if(!this.stopTime){
        const [a,b]=this.step
        this.restFirst=a.down!==b.down?(a.down?1:0):
          a.down?(a.last.distanceToSquared(p)>b.last.distanceToSquared(p)?0:1):
            a.height<b.height?0:1
      }
      this.stopTime+=dt
    }
    for(let i=0;i<2;i++){
      const foot=this.step[i],sole=g.feet[i],side=i?-1:1
      // Stagger the feet fore/aft when strafing. This leaves room for the
      // trailing shoe to pass the support leg without dragging its sole.
      const lane=side*.117*this.cross
      const homeX=p.x+c*width*side+s*lane,homeZ=p.z-s*width*side+c*lane
      if(this.fresh){
        const offset=arriving?(i===this.nextHeel?lead-.012*stride:-lead*.56):0
        foot.last.set(homeX+ux*offset,p.y,homeZ+uz*offset)
        foot.pin.copy(foot.last)
        foot.down=true;foot.height=0;foot.settled=false
        sole.x=side*width;sole.z=lane;sole.swing=sole.yaw=0
        foot.heading=m.yaw
      }
      const phase=(g.phase+.5*i)%1
      let x=foot.pin.x,z=foot.pin.z,lift=0
      const yawLimit=.604-.136*weight
      const heading=clamp(.184*(ux*c-uz*s)*weight+(.431-.18*weight)*g.turn,-.431,.431)
      const pinned=clamp(angle(foot.heading-m.yaw),-yawLimit,yawLimit)
      if(active){
        if(foot.settled){
          foot.pin.copy(foot.last)
          foot.heading=m.yaw-da+(sole.yaw??0)
          foot.down=true
        }
        foot.settled=false
        if(phase<(foot.down?contact:foot.release)){
          if(!foot.down){
            // Correct for the sub-frame distance already travelled since
            // heel strike. This avoids a different stride at 30 and 60 Hz.
            const offset=(lead-phase*stride)*min(1,max(weight,g.move))
            x=homeX+ux*offset;z=homeZ+uz*offset
            foot.pin.set(x,p.y,z)
            foot.heading=m.yaw+heading
          }
          foot.down=true
          sole.swing=0
          sole.yaw=clamp(angle(foot.heading-m.yaw),-yawLimit,yawLimit)
          sole.plant=1-smooth(.82*contact,contact,phase)
        }else{
          if(foot.down){
            foot.release=min(.965,max(contact,phase-advance))
            // Resolve the actual instant of toe-off within this tick.
            // Starting at the preceding frame would miss nearly 10 cm
            // at full speed. Keep angular release separate for pivots.
            const past=min(d,max(0,(phase-foot.release)*stride))
            const rx=foot.pin.x-p.x+ux*past,rz=foot.pin.z-p.z+uz*past
            foot.startX=clamp(c*rx-s*rz,-.366,.366)
            foot.startZ=clamp(s*rx+c*rz,-.347,.347)
            foot.startYaw=pinned
          }
          foot.down=false
          const u=sat((phase-foot.release)/(1-foot.release))
          const arc=sin(PI*u),swing=smooth(0,1,u)
          // A heel sweeps back in the root frame on either side of
          // flight. Its horizontal speed is close to zero in world
          // space by the time the shoe takes the weight again.
          const retreat=min(.102,stride*(1-foot.release)/TAU)
          const aim=(lead*swing-retreat*sin(TAU*u))*max(weight,g.move)
          const lateral=mix(foot.startX,side*width,swing)+side*(.013+.018*duck)*arc
          const rear=mix(foot.startZ,lane,swing)
          x=p.x+lateral*c+rear*s+ux*aim
          z=p.z-lateral*s+rear*c+uz*aim
          // The heel recovers early, then the knee opens in preparation
          // for landing. A crouch stays low and a ford clears the water.
          const high=.404-.054*g.run+.142*max(0,-g.stairs)
          const recover=smooth(0,high,u)*(1-smooth(high,1,u))
          lift=recover*(.094+.193*g.run+.097*abs(g.grade)+.114*wading-.033*duck)*g.move+
            arc*.061*abs(g.turn)*(1-weight)
          if(sprint>.001){
            // Heel folds high behind the thigh, then the knee drives
            // through. Unfold before the next support, maintaining the
            // toe-off and landing locations of the pinned foot.
            const heel=smooth(0,.307,u)*(1-smooth(.307,.714,u))
            const knee=smooth(.302,.681,u)*(1-smooth(.681,1,u))
            const reach=sprint*(.111*knee-.061*heel)
            x+=s*reach;z+=c*reach
            lift=mix(lift,(.383*heel+.192*knee+.026*arc)*g.move,sprint)
          }
          sole.swing=u
          sole.yaw=mix(foot.startYaw,heading,swing)+side*.052*arc
          sole.plant=smooth(.913,1,u)
        }
      }else{
        if(!foot.settled){
          foot.pin.copy(foot.last)
          foot.elevation=foot.height
          foot.settleYaw=sole.yaw??0
          foot.settleSwing=sole.swing??0
          foot.settled=true
        }
        // Land the free foot first. Then bring the supporting foot under
        // its hip, keeping a short planted interval between the two.
        const settling=i===this.restFirst
        const u=sat((this.stopTime-(settling?0:.116))/(settling?.117:.12))
        const travel=sat(hypot(foot.pin.x-homeX,foot.pin.z-homeZ)/.185+abs(foot.settleYaw)*.75)
        const settle=smooth(0,1,u)
        x=mix(foot.pin.x,homeX,settle);z=mix(foot.pin.z,homeZ,settle)
        lift=foot.elevation*(1-settle)+sin(PI*u)*.065*travel
        sole.yaw=foot.settleYaw*(1-settle)
        sole.swing=foot.settleSwing?mix(foot.settleSwing,1,settle):0
        foot.down=u>=1
        sole.plant=1-sat(lift*20)
        if(foot.down){foot.pin.set(x,p.y,z);foot.heading=m.yaw}
      }
      const localX=(x-p.x)*c-(z-p.z)*s
      const localZ=(x-p.x)*s+(z-p.z)*c
      // A last-moment reversal must not cross the legs or pin a foot on
      // the far side of the torso. Release only the unreachable component.
      const room=active?this.cross:1
      sole.x=side*clamp(side*localX,.032-.185*room,.301+.117*room)
      sole.z=clamp(localZ,-.378,.375)
      x=p.x+c*sole.x+s*sole.z;z=p.z-s*sole.x+c*sole.z
      if(beam){
        const correction=onBeam(beam,x,z)
        x+=(beam.hw<beam.hd?beam.c:beam.s)*correction
        z+=(beam.hw<beam.hd?-beam.s:beam.c)*correction
        sole.x=(x-p.x)*c-(z-p.z)*s
        sole.z=(x-p.x)*s+(z-p.z)*c
      }
      foot.last.set(x,p.y,z)
      if(foot.down)foot.pin.copy(foot.last)
      const relative=floor(space,p,x,z,s,c,sole,dt,this.fresh)
      const h=p.y+relative
      const oldY=this.heights[i]+previous.y
      const floorY=this.fresh?h:clamp(damp(oldY,h,32,dt),h-.011-lift*.73,h+.031+lift*.38)
      this.heights[i]=floorY-p.y
      foot.height=lift
      sole.y=this.heights[i]+lift
    }
    this.fresh=false
    m.footY=this.heights
    m.grounding=g
  }
}
