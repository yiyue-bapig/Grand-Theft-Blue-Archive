import * as T from 'three'
import type {City} from './city'
import {Airframe} from './airframe'
import type {VehicleDamage} from './vehicle-damage'
import type {Car} from './motors-chassis'
import type {PropWorld} from './prop-world'
import type {Roads} from './motors-roads'
import {Build,GeometrySet,K} from './geometry'
import {Body} from './space'
import {WATER} from './render'
import {recoveryFor} from './world-recovery'
import {abs,atan2,clamp,cos,damp,hypot,max,min,PI,sin,smooth,TAU,turn,vec} from './math'

const navy=0x19345c,white=0xe7f6ff,cyan=0x50edff,gold=0xffcb5c,black=0x131f35
const sides=[-1,1]
const up=vec(0,1,0)
function part(city:City,name:string,build:(g:Build)=>void){
  const geo=new GeometrySet(city.space,city.studio.atlas,true)
  build(new Build(geo))
  const mesh=new T.Mesh(geo.get(0,0,0).finish(),city.studio.scenery)
  mesh.name=name
  mesh.receiveShadow=true
  return mesh
}
function ring(g:Build,x:number,r:number,inner:number,y:number,color:number,k:number){
  for(let i=0;i<22;i++){
    const a=TAU*i/22,b=TAU*(i+1)/22
    g.quad([x+r*cos(a),y,r*sin(a)],[x+inner*cos(a),y,inner*sin(a)],
      [x+inner*cos(b),y,inner*sin(b)],[x+r*cos(b),y,r*sin(b)],color,k)
  }
}

// 特勤车使用原巡逻车底盘，金色顶牌随车身悬挂活动，离队后收回。
export function commandSign(city:City){
  return part(city,'玄龙门 · 特勤标识',g=>{
    g.bevel(0,1.636,-.516,1.032,.188,.144,navy,K.car,.025)
    g.bevel(0,1.799,-.516,1.038,.029,.145,gold,K.spark,.009)
    for(const side of sides){
      const face=g.at(0,1.636,-.516,side<0?PI:0)
      face.sign(0,.019,.074,.48,.146,'特勤',gold,-1,'plate')
      for(const s of sides)for(const x of [.28,.371]){
        const a=s*x+(s<0?-.047:0),b=a+s*.073
        face.quad([a,.039,.074],[a+.047,.039,.074],
          [b+.047,.149,.074],[b,.149,.074],gold,K.spark)
      }
    }
  })
}

// 玄鸢采用两侧环形翼舱和中央灯笼造型，旋翼与探照灯分开运动。
function kite(city:City){
  const hull=part(city,'玄龙门 · 玄鸢',g=>{
    g.oval(0,0,0,1.04,.61,1.78,white,K.car,18,9)
    g.oval(0,.13,.4,.924,.57,1.32,navy,K.car,18,8)
    g.oval(0,.17,.92,.808,.449,.85,0x286a96,K.darkGlass,14,7)
    g.post(0,-.74,.53,.398,.28,black,14,K.car)
    g.oval(0,-.761,.53,.348,.164,.348,cyan,K.spark,14,5)
    g.post(0,.61,-.53,.119,.25,gold,10,K.spark)
    for(const s of sides){
      const wing=s*1.92
      g.beam([s*.68,.12,-.85],[wing,.09,0],.21,.18,navy,K.car)
      g.beam([s*.71,.04,.94],[wing,.07,0],.14,.18,white,K.car)
      g.beam([s*.53,.07,-1.18],[s*.88,.61,-2.15],.15,.41,navy,K.car)
      g.oval(s*.88,.63,-2.15,.108,.09,.146,s<0?cyan:gold,K.spark,8,4)
      g.tube([wing,-.039,0],[wing,.21,0],1.027,1.027,navy,22,K.car,false)
      g.tube([wing,.169,0],[wing,.221,0],1.039,1.039,cyan,22,K.spark,false)
      ring(g,wing,1.028,.864,.223,white,K.car)
      ring(g,wing,1.028,.856,-.038,navy,K.car)
      ring(g,wing,.919,.861,-.044,gold,K.spark)
      g.post(wing,-.055,0,.165,.34,white,10,K.car)
      const badge=g.at(s*.951,.017,-.107,s*PI*.5)
      badge.sign(0,-.105,.076,.716,.232,'玄龙门',navy,-1,'plate')
    }
  })
  const rotor=part(city,'环翼',g=>{
    for(let i=0;i<4;i++){
      const d=g.at(0,0,0,PI*.5*i)
      d.quad([-.068,0,.12],[.121,0,.12],[.15,.032,.834],[.013,.032,.853],0x6f8eaa,K.car)
      d.quad([.013,.032,.853],[.15,.032,.834],[.157,.031,.795],[.018,.031,.799],gold,K.spark)
    }
  })
  const fans=[rotor,rotor.clone()]
  for(let i=0;i<2;i++){fans[i].position.set(sides[i]*1.92,.136,0);hull.add(fans[i])}
  const light=new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    side:T.DoubleSide,color:cyan,opacity:.12,toneMapped:false})
  const beam=new T.Mesh(new T.ConeGeometry(1,1,24,1,true),light)
  beam.name='玄鸢 · 巡查光束'
  const group=new T.Group()
  group.name='玄龙门 · 空中巡查'
  group.add(hull,beam)
  return {hull,beam,group,fans}
}

