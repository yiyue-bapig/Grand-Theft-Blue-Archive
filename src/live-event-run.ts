import type {Object3D,Vector3} from 'three'
import type {Campus} from './campus-api'
import type {Site} from './live-event-sites'
import type {Carry} from './kisaki-motion'
import {shades,type Art} from './live-event-art'
import {abs,atan2,cos,hypot,max,min,PI,sat,sin,vec,type Pt} from './math'
import {WATER} from './render'

type Item={pos:Vector3;form:{label:string};held:boolean;removed:boolean;car?:unknown}
type Complete=(stars:number,score:number,msg:string)=>void
type Step=(dt:number)=>void
const decor:Record<string,string>={
  fruit:'cart',taxi:'bike',cat:'basket',sale:'sign1',race:'flag',rescue:'flag',works:'sign2',bag:'flag',
  ball:'basket',rain:'umbrella',boat:'flag',tea:'basket',music:'drum',food:'meal',paper:'sign1',
  light:'lit0',cycle:'bike',run:'flag',fish:'flag',star:'scope'
}
const flat=(a:Vector3,b:Vector3)=>hypot(a.x-b.x,a.z-b.z)
const close=(a:Vector3,b:Vector3,d:number)=>abs(a.y-b.y)<1.42&&flat(a,b)<d
const point=(p:Vector3):Pt=>[p.x,p.y+.03,p.z]
function nearest(at:Vector3,points:Vector3[],done:Set<number>){
  let best=Infinity,n=-1
  for(let i=0;i<points.length;i++)if(!done.has(i)){
    const d=points[i].distanceToSquared(at)
    if(d<best){n=i;best=d}
  }
  return n
}
function shuffled(){
  const a=[0,1,2]
  for(let i=2;i>0;i--){
    const j=Math.floor(Math.random()*(i+1)),k=a[i]
    a[i]=a[j];a[j]=k
  }
  return a
}

