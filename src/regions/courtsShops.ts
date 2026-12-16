import type {City} from '../city'
import {Build,K} from '../geometry'
import {caseLight} from './detail-cabinet'
import {C,lantern,sides} from '../craft'
import {roof,street} from '../roofs'
import {PI,half,TAU,cos,sin,min,max,tint,type Pt} from '../math'
import {bookshelf,plaque,sash} from './courtsHall'
import {foods,spiceShelf} from './chamber'
import {exhibit} from './chamberCases'
import {rosette} from '../ornament'
import {shopWindow,shopWall,shopCanopy,vent,boothBack,canopyYoke} from './chamberFinish'

const beam=0x693239,wall=0xc33833,joint=0x96272b,rice=0xffedc8,gold=0xf6b756
const porcelain=0xd0e6d8,celadon=0x4caca1,ink=0x365065
const slate={...street,tile:0x393e59,edge:0x505c75,ridge:0x525b74}

function pot(g:Build,s:number,col:number){
  g.post(0,0,0,.097*s,.154*s,col,8,K.plain,.15*s)
  g.post(0,.151*s,0,.15*s,.067*s,col,8,K.plain,.086*s)
  g.post(0,.209*s,0,.089*s,.024*s,ink,8)
  g.post(0,.227*s,0,.092*s,.057*s,col,8,K.plain,.027*s)
  g.rod([.098*s,.108*s,0],[.24*s,.229*s,0],.038*s,col)
  for(const k of [0,1])g.rod([-.092*s,(.069+.131*k)*s,0],[-.226*s,.155*s,0],.022*s,ink)
}

export function tea(g:Build){
  const n=g.detail(3)
  g.detail(2).box(0,0,0,.82,.046,.48,beam,K.wood)
  pot(n.at(-.182,.045,0),.98,celadon)
  for(const i of sides){
    const x=.189,z=.121*i
    n.post(x,.041,z,.113,.018,porcelain,8)
    n.post(x,.054,z,.051,.084,porcelain,8,K.plain,.077)
    n.post(x,.137,z,.069,.005,0xa7673b,8)
    n.post(x,.07,z,.061,.013,ink,8)
  }
}

function tray(g:Build,bread:boolean){
  const d=g.detail(2),n=g.detail(3)
  d.post(0,0,0,.338,.124,0xc28043,10)
  d.post(0,.123,0,.314,.004,beam,10)
  n.post(0,.038,0,.343,.027,gold,10)
  for(let j=0;j<7;j++){
    const a=TAU*j/6,r=j===6?0:.201,x=r*cos(a),z=r*sin(a)
    d.oval(x,.151,z,.091,bread?.086:.079,.091,bread?rice:(j%2===0?0xf48643:0xffc64d),K.plain,6,3)
    if(bread)n.post(x,.218,z,.031,.027,rice,5)
    else n.tri([x,.225,z],[x+.065,.25,z+.027],[x+.043,.225,z-.048],0x578149,K.leaves)
  }
}

function brushpot(g:Build){
  const d=g.detail(2),n=g.detail(3)
  d.post(0,0,0,.135,.26,ink,8,K.plain,.151)
  d.post(0,.26,0,.134,.004,0x3b2528,8)
  n.post(0,.19,0,.15,.026,gold,8)
  for(let j=0;j<8;j++){
    const a=j*TAU/8
    const tip:Pt=[.155*cos(a),.53+.143*sin(j*2),.155*sin(a)]
    d.rod([.07*cos(a),.15,.07*sin(a)],tip,.017,j%2===0?C.cedar:C.bark,K.wood,5)
    n.tube(tip,[tip[0]*1.19,tip[1]+.102,tip[2]*1.19],.024,.003,j%2?0x432829:rice,5)
  }
}

