import type {Campus,Module,Page} from './campus-api'
import type {BenchCat} from './streetlife-cats'
import type {Vector3} from 'three'
import {abs,atan2,clamp,half,hypot,PI,sin,vec,type Pt} from './math'
import {WATER} from './render'
import {restricted} from './districts'
import {CourseKit,bells,lava,lavaStairs,market,marketLadder,pearl,point,tower,towerStart,type Stop} from './explore-route'
import {Flight} from './explore-film'

const games=[
  ['ridge','屋脊漫步','从西市茶铺外梯爬上屋檐，踩金边跳板、过窄桥。连过四座屋顶，落地即止。',38],
  ['lava','地板是岩浆','到南院广场南侧，沿短阶登上起跳台。依次跳上七座蓝台，脚不能碰地。',23],
  ['grove','竹林迷途','从莲纹路口出发，按环境线索辨认六处景物。可在本页求助，每次加时 12 秒。',72],
  ['falls','瀑布秘境','游到飞瀑下的水面光圈，潜入岩洞带回夜光珠。先游出洞，再浮上水面。',55],
  ['dive','水下寻宝','游到竹林北湾的水面光圈。按深度寻找四枚夜光珠，顺序自定。',80],
  ['cats','猫咪在哪里','从莲池西南侧的花坛小径出发。循线索找猫，放慢脚步，等它抬头再打招呼。',210],
  ['bells','风铃收集','从西市楼梯口登上二层长廊，收齐五色风铃。离铃越近，铃声越密。',50],
  ['stamps','九区打卡','从莲池北桥出发，顺序自定，停稳后盖章。本页可选下一站，地图传送每次加时 45 秒。',330],
  ['film','一镜到底','从白虎石屏前出发，一次自由摄影连拍四景。按构图评分，退出要重拍，本局照片不保存。',0],
  ['tower','登顶六和阁','自行前往星桥外梯，沿五层飞檐攀到塔刹。失足返回上一落脚点。',110]
] as const
type Game=typeof games[number]
type Kind=Game[0]
const entries:Record<Kind,Pt>={
  ridge:[-104.7,0,-110.46],lava:[124,.07,103.89],grove:[3.7,.227,131],
  falls:[132,WATER,-110],dive:[7,WATER,90],cats:[-25,.041,34],
  bells:[-46.2,0,-93.5],stamps:[0,0,-12.4],film:[-18.386,.063,-39.414],tower:towerStart
}
const tag=(kind:Kind)=>'explore:'+kind
const gap=(a:Vector3,b:Vector3)=>hypot(a.x-b.x,a.z-b.z)
const height=(a:Vector3,b:Vector3)=>abs(a.y-b.y)
const inReach=(a:Vector3,b:Vector3,r:number,dy=1)=>gap(a,b)<=r&&height(a,b)<=dy
const clues=()=>[
  point('路边矮灯',7.89,.14,135.10,'从莲纹路口沿东南侧的碎石岔道，找第一盏矮灯。'),
  point('双灯弯道',11.91,.14,137.81,'沿碎石路向左绕，找夹在两盏矮灯之间的弯道。'),
  point('昆仑山门',20.14,.13,127.405,'顺弯道回到宽石路，从写着「昆仑山入口」的牌楼下穿过。'),
  point('竹林私语',24.36,.12,130.35,'山门另一侧，循右手边的碎石路找竖着的木牌。'),
  point('竹制风铃',26.32,.14,133.54,'跟着路边的小灯往里，听听哪儿挂着竹管。',1.4),
  point('月窗茶席',27.83,.276,135.99,'竹管后面有张茶桌。到圆窗前看一眼。',1.16)
]

