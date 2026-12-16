import {Color,InstancedMesh,Matrix4,MeshBasicMaterial,RingGeometry,type Mesh,type Vector3} from 'three'
import type {Campus,Module,Page} from './campus-api'
import type {Car} from './motors-chassis'
import type {Piece as Item} from './prop-world'
import {K} from './geometry'
import {lantern} from './craft'
import {abs,clamp,half,max,min,PI,vec} from './math'

type Spec={
  id:string;name:string;rules:string;limit:number;par:number;play:(r:Round)=>(dt:number)=>void
  site:string;at:[x:number,z:number,ceiling?:number];yaw?:number;radius?:number;vehicle?:boolean
}
const groundAt=(h:Campus,x:number,z:number,ceiling=.45)=>
  vec(x,h.g.city.space.ground(x,z,ceiling,undefined,false).height,z)
const blue=0x40ccff,gold=0xffc546,mint=0x49efb9,pink=0xff789b
const flat=(p:Vector3,q:Vector3)=>(p.x-q.x)**2+(p.z-q.z)**2
const close=(p:Vector3,q:Vector3,r:number)=>flat(p,q)<=r*r&&abs(p.y-q.y)<1.55
const upright=(o:Item)=>o.rotation.x**2+o.rotation.z**2<.026
const free=(o:Item)=>!o.held&&!o.removed&&!o.car
const point=(p:Vector3,dy=0):[number,number,number]=>[p.x,p.y+dy,p.z]
function closest<T extends {pos:Vector3}>(arr:T[],at:Vector3,ok:(o:T)=>boolean){
  let choice:T|undefined,d=Infinity
  for(const o of arr)if(ok(o)){
    const n=at.distanceToSquared(o.pos)
    if(n<d){d=n;choice=o}
  }
  return choice
}
class Unavailable extends Error{}

// One short-lived batch for all ground rings, including moving or fallen items.
// The notebook's main pointer always identifies one actionable objective.
class Round{
  time=0
  cost=0
  ended=false
  private closed=false
  private items=new Set<Item>()
  private dispose:(()=>void)[]=[]
  private matrix=new Matrix4()
  private ink=new Color()
  private rings=new InstancedMesh(new RingGeometry(.89,1,36).rotateX(-half),new MeshBasicMaterial({toneMapped:false}),16)
  run!:(dt:number)=>void
  options?:(p:Page)=>void
  constructor(readonly h:Campus,readonly spec:Spec,readonly start:Vector3){
    this.rings.count=0
    this.rings.frustumCulled=false
    h.g.city.dynamic.add(this.rings)
  }
  get pos(){return this.h.pos}
  get hand(){return this.h.call<Item|undefined>('object:held')}
  get foot(){const g=this.h.g;return !g.active&&!g.transferring&&g.walker.grounded}
  key(k:string){return this.h.g.input.label('Key'+k)}
  get seconds(){return Math.ceil(max(0,this.spec.limit-this.time))}
  ground(x:number,z:number,limit=.45){return groundAt(this.h,x,z,limit)}
  night(t:number){
    const was=this.h.g.studio.hour
    this.h.hour(t)
    this.dispose.push(()=>{
      const now=this.h.g.studio.hour
      if(abs(now-t)<.5)this.h.hour(was)
    })
  }
  cleanup(fn:()=>void){this.dispose.push(fn)}
  clear(){
    if(this.closed)return
    this.ended=this.closed=true
    for(const o of this.items)this.h.call('object:remove',o)
    this.items.clear()
    for(let i=this.dispose.length-1;i>=0;i--)this.dispose[i]()
    this.dispose.length=0
    this.options=undefined
    this.run=()=>{}
    this.rings.removeFromParent()
    this.rings.geometry.dispose()
    this.rings.material.dispose()
    this.rings.dispose()
  }
  tick(dt:number){
    if(this.ended||!this.h.playable)return
    this.time+=dt
    if(this.time>=this.spec.limit)return this.fail('时间到，未能完成全部目标')
    this.rings.count=0
    this.run(dt)
    if(this.rings.count&&!this.ended){
      this.rings.instanceMatrix.needsUpdate=true
      this.rings.instanceColor!.needsUpdate=true
    }
  }
  ring(p:Vector3,r:number,color=blue){
    if(flat(p,this.pos)>95*95)return
    const i=this.rings.count++
    this.rings.setMatrixAt(i,this.matrix.makeScale(r,1,r).setPosition(p.x,p.y+.059,p.z))
    this.rings.setColorAt(i,this.ink.setHex(color))
  }
  status(detail:string,fraction:number){
    this.h.status(this.spec.name+' · '+this.seconds+' 秒',detail,clamp(fraction,0,1),80)
  }
  offer(title:string,fn:()=>void){
    this.h.offer(title,()=>{if(!this.ended)fn()},88)
  }
  item(type:string,p:Vector3,lift=.06){
    const o=this.h.call<Item|undefined>('object:add',type,point(p,lift))
    if(!o)throw new Unavailable('场地没有足够的物件空位，请先收回一些道具')
    this.items.add(o)
    return o
  }
  remove(o:Item){
    if(this.items.delete(o))this.h.call('object:remove',o)
  }
  pickup(o:Item){
    if(this.foot&&!this.hand&&close(o.pos,this.pos,1.75))
      this.offer('拿起'+o.form.label,()=>this.h.call('object:take',o))
  }
  // A ball thrown into the lake or a box loaded into a passing vehicle
  // cannot permanently strand a task. Only round-owned objects are reset.
  recover(o:Item,home:Vector3,range=22){
    if(o.removed){this.fail(o.form.label+'已损坏，请重试');return false}
    if(!o.held&&(o.car||o.pos.y< -1||flat(o.pos,home)>range*range)){
      if(!this.h.call('object:move',o,point(home,.09))){
        this.fail('道具无法复位，请重试');return false
      }
      this.cost+=35
      this.h.say(o.form.label+'已回到起点 · 扣 35 分')
    }
    return true
  }
  spawn(model:string){
    if(!this.h.call('car:spawn',model)||!this.h.g.fleet.active)
      throw new Unavailable('附近没有空车位，请稍后重试')
    return this.h.g.fleet.active
  }
  hit(text:string){
    this.h.cue('play:hit')
    this.h.say(text,1350)
  }
  fail(text:string){
    if(this.ended)return
    this.ended=true
    this.h.finish(0,0,text,0)
  }
  win(text:string){
    if(this.ended)return
    this.ended=true
    const {par,limit}=this.spec
    const score=max(1,Math.round(1000-this.cost-400*max(0,this.time-par)/(limit-par)))
    const stars=score>=850?3:score>=650?2:1
    this.h.finish(stars,stars+1,text+' · '+this.time.toFixed(1)+' 秒 · '+score+' 分',score)
  }
}

