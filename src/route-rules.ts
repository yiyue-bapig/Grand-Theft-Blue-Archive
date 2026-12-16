import type {PerspectiveCamera} from 'three'
import type {Checkpoint,RunView,ShotView,TravelKind} from './challenges'
import type {DriverView} from './contracts'
import type {Car} from './motors-chassis'
import {abs,angle,atan2,clamp,cos,hypot,max,min,sat,sin,vec} from './math'

export const driftMinimum=15
export const parkingSeconds=1
export const parkingSpan=(kind:TravelKind)=>kind==='mini'?3.29:3.65

// Project the actual landmark through the live lens, including roll and zoom.
// A target behind the player only provides a turn direction, never a match.
const eye=vec(),clip=vec()
export function frameShot(camera:PerspectiveCamera,mark:Checkpoint):ShotView{
  camera.updateMatrixWorld()
  eye.fromArray(mark.subject!).applyMatrix4(camera.matrixWorldInverse)
  clip.copy(eye).applyMatrix4(camera.projectionMatrix)
  const behind=eye.z>-.06
  const x=behind?(eye.x<0?-1:1):clamp(clip.x,-1,1)
  const y=behind?0:clamp(clip.y,-1,1)
  const dx=x*min(1.8,max(.83,camera.aspect))
  const miss=hypot(dx,y)/.46
  const framed=!behind&&miss<=1
  const turn=abs(dx)>abs(y)?x<0?'向左转':'向右转':y<0?'向下看':'向上看'
  return {x,y,turn,framed,quality:framed?Math.round(100-42*miss*miss):0}
}

