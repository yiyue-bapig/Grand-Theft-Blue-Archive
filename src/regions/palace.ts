import { Build,K,along } from '../geometry'
import {City} from '../city'
import {C,sides,bench,lamp,railing,lantern,lotusMark,festiveLine,stairRails,perimeter,ladder} from '../craft'
import {PI,TAU,half,sin,cos,hypot,min,max,abs,ring,tint,random,corners,mix,blend,type Pt,type XZ} from '../math'
import {roof,radialRoof,column,finial,imperial,ink,street,ivory} from '../roofs'
import {tree,shrub,rock,flowerbed,grass} from '../flora'
import {cloudSpandrel} from '../joinery'
import {insidePortal,hallLeaf,plaqueBack} from './threshold'
import {petal,rosette,turn} from '../ornament'
import {crest as shellSeal,tradeCourt} from './chamber'
import {bracket,canopy,cloudBand,cornice,plinth,surround} from './chamberCornice'
import {beamSeat,caisson,redReveal} from './chamberTimber'
import {drumBay,terraceFoot,firebreak,returnWalk,wingCeiling} from './chamberFinish'

const verm=0xc3302a,claret=0x8b2730,inkBlue=0x263347,brass=0xf2bb55
function paintedBeam(g:Build,w:number,h:number,c=0x196565){
  const d=g.detail(1),s=g.detail(2)
  g.bevel(0,0,0,w,h,.38,c,K.lacquer,.037)
  for(const j of sides){
    const u=j>0?.86:.05
    g.box(0,u*h,0,w,.073*h,.45,brass,K.gold)
    d.box(0,(j>0?.76:.17)*h,0,w,.043*h,.42,0x479a8a)
    for(let i=0;i<3;i++){
      const x=j*(w*.5-.26-i*.163)
      d.box(x,h*.21,0,.09,h*.53,.4,0x86b5a1)
    }
  }
  const count=2*Math.floor(w/5)+1,l=w/count
  for(let i=0;i<count;i++){
    const x=(i-(count-1)/2)*l
    const b=d.at(x,0,.21)
    for(const j of sides){
      b.beam([0,h*.76,0],[.51*j,.492*h,0],.048,.054,brass)
      b.beam([0,h*.22,0],[.51*j,.492*h,0],.048,.054,brass)
      b.box(.326*l*j,h*.478,0,l*.241,.06,.04,0x9eceae)
      s.box(x+.247*l*j,.32*h,.22,.095,.29*h,.064,0xfbc56a)
    }
    b.post(0,h*.399,0,.086,.147,0xffcf72,6,K.gold)
  }
}
function jadeWindow(g:Build,w:number,h:number,bright=false){
  const d=g.detail(1),f=g.detail(2)
  g.box(0,0,0,w,h,.105,bright?0xf5cca0:0x425065,bright?K.lamp:K.glass)
  if(g.y<8)redReveal(g,w,h,bright)
  for(const s of sides)g.box(s*(w*.5-.064),0,.045,.141,h,.154,C.deep,K.wood)
  g.box(0,-.11,.058,w+.21,.19,.24,C.brown,K.wood)
  g.box(0,h-.082,.06,w,.144,.211,C.deep)
  const n=Math.floor(w/.54)
  for(let i=1;i<n;i++){
    const xx=w*(i/n-.5)
    d.box(xx,0,.088,i%3===0?.074:.048,h,.076,C.red)
    if(i%2===1)f.box(xx,.54*h,.116,.062,.148,.053,brass,K.gold)
  }
  for(const u of [.17,.68,.865])d.box(0,u*h,.104,w,.054,.077,C.red)
  for(let i=0;i<n;i++){
    const a=w*(i/n-.5),b=w*((i+1)/n-.5)
    f.beam([a,.685*h,.114],[b,.87*h,.114],.042,.034,C.red)
    f.beam([b,.685*h,.114],[a,.87*h,.114],.042,.034,C.red)
  }
}
function highFacade(g:Build,w:number,h:number,n:number,red=false){
  const d=g.detail(1),step=w/n
  g.box(0,0,-.235,w,h,.436,red?C.red:C.milk,K.plaster)
  g.box(0,.19,.06,w,.56,.32,claret,K.wood)
  g.box(0,h-.40,.058,w,.46,.52,C.red)
  if(!red)g.box(0,1.12,.04,w,.162,.18,verm)
  for(let j=0;j<=n;j++){
    const xx=-w*.5+j*step
    g.box(xx,0,.037,.247,h,.313,verm,K.wood)
    d.box(xx,0,.064,.387,.49,.45,claret)
    d.box(xx,h-.83,0,.555,.436,.796,C.deep)
    d.box(xx,h-.90,0,.447,.094,.59,brass,K.gold)
    if(j<n)jadeWindow(g.at(xx+step/2,h*.31,.014),step*.808,h*.498,j%4===1)
  }
  paintedBeam(g.at(0,h-.728,.324),w,.457)
}
// The main street climbs to an open double-deck gate. Five entrances remain
// passable, and the upper west edge meets the neighbouring market gallery.
function gate(city:City){
  const g=city.g.at(0,0,-80)
  const terrace=1.26
  g.block(0,0,0,39.6,terrace,7.6,C.stone,K.tile,'platform','paving')
  for(const j of sides){
    const f=g.at(0,0,j>0?5.84:-5.84,j>0?0:PI)
    for(const [x,w]of [[0,11.38],[-11.67,6.58],[11.67,6.58]]){
      f.incline(x,0,0,w,terrace,4.14,C.stone,K.paving,'stone',8)
      stairRails(f.at(x,0,0),w,4.14,terrace,'marble',3)
    }
    for(const a of [-17.32,-7.026,7.026,17.32]){
      f.block(a,.0,-.29,abs(a)>10?3.813:2.25,.406,3.64,C.edge,K.brick,'ground')
      f.box(a,.406,-.29,abs(a)>10?3.86:2.29,.094,3.69,C.marble)
      lamp(city,f.at(0,.496,0),a,-.378,'stone')
    }
  }
  const b=g.at(0,terrace,0)
  for(const x of [-18.16,-15.89,-7.02,7.02,15.89,18.16])for(const z of [-2.67,2.67]){
    const h=abs(x)<10?6.46:3.71
    const post=b.at(x,0,z)
    column(post,0,0,h,abs(x)<10?.457:.342,C.red,brass,1.53)
    if(abs(x)>10){
      post.detail(1).post(0,.978,0,.357,.026,brass,24,K.gold)
      beamSeat(post.at(0,3.117,z>0?.396:-.396,z>0?0:PI),1.193)
    }
    if(abs(x)<10){
      post.bevel(0,h-.72,0,1.51,.24,1.046,C.deep,K.lacquer,.044)
      post.bevel(0,h-.45,0,2.44,.37,.93,0x236b70,K.lacquer,.056)
      post.bevel(0,h-.36,0,1.72,.47,1.17,verm,K.lacquer,.044)
    }
  }
  // The walkable upper gallery is part of the gate, not a teleport.
  for(const s of sides){
    const wing=g.at(16.54*s,0,0)
    wing.block(0,4.984,0,15,.416,5.27,0x98412d,K.wood,'platform','wood')
    wingCeiling(wing.at(0,4.984,0,s<0?PI:0))
    const ramp=g.at(10.25*s,5.401,0,s>0?half:-half)
    ramp.incline(0,0,0,3.84,2.27,5.57,0x985134,K.wood,'wood',14,.265)
    stairRails(ramp,3.8,5.57,2.28,'red',5)
    for(const side of sides){
      railing(g,[s*13.23,side*2.24],[s*(s===1&&side<0?19.56:23.89),side*2.24],5.399,'red')
      const f=g.at(16*s,0,side*2.91,side<0?PI:0)
      paintedBeam(f.at(0,4.316,0),13.6,.62)
      const edge=g.at(17.27*s,8.98,0,side<0?PI:0)
      cornice(edge,14.91,7.49,.98,side===1)
      for(const x of [-4.32,0,4.32])bracket(edge.at(x,-.331,2.038),1.063,1.731,false)
      for(const x of [-4.14,0,4.14])lantern(city,f,x,4.252,0,.359)
    }
    roof(g,17.27*s,8.98,0,14.91,7.49,2.30,imperial,.72,.98)
    for(const x of [13.46,17.83,22.64])for(const z of [-1.98,1.98]){
      column(g.at(s*x,5.41,z),0,0,3.51,.154,C.red,brass,.76)
    }
  }
  const stair=g.at(21.61,0,-9.75,0)
  // A return stair down the east side.
  stair.at(0,0,0,PI).incline(0,0,0,3.83,5.4,13.41,0xa1613d,K.wood,'wood',33)
  stairRails(stair.at(0,0,0,PI),3.84,13.41,5.4,'red',8)
  g.block(21.6,5.13,-2.97,3.84,.27,1.01,C.cedar,K.wood,'platform','wood')
  g.block(0,7.18,0,15.18,.493,5.33,0xb67446,K.wood,'platform','wood')
  for(const j of [-1,0,1])caisson(g.at(j*4.603,7.18,0),4.484,j===0)
  for(const side of sides){
    const f=g.at(0,0,0,side>0?0:PI)
    f.bevel(0,5.86,2.65,15.22,.52,.61,C.deep,K.lacquer,.051)
    paintedBeam(f.at(0,6.33,2.68),17.12,.846)
    for(let j=0;j<2;j++)railing(f,[-6.92+j*6.92,2.411],[j*6.92,2.411],7.677,'red')
    for(const x of [-5.236,5.236])lantern(city,f,x,5.861,2.91,.522)
    // An enamel nameplate with carved frames, above the principal opening.
    plaqueBack(f)
    f.bevel(0,5.04,3.03,6.079,1.93,.347,brass,K.gold,.066)
    f.bevel(0,5.127,3.218,5.89,1.77,.112,0x182e34,K.lacquer,.035)
    f.sign(.017,5.163,3.281,5.74,1.632,'玄武商会',0x050f1c,-1)
    f.sign(0,5.189,3.311,5.74,1.632,'玄武商会',0xffe493,-1)
    for(const i of sides){
      const q=f.detail(1).at(0,6,3.237)
      q.bevel(0,.941*i-.06,0,6.4,.119,.218,0xd9ad59,K.bronze,.041)
      q.bevel(i*3.035,-.988,0,.132,1.998,.17,0xdcc483,K.gold,.036)
      for(const v of sides){
        const e=q.at(i*3.08,v*.966,0)
        e.bevel(0,-.143,.021,.322,.289,.229,0x914423,K.lacquer,.062)
        rosette(e,brass,.149,.141,8)
        petal(e,0,.031,.077,.33*i,-v*.108,.072,.077,brass,K.gold)
        petal(e,.18*i,.011,.03,.58*i,-v*.238,.091,.092,0xbe8d44,K.gold)
      }
    }
    for(const x of [-6.98,6.98]){
      f.bevel(x,2.19,3.147,.569,3.753,.121,C.ink,K.lacquer,.021)
      f.sign(x,2.29,3.216,.523,3.513,x<0?'八方聚宝':'四海飘香',C.yellow,C.deep,'vertical')
      cloudSpandrel(f.at(x-Math.sign(x)*.297,5.967,2.933),2.9,1.677,-Math.sign(x))
      for(const q of sides)f.detail(1).bevel(x+.283*q,2.165,3.212,.033,3.784,.051,brass,K.bronze,.011)
    }
    for(const x of [-6.57,6.57]){
      column(f.at(x,7.67,1.98),0,0,5.11,.268,C.red,brass,1.25)
      lantern(city,f,x*.728,11.69,2.64,.392)
    }
    paintedBeam(f.at(0,11.97,2.16),15,.731)
    cornice(f.at(0,12.95),19.28,10.36,1.28,true)
    for(const x of [-6.57,-3.985,-1.518,1.518,3.985,6.57])
      bracket(f.at(x,12.629,2.179),2.014,2.489)
    for(const s of sides){
      canopy(f.at(s*4.381,11.886,2.078),3.55,1.648,0x247971)
      canopy(f.at(s*4.624,5.924,2.248),3.12,.908,0x913332)
      cloudBand(f.at(s*4.67,7.248,2.657),2.901,.417)
    }
    f.bevel(0,11.023,2.273,7.32,1.557,.34,0x9a2726,K.lacquer,.053)
    for(const x of [-3.32,-2.89,2.89,3.32])f.box(x,11.073,2.47,.106,1.418,.123,brass,K.gold)
    f.tube([0,11.86,2.42],[0,11.86,2.688],1.111,1.045,0x753128,32,K.lacquer)
    f.tube([0,11.86,2.68],[0,11.86,2.786],1.063,.994,brass,32,K.bronze)
    shellSeal(f.at(0,11.86,2.791),.997)
    for(const i of sides)cloudSpandrel(f.at(6.52*i-.147*i,12.134,2.086),2.366,1.949,-i)
  }
  roof(g,0,12.95,0,19.28,10.36,4.11,imperial,.657,1.28)
  for(const s of sides)finial(g,s*4.67,17.49,0,.72)
  for(const x of [-17.82,17.82]){
    const f=g.at(x,0,6.87)
    f.post(0,.48,0,.102,9.54,C.deep,10)
    f.box(-.66,8.864,0,1.67,.11,.111,brass)
    f.quad([-1.37,4.23,0],[0,4.45,0],[0,8.82,0],[-1.37,8.82,0],0xeb473a,K.flag,[[0,0],[1,0],[1,1],[0,1]])
    f.sign(-.698,6.82,.21,1.18,1.16,'玄',0xffda84,C.red,'seal')
    finial(f,0,9.947,0,.64)
  }
  city.frame('玄武商会门楼',[0,1.91,-51.8],[0,6.67,-80],51)
  city.mark('商会廊桥',g.p(0,7.68,0),'登高')
  city.spot(2,[0,.05,-89],PI)
}

