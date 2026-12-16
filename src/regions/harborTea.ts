import {Build,K} from '../geometry'
import {C,sides,lantern,railing,stairRails,lotusMark} from '../craft'
import type {City} from '../city'
import {PI,half,TAU,sin,cos,type Pt} from '../math'
import {roof,moss,column} from '../roofs'
import {tea,plant,jar,shelf,leanRoof,blind,lattice} from './harborTools'
import {moon,medallion,corbel,silkLamp} from './harborCarving'
import {bench,apothecary,counterObjects,gourd,specimen} from './harborAlchemy'
import {cloudVessel,exhausts} from './harborFurnace'
import {alchemySeal,sweep} from './harborForms'
import {hallFinish} from './harborInstitute'
import {apothecaryWorkshop,cloudObservatory} from './harborInstruments'
import {fittings,furnaceBand} from './landmarkFinishes'

const floorH=4.92
const title='炼丹术研究所'

function gildedLozenge(g:Build,w:number,h:number,stroke:number){
  const t=1-stroke/Math.min(w,h)
  for(const a of sides)for(const b of sides){
    g.quad([0,h*a,0],[b*w,0,0],[b*w*t,0,0],[0,h*t*a,0],tea.amber)
  }
}

// A silk painting made from overlapping bands of mist and peaks. All colours
// are part of the screen itself, so it reads correctly by day or lantern light.
function silkLandscape(g:Build,w:number,h:number,seed:number){
  const p=(x:number,y:number,z=0):Pt=>[(x-.5)*w,y*h,z]
  g.quad(p(0,0),p(1,0),p(1,1),p(0,1),0xeed6a2,K.cloth)
  const sx=seed>0?.718:.245
  const sun=(t:number)=>p(sx+.085*h/w*cos(t*TAU),.689+.085*sin(t*TAU),.003)
  for(let i=0;i<18;i++)g.tri(p(sx,.689,.003),sun(i/18),sun((i+1)/18),0xcf8054)
  for(let j=0;j<3;j++){
    const z=.006+.003*j
    const peak=(t:number)=>.563-.174*j+.107*sin(11*t+seed+j)+.063*cos(t*35+seed*j)+.037*sin(52*t+j)
    const col=[0x9bad9b,0x628f86,0x346c68][j]
    for(let n=0;n<31;n++){
      const x=n/31,u=(n+1)/31
      g.quad(p(x,0,z),p(u,0,z),p(u,peak(u),z),p(x,peak(x),z),col,K.cloth,undefined,
        undefined,[0xeacf98,0xeacf98,col,col])
    }
  }
  for(let i=0;i<4;i++){
    const x=.434-.049*i,y=.71-.027*i+.022*sin(i*3)
    for(const s of sides)g.tri(p(x,y,.014),p(x+.016*s,y+.031,.014),p(x+.029*s,y+.026,.014),0x4d645d)
  }
  for(let k=0;k<3;k++){
    const y=.043+.019*k
    g.quad(p(.877,y,.016),p(.905,y,.016),p(.905,y+.015,.016),p(.877,y+.015,.016),0xad493a)
  }
}

function plaque(g:Build,y:number,z:number,w:number,h:number,txt:string){
  g.bevel(0,y-.079,z,w+.22,h+.16,.194,tea.walnut,K.wood,.054)
  g.bevel(0,y-.032,z+.098,w+.09,h+.064,.052,tea.trim,K.gold,.018)
  g.sign(0,y,z+.128,w,h,txt,0xffdfa1,tea.jade)
  for(const s of sides){
    g.detail(1).box(s*w*.521,y+.10,z+.06,.079,h-.20,.193,tea.amber)
    g.detail(2).box(s*w*.577,y+.14,z-.032,.256,.124,.24,tea.cedar,K.wood)
    const cap=g.detail(1).at(s*(w*.5+.068),y+h*.5,z+.069)
    for(const k of sides){
      cap.bevel(0,k*(h*.5-.066)-.083,.039,.113,.166,.078,0x9f6439,K.bronze,.018)
      cap.tube([0,k*(h*.5-.066),.075],[0,k*(h*.5-.066),.109],.029,.021,tea.trim,7,K.gold)
      cap.box(-s*.114,k*(h*.5+.036)-.014,.018,.309,.028,.078,0xc78947,K.bronze)
    }
  }
}

