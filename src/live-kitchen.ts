import type {Campus,Module,Page} from './campus-api'
import type {Piece} from './prop-world'
import type {Pt} from './math'
import {weatherNames} from './climate-presets'
import {Craft,materials,provisions,recipes,foodKind,recoveryHP,type Food,type FoodKind,type Material,type Recipe} from './kitchen-recipes'

const tabs={kitchen:'点心房',alchemy:'炼丹房',mart:'便利店',bag:'背包'}
type Tab=keyof typeof tabs
type Supply=Material|Food
type Stock=Record<Supply,number>
type Buff={speed:number;jump:number;left:number;label:string}
const foods=Object.keys(provisions) as Food[]
const pantry=Object.keys(materials) as Material[]
const shop:Food[]=['juice','cocoa','snack']
const seasons=['晴朗或多云','雨后、雨雪或阴天','薄雾或阵风']
const season=[0,1,1,0,1,1,2,1,2]
const title=(id:Supply)=>id in materials?materials[id as Material]:provisions[id as Food][0]
const enough=(bag:Stock,r:Recipe)=>pantry.every(k=>bag[k]>=(r.need[k]??0))
const effect=(speed:number,jump:number,seconds:number)=>
  [speed>1?'移速 +'+Math.round((speed-1)*100)+'%':'',jump>1?'跳跃 +'+Math.round((jump-1)*100)+'%':'',
    Math.ceil(seconds)+' 秒'].filter(Boolean).join(' · ')
const key='kitchen-stock'
const limit=99