import {library} from './scholar'
function doors(city:City,g:Build){
  // The three passages share one track. Move the side leaves with the
  // central pair so that neither side passage becomes a door pocket.
  const make=(side:number)=>{
    const frame=g.at(side*2.18,0,0),base=frame.v(0,0,0),to=frame.v(side*4.43,0,0)
    const object=city.moving(frame,f=>{
      hallLeaf(f.at(side*(1.151-2.18),0,0),2.302,4.628)
      hallLeaf(f.at(side*(3.478-2.18),0,0),1.746,4.628)
      f.box(side*(2.461-2.18),0,0,.335,4.628,.164,claret,K.wood)
    })
    const body=frame.collider(0,0,0,4.36,4.628,.19,'gate','wood')
    return {object,body,base,to}
  }
  const a=city.action(g,'door','推开玄武珍藏馆大门',[0,0,0],0,undefined,2.44)
  Object.assign(a,make(-1))
  a.pair=make(1)
}
function palace(city:City){
  const g=city.g,base=g.at(0,0,-145)
  const pad=2.43
  base.slab(corners(58,37,2.2),-.051,pad,C.light,K.tile,'paving','ground',0xb8bec7,K.brick)
  terraceFoot(base,pad)
  const f=base.at(0,pad,0)
  for(const j of [-1,0,1]){
    const x=j*12.7,w=j===0?12.9:9.1
    base.incline(x,0,22.42,w,pad,7.98,C.stone,K.paving,'stone',15)
    stairRails(base.at(x,0,22.42),w,7.98,pad,'marble',5)
  }
  for(const j of sides){
    const side=base.at(0,0,0,j*half)
    side.incline(0,0,33,8.16,pad,8.13,C.edge,K.tile,'stone',15)
    stairRails(side.at(0,0,33),8.18,8.18,pad,'marble',5)
    railing(f,[j*17.73,18.12],[j*26.14,18.12],0)
    railing(f,[j*28.44,15.8],[j*28.44,4.47],0)
    railing(f,[j*28.44,-15.8],[j*28.44,-4.47],0)
    plinth(base.at(j*21.934,0,18.514),8.889,pad)
    for(const z of [-10.439,10.439])plinth(base.at(j*29.018,0,z,j*half),11.103,pad)
  }
  // Ground floor, with an unobstructed central entrance and two sliding doors.
  const width=40.8,depth=20.4,H=8.49
  f.block(0,-.13,0,width,.22,depth,0xbc8555,K.wood,'ground','wood')
  f.block(0,0,-depth/2,width,H,.34,0xf6dbc0,K.plaster)
  f.box(0,H-.14,0,width,.275,depth,0x7d3830,K.wood)
  highFacade(f.at(0,0,-depth/2-.206,PI),width,H,9)
  returnWalk(f.at(0,0,-depth/2,PI),2.12,[-20.1,-16.03,-10.66,-5.56,5.56,10.66,16.03,20.1],true)
  for(const s of sides){
    const wall=f.at(s*width*.5,0,0,half*s)
    wall.block(0,0,0,depth,H,.31,C.stone,K.plaster)
    highFacade(wall.at(0,0,.23),depth,H,5)
    returnWalk(wall,2.11,[-10.2,-5.1,0,5.1,10.2])
    for(let j=0;j<5;j++)column(wall,depth*(.50-j*.25),2.11,8.18,.388,C.red,brass,1.28)
  }
  const front=f.at(0,0,depth/2)
  for(const j of sides){
    const edge=j*12.334
    front.block(edge,0,0,16.11,H,.39,0xe9c19c,K.plaster)
    highFacade(front.at(edge,0,.26),16.2,8.39,4,true)
    front.block(j*2.46,0,0,.33,4.752,.74,C.red,K.wood)
    for(const x of [2.52,5.61,10.64,15.98,20.09]){
      column(f,j*x,12.545,8.372,.39,C.red,brass,1.54)
      if(x>4)beamSeat(f.at(j*x,7.55,13.012),1.375)
      bracket(f.at(j*x,8.477,12.849),1.395,2.362,x<11)
      if(x>4)lantern(city,f,j*x,7.43,13.67,.523)
    }
    for(const x of [5.56,10.66,16.03,20.1])column(f,j*x,-12.32,8.26,.429,C.red,brass,1.37)
  }
  doors(city,front.at(0,.078,0))
  front.block(0,4.681,0,9.02,H-4.68,.509,claret,K.wood)
  insidePortal(front)
  for(const s of sides)paintedBeam(front.at(0,4.704,s*.421,s<0?PI:0),9.6,.763)
  paintedBeam(front.at(0,7.352,-.359,PI),40.728,.467)
  front.bevel(0,5.197,2.96,7.841,2.486,.39,inkBlue,K.lacquer,.071)
  front.sign(.023,5.196,3.169,7.71,2.381,'玄武珍藏馆',0x161727,-1)
  front.sign(0,5.228,3.205,7.71,2.381,'玄武珍藏馆',brass,-1)
  surround(front.at(0,6.417,3.179),7.71,2.381)
  for(const s of sides){
    for(let i=0;i<4;i++)cloudBand(front.at(s*(6.28+i*4.051),1.437,.415),3.214,.798)
    for(const [x,w]of [[8.13,4.16],[13.29,4.351],[18.017,3.284]])
      canopy(f.at(s*x,7.544,12.854),w,1.046,0x702935)
  }
  paintedBeam(f.at(0,7.57,12.852),45.31,.906)
  library(city,f.at(0,.088,0))
  // A stepped, sculpted silhouette visible beyond the gate.
  f.block(0,8.37,0,46.84,.39,25.9,C.red,K.wood,'platform','wood')
  roof(f,0,8.82,0,50.75,29.57,4.55,imperial,.74,.98)
  cornice(f.at(0,8.82),50.75,29.57,.98,true)
  const levels=[
    {y:9.56,w:43.15,d:22.37,h:11.4,ew:53.54,ed:29.75,dh:5.4},
    {y:22.11,w:40.9,d:20.2,h:9.42,ew:51.14,ed:30.82,dh:12.16}
  ]
  for(const [level,o]of levels.entries()){
    const story=f.at(0,o.y,0)
    story.block(0,0,0,o.w,o.h,o.d,verm,K.plaster)
    for(let i=0;i<4;i++){
      const back=i===2,side=i%2===1
      const w=side?o.d:o.w,d=side?o.w:o.d
      const face=story.at(0,0,0,half*i).at(0,0,d/2+.19)
      highFacade(face,w,o.h,side?5:9,level===0)
      if(!back){
        for(let j=0;j<=(side?4:8);j++){
          const xx=(j/(side?4:8)-.5)*w
          face.box(xx,0,.557,.296,o.h,.408,C.red)
          face.box(xx,o.h-1.27,.552,.614,.186,.702,brass,K.gold)
        }
      }
      face.block(0,3.62,.95,w+3.96,.481,2.63,C.deep,K.wood,'platform','wood')
      if(i===0){
        for(let j=-4;j<=4;j++){
          const x=w*j/8
          bracket(face.at(x,3.656,.644),1.404,1.995,false)
          if(abs(j)>1)bracket(face.at(x,o.h-.21,.614),2.772,2.476,false)
        }
        face.detail(1).box(0,3.691,2.264,w+4,.185,.092,0x256563,K.lacquer)
        face.detail(1).box(0,3.702,2.321,w+4,.031,.049,brass,K.bronze)
      }
      railing(face,[-w/2-1.82,2.13],[w/2+1.82,2.13],4.10,'red')
      if(!side){
        for(let j=-4;j<=4;j++){
          const xx=j*(w/9.41)
          if(abs(j)>1||back)lantern(city,face,xx,o.h-.51,2.56,.468)
        }
      }
    }
    roof(f,0,o.y+o.h+.28,0,o.ew,o.ed,o.dh,imperial,level===1?.67:.76,1.41)
    cornice(f.at(0,o.y+o.h+.28),o.ew,o.ed,1.41)
  }
  // Central pavilion and crest on the facade.
  const crest=f.at(0,0,15.45)
  crest.box(0,11.48,0,12.65,16.03,1.74,C.deep,K.wood)
  crest.box(0,12.07,.902,11.65,14.94,.621,C.red)
  for(const i of sides){
    column(crest.at(i*5.72,10.49,1.19),0,0,17.68,.391,C.red,brass,1.17)
    crest.box(4.8*i,12.71,1.391,.128,13.38,.151,brass,K.gold)
  }
  crest.bevel(0,14.351,1.214,9.355,10.92,.191,0x15534e,K.lacquer,.076)
  surround(crest.at(0,19.811,1.335),9.385,10.882)
  shellSeal(crest.at(0,19.471,1.342),4.38)
  for(const k of sides)for(const j of sides)rosette(crest.detail(1).at(k*3.934,19.853+j*4.607,1.347),brass,.421)
  paintedBeam(crest.at(0,25.611,1.59),12.12,1.315)
  roof(crest,0,28.08,0,17.4,7.195,6.315,imperial,.12,1.39)
  roof(crest,0,10.22,0,21.96,7.02,3.33,imperial,.69,.9)
  cornice(crest.at(0,10.22),21.96,7.02,.9,true)
  cornice(crest.at(0,28.08),17.4,7.195,1.39,true)
  for(const x of [-7.737,-3.822,0,3.822,7.737])
    bracket(crest.at(x,9.887,.452),2.304,2.567)
  for(const j of sides)finial(f,15.2*j,44.46,0,1.589)
  for(let i=0;i<9;i++)f.post(-14+i*3.5,44.095,0,.191,.563,brass,8,K.gold,.068)
  city.frame('商会正厅',[-11,2.3,-100],[0,17.75,-141],59)
  city.frame('琉璃金瓦',[29,32.6,-95],[0,23,-140],52)
}

