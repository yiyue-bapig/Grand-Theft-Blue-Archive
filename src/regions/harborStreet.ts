import type {City} from '../city'
import {Build,K,strip,along} from '../geometry'
import type {Body} from '../space'
import {PI,half,sin,corners,chaikin,type XZ} from '../math'
import {C,sides,bench,lamp,lantern,lotusMark} from '../craft'
import {bankRails,southQuay} from '../ground'
import {tree,shrub,grass,flowerbed,lilies} from '../flora'
import {roof,ivory,column} from '../roofs'
import {offices,shop} from './harborShops'
import {tea,umbrella} from './harborTools'
import {freightPier} from './harborFreight'
import {promenadeFinish,gateFinish} from './harborBerth'

function gate(city:City,g:Build){
  const grey={...ivory,tile:0x364b5b,edge:0x46677a,trim:0xdcb975,ridge:0x435c6a}
  for(const x of [-3.986,3.986]){
    column(g,x,0,4.796,.217,tea.walnut,tea.trim,1.09)
    g.box(x,.036,0,.83,.179,.906,C.light,K.stone)
    for(const s of sides)g.beam([x,.299,.905*s],[x,1.653,0],.159,.167,tea.cedar,K.wood)
  }
  g.box(0,4.165,0,9.526,.528,.476,tea.lacquer,K.wood)
  g.box(0,3.992,0,9.522,.154,.532,tea.amber,K.wood)
  g.box(0,4.756,0,9.684,.226,.584,tea.walnut,K.wood)
  for(const s of sides){
    const f=g.at(0,0,0,s===1?0:PI)
    f.bevel(0,3.722,.332,3.736,1.086,.238,tea.walnut,K.wood,.048)
    f.sign(0,3.788,.456,3.588,.958,'炼丹术研究所',0xffdfa1,tea.jade)
    for(let i=0;i<4;i++){
      for(const t of sides)for(const a of sides)for(const u of sides){
        const x=(1.84+i*.553)*u
        f.detail(1).beam([x,.188*t+4.401,.279],[x+.265*a,4.401,.279],.041,.05,tea.trim)
      }
    }
    lantern(city,f,2.94,4.013,.665,.341,tea.silk)
    f.detail(1).beam([3.968,2.738,0],[2.681,4.098,0],.223,.211,tea.cedar,K.wood)
  }
  roof(g,0,5.248,0,10.87,3.891,1.44,grey,.843,.83)
  gateFinish(g)
}

// These are wearing surfaces over the quay, not walls. The walking solver,
// foot IK, tyres and loose objects all query these same ground bodies.
function pavement(b:Body){
  b.solid=false
  b.name='harbor:street'
}

function lane(g:Build,path:XZ[],width:number,top:number,color:number,base=0){
  const {left,right}=strip(g,path,width,top,color,base?K.tileDark:K.paving)
  // Reuse the actual mitres. A rectangle around the entire loop would
  // raise the shops, both pavements and the space between the two bends.
  // Short runs bound the number of edges each contact probe has to test.
  for(let i=0;i<path.length-1;i+=5){
    const edge=left.slice(i,i+6).concat(right.slice(i,i+6).reverse())
    pavement(g.space.polygon(edge.map(([x,z])=>g.xz(x,z)),g.y-.01,g.y+top,'road'))
  }
  along(left.concat(right.reverse()),([x,z],[a,b])=>{
    g.quad([a,base,b],[x,base,z],[x,top,z],[a,top,b],0x85848a,K.stone)
  })
}

