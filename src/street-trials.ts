import type {Vector3} from 'three'
import type {Campus} from './campus-api'
import type {Trial,TrialGroup,TrialRun} from './trial-api'
import type {Car} from './motors-chassis'
import type {PerformanceScore} from './task-rules'
import {abs,cos,half,max,min,sat,vec} from './math'
import {SetPieces} from './incident-art'
import {MotorShow,Pilot} from './incident-motors'
import {catalog,ground,near,type Plan} from './incident-routes'
import {lanePoint} from './motors-roads'

type Entry={at:Vector3,yaw:number,title:string,limit:number}
type Stage={
  drive(c:Car,dt:number,t:number,elapsed:number):void
  coasting?(dt:number,t:number,elapsed:number):void
  clear?():void
}
type BuildStage=(kit:SetPieces)=>Stage
const horn=(h:Campus)=>h.g.input.label('KeyH')
const pin=(h:Campus,i:number,p:Vector3|null,title='')=>h.call('action:pin','trial:'+i,p,'goal',title)
const complete=(h:Campus,stars:number,text:string,score=0)=>{
  if(stars)h.call('friend:react',h.pos,'cheer',14)
  h.finish(stars,stars?2+stars*2:0,text,Math.round(score))
}

// Walking into a booking never starts the clock on foot. Use the same
// checked parking placement as the road courses, including on the hilltop.
function drive(h:Campus,e:Entry,build:BuildStage):TrialRun{
  const {g}=h,{at,yaw,title,limit}=e
  let kit:SetPieces|undefined,stage:Stage|undefined,elapsed=0
  function seat(){
    if(g.active||!near(h.pos,at,6))return
    if(!g.fleet.restore('mini',at.x,at.y,at.z,yaw,g.walker)){
      h.say('发车位被占用，请移开车辆或驾驶自己的车到起点')
      return
    }
    g.actor.reset(yaw);g.lens.reset(yaw)
  }
  return {
    tick(dt,t){
      const c=g.fleet.active
      if(!stage){
        if(!near(h.pos,at,6)||!c||c.wear.disabled){
          h.target(at,'发车位')
          if(!g.active&&near(h.pos,at,6)&&g.walker.canBoard)h.offer('借用小车出发',seat,76)
          h.status(title,'驾驶汽车到发车位，可步行到场借车',0,78)
          return
        }
        stage=build(kit=new SetPieces(g.city))
        h.call('guide:clear')
      }
      elapsed+=dt
      if(elapsed>limit){complete(h,0,'时间到，挑战结束');return}
      if(!c||c.wear.disabled){
        stage.coasting?.(dt,t,elapsed)
        h.status(title,'换乘可驾驶的汽车 · 还剩 '+Math.ceil(limit-elapsed)+' 秒',undefined,78)
        return
      }
      stage.drive(c,dt,t,elapsed)
    },
    cancel(){stage?.clear?.();kit?.clear()}
  }
}

function rival(h:Campus,e:Entry,light:boolean){
  const track=h.g.fleet.roadMap.circuits[light?0:2],p=lanePoint()
  let origin=track.nearest(e.at)
  // Mountain and harbour traffic share the same avenue twice in opposite
  // directions. Project onto its eastbound section for the standing start.
  if(light){
    for(let m=0;m<track.length;m+=4){
      track.at(m,1,0,p)
      if(abs(p.x-e.at.x)<3&&abs(p.z+64)<1&&abs(p.yaw-half)<.1){origin=m+e.at.x-p.x-13;break}
    }
  }
  const plan:Plan={spec:catalog.find(s=>s[0]==='crown')!,id:'crown',track,origin,
    at:e.at,yaw:e.yaw,gates:[{pos:e.at,yaw:e.yaw,m:177}]}
  const show=new MotorShow(h,plan,true)
  if(light){
    const old=show.drivers[0]
    const d=show.drivers[0]=new Pilot(old.car,plan,13,h.pos.z>=-64?1.68:-1.68,19)
    d.placed=d.place(h.g.city,13,false)
    if(!d.placed)old.car.body.active=old.car.rig.root.visible=false
  }
  return show
}

