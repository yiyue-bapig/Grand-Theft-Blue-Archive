import {Euler,Quaternion,type Group,type Vector3} from 'three'
import type {City} from './city'
import type {Body,Space} from './space'
import type {Pedestrian} from './streetlife'
import type {Service,Duty} from './streetlife-activities'
import type {Slot} from './people-day'
import type {Interior} from './venue-decor'
import type {HandProps} from './people-gestures'
import {venues} from './venue-plans'
import {fingers,sides} from './student-rig'
import {solve} from './student-rig-solve'
import {fitSeat} from './streetlife-size'
import {cos,damp,half,max,mix,PI,sin,smooth,vec} from './math'

type Task='sketch'|'teach'|'serve'|'serveTea'|'kitchen'|'file'|'lab'|'welcome'|'cashier'|
  'direct'|'museum'|'tailor'|'inspect'|'control'|'arcade'|'photo'|'clinic'|'record'|'release'|
  'browse'|'sample'|'dine'|'exercise'|'play'|'pack'|'study'|'shelter'
type Assignment=[string,number,number,number,number,Task,Duty,string,Slot[],number?]
const day:Slot[]=['drill','class','lunch','shopping','home']
const school:Slot[]=['class','lunch','shopping']
const business:Slot[]=['class','lunch','shopping','home','evening']
const late:Slot[]=['lunch','shopping','home','evening','quiet']
const all:Slot[]=[...day,'evening','quiet']
// Posts are expressed in their own room's coordinates. The teacher and
// both art-room seats face existing desks. Never reserve an interactable
// seat or stand on a service point, an entrance, or the centre of an aisle.
const original:Assignment[]=[
  ['梅花园教室',-10.58,-.235,half,3,'teach','classmate','绘画指导',day],
  ['梅花园教室',-7.56,-4.263,0,2,'sketch','classmate','蜡笔画',school],
  ['梅花园教室',-.461,-4.033,0,4,'sketch','classmate','临摹',school],
  ['鱼跃面馆',4.56,.486,-half,21,'serve','merchant','迎客',all],
  ['鱼跃面馆',5.98,-1.576,half,20,'kitchen','merchant','煮面',business],
  ['炼丹术研究所',-5.78,-5.39,0,5,'lab','classmate','药材记录',day],
  ['丹鼎观测室',-3.512,.17,half,7,'control','classmate','观测记录',late,.023],
  ['玄武珍藏馆',-15.06,5.44,half,14,'museum','clerk','展柜讲解',business],
  ['六和阁大厅',5.743,-3.62,0,15,'file','clerk','接待登记',all],
  ['六和阁观景层',-3.47,-6,half,14,'direct','clerk','观景引导',business]
]
const shops:Assignment[]=[
  ['clothes',-.18,-4.43,0,21,'tailor','merchant','整理衣物',business],
  ['mart',-.18,-4.415,0,21,'cashier','merchant','收银',all],
  ['workshop',-.14,-5.78,0,1,'file','clerk','核对工单',day],
  ['dealer',-.13,-5.78,0,21,'welcome','merchant','车型介绍',business],
  ['garage',3.37,7.8,0,14,'file','clerk','核对运单',all],
  ['furniture',-.16,-5.34,0,21,'inspect','merchant','清点陈设',business],
  ['tea',-.56,-5.461,0,21,'serveTea','merchant','斟茶',business],
  ['kitchen',-.18,-1.965,0,20,'kitchen','merchant','备料',day],
  ['alchemy',6.016,.091,-half,3,'lab','classmate','记录药方',day],
  ['arcade',0,-3.648,0,0,'arcade','clerk','机台指引',late],
  ['gym',4.02,12.35,PI,5,'file','clerk','入场登记',day],
  ['photo',-5.804,2.457,half,21,'photo','merchant','整理照片',business],
  ['clinic',0,-4.3,0,1,'clinic','classmate','医务值班',all],
  ['station',0,-4.3,0,14,'record','clerk','接待问询',all],
  ['impound',0,-4.3,0,21,'release','merchant','车辆登记',all]
]
// Public rooms only. Visitors keep a clear aisle to the counter; in the
// restaurant the second half of a long bench leaves its action anchor free.
type Visit=[number,number,number,Task,string,number?,number?]
const guests:Record<string,Visit>={
  六和阁大厅:[-5.5,6.23,half,'browse','参观浑天仪',-5.5,4.52],
  六和阁观景层:[6.14,8.35,.43,'browse','倚窗远眺',3.2,8.35],
  玄武珍藏馆:[16.39,1.6,-half,'study','抄录展品',16.39,4.89],
  炼丹术研究所:[-3.96,-2.48,PI,'study','核对记录'],
  丹鼎观测室:[.43,1.84,-2.08,'study','观测悬鼎'],
  梅花园教室:[-6.23,1.22,-1.88,'browse','听讲'],
  鱼跃面馆:[-4.66,-3.346,0,'dine','午餐'],
  clothes:[-4.17,-.89,half,'browse','挑选花色',-4.17,1.13],
  mart:[4.14,1.64,-half,'browse','挑选饮品',4.14,-.83],
  workshop:[-2.13,-1.56,-half,'study','查看工单'],
  dealer:[2.2,-2.04,half,'browse','看车'],
  garage:[-6.6,-3.31,half,'pack','整理包裹',-6.6,1.46],
  furniture:[-4.46,-.23,-half,'browse','挑选沙发'],
  tea:[-4.75,-4.46,PI,'study','品读茶谱'],
  kitchen:[2.07,.21,PI,'sample','试吃点心'],
  alchemy:[-3.22,-3.96,PI,'study','称量记录'],
  arcade:[-5.62,-1.38,-half,'play','挑战抓娃娃'],
  gym:[-12.14,3.38,half,'exercise','场边热身'],
  photo:[-3.12,-.37,PI,'photo','挑选照片'],
  clinic:[-3.8,-3.9,-.76,'browse','查看药柜'],
  station:[-5.1,-2.2,PI,'study','查看地图'],
  impound:[5,-2.2,PI,'study','查看工位']
}
const replies:Record<Task,string>={
  sketch:'还差最后一点颜色就画好啦。',teach:'大家正在画画，慢慢看。',serve:'面刚出锅，趁热吃呀。',
  serveTea:'新茶已经泡好了。',kitchen:'小心烫，刚刚出锅呢。',file:'登记的事交给我吧。',
  lab:'闻到药草的味道了吗？',welcome:'想看看哪一款？',cashier:'选好后拿到这边就行。',
  direct:'需要指路吗？',museum:'这边是商会的珍藏，请慢慢欣赏。',tailor:'新到的款式也可以试穿。',
  inspect:'喜欢的话，可以把它摆进休息室。',control:'我在记刻度，稍等一下。',arcade:'机台准备好啦，挑一台吧。',
  photo:'拍好的照片在柜台都能看到。',clinic:'累了就来休息一下吧。',record:'这里可以查阅登记记录。',release:'领车前请先核对车牌。',
  browse:'我再看看，不急。',sample:'这块刚出炉的点心好香！',dine:'这碗面的汤特别鲜。',study:'让我把这页记完。',
  exercise:'先活动一下肩膀。',play:'就差一点点了！',pack:'这批要送去西市。',shelter:'总算能歇口气了。'
}
type Enroll=(style:number,at:Vector3,yaw:number,role:Duty,service?:Service)=>Pedestrian
function floor(space:Space,at:Vector3,chair:boolean,diner=false){
  let best:Body|undefined,h=at.y-.118
  for(const b of space.near(at.x,at.z)){
    if(!b.active||!b.contains(at.x,at.z)||b.feature!=='ground'&&b.feature!=='platform')continue
    const y=b.height(at.x,at.z)
    if(y>=h&&y<at.y+.127){h=y;best=b}
  }
  if(!best||space.obstacle(at.x,h+(diner?.55:chair?.336:.045),at.z,chair?.203:.246,1.516))return false
  at.y=h
  return true
}
export class RoomPost {
  group?:Group
  venue?:string
  preview=false
  available=true
  readonly writing:boolean
  alert=0
  rain=0
  patrol?:Vector3
  private next=0
  private visiting=false
  private paused=false
  get hello(){
    if(this.paused)return '今天暂时停业，过会儿再来吧。'
    if(this.alert>.55)return '外面怎么了？'
    if(this.rain>.55&&this.visitor)return '等雨小点再走吧。'
    return replies[this.task]
  }
  readonly range2:number
  constructor(readonly task:Task,readonly place:Vector3,readonly yaw:number,readonly previewRange:number,
    readonly actor:Pedestrian,range:number,readonly visitor=false){
    this.writing=task==='sketch'
    this.range2=range*range
    this.next=3.5+actor.serial%5
  }
  step(dt:number,staff:RoomStaff,rain:number){
    this.paused=staff.paused(this)
    this.alert=damp(this.alert,this.paused||staff.emergency&&this.visitor?1:0,5,dt)
    this.rain=damp(this.rain,rain,3,dt)
    const a=this.actor
    if(!this.patrol||a.engaged||a.fleeing||a.memory.replying||a.gesture||this.alert>.1)return
    const home=a.trail.nodes[0]
    if(a.pos.distanceToSquared(home)>.09||(this.next-=dt)>0)return
    this.visiting=!this.visiting
    home.copy(this.visiting?this.patrol:this.place)
    this.next=4+2*this.rain+(a.serial%7)*.51
  }
}

