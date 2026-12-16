import type {City} from '../city'
import {Build,K} from '../geometry'
import {type Pt,type XZ,half,TAU,PI,sin,cos} from '../math'
import {sides,ladder} from '../craft'
import {stationFinish,platformFinish,landingFinish,probeFinish} from './fallsWorks'

const steel=0x44565a, graphite=0x26363b, paint=0xcbcfc7, alloy=0x93a8a8
const yellow=0xebb747, ochre=0xab7129

function rail(g:Build,a:XZ,b:XZ){
  const [f,d]=g.span(a,b),m=f.detail(1)
  const n=Math.ceil(d/1.84)
  for(let i=0;i<=n;i++){
    const x=(i/n-.5)*d
    f.box(x,0,0,.068,1.07,.068,steel,K.panel)
    m.box(x,.907,0,.086,.134,.086,yellow,K.panel)
    m.box(x,.005,0,.122,.16,.122,graphite)
  }
  f.rod([-d*.5,1.071,0],[d*.5,1.071,0],.041,yellow,K.panel,8)
  m.rod([-d*.5,.555,0],[d*.5,.555,0],.027,alloy,K.panel,6)
  f.box(0,.015,0,d,.113,.057,steel,K.panel)
  f.collider(0,0,0,d,1.082,.09,'rail','metal')
}

function pipe(g:Build,x:number,z:number,r:number,main:boolean){
  const f=g.at(x,0,z)
  const d=f.detail(1),m=f.detail(2)
  const c=main?0x9eacab:yellow
  const h=main?11.46:10.68,rr=main?.94:.72
  f.post(0,-5,0,r,h+5,c,16,K.panel)
  f.disc(0,-5,0,r,h+5,'wall','metal')
  function bend(axis:(u:number)=>Pt,turn:boolean){
    const point=(i:number,j:number):[Pt,Pt]=>{
      const a=half*i/9,b=TAU*j/16
      const [x,y,z]=axis(i)
      const n:Pt=[cos(b),sin(b)*(turn?cos(a):sin(a)),sin(b)*(turn?sin(a):cos(a))]
      return [[x+r*n[0],y+r*n[1],z+r*n[2]],n]
    }
    for(let i=0;i<9;i++)for(let j=0;j<16;j++){
      const [a,na]=point(i,j),[b,nb]=point(i+1,j),[c1,nc]=point(i+1,j+1),[d,nd]=point(i,j+1)
      f.quad(a,b,c1,d,c,K.panel,undefined,[na,nb,nc,nd])
    }
  }
  const elbow=(i:number):Pt=>[0,h+rr*sin(half*i/9),rr*(cos(half*i/9)-1)]
  bend(elbow,false)
  f.tube(elbow(9),[0,h+rr,-5.15],r,r,c,16,K.panel,false)
  // Return elbow under the deck.
  const turn=(i:number):Pt=>[0,h+rr*(2-cos(half*i/9)),-5.15-rr*sin(i*half/9)]
  bend(turn,true)
  f.post(0,h+rr*2,-5.15-rr,r,15.04-h-rr*2,c,16,K.panel)
  for(let i=0;i<5;i++){
    const y=-2.56+i*3.17
    f.post(0,y,0,r+.074,.136,steel,14,K.panel)
    d.post(0,y+.053,0,r+.092,.039,graphite,14)
    d.post(0,y+.192,0,r+.006,.126,main?yellow:graphite,14,K.panel)
    d.post(0,y+.383,0,r+.005,.039,main?yellow:graphite,14,K.panel)
    for(let k=0;k<8;k++){
      const t=TAU*k/8
      m.post((r+.044)*cos(t),y-.039,(r+.044)*sin(t),.022,.212,alloy,6,K.panel)
    }
  }
  for(const z of [-1.64,-3.65,-4.81]){
    d.tube([0,h+rr,z],[0,h+rr,z-.112],r+.035,r+.035,steel,14,K.panel)
  }
}

