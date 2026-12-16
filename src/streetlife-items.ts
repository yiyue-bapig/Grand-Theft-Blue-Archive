import * as T from 'three'
import {compact} from './build-mode'
import type { City, ThingKind } from './city'
import type { DriverView, GameCue, Person } from './contracts'
import { Build, GeometrySet, K } from './geometry'
import { abs, clamp, corners, cos, damp, hypot, max, min, PI, sat, sin, TAU, type Pt, vec } from './math'
import { WATER } from './render'
import { recoveryFor } from './world-recovery'

const axis=vec(),delta=new T.Quaternion(),basis=new T.Matrix4()
const sides=[-1,1]
const dims:Record<ThingKind,[number,number,number,number]>={
  // radius, height, restitution, sliding resistance
  ball:[.158,.316,.629,.87],cone:[.24,.641,.22,3.58],
  box:[.319,.433,.128,4.72],basket:[.288,.395,.24,3.06]
}
const labels={ball:'彩球',cone:'路锥',box:'邮包',basket:'空竹筐'}
// A cone on its side is supported by its square foot and upper rim.
const fallenCone=PI*.5+Math.atan((.231-.048)/.638)

export function itemHome(city:City,type:ThingKind,[x,y,z]:Pt,occupied:LooseItem[]){
  const [r,h]=dims[type]
  // Some market props are tucked against stall corners. Pick the closest
  // open footprint rather than launching a parcel out of a wall on contact.
  for(let ring=0;ring<=9;ring++){
    const count=ring?ring*6:1
    for(let i=0;i<count;i++){
      const u=x+.166*ring*sin(TAU*i/count),v=z+.166*ring*cos(TAU*i/count)
      const hit=city.space.ground(u,v,y+.214,undefined,false)
      if(!hit.body||hit.height<WATER||hit.height<y-.286)continue
      const py=max(y,hit.height+.021)
      if(city.space.obstacle(u,py+.082,v,r+.017,h-.083))continue
      if(occupied.some(a=>(a.home.x-u)**2+(a.home.z-v)**2<(r+a.radius+.02)**2&&abs(a.home.y-py)<h))continue
      return vec(u,py,v)
    }
  }
}

