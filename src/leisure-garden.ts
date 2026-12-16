import {Round,unit,type Pad,type PlaySound} from './leisure-round'
import {latestSong,leisureRecord} from './leisure-records'
import {abs,clamp,cos,smooth} from './math'

export const inks=['胭脂','杏黄','藤紫','月白']
export const inkColors=[0xca3448,0xf4963c,0x9673b4,0xfff6e8]
export class Painting extends Round{
  readonly id='paint'
  total=5
  color=0;amount=0;points=0
  colors:number[]=[]
  get target(){return .44+((Math.min(this.turn,4)*3+this.seed)%5)*.087}
  get stroke(){return this.phase===2?smooth(.67,2.07,this.age):0}
  constructor(sound:PlaySound,seed:number){super(sound,seed);this.ready()}
  private ready(){
    this.status=inks[this.color]
    this.amount=0
    this.enter(0,'挑一种花色，在枝头添一朵梅花。','{lr} 选色　按住 {ok} 蘸墨，松开落笔')
  }
  update(_dt:number,p:Pad){
    if(!this.phase){
      this.color=this.select(4,this.color,p.dx)
      this.status=inks[this.color]
      if(p.ok)this.enter(1,'墨量停在金色区，花瓣就能浓淡相宜。','松开 {ok} 落笔')
    }else if(this.phase===1){
      this.amount=.5-.5*cos((this.age+.11)*3.98)
      if(!p.held){
        const error=abs(this.amount-this.target)
        this.points+=error<.145?20:error<.25?15:9
        this.animate('paint')
        this.enter(2,error<.145?'浓淡正好，梅花开了。':this.amount>this.target?'墨色略重，花瓣饱满。':'墨色清淡，花瓣透亮。')
      }
    }else{
      if(this.crosses(.72))this.sound('leisure:ink')
      if(this.age>2.55){
        this.colors.push(this.color)
        if(++this.turn===this.total)this.finish('梅花小品','这幅画将留在画架上，直到你完成新作。',this.points,2,-1,this.colors)
        else this.ready()
      }
    }
  }
}

export const lightNames=['朱红','竹青','湖蓝']
export function prismColor(rgb:number[]){
  const c=(channel:number)=>40+channel*51
  return c(rgb[0])<<16|c(rgb[1])<<8|c(rgb[2])
}
const samples=[[4,2,1],[1,4,3],[3,1,4],[4,3,1],[1,2,4],[3,4,2]]
export class Prism extends Round{
  readonly id='prism'
  total=2
  selected=0
  values=[1,1,1]
  faults=0
  pulse=3
  get goal(){return samples[(this.seed+Math.min(this.turn,1)*5)%samples.length]}
  constructor(sound:PlaySound,seed:number){super(sound,seed);this.ready()}
  private ready(){
    this.status=lightNames[this.selected]
    this.enter(0,'按色卡的刻度调节三盏晶灯，合成相同的光。','{lr} 选灯　{ud} 调亮度　{ok} 合光')
  }
  update(dt:number,p:Pad){
    this.pulse+=dt
    if(!this.phase){
      this.selected=this.select(3,this.selected,p.dx)
      this.status=lightNames[this.selected]
      if(p.dy){
        this.values[this.selected]=clamp(this.values[this.selected]+p.dy,0,4)
        this.pulse=0
        this.sound('leisure:bubble',.49)
      }
      if(p.ok){
        const wrong=this.values.findIndex((v,i)=>v!==this.goal[i])
        if(wrong>=0){
          this.faults++
          this.tip=lightNames[wrong]+(this.values[wrong]>this.goal[wrong]?'偏亮，向下调一格。':'偏暗，向上调一格。')
          this.sound('play:miss')
        }else{
          this.animate('turn')
          this.enter(1,'光色吻合，棱镜开始旋转。')
        }
      }
    }else{
      if(this.crosses(.64))this.sound('leisure:bubble')
      if(this.age>1.91){
        if(++this.turn===this.total)this.finish('合光完成','两种样光都已复现。',Math.max(50,100-5*this.faults),2)
        else this.ready()
      }
    }
  }
}

