import type {Mesh} from 'three'
import type {RushSpec,RushSession,RushRound} from './rush-api'
import type {City} from './city'
import type {Build} from './geometry'
import {K} from './geometry'
import {WATER} from './render'
import {Body} from './space'
import {CourseObjects,ink,blue,teal,gold,red,white,cloud} from './rush-ribbon'
import {abs,atan2,clamp,half,hypot,max,min,mix,sin,type Pt} from './math'

const first:Pt=[-56.2,12.38,-120.15],street:Pt=[-67.3,.06,-106.1]
const limit=90
type Move='vault'|'hang'|'slide'|'jump'|'rail'|'swim'
interface Flag{
  name:string
  at:Pt
  r:number
  need?:Move
  start?:Pt
  tip:string
}
const flags:Flag[]=[
  {name:'翻越矮栏',at:[-61.08,12.38,-120.15],r:1.05,need:'vault',start:first,tip:'按住 {跑} 向前冲过矮栏'},
  {name:'悬挂攀上',at:[-64.52,13.86,-120.15],r:1.21,need:'hang',start:[-61.08,12.38,-120.15],tip:'贴近高台按住 {滑} 攀上'},
  {name:'面馆滑铲',at:[-73,13.62,-120.15],r:1.42,need:'slide',start:[-66.7,13.65,-120.15],tip:'{跑} 跑起来再点按 {滑} 滑行'},
  {name:'断桥起跳',at:[-83.2,14.26,-120.15],r:.94,need:'jump',start:[-77.9,13.74,-120.15],tip:'{跑} 冲到黄线按 {跳} 跳过缺口'},
  {name:'糖铺屋脊',at:[-93.5,12.6,-120.15],r:1.16,start:[-85.18,13.07,-120.15],tip:'落地前点 {滑} 翻滚，金门处左转'},
  {name:'顺瓦而下',at:[-93.5,9.72,-115.4],r:1.49,tip:'朝下坡按住 {滑} 滑向蓝桥'},
  {name:'长街翻栏',at:[-93.5,9.36,-105.2],r:1.35,need:'rail',start:[-93.5,9.36,-112.3],tip:'栏前按住 {跑} + {滑} 翻越'},
  {name:'云桥平衡',at:[-93.5,9.43,-97.32],r:1.4,start:[-93.5,9.36,-104.4],tip:'踩住金色细梁，保持直行加分'},
  {name:'下坡飞越',at:[-93.5,7.45,-89.12],r:1.33,tip:'{跑} 下坡冲过断口，落地前按 {滑}'},
  {name:'南铺飞檐',at:[-93.5,7.41,-81.45],r:1.16,start:[-93.5,8.27,-91.6],tip:'沿瓦面登顶，过门后向右转'},
  {name:'临水栈道',at:[-104,6.55,-80.32],r:1.32,start:[-93.5,7.4,-81.45],tip:'沿屋脊过桥，到金门处左转'},
  {name:'湖畔跳板',at:[-104,5.06,-65.33],r:1.55,start:[-104,6.55,-79.44],tip:'对准跳板直跑，黄线处准备起跳'},
  {name:'跃入水渠',at:[-104,WATER-1.02,-55.6],r:3.19,need:'swim',start:[-104,5.68,-71.8],tip:'保持 {跑}，板尾按 {跳} 跳入水渠'},
  {name:'水上冲线',at:[-111,WATER-1.02,-55.6],r:1.87,need:'swim',start:[-104,WATER-1.02,-55.6],tip:'右转朝浮标游，按住 {跑} 加速'}
]
const yaw=(from:Pt,to:Pt)=>atan2(to[0]-from[0],to[2]-from[2])