function merchandise(city:City,g:Build,kind:number,w:number){
  const d=g.detail(2),s=g.detail(3)
  if(kind===1&&w>=3.2){
    spiceShelf(g.at(0,.123,-1.484),w-.321)
    foods(city,g.at(0,1.024,-.239),false)
    city.mark('蜀香小馆',g.p(0,0,1.167),'商铺')
    return
  }
  if(kind===4&&w>=3.2){
    for(let i=0;i<3;i++)exhibit(g.at((i-1)*1.213,1.024,-.243),i)
    for(let i=0;i<2;i++){
      const y=.92+i*.845
      d.bevel(0,y,-1.488,w-.227,.078,.486,beam,K.lacquer,.013)
      d.box(0,y+.034,-1.244,w-.256,.014,.019,gold,K.bronze)
      for(const k of sides)exhibit(g.at(1.167*k,y+.078,-1.428),i===1?2:k<0?0:1,true)
    }
    city.mark('珍宝斋',g.p(0,0,1.167),'商铺')
    return
  }
  if(kind===1||kind===4){
    bookshelf(g.at(0,.12,-1.61),min(3.82,w-.26))
    for(const j of [-1,0,1]){
      const p=g.at(j*.899,1.024,-.24)
      if(j===0)brushpot(p)
      else if(j>0){
        for(let i=0;i<4;i++){
          p.detail(2).box(0,i*.066,0,.47,.061,.32,rice)
          p.detail(2).box(0,i*.066+.05,0,.48,.021,.332,i%2?ink:0x884a3a)
          p.detail(3).box(.178,i*.066,.173,.023,.068,.015,gold)
        }
      }else{
        for(let i=0;i<5;i++){
          const x=(i-2)*.121
          d.tube([x,1.09,-.472],[x,1.09,-.091],.056,.056,rice,8)
          s.tube([x,1.09,-.293],[x,1.09,-.26],.058,.058,joint,8)
        }
        brushpot(p.at(-.21,0,0))
      }
    }
    return
  }
  for(let j=0;j<3;j++){
    const y=.61+j*.64
    g.detail(1).box(0,y,-1.566,w-.261,.073,.46,0x965539,K.wood)
    for(let i=-2;i<=2;i++){
      const u=i*(w-.85)/5,b=g.at(u,y+.072,-1.463)
      if(kind===2){
        b.detail(2).post(0,0,0,.218,.383,i%2?0xcc8244:0xf2bd6f,9)
        for(let k=0;k<3;k++)b.detail(3).post(0,k*.12,0,.224,.024,0x8b583b,9)
      }else{
        const col=[celadon,0x9a4d42,porcelain,ink][(i+2+j)%4]
        b.detail(2).post(0,0,0,.128,.243,col,8,K.plain,.167)
        b.detail(2).post(0,.235,0,.171,.09,col,8,K.plain,.083)
        b.detail(3).post(0,.31,0,.081,.042,gold,8)
        b.detail(3).box(0,.077,.148,.095,.118,.02,rice)
      }
    }
  }
  for(const s of sides){
    if(kind===2)tray(g.at(s*.841,1.024,-.284),s===1)
    else tea(g.at(s*.812,1.024,-.251))
  }
  if(kind===2)city.effect('steam',g.p(.853,1.258,-.287),.53,7)
  if(kind===0)city.effect('steam',g.p(-.677,1.255,-.246),.29,4)
}

function awning(g:Build,w:number,col:number){
  const n=max(5,Math.round(w/.516))
  for(let j=0;j<n;j++){
    const x=w*(j/n-.5),x1=x+w/n-.015,q=j%2?.928:1
    const c=tint(col,q)
    g.quad([x,0,0],[x,-.417,1.05],[x1,-.417,1.05],[x1,0,0],c,K.cloth)
    g.quad([x,-.73,1.049],[x1,-.73,1.049],[x1,-.407,1.049],[x,-.407,1.049],c,K.cloth)
    g.detail(1).box((x+x1)/2,-.691,1.054,x1-x,.034,.019,rice)
    if(j%2!==0){
      const p=g.detail(2).at((x+x1)*.5,-.549,1.062)
      p.quad([-.079,0,0],[0,-.071,0],[.079,0,0],[0,.071,0],rice)
    }
  }
  g.box(0,-.429,1.014,w+.24,.061,.069,C.cedar,K.wood)
  for(const s of sides)g.beam([s*w*.49,-.83,0],[s*w*.49,-.432,1.013],.05,.061,beam)
}

