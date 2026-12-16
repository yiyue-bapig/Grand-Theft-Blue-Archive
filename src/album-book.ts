import type {Campus} from './campus-api'
import {weatherNames} from './climate-presets'
import {min,max} from './math'

// All ids are existing campus camera positions. Scoring uses the lens and
// the subject coordinates, never a readback of the player's photo.
export const frames=[
  ['白虎石屏','白虎公园','对准北侧石屏上的白虎。'],
  ['玄武商会门楼','商会外街','站在北桥尽头，取景框正中留给门楼。'],
  ['西市长街','西市长街','朝红檐招牌看，稍稍抬高镜头。'],
  ['北岸飞瀑','飞瀑水巷','从北街向河谷望去，找上方的白色水流。'],
  ['六和阁前环路','六和阁','在桥北的弯道上向东南看。'],
  ['幼稚园操场','梅花园主楼','站在操场上，面向主楼屋脊。'],
  ['研究所临水门','炼丹术研究所','从码头一侧望向临水门。'],
  ['昆仑山入口','竹林','顺石板路朝东看，对准竹林牌楼。'],
  ['西坡春茶','茶园','从西岭石径向下俯看茶垄。'],
  ['晨光入院','玄武商会','清晨拍摄，中庭轴线穿过大殿。'],
  ['灯市套圈','西市夜摊','夜间对准摊位上方的灯串。'],
  ['听荷水榭','莲池东桥','雨中拍摄，中央留给水榭。']
] as const
export const condition=(i:number)=>i===9?'清晨 5–9 时':i===10?'夜间 18–24 时':i===11?'小雨或大雨':'全天'
export const available=(i:number,hour:number,sky:number)=>
  i===9?hour>=5&&hour<9:i===10?hour>=18:i===11?sky===2||sky===5:true
export const period=(hour:number)=>hour<5||hour>=19?3:hour<9?0:hour<17?1:2
export const periods=['清晨','白昼','夕照','夜间']
export const clock=(hour:number)=>{
  const minute=Math.floor(hour*60)
  return String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0')
}
export interface Note{
  id:number;title:string;hour:number;sky:number;day:number;star:boolean;score:number;thumb?:string
}
export interface Progress{
  shots:number;weather:number;times:number;studio:number;best:number[];claims:string[];run:number;longest:number
}
export type Entry={title:string;count:number;stars:number;score:number}
export const limit=24
const imageMax=16000,totalMax=256000
const bookKey='album-notes',progressKey='album-progress',optionsKey='album-switch'
const integer=(v:unknown,cap=9999999)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0?min(cap,v):0
export const bytes=(notes:Note[])=>notes.reduce((n,x)=>n+(x.thumb?.length??0),0)
const validPhoto=(url:unknown):url is string=>typeof url==='string'&&url.length<=imageMax&&
  /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]{36,}={0,2}$/.test(url)
export function cleanNotes(raw:unknown){
  const notes:Note[]=[]
  let size=0
  if(Array.isArray(raw))for(const n of raw.slice(0,limit)){
    if(!n||typeof n.title!=='string'||!n.title||!Number.isFinite(n.hour)||n.hour<0||n.hour>=24||
       !Number.isInteger(n.sky)||n.sky<0||n.sky>=weatherNames.length||
       !Number.isSafeInteger(n.day)||n.day<0||n.day>8e15||
       !Number.isSafeInteger(n.id)||n.id<=0||notes.some(r=>r.id===n.id))continue
    const note:Note={id:n.id,title:n.title.slice(0,36),day:n.day,hour:n.hour,sky:n.sky,star:n.star===true,score:integer(n.score,100)}
    if(validPhoto(n.thumb)&&size+n.thumb.length<=totalMax){
      size+=n.thumb.length;note.thumb=n.thumb
    }
    notes.push(note)
  }
  return notes
}

