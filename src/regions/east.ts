import type { City } from '../city'
import { Build, K } from '../geometry'
import { half, PI, corners, type XZ } from '../math'
import { sides, lamp, bench, lotusMark } from '../craft'
import { flowerbed, shrub, tree, grass } from '../flora'
import { towerLand, wharf } from '../ground'
import { tower } from './eastTower'
import { towerEscape } from './eastStairs'
import { cityBlocks, sideHalls, arcade, office } from './eastBlocks'
import { gold, foil, blue, deep } from './eastTrim'
import { infrastructure } from './eastWorks'
import { councilGate } from './eastCouncil'

function planter(g:Build,x:number,z:number,h:number,fall=false){
  const f=g.at(x,0,z)
  f.slab(corners(3.71,3.71,.61),0,.231,0xb0bbc2,K.ashlar,'stone','prop',0x838b9c)
  f.plate(corners(3.36,3.36,.593),.24,0x778d57,K.lawn)
  tree(f,0,.243,0,h,fall?'gold':'pine')
  shrub(f,-.76,.247,.649,.734,.641,0x3e8160)
  shrub(f,.561,.247,.341,.73,.807,0x73a354)
  grass(f,0,.253,0,2.981,2.93,32)
}

// Roofed boundary walls leave generous breaks around swimming access and roads.
function parapet(g:Build,first:XZ,last:XZ){
  const [s,len]=g.span(first,last)
  const n=Math.ceil(len/5.928)
  const f=s.at(0,0,.467)
  f.block(0,-.002,0,len,.977,.441,0xb0b6c6,K.brick,'rail').camera=false
  f.box(0,.068,0,len,.167,.571,blue)
  f.box(0,.916,0,len,.23,.594,blue)
  for(const dir of sides){
    const p=f.at(0,0,0,dir>0?0:PI)
    p.quad([-len/2,1.1,.492],[len/2,1.1,.492],[len/2,1.43,0],[-len/2,1.43,0],
      0x42435d,K.roof,[[0,0],[len/.311,0],[len/.311,1.6],[0,1.6]])
    p.box(0,1.044,.452,len,.089,.089,0x60647c)
  }
  f.box(0,1.388,0,len,.167,.136,blue)
  for(let i=0;i<=n;i++){
    const x=len*(i/n-.5)
    f.box(x,0,0,.477,1.11,.613,deep)
    f.detail(1).box(x,.876,0,.496,.11,.629,gold,K.gold)
  }
}

function wharfSquare(city:City){
  const g=city.g.at(0,.07,0)
  for(const i of [2,3,4,6,7])parapet(g,wharf[i],wharf[(i+1)%wharf.length])
  parapet(g,[119,128],[107.72,120.47])
  parapet(g,[101.45,116.842],[97,114])
  parapet(g,[95,63],[120,55.857])
  office(city,g.at(97.59,0,80.19,half),8.161,7.844,13.947,0)
  office(city,g.at(102.93,0,99.081,half),12.718,10.172,12.834,3,2.282)
  office(city,g.at(128.64,0,113.87,PI),8.898,8.136,15.206,4)
  arcade(city,g.at(140.231,0,92.609,-half),23.21,7.72,5,'porcelain',true)
  arcade(city,g.at(138.784,0,74.36,-half),9.15,7.391,2,'silk',true)
  arcade(city,g.at(115.476,0,66.23),19.725,6.612,4,'blocks')
  arcade(city,g.at(114.983,0,112.222,PI),12.84,7.04,3,'herbs',true)
  // A pale granite court with a broad crossing between the two covered rows.
  const court=g.at(121.31,0,89.452)
  for(const [w,d,y,c]of [[24.379,32.627,.016,0xa7afc2],[23.482,31.83,.027,0xf1efe5],
    [22.955,31.212,.04,0xb3b9c9],[21.882,30.23,.057,0xd7d8d9]]){
    court.plate(corners(w,d,4.512),y,c,K.tile)
  }
  const square=court.at(0,.068,0,PI/4)
  square.flat(0,0,0,9.73,9.73,0xfffaf0,K.carving)
  square.flat(0,.012,0,9.172,9.172,0x8995aa,K.tileDark)
  lotusMark(square,0,.027,0,4.132,0xfffbeb,0x889ab1)
  for(const s of sides){
    const x=121.31+s*9.195
    for(const z of [80.51,98.41]){
      lamp(city,g,x,z,'classic',3.78)
      flowerbed(g,x,0,z+1.742,2.151,1.035,0xc0c6ca,[0xffbd6f,0xfffffb])
    }
    bench(city,g,x,89.53,-s*half,3.8)
  }
  for(const [x,z,h]of [[104.4,76.1,5.29],[99.06,89.28,6.01],[106.75,109.63,5.84],
    [117.574,120.615,8.65],[142.34,109.177,8.631],[149.286,92.961,8.634]]){
    planter(g,x,z,h)
  }
  for(let i=0;i<3;i++){
    const f=g.at(122.41+3.4*i,0,72.3)
    f.post(0,0,0,.786,.564,0xb3bac1,8,K.ashlar,.947)
    f.post(0,.55,0,.835,2.614,0x438457,9,K.hedge,.136)
    f.disc(0,0,0,.746,2.59,'tree')
  }
  city.mark('南院',g.p(121.31,0,89.45),'广场')
  city.walk([[142.03,58.43],[134.2,62.65],[129.26,69.33],[126.63,70.54],
    [121.11,70.57],[119.02,72.851],[119.36,82.4],[119.52,96.8],
    [122.083,104.3],[132.817,105.32],[133.234,77.83],[132.03,65.62]],3,false,.07)
  city.effect('leaves',g.p(112.81,3.94,107.7),6.4,9)
  city.frame('南院白楼',[112.1,2.05,76.1],[129.9,3.14,96.84],56)
}

