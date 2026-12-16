import {Group,Mesh,type Vector3} from 'three'
import type {City,Interaction} from './city'
import {Build,GeometrySet,K} from './geometry'
import {Space,type Body} from './space'
import {ladder} from './craft'
import {cos,half,PI,sin,vec,type Pt} from './math'

// Build only the current event. The temporary grid gives us the exact set
// of broad-phase buckets to undo, preserving other users of the same cells.
export class CourseKit{
  readonly root=new Group()
  readonly g:Build
  readonly climbs:Interaction[]=[]
  constructor(private city:City){
    this.g=new Build(new GeometrySet(new Space(),city.studio.atlas,true))
    this.root.name='校园探索'
  }
  install(){
    const {g,city}=this
    g.geo.finish(city.studio.scenery,this.root,false)
    for(const b of g.space.all)city.space.insert(b)
    if(this.root.children.length)city.dynamic.add(this.root)
  }
  remove(){
    const {g,city}=this
    const drop=<T>(list:T[],item:T)=>{
      const index=list.indexOf(item)
      if(index>=0)list.splice(index,1)
    }
    for(const item of this.climbs)drop(city.actions,item)
    for(const [key,bodies] of g.space.grid){
      const local=city.space.grid.get(key)
      if(!local)continue
      for(const b of bodies)drop(local,b)
      if(!local.length)city.space.grid.delete(key)
    }
    for(const b of g.space.all){b.active=false;drop(city.space.all,b)}
    this.root.removeFromParent()
    this.root.traverse(node=>{if(node instanceof Mesh)node.geometry.dispose()})
    this.root.clear()
    g.geo.clusters.length=0
  }
  // The same material and vertex layout as the school's clocks and lanterns.
  ornament(at:Vector3,draw:(g:Build)=>void){
    const set=new GeometrySet(this.g.space,this.city.studio.atlas,true)
    const pivot=new Group()
    draw(new Build(set))
    set.finish(this.city.studio.scenery,pivot,false)
    pivot.position.copy(at)
    this.root.add(pivot)
    return pivot
  }
}

const ink=0x263c58,brass=0xf5c05b,white=0xe5fbff,blue=0x2688c8
export interface Stop{
  name:string
  at:Vector3
  hint?:string
  radius?:number
  pad?:Body
  prop?:Group
  depth?:number
}
export function point(name:string,x:number,y:number,z:number,hint?:string,radius?:number):Stop{
  return {name,at:vec(x,y,z),hint,radius}
}

// These approaches appear only after the player walks into the booking
// circle. Both start on permanent paving, below the first scored section.
export function marketLadder(kit:CourseKit,city:City){
  const x=-104.7,z=-113.99,lip=city.space.ground(x,z-.66).height
  const item=ladder(city,kit.g,x,lip,z,0,lip,false)
  item.name='攀上茶铺屋檐'
  kit.climbs.push(item)
  for(const sign of [-1,1]){
    kit.g.box(x+sign*.395,.04,z+.258,.069,lip+.44,.041,brass,K.gold)
    for(const y of [4.21,8.77])kit.g.box(x+sign*.395,y,z-.06,.151,.116,.614,ink,K.wood)
  }
  return point('茶铺外梯',item.pos.x,0,item.pos.z,'靠近茶铺外梯，按交互键爬上屋顶。')
}

export function lavaStairs(kit:CourseKit,first:Stop){
  const {x,y,z}=first.at
  kit.g.incline(x,.07,z+2,2.28,y-.07,1.36,ink,K.tileDark,'metal',3)
  first.hint='沿三级台阶走上蓝色起跳台。'
  return first
}