function cabin(city:City,f:Build){
  const m=f.detail(1),n=f.detail(2)
  const w=5.26,d=2.91
  // A prefabricated instrument room with a recess for the sensor array.
  f.block(0,.011,0,w,3.04,d,steel,K.panel,'wall','metal')
  f.bevel(0,.18,0,w+.15,.66,d+.12,paint,K.panel,.048)
  f.bevel(0,2.41,0,w+.28,.54,d+.24,paint,K.panel,.052)
  f.bevel(0,2.948,0,w+.35,.135,d+.31,graphite,K.panel,.037)
  f.block(0,3.08,0,w+.52,.078,d+.412,alloy,K.panel,'roof','metal')
  ladder(city,f,-w*.5-.252,3.158,.989,-half,3.158,false)
  for(let side=0;side<4;side++){
    const width=side%2===0?w:d
    const front=f.at(0,0,0,side*half).at(0,0,side%2===0?d/2:w/2)
    const a=front.detail(1)
    front.box(0,.039,.094,width+.13,.134,.182,graphite,K.panel)
    front.box(0,.813,.075,width+.08,.068,.138,yellow,K.panel)
    front.box(0,2.39,.127,width+.43,.084,.19,steel,K.panel)
    front.box(0,2.333,.147,width*.73,.047,.049,0xf6f4da,K.lamp)
    for(const s of sides){
      const edge=s*(width*.5-.041)
      front.box(edge,.078,.089,.153,2.91,.175,paint,K.panel)
      a.box(edge,.412,.192,.153,.644,.033,yellow,K.panel)
      a.box(edge,2.17,.192,.155,.126,.033,yellow,K.panel)
    }
    if(side===0||side===3){
      const count=side===0?4:2
      const step=(width-.358)/count
      for(let i=0;i<count;i++){
        const x=(i+.5-count/2)*step
        front.box(x,.929,.031,step-.047,1.37,.063,0x31505b,K.darkGlass)
        a.box(x,1.126,.081,step-.046,.034,.057,alloy,K.panel)
        for(let j=0;j<3;j++)a.box(x,2.05+j*.09,.082,step-.054,.041,.09,steel,K.panel)
      }
      for(let i=0;i<7;i++){
        const x=width*(i-3)/8
        a.box(x,.211,.067,.014,.528,.027,0x889693)
      }
    }else{
      front.box(0,.903,.015,width-.38,1.45,.08,0xa7b2ab,K.panel)
      const n=side===1?1:2
      for(let i=0;i<n;i++){
        const x=(i-(n-1)/2)*2.3
        front.box(x,1.18,.059,1.73,.94,.127,graphite,K.panel)
        for(let j=0;j<10;j++)a.box(x,1.202+.089*j,.128,1.67,.055,.089,alloy,K.panel)
      }
    }
  }
  f.sign(-1.291,2.511,d*.5+.137,2.06,.383,'三叠泉水文站',graphite,paint,'plate')
  f.sign(1.937,2.502,d*.5+.141,.89,.411,'04',graphite,yellow,'plate')
  for(let k=0;k<2;k++){
    const x=.975+k*.259
    m.beam([x,2.525,d*.5+.151],[x+.133,2.882,d*.5+.151],.032,.088,steel,K.panel)
  }
  // Instrument cabinets, roof exhausts, weather mast and lightning bond.
  for(const x of [-1.86,1.69]){
    f.bevel(x,3.15,-.16,1.04,.46,1.11,paint,K.panel,.047)
    m.post(x,3.609,-.16,.421,.055,steel,12,K.panel)
    for(let i=-3;i<=3;i++)n.box(x+i*.091,3.673,-.16,.022,.024,.771,alloy)
    f.collider(x,3.07,-.16,1.04,.552,1.11,'prop','metal')
  }
  f.box(-.41,3.15,-.77,.416,.36,.39,steel,K.panel)
  f.post(-.41,3.47,-.77,.089,3.04,alloy,8,K.panel,.045)
  f.post(-.41,6.48,-.77,.055,.156,0xf4623a,7,K.lamp)
  m.box(-.41,5.33,-.77,1.58,.069,.069,graphite,K.panel)
  for(const x of [-1.12,.31]){
    m.post(x,5.38,-.77,.051,.43,alloy,7,K.panel)
    m.post(x,5.81,-.77,.101,.242,paint,7,K.panel)
  }
  const console=f.at(.25,0,1.66)
  console.block(0,.048,0,1.14,1.42,.397,steel,K.panel,'prop','metal')
  console.bevel(0,.167,.015,1.07,1.23,.417,paint,K.panel,.068)
  console.bevel(0,.858,.233,.867,.397,.058,0x193138,K.darkGlass,.016)
  for(let i=0;i<18;i++){
    const x=(i-8.5)*.041
    const h=.043+.186*(.5+.47*sin(i*2.29))
    console.detail(2).box(x,.93,.268,.022,h,i%3===0?.025:.017,0x70d6bf,K.lamp)
  }
  for(let i=0;i<3;i++)console.detail(2).box(.13+i*.116,.728,.247,.064,.054,.023,i===0?yellow:0x76cbc2,K.lamp)
  city.lamp(f,0,2.36,2.06,1.21)
  stationFinish(f)
}

