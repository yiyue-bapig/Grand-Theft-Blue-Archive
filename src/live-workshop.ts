import type {Campus,Module,Page} from './campus-api'
import type {Car} from './motors-chassis'
import {abs,hypot,max,type Pt} from './math'
import {models,isModel,modelOf,seatsOf,truckBed,dirt,specials,type GarageId,type VehicleId} from './automobile-models'
import {WorkshopKit,readSetup,stock,tune,type Setup} from './workshop-kit'
import {TowLine} from './workshop-tow'
import {ability,SpecialDrive} from './workshop-actions'
import {ignitionThreshold,maxScars,type Condition,type Scar} from './vehicle-wear'
import {yardBays} from './yard-bays'

const catalogue:Record<VehicleId,string>={
  sports:'双座敞篷，轻车身和高转速引擎。适合大直道。',
  suv:'四座，长行程悬挂。草地和沙滩上更容易保持车速。',
  taxi:'四座，转向灵活。车顶有营运灯，可接送三名乘客。',
  bus:'十座，长轴距。转弯时给车尾留出空间。',
  truck:'双座，开放货厢。可装卸物件，后栏能翻下。',
  tow:'双座，低速牵引。车尾靠近空车后挂钩。',
  mini:'双座敞篷，轴距短，适合穿行窄巷。',
  sedan:'四座，转向平顺，适合日常通勤。',
  supercar:'双座，主动尾翼在高速和制动时自动升起。可切换弯道模式，用极速换取抓地。',
  rally:'四座短轴拉力车。砂石模式放软悬挂，在草地和沙滩保留加速能力。',
  monster:'双座，长行程车桥和巨型轮胎能跨过低矮障碍。液压弹跳需要蓄压。',
  kart:'单座，短轴距。高速过弯蓄力，出弯回正后释放加速。',
  dozer:'单座履带车。放下前铲清理路障、推移散落物品。抬铲停车可原地转向。',
  dirtbike:'单座高底盘，长行程前叉。加速越坡，起跳后再按一次可收车稳住落地。'
}
const ids=Object.keys(catalogue) as VehicleId[]
const classic=ids.filter(id=>!specials.some(n=>id===n))
const available=(id:unknown):id is GarageId=>id==='sedan'||id==='mini'||isModel(id)
const valid=(id:unknown):id is VehicleId=>available(id)||id==='dirtbike'
const title=(id:VehicleId)=>id==='dirtbike'?dirt.name:id==='mini'?'莲铃小车':id==='sedan'?'海棠轿车':models[id].name
const number=(n:number)=>String(n).padStart(4,'0')
const idOf=(car:Car|null|undefined)=>modelOf(car)??car?.kind
const paintNames=['青瓷','丹朱','墨蓝','珍珠白','流金','樱粉','竹青','星灰']
const colors=[0x2cb0b4,0xd54a42,0x203452,0xebf2f6,0xf8b638,0xf08cb5,0x739a62,0x5e6f84]
const platforms={
  truck:truckBed,
  monster:{x:0,y:1.46,z:-1.556,w:1.316,d:1.316},
  supercar:{x:0,y:.804,z:-1.688,w:.849,d:.333},
  rally:{x:0,y:1.723,z:-1.046,w:1.346,d:.746}
}
const marina={boat:'游船',jetski:'水上摩托',row:'小木船',surf:'冲浪板',heli:'云舟直升机'}
type Extra=keyof typeof marina
const extraId=(s:unknown):s is Extra=>typeof s==='string'&&Object.hasOwn(marina,s)
const moorings=Object.keys(marina) as Extra[]
type Favorite={id:VehicleId,setup:Setup,wear?:{condition:Condition,scars:Scar[]}}
type Log={metres:number,peak:number,jump:number}
type Archive={last?:VehicleId,builds?:Partial<Record<VehicleId,Setup>>,favorites?:Favorite[],
  impound?:{index:number,setup:Setup},
  logs?:Partial<Record<VehicleId|Extra,Log>>,pinned?:Extra|number,extras?:Extra[],out?:number[]}
type Tab='dealer'|'special'|'garage'|'body'|'power'|'control'|'log'
const safe=(v:number)=>Number.isFinite(v)&&v>0&&v<=1e10?v:0
function snapshotWear(f:Favorite,car:Car){
  const w=car.wear
  f.wear=w.integrity<1||w.scars.length||w.flat||w.lost||w.strut||w.engine?{condition:w.condition(),scars:w.save()}:undefined
}

