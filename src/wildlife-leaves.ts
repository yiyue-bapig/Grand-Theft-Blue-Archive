import {type Vector3,type Group} from 'three'
import type {City} from './city'
import type {Course} from './challenges'
import type {DriverView} from './contracts'
import type {Build} from './geometry'
import {compact,lite} from './build-mode'
import {abs,clamp,cos,hypot,max,min,random,sin,smooth,TAU,vec,type Pt} from './math'
import {Batch,form,surface} from './wildlife-paint'
import {verges,type Verge} from './wildlife-sites'
import {clearance} from './room-boundary'

// Folded ginkgo fans and cupped blossom petals keep their silhouettes as
// they turn edge-on. Relief and vein colour are in the vertex data.
function fan(g:Build){
  const leaf=(u:number,v:number):Pt=>{
    const a=u*1.04,r=(.066+.005*cos(u*24)-.011*max(0,1-abs(u)*8))*v
    return [sin(a)*r,.002+v*(.002+.005*abs(u)+.002*sin(19*u)),cos(a)*r-.024]
  }
  for(let i=0;i<10;i++)g.tri([0,.002,-.024],leaf(i/5-1,1),leaf((i+1)/5-1,1),i%2?0xfff9eb:0xe4d6b9)
  g.tube([0,.002,-.022],[.004,.005,-.057],.0021,.0012,0xb7845d,3,0,false)
}
function blossom(g:Build){
  const ridge=(u:number,v:number):Pt=>[
    .024*u*(.22+.78*sin(2.37*v)),.0014+.006*u*u+.004*v*v,
    -.026+.06*v-.007*(1-abs(u))*v**5-.005*u*u*v]
  for(let i=0;i<4;i++)for(let j=0;j<3;j++){
    const u=i*.5-1,v=(i+1)*.5-1,a=j/3,b=a+1/3
    g.quad(ridge(u,a),ridge(u,b),ridge(v,b),ridge(v,a),j?i%3?0xffeef4:0xfffdf9:0xf4b9a5)
  }
}
type Piece={p:Vector3,yaw:number,size:number,color:number,floor:number,wait:number,
  life:number,spin:number,vx:number,vy:number,vz:number,phase:number}
type Deposit=Verge&{pieces:Piece[],road:boolean,active:boolean}
const amber=[0xf8bd54,0xdf8d39,0xffdb73,0xbd793c,0xd7c15c]
const peach=[0xffa8ac,0xffd8cf,0xff9eba,0xffe8e0,0xffbfc0]

function level(city:City,site:Deposit,x:number,z:number){
  const {body,height}=city.space.ground(x,z,site.at.y+.126,undefined,false)
  if(!body||abs(height-site.at.y)>.096||body.feature!=='ground'||city.space.obstacle(x,height+.074,z,.057,.51)||
    clearance(city,x,height,z)<.086)return
  if(site.road){
    // End a skid on the asphalt before the stone lip of the sidewalk.
    if(body.surface!=='road'||!body.contains(x,z,-.295))return
    return height+.006
  }
  if(body.surface==='road')return
  return height+(body.solid&&body.surface==='paving'?.019:.006)
}

