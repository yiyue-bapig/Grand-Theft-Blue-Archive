import type {Car} from './motors-chassis'
import type {Pt} from './math'
import {random} from './math'

// A stage contains several independent requests. Visiting one supplier
// satisfies its whole group, even if a different supplier was pinned.
export const trades={
  taxi:['出租接客','出租车','taxi','接上招手的乘客，平稳送到各自的目的地。拼车可自定下车顺序。'],
  food:['多单外卖','电动车','electric','一次取齐餐盒。各单有不同保温时长，先送易凉的，晚到也能交餐。'],
  bus:['校园巴士','校巴','bus','各站接齐同学，再一起送到集合点。靠站慢一些，等大家坐稳。'],
  parcel:['同城快递','货车','truck','从寄件处取货。手拿或装车送到可获搬运奖，换乘时也可用随身包。'],
  rescue:['车辆救援','拖车','tow','到报修地点检查车辆，送车主去服务站。挂钩拖回原车可获额外奖励。'],
  supply:['商会采购','货车','truck','每种货物有两家报价，选一家采购即可。使用商会预算，结余有奖。'],
  tea:['茶园采茶','','','在茶园任选三处，嫩度接近满格时采摘，再送新茶去收运点。'],
  tour:['水上观光','游船','boat','接游客，在两处水景放慢速度讲解，再去另一座码头送客。'],
  photo:['街景摄影','','','自行选景，转动镜头让地标居中。互动键只计分，自由摄影快门也可交片。'],
  stall:['流动餐车','三轮餐车','food','备料后去各摊位营业。看准火候出餐，也可以用餐车开摊。'],
  lost:['失物招领','','','根据失主的线索排查三处招领点，取回物品交给招手的失主。'],
  repair:['街区维护','越野车','suv','整理街头散落物、扶正设施。贴近受损位置操作，修不了也能登记报修。']
} as const
export type Trade=keyof typeof trades
export const ids=Object.keys(trades) as Trade[]
export const eventJobs:Record<string,Trade>={
  fruit:'supply',taxi:'taxi',cat:'lost',sale:'supply',race:'taxi',rescue:'rescue',works:'repair',
  bag:'lost',ball:'bus',rain:'food',boat:'tour',tea:'tea',music:'stall',food:'food',paper:'parcel',
  light:'repair',cycle:'parcel',run:'bus',fish:'tour',star:'photo'
}
export type Place={label:string,pos:Pt}
type Action='board'|'alight'|'pack'|'deliver'|'inspect'|'buy'|'pick'|'view'|'shoot'|'serve'|'find'|'tidy'
export type Stop=Place&{
  action:Action,verb:string,radius:number,subject?:Pt,item?:string,group?:string,value?:number,
  count?:number,clue?:string,car?:Car,stand?:string
}
export type Stage={stops:Stop[],need:number}
export type Order={id:Trade,seed:number,title:string,stages:Stage[],steps:number,metres:number,par:number,base:number}
export function request(job:Order){
  switch(job.id){
    case 'taxi':return job.title==='赶去上课'?'在 '+Math.ceil(job.par*.8)+' 秒内送达':'全程平稳和服务均达 95 分'
    case 'food':return '每单签收时保温至少 85%'
    case 'bus':return '每站接送至少 95 分'
    case 'parcel':return '手持或装车运送实物'
    case 'rescue':return job.stages[0].stops[0].car?'将原车拖至服务站':'平稳送达车主，平稳分至少 95'
    case 'supply':return '采购总价不超过 18 元'
    case 'tea':return '每捧茶的嫩度至少 80%'
    case 'tour':return '每处水景停留两秒'
    case 'photo':return '平均构图至少 90 分'
    case 'stall':return '每份火候误差不超过 10%'
    case 'lost':return '第一次查找就命中'
    case 'repair':return job.stages[0].stops.some(s=>s.stand)?'亲手修复一项设施':'在参考时间内完成回收'
  }
}
export type Changes={pickup?:Place,cars?:Car[],damage?:Array<Place&{stand:string}>}
const at=(label:string,x:number,z:number,y=0):Place=>({label,pos:[x,y,z]})
const road=[
  at('梅花园东门',-88,-17),at('梅花园南站',-104,18),at('西市北街',-117,-115),at('南埠桥头',-120,60),
  at('商会西廊',-29,-62),at('玄武商会',0,-62),at('翔鹤庭',40,-62),at('东桥西口',92,-62),
  at('玄龙门外',134,-12),at('南院书局',146,32),at('东岸管廊',206,-24),at('南埠旧街',-137,36),
  at('研究所北门',-119,91),at('西市街口',-68,-62),at('水巷东岸',133,-44),at('西岭松林',-196,-109)
]
const market=[
  at('鱼跃面馆',-72,-106),at('桂花糖水铺',-91,-106),at('蜀香小馆',31.8,-81.15),at('春山茶社',-56,-106),
  at('西市鲜果铺',-32,-106),at('雨前茶铺',75,-90),at('灯市套圈摊',-62,-107),at('百味香行',17,-91),
  at('珍宝斋',56,-107),at('栖书阁',37,-106),at('春和堂',76,-107),at('水巷渔台',105,-106)
]
const park=[at('白虎石屏',-21,-39),at('听荷榭路口',34,0),at('公园南桥',0,34),at('莲池西岸',-34,0),at('公园北桥',0,-34)]
const docks=[at('望竹台码头',0,89,-3.1),at('研究所码头',-126,139,-3.1),at('竹林西滩',-49,102,-3.1)]
const views=[at('西岬',-80,143,-3.1),at('南岸竹影',-20,188,-3.1),at('听篁亭外',30,186,-3.1),
  at('西湾航道',-29,84,-3.1),at('竹林东湾',35,79,-3.1),at('南埠水道',-76,125,-3.1)]