export class SkyWatch{
  private rig?:ReturnType<typeof kite>
  private readonly beamOrigin=vec()
  private readonly lightAxis=vec()
  private readonly aim=vec()
  private readonly cursor=vec()
  private readonly end=vec()
  private readonly patch=vec()
  private projected=false
  get spot(){return this.projected?this.patch:undefined}
  private spin=0
  private rise=0
  active=false
  lit=false
  get pos(){return this.rig?.hull.position}
  private hull?:Airframe
  private delay=0
  constructor(private city:City,private damage?:VehicleDamage){}
  clear(){
    if(this.hull)this.damage?.removeAircraft(this.hull)
    this.hull=undefined;this.delay=0
    this.rig?.group.removeFromParent()
    this.active=this.lit=false
    this.projected=false
    this.rise=0
  }
  update(target:T.Vector3,focus:T.Vector3,t:number,dt:number,elite:boolean,search:boolean,inside:boolean,velocity?:T.Vector3){
    this.projected=false
    if(this.delay>0){this.delay-=dt;return}
    const rig=this.rig??=kite(this.city)
    const {group,hull,beam,fans}=rig
    const p=hull.position,space=this.city.space
    if(this.hull?.wear.wrecked){
      const age=this.hull.wear.blastAge
      this.lit=this.active=beam.visible=false
      hull.rotation.z+=dt*1.8;hull.rotation.x+=dt*.47
      const ground=max(WATER,space.ground(p.x,p.z,p.y+.15,undefined,false).height)
      p.y=max(ground+.8,p.y-min(19,age*12)*dt)
      this.hull.sync(false)
      if(age>3.3){this.clear();this.delay=18}
      return
    }
    if(!this.active){
      const policy=recoveryFor(this.city)
      let ready=false
      for(let i=0;i<16;i++){
        const a=t*.6+2.4*i
        p.set(focus.x+126*sin(a),max(48,focus.y+32),focus.z+126*cos(a))
        if(abs(p.x)>284||abs(p.z)>254||policy.inView(p,9))continue
        p.y=max(p.y,space.ground(p.x,p.z,85,undefined,false).height+10)
        if(!policy.inView(p,9)){ready=true;break}
      }
      if(!ready){this.delay=.38;return}
      hull.rotation.set(0,atan2(focus.x-p.x,focus.z-p.z),0,'YXZ')
      if(this.damage){
        this.hull=new Airframe(space,hull,true)
        this.damage.aircraft.push(this.hull)
      }
      beam.visible=true;hull.castShadow=true
      this.city.dynamic.add(group)
      this.aim.copy(p);this.aim.y=focus.y
      this.active=true
    }
    const fast=velocity&&!search?clamp((hypot(velocity.x,velocity.z)-6)/17,0,1):0
    const lead=fast*(elite?.22:.17),lx=(velocity?.x??0)*lead,lz=(velocity?.z??0)*lead
    const a=t*(elite?.47:.36),r=search?16:10-3*fast
    const dx=focus.x+lx+sin(a)*r-p.x,dz=focus.z+lz+cos(a)*r-p.z
    const distance=hypot(dx,dz),arrival=smooth(17,82,distance)
    const rate=min(1,((elite?23.2:17.4)+fast*(elite?6.8:6.1)+arrival*9)*dt/max(.001,distance),dt*1.62)
    p.x+=dx*rate;p.z+=dz*rate
    const roof=space.ground(p.x,p.z,85,undefined,false).height
    const look=min(1,19/max(.01,distance))
    const ahead=space.ground(p.x+dx*look,p.z+dz*look,85,undefined,false).height
    const height=max(focus.y+17.4+sin(a*1.6)+arrival*21,roof+9.5,ahead+8,14.7)
    p.y=max(roof+3.4,p.y+clamp((height-p.y)*2.25,-9,17)*dt)
    hull.rotation.set(.044*sin(a*2)+.148*arrival,turn(hull.rotation.y,atan2(focus.x-p.x,focus.z-p.z),4.8,dt),.114*cos(a),'YXZ')
    this.hull?.sync(false)
    this.spin=(this.spin+dt*13.8)%TAU
    fans[0].rotation.y=this.spin;fans[1].rotation.y=-this.spin
    this.rise=clamp(this.rise+(distance<40?1.7:-2)*dt,0,1)
    beam.visible=this.rise>0
    if(!beam.visible){this.lit=false;this.aim.copy(p);return}
    const radius=elite?4.36:3.68,reach=search?12.4:elite?3.4:4.55
    const theta=t*1.27
    this.aim.x=damp(this.aim.x,focus.x+lx+sin(theta)*reach,3.27,dt)
    this.aim.z=damp(this.aim.z,focus.z+lz+sin(theta*1.63)*reach*.77,3.27,dt)
    const u=this.aim.x-p.x,v=this.aim.z-p.z,k=min(1,24/max(.001,hypot(u,v)))
    const x=p.x+u*k,z=p.z+v*k
    const floor=max(WATER,space.ground(x,z,p.y-.9,undefined,false).height)
    const q=this.end.set(x,floor,z)
    this.beamOrigin.set(0,-.815,.53).applyQuaternion(hull.quaternion).add(p)
    // 屋檐或较近的楼层截住光束时，让追光停在表面。
    let cut=false
    const n=Math.ceil(this.beamOrigin.distanceTo(q)/.65)
    for(let i=1;i<n;i++){
      const h=this.cursor.lerpVectors(this.beamOrigin,q,i/n)
      const b=space.obstacle(h.x,h.y,h.z,.05,.13)
      if(!b||b.feature==='vehicle'||b.feature==='tree'||b.feature==='prop')continue
      q.copy(h)
      cut=true
      break
    }
    if(!cut&&!inside&&this.rise>.05){
      this.patch.copy(q)
      this.projected=true
    }
    this.lightAxis.subVectors(this.beamOrigin,q)
    // Extend the open cone past the receiving surface. Depth testing clips
    // the slanted rim against the actual road, roof or water.
    const span=max(.001,this.lightAxis.length())
    const extra=.52+radius*hypot(this.lightAxis.x,this.lightAxis.z)/span
    const length=span+extra
    this.lightAxis.normalize()
    q.addScaledVector(this.lightAxis,-extra)
    beam.position.lerpVectors(q,this.beamOrigin,.5)
    const width=radius*length/span
    beam.scale.set(width,length,width)
    beam.quaternion.setFromUnitVectors(up,this.lightAxis)
    beam.material.color.setHex(elite?0xffd381:0x86edff)
    beam.material.opacity=(.062+.011*sin(5*t))*this.rise
    this.lit=!cut&&!inside&&this.rise>.5&&abs(target.y-floor)<2.25&&
      (target.x-x)**2+(target.z-z)**2<radius*radius
  }
}