// A stepped bearing block wraps each old post. Exposed tenons, clamp shoes and
// the stop at the bottom are aligned to the post, not printed on the wall.
function postFittings(g:Build,depth:number){
  const d=g.detail(2),f=g.detail(1)
  const y=3.417
  f.post(0,y,0,.194,.085,0x75482f,14,K.bronze)
  d.tube([0,y+.057,0],[0,y+.069,0],.198,.198,tea.trim,14,K.gold,false)
  for(const a of [0,half,-half]){
    const p=d.at(0,y+.037,0,a)
    p.tube([0,0,.181],[0,0,.21],.023,.017,tea.amber,7,K.gold)
  }
  for(let i=0;i<3;i++){
    const tier=d.at(0,3.602+.135*i,.016)
    const span=.461+i*.137
    tier.bevel(0,0,0,span,.125,depth+.138*i,i===1?tea.cedar:tea.walnut,K.lacquer,.016)
    for(const k of sides)tier.box(k*(span*.5-.074),.019,depth*.5+.069*i,.077,.082,.055,tea.amber,K.wood)
  }
  f.bevel(0,3.972,.0,1.064,.139,depth+.372,tea.lacquer,K.wood,.021)
}

function screenFrame(g:Build){
  const d=g.detail(2),q=g.detail(3)
  for(const s of sides){
    const f=d.at(0,0,s*.101,s>0?0:PI)
    f.bevel(0,.072,.016,3.23,.29,.038,tea.walnut,K.lacquer,.015)
    f.bevel(0,.112,.039,3.12,.204,.027,tea.lacquer,K.lacquer,.009)
    for(let i=-4;i<=4;i++){
      const j=f.at(i*.332,.211,.059)
      gildedLozenge(j,.115,.069,.018)
      j.tube([0,0,-.009],[0,0,.009],.022,.015,0x925222,7,K.bronze)
    }
    for(const k of sides){
      f.box(1.657*k,.324,.0,.077,1.881,.076,tea.cedar,K.wood)
      f.box(1.627*k,.456,.042,.017,1.706,.024,tea.trim,K.gold)
      for(const y of [.477,1.924]){
        const z=q.at(k*1.674,y,s*.143,s>0?0:PI)
        z.bevel(0,0,0,.193,.231,.032,0x91522f,K.bronze,.014)
        for(const a of sides)z.tube([a*.058,.114,.014],[a*.058,.114,.036],.019,.014,tea.trim,7,K.gold)
      }
    }
    f.box(0,2.162,.018,3.664,.076,.138,tea.walnut,K.lacquer)
    f.box(0,2.221,.018,3.71,.022,.151,tea.amber,K.bronze)
  }
  for(const k of sides){
    const foot=d.at(1.56*k,.116,0)
    foot.bevel(0,0,0,.151,.073,.557,0x683426,K.wood,.018)
    for(const a of sides){
      foot.beam([0,.043,.26*a],[0,.242,.124*a],.081,.067,tea.cedar,K.wood)
      foot.post(0,.076,.222*a,.029,.019,tea.trim,7,K.gold)
    }
  }
}

