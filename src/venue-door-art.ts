import {InstancedBufferAttribute,InstancedMesh,Matrix4,type Group} from 'three'
import type {City} from './city'
import type {Venue} from './venue-plans'
import type {Body} from './space'
import {Build,GeometrySet,K} from './geometry'
import {sin,cos,blend} from './math'
import {rosette} from './ornament'
import {doorHeight as height,doorWidth as width,ends,jambDepth,type DoorEnd} from './venue-door'

const ink=0x183850,gilt=0xe0b676,cream=0xfff2d9,half=width/2,sides=[-1,1]
export interface Gate{end:DoorEnd;leaves:Body[];index:number}
// The side pockets stay mounted to the wall when the two leaves retract.
// Keep relief on the outer skin; nothing protrudes into the portal opening.
function panel(f:Build,x:number,id:string,col:number){
  const g=f.at(x,1.143,.193)
  if(id==='clinic'){
    g.bevel(0,-.832,-.017,.692,1.675,.038,0xc7e4d6,K.enamel,.018)
    g.tube([0,0,.021],[0,0,.033],.253,.241,cream,24,K.enamel)
    g.bevel(0,-.056,.045,.334,.112,.024,col,K.enamel,.011)
    g.bevel(0,-.168,.046,.112,.336,.024,col,K.enamel,.011)
    for(const s of sides)for(let k=0;k<3;k++)
      g.box(0,s*(.454+k*.076),.03,.527-k*.084,.027,.018,col,K.panel)
  }else if(id==='station'){
    for(const s of sides){
      g.beam([0,s*.565,.023],[-.284,s*.279,.023],.032,.03,gilt,K.bronze)
      g.beam([0,s*.565,.023],[.284,s*.279,.023],.032,.03,gilt,K.bronze)
      g.box(.278*s,-.276,.023,.032,.559,.03,gilt,K.bronze)
      for(const j of sides)g.tube([.241*j,.669*s,.008],[.241*j,.669*s,.055],.041,.027,gilt,10,K.bronze)
    }
    g.tube([0,0,-.015],[0,0,.015],.219,.219,0x492323,16,K.wood)
    rosette(g,0xffcd70,.193,.019)
  }else if(id==='impound'){
    for(const s of sides){
      for(let i=0;i<3;i++){
        const y=.292-i*.233
        g.beam([.234*s,y,.017],[0,y-.139,.017],.071,.042,0xffc14c,K.enamel)
      }
      for(let j=0;j<5;j++)g.box(0,(.475+j*.063)*s,.013,.5,.027,.024,ink,K.panel)
    }
  }else{
    for(const s of sides){
      g.beam([0,.268,.006],[s*.227,0,.006],.028,.031,gilt,K.bronze)
      g.beam([0,-.268,.006],[s*.227,0,.006],.028,.031,gilt,K.bronze)
    }
    g.tube([0,0,0],[0,0,.01],.099,.098,cream,8,K.lamp)
  }
}
// Put both sides of the door in front of the original building fabric.
// The side pockets and lintel meet the edges of the optical aperture.
export function doorway(g:Build,v:Venue,outside:boolean,index=0):Gate{
  const end=outside?ends(v).outside:ends(v).room
  const f=new Build(g.geo,...end.floor,end.yaw),col=v.accent
  const depth=outside?jambDepth(v)+.025:.117
  const curb=end.floor[1]-g.y
  if(outside&&curb>0){
    // Match the raised street edge under the south-facing shopfronts.
    // The outside and inside floors meet exactly at the optical plane.
    f.block(0,-curb,(.223-depth)/2,4.23,curb,.223+depth,0xb0b7bf,K.paving,'ground','stone')
    f.box(0,-.037,.224,4.23,.026,.007,gilt,K.bronze)
  }
  const leaves:Body[]=[]
  for(const s of sides){
    const x=s*(half+.543)
    f.box(x,0,-depth/2,1.086,height+.099,depth,ink,K.panel)
    f.box(x,0,.101,1.086,height+.099,.066,blend(col,ink,.23),K.lacquer)
    f.bevel(x,.214,.148,.791,1.875,.048,ink,K.panel,.019)
    f.box(x,.296,.175,.677,1.702,.023,col,K.enamel)
    for(const i of sides){
      f.box(x+.393*i,.193,.167,.027,1.889,.036,gilt,K.bronze)
      f.box(x,.385+(i+1)*.753,.193,.67,.035,.013,gilt,K.bronze)
    }
    panel(f,x,v.id,col)
    f.box(s*(half+.04),0,.118,.079,height,.059,gilt,K.bronze)
    f.box(s*(half+.072),.024,.151,.022,height-.046,.012,0xd0f9ff,K.lamp)
    const jamb=f.collider(x,-.014,.088-depth/2,1.086,height+.127,depth+.176,'wall','wood')
    jamb.noClimb=true
    const b=f.collider(s*half/2,-.006,.024,half,height+.012,.083,'gate','wood')
    b.name='storefront:'+v.id;b.noClimb=true
    leaves.push(b)
  }
  f.box(0,height,-depth/2+.084,4.237,.211,depth+.168,ink,K.lacquer)
  f.box(0,height+.058,.174,4.284,.044,.047,gilt,K.bronze)
  f.box(0,height+.007,.038,width,.024,.085,cream,K.lamp)
  f.collider(0,height,-depth/2+.097,4.211,.517,depth+.194,'wall','wood').noClimb=true
  if(!outside){
    // A backstop outside the walkable floor keeps loose props in the room.
    // The visitor crosses at z=0 before its capsule ever reaches this lip.
    const b=f.collider(0,-.115,-.461,width,height+.143,.041,'gate','wood')
    b.noClimb=true;b.camera=false
    f.sign(0,height+.245,-.024,1.261,.329,'出口',cream,0x0a7b77,'plate')
    f.flat(0,.009,.918,2.428,1.581,col,K.cloth)
    for(const s of sides)f.beam([0,.017,.517],[s*.42,.017,.862],.095,.009,cream,K.enamel)
  }
  return {end,leaves,index}
}

