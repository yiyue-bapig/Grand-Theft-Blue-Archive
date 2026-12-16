import {abs,angle,hypot,type Pt} from './math'

// All tools share a world-space pivot at the centre of their footprint.
// +Z in local space is the way through a gate, up a ramp or out of a start.
export const kit={
  start:'起点',gate:'计时点',end:'终点',ramp:'跳台',boost:'加速带',bounce:'弹跳垫',
  deck:'固定平台',platform:'浮动平台',target:'计分靶',barrier:'路障',mini:'敞篷小车',sedan:'轿车',
  carton:'纸箱',crate:'木箱',stool:'矮凳',chair:'靠背椅',table:'茶桌',luggage:'行李箱',
  basket:'竹果筐',orange:'蜜橘',pear:'青梨',bin:'回收桶',urn:'青花瓷罐',blossom:'花盆',
  hoop:'篮球架',basketball:'篮球',goal:'足球门',football:'足球',net:'排球网',volleyball:'排球'
}
export const vehicles={
  mini:'敞篷小车',sedan:'轿车',foot:'徒步',cycle:'自行车',boat:'游船',sports:'跑车',
  truck:'货车',suv:'越野车',taxi:'出租车',bus:'校巴',tow:'拖车',moto:'摩托车',electric:'电动车',
  cart:'购物车',food:'餐车',skate:'滑板',jetski:'水上摩托',surf:'水上滑板',row:'小木船'
}
export type Kind=keyof typeof kit
export type Vehicle=keyof typeof vehicles
export const kinds=Object.keys(kit) as Kind[]
export const watercraft=(v:Vehicle)=>v==='boat'||v==='jetski'||v==='surf'||v==='row'
export const car=(v:Vehicle)=>['mini','sedan','truck','suv','sports','taxi','bus','tow'].includes(v)
export const sports=(k:Kind)=>k==='hoop'?'basketball':k==='goal'?'football':k==='net'?'volleyball':null
export const deck=(k:Kind)=>k==='deck'||k==='platform'||k==='ramp'
export const trigger=(k:Kind)=>k==='ramp'||k==='boost'||k==='bounce'||k==='target'
export const parked=(k:Kind)=>k==='mini'||k==='sedan'
export const marker=(k:Kind)=>k==='start'||k==='gate'||k==='end'
export const movable=(k:Kind)=>!trigger(k)&&!marker(k)&&!parked(k)&&!deck(k)&&!sports(k)
export type Piece={kind:Kind,x:number,y:number,z:number,yaw:number}
export type Design={v:1,name:string,vehicle:Vehicle,items:Piece[]}
export const xyz=(p:Piece):Pt=>[p.x,p.y,p.z]
export const limit=96, maxTime=300000, fileLimit=96*1024
export function blank():Design{return {v:1,name:'我的校园赛道',vehicle:'mini',items:[]}}
export const round=(n:number)=>Math.round(n*100)/100
export function piece(kind:Kind,x:number,y:number,z:number,yaw:number):Piece{
  return {kind,x:round(x),y:round(y),z:round(z),yaw:Math.round(angle(yaw)*1e5)/1e5}
}
export function within(x:number,y:number,z:number){
  return Number.isFinite(x)&&Number.isFinite(y)&&Number.isFinite(z)&&abs(x)<=253&&abs(z)<=224&&
    x*x+z*z<=282*282&&y>=-3.11&&y<=72
}
export function nameOf(input:string){
  return Array.from(input.replace(/[\p{Cc}\p{Cf}<>/\\:*?"|]/gu,'').trim()).slice(0,24).join('')
}
export function check(items:Piece[]){
  if(items.length>limit)return '每张图最多放 96 件'
  let ramps=0,poles=0,gates=0,cars=0,props=0,start=0,end=0
  for(const {kind:k} of items){
    if(k==='start'&&++start>1||k==='end'&&++end>1)return '只允许一个起点和一个终点'
    if(k==='gate'&&++gates>24)return '最多放 24 个计时点'
    if(parked(k)&&++cars>4)return '最多停放 4 辆车'
    if(deck(k)&&++ramps>24)return '跳台和平台合计最多 24 个'
    if(sports(k)&&++poles>8)return '球架和球网合计最多 8 组'
    if(movable(k)&&++props>64)return '可搬物件最多 64 件'
  }
  return ''
}

// Rebuild just the documented fields. Neither imported JSON nor a damaged
// save can inject service names, DOM fragments, asset paths or extra options.
export function parseDesign(data:unknown):Design{
  const d=data as Partial<Design>
  if(!d||d.v!==1||typeof d.name!=='string'||d.name.length>96||typeof d.vehicle!=='string'||
    !Object.hasOwn(vehicles,d.vehicle)||!Array.isArray(d.items)||d.items.length>limit)throw Error('文件格式、载具或数量不符')
  const items=d.items.map(p=>{
    if(!p||typeof p.kind!=='string'||!Object.hasOwn(kit,p.kind)||!within(p.x,p.y,p.z)||
      !Number.isFinite(p.yaw)||abs(p.yaw)>3.142)throw Error('存在无效的物件或坐标')
    const a=piece(p.kind,p.x,p.y,p.z,p.yaw)
    if(!within(a.x,a.y,a.z))throw Error('物件超出地图范围')
    return a
  })
  const err=check(items)
  if(err)throw Error(err)
  return {v:1,name:nameOf(d.name)||blank().name,vehicle:d.vehicle,items}
}
export function signature(d:Design){
  const s=JSON.stringify([d.vehicle,d.items])
  let hash=2166136261
  for(let i=0;i<s.length;i++)hash=Math.imul(hash^s.charCodeAt(i),16777619)
  return (hash>>>0).toString(36)
}
export function course(d:Design){
  const start=d.items.find(p=>p.kind==='start'),end=d.items.find(p=>p.kind==='end')
  if(!start||!end)return '请在场地放置起点和终点'
  const points=d.items.filter(p=>p.kind==='gate').concat(end)
  let from=start
  for(const to of points){
    if(hypot(to.x-from.x,to.y-from.y,to.z-from.z)<4)
      return '相邻赛点请隔开至少 4 米'
    from=to
  }
  return {start,points}
}

// Snapshots are immutable. A drag, a clear or an import makes exactly one
// undo step, regardless of how many fixed-timestep previews happened.
export class History<T>{
  past:T[]=[]
  future:T[]=[]
  constructor(public now:T){}
  set(next:T){
    if(next===this.now)return
    this.past.push(this.now)
    if(this.past.length>40)this.past.shift()
    this.now=next
    this.future.length=0
  }
  step(redo=false){
    const next=(redo?this.future:this.past).pop()
    if(next===undefined)return false
    ;(redo?this.past:this.future).push(this.now)
    this.now=next
    return true
  }
}
