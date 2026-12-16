import * as T from 'three'
import type { City } from './city'
import { Build,GeometrySet,K } from './geometry'
import { cos,sin,abs,vec,TAU,type Pt } from './math'
import { sides } from './craft'
import {chassis,crankset,pedal,steering,wheel} from './rides-cycle'
import {hull,fittings,helm,pointer,dialTilt,dialY,dialZ,dialX,outboard,throttle} from './rides-launch'
import {skin} from './rides-forms'
import {compact} from './build-mode'

const ink=0x202936

// One draw call per articulated part, sharing the environment shader.
export function part(city:City,parent:T.Group,name:string,p:Pt,fn:(g:Build)=>void){
  const obj=new T.Group()
  obj.name=name
  obj.position.set(...p)
  const set=new GeometrySet(city.space,city.studio.atlas,true)
  fn(new Build(set))
  set.finish(city.studio.scenery,obj)
  parent.add(obj)
  return obj
}

export interface RideRig {
  root:T.Group
  helm?:T.Object3D
  seat:T.Vector3
  pose:(steer:number,wheel:number,phase:number,riding:boolean,t:number,speed:number,stand?:number)=>void
}

// Switch only at a small projected size. Sample the current quality when
// rendering so a parked bicycle follows settings changes too.
export function levels(city:City,near:T.Group,at:number,draw:(g:Build)=>void){
  const outer=new T.Group(),lod=new T.LOD()
  outer.name=near.name
  const far=part(city,outer,'远景',[0,0,0],draw)
  lod.addLevel(near,0)
  lod.addLevel(far,at,.135)
  const select=lod.update.bind(lod)
  // Reflection cameras may choose another LOD. Preserve hysteresis from
  // the last main view to prevent the mirror from toggling the real rig.
  let distant=false
  lod.update=camera=>{
    const q=city.studio.quality
    const lens=camera as T.PerspectiveCamera
    const zoom=lens.isPerspectiveCamera?Math.max(1,Math.tan(Math.PI*26/180)/Math.tan(Math.PI*lens.fov/360)):1
    const main=camera===city.studio.camera
    const range=q===2?(compact?1.56:2):q===1?(compact?.92:1):.74
    const scale=compact&&!main&&lens.isPerspectiveCamera?.61:1
    if(main)far.visible=distant
    lod.levels[1].distance=outer.userData.ridden?Infinity:at*range*scale*zoom
    select(camera)
    if(main)distant=far.visible
  }
  outer.add(lod)
  city.dynamic.add(outer)
  return outer
}

export function distantCycle(g:Build,paint:number){
  for(const s of sides){
    const rings=[[-.022,.266],[0,.302],[.022,.266],[0,.243]].map(([x,r])=>
      Array.from({length:16},(_,j):Pt=>[x,.3+r*cos(j*TAU/16),.478*s+r*sin(j*TAU/16)]))
    skin(g,rings,[[ink,K.rubber],[ink,K.rubber],[0xdad6bd,K.car],[0xdad6bd,K.car]],true,true)
    g.rod([0,.3,s*.478],[0,.724,s>0?.35:-.102],.034,paint,K.car,6)
  }
  g.rod([0,.3,-.478],[0,.3,.094],.021,paint,K.car,5)
  g.rod([0,.3,.06],[0,.718,-.11],.032,paint,K.car,5)
  g.rod([0,.3,.06],[0,.463,.261],.033,paint,K.car,5)
  g.rod([0,.463,.261],[0,1.07,.325],.027,paint,K.car,5)
  for(const s of sides){
    g.rod([0,1.066,.325],[s*.236,1.104,.255],.017,0xb6c3ca,K.car,5)
    g.rod([s*.212,1.104,.255],[s*.324,1.104,.219],.021,0x93402b,K.wood,5)
    g.rod([0,.3,-.478],[s*.07,.679,-.596],.009,0xb6c3ca,K.car,4)
    for(let j=0;j<8;j++)g.rod([0,.3,.478*s],[0,.3+.263*cos(j*TAU/8),.478*s+.263*sin(j*TAU/8)],.003,0x9dabbc,K.plain,3)
  }
  g.box(0,.674,-.505,.157,.022,.389,0xa75a36,K.wood)
  g.oval(0,.771,-.138,.12,.044,.137,0x7a3c2f,K.wood,7,4)
  g.tube([-.16,.752,-.529],[.16,.752,-.529],.085,.085,0xae4b3c,7,K.cloth)
  g.post(0,.698,.556,.153,.214,0xb97342,8,K.wood,.193)
  g.oval(0,.925,.556,.108,.061,.12,paint,K.cloth,6,3)
}
function distantLaunch(g:Build,paint:number){
  const stations=[[-1.717,.213,.49],[-1.636,.49,.468],[-1.25,.68,.403],[-.37,.764,.359],
    [.441,.741,.372],[.922,.659,.46],[1.218,.521,.511],[1.477,.32,.612],[1.744,.02,.755]]
  const span=(k:number,d:number)=>sides.flatMap(s=>
    (s<0?stations:[...stations].reverse()).map(([z,w,y]):Pt=>[s*w*k,y*d,z*(.9+.1*d)]))
  skin(g,[span(.8,-.26),span(.937,.133),span(1,.878),span(1,.95),span(1,1),span(.877,.986),span(.77,.20)],
    [[0x712f22,K.wood],[paint,K.car],[0xd39153,K.gold],[0x783d22,K.wood],[0x783d22,K.wood],[0x924c2f,K.wood]])
  skin(g,[-1,1].map(s=>stations.map(([z,w,y]):Pt=>[s*w*.91,z>1||z<-1.4?y:.09,z])),[[0xb76c3f,K.wood]],false)
  g.bevel(0,.264,-.309,1.213,.153,.437,0x9d3e2e,K.wood,.05)
  g.post(0,.098,.487,.144,.614,paint,7,K.car,.235)
  g.rod([0,.06,1.581],[0,.779,1.757],.053,0xb74527,K.wood,6)
  g.box(0,.265,-1.037,1.15,.061,.31,0xaa6436,K.wood)
  for(const s of sides)for(const z of [-.988,.21])g.oval(s*.786,.174,z,.058,.117,.058,0xd5b697,K.rubber,6,3)
  g.post(.345,.391,-1.37,.036,.495,0xa96343,5)
  g.post(.345,.869,-1.37,.098,.153,0xffc365,7,K.lamp)
  g.post(.345,1.019,-1.37,.123,.122,paint,7,K.car,.014)
  g.bevel(0,.044,-1.679,.448,.411,.284,paint,K.car,.085)
}

