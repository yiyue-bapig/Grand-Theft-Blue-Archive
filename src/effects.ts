import * as T from 'three'
import type { City,ParticleKind } from './city'
import type { DriverView,Person } from './contracts'
import { WATER } from './render'
import { clamp,cos,hypot,max,min,random,sat,sin,smooth,TAU,type Pt } from './math'
import { FX,Stamps } from './effects-batch'
import { Wildlife } from './effects-fauna'
import {Contacts} from './effects-contact'
import {WeatherDetails} from './effects-weather'
import {clearance} from './room-boundary'
import type {DoorView} from './venue-door'
import {doorMatrix} from './venue-view-math'

type Seed={x:number,z:number,phase:number,rate:number,scale:number,color:number}
type Emitter={kind:ParticleKind,x:number,y:number,z:number,r:number,drop:number,seeds:Seed[],bamboo:boolean,indoor:boolean,nearWalls:boolean}
const petals=[0xff9eb1,0xffbece,0xffd6dc,0xffeee4,0xff93a8]
const leaves=[0x7fac4c,0x95c356,0xc8c951,0xc3d373,0xe6bd5d]
const bamboo=[0x60a859,0x91c865,0xc6df67,0x4d9355]
const lamps=[0xf6f476,0xd6ff8c,0xffd77c]
const fraction=(x:number)=>x-Math.floor(x)
const burst=()=>({kind:0,x:0,y:0,z:0,vx:0,vy:0,vz:0,gravity:0,color:0,w:0,alpha:0,age:0,life:0,angle:0})
const particleLimit=512
export class Effects{
  private fx:Stamps
  private wildlife:Wildlife
  private contacts:Contacts
  private weather:WeatherDetails
  private street?:T.PerspectiveCamera
  private through=new T.Matrix4()
  private sources:Emitter[]=[]
  private pool=Array.from({length:particleLimit},burst)
  private index=0
  private rng=random(74092)
  private moving?:Person
  private foot=1
  private wake=0
  private foam=0
  private sprayTime=0
  private dipping=false
  constructor(private city:City){
    const group=new T.Group()
    group.name='水畔生灵'
    city.dynamic.add(group)
    this.fx=new Stamps(city,group)
    this.wildlife=new Wildlife(city,group,this.fx)
    this.contacts=new Contacts(city,group,this.emit.bind(this),this.dust.bind(this))
    this.weather=new WeatherDetails(city,this.fx)
    const seed=random(23586)
    const add=(kind:ParticleKind,p:Pt,size:number,count:number,isBamboo=false)=>{
      const [x,y,z]=p,r=max(.08,size)
      const color=kind==='petals'?petals:kind==='firefly'?lamps:isBamboo?bamboo:leaves
      const seeds:Seed[]=[]
      for(let j=0;j<min(count,108);j++){
        const radius=r*Math.sqrt(seed()),angle=seed()*TAU
        seeds.push({x:radius*cos(angle),z:radius*sin(angle),rate:.72+.57*seed(),
          phase:seed(),scale:.68+.69*seed(),color:color[Math.floor(color.length*seed())]})
      }
      const ground=max(WATER,city.space.ground(x,z,y-.29,undefined,false).height)
      const drop=clamp(y-ground,.65,12)
      // Reject the whole room list once for open groves. Leaves can drift
      // further than the source radius over a long fall in strong winds.
      const reach=kind==='mist'?r*3.2+1:r+drop*1.2+2
      const gap=clearance(city,x,y,z,reach)
      this.sources.push({kind,x,y,z,r,drop,seeds,bamboo:isBamboo,indoor:gap<=0,nearWalls:gap<reach})
      if(kind==='petals'||kind==='leaves'){
        for(let j=0;j<seeds.length;j+=2){
          const b=seeds[j]
          this.weather.scatter(x+b.x,y,z+b.z,(kind==='petals'?.059:isBamboo?.092:.075)*b.scale,b.color,kind==='petals',isBamboo)
        }
      }
    }
    for(const p of city.particles){
      if(p.kind!=='birds'&&p.kind!=='fish')add(p.kind,p.pos,p.size,p.count,p.pos[2]>91&&p.pos[0]>-62&&p.pos[0]<99)
    }
    // Keep authored petals and leaves. Fill only otherwise empty groves.
    const trees=this.sources.filter(s=>s.kind==='leaves'||s.kind==='petals')
    const bugs=this.sources.filter(s=>s.kind==='firefly')
    for(const b of city.space.all){
      if(b.feature!=='tree'||b.radius===0||Math.abs(b.x)>232||Math.abs(b.z)>202)continue
      const h=b.top-b.bottom
      if(h<2||h>16)continue
      const isBamboo=Math.abs(b.radius-.44)<.0001
      if(!trees.some(s=>(s.x-b.x)**2+(s.z-b.z)**2<max(s.r,6)**2)){
        add('leaves',[b.x,b.top,b.z],min(4.6,h*.58),isBamboo?6:4,isBamboo)
        trees.push(this.sources[this.sources.length-1])
      }
      if(!bugs.some(s=>(s.x-b.x)**2+(s.z-b.z)**2<13**2)){
        add('firefly',[b.x,b.bottom+.86,b.z],5,10)
        bugs.push(this.sources[this.sources.length-1])
      }
    }
    for(const [x,z]of [[-14,-14],[14,14],[-18,13],[14,-19],[-55,14],[64,17],[9,84],[-64,31],[-106,79],[52,78],[76,6]]){
      add('firefly',[x,WATER+.64,z],4.2,7)
    }
    if(city.indoorVapour)for(const p of city.indoorVapour)add('steam',p.pos,p.size,p.count)
  }
  clear(){
    this.contacts.clear()
    this.weather.clear()
    this.wake=this.foam=this.sprayTime=0;this.foot=1;this.dipping=false
    this.index=0
    for(const particle of this.pool)particle.life=0
  }
  private emit(kind:number,x:number,y:number,z:number,vx:number,vy:number,vz:number,gravity:number,w:number,life:number,color:number,alpha:number,angle=0){
    const b=this.pool[this.index++%particleLimit]
    b.kind=kind;b.x=x;b.y=y;b.z=z;b.vx=vx;b.vy=vy;b.vz=vz;b.gravity=gravity
    b.w=w;b.life=life;b.color=color;b.alpha=alpha;b.age=0;b.angle=angle
  }
  private splash(x:number,z:number,power:number,n:number,spread:number){
    const rand=this.rng
    this.city.studio.splash(x,z,power)
    this.emit(FX.ring,x,WATER+.014,z,0,0,0,0,.27+spread+.19*power,.34+.22*power,0xf4fffd,.66,rand()*TAU)
    for(let j=0;j<n;j++){
      const a=TAU*(j+rand())/n,d=spread*(.34+rand()*.74),v=(.54+rand()*1.58)*(.48+.66*power)
      const vx=v*cos(a),vz=v*sin(a),vy=(.81+rand()*2.37)*(.47+power*.83)
      const w=(.009+rand()**2*.025)*(.62+.55*power)
      this.emit(FX.drop,x+d*cos(a),WATER+.03,z+d*sin(a),vx,vy,vz,10,w,vy*.20+.018,
        j%3===0?0x9febef:0xf1fffc,.94)
      if(j%3===0)this.emit(FX.haze,x+d*cos(a),WATER+.054,z,vx*.45,vy*.28,vz*.45,3.7,.118*power,.31,0xc9fffa,.43)
      if(j%5===0)this.emit(FX.foam,x+d*cos(a),WATER+.027,z,vx*.37,0,vz*.37,0,.21*power,.42,0xe5ffff,.75,a)
      if(j%8===0)this.emit(FX.glint,x+d*cos(a),WATER+.021,z,vx,.86*vy,vz,11,.042,.27,0xfffff4,.96)
    }
  }
  private dust(x:number,y:number,z:number,power:number,n:number,sub:string,back:number,wet=this.city.studio.u.wetness.value){
    const rand=this.rng,grass=sub==='grass',sand=sub==='sand'
    const dry=1-smooth(.04,.67,wet)
    if(sub==='carpet'||sub==='metal'||!grass&&!dry||clearance(this.city,x,y,z)<=0)return
    for(let j=0;j<n;j++){
      const a=TAU*(j+rand())/n,d=.018+rand()*.081,v=(.32+rand())*(.37+power)
      const vx=cos(a)*v-sin(back)*.37,vz=sin(a)*v-cos(back)*.37
      if(grass&&j%2===0){
        this.emit(FX.leaf,x+d*cos(a),y+.055,z+d*sin(a),vx,.69+rand()*1.37,vz,6.6,.043,.41,
          j%4===0?0xc3ce67:0x77984f,.87)
      }else if(dry>.01){
        const w=(.063+.057*rand())*(.47+power)
        this.emit(FX.haze,x+d*cos(a),y+.051,z+d*sin(a),vx*.78,.18+rand()*.42,vz*.78,.43,
          w,.24+rand()*.25,sand?0xf5d5a1:grass?0xcbd58c:0xffefd4,dry*(sand?.56:.31)*(.45+power))
      }
    }
  }
  private wade(x:number,y:number,z:number,yaw:number,run:number){
    if(y>WATER+.035){this.contacts.puddle(x,y,z,yaw,run);return}
    const {studio,space}=this.city
    const s=sin(yaw),c=cos(yaw),depth=this.moving?.motion.wading??sat((WATER-y-.025)/.895)
    let side=this.foot
    const step=.129+.079*run
    let a=x+c*side*.094+s*step,b=z-s*side*.094+c*step
    if(studio.u.stance?.value){
      const l=studio.u.soleL.value,r=studio.u.soleR.value
      const p=(l.x-r.x)*s+(l.z-r.z)*c>0?l:r
      const dx=p.x-x,dz=p.z-z
      if(dx*dx+dz*dz<.36&&dx*s+dz*c>0&&Math.abs(p.y-y)<.45){
        side=dx*c-dz*s>0?1:-1
        a=p.x+s*.022;b=p.z+c*.022
      }
    }
    // At knee height the water intersects the shin closer to the body.
    // A step leaving the bank must not throw water onto the upper deck.
    a+=(x-a)*depth*.59;b+=(z-b)*depth*.59
    if(space.ground(a,b,WATER+.36,undefined,false).height>=WATER){a=x;b=z}
    const lift=.17+.4*run+.27*depth
    this.contacts.soak()
    this.splash(a,b,lift,Math.round(3+8*lift),.063+.082*depth)
    if(depth<.079&&run<.33)return
    // Two foamy lobes part either side of the leg, with the stronger
    // outward wake on the landing foot. They merge as the leg leaves.
    for(let j=-1;j<=1;j+=2){
      const sidePush=j*(j===side?.64:.41)*lift,back=.17+.43*run
      const vx=c*sidePush-s*back,vz=-s*sidePush-c*back
      this.emit(FX.foam,a+c*j*.074,WATER+.019,b-s*j*.074,vx,0,vz,0,.06+.061*lift,
        .29+.31*depth,0xd9faf6,.26+.45*lift,-yaw+j*.48)
    }
  }
  cue(name:string,p?:T.Vector3,value=1){
    const at=p??this.moving?.pos
    if(!at)return
    const {x,y,z}=at,amt=sat(value),yaw=this.moving?.yaw??0
    if(name==='horn'||name==='boatHorn'||name==='cycleBell'){
      this.wildlife.alarm(at,name==='cycleBell'?8:6+12*amt)
    }else if(name==='pole:off'){
      if(this.city.studio.camera.position.distanceToSquared(at)>32**2)return
      for(let j=0;j<6+7*amt;j++){
        const a=this.rng()*TAU,v=.5+this.rng()*2.5
        this.emit(FX.glint,x,y+.09,z,cos(a)*v,.8+this.rng()*2.6,sin(a)*v,12,
          .027+.04*this.rng(),.148+.17*this.rng(),j%3?0xffd897:0xe7ffff,.97)
      }
    }else if(name==='splash'){
      this.splash(x,z,.47+amt*.95,Math.round(10+24*amt),.37)
      this.wildlife.alarm(at,5)
    }else if(name==='swim'){
      this.contacts.soak()
      this.splash(x,z,.24+amt*.31,5,.11)
    }else if(name.startsWith('step:')||name==='water'){
      this.foot=-this.foot
      const run=sat(value/6)
      const sub=name==='water'?name:name.slice(5)
      if(sub==='water')this.wade(x,y,z,yaw,run)
      else this.contacts.foot(x,y,z,yaw,this.foot,run,'step')
    }else if(name==='jump'||name==='land'||name==='spring'){
      if(y<WATER+.025){this.contacts.soak();this.splash(x,z,.38,7,.12);return}
      const power=name==='land'?.34+amt*.67:.54
      for(const side of [-1,1])this.contacts.foot(x,y,z,yaw,side,power,name==='land'?'land':'jump')
      if(name==='land'&&amt>.55)this.wildlife.alarm(at,3+amt*2)
    }else if(name==='skid'||name==='brake'){
      this.contacts.brake(x,z,amt)
    }else if(name==='hullContact'){
      this.splash(x,z,.26+amt*.39,9,.24)
    }else if(name==='streetContact'||name==='cycleContact'){
      this.wildlife.alarm(at,4+amt*5)
      this.dust(x,y+.05,z,.39+.55*amt,Math.round(3+amt*6),'road',yaw)
    }else if(name==='bump'||name==='fender'||name==='scrape'||name==='suspension'){
      this.wildlife.alarm(at,6)
      this.dust(x,y+.1,z,amt,6,'road',yaw)
    }else if(name==='bell'){
      this.wildlife.alarm(at,12)
      for(let j=0;j<7;j++){
        const a=TAU*j/7
        this.emit(FX.glint,x,y+.38,z,cos(a)*.59,.43+this.rng()*.78,sin(a)*.59,.41,.061,.72,0xffdd85,.93)
      }
    }
  }
  private trails(dt:number,person:Person){
    this.wake-=dt
    this.foam-=dt
    const {motion:m,pos:p}=person,state=m.state,speed=hypot(person.vel.x,person.vel.z)
    // Ski and board use cycling / crouch poses. Their hull still displaces
    // water, but the board must leave a gap in its wake while jumping.
    const jet=m.model==='jetski',surf=m.model==='surf',row=m.model==='row'
    const boat=!m.transfer&&(state==='boat'||jet||surf&&p.y<WATER+.33)
    if(!row||!boat)this.dipping=false
    if(state==='swim'||boat){
      const a=person.yaw,v=max(speed,m.speed),amount=sat(v/(jet?13:surf?9:boat?6:2.9))
      if(boat&&row){
        const stroke=m.oar??0,effort=m.effort??0,dip=cos(stroke)*effort<-.27
        if(dip&&!this.dipping)for(let side=-1;side<=1;side+=2){
          // Oarlock and blade measured from the seat, at the entry phase.
          const yaw=side*(.36*sin(stroke)*effort-.072)-(m.steering??0)*.101
          const x=side*(.576+.844*cos(yaw)),z=.393-side*.844*sin(yaw)
          this.splash(p.x+cos(a)*x+sin(a)*z,p.z-sin(a)*x+cos(a)*z,.31,3,.064)
        }
        this.dipping=dip
      }
      if(boat&&v>.41){
        const s=sin(a),c=cos(a),sign=person.vel.x*s+person.vel.z*c<0?-1:1
        const stern=sign===1?surf?-.91:jet||row?-1.18:-1.49:jet?1.41:row?1.67:2.01
        const beam=surf?.228:jet?.363:row?.458:.54
        for(let side=-1;side<=1;side+=2){
          const x=p.x+stern*s+beam*side*c,z=p.z+stern*c-beam*side*s
          if(this.wake<=0&&!row)this.splash(x,z,amount*(jet?.77:.46),jet?7:4,.12)
          if(this.foam<=0){
            const bank=1+side*clamp((m.tilt??0)*1.47,-.53,.53)
            const scatter=(.28+amount*(.78+this.rng()*.3))*bank
            const dx=side*c*scatter-sign*s*.41,dz=-side*s*scatter-sign*c*.41
            this.emit(FX.foam,x,WATER+.029,z,dx,0,dz,0,.088+beam*.09+amount*(.15+this.rng()*.08),.5+amount*(row?.66:1.53),
              0xd9fffd,(.25+amount*.41)*min(1.3,bank),-a+side*sign*(.17+this.rng()*.22))
            const nose=sign===1?surf?.57:jet?.77:1.22:-.99
            this.emit(FX.foam,p.x+nose*s+beam*side*c,WATER+.027,p.z+nose*c-beam*side*s,
              dx*.65,0,dz*.65,0,.09+amount*.086,.45,0xf4fffd,amount*.87,-a+side*sign*.43)
            if(jet&&amount>.48){
              this.emit(FX.haze,x,WATER+.079,z,dx-3*s,amount*1.5,dz-3*c,3.2,.178,.51,0xf2ffff,.44*amount)
            }
          }
        }
        if(this.foam<=0){
          if(!row&&!surf&&sign>0&&amount>.26){
            const wobble=(this.rng()-.5)*.12
            this.emit(FX.foam,p.x+stern*s+c*wobble,WATER+.023,p.z+stern*c-s*wobble,-s,0,-c,0,
              .31,.75,0xc1ecf2,.49*amount,-a)
          }
          this.foam=min(.16,(jet?.46:.33)/v)
        }
        if(this.wake<=0)this.wake=.23
      }else if(!boat&&this.wake<=0){
        this.wake=v>.28?.23:.93
        this.city.studio.splash(p.x-.19*sin(a),p.z-.19*cos(a),.21+amount*.16)
      }
    }else{
      this.foam=0
      this.wake=0
    }
  }
  private wash(dt:number){
    const {studio,space}=this.city,u=studio.u,r=u.rotorWind?.value
    if(!r||r.w<.045||(this.sprayTime-=dt)>0)return
    this.sprayTime=.06
    // Irregular outward-moving patches avoid painting a circle under the aircraft.
    for(let i=0;i<3;i++){
      const a=this.rng()*TAU,s=sin(a),c=cos(a),d=.64+this.rng()*2.29
      const x=r.x+s*d,z=r.z+c*d
      const y=max(WATER,space.ground(x,z,r.y+.4,undefined,false).height)
      if(Math.abs(y-r.y)>.45||clearance(this.city,x,y,z)<.32)continue
      const lake=y===WATER,wet=lake||u.cover.value>.23
      const speed=1.8+2.9*r.w,vx=(s-.31*c)*speed,vz=(c+.31*s)*speed
      const alpha=lake?.32:wet?.29:.119*(1-u.wetness.value)
      this.emit(FX.haze,x,y+.1,z,vx,.46+r.w*.62,vz,.69,.24+.22*this.rng(),.64,
        wet?0xe1f7ff:0xecd9bd,alpha*r.w)
      if(lake)this.emit(FX.foam,x,y+.018,z,vx,0,vz,0,.31,.53,0xd7ffff,.62*r.w,-a)
    }
  }
  private particles(dt:number){
    const fx=this.fx
    for(const b of this.pool){
      if(b.age>=b.life)continue
      b.age+=dt
      const t=b.age,u=t/b.life
      if(u>=1)continue
      const x=b.x+b.vx*t,y=b.y+b.vy*t-b.gravity*t*t*.5,z=b.z+b.vz*t
      if((b.kind===FX.drop||b.kind===FX.haze||b.kind===FX.leaf)&&clearance(this.city,x,y,z)<b.w)continue
      if(b.kind===FX.drop){
        const vy=b.vy-b.gravity*t
        const angle=fx.angle(b.vx,vy,b.vz)
        if(y>=WATER)fx.add(b.kind,x,y,z,b.w,b.w*(1.2+Math.abs(vy)*.36),angle,b.color,b.alpha*(1-smooth(.82,1,u)))
      }else if(b.kind===FX.foam){
        const w=b.w*(.76+u)
        fx.add(b.kind,x,y,z,w,w*2.27,b.angle,b.color,b.alpha*(1-u*u))
      }else if(b.kind===FX.landing){
        const w=b.w*(.21+1.19*(1-(1-u)**2))
        fx.add(b.kind,x,y,z,w,w,b.angle,b.color,b.alpha*(1-smooth(.26,1,u)))
      }else if(b.kind===FX.ring){
        const w=b.w*(.4+u)
        fx.add(b.kind,x,y,z,w,w,b.angle+u*.14,b.color,b.alpha*(1-u*u))
      }else if(b.kind===FX.leaf){
        fx.add(b.kind,x,y,z,b.w*.51,b.w,t*11+b.vz,b.color,b.alpha*(1-u*u))
      }else if(b.kind===FX.glint){
        const w=b.w*sin(u*Math.PI)
        fx.add(b.kind,x,y,z,w,w*1.4,u*.78,b.color,b.alpha*(1-u*u))
      }else{
        const w=b.w*(.53+u*1.29)
        fx.add(b.kind,x,y,z,w*1.26,w,t+b.vx,b.color,b.alpha*(1-smooth(.0,1,u)))
      }
    }
  }
  private ambient(t:number,eye=this.city.studio.camera.position){
    const {u,quality}=this.city.studio
    const evening=sat(u.night.value+.45*u.dusk.value)*(1-.96*u.rain.value)
    const breeze=u.breeze.value,strength=u.windStrength.value
    const density=quality===0?.62:1
    for(const e of this.sources){
      const {kind,x,y,z,r,seeds}=e
      if(kind==='firefly'&&evening<.02)continue
      const d2=(x-eye.x)**2+(y-eye.y)**2+(z-eye.z)**2
      const far=(quality===0?21:32)+r
      if(d2>=far*far)continue
      const fade=1-smooth(far*.64,far,Math.sqrt(d2))
      const count=Math.ceil(seeds.length*density)
      const gust=sin(x*.217-z*.114-breeze*.864)
      const wind=e.indoor?.13*sin(x*.63+t*.58):sin(.49*x+.32*z-breeze*2+.19*gust)*(.62+1.31*strength)
      if(kind==='fountain'){
        for(let j=0;j<6;j++){
          const a=TAU*j/6,dx=.52*r*sin(a),dz=.52*r*cos(a)
          for(let k=0;k<12;k++){
            const u=k/12,du=1/12
            const h=2.92*r*u*(1-u),dy=2.92*r*du*(1-2*u-du)
            this.fx.stream(x+u*dx,y+h,z+u*dz,dx*du,dy,dz*du,
              r*(.022-.011*u),fade*(.65+.16*cos(k-t*5.)))
          }
          const w=(.09+.17*fraction(t*1.15+j*.37))*r
          this.fx.add(FX.ring,x+dx,y+.018,z+dz,w,w,a,0xeaffff,.46*fade)
        }
      }
      for(let j=0;j<count;j++){
        const b=seeds[j],time=t*b.rate,phase=b.phase*TAU
        if(kind==='firefly'){
          const flash=.5+.5*sin(time*2.36+phase*4.7+.39*sin(t))
          const a=fade*evening*(.18+.82*flash*flash)
          const w=.151*b.scale*(.83+.46*flash)
          const xx=x+b.x+.72*sin(.68*time+phase),yy=y+.31*sin(time*.81+phase)+.35*b.phase
          const zz=z+b.z+.62*cos(.62*time+phase)
          const air=e.nearWalls?smooth(w,w+.39,clearance(this.city,xx,yy,zz)):1
          this.fx.add(FX.glow,xx,yy,zz,w,w,0,b.color,a*air)
        }else if(kind==='leaves'||kind==='petals'){
          const u=fraction(time*.72/max(1.4,e.drop)+b.phase)
          const pink=kind==='petals',sway=sin(phase+time*2.04)
          const w=(pink?.058:e.bamboo?.095:.071)*b.scale
          const shift=u*e.drop*(.37+.72*strength)+.36*sway+.16*wind
          const xx=x+b.x+shift,zz=z+b.z+shift*(.35+.08*gust)+.5*cos(phase+time*1.8)
          const angle=phase+time*(.76+b.phase)+sway*.64+.38*wind
          const stretch=(.27+.73*Math.abs(sin(angle*1.5)))*(pink?.78:e.bamboo?.28:.48)
          const yy=y-u*e.drop+.073*sin(phase+time*4)
          const air=e.nearWalls?smooth(w,w+.32,clearance(this.city,xx,yy,zz)):1
          this.fx.add(pink?FX.petal:FX.leaf,xx,max(yy,WATER+.04),zz,w*stretch,w,angle,b.color,
            .95*fade*smooth(0,.11,u)*(1-smooth(.84,1,u))*air)
        }else if(kind==='steam'){
          const u=fraction(time/(1.37+r*.43)+b.phase),a=sin(u*Math.PI)*fade
          const draft=e.indoor?.054+.31*wind:.12+.47*strength+.12*wind
          const dx=(.134*sin(t*1.62+u*6+phase)*u+draft*u*u)*r+b.x*(e.indoor?.086:.14)
          const w=(.091+.21*u)*r*b.scale
          const xx=x+dx,yy=y+u*r,zz=z+b.z*(e.indoor?.071:.121)+.066*r*cos(time+u*3)
          const boundary=e.nearWalls?(e.indoor?-1:1)*clearance(this.city,xx,yy,zz,3):3
          const air=smooth(w*.38,w*1.34+.021,boundary)
          this.fx.add(e.indoor?FX.kettle:FX.steam,xx,yy,zz,w,w*1.68,wind*.24,
            0xfff9e8,a*air*(e.indoor?.38:.31))
        }else if(kind==='mist'){
          const u=fraction(time*.21+b.phase),w=(.24+.27*u)*r*b.scale
          const xx=x+b.x+r*u*.6,yy=y+r*u*.37,zz=z+b.z+r*.1*cos(time)
          const air=e.nearWalls?smooth(0,w*1.56,clearance(this.city,xx,yy,zz,w*1.56)):1
          this.fx.add(FX.haze,xx,yy,zz,w*1.46*air,w*air,phase,0xdaf7ff,fade*.23*air*sin(u*Math.PI))
        }else if(kind==='spray'||kind==='fountain'){
          const jet=kind==='fountain'
          const u=fraction(t*Math.sqrt(1.22/r)*(jet?1:b.rate)+b.phase)
          const a=jet?TAU*(j%6)/6:phase,rise=jet?r*.73:r*(.28+.41*b.scale)
          const v=r*(jet?.52:.68*b.scale),d=v*u
          const xx=x+d*sin(a),yy=y+4*rise*u*(1-u),zz=z+d*cos(a)
          const w=clamp(r*.012,.012,.055)*b.scale
          const angle=this.fx.angle(v*sin(a),4*rise*(1-2*u),v*cos(a))
          this.fx.add(FX.drop,xx,yy,zz,w,w*(jet?2.7:1.65),angle,0xcaf7ff,fade*.83)
          if(j%5===0){
            const s=clamp(r*.12,.086,.47)*(.58+u)
            this.fx.add(FX.haze,x+v*sin(a),y+.08,z+v*cos(a),s*1.5,s,0,0xebffff,fade*.38*sin(u*Math.PI))
          }
        }
      }
    }
  }
  // In a linked venue only the external view can see the street effects.
  // Use its full, uncropped frustum for culling before the door pass. The
  // simulation still advances exactly once, even if the camera straddles it.
  private streetEye(door?:DoorView){
    const cam=this.city.studio.camera
    if(!door||door.fraction<=.0001||cam.position.y<=85)return cam
    const proxy=this.street??=new T.PerspectiveCamera()
    const m=doorMatrix(door.room,door.outside,this.through)
    proxy.position.copy(cam.position).applyMatrix4(m)
    proxy.quaternion.setFromRotationMatrix(m).multiply(cam.quaternion)
    proxy.projectionMatrix.copy(cam.projectionMatrix)
    return proxy
  }
  update(dt:number,t:number,person:Person,cars:DriverView[],door?:DoorView){
    this.moving=person
    const step=clamp(dt,0,.1),camera=this.streetEye(door)
    this.fx.begin(camera)
    if(step>0){this.trails(step,person);this.wash(step)}
    this.contacts.update(step,person,cars)
    this.wildlife.update(step,t,person,cars,camera)
    this.particles(step)
    this.weather.update(step,t,person,cars,camera.position)
    this.ambient(t,camera.position)
    this.fx.finish()
  }
}
