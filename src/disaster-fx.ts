import {Group,InstancedMesh,InstancedBufferAttribute,DynamicDrawUsage,Object3D,type Vector3} from 'three'
import type {Campus} from './campus-api'
import type {StreetResponse} from './disaster-street'
import {clamp,sin,cos,min,max,vec,TAU,smooth,random,sat,abs} from './math'
import {exposed} from './climate-surfaces'
import {clearance} from './room-boundary'
import {compact,lite} from './build-mode'
import {Build,GeometrySet,K} from './geometry'
import {FX,Stamps} from './effects-batch'
import {WATER} from './render'

type Piece={p:Vector3,v:Vector3,age:number,life:number,spin:number,size:number,leaf:boolean}
type Spray={p:Vector3,age:number,velocity:number,spread:number,strength:number,phase:number}
type Rotor={mode:string,position:Vector3,height:number,thrust:number,rpm:number}
const dustMax=compact?35:lite?52:76
const leafColors=[0xcb912a,0x879c53,0xe98434,0x609251]
const valid=(p:Vector3)=>!!p&&Number.isFinite(p.x+p.y+p.z)&&abs(p.x)<293&&abs(p.z)<260&&p.y>=-15&&p.y<145
const fragment=():Piece=>({p:vec(),v:vec(),age:0,life:0,spin:0,size:0,leaf:true})

