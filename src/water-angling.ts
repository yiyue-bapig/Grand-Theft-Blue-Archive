import * as T from 'three'
import type {Campus,Page} from './campus-api'
import type {City} from './city'
import type {Body} from './space'
import {K} from './geometry'
import {WATER} from './render'
import {abs,angle,clamp,cos,damp,hypot,max,min,mix,sat,sin,smooth,vec} from './math'
import {leisureRecord} from './leisure-records'
import {species,scales} from './leisure-water'
import {gripHeight,gripReach,rodAngle,rodYaw} from './water-pose'
import {waterMesh} from './water-sites'
import {carp} from './water-fauna'

const names=[...species,'青竹鳑鲏','花尾鳜','星点鲈','月光鳗','金鳍鲟']
const colours=[...scales,0x76d9b1,0xf4b968,0xcbd5fd,0x9b94e8,0xffd372]
const habitats=[
  '各处浅水，麦粒最合适','各处开阔水面，试试远投','竹林和莲池附近，偏爱麦粒',
  '水帘附近的急流，偏爱虾仁','竹林一带的近岸浅滩','西岸、港湾，虾仁更容易引来',
  '靠近瀑布或水巷的深水','夜间长投，试试夜光饵','精准收线偶遇，也可参加稀有鱼群活动'
]
const baits=['麦粒','虾仁','夜光饵']
const sizes=[[13,33],[22,64],[26,77],[24,57],[7,18],[28,63],[23,51],[43,95],[57,116]]
type Ledger={best:number[],caught:number[],bait:number}
export function fishChoice(x:number,z:number,hour:number,distance:number,bait:number,draw:number){
  const falls=x>93&&z< -67,bamboo=x> -54&&x<96&&z>63,west=x< -62
  const moon=hour>=18.5||hour<6,long=distance>8.2
  const weights=[
    (long?1:4)*(bait===0?1.6:1),long?5:1,
    (bamboo||abs(x)<52&&abs(z)<53?3.4:1)*(bait===0?1.7:1),
    falls?(bait===1?8:4):.51,
    bamboo?(long?1.5:7):0,west?(bait===1?9:4):0,
    falls?(long?8:3):0,moon?(bait===2&&long?12:long?5:2):0
  ]
  let value=draw*weights.reduce((n,w)=>n+w,0)
  for(let i=0;i<weights.length;i++)if((value-=weights[i])<=0&&weights[i])return i
  return 0
}

// Reject land, shallow stair treads, hulls and obstructions along the
// ballistic arc. This runs only while aiming or probing a nearby bank.
export function openWater(city:City,x:number,z:number,ignore?:Body){
  const s=city.space
  return abs(x)<263&&abs(z)<236&&x*x+z*z<284*284&&
    !s.obstacle(x,WATER-.66,z,.17,1.46,ignore)&&
    s.ground(x,z,WATER+.61,ignore,false).height<WATER-.65
}
export function castRange(city:City,p:T.Vector3,yaw:number,desired:number,ignore?:Body){
  const dx=sin(yaw),dz=cos(yaw)
  let best=0,penalty=Infinity
  const start=p.y+(ignore?.feature==='vehicle'?.79:1.31)
  for(let k=0;k<10;k++){
    const dist=k?2.95+1.21*(k-1):desired
    if(abs(dist-desired)>=penalty)continue
    const x=p.x+dx*dist,z=p.z+dz*dist
    if(!openWater(city,x,z,ignore)||city.space.ground(x,z,start+.12,ignore,false).height>WATER-.64)continue
    let clear=true
    let last=start
    for(let d=.39;d<dist+.34;d+=.34){
      const u=min(1,d/dist)
      const y=mix(start,WATER+.053,u)+u*(1-u)*(5.82+dist*.19)
      if(city.space.obstacle(p.x+dx*dist*u,min(last,y)-.041,p.z+dz*dist*u,.174,abs(last-y)+.133,ignore)){
        clear=false;break
      }
      last=y
    }
    if(clear){best=dist;penalty=abs(dist-desired)}
    if(!penalty)break
  }
  return best
}

