import {Build,K} from '../geometry'
import {compact} from '../build-mode'
import {sides} from '../craft'
import {PI,TAU,cos,sin,half,tint,type Pt} from '../math'
import {spin,sweep,roundel} from './harborForms'
import {band,windBell} from './roomCraft'

const ink=0x2e3035,red=0xb24033,teal=0x276461,sea=0x83bfb1,verdigris=0x527c72
const bronze=0xa06036,copper=0xce8742,brass=0xeeb556,ivory=0xffe4b6,cedar=0x7a4430

// A Bourdon gauge and a glass sight column, both inset under the stairs.
// Keep the highest corner below the sloping stringer. The existing chart
// recorder occupies the adjacent bay at local Z -2.591.
function gauge(g:Build,r:number,amount:number){
  const f=g.detail(2),a=g.detail(3)
  f.tube([0,0,-.109],[0,0,-.031],r*1.102,r,bronze,18,K.bronze,true,false)
  f.tube([0,0,-.034],[0,0,-.007],r,r*.991,ivory,20,K.enamel,true,false)
  roundel(f,r,.012,brass,K.bronze,compact?14:24)
  const q=(t:number,v:number,z=0):Pt=>[v*r*sin(t),v*r*cos(t),z]
  const steps=compact?12:24
  for(let j=0;j<=steps;j++){
    const t=(j/steps-.5)*4.72
    const c=j>=steps*.82?red:ink
    f.quad(q(t-.023,.862),q(t+.023,.862),q(t+.019,j%3?.712:.586),q(t-.019,j%3?.712:.586),c,K.enamel)
    if(j>steps*.82)a.quad(q(t,.93),q(t-4.72/steps,.93),q(t-4.72/steps,.884),q(t,.884),red,K.enamel)
  }
  const t=(amount-.5)*4.72
  f.tri(q(t-half,.086,.015),q(t,.778,.015),q(t+half,.086,.015),red,K.lacquer)
  f.oval(0,0,.017,r*.115,r*.115,.019,ink,K.bronze,8,4)
  a.tube([0,0,.033],[0,0,.04],r*.051,r*.049,brass,8,K.gold)
  for(const k of [-1,0,1])a.box(k*r*.12,-r*.467,0,r*.071,r*.13,.009,bronze,K.bronze)
}

function condenser(g:Build){
  const f=g.detail(1),a=g.detail(2),d=g.detail(3)
  f.bevel(0,.009,-.411,2.247,.166,.917,ink,K.ashlar,.033)
  f.bevel(0,.17,-.47,2.127,1.526,.382,teal,K.enamel,.032)
  f.bevel(0,1.656,-.368,2.232,.092,.794,bronze,K.bronze,.019)
  for(const s of sides){
    f.bevel(s*1.028,.131,-.189,.114,1.589,.374,ink,K.bronze,.021)
    for(const y of [.152,1.573])a.box(0,y,-.111,2.151,.038,.206,copper,K.bronze)
    for(const v of [.206,.521,.808,1.134,1.553])d.tube([s*1.028,v,-.031],[s*1.028,v,.023],.023,.021,brass,6,K.bronze,true,false)
  }
  const tank=f.at(.247,.166,-.122),q=tank.detail(2)
  spin(tank,[[.21,0],[.231,.042],[.225,.101],[.191,.123],[.191,.197,brass],[.173,.212]],bronze,K.bronze,14)
  spin(tank,[[.163,.199],[.177,.264],[.177,1.148],[.161,1.23],[.132,1.253]],0x164947,K.enamel,14)
  spin(tank,[[.187,1.193],[.218,1.219],[.222,1.273],[.135,1.392],[.096,1.412],[.083,1.488]],copper,K.bronze,14)
  for(const [y,r]of [[.178,.204],[1.219,.222],[1.426,.107]])tank.post(0,y,0,r,.034,brass,12,K.bronze)
  // Refractive blue and green bands are visible through the winding.
  spin(q,[[.18,.201],[.182,.745],[.181,.792,sea],[.173,.813]],0x408b77,K.enamel,14)
  sweep(q,t=>[.191*sin(TAU*t*4.5),.24+t*.911,.191*cos(TAU*t*4.5)],compact?40:63,.023,copper,K.bronze,6)
  for(const s of sides)q.post(s*.206,.18,0,.019,1.081,brass,6,K.bronze)
  for(const s of [0,1]){
    const p=f.at(.712,.267,-.071)
    const x=.116*s
    p.post(x,0,0,.032,1.203,copper,8,K.bronze)
    p.post(x,.101,0,.041,s?.513:.938,s?0xc07c5e:sea,8,K.enamel)
    for(const y of [0,1.163])p.post(x,y,0,.054,.074,ink,7,K.bronze)
  }
  gauge(f.at(-.542,1.145,.023),.338,.628)
  for(const k of sides){
    const valve=a.at(-.547+k*.207,.495,.011)
    valve.tube([0,0,-.278],[0,0,0],.06,.038,bronze,9,K.bronze)
    roundel(valve,.112,.016,k>0?red:sea,K.enamel,12)
    for(let i=0;i<3;i++){
      const angle=i*TAU/3
      valve.rod([0,0,0],[.11*cos(angle),.11*sin(angle),0],.011,brass,K.bronze,4)
    }
  }
  for(let j=0;j<16;j++){
    const y=.426+j*.055
    d.box(.551,y,-.053,j%3?.047:.084,.014,.019,ivory,K.enamel)
  }
  a.box(.551,.346,-.168,.128,.967,.201,ink,K.enamel)
  // Follow the casing instead of penetrating the sloping treads.
  a.rod([-.129,.317,-.067],[-.129,1.562,-.067],.031,verdigris,K.bronze)
  a.rod([-.129,.317,-.067],[.242,.317,-.067],.034,verdigris,K.bronze)
  for(const y of [.32,.913,1.51])a.post(-.129,y,-.067,.053,.053,brass,7,K.bronze)
}

