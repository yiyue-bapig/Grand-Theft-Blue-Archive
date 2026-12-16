import {abs,clamp,cos,damp,half,hypot,max,min,mix,PI,sin,smooth,TAU,type Pt} from './math'

// Distance is ground-plan chainage on slopes, arc length in the vertical ring.
// The same frame moves the axle, the hoops, the striped deck and the camera.
// Lateral displacement is positive to the driver's right.
export class TrackFrame{
  x=0
  y=0
  z=0
  yaw=half
  pitch=0
  roll=0
  curvature=0
  at(side=0,lift=0,ahead=0):Pt{
    const s=sin(this.yaw),c=cos(this.yaw),p=sin(this.pitch),q=cos(this.pitch)
    const across=-side*cos(this.roll)-lift*sin(this.roll)
    const above=lift*cos(this.roll)-side*sin(this.roll)
    const along=above*p+ahead*q
    return [this.x+c*across+s*along,this.y+q*above-p*ahead,this.z-s*across+c*along]
  }
}
type Part='road'|'ring'|'wall'|'launch'|'gap'|'helix'|'deck'
export interface Strip{
  start:number
  end:number
  part:Part
  name:string
  read:(t:number,f:TrackFrame)=>TrackFrame
}
export interface Feature{
  at:number
  side:number
  kind:'coin'|'pad'|'mill'|'finish'
}
export const gravity=16.5,ringRadius=18.5
const rolling=.24
export const ringSpeed=Math.sqrt(5*gravity*ringRadius+2*rolling*PI*ringRadius)
export const width=5.4,deckWidth=3.5
export const deckSide=(t:number)=>3.15*sin(.95*t+.53)
export const spinnerAngle=(at:number,t:number)=>at*.317+t*(1.66+.22*sin(at))
export const spinnerY=3.28,spinnerRadius=4.06
export const skyGrid:Pt=[-76,.22,-64]
export const raceLimit=125,requiredMarks=2

