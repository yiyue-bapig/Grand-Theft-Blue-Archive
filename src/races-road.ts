import type {City} from './city'
import type {DriverView} from './contracts'
import {Circuit,lanePoint} from './motors-roads'
import {abs,atan2,cos,half,hypot,sin,type Pt} from './math'
import {WATER} from './render'

export type RaceId='bus'|'hill'|'escort'|'bay'|'relay'|'food'|'cart'|'leap'|'back'|'fuel'|'skate'|'rain'
export type Machine='bus'|'mini'|'sedan'|'cycle'|'boat'|'food'|'cart'|'skate'
type Action='gate'|'stop'|'dish'|'cycle'|'boat'|'bay'|'reverse'|'back'|'bag'|'air'|'supply'
export type Gate={
  pos:Pt; yaw:number; label:string; radius:number; action:Action
  // The direction of travel and the required bonnet direction differ in reverse.
  facing:number; length:number; cumulative:number; water:boolean
}
export type Trail={start:Pt;yaw:number;points:Gate[];track?:Circuit;origin:number;distance:number}
export type Challenge={id:RaceId;title:string;machine:Machine;rules:string;stars:string;limit:number}

// Project the swept centre onto the gate plane. A close approach or a
// crossing on another storey is not a pass. Values in [0,1] give the
// crossing fraction and also resolve near-simultaneous finishes.
export const missed=-1,wrongWay=-2
export function crossing(g:Gate,lastX:number,lastZ:number,v:DriverView,height=1.25){
  const s=sin(g.yaw),c=cos(g.yaw)
  const x=lastX-g.pos[0],z=lastZ-g.pos[2],dx=v.pos.x-lastX,dz=v.pos.z-lastZ
  const d=x*s+z*c,step=dx*s+dz*c
  if(d>0||step<=0||d+step<0)return
  const fraction=-d/step
  if(abs((x+fraction*dx)*c-(z+fraction*dz)*s)>g.radius||abs(v.pos.y-g.pos[1])>=height)return missed
  if(g.action==='back'&&(v.speed>=-.2||cos(v.yaw-g.facing)<=.74))return wrongWay
  return fraction
}
export const races:Challenge[]=[
  {id:'bus',title:'西市末班车',machine:'bus',limit:85,
    rules:'夜班校巴从西市开往水巷。靠站停稳，按互动键开门。前三站接同学，后两站送到目的地。急刹、急转和碰撞都会扣舒适度。',
    stars:'送达全部乘客。舒适度达到 68 / 88 得二星 / 三星。'},
  {id:'hill',title:'茶园山路对决',machine:'mini',limit:56,
    rules:'和三名车手从西市发车，经北岭发夹弯穿过茶园。按顺序穿门，注意车身碰撞。弯前收油，出弯在直道上超车。',
    stars:'完赛得一星。第二名二星，第一名三星。'},
  {id:'escort',title:'玄龙门车队跟车',machine:'sedan',limit:67,
    rules:'跟紧两辆巡逻车，保持在尾车后方 7 至 20 米。按顺序穿门，超过车队或落后 35 米达 4 秒会失去联络。',
    stars:'护送到终点。合格路程占 60% / 85% 得二星 / 三星。'},
  {id:'bay',title:'东岸极限泊车',machine:'sedan',limit:95,
    rules:'车头始终朝箭头，依次前进、倒车、前进、倒车入框。四角进线，拉住手刹静止 1 秒。碰撞一次加时 4 秒。',
    stars:'完成四次停车。计时不超过 44 / 30 秒得二星 / 三星。'},
  {id:'relay',title:'跨海接力',machine:'sedan',limit:103,
    rules:'汽车驶到公园北口，骑自行车穿越莲心桥，再从望竹台登船驶向竹林西滩。换乘点减速停稳，按互动键交棒。',
    stars:'完成三棒。不超过 66 / 48 秒得二星 / 三星。'},
  {id:'food',title:'三轮餐车大挑战',machine:'food',limit:88,
    rules:'骑车送餐到长街四个摊位。停稳后看清订单，用左右转向键选择菜品，按互动键递餐。错单或急撞会丢失好评。',
    stars:'送齐四单。至少 3 份好评得二星，四单全好评且 40 秒内送达得三星。'},
  {id:'cart',title:'失控购物车',machine:'cart',limit:40,
    rules:'购物车会自己加速。左右转向捡回购物袋，手刹可以减速。漏掉的袋子无须折返，冲过终点前至少捡回 3 袋。',
    stars:'捡回 5 / 7 袋得二星 / 三星。'},
  {id:'leap',title:'飞跃莲心桥',machine:'mini',limit:30,
    rules:'对准桥中央的蓝色跳台加速，起跳后保持直行。在桥面安全着陆，继续驶过南侧终点。氮气可以延长飞行距离。',
    stars:'飞越 9 米合格，达到 15 / 21 米得二星 / 三星。'},
  {id:'back',title:'倒车大师',machine:'mini',limit:65,
    rules:'车头朝东，倒着穿越山海大道的交错窄门。转向会反过来，最后倒入车位并拉手刹停 1 秒。每碰撞一次加时 4 秒。',
    stars:'全程倒车过门。计时不超过 37 / 26 秒得二星 / 三星。'},
  {id:'fuel',title:'最后一滴油',machine:'sedan',limit:83,
    rules:'一箱限量燃油，从西市北街开到玄龙门。加速、高速和氮气格外费油。保持中速，松油滑行。油尽后只能靠惯性冲线。',
    stars:'抵达终点。剩油至少 12% / 23% 得二星 / 三星。'},
  {id:'skate',title:'茶园滑板赛',machine:'skate',limit:64,
    rules:'沿茶园石坡穿门。按载具功能键起跳，可配合转向、蹲下或冲刺做花式。每段只记一次成功落地，别在原地反复跳。',
    stars:'完赛得一星。在 3 / 5 段成功落地花式得二星 / 三星。'},
  {id:'rain',title:'雨天漂移节',machine:'mini',limit:75,
    rules:'沿六和阁外环跑一圈。带速入弯，转向时点手刹甩尾。只在向前推进且真实侧滑时计分，连续过弯有加成，碰撞会中断连击。',
    stars:'至少 25 分。达到 180 / 380 分得二星 / 三星。'}
]