export class WeatherBursts{
  private root=new Group()
  private fx?:Stamps
  private paper?:InstancedMesh
  private matrix=new Object3D()
  private debris:Piece[]=[]
  private pool:Piece[]=[]
  private bursts:Spray[]=[]
  private random=random(39531)
  private arrival=0
  private blown=0
  constructor(private h:Campus){this.root.name='风雨与水花'}
  private sheets(){
    const {city}=this.h.g
    const batch=new GeometrySet(city.space,city.studio.atlas,true),g=new Build(batch)
    g.quad([-.52,.17,-.67],[-.52,.17,.67],[0,0,.67],[0,0,-.67],0xe8e0cd,K.cloth)
    g.quad([0,0,-.67],[0,0,.67],[.52,.12,.57],[.52,.12,-.67],0xfff5e8,K.cloth)
    for(const z of [-.42,-.23])g.quad([.04,.019,z],[.04,.019,z+.076],[.41,.105,z+.076],[.41,.105,z],0x578bad,K.cloth)
    const geo=batch.get(0,0,0).finish()
    geo.setAttribute('boxSpan',new InstancedBufferAttribute(new Float32Array(dustMax*3).fill(1),3))
    const m=new InstancedMesh(geo,city.studio.scenery,dustMax)
    m.instanceMatrix.setUsage(DynamicDrawUsage)
    m.frustumCulled=false;m.name='风中纸片'
    this.root.add(m)
    return m
  }
  private emit(x:number,y:number,z:number,dx:number,dy:number,dz:number){
    const r=this.random,d=this.pool.pop()??fragment()
    d.p.set(x,y,z);d.v.set(dx,dy,dz)
    d.age=0;d.life=1.02+1.48*r()
    d.spin=r()*TAU;d.size=.084+r()*.122
    d.leaf=r()<.69
    this.debris.push(d)
  }
  shock(p:Vector3,power:number){
    if(!valid(p)||!Number.isFinite(power)||power<=.035||p.distanceToSquared(this.h.pos)>60**2)return
    const {city,studio}=this.h.g,impulse=sat(power)
    const a=studio.u.shockWind.value
    if(a.w<impulse)a.set(p.x,p.y,p.z,impulse)
    if(p.y<WATER+1.23&&city.space.ground(p.x,p.z,WATER+.14,undefined,false).height<WATER){
      this.splash(p,6+13*impulse)
      return
    }
    if(p.y>85||city.inside(p))return
    for(const d of this.debris){
      const x=d.p.x-p.x,z=d.p.z-p.z,r2=x*x+z*z
      if(r2>64)continue
      const v=impulse*(1-smooth(2,64,r2))*11/Math.sqrt(.14+r2)
      d.v.x+=x*v;d.v.z+=z*v;d.v.y+=impulse*3.48
    }
    const r=this.random,n=min(dustMax-this.debris.length,Math.ceil(4+12*impulse))
    for(let i=0;i<n;i++){
      const angle=TAU*r(),s=sin(angle),c=cos(angle),speed=1.7+4.2*impulse*r()
      this.emit(p.x+s*.32,p.y+.11+r()*.43,p.z+c*.32,speed*s,1.1+r()*3.91,speed*c)
    }
  }
  splash(p:Vector3,speed:number,mass=1){
    if(!valid(p)||!Number.isFinite(speed+mass)||mass<=0||speed<4.55||p.distanceToSquared(this.h.pos)>83**2)return false
    const v=clamp(speed,4.55,34),load=clamp(mass,.15,4)
    const strength=sat(v/28*Math.sqrt(load)),spread=.66+v*.031+.146*load
    if(this.bursts.length===4)this.bursts.shift()
    this.bursts.push({p:vec(p.x,WATER+.046,p.z),age:0,phase:this.random()*TAU,
      velocity:2.16+v*.214+.22*load,spread,strength})
    this.h.g.studio.splash(p.x,p.z,.82+1.16*strength)
    return true
  }
  private spawn(wind:Vector3){
    const {g,pos}=this.h
    const x=pos.x-12+this.random()*20,z=pos.z-11+this.random()*20
    const hit=g.city.space.ground(x,z,min(85,pos.y+2.3),undefined,false)
    const floor=max(WATER,hit.height)
    if(abs(pos.y-floor)>3.5||!exposed(g.city,x,z,floor))return
    this.emit(x,floor+.26+this.random()*1.74,z,wind.x*.46,1.4+this.random()*3,wind.z*.46)
  }
  // Throw light roadside litter, using the same finite pool as storm debris.
  spill(p:Vector3,power:number){
    if(power<.17||this.h.pos.distanceToSquared(p)>29**2)return
    const n=min(dustMax-this.debris.length,Math.ceil(3+power*5))
    for(let j=0;j<n;j++){
      const a=TAU*this.random(),v=.8+this.random()*2.4*power
      this.emit(p.x,p.y+.24,p.z,sin(a)*v,1.8+this.random()*2.2,cos(a)*v)
      this.debris[this.debris.length-1].leaf=false
    }
  }
  private downwash(dt:number){
    const {g}=this.h,u=g.studio.u,a=u.rotorWind?.value
    if(!a)return
    const air=this.h.call<Rotor|null>('flight:state')
    if(air?.mode!=='heli'||!air.position||air.height>=9||!(air.rpm>.22)){
      this.blown=a.w=0
      return
    }
    const p=air.position,floor=max(WATER,p.y-air.height)
    const k=smooth(.22,1,air.rpm)*(.34+.66*sat(air.thrust*1.65))*(1-smooth(1,9,air.height))
    a.set(p.x,floor,p.z,k)
    if(floor<=WATER+.01||k<.03)return
    this.blown+=dt*(compact?6:10)*k*(1-.8*max(u.wetness.value,u.cover.value))
    if(this.blown<1)return
    this.blown=0
    if(this.debris.length>=dustMax)return
    const r=this.random,angle=r()*TAU,s=sin(angle),c=cos(angle),d=1.1+1.7*r()
    const x=p.x+s*d,z=p.z+c*d
    const {body,height}=g.city.space.ground(x,z,floor+.43,undefined,false)
    if(!body||height<=WATER||abs(height-floor)>.45||!exposed(g.city,x,z,height))return
    const v=2.9+3.8*k
    this.emit(x,height+.1,z,(s-c*.41)*v,1.2+(1.3+1.8*r())*k,(c+s*.41)*v)
    if(body.surface==='grass')this.debris[this.debris.length-1].leaf=true
  }
  step(dt:number,wind?:Vector3){
    const {g,pos}=this.h
    this.downwash(dt)
    const a=g.studio.u.shockWind.value
    if(a.w>0)a.w=max(0,a.w-dt*1.86)
    const r=this.bursts
    for(let i=r.length-1;i>=0;i--)if((r[i].age+=dt)>2.85)r.splice(i,1)
    if(wind&&pos.y<85&&!g.city.inside(pos)){
      this.arrival+=dt*dustMax*.47
      while(this.arrival>=1){
        this.arrival--
        if(this.debris.length<dustMax)this.spawn(wind)
      }
    }
    for(let i=this.debris.length-1;i>=0;i--){
      const d=this.debris[i],{p,v}=d
      d.age+=dt
      const phase=d.spin+d.age*5.3
      v.x+=dt*((wind?.x??0)*.9-v.x*1.43+4.31*sin(phase))
      v.z+=dt*((wind?.z??0)*.9-v.z*1.43+7.18*cos(phase))
      v.y+=dt*((wind?6.72*sin(phase*.84)-1.59:-7.2)-v.y*.45)
      p.addScaledVector(v,dt)
      const space=g.city.space
      const floor=max(WATER,space.ground(p.x,p.z,p.y+.23,undefined,false).height)+.044
      if(p.y<floor){p.y=floor;v.y=max(-v.y*.25,wind?1.42:0);v.x*=.71;v.z*=.71}
      if(d.age>=d.life||p.distanceToSquared(pos)>28**2||space.obstacle(p.x,p.y,p.z,.06,.07)||
        clearance(g.city,p.x,p.y,p.z)<d.size){
        this.pool.push(d)
        this.debris[i]=this.debris[this.debris.length-1]
        this.debris.pop()
      }
    }
  }

