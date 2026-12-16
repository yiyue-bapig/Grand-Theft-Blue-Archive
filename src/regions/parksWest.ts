import type { City } from '../city'
import { K, along } from '../geometry'
import { C, bench, ladder, lamp, lotusMark, sides } from '../craft'
import { westHill } from '../ground'
import { rock, tree, shrub } from '../flora'
import { PI, TAU, half, atan2, cos, sin, hypot, max, min, mix, sat, smooth, tint, blend, random, corners, ring, chaikin, type XZ, type Pt } from '../math'
import { crag, distTo, stair, terrace, within } from './parksRelief'
import { lookout, watchX, watchY, watchZ } from './parksHalls'
import { station, stationX, stationZ } from './parksWeather'
import { boulder } from './parksStone'
import { fern } from './parksLeaves'
import { marketSlope } from './parksSlope'
import { teaGarden } from './westTea'
import { gardenStone } from './westTeaTrail'
import { gardenRills, wayboard } from './westTeaPaths'

const soil=-.021
const crest=10.15
const westLandings:[number,number,number][]=[
  [-157.05,-88.74,atan2(42,23)],[-108.15,-192.8,atan2(-8,-26)],
  [-149.51,-177.6,atan2(-20,-53)],[-203.06,-113.38,atan2(-47,-11)],
  [-184,-38.5,atan2(3,12)]
]
const paths:XZ[][]=[
  [[-187.41,-109.56],[-182,-106],[-176,-107],[-171,-112],[-166,-112]],
  [[-166,-112],[-159,-121],[-158,-133],[-148,-143],[-133,-151],[-120,-155],[-111.3,-165]],
  [[-166,-112],[-165,-103],[-170,-93],[-175,-85],[-173,-76],[-175,-68],[-181,-64.3]],
  [[-164.6,-111.99],[-160.4,-114.8],[-156.58,-117.39],[-151.56,-122.23],[-151.32,-126.67],[-152.52,-131.19],[-157.56,-131.38]]
].map(p=>chaikin(p as XZ[],2))

