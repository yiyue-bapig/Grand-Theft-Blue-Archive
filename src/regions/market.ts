import type { City } from '../city'
import { Build,K } from '../geometry'
import { PI,half,max,min,cos,sin } from '../math'
import { C,bench,festiveLine,ladder,lantern,lamp,railing,sides,stairRails,lotusMark } from '../craft'
import { roof,street,column } from '../roofs'
import { flowerbed,tree,shrub,bamboo,rock } from '../flora'
import { restaurant } from './marketInn'
import { counter,crate,parasol,teaTable } from './marketFood'
import { awning,boards,gutter,house,pennants,plaque,stall } from './marketHouses'
import { marketSystems } from './marketUtilities'
import { arcadeFlags,streetCart } from './marketProcession'

const deck=5.4

// A cart, stock boxes, a pair of awnings and a drying shelf all have usable
// landing surfaces. The rail above has a corresponding opening.
function shortcut(city:City,g:Build){
  const f=g.at(-60.1,0,-78.2)
  // Front edge to rear edge, with no small gaps at the joins.
  crate(f.at(0,0,6.602),2.041,.764,1.415)
  f.collider(0,0,5.25,3.417,1.441,1.313,'prop','wood')
  f.box(0,.49,5.25,3.417,.951,1.313,0xb36b39,K.wood)
  streetCart(f)
  f.box(0,1.441,5.25,3.517,.131,1.341,C.cedar,K.wood)
  for(let i=-3;i<=3;i++){
    const x=i*.477
    f.detail(2).box(x,.451,5.916,.076,.846,.057,0x6e3824,K.wood)
  }
  f.collider(0,1.441,5.25,3.517,.131,1.341,'prop','wood').camera=false
  for(const s of sides){
    crate(f.at(1.335*s,0,6.391),.579,.671,.968,0xcb874a)
    f.box(1.534*s,1.586,5.199,.084,.44,1.27,C.brown,K.wood)
    f.box(1.534*s,1.643,5.205,.106,.089,1.36,C.gold)
    f.box(1.893*s,0,4.265,.142,2.555,.153,0x783d29,K.wood)
    f.collider(1.893*s,0,4.265,.161,2.512,.159,'prop','wood').camera=false
    f.box(2.185*s,0,2.396,.195,3.521,.194,0x783d29,K.wood)
    f.collider(2.185*s,0,2.396,.211,3.52,.202,'prop','wood').camera=false
    lantern(city,f,1.904*s,3.446,2.678,.237)
  }
  awning(f.at(0,2.739,2.969),4.291,1.651,.317,0x22877c,9,true)
  awning(f.at(0,3.731,1.348),4.865,1.698,.339,0xc6472e,9)
  f.block(0,4.305,.679,5.262,.245,1.394,C.cedar,K.wood,'platform','wood')
  for(let i=0;i<5;i++)f.detail(1).box(0,4.548,.139+i*.27,5.287,.022,.245,0xe39b57,K.wood)
  for(const s of sides)f.beam([s*2.113,3.053,0],[s*2.113,4.32,1.279],.134,.162,C.brown,K.wood)
  city.mark('西市棚架',f.p(0,.769,6.59),'攀爬')
}