class Tackle {
  readonly root=new T.Group()
  private rod:T.Mesh
  private bob:T.Mesh
  private fish:T.Mesh
  private thread:T.BufferAttribute
  private tip=vec()
  private at=vec()
  private pigment:Uint8Array
  private lastKind=-1
  constructor(city:City){
    this.rod=waterMesh(city,'竹节竿',g=>{
      g.tube([0,0,-.224],[0,0,.303],.022,.019,0x473e43,7,K.wood)
      g.tube([0,0,.3],[0,0,2.23],.019,.007,0xc59149,7,K.wood)
      for(const z of [-.213,-.08,.145,.283,.58,.95,1.41,1.81,2.2]){
        g.tube([0,0,z],[0,0,z+.028],.027-z*.006,.026-z*.006,z<.3?0xd7af62:0x394e62,7,K.gold)
      }
      g.tube([-.048,-.053,.108],[.048,-.053,.108],.056,.056,0x266497,8,K.enamel)
      g.tube([-.063,-.053,.108],[.063,-.053,.108],.029,.029,0xffc45f,8,K.gold)
    })
    this.bob=waterMesh(city,'浮漂',g=>{
      g.post(0,-.135,0,.018,.45,0xf8e4b1,6)
      g.oval(0,.041,0,.069,.114,.069,0xf96233,K.enamel,8,5)
      g.post(0,.043,0,.071,.032,0xfff3d9,8)
      g.oval(0,.327,0,.039,.047,.039,0xffde62,K.lamp,6,4)
    })
    this.fish=waterMesh(city,'出水游鱼',carp)
    this.pigment=(this.fish.geometry.getAttribute('paint').array as Uint8Array).slice()
    const lineGeo=new T.BufferGeometry()
    this.thread=new T.BufferAttribute(new Float32Array(13*3),3).setUsage(T.DynamicDrawUsage)
    lineGeo.setAttribute('position',this.thread)
    const line=new T.Line(lineGeo,new T.LineBasicMaterial({color:0xe5fcff,transparent:true,opacity:.82,depthWrite:false}))
    line.name='钓线';line.frustumCulled=false
    this.root.add(this.rod,this.bob,this.fish,line)
    this.root.name='湖畔垂钓'
    city.studio.scene.add(this.root)
  }
  update(a:Angler,t:number){
    const {h,lift,phase,age,yaw,fish,cm,point}=a
    const root=h.g.actor.root,boat=!!h.g.active
    const angle=rodAngle(lift)
    this.rod.position.set(-.056,gripHeight(lift,boat),gripReach(lift,boat)).applyQuaternion(root.quaternion).add(root.position)
    this.rod.rotation.set(-angle,rodYaw,0,'YXZ')
    this.rod.quaternion.premultiply(root.quaternion)
    this.tip.set(0,0,2.23).applyQuaternion(this.rod.quaternion).add(this.rod.position)
    const air=phase==='cast'?smooth(.0,.56,age):1,land=phase==='land'?smooth(.0,.87,age):0
    this.at.copy(point)
    this.at.y=WATER+.021*sin(6*t)+.014*cos(11.3*t)
    if(phase==='bite')this.at.y-=.311+.057*cos(t*19.71)
    if(phase==='reel'){
      const tug=sin(age*6.1)*.52*(1-a.progress)
      this.at.x+=tug*cos(yaw)
      this.at.z-=tug*sin(yaw)
      this.at.y-=.128+.083*sin(t*9)
    }
    if(air<1){
      this.at.lerp(this.tip,1-air)
      this.at.y+=air*(1-air)*3.82
    }
    if(land>0){
      this.at.lerp(this.tip,land)
      this.at.y+=land*(1-land)*1.72-land*1.034
    }
    this.bob.position.copy(this.at)
    this.bob.visible=phase!=='wind'&&phase!=='land'
    this.bob.rotation.z=.171*sin(t*4.9)+(phase==='bite'?.67:0)
    this.fish.visible=phase==='land'
    if(this.fish.visible){
      if(this.lastKind!==fish){
        const attr=this.fish.geometry.getAttribute('paint') as T.BufferAttribute
        const pixels=attr.array as Uint8Array,col=colours[fish]
        for(let j=0;j<pixels.length;j+=4){
          if(pixels[j+3]<60)continue
          pixels[j]=this.pigment[j]*(col>>16)/255
          pixels[j+1]=this.pigment[j+1]*(col>>8&255)/255
          pixels[j+2]=this.pigment[j+2]*(col&255)/255
        }
        attr.needsUpdate=true;this.lastKind=fish
      }
      const scale=cm/87
      this.fish.rotation.set(-1.11+.29*sin(t*21.8),yaw+1.28+.391*cos(t*16.17),.06,'YXZ')
      this.fish.scale.setScalar(scale)
      this.fish.position.set(0,0,-.34*scale).applyQuaternion(this.fish.quaternion).add(this.at)
    }
    if(phase==='wind'){this.at.copy(this.tip);this.at.y-=.38}
    for(let i=0;i<=12;i++){
      const u=i/12,sag=u*(1-u)*(phase==='reel'?.361:air<1?1.49:.708)
      this.thread.setXYZ(i,mix(this.tip.x,this.at.x,u),mix(this.tip.y,this.at.y,u)-sag,mix(this.tip.z,this.at.z,u))
    }
    this.thread.needsUpdate=true
  }
}