function checkpoint(city:City){
  const mesh=part(city,'玄龙门 · 单侧临时管制',g=>{
    for(const s of sides){
      g.bevel(s*.824,0,0,.33,.135,.64,navy,K.car,.035)
      g.post(s*.824,.085,0,.066,.953,white,8,K.car)
      g.post(s*.824,.905,0,.105,.125,navy,8,K.car)
      g.post(s*.824,1.023,0,.093,.139,gold,8,K.spark)
    }
    g.bevel(0,.347,0,2.076,.411,.161,white,K.car,.027)
    for(const s of sides){
      const side=g.at(0,0,0,s<0?PI:0)
      for(let i=0;i<6;i++){
        const x=-.986+i*.319
        side.quad([x,.36,.083],[x+.152,.36,.083],[x+.336,.735,.083],[x+.185,.735,.083],i%2?navy:gold,K.car)
      }
      side.sign(0,.769,.083,1.267,.219,'玄龙门  慢行',white,navy,'plate')
    }
  })
  mesh.castShadow=true
  return mesh
}

export class RoadControl{
  private mesh?:T.Mesh
  private body?:Body
  private hold=0
  private rest=0
  get active(){return !!this.body?.active}
  get pos(){return this.mesh?.position}
  get barrier(){return this.active?this.body:undefined}
  constructor(private city:City,private roads:Roads,private props?:PropWorld){}
  clear(){
    this.mesh?.removeFromParent()
    if(this.body){
      this.body.active=false
      const list=this.city.space.dynamic,i=list.indexOf(this.body)
      if(i>=0)list.splice(i,1)
      this.body=undefined
    }
    this.hold=this.rest=0
  }
  update(car:Car|null,level:number,search:boolean,dt:number,cars:Car[],lost=false){
    if(this.body&&!this.body.active){this.clear();this.rest=level===5?6:9}
    if(level<3||!car||car.wear.disabled||search){if(this.active)this.clear();return false}
    if(this.body){
      // Passing traffic can knock the checkpoint loose as well. Do not
      // erase it just because a second car enters the neighbouring lane.
      const b=this.body,distance=this.pos!.distanceToSquared(car.pos)
      // Withdraw an unused checkpoint when a parked patrol already closes
      // the other lane. Once a car approaches, let the collision play out.
      const blocked=distance>14**2&&cars.some(o=>{
        if(!o.police||o===car||abs(o.speed)>1||abs(o.pos.y-b.bottom)>2.1)return false
        const dx=o.pos.x-b.x,dz=o.pos.z-b.z
        return abs(dx*b.s+dz*b.c)<8&&abs(dx*b.c-dz*b.s-3.5)<2.25
      })
      if((this.hold-=dt)<=0||blocked||distance>96**2){
        this.clear();this.rest=level===5?6:9
      }
      return false
    }
    if(lost||(this.rest-=dt)>0||!this.roads.nodes.length||!car.grounded||car.tumbling)return false
    this.rest=1.25
    const at=this.roads.nearest(car.pos)
    if(hypot(at.x-car.pos.x,at.z-car.pos.z)>6.5)return false
    const space=this.city.space
    // Only commit a fast road call on a long approach. Flip the entire
    // checkpoint frame together so the open lane checks remain symmetric.
    const flip=level>=4&&car.speed>12&&(car.pos.x-at.x)*cos(car.yaw)-(car.pos.z-at.z)*sin(car.yaw)>.6
    const lead=max(44,abs(car.speed)*(flip?2.65:2.24)+8)
    for(const range of [lead,lead+7,lead-7,lead+14]){
      const {node,yaw:heading}=this.roads.along(at,car.yaw,range)
      const yaw=flip?heading+PI:heading,s=sin(yaw),c=cos(yaw)
      if(hypot(node.x-car.pos.x,node.z-car.pos.z)<max(26,abs(car.speed)*1.8+4)||abs(node.x-node.z+126)<8||
        abs(node.z+64)<14&&(abs(node.x+90)<15||abs(node.x-133)<15))continue
      const x=node.x-c*1.84,z=node.z+s*1.84,y=space.ground(x,z,.55,undefined,false).height
      if(y<WATER+.8||space.obstacle(x,y+.15,z,1.15,1.13))continue
      // 另一侧留完整车宽，连同进出两段都用实车包围体检查。
      let open=true
      for(const d of [-7,-3.5,0,3.5,7]){
        if(!car.clear(node.x+1.66*c+d*s,y,node.z-1.66*s+d*c,yaw,.31)){
          open=false;break
        }
      }
      if(!open)continue
      const b=this.body=new Body(x,z,1.052,.32,y,y+1.15,yaw,'metal','rail')
      b.noClimb=true;b.name='玄龙门 · 慢行'
      space.dynamic.push(b)
      const mesh=this.mesh??=checkpoint(this.city)
      mesh.position.set(x,y,z);mesh.rotation.y=yaw
      b.giveWay=(nx,nz,speed,vx,vz)=>{
        // Invalidate the obstacle immediately without splicing the dynamic
        // collider list inside the chassis solver. Remove it next tick.
        if(!b.active||this.body!==b)return false
        b.active=false
        mesh.removeFromParent()
        this.props?.tossBarrier?.(mesh.geometry,b,nx,nz,speed,vx,vz)
        return true
      }
      this.city.dynamic.add(mesh)
      this.hold=level===5?13:11
      return true
    }
    return false
  }
}
