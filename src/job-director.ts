import type {City} from './city'
import type {Kisaki} from './kisaki'
import type {DriverView,GameCue} from './contracts'
import type {Walker} from './walker'
import type {Hud} from './hud'
import type {Input} from './inputs'
import {courseUnit,hasReplay,type Bulletin,type Checkpoint,type Course,type RunView,type Records,type Finish} from './challenges'
import {clamp,vec,type Pt} from './math'
import {stations} from './districts'
import {load,store} from './options'
import {routes} from './job-routes'
import {extraRoutes} from './route-library'
import {RouteRules,driftMinimum} from './route-rules'
import {grantTickets} from './leisure-records'
import {CourseMarkers} from './job-markers'
import {BestLap} from './job-ghost'

const ledger='campus-marks'
const markDistance=(p:{x:number;y:number;z:number},[x,y,z]:Pt)=>Math.hypot(x-p.x,y-p.y,z-p.z)
const names={foot:'步行',mini:'糖果小车',sedan:'巡游轿车',cycle:'自行车',boat:'游船'}
const advice=(r:RunView)=>{
  if(r.target.tip)return r.target.tip
  if(r.target.airborne)return '在门前两米起跳，腾空通过'
  if(r.course.rule==='photo')return '到金圈内对准地标'
  if(r.target.through)return '穿过路标，无需交件'
  if(r.index===r.course.points.length-1)return r.course.kind==='race'?'穿过方格旗冲线':'最后一个打卡点'
  if(r.course.kind==='trail')return '徒步穿过标记'
  const [x,,z]=r.target.pos,[ax,,az]=r.index?r.course.points[r.index-1].pos:r.course.start
  const [bx,,bz]=r.course.points[r.index+1].pos
  const a=Math.atan2(x-ax,z-az),b=Math.atan2(bx-x,bz-z)
  const turn=Math.atan2(Math.sin(b-a),Math.cos(b-a))
  if(Math.abs(turn)>.19)return (Math.abs(turn)>.85?'减速，':'')+(turn<0?'前方右转':'前方左转')
  return r.course.id==='avenue'?'直行 · 可用氮气':'沿赛道前进'
}
// Test the swept segment, not just the end position, at speed. A gate on a
// balcony can only be collected on that floor. Teleporting never sweeps gates.
function crossed(a:{x:number;y:number;z:number},b:typeof a,gate:Checkpoint,foot:boolean){
  const [x,y,z]=gate.pos,dx=b.x-a.x,dz=b.z-a.z
  const len=dx*dx+dz*dz
  const t=len>0&&len<9?clamp(((x-a.x)*dx+(z-a.z)*dz)/len,0,1):1
  return Math.abs(a.y+(b.y-a.y)*t-y)<(foot?1.35:2.07)&&
    Math.hypot(a.x+dx*t-x,a.z+dz*t-z)<=gate.radius
}

