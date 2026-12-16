import type {Vector3} from 'three'
import type {City} from './city'
import type {AudioState} from './contracts'
import {abs,hypot,max,min,mix,sat,smooth,vec} from './math'
import {bus,ease,stereo,type Synth} from './audio-synth'
import type {Recordings} from './recordings'
import type {DoorView} from './venue-door'
import {DoorSound,type Ear} from './audio-door'
import {acoustics,type Tone} from './audio-acoustics'
const rand=Math.random

// Intersect a finite line with the same oriented wall/gate boxes as the
// walker. The broad-phase cells include a 1.6 m margin, so one query every
// 2.9 m is sufficient even for a very thin door between two probe points.
export function occluded(city:City,ear:Vector3,at:Vector3,sourceHeight:number){
  const x=at.x-ear.x,z=at.z-ear.z,y=at.y+sourceHeight-(ear.y+1.27)
  const n=Math.max(1,Math.ceil(hypot(x,z)/2.9))
  let previous
  for(let i=0;i<n;i++){
    const u=(i+.5)/n
    const row=city.space.near(ear.x+x*u,ear.z+z*u)
    if(row===previous)continue
    previous=row
    for(const b of row){
      if(!b.active||!b.solid)continue
      if(b.feature!=='wall'&&b.feature!=='gate'&&!(abs(y)>1.3&&b.feature==='roof'))continue
      const dx=ear.x-b.x,dz=ear.z-b.z
      const ax=dx*b.c-dz*b.s,az=dz*b.c+dx*b.s
      const vx=x*b.c-z*b.s||1e-9,vz=z*b.c+x*b.s||1e-9
      const a=(-b.hw-ax)/vx,d=(b.hw-ax)/vx,c=(-b.hd-az)/vz,e=(b.hd-az)/vz
      const start=max(.018,min(a,d),min(c,e)),end=min(.982,max(a,d),max(c,e))
      if(start>end)continue
      const h=ear.y+1.27+y*(start+end)*.5
      if(h>b.bottom&&h<b.top)return true
    }
  }
  return false
}

