import type {Campus,Module,Page} from './campus-api'
import {PI,abs,vec} from './math'
import {SportArt} from './sports-gear'
import {Round,type Sport} from './sports-stage'
import {Courts,park,market,gym} from './sports-courts'
import {shootingGame,soccerGame,dodgeGame} from './sports-court-games'
import {chairsGame,foodGame,balloonGame,hideGame} from './sports-party'
import {boatGame,dock,lake} from './sports-boats'
import {gap} from './sports-ball'

export const sports=[shootingGame,soccerGame,hideGame,chairsGame,boatGame,balloonGame,dodgeGame,foodGame]
const id=(s:Sport)=>'sports:'+s.id
const locations:Record<string,string>={
  basket:'白虎公园北场',soccer:'西市长街东段',hide:'白虎公园晨练场',boats:'南埠码头',
  chairs:'银幕体育馆左场',dodge:'银幕体育馆左场',balloons:'白虎公园东场',food:'西市鱼跃面馆外'
}
// Indoor sport starts are local to the gym. The lake race signs in ashore.
function entry(s:Sport){
  const [x,y,z]=s.start
  if(s===boatGame)return dock.clone()
  return s.indoor?vec(gym[0]+x,gym[1]+y,gym[2]+z):vec(x,y,z)
}
export default function install(h:Campus):Module{
  const art=new SportArt(h),courts=new Courts(h,art)
  let current:Round|undefined,seed=0,leaving=false
  function start(spec:Sport){
    if(!h.free)return false
    const at=entry(spec),radius=spec.indoor?1.42:spec===foodGame?1.18:spec===boatGame?1.76:2.05
    if(h.book?.(id(spec),spec.name,at,()=>start(spec),radius))return true
    let r:Round|undefined
    function cancel(){
      if(current===r)current=undefined
      if(!r)return
      r.clear()
      if(!leaving&&spec===boatGame&&gap(h.pos,lake)<18)h.go(dock,PI)
    }
    if(!h.begin({id:id(spec),title:spec.name,cancel,retry:()=>start(spec)}))return false
    const [x,,z]=spec.start
    // A walk-in keeps the exact approach. Only board the boats, dismount
    // for a foot event, or reset to the starting line on a remote retry.
    const local=!!h.book&&(!h.g.active||spec===hideGame)&&gap(h.pos,at)<=radius+.25&&abs(h.pos.y-at.y)<1.8&&
      (!spec.indoor||h.call('venue:inside')==='gym')
    const ok=local&&spec!==boatGame||(
      spec.indoor?h.call('venue:go','gym',x,z,spec.yaw??PI):h.go(spec.start,spec.yaw??PI))
    if(!ok){h.cancel();h.say('场地暂时无法进入，请稍后再试');return false}
    current=r=new Round(h,art,spec,Math.floor(h.time*1231)+37417*++seed)
    try{
      r.run=spec.play(r)
      h.say(spec.name+' · '+spec.rules,3900)
      return true
    }catch(error){
      h.cancel()
      h.say(error instanceof Error?error.message:'场地暂不可用')
      return false
    }
  }
  function page(p:Page){
    const s=current?.spec
    if(s){
      p.title(s.name,s.rules)
      p.text('还剩 '+Math.ceil(current!.left)+' 秒。重开将清空本局得分。')
      p.row(['回到赛场',()=>h.resume()],['重新开始',()=>{h.cancel();start(s)}],['退出比赛',()=>{h.cancel();p.refresh()}])
      return
    }
    p.title('校园运动会','报名后跟随指引，走进场地光圈自动开赛。按星级奖励 3、5 或 7 张校园券。')
    if(h.pending){
      p.text('待到场 · '+h.pending.title)
      p.button('到任务栏查看或取消',()=>h.open('jobs'))
    }
    courts.page(p)
    p.section('个人赛与同学对决')
    p.text('主要动作按 '+h.g.input.label('KeyX')+'，互动按 '+h.g.input.label('KeyE')+'。按 '+h.g.input.label('KeyJ')+' 打开任务栏。')
    for(const s of sports){
      const rec=h.call<{stars:number;score:number}|undefined>('record',id(s))
      const badge=h.pending?.id===id(s)?'待到场':rec?.stars?'★'.repeat(rec.stars)+' '+rec.score+' 分':'报名'
      p.item(s.name+' · '+s.time+' 秒',locations[s.id]+' · '+s.rules,()=>start(s),badge,!h.free||!!h.pending)
    }
  }
  h.app('sports','校园运动会','三种自由球场、三人投篮、抢椅子与碰碰船',page)
  h.on('sports:start',(key:string)=>{
    const s=sports.find(s=>s.id===key||id(s)===key)
    return s?start(s):false
  })
  return {
    tick(dt){
      courts.tick(dt)
      const r=current
      if(!h.playable)return
      if(!r){
        if(h.free&&!h.pending&&!h.g.active&&h.g.walker.grounded&&!h.call('object:held')){
          if(h.pos.distanceToSquared(park)<4.24)h.offer('报名三人投篮赛',()=>start(shootingGame))
          else if(h.pos.distanceToSquared(market)<4.24)h.offer('报名西市足球挑战',()=>start(soccerGame))
          else if(h.pos.distanceToSquared(dock)<3.24)h.offer('报名水上碰碰船',()=>start(boatGame))
        }
        return
      }
      if(!r.active)return
      const s=r.spec
      if(s!==hideGame){
        h.use('Mouse0','KeyI','KeyF','KeyU','KeyX')
        if(s.indoor&&h.call('venue:inside')!=='gym'||s!==boatGame&&!s.indoor&&
          (abs(h.pos.x-s.start[0])>(s===soccerGame?59:16)||abs(h.pos.z-s.start[2])>16||abs(h.pos.y)>4)){
          h.cancel();h.say('离开了赛场，可在运动会页重新参赛');return
        }
      }else h.use('KeyX')
      r.clock+=dt
      r.run(dt)
    },
    after(dt){
      if(h.playable)current?.pose(dt)
      courts.after(dt)
    },
    leave(){
      courts.leave()
      // Starts travel before creating the round. A later world transfer
      // invalidates its local actors and must release all temporary props.
      if(current){leaving=true;try{h.cancel()}finally{leaving=false}}
    },
    reset(){if(current)h.cancel();courts.leave()}
  }
}
