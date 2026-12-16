import {FX,Stamps} from './effects-batch'
import {compact,lite} from './build-mode'
import {cos,sin,smooth,min,max,TAU} from './math'
import type {Outlet,Vent,Anchor} from './street-craft-sites'

const cyan=0xc5eaf9,silver=0xe2f7ff
const fraction=(x:number)=>x-Math.floor(x)
const pieces=compact?2:lite?3:4

// A coherent jet leaves the pipe lip horizontally. Join successive points on
// its ballistic arc, right up to the point where it strikes the drain cover.
export function runoff(fx:Stamps,a:Outlet,time:number,flow:number,wind:number){
  const {p,land:q,key,duration:d}=a
  const dx=q.x-p.x,dz=q.z-p.z,dy=q.y-p.y
  const fullness=.82+.115*sin(7.51*time+84*key)+.065*sin(18.3*time+key*55)
  const heavy=a.pipe&&flow>.28
  if(heavy){
    const width=(.014+.025*flow)*fullness
    for(let j=0;j<pieces;j++){
      const u=j/pieces,v=(j+1)/pieces
      fx.stream(p.x+dx*u,p.y+dy*u*u,p.z+dz*u,
        dx/pieces,dy*(v*v-u*u),dz/pieces,width*(1-u*.55),(.58+.32*flow)*fullness)
    }
  }
  // Analytic phases are independent of the frame rate and of culling.
  // The secondary splash starts exactly where the leading drop ended.
  const count=heavy?2:flow>.57?compact?2:3:1
  const period=heavy?.22+key*.09:d+.47+key*1.056
  const side=a.pipe?0:wind*.096
  const x=q.x+side,z=q.z+side*.268
  for(let i=0;i<count;i++){
    const age=period*fraction(time/period+key*13+i/count)
    if(age<d&&!heavy){
      const u=age/d,k=u*u
      const tx=dx*u+side*k,tz=dz*u+side*k*.268
      const r=.018+.011*flow
      fx.add(FX.drop,p.x+tx,p.y+dy*k,p.z+tz,r,r*(1.37+3.76*u),
        fx.angle(dx+side*2*u,dy*2*u,dz+side*.536*u),silver,flow*.88)
      if(!compact&&u>.17)fx.add(FX.drop,p.x+tx-.008,p.y+dy*k+.133*u,p.z+tz,
        r*.58,r*.84,0,cyan,flow*.66)
      continue
    }
    const flight=heavy?age:age-d
    const k=flight/(.203+.051*flow)
    if(k>=1)continue
    const rise=4*k*(1-k),r=.039+.231*k
    if(!a.pipe||i===0)fx.add(FX.ring,x,q.y+.013,z,r,r*.84,key*TAU,cyan,.74*flow*(1-k))
    const spray=compact?2:3
    for(let j=0;j<spray;j++){
      const angle=TAU*(key+.17*i+j/spray)
      const v=(.25+.092*sin(angle*13.72))*k
      const y=q.y+(.052+.057*flow)*rise*(1+.33*cos(angle*3.36))
      fx.add(FX.drop,x+v*cos(angle),y,z+v*sin(angle),.014,.024,angle,silver,.83*flow*(1-k*k))
    }
  }
  if(heavy)fx.add(FX.foam,q.x,q.y+.009,q.z,.126,.074,-a.yaw,silver,.79*flow*fullness)
}

export function steam(fx:Stamps,a:Vent,time:number,wind:number,humidity:number){
  const {p,key,tea,hood}=a
  const n=tea||hood?compact?4:7:compact?6:11
  const phase=key*21.74,timeScale=time*(tea?.764:.478)
  const pulse=.66+.24*sin(time*1.61+phase)+.1*sin(time*4.11+phase)
  const strength=(tea?.36:.32)*pulse*(.704+.296*humidity)
  for(let i=0;i<n;i++){
    const t=fraction(timeScale+key+i/n)
    const u=(tea?.46:hood?.362:1.88)*t
    const dx=u*wind*t*(tea?.37:.842)
    const sway=(tea?.025:.139)*sin(phase+u*8.62+time*1.95)
    const width=tea?.033+.077*t:hood?.063+.092*t:.149+.345*t
    const alpha=strength*smooth(.0,.139,t)*(1-smooth(.238,1,t))
    const plume=hood?cos(a.yaw)*(.028+.402*t):0
    fx.add(FX.steam,p.x+sway+dx,p.y+u,p.z+plume+.31*dx+.48*sway,width,width*1.65,
      -.27*wind*t,tea?0xfff4d1:0xd3e7f9,alpha)
  }
}

export function beacon(fx:Stamps,a:Anchor,time:number,night:number){
  const phase=fraction(time*.587+a.key*.29)
  const k=min(1,max(0,1-Math.abs(phase-.334)*12.8)+max(0,1-Math.abs(phase-.536)*9.5))
  if(k<.04)return
  const {x,y,z}=a.p,r=.41+.37*k
  fx.add(FX.glow,x,y,z,r,r,0,0xff4726,k*(.514+.446*night))
  fx.add(FX.glint,x,y,z,r*.321,r*.129,.12,0xffcb78,k*.807)
}
