import { Build, K } from '../geometry'
import { sides } from '../craft'
import { TAU, PI, half, sin, cos, type Pt, type XZ } from '../math'
import { P } from './kindergartenArt'

// Powder-coated brackets and recessed electronics tie the school to the newer
// waterfront buildings. Service hardware stays inside the existing footprint.
export const steel={
  white:0xece9df, shell:0xc5cdca, zinc:0x95a5aa, grey:0x5d737d,
  basalt:0x354457, gasket:0x1e2f3c, copper:0xb87452, amber:0xf7ab44,
  cyan:0x79f5dd, dusk:0x1e4552
}
const S=steel

function bolt(g:Build,x:number,y:number,z:number,r=.018){
  g.tube([x,y,z],[x,y,z+.014],r,r*.84,S.grey,6)
}

// Chamfered instrument cases. Depth runs outward along local +Z.
function panel(g:Build,w:number,h:number,depth:number,cut:number,front:number,side=S.grey){
  const a=w/2,b=h/2,c=cut
  const outline:XZ[]=[[-a+c,-b],[a-c,-b],[a,-b+c],[a,b-c],[a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c]]
  const face=(i:number,z:number):Pt=>[outline[i%8][0],outline[i%8][1],z]
  for(let i=0;i<8;i++){
    g.quad(face(i,0),face(i+1,0),face(i+1,depth),face(i,depth),side,K.panel)
    g.tri(face(i,depth),face(i+1,depth),[0,0,depth],front,K.panel)
  }
  return g.at(0,0,depth)
}

function striping(g:Build,n:number,size:number){
  for(let i=0;i<n;i++){
    const x=(i-(n-1)/2)*size
    g.quad([x-size*.53,0,0],[x-size*.03,0,0],[x+size*.53,size*.904,0],[x+size*.03,size*.904,0],S.amber)
  }
}

function reader(g:Build){
  const a=panel(g,.514,.741,.105,.059,S.white),d=a.detail(2)
  panel(a.at(0,.045,.001),.466,.564,.018,.038,S.gasket,S.zinc)
  const screen=panel(a.at(0,.059,.019),.405,.407,.01,.014,S.dusk,S.grey)
  const mark=screen.at(0,.046,.008)
  for(const s of sides){
    for(const i of sides){
      mark.box(s*.139,.104*i-.016,0,.061,.008,.005,S.cyan,K.lamp)
      mark.box(s*.165,i*.084-.014,0,.008,.043,.006,S.cyan,K.lamp)
    }
  }
  // The garden's five-petal motif repeats on the two gate readers.
  for(let i=0;i<5;i++){
    const t=i*TAU/5
    const p=(u:number,v:number):Pt=>[cos(t)*u+sin(t)*v,cos(t)*v-sin(t)*u,.004]
    mark.quad(p(0,.018),p(.029,.046),p(.025,.079),p(0,.093),S.cyan,K.lamp)
    mark.quad(p(0,.093),p(-.025,.079),p(-.029,.046),p(0,.018),S.cyan,K.lamp)
  }
  mark.tube([0,0,.002],[0,0,.008],.014,.014,S.amber,8,K.lamp)
  mark.box(0,-.163,.003,.268,.009,.006,S.cyan,K.lamp)
  for(const i of [-1,0,1])d.box(.065*i,-.298,.007,.039,.013,.015,i===0?S.cyan:S.grey,i===0?K.lamp:K.panel)
  d.box(0,-.192,.023,.236,.021,.025,S.gasket)
  d.box(0,-.19,.036,.173,.006,.009,S.cyan,K.lamp)
  for(const i of sides)for(const j of sides)bolt(d,i*.212,j*.293,.003,.01)
}

