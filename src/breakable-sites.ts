import type {City} from './city'
import type {DestructKind,DestructSite} from './destruct-api'
import {cos,half,PI,sin} from './math'
import {finishHeight} from './prop-terrain'

// These close-set groups only exist during a booked run on the boulevard.
// Hits progress west to east. Each row fits between the opposing lanes.
type Place=[kind:DestructKind,x:number,z:number,yaw?:number,y?:number]
const lanes:Place[][]=[
  [['timber',-3,.08],['timber',-2.9,1.06],['trash',-2.7,-.92],['fence',-1,0],
    ['timber',.34,-.45],['timber',.4,.49],['glass',1.66,0],['hydrant',2.7,0]],
  [['glass',-3.2,0],['trash',-2.1,-.5],['trash',-2.03,.41],['stand',-.5,0],
    ['timber',.9,-.96],['timber',.96,.04],['timber',1.02,1.04],['fence',2.6,0]],
  [['fence',-3.3,0],['timber',-2.16,-.45],['timber',-2.09,.55],['dining',-.8,0],
    ['glass',.38,0],['hydrant',1.4,-.41],['trash',1.46,.45],['stand',2.86,0]]
]
export function destructionCourse(city:City):DestructSite[]{
  const out:DestructSite[]=[]
  lanes.forEach((lane,n)=>lane.forEach(([kind,dx,dz],i)=>{
    const x=[-49,6,59][n]+dx,z=-64+dz
    const hit=city.space.ground(x,z,.3,undefined,false)
    out.push({kind,x,z,y:hit.height+(hit.body?finishHeight(hit.body):0),yaw:-half,
      zone:[3,2,4][n],id:'rush-'+n+'-'+i})
  }))
  return out
}

// Hand-set pitches, never sampled at runtime. In particular the road, door
// and footpath checks in tools/breakable-check use the same map in all builds.
const blocks:Place[][]=[
  [
    ['stand',-14.742,-30.29,-half],['dining',-19.135,-31.406,-half],['dining',-22,-27,0.15],
    ['trash',-4.214,-8.877,half],['trash',6,6,-half],['glass',-20.514,-44.416],
    ['hydrant',-23,-57,0.2],['hydrant',18,-57,-0.2],['fence',29,-45],
    ['fence',-42,36,half],['timber',-1,76]
  ],[
    ['stand',-26.144,-70.494],['dining',-11.228,-90.128],['dining',25.497,-82.135,0.15],
    ['glass',-4.742,-90.201,0.1],['trash',25.393,-85.493],['trash',-14,-70.259],
    ['hydrant',12,-70,0.1],['hydrant',37.213,-71.576,0.08],['hydrant',-33,-70,0.09],
    ['fence',-9.438,-97.844,half],['timber',-28.476,-70.432,0.13]
  ],[
    ['stand',-86,-103,PI],['stand',-113,-89,-half],['stand',-98.572,-110.247],
    ['dining',-81.493,-101.607,-0.07],['dining',-105,-110,0.18],['trash',-89.786,-109.124],
    ['trash',-113,-118,-half],['glass',-53.247,-103.572,PI],['hydrant',-110.786,-80.124,0.04],
    ['hydrant',-114.358,-127.629,0.1],['hydrant',-49,-70],['fence',-57,-129.036],
    ['fence',-101.572,-100.753],['timber',-113.744,-90.954,-0.2],['timber',-100,-112,0.16]
  ],[
    ['stand',97,-70.494],['dining',103.93,-80.382,-half],['dining',99.214,-114.876,-half-.08],
    ['trash',103.786,-101.124],['glass',103.214,-94.876,-half],['hydrant',76.642,-69.629],
    ['hydrant',89,-70],['hydrant',102,-70],['fence',61.67,-78.147],
    ['fence',96.691,-122.857,half],['timber',100.405,-92.896,0.07]
  ],[
    ['stand',150,36],['dining',152.428,36.247,0.08],['dining',192.07,36.383,0.13],
    ['glass',139,-28,-half],['glass',198.358,-13.37,half],['trash',139.214,11.123],
    ['trash',201,-5],['hydrant',139,6,0.06],['hydrant',201,8,0.06],
    ['hydrant',201,-36,0.09],['hydrant',139,-39,0.1],['fence',177.391,35.099],
    ['fence',180,-74.753],['timber',140.397,-18.603,-0.08]
  ],[
    ['stand',-109,5.494,PI],['dining',-106.648,5.078,0.08],['glass',-125,4.976],
    ['trash',-94,-11,0.03],['trash',-125,3,0.1],['hydrant',-114,6,0.08],
    ['hydrant',-93,-30.753,0.1],['hydrant',-134,5,0.1],['fence',-133,1],
    ['fence',-103.484,-47.669],['timber',-94,-8,-0.1]
  ],[
    ['stand',-131,43.03,PI],['dining',-135,43,0.08],['dining',-123.214,125.876,0.11],
    ['glass',-132.974,37.579],['glass',-124.747,120.304],['trash',-114,56],
    ['trash',-129,127],['hydrant',-137,18,0.05],['hydrant',-97,18,0.1],
    ['hydrant',-113,43,0.1],['fence',-126.518,117,half],['fence',-125.533,59.115,half],
    ['timber',-124,88.753,-0.1],['timber',-123,92,-0.05],['timber',-125,126.259,0.1]
  ],[
    ['stand',-32.046,123.744],['dining',7.507,128.607,0.07],['trash',4,131.988,0.03,.129],
    ['trash',-32.786,117.876,0.03],['glass',24.638,124.354],['timber',-37.786,115.124,0.14],
    ['timber',-35,116.247,-0.2]
  ],[
    ['stand',-205.595,-88.896,half],['dining',-204.995,-91.729,half],['trash',-204.041,-95.88],
    ['hydrant',-203.352,-99.078,0.03],['fence',-206.649,-84.357,half],['timber',-167.767,-117.425,0.09,10.17],
    ['timber',-162.511,-116.909,-0.06,10.17],['glass',-168.166,-119.565,half,10.17]
  ]
]

