import { Build, K, along } from '../geometry'
import type { City } from '../city'
import { sides, railing } from '../craft'
import { roof, column } from '../roofs'
import { half, PI, TAU, abs, min, max, corners, type XZ, type Pt } from '../math'
import { gold, ochre, jade, lacquer, timber, deep, blue, tile, corbel,
  lattice, star, veneer, pendant } from './eastTrim'
import { facade } from './eastWorks'
import { entrance,fanCage,glazing,oriel,roofPlant,storefront } from './eastFacades'
import {casement,cornerPost,gableFinish,shopfront,stockroom,type Trade} from './eastArcades'
import {annexDoor,annexFace,lanternCrown,underpass} from './eastAnnex'
import {billboard,foldedFacade} from './eastCantilevers'

const plaster=0xecebf0, edge=0xb0bac9, ivory=0xfffcf1
const letters=0xefe8d8, cinema=0xc84348, books=0x424e96

// Small gable roofs use straight verge tiles, in contrast with the large hip
// roofs of the towers. The collision profile follows the curve of both slopes.
export function gable(g:Build,w:number,d:number,h:number,trade?:Trade){
  const shape=(z:number)=>h*Math.pow(max(0,1-2*abs(z)/d),1.38)
  const cap=g.collider(0,-.217,0,w,h+.46,d,'roof','tile')
  cap.cap=(x,z)=>g.y+shape(g.local(x,z)[1])+.047
  const W=w/2,D=d/2
  for(const s of sides){
    const f=g.at(0,0,0,s>0?0:PI),det=f.detail(1)
    f.box(0,-.223,D,w,.237,.165,tile.edge)
    f.box(0,-.241,D,w+.104,.071,.211,ochre,K.gold)
    for(let i=0;i<4;i++){
      const a=D*i/4,b=D*(i+1)/4
      const p=(x:number,z:number):Pt=>[x,shape(z),z]
      f.quad(p(-W,a),p(-W,b),p(W,b),p(W,a),tile.tile,K.roof,
        [[0,a/.44],[0,b/.44],[w/.317,b/.44],[w/.317,a/.44]])
      for(const t of sides){
        f.beam(p(t*W,a),p(t*W,b),.16,.195,tile.ridge)
        f.quad(p(t*(W-.879),a),p(t*(W-.879),b),[t*(W-.879),-.114,b],[t*(W-.879),-.114,a],timber)
      }
    }
    const bays=Math.ceil((w-1.4)/.692)
    for(let j=1;j<bays;j++)det.box((w-1.316)*(j/bays-.5),-.34,D-.348,.115,.14,.695,timber,K.wood)
    det.box(W-.197,h-.071,0,.242,.551,.218,tile.edge)
  }
  g.box(0,-.229,0,w-.087,.17,d-.05,lacquer,K.wood)
  g.box(0,h-.057,0,w+.21,.218,.297,tile.ridge)
  g.detail(1).box(0,h+.101,0,w+.23,.099,.133,ochre,K.gold)
  gableFinish(g,w,d,h,shape,trade)
}