export class Skyway{
  readonly strips:Strip[]=[]
  readonly features:Feature[]=[]
  readonly recover=[0]
  readonly loop:Strip
  readonly deck:Strip
  readonly helix:Strip
  length=0
  constructor(){
    const tip=new TrackFrame()
    ;[tip.x,tip.y,tip.z]=skyGrid
    const segment=(part:Part,name:string,length:number,read:Strip['read'])=>{
      const piece:Strip={start:this.length,end:this.length+length,part,name,read}
      this.strips.push(piece)
      this.length=piece.end
      read(1,tip)
      return piece
    }
    const road=(name:string,span:number,height:number,part:Part='road',turn=0,bank=0)=>{
      const {x,y,z,yaw}=tip,k=turn/span
      return segment(part,name,span,(t,f)=>{
        const a=yaw+turn*t
        f.x=x+(k?(cos(yaw)-cos(a))/k:sin(yaw)*t*span)
        f.z=z+(k?(sin(a)-sin(yaw))/k:cos(yaw)*t*span)
        const ramp=part==='launch'
        f.y=part==='gap'?height:mix(y,height,ramp?t*t:t*t*(3-2*t))
        f.yaw=a
        f.pitch=part==='gap'?0:-Math.atan((height-y)*(ramp?2*t:6*t*(1-t))/span)
        f.roll=bank*smooth(0,.24,t)*smooth(1,.76,t)
        f.curvature=-k
        return f
      })
    }
    const turn=(name:string,r:number,y:number,angle:number,bank:number,part:Part='road')=>
      road(name,r*abs(angle),y,part,angle,bank)
    const mark=(at:number,side:number,kind:Feature['kind']='coin')=>this.features.push({at:this.length+at,side,kind})
    const save=(offset=0)=>this.recover.push(this.length+offset)
    mark(38,0,'pad')
    mark(67,0,'pad')
    road('山海大道起飞线',94,26)
    const {x,y,z}=tip
    this.loop=segment('ring','凌云巨环',TAU*ringRadius,(t,f)=>{
      const a=TAU*t
      f.x=x+ringRadius*sin(a)
      f.y=y+ringRadius*(1-cos(a))
      f.z=z;f.pitch=-a;f.roll=0;f.curvature=0;f.yaw=half
      return f
    })
    save(5)
    mark(38,2.85)
    mark(96,-2.65)
    mark(126,-1.8,'pad')
    road('飞瀑空廊',155,57)
    turn('东岸壁走',53,57,-PI,1.16,'wall')
    save()
    road('南院上空',10,56)
    turn('星桥左弯',32,54,half,-.58)
    turn('离岛右弯',30,52,-PI/4,.51)
    road('跨岛跳台',16,54,'launch')
    road('越过水道',36,49,'gap')
    road('竹林落地区',43,49)
    turn('南湾弯道',34,43,-PI/4,.61)
    save()
    mark(13,0,'pad')
    road('云梯入口',25,40)
    this.helix=turn('竹林高空螺旋',39,68,-TAU,.81,'helix')
    save()
    road('横移桥前',62,61)
    this.deck=road('横移浮桥',26,61,'deck')
    road('西滩连廊',21,58)
    save()
    mark(28,-2.05,'mill')
    mark(28,2.95)
    mark(78,2.05,'mill')
    mark(78,-2.95)
    road('南埠双风轮',88,40)
    turn('西渡口高架',42,36,-half,.88)
    save()
    mark(28,0,'pad')
    road('西湖冲刺',56,34)
    road('木桥起跳',15,36,'launch')
    road('飞越西渡口',34,31,'gap')
    road('西岸落地区',48,31)
    save()
    mark(36,-2.05,'mill')
    mark(36,2.95)
    mark(73,-2.75)
    road('梅花园北风轮',86,32)
    turn('茶园最后弯',41,36,-half,.76,'wall')
    mark(16,0,'pad')
    mark(41,2.6)
    road('西岭天桥',52,39)
    turn('西市归航',36,36,-half,.62)
    road('终点直线',51,29)
    mark(-6,0,'finish')
    this.features.sort((a,b)=>a.at-b.at)
  }
  find(distance:number){
    return this.strips.find(s=>distance<s.end)??this.strips[this.strips.length-1]
  }
  sample(distance:number,f=new TrackFrame()){
    const strip=this.find(distance)
    return strip.read(clamp((distance-strip.start)/(strip.end-strip.start),0,1),f)
  }
}

