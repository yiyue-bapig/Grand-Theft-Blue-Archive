import {Mesh} from 'three'
import type {Campus,Page} from './campus-api'
import {Build,GeometrySet,K} from './geometry'
import {abs,cos,half,hypot,min,vec,type Pt} from './math'
import {assets,Book,capacity,type Asset} from './progress-book'

type Property={name:string,cost:number,period:number,site:Pt,perk:string}
export const places:Record<Asset,Property>={
  garage:{name:'南埠私人车库',cost:24,period:240,site:[-143.362,0,33.81],
    perk:'收藏上限从 8 套增至 12 套。车库可派车、保存改装方案和上门维修。'},
  shop:{name:'校园便利店',cost:10,period:125,site:[-56.642,0,-132.99],
    perk:'每完成一次点心或炼丹制作，店里多赚 1 券。可用店内收益兑换一杯加速特饮。'},
  lot:{name:'公园北街停车场',cost:16,period:170,site:[23.8,0,-58.68],
    perk:'把车停进金线车位。每种车型首次停稳，停车场多收 3 券。'},
  pier:{name:'望竹台游船码头',cost:20,period:190,site:[0,.103,78.4],
    perk:'在码头调度游船、水上摩托和小木船。发现湖底珍藏或完成水上探索另有分成。'}
}
type Plan={id:string,plate:number,color:number}