// A line of shuttered stationers, one of two historic building scales on the quay.
export function arcade(city:City,g:Build,w:number,d:number,count:number,trade:Trade,ivoryWall=false){
  const b=w/count,color=ivoryWall?0xdeddd9:0xcb9745
  const front=g.at(0,0,d/2)
  g.block(0,0,0,w,4.323,d,color,K.plaster)
  g.box(0,0,0,w+.13,.62,d+.146,blue,K.brick)
  g.box(0,3.601,0,w+.29,.703,d+.249,timber,K.wood)
  g.box(0,3.669,0,w+.344,.124,d+.31,gold,K.gold)
  for(let i=0;i<count;i++){
    const x=b*(i+.5)-w*.5
    const f=front.at(x,0,0)
    f.collider(0,.093,.125,b-.688,3.31,.281,'wall','wood')
    shopfront(f,b-.818,trade,i===Math.floor((count-1)*.5),i%2===1)
    f.block(0,0,.427,b-.312,.163,.924,0x9fa4b2,K.tile,'stairs')
    pendant(city,f.at(b*.387,3.639,.698),.279)
    const back=g.at(-x,0,-d/2,PI)
    if(i===(ivoryWall?count-1:0))stockroom(back,b,trade)
    else{
      lattice(back.at(0,1.421,.041),b*.573,1.459)
      casement(back,b*.573,trade,false)
    }
    back.detail(1).post(-b*.454,.034,.154,.072,4.165,0x646d84,6)
  }
  for(let i=0;i<=count;i++){
    const x=i*b-w*.5
    front.box(x,0,.05,.207,4.277,.241,lacquer,K.wood)
    front.box(x,.593,.157,.224,.098,.094,gold,K.gold)
  }
  for(const s of sides){
    const end=g.at(s*w/2,0,0,half*s),width=min(3.04,d*.63)
    lattice(end.at(0,1.422,0),width,1.574)
    casement(end,width,trade,true)
  }
  cornerPost(g,w,d,trade)
  gable(g.at(0,4.311,.18),w+1.762,d+2.33,1.97,trade)
}

function wing(city:City,g:Build,w:number,d:number,h:number,north:boolean){
  const b=north?6:5
  g.block(0,0,0,w,h,d,0xc18e4c,K.plaster)
  g.box(0,.027,0,w+.29,1.13,d+.29,0x536078,K.brick)
  g.box(0,1.034,0,w+.39,.248,d+.39,edge,K.ashlar)
  g.box(0,h*.455,0,w+.246,h*.548,d+.246,blue,K.wood)
  g.box(0,h*.465,0,w+.394,.294,d+.394,ochre,K.gold)
  for(let j=0;j<4;j++){
    const span=j%2?d:w,depth=j%2?w:d
    const f=g.at(0,0,0,j*half).at(0,0,depth/2+.124)
    const count=j%2?Math.round(d/4.3):b
    const seg=span/count
    for(let i=0;i<count;i++){
      const x=(i+.5)*seg-span/2
      lattice(f.at(x,h*.637,.086),seg-.417,h*.247)
      const low=f.at(x,2.174,-.103)
      low.box(0,0,0,seg-.903,4.088,.159,timber,K.wood)
      veneer(low,0,.17,.107,seg-1.244,3.721,0x414759,K.darkGlass)
      low.box(0,1.663,.164,seg-.908,.097,.143,blue)
      low.detail(1).box(0,-.087,.121,seg-.688,.203,.294,edge)
      low.detail(1).box(0,.027,.167,.128,3.89,.091,lacquer)
      f.box(x-seg*.5,.763,.039,.291,h-.773,.363,deep,K.wood)
      corbel(f.at(x-seg*.5,h-.534,.197),.997)
    }
    f.box(0,h*.578,.09,span+.475,.616,.562,lacquer,K.wood)
    f.box(0,h*.611,.091,span+.586,.137,.617,gold,K.gold)
    f.box(0,h*.897,.03,span+.46,.472,.613,timber,K.wood)
    f.box(0,h*.918,.035,span+.51,.086,.644,ochre,K.gold)
    annexFace(f,span,h,count,j,north)
  }
  roof(g,0,h,0,w+3.849,d+3.95,5.25,tile,.503,1.219)
  const peak=g.at(0,h+3.14,0),pw=w*.532,pd=d*.627,ph=north?9.867:7.27
  peak.block(0,0,0,pw,ph,pd,0xd49e4c,K.plaster)
  peak.box(0,ph*.314,0,pw+.139,ph*.681,pd+.173,blue,K.wood)
  for(let j=0;j<4;j++){
    const span=j%2?pd:pw,depth=j%2?pw:pd
    const f=peak.at(0,0,0,j*half).at(0,0,depth/2+.106)
    f.box(0,ph*.311,.098,span+.62,.381,.546,gold,K.gold)
    for(let i=0;i<3;i++){
      const x=(i-1)*span/3
      lattice(f.at(x,ph*.434,.054),span/3-.316,ph*.361)
      f.box(x-span/6,0,.147,.268,ph,.259,lacquer,K.wood)
    }
    railing(f,[-span/2,.633],[span/2,.633],ph*.363,'gold',true)
    f.box(0,ph*.319,.379,span+1.31,.42,.938,ochre,K.gold)
    lanternCrown(f,span,ph,north)
  }
  roof(peak,0,ph,0,pw+3.43,pd+3.61,north?4.23:3.914,tile,.272,1.02)
  const gate=g.at(0,0,d*.5)
  gate.box(0,0,.238,5.933,7.686,.534,deep,K.wood)
  gate.box(0,0,.512,4.365,5.713,.135,timber,K.wood)
  gate.block(0,0,.975,7.134,.196,2.21,0xb2bac3,K.tile,'ground')
  for(const s of sides){
    lattice(gate.at(s*1.027,.947,.633),1.83,3.747)
    column(gate,3.016*s,1.527,5.821,.184,blue,gold)
    pendant(city,gate.at(2.441*s,5.05,1.38),.343)
  }
  gate.box(0,5.318,1.426,7.521,.71,.711,lacquer,K.wood)
  gable(gate.at(0,6.062,.832),8.563,4.721,1.936)
  star(gate,0,5.623,1.804,.413)
  annexDoor(gate,north)
}