// Shared woodwork for the two street entrances and the upstairs landing.
// The pull stays on the trailing stile on both faces of the panel.
function slide(city:City,frame:Build,name:string,w:number,h:number,travel:number,range:number){
  const item=city.action(frame,'door',name,[0,0,0],0,[-travel,0,0],range)
  item.base=frame.v(0,0,0)
  item.body=frame.collider(0,0,0,w,h,.146,'gate','wood')
  item.body.noClimb=true
  item.object=city.moving(frame,g=>{
    const y=h*.59,r=w>3?.341:.256
    g.box(0,.014,0,w-.112,.796,.099,tea.cedar,K.wood)
    g.box(0,.811,0,w-.154,h-.899,.056,tea.canvas,K.lamp)
    for(const t of [.012,.735,h-.118])g.box(0,t,0,w,.111,.134,tea.walnut,K.wood)
    const n=w>3?5:3
    for(let i=1-n;i<n;i++)g.box(i*w/(2*n),.839,0,.042,h-.943,.087,tea.lacquer,K.wood)
    for(const s of sides){
      g.box((w-.117)*.5*s,.006,0,.117,h-.006,.141,tea.lacquer,K.lacquer)
      const f=g.at(0,0,0,s<0?PI:0)
      for(const k of sides){
        f.box(k*w*.238,.196,.057,w*.437,.466,.022,tea.walnut,K.wood)
        f.box(k*w*.238,.225,.071,w*.437-.057,.411,.017,tea.lacquer,K.lacquer)
        gildedLozenge(f.at(k*w*.238,.43,.083),w*.13,.159,.033)
        for(const a of sides)f.beam([k*.555,y,.055],[0,y+a*.555,.055],.046,.025,tea.lacquer,K.wood)
      }
      f.tube([0,y,.042],[0,y,.085],r+.045,r+.022,tea.trim,24,K.bronze)
      alchemySeal(f.at(0,y,.087),r,tea.jade,tea.chalk)
      const x=s*(w*.5-.18)
      f.box(x,.877,.066,.133,.509,.059,tea.walnut,K.lacquer)
      for(const t of [.92,1.341])f.box(x,t,.105,.08,.047,.063,tea.amber,K.bronze)
      f.post(x,.929,.124,.022,.426,tea.trim,8,K.gold)
    }
  })
}

function threshold(f:Build,z:number){
  // The wall's floor ends .31 m outside the building line. Continue its
  // level to the sliding track, then step down onto the existing quay.
  f.block(0,-.148,.463,3.49,.148,.306,tea.cedar,K.wood,'ground','wood')
  f.flat(0,.006,z,3.43,.108,tea.walnut,K.wood)
  f.flat(0,.009,z,3.43,.021,tea.trim,K.bronze)
}

function streetDoor(city:City,f:Build,name:string,travel:number){
  threshold(f,.356)
  const track=f.at(0,0,.356)
  slide(city,track,name,3.27,3.044,travel,2.28)
  track.box(-travel/2,3.047,0,travel+3.37,.112,.216,tea.walnut,K.wood)
  track.box(-travel/2,3.079,.115,travel+3.37,.032,.026,tea.amber,K.bronze)
  for(const s of sides){
    for(const t of sides)track.box(s*1.734,0,t*.208,.16,3.052,.101,tea.lacquer,K.wood)
    track.collider(s*1.734,0,-.036,.16,3.052,.579,'wall','wood').noClimb=true
  }
  // At full travel the moving collider sleeps. The recessed wall behind
  // the parked panel still keeps pedestrians clear of its wooden frame.
  track.collider(-travel,0,-.132,3.27,3.044,.426,'wall','wood').noClimb=true
}

function waterDoor(city:City,f:Build){
  threshold(f,.427)
  const gate=f.at(0,0,.427)
  // At full travel the round inlay sits inside the adjacent moon window.
  const item=city.action(gate,'door','推开临水门',[0,0,0],0,[-4,0,0],2.29)
  item.base=gate.v(0,0,0)
  item.body=gate.collider(0,0,0,3.27,3.12,.156,'gate','wood')
  item.object=city.moving(gate,g=>{
    g.bevel(0,.055,0,3.24,.885,.136,tea.cedar,K.lacquer,.024)
    g.box(0,.94,0,3.16,2.135,.053,0xffdfa7,K.lamp)
    for(const s of sides){
      g.bevel(s*1.57,.03,0,.14,3.058,.179,tea.lacquer,K.lacquer,.019)
      const q=g.at(0,0,0,s>0?0:PI)
      for(const d of sides){
        q.bevel(d*.758,.155,.067,1.316,.68,.025,tea.walnut,K.wood,.011)
        q.bevel(d*.758,.232,.083,1.198,.52,.037,tea.lacquer,K.wood,.016)
        q.bevel(d*1.406,1.03,.102,.149,.487,.061,tea.walnut,K.wood,.025)
        for(const y of [1.082,1.457]){
          q.tube([d*1.406,y,.118],[d*1.406,y,.18],.073,.047,0xc58946,12,K.bronze)
        }
        sweep(q,t=>[d*1.406,1.085+.374*t,.162+.099*sin(t*PI)**.58],12,.023,tea.trim,K.bronze,9)
        for(const e of sides)for(const a of sides){
          const corner=q.at(.758*d+.55*e,.491+.219*a,.119)
          corner.box(-.105*e,0,0,.226,.022,.01,0xc58946,K.gold)
          corner.box(0,a>0?-.12:0,0,.024,.121,.011,0xc58946,K.gold)
        }
      }
      medallion(q.at(0,1.943,0),.43,.15)
    }
    for(const y of [.027,.879,1.093,2.744,2.977])g.bevel(0,y,0,3.23,.122,.206,tea.walnut,K.lacquer,.011)
    for(let i=-4;i<=4;i++)g.box(i*.31,.95,0,.048,2.09,.127,tea.lacquer)
    for(const s of sides)for(const t of sides){
      g.beam([0,1.944+s*.727,0],[t*.729,1.944,0],.146,.064,tea.lacquer)
    }
  })
}

