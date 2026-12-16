import type { City } from '../city'
import { Build,K } from '../geometry'
import { PI,half,sin,cos } from '../math'
import { sides } from '../craft'
import { roof } from '../roofs'
import { cabinetBack } from './eastMasonry'
import { cord,lathe,ringFace,type Station } from './eastCarve'
import { blue,deep,jade,gold,foil,ochre,timber,lacquer,pendant,inlay,plaque,tile } from './eastTrim'

const sealRed=0xa43930, patina=0x184f52, silk=0xebe1c2, rim=0xb97635, lake=0x72dacc

// A gilt relief on a recessed enamel field. The same coiled dragon appears on
// the duty desk, the officer's badge above the door and the council screens.
function dragon(f:Build,r:number){
  const d=f.detail(1),n=f.detail(2)
  f.tube([0,0,0],[0,0,r*.058],r,r*.975,ochre,32,K.bronze)
  f.tube([0,0,.047*r],[0,0,.072*r],.918*r,.883*r,patina,32,K.enamel)
  ringFace(d,0,0,.065*r,r*.956,r*.956,r*.026,foil,36,K.bronze)
  ringFace(n,0,0,.077*r,r*.85,r*.85,r*.013,ochre,32,K.bronze)
  const stroke=(curve:Station[],color:number,k:number=K.bronze,near=false)=>{
    cord(near?n:d,curve.map(([x,y,z,t])=>[x*r,y*r,z*r,t*r]),color,k,7,3,.59)
  }
  const body:Station[]=[
    [.093,-.308,.107,.012],[.224,-.392,.11,.04],[.458,-.344,.11,.063],[.622,-.19,.112,.049],
    [.686,-.289,.111,.068],[.412,-.588,.116,.081],[.059,-.666,.118,.095],[-.34,-.554,.119,.108],
    [-.533,-.277,.122,.126],[-.449,-.043,.124,.13],[-.174,.049,.123,.121],[-.085,.209,.126,.105],
    [-.196,.373,.129,.137],[-.024,.434,.136,.116]
  ]
  stroke(body,gold)
  stroke(body.map(([x,y,z,t])=>[x,y,z+t*.52,t*.485] as Station),0x24938b,K.enamel,true)
  // Flattened scales bridge the turquoise ribbon. Two forked horns pass
  // behind the swept mane, a whisker curls round the small luminous pearl.
  for(let i=5;i<12;i++){
    const [x,y,z,t]=body[i],a=body[i-1],b=body[i+1]
    const theta=Math.atan2(b[1]-a[1],b[0]-a[0]),sx=sin(theta)*t,sy=cos(theta)*t
    stroke([[x-.82*sx,y+.82*sy,z+t*.37,.01],[x+.27*sy,y+.27*sx,z+t*.78,.017],
      [x+.82*sx,y-.82*sy,z+t*.37,.01]],foil,K.bronze,true)
  }
  stroke([[-.084,.415,.128,.066],[-.34,.487,.11,.048],[-.501,.625,.111,.014]],gold)
  stroke([[-.015,.448,.143,.039],[-.21,.6,.132,.057],[-.173,.685,.12,.029],[-.31,.742,.113,.008]],foil)
  stroke([[-.264,.47,.125,.028],[-.427,.434,.118,.036],[-.626,.476,.112,.011]],gold)
  stroke([[-.088,.406,.128,.157],[.098,.403,.139,.12],[.254,.297,.131,.076],
    [.375,.318,.134,.093],[.439,.374,.137,.032]],foil)
  stroke([[-.113,.357,.132,.079],[-.383,.283,.13,.071],[-.503,.346,.117,.017]],gold)
  stroke([[-.151,.345,.125,.052],[-.306,.177,.122,.05],[-.383,.158,.117,.008]],gold)
  stroke([[.004,.309,.158,.067],[.125,.19,.142,.048],[.256,.179,.127,.032],[.311,.236,.125,.012]],gold)
  stroke([[.322,.324,.166,.017],[.489,.215,.138,.022],[.699,.279,.108,.019],
    [.713,.394,.107,.015],[.653,.375,.108,.008]],foil,K.gold,true)
  stroke([[.066,.387,.204,.019],[.186,.499,.164,.043],[.258,.593,.103,.007]],gold)
  n.oval(.105*r,.401*r,.216*r,.053*r,.041*r,.024*r,deep,K.enamel)
  n.oval(.114*r,.406*r,.239*r,.023*r,.022*r,.013*r,lake,K.lamp)
  d.oval(.486*r,.025*r,.151*r,.104*r,.104*r,.088*r,lake,K.enamel,12,6)
  ringFace(n,.486*r,.025*r,.15*r,.118*r,.118*r,.019*r,foil,16)
}

