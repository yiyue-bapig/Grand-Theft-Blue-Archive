import type {Campus} from './campus-api'
import type {Vector3} from 'three'
import {clamp} from './math'
import {openTask} from './task-rules'

export const licenses=['road','slalom','rally'] as const
export const assets=['garage','shop','lot','pier'] as const
export const areas=['白虎公园','玄武商会','西市长街','飞瀑水巷','六和阁','梅花园','研究所与南埠','竹林','茶园']
export const ranks=['初来乍到','熟面孔','街坊好友','街区名人','校园之星']
export const thresholds=[0,10,35,75,150]
export const rank=(points:number)=>thresholds.filter(n=>points>=n).length-1
export type Asset=typeof assets[number]
export type License=typeof licenses[number]
export type Result={name:string,value:number,when:number,detail:string}
type Board={id:string,title:string,rows:Result[]}
export type Save={
  v:1,name:string,title:string,xp:number,rep:number[],peak:number[],licenses:License[],assets:Asset[],
  bank:number[],clock:number[],parked:string[],finds:string[],discoveries:string[],boards:Board[]
}
const max=9999999
const integer=(n:unknown,cap=max)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>0?Math.min(n,cap):0
const clean=(s:unknown,n:number)=>typeof s!=='string'?'':Array.from(s.slice(0,n*4)
  .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff<>]/g,'')
  .trim().replace(/\s+/g,' ')).slice(0,n).join('')
const key=(s:unknown):s is string=>typeof s==='string'&&s.length>0&&s.length<=80&&clean(s,80)===s
const unique=(a:unknown,n:number)=>Array.isArray(a)?Array.from(new Set(a.slice(0,n).filter(key))):[]
const list=<T extends string>(a:unknown,keys:readonly T[])=>keys.filter(k=>Array.isArray(a)&&a.includes(k))
const counts=(a:unknown,n:number,limit:number)=>Array.from({length:n},(_,i)=>integer(Array.isArray(a)?a[i]:0,limit))
const sort=(a:Result,b:Result)=>b.value-a.value||a.when-b.when
const best=10,history=144
export const arcades:Record<string,string>={
  pin:'流星弹珠台',brick:'云海击砖',pairs:'青瓷连对',five:'茶席连珠'
}
export const capacity=12
export function restore(raw:unknown,finds:string[]):Save{
  const a=raw&&typeof raw==='object'&&(raw as Save).v===1?raw as Save:{} as Save
  const boards:Board[]=[],rep=counts(a.rep,9,999),peak=counts(a.peak,9,999)
  for(let i=0;i<9;i++)peak[i]=Math.max(rep[i],peak[i])
  if(Array.isArray(a.boards))for(const b of a.boards.slice(0,history)){
    if(!key(b?.id)||!Array.isArray(b.rows)||boards.some(f=>f.id===b.id))continue
    const title=clean(b.title,24),rows:Result[]=[]
    if(!title)continue
    for(const r of b.rows.slice(0,best)){
      const name=clean(r?.name,12),value=integer(r?.value,999999999)
      if(name&&value)rows.push({name,value,when:integer(r.when,8640000000000000),detail:clean(r.detail,40)})
    }
    if(rows.length)boards.push({id:b.id,title,rows:rows.sort(sort)})
  }
  const saved=list(a.assets,assets),bank=counts(a.bank,4,capacity),clock=counts(a.clock,4,600)
  assets.forEach((id,i)=>{if(!saved.includes(id))bank[i]=clock[i]=0})
  return {v:1,name:clean(a.name,12)||'漫游同学',title:clean(a.title,20),xp:integer(a.xp),rep,peak,
    licenses:list(a.licenses,licenses),assets:saved,bank,clock,parked:unique(a.parked,32),
    finds:list(a.finds,finds),discoveries:unique(a.discoveries,256),boards}
}

