import type {Campus,Module,Page} from './campus-api'
import type {Car} from './motors-chassis'
import type {HeatState} from './live-pursuit'
import type {Smash} from './destruct-api'
import type {Vector3} from 'three'
import type {ActionFlags} from './action-time'
import {ActionOverlay,type ScoreView} from './action-overlay'
import {DrivePoints} from './drive-points'
import {openTask,type PerformanceScore} from './task-rules'
import {clamp,max,min} from './math'
import './adrenaline.css'

const titles:Record<string,string>={
  stand:'果摊散落',dining:'翻桌',glass:'玻璃碎裂',hanging:'招牌脱落',fence:'冲破围栏',
  trash:'空桶翻滚',hydrant:'水柱冲天',timber:'木箱破碎',tile:'瓦片滑落',lamp:'路灯倾倒',box:'木箱翻滚',
  basket:'竹篮散落',cone:'路锥翻飞',ball:'一脚飞球'
}
type Stats={best:number,longest:number,air:number,drift:number,near:number,spins:number,broken:number,cinema:boolean,hud:boolean}
const pursuitTricks=new Set(['drift','near','air','flip','roll','stunt','fly'])
const safe=(n:number)=>Number.isFinite(n)?clamp(n,0,999999999):0
const blank=():ScoreView=>({score:0,count:0,multiplier:1,action:'',added:0,seconds:0,window:3.45,
  display:0,record:false,assisted:false})