function sprint(h:Campus,e:Entry,kit:SetPieces,ready:boolean):Stage{
  const end=vec(91,ground(h.g.city,91,-64),-64)
  const signal=vec(-66,ground(h.g.city,-66,-59.5),-59.5)
  kit.at('console',signal)
  const red=kit.at('amber',signal,1.95),green=kit.at('green',signal,1.95)
  green.visible=false
  let show:MotorShow|undefined,clock=-2.6,loss=0,runner:Car|undefined
  return {
    coasting(dt,t){
      if(!show)return
      clock+=dt
      red.visible=!(green.visible=clock>=0)
      show.step(dt,t,clock,clock>=0)
    },
    drive(c,dt,t){
      if(!show){
        h.target(e.at,'鸣笛线')
        h.status(e.title,'车头朝东，停稳按 '+horn(h)+' 鸣笛约战',0,78)
        if(!(ready||h.hit('KeyH')))return
        ready=false
        if(!near(e.at,c.pos,3.8)||c.body.s<.84||abs(c.speed)>1.25){h.say('请停在鸣笛线，朝东桥方向');return}
        show=rival(h,e,true)
        if(!show.drivers[0].placed){show.clear();show=undefined;h.say('另一条车道有车，稍候再鸣笛');return}
        kit.at('arch',end,0,half)
        pin(h,0,end,'东桥冲线')
        h.cue('play:count')
        runner=c
        loss=c.wear.integrity
      }
      const old=clock
      clock+=dt
      if(clock<0){
        if(!near(c.pos,e.at,4.9)||abs(c.speed)>2.1){complete(h,0,'抢跑 · 请等绿灯');return}
        if(Math.ceil(old)!==Math.ceil(clock))h.cue('play:count')
        h.status('红灯 · '+Math.ceil(-clock),'绿灯亮起再加速',1+clock/2.6,78)
      }else{
        if(old<0){red.visible=false;green.visible=true;h.cue('play:start')}
        h.target(end,'东桥冲线')
        const d=show.drivers[0],gap=c.pos.x-d.car.pos.x
        h.status('绿灯 · '+clock.toFixed(1)+' 秒',(gap>=0?'领先 ':'落后 ')+Math.round(abs(gap))+' 米',sat((c.pos.x-e.at.x)/164),78)
        if(c.pos.x>=end.x&&c.pos.x<end.x+2&&abs(c.pos.z-end.z)<4.35&&abs(c.pos.y-end.y)<1.8&&c.speed*c.body.s>.5){
          const stars=d.finished||gap<0?1:clock<12.5&&runner===c&&loss-c.wear.integrity<.05?3:2
          complete(h,stars,(stars>1?'抢先过线':'第二名')+' · '+clock.toFixed(2)+' 秒',stars*300+max(0,260-clock*12))
          return
        }
      }
      show.step(dt,t,clock,clock>=0)
    },
    clear(){show?.clear();pin(h,0,null)}
  }
}

type Gate=[number,number,string,number?]
function route(h:Campus,e:Entry,kit:SetPieces,hill:boolean):Stage{
  const places:Gate[]=hill?[
    [-187,-104,'坡脚左转',-half],[-196,-89,'西岸松林'],[-190,-65,'西岭弯心',.76],
    [-161,-35,'斜桥',.78],[-146,-5,'南埠路口'],[-112,12,'旧街冲线',half]
  ]:[
    [-121,-109,'西市'],[-196,-92,'西岭'],[172,-82,'北岸',half],[167,44,'南院',half],
    [e.at.x,e.at.z,'梅花园冲线',half]
  ]
  const gates=places.map(([x,z,name,yaw],i)=>{
    const p=vec(x,ground(h.g.city,x,z),z)
    const mesh=kit.at('arch',p,0,yaw)
    mesh.visible=hill?!i:i<places.length-1
    if(mesh.visible)pin(h,i,p,name)
    return {p,name,mesh}
  })
  let n=0,selected=-1,damage=0,prior=h.g.fleet.active!,health=prior.wear.integrity
  const prev=prior.pos.clone(),last=gates.length-1
  return {
    drive(c,dt,t,elapsed){
      const valid=c===prior&&prev.distanceToSquared(c.pos)<9&&abs(c.speed)>.55
      if(prior===c)damage+=max(0,health-c.wear.integrity)
      health=c.wear.integrity;prior=c;prev.copy(c.pos)
      let best=Infinity,next=n
      for(let i=0;i<gates.length;i++){
        const a=gates[i]
        if(!a.mesh.visible)continue
        const d=a.p.distanceToSquared(c.pos)
        if(d<best){best=d;next=i}
      }
      const goal=gates[next]
      if(next!==selected){h.call('guide',goal.p,goal.name);selected=next}
      h.target(goal.p,goal.name)
      const detail=(hill?'依次穿门 · ':n<last?'任选蓝门 · ':'返回发车点 · ')+n+'/'+gates.length+
        '　车损 '+Math.round(damage*100)+'%'
      h.status(e.title+' · '+Math.ceil(e.limit-elapsed)+' 秒',detail,n/gates.length,78)
      if(!valid||!near(c.pos,goal.p,4.68))return
      goal.mesh.visible=false
      pin(h,next,null)
      h.cue('play:hit')
      if(++n===gates.length){
        const par=hill?23:93,marks=h.call<PerformanceScore|undefined>('action:performance')
        const bonus=marks&&!marks.assisted?marks.points:0
        const adjusted=elapsed/par+damage*.95-min(.25,bonus/1300)
        const stars=adjusted<=1?3:adjusted<1.52?2:1
        complete(h,stars,elapsed.toFixed(1)+' 秒 · 车损 '+Math.round(damage*100)+'%',max(60,1350-500*adjusted))
      }else if(hill||n===last){
        gates[n].mesh.visible=true
        pin(h,n,gates[n].p,gates[n].name)
      }
    },
    clear(){gates.forEach((_,i)=>pin(h,i,null))}
  }
}