// All exterior walls share a through-frame. Open bays provide physical views,
// with a low wooden balustrade and high transom surrounding the opening.
function wall(g:Build,w:number,kind:'entry'|'water'|'view'|'paper'|'moon'|'lime',shade:number){
  const d=g.detail(1),fine=g.detail(2),height=4.82
  for(const s of sides)g.box(s*w*.5,0,0,.207,height,.303,tea.lacquer,K.wood)
  g.box(0,3.104,0,w,1.59,.27,tea.chalk,K.plaster)
  g.box(0,3.051,0,w+.055,.178,.384,tea.walnut,K.wood)
  g.box(0,4.166,0,w,.357,.55,tea.lacquer,K.wood)
  d.box(0,4.226,0,w,.063,.59,tea.trim)
  g.collider(0,3.076,0,w,height-3.076,.275,'wall','wood')
  for(const s of sides){
    const u=d.at(0,3.261,.158*s,s>0?0:PI)
    u.box(0,0,0,w-.372,.755,.043,tea.walnut,K.wood)
    for(let j=-2;j<=2;j++){
      const x=j*(w-.64)/5
      const p=fine.at(x,3.627,s*.192)
      gildedLozenge(p,.317,.321,.066)
    }
  }
  if(kind==='entry'||kind==='water'){
    for(const s of sides){
      const a=(w-3.24)*.5
      g.block(s*(w-a)*.5,0,0,a,3.116,.25,tea.lacquer,K.wood,'wall','wood')
      d.box(1.68*s,0,0,.109,3.032,.305,tea.amber,K.wood)
      d.box(s*1.734,.012,0,.349,.223,.326,tea.walnut)
      d.box(s*1.586,2.885,0,.328,.193,.266,tea.cedar,K.wood)
      d.beam([s*1.60,2.59,0],[s*1.157,3.032,0],.15,.10,tea.amber,K.wood)
    }
    g.box(0,.005,0,3.31,.027,.318,tea.trim)
    return
  }
  const open=kind==='view'
  const h=kind==='lime'?3.1:.892
  g.block(0,0,0,w,h,.233,kind==='lime'?tea.chalk:tea.cedar,kind==='lime'?K.plaster:K.wood,'wall','wood')
  d.box(0,.012,0,w,.133,.311,tea.walnut)
  for(const s of sides){
    d.box(0,.217,s*.123,w-.22,.486,.047,tea.lacquer,K.wood)
    for(let i=0;i<3;i++)fine.box((i-1)*w*.287,.262,s*.151,w*.25,.39,.028,tea.cedar,K.wood)
  }
  if(kind==='lime')return
  if(kind==='moon')moon(g,w)
  else lattice(g.at(0,.897,0),w-.32,2.15,open)
  // Glazed screens and latticework block passage even where the view is open.
  g.collider(0,.883,0,w,2.18,.108,'wall','wood')
  if(shade>0&&kind!=='moon')blind(g,0,3.01,-.176,w-.34,shade)
}