export class JobDirector{
  // Keep the original circuit directory addressable independently of routes
  // which require additional controls (themed deliveries, slaloms, camera).
  readonly courses:Course[]
  readonly allCourses:Course[]
  readonly records:Records=Object.create(null)
  readonly markers:CourseMarkers
  readonly ghost:BestLap
  private splits:number[]=[]
  private readonly from=vec()
  private rules!:RouteRules
  run:RunView|null=null
  prompt=''
  constructor(private city:City,private hud:Hud,private cue:GameCue,actor?:Kisaki){
    this.courses=routes(city)
    this.allCourses=[...this.courses,...extraRoutes(city)]
    this.markers=new CourseMarkers(city,actor)
    this.ghost=new BestLap(city)
    const saved=load(ledger)
    for(const job of [...this.allCourses,...stations]){
      const record=saved?.[job.id]
      if(!record||![record.value,record.stars,record.count].every(Number.isFinite)||record.count<1||
        record.value<0||record.stars<0||record.stars>3)continue
      this.records[job.id]={value:record.value,stars:record.stars,count:record.count}
      if('points' in job&&Array.isArray(record.splits)&&record.splits.length===job.points.length&&record.splits.every(Number.isFinite))
        this.records[job.id].splits=record.splits
    }
    hud.jobs=():Bulletin=>({courses:this.allCourses,games:stations,records:this.records,run:this.run})
  }
  record(id:string,value:number,stars:number,unit:Finish['unit']){
    if(!Number.isFinite(value)||!Number.isFinite(stars)||stars<1)return false
    const previous=this.records[id]
    const better=!previous||(unit==='time'?value<previous.value:value>previous.value)
    this.records[id]={value:better?value:previous.value,stars:Math.max(previous?.stars||0,stars),count:1+(previous?.count??0),
      splits:unit==='time'&&better?this.splits.slice():previous?.splits}
    store(ledger,this.records)
    if(stations.some(a=>a.id===id)&&grantTickets(1))this.hud.notify('小游戏完成　校园券 +1',1350)
    return better
  }
  begin(course:Course){
    this.splits=[]
    if(hasReplay(course))this.ghost.begin(course)
    const pickup=course.kind==='delivery'
    const target=pickup?{pos:course.start,label:'领取'+(course.cargo||'包裹'),radius:2.5}:course.points[0]
    this.run={course,target,phase:pickup?'pickup':'ready',elapsed:0,index:0,
      countdown:pickup?0:3,distance:markDistance(this.from.fromArray(course.start),target.pos),
      best:this.records[course.id]?.value,
      hint:pickup?'取件后开始计时':this.raceTrack(course)?'与个人最佳同场':'准备出发',carrying:false}
    this.rules=new RouteRules(this.run)
    this.prompt=''
    this.cue(pickup?'play:flip':'play:count')
  }
  private raceTrack(c:Course){return hasReplay(c)&&this.ghost.hasGhost&&this.hud.opt.ghost}
  stop(){
    if(this.run?.course.kind==='race')this.ghost.cancel()
    this.prompt=''
    this.run=null
  }
  get race(){return this.run?.course.kind==='race'}
  get held(){return this.run?.phase==='ready'}
  vehicleLost(){
    if(!this.run||this.run.phase==='failed')return
    this.ghost.cancel()
    this.fail('任务车辆损毁')
  }
  private fail(reason:string){
    const r=this.run!
    this.prompt=''
    r.phase='failed'
    r.carrying=false
    r.meter={label:reason,detail:'未达标',fraction:0,warning:true}
    r.hint='按 Esc 打开任务，重试或放弃'
    this.hud.notify(reason+'　'+r.hint,3200)
    this.cue('play:miss')
  }
  // The normal interaction key and the free-camera shutter share the same
  // position and composition requirements. Only the latter exports a PNG.
  shutter(w:Walker,ride:DriverView|null){
    const r=this.run
    if(!r||r.phase!=='run'||r.course.rule!=='photo'||ride||!w.grounded||
      markDistance(w.pos,r.target.pos)>r.target.radius||Math.abs(w.pos.y-r.target.pos[1])>1.05)return false
    const shot=this.rules.frame(this.city.studio.camera,true)
    if(!shot?.framed)return false
    if(r.index+1<r.course.points.length)this.hud.notify(r.target.label+'　'+shot.quality+' 分',1280)
    this.prompt=''
    this.pass()
    return true
  }
  // Delivery uses the interaction key. Car boost is independent of it.
  step(dt:number,input:Input,w:Walker,ride:DriverView|null,free:boolean){
    this.prompt=''
    const r=this.run
    if(!r||r.phase==='failed')return false
    const c=r.course,pt=ride?.pos??w.pos
    r.distance=markDistance(pt,r.target.pos)
    if(r.phase==='ready'){
      const prev=Math.ceil(r.countdown)
      r.countdown=Math.max(0,r.countdown-dt)
      this.from.copy(pt)
      if(r.countdown<1e-6){
        r.phase='run';r.countdown=0;r.hint=advice(r)
        if(hasReplay(c))this.ghost.record(0,ride)
        this.cue('play:start')
      }else if(prev!==Math.ceil(r.countdown))this.cue('play:count')
      return true
    }
    if(r.phase!=='pickup')r.elapsed+=dt
    if(hasReplay(c))this.ghost.record(r.elapsed,ride)
    const match=c.vehicle==='foot'?!ride:ride?.kind===c.vehicle
    if(!match){
      this.from.copy(pt)
      this.rules.resetMotion()
      r.shot=undefined
      r.hint=c.vehicle==='foot'?'请下车，徒步通过打卡点':'请换回'+names[c.vehicle]
      return false
    }
    if(c.kind==='delivery'){
      const here=r.distance<r.target.radius&&Math.abs(pt.y-r.target.pos[1])<1.25
      if(r.carrying){
        this.rules.cargo(dt,ride)
        if(this.rules.isBroken){this.fail('青瓷破损');return false}
        if(r.target.through){
          r.hint=advice(r)
          if(crossed(this.from,pt,r.target,!ride))this.pass()
          this.from.copy(pt)
          return false
        }
      }
      this.from.copy(pt)
      const tooFast=!!ride&&Math.abs(ride.speed)>this.rules.speedLimit
      r.hint=here&&tooFast?'先减速到 '+Math.floor(this.rules.speedLimit*3.6)+' km/h 以下':
        r.carrying?(here?'按 '+input.label('KeyE')+' 签收':'运送'+c.cargo):'取件后开始计时'
      if(here&&free&&!tooFast&&(w.grounded||ride)){
        this.prompt=(r.carrying?'交付':'领取')+(c.cargo||'包裹')
        if(input.tap('KeyE')){
          this.prompt=''
          this.cue('play:flip')
          if(!r.carrying){
            r.carrying=true
            r.phase='drop'
            r.target=c.points[0]
            r.distance=markDistance(pt,r.target.pos)
            r.hint='送至 '+r.target.label
            this.hud.notify('已取件　'+(r.target.through?'途经 '+r.target.label:r.target.label+' 等待签收'),1450)
          }else this.pass()
          return true
        }
      }
      return false
    }
    r.hint=advice(r)
    if(c.rule==='photo'){
      const here=free&&w.grounded&&r.distance<=r.target.radius&&Math.abs(pt.y-r.target.pos[1])<=1.05
      const shot=this.rules.frame(this.city.studio.camera,here)
      if(!shot)return false
      r.hint=shot.framed?input.label('KeyE')+' 拍摄计分 · '+input.label('KeyP')+' 自由摄影存图':shot.turn+'，让景物进入取景框'
      if(shot.framed)this.prompt='拍摄 · '+r.target.label
      if(input.tap('KeyE')){
        if(this.shutter(w,ride))this.cue('shutter')
        else this.hud.notify('请'+shot.turn+'，对准'+r.target.label,950)
        return true
      }
      return false
    }
    if(r.target.parking&&ride){
      if(!free)this.rules.resetMotion()
      else if(this.rules.parking(dt,ride,input.label('Space'),input.label('KeyS')))this.pass()
      return false
    }
    if(c.rule==='drift'&&ride)this.rules.drift(dt,ride,input.label('Space'))
    if(r.target.airborne)r.hint='门前两米按 '+input.label('Space')+' 跳起'
    const final=c.kind==='race'&&r.index===c.points.length-1
    const [x,y,z]=r.target.pos,[ax,,az]=r.index?c.points[r.index-1].pos:c.start
    const distanceBefore=((x-pt.x)*(x-ax)+(z-pt.z)*(z-az))/Math.max(.001,Math.hypot(x-ax,z-az))
    const jumping=!r.target.airborne||!w.grounded&&pt.y>y+.19&&(w.motion.state==='jump'||w.motion.state==='fall')
    if(jumping&&(!final||distanceBefore<=(c.vehicle==='cycle'?.72:1.51))&&crossed(this.from,pt,r.target,!ride))this.pass()
    this.from.copy(pt)
    return false
  }
  private pass(){
    const r=this.run!,c=r.course
    const last=this.records[c.id]?.splits?.[r.index]
    this.splits.push(r.elapsed)
    r.delta=last==null?undefined:r.elapsed-last
    const finish=r.index===c.points.length-1
    this.rules.pass()
    if(finish&&this.rules.driftFailed){this.fail('漂移未满 '+driftMinimum+' 分');return}
    this.markers.pass(r.target.pos,finish)
    if(!finish){
      this.cue('play:hit')
      r.index++
      r.target=c.points[r.index]
      r.hint=r.carrying&&!r.target.through?'继续运送'+r.course.cargo:advice(r)
      return
    }
    const {value,text}=this.rules.result(),unit=courseUnit(c)
    const stars=unit==='time'?(value<=c.gold?3:value<=c.silver?2:1):(value>=c.gold?3:value>=c.silver?2:1)
    const newBest=this.record(c.id,value,stars,unit)
    if(hasReplay(c))this.ghost.finish(newBest)
    const reward=grantTickets(3)
    this.cue('play:chime')
    this.hud.finish({title:c.name,stars,value,newBest,unit,text:text+(reward?'　校园券 +'+reward:'')})
    this.prompt='';this.run=null
  }
}
