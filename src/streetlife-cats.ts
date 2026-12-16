import {FrameSkeleton} from './pose-frame'
import * as T from 'three'
import type { City } from './city'
import { GeometrySet } from './geometry'
import { abs, angle, atan2, blend, clamp, cos, damp, hypot, max, PI, sin, smooth, TAU, tint, type Pt, vec } from './math'
import { gaussian as bell, loft, patch, piping, power, resolution, sweep, type Knot } from './streetlife-curves'
import type { ContactShadows } from './streetlife-items'

const cream=0xfff0d8,nose=0xd97769,ink=0x352836
const coats=[
  [0xe39e53,0x9e542d,0x79ae8b,0xb83242],
  [0x818899,0x434760,0xffbf4d,0x488e85],
  [0xf2e1c7,0xb1734e,0x61afca,0xd86039]
]

function catSkin(city:City,coat:number,fine:boolean){
  const [fur,stripe,iris,band]=coats[coat]
  const pool=new GeometrySet(city.space,city.studio.atlas,true).get(0,0,0)
  if(!fine)resolution(pool,.416)
  const joints:number[]=[],weights:number[]=[]
  const bind=(bone:number,second=bone,weight?:(x:number,y:number,z:number,t:number)=>number)=>{
    while(joints.length<pool.count*4){
      const i=joints.length/4,n=i*3
      const v=weight?.(pool.xyz[n],pool.xyz[n+1],pool.xyz[n+2],pool.uv[2*i+1])??0
      joints.push(bone,second,0,0);weights.push(1-v,v,0,0)
    }
  }
  // A single seated contour rises from the folded hips into the ruff. The
  // haunches project at the sides and the ribcage narrows under the collar.
  loft(pool,[
    [.011,.057,.065,0,-.051],[.019,.091,.097,0,-.054],
    [.046,.109,.124,0,-.061],[.093,.114,.133,0,-.058],
    [.126,.104,.137,0,-.041],[.161,.093,.132,0,-.022],
    [.187,.081,.109,0,-.001],[.212,.077,.092,0,.019],
    [.232,.081,.077,0,.038],[.251,.07,.067,0,.046],[.271,.048,.046,0,.056]
  ],fur,20,32,21,.944,(x,y,z,s,c,t)=>{
    const back=smooth(.03,-.076,z),h=bell((y-.089)/.062)
    const breast=.016*bell((y-.153)/.054)*max(0,c)**5
    const radius=.015*h*back+.003*cos(8*Math.atan2(s,c))*bell((y-.18)/.05)
    return [x+s*radius,y,z+breast,fur,s,t]
  })
  for(const s of [-1,1]){
    // Hind paws emerge from beneath the hocks. Front paws turn slightly out.
    loft(pool,[[.002,.022,.036,.086*s,-.011],[.006,.039,.056,.09*s,-.009],
      [.021,.04,.06,.09*s,-.009],[.034,.035,.056,.089*s,-.017],
      [.047,.027,.046,.086*s,-.029],[.063,.018,.019,.087*s,-.042]],
      cream,22,13,10,.87)
    loft(pool,[[.001,.019,.026,.049*s,.133],[.004,.028,.038,.049*s,.133],
      [.016,.032,.042,.048*s,.133],[.029,.03,.04,.047*s,.129],
      [.04,.025,.031,.047*s,.117],[.052,.022,.023,.047*s,.109],
      [.08,.022,.023,.049*s,.102],[.118,.025,.03,.053*s,.087],
      [.155,.03,.037,.055*s,.069],[.178,.033,.034,.053*s,.049],
      [.195,.028,.027,.05*s,.036],[.207,.018,.021,.042*s,.024]],
      fur,22,20,22,.93,(x,y,z,q,c,t)=>{
        const toe=smooth(.04,.024,y)*max(0,c)**2
        const cleft=bell((abs(q)-.318)/.1)
        const shadow=1-.126*toe*cleft
        const colour=blend(cream,fur,smooth(.046,.052,y+.004*q))
        return [x,y,z+toe*(.0025-.0048*cleft),tint(colour,shadow),q,t]
      })
    for(const dx of [-.009,.009]){
      const x=.048*s+dx
      piping(pool,[[x,.005,.169],[x,.013,.174],[x,.022,.174],[x,.028,.169]],.0006,0xce9c84,0,7,.26)
    }
  }
  loft(pool,[[.211,.08,.085,0,.034],[.214,.085,.093,0,.034],[.228,.087,.095,0,.035],
    [.234,.083,.093,0,.038],[.235,.076,.075,0,.038]],band,19,32,9)
  piping(pool,[[-.012,.224,.13],[0,.212,.134],[.012,.224,.13]],.0015,0xeabb67,3,11)
  loft(pool,[[.188,.002,.003,0,.133],[.19,.011,.01,0,.133],[.196,.014,.013,0,.133],
    [.205,.014,.013,0,.133],[.211,.01,.009,0,.133],[.214,.003,.003,0,.133]],0xecaf52,3,15,10)
  piping(pool,[[-.009,.198,.144],[0,.199,.147],[.009,.198,.144]],.0012,ink)
  piping(pool,[[0,.199,.147],[0,.192,.145]],.0011,ink,0,4)
  bind(0)

  // The skull, eye sockets, whisker pads and chin are sculpted on one grid.
  // Extra samples around the muzzle keep the silhouette intact in profile.
  loft(pool,[[.223,.005,.006,0,.088],[.231,.044,.045,0,.086],
    [.244,.077,.069,0,.078],[.26,.097,.079,0,.073],
    [.274,.11,.083,0,.071],[.285,.115,.088,0,.07],
    [.297,.114,.091,0,.068],[.31,.109,.094,0,.066],
    [.323,.107,.095,0,.064],[.347,.104,.088,0,.062],
    [.372,.09,.074,0,.06],[.389,.067,.055,0,.059],
    [.401,.036,.029,0,.059],[.404,.003,.002,0,.059]],
    fur,4,54,31,.931,(x,y,z,_s,c)=>{
      const ax=abs(x)
      const depth=.014*bell((y-.273)/.017)*bell((ax-.019)/.022)
        +.009*bell((y-.282)/.026)*bell(x/.019)
        -.0036*bell((ax-.047)/.021)*bell((y-.315)/.02)
        +.0043*bell((y-.34)/.019)*bell((ax-.049)/.023)
      return [x,y,z+depth*max(0,c),fur,x/.115,(y-.305)/.093]
    })
  for(const s of [-1,1]){
    piping(pool,[[0,.267,.174],[.009*s,.263,.173],[.016*s,.266,.171],[.02*s,.269,.171]],
      .00122,ink,0,10,.2)
    for(let i=0;i<3;i++){
      const x=s*(.031+.004*i),y=.282-.0065*i
      const start:Pt=[x,y,.169-.003*i]
      piping(pool,[start,[x+.045*s,y+.005-.002*i,.181],[x+.087*s,y+.012-.009*i,.178],
        [x+.132*s,y+.012-.017*i,.159]],.00079,0xfff1dc,0,11,.18)
      piping(pool,[start,[x+s*.001,y,.171-.003*i]],.00145,stripe,0,4)
    }
    // A small tuft bends down and away from each cheek.
    for(let j=0;j<2;j++){
      sweep(pool,[[.092*s,.304-.015*j,.079,.009,.008],[.109*s,.294-.016*j,.081,.011,.007],
        [.117*s,.283-.017*j,.079,.007,.005],[.122*s,.275-.021*j,.071,.0002,.0002]],fur,22,7,10,[0,0,1])
    }
  }
  piping(pool,[[0,.281,.177],[0,.266,.174]],.0014,ink,0,5)
  loft(pool,[[.273,.0003,.0003,0,.174],[.276,.004,.003,0,.176],
    [.281,.01,.005,0,.176],[.285,.011,.004,0,.174],[.286,.005,.002,0,.173]],nose,19,14,7,.83)
  bind(1)
  // A flared upper lid and a single convex cornea with an iris shader.
  for(const s of [-1,1]){
    const eye=(u:number,v:number):Pt=>{
      const a=.48*s
      const x=u*.0254,y=.023*power(v,.97)+.11*x*s
      const depth=.014*(1-.57*u*u-.61*v*v)
      return [.047*s+cos(a)*x+sin(a)*depth,.312+y,.148+cos(a)*depth-sin(a)*x]
    }
    patch(pool,30,9,iris,21,(u,t)=>{
      const a=t*sin(TAU*u),v=t*cos(TAU*u)
      return [...eye(a,v),iris,a,v]
    },true)
    const rim:Pt[]=[]
    for(let j=0;j<=12;j++)rim.push(eye(-s*cos(PI*j/12),sin(PI*j/12)))
    piping(pool,rim,.0025,ink,0,18,.23)
  }
  bind(2)
  for(const s of [-1,1]){
    // The concha curves away behind the rim. The moving outer ear blends
    // into the brow at the base instead of rotating around a hard joint.
    const ear:Knot[]=[[.337,.042,.039,.068*s,.074],[.359,.041,.031,.072*s,.077],
      [.387,.032,.021,.079*s,.076],[.417,.019,.011,.087*s,.071],
      [.437,.008,.005,.095*s,.066],[.443,.001,.001,.095*s,.065]]
    loft(pool,ear,fur,22,24,14,1,(x,y,z,q,c,t)=>{
      const inner=bell(q/.64)*smooth(0,.28,c)*smooth(.16,.38,t)*(1-smooth(.724,.889,t))
      const edge=.0046*bell((abs(q)-.69)/.195)*smooth(0,.28,c)
      const col=blend(tint(fur,1-.27*smooth(.75,.98,t)),0xef9a8b,smooth(.16,.56,inner))
      return [x,y,z-(.005+.022*(1-t))*inner+edge,col,q,t]
    })
    for(let j=0;j<3;j++){
      const x=(.073+.006*j)*s
      sweep(pool,[[x,.356,.106,.003,.002],[x+.001*s,.367,.106,.004,.002],
        [x-.003*s,.383+.004*j,.103,.0003,.0002]],cream,22,5,6)
    }
    bind(1,s<0?3:4,(_,y)=>smooth(.344,.392,y))
  }
  const tail:Knot[]=[
    [0,.102,-.153,.028,.029],[.101,.066,-.182,.029,.029],[.155,.04,-.129,.029,.029],
    [.168,.035,-.043,.027,.027],[.174,.039,.029,.026,.026],[.18,.061,.099,.025,.025],
    [.19,.091,.141,.024,.024],[.192,.126,.16,.022,.022],[.183,.155,.178,.019,.019],
    [.175,.163,.18,.01,.01],[.168,.166,.18,.0001,.0001]]
  sweep(pool,tail,fur,22,15,44,[0,1,0],(q,_c,t,x,y,z)=>{
    const band=smooth(-.08,.11,sin(t*34+.26*q))
    const col=blend(blend(fur,stripe,band),cream,smooth(.658,.711,t))
    return [x,y,z,col,q,t]
  })
  while(joints.length<pool.count*4){
    const t=pool.uv[joints.length/2+1],a=smooth(.126,.263,t),v=smooth(.442,.591,t)
    joints.push(0,5,6,0);weights.push(1-a,a-v,v,0)
  }
  const geometry=pool.finish()
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4))
  geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
  return geometry
}