function upright(g:Build,h:number){
  const d=g.detail(2)
  g.post(0,.109,0,.073,h-.109,lacquer,10,K.lacquer)
  lathe(g.detail(1),[[.167,.028],[.177,.126],[.133,.17],[.133,.207],
    [.103,.244],[.088,.298],[.086,.417],[.081,.462]],ochre,K.bronze,10)
  for(const y of [.47,.535,h-.34,h-.293])d.post(0,y,0,.081,.021,gold,10,K.bronze)
  for(const s of sides)d.box(s*.037,.56,.061,.009,h-.915,.014,gold,K.bronze)
  g.disc(0,0,0,.109,h,'prop','metal').noClimb=true
}

// The standards lead from the road to the verification desk. Their lower
// tails are divided into individually cut silk strips beneath the inscription.
function standard(g:Build,s:number){
  const d=g.detail(1),n=g.detail(2)
  upright(g,4.71)
  g.rod([-.18*s,4.385,0],[1.05*s,4.385,0],.048,gold,K.bronze,10)
  d.rod([0,4.1,0],[.38*s,4.39,0],.026,rim,K.bronze)
  const l=.626*s
  g.bevel(l,1.188,0,.722,3.061,.048,patina,K.silk,.016)
  for(const j of sides){
    g.at(l,1.634,j*.028,j<0?PI:0).sign(0,0,0,.682,2.559,'玄龙门',foil,patina,'vertical')
    d.box(l+.357*j,1.162,.001,.032,3.082,.065,gold,K.bronze)
    d.rod([l+.255*j,4.153,-.018],[l+.255*j,4.389,-.018],.024,foil,K.gold)
  }
  for(let i=-3;i<=3;i++){
    const x=l+i*.101,b=.836+Math.abs(i)*.045
    n.quad([x-.047,b+.009,.054],[x+.047,b,.049],[x+.05,1.225,.019],[x-.05,1.225,.019],i%3?jade:ochre,K.silk)
  }
  d.box(l,1.542,.029,.746,.033,.048,gold,K.gold)
  g.post(0,4.706,0,.107,.088,foil,8,K.gold,.068)
  g.oval(0,4.89,0,.097,.165,.097,lake,K.lamp,9,4)
  g.oval(1.035*s,4.385,0,.076,.071,.071,foil,K.bronze)
}

function sealSet(f:Build){
  const d=f.detail(2)
  d.bevel(0,0,0,.221,.059,.162,deep,K.lacquer,.015)
  d.bevel(0,.043,0,.193,.023,.127,sealRed,K.cloth,.009)
  const seal=d.at(.195,0,.037,.295)
  seal.bevel(0,.006,0,.084,.068,.084,rim,K.bronze,.012)
  lathe(seal,[[.034,.072],[.038,.094],[.021,.108],[.023,.137],[.042,.149],[.034,.162],[0,.164]],jade,K.enamel,9)
  const cup=d.at(-.1,0,-.18)
  lathe(cup,[[.054,0],[.059,.016],[.053,.032],[.064,.187],[.068,.201],[.055,.201],[.053,.125]],ochre,K.bronze,12)
  for(let j=-1;j<=1;j++){
    const end=.341+j*.052
    cup.tube([j*.016,.121,0],[j*.08,end,.024],.007,.011,timber,6,K.wood)
    cup.tube([j*.08,end,.024],[j*.095,end+.037,.024],.013,.004,foil,7,K.bronze)
  }
}

function ledger(g:Build){
  const d=g.detail(2)
  d.bevel(0,0,0,.541,.027,.368,patina,K.lacquer,.011)
  for(const s of sides){
    d.bevel(s*.125,.021,0,.243,.029,.337,silk,K.cloth,.008)
    for(let i=0;i<6;i++){
      const z=.058-i*.031
      d.flat(s*.127,.051,z,.174,.003,0x8d7856)
    }
    for(const x of [.08,.15])d.flat(s*x,.052,-.018,.003,.162,0x9a8561)
    d.flat(s*.144,.052,.109,.119,.015,patina)
  }
  d.flat(.199,.054,-.112,.047,.047,sealRed)
  d.bevel(.002,.049,.131,.019,.004,.156,sealRed,K.silk,.002)
}

