import {Mesh, type Vector3,type BufferGeometry} from 'three'
import type {Campus} from './campus-api'
import {Build,GeometrySet,K} from './geometry'
import {FX,type Stamps} from './effects-batch'
import {Body} from './space'
import {PI,abs,sin,vec,clamp,max,smooth} from './math'

type Site={name:string,pos:Vector3,yaw:number}
type Closure=Site&{body:Body,mesh?:Mesh}
type Lamp=Site&{left:number,mesh?:Mesh,public:boolean}
const road=(name:string,x:number,z:number,yaw:number):Closure=>{
  const body=new Body(x,z,1.53,.26,0,1.2,yaw,'metal','gate')
  body.name='storm:lane'
  body.camera=body.active=false
  body.noClimb=true
  return {name,pos:vec(x,0,z),yaw,body}
}
const station=(name:string,x:number,z:number,yaw:number):Lamp=>({name,pos:vec(x,0,z),yaw,left:0,public:true})
const ink=0x113750,yellow=0xffb22f,white=0xfafff7,copper=0xda6927
const sides=[-1,1]
// The open lane is on local +X. Both faces indicate the same world-space
// direction, including for a driver approaching from the opposite side.
function barrier(g:Build){
  for(const s of sides){
    g.bevel(s*1.16,0,0,.392,.083,.523,ink,K.rubber)
    g.box(s*1.16,.083,0,.105,.996,.111,white,K.enamel)
    g.box(s*1.16,.14,0,.109,.15,.114,copper,K.enamel)
    g.post(s*1.16,1.062,0,.091,.136,yellow,8,K.spark,.076)
    g.post(s*1.16,1.19,0,.078,.022,ink,8,K.enamel)
  }
  g.bevel(0,.41,0,3.06,.636,.129,ink,K.lacquer,.04)
  for(const s of sides){
    const d=s*.072
    for(const y of [.439,.952])g.box(0,y,d,2.922,.065,.016,yellow,K.spark)
    for(let i=-2;i<=2;i++)for(const j of sides)
      g.beam([.53*i-.12,.732+j*.155,d],[.53*i+.12,.732,d],.076,.04,white,K.spark)
  }
}
function lantern(g:Build){
  g.bevel(0,0,0,.48,.12,.48,ink,K.rubber)
  g.bevel(0,.109,0,.368,.403,.312,0x47b9c9,K.lacquer)
  g.bevel(0,.475,0,.396,.074,.349,ink,K.enamel)
  g.post(0,.513,0,.043,.49,0x80d1d9,8,K.enamel)
  for(const y of [.938,1.224])g.post(0,y,0,.213,.048,ink,10,K.enamel)
  g.post(0,.984,0,.165,.243,0xffdc89,10,K.enamel)
  g.post(0,1.272,0,.145,.057,yellow,10,K.enamel,.08)
  for(const s of sides){
    g.box(0,.26,s*.158,.221,.047,.015,white,K.spark)
    g.box(0,.175,s*.159,.048,.218,.016,white,K.spark)
    for(const a of sides)g.rod([a*.128,.953,s*.127],[a*.128,1.25,s*.127],.013,ink,K.enamel)
  }
}

