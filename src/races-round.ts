import type {Campus} from './campus-api'
import type {DriverView} from './contracts'
import type {Car} from './motors-chassis'
import {abs,angle,atan2,clamp,cos,hypot,max,min,PI,sat,sin,type Pt} from './math'
import {WATER} from './render'
import {crossing,trail,wrongWay,type Challenge,type Machine,type Trail} from './races-road'
import {bayLength,bayWidth,type Signs} from './races-signs'
import type {Pack} from './races-pack'

export type Rival={name:string;serial:number;look:0|1|2|3}
const names=['晴禾','小舟','桃子','阿铃','小霜','玲玲']
const dishes=['桂花糕','鲜肉包','热汤面']
const above=(score:number,two:number,three:number)=>score>=three?3:score>=two?2:1
const below=(time:number,two:number,three:number)=>time<=three?3:time<=two?2:1
const seconds=(time:number)=>time.toFixed(1)+' 秒'
const parked=new WeakMap<Campus,{vehicle:DriverView;x:number;z:number}>()
function release(h:Campus,v:DriverView){
  if(v.body?.active&&v!==h.g.active)
    h.call(v.kind==='cycle'||v.kind==='boat'?'ride:recall':'car:recall',v)
}

// A booking may be reached in any vehicle. Keep the one used to get here
// on a checked shoulder behind the grid, with its original wear and paint.
// Reversing starts need the opposite end of the road left open.
function clearStart(h:Campus,r:Trail,machine:Machine,arrival:DriverView|null){
  const {fleet,city,rides}=h.g,[x,y,z]=r.start
  const s=sin(r.yaw),c=cos(r.yaw),behind=r.points[0].action==='back'?1:-1
  const near=(v:DriverView)=>v.body?.active&&abs(v.pos.y-y)<1.35&&
    hypot(v.pos.x-x,v.pos.z-z)<(arrival===v?5.2:3.65)
  for(let i=rides.all.length-1;i>=0;i--){
    const v=rides.all[i]
    if(v.kind==='cycle'&&near(v)&&v.model!==machine)release(h,v)
  }
  for(let i=fleet.all.length-1;i>=0;i--){
    const a=fleet.all[i],data=a.rig.root.userData
    if(!near(a)||a===fleet.active||a.traffic||a.police||a.wear.disabled||data.temporary)continue
    if(data.garage&&h.call('car:model',a)===machine)continue
    if(data.tethered)h.call('car:detach')
    let moved=false
    const side=(a.pos.x-x)*c-(a.pos.z-z)*s<0?-1:1
    search:for(const back of [8,12,16])for(const offset of [5.5,-5.5,3.75,-3.75,1.8,-1.8,0]){
      const u=x+behind*back*s+side*offset*c,w=z+behind*back*c-side*offset*s
      const floor=city.space.ground(u,w,y+.46,a.body,false).height
      if(abs(floor-y)>.38||!a.supported(u,floor,w,r.yaw,WATER+.2)||!a.clear(u,floor,w,r.yaw,.23))continue
      a.place(u,floor,w,r.yaw)
      a.suspension(1/60);a.sync()
      moved=true
      break search
    }
    if(!moved)release(h,a)
    else if(a===arrival)h.say('来车已停在起点后方',1700)
  }
}

