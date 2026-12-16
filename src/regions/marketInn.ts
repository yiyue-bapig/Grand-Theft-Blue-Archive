import { Build,K } from '../geometry'
import type { City } from '../city'
import { C, sides, lantern } from '../craft'
import { PI, half, cos, sin, vec, type Pt } from '../math'
import { column } from '../roofs'
import { house, boards, windowBay, plaque, pennants, awning } from './marketHouses'
import { bowlSign, counter, crate, jar, noodleBowl,teapot } from './marketFood'
import { slidingScreen,letterboard } from './marketJoinery'
import { arch,clipped,disk,mould,panel,turnProfile } from './marketCarving'
import { pendant,kitchenRack } from './marketArcade'
import { condiments,kitchenFinishing } from './marketKitchen'
import {ventilation,noodleRail} from './landmarkFinishes'

function slider(city:City,g:Build,rear:boolean){
  const w=2.668,h=3.052
  const item=city.action(g,'door',rear?'推开后门':'推开面馆门',[0,0,0],0,[-w-.112,0,0],2.16)
  item.body=g.collider(0,0,0,w,h,.173,'gate','wood')
  item.base=g.v(0,0,0)
  item.object=city.moving(g,f=>slidingScreen(f,w,h))
}

// Each dining-room relief follows a curved spine, with two lobes on the
// flared tail. The gold ripples and scales are recessed under the eye.
function koi(g:Build,opposite:boolean){
  const f=g.detail(2),d=f.detail(3),dir=opposite?-1:1
  const pt=(x:number,y:number,z:number):Pt=>[dir*x,y,z]
  const glaze=opposite?0x2f786f:0xcf4020
  const scales=opposite?0x72ae95:0xf58432
  panel(f,clipped(5.504,1.803,.275),.041,-.079,0x693422)
  panel(f,clipped(5.317,1.647,.247),.063,.026,0xf9dfac,K.plaster)
  mould(f,clipped(5.386,1.71,.262),.046,.047,.034,0xdfac58,K.gold,true)
  const sun=f.at(-1.338*dir,.228,.069)
  panel(sun,disk(0,0,.304),.009,0,0xf6a64e,K.gold)
  mould(sun,disk(0,0,.374),.009,.018,0,0xdc9e65,K.gold,true)
  for(let i=0;i<3;i++){
    const z=.082+i*.005
    const p=(u:number):Pt=>pt(u*4.97-2.485,-.454-.108*i+.062*sin(u*22+i)+.039*sin(u*31+i*1.95),z)
    for(let j=0;j<56;j++){
      const a=p(j/56),b=p((j+1)/56),l=(q:Pt):Pt=>[q[0],q[1]-.023,q[2]]
      f.quad(l(a),l(b),b,a,i===1?0x5f9d98:0x246367,K.panel)
    }
  }
  const spine=(t:number,k:number,z:number):Pt=>pt(-.704+1.603*t,-.167+.332*t-.111*sin(t*PI*2)+k*(.046+.286*sin(PI*t)**.634),z)
  for(let j=0;j<21;j++){
    const a=j/21,b=(j+1)/21
    for(const k of sides)f.quad(spine(a,k,.108),spine(b,k,.108),spine(b,0,.177),spine(a,0,.177),k===1?glaze:scales)
  }
  for(const s of sides){
    const tail=(t:number,u:number):Pt=>pt(-.686-.617*t,-.149-.084*sin(t*PI)+s*(.339*t+.104*u*sin(t*PI)+u*.037),.13)
    for(let j=0;j<8;j++)f.quad(tail(j/8,-1),tail((j+1)/8,-1),tail((j+1)/8,1),tail(j/8,1),s===1?glaze:scales)
  }
  for(let j=0;j<5;j++)for(let i=0;i<3;i++){
    const [x,y]=spine(.267+j*.095,(i-1)*.436,.18)
    mould(d,arch(x,y,-dir*.07,.072,6,-half,half),.185,.017,0,0xffcf74)
  }
  const eye=f.at(.669*dir,.317,.152)
  panel(eye,disk(0,0,.064,12),.033,0,C.milk)
  panel(eye,disk(.012,.006,.042,9),.043,.031,0x3e291e)
  const gill=f.at(.55*dir,.231,.178)
  mould(gill,arch(0,0,-dir*.169,.23,10,-half,half),0,.024,0,0xffdc85)
  for(let j=0;j<6;j++){
    const x=dir*(1.032+j*.186),y=.135+.238*sin(1.2*j)
    mould(d,disk(x,y,.035+.041*(j%3),12),.076,.016,0,0x518a7f,K.panel,true)
  }
  for(const s of sides){
    const v=f.at(2.167*s,-.309,.119)
    for(let j=-2;j<=2;j++){
      const a=j*.519+.21,r=j===0?.53:.418
      const petal=(t:number,w:number):Pt=>[r*(sin(a)*t+w*cos(a)),r*(cos(a)*t-w*sin(a)),t*.024]
      for(const k of sides)v.quad(petal(0,0),petal(.43,.186*k),petal(1,0),petal(.525,0),k>0?0xe16b54:0xffa36c)
    }
    v.oval(0,0,0,.348,.061,.067,0x387f69,K.panel,8,4)
  }
}

