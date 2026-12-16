import {FrameSkeleton} from './pose-frame'
import * as T from 'three'
import type {City} from './city'
import {compact,lite} from './build-mode'
import {angle,atan2,blend,clamp,cos,half,hypot,max,min,mix,PI,sin,smooth,TAU,type Pt,vec} from './math'
import {solve} from './student-rig-solve'
import {Batch,form,surface} from './wildlife-paint'
import {eaves,type Eave} from './wildlife-sites'

// The travelling cat has separate haunch, shoulder, skull, ears, tail,
// eyelids and four three-joint chains. Coordinates describe the bind pose.
type Joint=[number,number,number,number]
const rig:Joint[]=[
  [-1,0,.233,-.117],[0,0,.233,-.117],[1,0,.273,.133],
  [2,-.056,.365,.175],[2,.056,.365,.175]
]
for(let i=0;i<6;i++)rig.push([i?4+i:0,0,.236,-.186-.055*i])
rig.push([2,0,.327,.194])
for(const front of [true,false])for(const s of [-1,1]){
  const k=rig.length
  rig.push([front?1:0,.056*s,.237,front?.124:-.119],
    [k,.057*s,.126,front?.089:-.056],[k+1,.057*s,.026,front?.134:-.142])
}
const at=(i:number):Pt=>[rig[i][1],rig[i][2],rig[i][3]]
const coats=[[0xf3aa56,0x9d4e24,0x36836c],[0x56607d,0x31354c,0xf8c757]]
// Consecutive sections follow the haunch, tucked waist, ribs and ruff.
// Each row is the station along the back, centre, radius and half-height.
const coatRings=[
  [-.217,.231,0,0],[-.211,.225,.036,.033],[-.191,.222,.066,.069],
  [-.161,.224,.087,.09],[-.143,.223,.093,.097],[-.126,.222,.096,.099],
  [-.108,.223,.097,.099],[-.087,.223,.094,.097],[-.071,.223,.091,.093],
  [-.051,.224,.084,.09],[-.037,.223,.081,.087],[-.019,.222,.078,.086],
  [.001,.221,.077,.088],[.026,.22,.08,.093],[.046,.222,.084,.097],
  [.069,.221,.084,.101],[.096,.224,.083,.103],[.128,.232,.077,.097],
  [.151,.239,.065,.083],[.176,.244,.049,.062],[.195,.25,.024,.031],[.202,.253,0,0]
]

