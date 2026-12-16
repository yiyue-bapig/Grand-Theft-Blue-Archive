import {Round,axis,unit,type Pad,type PlaySound} from './leisure-round'
import {ticketBalance,leisureRecord} from './leisure-records'
import {abs,cos,hypot,mix,sin,smooth,type XZ} from './math'

export const flocks:XZ[]=[[-1.3,2.24],[0,3.24],[1.3,2.24]]
export class Feed extends Round{
  readonly id='feed'
  total=3
  x=0;z=2.55;hits=0
  order:number[]
  landed:XZ[]=[]
  get target(){return this.order[this.turn]}
  get toss(){return unit((this.age-.66)/.61)}
  constructor(sound:PlaySound,seed:number){
    super(sound,seed)
    this.order=[seed%3,(seed+2)%3,(seed+1)%3]
    this.aim()
  }
  private aim(){
    this.enter(0,'把落点移到金圈里，喂一对等食的鸽子。','{move} 调整落点　{ok} 撒谷粒')
    this.status='谷粒 '+(this.total-this.turn)+' 把'
  }
  update(dt:number,p:Pad){
    if(!this.phase){
      this.x=axis(this.x,p.x,p.dx,dt,1.95,2.02)
      this.z=axis(this.z-2.5,p.y,p.dy,dt,1.24,1.73)+2.5
      if(p.ok){this.animate('feed');this.enter(1,'等一等，别惊动它们。')}
    }else{
      if(this.crosses(.66))this.sound('leisure:feed')
      if(this.crosses(1.27)){
        const [x,z]=flocks[this.target]
        this.landed.push([this.x,this.z])
        const close=hypot(x-this.x,z-this.z)<.68
        this.hits+=Number(close)
        this.tip=close?'两只都吃到了，正低头啄米呢。':'撒得有点远，鸽子们还在张望。'
        this.sound(close?'play:hit':'play:tick')
      }
      if(this.age>2.55){
        if(++this.turn>=this.total)this.finish(this.hits===3?'鸽群围拢':'投喂结束',
          '一共喂到了 '+this.hits*2+' 只鸽子。',this.hits*100/3,1+Number(this.hits===3))
        else this.aim()
      }
    }
  }
}

export const cans=['青柚苏打','白桃乌龙','桂花凉茶']
export const dishes=['鸳鸯小锅','红油抄手','香辣拌酱']
export const prices=[3,2,1]
export const canColors=[0x66be99,0xe38496,0xe8ab49]
const taste=['清甜带一点柚皮的苦，气泡还在舌尖跳。','第一口是白桃，随后是柔和的乌龙茶香。','桂花的香气很轻，冰凉过后有回甘。']
const flavor=['清汤里有菌香，红汤里浮着花椒。','薄皮裹着鲜馅，红油带着芝麻香。','辣味来得慢，最后才尝出一点甜。']
export class Counter extends Round{
  choice=0
  trial=false
  get drink(){return this.id==='vend'}
  get price(){return this.trial?0:this.drink?1:prices[this.choice]}
  get name(){return (this.drink?cans:dishes)[this.choice]}
  get taken(){return this.phase>=2}
  get seen(){return leisureRecord(this.id)?.found??0}
  constructor(public readonly id:'vend'|'food',sound:PlaySound,seed:number){
    super(sound,seed)
    this.describe()
  }
  private describe(){
    this.status=this.price?this.price+' 张券':'免费试吃'
    this.tip=this.drink?'挑一罐冰镇饮品，饮用恢复 15 点生命。':this.trial?'免费试吃只尝味道，点餐才恢复生命。':'可以先试吃。用餐恢复 30 点生命。'
    this.controls=this.drink?'{lr} 挑选　{ok} 投券':'{lr} 换菜　{ud} 试吃或点餐　{ok} 确认'
  }
  update(_dt:number,p:Pad){
    if(!this.phase){
      if(p.dx||p.dy){
        this.choice=this.select(3,this.choice,p.dx)
        if(!this.drink&&p.dy){this.trial=!this.trial;this.sound('play:flip')}
        this.describe()
      }
      if(!p.ok)return
      if(ticketBalance()<this.price){
        this.tip=this.drink?'校园券不足，完成其他小游戏可以领券。':'校园券不足，上下切换到免费试吃。'
        this.sound('play:miss');return
      }
      if(this.drink){
        this.enter(1,'饮料落入取物口了。','{ok} 取出饮用')
        this.sound('leisure:vend')
      }else{
        if(!this.trial)this.sound('leisure:pay')
        this.animate('sample')
        this.enter(2,this.trial?'尝尝味道……':'趁热吃一口。')
      }
    }else if(this.phase===1){
      if(this.crosses(.49))this.sound('play:tick')
      if(p.ok&&this.age>.52){
        this.enter(2,'听，拉环打开了。')
        this.animate('sip')
      }
    }else{
      if(this.crosses(1.2))this.sound(this.drink?'leisure:sip':'play:hit',.77)
      if(this.age>(this.drink?2.49:2.17)){
        this.finish(this.name,(this.drink?taste:flavor)[this.choice],100,-this.price,this.trial?-1:this.choice)
        this.controls=this.drink?'{ok} 再选一罐':'{ok} 返回菜单'
      }
    }
  }
}

