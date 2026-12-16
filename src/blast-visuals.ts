import type {City} from './city'
import type {PulseEntry} from './world-pulses'
import {Mark,type PulseDraw} from './world-pulse-draw'
import {cos,max,min,sin,smooth,vec} from './math'

// All positions are evaluated from the event clock, including in photo mode.
// Draw through the existing instanced mesh and reuse its noise texture.
export class BlastVisuals {
  private p=vec()
  private q=vec()
  private center=vec()
  private normal=vec()
  constructor(private city:City,private draw:PulseDraw){}
  private get light(){return this.city.studio.final.uniforms.burstLight.value}
  reset(){this.light.w=0}
  trail(e:PulseEntry,t:number,wind:number){
    const {a,b,angle,len,delay,side,up}=e
    const {p,draw}=this
    const count=min(104,max(5,Math.ceil(len*4.1)))
    const end=min(count,Math.ceil(t*count/delay))
    for(let j=max(1,Math.floor((t-1.14)*count/delay));j<end;j++){
      const f=j/count,age=t-delay*f,phase=angle+j*1.34
      const u=age/(.93+.17*cos(phase))
      if(u>=1||u<0)continue
      const r=(.204+.31*u+.075*sin(u*3.14))*(1+.17*cos(phase*1.58))
      p.lerpVectors(a,b,f).addScaledVector(side,r*.27*sin(phase+u*2))
        .addScaledVector(up,r*.22*cos(phase*.78+u))
      p.y+=u*(.28+.17*u)
      p.x+=wind*u*(.21+.38*u)
      const near=smooth(.38,3.2,p.distanceToSquared(this.city.studio.camera.position))
      const density=near*smooth(.14,1.45,len*f)*(1-smooth(.07,1,u))
      draw.face(Mark.smoke,p,r,r*1.13,.33*sin(phase+u),j%3?0xded9cb:0xc1bdb7,
        density*(.47+.11*cos(phase)),phase,u,.072)
    }
    if(t>=delay)return
    p.lerpVectors(a,b,t/delay)
    draw.face(Mark.glow,p,.48,.48,0,0xff912d,.54,angle,0,.048)
    draw.face(Mark.burst,p,.144,.128,angle,0xffefb3,.95,angle,t,.019)
  }
  private place(e:PulseEntry,r:number){
    const {p,q,normal}=this
    if(e.patch?.body.active){
      const gap=q.subVectors(p,e.patch.center).dot(normal)
      if(gap<r*.65)p.addScaledVector(normal,r*.65-gap)
    }
    p.y=max(e.floor+.46*r,p.y)
  }
  render(e:PulseEntry,age:number,wind:number){
    if(age<0||age>3.42||!e.hit||e.surface==='air')return
    const {angle,b,patch}=e
    const {center,p,q,normal,draw}=this
    const water=e.surface==='water'
    const distance=b.distanceToSquared(this.city.studio.camera.position)
    const view=.36+.64*smooth(.6,16,distance)
    const multi=e.vehicle
    if(patch?.body.active)normal.copy(patch.normal)
    else if(water)normal.set(0,1,0)
    else normal.copy(e.dir).negate()
    center.copy(b).addScaledVector(normal,.27)
    center.y=max(center.y,e.floor+.16)
    // Select a single dominant local wash for overlapping events.
    const flash=(1-smooth(.034,.29,age))*.85+.42*(1-smooth(.12,.63,age))
    const energy=flash*(water?.33:multi?.73:1)*view
    if(energy>this.light.w)this.light.set(center.x+.36*normal.x,center.y+.57,center.z+.36*normal.z,energy)
    if(water){
      // A broken fan of spray, followed by falling beads and cooler mist.
      for(let j=0;j<16;j++){
        const u=(age-.011*(j%4))/(1.02+.18*sin(j*4.17))
        if(u<0||u>=1)continue
        const phi=angle+j*2.4,spread=(.49+.39*cos(phi*3.49))*(1+2*u)
        const h=(1.78+.99*sin(j*4.93))*4*u*(1-u)
        p.set(b.x+spread*cos(phi)*u,b.y+h,b.z+spread*sin(phi)*u)
        const r=(.17+.28*u)*(.9+.26*sin(phi))
        draw.face(Mark.smoke,p,r,r*2.15,.3*cos(phi),0xf4ffff,
          .76*view*(1-smooth(.19,1,u)),phi,u,.167)
        p.y+=r*.78
        draw.face(Mark.drop,p,.026,.065,.53*cos(phi),0xe1f6ff,.91*(1-u),phi,u,.026)
      }
      return
    }
    // A vehicle already supplies a second, much longer fire and smoke pass.
    const count=multi?4:distance>2500?8:13
    const size=multi?.68:1
    for(let j=0;j<count;j++){
      const phi=angle+j*2.39996
      const t=age-.019*(j%5)
      const life=multi?1.05:2.73+.52*cos(phi*1.37)
      if(t<0||t>=life)continue
      const u=t/life,s=1-(1-min(1,t/.48))**3
      const core=j%4===0
      const reach=size*(core?.34:.93+.47*cos(phi*2.67))*s
      const lift=(core?1.46:.61+.48*sin(phi*1.71))*s
      const r=size*(.26+.82*s+.65*u)*(.94+.23*sin(phi*3.43))
      p.copy(center)
      p.x+=cos(phi)*reach+wind*u*(.44+.98*u)
      p.z+=sin(phi)*reach+.22*wind*u
      p.y+=size*(lift+u*(2.46+.72*sin(phi*1.27)))
      this.place(e,r)
      const fade=(1-smooth(.21,.97,u))*view
      draw.face(Mark.plume,p,r,r*(1+.29*u),.51*sin(phi+u*3.2),
        j%3?0xbeb7ad:0x78787c,fade*(.88+.11*cos(phi)),phi,
        min(1,t/(1.82+.36*sin(phi*1.1)))+.12*u,.235)
    }
    // Sparse outward tongues of hot grit peel away from the core, then
    // their trails stall and rise. Avoid a uniform halo around the cloud.
    if(!multi&&age<1.14&&distance<2304){
      for(let j=0;j<7;j++){
        const phi=angle+j*2.4
        const u=age-.013*(j%4)
        if(u<=0)continue
        const height=1.07+.94*cos(2.7*phi)
        for(let k=0;k<5;k++){
          const f=k*.18,local=u-.037*k
          if(local<0||local>.77)continue
          const reach=(1.33+2.47*f)*(.88+.21*sin(phi*2.7))*(1-(1-min(1,u/.27))**2)
          p.set(center.x+reach*cos(phi)+local*local*wind*.42,center.y+height*reach*.62+.46*local,
            center.z+reach*sin(phi))
          if(patch?.body.active&&q.subVectors(p,patch.center).dot(normal)<0)continue
          const r=(.34-.19*f)*(1+.96*local)
          const fade=view*(1-smooth(.07,.77,local))
          draw.face(Mark.smoke,p,r,r*1.13,phi,0x52463b,.62*fade,phi+k,local,.068)
          if(k===4)draw.face(Mark.burst,p,.105,.112,phi,0xffad48,fade*(1-smooth(0,.35,local)),phi,local,.021)
        }
      }
    }
    if(age<.47){
      p.copy(center);p.y+=.33+age*.43
      const w=size*(1.37+1.47*smooth(0,.31,age))
      draw.face(Mark.glow,p,w,w*.88,0,0xff8529,view*flash*.57,angle,age,.31)
      draw.face(Mark.burst,p,w*.86,w*.74,angle,0xffb334,
        view*(1-smooth(.014,.214,age)),angle,age,.201)
    }
    if(age>1.48)return
    const sparks=distance>2500?13:30
    for(let j=0;j<sparks;j++){
      const phi=angle+j*2.39996
      const t=age-.011*(j%6),life=.94+.45*cos(phi*2.21)
      if(t<0||t>=life)continue
      const u=t/life,r=(2.07+1.44*cos(phi*1.53))*size
      const x=cos(phi)*r,z=sin(phi)*r
      const lift=2.51+1.77*sin(phi*1.9)
      const v=(1-(1-u)**2)*1.46
      p.set(center.x+x*v,center.y+lift*v-4.78*u*u,center.z+z*v)
      if(p.y<e.floor||patch?.body.active&&q.subVectors(p,patch.center).dot(normal)<0)continue
      const fade=view*(1-smooth(.21,1,u))
      const tail=max(0,u-.058*(1-u))
      const w=(1-(1-tail)**2)*1.46
      q.set(center.x+x*w,center.y+lift*w-4.78*tail*tail,center.z+z*w)
      draw.stroke(Mark.spark,q,p,.014,0xff912c,fade)
      draw.face(Mark.glow,p,.094,.094,0,0xff6817,.76*fade,phi,u,.015)
      if(j%3===0)draw.face(Mark.chip,p,.023,.044,phi+u*15,0x392b25,fade,phi,u,.011)
    }
  }
  jolt(entries:PulseEntry[],time:number,amount:number){
    if(!amount||!entries.length)return
    const camera=this.city.studio.camera
    let push=0,roll=0
    for(const e of entries){
      if(e.style!==5||!e.hit)continue
      const t=time-e.time-e.delay
      if(t<0||t>.43)continue
      const falloff=1-smooth(2,33,e.b.distanceTo(camera.position))
      const weight=falloff*(1-smooth(.012,.43,t))*(e.surface==='water'?.45:1)
      if(weight<=0)continue
      push+=weight*(sin(t*49)*.63+sin(t*83)*.37)
      roll+=weight*sin(t*62)*cos(e.angle)
    }
    if(!push&&!roll)return
    camera.rotateX(.052*amount*max(-1,min(1,push)))
    camera.rotateZ(.032*amount*max(-1,min(1,roll)))
  }
}
