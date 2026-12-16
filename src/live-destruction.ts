import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import type {Campus,Module} from './campus-api'
import {compact} from './build-mode'
import {Body} from './space'
import {sceneryGroup} from './prop-terrain'
import {abs,clamp,hypot,max,min,sat,sin,type Pt,vec} from './math'
import {destructionSites} from './breakable-sites'
import type {DebrisStage,DestructKind,DestructSite,DestructionLink,Smash} from './destruct-api'
import {Display,maxTemporary,type DisplaySlot} from './destruct-display'
import {Fragments} from './destruct-parts'
import {FractureFX} from './destruct-fx'
import {recoveryFor} from './world-recovery'

type Fixture={
  site:DestructSite
  display:Display
  slot:DisplaySlot
  at:T.Vector3
  body:Body
  col:R.Collider
  temporary:boolean
  broken:boolean
  damage:number
  shake:number
  repair:boolean
}
type Impact={power:number,player:boolean,from:T.Vector3}
type Stats={total:number,player:number,best:number,byKind:Record<string,number>}
type Saved={v:1,stats:Stats,sites:[string,number][]}
type Flags={gravity?:number,elastic?:boolean}
const resistance:Record<DestructKind,number>={
  stand:.43,dining:.35,glass:.245,hanging:.31,fence:.36,trash:.335,hydrant:.505,timber:.415,tile:.25
}
const points:Record<string,number>={
  stand:155,dining:115,glass:90,hanging:125,fence:85,trash:70,hydrant:140,timber:90,tile:135,
  pole:125,cart:95,crate:80,urn:70,blossom:60,table:65,chair:50,board:65,bin:65,barrier:70,
  carton:45,empty:55,sign:70,basket:50,stool:45,luggage:50,hamper:45,parcel:45,cone:40
}
const up=vec(0,1,0)
const defaultFlags:Flags={}
const isCount=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0&&n<=1e9
const fresh=():Stats=>({total:0,player:0,best:0,byKind:{}})
function position(p:Pt|T.Vector3){
  if(!p)return
  const {x,y,z}=Array.isArray(p)?{x:p[0],y:p[1],z:p[2]}:p
  if(Number.isFinite(x)&&Number.isFinite(y)&&Number.isFinite(z)&&abs(x)<269&&abs(z)<242&&y> -12&&y<126)return vec(x,y,z)
}
function separation(b:Body,p:T.Vector3){
  const dx=p.x-b.x,dz=p.z-b.z
  return hypot(max(0,abs(b.c*dx-b.s*dz)-b.hw),max(0,b.bottom-p.y,p.y-b.top),max(0,abs(b.s*dx+b.c*dz)-b.hd))
}