// Sample the rolling hillside once. Rendering and movement use the same
// diagonal through each grid cell, including the relatively steep shore.
function meadow(city:City){
  const g=city.g,road=city.roads[0].points
  const x0=-198,z0=-180,nx=95,nz=125,stride=nz+1
  const ys=new Float32Array((nx+1)*stride)
  const colors:number[]=[],points:Pt[]=[],normals:Pt[]=[]
  const get=(i:number,j:number)=>ys[i*stride+j]
  const trail=(x:number,z:number)=>min(...paths.map(p=>distTo(x,z,p,false)))
  for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
    const x=x0+i,z=z0+j,nd=i*stride+j
    const shore=within(x,z,westHill)?distTo(x,z,westHill):0
    const space=shore?distTo(x,z,road):0
    const rise=smooth(-194,-179,x)*smooth(-110,-129,x)*smooth(-176,-149,z)*smooth(-57,-79,z)
    const outline=rise*smooth(6.25,25,space)*smooth(1.84,13.5,shore)
    const hills=8.67+1.17*cos(x*.27+z*.086)+.72*sin(z*.35-x*.063)
    const shoulder=1-smooth(7.25,14.93,hypot(x+166,z+112))
    const weather=1-smooth(7.4,17.31,hypot(x-stationX,z-stationZ))
    const natural=mix(soil-.027+outline*hills,crest,max(shoulder,weather*smooth(6.83,13.21,space)))
    // Ease both ends of the western trail, with a constant middle grade that
    // both the walking controller and the pedestrian routes can follow.
    const t=sat((x+187.55)/16.38)
    const ease=t<.16?t*t/.32:t>.84?.84-(1-t)**2/.32:t-.08
    const trailHeight=mix(soil-.027,crest,ease/.84)
    const cut=smooth(4.19,1.11,distTo(x,z,paths[0],false))*smooth(5.39,6.12,space)
    const y=mix(natural,trailHeight,cut)
    ys[nd]=y;points[nd]=[x,y,z]
    const warmth=.377+.21*outline+.194*sin(x*.207+z*.071)+.147*cos(z*.19-x*.12)+.06*cos(x*1.34-z*.777)
    const color=blend(0x66934e,0xb8cd60,sat(warmth))
    const path=trail(x,z)
    const moss=blend(color,0x889647,.71*smooth(2.31,.93,path))
    const silt=blend(0xad9258,0xe1d594,.44+.213*cos(x*.57-z*.93)+.146*sin(x*.881+z))
    colors[nd]=y>soil?blend(moss,silt,.842*smooth(1.407,.226,path)):0x91c45e
  }
  for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
    const u=get(max(0,i-1),j)-get(min(nx,i+1),j)
    const v=get(i,max(0,j-1))-get(i,min(nz,j+1))
    const l=hypot(u,2,v)
    const pos=i*stride+j
    normals[pos]=[u/l,2/l,v/l]
    if(get(i,j)>.09){
      const bank=smooth(.977,2.157,hypot(u,v))
      const clay=blend(0x89724e,0x7c8654,.539+.277*sin(i*.629+j*.556))
      colors[pos]=blend(colors[pos],clay,.73*bank)
    }
  }
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
    const k=i*stride+j,ix=[k,k+1,k+1+stride,k+stride]
    if(ix.every(v=>ys[v]<=soil))continue
    g.quad(points[k],points[k+1],points[k+1+stride],points[k+stride],0x9bc465,K.lawn,undefined,
      ix.map(n=>normals[n]),ix.map(n=>colors[n]))
  }
  function floor(x:number,z:number){
    const u=x-x0,v=z-z0,i=Math.floor(u),j=Math.floor(v)
    if(i<0||i>=nx||j<0||j>=nz)return soil
    const dx=u-i,dz=v-j
    const a=get(i,j),c=get(i+1,j+1)
    return max(soil,dx>dz?a*(1-dx)+get(i+1,j)*(dx-dz)+c*dz:a*(1-dz)+get(i,j+1)*(dz-dx)+c*dx)
  }
  const body=g.collider(x0+nx*.5,soil-.11,z0+nz*.5,nx,12.4,nz,'ground','grass')
  // Exclude the lake and the road underpasses from the bounding rectangle.
  body.poly=westHill
  body.cap=floor
  // On an uphill jump an airborne capsule can brush the slope for a frame.
  // Resolve along the local gradient instead of pushing it to the map edge.
  body.separate=(x,z,r,out)=>{
    const dx=floor(x-.24,z)-floor(x+.24,z),dz=floor(x,z-.24)-floor(x,z+.24)
    const l=hypot(dx,dz)
    if(l<.0001)return false
    const k=min(.104,r*.55)/l
    out[0]=k*dx;out[1]=k*dz
    return true
  }
  const rnd=random(7229)
  for(const path of paths){
    let rest=0
    along(path,(a,b)=>{
      const [f,len]=g.span(a,b)
      for(;rest<len;rest+=.77+rnd()*.37){
        const [x,z]=f.xz(rest-len*.5,(rnd()-.5)*.53)
        if(hypot(x+166,z+112)<2.46||distTo(x,z,road)<5.73)continue
        const p:Pt=[x,floor(x,z)+.042,z]
        const rim=ring(rest-len*.5,0,.324+rnd()*.083,7,rnd(),.62+.32*rnd()).map(([u,v]):Pt=>{
          const [xx,zz]=f.xz(u,v)
          return [xx,floor(xx,zz)+.038,zz]
        })
        const c=blend(0xe2d3ae,0xb2b499,rnd())
        gardenStone(g,floor,p,rim,c)
      }
      rest-=len
    },false)
  }
  gardenRills(g,floor,paths,road)
  // Small groups of wildflowers above the shared grass cover.
  const mid=g.detail(1)
  for(let j=0;j<187;j++){
    const x=-198+rnd()*86,z=-171+rnd()*111,y=floor(x,z)
    if(y<.04||trail(x,z)<1.17||hypot(x+166,z+112)<4.13||hypot(x-stationX,z-stationZ)<7.37)continue
    const flower=[0xfff7dc,0xffc44e,0xf7f3d5,0xf0a371][Math.floor(rnd()*4)]
    for(let k=0;k<3;k++){
      const xx=x+2*(rnd()-.5),zz=z+2*(rnd()-.5),yy=floor(xx,zz)
      const h=.14+rnd()*.29
      mid.rod([xx,yy-.047,zz],[xx+.09,yy+h,zz],.014,0x759f3d,K.reeds,3)
      for(let i=0;i<5;i++){
        const a=i*TAU/5
        mid.tri([xx+.09,yy+h,zz],[xx+.09+.124*cos(a),yy+h+.033,zz+.124*sin(a)],
          [xx+.09+.123*cos(a+.96),yy+h+.066,zz+.123*sin(a+.96)],flower,K.leaves)
      }
    }
  }
  return floor
}

