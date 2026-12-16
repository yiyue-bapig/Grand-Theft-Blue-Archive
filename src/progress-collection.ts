import {Mesh,type BufferGeometry} from 'three'
import type {Campus,Page} from './campus-api'
import {Build,GeometrySet,K} from './geometry'
import {abs,cos,hypot,PI,sin,vec,type Pt} from './math'
import {venueById} from './venue-plans'
import {WATER} from './render'
import type {Book} from './progress-book'
import type {Estate} from './progress-assets'

const sections=['屋顶','水下','山洞','室内']
const tints=[0xffac4d,0x51d5fe,0xb791fa,0x38c9a7]
type Find={id:string,name:string,set:number,at:Pt,hint:string,via?:Pt,room?:string,dive?:number,night?:boolean}
function inside(id:string,name:string,room:string,x:number,z:number,hint:string):Find{
  const v=venueById(room)!
  return {id,name,room,set:3,hint,via:v.door,at:[v.center[0]+x,v.center[1],v.center[2]+z]}
}
function deep(id:string,name:string,x:number,z:number,dive:number,hint:string,cave=false):Find{
  return {id,name,dive,set:cave?2:1,at:[x,WATER-1.02-dive,z],hint,via:[x,WATER,cave?z<0?-113.6:122.5:z]}
}
export const finds:Find[]=[
  {id:'awning',name:'鱼跃红签',set:0,at:[-60.1,3.5,-76],via:[-60.1,0,-70.3],
    hint:'西市南口。踩上木箱和手推车，爬到第二张棚顶。'},
  {id:'ribbon',name:'梅花彩笺',set:0,at:[-109,3.374,-24.72],via:[-100.28,.063,-17.2],
    hint:'梅花园。沿操场边的彩阶翻上条纹雨棚，向西走到棚中央。'},
  {id:'ridge',name:'星桥金页',set:0,at:[169.8,16.2,20.3],via:[145,0,26.9],night:true,
    hint:'六和阁。沿星桥外梯上三段楼梯，在通往悬桥的平屋顶等天黑。'},
  deep('lotus','莲瓣青玉',16.5,86.6,2.4,'望竹台东南方，离水面约 2.4 米。'),
  deep('bridge','桥影银鱼',113,-55,3.7,'东桥南侧的水道，离水面约 3.7 米。'),
  deep('quay','渡口螺钿',-121,138,5.2,'南埠研究所的木码头外，潜到 5.2 米深。'),
  deep('moon','月牙石',-76.7,115.3,5.2,'从月牙岩洞南面朝北游入，贴近右侧石壁，深约 5.2 米。',true),
  deep('falls','蓝萤晶',133.3,-122.4,5.5,'潜入水帘下的蓝灯入口，深约 5.5 米。游过窄缝后向右看。',true),
  {id:'curtain',name:'雨幕琉璃',set:2,at:[132.487,.10,-116.482],via:[108.56,.1,-118.28],night:true,
    hint:'沿水帘小径走到飞瀑背后的石窟，在两盏红灯笼之间等入夜。'},
  inside('shelf','百味糖纸','mart',-4.52,2.41,'校园便利店。进门往左，绕到第一排货架靠墙的一侧。'),
  inside('stage','琥珀底片','photo',4.91,-2.24,'星海照相馆。走到布景右边，看看补光灯背后。'),
  inside('stars','星光代币','arcade',-5.57,.56,'星光游戏厅。沿红色机台走到尽头，在左侧长椅旁找。')
]
const marker='progress:clue'