export function hydrology(city:City,g:Build,y:number){
  const f=g.at(0,y,0)
  f.block(20.35,-.464,-7.85,8.14,.464,6.6,steel,K.panel,'platform','metal')
  f.box(20.35,-.047,-7.85,8.19,.057,6.62,alloy,K.panel)
  for(let i=0;i<8;i++)for(let j=0;j<6;j++){
    f.detail(1).box(16.817+i*1.01,.011,-10.56+j*1.083,.988,.012,1.061,(j+i)%5===0?0x68787b:0x758687,K.panel)
  }
  f.flat(20.37,.026,-5.001,7.44,.071,yellow)
  f.flat(23.96,.027,-7.806,.07,5.65,yellow)
  for(const z of [-11.02,-4.68])rail(f,[16.41,z],[24.28,z])
  rail(f,[24.28,-11.02],[24.28,-4.68])
  rail(f,[16.41,-11.02],[16.41,-9.72])
  rail(f,[16.41,-6.21],[16.41,-4.68])
  for(const x of [18.47,23.21]){
    const z=-3.47
    g.block(x,-5.1,z,.47,19.93,.49,steel,K.panel,'wall','metal')
    g.box(x,5.13,z,.61,.44,.627,graphite,K.panel)
    g.box(x,10.27,z,.61,.32,.627,graphite,K.panel)
    g.box(x,14.48,-4.72,.48,.42,3.01,steel,K.panel)
    g.beam([x,10.56,z],[x,14.63,-6.13],.251,.29,steel,K.panel)
    g.beam([x,11.2,z],[x,14.57,-4.59],.193,.191,alloy,K.panel)
    g.box(x,13.86,z,.56,.223,.566,yellow,K.panel)
  }
  for(const x of [16.84,24.05])f.box(x,-.61,-7.85,.33,.345,6.57,graphite,K.panel)
  for(const z of [-4.72,-10.83]){
    f.box(20.35,-.62,z,8.1,.19,.26,graphite,K.panel)
    f.box(20.35,-.465,z,8.12,.092,.28,yellow,K.panel)
  }
  cabin(city,f.at(20.48,0,-9.04))
  // Tapping point upstream of the bridge. Pipe runs and bank stay to the
  // north of the free swimming lane along the tower quay.
  pipe(g,16.87,.083,.316,true)
  pipe(g,17.51,.089,.132,false)
  for(const yy of [1.57,4.85,8.37]){
    const joint=g.at(17.16,yy,.1)
    joint.box(0,0,-.35,1.18,.137,.171,steel,K.panel)
    joint.box(.33,0,-1.78,.174,.138,2.89,steel,K.panel)
    joint.beam([.37,.063,-.4],[1.31,-.68,-3.43],.124,.14,alloy,K.panel)
    joint.detail(1).box(.32,-.057,.116,.342,.238,.088,ochre,K.panel)
  }
  for(const yy of [7.06,9.07])g.box(20.85,yy,-3.48,4.81,.16,.21,steel,K.panel)
  g.box(20.87,6.81,-3.19,2.38,2.54,.32,graphite,K.panel)
  g.box(20.87,6.878,-3,2.26,2.4,.122,paint,K.panel)
  g.box(20.87,6.976,-2.92,2.09,.286,.06,yellow)
  g.sign(20.88,7.56,-2.913,1.83,1.441,'04',graphite,yellow,'plate')
  platformFinish(g,y)
  city.mark('水文站',f.p(19.54,0,-6.64))
}