export class Encounter {
  readonly id:string
  readonly host:string
  readonly sign:Object3D
  private halo?:Object3D
  private guests=new Set<string>()
  private loose:Item[]=[]
  private settled=false
  private grade=1
  private penalty=0
  private pause=0
  private seconds=0
  private held?:Object3D
  private grip={kind:'box',left:vec(),right:vec()} as const
  private execute?:Step
  private complete!:Complete
  private readonly g
  constructor(private h:Campus,readonly site:Site,private art:Art){
    this.g=h.g
    const {s,at}=site
    this.id=s.id
    this.host='events:'+s.id
    const side=s.id==='race'?3.7:s.id==='music'?1.12:s.id==='ball'||s.id==='fruit'?0:1.26
    this.sign=art.add(decor[s.id],at,[0,.034,side])
    if(this.id==='fruit'){this.sign.rotation.z=-1.23;this.sign.position.y+=.47}
    if(this.id==='taxi')this.sign.rotation.z=.76
    // A tipped cart moves its mesh pivot upward. The host still stands on
    // the street, so resolve her feet from the site rather than the prop.
    this.guest('',at.clone().add(vec(-1.42,0,side)),s.id==='taxi'?'等车同学':'活动同学')
    h.call('friend:react',at,s.id==='music'?'dance':'watch',12)
  }
  private guest(suffix:string,at:Vector3,name:string){
    const key=this.host+suffix
    const spot=this.h.call<Vector3|null>('friend:guest',key,at,name)
    if(spot)this.guests.add(key)
    return spot
  }
  destroy(){
    this.settled=true
    const m=this.g.walker.motion as {carry?:Carry}
    if(m.carry===this.grip)delete m.carry
    for(const o of this.loose)this.h.call('object:remove',o)
    for(const k of this.guests)this.h.call('friend:remove',k)
    this.loose.length=0;this.guests.clear()
    this.art.destroy()
  }
  impact(strength:number){
    if(this.id==='taxi'||this.id==='race'||this.id==='cycle'){
      this.penalty+=min(.13,strength*.012)
      this.h.say('碰撞扣分，留意路口',1000)
    }
  }
  start(complete:Complete){
    this.complete=complete
    this.halo=this.art.add('halo',this.site.at)
    this.execute=this.play()
    if(!this.execute&&!this.settled)this.end('现场物件不足，请清理道具后重试',false)
  }
  tick(dt:number){
    if(this.settled)return
    this.pause=max(0,this.pause-dt)
    this.seconds+=dt
    if(this.seconds>=this.site.s.limit){this.end('本次活动已结束，未在时限内完成',false);return}
    if(this.halo)this.halo.visible=false
    this.execute?.(dt)
  }
  private end(msg:string,success=true){
    if(this.settled)return
    this.settled=true
    const quality=sat(this.grade-this.penalty)
    const left=sat(1-this.seconds/this.site.s.limit)
    const score=success?Math.round(100+quality*580+left*320):0
    const stars=score>=805?3:score>=610?2:score?1:0
    if(stars)this.h.call('friend:react',this.h.pos,'cheer',14)
    this.complete(stars,score,msg+' · '+this.seconds.toFixed(1)+' 秒')
  }
  private good(at?:Vector3){
    if(at&&!this.g.active)this.g.walker.greet('pick',at)
    this.h.cue('play:hit')
  }
  private miss(label:string,loss=.06){
    if(this.pause>0)return
    this.penalty+=loss;this.pause=.44
    this.h.cue('play:miss')
    this.h.say(label,1100)
  }
  private guide(q:Vector3,label:string,detail:string,fraction:number,radius=1){
    const {h,halo}=this
    if(this.g.active&&this.id!=='cycle'&&this.id!=='race'&&this.id!=='taxi'&&this.id!=='fish'&&this.id!=='boat'&&this.id!=='run')detail='请先停稳下车 · '+detail
    h.target(q,label)
    h.status(this.site.s.name+' · '+Math.ceil(this.site.s.limit-this.seconds)+' 秒',detail,sat(fraction),81)
    if(halo&&radius>0){
      halo.visible=true;halo.position.copy(q);halo.position.y+=.075
      halo.scale.set(radius,1,radius)
    }
  }
  private act(q:Vector3,label:string,fn:()=>void,r=1.94,vehicle=false){
    if(this.pause<=0&&close(this.h.pos,q,r)&&(vehicle||!this.g.active&&this.g.walker.grounded)){
      // Leave the ordinary put-down action available at the goal. Taking
      // priority here strands the player with both hands full.
      if(!vehicle&&!this.loose.length&&this.h.call('object:held')){
        this.h.status(this.site.s.name,'放下手中的物品再继续',undefined,82)
        return
      }
      this.h.offer(label,()=>{if(!this.settled)fn()},87)
    }
  }
  private carry(o:Object3D){
    this.held=o
    this.after()
  }
  after(){
    const o=this.held
    if(!o)return
    const {walker:w}=this.g,m=w.motion as typeof w.motion&{carry?:Carry}
    o.visible=!this.g.active&&!this.g.transferring&&!w.swimming&&!this.h.call('object:held')
    if(!o.visible)return
    const dx=sin(w.yaw),dz=cos(w.yaw),wide=this.id==='cat'?.126:this.id==='bag'?.17:.22
    o.position.set(w.pos.x+.346*dx,w.pos.y+.788-(m.crouch??0)*.18,w.pos.z+.346*dz)
    o.rotation.y=w.yaw+PI
    this.grip.left.set(o.position.x+dz*wide,o.position.y+.14,o.position.z-dx*wide)
    this.grip.right.set(o.position.x-dz*wide,o.position.y+.14,o.position.z+dx*wide)
    if((!m.grips||m.grips.kind==='brace')&&!m.carry)m.carry=this.grip
  }
  private summon(kind:'sedan'|'cycle'|'boat'){
    const g=this.g,{h,site:{at}}=this
    const ok=kind==='sedan'?!!g.fleet.active:(h.call<string>('ride:model')||g.active?.kind)===kind
    if(ok)return true
    const name=kind==='sedan'?'汽车':kind==='cycle'?'自行车':'游船'
    this.guide(at,'集合点',g.active?'请先下车，换乘'+name:'回到起点，按互动键召唤'+name,0)
    this.act(at,'召唤'+name,()=>{
      if(!h.summon(kind))h.say('没有足够空间，往开阔处走几步再试')
    },8)
    return false
  }
  private play():Step|undefined{
    switch(this.id){
      case 'fruit':case 'ball':case 'works':case 'rain':return this.cargo()
      case 'sale':case 'light':case 'bag':return this.sequence()
      case 'taxi':case 'race':case 'cycle':case 'run':return this.course()
      case 'cat':return this.cat()
      case 'tea':return this.tea()
      case 'food':return this.food()
      case 'paper':return this.paper()
      case 'rescue':return this.rescue()
      case 'music':return this.music()
      case 'star':return this.star()
      case 'fish':return this.fish()
      case 'boat':return this.boat()
    }
  }