function watch(city:City){
  const g=city.g,base=g.at(watchX,0,watchZ,PI*.73)
  const footprint=corners(11.75,10.5,1.63).map(([x,z])=>base.xz(x,z-.44))
  const [sx,sz]=base.xz(0,4.81)
  terrace(g,footprint,soil,watchY,0x619659,true,[sx,sz])
  stair(city,sx,sz,soil,watchY,base.yaw,6.29,3.21)
  lookout(city)
  // A shorter scramble follows the exposed stone ribs beside the lanterns.
  for(const [x,z,top]of [[4.77,10.12,.64],[5.47,8.27,1.33],[6.24,6.29,2.08],[6.21,4.33,2.91],[6.69,2.12,3.42]]){
    const [u,v]=base.xz(x,z)
    crag(g,u,v,-.21,top,1.31,1.25,true)
  }
  const pillars=[
    [-211.6,-62.9,23.6,6.94,5.81,0],[-216.4,-66.6,13.9,5.67,5.76,6.7],
    [-213.84,-58.26,9.56,5.31,4.92,7.94],[-206.24,-57.28,6.11,3.26,3.27,6.3],
    [-207.78,-68.95,8.42,4.59,5.18,7.1],[-217.41,-71.6,4.72,4.41,4.56,5.26],
    [-214.95,-77.68,1.79,4.36,5.21,0],[-221.5,-63.61,2.32,4.19,4.57,5.6],
    [-193.19,-145.81,6.63,6.87,7.77,7.15],[-187.34,-152.78,5.72,6.61,6.51,0],
    [-182.75,-157.88,3.75,6.28,5.65,5.74],[-175.31,-163.21,2.63,5.92,4.21,0],
    [-98.4,-190.1,7.91,7.14,6.66,9.23],[-91.09,-190.46,11.42,7.17,7.64,0],
    [-85.25,-181.31,5.41,8.47,8.81,8.51],[-92.79,-174.53,3.12,4.37,6.51,0],
    [-73.6,-186.31,11.01,8.19,8.91,8.33],[-65.5,-183.35,25.93,7.24,7.29,0],
    [-62.1,-177.3,16.39,6.83,6.92,0],[-72.2,-175.81,7.79,7.37,7.49,9.49],
    [-80.29,-190.1,5.79,7.01,8.63,0],[-55.16,-188.91,6.81,5.72,6.15,10.36],
    [-56.64,-180.39,2.26,6.79,6.93,0],[-74,-169.42,3.1,8.16,5.65,0]
  ]
  const rand=random(99237)
  for(const [x,z,y,rx,rz,h]of pillars){
    crag(g,x,z,-5.39,y,rx,rz,!!h||x< -85,y>10?0x818b9c:0x738894)
    if(h)tree(g,x,y,z,h,'pine')
    // Detached fins and rough talus lean against the exposed parts of each
    // outcrop. Keep the path, bridge, safety rail and ladders clear.
    for(let j=0;j<8;j++){
      const a=(j+rand()*.73)*TAU/8
      const r=.769+.184*rand()
      const u=x+rx*r*cos(a),v=z+rz*r*sin(a)
      const scale=min(rx,rz)*(.119+rand()*.196)
      if(distTo(u,v,city.roads[0].points)<6.61+scale||westLandings.some(([x,z])=>hypot(x-u,z-v)<scale+2.8))continue
      if(hypot(u+201,v+55)<10.6)continue
      if(v>-163&&u> -89)continue
      const hh=(y+4.12)*(.412+.487*rand())
      const tone=blend(0x75838b,0x96917d,rand())
      const f=g.at(u,-4.12,v,-a)
      boulder(f,0,0,0,scale*.94,hh,scale*1.16,tone,true)
      if(within(u,v,westHill)){
        const bx=scale*(.92+.29*rand()),bz=scale*(rand()-.5)
        const [w,t]=f.xz(bx,bz)
        if(!within(w,t,westHill)||distTo(w,t,city.roads[0].points)<6.61)continue
        boulder(g.detail(1),w,soil-.16,t,.55+rand()*.33,.36+.64*rand(),.534,tone)
        if(within(w,t+.543,westHill))fern(g.detail(1),w,soil,t+.543,.947)
      }
    }
    for(let i=0;i<6;i++){
      const a=i*TAU/6+rand()*.7,k=.19+rand()*.294
      const u=x+rx*cos(a)*k,v=z+rz*sin(a)*k
      const tall=!h&&i<(y>8?4:2)
      const r=tall?min(rx,rz)*(.225+.312*rand()):.32+rand()*.767
      const high=r*(tall?.882+.771*rand():.47)
      boulder(tall?g:g.detail(1),u,y-.164,v,r,high,r*.874,0x818f8a,tall)
      if((h||x< -85)&&hypot((u+r*.71-x)/rx,(v-z)/rz)<.55)fern(g.detail(1),u+r*.71,y,v,.76+.8*rand())
    }
  }
  // Close the swimmer-sized crevice between the two northern rock faces.
  boulder(g,-58,-4.85,-173.5,.735,2.161,.761,0x738894,true)
}