export type Pilot={gas:number;turn:number;brake:boolean;nitro:number}
export type SkyEvent='pad'|'coin'|'mill'|'clean'|'ring'|'landing'|'wall'|'deck'|'helix'|'fall'|'respawn'|'rim'
type Air={y:number;vy:number;start:number;end:number;takeoff:number}
type Fall={age:number;vx:number;vy:number;vz:number;spin:number}
export class SkyDrive {
  distance=0
  side=0
  lateral=0
  speed=0
  time=0
  penalty=0
  falls=0
  marks=0
  hits=0
  points=0
  jumps=0
  loops=0
  normal=gravity
  minNormal=Infinity
  boost=0
  private lock=0
  private pass=new Set<Feature|Strip>()
  private lastSave=0
  private air?:Air
  private fall?:Fall
  readonly frame=new TrackFrame()
  private ahead=new TrackFrame()
  readonly position:Pt=[...skyGrid]
  readonly velocity:Pt=[0,0,0]
  get flying(){return !!this.air||!!this.fall}
  get falling(){return !!this.fall}
  get done(){return this.distance>=this.course.length-6&&!this.fall&&!this.air}
  get elapsed(){return this.time+this.penalty}
  get timeout(){return this.elapsed>=raceLimit}
  get result(){
    const score=max(1,Math.round(this.points+max(0,88-this.elapsed)*17-this.hits*42-this.falls*115))
    const stars=this.marks<requiredMarks?0:this.marks>=5&&this.elapsed<=73&&this.falls<=1&&this.hits<=1?3:this.marks>=3&&this.elapsed<=96?2:1
    return {score,stars}
  }
  get strip(){return this.course.find(this.distance)}
  has(mark:Feature){return this.pass.has(mark)}
  constructor(readonly course:Skyway,private emit:(event:SkyEvent,points:number,value:number)=>void=()=>{}){
    this.course.sample(0,this.frame)
    this.position[1]+=.04
  }
  private award(owner:Feature|Strip,event:SkyEvent,points:number,value=0){
    if(this.pass.has(owner))return
    this.pass.add(owner);this.points+=points
    if(event==='coin')this.marks++
    if(event==='landing')this.jumps++
    if(event==='ring')this.loops++
    this.emit(event,points,value)
  }
  private drop(){
    if(this.fall)return
    const [vx,vy,vz]=this.velocity
    this.fall={age:0,vx,vy,vz,spin:this.strip.part==='ring'?-1.9:1.1}
    this.air=undefined
    this.boost=0
    this.emit('fall',0,this.distance)
  }
  reset(){
    this.distance=this.lastSave
    this.penalty+=3
    this.falls++
    this.side=this.lateral=this.speed=this.boost=this.lock=0
    this.air=this.fall=undefined
    this.normal=gravity
    this.course.sample(this.distance,this.frame)
    this.writePosition(1)
    this.velocity.fill(0)
    this.emit('respawn',0,this.distance)
  }
  private writePosition(dt:number){
    const f=this.frame,point=f.at(this.side,.04)
    for(let i=0;i<3;i++){
      this.velocity[i]=(point[i]-this.position[i])/dt
      this.position[i]=point[i]
    }
  }
  private rotor(mark:Feature){
    const a=spinnerAngle(mark.at,this.time)
    // The three arms sweep in the transverse plane. Test the capsule of
    // each blade against the body throughout the full bumper-to-bumper pass.
    for(let j=0;j<3;j++){
      const angle=a+j*TAU/3,dx=sin(angle),dy=cos(angle)
      const u=this.side-mark.side,v=.75-spinnerY
      const d=clamp(dx*u+dy*v,0,spinnerRadius)
      if(hypot(u-d*dx,v-d*dy)<1.16)return true
    }
    return false
  }
  private gates(previous:number){
    for(const m of this.course.features){
      const d=this.distance-m.at
      if(m.kind==='pad'){
        if(abs(d)<7.5&&abs(m.side-this.side)<2.25){
          this.boost=max(this.boost,.59)
          this.award(m,'pad',55)
        }
      }else if(m.kind==='mill'&&!this.pass.has(m)){
        if(abs(d)<2.14&&this.rotor(m)){
          this.hits++;this.penalty+=2
          this.speed*=.46
          this.lateral=-Math.sign(m.side)*4
          this.award(m,'mill',0)
        }else if(d>=2.14)this.award(m,'clean',125)
      }else if(m.kind==='coin'&&m.at>previous&&d>=0&&abs(m.side-this.side)<1.54){
        this.award(m,'coin',165)
      }
    }
  }
  step(dt:number,input:Pilot){
    if(this.done||this.timeout||dt<=0)return
    this.time+=dt
    if(this.fall){
      const fall=this.fall,p=this.position,v=this.velocity
      fall.age+=dt
      p[0]+=fall.vx*dt;p[2]+=fall.vz*dt
      p[1]+=fall.vy*dt-.5*gravity*dt*dt
      fall.vy-=gravity*dt
      v[0]=fall.vx;v[1]=fall.vy;v[2]=fall.vz
      this.frame.pitch+=fall.spin*dt
      if(fall.age>.82||p[1]<1||abs(p[0])>253||abs(p[2])>224)this.reset()
      return
    }
    const f=this.frame,old=this.distance,strip=this.strip
    this.lock=max(0,this.lock-dt)
    this.boost=max(0,this.boost-dt)
    const ring=strip.part==='ring',deck=strip.part==='deck'
    const force=clamp(input.gas,0,1),brake=input.brake||input.gas<0
    if(this.air)this.distance+=this.speed*dt
    else if(ring){
      // With the clutch open, kinetic energy pays for the height gained
      // and rolling losses. A true loss of normal force releases the tyres.
      const loss=rolling+(brake?22:0)
      const ds=max(0,this.speed*dt-.5*(loss-gravity*sin(f.pitch))*dt*dt)
      this.distance+=ds
      this.course.sample(this.distance,this.ahead)
      const v2=this.speed**2-2*gravity*(this.ahead.y-f.y)-2*loss*ds
      this.normal=v2/ringRadius+gravity*cos(this.ahead.pitch)
      this.minNormal=min(this.minNormal,this.normal)
      if(v2<=0||this.normal<=0){this.drop();return}
      this.speed=Math.sqrt(v2)
    }else{
      const motor=brake?-22:force*14.6+input.nitro*12+(this.boost>0?23:0)
      const acceleration=motor+gravity*sin(f.pitch)-1.07-.0097*this.speed**2
      this.speed=clamp(this.speed+acceleration*dt,0,46)
      this.normal=gravity*cos(f.pitch)
      this.distance+=this.speed*dt*cos(f.pitch)/max(.8,1-this.side*f.curvature*cos(f.roll))
    }
    const next=this.strip
    const rate=this.speed*this.speed*f.curvature*cos(f.roll)-gravity*sin(f.roll)
    const wish=input.turn*min(9,this.speed*.95)-this.side*.36-clamp(rate*.064,-1.4,1.4)
    this.lateral=damp(this.lateral,wish,this.air?1.92:7.2,dt)
    this.side+=this.lateral*dt
    if(deck)this.side+=deckSide(this.time)-deckSide(this.time-dt)
    if(next.part==='deck'){
      if(abs(this.side-deckSide(this.time))>deckWidth-.67){this.drop();return}
    }else if(abs(this.side)>width-1){
      if(this.air){this.drop();return}
      this.side=clamp(this.side,1-width,width-1)
      if(this.lock===0){
        this.hits++
        this.speed*=.86
        this.lateral*=-.45
        this.lock=.6
        this.emit('rim',0,this.side)
      }
    }
    if(strip.part==='launch'&&next.part==='gap'){
      const end=strip.read(1,this.ahead)
      const vy=-this.speed*sin(end.pitch)
      this.speed*=cos(end.pitch)
      const carry=(this.distance-next.start)/(this.speed||1)
      this.air={start:next.start,end:next.end,y:end.y,vy,takeoff:this.time-carry}
    }
    this.course.sample(this.distance,f)
    if(this.air){
      const a=this.air,age=this.time-a.takeoff
      const y=a.y+a.vy*age-.5*gravity*age*age
      const vy=a.vy-gravity*age
      if(y<=f.y&&vy<0){
        if(this.distance<a.end||next.part!=='road'){this.drop();return}
        this.speed*=.94
        this.award(this.course.find(a.start),'landing',280,this.distance-a.start)
        this.air=undefined
      }else{
        f.y=y;f.pitch=-Math.atan2(vy,this.speed)
      }
    }
    this.writePosition(dt)
    this.gates(old)
    if(strip!==next){
      if(next.part==='ring')this.minNormal=Infinity
      if(ring)this.award(strip,'ring',480,this.minNormal)
      if(deck)this.award(strip,'deck',230)
      if(strip.part==='wall'||strip.part==='helix')this.award(strip,strip.part,215)
    }
    if(!this.air)for(const s of this.course.recover)if(s<=this.distance&&s>this.lastSave)this.lastSave=s
  }
}
