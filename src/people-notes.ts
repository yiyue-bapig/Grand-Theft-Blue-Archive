import type {Campus} from './campus-api'
import type {Pedestrian} from './streetlife'
import {clamp,max} from './math'

const names='许沈白俞乔顾江柳季唐韩徐温陆周方宋谢齐章魏秦苏程梁林叶童姚夏阮吴孟李邵陶'
const given='小满 初晴 春野 若溪 望舒 千夏 竹青 星遥 书宁 禾穗 微澜 如月 清芷 思绮 晚棠 予安 枝枝 青柠 悠然 梨花 飞羽 照雪 若桐 可欣 芙蓉 妙音 知雨 丹青 棠梨 奕可 秋岚 甜甜'.split(' ')
export const nick=(p:Pedestrian)=>{
  const id=p.serial
  return names[id*13%names.length]+given[(id*7+Math.floor(id/names.length))%given.length]
}
const characters=[
  ['活泼','足球','课后去踢两脚吧，我负责接球！','体育馆的球场空着就能玩。'],
  ['慢热','青梨','嗨，今天的风很舒服。','白虎公园靠湖有长椅，可以一起坐一会儿。'],
  ['摄影迷','雨伞','等一下，这里的光真好！','一起合影吧，拍照时还能移动镜头。'],
  ['爱逛街','蜜橘','要不要顺路去西市？','西市长街能买点心，晚上还会亮灯。'],
  ['行动派','篮球','来得正好，走一圈？','约场比赛吧，挑一条擅长的路线。'],
  ['爱小动物','花盆','嘘，别吵醒长椅上的猫。','遇见猫咪时向它挥挥手，看看耳朵和尾巴。'],
  ['细心','果茶','走累了吗？记得喝水哦。','先进便利店补给，再去南埠坐船吧。'],
  ['爱热闹','排球','今天人多，我们一起玩吧！','去职业大厅看看，可以接送同学上学。']
]
export const nature=(p:Pedestrian)=>(p.serial*5+Math.floor(p.serial/7))%characters.length
export const trait=(p:Pedestrian)=>characters[nature(p)]
export const role=(p:Pedestrian)=>p.role?({guard:'值守',merchant:'店员',clerk:'接待',exercise:'晨练',classmate:'在校生',visitor:'散步'})[p.role]:
  p.identity==='reader'?'阅读':p.identity==='dock'?'码头员工':'同学'
export const closeness=(points:number)=>points>=70?'挚友':points>=32?'好友':points>=12?'熟人':points?'初识':'未结识'
type Entry={id:number,bond:number,met:number,photos:number,visits:number,last:string,zone:string,gift:string}
const str=(s:unknown,n=20)=>typeof s==='string'?s.slice(0,n):''
const num=(n:number,limit=9999)=>Number.isFinite(n)?clamp(Math.floor(n),0,limit):0
export class Notebook{
  private entries=new Map<number,Entry>()
  private cooldown=new Map<string,number>()
  constructor(private h:Campus){
    const saved=h.read<Entry[]>('contacts',[])
    if(Array.isArray(saved))for(const a of saved){
      if(!a||!Number.isInteger(a.id)||!this.find(a.id))continue
      this.entries.set(a.id,{id:a.id,bond:num(a.bond,100),met:num(a.met),photos:num(a.photos),
        visits:num(a.visits),last:str(a.last),zone:str(a.zone),gift:str(a.gift)})
    }
  }
  find(id:number){
    const p=this.h.g.life.residents[id]
    if(p&&!p.guest&&!p.leaving)return p
  }
  contacts(){
    return [...this.entries.values()].sort((a,b)=>b.bond-a.bond||b.visits-a.visits||b.met-a.met).map(a=>this.find(a.id)!)
  }
  read(p:Pedestrian){return this.entries.get(p.serial)}
  remaining(p:Pedestrian,what:string){
    return Math.ceil(max(0,(this.cooldown.get(p.serial+'/'+what)??-1)-this.h.time))
  }
  mark(p:Pedestrian,what:string,change:number,gift='',delay=14){
    if(p.guest||p.leaving)return
    const id=p.serial,time=this.h.time,token=id+'/'+what
    if((this.cooldown.get(token)??-1)>time)return
    this.cooldown.set(token,time+delay)
    const entry=this.read(p)??{id,bond:0,met:0,photos:0,visits:0,last:'',zone:'',gift:''}
    if(gift)entry.gift=gift
    if(what==='合影')entry.photos++
    if(what==='同行')entry.visits++
    if(what==='问候')entry.met++
    entry.met=max(1,entry.met)
    entry.last=what;entry.zone=this.h.zone
    entry.bond=num(entry.bond+change,100)
    this.entries.set(id,entry)
    this.h.save('contacts',[...this.entries.values()])
  }
  greeting(p:Pedestrian,answer:string){
    if(p.guest||p.leaving)return answer
    const a=this.read(p)
    let reply=answer
    if(!p.onDuty){
      if(a?.gift&&a.last==='赠礼')reply='上次的'+a.gift+'，谢谢你！'
      else if(a?.last==='合影')reply='下次再拍一张吧！'
      else if(a?.last==='道歉')reply='别放在心上，我们和好啦。'
      else if(a?.last==='传球')reply='你的传球越来越准了！'
      else if(a?.visits&&a.zone&&a.zone!==this.h.zone)reply='上回一起去'+a.zone+'，玩得真开心！'
      else if(a&&a.bond>=12)reply='又遇到你啦，今天也一起走吗？'
      else if(!a||a.met%2===0)reply=trait(p)[2]
    }
    this.mark(p,'问候',2,'',20)
    return nick(p)+'　'+reply
  }
  line(p:Pedestrian){
    const a=this.read(p)
    return role(p)+' · '+trait(p)[0]+' · '+closeness(a?.bond??0)+' '+(a?.bond??0)+'/100'
  }
}