function marker(g:Build,main:boolean){
  const col=main?gold:teal
  for(const s of [-1,1]){
    const x=s*1.35
    g.rod([x,.15,0],[x,2.18,0],.045,ink,K.enamel,6)
    g.rod([x,.61,0],[x,2.03,0],.061,col,K.lamp,6)
    g.beam([x,1.91,0],[x-s*.46,2.35,0],.117,.123,col,K.lamp)
    g.beam([x*.94,1.68,0],[x-s*.54,2.12,0],.064,.094,white,K.lamp)
    for(let j=0;j<3;j++)g.box(x,.11+j*.17,0,.202,.17,.2,j===1?white:blue,K.enamel)
    const t=g.at(x,1.53,0)
    t.quad([0,.32,0],[s*.21,.14,0],[s*.21,-.41,0],[0,-.21,0],col,K.lamp)
    t.quad([0,-.21,0],[s*.21,-.41,0],[s*.21,.14,0],[0,.32,0],col,K.lamp)
    for(let j=0;j<2;j++){
      g.beam([s*.37,2.58+j*.23,0],[0,2.36+j*.23,0],.117,.123,j?white:col,K.lamp)
    }
  }
}
class RoofStage extends CourseObjects{
  private bodies:Body[]=[]
  private marks:Mesh[]=[]
  constructor(city:City){super(city,'西市 · 空中栈道')}
  private attach(body:Body){
    this.bodies.push(body)
    this.city.space.dynamic.push(body)
    body.name='屋顶极速跑酷'
  }
  private path(g:Build,from:Pt,to:Pt,w:number,paint=false){
    const [x,y,z]=from,[u,v,b]=to
    const length=hypot(x-u,z-b),along=yaw(from,to)
    const body=new Body((x+u)*.5,(z+b)*.5,w*.5,length*.5,min(y,v)-.29,max(y,v),along,'metal',y===v?'platform':'roof')
    if(y!==v)body.cap=(px,pz)=>mix(y,v,clamp(((px-x)*body.s+(pz-z)*body.c)/length,0,1))
    this.attach(body)
    const a=g.at(x,y,z,along)
    const p=(z:number,x:number,d=0):Pt=>[x,(v-y)*z/length+d,z]
    const count=Math.ceil(length/.58),hw=w*.5
    const strip=(u:number,b:number,x1:number,x2:number,h:number,c:number,k:number)=>
      a.quad(p(u,x1,h),p(b,x1,h),p(b,x2,h),p(u,x2,h),c,k)
    for(let i=0;i<count;i++){
      const u=length*i/count,b=length*(i+1)/count
      strip(u,b,-hw,hw,0,i%2?0x42678f:0x486e99,K.enamel)
      strip(u,b,hw,-hw,-.194,ink,K.enamel)
      for(const side of [-1,1]){
        const x=side*(hw-.145)
        strip(u,b,x-.081,x+.081,.014,paint&&b>=length-1.42?gold:i%4?cloud:teal,K.lamp)
      }
      if(paint&&b>=length-1.42){
        strip(u,u+.18,-hw+.28,hw-.28,.022,gold,K.lamp)
      }else if(i%4===1)for(const side of [-1,1]){
        a.beam(p(u,side*.53,.016),p(b,0,.016),.107,.038,teal,K.lamp)
      }
      if(i%3===0)a.beam(p(u,-hw,-.219),p(u,hw,-.219),.108,.104,ink,K.enamel)
    }
    for(const side of [-1,1]){
      const x=side*hw
      a.beam(p(0,x,-.083),p(length,x,-.083),.154,.227,blue,K.enamel)
      a.rod(p(0,x,-.233),p(length,x,-.233),.047,teal,K.lamp,6)
    }
  }
  install(){
    this.mesh('临时栈桥与起跳线',g=>{
      this.path(g,[-54.92,12.38,-120.15],[-63.72,12.38,-120.15],3.5)
      this.path(g,[-62.76,13.86,-120.15],[-66.34,13.86,-120.15],3.5)
      this.path(g,[-78,13.7,-120.15],[-82.22,13.7,-120.15],3.16,true)
      this.path(g,[-84.12,13.07,-120.15],[-87.5,13.07,-120.15],3.4)
      this.path(g,[-93.5,9.36,-114.62],[-93.5,9.36,-95],3.25)
      this.path(g,[-93.5,9.36,-95],[-93.5,7.1,-87.9],3.25,true)
      this.path(g,[-97.25,6.55,-80.32],[-105.82,6.55,-80.32],3.4)
      this.path(g,[-104,6.55,-79.38],[-104,4.8,-62.39],3.36,true)
      const beam=new Body(-93.5,-99.95,.278,3.52,9.35,9.434,0,'metal','rail')
      this.attach(beam)
      g.bevel(-93.5,9.36,-99.95,.556,.074,7.04,gold,K.lamp,.027)
      g.flat(-93.5,9.441,-99.95,.134,6.98,white,K.panel)
      // The first fence allows a running vault. The second is a taller
      // railing, deliberately requiring a timed vault or a quick grab.
      for(const tall of [false,true]){
        const x=tall?-93.5:-59.75,y=tall?9.36:12.38,z=tall?-106.8:-120.15
        const angle=tall?0:-half,height=tall?1.01:.733
        const wall=new Body(x,z,1.59,.098,y,y+height,angle,'metal',tall?'rail':'wall')
        wall.camera=false
        this.attach(wall)
        const a=g.at(x,y,z,angle)
        for(const i of [-1,1]){
          a.box(1.45*i,0,0,.117,height,.172,ink,K.enamel)
          a.box(1.45*i,.034,0,.227,.21,.25,red,K.enamel)
        }
        a.bevel(0,height-.24,0,3.18,.24,.194,red,K.enamel,.035)
        for(let i=-5;i<=5;i++)
          a.beam([i*.268-.052,height-.217,-.094],[i*.268+.052,height-.027,-.094],.104,.033,white,K.lamp)
      }
      g.box(-62.779,12.38,-120.15,.072,1.45,3.5,blue,K.panel)
      for(let i=-3;i<=3;i++){
        const z=-120.15+i*.433
        g.beam([-62.718,13.42,z-.144],[-62.718,13.6,z],.066,.056,gold,K.lamp)
        g.beam([-62.718,13.6,z],[-62.718,13.42,z+.144],.066,.056,gold,K.lamp)
      }
      for(const side of [-1,1])for(let i=0;i<4;i++){
        const x=-111+i*2.4,z=-55.6+side*1.7
        g.tube([x,WATER-.12,z],[x,WATER+.13,z],.224,.189,i%2?red:white,9,K.enamel)
        g.tube([x,WATER+.13,z],[x,WATER+.25,z],.189,.116,gold,9,K.lamp)
      }
    })
    this.marks=[this.mesh('当前动作门',g=>marker(g,true)),this.mesh('下一道门',g=>marker(g,false))]
  }
  point(i:number,t:number){
    for(let j=0;j<this.marks.length;j++){
      const a=this.marks[j],n=i+j,g=flags[n]
      a.visible=!!g
      if(!g)continue
      a.position.fromArray(g.at)
      a.rotation.y=yaw(flags[n-1]?.at??first,g.at)
      if(g.need==='swim')a.position.y=WATER-.19+.065*sin(t*3)
      else if(g.need==='jump')a.position.y-=.52
      a.scale.y=1+.034*sin(t*5+j)
    }
  }
  override clear(){
    const list=this.city.space.dynamic
    for(const body of this.bodies){
      body.active=false
      const i=list.indexOf(body)
      if(i>=0)list.splice(i,1)
    }
    this.bodies.length=this.marks.length=0
    super.clear()
  }
}

