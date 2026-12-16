import type {City} from '../city'
import {Build,K} from '../geometry'
import {sides,lantern} from '../craft'
import {PI,TAU,half,cos,sin,tint,random,type Pt} from '../math'
import {grid,spin,sweep,roundel} from './harborForms'
import {plaque} from './courtsHall'
import {surround} from './chamberCornice'
import {boothBack,canopyYoke} from './chamberFinish'
import {petal,rosette} from '../ornament'
import {caseLight} from './detail-cabinet'

const black=0x1c2936,rose=0x792f2b,red=0xbd382b,jade=0x155852
const gold=0xe9b253,brass=0xb27939,linen=0xffdf9b,wood=0x945136
const porcelain=0xf4e6ca,celadon=0x80b2a0
const seatW=1.97

// Segmented turtle shell and coiling cord. The coloured scutes, lip and
// knotted cord stand clear of the ground plane on the main hall's gable.
export function crest(g:Build,r:number){
  g.tube([0,0,0],[0,0,.043*r],r,.984*r,brass,42,K.bronze)
  g.tube([0,0,.04*r],[0,0,.063*r],.964*r,.954*r,black,42,K.lacquer)
  const d=g.detail(1).at(0,0,.066*r)
  roundel(d,.918*r,.012*r,gold,K.gold,40)
  if(r>2){
    const rim=d.detail(2)
    for(let i=0;i<48;i++){
      const a=i*TAU/48,u=i%4===0?.838:.865
      const p=(v:number,k:number):Pt=>[r*k*sin(a+v),r*k*cos(a+v),r*.003]
      rim.quad(p(-.006,u),p(.006,u),p(.006,.898),p(-.006,.898),i%4?brass:gold,K.gold)
    }
  }
  const scute=(x:number,y:number,a:number,w:number,h:number,shade:number)=>{
    const p=(j:number,l:number,z:number):Pt=>[r*(x+l*w*cos(a+j*PI/3)),r*(y+l*h*sin(a+j*PI/3)),r*z]
    for(let j=0;j<6;j++){
      d.tri([x*r,y*r,.073*r],p(j,.973,.039),p(j+1,.973,.039),shade,K.enamel)
      d.quad(p(j,.973,.039),p(j,1.072,.022),p(j+1,1.072,.022),p(j+1,.973,.039),gold,K.bronze)
      if(r>2){
        d.quad(p(j,.756,.049),p(j,.818,.047),p(j+1,.818,.047),p(j+1,.756,.049),0x86ba9b,K.enamel)
        if(x===0&&y===0){
          const a=j*PI/3
          petal(d,.041*r*cos(a),.041*r*sin(a),.076*r,.099*r*cos(a),.099*r*sin(a),.027*r,.014*r,gold,K.gold)
        }
      }
    }
  }
  scute(0,0,0,.248,.281,0x368b78)
  for(let j=0;j<6;j++){
    const a=(j+.5)*PI/3
    scute(.416*cos(a),.466*sin(a),0,.21,.236,j%2?jade:0x256961)
  }
  for(const k of sides)for(const i of sides){
    petal(d,k*.477*r,i*.353*r,.017*r,k*.249*r,i*.18*r,.088*r,.039*r,gold,K.gold)
  }
  d.oval(0,.769*r,.028*r,.095*r,.141*r,.043*r,gold,K.gold,12,6)
  for(const k of sides)d.oval(.044*r*k,.812*r,.066*r,.015*r,.019*r,.008*r,black,K.enamel)
  petal(d,0,-.668*r,.03*r,.032*r,-.159*r,.036*r,.038*r,gold,K.gold)
  sweep(d,t=>{
    const a=t*TAU*1.055-.21
    return [r*(.72*sin(a)-.075*sin(a*3)),r*.748*cos(a),r*(.097+.036*sin(a*4))]
  },52,t=>r*(.016+.015*sin(t*PI)),0xe6a447,K.gold,7)
}

function chili(g:Build,s:number,col:number,up=false){
  const flip=up?1:-1
  sweep(g,t=>[.052*sin(PI*t*.74)*s,flip*s*t*.263,.057*t*t*s],6,
    t=>s*(.0028+.036*(1-t)**.52*(.633+.63*sin(PI*t))),col,K.lacquer,6)
  g.post(0,up?-.031*s:-.013*s,0,.012*s,.047*s,0x438249,6,K.leaf)
  g.oval(0,.005*flip*s,0,.024*s,.017*s,.024*s,0x6b8936,K.plain,6,3)
}