// Stable registration order keeps existing friendships and save IDs intact.
// Only staff near the player and the single loaded shop enter the live roster.
// A doorway preview borrows that shop's actual actor, without allowing a
// distant pedestrian to interact with the street under the temporary floor.
export class RoomStaff {
  private shops=new Map<string,RoomPost>()
  private clients:Pedestrian[]=[]
  private current?:RoomPost
  private refuge?:RoomPost
  emergency=false
  private dark=false
  constructor(private city:City,private enroll:Enroll,private invalidate:()=>void){
    for(const spec of original){
      const room=city.interiors?.find(r=>r.tag===spec[0])
      if(!room)continue
      const location=room.g.v(spec[1],spec[9]??0,spec[2])
      const chair=spec[5]==='sketch'
      if(!floor(city.space,location,chair))continue
      this.add(spec,room.tag,location,room.g.yaw+spec[3],0,max(34,room.w+12))
    }
  }
  conditions(heat:number,blackout:boolean){
    this.emergency=heat>=4
    this.dark=!!blackout
  }
  closed(id:string){
    if(id==='arcade')return this.dark||this.emergency
    return this.emergency&&(id==='clothes'||id==='furniture'||id==='photo'||id==='tea')
  }
  paused(job:RoomPost){
    return job.group!==undefined&&job.venue!==undefined&&this.closed(job.venue)
  }
  private visit(spec:Visit,name:string,space:Space,at:Vector3,yaw:number,actor?:Pedestrian,room?:Interior){
    const [x,z,turn,task,label,tx,tz]=spec,chair=task==='dine'
    const clear=(pt:Vector3)=>floor(space,pt,chair,chair)&&
      !room?.stops.some(s=>(s.x-pt.x)**2+(s.z-pt.z)**2<1.2**2)
    if(!clear(at))return
    const facing=yaw+turn
    const p=actor??this.enroll(name==='六和阁大厅'?13:task==='study'?1:0,at,facing,'classmate')
    const distance=room?Math.hypot(x,room.v.d*.5-z)+2:0
    const job=new RoomPost(task,at.clone(),facing,distance,p,room?58:34,true)
    job.venue=room?.v.id
    p.station=job
    p.threshold=.19
    p.shifts=task==='shelter'?all:task==='dine'||room?business:school
    if(actor){
      p.assign('classmate',facing)
      p.trail.nodes[0].copy(at)
      p.relocate(at,facing)
      p.memory.friendly=p.memory.wary=p.memory.rest=p.memory.nextTalk=0
    }
    p.figure.mesh.name=name+' · '+label
    if(chair){
      const seatY=.531-fitSeat*p.figure.mesh.scale.y
      p.pos.y+=seatY
      p.sit(facing)
    }else if(tx!==undefined&&tz!==undefined){
      // Short work trips are normal walks, confined to a clear corridor.
      const to=at.clone().add(vec(tx-x,0,tz-z).applyAxisAngle(vec(0,1,0),yaw))
      const probe=at.clone(),n=Math.ceil(at.distanceTo(to)*3)
      for(let i=1;i<=n;i++)if(!clear(probe.lerpVectors(at,to,i/n)))return job
      job.patrol=to
    }
    return job
  }
  private add(spec:Assignment,name:string,at:Vector3,yaw:number,preview:number,range:number){
    const [,,,,style,task,role,label,hours]=spec
    const service:Service|undefined=task==='serveTea'?'tea':task==='kitchen'?(name==='鱼跃面馆'?'noodles':'bakery'):undefined
    const p=this.enroll(style,at,yaw,role,service)
    const job=new RoomPost(task,at.clone(),yaw,preview,p,range)
    p.station=job
    p.shifts=hours
    if(job.writing){
      p.pos.y+=.323-fitSeat*p.figure.mesh.scale.y
      p.sit(yaw)
    }
    p.figure.mesh.name=name+' · '+label
    return job
  }
  shopsReady(){
    if(this.shops.size)return
    for(const spec of shops){
      const v=venues.find(x=>x.id===spec[0])
      if(!v)continue
      const at=vec(...v.center)
      at.x+=spec[1];at.z+=spec[2]
      const distance=Math.hypot(spec[1],v.d*.5-spec[2])+2
      const job=this.add(spec,v.tag,at,spec[3],distance,58)
      job.venue=v.id
      job.available=false
      this.shops.set(v.id,job)
    }
    // Add the new cast after the historic roster to preserve contact IDs.
    for(const r of this.city.interiors??[]){
      const s=guests[r.tag]
      if(s)this.visit(s,r.tag,this.city.space,r.g.v(s[0],r.tag==='丹鼎观测室'?.023:0,s[1]),r.g.yaw)
    }
    // The portal can only show one store. Two alternating uniforms are
    // sufficient for all its customers, even after many room changes.
    for(const style of [0,1]){
      const actor=this.enroll(style,vec(),0,'classmate')
      actor.threshold=Infinity
      this.clients.push(actor)
    }
    this.invalidate()
  }
  view(r:Interior,inside:boolean){
    const job=this.shops.get(r.v.id)
    if(!job)return
    if(!job.group){
      const at=job.place
      at.y=r.v.center[1]
      if(!floor(r.space,at,false))return
      job.actor.trail.nodes[0].copy(at)
      job.actor.relocate(at,job.yaw)
      job.group=r.group
      job.available=true
      const spec=guests[r.v.id]
      if(spec){
        const index=venues.indexOf(r.v)&1,actor=this.clients[index]
        const guest=this.visit(spec,r.v.tag,r.space,r.g.v(spec[0],0,spec[1]),0,actor,r)
        if(guest){
          guest.group=r.group
          this.current=guest
        }
        // Decide on first sight of the shop, never materialise a second
        // customer while the door stands open. Keep the centre aisle clear.
        const env=this.city.studio.u
        if((env?.rain?.value>.42||env?.snow?.value>.51)&&!this.closed(r.v.id)){
          const z=r.v.d*.5-1.51
          for(const x of [-2.45,2.45,-3.4,3.4]){
            const at=r.g.v(x,0,z)
            if(at.distanceToSquared(job.place)<2.25||guest&&at.distanceToSquared(guest.place)<2.25)continue
            const shelter=this.visit([x,z,-.65*Math.sign(x),'shelter','避雨等候'],r.v.tag,r.space,at,0,this.clients[1-index],r)
            if(!shelter)continue
            shelter.group=r.group
            this.refuge=shelter
            break
          }
        }
      }
    }
    job.preview=!inside
    if(this.current?.group===r.group)this.current.preview=!inside
    if(this.refuge?.group===r.group)this.refuge.preview=!inside
    this.invalidate()
  }
  hide(r:Interior){
    const job=this.shops.get(r.v.id)
    if(!job||job.group!==r.group)return
    if(this.current?.group===r.group){
      this.retire(this.current)
      this.current=undefined
    }
    if(this.refuge?.group===r.group){
      this.retire(this.refuge)
      this.refuge=undefined
    }
    this.retire(job)
    this.invalidate()
  }
  private retire(job:RoomPost){
    job.group=undefined
    job.available=job.preview=false
    const p=job.actor
    p.leaveView()
    p.figure.mesh.visible=false
    p.figure.mesh.removeFromParent()
  }
}

