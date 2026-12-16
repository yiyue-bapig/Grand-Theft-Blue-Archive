import type {Group,Vector3} from 'three'
import type {City} from './city'
import type {DriverView,Person} from './contracts'
import type {Car} from './motors-chassis'
import type {Body,Substance} from './space'
import {dimensions} from './automobile-parts'
import {WATER} from './render'
import {abs,clamp,cos,hypot,max,min,mix,random,sat,sin,smooth,TAU} from './math'
import {catchment,deck,exposed,waterDepth} from './climate-surfaces'
import {FX} from './effects-batch'
import {GroundMarks} from './effects-traces'
import {clearance} from './room-boundary'

type Emitter=(kind:number,x:number,y:number,z:number,vx:number,vy:number,vz:number,gravity:number,
  w:number,life:number,color:number,alpha:number,angle?:number)=>void
type Dust=(x:number,y:number,z:number,power:number,n:number,sub:Substance,back:number,wet:number)=>void
type Vehicle=DriverView & Partial<Pick<Car,'brake'|'slide'|'grounded'|'tyres'|'wear'|'puddle'|'steer'|'tumbling'|'driftAngle'>>
const contact=()=>({x:0,y:0,z:0,load:0,run:0,clock:0,valid:false,body:null as Body|null})
type Wheel=ReturnType<typeof contact>
const mini=dimensions('mini',0),saloon=dimensions('sedan',0)
const cycle={A:.478,track:0,tread:.046}

