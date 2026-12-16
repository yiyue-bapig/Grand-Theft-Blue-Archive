import type {Vector3} from 'three'
import type {City} from './city'
import type {Duty,Service} from './streetlife-activities'
import {abs,clamp,damp,max,min,sin,smooth,vec} from './math'
import type {Reaction} from './streetlife-scuffle'
import type {WorldMode} from './options'
import {exposed} from './climate-surfaces'

export type StreetMode=WorldMode
export type Identity=Duty|'student'|'reader'|'dock'|'driver'
export type District='market'|'school'|'park'|'street'
export type Slot='quiet'|'drill'|'class'|'lunch'|'shopping'|'home'|'evening'
export interface Schedule {
  slot:Slot
  label:string
  speed:number
  rest:number
  attendance:Record<District,number>
}
const slot=(slot:Slot,label:string,speed:number,rest:number,market:number,school:number,park:number,street:number):Schedule=>
  ({slot,label,speed,rest,attendance:{market,school,park,street}})
const hours=[
  slot('quiet','深夜值班',.94,.85,.45,.2,.39,.43),
  slot('drill','晨练',1.08,.83,.64,.77,1,.83),
  slot('class','上课与营业',1.11,.89,.92,1,.77,.91),
  slot('lunch','午餐与小憩',.88,1.56,1,.95,1,.89),
  slot('shopping','散步与购物',1,1,1,1,1,1),
  slot('home','结伴放学',1.04,.92,.96,1,1,.98),
  slot('evening','夜市',.91,1.21,1,.3,.66,.71)
]
export const schedule=(hour:number)=>hours[hour<6?0:hour<9?1:hour<12?2:hour<14?3:hour<17?4:hour<20?5:6]
export function neighborhood({x,z}:Vector3):District{
  if(z< -69&&x> -116&&x<30)return 'market'
  if(z<8&&z> -47&&x> -146&&x< -92)return 'school'
  if(abs(z)<56&&abs(x)<56)return 'park'
  return 'street'
}

export function reply(person:Identity,service:Service|undefined,again:boolean,day:Schedule,rain:number){
  if(person==='guard')return again?'护卫点头致意':'护卫扶了扶耳麦，向你点头'
  if(person==='clerk')return '接待员向你示意，登记处在这里'
  if(person==='merchant'){
    if(again)return '掌柜又向你招了招手'
    switch(service){
      case 'tea':return '茶铺店员端起了茶壶'
      case 'noodles':return '面馆掌柜邀你进店歇歇'
      case 'buns':return '包子刚出笼，趁热吃呀！'
      case 'bakery':case 'sweets':return '店员笑着指了指点心'
      default:return '掌柜笑着招呼你'
    }
  }
  if(person==='reader')return '长椅上的同学抬头向你微笑'
  if(person==='exercise')return '晨练的同学向你点了点头'
  if(person==='dock'||person==='driver')return '路人向你挥手致意'
  if(again)return '又见面啦！'
  if(rain>.24)return '雨天路滑，慢点走！'
  if(day.slot==='drill')return '早上好！'
  if(day.slot==='home')return '放学啦，明天见！'
  if(day.slot==='evening')return '晚上好，要去逛夜市吗？'
  return '同学笑着向你挥了挥手'
}

function blend(base:number|undefined,target:number,dt:number,rate=9){
  const v=damp(base??0,target,rate,dt)
  return v<.002?0:v
}

// Small, local memories decay in simulation time. A greeting can interrupt a
// conversation, but will not erase a recent fright or restart every frame.
export class Memory {
  friendly=0
  wary=0
  parted=false
  concern=0
  replyIn=0
  replying=0
  watch=0
  readonly focus=vec()
  rest=0
  nextTalk=0
  alarm=0
  observe(at:Vector3,seconds:number){
    this.watch=seconds
    this.focus.copy(at)
    this.concern=max(this.concern,seconds+.6)
    this.replying=0
  }
  alarmed(player:boolean,at:Vector3,seconds:number){
    this.observe(at,seconds)
    this.alarm=max(this.alarm,seconds+.6)
    if(player)this.remember(12.5)
  }
  remember(seconds:number){
    this.friendly=0
    this.wary=max(this.wary,seconds)
    this.parted=false
  }
  greet(delay:number){
    this.replyIn=delay
    this.replying=delay+1.62
    this.watch=0
    this.friendly=24
    this.rest=2.3
  }
  tick(dt:number){
    this.friendly=max(0,this.friendly-dt)
    this.wary=max(0,this.wary-dt)
    this.concern=max(0,this.concern-dt)
    this.replyIn=max(0,this.replyIn-dt)
    this.replying=max(0,this.replying-dt)
    this.watch=max(0,this.watch-dt)
    this.rest=max(0,this.rest-dt)
    this.nextTalk=max(0,this.nextTalk-dt)
    this.alarm=max(0,this.alarm-dt)
  }
  express(f:Reaction,dt:number,t:number,cheer:number,shock:number,voice:number,angry:boolean){
    if(cheer+shock+voice<.001&&!this.concern&&!this.wary&&!this.friendly&&
       !f.smile&&!f.surprised&&!f.worried&&!f.talk)return
    const worry=max(smooth(0,.87,this.concern),.68*smooth(0,2,this.wary))
    const speaking=voice*(.21+.79*sin(13*t+sin(6.7*t))**2)
    const grin=max(cheer,.83*min(1,this.replying*3),.18*smooth(0,5,this.friendly))
    const quiet=angry||f.hurt>.02||f.drop>.01
    f.smile=blend(f.smile,quiet?0:grin*(1-max(worry,shock)),dt)
    f.worried=blend(f.worried,quiet?0:worry*(1-shock),dt)
    f.surprised=blend(f.surprised,quiet?0:shock,dt,17)
    f.talk=blend(f.talk,quiet?0:speaking,dt,29)
  }
}

