import {Mesh,Vector3} from 'three'
import {satchelYaw} from './spring'
import type {Kisaki,Motion} from './kisaki'
import {Build,GeometrySet,K} from './geometry'
import {Space} from './space'
import {abs,cos,PI,rgb,sin,TAU,tint,type Pt} from './math'
import {rack,type Look} from './wardrobe-catalog'

const up=new Vector3(0,1,0)
const gold=0xeabe65,pearl=0xfff1cb

function flower(g:Build,r:number,color:number,petals=5){
  for(let i=0;i<petals;i++){
    const a=i*TAU/petals
    g.oval(r*.69*sin(a),r*.69*cos(a),0,r*.44,r*.47,r*.286,color,K.petal,6,4)
  }
  g.oval(0,0,r*.197,r*.357,r*.357,r*.28,gold,K.gold,7,4)
}
function bow(g:Build,col:number){
  for(const s of [1,-1]){
    const q=g.at(0,0,0,-s*.191)
    const a:Pt=[s*.008,0,0],b:Pt=[s*.058,.029,0],c:Pt=[s*.067,-.023,0]
    const d:Pt=[s*.032,-.007,.014]
    q.tri(a,b,d,col,K.silk);q.tri(b,c,d,tint(col,1.12),K.silk)
    q.tri(c,a,d,tint(col,.79),K.silk)
    q.rod(b,c,.0019,pearl,K.silk,5)
    q.quad([s*.002,0,-.003],[s*.019,.004,-.004],[s*.041,-.053,.022],[s*.022,-.047,.021],col,K.silk)
  }
  g.oval(0,0,.006,.013,.015,.016,gold,K.gold,8,5)
  g.oval(0,0,.017,.008,.01,.009,pearl,K.enamel,7,5)
}
function collar(g:Build,i:number,col:number){
  if(i===1){bow(g.at(0,.159,.068),col);return}
  // Radii are measured from the centre of the upper thorax on the supplied
  // rig. Only the rear edge extends below the shoulder joint.
  const scarf=i===2,edge=i===3?0x396799:gold
  const point=(a:number,f:number):Pt=>{
    const wide=scarf?.082:.069+.125*f,deep=scarf?.086:.073+.074*f
    const y=.212-f*(scarf?.052:.098+.013*cos(a*2))
    return [sin(a)*wide,y+.007*sin(a),-.032+cos(a)*deep]
  }
  for(let j=0;j<24;j++){
    const a=(j+.53)*TAU/25,b=(j+1.53)*TAU/25
    const A=point(a,0),B=point(b,0),C=point(b,1),D=point(a,1)
    g.quad(A,B,C,D,col,K.cloth)
    g.rod(A,B,scarf?.012:.0065,tint(col,1.09),K.silk,6)
    g.rod(C,D,scarf?.009:.0046,edge,K.silk,6)
    g.rod(point(a,.872),point(b,.872),.0024,edge,K.silk,5)
  }
  if(scarf){
    for(const s of [-1,1]){
      const x=s*.021,base=.045+s*.017
      g.quad([x-.021,.171,.061],[x+.021,.171,.061],[x+.024,base,.117],[x-.021,base,.116],col,K.cloth)
      for(let j=0;j<7;j++){
        const u=x-.018+j*.0063
        g.rod([u,base,.117],[u+.004*s,base-.016,.121],.0021,j%2?col:pearl,K.silk,5)
      }
    }
  }
  bow(g.at(0,.172,scarf?.076:.088),scarf?0x85213e:edge)
}
function hat(g:Build,i:number,col:number){
  const pin=g.at(.102,.021,.095,.65)
  if(i===3){bow(pin,col);return}
  pin.rod([-.029,-.014,0],[.05,.032,0],.0033,gold,K.gold,6)
  flower(pin,.031,col,i===1?7:5)
  flower(pin.at(.038,.023,0),.017,col)
  if(i===2){
    pin.rod([.043,.019,.002],[.051,-.05,.012],.0017,gold,K.gold,5)
    pin.oval(.051,-.053,.012,.007,.011,.007,pearl,K.enamel,7,5)
  }
}
function glasses(g:Build,i:number,col:number){
  const n=i===1?18:8,r=i===1?.00165:.00245
  for(const s of [-1,1]){
    const ring=(a:number):Pt=>{
      const x=.046+.038*cos(a)
      return [s*x,.058+.032*sin(a),.137-.291*x]
    }
    for(let j=0;j<n;j++)g.rod(ring(j*TAU/n),ring((j+1)*TAU/n),r,col,K.enamel,5)
    g.rod(ring(0),[s*.109,.061,.017],r,col,K.enamel,5)
    g.oval(s*.085,.058,.112,.0037,.0037,.0037,gold,K.gold,6,4)
  }
  g.rod([-.008,.06,.134],[.008,.06,.134],r,col,K.gold,6)
}
function charm(g:Build,i:number,col:number){
  g.rod([0,.012,.003],[.016,-.043,.009],.0021,gold,K.gold,6)
  g.oval(0,.008,.003,.007,.007,.007,gold,K.gold,7,4)
  if(i===1){
    g.oval(.022,-.03,.009,.015,.006,.008,0x72bf67,K.enamel,7,4)
    g.oval(.017,-.052,.009,.021,.021,.021,col,K.gold,8,6)
    g.oval(.017,-.067,.009,.022,.006,.022,0xbc8731,K.gold,8,4)
    return
  }
  if(i===2){
    for(const s of [-1,1])for(const t of [-1,1]){
      g.rod([.016+s*.016,-.052,.012],[.016,-.052+t*.016,.012],.0044,col,K.silk,6)
    }
    g.oval(.016,-.089,.011,.012,.018,.012,col,K.enamel,8,6)
  }else flower(g.at(.016,-.052,.012),.024,col)
  for(let j=0;j<6;j++){
    const x=.005+j*.0045
    g.rod([x,-.069,.009],[x+.009,-.125+.004*(j%3),.012],.0024,j%2?col:gold,K.silk,5)
  }
}