function litCeiling(city:City,g:Build,h:number,w:number,d:number){
  const m=g.detail(1),n=g.detail(2)
  m.box(0,h-.279,0,w,.208,d,0xc1814c,K.wood)
  for(let i=-2;i<=2;i++)m.box(i*3.95,h-.541,0,.215,.281,d,tea.walnut,K.wood)
  for(let j=-2;j<=2;j++)m.box(0,h-.603,j*2.86,w,.356,.192,tea.lacquer,K.wood)
  for(let j=-1;j<=1;j++)for(const k of sides){
    const f=m.at(k*2.032,h-.517,j*3.93)
    f.box(0,-.071,0,1.18,.22,1.18,tea.walnut,K.wood)
    f.box(0,-.176,0,.897,.156,.897,tea.canvas,K.lamp)
    n.box(k*2.032,h-.702,j*3.93,.139,.046,.91,tea.cedar)
    city.lamp(f,0,-.295,0,.99)
  }
}

function serviceCounter(city:City,g:Build){
  const f=g.at(-5.86,0,-4.51),d=f.detail(2)
  apothecary(f.at(0,0,-2.06))
  f.block(0,0,.223,5.22,1.003,1.024,tea.walnut,K.wood,'prop','wood')
  f.bevel(0,.951,.223,5.421,.116,1.158,tea.cedar,K.lacquer,.038)
  f.bevel(0,.885,.223,5.342,.072,1.084,tea.walnut,K.wood,.021)
  d.box(0,.981,.803,5.363,.016,.006,tea.trim,K.gold)
  for(let i=-2;i<=2;i++){
    f.bevel(i,.082,.747,.918,.789,.055,tea.cedar,K.wood,.022)
    d.bevel(i,.144,.775,.816,.665,.038,tea.lacquer,K.wood,.014)
    for(const s of sides)d.box(i+.335*s,.183,.796,.027,.587,.024,tea.trim)
  }
  medallion(f.at(0,.476,0),.289,.829,false)
  counterObjects(city,f)
  fittings(f)
  plaque(f,3.021,-1.842,3.325,.892,'炼丹术研究会')
  for(const s of sides)lantern(city,f,s*2.06,4.134,.107,.363,0xffb35c)
  plant(f,3.43,0,.109,.346)
}

function stairwell(g:Build){
  // The opening above is cut out of four separate floor panels.
  const x=7.855,w=2.63,d=9.05,h=floorH
  g.incline(x,0,0,w,h,d,tea.cedar,K.wood,'wood',28)
  stairRails(g.at(x,0,0),w,d,h,'wood',8)
  for(const s of sides){
    const f=g.at(x+s*w/2,0,0)
    f.beam([0,.08,d*.5],[0,h+.08,-d*.5],.225,.22,tea.walnut,K.wood)
    const hit=f.collider(0,0,0,.155,h+.971,d,'rail','wood')
    hit.cap=(a,b)=>g.y+.971+h*(.5-g.local(a,b)[1]/d)
    for(let i=0;i<9;i++)f.detail(1).box(0,0,d*(.46-(i+.5)/9),.055,h*((i+1)/9),.092,tea.walnut)
  }
  const top=g.at(0,h,0)
  const panel=(x1:number,x2:number,z1:number,z2:number)=>{
    top.block((x1+x2)/2,-.251,(z1+z2)/2,x2-x1,.251,z2-z1,0xc17a47,K.wood,'platform','wood')
  }
  panel(-10.42,6.51,-7.44,8.6)
  panel(9.2,10.42,-7.44,8.6)
  panel(6.51,9.20,-7.44,-4.525)
  panel(6.51,9.20,4.525,8.6)
  railing(top,[6.40,-4.48],[6.40,4.668],0,'wood',false,true)
  railing(top,[6.40,4.668],[9.31,4.668],0,'wood')
  railing(top,[9.31,-4.48],[9.31,4.668],0,'wood',false,true)
}