export class Kick extends Round{
  readonly id='kick'
  total=3
  x=0;power=0;target=0;points=0;goals=0
  ballX=.14;ballZ=.43;ballY=.14;spin=0
  flight=.7;high=0;goal=false;bull=false
  private mark=0
  constructor(sound:PlaySound,seed:number){super(sound,seed);this.aim()}
  private aim(){
    this.enter(0,'瞄准移动圆靶。蓄力到金色范围内松开。','{lr} 瞄准　按住 {ok} 蓄力，松开射门')
    this.status='进球 '+this.goals+' / 3'
    this.power=this.spin=0;this.ballX=this.ballY=.14;this.ballZ=.43
  }
  update(dt:number,p:Pad){
    if(this.phase<2){
      this.x=axis(this.x,p.x,p.dx,dt,2.25,1.85)
      this.target=1.23*sin(this.elapsed*(.88+.185*this.turn)+this.seed*1.7+this.turn)
      if(!this.phase&&p.ok)this.enter(1,'松开时锁定圆靶，过猛会踢过横梁。','{lr} 瞄准　松开 {ok} 射门')
      if(this.phase===1){
        this.power=.5-.5*cos((this.age+.075)*3.84)
        if(!p.held){
          this.enter(2,'起脚！')
          this.animate('kick')
          this.flight=.86-.43*this.power
          this.high=-.52+2.39*this.power**1.45
          this.goal=abs(this.x)<1.62&&this.high<1.34&&this.power>.25
          this.bull=this.goal&&hypot(this.x-this.target,this.high-.78)<.43
        }
      }
      return
    }
    if(this.crosses(.53))this.sound('leisure:kick',.55+.45*this.power)
    const u=unit((this.age-.53)/this.flight)
    if(u<1){
      this.ballX=mix(.14,-this.x,u)
      this.ballZ=.43+5.93*u*(this.power<.25?.39+2.31*this.power:1)
      this.ballY=.14+Math.max(0,this.high*u+4.905*this.flight*this.flight*u*(1-u))
      this.spin=14*u
      return
    }
    if(this.phase===2){
      this.mark=this.age;this.phase=3
      this.goals+=Number(this.goal)
      this.points+=this.bull?100:this.goal?65:0
      this.tip=this.bull?'命中靶心！':this.goal?'进球！':this.power<=.25?'力气小了，球停在门前。':this.high>=1.34?'高出横梁了。':'偏出门柱了。'
      this.sound(this.bull?'play:chime':this.goal?'play:hit':'play:miss')
      this.status='进球 '+this.goals+' / 3'
    }
    const t=this.age-this.mark
    this.ballZ=this.power<.25?.43+5.93*(.39+2.31*this.power):this.goal?6.36+.45*sin(Math.min(t*6,Math.PI)):6.36+Math.min(2.6,t*3.6)
    this.ballY=.14+Math.max(0,this.high-4.905*t*t)+.19*abs(sin(9*t))*Math.exp(-2.1*t)
    this.spin=14+Math.min(5,t*5)
    if(t>.93){
      if(++this.turn>=3)this.finish(this.goals===3?'三球全进':'点球练习','三次射门，进了 '+this.goals+' 球。',this.points/3,this.goals?2:1)
      else this.aim()
    }
  }
}