// Invoked synchronously only by the explicit free-photography shutter,
// after the renderer has drawn the requested picture. No background capture.
function thumbnail(canvas:HTMLCanvasElement){
  try{
    if(!(canvas.width>0&&canvas.height>0))return
    const tile=document.createElement('canvas')
    const scale=min(1,232/canvas.width,148/canvas.height)
    tile.width=max(1,Math.floor(canvas.width*scale))
    tile.height=max(1,Math.floor(canvas.height*scale))
    const ctx=tile.getContext('2d',{alpha:false})
    if(!ctx)return
    ctx.drawImage(canvas,0,0,tile.width,tile.height)
    for(const quality of [.66,.44]){
      const url=tile.toDataURL('image/jpeg',quality)
      if(validPhoto(url))return url
    }
  }catch{/* A missing context or a denied canvas must not abort the original save. */}
}
export class Album {
  readonly stat:Progress
  enabled=false
  private shelf?:Note[]
  constructor(private h:Campus){
    const raw=h.read<Partial<Progress>>(progressKey,{})??{}
    this.enabled=h.read<boolean>(optionsKey,false)===true
    const run=integer(raw.run)
    this.stat={
      shots:integer(raw.shots),weather:integer(raw.weather,511),times:integer(raw.times,15),
      studio:integer(raw.studio),best:frames.map((_,i)=>integer(raw.best?.[i],100)),
      claims:Array.isArray(raw.claims)?Array.from(new Set(raw.claims.slice(0,80).filter(k=>typeof k==='string'&&/^[a-z0-9-]{1,28}$/.test(k)))):[],
      run,longest:max(run,integer(raw.longest))
    }
  }
  get notes(){return this.shelf??=cleanNotes(this.h.read(bookKey,[]))}
  private save(){return this.h.save(progressKey,this.stat)}
  switch(){
    if(!this.h.save(optionsKey,!this.enabled))return false
    this.enabled=!this.enabled
    return true
  }
  change(next:Note[]){
    if(!this.h.save(bookKey,next))return false
    this.shelf=next
    return true
  }
  mark(id:number){return this.change(this.notes.map(n=>n.id===id?{...n,star:!n.star}:n))}
  award(stars:number){
    const p=this.stat
    p.run=stars>0?min(9999999,p.run+1):0
    p.longest=max(p.longest,p.run)
    this.save()
  }
  record(canvas:HTMLCanvasElement,title:string,index:number,score:number,studio:boolean){
    const {h,stat:p}=this,{hour}=h.g.studio,sky=h.g.climate.mode
    p.shots=min(9999999,p.shots+1)
    if(studio)p.studio=min(p.studio+1,9999999)
    p.weather|=1<<sky;p.times|=1<<period(hour)
    if(index>=0)p.best[index]=max(p.best[index],score)
    const saved=this.save()
    const kept=this.notes.slice()
    if(kept.length>=limit){
      let n=kept.length-1
      while(n>=0&&kept[n].star)n--
      if(n<0)return '手账已全收藏，请先腾出一页'
      kept.splice(n,1)
    }
    const day=Date.now()
    const note:Note={title:title.slice(0,36),hour,day,sky,star:false,id:max(day,(kept[0]?.id??0)+1),score}
    kept.unshift(note)
    if(this.enabled&&canvas){
      const image=thumbnail(canvas)
      if(image&&bytes(kept)+image.length<=totalMax)note.thumb=image
    }
    if(!this.change(kept)){
      if(!note.thumb)return '本机存储空间不足，手账未保存'
      delete note.thumb
      if(!this.change(kept))return '本机存储空间不足，手账未保存'
    }
    if(!saved)return '成就进度仅本次有效，本机空间不足'
    return this.enabled&&!note.thumb?'已存文字记录，缩略图空间不足或不可用':''
  }
  claim(key:string,records:Record<string,Entry>){
    const a=summary(this.stat,records).medals.find(m=>m.key===key)
    if(!a||a.current<a.goal||this.stat.claims.includes(key))return '未解锁或已经领取'
    if(this.h.tickets>999-a.prize)return '校园券快满了，先花掉几张再来领取'
    // Persist the claim before paying. Repeated clicks and stale pages are
    // checked against live progress and cannot award the same medal twice.
    this.stat.claims.push(key)
    if(!this.save()){
      this.stat.claims.pop()
      return '请先清理本机存储空间，奖励仍可领取'
    }
    const n=this.h.earn(a.prize)
    if(!n){this.stat.claims.pop();this.save();return '校园券已满，稍后再领'}
    return a.name+' · +'+n+' 校园券'
  }
}
export const groups:Record<string,string>={
  events:'街头见闻',races:'校园车赛',challenge:'实景挑战',careers:'职业委托',sports:'校园运动',
  festival:'四时灯会',explore:'校园探索',kitchen:'百味铺',editor:'自建挑战',arcade:'街机',waters:'水域活动'
}
export function summary(p:Progress,records:Record<string,Entry>){
  const kinds=new Map<string,{name:string;count:number;stars:number;types:number}>()
  let visits=0,stars=0,types=0,perfect=0
  const titles:Entry[]=[]
  for(const [key,entry] of Object.entries(records)){
    if(!entry||!entry.count||!entry.stars||!entry.title)continue
    const id=key.split(':',1)[0]
    const name=Object.hasOwn(groups,id)?groups[id]:'其他活动'
    const kind=kinds.get(name)??{name,count:0,stars:0,types:0}
    kind.count+=entry.count;kind.stars+=entry.stars;kind.types++
    kinds.set(name,kind)
    visits+=entry.count;stars+=entry.stars;types++
    if(entry.stars===3)perfect++
    titles.push(entry)
  }
  const distinct=(group:string)=>kinds.get(groups[group])?.types??0
  const bits=(n:number)=>n.toString(2).split('1').length-1
  const locations=p.best.filter(Boolean).length,conditions=bits(p.weather),moments=bits(p.times)
  const medals:{key:string;name:string;hint:string;current:number;goal:number;prize:number}[]=[]
  function add(key:string,name:string,hint:string,current:number,goal=1,prize=2){
    medals.push({key,name,hint,current,goal,prize})
  }
  add('shutter','第一张照片','在自由摄影中亲自按一次快门',p.shots)
  add('studio','星海留影','在星海照相馆内拍照',p.studio)
  add('frames','四方取景','收集 4 处不同的摄影印章',locations,4,3)
  add('atlas','校园图鉴','集齐全部摄影印章',locations,frames.length,6)
  add('precise','眼力出众','在 3 处机位拍出 90 分以上的构图',p.best.filter(n=>n>=90).length,3,4)
  add('sky','变幻的天空','拍下 5 种不同天气',conditions,5,3)
  add('dusk','从晨光到星夜','在清晨、白昼、夕照、夜间各拍一张',moments,4,3)
  add('first','第一次尝试','完成一次校园活动',visits)
  add('several','多面手','完成 10 种不同的校园活动',types,10,4)
  add('thirty','常来常往','累计完成 30 次校园活动',visits,30,5)
  add('streak','一鼓作气','连续 5 次结算取得星级',p.longest,5,3)
  add('perfect','满星手册','在 5 种不同的活动中拿到三星',perfect,5,5)
  add('city','街头熟客','体验并完成 5 种街头活动',distinct('events'),5,3)
  add('allcity','好邻居','完成全部 20 种街头活动',distinct('events'),20,6)
  add('jobs','校园百业','完成 6 类职业委托',distinct('careers'),6,4)
  add('race','赛道新秀','完成 3 场不同的校园车赛',distinct('races'),3,3)
  add('trails','寻路人','完成 3 种校园探索',distinct('explore'),3,3)
  add('sport','操场常客','完成 2 种校园运动',distinct('sports'),2,3)
  add('fair','赶集去','完成 2 种节庆活动',distinct('festival'),2,3)
  add('trial','身手不凡','完成 3 种实景挑战',distinct('challenge'),3,3)
  return {medals,visits,stars,types,perfect,kinds,titles,locations,conditions,moments}
}