// Reuse four small meshes. A clue can describe a different floor than
// the one the player is on, but its pickup never crosses that boundary.
export class Collection{
  private entries=finds.map(o=>({o,p:vec(...o.at),shown:false}))
  private shapes:BufferGeometry[]=[]
  private meshes=new Map<Find,Mesh>()
  private active?:Find
  private section=0
  private timer=0
  private nearest?:Find
  private nav=''
  private readonly pin=vec()
  private wrongRoom=false
  private reached=false
  constructor(private h:Campus,private book:Book,private estate:Estate){
    h.on('guide',(_:unknown,label:string)=>{if(this.nav&&label!==this.nav)this.stop(false)})
    h.on('begin',()=>this.reset())
  }
  private get night(){const t=this.h.g.studio.hour;return t>=18||t<6}
  private found(o:Find){return this.book.data.finds.includes(o.id)}
  private shape(index:number){
    if(this.shapes[index])return this.shapes[index]
    const city=this.h.g.city,set=new GeometrySet(city.space,city.studio.atlas,true)
    const b=new Build(set),gold=0xffc764,white=0xeaffff,n=4+index
    b.tube([0,0,-.041],[0,0,.041],.212,.212,gold,12,K.gold)
    b.tube([0,0,-.046],[0,0,.046],.182,.182,tints[index],12,K.enamel)
    for(let i=0;i<n;i++){
      const a=i*2*PI/n,x=.126*sin(a),y=.126*cos(a)
      for(const s of [-1,1])b.tube([0,0,.058*s],[x,y,.058*s],.036,.013,white,5,K.lamp)
      b.oval(x*2,y*2,0,.027,.027,.026,white,K.lamp,5,3)
    }
    b.oval(0,0,0,.065,.065,.085,gold,K.gold,8,4)
    return this.shapes[index]=set.get(0,0,0).finish()
  }
  private spawn(o:Find){
    let mesh=this.meshes.get(o)
    if(!mesh){
      mesh=new Mesh(this.shape(o.set),this.h.g.city.studio.scenery)
      mesh.name='校园珍藏 · '+o.name
      mesh.position.fromArray(o.at)
      this.meshes.set(o,mesh)
    }
    if(!mesh.parent)this.h.g.city.dynamic.add(mesh)
  }
  private hide(o:Find){this.meshes.get(o)?.removeFromParent()}
  private stop(clear=true){
    if(!this.active)return
    this.active=undefined
    this.h.call('action:pin',marker,null,'treasure')
    if(clear&&this.nav)this.h.call('guide:clear',this.nav)
    this.nav=''
  }
  private select(o:Find){
    const h=this.h
    if(!h.free||h.pending||this.found(o))return
    const same=this.active===o
    this.stop()
    if(same){h.refresh();return}
    this.active=o
    const via=o.via??o.at
    this.pin.fromArray(via)
    this.nav='寻宝 · '+o.name
    this.reached=false;this.timer=0
    h.call('guide',via,this.nav)
    h.call('action:pin',marker,this.pin,'treasure',o.name)
    h.resume()
    h.say(o.hint,3400)
  }
  page(p:Page){
    const a=this.book.data.finds
    p.section('四套珍藏 · '+a.length+' / '+finds.length)
    p.text('指引先带你到入口，再按线索搜寻。每件得 2 券，每套集齐另得 3 券。夜间珍藏在 18 时至次日 6 时出现。')
    const tab=(i:number):[string,()=>void,boolean]=>[
      sections[i]+' '+finds.filter(f=>f.set===i&&this.found(f)).length+'/3',
      ()=>{this.section=i;p.refresh()},this.section===i]
    p.row(tab(0),tab(1));p.row(tab(2),tab(3))
    if(this.active)p.button('停止指引 · '+this.active.name,()=>{this.stop();p.refresh()})
    for(const o of finds)if(o.set===this.section){
      const got=this.found(o)
      p.item(o.name+(o.night?' · 夜间':''),o.hint,()=>this.select(o),
        got?'已入藏':this.active===o?'停止指引':'地图线索',got||!this.h.free||!!this.h.pending)
    }
    if(!this.night&&finds.some(f=>f.set===this.section&&f.night&&!this.found(f)))
      p.button('将校园时间调至夜间',()=>{this.h.hour(20);p.refresh()},false,!this.h.free||!!this.h.pending)
  }
  private eligible(o:Find){
    const h=this.h,p=h.pos,[x,y,z]=o.at
    if(this.found(o)||o.night&&!this.night||h.g.active||!h.free||!h.playable||h.pending||
      hypot(p.x-x,p.z-z)>1.63||abs(p.y-y)>(o.dive?.86:.78))return false
    if(o.room&&h.call('venue:inside')!==o.room)return false
    if(o.dive)return !!h.call('waters:diving')&&abs(h.call<number>('waters:depth')-o.dive)<.86&&
      (o.id!=='falls'||!!h.call('waters:falls'))
    return h.g.walker.grounded
  }
  private collect=()=>{
    const o=this.nearest
    if(!o||!this.eligible(o))return
    const {h,book}=this
    const at=this.meshes.get(o)?.position
    this.nearest=undefined
    this.hide(o)
    if(this.active===o)this.stop()
    book.data.finds.push(o.id)
    const set=finds.every(f=>f.set!==o.set||this.found(f))
    book.grow(set?50:20,set?12:6)
    book.save()
    if(o.dive)this.estate.credit('pier',1)
    const amount=h.earn(set?5:2)
    if(!o.dive)h.g.walker.greet('pick',at)
    h.cue('play:chime',at)
    h.call('action:score','collect',set?220:95,o.name,h.pos)
    h.say('已入藏 · '+o.name+(set?'　集齐'+sections[o.set]+'珍藏':'')+'　+'+amount+' 券')
    this.timer=0
  }
  private scan(){
    const h=this.h,room=h.call<string>('venue:inside')||'',can=h.free&&!h.pending
    this.nearest=undefined
    let best=Infinity
    for(const e of this.entries){
      const o=e.o,d=e.p.distanceToSquared(h.pos)
      const show=can&&d<28**2&&(!o.night||this.night)&&!this.found(o)&&(o.room??'')===room&&
        (!o.dive||!!h.call('waters:diving'))
      if(show!==e.shown){e.shown=show;if(show)this.spawn(o);else this.hide(o)}
      if(show&&d<best){this.nearest=o;best=d}
    }
    const a=this.active
    if(!a)return
    this.wrongRoom=(a.room??'')!==room
    if(a.room&&this.wrongRoom&&this.reached){
      this.reached=false
      this.pin.fromArray(a.via!)
      h.call('guide',a.via,this.nav)
      h.call('action:pin',marker,this.pin,'treasure',a.name)
    }
    if(!this.reached&&!this.wrongRoom&&(a.room||this.pin.distanceToSquared(h.pos)<30)){
      this.reached=true
      h.call('guide:clear',this.nav)
      this.pin.fromArray(a.at)
      h.call('action:pin',marker,this.pin,'treasure',a.name)
    }
  }
  tick(dt:number,t:number){
    if(!this.h.playable)return
    this.timer-=dt
    if(this.timer<=0){this.scan();this.timer=.16}
    if(!this.h.free||this.h.pending)return
    for(const [o,m] of this.meshes)if(m.parent){
      m.position.y=o.at[1]+1.04+.081*sin(2.4*t+o.at[0])
      m.rotation.y=t*1.51+o.at[2]
    }
    const a=this.active
    if(a){
      const off=a.night&&!this.night
      const diving=this.h.call<boolean>('waters:diving')
      const detail=off?'夜间才会出现 · 在成长手册可调整时间':
        this.wrongRoom?this.h.call('venue:inside')?'从门口离开当前场馆，继续导航。':'先前往对应店铺，步行进门。':a.hint
      this.h.status('寻宝 · '+a.name,detail,undefined,diving?30:43)
      // Never cover the divers' oxygen gauge or their emergency exit arrow.
      if(this.reached&&!this.wrongRoom&&(!diving||(this.h.call<number>('waters:air')??1)>.22))
        this.h.target(this.pin,a.name+(a.dive?' · 深 '+a.dive+' 米':''))
    }
    if(this.nearest&&this.eligible(this.nearest))this.h.offer('收藏 · '+this.nearest.name,this.collect,66)
  }
  leave(){
    this.timer=0;this.nearest=undefined
    for(const e of this.entries){if(e.shown)this.hide(e.o);e.shown=false}
  }
  reset(){this.leave();this.stop()}
}