function duel(h:Campus,e:Entry,kit:SetPieces,driver?:Car):Stage{
  const show=driver?undefined:rival(h,e,false),car=driver??show!.drivers[0].car
  const traffic=car.traffic,cruise=traffic?.cruise
  if(traffic)traffic.cruise=max(14,traffic.cruise)
  const crown=kit.part('crown')
  let lead=0,passed=false,posted=-1
  const prev=h.pos.clone()
  function follow(dt:number,t:number,elapsed:number){
    show?.step(dt,t,elapsed,true)
    crown.visible=!show||show.drivers[0].placed
    if(!crown.visible)return false
    crown.position.copy(car.pos);crown.position.y+=car.rig.height+.53;crown.rotation.y=t
    if(t>posted){pin(h,0,car.pos,'车王');posted=t+.3}
    return true
  }
  return {
    coasting(dt,t,elapsed){
      follow(dt,t,elapsed)
      lead=max(0,lead-6*dt)
    },
    drive(c,dt,t,elapsed){
      if(!follow(dt,t,elapsed)){h.status('车王入场','请让出前方车道',0,78);return}
      if(car.wear.disabled||!car.body.active||driver&&(!traffic||driver.traffic!==traffic)){
        complete(h,0,'对手退出，约战结束');return
      }
      h.target(car.pos,'车王')
      const x=c.pos.x-car.pos.x,z=c.pos.z-car.pos.z
      const gap=x*car.body.s+z*car.body.c
      const valid=cos(c.yaw-car.yaw)>.56&&abs(x*car.body.c-z*car.body.s)<6.4&&abs(c.pos.y-car.pos.y)<1.8
      if(valid&&gap< -1&&gap> -26)passed=true
      const ahead=passed&&valid&&gap>2.7&&gap<49&&c.speed>4
      const distance=prev.distanceTo(c.pos)
      prev.copy(c.pos)
      lead=max(0,lead+(ahead&&distance<2?min(distance,23*dt):-6*dt))
      h.status(e.title+' · '+Math.ceil(e.limit-elapsed)+' 秒',!passed?'靠近皇冠车尾，准备超越':
        (gap>=49?'别甩开太远':'同向超越并领先')+' · '+Math.floor(lead)+'/60 米',sat(lead/60),78)
      if(lead>=60)complete(h,elapsed<12?3:elapsed<23?2:1,'领先 60 米 · '+elapsed.toFixed(1)+' 秒',1200-elapsed*18)
    },
    clear(){if(traffic)traffic.cruise=cruise!;show?.clear();pin(h,0,null)}
  }
}