  // Physical props always belong to this run, including after being dropped,
  // thrown or loaded into a car. A matching prop from the sandbox cannot score.
  private cargo():Step|undefined{
    const {h,site:{at,pts},id}=this
    const works=id==='works',rain=id==='rain',ball=id==='ball'
    const names=works?['barrier','barrier']:rain?['umbrella','umbrella']:ball?['basketball','football']:['orange','pear','orange']
    const count=names.length,done=new Set<number>(),carried=new Set<number>()
    const origins=rain?[at.clone().add(vec(-.58,0,0)),at.clone().add(vec(.58,0,0))]:pts
    const targets=works?pts.slice(2,4):rain?pts.map((p,i)=>this.guest(':'+i,p,'等伞同学')??p):names.map(()=>at)
    const checks=works?targets.map(q=>this.art.add('halo',q,[0,.08,0])):[]
    const detour=works?this.art.add('sign2',pts[4],[0,.14,0]):undefined
    if(detour)detour.rotation.z=-PI*.49
    let posted=false
    const props=this.loose
    for(let i=0;i<count;i++){
      const o=h.call<Item|undefined>('object:add',names[i],point(origins[i]))
      if(!o)return
      props.push(o)
      if(id==='fruit')h.call('object:kick',o,[.56-i*.44,.87,.33])
    }
    const turnIn=(i:number,thrown=false)=>{
      const o=props[i]
      if(done.has(i)||o.removed||!carried.has(i))return
      if(works){
        if(!h.call('object:move',o,point(targets[i])))return
        checks[i].visible=false
      }else{
        if(!h.call('object:remove',o))return
        if(rain){
          this.art.add('umbrella',targets[i],[.24,.18,0])
          h.call('friend:move',this.host+':'+i,targets[i],'wave',h.pos)
        }
      }
      if(thrown){this.penalty-=.075;h.say('远投命中 · 加分',1200)}
      done.add(i)
      this.good()
      if(done.size===count&&!works)this.end(rain?'两位同学都领到雨伞':ball?'两只球已回框':'散落水果全部收回')
    }
    return dt=>{
      if(posted&&detour){
        detour.rotation.z=min(0,detour.rotation.z+dt*2.35)
        if(!detour.rotation.z)this.end('两道路障和绕行牌就位')
        return
      }
      const held=h.call<Item|undefined>('object:held')
      let best=Infinity,n=-1
      for(let i=0;i<count;i++){
        const o=props[i],dest=targets[i]
        if(done.has(i)){
          if(works&&(o.held||o.car||!close(o.pos,dest,.84))){
            done.delete(i);checks[i].visible=true
          }else continue
        }
        if(o.removed){this.end('道具已不在现场，请重试',false);return}
        if(o===held){n=i;carried.add(i);best=-1;continue}
        if(!o.car&&!o.held){
          if(ball&&carried.has(i)&&flat(o.pos,dest)<.51&&abs(o.pos.y-dest.y)<.69){
            turnIn(i,flat(h.pos,dest)>2.6)
            if(this.settled)return
            continue
          }
          if(o.pos.y<WATER+.05||o.pos.distanceToSquared(origins[i])>53**2){
            h.call('object:move',o,point(origins[i]));this.penalty+=.02
          }
        }
        const d=o.pos.distanceToSquared(h.pos)
        if(d<best){best=d;n=i}
      }
      if(done.size===count){
        this.guide(pts[4],'绕行牌','施工线已封好 · 在路边立起绕行牌',.88)
        this.act(pts[4],'立起绕行牌',()=>{posted=true;this.good()})
        return
      }
      if(n<0)return
      const o=props[n],has=held===o,q=has?targets[n]:o.pos
      const text=has?(works?'对准施工线放好路障':rain?'把伞交给同学':ball?'放入球框，也可投进框里':'把水果放回小车'):'拿起'+o.form.label
      this.guide(q,text,(held&&!has?'请先放下手里的物品':o.car?'从车上卸下道具':text)+' · '+done.size+'/'+count,done.size/count,has?1:0)
      if(has)this.act(q,text,()=>turnIn(n),works?1.56:2.1)
      else if(!held&&!o.car)this.act(q,text,()=>{
        if(h.call('object:take',o))carried.add(n)
        else h.say('请靠近物品并腾出手')
      })
    }
  }

