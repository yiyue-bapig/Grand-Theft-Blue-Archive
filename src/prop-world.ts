import * as T from 'three'
import {compact} from './build-mode'
import R from '@dimforge/rapier3d-compat'
import type {City} from './city'
import type {DebrisStage,DestructionLink} from './destruct-api'
import type {DriverView,GameCue,Person} from './contracts'
import type {Car} from './motors-chassis'
import {Body} from './space'
import {abs,clamp,cos,hypot,max,min,sat,sin,TAU,type Pt,vec} from './math'
import {WATER} from './render'
import {ContactShadows,type LooseItem,type LoosePose} from './streetlife-items'
import {PropTerrain} from './prop-terrain'
import {PropContacts} from './prop-contacts'
import {contents,propSites,type Assembly} from './prop-sites'
import {isBall,isHandKind,checkpointForm,legacyForm,legacyKinds,loosePole,modelLibrary,specification,supportsFeet,
  type HandKind,type PropForm,type PropKind,type StandKind} from './prop-models'
import {standLamp,type StreetLamp} from './street-lamps'
import {recoveryFor} from './world-recovery'
import {clearance} from './room-boundary'

type Quaternion=[number,number,number,number]
type Pose={
  kind:PropKind
  p:[number,number,number]
  q:Quaternion
  v:[number,number,number]
  w:[number,number,number]
  wet:boolean
  hand?:boolean
  bed?:Pt
}
export type PropSnapshot={v:1,groups:{id:string,broken:boolean,pieces:Pose[],placed?:HandKind,legacy?:string,pinned?:boolean}[],loose?:LoosePose[]}
type Stand={
  site:Assembly
  pole?:StreetLamp
  isolating?:boolean
  expires?:number
  home:T.Vector3
  pieces:Piece[]
  broken:boolean
  changed:boolean
  active:boolean
  primed:boolean
  source?:'phone'|'task'|'legacy'
  legacy?:LooseItem
  pinned?:boolean
  owner?:Piece
  removed?:boolean
  credited?:boolean
  playerUntil?:number
}
export type Piece={
  stand:Stand
  kind:PropKind
  mesh:T.Mesh
  form:PropForm
  position:T.Vector3
  pos:T.Vector3
  held:boolean
  removed:boolean
  car?:Car
  step?:Body
  footObstacle?:Body
  stepDirty?:boolean
  before?:T.Vector3
  rotation:T.Quaternion
  last:T.Vector3
  prior:T.Quaternion
  home:T.Vector3
  initial:T.Quaternion
  body?:R.RigidBody
  wet:boolean
  lastSound:number
  settled:boolean
  shadowEpoch:number
  shadowY:number
}
const up=vec(0,1,0)
const fruit=(kind:PropKind)=>kind==='orange'||kind==='pear'
const shard=(kind:PropKind)=>kind==='china'||kind==='terra'||kind==='boardEnd'||kind==='root'
const sunk=(item:Piece)=>item.wet&&!item.form.float&&item.position.y<WATER-3.2
const maxLinear=22,maxAngular=24
const asArray=(p:R.Vector|undefined):[number,number,number]=>p?[p.x,p.y,p.z]:[0,0,0]
const tuple=(v:unknown,n:number)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite)
const validPoint=(p:Pt)=>tuple(p,3)&&abs(p[0])<269&&abs(p[2])<242&&p[1]>-12&&p[1]<126
const movable=(item:Piece)=>!item.removed&&item.kind!=='pole'&&item.kind!=='float'&&item.kind!=='cart'&&!shard(item.kind)&&!sunk(item)
const carried=(item:Piece)=>item.held||!!item.car
const upward=(q:T.Quaternion)=>1-2*(q.x*q.x+q.z*q.z)
const topFirst=(a:Body,b:Body)=>b.top-a.top