// Coordinates on the two rings are measured on exactly the same smoothed
// curve as the road traffic. The other legs use surveyed world coordinates.
export function trail(city:City,id:RaceId):Trail{
  const floor=(x:number,z:number):Pt=>[x,city.space.ground(x,z,.48,undefined,false).height,z]
  const route:Trail={start:[0,0,0],yaw:0,points:[],origin:0,distance:0}
  let from:Pt=route.start
  function start(x:number,z:number,yaw:number){
    route.start=from=floor(x,z);route.yaw=yaw
  }
  function gate(x:number,z:number,label:string,action:Action='gate',radius=3.65,facing?:number,water=false){
    const pos:Pt=water?[x,WATER,z]:floor(x,z)
    const yaw=action==='back'?-half:action==='bag'?half:atan2(x-from[0],z-from[2])
    const length=hypot(x-from[0],z-from[2])
    route.distance+=length
    route.points.push({pos,yaw,label,radius,action,facing:facing??yaw,length,cumulative:route.distance,water})
    from=pos
  }
  function ring(east:boolean,m:number,legs:[number,string][],lane:number){
    const path=route.track=new Circuit(city.roads.filter(r=>r.loop)[east?1:0].points)
    route.origin=m
    const dir=legs[0][0]>0?1:-1
    const p=path.at(m,dir,lane,lanePoint())
    start(p.x,p.z,p.yaw)
    for(const [d,label] of legs){
      path.at(m+d,dir,0,p)
      gate(p.x,p.z,label,'gate',id==='skate'?3.15:4.18)
      route.points.at(-1)!.yaw=p.yaw
    }
  }
  switch(id){
    case 'bus':
      start(-121.65,-130,.14)
      gate(-122.85,-109,'西市北街 · 上客','stop',3.3)
      gate(-120.6,-87,'长街南口 · 上客','stop',3.3)
      gate(-114,-75,'南弯');gate(-102,-66,'大道入口')
      gate(-72,-61.7,'西廊茶铺 · 上客','stop',3.3)
      gate(-35,-62,'商会西廊')
      gate(0,-61.7,'公园北口 · 下客','stop',3.3)
      gate(36,-62,'翔鹤庭');gate(75,-61.7,'水巷终点 · 下客','stop',3.3)
      break
    case 'hill':
      ring(false,49,[
        [21,'山脚岔路'],[40,'茶园右弯'],[56,'北岭入弯'],[67,'发夹弯前'],
        [76,'弯心'],[85,'出弯加速'],[103,'北坡茶垄'],[128,'山脊长弯'],
        [149,'松风台外'],[171,'西坡直道'],[196,'采摘园'],[215,'测风站'],[238,'松林桥头']
      ],-1.55)
      break
    case 'escort':
      ring(true,274,[
        [24,'玄龙门外'],[49,'水巷东岸'],[73,'大道路口'],[89,'银幕馆北弯'],
        [102,'北路入口'],[124,'北岸'],[146,'海岸弯前'],[161,'弯心'],
        [179,'管廊入口'],[204,'东岸直道'],[228,'东岸南段'],[246,'南院北口']
      ],-1.65)
      break
    case 'bay':
      start(205.35,-52,0)
      gate(205.35,-15,'一号位 · 前进','bay',3.4,0)
      gate(208.55,-32,'二号位 · 倒车','reverse',3.4,0)
      gate(208.55,14,'三号位 · 前进','bay',3.4,0)
      gate(205.35,-4,'四号位 · 倒车','reverse',3.4,0)
      break
    case 'relay':
      start(-77,-62.25,half)
      gate(-44,-62.25,'西廊');gate(-18,-62.25,'商会')
      gate(-1.5,-62.25,'公园北口 · 换自行车','cycle',3.5)
      from=floor(0,-54)
      for(const z of [-34,-12,8,34,55])gate(0,z,z<0?'北桥':z<10?'莲心盘':'望竹台南桥')
      gate(0,75.3,'望竹台 · 换游船','boat',3.2)
      from=[0,WATER,93.5]
      for(const [x,z] of [[-13,90],[-31,84],[-44,85],[-57,94],[-68,111],[-77,128],[-84,144]])
        gate(x,z,z>140?'竹林西滩终点':'南湾浮标','gate',4.5,undefined,true)
      break
    case 'food':
      start(-104,-106.7,half)
      gate(-89,-106.7,'桂花糖铺','dish',2.6)
      gate(-73,-106.7,'鱼跃面馆','dish',2.6)
      gate(-54,-106.7,'春山茶铺','dish',2.6)
      gate(-32,-106.7,'鲜果铺','dish',2.6)
      break
    case 'cart':
      start(-74,-64,half)
      for(let i=0;i<7;i++)gate(-58+19*i,i%2?-65.82:-62.18,'购物袋 '+(i+1),'bag',1.42,half)
      gate(78,-64,'水巷终点','gate',4.15)
      break
    case 'leap':
      start(0,-52,0)
      gate(0,-31,'跳台引道','gate',3.6)
      gate(0,-15,'对准跳台','air',2.6)
      gate(0,41,'南桥终点','gate',5)
      break
    case 'back':
      start(66,-64,half)
      for(let i=0;i<6;i++)gate(50-i*19,i%2?-62.25:-65.75,'倒车门 '+(i+1),'back',1.58,half)
      gate(-64,-64,'终点 · 倒车入位','reverse',3.4,half)
      break
    case 'fuel':
      start(-121.75,-128,.12)
      gate(-121,-100,'南下西市');gate(-119,-84,'南弯前');gate(-112,-73,'南弯')
      gate(-95,-64,'大道入口');gate(-55,-62.4,'西廊');gate(-10,-62.4,'玄武商会')
      gate(33,-62.4,'翔鹤庭');gate(78,-62.4,'水巷');gate(112,-62.4,'东桥')
      gate(128,-61,'右转');gate(132,-50,'阁外大道');gate(132,-28,'水巷东岸');gate(132,-5,'玄龙门')
      break
    case 'skate':
      ring(false,268,[
        [-17,'松林坡'],[-35,'茶园西口'],[-53,'茶田'],[-73,'采摘台'],
        [-92,'山脊'],[-110,'北坡'],[-126,'松风亭'],[-139,'发夹弯前'],[-149,'弯心'],[-163,'岭下终点']
      ],-.85)
      break
    case 'rain':
      ring(true,134,[
        [23,'临海路'],[42,'入弯'],[54,'南院弯心'],[67,'书局外'],[86,'南路'],
        [104,'西南角'],[117,'星桥弯心'],[132,'玄龙门南侧'],[159,'玄龙门外'],
        [187,'水巷东岸'],[211,'大道路口'],[225,'北端入弯'],[236,'银幕馆弯心'],
        [250,'北岸出口'],[272,'北路'],[286,'管廊弯前'],[301,'海岸弯心'],
        [315,'东岸出口'],[334,'沿海直道'],[360,'东岸管廊']
      ],-.85)
  }
  return route
}