function pines(city:City,floor:(x:number,z:number)=>number){
  const g=city.g
  const rng=random(9012)
  for(const [x,z,h]of [[-174.62,-113.47,8.35],[-165.32,-119.53,6.69],[-178.8,-73.71,9.3],
    [-176.42,-69.01,7.1],[-171.82,-82.31,6.54],[-147.73,-119.88,8.71],[-142.66,-131.29,9.28],
    [-132.33,-146.42,6.64],[-154.41,-157,8.2],[-162.45,-146.83,5.92],
    [-185.6,-89.42,10.23],[-177.02,-128.2,7.09],[-189.37,-98.53,6.33],[-203.45,-76.2,7.52],
    [-125.79,-183.52,6.11],[-105.7,-186.08,8.77],[-98.41,-163.71,7.86]]){
    const y=floor(x,z)
    tree(g,x,y,z,h,'pine')
    for(let i=0;i<3;i++){
      const a=rng()*TAU,u=x+1.59*cos(a),v=z+1.59*sin(a),w=floor(u,v),r=.57+rng()*.652
      if(!within(u,v,westHill)||distTo(u,v,city.roads[0].points)<5.61)continue
      if(i===0)boulder(g,u,w-.24,v,r,1.11*r,r*.89,0x838b84,true)
      else{
        const light=rng()
        if(i===1)shrub(g,u,w-.162,v,r,r*.69,blend(0x46835b,0x8ab15f,light))
        else fern(g.detail(1),u,w-.026,v,r*(1.1+.32*light))
      }
    }
  }
  // Broken waterline in the gaps between the taller formations.
  along(westHill,(a,b,i)=>{
    if(i===6||i===7||i===8) return
    const [f,l]=g.span(a,b)
    for(let x=-l*.5;x<l*.5;x+=2.62+rng()*1.79){
      const [u,v]=f.xz(x,0)
      if(distTo(u,v,city.roads[0].points)<7.91||westLandings.some(([x,z])=>hypot(u-x,v-z)<4.71))continue
      const r=1.67+2.74*rng()
      boulder(f,x,-4.86,.49,r,2.61+2.11*rng(),.827*r,0x758894,true)
      for(let k=0;k<3;k++){
        const n=.44+rng()*1.39
        const u=x+rng()*2,height=.77+rng()*1.33
        if(height>1.34)rock(f.detail(1),u,-4.22,-.71*r,n,height,n*.86,0x8a999a)
      }
    }
  })
  const top=g.at(-166,crest,-112)
  lotusMark(top,0,.018,0,2.67,0xeee4c9,0xb5ad8e)
  top.disc(0,-.006,0,2.79,.045,'ground','paving')
  bench(city,top,-3.94,1.92,half,2.55)
  bench(city,top,.3,-4.76,.39,2.41)
  lamp(city,top,-3.9,-1.21,'stone')
  lamp(city,top,3.81,1.38,'stone')
  city.mark('松风台',[-166,crest,-112],'观景点')
  city.effect('birds',[-161,crest+1.17,-110],7.2,8)
  city.effect('leaves',[-168,crest+5.13,-114],5.4,16)
  city.effect('firefly',[-179,4.36,-74],6,15)
  for(const [x,z,a]of westLandings)ladder(city,g,x,soil,z,a)
  city.spot(9,[-163.53,crest+.039,-112.73],2.19)
  city.frame('松风台远眺',[-171.4,12.26,-112],[0,6,-104],54)
  city.frame('望松亭',[-182.8,3.11,-67.8],[watchX,6.93,watchZ],48)
}