// The balcony wraps around the corner house. From the bench one can watch
// the cars under the rail and look out across the lake to the bridge.
function balcony(city:City,g:Build){
  const t=g.at(0,deck,0)
  t.block(-67.659,-.427,-75.981,3.682,.427,4.438,0xb06a41,K.wood,'platform','wood')
  t.block(-72.785,-.427,-72.236,13.934,.427,3.052,0xa7673e,K.wood,'platform','wood')
  for(const [x,z,w,d] of [[-72.785,-70.747,13.954,.339],[-65.868,-74.428,.337,7.48],[-79.697,-72.236,.243,3.051]]){
    t.box(x,-.667,z,w,.359,d,C.deep,K.wood)
    t.box(x,-.372,z,w+.061,.055,d+.061,C.gold)
    t.box(x,-.689,z,w+.072,.083,d+.072,C.jade)
  }
  railing(t,[-79.632,-70.833],[-65.94,-70.833],0,'red')
  railing(t,[-65.94,-70.833],[-65.94,-78.337],0,'red')
  railing(t,[-79.632,-70.833],[-79.632,-73.596],0,'red')
  for(let i=0;i<10;i++)t.detail(1).flat(-72.785,.013,-70.864-i*.304,13.86,.285,i%2?0xb9794b:0xc08050,K.wood)
  for(let i=0;i<14;i++)t.detail(1).flat(-67.659,.013,-73.937-i*.313,3.617,.289,i%2?0xc08050:0xb9794b,K.wood)
  for(const x of [-79.413,-70.051,-66.027])column(g,x,-70.891,4.686,.183,C.red,C.gold,.9)
  bench(city,t,-74.591,-73.175,0,2.742,false,0xb06b39)
  const f=g.at(-74.664,0,-73.529)
  awning(f.at(0,3.688,.289),8.738,1.826,.657,0xad3026,11)
  pennants(f.at(0,2.813,2.116),8.671,11,.494,0xac2c29)
  counter(city,f.at(0,0,1.321),5.926,'candy',0xb43c2d)
  f.box(0,4.105,2.578,5.438,.484,.291,0x8f2e26,K.wood)
  plaque(f.at(0,3.529,2.867),boards.bakery,4.188,1.042)
  for(const j of sides){
    lantern(city,f,j*3.741,4.661,2.543,.381)
    f.box(j*3.471,0,1.812,.135,2.973,.134,C.brown,K.wood)
    f.collider(j*3.471,0,1.812,.14,2.973,.143,'prop','wood').camera=false
  }
}

function gallery(city:City,g:Build){
  // Both ends are intentionally open. The eastern edge is flush with the
  // gate's gallery. The staircase faces the interior market street.
  const x0=-69.5,x1=-24,w=x1-x0,mid=(x0+x1)/2
  const top=g.at(0,deck,-80)
  top.block(mid,-.491,0,w,.491,3.6,0xa7613b,K.wood,'platform','wood')
  for(let i=0;i<12;i++)top.detail(1).box(mid,.001,1.649-i*.3,w,.019,.282,i%3===1?0xbc7c4b:0xcb8753,K.wood)
  for(const s of sides){
    const z=1.663*s
    top.box(mid,-.789,z,w,.521,.372,C.deep,K.wood)
    top.box(mid,-.492,z,w,.127,.411,0xd46c3f,K.wood)
    top.box(mid,-.338,z,w,.056,.427,C.gold,K.gold)
    top.box(mid,-.831,z,w,.078,.417,C.jade)
    const gaps=s>0?[[-65.94,-62.506],[-57.694,-34.424],[-32.976,x1]]:[[x0,-47.843],[-44.557,x1]]
    // The distant gallery omits the individual boards. Anchor the posts
    // to its structural deck so their feet never hang above a plank seam.
    for(const [a,b]of gaps)railing(top,[a,z],[b,z],-.002,'red')
    for(const x of [-67.34,-60.1,-52.826,-48.157,-44.286,-37.72,-31.293,-25.57]){
      if(s>0&&x===-60.1)continue
      column(g,x,z-80,4.512,.194,C.red,C.gold,.951)
      if(s<0&&x===-60.1)continue
      if(x!==-48.157&&x!==-44.286)lantern(city,g,x+.827,4.615,z-80,.304)
    }
  }
  for(let j=0;j<21;j++)top.detail(2).box(x0+1.24+j*2.108,-.614,0,.162,.152,3.672,0x733329,K.wood)
  const dz=9.71,sw=3.096
  const stairs=g.at(-46.2,0,-81.8-dz/2,PI)
  stairs.incline(0,0,0,sw,deck,dz,0x777578,K.tileDark,'metal',30)
  stairRails(stairs,sw,dz,deck,'red',9)
  for(const s of sides){
    const rail=stairs.collider((sw/2-.044)*s,.003,0,.164,deck+.963,dz,'rail','wood')
    rail.cap=(x,z)=>deck*min(1,max(0,.5-stairs.local(x,z)[1]/dz))+.97
    rail.camera=false
    for(let i=0;i<6;i++){
      const z=dz*(.5-(i+.77)/6)
      stairs.box(s*(sw/2-.018),0,z,.159,(i+.737)*deck/6,.208,0x444652)
    }
  }
  for(const [x,len]of [[-54.021,8.348],[-31.61,8.683]]){
    const f=top.at(x,0,0)
    for(const j of sides){
      for(const s of sides)column(f,s*len*.439,j*1.478,3.769,.156,C.red,C.gold,.67)
      f.box(0,3.422,1.454*j,len,.321,.219,0x922a2a,K.wood)
      f.box(0,3.645,1.482*j,len,.073,.297,0xe0a34d,K.gold)
    }
    roof(f,0,3.966,0,len+1.085,5.616,1.912,street,.688,.73)
    for(const s of sides)lantern(city,f,s*len*.357,3.391,1.46,.265)
  }
  // A framed entrance on the axis of the crosswalk. The middle remains clear.
  const portal=top.at(-41,0,1.923)
  portal.box(0,-1.466,-.16,6.404,1.004,.321,0x7b252a,K.wood)
  plaque(portal.at(0,-1.658,.093),boards.market,4.609,1.249)
  for(const s of sides){
    lantern(city,portal,s*2.707,-.484,.453,.429)
    portal.box(2.706*s,-.533,.261,.089,.11,.859,C.brown)
    portal.beam([2.863*s,-2.367,-.141],[1.752*s,-1.436,-.141],.194,.184,C.red,K.wood)
  }
  bench(city,top,-53.201,-1.133,0,2.694,false,C.wood)
  bench(city,g,-65.131,-78.767,0,2.321,true,C.brown)
  ladder(city,g,-33.7,deck,-78.183,0,deck,false)
  city.mark('二层长廊',[-50.723,deck,-80],'楼梯')
  arcadeFlags(g)
  shortcut(city,g)
  balcony(city,g)
}