// Each dot is sampled on the actual hip roof. Landing on the balcony or
// lower awning is a fall even if the player is still high above the road.
export function market(kit:CourseKit,city:City){
  const g=kit.g
  const timber=0x98512f
  // Take-off deck above the steep west hip and a maintenance bridge
  // between the two eaves which are more than four metres apart.
  const boards=(x:number,y:number,w:number,d:number)=>{
    const f=g.at(x,y,-116.5)
    const body=f.block(0,-.16,0,w,.16,d,timber,K.wood,'platform','wood')
    body.camera=false
    for(const sign of [-1,1]){
      f.box(0,-.3,sign*(d*.5-.12),w,.15,.15,ink,K.wood)
      f.box(0,-.044,sign*(d*.5-.012),w,.055,.041,brass,K.gold)
    }
    const n=Math.ceil(w/.34)
    for(let i=0;i<n;i++)f.box(w*((i+.5)/n-.5),-.017,0,w/n-.014,.034,d,i%2?0xd49554:0xc28449,K.wood)
  }
  boards(-100.73,10.41,2.98,2.16)
  boards(-96.64,10.655,3.04,2.16)
  for(const sign of [-1,1]){
    const z=-116.5+sign*.79
    g.beam([-101.7,9.83,z],[-99.5,10.21,z],.15,.17,ink,K.wood)
    g.box(-99.7,8.96,z,.13,1.32,.13,timber,K.wood)
  }
  for(let i=0;i<5;i++)boards(-85.04+i*1.36,10.58+.177*i,1.362,1.62)
  for(const sign of [-1,1]){
    const z=-116.5+sign*.62
    g.beam([-85.9,10.19,z],[-78.72,10.96,z],.14,.24,ink,K.wood)
    g.beam([-85.16,9.21,z],[-83.01,10.49,z],.14,.16,timber,K.wood)
    g.beam([-79.58,9.7,z],[-81.7,10.57,z],.14,.16,timber,K.wood)
  }
  const tile=(name:string,x:number,z:number,hint:string,r=1.65)=>
    point(name,x,city.space.ground(x,z).height,z,hint,r)
  return [
    point('茶铺跳板',-99.99,10.41,-116.5,'沿坡下到金边木板',1.08),
    point('糖铺南檐',-96.35,10.655,-116.5,'从跳板前半段助跑起跳',1.8),
    tile('糖铺正脊',-91.27,-120.54,'顺青瓦坡走到最高处'),
    tile('木桥入口',-86.42,-116.5,'向右前方下坡，找到金边木桥',.96),
    point('窄木桥',-82.32,10.934,-116.5,'沿木桥直行，不要提前转向',1.14),
    tile('面馆南檐',-78.04,-116.5,'沿木桥走到对面屋檐',1.21),
    tile('面馆正脊',-71.5,-120.16,'桥尾上瓦，沿坡找屋脊',2.15),
    tile('面馆东檐',-64.38,-116.5,'顺斜脊下到另一端',1.02),
    tile('包子铺',-54.13,-115.87,'向前助跑跳过窄巷，落到矮屋顶',2.24)
  ]
}

// A reversible exercise course on the empty side of the South Court.
// The warm mosaic is a visual layer. Only the raised pads carry the feet.
export function lava(kit:CourseKit){
  const g=kit.g.at(124.8,.07,89.4)
  g.box(0,0,0,7.94,.119,24.29,ink,K.tileDark)
  g.box(0,.119,0,7.9,.017,24.25,0xffb442,K.lamp)
  const n=5,m=15
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){
    const slab=g.at((i-2)*1.56,.141,(j-7)*1.607)
    const x=.764,z=.789,u=.28*sin(i*4+j*2),v=.3*cos(i+j*5)
    const p:Pt=[u,0,v],rim:Pt[]=[[-x,0,-z],[-x,0,z],[x,0,z],[x,0,-z]]
    for(let k=0;k<4;k++)slab.tri(rim[k],rim[(k+1)%4],p,[0xbc4434,0xdb5436,0xc64530,0xe66134][(i+j+k)%4])
  }
  const steps:Stop[]=[]
  const xs=[-.8,.36,1.15,-.05,-1.15,-.4,1.02,.04]
  for(let i=0;i<xs.length;i++){
    const f=g.at(xs[i],0,10.5-i*3)
    const w=i===0||i===7?2.66:2.23,h=.54+.11*(i%3)
    const pad=f.block(0,0,0,w,h,w,ink,K.tileDark,'platform','metal')
    pad.camera=false
    f.box(0,h-.13,0,w+.015,.1,w+.015,brass,K.gold)
    f.flat(0,h+.01,0,w-.04,w-.04,white)
    f.flat(0,h+.016,0,w-.21,w-.21,i===7?0x17af93:blue)
    for(const sign of [-1,1])f.beam([0,h+.031,-.33],[.415*sign,h+.031,.17],.106,.022,white,K.lamp)
    steps.push({at:f.v(0,h,0),name:i===0?'起跳台':i===7?'终点台':'第'+i+'跳',pad})
  }
  return steps
}