function cat(city:City,style:number){
  const [fur,stripe,eye]=coats[style],cream=0xffeed5,ink=0x242137,n=compact?7:10,r=compact?4:6
  const indices:number[]=[],weights:number[]=[]
  const geometry=form(city,g=>{
    const pool=g.geo.get(0,0,0)
    const stitch=(joint:number,second=joint,blend?:(z:number)=>number)=>{
      while(indices.length<pool.count*4){
        const w=blend?.(pool.xyz[3*(indices.length/4)+2])??0
        indices.push(joint,second,0,0)
        weights.push(1-w,w,0,0)
      }
    }
    const slices=compact?10:16,last=coatRings.length-1
    for(let j=0;j<=last;j++){
      const [z,y,w,h]=coatRings[j],a=coatRings[max(0,j-1)],b=coatRings[min(last,j+1)]
      for(let i=0;i<slices;i++){
        const c=cos(i*TAU/slices),s=sin(i*TAU/slices)
        const nx=s*max(.001,h),ny=c*max(.001,w)
        const nz=(-s*(b[2]-a[2])*nx-((b[1]-a[1])+c*(b[3]-a[3]))*ny)/(b[0]-a[0])
        const l=hypot(nx,ny,nz)
        const band=smooth(.18,.86,cos(119*z+1.13*c))*smooth(.05,.83,c)*smooth(.12,-.021,z)
        const bib=smooth(-.32,-.74,c)*smooth(-.11,.09,z)
        const color=blend(blend(fur,stripe,.89*band),cream,bib)
        const v=pool.point(s*w,y+c*h,z,nx/l,ny/l,nz/l,color,0,s,c)
        const next=i===slices-1?v+1-slices:v+1
        if(j>1)pool.face(v-slices,v,next-slices)
        if(j>0&&j<last)pool.face(next-slices,v,next)
      }
    }
    stitch(0,1,z=>smooth(-.127,.076,z))
    g.tube([0,.252,.129],[0,.273,.135],.071,.066,style?0xcb5142:0x24897b,n,0,false)
    g.oval(0,.245,.204,.013,.014,.011,0xf5b441,0,6,4)
    stitch(1)
    g.oval(0,.321,.185,.101,.086,.086,fur,0,n+3,r+2)
    for(const s of [-1,1]){
      g.oval(s*.026,.29,.25,.041,.029,.024,cream,0,n,4)
      g.tube([0,.344,.264],[s*.018,.303,.268],.001,.016,cream,5,0,false)
      for(const j of [0,1])g.tube([s*(.084+.008*j),.317-.01*j,.201],
        [s*.066,.311-.015*j,.246],.009,.001,stripe,5,0,false)
      if(!compact)for(const y of [.282,.291,.3]){
        g.rod([s*.036,y,.267],[s*.138,y+(y-.291)*1.23,.281],.00087,cream,0,4)
      }
    }
    g.oval(0,.301,.273,.009,.006,.005,0xca6c69,0,6,4)
    for(const s of [-1,1])g.rod([0,.295,.272],[s*.013,.284,.274],.0016,ink,0,4)
    stitch(2)
    for(const s of [-1,1]){
      const tip:Pt=[s*.088,.447,.174],a:Pt=[s*.026,.379,.217],b:Pt=[s*.098,.341,.194]
      const back:Pt=[s*.066,.348,.122]
      g.tri(a,tip,b,stripe)
      g.tri(a,back,tip,fur)
      g.tri(b,back,tip,fur)
      g.tri(a,b,back,fur)
      g.tri([s*.045,.379,.211],[s*.084,.423,.185],[s*.087,.365,.199],0xef9491)
      stitch(s<0?3:4)
      g.oval(s*.041,.329,.262,.018,.018,.009,ink,0,n,5)
      g.oval(s*.041,.328,.264,.015,.016,.009,eye,0,n,5)
      g.oval(s*.041,.328,.272,.005,.014,.004,ink,0,6,4)
      g.oval(s*.045,.335,.276,.0038,.0037,.002,0xfffeea,0,5,3)
      stitch(11)
    }
    for(let i=0;i<6;i++){
      const z=rig[5+i][3],color=i===5?cream:i%2?stripe:fur
      const radius=.022-.0011*i
      g.tube([0,.236,z+.005],[0,.236,z-.057],radius,radius-.001,color,n,0,false)
      if(i===5)g.oval(0,.236,z-.054,.016,.016,.019,cream,0,n,4)
      stitch(5+i,min(10,i+6),z0=>smooth(z-.016,z-.057,z0))
    }
    for(const k of [12,15,18,21]){
      const [x,y,z]=at(k),[a,b,c]=at(k+1),[u,v,w]=at(k+2)
      const fore=k<18
      g.oval(x,y-.033,z,.046,fore?.064:.083,fore?.046:.064,fur,0,n,5)
      g.tube([x,y,z],[a,b,c],fore?.037:.052,.025,fur,n,0,false)
      g.oval(a,b,c,.028,.029,.028,fur,0,n,4)
      stitch(k)
      const ankle:Pt=[mix(a,u,.58),mix(b,v,.58),mix(c,w,.58)]
      g.tube([a,b,c],ankle,.026,.019,fur,n,0,false)
      g.tube(ankle,[u,v,w],.019,.019,cream,n,0,false)
      stitch(k+1)
      g.oval(u,.021,w+.012,.026,.021,.034,cream,0,n,4)
      if(!compact)for(const i of [-1,1])g.oval(u+i*.01,.016,w+.033,.012,.015,.015,cream,0,6,4)
      stitch(k+2)
    }
  })
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4))
  geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
  return geometry
}