function buildings(city:City,g:Build){
  restaurant(city,g.at(-71.5,0,-120.15))
  // Back alley, with a three-storey corner tower breaking up the roofline.
  house(city,g.at(-91.63,0,-140.368),{trade:'reed',w:16.63,d:10.348,h:4.436,paint:0xb8362f,variant:2,compact:true})
  house(city,g.at(-73.47,0,-141.205,half),{trade:'bell',w:10.809,d:10.115,floors:3,h:5.34,paint:0xc7372d,variant:3})
  house(city,g.at(-56.642,0,-139.557),{trade:'mart',w:11.544,d:10.053,paint:0xd4452e,variant:1,compact:true})
  house(city,g.at(-104.704,0,-122.6,-half),{trade:'salon',w:14.873,d:8.91,board:boards.tea,variant:2,h:4.325})
  house(city,g.at(-91.208,0,-120.656),{trade:'osmanthus',w:10.977,d:11.13,board:boards.sugar,kind:'candy',paint:0xb9312f,variant:2})
  house(city,g.at(-53.51,0,-115.871),{trade:'cakes',w:12.684,d:8.164,h:5.257,board:boards.bakery,kind:'bao',variant:3,floors:1,compact:true})
  house(city,g.at(-31.999,0,-115.783),{trade:'scale',w:8.648,d:7.578,board:boards.tea,kind:'tea',variant:1,paint:0xc3382e,h:4.914})
  // South side. Two building wings and a covered walk leave several views
  // from the street to the lotus pond, the ceremonial gate and the west hills.
  house(city,g.at(-74.599,0,-79.885,half),{trade:'dough',w:12.445,d:10.182,board:boards.bakery,variant:1,h:5.01})
  house(city,g.at(-74.742,0,-94.269,PI),{trade:'buns',w:10.435,d:10.841,board:boards.dumpling,kind:'bao',cover:0xb73028,compact:true,h:4.974})
  house(city,g.at(-57.776,0,-95.504,PI),{trade:'kettle',w:13.813,d:8.834,board:boards.tea,kind:'tea',variant:2,h:4.81})
  house(city,g.at(-32.135,0,-96.017,-half),{trade:'fruit',w:15.547,d:8.173,board:boards.fresh,kind:'fruit',floors:1,variant:3,cover:0x347e5f,h:5.186})
  house(city,g.at(-94.721,0,-81.262,.139),{trade:'sweets',w:10.856,d:7.965,board:boards.sugar,variant:1,h:4.65,floors:1,compact:true})
}

