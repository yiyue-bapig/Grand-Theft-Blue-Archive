import type { Build } from '../geometry'
import { TAU, cos, sin, random, blend, tint, type Pt } from '../math'

// Subregions of the shared arbor atlas. Blade geometry stays fully 3D close
// to the camera, finer twigs use cutout sprays with the same gust response.
const patterns={shoot:3,lance:11,willow:10,fern:2,trail:12}
export function frond(g:Build,p:Pt,a:number,pitch:number,roll:number,w:number,len:number,
  type:keyof typeof patterns,col:number){
  const tile=patterns[type],u=(tile%4)*.25,v=Math.floor(tile/4)*.25
  const x=cos(a),z=sin(a),y=sin(pitch),t=cos(pitch)
  const q=sin(roll)*w*.5,r=cos(roll)*w*.5
  const at=(s:number,l:number):Pt=>[
    p[0]+x*l*len*t-(z*r+x*q*y)*s,
    p[1]+y*l*len+t*q*s,
    p[2]+z*l*len*t+(x*r-z*q*y)*s
  ]
  const n:Pt=[x*.648,.761,z*.648]
  const top=type==='trail'?v+.25:v,base=type==='trail'?v:v+.25
  const light=tint(col,1.116),shade=tint(col,.756)
  g.quad(at(-1,-.136),at(1,-.136),at(1,.864),at(-1,.864),col,43,
    [[u,base],[u+.25,base],[u+.25,top],[u,top]],[n,n,n,n],[shade,shade,light,light])
}
export function fern(g:Build,x:number,y:number,z:number,size:number){
  const rnd=random(Math.round(x*769+z*533))
  for(let j=0;j<9;j++){
    const a=TAU*(rnd()*.53+j)/9
    const s=size*(.61+.48*rnd())
    frond(g,[x,y,z],a,.347+.765*rnd(),(rnd()-.5)*1.6,s*.76,s,j%2?'lance':'shoot',blend(0x417257,0x85a952,rnd()))
  }
}
