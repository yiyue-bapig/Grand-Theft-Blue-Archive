import { Build,K,strip,along } from './geometry'
import {City} from './city'
import { C,plankBridge,railing,landing,ladder,sides,lamp } from './craft'
import { hypot,sat,half,PI,max,mix,type XZ,type Pt } from './math'
import type { Substance } from './space'
import { nearCrossing,shoulders,streetHardware } from './road-inlays'
import { quayFace } from './quay-faces'
import { timberwork } from './abutments'

export const mainland:XZ[]=[
  [-137,-138],[-123,-152],[-116,-154],[-97,-154],[-68,-158],[-20,-159],[-12,-169],[81,-169],
  [98,-161],[106,-144],[106,-78],[109,-71],[109,-56],[96,-50],[60,-50],[56,-54],[10,-54],
  // Share the north court's full straight edge. If this bend starts at
  // x=-40 the tyres fall into a triangular gap between the two foundations.
  [-10,-54],[-60,-54],[-75,-56],[-111,-59],[-137,-100]
]
export const gardenNW:XZ[]=[[-70,-49],[-60,-54],[-13,-54],[-13,-30],[-29,-14],[-66,-14],[-72,-22]]
export const gardenNE:XZ[]=[[13,-55],[52,-55],[53,-32],[35,-15],[22,-18],[13,-30]]
export const gardenSW:XZ[]=[[-57,22],[-49,14],[-30,14],[-14,29],[-14,58],[-23,70],[-44,70],[-57,56]]
export const gardenSE:XZ[]=[[14,29],[29,15],[42,15],[51,23],[51,46],[31,66],[14,66]]
export const southQuay:XZ[]=[
 [-156,-36],[-141,-48],[-125,-51],[-100,-52],[-95,-54],[-77,-54],[-77,63],[-87,73],
 [-106,73],[-112,69],[-122,73],[-154,54],[-158,44],[-158,23],[-181,23],[-181,9],[-158,9]
]
export const westHill:XZ[]=[
 [-226,-63],[-209,-88],[-198,-135],[-167,-171],[-114,-191],[-88,-199],[-86,-171],
 [-92,-157],[-111,-153],[-135,-129],[-158,-87],[-178,-40],[-190,-37]
]
export const towerLand:XZ[]=[
 [121,-87],[134,-103],[188,-103],[213,-91],[222,-74],[222,37],[209,53],[199,66],[144,66],
 [129,49],[121,9],[121,-55]
]
export const wharf:XZ[]=[[95,63],[130,53],[148,65],[156,94],[143,118],[119,128],[97,114],[85,88]]
export const bambooIsle:XZ[]=[
 [-62,146],[-49,119],[-32,101],[8,99],[48,89],[70,86],[86,98],[101,131],
 [97,144],[79,164],[3,173],[-33,169],[-55,159]
]
export const tearoomLand:XZ[]=[[-138,94],[-131,87],[-104,87],[-92,98],[-92,119],[-104,130],[-135,130],[-142,123]]
export const westLoop:XZ[]=[
 [-86,-64],[-111,-69],[-121,-88],[-121,-135],[-105,-156],[-105,-176],[-120,-179],
 [-157,-163],[-183,-138],[-196,-106],[-200,-82],[-190,-64],[-149,-23],[-146,3],
 [-139,12],[-96,12],[-86,6],[-86,-64]
].slice(0,-1) as XZ[]
export const mainRoad:XZ[]=[[-95,-64],[-53,-64],[17,-64],[64,-64],[92,-64],[125,-64],[133,-64]]
export const towerLoop:XZ[]=[
 [133,-64],[136,-76],[149,-82],[187,-82],[202,-75],[207,-62],[207,28],
 [199,44],[152,44],[138,38],[133,14],[133,-37]
]

function edging(g:Build,path:XZ[],y:number,width:number,depth:number,col:number,k=0){
  along(path,(a,b)=>{
    const [s,len]=g.span(a,b,y)
    s.box(0,-depth,0,len+.037,depth,width,col,k)
  })
}
export function shoreline(g:Build,poly:XZ[],top=0,col=0xdedfdc,foundation=0x8a96a7,kind:number=K.tile,surface:Substance='paving',natural=false){
  g.slab(poly,-6.2,top,col,kind,surface,'ground',foundation,natural?K.stone:K.brick)
  if(!natural)quayFace(g,poly,top,kind===K.tileDark)
}

