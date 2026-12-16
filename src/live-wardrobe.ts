import type {Campus,Module,Page} from './campus-api'
import {WardrobeRig} from './wardrobe-rig'
import {describe,key,loadCloset,original,price,rack,sections,type Closet,type Look} from './wardrobe-catalog'
import {PI} from './math'

const duration=22
const shop='clothes'
const page='wardrobe'

export default function(h:Campus):Module{
  const g=h.g,w=g.walker,rig=new WardrobeRig(g.actor)
  const data=loadCloset(h.read<Partial<Closet>>(page,{}))
  let choice=data.current.slice(),section=0,deadline=0
  const inside=()=>h.call('venue:inside')===shop
  const equal=(a:Look,b:Look)=>a.every((v,i)=>v===b[i])
  const name=()=>describe(choice)
  const equipped=()=>equal(choice,data.current)
  const apply=(look:Look)=>{
    rig.wear(look)
    visible(h.time)
  }
  function visible(t:number){
    rig.update(w.motion,g.lens.firstPerson&&!g.lens.photo,t)
  }
  function save(message:string){
    const ok=h.save(page,data)
    h.say(message+(ok?'':'　浏览器未保存，当前游玩仍可使用'))
    h.refresh()
  }
  function wear(look:Look){
    const n=price(data,look)
    if(n&&!inside()){h.say('新款需要到锦云服装店购买');return}
    if(n&&!h.pay(n))return
    for(let i=0;i<look.length;i++){
      const id=key(i,look[i])
      if(!data.owned.includes(id))data.owned.push(id)
    }
    if(n)data.owned.sort()
    data.current=look.slice()
    choice=look.slice()
    apply(data.current)
    save(n?'新衣已加入衣橱并穿上':'已穿上这套搭配')
    h.call('wardrobe:change',data.current.slice())
    h.cue('clothRustle',w.pos,.53)
  }
  function storeOutfit(i:number){
    if(price(data,choice)){h.say('请先购买选中的单品');return}
    data.book[i]=choice.slice()
    save('已保存第 '+(i+1)+' 套搭配')
  }
  function moveToShop(){
    if(!h.free||!h.call('venue:go',shop)){h.say('结束活动或换乘后再前往试衣间');return}
    h.resume()
    h.say('欢迎来锦云服装店，在柜台或衣架旁选购')
  }
  function start(){
    if(!h.free||g.transferring||g.active||!w.grounded||!w.canBoard||h.call('object:held')||g.actor.activity){
      h.say('请先结束活动、放下手中物品，在平地站好')
      return
    }
    if(!inside()&&price(data,choice)>0){h.say('到锦云服装店免费试穿新款');return}
    deadline=h.time+duration
    h.resume()
    g.lens.setLeisure(w.yaw+PI+.13,.089,2.93)
    apply(choice)
    h.cue('clothRustle',w.pos,.41)
  }
  function end(reopen=false){
    if(!deadline)return
    deadline=0
    g.lens.endLeisure()
    apply(data.current)
    if(reopen)h.open(page)
  }
  function draw(p:Page){
    const shopHere=inside(),cost=price(data,choice)
    p.title(shopHere?'锦云服装店':'个人衣橱',name())
    const canTry=shopHere||!cost
    p.row(['全屏试穿',start,false,!canTry],
      [cost?'购买并穿上 · '+cost+' 券':'穿上搭配',()=>wear(choice),false,equipped()||!canTry])
    if(!shopHere)p.item('前往锦云服装店','试穿新款、按选中单品结算。已有衣物随时可换。',moveToShop,'到店',!h.free)
    else p.text('试穿免费，离开试穿时自动恢复原搭配。'+(cost?'尚未拥有的单品共 '+cost+' 券。':'所选单品都在衣橱里。'))
    const select=(i:number)=>{section=i;p.refresh()}
    for(let n=0;n<2;n++){
      const i=n*3
      p.row([sections[i],()=>select(i),section===i],
        [sections[i+1],()=>select(i+1),section===i+1],[sections[i+2],()=>select(i+2),section===i+2])
    }
    const index=section
    for(const [i,item] of rack[index].entries()){
      const owned=data.owned.includes(key(index,i)),picked=choice[index]===i
      const badge=(picked?'已选 · ':'')+(owned?'在衣橱':item.cost+' 券')
      p.item(item.name,item.note,()=>{choice[index]=i;p.refresh()},badge)
    }
    p.row(['撤销选择',()=>{choice=data.current.slice();p.refresh()},false,equipped()],
      ['选回原款',()=>{choice=original();p.refresh()}])
    p.section('我的搭配')
    for(const [i,entry] of data.book.entries()){
      const title='搭配 '+(i+1)
      if(entry){
        p.item(title,describe(entry),()=>wear(entry),equal(data.current,entry)?'已穿':'穿上',equal(data.current,entry))
        p.button('用所选搭配覆盖第 '+(i+1)+' 套',()=>storeOutfit(i),false,!!cost||equal(choice,entry))
      }else p.button('保存为'+title,()=>storeOutfit(i),false,!!cost)
    }
  }
  h.app(page,'个人衣橱','换装、试穿与收藏搭配',draw)
  h.on('venue:use',(id:string,k:string)=>{
    if(id!==shop)return
    section=k==='accessory'?3:0
    choice=data.current.slice()
    h.open(page)
    return true
  })
  h.on('wardrobe:current',()=>data.current.slice())
  h.on('wardrobe:fitting',()=>!!deadline)
  // Refreshing a tab tears down its old controls too. Keep the draft
  // separate from the worn outfit through those intermediate refreshes.
  h.on('page:enter',()=>{if(deadline)end()})
  function tick(_dt:number,t:number){
    if(!deadline)return
    if(!h.free||!h.playable||g.active||!w.grounded||!w.canBoard||h.call('object:held')){end();return}
    h.block()
    const left=deadline-t
    if(left<=0||h.hit('KeyE')){end(true);return}
    g.lens.firstPerson=false
    h.status('试穿 · '+Math.ceil(left)+' 秒',g.input.label('KeyE')+' 返回衣橱 · 转动视角看细节，滚轮调远近',left/duration,97)
  }
  function leave(){
    end()
    choice=data.current.slice()
  }
  apply(data.current)
  return {tick,frame:(_,t)=>visible(t),leave,reset:leave}
}