// Evaluate a continuous vertical chain from the actual floor. A held box,
// a bridge across a gap or the top of a falling pile never counts as a tower.
function tower(r:Round){
  const pad=r.ground(-21,-38.5)
  const boxes=[pad,r.ground(-23,-38),r.ground(-19,-38),r.ground(-23,-36),r.ground(-19,-36)].map(home=>{
    const o=r.item('carton',home)
    return {home,o,prev:o.pos.clone(),stable:false}
  })
  let hold=0
  return (dt:number)=>{
    for(const b of boxes){
      if(!r.recover(b.o,b.home))return
      b.stable=free(b.o)&&upright(b.o)&&b.o.pos.distanceToSquared(b.prev)<(.09*dt)**2
      b.prev.copy(b.o.pos)
    }
    let support=pad,n=0,y=pad.y
    for(;n<4;n++){
      let next:Item|undefined,dist=n?.32**2:.89**2
      for(const b of boxes){
        const o=b.o
        if(!b.stable||abs(o.pos.y-o.form.h*.5-y)>.052)continue
        const d=flat(support,o.pos)
        if(d<dist){dist=d;next=o}
      }
      if(!next)break
      support=next.pos
      y=next.pos.y+next.form.h*.5
    }
    hold=n===4?hold+dt:0
    if(hold>=2)return r.win('四层纸箱塔稳住了')
    r.ring(pad,.9,n===4?mint:gold)
    r.h.target(support,n===4?'保持稳定':'纸箱塔 · '+n+'/4')
    r.status(n===4?'稳住 '+hold.toFixed(1)+' / 2 秒':n+' / 4 层 · '+(r.hand?'瞄准顶面放下 · 右键精调':'将纸箱叠在金圈内'),(n+hold*.5)/5)
  }
}