export function gateHardware(g:Build,sign:boolean){
  const d=g.detail(1),f=g.detail(2)
  g.box(0,.012,0,.657,.133,.705,S.basalt,K.panel)
  g.box(0,.133,0,.61,.05,.683,S.zinc)
  g.box(0,.181,0,.607,.441,.65,S.shell,K.panel)
  g.box(0,.614,0,.632,.057,.692,S.basalt,K.panel)
  g.box(0,.688,0,.623,.055,.682,S.amber)
  g.box(0,.721,0,.511,1.463,.527,S.shell,K.panel)
  g.box(0,2.145,0,.545,.113,.554,S.basalt,K.panel)
  g.box(0,2.711,0,.527,.195,.51,S.white,K.panel)
  g.box(0,2.868,0,.577,.092,.583,S.basalt,K.panel)
  for(const s of sides){
    const b=d.at(0,0,0,s===1?0:PI)
    b.box(0,.392,.327,.433,.104,.015,S.basalt)
    striping(b.at(0,.404,.339),4,.086)
    b.box(0,.807,.266,.333,1.249,.026,S.white,K.panel)
    b.box(0,2.724,.267,.338,.099,.017,S.gasket)
    b.box(0,2.742,.277,.294,.063,.014,S.cyan,K.lamp)
    for(const i of sides){
      b.box(i*.214,.832,.269,.023,1.213,.012,S.zinc)
      for(const y of [.236,.559,.829,2.016,2.914])bolt(f,i*.203,y,s*(y<.6?.327:.271),.016)
      b.post(i*.271,.756,.156,.018,1.377,S.zinc,6)
    }
    if(sign){
      const a=panel(b.at(0,1.664,.283),.401,.507,.043,.056,S.basalt)
      a.sign(0,-.154,.005,.316,.333,'06',S.white,S.basalt,'plate')
      a.box(0,-.198,.006,.21,.019,.008,S.amber)
      for(let k=0;k<7;k++)b.box(0,.951+k*.047,.289,.237,.014,.017,S.zinc)
    }else reader(b.at(0,1.461,.289))
  }
}

export function gateBeam(g:Build){
  g.box(0,2.876,0,4.474,.087,.423,S.basalt,K.panel)
  g.box(0,2.955,0,4.372,.042,.437,S.zinc)
  g.box(0,3.59,0,4.419,.036,.367,S.basalt)
  for(const s of sides){
    const d=g.detail(1)
    d.box(1.182*s,2.846,0,1.134,.045,.103,S.white,K.lamp)
    d.box(.454*s,2.892,.217,.673,.037,.022,S.cyan,K.lamp)
    d.box(.454*s,2.892,-.217,.673,.037,.022,S.cyan,K.lamp)
    for(let i=0;i<4;i++)d.box((1.309+.099*i)*s,2.896,0,.051,.063,.446,S.shell)
    d.beam([s*2.239,2.575,0],[s*1.893,2.895,0],.211,.132,S.grey)
    d.beam([s*2.42,3.548,0],[0,4.043,0],.727,.067,S.basalt)
    const b=g.at(s*.831,0,0)
    b.post(0,.009,0,.168,.079,S.basalt,10)
    b.post(0,.083,0,.128,.301,S.shell,10)
    b.post(0,.374,0,.131,.107,S.gasket,10)
    b.post(0,.405,0,.133,.042,S.cyan,10,K.lamp)
    b.post(0,.579,0,.124,.095,S.grey,10)
  }
}

function cableDuct(g:Build,width:number){
  g.box(0,0,0,width,.212,.095,S.basalt,K.panel)
  g.box(0,.023,.059,width,.161,.069,S.white,K.panel)
  const n=Math.round(width/2.5)
  for(let i=0;i<n;i++){
    const x=(i/n-.5)*width
    g.detail(2).box(x,.011,.077,.04,.197,.079,S.zinc)
    g.detail(2).box(x+.076,.044,.098,.067,.103,.036,S.grey)
  }
}
function riser(g:Build,h:number){
  const d=g.detail(1),f=g.detail(2)
  g.box(0,.103,.006,.35,h-.194,.127,S.grey,K.panel)
  g.box(0,.066,.04,.451,.553,.21,S.shell,K.panel)
  g.box(0,.431,.086,.471,.089,.161,S.basalt)
  d.box(0,.027,.094,.476,.106,.207,S.basalt)
  d.box(-.054,.646,.091,.203,h-.915,.097,S.white,K.panel)
  d.post(.108,.566,.113,.043,h-.689,S.zinc,8)
  f.post(.078,.581,.145,.016,h-.725,S.copper,6)
  for(let y=.614;y<h-.204;y+=1.916){
    d.box(0,y,.079,.368,.072,.176,S.grey)
    d.box(-.053,y+.089,.146,.207,.117,.019,S.shell)
    f.box(-.057,y+.108,.161,.126,.05,.018,S.gasket)
    f.box(-.057,y+.128,.172,.074,.02,.012,S.amber)
    for(const i of sides)bolt(f,i*.136,y+.039,.169)
  }
}
function condenser(g:Build){
  const b=panel(g,1.581,.69,.266,.076,S.shell)
  const f=b.detail(2)
  b.box(-.315,-.267,.014,.815,.528,.013,S.grey)
  for(let i=-3;i<=3;i++)b.box(-.318,-.021+i*.064,.026,.772,.041,.034,S.zinc)
  f.box(-.617,.153,.046,.192,.035,.012,S.amber)
  const a=b.at(.381,0,.025)
  a.tube([0,0,0],[0,0,.006],.292,.292,S.grey,24)
  a.tube([0,0,.007],[0,0,.012],.268,.268,S.gasket,24)
  const d=a.detail(2)
  for(let i=0;i<9;i++){
    const angle=i*TAU/9
    const v=(r:number,t:number):Pt=>[r*cos(angle+t),r*sin(angle+t),.016]
    d.quad(v(.045,0),v(.242,.16),v(.231,.66),v(.043,.55),S.zinc)
  }
  for(const r of [.12,.196,.248]){
    let prev:Pt=[r,0,.033]
    for(let i=1;i<=16;i++){
      const p:Pt=[r*cos(i*TAU/16),r*sin(i*TAU/16),.033]
      d.rod(prev,p,.008,S.grey,K.panel,4)
      prev=p
    }
  }
  d.tube([0,0,.033],[0,0,.046],.064,.064,S.shell,10)
  for(const i of sides){
    for(const j of sides)bolt(f,i*.702,j*.272,.002)
    f.box(i*.589,-.411,-.133,.093,.083,.355,S.grey)
    f.beam([i*.589,-.58,-.234],[i*.589,-.384,-.023],.051,.047,S.zinc)
  }
}