class Journey{
  private kit:CourseKit
  private steps:Stop[]=[]
  private pets:BenchCat[]=[]
  private active?:BenchCat
  private film?:Flight
  private done=0
  private visited=0
  private pick=-1
  private focus=0
  private elapsed=0
  private cost=0
  private calm=0
  private hint=false
  private chime=0
  private hold=0
  private closed=false
  private approach?:Stop
  private relative=vec()
  private guide=''
  private readonly city
  readonly kind:Kind
  constructor(readonly h:Campus,readonly game:Game){
    this.kind=game[0]
    this.city=h.g.city
    this.kit=new CourseKit(this.city)
  }
  private key(k:string){return this.h.g.input.label(k)}
  private get loose(){return this.kind==='stamps'||this.kind==='dive'||this.kind==='bells'||this.kind==='cats'}
  private get foot(){return !this.h.g.active&&!this.h.g.transferring&&this.h.g.walker.grounded}
  private go(at:Pt|Vector3,yaw:number){
    if(!this.h.go(at,yaw)){this.fail('暂时无法抵达起点，请稍后重试。');return false}
    return true
  }
  start(entry:Pt,retry:boolean){
    const {city,kit,h}=this
    let start:Pt|Vector3|undefined,yaw=PI
    switch(this.kind){
      case 'tower':
        this.steps=tower(kit,city)
        if(h.book)this.approach=point('星桥外梯口',...towerStart,'沿阁前广场向南，到外梯入口右侧的光标处。',2.5)
        start=towerStart
        yaw=half
        break
      case 'ridge':
        this.steps=market(kit,city)
        if(h.book)this.approach=marketLadder(kit,city)
        start=[-104.7,city.space.ground(-104.7,-116.5).height,-116.5]
        yaw=half
        break
      case 'lava':{
        const [first,...rest]=lava(kit)
        if(h.book)this.approach=lavaStairs(kit,first)
        this.steps=rest
        start=first.at
        yaw=atan2(rest[0].at.x-first.at.x,rest[0].at.z-first.at.z)
        break
      }
      case 'grove':
        this.steps=clues()
        start=[3.7,.21,131]
        yaw=1.05
        break
      case 'falls':
        this.steps=[
          point('水帘下的蓝灯',133,WATER-5.2,-115),
          point('穿过岩缝',133,WATER-5.6,-121.2),
          point('洞心夜光珠',133,WATER-5.6,-124),
          point('游出石窟',133,WATER-5.2,-114),
          point('重见天光',133,WATER,-111)
        ]
        this.steps[2].prop=pearl(kit,this.steps[2].at)
        start=[132,WATER-1.02,-110]
        yaw=2.96
        break
      case 'dive':
        for(const [i,[x,d,z]] of [[12,2.1,90],[25,4,86],[30,5.6,75],[16,3.1,77]].entries()){
          const at=vec(x,WATER-d,z)
          this.steps.push({at,depth:d,prop:pearl(kit,at),name:['鱼群','水草','玉门东','浮台下'][i]+'夜光珠'})
        }
        start=[7,WATER-1.02,90]
        yaw=half
        break
      case 'cats':{
        const hints=['莲池西南的花坛边','梅花园风铃露台上','西市摊位之间','莲池东北的花坛边']
        const names=['橘猫','灰猫','奶油猫']
        for(const [i,[x,z]] of [[-39,31],[-127,-17],[-91,-92],[39,-31]].entries()){
          const cat=h.g.life.cats.find(c=>hypot(c.mesh.position.x-x,c.mesh.position.z-z)<5)
          if(!cat||restricted(cat.mesh.position.x,cat.mesh.position.y,cat.mesh.position.z))continue
          this.pets.push(cat)
          this.steps.push({at:cat.mesh.position,name:names[h.g.life.cats.indexOf(cat)%3],hint:hints[i]})
        }
        if(!this.steps.length)return this.fail('附近的长凳上暂时没有猫。')
        start=[-25,.08,34]
        yaw=-1.79
        break
      }
      case 'bells':
        this.steps=bells(kit)
        if(h.book)this.approach=point('长廊楼梯',-46.2,5.4,-80.8,'沿楼梯上二层，在长廊两侧找风铃。',1.8)
        start=[-66,5.4,-80]
        yaw=half
        break
      case 'stamps':
        this.steps=city.spots.map(s=>point(s.name,...s.pos))
        break
      case 'film':
        this.film=new Flight(h)
        start=this.film.origin
        yaw=this.film.yaw
    }
    kit.install()
    // Dispatch happens at the player's own position. Only a requested
    // restart (or an older host with no booking system) needs placement.
    if(h.book){
      if(retry&&!this.go(entry,this.kind==='ridge'?PI:this.kind==='bells'?0:yaw))return
    }else if(start&&!this.go(start,yaw))return
    if(this.kind==='film')h.say('按 '+this.key('KeyP')+' 进入摄影，跟随取景提示连续拍摄。')
    else h.say(this.game[2],3300)
  }
  clear(){
    if(this.closed)return
    this.closed=true
    this.film?.clear()
    this.releasePet()
    this.clearGuide()
    // A cancelled climb must never continue on a vanished ladder, and
    // a cancelled bridge crossing must leave the player on a real roof.
    const {h,kit,kind}=this,p=h.pos
    let safe:Vector3|Pt|undefined
    if(!h.g.active&&!h.g.transferring&&(kind==='ridge'||kind==='tower')){
      const temporary=kit.g.space.ground(p.x,p.z,p.y+.11).height>=p.y-.34
      if(kind==='tower'&&p.y>20&&(temporary||h.g.walker.motion.state==='ladder')){
        safe=[178.4,21.6,5.87]
        for(const ladder of kit.climbs)if(ladder.to.y<=p.y+.08)safe=ladder.to
      }else if(kind==='ridge'&&h.g.walker.motion.state==='ladder'&&kit.climbs.some(a=>gap(p,a.pos)<2)){
        safe=entries.ridge
      }else if(kind==='ridge'&&temporary){
        let nearest=Infinity
        for(const stop of this.steps){
          const a=stop.at
          if(kit.g.space.ground(a.x,a.z).body)continue
          const d=p.distanceToSquared(a)
          if(d<nearest){safe=a;nearest=d}
        }
      }
    }
    this.kit.remove()
    if(safe)h.go(safe,h.g.walker.yaw)
  }
  private clearGuide(){
    if(this.guide)this.h.call('guide:clear',this.guide)
    this.guide=''
  }
  leave(){
    if(!this.closed&&this.kind==='stamps'){
      this.cost+=45
      this.h.say('使用传送 · 加时 45 秒')
    }
  }
  private releasePet(){
    if(this.active)this.active.present(this.h.g.studio.camera.position,this.h.g.life.density)
    this.active=undefined
  }
  private fail(reason:string){
    if(!this.closed)this.h.finish(0,0,reason,0)
  }
  private win(){
    const spent=this.elapsed+this.cost
    const score=this.film?.score??Math.floor(clamp(1200-300*spent/this.game[3]+1e-6,1,1199))
    const stars=score>=900?3:score>=650?2:1
    const line=this.film?'四景连拍 · 构图 '+score+' 分':
      this.game[1]+' · '+spent.toFixed(1)+' 秒'+(this.cost?'（含加时 '+this.cost+' 秒）':'')+' · '+score+' 分'
    this.h.finish(stars,stars*2,line,score)
  }
  private collect=()=>{
    if(this.closed)return
    const i=this.focus,b=this.steps[i]
    if(this.visited&(1<<i))return
    this.visited|=1<<i
    this.done++
    this.hint=false
    if(this.pick===i){this.pick=-1;this.clearGuide()}
    if(b.prop)b.prop.visible=false
    if(this.kind==='cats'){
      this.h.g.walker.greet()
      this.pets[i].greet(this.h.pos)
      this.calm=0
    }
    if(this.kind==='bells'){
      this.relative.copy(b.at).y+=1.22
      this.h.g.walker.greet('pick',this.relative)
      this.h.cue('bell',b.at,1)
    }
    else this.h.cue('play:chime',b.at,.74)
    if(this.done>=this.steps.length){this.win();return}
    if(this.kind==='grove')this.h.say('找到了 · '+b.name,1100)
    else if(this.kind==='stamps')this.h.say('已盖章 · '+b.name,1100)
    else if(this.kind==='dive'||this.kind==='cats'||this.kind==='bells')this.h.say('已找到 · '+b.name,1100)
    this.hold=0
  }
  private select(){
    if(!this.loose)return this.done
    const p=this.h.pos
    let n=-1,best=Infinity
    for(let i=0;i<this.steps.length;i++){
      if(this.visited&(1<<i))continue
      const d=this.steps[i].at.distanceTo(p)
      const value=d<(this.kind==='stamps'?4.5:3)?d-1e4:i===this.pick?-1:d
      if(value<best){best=value;n=i}
    }
    return n
  }
  private status(detail:string){
    this.h.status(this.game[1]+'　'+this.done+' / '+this.steps.length+'　'+Math.floor(this.elapsed+this.cost)+' 秒',
      detail,this.done/this.steps.length,80)
  }
  page(p:Page){
    p.section('进行中 · '+this.game[1])
    p.text(this.game[2])
    if(this.kind==='grove'){
      p.text(this.steps[this.done].hint!)
      p.button(this.hint?'方向提示已打开':'给我方向 · 加时 12 秒',()=>{
        if(!this.hint){this.hint=true;this.cost+=12}
        this.h.resume()
      },this.hint,this.hint)
    }
    if(this.loose){
      p.text('可指定下一处目标。抵达其他地点时也能先完成那里。')
      for(const [i,b] of this.steps.entries()){
        const yes=!!(this.visited&(1<<i)),active=this.pick===i
        p.item(b.name,b.hint??Math.round(gap(this.h.pos,b.at))+' 米',()=>{
          this.pick=active?-1:i
          if(this.kind==='stamps'){
            this.clearGuide()
            if(!active)this.h.call('guide',b.at,this.guide='打卡 · '+b.name)
          }
          this.h.resume()
        },yes?'已完成':active?'取消指引':'指引',yes)
      }
    }
    p.button('回到挑战',()=>this.h.resume())
  }
  private aquatic(b:Stop,t:number){
    const {h}=this
    const deep=h.call<boolean>('waters:diving')
    const depth=h.call<number>('waters:depth')||0
    const cave=this.kind==='falls',inside=cave&&h.call<boolean>('waters:falls')
    const d=gap(h.pos,b.at),target=b.depth??WATER-b.at.y
    const delta=target-depth
    const up=this.key('Space'),down=this.key('ControlLeft')
    // The shared screen marker is anchored at shoulder level.
    this.relative.copy(b.at)
    this.relative.y-=1.02
    h.target(this.relative,b.name)
    if(b.prop){
      b.prop.position.y=b.at.y+.066*sin(t*2.3)
      b.prop.rotation.y=t*.37
    }
    if(cave&&this.done===4){
      this.status('沿蓝灯返回水帘外，按 '+up+' 上浮')
      if(!inside&&depth<.42&&d<4.3&&(h.g.walker.swimming||this.foot))this.collect()
      return
    }
    if(!deep){
      this.status('游入水中，按 '+this.key('KeyO')+' 潜水 · '+down+' 下潜，'+up+' 上浮')
      return
    }
    const adjust=abs(delta)<.85?'深度合适':delta>0?down+' 下潜':up+' 上浮'
    const air=h.call<number>('waters:air')
    this.status((cave&&this.done===3?'沿蓝灯游出 · ':adjust+' · ')+depth.toFixed(1)+' / '+target.toFixed(1)+' 米'+
      (Number.isFinite(air)?' · 氧气 '+Math.ceil(air*100)+'%':''))
    if(cave){
      if(this.done===0){if(depth>=4.58&&(d<1.94||inside))this.collect();return}
      if(this.done===1){if(inside)this.collect();return}
      if(this.done===2&&!inside)return
      if(this.done===3){if(!inside&&d<2.63&&h.pos.z> -116.4)this.collect();return}
    }
    if(d<1.93&&abs(delta)<.96)h.offer('拾取'+b.name,this.collect,89)
  }
  private cat(b:Stop,d:number,dt:number){
    const {h}=this,pet=this.pets[this.focus]
    if(this.active!==pet){
      this.releasePet()
      this.active=pet
      this.calm=0
    }
    // Give the player an area to search. Only identify the actual bench
    // after they find the neighbourhood. Keep the cat's own gaze animation.
    if(d>12){
      const angle=pet.mesh.rotation.y
      this.relative.set(b.at.x+sin(angle)*5.7,b.at.y,b.at.z+sin(angle+half)*5.7)
      h.target(this.relative,'找找附近的长凳')
    }
    const near=d<2.18&&height(h.pos,b.at)<1.21
    if(this.foot&&near&&h.g.walker.motion.speed<1.76)this.calm+=dt
    else this.calm=0
    this.status(near?'停一停，等'+b.name+'抬头':b.hint+' · 找长凳上的'+b.name)
    if(this.calm>.58)h.offer('向'+b.name+'打招呼',this.collect,88)
  }
  private platforms(b:Stop,d:number,dt:number){
    const {h,kind}=this,w=h.g.walker
    h.target(b.at,b.name)
    if(h.g.active)return this.fail('本段需要步行完成。')
    if(kind==='lava'){
      this.status('朝蓝台跳 · '+this.key('ShiftLeft')+' 冲刺 ＋ '+this.key('Space')+' 起跳')
      if(!this.foot&&!w.swimming)return
      const body=this.city.space.ground(h.pos.x,h.pos.z,h.pos.y+.02).body
      if(!body||!this.kit.g.space.all.includes(body))this.fail('脚碰到了地面 · 已过 '+this.done+' 台')
      else if(body===b.pad)this.collect()
      return
    }
    if(kind==='ridge'){
      this.status(b.hint!)
      if(!this.foot&&!w.swimming)return
      const body=this.city.space.ground(h.pos.x,h.pos.z,h.pos.y+.02).body
      if(!body||h.pos.y<5||body.feature!=='roof'&&!this.kit.g.space.all.includes(body)){
        return this.fail('离开了屋脊 · 已过 '+this.done+' 段')
      }
      if(d<=b.radius!&&height(h.pos,b.at)<1.42)this.collect()
      return
    }
    const previous=this.steps[this.done-1]
    if(previous&&h.pos.y<previous.at.y-3.3){
      this.cost+=10
      if(this.go(previous.at,atan2(b.at.x-previous.at.x,b.at.z-previous.at.z)))h.say('回到'+previous.name+' · 加时 10 秒')
      return
    }
    const last=this.done===this.steps.length-1
    this.status(Math.floor(h.pos.y)+' 米 · '+b.hint)
    if(this.foot&&d<=b.radius!&&height(h.pos,b.at)<1){
      this.hold+=dt
      if(!last||this.hold>.42)this.collect()
    }else this.hold=0
  }
  tick(dt:number,t:number){
    const {h,kind}=this
    if(this.closed||!h.playable)return
    if(this.film){
      this.film.exit()
      h.status('一镜到底','按 '+this.key('KeyP')+' 进入自由摄影，连拍四景。途中不要退出。',0,80)
      return
    }
    this.elapsed+=dt
    if(this.approach){
      const a=this.approach
      const arrived=this.kind==='ridge'?h.pos.y>8.5&&gap(h.pos,a.at)<4:
        inReach(h.pos,a.at,a.radius??1.06,this.kind==='lava'?.08:.59)
      if(!this.foot||!arrived){
        h.target(a.at,a.name)
        this.status(a.hint!)
        return
      }
      this.approach=undefined
    }
    this.focus=this.select()
    const b=this.steps[this.focus],d=gap(h.pos,b.at)
    switch(kind){
      case 'ridge':
      case 'tower':
      case 'lava':
        h.use('KeyF')
        this.platforms(b,d,dt)
        break
      case 'grove':
        this.status(b.hint!)
        if(this.hint)h.target(b.at,b.name)
        if(this.foot&&d<(b.radius??1.86)&&height(h.pos,b.at)<.9)
          h.offer('辨认 · '+b.name,this.collect,87)
        break
      case 'cats':this.cat(b,d,dt);break
      case 'bells':
        for(let i=0;i<this.steps.length;i++){
          const prop=this.steps[i].prop!
          if(prop.visible)prop.rotation.x=.17*sin(2.1*t+i)
        }
        if(d>7)h.target(b.at,'循铃声靠近')
        this.status(b.name+' · '+(d<7?'注意长廊两侧的彩色短笺':'沿二层长廊前进'))
        if(d<12&&t>=this.chime){
          h.cue('bell',b.at,.23)
          this.chime=t+.77+d*.13
        }
        if(this.foot&&inReach(h.pos,b.at,2.03,.9))h.offer('收集'+b.name,this.collect,88)
        break
      case 'stamps':{
        h.target(b.at,this.pick===this.focus&&this.guide?this.guide:b.name)
        this.status('下一站 · '+b.name+'　按 '+this.key('KeyJ')+' 在详情中改选')
        if(inReach(h.pos,b.at,4.12,1.62)&&!h.g.transferring){
          if(h.g.active?abs(h.g.active.speed)<1.8:this.foot&&h.g.walker.motion.speed<1.8)
            h.offer('盖章 · '+b.name,this.collect,89)
          else this.status('在'+b.name+'停稳后盖章')
        }
        break
      }
      case 'falls':
      case 'dive':this.aquatic(b,t);break
    }
  }
  frame(){
    this.film?.frame()
    const {g}=this.h
    if(this.active&&g.life.density<=.03)this.active.present(g.studio.camera.position,1)
  }
  shutter(){
    if(!this.film||!this.h.g.lens.photo||this.closed)return
    if(this.film.take()){
      this.h.resume()
      this.win()
    }
    return true
  }
}

