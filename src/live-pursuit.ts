import type {Vector3} from 'three'
import type {Campus,Module} from './campus-api'
import type {BlastReport} from './contracts'
import type {Pedestrian} from './streetlife'
import type {PursuitTarget} from './motors-traffic'
import {abs,clamp,hypot,max,min,sat,vec,type Pt} from './math'
import {commandSign,RoadControl,SkyWatch} from './pursuit-support'
import {Rounds,sameSpace} from './pursuit-foot'
import {HarbourPatrol} from './pursuit-harbour'
import {PursuitScore} from './pursuit-score'
import {openTask} from './task-rules'

type Stage='idle'|'dispatch'|'pursuit'|'search'|'closing'|'caught'|'escaped'
export type HeatState={
  level:number;arrest:number;seconds:number;armed:boolean;escaping:boolean;peak:number;stage:Stage
  grace:number;air:boolean;patrols:number;guards:number;control:boolean;lit:boolean;escape:number
  district:string;boat:boolean;cause:string;locked:boolean
}
type Impact={pos:Vector3;power:number}
type Flight={mode:string;position?:Vector3;speed:number;grounded:boolean}
type Pin='patrol'|'air'|'boat'|'gate'
const labels=['','日常巡查','区域追捕','紧急戒严','全面追捕','全城戒严']
// Brief breaks in contact are still a chase. Only the second phase fills
// the HUD bar. Every new contact cancels both phases, including after a swap.
const breakSeconds=[0,3,4,5,6,8]
const searchSeconds=[0,9,15,22,30,40]
const valid=(p:Vector3)=>p&&Number.isFinite(p.x+p.y+p.z)