function serviceBox(g:Build){
  const f=g.detail(1)
  g.block(0,.041,.211,1.77,.177,.484,S.basalt,K.panel,'prop','metal')
  g.collider(0,.214,.214,1.696,1.745,.441,'prop','metal')
  const front=panel(f.at(0,1.093,0),1.704,1.757,.407,.062,S.zinc)
  for(const j of sides){
    const p=panel(front.at(j*.413,0,.004),.789,1.684,.027,.032,S.white)
    p.box(-.297*j,-.19,.02,.044,.287,.044,S.grey)
    for(let i=0;i<8;i++)p.box(.02,-.739+i*.037,.008,.544,.017,.027,S.grey)
    for(const i of sides)for(const k of sides)bolt(p,i*.342,k*.763,.01)
  }
  front.box(-.387,.339,.041,.461,.132,.031,S.basalt)
  striping(front.at(-.382,.355,.059),4,.107)
  front.sign(.42,.297,.047,.48,.255,'配电箱',S.basalt,S.white,'plate')
  f.box(0,1.97,.196,1.79,.082,.572,S.shell)
  for(let i=0;i<3;i++){
    const x=-.187+i*.163
    f.post(x,2.038,.094,.046,.836+i*.145,S.grey,8)
    f.rod([x,2.878+i*.145,.094],[x+.223,3.104+i*.145,.094],.046,S.grey)
    f.rod([x+.223,3.104+i*.145,.094],[1.74,3.104+i*.145,.094],.046,S.grey)
    f.post(x,2.049,.094,.061,.161,S.amber,8)
  }
}

export function schoolHardware(g:Build){
  const east=g.at(-101.817,0,-33.2,half)
  const back=g.at(-114,0,-40.617,PI)
  const west=g.at(-138.649,0,-31.502,-half)
  const annex=g.at(-133.103,0,-10.132)
  for(const s of sides){
    riser(east.at(s*6.924,0,.143),10.25)
    riser(back.at(s*11.525,0,.079),10.258)
    riser(annex.at(s*4.659,0,.119),7.738)
    riser(west.at(s*10.611,0,.103),14.903)
  }
  cableDuct(east.at(0,3.962,.093),13.765)
  cableDuct(back.at(0,3.963,.058),23.324)
  for(const x of [-9.319,7.818,9.557])condenser(back.detail(1).at(x,4.996,.061))
  condenser(east.detail(1).at(5.318,4.996,.083))
  serviceBox(g.at(-128.558,0,-42.556,PI))
  const plate=panel(east.at(3.58,1.9,.032),.6,1.288,.097,.076,S.white)
  plate.sign(0,-.211,.008,.533,.701,'06',S.basalt,S.white,'plate')
  plate.box(0,.451,.011,.512,.103,.021,P.teal)
  plate.box(0,-.388,.012,.524,.098,.022,S.basalt)
  plate.box(0,-.375,.031,.442,.052,.01,S.cyan,K.lamp)
  striping(plate.at(0,-.552,.015),6,.081)
}
