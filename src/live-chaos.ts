import type {Campus,Module,Page} from './campus-api'
import type {ActionFlags} from './action-time'
import type {DriverView} from './contracts'
import {CarShower,Trampolines} from './chaos-objects'
import {Lava,lavaId,lavaStart,lavaTitle} from './chaos-lava'
import {cos,max,min,sin} from './math'

const labels={
  gravity:'低重力',giant:'巨人模式',hero:'超级英雄',chase:'无限追逐',rain:'车辆雨',
  traffic:'全员赛车手',freeze:'时间凝滞',elastic:'超级弹性',shuffle:'随机载具'
}
type Rule=keyof typeof labels
const rules=Object.keys(labels) as Rule[]
const cycles=['cycle','moto','electric','skate','cart','food','dirtbike']
const land=['mini','sedan','taxi','sports','suv','truck','bus','tow','supercar','rally','kart','monster','dozer',...cycles]
const boats=['boat','surf','jetski','row']
const soloRide=new Set([...boats,...cycles])
const pick=<T>(a:T[])=>a[Math.floor(Math.random()*a.length)]
const groupName=(v:DriverView)=>v.kind==='cycle'||v.kind==='boat'?'ride':'car'
type Mode=Rule|'chaos'

export default function chaos(h:Campus):Module{
  const g=h.g,w=g.walker,f=g.fleet
  const rain=new CarShower(h),bouncy=new Trampolines(h)
  const manual=new Set<Rule>()
  const flags:Required<ActionFlags>={gravity:1,elastic:false,traffic:false,freeze:false,hero:false,giant:false,chaos:false,active:''}
  let lava:Lava|undefined,drawn:Rule|undefined,borrowed:DriverView|undefined
  let mix=false,rollIn=30,rideIn=15,active=false,dash=false,show=0,dirty=false
  let chase=false,level=0,chaseAge=0,chaseDue=0,priorHeat=0
  let traffic=false,priorRace=false,addedTraffic:number|undefined,priorDensity=0
  const has=(k:Rule)=>manual.has(k)||drawn===k
  const selected=()=>mix||manual.size>0
  const key=(id:string)=>g.input.label(id)
  function blocked(){
    if(h.task||h.pending||g.jobs?.run||g.games?.site||g.leisure?.active||g.joiningActivity)return '活动或候场期间'
    if(h.call('editor:active'))return '建造期间'
    if(h.call('venue:inside'))return '室内'
    if(h.call('action:fly'))return '飞行期间'
    if(h.call('wardrobe:fitting'))return '试衣期间'
    return ''
  }
  function trafficMode(on:boolean){
    if(traffic===on)return
    traffic=on
    if(on){
      priorRace=!!f.trafficRace
      f.trafficRace=true
      if(f.density<.1&&typeof f.trafficLevel==='function'){
        priorDensity=f.density
        addedTraffic=.42
        f.trafficLevel(addedTraffic)
      }
    }else{
      f.trafficRace=priorRace
      if(addedTraffic!==undefined&&f.density===addedTraffic&&!g.jobs?.run)f.trafficLevel(priorDensity)
      addedTraffic=undefined
    }
  }
  function pursuit(on:boolean){
    if(chase===on)return
    chase=on
    if(on){
      priorHeat=h.call<{level:number}|undefined>('heat:state')?.level??f.stars??0
      level=max(3,priorHeat)
      chaseAge=chaseDue=0
      h.call('heat:floor',level)
      h.call('heat:set',level)
    }else{
      h.call('heat:floor',-1)
      h.call('heat:set',priorHeat)
    }
  }
  // Keep the manual switches, one timed draw and the laboratory sliders
  // separate. Releasing a draw must never erase a player's slider values.
  function apply(on:boolean){
    active=on
    const enabled=(id:Rule)=>on&&has(id)
    flags.gravity=enabled('gravity')?.35:1
    flags.hero=enabled('hero')
    flags.giant=enabled('giant')
    flags.freeze=enabled('freeze')
    flags.elastic=enabled('elastic')
    flags.traffic=enabled('traffic')
    flags.chaos=on&&mix
    flags.active=on?rules.filter(has).map(k=>labels[k]).join('、'):''
    trafficMode(flags.traffic)
    pursuit(enabled('chase'))
    if(!flags.elastic)bouncy.clear()
    if(!enabled('rain'))rain.clear()
    if(!flags.hero)dash=false
    if(!has('shuffle')){rideIn=15;borrowed=undefined}
    dirty=false
    h.call('chaos:sync')
  }
  function sync(){
    const on=selected()&&!blocked()
    if(dirty||on!==active)apply(on)
  }
  function draw(){
    const next=rules.filter(id=>!manual.has(id)&&id!==drawn)
    drawn=next.length?pick(next):rules.find(id=>!manual.has(id))
    rollIn=30
    dirty=true
    if(drawn&&active)h.call('action:notice','混乱模式',labels[drawn]+' · 30 秒')
  }
  function set(id:Mode,on?:boolean){
    if(id==='chaos'){
      if(on===mix)return true
      mix=on??!mix
      if(mix)draw()
      else{drawn=undefined;rollIn=30}
    }else{
      if(!Object.hasOwn(labels,id))return false
      if(on??!has(id))manual.add(id)
      else manual.delete(id)
      if(drawn===id)drawn=undefined
    }
    show=3.1
    dirty=true
    sync()
    return true
  }
  function stop(){
    mix=false;drawn=undefined;manual.clear()
    rollIn=30;show=0
    apply(false)
  }
  function hero(){
    if(!flags.hero||g.active||w.grounded||w.swimming){dash=false;return}
    if(!w.freestyle||g.combat?.busy||w.motion.state!=='jump'&&w.motion.state!=='fall')return
    // A boosted standing jump otherwise lands above the normal stumble
    // threshold. Brake progressively over the final metres of descent.
    if(w.vel.y< -7.3){
      const p=w.pos,b=g.city.space.ground(p.x,p.z,p.y+.015)
      if(b.body)w.vel.y=max(w.vel.y,-Math.sqrt(7.3**2+62*max(0,p.y-b.height-.25)))
    }
    if(dash)return
    if(!h.hit('Space')){h.status('超级英雄','空中按 '+key('Space')+' 冲刺',undefined,22);return}
    h.use('Space')
    const x=Number(h.down('KeyD'))-Number(h.down('KeyA')),z=Number(h.down('KeyW'))-Number(h.down('KeyS'))
    const yaw=g.lens.yaw+(x||z?Math.atan2(-x,z):0)
    w.vel.set(16.6*sin(yaw),max(2.25,w.vel.y*.58),16.6*cos(yaw))
    dash=true
    h.cue('spring',w.pos,.76)
  }
  function swap(){
    const before=g.active
    if(h.call('object:held')||h.call('car:towed')||h.call('waters:diving')||h.call('action:fallen')||
      g.combat?.busy||!before&&!w.canBoard||f.active&&!f.active.grounded||g.rides?.active?.lift||g.rides?.active?.action?.airborne)return false
    const wet=before?.kind==='boat'||!before&&w.swimming
    const prior=h.call<string>('car:model')||h.call<string>('ride:model')
    const choices=(wet?boats:land).filter(m=>m!==prior)
    if(!wet){
      for(const c of f.all){
        if(!c.rig?.root.userData.garage||!h.call<unknown[]>('object:cargo',c)?.length)continue
        const i=choices.indexOf(h.call<string>('car:model',c))
        if(i>=0)choices.splice(i,1)
      }
    }
    if(!choices.length)return false
    const id=pick(choices)
    const source=soloRide.has(id)?'ride':'car'
    const existing=(source==='ride'?g.rides?.all??[]:f.all).slice()
    // Automatic swaps should not overwrite the last chosen garage model.
    const ok=source==='ride'||!h.summon?h.call(source+':spawn',id):
      id==='mini'||id==='sedan'?h.summon(id,false):h.summon('sedan',false,id)
    const after=g.active
    if(!ok||!after||before===after)return false
    if(borrowed&&borrowed===before&&(groupName(borrowed)==='ride'||!h.call<unknown[]>('object:cargo',borrowed)?.length))
      h.call(groupName(borrowed)+':recall',borrowed)
    borrowed=existing.some(v=>v===after)?undefined:after
    h.call('action:notice','随机换乘',after.kind==='boat'?'继续水上漫游':'下一次换乘在 15 秒后')
    return true
  }
  function startLava(retry=false){
    if(h.book?.(lavaId,lavaTitle,lavaStart,()=>startLava(),1.4)){sync();return}
    if(!h.begin({id:lavaId,title:lavaTitle,retry:()=>startLava(true),cancel(){
      lava?.dispose();lava=undefined
    }}))return
    if((retry||!h.book)&&!h.go(lavaStart,0)){h.finish(0,0,'请回到莲心桥再开始');return}
    lava=new Lava(h)
  }
  function page(p:Page){
    const reason=blocked()
    p.title('世界玩法','可同时开启多种规则，收起手机生效。只在本次游玩保留。')
    if(reason)p.text(reason+'暂停自由规则，恢复室外漫游后继续。')
    if(lava){
      p.section('莲桥生存')
      p.row(['继续挑战',()=>h.resume(),true],['重新开始',()=>h.call('task:retry')],['结束挑战',()=>{h.cancel();p.refresh()}])
    }
    p.item('混乱模式','每 30 秒重抽一条规则，可与手动选择叠加。'+(mix?
      (drawn?'本轮为'+labels[drawn]:'当前只使用手动规则')+'，剩 '+Math.ceil(rollIn)+' 秒。':''),
      ()=>{set('chaos');p.refresh()},mix?'停止轮换':'开启')
    p.row(['返回漫游',()=>h.resume(),true],['停止全部规则',()=>{stop();p.refresh()},false,!selected()],['实验室',()=>h.open('sandbox')])
    const item=(id:Rule,desc:string)=>{
      const text=drawn===id?'本轮开启':manual.has(id)?'已开启':'开启'
      p.item(labels[id],desc,()=>{set(id);p.refresh()},text)
    }
    p.section('身体与时间')
    item('gravity','人和汽车在空中缓缓下落。驾驶时按 '+key('Digit1')+' 起跳。')
    item('giant','走到开阔处变大，通道狭窄时自动缩回，出门后恢复。')
    item('hero','高速奔跑、强力起跳、轻盈落地。空中再按 '+key('Space')+' 沿移动方向冲刺一次。')
    item('freeze','静止时世界几乎停住，走动、驾驶或互动后恢复。')
    item('elastic','汽车、球和搬运物件碰撞后弹起。易碎品依旧会碎。')
    p.section('校园街头')
    item('traffic','路上的司机加快节奏，弯道仍会减速。车流关闭时临时调出少量赛车。')
    item('rain','橙色圆圈预告落点。无人车从空中落下，数秒后回收。')
    item('chase','至少三星起步，每 30 秒升一星。追逐结束后自动开始下一轮。')
    item('shuffle','每 15 秒自动换乘其他载具，水面只换船。腾空、拖车、手持物品时延后。')
    p.section('到场挑战')
    const busy=!h.free||!!h.pending
    p.item('汽车足球','报名后按导航进入球场，驾驶车辆把大球撞进球门。',()=>{h.call('rush:start','soccer');sync()},'报名',busy)
    const record=h.call<{stars:number}|undefined>('record',lavaId)
    const stars=Math.floor(min(3,max(0,record?.stars??0)))
    p.item('地板是岩浆','莲心桥北段 · 室外坚持 36 秒。浮台站满 4.5 秒便会下沉，踏上 5 / 9 座不同浮台可得二星 / 三星。',
      ()=>startLava(),stars?'★'.repeat(stars):'报名',busy)
  }
  h.app('chaos','世界玩法','混乱模式、车辆雨、超级英雄与岩浆生存',page)
  h.on('action:flags',()=>flags)
  h.on('chaos:toggle',set)
  h.on('chaos:stop',stop)
  h.on('chaos:state',()=>({active,mix,drawn,manual:[...manual],rollIn,rideIn,rain:rain.count,lava:!!lava}))
  h.on('begin',()=>{if(active)apply(false)})
  h.on('heat:caught',()=>{if(chase)chaseDue=2.8})
  function tick(dt:number){
    if(rain.count&&(!active||!has('rain')))rain.clear()
    if(lava){lava.tick();return}
    if(!selected()&&!active)return
    sync()
    if(!active||!h.playable)return
    if(mix&&(rollIn-=dt)<=1e-7){draw();sync()}
    hero()
    if(flags.elastic)bouncy.update(dt)
    if(has('rain'))rain.update(dt)
    if(chase){
      chaseAge+=dt
      const next=min(5,max(priorHeat,3+Math.floor((chaseAge+1e-7)/30)))
      const waiting=chaseDue>0
      if(waiting)chaseDue=max(0,chaseDue-dt)
      if(!chaseDue&&(level!==next||waiting)){
        level=next
        h.call('heat:floor',level)
        h.call('heat:set',max(level,h.call<{level:number}|undefined>('heat:state')?.level??0))
      }
    }
    if(has('shuffle')&&(rideIn-=dt)<=1e-7)rideIn=swap()?15:1.6
    show=max(0,show-dt)
    if(has('shuffle')&&rideIn<=3.1)h.status('随机载具',Math.ceil(rideIn)+' 秒后换乘',1-rideIn/15,23)
    else if(mix&&drawn)h.status('混乱模式 · '+labels[drawn],Math.ceil(rollIn)+' 秒后重抽',1-rollIn/30,18)
    else if(show>0&&flags.active)h.status('自由规则',manual.size>3?'已开启 '+manual.size+' 项 · 手机可随时关闭':flags.active,undefined,18)
  }
  return {tick,after(dt){lava?.after(dt)},leave(){
    dash=false
    if(lava)lava.leave()
    if(active&&has('rain'))rain.clear()
  },reset(){
    if(lava&&h.task?.id===lavaId)h.cancel()
    stop()
  }}
}