class RoofRun implements RushRound{
  private stage:RoofStage
  private started=false
  private closed=false
  private ready=2
  private done=false
  private note=''
  private delay=0
  private hit=false
  private expire=0
  private awards=new Set<string>()
  private best=0
  private combo=0
  private tricks=0
  private score=0
  private density:number
  timer=0
  missed=0
  index=0
  constructor(private s:RushSession){
    const h=s.h,g=h.g
    this.stage=new RoofStage(g.city)
    this.density=g.fleet.density
    s.cleanup(()=>this.dispose())
    this.stage.install()
    this.stage.point(0,0)
    this.started=h.go(first,-half)
    if(!this.started)throw Error('无法到达西市起跑台')
    g.fleet.trafficLevel(0)
    s.on('rush:recover',()=>{
      if(!this.ready&&!this.done)this.returnToGate('主动复位')
      return true
    })
    s.on('stumble',()=>this.breakCombo())
    s.on('stunt',(kind:string,points:number)=>{
      if(this.ready||this.done||this.closed||points<=0)return
      const id=this.index+'-'+kind
      if(this.awards.has(id))return
      this.awards.add(id)
      this.tricks++
      this.combo++
      this.best=max(this.best,this.combo)
      this.expire=3.2
      const add=Math.round(min(points,215)+min(6,this.combo-1)*21)
      this.score+=add
      this.note=this.combo+' 连招　+'+add;this.delay=1
      if(kind==='rail'&&flags[this.index].need==='rail')this.hit=true
    })
    h.cue('play:count')
  }
  private breakCombo(){this.combo=this.expire=0}
  private returnToGate(reason:string){
    const gate=flags[this.index]
    const point=gate.start??flags[this.index-1].at
    this.missed++;this.timer+=3
    this.breakCombo()
    this.hit=false
    this.s.h.go(point,yaw(point,gate.at))
    this.note=reason+'　+3 秒';this.delay=1.8
    this.s.h.cue('play:miss')
  }
  tick(dt:number){
    const h=this.s.h
    h.use('KeyE','KeyF')
    if(this.ready){
      h.block()
      const n=Math.ceil(this.ready)
      this.ready=max(0,this.ready-dt)
      if(this.ready<1e-6){this.ready=0;h.cue('play:start')}
      else if(Math.ceil(this.ready)!==n)h.cue('play:count')
      return
    }
    this.timer+=dt
    this.delay=max(0,this.delay-dt)
    if(this.expire&&(this.expire-=dt)<=0)this.breakCombo()
  }
  private prompt(gate:Flag){
    const k=(key:string)=>this.s.h.g.input.label(key)
    return gate.tip.replace('{跑}',k('ShiftLeft')).replace('{跳}',k('Space')).replace('{滑}',k('KeyZ'))
  }
  private collect(){
    const h=this.s.h,g=flags[this.index]
    this.score+=g.need?105:65
    this.hit=false;this.index++
    h.cue('play:hit')
    if(this.index<flags.length)return
    this.done=true
    const rank=this.timer<42&&this.best>=3&&!this.missed?3:this.timer<65&&this.tricks>=3&&this.missed<=4?2:1
    const points=max(1,Math.round(this.score+max(0,67-this.timer)*20+this.best*44-this.missed*130))
    this.s.finish(rank,points,this.timer.toFixed(1)+' 秒　完成 '+this.tricks+' 次动作　最高 '+this.best+' 连招')
  }
  private check(g:Flag){
    const w=this.s.h.g.walker,p=w.pos,m=w.motion
    const [x,y,z]=g.at
    const dist=hypot(x-p.x,z-p.z)
    const [a,,b]=flags[this.index-1]?.at??first
    const over=((p.x-x)*(x-a)+(p.z-z)*(z-b))/(hypot(x-a,z-b)||1)
    if(g.need==='vault'&&m.state==='vault'&&dist<3.5)this.hit=true
    if(g.need==='hang'&&m.state==='hang'&&dist<3.8)this.hit=true
    if(g.need==='slide'&&(m.floor?.kind==='skid'||m.floor?.kind==='slope')&&dist<6.5)this.hit=true
    if(g.need==='jump'&&!w.grounded&&p.y>13.79&&(m.state==='jump'||m.state==='fall')&&dist<g.r)this.hit=true
    if(g.need==='rail'&&m.state==='vault'&&dist<3.4)this.hit=true
    if(g.need==='swim')this.hit=w.swimming
    // A jump is valid only after both clearing the gap and landing.
    // A failed jump therefore cannot use recovery to skip the far lip.
    const landing=g.need==='jump'
    const close=landing?over>.89&&over<5.08&&abs(p.z-z)<1.66:dist<g.r
    const settled=!g.need||g.need==='slide'||g.need==='swim'||w.grounded
    if(close&&abs(y-p.y)<(g.need==='swim'?2.3:1.62)&&(!g.need||this.hit)&&settled){
      this.collect()
      return
    }
    if(g.need==='swim'){
      if(dist>20||w.grounded&&p.y<3||over>4)this.returnToGate('错过落水区')
    }else if(p.y<y-3.58||dist>22||w.swimming)this.returnToGate('离开屋面')
    else if(over>(landing&&this.hit?5.08:2.12))this.returnToGate(!this.hit&&g.need?'补做'+g.name:'错过标记')
  }
  after(){
    if(this.done||this.closed)return
    const s=this.s
    if(this.timer>=limit){
      this.done=true
      s.fail('超时　通过 '+this.index+' / '+flags.length+' 道门',this.score)
      return
    }
    if(!this.ready)this.check(flags[this.index])
    if(this.done)return
    const g=flags[this.index]
    this.stage.point(this.index,this.timer)
    s.target(g.at,g.name)
    const title=this.ready?'准备起跑　'+Math.ceil(this.ready):
      g.name+'　'+(this.index+1)+'/'+flags.length+'　'+max(0,limit-this.timer).toFixed(1)+' 秒'
    const status=this.delay>0?this.note:this.score+' 分'
    const p=s.h.g.walker.pos
    const skipped=!this.hit&&g.need&&g.need!=='swim'&&hypot(p.x-g.at[0],p.z-g.at[2])<g.r
    const tip=g.need==='jump'&&this.hit?'落地前按 '+s.h.g.input.label('KeyZ')+' 翻滚':
      skipped?'未完成动作　长按 '+s.h.g.input.label('KeyR')+' 复位':this.prompt(g)
    s.status(tip+'　'+status,this.index/flags.length,title)
  }
  dispose(){
    if(this.closed)return
    this.closed=true
    this.stage.clear()
    this.s.h.g.fleet.trafficLevel(this.density)
    if(this.started)this.s.h.go(street,-half)
  }
}
export const rooftop:RushSpec={
  id:'rooftop',title:'屋顶极速跑酷',area:'西市长街 · 鱼跃面馆',at:street,foot:true,
  description:'90 秒穿过 14 道金门。翻越、悬挂、滑铲和飞跃都要做出动作，沿瓦面穿过三座屋顶，最后跳入水渠游向浮标。3.2 秒内接续动作可叠加连招。复位罚 3 秒，零复位、至少 3 连招且 42 秒内完成可得三星。',
  start:s=>new RoofRun(s)
}
