import {Round,axis,unit,type Pad,type PlaySound} from './leisure-round'
import {leisureRecord} from './leisure-records'
import {clamp,cos,hypot,sin,type Pt} from './math'

export const species=['金背鲫','青鳞鲤','丹顶锦鲤','银月鳟']
export const scales=[0xe5a043,0x60ab93,0xea6a42,0x8ea6c7]
export class Fishing extends Round{
  readonly id='fish'
  kind:number
  delay:number
  strain=.43
  bad=0
  landed=false
  reeled=0
  length:number
  get seen(){return leisureRecord('fish')?.found??0}
  get inZone(){return this.strain>=.27&&this.strain<=.73}
  get distance(){return 7.15-3.5*this.reeled}
  constructor(sound:PlaySound,seed:number){
    super(sound,seed)
    this.kind=seed%4
    this.length=16+this.kind*6+(seed*7)%16
    this.delay=1.29+((seed*29)%23)*.088
    this.status='岸边'
    this.enter(0,'轻点抛竿。浮漂轻晃时先等一等，沉下时提竿。','{ok} 抛竿')
  }
  private end(caught:boolean,why:string){
    this.poseHold=Infinity;this.landed=caught
    this.enter(5,why)
    if(caught)this.sound('leisure:splash')
  }
  update(dt:number,p:Pad){
    if(!this.phase){
      if(!p.ok)return
      this.animate('cast',1.15)
      this.enter(1,'鱼线抛出，浮漂就要落水了。')
    }else if(this.phase===1){
      if(this.crosses(.76))this.sound('leisure:cast')
      if(this.age>=1.54){
        this.sound('leisure:splash',.59)
        this.status='等咬钩'
        this.enter(2,'等浮漂完全沉下，再按键提竿。','{ok} 提竿')
      }
    }else if(this.phase===2){
      if(p.ok)this.end(false,'提竿太急，鱼儿还没咬钩。')
      else if(this.age>=this.delay){
        this.status='咬钩了'
        this.enter(3,'浮漂沉了，马上提竿！','{ok} 提竿')
        this.sound('leisure:splash',.79)
      }
    }else if(this.phase===3){
      if(p.ok){
        this.status='收线'
        this.enter(4,'让拉力留在绿色区。太紧时松开，太松时按住。','按住 {ok} 收线，松开缓线')
        this.sound('play:hit')
      }else if(this.age>1.24)this.end(false,'鱼吃完饵游走了。')
    }else if(this.phase===4){
      const tug=.12*sin(this.age*6.3)+.085*sin(this.age*3.37+this.kind)
      this.strain=unit(this.strain+dt*((p.held?.49:-.32)+tug))
      this.bad=clamp(this.bad+dt*(this.inZone?-2.7:1),0,1)
      if(this.inZone)this.reeled=unit(this.reeled+dt/(2.35+.17*this.kind))
      this.tip=this.inZone?'稳住，鱼儿正在靠岸。':this.strain>.73?'拉力过大，快松开！':'线太松，按住收线！'
      if(this.bad>=1)this.end(false,this.strain>.73?'拉得太猛，鱼线断了。':'线太松，鱼脱钩了。')
      else if(this.reeled>=1)this.end(true,'提竿，鱼儿跃出水面。')
    }else if(this.age>1.18){
      if(this.landed)this.finish(species[this.kind]+' · '+this.length+' 厘米','已记入鱼类图鉴，鱼儿回到了溪水里。',Math.min(100,51+this.length),3,this.kind)
      else this.finish('鱼儿溜了',this.tip,0,0)
    }
  }
}