// A reversible service route feeds back into the west turn of the main
// stair. It also gives swimmers on the north face a way out of the lake.
export function servicePier(city:City,g:Build){
  const top=g.at(-29.1,11.4,-35.7),lower=top.at(0,-12.73,-16.98)
  top.block(1.17,-.314,0,4.66,.314,2.32,steel,K.panel,'platform','metal')
  top.block(0,-.31,-8.34,2.32,.31,14.36,steel,K.panel,'platform','metal')
  for(let i=0;i<14;i++){
    const z=-1.673-1.026*i
    top.box(0,.001,z,2.23,.017,1.009,0x839191,K.panel)
    for(const s of sides)top.detail(1).flat(s*.865,.021,z,.057,.967,yellow)
  }
  for(let i=0;i<4;i++)top.box(-.541+i*1.166,.002,0,1.139,.018,2.23,0x839191,K.panel)
  rail(top,[-1.06,-15.42],[-1.06,1.06])
  rail(top,[1.06,-15.42],[1.06,-1.06])
  rail(top,[-1.06,1.06],[3.41,1.06])
  rail(top,[1.06,-1.06],[3.41,-1.06])
  lower.block(0,-.49,0,4.41,.49,3.69,steel,K.panel,'platform','metal')
  lower.box(0,-.04,0,4.43,.054,3.71,0x849493,K.panel)
  lower.flat(0,.017,-1.54,4.03,.094,yellow)
  for(const s of sides){
    rail(lower,[2.081*s,1.712],[2.081*s,-1.68])
    rail(lower,[2.081*s,1.712],[.79*s,1.712])
    for(const z of [-1.54,1.42]){
      lower.post(1.91*s,-4.63,z,.153,4.45,graphite,9)
      lower.disc(1.91*s,-4.63,z,.153,4.45)
      lower.detail(1).post(1.91*s,-1.09,z,.185,.23,alloy,9)
    }
    top.block(s*.894,-12.77,-15.18,.206,12.72,.243,steel,K.panel,'wall','metal')
    top.box(s*.894,.022,-15.18,.214,.383,.245,yellow,K.panel)
    top.box(s*.894,.407,-15.18,.181,.09,.204,0xffd98c,K.lamp)
    top.beam([s*.894,-2.67,-15.18],[s*.894,-.33,-12.52],.189,.176,steel,K.panel)
  }
  for(let i=0;i<5;i++){
    const y=-1.76-i*2.34
    top.box(0,y,-15.18,1.824,.116,.157,steel,K.panel)
    for(const s of sides)top.box(s*.894,y,-13.03,.169,.136,4.32,alloy,K.panel)
  }
  ladder(city,lower,0,0,-1.84,PI)
  ladder(city,top,0,0,-15.52,PI,12.73,false)
  city.lamp(lower,-1.02,1.58,1.28,.98)
  lower.post(-1.02,.027,1.28,.058,1.45,steel,7)
  lower.post(-1.02,1.47,1.28,.123,.235,0xffe096,8,K.lamp)
  lower.post(-1.02,1.7,1.28,.149,.078,yellow,8)
  landingFinish(top,lower)
}

