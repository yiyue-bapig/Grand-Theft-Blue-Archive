import type {Vector3} from 'three'
import type {City} from './city'
import type {Body} from './space'
import type {Course} from './challenges'
import {clearance} from './room-boundary'
import {abs,cos,hypot,PI,random,sin,vec} from './math'

export type Perches={a:Vector3,b:Vector3,bend:number,lift:number}
export type Eave={roof:Body,x:number,z:number,span:number,trim:number}
export type Verge={at:Vector3,dx:number,dz:number,petals:boolean}

// Both ends of each short flight lie outside the driving lane. Locations
// leave the park's ground doves, feeding plaza and lake silhouettes alone.
const pairs=[
  [-11.5,-4,-20,-5],[-17,-31,-16,-39],[-24,-58.24,-35,-58.21],
  [20,-69.44,30,-69.44],[83,-69.44,93,-69.44],
  [-114.13,-106.39,-114.16,-115.48],[-147.98,-160.48,-156.33,-154.9],
  [-191.73,-95.64,-193.28,-84.7],[-106.87,6.58,-98.88,6.12],
  [166.9,-87.27,176.22,-87.09],[200.71,-6.26,200.51,2.89],
  [140.2,14.12,142.25,26.83],[127.73,-34.17,127.73,-42.6],
  [-114.8,117.44,-112.48,126.31],[11.84,93.8,20.4,97.5]
]
// Body centre, distance across the roof (fraction of half-depth), half
// patrol length and finish height. Avoid the rooftop course, helipads,
// rooftop machinery and roof ridges. The first path is on wooden slats.
const runs=[
  [-33.02,-44.51,.49,2.81,-.008],[-74.66,-72.33,.39,2.68,-.016],
  [-53.51,-110.57,.32,2.01,-.017],[-130.75,32.16,.17,3.08,-.026],
  [69.3,-115.5,.78,3.13,-.014],[126.63,-7.77,.78,3.48,-.014],
  [-100.37,117.63,.78,2.34,-.014]
]
const hand=vec()
// Read the already registered courses once when choosing sites. No
// colliders, route annotations or repeated queries are needed at runtime.
function marker(courses:readonly Course[],x:number,y:number,z:number,r:number){
  for(const course of courses){
    const a=course.start
    if(abs(y-a[1])<2&&(x-a[0])**2+(z-a[2])**2<(r+2.28)**2)return true
    for(const p of course.points){
      const [u,v,w]=p.pos
      if(abs(v-y)<2&&(x-u)**2+(z-w)**2<(r+p.radius+.18)**2)return true
    }
  }
  return false
}
function nearDoor(city:City,x:number,y:number,z:number,r:number){
  for(const a of city.actions){
    const radius=r+(a.kind==='door'?2.47:.84)
    if(abs(y-a.pos.y)<1.86&&((x-a.pos.x)**2+(z-a.pos.z)**2<radius**2||
        (x-a.to.x)**2+(z-a.to.z)**2<radius**2))return true
  }
  return false
}

function perch(city:City,x:number,z:number,courses:readonly Course[]){
  const {height:y,body}=city.space.ground(x,z,.46,undefined,false)
  if(!body||y<-.12||body.surface==='road'||body.feature!=='ground'&&body.feature!=='platform'||
     city.space.obstacle(x,y+.074,z,.27,2.17)||nearDoor(city,x,y,z,.48)||marker(courses,x,y,z,.16))return
  // A painted kerb is wider than the driving surface collider.
  for(const b of city.space.near(x,z))if(b.surface==='road'&&b.contains(x,z,.68))return
  const p=vec(x,y+(body.surface==='paving'?.018:body.surface==='wood'?.011:.005),z)
  if(city.inside(p)||city.parking.some(c=>c.pos.distanceToSquared(p)<6.5))return
  return p
}

// Use the same path for clearance, motion, shadow and regression probes.
export function flightPoint(r:Perches,u:number,out:Vector3){
  const {a,b}=r,x=b.x-a.x,z=b.z-a.z
  const arc=sin(PI*u),bend=r.bend*arc/hypot(x,z),along=u-.073*sin(2*PI*u)
  return out.set(a.x+along*x+bend*z,a.y+(b.y-a.y)*u+r.lift*arc*(1+.197*cos(PI*u)),
    a.z+along*z-bend*x)
}