export const treasures=['青玉璧','云纹铜炉','珍珠匣']
const marks=['双鱼纹藏在玉璧内圈。','云纹从炉腹一直绕到兽足。','珍珠底下是一枚梅花印。']
export class Goods extends Round{
  readonly id='goods'
  total=3
  angle=0;goal=0
  get offset(){return Math.atan2(sin(this.angle-this.goal),cos(this.angle-this.goal))}
  get aligned(){return abs(this.offset)<.32}
  constructor(sound:PlaySound,seed:number){super(sound,seed);this.display()}
  private display(){
    this.angle=0;this.goal=1.42+((this.seed+this.turn*7)*1.62%3.49)
    this.status=treasures[this.turn]
    this.enter(0,'转动展品，让金印对准上方的放大镜。','{lr} 旋转　{ok} 鉴赏')
  }
  update(dt:number,p:Pad){
    if(!this.phase){
      this.angle+=(p.x||p.dx)*(p.dx?.083:dt*1.83)
      if(p.ok){
        if(!this.aligned){this.tip='还差一点，试着把金印转到正上方。';this.sound('play:miss');return}
        this.enter(1,marks[this.turn])
        this.animate('study');this.sound('play:flip')
      }
    }else if(this.age>2.39){
      if(++this.turn>=3)this.finish('三印齐集','已鉴赏古玉、铜器与珠宝。',100)
      else this.display()
    }
  }
}

export const plushNames=['蜜桃兔','黄油熊','青瓷猫','小白鹅','紫芋兔']
export const plushColors=[0xf59da2,0xf6b250,0x72c5bf,0xf2edce,0xb19adb]
export const plushPositions:XZ[]=[[-.74,-.56],[.015,-.61],[.715,-.52],[-.392,.345],[.51,.498]]
export class Claw extends Round{
  readonly id='claw'
  total=3
  x=0;y=.88;prize=-1
  get offset(){return this.seed%5}
  get type(){return (this.prize+this.offset)%5}
  get seen(){return leisureRecord(this.id)?.found??0}
  get depth(){return this.phase?smooth(.13,.78,this.age)*(1-smooth(.95,1.66,this.age)):0}
  get return(){return this.phase&&this.prize>=0?smooth(1.68,2.36,this.age):0}
  get clawX(){return mix(this.x,-.77,this.return)}
  get clawY(){return mix(this.y,-.95,this.return)}
  constructor(sound:PlaySound,seed:number){super(sound,seed);this.ready()}
  private ready(){
    this.status='余 '+(3-this.turn)+' 爪'
    this.enter(0,'俯视柜台，把十字准星移到布偶中心。','{move} 移动机械爪　{ok} 下爪')
  }
  update(dt:number,p:Pad){
    if(!this.phase){
      this.x=axis(this.x,p.x,p.dx,dt,.94,1.12)
      this.y=axis(this.y,p.y,p.dy,dt,.94,1.16)
      if(!p.ok)return
      this.prize=plushPositions.findIndex(([x,y])=>hypot(x-this.x,y-this.y)<.245)
      this.sound('leisure:claw');this.animate('turn');this.enter(1,'机械爪正在下降。')
    }else{
      if(this.crosses(.95)){
        this.tip=this.prize>=0?'抓到了，慢慢移向取物口。':'抓空了……'
        this.sound(this.prize<0?'play:miss':'play:hit')
      }
      if(this.prize<0&&this.age>1.83){
        if(++this.turn===3)this.finish('差一点','下一局试试瞄准布偶的头顶。',0,0)
        else this.ready()
      }else if(this.prize>=0&&this.age>2.89){
        this.finish('获得'+plushNames[this.type],'布偶已收进本机图鉴。',100-15*this.turn,2,this.type)
      }
    }
  }
}
