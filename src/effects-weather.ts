import type {City} from './city'
import type {Vector3} from 'three'
import type {DriverView,Person} from './contracts'
import type {Body} from './space'
import {WATER} from './render'
import {abs,cos,hypot,max,min,random,sat,sin,smooth,TAU} from './math'
import {deck,exposed,shelter} from './climate-surfaces'
import {clearance} from './room-boundary'
import {gustAt} from './climate-presets'
import {FX,type Stamps} from './effects-batch'

type Drain={x:number,y:number,z:number,bottom:number,drop:number,phase:number,rate:number}
type Roof={body:Body,phase:number,drains?:Drain[]}
type Fallen={
  x:number,y:number,z:number,w:number,shade:number,angle:number,pink:boolean,narrow:boolean
  moving:number,vx:number,vz:number,turn:number,delay:number
}
type Bank={x:number,y:number,z:number,seed:number,width:number}
const weatherRange=22
const fraction=(x:number)=>x-Math.floor(x)
const fallTime=.81

// Secondary effects stay tied to the authored roof lips, tree families and
// shoreline. The camera only selects which ones to draw.
export class WeatherDetails{
  private roofs:Roof[]=[]
  private litter:Fallen[]=[]
  private banks:Bank[]=[]
  private rng=random(48209)
  constructor(private city:City,private fx:Stamps){
    for(const body of city.space.all){
      if(body.feature!=='roof'||body.surface!=='tile'||body.radius||body.poly||!body.cap)continue
      this.roofs.push({body,phase:this.rng()})
    }
    // Scatter along low, unobstructed water instead of sending clouds
    // through doorways and the floors of multi-storey buildings.
    for(let i=-19;i<=19;i++)for(let j=-15;j<=15;j++){
      const x=(i+this.rng()-.5)*12,z=(j+this.rng()-.5)*12
      const top=city.space.ground(x,z,1e3,undefined,false)
      if(top.height>=WATER-.25||shelter(city,x,z,WATER)>WATER)continue
      this.banks.push({x,y:WATER+.61+this.rng()*.68,z,seed:this.rng()*TAU,width:4+3.5*this.rng()})
    }
  }
  scatter(x:number,y:number,z:number,w:number,tint:number,pink:boolean,narrow:boolean){
    const hit=this.city.space.ground(x,z,y-.09,undefined,false)
    const b=hit.body
    if(!b||hit.height<=WATER+.05||b.tread||b.cap||b.feature!=='ground'&&b.feature!=='platform')return
    if(!exposed(this.city,x,z,hit.height))return
    this.litter.push({x,y:hit.height+(b.surface==='wood'?.036:.022),z,w,shade:tint,pink,narrow,
      angle:this.rng()*TAU,moving:0,vx:0,vz:0,turn:0,delay:0})
  }
  clear(){
    for(const f of this.litter)f.moving=f.delay=0
  }
  private outlets(roof:Roof){
    const b=roof.body,drains:Drain[]=[]
    const rng=random(Math.round(roof.phase*245471))
    for(let edge=0;edge<4;edge++){
      const transverse=edge%2===0
      const sign=edge<2?1:-1
      const length=transverse?b.hw:b.hd
      const count=max(1,Math.floor(length*1.4))
      for(let j=0;j<count;j++){
        const u=length*(2*(j+.18+.64*rng())/count-1)
        // Offset to just outside the fascia, in the local roof frame.
        const a=transverse?u:sign*(b.hw+.132),d=transverse?sign*(b.hd+.132):u
        const x=b.x+b.c*a+b.s*d,z=b.z-b.s*a+b.c*d
        const y=b.height(x,z)-.152
        // Opening a venue attaches a second floor at the same street XZ.
        // It cannot cover a spout cached for the whole life of a district.
        const hit=this.city.space.ground(x,z,85,undefined,false)
        const bottom=max(WATER,hit.body?deck(hit.body,hit.height):hit.height)
        if(bottom>y-.89||y-bottom>16||shelter(this.city,x,z,bottom)>bottom+.05)continue
        const drop=Math.sqrt((y-bottom)/4.905)
        drains.push({x,y,z,bottom,drop,phase:rng(),rate:1/(drop+.36+1.39*rng())})
      }
    }
    return drains
  }
  private runoff(t:number,p:Vector3){
    const {u}=this.city.studio
    const flow=max(u.rain.value,.29*smooth(.5,.96,u.wetness.value))
    if(flow<.01)return
    for(const roof of this.roofs){
      const b=roof.body
      if(!b.active||abs(b.x-p.x)>b.ex+weatherRange||abs(b.z-p.z)>b.ez+weatherRange)continue
      for(const d of roof.drains??=this.outlets(roof)){
        const {x,y,z,drop,phase,bottom}=d
        const r=(p.x-x)**2+(p.z-z)**2
        if(r>weatherRange**2)continue
        const a=(1-smooth(.42,1,r/weatherRange**2))*smooth(phase*.72,phase*.72+.24,flow)
        if(a<.012)continue
        const age=fraction(t*d.rate+phase)/d.rate
        const size=.011+.008*phase
        if(age<drop){
          const k=age/drop,dx=.059*u.windStrength.value*k*k
          const h=y-4.905*age*age
          this.fx.add(FX.drop,x+dx,h,z+.36*dx,size,size*(1.28+3*k),0,0xc8eafd,.79*a)
          if(phase<.42&&age>.079)
            this.fx.add(FX.drop,x+dx,y-4.905*(age-.079)**2,z+.36*dx,.009,.017,0,0xe2fbff,.57*a)
        }else if(age<drop+.32){
          const k=(age-drop)/.32,w=.04+.148*k
          this.fx.add(FX.ring,x,bottom+.024,z,w,w,phase*TAU,0xdff8ff,.59*a*(1-k))
          for(let j=0;j<3;j++){
            const q=TAU*(phase+j/3),r=k*.12
            this.fx.add(FX.drop,x+cos(q)*r,bottom+.023+.36*k*(1-k),z+sin(q)*r,
              .012,.019,q,0xd2f7ff,a*(1-k))
          }
        }else{
          const size=.015*smooth(.07,.0,1/d.rate-age)
          if(size>.002)this.fx.add(FX.drop,x,y,z,size,size*1.3,0,0xd9f4ff,.61*a)
        }
      }
    }
  }
  private skim(t:number,p:Vector3){
    const {u}=this.city.studio
    const strength=smooth(.1,.89,u.mist.value)
    if(strength<.01)return
    for(const bank of this.banks){
      const {x,y,z,width,seed}=bank
      const d=(x-p.x)**2+(z-p.z)**2+(y-p.y)**2
      if(d>68**2||d<7**2)continue
      const k=smooth(7**2,15**2,d)*(1-smooth(41**2,68**2,d))
      const wave=sin(seed+.177*t)
      const dx=1.52*sin(seed+t*.19)+.53*sin(seed+.32*t)
      const px=x+dx,py=y+.19*wave,pz=z+.47*dx
      const size=min(width,clearance(this.city,px,py,pz,width*1.1)*.91)
      if(size<.12)continue
      this.fx.add(FX.mist,px,py,pz,size,size*(.23+.04*wave),
        .037*wave,0xd7edf5,k*strength*(.31+.092*wave)*min(1,size/width))
    }
  }
  private stir(f:Fallen,x:number,z:number,yaw:number,speed:number,car:boolean){
    const dx=f.x-x,dz=f.z-z
    const s=sin(yaw),c=cos(yaw),side=dx*c-dz*s,along=dx*s+dz*c
    if(abs(side)>(car?1.56:.52)||abs(along)>(car?1.82:.42))return
    const force=(1-.57*this.city.studio.u.wetness.value)*sat(abs(speed)/(car?15:4))
    const angle=(side<0?-1:1)*(.63+this.rng()*.68)
    const radius=(car?1.6:.74)*force
    const turn=speed<0?yaw+Math.PI-angle:yaw+angle
    const vx=sin(turn)*radius,vz=cos(turn)*radius
    // A leaf can only settle on the same level on the other side of the
    // gust. At curbs and stairs keep the flutter close to its starting point.
    const floor=this.city.space.ground(f.x+vx,f.z+vz,f.y+.47,undefined,false)
    const allowed=abs(floor.height-f.y)<.05&&!this.city.space.obstacle(f.x+vx,f.y,f.z+vz,.04,.37)&&
      exposed(this.city,f.x+vx,f.z+vz,floor.height)
    f.vx=allowed?vx:0;f.vz=allowed?vz:0
    f.turn=angle*(2+4*force)
    f.moving=fallTime;f.delay=1.2+this.rng()
  }
  update(dt:number,t:number,person:Person,cars:DriverView[],eye=this.city.studio.camera.position){
    if(eye.y>85)return
    this.runoff(t,eye)
    this.skim(t,eye)
    const {u}=this.city.studio
    const p=person.pos
    const speed=hypot(person.vel.x,person.vel.z)
    const drift=u.windStrength.value*(1-.72*u.wetness.value)
    const gust=drift>.59?gustAt(drift,t):0
    const opacity=.94*(1-.84*u.cover.value)
    for(const f of this.litter){
      const d2=(f.x-eye.x)**2+(f.z-eye.z)**2+(f.y-eye.y)**2
      if(f.moving>0&&dt>0){
        f.moving=max(0,f.moving-dt)
        if(!f.moving){f.x+=f.vx;f.z+=f.vz;f.angle+=f.turn}
      }
      f.delay=max(0,f.delay-dt)
      if(d2>weatherRange**2)continue
      if(dt>0&&f.delay===0){
        if(speed>.84&&abs(f.y-p.y)<.31&&person.motion.state!=='drive')this.stir(f,p.x,p.z,person.yaw,speed,false)
        if(!f.moving)for(const car of cars){
          if(car.kind==='boat'||car.body?.active===false||abs(car.speed)<2.9||abs(car.pos.y-f.y)>.34||abs(car.pos.x-f.x)>2.6||abs(car.pos.z-f.z)>2.6)continue
          this.stir(f,car.pos.x,car.pos.z,car.yaw,car.speed,car.kind!=='cycle')
          if(f.moving)break
        }
        // Loose leaves roll downwind in groups, only along the visible,
        // unobstructed verge. A leaf wedged at a curb still flips in place.
        if(!f.moving&&gust>.59&&this.rng()<dt*2.83*(gust-.59)){
          const dx=(.45+this.rng()*1.16)*gust,dz=dx*(.08+.53*this.rng())
          const end=this.city.space.ground(f.x+dx,f.z+dz,f.y+.16,undefined,false)
          const clear=abs(end.height-f.y)<.056&&
            !this.city.space.obstacle(f.x+dx*.5,f.y,f.z+dz*.5,.09,.41)&&
            !this.city.space.obstacle(f.x+dx,f.y,f.z+dz,.09,.41)&&exposed(this.city,f.x+dx,f.z+dz,f.y)
          f.vx=clear?dx:0;f.vz=clear?dz:0
          f.turn=(3.4+this.rng()*4)*gust
          f.moving=fallTime;f.delay=1.7+this.rng()*2.4
        }
      }
      const alpha=opacity*(1-smooth(.28,1,d2/weatherRange**2))
      const w=f.w,breadth=w*(f.pink?.79:f.narrow?.29:.49)
      if(f.moving>0){
        const q=1-f.moving/fallTime,k=1-(1-q)**2,spin=f.angle+q*f.turn
        const lift=(.1+.076*abs(f.turn))*4*q*(1-q)
        this.fx.add(f.pink?FX.petal:FX.leaf,f.x+k*f.vx,f.y+lift,f.z+k*f.vz,
          breadth*(.26+.74*abs(sin(spin))),w,spin,f.shade,alpha)
      }else{
        const tip=sin(t*2.3+f.angle+f.x*.29+f.z*.17)*u.windStrength.value
        this.fx.add(f.pink?FX.groundPetal:FX.groundLeaf,f.x,f.y+.006*tip,f.z,breadth,w,
          f.angle+.089*tip,f.shade,alpha)
      }
    }
  }
}
