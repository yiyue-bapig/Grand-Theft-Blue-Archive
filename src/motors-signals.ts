import {Color,InstancedMesh,MeshBasicMaterial,SphereGeometry,Matrix4,Vector3} from 'three'
import type {City} from './city'
import {K} from './geometry'
import {sin,cos,PI} from './math'

// Local +Z points across the stop line into the junction. These are the
// actual approaches, including the bends at the market and the east tower.
function line(x:number,z:number,heading:number,y:number,second:boolean){
  const yaw=heading*PI/180
  // Offset the west cycle so successive lights on the avenue do not
  // all close at once.
  return {x,z,yaw,y,s:sin(yaw),c:cos(yaw),shift:(second?10:0)+(x<0?3.6:0)}
}
export const stopLines=[
  line(-103,-67.7,69,.079,true),line(-77,-64,-90,.091,true),line(-87.6,-51,-170,.079,false),
  line(123,-64,90,.091,false),line(139,-77,-44,.103,true),line(133,-51,180,.103,true)
]
export type StopLine=typeof stopLines[number]
export function phaseAt(clock:number,shift:number){
  const step=(clock+shift)%20
  return step<6.6?2:step<8.2?1:0
}
const lamp=[new Color(0xff382d),new Color(0xffbd17),new Color(0x20f496)],off=new Color(0x231e24)

// The mast and signal housings use one scenery batch, the changing lenses
// one instance buffer. No new material per head or upload per frame.
export function installSignals(city:City){
  if(!city.moving||!city.g||!city.roads.some(r=>r.name==='山海大道'))return
  const bulbs=new InstancedMesh(new SphereGeometry(1,10,6),new MeshBasicMaterial({toneMapped:false}),stopLines.length*3)
  const pose=new Matrix4(),scale=new Vector3(.151,.151,.045)
  const rig=city.moving(city.g,g=>{
    for(const [i,gate] of stopLines.entries()){
      const f=g.at(gate.x,gate.y,gate.z,gate.yaw)
      const p=f.at(-4.64,0,.42)
      p.post(0,-.18,0,.21,.38,0x373645,8,K.panel)
      p.post(0,.2,0,.107,4.82,0x35404b,8,K.panel,.072)
      p.disc(0,-.11,0,.135,5.13,'prop','metal')
      for(const y of [.29,.54,4.91])p.post(0,y,0,.115,.12,0xf6ca7b,8,K.enamel)
      p.rod([0,4.86,0],[3.53,4.86,0],.069,0x374456,K.panel,8)
      p.rod([0,4.18,0],[.87,4.86,0],.046,0x54657b,K.panel)
      const head=p.at(2.78,4.45,0)
      head.box(0,-.14,0,.103,.61,.1,0x49526a,K.panel)
      head.bevel(0,-.254,-.154,1.37,.508,.204,0xe3d1a8,K.enamel,.04)
      head.bevel(0,-.222,-.193,1.31,.444,.164,0x1d2435,K.panel,.035)
      for(let j=0;j<3;j++){
        const x=(1-j)*.426
        head.tube([x,0,-.272],[x,0,-.329],.19,.181,0x0d121c,10,K.panel)
        head.box(x,.164,-.369,.377,.032,.195,0x191b27,K.panel)
        const [u,v,w]=head.p(x,0,-.339)
        pose.makeRotationY(gate.yaw).scale(scale).setPosition(u,v,w)
        bulbs.setMatrixAt(i*3+j,pose)
      }
      f.flat(-1.9,.009,0,3.39,.18,0xf7f2df,K.line)
    }
  },false)
  rig.name='山海大道 · 交通信号'
  rig.add(bulbs)
  let previous=-1
  function tick(clock:number){
    const dark=city.studio.u?.blackout?.value>.5
    const code=dark?81:27*phaseAt(clock,3.6)+9*phaseAt(clock,13.6)+3*phaseAt(clock,0)+phaseAt(clock,10)
    if(previous===code)return
    previous=code
    for(let i=0;i<stopLines.length;i++){
      const light=dark?-1:phaseAt(clock,stopLines[i].shift)
      for(let j=0;j<3;j++)bulbs.setColorAt(i*3+j,j===light?lamp[j]:off)
    }
    bulbs.instanceColor!.needsUpdate=true
  }
  tick(0)
  return tick
}