const leaves=[at('春茶垄',-160.4,-114.8,10.15),at('西坡茶垄',-176,-107,7.54),
  at('北坡茶垄',-158.63,-125.5,7.095),at('山腰茶垄',-169.38,-94.38,7.812),at('松风台',-166,-112,10.2)]
const camera:[Place,Pt][]=[
  [at('白虎石屏',-21,-35),[-21,3.05,-47.14]],[park[4],[0,7,-80]],[at('鹤汀承露',32,-33),[44,2.89,-43.65]],
  [park[1],[64,3.1,0]],[market[1],[-91.208,3.23,-112.665]],[market[0],[-71.5,3.83,-112.39]],
  [market[6],[-63.04,1.45,-109.55]],[market[3],[-57.776,3.24,-102.35]]
]
const point=(p:Place,action:Action,verb:string,props?:Partial<Stop>):Stop=>({...p,action,verb,radius:4.6,...props})
const dist=(a:Pt,b:Pt)=>Math.hypot(a[0]-b[0],a[2]-b[2],a[1]-b[1])
export const near=(p:Place,x:number,y:number,z:number)=>Math.hypot(p.pos[0]-x,p.pos[1]-y,p.pos[2]-z)
const unique=(a:Stop,b:Stop)=>a!==b&&(!a.group||a.group!==b.group)
export function remaining(stops:Stop[],used:Stop){return stops.filter(s=>unique(used,s))}

// Estimate travel between stops from a nearest-first walk. There is no
// timetable on the approach to the first pickup and no hard failure timer.
function estimate(stages:Stage[]){
  let metres=0,steps=0,previous:Pt|undefined
  for(const stage of stages){
    let list=stage.stops
    for(let i=0;i<stage.need;i++){
      let s=list[0]
      if(previous){
        for(const stop of list)if(dist(previous,stop.pos)<dist(previous,s.pos))s=stop
        metres+=dist(previous,s.pos)
      }
      previous=s.pos
      list=remaining(list,s)
      steps++
    }
  }
  return {metres:Math.round(metres),steps}
}

