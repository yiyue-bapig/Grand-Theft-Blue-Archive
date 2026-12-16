import type {FrameInput,Person} from './contracts'
import type {RideRig} from './rides-models'
import {makeSole,type Grips,type Grounding} from './locomotion'
import {abs,clamp,cos,damp,max,min,mix,PI,sat,sin,smooth,TAU,vec,type XZ} from './math'
import {dirt} from './automobile-models'

export type ExtraRide='moto'|'electric'|'food'|'cart'|'skate'|'jetski'|'surf'|'row'|'dirtbike'
interface Tune {
  name:string; water:boolean
  cruise:number; fast:number; start:number; brake:number; turn:number; bank:number
  radius:number; hw:number; hd:number; height:number; discs:XZ[]
}
const twoWheels:XZ[]=[[-.64,.27],[0,.325],[.64,.282]]
export const tunes:Record<ExtraRide,Tune>={
  moto:{name:'追风摩托车',water:false,cruise:15,fast:22,start:9.8,brake:16,turn:2.12,bank:-.57,
    radius:.294,hw:.244,hd:.93,height:1.16,discs:twoWheels},
  electric:{name:'青柠电动车',water:false,cruise:9.8,fast:14,start:6.3,brake:12,turn:2.36,bank:-.25,
    radius:.234,hw:.239,hd:.89,height:1.15,discs:twoWheels},
  food:{name:'小笼包三轮餐车',water:false,cruise:5.8,fast:8,start:3.75,brake:8.7,turn:1.42,bank:-.042,
    radius:.247,hw:.522,hd:1.22,height:1.46,discs:[[-.89,.55],[-.47,.55],[.10,.32],[.57,.29],[.94,.235]]},
  cart:{name:'下坡购物车',water:false,cruise:4,fast:6,start:4.6,brake:9.2,turn:2.45,bank:-.036,
    radius:.068,hw:.295,hd:.59,height:.963,discs:[[-.65,.24],[-.247,.329],[.18,.337],[.456,.27]]},
  skate:{name:'街头滑板',water:false,cruise:7.2,fast:10,start:4.95,brake:10.5,turn:2.68,bank:-.14,
    radius:.036,hw:.147,hd:.463,height:.139,discs:[[-.264,.217],[0,.287],[.264,.217]]},
  jetski:{name:'浪花水上摩托',water:true,cruise:12.2,fast:18,start:8.75,brake:11.2,turn:1.95,bank:-.36,
    radius:1,hw:.49,hd:1.397,height:.948,discs:[[-.924,.465],[-.39,.515],[.24,.525],[.785,.47],[1.13,.309]]},
  surf:{name:'逐浪水上滑板',water:true,cruise:7.75,fast:11,start:5.85,brake:8.8,turn:2.24,bank:-.22,
    radius:1,hw:.303,hd:1.017,height:.143,discs:[[-.63,.295],[0,.329],[.64,.283]]},
  row:{name:'双桨小木船',water:true,cruise:3.5,fast:5,start:2.85,brake:4.2,turn:1.08,bank:.072,
    radius:1,hw:.586,hd:1.492,height:.358,discs:[[-1.1,.355],[-.68,.545],[-.19,.609],[.38,.591],[.872,.48],[1.29,.21]]},
  dirtbike:{name:dirt.name,water:false,cruise:16.9,fast:dirt.top,start:11.5,brake:16.6,turn:2.326,bank:-.61,
    radius:.332,hw:.249,hd:1.041,height:1.252,discs:[[-.706,.286],[0,.344],[.706,.287]]}
}
export function extraRide(id?:string):id is ExtraRide{
  return !!id&&Object.hasOwn(tunes,id)
}