export default function(h:Campus):Module{
  const {fleet,input,city,rides}=h.g,line=new TowLine(h),special=new SpecialDrive(h)
  const data=h.read<Archive|null>('workshop',null)
  const builds:Partial<Record<VehicleId,Setup>>={},favorites:Favorite[]=[]
  for(const id of ids){
    if(data?.builds?.[id])builds[id]=readSetup(id,data.builds[id])
  }
  if(Array.isArray(data?.favorites))for(const f of data.favorites.slice(0,12)){
    if(!valid(f?.id))continue
    const row:Favorite={id:f.id,setup:readSetup(f.id,f.setup)},wear=f.wear
    if(f.id!=='dirtbike'&&wear&&Array.isArray(wear.scars)&&Number.isFinite(wear.condition?.integrity)&&
      wear.condition.integrity>=0&&wear.condition.integrity<=1)
      row.wear={condition:wear.condition,scars:wear.scars.slice(0,maxScars)}
    favorites.push(row)
  }
  const extras=new Set(Array.isArray(data?.extras)?data.extras.filter(extraId):[])
  let pinned:Favorite|Extra|undefined=typeof data?.pinned==='number'?favorites[data.pinned]:
    data?.pinned&&extras.has(data.pinned)?data.pinned:undefined
  const logs:NonNullable<Archive['logs']>={}
  for(const id of [...ids,...moorings]){
    const r=data?.logs?.[id]
    if(r)logs[id]={metres:safe(r.metres),peak:safe(r.peak),jump:safe(r.jump)}
  }
  const assigned=new Map<Car,{f:Favorite,revision:number}>()
  // The yard has one collection bay and a fallback for obstructions. Save
  // the recipe independently of the active rig and the current tuning page.
  const receipt=data?.impound
  const stored=receipt&&Number.isInteger(receipt.index)?favorites[receipt.index]:undefined
  type Receipt={f:Favorite,setup:Setup,car?:Car}
  let held:Receipt|undefined=stored&&receipt&&stored.id!=='dirtbike'?
    {f:stored,setup:readSetup(stored.id,receipt.setup)}:undefined
  let waiting=false,checkBay=0
  const returning=new Map<VehicleId,Favorite>()
  if(Array.isArray(data?.out))for(const i of data.out.slice(0,12)){
    const f=favorites[i]
    if(Number.isInteger(i)&&f&&f!==held?.f)returning.set(f.id,f)
  }
  let dirty=false,writeIn=18
  const syncWear=()=>{
    for(const [car,link] of assigned){
      if(link.revision===car.wear.revision)continue
      link.revision=car.wear.revision
      snapshotWear(link.f,car)
      dirty=true
    }
  }
  let selected:VehicleId=valid(data?.last)?data.last:'sports'
  let tab:Tab='dealer',last:Car|null=null,locator:Car|null=null
  let course:Car|null=null,turning=false,erase=-1,restore=false,loadCheck=0
  const garage=new Map<VehicleId,Car>(),kits=new WeakMap<Car,WorkshopKit>()
  // Fleet owns a bounded set of cars for the lifetime of the city. Walking
  // past traffic does not require scanning that fleet a second time.
  const owners:Car[]=[],restricted=new WeakSet<Car>()
  const remember=(car:Car)=>{if(!owners.includes(car))owners.push(car)}
  fleet.onRestoredLock=remember
  let cargoWeight=0,cargoDirty=true
  const invalidateCargo=()=>{cargoDirty=true}
  for(const event of ['object:drop','object:pickup','object:spill','object:move','object:kick','object:remove','spawn'])h.on(event,invalidateCargo)
  let storageWarning=false
  const save=()=>{
    syncWear()
    const ok=h.save('workshop',{v:2,last:selected,builds,favorites,logs,extras:[...extras],
      impound:held?{index:favorites.indexOf(held.f),setup:held.setup}:undefined,
      out:Array.from(assigned.values(),a=>favorites.indexOf(a.f)),
      pinned:typeof pinned==='object'?favorites.indexOf(pinned):pinned})
    dirty=false;writeIn=18
    if(!ok&&!storageWarning)h.say('无法写入本地车库，本次改动仅在当前游戏内有效。')
    storageWarning=!ok
    return ok
  }
  h.on('action:save',()=>{syncWear();if(dirty)save()})
  const profile=(id:VehicleId)=>builds[id]??stock(id)
  const current=()=>rides?.active?.model==='dirtbike'?'dirtbike':idOf(fleet.active)
  const chosen=()=>{const id=current();return valid(id)?id:selected}
  const unlocked=(key:string)=>h.call('progress:unlock','garage:'+key)!==false
  const capacity=()=>h.call('progress:unlock','garage:owned')===true?12:8
  const elite=(id:VehicleId)=>id==='supercar'||id==='monster'||id==='dozer'
  const bike=()=>rides?.all?.find(r=>r.model==='dirtbike')
  const fitBike=()=>bike()?.rig.root.userData.customize?.(profile('dirtbike'))
  let onTrail=false
  const label=()=>input.label('KeyY')
  const canSummon=()=>h.free||!!(h.task?.travel&&/^(?:careers:|trial:|incidents:gold$)/.test(h.task.id))
  const isStock=(car:Car)=>fleet.isCourseCar(car)||restricted.has(car)
  function getKit(car:Car,id:GarageId){
    let kit=kits.get(car)
    if(!kit){kit=new WorkshopKit(car,city,id);kits.set(car,kit)}
    return kit
  }
  function apply(car:Car,id:GarageId,q:Setup){
    restorePower(car)
    tune(car,q,isStock(car))
    if(!isModel(id)&&!builds[id]&&!kits.has(car))return
    getKit(car,id).apply(q)
  }
  function payload(car:Car,kg:number){
    const d=car.rig.root.userData,id=idOf(car)
    if(!available(id)||!d.baseSpec||(d.payload??0)===kg)return
    d.payload=kg
    tune(car,profile(id),isStock(car))
  }
  // A borrowed street car has no workshop kit. Never set baseSpec on it
  // just for a load, because that would exempt it from city recycling.
  function restorePower(car:Car){
    const d=car.rig.root.userData
    if(d.haulBase){Object.assign(car.spec,d.haulBase);delete d.haulBase}
  }
  h.on('car:gold',(car:Car,kg:number)=>{
    if(!Number.isFinite(kg)||kg<0)return
    const d=car.rig.root.userData,q=car.spec
    loadCheck=0
    if(d.baseSpec){
      payload(car,max(0,(d.payload??0)-(d.goldWeight??0))+kg)
    }else{
      restorePower(car)
      if(kg>0){
        d.haulBase={power:q.power,brake:q.brake}
        const ratio=q.mass/(q.mass+kg)
        q.power*=ratio;q.brake*=ratio
      }
    }
    d.goldWeight=kg
  })
  function edit(q:Setup){
    const clean=builds[selected]=readSetup(selected,q)
    if(selected==='dirtbike'){fitBike();save();return}
    const c=garage.get(selected),active=fleet.active
    if(c&&c!==held?.car)apply(c,selected,clean)
    if(active&&active!==c&&selected===idOf(active)&&!active.rig.root.userData.temporary)apply(active,selected,clean)
    save()
  }
  fleet.onPoolState=(car,active)=>{
    const id=idOf(car)
    if(!available(id))return
    if(!active){
      if(held?.car===car)held.car=undefined
      assigned.delete(car)
      kits.get(car)?.dispose()
      kits.delete(car)
      if(garage.get(id)===car)garage.delete(id)
      const i=owners.indexOf(car)
      if(i>=0)owners.splice(i,1)
      return
    }
    if(car.rig.root.userData.temporary)return
    garage.set(id,car);remember(car)
    apply(car,id,profile(id))
    const slot=returning.get(id)
    if(slot){
      returning.delete(id)
      if(favorites.includes(slot))assigned.set(car,{f:slot,revision:car.wear.revision})
    }
  }
  function spawn(id:VehicleId,fromGarage=false){
    if(!valid(id)||blocked(id))return false
    syncWear()
    line.detach()
    if(id==='dirtbike'){
      if(!h.summon('cycle',false,id)||rides?.active?.model!==id)return false
      selected=id;locator=null
      if(!fromGarage){fitBike();save()}
      return true
    }
    const ok=isModel(id)?h.summon('sedan',false,id):h.summon(id,false)
    if(!ok||!fleet.active||idOf(fleet.active)!==id)return false
    selected=id;locator=null
    assigned.delete(fleet.active)
    fleet.active.rig.root.userData.gateOpen=false
    if(!fromGarage)save()
    return true
  }
  h.on('car:spawn',spawn)
  h.on('spawn',(kind:string,id?:string)=>{
    if(id==='dirtbike')fitBike()
    const car=garage.get((id??kind) as VehicleId)
    if(car){
      assigned.delete(car)
      // A scripted activity can borrow the single chassis for this model.
      // Keep the stored setup/condition off the mission vehicle.
      if(held?.car===car&&available(held.f.id)){
        held.car=undefined
        apply(car,held.f.id,profile(held.f.id))
      }
    }
  })
  h.on('car:model',(car?:Car)=>car?idOf(car)??'':current()??'')
  h.on('car:seats',(car=fleet.active)=>car?seatsOf(car):[])
  h.on('car:cargo',(car=fleet.active)=>{
    const id=modelOf(car)
    if(id&&Object.hasOwn(platforms,id))return platforms[id as keyof typeof platforms]
  })
  h.on('car:towed',()=>line.target)
  h.on('car:detach',()=>line.detach())
  h.on('car:recall',(car:Car)=>fleet.recall(car))
  h.on('car:add',(kind:'mini'|'sedan',pos:Pt,yaw:number)=>fleet.addTemporary(kind,pos,yaw))
  h.on('car:remove',(car:Car)=>fleet.removeTemporary(car))
  h.on('car:stock',(car:Car,enable:boolean)=>{
    const id=idOf(car)
    if(!car||!available(id))return false
    if(enable)restricted.add(car);else restricted.delete(car)
    if(enable){
      const d=car.rig.root.userData
      d.aero=d.gravel=false
      if(car===fleet.active)special.reset()
    }
    tune(car,profile(id),isStock(car))
    return true
  })
  function collect(id:VehicleId=chosen(),notify=false,fromRoad=false){
    if(!valid(id))return false
    const c=fleet.active,d=c?.rig.root.userData
    const car=c&&idOf(c)===id&&!d?.temporary&&!isStock(c)?c:null
    const q=fromRoad&&car&&!d?.garage&&!kits.has(car)?
      readSetup(id,{paint:d?.originalTone,trim:d?.originalTrim}):profile(id)
    if(favorites.some(f=>f.id===id&&JSON.stringify(f.setup)===JSON.stringify(q))){
      if(notify)h.say('这套方案已经收藏')
      return true
    }
    if(elite(id)&&!unlocked('elite')){
      if(notify)h.say('集齐三项驾驶执照后可收藏这款车，试驾与改装随时开放。')
      return false
    }
    if(favorites.length>=capacity()){
      if(notify)h.say('收藏位已满，请先移除一套')
      return false
    }
    const f:Favorite={id,setup:{...q}}
    if(car){
      syncWear()
      snapshotWear(f,car)
      if(d?.garage)assigned.set(car,{f,revision:car.wear.revision})
    }
    favorites.push(f)
    const stored=save()
    if(notify)h.say(stored?'已加入个人车库':'已收藏，本次游玩有效')
    return true
  }
  function take(index:number){
    if(!canSummon()||!Number.isInteger(index)||!favorites[index])return false
    syncWear()
    const f=favorites[index]
    if(f===held?.f)return false
    if(f.wear&&f.wear.condition.integrity<=ignitionThreshold+1e-8)return false
    if(!spawn(f.id,true))return false
    const car=fleet.active
    if(car&&f.id!=='dirtbike'){
      if(f.wear){car.wear.restore(f.wear.scars,f.wear.condition);fleet.relight()}
      assigned.set(car,{f,revision:car.wear.revision})
    }
    edit(f.setup)
    return true
  }
  h.on('garage:list',()=>favorites.map(f=>({id:f.id,plate:f.setup.plate,color:f.setup.paint})))
  h.on('garage:name',(id:string)=>valid(id)?title(id):'')
  h.on('garage:save',(id?:VehicleId)=>collect(id,false,true))
  h.on('garage:take',take)
  const yardName='南埠车辆保管场'
  function blocked(id:string){
    return held?.f.id===id&&h.free
  }
  function guideYard(){
    const door=h.call<Pt|undefined>('venue:door','impound')
    if(door)h.call('guide',door,yardName)
    h.resume()
    h.say('请到'+yardName+'服务台免费取回收藏车')
  }
  function parkHeld(){
    if(!held||waiting||held.car||!available(held.f.id))return
    const {f,setup}=held
    if(f.wear&&f.wear.condition.integrity<=ignitionThreshold+1e-8)return
    const car=fleet.parkCollected(held.f.id,yardBays)
    if(!car)return
    assigned.delete(car)
    car.wear.reset()
    apply(car,held.f.id,setup)
    if(f.wear)car.wear.restore(f.wear.scars,f.wear.condition)
    car.rig.root.userData.locked=true
    held.car=car
    fleet.relight()
  }
  h.on('care:held',blocked)
  h.on('care:impound',(car?:Car)=>{
    if(!car||car!==fleet.active&&car!==fleet.custodyExit?.car||isStock(car)||!car.rig.root.userData.garage||waiting)return false
    const f=assigned.get(car)?.f
    if(!f||!available(f.id)||!favorites.includes(f))return false
    // An earlier claim always returns to its original garage slot.
    if(held?.car&&held.car!==car){
      held.car.rig.root.userData.locked=false
      fleet.recall(held.car)
    }
    line.detach();syncWear()
    snapshotWear(f,car)
    assigned.delete(car)
    returning.delete(f.id)
    held={f,setup:{...profile(f.id)}}
    waiting=true;locator=null;save()
    return true
  })
  h.on('care:arrived',()=>{
    if(!held||!waiting)return
    waiting=false
    parkHeld()
    if(!held.car){
      const c=garage.get(held.f.id)
      if(c&&c!==fleet.active)fleet.recall(c)
    }
  })
  h.on('care:reclaim',()=>{
    if(!held||waiting){h.say('暂无待取的收藏车');return false}
    parkHeld()
    const {f,car,setup}=held,id=f.id
    if(!available(id))return false
    held=undefined
    h.call('guide:clear',yardName)
    const unsafe=f.wear&&f.wear.condition.integrity<=ignitionThreshold+1e-8
    if(car&&car.body.active&&!car.wear.disabled&&!unsafe){
      builds[id]=setup
      if(f.wear)car.wear.restore(f.wear.scars,f.wear.condition)
      else car.wear.reset()
      fleet.relight()
      car.rig.root.userData.locked=false
      car.rig.root.userData.flashUntil=h.time+1.5
      assigned.set(car,{f,revision:car.wear.revision})
      locator=car
      h.say(title(id)+' · '+number(setup.plate)+' 已解锁，出门到停车位取车。',3400)
    }else{
      if(car){car.rig.root.userData.locked=false;fleet.recall(car)}
      h.say((unsafe?'车辆需要维修':'暂时无法在场内交车')+'，已退回个人车库。',3300)
    }
    save()
    return true
  })
  h.on('garage:color',(color:number,id:VehicleId=chosen())=>{
    if(!valid(id)||!Number.isInteger(color)||color<0||color>0xffffff)return false
    selected=id
    edit({...profile(id),paint:color})
    return true
  })
  h.on('garage:open',(id:VehicleId=chosen())=>{
    if(!valid(id))return false
    selected=id;tab='body';erase=-1;restore=false
    h.open('workshop')
    return true
  })
  function callCar(id:VehicleId){
    if(blocked(id)){guideYard();return}
    if(!canSummon()){h.say('请先完成当前活动');return}
    if(h.call('waters:diving')){h.say('请先浮出水面再换车');return}
    if(!spawn(id)){h.say('附近没有足够的道路空间，请换个开阔位置。');return}
    h.resume()
    h.say(title(id)+'已就位 · '+label()+' '+(ability[id]??'开关双闪'))
  }
  function dispatch(f:Favorite|Extra){
    if(!canSummon())return
    if(h.call('waters:diving')){h.say('请先浮出水面再换乘');return}
    if(f==='heli'){h.call('flight:start','heli',true);return}
    if(typeof f==='string'){
      if(h.call('ride:spawn',f))h.resume()
      else h.say('请靠近码头或开阔水域再登船。')
      return
    }
    if(f===held?.f||blocked(f.id)){guideYard();return}
    if(take(favorites.indexOf(f))){
      h.resume();h.say(title(f.id)+'已就位 · '+number(f.setup.plate))
    }else h.say(f.wear&&f.wear.condition.integrity<=ignitionThreshold+1e-8?'车况危险，请先在车库维修。':'请换到空旷路面再调车。')
  }
  function service(f:Favorite,p:Page){
    if(!h.free)return
    for(const [car,link] of assigned)if(link.f===f){
      if(abs(car.speed)>.6||!car.grounded||!h.call('car:repair',car)){
        h.say('请先把车停稳');return
      }
      link.revision=car.wear.revision
    }
    f.wear=undefined
    save();p.refresh();h.say('维修完成，保留原有调校与涂装。')
  }
  function signal(car:Car,n:number){
    const d=car.rig.root.userData
    d.indicator=n;turning=false
    h.cue('doorLatch',car.pos,.23)
  }
  function gate(car:Car){
    if(abs(car.speed)>.74||car.tumbling||!car.grounded){h.say('请先停稳货车');return}
    const d=car.rig.root.userData
    d.gateOpen=!d.gateOpen
    h.cue('doorLatch',car.pos,.72)
    h.say(d.gateOpen?'后栏已放下，装货后记得关好。':'后栏已扣紧')
  }
  function lock(car:Car){
    if(car===held?.car){guideYard();return}
    const d=car.rig.root.userData
    if(car.wear.disabled||d.tethered||fleet.transferring)return
    d.locked=!d.locked;d.flashUntil=h.time+.81
    h.cue('doorLatch',car.pos,.83)
    h.say(d.locked?'车门已锁，靠近车辆按 '+label()+' 解锁。':'车门已解锁')
  }
  function nearby(includeDamaged=false){
    let car:Car|null=null,near=1.91
    const p=h.pos
    for(let i=0;i<owners.length;i++){
      const c=owners[i],b=c.body
      if(!b.active)continue
      const x=p.x-b.x,z=p.z-b.z
      if(x*x+z*z>37||c.traffic||c.police||!includeDamaged&&c.wear.disabled||c.tumbling||abs(c.speed)>.6||
        abs(p.y-c.pos.y)>1.18||c.rig.root.userData.tethered)continue
      const d=hypot(max(0,abs(x*b.c-z*b.s)-b.hw),max(0,abs(x*b.s+z*b.c)-b.hd))
      if(d<near){car=c;near=d}
    }
    return car
  }
  const focus=()=>fleet.active??(!h.g.active?nearby(true):null)
  const go=(p:Page,t:Tab)=>{erase=-1;restore=false;tab=t;p.refresh(true)}
  // Horizontal distance is sampled only for the vehicle actually driven.
  // Ignore relocation, mount changes and automatic recovery teleports.
  let vehicle:unknown,x=0,z=0,aerial=0,clock=0
  function logDrive(dt:number){
    if((writeIn-=dt)<=0){syncWear();if(dirty)save();else writeIn=18}
    clock+=dt
    if(clock<.12)return
    const span=clock;clock=0
    if(assigned.size)syncWear()
    const car=fleet.active,r=rides?.active
    const air=!car&&!r?h.call<{position:Car['pos'],speed:number}|null>('flight:state'):null
    const v=car??r??air,id=car?idOf(car):r?.model??(air?'heli':undefined)
    if(!v||h.g.transferring||(!valid(id)&&!extraId(id))||car?.wear.disabled){vehicle=null;return}
    const p='position' in v?v.position:v.pos
    const step=vehicle===v?hypot(p.x-x,p.z-z):0
    x=p.x;z=p.z;vehicle=v
    const speed=abs(v.speed)
    if(!Number.isFinite(speed+step)||step>span*max(12,speed+10)||step<.006){aerial=0;return}
    const row=logs[id]??={metres:0,peak:0,jump:0}
    row.metres+=step
    row.peak=max(row.peak,speed*3.6)
    if(car&&!car.grounded&&!car.tumbling)aerial+=step
    else{
      if(car?.grounded&&aerial>1)row.jump=max(row.jump,aerial)
      aerial=0
    }
    dirty=true
  }
  const summary=(r?:Log)=>r?'里程 '+Math.round(r.metres)+' 米 · 极速 '+Math.round(r.peak)+' 公里/时'+
    (r.jump?' · 最远腾空 '+r.jump.toFixed(1)+' 米':''):'尚无行驶记录'
  function showLog(p:Page){
    p.section('驾驶记录 · 按车型累计')
    if(!Object.keys(logs).length)p.text('驾驶第一辆车后就能在这里看到里程和极速。')
    for(const id of [...ids,...moorings]){
      const row=logs[id]
      if(!row)continue
      const name=extraId(id)?marina[id]:title(id)
      p.item(name,summary(row),()=>extraId(id)?dispatch(id):pick(p,id),extraId(id)?'出发':'改装',extraId(id)&&!canSummon())
    }
    p.button('返回车库',()=>go(p,'garage'))
  }
  function pin(p:Page,f:Favorite|Extra):[string,()=>void,boolean]{
    return [pinned===f?'取消常用':'设为常用',()=>{
      pinned=pinned===f?undefined:f
      save();p.refresh()
    },pinned===f]
  }
  function quick(p:Page){
    if(held)p.item('南埠保管 · '+title(held.f.id)+' '+number(held.setup.plate),
      '到服务台取回，保留原车况。下一辆车送存时本车自动退回车库。',guideYard,'导航',!h.free)
    const f=pinned
    if(f&&f!==held?.f)p.item('常用 · '+(typeof f==='string'?marina[f]:title(f.id)+' '+number(f.setup.plate)),
      summary(logs[typeof f==='string'?f:f.id]),()=>dispatch(f),'出发',!canSummon())
  }
  h.on('venue:use',(id:string)=>{
    if(id!=='dealer'&&id!=='workshop')return
    erase=-1;restore=false;tab=id==='workshop'?'body':id
    h.open('workshop')
    return true
  })
  function pick(p:Page,id:VehicleId){
    selected=id;save()
    go(p,'body')
  }
  function showDealer(p:Page){
    const extra=tab==='special'
    if(!extra)quick(p)
    p.section(extra?'特种车 · 六款试驾车':'南埠车行 · 八款试驾车')
    p.text(extra?'六款车都可直接试驾。驾驶中按 '+label()+' 使用专属动作。':'同款车只有一辆。再次召唤会把它调到附近道路，改装会保留。')
    for(const id of extra?specials:classic){
      if(blocked(id)){
        p.item(title(id),'已送至南埠车辆保管场，办理取车后恢复调度。',guideYard,'保管中')
        continue
      }
      const v=isModel(id)?models[id].spec.top:id==='dirtbike'?dirt.top:id==='mini'?20.4:25.4
      const speed=Math.round(v*3.6*(1+(profile(id).engine-100)*.004))
      const parked=id==='dirtbike'?bike()?.body.active:garage.get(id)?.body.active
      const badge=id===current()?'驾驶中':parked?'已停放':speed+' 公里/时'
      p.item(title(id),catalogue[id],()=>pick(p,id),badge)
      p.row(['召唤驾驶',()=>callCar(id),false,!canSummon()],['改装这辆车',()=>pick(p,id),selected===id])
    }
  }
  function showGarage(p:Page){
    syncWear()
    quick(p)
    const active=current()
    if(active&&valid(active)&&!fleet.active?.rig.root.userData.temporary){
      p.item('收藏当前座驾 · '+title(active),summary(logs[active]),()=>{
        if(active===current())collect(active,true,true)
        p.refresh()
      },'收藏',!h.free)
    }
    p.button('查看各车型里程、极速与腾空纪录',()=>go(p,'log'))
    p.section('收藏方案 · '+favorites.length+' / '+capacity())
    if(capacity()===8)p.text('购入私人车库可再增加四个收藏位。')
    p.text('读取只复制改装。按方案出车会带上这辆车的磨损，再次驾驶后的车况也会保存。常用座驾可从试驾页直接调度。')
    if(!favorites.length)p.item('还没有收藏','在外观或调校页保存一套喜欢的方案。',()=>go(p,'body'),'去改装')
    favorites.forEach((f,i)=>{
      if(held?.f===f){
        p.item(title(f.id)+' · '+number(held.setup.plate)+' · 保管中',yardName+'服务台可免费取车。',guideYard,'导航')
        return
      }
      const q=f.setup
      const state=f.wear?.condition
      p.item(title(f.id)+' · '+number(q.plate),'动力 '+q.engine+'% · 制动 '+q.brake+'% · 转向 '+q.steer+'%'+
        (state?' · 完好度 '+Math.round(state.integrity*100)+'%'+(state.flat?' · 爆胎':''):''),
        ()=>{selected=f.id;edit(q);go(p,'body');h.say('已读取收藏方案')},'读取')
      p.row(['按方案出车',()=>dispatch(f),false,!canSummon()],pin(p,f),
        [erase===i?'确认移除':'移除收藏',()=>{
          if(erase===i){
            if(pinned===f)pinned=undefined
            for(const [car,link] of assigned)if(link.f===f)assigned.delete(car)
            favorites.splice(i,1);save();erase=-1
          }else erase=i
          p.refresh()
        }])
      if(state)p.button('维修 · '+title(f.id),()=>service(f,p),false,!h.free)
    })
    p.section('船位与机位')
    p.text('水上载具在岸边调度，直升机需要开阔地面。收藏不占汽车车位。')
    for(const id of moorings){
      const owned=extras.has(id)
      p.row([marina[id],()=>dispatch(id),false,!canSummon()],[owned?'移除收藏':'收藏',()=>{
        if(owned){extras.delete(id);if(pinned===id)pinned=undefined}
        else extras.add(id)
        save();p.refresh()
      },owned],...(owned?[pin(p,id)]:[]))
    }
    const flight=h.call('flight:book')
    if(flight)p.text('最高飞行位置 '+Math.round(flight.highest)+' 米 · 航程 '+Math.round(flight.distance)+' 米 · 着陆 '+flight.landings+' 次')
    const landed=()=>{
      const f=h.call('flight:state')
      return h.free&&(f?f.grounded&&!f.transfer&&f.speed<.4:!!h.call('flight:parked'))
    }
    if(landed())p.button('检修直升机',()=>{
      if(landed()){h.call('flight:repair');h.say('直升机检修完成');p.refresh()}
    })
    p.section('停放位置')
    let count=0
    for(const [id,c] of garage){
      if(!c.body.active||c===fleet.active||c===held?.car)continue
      count++
      const load=h.call<unknown[]|undefined>('object:cargo',c)?.length??0
      const where=Math.round(c.pos.distanceTo(h.pos))+' 米 · '+(c.rig.root.userData.locked?'已锁':'未锁')+
        (load?' · 载货 '+load+' 件':'')
      p.item(title(id),where,()=>{locator=locator===c?null:c;h.resume()},locator===c?'取消定位':'定位',!h.free)
      p.row(['召唤',()=>callCar(id),false,!canSummon()],['收回车库',()=>{
        if(!fleet.recall(c))h.say('请先脱钩或完成换乘')
        p.refresh()
      },false,!h.free||load>0||line.target===c])
    }
    const trail=bike()
    if(trail?.body.active&&trail!==rides.active){
      count++
      p.item(dirt.name,Math.round(trail.pos.distanceTo(h.pos))+' 米',()=>callCar('dirtbike'),'召唤',!canSummon())
      p.button('收回越野摩托',()=>{rides.recall(trail);p.refresh()},false,!h.free)
    }
    if(!count)p.text('路边没有停放的个人车辆。')
  }
  function swatches(p:Page,key:'paint'|'trim',q:Setup){
    const row=document.createElement('div')
    row.style.cssText='display:flex;gap:6px;flex-wrap:wrap;align-items:center;padding:6px 0 9px'
    const hex=(n:number)=>'#'+n.toString(16).padStart(6,'0')
    for(let i=0;i<colors.length;i++){
      const btn=document.createElement('button')
      btn.type='button';btn.title=paintNames[i];btn.setAttribute('aria-label',paintNames[i])
      btn.setAttribute('aria-pressed',String(q[key]===colors[i]))
      btn.style.cssText='width:30px;height:30px;min-width:0;padding:0;cursor:pointer;border-radius:50%;background:'+
        hex(colors[i])+';border:2px solid white;box-shadow:0 0 0 '+(q[key]===colors[i]?'2px #1579be':'1px #94afc8')
      btn.onclick=()=>{q[key]=colors[i];edit(q);p.refresh()}
      row.append(btn)
    }
    const input=document.createElement('input')
    input.type='color';input.value=hex(q[key]);input.title='自选颜色';input.setAttribute('aria-label','自选颜色')
    input.style.cssText='width:36px;height:30px;cursor:pointer;background:white;border:1px solid #94afc8;border-radius:5px'
    input.onchange=()=>{q[key]=Number.parseInt(input.value.slice(1),16);edit(q);p.refresh()}
    row.append(input);p.node(row)
  }
  function customize(p:Page){
    const id=selected,q=profile(id),power=tab==='power'
    const choose=(text:string,k:keyof Setup,labels:string[])=>{
      p.section(text)
      p.row(...labels.map((name,n):[string,()=>void,boolean]=>[name,()=>{q[k]=n;edit(q);p.refresh()},q[k]===n]))
    }
    p.section(title(id)+' · '+number(q.plate))
    p.text(catalogue[id]+(storageWarning?' 暂时无法保存到本机。':' 改动自动保存到本机。'))
    if(elite(id)&&!unlocked('elite'))p.text('三项驾驶执照集齐后可额外收藏此车的不同方案。')
    p.row(['召唤驾驶',()=>callCar(id),false,!canSummon()],['收藏方案',()=>collect(id,true)],[restore?'确认恢复':'恢复原厂',()=>{
      if(restore){edit(stock(id));restore=false}else restore=true
      p.refresh()
    }])
    if(power){
      for(const [name,k,lo,hi] of [
        ['引擎动力','engine',75,130],['制动力','brake',75,140],['转向幅度','steer',75,125],['悬挂硬度','spring',65,145]
      ] as const)p.range(name+' %',q[k],lo,hi,5,n=>{q[k]=n;edit(q)})
      p.range('悬挂高度 · 厘米',q.rise,-5,5,1,n=>{q.rise=n;edit(q)})
      p.text('硬悬挂更快回稳，软悬挂能缓和路面起伏。转向幅度越大，低速掉头越灵活。')
      if(id==='dirtbike')return
      if(id!=='dozer'){
        choose('轮胎','tire',['公路','抓地','越野','漂移'])
        p.text(['均衡的公路胎。','提高铺装路面抓地与制动。','在草地和沙滩上保留更多动力。','降低侧向抓地，刹车距离更长。'][q.tire])
      }
      choose('氮气喷射 · '+input.label('ShiftLeft'),'boost',['标准 1.35 秒','长效 2.15 秒','强劲 1.05 秒'])
      p.text('强劲模式峰值高，长效模式适合出弯后持续加速。切换车辆不会补充氮气。')
    }else{
      p.section('主车漆');swatches(p,'paint',q)
      p.section('副色 · 车身饰条与贴花');swatches(p,'trim',q)
      if(id==='dirtbike'){p.text('主色用于前后挡泥板、油箱和轮圈，副色用于侧板与护手。');return}
      if(id!=='kart'&&id!=='dozer'){
        choose('门板贴花','mark',['无','疾风','莲徽','水纹'])
        if(unlocked('paint'))p.button('限定涂装 · 星芒金箔',()=>{q.mark=4;edit(q);p.refresh()},q.mark===4)
        else p.text('获得任一驾驶执照或任一区声望达到 2 级后解锁星芒金箔。')
        choose('车身包围','skirt',['原厂','同色裙边','扩散器'])
        choose('宽体 · 轮距与车身同步扩展','wide',['原厂','加宽 9 厘米','加宽 18 厘米'])
        choose('后视镜挂件','charm',['原厂','青瓷莲牌','星坠','小灯笼'])
      }
      if(id!=='dozer')choose('轮毂','rim',['原厂','银六辐','金涡轮','拼色五辐'])
      if(id!=='truck'&&id!=='tow'&&id!=='dozer')choose('尾翼','wing',[id==='supercar'?'主动原厂':'原厂','低唇','高翼','双层翼'])
      choose('底盘灯','glow',['关闭','冰蓝','樱红','橙金','青绿','副色'])
      p.section('车牌号码')
      p.row(...Array.from({length:4},(_,i):[string,()=>void]=>[number(q.plate)[i]+' ＋',()=>{
        const k=10**(3-i)
        q.plate+=Math.floor(q.plate/k)%10===9?-9*k:k
        edit(q);p.refresh()
      }]))
      p.text('逐位点击递增，九之后回到零。'+(id==='dozer'?'号码显示在车尾。':'前后车牌同步更新。'))
    }
  }
  function controls(p:Page){
    if(rides?.active?.model==='dirtbike'){
      p.item(dirt.name,label()+' 加速越坡 · 腾空时再按一次收车',()=>pick(p,'dirtbike'),'改装')
      return
    }
    const car=focus(),id=idOf(car)
    if(!car||!available(id)){
      p.item('请靠近自己的车或进入驾驶座','可控制灯光、侧窗和门锁。',()=>go(p,'dealer'),'去车行')
      return
    }
    if(car===held?.car){
      p.item('车辆保管中','请到南埠车辆保管场服务台取车。',guideYard,'导航')
      return
    }
    const d=car.rig.root.userData,driving=car===fleet.active
    const q={...profile(id),beam:d.beam??0,glass:(d.windowLevel??0)*2,wiper:d.wiper??0}
    p.section(title(id)+' · 完好度 '+Math.round(car.wear.integrity*100)+'%')
    p.row([d.locked?'解锁':'锁车',()=>{lock(car);p.refresh()},!!d.locked,car.wear.disabled],
      ['改装此车',()=>pick(p,id),false,!!d.temporary],['修理',()=>{
        if(h.call('car:repair',car))h.say('已完成修理')
        p.refresh()
      },false,abs(car.speed)>.6||!h.free||!car.wear.disabled&&!car.wear.flat&&!car.wear.lost&&!car.wear.scars.length&&
        !car.wear.engine&&!car.wear.strut&&car.wear.integrity===1])
    if(!driving){p.text('上车后可调节灯光、车窗和特殊装置。');return}
    p.text('乘客 '+(h.call<number>('friend:aboard')??0)+' 人 · 货物 '+(h.call<unknown[]>('object:cargo',car)?.length??0)+' 件'+
      (d.payload>0&&!isStock(car)?' · 载重会延长加速和刹车距离':''))
    p.section('转向灯')
    p.row(...['自动','左转','右转','双闪'].map((name,i):[string,()=>void,boolean]=>{
      const n=[0,1,-1,2][i]
      return [name,()=>{signal(car,n);p.refresh()},(d.indicator??0)===n]
    }))
    p.text('手动转向灯在过弯回正后自动关闭。双闪保留到手动关闭。')
    const controls=(label:string,key:'beam'|'glass'|'wiper',names:string[])=>{
      p.section(label)
      p.row(...names.map((name,n):[string,()=>void,boolean]=>[name,()=>{
        q[key]=n
        if(car!==garage.get(id))getKit(car,id).cabin(q)
        else{selected=id;edit(q)}
        fleet.relight();p.refresh()
      },q[key]===n]))
    }
    controls('前灯','beam',['自动','关闭','近光','远光'])
    if(!d.doorless){
      controls('两侧车窗','glass',['降下','半开','升起'])
      controls('雨刷','wiper',['随雨量','停用','常速','快速'])
    }
    if(id==='tow')p.item(line.target?'松开拖钩':'挂上拖钩','停稳后让车尾对准空车，留半米至四米。',
      ()=>{line.toggle();p.refresh()},label())
    else if(id==='truck')p.item(d.gateOpen?'扣紧后栏':'打开后栏','搬起物件靠近后栏装货，开车前扣紧。',()=>{gate(car);p.refresh()},label())
    else if(ability[id])p.text(label()+' '+ability[id]+' · '+catalogue[id])
    else p.text('驾驶中按 '+label()+' 切换双闪，步行靠近自己的车按同一键锁车。')
  }
  h.app('workshop','南埠车行','试驾、特种车、改装、收藏和车内控制',p=>{
    p.title('南埠车行','个人车库 · '+title(selected))
    p.row(['试驾',()=>go(p,'dealer'),tab==='dealer'],['车库',()=>go(p,'garage'),tab==='garage'],['车内控制',()=>go(p,'control'),tab==='control'])
    p.row(['特种车',()=>go(p,'special'),tab==='special'],['外观改装',()=>go(p,'body'),tab==='body'],['驾驶调校',()=>go(p,'power'),tab==='power'])
    if(tab==='dealer'||tab==='special')showDealer(p)
    else if(tab==='garage')showGarage(p)
    else if(tab==='log')showLog(p)
    else if(tab==='control')controls(p)
    else customize(p)
  })

  function tick(dt:number){
    const car=fleet.active
    if(held&&!waiting&&(checkBay-=dt)<=0){
      checkBay=1
      const c=held.car
      if(c&&car===c)held.car=undefined
      if(!held.car&&h.free&&hypot(h.pos.x-yardBays[0][0],h.pos.z-yardBays[0][2])<65)parkHeld()
    }
    logDrive(dt)
    // World slots restore through SideRides directly and bypass the phone.
    const trail=rides?.active?.model==='dirtbike'
    if(onTrail!==trail){
      onTrail=trail
      if(trail)fitBike()
    }
    if(car!==last){
      if(last)payload(last,0)
      special.reset()
      last=car;turning=false;loadCheck=0;cargoDirty=true
      if(car){remember(car);if(car===locator)locator=null}
    }
    if(car&&car.rig.root.userData.baseSpec&&(loadCheck-=dt)<=0){
      loadCheck=.45
      if(cargoDirty){
        const cargo=h.call<{form:{mass:number}}[]>('object:cargo',car)
        cargoWeight=0
        if(cargo)for(const item of cargo)cargoWeight+=item.form.mass
        // The item module restores its saved loads later in this same tick.
        cargoDirty=!!h.g.props?.returning?.length
      }
      const kg=cargoWeight+(h.call<number>('friend:aboard')??0)*56+(car.rig.root.userData.goldWeight??0)
      if(Number.isFinite(kg))payload(car,max(0,kg))
    }
    const race=car&&fleet.isCourseCar(car)?car:null
    if(race!==course){
      const old=course
      course=race
      for(const c of [old,race]){
        const id=idOf(c)
        if(c&&available(id)&&c.rig.root.userData.baseSpec)tune(c,profile(id),isStock(c))
      }
    }
    if(line.target)line.step(dt)
    if(!car&&!owners.length&&!locator)return
    if(!h.playable||h.g.transferring)return
    if(locator){
      if(!locator.body.active||h.pos.distanceToSquared(locator.pos)<7)locator=null
      else if(h.free)h.target(locator.pos,'停放的'+locator.rig.root.name)
    }
    const pressed=h.hit('KeyY')
    if(car&&!car.wear.disabled&&!car.tumbling){
      const d=car.rig.root.userData
      const id=modelOf(car),action=id&&id!=='truck'&&id!=='tow'&&ability[id]
      if(action&&!isStock(car)&&!fleet.scriptedDrive)special.step(car,dt,label())
      if(abs(d.indicator)===1){
        if(d.indicator*car.steer>.48)turning=true
        if(turning&&abs(car.steer)<.16){turning=false;d.indicator=0}
      }
      if(pressed){
        h.use('KeyY')
        if(d.model==='tow')line.toggle()
        else if(d.model==='truck')gate(car)
        else if(action&&id){
          if(isStock(car)||fleet.scriptedDrive)h.say('本次活动使用原厂驾驶规则')
          else special.press(car,()=>tune(car,profile(id)))
        }
        else{signal(car,d.indicator===2?0:2);h.say(d.indicator===2?'双闪已开启':'双闪已关闭')}
      }
      if(line.target)h.status('牵引中','停稳按 '+label()+' 松钩',0,25)
      else if(d.gateOpen)h.status('货车后栏已放下','停稳按 '+label()+' 扣紧',0,25)
    }else if(!h.g.active&&!h.g.walker.swimming){
      const c=nearby()
      if(!c)return
      if(c===held?.car){h.offer('前往保管场服务台取车',guideYard,42);return}
      if(pressed){h.use('KeyY');lock(c)}
      else if(c.rig.root.userData.locked)h.offer('解锁车门',()=>lock(c),42)
      else if(modelOf(c)==='truck'){
        const b=c.body,x=h.pos.x-b.x,z=h.pos.z-b.z
        if(x*b.s+z*b.c< -b.hd+.24)h.offer(c.rig.root.userData.gateOpen?'扣紧后栏':'放下后栏',()=>gate(c),36)
      }
    }
  }
  const clear=()=>{line.detach();special.reset();locator=null;cargoDirty=true;onTrail=false;vehicle=null;syncWear()}
  return {tick,frame(){if(line.target)line.frame()},leave:clear,reset:clear}
}