function landingDoor(city:City,top:Build){
  // The final tread ends at z=-4.525. Turn left across the flat landing.
  // The panel slides parallel to the stair, inside a two-sided wind shield
  // on the upper floor, clear of both the handrail and the stair cut-out.
  const f=top.at(6,0,-5.94,half),h=2.652
  slide(city,f,'推开丹鼎观测室门',2.036,h-.022,2.17,2.13)
  f.block(1.172,0,0,.356,h,.394,tea.lacquer,K.wood,'wall','wood').noClimb=true
  f.collider(-2.157,0,0,2.32,h,.441,'wall','wood').noClimb=true
  f.block(-.974,h,0,4.741,.929,.41,tea.chalk,K.plaster,'wall','wood').noClimb=true
  for(const y of [h-.019,h+.845]){
    f.box(-.976,y,0,4.808,.132,.484,tea.walnut,K.wood)
    f.box(-.981,y+.043,0,4.823,.025,.501,tea.trim,K.bronze)
  }
  f.box(-3.306,0,0,.156,h+.873,.474,tea.lacquer,K.wood)
  for(const s of sides){
    const a=f.at(-2.157,0,s*.194,s<0?PI:0)
    a.box(0,0,0,2.32,h,.063,tea.cedar,K.wood)
    for(const k of sides){
      a.box(k*1.101,0,.026,.121,h,.089,tea.walnut,K.wood)
      a.box(k*1.018,.083,.05,.024,h-.157,.019,tea.trim,K.gold)
    }
    const art=a.at(0,.826,.035)
    art.box(0,-.049,0,2.006,1.626,.033,tea.walnut,K.wood)
    silkLandscape(art.at(0,0,.019),1.91,1.532,s)
    for(const x of [-.623,0,.623])gildedLozenge(a.at(x,.417,.035),.267,.162,.034)
    plaque(f.at(0,0,0,s<0?PI:0),h+.264,.233,1.691,.392,s>0?'丹鼎观测室':'下楼')
  }
  f.flat(0,.012,0,2.042,.107,tea.walnut,K.wood)
  f.flat(0,.015,0,2.042,.019,tea.trim,K.bronze)
}

function upper(city:City,g:Build){
  const d=g.detail(1),s=g.detail(2)
  const h=4.52
  for(const z of [-7.375,8.48]){
    const t=z>0?1:-1
    for(const x of [-10,-6,-2,2,6,10]){
      column(g,x,z,h,.181,tea.lacquer,tea.trim,.94)
      postFittings(g.at(x,0,z,t>0?0:PI),.393)
      if(t===1&&Math.abs(x)===6)lantern(city,g,x,h-.56,z+.84,.42,tea.silk)
    }
    railing(g,[-10,z],[10,z],0,'wood')
    g.box(0,h-.389,z,20.65,.35,.389,tea.lacquer,K.wood)
    g.box(0,h-.433,z,20.68,.069,.413,tea.trim,K.gold)
    for(let i=-2;i<=2;i++){
      if(i!==0||t===-1)blind(g,i*4,h-.418,z-.206*t,3.636,.78+(i+2)%3*.23)
      for(let a=-2;a<=2;a++){
        const f=s.at(i*4+a*.725,.50,z+.071*t)
        f.box(0,-.132,0,.236,.27,.041,tea.lacquer)
        gildedLozenge(f.at(0,0,.027),.171,.165,.041)
      }
    }
  }
  for(const k of sides){
    for(const z of [-3.407,.53,4.464])column(g,k*10,z,h,.185,tea.lacquer,tea.trim,.86)
    railing(g,[10*k,-7.354],[10*k,8.47],0,'wood')
    g.box(k*10,h-.354,.488,.428,.319,16.239,tea.lacquer,K.wood)
    d.box(k*10,h-.427,.488,.438,.083,16.391,tea.trim,K.gold)
    for(let j=0;j<4;j++){
      const f=g.at(10*k,0,-5.36+3.96*j,k*half)
      blind(f,0,h-.364,0,3.61,.831+(j%2)*.554)
    }
  }
  for(let j=0;j<54;j++){
    const z=-7.21+j*.293
    const edge=Math.abs(z)<4.525?6.51:10.36
    s.flat((edge-10.35)/2,.007,z,edge+10.35,.009,0x965334)
  }
  landingDoor(city,g)
  g.flat(-1.934,.012,.756,11.68,10.286,0x29403c,K.cloth)
  g.flat(-1.934,.018,.756,11.06,9.684,0xdca150,K.cloth)
  g.flat(-1.934,.023,.756,10.951,9.573,0x305449,K.cloth)
  lotusMark(d,-1.92,.031,.713,1.642,tea.trim,0x305449)
  cloudVessel(city,g.at(-1.92,.03,.713))
  for(const x of [-5.68,1.92])for(const z of [-2.42,3.85])bench(city,g.at(0,.024,0),x,z,(x>0?2:0)+(z>0?1:0))
  // Keep the old silk screens as wind shields for the observation tables.
  for(const x of [-6.14,2.324]){
    const f=g.at(x,0,.718)
    screenFrame(f)
    lattice(f.at(0,.428,0),3.476,1.766,false,tea.walnut,0x90bcaa)
    for(const k of sides)silkLandscape(f.detail(2).at(0,.606,k*.041,k<0?PI:0),3.216,1.435,x)
    f.block(0,0,0,3.57,.438,.208,tea.cedar,K.wood,'prop','wood')
    f.collider(0,.43,0,3.57,1.819,.176,'wall','wood')
    for(const k of sides)f.box(k*1.56,.01,0,.205,.137,.692,tea.walnut,K.wood)
  }
  for(const [x,z]of [[-8.96,-6.262],[8.923,7.247],[-8.964,7.17]])plant(g,x,0,z,.431)
  cloudObservatory(g)
  furnaceBand(city,g)
  litCeiling(city,g.at(-.041,0,.561),h+.313,20.611,16.55)
  for(const x of [-5.68,1.92])for(const z of [-2.433,3.85])lantern(city,g,x,h-.425,z,.308,0xffd488)
  g.box(0,h-.144,.5,20.48,.475,16.29,tea.walnut,K.wood)
  roof(g,0,h+.64,.5,25.96,20.46,5.79,moss,.738,.97)
  // A small dormer projects from the main slope, matching the green gable.
  g.box(3.472,h+.327,7.424,4.551,1.434,3.651,tea.lacquer,K.wood)
  lattice(g.at(3.472,h+.612,9.276),3.674,1.038,false,tea.cedar,0xffdea2)
  roof(g.at(3.47,0,7.68,half),0,h+1.914,0,6.543,6.366,1.696,moss,.841,.618)
}