// Seek support from actual roof and gallery collision shapes. A short detour
// must be walkable all the way to the eaves, including its return journey.
const candidate=vec()
function eaves(city:City,p:Vector3,slot:number){
  let best=7.6**2,stop:Vector3|undefined
  const {space}=city
  for(const b of space.near(p.x,p.z)){
    if(!b.active||b.bottom<p.y+1.69||b.feature!=='roof'&&b.feature!=='platform')continue
    const dx=p.x-b.x,dz=p.z-b.z,r=min(.47,b.hw*.5,b.hd*.5)
    // Stagger the waiting places along the longer side of a roof.
    const spread=(slot%5-2)*.61
    const u=clamp(dx*b.c-dz*b.s+(b.hw>b.hd?spread:0),r-b.hw,b.hw-r)
    const v=clamp(dx*b.s+dz*b.c+(b.hw<=b.hd?spread:0),r-b.hd,b.hd-r)
    const x=b.x+b.c*u+b.s*v,z=b.z+b.c*v-b.s*u
    const d=(x-p.x)**2+(z-p.z)**2
    if(d>=best||!b.contains(x,z,-.045))continue
    const n=max(1,Math.ceil(Math.sqrt(d)/.245))
    let y=p.y,ok=true
    for(let i=1;i<=n;i++){
      candidate.set(p.x+(x-p.x)*i/n,y,p.z+(z-p.z)*i/n)
      const g=space.ground(candidate.x,candidate.z,y+.203,undefined,false)
      if(!g.body||g.body.surface==='road'||abs(g.height-y)>.2||
         space.obstacle(candidate.x,g.height+.226,candidate.z,.26,1.47)){
        ok=false;break
      }
      y=g.height
    }
    if(ok){best=d;stop=vec(x,y,z)}
  }
  return stop
}
export class RainPlan {
  private check=0
  private pause=0
  private cooldown=0
  private roof=false
  private active=false
  umbrella=0
  rushing=false
  goal?:Vector3
  get waiting(){return this.pause>0}
  reset(){
    this.check=this.pause=this.cooldown=this.umbrella=0
    this.active=this.roof=this.rushing=false
    this.goal=undefined
  }
  update(city:City,p:Vector3,serial:number,dt:number,rain:number,canWalk:boolean,canCarry:boolean){
    if(!this.active&&!this.umbrella&&(rain<.12||!canWalk&&!canCarry))return
    this.check-=dt;this.cooldown-=dt
    if(!canWalk||rain<.12){
      this.pause=0
      this.goal=undefined
    }
    if(rain<.12){this.active=false;this.check=0;this.cooldown=0}
    else if(this.check<=0){
      // A seat or a counter below shoulder level cannot stop the rain.
      this.roof=!exposed(city,p.x,p.z,p.y+1.23)
      this.check=.29+.039*(serial%5)
      if(canWalk&&!this.goal&&this.cooldown<=0&&serial%3!==1){
        this.goal=this.roof?p.clone():eaves(city,p,serial)
        this.cooldown=this.goal?16:2.7
      }
      this.active=true
    }
    if(this.goal){
      if(this.pause>0){
        this.pause-=dt
        if(this.pause<=0){this.goal=undefined;this.cooldown=9}
      }else if(p.distanceToSquared(this.goal)<.29**2&&this.roof)this.pause=4.1+serial%5
      else if(this.cooldown<9)this.goal=undefined
    }
    this.rushing=this.active&&!this.roof&&canWalk&&(!!this.goal||serial%3===2)
    const use=this.active&&!this.roof&&canCarry&&(!this.rushing||rain>.58&&serial%2===0)
    this.umbrella=canCarry?damp(this.umbrella,use?1:0,use?6.7:11,dt):0
    if(this.umbrella<.005)this.umbrella=0
  }
}