export function order(id:Trade,seed:number,origin:Pt,changes:Changes={}):Order{
  const rng=random(seed)
  const pick=<T>(list:T[])=>list[Math.floor(rng()*list.length)]
  function shuffled<T>(list:T[]){
    const a=list.slice()
    for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
    return a
  }
  const nearest=(list:Place[],n=3)=>pick(list.slice().sort((a,b)=>dist(origin,a.pos)-dist(origin,b.pos)).slice(0,n))
  const other=(list:Place[],p:Place,min=28)=>shuffled(list.filter(q=>dist(q.pos,p.pos)>min))
  const stages:Stage[]=[]
  const add=(stops:Stop[],need=stops.length)=>stages.push({stops,need})
  const ride=(p:Place,count:number,radius=6.1)=>point(p,'board','接上 '+count+' 人',{count,radius})
  const end=(p:Place,verb:string)=>point(p,'alight',verb,{radius:6.1})
  let title=''
  switch(id){
    case 'taxi':{
      const start=nearest(road),count=pick([1,1,2,3])
      title=count>1?'拼车 · '+count+' 位乘客':pick(['赶去上课','轻松慢行','课后返程'])
      add([ride(start,count)])
      const destinations=title==='赶去上课'?[start===road[0]?road[1]:road[0]]:other(road,start,65)
      add(destinations.slice(0,count).map((p,i)=>({...end(p,'送第 '+(i+1)+' 位乘客下车'),value:i})))
      break
    }
    case 'food':{
      const shop=nearest(market.slice(0,6)),count=pick([2,3,4])
      const foods=shuffled(['热汤面','糖水','小笼包','冰豆花','红豆糕','蜜桃茶'])
      title=shop.label+' · '+count+' 单'
      add([point(shop,'pack','取齐 '+count+' 份餐盒')])
      add(other([...market,...park,...road.slice(0,9)],shop,22).slice(0,count).map((p,i)=>
        point(p,'deliver','送'+foods[i],{value:Math.round(22+dist(shop.pos,p.pos)/4.2+i*12)})))
      break
    }
    case 'bus':{
      const endStop=pick([road[0],road[5],road[8],road[12],road[2]])
      const starts=other(road,endStop,40)
      const first=nearest(starts)
      const stops=[first,...other(starts,first,35).slice(0,2)].map(p=>ride(p,pick([1,2,3])))
      title=pick(['合唱团','游泳社','园艺部','茶艺社'])+'包车 · '+stops.reduce((n,s)=>n+s.count!,0)+' 人'
      add(stops)
      add([end(endStop,'送全员到站')])
      break
    }
    case 'parcel':{
      const start=changes.pickup??nearest([...road,...market.slice(7)])
      const [name,item]=pick([['开学课本','carton'],['运动会用球','basketball'],['布展行李','luggage'],['鲜果礼篮','basket']])
      title=name+'专递'
      add([point(start,'pack','取'+name,{item})])
      add([point(pick(other([...road,...park,...market],start,95)),'deliver','签收'+name)])
      break
    }
    case 'rescue':{
      const car=changes.cars?.length?pick(changes.cars.slice(0,4)):undefined
      const p=car?at(nearestRoad(car.pos.x,car.pos.z),car.pos.x,car.pos.z,car.pos.y):nearest(road)
      title=car&&car.wear.integrity<.99?'车身受损':pick(['检查胎压','电瓶检查','排查异响'])
      add([point(p,'inspect',title+'并接车主',{radius:6.5,car})])
      const shops=[at('南埠改装店门外',-104,37),at('南埠车行门外',-143,36),at('南埠转运仓外',-96,34)]
      const options=other(shops,p,25)
      add([{...end(pick(options.length?options:shops),'送车主到服务站'),radius:8}])
      break
    }
    case 'supply':{
      const list=shuffled(market)
      title=pick(['晨市补货','社团茶会','食堂备货'])
      const prices:Stop[]=[]
      for(const item of shuffled(['茶点','砂糖','新茶','香料','鲜果','糯米']).slice(0,3)){
        const low=pick([4,5,6])
        for(const value of shuffled([low,low+pick([2,3,4])])){
          prices.push(point(list.pop()!,'buy','采购'+item+' · '+value+' 元',{value,group:item}))
        }
      }
      add(prices,3)
      add([point(road[5],'deliver','入库并结账')])
      break
    }
    case 'tea':{
      title=pick(['明前嫩芽','春雨新绿','松风银针'])
      add(shuffled(leaves).map(p=>point(p,'pick','采一捧茶',{radius:2.35})),3)
      add([point(pick([at('山顶收运棚',-151.8,-130.4,8.92),at('西岭收运点',-193,-113)]),'deliver','交三捧新茶')])
      break
    }
    case 'tour':{
      const start=nearest(docks,2),finish=pick(docks.filter(p=>p!==start))
      title=pick(['水岸导览','观鸟游','听风小团'])
      add([ride(start,1,7)])
      add(shuffled(views).slice(0,2).map(p=>point(p,'view','停留讲解',{radius:7.5})))
      add([end(finish,'送游客上岸')])
      break
    }
    case 'photo':{
      title=pick(['校园明信片','校刊封面','美术社取景'])
      add(shuffled(camera).slice(0,3).map(([p,subject])=>point(p,'shoot','拍摄'+(p===park[4]?'商会门楼':p===park[1]?'听荷水榭':p.label),{subject,radius:5})))
      break
    }
    case 'stall':{
      const start=nearest(market.slice(0,6)),dish=pick(['煎饼','烤米糕','小煎包','糖炒栗子'])
      title=dish+'巡回摊'
      add([point(start,'pack','备好'+dish+'原料')])
      add(other([...park,...market,...road.slice(0,8)],start,30).slice(0,3).map(p=>
        point(p,'serve','出餐 · '+dish,{value:pick([60,75,90])})))
      break
    }
    case 'lost':{
      const [obj,item]=pick([['雨伞','umbrella'],['行李箱','luggage'],['排球','volleyball'],['果篮','basket']])
      const paths=shuffled(rng()<.5?market:park).slice(0,3)
      const hit=pick(paths),owner=pick(other(road,hit,45))
      const axis=rng()<.5?0:2,order=paths.slice().sort((a,b)=>a.pos[axis]-b.pos[axis]),rank=order.indexOf(hit)
      const clue=(axis===0?['最西边','东西居中','最东边']:['最北边','南北居中','最南边'])[rank]
      title='寻找'+obj+' · '+clue
      add(paths.map(p=>point(p,'find','查看招领处',{radius:3,item:p===hit?item:undefined,
        clue:axis===0?['西','中','东'][order.indexOf(p)]:['北','中','南'][order.indexOf(p)]})),1)
      add([point(owner,'deliver','归还'+obj)])
      break
    }
    case 'repair':{
      const list:Stop[]=[]
      for(const p of changes.damage??[]){
        if(list.length>=3)break
        if(list.every(a=>dist(a.pos,p.pos)>6))list.push(point(p,'tidy','检修设施',{radius:2.15,stand:p.stand}))
      }
      title=list.length?'设施检修':'街头回收'
      for(const p of shuffled([...park,...market])){
        if(list.length>=3)break
        if(list.every(a=>dist(a.pos,p.pos)>8)){
          const [item,obj]=pick([['carton','纸箱'],['drink','饮料瓶'],['lid','桶盖']])
          list.push(point(p,'tidy','回收'+obj,{item,radius:3.15}))
        }
      }
      add(list)
    }
  }
  const {metres,steps}=estimate(stages)
  const par=Math.ceil(10+steps*(id==='photo'?14:8)+metres/(id==='tour'?3:id==='tea'?2.2:4.5))
  return {id,seed,title,stages,steps,metres,par,base:1+Number(steps>=3)+Number(metres>=280)}
}

export function nearestRoad(x:number,z:number){
  let closest=Infinity,name=''
  for(const p of road){
    const d=near(p,x,0,z)
    if(d<closest){closest=d;name=p.label}
  }
  return name+'附近'
}