export class PropWorld{
  private link?:DestructionLink
  connectDestruction(link:DestructionLink):DebrisStage{
    this.link=link
    return {
      world:this.world,
      cover:p=>{this.terrain.cover(p.x,p.y,p.z)},
      dirty:supportChanged=>{
        this.pending=true
        if(supportChanged)this.terrain.revision++
      }
    }
  }
  onVehicleContact:(v:DriverView,point:T.Vector3,weight:number)=>void=()=>{}
  onDisturb:(at:T.Vector3,strength:number)=>void=()=>{}
  private world=new R.World({x:0,y:-10.42,z:0})
  private events=new R.EventQueue(true)
  private terrain:PropTerrain
  private contacts:PropContacts
  private models:ReturnType<typeof modelLibrary>
  private stands:Stand[]=[]
  private blockedReturns=new Set<Stand>()
  private careReturns=new Set<Stand>()
  private careRetry=0
  private checkReturns=0
  private nextId=0
  private legacyForms=new Map<PropKind,PropForm>()
  private steps:Body[]=[]
  private supports=new Set<Piece>()
  private portable?:readonly Piece[]
  private handArea=vec(Infinity,Infinity,Infinity)
  private handItems:Piece[]=[]
  private sight:Body[]=[]
  private handCount=0
  private sleepArea=new T.Box2()
  private areaDirty=true
  private placementShapes=new Map<PropForm,R.Shape>()
  readonly returning:{item:Piece,bed?:Pt}[]=[]
  wind=0
  private group=new T.Group()
  private geometries=new Set<T.BufferGeometry>()
  private owners=new Map<number,Piece>()
  private bodies=new Map<number,Piece>()
  private awake=new Set<Piece>()
  private pending=false
  private timestep=0
  private hits=new Map<Piece,number>()
  private starts:{item:Piece,own:number,other:number,car:DriverView}[]=[]
  private shade:ContactShadows
  private sampledEye=vec()
  private sampledRange=-1
  private sampledEpoch=-1
  private needsSample=true
  private now=0
  private disturbed=-10
  private struck=-10
  private lastWater=-10
  private nextCue=new Map<string,number>()
  private scratch=vec()
  private basis=new T.Matrix4()
  private eye=vec()
  private target=vec()
  private ray=new T.Raycaster()
  private intersections:T.Intersection[]=[]
  constructor(private city:City,private cue:GameCue,private loose:LooseItem[]=[]){
    this.world.numSolverIterations=7
    this.world.integrationParameters.maxCcdSubsteps=3
    this.terrain=new PropTerrain(city,this.world)
    this.contacts=new PropContacts(this.world)
    this.models=modelLibrary(city)
    this.group.name='街市 · 可移动物件'
    if(compact)city.studio.worldPass?.secondaryGroup(this.group)
    city.dynamic.add(this.group)
    for(const site of propSites(city)){
      const home=vec(site.x,site.y,site.z)
      const stand:Stand={site,home,pieces:[],broken:false,changed:false,active:false,primed:false}
      this.stands.push(stand)
      this.rebuild(stand)
    }
    for(const pole of city.lampBank.poles){
      const {x,z,yaw,bottom}=pole.body,y=bottom+pole.template.base
      const id='pole-'+[x,y,z].map(n=>Math.round(n*1000)).join('-')
      const site:Assembly={id,x,y,z,yaw,zone:0,kind:'pole'}
      const stand:Stand={site,pole,home:vec(x,y,z),pieces:[],broken:false,changed:false,active:false,primed:false}
      this.stands.push(stand)
      pole.body.giveWay=(nx,nz,closing,vx,vz,source?:Body)=>this.detach(stand,nx,nz,closing,vx,vz,source)
    }
    this.shade=new ContactShadows(city,this.stands.length*6+128)
  }
  private detach(stand:Stand,nx:number,nz:number,closing:number,vx:number,vz:number,player?:boolean|Body){
    const pole=stand.pole!
    // A side rub carries little normal momentum, even at motorway speed.
    if(stand.changed||closing<(pole.template.style==='beacon'?6:3.6))return false
    standLamp(this.city,pole,false)
    stand.changed=stand.active=true
    const p=stand.home.clone()
    p.y+=pole.template.h*.5+.019
    const item=this.piece(stand,'pole',p,new T.Quaternion().setFromAxisAngle(up,stand.site.yaw))
    const b=this.body(item,false)
    const dx=nx*closing*.75+vx*.25,dz=nz*closing*.75+vz*.25
    const inv=1/max(.01,hypot(dx,dz)),ux=dx*inv,uz=dz*inv
    const speed=min(8.8,.74+closing*.316),roll=min(4.2,1.53+closing*.135)
    b.setLinvel({x:ux*speed,y:min(1.16,.2+.036*closing),z:uz*speed},true)
    b.setAngvel({x:uz*roll,y:clamp((nz*vx-nx*vz)*.055,-.75,.75),z:-ux*roll},true)
    item.lastSound=this.now
    this.sound('propMetal',stand.home,.48+closing*.048)
    this.disturb(stand.home,.26+closing*.041)
    this.link?.legacy(stand.site.id,'pole',stand.home,sat(closing/15),player)
    return true
  }
  private signForm?:PropForm
  tossBarrier(mesh:T.BufferGeometry,hit:Body,nx:number,nz:number,speed:number,vx:number,vz:number){
    const form=this.signForm??=checkpointForm(mesh)
    const {x,z,yaw,bottom:y}=hit
    const site:Assembly={kind:'barrier',x,y,z,yaw,id:'checkpoint-'+(++this.nextId),zone:0}
    const stand:Stand={site,home:vec(x,y,z),pieces:[],broken:false,changed:true,active:true,
      primed:true,source:'task',expires:this.now+16}
    this.stands.push(stand)
    const item=stand.owner=this.piece(stand,'barrier',vec(x,y+form.h*.5+.035,z),
      new T.Quaternion().setFromAxisAngle(up,yaw),form)
    const body=this.body(item,false)
    const spin=min(12,2+speed*.54),lift=min(6.5,.65+speed*.285)
    body.enableCcd(true)
    body.setLinvel({x:nx*(.72+.48*speed)+vx*.24,y:lift,z:nz*(.72+.48*speed)+vz*.24},true)
    body.setAngvel({x:nz*spin,y:clamp((nz*vx-nx*vz)*.42,-5,5)+.92,z:-nx*spin},true)
    this.cap(body,item.kind)
    item.lastSound=this.now
    this.sound('propMetal',stand.home,.3+min(.85,speed*.062))
    this.disturb(stand.home,min(1,.14+speed*.05))
  }
  private piece(stand:Stand,kind:PropKind,p:T.Vector3,q:T.Quaternion,override?:PropForm){
    let form=override??(stand.pole?loosePole(stand.pole):stand.legacy?this.legacyForms.get(kind):this.models(kind))
    if(!form){
      form=legacyForm(stand.legacy!)
      this.legacyForms.set(kind,form)
    }
    this.geometries.add(form.geometry)
    const mesh=new T.Mesh(form.geometry,this.city.studio.scenery)
    mesh.position.copy(p)
    mesh.quaternion.copy(q)
    mesh.castShadow=mesh.receiveShadow=true
    mesh.name=form.label+' · '+stand.site.id
    this.group.add(mesh)
    this.needsSample=true
    const item:Piece={kind,stand,form,mesh,position:p,pos:p,held:false,removed:false,rotation:q,last:p.clone(),prior:q.clone(),
      home:p.clone(),initial:q.clone(),wet:kind==='float',lastSound:-10,
      settled:true,shadowEpoch:-1,shadowY:-Infinity}
    stand.pieces.push(item)
    this.portable=undefined
    if(supportsFeet(kind))this.supports.add(item)
    return item
  }
  // A detached lamp is a long thin obstruction on the street. Project the
  // three rotated half-axes onto its horizontal long axis instead of using
  // a circle (which would block the whole pavement) or the old upright post.
  private footBounds(item:Piece){
    const {pos:p,form:f}=item
    if(f.h<.38||item.kind==='float'||item.kind==='umbrella')return
    const m=this.basis.makeRotationFromQuaternion(item.rotation).elements
    const upright=f.h<Math.max(f.w,f.d)||Math.abs(m[5])>.77
    const index=upright?8:4
    const len=hypot(m[index],m[index+2])
    const s=len>.001?m[index]/len:0,c=len>.001?m[index+2]/len:1
    const hw=(abs(m[0]*c-m[2]*s)*f.w+abs(m[4]*c-m[6]*s)*f.h+abs(m[8]*c-m[10]*s)*f.d)*.5
    const hd=(abs(m[0]*s+m[2]*c)*f.w+abs(m[4]*s+m[6]*c)*f.h+abs(m[8]*s+m[10]*c)*f.d)*.5
    const high=(abs(m[1])*f.w+abs(m[5])*f.h+abs(m[9])*f.d)*.5
    let b=item.footObstacle
    if(!b){
      b=item.footObstacle=new Body(p.x,p.z,hw,hd,0,0,0,item.kind==='pole'?'metal':'wood','prop')
      b.name='loose:'+item.stand.site.id
      b.noClimb=true
      recoveryFor(this.city).footObstacles.push(b)
    }
    b.x=p.x;b.z=p.z;b.bottom=p.y-high;b.top=p.y+high
    b.hw=hw;b.hd=hd;b.s=s;b.c=c;b.yaw=Math.atan2(s,c)
    b.ex=abs(c)*hw+abs(s)*hd;b.ez=abs(s)*hw+abs(c)*hd
  }
  private unindexFoot(item:Piece){
    if(!item.footObstacle)return
    const a=recoveryFor(this.city).footObstacles,i=a.indexOf(item.footObstacle)
    if(i>=0){a[i]=a[a.length-1];a.pop()}
    item.footObstacle.active=false
    item.footObstacle=undefined
  }
  private release(item:Piece,keepFoot=false){
    if(!keepFoot)this.unindexFoot(item)
    const b=item.body
    if(!b)return
    this.bodies.delete(b.handle)
    this.areaDirty=true
    this.awake.delete(item)
    this.pending=true
    for(let j=0,n=b.numColliders();j<n;j++)this.owners.delete(b.collider(j).handle)
    this.world.removeRigidBody(b)
    item.body=undefined
  }
  private clear(stand:Stand){
    recoveryFor(this.city).forget(stand)
    this.blockedReturns.delete(stand)
    this.careReturns.delete(stand)
    this.portable=undefined
    for(const item of stand.pieces){
      this.release(item)
      this.supports.delete(item)
      if(item.step)item.step.active=false
      item.removed=true
      if(item.held)this.handCount--
      item.held=false
      item.car=undefined
      this.group.remove(item.mesh)
    }
    this.needsSample=true
    stand.pieces.length=0
  }
  private rebuild(stand:Stand){
    this.clear(stand)
    stand.active=stand.changed=stand.broken=stand.primed=false
    stand.credited=false
    stand.playerUntil=undefined
    stand.pinned=false
    stand.isolating=false
    if(stand.source){
      const {kind,x,y,z,yaw}=stand.site
      stand.owner=this.piece(stand,kind,vec(x,y+specification(kind).h*.5,z),new T.Quaternion().setFromAxisAngle(up,yaw))
      return
    }
    if(stand.pole){standLamp(this.city,stand.pole,true);return}
    for(const {kind,pos,yaw} of contents(stand.site)){
      this.piece(stand,kind,pos,new T.Quaternion().setFromAxisAngle(up,yaw))
    }
  }
  private body(item:Piece,asleep=true){
    const {position:p,rotation:q,form,kind}=item
    this.terrain.cover(p.x,p.y,p.z)
    const body=this.world.createRigidBody(R.RigidBodyDesc.dynamic()
      .setTranslation(p.x,p.y,p.z).setRotation(q).setSleeping(asleep)
      .setCanSleep(true).setCcdEnabled(isBall(kind)||fruit(kind)||shard(kind)||kind==='lid'||kind==='pole'||kind==='drink')
      .setAngularDamping(isBall(kind)?.89:fruit(kind)?1.23:shard(kind)?1.88:.59)
      .setLinearDamping(isBall(kind)?.078:fruit(kind)?.48:.185))
    for(const part of form.parts){
      const c=this.world.createCollider(part,body)
      // The chassis already applied the departure impulse. A second one
      // from its infinite-mass proxy would keep the post upright on the
      // bumper indefinitely. Terrain and other props still participate.
      if(kind==='pole'||item.stand.expires){c.setCollisionGroups(0x0002fffb);item.stand.isolating=true}
      this.owners.set(c.handle,item)
    }
    if(asleep)body.sleep()
    item.body=body
    this.footBounds(item)
    this.bodies.set(body.handle,item)
    this.areaDirty=true
    if(!asleep)this.awake.add(item)
    this.pending=true
    return body
  }
  private wake(item:Piece){
    if(!item.body||this.awake.has(item))return
    item.body.wakeUp()
    this.awake.add(item)
  }
  // Rapier knows which props woke when two islands met. Collect their
  // handles only, then read poses after releasing the native iterator.
  private collectActive=(handle:number)=>{
    const item=this.bodies.get(handle)
    if(item)this.awake.add(item)
  }
  private admit(stand:Stand){
    if(stand.active)return
    for(const item of stand.pieces)if(!item.removed&&!carried(item)&&!sunk(item)&&!item.body)
      this.body(item,item.kind!=='float'&&!item.wet&&!stand.source&&!stand.pinned)
    stand.active=true
  }
  // A held item and its vehicle slot own the transform exclusively. Keeping
  // a dynamic collider inside the avatar or car would impart a second kick.
  preview(kind:HandKind){
    const form=this.models(kind)
    this.geometries.add(form.geometry)
    const mesh=new T.Mesh(form.geometry,this.city.studio.scenery)
    mesh.name=form.label
    mesh.castShadow=mesh.receiveShadow=true
    return mesh
  }
  private create(kind:StandKind,[x,y,z]:Pt,yaw:number,source:Stand['source'],legacy?:LooseItem){
    const site:Assembly={kind,x,y,z,yaw,id:'hand-'+(++this.nextId),zone:0}
    const stand:Stand={site,home:vec(x,y,z),pieces:[],broken:false,changed:false,active:false,
      primed:false,source,legacy}
    this.stands.push(stand)
    this.rebuild(stand)
    return stand.owner!
  }
  addObject(kind:HandKind,pos:Pt,yaw=0,persist=false){
    if(!isHandKind(kind)||!validPoint(pos)||!Number.isFinite(yaw))return
    let count=0,personal=0
    for(const st of this.stands){
      if(st.source==='phone')personal++
      if(st.source==='task')count++
    }
    if(persist?personal>=48:count>=128)return
    return this.create(kind,pos,yaw,persist?'phone':'task')
  }
  convert(item:LooseItem){
    const index=this.loose.indexOf(item)
    if(index<0)return
    this.loose.splice(index,1)
    item.mesh.visible=false
    const obj=this.create(legacyKinds[item.type],item.pos.toArray(),item.mesh.rotation.y,'legacy',item)
    obj.stand.home.copy(item.home)
    return obj
  }
  private discard(stand:Stand){
    if(stand.removed)return
    if(stand.legacy){
      stand.legacy.reset()
      this.loose.push(stand.legacy)
    }
    const index=this.stands.indexOf(stand)
    if(index>=0)this.stands.splice(index,1)
    this.clear(stand)
    stand.removed=true
    stand.owner=undefined
  }
  removeObject(o:Piece){
    const st=o?.stand
    if(!st||st.removed||!this.stands.includes(st))return false
    if(st.source){
      this.discard(st)
      return true
    }
    // A stand may own a dozen pieces. Consuming a single pear must not
    // delete its fruit cart. The normal stand restock brings it back.
    if(!movable(o))return false
    this.release(o)
    this.portable=undefined
    o.removed=true
    if(o.held)this.handCount--
    o.held=false
    o.car=undefined
    this.supports.delete(o)
    if(o.step)o.step.active=false
    o.mesh.visible=false
    st.changed=true
    st.pinned=false
    return true
  }
  objects(personal=false){
    if(!personal&&this.portable)return this.portable
    const list:Piece[]=[]
    for(const st of this.stands){
      if(personal){
        if(st.source==='phone'&&st.owner)list.push(st.owner)
      }else for(const o of st.pieces)if(movable(o))list.push(o)
    }
    // Editors, sports and pedestrians only inspect this array. The objects
    // themselves stay live, while membership is rebuilt only on a change.
    if(!personal){
      this.handArea.setScalar(Infinity)
      this.portable=Object.freeze(list)
    }
    return list
  }
  leaveVenue(){
    this.terrain.leaveVenue()
    for(let i=this.stands.length-1;i>=0;i--){
      const st=this.stands[i]
      if(st.source==='phone'&&st.pieces.every(o=>!o.held&&!o.car&&o.pos.y>80))this.discard(st)
    }
  }
  attach(o:Piece,car?:Car){
    if(!o?.stand||!movable(o))return false
    recoveryFor(this.city).forget(o.stand)
    if(o.held)this.handCount--
    o.held=!car
    o.car=car
    if(o.held)this.handCount++
    // Skip creating a native body just to remove it again on a handoff.
    this.admit(o.stand)
    this.release(o)
    if(o.step)o.step.active=false
    for(const item of o.stand.pieces)this.wake(item)
    o.stand.changed=o.stand.pinned=true
    o.wet=false
    o.mesh.visible=true
    this.needsSample=true
    return true
  }
  place(o:Piece,p:T.Vector3,q:T.Quaternion,v?:T.Vector3,spin?:T.Vector3){
    if(!o?.stand||!movable(o)||!(abs(p.x)<269&&abs(p.z)<242&&p.y> -12&&p.y<126)||
      !Number.isFinite(q.lengthSq()+(v?.lengthSq()??0)))return false
    recoveryFor(this.city).forget(o.stand)
    this.release(o)
    o.position.copy(p)
    o.rotation.copy(q).normalize()
    if(o.held)this.handCount--
    o.held=false
    o.car=undefined
    o.wet=false
    o.stand.changed=o.stand.pinned=true
    o.mesh.position.copy(o.last.copy(p))
    o.mesh.quaternion.copy(o.prior.copy(o.rotation))
    o.settled=false
    if(o.step)o.stepDirty=true
    this.handArea.setScalar(Infinity)
    o.shadowEpoch=-1
    this.needsSample=true
    this.admit(o.stand)
    const b=o.body??this.body(o,false)
    if(v){
      if(v.lengthSq()>2.25)o.stand.playerUntil=this.now+3
      b.setLinvel(v,true)
      b.enableCcd(true)
    }
    if(spin)b.setAngvel(spin,true)
    if(v||spin)this.cap(b,o.kind)
    this.wake(o)
    return true
  }
  private steady(o:Piece){
    if(carried(o)||o.wet||upward(o.rotation)<.988)return false
    if(!this.awake.has(o))return true
    // Slow vertical movement belongs to an editor lift. A sliding or
    // thrown crate must not provide a midair ledge as it flies past.
    const {pos:p,last:l}=o
    return (p.x-l.x)**2+(p.z-l.z)**2<.000106&&abs(p.y-l.y)<.025
  }
  // Only the human foot controller sees walkable props. Cars retain their
  // existing continuous contact solver, and can still push a stack over.
  beginWalk(at:T.Vector3){
    if(this.steps.length)this.endWalk()
    const dynamic=this.city.space.dynamic
    for(const o of this.supports){
      const {pos:p,rotation:q,form:f}=o
      if(o.step)o.step.active=false
      if(p.distanceToSquared(at)>3.25**2||!this.steady(o))continue
      const dirty=!o.step||o.stepDirty
      const body=o.step??=new Body(p.x,p.z,f.w*.5,f.d*.5,0,0,0,'wood','prop')
      body.active=true
      if(dirty){
        body.name='carryStep'
        body.x=p.x;body.z=p.z
        body.bottom=p.y-f.h*.5
        body.top=p.y+f.h*.5
        body.yaw=Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.y*q.y+q.x*q.x))
        body.c=cos(body.yaw);body.s=sin(body.yaw)
        body.ex=abs(body.c)*body.hw+abs(body.s)*body.hd
        body.ez=abs(body.s)*body.hw+abs(body.c)*body.hd
        o.stepDirty=false
      }
      this.steps.push(body)
    }
    // A floor-to-ceiling probe should find the lip of the highest box
    // first, otherwise the headroom check would reject the lower one.
    if(this.steps.length>1)this.steps.sort(topFirst)
    for(const b of this.steps)dynamic.push(b)
  }
  endWalk(){
    const dynamic=this.city.space.dynamic
    for(let i=this.steps.length-1;i>=0;i--){
      if(dynamic[dynamic.length-1]===this.steps[i]){dynamic.pop();continue}
      const index=dynamic.lastIndexOf(this.steps[i])
      if(index>=0)dynamic.splice(index,1)
    }
    this.steps.length=0
  }
  // Rank by facing and hand distance. A small fruit directly in front of
  // the hand wins over a whole basket underneath it.
  handTarget(pos:T.Vector3,yaw:number,pitch:number){
    const from=this.eye.copy(pos)
    from.y+=1.09
    // Cache only a conservative candidate set, never the chosen object or
    // line of sight. A closed gate or moving car takes effect immediately.
    const nearby=this.handItems
    if(!this.portable||this.handArea.distanceToSquared(from)>1){
      const all=this.objects()
      this.handArea.copy(from)
      nearby.length=0
      for(const o of all)if(o.pos.distanceToSquared(from)<=3.25**2)nearby.push(o)
    }
    if(!nearby.length&&!this.loose.length)return
    const aheadX=sin(yaw),aheadZ=cos(yaw),upY=cos(pitch),upZ=sin(pitch)
    let best=3.65,target:Piece|LooseItem|undefined
    for(let i=0,count=nearby.length+this.loose.length;i<count;i++){
      const item=i<nearby.length?nearby[i]:this.loose[i-nearby.length]
      let at:T.Vector3,r:number
      if('form' in item){
        if(carried(item)||item.removed)continue
        at=item.pos;r=item.form.w
      }else{
        if(item.pos.distanceToSquared(pos)>2.63**2)continue
        at=this.target.copy(item.pos).addScaledVector(up,item.radius);r=item.radius*2
      }
      const x=at.x-from.x,y=at.y-from.y,z=at.z-from.z,d=x*x+y*y+z*z
      if(d>4.97||y>1.1)continue
      const fw=x*aheadX+z*aheadZ,side=x*aheadZ-z*aheadX
      if(fw<-.36||fw<-.08&&d>1.55)continue
      const miss=y*upY+fw*upZ
      const score=.4*d+min(1.8,abs(side))*1.33+abs(miss)*.52+max(0,.42-fw)*1.6+r*.24
      if(score<best&&this.reachable(from,at,true)){best=score;target=item}
    }
    return target
  }
  nearSupport(point:T.Vector3,limit:number,range:number){
    let best:Piece|undefined,top=point.y-.045,distance=Infinity
    for(const item of this.supports){
      const {pos:p,form:f}=item
      if(abs(p.x-point.x)>1||abs(p.z-point.z)>1||!this.steady(item))continue
      const y=p.y+f.h*.5
      if(y<top-.019||y>limit)continue
      const d=(p.x-point.x)**2+(p.z-point.z)**2
      if(d>(range+min(f.w,f.d)*.5)**2||y<top+.019&&d>=distance)continue
      best=item
      top=y
      distance=d
    }
    return best
  }
  clearPlacement(p:T.Vector3,q:T.Quaternion,item:Piece){
    const {w,h,d}=item.form
    if(this.terrain.cover(p.x,p.y,p.z)||this.pending)this.world.updateSceneQueries()
    let shape=this.placementShapes.get(item.form)
    if(!shape){
      shape=isBall(item.kind)?new R.Ball(w*.48):new R.Cuboid(w*.489,h*.488,d*.489)
      this.placementShapes.set(item.form,shape)
    }
    return !this.world.intersectionWithShape(p,q,shape,undefined,0x0002ffff)
  }
  private sound(name:string,p:T.Vector3,value:number){
    if((this.nextCue.get(name)??0)>this.now)return
    this.nextCue.set(name,this.now+(name==='propFruit'?.095:.052))
    this.cue(name,p.clone(),sat(value)*(name==='ball'?10:1))
  }
  private disturb(p:T.Vector3,weight:number){
    if(weight<.245||this.now-this.disturbed<.34)return
    this.disturbed=this.now
    this.onDisturb(p.clone(),sat(weight))
  }
  private position(item:Piece){
    const b=item.body!,p=b.translation(),q=b.rotation()
    this.areaDirty=true
    const outside=item.position.distanceToSquared(this.handArea)>3.25**2
    item.position.set(p.x,p.y,p.z)
    if(outside&&item.position.distanceToSquared(this.handArea)<=3.25**2)this.handArea.setScalar(Infinity)
    item.rotation.set(q.x,q.y,q.z,q.w).normalize()
    if(item.footObstacle)this.footBounds(item)
    if(item.step)item.stepDirty=true
    item.settled=false
    item.shadowEpoch=-1
  }
  private cap(body:R.RigidBody,kind:PropKind){
    const v=body.linvel(),w=body.angvel()
    const soft=fruit(kind)||shard(kind)||kind==='lid'
    const limit=soft?11.6:maxLinear,lift=soft?5.4:isBall(kind)?11:8
    if(v.x*v.x+v.y*v.y+v.z*v.z>limit*limit||v.y>lift){
      this.scratch.set(v.x,min(lift,v.y),v.z).clampLength(0,limit)
      body.setLinvel(this.scratch,true)
    }
    if(w.x*w.x+w.y*w.y+w.z*w.z>maxAngular*maxAngular){
      body.setAngvel(this.scratch.set(w.x,w.y,w.z).setLength(maxAngular),true)
    }
  }
  private water(item:Piece,dt:number){
    const {body:b,form:f,position:p,kind}=item
    if(!b)return
    if(p.y>WATER+f.h*.63+.21){item.wet=false;return}
    if(!item.wet&&p.y>WATER+f.h*.35)return
    const v=b.linvel()
    if(!item.wet){
      if(this.now-this.lastWater>.103){
        const amount=min(1,.16+f.mass*.031+max(0,-v.y)*.039)
        this.city.studio.splash(p.x,p.z,amount)
        this.sound('splash',p,amount)
        this.lastWater=this.now
      }
      item.wet=true
      b.setLinvel({x:v.x*.63,y:v.y*.21,z:v.z*.63},true)
    }
    const phase=this.now*2.13+p.z*.37+p.x*.11
    const target=WATER+f.h*f.float+.025*sin(phase)
    const float=f.float>0
    const lift=float?clamp((target-p.y)*48-8.9*v.y,-15,21)+10.42:-4.3*v.y
    const anchor=kind==='float'
    const dx=anchor?(item.home.x-p.x)*1.61:.124*sin(phase*.23)
    const dz=anchor?(item.home.z-p.z)*1.61:.109*cos(phase*.36)
    const delta=f.mass*dt
    b.applyImpulse({x:(dx-v.x*1.78)*delta,y:lift*delta,z:(dz-v.z*1.78)*delta},true)
    const w=b.angvel(),damp=Math.exp(-dt*2.65)
    const axis=this.scratch.copy(up).applyQuaternion(item.rotation)
    const level=anchor?dt*10.45:0
    b.setAngvel({x:w.x*damp-level*axis.z,y:w.y*damp,z:w.z*damp+level*axis.x},true)
  }
  private smash(item:Piece,speed:number){
    const {kind,stand,position:p}=item
    if(stand.broken||!item.form.breaking||!item.body)return
    const wood=kind==='crate'
    const velocity=item.body.linvel(),v=vec(velocity.x,velocity.y,velocity.z).clampLength(0,12)
    const count=wood?6:7
    this.clear(stand)
    stand.broken=stand.changed=true
    this.sound(wood?'propCrack':'propShatter',p,.42+speed*.046)
    this.disturb(p,.43+speed*.056)
    this.credit(item,speed)
    // Remove the entire intact collider before releasing the chips. The radial
    // offsets fit within the old footprint and do not intersect one another.
    for(let j=0;j<count;j++){
      const root=kind==='blossom'&&j===count-1
      const piece:PropKind=root?'root':wood?'boardEnd':kind==='urn'?'china':'terra'
      const a=(j+.15)*TAU/count,dx=sin(a),dz=cos(a)
      const q=new T.Quaternion().setFromEuler(new T.Euler(wood?0:.136*cos(a),a,wood?0:.185*sin(a),'YXZ'))
      const radial=wood?.146:.179
      const at=p.clone().add(vec(root?0:radial*dx,root?.192:wood?-.157+j*.068:.074*(j%3-1),root?0:radial*dz))
      const part=this.piece(stand,piece,at,q)
      const b=this.body(part,false)
      const thrust=min(3.85,.84+speed*.119+.41*sin(j*14))
      b.setLinvel({x:v.x*.61+dx*thrust,y:clamp(v.y*.32+.91+j*.24,.27,5.42),z:v.z*.61+dz*thrust},true)
      b.setAngvel({x:dx*7,y:(j-3)*2,z:dz*9},true)
    }
  }
  private credit(item:Piece,speed:number){
    const st=item.stand
    if(!this.link||st.credited||st.source==='task'||st.site.kind!==item.kind||item.kind==='pole'||item.kind==='float')return
    st.credited=true
    this.link.legacy(st.site.id,item.kind,item.position,sat(speed/13),(st.playerUntil??-1)>=this.now)
  }
  private contact(own:number,impulse:number){
    const item=this.owners.get(own)
    if(!item)return
    const speed=impulse/item.form.mass
    if(speed<.48||speed<=(this.hits.get(item)??0))return
    this.hits.set(item,speed)
  }
  // Do not mutate Rapier objects while the WASM callback borrows its queue.
  private recordStart=(a:number,b:number,begin:boolean)=>{
    if(!begin)return
    const own=this.owners.has(a)?a:b,other=own===a?b:a
    const item=this.owners.get(own),car=this.contacts.owner(other)
    if(this.link&&!car)this.link.force(a,b,0,item?.form.mass??0,(item?.stand.playerUntil??-1)>=this.now,item?.pos,item?.before)
    if(item&&car&&'kind' in car&&abs(car.speed)>.6)this.starts.push({item,own,other,car})
  }
  private recordForce=(event:R.TempContactForceEvent)=>{
    const impulse=event.totalForceMagnitude()*this.timestep
    const a=event.collider1(),b=event.collider2()
    this.contact(a,impulse)
    this.contact(b,impulse)
    if(this.link&&impulse>.052){
      const item=this.owners.get(a)??this.owners.get(b)
      this.link.force(a,b,impulse,item?.form.mass??0,(item?.stand.playerUntil??-1)>=this.now,item?.pos)
    }
  }
  private impacts(person:Person,active:DriverView|null,protectedMode:boolean){
    this.hits.clear()
    this.events.drainCollisionEvents(this.recordStart)
    this.events.drainContactForceEvents(this.recordForce)
    // A pot can touch the ground at several points in successive solver
    // substeps. None of these per-contact impulses alone represents the fall.
    for(const item of this.awake)if(item.before&&item.body&&!item.wet){
      const v=item.body.linvel(),prev=item.before
      const speed=hypot(v.x-prev.x,v.y-prev.y,v.z-prev.z)
      if(speed>item.form.breaking&&speed>(this.hits.get(item)??0))this.hits.set(item,speed)
    }
    if(!this.starts.length&&!this.hits.size)return
    let strength=0,point:T.Vector3|undefined
    for(const {item,own,other,car} of this.starts){
      // CCD may resolve an initial impact before the contact-force queue
      // is populated. Recover its normal speed from the contact manifold.
      const p=item.position.clone()
      let speed=0,contact=false
      this.world.contactPair(this.world.getCollider(own),this.world.getCollider(other),manifold=>{
        if(!manifold.numSolverContacts())return
        const c=manifold.solverContactPoint(0)
        const projection=this.contacts.speedAt(car,this.scratch.set(c.x,c.y,c.z),manifold.normal())
        if(contact&&projection<speed)return
        p.set(c.x,c.y,c.z)
        speed=projection
        contact=true
      })
      if(!contact)speed=this.contacts.speedAt(car,p)*.54
      if(speed>1.18)item.stand.playerUntil=car===active&&!protectedMode?this.now+2.8:undefined
      this.contact(own,speed*item.form.mass)
      if(car===active&&!protectedMode&&speed>1.18&&!fruit(item.kind)&&!shard(item.kind)){
        const factor=sat((.095+Math.sqrt(item.form.mass)*.134)*speed/10.6)
        if(factor>strength){strength=factor;point=p}
      }
    }
    this.starts.length=0
    for(const [item,speed] of this.hits){
      const {form,position:p,body,kind}=item
      if(!body)continue
      if((kind==='cart'||kind==='bin')&&speed>.62){
        // A sleeping assembly initially has millimetre clearance between
        // parts. Wake its load as soon as the supporting frame is struck.
        for(const part of item.stand.pieces)this.wake(part)
      }
      if(form.breaking&&speed>form.breaking){
        this.smash(item,speed)
        continue
      }
      if(!form.breaking&&speed>3.3)this.credit(item,speed)
      if(speed>.68&&this.now-item.lastSound>.19){
        item.lastSound=this.now
        this.sound(form.sound,p,.129+min(1,Math.sqrt(form.mass)*.33)*speed*.105)
      }
      if(speed>2.35&&!fruit(kind)&&!shard(kind))this.disturb(p,speed*.101)
    }
    if(!active||!point||strength<.021||this.now-this.struck<.19)return
    this.struck=this.now
    if(active.kind==='cycle'||active.kind==='boat'){
      const factor=1-min(.17,strength*(active.kind==='cycle'?.27:.14))
      active.speed*=factor
      person.vel.x*=factor
      person.vel.z*=factor
    }else this.onVehicleContact(active,point,strength)
  }
  private clearHome(stand:Stand,person:T.Vector3,vacating?:ReadonlySet<Body>){
    const {x,y,z}=stand.home
    const {w,h,d}=stand.broken?specification(stand.site.kind):stand.pieces[0].form
    const r=stand.pole?.template.style==='beacon'?.58:hypot(w,d)*.5
    if(hypot(person.x-x,person.z-z)<r+.316&&abs(y-person.y)<h+1.47)return false
    if(recoveryFor(this.city).occupied(x,y,z,w*.5,h,stand.pieces[0].footObstacle,d*.5,stand.site.yaw,vacating))return false
    return !this.city.space.dynamic.some(b=>b.active&&b.solid&&b.top>y&&b.bottom<y+h&&b.contains(x,z,r+.071))
  }
  // Two fallen chairs can occupy one another's original spots. Coalesce
  // delayed checks, then restore a whole unobstructed subset atomically.
  // If a vehicle blocks B, any A that depends on B must keep waiting too.
  private returnTogether(eye:T.Vector3,care=false){
    const waiting=care?new Set(this.careReturns):this.blockedReturns
    const recovery=recoveryFor(this.city),vacating=new Set<Body>()
    for(const st of waiting){
      if(!st.changed||st.pinned||st.source||st.pieces.some(carried)||!care&&!recovery.stillHidden(st,st.home,st.pieces)){
        if(care)this.careReturns.delete(st)
        waiting.delete(st)
        continue
      }
      for(const item of st.pieces)if(item.footObstacle)vacating.add(item.footObstacle)
    }
    let size:number
    do{
      size=waiting.size
      for(const st of waiting)if(!this.clearHome(st,eye,vacating)){
        waiting.delete(st)
        for(const o of st.pieces)if(o.footObstacle)vacating.delete(o.footObstacle)
      }
    }while(waiting.size<size)
    for(const st of waiting)this.rebuild(st)
  }
  restorePublic(eye:T.Vector3){
    for(let i=this.stands.length-1;i>=0;i--){
      const st=this.stands[i]
      if(!st.changed||st.pinned||st.pieces.some(carried))continue
      // Thrown checkpoint signs expire. Authored placements and cargo stay.
      if(st.expires)this.discard(st)
      else if(!st.source)this.careReturns.add(st)
    }
    for(const o of this.loose)if(o.changed)o.returnIfClear(eye)
    this.returnTogether(eye,true)
    this.careRetry=this.now+.5
    this.sample(1)
  }
  // No moving prop can leave this footprint while all native bodies sleep.
  // A hand preview or any wake-up restores the complete proxy neighborhood.
  private sleepingArea(){
    if(this.awake.size||this.handCount||this.link?.moving)return
    if(!this.areaDirty)return this.sleepArea
    const bounds=this.sleepArea.makeEmpty()
    for(const {pos:p,form:f} of this.bodies.values()){
      // A whole longest dimension covers tilted frames, detached posts,
      // overhangs and their colliders independently of orientation.
      const r=1.25*max(f.w,f.h,f.d)
      bounds.min.x=min(bounds.min.x,p.x-r);bounds.max.x=max(bounds.max.x,p.x+r)
      bounds.min.y=min(bounds.min.y,p.z-r);bounds.max.y=max(bounds.max.y,p.z+r)
    }
    this.areaDirty=false
    return bounds
  }
  update(dt:number,t:number,person:Person,cars:DriverView[],active:DriverView|null=null,protectedMode=false){
    if(!(dt>0))return
    this.now=t
    const eye=person.pos,recovery=recoveryFor(this.city)
    for(let i=0;i<this.stands.length;i++){
      const stand=this.stands[i]
      if(stand.expires&&t>=stand.expires&&stand.owner&&!carried(stand.owner)){
        const p=stand.owner.pos
        if(p.distanceToSquared(eye)>24**2&&!recovery.inView(p,2)){this.discard(stand);i--;continue}
        stand.expires=t+2
      }
      if(stand.pole&&!stand.changed)continue
      if(stand.isolating){
        const {position,body}=stand.pieces[0]
        if(body&&!cars.some(c=>c.body?.active!==false&&c.pos.distanceToSquared(position)<5.25**2)){
          for(let j=0;j<body.numColliders();j++)body.collider(j).setCollisionGroups(0x0002ffff)
          stand.isolating=false
          this.pending=true
        }
      }
      let square:number
      if(stand.source||stand.pinned){
        const one=stand.pieces.length===1
        square=one?stand.pieces[0].pos.distanceToSquared(eye):Infinity
        if(!one)for(const o of stand.pieces)if(!o.removed)square=min(square,o.pos.distanceToSquared(eye))
        if(stand.broken&&!stand.source)stand.pinned=false
        if(stand.active&&square>40**2){
          // A player's box can still reserve a parking space while its
          // expensive simulation body is outside the active neighbourhood.
          for(const o of stand.pieces)this.release(o,true)
          stand.active=false
        }
      }else square=stand.home.distanceToSquared(eye)
      if(stand.changed&&!stand.source&&!stand.pinned){
        if(recovery.ready(stand,stand.home,dt,'fixture',eye,stand.pieces,protectedMode)&&!stand.pieces.some(carried)){
          if(this.clearHome(stand,eye)){this.rebuild(stand);continue}
          if(!this.blockedReturns.size)this.checkReturns=t+.54
          this.blockedReturns.add(stand)
        }
        // The longer cleanup interval must not keep sleeping islands from
        // every visited district in the solver. Keep the actual pose and
        // the foot obstruction, and reactivate from either end of a spill.
        if(!stand.active){
          for(const o of stand.pieces)if(!o.removed)square=min(square,o.pos.distanceToSquared(eye))
        }else if(square>82**2&&!stand.isolating&&stand.pieces.every(o=>
          o.removed||!carried(o)&&!this.awake.has(o)&&o.pos.distanceToSquared(eye)>82**2)){
          for(const o of stand.pieces)this.release(o,true)
          stand.active=stand.primed=false
          continue
        }
      }
      if(!stand.active&&square<22**2)this.admit(stand)
      if(!stand.active)continue
      if(square>34**2&&!stand.changed){
        for(const item of stand.pieces)this.release(item)
        stand.active=stand.primed=false
        continue
      }
      if(!stand.primed&&stand.pieces.length>1&&(square<2.15**2||
        cars.some(a=>a.body?.active!==false&&abs(a.speed)>.51&&a.pos.distanceToSquared(stand.home)<6.27**2))){
        stand.primed=true
        for(const item of stand.pieces)this.wake(item)
      }
    }
    if(this.careReturns.size&&t>=this.careRetry&&!protectedMode){
      const careRecovery=recoveryFor(this.city)
      // A car or pedestrian may still occupy a lamp's socket at respawn.
      // Stop forcing returns once the player is back at the scene.
      for(const st of this.careReturns)if(st.home.distanceToSquared(eye)<22**2||careRecovery.inView(st.home,2))this.careReturns.delete(st)
      this.returnTogether(eye,true)
      this.careRetry=t+.5
    }
    if(this.blockedReturns.size&&t>=this.checkReturns){
      if(!protectedMode&&this.blockedReturns.size>1)this.returnTogether(eye)
      this.blockedReturns.clear()
    }
    // A restrained load has no Rapier collider. A held object still needs
    // the nearby proxies for placement tests even when nothing is loose.
    if(!this.bodies.size&&!this.handCount&&!this.link?.moving){this.contacts.clear();return}
    for(const item of this.awake){
      const p=item.position
      item.last.copy(p)
      item.prior.copy(item.rotation)
      this.terrain.cover(p.x,p.y,p.z)
      this.water(item,dt)
      if((item.form.breaking||this.link)&&item.body&&(item.stand.source||item.stand.pinned)){
        const v=item.body.linvel()
        ;(item.before??=vec()).set(v.x,v.y,v.z)
      }
      if(this.wind>.62&&item.form.mass<2.1&&!item.wet&&item.body){
        const exposure=sat((clearance(this.city,p.x,p.y,p.z)-.03)/.74)
        if(!exposure)continue
        const f=item.form
        const push=(this.wind-.62)*dt*min(1.5,f.w*f.h)*3.83*exposure
        item.body.applyImpulse({x:push*.94,y:0,z:push*.342},false)
      }
    }
    const moved=this.contacts.step(dt,person,cars,active,protectedMode,this.sleepingArea())
    const doors=this.terrain.sync()
    // Keep admission, repair timers and all wake sources above the idle
    // check. New/removed bodies must enter the broad phase even at rest.
    if(!this.pending&&!this.awake.size&&!moved&&!doors&&!this.link?.moving)return
    this.pending=false
    if(this.timestep!==dt){this.world.timestep=dt;this.timestep=dt}
    this.world.step(this.events)
    this.awake.clear()
    this.world.islands.forEachActiveRigidBodyHandle(this.collectActive)
    if(this.awake.size)this.needsSample=true
    for(const item of this.awake){
      const {body,stand,position:p,rotation:q}=item
      if(!body)continue
      this.cap(body,item.kind)
      this.position(item)
      // A sinking shard should not reconstruct the entire vase in view.
      // Its stand remains damaged until the player tidies it or leaves.
      if(sunk(item)){this.portable=undefined;this.release(item);stand.changed=true;continue}
      if(!Number.isFinite(p.x+p.y+p.z+q.w)||abs(p.x)>269||abs(p.z)>242||p.y<-12||p.y>128){
        if(stand.source)this.discard(stand)
        else this.rebuild(stand)
        continue
      }
      if(item.kind!=='float'&&(p.distanceToSquared(item.home)>.0016||!fruit(item.kind)&&abs(q.dot(item.initial))<.997))stand.changed=true
      if(item.kind==='float'&&p.distanceToSquared(item.home)>.215)stand.changed=true
    }
    this.impacts(person,active,protectedMode)
    this.link?.step()
  }
  sample(alpha=1){
    this.link?.sample(alpha)
    const {camera,quality}=this.city.studio
    const range=compact?[86,96,124][quality]:quality===0?83:quality===1?126:158
    const zoom=clamp(52/camera.fov,1,2.6)
    const far=(range*zoom)**2,near=(range*(compact?.41:.515)*zoom)**2
    const epoch=this.terrain.revision+this.city.space.all.length
    // Once every body has settled, neither the distance cull nor the
    // instanced contact shadows change until the camera or terrain does.
    if(!this.needsSample&&!this.awake.size&&this.sampledEpoch===epoch&&this.sampledRange===far&&this.sampledEye.equals(camera.position))return
    this.needsSample=!!this.awake.size
    this.sampledEye.copy(camera.position)
    this.sampledEpoch=epoch
    this.sampledRange=far
    for(const stand of this.stands)for(const item of stand.pieces){
      const {mesh,form,kind}=item
      if(item.removed||carried(item))continue
      const distance=item.position.distanceToSquared(camera.position)
      if(compact)mesh.castShadow=!(fruit(kind)||shard(kind))||distance<(40*zoom)**2
      mesh.visible=!sunk(item)&&distance<(fruit(kind)||shard(kind)?near:far)
      if(!mesh.visible)continue
      const p=mesh.position
      if(!item.settled){
        if(this.awake.has(item)){
          p.lerpVectors(item.last,item.position,alpha)
          mesh.quaternion.slerpQuaternions(item.prior,item.rotation,alpha)
        }else{
          // Commit the last transform even if the body fell asleep off camera.
          p.copy(item.position)
          mesh.quaternion.copy(item.rotation)
          item.settled=true
        }
      }
      if(item.wet||p.y<WATER||(item.settled?distance:p.distanceToSquared(camera.position))>84**2)continue
      // The support query excludes vehicles. Only a new pose, a changed
      // door or newly registered geometry can change a resting shadow.
      if(!item.settled||item.shadowEpoch!==epoch){
        const ground=this.city.space.ground(p.x,p.z,p.y+.011,undefined,false)
        item.shadowY=ground.body&&p.y-ground.height<=form.h*.5+.287?ground.height+.018:-Infinity
        if(item.settled)item.shadowEpoch=epoch
      }
      if(item.shadowY===-Infinity)continue
      const r=kind==='pole'?.47:max(form.w,form.d,form.h*.57)
      this.shade.add(p.x,item.shadowY,p.z,.92*r,.741*r)
    }
    this.shade.finish()
  }
  reachable(from:T.Vector3,to:T.Vector3,hand=false,ignore?:Body){
    const steps=Math.ceil(from.distanceTo(to)/(hand?.058:.16))
    if(steps<=1)return true
    if(hand){
      // A hand ray spans tens of samples, usually in a single space bucket.
      // Reject bodies outside the entire segment only once. Keep each exact
      // height/outline check for candidates, including slopes and open gates.
      const space=this.city.space,sight=this.sight
      const x0=min(from.x,to.x)-.0261,x1=max(from.x,to.x)+.0261
      const z0=min(from.z,to.z)-.0261,z1=max(from.z,to.z)+.0261
      const y0=min(from.y,to.y),y1=max(from.y,to.y)
      let local:Body[]|undefined,base=0
      sight.length=0
      for(let i=1;i<steps;i++){
        const p=this.scratch.lerpVectors(from,to,i/steps),cell=space.near(p.x,p.z)
        if(cell!==local){
          sight.length=base
          for(let pass=local?1:0;pass<2;pass++){
            const pool=pass?cell:space.dynamic
            for(let j=0;j<pool.length;j++){
              const b=pool[j]
              if(!b.active||!b.solid||b.bottom>=y1||!b.cap&&b.top<=y0||
                b.x+b.ex<x0||b.x-b.ex>x1||b.z+b.ez<z0||b.z-b.ez>z1)continue
              sight.push(b)
            }
            if(!pass)base=sight.length
          }
          local=cell
        }
        for(let j=0;j<sight.length;j++){
          const b=sight[j]
          if(b.bottom<p.y&&b.height(p.x,p.z)>p.y+.024&&b.contains(p.x,p.z,.026))return false
        }
      }
      return true
    }
    for(let i=1;i<steps;i++){
      const p=this.scratch.lerpVectors(from,to,i/steps)
      for(const b of this.city.space.near(p.x,p.z)){
        if(b!==ignore&&b.active&&b.solid&&b.bottom<p.y&&b.height(p.x,p.z)>p.y+.024&&b.contains(p.x,p.z))return false
      }
    }
    return true
  }
  // Test actual display geometry. Light can pass through the open backs of
  // chairs and between the cart struts, even when the physics island sleeps.
  pickedSurface='air'
  pick(origin:T.Vector3,dir:T.Vector3,range:number){
    this.pickedSurface='air'
    if(range<=0||!Number.isFinite(range+origin.x+origin.y+origin.z+dir.lengthSq())||dir.lengthSq()<1e-10)return range
    const cast=this.ray
    cast.set(origin,this.scratch.copy(dir).normalize())
    cast.far=range
    const hits=this.intersections
    const probe=(mesh:T.Mesh,surface:string)=>{
      mesh.updateWorldMatrix(true,false)
      hits.length=0
      mesh.raycast(cast,hits)
      for(const hit of hits)if(hit.distance<cast.far){cast.far=hit.distance;this.pickedSurface=surface}
    }
    for(const stand of this.stands)for(const item of stand.pieces){
      const {position:p,form:f,mesh}=item
      if(item.removed||carried(item))continue
      const r=max(f.w,f.h,f.d)*1.25
      if(sunk(item)||p.distanceToSquared(origin)>(cast.far+r)**2||cast.ray.distanceSqToPoint(p)>r*r)continue
      if(!mesh.visible){
        mesh.position.copy(p)
        mesh.quaternion.copy(item.rotation)
      }
      probe(mesh,f.sound==='propMetal'?'metal':f.sound==='propPot'?'pot':f.sound==='propFruit'?'grass':'wood')
    }
    for(const item of this.loose)if(cast.ray.distanceSqToPoint(item.pos)<1)probe(item.mesh,item.type==='basket'?'wood':'cloth')
    const surface=this.link?.pick(cast)
    if(surface)this.pickedSurface=surface
    hits.length=0
    return cast.far
  }
  // A fictional pressure wave may disturb every *visible* object in range.
  // Apply it above the center of mass, turning a sideways shove into a topple.
  pulse(origin:T.Vector3,radius=6,power=9,player=true){
    if(!Number.isFinite(origin.x+origin.y+origin.z+radius+power)||radius<=0||power<=0)return 0
    let count=0
    const source=origin.clone()
    source.y+=.16
    for(const stand of this.stands){
      if(this.link&&stand.pole&&!stand.changed&&stand.home.distanceToSquared(origin)<(radius+stand.pole.template.h)**2){
        const {x,z}=stand.home,dx=x-source.x,dz=z-source.z
        const y=clamp(source.y,stand.home.y,stand.home.y+stand.pole.template.h)
        const distance=max(0,hypot(dx,dz,y-source.y)-.07)
        if(distance<radius&&this.reachable(source,this.target.set(x,y,z),false,stand.pole.body)){
          const speed=min(18,power)*(1-distance/radius)**.74
          const direction=vec(dx,0,dz)
          if(direction.lengthSq()<.001)direction.set(1,0,0)
          direction.normalize()
          if(this.detach(stand,direction.x,direction.z,speed,0,0,player))count++
        }
        continue
      }
      if(!stand.changed&&stand.home.distanceToSquared(origin)>(radius+2.48)**2)continue
      for(const item of stand.pieces){
        const {position:p,form}=item
        if(item.removed||carried(item)||sunk(item)||p.distanceToSquared(origin)>(radius+max(form.w,form.h,form.d))**2||!this.reachable(source,p))continue
        this.admit(stand)
        // Measure from the closest part of the real solid. A narrow pulse at
        // the canopy edge or a chair leg must still reach the entire frame.
        const b=item.body!
        let distance=Infinity
        for(let i=0,n=b.numColliders();i<n;i++){
          const near=b.collider(i).projectPoint(origin,true)?.point
          if(near){
            distance=min(distance,hypot(near.x-origin.x,near.y-origin.y,near.z-origin.z))
            if(!distance)break
          }
        }
        if(distance>=radius)continue
        const k=min(18,power)*(1-distance/radius)**.74*clamp((5/form.mass)**.21,.584,1.25)
        if(k<.087)continue
        const direction=vec(p.x-source.x,0,p.z-source.z)
        if(direction.lengthSq()<.009)direction.set(sin(stand.site.yaw+.41),0,cos(stand.site.yaw+.41))
        direction.normalize()
        const impulse=direction.clone().setY(.27+min(.29,.19/max(.19,distance))).multiplyScalar(k*form.mass)
        b.applyImpulseAtPoint(impulse,vec(p.x,p.y+.244*form.h,p.z),true)
        this.awake.add(item)
        this.cap(b,item.kind)
        stand.changed=true
        stand.playerUntil=player?this.now+2.8:undefined
        count++
        if(form.breaking&&k>=form.breaking){
          this.smash(item,k)
          break
        }
        if(!form.breaking&&k>3.3)this.credit(item,k)
        if(!shard(item.kind))this.sound(form.sound,p,.16+k*.073)
      }
    }
    for(const item of this.loose){
      if(item.pos.distanceToSquared(source)>radius*radius)continue
      const target=item.pos.clone().addScaledVector(up,item.radius)
      if(this.reachable(source,target)&&item.pulse(source,radius,power))count++
    }
    if(count)this.disturb(source,power*.096)
    if(this.link)count+=this.link.pulse(origin,radius,power,player)
    return count
  }
  private nearby(pos:T.Vector3){
    let closest=2.12**2,chosen:Stand|LooseItem|undefined
    const eye=this.eye.copy(pos)
    eye.y+=.774
    for(const stand of this.stands){
      if(!stand.changed||stand.site.kind==='float'||stand.source||stand.pieces.some(carried))continue
      // A broken or displaced item can be tidied from either end. Check
      // nearby candidates before testing the parking space at their home.
      const home=this.target.copy(stand.home).addScaledVector(up,.445)
      let next=closest
      const distance=eye.distanceToSquared(home)
      if(distance<next&&this.reachable(eye,home))next=distance
      for(const item of stand.pieces){
        if(item.wet)continue
        const d=eye.distanceToSquared(item.position)
        if(d<next&&this.reachable(eye,item.position))next=d
      }
      if(next<closest&&this.clearHome(stand,pos)){closest=next;chosen=stand}
    }
    for(const item of this.loose){
      if(!item.changed||!item.toppled&&item.pos.distanceToSquared(item.home)<.17**2)continue
      const bound=2.12+item.radius
      if(item.pos.distanceToSquared(eye)>bound*bound&&item.home.distanceToSquared(eye)>bound*bound)continue
      const {x,y,z}=item.home
      if(hypot(x-pos.x,z-pos.z)<item.radius+.31||this.city.space.dynamic.some(b=>
        b.active&&b.solid&&b.top>y&&b.bottom<y+.66&&b.contains(x,z,item.radius)))continue
      for(const point of [item.pos,item.home]){
        const p=this.target.copy(point).addScaledVector(up,item.radius),d=p.distanceToSquared(eye)
        if(d<closest&&this.reachable(eye,p)){closest=d;chosen=item}
      }
    }
    return chosen
  }
  private task(stand:Stand|LooseItem){
    if(!('site' in stand))return '摆回'+stand.label
    const {kind}=stand.site
    const verb=stand.broken?'收拾并补回':kind==='cart'||kind==='bin'?'整理':'扶正并摆回'
    return verb+specification(kind).label
  }
  prompt(pos:T.Vector3){
    const target=this.nearby(pos)
    return target?this.task(target):''
  }
  right(pos:T.Vector3){
    const target=this.nearby(pos)
    if(!target)return ''
    const text=this.task(target)
    if('site' in target)this.rebuild(target)
    else target.reset()
    this.sound('propRight',target.home,.75)
    return '已'+text
  }

  // Persist authored IDs and ordinary numbers, never opaque WASM handles.
  // One disturbed basket stores its entire assembly, including every fruit.
  snapshot():PropSnapshot{
    const groups:PropSnapshot['groups']=[]
    for(const stand of this.stands){
      if(!stand.changed&&!stand.source||stand.source==='task'||stand.source==='phone'&&stand.broken)continue
      const pieces:Pose[]=stand.pieces.map(item=>({
        kind:item.kind,p:asArray(item.removed?item.home:item.position),q:item.rotation.toArray(),
        v:asArray(item.body?.linvel()),w:asArray(item.body?.angvel()),wet:item.wet,
        hand:item.held||undefined,bed:item.car?.pos.toArray()
      }))
      const group:PropSnapshot['groups'][number]={id:stand.site.id,broken:stand.broken,pieces}
      if(stand.source==='phone'&&isHandKind(stand.site.kind))group.placed=stand.site.kind
      if(stand.legacy)group.legacy=stand.legacy.key
      if(stand.pinned)group.pinned=true
      groups.push(group)
    }
    const loose=this.loose.filter(item=>item.changed).map(item=>item.snapshot())
    return loose.length?{v:1,groups,loose}:{v:1,groups}
  }
  private valid(stand:Stand,record:PropSnapshot['groups'][number]){
    const list=record.pieces
    if(!Array.isArray(list)||typeof record.broken!=='boolean')return false
    const source=stand.site.kind
    const fragments=source==='crate'?6:source==='blossom'||source==='urn'?7:0
    if(record.broken?!fragments||list.length!==fragments:list.length!==(stand.pole?1:stand.pieces.length))return false
    return list.every((s,i)=>{
      const expected=record.broken?(source==='crate'?'boardEnd':source==='urn'?'china':i===6?'root':'terra'):stand.pole?'pole':stand.pieces[i].kind
      if(!s||s.kind!==expected||!tuple(s.p,3)||!tuple(s.q,4)||!tuple(s.v,3)||!tuple(s.w,3))return false
      const [x,y,z]=s.p
      return abs(x)<269&&abs(z)<242&&y>-12&&y<128&&abs(hypot(...s.q)-1)<.04&&
        hypot(...s.v)<maxLinear+1&&hypot(...s.w)<maxAngular+1
    })
  }
  restore(data:unknown){
    this.reset()
    const snap=data as Partial<PropSnapshot>|null
    if(snap?.v!==1||!Array.isArray(snap.groups))return
    if(Array.isArray(snap.loose))for(const pose of snap.loose.slice(0,this.loose.length)){
      this.loose.find(item=>item.key===pose?.id)?.restore(pose)
    }
    const names=new Map(this.stands.map(s=>[s.site.id,s]))
    for(const record of snap.groups.slice(0,this.stands.length+48+this.loose.length)){
      let stand=names.get(record?.id)
      if(record?.legacy){
        const old=this.loose.find(o=>o.key===record.legacy)
        stand=old&&this.convert(old)?.stand
      }else if(isHandKind(record?.placed)&&validPoint(record.pieces?.[0]?.p)){
        const [x,y,z]=record.pieces[0].p
        stand=this.addObject(record.placed,[x,y-specification(record.placed).h*.5,z],0,true)?.stand
      }
      if(!stand)continue
      if(!this.valid(stand,record)){
        if(stand.source)this.discard(stand)
        continue
      }
      this.needsSample=true
      names.delete(record.id)
      if(record.broken)this.clear(stand)
      stand.changed=stand.active=true
      stand.pinned=record.pinned===true&&!stand.pole
      stand.broken=record.broken
      if(stand.pole)standLamp(this.city,stand.pole,false)
      record.pieces.forEach((pose,i)=>{
        const p=vec(...pose.p),q=new T.Quaternion(...pose.q).normalize()
        const item=stand.broken||stand.pole?this.piece(stand,pose.kind,p,q):stand.pieces[i]
        item.position.copy(p)
        item.last.copy(p)
        item.rotation.copy(q)
        item.prior.copy(q)
        item.settled=false
        if(item.step)item.stepDirty=true
        item.shadowEpoch=-1
        item.wet=pose.wet===true&&p.y<WATER+item.form.h*.63+.21
        if(sunk(item))return
        if(movable(item)){
          if(pose.hand===true)this.returning.push({item})
          else if(pose.bed&&validPoint(pose.bed))this.returning.push({item,bed:pose.bed})
        }
        const b=this.body(item,false)
        b.setLinvel(vec(...pose.v),true)
        b.setAngvel(vec(...pose.w),true)
      })
    }
    this.sample(1)
  }
  reset(){
    this.endWalk()
    this.returning.length=0
    this.contacts.clear()
    this.events.clear()
    this.hits.clear()
    this.starts.length=0
    this.nextCue.clear()
    this.struck=this.disturbed=this.lastWater=-10
    for(let i=this.stands.length-1;i>=0;i--)if(this.stands[i].source)this.discard(this.stands[i])
    for(const item of this.loose)item.reset()
    for(const stand of this.stands)if(stand.active||stand.changed)this.rebuild(stand)
    this.sample(1)
  }
  inspect(){
    return this.stands.map(({site,broken,changed,pieces})=>({
      ...site,broken,changed,parts:pieces.map(({kind,position,rotation,body,wet})=>({
        kind,x:position.x,y:position.y,z:position.z,q:rotation.toArray(),speed:hypot(...asArray(body?.linvel())),wet
      }))
    }))
  }
  dispose(){
    for(const stand of this.stands){
      recoveryFor(this.city).forget(stand)
      for(const item of stand.pieces)this.unindexFoot(item)
    }
    for(const stand of this.stands)if(stand.pole){
      stand.pole.body.giveWay=undefined
      standLamp(this.city,stand.pole,true)
    }
    this.shade.dispose()
    this.events.free()
    this.world.free()
    for(const geometry of this.geometries)geometry.dispose()
    this.group.removeFromParent()
  }
}