export const tones=['do','re','mi','sol','la']
export const scales=['宫','商','角','徵','羽']
export class Chimes extends Round{
  readonly id='chime'
  total=8
  song:number[]=[]
  last=latestSong()
  active=-1;ringTime=0;playIndex=0
  strikes=[4,4,4,4,4]
  get replay(){return this.phase===2}
  constructor(sound:PlaySound,seed:number){
    super(sound,seed)
    this.status='自由谱曲'
    this.enter(0,this.last.length?'可以回听上次的八拍，或拨动任意一只风铃开始新曲。':'任选一只风铃开始，连续拨出八个音，听竹风重奏。',
      this.last.length?'{move} 四音　{ok} 羽　{aux} 回听':'{move} 宫商角徵　{ok} 羽')
  }
  private ring(note:number){
    this.active=note;this.ringTime=0;this.strikes[note]=0
    this.sound('play:'+tones[note])
    this.sound('leisure:wind',.24+.05*note)
  }
  update(dt:number,p:Pad){
    this.ringTime+=dt
    for(let j=0;j<5;j++)this.strikes[j]+=dt
    if(!this.phase&&!this.turn&&p.aux&&this.last.length){
      this.song=this.last.slice()
      this.enter(2,'再听一遍上次的曲子。')
      this.animate('listen')
    }else if(!this.phase){
      const note=p.dx<0?0:p.dy>0?1:p.dy<0?2:p.dx>0?3:p.ok?4:-1
      if(note<0)return
      this.ring(note);this.song.push(note);this.turn++
      this.tip='每按一次添一拍。方向键奏前四音，确认键奏羽音。'
      this.controls='{move} 宫商角徵　{ok} 羽'
      this.status=this.turn+' / 8 拍'
      if(this.turn>=8){
        this.enter(1,'竹风将按你的顺序重奏。')
        this.animate('listen')
      }
    }else{
      const k=Math.floor((this.age-.65)/.46)
      if(k>=0&&k<8&&k===this.playIndex){
        this.ring(this.song[k]);this.playIndex++
        this.status='回奏 '+this.playIndex+' / 8'
      }
      if(k>=9){
        this.finish('竹间八拍',this.song.map(i=>scales[i]).join('　'),100,this.replay?0:2,-1,this.song)
        this.controls='{ok} 再拨一曲'
      }
    }
  }
}

export const teaNames=['松风绿茶','桂花乌龙','蜜香红茶']
export const teaHues=[0xa6be61,0xe4a244,0xb25136]
const aftertaste=['栗香清雅，舌尖有淡淡的甘甜。','入口有桂花香，回味带一丝焙火香。','汤色红亮，余味像熟果和蜂蜜。']
export class Tea extends Round{
  readonly id='tea'
  choice=0
  amount=0;brew=0
  get target(){return .54+.115*this.choice}
  get time(){return 2.7+.76*this.choice}
  get seen(){return leisureRecord('tea')?.found??0}
  constructor(sound:PlaySound,seed:number){
    super(sound,seed);this.status=teaNames[0]
    this.enter(0,'先选茶叶。不同的茶，水量和候汤时间都不相同。','{lr} 选茶　按住 {ok} 注水')
  }
  update(_dt:number,p:Pad){
    if(!this.phase){
      this.choice=this.select(3,this.choice,p.dx)
      this.status=teaNames[this.choice]
      if(p.ok){
        this.enter(1,'水位进入金色区时松开。','松开 {ok} 停水')
        this.sound('leisure:pour')
      }
    }else if(this.phase===1){
      this.amount=unit(this.age*.55)
      if(!p.held||this.amount>=1){
        if(this.amount<.19){
          this.enter(0,'水还没浸过茶叶，试试长按。','{lr} 选茶　按住 {ok} 注水')
          this.amount=0;return
        }
        this.enter(2,'等茶汤渐浓，在第二个金色区内出汤。','{ok} 出汤')
      }
    }else if(this.phase===2){
      this.brew=unit(this.age/this.time)
      if(p.ok||this.brew>=1){
        this.enter(3,'茶汤倒入小盏，趁热品一口。')
        this.sound('leisure:pour',.65)
      }
    }else{
      if(this.crosses(.93))this.animate('sip')
      if(this.crosses(2.12))this.sound('leisure:sip')
      if(this.age>3.41){
        const error=abs(this.target-this.amount)+abs(.67-this.brew)
        const detail=error<.225?aftertaste[this.choice]:this.brew>.79?'出汤偏晚，茶味稍涩。':this.brew<.51?'候汤短了些，茶香还很淡。':'再调一调水量，味道会更好。'
        this.finish(this.status,detail,100-Math.max(0,error-.18)*74,2,this.choice)
      }
    }
  }
}