function counter(g:Build){
  const d=g.detail(1),n=g.detail(2)
  g.bevel(0,.071,0,2.919,.872,.644,lacquer,K.lacquer,.053)
  g.bevel(0,.032,0,3.032,.121,.709,blue,K.ashlar,.017)
  g.bevel(0,.929,0,3.061,.087,.763,timber,K.wood,.028)
  g.collider(0,0,0,3.061,1.016,.764,'prop','wood').noClimb=true
  d.bevel(0,.898,0,2.967,.037,.683,foil,K.bronze,.011)
  d.bevel(0,.955,0,3.071,.014,.769,gold,K.bronze,.004)
  for(const s of sides){
    const p=d.at(s*.882,.211,.334)
    p.bevel(0,0,0,.91,.623,.057,patina,K.enamel,.021)
    inlay(p,0,.308,.031,.872,.572,.021)
    for(let i=-2;i<=2;i++){
      const x=i*.146
      n.rod([s*.882+x-.042,.303,.376],[s*.882+x+.042,.523,.376],.011,ochre,K.bronze)
      n.rod([s*.882+x+.042,.523,.376],[s*.882+x-.042,.743,.376],.011,ochre,K.bronze)
    }
  }
  dragon(g.at(0,.526,.321),.366)
  sealSet(g.at(.918,1.016,-.014))
  ledger(g.at(-.011,1.016,.075,.076))
  const lectern=g.at(-.938,1.016,.034)
  d.bevel(-.006,.002,0,.673,.063,.22,blue,K.enamel,.011)
  d.bevel(0,.057,0,.617,.243,.068,ochre,K.bronze,.018)
  d.sign(0,.082,.037,.591,.197,'登记',silk,patina,'plate')
}

// Counter is open on both sides so the duty student can stand at centre.
// Local origin is the guard's feet. +Z faces the public approach.
function booth(city:City,g:Build,upper=false){
  const d=g.detail(1)
  const depth=upper?.93:.76
  counter(g.at(0,0,depth))
  for(const s of sides){
    upright(g.at(1.492*s,0,-.91),3.416)
    if(!upper)upright(g.at(1.492*s,0,depth),3.416)
  }
  g.block(0,.045,-.941,2.866,3.196,.11,blue,K.lacquer,'wall','wood')
  d.bevel(0,.576,-.873,2.701,2.269,.068,patina,K.enamel,.074)
  inlay(d,0,1.713,-.833,2.573,2.121,.032)
  cabinetBack(g)
  for(const s of sides){
    for(let i=0;i<4;i++){
      d.bevel(s*(.786+i*.133),.724,-.826,.048,1.987,.067,ochre,K.bronze,.017)
    }
  }
  g.bevel(0,3.012,0,3.463,.281,2.281,timber,K.wood,.045)
  g.bevel(0,2.944,0,3.211,.082,2.009,ochre,K.bronze,.025)
  g.collider(0,2.931,0,3.463,.399,2.281,'roof','wood')
  if(!upper)roof(g,0,3.606,0,4.091,2.837,.756,tile,.58,.63)
  else{
    g.bevel(0,3.307,0,3.441,.119,2.297,blue,K.tileDark,.033)
    for(const s of sides)upright(g.at(1.492*s,0,depth),3.329)
  }
  plaque(g.at(0,2.642,1.165),2.121,.481,upper?'玄龙门':'玄龙门值守处')
  for(const s of sides)pendant(city,g.at(s*1.462,2.922,1.265),.155,false)
  d.box(0,2.91,.531,1.624,.028,.045,0xffefbe,K.lamp)
  city.lamp(g,0,2.311,.336,1.124)
}

// A separate low stamp press keeps visitors out of the registration queue.
// Leave the straight route between the central medallions and stair clear.
function stampDesk(f:Build){
  const d=f.detail(1),n=f.detail(2)
  f.collider(0,0,0,1.216,.954,.836,'prop','wood').noClimb=true
  for(const s of sides){
    for(const t of sides){
      const leg=d.at(s*.465,0,t*.283)
      lathe(leg,[[.088,.04],[.089,.107],[.067,.135],[.051,.234],[.046,.597],
        [.062,.694],[.074,.741],[.064,.82]],timber,K.lacquer,9)
      n.post(0,.131,0,.068,.038,ochre,9,K.bronze)
      n.post(0,.736,0,.076,.056,gold,9,K.bronze)
      n.beam([0,.47,0],[-s*.226,.773,0],.057,.064,ochre,K.bronze)
    }
    d.bevel(0,.238,s*.283,.938,.068,.063,lacquer,K.lacquer,.014)
    d.bevel(.466*s,.248,0,.062,.071,.577,lacquer,K.lacquer,.014)
  }
  f.bevel(0,.742,0,1.132,.16,.743,timber,K.wood,.021)
  d.bevel(0,.884,0,1.213,.033,.82,ochre,K.bronze,.01)
  f.bevel(0,.917,0,1.216,.033,.835,patina,K.enamel,.011)
  ledger(f.at(-.193,.95,.15,-.119))
  sealSet(f.at(.271,.95,.115))
  const board=d.at(0,.949,-.328)
  board.bevel(0,0,0,.807,.517,.094,lacquer,K.lacquer,.023)
  board.sign(0,.066,.055,.666,.359,'盖印',silk,sealRed,'plaque')
  board.bevel(0,.495,0,.919,.052,.127,ochre,K.bronze,.016)
  for(const j of sides)board.oval(j*.417,.564,0,.042,.047,.042,foil,K.bronze)
}

