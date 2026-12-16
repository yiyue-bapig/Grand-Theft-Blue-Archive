import type {Vector3} from 'three'
import type {City} from './city'
import type {RushRound,RushSession,RushSpec} from './rush-api'
import type {Car} from './motors-chassis'
import type {Smash} from './destruct-api'
import type {Gate,Trail} from './races-road'
import {Signs} from './races-signs'
import {altitudeHint,flightGate,flyThrough,type Pilot} from './rush-skygate'
import {lanePoint} from './motors-roads'
import {WATER} from './render'
import {destructionCourse} from './breakable-sites'
import {abs,atan2,clamp,cos,half,hypot,max,min,PI,sin,type Pt} from './math'

type Heat={level:number;arrest:number;seconds:number;escaping:boolean}
const west:Pt=[-74,.081,-64]
const speedStart:Pt=[-121.7,.069,-110]
const markers=new WeakMap<City,Signs>()
function signsFor(city:City){
  let cached=markers.get(city)
  if(!cached){
    cached=new Signs(city)
    markers.set(city,cached)
  }
  return cached
}
const roadY=(city:City,x:number,z:number)=>city.space.ground(x,z,.5,undefined,false).height
const dist=(p:Vector3,a:Pt)=>hypot(p.x-a[0],p.z-a[2])
const touches=(p:Vector3,g:Gate)=>abs(p.y-g.pos[1])<1.5&&dist(p,g.pos)<g.radius
const secs=(n:number)=>Math.max(0,n).toFixed(1)+' 秒'
const kmh=(car:Car)=>max(0,car.speed)*3.6
const taskNames=['大道','转弯','海岸']
const cleanup=(s:RushSession,fn:()=>void)=>{
  let done=false
  const dispose=()=>{if(!done){done=true;fn()}}
  s.cleanup(dispose)
  return dispose
}
const notice=(s:RushSession,title:string,detail:string)=>s.h.call('action:notice',title,detail)

// Reuse the existing race flag meshes. One trail belongs to one session and
// only the current checkpoint and two previews are attached to the scene.
function trail(start:Pt):Trail{
  return {start,yaw:half,points:[],origin:0,distance:0}
}
function gate(r:Trail,city:City,x:number,z:number,label:string,radius=4.55,yaw?:number){
  const last=r.points.at(-1)?.pos??r.start,d=hypot(x-last[0],z-last[2])
  r.distance+=d
  const facing=yaw??atan2(x-last[0],z-last[2])
  const g:Gate={pos:[x,roadY(city,x,z),z],yaw:facing,label,radius,action:'gate',
    facing,length:d,cumulative:r.distance,water:false}
  r.points.push(g)
  return g
}

// Off the road, test several short walks on the actual collision floor.
// Keep markers on this level of a bridge or on the same stretch of water.
function onFoot(s:RushSession,p:Vector3,yaw:number,water:boolean):Pt|undefined{
  const {space}=s.h.g.city
  for(const length of [25,14,8])for(const a of [0,.55,-.55,1.2,-1.2,2,-2,PI]){
    const dx=sin(yaw+a),dz=cos(yaw+a)
    let y=water?WATER:p.y,clear=true
    for(let step=1;step<=length;step++){
      const x=p.x+dx*step,z=p.z+dz*step
      if(abs(x)>254||abs(z)>228){clear=false;break}
      const hit=space.ground(x,z,y+.58,undefined,false)
      if(water&&hit.height>WATER-.54||!water&&(!hit.body||hit.height<y-.89||hit.body.feature==='prop'||hit.body.feature==='rail'||
        hit.body.feature==='roof'||hit.body.feature==='wall')){clear=false;break}
      if(!water)y=hit.height
      if(space.obstacle(x,y+.19,z,.31,1.4,s.h.g.active?.body)){clear=false;break}
    }
    if(clear)return [p.x+dx*length,y,p.z+dz*length]
  }
}