function china(r:Round){
  const truck=r.spawn('truck'),end=r.ground(90,-62.4)
  const jars:Item[]=[]
  for(let i=0;i<3;i++){
    const o=r.item('urn',truck.pos,2)
    if(!r.h.call('object:load',o,truck))throw new Unavailable('货厢空间不足，请先卸下原有货物')
    jars.push(o)
  }
  const prev=truck.pos.clone(),v=truck.vel.clone()
  let travel=0,hold=0,stress=0
  return (dt:number)=>{
    if(!truck.body.active||truck.wear.disabled)return r.fail('货车无法继续行驶')
    const driving=r.h.g.fleet.active===truck
    let n=0,loose:Item|undefined
    for(const o of jars)if(!o.removed){
      if(o.car===truck)n++
      else if(o.pos.y> -1&&(!loose||o.held||!loose.held&&flat(r.pos,o.pos)<flat(r.pos,loose.pos)))loose=o
    }
    if(!n&&!loose)return r.fail('青瓷已全部破损')
    const d=truck.pos.distanceTo(prev)
    if(d>2)return r.fail('货车离开运输路线，请重试')
    if(driving&&n){
      travel+=d
      const accel=truck.vel.distanceTo(v)/dt
      stress=min(360,stress+max(0,accel-7.6)*dt*6)
    }
    prev.copy(truck.pos);v.copy(truck.vel)
    const arrived=driving&&n>0&&close(truck.pos,end,5.5)&&travel>100
    hold=arrived&&abs(truck.speed)<.5?hold+dt:0
    if(hold>=1){
      r.cost+=(3-n)*250+stress
      return r.win('签收 '+n+' 件青瓷 · 颠簸扣 '+Math.round(stress)+' 分')
    }
    r.ring(end,5.5,gold)
    if(loose&&r.hand===loose&&close(r.pos,truck.pos,3.9))
      r.offer('放回货厢',()=>r.h.call('object:load',loose,truck))
    else if(loose&&free(loose))r.pickup(loose)
    if(loose&&(!driving||!n)&&r.hand!==loose)r.h.target(loose.pos,'找回青瓷')
    else if(!driving)r.h.target(truck.pos,'返回货车')
    else r.h.target(end,'东桥收货区')
    r.status('在车 '+n+'/3 · '+(arrived?'停稳 1 秒':loose?'有青瓷掉落，可下车找回':'颠簸扣 '+Math.round(stress)+' 分 · 平缓刹车'),min(.95,travel/165))
  }
}

function tow(r:Round){
  const mini=r.spawn('mini')
  r.cleanup(()=>{
    if(r.h.call('car:towed')===mini)r.h.call('car:detach')
    r.h.call('car:recall',mini)
  })
  const tow=r.spawn('tow'),end=r.ground(78,-62.4)
  r.night(23)
  const prev=mini.pos.clone(),hp=mini.wear.integrity+tow.wear.integrity
  let haul=0,hooked=false,ready=false
  return ()=>{
    if(!mini.body.active||mini.wear.disabled||!tow.body.active||tow.wear.disabled)return r.fail('救援车辆已损坏')
    const active=r.h.g.fleet.active===tow,load=r.h.call<Car|null>('car:towed')
    const d=mini.pos.distanceTo(prev)
    prev.copy(mini.pos)
    if(d>3||r.h.g.fleet.active===mini)return r.fail('请用拖车牵引指定小车')
    const attached=load===mini,arrived=close(mini.pos,end,6)
    if(active&&attached&&hooked)haul+=d
    if(ready&&active&&hooked&&!load&&arrived&&abs(tow.speed)<1){
      r.cost+=max(0,hp-mini.wear.integrity-tow.wear.integrity)*750
      return r.win('安全脱钩 · 牵引 '+Math.round(haul)+' 米')
    }
    if(hooked&&!attached){r.cost+=55;r.hit('中途脱钩 · 扣 55 分')}
    hooked=attached
    ready=active&&hooked&&arrived&&haul>=65&&abs(tow.speed)<1
    const key=r.key('Y')
    if(!active)r.h.target(tow.pos,'回到拖车')
    else if(!hooked)r.h.target(mini.pos,'待救援的小车')
    else r.h.target(end,'维修站 · 被拖车入圈')
    r.ring(end,6,gold)
    r.status(!active?'请驾驶指定拖车':load&&!attached?'按 '+key+' 松开其他车辆':!attached?'让拖车尾部靠近小车，停稳按 '+key+' 挂钩':
      ready?'按 '+key+' 脱钩交车':arrived&&haul<65?'需牵引满 65 米':'小车入圈后停稳 · 已拖 '+Math.round(haul)+' 米',min(1,haul/116))
  }
}

