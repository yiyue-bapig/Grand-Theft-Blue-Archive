import type {Campus,Module} from './campus-api'
import type {Car} from './motors-chassis'
import {abs,clamp,max,sat,smooth} from './math'

// Settings are shared by the sandbox and the editor. Keep road conditions
// separate from workshop tyres and from voluntary arcade elasticity.
export default function(h:Campus):Module{
  const {fleet,climate}=h.g
  let elastic=0,traction=1,air=0,previous:Car|null=null,pool=0,impactWait=0
  let flats=0,parts=0,faults=0
  const faultsOf=(c:Car)=>(c.wear.engine>.45?1:0)|(c.wear.strut>.45?2:0)
  const active=()=>fleet.transferring?null:fleet.active
  const right=(car:Car|null=active())=>{
    if(!car?.body.active||!car.overturned||car.wear.disabled)return false
    if(car.right()){
      h.cue('suspension',car.pos,.46)
      return true
    }
    if(car!==active())return false
    const panels=car.wear.save(),condition=car.wear.condition()
    if(fleet.recover()){
      car.wear.restore(panels,condition)
      fleet.relight()
      h.say('车旁空间不足，已将车辆移到附近道路。')
      return true
    }
    return false
  }
  h.on('car:right',right)
  h.on('car:repair',(car:Car|null=active())=>!!car&&fleet.repair(car))
  h.on('car:puncture',(i:number,car:Car|null=active())=>!!car?.body.active&&car.puncture(i))
  h.on('car:jump',(height=2.6)=>active()?.jump(height)??false)
  h.on('car:roll',(amount=1)=>active()?.rollOver(amount)??false)
  h.on('car:bounce',(n?:number)=>{
    if(typeof n==='number'&&Number.isFinite(n)){
      elastic=sat(n)
      if(fleet.active)fleet.active.elasticity=elastic
    }
    return elastic
  })
  h.on('car:grip',(n?:number)=>{
    if(typeof n==='number'&&Number.isFinite(n))traction=clamp(n,.35,1.25)
    return traction
  })
  function tick(dt:number){
    const car=active()
    if(previous!==car){
      if(previous)previous.elasticity=previous.puddle=0
      previous=car
      impactWait=air=pool=0
      flats=car?.wear.flat??0
      parts=car?.wear.lost??0
      faults=car?faultsOf(car):0
    }
    // Residual water still reduces braking after the rain stops. Snow
    // follows the accumulation on the street instead of the cloud switch.
    const wet=climate.wetness??0,cover=climate.cover??0
    const grip=1-max(.17*wet+.074*(climate.rain??0),.425*cover+.067*(climate.snow??0))
    const depth=car&&wet>.12&&car.grounded?h.call<number>('festival:pool',car.pos)??0:0
    pool+=clamp(sat(depth)-pool,-dt*2.7,dt*7.4)
    const flags=h.call<{gravity?:number;elastic?:boolean}|undefined>('action:flags')
    const scale=flags?.gravity
    const gravity=typeof scale==='number'&&Number.isFinite(scale)?clamp(scale,.24,1.65):1
    for(const c of fleet.all){
      const player=c===car
      c.gravityScale=gravity
      c.elasticity=flags?.elastic?1:player?elastic:0
      c.puddle=player?pool:0
      c.weatherGrip=grip*(player?traction*(1-.33*pool*smooth(4,18,abs(c.speed))):1)
    }
    impactWait=max(0,impactWait-dt)
    if(!car?.tumbling||car.wear.disabled)return
    if(car.overturned){
      if(h.hit('KeyF')){h.use('KeyF');right(car)}
      else if(h.playable)h.offer('扶正车辆',()=>right(car),96)
    }
  }
  function after(dt:number){
    const car=active()
    if(!car)return
    const flat=car.wear.flat,lost=car.wear.lost
    const current=faultsOf(car),fresh=current&~faults
    const punctured=flat&~flats,broken=lost&~parts
    if(car===previous&&h.playable&&!car.wear.disabled&&(punctured||broken&1792||fresh)){
      if(punctured){
        const pos=punctured&8?'左前':punctured&4?'右前':punctured&2?'左后':'右后'
        h.say?.(pos+'轮爆胎，车辆会跑偏。减速后可在车库修理。')
        h.cue('carBreak',car.pos,.68)
      }else if(fresh)h.say?.(fresh===3?'动力和悬挂受损，可在车库修理':fresh===1?'发动机受损，动力下降':'悬挂受损，车辆可能跑偏',1980)
      else if(broken&1792)h.say?.(broken&1024?'引擎盖已脱落':'车门已脱落',1540)
    }
    flats=flat;parts=lost;faults=current
    if(car.impact>2.5&&impactWait<=0){
      impactWait=.31
      h.call('car:impact',car,car.impact,car.hit)
    }
    if(!car.grounded)air+=dt
    else if(air>0){
      if(air>.17)h.call('car:land',car,car.landingSpeed,air)
      air=0
    }
    if(car.tumbling&&!car.wear.disabled&&h.playable){
      if(car.overturned)h.status('车辆翻倒','扶正后可以继续驾驶',0,89)
      else h.status(car.righting?'正在扶正':'车辆翻滚中',car.righting?'稍候再起步':'等车身停稳后再操作',0,59)
    }else if(car.grounded&&pool>.42&&car.slide>.25&&abs(car.speed)>9&&h.playable)
      h.status('路面积水','松开油门，平稳转向',0,31)
  }
  return {tick,after,leave(){air=pool=impactWait=0;previous=null}}
}
