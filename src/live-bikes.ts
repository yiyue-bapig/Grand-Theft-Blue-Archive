import type {Campus,Module,Page} from './campus-api'
import {abs,max,min,hypot,vec} from './math'
import {WATER} from './render'
import {extraRide,tunes,type ExtraRide} from './rides-motion'
import type {Ride} from './rides'

const actions:Record<ExtraRide,string>={
  dirtbike:'加速起跳，腾空后再按一次收车',
  moto:'加速后腾空，转弯自动压弯',electric:'锁定当前车速，刹车取消',
  food:'停稳摆摊，再按收摊',cart:'坐进车筐或跳下推车',
  skate:'豚跳，配合方向键翻板',jetski:'喷泵冲刺，冷却后可再用',
  surf:'跃浪翻板，空中再按抓板',row:'用力划桨，短距离推进'
}
const land:ExtraRide[]=['moto','electric','food','cart','skate','dirtbike']
const water:ExtraRide[]=['jetski','surf','row']
const seats={moto:vec(0,.524,-.647),electric:vec(0,.488,-.649),boat:vec(-.25,-.005,-1.05),row:vec(0,.014,-.987)}
const valid=(n:unknown)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>0?n:0
type Records={peak:number;chain:number;total:number;visits:number}

export default function bikes(h:Campus):Module{
  const {g}=h,{rides,input,walker}=g
  const piers=rides.all.filter(r=>r.model==='boat').map(r=>r.home)
  const saved=h.read<Partial<Records>|null>('rides',null)
  const record:Records={peak:valid(saved?.peak),chain:valid(saved?.chain),total:valid(saved?.total),visits:valid(saved?.visits)}
  let loan:{ride:Ride;from:string}|undefined
  let notice='',until=0,watch:Ride|null=null,started=0,splashAt=0
  const key=(id:string)=>input.label(id)
  const special=()=>key('KeyY')
  const model=()=>rides.active?.model??g.active?.kind??''
  const boardable=()=>!h.call<boolean>('waters:diving')
  const canSwitch=()=>h.free||!!(h.task?.travel&&h.task.id.startsWith('careers:'))
  function spawn(id:string){
    if(!boardable())return false
    if(id==='cycle'||id==='boat')return h.summon(id)
    if(!extraRide(id))return false
    return h.summon(tunes[id].water?'boat':'cycle',false,id)
  }
  h.on('ride:spawn',spawn)
  h.on('ride:recall',(ride:Ride)=>rides.recall(ride))
  h.on('ride:model',model)
  h.on('ride:jump',(v:number)=>rides.kick(v))
  h.on('ride:seat',()=>{
    const id=rides.active?.model
    return id&&Object.hasOwn(seats,id)?seats[id as keyof typeof seats]:null
  })
  function pier(r=12){
    const p=h.pos
    if(p.y>WATER+4.5)return
    for(const port of piers)if((port.x-p.x)**2+(port.z-p.z)**2<r*r)return port
  }
  function launch(id:string){
    if(!canSwitch()||!spawn(id)){h.say('请结束当前活动或在开阔处换乘');return}
    h.resume()
    const r=rides.active
    if(r?.action)h.say((rides.spawnNotice?rides.spawnNotice+' · ':'')+special()+' '+actions[r.action.id],2450)
  }
  function hire(port:typeof piers[number]){
    if(!h.free||!boardable())return
    if(!h.go([port.x,WATER,port.z],port.yaw)||!spawn('boat')||!rides.active){
      h.say('码头暂时没有空泊位，请稍后再试')
      return
    }
    loan={ride:rides.active,from:port.dock}
    h.resume()
    h.say('已借到共享游船 · 任意码头停稳后按 '+key('KeyE')+' 归还',2600)
  }
  function giveBack(){
    const port=pier()
    if(!loan||!port||!h.free||rides.active!==loan.ride)return
    if(abs(loan.ride.speed)>.65){h.say('请先停稳游船');return}
    if(!rides.leave(walker,true)){h.say('请移至开阔水面后归还');return}
    const crossed=port.dock!==loan.from
    loan=undefined
    if(crossed){record.visits++;h.save('rides',record)}
    h.say('已归还至'+port.dock+(crossed?' · 异地还船 '+record.visits+' 次':''))
  }
  function page(p:Page){
    const y=special(),shift=key('ShiftLeft'),brake=key('Space')
    p.title('轻骑与租船',key('KeyW')+' 前进 · '+shift+' 加速 · '+brake+' 刹车 · '+key('KeyF')+' 上下车')
    if(!canSwitch())p.text('当前活动结束后可在这里换乘。')
    else if(!h.free)p.text('委托途中可换乘，结束后可使用码头借还服务。')
    if(!boardable())p.text('请先浮出水面，再召唤载具。')
    const available=canSwitch()&&boardable()
    function item(id:ExtraRide){
      const current=id===model()
      p.item(tunes[id].name,y+' '+actions[id],()=>launch(id),current?'驾驶中':'召唤',current||!available)
    }
    p.section('陆地出行')
    for(const id of land)item(id)
    p.item('风荷自行车','蹬踏加速，松开前进键可滑行',()=>launch('cycle'),'召唤',!available||model()==='cycle')
    p.text('推购物车跑到坡顶，按 '+y+' 坐下。车筐内靠重力和惯性前进，减速后才能回到车后。')
    p.section('水上出行')
    for(const id of water)item(id)
    p.item('采莲电动游船','带后座，可接送一位同学',()=>launch('boat'),'召唤',!available||model()==='boat')
    p.text('站在小木船旁按 '+key('KeyE')+'，可以把船推离岸边。在水中也能按 '+key('KeyF')+' 登船。')
    p.section('共享游船 · 校园免费借用')
    const here=pier()
    if(loan&&loan.ride===rides.active){
      p.text('借自'+loan.from+'。在三个码头中的任意一处停稳即可还船。')
      if(here)p.button('在'+here.dock+'归还',()=>{h.resume();giveBack()},false,!h.free||!available||abs(loan.ride.speed)>.65)
    }
    for(const port of piers){
      const d=Math.round(hypot(h.pos.x-port.x,h.pos.z-port.z))
      p.item(port.dock,'前往码头登船 · 可异地归还',()=>hire(port),d+' 米',!h.free||!available)
    }
    p.section('街头与水上滑板')
    p.text(y+' 豚跳 · '+key('KeyA')+' / '+key('KeyD')+' 搭配 '+y+' 翻板 · '+key('ControlLeft')+' 搭配 '+y+' 平转板。')
    p.text('按住 '+shift+' 起跳可转体一周，空中再按 '+y+' 抓板。落地前别刹车，连续变招得分更高。')
    p.text('最高单招 '+record.peak+' 分 · 最长连招 '+record.chain+' 次 · 累计 '+record.total+' 分 · 异地还船 '+record.visits+' 次')
  }
  h.app('bikes','轻骑与租船','摩托、餐车、滑板和水上载具',page)

  function tick(){
    const r=rides.active,a=r?.action
    if(!h.playable||rides.transferring)return
    if(!r){
      if(!h.free||g.active||!walker.canBoard||!boardable())return
      if(rides.pushRow(walker))h.offer('推开小木船',()=>{
        if(rides.pushRow(walker,true))h.cue('splash',walker.pos,.52)
        else h.say('船头被挡住了，换一侧推试试')
      },47)
      const dock=pier(8)
      if(dock)h.offer(dock.dock+' · 借共享游船',()=>hire(dock),42)
      return
    }
    if(loan?.ride===r&&h.free&&pier()&&abs(r.speed)<=.65)h.offer('归还共享游船',giveBack,49)
    if(!a||!h.hit('KeyY')||rides.stopping||r.lift>0)return
    h.use('KeyY')
    if(a.id==='cart'&&h.task?.id==='races:cart')return
    const {x,y,z}=r.pos
    const ceiling=g.city.space.ceiling(x,z,y+.3,.435,r.body)
    const before=a.airborne,boost=a.boosting
    const hint=a.special(r.speed,input.x,input.run,h.down('ControlLeft'),ceiling-y)
    if(a.id==='food'&&a.serving&&abs(r.speed)<=.48&&h.call<boolean>('ride:serve'))return
    if(hint)h.say(hint,1650)
    if(!before&&a.airborne)h.cue(a.spec.water?'splash':'jump',r.pos,.59)
    if(!boost&&a.boosting){g.studio.splash(x,z,.85);h.cue('splash',r.pos,.79)}
  }

  function after(){
    const r=rides.active,shock=rides.shock
    if(loan&&loan.ride!==r)loan=undefined
    if(watch!==r){watch=r;started=h.time;notice='';until=0}
    if(shock.ride){
      const speed=shock.speed,hit=shock.ride
      shock.ride=null;shock.speed=0
      if(r===hit&&h.playable&&!rides.transferring){
        h.call('ride:impact',speed,shock.x,shock.z,r.model)
        const threshold=r.model==='food'?11.8:r.model==='dirtbike'?11.7:r.model==='moto'?10.3:r.model==='skate'?6.6:7.55
        if(speed>=threshold&&rides.active===r&&rides.leave(walker)){
          walker.stumble('cycle',shock.x,shock.z,speed)
          const impact=r.impact
          if(impact&&(!r.action||r.action.bike)){
            impact.fall=shock.x*r.body.c-shock.z*r.body.s>0?-1:1
            impact.bankSpeed=4*impact.fall
            impact.moving=true
          }
          h.say('重撞摔落 · 起身后可重新上车')
          return
        }
      }
    }
    if(!r||!h.playable||rides.transferring)return
    const a=r.action
    if(!a){
      if(loan&&h.time-started<5)h.status('共享游船','借自'+loan.from+' · 靠近码头按 '+key('KeyE')+' 归还')
      return
    }
    if(a.result){
      const {name,points,chain}=a.result
      a.result=undefined
      if(points){
        record.peak=max(record.peak,points)
        record.chain=max(record.chain,chain)
        record.total+=points
        h.save('rides',record)
        h.call('ride:trick',points,name,chain,r.model)
        if(chain===3)h.call('friend:react',r.pos,'cheer',8)
      }
      notice=points?name+'  +'+points+' 分 · '+chain+' 连招':'落地失衡 · 连招中断'
      until=h.time+2.55
      h.cue(a.spec.water?'splash':'land',r.pos,.49)
    }
    if(a.spec.water&&abs(r.speed)>2.4&&h.time>splashAt&&!a.airborne){
      splashAt=h.time+(a.id==='row'?.64:.235)
      g.studio.splash(r.pos.x-r.body.s*r.body.hd*.84,r.pos.z-r.body.c*r.body.hd*.84,min(1,abs(r.speed)/16))
    }
    const show=h.time-started<6
    if(a.airborne)h.status(a.trick,a.id==='dirtbike'?(a.grab?'收车着地，减小冲击':special()+' 收车稳住落地'):a.board?'保持速度，稳稳落地':'松开油门可滑行',min(1,a.lift*1.4),32)
    else if(until>h.time)h.status(a.spec.name,notice,(until-h.time)/2.55,32)
    else if(a.cartSlope&&h.task?.id!=='races:cart')h.status('车筐滑行',special()+' 跳下推车 · '+key('Space')+' 刹车',min(1,abs(r.speed)/14),31)
    else if(a.cruise)h.status('定速骑行',Math.round(3.6*a.cruise)+' 公里/时 · 刹车取消',a.cruise/14,30)
    else if(a.boosting||a.cooldown>0&&r.model==='jetski'){
      h.status(a.boosting?'乘风破浪':'喷泵蓄力',special()+' '+actions[a.id],1-a.cooldown/4.25,31)
    }else if(show)h.status(a.spec.name,special()+' '+actions[a.id],0,27)
  }
  return {tick,after,leave(){watch=null;loan=undefined;rides.shock.ride=null;rides.shock.speed=0}}
}