function fruit(r:Round){
  const lower=r.ground(-188,-109,11)
  const basket=r.item('basket',lower)
  const fruit=Array.from({length:6},(_,i)=>{
    const home=r.ground(-188.5+i%2,-111+i,11)
    const o=r.item(i%2?'orange':'pear',r.ground(-182+i,-106+(i%3-1)*.7,11),.24)
    r.h.call('object:kick',o,[-1.45,.65,(i%3-1)*.39])
    return {o,home,pos:o.pos}
  })
  let catches=0
  function collect(i:number,caught:boolean){
    r.remove(fruit.splice(i,1)[0].o)
    if(caught)catches++
    if(!fruit.length)return r.win('水果全部入筐 · 直接接住 '+catches+' 颗')
    r.hit((caught?'果筐接住了':'已装筐')+' · '+(6-fruit.length)+'/6')
  }
  return ()=>{
    if(!r.recover(basket,lower,20))return
    let held=-1
    for(let i=fruit.length-1;i>=0;i--){
      const {o,home}=fruit[i]
      if(!r.recover(o,home,20))return
      if(o.held){held=i;continue}
      // The carried basket is at waist level. Include fruit at the player's
      // feet during a scoop, but require a closer height for a resting basket.
      if(free(o)&&flat(o.pos,basket.pos)<.64**2&&abs(o.pos.y-basket.pos.y)<(basket.held?1.12:.5)){
        collect(i,true)
        if(r.ended)return
        if(held>i)held--
      }else if(o.pos.x< -191.5){
        // The shoulder is the boundary of play. Keep fruit out of traffic.
        r.h.call('object:move',o,point(home,.12))
      }else r.ring(o.pos,.22,o.kind==='orange'?gold:mint)
    }
    const target=closest(fruit,r.pos,f=>!f.o.held)
    if(held>=0){
      r.h.target(basket.pos,'竹果筐')
      if(r.foot&&close(r.pos,basket.pos,1.85))r.offer('放进果筐',()=>collect(held,false))
    }else if(target){
      r.h.target(target.pos,target.o.form.label)
      r.pickup(target.o)
    }
    r.status('入筐 '+(6-fruit.length)+'/6 · '+(held>=0?'送到竹果筐':basket.held?'用筐接住水果':'捡回水果，或提筐去接'),1-fruit.length/6)
  }
}

function shop(r:Round){
  const desk=r.start
  const goods=['鲜果','春茶','点心']
  const stalls=[
    {pos:r.ground(-37.6,-103.7),kind:0,cost:8,label:'鲜果铺'},
    {pos:r.ground(-103,-98),kind:0,cost:5,label:'西口果摊'},
    {pos:r.ground(-32,-108),kind:1,cost:8,label:'东口茶行'},
    {pos:r.ground(-57,-104),kind:1,cost:5,label:'春山茶社'},
    {pos:r.ground(-54,-108),kind:2,cost:8,label:'点心铺'},
    {pos:r.ground(-91,-108),kind:2,cost:5,label:'桂花糖铺'}
  ]
  const list=new Set([0,1,2])
  let budget=18,pin:typeof stalls[number]|undefined,want=goods.join('、')
  const allowed=(s:typeof stalls[number])=>list.has(s.kind)&&budget-s.cost>=(list.size-1)*5
  const needed=(s:typeof stalls[number])=>list.has(s.kind)
  r.options=p=>{
    p.section('采购单 · 剩 '+budget+' 点')
    p.text('蓝圈平价，金圈近路。留足每件 5 点，不能赊账。点选摊位可更改指引。')
    for(const s of stalls)if(needed(s))p.item(s.label,goods[s.kind]+' · '+s.cost+' 点',()=>{
      pin=s;r.h.resume()
    },allowed(s)?Math.round(r.pos.distanceTo(s.pos))+' 米':'预算不足',!allowed(s))
  }
  return ()=>{
    if(!list.size){
      r.h.target(desk,'交回采购单')
      r.ring(desk,1.5,mint)
      if(r.foot&&close(r.pos,desk,1.8))r.offer('核对清单并交货',()=>{
        r.cost+=(3-budget)*30
        r.win('三样齐全 · 结余 '+budget+' 点')
      })
      r.status('已购齐 · 回商会交货',.95)
      return
    }
    for(const s of stalls)if(allowed(s))r.ring(s.pos,1.08,s.cost>5?gold:blue)
    const nearby=closest(stalls,r.pos,needed)!
    const target=pin&&allowed(pin)?pin:closest(stalls,r.pos,allowed)!
    r.h.target(target.pos,target.label+' · '+goods[target.kind]+' '+target.cost+' 点')
    if(r.foot&&close(nearby.pos,r.pos,1.75)){
      const s=nearby
      if(allowed(s))r.offer('买'+goods[s.kind]+' · '+s.cost+' 点',()=>{
        if(!list.delete(s.kind))return
        budget-=s.cost
        want=goods.filter((_,i)=>list.has(i)).join('、')
        pin=undefined
        r.hit('买到'+goods[s.kind]+' · 剩 '+budget+' 点')
      })
    }
    r.status('还缺'+want+' · 余 '+budget+' 点',1-list.size/3)
  }
}

