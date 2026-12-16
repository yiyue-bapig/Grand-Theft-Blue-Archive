import {DynamicDrawUsage,InstancedBufferAttribute,type Group,type Vector3} from 'three'
import type {City} from './city'
import type {Course} from './challenges'
import type {DriverView} from './contracts'
import type {Build} from './geometry'
import {compact,lite} from './build-mode'
import {abs,angle,atan2,cos,hypot,max,min,PI,random,sin,smooth,TAU,vec,type Pt} from './math'
import {Batch,form,surface} from './wildlife-paint'
import {flightPoint,roosts,type Perches} from './wildlife-sites'

// A white-cheeked starling. Its long primaries fold against the flanks
// when perching. The head, legs, fan, shoulder and wrist pivot separately.
function starling(g:Build){
  const blue=0x324360,ink=0x222539,ivory=0xfff3d6,russet=0xdc8c34
  const n=compact?7:10,r=compact?4:6
  g.oval(0,-.003,-.016,.063,.063,.112,0x586779,0,n,r)
  g.oval(0,-.019,.014,.057,.056,.076,0xb0a798,0,n,r)
  g.oval(0,.035,.049,.054,.057,.056,blue,0,n,r)
  g.oval(0,.082,.071,.052,.051,.057,ink,1,n,r)
  g.tube([0,.08,.109],[0,.076,.162],.0145,.0016,russet,6,1,false)
  for(const s of [-1,1]){
    const side=(x:number,y:number,z:number):Pt=>[s*x,y,z]
    g.oval(.042*s,.071,.062,.014,.029,.031,ivory,1,6,4)
    g.oval(.046*s,.088,.093,.0078,.008,.008,0x13131f,1,6,4)
    if(!compact)g.oval(.051*s,.091,.096,.0022,.0022,.0022,ivory,1,5,3)
    g.rod(side(.023,-.042,-.003),side(.027,-.102,-.011),.0049,russet,2,5)
    for(const x of [.014,.041])g.tube(side(.027,-.102,-.011),side(x,-.103,.024),.004,.002,russet,4,2,false)
    // Coverts follow an arched leading edge. Alternating primaries taper
    // independently past the wrist with a thin band of white at the tip.
    const arch=(u:number,v:number)=>side(.039+.281*u,
      .018+.024*sin(PI*u)-.011*u-.014*v,.061+.04*sin(PI*u)-.129*u*u-(.139-.089*u**3)*v)
    for(let i=0;i<9;i++){
      const u=i/9,v=(i+1)/9
      g.quad(arch(u,0),arch(v,0),arch(v,.51),arch(u,.51),i<5?blue:0x344f77,4)
      g.quad(arch(u,.51),arch(v,.51),arch(v,.77),arch(u,.77),i<4?0xb7cef1:i<7?ivory:0x526180,4)
      const k=1.02+.21*sin(PI*v)
      g.quad(arch(u,.77),arch(v,.77),arch(v,k),arch(u,k),i%2?ink:blue,4)
      g.tri(arch(u,k),arch(v,k),arch((u+v)*.5,k+.11),i<5?0xc8d7dc:ink,4)
    }
    for(let j=0;j<3;j++){
      const x=j*.016,l=.243-j*.011
      g.quad(side(x*.48,.014,-.072),side(x*.48+.012,.014,-.072),
        side(x+.019,-.009,-l),side(x,-.011,-l),j===2?0x7f8a9f:ink,3)
    }
  }
}