// The outside of each bend uses the road mesh's own centreline. Leave a
// continuous grass shoulder inside the curve, clear of parked cars and hikers.
function bends(city:City){
  const g=city.g,road=city.roads[0].points
  const nearest=(x:number,z:number)=>{
    let best=Infinity,id=0
    for(let i=1;i<road.length-1;i++){
      const d=hypot(x-road[i][0],z-road[i][1])
      if(d<best){best=d;id=i}
    }
    return id
  }
  const edge=(i:number,off=5.56)=>{
    const p=road[i],a=road[i-1],b=road[i+1]
    const yaw=atan2(b[0]-a[0],b[1]-a[1])
    return g.at(p[0]-off*cos(yaw),soil,p[1]+off*sin(yaw),yaw)
  }
  const fence=(start:XZ,end:XZ)=>{
    const first=nearest(...start),last=nearest(...end)
    for(let i=first;i<=last;i++){
      const f=edge(i),d=f.detail(1)
      f.box(0,0,0,.252,.168,.253,0x8a9794,K.stone)
      f.box(0,.137,0,.147,.837,.159,0x724b35,K.wood)
      f.box(0,.918,0,.191,.098,.195,0xb47a50,K.wood)
      d.box(.079,.808,0,.029,.093,.137,0xffce73,K.lamp)
      d.box(0,.134,0,.182,.087,.184,0x354f49,K.bronze)
      d.box(0,.898,0,.172,.029,.174,0xa98351,K.bronze)
      d.bevel(0,.994,0,.167,.054,.171,0x3a5d57,K.enamel,.024)
      const plate=d.detail(2)
      for(const y of [.352,.644]){
        plate.box(.098,y-.063,0,.022,.128,.122,0x385652,K.bronze)
        plate.tube([.108,y,0],[.123,y,0],.034,.028,0xe1b468,6,K.bronze)
      }
      if(i===last)break
      const u=edge(i+1)
      const [fence,l]=g.span([f.x,f.z],[u.x,u.z],soil)
      fence.box(0,.58,0,l,.144,.184,0x84543e,K.wood)
      fence.box(0,.702,0,l,.093,.181,0xc48a55,K.wood)
      fence.box(0,.319,0,l,.091,.106,0x805039,K.wood)
      fence.collider(0,0,0,l,.825,.17,'rail','wood').camera=false
      if(l>3.78){
        fence.box(0,0,0,.145,.834,.148,0x724b35,K.wood)
        fence.box(0,.799,0,.172,.07,.189,0xf2dcac,K.lamp)
      }
    }
  }
  fence([-105,-161],[-120,-178])
  fence([-131,-174],[-143,-169])
  fence([-157,-161],[-191,-118])
  fence([-197,-99],[-194,-72])
  // Double-sided amber chevrons at the tightest parts of the loop.
  for(const [x,z]of [[-105,-167],[-106,-173],[-110,-177],[-116,-178],
    [-157,-161],[-165,-155],[-172,-149],[-178,-142],[-183,-135],
    [-198,-90],[-198,-84],[-197,-79],[-194,-72]]){
    const f=edge(nearest(x,z),5.84)
    f.box(0,-.01,0,.12,1.519,.126,0x374b51)
      f.detail(1).post(0,.02,0,.097,.177,0x556165,8,K.panel,.081)
      f.detail(1).post(0,.198,0,.091,.031,0xdba745,8,K.bronze)
    for(const s of sides){
      const v=f.at(0,1.06,0,half+s*.59).at(s*.446,0,.074)
      v.bevel(0,0,0,.911,.78,.071,0xf3e5c5,K.panel,.029)
      v.box(0,.043,.042,.831,.694,.044,0x344049,K.panel)
      // Both strips share the exact mitre at the point of the reflector.
      for(const i of sides){
        const a:Pt=[-s*.256,.39,.067],b:Pt=[-s*.019,.39,.067]
        const c:Pt=[s*.252,.39+i*.267,.067],d:Pt=[s*.015,.39+i*.267,.067]
        if(s*i>0)v.quad(a,b,c,d,0xffc245,K.lamp)
        else v.quad(a,d,c,b,0xffc245,K.lamp)
      }
    }
  }
  for(const [x,z]of [[-105,-162],[-107,-175],[-120,-177],[-137,-172],[-155,-163],
      [-175,-146],[-189,-124],[-197,-98],[-198,-85],[-195,-74]]){
    const f=edge(nearest(x,z),6.22)
    lamp(city,f,0,0,'classic',3.62)
  }
  // Stone bridgehead beacons sit just beyond the existing timber rails.
  const threshold=g.at(-184.29,soil,-58.29,PI/4)
  for(const s of sides){
    const f=threshold.at(s*5.72,0,0)
    f.block(0,0,0,.756,.49,.764,0x7b8788,K.stone,'prop')
    f.box(0,.49,0,.883,.177,.882,0xc7c7ba,K.stone)
    lamp(city,f.at(0,.66,0),0,0,'paper',3.82)
  }
  const f=g.at(-188.7,soil,-108.05,-1.14)
  f.block(0,0,0,.167,2.36,.173,0x724532,K.wood,'prop','wood')
  f.box(0,1.38,.134,2.16,.821,.127,0x573c32,K.wood)
  f.sign(0,1.419,.21,2.044,.748,'松风台',0xffeabd,0x3b6b5d)
  f.box(0,2.192,.134,2.391,.091,.283,0xab7145,K.wood)
  wayboard(f)
  for(const s of sides){
    const q=f.at(s*.931,1.081,0)
    q.beam([0,.31,.017],[-s*.695,-.312,0],.084,.091,0x59412a,K.wood)
    for(const y of [.461,.974])q.detail(1).tube([0,y,.211],[0,y,.242],.026,.02,0xe9b76a,8,K.bronze)
  }
  city.item('cone',[-197.88,soil,-113.87])
  city.item('cone',[-202.09,soil,-101.81])
  city.walk(paths[0].slice(0,-2),1,false,soil)
  city.walk(paths[2].slice(2,-2),1,false,crest)
  city.frame('西岸弯道',[-157,2.61,-160],[-183,2.73,-135],57)
}

export function westPark(city:City){
  const floor=meadow(city)
  marketSlope(city.g,floor)
  watch(city)
  pines(city,floor)
  bends(city)
  station(city,crest)
  teaGarden(city,floor,paths)
}