export class ContactShadows {
  private mesh:T.InstancedMesh
  private count=0
  constructor(city:City,size:number){
    const shade=new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:`varying vec2 p;
        varying float contactWeight;
        void main(){
          p=uv*2.-1.;
          contactWeight=1.-smoothstep(64.,84.,distance(cameraPosition,instanceMatrix[3].xyz));
          gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader:`varying vec2 p;
        varying float contactWeight;
        void main(){
          float r=max(0.,1.-dot(p,p));
          gl_FragColor=vec4(.106,.104,.23,.37*r*r*contactWeight);
        }`
    })
    this.mesh=new T.InstancedMesh(new T.PlaneGeometry(2,2).rotateX(-PI*.5),shade,max(1,size))
    this.mesh.name='足下暗影'
    this.mesh.frustumCulled=false
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.mesh.count=0
    city.dynamic.add(this.mesh)
  }
  add(x:number,y:number,z:number,rx:number,rz:number){
    if(this.count>=this.mesh.instanceMatrix.count)return
    basis.makeScale(rx,1,rz).setPosition(x,y+.009,z)
    this.mesh.setMatrixAt(this.count++,basis)
  }
  finish(){
    this.mesh.count=this.count
    if(this.count)this.mesh.instanceMatrix.needsUpdate=true
    this.count=0
  }
  dispose(){
    this.mesh.removeFromParent()
    this.mesh.geometry.dispose()
    const mat=this.mesh.material
    if(!Array.isArray(mat))mat.dispose()
  }
}

function beachBall(g:Build){
  const n=36,m=18,r=dims.ball[0]
  const candy=[0xf65c59,0xfff2dc,0x409fb1,0xf9f4e7,0xffb541,0xfff8ec]
  const normal=(i:number,j:number):Pt=>[cos(TAU*i/n)*sin(PI*j/m),cos(PI*j/m),sin(TAU*i/n)*sin(PI*j/m)]
  const point=([x,y,z]:Pt):Pt=>[r*x,r*y,r*z]
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){
    const a=normal(i,j),b=normal(i+1,j),c=normal(i+1,j+1),d=normal(i,j+1)
    const color=j===0||j===m-1?0x4897a6:candy[Math.floor(i/6)]
    g.quad(point(a),point(b),point(c),point(d),color,0,undefined,[a,b,c,d])
  }
  g.post(0,r-.004,0,.016,.008,0xfef4df,12)
  g.post(0,r+.003,0,.007,.003,0x355580,8)
}

function cone(g:Build){
  const orange=0xf25727,cream=0xfff3e4
  g.slab(corners(.462,.462,.057),0,.041,0x45404a)
  g.slab(corners(.421,.421,.043),.04,.061,0xbc3724)
  g.post(0,.055,0,.184,.026,orange,18,0,.18)
  const levels=[.079,.23,.316,.407,.485,.615]
  for(let i=0;i<levels.length-1;i++){
    const a=levels[i],b=levels[i+1]
    g.post(0,a,0,.18-.218*a,b-a,i%2?cream:orange,18,0,.18-.218*b)
  }
  g.post(0,.615,0,.048,.023,orange,18,0,.045)
  g.post(0,.638,0,.033,.002,0x783426,14)
  for(const s of sides)for(const t of sides)g.post(.165*s,.059,.165*t,.012,.006,0x52414a,7)
}

function parcel(g:Build){
  const kraft=0xc58850,tape=0xebc385
  g.slab(corners(.553,.48,.013),0,.423,0xdfaf71,0,undefined,'ground',kraft)
  for(const s of sides){
    g.box(0,.422,s*.12,.541,.008,.235,0xe2a469)
    g.box(s*.278,.292,0,.004,.132,.071,tape)
    g.box(s*.165,.003,0,.019,.43,.484,0x8c6146)
    g.box(s*.165,.004,0,.012,.432,.486,0xf7dfbf)
    const f=g.at(0,0,s*.242,s>0?0:PI)
    f.box(0,.142,0,.223,.161,.004,0xf3dfb8)
    f.box(-.067,.213,.003,.055,.068,.005,0xb74334)
    for(let j=0;j<4;j++)f.box(.044,.277-j*.018,.003,.081-.007*j,.007,.004,0x826049)
    for(let j=0;j<13;j++)f.box(-.09+j*.011,.158,.003,j%3?.007:.003,.028,.004,0x573833)
    const side=g.at(s*.279,0,0,s*PI*.5)
    for(const x of [-.13,-.078]){
      side.box(x,.223,0,.011,.074,.004,0x754636)
      side.tri([x-.02,.291,.003],[x+.02,.291,.003],[x,.327,.003],0x754636)
    }
    side.box(-.104,.211,0,.093,.01,.004,0x754636)
  }
  g.box(0,.43,0,.546,.002,.07,tape)
  g.box(0,.432,0,.526,.001,.004,0xa26a47)
  g.box(0,.43,.117,.171,.002,.103,0xf7e7c4)
  for(let j=0;j<9;j++)g.box(-.066+j*.011,.433,.117,j%4?.006:.003,.001,.051,0x473838)
}

function hamper(g:Build){
  const n=24,reed=0xcf9051,reed2=0xf4c57b,wrap=0x8f4832
  // Stagger the warp in each row so the weave has a real silhouette.
  const point=(i:number,j:number,h:number):Pt=>{
    const r=.201+.19*h+.006*((i+j)%2?1:-1)
    return [sin(TAU*i/n)*r,h,cos(TAU*i/n)*r]
  }
  g.post(0,0,0,.201,.026,reed,n)
  for(let i=0;i<n;i++){
    g.rod(point(i,0,.02),point(i,0,.351),.0115,reed2,K.plain,5)
    for(let j=0;j<11;j++){
      const y=.017+j*.03,a=y+.0275
      g.quad(point(i,j,y),point(i+1,j,y),point(i+1,j,a),point(i,j,a),
        j===8?wrap:j===9?0x347575:j%2?0xe4ab60:reed)
    }
    for(const h of [.022,.345,.362]){
      const f=(j:number):Pt=>[(.203+.193*h)*sin(TAU*j/n),h,(.203+.193*h)*cos(TAU*j/n)]
      g.rod(f(i),f(i+1),.014,h===.345?reed2:wrap,K.plain,6)
    }
  }
  for(const s of sides){
    const f=(j:number):Pt=>[.117*cos(j*PI/10),.347+.085*sin(j*PI/10),s*(.252+.027*sin(j*PI/10))]
    for(let i=0;i<10;i++)g.rod(f(i),f(i+1),i<3||i>6?.013:.017,i<3||i>6?reed2:0x36746f,0,7)
  }
}

export function itemKit(city:City){
  const designs=new Map<ThingKind,T.BufferGeometry>()
  const makers={ball:beachBall,cone,box:parcel,basket:hamper}
  return (type:ThingKind)=>{
    let mesh=designs.get(type)
    if(!mesh){
      const set=new GeometrySet(city.space,city.studio.atlas,true)
      makers[type](new Build(set))
      mesh=set.get(0,0,0).finish()
      designs.set(type,mesh)
    }
    const obj=new T.Mesh(mesh,city.studio.scenery)
    obj.name=labels[type]
    obj.visible=false
    obj.receiveShadow=obj.castShadow=true
    city.dynamic.add(obj)
    return obj
  }
}

export type LoosePose={
  id:string,pos:Pt,vel:Pt,q:[number,number,number,number],
  spin:number,lean:number,angular:number,yaw:number,idle:number,wet:boolean,grounded:boolean,toppled?:boolean
}
// Position is the lowest point of an upright object. Props are deliberately
// kept out of Space.dynamic: the player pushes through, even at a blocked wall.
export class LooseItem {
  readonly pos:T.Vector3
  private readonly bundle=[this]
  readonly vel=vec()
  readonly radius:number
  private height:number
  private bounce:number
  private drag:number
  private spin=0
  private lean=0
  private angular=0
  private yaw=0
  private cooldown=0
  private idle=0
  private grounded=true
  wet=false
  toppled=false
  private active=false
  readonly key:string
  get label(){return labels[this.type]}
  get changed(){return this.toppled||this.wet||this.active||this.pos.distanceToSquared(this.home)>.0036}
  private get reach(){return this.toppled?.353:this.radius}
  private get extent(){return this.toppled&&this.lean>1.31?.458:this.height}
  constructor(private city:City,private cue:GameCue,public type:ThingKind,readonly home:T.Vector3,
    readonly mesh:T.Mesh,private phase:number){
    this.pos=home.clone()
    this.key=type+'/'+home.toArray().map(x=>x.toFixed(3)).join('/')
    ;[this.radius,this.height,this.bounce,this.drag]=dims[type]
    this.reset()
  }
  reset(){
    recoveryFor(this.city).forget(this)
    this.pos.copy(this.home);this.vel.set(0,0,0)
    this.spin=this.lean=this.angular=this.cooldown=this.idle=0
    this.yaw=.31*sin(this.phase)
    this.toppled=this.wet=this.active=false
    this.grounded=true
    this.mesh.rotation.set(0,this.yaw,0,'YXZ')
    this.mesh.position.copy(this.home)
    if(this.type==='ball')this.mesh.position.y+=this.radius
  }
  returnIfClear(eye?:T.Vector3){
    const {x,y,z}=this.home,r=this.radius
    if(eye&&eye.distanceToSquared(this.home)<(r+1.5)**2)return
    if(!recoveryFor(this.city).occupied(x,y,z,r,this.height,this)&&!this.city.space.dynamic.some(b=>
      b.active&&b.solid&&b.top>y&&b.bottom<y+this.height&&b.contains(x,z,r)))this.reset()
  }
  snapshot():LoosePose{
    return {id:this.key,pos:this.pos.toArray(),vel:this.vel.toArray(),q:this.mesh.quaternion.toArray(),
      spin:this.spin,lean:this.lean,angular:this.angular,yaw:this.yaw,idle:this.idle,wet:this.wet,grounded:this.grounded,toppled:this.toppled}
  }
  restore(data:LoosePose){
    if(data.id!==this.key||!Array.isArray(data.pos)||!Array.isArray(data.vel)||!Array.isArray(data.q)||
      data.pos.length!==3||data.vel.length!==3||data.q.length!==4||
      ![...data.pos,...data.vel,...data.q,data.spin,data.lean,data.angular,data.yaw,data.idle].every(Number.isFinite))return
    const [x,y,z]=data.pos
    if(abs(x)>269||abs(z)>242||y<WATER-3||y>110||hypot(...data.vel)>36||abs(hypot(...data.q)-1)>.04)return
    recoveryFor(this.city).forget(this)
    this.pos.fromArray(data.pos);this.vel.fromArray(data.vel)
    this.mesh.quaternion.fromArray(data.q).normalize()
    this.toppled=this.type==='cone'&&data.toppled===true
    this.spin=clamp(data.spin,-12,12);this.lean=clamp(data.lean,-.92,this.toppled?1.93:.92)
    this.angular=clamp(data.angular,-16,16);this.yaw=data.yaw
    this.idle=clamp(data.idle,0,30)
    this.wet=data.wet===true;this.grounded=data.grounded===true
    this.active=true
    this.present(this.city.studio.camera.position)
  }
  pulse(source:T.Vector3,radius:number,power:number){
    const d=this.pos.distanceTo(source)
    if(d>=radius)return false
    const k=min(14,power)*(1-d/radius)**.74
    if(k<.1)return false
    const x=this.pos.x-source.x,z=this.pos.z-source.z,r=hypot(x,z)
    const nx=r>.01?x/r:sin(this.phase),nz=r>.01?z/r:cos(this.phase)
    this.kick(nx,nz,nx*k,nz*k,0)
    this.vel.y=max(this.vel.y,k*.27)
    this.grounded=false
    return true
  }
  private tap(speed:number){
    if(this.cooldown<=0&&speed>.58){
      this.cue(this.type,this.pos,min(14,speed))
      this.cooldown=.145
    }
  }
  private kick(nx:number,nz:number,vx:number,vz:number,amount:number){
    const v=this.vel,dv=max(0,(vx-v.x)*nx+(vz-v.z)*nz)
    const strength=min(15,dv*(1+this.bounce*.83)+.17)
    v.x+=nx*strength;v.z+=nz*strength
    this.pos.x+=nx*amount;this.pos.z+=nz*amount
    this.active=true;this.idle=0
    if(strength<.55)return
    this.tap(dv)
    if(this.grounded||this.wet){
      const power=this.type==='ball'?.52:this.type==='cone'?.29:.206
      v.y=min(5.4,dv*power)
    }
    const side=vx*nz-vz*nx>=0?1:-1
    if(this.type==='cone'&&dv>4.24&&!this.toppled){
      this.toppled=true
      this.yaw=Math.atan2(nx,nz)
      this.angular=min(9,dv*1.13)
    }else this.angular=side*min(this.toppled?2.1:9,dv*1.13)
    this.spin=side*min(this.toppled?2.31:7.6,dv*.88)
  }
  private actor(person:Person,cars:DriverView[]){
    const p=this.pos,r=this.reach,actor=person.pos
    const dx=p.x-actor.x,dz=p.z-actor.z,range=.304+r
    if(person.motion.state!=='drive'&&abs(dx)<range&&abs(dz)<range&&p.y<actor.y+1.39&&actor.y<p.y+this.extent){
      const d=hypot(dx,dz)
      if(d<range){
        const vx=person.vel.x,vz=person.vel.z
        const nx=d>.001?dx/d:sin(person.yaw),nz=d>.001?dz/d:cos(person.yaw)
        this.kick(nx,nz,vx,vz,range-d+.002)
      }
    }
    for(const car of cars){
      const x=p.x-car.pos.x,z=p.z-car.pos.z
      if(abs(x)>4||abs(z)>4||car.pos.y>p.y+this.extent||car.pos.y+1.5<p.y||car.body?.active===false)continue
      const c=cos(car.yaw),s=sin(car.yaw),w=car.body?.hw??.81,h=car.body?.hd??1.85
      const a=x*c-z*s,b=x*s+z*c
      if(abs(a)>w+r||abs(b)>h+r)continue
      let u=a-clamp(a,-w,w),v=b-clamp(b,-h,h)
      if(!u&&!v){
        if(w-abs(a)<h-abs(b))u=a<0?-.001:.001
        else v=b<0?-.001:.001
      }
      const d=hypot(u,v)
      if(d<r)this.kick((u*c+v*s)/d,(v*c-u*s)/d,s*car.speed,c*car.speed,r-d+.003)
    }
  }
  private resolve(other:LooseItem){
    const p=this.pos,q=other.pos,r=this.reach+other.reach
    const x=q.x-p.x,z=q.z-p.z
    if(abs(x)>=r||abs(z)>=r||p.y+this.extent<q.y||q.y+other.extent<p.y)return
    const d=hypot(x,z)
    if(d>=r)return
    const nx=d>.001?x/d:1,nz=d>.001?z/d:0,gap=(r-d)/2+.001
    p.x-=nx*gap;p.z-=nz*gap;q.x+=nx*gap;q.z+=nz*gap
    other.active=true
    const v=this.vel,u=other.vel,closing=(v.x-u.x)*nx+(v.z-u.z)*nz
    if(closing<=0)return
    const k=closing*.5*(1+max(this.bounce,other.bounce))
    v.x-=nx*k;v.z-=nz*k;u.x+=nx*k;u.z+=nz*k
    other.spin=k;this.spin=-k
    other.tap(closing)
  }
  private advance(dt:number,t:number){
    const {city,pos:p,vel:v,radius:r}=this,space=city.space
    const x=p.x,z=p.z,dx=v.x*dt,dz=v.z*dt
    const wall=space.move(p,dx,dz,this.reach,this.extent,.096)
    if(wall&&wall.feature!=='vehicle'){
      const gapX=p.x-x-dx,gapZ=p.z-z-dz,length=hypot(gapX,gapZ)
      if(length>.0001){
        const nx=gapX/length,nz=gapZ/length
        const impact=max(0,-nx*v.x-nz*v.z)
        v.x+=nx*impact*(1+this.bounce)
        v.z+=nz*impact*(1+this.bounce)
        this.tap(impact)
      }
    }
    const hit=space.ground(p.x,p.z,p.y+.105,undefined,false)
    let ground=hit.height
    if(ground>WATER)ground+=hit.body?.surface==='road'?.021:.014
    const floating=ground<WATER-.07&&p.y+v.y*dt<WATER+(this.wet?.183:.018)
    if(floating){
      if(!this.wet){
        const impact=sat(-v.y/8)
        city.studio.splash(p.x,p.z,.25+.56*impact)
        this.cue('splash',p,.14+.56*impact)
        v.y*=.16
      }
      const f=t*1.96+this.phase
      const y=WATER-(this.toppled?.142:this.height*.31)+.031*sin(f)
      v.y+=((y-p.y)*43-8*v.y)*dt
      v.x=damp(v.x,.18+.115*sin(f*.33),2.1,dt)
      v.z=damp(v.z,.108*cos(.36*f),2.1,dt)
      this.grounded=false
    }else{
      const friction=Math.exp(-(this.grounded?this.drag:.33)*dt)
      v.x*=friction;v.z*=friction;v.y-=15.8*dt
    }
    p.y+=v.y*dt
    if(!floating){
      this.grounded=p.y<=ground+.0001
      if(this.grounded){
        p.y=ground
        if(-v.y>1.14){this.tap(-v.y);v.y=-v.y*this.bounce}
        else v.y=0
      }
    }
    this.wet=floating
    if(this.type==='ball'){
      const l=hypot(dx,dz)
      if(l>.00001){
        axis.set(dz/l,0,-dx/l)
        this.mesh.quaternion.premultiply(delta.setFromAxisAngle(axis,l/r*(this.grounded?1:.62))).normalize()
      }
    }else{
      this.yaw+=this.spin*dt
      this.spin*=Math.exp(-(this.wet?1.98:3.56)*dt)
      const target=this.toppled?fallenCone:0
      this.angular+=(-57*(this.lean-target)-(this.toppled?12.1:6)*this.angular)*dt
      this.lean=clamp(this.lean+this.angular*dt,-.92,this.toppled?1.93:.92)
      const wave=this.wet?.092*sin(this.phase+t*2.36):0
      this.mesh.rotation.set(this.lean+wave,this.yaw,wave-(this.toppled?0:.28*this.lean),'YXZ')
    }
    const rest=this.toppled?fallenCone:0
    if(this.grounded&&!this.wet&&v.lengthSq()<.00032&&abs(this.angular)+abs(this.spin)+abs(this.lean-rest)<.012){
      this.active=false;v.set(0,0,0)
      if(this.type!=='ball'){
        this.lean=rest
        this.mesh.rotation.set(rest,this.yaw,0,'YXZ')
      }
    }
  }
  update(dt:number,t:number,person:Person,cars:DriverView[],others:LooseItem[],shade:ContactShadows){
    const p=this.pos,s=this.city.studio,cam=s.camera.position
    const dist=p.distanceToSquared(person.pos)
    this.cooldown-=dt
    if(dist<55*55)this.actor(person,cars)
    if(this.active){
      for(const other of others)if(other!==this)this.resolve(other)
      this.advance(dt,t)
      // A floating parcel can drift up against the edge of the playable
      // lake. Leave it there until the ordinary unseen reset, rather than
      // teleporting it back while the player is still on the bank.
      if(!Number.isFinite(p.x+p.y+p.z))this.reset()
      else if(this.wet&&(abs(p.x)>258||abs(p.z)>230)){
        this.active=false
        this.vel.set(0,0,0)
      }
    }
    if(this.toppled||this.wet||p.distanceToSquared(this.home)>.0036){
      const policy=recoveryFor(this.city)
      this.idle=Math.min(30,this.idle+dt)
      if(policy.ready(this,this.home,dt,'loose',person.pos,this.bundle))this.returnIfClear()
    }else if(this.idle>0){
      this.idle=0
      recoveryFor(this.city).forget(this)
    }
    this.present(cam)
    this.shadow(shade)
  }
  shadow(shade:ContactShadows){
    const p=this.pos
    if(this.mesh.visible&&this.grounded&&!this.wet)shade.add(p.x,p.y,p.z,this.reach*1.66,this.reach*1.46)
  }
  present(cam:T.Vector3,zoom=1){
    const p=this.pos,q=this.city.studio.quality
    const reach=compact?(q===0?86:q===1?96:116):q===0?96:q===1?142:180
    const distance=p.distanceToSquared(cam)
    this.mesh.visible=distance<(reach*zoom)**2
    if(!this.mesh.visible)return
    this.mesh.position.copy(p)
    if(this.type==='ball')this.mesh.position.y+=this.radius
    else if(this.toppled){
      const s=abs(sin(this.lean))
      this.mesh.position.x-=.218*s*sin(this.yaw)
      this.mesh.position.z-=.218*s*cos(this.yaw)
      this.mesh.position.y+=max(.231*s,.048*s-.638*cos(this.lean))
    }
    else if(this.grounded)this.mesh.position.y+=abs(sin(this.lean))*this.radius
  }
}