function lamps(r:Round){
  const city=r.h.g.city,origin=r.start
  r.night(19.6)
  // Reuse the district's silk, tassels and brass. The task uses the existing
  // night shader, so no permanent lights or collision bodies are registered.
  const bulbs=city.moving(city.g,g=>lantern({lamp(){}},g,0,0,0,.34),false)
  const stands=[-82,-72,-62,-52,-42].map((x,i)=>{
    const pos=r.ground(x,i%2?-104.6:-108.5),dir=i%2?-1:1
    const bulb=i?bulbs.clone():bulbs
    if(i)city.interactives.add(bulb)
    bulb.visible=false
    bulb.position.set(pos.x,pos.y+3.04,pos.z+dir*.58)
    return {pos,dir,bulb}
  })
  const poles=city.moving(city.g,g=>{
    for(const {pos,dir} of stands){
      const f=g.at(pos.x,pos.y,pos.z)
      f.post(0,0,0,.19,.23,0x496388,8,K.stone)
      f.post(0,.2,0,.057,3.04,0x9f4235,8,K.lacquer)
      f.box(0,3.04,dir*.31,.085,.09,.94,0xb67748,K.wood)
      f.rod([0,2.6,0],[0,3.05,dir*.37],.035,0xc3925a,K.gold)
      f.post(0,3.2,0,.086,.11,0xf4c565,8,K.gold,.032)
    }
  },false)
  r.cleanup(()=>{
    for(const {bulb} of stands)bulb.removeFromParent()
    poles.removeFromParent()
    for(const group of [poles,bulbs])group.traverse(o=>(o as Mesh).geometry?.dispose())
  })
  let count=0,miss=0
  const empty=(s:typeof stands[number])=>!s.bulb.visible
  return ()=>{
    const s=closest(stands,r.pos,empty)
    if(!s){
      r.h.target(origin,'灯会验收点')
      if(r.foot&&close(r.pos,origin,1.4))r.offer('验收五盏花灯',()=>r.win('灯会就绪 · 错拍 '+miss+' 次'))
      r.status('五盏齐亮 · 返回街心验收',1)
      return
    }
    for(const q of stands)if(empty(q))r.ring(q.pos,1.2,gold)
    r.h.target(s.pos,'空灯架')
    const near=r.foot&&close(r.pos,s.pos,1.85)
    const beat=Math.round(100*abs((r.time*(.86+.1*count))%2-1))
    const ok=beat>=30&&beat<=70
    if(near)r.offer(ok?'现在挂灯':'等刻度到 30～70',()=>{
      if(!ok){
        miss++;r.cost+=45;r.h.cue('play:miss')
        r.h.say('错过了 · 扣 45 分，可再试',900)
      }else if(!s.bulb.visible){
        s.bulb.visible=true
        r.hit('花灯亮起 · '+(++count)+'/5')
      }
    })
    r.status(count+'/5 · '+(near?'刻度 '+beat+' · 30～70 挂灯':'走进金圈，抓准节拍挂灯'),near?beat/100:count/5)
  }
}

function clean(r:Round){
  const bins=[-7,7].map(x=>{
    const home=r.ground(x,-34),o=r.item('bin',home)
    return {home,o,pos:o.pos}
  })
  const stuff=[[-31,-34],[-21,-35],[-16,-33],[-11,-34],[11,-34],[16,-35],[22,-33],[31,-34]].map(([x,z],i)=>{
    const home=r.ground(x,z),o=r.item(i%2?'drink':'carton',home)
    return {home,o,pos:o.pos,k:i%2}
  })
  const bag=[0,0],label=['废纸','空瓶'],ink=[gold,blue]
  let done=0,trips=0
  return ()=>{
    const size=bag[0]+bag[1],hand=r.hand
    for(const b of bins)if(!r.recover(b.o,b.home,12))return
    for(const f of stuff){
      if(!r.recover(f.o,f.home))return
      r.ring(f.pos,.45,ink[f.k])
    }
    for(let i=0;i<2;i++)r.ring(bins[i].pos,.94,ink[i])
    const slot=(b:typeof bins[number])=>bag[bins.indexOf(b)]>0
    const bin=closest(bins,r.pos,slot)
    const f=stuff.find(f=>f.o===hand)??closest(stuff,r.pos,()=>true)
    const atBin=bin&&close(bin.pos,r.pos,1.75)
    if(bin&&(size>=3||!f||atBin)){
      const k=bins.indexOf(bin)
      r.h.target(bin.pos,label[k]+'回收桶')
      if(atBin&&r.foot)r.offer('回收'+label[k]+' × '+bag[k],()=>{
        done+=bag[k];bag[k]=0;trips++
        if(done===8){
          r.cost+=max(0,trips-4)*55
          r.win('清理 8 件 · 分类投放 '+trips+' 次')
        }else r.hit('已回收 '+done+'/8')
      })
    }else if(f){
      r.h.target(f.pos,'收集'+label[f.k])
      if(r.foot&&(!hand||hand===f.o)&&close(r.pos,f.pos,1.7))r.offer('收进分类袋 · '+label[f.k],()=>{
        const i=stuff.indexOf(f)
        if(i<0)return
        r.remove(f.o);stuff.splice(i,1);bag[f.k]++
        r.hit('装袋 · '+(size+1)+'/3')
      })
    }
    r.status('回收 '+done+'/8 · 纸 '+bag[0]+' 瓶 '+bag[1]+(size>=3?' · 满袋':' · 容量 3'),done/8)
  }
}