// Twin cane sieves and their mineral samples hang from joists in the
// gap between the apothecary and the round observation table.
function drying(g:Build,r:number,seed:number){
  const f=g.detail(1),a=f.detail(2),d=f.detail(3)
  const n=compact?14:22
  const drop=.796+seed*.11
  f.rod([0,0,0],[0,-.179,0],.023,ink,K.bronze)
  const hoop=f.at(0,-drop,0)
  spin(hoop,[[r*.77,0],[r,.038],[r+.012,.184],[r,.202,ivory],[r-.027,.197],[r-.027,.068]],
    0xa46934,K.wood,n)
  a.at(0,-drop,0).post(0,.151,0,r+.014,.022,0xf2bd69,n,K.wood)
  const count=compact?7:11
  for(let j=-count;j<=count;j++){
    const x=.943*r*j/count,length=Math.sqrt(r*r*.953-x*x)
    hoop.flat(x,.036,0,.699*r/count,2*length,j%2?0xd1a464:0xbc7d3c,K.wood)
    hoop.flat(0,.042,x,2*length,.722*r/count,j%2?0xf2c067:0xd49546,K.wood)
  }
  for(let j=0;j<3;j++){
    const t=TAU*j/3+.195
    a.rod([0,-.169,0],[r*sin(t),-drop+.163,r*cos(t)],.011,bronze,K.wood,5)
  }
  const pigments=[0x518074,0x819441,0xbaa13d,0xce703e,0xc24632]
  for(let j=0;j<7;j++){
    const u=j*TAU/7,t=a.at((r-.029)*sin(u),-drop+.136,(r-.029)*cos(u),u)
    const dye=pigments[(j+seed)%5]
    t.rod([0,.017,0],[0,-.293,.131],.009,0xbc9b4d,K.wood,4)
    for(const s of sides){
      const len=.314+.104*sin(j+s+seed)
      const root:Pt=[0,-.117,.064],tip:Pt=[s*.095,-.111-len,.173]
      t.quad(root,[s*.105,-.189,.136],tip,[s*.051,-.265,.095],dye,K.cloth)
      t.tri(root,tip,[s*.034,-.282,.132],tint(dye,1.28),K.cloth)
    }
    if(!compact)d.at((r-.029)*sin(u),-drop+.136,(r-.029)*cos(u),u).oval(0,-.297,.127,.043,.055,.042,
      j%2?red:0xe5a12d,K.cloth,6,3)
  }
}