export function sideHalls(city:City,district:Build){
  // The northern tower is visible to the left of the spire in the plan.
  wing(city,district.at(-39,0,-.34),24.823,20.34,24.194,true)
  wing(city,district.at(31,0,-10.193),20.2,12.544,18.536,false)
  // Enclosed links straddle the service alleys without sealing them off.
  const passage=district.at(-20.774,0,1.65)
  passage.block(0,7.08,0,13.335,5.69,6.982,0xcc974a,K.plaster,'platform')
  for(const s of sides){
    const facade=passage.at(0,7.082,s*3.507,s===1?0:PI)
    facade.box(0,.04,0,13.533,.744,.412,blue,K.wood)
    for(const x of [-4.38,0,4.38])lattice(facade.at(x,1.175,.03),3.799,3.449)
    for(const x of [-4.332,1.879]){
      column(passage,x,s*2.996,7.22,.237,blue,gold)
      pendant(city,facade.at(x,-.283,.051),.36)
    }
  }
  gable(passage.at(0,12.694,0),13.83,9.523,2.846)
  underpass(passage)
}

function airUnit(g:Build,w=2.3){
  const d=g.detail(1),n=g.detail(2)
  g.block(0,0,0,w,1.413,1.655,edge,K.panel,'prop','metal')
  g.box(0,1.337,0,w+.095,.135,1.722,plaster)
  d.post(0,1.479,0,.667,.041,blue,14)
  d.post(0,1.519,0,.566,.024,0x535d74,14)
  n.post(0,1.54,0,.118,.057,edge,9)
  for(let i=0;i<8;i++){
    const t=n.at(0,1.554,0,i*TAU/8)
    t.quad([0,0,.053],[.148,.007,.343],[.114,.014,.535],[-.167,.021,.46],0x303949)
  }
  for(let i=-4;i<=4;i++)n.box(0,1.589,i*.133,2*Math.sqrt(.651**2-(i*.133)**2),.026,.019,0x8290a4)
  for(const s of sides){
    const f=d.at(0,0,.848*s,s===1?0:PI)
    veneer(f,0,.195,0,w-.237,.967,0x5c6576)
    for(let j=0;j<6;j++)f.box(0,.254+j*.149,.042,w-.237,.057,.063,edge)
  }
  fanCage(g,w)
}