function guest(r:Round,key:string,at:Vector3,name:string,look:number){
  const pos=r.h.call<Vector3|null>('friend:guest',key,at,name,look)
  if(!pos)throw new Unavailable('同学暂时无法到场，请稍后再试')
  r.cleanup(()=>r.h.call('friend:remove',key))
  return pos
}

function ice(r:Round){
  const orders=[
    {at:r.ground(76,-106),name:'蜜桃雪糕',life:18},
    {at:r.ground(40,-107),name:'抹茶甜筒',life:30},
    {at:r.ground(38,-88),name:'香草杯',life:41},
    {at:r.ground(68,-78),name:'黑糖冰砖',life:55}
  ].map((o,i)=>{
    const key='challenge:ice'+i
    return {...o,key,pos:guest(r,key,o.at,'取餐同学 · '+o.name,i),done:false}
  })
  const cooler=r.ground(62,-106)
  let used=false,done=0,warm=0,pin:typeof orders[number]|undefined
  const time=(o:typeof orders[number])=>Math.ceil(o.life-r.time)
  const fresh=(o:typeof orders[number])=>time(o)>0?'余 '+time(o)+' 秒':'已融化'
  const pending=(o:typeof orders[number])=>!o.done
  r.options=p=>{
    p.section('剩余订单 · 选择要追踪的同学')
    for(const o of orders)if(!o.done)p.item(o.name,Math.round(r.pos.distanceTo(o.pos))+' 米',()=>{
      pin=o;r.h.resume()
    },fresh(o))
    p.text(used?'冰袋已用完':'前两站之间有蓝色补冰点。未融化的订单可延长 15 秒。')
  }
  return ()=>{
    const first=orders.find(pending)!
    const nearest=closest(orders,r.pos,pending)!
    const goal=close(r.pos,nearest.pos,2)?nearest:pin&&!pin.done?pin:first
    let canChill=false
    for(const o of orders)if(!o.done){
      r.ring(o.pos,1.18,time(o)<=6?pink:gold)
      if(!used&&time(o)>0)canChill=true
    }
    if(canChill)r.ring(cooler,1.85,blue)
    if(canChill&&close(r.pos,cooler,1.9)&&r.foot){
      r.h.target(cooler,'冰袋补给')
      r.offer('给未融化的订单补冰 15 秒',()=>{
        if(used)return
        used=true
        for(const o of orders)if(!o.done&&time(o)>0)o.life+=15
        r.hit('已更换冰袋')
      })
    }else{
      r.h.target(goal.pos,goal.name+' · '+fresh(goal))
      if(r.foot&&close(goal.pos,r.pos,1.9))r.offer('交付'+goal.name,()=>{
        if(goal.done)return
        goal.done=true;done++
        r.h.call('friend:move',goal.key,goal.pos,'cheer',r.pos)
        const late=time(goal)<=0
        if(late){r.cost+=190;warm++}
        if(done===4)return r.win('已送四单 · 完好 '+(4-warm)+' 份')
        r.hit(goal.name+(late?'融化 · 扣 190 分':'低温签收'))
      })
    }
    r.status('签收 '+done+'/4 · '+first.name+' '+fresh(first)+(canChill?' · 蓝圈补冰':''),done/4)
  }
}

type Student={serial:number;name:string;look:number;pos:Vector3}
function lost(r:Round){
  const chosen=new Set<number>()
  const entries=[
    {item:'umbrella',home:r.ground(-1.8,-19),at:r.ground(-34,-3)},
    {item:'luggage',home:r.ground(0,-19),at:r.ground(3,-41)},
    {item:'basketball',home:r.ground(1.8,-19),at:r.ground(35,2)}
  ].map((e,i)=>{
    const o=r.item(e.item,e.home),key='challenge:lost'+i
    const person=(r.h.call<Student[]>('friend:nearby',14,e.at,true)??[])
      .find(p=>!chosen.has(p.serial)&&p.pos.y<.8)
    if(person)chosen.add(person.serial)
    const name=person?.name??['小禾','初晴','秋竹'][i]
    return {...e,key,name,person,o,pos:o.pos,owner:person?.pos??guest(r,key,e.at,name,i)}
  })
  return ()=>{
    let held:typeof entries[number]|undefined
    for(const e of entries){
      if(!r.recover(e.o,e.home,65))return
      if(e.o.held)held=e
      else r.ring(e.pos,.42,blue)
    }
    if(!held){
      const e=closest(entries,r.pos,()=>true)!
      r.h.target(e.pos,e.o.form.label+' · '+e.name)
      r.pickup(e.o)
    }else{
      const e=held
      if(e.person){
        const p=r.h.call<Student|undefined>('friend:find',e.person.serial)
        if(p)e.owner=p.pos
        else{
          // A density change can retire a pedestrian midway through a return.
          // Move their hand-off to a fixed guest so a quiet campus is playable.
          const pos=r.h.call<Vector3|null>('friend:guest',e.key,e.at,e.name,e.person.look)
          if(!pos)return r.fail('失主暂时离校，请重新开始')
          e.owner=pos;e.person=undefined
          r.cleanup(()=>r.h.call('friend:remove',e.key))
        }
      }
      r.h.target(e.owner,'失主 · '+e.name)
      r.ring(e.owner,1.48,gold)
      if(r.foot&&close(r.pos,e.owner,2.1))r.offer('把'+e.o.form.label+'交给'+e.name,()=>{
        const i=entries.indexOf(e)
        if(!e.o.held||i<0)return
        r.remove(e.o);entries.splice(i,1)
        if(e.person)r.h.call('friend:thanks',e.person.serial)
        else r.h.call('friend:move',e.key,e.owner,'wave',r.pos)
        if(!entries.length)return r.win('三位失主都领回了物品')
        r.hit(e.name+'已领回'+e.o.form.label)
      })
    }
    r.status('归还 '+(3-entries.length)+'/3 · '+(held?'带着'+held.o.form.label+'找到'+held.name:'拿起一件失物查看失主'),1-entries.length/3)
  }
}