function pursuit(s:RushSession,endless:boolean):RushRound{
  const h=s.h,g=h.g,{city}=g,roads=g.fleet.roadMap,signs=signsFor(city)
  const route=trail(h.pos.toArray())
  const prev=h.pos.clone()
  const previousAir=prev.clone()
  const pilot=()=>h.call<Pilot|undefined>('flight:state')
  let elapsed=0,stage=0,stamps=0,moved=0,swaps=0,combo=0,phase=0
  let renew=0,offer=-1,refresh=0,ended=false,was=g.active,mode='',hint='',heading='',weather=false
  const dispose=cleanup(s,()=>{
    ended=true
    signs.hide()
    h.call('heat:floor',-1)
    if(weather)h.call('action:weather','clear',0,s.id)
  })
  const caught=(seconds:number)=>{
    if(ended)return
    // The patrol response can complete earlier in the very same physics tick.
    if(Number.isFinite(seconds))elapsed=max(elapsed,min(elapsed+.02,seconds))
    if(endless&&elapsed+1e-7>=20)return bank(true)
    ended=true
    s.fail('追逐结束 · 坚持 '+secs(elapsed)+(endless?'，满 20 秒可记分':''),Math.floor(elapsed))
  }
  function bank(stopped=false,down=false){
    if(ended)return
    ended=true
    if(endless){
      const seconds=Math.floor(elapsed+1e-7)
      s.finish(seconds>=90?3:seconds>=45?2:1,seconds,
        (down?'倒下送医':stopped?'追逐结束':'主动收分')+' · 坚持 '+seconds+' 秒 · 补给 '+stamps+' 次')
    }else{
      const score=750+stamps*120+Math.round(moved*.55)+min(4,swaps)*80
      s.finish(stamps>=4?3:stamps>=2?2:1,score,
        '坚持 75 秒 · 补给 '+stamps+' 次 · 行进 '+Math.round(moved)+' 米')
    }
  }
  function settle(){
    if(ended||elapsed+1e-7<20)return
    if(offer>=elapsed)return bank()
    offer=elapsed+2
    h.say('再按一次互动键，保留本次纪录',1700)
  }
  function point(f=pilot()){
    const p=h.pos,a=g.active,yaw=a?.yaw??g.walker.yaw
    const water=a?.kind==='boat'||g.walker.swimming
    route.points.length=0
    route.distance=0
    renew=elapsed+(endless?max(7.5,14-stage):14-stage*2)
    if(f){
      mode=f.mode
      previousAir.copy(f.position)
      const mark=flightGate(city,f,stamps)
      if(!mark){renew=elapsed+1;signs.hide();return}
      route.points.push(mark)
      route.distance=mark.length
      signs.set(route,0)
      return
    }
    let target:Pt|undefined
    if(!water&&a&&roads.nodes.length){
      const nearest=roads.nearest(p)
      if(hypot(p.x-nearest.x,p.z-nearest.z)<11){
        const distance=a.kind==='cycle'?37:clamp(abs(a.speed)*4.2+24,56,91)
        const {node}=roads.along(nearest,yaw,distance)
        target=[node.x,roadY(city,node.x,node.z),node.z]
        if(dist(p,target)<10||target[1]< -1)target=undefined
      }
    }
    target??=onFoot(s,p,yaw,water)
    mode=water?'water':a?'ride':'foot'
    if(!target){renew=elapsed+2;signs.hide();return}
    const item=gate(route,city,target[0],target[2],'补给圈',a?4.1:2.2,yaw)
    item.action='stop'
    item.water=water
    item.pos=target
    signs.set(route,0)
  }
  s.on('heat:caught',caught)
  const level=endless?5:3
  h.call('heat:floor',level)
  h.call('heat:set',level)
  notice(s,endless?'五星追逐':'三星起跑',endless?'满 20 秒可以结算，继续坚持刷新纪录':'每 25 秒升一星 · 可随时换车')
  point()
  return {
    dispose,
    tick(){
      if(!ended&&endless&&elapsed+1e-7>=20&&h.playable)
        h.offer(offer>=elapsed?'再次按下结算纪录':'连按两次结算纪录',settle,57)
    },
    after(dt){
      if(!ended&&g.combat?.hp===0){
        // Finish on the challenge's own clock before recovery clears the task.
        elapsed+=dt
        if(endless&&elapsed+1e-7>=20)return bank(true,true)
        ended=true
        return s.fail('倒下送医 · 坚持 '+secs(elapsed),Math.floor(elapsed))
      }
      if(ended||!h.playable&&!g.transferring)return
      elapsed+=dt
      const heat=h.call<Heat|undefined>('heat:state')
      const flight=pilot()
      const p=h.pos,ride=g.active,d=p.distanceTo(prev)
      prev.copy(p)
      if(d<max(2,dt*55))moved+=d
      if(ride&&ride!==was){
        if(was)swaps++
        was=ride
        renew=0
      }
      if(!endless&&elapsed>=75-1e-7)return bank()
      const now=Math.floor((elapsed+1e-7)/(endless?20:25))
      if(now>stage){
        stage=now
        renew=0
        if(!endless){
          h.call('heat:floor',3+stage)
          notice(s,'追逐升级 · '+(3+stage)+' 星',stage===2?'最后 25 秒':'补给圈每 12 秒换位')
        }else{
          phase=stage%3
          // Owner-scoped weather will refuse to replace a player's existing
          // weather event. Matching ownership is required to clear it, too.
          const changed=phase!==0&&h.call('action:weather',phase===1?'blackout':'storm',min(16,9+stage),s.id)===true
          weather||=changed
          const effect=changed?(phase===1?'临时停电 · ':'暴雨横风 · '):''
          notice(s,'五星坚持 · '+Math.floor(elapsed+.01)+' 秒',effect+
            (flight?'空中穿圈延续连击':phase===1?'穿圈可补满氮气':phase===2?'通过补给圈可修车':'维持连击 · 补给圈加速轮换'))
        }
      }
      const current=route.points[0],nextMode=flight?.mode??(ride?.kind==='boat'||g.walker.swimming?'water':ride?'ride':'foot')
      if(current&&mode===nextMode&&d<3&&(flight?flyThrough(flight,current,previousAir):touches(p,current))){
        stamps++
        combo++
        if(flight){
          notice(s,'空中穿环 ×'+combo,'累计 '+stamps+' 圈')
        }
        if(g.fleet.active){
          if(g.nitro.power<.06)g.nitro.readyRace()
          if((endless?phase===2:combo%3===0)&&g.fleet.active.wear.integrity<1)
            h.call('car:repair',g.fleet.active)
        }
        h.call('action:score','collect',min(230,80+combo*15),'补给连圈',p,combo)
        h.cue('play:hit')
        point(flight)
      }else if(elapsed>=renew||nextMode!==mode){
        if(elapsed>=renew)combo=0
        point(flight)
      }
      if(flight)previousAir.copy(flight.position)
      const marker=route.points[0]
      if(marker)s.target(marker.pos,(flight?'空中圈 · '+altitudeHint(flight,marker):endless&&phase===2&&g.fleet.active?'修车圈':'补给圈')+' · '+Math.ceil(renew-elapsed)+' 秒')
      if((refresh-=dt)<=0){
        refresh=.09
        const level=heat?.level??g.fleet.stars
        heading=(endless?'全城公敌 · '+Math.floor(elapsed)+' 秒':'极速逃亡 · 剩 '+Math.ceil(75-elapsed)+' 秒')
        const action=endless&&elapsed>=20?'双按 '+g.input.label('KeyE')+' 收分':'补给 '+stamps+' 次'
        hint=level+' 星 · 围堵 '+Math.round((heat?.arrest??0)*100)+'% · '+action
        if(flight)hint+='\n离地 '+Math.round(flight.height)+' 米'+(flight.grounded?' · '+g.input.label('KeyW')+' 起飞':'')
      }
      const next=elapsed<20?20:elapsed<45?45:elapsed<90?90:Math.ceil(elapsed/20)*20
      s.status(hint,endless?elapsed/next:elapsed/75,heading)
    }
  }
}

