import type {Campus,Module,Page} from './campus-api'
import type {Group} from 'three'
import {abs,atan2,turn,vec,type Pt} from './math'
import {activitySpan,type Activity} from './kisaki-activity'
import {arrange,capacity,furniture,gap,issue,item,kinds,palettes,place,unpack,type Kind,type Piece} from './home-plan'
import {HomeRoom} from './home-room'
import {floorPlan} from './home-map'

type View='plan'|'store'|'stock'
type Clip=Exclude<Activity,''>
const activity:Partial<Record<Kind,Clip>>={table:'sample',tea:'sip',desk:'study',shelf:'study',easel:'paint',plant:'pluck'}
// Normalised contact times follow the wrist and prop keys. Never book
// the whole phrase in advance: a step or a second press interrupts it.
const foley:Partial<Record<Clip,[phase:number,cue:string,force:number][]>>={
  sip:[[.18,'room:cup',.51],[.478,'room:sip',.93],[.824,'room:cup',.85]],
  study:[[.34,'room:page',.87],[.63,'room:paper',.48]],
  paint:[[.245,'room:brush',.64],[.49,'room:brush',.92],[.70,'room:brush',.53]],
  sample:[[.237,'room:cup',.36],[.532,'room:crumb',.52]],
  pluck:[[.346,'room:leaf',.74],[.618,'room:leaf',.37]]
}
const compass=['南','东','北','西']