  private sequence():Step{
    const {h,art,id,site:{at,pts}}=this
    const bag=id==='bag',light=id==='light',paint=shuffled(),order=shuffled()
    const markers=pts.map((p,i)=>art.add((bag?'bag':light?'lamp':'sign')+paint[i],p))
    const word=bag?'书包':light?'灯笼':'特价摊',done=new Set<number>()
    const prompt=order.map(i=>shades[paint[i]]).join(' → ')
    let memorise=bag?0:3.5
    return dt=>{
      if(bag&&done.size){
        const held=markers[order[0]]
        this.carry(held)
        this.guide(at,'失主','带回'+shades[paint[order[0]]]+'书包',.65)
        this.act(at,'归还书包',()=>this.end('物归原主'))
        return
      }
      let n=nearest(h.pos,pts,done)
      const want=order[done.size]
      if(this.penalty>=.12||this.seconds>this.site.s.limit*.55)n=want
      memorise=max(0,memorise-dt)
      const detail=bag?'寻找'+shades[paint[want]]+word:memorise?'记住顺序 · '+prompt:
        '第 '+(done.size+1)+' 处 · '+(this.penalty>=.12?'提示 '+shades[paint[want]]:'按记忆选择颜色')
      this.guide(pts[n],shades[paint[n]]+word,detail,done.size/3)
      if(memorise)return
      this.act(pts[n],(bag?'辨认':light?'点亮':'盖章')+shades[paint[n]]+word,()=>{
        if(n!==want){this.miss('颜色不对，换一处试试');return}
        done.add(n);this.good(pts[n])
        if(!bag){
          markers[n].visible=false
          art.add('lit'+paint[n],pts[n])
          if(done.size===3)this.end(light?'夜市灯笼全部点亮':'三摊联章 · 商会采购补贴已登记')
        }
      })
    }
  }
  private course():Step{
    const {h,g,art,id,site:{at,pts}}=this,run=id==='run',cycle=id==='cycle',taxi=id==='taxi',race=id==='race'
    const total=pts.length
    let stage=0,green=0,launched=false,park=0,balanced=0,riding=0,lastSpeed=0,charge=0
    const red=race?art.add('red',at,[0,.02,-1.7]):undefined
    const gates=pts.map((q,i)=>{
      const jump=run&&(i===1||i===3)
      const edge=race&&i>=4?-2.58:race||taxi?2.58:1.26
      const gate=art.add(jump?'hurdle':'flag',q,jump?[0,0,0]:[0,.035,edge])
      gate.visible=i<2
      return gate
    })
    const pass=()=>{
      gates[stage++].visible=false
      if(stage+1<total)gates[stage+1].visible=true
    }
    if(taxi)this.guest(':to',pts[total-1].clone().add(vec(0,0,3.56)),'接站同学')
    if(cycle||run)this.guest(':to',pts[total-1].clone().add(vec(1.2,0,0)),'终点同学')
    const lead=()=>{
      const q=pts[stage].clone()
      q.x+=1.36
      h.call('friend:move',this.host,q)
    }
    if(run)lead()
    return dt=>{
      if(run&&g.active){this.guide(at,'起跑处','请下车，徒步完成晨跑',stage/total);return}
      if(!run&&!this.summon(cycle?'cycle':'sedan'))return
      const speed=abs(g.active?.speed??0)
      if(race&&!launched){
        if(!green)green=this.seconds+2.5+Math.random()*1.5
        if(this.seconds<green){
          if(flat(h.pos,at)>8){
            green=0;this.miss('抢跑扣分，回到起点再发车',.1)
          }
          this.guide(at,'起跑线',flat(h.pos,at)>8?'回到起点':'等绿灯 · '+Math.ceil(green-this.seconds),0,3.5)
          return
        }
        this.sign.visible=red!.visible=false;art.add('go',at,[0,.02,-1.7])
        launched=true;h.cue('play:start')
      }
      if(taxi){
        if(stage===0){
          this.guide(pts[0],'上车点',speed>.71?'在路口减速停车':'停车接同学上车',0,3)
          if(speed<=.71)this.act(pts[0],'邀请同学上车',()=>{
            if(h.call('friend:board',this.host)){
              this.guests.add(this.host);pass();this.good()
            }else h.say('需要空余的乘客座位')
          },6,true)
          return
        }
        if(!h.call('friend:seated',this.host)){
          this.end('乘客已离车，请重新接送',false);return
        }
        if(lastSpeed-speed>dt*9)charge+=dt
        lastSpeed=speed
      }
      const q=pts[stage],jump=run&&(stage===1||stage===3),last=stage===total-1
      const stop=(cycle||taxi)&&last,rad=run?1.95:cycle?2.58:4.15
      if(cycle&&speed>.2){riding+=dt;if(speed>=3.5&&speed<=7.7)balanced+=dt}
      const detail=jump?'跳过矮栏 · 提前两米起跳':stop?'在终点停稳 1 秒':cycle?'蓝区 13–28 公里/时 · 当前 '+Math.round(speed*3.6):
        taxi?'保持平稳 · 避免急刹':race&&stage===4?'前方调头，向左回转':run?'沿西桥前进':'按顺序通过路标'
      this.guide(q,jump?'越栏':stop?'终点':(stage+1)+' / '+total,detail,stage/total,rad)
      if(!close(h.pos,q,rad)){park=0;return}
      if(race&&stage!==4){
        const car=g.active!
        if(car.speed*sin(car.yaw)*(stage>4?-1:1)<.5){
          h.status('街头折返赛','请沿赛道方向驶过标志',stage/total,82)
          return
        }
      }
      if(jump&&(g.walker.grounded||h.pos.y-q.y<.30||flat(h.pos,q)>.86))return
      if(stop){
        park=speed<.76?park+dt:0
        if(park<1)return
      }
      pass()
      if(!last){if(run)lead();this.good();return}
      if(cycle)this.grade=.39+.61*balanced/max(1,riding)
      if(taxi){
        if(!h.call('friend:drop',this.host,q.clone().add(vec(0,0,4)))){
          this.end('未能在终点安全下车',false);return
        }
        this.guests.delete(this.host)
        this.penalty+=min(.29,charge*.085)
      }
      this.end(taxi?'已将同学送到东桥':cycle?'蓝区骑行 '+Math.round(100*balanced/max(1,riding))+'%':run?'两次越栏完成':'大道折返冲线')
    }
  }