// Preserve a player's arriving car when possible. The start line, unlike
// unobstructed free driving, has to fit the complete stationary chassis.
function grid(s:RushSession,at:Pt,yaw:number,model:'sedan'|'suv'){
  const h=s.h,g=h.g,{fleet,city}=g
  const density=fleet.density,flow=fleet.freeResponse
  const signs=signsFor(city)
  let car:Car|null=null,stock=false
  const dispose=cleanup(s,()=>{
    signs.hide()
    if(car&&stock)h.call('car:stock',car,false)
    fleet.freeResponse=flow
    fleet.trafficLevel(density)
  })
  fleet.freeResponse=false
  fleet.trafficLevel(0)
  const current=fleet.active
  if(current&&!current.wear.disabled&&!current.tumbling&&!current.police){
    car=current
  }else if(h.go(at,yaw)&&h.call('car:spawn',model))car=fleet.active
  if(car){
    const [x,,z]=at
    for(const back of [0,5,9,14])for(const side of [0,-1.73,1.73]){
      const u=x-sin(yaw)*back+cos(yaw)*side,v=z-cos(yaw)*back-sin(yaw)*side
      const y=roadY(city,u,v)
      if(y< -1||!car.clear(u,y,v,yaw,.055)||!car.supported(u,y,v,yaw,-1))continue
      h.call('car:detach')
      stock=h.call('car:stock',car,true)!==false
      car.place(u,y,v,yaw)
      car.suspension(1/60)
      car.sync()
      g.walker.pos.copy(car.rig.seat).applyQuaternion(car.rig.root.quaternion).add(car.pos)
      g.walker.yaw=g.walker.motion.yaw=yaw
      g.lens.reset(yaw)
      g.presentation.snap(fleet.all,g.rides.all,g.walker.pos,yaw)
      g.nitro.readyRace()
      return {dispose,car,signs}
    }
  }
  s.fail('发车位被占用，请清空附近道路再试')
  return {dispose,car:null,signs}
}