function braid(f:Build,l:number){
  const g=f.detail(2)
  g.rod([0,.032,0],[0,-l,.021],.011,linen,K.cloth)
  for(let j=0;j<13;j++){
    const a=j*2.4,t=j/13
    chili(g.at(.046*cos(a),-l*t,.046*sin(a),half-a),.87+.22*cos(t*17),j%3?0xc5261c:0xe65023)
  }
  g.oval(0,-.022,0,.072,.042,.071,linen,K.cloth)
}

function sack(g:Build,shade:number,id:number){
  const a=g.detail(2),d=g.detail(3)
  // Cloth is pinched at the waist and turns back on itself at the lip.
  // The upper folds vary by sack while the bottom stays on the counter.
  const profile=[[.182,0],[.226,.025],[.242,.153],[.216,.199],[.226,.223],[.213,.238],[.238,.249],[.23,.271],[.203,.273],[.194,.236]]
  grid(a,24,profile.length-1,K.cloth,(i,j)=>{
    const [r,h]=profile[j],t=i*TAU/24,b=sin(7*t+id*2.4+h*9)
    const w=r*(1+.025*b+.027*sin(t*4+h*2)),y=h*(1+.024*sin(4*t+id))
    const ny=[-.31,-.3,.07,.12,-.06,-.06,.08,.78,.88,-.23][j],side=j>=8?-1:1
    return [[w*cos(t),y,w*sin(t)],[side*cos(t+.085*b),ny,side*sin(t+.085*b)],tint(0xe7b979,.936+.065*b),r*t,h]
  })
  for(const h of [.197,.206])sweep(d,t=>[.225*cos(TAU*t),h+.004*sin(9*t),.225*sin(TAU*t)],25,.0055,0x925128,K.cloth,5)
  spin(a,[[.201,.238],[.181,.285],[.122,.322],[.083,.339],[0,.356]],shade,K.plain,21)
  const rng=random(id*479+210)
  for(let j=0;j<34;j++){
    const t=j*2.399,r=.178*Math.sqrt((j+.48)/34)
    const q=d.at(r*cos(t),.359-r*.321-.375*r*r,r*sin(t),rng()*TAU)
    if(id===1){
      q.oval(0,0,0,.033,.014,.013,tint(shade,.84+rng()*.4),K.plain,5,3)
      q.rod([-.022,.009,0],[.022,.009,0],.0024,0xf3d087,K.plain,4)
    }else if(id===2&&j%3===1){
      for(let k=0;k<8;k++){
        const a=k*PI/4
        q.tube([0,0,0],[.054*sin(a),.019,.054*cos(a)],.015,.0028,0x7a2e17,5,K.wood,false)
        q.oval(.023*sin(a),.014,.023*cos(a),.005,.005,.007,0xf1b057,K.plain,5,3)
      }
    }else q.oval(0,0,0,.014,.014,.013,tint(shade,.75+rng()*.73),K.plain,5,3)
  }
  if(id!==2){
    a.rod([.075,.259,0],[.164,.474,-.107],.015,0xc69349,K.wood)
    a.oval(.089,.316,-.026,.066,.029,.075,brass,K.bronze,8,4)
  }
  if(id!==1){
    const tag=d.at(.013,.061,.261,.112)
    tag.bevel(0,0,-.011,.185,.106,.018,0xe2ac56,K.wood,.005)
    tag.sign(0,.011,0,.162,.082,id===2?'八角':'红椒',0x612918,0xf7dfae,'plate')
    tag.rod([-.061,.106,-.009],[-.05,.15,-.039],.005,brass,K.cloth,5)
    tag.rod([.061,.106,-.009],[.05,.15,-.039],.005,brass,K.cloth,5)
  }
}