function lanes(city:City,g:Build){
  // The broad east-west street narrows where the two service alleys meet it.
  g.flat(-69.671,.016,-106.614,83.849,6.827,0xc1c2bb,K.paving)
  g.flat(-41,.014,-88.601,4.802,36.615,0xcac8bc,K.paving)
  g.flat(-82.827,.015,-101.139,3.511,57.94,0xc1bdb7,K.paving)
  for(const s of sides){
    g.flat(-69.671,.023,-106.614+3.323*s,83.849,.157,0xa79a94,K.tile)
    g.flat(-69.671,.024,-106.614+3.157*s,83.849,.058,0xf2e1b9,K.tile)
    g.flat(-41+s*2.206,.021,-86.934,.161,33.699,0xac9284,K.tile)
  }
  gutter(g,[-110,-112.069],[-65.456,-112.069])
  gutter(g,[-81.118,-129.961],[-81.118,-72.711])
  gutter(g,[-108.826,-131.923],[-51.977,-131.923])
  gutter(g,[-63.931,-102.011],[-50.31,-102.011])
  gutter(g,[-67.411,-100.412],[-67.411,-83.856])
  gutter(g,[-48.813,-102.471],[-48.813,-83.552])
  for(const [x,z,r] of [[-41,-106.6,1.974],[-82.74,-106.6,1.756],[-41,-73.647,1.673]]){
    lotusMark(g,x,.031,z,r,0xa67b5a,0xf4d5a6)
  }
  // The wires are tied at the beams on the upper floors. The two near the
  // bell loft are higher and use larger lamps so they read on the skyline.
  festiveLine(city,g,[-92.802,8.395,-114.519],[-75.916,7.792,-100.214],1.194,2.31,.329)
  festiveLine(city,g,[-77.295,8.673,-113.846],[-74.523,7.978,-100.204],1.169,2.175,.312)
  festiveLine(city,g,[-54.213,4.986,-111.27],[-55.761,7.896,-100.674],1.104,1.89,.234)
  festiveLine(city,g,[-35.469,7.623,-111.726],[-34.81,4.87,-103.812],1.038,1.982,.275)
  festiveLine(city,g,[-50.317,8.929,-78.515],[-35.423,8.937,-78.515],1.022,1.889,.25)
  festiveLine(city,g,[-77.551,14.125,-141.436],[-96.631,8.997,-140.332],1.442,2.49,.32)
  festiveLine(city,g,[-69.261,14.362,-140.73],[-54.736,8.892,-139.365],1.581,2.592,.324)
  // Walk through the street at any time of day. Routes avoid the noodle
  // house doors because they can be closed independently.
  city.walk([[-108.3,-107.323],[-85.57,-107.43],[-72.17,-108.263],[-61.92,-106.537],[-42.935,-106.511],[-27.24,-107.145]],4)
  city.walk([[-82.78,-71.255],[-82.27,-92.617],[-83.731,-106.625],[-82.786,-121.11],[-82.734,-130.974],[-64.535,-130.974]],2)
  city.walk([[-41.619,-71.309],[-41.295,-85.645],[-42.016,-102.182],[-40.223,-107.2],[-52.568,-108.21]],2)
  city.walk([[-66.184,-79.619],[-48.807,-79.742],[-37.062,-79.628],[-26.161,-79.648]],1,false,deck+.016)
  for(const [x,z] of [[-100.482,-102.461],[-80.103,-114.535],[-63.105,-127.981],[-40.795,-111.462],[-51.963,-89.887],[-86.854,-90.528]]){
    city.item(x<-75?'basket':'box',[x,.029,z])
  }
}

