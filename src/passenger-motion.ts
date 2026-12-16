import {Quaternion,type Bone,type Vector3} from 'three'
import type {Motion} from './kisaki'
import type {FootPlant} from './avatar-feet'
import {abs,clamp,cos,damp,mix,PI,sat,sin,smooth,vec} from './math'
import type {Aim} from './water-pose'

const target=vec(),toe=vec(),inverse=new Quaternion()

// Accelerations act on the passenger, never on the rigid vehicle or the
// interpolated camera. A short spring accepts both braking and road shocks.
class Suspension {
  position=0
  private speed=0
  clear(){this.position=this.speed=0}
  step(goal:number,k:number,dt:number){
    this.speed=(this.speed+dt*k*k*(goal-this.position))/(1+dt*(1.42*k+k*k*dt))
    this.position+=this.speed*dt
    return this.position
  }
}

export class PassengerMotion {
  private last=''
  private speed=0
  private rise=0
  private gaze=0
  private readonly pitch=new Suspension()
  private readonly side=new Suspension()
  private readonly jounce=new Suspension()
  private nod=0
  private brace=0
  private reversing=0
  private scoop=0
  private brake=0
  private stand=0
  private dwell=0
  highDoor=0
  reset(){
    this.last=''
    this.speed=this.rise=this.gaze=this.scoop=this.brake=this.highDoor=this.stand=this.dwell=0
    this.nod=this.brace=this.reversing=0
    this.pitch.clear();this.side.clear();this.jounce.clear()
  }
  trunk(m:Motion,b:Bone[],seat:number,rate:number,dt:number){
    const tr=m.transfer
    const model=m.model??(tr?.kind??(m.state==='drive'||m.state==='boat'||m.state==='cycle'?m.state:''))
    if(!model){
      if(this.last)this.reset()
      return
    }
    const boat=model==='boat',row=model==='row',cart=model==='cart'
    const board=model==='surf'||model==='skate',car=m.state==='drive'
    const jet=model==='jetski',dirt=model==='dirtbike',bicycle=model==='cycle'
    const single=model==='moto'||dirt||model==='electric'||jet
    const speed=m.localZ??m.speed,roll=m.tilt??0
    if(tr||model!==this.last){
      const parked=this.last===model?this.stand:0
      this.reset()
      if(tr)this.stand=damp(parked,0,19,dt)
      this.last=model
      this.speed=speed;this.rise=m.vy
    }
    if(tr){
      const {side:s,seat:f,step,reach,pull}=tr
      // Hips swivel past the doorpost after the leading foot. The head
      // looks into the cabin earlier on entry and towards the road on exit.
      const exit=tr.mode==='exit'
      const sweep=sin(PI*f),load=step*(1-smooth(.48,.89,f))
      const sill=tr.kind!=='cycle'&&tr.kind!=='boat'
      const overhead=this.highDoor=sill?smooth(.497,.839,m.riderShift??0)*reach*(1-f)*(1-smooth(.08,.83,step)):0
      const turn=s*(sill?.215:boat||row?.254:.178)
      const shoulder=reach*(1-.81*f)*(tr.kind==='boat'?1-smooth(.06,.24,f):1)
      b[4].position.x+=s*((sill?.024:.039)*load-.027*sweep+.036*pull)
      b[4].position.y+=.063*overhead
      b[4].position.z+=(sill?.032:.017)*sweep+(sill?.016:-.034)*shoulder
      b[5].rotation.y+=turn*(.63*sweep+.19*step)
      b[5].rotation.z+=s*(.073*load-.115*sweep)
      b[6].rotation.x+=(sill?.084:.047)*sweep+(sill?.112:.043)*shoulder
      b[6].rotation.y+=turn*(.16*load-.69*sweep+.29*pull)
      b[6].rotation.z-=s*.122*overhead
      b[7].rotation.y-=s*(.083*step+.046*shoulder)
      b[7].rotation.z+=s*(.062*load-.06*pull)
      b[8].rotation.x-=.072*sweep+.183*overhead
      b[9].rotation.y+=s*((exit?.225:-.146)*sweep+.112*pull)
      b[9].rotation.z-=s*.058*load
      return
    }
    this.highDoor=0
    const acceleration=clamp((speed-this.speed)/dt,-36,28)
    const rise=clamp((m.vy-this.rise)/dt,-31,40)
    this.speed=speed;this.rise=m.vy
    const turn=clamp(rate*speed/16,-1,1)
    const wheel=m.steering??0
    const moving=smooth(.14,4,abs(speed))
    const load=this.pitch.step(clamp(-acceleration/12,-1,1.66),18,dt)
    const sway=this.side.step(turn,14,dt)
    const bump=this.jounce.step(clamp(-rise/19,-1,1),20,dt)
    this.gaze=damp(this.gaze,wheel*moving,9.2,dt)
    this.brake=damp(this.brake,sat(-acceleration/11),15,dt)
    const lift=m.tuck??0
    const lean=single||bicycle
    if(single&&!jet){
      // A stopped two-wheeler needs one support on the road. Slide to the
      // edge of the saddle first, keeping the right foot on its fixed peg.
      this.dwell=abs(speed)<.246&&lift<.01?this.dwell+dt:0
      const contact=smooth(.052,.142,this.dwell)
      const rest=this.stand=damp(this.stand,contact,contact>this.stand?13:19,dt)
      const down=rest*seat
      b[4].position.x+=.078*down
      b[4].position.y-=(dirt?.073:.039)*down
      b[5].rotation.z-=.126*down
      b[6].rotation.z+=.173*down
      b[7].rotation.y+=.064*down
      b[9].rotation.z-=.128*down
    }
    const bank=board?-.19*sway-.077*wheel:lean?-.064*sway+.064*wheel:boat?-.065*sway:.109*sway
    let forward=load*(car?.086:board?.117:.071)
    let bounce=bump*(board?.034:car?.018:.021)
    let yaw=this.gaze*(car?.045:board?.116:.068)
    let twist=0
    if(lean){
      // Accelerating a bicycle is powered by alternating hips. A powered
      // bike instead braces both knees against its frame, including in air.
      const spin=m.progress??0,power=m.pedaling??0
      const tuck=single?smooth(.7,dirt?19:15,abs(speed)):0
      const bias=jet?.103:dirt?.206:model==='moto'?.081:.018
      forward+=bias+tuck*.176+lift*.19
      bounce+=lift*(dirt?.058:.036)-.013*this.brake
      twist+=.048*tuck*wheel-.023*roll
      b[5].rotation.x-=.046*tuck+.083*lift
      if(bicycle){
        const push=power*sin(spin-.22)
        b[4].position.z+=.008*power*cos(spin*2-.69)
        b[5].rotation.y+=.037*push
        twist-=.056*push
        forward+=.016*power*sin(2*spin-.48)
      }
    }else if(row){
      // The oarlocks, wrists and shoulders use the same stroke phase.
      // Lead the pull at the hips, sweep the arms in and recover forwards.
      const phase=m.oar??0,power=m.effort??0
      this.scoop=power*sin(phase+.097)
      const legDrive=power*sin(phase+.53)
      forward+=.036+.258*this.scoop
      bounce+=.012*power*cos(phase+.15)
      yaw-=.105*wheel
      b[4].position.z+=.047*legDrive
      b[5].rotation.x+=.067*legDrive
      b[7].rotation.x-=.046*power*cos(phase-.24)
    }else if(boat){
      forward+=.041*moving+.076*wheel*wheel
      bounce+=.006*moving*sin(3.8*m.time)
    }else if(board){
      twist+=.112*wheel+.083*lift
      b[4].position.x+=.039*wheel-.023*load
      b[4].position.z+=.024*sway
      b[5].rotation.y-=.118*wheel
      b[5].rotation.x+=.071*load
      forward+=.089*lift
    }else if(cart){
      const entering=sin(PI*smooth(0,1,m.riderShift??0))
      forward+=.167*(1-seat)+.237*entering
      bounce+=.058*seat-.048*entering
      b[5].rotation.y-=.086*entering
      b[7].rotation.y+=.121*entering
      b[9].rotation.x+=.142*entering
    }
    // Dampen the visual throw in the first-person view. Hands and soles
    // are solved after this step so they remain fixed to the controls.
    const w=(cart||board?1:seat)*(m.rod===undefined?1:0)
    if(w<.001)return
    const look=m.firstPerson?.62:1
    b[4].position.y+=bounce*w
    b[4].position.x-=w*sway*(car?.009:.012)
    b[6].rotation.x+=.69*w*forward
    b[6].rotation.z+=.68*w*bank
    b[6].rotation.y+=.51*w*yaw
    b[7].rotation.x+=.31*w*forward
    b[7].rotation.z+=.32*w*bank
    b[7].rotation.y+=w*(.49*yaw+twist)
    b[8].rotation.y+=w*.078*this.gaze*look
    b[8].rotation.x-=w*(.27*forward+.015*load)
    b[9].rotation.x-=w*(.44*forward-.042*load)
    b[9].rotation.y+=w*(.063*this.gaze*look-.62*twist)
    b[9].rotation.z-=w*(.61*bank+(lean?.29:.16)*roll)*look
    if(car||boat){
      // During a sustained turn the driver gradually braces against the
      // seat. The head follows acceleration later than the chest and
      // returns once the load is steady. The camera and grip stay fixed.
      const force=load-.77*bump
      this.nod=damp(this.nod,force,9.6,dt)
      this.brace=damp(this.brace,sway,6.4,dt)
      this.reversing=damp(this.reversing,car&&!m.firstPerson?smooth(.52,2.1,-speed):0,6.8,dt)
      const recoil=clamp(force-this.nod,-1,1)*w*look
      const leanOut=clamp(sway-this.brace,-1,1)*w*look
      const back=this.reversing*w
      b[7].rotation.z+=.062*leanOut
      b[7].rotation.x+=.052*recoil
      b[7].rotation.y-=.083*back
      b[8].rotation.y-=.19*back
      b[9].rotation.y-=.398*back
      b[9].rotation.z-=.039*leanOut+.055*back
      b[9].rotation.x+=.063*recoil-.061*back
    }
  }
  // Pivot the heel around a stable toe tip before pelvic compression. The
  // tallest pickup's handle is higher than the standing shoulder. Feet
  // that are swinging still keep their course towards the next support.
  riseToHandle(leg:FootPlant){
    if(this.highDoor<.001)return
    const a=leg.pitch,tilt=mix(a,.715,this.highDoor),sy=sin(tilt)-sin(a),cy=cos(tilt)-cos(a)
    const dz=.0728*sy-.121*cy
    leg.target.y+=.0728*cy+.121*sy
    leg.target.z+=dz*cos(leg.yaw)
    leg.target.x+=dz*sin(leg.yaw)
    leg.pitch=tilt
    leg.toe-=.73*(tilt-a)
  }
  // Convert a sole contact into an ankle target before the common two-link
  // solver. This keeps the foot down during steering, heave and body roll.
  support(m:Motion,leg:FootPlant,seat:number,stand:number){
    if(seat<.48)return 0
    const model=m.model??(m.state==='cycle'?'cycle':m.state==='boat'?'boat':'')
    const s=leg.side,phase=m.progress??0
    let x=0,y=0,z=0,pitch=0,turn=.032
    let weight=smooth(.48,.976,seat)
    if(model==='cycle'){
      const q=phase+(s<0?PI:0)
      x=.138;y=-.238+.134*cos(q);z=.177+.134*sin(q)
      pitch=.122*sin(q-.19)*(m.pedaling??0)
      if(s>0)weight*=1-stand
    }else if(model==='moto'||model==='electric'||model==='food'){
      x=.183;y=-.236;z=.177;turn=.111
      pitch=.029-.087*this.brake
    }else if(model==='jetski'){
      x=.282;y=-.067;z=.177;turn=.158
      pitch=.045-.051*this.brake
    }else if(model==='dirtbike'){
      x=.184;y=-.155;z=.114;turn=.143
      pitch=.075+.123*(m.tuck??0)
    }else if(model==='row'||model==='boat'){
      x=model==='row'?.141:.152
      y=model==='row'?-.014:-.044
      z=(model==='row'?.542:.55)+s*.021
      turn=.104
    }else if(model==='mini'||model==='sedan'||model==='patrol'){
      x=.122;y=.034;z=.614+s*.012
      pitch=-.427+.089*this.brake;turn=.003
    }else if(model==='cart'){
      x=.115;y=.249;z=.373+s*.025;turn=.11
      pitch=-.153
    }else return 0
    let heading=s*turn
    const fore=.054*cos(pitch)-.0728*sin(pitch)
    target.set(s*x-fore*sin(heading),y+.0728*cos(pitch)+.054*sin(pitch),z-fore*cos(heading))
    if(s>0&&this.stand>.001){
      // The toe swings out around the peg, then finds the road. Compensate
      // for the live front suspension instead of planting in model space.
      const height=model==='dirtbike'?.595+(m.riderShift??0):.552
      const down=this.stand,reach=.121*cos(.55)-.0728*sin(.55)
      toe.set(.289-reach*sin(.286),-height+.0728*cos(.55)+.121*sin(.55),.031-reach*cos(.286))
      target.lerp(toe,down)
      target.x+=.06*sin(PI*down)
      pitch=mix(pitch,.55,down)
      heading=mix(heading,.286,down)
    }
    leg.target.lerp(target,weight)
    leg.pitch=mix(leg.pitch,pitch,weight)
    leg.yaw=mix(leg.yaw,heading,weight)
    leg.roll*=1-weight
    leg.toe*=1-weight
    return weight
  }
  // Grip centres on the live, moving rig. The basket and pair of oars
  // never need the wheel pose used by other vehicles.
  grip(m:Motion,side:number,origin:Vector3,rotation:Quaternion,aim:Aim){
    const grip=m.grips
    if(!grip||grip.weight<.001)return 0
    const point=side>0?grip.left:grip.right
    if(!point)return 0
    target.copy(point).sub(origin).applyQuaternion(inverse.copy(rotation).invert())
    if(m.transfer?.kind==='boat'&&m.transfer.seat<.18){
      const up=clamp((target.y-1.04)*.89-.189,-.55,.32)
      aim(side,target.x,target.y,target.z,grip.weight,up,1.28,-.49,side*.072,true)
      return grip.weight*.87
    }
    const row=m.model==='row',board=m.model==='surf'||m.model==='skate'
    const lift=row?-.094-.153*cos(m.oar??0)*(m.effort??0):board?-.186:-.246
    const heading=board?side*.72:row?side*(.217+.16*this.scoop):side*.043
    aim(side,target.x,target.y,target.z,grip.weight,lift,row?1.21:board?.61:1.51,board?-.557:-.89,heading,true)
    return board?0:grip.weight*(row?.91:.84)
  }
}
