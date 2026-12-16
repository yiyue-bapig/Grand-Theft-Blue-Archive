import type {Campus} from './campus-api'
import type {DriverView} from './contracts'
import type {Car} from './motors-chassis'
import type {Vector3} from 'three'
import {type Pt,clamp} from './math'
import {frameShot} from './route-rules'
import {near,remaining,trades,type Stop,type Order} from './career-orders'

type Parcel={removed?:boolean,held:boolean,car?:Car,pos:Vector3}
const names=['晴禾','小桃','白露','若兰','青穗','星月','雪梨','雨燕','铃音','阿竹','月桂','小满']
const mark=(n:number)=>Math.round(clamp(n,0,100))
const handover=(s:Stop)=>s.action==='board'||s.action==='alight'||s.action==='inspect'
const shore=(x:number):Pt=>x< -100?[-126,.08,129]:x< -20?[-40,.12,111]:[0,.13,79.5]
let serial=0

/** Holds live scene references only for the duration of one commission.
 *  Never change the player's own props, vehicle condition or other missions'
 *  passengers on cancellation. */
export class Shift{
  readonly prefix='careers:'+(++serial)+':'
  private readonly group=new Map<Stop,string[]>()
  private readonly scraps=new Map<Stop,Parcel>()
  private readonly taken=new Set<string>()
  private readonly taxiSeats:string[]=[]
  private readonly notes:string[]=[]
  private parcel?:Parcel
  private vehicle:DriverView|null=null
  private speed=0
  private hitDelay=0
  private refreshAt=-1
  private phase=0
  private todo=0
  private current?:Stop
  private dwell=0
  private bonus=''
  private nextGuest=0
  private wrong=0
  private fulfilled=true
  private guideName=''
  private started=false
  elapsed=0
  clock=0
  smooth=100
  quality=0
  spent=0
  work=0
  pro=0
  pin?:Stop
  stops:Stop[]=[]
  done=false
  constructor(private h:Campus,readonly job:Order,private settled:(run:Shift)=>void){
    this.prepare()
  }
  get id(){return this.job.id}
  get name(){return trades[this.id][0]}
  get passengers(){return this.taken.size}
  get cargo(){return !!(this.parcel&&!this.parcel.removed)}
  get log(){return this.notes}
  get service(){return this.work?mark(this.quality/this.work):100}
  get timeScore(){return mark(100-Math.max(0,this.clock-this.job.par)*82/this.job.par)}
  get safety(){return mark(this.smooth)}
  get score(){
    return mark(this.service*(this.id==='photo'?.8:.5)+(this.id==='photo'?0:.3)*this.safety+.2*this.timeScore)
  }
  get stars(){return this.score>=88?3:this.score>=65?2:1}
  get specialty(){return this.pro>=12?trades[this.id][1]:''}
  get merit(){
    switch(this.id){
      case 'taxi':return this.job.title==='赶去上课'?(this.clock<=Math.ceil(this.job.par*.8)?'准时上课':''):
        this.safety>=95&&this.service>=95?'平稳接送':''
      case 'food':return this.fulfilled?'保温达标':''
      case 'bus':return this.fulfilled?'平稳靠站':''
      case 'tea':return this.fulfilled?'精选嫩芽':''
      case 'tour':return this.fulfilled?'完整导览':''
      case 'photo':return this.service>=90?'构图出色':''
      case 'stall':return this.fulfilled?'火候精准':''
      case 'lost':return this.wrong===0?'一找即中':''
      case 'repair':return this.job.stages[0].stops.some(s=>s.stand)?this.bonus:this.clock<=this.job.par?'及时回收':''
      default:return this.bonus
    }
  }
  navigate(s?:Stop){
    if(this.guideName)this.h.call('guide:clear',this.guideName)
    this.pin=s
    this.guideName=s?this.name+' · '+s.label:''
    if(s)this.h.call('guide',s.pos,this.guideName)
  }
  get currentStep(){return this.phase}
  get left(){return this.todo}
  get timing(){return this.started?Math.ceil(this.clock)+' / '+this.job.par+' 秒':'首站办理后计时'}
  gap(s:Stop){
    const p=this.h.pos
    return near(s,p.x,p.y,p.z)
  }
  private prepare(){
    const stage=this.job.stages[this.phase]
    this.stops=stage.stops.slice()
    this.todo=stage.need
    this.pin=this.current=undefined
    this.refreshAt=-1
    const s=this.stops[0]
    if(s.action==='inspect'&&s.car)this.track(s)
  }
  private track(s:Stop){
    const c=s.car
    // Booking fixes the meeting point. The player may meanwhile borrow
    // this very car or move it to the other end of the campus.
    if(c&&(!c.body.active||c.traffic||c.police||c.wear.disabled||c===this.h.g.fleet.active||
      Math.abs(c.speed)>2||near(s,c.pos.x,c.pos.y,c.pos.z)>2.5)){
      s.car=undefined
      s.verb='登记救援并接车主'
    }
  }
  private guest(s:Stop){
    const h=this.h
    let group=this.group.get(s)
    if(!group){
      group=[]
      const count=s.count??1
      for(let i=0;i<count;i++){
        const key=this.prefix+(this.nextGuest++)
        const [x,y,z]=s.pos,pos:Pt=this.id==='tour'?shore(x):[x+.87*(i-(count-1)/2),y,z]
        let name=names[(this.job.seed+this.nextGuest)%names.length]
        if(this.id==='rescue')name='车主'
        if(this.id==='lost')name='失主'
        if(this.id!=='tour'&&(s.action==='board'||s.action==='inspect')){
          // Keep waiting passengers on the verge along the two busy roads.
          if(z===-62)pos[2]=-59.35
          else if(x===134||x===133)pos[0]=137.4
          else if(x===206)pos[0]=202.3
          else if(x===-88)pos[0]=-90.6
          else if(s.car){pos[0]+=1.8*Math.cos(s.car.yaw||0);pos[2]-=1.8*Math.sin(s.car.yaw||0)}
        }
        h.call('friend:guest',key,pos,name)
        group.push(key)
      }
      this.group.set(s,group)
    }
    return group
  }
  private visit(s:Stop){
    const h=this.h
    if(s.action==='board'||s.action==='inspect'||s.action==='serve'||
      s.action==='deliver'&&(this.id==='food'||this.id==='lost'||this.id==='parcel'))this.guest(s)
    if(s.action==='tidy'&&s.item&&!this.scraps.has(s)){
      const item=h.call<Parcel|undefined>('object:add',s.item,s.pos)
      if(item)this.scraps.set(s,item)
    }
  }
  private drop(key:string,at:Pt){
    this.taken.delete(key)
    if(!this.h.call('friend:drop',key,this.id==='tour'?shore(at[0]):at))this.h.call('friend:remove',key)
  }
  private load(s:Stop){
    if(!s.item)return
    const h=this.h,g=h.g
    // A two-wheeler or swimmer carries a sealed bag. Avoid spawning a
    // loose object underneath the vehicle or replacing an occupied hand.
    if(g.rides.active||g.walker.swimming||(!g.fleet.active&&h.call('object:held')))return
    const o=h.call<Parcel|undefined>('object:add',s.item,s.pos)
    if(!o)return
    const ok=g.fleet.active?h.call('object:load',o,g.fleet.active):h.call('object:take',o)
    if(ok)this.parcel=o
    else h.call('object:remove',o)
  }
  private pack(){
    if(this.cargo)this.h.call('object:remove',this.parcel)
    this.parcel=undefined
  }
  private transfer(){
    if(!this.cargo)return
    const o=this.parcel!,h=this.h,g=h.g,car=g.fleet.active
    if(o.car===car&&car||o.held&&!g.active&&!g.walker.swimming)return
    if(!g.rides.active&&!g.walker.swimming&&o.pos.distanceToSquared(h.pos)<7**2){
      if(car&&h.call('object:load',o,car))return
      if(!car&&!h.call('object:held')&&h.call('object:take',o))return
    }
    this.pack()
    h.say('货物已转入随身包，仍可交付')
  }
  private sense(){
    this.refreshAt=this.elapsed+.32
    for(const s of this.stops){
      if(s.car)this.track(s)
      if(this.gap(s)<32)this.visit(s)
    }
    // Don’t pull an object back into the hand after the player puts it
    // down. Only repack after they actually leave the object behind.
    if(this.cargo&&(this.h.g.walker.swimming||this.parcel!.pos.distanceToSquared(this.h.pos)>12**2)){
      this.pack()
      this.h.say('货物已收回随身包，仍可交付')
    }
  }
  // Automatic navigation picks a nearby stop but never overrides a pin.
  // Any valid stop can still be served when the player arrives there.
  target(){
    let best=this.stops[0],cost=Infinity
    for(const s of this.stops){
      const d=this.gap(s)
      if(d<cost){cost=d;best=s}
    }
    return this.pin&&cost>best.radius?this.pin:best
  }
  private motion(dt:number){
    const h=this.h,g=h.g,v=g.active
    this.hitDelay-=dt
    if(this.vehicle!==v){
      this.vehicle=v
      this.speed=v?.speed??0
      this.transfer()
    }
    if(!v||!this.started)return
    const dv=Math.abs(v.speed-this.speed)
    this.speed=v.speed
    if(this.hitDelay<=0&&(dv>1.9||(g.fleet.active?.impact??0)>3.2)){
      this.smooth-=Math.min(25,6+dv*1.5)
      this.hitDelay=.9
      this.h.say('颠簸较大，放慢速度更稳妥',1300)
    }
    const model=trades[this.id][2]
    if(model&&this.pro<12&&Math.abs(v.speed)>.65){
      const driving=g.fleet.active?h.call('car:model'):h.call('ride:model')
      if(driving===model)this.pro+=Math.abs(v.speed)*dt
    }
  }
  cleanup(){
    this.navigate()
    this.pack()
    for(const o of this.scraps.values())if(!o.removed)this.h.call('object:remove',o)
    this.scraps.clear()
    for(const list of this.group.values())for(const k of list)this.h.call('friend:remove',k)
    this.group.clear()
    for(const k of this.taken)this.h.call('friend:remove',k)
    this.taken.clear()
    this.done=true
  }
  private period(){return Math.round(100*(1-Math.abs(1-this.dwell%2)))}
  private condition(s:Stop){
    const {action}=s,h=this.h,key=h.g.input.label('KeyE')
    if(action==='shoot'){
      const shot=frameShot(h.g.studio.camera,s)
      return shot.framed?'构图 '+shot.quality+' 分 · '+key+' 拍摄':shot.turn+' · 对准'+s.verb.slice(2)
    }
    if(action==='pick')return '嫩度 '+this.period()+'% · 满格时采摘'
    if(action==='serve')return '火候 '+this.period()+'% · 目标 '+s.value+'%'
    if(action==='view')return '慢行停留 '+Math.min(100,Math.round(this.dwell*50))+'%'
    if(action==='deliver'&&this.id==='food')return '保温 '+this.heat(s)+'%'
    if(action==='buy')return '预算剩余 '+(30-this.spent)+' 元'
    if(action==='find')return s.clue+'侧 · '+this.job.title
    if(action==='tidy'&&s.stand)return h.g.props.prompt(h.pos)||'靠近扶正，或登记检修'
    return handover(s)?'缓慢停靠更舒适':s.verb
  }
  private heat(s:Stop){return mark(100-Math.max(0,this.clock-s.value!)*1.5)}
  private slow(s:Stop){
    const g=this.h.g
    const limit=s.item&&g.fleet.active ? .62 : handover(s)?1.9:2.7
    return !g.active||s.action==='shoot'||Math.abs(g.active.speed)<limit
  }
  tick(dt:number){
    if(this.done||!this.h.playable)return
    const h=this.h
    this.elapsed+=dt
    if(this.started)this.clock+=dt
    this.motion(dt)
    if(this.elapsed>=this.refreshAt)this.sense()
    const s=this.target(),inside=this.gap(s)<=s.radius
    const slow=this.slow(s)
    if(!inside||s!==this.current||!slow)this.dwell=0
    this.current=s
    if(inside&&slow)this.dwell+=dt
    if(inside){
      if(slow)h.offer(s.verb,this.perform,85)
      else h.offer('先减速至步行速度',this.wait,85)
    }
    const showing=inside&&slow
    const focus=showing?this.condition(s):inside?'先减速再办理':this.guide(s)
    // Keep the navigation marker on the current service location. In
    // photo mode, the object being photographed becomes the active mark.
    const label=this.guideName&&s===this.pin?this.guideName:s.label
    h.target(inside&&s.subject?s.subject:s.pos,inside&&s.subject?s.verb.slice(2):label)
    h.status(this.name+' '+this.work+'/'+this.job.steps+' · '+s.label,focus,this.work/this.job.steps,80)
  }
  private guide(s:Stop){
    if(s.action==='find')return this.job.title+' · '+s.clue+'侧'
    if(this.id==='food'&&s.action==='deliver')return s.verb+' · 保温 '+this.heat(s)+'%'
    if(this.id==='rescue'&&this.phase)return s.verb+' · 拖回原车有奖'
    if(this.id==='parcel'&&this.phase)return s.verb+(this.cargo?' · 实物随行':' · 随身包')
    if(this.passengers)return s.verb+' · 同行 '+this.passengers+' 人'
    return s.verb+(this.stops.length>1?' · 任选下一站':'')
  }
  private wait=()=>this.h.say('停稳后再操作')
  private perform=()=>this.act()
  shutter(){
    if(this.done||this.id!=='photo')return
    this.act(true)
  }
  serve(){
    if(this.done||this.id!=='stall')return
    const s=this.target()
    if(s.action==='serve'&&this.gap(s)<=s.radius)this.act()
    else this.h.say('请先去'+s.label+' · '+s.verb)
    return true
  }
  private act(shutter=false){
    if(this.done)return
    const h=this.h,g=h.g,s=this.target()
    if(this.gap(s)>s.radius||!this.slow(s))return
    let rating=100,detail=s.verb
    this.visit(s)
    switch(s.action){
      case 'shoot':{
        const shot=frameShot(g.studio.camera,s)
        if(!shot.framed){h.say(shot.turn+'，让地标进入画面中央');return}
        rating=shot.quality
        if(!shutter)h.cue('shutter')
        break
      }
      case 'inspect':
      case 'board':{
        if(s.action==='inspect'){
          const c=s.car
          if(c&&c.body.active&&!c.traffic&&!c.police&&!c.wear.disabled&&c.pos.distanceTo(h.pos)<=7){
            detail=h.call('car:repair',c)?'完成检修':'完成现场检查'
          }else detail='登记救援并接车主'
        }
        for(const key of this.guest(s)){
          h.call('friend:escort',key)
          this.taken.add(key)
          this.taxiSeats.push(key)
        }
        this.group.delete(s)
        break
      }
      case 'alight':{
        if(this.id==='rescue'){
          const c=this.job.stages[0].stops[0].car
          if(c&&h.call('car:towed')===c&&c.pos.distanceTo(h.pos)<15)this.bonus='拖车到站'
          if(!c&&this.safety>=95)this.bonus='平稳送达'
        }
        if(s.value!==undefined)this.drop(this.taxiSeats[s.value],s.pos)
        else for(const key of this.taken)this.drop(key,s.pos)
        break
      }
      case 'pack':
        this.load(s)
        if(s.item)detail+=this.cargo?' · 实物随行':' · 随身包'
        break
      case 'buy':{
        const low=Math.min(...this.stops.filter(q=>q.group===s.group).map(q=>q.value!))
        rating=100-12*(s.value!-low)
        this.spent+=s.value!
        if(this.todo===1&&this.spent<=18)this.bonus='精打细算'
        break
      }
      case 'pick':
        rating=this.period()
        detail='嫩度 '+rating+'%'
        break
      case 'view':
        rating=mark(45+this.dwell*28)
        h.call('friend:react',h.pos,'wave')
        break
      case 'serve':
        rating=mark(105-Math.abs(this.period()-s.value!)*1.6)
        detail='火候 '+this.period()+'% · 目标 '+s.value+'%'
        break
      case 'find':{
        if(!s.item){
          this.wrong++
          this.stops=remaining(this.stops,s)
          if(this.pin===s)this.navigate()
          h.say('此处没有登记 · '+this.job.title)
          return
        }
        this.load(s)
        rating=100-this.wrong*24
        detail='已找到失物'
        break
      }
      case 'deliver':
        if(this.id==='food')rating=this.heat(s)
        if(this.id==='supply')detail='采购结余 '+(30-this.spent)+' 元'
        if(this.cargo&&this.parcel!.pos.distanceTo(h.pos)<7)this.bonus='实体搬运'
        this.pack()
        break
      case 'tidy':{
        const o=this.scraps.get(s)
        if(o&&!o.removed)h.call('object:remove',o)
        this.scraps.delete(s)
        if(s.stand){
          detail=g.props.right(h.pos)
          if(!detail){detail='已登记检修';rating=70}
          else this.bonus='修复设施'
        }
      }
    }
    if(handover(s)&&g.active)rating=mark(rating-Math.max(0,Math.abs(g.active.speed)-.35)*17)
    if(this.id==='bus'&&rating<95||this.id==='food'&&rating<85||s.action==='view'&&this.dwell<1.99||
      s.action==='pick'&&rating<80||s.action==='serve'&&Math.abs(this.period()-s.value!)>10)this.fulfilled=false
    const visitors=this.group.get(s)
    if(visitors){
      for(const key of visitors)h.call('friend:remove',key)
      this.group.delete(s)
    }
    if(!shutter&&s.action!=='shoot')h.cue('play:flip')
    this.started=true
    this.quality+=rating
    this.work++
    this.notes.push(s.label+' · '+detail+' · '+rating+' 分')
    this.stops=remaining(this.stops,s)
    if(this.pin&&(!this.stops.includes(this.pin)||this.todo===1))this.navigate()
    this.current=undefined
    this.dwell=0
    if(--this.todo===0){
      if(++this.phase===this.job.stages.length){
        this.done=true
        this.settled(this)
        return
      }
      this.prepare()
    }
    h.say(detail+' · '+rating+' 分　下一站 '+this.target().label,1900)
  }
}
