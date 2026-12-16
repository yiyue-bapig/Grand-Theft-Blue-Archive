import type {Object3D,Vector3} from 'three'
import type {Campus} from './campus-api'
import type {Car} from './motors-chassis'
import {movingDeck} from './motors-ground'
import {abs,clamp,cos,hypot,max,min,sin,type Pt} from './math'
import {Body} from './space'
import {deck,movable,parked,sports,trigger,within,xyz,type Piece,type Kind} from './editor-course'
import {EditorArt,grade,rampHeight} from './editor-art'

type Loose={pos:Vector3,held:boolean,removed:boolean,car?:Car,form:{h:number}}
type Mount={
  p:Piece,node?:Object3D,car?:Car,loose?:Loose,bodies:Body[],s:number,c:number,
  cooldown:number,scored:boolean,live:boolean
}
function remove<T>(items:T[],item:T){
  const i=items.indexOf(item)
  if(i>=0)items.splice(i,1)
}
export function deckHeight(p:Piece,x:number,z:number){
  const s=sin(p.yaw),c=cos(p.yaw),u=x-p.x,v=z-p.z,d=u*s+v*c
  if(abs(u*c-v*s)>2.6||abs(d)>(p.kind==='ramp'?3.5:2.6))return
  return p.y+(p.kind==='ramp'?grade(d):0)
}