export class Book{
  readonly data:Save
  private warned=false
  private quiet=0
  private penalty=0
  private fresh=false
  constructor(readonly h:Campus,readonly finds:string[]){
    const raw=h.read<Save|null>('progress',null)
    this.data=restore(raw,finds)
    this.fresh=!raw
  }
  // The former records page contains only personal bests. Seed those once
  // with a distinct label and never mint XP or a second wallet reward.
  seed(){
    if(!this.fresh)return
    this.fresh=false
    const old=this.h.call<Record<string,{title:string,score:number}>>('records')??{}
    for(const [id,row] of Object.entries(old).slice(0,history)){
      if(!row?.title||!Number.isFinite(row.score)||row.score<=0)continue
      this.insert(id,row.title,row.score,'旧档最佳','往届成绩',0)
    }
    const games=this.h.read<Record<string,{score:number}>>('pastimes',{})
    for(const [id,name] of Object.entries(arcades)){
      const score=games?.[id]?.score
      if(Number.isFinite(score)&&score>0)this.insert('pastimes:'+id,name,score,'旧档最佳','往届成绩',0)
    }
    if(this.data.boards.length)this.save()
  }
  save(){
    const ok=this.h.save('progress',this.data)
    if(!ok&&!this.warned)this.h.say('本机未能保存成长记录，请检查存储空间。')
    this.warned=!ok
    return ok
  }
  rename(text:string){
    const name=clean(text,12)
    if(!name)return false
    this.data.name=name
    this.save()
    return true
  }
  get level(){return 1+Math.floor(Math.sqrt(this.data.xp/50))}
  get title(){return this.titles().find(a=>a.id===this.data.title&&a.got)?.name??''}
  titles(){
    const a=this.data
    const title=(id:string,name:string,need:string,got:boolean)=>({id,name,need,got})
    return [
      title('roam','漫游新生','开始漫游',true),
      title('guest','九区熟客','九个地区都达到一级声望',a.peak.every(n=>n>=10)),
      title('driver','见习车手','通过任意一项驾考',a.licenses.length>0),
      title('ace','全能车手','集齐三张驾驶执照',a.licenses.length===3),
      title('keeper','掌柜同学','拥有任意两处资产',a.assets.length>=2),
      title('host','山海实业家','持有全部四处资产',a.assets.length===4),
      title('hunter','寻宝达人','找到六件校园珍藏',a.finds.length>=6),
      title('atlas','山海典藏家','收齐全部校园珍藏',a.finds.length===this.finds.length),
      title('star','校园风云儿','成长等级达到五级',this.level>=5),
      ...areas.map((place,i)=>title('local'+i,place+'之星','当地声望曾达四级',a.peak[i]>=150))
    ]
  }
  unlock(id:string){
    const a=this.data
    if(id==='garage:paint')return a.licenses.length>0||a.peak.some(n=>n>=35)
    if(id==='garage:elite')return a.licenses.length===3
    if(id==='garage:owned')return a.assets.includes('garage')
    if(typeof id!=='string')return false
    return a.assets.some(k=>id==='asset:'+k)||a.licenses.some(k=>id==='license:'+k)||
      id.startsWith('title:')&&this.titles().some(t=>id==='title:'+t.id&&t.got)
  }
  profile(){
    const a=this.data
    return {name:a.name,title:this.title,xp:a.xp,level:this.level,assets:a.assets.slice(),licenses:a.licenses.slice(),
      rep:a.rep.slice(),finds:a.finds.slice(),bank:a.bank.slice(),discoveries:a.discoveries.length}
  }
  region(p:Vector3=this.h.pos){
    if(p.z>7&&p.x< -77&&p.z<140)return 6
    if(p.x>=115&&p.z> -75)return 4
    if(p.x>=92&&p.z<=-75)return 3
    if(p.x< -126&&p.z< -50)return 8
    if(p.x< -25&&p.z< -69&&p.x>=-126)return 2
    if(p.z>=74&&p.x>=-76&&p.x<115)return 7
    if(p.x>=-74&&p.x<=69&&p.z>=-57&&p.z<=73)return 0
    let id=0,nearest=Infinity
    for(const [i,spot] of this.h.g.city.spots.entries()){
      const d=(p.x-spot.pos[0])**2+(p.z-spot.pos[2])**2
      if(d<nearest){nearest=d;id=i}
    }
    return id
  }
  district(index=this.region()){
    const points=this.data.rep[index]
    return {index,name:areas[index],points,level:rank(points)}
  }
  private notice(label:string,detail:string){
    if(this.h.time<this.quiet)return
    this.quiet=this.h.time+4
    this.h.call('action:notice',label,detail)
  }
  reputation(change:number,index=this.region()){
    const a=this.data,old=a.rep[index],was=rank(old)
    a.rep[index]=clamp(old+change,0,999)
    a.peak[index]=Math.max(a.peak[index],a.rep[index])
    const next=rank(a.rep[index])
    if(next>was)this.notice(areas[index]+' · '+ranks[next],next>=2?'当地活动可获额外校园券':'地区声望提升')
    else if(change<0&&old>0)this.notice(areas[index]+' · 声望下降','减少 '+(old-a.rep[index])+' 点，完成当地活动可恢复')
  }
  damage(power:number,player:boolean,p?:Vector3,kind=''){
    if(!player||!(power>=.72)||this.h.time<this.penalty)return
    // Open jobs retain damage to public fixtures. Cargo and mission props are exempt.
    if(!this.h.free&&(!openTask(this.h.task?.id)||!/^(pole|stand|dining|glass|hanging|fence|hydrant|tile|sign)$/.test(kind)))return
    this.penalty=this.h.time+12
    const i=this.region(p)
    if(this.data.rep[i]){this.reputation(-2,i);this.save()}
  }
  grow(xp:number,local:number){
    const before=this.level
    this.data.xp=Math.min(max,this.data.xp+xp)
    this.reputation(local)
    if(this.level>before)this.notice('成长等级 '+this.level,'本次获得 '+xp+' 点经验')
  }
  discover(id:string){
    const a=this.data.discoveries
    if(!key(id)||a.includes(id)||a.length>=256)return false
    a.push(id)
    this.grow(15,5)
    this.save()
    return true
  }
  private insert(id:string,label:string,score:number,info:string,name=this.data.name,when=Date.now()){
    const title=clean(label,24),value=integer(Math.round(score),999999999)
    if(!key(id)||!title||!value)return false
    const boards=this.data.boards,i=boards.findIndex(b=>b.id===id)
    const board=i<0?{id,title,rows:[]} as Board:boards.splice(i,1)[0]
    board.title=title
    board.rows.push({name,value,when,detail:clean(info,40)})
    board.rows.sort(sort)
    if(board.rows.length>best)board.rows.length=best
    boards.unshift(board)
    if(boards.length>history)boards.length=history
    return true
  }
  award(id:string,title:string,value:number,detail='',xp=10,rep=3){
    if(!Number.isFinite(value)||!this.insert(id,title,value,detail))return false
    this.grow(xp,rep)
    this.save()
    return true
  }
}