// A round owns all temporary overrides. Only the meshes of flags and racers
// survive a restart, detached from the world and the collision broad phase.
export class Round {
  private route:Trail
  private index=0
  private vehicle:DriverView|null=null
  private car?:Car
  private closed=false
  private ready=3
  private time=0
  private penalty=0
  private prevSpeed=0
  private prevYaw=0
  private lastX=0
  private lastZ=0
  private lastHit=-1
  private oldDensity:number
  private oldFlow:boolean
  private oldWeather:number
  private oldAuto:boolean
  private oldHour:number
  private guests=new Set<string>()
  private stop=0
  private aboard=0
  private comfort=100
  private trouble=0
  private place=4
  private formation=0
  private tracked=0
  private hold=0
  private approach=0
  private bad=0
  private order=0
  private choice=0
  private poor=false
  private bags=0
  private ramp?:unknown
  private lift?:number
  private flight=0
  private landed=false
  private fuel=100
  private tricks=0
  private lastTrick=-1
  private score=0
  private forward=0
  private multiplier=1
  private grace=0
  private hint=''
  private action=''
  private display=''
  private refresh=0
  private get gate(){return this.route.points[this.index]}
  private get id(){return this.q.id}
  private get total(){return this.time+this.penalty}
  private get active(){return !this.closed&&this.ready<=0}
  private key(code:string){return this.h.g.input.label(code)}
  private lastStop(){return this.stop===4}
  constructor(private h:Campus,readonly q:Challenge,private signs:Signs,private pack:Pack,private rival?:Rival,route=trail(h.g.city,q.id)){
    const {fleet,climate,studio}=h.g
    this.route=route
    this.oldDensity=fleet.density;this.oldFlow=fleet.freeResponse
    this.oldWeather=climate.mode;this.oldAuto=climate.auto;this.oldHour=studio.hour
  }
  private mount(machine:Machine,pos:Pt,yaw:number){
    const {h}=this,g=h.g,arrival=g.active
    if(!h.go(pos,yaw))return false
    // Do not leave the relay sedan in the cart slalom, or the terminal bus
    // on a later finish line. A car driven away after a race stays put.
    if(this.vehicle)release(h,this.vehicle)
    const stop=parked.get(h)
    if(stop){
      const {vehicle:v,x,z}=stop
      if(hypot(v.pos.x-x,v.pos.z-z)<3.5)release(h,v)
      parked.delete(h)
    }
    if(!this.vehicle)clearStart(h,this.route,machine,arrival)
    const [x,y,z]=pos
    if(machine==='bus'||machine==='mini'||machine==='sedan'){
      if(!h.call('car:spawn',machine))return false
      const a=g.fleet.active
      if(!a||h.call('car:model')!==machine)return false
      // Summoning normally chooses the nearest road. Reserve the actual
      // grid position as well, including the off-road lotus bridge ramp.
      if(!a.clear(x,y,z,yaw,.018)||!a.supported(x,y,z,yaw,WATER+.2))return false
      a.place(x,y,z,yaw)
      a.suspension(1/60);a.sync()
      g.walker.pos.copy(a.rig.seat).applyQuaternion(a.rig.root.quaternion).add(a.pos)
      g.walker.yaw=g.walker.motion.yaw=a.yaw
      g.lens.reset(a.yaw)
      g.presentation.snap(g.fleet.all,g.rides.all,g.walker.pos,a.yaw)
      this.car=a
      h.call('car:stock',a,true)
      g.nitro.readyRace()
    }else{
      if(!h.call('ride:spawn',machine)||!g.rides.active)return false
      const a=g.rides.active
      if(a.model!==machine||hypot(a.pos.x-x,a.pos.z-z)>3.3)return false
      if(machine==='cart'&&a.action)a.action.sitting=true
    }
    this.vehicle=g.active
    if(!this.vehicle)return false
    this.prevYaw=this.vehicle.yaw;this.prevSpeed=this.vehicle.speed
    this.lastX=this.vehicle.pos.x;this.lastZ=this.vehicle.pos.z
    return true
  }
  start(){
    const {h,id,route:r}=this,{fleet,climate,city:{space}}=h.g
    fleet.pursuit(0);fleet.trafficLevel(0);fleet.freeResponse=false
    if(this.rival)h.call('friend:racing',this.rival.serial,true)
    if(id==='bus')h.hour(21.5)
    if(id==='rain'){climate.auto=false;climate.set(2,true)}
    if(!this.mount(this.q.machine,r.start,r.yaw))return this.fail('起点被占用，请移开场地上的车辆后再试')
    if((id==='hill'||id==='escort')&&!this.pack.start(r,id==='escort',this.rival?.look))
      return this.fail('出发排位被占用，请清空起点附近的车道')
    if(id==='leap'){
      const at:Pt=[0,space.ground(0,-15,.44,undefined,false).height,-15]
      this.ramp=h.call('editor:add','ramp',at,0)
      if(!this.ramp)return this.fail('桥上没有足够的空间放置跳台')
    }
    this.prepare()
    h.cue('play:count')
  }
  clear(){
    if(this.closed)return
    this.closed=true
    const {h}=this,{fleet,climate,studio}=h.g
    this.pack.clear()
    this.signs.hide()
    if(this.id==='back'||this.id==='bay')h.g.lens.reverseCourse=false
    if(this.ramp)h.call('editor:remove',this.ramp)
    for(const key of this.guests)h.call('friend:remove',key)
    if(this.rival)h.call('friend:racing',this.rival.serial,false)
    if(this.car)h.call('car:stock',this.car,false)
    if(this.vehicle){
      const {x,z}=this.vehicle.pos
      parked.set(h,{vehicle:this.vehicle,x,z})
    }
    if(this.id==='rain'){
      if(climate.mode===2)climate.set(this.oldWeather,true)
      climate.auto=this.oldAuto
    }
    if(this.id==='bus'&&abs(studio.hour-21.5)<2)h.hour(this.oldHour)
    fleet.freeResponse=this.oldFlow
    fleet.trafficLevel(this.oldDensity)
  }
  private fail(reason:string){
    if(!this.closed)this.h.finish(0,0,reason,0)
  }
  private win(){
    const {h,pack,total:t}=this
    let stars=1,summary='',bonus=0
    switch(this.id){
      case 'bus':
        stars=above(this.comfort,68,88);bonus=this.comfort*4
        summary='送达 6 位同学 · 舒适度 '+Math.floor(this.comfort)
        break
      case 'hill':
        stars=max(1,4-this.place)
        summary='四车对决 · 第 '+this.place+' 名'
        if(this.rival)h.call('friend:thanks',this.rival.serial,'完成茶园对决')
        break
      case 'escort':{
        const ratio=this.formation/max(1,this.route.distance)
        if(!pack.tail.finished||pack.behind<0)return this.fail('提前冲线，需跟在车队后方抵达')
        stars=above(ratio,.6,.85);bonus=ratio*450
        summary='护送完成 · 合格路程 '+Math.floor(100*ratio)+'%'
        break
      }
      case 'bay':case 'back':
        stars=this.id==='bay'?below(t,44,30):below(t,37,26)
        summary='车身入线 · 加时 '+this.penalty+' 秒'
        break
      case 'relay':
        stars=below(t,66,48);summary='汽车、自行车、游船三棒完成'
        break
      case 'food':
        stars=this.bad>1?1:this.bad===0&&t<=40?3:2
        summary='送餐 4 份 · 收到 '+(4-this.bad)+' 份好评'
        break
      case 'cart':
        if(this.bags<3)return this.fail('捡回 '+this.bags+' 袋，至少需要 3 袋')
        stars=above(this.bags,5,7);bonus=this.bags*60
        summary='捡回 '+this.bags+' 袋购物品'
        break
      case 'leap':
        if(!this.landed||this.flight<9)return this.fail('需要安全着陆并飞越至少 9 米')
        stars=above(this.flight,15,21);bonus=this.flight*12
        summary='安全飞越 '+this.flight.toFixed(1)+' 米'
        break
      case 'fuel':
        stars=above(this.fuel,12,23);bonus=this.fuel*6
        summary='抵达玄龙门 · 剩油 '+Math.floor(this.fuel)+'%'
        break
      case 'skate':
        stars=above(this.tricks,3,5);bonus=min(this.score*.2,490)
        summary='花式落地 '+this.tricks+' 段 · '+this.score+' 分'
        break
      case 'rain':
        if(this.score<25)return this.fail('漂移只有 '+Math.floor(this.score)+' 分，还需要练习带速甩尾')
        stars=above(this.score,180,380);bonus=min(499,this.score*.58)
        summary='雨中漂移 '+Math.floor(this.score)+' 分'
        break
    }
    h.call('friend:react',h.pos,'cheer',9)
    const score=stars*1000+min(999,Math.round(500*(1-t/this.q.limit)+bonus))
    h.finish(stars,stars*2,summary+' · '+seconds(t),score)
  }
  private prepare(){
    const {gate:g,h}=this
    this.hold=this.approach=this.forward=this.refresh=0
    this.action=this.hint=''
    this.signs.set(this.route,this.index)
    if(this.id==='back'||this.id==='bay')h.g.lens.reverseCourse=g.action==='reverse'||g.action==='back'
    if(g.action==='stop'&&this.stop<3){
      for(let i=0;i<2;i++){
        const n=this.stop*2+i,key='races:bus'+n
        const [x,y,z]=g.pos
        const at:Pt=this.stop<2?[x-2.65,y,z+1.2*i]:[x+1.2*i,y,z+2.65]
        h.call('friend:guest',key,at,names[n],n%2)
        this.guests.add(key)
      }
    }else if(g.action==='dish'){
      this.poor=false
      this.order=(this.index*2+Math.floor(h.time*17))%3
      this.choice=(this.order+1+(this.index%2))%3
      const [x,y,z]=g.pos,key='races:dish'+this.index
      h.call('friend:guest',key,[x,y,z-1.65],names[this.index],this.index%2)
      this.guests.add(key)
    }
  }
  private pass(){
    if(!this.active)return
    if(++this.index===this.route.points.length)return this.win()
    this.h.cue('play:hit')
    this.prepare()
  }
  private bus(){
    const {h,stop}=this
    if(stop<3){
      for(let i=0;i<2;i++){
        const key='races:bus'+(stop*2+i)
        if(h.call('friend:seated',key))continue
        if(!h.call('friend:board',key))return this.fail('座位不足，请腾出 6 个乘客座再试')
        this.aboard++
      }
      h.say('两位同学上车 · 车内 '+this.aboard+' 人',1300)
    }else{
      for(let i=this.lastStop()?3:0;i<(this.lastStop()?6:3);i++){
        const key='races:bus'+i
        if(!h.call('friend:seated',key)||!h.call('friend:drop',key))return this.fail('有乘客提前离车，未能到站')
        this.guests.delete(key)
        this.aboard--
      }
      if(!this.lastStop())h.say('三位同学到站 · 继续前往水巷',1500)
    }
    this.stop++
    this.pass()
  }
  private serve(){
    const {h}=this
    if(this.choice!==this.order){
      this.poor=true
      h.cue('play:miss');h.say('客人点的是'+dishes[this.order]+'，请换一份',1200)
      return
    }
    if(this.poor)this.bad++
    const key='races:dish'+this.index,[x,y,z]=this.gate.pos
    h.call('friend:move',key,[x,y,z-1.65],this.poor?'wave':'cheer',h.pos)
    h.say(this.poor?'已重新送达':'收到好评！',900)
    this.pass()
  }
  private swap(boat:boolean){
    const ok=boat?this.mount('boat',[0,WATER,93.5],-1.82):this.mount('cycle',[0,0,-54],0)
    if(!ok)return this.fail('换乘处被占用，未能交棒')
    this.h.say(boat?'第三棒 · 游船驶向竹林西滩':'第二棒 · 骑车穿过莲心桥',1700)
    this.pass()
  }
  private interaction(){
    const {gate:g,h,vehicle:v}=this
    if(!v||g.action!=='dish'&&g.action!=='stop'&&g.action!=='cycle'&&g.action!=='boat')return
    const d=hypot(v.pos.x-g.pos[0],v.pos.z-g.pos[2])
    this.action=d>g.radius?'进圈后停稳':'减速停稳'
    if(d>g.radius||abs(v.pos.y-g.pos[1])>1||abs(v.speed)>.54)return
    let title=''
    if(g.action==='dish'){
      if(h.hit('KeyA'))this.choice=(this.choice+2)%3
      if(h.hit('KeyD'))this.choice=(this.choice+1)%3
      h.use('KeyA','KeyD')
      title='递上'+dishes[this.choice]
      this.action='点单 '+dishes[this.order]+' · '+this.key('KeyA')+'/'+this.key('KeyD')+' 切换'
    }else{
      title=g.action==='stop'?this.stop<3?'开门接同学':'开门送客':g.action==='cycle'?'换骑自行车':'换乘游船'
      this.action=title
    }
    h.offer(title,()=>{
      if(!this.active||g!==this.gate)return
      if(g.action==='stop')this.bus()
      else if(g.action==='dish')this.serve()
      else this.swap(g.action==='boat')
    },88)
  }
  launch(handle:unknown,car:Car){
    if(this.active&&this.id==='leap'&&handle===this.ramp&&car===this.car&&this.gate.action==='air'){
      this.lift=car.pos.z
      this.pass()
    }
  }
  trick(points:number,name:string){
    if(!this.active||this.id!=='skate'||this.lastTrick===this.index||this.vehicle!==this.h.g.active)return
    const {gate:g,vehicle:v}=this
    if(!v||v.speed<1.8||hypot(v.pos.x-g.pos[0],v.pos.z-g.pos[2])>g.length+3.2)return
    this.lastTrick=this.index;this.tricks++;this.score+=Math.round(points)
    this.h.say(name+' · 已在 '+this.tricks+' 段落地',1080)
  }
  bump(){
    if(!this.active||this.id!=='food'||this.poor)return
    this.poor=true;this.h.say('餐盒撞歪了，本单失去好评',1200)
  }
  tick(dt:number){
    const {h,id,vehicle:v}=this
    if(this.closed||!h.playable)return
    if(!v||v!==h.g.active)return this.fail('已离开指定载具，可以重新发车')
    // The settings panel can reapply free-roam traffic while a round is
    // paused. Preserve an updated density for the return to free roaming.
    if(h.g.fleet.density>0){
      this.oldDensity=h.g.fleet.density
      h.g.fleet.trafficLevel(0)
    }
    h.g.fleet.freeResponse=false
    if(this.ready>0){
      h.block()
      const n=Math.ceil(this.ready)
      this.ready=max(0,this.ready-dt)
      if(this.ready<1e-6){this.ready=0;h.cue('play:start')}
      else if(Math.ceil(this.ready)!==n)h.cue('play:count')
      h.status(this.q.title,'准备出发 · '+n,1-this.ready/3,82)
      h.target(this.gate.pos,this.gate.label)
      return
    }
    if(id==='cart'){
      h.use('KeyY','KeyW','KeyS','ShiftLeft')
      if(!h.down('Space'))v.speed=min(13,v.speed+4.8*dt)
    }else if(id==='fuel'&&this.fuel<=0){
      h.use('KeyW','ShiftLeft')
      if(v.speed<=0)h.use('KeyS')
    }else if(id==='rain'){
      const c=h.g.climate
      if(c.auto)c.auto=false
      if(c.mode!==2)c.set(2,true)
    }
    this.interaction()
  }
  private parking(car:Car,dt:number,dx:number,dz:number){
    const {gate:g}=this,s=sin(g.facing),c=cos(g.facing)
    const side=dx*c-dz*s,along=dx*s+dz*c
    const turn=angle(g.facing-car.yaw),u=abs(sin(turn)),v=abs(cos(turn))
    const {hw,hd}=car.body
    const width=bayWidth*.5-v*hw-u*hd,depth=bayLength*.5-v*hd-u*hw
    const reverse=g.action==='reverse',speed=reverse?-car.speed:car.speed
    if(speed>.25&&abs(side)<2.8&&abs(along)<5&&abs(turn)<.58)this.approach+=speed*dt
    if(speed<-.4&&(abs(side)>width||abs(along)>depth))this.approach=0
    const inside=abs(side)<=width&&abs(along)<=depth&&abs(turn)<.275&&abs(car.pos.y-g.pos[1])<.45
    const stopped=car.grounded&&hypot(car.vel.x,car.vel.z)<.23&&this.h.down('Space')
    this.hold=this.approach>=1&&inside&&stopped?this.hold+dt:0
    const arrive=reverse?'倒车入位':'前进入位'
    this.action=abs(along)>5?arrive:
      abs(turn)>=.275?'车头向'+(turn>0?'左':'右')+'调 '+Math.round(abs(turn)*180/PI)+'°':
      abs(side)>width?'向'+(side>0?'右':'左')+'移 '+abs(side).toFixed(1)+' 米':
      abs(along)>depth?(along>0?'后退':'前进')+' '+abs(along).toFixed(1)+' 米':
      this.approach<1?'请从框外'+arrive:
      !stopped?'按住 '+this.key('Space')+' 停稳':'保持静止 '+Math.floor(this.hold*100)+'%'
    if(this.hold>=1)this.pass()
  }
  private drift(a:Car,dt:number,dx:number,dz:number){
    const g=this.gate
    const s=sin(g.yaw),c=cos(g.yaw)
    const advance=clamp(g.length+dx*s+dz*c,0,g.length)
    const moved=clamp(advance-this.forward,0,dt*38)
    this.forward=max(advance,this.forward)
    const lateral=abs(a.vel.x*a.body.c-a.vel.z*a.body.s),slip=atan2(lateral,max(a.speed,.1))
    const onPath=abs(dx*c-dz*s)<5.5
    if(a.impact>1||!onPath)this.grace=0
    if(onPath&&moved>.001&&a.grounded&&a.speed>4&&slip>.074&&slip<1.12&&a.slide>.067&&a.impact<1){
      this.grace=1.85
      this.multiplier=min(2.5,this.multiplier+moved*.075)
      this.score+=moved*(10+24*slip)*this.multiplier
    }else if((this.grace-=dt)<=0)this.multiplier=1
  }
  private drive(a:Car,dt:number,time:number,dx:number,dz:number){
    const {id}=this,v=abs(a.speed)
    if(a.wear.disabled)return this.fail('车辆无法继续行驶')
    if(a.impact>1.25&&a.hit&&this.time-this.lastHit>.45){
      this.lastHit=this.time
      if(id==='bay'||id==='back'){
        this.penalty+=4
        this.h.say('碰撞 · 加时 4 秒',1050)
      }
      if(id==='bus')this.comfort=max(0,this.comfort-a.impact*2)
    }
    if(id==='hill'||id==='escort'){
      const p=this.pack
      p.step(a,dt,time)
      if(id==='escort'){
        const gap=p.behind
        const progress=clamp(p.player-this.route.origin,0,this.route.distance)
        if(gap>=7&&gap<=20&&!a.tumbling&&a.speed>0)
          this.formation+=clamp(progress-this.tracked,0,dt*38)
        this.tracked=max(this.tracked,progress)
        const lost=gap>35||gap<0||a.pos.distanceToSquared(p.tail.car.pos)>36**2
        this.trouble=lost?this.trouble+dt:0
        if(this.trouble>=4)return this.fail(gap<0?'超过车队太久，失去联络':'落后太远，未能跟上车队')
      }
    }else if(id==='bus'&&this.aboard){
      const braking=max(0,(this.prevSpeed-v)/dt-8.5)
      const force=max(0,v*abs(angle(this.prevYaw-a.yaw))/dt-6)
      this.comfort=max(0,this.comfort-dt*(braking*1.16+force*1.75))
    }else if(id==='leap'){
      if(this.lift===undefined){
        if(a.pos.z>-9&&this.gate.action==='air')return this.fail('擦过跳台，请正对坡面起跳')
      }else if(!this.landed){
        this.flight=max(0,a.pos.z-this.lift)
        if(a.grounded){
          if(a.tumbling||abs(a.pos.x)>5.7||abs(angle(a.yaw))>.72)return this.fail('落地点偏离桥面，请沿桥中线起跳')
          if(this.flight<9)return this.fail('飞行 '+this.flight.toFixed(1)+' 米，加速至 50 公里/时再试')
          this.landed=true
          this.h.say('落地 · 飞越 '+this.flight.toFixed(1)+' 米',1300)
        }
      }
    }else if(id==='fuel'){
      const gas=this.h.down('KeyW')||this.h.down('KeyS')
      const rate=.101+(gas?.086+.00043*v*v:0)+.24*a.nitro
      this.fuel=max(0,this.fuel-(v*rate+.075)*dt-.44*max(0,v-this.prevSpeed))
      if(this.fuel<=0){
        this.h.g.nitro.stop()
        if(v<.18)return this.fail('燃油耗尽，试试提前松油滑行')
      }
    }else if(id==='rain')this.drift(a,dt,dx,dz)
    this.prevSpeed=v;this.prevYaw=a.yaw
  }
  private meter(){
    const {id,pack:p}=this
    switch(id){
      case 'bus':return '车内 '+this.aboard+' 人 · 舒适 '+Math.floor(this.comfort)
      case 'hill':return '第 '+p.place+' / 4 名'+(this.rival?' · 对手 '+this.rival.name:'')
      case 'escort':{
        const gap=p.behind
        const text=gap<0?'已超车，减速':gap<7?'太近':gap>20?'请跟紧':'距离合适'
        return text+' '+Math.round(abs(gap))+' 米 · '+
          (this.trouble>0?'失联倒计时 '+Math.ceil(4-this.trouble):'合格 '+Math.floor(this.formation/max(1,this.tracked)*100)+'%')
      }
      case 'bay':case 'back':return this.penalty?'加时 '+this.penalty+' 秒':this.gate.action==='back'?'倒车穿门':''
      case 'relay':return this.vehicle?.kind==='boat'?'第三棒 · 游船':this.vehicle?.kind==='cycle'?'第二棒 · 自行车':'第一棒 · 汽车'
      case 'food':return '好评 '+(this.index-this.bad)+'/4'
      case 'cart':return '捡回 '+this.bags+'/7 · '+this.key('Space')+' 减速'
      case 'leap':return this.lift===undefined?'对准跳台 · 50 公里/时以上起跳':(this.landed?'落地':'腾空')+' '+this.flight.toFixed(1)+' 米'
      case 'fuel':return this.fuel>0?'剩油 '+Math.ceil(this.fuel)+'% · 松油滑行省油':'油尽 · 靠惯性冲线'
      case 'skate':return '花式 '+this.tricks+' 段 · '+(this.lastTrick===this.index?'本段已完成':this.key('KeyY')+' 起跳')
      case 'rain':return Math.floor(this.score)+' 分 · '+(this.grace>0?'连击 ×'+this.multiplier.toFixed(1):'转向点按 '+this.key('Space'))
    }
  }
  private hud(dt:number){
    const {h,gate:g,route:r}=this
    if((this.refresh-=dt)<=0){
      this.refresh=.083
      const remaining=Math.ceil(this.q.limit-this.total)
      this.display=this.q.title+' · '+(this.index+1)+'/'+r.points.length+' · '+remaining+' 秒'
      const metric=this.meter()
      this.hint=this.action&&metric?this.action+' · '+metric:this.action||metric
    }
    h.target(g.pos,g.label)
    h.status(this.display,this.hint,this.index/r.points.length,82)
  }
  after(dt:number,time:number){
    if(!this.active||!this.h.playable)return
    const {vehicle:v,gate:g,h}=this
    if(!v||v!==h.g.active)return this.fail('已离开指定载具，可以重新发车')
    this.time+=dt
    if(this.total>this.q.limit)return this.fail('时间到 · 已完成 '+this.index+'/'+this.route.points.length+' 段')
    const {x,z}=v.pos
    if(hypot(x-this.lastX,z-this.lastZ)>2.1)return this.fail('已离开赛道，请从起点重新发车')
    const dx=x-g.pos[0],dz=z-g.pos[2]
    if(this.car&&this.car===v)this.drive(this.car,dt,time,dx,dz)
    if(!this.active)return
    const {action}=g
    if((action==='reverse'||action==='bay')&&this.car)this.parking(this.car,dt,dx,dz)
    if(action==='gate'||action==='back'||action==='bag'){
      const f=crossing(g,this.lastX,this.lastZ,v,this.id==='skate'?2.15:1.25)
      if(f!==undefined&&f>=0){
        if(this.id==='hill'&&this.index+1===this.route.points.length)this.place=this.pack.result(f)
        if(action==='bag'){this.bags++;h.say('捡回第 '+this.bags+' 袋',650)}
        this.pass()
      }else if(action==='bag'&&dx>1.25){
        h.say('漏了一袋 · 继续向前',720)
        this.pass()
      }else if(f!==undefined&&action!=='bag')h.say(f===wrongWay?'车头朝东，倒车穿门':'漏门了，退回标记前再穿一次',1600)
    }
    this.lastX=x;this.lastZ=z
    if(this.active)this.hud(dt)
  }
}