function gate(city:City,g:Build,w:number,h:number,rear=false){
  const d=g.detail(2),span=w/2-1.318
  for(const sign of sides){
    const x=sign*(1.318+span/2)
    g.block(x,0,0,span,h,.31,0xe9b981,K.plaster,'wall','wood')
    g.box(x,0,0,span,.883,.389,0x963f2c,K.wood)
    g.box(x,.811,0,span,.163,.478,C.brown,K.wood)
    windowBay(g.at(x,0,.146),span-.144,h-.92,C.deep)
    g.box(sign*1.399,0,0,.179,3.395,.56,C.deep,K.wood)
    d.box(sign*1.399,.178,0,.207,.127,.58,C.gold,K.gold)
    d.box(sign*1.399,2.782,0,.203,.088,.584,C.gold,K.gold)
    if(!rear){
      const shop=g.at(x,0,.295)
      shop.bevel(0,1.638,.125,span-.557,.116,.392,0xa45a36,K.wood,.027)
      for(let j=-3;j<=3;j++){
        const row=shop.detail(2).at(.698*j,1.759,.156)
        if(j===-2)teapot(row,.378,0x447f75)
        else if((j+sign)%3===0)jar(row,0,-.018,.461+.088*sin(j),sign===1?0xffbd72:0xb85b32)
        else for(let k=0;k<3+(j%2);k++)row.post(0,k*.049,0,.116,.068,k%2===0?0xede3c5:0x6b9da2,10,0,.169)
      }
      shop.box(0,3.765,0,span-.144,.164,.324,0x853125,K.wood)
      shop.box(0,4.206,-.087,span-.013,.612,.179,0xc03a26,K.wood)
      shop.box(0,4.031,.026,span-.112,.083,.24,C.goldDark)
      for(let i=-3;i<=3;i++)shop.box(.797*i,3.91,.058,.157,.833,.215,0x9e3125,K.wood)
      const frame=g.at(x,0,.249)
      awning(frame.at(0,3.606,.029),span-.292,1.598,.608,sign>0?0x196765:0xb52f2b,7)
      pennants(frame.at(0,2.762,1.63),span-.353,5,.467,sign>0?0x196765:0xb52f2b)
      const glaze=sign>0?0x267773:0xb0462e
      shop.detail(1).box(0,2.977,.124,span-.403,.117,.177,0x623323,K.wood)
      for(const side of sides)pendant(frame.at(side*1.354,3.246,.845,0,1),.809,.247,glaze)
      kitchenRack(shop.at(-.242*sign,2.983,.377),1.281,glaze)
      if(sign<0)counter(city,frame.at(0,0,1.136),4.76,'bao',0x964130)
      else {
        counter(city,frame.at(0,0,1.137),4.76,'noodles',0x236c63)
        const bowl=frame.at(-.991,7.19,1.411,-.216)
        bowlSign(bowl)
        city.effect('steam',bowl.p(-.229,2.921,1.359),1.94,14)
      }
    }else if(sign===-1) {
      crate(g.at(x,0,.884,.073),1.1,.643,.85)
      crate(g.at(x+.038,.643,.825,-.112),.804,.47,.681)
    }
    const inner=g.at(x,0,-.147,PI)
    koi(inner.at(0,2.151,.049),sign<0)
  }
  g.block(0,3.044,0,2.671,h-3.044,.35,C.deep,K.wood,'wall','wood')
  g.bevel(0,3.008,0,w,.193,.681,0x562726,K.wood,.027)
  g.bevel(0,.029,0,2.72,.078,.745,0xbd895d,K.wood,.026)
  d.box(0,.106,.213,2.727,.012,.047,C.goldDark,K.gold)
  d.box(0,.106,.325,2.727,.012,.037,C.ink)
  // Recess the track into the facade so the opening panel slides into its
  // pocket instead of crossing through the outdoor display shelf.
  slider(city,g.at(0,.021,.032),rear)
  if(!rear) {
    g.box(0,4.448,.993,5.702,.206,1.948,0x722721,K.wood)
    g.box(0,4.633,1.006,5.946,.12,2.103,C.roof)
    g.box(0,4.425,1.879,5.785,.092,.276,C.gold)
    plaque(g.at(0,3.302,1.899),boards.inn,4.679,1.047)
    for(const s of sides){
      column(g,s*1.721,1.043,4.308,.157,C.red,C.gold,.629)
      g.box(s*2.637,4.37,1.623,.111,.14,1.362,C.bark,K.wood)
      g.post(s*2.637,3.691,2.219,.019,.737,C.bark,5)
      lantern(city,g,2.637*s,3.774,2.219,.399)
    }
    pennants(g.at(0,3.198,.841),2.873,4,.643,0xbc352d)
    const v=g.at(-7.258,0,2.14,-.096)
    v.box(0,.33,.067,.872,2.349,.127,C.deep,K.wood)
    v.sign(0,1.827,.143,.796,.796,'面',0xffe797,-1,'round')
    for(let i=0;i<3;i++){
      v.bevel(0,.492+i*.424,.143,.737,.357,.044,0xd5a058,K.bronze,.017)
      v.sign(0,.514+i*.424,.169,.684,.314,['碧螺春','笋肉包','手打面'][i],0x52231f,0xffe4ab,'text')
    }
    v.box(0,0,.021,.944,.344,.317,C.brown,K.wood)
    v.box(0,2.676,.06,.967,.081,.174,C.gold,K.gold)
    v.collider(0,0,.02,.944,2.765,.281,'prop','wood')
    const med=g.at(7.281,0,0,half)
    med.box(-1.538,4.287,0,3.319,.109,.126,0x383e48)
    med.beam([-.167,3.547,0],[-1.151,4.27,0],.092,.132,C.brown,K.wood)
    med.post(-2.988,4.047,0,.028,.293,C.bark,6)
    med.tube([-2.988,3.35,-.088],[-2.988,3.35,.088],.756,.756,0x232936,24)
    med.tube([-2.988,3.35,-.094],[-2.988,3.35,.094],.711,.711,0xad2e24,24,K.lamp)
    for(const j of sides)med.at(-2.988,2.69,j*.112,j===1?0:PI).sign(0,0,0,1.319,1.319,'面',0xffe797,-1,'round')
  }else {
    awning(g.at(0,3.934,.33),4.294,1.479,.643,0x2f796a)
    plaque(g.at(0,3.117,.532),boards.inn,2.793,.801)
    lantern(city,g,1.922,3.048,.836,.28)
  }
  city.lamp(g,0,2.422,0,2.06)
}