function sideShop(city:City,g:Build){
  const f=g.at(14.035,0,2.89),d=f.detail(1)
  f.block(0,-.13,-.23,8.19,.17,8.15,tea.cedar,K.wood,'ground','wood')
  f.block(0,0,-3.779,7.984,4.564,.256,tea.chalk,K.plaster,'wall','wood')
  f.block(3.953,0,-.383,.246,4.477,6.86,tea.chalk,K.plaster,'wall','wood')
  for(const k of sides){
    wall(f.at(2.04*k,0,-3.934,PI),4.035,'paper',.41)
    wall(f.at(4.069,0,-.352+1.747*k,half),3.451,'paper',.39)
    column(f,3.864*k,3.751,4.34,.182,tea.lacquer,tea.trim,.835)
    lantern(city,f,3.474*k,4.083,4.711,.362,tea.silk)
  }
  f.box(0,4.026,3.798,8.326,.361,.432,tea.lacquer,K.wood)
  shelf(f.at(.031,0,-3.298),6.882,2.921,713)
  f.block(0,.028,2.476,7.898,1.013,1.051,tea.walnut,K.wood,'prop','wood')
  f.box(0,1.035,2.476,8.007,.115,1.196,tea.amber,K.wood)
  for(let x=-3.32;x<3.4;x+=1.107){
    d.box(x,.161,3.015,.991,.743,.076,tea.cedar,K.wood)
    d.box(x,.219,3.052,.858,.629,.037,tea.lacquer,K.wood)
    jar(f.detail(2),x,1.15,2.23,.231,x>1?tea.jade:tea.chalk)
    if(x<0)specimen(f.at(x,1.15,2.759),Math.round(x+3.32))
    else gourd(d.at(x+.228,1.15,2.784),.623,0xd69b50,false)
  }
  for(const u of [-1,0,1])blind(f,u*2.44,4.02,3.62,2.379,u?1.376:1.11)
  f.box(0,4.208,0,8.558,.276,8.331,tea.walnut,K.wood)
  roof(f,.71,4.853,.056,9.475,11.269,2.25,moss,.789,.597)
  for(const k of sides){
    f.box(3.684*k,.014,.144,.132,3.971,5.911,tea.walnut,K.wood)
    f.collider(3.684*k,0,.144,.151,3.979,5.911,'wall','wood')
  }
  city.lamp(f,0,2.243,2.56,2.26)
}