export function harborRoads(g:Build){
  const d=g.detail(1)
  // The stone medallion already carries its own stepped contact profile.
  lotusMark(d,-118.791,.104,54.647,2.356,0xd8dbd4,0x778698,8)
  // A paved one-way-width loop surrounds the block. No medians in the
  // intersection or the south turnaround to leave space for a sedan.
  // Keep both inside mitres moving forward, even on the wider kerb.
  const path=chaikin([[-152.53,17.095],[-152.53,43],[-151.7,49.32],[-145,52.231],
    [-127,56.89],[-89.6,56.89],[-84.148,51.344],[-84.148,16.718]],2)
  lane(g,path,6.67,.032,0xf4eedc)
  lane(g,path,6.312,.042,0x9099a2,.032)
  const cross:XZ[]=[[-152.532,38.489],[-84.149,38.489]]
  lane(g,cross,7.389,.048,0xf3eee0)
  lane(g,cross,6.974,.057,0x9098a3,.048)
  for(const a of [-148,-139,-130,-107,-98,-89]){
    d.flat(a,.060,38.489,1.751,.088,0xf4ebd5)
  }
  const p=g.at(-118.791,0,54.407)
  pavement(p.slab(corners(20.577,15.984,3.173),0,.061,0xf7ecdc,K.paving,'road')!)
  pavement(p.slab(corners(20.13,15.602,3.121),.061,.067,0x9298a2,K.tileDark,'road')!)
  pavement(g.block(-118.791,0,34.298,8.887,.078,36.082,0xf4eddb,K.tile,'ground','road'))
  pavement(g.block(-118.791,0,36.238,8.422,.083,40.138,0x848d9b,K.tileDark,'ground','road'))
  for(const s of sides){
    for(const [z,len]of [[26.52,17.543],[44.871,5.632]]){
      d.flat(-118.791+3.884*s,.086,z,.076,len,0xf7ebcf)
    }
  }
  for(let j=0;j<5;j++)d.flat(-118.791,.086,21.35+j*5.63,.096,2.171,0xf3dbab)
  for(let j=-3;j<=3;j++)d.flat(-118.79+.989*j,.087,34.139,.57,1.482,0xf5eddd)
  // The rear ends of the painted bays extend past the octagonal pad.
  pavement(g.block(-117.64,0,62,22.62,.071,5.68,0x9a9da5,K.tileDark,'ground','road'))
  for(const x of [-127.25,-124.48,-113.492,-110.753,-108.014]){
    for(const s of sides)d.flat(x+1.329*s,.074,62,.081,5.249,0xf7f2db)
    d.flat(x,.075,64.607,2.674,.081,0xf7f2db)
    g.block(x,.018,63.81,1.461,.139,.171,0x777e87,K.stone,'prop')
    for(const s of sides)d.box(x+.476*s,.114,63.81,.23,.052,.177,C.yellow)
  }
  const sign=g.at(-106.03,0,62.84,PI)
  sign.post(0,0,0,.069,2.49,0x435161,7,K.plain)
  sign.box(0,1.753,0,.917,.916,.138,C.white)
  sign.box(0,1.79,.083,.842,.837,.034,0x4282a5)
  sign.box(-.143,1.939,.111,.081,.53,.02,C.white)
  for(const y of [2.111,2.409])sign.box(.003,y,.114,.353,.069,.023,C.white)
  sign.box(.147,2.107,.114,.066,.32,.02,C.white)
  sign.disc(0,0,0,.102,2.654)
  // Threshold stones on either side of the narrow pedestrian passages.
  for(const [x,z,w,d]of [[-138.09,27.28,3.240,13.978],[-101.977,27.29,2.171,13.309],
    [-139.421,47.331,3.104,9.372],[-97.618,48.076,2.353,11.19]]){
    pavement(g.block(x,0,z,w,.025,d,0xb2b9bd,K.paving,'ground','tile'))
    for(const a of sides)g.flat(x+a*w*.436,.028,z,.087,d,0x868f99)
  }
}