export function apothecaryWorkshop(g:Build){
  g=g.finishing()
  condenser(g.at(6.484,0,-.218,-half))
  drying(g.at(-5.767,4.399,-.731),.602,1)
  drying(g.at(-5.767,4.399,.832),.47,2)
  // A slim cove runs along the inside of the tall side wall. It breaks at
  // the west entrance so it can never cross the door pocket.
  const d=g.detail(2)
  for(const [z,l]of [[-5.304,3.079],[3.424,6.658]]){
    d.box(-9.824,.015,z,.154,.223,l,cedar,K.wood)
    d.box(-9.811,.212,z,.192,.046,l,bronze,K.bronze)
  }
}

// Two inclined arcs are mounted directly on the existing screens. Their
// weighted plumbs point toward the powder samples, below each noon mark.
function balance(g:Build,right:boolean){
  const f=g.detail(1),a=g.detail(2),n=compact?22:34
  f.bevel(0,0,0,2.82,.083,.141,ink,K.lacquer,.019)
  for(const side of sides){
    f.post(side*1.143,.031,0,.088,.168,bronze,8,K.bronze,.053)
    f.oval(1.143*side,.183,0,.091,.095,.092,brass,K.bronze)
    const x=side*.738
    a.post(x,.08,0,.029,.69,copper,8,K.bronze)
    const tube=a.at(x,.133,.008)
    spin(tube,[[.081,0],[.098,.033],[.094,.061],[.057,.126],[.054,.294],[.089,.358],
      [.091,.396],[.053,.437],[0,.446]],side>0?sea:0xe6873c,K.enamel,9)
  }
  const p=(t:number,r:number,z=0):Pt=>[r*cos(t),.166+.807*r*sin(t),z]
  for(const s of [0,1]){
    const r=1.146-.158*s
    sweep(f,t=>p(PI*t,r),n,s?.019:.047,s?brass:verdigris,K.bronze,s?5:7)
  }
  for(let i=0;i<25;i++){
    const t=i*PI/24
    a.rod(p(t,1.169,.033),p(t,i%4?1.076:.973,.033),i%4?.008:.022,brass,K.gold,5)
  }
  const origin:Pt=[0,.213,0]
  f.rod([0,.062,0],origin,.066,ink,K.bronze,8)
  f.rod([0,.213,-.154],[0,.213,.241],.047,copper,K.bronze,9)
  for(const [side,angle]of [[1,right?.68:1.995],[-1,right?1.673:2.617]]){
    const tip=p(angle,1.141,.131*side)
    f.rod([0,.213,.116*side],tip,.022,brass,K.bronze,6)
    f.oval(...tip,.059,.059,.055,side===1?red:sea,K.enamel)
    f.rod(tip,[tip[0],.274,tip[2]],.007,copper,K.bronze,5)
    a.post(tip[0],.211,tip[2],.014,.089,brass,8,K.bronze,.061)
  }
  gauge(a.at(0,.438,.218),.254,right?.641:.288)
  for(const sign of sides){
    const v=f.at(sign*1.541,.064,0)
    v.rod([0,-.019,0],[-sign*.47,.113,0],.023,brass,K.bronze,6)
    spin(v,[[.069,0],[.078,.027],[.066,.059],[.042,.153],[0,.232]],sea,K.enamel,9)
  }
}

export function cloudObservatory(g:Build){
  g=g.finishing()
  const dial=g.at(-1.92,.031,.713).detail(2)
  band(dial,.005,2.231,.027,bronze,48)
  band(dial,.005,1.808,.042,brass,48)
  for(let i=0;i<48;i++){
    const f=dial.at(0,.007,0,i*TAU/48)
    if(i%6)f.flat(0,0,2.008,.017,i%3?.082:.213,copper,K.bronze)
    else{
      f.quad([-.151,0,2.01],[0,0,1.84],[.151,0,2.01],[0,0,2.174],brass,K.bronze)
      f.quad([-.09,.003,2.01],[0,.003,1.922],[.09,.003,2.01],[0,.003,2.111],i%12?teal:red,K.enamel)
    }
  }
  balance(g.at(-6.14,2.239,.718),false)
  balance(g.at(2.324,2.239,.718),true)
  windBell(g.at(0,4.143,8.313),true)
}