function places(city:City,g:Build){
  const d=g.detail(2)
  g.bevel(0,.704,0,2.644,.13,1.113,0xc6844a,K.lacquer,.036)
  g.collider(0,0,0,2.627,.823,1.081,'prop','wood').camera=false
  for(const i of sides){
    g.bevel(i*.947,.021,0,.21,.704,.768,0x692f23,K.wood,.043)
    g.bevel(i*.947,0,0,.464,.083,.841,C.bark,K.wood,.032)
    g.bevel(0,.395,i*.993,2.45,.092,.446,0x985337,K.lacquer,.036)
    for(const j of sides)g.box(j*.936,0,i*.993,.152,.407,.379,C.bark,K.wood)
    g.collider(0,0,i*.993,2.431,.488,.446,'prop','wood').camera=false
    d.bevel(0,.49,i*.993,1.756,.041,.395,0xaf3429,K.cloth,.019)
    const x=.413*i
    d.flat(x,.837,i*.074,.725,.692,0xdca86d)
    noodleBowl(d.at(x,.84,i*.079,i>0?.186:2.741),.231)
    city.indoorVapour?.push({pos:d.p(x,1.052,i*.079),size:i>0?.324:.281,count:4})
    for(let j=0;j<2;j++)d.rod([x+.281+j*.033,.861,-.194],[x+.265+j*.043,.86,.312],.009,C.bark,K.wood,4)
    const cup=d.at(x-.415,.842,i*.223)
    cup.post(0,0,0,.102,.009,0x753322,14,K.wood)
    turnProfile(cup,.14,[[.069,.383,C.white],[.152,.434,0x335e82],[.221,.459,C.white],[.93,.588,C.gold,K.gold],
      [.997,.594,C.white],[1,.527,0xefd7ac],[.82,.49,0x925423],[.821,0,0x925423]],16)
  }
  teapot(d.at(1.012,.837,-.145,.696),.357)
  condiments(g.at(-1.061,.834,.203,-.053))
  // Both benches can be used from the aisle, including immediately after
  // standing up. The chair anchors face the bowls on their side of the table.
  for(const i of sides)city.action(g,'sit','入座',[.379,.535,.889*i],i>0?PI:0,[1.858,.014,.924*i],1.765)
}