type Phase='idle'|'wind'|'cast'|'wait'|'bite'|'reel'|'land'
export class Angler {
  phase:Phase='idle'
  point=vec()
  yaw=0
  age=0
  fish=0
  cm=0
  lift=0
  progress=0
  private nextProbe=0
  private cached=0
  private probeYaw=0
  private probeAt=vec()
  private delay=0
  private strain=.4
  private bad=0
  private reaction=0
  private quality=0
  private mode=false
  private ledger:Ledger
  private tackle?:Tackle
  private key=''
  private cancel=''
  private get old(){return leisureRecord('fish')?.found??0}
  get count(){
    let n=0
    for(let i=0;i<names.length;i++)if(this.ledger.best[i]||this.old&1<<i)n++
    return n
  }
  get active(){return this.phase!=='idle'}
  constructor(readonly h:Campus){
    const record=h.read<Ledger|null>('waters:fish',null)
    const stored=(n:number|undefined,cap=999999)=>n&&Number.isSafeInteger(n)?clamp(n,0,cap):0
    this.ledger={best:names.map((_,i)=>stored(record?.best?.[i],sizes[i][1])),
      caught:names.map((_,i)=>stored(record?.caught?.[i])),bait:stored(record?.bait,2)}
    h.on('waters:rare',(pos:T.Vector3,quality:number)=>{
      const good=Number.isFinite(quality)?sat(quality):0
      const k=good>.71?8:pos.x< -56?5:pos.x>89?6:7
      const cm=Math.round(mix(sizes[k][0],sizes[k][1],.51+.48*good))
      this.archive(k,cm)
      return names[k]+' · '+cm+' 厘米'
    })
    h.on('waters:fishing',()=>this.active)
  }
  private archive(k:number,length:number){
    const l=this.ledger
    l.best[k]=max(l.best[k],length)
    l.caught[k]=min(999999,l.caught[k]+1)
    this.h.save('waters:fish',l)
  }
  draw(p:Page){
    p.section('鱼饵')
    p.row(...baits.map((label,i):[string,()=>void,boolean,boolean]=>[label,()=>{
      this.ledger.bait=i
      this.h.save('waters:fish',this.ledger)
      p.refresh()
    },this.ledger.bait===i,this.active]))
    p.section('鱼类图鉴　'+this.count+' / '+names.length)
    p.text('水巷垂钓的旧记录也会点亮鱼名。以下长度和尾数只统计大世界钓获，记录后自动放流。')
    for(let i=0;i<names.length;i++){
      const seen=this.ledger.best[i]||!!(this.old&1<<i)
      const best=this.ledger.best[i]
      const detail=best?'　最长 '+best+' 厘米 · '+this.ledger.caught[i]+' 尾':seen?'　水巷已见':''
      p.text((seen?names[i]:'未发现')+detail+'\n'+habitats[i])
    }
  }
  stop(){
    this.phase='idle'
    if(this.tackle)this.tackle.root.visible=false
    this.nextProbe=this.cached=0
  }
  private move(phase:Phase){this.phase=phase;this.age=0}
  private start=()=>{
    const h=this.h,g=h.g
    this.mode=!!g.active
    this.yaw=this.mode?g.walker.yaw:g.lens.yaw
    this.key=g.input.label('KeyE');this.cancel=g.input.label('KeyO')+' 收竿'
    this.move('wind')
    this.lift=.47
    this.point.copy(g.walker.pos)
    this.tackle??=new Tackle(g.city)
    this.tackle.root.visible=true
    h.block()
  }
  offer(t:number){
    const h=this.h,g=h.g,w=g.walker,p=w.pos
    if(!h.free||g.transferring||p.y>WATER+5.9||p.y<WATER-.45||g.combat.busy||g.combat.guard)return
    if(g.active){
      if(g.active.kind!=='boat'||abs(g.active.speed)>.58)return
      const model=h.call<string>('ride:model')
      if(model==='surf'||model==='jetski')return
    }else if(!w.grounded||!w.canBoard||w.motion.speed>.95||w.prompt||h.call('object:held'))return
    const yaw=g.active?w.yaw:g.lens.yaw
    if(t>=this.nextProbe||this.probeAt.distanceToSquared(p)>.64||abs(angle(yaw-this.probeYaw))>.36){
      this.nextProbe=t+.23;this.probeYaw=yaw;this.probeAt.copy(p)
      const s=sin(yaw),c=cos(yaw)
      this.cached=0
      for(let d=3.5;d<9.8;d+=2){
        if(!openWater(g.city,p.x+d*s,p.z+d*c,g.active?.body))continue
        this.cached=castRange(g.city,p,yaw,d,g.active?.body)
        break
      }
    }
    if(this.cached)h.offer('抛竿 · 按住蓄力',this.start,19)
  }
  private aim(distance:number){
    const g=this.h.g,p=g.walker.pos
    this.yaw=this.mode?g.walker.yaw:g.lens.yaw
    const d=castRange(g.city,p,this.yaw,distance,g.active?.body)
    this.point.set(p.x+sin(this.yaw)*d,WATER,p.z+cos(this.yaw)*d)
    return d
  }
  private fail(text:string){
    this.h.say(text,1670)
    this.stop()
  }
  private land(){
    const h=this.h
    const quality=sat(this.quality/(2.41+this.fish*.139))
    if(quality>.85&&this.reaction<.42&&Math.random()<.19)this.fish=8
    const k=this.fish
    this.cm=Math.round(mix(sizes[k][0],sizes[k][1],.58*Math.random()+.42*quality))
    const first=!this.ledger.best[k]&&!(this.old&1<<k)
    const record=this.cm>this.ledger.best[k]
    this.archive(k,this.cm)
    const tickets=h.earn((first?3:1)+(k===8?2:0))
    h.call('waters:catch',names[k],this.cm)
    h.call('friend:react',h.pos,'cheer',7)
    h.cue('play:chime',this.point,.68)
    h.cue('splash',this.point,.31)
    h.say(names[k]+' · '+this.cm+' 厘米'+(first?' · 图鉴新增':record?' · 刷新纪录':'')+(tickets?' · 校园券 +'+tickets:''),2710)
    this.move('land')
  }
  tick(dt:number){
    const h=this.h,g=h.g
    if(!this.active)return
    if(!h.free||!h.playable||g.transferring||g.combat.busy||
      (this.mode?g.active?.kind!=='boat'||abs(g.active.speed)>.92:g.active||!g.walker.canBoard||!g.walker.grounded)){
      this.stop();return
    }
    const tap=h.hit('KeyE'),held=h.down('KeyE')
    const cancel=h.hit('KeyO')||h.hit('Space')||h.hit('KeyF')||
      h.down('KeyW')||h.down('KeyA')||h.down('KeyS')||h.down('KeyD')
    h.block()
    if(cancel){this.stop();return}
    const a=this.age+=dt
    if(this.phase==='wind'){
      const charge=.5-.5*cos(min(a,1.31)*2.4)
      const d=this.aim(4.3+8.3*charge)
      this.lift=.48+.52*charge
      h.status('蓄力 · '+d.toFixed(1)+' 米',d?'松开 '+this.key+' 抛竿　'+this.cancel:'转向开阔水面',charge,56)
      if(!held||a>2.61){
        if(!d){this.fail('落点有遮挡，换个角度再试。');return}
        this.move('cast')
        this.delay=1.77+Math.random()*2.58
        this.fish=fishChoice(this.point.x,this.point.z,g.studio.hour,d,this.ledger.bait,Math.random())
      }
    }else if(this.phase==='cast'){
      this.lift=damp(this.lift,.124,12,dt)
      h.status('抛竿',this.cancel,sat(a/.56),56)
      if(a>=.56){
        this.move('wait')
        h.cue('splash',this.point,.18)
      }
    }else if(this.phase==='wait'){
      this.lift=.131+.043*sin(a*4.28)
      h.status('等浮漂沉下','轻晃时先别提竿　'+this.cancel,.06,56)
      if(tap){this.fail('提竿太早，等浮漂沉下再试。');return}
      if(a>=this.delay){
        this.move('bite')
        h.cue('splash',this.point,.41)
        g.studio.splash(this.point.x,this.point.z,1)
      }
    }else if(this.phase==='bite'){
      this.lift=.152+.097*cos(tap?0:a*19)
      h.status('咬钩了！','按 '+this.key+' 提竿',sat(1-a/1.47),76)
      if(tap){
        this.move('reel')
        this.reaction=a;this.strain=.41;this.bad=this.progress=this.quality=0
        h.cue('play:hit',this.point,.48)
      }else if(a>1.47)this.fail('鱼吃完饵游走了。')
    }else if(this.phase==='reel'){
      const tug=.176*sin(a*5.71)+.074*sin(a*3.8+this.fish)
      this.strain=sat(this.strain+dt*((held?.471:-.331)+tug))
      const high=this.strain>.76,low=this.strain<.24,good=!high&&!low
      const title='拉力 '+Math.round(this.strain*100)+'% · 已收 '+Math.round(this.progress*100)+'%'
      const hint=high?'太紧，松开！':low?'太松，按住 '+this.key+'！':'按住 '+this.key+' 收线，松开缓线 · 保持 24%～76%'
      h.status(title,hint,this.strain,63)
      this.bad=clamp(this.bad+dt*(good?-2:1),0,1)
      this.lift=damp(this.lift,.24+.496*this.strain+.079*sin(a*8),10,dt)
      if(this.bad>=1){this.fail(high?'拉力过大，鱼线断了。':'鱼线太松，鱼儿脱钩了。');return}
      if(good){
        const step=min(1-this.progress,dt/(2.41+this.fish*.139))
        const p=g.walker.pos,d=hypot(p.x-this.point.x,p.z-this.point.z)
        this.progress+=step
        this.quality+=dt*sat(1-abs(this.strain-.5)*1.48)
        const reel=max(0,d-(this.mode?3.06:1.95))*min(1,step/max(.001,1-this.progress+step))
        const x=this.point.x-reel*sin(this.yaw),z=this.point.z-reel*cos(this.yaw)
        if(openWater(g.city,x,z,g.active?.body))this.point.set(x,WATER,z)
        if(Math.floor(a*2.8)!==Math.floor((a-dt)*2.8))g.studio.splash(x,z,.41)
        if(this.progress>=1)this.land()
      }
    }else{
      this.lift=damp(this.lift,.73,9,dt)
      h.status('钓获 · '+names[this.fish],'记录后自动放回水里',sat(a/2.11),49)
      if(a>=2.11){
        g.studio.splash(this.point.x,this.point.z,.41)
        this.stop()
      }
    }
  }
  pose(){
    if(!this.active)return
    const w=this.h.g.walker
    w.motion.rod=this.lift
    if(!this.mode)w.motion.yaw=w.yaw=this.yaw
  }
  frame(t:number){if(this.active)this.tackle?.update(this,t)}
}