export function roosts(city:City,courses:readonly Course[]=[]){
  const result:Perches[][]=[]
  for(const [x,z,xx,zz] of pairs){
    const paths:Perches[]=[]
    for(const [u,v] of [[0,0],[.68,.24],[-.61,.32],[.13,-.67]]){
      const a=perch(city,x+u,z+v,courses),b=perch(city,xx+u,zz+v,courses)
      if(!a||!b)continue
      const path={a,b,bend:2.38+u*.37,lift:3.79+u*.58-v*.24}
      let route=false
      for(const k of [1,-1,.37]){
        path.bend=k*(2.38+u*.37)
        route=true
        for(let i=1;i<48;i++){
          const p=flightPoint(path,i/48,hand)
          if(city.space.obstacle(p.x,p.y+.04,p.z,.32,.44)||clearance(city,p.x,p.y,p.z)<.38){route=false;break}
        }
        if(route)break
      }
      if(route)paths.push(path)
    }
    if(paths.length>=2)result.push(paths)
  }
  return result
}

export function eaves(city:City){
  const result:Eave[]=[]
  for(const [x,z,ratio,span,trim] of runs){
    const roof=city.space.near(x,z).find(b=>b.active&&b.feature==='roof'&&
      abs(b.x-x)<.06&&abs(b.z-z)<.06)
    if(!roof)continue
    const X=roof.x+roof.hd*ratio*roof.s,Z=roof.z+roof.hd*ratio*roof.c
    let ok=true
    for(let i=-24;i<=24&&ok;i++)for(const side of [-.19,0,.19]){
      const u=(span+.31)*i/24
      const a:number=X+roof.c*u+roof.s*side,b:number=Z-roof.s*u+roof.c*side
      const y=roof.height(a,b)
      if(!roof.contains(a,b,-.04)||city.space.ground(a,b,y+.24,undefined,false).body!==roof||
         city.space.obstacle(a,y+.027,b,.132,.675,roof)||nearDoor(city,a,y,b,.25)||
         city.inside(hand.set(a,y+.112,b))){ok=false;break}
    }
    if(ok)result.push({roof,x:X,z:Z,span,trim})
  }
  return result
}

// Sparse deposits along the outer tyre line leave the centre markings
// open. Do not add emitters or disturb the city's shared random stream.
export function verges(city:City,courses:readonly Course[]=[]){
  const rand=random(815023),sites:Verge[]=[]
  const add=(x:number,z:number,dx:number,dz:number,petals:boolean,road:boolean)=>{
    const {height:y,body}=city.space.ground(x,z,.43,undefined,false)
    if(!body||y<-.117||body.feature!=='ground'||road&&body.surface!=='road'||
       nearDoor(city,x,y,z,2.24)||marker(courses,x,y,z,2.24)||city.space.obstacle(x,y+.067,z,.59,.95)||
       city.inside(hand.set(x,y+.1,z))||sites.some(s=>s.at.distanceToSquared(hand)<4**2))return
    sites.push({at:vec(x,y,z),dx,dz,petals})
    return true
  }
  for(const street of city.roads){
    const pts=street.points
    let next=6,side=1
    for(let i=1;i<pts.length+(street.loop?1:0);i++){
      const [x,z]=pts[i-1],[xx,zz]=pts[i%pts.length],d=hypot(xx-x,zz-z)
      if(d<.001)continue
      const dx=(xx-x)/d,dz=(zz-z)/d
      while(next<d){
        const offset=side*(street.width*.5-.91-.39*rand())
        const a=x+dx*next,b=z+dz*next
        const petals=(a< -89&&b> -48||abs(a)<48)&&rand()<.6
        // Prefer the opposite wheel track to scattering over a marker.
        const u=dz*offset,v=-dx*offset
        if(!add(a+u,b+v,dx,dz,petals,true)&&!add(a-u,b-v,dx,dz,petals,true)){
          const m=a+3.84*dx,n=b+3.84*dz
          if(!add(m+u,n+v,dx,dz,petals,true))add(m-u,n-v,dx,dz,petals,true)
        }
        next+=12+rand()*10
        side=-side
      }
      next-=d
    }
  }
  // A few off-road pockets on the walks, distinct from the existing
  // canopy particles. They also react to a passing bicycle or rotor.
  for(const [x,z,a,p] of [[-5.82,-3.68,.18,1],[3.19,-13.67,.15,1],
      [-21,-32.61,.65,0],[22.75,1.96,1.71,1],[-31,-105,.12,0],
      [-118.5,-6.08,1.3,1],[-122,119.2,.42,0],[10.73,124.37,1.36,0]]){
    add(x,z,cos(a),sin(a),!!p,false)
  }
  return sites
}