const nose=vec(),tail=vec(),shade=vec()
class Starling {
  readonly at=vec()
  private yaw=0
  private turned=0
  private reverse=false
  private age=-1
  private duration=0
  private phase=0
  private size=1
  private spread=0
  private beat=0
  private pitch=0
  private roll=0
  private facing=0
  private foot=0
  constructor(readonly path:Perches,rng:()=>number){
    this.size=.93+.23*rng()
    this.phase=TAU*rng()
    this.facing=this.yaw=TAU*rng()
    this.at.copy(path.a)
  }
  get flying(){return this.age>=0}
  private get home(){return this.reverse?this.path.b:this.path.a}
  start(delay:number){
    this.age=0
    this.foot=delay
    this.duration=2.84+this.path.lift*.22+.14*sin(this.phase)
    this.turned=this.yaw
  }
  step(dt:number,t:number){
    if(this.age>=0){
      this.age+=dt
      const u=max(0,(this.age-this.foot)/this.duration)
      const q=this.reverse?1-u:u,s=this.reverse?-1:1
      if(u<1){
        flightPoint(this.path,q,this.at)
        flightPoint(this.path,q+.003*s,nose)
        flightPoint(this.path,q-.003*s,tail)
        const dir=nose.sub(tail)
        const turn=smooth(0,this.foot+.16,this.age)
        this.yaw=this.turned+angle(atan2(dir.x,dir.z)-this.turned)*turn
        this.spread=smooth(0,.075,u)*smooth(1,.914,u)
        this.pitch=-.6*atan2(dir.y,hypot(dir.x,dir.z))*this.spread
        this.roll=-s*.29*this.path.bend/2.38*sin(PI*u)*this.spread
        // Short beats at takeoff and braking, an extended glide at altitude.
        const glide=smooth(.24,.39,u)*smooth(.81,.64,u)
        this.beat=this.spread*(.176+(.896-.847*glide)*sin(this.age*37+this.phase))
        return
      }
      this.reverse=!this.reverse
      this.facing=this.yaw
      this.age=-1
    }
    this.at.copy(this.home)
    this.yaw=this.facing+.192*sin(1.29*t+this.phase)
    this.pitch=this.roll=this.spread=this.beat=0
  }
  draw(t:number,batch:Batch,shadows:Batch,poses:InstancedBufferAttribute){
    const a=1.69*t+this.phase*4,dip=(1-this.spread)*max(0,sin(a*.69))**3*max(0,sin(a*3.7))
    const lift=.107*this.size
    const at=nose.copy(this.at)
    at.y+=lift
    const i=batch.add(at,this.yaw,this.pitch+.236*dip,this.roll,this.size)
    if(i<0)return
    poses.setXYZW(i,this.spread,this.beat,.939*dip+.085*sin(a*1.52),.035+.125*sin(a*2)+.169*this.spread)
    const floor=this.at.distanceToSquared(this.path.a)<this.at.distanceToSquared(this.path.b)?this.path.a:this.path.b
    if(this.at.distanceToSquared(floor)<.64){
      shade.set(at.x,floor.y+.004,at.z)
      shadows.add(shade,this.yaw,0,0,this.size*.34*(1-smooth(.03,.6,this.at.y-floor.y)))
    }
  }
}

export class Colony {
  private readonly flights:{birds:Starling[],cool:number,scheduled:number}[]=[]
  private readonly batch:Batch
  private readonly poses:InstancedBufferAttribute
  private readonly radius=compact?41:lite?53:64
  constructor(private city:City,parent:Group,courses?:readonly Course[]){
    const rng=random(995061)
    for(const group of roosts(city,courses)){
      const birds=group.slice(0,compact?3:4).map(path=>new Starling(path,rng))
      this.flights.push({birds,cool:0,scheduled:12+35*rng()})
    }
    const capacity=max(1,this.flights.length*(compact?3:4))
    const model=form(city,starling)
    this.poses=new InstancedBufferAttribute(new Float32Array(4*capacity),4).setUsage(DynamicDrawUsage)
    model.setAttribute('motion',this.poses)
    this.batch=new Batch(parent,'白颊椋鸟群',model,surface(city,'BIRD'),capacity)
  }
  private launch(group:typeof this.flights[number]){
    if(group.cool>0)return
    for(let i=0;i<group.birds.length;i++)group.birds[i].start(.023+i*.079)
    group.cool=5.63
    group.scheduled=32+.74*abs(group.birds[0].at.z%31)
  }
  startle(p:Vector3,radius:number){
    for(const g of this.flights){
      if(g.birds[0].at.distanceToSquared(p)<radius*radius)this.launch(g)
    }
  }
  step(dt:number,t:number,player:Vector3,cars:readonly DriverView[],rotor?:Vector3){
    const eye=this.city.studio.camera.position
    for(const group of this.flights){
      const p=group.birds[0].at
      group.cool=max(0,group.cool-dt)
      if(group.cool<=0){
        if(p.distanceToSquared(eye)>this.radius**2)continue
        const x=p.x,z=p.z
        group.scheduled-=dt
        if((group.scheduled<0&&this.city.studio.u.night.value<.61)||player.distanceToSquared(p)<2.64**2||
           rotor&&rotor.y>=p.y-.5&&rotor.y<p.y+16&&(rotor.x-x)**2+(rotor.z-z)**2<13**2){
          this.launch(group)
        }else for(const c of cars){
          if(c.body?.active===false||c.kind==='boat'||abs(c.speed)<1.74||abs(c.pos.y-p.y)>1.24)continue
          const dx=x-c.pos.x,dz=z-c.pos.z
          if(dx*dx+dz*dz>(4.1+min(5,abs(c.speed)*.35))**2)continue
          if((dx*sin(c.yaw)+dz*cos(c.yaw))*Math.sign(c.speed)<-1.1)continue
          this.launch(group)
          break
        }
      }
      for(const bird of group.birds)bird.step(dt,t)
    }
  }
  draw(t:number,eye:Vector3,shadows:Batch){
    for(const group of this.flights){
      if(group.birds[0].at.distanceToSquared(eye)>this.radius**2)continue
      for(const bird of group.birds)bird.draw(t,this.batch,shadows,this.poses)
    }
    this.batch.end()
  }
  dispose(){
    this.batch.mesh.material.dispose()
    this.batch.dispose()
  }
}
