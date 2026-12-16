import type {Batch} from './geometry'
import {blend,cos,PI,sin,TAU} from './math'

// Face forward is +Z. Negative local X rotation raises the forehead edge.
// The narrower tilt leaves an air gap even over the buns and hair wrap.
// The same plane carries both the outer rim and the inset emblem.
export const haloDesigns=[
  {pitch:-.338,roll:-.096,y:1.670,z:-.018,core:0xfff2d2,rim:0xffce9a,gain:.74},
  {pitch:-.316,roll:.106,y:1.671,z:-.017,core:0xfffcfa,rim:0xfd6870,gain:.86},
  {pitch:-.392,roll:-.116,y:1.683,z:-.019,core:0xe6e6f5,rim:0x9599ba,gain:.61},
  {pitch:-.387,roll:-.142,y:1.681,z:-.018,core:0xff4a47,rim:0xf1383a,gain:.31}
]

// A rolled cross section gives the design a real edge in profile. The outer
// two samples carry a coloured rim, even under the brighter midday light.
export function studentHalo(b:Batch,role:number){
  const d=haloDesigns[role]
  const cp=cos(d.pitch),sp=sin(d.pitch),cr=cos(d.roll),sr=sin(d.roll)
  function ring(edges:number,yaw:number,radius:number,width:number,thickness:number,band:number){
    const base=b.count,h=.5*band+.5
    const profile=[
      [1,0,0],[h,.81,.04],[band,.955,.97],[0,1,1],[-band,.955,.97],[-h,.81,.04],
      [-1,0,0],[-h,-.81,.04],[-band,-.955,.97],[0,-1,1],[band,-.955,.97],[h,-.81,.04]
    ]
    const stride=profile.length
    for(let i=0;i<edges;i++){
      const a=i*TAU/edges+yaw,s=sin(a),c=cos(a)
      for(const [u,v,glow] of profile){
        const r=radius+u*width,x=s*r,z=c*r
        const y=cp*v*thickness-sp*z
        const scale=1/Math.hypot(u*thickness,v*width)
        const nx=s*u*thickness*scale,ny=v*width*scale,nz=c*u*thickness*scale
        const ry=cp*ny-sp*nz
        b.point(cr*x-sr*y,d.y+sr*x+cr*y,d.z+sp*v*thickness+cp*z,
          cr*nx-sr*ry,sr*nx+cr*ry,sp*ny+cp*nz,
          blend(d.rim,d.core,glow),28,u,d.gain*(.12+.88*glow))
      }
    }
    for(let i=0;i<edges;i++){
      const a=base+i*stride,beyond=base+((i+1)%edges)*stride
      for(let k=0;k<stride;k++){
        const j=(k+1)%stride
        b.face(a+k,beyond+k,beyond+j)
        b.face(a+k,beyond+j,a+j)
      }
    }
  }
  if(role===0)ring(80,0,.143,.014,.0045,.74)
  else if(role===1)ring(80,0,.148,.015,.0038,.87)
  else if(role===2)ring(8,PI/8,.145,.014,.0048,.46)
  else{
    ring(80,0,.151,.0075,.0035,.73)
    ring(4,PI*.134,.08,.016,.0034,.78)
  }
}