export function adrenaline(h:Campus,ui:ActionOverlay):Module{
  const {g}=h,signals=g.map.signals,live=blank()
  const src=h.read<Partial<Stats>|null>('adrenaline',null)??{}
  const stats:Stats={best:safe(src.best??0),longest:safe(src.longest??0),air:safe(src.air??0),
    drift:safe(src.drift??0),near:safe(src.near??0),spins:safe(src.spins??0),broken:safe(src.broken??0),
    cinema:src.cinema!==false,hud:src.hud!==false}
  g.actionTime.enabled=stats.cinema
  let dirty=false,prior='',burst=0,lastCrash=-2,pulse=0
  let mission:PerformanceScore|undefined,street=false,racing=false
  let caught:{peak:number,seconds:number}|undefined
  const assist=()=>!!(h.call<ActionFlags|undefined>('action:flags')?.active||h.unlimited||h.call('sandbox:assisted'))
  function save(){
    if(!dirty)return
    dirty=!h.save('adrenaline',{v:1,...stats})
  }
  function bank(quiet=false){
    if(!live.seconds)return
    live.seconds=0;live.display=quiet?0:1.54
    if(!mission&&!live.assisted){
      live.record=live.score>stats.best
      stats.best=max(live.score,stats.best);stats.longest=max(live.count,stats.longest)
      dirty=true
      h.call('action:bank',live.score,live.count,live.action)
      save()
    }
    if(!quiet&&live.count>=4)h.call('action:sfx','bonus',h.pos,.55)
  }
  function report(kind:string,points:number,label:string,_?:Vector3,value=0){
    if(!mission&&!h.free||!Number.isFinite(points)||points<=0||!h.playable)return false
    if(!live.seconds){
      Object.assign(live,blank())
      prior=''
    }
    if(assist())live.assisted=true
    const same=prior===kind
    const step=same?.1:.3
    live.multiplier=live.count?min(5,Math.round(10*(live.multiplier+step))/10):1
    // Free roam only. Closing a chase and mission settlements retain their own awards.
    const pursuit=!mission&&pursuitTricks.has(kind)?clamp(g.fleet.stars,0,5):0
    live.added=Math.round(clamp(points,1,2500)*live.multiplier*(1+.1*pursuit))
    live.count++;live.action=(mission?'任务 · ':pursuit?'追逐 · ':'')+String(label||'特技').slice(0,21)
    live.seconds=live.window
    live.score=min(999999999,live.score+live.added)
    prior=kind
    if(mission){
      // The completion cue is already part of the normal star settlement.
      if(kind!=='event'){
        mission.points=min(999999999,mission.points+live.added)
        mission.best=max(mission.best,live.count)
        mission.assisted||=live.assisted
      }
    }else if(!live.assisted){
      if(kind==='air')stats.air=max(stats.air,safe(value))
      if(kind==='drift')stats.drift=max(stats.drift,safe(value))
      if(kind==='near')stats.near++
      if(kind==='flip')stats.spins+=Math.round(safe(value))
      if(kind==='smash')stats.broken++
      dirty=true
    }
    return true
  }
  const drive=new DrivePoints(
    (kind,n,title,v)=>h.call('action:score',kind,n,title,h.pos,v),
    (r,s)=>{if(!mission&&stats.cinema&&!h.g.lens.firstPerson&&!h.call('action:fly')&&!g.fleet.stars)h.call('action:slow',r,s)})
  h.on('action:score',report)
  h.on('action:save',save)
  h.on('action:enabled',()=>stats.hud&&(!!mission||h.free))
  h.on('action:performance',()=>mission)
  h.on('ride:trick',(points:number,name:string)=>{if(mission)report('ride',points,name)})
  h.on('action:heatUI',()=>true)
  h.on('action:pin',signals.set)
  h.on('action:stats',()=>({...stats}))
  h.on('action:chain',()=>live)
  h.on('action:notice',(a:string,b?:string,n?:number)=>ui.inform(h.time,a,b,n))
  h.on('action:clearNotice',(title?:string)=>ui.clear(title))
  h.on('action:caught',()=>caught)
  h.on('action:again',()=>{
    if(!caught||!h.free||h.pending||g.life.mode==='peace')return false
    const n=caught.peak
    if(h.call('venue:inside')==='station'&&!h.call('venue:exit'))return false
    caught=undefined;h.resume();h.call('heat:set',n)
    return true
  })
  h.on('heat:caught',(seconds:number,peak:number,activity?:boolean)=>{
    if(activity||g.jobs.run||h.task&&!street)return
    caught={seconds,peak}
    bank(true)
    ui.clear()
  })
  h.on('heat:abort',()=>{caught=undefined;bank(true);live.display=0;drive.clear();ui.clear()})
  h.on('heat:escaped',()=>{caught=undefined})
  h.on('stumble',()=>bank())
  function clearChain(){
    drive.clear();Object.assign(live,blank());prior='';burst=pulse=0
    street=racing=false;mission=undefined
  }
  h.on('begin',(id:string)=>{
    bank(true);clearChain();ui.clear();caught=undefined
    mission={points:0,best:0,assisted:false}
    street=openTask(id)
    racing=/^(races:|editor:|incidents:(sprint|chase)|events:race)/.test(id)
  })
  h.on('end',clearChain)
  function impact(pos:Vector3,power:number,own:boolean){
    if(!pos||!Number.isFinite(power+pos.x+pos.z)||power<.22||h.time-lastCrash<.29)return
    lastCrash=h.time
    h.call('action:crash',pos,clamp(power,0,1),own)
    if(power>.7)h.call('world:alert',pos,min(1,power*.8))
  }
  h.on('car:impact',(car:Car,n:number,body?:unknown)=>{
    if(body)impact(car.impactPoint,n/16,g.fleet.active===car)
  })
  h.on('cue',(key:string,p?:Vector3,level=0)=>{
    if(!p)return
    if(key==='fender'||key==='bump'){
      const own=!!g.fleet.active&&g.fleet.active.pos.distanceToSquared(p)<4.8**2
      impact(p,level,own)
    }
  })
  h.on('world:smash',(event:Smash)=>{
    if(!event.player||!street&&!h.free||!h.playable)return
    if(h.time>pulse){burst=0;pulse=h.time+.48}
    const combo=++burst
    const label=combo>1?'连锁破坏 ×'+combo:titles[event.kind]??'撞倒道具'
    h.call('action:score','smash',event.score||46,label,event.pos,combo)
    if(!mission&&combo===4&&!g.lens.firstPerson&&!g.fleet.stars)h.call('action:slow',.57,.38)
  })
  function draw(p:Page){
    const heat=h.call<HeatState>('heat:state')
    const blocked=!h.free||!!h.pending
    p.title('追逐与特技','连续动作在 '+live.window+' 秒内衔接可累积分数。交替动作增长更快，倍率最高 5 倍。')
    if(caught)p.item('上次追逐 · '+caught.peak+' 星','坚持了 '+Math.floor(caught.seconds)+' 秒，可按原星级重新挑战。',()=>h.call('action:again'),'再来一次',blocked||g.life.mode==='peace')
    p.section('通缉')
    if(g.life.mode==='peace')p.text('和平模式下可在世界规则中切回自由漫游再开启追逐。')
    for(const start of [0,3]){
      const row:[string,()=>void,boolean,boolean][]=[]
      for(let n=start;n<start+3;n++)row.push([n?n+' 星':'结束',()=>{
        if(blocked)return
        h.resume();h.call('heat:set',n)
      },heat?.level===n,blocked||n>0&&g.life.mode==='peace'])
      p.row(...row)
    }
    p.text('漫游追逐期间，驾驶和跑酷特技每星加分 10%。星星闪烁时进入搜索阶段，绿色进度走完即可脱身。红色代表围堵进度。')
    p.section('个人特技纪录')
    p.item('最高 '+stats.best+' 分','最长 '+stats.longest+' 连　·　最远飞跃 '+stats.air.toFixed(1)+' 米',()=>h.call('progress:open','boards'),'本机榜')
    p.text('最长漂移 '+stats.drift.toFixed(1)+' 米　·　高速擦肩 '+stats.near+' 次\n翻转着陆 '+stats.spins+' 圈　·　破坏 '+stats.broken+' 件')
    p.text('高速错身、甩尾、腾空着陆和跑酷都能连招。任务内的表现单独结算，任务和实验规则下的连招都不写入自由榜。')
    p.button('特技慢镜头　'+(stats.cinema?'开':'关'),()=>{
      stats.cinema=g.actionTime.enabled=!stats.cinema;dirty=true;save();p.refresh()
    },stats.cinema)
    p.button('连招提示　'+(stats.hud?'开':'关'),()=>{stats.hud=!stats.hud;dirty=true;save();p.refresh()},stats.hud)
    p.row(['世界规则',()=>g.mode('menu','sandbox')],['复原街景',()=>{
      h.call('world:repair');h.say('已复原可破坏街景，暂被占用的位置会稍后复原')
    },false,blocked])
  }
  h.app('adrenaline','追逐特技','挑战五星追逐，查看漂移和腾空纪录',draw)
  return {
    after(dt,t){
      const heat=h.call<HeatState|undefined>('heat:state')
      signals.heat=heat?.level??0
      signals.phase=heat?.level?heat.stage:'idle'
      if(heat?.level)caught=undefined
      if(mission?!h.playable:!h.free){
        if(!g.transferring){bank(true);live.display=0;drive.clear()}
        return
      }
      if(g.walker.fallen)h.status('失去平衡',g.input.label('KeyZ')+' 提早起身',undefined,34)
      if(g.walker.motion.balance)h.status('保持平衡',g.input.label('KeyZ')+' 朝边缘翻下',undefined,17)
      if(live.seconds>dt)live.seconds-=dt
      else if(live.seconds)bank()
      else if(live.display>0)live.display=max(0,live.display-dt)
      if(!mission||street||racing)drive.step(g.fleet.active??undefined,g.fleet.all,dt,t)
    },
    frame(){
      const visible=g.input.panel==='play'&&!g.hud.isHidden&&!g.input.wheeling&&!g.games.site&&!g.leisure.active&&!g.jobs.run&&!h.call('editor:active')
      ui.frame(h.time,live,h.call('heat:state'),visible,stats.hud)
    },
    leave(){drive.clear();bank(true);live.display=0;ui.clear()},
    reset(){
      bank(true);save();clearChain();signals.reset()
      caught=undefined;ui.clear();g.actionTime.clear()
    }
  }
}
export default function install(h:Campus){return adrenaline(h,new ActionOverlay())}