function promenade(city:City,g:Build){
  bankRails(g,southQuay,0,'dark',[
    [5,18.229,28.349],[5,33.698,47.689],[5,50.49],[6],[7],[8],[9,undefined,-114.81]
  ])
  bankRails(g,southQuay,0,'wood',[[10,-123.141],[11],[12,undefined,23.285]])
  for(const z of [22.76,40.39,56.422]){
    lamp(city,g,-78.363,z+2.997,'classic',3.239)
    bench(city,g,-79.22,z,half)
  }
  // Chamfered waterside garden and a row of trees at the end of the street.
  const bed=g.at(-89.667,0,64.74)
  bed.slab(corners(9.834,8.429,2.586),0,.186,C.stone,K.stone,'stone')
  bed.slab(corners(9.379,7.972,2.328),.178,.243,0x80b65e,K.lawn)
  tree(bed,-.24,.229,.137,6.289,'willow')
  grass(bed,0,.249,0,7.11,5.282,58)
  for(const s of sides)shrub(bed,3.337*s,.237,.768*s,1.138,.936)
  bench(city,g,-95.604,64.76,-half,2.871)
  flowerbed(g,-101.072,0,66.361,5.771,1.813)
  for(const [a,b]of [[-155.84,27.8],[-155.84,38.6],[-147.46,54.569],[-139.28,59.361],[-132.963,63.479]]){
    const f=g.at(a,0,b,a< -154?half:-.537)
    f.slab(corners(4.039,1.998,.412),0,.113,C.stone,K.paving,'stone')
    f.slab(corners(3.717,1.741,.378),.111,.127,0x75a65d,K.lawn)
    shrub(f,1.239,.138,0,.616,.654)
    shrub(f,-1.224,.139,0,.562,.531)
    tree(f,0,.131,0,4.69+sin(a),'green')
  }
  for(const [x,z]of [[-128.94,66.211],[-110.626,68.449],[-100.52,70.278],[-81.043,65.01],
    [-139.164,56.387],[-155.944,32.667],[-155.998,46.144]])lamp(city,g,x,z,'classic',3.871)
  for(const [x,z]of [[-123.536,22.505],[-113.891,32.64],[-112.781,44.645],[-123.679,44.71],
    [-140.024,34.216],[-97.06,42.383],[-87.747,33.642]])lamp(city,g,x,z,'electric',4.287)
  for(const [x,z]of [[-140.278,21.011],[-137.956,50.994],[-107.73,66.557],
    [-113.121,20.657],[-88.217,43.267],[-144.82,19.834],[-130.5,66.916]])shrub(g,x,0,z,.825,1.14)
  for(const [x,z]of [[-79.46,19.014],[-79.422,35.648],[-79.462,52.246]])flowerbed(g,x,0,z,1.273,2.818)
  for(const [x,z]of [[-132.38,73.152],[-82.32,76.37],[-163.14,43.762]])lilies(g,x,z,3.541,16)
  city.effect('leaves',[-90.03,3.622,64.947],3,9)
  promenadeFinish(g)
}

export function harborStreet(city:City){
  const g=city.g
  harborRoads(g)
  offices(city,g.at(-143.362,0,27.388),7.617,9.763,4,0)
  offices(city,g.at(-96.242,0,27.279),8.744,9.921,5,1)
  offices(city,g.at(-104.151,0,47.913,PI),10.024,9.839,3,2)
  shop(city,g.at(-130.748,0,27.129),10.978,8.468,true,2)
  shop(city,g.at(-107.953,0,27.413),8.727,8.487,true,3)
  shop(city,g.at(-143.832,0,45.962,PI),6.943,5.796,false,4)
  shop(city,g.at(-132.206,0,47.718,PI),8.853,6.561,false,1)
  shop(city,g.at(-92.568,0,47.78,PI),6.723,6.346,false,0)
  gate(city,g.at(-119,0,66.283))
  promenade(city,g)
  freightPier(city,g)
  for(const [x,z,c]of [[-128.41,43.723,0xe05839],[-136.324,43.85,0x389888]])umbrella(g,x,z,1.374,c,0xf7d899,2.906)
  for(const [x,z]of [[-137.672,30.69],[-148.712,45.385],[-124.421,24.083],[-111.833,50.369]]){
    city.item('box',[x,.01,z])
    city.item('basket',[x+.521,.01,z+.809])
  }
  for(const x of [-105.472,-130.245])city.item('cone',[x,.01,61.873])
  city.walk([[-147.873,34.061],[-143.824,34.003],[-140.914,33.412],[-124.958,33.573],[-124.905,19.101]],2)
  city.walk([[-112.916,20.877],[-112.996,34.448],[-102.422,34.376],[-88.194,34.371]],2)
  city.walk([[-136.185,59.341],[-129.327,61.151],[-129.33,65.103],[-119.862,65.05]],1)
  city.walk([[-80.585,24.839],[-80.655,33.681],[-80.634,57.33],[-87.487,59.661],[-104.351,59.457]],2)
  city.frame('南埠旧街',[-120.16,1.693,39.911],[-133.352,3.046,32.738],57)
  city.frame('西渡吊运站',[-187.595,4.938,48.374],[-170.233,6.647,20.565],49)
  city.frame('研究所桥头',[-119.761,1.773,56.131],[-117.305,2.247,85.393],54)
}
