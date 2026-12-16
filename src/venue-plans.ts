import type {City} from './city'
import {PI,abs,cos,half,sin,type Pt} from './math'

/** The directory uses the real street addresses. The walkable plan is
 * attached to the physics grid only for the duration of a visit. */
export interface Venue{
  id:string
  tag:string
  district:string
  service:string
  hint:string
  center:Pt
  w:number
  d:number
  h:number
  facade:Pt
  yaw:number
  door:Pt
  footprint:Pt[]
  accent:number
}
function plan(id:string,tag:string,district:string,service:string,hint:string,
  center:Pt,w:number,d:number,bw:number,bd:number,yaw:number,accent:number,
  offset=0,front=bd/2,step=0,gap=1.54,h=4.85,roomX=center[0]):Venue{
  const c=cos(yaw),s=sin(yaw)
  const at=(x:number,z:number):Pt=>[center[0]+c*x+s*z,step,center[2]-s*x+c*z]
  const footprint=[at(-bw/2,-bd/2),at(bw/2,-bd/2),at(bw/2,bd/2),at(-bw/2,bd/2)]
  const door=at(offset,front+gap)
  // The alchemy annex has a short raised sill. Wait on the landing just
  // below it so the closed door leaves a full capsule of clearance.
  if(id==='alchemy')door[1]=0
  // The two south-facing landings meet the raised carriageway.
  if(id==='workshop'||id==='furniture')door[1]=.057
  return {id,tag,district,service,hint,center:[roomX,center[1],center[2]],w,d,h,facade:at(offset,front),yaw,
    door,footprint,accent}
}
const port='南埠旧街',west='西市长街',east='东岸水街'
const alchemy=-Math.atan2(2,3)
export const venues:Venue[]=[
  plan('clothes','锦云服装店',port,'试穿与选购','在试衣区试穿衣服，挑选今天出门的搭配。',
    [-107.953,88,27.413],14,12,8.727,8.487,0,0x28878e),
  plan('mart','校园便利店',west,'选购零食','西市后巷的便利店。到收银台挑选补给。',
    [-56.642,88,-139.557],14,12,11.544,10.053,0,0x1879ba),
  plan('workshop','南埠改装店',port,'改装载具','在升降机旁调整爱车，出门后可上路试驾。',
    [-104.151,88,47.913],18,14,10.024,9.839,PI,0xe07c29,0,4.9195,0,1.66),
  plan('dealer','南埠车行',port,'挑选试驾车型','到两侧展台看车，前往接待台选择心仪的座驾。',
    [-143.362,88,27.388],20,14,7.617,9.763,0,0x1c6f9c),
  plan('garage','南埠转运仓',port,'接同城快递单','在寄件台或分拣线旁挑选快递单，出门走进揽件区光圈，再取货配送。',
    [-96.242,106,27.279],30,24,8.744,9.921,0,0x155666,0,4.9605,0,1.54,4.2),
  plan('furniture','青瓷家具店',port,'选购家具','看看青瓷铺的家具陈列，到柜台选购休息室摆件。',
    [-143.832,106,45.962],16,14,6.943,5.796,PI,0x267761),
  plan('tea','春山茶楼',west,'入座玩桌游','走近茶桌，挑一局喜欢的桌游。',
    [-104.704,88,-122.6],16,14,14.873,8.91,-half,0x296c61,(14.873-.276)/8),
  plan('kitchen','西市点心房',west,'动手做点心','到备料台做一份热乎的小吃。',
    [-74.599,88,-79.885],14,12,12.445,10.182,half,0xb95233),
  plan('alchemy','百草炼丹房','研究所南埠','试炼丹方','从临水的正门进入，去炉边试试新配方。',
    [-100.798,88,116.998],14,12,8.19,8.15,alchemy,0x734a82,0,3.29,.188,1.54,5.9),
  plan('arcade','星光游戏厅','飞瀑北街','挑选街机','到发光的机台前选一局游戏。',
    [157.6,88,-94.12],16,14,12.5,10.12,0,0x594498,0,5.06,.151,1.384),
  plan('gym','银幕体育馆','银幕体育馆西门','挑选运动','从银幕体育馆西门进入综合球馆，门旁服务台可选运动。',
    [155.6,88,-61.48],36,26,23,15.26,-half,0x1e78b3,0,7.63,.151,1.384,11),
  plan('photo','星海照相馆',east,'查看相册','到相机前留影，或在柜台整理相册。',
    [184.511,88,56.936],14,12,18.41,12.297,0,0x675d99,0,6.1485,.151,1.384),
  plan('home','妃咲休息室',east,'布置休息室','靠近门边的书桌布置房间，累了可以在这里休息。',
    [159.464,88,56.631],14,12,13.121,11.13,0,0x8f4055,0,5.565,.151,1.384),
  plan('clinic','梅花园医务室','梅花园','接受治疗','在接待台或床边接受治疗，恢复全部生命值。',
    [-106,88,-48.75],16,14,4.8,7.8,half,0x207d78),
  // Keep the entire private floor clear of the protected pavilion bounds.
  plan('station','玄龙门执勤所','六和阁','查询执勤记录','沿六和阁外侧到执勤所，进门直走可在接待台查询记录。',
    [150.4,88,3.95],16,14,5.1,6.2,-half,0x823329,0,3.1,0,1.54,4.85,134.4),
  plan('impound','南埠车辆保管场',port,'办理取车','到保管场办公室柜台办理取车手续，车辆停在室外场地。',
    [-144.6,106,17.7],16,14,6.6,5.4,PI,0x24556a)
]
export const venueById=(id:string)=>venues.find(v=>v.id===id)
export const venueByTag=(tag:string)=>venues.find(v=>v.tag===tag)
export function venueAt(x:number,y:number,z:number){
  if(y<87.85||y>117)return
  return venues.find(v=>y>=v.center[1]-.15&&y<v.center[1]+v.h&&
    abs(x-v.center[0])<v.w/2&&abs(z-v.center[2])<v.d/2)
}
const registered=new WeakSet<City>()
export function registerVenues(city:City){
  if(registered.has(city))return
  registered.add(city)
  for(const v of venues)city.mark(v.tag,[...v.door],'室内')
}
export function venueDirectory(city:City){return registered.has(city)?venues:[]}