const axle=.478, tyre=.3, crank=.134
export function bicycle(city:City,paint:number):RideRig {
  const root=new T.Group()
  root.name='风荷 · 自行车'
  const hub:Pt=[0,tyre,-axle]
  const rear=part(city,root,'后轮',hub,wheel)
  part(city,root,'低跨车架',[0,0,0],g=>chassis(g,paint))
  const kick=part(city,root,'脚撑',[-.041,.287,-.174],g=>{
    g.rod([0,0,0],[-.146,-.268,-.108],.009,ink,K.car)
    g.bevel(-.146,-.272,-.108,.035,.017,.069,ink,K.rubber,.006)
  })
  const gear=part(city,root,'曲柄',[0,.3,.062],g=>crankset(g,paint))
  const pedals=sides.map(s=>part(city,gear,'脚踏',[s*.138,s*crank,0],pedal))
  const fork=part(city,root,'车把',[0,0,.35],frame=>steering(frame.at(0,0,-.35),paint))
  const front=rear.clone()
  front.name='前轮'
  front.position.z=axle-.35
  fork.add(front)
  return {root:levels(city,root,87,g=>distantCycle(g,paint)),seat:vec(0,.552,-.115),pose(steer,wheel,phase,riding,_t,_speed,stand){
    fork.rotation.y=steer*.27
    rear.rotation.x=front.rotation.x=wheel
    gear.rotation.x=phase
    for(const p of pedals)p.rotation.x=-phase
    kick.rotation.x=(stand??(riding?1:0))*1.13
  }}
}
export function launch(city:City,paint:number):RideRig{
  const root=new T.Group()
  root.name='采莲 · 电动游船'
  part(city,root,'平底船身',[0,0,0],g=>{
    hull(g,paint)
    fittings(g,paint,true)
  })
  const drive=part(city,root,'电动舷外机',[0,0,-1.712],g=>outboard(g,paint))
  const lever=part(city,root,'航速杆',[-.312,.607,.437],throttle)
  const wheel=part(city,root,'舵轮',[0,.686,.112],g=>helm(g,paint))
  wheel.rotation.order='XZY'
  wheel.rotation.x=-.27
  const dials=sides.map(s=>part(city,root,s<0?'航速表':'舵角表',
    [s*dialX,dialY+.021*cos(dialTilt),dialZ-.021*sin(dialTilt)],g=>pointer(g,s>0)))
  return {root:levels(city,root,108,g=>distantLaunch(g,paint)),helm:wheel,seat:vec(0,.133,-.282),pose(steer,_wheel,_phase,_riding,_t,speed){
    wheel.rotation.z=-steer*.95
    drive.rotation.y=-.41*steer
    lever.rotation.x=Math.max(-.31,Math.min(.46,speed*(speed<0?.114:.048)))
    dials[0].rotation.set(-dialTilt,2.16-abs(speed)*.3888,0,'XYZ')
    dials[1].rotation.set(-dialTilt,steer*1.81,0,'XYZ')
  }}
}