export function institute(city:City,g:Build){
  g.block(0,-.147,0,20.62,.147,14.62,0xb87345,K.wood,'ground','wood')
  city.room(g,20,14,4.876,title)
  city.room(g.at(0,floorH,.543),20.42,15.75,4.59,'丹鼎观测室')
  for(const k of sides){
    const f=g.at(0,0,7*k,k>0?0:PI)
    for(let i=-2;i<=2;i++){
      const v=f.at(4*i,0,0)
      wall(v,4,i===0?k>0?'water':'entry':k<0&&i>0?'lime':i===-1&&k>0?'moon':'view',i===-1?.88:1.05)
      if(k===-1&&i>0){
        const q=v.at(0,.955,.158).detail(1)
        q.box(0,-.113,0,3.151,1.953,.091,tea.walnut,K.wood)
        q.box(0,-.046,.046,3.009,1.816,.036,tea.trim)
        silkLandscape(q.at(0,0,.067),2.919,1.727,4*i)
      }
    }
    plaque(f,3.246,.419,3.883,.954,title)
    for(const x of [-6,-2,2,6]){
      column(f,x,.868,4.5,.176,tea.lacquer,tea.trim,1)
      postFittings(f.at(x,0,.868),.353)
      if(k===1)for(const a of sides)if(Math.abs(x)>2||a*x>0)corbel(f.at(x,3.186,.863),a)
      if(Math.abs(x)===2){
        if(k===1)silkLamp(city,f,x*1.412,3.969,1.515,.395)
        else lantern(city,f,x*1.39,3.973,1.151,.396,tea.silk)
      }
    }
    const a=g.at(k*10,0,0,k*half)
    for(let j=0;j<4;j++)wall(a.at((j-1.5)*3.5,0,0),3.5,
      k<0&&j===1?'entry':k===1&&j>0?'lime':j%2?'paper':'view',.878)
    if(k<0){
      plaque(a.at(-1.75,0,0),3.281,.303,3.118,.862,title)
      for(const u of [-3.91,.482])lantern(city,a,u,4.134,1.213,.342,tea.silk)
    }
    leanRoof(a.at(0,0,.12),15.543,1.673,4.914,.491)
  }
  waterDoor(city,g.at(0,0,7))
  streetDoor(city,g.at(0,0,-7,PI),'推开研究所北门',4)
  streetDoor(city,g.at(-10,0,-1.75,-half),'推开研究所西门',3.5)
  for(let i=-21;i<=21;i++)g.detail(2).flat(0,.005,.321*i,19.876,.012,0x895235)
  const rug=g.detail(1)
  rug.flat(0,.014,0,2.381,13.768,tea.jade,K.cloth)
  for(const a of sides){
    rug.flat(a*1.074,.019,0,.038,13.674,tea.trim,K.cloth)
    rug.flat(a*.973,.019,0,.028,13.674,tea.trim,K.cloth)
  }
  for(let i=-2;i<3;i++)lotusMark(g.detail(2),0,.021,i*2.666,.453,0xe1b66d,tea.jade,6)
  litCeiling(city,g.at(-1.817,0,0),floorH,16.412,13.99)
  serviceCounter(city,g)
  bench(city,g,-6.239,3.648,1)
  bench(city,g,3.653,-3.611,0,false)
  bench(city,g,3.716,2.82,2,false)
  for(const [x,z]of [[-9.106,5.948],[-2.473,5.826],[9.175,5.956],[2.115,-5.816]])plant(g,x,0,z,.324)
  for(const x of [-6.23,3.765])lantern(city,g,x,4.134,3.246,.373,0xffc362)
  stairwell(g)
  apothecaryWorkshop(g)
  upper(city,g.at(0,floorH,0))
  for(const k of sides){
    const f=g.at(0,0,k>0?8.48:-7.383,k>0?0:PI)
    f.box(0,4.425,0,21.129,.405,.586,tea.walnut,K.wood)
    f.box(0,4.547,0,21.327,.073,.648,tea.trim,K.gold)
    leanRoof(f,21.688,k>0?1.915:2.014,4.987,.466)
    for(const x of [-6,-1.98,2.03,6.2])
      f.detail(1).beam([x,3.722,-.622],[x,4.332,1.533],.165,.154,tea.cedar,K.wood)
  }
  sideShop(city,g)
  exhausts(city,g)
  hallFinish(city,g)
}