const attachments=[
  {slot:1,bone:7,build:collar},
  {slot:3,bone:166,build:hat},
  {slot:4,bone:9,build:glasses},
  {slot:5,bone:172,build:charm}
]

// Accessories live under the simulation bones. The presentation sampler
// interpolates those same bones, including the moving bag and the hat.
export class WardrobeRig{
  private current:(Mesh|undefined)[]=[]
  private cache=new Map<string,Mesh>()
  private sway=0
  private velocity=0
  private lastTime=-1
  constructor(private actor:Kisaki){}
  wear(look:Look){
    const actor=this.actor
    const coat=rack[0][look[0]],bag=rack[2][look[2]]
    actor.clothDye.set(...rgb(coat.color??0),coat.print??0)
    actor.bagDye.set(...rgb(bag.color??0),bag.color?1:0)
    for(const {slot,bone,build} of attachments){
      const old=this.current[slot]
      if(old)old.removeFromParent()
      this.current[slot]=undefined
      const i=look[slot]
      if(!i)continue
      const item=rack[slot][i]
      let mesh=this.cache.get(item.name)
      if(!mesh){
        const geo=new GeometrySet(new Space(),actor.studio.atlas,true)
        build(new Build(geo),i,item.color!)
        mesh=new Mesh(geo.get(0,0,0).finish(),actor.studio.scenery)
        mesh.name='衣橱 · '+item.name
        mesh.receiveShadow=true
        if(slot===5){
          mesh.position.set(.055,-.017,.105).applyAxisAngle(up,satchelYaw)
          mesh.rotation.order='YXZ'
          mesh.rotation.y=satchelYaw
        }
        this.cache.set(item.name,mesh)
      }
      this.current[slot]=mesh
      actor.bones[bone].add(mesh)
    }
  }
  update(m:Motion,eye:boolean,t:number){
    if(!this.current.length)return
    // Clothing shares the body visibility policy. Movement and interaction
    // modes never unequip a slot. Only the local eye camera hides attachments.
    const show=!eye&&this.actor.mesh.visible
    const dt=Math.min(.04,Math.max(0,t-this.lastTime))
    if(this.lastTime<0||t<this.lastTime||t-this.lastTime>.35)this.velocity=this.sway=0
    this.lastTime=t
    const tilt=this.actor.bones[172].rotation.z
    const target=.095*sin(4*t)+.05*Math.min(3,Math.max(0,m.speed))*sin(11*t)-.16*Math.sin(tilt)
    this.velocity=(this.velocity+(target-this.sway)*180*dt)/(1+10*dt+180*dt*dt)
    this.sway+=dt*this.velocity
    for(let i=1;i<this.current.length;i++){
      const mesh=this.current[i]
      if(!mesh)continue
      mesh.visible=show
      if(i===5){
        mesh.rotation.x=.54*this.sway
        mesh.rotation.z=this.sway
      }
    }
  }
}