// Session-local only. Cancelling or restarting discards intermediate scores,
// previous velocities, and all partial holds without overwriting a best run.
export class RouteRules{
  private chain=0
  private grace=0
  private furthest=0
  private hold=0
  private backing=0
  private lastYaw=0
  private lastSpeed=0
  private riding:DriverView|null=null
  private spin=0
  private pitch=0
  private refill=0
  private readonly drops:number
  private signed=0
  private score=0
  private integrity=100
  constructor(private r:RunView){
    this.drops=r.course.points.filter(p=>!p.through).length
  }
  private meter(label:string,detail:string,fraction:number,warning=false){
    this.r.meter={label,detail,fraction:sat(fraction),warning}
  }
  private get remaining(){
    const meal=this.r.course.rule==='meal'
    return max(0,100-(this.r.elapsed-this.refill)*(meal?1.62:2.05))
  }
  get isBroken(){return this.integrity<=0}
  get driftFailed(){return this.r.course.rule==='drift'&&Math.round(this.score)<driftMinimum}
  resetMotion(){this.riding=null;this.r.bay=undefined;this.hold=this.chain=this.grace=0}
  drift(dt:number,ride:DriverView,handbrake:string){
    const r=this.r,c=r.course,car=ride as Car
    const [x,,z]=r.index?c.points[r.index-1].pos:c.start
    const dx=r.target.pos[0]-x,dz=r.target.pos[2]-z,length=hypot(dx,dz)||1
    const u=car.pos.x-x,v=car.pos.z-z
    const along=clamp((u*dx+v*dz)/length,0,length)
    const side=abs(u*dz-v*dx)/length
    // Only new forward metres on the current leg count. Donuts, backing
    // up, shortcutting across the corner or recovering can't farm points.
    const advance=clamp(along-this.furthest,0,dt*35)
    this.furthest=max(this.furthest,along)
    const roll=abs(car.vel.x*cos(car.yaw)-car.vel.z*sin(car.yaw))
    const slip=atan2(roll,max(.1,car.speed))
    const sliding=advance>0&&car.grounded&&side<5.1&&car.speed>4.4&&
      slip>.087&&slip<1.18&&car.slide>.095&&car.impact<1
    if(car.impact>=1.8||side>5.1)this.chain=this.grace=0
    if(sliding){
      this.grace=1.75
      this.chain=min(1.5,this.chain+advance*.075)
      this.score+=advance*(9+min(.78,slip)*25)*(1+this.chain)
    }else{
      this.grace=max(0,this.grace-dt)
      if(this.grace===0)this.chain=0
    }
    const points=Math.round(this.score)
    this.meter(points+' 分　×'+(1+this.chain).toFixed(1),sliding?'侧滑 '+Math.round(slip*180/Math.PI)+'°':
      points<driftMinimum?'达标 '+driftMinimum+' 分':points<c.gold?'三星 '+c.gold+' 分':'已达三星',this.score/c.gold)
    if(!sliding&&points<driftMinimum)r.hint='带速转向，点按 '+handbrake+' 甩尾'
    if(sliding)r.hint='漂移中，松手刹回正'
  }
  parking(dt:number,ride:DriverView,brake:string,reverse:string){
    const r=this.r,p=r.target.parking!,dx=ride.pos.x-r.target.pos[0],dz=ride.pos.z-r.target.pos[2]
    const side=dx*cos(p.yaw)-dz*sin(p.yaw),along=dx*sin(p.yaw)+dz*cos(p.yaw)
    const turn=angle(p.yaw-ride.yaw)
    // Check the projected corners, not only the centre of the vehicle.
    // The box is drawn in decal units by the parking fragment shader.
    const aligned=abs(turn)<=17*Math.PI/180,span=parkingSpan(r.course.vehicle)
    const hw=ride.body?.hw??.9,hd=ride.body?.hd??2.17,ca=abs(cos(turn)),sa=abs(sin(turn))
    const sideRoom=span*.53*.96-hw*ca-hd*sa
    const endRoom=span*.93*.96-hd*ca-hw*sa
    const centered=abs(side)<=sideRoom&&abs(along)<=endRoom
    if(ride.speed<-.25&&abs(along)<5&&abs(side)<2.7&&abs(turn)<.7)this.backing-=ride.speed*dt
    else if(ride.speed>.35&&!centered)this.backing=0
    const reversed=!p.reverse||this.backing>1.25
    const stopped=hypot((ride as Car).vel.x,(ride as Car).vel.z)<.32
    const inside=centered&&aligned&&reversed&&abs(ride.pos.y-r.target.pos[1])<.7
    r.bay={side,forward:along,turn,aligned:inside}
    this.hold=inside&&stopped?this.hold+dt:0
    const arrival=p.reverse?'按 '+reverse+' 倒车，车头朝箭头':'前进，车头朝箭头'
    r.hint=r.distance>5?arrival:!reversed?'需倒车入位，请前移再倒车':
      !aligned?'车头向'+(turn>0?'左':'右')+'调 '+Math.round(abs(turn)*180/Math.PI)+'°':
      abs(side)>sideRoom?'车身向'+(side>0?'右':'左')+'移 '+abs(side).toFixed(1)+' 米':
      !centered?(along>0?'倒车':'前进')+' '+abs(along).toFixed(1)+' 米':!stopped?'按 '+brake+' 停稳':'保持静止'
    const note=r.distance>5?'停稳 1 秒':inside?'居中 · '+this.hold.toFixed(1)+' 秒':
      '车头偏差 '+Math.round(abs(turn)*180/Math.PI)+'°'
    this.meter(p.reverse?'倒车入位':'前进停车',note,this.hold/parkingSeconds)
    return this.hold+1e-7>=parkingSeconds
  }
  // An underdamped two-axis load on the cycle rack. Sideways acceleration
  // depends on both speed and steering. Sudden stops add an impulse to the
  // load even if the bicycle is wedged against a solid for a single tick.
  private porcelain(dt:number,ride:DriverView){
    const r=this.r
    const same=this.riding===ride
    const turn=same?angle(ride.yaw-this.lastYaw)/dt:0
    const change=same?this.lastSpeed-ride.speed:0
    this.lastYaw=ride.yaw;this.lastSpeed=ride.speed;this.riding=ride
    const lateral=clamp(turn*ride.speed,-24,24)
    const brake=clamp(change/dt,-16,24)
    let roll=r.sway??0,tilt=r.tilt??0
    this.spin+=dt*(.047*lateral*80-roll*80-this.spin*9.4)
    this.pitch+=dt*(.027*brake*86-tilt*86-this.pitch*9.1)
    roll=r.sway=clamp(roll+this.spin*dt,-1,1)
    tilt=r.tilt=clamp(tilt+this.pitch*dt,-.87,.87)
    const swing=hypot(roll,tilt)
    const damage=max(0,swing-.34)*dt*42+max(0,abs(change)-.44)*4.8
    this.integrity=max(0,this.integrity-damage)
    this.meter('完好度 '+Math.ceil(this.integrity)+'%',swing>.34?'摇晃过大，先滑行':'摇晃 '+Math.round(min(1,swing)*100)+'%',this.integrity/100,swing>.34||this.integrity<35)
  }
  cargo(dt:number,ride:DriverView|null){
    const r=this.r,rule=r.course.rule
    if(rule==='porcelain'&&ride)this.porcelain(dt,ride)
    else if(rule==='ice'||rule==='meal'){
      const remaining=this.remaining,ice=rule==='ice'
      this.meter((ice?'冰量 ':'热度 ')+Math.ceil(remaining)+'%',this.signed+' / '+this.drops+' 已签收',remaining/100,remaining<35)
    }else if(rule==='tea')this.meter('鲜茶已送达',this.signed+' / '+this.drops+' 站',this.signed/this.drops)
  }
  get speedLimit(){return this.r.course.rule==='ice'?2.4:this.r.course.rule==='porcelain'?1.65:Infinity}
  frame(camera:PerspectiveCamera,here:boolean){
    const r=this.r,shot=r.shot=here?frameShot(camera,r.target):undefined
    this.meter(this.score+' 分',shot?.framed?'构图 '+shot.quality+' 分':here?'调整镜头':'前往取景圈',shot?shot.quality/100:this.score/(r.course.points.length*100))
    return shot
  }
  pass(){
    const {course,target,elapsed,shot}=this.r
    this.hold=this.backing=this.furthest=0
    this.r.bay=undefined
    if(course.rule==='photo'&&shot){
      this.score+=shot.quality
      this.r.shot=undefined
    }
    if(course.kind==='delivery'&&!target.through){
      this.signed++
      if(course.rule==='ice'||course.rule==='meal'){
        this.score+=this.remaining*10/this.drops
        if(course.rule==='ice')this.refill=elapsed
      }
    }
  }
  result(){
    const {course,elapsed}=this.r
    switch(course.rule){
      case 'porcelain':return {
        value:Math.round(this.integrity*8+max(0,200-max(0,elapsed-18)*6)),
        text:'青瓷已签收　完好度 '+Math.ceil(this.integrity)+'%'
      }
      case 'meal':case 'ice':return {value:Math.round(this.score),text:'已送达 '+this.signed+' 站　平均'+(course.rule==='ice'?'冰量':'热度')+' '+Math.round(this.score/10)+'%'}
      case 'drift':return {value:Math.round(this.score),text:'已完成漂移赛段'}
      case 'photo':return {value:this.score,text:'已拍摄 '+course.points.length+' 张　平均 '+Math.round(this.score/course.points.length)+' 分'}
      case 'parking':return {value:Math.round(elapsed*100)/100,text:'已准确停入 '+course.points.length+' 个车位'}
      default:return {value:Math.round(elapsed*100)/100,text:course.kind==='delivery'?'包裹已全部签收':course.kind==='race'?'已冲过终点':'已走完全部打卡点'}
    }
  }
}