  private spray(fx:Stamps,b:Spray,wind?:Vector3){
    const {p,age:t,phase,spread:s,strength:k,velocity:v}=b
    const radius=.1+s*(1.06*t+.24)
    const softness=1-smooth(.41,2.77,t)
    fx.add(FX.ring,p.x,p.y,p.z,radius,radius,phase,0xbdefff,.79*softness)
    const n=(compact?11:lite?15:19)+Math.floor(k*8)
    for(let i=0;i<n;i++){
      const angle=phase+TAU*i/n,c=cos(angle),a=sin(angle),m=.5+.5*sin(2.39996*i+phase)
      const rise=v*(.53+.47*m),drift=s*(.64+.72*(1-m))
      const x=p.x+c*radius*.78,z=p.z+a*radius*.78
      if(i%2===0)fx.add(FX.foam,x,p.y+.004,z,.51*s,.32*s,-angle,0xe4fbff,.83*softness)
      const h=rise*t-4.9*t*t
      if(h<0)continue
      const dx=c*(.13+drift*t)+(wind?.x??0)*.023*t*t
      const dz=a*(.13+drift*t)+(wind?.z??0)*.023*t*t
      const fade=1-smooth(.56,1,t*4.9/rise),drop=.037+.045*k
      if(t<.46)fx.stream(p.x+dx*.46,p.y+h*.34,p.z+dz*.46,dx*.54,h*.66,dz*.54,drop*1.57,fade*(1-smooth(.18,.46,t)))
      fx.add(FX.drop,p.x+dx,p.y+h,p.z+dz,drop,drop*1.52,fx.angle(c*drift,rise-9.8*t,a*drift),0xdff9ff,fade)
      if(i%2===0)fx.add(FX.drop,p.x+dx*1.39,p.y+h*.81,p.z+dz*1.39,drop*.56,drop*.81,angle,0xffffff,fade*.8)
    }
    // A narrow delayed rebound follows the descending rim of the cavity.
    const u=t-.13
    if(u>0){
      const rebound=max(0,v*.89*u-4.9*u*u)
      if(rebound>0)fx.add(FX.mist,p.x,p.y+rebound*.54,p.z,.42*s,rebound*.847,.06,0xf7ffff,.77*(1-smooth(.32,1.1,u)))
      fx.add(FX.ring,p.x,p.y+.014,p.z,radius*.71,radius*.71,-phase,0xe8ffff,.54*softness)
    }
  }
  private fragments(fx:Stamps){
    const helper=this.matrix
    let count=0
    for(const d of this.debris){
      const {p,spin,age,life}=d
      const size=d.size*smooth(0,.11,age)*(1-smooth(life-.37,life,age))
      if(d.leaf){
        fx.add(FX.leaf,p.x,p.y,p.z,size*(.29+.22*abs(cos(spin+age*7))),size*.72,
          spin+age*4.6,leafColors[Math.floor(spin*3)%4],.9)
      }else{
        const paper=this.paper??=this.sheets()
        helper.position.copy(p);helper.rotation.set(age*6.5+spin,spin+age*3.7,age*5.1)
        helper.scale.setScalar(max(size,.0001));helper.updateMatrix()
        paper.setMatrixAt(count++,helper.matrix)
      }
    }
    if(this.paper){
      this.paper.visible=count>0
      this.paper.count=count
      if(count>0)this.paper.instanceMatrix.needsUpdate=true
    }
  }
  frame(t:number,street:StreetResponse,active:boolean,wind?:Vector3){
    if(!active&&!this.debris.length&&!this.bursts.length){
      if(this.root.parent)this.root.removeFromParent()
      return
    }
    const {g}=this.h
    if(!this.root.parent)g.city.dynamic.add(this.root)
    const fx=this.fx??=new Stamps(g.city,this.root,504)
    fx.begin(g.studio.camera)
    if(active)street.paint(fx,t)
    for(const b of this.bursts)this.spray(fx,b,wind)
    this.fragments(fx)
    if(wind){
      for(const d of this.debris){
        if(!d.leaf||d.spin>2.25||d.p.y>2.17)continue
        const p=d.p,size=1.66+.49*d.spin
        const v=smooth(0,.29,d.age)*(1-smooth(d.life-.4,d.life,d.age))
        fx.add(FX.mist,p.x,p.y*.51+.06,p.z,size,.23+size*.094,.026,0xcde2e7,.234*v)
      }
    }
    fx.finish()
  }
  stop(clearWater=false){
    this.root.removeFromParent()
    this.pool.push(...this.debris)
    this.debris.length=this.arrival=this.blown=0
    this.h.g.studio.u.rotorWind?.value.set(0,0,0,0)
    if(clearWater){
      this.bursts.length=0
      this.h.g.studio.u.shockWind.value.set(0,0,0,0)
    }
  }
}
