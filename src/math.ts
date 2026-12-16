import { Vector3 } from 'three'
export const PI=Math.PI, TAU=PI*2, half=PI/2
export const {sin,cos,abs,min,max,hypot,sqrt,atan2}=Math
export const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x))
export const sat=(x:number)=>clamp(x,0,1)
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t
export function smooth(a:number,b:number,x:number){const t=sat((x-a)/(b-a));return t*t*(3-2*t)}
export const damp=(x:number,y:number,k:number,dt:number)=>mix(x,y,1-Math.exp(-k*dt))
export const angle=(x:number)=>atan2(sin(x),cos(x))
export const turn=(x:number,y:number,k:number,dt:number)=>x+angle(y-x)*(1-Math.exp(-k*dt))
export type Pt=[number,number,number]
export type XZ=[number,number]
export const vec=(x=0,y=0,z=0)=>new Vector3(x,y,z)
export const rgb=(c:number):Pt=>[(c>>16&255)/255,(c>>8&255)/255,(c&255)/255]
export const tint=(c:number,k:number)=>{
  return Math.min(255,(c>>>16)*k)<<16|Math.min(255,((c>>8)&255)*k)<<8|Math.min(255,(c&255)*k)
}
export function blend(c:number,d:number,t:number){
  const n=1-t
  return ((c>>16)*n+(d>>16)*t)<<16|(((c>>8)&255)*n+((d>>8)&255)*t)<<8|((c&255)*n+(d&255)*t)
}
export function random(seed:number){
  return ()=>{
    seed=(seed+0x6D2B79F5)|0
    let t=Math.imul(seed^(seed>>>15),1|seed)
    t=t+Math.imul(t^(t>>>7),61|t)^t
    return ((t^(t>>>14))>>>0)/4294967296
  }
}
export const corners=(w:number,d:number,k:number):XZ[]=>[
  [-w/2+k,-d/2],[w/2-k,-d/2],[w/2,-d/2+k],[w/2,d/2-k],
  [w/2-k,d/2],[-w/2+k,d/2],[-w/2,d/2-k],[-w/2,-d/2+k]]
export function ring(x:number,z:number,r:number,n:number,phase=0,rz=r):XZ[]{
  return Array.from({length:n},(_,i)=>[x+r*cos(phase+i*TAU/n),z+rz*sin(phase+i*TAU/n)])
}
export function chaikin(poly:XZ[],rounds=1,closed=false):XZ[] {
  let pts=poly
  for(let i=0;i<rounds;i++){
    const out:XZ[]=closed?[]:[pts[0]]
    for(let j=0;j<pts.length-(closed?0:1);j++){
      const a=pts[j],b=pts[(j+1)%pts.length]
      out.push([mix(a[0],b[0],.25),mix(a[1],b[1],.25)],[mix(a[0],b[0],.75),mix(a[1],b[1],.75)])
    }
    if(!closed)out.push(pts[pts.length-1])
    pts=out
  }
  return pts
}
// Same orthographic projection as the source illustration, centered on the lotus.
export function project(x:number,z:number,y=0):XZ{
  return [850+3.5*(.83205*x+.5547*z),558+3.5*(.572*(-.5547*x+.83205*z)-.82025*y)]
}
export function groundAtPixel(u:number,v:number,y=0):XZ{
  const a=(u-850)/3.5,b=((v-558)/3.5+.82025*y)/.572
  return [.83205*a-.5547*b,.5547*a+.83205*b]
}