// Preview meshes never enter the simulation. Every live collider and every
// borrowed object belongs to one mount so retries cannot duplicate them.
export class Layout{
  readonly art:EditorArt
  private own=new Map<Piece,Mount>()
  private borrowed=new Set<Mount>()
  private solids:Body[]=[]
  private pads:Mount[]=[]
  private moving:Mount[]=[]
  private deferred=new Set<Car>()
  private rested=new WeakMap<Loose,number>()
  private phase=0
  score=0
  enabled=false
  constructor(private h:Campus){
    this.art=new EditorArt(h)
    h.on('editor:solids',()=>this.solids)
    h.on('editor:floor',(x:number,y:number,z:number)=>{
      let best:number|undefined
      for(const b of this.solids)if(b.name==='movingDeck'&&b.contains(x,z)){
        const top=b.height(x,z)
        if(top<=y+.25&&(best===undefined||top>best))best=top
      }
      return best
    })
    h.on('editor:add',(kind:Kind,pos:Pt,yaw=0)=>{
      if(!Array.isArray(pos)||pos.length!==3)return
      const [x,y,z]=pos
      if(this.borrowed.size>=24||!within(x,y,z)||!Number.isFinite(yaw)||!deck(kind)&&!trigger(kind))return
      const m=this.add({kind,x,y,z,yaw},true)
      if(m)this.borrowed.add(m)
      return m
    })
    h.on('editor:remove',(m:Mount)=>{
      if(!this.borrowed.delete(m))return false
      this.drop(m)
      return true
    })
  }
  private add(p:Piece,live:boolean){
    const h=this.h,k=p.kind
    const m:Mount={p,live,bodies:[],s:sin(p.yaw),c:cos(p.yaw),cooldown:0,scored:false}
    if(live&&movable(k)){
      m.loose=h.call('object:add',k,xyz(p),p.yaw)
      return m.loose?m:null
    }
    if(live&&parked(k)){
      m.car=h.call('car:add',k,xyz(p),p.yaw)
      return m.car?m:null
    }
    const node=this.art.model(k)
    if(!node)return null
    m.node=node
    node.position.set(p.x,p.y,p.z)
    node.rotation.y=p.yaw
    h.g.city.dynamic.add(node)
    if(!live)return m
    const space=h.g.city.space
    const install=(b:Body)=>{
      m.bodies.push(b)
      this.solids.push(b)
      space.dynamic.push(b)
    }
    if(deck(k)){
      const ramp=k==='ramp',top=p.y+(ramp?rampHeight:0)
      const body=new Body(p.x,p.z,2.6,ramp?3.5:2.6,p.y-.18,top,p.yaw,'road',ramp?'stairs':'platform')
      if(ramp)body.cap=(x,z)=>p.y+grade(clamp((x-p.x)*m.s+(z-p.z)*m.c,-3.5,3.5))
      body.name='movingDeck'
      install(body)
      movingDeck(space,body,true)
      if(k==='platform')this.moving.push(m)
    }
    const sport=sports(k)
    if(sport){
      h.call('sport:register',sport,node)
      const width=k==='hoop'?0:k==='goal'?1.95:3.8
      for(const x of width?[-width,width]:[0]){
        const post=new Body(p.x+m.c*x,p.z-m.s*x,.09,.09,p.y,p.y+(width===0?3.75:width<2?2.15:2.4),0,'metal','prop')
        post.name='sportsPost';post.radius=.09;post.noClimb=true
        install(post)
      }
    }
    if(trigger(k))this.pads.push(m)
    return m
  }
  private drop(m:Mount){
    const h=this.h,space=h.g.city.space
    if(m.loose)h.call('object:remove',m.loose)
    if(m.car){
      if(m.car.rig.root.userData.tethered&&h.call('car:towed')===m.car)h.call('car:detach')
      if(h.g.fleet.active===m.car&&!h.g.transferring)h.g.fleet.leave(h.g.walker)
      if(!h.call('car:remove',m.car))this.deferred.add(m.car)
    }
    if(m.node){
      if(m.live&&sports(m.p.kind))h.call('sport:remove',m.node)
      m.node.removeFromParent()
    }
    for(const b of m.bodies){
      b.active=false
      if(b.name==='movingDeck')movingDeck(space,b,false)
      remove(space.dynamic,b);remove(this.solids,b)
    }
    remove(this.moving,m);remove(this.pads,m)
  }
  clear(){
    for(const m of this.own.values())this.drop(m)
    this.own.clear()
    this.score=this.phase=0
    this.enabled=false
  }
  preview(items:Piece[],moving?:Piece){
    if(this.enabled)this.clear()
    for(const [piece,m] of this.own){
      if(!items.includes(piece)){this.drop(m);this.own.delete(piece)}
      else if(m.node)m.node.visible=piece!==moving
    }
    for(const p of items)if(!this.own.has(p)&&p!==moving){
      const m=this.add(p,false)
      if(m)this.own.set(p,m)
    }
  }
  deploy(items:Piece[]){
    this.clear()
    if(this.deferred.size)this.before(0)
    this.enabled=true
    // Decks must already be collidable when the car and item APIs probe
    // their footprints. File order only determines checkpoint order.
    let failed=0
    for(const phase of [true,false])for(const p of items)if(deck(p.kind)===phase){
      const m=this.add(p,true)
      if(m)this.own.set(p,m)
      else failed++
    }
    return failed
  }
  hide(p:Piece){
    const node=this.own.get(p)?.node
    if(node)node.visible=false
  }
  before(dt:number){
    if(this.deferred.size)for(const c of this.deferred){
      if(this.h.call('car:remove',c)||!c.body.active)this.deferred.delete(c)
    }
    if(!this.moving.length)return
    this.phase+=dt
    const rise=.52*(1-cos(1.85*this.phase))
    for(const m of this.moving){
      const b=m.bodies[0]
      m.node!.position.y=b.top=m.p.y+rise
      b.bottom=b.top-.18
    }
  }
  private hit(m:Mount,points:number){
    if(m.scored)return
    m.scored=true
    this.score+=points
    m.node!.visible=false
    this.h.cue('play:hit',m.node!.position)
    this.h.say('命中！ +'+points+' 分　共 '+this.score+' 分',1500)
    this.h.call('editor:score',m,this.score)
  }
  private player(m:Mount,x:number,y:number,z:number){
    const h=this.h,g=h.g,w=g.walker,car=g.fleet.active,bike=g.rides.active,k=m.p.kind
    if(k==='target'){
      if(abs(x)<(car?1.32:.75)&&abs(z)<(car?1.67:.55)&&y>-.6&&y<1.96)this.hit(m,50)
      return
    }
    if(k==='boost'){
      if(abs(x)>1.9||abs(z)>2.4||abs(y)>.4)return
      if(car){
        if(!car.grounded||car.wear.disabled)return
        const gain=clamp(25-car.vel.x*m.s-car.vel.z*m.c,0,12)
        car.vel.x+=m.s*gain;car.vel.z+=m.c*gain
        car.speed=car.vel.x*sin(car.yaw)+car.vel.z*cos(car.yaw)
      }else if(bike)bike.speed=max(bike.speed,bike.kind==='boat'?14:12)
      else if(w.grounded&&w.canBoard){w.vel.x=m.s*14;w.vel.z=m.c*14}
      else return
      m.cooldown=.56
      h.cue('nitroStart',h.pos,.75)
      return
    }
    const ramp=k==='ramp'
    if(ramp){
      if(abs(x)>2.6||z<(bike?2.43:2.84)||z>3.5||abs(y-grade(z))>.27)return
      const v=car?.vel??w.vel
      if(v.x*m.s+v.z*m.c<(car?4:1.3))return
    }else if(x*x+z*z>1.72**2||abs(y)>.34)return
    const launched=car?car.jump(ramp?clamp(abs(car.speed)*.127,.85,3.25):4.25):
      bike?h.call<boolean>('ride:jump',ramp?5.5:7):w.kickOff(-1,ramp?7.5:12.75)
    if(!launched)return
    m.cooldown=.55
    h.cue('spring',h.pos,1)
    h.call('editor:launch',m,car??bike??w)
  }
  after(dt:number,t:number){
    if(!this.pads.length)return
    const h=this.h,at=h.g.rides.active?.rig.root.position??h.pos
    let objects:Loose[]|undefined
    for(const m of this.pads){
      if(m.scored)continue
      const p=m.p,u=at.x-p.x,v=at.z-p.z
      if(m.cooldown>0)m.cooldown-=dt
      else if(!h.g.transferring&&abs(u)+abs(v)<8)
        this.player(m,u*m.c-v*m.s,at.y-p.y,u*m.s+v*m.c)
      if(m.scored||p.kind==='ramp'||u*u+v*v>65*65)continue
      objects??=h.call<Loose[]>('object:list')??[]
      for(const o of objects){
        if(o.removed||o.held||o.car)continue
        const a=o.pos.x-p.x,b=o.pos.z-p.z
        if(abs(a)+abs(b)>5)continue
        const x=a*m.c-b*m.s,y=o.pos.y-p.y,z=a*m.s+b*m.c
        if(p.kind==='target'){
          const d=hypot(x,y-1.39)
          if(d<.86&&abs(z)<.26){this.hit(m,d<.31?200:100);break}
        }else if(abs(y-.5*o.form.h)<.22&&(this.rested.get(o)??0)<=t){
          const bounce=p.kind==='bounce'
          if(bounce?x*x+z*z>1.72**2:abs(x)>1.9||abs(z)>2.4)continue
          const vel=h.call<Vector3>('object:velocity',o)
          if(vel&&h.call('object:kick',o,bounce?[vel.x,9.4,vel.z]:[m.s*13,max(.8,vel.y),m.c*13]))
            this.rested.set(o,t+.55)
        }
      }
    }
  }
}