function photo(h:Campus,e:Entry):Stage{
  const shots=new Set<string>(),v=vec()
  let score=0,air=0
  const moment=(c:Car)=>air>.15?'腾空':c.slide>.12&&abs(c.driftAngle)>.09?'漂移':c.speed>=16?'飞驰':''
  function shoot(){
    const {studio,fleet}=h.g,c=fleet.active
    if(!c||c.wear.disabled)return
    const kind=moment(c)
    if(!kind||shots.has(kind)){h.say(kind?'这项已收录，试试其他动作':'在腾空、漂移或飞驰中抓拍');return}
    const camera=studio.camera
    v.copy(c.pos);v.y+=c.rig.height*.52
    const d=v.distanceTo(camera.position)
    v.project(camera)
    if(abs(v.x)>.88||abs(v.y)>.82||abs(v.z)>1||d<1.95||d>26){
      h.say('调整摄影机，让车辆进入景框');return
    }
    shots.add(kind)
    score+=Math.round(500-130*(abs(v.x)+abs(v.y))-min(110,abs(d-6)*11))
    h.say('收录「'+kind+'」 · '+shots.size+'/2')
  }
  // Share the game's shutter and album, never capture or export on our own.
  h.on('photo',shoot)
  return {
    drive(c,dt,t,elapsed){
      air=c.grounded?0:air+dt
      if(shots.size===2){complete(h,score>=850?3:score>=700?2:1,[...shots].join(' + ')+' · 构图 '+score,score);return}
      const kind=moment(c)
      h.status(e.title+' · '+Math.ceil(e.limit-elapsed)+' 秒',(kind&&!shots.has(kind)?kind+'！按 '+h.g.input.label('KeyP')+' 再按空格拍摄':
        '抓拍两种 · 飞驰 58 km/h、漂移、腾空')+'　'+shots.size+'/2',shots.size/2,78)
    },
    clear(){h.off?.('photo',shoot)}
  }
}

export function streetTrials(h:Campus):TrialGroup{
  const trials:Trial[]=[]
  function add(id:string,title:string,desc:string,x:number,z:number,yaw:number,limit:number,
    build:(h:Campus,e:Entry,kit:SetPieces)=>Stage,level=0){
    const at=vec(x,ground(h.g.city,x,z,level),z),e={at,yaw,title,limit}
    const trial={id,title,desc,at,start:()=>drive(h,e,kit=>build(h,e,kit))}
    trials.push(trial)
    return {trial,e}
  }
  const light=add('light','红灯约战','山海大道西口朝东停稳，鸣笛约战。等绿灯，抢先冲过东桥前的蓝门。',-73,-62.2,half,60,(h,e,k)=>sprint(h,e,k,false))
  add('descent','茶园俯冲','从茶园山顶向西俯冲，下坡左转去南埠。漂移、腾空可追分，撞车扣分。',-168,-106,-1.5,68,(h,e,k)=>route(h,e,k,true),10.2)
  add('enduro','跨城耐力','从梅花园出发，自选顺序穿过四区蓝门后回到起点。导航推荐最近一站。',-112,12,half,218,(h,e,k)=>route(h,e,k,false))
  add('stuntphoto','特技抓拍','山海大道出发，飞驰、漂移、腾空任选两项。动作中按摄影键定格，构图后按空格拍摄。',-48,-62.2,half,112,photo)
  const king=add('duel','流动车王','从东岸出发或漫游时跟在行车后连按两次喇叭。超车后在对手前方保持同向行驶。',205.2,-39,0,52,duel)
  let responding:Car|undefined,until=0
  return {trials,
    reset(){responding=undefined;until=0},
    idle(){
      const c=h.g.fleet.active
      if(!c||c.wear.disabled)return
      const toot=h.hit('KeyH')
      if(c.body.s>.84&&abs(c.speed)<1.25&&near(c.pos,light.e.at,3.8)){
        h.status('红灯约战','按 '+horn(h)+' 鸣笛约战，开走即可忽略',undefined,18)
        if(toot)h.call('trial:join',{...light.trial,start:()=>drive(h,light.e,k=>sprint(h,light.e,k,true))})
        return
      }
      if(!toot)return
      for(const d of h.g.fleet.all){
        if(!d.traffic||!d.body.active||d.wear.disabled||d.speed<2||d.pos.distanceToSquared(c.pos)>18**2||
          cos(c.yaw-d.yaw)<.78||abs(c.pos.y-d.pos.y)>1.4)continue
        const x=d.pos.x-c.pos.x,z=d.pos.z-c.pos.z
        if(x*c.body.s+z*c.body.c<2||abs(x*c.body.c-z*c.body.s)>4.8)continue
        if(d===responding&&h.time<until){
          responding=undefined
          const e={...king.e,at:c.pos.clone()}
          h.call('trial:join',{...king.trial,at:e.at,start:()=>drive(h,e,k=>duel(h,e,k,d))})
        }else{
          responding=d;until=h.time+2.2
          h.say('车王回应 · 再按一次 '+horn(h)+' 发起超车挑战',2080)
        }
        return
      }
    }}
}