function notice(f:Build){
  const d=f.detail(1),n=f.detail(2)
  for(const s of sides){
    upright(f.at(s*1.217,0,0),3.06)
    d.bevel(s*1.217,.019,0,.429,.124,.851,blue,K.ashlar,.045)
  }
  f.bevel(0,.49,0,2.293,2.437,.179,lacquer,K.lacquer,.034)
  f.collider(0,.28,0,2.574,2.721,.312,'prop','wood').noClimb=true
  f.bevel(0,.548,.092,2.133,2.309,.036,silk,K.cloth,.014)
  for(const y of [.552,2.811])d.rod([-1.135,y,.119],[1.135,y,.119],.045,rim,K.bronze)
  inlay(d,0,1.701,.113,1.991,2.117,.018,rim)
  d.sign(0,2.226,.12,1.046,.439,'六和阁',patina,silk,'text')
  d.sign(0,1.765,.12,1.847,.344,'玄龙门值守处',deep,silk,'plate')
  d.sign(0,1.274,.12,1.521,.454,'自由参观',sealRed,silk,'text')
  d.sign(.221,.794,.12,.961,.349,'登记',silk,patina,'plate')
  d.bevel(-.535,.947,.145,.432,.044,.035,patina,K.enamel,.011)
  d.tri([-.911,.972,.135],[-.618,.816,.135],[-.618,1.126,.135],patina,K.enamel)
  n.sign(.798,2.214,.128,.194,.194,'玄',silk,sealRed,'seal')
  f.bevel(0,2.939,0,2.933,.148,.464,blue,K.lacquer,.037)
  d.bevel(0,2.947,0,2.917,.021,.474,gold,K.gold,.007)
  for(const s of sides){
    d.beam([s*1.284,3.009,0],[s*1.664,3.141,0],.4,.105,blue,K.lacquer)
    n.oval(s*1.641,3.174,0,.087,.094,.076,foil,K.gold)
  }
}

export function councilGate(city:City,g:Build){
  const base=g.at(-5.42,0,35.9)
  booth(city,base)
  notice(g.at(5.42,0,35.9))
  stampDesk(g.at(-1.58,0,36.58))
  for(const s of sides){
    standard(g.at(s*7.884,0,37.968),-s)
  }
  city.mark('玄龙门值守处',g.p(-5.42,0,37.8),'登记')
  city.frame('盖印台',g.p(-1.194,1.55,37.98),g.p(-1.58,1.094,36.61),47)
  city.frame('玄龙门值守处',g.p(-3.26,1.651,41.387),g.p(-5.42,1.692,35.52),53)
  city.frame('六和阁通行告示',g.p(4.6,1.48,39.49),g.p(5.42,1.626,35.9),54)
  // The external stairs also return to the same gallery.
  const board=g.at(39.307,0,32.312)
  board.bevel(0,.037,0,1.327,.154,.681,blue,K.ashlar,.027)
  board.block(0,.164,0,.936,2.281,.282,deep,K.lacquer,'prop','metal').noClimb=true
  board.sign(0,1.427,.154,.856,.854,'玄',foil,deep,'seal')
  board.sign(0,.909,.154,.831,.337,'玄龙门',silk,patina,'plate')
  board.sign(0,.55,.154,.867,.217,'星桥外梯',silk,sealRed,'plate')
  board.sign(0,.294,.154,.867,.222,'小心台阶',silk,sealRed,'plate')
}