// Through the first junction the route is shared. Crossing in the northern
// or southern lane commits to a different section of the actual road circuit.
function speed(s:RushSession):RushRound{
  const h=s.h,g=h.g,{fleet,city}=g
  const {dispose,car,signs}=grid(s,speedStart,0,'sedan')
  if(!car)return {dispose}
  const route=trail(speedStart)
  const east=fleet.roadMap.circuits.at(-1)
  if(!east){s.fail('东岸赛道无法使用');return {dispose}}
  const start=east.nearest({x:133,z:-64})
  for(const [x,z] of [[-121,-89],[-113,-74],[-97,-65],[-63,-64],[-23,-64],[14,-64]])
    gate(route,city,x,z,x<-95?'西市南弯':'山海大道')
  const fork=gate(route,city,54,-64,'选线 · 左北右南')
  gate(route,city,91,-64,'东桥入口')
  gate(route,city,123,-64,'东桥出口')
  let index=0,stage=0,limit=66,threshold=25,finalLeg=999,coast=''
  let time=0,buffer=5,slow=0,grace=3,ended=false,warning=false,refresh=0,text='',head=''
  const last=car.pos.clone(),paint=()=>signs.set(route,index)
  const branch=(north:boolean)=>{
    const dir=north?1:-1,q=lanePoint()
    const stations=north?[7,18,40,65,79,95,119,145,172]:
      [10,41,71,96,109,123,144,161,174,186,207,229,251]
    coast=north?'北弯':'南弯'
    if(!north)limit+=8
    finalLeg=route.points.length+stations.length-3
    for(const [i,d] of stations.entries()){
      east.at(start+d*dir,dir,0,q)
      const name=i===stations.length-1?'滨海终点':i>=stations.length-3?'滨海直道':coast
      gate(route,city,q.x,q.z,name,4.85,q.yaw)
    }
    notice(s,coast+'路线',north?'过桥向左转':'过桥向右转 · 南线延长 8 秒')
  }
  const fail=(reason:string)=>{
    ended=true
    s.fail(reason+' · 已过 '+index+' 门')
  }
  const win=()=>{
    ended=true
    const pace=route.distance/max(1,time)*3.6
    const stars=pace>=49&&slow<=4?3:pace>=36?2:1
    const score=Math.round(pace*40+max(0,500-slow*50)+stars*450)
    s.finish(stars,score,coast+' · 均速 '+Math.round(pace)+' 公里/时 · '+secs(time))
  }
  fleet.trafficLevel(.34)
  paint()
  notice(s,'起步保护 3 秒','最低 25 公里/时 · 达标可补回 5 秒缓冲')
  return {
    dispose,
    after(dt){
      if(ended||!h.playable)return
      if(fleet.active!==car||car.wear.disabled)return fail('已离开比赛用车')
      if(last.distanceToSquared(car.pos)>max(2.5,52*dt)**2)return fail('已离开赛道')
      last.copy(car.pos)
      const speed=kmh(car)
      time+=dt
      if(time>=limit)return fail('全程时间到')
      if(grace>0)grace=max(0,grace-dt)
      else if(speed+1e-5<threshold){
        slow+=dt
        buffer-=dt
        if(buffer<=0)return fail('低速缓冲用尽')
        if(!warning&&buffer<=2.25){
          h.cue('play:miss')
          notice(s,'低速警告','加速至 '+threshold+' 公里/时')
          warning=true
        }
      }else{
        buffer=min(5,buffer+dt*.75)
        if(buffer>3)warning=false
      }
      const gate=route.points[index]
      if(touches(car.pos,gate)&&car.speed>0&&cos(car.yaw-gate.yaw)>-.25){
        if(gate===fork)branch(car.pos.z< -64)
        if(++index===route.points.length)return win()
        const upcoming=index>=finalLeg?2:coast?1:0
        if(stage!==upcoming){
          stage=upcoming
          threshold=stage===1?32:40
          fleet.trafficLevel(stage===1?.67:1)
          if(stage===2)notice(s,'滨海冲刺 · 车流增多','最低 40 公里/时')
        }
        buffer=min(5,buffer+.6)
        h.cue('play:hit')
        refresh=0
        paint()
      }else if(dist(car.pos,gate.pos)>81)return fail('漏过标记，偏离路线')
      const mark=route.points[index]
      s.target(mark.pos,mark.label)
      if((refresh-=dt)<=0){
        refresh=.075
        head='生死时速 · '+(stage===1?coast:taskNames[stage])+' · '+Math.ceil(limit-time)+' 秒'
        text=Math.floor(speed)+' / '+threshold+' 公里/时 · '+(grace?'保护 '+secs(grace):'缓冲 '+secs(buffer))
      }
      s.status(text,buffer/5,head)
    }
  }
}