// Inset the actual quay polygon. Intersect adjacent offset lines at corners
// so no straight rail can cut across an inlet. The local +Z of each span
// points onto dry land for these clockwise map outlines.
export function quayInset(poly:XZ[],clearance:number){
  const n=poly.length
  const normals=poly.map(([x,z],i):XZ=>{
    const [u,v]=poly[(i+1)%n],d=hypot(u-x,v-z)
    return [(z-v)/d,(u-x)/d]
  })
  return poly.map(([x,z],i):XZ=>{
    const [a,b]=normals[(i+n-1)%n],[c,d]=normals[i]
    const scale=clearance/max(.2,1+a*c+b*d)
    return [x+scale*(a+c),z+scale*(b+d)]
  })
}
// Clip only along each edge's longer axis. Openings for ladders, landing
// stairs and bridges keep their surveyed coordinates even on sloping banks.
type Run=[edge:number,from?:number,to?:number]
export function bankRails(g:Build,poly:XZ[],top:number,style:'marble'|'dark'|'wood',runs:Run[]){
  const path=quayInset(poly,.33)
  const spans=runs.map(([i,from,to]):[XZ,XZ]=>{
    const a=path[i],b=path[(i+1)%path.length]
    const axis=Math.abs(a[0]-b[0])>Math.abs(a[1]-b[1])?0:1
    const at=(station:number):XZ=>{
      const t=sat((station-a[axis])/(b[axis]-a[axis]))
      return [mix(a[0],b[0],t),mix(a[1],b[1],t)]
    }
    return [from===undefined?a:at(from),to===undefined?b:at(to)]
  })
  for(const [i,[a,b]] of spans.entries()){
    const shared=b===spans[(i+1)%spans.length][0]
    railing(g,a,b,top-.002,style,false,shared)
  }
}
function woodBanks(g:Build,p:XZ[],top:number){
  g.slab(p,-.46,top,0xbb8355,K.wood,'wood','ground',0x5c3e34,K.wood)
  edging(g,p,top+.03,.25,.24,C.wood,K.wood)
  edging(g,p,top-.31,.4,.42,C.bark,K.wood)
  along(p,(a,b)=>{
    const [d,len]=g.span(a,b)
    const n=Math.ceil(len/4.85)
    for(let i=0;i<n;i++){
      const x=i*len/n-len/2
      const u=d.xz(x,0)[0]
      if((Math.abs(d.z-130)<.15&&Math.abs(u+126)<2.47)||(Math.abs(d.z-87)<.15&&(Math.abs(u+108)<2.02||Math.abs(u+119)<3.85)))continue
      d.post(x,-5,0,.275,5.23,C.brown,8,K.wood)
      d.disc(x,-5,0,.26,5.29)
      d.post(x,.22,0,.28,.07,C.wood,8,K.wood)
      d.detail(1).post(x,-2.76,0,.287,.224,C.dark,8,K.wood)
    }
  })
  const lower=g.collider(-117,-6,109,37,5.39,33,'ground','wood')
  lower.noClimb=true
}

function timberBridge(g:Build,a:XZ,b:XZ,width:number,y=0,traffic=false){
  plankBridge(g,a,b,width,y,'wood',traffic)
  timberwork(g,a,b,width,y,traffic)
}

