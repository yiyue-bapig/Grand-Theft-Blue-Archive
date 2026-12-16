import type {City} from './city'
import type {Vector3} from 'three'
import {Circuit,lanePoint} from './motors-roads'
import {abs,cos,hypot,sin,vec,type XZ} from './math'
import {WATER} from './render'

export const catalog=[
  ['sprint','地下飙车','西市北街','与两位学生车手同场竞速，沿西岭依次穿门。冲线名次决定星级。',76],
  ['chase','高速追逐','六和阁外环','在追逐中驶过六道蓝门，再坚持到倒计时结束。遇到拦停挑战结束。',86],
  ['gold','黄金运输车','东岸大道','跟上金色运输车，沿途回收滑落的金箱。至少带三箱抵达接收点。',96],
  ['drop','空投争夺','莲池北桥','三批补给沿桥落地。抢在同学之前靠近并按互动键，拿到两箱就能赢。',68],
  ['storm','极端天气','公园东桥','风暴来临，接上两位等候的同学，带她们一起到南侧避风点。',113],
  ['blackout','全城停电','西市长街','天亮前找到四处应急灯。等指示灯变绿，按互动键依次点亮，让长街恢复照明。',102],
  ['crash','连环交通事故','山海大道','路上有三辆抛锚车。将散落的货箱搬到路边，再逐辆协助复位。',112],
  ['wave','水上狂飙','南埠外港','和快艇绕过外港浮标，按顺序穿门。冲过带金星的门时尽量保持高速。',86],
  ['beast','暴走机械兽','公园西桥','追踪失控的机巧狮。它停步且灯环变绿时，靠近安抚三次。驾驶时也能鸣笛回应。',94],
  ['crown','移动车王','东岸环路','先跟紧皇冠车取得挑战资格，再从旁超越。保持领先到计量条满。',83]
] as const
export type Kind=typeof catalog[number][0]
export type Spec=typeof catalog[number]
export const taskId=(id:Kind)=>'incidents:'+id
export interface Mark {pos:Vector3;yaw:number;m:number}
export type Plan={spec:Spec;id:Kind;at:Vector3;track?:Circuit;origin:number;yaw:number;gates:Mark[]}
const routes=new WeakMap<City,Map<Kind,Plan>>()
export function ground(city:City,x:number,z:number,h=0){
  return city.space.ground(x,z,h+.42,undefined,false).height
}
export const flat=(p:Vector3,q:Vector3)=>hypot(p.x-q.x,p.z-q.z)
export const near=(p:Vector3,q:Vector3,r:number)=>abs(p.y-q.y)<1.48&&flat(p,q)<=r
export function crossed(from:Vector3,p:Vector3,q:Mark,r:number){
  // A valid gate has a forward crossing on the same floor and a continuous
  // movement segment. Arriving by a map jump never completes a race.
  const dx=p.x-from.x,dz=p.z-from.z,s=sin(q.yaw),c=cos(q.yaw)
  const gain=dx*s+dz*c
  if(gain<=.002||dx*dx+dz*dz>9||abs(p.y-q.pos.y)>1.56)return false
  const x=from.x-q.pos.x,z=from.z-q.pos.z,d=x*s+z*c
  if(d>.001||d+gain<0)return false
  const t=-d/gain
  return abs((x+dx*t)*c-(z+dz*t)*s)<r
}

// Markers and actors sample the identical curve in world metres. The outer
// harbour uses a dedicated loop clear of the new floating docks.
export function plan(city:City,spec:Spec):Plan{
  const id=spec[0]
  let cache=routes.get(city)
  if(!cache){cache=new Map();routes.set(city,cache)}
  const existing=cache.get(id)
  if(existing)return existing
  const route:Plan={spec,id,at:vec(),origin:0,yaw:0,gates:[]}
  const walk=(at:XZ,points:XZ[])=>{
    route.at.set(at[0],ground(city,...at),at[1])
    for(const [x,z] of points)route.gates.push({pos:vec(x,ground(city,x,z),z),yaw:0,m:0})
  }
  const lap=(path:Circuit,m:number,marks:number[],water=false)=>{
    route.track=path;route.origin=m
    const a=path.at(m,1,water?0:-1.62,lanePoint())
    route.at.set(a.x,water?WATER:ground(city,a.x,a.z),a.z)
    route.yaw=a.yaw
    for(const n of marks){
      path.at(m+n,1,0,a)
      route.gates.push({pos:vec(a.x,water?WATER:ground(city,a.x,a.z),a.z),yaw:a.yaw,m:n})
    }
  }
  const ring=(i:number)=>new Circuit(city.roads.filter(r=>r.loop)[i].points)
  switch(id){
    case 'sprint':lap(ring(0),26,[23,48,70,86,98,110,128,151,178,204,231,257]);break
    case 'chase':lap(ring(1),265,[30,68,96,121,158,198]);break
    case 'gold':lap(ring(1),72,[27,62,98,138,174]);break
    case 'crown':lap(ring(1),157,[42,81,127,165]);break
    case 'wave':{
      const path=new Circuit([[-127,144],[-98,145],[-83,153],[-85,167],[-106,184],[-133,177],[-151,163],[-146,149]])
      lap(path,0,Array.from({length:11},(_,i)=>path.length*(i+1)/11),true)
      break
    }
    case 'drop':walk([0,-40],[[0,-31],[0,-12],[0,10]]);break
    case 'storm':walk([5,-34],[[21,-34],[34,-20],[34,10]]);break
    case 'blackout':walk([-99,-106.5],[[-92,-106.5],[-79,-106.5],[-66,-106.5],[-48,-106.5]]);break
    case 'crash':walk([-52,-58.5],[[-35,-58.5],[-28,-59],[-24,-59]]);break
    case 'beast':{
      const path=new Circuit([[-34,-14],[-34,18],[-31,31],[-19,34],[0,34],[19,34],[33,31],[34,18],
        [34,-18],[31,-31],[18,-34],[0,-34],[-18,-34],[-31,-31],[-34,-24]])
      lap(path,0,[])
      route.at.set(-34,ground(city,-34,-14),-14)
      route.origin=path.nearest(route.at)
      break
    }
  }
  cache.set(id,route)
  return route
}