export class StreetResponse{
  readonly lanes=[road('山海大道',53,-62.12,PI/2),road('西岸环线',-84.16,-34,PI),road('六和阁外环',205,-16,0)]
  readonly open:Closure[]=[]
  readonly lamps:Lamp[]=[]
  private stations=[station('山海大道',48,-58.61,PI),station('西市长街',-62,-107.94,0),
    station('六和阁东街',201.72,-16,PI/2),station('南埠码头',-126,18,PI),station('莲池北岸',-4.3,-34,0)]
  private stand?:BufferGeometry
  private head?:BufferGeometry
  private retry=0
  constructor(private h:Campus){}
  private model(item:Lamp|Closure,box:boolean){
    const city=this.h.g.city
    const create=(paint:(g:Build)=>void)=>{
      const geo=new GeometrySet(city.space,city.studio.atlas,true)
      paint(new Build(geo))
      return geo.get(0,0,0).finish()
    }
    const geo=box?(this.stand??=create(barrier)):(this.head??=create(lantern))
    const mesh=item.mesh??=new Mesh(geo,city.studio.scenery)
    mesh.name=box?'暴雨 · 半幅绕行':'停电 · 应急照明'
    mesh.position.copy(item.pos)
    mesh.rotation.y=item.yaw
    mesh.receiveShadow=true
    city.interactives.add(mesh)
  }
  private placeRoad(r:Closure){
    const {g,pos}=this.h,{space}=g.city
    const {body:b,pos:p}=r
    if(b.active)return
    const hit=space.ground(p.x,p.z,.32,undefined,false)
    if(!hit.body||hit.body.surface!=='road'||hit.height<-.05)return
    p.y=b.bottom=hit.height;b.top=p.y+1.2
    if(abs(pos.y-p.y)<2.2&&b.contains(pos.x,pos.z,2.8))return
    // Do not bring up a barricade under a passer-by or between two axles.
    for(const o of space.dynamic){
      if(o.active&&o.top>b.bottom&&o.bottom<b.top&&abs(o.x-b.x)<b.ex+o.ex+.25&&abs(o.z-b.z)<b.ez+o.ez+.25)return
    }
    for(const s of [-1,0,1]){
      if(space.obstacle(p.x+s*b.c,p.y+.025,p.z-s*b.s,.54,.99))return
    }
    this.model(r,true)
    b.active=true
    space.dynamic.push(b)
    this.open.push(r)
    this.h.call('action:pin','storm:'+r.name,p,'event',r.name+' · 半幅绕行')
  }
  deploy(storm:boolean){
    this.retry=0
    if(storm){
      for(const b of this.lanes)this.placeRoad(b)
      return
    }
    const {space}=this.h.g.city
    for(const s of this.stations){
      const p=s.pos
      const hit=space.ground(p.x,p.z,.37,undefined,false)
      if(!hit.body||hit.height<-.1||space.obstacle(p.x,hit.height+.03,p.z,.31,1.52))continue
      p.y=hit.height
      this.model(s,false)
      this.lamps.push(s)
      this.h.call('action:pin','backup:'+s.name,p,'event',s.name+' · 应急灯')
    }
    this.uniforms()
  }
  clear(){
    const {city,studio:{u}}=this.h.g
    const dynamic=city.space.dynamic
    for(const r of this.open){
      r.mesh!.removeFromParent()
      r.body.active=false
      const i=dynamic.indexOf(r.body)
      if(i>=0)dynamic.splice(i,1)
      this.h.call('action:pin','storm:'+r.name,null,'event')
    }
    for(const lamp of this.lamps){
      lamp.mesh!.removeFromParent()
      if(lamp.public)this.h.call('action:pin','backup:'+lamp.name,null,'event')
      lamp.left=0
    }
    this.open.length=this.lamps.length=0
    u.portableLight.value=u.backupCount.value=0
    for(const v of u.backupLights.value)v.set(0,0,0,0)
  }
  temporary(p:Vector3,seconds=180){
    if(!p||!Number.isFinite(p.x+p.y+p.z+seconds)||seconds<=0||abs(p.x)>286||abs(p.z)>250||p.y< -4||p.y>119)return false
    let lamp=this.lamps.find(l=>l.pos.distanceToSquared(p)<1.55)
    if(!lamp){
      if(this.lamps.length>=this.stations.length+6){
        const i=this.lamps.findIndex(l=>!l.public)
        if(i<0)return false
        this.lamps.splice(i,1)[0].mesh!.removeFromParent()
      }
      lamp={name:'临时灯',pos:vec().copy(p),yaw:this.h.g.walker.yaw,left:0,public:false}
      this.model(lamp,false)
      this.lamps.push(lamp)
    }
    lamp.left=clamp(seconds,1,900)
    this.uniforms()
    return true
  }
  private uniforms(){
    const {u}=this.h.g.studio,lights=u.backupLights.value
    let count=0
    // Lit lamps take precedence, then the low-power wayfinding beacons.
    // At most six sources can affect a surface in any one frame.
    for(const lit of [true,false]){
      for(const l of this.lamps){
        if((l.left>0)!==lit||count===lights.length)continue
        const p=l.pos
        lights[count++].set(p.x,p.y+1.127,p.z,lit?1:.165)
      }
    }
    u.backupCount.value=count
  }
  update(dt:number,storm:boolean){
    const h=this.h,p=h.pos
    if(storm){
      if(this.open.length<this.lanes.length&&(this.retry-=dt)<=0){
        this.retry=.44
        for(const r of this.lanes)this.placeRoad(r)
      }
      return
    }
    let changed=false
    for(let i=this.lamps.length-1;i>=0;i--){
      const l=this.lamps[i]
      if(l.left>0&&(l.left=max(0,l.left-dt))===0){
        changed=true
        if(!l.public){
          l.mesh!.removeFromParent();this.lamps.splice(i,1)
          continue
        }
      }
      if(!l.public||l.left||!h.playable||h.g.active||!h.g.walker.canBoard||l.pos.distanceToSquared(p)>2.4**2)continue
      h.offer('点亮'+l.name+'应急灯 · 60 秒',()=>{
        if(!this.lamps.includes(l)||l.left>0||l.pos.distanceToSquared(h.pos)>2.4**2)return
        l.left=60
        this.uniforms()
        h.cue('play:chime',l.pos);h.g.walker.greet('pick',l.pos)
        h.say(l.name+'应急灯已亮 · 60 秒')
      },47)
    }
    if(changed)this.uniforms()
  }
  // Wet lane drag is independent of steering grip. Moving round the
  // chevrons on the dry half of this road removes the additional resistance.
  flooded(p:Vector3){
    if(p.y<-.13||p.y>.74)return false
    for(const r of this.open){
      const b=r.body,x=p.x-b.x,z=p.z-b.z
      if(abs(x*b.c-z*b.s)<1.76&&abs(x*b.s+z*b.c)<7.2)return true
    }
    return false
  }
  nearby(p:Vector3,range:number){
    return this.open.find(r=>r.pos.distanceToSquared(p)<range*range)
  }
  paint(fx:Stamps,t:number){
    const eye=this.h.g.studio.camera.position
    for(const r of this.open){
      const b=r.body,p=r.pos
      if(p.distanceToSquared(eye)>81**2)continue
      for(const s of sides){
        const x=b.x+s*1.16*b.c,z=b.z-s*1.16*b.s
        const glow=.71+.24*sin(5.8*t+s)
        fx.add(FX.glow,x,p.y+1.148,z,.64,.57,0,0xffb52c,glow)
        fx.add(FX.foam,x,p.y+.039,z,.82,.19,-r.yaw,0xffc46b,.38*glow)
      }
      for(let j=0;j<7;j++){
        const a=t*.38+j*.157,k=(a-Math.floor(a))*13-6.5
        const x=b.x+b.s*k+.53*b.c*sin(j),z=b.z+b.c*k-.53*b.s*sin(j)
        fx.add(FX.foam,x,p.y+.043,z,1.25,.29,-r.yaw,0xb1e4ee,.49*(1-smooth(4.6,6.5,abs(k))))
      }
    }
    for(const l of this.lamps){
      const p=l.pos
      if(p.distanceToSquared(eye)>90**2)continue
      const on=l.left>0,v=on?1:.5+.21*sin(t*3.3)
      fx.add(FX.glow,p.x,p.y+1.13,p.z,.93,.96,0,on?0xffcd62:0x74efff,v)
      for(const s of sides)fx.add(FX.glow,p.x+s*.165,p.y+1.12,p.z,.23,.36,0,0xffdf8f,v)
      if(on)fx.add(FX.glint,p.x,p.y+1.28,p.z,.081,.134,t*.59,0xffdf81,.87)
    }
  }
}