  private cat():Step{
    const {h,g,site:{at,pts}}=this
    const cat=this.art.add('cat',pts[2])
    cat.rotation.y=PI*.5
    let stage=0,calm=0
    return dt=>{
      this.art.catPose(cat,dt,this.seconds,stage===3)
      if(stage===3){
        this.carry(cat)
        this.guide(at,'阶下猫窝','沿雨棚折返，抱回阶下猫窝',.83)
        this.act(at,'让小猫回窝',()=>this.end('小猫安全回到猫窝'))
        return
      }
      const q=pts[stage]
      if(stage<2){
        this.guide(q,stage?'雨棚':'彩阶',stage?'上到条纹棚顶，再向左走':'对准彩阶按跳跃攀上',stage/4)
        if(!g.active&&close(h.pos,q,1.65)&&h.pos.y>=q.y-.32){stage++;this.good()}
        return
      }
      const near=close(h.pos,q,2.2)
      if(near){
        cat.rotation.y=atan2(h.pos.x-q.x,h.pos.z-q.z)
        if(g.walker.vel.lengthSq()>5&&calm>.18){this.miss('太快了，停下来等一等',.035);calm=0}
      }
      calm=near&&g.walker.grounded&&g.walker.vel.lengthSq()<2.25?min(1.2,calm+dt):max(0,calm-dt)
      this.guide(q,'小猫','缓步靠近 · 等它安心 '+Math.floor(calm*100/1.2)+'%',.5+.25*calm/1.2)
      if(calm>=1.2)this.act(q,'抱起小猫',()=>{stage=3;this.good(q)},2.2)
    }
  }
  private tea():Step{
    const {h,site:{pts,at}}=this
    const leaves=pts.map(p=>this.art.add('tea',p))
    let n=0,value=0
    return ()=>{
      if(n===3){
        this.guide(at,'收运棚','三簇嫩芽 · 送回收运棚',.83)
        this.act(at,'交茶过秤',()=>{
          this.grade=.38+.62*value/3
          this.end('鲜叶品质 '+Math.round(100*value/3)+'%')
        })
        return
      }
      const q=pts[n],open=.5+.5*sin(this.seconds*3.1+n*2.2)
      leaves[n].scale.setScalar(.76+.55*open)
      this.guide(q,'嫩芽 '+(n+1)+'/3','舒展度 '+Math.round(100*open)+'% · 八成以上为佳',open)
      this.act(q,'摘下茶芽',()=>{value+=open;leaves[n++].visible=false;this.good(q)})
    }
  }
  private food():Step{
    const {h,site:{at,pts}}=this
    const receivers=pts.map((p,i)=>this.guest(':'+i,p,i?'糖铺同学':'茶铺同学')??p)
    const done=new Set<number>()
    let picked=false,heat=1,value=0
    return dt=>{
      if(!picked){
        this.guide(this.sign.position,'热餐','拿上两份热餐，先去茶铺或糖铺都行',0)
        this.act(this.sign.position,'取两份热餐',()=>{picked=true;this.good(this.sign.position)})
        return
      }
      this.carry(this.sign)
      heat=max(0,heat-dt*(.018+h.g.climate.rain*.006))
      const n=nearest(h.pos,receivers,done),q=receivers[n]
      this.guide(q,n?'糖铺':'茶铺','已送 '+done.size+'/2 · 餐温 '+Math.round(26+64*heat)+'℃',heat)
      this.act(q,'当面交餐',()=>{
        done.add(n);value+=heat
        h.call('friend:move',this.host+':'+n,q,'cheer',h.pos)
        if(done.size===2){this.grade=.4+.3*value;this.end('两份餐点均已送达')}
        else{this.sign.scale.y=.72;this.good()}
      })
    }
  }
  private paper():Step{
    const {h,g,site:{pts}}=this
    const pages=pts.map(p=>this.art.add('paper',p))
    const pos=pages.map(o=>o.position),done=new Set<number>()
    let phase=0
    return dt=>{
      const wind=g.climate.windStrength
      phase+=dt*(1.68+.85*wind)
      for(let i=0;i<pages.length;i++)if(!done.has(i)){
        const t=phase+i*1.74,o=pages[i],b=pts[i]
        o.position.set(b.x+(.74+wind)*sin(.74*t),b.y+.11+1.75*abs(sin(t*.66)),b.z+1.12*cos(.94*t))
        o.rotation.set(.36*sin(t),t,.62*cos(t*1.5))
      }
      const n=nearest(h.pos,pos,done),q=pos[n]
      const low=q.y-pts[n].y<1.28
      this.guide(q,'散页',low?'趁现在接住 · '+done.size+'/4':'跟住散页，等它落下',done.size/4,0)
      if(low)this.act(q,'接住散页',()=>{
        if(q.y-pts[n].y>.8)this.penalty-=.027
        done.add(n);pages[n].visible=false
        if(done.size===4)this.end('四页文件已收齐')
        else this.good(q)
      },1.74)
    }
  }
  private rescue():Step{
    const {site:{pts,car},h,art}=this
    const kit=art.add('kit',pts[0])
    let n=0
    return ()=>{
      if(!car||car.wear.disabled||!car.body.active||car.pos.distanceToSquared(pts[3])>.7||this.g.fleet.active===car){
        this.end('目标车已离开维修位置',false);return
      }
      if(n>0)this.carry(kit)
      const q=pts[n],charge=.5+.5*sin(this.seconds*3.74)
      const label=['拿起维修箱','检查车身左侧','接通电源'][n]
      const ok=charge>=.46&&charge<=.84
      this.guide(q,label,n<2?label:(ok?'绿区 · ':'等待绿区 · ')+Math.round(charge*100)+'%（46–84%）',n<2?n/3:charge)
      this.act(q,label,()=>{
        if(n<2){n++;this.good(q);return}
        if(!ok){this.miss('未接通，等电量进入绿区');return}
        if(!h.call('car:repair',car)){this.end('车辆已移出现场',false);return}
        this.grade=1-.67*abs(charge-.65)
        this.end('车辆重新启动')
      },1.55)
    }
  }
  private music():Step{
    const {h,sign}=this
    const q=sign.position.clone()
    const beats=[2,3.16,4.32,5.14,6.3,7.12],total=beats.length
    let i=0,hit=0,quality=0,struck=false,cue=false,playing=0
    return dt=>{
      if(!playing){
        if(this.g.active||!this.g.walker.grounded||!close(h.pos,q,2.53)||h.call('object:held')){
          this.guide(q,'街鼓','空手站到鼓前，准备跟拍',0)
          return
        }
        h.call('friend:move',this.host,this.site.at.clone().add(vec(-1.9,0,.85)),'dance',this.site.at)
      }
      playing+=dt
      const diff=playing-beats[i]
      if(diff>.32){
        if(!struck)h.cue('play:miss')
        i++;struck=cue=false
        if(i===total){
          this.grade=quality/total
          this.end('节拍命中 '+hit+'/'+total,hit>=4);return
        }
      }
      const d=playing-beats[i],open=abs(d)<.265
      if(d>=0&&!cue){cue=true;h.cue('play:count')}
      const r=.46+min(1.38,abs(d)*1.3)
      this.guide(q,'街鼓',(struck?'命中':open?'现在敲鼓':'光环收拢再敲')+' · '+hit+'/6 · 至少 4 拍',sat(1-abs(d)),r)
      if(this.halo)this.halo.position.y=q.y+.965
      sign.scale.y=struck?.96+.04*sin(26*d):1
      if(!struck)this.act(q,'敲鼓',()=>{
        if(!open){this.miss('再等等，光环还没合拢',.03);return}
        struck=true;hit++;quality+=1-abs(d)*1.68;this.good(q)
        h.call('friend:react',this.site.at,'dance',12)
      },2.53)
    }
  }
  private star():Step{
    const {h,site:{at},art,g}=this
    const star=art.add('star',at),dir=vec(),ray=vec(),cam=g.studio.camera
    let n=0,t=0,score=0
    return dt=>{
      t=(t+dt)%6
      const x=33-11*t+[0,14,-14][n],z=51
      star.position.set(at.x+x,at.y+31-2.5*t,at.z+z)
      star.scale.setScalar(min(1,t*3,(6-t)*3))
      if(!close(h.pos,at,4.6)){
        this.guide(at,'观星台','回到观星台，面向南桥上空',n/3)
        return
      }
      cam.getWorldDirection(dir)
      const alignment=dir.dot(ray.copy(star.position).sub(cam.position).normalize())
      const align=sat((alignment-.89)/.11)
      this.guide(star.position,'流星 '+(n+1)+'/3',alignment>.985?'已入镜 · 记录流星':'面向正南抬头 · 将流星移到画面中央',align,0)
      this.act(at,'记录流星',()=>{
        if(alignment<.985||star.scale.x<.32){this.miss('让流星更靠近画面中央',.025);return}
        score+=sat(1-(1-alignment)*34);n++;t=0;h.cue('shutter')
        if(n===3){this.grade=score/3;this.end('三颗流星已记录')}
      },4.6)
    }
  }
  private fish():Step{
    const {h,site:{pts},art}=this
    const schools=pts.map(p=>art.add('fish',p)),records:number[]=[]
    let n=0,phase=0
    return dt=>{
      if(!this.summon('boat'))return
      const q=pts[n],o=schools[n],near=flat(h.pos,q)<5.1,speed=abs(this.g.active!.speed)
      phase+=dt
      const jump=sin(phase*2.67),up=jump>.56
      o.position.set(q.x+.91*cos(phase),q.y-.18+.83*max(0,jump),q.z+.83*sin(phase))
      o.rotation.set(-.52*cos(phase*2.67),-phase,-.35*cos(phase))
      this.guide(q,'金鳞水纹 '+(n+1)+'/3',!near?'靠近金色水纹':speed>1.5?'慢一点，停船等鱼跃':up?'鱼跃 · 收竿':'等鱼跃出水面',max(0,jump),5)
      if(near&&speed<=1.5)this.act(q,'收竿',()=>{
        if(!up){this.miss('鱼还在水下');return}
        records.push(jump);o.visible=false;n++;phase=0;this.good()
        if(n===3){
          this.grade=(records[0]+records[1]+records[2])/3
          const entry=h.call<string>('waters:rare',q,this.grade)
          this.end(entry?'稀有渔获 · '+entry:'三片鱼群采集完成')
        }
      },5.1,true)
    }
  }
  private boat():Step{
    const {h,g,site:{pts:[drift,goal]},art}=this
    const boat=art.add('boat',drift),rope=art.add('rope',drift),back=vec()
    rope.visible=false
    art.add('flag',goal)
    let linked=false,strain=0,slack=0,dragged=0,freeTime=0
    return dt=>{
      if(!this.summon('boat')){linked=rope.visible=false;return}
      const p=boat.position,speed=abs(g.active!.speed)
      boat.rotation.z=.034*sin(this.seconds*2)
      if(!linked){
        freeTime+=dt
        p.x=drift.x+1.55*sin(freeTime*.56);p.z=drift.z+.9*sin(freeTime*.81);p.y=WATER+.038*cos(this.seconds*2)
        this.guide(p,'漂船',speed>1.48?'减速至 5 公里/时以下':'靠近漂船，接好缆绳',.12,4.5)
        if(speed<=1.48)this.act(p,'接缆',()=>{linked=true;strain=0;slack=0;this.good()},5.1,true)
        return
      }
      const d=flat(p,h.pos),tow=min(max(0,d-4.65),dt*6.92)
      if(d>4.65){
        const a=atan2(h.pos.x-p.x,h.pos.z-p.z)
        back.set(p.x+sin(a)*tow,WATER,p.z+cos(a)*tow)
        const clear=!g.city.space.obstacle(back.x,WATER+.21,back.z,.72,1.1)
        if(clear){p.copy(back);boat.rotation.y=a;dragged+=tow}
        else slack+=dt
      }
      strain=max(0,strain+dt*((speed>7||d>8.5)?1:-1))
      if(strain>1.38||d>12||slack>1.6){
        linked=rope.visible=false;drift.copy(p);freeTime=0
        this.miss('缆绳松脱，请减速重新连接',.08);return
      }
      rope.visible=true
      rope.position.copy(p);rope.position.y+=.63
      rope.rotation.y=atan2(h.pos.x-p.x,h.pos.z-p.z)
      rope.scale.z=max(.01,flat(p,h.pos))
      const left=flat(p,goal)
      this.guide(goal,'回港浮标',strain>.28?'缆绳过紧 · 请减速':left<7?'减速至停稳再解缆':'拖带限速 25 公里/时 · 漂船距浮标 '+Math.ceil(left)+' 米',1-left/34,7)
      if(left<7&&dragged>19&&speed<1.5)this.act(goal,'解缆回收',()=>this.end('漂船安全回港'),11,true)
    }
  }
}