export class Drift {
  private readonly sites:Deposit[]=[]
  private readonly batch:Batch[]
  private readonly radius=compact?24:lite?29:34
  private readonly rng=random(184712)
  constructor(private city:City,parent:Group,courses?:readonly Course[]){
    const rng=this.rng,counts=[0,0]
    for(const verge of verges(city,courses)){
      const {at,dx,dz,petals}=verge,colors=petals?peach:amber
      const road=city.space.ground(at.x,at.z,at.y+.05,undefined,false).body?.surface==='road'
      const site:Deposit={...verge,road,pieces:[],active:false}
      for(let i=0;i<(compact?6:lite?8:11);i++){
        const along=(rng()-.5)*2.62,side=(rng()-.5)*.98
        const x=at.x+dx*along+dz*side,z=at.z+dz*along-dx*side
        const y=level(city,site,x,z)
        if(y===undefined)continue
        site.pieces.push({p:vec(x,y,z),floor:y,wait:0,life:0,vx:0,vy:0,vz:0,spin:0,
          yaw:TAU*rng(),size:.81+rng()*.77,color:colors[Math.floor(rng()*colors.length)],phase:TAU*rng()})
      }
      counts[+petals]+=site.pieces.length
      if(site.pieces.length)this.sites.push(site)
    }
    const mat=surface(city,'LEAF')
    this.batch=[new Batch(parent,'路缘 · 银杏叶',form(city,fan),mat,max(1,counts[0])),
      new Batch(parent,'路缘 · 落英',form(city,blossom),mat,max(1,counts[1]))]
  }
  private kick(f:Piece,x:number,z:number,force:number){
    const r=this.rng
    f.vx=x+(r()-.5)*.42
    f.vz=z+(r()-.5)*.42
    f.vy=(1.31+2.17*r())*force
    f.spin=(r()<.5?-1:1)*(5+12*force)
    f.life=.001
    f.wait=.64+r()*1.36
  }
  private move(s:Deposit,f:Piece,dt:number,wind:number){
    const p=f.p
    f.life+=dt
    f.vy=max(-1.82,f.vy-5.41*dt)
    f.vx+=(.54*wind-1.41*f.vx)*dt
    f.vz+=(.44*sin(f.phase+f.life*7)-1.47*f.vz)*dt
    p.y+=f.vy*dt
    f.yaw+=f.spin*dt
    const x=p.x+dt*f.vx,z=p.z+dt*f.vz
    const floor=(x-s.at.x)**2+(z-s.at.z)**2<2.23**2?level(this.city,s,x,z):undefined
    if(floor===undefined){
      f.vx*=-.47;f.vz*=-.47
    }else{
      f.floor=floor
      p.x=x;p.z=z
    }
    if(p.y<=f.floor){
      p.y=f.floor
      f.life=0
    }
  }
  step(dt:number,t:number,cars:readonly DriverView[],gust:number,rotor?:Vector3){
    const {camera,u}=this.city.studio
    const wind=u.windStrength.value,wet=1-.73*u.wetness.value
    const storm=u.stormWind.value
    const pressure=min(1.22,wind*.42+gust*.72+.016*hypot(storm.x,storm.z))*wet
    for(const site of this.sites){
      const {at}=site
      const nearby=at.distanceToSquared(camera.position)<this.radius**2
      if(!nearby&&!site.active)continue
      site.active=false
      let car:DriverView|undefined,speed=0,best=0
      if(nearby)for(const c of cars){
        if(c.kind==='boat'||c.body?.active===false||abs(c.pos.y-at.y)>.81||abs(c.speed)<3||
          abs(c.pos.x-at.x)>10||abs(c.pos.z-at.z)>10)continue
        const dx=at.x-c.pos.x,dz=at.z-c.pos.z,a=sin(c.yaw),b=cos(c.yaw)
        const along=(a*dx+b*dz)*Math.sign(c.speed),side=abs(b*dx-a*dz)
        if(along>3||side>4.87)continue
        const score=abs(c.speed)/(1+.89*side+.24*abs(along+1.8))
        if(score>best){car=c;speed=abs(c.speed);best=score}
      }
      const s=car?sin(car.yaw):0,c=car?cos(car.yaw):0
      const rotorNear=rotor&&rotor.y>=at.y-.22&&rotor.y-at.y<12&&at.distanceToSquared(rotor)<156
      const eddy=sin(t*2.81+at.x*.42+at.z*.16)
      for(const f of site.pieces){
        if(f.life>0){
          this.move(site,f,dt,wind)
          if(f.life>0)site.active=true
          continue
        }
        if(f.wait>0){f.wait-=dt;continue}
        if(!nearby)continue
        if(car){
          const x=f.p.x-car.pos.x,z=f.p.z-car.pos.z,side=c*x-s*z
          const sign=Math.sign(car.speed),along=(s*x+c*z)*sign
          const wake=max(0,-along-(car.body?.hd??1.68)),width=car.body?.hw??.81
          const reach=width+.51+min(1.63,.24*wake)
          if(along<.88&&wake<5.7&&abs(side)<reach){
            const force=wet*clamp(speed/16,.25,1.06)*(1-.098*wake)
            const out=Math.sign(side||1)*(1.35+1.32*force)
            this.kick(f,(s*sign*1.88+c*out)*force,(c*sign*1.88-s*out)*force,force)
          }
        }
        if(rotorNear&&!f.life){
          const x=f.p.x-rotor.x,z=f.p.z-rotor.z,d=max(.23,hypot(x,z))
          const force=(1-smooth(2,9,d))*wet*(1-smooth(5,12,rotor.y-f.p.y))
          if(force>.14)this.kick(f,(x-.41*z)*force*3/d,(z+.41*x)*force*3/d,force)
        }
        if(!f.life&&pressure>.39&&eddy+.23*sin(f.phase)>.82&&this.rng()<dt*.89){
          this.kick(f,1.33*pressure+.057*storm.x,-.47*pressure+.057*storm.z,pressure*(.53+.19*eddy))
        }
        if(f.life>0)site.active=true
      }
    }
  }
  draw(eye:Vector3){
    const snow=1-.87*this.city.studio.u.cover.value
    for(const site of this.sites){
      const dist=site.at.distanceToSquared(eye)
      if(dist>=this.radius**2)continue
      const batch=this.batch[+site.petals]
      const fade=snow*(1-smooth(this.radius**2*.59,this.radius**2,dist))
      for(const f of site.pieces){
        const lift=smooth(0,.098,f.p.y-f.floor)
        batch.add(f.p,f.yaw,lift*1.14*sin(f.phase+f.life*8.5),lift*1.29*cos(f.life*11),fade*f.size,f.color)
      }
    }
    for(const b of this.batch)b.end()
  }
  dispose(){
    this.batch[0].mesh.material.dispose()
    for(const b of this.batch)b.dispose()
  }
}
