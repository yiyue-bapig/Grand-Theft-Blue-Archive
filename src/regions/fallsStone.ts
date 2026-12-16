import {Build,K} from '../geometry'
import {WATER} from '../render'
import {sin,cos,TAU,random,blend} from '../math'
import {ledge,basin,spring,spillStones} from './fallsWater'
import {crag,chip as rock,scree} from './fallsGeology'

export function mountain(g:Build){
  // Two galleries have a continuous clear width of 3 m. The cantilevered
  // stone ledges resting over them hold the two higher pools.
  const shelf=(x:number,z:number,w:number,d:number,bottom:number,top:number)=>{
    g.block(x,bottom,z,w,top-bottom,d,0x6c7c86,K.stone,'ground','stone')
  }
  // A continuous internal ridge joins the individual columns. The rear
  // turning landings meet this lower tier, while both galleries stay open.
  shelf(-1,-21.16,36.79,25.86,-6.1,ledge-.46)
  shelf(0,-36.51,28.82,5.15,-6.1,ledge-.27)
  shelf(0,-35.17,18.62,4.51,-6.1,basin-.235)
  shelf(-.54,-40.03,54.62,5.36,-6.1,11.27)
  shelf(-18.4,-35.7,8.1,3.43,-6.1,11.33)
  shelf(17.7,-35.7,5.47,3.43,-6.1,12.31)
  g.slab([[-32,-45.3],[-23,-47.5],[-8,-46.8],[-1,-47.8],[7,-48.5],[15,-47.2],
    [22,-45.8],[28.2,-40],[29.2,-31],[28.2,-12],[26.4,-5.8],[23.4,-7.65],
    [20,-8.11],[-28,-8.11],[-32.6,-27]],-6.21,-.213,0x677d74,K.stone,'stone')
  shelf(0,-14.22,16.05,11.47,-6,ledge-.4)
  shelf(0,-13.32,15.45,11.91,6.41,ledge-.25)
  shelf(.12,-28.78,16.35,10.3,-6,basin-.44)
  shelf(.14,-27.78,15.32,10.04,20.18,basin-.32)
  shelf(.03,-38.71,12.9,6.6,-6,spring-.25)
  const all:number[][]=[
    // Crown and the upper spring channel
    [-1,-44.3,6.8,4.9,37.7,-6,1],[-7.4,-43,4.8,5.8,34.1,-6,1],
    [6.8,-42,5.6,4.7,33.5,-6,1],[11.4,-41.7,4.7,4.26,22.3,-6,5.5],
    [-7.45,-36.37,3.28,5.6,33,-6,1],[-8.14,-31.83,2.59,5.8,30.2],
    [7.79,-35.6,3.4,5.76,32.41],[8.3,-31.02,3.05,5.45,28.6,-6,1],
    [5.99,-37.92,2.22,3.14,32.74],[-5.6,-33.28,1.76,3.74,28.78],
    [-2,-33.84,7.1,2.8,28.26],[-3.17,-35.7,4.5,2.2,30.79],
    // Ascending spine, above the rear gallery
    [-8.41,-26.68,2.92,4.46,26.66,-6,5.6],[8.84,-26.57,3.01,4.9,27.69,-6,1],
    [-5.84,-24.5,2.09,2.62,25.81,20.51],
    [-3.31,-24,4.08,2.66,24.35,20.72],[2.86,-24.21,4.55,3.3,24.34,20.12],
    [7.57,-23.81,2.29,3.97,24.79,19.91],
    [-8.24,-22.73,2.66,4.53,25.16,19.6,1],[8.34,-21.71,2.94,3.42,25.81,19.64],
    // Lower gallery roof
    [-3.91,-9.14,4.92,3.76,14.93,5.52],[3.3,-9.37,4.82,3.7,14.86,5.68],
    [-8.34,-9.34,1.87,4.54,15.31,4.18,1],[8.35,-8.7,2.18,4.34,15.32,4.69],
    [-7.95,-14.59,2.09,5.02,15.88,-6,1],[8.33,-14.83,2.31,5.22,15.91,-6,1],
    [-9.03,-16.63,2.11,1.95,20.18,-6,4.63],[8.57,-17.53,2.58,2.55,19.36,-6,1],
    [-6.28,-10.02,1.83,1.26,15.71,11.3],[5.43,-9.27,1.23,2,15.93,11.3],
    // Stepped buttresses framing the plunge pool
    [-10.86,-1.98,3.74,2.96,14.21,-6,1],[-8.92,-2.1,1.25,2.32,8.29,-6,1],
    [9.34,-2.59,2.52,2.28,10.27,-6,1],[11.98,-2.77,3.27,2.06,12.74,-6,5.23],
    [-12.94,-2.08,2.66,2.67,8.76,-6,5.25],[14.07,-2.29,2.98,2.54,6.79,-6,1],
    [-9.03,.68,2.3,2.56,2.12,-6,1],[8.52,.04,2.61,1.92,3.82,-6,1],
    // Shaded western stair canyon and the eastern return
    [-18.62,-14.71,3.61,6.19,18.61,-6,5.9],[-18.25,-24.75,3.93,6.3,25.73,-6,1],
    [-18.87,-9.89,2.61,2.1,16.31,-6,1],[-16.58,-9.54,1.97,1.8,13.33,-6,1],
    [-14.96,-9.13,1.36,1.44,10.51,-6,1],[16.19,-9.51,2.58,1.8,11.96,-6,1],
    [-18.87,-30.81,3.25,3.11,18.14,-6,1],[-20.1,-10.97,2.45,2.81,11.5,-6,5.09],
    [17.71,-13.23,2.62,4.84,14.79,-6,1],[17.97,-20.64,2.39,5.93,19.3,-6,6.65],
    [17.6,-27.72,2.51,5.9,21.84,-6,1],
    // The outer flanks taper into the lake
    [-28.97,-12.89,3.13,4.49,4.34,-6,4.73],[-29.4,-21.39,3.42,5.28,9.15,-6,6.68],
    [-31.2,-29.22,4.82,6.22,13.52,-6,1],[-31.02,-37.8,5.18,5.31,10.93,-6,5.8],
    [-29.53,-43.64,7.11,6.49,11.13,-6],[-21.26,-43.63,6.96,6.16,19.48,-6,6.56],
    [-13.9,-43.51,5.96,5.68,26.51,-6,1],
    [27.07,-11.94,3.03,5.11,8.87,-6,6.97],[26.98,-19.44,3.12,4.53,12.22,-6,1],
    [27.89,-27.23,3.93,5.73,14.68,-6,5.42],[28.9,-35.5,4.94,5.61,13.39,-6,1],
    [21.57,-40.97,7.91,4.81,19.78,-6,1],[16.16,-43.28,5.21,6,22.43,-6,5.7],
    [-16.3,-1.39,3.74,3.01,3.47,-6,4.98],[19.49,-3.27,3.18,1.36,4.15,-6,1],
    [25.58,-4.56,2.87,3.64,5.13,-6,6.7]
  ]
  for(const [x,z,rx,rz,y,b,c] of all)crag(g,x,z,rx,rz,y,b,c)
  scree(g)
  // The emerged facets line up with the dividing currents in fallsWater.
  // These tongues sit on the existing cliff cap, clear of both galleries.
  for(const [x,z,y,rx,rz,h]of spillStones){
    const yaw=.23*sin(x*4.53+z*2.661)
    rock(g,x,y-h*.41,z,rx,h,rz,0x41595a,false,yaw)
    rock(g.detail(1),x+rx*.642,y-h*.39,z-rz*.404,rx*.566,h*.721,rz*.623,0x587169,false,yaw+.205)
    rock(g.detail(1),x-rx*.47,y-h*.24,z+rz*.18,rx*.43,h*.512,rz*.697,0x6b806d,false,yaw-.504)
  }
  // The exposed spurs continue down the back of the island. Tapered
  // buttresses around the lake break up the height of the main ridge.
  for(const [x,z,rx,rz,y,c] of [[-24,-46.5,4.48,3.38,7.79,1],[-11,-46.61,4.98,3.01,11.4,5.31],
    [-5.88,-47.3,3.16,2.68,5.62,1],[5,-46.6,4.88,3.51,15.02,1],[7.56,-48.3,2.8,2.19,3.12,1],
    [13.49,-45.6,3.81,3.07,6.92,4.96],[21.4,-43.8,3.08,3.39,7.52,1],
    [28.31,-39.84,3.61,3.59,5.32,1],[28.2,-12.07,3.43,2.8,2.49,1]]){
    crag(g,x,z,rx,rz,y,-6,c)
  }
  // The pool edge is lined with stones; it also masks the thin back edge
  // visible through the lower layer of spray from the raised walkway.
  for(let i=-7;i<=7;i++){
    rock(g,i*.973,ledge-.42,-19.43,.76,.71+.172*cos(i*2.3),.65,0x64807d)
  }
  // Wet basalt just behind the two traverses, recessed behind the rail.
  for(const [y,z,w] of [[.1,-8.63,18.42],[15.5,-23.7,9.56]]){
    for(let i=-w+.46;i<w;i+=1.91){
      const h=y===.1?6.3+4*cos(i*3.24):4.19+.41*sin(i)
      crag(g,i,z,1.25+.31*cos(i*4.12),.73,y+h,y-2.24,Math.abs(i)>10?1:0)
    }
  }
  const rng=random(756)
  for(let i=0;i<18;i++){
    const x=-30.9-2.15*rng(),z=-40.34-rng()*5.63
    const r=.23+.29*rng()
    if(i%3===0)rock(g.detail(1),x,11.02,z,r,.89*r,r*.91,0x687b77)
    else rock(g.detail(1),x,11.04,z,r,r*.42,r*.84,blend(0x406554,0x748553,rng()))
  }
  // Broken talus below the cliffs, separate clumps so the west stair and
  // a wide swimming passage along the tower bank remain accessible.
  for(const [x,z,rx,rz,n] of [[-11,1.53,6.7,1.82,24],[10,-.1,5.4,1.42,22],
    [22,-2.21,5.4,1.7,18],[29,-25,2.1,20,34],[-1,-47,27,2,55]]){
    for(let i=0;i<n;i++){
      const a=rng()*TAU,d=rng(),r=.35+rng()*1.32
      const u=x+rx*cos(a)*d,v=z+rz*sin(a)*d
      rock(g,u,WATER-.59,v,r,.39+r*(.63+.38*rng()),r*.75,blend(0x415565,0x8896a0,rng()),r>.65)
    }
  }
}