// A smooth low mound with the same analytic profile on the collision side.
export function hill(g:Build,x:number,z:number,rx:number,rz:number,h:number,c:number,y=0){
  const nx=max(10,Math.ceil(rx*.69)),nz=max(10,Math.ceil(rz*.69))
  const height=(u:number,v:number)=>{
    const a=(u-x)/rx,b=(v-z)/rz
    return y+h*sat(1-a*a-b*b)**1.75
  }
  const grid=(i:number,j:number):Pt=>{
    const u=x-rx+2*i*rx/nx,v=z-rz+2*j*rz/nz
    return [u,height(u,v),v]
  }
  const normal=(p:Pt):Pt=>{
    const a=height(p[0]-.12,p[2])-height(p[0]+.12,p[2]),b=height(p[0],p[2]-.12)-height(p[0],p[2]+.12)
    const l=hypot(a,.24,b)
    return [a/l,.24/l,b/l]
  }
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
    const p=[grid(i,j),grid(i,j+1),grid(i+1,j+1),grid(i+1,j)]
    if(p.every(v=>v[1]<=y+.009))continue
    g.quad(p[0],p[1],p[2],p[3],c,K.lawn,p.map(v=>[v[0],v[2]]),p.map(normal))
  }
  const b=g.collider(x,y-.05,z,rx*2,h+.05,rz*2,'ground','grass')
  b.cap=(u,v)=>g.y+height(...g.local(u,v))
  return height
}
export function terrain(city:City){
  const g=city.g
  shoreline(g,mainland,0,0xdddcd4)
  shoreline(g,southQuay,0,0xd6d5d0,0x83909a)
  shoreline(g,towerLand,0,0x626778,0x44495e,K.tileDark)
  shoreline(g,wharf,.07,0xcecfd6,0x738091)
  shoreline(g,westHill,-.021,0x91c45e,0x68817c,K.lawn,'grass',true)
  shoreline(g,bambooIsle,.10,0x5d9c67,0x657982,K.lawn,'grass',true)
  woodBanks(g,tearoomLand,0)
  timberBridge(g,[-119,66],[-119,88],7.6)
  // Links laid directly into the two shorelines.
  g.block(-85.5,-.58,-55.15,17,.55,10,C.shade,K.plain,'ground','paving')
  g.block(-108,-.81,-154,18,.76,13,0x6f8182,K.plain,'ground','paving')
  g.block(114,-.715,-64,24,.68,16,C.edge,K.plain,'ground','paving')
  for(const s of sides){
    railing(g,[104,-64+s*7.62],[122,-64+s*7.62],-.036,'marble')
    g.box(114,-.83,-64+s*7.55,19,.42,.48,0xabb1bc)
    lamp(city,g,105,-64+s*6.59)
  }
  g.slab([[-166,-27],[-154,-37],[-143,-23],[-151,-14],[-162,-18]],-5,-.045,0xbfbdb7,K.paving,'paving','ground',0x868d9a,K.brick)
  timberBridge(g,[-183,-57],[-155,-29],11.2,.116,true)
  // A second short connection to the south end of the tower district.
  g.block(138,-.58,63,14,.55,15,0xa3a7b2,K.paving,'ground','paving')
  city.road('西岸环线',westLoop,8.1,true,'asphalt',3)
  city.road('山海大道',mainRoad,8.6,false,'stone',1)
  city.road('六和阁外环',towerLoop,8.25,true,'asphalt',3)
  const paint=g.detail(1)
  // Each junction has one running surface per road, with independent edge lines.
  for(const [idx,road]of city.roads.entries()){
    const y=.055+idx*.012
    const {width,points,loop}=road
    const shoulder=strip(g,points,width+1.64,y-.025,idx===2?0x9599a7:0xbfbdb7,K.tileDark,loop)
    strip(g,points,width+.30,y-.014,0xf2e8d4,K.plain,loop)
    const rim=strip(g,points,width,y+.009,idx===1?0x919299:idx===2?0x454e62:0x676e7a,idx===1?K.tileDark:K.road,loop)
    for(const side of [rim.left,rim.right]){
      const inset=side.map(([x,z],i):XZ=>[mix(x,points[i][0],.63/width),mix(z,points[i][1],.63/width)])
      strip(g,inset,.09,y+.023,0xf5e7cb,K.line,loop)
    }
    shoulders(g,road,idx,y,rim,shoulder)
    let start=0
    along(points,(a,b)=>{
      const [d,l]=paint.span(a,b,y)
      const bed=d.collider(0,-.09,0,l+.23,.104,width+.42,'ground','road')
      bed.solid=false
      for(let x=start;x<l;x+=5.7){
        if(idx!==1&&!nearCrossing(idx,...d.xz(x-l*.5,0)))d.flat(x-l*.5,.024,0,1.98,.109,0xf4dba7,K.line)
      }
      start=((start-l)%5.7+5.7)%5.7
    },loop)
  }
  streetHardware(g)
  // Two open beaches and several staircases around the lake.
  landing(city,g,-77,31,half,4.5)
  landing(city,g,106,-99,half,5.4)
  landing(city,g,121,-39,-half,4.4)
  landing(city,g,-126,130,0,4.8)
  landing(city,g,-108,87,PI,3.8)
  landing(city,g,-181,15,-half,5.8)
  ladder(city,g,-77,0,49,half)
  ladder(city,g,-92,0,116,half)
  ladder(city,g,121,0,-19,-half)
  ladder(city,g,-126,0,-82.65,-1.006)
  ladder(city,g,104,.07,118.455,-.567)
  ladder(city,g,-42.5,.04,70)
  ladder(city,g,222,0,-15,half)
  // Actual driving seats, parked clear of both through lanes.
  city.park('mini',-8.2,-59,half,0x74c4c0)
  city.park('sedan',8.5,-58.46,-half,0xfae9c8)
  city.park('mini',-91.57,-17,PI,0xf0787b)
  city.park('sedan',-104,17,half,0x488dba)
  city.park('mini',-115.04,-112,0,0xffc763)
  city.park('sedan',148,32.2,PI,0x253b52)
  city.park('mini',183,37.4,-half,0xed6540)
  city.park('mini',87.1,-58.4,half,0x6c97e6)
  city.park('sedan',-199.79,-108,.4,0xd8e5fb)
  city.park('mini',-121.8,62,PI,0xffad4d)
  for(const car of city.parking){
    const d=g.at(car.pos.x,car.pos.z===62?.075:.127,car.pos.z,car.yaw).detail(1)
    for(const s of sides)d.flat(s*1.29,0,0,.061,5.25,0xf7f3df)
    d.flat(0,0,-2.61,2.63,.075,0xf7f3df)
  }
}
