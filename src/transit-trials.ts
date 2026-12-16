import type {Campus} from './campus-api'
import type {TrialGroup,TrialRun} from './trial-api'
import type {Car} from './motors-chassis'
import type {Gate} from './races-road'
import {Signs} from './races-signs'
import {altitudeHint,flightGate,flyThrough,type Pilot} from './rush-skygate'
import {abs,angle,half,hypot,max,min,vec,type Pt} from './math'
import {WATER} from './render'

// A single cached marker, attached only during a run. Never spawn a vehicle
// until the player actually arrives at the start.
export function transitTrials(h:Campus):TrialGroup{
  const {g}=h,{city,fleet}=g
  const road=(x:number,z:number):Pt=>[x,city.space.ground(x,z,.5,undefined,false).height,z]
  const key=(k:string)=>g.input.label(k)
  const at=([x,y,z]:Pt,r:number,p=h.pos)=>abs(y-p.y)<1.6&&hypot(x-p.x,z-p.z)<r
  const warehouse=road(-104,13.5),avenue=road(12,-62.2),market=road(-68,-62.2)
  const launch:Pt=[-128,0,118]
  let signs:Signs|undefined
  function show(gate:Gate){
    signs??=new Signs(city)
    signs.set({start:gate.pos,yaw:gate.yaw,points:[gate],origin:0,distance:gate.length},0)
  }
  function stop(pos:Pt,radius:number,yaw=half){
    show({pos,yaw,facing:yaw,length:0,cumulative:0,label:'',action:'stop',radius,water:pos[1]===WATER})
  }
  const hide=()=>signs?.hide()
  function fail(reason:string){h.finish(0,0,reason)}
  function finish(seconds:number,stars:number,summary:string,bonus=0){
    h.finish(stars,2+stars*2,summary+' · '+seconds.toFixed(1)+' 秒',
      Math.round(stars*500+max(0,400-seconds*2)+bonus))
  }
  function score(label:string){
    h.cue('play:hit')
    h.call('action:score','collect',95,label,h.pos)
  }
  function driver(start:Pt,tow=false){
    const car=fleet.active
    if(car&&!car.wear.disabled&&(!tow||h.call('car:model',car)==='tow'))return car
    const name=tow?'救援车':'汽车'
    if(!g.active&&at(start,12)&&g.walker.canBoard)
      h.offer('调来'+name,()=>h.summon('sedan',true,tow?'tow':undefined),73)
    h.target(start,'车辆接应点')
    h.status('等待'+name,g.active?'请先下车换乘'+name:'到接应点按 '+key('KeyE')+' 调车，也可自行驾驶'+name,0,68)
  }
  function shipping(relay:boolean):TrialRun{
    const start=relay?market:warehouse,dest=relay?road(-119,91):road(92,-62.2)
    const pier=road(-125,130),water:Pt[]=[[-80,WATER,143],[-53,WATER,99],[0,WATER,93.65]]
    let cargo:Car|undefined,quality=100,time=0,leg=-1,yaw=0,wear=1,shown=false
    const limit=relay?156:85
    function unload(){if(cargo&&leg<0)h.call('car:gold',cargo,0)}
    return {cancel(){unload();hide()},tick(dt){
      if(!cargo){
        const car=driver(start)
        if(!car)return
        if(!at(start,10)){h.target(start,'返回装货区');h.status('等待装货','驶回起点附近装货',0,68);return}
        cargo=car;yaw=car.yaw;wear=car.wear.integrity
        h.call('car:gold',car,relay?86:54)
        stop(dest,4.6,relay?0:half)
        h.cue('play:count')
      }
      time+=dt
      if(time>limit)return fail('错过了交货时间')
      const left=Math.ceil(limit-time)+' 秒'
      if(leg<0){
        const c=cargo
        if(!c.body.active||c.wear.disabled||c.rig.root.userData.sinking)return fail('运货车辆损毁')
        // Integrate lateral load above the safe limit. The cargo stays
        // with this chassis even if its driver gets out of the car.
        const turn=abs(angle(c.yaw-yaw)*c.speed)
        const rough=turn>dt*9
        quality-=max(0,turn-dt*9)*1.3+max(0,wear-c.wear.integrity)*135
        wear=c.wear.integrity;yaw=c.yaw
        if(quality<=0)return fail('货物破损 · 弯前松开油门，避开碰撞')
        if(fleet.active!==c){
          h.target(c.pos,'载货车辆')
          h.status(left+' · 货物尚在车上','回到原车继续运输',quality/100,68)
          return
        }
        h.target(dest,relay?'研究所北门':'东桥收货点')
        const near=at(dest,4.6)
        h.status(left+' · 完好度 '+Math.ceil(quality)+'%',near?'停稳后交货':rough?'转弯过猛，减速护货':'自行选路 · 急转和碰撞损伤货物',quality/100,68)
        if(near&&abs(c.speed)<.85&&c.grounded)h.offer(relay?'卸货 · 换乘游船':'交付易碎品',()=>{
          if(!relay)return finish(time,quality>=86&&time<=42?3:quality>=58?2:1,'完好度 '+Math.ceil(quality)+'%',quality)
          unload();leg=0;hide();score('货物接驳')
        },76)
        return
      }
      if(g.rides.active?.kind!=='boat'){
        h.target(pier,'研究所码头')
        h.status(left+' · 换乘游船',g.active?'停稳按 '+key('KeyF')+' 下车，步行前往码头':'在码头按 '+key('KeyE')+' 调船或自行登船',.4,68)
        if(!g.active&&at(pier,8))h.offer('接驳游船',()=>h.summon('boat',true),74)
        return
      }
      const q=water[leg],last=leg===2
      if(!shown){stop(q,5.6,leg===1?2.47:half);shown=true}
      h.target(q,['西岬航标','竹林西滩','望竹台码头'][leg])
      h.status(left+' · 水路 '+(leg+1)+'/3',last?'在望竹台码头停稳交货':'驶入金色浮标圈',.4+leg*.2,68)
      if(at(q,5.6)){
        if(!last){leg++;shown=false;score('通过航标')}
        else if(abs(g.rides.active.speed)<1)h.offer('靠岸交货',()=>finish(time,time<=78&&quality>=75?3:time<=110?2:1,'水陆联运完成',quality),76)
      }
    }}
  }
  function tow():TrialRun{
    const dest=road(92,-62.2)
    let wreck:Car|null=null
    for(const x of [40,33,47,27]){
      wreck=h.call('car:add','mini',road(x,-62.2),half)
      if(wreck)break
    }
    const target=wreck
    if(!target)return {cancel:hide,tick(){fail('事故现场被占用，请清出停车位后重试')}}
    const data=target.rig.root.userData
    data.indicator=2;data.locked=true
    let time=0,connected=false,breaks=0,pulled=0
    const previous=target.pos.clone()
    return {
      cancel(){
        hide()
        if(h.call('car:towed')===target)h.call('car:detach')
        data.indicator=0;data.locked=false
        h.call('car:remove',target)
      },
      tick(dt){
        if(!target.body.active||target.wear.disabled||data.sinking)return fail('待救援车辆已损毁')
        data.locked=h.call('car:model')!=='tow'
        const truck=driver(avenue,true)
        if(!truck&&!time)return
        time+=dt
        if(time>130)return fail('救援超时')
        const line=h.call<Car|null>('car:towed')
        if(line!==target){
          if(connected){breaks++;connected=false;hide()}
          if(!truck)return
          h.target(target.pos,'双闪故障车')
          h.status('事故救援 · '+Math.ceil(130-time)+' 秒',line?'已误挂其他车辆，按 '+key('KeyY')+' 松钩':
            '车尾对准故障车，留 0.5～4 米，停稳按 '+key('KeyY')+' 挂钩',.18,68)
          return
        }
        if(!truck)return
        if(!connected){stop(dest,5.3);previous.copy(target.pos);connected=true}
        const step=previous.distanceTo(target.pos)
        if(step<2)pulled+=step
        previous.copy(target.pos)
        const near=at(dest,5.3,target.pos)
        h.target(dest,'东桥救援站')
        h.status('牵引 '+Math.floor(pulled)+' 米 · '+Math.ceil(130-time)+' 秒',
          near?'停车后交接，自动松钩':'轻踩油门，拖入金圈 · 过快转弯会脱钩',min(1,pulled/48),68)
        if(near&&abs(truck.speed)<.75&&abs(target.speed)<.8)
          h.offer('交接故障车',()=>finish(time,!breaks&&time<=55&&target.wear.integrity>.8?3:breaks<=1?2:1,'救援完成 · 脱钩 '+breaks+' 次'),76)
      }
    }
  }
  function flight():TrialRun{
    const prev=vec()
    let gate:Gate|undefined,time=0,count=0,next=0
    return {cancel:hide,tick(dt){
      const f=h.call<Pilot&{transfer:number;integrity:number}|null>('flight:state')
      if(!f){
        if(time)return fail('试飞中断')
        h.target(launch,'南埠停机坪')
        h.status('高空穿越',g.active?'请先下车，给机身留出空间':'到停机坪按 '+key('KeyE')+' 登机',0,68)
        if(!g.active&&at(launch,4))h.offer('登上直升机',()=>h.call('flight:start','heli'),76)
        return
      }
      if(!time&&(f.transfer||f.grounded))return
      time+=dt
      if(time>182)return fail('试飞超时')
      const title='穿环 '+count+'/5 · '+Math.ceil(182-time)+' 秒'
      if(count===5){
        h.status(title,'在任意平坦空地着陆 · 离地 '+Math.round(f.height)+' 米',1,68)
        h.target(launch,'南埠停机坪 · 可选')
        if(f.grounded)return finish(time,time<=95&&f.integrity>.85?3:time<=135?2:1,'试飞着陆',f.integrity*100)
        return
      }
      if(!gate&&f.height>=9&&time>=next){
        next=time+.5
        gate=flightGate(city,f,count)
        if(gate){show(gate);prev.copy(f.position)}
      }
      if(!gate){h.status(title,'升高至开阔空域 · 离地 '+Math.round(f.height)+' 米',count/5,68);return}
      h.target(gate.pos,'穿越光环 · '+altitudeHint(f,gate))
      h.status(title,'离地 '+Math.round(f.height)+' 米 · '+Math.round(f.speed*3.6)+' 公里/时',count/5,68)
      if(prev.distanceToSquared(f.position)<9&&flyThrough(f,gate,prev)){
        count++;score('穿越光环');gate=undefined;hide()
      }
      prev.copy(f.position)
    }}
  }
  return {trials:[
    {id:'express',title:'极限快递',desc:'南埠环路 → 东桥。自由选路，42 秒内送达且完好度达 86% 得三星。',at:warehouse,radius:3.8,start:()=>shipping(false)},
    {id:'tow',title:'事故拖车救援',desc:'从山海大道出发，挂钩牵引双闪故障车。55 秒内送抵东桥，不脱钩且车况良好得三星。',at:avenue,radius:3.8,start:tow},
    {id:'relay',title:'水陆联运',desc:'西市发车，经研究所码头换船。78 秒内到望竹台且完好度达 75% 得三星。',at:market,radius:3.8,start:()=>shipping(true)},
    {id:'flight',title:'高空穿越',desc:'从南埠停机坪起飞，沿航向连续穿过五环，95 秒内完好着陆得三星。',at:launch,radius:3.6,start:flight}
  ]}
}