type Bed='water'|'steam'|'vent'|'cooler'
const beds={
  water:['campus/runoff',.86,2880],steam:['nature/fall',1.26,3880],
  vent:['nature/wind',.68,620],cooler:['campus/room',1.41,1240]
} as const
const bedChannel='room:fixture'
// Outdoor gathering places share one crowd loop, with individual close sounds
// at the actual stalls, courts and moorings. Times are local in-game hours.
const places=[
  // x, y, z, radius, crowd, open, busiest hour, close, detail takes
  [-21,0,-40,31,.083,5,7.5,20,'flap','ball'],
  [ 16,0,-91,32,.118,7,12,22,'pour','pot'],
  [-16,0,-91,32,.114,7,18,22,'pot','metal'],
  [-69,0,-104,43,.128,8,19,24,'coin','wood'],
  [-102,0,-18,30,.092,6,15,18,'paper','ball'],
  [-126,0,19,28,.057,6,10,20,'wood','metal'],
  [-97,0,36,21,.057,7,16,21,'bag','wood'],
  [-126,-2,139,24,.043,6,15,20,'wood','bubble'],
  [0,-2,89,25,.042,6,15,20,'wood','drop'],
  [144,0,-12,24,.033,6,11,19,'chime','paper'],
  [-116,4,107,22,.012,8,15,21,'bubble','pour'],
  [-162,9,-115,32,.015,5,8,17,'bamboo','flap']
] as const
export class RoomSound {
  private readonly probe=vec()
  private nextProbe=0
  private street=0
  private nextDetail=0
  private nextRain=0
  private nextChime=0
  private readonly chimes:{x:number;y:number;z:number;pitch:number}[]=[]
  private details?:GainNode
  private prior=-1
  private lastTag=''
  private nextStall=0
  private place?:typeof places[number]
  private nextWall=0
  private blocked=false
  private previousTake=''
  private bed?:Bed
  private doors:DoorSound
  constructor(private city:City,private ear:Ear,private s:Synth,private recordings?:Recordings){
    this.doors=new DoorSound(city,ear,s,recordings)
    for(const room of city.interiors??[]){
      for(const [u,v] of acoustics[room.tag]?.bells??[]){
        const [x,y,z]=room.g.p(u,0,v)
        this.chimes.push({x,y,z,pitch:room.tag==='丹鼎观测室'?1.15:.91})
      }
    }
  }
  // The tower bells hang beyond the registered floor at the open railing.
  // Their audibility follows position and wind on both sides of that edge.
  private wind(t:number,state:AudioState){
    if(t<this.nextChime)return
    const p=this.ear.pos
    let best=18**2,bell
    for(const b of this.chimes){
      if(abs(b.y-p.y)>3.3)continue
      const d=(p.x-b.x)**2+(p.z-b.z)**2
      if(d<best){best=d;bell=b}
    }
    const wind=sat(.9*(state.windStrength??.55)+.24*(state.rain??0))
    if(!bell||wind<=.13){this.nextChime=t+.72;return}
    const out=stereo(this.s.fx,this.ear.pan(bell.x,bell.z))
    const k=(.039+.135*wind)/(1+best/74)
    this.recordings!.detail('chime',out,t+.015,k,bell.pitch)
    if(wind>.66)this.recordings!.detail('bamboo',out,t+.21,k*.56,1.016)
    this.nextChime=t+7.1+rand()*10.3+6*(1-wind)
  }
  // An open doorway is also a small acoustic window. For the listener on
  // the street, the source is the opening, never the distant staging room.
  private at(x:number,z:number,inside:boolean,r=9){
    const {room,pan}=this.doors
    if(!inside||!room?.g)return {pan,gain:.76}
    const [u,,v]=room.g.p(x,1.12,z),p=this.ear.pos
    return {pan:this.ear.pan(u,v),gain:1/(1+((u-p.x)**2+(v-p.z)**2)/(r*r))}
  }
  private activity(t:number,state:AudioState,profile:Tone|undefined,amount:number,size:number){
    const field=this.recordings!,{indoors,night}=state,{fx}=this.s
    const off=!!this.city.studio?.u?.blackout?.value
    const tag=this.doors.tag
    const rest=tag==='梅花园教室'||tag==='银幕体育馆'||tag==='南埠车行'||tag==='玄武珍藏馆'||tag==='南埠车辆保管场'
    const quiet=amount*(1-(rest?.93:.415)*night)*(1-.19*(state.music??0))
    const crowd=profile?.voices
    const weight=crowd?this.at(crowd[0],crowd[1],indoors,13):undefined
    const voice=crowd&&weight?crowd[2]*weight.gain*quiet*(off?.23:1):0
    const color=profile?.cut??(2870+2120*size)
    field.loop('campus/room',fx,t,amount*(profile?.air??.068)*(off?.62:1),
      1.08-.26*size,indoors?0:this.doors.pan,color*.94)
    field.loop('campus/murmur',fx,t,voice,1.065-.114*size,(weight?.pan??0)*.64,
      (indoors?1:.68)*(.5*color+509),'room:voices')
    const bed=profile?.bed,mode=bed?.[2]
    if(this.bed&&mode!==this.bed)field.loop(beds[this.bed][0],fx,t,0,1,0,2000,bedChannel)
    this.bed=mode
    if(bed&&mode){
      const {pan,gain}=this.at(bed[0],bed[1],indoors,6.4)
      const [clip,rate,hz]=beds[mode]
      const level=off&&(mode==='vent'||mode==='cooler')?0:amount*bed[3]*gain
      field.loop(clip,fx,t,level,rate,pan*.84,hz,bedChannel)
    }
    if(tag!==this.lastTag){
      if(this.details)ease(this.details.gain,0,t,.048)
      this.details=undefined
      this.nextDetail=t+1.02+rand()*2.34
      this.nextRain=t+.86
      this.lastTag=tag
      this.prior=-1
    }
    if(!profile||amount<.18)return
    // A short, positional recording at a nearby sill or eave, never a
    // second rain bed. Keep rain outside the room even with doors open.
    const r=this.doors.room,wet=sat(state.rain??0)
    if(indoors&&r?.g&&wet>.22&&t>=this.nextRain){
      const [x,z]=r.g.local(this.ear.pos.x,this.ear.pos.z)
      const wall=r.w*.5
      const {gain,pan}=profile.powered&&tag!=='校园便利店'?
        this.at(0,r.d*.5,true,3.1):this.at(x>0?wall:-wall,Math.sign(z||1)*r.d/3,true,3.1)
      if(gain>.23)field.detail('drop',stereo(this.details??=bus(fx),pan),t+.007,
        .064*wet*gain*(1-.53*this.doors.opening),.77+.63*rand())
      this.nextRain=t+(1.71+rand()*4.8)*(1.45-.76*wet)
    }
    if(t<this.nextDetail||off&&profile.powered)return
    const list=profile.details
    const repeat=this.prior>=0&&list.length>1
    let pick=Math.floor(rand()*(list.length-Number(repeat)))
    if(repeat&&pick>=this.prior)pick++
    this.prior=pick
    const [x,z,take,volume,rate,after,delay]=list[pick]
    const {gain,pan}=this.at(x,z,indoors,9+4*size)
    const k=quiet*gain*volume*(.89+.19*rand())
    const route=stereo(this.details??=bus(fx),pan)
    field.detail(take,route,t+.009,k,rate)
    if(after)field.detail(after,route,t+(delay??.26),k*.63,rate*.945)
    this.nextDetail=t+profile.period*(.91+rand()*.96+.53*night)
  }
  private district(now:number,state:AudioState,ear:Ear){
    const q=ear.pos,bank=this.recordings!,out=this.s.outdoors
    const h=this.city.studio?.hour??(state.night>.5?0:12)
    let place:typeof this.place,level=0
    for(const p of places){
      const [x,y,z,r,,open,peak,close]=p
      if(h<=open||h>=close||abs(x-q.x)>=r||abs(z-q.z)>=r)continue
      const reach=1-smooth(.1,1,hypot(x-q.x,(y-q.y)*2.8,z-q.z)/r)
      const busy=smooth(0,1,min(h-open,close-h))*(1-.52*smooth(.6,4.2,abs(h-peak)))
      if(reach*busy>level){level=reach*busy;place=p}
    }
    if(this.place!==place){
      this.place=place
      this.nextWall=0
      this.nextStall=now+1.1+rand()*2
    }
    if(!place){bank.loop('campus/murmur',out,now,0,1,0,1600,'market');return}
    const [x,y,z,,crowd,,,,a,b]=place
    if(now>=this.nextWall){
      this.blocked=occluded(this.city,q,this.probe.set(x,y,z),1.18)
      this.nextWall=now+.32
    }
    const rain=sat(state.rain??0),off=!!this.city.studio?.u?.blackout?.value
    level*=(1-.61*rain)*(off?.25:1)*(this.blocked?.38:1)
    const pan=state.indoors?mix(ear.pan(x,z)*.24,this.doors.pan,this.doors.opening):ear.pan(x,z)*.61
    bank.loop('campus/murmur',out,now,crowd*level,.932+crowd*.73,pan,this.blocked?820:2300-610*rain,'market')
    if(level<.22||state.indoors||now<this.nextStall)return
    const take=this.previousTake===a?b:this.previousTake===b?a:rand()<.5?a:b
    this.previousTake=take
    bank.detail(take,stereo(out,ear.pan(x+rand()*6-3,z+rand()*6-3)),now+.01,
      (.069+.042*rand())*level,.91+.22*rand())
    this.nextStall=now+(3.9+rand()*6.7)*(1.42-.52*level)
  }
  update(now:number,state:AudioState,bridge:boolean,shelter:boolean,view?:DoorView,streetEar:Ear=this.ear,dive=0){
    const s=this.s,field=this.recordings
    const {indoors}=state,p=this.ear.pos
    const car=!!state.car&&state.car!=='cycle'&&state.car!=='boat'
    const room=indoors?this.city.inside?.(p):undefined
    this.doors.update(now+.005,room,view)
    // Two walls still give nearby reflections when walking down a narrow
    // street. Indoors, only a real opening admits the sky and street field.
    if(indoors||car||bridge){this.street=0;this.nextProbe=0}
    else if(now>=this.nextProbe&&typeof this.city.space?.near==='function'){
      const wall=(x:number,z:number)=>Number(occluded(this.city,p,this.probe.set(p.x+x,p.y,p.z+z),1.27))
      const a=wall(-9,0)+wall(9,0),b=wall(0,-9)+wall(0,9)
      this.street=sat(.184*(a+b)+.391*(a===2||b===2?1:0))
      this.nextProbe=now+.282
    }
    const {opening,tag}=this.doors,profile=acoustics[tag]
    const r=this.doors.room
    const size=r?sat((Math.cbrt(r.w*r.h*r.d)-9)/18):.35
    const amount=car||bridge?0:indoors?1-.4*opening:.6*opening
    const daylight=profile?.open??0,wet=sat(state.rain??0)
    const outsideCut=car?2660:bridge?3440:shelter?10300:14800
    const outsideTail=car?.067:bridge?.61:(shelter?.242:.085)+.251*this.street
    const outsideDecay=car?.42:bridge?1.84:.91+.69*this.street+(shelter?.21:0)
    const outsideBright=car?1870:bridge?3240:4210+780*this.street-1360*wet
    const outsideEcho=bridge?.248:car?.026:(shelter?.051:0)+.109*this.street
    const cut=indoors?1260+5450*daylight+7280*opening:mix(outsideCut,9660,opening)
    const gain=indoors?.187+.62*daylight+.56*opening:
      (car?.55:bridge?.72:shelter?.883:1)*(1-.127*opening)
    const tail=mix(outsideTail,profile?.room??.36+.3*size,amount)
    const decay=mix(outsideDecay,profile?.decay??.78+1.25*size,amount)
    const brightness=mix(outsideBright,profile?.cut??(2990+1230*size),amount)
    s.reflect?.(now,mix(decay,.61,dive),mix(brightness,1420,dive))
    ease(s.ambient.frequency,mix(cut,492,dive),now,.097)
    ease(s.outdoors.gain,min(1,gain)*(1-.565*dive),now,.108)
    ease(s.room.gain,mix(tail,.14,dive),now,.121)
    ease(s.echo.gain,mix(outsideEcho,.042+.119*size,amount)*(1-.83*dive),now,.111)
    if(!field)return
    this.wind(now,state)
    this.activity(now,state,profile,amount,size)
    this.district(now,state,streetEar)
  }
}