export class Contacts{
  private marks:GroundMarks
  private wetShoes=[0,0]
  private wheels=new WeakMap<Body|Vector3,Wheel[]>()
  private skid={x:0,z:0,power:0,duration:0}
  private rng=random(39231)
  constructor(private city:City,group:Group,private emit:Emitter,private dust:Dust){
    this.marks=new GroundMarks(city,group)
  }
  clear(){
    this.wetShoes.fill(0)
    this.marks.clear()
    this.wheels=new WeakMap()
    this.skid.duration=0
  }
  soak(){this.wetShoes.fill(1)}
  // Puddle challenge contacts happen on the actual road deck. A high
  // street can be many metres above the lake water plane.
  puddle(x:number,y:number,z:number,yaw:number,power:number){
    const {body,height}=this.city.space.ground(x,z,y+.23,undefined,false)
    if(!body||height<=WATER||abs(height-y)>.38||!exposed(this.city,x,z,height))return
    this.soak()
    this.spray(x,deck(body,height),z,yaw,0,power,1)
  }
  brake(x:number,z:number,power:number){
    Object.assign(this.skid,{x,z,power,duration:.14})
  }
  private spray(x:number,y:number,z:number,yaw:number,side:number,power:number,depth:number){
    // Launch a fan along the tyre shoulder. At a footfall the same local
    // velocities radiate on both sides of a much smaller patch of water.
    const rng=this.rng,s=sin(yaw),c=cos(yaw)
    const flow=(.26+.74*power)*(.36+.64*depth)
    const n=Math.round(3+flow*(side?10:7))
    const reach=side?.62+flow*2.26:.34+flow*.99
    this.emit(FX.ring,x,y+.021,z,0,0,0,0,.115+.22*flow,.31+.16*flow,0xc4ebf4,.26+.38*flow,rng()*TAU)
    for(let j=0;j<n;j++){
      const a=TAU*(j+rng())/n
      const lateral=side?side*(.44+rng()*.78):sin(a)
      const back=side?.18+rng()*.72:.16+cos(a)*.88
      const offset=side?.11:.069
      const dx=lateral*c-back*s,dz=-lateral*s-back*c
      const vy=(.51+rng()*1.6)*(.55+flow*(side?1.17:.61))
      const width=(.008+rng()*.016)*(.65+.63*flow)
      this.emit(FX.drop,x+dx*offset,y+.04,z+dz*offset,dx*reach,vy,dz*reach,10,width,.2*vy+.011,
        j%3?0xe3f8ff:0x9cd6e8,.74+.21*flow)
      if(side&&j%4===0){
        this.emit(FX.haze,x+dx*.19,y+.11,z+dz*.19,dx*reach*.48,.26+.76*flow,dz*reach*.48,
          1.83,.096+.17*flow,.27+.14*flow,0xd3eeff,.12+.26*flow)
      }
    }
  }
  foot(x:number,y:number,z:number,yaw:number,side:number,power:number,kind:'step'|'jump'|'land'){
    const {space,studio}=this.city
    const s=sin(yaw),c=cos(yaw)
    const forward=kind==='step'?.178+.115*power:0
    let u=x+c*.094*side+s*forward,v=z-s*.094*side+c*forward
    // Use the front shoe of the most recently presented pose when the
    // avatar is visible. The first-person camera can hide the whole rig.
    if(kind==='step'&&studio.u.stance.value){
      const {soleL,soleR}=studio.u
      const a=soleL.value,b=soleR.value
      const near=(a.x-b.x)*s+(a.z-b.z)*c>0?a:b
      const dx=near.x-x,dz=near.z-z
      if(dx*dx+dz*dz<.36&&dx*s+dz*c>.032&&abs(near.y-y)<.31){
        u=near.x+s*.033;v=near.z+c*.033
        side=dx*c-dz*s>0?1:-1
      }
    }
    const hit=space.ground(u,v,y+.235)
    const b=hit.body
    if(!b||b.feature==='vehicle'||abs(hit.height-y)>.27)return
    if(hit.height<=WATER){this.soak();return}
    const h=deck(b,hit.height),k=side>0?0:1
    const indoors=clearance(this.city,u,h,v)<=0
    const wet=studio.u.wetness.value,cover=studio.u.cover.value
    const open=(wet>.01||cover>.1)&&exposed(this.city,u,v,h)
    const film=open?wet:0,snow=open?cover:0
    const depth=film?waterDepth(film,catchment(this.city,b,u,v)):0
    const water=max(this.wetShoes[k],depth,film*.45)
    if(kind!=='jump')this.marks.footprint(b,u,h,v,yaw+.062*side,side,water,snow)
    this.wetShoes[k]=water*(b.surface==='carpet'?.27:indoors?.47:b.surface==='grass'?.52:.73)
    // One falling-foot mark, wholly supported by a flat deck. Use the
    // existing pool and a fixed orientation so foot art never advances RNG.
    if(kind==='land'&&side===1&&studio.u.artStyle?.value>=6&&studio.u.artMix?.value>0&&
      !b.tread&&b.surface!=='carpet'&&depth<.084){
      const r=.235+.244*power,d=r*1.4
      if(b.contains(x-d,z-d)&&b.contains(x+d,z-d)&&b.contains(x-d,z+d)&&b.contains(x+d,z+d)&&
        (!b.cap||abs(b.height(x,z+d)-hit.height)+abs(b.height(x,z-d)-hit.height)+
          abs(b.height(x+d,z)-hit.height)+abs(b.height(x-d,z)-hit.height)<.012))
        this.emit(FX.landing,x,h+.028,z,0,0,0,0,r,.247+.094*power,0xffebce,.53+.33*power,-yaw)
    }
    // An already wet sole leaves a few diminishing prints by the threshold.
    // Clean floors themselves never produce dust, snow or a new splash.
    if(indoors)return
    if(snow>.1){
      this.emit(FX.haze,u,h+.062,v,-s*.36,.34,-c*.36,.91,.103+power*.116,.46,0xeaf8ff,snow*(.32+.31*power))
      return
    }
    if(depth>.084)this.spray(u,h,v,yaw,0,power,depth)
    const grass=b.surface==='grass',sand=b.surface==='sand'
    if(kind!=='step'||power>.36||grass||sand){
      const count=kind==='step'?power>.82?4:2:Math.round(3+power*4)
      this.dust(u,h+.024,v,kind==='step'?power*.58:power,count,b.surface,yaw,film)
    }
  }
  private wheel(dt:number,car:Vehicle,m:Wheel,axle:number,side:number,s:number,c:number,slip:number){
    const bike=car.kind==='cycle',spec=bike?cycle:car.tyres??(car.kind==='mini'?mini:saloon)
    const offset=spec.track*side,along=spec.A*axle
    const i=(axle>0?2:0)+(side>0?1:0)
    const wear=bike?undefined:car.wear,flat=!!(wear&&wear.flat&(1<<i))
    const sp=sin(car.pitch??0),sr=sin(car.roll??0)
    const cp=bike?1:cos(car.pitch??0),cr=bike?1:cos(car.roll??0)
    const dy=wear?wear.wheels[i]+(flat?(car.tyres?.radius??.3)*(1-wear.tireScale(i)):0):0
    const lateral=offset*cr-dy*sr,vertical=offset*sr+dy*cr
    const forward=along*cp+(bike?0:vertical*sp)
    const x=car.pos.x+c*lateral+s*forward,z=car.pos.z-s*lateral+c*forward
    const dist=hypot(x-m.x,z-m.z)
    m.clock-=dt
    if(m.valid&&dist<.175)return
    const y=car.pos.y-along*sp+vertical*cp
    // A fast wheel may travel several metres between two presentations.
    // Sample the intervening ground instead of spanning a kerb or a gap
    // with a straight decal. A warp must always start a new set of tracks.
    const limit=max(.85,(abs(car.speed)+5)*dt*1.38+.26)
    if(m.valid&&dist>limit)m.valid=false
    const n=m.valid?min(12,Math.ceil(dist/.45)):1
    const ox=m.x,oy=m.y,oz=m.z
    for(let i=1;i<=n;i++){
      const f=i/n
      this.sample(car,m,axle,side,slip,spec.tread,mix(ox,x,f),mix(oy,y,f),mix(oz,z,f),flat)
    }
  }
  private sample(car:Vehicle,m:Wheel,axle:number,side:number,slip:number,tread:number,x:number,y:number,z:number,flat:boolean){
    const bike=car.kind==='cycle'
    const dist=hypot(x-m.x,z-m.z)
    const {body,height}=this.city.space.ground(x,z,y+.23,car.body,false)
    if(!body||abs(height-y)>.29||height<=WATER||body.surface==='carpet'){
      m.valid=false;m.load=0;return
    }
    const h=deck(body,height)
    const continuous=m.valid&&dist<1.86&&abs(h-m.y)<.025+.42*dist
    if(!continuous){m.load=0;m.run=0}
    const {u}=this.city.studio
    const open=(u.wetness.value>.01||u.cover.value>.1)&&exposed(this.city,x,z,h)
    const film=open?u.wetness.value:0,snow=open?u.cover.value:0
    const basin=film?waterDepth(film,catchment(this.city,body,x,z)):0
    const speed=abs(car.speed)
    const landing=bike?0:car.wear?.roadWave??0
    const force=sat(speed/(bike?9:18)+.73*landing)
    const soil=body.surface==='sand'||body.surface==='grass'
    const back=car.speed<0?car.yaw+Math.PI:car.yaw
    const trail=axle===(car.speed<0?1:-1)
    if(continuous){
      m.run+=dist
      m.load*=Math.exp(-dist*.66)
      // 直行只保留后轴印迹。弯中前轮和后轮走不同的弧线，按各自方向记录。
      const turning=!bike&&(abs(car.driftAngle??0)>.107||abs(car.steer??0)>.34)
      if((trail||flat||turning&&(soil||slip>.12))&&(body===m.body||body.surface===m.body?.surface)){
        this.marks.track(body,x,h,z,m.x,m.y,m.z,tread,m.run,slip*(1-.42*film)*(trail?1:.56),max(basin*.61,m.load),snow,flat)
      }
    }
    m.load=max(basin,m.load)
    if(m.clock<=0&&(speed>1.6||landing>.27)){
      const shower=max(basin,soil?0:film*u.rain.value*.21,open&&!bike?(car.puddle??0)*.59:0)
      if(snow>.1){
        if(trail){
          const s=sin(back),c=cos(back)
          this.emit(FX.haze,x,h+.085,z,side*c*.52-s*.92,.25+force*.74,-side*s*.52-c*.92,
            1.46,(bike?.08:.19)+force*.23,.45,0xe3efff,snow*(.22+.48*force))
          m.clock=.082
        }
      }else if(shower>.115&&(trail||shower>.48||landing>.27)){
        const direction=bike?(this.rng()<.5?1:-1):side
        // Front spray follows the steered wheels. Rear spray follows
        // lateral slip and trails outside the turn, even in reverse.
        const jet=back+(bike?0:axle>0?.38*(car.steer??0):clamp(car.driftAngle??0,-.66,.66)*Math.sign(car.speed))
        this.spray(x,h,z,jet,direction*(car.speed<0?-1:1),force*(bike?.44:1),shower)
        if(!bike&&force*shower>.23){
          const s=sin(back),c=cos(back),width=force*shower
          const reach=direction*(.62+width*1.92)
          this.emit(FX.haze,x,h+.084,z,c*reach-s*1.68,1.15*width+.46,-s*reach-c*1.68,
            2.84,.17+.28*width,.36+.14*width,0xc4e8ff,.39*width)
        }
        m.clock=trail?.083:.135
      }else if(!bike&&!soil&&flat&&speed>3.6){
        const s=sin(back),c=cos(back)
        for(let j=0;j<3;j++){
          const v=.85+this.rng()*2.9
          this.emit(FX.glint,x,h+.049,z,side*c*.54-s*v,.55+this.rng()*.97,-side*s*.54-c*v,9.3,
            .029+.036*force,.163+.115*this.rng(),j?0xffb859:0xffedac,.88)
        }
        m.clock=.075
      }else if(!bike&&trail&&!soil&&slip>.26&&film<.72){
        // 橡胶烟团随车轮切向速度卷出。地面积水以喷雾和水滴代替。
        const s=sin(back),c=cos(back),heat=car.wear?.brakeHeat??0
        const amount=sat(.28+slip*.57+.18*heat)*force*(1-.89*film)
        const reach=side*(.29+.41*this.rng())
        this.emit(FX.haze,x,h+.11,z,c*reach-s*.66,.37+.44*amount,-s*reach-c*.66,.21,
          .152+.249*amount,.52+.49*amount,0xdadfe5,.49*amount)
        this.emit(FX.haze,x,h+.052,z,-s*1.21,.23,-c*1.21,.19,.109+.103*amount,.44,0xc3cbd3,.46*amount)
        m.clock=.054
      }else if(trail&&(soil||slip>.13)){
        this.dust(x,h+.019,z,max(force*.74,slip),soil?3:5,body.surface,back,film)
        m.clock=.096
      }else if(trail&&speed>9&&film<.28){
        this.emit(FX.haze,x,h+.112,z,-sin(back)*.38,.37,-cos(back)*.38,.52,.19,.47,0xe9d9c5,.055+.094*force)
        m.clock=.127
      }
    }
    m.x=x;m.y=h;m.z=z;m.body=body;m.valid=true
  }
  private vehicle(dt:number,car:Vehicle){
    if(car.kind==='boat')return
    const speed=abs(car.speed)
    const key=car.body??car.pos
    let contactSet=this.wheels.get(key)
    const carOff=car.kind!=='cycle'&&(car.tumbling||car.wear?.wrecked)
    if(speed<.61&&(car.kind==='cycle'||!(car.wear?.roadWave))||carOff||car.grounded===false||car.body?.active===false||car.pos.y<=WATER||
        car.pos.distanceToSquared(this.city.studio.camera.position)>29*29){
      if(contactSet)for(const m of contactSet){m.valid=false;if(car.kind!=='cycle')m.clock=0}
      return
    }
    const bike=car.kind==='cycle'
    if(!contactSet){
      contactSet=Array.from({length:bike?2:4},contact)
      this.wheels.set(key,contactSet)
    }
    const event=this.skid
    const nearby=event.duration>0&&(car.pos.x-event.x)**2+(car.pos.z-event.z)**2<2.25
    const slip=max(car.slide??0,car.brake?.78*smooth(3.5,12,speed):0,nearby?event.power:0)
    const s=sin(car.yaw),c=cos(car.yaw)
    for(let i=0;i<contactSet.length;i++){
      const axle=i<(bike?1:2)?-1:1
      const side=bike?0:i%2===0?-1:1
      this.wheel(dt,car,contactSet[i],axle,side,s,c,slip)
    }
  }
  update(dt:number,person:Person,cars:DriverView[]){
    if(dt>0){
      if(person.motion.state==='swim')this.soak()
      else for(let j=0;j<2;j++)this.wetShoes[j]=max(0,this.wetShoes[j]-dt*.033)
      for(const car of cars)this.vehicle(dt,car)
      this.skid.duration=max(0,this.skid.duration-dt)
    }
    this.marks.update(dt)
  }
}