export class BreakableWorld implements DestructionLink{
  private group=new T.Group()
  private displays=new Map<DestructKind,Display>()
  private sites=new Map<string,Fixture>()
  private fixtures=new Map<number,Fixture>()
  private damaged=new Set<Fixture>()
  private impacts=new Map<Fixture,Impact>()
  private stage:DebrisStage
  private fx:FractureFX
  private parts:Fragments
  private stats=fresh()
  private chain=[0,0]
  private last=[-8,-8]
  private lastAt=[vec(),vec()]
  private changed=false
  private saving=0
  private serial=0
  private temporary=0
  private reporting=false
  private lastShock=-1
  private enabled=true
  private now=0
  private flags:Flags={}
  get moving(){return this.parts.awake>0}
  constructor(private h:Campus){
    const {city,props}=h.g
    this.stage=props.connectDestruction(this)
    this.fx=new FractureFX(this.group,city.studio.u)
    this.parts=new Fragments(city,this.group,this.stage)
    this.group.name='街市 · 可拆分陈设'
    city.dynamic.add(this.group)
    if(compact)city.studio.worldPass?.secondaryGroup(this.group)
    const sites=destructionSites(city)
    for(const kind of Object.keys(resistance) as DestructKind[]){
      this.displays.set(kind,new Display(city,this.group,kind,sites.filter(s=>s.kind===kind).length))
    }
    for(const site of sites)this.add(site,false)
    this.restore()
    h.on('action:save',()=>{this.save()})
    h.on('world:state',()=>this.state())
    h.on('world:spawn',(kind:DestructKind,p:Pt|T.Vector3,yaw=0,id?:string)=>{
      const at=position(p)
      if(!at||!this.displays.has(kind)||!Number.isFinite(yaw)||this.temporary>=maxTemporary)return ''
      if(id===undefined)id='temporary/'+(++this.serial)
      if(typeof id!=='string'||!id.trim()||id.length>128||this.sites.has(id))return ''
      this.add({kind,x:at.x,y:at.y,z:at.z,yaw,id,zone:0},true)
      return id
    })
    h.on('world:remove',(id:string)=>this.remove(id))
    h.on('world:clear',(prefix='')=>this.clear(prefix))
    h.on('world:repair',()=>this.repair())
    h.on('world:break',(p:Pt|T.Vector3,radius:number,power:number,player=true)=>{
      const at=position(p)
      if(!this.enabled||this.reporting||!at||!Number.isFinite(radius)||!Number.isFinite(power)||radius<=0||power<=0)return 0
      const count=props.pulse(at,radius,sat(power)*14,player===true)
      if(count&&this.now-this.lastShock>.24){
        this.lastShock=this.now
        h.call('world:shock',at,sat(power),player===true)
      }
      return count
    })
  }
  private add(site:DestructSite,temporary:boolean){
    const {x,y,z,yaw,kind,id}=site,display=this.displays.get(kind)!
    const {w,h,d}=display.model
    const glass=kind==='glass',metal=glass||kind==='hydrant'||kind==='trash'
    const body=new Body(x,z,w*.49,(glass?.075:d*.48),y,y+h,yaw,metal?'metal':kind==='tile'?'tile':'wood','prop')
    body.name='breakable:'+id
    body.noClimb=true
    if(temporary){this.h.g.city.space.dynamic.push(body);this.temporary++}
    else this.h.g.city.space.insert(body)
    const at=vec(x,y+h*.5,z)
    const col=this.stage.world.createCollider(R.ColliderDesc.cuboid(body.hw,h*.5,body.hd).setTranslation(x,at.y,z)
      .setRotation(new T.Quaternion().setFromAxisAngle(up,yaw)).setFriction(.68).setCollisionGroups(sceneryGroup))
    const entry:Fixture={site,body,col,at,display,slot:display.add(site),temporary,broken:false,damage:0,shake:0,repair:false}
    this.sites.set(id,entry)
    this.fixtures.set(col.handle,entry)
    if(!this.enabled)this.activate(entry,false)
    body.giveWay=(nx,nz,closing,vx,vz,source)=>{
      if(!body.active)return true
      const player=source?source===this.h.g.active?.body:!!this.h.g.active&&at.distanceToSquared(this.h.pos)<17
      const rig=player?this.h.g.fleet?.active?.rig?.root?.userData:undefined
      const blade=rig?.model==='dozer'&&rig.bladeRaised!==true&&source&&nx*source.s+nz*source.c>.48
      const speed=blade?closing*1.6+.75:closing
      if(speed>1.1&&entry.shake<.24||speed>5.6){
        const from=at.clone().sub(vec(nx*speed+.24*vx,0,nz*speed+.24*vz))
        this.strike(entry,from,sat(speed/10.8),player)
      }
      return entry.broken
    }
    this.stage.dirty()
  }
  private activate(e:Fixture,active:boolean){
    if(e.body.active===active)return
    e.body.active=active
    e.col.setEnabled(active)
    this.stage.dirty(true)
  }
  private remove(id:string){
    const e=this.sites.get(id)
    if(!e?.temporary)return false
    this.activate(e,false)
    this.fixtures.delete(e.col.handle)
    this.stage.world.removeCollider(e.col,true)
    this.stage.dirty()
    const list=this.h.g.city.space.dynamic,i=list.indexOf(e.body)
    if(i>=0)list.splice(i,1)
    this.temporary--
    this.damaged.delete(e)
    this.impacts.delete(e)
    this.sites.delete(id)
    e.display.remove(e.slot)
    this.parts.clear(id)
    this.fx.clear(id)
    return true
  }
  private clear(prefix:string){
    if(typeof prefix!=='string')return 0
    const before=this.temporary
    for(const [id,e] of this.sites)if(e.temporary&&id.startsWith(prefix))this.remove(id)
    return before-this.temporary
  }
  private notify(id:string,kind:string,at:T.Vector3,power:number,player:boolean){
    const k=player?1:0
    this.chain[k]=this.now-this.last[k]<1.42&&this.lastAt[k].distanceToSquared(at)<24**2?this.chain[k]+1:1
    this.last[k]=this.now
    this.lastAt[k].copy(at)
    const chain=this.chain[k],stats=this.stats
    stats.total++
    stats.byKind[kind]=(stats.byKind[kind]??0)+1
    if(player){
      stats.player++
      stats.best=max(stats.best,chain)
    }
    this.changed=true
    const event:Smash={id,kind,pos:at.clone(),power,player,chain,score:Math.round((points[kind]??50)*(.84+power*.35))}
    this.reporting=true
    try{this.h.call('world:smash',event)}finally{this.reporting=false}
  }
  legacy(id:string,kind:string,p:T.Vector3,power:number,actor?:boolean|Body){
    if(!this.enabled||!Object.hasOwn(points,kind))return
    const player=typeof actor==='boolean'?actor:!!actor&&actor===this.h.g.active?.body
    this.notify(id,kind,p,power,player)
  }
  private set(e:Fixture,damage:number){
    e.damage=damage
    e.broken=damage>=1
    recoveryFor(this.h.g.city).forget(e)
    this.activate(e,!e.broken&&this.enabled)
    e.display.set(e.slot,e.site,e.broken,damage>0&&damage<1)
    if(damage)this.damaged.add(e)
    else this.damaged.delete(e)
    if(!e.temporary)this.changed=true
  }
  private strike(e:Fixture,from:T.Vector3,power:number,player:boolean){
    if(!e.body.active||power<.076)return false
    const {site,at,display}=e,{kind,id}=site
    const damage=e.damage+power/resistance[kind]
    if(damage<1){
      if(e.shake>.28)return false
      e.shake=.43
      this.set(e,damage)
      this.fx.burst(id,at,kind,power*.38)
      this.h.cue(kind==='glass'||kind==='tile'?'propPot':e.body.surface==='metal'?'propMetal':'propWood',at,.23+power)
      return true
    }
    this.set(e,1)
    const push=vec(at.x-from.x,0,at.z-from.z)
    // Release fasteners towards the open edge of the eaves. The actual
    // roof, lintel and wall remain in both collision systems.
    if(kind==='tile'||kind==='hanging'){
      const {s,c}=e.body,tangent=clamp(push.x*c-push.z*s,-.42,.42)
      push.set(s+c*tangent,0,c-s*tangent)
    }
    if(push.lengthSq()<.0001)push.set(e.body.s,0,e.body.c)
    this.parts.emit(site,display.parts,push.normalize(),power,player,clamp(this.flags.gravity??1,.2,2),!!this.flags.elastic,e.temporary)
    this.fx.burst(id,at,kind,power)
    if(display.model.jet){
      const jet=vec(...display.model.jet).applyMatrix4(e.slot.home)
      this.fx.jet(id,jet,power)
    }
    this.notify(id,kind,at,power,player)
    return true
  }
  pulse(origin:T.Vector3,radius:number,power:number,player:boolean){
    if(!this.enabled||this.reporting)return 0
    this.parts.pulse(origin,radius,power,player)
    let count=0
    for(const e of this.sites.values()){
      if(!e.body.active||e.at.distanceToSquared(origin)>(radius+e.display.radius)**2)continue
      const distance=separation(e.body,origin)
      if(distance>=radius||!this.h.g.props.reachable(origin,e.at,false,e.body))continue
      if(this.strike(e,origin,sat(power/14)*(1-distance/radius)**.72,player))count++
    }
    return count
  }
  pick(ray:T.Raycaster){
    let material=''
    for(const e of this.sites.values()){
      const r=e.display.radius
      if(!e.body.active||ray.ray.distanceSqToPoint(e.at)>r*r||e.at.distanceToSquared(ray.ray.origin)>(ray.far+r)**2)continue
      if(e.display.pick(e.slot,ray))material=e.site.kind==='glass'?'glass':e.site.kind==='tile'?'pot':e.body.surface
    }
    return material
  }
  // During a Rapier callback read plain JS records only. Defer all removals,
  // spawns and event dispatch until the full queue has been drained.
  force(a:number,b:number,impulse:number,mass:number,player:boolean,point?:T.Vector3,velocity?:T.Vector3){
    const fixture=this.fixtures.get(a)??this.fixtures.get(b)
    if(!fixture?.body.active)return
    const chip=this.parts.byCollider.get(a)??this.parts.byCollider.get(b)
    if(chip){
      mass=chip.mass
      player=chip.player
      point=chip.pos
      velocity=chip.velocity
    }
    if(mass<=0)return
    // Continuous contacts sometimes finish within a substep and have no
    // force event. Project the pre-impact velocity onto the closest face so
    // grazing or departing objects cannot break the row beside them.
    if(!impulse){
      if(!point||!velocity)return
      const box=fixture.body,{x,y,z}=point,dx=x-box.x,dz=z-box.z
      const u=dx*box.c-dz*box.s,v=dz*box.c+dx*box.s
      const du=clamp(u,-box.hw,box.hw)-u,dv=clamp(v,-box.hd,box.hd)-v
      const nx=du*box.c+dv*box.s,nz=dv*box.c-du*box.s,ny=clamp(y,box.bottom,box.top)-y
      impulse=mass*(nx*velocity.x+ny*velocity.y+nz*velocity.z)/max(.001,hypot(nx,ny,nz))
    }
    const power=sat(impulse/(max(.23,Math.sqrt(mass))*11.3))
    if(power<.084||power<=(this.impacts.get(fixture)?.power??0))return
    this.impacts.set(fixture,{power,player,from:point?.clone()??fixture.at})
  }
  step(){
    this.parts.step()
    for(const [e,impact] of this.impacts)this.strike(e,impact.from,impact.power,impact.player)
    this.impacts.clear()
  }
  sample(alpha:number){this.parts.sample(alpha)}
  private safe(e:Fixture){
    const {body:b}=e,p=this.h.pos
    if(b.contains(p.x,p.z,.34)&&p.y>b.bottom-1.82&&p.y<b.top)return false
    const r=hypot(b.hw,b.hd)
    for(const other of this.h.g.city.space.dynamic){
      if(other.active&&other.solid&&other.bottom<b.top&&other.top>b.bottom&&other.contains(b.x,b.z,r+.024))return false
    }
    return !recoveryFor(this.h.g.city).occupied(b.x,b.bottom,b.z,b.hw,b.top-b.bottom,b,b.hd,b.yaw)
  }
  private mend(e:Fixture,force=false){
    if(e.broken&&!force&&!this.safe(e)){e.repair=true;return false}
    this.set(e,0)
    e.shake=0
    e.repair=false
    this.parts.clear(e.site.id)
    this.fx.clear(e.site.id)
    return true
  }
  private repair(){
    let n=0
    for(const e of this.damaged)if(!e.temporary&&this.mend(e))n++
    this.save()
    return n
  }
  tick(dt:number){
    const {h}=this,{g}=h
    const recovery=recoveryFor(g.city)
    recovery.begin(h)
    this.now+=dt
    const enabled=!(g.jobs?.run||g.games?.site||g.leisure?.active)
    if(enabled!==this.enabled){
      this.group.visible=this.enabled=enabled
      for(const e of this.sites.values())this.activate(e,enabled&&!e.broken)
    }
    this.flags=h.call<Flags>('action:flags')??defaultFlags
    this.parts.tick(dt,h.pos)
    this.fx.tick(dt)
    let near:Fixture|undefined,best=2.15**2
    for(const e of this.damaged){
      if(!e.broken&&e.shake>0){
        e.shake=max(0,e.shake-dt)
        e.display.shake(e.slot,sin(e.shake*44)*.139*e.shake)
      }
      if(e.temporary)continue
      const d=h.pos.distanceToSquared(e.at)
      // A requested manual repair may complete as soon as the player
      // steps aside. An automatic retry must still pass the visibility
      // test if a parked vehicle briefly occupied the original footprint.
      if(e.repair){this.mend(e);continue}
      if(recovery.ready(e,e.at,dt,'fixture',h.pos)&&(!e.broken||!this.parts.remains(e.site.id)&&this.safe(e))){
        this.mend(e,true)
        continue
      }
      if(d<best&&this.safe(e)&&g.props.reachable(h.pos,e.at,false,e.body)){near=e;best=d}
    }
    const target=near
    if(target&&!g.active&&h.free&&!h.call('object:held'))h.offer('修好街边陈设',()=>{
      if(!this.mend(target))return
      h.cue('propRight',target.at,.78)
      h.say('街边陈设已修好')
    },36)
    if(this.changed&&(this.saving+=dt)>=2.6)this.save()
  }
  frame(){this.fx.draw()}
  private snapshot():Saved{
    const sites:[string,number][]=[]
    for(const e of this.damaged)if(!e.temporary)sites.push([e.site.id,e.damage])
    return {v:1,sites,stats:{...this.stats,byKind:{...this.stats.byKind}}}
  }
  private save(){
    this.saving=0
    if(this.changed&&this.h.save('destruction',this.snapshot()))this.changed=false
  }
  private restore(){
    const data=this.h.read<Saved|null>('destruction',null)
    if(!data||data.v!==1||!Array.isArray(data.sites))return
    for(const row of data.sites.slice(0,this.sites.size)){
      if(!Array.isArray(row)||row.length!==2)continue
      const [id,d]=row,e=this.sites.get(id)
      if(e&&!e.temporary&&!e.damage&&Number.isFinite(d)&&d>0&&d<=1)this.set(e,d)
    }
    const s=data.stats
    if(s&&isCount(s.total)&&isCount(s.player)&&isCount(s.best)&&s.player<=s.total&&s.best<=s.player&&
      s.byKind&&typeof s.byKind==='object'&&!Array.isArray(s.byKind)){
      const byKind:Record<string,number>={}
      let count=0
      for(const key of Object.keys(points)){
        const n=s.byKind[key]
        if(isCount(n)){byKind[key]=n;count+=n}
      }
      if(count===s.total)this.stats={total:s.total,player:s.player,best:s.best,byKind}
    }
    this.changed=false
  }
  private state(){
    const sites=Array.from(this.sites.values(),e=>({...e.site,broken:e.broken,temporary:e.temporary,damage:e.damage}))
    return {total:sites.length,broken:sites.filter(e=>e.broken).length,temporary:this.temporary,
      fragments:this.parts.count,awake:this.parts.awake,jets:this.fx.jets,stats:this.snapshot().stats,sites}
  }
  reset(){
    this.clear('')
    this.impacts.clear()
    this.parts.clear()
    this.fx.clear()
    for(const e of this.damaged)this.mend(e,true)
    this.stats=fresh()
    this.chain.fill(0)
    this.last.fill(-8)
    this.changed=true
    this.save()
  }
}
export default function(h:Campus):Module{
  const world=new BreakableWorld(h)
  return {tick:dt=>world.tick(dt),frame:()=>world.frame(),reset:()=>world.reset()}
}
