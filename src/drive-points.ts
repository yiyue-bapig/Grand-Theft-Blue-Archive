import type {Car} from './motors-chassis'
import {abs,angle,cos,hypot,max,min,PI,sin} from './math'

type Award=(kind:string,score:number,label:string,value:number)=>void
type Pass={at:number,along:number,cool:number}
const circle=PI*2

/** Read fixed-step motion, never interpolate from the rendered vehicle.
 * Distance resets on recovery, transfer, grid placement or a missed step. */
export class DrivePoints{
  private car?:Car
  private x=0
  private z=0
  private bank=0
  private passAt=0
  private marks=new WeakMap<Car,Pass>()
  private close=0
  private margin=0
  private hit=0
  private distance=0
  private sent=0
  private slideLeft=0
  private free=0
  private fromX=0
  private fromZ=0
  private turns=0
  private lastRoll=0
  private flying=false
  private rollWait=0
  constructor(private award:Award,private slow:(ratio:number,secs:number)=>void){}
  clear(){
    this.car=undefined
    this.lastRoll=0
    this.distance=this.sent=this.slideLeft=this.free=this.turns=this.passAt=this.close=this.rollWait=this.hit=0
    this.flying=false
  }
  private pass(car:Car,cars:readonly Car[],t:number){
    if(t<this.passAt||car.speed<11.4||this.hit>0||!car.grounded)return
    this.passAt=t+.043
    const s=sin(car.yaw),c=cos(car.yaw)
    for(let i=0;i<cars.length;i++){
      const v=cars[i]
      if(v===car||!v.body.active||v.wear.wrecked||abs(v.pos.y-car.pos.y)>1.37)continue
      const dx=v.pos.x-car.pos.x,dz=v.pos.z-car.pos.z
      if(dx*dx+dz*dz>169)continue
      const along=s*dx+c*dz
      let mark=this.marks.get(v)
      if(!mark){mark={at:t,along,cool:0};this.marks.set(v,mark);continue}
      if(mark.along>0&&along<=0&&t-mark.at<.128&&t>mark.cool&&!this.close){
        const between=car.yaw-v.yaw
        const edge=abs(c*dx-s*dz)-car.body.hw-abs(cos(between))*v.body.hw-abs(sin(between))*v.body.hd
        const relative=car.speed-v.speed*cos(between)
        if(edge>.012&&edge<1.08&&relative>3.5&&mark.along-along<7.8){
          this.close=.205
          this.margin=edge
          mark.cool=t+5
        }
      }
      mark.along=along;mark.at=t
    }
  }
  private drift(end:boolean){
    const d=this.distance-this.sent
    if((d>=10||end&&d>=4)&&this.distance>=5.4){
      this.sent=this.distance
      const length=Math.round(this.distance)
      this.award('drift',min(240,Math.round(d*9)+24),'漂移 '+length+' 米',this.distance)
    }
    if(end)this.sent=this.distance=this.slideLeft=0
  }
  step(car:Car|undefined,cars:readonly Car[],dt:number,t:number){
    if(!car||car.wear.disabled||!car.body.active||car.righting||car.overturned){
      if(this.car)this.clear()
      return
    }
    const {x,z}=car.pos,step=hypot(x-this.x,z-this.z)
    if(this.car!==car||step>max(2,dt*72)){
      this.clear()
      this.x=x;this.z=z;this.bank=car.roll;this.car=car
      return
    }
    this.hit=max(0,this.hit-dt)
    if(car.hit&&car.impact>.8){
      this.hit=.34
      this.close=0
    }
    if(this.close>0){
      this.close=max(0,this.close-dt)
      if(!this.close){
        const tight=this.margin<.28
        this.award('near',tight?178:99,tight?'毫厘之间':'极速擦肩',this.margin)
        if(tight&&car.speed>24)this.slow(.63,.34)
      }
    }
    if(car.grounded&&!car.tumbling){
      this.pass(car,cars,t)
      if(!this.hit&&abs(car.speed)>6.45&&abs(car.driftAngle)>.145&&car.slide>.074){
        this.distance+=step
        this.slideLeft=.19
        this.drift(false)
      }else if(this.slideLeft>0&&(this.slideLeft-=dt)<=0)this.drift(true)
    }else if(this.slideLeft>0)this.drift(true)
    if(!car.grounded){
      if(!this.flying){this.flying=true;this.fromX=this.x;this.fromZ=this.z;this.free=0}
      const prev=this.free
      this.free+=dt
      if(prev<.44&&this.free>=.44&&abs(car.speed)>13&&!car.tumbling)this.slow(.48,.54)
    }else if(this.flying){
      const d=hypot(x-this.fromX,z-this.fromZ)
      if(this.free>=.215&&d>2.15&&!car.hit){
        const title=d>13?'长距离飞跃':'腾空'
        this.award('air',min(480,Math.round(54+this.free*82+d*5)),title+' '+d.toFixed(1)+' 米',d)
      }
      this.flying=false
    }
    if(car.tumbling){
      const delta=angle(car.roll-this.bank)
      this.turns+=delta
      this.lastRoll=t
      if(abs(this.turns)>PI*.74&&this.rollWait===0){
        this.rollWait=t
        this.slow(.45,.6)
      }
    }else if(this.lastRoll&&t-this.lastRoll<.18){
      const spins=Math.floor((abs(this.turns)+.35)/circle)
      if(spins>0&&car.grounded&&abs(car.roll)<.49)this.award('flip',270*min(spins,4),spins+' 圈翻转着陆',spins)
      this.lastRoll=this.turns=this.rollWait=0
    }
    this.x=x;this.z=z;this.bank=car.roll
  }
}
