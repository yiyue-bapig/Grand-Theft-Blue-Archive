import { K, type Build } from '../geometry'
import { blend, cos, hypot, random, sin, TAU, tint, type Pt } from '../math'

type Height=(x:number,z:number)=>number
const up=(x:number,y:number,z:number):Pt=>{
  const l=hypot(x,y,z)
  return [x/l,y/l,z/l]
}

// Three layers share the same split edge. The broad centre is worn pale,
// while the lower course drops into a mossy seam below the grass.
export function gardenStone(g:Build,floor:Height,p:Pt,rim:Pt[],tone:number){
  const detail=g.detail(1),fine=g.detail(2)
  const [x,y,z]=p
  const rng=random((Math.round(x*4739+z*1716)^0x1ac6dd)>>>0)
  const r:Pt=[x,y+.013,z]
  function ringPoint(a:Pt,t:number):Pt{
    const u=x+(a[0]-x)*t,w=z+(a[2]-z)*t
    return [u,floor(u,w),w]
  }
  const centre=blend(tone,0xfef1d2,.14)
  const top=up(floor(x-.16,z)-floor(x+.16,z),.32,floor(x,z-.16)-floor(x,z+.16))
  const points=rim.map(a=>{
    const inner=ringPoint(a,.85+rng()*.088)
    const edge=ringPoint(a,.978+rng()*.04)
    const low=ringPoint(a,1.02+rng()*.047)
    inner[1]+=.039+rng()*.013;edge[1]+=.016+rng()*.012;low[1]-=.066
    const dx=edge[0]-x,dz=edge[2]-z
    const n=up(top[0]+.22*dx,top[1],top[2]+.22*dz)
    const ochre=blend(tone,0x668051,rng()*.387)
    return {inner,edge,low,n,hue:tint(ochre,.881+.187*rng())}
  })
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length]
    detail.tri(r,b.inner,a.inner,tone,K.stone,undefined,[top,b.n,a.n],[centre,b.hue,a.hue])
    detail.quad(a.inner,b.inner,b.edge,a.edge,tint(tone,1.06),K.ashlar,undefined,undefined,
      [tint(a.hue,1.135),tint(b.hue,1.11),b.hue,a.hue])
    detail.quad(a.edge,b.edge,b.low,a.low,tint(tone,.64),K.pebble,undefined,undefined,
      [tint(a.hue,.834),tint(b.hue,.724),0x57553a,0x544b32])
  }
  // Little flakes split off on the downslope. Vary the number and size with
  // an independent seed to preserve the established path and flower locations.
  const a=TAU*rng(),radius=.634+.404*rng()
  const startX=x+radius*cos(a),startZ=z+radius*sin(a)
  const count=2+Math.floor(rng()*3)
  for(let j=0;j<count;j++){
    const u=startX+rng()*.49-.245,v=startZ+rng()*.49-.245
    const rock=blend(0xe6d4aa,0x74765a,rng())
    const sz=.037+.067*rng()
    const angle=a+rng()*2.92
    const peak:Pt=[u,floor(u,v)+.019+sz*.307,v]
    const sides:Pt[]=[]
    for(let i=0;i<5;i++){
      const q=i*TAU/5,dx=(.87+rng()*.29)*sz*cos(q),dz=.715*sz*sin(q)
      const xx=u+dx*cos(angle)-dz*sin(angle),zz=v+dx*sin(angle)+dz*cos(angle)
      sides.push([xx,floor(xx,zz)-.008,zz])
    }
    for(let i=0;i<5;i++)fine.tri(peak,sides[(i+1)%5],sides[i],tint(rock,.73+.297*rng()),K.pebble)
  }
  if(rng()>.631){
    const count=1+Math.floor(rng()*4)
    for(let j=0;j<count;j++){
      const u=startX+rng()*.94-.47,v=startZ+rng()*.94-.47,b=rng()*TAU
      const dx=cos(b)*.092,dz=sin(b)*.092
      const tip=(a:number,s:number,h:number):Pt=>{
        const xx=u+dx*a-dz*s,zz=v+dz*a+dx*s
        return [xx,floor(xx,zz)+h,zz]
      }
      const pigment=blend(0x925324,0xf2b946,rng())
      for(const side of [-1,1]){
        const wing=tip(-.18,side*.394,.014)
        fine.tri(tip(-1,0,.017),wing,tip(0,0,.043),pigment,K.hedge)
        fine.tri(wing,tip(1,0,.013),tip(0,0,.043),tint(pigment,1.181),K.hedge)
      }
    }
  }
}

// Split banks of weathered shale at steep changes of grade. Their actual
// position follows the hill triangulation, including the road-side drainage
// furrow. Everything stays inside the existing land silhouette.
export function shaleBank(g:Build,floor:Height,x:number,z:number,l:number,w:number,rng:()=>number){
  const dx=floor(x-.43,z)-floor(x+.43,z),dz=floor(x,z-.43)-floor(x,z+.43)
  const d=hypot(dx,dz)
  if(d<.331)return
  const tx=dz/d,tz=-dx/d,seed=rng()*TAU
  const tone=blend(0x687772,0xaba485,rng())
  const step=Math.ceil(l*4.26)
  const band=[
    [-1.03,-.124,0x60583a],[-.86,.033,0x6a8043],[-.641,.076,0x95a04b],
    [-.49,.134,tone],[-.336,.167,tint(tone,1.08)],[-.113,.132,tint(tone,.771)],
    [-.031,.047,tint(tone,.55)],[.114,.132,tint(tone,.98)],[.339,.102,tint(tone,1.046)],
    [.418,.071,tint(tone,.704)],[.686,.048,0x827752],[1.02,-.114,0x595b36]
  ]
  let prior:Pt[]=[]
  const face=g.detail(1)
  for(let j=0;j<=step;j++){
    const v=(j/step-.5)*2
    const shear=.133*sin(v*5.181+seed)+.049*sin(v*7.5-seed)
    const width=w*(.78+.1*cos(v*5.46+seed)-.683*v**4)
    const here:Pt[]=[]
    for(let i=0;i<band.length;i++){
      const [u,h,c]=band[i],off=v*l*.5+.054*sin(i*2.7+j*.4)
      const across=width*u+shear+.035*(rng()-.5)
      const xx=x+tx*off-tz*across,zz=z+tz*off+tx*across
      const height=(j===0||j===step)?-.102:h*(1-v**6)*(.82+.264*rng())
      const p:Pt=[xx,floor(xx,zz)+height,zz]
      here.push(p)
      if(j&&i){
        const border=i<4?tint(c,.881):band[i-1][2]
        face.quad(prior[i-1],prior[i],p,here[i-1],c,K.stone,
          [[i*.192,j*.257],[(i+1)*.192,j*.257],[(i+1)*.192,(j+1)*.257],[i*.192,(j+1)*.257]],
          undefined,[tint(border,.973),tint(c,1.036),c,border])
      }
    }
    prior=here
  }
}
