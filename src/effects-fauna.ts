import * as T from 'three'
import type { City } from './city'
import type { DriverView,Person } from './contracts'
import type { Build } from './geometry'
import { angle,atan2,clamp,cos,damp,hypot,max,min,mix,PI,random,sin,smooth,TAU,type Pt,vec } from './math'
import { WATER } from './render'
import { FX,Species,Stamps } from './effects-batch'
import {clearance} from './room-boundary'

// +Z is the nose. The body origin is the shoulder girdle.
function dove(g:Build){
  const pearl=0xfff6e1,doveGrey=0xc5cfdd,slate=0x526381
  g.oval(0,-.004,-.011,.081,.086,.142,pearl,0,10,7)
  g.oval(0,.046,.065,.067,.080,.068,0xd6d8ce,0,9,6)
  g.oval(0,.105,.081,.061,.060,.065,doveGrey,1,10,6)
  g.oval(0,.067,.105,.048,.029,.048,pearl,1,8,4)
  g.tube([0,.097,.134],[0,.084,.187],.016,.001,0xe89050,6,1,false)
  g.oval(0,.105,.145,.014,.008,.009,pearl,1,6,4)
  g.quad([-.043,.015,-.082],[.043,.015,-.082],[.065,-.026,-.211],[-.065,-.026,-.211],doveGrey)
  g.quad([-.065,-.026,-.211],[.065,-.026,-.211],[.066,-.027,-.236],[-.066,-.027,-.236],slate)
  for(const s of [-1,1]){
    const sx=(x:number,y:number,z:number):Pt=>[s*x,y,z]
    g.oval(s*.051,.109,.109,.0118,.0132,.0132,0xd99250,1,7,4)
    g.oval(s*.056,.11,.11,.009,.010,.010,0x292439,1,7,4)
    g.oval(s*.063,.115,.111,.003,.003,.003,0xffffee,1,5,3)
    g.oval(s*.041,.055,.034,.018,.027,.032,0x568d8c,1,6,4)
    g.rod(sx(.032,-.065,-.001),sx(.032,-.133,-.009),.0066,0xb75f4e,2,5)
    for(const delta of [-.017,.012])
      g.tube(sx(.032,-.133,-.009),sx(.032+delta,-.136,.028),.0055,.002,0xe0875c,4,2,false)
    // Tucked feathers taper along the tail. The fanned primaries unfold
    // separately, avoiding an elastic stretch of the folded wing.
    g.oval(.06*s,.014,-.04,.034,.062,.115,doveGrey,3,8,5)
    g.tri(sx(.086,.043,-.048),sx(.082,-.012,-.064),sx(.055,-.002,-.18),slate,3)
    const feather=(u:number,v:number):Pt=>{
      const bow=sin(PI*u)
      return sx(.046+.393*u+v*u*.043,.033+.024*bow-.023*u*u-v*.023,
        mix(.069+.036*bow-.104*u*u,-.11-.03*bow+.064*u**4,v))
    }
    for(let i=0;i<9;i++){
      const u=i/9,v=(i+1)/9
      g.quad(feather(u,0),feather(v,0),feather(v,.47),feather(u,.47),i<6?pearl:doveGrey,4)
      g.quad(feather(u,.47),feather(v,.47),feather(v,.77),feather(u,.77),i<4?doveGrey:i<7?0x8c9dbc:slate,4)
      const c=i<4?0x83a0b9:slate
      g.quad(feather(u,.77),feather(v,.77),feather(v,.96),feather(u,.96),c,4)
      g.tri(feather(u,.96),feather(v,.96),feather((u+v)*.5,1.09),c,4)
    }
  }
}
function koi(g:Build){
  // Taper from the cheeks to the caudal peduncle without a visible joint.
  const rings=[[-.351,.008,.018],[-.295,.022,.034],[-.203,.041,.055],[-.092,.070,.077],
    [.015,.083,.084],[.124,.082,.078],[.192,.068,.065],[.248,.046,.047],[.289,.017,.013]]
  const point=(i:number,j:number):Pt=>[cos(j*TAU/12)*rings[i][1],sin(j*TAU/12)*rings[i][2],rings[i][0]]
  for(let i=0;i<rings.length-1;i++)for(let j=0;j<12;j++){
    g.quad(point(i,j),point(i,j+1),point(i+1,j+1),point(i+1,j),0xfff5df,0)
  }
  g.tri([0,.079,.076],[0,.128,-.067],[0,.053,-.213],0xffebc0,2)
  g.tri([0,.074,.074],[0,.087,-.060],[0,.038,-.218],0xe77945,2)
  g.oval(0,.005,.287,.022,.011,.011,0xff965d,1,6,4)
  for(const s of [-1,1]){
    g.oval(.05*s,.032,.211,.013,.014,.015,0xeab564,1,7,4)
    g.oval(.055*s,.037,.212,.008,.010,.011,0x26314a,1,6,4)
    g.oval(.058*s,.046,.215,.003,.003,.003,0xf6f2db,1,5,3)
    g.tube([s*.02,0,.284],[s*.068,-.019,.255],.0038,.001,0xffcd96,4,1,false)
    g.quad([.072*s,-.006,.159],[.142*s,-.019,.104],[.156*s,-.024,.023],[.08*s,-.026,.074],0xffe1af,2)
    g.tri([.078*s,-.009,.148],[.156*s,-.022,.054],[.081*s,-.021,.088],0xffad63,2)
    g.tri([.067*s,-.016,-.064],[.111*s,-.019,-.168],[.051*s,-.016,-.145],0xffdea9,2)
    g.quad([0,.021*s,-.317],[s*.056,s*.077,-.407],[s*.062,s*.094,-.468],[0,0,-.421],0xffe0ad,2)
    g.tri([0,.012*s,-.308],[s*.045,s*.067,-.431],[0,0,-.391],0xff9551,2)
  }
}
function dart(g:Build){
  g.oval(0,0,.026,.012,.012,.022,0x238d9a,0,7,4)
  g.tube([0,0,.013],[0,.003,-.107],.007,.0034,0x228d9d,6,0,false)
  for(let i=0;i<5;i++)g.rod([0,.001,-i*.019],[0,.001,-i*.019-.004],.007-i*.00048,0x263c58,1,5)
  for(const s of [-1,1]){
    g.oval(.009*s,.004,.046,.0098,.009,.0096,0x233253,1,6,4)
    g.oval(.011*s,.010,.048,.004,.003,.003,0xc8fff0,1,5,3)
    for(const j of [-1,1]){
      const z=.018+.011*j
      g.quad([0,0,z],[.106*s,.007,z+.039*j],[.121*s,.003,z+.019*j],[.084*s,.001,z-.003*j],0xd9fff1,4)
      g.rod([.004*s,0,z],[.106*s,.007,z+.039*j],.0017,0x357783,4,3)
      g.rod([.086*s,.008,z+.032*j],[.103*s,.008,z+.038*j],.0028,0x272441,4,3)
    }
  }
}
type Bird={
  home:T.Vector3,seed:number,scale:number,facing:number,
  age:number,duration:number,laps:number,bearing:number,radius:number,lift:number,hand:number
}
type Swimmer={
  x:number,z:number,rx:number,rz:number,cos:number,sin:number,a:number,speed:number,scale:number,
  seed:number,depth:number,fright:number
}
type Dart={x:number,z:number,seed:number,r:number}
const dist2=(x:number,z:number,p:T.Vector3)=>(x-p.x)**2+(z-p.z)**2
export class Wildlife{
  private flock:Bird[]=[]
  private carp:Swimmer[]=[]
  private dragonflies:Dart[]=[]
  private birds:Species
  private fish:Species
  private insects:Species
  private random=random(58872)
  private rippleWait=0
  private view=new T.Frustum()
  private transform=new T.Matrix4()
  private bound=new T.Sphere()
  private inFrame(x:number,y:number,z:number,r:number,mirror=false){
    this.bound.center.set(x,y,z)
    this.bound.radius=r
    if(this.view.intersectsSphere(this.bound))return true
    if(!mirror||!this.city.studio.quality)return false
    this.bound.center.y=2*WATER-y
    return this.view.intersectsSphere(this.bound)
  }
  constructor(private city:City,parent:T.Group,private fx:Stamps){
    const rng=this.random
    const flock=(p:Pt,radius:number,count:number)=>{
      for(let j=0;j<36*count&&count>0;j++){
        const a=rng()*TAU,r=radius*Math.sqrt(rng()),x=p[0]+sin(a)*r,z=p[2]+cos(a)*r
        const floor=city.space.ground(x,z,p[1]+1.6,undefined,false)
        if(!floor.body||floor.height<p[1]-4.5||floor.height<WATER+.2)continue
        if(!['ground','platform'].includes(floor.body.feature)||city.space.obstacle(x,floor.height+.042,z,.29,3.8))continue
        const home=vec(x,floor.height,z)
        if(city.inside(home)||this.flock.some(b=>b.home.distanceToSquared(home)<.59))continue
        if(city.parking.some(c=>c.pos.distanceToSquared(home)<5))continue
        // Colored paving sits just above its support's collision plane.
        if(Math.abs(x)<10&&Math.abs(z)<10)home.y=max(home.y,hypot(x,z)<7.54?.112:.073)
        else home.y+=floor.body.solid?.022:.004
        this.flock.push({home,seed:rng(),scale:.88+rng()*.28,facing:rng()*TAU,
          age:-1,duration:1,laps:1,bearing:0,radius:0,lift:0,hand:rng()<.5?-1:1})
        count--
      }
    }
    const pool=(p:Pt,r:number,n:number)=>{
      const open=(x:number,z:number)=>city.space.ground(x,z,1e3,undefined,false).height<WATER-.33&&
        !city.space.obstacle(x,WATER-.42,z,.46,.66)
      for(let j=0;j<n;j++)for(let attempt=0;attempt<52;attempt++){
        const a=rng()*TAU,d=r*Math.sqrt(rng())*.86
        const x=p[0]+d*cos(a),z=p[2]+d*sin(a)
        if(!open(x,z))continue
        const angle=rng()*TAU,c=cos(angle),s=sin(angle)
        const rx=clamp(r*(.18+rng()*.26),.55,4.2)*(attempt>20?.55:1)
        const rz=rx*(.39+rng()*.43)
        let clear=true
        for(let i=0;i<16;i++){
          const u=rx*cos(i*TAU/16),v=rz*sin(i*TAU/16)
          if(!open(x+u*c-v*s,z+u*s+v*c)){clear=false;break}
        }
        if(!clear)continue
        this.carp.push({x,z,rx,rz,cos:c,sin:s,a:rng()*TAU,speed:(.36+rng()*.38)/rx*(rng()>.25?1:-1),
          scale:.76+rng()*.48,seed:rng(),depth:clamp(WATER-p[1],.136,.32),fright:0})
        if(j===0)this.dragonflies.push({x,z,seed:rng()*TAU,r:min(rx,1.65)})
        break
      }
    }
    for(const p of city.particles){
      if(p.kind==='birds')flock(p.pos,p.size,min(10,p.count))
      if(p.kind==='fish')pool(p.pos,p.size,min(16,p.count))
    }
    // Perches by the crosswalks are close enough to respond to the horn.
    for(const [x,z,r,n]of [[4.92,-5.1,2.35,4],[-4,-25,2.3,3],[38,3.84,2.16,3],
      [-2,-59.27,2.24,5],[-48,-68.68,2.32,4],[74,-58.8,2.02,4],[137,-23,2.05,3],
      [-81.45,-19,1.72,4],[-125,17.18,2.7,4],[-119,81,2.45,4],[1.8,72.2,2.58,3]]){
      if(!this.flock.some(b=>dist2(x,z,b.home)<64))flock([x,0,z],r,n)
    }
    for(const [x,z,r,n]of [[-10.9,17.9,4.2,5],[16.2,-14.6,4.9,5],[64,17.5,5.3,6],
      [-67,31.4,5,5],[3.5,86,4.9,5],[-107,81,6,7],[116,-22,5,4],[54,78,7,5]]){
      if(!this.carp.some(f=>(f.x-x)**2+(f.z-z)**2<49))pool([x,WATER-.18,z],r,n)
    }
    for(const [x,z]of [[-11,19],[-19,-16],[16,15],[28,-9],[-54,15],[-31,-11],[-44,75],[75,6],[49,64],[-67,32],[12,84]]){
      this.dragonflies.push({x,z,seed:rng()*TAU,r:1.2})
    }
    this.birds=new Species(city,parent,'DOVE','斑鸠',this.flock.length+16,dove)
    this.fish=new Species(city,parent,'KOI','锦鲤',max(1,this.carp.length),koi)
    this.insects=new Species(city,parent,'DART','蜻蜓',this.dragonflies.length,dart)
  }
  alarm(p:T.Vector3,r:number){
    for(const b of this.flock)if(b.home.distanceToSquared(p)<r*r)this.launch(b,p)
  }
  private launch(b:Bird,p:T.Vector3){
    if(b.age< -1)return
    if(b.age>=0){
      const left=b.laps-b.age/b.duration
      if(left<.5&&left>.28)b.laps++
      return
    }
    const rng=this.random
    const bearing=atan2(b.home.x-p.x,b.home.z-p.z)+.7*(rng()-.5)
    b.lift=4.6+rng()*2.8
    b.radius=4.8+rng()*2.6
    // Look for a clear arc above the perch before leaving the ground.
    let safe=false
    for(let k=0;k<12;k++){
      const a=bearing+(k%2===0?1:-1)*Math.floor((k+1)/2)*.76
      let clear=true
      b.bearing=a
      for(let j=1;j<32;j++){
        const u=j/32,d=b.radius*sin(u*TAU),h=b.radius*.71*(1-cos(u*TAU))*b.hand
        const x=b.home.x+d*sin(a)+h*cos(a),z=b.home.z+d*cos(a)-h*sin(a)
        const y=b.home.y+b.lift*smooth(0,.28,min(u,1-u))
        if(this.city.space.obstacle(x,y,z,.30,.43)||clearance(this.city,x,y,z)<.56){clear=false;break}
      }
      if(clear){safe=true;break}
      if(k%3===2)b.radius*=.68
    }
    // If all arcs are blocked, wait briefly for a clear route rather than
    // flying through the facade along the rejected last arc.
    if(!safe){b.age=-1.64;return}
    b.duration=clamp(b.radius*.81,3.5,6.8)
    b.age=0
    b.laps=1
  }
  private perches(dt:number,t:number,person:Person,cars:DriverView[],eye:T.Vector3){
    const speed=hypot(person.vel.x,person.vel.z),alert=clamp(1.9+speed*.36,1.9,5.4)
    const limit=this.city.studio.quality===0?44:66
    for(const b of this.flock){
      const home=b.home,visible=home.distanceToSquared(eye)<limit*limit
      if(b.age< -1)b.age=min(-1,b.age+dt)
      if(!visible&&b.age<0)continue
      if(dt>0&&home.distanceToSquared(person.pos)<alert*alert)this.launch(b,person.pos)
      else if(dt>0)for(const c of cars){
        if(Math.abs(c.speed)>1&&home.distanceToSquared(c.pos)<(3.1+min(4,Math.abs(c.speed)*.33))**2){
          this.launch(b,c.pos);break
        }
      }
      const phase=t*(1.76+b.seed)+b.seed*35
      let x=home.x,z=home.z,y=home.y+b.scale*.139,yaw=b.facing+sin(phase*.57)*.42
      let pitch=0,roll=0,span=0,wing=0
      let peck=.12*sin(phase*2.2)+max(0,sin(phase*.63))**5*max(0,cos(phase*3.15))*1.75
      if(b.age>=0){
        b.age+=dt
        const delay=.041+b.seed*.142
        const u=max(0,b.age-delay)/b.duration
        const a=u*TAU,start=smooth(0,.28,u),end=smooth(0,.28,b.laps-u)
        const f=start*end,elevation=f*(b.lift+.32*sin(2*a+b.seed))
        const d=b.radius*sin(a),h=b.radius*.71*(1-cos(a))*b.hand
        x+=d*sin(b.bearing)+h*cos(b.bearing)
        z+=d*cos(b.bearing)-h*sin(b.bearing)
        y+=elevation
        const forward=b.bearing+atan2(sin(a)*.71*b.hand,cos(a))
        yaw+=angle(forward-yaw)*smooth(0,delay+.072,b.age)
        roll=-b.hand*f*.36
        span=smooth(0,.036,u)*smooth(0,.045,b.laps-u)
        pitch=(-.49*(end-start)-.042*sin(a*2))*span
        wing=sin(t*(34+b.seed*5)+b.seed*13)*(1.08-.5*f)+.15
        peck=0
        if(u>=b.laps){b.age=-1;b.facing=yaw-sin(phase*.57)*.42}
      }
      if(!visible||!this.inFrame(x,y,z,.9,true))continue
      this.birds.add(x,y,z,yaw,pitch,roll,b.scale,span,wing,peck,b.seed)
      const shade=.43*(1-smooth(.22,1.8,y-home.y))
      if(shade>.01)this.fx.add(FX.shadow,x+.012,home.y+.006,z,.157*b.scale,.215*b.scale,-yaw,0x414365,shade)
    }
    const day=(1-this.city.studio.u.night.value)*(1-.94*this.city.studio.u.rain.value)
    // White silhouettes skimming the lake and a higher flock over the gate.
    if(day>.09)for(let i=0;i<12;i++){
      const low=i<4,sign=i%2===0?1:-1,j=low?i:i-4
      const r=(low?16.8:36)+sign*j*.92,a=t*(low?.276:.163)-j*.081+(low?1.2:.2)
      const x=(low?78:0)+sin(a)*r,z=(low?32:-14)+cos(a)*r*(low?.79:.66)
      const wave=sin(a*2+j*.4)
      let y=17.6+wave*1.64+j*.56
      if(low){
        const fromPlayer=dist2(x,z,person.pos)
        const avoid=1-smooth(2,37,fromPlayer)
        y=WATER+1.32+wave*.95+j*.23+avoid*1.95
        if(dt>0&&y<WATER+.51&&this.rippleWait<=0&&fromPlayer<170){
          this.city.studio.splash(x,z,.19)
          this.rippleWait=.97
        }
      }
      if(dist2(x,z,eye)>115*115||!this.inFrame(x,y,z,1.32,true))continue
      const flap=.22+.48*sin(29*t+i*2.35)*smooth(-.5,.33,sin(2.2*t+i))
      this.birds.add(x,y,z,atan2(cos(a),-sin(a)*(low?.79:.66)),-.11*cos(2*a+j*.4),-.2,(low?1.02:1.36)*smooth(.09,.41,day),1,flap,-.14,.22)
    }
    this.birds.finish()
  }
  update(dt:number,t:number,person:Person,cars:DriverView[],camera=this.city.studio.camera){
    const studio=this.city.studio,eye=camera.position
    camera.updateMatrixWorld()
    this.view.setFromProjectionMatrix(this.transform.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    this.perches(dt,t,person,cars,eye)
    this.rippleWait=max(0,this.rippleWait-dt)
    const wake=person.motion.state==='swim'||person.motion.state==='boat'
    for(const k of this.carp){
      if(dist2(k.x,k.z,eye)>34*34){k.a+=dt*k.speed;continue}
      const u=k.rx*cos(k.a),v=k.rz*sin(k.a)
      const x=k.x+u*k.cos-v*k.sin,z=k.z+u*k.sin+v*k.cos
      const dx=-k.rx*sin(k.a)*k.speed,dz=k.rz*cos(k.a)*k.speed
      const yaw=atan2(dx*k.cos-dz*k.sin,dx*k.sin+dz*k.cos)
      const danger=wake&&dist2(x,z,person.pos)<3.48
      k.fright=damp(k.fright,danger?1:0,danger?6:1.1,dt)
      const beat=t*(4.3+k.seed*1.8)+k.seed*21
      k.a+=dt*k.speed*(1+.22*sin(.6*t+k.seed*17)+k.fright*2.3)
      const surface=sin(t*.78+k.seed*138)
      const y=WATER-k.depth+.056*surface-k.fright*.48
      if(this.inFrame(x,y,z,1))this.fish.add(x,y,z,yaw,.043*cos(beat*.23),.07*sin(beat*.44),k.scale,k.seed,beat+k.a*2,k.fright,sin(k.seed*52))
      if(dt>0&&surface>.996&&k.fright<.05&&this.rippleWait<=0&&dist2(x,z,person.pos)<92){
        this.rippleWait=1.04
        studio.splash(x,z,.19)
      }
    }
    this.fish.finish()
    const day=(1-smooth(.08,.67,studio.u.night.value))*(1-smooth(.05,.71,studio.u.rain.value))
    if(day>.02)for(const d of this.dragonflies){
      if(dist2(d.x,d.z,eye)>19*19)continue
      const t0=t*1.33+d.seed,a=t0+.84*sin(t0)
      const x=d.x+d.r*sin(a),z=d.z+d.r*cos(a*.7)
      const yaw=atan2(cos(a),-.7*sin(.7*a))
      const y=WATER+.42+.14*sin(t0*2.51)+.17*cos(a*.63)
      if(this.inFrame(x,y,z,.46,true))this.insects.add(x,y,z,yaw,-.052*sin(t0),.14*cos(t0),.92,d.seed%1,.47*sin(112*t+d.seed),0,day)
    }
    this.insects.finish()
  }
}