export function councilLanding(city:City,f:Build){
  booth(city,f.at(-5.42,0,21.95),true)
  const s=f.at(5.447,.016,21.571)
  s.bevel(0,0,0,2.972,.231,.929,blue,K.ashlar,.053)
  s.bevel(0,.172,0,2.896,.12,.737,gold,K.bronze,.019)
  s.bevel(0,.212,0,2.698,3.265,.421,deep,K.lacquer,.049)
  s.collider(0,0,0,2.926,3.483,.723,'prop','stone').noClimb=true
  inlay(s,0,1.857,.223,2.503,3.082,.049)
  dragon(s.at(0,2.317,.231),.892)
  s.sign(0,.607,.228,2.337,.341,'山海经高级中学',foil,deep,'plate')
  s.sign(0,1.019,.228,1.672,.413,'学生会',silk,deep,'text')
  for(const side of sides){
    const pennant=f.at(side*2.576,0,21.596)
    pennant.flat(0,.019,0,1.176,1.879,patina,K.silk)
    pennant.flat(0,.027,.863,1.127,.043,gold,K.gold)
    pennant.flat(0,.027,-.863,1.127,.043,gold,K.gold)
  }
}

function cabinet(f:Build){
  const d=f.detail(1),n=f.detail(2)
  f.bevel(0,.083,.072,3.582,1.228,.57,timber,K.wood,.043)
  f.bevel(0,1.27,.084,3.751,.127,.718,blue,K.lacquer,.026)
  f.collider(0,0,.073,3.751,1.397,.712,'prop','wood').noClimb=true
  d.bevel(0,1.277,.09,3.719,.033,.729,gold,K.bronze,.011)
  d.bevel(0,.028,.062,3.686,.147,.632,blue,K.ashlar,.034)
  for(let i=-2;i<=2;i++)for(let j=0;j<3;j++){
    const x=i*.676,y=.197+j*.353
    d.bevel(x,y,.343,.651,.327,.093,lacquer,K.lacquer,.019)
    n.bevel(x,y+.138,.395,.233,.105,.032,ochre,K.bronze,.012)
    n.bevel(x,y+.154,.411,.187,.076,.022,silk,K.cloth,.005)
    n.rod([x-.101,y+.081,.434],[x+.101,y+.081,.434],.019,gold,K.bronze,7)
    for(const s of sides)n.rod([x+.092*s,y+.081,.381],[x+.092*s,y+.081,.434],.018,rim,K.bronze,6)
  }
  f.bevel(0,1.459,-.04,3.737,3.131,.152,lacquer,K.lacquer,.041)
  d.bevel(0,1.382,-.04,3.779,.111,.232,ochre,K.bronze,.016)
  d.bevel(0,4.531,-.144,3.896,.167,.527,timber,K.lacquer,.023)
  d.bevel(0,4.583,-.144,3.909,.035,.541,gold,K.bronze,.012)
  for(const s of sides){
    d.bevel(s*1.79,1.38,-.268,.118,3.238,.344,timber,K.wood,.017)
  }
  inlay(f,0,3.011,.046,3.649,2.983,.047)
  dragon(f.at(0,3.334,.061),.873)
  f.sign(0,1.804,.047,3.243,.537,'山海经高级中学',foil,deep,'plate')
  for(const side of sides){
    const banner=d.at(1.396*side,2.555,.084)
    banner.bevel(0,-.113,0,.573,1.716,.07,ochre,K.bronze,.016)
    banner.sign(0,-.053,.043,.487,1.623,side>0?'学生会':'玄龙门',foil,patina,'vertical')
    const stack=d.at(1.079*side,1.398,.133)
    for(let i=0;i<4;i++){
      const doc=stack.at(0,i*.067,0,.046*sin(i*3.645))
      doc.bevel(0,0,0,.664,.066,.389,i%2?jade:deep,K.silk,.009)
      doc.box(0,.009,.026,.642,.042,.355,silk,K.cloth)
      doc.detail(2).box(.181,0,.006,.038,.069,.4,sealRed,K.silk)
    }
  }
}

export function councilOffice(city:City,f:Build){
  for(const s of sides){
    const desk=f.at(5.743*s,1.194,-.15)
    ledger(desk.at(.083,.001,.324,s*.117))
    sealSet(desk.at(1.431,.002,.192))
    const name=desk.at(.041,-.779,.744)
    name.bevel(0,0,0,1.992,.413,.058,ochre,K.bronze,.015)
    name.sign(0,.025,.036,1.913,.362,s<0?'玄龙门':'学生会',foil,deep,'plate')
    const cabinetFace=f.at(13.867*s,0,-3.832,-s*half)
    cabinet(cabinetFace)
  }
  city.frame('学生会档案柜',f.p(-9.082,2.134,-3.219),f.p(-13.683,2.353,-3.833),54)
}
