import type {City} from './city'
import type {Body} from './space'
import {deck} from './climate-surfaces'
import {wideImpact} from './gear-profile'
import {WATER} from './render'
import {abs,cos,hypot,min,random,sin,smooth,TAU,vec} from './math'
import {Mark,type PulseDraw} from './world-pulse-draw'
import type {PulseEntry} from './world-pulses'

// Each curl follows its own strip of pavement. The strip stops at the
// first wall or missing tread, even if another deck lies just beyond it.
type Curl={
  dx:number;dz:number;phase:number;reach:number;delay:number;life:number
  size:number;alpha:number;profile:number[]
}
const stride=.26
const supports=(b:Body|null):b is Body=>!!b&&(
  b.feature==='ground'||b.feature==='platform'||b.feature==='stairs'||b.feature==='roof')

export class GroundDust{
  private readonly curls:Curl[]=[]
  private readonly origin=vec()
  private readonly p=vec()
  private vehicle?:Body
  constructor(city:City,e:PulseEntry){
    const {space}=city
    const o=this.origin.copy(e.b)
    if(e.patch?.body.active&&abs(e.patch.normal.y)<.12){
      o.copy(e.patch.center).addScaledVector(e.patch.normal,.17)
    }
    const floor=space.ground(o.x,o.z,o.y+.14,undefined,false)
    if(!supports(floor.body)||floor.height<WATER)return
    o.y=deck(floor.body,floor.height)
    const strength=1-smooth(1.12,2.24,e.b.y-o.y)
    if(strength<=0)return
    const touching=space.obstacle(o.x,o.y+.055,o.z,.16,.46)
    if(touching?.feature==='vehicle')this.vehicle=touching
    const rng=random(17329^Math.imul(e.seed,7193))
    const count=Math.round(20*wideImpact.scale)
    const radius=wideImpact.people-hypot(o.x-e.b.x,o.z-e.b.z)
    for(let j=0;j<count;j++){
      const phase=e.angle+TAU*(j+.78*rng())/count
      const dx=cos(phase),dz=sin(phase)
      const reach=radius*(.72+.28*rng())
      const size=(.28+.19*rng())*wideImpact.scale
      const delay=.022+.066*rng(),life=.56+.21*rng()
      const alpha=(.31+.22*rng())*strength*(this.vehicle?.54:1)
      const profile=[o.y]
      let y=o.y
      for(let d=stride;d<reach+stride;d+=stride){
        const x=o.x+dx*d,z=o.z+dz*d
        const g=space.ground(x,z,y+.26,undefined,false)
        if(!supports(g.body)||g.height<WATER)break
        const h=deck(g.body,g.height)
        if(abs(h-y)>.27||space.obstacle(x,h+.052,z,.146,.44,this.vehicle))break
        profile.push(h)
        y=h
      }
      if(profile.length>=4)this.curls.push({dx,dz,phase,reach,delay,life,size,alpha,profile})
    }
  }
  draw(city:City,draw:PulseDraw,t:number){
    const {space,studio}=city,{p,origin:o}=this
    const dry=1-.76*studio.u.wetness.value
    for(const c of this.curls){
      const f=(t-c.delay)/c.life
      if(f<=0||f>=1)continue
      const d=.21+(c.reach-.21)*(1-(1-f)**2.45)
      const remaining=(c.profile.length-1)*stride-d
      if(remaining<=.04)continue
      const x=o.x+d*c.dx,z=o.z+d*c.dz
      // Re-sample the visible tread here, without interpolating a height
      // across a stair riser or leaving a tuft floating above a removed prop.
      const base=c.profile[Math.floor(d/stride)]
      const g=space.ground(x,z,base+.26,undefined,false),b=g.body
      if(!b||!supports(b)||g.height<WATER)continue
      const h=deck(b,g.height)
      if(abs(h-base)>.27)continue
      const w=min(c.size*(.47+.68*f),remaining+.13)
      const r=w*(.32+.21*f)
      p.set(x,h+.026+.51*r,z)
      const near=smooth(.25,3.6,p.distanceToSquared(studio.camera.position))
      const fade=smooth(0,.16,f)*(1-smooth(.38,1,f))*smooth(.04,.57,remaining)
      if(near*fade<.015||space.obstacle(x,h+.048,z,w*.72,r*1.35,this.vehicle))continue
      const tone=b.surface==='sand'?0xdac6a5:b.surface==='grass'?0xbdb495:
        b.surface==='wood'?0xcbb69b:b.surface==='road'?0xbcb6ac:0xcac3b7
      draw.face(Mark.smoke,p,w,r,.11*sin(c.phase*3+f),tone,
        c.alpha*dry*near*fade,c.phase*7,f,.082)
    }
  }
}