// Local front plane at z=0, with a 1.9 m deep, lit display recess behind it.
function counter(city:City,g:Build,w:number,name:string,kind:number,awningColor:number){
  g.box(0,.12,-1.832,w,3.61,.175,0x4f2931,K.wood)
  g.box(0,.12,-.311,w,.793,.502,wall,K.wood)
  g.bevel(0,.91,-.261,w+.18,.114,.751,C.cedar,K.wood,.021)
  g.detail(2).box(0,.937,.117,w+.133,.016,.018,gold,K.bronze)
  g.box(0,.812,-.041,w,.089,.154,joint)
  g.box(0,2.87,-.78,w,.262,1.827,beam,K.wood)
  g.collider(0,.114,-.269,w,.928,.73,'prop','wood')
  g.collider(0,2.88,-.78,w,1.19,1.81,'wall','wood')
  for(const s of sides){
    g.box(s*w*.49,.12,-.826,.163,2.84,1.946,joint,K.wood)
    g.box(s*w*.49,.12,.091,.229,3.759,.239,wall,K.wood)
    g.box(s*w*.49,.11,.091,.252,.288,.26,C.edge)
    g.detail(1).box(s*.258*w,.232,-.035,.429*w,.472,.096,joint)
    g.detail(2).box(s*.258*w,.271,.011,.429*w-.111,.391,.036,wall,K.wood)
    const frame=g.detail(2).at(s*.258*w,.466,.036)
    rosette(frame,gold,.128,.001,6)
    for(const k of sides)frame.box(k*.121*w,-.018,0,.117*w,.033,.022,gold,K.bronze)
    lantern(city,g,s*(w*.5+.249),3.104,.647,.268,kind%2?0xffb953:0xf7432d)
  }
  awning(g.at(0,3.17,.103),w-.06,awningColor)
  plaque(g.at(0,3.206,.137),name,min(3.215,w-.25),.789)
  merchandise(city,g,w<3.2?1:kind,w)
  caseLight(g.at(0,2.87,-1.184),w-.391)
  city.lamp(g,0,2.207,-.678,1.66)
}

function plaster(g:Build,w:number,h:number,seed:number,side:boolean){
  const d=g.detail(1),s=g.detail(2)
  shopWall(g,w,h,seed,side)
  const count=max(2,Math.round(w/3.86)),pitch=w/count
  g.box(0,.152,.041,w-.051,h-.195,.102,seed%3===0?0xffe3c7:0xba3b34,K.plaster)
  g.box(0,.144,.109,w+.078,.608,.218,0x777685,K.brick)
  g.box(0,.711,.124,w+.064,.095,.24,0xc6b4a8,K.stone)
  g.box(0,h-.542,.125,w+.07,.339,.28,beam,K.wood)
  d.box(0,h-.257,.132,w+.05,.083,.32,gold,K.gold)
  for(let i=0;i<=count;i++){
    const x=i*pitch-w/2
    g.box(x,.129,.139,.217,h-.272,.224,joint,K.wood)
    d.box(x,.141,.164,.255,.693,.252,C.foundation)
    if(i===count)continue
    const a=x+pitch/2,b=pitch*.648,y=side?1.428:1.77
    if((i+seed)%3===1&&!side){
      vent(g.at(a,2.305,.106),b,1.437,true,5)
      continue
    }
    shopWindow(g.at(a,y),b,i+seed,side)
    g.box(a,y,.137,b,1.321,.121,frameColor,K.wood)
    d.box(a,y+.111,.216,b-.207,1.089,.076,side?0xc89a77:0x675f67,K.glass)
    d.box(a,y-.082,.264,b+.159,.124,.31,beam,K.wood)
    d.box(a,y+1.295,.235,b+.227,.132,.366,0x67312c,K.wood)
    for(let j=1;j<6;j++)s.box(a+(j/6-.5)*b,y+.078,.27,.046,1.128,.064,joint,K.wood)
    s.box(a,y+.936,.266,b,.048,.066,wall)
  }
}
const frameColor=0x512936