export class BenchCat {
  readonly mesh:T.SkinnedMesh
  private bones:T.Bone[]=[]
  private alert=0
  private greeting=0
  private readonly focus=vec()
  private glance=0
  private nod=0
  constructor(private city:City,material:T.ShaderMaterial,pos:T.Vector3,private yaw:number,private phase:number,
    private skins:[T.BufferGeometry,T.BufferGeometry]){
    const m=this.mesh=new T.SkinnedMesh(skins[0],material)
    const joint=(parent:number,x:number,y:number,z:number)=>{
      const b=new T.Bone()
      b.position.set(x,y,z)
      ;(this.bones[parent]??m).add(b)
      this.bones.push(b)
    }
    joint(-1,0,0,0);joint(0,0,.269,.063);joint(1,0,.044,.092)
    joint(1,-.069,.092,.012);joint(1,.069,.092,.012)
    joint(0,.156,.039,-.129);joint(5,.031,.024,.228)
    m.bind(new FrameSkeleton(this.bones))
    m.boundingSphere=new T.Sphere(vec(0,.218,0),.42)
    m.name='长凳上的猫'
    m.position.copy(pos);m.rotation.y=yaw
    m.castShadow=m.receiveShadow=true
    m.visible=false
  }
  hear(p:T.Vector3){
    if(this.mesh.position.distanceToSquared(p)>=12**2)return
    this.focus.copy(p)
    this.alert=1.4;this.greeting=0
  }
  greet(p:T.Vector3){
    const at=this.mesh.position
    if(this.alert>0||at.distanceToSquared(p)>6.4**2||abs(at.y-p.y)>1.3)return
    this.focus.copy(p)
    this.greeting=2.1
  }
  present(cam:T.Vector3,density:number,zoom=1){
    const d=this.mesh.position.distanceToSquared(cam)/(zoom*zoom)
    const visible=density>.03&&d<94**2
    if(visible!==this.mesh.visible){
      this.mesh.visible=visible
      if(visible)this.city.dynamic.add(this.mesh)
      else this.mesh.removeFromParent()
    }
    if(!visible)return
    // Retain whiskers and paw contours well beyond ordinary camera range.
    const detail=this.mesh.geometry===this.skins[1]
    this.mesh.geometry=this.skins[d<(detail?38:33)**2?1:0]
  }
  update(dt:number,time:number,at:T.Vector3,cam:T.Vector3,density:number,shade:ContactShadows){
    const p=this.mesh.position
    this.present(cam,density)
    this.alert=max(0,this.alert-dt)
    this.greeting=max(0,this.greeting-dt)
    if(!this.mesh.visible)return
    const a=time+this.phase,t=this.alert
    const reply=smooth(.04,.55,this.greeting)*smooth(2.1,1.75,this.greeting)
    const aim=t>0||this.greeting>0?this.focus:at
    const b=this.bones,x=aim.x-p.x,z=aim.z-p.z,d=hypot(x,z)
    const q=angle(atan2(x,z)-this.yaw)
    const looking=(d<3.86||t>0||this.greeting>0)&&abs(q)<2.16
    this.glance=damp(this.glance,looking?clamp(q,-.97,.97):.38*sin(a*.78),5.4,dt)
    this.nod=damp(this.nod,looking?-clamp(atan2(aim.y+.994-p.y,d),-.25,.43):.034*sin(a*2.32),6,dt)
    b[1].rotation.set(this.nod-t*.14,this.glance,.058*sin(a*1.54)+(looking?.097:0)+reply*.155)
    b[1].position.y=.269+.0034*sin(3.13*a)
    const blink=smooth(.038,.142,abs(a%4.22-2.61))
    b[2].scale.y=.04+.96*blink*smooth(.063,.394,abs(this.greeting-1.07))
    b[3].rotation.z=.06*sin(2*a)+t*.22
    b[4].rotation.z=.05*cos(a)-t*.19+.18*max(0,sin(5*a))**18
    b[5].rotation.y=.017+.093*sin(a*2.14)
    b[6].rotation.x=-.22+.276*sin(a*2.72-.44)-.31*t+.38*reply*sin(4.92*a)
    b[6].rotation.z=.127*cos(a*3.61)
    this.shadow(shade)
  }
  shadow(shade:ContactShadows){
    const p=this.mesh.position
    if(this.mesh.visible)shade.add(p.x,p.y-.006,p.z,.219,.215)
  }
}

