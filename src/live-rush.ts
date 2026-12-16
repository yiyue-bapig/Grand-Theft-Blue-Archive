import type {Campus,Page} from './campus-api'
import type {RushSpec} from './rush-api'
import {RushControl} from './rush-session'
import survival from './rush-survival'
import arena from './rush-arena'
import courses from './rush-courses'
import {icon} from './sandbox-art'
import './rush.css'

const order=['escape','wanted','speed','last','rooftop','cargo','smash','stunt']
const style:Record<string,[string,string,string]>={
  escape:['追逐','flag','rose'],wanted:['生存','star','rose'],speed:['竞速','surge','blue'],
  last:['淘汰','sedan','blue'],rooftop:['跑酷','wind','green'],cargo:['争夺','pin','green'],
  smash:['破坏','repair','gold'],stunt:['飞跃','surge','gold'],soccer:['对抗','mini','green']
}
const el=<K extends keyof HTMLElementTagNameMap>(tag:K,css:string,text='')=>{
  const node=document.createElement(tag);node.className=css
  if(text)node.textContent=text
  return node
}
type RecordRow={title:string,score:number,count:number,stars:number}
export default function install(h:Campus){
  const all:readonly RushSpec[]=[...survival,...arena,...courses]
  const control=new RushControl(h,all)
  const primary=order.map(id=>all.find(q=>q.id===id)!)
  const last=all.filter(q=>q.id==='last'||q.id.startsWith('last-'))
  const extra=all.filter(q=>q.group==='arena'&&!last.includes(q)||q.id==='soccer')
  const record=(q:RushSpec)=>h.call<RecordRow|undefined>('record','rush:'+q.id)
  let selected='',track=0
  function draw(p:Page){
    const q=selected==='last'?last[track]:all.find(q=>q.id===selected)
    if(q){
      const best=record(q),active=h.task?.id==='rush:'+q.id,pending=h.pending?.id==='rush:'+q.id
      const no=order.indexOf(q.id.split('-')[0])
      const head=el('div','cp-cover rush-cover')
      head.append(el('small','',no<0?'竞技场　/　对抗赛':'极限挑战　/　'+String(no+1).padStart(2,'0')),
        el('strong','',q.title),el('b','',q.area+(q.foot?'　·　步行进圈':'　·　到场启动')))
      p.node(head)
      if(selected==='last'){
        p.section('选择场地')
        p.row(...last.map((s,i):[string,()=>void,boolean]=>[
          ['白虎公园','六和阁','茶园'][i]??s.area,()=>{track=i;p.refresh(true)},track===i]))
      }
      p.text(q.description)
      if(best)p.text('本机最佳　'+'★'.repeat(best.stars)+'　'+best.score+' 分　·　完成 '+best.count+' 次')
      if(active||pending){
        p.button(active?'继续挑战':'继续前往',()=>{if(pending)h.call('mission:navigate');h.resume()},true)
        p.button(pending?'取消接取':'结束挑战',()=>{h.cancel();p.refresh();h.say(pending?'起点已移除':'已结束挑战')})
      }else if(!h.free||h.pending){
        p.item('查看当前活动','结束当前活动或取消接取，再来挑战。',()=>h.open('jobs'),'任务栏')
      }else{
        p.button('接取挑战',()=>{control.book(q.id)},true)
        p.text('到达前不计时。进入金色光圈开始，按 '+h.g.input.label('KeyJ')+' 可取消接取。')
      }
      p.row(['返回列表',()=>{selected='';p.refresh(true)}],['本机榜',()=>h.call('progress:open','boards')])
      return
    }
    const stars=primary.reduce((n,spec)=>n+(spec.id==='last'?Math.max(0,...last.map(a=>record(a)?.stars??0)):record(spec)?.stars??0),0)
    const cover=el('div','cp-cover rush-cover')
    cover.append(el('small','','山海经　/　街头竞技'),el('strong','','极限挑战'),el('b','','挑战星级　'+stars+' / 24　　·　　三星基础奖励 11 校园券'))
    p.node(cover)
    if(control.last&&!h.task&&!h.pending){
      const r=control.last
      p.item('上次 · '+r.title,r.summary,()=>control.book(r.id),'再来一次',!h.free)
    }
    const cards=(list:readonly RushSpec[])=>{
      const grid=el('div','rush-grid')
      for(const spec of list){
        const {id,title,area}=spec,idx=order.indexOf(id),[tag,art,theme]=style[id]??style.speed
        const r=id==='last'?Math.max(0,...last.map(l=>record(l)?.stars??0)):record(spec)?.stars??0
        const card=el('button','rush-card '+theme),pic=el('i','')
        card.type='button';card.dataset.rush=id
        card.onclick=()=>{selected=id;p.refresh(true)}
        pic.innerHTML=icon(art)
        card.append(pic,el('small','',(idx>=0?'0'+(idx+1)+'　':'')+tag),
          el('b','',title),el('span','',id==='last'?'三处赛场可选':area),el('em',r?'earned':'','★'.repeat(r)+'☆'.repeat(3-r)))
        grid.append(card)
      }
      p.node(grid)
    }
    cards(primary)
    if(extra.length){
      p.section('场地对抗')
      cards(extra)
    }
    p.row(['全城大事件',()=>h.open('incidents')],['本机榜',()=>h.call('progress:open','boards')])
  }
  h.app('rush','极限挑战','八项高难度挑战 · 追逐、飞跃与车队争夺',draw)
  h.on('page:enter',(id:string)=>{if(id==='main'||id==='jobs')selected=''})
  return control
}