export class Estate{
  private clock=0
  private flush=0
  private bay?:Mesh
  private hold=0
  private parking=''
  private confirm?:Asset
  private active?:Asset
  private readonly at=vec(...places.lot.site)
  private get data(){return this.book.data}
  private get idle(){return this.h.free&&!this.h.pending&&!this.h.call('action:fly')}
  constructor(private h:Campus,private book:Book){}
  own(id:Asset){return this.data.assets.includes(id)}
  close(){this.confirm=undefined;this.active=undefined}
  show(id:Asset){this.confirm=undefined;this.active=id}
  private buy(id:Asset){
    const a=this.data,{h}=this,place=places[id]
    if(!this.idle||this.own(id)||!h.pay(place.cost))return
    a.assets.push(id)
    if(!this.book.save()){
      a.assets.pop()
      if(!h.unlimited)h.earn(place.cost)
      h.say('登记失败，未扣除校园券。请检查存储空间。')
      return
    }
    this.book.grow(25,4)
    this.book.save()
    h.cue('play:chime')
    h.say('已购入'+place.name+'，现在开始营业。')
  }
  credit(id:Asset,amount:number){
    if(!this.own(id))return 0
    const i=assets.indexOf(id),cash=this.data.bank
    const n=min(capacity-cash[i],amount)
    if(n>0){cash[i]+=n;this.book.save()}
    return n
  }
  private collect(only?:Asset){
    const {h,data}=this
    if(!this.idle)return
    const previous=data.bank.slice()
    let room=999-h.tickets,total=0
    for(const [i,id] of assets.entries()){
      if(only&&only!==id)continue
      const take=min(data.bank[i],room)
      data.bank[i]-=take
      total+=take;room-=take
    }
    if(!total){h.say('钱包已满，收益会保留在各处。');return}
    if(!this.book.save()){data.bank=previous;return}
    const earned=h.earn(total)
    if(earned!==total){
      let left=earned
      for(let i=0;i<4;i++){
        const n=min(left,previous[i]-data.bank[i])
        data.bank[i]=previous[i]-n;left-=n
      }
      this.book.save()
    }
    h.say('已收入 '+earned+' 张校园券。')
  }
  private navigate(id:Asset){
    if(!this.idle)return
    const a=places[id]
    this.h.call('guide',a.site,a.name)
    this.h.resume()
    this.h.say('已标记'+a.name)
  }
  private service(id:Asset,p:Page){
    const {h,data}=this,g=h.g,busy=!this.idle
    if(id==='garage'){
      const plans=h.call<Plan[]>('garage:list')??[]
      p.section('私人车库 · '+plans.length+' / 12')
      const current=h.call<string>('car:model'),car=g.fleet.active
      const model=current&&h.call('garage:name',current)?current:undefined
      p.row(['收藏当前座驾',()=>{
        if(!this.idle||!model)return
        const ok=h.call<boolean>('garage:save',model)
        if(ok)h.say('已记下这辆车的改装方案。')
        else if(['supercar','monster','dozer'].includes(model)&&!this.book.unlock('garage:elite'))
          h.say('通过三项驾考即可收藏这款车，试驾与改装随时开放。')
        else h.say('收藏失败，请检查剩余车位和车型。')
        p.refresh()
      },false,busy||!model],['改装座驾',()=>h.call('garage:open',model),false,busy])
      p.button('上门维修 · 使用 1 券车库收益',()=>{
        if(!this.idle||!data.bank[0]||!car||g.fleet.active!==car||abs(car.speed)>.45)return
        if(!h.call('car:repair',car)){h.say('请停稳车辆再申请维修。');return}
        data.bank[0]--;this.book.save();p.refresh();h.say('维修完成。')
      },false,busy||!data.bank[0]||!car||abs(car.speed)>.45||
        car.wear.integrity===1&&!car.wear.flat&&!car.wear.lost&&!car.wear.scars.length)
      plans.forEach((v,index)=>{
        const name=h.call<string>('garage:name',v.id)||'收藏座驾'
        p.item(name+' · '+String(v.plate).padStart(4,'0'),'漆色 #'+v.color.toString(16).padStart(6,'0').toUpperCase(),()=>{
          if(!this.idle)return
          if(h.call('garage:take',index))h.resume()
          else h.say('请到开阔路面再取车。')
        },'派车',busy)
      })
    }else if(id==='shop'){
      p.button('取一杯店员特饮 · 使用 1 券店内收益',()=>{
        if(!this.idle||!data.bank[1])return
        if(!h.call('buff',1.14,1.08,90,'店员特饮')){h.say('当前不能使用特饮。');return}
        data.bank[1]--;this.book.save();p.refresh();h.say('特饮生效 · 90 秒内移速加 14%，跳跃加 8%。')
      },false,busy||!data.bank[1])
      p.button('打开百味铺',()=>h.open('kitchen'))
    }else if(id==='lot'){
      const cars=data.parked.map(k=>h.call<string>('garage:name',k)||'其他车辆')
      p.text('已经登记 '+cars.length+' 种。'+(cars.join('、')||'靠近标线，车身与街道平行，停稳 1 秒即可登记。'))
    }else{
      const near=this.nearPier()
      if(!near)p.text('到望竹台南端木栈道，停在码头附近再登船。')
      const launch=(model:string)=>{
        if(!this.idle||!this.nearPier())return
        if(h.call('ride:spawn',model))h.resume()
        else h.say('附近水面有遮挡，请换个位置再登船。')
      }
      p.row(['游船',()=>launch('boat'),false,busy||!near],['水上摩托',()=>launch('jetski'),false,busy||!near],
        ['小木船',()=>launch('row'),false,busy||!near])
    }
  }
  private nearPier(){
    const p=this.h.pos
    return p.y<1.5&&p.y> -4.4&&hypot(p.x,p.z-78.4)<8&&!this.h.call('waters:diving')
  }
  page(p:Page){
    const {h,data}=this
    const total=data.bank.reduce((a,b)=>a+b,0)
    p.section('已购 '+data.assets.length+' / 4　·　待收 '+total+' 券')
    p.text('仅按实际游玩时间结算。每处最多存 '+capacity+' 券，收取后继续营业。')
    if(!this.idle)p.text('请先结束活动、取消接取或降落，再办理资产业务。')
    p.button('收取全部收益',()=>{this.collect();p.refresh()},false,!total||!this.idle)
    for(const [i,id] of assets.entries()){
      const a=places[id],own=this.own(id),show=this.active===id
      const note=own?'距下次结算 '+Math.max(1,a.period-data.clock[i])+' 秒':'每 '+a.period+' 秒收入 1 券'
      p.item(a.name,note+'。'+a.perk,()=>{
        this.confirm=undefined;this.active=show?undefined:id;p.refresh()
      },own?'待收 '+data.bank[i]+' 券':a.cost+' 券')
      if(!show)continue
      const busy=!this.idle
      p.button('地图导航 · '+a.name,()=>this.navigate(id),false,busy)
      if(!own){
        const yes=this.confirm===id
        p.button((yes?'确认购入':'购买')+' · '+a.cost+' 券',()=>{
          if(!yes)this.confirm=id
          else{this.confirm=undefined;this.buy(id)}
          p.refresh()
        },yes,busy)
      }else{
        p.button('收取此处收益',()=>{this.collect(id);p.refresh()},false,busy||!data.bank[i])
        this.service(id,p)
      }
    }
  }
  // One painted space on the shoulder. No collision body or artificial
  // barrier is introduced on the existing north road.
  private drawBay(){
    const city=this.h.g.city,set=new GeometrySet(city.space,city.studio.atlas,true)
    const b=new Build(set),gold=0xffca52
    for(const s of [-1,1]){
      b.flat(0,.14,s*1.62,6.91,.093,gold,K.lamp)
      b.flat(s*3.41,.14,0,.093,3.31,gold,K.lamp)
      b.flat(s*2.58,.135,0,.12,3.15,0xe6f8ff)
    }
    const mesh=new Mesh(set.get(0,0,0).finish(),city.studio.scenery)
    mesh.name=places.lot.name
    mesh.position.copy(this.at)
    return mesh
  }
  private park(dt:number){
    const h=this.h,p=h.pos
    const dx=abs(p.x-this.at.x),dz=abs(p.z-this.at.z)
    const near=dx<38&&dz<38&&abs(p.y)<10
    if(near&&!this.bay?.parent)h.g.city.dynamic.add(this.bay??=this.drawBay())
    if(!near&&this.bay?.parent)this.bay.removeFromParent()
    const car=h.g.fleet.active
    if(!car||dx>4||dz>3||abs(p.y)>.7||!this.idle){this.hold=0;return}
    const model=h.call<string>('car:model')
    if(!model||this.data.parked.includes(model)||!h.call('garage:name',model))return
    if(this.parking!==model){this.parking=model;this.hold=0}
    if(this.data.bank[2]>capacity-3){
      this.hold=0
      h.status('停车场','收益快满了，先到成长手册收取。',undefined,35)
      return
    }
    const aligned=abs(cos(car.yaw-half))>.945
    const fits=dx+car.body.ex<3.64&&dz+car.body.ez<1.87
    const ready=car.grounded&&aligned&&fits&&dx<1.19&&dz<.78&&abs(car.speed)<.33&&!car.tumbling
    if(!ready)this.hold=0
    else this.hold+=dt
    h.status('停车场 · 登记新车型','沿街平行停进金框，保持 1 秒。',this.hold,35)
    if(this.hold>=1){
      this.data.parked.push(model)
      this.credit('lot',3)
      this.hold=0
      h.cue('play:chime')
      h.say('登记完成 · 停车场收入 3 券。')
    }
  }
  tick(dt:number){
    if(!this.h.playable||!this.data.assets.length)return
    if(this.own('lot'))this.park(dt)
    const h=this.h,p=h.pos
    if(!h.g.active&&h.g.walker.grounded&&h.free&&!h.pending)for(const id of this.data.assets){
      const a=places[id],[x,y,z]=a.site
      if(abs(p.y-y)>.68||(p.x-x)**2+(p.z-z)**2>4.9**2)continue
      // Shop doors, mission prompts and ordinary interactions retain priority.
      if(this.idle)h.offer('管理 · '+a.name,()=>h.call('progress:open','assets',id),32)
      break
    }
    this.clock+=dt
    if(this.clock<1)return
    this.clock-=1
    const {data}=this
    let changed=false
    for(const id of data.assets){
      const i=assets.indexOf(id)
      if(data.bank[i]>=capacity)continue
      if(++data.clock[i]>=places[id].period){
        data.clock[i]=0
        data.bank[i]++
        changed=true
        if(data.bank[i]===capacity)this.h.call('action:notice',places[id].name,'收益已满，到成长手册领取。')
      }
    }
    if(changed||++this.flush>=45){this.flush=0;this.book.save()}
  }
  reset(){this.bay?.removeFromParent();this.hold=0;this.close()}
}