export function house(city:City,g:Build,w:number,d:number,kind:number,title:string,two=false){
  const depth=d*.5,front=g.at(0,0,depth),upper=4.41,eave=two?8.31:4.62
  const opening=min(w*.50,4.64),wing=(w-opening)*.5
  g.block(0,-.028,.304,w+.791,.153,d+1.381,C.stone,K.tile,'platform','stone')
  g.block(0,.112,-.922,w,4.109,d-1.845,wall,K.plaster,'wall','wood')
  for(const s of sides){
    const x=s*(opening+wing)/2
    front.block(x,.131,-.922,wing,4.064,1.85,wall,K.plaster,'wall','wood')
    sash(front.at(x,.13),wing,3.93,kind+(s>0?1:0))
    plaster(g.at(s*w/2,0,0,half*s),d,4.178,kind+1,true)
  }
  plaster(g.at(0,0,-depth,PI),w,4.17,kind,false)
  counter(city,front,opening,title,kind,[0x158477,0x365574,0xe37c31,0xa33435,0x517d81][kind])
  // A projecting fascia and corner brackets support the eaves and downspout.
  for(const s of sides){
    const row=g.at(0,0,s*depth,s>0?0:PI)
    row.box(0,3.985,.263,w+.923,.288,.733,beam,K.wood)
    row.detail(1).box(0,4.20,.281,w+.87,.078,.771,gold,K.gold)
    for(const x of [-w/2,-w*.28,w*.28,w/2]){
      row.box(x,3.854,.263,.281,.284,.948,wall,K.wood)
      row.detail(1).box(x,4.043,.512,.688,.14,.662,0x297669)
      row.detail(2).beam([x,3.64,.162],[x,3.938,.751],.15,.124,beam)
    }
  }
  const pipe=g.at(-w/2+.404,0,-depth-.35)
  pipe.detail(1).post(0,.265,0,.083,3.824,0x546072,7)
  pipe.detail(1).rod([0,.311,0],[0,.172,-.161],.082,0x546072)
  for(const y of [.518,1.82,3.27])pipe.detail(2).post(0,y,0,.092,.079,C.edge,7)
  pipe.detail(2).flat(0,.137,-.265,.385,.326,C.dark)
  for(let i=-2;i<=2;i++)pipe.detail(3).flat(i*.067,.141,-.26,.022,.31,C.shade)
  if(two){
    g.block(0,4.152,0,w-.653,4.054,d-.602,wall,K.plaster,'wall','wood')
    for(let i=0;i<4;i++){
      const len=i%2?d-.602:w-.653,ext=i%2?w-.653:d-.602
      const u=g.at(0,0,0,half*i).at(0,upper,ext/2)
      const count=max(2,Math.round(len/3.42))
      for(let j=0;j<count;j++)sash(u.at((j+.5-count/2)*len/count),len/count,3.537,j+kind,true)
      u.box(0,3.426,.115,len+.416,.247,.576,beam,K.wood)
      const a=len/2,b=a+1.452
      shopCanopy(u,a,b)
      u.quad([-a,.38,0],[-b,-.066,1.433],[b,-.066,1.433],[a,.38,0],slate.tile,K.roof,[[0,0],[0,3],[b*6.68,3],[a*6.68,0]])
      u.box(0,-.191,1.433,b*2,.179,.16,slate.ridge)
      u.box(0,-.244,1.429,b*2,.078,.187,joint)
      u.detail(1).beam([a,.412,0],[b,.015,1.433],.156,.128,slate.edge)
    }
  }
  const rotated=d>w
  roof(g.at(0,0,0,rotated?half:0),0,eave,0,max(w,d)+3.345,min(w,d)+3.197,two?3.68:2.99,slate,.731,.83)
}

export function stall(city:City,g:Build,books=false){
  g.block(0,0,0,3.31,.162,2.057,C.brown,K.wood,'platform','wood')
  g.block(0,.147,-.827,3.208,2.36,.242,joint,K.wood,'wall','wood')
  g.block(0,.156,.599,3.15,.832,.655,wall,K.wood,'prop','wood')
  g.box(0,.974,.576,3.327,.111,.834,C.wood,K.wood)
  for(const s of sides){
    g.post(s*1.473,.134,.916,.081,2.59,beam,8)
    g.disc(s*1.473,.143,.916,.088,2.57)
    g.box(s*.704,.287,.952,1.264,.539,.068,joint,K.wood)
    lantern(city,g,1.455*s,2.634,1.288,.187,0xffbe58)
  }
  const cloth=books?0x2b8a82:0xca4735
  boothBack(g.at(0,.165,-.949,PI),3.182,2.314,books?0x296768:0x994237)
  canopyYoke(g,false)
  awning(g.at(0,2.97,.26),3.564,cloth)
  g.quad([-1.782,2.97,.26],[1.782,2.97,.26],[1.782,2.717,-1.208],[-1.782,2.717,-1.208],cloth,K.cloth)
  g.box(0,2.55,0,3.453,.144,2.29,timberColor,K.wood)
  g.collider(0,2.547,.051,3.451,.362,2.274,'roof','wood')
  if(books){
    bookshelf(g.at(0,.162,-.705),2.776)
    brushpot(g.at(.823,1.085,.608))
    brushpot(g.at(-.874,1.085,.521))
  }else{
    for(let j=-1;j<=1;j++)tray(g.at(j*.847,1.086,.566),j!==0)
    for(let i=-3;i<=3;i++)g.detail(2).post(.39*i,.163,-.396,.166,1.38,0xdf9d64,8)
    city.effect('steam',g.p(.842,1.318,.55),.33,4)
  }
}
const timberColor=0x573238