export function benchCats(city:City,mat:T.ShaderMaterial,occupied:T.Vector3[]){
  const cats:BenchCat[]=[],skins=new Map<number,[T.BufferGeometry,T.BufferGeometry]>()
  const benches=city.actions.filter(a=>a.kind==='sit'&&a.name==='坐下')
  for(const [x,z] of [[-31,29],[-88,-95],[164,4],[-119,106],[19,128],[33,-33],[-118,-16]]){
    const cost=(p:T.Vector3)=>(p.x-x)**2+(p.z-z)**2
    const seat=benches.filter(a=>cost(a.pos)<38**2).sort((a,b)=>cost(a.pos)-cost(b.pos))[0]
    if(!seat)continue
    const {pos:p,yaw}=seat
    const body=city.space.ground(p.x,p.z,p.y+.038,undefined,false).body
    if(!body||body.hw<.99||body.feature!=='prop')continue
    const at=p.clone()
    for(const side of [1,-1]){
      const u=side*max(.47,body.hw-.607)
      at.set(p.x+u*cos(yaw)-.1*sin(yaw),p.y+.001,p.z-u*sin(yaw)-.1*cos(yaw))
      if(occupied.some(q=>q.distanceToSquared(at)<.79**2))continue
      const id=cats.length%3
      if(!skins.has(id))skins.set(id,[catSkin(city,id,false),catSkin(city,id,true)])
      cats.push(new BenchCat(city,mat,at,yaw-.23*side,cats.length*3.41,skins.get(id)!))
      occupied.push(at)
      break
    }
  }
  return cats
}
