import {Build,K} from '../geometry'
import {half,TAU,PI,sin,cos,type XZ,type Pt} from '../math'
import {sides} from '../craft'
import {arch,disk,mould,panel,clipped,bezier,sweep} from './marketCarving'

const teak=0x854525,sandal=0xc2753f,iron=0x333b43,brass=0xe6ab55,sea=0x15625f,ivory=0xffe6ad

// Wheel in its local XY plane. The felloes have a tapered section, a dark
// iron tyre and an exposed brass washer around the axle nut.
function wagonWheel(g:Build){
  const d=g.detail(2),f=g.detail(3)
  const profile=[
    [.389,-.047],[.458,-.047],[.474,-.034],[.474,.034],
    [.461,.047],[.433,.055],[.386,.055],[.378,.032],[.378,-.03]
  ]
  const p=(j:number,i:number):Pt=>{
    const [r,z]=profile[i%profile.length],a=j*TAU/32
    return [r*cos(a),r*sin(a),z]
  }
  for(let j=0;j<32;j++)for(let i=0;i<profile.length;i++){
    const metal=i>0&&i<5
    g.quad(p(j,i),p(j+1,i),p(j+1,i+1),p(j,i+1),metal?iron:j%8<4?teak:sandal,metal?K.bronze:K.wood)
  }
  for(let i=0;i<12;i++){
    const a=TAU*i/12,x=cos(a),y=sin(a)
    g.tube([.075*x,.075*y,0],[.401*x,.401*y,0],.043,.027,i%2?sandal:teak,7,K.wood,false,false)
    d.tube([.336*x,.336*y,0],[.362*x,.362*y,0],.037,.039,brass,7,K.bronze,false)
    f.tube([.416*x,.416*y,.046],[.416*x,.416*y,.065],.017,.013,brass,6,K.bronze)
  }
  g.tube([0,0,-.106],[0,0,.067],.142,.119,teak,16,K.wood)
  g.tube([0,0,.061],[0,0,.096],.129,.109,brass,16,K.bronze)
  d.tube([0,0,.09],[0,0,.119],.079,.073,iron,8,K.bronze,true,false)
  d.tube([0,0,.106],[0,0,.132],.04,.033,brass,7,K.gold)
  mould(d,disk(0,0,.418,32),.055,.012,.004,brass,K.bronze,true)
}

// Dress the original sequence of climbable surfaces. Nothing crosses the
// marked edges of the crates, cart bed or the two awnings above them.
export function streetCart(f:Build){
  const g=f.detail(1),d=f.detail(2),fine=f.detail(3)
  g.tube([-1.77,.48,5.201],[1.77,.48,5.201],.089,.089,iron,12,K.bronze)
  for(const j of sides){
    wagonWheel(g.at(j*1.746,.48,5.201,j*half))
    g.bevel(1.547*j,.344,5.211,.156,.187,1.437,teak,K.wood,.024)
    g.beam([j*1.519,.383,5.897],[j*1.519,.055,5.788],.107,.104,teak,K.wood)
    g.box(j*1.519,.014,5.79,.132,.092,.155,iron,K.bronze)
    g.box(j*1.688,.47,5.246,.109,.941,1.366,0x8b4026,K.lacquer)
    const side=g.at(j*1.743,1.188,5.222,j*half)
    panel(side,clipped(1.232,.402,.073),.046,-.021,sea,K.lacquer)
    mould(side.detail(2),clipped(1.16,.354,.073),.048,.019,.006,brass,K.gold,true)
    for(let i=-1;i<=1;i++)mould(side.detail(2),arch(i*.285,-.068,.124,.177,12),.053,.022,.008,ivory,K.enamel)
    for(const s of sides){
      d.box(j*1.665,.467,5.241+s*.617,.182,.994,.131,teak,K.wood)
      d.box(j*1.664,1.311,5.241+s*.617,.208,.119,.15,iron,K.bronze)
    }
    for(let k=0;k<3;k++){
      const y=1.611+.144*k
      d.beam([1.534*j,y,4.586],[1.534*j,y,5.808],.083,.085,k===0?teak:sandal,K.wood)
      for(const z of [4.708,5.707])fine.oval(1.58*j,y,z,.013,.025,.026,brass,K.bronze,6,4)
    }
    const strap=f.at(j*.609,0,7.292,0,2)
    strap.box(0,.028,0,.079,.727,.047,0x955132,K.lacquer)
    strap.bevel(0,.299,.028,.147,.136,.023,iron,K.bronze,.01)
    strap.box(0,.325,.043,.107,.077,.009,brass,K.bronze)
    strap.rod([-.045,.364,.069],[.045,.364,.069],.012,iron,K.bronze)
    const loop=g.at(j*1.343,.437,6.877)
    loop.bevel(0,-.067,0,.197,.128,.03,iron,K.bronze,.017)
    mould(loop.detail(2),arch(0,0,.079,.088,12,PI,TAU),.02,.017,.012,brass,K.bronze)
    d.box(j*.951,.401,6.589,.111,.27,1.45,0xcf8a4e,K.wood)
    d.box(j*1.339,.167,5.951,.237,.547,.074,0x7d3b29,K.wood)
  }
  g.box(0,.385,5.252,3.432,.132,1.344,teak,K.wood)
  g.box(0,1.261,5.927,3.432,.072,.097,teak,K.wood)
  const face=g.at(0,1.027,5.945)
  for(let i=-2;i<=2;i++){
    const bay=face.at(i*.478,0,0)
    panel(bay,clipped(.435,.34,.042),.024,-.042,sea,K.lacquer)
    const p=bay.detail(2)
    if(i===0)mould(p,disk(0,0,.12,16),.025,.015,.008,brass,K.bronze,true)
    for(const j of sides)mould(p,[[-.187*j,0],[-.099*j,.069],[0,.004],[.09*j,-.072],[.176*j,0]],.03,.02,.003,ivory,K.enamel)
  }
  // Cord wrapped around the handles, with the loose end resting on the cart.
  for(const j of sides){
    const b=d.at(1.534*j,1.768,5.198)
    for(let k=0;k<5;k++)b.rod([0,-.078,-.35+.036*k],[0,.129,-.35+.036*k],.059,0xde9a55,K.cloth,7)
    sweep(b,bezier([0,.074,-.284],[.203*j,-.046,-.031],[.127*j,-.232,.1],[.018*j,-.205,.398],9),.026,.027,0xde9654,K.cloth,6)
  }
}