function move(r:Round){
  const pieces=['table','chair','stool','luggage'].map((type,i)=>{
    const home=r.ground(-17,i*1.4+31.4),o=r.item(type,home)
    const pad=r.ground(-26,31+i*1.9)
    return {home,o,pad,pos:o.pos,prev:o.pos.clone(),stable:0,done:false}
  })
  let aligned=0
  const waiting=(p:typeof pieces[number])=>!p.done
  return (dt:number)=>{
    let done=0,held:typeof pieces[number]|undefined
    for(const p of pieces){
      const {o,pad}=p
      if(!r.recover(o,p.home))return
      if(o.held)held=p
      const dist=flat(o.pos,pad)
      const onPad=free(o)&&upright(o)&&dist<=1&&abs(o.pos.y-o.form.h*.5-pad.y)<.15
      p.stable=onPad&&o.pos.distanceToSquared(p.prev)<(.11*dt)**2?p.stable+dt:0
      p.prev.copy(o.pos)
      if(!p.done&&p.stable>=.7)r.hit(o.form.label+(dist<=.4**2?' · 正中金圈':' · 已就位'))
      p.done=p.stable>=.7
      if(p.done)done++
      r.ring(pad,1,p.done?mint:blue)
      if(!p.done)r.ring(pad,.4,gold)
    }
    if(done===pieces.length){
      for(const p of pieces)if(flat(p.pos,p.pad)<=.4**2)aligned++
      r.cost+=(4-aligned)*65
      return r.win('四件摆正 · 正中金圈 '+aligned+' 件')
    }
    if(held){
      const {o,pad}=held
      r.h.target(pad,'摆放'+o.form.label)
    }else{
      const p=closest(pieces,r.pos,waiting)!
      r.h.target(p.pos,p.stable?'等待稳定':'搬运'+p.o.form.label)
      if(!p.stable)r.pickup(p.o)
    }
    r.status('就位 '+done+'/4 · '+(held?'用落点对准金圈 · 右键精调':'四件须同时摆稳'),done/4)
  }
}