function courts(city:City,g:Build){
  // Western produce court and a quieter tea terrace on the road.
  stall(city,g.at(-105.898,0,-98.023,half+.107),4.359,'fruit',boards.fresh,0x3a8d70)
  stall(city,g.at(-105.328,0,-92.141,half+.078),4.051,'bao',boards.bao,0xcc4030)
  stall(city,g.at(-89.414,0,-97.411,-half-.159),4.642,'candy',boards.sugar,0xd45b27)
  stall(city,g.at(-32.467,0,-84.688,PI),4.713,'bao',boards.bao,0x287d78)
  stall(city,g.at(-54.51,0,-85.796,half-.622),4.259,'fruit',boards.fresh,0xcb382c)
  stall(city,g.at(-95.439,0,-73.539,.123),4.679,'tea',boards.tea,0xde6435)
  for(const [x,z,angle]of [[-98.287,-96.631,.55],[-100.336,-90.996,.74],[-51.528,-73.554,-.451],[-31.655,-73.704,.273]]){
    const f=g.at(x,0,z,angle)
    parasol(f,2.161)
    teaTable(city,f,true)
  }
  for(const [x,z,h]of [[-108.481,-138,7.63],[-101.91,-143.216,5.683],[-63.886,-133.921,6.542],[-93.732,-91.649,5.474],[-87.585,-77.234,5.477],[-64.613,-87.726,5.193],[-27.338,-109.927,5.742]]){
    const f=g.at(x,0,z)
    f.post(0,.016,0,1.314,.374,0xccb299,10,K.stone)
    f.post(0,.387,0,1.127,.034,0x64914c,10,K.lawn)
    f.disc(0,0,0,1.282,.413,'prop')
    for(let i=0;i<4;i++)shrub(f,.677*sin(i*half),.357,.677*cos(i*half),.491,.491)
    tree(g,x,.31,z,h,'green')
  }
  bench(city,g,-91.226,-91.183,half,2.616)
  bench(city,g,-106.06,-137.261,half,2.939)
  bench(city,g,-65.554,-87.718,-half,2.216)
  bench(city,g,-56.268,-124.603,PI,3.1)
  bench(city,g,-29.103,-78.734,0,2.382)
  for(const [x,z,w,d]of [[-53.568,-123.277,8.987,1.488],[-66.741,-72.721,2.564,1.619],[-86.971,-83.173,1.293,4.484],[-109.717,-102.334,1.658,4.051],[-28.043,-73.643,1.273,4.761],[-37.643,-74.356,1.384,4.382]]){
    flowerbed(g,x,0,z,w,d,0xb99886,[0xff964f,0xffde5c,0xfffbec])
  }
  bamboo(g,-53.131,0,-122.899,4.415,5)
  rock(g,-55.012,0,-123.224,.864,1.234,.786,0x788688,true)
  for(const [x,z]of [[-61.422,-111.812],[-94.527,-103.929],[-44.437,-73.693],[-29.461,-89.414],[-90.535,-73.66],[-66.21,-132.283],[-102.987,-88.651]])lamp(city,g,x,z,'classic')
  city.effect('leaves',[-65.277,4.55,-87.147],2.685,10)
  city.effect('leaves',[-93.728,4.873,-91.056],3.103,11)
}

export function populate(city:City){
  const g=city.g
  buildings(city,g)
  gallery(city,g)
  lanes(city,g)
  courts(city,g)
  marketSystems(city,g)
  city.spot(3,[-59.781,.035,-105.398],-2.235)
  city.frame('西市长街',[-61,2.12,-102.82],[-71.91,5.797,-114.02],63)
  city.frame('鱼跃面馆',[-76,1.728,-116.034],[-69.22,2.15,-121.817],66)
  city.frame('二楼檐廊',[-60.797,7.162,-80.043],[-30.439,6.457,-75.611],53)
}