export function restaurant(city:City,g:Build){
  const w=15.6,d=11.45,h=5.337
  const floor=g.at(0,.083,0)
  // The two rows of lanterns and their lower fill lights overlap inside
  // this hall. Keep the correction on the room as the camera goes outside.
  city.studio.diningRoom?.makeRotationY(g.yaw).setPosition(g.x,g.y+h*.424,g.z)
    .scale(vec(w*.5,h*.48,d*.5)).invert()
  house(city,g,{w,d,h,variant:2,blank:true,paint:0xcc3e2e})
  g.block(0,-.057,0,w+.575,.14,d+.419,0xd1a57b,K.tile,'ground','wood')
  city.room(floor,w-.176,d-.193,h-.531,boards.inn)
  for(const j of sides){
    gate(city,g.at(0,0,j*d/2,j>0?0:PI),w,h-.451,j<0)
    const wall=g.at(j*(w-.339)/2,0,0,half*j)
    wall.block(0,0,0,d,.01+h-.473,.367,0xf2c38a,K.plaster,'wall','wood')
    wall.box(0,.069,0,d,1.135,.461,0x995539,K.wood)
    wall.box(0,1.132,0,d,.128,.571,0x6d3327,K.wood)
    for(let i=-1;i<=1;i++){
      windowBay(wall.at(i*d/3,0,.164),d/3-.074,h-1.062,C.deep)
      windowBay(wall.at(i*d/3,.373,-.175,PI),d/3-.074,h-1.226,C.brown,true)
    }
    for(let i=-1;i<=1;i+=2){
      wall.box(i*(d/2-.102),0,.091,.287,h-.344,.488,C.deep,K.wood)
      column(g,j*6.945,i*4.986,4.611,.172,C.brown,C.gold,.68)
    }
  }
  g.box(0,h-.544,0,w-.029,.138,d-.082,0xcc874f,K.wood)
  g.collider(0,h-.557,0,w,.635,d,'wall','wood')
  for(let i=-2;i<=2;i++){
    g.box(i*3.337,4.475,0,.193,.342,d,0x722b21,K.wood)
    g.box(0,4.536,i*2.254,w,.316,.171,0x7c3826,K.wood)
  }
  const e=floor.detail(2)
  for(const j of sides){
    e.flat(j*1.599,.009,0,.086,d-.477,0x763e30)
    e.flat(j*1.753,.009,0,.042,d-.477,0x965532)
    for(const t of [-1,0,1]){
      const x=3.327*j,z=t*3.536
      g.post(x,3.694,z,.034,.987,C.bark,5)
      lantern(city,g,x,3.746,z,.364,t===0?0xffd17b:0xf58142)
      city.lamp(g,x,2.536,z,1.629)
    }
  }
  places(city,floor.at(-4.245,0,-2.353))
  places(city,floor.at(-4.245,0,1.954))
  const kitchen=floor.at(5.926,0,-.266,-half)
  const stand=kitchen.at(0,0,2.276)
  counter(city,stand,7.83,'noodles',0x217168)
  pennants(stand.at(0,3.349,0),7.9,9,.674,0xae3929)
  for(const j of sides){
    stand.box(3.983*j,0,0,.136,4.618,.141,C.brown,K.wood)
    stand.box(3.983*j,.954,0,.169,.062,.168,C.gold,K.gold)
    stand.collider(3.983*j,0,0,.164,4.601,.164,'wall','wood')
  }
  stand.box(0,3.35,0,8.07,.242,.25,0x693422,K.wood)
  const shelves=kitchen.at(0,0,-1.041)
  shelves.block(0,0,0,7.721,.816,.853,0x6b3729,K.wood,'prop','wood')
  shelves.box(0,.792,0,7.841,.085,.943,0xc99767,K.wood)
  for(const x of [-3.767,-2.035,2.035,3.767])shelves.box(x,0,-.098,.134,3.415,.612,C.brown,K.wood)
  for(let i=0;i<3;i++){
    const row=shelves.at(0,.893+i*.812,0)
    for(const s of sides)row.box(s*2.9,-.079,0,1.768,.071,.603,0x874f31,K.wood)
    for(let j=0;j<4;j++){
      const slot=row.detail(3).at((j<2?-2.9:2.9)+(j%2-.5)*.747,-.008,0)
      if((i+j)%4)jar(slot,0,0,.51+.114*sin(j),[0x53857f,C.milk,0x964634][(j+i)%3])
      else for(let k=0;k<4;k++)slot.post(0,.079*k,0,.154,.118,0xf6e1c5,9,0,.219)
    }
  }
  for(let j=-1;j<=1;j++){
    const a=kitchen.at(j*2.236,3.484,2.287)
    letterboard(a,[boards.dumpling,boards.inn,boards.sugar][j+1],1.853,.756)
  }
  kitchenFinishing(floor,kitchen)
  ventilation(city,floor)
  noodleRail(stand)
  // The soup escapes through the open edge under the tilted lid.
  city.indoorVapour?.push({pos:kitchen.p(-1.13,1.47,-.974),size:.81,count:10},
    {pos:kitchen.p(1.46,1.24,-.91),size:.526,count:7})
}