export default function home(h:Campus):Module{
  const {g}=h,{walker:w,actor}=g
  let items=unpack(h.read('home',null))
  let room:HomeRoom|undefined,undo:Piece[]|undefined
  let scene:HomeRoom|undefined,doorway:Group|undefined
  let selected=0,view:View='plan',focus:Kind|undefined
  let action:{clip:Clip;target:Piece;time:number}|undefined
  const here=()=>room?{x:w.pos.x-room.center[0],z:w.pos.z-room.center[2]}:undefined
  const editable=()=>!room||w.canBoard&&!g.active&&!action
  const save=(data:Piece[])=>h.save('home',data)
  function refresh(){if(room||doorway)scene?.draw(items,doorway)}
  function change(next:Piece[],message=''){
    if(!editable()){h.say('请先起身，结束手上的动作');return false}
    const problem=issue(next,here())
    if(problem){h.say(problem);return false}
    if(!save(next)){h.say('未能保存布置，已保留原来的房间');return false}
    undo=items;items=next
    refresh()
    if(message)h.say(message)
    return true
  }
  function alter(p:Piece,data:Partial<Piece>){
    return change(items.map(q=>q===p?{...q,...data}:q))
  }
  function buy(kind:Kind,p:Page){
    if(items.length>=capacity){h.say('家具仓库已满');return}
    if(!editable()){h.say('请先起身再添置家具');return}
    const spec=furniture[kind],piece=item(kind,items[selected].style)
    const next=[...items,piece]
    const placed=place(next,piece,here())
    if(!h.pay(spec.price))return
    if(!save(next)){
      if(!h.unlimited)h.earn(spec.price)
      h.say('购买未保存，校园券未扣除')
      return
    }
    selected=items.length
    items=next;undo=undefined
    refresh()
    h.say(spec.name+(placed?'已送达，进入布置页可调整位置':'已收入仓库，腾出空位后即可摆放'))
    p.refresh()
  }
  function travel(id:string){
    if(h.free&&h.call<boolean>('venue:go',id))h.resume()
    else h.say('请先结束当前活动或换乘')
  }
  function draw(p:Page){
    const current=items[selected],count=items.filter(q=>q.placed).length
    const store=h.call('venue:inside')==='furniture'
    const info=furniture[current.kind]
    function pane(v:View){view=v;p.refresh()}
    function select(index:number){selected=index;pane('plan')}
    const locked=!editable()
    p.title(view==='store'?'青瓷家具店':'妃咲休息室','房内 '+count+' 件 · 收起 '+(items.length-count)+' 件 · '+(h.unlimited?'无限校园券':h.tickets+' 校园券'))
    p.row(['布置房间',()=>pane('plan'),view==='plan'],['我的家具',()=>pane('stock'),view==='stock'],['选购家具',()=>pane('store'),view==='store'])
    if(locked)p.text('请先起身或结束互动，再调整家具。')
    p.row([room?'回到房间':'前往休息室',()=>room?h.resume():travel('home'),false,!room&&!h.free],
      [store?'回到店内':'前往家具店',()=>store?h.resume():travel('furniture'),false,!store&&!h.free])
    if(view==='store'){
      p.text('家具会送到休息室。空间不足时先收入仓库，颜色可免费更换。')
      if(items.length>=capacity)p.text('仓库已满，最多拥有 '+capacity+' 件家具。')
      const buyRow=(kind:Kind)=>{
        const spec=furniture[kind],n=items.filter(i=>i.kind===kind).length
        p.item(spec.name+(n?' · 已有 '+n+' 件':''),spec.use+' · '+spec.w+' × '+spec.d+' 米',
          ()=>buy(kind,p),spec.price+' 券购买',locked||items.length>=capacity)
      }
      if(focus){p.section('展厅同款');buyRow(focus)}
      p.section('全店家具 · '+kinds.length+' 款')
      for(const k of kinds)if(k!==focus)buyRow(k)
      return
    }
    if(view==='stock'){
      p.text('选择家具调整位置和颜色。收起的家具不会丢失。')
      for(const [i,q] of items.entries()){
        const detail=furniture[q.kind]
        p.item((i+1)+' · '+detail.name,palettes[q.style].name+' · '+detail.use,
          ()=>select(i),q.placed?'已摆放':'在仓库')
      }
      return
    }
    function apply(data:Partial<Piece>){if(alter(current,data))p.refresh()}
    function move(index:number,x:number,z:number){
      selected=index
      alter(items[index],{x,z,placed:true})
      p.refresh()
    }
    p.section('平面布置 · 入口朝下')
    p.text('拖动家具，或选中后点空地。亮边朝向正面，移动一格为 0.25 米。')
    if(typeof document!=='undefined')p.node(floorPlan(items,selected,here(),select,move))
    p.row(['上一件',()=>select((selected+items.length-1)%items.length)],
      [(selected+1)+' / '+items.length,()=>pane('stock')],['下一件',()=>select((selected+1)%items.length)])
    p.section((selected+1)+' · '+info.name+' · '+(current.placed?'朝'+compass[current.turn]:'已收起'))
    if(current.placed){
      const {x,z}=current
      p.row(['← 向左',()=>apply({x:x-.25}),false,locked],['↑ 向上',()=>apply({z:z-.25}),false,locked],['向右 →',()=>apply({x:x+.25}),false,locked])
      p.row(['转向 90°',()=>apply({turn:(current.turn+1)%4}),false,locked],['↓ 向下',()=>apply({z:z+.25}),false,locked],['收起',()=>apply({placed:false}),false,locked])
    }else p.button('自动寻找空位',()=>{
      const q={...current},next=items.map(i=>i===current?q:i)
      if(!place(next,q,here()))h.say('房间里没有合适的空位，请先收起其他家具')
      else if(change(next))p.refresh()
    },false,locked)
    for(const i of [0,2])p.row([palettes[i].name,()=>apply({style:i}),current.style===i,locked],
      [palettes[i+1].name,()=>apply({style:i+1}),current.style===i+1,locked])
    p.section('全屋布局')
    function layout(mirror:boolean){
      const next=arrange(items,mirror)
      const left=next.filter(q=>!q.placed).length
      if(change(next,left?'空间不足，'+left+' 件家具留在仓库':'家具已重新摆好'))p.refresh()
    }
    p.row(['东窗书房',()=>layout(false),false,locked],['西窗书房',()=>layout(true),false,locked],
      ['撤销布置',()=>{if(undo&&change(undo))p.refresh()},false,locked||!undo])
    p.row(['全屋用此配色',()=>{if(change(items.map(q=>({...q,style:current.style}))))p.refresh()},false,locked],
      ['全部收起',()=>{if(change(items.map(q=>({...q,placed:false}))))p.refresh()},false,locked||!count])
  }
  h.app('home','我的休息室','添置家具、自由摆放、挑选全屋配色',draw)
  h.on('venue:use',(id:string,key:string)=>{
    if(id!=='home'&&id!=='furniture')return
    view=id==='home'?'plan':'store'
    focus=key==='sofa'||key==='table'?key:undefined
    h.open('home')
    return true
  })
  function stop(){
    if(action&&actor.activity===action.clip){actor.activity='';actor.activityTime=0}
    action=undefined
  }
  function furnitureScene(){
    if(scene)return scene
    const center=h.call<Pt>('venue:center','home')
    if(center)scene=new HomeRoom(g.city,center)
    return scene
  }
  function enter(id:string){
    if(id!=='home'||room)return
    doorway=undefined
    room=furnitureScene()
    refresh()
  }
  h.on('venue:view',(id:string,group:Group)=>{
    if(id!=='home'||room||doorway===group)return
    doorway=group
    furnitureScene()?.draw(items,group)
  })
  h.on('venue:hide',(id:string)=>{
    if(id!=='home'||!doorway)return
    doorway=undefined
    scene?.hide()
  })
  h.on('venue:enter',enter)
  h.on('ready',()=>enter(h.call('venue:inside')))
  h.on('venue:leave',(id:string)=>{
    if(id!=='home')return
    stop();room?.hide();room=undefined
  })
  function use(q:Piece){
    if(!room)return
    if(q.kind==='lamp'||q.kind==='divider'){
      const [x,y,z]=room.center,at=vec(x+q.x,y+1.07,z+q.z)
      if(q.kind==='lamp'){
        const on=!q.on
        if(alter(q,{on}))h.cue('lampSwitch',at,+on)
      }else if(alter(q,{style:(q.style+1)%palettes.length}))h.cue('room:leaf',at,.92)
      return
    }
    const clip=activity[q.kind]
    if(!clip||actor.activity||h.call('object:held'))return
    action={clip,target:q,time:0}
    actor.activity=clip
    actor.activityTime=0
    h.cue('clothRustle',w.pos,.35)
  }
  function tick(dt:number){
    if(!room)return
    if(!h.free||g.active||!w.canBoard||!w.grounded||g.combat.busy||h.call('object:held')){stop();return}
    if(!h.playable)return
    const p=here()!
    if(action){
      const {target:q,clip}=action
      if(g.input.x||g.input.y||h.hit('Space')||h.hit('KeyE')){stop();h.use('KeyE');return}
      const before=action.time
      action.time+=dt
      const sounds=foley[clip]
      if(sounds)for(const [phase,cue,gain] of sounds){
        const hit=phase*activitySpan[clip]
        if(before<hit&&action.time>=hit)h.cue(cue,w.pos,gain)
      }
      if(action.time>=activitySpan[clip]){
        stop()
        if(clip==='sip'||clip==='sample'){
          const gained=h.call<number>('care:food',clip==='sip'?'tea':'snack')
          if(gained)h.say((clip==='sip'?'热茶':'点心')+' · 生命 +'+gained)
        }
        if(q.kind==='plant'||q.kind==='easel')alter(q,{on:!q.on})
        return
      }
      h.block()
      w.yaw=turn(w.yaw,atan2(q.x-p.x,q.z-p.z),9,dt)
      actor.activityTime=action.time
      h.status(furniture[q.kind].name,g.input.label('KeyE')+' 结束互动',action.time/activitySpan[clip],36)
      return
    }
    if(actor.activity||abs(w.pos.y-room.center[1])>.26)return
    let best=.89**2,target:Piece|undefined
    for(const item of items){
      if(!item.placed||item.kind==='rug'||furniture[item.kind].seat)continue
      const d=gap(item,p)
      if(d>=best)continue
      best=d;target=item
    }
    if(!target)return
    const q=target,name=q.kind==='lamp'?q.on?'熄灭纱灯':'点亮纱灯':furniture[q.kind].use
    h.offer(name,()=>use(q),best<.474**2?52:44)
  }
  return {tick,leave:stop,reset(){stop();refresh()}}
}