const target=vec(),pole=vec(),offset=vec(),wrist=new Quaternion(),inverse=new Quaternion()
const euler=new Euler(),up=new Quaternion().setFromEuler(new Euler(-half,0,0))
const grip=(x:number,y:number,z:number)=>wrist.setFromEuler(euler.set(x,y,z,'YXZ')).multiply(up)
function draw(job:RoomPost,props:HandProps,t:number,weight:number,ack:number,seat:number){
  const p=job.actor,f=p.figure,b=f.bones,root=b[0],scale=f.mesh.scale.y
  // The art stool is lower than a street bench. Keep both feet below
  // the tabletop and supported on the actual classroom floor.
  inverse.copy(root.quaternion).invert()
  for(const s of sides){
    const k=s<0?7:13
    target.set(s*.093,.073+fitSeat-.323/scale,.336+.023*s)
      .sub(root.position).applyQuaternion(inverse).sub(b[k].position)
    wrist.setFromEuler(euler.set(0,s*.047,0)).premultiply(inverse)
    solve(b,k,target,wrist,pole.set(s*.116,0,1).applyQuaternion(inverse),seat)
  }
  if(weight<.001)return
  const line=(t*.61)%1,trace=smooth(.06,.73,line)*(1-smooth(.77,1,line))
  const rest=max(ack,smooth(.86,.996,cos(t*.753)))
  const lead=weight*(1-.43*rest)
  const hover=smooth(.72,.81,line)*(1-smooth(.858,1,line))
  const phase=t*15.75+sin(t*2.483)*.87
  b[1].rotation.x+=lead*(.271+.019*sin(t*2.76))
  b[1].rotation.y+=lead*(.083-.095*trace)
  b[2].rotation.x=mix(b[2].rotation.x,.251+.022*sin(t*3.12),weight*(1-rest))
  b[2].rotation.y=mix(b[2].rotation.y,.18*trace-.095,weight*(1-rest))
  b[2].rotation.z-=.068*lead
  const y=fitSeat+(.629-.323)/scale
  // The pencil points down the palm's Z axis. Offset the grip so the
  // moving tip stays at the paper height, lifting between strokes.
  const angle=-.354+.11*sin(phase)
  const orient=grip(angle,.04,.23-.09*trace)
  offset.set(0,0,-.061).applyQuaternion(orient)
  target.set(-.149+.151*trace+.009*cos(phase),y+.034*hover+.078*rest,.506+.038*sin(phase))
  target.sub(offset)
  f.reach(-1,target,orient,weight,.628)
  p.props.work(props,f,'pencil',-1,weight)
  target.set(.143,y+.029,.466+.014*cos(t*1.9))
  f.reach(1,target,grip(-.016,-.23,-.16),weight,.17)
  fingers(b,1,.117,.27,0,0,weight)
}