// The two-colour embroidery and the border use one mesh with shared edges.
// The UV weight pins the sleeve to the crossbar as the lower tails flutter.
function festivalFlag(f:Build,main:number,other:number,h:number){
  const a=f.detail(1),d=f.detail(2)
  a.beam([.914,.089,-.327],[.914,.089,.074],.089,.092,iron,K.panel)
  a.box(.914,-.188,0,.102,.477,.118,iron,K.panel)
  a.rod([-.595,0,0],[.965,0,0],.038,brass,K.bronze,8)
  a.oval(-.606,0,0,.083,.069,.074,brass,K.gold,8,5)
  d.beam([.587,0,0],[.913,-.263,0],.049,.057,brass,K.bronze)
  for(const j of sides){
    d.post(j*.348,-.123,0,.029,.16,iron,8,K.enamel)
    d.post(j*.348,-.091,0,.039,.027,brass,8,K.gold)
  }
  const point=([u,v]:XZ):Pt=>[.447*u+.029*v*sin(6*v+f.x),
    -.089-v*h+.215*Math.max(0,4*v-3)*(1-Math.abs(u)),.059*sin(5*u+.943*v)+.069*v*sin(v*PI+f.x)]
  const normal=([u,v]:XZ):Pt=>{
    const k=-.631*cos(5*u+.943*v)
    return [k,0,Math.sqrt(1-k*k)]
  }
  const patch=(c:number,...q:XZ[])=>{
    const p=q.map(point),uv=q.map(([u,v]):XZ=>[.5+.5*u,1-v]),ns=q.map(normal)
    if(p.length===3)a.tri(p[0],p[1],p[2],c,K.flag,uv,ns)
    else a.quad(p[0],p[1],p[2],p[3],c,K.flag,uv,ns)
  }
  const bars=[[0,.042,other],[.042,.054,brass],[.054,.179,main],[.619,.752,main],
    [.752,.777,brass],[.777,.899,other],[.899,.918,ivory],[.918,1,other]]
  for(const [y,v,c]of bars)for(let k=0;k<8;k++){
    const u=k*.25-1,t=u+.25
    patch(c,[u,v],[t,v],[t,y],[u,y])
  }
  // An eight-petal flower set in a broken gold ring around the eye.
  const n=32,loop=(i:number,r:number):XZ=>{
    const angle=i*TAU/n
    return [r*cos(angle),.399-r*.215*sin(angle)]
  }
  const outside=(i:number):XZ=>{
    const j=(i+4)%n,k=j%8*.25
    return j<8?[1,.619-.055*(j%8)]:j<16?[1-k,.179]:j<24?[-1,.179+.055*(j%8)]:[-1+k,.619]
  }
  const flower=[.372,.552,.631,.57]
  for(let i=0;i<n;i++){
    const j=i+1
    patch(main,outside(i),outside(j),loop(j,.837),loop(i,.837))
    patch(i%8===0?other:brass,loop(i,.837),loop(j,.837),loop(j,.762),loop(i,.762))
    patch(other,loop(i,.762),loop(j,.762),loop(j,flower[j%4]),loop(i,flower[i%4]))
    patch(i%4<2?ivory:brass,loop(i,flower[i%4]),loop(j,flower[j%4]),loop(j,.193),loop(i,.193))
    patch(main,loop(i,.193),loop(j,.193),[0,.399])
  }
}

export function arcadeFlags(g:Build){
  for(const x of [-52.826,-48.157,-31.293,-25.57]){
    const warm=x===-52.826||x===-31.293
    festivalFlag(g.at(x-.914,4.443,-77.686),warm?0xb43226:sea,warm?0x75282b:0x253f4e,warm?2.04:1.916)
  }
}