export const towerStart:Pt=[145,0,26.9]
// The original switchbacks run up the south wall to 21.6 m. Five flight
// anchors continue that same route over the real curved polygon caps.
export function tower(kit:CourseKit,city:City){
  const steps=[
    point('星桥外梯',162.18,5.4,26.9,'沿直梯上楼，平台处左转',1.67),
    point('第一折',162.36,5.4,23.6,'在平台上左转，绕过扶手',1.32),
    point('第二层平台',148.92,10.8,23.6,'沿外梯向上，平台处右转',1.69),
    point('第二折',148.62,10.8,20.3,'右转走到最后一段楼梯',1.32),
    point('南楼屋面',162.44,16.2,20.3,'折返登上南楼',1.79),
    point('悬桥入口',178.4,16.2,20.3,'沿屋面直行，尽头左转',1.84)
  ]
  const g=kit.g.at(182,0,-10)
  for(let i=0;i<5;i++){
    const r=18.57-.33*i,edge=r*cos(PI/8),s=i%2?1:-1,x=s*3.6
    const roof=city.space.near(182,-10).find(b=>b.feature==='roof'&&Math.abs(b.bottom-(26.677+i*11.83))<.001)!
    const lip=roof.height(182+x,-10+edge-.66),bottom=i?27+(i-1)*11.83+1.15:21.40
    const item=ladder(city,g,x,lip,edge,0,lip-bottom,false)
    kit.climbs.push(item)
    item.range=1.52
    item.name='攀上第'+(i+1)+'层飞檐'
    // Brass handrails and cross-ties visibly fasten to the eave.
    const a=g.at(x,lip,edge)
    for(const j of [-1,1]){
      a.box(j*.395,bottom-lip,.259,.071,lip-bottom+.57,.041,brass,K.gold)
      for(let t=-.22;t>bottom-lip;t-=2.17)a.box(j*.395,t,.15,.15,.081,.27,blue,K.lacquer)
    }
    steps.push({name:i===0?'悬桥顶端':'第'+(i+1)+'架爬梯',at:item.pos.clone().setY(bottom),
      hint:i?'横过瓦面，走上对侧金边踏板':'上悬桥，靠近檐下爬梯',radius:1.71})
    steps.push({name:'第'+(i+1)+'层飞檐',at:item.to.clone().setY(lip),hint:'按交互键攀梯，翻过檐口后再移动',radius:1.4})
    if(i===4)break
    const base=27+i*11.83
    // A short fan of shallow treads lifts each ladder foot above the
    // tile ends. The inner edge stays outside the raised lantern gallery.
    for(const z of [edge-.76,edge+.36]){
      g.beam([-s*.01,base+.103,z],[-s*3.21,base+1.001,z],.128,.17,ink,K.wood)
    }
    for(let k=0;k<5;k++){
      const width=k===4?1.92:.72
      const u=-s*(k===4?3.6:.12+.72*k),h=.31+.21*k
      const f=g.at(u,base+h,edge-.21)
      const pad=f.block(0,-.177,0,width,.177,1.91,ink,K.tileDark,'platform','metal')
      pad.camera=false
      f.flat(0,.007,0,width-.036,1.85,0x4c728b,K.enamel)
      f.box(0,-.051,.942,width,.056,.051,brass,K.gold)
      f.box(-s*(width/2-.044),-.004,0,.062,.019,1.83,brass,K.gold)
      if(k===4)for(const dx of [-.74,.74]){
        f.beam([dx,-1.12,-.27],[dx,-.19,.8],.119,.165,ink,K.wood)
        f.box(dx,-1,-.27,.13,.84,.13,ink,K.wood)
      }
    }
  }
  const apex=city.space.ground(182,-8.41).height
  steps.push(point('塔刹金座',182,apex,-8.41,'沿瓦面登上宝顶，在金座前驻足',1.18))
  return steps
}

export function bells(kit:CourseKit){
  const result:Stop[]=[]
  const colors=[0x60c8e9,0xff987c,0x4ad9c4,0xaeb1ff,0xffdf71]
  const names=['晴空','朱霞','春溪','夜岚','金辉']
  for(const [i,[x,side]] of [[-64,-1],[-55.1,1],[-42,-1],[-29.7,1],[-15.5,-1]].entries()){
    // Mount each bracket to a solid section of the original balcony rail.
    const z=-80+side*(i===4?2.24:1.663),f=kit.g.at(x,5.4,z)
    f.box(0,.81,0,.096,1.66,.1,ink,K.wood)
    f.box(0,2.396,-side*.28,.12,.078,.69,brass,K.gold)
    const pivot=f.v(0,2.4,-side*.54)
    const prop=kit.ornament(pivot,g=>{
      g.post(0,-.357,0,.026,.37,brass,6,K.gold)
      g.oval(0,-.39,0,.211,.188,.211,colors[i],K.enamel,10,5)
      g.post(0,-.53,0,.266,.136,colors[i],12,K.enamel,.209)
      g.post(0,-.559,0,.279,.045,brass,12,K.gold)
      g.post(0,-.894,0,.017,.35,white,6,K.lamp)
      g.oval(0,-.649,0,.071,.075,.071,brass,K.gold,8,4)
      g.box(0,-1.337,0,.154,.476,.026,colors[i],K.cloth)
      g.at(0,-1.12,0,half/2).box(0,-.05,0,.11,.1,.119,white,K.lamp)
    })
    result.push({name:names[i]+'风铃',at:f.v(0,0,-side*.72),prop})
  }
  return result
}

export function pearl(kit:CourseKit,at:Vector3){
  return kit.ornament(at,g=>{
    g.oval(0,0,0,.205,.205,.205,0xc4ffff,K.lamp,10,6)
    for(let i=0;i<6;i++){
      const f=g.at(0,0,0,i*PI/3)
      f.tube([0,-.236,.085],[0,-.034,.35],.092,.024,i%2?0x28a5c5:brass,6,K.gold)
      f.oval(0,.36+(i%3)*.214,.29,.028,.04,.028,white,K.lamp,5,3)
    }
  })
}