function jar(g:Build,color:number,index:number){
  const n=g.detail(2)
  const tall=index%2===1
  const wrap=index%3?0xb13324:0xf0c379
  spin(n,[[.094,0],[.112,.013,0xd9ad77],[.118,.027],[.154,.108],[.168,.199],[.157,.279],
    [.129,.318],[.089,.343],[.088,tall?.4:.367]],color,K.enamel,14)
  const cap=tall?.41:.371
  n.post(0,cap-.01,0,.098,.033,black,11,K.lacquer)
  const s=n.detail(3)
  const fold=(i:number,v:number):Pt=>{
    const a=i*TAU/15,r=.096+v*(.037+.013*cos(a*5))
    return [r*cos(a),cap+.026-v*(.093+.023*sin(a*4)),r*sin(a)]
  }
  for(let j=0;j<15;j++)s.quad(fold(j,0),fold(j+1,0),fold(j+1,1),fold(j,1),tint(wrap,.93+.066*sin(j*2.14)),K.cloth)
  n.post(0,cap+.018,0,.099,.012,wrap,14,K.cloth,.09)
  n.tube([0,cap-.01,0],[0,cap+.003,0],.117,.112,gold,14,K.gold,false)
  s.quad([-.058,.183,.165],[0,.113,.166],[.058,.183,.165],[0,.253,.166],linen,K.cloth)
  s.quad([-.037,.183,.17],[0,.136,.171],[.037,.183,.17],[0,.23,.171],0xb53821,K.lacquer)
  petal(s,0,.147,.174,0,.071,.014,.009,gold,K.gold)
}

function balance(g:Build){
  const f=g.detail(2),d=g.detail(3)
  f.bevel(0,0,0,.597,.074,.246,rose,K.wood,.022)
  f.post(0,.073,0,.059,.142,brass,12,K.bronze,.034)
  f.post(0,.207,0,.017,.508,gold,8,K.gold)
  f.rod([-.313,.645,0],[.313,.685,0],.017,brass,K.bronze)
  roundel(d.at(0,.701,0),.051,.009,gold,K.gold,14)
  for(const s of sides){
    const h=.665+s*.02,x=s*.284
    f.oval(x,h,0,.031,.031,.031,gold,K.gold)
    for(let j=0;j<3;j++){
      const a=TAU*j/3
      d.rod([x,h,0],[x+.13*cos(a),h-.313,.13*sin(a)],.0046,0xe7c882,K.bronze,4)
    }
    spin(f.at(x,h-.382,0),[[0,0],[.069,.007],[.138,.058],[.135,.071],[.079,.027],[0,.017]],gold,K.bronze,12)
  }
}

// Twin brass handles and an S-shaped divider separate the two broths.
// The liquid surfaces fold around the same curve as the metal back.
function hotpot(city:City,g:Build){
  const f=g.detail(2),d=g.detail(3)
  spin(f,[[.209,0],[.253,.018],[.243,.057],[.209,.156],[.178,.18]],black,K.bronze,18)
  for(let i=0;i<12;i++){
    const a=TAU*i/12
    f.at(.231*sin(a),.055,.231*cos(a),a).bevel(0,0,0,.051,.047,.009,0xf78c36,K.lamp,.003)
  }
  spin(f,[[.156,.133],[.236,.149],[.321,.243],[.346,.351],[.358,.357],[.357,.372],[.329,.375],[.303,.261],[.196,.149]],brass,K.bronze,27)
  const radius=.322
  const point=(t:number,v:number):Pt=>[radius*v*Math.sqrt(1-(t*1.98-.99)**2),.339,(t*1.98-.99)*radius]
  const divider=(t:number)=>.52*sin(t*TAU)
  for(const side of sides){
    const soup=side<0?0xd83d18:0xe5c789
    for(let j=0;j<20;j++){
      const a=j/20,b=(j+1)/20
      if(side<0)f.quad(point(a,side),point(b,side),point(b,divider(b)),point(a,divider(a)),soup,K.enamel)
      else f.quad(point(a,side),point(a,divider(a)),point(b,divider(b)),point(b,side),soup,K.enamel)
    }
    sweep(f,t=>[side*(.332+.125*sin(t*PI)),.306+.067*sin(t*PI),.092*cos(t*PI)],11,.0149,gold,K.bronze)
  }
  sweep(f,t=>{const [x,,z]=point(t,divider(t));return [x,.362,z]},22,.014,gold,K.bronze)
  for(let i=0;i<25;i++){
    const t=i*2.4,r=.251*Math.sqrt((i+.5)/25)
    const xx=cos(t)*r,zz=sin(t)*r,a=d.at(xx,.332,zz,t)
    if(i%4===0)a.bevel(0,0,0,.072,.033,.067,0xffefbf,K.plain,.008)
    else if(i%3===0)a.post(0,.002,0,.032,.024,0x4e7b25,7)
    else a.oval(0,0,0,.019,.026,.052,xx<0?0x952318:0xf7f0cd,K.plain,6,3)
  }
  d.rod([.161,.346,-.094],[.423,.704,-.259],.012,wood,K.wood,7)
  d.oval(.154,.356,-.082,.062,.019,.069,0xc5924c,K.bronze,9,4)
  city.effect('steam',g.p(0,.331,0),.414,9)
}