// Mechanical level indicator behind the two rails. The arc turns through
// 240 degrees, with longer major divisions and a short counterweight.
function levelGauge(g:Build,side:number){
  const d=g.detail(2),n=g.detail(3)
  d.tube([0,0,-.033],[0,0,.034],.123,.118,graphite,24,K.panel)
  d.tube([0,0,.033],[0,0,.047],.106,.103,ochre,24,K.bronze)
  d.tube([0,0,.046],[0,0,.05],.097,.094,0xf6efd7,24,K.enamel)
  const p=(a:number,r:number,z:number):Pt=>[r*sin(a),r*cos(a),z]
  for(let i=-9;i<=9;i++){
    const a=TAU*i/27
    n.rod(p(a,i%3?.074:.063,.052),p(a,.089,.052),i%3?.0017:.003,i>5?0xc44d2e:graphite,K.panel,4)
  }
  const angle=.43*side+.18
  d.tri(p(angle-.18,-.032,.056),p(angle+.18,-.032,.056),p(angle,.077,.057),0xbd3421,K.enamel)
  d.tube([0,0,.056],[0,0,.063],.012,.01,steel,8,K.panel)
}

// A slim cable tray set in the shadow of the overhang connects the level
// probes in the galleries to the station without crossing a walking line.
export function sensors(city:City,g:Build,width:number){
  const d=g.detail(1),n=g.detail(2)
  const start=-width*.5
  d.box(0,2.665,0,width,.136,.108,graphite,K.panel)
  d.rod([start,2.729,.075],[-start,2.729,.075],.026,alloy,K.panel)
  d.rod([start,2.823,.043],[-start,2.823,.043],.026,ochre,K.panel)
  const steps=Math.ceil(width/2.51)
  for(let i=0;i<=steps;i++){
    const x=start+i*width/steps
    d.box(x,2.614,-.164,.068,.061,.643,steel,K.panel)
    d.box(x,2.616,.123,.068,.26,.046,alloy,K.panel)
    if(i%3!==0)continue
    d.box(x,2.449,.191,.543,.138,.223,steel,K.panel)
    d.box(x,2.405,.199,.406,.083,.187,0xffecba,K.lamp)
    n.box(x,2.456,.314,.408,.019,.014,yellow)
    city.lamp(g,x,2.31,.273,.83)
  }
  for(const s of sides){
    const f=g.at((width*.5-1.22)*s,0,.052)
    probeFinish(f)
    f.bevel(0,1.328,0,.487,.829,.233,steel,K.panel,.045)
    f.bevel(0,1.351,.119,.434,.782,.042,alloy,K.panel,.013)
    f.box(0,1.806,.148,.389,.165,.03,graphite,K.panel)
    f.box(0,1.442,.148,.389,.084,.031,yellow)
    f.post(0,2.12,0,.035,.578,steel,7)
    levelGauge(f.at(-.053,1.664,.151),s)
    const near=f.detail(2)
    near.bevel(.12,1.561,.143,.073,.215,.021,graphite,K.panel,.006)
    for(let i=0;i<6;i++)near.box(.12,1.579+i*.031,.156,.046,.019,.009,i<4?0x8af0cf:steel,i<4?K.lamp:K.panel)
    for(const a of sides)for(const y of [1.392,2.092])
      near.tube([a*.179,y,.137],[a*.179,y,.154],.013,.011,graphite,6,K.panel)
    for(const y of [2.216,2.512])near.post(0,y,0,.048,.052,ochre,9,K.bronze)
    for(let i=0;i<4;i++)f.detail(2).box(-.119+.074*i,1.86,.169,.046,.051,.014,0xa5f8d9,K.lamp)
  }
}