const local=vec(),bend=vec(),sole=vec(),up=vec(0,1,0),heading=new T.Quaternion(),inv=new T.Quaternion()
const stride=.326,stance=.57
class EaveCat {
  readonly mesh:T.SkinnedMesh
  readonly bones:T.Bone[]=[]
  constructor(readonly run:Eave,readonly seed:number,geo:T.BufferGeometry,mat:T.ShaderMaterial){
    const mesh=this.mesh=new T.SkinnedMesh(geo,mat)
    mesh.name='檐上巡游的猫'
    mesh.visible=false
    mesh.castShadow=mesh.receiveShadow=true
    for(const [parent,x,y,z] of rig){
      const b=new T.Bone()
      b.position.set(x,y,z)
      if(parent>=0)b.position.sub(local.fromArray(at(parent)))
      const target=parent<0?mesh:this.bones[parent]
      target.add(b)
      this.bones.push(b)
    }
    mesh.bind(new FrameSkeleton(this.bones))
    mesh.boundingSphere=new T.Sphere(vec(0,.23,-.04),.71)
  }
  draw(t:number,eye:T.Vector3,rain:number,shadows:Batch){
    const {roof,x,z,span,trim}=this.run,m=this.mesh,b=this.bones
    const duration=2*span/(.52+.045*sin(this.seed))
    const halfLoop=duration+6.7,clock=t+this.seed*7.49
    const time=clock%halfLoop,s=Math.floor(clock/halfLoop)%2?-1:1
    const u=min(1,time/duration),ramp=.112
    const along=(u<ramp?.5*u*u/ramp:u>1-ramp?1-ramp-.5*(1-u)**2/ramp:u-ramp*.5)/(1-ramp)
    const station=s*span*(along*2-1),travel=along*2*span
    const wait=time-duration
    const pivot=smooth(5.54,6.65,wait)
    const yaw=roof.yaw+s*half-s*PI*pivot
    const X=x+roof.c*station,Z=z-roof.s*station,Y=roof.height(X,Z)+trim
    m.position.set(X,Y,Z)
    m.visible=m.position.distanceToSquared(eye)<(compact?34:lite?43:52)**2
    if(!m.visible)return
    m.rotation.y=yaw
    const cs=cos(yaw),sn=sin(yaw)
    const speed=smooth(0,.088,u)*smooth(1,.907,u)
    const turn=sin(PI*pivot),walk=max(speed,turn)
    const sit=smooth(.47,1.36,wait)*smooth(5.49,4.55,wait)
    const phase=travel/stride+pivot*1.53
    const y=.214+.007*cos(phase*2*TAU)*walk-.092*sit-.009*rain*(1-sit)+.002*sin(clock*3.81)
    b[0].position.y=y
    b[1].rotation.set(-sit*.355,.047*walk*sin(phase*TAU),.029*walk*cos(phase*TAU))
    const alert=smooth(8,2.3,eye.distanceTo(m.position))
    const face=clamp(angle(atan2(eye.x-X,eye.z-Z)-yaw),-1.12,1.12)
    const gaze=mix(.26*sin(clock*1.47)+sit*.42*cos(clock*.76),face,alert)
    b[2].rotation.set(.37*sit+.09+.071*sin(clock*2.17)+.07*walk*cos(phase*2*TAU)+
      .26*alert*clamp((Y-eye.y)*.57,-1,1),gaze,.093*cos(clock*1.61)+.08*alert)
    for(let j=0;j<2;j++){
      const a=clock*4.72+j*.31
      b[3+j].rotation.x=-.17+.34*max(0,cos(a*.24))**12*sin(a*3)-.26*rain
    }
    b[11].scale.y=1-.93*max(0,cos(clock*1.49))**93
    for(let i=0;i<6;i++){
      const swing=sin(clock*2.28-i*.58)
      b[5+i].rotation.set(i===0?.94-.645*sit+.109*swing:(i<4?.106:-.31)*(1-sit)+.039*swing,
        (i===0?.41:.125)*swing+.45*sit*s,0)
    }
    const grade=(roof.height(X+roof.s*.08,Z+roof.c*.08)-roof.height(X-roof.s*.08,Z-roof.c*.08))/.16
    const rise=grade*(roof.s*cs-roof.c*sn),slope=grade*(roof.s*sn+roof.c*cs)
    sole.set(-rise,1,-slope).normalize()
    for(let i=0;i<4;i++){
      const k=12+i*3,front=i<2,sign=i%2?1:-1
      const f=(phase+(front?.18:0)+(sign===1?.5:0))%1
      const swing=max(0,(f-stance)/(1-stance)),lift=sin(PI*swing)
      const offset=stride*stance*(f<stance?.5-f/stance:smooth(0,1,swing)-.5)
      const dx=.057*sign, dz=(front?.134:-.142)+offset*speed+(front?-.032:.087)*sit
      const foot=roof.height(X+cs*dx+sn*dz,Z+cs*dz-sn*dx)+trim
      const parent=b[front?1:0]
      inv.copy(parent.quaternion).invert()
      local.set(dx,foot-Y+.026/sole.y+lift*.047*walk,dz).sub(b[0].position).applyQuaternion(inv).sub(b[k].position)
      bend.set(sign*.168,0,front?-1:1)
      solve(b,k,local,heading.setFromUnitVectors(up,sole).premultiply(inv),bend,1)
    }
    sole.copy(m.position)
    sole.y+=.008
    shadows.add(sole,roof.yaw,-Math.atan(grade),0,.422)
  }
}

export class EaveWalk {
  private readonly models:T.BufferGeometry[]=[]
  private readonly cats:EaveCat[]=[]
  private readonly material:T.ShaderMaterial
  constructor(city:City,parent:T.Group){
    this.material=surface(city,'CAT')
    for(const run of eaves(city)){
      const index=this.cats.length,coat=index%2
      const model=this.models[coat]??=cat(city,coat)
      const actor=new EaveCat(run,index+1,model,this.material)
      this.cats.push(actor)
      parent.add(actor.mesh)
    }
  }
  draw(t:number,eye:T.Vector3,rain:number,shadows:Batch){
    for(const cat of this.cats)cat.draw(t,eye,rain,shadows)
  }
  dispose(){
    for(const {mesh} of this.cats){
      mesh.removeFromParent()
      mesh.skeleton.dispose()
    }
    for(const geo of this.models)geo.dispose()
    this.material.dispose()
  }
}