function square(city:City,g:Build){
  // Dark setts and light borders help read the stair approach from the bridge.
  for(const s of sides){
    const p=g.at(s*15.522,0,32.301)
    p.flat(0,.026,0,11.515,10.738,0xb4bac6,K.tile)
    p.flat(0,.037,0,11.254,10.456,0x47516a,K.tileDark)
    p.flat(0,.055,0,10.418,9.694,0x858fa2,K.tileDark)
    p.flat(0,.064,0,9.855,9.084,0x687386,K.tile)
    planter(p,s*3.116,-2.75,6.83,true)
    lamp(city,p,-s*4.114,3.25,'classic',4.389)
    bench(city,p,2.661*s,.222,-s*half,2.887)
    for(const i of sides)p.at(i*4.207,.082,3.928,PI/4).flat(0,0,0,.517,.517,gold)
    city.effect('leaves',p.p(1.88*s,4.713,-1.812),3.4,7)
  }
  g.flat(0,.019,37.231,17.81,5.428,0x81899d,K.tileDark)
  for(const s of sides){
    g.flat(8.54*s,.031,37.231,.13,5.422,foil,K.gold)
    g.flat(8.22*s,.034,37.231,.122,5.422,deep)
  }
  for(const i of [-5,0,5]){
    const f=g.at(i,.038,37.277,PI/4)
    f.flat(0,0,0,2.728,2.728,blue)
    f.flat(0,.011,0,2.512,2.512,gold)
    f.flat(0,.023,0,2.307,2.307,blue)
    lotusMark(f,0,.036,0,1.044,foil,blue)
  }
}

function towerStreets(city:City){
  const g=city.g
  for(const i of [0,1,2,3,5,6,9])parapet(g,towerLand[i],towerLand[(i+1)%towerLand.length])
  parapet(g,[222,-74],[222,-17.514])
  parapet(g,[222,-12.491],[222,37])
  parapet(g,[199,66],[147.99,66])
  parapet(g,[121,9],[121,-16.414])
  parapet(g,[121,-21.573],[121,-35.198])
  parapet(g,[121,-42.956],[121,-55])
  parapet(g,[121,-74],[121,-87])
  // The viewing court on the north-west tip lines up with the waterfall.
  g.plate([[124.071,-85.48],[135.27,-99.113],[139.256,-99.032],[139.113,-88.758],[131.18,-81.078]],
    .025,0x818b9e,K.tileDark)
  for(const [x,z,yaw]of [[132.484,-91.441,-2.198],[136.542,-96.613,-2.298]]){
    bench(city,g,x,z,yaw,2.624)
  }
  for(const [x,z,h]of [[125.191,-81.489,7.179],[138.115,-90.117,5.856],
    [190.491,-92.208,5.147],[216.71,-44.917,6.388],[216.84,-21.185,7.224],
    [216.341,3.389,6.41],[212.584,41.361,7.917],[139.627,-21.219,6.747],
    [144.061,-46.717,5.473],[164.827,-70.337,5.807],[165.626,-32.046,6.593],
    [142.151,18.7,5.832],[125.081,-26.858,6.719],[125.214,-55.68,5.857],
    [151.685,61.651,6.873],[156.215,14.229,5.631],[189.78,34.147,6.861]]){
    planter(g,x,z,h)
  }
  for(const [x,z]of [[125.621,-58.817],[124.38,-32.195],[126.6,-16.787],[128.54,14.51],
    [138.239,-26.387],[140.521,-41.677],[167.341,-74.483],[186.126,-74.512],
    [201.133,-52.44],[201.211,-24.818],[201.137,5.216],[201.075,24.609],
    [174.064,37.169],[154.556,37.34],[144.08,26.265],[172.724,51.476],[190.127,50.531]]){
    lamp(city,g,x,z,'electric',4.268)
  }
  for(const [x,z]of [[145.171,-58.674],[151.872,-43.374],[201.337,31.812],
    [143.675,32.317],[176.264,36.974]])city.item('cone',[x,0,z])
  for(const [x,z]of [[146.417,-49.283],[146.728,-48.373],[194.243,32.477]])city.item('box',[x,0,z])
  city.walk([[122.665,-57.887],[132.55,-57.887],[141.844,-57.887],[141.735,-33],
    [126.946,-33],[127.077,-22.78]],3)
  city.walk([[141.681,-17.535],[142.033,-5.482],[142.48,11.625],[145.726,15.982],
    [148.192,18.083],[146.174,25.417]],2)
  city.walk([[168.617,51.412],[170,44],[170,35.766],[160.864,35.872],[154.63,34.947]],2)
  city.walk([[199.575,-31.71],[199.845,-13.127],[199.814,5.62],[199.665,30.816],
    [198.423,33.843],[193.52,34.132]],2)
  city.frame('六和阁前环路',[133.4,1.96,-49.292],[156,8.63,-12.58],62)
  city.frame('北岸飞瀑',[133.721,1.752,-93.717],[128,7.337,-112.574],62)
}

export function populate(city:City){
  // Reference-facing construction frame. Its X points south, Z toward the lake.
  const district=city.g.at(182,0,-10,-half)
  tower(city,district)
  sideHalls(city,district)
  cityBlocks(city,district)
  towerEscape(city,district)
  square(city,district)
  councilGate(city,district)
  towerStreets(city)
  wharfSquare(city)
  infrastructure(city)
}