function drumTower(city:City,x:number,z:number,scale:number){
  const f=city.g.at(x,0,z),s=scale
  const r=6.07*s,h=19.48*s
  f.block(0,0,0,2*r+1,1.32,2*r+1,C.light,K.brick,'ground','stone')
  f.block(0,1.31,0,r*2,h,r*1.55,C.milk,K.plaster)
  for(let j=0;j<4;j++){
    const side=j%2!==0
    const p=f.at(0,0,0,j*half).at(0,1.31,side?r:r*.775)
    const w=side?r*1.57:r*2
    drumBay(p,w,h,s<.92,j===0)
    for(const a of sides){
      p.box(w*.46*a,0,.1,.79,h,.643,C.red)
      p.box(w*.46*a,h*.111,.261,.71,h*.82,.375,0xd74332)
    }
    for(let k=0;k<3;k++)p.box(0,h-3.21+k*.592,.04,w,.276,.24,C.red)
    p.box(0,0,.09,w,.71,.44,claret)
    if(j===0){
      const u=p.at(0,0,.37)
      const width=w*.497
      u.bevel(0,h-9.22,0,width+.211,width+.214,.079,brass,K.bronze,.028)
      u.sign(0,h-9.12,.052,width,width,'玄',0xffda84,C.red,'seal')
      surround(u.at(0,h-9.12+width*.5,.066),width,width)
      const q=u.at(0,0,.23)
      q.box(0,0,0,4.34,4.45,.312,claret,K.wood)
      for(const sp of sides){
        q.box(sp,0,.24,1.88,4.21,.28,C.red,K.wood)
        for(let i=0;i<4;i++)for(let k=0;k<5;k++)q.detail(1).oval(.437*i*sp+.36*sp,.549*k+.66,.41,.079,.08,.042,brass,K.gold,6,3)
      }
      roof(q,0,4.61,0,6.6,3.73,2.07,imperial,.67,.72)
    }
    if(j!==0&&s>.92){
      const e=p.at(0,h*.49,.186)
      e.bevel(0,-h*.247,0,.662*w,.492*h,.158,0xe5c69c,K.plaster,.046)
      for(const k of sides){
        e.box(k*w*.328,-h*.246,.117,.085,h*.495,.104,claret,K.lacquer)
        e.box(0,k*h*.244,.116,.66*w,.086,.113,claret,K.lacquer)
        e.beam([k*w*.207,0,.17],[0,h*.133,.17],.077,.091,0xc99761,K.bronze)
        e.beam([k*w*.207,0,.17],[0,-h*.133,.17],.077,.091,0xc99761,K.bronze)
      }
      rosette(e.at(0,0,.181),0xb76332,w*.127,0,8)
    }
  }
  f.block(0,0,r*.775+.96,5.13,1.31,1.93,C.light,K.tile,'ground','stone')
  f.incline(0,0,r*.775+3.865,4.98,1.31,3.93,C.stone,K.tile,'stone',8)
  const top=f.at(0,h+1.31,0)
  roof(top,0,-1.31,0,2*r+4.13,2*r+1.85,3.49,imperial,.54,1.12)
  if(s>.92)cornice(top.at(0,-1.31),2*r+4.13,2*r+1.85,1.12,true)
  top.block(0,0,0,1.85*r,5.91,1.62*r,verm,K.plaster)
  for(let j=0;j<4;j++){
    const side=j%2!==0
    // Keep the recessed panels outside the drum wall at both tower sizes.
    // A scaled offset left just a few millimetres on the smaller towers.
    const u=top.at(0,0,0,j*half).at(0,0,r*(side?.925:.81)+.073)
    highFacade(u,side?1.63*r:r*1.87,5.83,3)
  }
  roof(top,0,6,0,2*r+4,2*r+2.11,6.38,imperial,.386,1.36)
  if(s>.92)finial(top,0,12.41,0,1.18,C.gold)
  for(const sx of sides)for(const sz of sides)lantern(city,f,sx*(r+.2),h-1.42,sz*(r+.13),.553)
}
import {guardian} from './eastLion'
function plaza(city:City){
  const g=city.g
  const court=g.at(0,0,-103.23)
  // Inlaid compass, eight cloud emblems and bilateral processional lanes.
  court.flat(0,.023,0,17.45,30.68,0xc6bebe,K.paving)
  for(const s of sides){
    court.flat(s*8.47,.039,0,.287,30.69,0xa3846a)
    court.flat(s*7.73,.04,0,.093,30.69,C.milk)
  }
  lotusMark(court,0,.061,0,5.79,0xf9ead2,0xbd805d)
  court.disc(0,0,0,6.06,.09,'ground','paving').solid=false
  for(const a of sides){
    guardian(court.at(a*8.15,0,-12.56,a*.14),-a,.8,true)
    guardian(court.at(a*7.86,0,13.37,PI),a,.8,true)
    const side=court.at(a*17.19,0,1.277)
    side.slab(corners(9.12,13.53,1.3),-.022,.208,C.stone,K.tile,'grass','ground')
    side.plate(corners(8.65,13.1,1.1),.23,0xa3cb76,K.lawn)
    tree(side,.71,.233,1.23,9.534,a>0?'pine':'peach')
    for(const [x,z,r]of [[-1.6,-2,.917],[-.08,-2.28,1.03],[1.94,-.497,1.311],[-2.05,3.48,.71]])rock(side,x,.23,z,r,1.276*r,r*.89,0x8b919e,true)
    for(const [x,z]of [[1.5,2.9],[-2.36,-.27],[-1.24,3.01],[2.64,-2.29],[-.66,-3.21]])shrub(side,x,.236,z,1.01,.88,0x558e52)
    grass(side,0,.248,0,8,11,182)
    for(const j of sides)flowerbed(side,0,.229,j*5.34,6.84,1.1,0xeae7d1)
    bench(city,side,-a*5.12,2.99,-a*half)
    bench(city,side,-a*5.12,-2.94,-a*half)
    for(const z of [-10.15,8.89])lamp(city,court,a*10.47,z,'paper',4.29)
    if(a<0)city.effect('petals',side.p(.83,4.79,.43),6,36)
    for(const j of sides){
      const u=g.at(a*26.14,0,-128+j*5.63)
      lamp(city,u,0,0,'classic',4.13)
    }
    const wall=g.at(a*31.04,0,-156.37)
    wall.block(0,0,0,5,5.68,1.22,C.red,K.plaster)
    firebreak(wall)
  }
  city.walk([[-3.15,-90],[-2.7,-109],[-2.7,-116]],3)
  city.walk([[11,-92],[11,-112],[15,-115],[22,-113]],2)
  city.walk([[-18,-111],[-7,-110],[.44,-103],[7,-110],[16,-113]],2)
  city.walk([[-16,-130],[-10,-130],[0,-130],[16,-130]],2,false,2.45)
  city.frame('晨光入院',[.3,2.3,-91.1],[0,11.51,-144],59)
  city.frame('飞檐临桥',[.12,9.41,-79.8],[0,.1,2.67],52)
}
export function populate(city:City){
  gate(city)
  palace(city)
  for(const s of sides){
    drumTower(city,39.647*s,-129.51,1.11)
    drumTower(city,38.394*s,-157.53,.72)
    festiveLine(city,city.g,[28*s,11.4,-134.5],[39*s,14.36,-125],2.88,2.4,.392)
    for(let j=0;j<3;j++)tree(city.g,45.363*s,0,-139.93-j*5.47,7.85+j*2.39,'pine')
  }
  plaza(city)
  tradeCourt(city)
}