// These are the centres and heights of actual shop lintels, not wall IDs.
// Wall indices can change when a new room is furnished. The sign brackets
// sit in the outer timber beam and the sign itself hangs clear of the panes.
const lintels=[
  [-104.704,-122.6,0,7.4365,4.325],
  [-31.999,-115.783,-half,4.324,4.914],
  [-57.776,-95.504,-half,6.9065,4.81]
]
// Roof body centres, bottom height hint and eave facing. Keep new pieces at
// the drip edge, outside the ridge and the traversable centre of each roof.
const caps=[
  [2,-17.27,-80,9,0],[2,17.27,-80,9,0],
  [3,-53.51,-115.871,5.3,0],[3,-32.135,-96.017,5.3,-half],
  [3,-94.721,-81.262,4.7,.139],[3,-57.776,-95.504,9.3,PI],
  [4,69.3,-115.5,4.7,0],[4,82.73,-114.9,4.7,-half],
  [5,126.512,-46.733,4.4,half],[5,126.627,-7.766,4.4,half],[5,125.855,7.429,4.4,half],
  [7,-143.832,45.962,4.2,PI],[7,-132.206,47.718,4.2,PI],[7,-92.568,47.78,4.2,PI]
]
export function destructionSites(city:City):DestructSite[]{
  const out:DestructSite[]=[],space=city.space
  blocks.forEach((block,i)=>block.forEach(([kind,u,v,yaw=0,level=0],j)=>{
    for(const k of kind==='fence'?[-1,0,1]:[0]){
      const x=u+2.158*k*cos(yaw),z=v-2.158*k*sin(yaw)
      const hit=space.ground(x,z,level+.16,undefined,false)
      if(!hit.body||Math.abs(hit.height-level)>.19)continue
      const y=hit.height+finishHeight(hit.body)
      out.push({kind,x,y,z,yaw,id:'block-'+i+'-'+j+'-'+(k+1),zone:i+1})
    }
  }))
  lintels.forEach(([u,v,yaw,rise,top],i)=>{
    const x=u+(rise+.391)*sin(yaw),z=v+(rise+.391)*cos(yaw)
    out.push({kind:'hanging',x,y:top-1.49,z,yaw,id:'tea-'+i,zone:3})
  })
  caps.forEach(([zone,u,v,base,yaw],i)=>{
    const b=space.near(u,v).find(p=>p.feature==='roof'&&p.surface==='tile'&&
      Math.abs(p.bottom-base)<.5&&Math.abs(p.x-u)<.01&&Math.abs(p.z-v)<.01)
    if(!b)return
    const x=b.x+(b.hd-.107)*sin(yaw),z=b.z+(b.hd-.107)*cos(yaw)
    out.push({kind:'tile',x,y:b.height(x,z)-.024,z,yaw,id:'eave-'+i,zone})
  })
  return out
}
