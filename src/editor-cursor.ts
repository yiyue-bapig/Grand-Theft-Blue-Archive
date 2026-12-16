import {BufferAttribute,BufferGeometry,Line,LineDashedMaterial,type Object3D} from 'three'
import type {Campus} from './campus-api'
import {abs,clamp,cos,damp,max,min,PI,sin} from './math'
import {check,deck,kit,kinds,limit,piece,within,type Piece,type Kind} from './editor-course'
import {deckHeight,type Layout} from './editor-world'
import {WATER} from './render'

// A cursor-centred orbit keeps placement usable in pointer lock and with
// only the keyboard. Camera input is consumed before the regular chase lens.
export class Cursor{
  active=false
  kind:Kind='start'
  private pin?:Object3D
  private sample?:Object3D
  private guide?:Line
  private source?:Piece
  private aim=PI
  private pitch=.91
  private distance=12
  private focus=0
  private at={x:0,y:0,z:0,yaw:0}
  private initialized=false
  private turnHold=0
  private liftHold=0
  private follow=true
  private list:Piece[]=[]
  private hint=''
  private fine=false
  constructor(private h:Campus,private layout:Layout,private commit:(items:Piece[])=>void,
    private undo:(redo:boolean)=>void,private test:()=>void){
    h.on('editor:active',()=>this.active)
    h.on('editor:look',(x:number,y:number,scroll:number)=>{
      if(!this.active)return
      const rate=.0036*h.g.input.sensitivity
      this.aim-=x*rate
      this.pitch=clamp(this.pitch+y*rate,.24,1.524)
      this.distance=clamp(this.distance*Math.exp(.16*scroll),2.85,69)
    })
  }
  private label=(c:string)=>this.h.g.input.label('Key'+c)
  private ground(){
    const {x,y,z}=this.at
    let base=WATER,above=Infinity
    for(const b of this.h.g.city.space.near(x,z)){
      if(!b.active||b.feature!=='ground'&&b.feature!=='stairs'&&b.feature!=='platform'||!b.contains(x,z))continue
      const floor=b.height(x,z)
      if(floor>72)continue
      if(floor<=y+2.1)base=max(base,floor)
      else above=min(above,floor)
    }
    if(base===WATER&&above<Infinity&&above<24)base=above
    for(const d of this.list)if(deck(d.kind)&&d!==this.source){
      const top=deckHeight(d,x,z)
      if(top!==undefined&&top<=72&&top<y+2.2)base=max(base,top)
    }
    return base
  }
  private route(){
    const begin=this.list.find(p=>p.kind==='start'),end=this.list.find(p=>p.kind==='end')
    const path=this.list.filter(p=>p.kind==='gate')
    if(begin)path.unshift(begin)
    if(end)path.push(end)
    if(this.guide)this.guide.visible=path.length>1
    if(path.length<2)return
    if(!this.guide){
      const geometry=new BufferGeometry()
      geometry.setAttribute('position',new BufferAttribute(new Float32Array(26*3),3))
      geometry.setAttribute('lineDistance',new BufferAttribute(new Float32Array(26),1))
      this.guide=new Line(geometry,new LineDashedMaterial({color:0x5de5ff,dashSize:.93,gapSize:.38,toneMapped:false}))
      this.guide.frustumCulled=false
    }
    const g=this.guide.geometry,points=g.attributes.position,distances=g.attributes.lineDistance
    let length=0
    for(let i=0;i<path.length;i++){
      const pt=path[i],q=path[i-1]
      points.setXYZ(i,pt.x,pt.y+.21,pt.z)
      if(q)length+=Math.hypot(pt.x-q.x,pt.z-q.z,pt.y-q.y)
      distances.setX(i,length)
    }
    points.needsUpdate=distances.needsUpdate=true
    g.setDrawRange(0,path.length)
    this.h.g.city.dynamic.add(this.guide)
  }
  forget(){this.initialized=false}
  enter(items:Piece[],target?:Piece,here=false){
    if(this.active&&!here&&!target&&this.list===items){this.h.resume();return}
    this.active=true
    this.list=items
    if(!this.initialized||here||target){
      const {x,y,z}=target??this.h.pos
      this.aim=target?.yaw??this.h.g.lens.yaw
      const d=target?0:3.5
      const u=clamp(x+sin(this.aim)*d,-253,253),v=clamp(z+cos(this.aim)*d,-224,224)
      const scale=min(1,281.9/Math.hypot(u,v))
      this.at={x:u*scale,y:clamp(y,WATER,72),z:v*scale,yaw:this.aim}
      this.follow=!target
      if(this.follow)this.at.y=this.ground()
      this.focus=this.at.y+.48
      this.initialized=true
    }
    this.pin??=this.layout.art.pointer()
    this.h.g.city.dynamic.add(this.pin)
    this.hint='左键放置 · '+this.label('X')+' 换物件 · '+this.label('H')+' 试跑 · '+this.label('K')+' 菜单'
    this.refresh(items)
    this.select(this.kind)
    this.h.g.studio.resetMotion()
    this.h.resume()
  }
  refresh(items:Piece[]){
    this.list=items
    if(!this.active)return
    this.source=undefined
    this.layout.preview(items)
    this.route()
    this.update()
  }
  select(k:Kind){
    if(this.source){this.source=undefined;this.layout.preview(this.list)}
    this.kind=k
    if(!this.active)return
    this.sample?.removeFromParent()
    this.sample=this.layout.art.model(k)??undefined
    if(this.sample)this.h.g.city.dynamic.add(this.sample)
    this.update()
  }
  close(){
    if(!this.active)return
    this.active=false
    this.pin?.removeFromParent()
    this.sample?.removeFromParent()
    this.guide?.removeFromParent()
    this.source=undefined
    this.layout.clear()
    this.h.g.lens.reset(this.h.g.walker.yaw)
    this.h.g.studio.resetMotion()
  }
  private nearest(){
    let nearest:Piece|undefined,best=4.5
    const p=this.at
    for(const q of this.list){
      const d=(p.x-q.x)**2+(p.z-q.z)**2+.32*(p.y-q.y)**2
      if(d<=best){best=d;nearest=q}
    }
    return nearest
  }
  move(m=this.nearest()){
    if(this.source){
      this.source=undefined;this.layout.preview(this.list)
      this.h.say('已取消移动',850)
      return
    }
    if(!m){this.h.say('靠近想移动的物件中心',1150);return}
    this.select(m.kind)
    this.source=m
    this.at={x:m.x,y:m.y,z:m.z,yaw:m.yaw}
    this.follow=false
    this.layout.preview(this.list,m)
    this.update()
  }
  private place(){
    const {x,y,z,yaw}=this.at,k=this.kind,a=piece(k,x,y,z,yaw)
    if(!within(a.x,a.y,a.z)){this.h.say('已到校园边界');return}
    const next=this.list.slice()
    const old=this.source??((k==='start'||k==='end')?next.find(p=>p.kind===k):undefined)
    if(next.some(b=>b!==old&&b.kind===k&&abs(b.x-a.x)+abs(b.y-a.y)+abs(b.z-a.z)<.03)){
      this.h.say('这里已有相同物件',950)
      return
    }
    if(old)next[next.indexOf(old)]=a
    else next.push(a)
    const err=check(next)
    if(err){this.h.say(err);return}
    this.commit(next)
    this.h.cue('play:hit')
    this.h.say('已'+(old?'移动':'放置')+kit[k]+(k==='gate'?' '+next.filter(n=>n.kind==='gate').length:''),770)
    if(k==='start')this.select('gate')
  }
  tick(dt:number){
    const h=this.h,a=this.at
    h.block()
    if(h.hit('KeyH')){this.test();return}
    const dir=(x:string,y:string)=>Number(h.down(x))-Number(h.down(y))
    const fine=this.fine=h.down('AltLeft'),fast=h.down('ShiftLeft')
    const x=dir('KeyD','KeyA'),z=dir('KeyW','KeyS')
    const speed=dt*(fine?.76:fast?36:clamp(this.distance*.65,4,18))/(x&&z?1.414:1)
    const s=sin(this.aim),c=cos(this.aim)
    a.x=clamp(a.x+(s*z-c*x)*speed,-253,253)
    a.z=clamp(a.z+(c*z+s*x)*speed,-224,224)
    const d=Math.hypot(a.x,a.z)
    if(d>281.96){a.x*=281.96/d;a.z*=281.96/d}
    const turn=dir('KeyQ','KeyE')
    this.turnHold=turn?this.turnHold+dt:0
    const delta=Number(h.hit('KeyQ'))-Number(h.hit('KeyE'))
    if(delta||this.turnHold>.27)a.yaw+=PI/180*(delta?delta*(fine?1:15):turn*(fine?19:112)*dt)
    if(h.hit('KeyF')){
      this.follow=!this.follow
      h.say(this.follow?'已开启地面吸附':'已锁定当前高度',900)
    }
    const lift=dir('Space','ControlLeft')
    this.liftHold=lift?this.liftHold+dt:0
    const up=Number(h.hit('Space'))-Number(h.hit('ControlLeft'))
    if(up||this.liftHold>.19){
      this.follow=false
      a.y=clamp(a.y+(up?up*(fine?.01:.25):lift*dt*(fine?.36:fast?12:3.5)),WATER,72)
    }else if(this.follow)a.y=this.ground()
    if(h.hit('KeyX'))this.select(kinds[(kinds.indexOf(this.kind)+(fast?-1:1)+kinds.length)%kinds.length])
    if(h.hit('KeyZ')||h.hit('KeyY'))this.undo(h.hit('KeyY'))
    else if(h.hit('KeyI'))this.move()
    else if(h.hit('KeyU')){
      const q=this.source??this.nearest()
      if(q){this.commit(this.list.filter(p=>p!==q));h.say('已删除'+kit[q.kind],780)}
      else h.say('请对准物件中心',890)
    }else if(h.hit('Mouse0')||h.hit('Enter'))this.place()
    this.update()
    const heading=(Math.round(a.yaw*180/PI)%360+360)%360
    const nearby=this.source??this.nearest()
    let point=''
    if(nearby?.kind==='gate'){
      let index=0
      for(const p of this.list){if(p.kind==='gate')index++;if(p===nearby)break}
      point=' '+index
    }
    const text=nearby?this.source?'左键放下 · 右键取消':kit[nearby.kind]+point+' · 右键移动 · '+this.label('U')+' 删除':this.hint
    h.status((this.source?'移动 ':'摆放 ')+kit[this.kind]+'　'+heading+'° · '+(this.follow?'贴地 ': '高 ')+a.y.toFixed(2)+' 米',
      text+'　'+this.list.length+'/'+limit,this.list.length/limit,97)
  }
  private update(){
    const {x,y,z,yaw}=this.at
    if(this.sample){
      this.sample.position.set(x,y+.026,z)
      this.sample.rotation.y=yaw
      const p=this.nearest()
      this.sample.visible=this.source!==undefined||p?.kind!==this.kind||abs(p.x-x)+abs(p.z-z)+abs(p.y-y)>.08
    }
    if(this.pin){
      this.pin.position.set(x,y+.12,z)
      this.pin.rotation.y=yaw
      const r=this.kind==='ramp'||deck(this.kind)?3.24:this.kind==='boost'?2.53:this.kind==='bounce'?1.95:
        this.kind==='mini'||this.kind==='sedan'?2.36:clamp(this.distance*.06,.34,1.3)
      this.pin.scale.setScalar(r)
    }
  }
  frame(dt:number){
    if(!this.active)return
    const {x,y,z}=this.at,cam=this.h.g.studio.camera
    const horizontal=cos(this.pitch)*this.distance
    this.focus=damp(this.focus,y+(this.fine?.2:.52),15,dt||1)
    cam.position.set(x-sin(this.aim)*horizontal,this.focus+sin(this.pitch)*this.distance,z-cos(this.aim)*horizontal)
    cam.lookAt(x,this.focus,z)
    cam.updateMatrixWorld()
  }
}
