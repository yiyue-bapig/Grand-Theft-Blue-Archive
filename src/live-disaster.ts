import type {Vector3} from 'three'
import type {Campus,Module,Page} from './campus-api'
import {abs,clamp,cos,max,min,sat,sin,smooth,vec} from './math'
import {WATER} from './render'
import {exposed} from './climate-surfaces'
import {StreetResponse} from './disaster-street'
import {WeatherBursts} from './disaster-fx'
import type {Smash} from './destruct-api'
import {outageHours,outageTime} from './outage'

type Mode='storm'|'blackout'
type Weather={mode:Mode,owner:string,left:number,wind:Vector3}
const names={storm:'强风暴雨',blackout:'全城停电'}
const player='player'
const secondsLeft=(w:Weather)=>Math.ceil(w.left)+' 秒'

export default function(h:Campus):Module{
  const {g}=h,{studio,city,walker:w,climate}=g
  const street=new StreetResponse(h),air=new WeatherBursts(h)
  let state:Weather|null=null,span=90,duration=90
  let above=false,landing=0,x=0,z=0,altitude=0
  const wind=vec(),test=vec()
  function sample(t:number){
    if(state?.mode==='storm'){
      const strength=20+4.85*sin(t*1.432)+2.15*sin(t*3.26+.76)
      const angle=.302+.199*sin(.711*t)+.085*sin(t*1.36)
      wind.set(cos(angle)*strength,0,sin(angle)*strength)
    }else wind.setScalar(0)
    studio.u.stormWind.value.copy(wind)
  }
  function clear(announce:boolean){
    const last=state
    if(!last)return
    state=null
    street.clear()
    air.stop()
    sample(h.time)
    climate.overrideWeather('',h.time)
    studio.setBlackout(false)
    if(!announce)return
    h.call('storm:changed','clear',0,last.owner)
    if(last.owner===player)h.call('action:notice',last.mode==='blackout'?'全城恢复供电':'阵风减弱 · 道路恢复',
      last.mode==='blackout'?'建筑照明与街灯恢复正常':'已恢复原天气')
  }
  function change(mode:string,seconds=90,owner?:string){
    if(mode==='clear'){
      if(state&&owner!==undefined&&owner!==state.owner)return false
      clear(true)
      return true
    }
    if(mode==='blackout'&&!outageHours(studio.hour))return false
    const source=owner??player
    if(mode!=='storm'&&mode!=='blackout'||!Number.isFinite(seconds)||seconds<=0||
      typeof source!=='string'||!source||source.length>48||state&&state.owner!==source||h.call('editor:active'))return false
    if(state&&state.mode!==mode)clear(false)
    duration=clamp(seconds,1,900)
    if(state){
      state.left=duration
      return true
    }
    state={mode,owner:source,left:duration,wind}
    sample(h.time)
    climate.overrideWeather(mode,h.time)
    studio.setBlackout(mode==='blackout')
    street.deploy(mode==='storm')
    h.call('storm:changed',mode,duration,source)
    if(source===player)h.call('action:notice',names[mode]+' · '+secondsLeft(state),
      mode==='storm'?'留意路障 · 按白色箭头绕行':'靠近蓝色应急灯点亮 · 手机可开随身灯')
    return true
  }
  // Add wind before the ordinary swept movement. A roof, a transfer,
  // a seated animation or a flight controller owns its own movement.
  function push(dt:number){
    if(!h.playable||g.transferring||h.call('action:fly'))return
    const p=h.pos
    if(p.y>85||p.y<WATER-1.38||!exposed(city,p.x,p.z,p.y+.11))return
    const car=g.fleet.active,ride=g.rides.active
    if(car){
      if(car.tumbling||car.wear.disabled)return
      const q=car.grounded?.119*smooth(.43,7,abs(car.speed)):.198
      car.vel.addScaledVector(wind,dt*q)
      if(street.flooded(p)&&car.grounded){
        const drag=1-min(.16,.94*dt)
        car.speed*=drag;car.vel.x*=drag;car.vel.z*=drag
      }
    }else if(ride){
      if(abs(ride.speed)>.7||ride.kind==='boat'){
        const b=ride.body
        ride.speed+=dt*(wind.x*b.s+wind.z*b.c)*.029
        ride.angular+=dt*(wind.x*b.c-wind.z*b.s)*.026
        if(ride.kind!=='boat'&&street.flooded(p))ride.speed*=1-min(.16,dt*.88)
      }
    }else if(!g.active){
      if(!w.grounded&&!w.swimming&&(w.motion.state==='jump'||w.motion.state==='fall')){
        w.vel.addScaledVector(wind,dt*.34)
      }else if(w.canBoard&&w.diveDepth<.23&&!w.motion.balance){
        const wet=street.flooded(p)
        const q=dt*(w.swimming?.021:w.motion.state==='crouch'?.002:.005+.016*sat(w.motion.speed/3))
        const k=max(1,w.stature)
        city.space.move(w.pos,wind.x*q,wind.z*q,.229*k,w.swimming?.73:1.63*k,.072)
        if(wet){w.vel.x*=1-dt*2;w.vel.z*=1-dt*2}
      }
    }
  }
  function status(front:Weather){
    if(!h.playable||h.task)return
    const storm=front.mode==='storm'
    const r=storm?street.nearby(h.pos,g.active?33:17):undefined
    const guide=r?r.name+' · 沿白箭头绕行':storm?'横风 '+wind.length().toFixed(1)+' 米/秒 · 屋内避风':
      studio.u.portableLight.value?'随身灯已亮 · 靠近蓝灯可点亮街边':'手机可开随身灯 · 走近蓝灯点亮'
    h.status(names[front.mode]+' · '+secondsLeft(front),guide,front.left/duration,r?47:17)
  }
  function portable(){
    if(state?.mode!=='blackout')return
    const lamp=studio.u.portableLight
    lamp.value=lamp.value?0:1
    h.cue('play:tick')
  }
  function setLamp(){
    if(!canPlant())return false
    const p=w.pos
    test.set(p.x+sin(w.yaw)*.98,p.y,p.z+cos(w.yaw)*.98)
    const hit=city.space.ground(test.x,test.z,p.y+.16,undefined,false)
    if(!hit.body||abs(p.y-hit.height)>.22||city.space.obstacle(test.x,p.y+.03,test.z,.32,1.43)){
      h.say('前方空间不足，换到平地再试')
      return false
    }
    test.y=hit.height
    street.temporary(test,60)
    w.greet('pick',test)
    h.cue('play:chime',test)
    h.say('前方应急灯已亮 · 60 秒')
    return true
  }
  function canPlant(){return state?.mode==='blackout'&&!g.active&&!g.transferring&&w.canBoard&&w.grounded&&!w.swimming}

  function page(p:Page){
    const event=state&&state.owner!==player,off=state?.mode==='blackout'
    p.title('风暴与停电',state?names[state.mode]+' · 剩余 '+secondsLeft(state):'原地开启 · 倒计时结束后自动恢复')
    if(state){
      if(event)p.text('当前天气随活动结束。活动期间可以使用应急照明。')
      else p.row(['继续',()=>h.resume()],['提前结束',()=>{change('clear',0,player);p.refresh()}])
      if(off){
        p.section('备用电源')
        p.row([studio.u.portableLight.value?'关闭随身灯':'开启随身灯',()=>{portable();p.refresh()},!!studio.u.portableLight.value],
          ['放置临时灯',()=>{if(setLamp())h.resume()},false,!canPlant()])
        p.text('临时灯照亮前方 60 秒。走近街边的蓝灯，按 '+g.input.label('KeyE')+' 可免费点亮。')
      }else{
        p.text('风速 '+wind.length().toFixed(1)+' 米/秒 · 遇积水会减速。蹲下可以减轻风力，屋内不受影响。')
        for(const r of street.open)p.text(r.name+' · 半幅绕行，留意黄色警示灯和白色箭头。')
      }
    }
    if(event)return
    p.section('持续时间')
    const choose=(n:number):[string,()=>void,boolean]=>[n+' 秒',()=>{span=n;p.refresh()},n===span]
    p.row(choose(45),choose(90),choose(180),choose(360))
    const launch=(mode:Mode)=>{
      if(!h.free||!change(mode,span,player)){h.say('请先结束当前活动');return}
      if(mode==='blackout')p.refresh()
      else h.resume()
    }
    p.item(names.storm,'强风会吹偏跳跃和驾驶。三条主路单侧设路障，另一侧可绕行。',()=>launch('storm'),
      state?.mode==='storm'?'重新计时':'开启',!h.free)
    const night=outageHours(studio.hour)
    p.item(names.blackout,outageTime+'。建筑和街灯熄灭，车灯与备用电源仍可用。天亮时自动恢复供电。',
      ()=>launch('blackout'),!night?'仅限夜间':off?'重新计时':'开启',!h.free||!night)
    p.text('临时环境不会改写天气或时间设置。切换场馆、上下车均保留倒计时。')
    p.button('四时灯会 · 常规天气与日程',()=>h.open('festival'))
  }
  const reset=()=>{clear(false);above=false;air.stop(true)}
  h.app('disaster','风暴与停电','风雨绕行、街灯和随身照明',page)
  h.on('action:weather',change)
  h.on('clock:daylight',()=>{if(state?.mode==='blackout')clear(true)})
  h.on('action:storm',()=>state)
  h.on('storm:roads',()=>street.open)
  h.on('storm:light',(p:Vector3,seconds?:number)=>state?.mode==='blackout'&&street.temporary(p,seconds))
  h.on('storm:lamp',()=>{portable();return !!studio.u.portableLight.value})
  h.on('storm:place',setLamp)
  h.on('storm:reset',reset)
  h.on('storm:splash',(p:Vector3,speed:number,mass?:number)=>air.splash(p,speed,mass))
  h.on('world:shock',(p:Vector3,k:number)=>air.shock(p,k))
  h.on('world:smash',(hit:Smash)=>{
    if(hit.kind==='bin'||hit.kind==='trash')air.spill(hit.pos,hit.power)
    if(hit.kind==='pole'&&studio.u.blackout.value<.5)g.fx?.cue('pole:off',hit.pos,hit.power)
  })
  return {
    tick(dt,t){
      if(state){
        state.left=max(0,state.left-dt)
        if(state.left<1e-6||state.mode==='blackout'&&!outageHours(studio.hour))clear(true)
        else{
          sample(t)
          const storm=state.mode==='storm'
          street.update(dt,storm)
          if(storm)push(dt)
          status(state)
        }
      }
      above=!g.active&&!g.transferring&&!w.swimming&&!w.grounded&&w.vel.y< -4.55&&w.pos.y>WATER
      if(above){x=w.pos.x;z=w.pos.z;altitude=w.pos.y;landing=-w.vel.y}
    },
    after(dt){
      // Catch the foot crossing the water surface before Walker settles at
      // its swimming height and zeroes vertical velocity. Ignore warps.
      if(above&&!g.active&&!g.transferring&&w.pos.y<=WATER&&w.pos.y<altitude&&
        abs(x-w.pos.x)+abs(z-w.pos.z)<1.35&&altitude-WATER<max(.86,landing*dt+.18)&&
        city.space.ground(w.pos.x,w.pos.z,WATER+.15,undefined,false).height<WATER)
        air.splash(w.pos,landing)
      above=false
      air.step(dt,state?.mode==='storm'?wind:undefined)
    },
    frame(_dt,t){air.frame(t,street,!!state,state?.mode==='storm'?wind:undefined)},
    leave(){above=false;air.stop(true)},
    reset
  }
}