function canopy(city:City,g:Build,w:number,accent:number){
  const wide=min(w-.667,7.387)
  g.block(0,0,.734,wide,.151,1.696,edge,K.tile,'ground')
  g.box(0,.14,.241,wide-.45,3.19,.171,deep)
  g.collider(0,.138,.197,wide-.45,3.153,.416,'wall','metal')
  for(const s of sides){
    g.box(s*wide*.406,.14,.26,.165,3.211,.286,plaster)
    const d=g.detail(1)
    d.box(s*wide*.167,.142,.354,wide*.313,2.76,.059,0x437583,K.glass)
    d.box(s*wide*.168,1.27,.41,wide*.304,.115,.035,accent)
    d.box(s*wide*.421,.104,1.434,.129,3.046,.145,edge)
    g.collider(s*wide*.421,.104,1.434,.139,3.046,.143,'prop','metal').camera=false
    d.box(s*wide*.279,3.038,.83,1.161,.092,.218,0xffeec8,K.lamp)
  }
  g.box(0,3.128,.741,wide+.671,.288,2.06,plaster)
  g.collider(0,3.065,.749,wide+.667,.346,2.093,'platform','metal')
  g.box(0,3.233,.754,wide+.702,.146,2.121,accent)
  entrance(g,wide,accent)
  city.lamp(g,0,2.764,1.477,1.38)
}

// Floor-by-floor glazing leaves deep spandrels and projecting sunshades even
// at low detail. Mullions, blinds, pipes and AC grilles are distance culled.
export function office(city:City,g:Build,w:number,d:number,h:number,style=0,cut=0,terrace=false,link=false){
  const color=[0xf1f0eb,0xdce2ea,0xfffcf5,0xe5e8f2,0xc5cdd7][style%5]
  const accent=[jade,books,cinema,0x5e7593,ochre][style%5]
  const floorCount=Math.max(2,Math.round((h-3.98)/3.348)),storey=(h-3.98)/floorCount
  const path:XZ[]=cut>0?corners(w,d,cut):[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]]
  if(cut)g.slab(path,0,h,0x9ca8b7,K.tileDark,'stone','platform',0x3f4b5c,K.panel)
  else g.block(0,0,0,w,h,d,0x3f4b5c,K.panel,'platform')
  along(path,(a,b)=>{
    const [f,l]=g.span(b,a)
    const det=f.detail(1),near=f.detail(2)
    const isFront=a[1]===b[1]&&a[1]>0,side=a[0]===b[0]
    f.box(0,.076,0,l,.352,.241,0x747e90,K.ashlar)
    f.box(0,3.449,.046,l,.438,.269,color)
    f.box(0,3.557,.13,l,.102,.235,accent)
    if(!isFront||l>9.83){
      const count=isFront?2:Math.max(1,Math.round(l/3.077))
      for(let j=0;j<count;j++){
        const x=isFront?(l/2-1.609)*(j===0?-1:1):l*((j+.5)/count-.5)
        const size=isFront?1.959:l/count-.341
        storefront(f,x,size,style,j)
        det.box(x,.674,.082,size+.057,.121,.254,edge)
      }
    }
    const face=isFront?0:side?a[0]>0?1:3:a[1]===b[1]?2:4
    glazing(f,l,h,style,face,floorCount,color)
    if(terrace||link&&(face===1||face===2)){
      f.box(0,h-.653,0,l,.204,.343,accent)
    }else{
      f.box(0,h-.266,0,l,.712,.316,color)
      f.box(0,h+.376,0,l+.067,.126,.372,ivory)
    }
    for(const s of sides){
      f.box(s*(l/2-.117),.077,.021,.231,h-.083,.32,color)
      if(side&&l>6){
        const x=s*(l*.5-.456)
        det.post(x,.309,.257,.087,h-.12,0x8191a5,6)
        for(let j=0;j<floorCount;j++)near.box(x,.742+j*storey,.188,.229,.053,.359,edge)
      }
    }
    facade(f,l,h,style,face,floorCount)
    if(!link&&!terrace){
      oriel(f,l,h,style,face,floorCount)
      foldedFacade(f,l,h,style,face,floorCount)
    }
    if(isFront&&l>4.62)canopy(city,f,l,accent)
  })
  if(terrace){
    g.flat(0,h+.021,0,w-.251,d-.234,0xbac3cd,K.tileDark)
    airUnit(g.at(4.892,h,-5.48),2.5)
    airUnit(g.at(1.625,h,-5.48),2.5)
    const screen=g.at(5.081,h,-.498,-half)
    screen.block(0,0,0,5.252,2.849,2.452,plaster,K.plaster,'prop')
    screen.box(0,2.807,0,5.566,.241,2.738,edge)
    screen.box(0,2.379,1.23,5.231,.172,.125,accent)
    for(let i=0;i<8;i++)screen.box(0,.44+i*.199,1.248,4.699,.118,.094,0x708096)
    for(const s of sides){
      const x=5.162+s*.329
      g.detail(1).rod([x,h+.149,-4.631],[x,h+.149,-2.02],.104,edge)
    }
    return
  }
  g.plate(corners(w-.411,d-.411,max(.083,cut-.106)),h+.017,0xacb4c3,K.tileDark)
  if(!link)roofPlant(g.at(0,h,0),w,d,style,w<=9&&d<=10)
  if(w>9||d>10){
    airUnit(g.at(w*(link?-.256:.208),h,-d*.243),min(2.7,w*.29))
    if(w>13&&!link)airUnit(g.at(w*.208-3.281,h,-d*.243),2.58)
    const store=g.at(-w*.242,h,d*.123)
    store.block(0,0,0,w*.247,1.968,d*.303,plaster,K.plaster,'prop')
    store.box(0,1.858,0,w*.253,.225,d*.322,ivory)
    store.box(0,.077,d*.151,1.167,1.569,.138,0x8896ac)
    const aerial=store.detail(1).at(w*.104,0,-d*.122)
    aerial.post(0,1.912,0,.05,3.25,blue,6,K.panel)
    aerial.post(0,5.109,0,.081,.204,0xe84648,6,K.lamp)
  }else{
    g.box(0,h,0,w*.648,.197,d*.626,ivory)
    g.box(0,h+.178,0,w*.529,.126,d*.474,edge)
  }
}