export default function explore(h:Campus):Module{
  let session:Journey|undefined
  function start(game:Game,retry=false){
    const kind=game[0],id=tag(kind)
    const at=entries[kind]
    const radius=kind==='lava'?1.18:kind==='tower'||kind==='film'?1.55:kind==='ridge'||kind==='bells'?1.68:2.15
    if(h.book?.(id,game[1],at,()=>start(game),radius))return
    const current=new Journey(h,game)
    const cancel=()=>{
      current.clear()
      if(session===current)session=undefined
    }
    if(!h.begin({id,title:game[1],travel:kind==='stamps',cancel,retry:()=>start(game,true)}))return
    session=current
    current.start(at,retry)
  }
  function draw(p:Page){
    p.title('校园探索','接取后自行前往起点，进入光圈自动开始。按 '+h.g.input.label('KeyJ')+' 可取消。')
    if(session){session.page(p);return}
    for(const [i,game] of games.entries()){
      if(i===0)p.section('飞檐与跳台')
      if(i===2)p.section('寻迹与收集')
      if(i===7)p.section('环校与登高')
      const saved=h.call<{stars:number;score:number}|undefined>('record',tag(game[0]))
      const badge=h.pending?.id===tag(game[0])?'待到场':saved?.stars?'★'.repeat(saved.stars)+' '+saved.score:'接取'
      p.item(game[1],game[2]+(game[3]?' 三星 '+game[3]+' 秒内。':' 三星需 900 分。'),()=>start(game),badge,!h.free||!!h.pending)
    }
  }
  h.app('explore','校园探索','飞檐、竹径、水下秘境与九区巡游',draw)
  h.on('photo',()=>session?.shutter())
  return {
    tick(dt,t){
      if(session)session.tick(dt,t)
      else if(h.free&&h.pos.y>26.5&&!h.g.active&&h.g.walker.grounded&&hypot(h.pos.x-182,h.pos.z+10)<19)
        h.offer('下阁 · 返回星桥外梯',()=>h.go(towerStart,half))
    },
    frame(){session?.frame()},
    leave(){session?.leave()}
  }
}