// The two watercraft and the tricycle use the same input axes, but keep
// their own throttle, resistance and steering response in simulation time.
const slow=(v:number,d:number)=>Math.sign(v)*max(0,abs(v)-d)
export class RideAction {
  readonly spec:Tune
  readonly board:boolean
  readonly bike:boolean
  readonly idleRoll:number
  private readonly soles:Grounding={contact:1,phase:0,run:0,move:0,turn:0,push:0,block:0,grade:0,stairs:0,feet:[makeSole(),makeSole()]}
  private readonly hands:Grips={kind:'touch',left:vec(),right:vec(),weight:1}
  private jump=0
  private length=0
  private spin=0
  private flip=0
  private shove=0
  private extra=false
  private lost=false
  private linking=0
  private previous=''
  private pedal=0
  private ready=0
  private thrust=0
  cruise=0
  serving=false
  hatch=0
  sitting=false
  seatMix=0
  stroke=0
  rowing=0
  kick=0
  landing=0
  lift=0
  rise=0
  twist=0
  deckFlip=0
  deckTurn=0
  deckPitch=0
  tuck=0
  grab=0
  trick=''
  chain=0
  result?:{name:string,points:number,chain:number}
  constructor(readonly id:ExtraRide){
    this.spec=id==='dirtbike'?{...tunes[id]}:tunes[id]
    this.board=id==='skate'||id==='surf'
    this.bike=id==='electric'||id==='moto'||id==='dirtbike'
    this.idleRoll=this.bike?.096:0
  }
  get airborne(){return this.length>0}
  get standing(){return this.board||this.id==='cart'&&!this.sitting}
  get boosting(){return this.thrust>0}
  get cooldown(){return this.ready}
  get cartSlope(){return this.id==='cart'&&this.sitting}
  reset(){
    this.length=this.jump=this.cruise=this.thrust=this.ready=this.hatch=this.seatMix=0
    this.lift=this.rise=this.twist=this.deckFlip=this.deckTurn=this.deckPitch=this.tuck=this.grab=0
    this.serving=this.sitting=this.lost=false
    this.chain=this.linking=this.kick=this.landing=this.rowing=this.pedal=0
    this.trick=this.previous=''
    this.result=undefined
  }
  crash(){
    this.cruise=this.linking=this.thrust=this.chain=0
    this.lost=true
    if(this.result)this.result.points=this.result.chain=0
  }
  // Y is edge-triggered. A second, well-timed press catches the board.
  special(speed:number,side:number,run:boolean,ctrl:boolean,headroom:number){
    const v=abs(speed)
    if(this.id==='cart'){
      if(this.sitting&&v>6.45)return '先刹车减速，再跳下推车'
      this.sitting=!this.sitting
      return this.sitting?'坐进车筐 · 松手靠坡度滑行':'回到车后 · 按前进推车'
    }
    if(this.id==='food'){
      if(v>.48)return '停稳餐车才能摆摊'
      this.serving=!this.serving
      return this.serving?'摊板已展开 · 起步自动收摊':'已收好摊板'
    }
    if(this.id==='electric'){
      if(this.cruise){this.cruise=0;return '已取消定速'}
      if(speed<1.8)return '向前骑行后再开启定速'
      this.cruise=speed
      return '已定速 · 刹车或后退取消'
    }
    if(this.airborne){
      if(this.id==='dirtbike'&&!this.extra&&this.jump/this.length<.812){
        this.extra=true
        this.trick='空中收车'
      }
      if(this.board&&!this.extra&&this.jump/this.length<.69){
        this.extra=true
        this.trick+=' + 抓板'
      }
      return ''
    }
    if(this.ready>0)return ''
    if(this.id==='jetski'||this.id==='row'){
      this.thrust=this.id==='row'?.625:1.37
      this.ready=this.id==='row'?1.46:4.25
      if(this.id==='row')this.stroke=0
      return ''
    }
    const dirt=this.id==='dirtbike'
    if(speed<(this.board?1.45:dirt?2.5:4.3))return '先向前加速，再起跳'
    this.length=this.board?.565+.132*sat(v/8):dirt?.764+.259*sat(v/24):.62+.19*sat(v/21)
    if(headroom<1.83+1.226*this.length**2){this.length=0;return '上方空间不足，请到开阔处起跳'}
    this.jump=0
    this.lost=this.extra=false
    this.spin=this.board&&run?(side||1):0
    this.shove=this.board&&ctrl?(side||1):0
    this.flip=this.board&&side&&!ctrl?side:0
    this.trick=dirt?'林道飞跃':!this.board?'越坡腾空':this.shove?'平转板':this.flip>0?'脚跟翻板':this.flip<0?'尖翻板':this.spin?'':'豚跳'
    if(this.spin)this.trick+=(this.trick?' + ':'')+'转体 360°'
    return ''
  }
  private flight(dt:number,speed:number,brake:boolean){
    this.landing=slow(this.landing,dt*4.7)
    this.ready=max(0,this.ready-dt)
    this.linking=max(0,this.linking-dt)
    if(!this.linking)this.chain=0
    if(!this.airborne)return
    const f=sat((this.jump+=dt)/this.length)
    const peak=sin(PI*f)
    const turn=TAU*smooth(.101,.905,f)
    this.rise=4.905*this.length*(1-2*f)
    this.lift=4.905*this.length**2*f*(1-f)
    this.tuck=peak
    this.twist=turn*this.spin
    this.deckTurn=turn*this.shove
    this.deckFlip=turn*this.flip
    this.deckPitch=-sin(TAU*f)*(this.board?.142:this.id==='dirtbike'?(this.extra?.103:.36):.22)
    this.grab=this.extra?peak:0
    if(brake||speed<.85)this.lost=true
    if(f<1)return
    this.jump=this.length=this.lift=this.rise=this.tuck=this.deckPitch=this.twist=this.deckFlip=this.deckTurn=this.grab=0
    this.ready=.177
    this.landing=this.id==='dirtbike'&&this.extra?.48:1
    if(!this.board)return
    this.chain=this.lost?0:min(8,this.chain+1)
    this.linking=this.lost?0:2.65
    const base=35+Math.round(speed*3)+70*abs(this.spin)+62*abs(this.flip)+48*abs(this.shove)+(this.extra?35:0)
    const points=this.lost?0:Math.round(base*(1+.19*(this.chain-1))*(this.previous===this.trick?.64:1))
    this.result={name:this.trick,points,chain:this.chain}
    this.previous=this.trick
  }
  // Once seated in a shopping cart the player can still lean and brake,
  // but only gravity and inertia can propel the cart.
  drive(v:number,pitch:number,gear:number,brake:boolean,input:FrameInput,dt:number){
    this.flight(dt,v,brake)
    const cfg=this.spec,id=this.id
    const cart=id==='cart',row=id==='row',jet=id==='jetski'
    if(this.serving&&(abs(v)>.55||gear))this.serving=false
    this.hatch=clamp(this.hatch+(this.serving?1:-1)*dt*3,0,1)
    this.seatMix=clamp(this.seatMix+(this.sitting?1:-1)*dt*2.95,0,1)
    if(brake||gear<0||input.slow)this.cruise=this.thrust=0
    this.thrust=max(0,this.thrust-dt)
    if(this.cartSlope)gear=0
    if(this.cruise&&!gear)gear=1
    if(this.thrust)gear=1
    const forward=gear>0&&!brake
    if(row){
      this.rowing=damp(this.rowing,gear&&!brake?Math.sign(gear):0,8,dt)
      this.stroke=(this.stroke+dt*(this.thrust?8.4:input.run?6:4.65)*abs(this.rowing))%TAU
    }
    if(id==='skate'){
      this.pedal=(this.pedal+dt*(input.run?8.6:6.15))%TAU
      this.kick=damp(this.kick,forward&&!this.airborne&&v<cfg.fast*.98?max(0,sin(this.pedal)):0,17,dt)
    }
    const limit=gear<0?min(2.25,cfg.fast*.28):this.thrust?(jet?22:6.2):
      this.cruise|| (input.slow?2.8:input.run?cfg.fast:cfg.cruise)
    const drag=row?.055:cfg.water?.069:cart?.008:id==='skate'?.012:.021
    const effort=this.thrust?1.85:row?.34+1.34*max(0,sin(this.stroke)):id==='skate'?.56+this.kick:.999
    if(this.airborne)return slow(v,.085*dt)
    if(brake||v*gear<-.015)v=slow(v,cfg.brake*dt*(brake?1:.79))
    else if(gear){
      const step=dt*(abs(v)>limit?3.2:cfg.start*effort*(1-.51*sat(abs(v)/limit)))
      v+=clamp(gear*limit-v,-step,step)
    }else v=slow(v,dt*((cart?.112:.257)+drag*v*v))
    if(!cfg.water&&!brake&&(cart||abs(v)>.23)){
      const fall=cart?9.6:id==='skate'?7.55:5.25
      v=clamp(v+dt*fall*sin(pitch),cart?-11:-2.72,cart?14:cfg.fast+.22)
    }
    return v
  }
  yawRate(speed:number){
    const v=abs(speed),s=this.spec
    const rate=s.water?.75+(s.turn-.75)*sat(v/3.8):
      min(s.turn,.47+v*.82)*(1-.38*sat((v-4)/max(4,s.fast-4)))
    return rate*(this.airborne?this.id==='dirtbike'&&this.extra?.396:.21:this.cartSlope?.53:1)
  }
  tilt(speed:number,angle:number){
    return this.spec.bank*angle*sat(abs(speed)/(this.id==='moto'||this.id==='dirtbike'?9:4.6))
  }
  oarTurn(s:number,steer:number){return s*(.36*sin(this.stroke)*this.rowing-.072)-steer*.101}
  oarRoll(s:number){return s*(.159+.192*cos(this.stroke)*this.rowing)}
  // World-space grip targets and sole contacts are fed to the existing
  // wrist and leg solvers, including on tilted decks and sloping pavement.
  pose(person:Person,rig:RideRig,speed:number,steer:number){
    const m=person.motion,q=rig.root.quaternion,p=rig.root.position
    // Carry the rig's actual stroke, board and suspension phase through
    // to the rider. A second oscillator would drift out of sync at idle.
    if(this.id==='row'){m.oar=this.stroke;m.effort=this.rowing}
    if(this.id==='cart')m.riderShift=this.seatMix
    if(this.id==='dirtbike')m.riderShift=rig.seat.y-.595
    if(this.board||this.bike)m.tuck=this.tuck
    const hands=this.hands,left=hands.left!,right=hands.right!
    hands.weight=1
    if(this.id==='dirtbike'){
      m.cycleStand=.42*this.tuck+.47*this.grab
      m.lookPitch=(m.lookPitch??0)+.14*this.tuck
      return
    }else if(this.board){
      const surf=this.id==='surf',t=this.tuck
      const lean=-1.037,turn=this.twist+lean
      const pitch=m.slope??0,roll=m.tilt??0
      m.state='crouch'
      m.seatWeight=0
      m.crouch=.274+.195*sat(abs(speed)/7)+.29*t+.239*this.landing
      m.yaw+=turn
      m.slope=pitch*cos(turn)-roll*sin(turn)
      m.tilt=roll*cos(turn)+pitch*sin(turn)
      m.look=.698+steer*.132
      m.stride=0
      const soles=m.grounding=this.soles
      const [l,r]=soles.feet
      const spread=surf?.251:.205
      l.x=spread;l.z=.046;l.y=.057*t
      r.x=-spread-.109*this.kick;r.z=-.049+.058*this.kick;r.y=.083*t-.093*this.kick
      const high=.993+steer*.104+.151*t
      left.set(.472,high,.142)
      right.set(-.465+.23*this.grab,.972-steer*.152-.445*this.grab,.191)
      left.applyAxisAngle(up,turn).applyQuaternion(q).add(person.pos)
      right.applyAxisAngle(up,turn).applyQuaternion(q).add(person.pos)
      hands.weight=.868
    }else if(this.id==='cart'){
      const sit=smooth(0,1,this.seatMix)
      m.seatWeight=sit
      m.state=sit>.55?'sit':abs(speed)>.08?'move':'idle'
      m.stride=abs(speed)*(1-sit)
      m.localZ=speed
      m.crouch=.26*sin(sit*PI)
      const z=mix(-.337,.44,sit),y=mix(.967,.782,sit)
      left.set(.19,y,z).applyQuaternion(q).add(p)
      right.set(-.19,y,z).applyQuaternion(q).add(p)
      hands.weight=1-.73*sin(sit*PI)
    }else if(this.id==='row'){
      // Follow the exact oarlocks and grip centres, including blade
      // feathering and the different arcs during a turn.
      for(let side=-1;side<=1;side+=2){
        const grip=side>0?left:right,roll=this.oarRoll(side),yaw=this.oarTurn(side,steer)
        const x=-side*.362*cos(roll)-.23*sin(roll)
        const y=-side*.362*sin(roll)+.23*cos(roll)
        grip.set(.576*side+x*cos(yaw),.408+y,.122-x*sin(yaw)).applyQuaternion(q).add(p)
      }
    }else return
    m.grips=hands
  }
}
const up=vec(0,1,0)