// These gestures replace only the free upper body while the character is
// at work. Walking, startle reactions, greetings and a fall can interrupt
// them without changing the action clocks or spawning another student.
export function roomTask(job:RoomPost,props:HandProps,t:number,w:number,ack:number,seat:number){
  if(job.writing){draw(job,props,t,w*seat,ack,seat);return}
  if(w<.001)return
  const p=job.actor,f=p.figure,b=f.bones,task=job.task
  if(job.alert>.001){
    // Put down the task at hand and look toward the entrance. Return
    // smoothly when service resumes, respecting any active reactions.
    const a=job.alert*w
    b[1].rotation.x+=.098*a
    b[1].rotation.y-=.17*a
    b[2].rotation.y+=a*(.39+.215*cos(t*1.55))
    b[2].rotation.x-=a*.103
    f.reach(1,target.set(.077,1.213+.012*sin(t*4.02),.189),grip(-.81,.54,.214),a,.29)
    w*=1-job.alert
    if(w<.001)return
  }
  if(task==='kitchen'||task==='serveTea'||task==='serve')return
  const greet=ack*smooth(.16,.98,sin(t*2.96))
  const nod=.023*cos(t*2.17)+.105*greet
  const open=.5+.5*sin(1.64*t-.49),point=smooth(.31,.88,cos(1.253*t))
  const check=(1-ack)*smooth(-.774,-.142,sin(t*.843))
  b[2].rotation.x+=w*nod
  if(task==='dine'||task==='sample'){
    p.props.show(props,f,t,seat>.55,0,w,1)
    return
  }
  if(task==='exercise'){
    const a=.5+.5*sin(t*2.42)
    b[1].rotation.z+=w*.105*sin(t*2.42)
    for(const s of sides){
      const y=s===1?a:1-a
      f.reach(s,target.set(s*(.257+.14*y),.852+.466*y,.171+.136*point),grip(-.32,s*.37,s*.28),w,.43)
    }
    return
  }
  if(task==='play'){
    const press=smooth(.04,.94,cos(t*6.975))
    b[2].rotation.x+=w*(.097+.145*press)
    b[1].rotation.x+=w*(.083+.061*press)
    f.reach(1,target.set(.124,1.017-.047*press,.411),grip(.1,.11,.32),w,.35)
    f.reach(-1,target.set(-.223+.046*sin(4.76*t),1.063,.396+.02*open),grip(-.46,.14,.85),w,.36)
    return
  }
  if(task==='pack'){
    const pick=.5+.5*cos(t*2.17)
    const carry=smooth(.05,1.21,p.vel.lengthSq())
    b[1].rotation.y+=w*.119*sin(t*2.17)
    b[1].rotation.x+=.085*w*pick
    const y=mix(.929+.123*pick,.948+.017*sin(t*10),carry)
    for(const s of sides)f.reach(s,target.set(s*.161,y,.345),grip(0,0,0),w,.48)
    p.props.work(props,f,'parcel',1,w)
    return
  }
  if(task==='shelter'){
    const wipe=smooth(.07,.91,sin(t*1.423))
    b[1].rotation.x+=w*.096*wipe
    b[2].rotation.y+=w*.34*sin(.962*t)
    f.reach(-1,target.set(-.181,.87+.226*wipe,.207),grip(-.51,-.21,1.14),w,.33)
    f.reach(1,target.set(.16-.284*wipe,1.23-.152*wipe,.188),grip(-.68,.217,-.44),w,.29)
    return
  }
  if(task==='browse'){
    const point=w*smooth(.16,.87,sin(t*.98))
    b[1].rotation.y+=w*.192*sin(.86*t)
    b[2].rotation.x+=w*(.112*sin(t*1.47)-.05)
    b[2].rotation.y+=w*.292*cos(t*.94)
    f.reach(1,target.set(.096,1.293+.016*open,.171),grip(-.587,.334,.137),point,.24)
    return
  }
  if(task==='file'||task==='inspect'||task==='lab'||task==='control'||task==='photo'||
     task==='clinic'||task==='record'||task==='release'||task==='study'){
    const line=.5+.5*sin(t*2.46)
    const up=check*(.056+.01*cos(t*3.1))
    const study=task==='control'||task==='lab'||task==='study'
    const gripY=1.054+up+(study?.048:0)
    b[2].rotation.x=mix(b[2].rotation.x,.241+.113*check+.032*line,w*(1-ack))
    b[2].rotation.y=mix(b[2].rotation.y,.216-.068*line,w*(1-ack))
    b[1].rotation.y+=w*(.093*check-.061*ack)
    f.reach(1,target.set(.144,gripY,.296),grip(-.483,.182,.057),w,.56)
    p.props.work(props,f,task==='photo'?'print':'ledger',1,w)
    const gesture=ack*smooth(.01,.76,open)
    target.set(-.057-.036*line-.162*gesture,gripY+.061-.107*line+.126*gesture,.245+.084*gesture)
    f.reach(-1,target,grip(-.199,.21,1.062),w,.36)
    fingers(b,-1,.351,.028+.28*gesture,.98-.55*gesture,0,w)
    return
  }
  if(task==='cashier'||task==='tailor'){
    const fold=smooth(-.73,.62,sin(t*1.919))*(1-ack)
    const sort=task==='tailor'
    b[1].rotation.x+=w*(.049+.093*fold)
    b[2].rotation.x=mix(b[2].rotation.x,.317+.079*fold,w*(1-ack))
    for(const s of sides){
      const a=open+.1*s,greeting=s>0?ack:0
      const x=sort?s*(.233-.127*fold):s*.144-.093*fold
      target.set(x+.08*greeting,1.083+.068*fold+.023*a+.167*greeting,.364+.067*a)
      f.reach(s,target,grip(.24-.429*greeting,s*.163,s*.419),w,.136+.35*fold)
    }
    return
  }
  // Visitors can ask for directions. Alternate a brief explanatory arc
  // with a hand at rest, facing the exhibits or the classroom board.
  const sign=task==='museum'||task==='direct'?-1:1
  const lead=max(point*(task==='teach'?.83:.46),ack)
  b[1].rotation.y+=w*.175*sign*lead
  b[2].rotation.y+=w*.21*sign*point*(1-ack)
  target.set(sign*(.183+.163*lead),.945+.228*lead+.12*open,.173+.138*lead)
  f.reach(sign,target,grip(-.18-.718*lead,sign*.512,-sign*.327),w,.08)
  fingers(b,sign,.18,.41*lead,.86*point,0,w)
  f.reach(-sign,target.set(-sign*.149,.897+.047*open,.142),grip(-.207,-sign*.27,.42),w*.76,.213)
}