function cinemaHall(city:City,g:Build){
  office(city,g,23,15.26,18.623,2,1.6)
  const front=g.at(0,0,7.86)
  front.box(0,4.179,.335,13.617,12.24,.824,plaster)
  front.box(0,4.617,.772,12.68,11.22,.184,cinema)
  billboard(front.at(0,4.179,0),13.617,12.24,true)
  const emblem=front.at(0,13.542,.878)
  emblem.tube([0,0,0],[0,0,.306],5.518,5.518,ivory,24)
  emblem.tube([0,0,.307],[0,0,.433],5.246,5.246,cinema,24)
  // A ball with curved seams crowns the gym. The single name sits below.
  for(let j=0;j<32;j++){
    const p=(i:number):Pt=>[3.137*Math.sin(i*PI/16),3.137*Math.cos(i*PI/16),.471]
    emblem.beam(p(j),p(j+1),.18,.12,ivory,K.enamel)
  }
  for(const s of sides){
    for(let j=0;j<12;j++){
      const p=(i:number):Pt=>[s*(1.024+.983*((i-6)/6)**2),(i-6)*.401,.47]
      emblem.beam(p(j),p(j+1),.148,.11,ivory,K.enamel)
    }
    emblem.beam([0,0,.47],[3.09*s,0,.47],.152,.11,ivory,K.enamel)
    emblem.beam([0,0,.47],[0,3.09*s,.47],.152,.11,ivory,K.enamel)
  }
  const side=g.at(11.81,0,0,half)
  for(const s of sides)for(let i=0;i<3;i++)side.beam([s*(1.414+i*1.332),12.94,.156],
    [s*(2.337+i*1.332),15.827,.156],.556,.106,i===1?cinema:ivory,K.enamel)
  for(const s of sides){
    for(let j=0;j<6;j++){
      const x=s*6.096
      front.detail(1).oval(x,5.24+j*1.038,.911,.163,.163,.103,0xffdc8e,K.lamp,6,4)
    }
    city.lamp(front,s*3.273,4.42,1.243,1.757)
  }
}