function dumplings(g:Build){
  const f=g.detail(2)
  spin(f,[[.128,0],[.14,.026],[.28,.066],[.281,.082],[.261,.085],[.195,.057],[0,.045]],porcelain,K.enamel,18)
  f.post(0,.051,0,.221,.014,0xcf3817,18,K.enamel)
  for(let i=0;i<7;i++){
    const a=i*2.399,r=i?.149:0
    const q=f.detail(3).at(r*cos(a),.058,r*sin(a),a)
    q.oval(0,.027,0,.063,.032,.05,0xffe4a6,K.plain,8,4)
    for(const s of sides)q.tri([0,.051,.026],[s*.075,.093,-.02],[s*.036,.031,-.04],0xffedae)
    q.rod([-.03,.05,.002],[.023,.067,.017],.008,0x4e8736,K.plain,5)
  }
}

export function foods(city:City,g:Build,spices:boolean){
  if(spices){
    for(const [x,c,id]of [[-1.411,0xb12d21,0],[-.817,0xe6b54b,1],[.781,0xa65025,2]])
      sack(g.at(x,0,0),c,id)
    balance(g.at(1.395,0,.058))
  }else{
    hotpot(city,g.at(-1.096,0,.015))
    dumplings(g.at(.743,0,.041))
    const tub=g.at(1.421,0,.031)
    spin(tub.detail(2),[[.18,0],[.21,.24],[.229,.251],[.226,.273],[.202,.269],[.191,.21]],0xae6e37,K.wood,14)
    tub.detail(2).post(0,.226,0,.204,.019,0x991c16,13)
    for(let j=0;j<14;j++){
      const a=j*2.399,r=.127*Math.sqrt((j+.5)/14)
      chili(tub.detail(3).at(r*cos(a),.227,r*sin(a),a),.81+.18*sin(7*a),j%4?0xc0251b:0x518d47,true)
    }
  }
}

export function spiceShelf(g:Build,w:number){
  const c=g.detail(1)
  for(const s of sides){
    c.box(s*(w*.5-.021),0,-.158,.073,2.238,.246,black,K.lacquer)
    for(const y of [.531,1.101,1.671]){
      c.detail(2).beam([s*(w*.5-.062),y-.142,-.104],[s*(w*.5-.062),y+.008,.16],.048,.049,brass,K.bronze)
    }
  }
  for(let i=0;i<3;i++){
    const y=.531+i*.57
    c.bevel(0,y,0,w,.084,.4,wood,K.wood,.014)
    c.box(0,y+.031,.202,w,.016,.011,gold,K.bronze)
    if(i)caseLight(g.at(0,y,.172),w-.203)
    for(let j=0;j<7;j++)jar(g.at((j-3)*w/7,y+.083,0,.07*sin(i+j*2)),[jade,0x8d4829,0x435269,celadon][(i+j)%4],i*7+j)
  }
}