const specs:Spec[]=[
  {id:'tower',name:'叠叠高',par:45,limit:150,play:tower,site:'白虎公园石屏前',at:[-21,-35.6],radius:1.3,
    rules:'将纸箱在金圈内叠到四层，松手稳住 2 秒。瞄准顶面放箱，右键精调，滚轮调距离。'},
  {id:'china',name:'青瓷搬家',par:30,limit:115,play:china,site:'山海大道西口',at:[-72,-62.4],yaw:half,vehicle:true,
    rules:'驾驶已装三件青瓷的货车，到东桥金圈内停稳 1 秒。急转急刹扣分，少一件扣 250 分，至少送到一件。'},
  {id:'tow',name:'深夜救援',par:42,limit:145,play:tow,site:'山海大道西段',at:[-30,-62.4],yaw:half,vehicle:true,
    rules:'用拖车尾部靠近指定小车，停稳挂钩。牵引至少 65 米，让小车入圈后停稳脱钩。车损及中途脱钩扣分。'},
  {id:'fruit',name:'水果大逃亡',par:45,limit:130,play:fruit,site:'西岭茶园坡脚',at:[-184,-107,11],yaw:half,radius:1.35,
    rules:'在西岭追上六颗滚落的水果，逐个捡回果筐。也能提着筐去接。'},
  {id:'shop',name:'商会大采购',par:42,limit:120,play:shop,site:'西市长街东口',at:[-41,-106.6],yaw:-half,
    rules:'用 18 点临时预算买齐鲜果、春茶和点心后交单。蓝圈每件 5 点，金圈 8 点，选近路多花的每点扣 30 分。'},
  {id:'lamps',name:'灯会筹备',par:36,limit:110,play:lamps,site:'西市灯街',at:[-62,-106.5],yaw:half,radius:1.5,
    rules:'在西市五个灯架前，刻度进入 30～70 时挂上灯笼，错拍扣 45 分。全部点亮后回到街心验收。'},
  {id:'clean',name:'校园大扫除',par:68,limit:190,play:clean,site:'白虎公园北桥',at:[0,-34],yaw:-half,
    rules:'把八件垃圾分类投放，纸进金圈、瓶进蓝圈。每袋装三件，超过四次投放后每多一次扣 55 分。'},
  {id:'ice',name:'冰淇淋危机',par:48,limit:105,play:ice,site:'商会东街',at:[76,-90],
    rules:'四份冰品同时开始融化。送到对应同学身边，融化的每单扣 190 分。蓝圈可补冰一次，未化订单延长 15 秒。'},
  {id:'lost',name:'失物归还',par:84,limit:220,play:lost,site:'莲池北侧',at:[0,-17],radius:1.2,
    rules:'在莲池北侧取三件失物，逐件交给各自的失主。拿起物品后指引会跟着同学走。'},
  {id:'move',name:'搬运达人',par:55,limit:165,play:move,site:'白虎公园南岸',at:[-20,34],yaw:half,radius:1.8,
    rules:'把四件物品分别搬到指定蓝圈，直立静止 0.7 秒。对准金色内圈轻放，每件偏出金圈扣 65 分。'}
]

export default function install(h:Campus):Module{
  let current:Round|undefined
  function start(spec:Spec,restarting=false):boolean{
    if(!h.free)return false
    const at=groundAt(h,...spec.at),id='challenge:'+spec.id,radius=spec.radius??2.3
    // No physics bodies, scene changes, guests or countdown before arrival.
    if(h.book?.(id,spec.name,at,()=>start(spec),radius))return h.pending?.id===id
    let round:Round
    const cancel=()=>{
      round?.clear()
      if(current===round)current=undefined
    }
    const retry=()=>{if(current===round)h.cancel();start(spec,true)}
    if(!h.begin({id,title:spec.name,cancel,retry}))return false
    current=round=new Round(h,spec,at)
    try{
      // Driving needs a predictable lane and heading. A walking arrival keeps
      // its position and view. Only a remote, active retry resets to the site.
      if((!h.book||spec.vehicle||restarting&&!close(h.pos,at,radius))&&!h.go(at,spec.yaw??PI))
        throw new Unavailable('无法在起点就位，请结束当前动作再试')
      round.run=spec.play(round)
      h.say(spec.name+' · '+spec.rules,4800)
      return true
    }catch(e){
      if(e instanceof Unavailable){round.fail(e.message);return false}
      h.cancel()
      throw e
    }
  }
  h.on('challenge:start',(id:string)=>{
    const spec=specs.find(s=>s.id===id)
    return spec?start(spec):false
  })
  h.app('challenge','实景挑战','十项限时挑战 · 物理、驾驶与街区协作',p=>{
    const r=current
    const rules=(s:Spec)=>s.rules+(s.id==='tow'?' 用 '+h.g.input.label('KeyY')+' 挂钩或脱钩。':'')
    if(r){
      p.title(r.spec.name,'还剩 '+r.seconds+' 秒 · 目标用时 '+r.spec.par+' 秒')
      p.text(rules(r.spec))
      p.row(['继续挑战',()=>h.resume()],['重新开始',()=>{
        if(h.book)h.call('task:retry')
        else{h.cancel();start(r.spec)}
      }],['放弃',()=>{h.cancel();p.refresh()}])
      r.options?.(p)
      return
    }
    p.title('实景挑战','限时完成得 2～4 张校园券 · 850 分三星，650 分二星')
    p.text('接取后自行前往起点，进入光圈开始计时。靠近标记按 '+h.g.input.label('KeyE')+' 互动。满分 1000，超过目标用时后逐渐扣分。')
    if(h.pending)p.button('已接取「'+h.pending.title+'」 · 查看任务栏',()=>h.open('jobs'))
    for(const s of specs){
      const best=h.call<{stars:number;score:number}|undefined>('record','challenge:'+s.id)
      const booked=h.pending?.id==='challenge:'+s.id
      p.item(s.name+' · '+s.site,'目标 '+s.par+' 秒，限时 '+s.limit+' 秒。'+rules(s),()=>start(s),
        booked?'待到场':best?.stars?'★'.repeat(best.stars)+' '+best.score+' 分':'接取',!h.free||!!h.pending)
    }
  })
  return {
    tick(dt){current?.tick(dt)},
    reset(){if(current)h.cancel()}
  }
}