function library(city:City,g:Build){
  office(city,g,18.41,12.297,21.278,1,2.519)
  const face=g.at(0,0,6.633)
  face.box(0,13.06,0,12.98,6.46,.588,ivory)
  billboard(face.at(0,13.06,0),12.98,6.46,false)
  // A starry camera mural is visible above the neighbouring rooftops.
  face.box(0,13.458,.302,12.18,5.65,.035,books,K.enamel)
  face.bevel(0,14.375,.37,5.11,3.312,.104,letters,K.enamel,.052)
  face.box(-.711,17.532,.372,1.776,.593,.104,letters,K.enamel)
  for(const [r,d,col] of [[1.473,.492,books],[1.187,.528,letters],[.914,.547,books]])
    face.tube([0,15.958,d],[0,15.958,d+.034],r,r,col,32,K.enamel)
  star(face,0,15.958,.599,.689)
  for(const s of sides)for(let i=0;i<3;i++)star(face,s*(3.243+i*.885),14.598+1.209*i,.4,i===1?.599:.237)
  for(const x of [-5.61,0,5.61]){
    face.detail(1).box(x,19.449,.283,.148,.137,1.396,blue)
    face.detail(1).box(x,19.413,.931,.736,.097,.174,0xf9e9cc,K.lamp)
  }
  for(const s of sides){
    const x=s*3.025
    face.box(x,4.532,-.108,5.418,2.035,.281,cinema)
    star(face,x,5.54,.041,.853)
  }
}

export function cityBlocks(city:City,district:Build){
  const g=city.g
  office(city,district.at(35.5,0,9.5),15,17,16.2,0,0,true)
  cinemaHall(city,g.at(155.6,0,-61.48,-half))
  // The north and east verges are individually narrow. Floor plates follow the
  // shoreline and leave a sightline to the cascade at the north-west corner.
  for(const [x,z,w,d,h,i]of [
    [144.9,-94.47,8.93,10.45,22.42,4],[157.6,-94.12,12.5,10.12,14.94,0],
    [169.71,-94.63,8.21,8.268,21.78,1],[183.07,-94.818,12.22,9.31,22.84,3],
    [197.44,-90.84,7.51,8.37,29.55,0],
  ])office(city,g.at(x,0,z),w,d,h,i)
  for(const [z,w,h,i]of [
    [-58.9,8.64,18.45,0],[-32.71,8.777,20.84,3],[-4.19,9.138,18.938,0],
    [11.36,10.288,26.222,4],[25.127,9.156,22.135,1],
  ])office(city,g.at(216.54,0,z,-half),w,6.736,h,i)
  library(city,g.at(184.511,0,56.936))
  office(city,g.at(159.464,0,56.631),13.121,11.13,13.76,3,2.023,false,true)
  office(city,g.at(199.327,0,54.54,-half),7.12,7.661,17.015,2)
  office(city,g.at(142.911,0,49.626,-PI*.244),8.75,7.687,14.148,4,1.294)
  arcade(city,g.at(126.332,0,-46.733,half),11.02,5.32,2,'paper')
  arcade(city,g.at(126.447,0,-7.766,half),13.434,4.877,3,'fans')
  arcade(city,g.at(125.675,0,7.429,half),8.465,4.577,2,'tea')
  arcade(city,g.at(157.341,0,-38.876),14.297,6.469,3,'lanterns')
  // The venue directory owns the two map entries at their usable doors.
}