function marketBooth(city:City,g:Build,spices:boolean){
  const name=spices?'百味香行':'红油食坊'
  const d=g.detail(1),f=g.detail(2),n=g.detail(3)
  const cloth=spices?0x17665c:0xb93128
  boothBack(g.at(0,.015,-2.048,PI),3.968,2.577,cloth)
  canopyYoke(g,true)
  // Recess the work aisle so a merchant can stand at z=-.88. The front
  // opening is clear for a hand-over at x=0, above a .92 m work surface.
  g.block(0,.001,-.291,3.986,.883,.566,rose,K.lacquer,'prop','wood')
  g.bevel(0,.823,-.282,4.17,.097,.722,wood,K.wood,.019)
  d.bevel(0,.83,.081,4.109,.02,.012,brass,K.bronze,.004)
  g.block(0,-.005,-1.968,4.019,2.845,.158,black,K.wood,'wall','wood')
  d.bevel(0,.234,-1.871,3.77,2.395,.032,0x512d27,K.wood,.009)
  for(let i=-4;i<=4;i++)f.box(i*.414,.398,-1.841,.039,2.17,.037,rose,K.wood)
  g.collider(0,.531,-1.679,3.625,1.707,.389,'prop','wood')
  spiceShelf(g.at(0,0,-1.691),3.61)
  for(const s of sides){
    for(const z of [-1.856,-.13]){
      g.post(seatW*s,.064,z,.081,2.893,wood,10,K.lacquer)
      g.disc(seatW*s,0,z,.103,2.703)
      d.post(seatW*s,.012,z,.119,.158,brass,12,K.bronze)
      d.post(seatW*s,2.536,z,.117,.085,gold,12,K.gold)
      d.beam([s*seatW,2.285,z],[s*1.512,2.767,z],.071,.119,rose,K.lacquer)
    }
    d.bevel(s*.954,.116,.002,1.794,.604,.045,brass,K.bronze,.014)
    d.bevel(s*.954,.15,.025,1.717,.532,.036,cloth,K.lacquer,.014)
    rosette(f.at(s*.954,.414,.058),gold,.177,0,8)
    for(const k of sides){
      f.bevel(s*.954+k*.498,.421,.049,.436,.025,.011,brass,K.bronze,.003)
      f.bevel(s*.954+k*.498,.359,.049,.292,.014,.012,brass,K.bronze,.003)
    }
    braid(g.at(s*1.707,2.594,-.161),.704)
    lantern(city,g,1.897*s,2.806,.572,.196,spices?0xf48131:0xfb4931)
    for(const y of [.199,.262,2.426,2.493])d.tube([seatW*s,y,-.13],[seatW*s,y+.027,-.13],.089,.089,brass,10,K.bronze,false)
    f.beam([s*1.951,2.251,-.133],[s*1.951,2.744,.584],.081,.085,wood,K.wood)
  }
  foods(city,g.at(0,.92,-.339),spices)
  d.box(0,2.625,-.81,4.201,.155,2.53,rose,K.wood)
  g.collider(0,2.625,-.81,4.201,.757,2.53,'roof','wood')
  for(const k of sides){
    const a=(u:number,v:number):Pt=>[u,3.347-.51*(1-(1-v)**2)+.144*(Math.abs(u)/2.222)**5,-.827+k*1.502*v]
    for(let j=0;j<12;j++){
      const x=j*.37-2.22,x1=x+.37
      for(let v=0;v<6;v++){
        const p=v/6,q=(v+1)/6
        d.quad(a(x,p),a(x,q),a(x1,q),a(x1,p),tint(cloth,j%2?1:.88),K.cloth)
      }
      sweep(f,v=>a(x,v),7,.012,linen,K.cloth,5)
      const end=a(x,1),end1=a(x1,1)
      const y=end[1],z=end[2]
      d.quad([x,y-.281,z],[x1,end1[1]-.281,z],end1,end,cloth,K.cloth)
      d.tri([x,y-.281,z],[x+.185,(y+end1[1])*.5-.342,z],[x1,end1[1]-.281,z],cloth,K.cloth)
      n.beam([x,y-.228,z+.006*k],[x1,end1[1]-.228,z+.006*k],.013,.019,linen,K.cloth)
    }
  }
  g.rod([-2.259,3.377,-.827],[2.259,3.377,-.827],.045,brass,K.bronze)
  plaque(g.at(0,2.362,.741),name,2.211,.649)
  surround(f.at(0,2.686,.916),2.21,.652)
  d.bevel(0,2.639,-.178,3.749,.077,.163,0xffc981,K.lamp,.019)
  city.lamp(g,0,2.156,-.736,1.54)
  city.mark(name,g.p(0,0,1.05),'商铺')
}

export function tradeCourt(city:City){
  for(const sign of sides){
    const g=city.g.at(17.2*sign,0,-92.2)
    marketBooth(city,g,sign>0)
    // Keep the directional signs outside the processional lanes.
    const tag=g.at(-sign*4.879,0,-.948)
    tag.post(0,0,0,.056,2.688,black,10,K.lacquer)
    tag.disc(0,0,0,.085,2.65)
    tag.detail(2).post(0,2.57,0,.083,.139,gold,10,K.gold,.044)
    plaque(tag.at(0,1.927,.118),sign>0?'百味香行':'红油食坊',1.388,.423)
    const a=tag.at(sign*1.038,2.124,.184)
    a.beam([0,0,0],[-.281*sign,0,0],.044,.053,brass,K.gold)
    for(const s of sides)a.beam([0,0,0],[-.173*sign,.122*s,0],.037,.052,brass,K.gold)
  }
  city.frame('百味香行',[14.15,1.83,-87.61],[17.22,1.69,-92.59],44)
  city.frame('红油食坊',[-15.09,1.55,-89.107],[-17.523,1.23,-92.467],41)
}