export class Skipping extends Round{
  readonly id='skip'
  power=0
  count=0
  interval=1
  ready=false
  prevZ=.39
  z=.39
  height=4.21
  splashZ=0
  splashAge=10
  get tick(){return unit(this.age/this.interval)}
  get canTap(){return this.tick>=.62&&this.tick<=1}
  constructor(sound:PlaySound,seed:number){
    super(sound,seed)
    this.status='扁石'
    this.enter(0,'蓄力到金色区再松开，扁石能跳得更远。','按住 {ok} 蓄力，松开投石')
  }
  update(dt:number,p:Pad){
    this.splashAge+=dt
    if(!this.phase){
      if(p.ok)this.enter(1,'把握投石力度，落水前还要控制下一跳。','松开 {ok} 投石')
    }else if(this.phase===1){
      this.power=.5-.5*cos((this.age+.11)*3.6)
      if(!p.held){
        this.animate('feed')
        this.enter(2,'扁石正在飞向水面。')
      }
    }else if(this.phase===2){
      if(this.age>.66){
        this.sound('leisure:cast')
        this.interval=1.06
        this.enter(3,'每次白点经过金色区时轻点一次，最多连跳六次。','{ok} 在触水前轻点')
      }
    }else if(this.phase===3){
      if(p.ok&&!this.ready){
        if(this.canTap){this.ready=true;this.tip='节奏刚好，准备下一跳。';this.sound('play:tick')}
        else this.tip='早了，等白点进金色区再点。'
      }
      const u=this.tick
      const speed=(3.04+this.power*1.27)*Math.pow(.88,this.count)
      this.z=this.prevZ+speed*this.interval*u
      this.height=(this.count?0:4.21)*(1-u)+4.905*this.interval**2*u*(1-u)
      if(u>=1){
        this.count++
        this.status=this.count+' 跳'
        this.sound('leisure:splash',1-.083*this.count)
        this.splashZ=this.prevZ=this.z;this.splashAge=0
        const free=this.power>=.52&&this.power<=.85?2:1
        if(this.count>=6||(!this.ready&&this.count>=free)){
          this.enter(4,'石子沉下，水面荡开了一圈涟漪。')
        }else{
          this.interval=.8-.052*this.count
          this.ready=false
          this.enter(3,'白点快到金色区了，留意下一跳。','{ok} 轻点接力')
        }
      }
    }else if(this.age>.94){
      this.finish(this.count===6?'连跳六次':'水面轻跳','共 '+this.count+' 跳，漂出 '+this.z.toFixed(1)+' 米。',this.count*100/6,this.count>2?2:1)
    }
  }
}

export const landmarks:{name:string;pos:Pt}[]=[
  {name:'莲池',pos:[0,.1,0]},
  {name:'玄武商会',pos:[0,22,-145]},
  {name:'昆仑山入口',pos:[20,5,127]}
]
export class View extends Round{
  readonly id='view'
  total=3
  x=.32;y=.02
  get spot(){return landmarks[Math.min(this.turn,2)]}
  get target(){
    const [x,y,z]=this.spot.pos
    return {x:Math.atan2((-7.52-z),167.91-x),y:Math.atan2(y-22.95,hypot(167.91-x,z+7.52))}
  }
  get focused(){const t=this.target;return hypot(this.x-t.x,this.y-t.y)<.077}
  constructor(sound:PlaySound,seed:number){
    super(sound,seed)
    this.animate('lean',2.4)
    this.aim()
  }
  private aim(){
    this.status='观景层'
    this.enter(0,'将取景框移向'+this.spot.name+'，对准金色标记。','{move} 平移视线　{ok} 确认地标')
  }
  update(dt:number,p:Pad){
    if(!this.phase){
      this.x=axis(this.x,p.x,p.dx,dt,.91,.39)
      this.y=axis(this.y,p.y,p.dy,dt,.33,.245)
      if(!p.ok)return
      if(!this.focused){this.sound('play:tick');this.tip='让金色标记落在取景框中心。';return}
      this.sound('shutter',.83)
      this.enter(1,'记下了'+this.spot.name+'的风景。')
    }else if(this.age>1.03){
      if(++this.turn>=3)this.finish('一览山海','三处地标都找到了。',100,2)
      else this.aim()
    }
  }
}

export class Bell extends Round{
  readonly id='bell'
  total=4
  hits=0
  accuracy=0
  echo=8
  get period(){return 2.61-.17*this.turn}
  get beat(){return this.echo%this.period/this.period}
  get error(){return Math.min(this.beat,1-this.beat)}
  constructor(sound:PlaySound,seed:number){
    super(sound,seed)
    this.status='起钟'
    this.enter(0,'先敲响第一声，听一听钟声的余韵。','{ok} 敲钟')
  }
  update(dt:number,p:Pad){
    this.echo+=dt
    if(!this.phase&&p.ok){
      this.accuracy=this.turn?unit(1-this.error/.23):1
      this.enter(1,'木槌落下，钟声越过屋檐。')
      this.animate('ring')
    }else if(this.phase){
      if(this.crosses(.74)){
        this.echo=0
        if(this.accuracy>.28)this.hits++
        this.status='合拍 '+this.hits+' / 4'
        this.sound('leisure:bell',.58+.42*this.accuracy)
        this.tip=this.accuracy>.72?'余韵正好。':this.accuracy>.28?'两重钟声合在了一起。':'没有合上，听下一次回声。'
      }
      if(this.age>1.57){
        if(++this.turn>=this.total)this.finish('晚钟回响','四声钟响，共有 '+this.hits+' 声合拍。',25*this.hits,2)
        else this.enter(0,'等青色圆环和外圈重合，再敲下一声。','{ok} 敲钟')
      }
    }
  }
}