export default function pursuit(h:Campus):Module{
  const {fleet,city,life,walker}=h.g,g=h.g
  const foot=new Rounds(h),air=new SkyWatch(city,g.damage),control=new RoadControl(city,fleet.roadMap,g.props)
  const launch=new HarbourPatrol(h)
  const state:HeatState={level:0,arrest:0,seconds:0,armed:false,escaping:false,peak:0,stage:'idle',grace:0,
    air:false,patrols:0,guards:0,control:false,lit:false,escape:0,district:'',boat:false,cause:'',locked:false}
  const goal:PursuitTarget={pos:vec(),vel:vec(),speed:0,yaw:0}
  const start=vec()
  let dispatched=false,nextSight=0
  // A moving car can disappear around a bend. Follow its last road for a
  // short distance without reading its new position through buildings.
  let trail=false,trailStep=0,trailSpeed=0
  const lastRoad=vec()
  function followRoad(){
    if(!trail||state.escaping||loss<trailStep)return
    trailStep=loss+.25
    const roads=fleet.roadMap,at=roads.nearest(lastRoad)
    const metres=min(116,trailSpeed*min(5.5,loss-1.35+.28))
    const {node,yaw}=roads.along(at,goal.yaw,metres)
    goal.pos.set(node.x,lastRoad.y,node.z)
    goal.vel.set(Math.sin(yaw)*trailSpeed,0,Math.cos(yaw)*trailSpeed)
  }
  const pins=new Map<string,number>()
  let serial=0,nextPins=0,ready=false,writing=false
  let badge:ReturnType<typeof commandSign>|undefined
  let floor=-1,allowEscape=false,manual=false,terminal=false
  let street=false,parked:{level:number;seconds:number;armed:boolean;peak:number;manual:boolean;cause:string;loss:number;score:PursuitScore}|undefined
  let score=new PursuitScore()
  let loss=0,buffer=0,rest=0,age=0,wasInside=false,nextRelief=0
  let nextDistrict=0,noticeAt=0,warning=0
  let previousRide=g.active
  let speed=0,wet=false,inside=false,flying=false
  const streetResponse=()=>!h.task||street||h.task.id==='rush:wanted'||h.task.id==='rush:escape'||h.task.id==='incidents:chase'
  const player=vec(),outside=vec()
  const sideGame=()=>g.jobs?.run||g.games?.site||g.leisure?.active||g.joiningActivity
  function allowed(){
    if(h.call('editor:active')||sideGame()||floor===0)return false
    if(h.task&&!street&&floor<1)return false
    return floor>0||life?.mode!=='peace'
  }
  function automatic(){
    return allowed()&&(floor>0||g.opt?.flow&&fleet.freeResponse)
  }
  function sync(level:number){
    const old=state.level
    state.level=level
    if(level!==old)h.call('heat:changed',level,old,state.district,state.cause)
    if(fleet.stars===level)return
    writing=true
    try{fleet.pursuit(level)}finally{writing=false}
  }
  function pin(key:string,pos:Vector3,label:string,kind:Pin='patrol'){
    pins.set(key,serial)
    h.call('action:pin',key,pos,kind,label)
  }
  function clearPins(){
    for(const [key,seen] of pins)if(seen!==serial){
      h.call('action:pin',key,null,key==='heat:air'?'air':key==='heat:boat'?'boat':key==='heat:gate'?'gate':'patrol')
      pins.delete(key)
    }
  }
  function mark(){
    serial++
    for(const car of fleet.all)if(fleet.patrolReady(car))
      pin('heat:car'+car.police,car.pos,car.rig.root.name||'巡逻车')
    for(let i=0;i<foot.people.length;i++)pin('heat:foot'+i,foot.people[i].pos,'玄龙门巡查')
    if(air.active&&air.pos)pin('heat:air',air.pos,'玄鸢','air')
    if(launch.active)pin('heat:boat',launch.pos,'玄龙门 · 水上巡查','boat')
    if(control.active&&control.pos)pin('heat:gate',control.pos,'道路管制','gate')
    clearPins()
    nextPins=.19
  }
  function finish(stage:Stage='idle'){
    const {seconds,peak}=state,activity=!!h.task&&!street
    let escort:Pedestrian|undefined
    if(stage==='caught'&&fleet.custodyExit)escort=fleet.custodyExit.owner
    else if(stage==='caught'&&!activity&&!wet&&!flying){
      let best=g.active?9**2:3.6**2
      for(const q of foot.people){
        const d=q.pos.distanceToSquared(player)
        if(d>=best||q.doorAction||q.motionLocked||q.fleeing||!sameSpace(city,q.pos,player,g.active?.body))continue
        escort=q;best=d
      }
    }
    foot.dismiss()
    sync(0)
    fleet.pursuitTarget=undefined
    air.clear();launch.clear();control.clear();badge?.removeFromParent()
    serial++;clearPins()
    trail=false;nextSight=0
    score=new PursuitScore()
    loss=buffer=age=nextPins=nextRelief=nextDistrict=noticeAt=0
    state.armed=state.locked=state.boat=false
    state.district=state.cause=''
    goal.gate=undefined;goal.relief=false
    manual=false
    state.stage=stage
    state.escaping=state.control=state.air=state.lit=false
    state.escape=state.arrest=state.seconds=state.grace=state.peak=state.patrols=state.guards=0
    if(!peak||stage==='idle')return
    terminal=true
    rest=stage==='caught'?4.5:2.2
    if(stage==='escaped'){
      if(!activity){
        h.call('action:score','escape',min(300,60+42*peak),'摆脱追逐',h.pos,seconds)
        h.call('action:notice','追逐结束','成功消星 · '+peak+' 星 · '+Math.floor(seconds)+' 秒')
      }
      h.call('heat:escaped',seconds,peak,activity)
    }else h.call('heat:caught',seconds,peak,activity,escort)
  }
  function locate(){
    const ride=g.active,flight=h.call<Flight|undefined>('flight:state')
    flying=!!(flight?.mode||h.call('action:fly'))&&!flight?.grounded
    const p=flying&&flight?.position?flight.position:h.pos
    if(!valid(p))return false
    player.copy(p)
    const venue=h.call<string>('venue:inside')
    const door=venue?h.call<Pt>('venue:door',venue):undefined
    inside=!!venue||!!city.inside(p)
    if(door&&door.length===3&&door.every(Number.isFinite))outside.fromArray(door)
    else outside.copy(p)
    wet=ride?.kind==='boat'||!ride&&!!(walker.swimming||h.call('waters:diving'))
    speed=abs(flying?flight?.speed??0:ride?.speed??hypot(walker.vel.x,walker.vel.z))
    if(ride!==previousRide||wasInside!==inside){
      state.grace=max(state.grace,1.23)
      previousRide=ride;wasInside=inside
    }
    return true
  }
  function aim(){
    if(trail)followRoad()
    else if(!state.escaping){
      goal.pos.copy(outside)
      goal.yaw=g.active?.yaw??walker.yaw
    }
    const driving=!!fleet.active&&!g.transferring&&!inside&&!flying&&!wet
    goal.search=state.escaping
    goal.foot=!driving
    goal.roadOnly=wet||inside||flying||abs(player.y)>6
    goal.body=driving?fleet.active!.body:undefined
    goal.press=driving&&!trail&&!state.escaping&&!state.grace&&streetResponse()
    const mobile=!state.escaping&&!goal.roadOnly&&!g.transferring
    goal.speed=mobile?(trail?trailSpeed:driving?fleet.active!.speed:speed):0
    if(!mobile)goal.vel.set(0,0,0)
    else if(!trail){
      if(driving)goal.vel.copy(fleet.active!.vel)
      else goal.vel.set(walker.vel.x,0,walker.vel.z)
    }
    goal.units=state.level
    fleet.pursuitTarget=goal
  }
  function setLevel(amount:number,direct=false,cause=''){
    if(!Number.isFinite(amount))return state.level
    const n=allowed()?clamp(Math.round(amount),allowEscape?0:max(0,floor),5):0
    if(!n){
      finish()
      terminal=false
      return 0
    }
    const fresh=!state.level
    if(fresh){
      if(!locate()){sync(0);return 0}
      start.copy(player);dispatched=false
      state.grace=2.4;state.seconds=age=state.arrest=0;state.armed=false
      state.stage='dispatch'
      state.peak=0
      state.district=h.zone||'山海经'
    }
    const changed=n!==state.level
    if(direct)manual=true
    if(direct||changed)score.select(n)
    terminal=false;rest=0
    trail=false;nextSight=0
    loss=state.escape=0;state.escaping=false
    state.locked=floor>0&&!allowEscape
    if(cause||direct||fresh)state.cause=cause||(direct?'自由挑战':'任务追逐')
    state.peak=max(state.peak,n)
    sync(n);aim()
    if(n<4)air.clear()
    if(n<4){launch.clear();state.boat=false}
    if(n<3)control.clear()
    state.air=air.active;state.lit=air.lit;state.control=control.active
    if(changed){
      nextPins=0
      if(ready&&(!h.task||street)){
        h.call('action:notice',n+' 星 · '+labels[n],state.district+'　'+state.cause)
        noticeAt=age+3
      }
    }
    return state.level
  }
  function add(value:number,direct=false,cause=''){
    if(!Number.isFinite(value)||!value||!allowed())return state.level
    const change=clamp(value,-5,5),whole=Math.trunc(change)
    const partial=buffer+(change-whole),carry=Math.trunc(partial)
    buffer=partial-carry
    if(whole+carry)setLevel(state.level+whole+carry,direct,cause)
    return state.level
  }
  function report(points:number,cause:string,ceiling:number,serious=false){
    if(!ready||!automatic()||state.locked||rest>0||!(points>0)||!Number.isFinite(points))return
    if(score.report(state.level,points,ceiling,serious))setLevel(state.level+1,false,cause)
    else if(state.escaping&&serious)setLevel(state.level,false,cause)
    if(!state.level&&score.warned&&!warning&&(!h.task||street)){
      warning=8
      h.call('action:notice',cause,'玄龙门提醒 · 请注意周围行人和车辆')
    }
  }
  function incident(kind:'take'|'contact'|'collision',amount:number,other?:object){
    if(!ready||!automatic()||rest>0)return
    if(kind==='take')report(100,'强行夺车',3)
    if(kind==='contact'&&amount>=.48)
      report(score.accident(amount>=.7?100:50,other),'碰撞行人',2)
    if(kind==='collision'&&other&&amount>=.5)
      report(score.accident(Math.round(10+20*sat(amount)),other),'交通事故',2)
  }
  function clearRules(){
    street=false
    floor=-1;allowEscape=terminal=false
    rest=0;finish()
  }
  function reset(){parked=undefined;warning=0;clearRules();foot.clear();fleet.dismissPatrols?.()}
  // Suspend a real pursuit while a closed course owns its own patrols.
  // Preserve the clock but allow a short grace period at the new location.
  function suspend(){
    if(state.level&&floor<1)parked={level:state.level,seconds:state.seconds,armed:state.armed,peak:state.peak,manual,cause:state.cause,loss,score}
    finish()
    foot.clear()
    fleet.dismissPatrols?.()
    return true
  }
  function resume(){
    const prior=parked
    parked=undefined
    if(prior&&(prior.manual||automatic())&&setLevel(prior.level,prior.manual,prior.cause)){
      score=prior.score
      state.seconds=prior.seconds;state.armed=prior.armed;state.peak=prior.peak
      loss=prior.loss;state.escaping=loss>=breakSeconds[state.level]
      dispatched=loss>0
      state.escape=sat((loss-breakSeconds[state.level])/searchSeconds[state.level])
    }
  }
  h.on('ready',()=>{
    ready=true
    fleet.onPursuit=n=>{if(!writing)setLevel(n,true)}
    fleet.onIncident=incident
    fleet.onPatrolDisabled=(car,at,yaw)=>!!state.level&&!state.escaping&&streetResponse()&&
      life.mode!=='peace'&&foot.disabled(car,state.level,at,yaw)
    fleet.onSplash=(p,v)=>h.call('storm:splash',p,v,2.7)
    if(fleet.stars)setLevel(fleet.stars,true)
  })
  h.on('heat:state',()=>state)
  h.on('heat:spot',()=>air.spot)
  h.on('heat:abort',()=>{reset();rest=5;return true})
  h.on('heat:incident',(cause:string,amount=1,actor?:{down:boolean;isPatrolMember?:boolean},blast?:BlastReport)=>{
    if(!ready||rest>0||!Number.isFinite(amount)||amount<=0)return false
    const guard=amount>1
    // All contacts of the action that opened a pursuit share its first tick.
    // An existing pursuit can escalate even if automatic star gain is off.
    if(state.level&&state.seconds>0&&(guard||actor?.isPatrolMember)){
      state.armed=true
      escape(0,true)
    }
    // One confirmed incident, even when the same explosion also hit a
    // driver and several pedestrians. Don't consume the melee score budget.
    if(blast){
      if(!blast.counted&&automatic()&&!state.locked){
        blast.counted=true
        if(state.level<5)setLevel(state.level+1,false,cause)
        else escape(0,true)
      }
    }else if(automatic())report(score.conflict(guard,actor),cause,5,guard||!!actor?.down)
    return state.level>0
  })
  h.on('heat:suspend',suspend)
  h.on('heat:set',(n:number)=>{
    if(Number.isFinite(n))buffer=0
    if(!h.task&&n===0)parked=undefined
    return setLevel(n,true)
  })
  h.on('heat:add',(n:number)=>add(n,true))
  h.on('heat:floor',(n:number)=>{
    if(!Number.isFinite(n))return floor
    const old=floor
    floor=clamp(Math.round(n),-1,5)
    if(old<0&&floor>0&&!street)fleet.dismissPatrols?.()
    if(floor<=0){
      allowEscape=false
      if(old>=0||floor===0)finish()
    }else setLevel(max(floor,state.level))
    return floor
  })
  h.on('heat:escape',(allow:boolean)=>{
    allowEscape=floor>0&&allow===true
    state.locked=floor>0&&!allowEscape
    return allowEscape
  })
  h.on('begin',(id:string)=>{
    street=openTask(id)
    if(street)resume()
    else if(floor<1)suspend()
  })
  h.on('end',()=>{
    if(street){street=false;return}
    clearRules()
    resume()
  })
  h.on('action:horn',(p:Vector3)=>{if(ready&&valid(p)&&allowed())fleet.alertTraffic(p,.96,true)})
  // Reactions and sound are cosmetic. Neither provides driver attribution.
  function alert(p:Vector3,strength:number){
    if(!ready||!allowed()||!valid(p)||!Number.isFinite(strength))return
    fleet.alertTraffic(p,strength)
  }
  h.on('action:crash',alert)
  h.on('world:alert',(p:Vector3,amount:number)=>{if(amount>.48)alert(p,amount)})
  h.on('world:shock',alert)
  h.on('world:smash',(e:Impact)=>{
    if(!e||!valid(e.pos)||!Number.isFinite(e.power)||!allowed())return
    if(e.power>.37)fleet.alertTraffic(e.pos,e.power)
  })
  function tick(dt:number){
    if(!ready||dt<=0)return
    foot.returns(dt)
    if(parked&&!h.task&&!sideGame())resume()
    rest=max(0,rest-dt)
    warning=max(0,warning-dt)
    score.tick(dt,state.level,state.escaping)
    buffer=Math.sign(buffer)*max(0,abs(buffer)-dt*.092)
    if(!allowed()||!manual&&!automatic()){
      if(state.level&&!h.task&&sideGame())suspend()
      else if(state.level||buffer||score.active)finish()
      return
    }
    if(!state.level||terminal||!locate())return
    if(g.transferring)state.grace=max(state.grace,.86)
    else state.grace=max(0,state.grace-dt)
    age+=dt
    state.seconds+=dt
    // Use the same chase clock as the HUD, including across star changes.
    if(state.seconds>30+1e-7)state.armed=true
    if(state.level===1&&!h.task&&!g.active&&!g.transferring&&state.arrest>.02&&h.playable)
      h.offer('接受处理',()=>{if(state.level===1&&g.combat?.hp!==0)finish('caught')},24)
    if(age>=nextDistrict){
      nextDistrict=age+1.2
      const district=h.zone
      if(district&&district!==state.district){
        state.district=district
        h.call('heat:district',district,state.level)
        if(state.level>=3&&!state.escaping&&!h.task&&age>=noticeAt){
          h.call('action:notice',labels[state.level],district+' · 追逐持续中')
          noticeAt=age+12
        }
      }
    }
    aim()
    goal.relief=(state.level>=4||floor>0&&!allowEscape)&&!goal.roadOnly&&!state.escaping&&!trail&&age>nextRelief
    if(goal.relief)nextRelief=age+5.5
    const deploy=!inside&&!wet&&!flying&&walker.grounded!==false
    foot.step(dt,state.level,goal.pos,deploy,speed>5.2,state.escaping,
      streetResponse()&&state.armed,inside&&!wet&&!flying?player:undefined)
    if(state.level>=4)air.update(player,goal.pos,age,dt,state.level===5,state.escaping,inside,goal.foot?undefined:goal.vel)
    if(state.level>=4){
      launch.update(goal.pos,dt,age,wet&&!inside&&!flying,state.escaping,state.level===5)
      if(!state.boat&&launch.active){
        nextPins=0
        if(!h.task&&age>=noticeAt)h.call('action:notice','水上巡查',state.district+' · 玄龙门巡逻艇')
      }
      state.boat=launch.active
    }
    const road=!goal.roadOnly&&!g.transferring&&age>1.2?fleet.active:null
    if(control.update(road,state.level,state.escaping,dt,fleet.all,trail)&&(!h.task||street))
      h.call('action:notice','前方道路管制','一侧车道临时关闭')
    goal.gate=control.barrier
    state.control=control.active;state.air=air.active;state.lit=air.lit
    state.guards=foot.people.length
  }
  function escape(dt:number,engaged:boolean){
    if(g.transferring)return
    // Closed challenges own their timer. Never present an unwinnable escape bar.
    if(state.locked){
      trail=false;state.escaping=false;state.escape=loss=0
      return
    }
    if(engaged){
      if(state.escaping)h.call('heat:search',false)
      trail=false;loss=state.escape=0
      state.escaping=false
      return
    }
    const wait=breakSeconds[state.level]
    loss+=dt
    if(!trail&&!state.escaping&&loss>=1.35&&fleet.active&&speed>5&&!goal.roadOnly&&fleet.roadMap.nodes.length){
      const at=fleet.roadMap.nearest(goal.pos)
      if(hypot(at.x-goal.pos.x,at.z-goal.pos.z)<6.7){
        trail=true;trailStep=0;trailSpeed=min(36,speed)
        lastRoad.copy(goal.pos)
        goal.yaw=Math.atan2(goal.vel.x,goal.vel.z)
      }
    }
    if(!state.escaping&&loss>=wait){
      state.escaping=true
      h.call('heat:search',true)
    }
    state.escape=sat((loss-wait)/searchSeconds[state.level])
    if(state.escape>=1)finish('escaped')
  }
  function after(dt:number){
    if(!ready||!state.level||dt<=0)return
    if(g.combat?.hp===0)return
    if(!allowed()){
      if(!h.task&&sideGame())suspend()
      else finish()
      return
    }
    if(!locate())return
    // The normal two-person transfer has already put both actors outside.
    // Publish the outcome only now, never on the first frame at the door.
    if(fleet.custodyExit){finish('caught');return}
    const ground=!inside&&!wet&&!flying,body=g.active?.body
    // Keep close interaction checks per tick, stagger the longer road probes.
    const farCheck=age>=nextSight
    if(farCheck)nextSight=age+.13
    const range=fleet.active?40+state.level*8:27+state.level*3.6
    let near=0,seen=air.lit||(flying&&air.active&&!!air.pos&&air.pos.distanceToSquared(player)<32**2),patrols=0,elite=false
    for(const c of fleet.all){
      if(!fleet.patrolReady(c))continue
      patrols++
      if(c.police===5){
        elite=true
        badge??=commandSign(city)
        const frame=c.rig.root.userData.passengerFrame?.()??c.rig.root
        if(badge.parent!==frame){
          frame.add(badge)
          badge.position.set(0,c.rig.root.userData.commandLift??0,c.rig.root.userData.commandOffset??0)
        }
      }
      if(!ground)continue
      const d=c.pos.distanceToSquared(player)
      if(d>range**2||d>36**2&&(!farCheck||seen)||!sameSpace(city,c.pos,player,c.body,body))continue
      seen=true
      if(fleet.active&&d<6.65**2&&abs(c.pos.y-player.y)<1.37&&abs(c.speed)<3.1&&
        foot.people.some(p=>!p.doorAction&&!p.motionLocked&&p.pos.distanceToSquared(player)<10**2))near++
    }
    if(!elite&&badge?.parent)badge.removeFromParent()
    state.patrols=patrols
    if(fleet.custodyPull){
      state.stage='closing'
      state.arrest=max(state.arrest,.36+.63*fleet.custodyPull.progress)
      return
    }
    if(ground||inside&&!wet&&!flying)for(const p of foot.people){
      if(!ground&&(!foot.isLocal(p)||city.inside(p.pos)!==city.inside(player)))continue
      if(p.doorAction||p.motionLocked||p.fleeing||p.pos.distanceToSquared(player)>22**2)continue
      if(!sameSpace(city,p.pos,player,body))continue
      seen=true
      if(p.pos.distanceToSquared(player)<(g.active?3.95:2.21)**2&&abs(p.pos.y-player.y)<.85)near++
    }
    // 换乘只暂停围堵进度，任务计时和当前星级都保留。
    if(wet&&!inside&&!flying&&launch.active&&!h.call('waters:diving')&&launch.near(player,body)){
      seen=true
      if(launch.pos.distanceToSquared(player)<7**2)near++
    }
    const close=near>0&&speed<(g.active?1.35:1.76)
    const signal=air.lit&&wet&&speed<.62&&!h.call('waters:diving')
    if(!g.transferring){
      // Leave enough time to fight back. A hit reaction or a held key alone
      // isn't an action, and cannot be used to stall the encounter forever.
      const combat=g.combat
      const reacting=!g.active&&combat&&(combat.guard||combat.busy&&combat.move!=='hit'&&combat.move!=='down'&&combat.move!=='rise')
      const seconds=g.active?5.2:state.level<3?4.6:state.level===5?6.3:5.5
      const buildup=(1+min(2,near-1)*.10)*(reacting?.28:1)/seconds
      const rate=state.grace>0?0:close?buildup:signal?.155:0
      state.arrest=sat(state.arrest+dt*(rate||-.39))
    }
    if(ground&&fleet.active){
      state.arrest=min(.36,state.arrest)
      if(close&&!state.grace&&!g.transferring&&state.arrest>=.36)foot.pullDriver(fleet.active)
    }else if(state.arrest>=1){finish('caught');return}
    // Units in transit don't count as losing sight before the first arrival.
    // A car can leave the start block before the first unit has arrived.
    if(seen||!ground||age>9.5||state.level<4&&!fleet.active&&player.distanceToSquared(start)>26**2)dispatched=true
    if(dispatched)escape(dt,seen)
    if(!state.level)return
    if((nextPins-=dt)<=0)mark()
    state.stage=state.arrest>.02?'closing':state.escaping?'search':state.grace||!dispatched?'dispatch':'pursuit'
    if(h.task||g.transferring||h.call('action:heatUI')===true)return
    const star=state.level+' 星'
    if(state.stage==='closing')h.status('玄龙门 · 正在围堵',star+'　'+Math.round(state.arrest*100)+'%',state.arrest,49)
    else if(state.stage==='search')h.status('玄龙门 · 搜索中',star+'　追逐 '+Math.floor(state.seconds)+' 秒',state.escape,31)
    else h.status('玄龙门 · '+star,(air.lit?'探照区域　':state.control?'临时管制　':'')+
      '追逐 '+Math.floor(state.seconds)+' 秒',undefined,24)
  }
  return {tick,after,reset}
}
