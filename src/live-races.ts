import type {Campus,Module,Page} from './campus-api'
import {races,trail,type Challenge} from './races-road'
import {Pack} from './races-pack'
import {Signs} from './races-signs'
import {Round,type Rival} from './races-round'

export default function(h:Campus):Module{
  let round:Round|undefined,invite:Rival|undefined,pack:Pack|undefined,signs:Signs|undefined
  const taskId=(q:Challenge)=>'races:'+q.id
  const hill=races.find(q=>q.id==='hill')!
  function start(q:Challenge,rival?:Rival,route=trail(h.g.city,q.id)){
    const id=taskId(q),retry=()=>start(q,rival,route)
    // The invitation and a regular entry share one physical grid. Do not
    // reserve cars, change weather or remove a passenger on acceptance.
    if(h.book?.(id,q.title,route.start,retry)){
      if(h.pending?.id===id)invite=undefined
      return
    }
    if(!h.begin({id,title:q.title,retry,cancel(){
      round?.clear();round=undefined
    }}))return
    invite=undefined
    round=new Round(h,q,signs??=new Signs(h.g.city),pack??=new Pack(h.g.city),rival,route)
    round.start()
  }
  function page(p:Page){
    const key=(code:string)=>h.g.input.label(code)
    p.title('校园车赛','接取后自行前往起点，步行或驾车进入光圈，自动换上指定载具。按星级奖励 2、4 或 6 张校园券。')
    p.text(key('KeyE')+' 互动与换乘 · '+key('Space')+' 手刹 · 点按 '+key('ShiftLeft')+' 氮气 · '+key('KeyY')+' 滑板花式')
    if(round){
      p.section('正在进行 · '+round.q.title)
      p.text(round.q.rules+' '+round.q.stars)
      p.row(['返回赛场',()=>h.resume()],['重新发车',()=>h.call('task:retry')],
        ['退出比赛',()=>{h.cancel();p.refresh()}])
      return
    }
    const busy=!h.free||!!h.pending
    if(h.pending){
      p.section('已接取 · '+h.pending.title)
      p.row(['继续前往起点',()=>h.resume()],['查看任务栏',()=>h.open('jobs')])
    }else if(!h.free)p.text('结束当前活动后即可参赛。')
    if(invite){
      const rival=invite
      const color=rival.look===1||rival.look===3?'蓝色轿车':'黄色小车'
      p.section('同学约赛')
      p.item(rival.name+' 邀你到茶园比一场','前往西市北街起点。对方驾驶'+color+'，另外两位车手也会出发。穿过所有标记，抢先冲线。',()=>start(hill,rival),'应邀',busy)
      p.button('下次再约',()=>{invite=undefined;p.refresh()})
    }else p.text('靠近同学，长按 '+key('KeyQ')+' 选择约比赛。金色是当前目标，蓝色提示下一段。')
    for(const q of races){
      if(q.id==='bus')p.section('驾驶挑战')
      if(q.id==='skate')p.section('体育赛')
      const record=h.call<{stars:number;score:number;count:number}|undefined>('record',taskId(q))
      const badge=h.pending?.id===taskId(q)?'已接取':record?.stars?'★'.repeat(record.stars)+' · '+record.score+' 分':'接取'
      p.item(q.title+' · '+q.limit+' 秒',q.rules+' '+q.stars,()=>start(q),badge,busy)
    }
  }
  h.app('races','校园车赛','山路对决、夜班校巴、跨海接力与花式赛',page)
  h.on('races:invite',(npc:Rival)=>{
    if(!npc||!h.free)return false
    invite={name:npc.name,serial:npc.serial,look:npc.look}
    h.open('races')
    return true
  })
  h.on('editor:launch',(handle,car)=>round?.launch(handle,car))
  h.on('ride:trick',(points,name,chain,id)=>{if(id==='skate')round?.trick(points,name)})
  h.on('ride:impact',(speed,vx,vz,id)=>{if(id==='food'&&speed>2.6)round?.bump()})
  return {
    tick(dt){round?.tick(dt)},
    after(dt,t){round?.after(dt,t)}
  }
}