let generation=0
function smash(s:RushSession):RushRound{
  const h=s.h,g=h.g,{city}=g
  const field=grid(s,west,half,'suv')
  const {car,signs}=field
  if(!car)return {dispose:field.dispose}
  const prefix='rush-smash/'+(++generation)+'/'
  const targets=new Map<string,number>(),hits=[0,0,0],left=[0,0,0]
  const route=trail(west)
  const labels=['木箱阵','果摊阵','茶桌阵']
  const last=car.pos.clone()
  let time=0,count=0,score=0,chain=0,longest=0,until=0,off=0,index=-1
  let ended=false,refresh=0,text='',heading=''
  const dispose=cleanup(s,()=>{
    ended=true
    targets.clear()
    h.call('world:clear',prefix)
    field.dispose()
  })
  function fail(why:string){
    ended=true
    s.fail(why+' · 命中 '+count+' 件',score)
  }
  // Only actual breaks credited to this player in this session count. Scene
  // props, detached fragments and repeated reports cannot grant more points.
  s.on('world:smash',(e:Smash)=>{
    if(ended||!e)return
    const layer=targets.get(e.id)
    if(layer===undefined)return
    targets.delete(e.id)
    left[layer]--
    if(!e.player)return
    count++
    chain=until>=time?chain+1:1
    longest=max(longest,chain)
    until=time+4.5
    const base=clamp(e.score||80,40,300)
    const reaction=1+min(6,max(0,(e.chain||1)-1))*.1
    score+=Math.round(base*(1+.25*layer)*reaction*(1+min(10,chain-1)*.12))
    if(++hits[layer]===2){
      score+=150
      notice(s,labels[layer]+'达标','本段加 150 分 · 连击 '+chain)
      if(g.nitro.power<.06)g.nitro.readyRace()
    }
    refresh=0
  })
  const centers=[-49,6,59]
  const sites=destructionCourse(city)
  // A parked car can outlive the mission that left it here. Shift the
  // complete cluster along its lane without moving that car or other props.
  for(let j=0;j<3;j++){
    const row=sites.filter(site=>abs(site.x-centers[j])<5)
    const dx=[0,6,-6,11,-11].find(n=>row.every(a=>!city.space.obstacle(a.x+n,a.y+.12,a.z,1.1,1.67)))
    if(dx===undefined){
      fail(labels[j]+'旁有障碍，请清出空位')
      return {dispose}
    }
    if(dx){
      centers[j]+=dx
      for(const a of row){
        a.y+=roadY(city,a.x+dx,a.z)-roadY(city,a.x,a.z)
        a.x+=dx
      }
    }
  }
  for(const site of sites){
    const id=h.call<string>('world:spawn',site.kind,[site.x,site.y,site.z],site.yaw,prefix+site.id)
    if(!id||targets.has(id)){
      fail('赛场没有足够的物件空位')
      return {dispose}
    }
    const layer=site.x< -20?0:site.x<32?1:2
    targets.set(id,layer)
    left[layer]++
  }
  // Optional off-centre gates reward a tighter slalom line.
  const lanes:Gate[]=[]
  for(let j=0;j<3;j++){
    gate(route,city,centers[j],-64,labels[j],3.35,half)
    if(j<2)lanes.push(gate(route,city,j?32:-22,j?-61.55:-66.45,(j?'右':'左')+'侧加分门 · +550',1.48,half))
  }
  let passed=0,bonuses=0
  const end=gate(route,city,91,-64,'冲线',5.25,half)
  notice(s,'三段连锁赛','每段至少 2 件 · 共 12 件后冲线')
  return {
    dispose,
    after(dt){
      if(ended||!h.playable)return
      if(g.fleet.active!==car||car.wear.disabled)return fail('比赛用车无法继续')
      if(last.distanceToSquared(car.pos)>max(2.5,dt*52)**2)return fail('车辆离开赛场')
      last.copy(car.pos)
      time+=dt
      if(time>55)return fail('比赛时间到')
      if(time>until)chain=0
      const p=car.pos
      off=p.x< -98||p.x>113||abs(p.z+64)>12?off+dt:0
      if(off>=5)return fail('驶出赛场')
      let next=3,nearest=Infinity
      for(let j=0;j<3;j++){
        if(hits[j]+left[j]<2)return fail('该段剩余目标不足，请重试')
        if(hits[j]<2){next=j;break}
        const d=abs(p.x-centers[j])
        if(count<12&&left[j]&&d<nearest){nearest=d;next=j}
      }
      if(count+targets.size<12)return fail('剩余目标不足，请重试')
      const lane=lanes[passed]
      if(lane&&hits[passed]>=2&&car.speed>0&&touches(p,lane)){
        passed++
        bonuses++
        score+=550
        h.cue('play:hit')
        h.call('action:score','collect',180,'穿越加分门',p,bonuses)
        notice(s,'加分门 · +550','命中 '+bonuses+' / 2')
      }else if(lane&&p.x>lane.pos[0]+lane.radius)passed++
      const side=next===passed+1&&passed<2
      const active=side?2*passed+1:next===3?5:next*2
      if(active!==index){
        index=active
        signs.set(route,index)
        refresh=0
      }
      if(next===3&&touches(p,end)){
        ended=true
        const stars=count>=21&&longest>=8?3:count>=16?2:1
        score+=Math.round((55-time)*12)+80*longest
        s.finish(stars,score,'击破 '+count+'/24 · 最长 '+longest+' 连 · 加分门 '+bonuses+'/2 · '+secs(time))
        return
      }
      const mark=route.points[index]
      s.target(mark.pos,side||next===3?mark.label:mark.label+' · 本段 '+hits[next]+' 件')
      if((refresh-=dt)<=0){
        refresh=.08
        heading='极限破坏赛 · '+Math.ceil(55-time)+' 秒 · '+score+' 分'
        text=off?'请返回赛场 · '+secs(5-off):'命中 '+count+'/24 · '+(chain?chain+' 连 · '+secs(until-time):'间隔 4.5 秒内续连')
      }
      s.status(text,min(1,count/24),heading)
    }
  }
}