// One instanced street draw, plus one pair on the loaded room floor.
// Collision follows the width still exposed between the fixed pockets.
export class DoorLeaves{
  private street:InstancedMesh
  private room:InstancedMesh
  private matrix=new Matrix4()
  constructor(city:City,front:Group,gates:Gate[]){
    const set=new GeometrySet(city.space,city.studio.atlas,true),f=new Build(set)
    f.box(0,0,.019,half,height,.047,ink,K.lacquer)
    f.box(0,.24,.043,half-.112,1.879,.017,gilt,K.bronze)
    f.box(0,.285,.054,half-.191,1.792,.019,0x3c7081,K.coloredGlass)
    for(const y of [.505,1.682])f.box(0,y,.066,half-.181,.029,.015,cream,K.enamel)
    for(const s of sides)f.box(.304*s,.286,.068,.031,1.784,.014,ink,K.panel)
    f.box(0,1.023,.064,half-.172,.086,.019,0xc4e8e9,K.enamel)
    f.post(0,.772,.106,.019,.602,gilt,8,K.gold)
    for(const y of [.792,1.355])f.rod([0,y,.063],[0,y,.105],.022,gilt,K.bronze)
    const geo=set.get(0,0,0).finish()
    geo.setAttribute('boxSpan',new InstancedBufferAttribute(new Float32Array(gates.length*6).fill(1),3))
    this.street=new InstancedMesh(geo,city.studio.scenery,gates.length*2)
    this.room=new InstancedMesh(geo,city.studio.scenery,2)
    this.street.name='店铺 · 外侧滑门';this.room.name='店铺 · 内侧滑门'
    for(const m of [this.street,this.room]){
      m.receiveShadow=true
      m.frustumCulled=false
    }
    front.add(this.street)
    city.studio.worldPass?.batch(this.street)
    for(const gate of gates)this.place(gate,0,this.street)
  }
  show(group:Group,gate:Gate){
    group.add(this.room)
    this.place(gate,0,this.room)
  }
  hide(){this.room.removeFromParent()}
  move(street:Gate,room:Gate,fraction:number){
    this.place(street,fraction,this.street)
    this.place(room,fraction,this.room)
  }
  private place(gate:Gate,t:number,m:InstancedMesh){
    const {floor:[x,y,z],yaw}=gate.end,c=cos(yaw),s=sin(yaw)
    for(let i=0;i<2;i++){
      const sign=i?1:-1,b=gate.leaves[i]
      const dx=sign*(t+.5)*half
      this.matrix.makeRotationY(yaw).setPosition(x+c*dx,y,z-s*dx)
      m.setMatrixAt(gate.index*2+i,this.matrix)
      const u=sign*(1+t)*half/2
      b.x=x+c*u+s*.024;b.z=z-s*u+c*.024
      b.hw=(1-t)*half/2;b.active=t<1
    }
    m.instanceMatrix.needsUpdate=true
  }
}
