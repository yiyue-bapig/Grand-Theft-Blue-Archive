import * as T from 'three'
import type {Campus,Module,Page} from './campus-api'
import type {Car} from './motors-chassis'
import type {Carry} from './kisaki-motion'
import type {Piece} from './prop-world'
import type {LooseItem} from './streetlife-items'
import {isBall,isHandKind,specification,supportsFeet,type HandKind} from './prop-models'
import {PropCargo} from './prop-cargo'
import {finishHeight} from './prop-terrain'
import {setPlayerUmbrella} from './climate-surfaces'
import {across,depth,through,type DoorEnd,type DoorView} from './venue-door'
import {WATER} from './render'
import {abs,angle,clamp,cos,max,min,PI,sat,sin,smooth,type Pt,vec} from './math'

const alias:Record<string,HandKind>={box:'carton',wood:'crate',fruit:'orange',ball:'basketball',
  soccer:'football',suitcase:'luggage',bottle:'drink',trash:'bin',roadSign:'sign'}
const catalog:[string,HandKind[]][]=[
  ['搬运',['carton','crate','empty','luggage','basket','bin','lid']],
  ['摆设',['chair','stool','table','board','sign','barrier','urn','blossom']],
  ['随身',['basketball','football','volleyball','umbrella','drink','orange','pear']]
]
const axis=vec(0,1,0)
const canonical=(id:string)=>isHandKind(id)?id:Object.hasOwn(alias,id)?alias[id]:undefined
const valid=(p:Pt)=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)
const upright=['idle','move','wave','crouch','jump','fall','lift']
const mass=(kg:number)=>kg>=1?kg+' 千克':Math.round(kg*1000)+' 克'
const label=(o:Piece|LooseItem)=>'form' in o?o.form.label:o.label
const sideArm=(o:Piece)=>o.kind==='umbrella'||o.kind==='drink'||o.kind==='orange'||o.kind==='pear'||o.kind==='bun'||o.kind==='haw'

// The guide borrows the same baked mesh as the object in hand. Only its
// translucent material and the reusable throw trajectory belong to the guide.
class Guide{
  private material=new T.MeshBasicMaterial({transparent:true,opacity:.32,depthWrite:false,toneMapped:false})
  private ghost:T.Mesh
  private line:T.Line
  private points=new T.BufferAttribute(new Float32Array(28*3),3).setUsage(T.DynamicDrawUsage)
  constructor(h:Campus,o:Piece){
    this.ghost=new T.Mesh(o.form.geometry,this.material)
    this.line=new T.Line(new T.BufferGeometry().setAttribute('position',this.points),
      new T.LineBasicMaterial({color:0x93edff,transparent:true,opacity:.85,toneMapped:false}))
    this.line.frustumCulled=false
    this.ghost.name='物件落点'
    this.line.name='抛物线'
    h.g.city.dynamic.add(this.ghost,this.line)
    this.hide()
  }
  hide(){this.ghost.visible=this.line.visible=false}
  show(o:Piece,at:T.Vector3,q:T.Quaternion,ok:boolean,stack:boolean,precise:boolean){
    this.line.visible=false
    this.ghost.geometry=o.form.geometry
    this.material.color.setHex(!ok?0xff7866:stack?0x57ffc9:0x62d9ff)
    this.material.opacity=precise?.47:.3
    this.ghost.visible=true
    this.ghost.position.copy(at)
    this.ghost.quaternion.copy(q)
  }
  arc(o:Piece,start:T.Vector3,v:T.Vector3){
    this.ghost.visible=false
    this.line.visible=true
    const drag=isBall(o.kind)?.078:o.kind==='orange'||o.kind==='pear'?.48:.185
    const p=this.points,k=1/(1+drag/60)
    let x=start.x,y=start.y,z=start.z,a=v.x,b=v.y,c=v.z
    for(let i=0;i<p.count;i++){
      p.setXYZ(i,x,y,z)
      for(let j=0;j<3;j++){
        b-=10.42/60
        x+=a/60;y+=b/60;z+=c/60
        a*=k;b*=k;c*=k
      }
    }
    p.needsUpdate=true
  }
}