const specs:RushSpec[]=[
  {id:'escape',title:'极速逃亡',area:'山海大道东口',at:[75,.081,-62.18],
    description:'从三星开始坚持 75 秒，每 25 秒升一星。可步行、开车或在手机的空中漫游中起飞。穿过 2 / 4 个补给圈获二星 / 三星，空中穿环也可延续连击。',start:s=>pursuit(s,false)},
  {id:'wanted',title:'全城公敌',area:'六和阁东岸',at:[205.25,.093,-45],
    description:'全程五星，巡查员会主动攻击。穿过补给圈可延续连击。坚持 20 / 45 / 90 秒获一至三星。满 20 秒后连按两次互动键收分，被捕或倒下时自动结算。',start:s=>pursuit(s,true)},
  {id:'speed',title:'生死时速',area:'西市北街',at:speedStart,
    description:'三段最低车速 25、32、40 公里/时。低速 5 秒缓冲，达标回充。东桥前左走北线、右走南线。均速 36 得二星，49 且累计低速不超 4 秒得三星。',start:speed},
  {id:'smash',title:'极限破坏赛',area:'山海大道西口',at:west,
    description:'55 秒内每段击破至少 2 件，共 12 件后冲线。间隔 4.5 秒内续连，穿侧门另加 550 分。16 件得二星，21 件且达到 8 连得三星。',start:smash}
]
export default specs