export default function install(h:Campus):Module{
  const consume=(kind:FoodKind)=>h.call<number>('care:food',kind)||0
  const recover=(kind?:FoodKind)=>{
    const gained=kind&&consume(kind)
    return gained?' · 生命 +'+gained:''
  }
  if(h.g.leisure)h.g.leisure.onConsume=consume
  // The inn is part of the street geometry. Use the serving side of its
  // existing 7.83 m counter, away from the benches and both doors.
  const counter=h.g.city?.interiors?.find(r=>r.tag==='鱼跃面馆')?.g.p(2.35,0,-.266)
  function noodles(){
    if(!counter||!h.free||!h.playable||h.g.active||!h.g.walker.canBoard||!h.g.walker.grounded)return
    const hp=h.g.combat.hp
    if(hp<=0||hp>=100||h.g.combat.busy||Math.abs(h.pos.y-counter[1])>.35||
      (h.pos.x-counter[0])**2+(h.pos.z-counter[2])**2>1.12**2)return
    h.offer('手打面 · 2 券 · 生命 +30',()=>{
      if(h.g.combat.hp<=0||h.g.combat.hp>=100||!h.pay(2))return
      h.cue('room:cup',h.pos,.58)
      h.say('鱼跃面馆 · 手打面'+recover('meal'))
    })
  }
  const raw=h.read<Partial<Stock>|null>(key,null)
  const bag={} as Stock
  for(const id of [...pantry,...foods]){
    const n=raw?.[id]
    bag[id]=typeof n==='number'&&Number.isSafeInteger(n)&&n>=0?Math.min(n,limit):
      !raw&&id in materials?3:!raw&&id==='juice'?1:0
  }
  let tab:Tab='kitchen',round:Craft|undefined,unsaved=false
  const button=()=>h.g.input.label('KeyE')
  const weather=()=>h.g.climate.mode
  const matched=(id:Food)=>provisions[id][4]===season[weather()]
  const duration=(id:Food)=>provisions[id][3]*(matched(id)?1.5:1)
  const explain=(id:Food)=>{
    const [,s,j,,w]=provisions[id]
    const kind=foodKind[id]
    return (kind?'生命 +'+recoveryHP[kind]+' · ':'')+effect(s,j,duration(id))+' · '+(matched(id)?'天气加成中':seasons[w]+'延时')
  }
  function commit(){unsaved=!h.save(key,bag)}
  function message(p:Page,text:string){
    p.refresh()
    h.say(text)
  }
  function purchase(p:Page,id:Supply,count:number,cost:number){
    if(!h.free)return
    if(bag[id]+count>limit)return message(p,'背包这格已满')
    if(!h.pay(cost))return
    bag[id]+=count
    commit()
    message(p,'已装入背包 · '+title(id)+' × '+count)
  }
  function use(p:Page,id:Food){
    if(!h.free||bag[id]<=0)return
    const [name,speed,jump]=provisions[id]
    const boost=h.call<Buff|null>('buff',speed,jump,duration(id),name)
    if(!boost){h.say('当前不能使用，请稍后再试');return}
    bag[id]--
    commit()
    message(p,name+recover(foodKind[id])+' · '+effect(boost.speed,boost.jump,boost.left))
  }
  function pack(p:Page){
    const obj=h.call<Piece|undefined>('object:held')
    if(!obj||obj.removed||obj.stand.source==='task')return
    const id=obj.kind==='orange'||obj.kind==='pear'?'fruit':obj.kind==='drink'?'juice':undefined
    if((id||obj.kind==='haw'||obj.kind==='bun')&&h.g.combat?.hp>0&&h.g.combat.hp<100){
      const kind=id==='juice'?'drink':'snack'
      p.item((kind==='drink'?'喝掉':'吃掉')+obj.form.label,'消耗手中这一份，恢复 '+recoveryHP[kind]+' 点生命。',()=>{
        if(!h.free||h.g.combat.hp<=0||h.g.combat.hp>=100||obj.removed||
          h.call('object:held')!==obj||!h.call('object:remove',obj))return
        h.cue(kind==='drink'?'leisure:sip':'room:crumb',h.pos,.54)
        message(p,obj.form.label+recover(kind))
      },'享用',!h.free)
    }
    if(!id)return
    p.item('收好'+obj.form.label,'消耗手中物件，换成一份'+title(id),()=>{
      if(!h.free||h.call('object:held')!==obj||bag[id]>=limit||!h.call('object:remove',obj))return
      bag[id]++
      commit()
      message(p,'已入库 · '+title(id)+' × 1')
    },'入库',!h.free||bag[id]>=limit)
  }
  function visit(place:Recipe['shop'],desk:Pt){
    const center=h.call<Pt|undefined>('venue:center',place)
    if(!center)return false
    return h.call<boolean>('venue:go',place,desk[0]-center[0],desk[2]-center[2],Math.PI)
  }
  function start(r:Recipe){
    if(!h.free||round)return false
    if(!enough(bag,r)||bag[r.id]>=limit){
      h.say(!enough(bag,r)?'食材不足，先到百味铺补货':'背包这格已满')
      return false
    }
    const desk=h.call<Pt|undefined>('venue:desk',r.shop)
    if(!desk){h.say('暂时找不到操作台，食材已保留');return false}
    const id='kitchen:'+r.id,name=title(r.id)
    if(h.book?.(id,name,desk,()=>start(r),1.42))return h.pending?.id===id
    if(h.book&&h.call('venue:inside')!==r.shop){
      h.say('请到'+tabs[r.shop]+'的操作台前制作')
      return false
    }
    const craft=new Craft(r)
    const cancel=()=>{if(round===craft)round=undefined}
    const retry=()=>{if(round===craft)h.cancel();start(r)}
    if(!h.begin({id,title:name,cancel,retry}))return false
    if(!h.book&&!visit(r.shop,desk)){
      h.finish(0,0,'操作台无法使用，食材已保留',0)
      return false
    }
    round=craft
    h.say(craft.cooking?'按住 '+button()+' 加热，松开降温。每步在目标区间累计 2 秒。':
      '按住 '+button()+' 注入，到目标区间时松手。累计三次失误则结束。',3700)
    return true
  }
  function settle(craft:Craft){
    if(round!==craft||craft.result===undefined)return
    round=undefined
    const score=craft.result,r=craft.recipe
    if(!score){h.finish(0,0,(craft.countdown<=0?'工序超时':'三次剂量偏差')+' · 食材已保留',0);return}
    const stars=score>=85?3:score>=65?2:1
    const count=stars===3&&bag[r.id]<=limit-2?2:1
    for(const k of pantry)bag[k]-=r.need[k]??0
    bag[r.id]+=count
    commit()
    tab='bag'
    h.finish(stars,stars===3?1:0,title(r.id)+' × '+count+' 已入背包 · '+score+' 分',score)
  }
  function draw(p:Page){
    p.title('百味铺',weatherNames[weather()]+' · '+(h.unlimited?'无限校园券':h.tickets+' 张校园券'))
    if(unsaved)p.text('本地存档不可用，背包变化会保留到本次游玩结束。')
    const active=h.call<Buff|null>('buff')
    if(active?.left)p.text(active.label+' · '+effect(active.speed,active.jump,active.left))
    if(round){
      const recipe=round.recipe
      p.section(title(recipe.id)+' · 第 '+round.step+' 步')
      p.text(round.cooking?'按住互动键升温，松开降温。每步在目标区间内累计 2 秒。':'按住互动键注入，刻度进入范围时松手。三次失误或单步超时则失败。')
      p.row(['继续',()=>h.resume()],['重新制作',()=>{
        if(h.book)h.call('task:retry')
        else{h.cancel();start(recipe)}
      }],['取消',()=>{h.cancel();p.refresh()}])
      return
    }
    const switchTo=(t:Tab)=>{tab=t;p.refresh()}
    p.row(...(Object.keys(tabs) as Tab[]).map((t):[string,()=>void,boolean]=>[tabs[t],()=>switchTo(t),tab===t]))
    if(!h.free)p.text('结束当前活动后可制作、购买或使用补给。')
    if(h.g.combat&&h.g.combat.hp<100)p.text('生命 '+Math.ceil(h.g.combat.hp)+' / 100　·　食品放入背包后，使用时恢复生命。')
    p.text(pantry.map(k=>materials[k]+' '+bag[k]).join(' · '))
    pack(p)
    if(tab==='bag'){
      p.section('随身饮食')
      p.text('使用后替换当前效果。适合当天的食物会多持续一半时间。手拿蜜橘、青梨或果茶时，可在这里入库。')
      if(!foods.some(k=>bag[k]))p.button('去便利店挑补给',()=>switchTo('mart'))
      for(const id of foods)if(bag[id])p.item(title(id)+' × '+bag[id],explain(id),()=>use(p,id),'使用',!h.free)
    }else if(tab==='mart'){
      p.section('即食补给')
      for(const [i,id] of shop.entries()){
        const cost=i===2?2:1
        p.item(title(id)+' · 已有 '+bag[id],explain(id),()=>purchase(p,id,1,cost),cost+' 券',!h.free||bag[id]>=limit)
      }
      p.section('原料小包')
      for(const id of pantry)p.item(materials[id]+' × 3','已有 '+bag[id]+' / '+limit,()=>purchase(p,id,3,2),
        '2 券',!h.free||bag[id]+3>limit)
    }else{
      p.section(tab==='kitchen'?'控火 · 三道工序':'调制 · 三次定量')
      if(h.pending)p.button('已接取「'+h.pending.title+'」 · 查看任务栏',()=>h.open('jobs'))
      else p.text('接取后自行前往'+(tab==='kitchen'?'西市点心房':'百草炼丹房')+'，走进操作台前的光圈自动开始。')
      p.text((tab==='kitchen'?'按住 '+button()+' 升温，松开降温，每步在目标范围内累计 2 秒。':
        '按住 '+button()+' 注入，达到目标刻度时松开。三次失误则结束。')+'每步限时 14 秒，成功才扣料。85 分获双份和 1 券。')
      for(const r of recipes)if(tab===r.shop){
        const recipe=pantry.filter(k=>r.need[k]).map(k=>materials[k]+'×'+r.need[k]).join('、')
        const best=h.call<{score:number}|undefined>('record','kitchen:'+r.id)
        const full=bag[r.id]>=limit,ready=enough(bag,r)
        const booked=h.pending?.id==='kitchen:'+r.id
        p.item(title(r.id)+(best?.score?' · 最高 '+best.score+' 分':''),recipe+'。'+explain(r.id),()=>start(r),
          booked?'待到场':full?'已满':ready?'接取':'缺原料',!h.free||!!h.pending||!ready||full)
      }
      p.button('到便利店补货',()=>switchTo('mart'))
    }
  }
  h.on('venue:use',(id:string)=>{
    if(id==='kitchen'||id==='alchemy'||id==='mart'){
      if(round)return true
      tab=id
      h.open('kitchen')
      return true
    }
  })
  h.app('kitchen','百味铺','做点心、调制丹方、随身补给',draw)
  return {
    tick(dt){
      const c=round
      if(!c){noodles();return}
      if(!h.playable)return
      if(h.call('venue:inside')!==c.recipe.shop){
        h.finish(0,0,'已离开操作台 · 食材已保留',0)
        return
      }
      h.block()
      const signal=c.update(dt,h.down('KeyE'))
      if(c.result!==undefined){settle(c);return}
      if(signal)h.cue('play:'+signal)
      h.status(c.step+'/3 · '+c.label+' · '+c.countdown+' 秒'+(c.cooking?' · '+c.progress+'%':''),c.hint(button()),c.value/100,90)
    },
    reset(){if(round)h.cancel()}
  }
}