export default function(h:Campus):Module{
  const {g}=h,{walker:w,props,city,lens}=g,{space}=city
  const cargo=new PropCargo(h)
  const base=vec(),goal=vec(),hand=vec(),left=vec(),right=vec(),origin=vec(),velocity=vec(),spin=vec()
  const start=vec(),pickFrom=vec(),pickQ=new T.Quaternion(),yawQ=new T.Quaternion(),aimQ=new T.Quaternion()
  const top=new T.Vector4()
  const grip:Carry={kind:'box',left,right}
  const key=(code:string)=>g.input.label('Key'+code)
  let guide:Guide|undefined,held:Piece|undefined
  let offered:Piece|LooseItem|undefined,docked:Car|undefined
  let age=0,reach=1.46,turn=0,charge=-1,rotating=0,cooldown=0,page=0
  let safe=false,stack=false,water=false,umbrella=false
  let beyondDoor=false
  let swallowLeft=false,swallowRight=false
  const available=()=>!g.active&&!g.transferring&&!w.swimming&&upright.includes(w.motion.state)
  function clearHand(){
    held=undefined
    charge=-1
    rotating=0
    guide?.hide()
    if(umbrella){setPlayerUmbrella(city);umbrella=false}
  }
  function detached(o:Piece){
    cargo.forget(o)
    if(held===o)clearHand()
  }
  function take(o:Piece){
    if(!o?.form||held||!available()||!props.attach(o))return false
    cargo.forget(o)
    held=o
    age=turn=rotating=0
    reach=1.46
    charge=-1
    pickFrom.copy(o.pos)
    pickQ.copy(o.rotation)
    // A task may hand over a parcel from afar. Animate only a real reach.
    if(pickFrom.distanceToSquared(w.pos)>2.65**2)age=1
    else w.greet('pick',pickFrom)
    h.use('Mouse0','KeyI')
    h.cue('propRight',o.pos,.46)
    h.call('object:pickup',o)
    return true
  }
  function grab(o:Piece|LooseItem){
    if(held||!available())return
    const obj='form' in o?o:props.convert(o)
    if(obj)take(obj)
  }
  function pickOffered(){if(offered)grab(offered)}
  function loadOffered(){
    if(held&&docked&&!load(held,docked))h.say('车上空间不足 · 右键配合 '+key('E')+' 放到地上')
  }
  function putOffered(){if(held)put(held)}
  function load(o:Piece,car:Car){
    if(!cargo.load(o,car))return false
    if(held===o)clearHand()
    h.call('object:drop',o,'load')
    return true
  }
  function remove(o:Piece){
    if(!o?.stand)return false
    detached(o)
    return props.removeObject(o)
  }
  function launch(o:Piece,pos:T.Vector3,q:T.Quaternion,action:'place'|'throw'|'kick'|'leave',v?:T.Vector3,s?:T.Vector3){
    const had=held===o
    if(!props.place(o,pos,q,v,s))return false
    detached(o)
    if(had||action==='throw'||action==='place')h.call('object:drop',o,action)
    return true
  }
  function kick(o:Piece,v:Pt){
    if(!o?.form||o.removed||!valid(v))return false
    velocity.fromArray(v)
    spin.set(v[2],0,-v[0]).multiplyScalar(isBall(o.kind)?2.62:.42).clampLength(0,23)
    const at=held===o?throwOrigin(o):o.pos
    return launch(o,at,o.rotation,'kick',velocity,spin)
  }
  function move(o:Piece,p:Pt,yaw=0){
    if(!o?.form||o.removed||!valid(p)||!Number.isFinite(yaw))return false
    base.set(p[0],p[1]+o.form.h*.5,p[2])
    return launch(o,base,yawQ.setFromAxisAngle(axis,yaw),'leave')
  }
  function model(type:string,foot:boolean){
    const kind=canonical(type)
    if(!kind)return
    const mesh=props.preview(kind)
    if(!foot)return mesh
    mesh.position.y=specification(kind).h*.5
    return new T.Group().add(mesh)
  }
  function crossDoor(from:DoorEnd,to:DoorEnd){
    // Walking through an aperture keeps the same item and grip. Rebase the
    // original pickup endpoint too, even halfway through the reach animation.
    // The original stand and the item's home stay in their authored frame.
    offered=docked=undefined
    safe=stack=water=beyondDoor=false
    guide?.hide()
    const o=held
    if(!o?.held||o.removed)return
    const rotation=yawQ.setFromAxisAngle(axis,angle(to.yaw-from.yaw+PI))
    through(pickFrom,from,to)
    pickQ.premultiply(rotation).normalize()
    through(o.pos,from,to)
    o.rotation.premultiply(rotation).normalize()
    o.mesh.position.copy(o.last.copy(o.pos))
    o.mesh.quaternion.copy(o.prior.copy(o.rotation))
    if(umbrella)cover(o)
  }
  function cover(o:Piece){
    top.set(o.pos.x,o.pos.y+.529,o.pos.z,.617)
    setPlayerUmbrella(city,top)
    umbrella=true
  }
  // Until the feet pass the sill, the other side is a rendered view, not
  // a floor in the current physics world. Don't drop a box behind the set.
  function pastOpening(point:T.Vector3,r:number){
    const door=h.call<DoorView|undefined>('venue:portal')
    if(!door||door.fraction<=0)return false
    const end=door.inside?door.room:door.outside
    if(abs(w.pos.y-end.floor[1])>door.height)return false
    const a=depth(end,w.pos),b=depth(end,point)
    if(a<-.08||b>r||b>=a)return false
    const x=across(end,w.pos)
    const at=x+(across(end,point)-x)*sat(a/(a-b))
    return abs(at)<=door.width*door.fraction*.5+r
  }
  h.on('object:mesh',(type:string)=>model(type,false))
  h.on('object:preview',(type:string)=>model(type,true))
  h.on('object:add',(id:string,pos:Pt,yaw=0,personal=false)=>{
    const kind=canonical(id)
    if(kind)return props.addObject(kind,pos,yaw,personal)
  })
  h.on('object:held',()=>held&&!held.removed?held:undefined)
  h.on('object:take',take)
  h.on('object:load',load)
  h.on('object:remove',remove)
  h.on('object:kick',kick)
  h.on('object:move',move)
  h.on('object:cargo',(car:Car)=>cargo.items(car))
  h.on('object:list',()=>props.objects())
  h.on('venue:leave',()=>{props.leaveVenue()})
  h.on('venue:cross',crossDoor)
  h.on('begin',(id:string)=>{if(id.startsWith('sports:'))leave()})
  h.on('object:velocity',(o:Piece)=>{
    if(o?.held)return w.vel.clone()
    if(o?.car)return o.car.vel.clone()
    const v=o?.body?.linvel()
    return v?vec(v.x,v.y,v.z):vec()
  })
  h.on('object:wheel',(delta:number)=>{
    if(!held||!h.playable||!available()||!Number.isFinite(delta))return false
    reach=clamp(reach-clamp(delta/96,-1.7,1.7)*(h.down('KeyI')?.07:.21),.49,3.14)
    return true
  })

  // Snap only to stable, upward-facing supports. Test the whole footprint
  // against the physics world after alignment, including the player's body.
  function aim(o:Piece,precise:boolean){
    const {form:f}=o,at=w.pos,yaw=lens.yaw
    const dist=max(.36+max(f.d,f.w)*.5,reach-clamp(lens.pitch-.14,-.5,.87)*.31)
    let heading=yaw+turn
    goal.set(at.x+sin(yaw)*dist,at.y,at.z+cos(yaw)*dist)
    const floor=space.ground(goal.x,goal.z,at.y+1.37)
    const b=floor.body
    const overVehicle=b?.feature==='vehicle'
    water=floor.height<WATER-.04
    goal.y=water?max(WATER+.1,at.y-.63):floor.height+(b?finishHeight(b):0)
    stack=false
    const support=props.nearSupport(goal,at.y+1.76,precise?.028:.172)
    if(support){
      const p=support.pos,q=support.rotation
      stack=true
      water=false
      if(supportsFeet(o.kind)||!precise&&support.kind!=='table'){
        goal.x=p.x
        goal.z=p.z
        heading=Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.x*q.x+q.y*q.y))+turn
      }
      goal.y=p.y+support.form.h*.5
    }
    if(!water&&!stack)goal.y=max(goal.y,at.y-.79)
    goal.y+=f.h*.5+.009
    aimQ.setFromAxisAngle(axis,heading)
    origin.copy(at).y+=1.13
    beyondDoor=pastOpening(goal,max(f.w,f.d)*.5)
    safe=!beyondDoor&&!overVehicle&&abs(goal.x)<268&&abs(goal.z)<241&&props.reachable(origin,goal,true)&&props.clearPlacement(goal,aimQ,o)
  }
  function put(o:Piece){
    if(held!==o)return
    if(!safe){h.say('放不下 · 换个方向或滚动滚轮调距离',1300);return}
    if(launch(o,goal,aimQ,'place')){
      h.cue('propRight',goal,.42)
      cooldown=.31
    }
  }
  function throwOrigin(o:Piece){
    const f=o.form,r=.361+max(f.w,f.d)*.5
    return start.set(w.pos.x+r*sin(lens.yaw),w.pos.y+1.09-.2*(w.motion.crouch??0),w.pos.z+r*cos(lens.yaw))
  }
  function throwVelocity(o:Piece){
    const ascent=clamp(.33-lens.pitch,-.79,1.18)
    const speed=(9+sat(charge/.79)*6.9)/Math.sqrt(.93+.196*o.form.mass)
    const light=o.kind==='orange'||o.kind==='pear'||o.kind==='lid'
    velocity.set(sin(lens.yaw)*cos(ascent),sin(ascent),cos(lens.yaw)*cos(ascent))
      .multiplyScalar(speed).addScaledVector(w.vel,.61)
    velocity.y=min(velocity.y,light?5.4:isBall(o.kind)?11:8)
    return velocity.clampLength(0,light?11.6:22)
  }
  function toss(o:Piece){
    const p=throwOrigin(o),v=throwVelocity(o)
    origin.copy(w.pos).y+=1.1
    yawQ.setFromAxisAngle(axis,lens.yaw)
    if(pastOpening(p,max(o.form.w,o.form.d)*.5)){
      charge=-1
      h.say('先跨过门槛再扔',1100)
      return
    }
    if(!props.reachable(origin,p,true)||!props.clearPlacement(p,yawQ,o)){
      charge=-1
      h.say('前面太挤了 · 转向空地再扔',1200)
      return
    }
    const n=(isBall(o.kind)?11:4.1)/Math.sqrt(.7+o.form.mass*.13)
    spin.set(n*cos(lens.yaw),.74,-n*sin(lens.yaw))
    if(launch(o,p,yawQ,'throw',v,spin)){
      w.greet('throw')
      h.cue('propRight',p,.72)
      cooldown=.29
    }
  }
  function leave(){
    const o=held
    if(!o){clearHand();return}
    if(o.removed){clearHand();return}
    if(!g.active&&!g.transferring&&o.pos.distanceToSquared(w.pos)<3.4**2){
      aim(o,false)
      if(safe&&launch(o,goal,aimQ,'leave'))return
    }
    if(!launch(o,o.pos,o.rotation,'leave'))clearHand()
  }
  function pose(o:Piece,dt:number,t:number){
    const {form:f}=o,small=sideArm(o),parasol=o.kind==='umbrella'
    const m=w.motion
    if(w.grounded&&m.speed<.15&&(charge>=0||h.down('KeyI'))){
      const delta=clamp(angle(lens.yaw-w.yaw),-6.8*dt,6.8*dt)
      w.yaw+=delta
      m.yaw=w.yaw
      m.viewYaw=angle(lens.yaw-w.yaw)
    }
    const loaded=sat((f.mass-1)/12)
    const moving=min(1,w.motion.speed/3.4),duck=w.motion.crouch??0
    const lift=isBall(o.kind)?clamp(h.call<number>('sport:lift',o)??0,0,.385):0
    const ready=charge>0?(small&&!parasol?.166:.074)*(1-loaded)*sat(charge/.42):0
    const up=sin(t*9.3)*moving*.012-.184*duck-.036*loaded+max(ready,lift)
    const x=parasol?-.239:small?-.217:0
    const y=(parasol?1.062:small?1.008:isBall(o.kind)?1.046:.966)+up
    const z=parasol?.17:small?.286:max(.324,.177+f.d*.5)
    const q=yawQ.setFromAxisAngle(axis,w.yaw),a=smooth(.08,.392,age+=dt)
    const grasp=small?0:min(.287,f.w*.51)
    const depth=small?z:min(.368,z-.11*f.d)
    right.set(x-grasp,y,depth).applyQuaternion(q).add(w.pos)
    left.set(grasp,y,depth).applyQuaternion(q).add(w.pos)
    hand.set(x,y+(parasol?.405:o.kind==='haw'?.142:0),z).applyQuaternion(q).add(w.pos)
    grip.kind=parasol?'umbrella':small?'hand':'box'
    grip.left=small?undefined:left
    grip.weight=a
    // A held parcel still needs both hands while the door responds to E.
    // Keep structural contacts (a ledge, ladder or swing) authoritative.
    if(m.grips?.kind==='touch')m.grips=undefined
    if(!m.grips||m.grips.kind==='brace')m.carry=grip
    o.pos.lerpVectors(pickFrom,hand,a)
    o.pos.y+=.108*sin(a*PI)
    o.rotation.slerpQuaternions(pickQ,q,a)
    o.mesh.position.copy(o.pos)
    o.mesh.quaternion.copy(o.rotation)
    if(parasol)cover(o)
    if(loaded&&w.grounded){
      const limit=5.8-2.7*loaded
      const speed=Math.hypot(w.vel.x,w.vel.z)
      if(speed>limit){w.vel.x*=limit/speed;w.vel.z*=limit/speed}
    }
  }

  function tick(dt:number){
    props.wind=g.climate.gust
    offered=docked=undefined
    if(props.returning.length){
      if(held?.removed)clearHand()
      // The fleet restores its parked cars after the prop snapshot. Resolve
      // physical locations on the first tick, never persist native handles.
      for(const {item,bed} of props.returning){
        if(!bed){
          if(!held&&available()&&item.pos.distanceToSquared(w.pos)<2.6**2&&props.attach(item)){
            held=item;age=1;turn=0;reach=1.46
          }
          continue
        }
        const p=base.fromArray(bed)
        const car=g.fleet.all.find(c=>c.body.active&&c.pos.distanceToSquared(p)<.64)
        if(car)cargo.load(item,car,true)
      }
      props.returning.length=0
    }
    cooldown=max(0,cooldown-dt)
    if(swallowLeft){swallowLeft=h.down('Mouse0');h.use('Mouse0')}
    if(swallowRight){swallowRight=h.down('KeyI');h.use('KeyI')}
    if(held?.removed||held&&!held.held)clearHand()
    if(!h.playable||h.task?.id.startsWith('sports:')){guide?.hide();charge=-1;return}
    if(!available()){if(held)leave();return}
    const o=held
    if(!o){
      if(!w.grounded||cooldown>0)return
      const car=cargo.nearest(w.pos,true)
      const load=car&&cargo.last(car)
      if(load){
        offered=load
        h.offer('卸下'+load.form.label,pickOffered,49)
        if(h.hit('KeyX')){h.use('KeyX');take(load)}
        return
      }
      const candidate=props.handTarget(w.pos,lens.yaw,lens.pitch)
      if(!candidate)return
      const ball='form' in candidate?isBall(candidate.kind):candidate.type==='ball'
      const busy=ball&&h.call<boolean>('sport:busy',candidate)
      offered=candidate
      h.offer('拿起'+label(candidate)+(ball&&!busy?' · '+key('X')+' 踢球':''),pickOffered,48)
      if(h.hit('KeyX')&&!busy){
        h.use('KeyX')
        if(!ball){grab(candidate);return}
        const item='form' in candidate?candidate:props.convert(candidate)
        if(item){
          const v=8.2+min(5,w.motion.speed),yaw=lens.yaw
          kick(item,[sin(yaw)*v,clamp(2.7-lens.pitch*5,.71,6.2),cos(yaw)*v])
          h.cue('ball',item.pos,min(10,v*.64))
        }
      }
      return
    }
    const precision=swallowRight=h.down('KeyI')
    swallowLeft=h.down('Mouse0')
    h.use('Mouse0','KeyI')
    if(h.hit('Mouse0'))charge=0
    if(charge>=0){
      charge=min(.79,charge+dt)
      if(!swallowLeft){toss(o);return}
    }
    const car=cargo.nearest(w.pos),busy=isBall(o.kind)&&h.call<boolean>('sport:busy',o)
    if(car&&!busy&&(h.hit('KeyX')&&!precision||h.hit('KeyF'))){
      if(h.hit('KeyX'))h.use('KeyX')
      if(load(o,car)){h.say('已装车 · 到车尾按 '+key('E')+' 卸货',1450);return}
      if(!h.hit('KeyF'))h.say('货位不足 · 卸下几件或换货车',1500)
    }
    if(!busy&&h.down('KeyX')&&(!car||precision)){
      h.use('KeyX')
      rotating+=dt
      if(rotating>.29)turn+=dt*(precision?.79:2.38)
    }else rotating=0
    if(!busy&&h.hit('KeyX')&&(!car||precision))turn+=precision?PI/12:PI/4
    const dock=car&&!precision&&charge<0
    beyondDoor=false
    // Legacy doors use the walker's E interaction. Venue entrances and
    // exits have rank 53/61. A deliberate precision placement wins both.
    const priority=precision?65:w.promptKey==='E'&&(/门|电梯/.test(w.prompt)||w.motion.state==='lift')?49:52
    if(dock){
      docked=car
      h.offer('装上'+o.form.label+' · 右键改放地面',loadOffered,priority)
    }else if(charge<0){
      aim(o,precision)
      if(!beyondDoor)h.offer((!safe?'这里放不下':stack?'叠放':water?'放入水中':'放下')+' · '+o.form.label,putOffered,priority)
    }
    if(g.hud.isHidden||dock||beyondDoor)guide?.hide()
    else{
      guide??=new Guide(h,o)
      if(charge>=0)guide.arc(o,throwOrigin(o),throwVelocity(o))
      else guide.show(o,goal,aimQ,safe,stack,precision)
    }
    const detail=beyondDoor?'可带着物品进出 · 跨过门槛再放下':charge>=0?'松开左键投掷':dock?'靠近车尾装卸 · '+key('F')+' 上车':
      precision?'精调 · '+Math.hypot(goal.x-w.pos.x,goal.z-w.pos.z).toFixed(2)+' 米 · 滚轮调距'+(busy?'':' · '+key('X')+' 旋转'):
      '滚轮调距 · 右键精调 · '+(busy?'':key('X')+' 旋转 · ')+'左键蓄力扔'
    h.status(o.form.label+' · '+mass(o.form.mass),detail,charge>=0?charge/.79:reach/3.14,42)
  }
  function after(dt:number,t:number){
    cargo.update(dt)
    if(!held)return
    if(!available()||held.removed){leave();return}
    pose(held,dt,t)
  }
  function frame(){
    cargo.frame()
    const o=held
    if(o&&!o.removed){
      // Sample the carry with the same translation as the skinned actor.
      const body=g.actor.root.position
      if(body.distanceToSquared(w.pos)>2.25)o.mesh.position.copy(o.pos)
      else o.mesh.position.subVectors(body,w.pos).add(o.pos)
    }
    if(g.input.panel!=='play'||g.hud.isHidden)guide?.hide()
  }
  function draw(p:Page){
    p.title('随身物件','拿一件去布置校园，也能拾起街边的箱子、水果和椅子。')
    const personal=props.objects(true)
    const hand=held
    if(hand&&hand.stand.source==='phone')p.button('收回手中的'+hand.form.label,()=>{remove(hand);p.refresh()})
    else if(hand)p.text('手中有'+hand.form.label+'，先放下再换一件。')
    p.row(...catalog.map(([name],i):[string,()=>void,boolean]=>[name,()=>{page=i;p.refresh()},page===i]),
      ['已摆放 '+personal.length,()=>{page=3;p.refresh()},page===3])
    if(page<3){
      const ok=h.free&&available()&&w.grounded&&!hand&&personal.length<48
      if(!ok&&!hand)p.text(personal.length>=48?'已放满 48 件，先收回几件。':'结束活动，在地面站稳后就能拿取。')
      for(const id of catalog[page][1]){
        const f=specification(id)
        const desc=id==='umbrella'?'撑开后能遮雨雪':isBall(id)?'可踢、可抛，也能带去球场':
          supportsFeet(id)?'对准顶面叠放，按 '+g.input.label('Space')+' 攀上':f.breaking?'受撞击易碎，请轻放':f.float?'可在水面漂浮':'落水后会沉底'
        p.item(f.label,mass(f.mass)+' · '+desc,()=>{
          if(!available()||held)return
          const item=props.addObject(id,w.pos.toArray(),w.yaw,true)
          if(!item||!take(item)){if(item)remove(item);h.say('先收回几件物品再试');return}
          age=1
          h.resume()
        },'拿在手里',!ok)
      }
    }else{
      if(!personal.length)p.text('这里会列出从手机拿出的物品，可逐件收回。')
      for(const o of personal){
        const dist=Math.round(w.pos.distanceTo(o.pos))
        p.item(o.form.label,o.held?'手持中':(o.removed?'碎片 · ':o.car?'已装车 · ':o.wet?'水中 · ':'')+dist+' 米',
          ()=>{remove(o);p.refresh()},'收回')
      }
    }
    p.section('怎么摆放')
    p.text(key('E')+' 拿放，滚轮调远近。按住右键精调，轻按 '+key('X')+' 转动一格，长按连续转。浅蓝可放，绿色吸附，红色表示空间不足。')
    p.text('开门后可带着物品走过去，跨过门槛再放下。门边用 '+key('X')+' 拿物，按住右键再按 '+key('E')+' 放下。')
    p.text('按住左键蓄力，松手抛出。重物抛得近。空手靠近球按 '+key('X')+' 踢球，在球场按场地提示操作。')
    p.text('车停稳后，走到车尾按 '+key('E')+' 装卸，'+key('F')+' 照常上车。急撞或翻车可能甩出货物。')
  }
  h.app('objects','随身物件','搬箱子、摆桌椅、撑伞或装车',draw)
  return {tick,after,frame,leave,reset(){clearHand();cargo.reset()}}
}
