import type {Pattern} from './streetlife-model'
import {blend,cos,max,PI,sin,smooth,tint} from './math'
import {gaussian as bell,loft,patch,piping,sweep,type Knot} from './streetlife-curves'
import {armSkin,digits,finger,thumbLine,type Skin} from './student-rig'

import {springArm,springPalm} from './spring-template'

const leather=19,skin=2
const ring=(y:number,w:number,d:number,x:number,z=0):Knot=>[y,w,d,x,z]

// Continuous forearm with a small ridge along the ulna and a fuller
// extensor side. All sleeve cuts use the same elbow and wrist centres.
export function commonArm(p:Pattern,side:number,k:number,color:number,covered=false){
  const x=(n:number)=>n*side
  const rows:Knot[]=springArm.slice(0,covered?14:undefined).map(([y,w,d])=>{
    // Restore the volume removed underneath the player's long sleeves.
    const muscle=smooth(725,878,y),cap=1-.57*smooth(1130,1161,y)
    const radius=cap*(1+.405*muscle+.17*bell((y-902)/35)+.21*bell((y-1125)/58))
    const elbow=bell((y-960)/34)
    const centre=.218-.028*smooth(693,973,y)-.045*smooth(962,1168,y)**2
    return ring(y*.001,w*.001*radius,d*.00094*radius*(1+.21*muscle),x(centre),-.006*elbow)
  })
  loft(p.b,rows,color,skin,24,covered?26:39,.98,(u,y,z,a,c)=>{
    const radial=bell((y-.749)/.012)*max(0,-c)*.0017
      +bell((y-.943)/.019)*max(0,a*side)*.0014
      +bell((y-.962)/.012)*max(0,-c)*.0025
    const tendon=bell((y-.832)/.065)*(.0011*c*side-.00056)*a
    const warmth=.093*bell((y-.727)/.009)+.166*bell((y-.96)/.026)*(.7-.32*c)
    return [u+(radial+tendon)*a,y,z+radial*c,blend(color,0xeea492,warmth)]
  })
  p.stitch((x,y,z)=>armSkin(k,x,y,z))
}

function digitSkin(j:number,palm:number,y:number,n:number):Skin{
  const {y:root,a,b}=digits[n]
  const d=root-y
  if(d<a*.42)return [palm,j,smooth(-.008,.008,d)]
  if(d<a+b*.51)return [j,j+1,smooth(a-.0067,a+.0067,d)]
  return [j+1,j+2,smooth(a+b-.0054,a+b+.0054,d)]
}

export function commonHand(p:Pattern,side:number,k:number,color:number,glove=false){
  const b=p.b,palm=k+5,material=glove?leather:skin
  const x=side*.218
  const rows:Knot[]=springPalm.map(([h,w,d])=>{
    const blend=smooth(646,666,h)
    return ring(h*.001,w*.001*(.13+.82*blend)*(.59+.41*smooth(651,691,h)),
      d*.001*(.69+.31*blend),x+.002*side*(1-smooth(654,685,h)))
  })
  loft(b,rows,color,material,24,19,.869,(u,y,z,a,c)=>{
    const inside=max(0,-a*side)
    const thenar=.0036*inside*bell((z-.012)/.017)*bell((y-.685)/.017)
    const knuckles=.0011*max(0,a*side)*bell((y-.658)/.008)*cos(z*411+PI)
    const mound=(thenar+knuckles+.0008*bell((y-.701)/.012))*a
    const warmth=.224*bell((y-.658)/.014)+.138*inside*bell((y-.68)/.022)
    return [u+mound,y-.0023*c+.0028*c**4,z,glove?tint(color,.963+.09*a*side):blend(color,0xe99d8d,warmth)]
  })
  p.stitch((_,y)=>[palm,k+4,smooth(.699,.723,y)])
  for(let n=0;n<4;n++){
    const {x:root,y,z,a,b:length,c,r}=digits[n],j=finger(side,n),cx=root*side
    const end=y-a-length-c
    const section=(level:number,width:number):Knot=>
      ring(level,r*width,r*width*.99,cx,z)
    loft(b,[section(y+.012,1.25),section(y+.004,1.117),section(y-.003,1),
      section(y-a*.66,.935),section(y-a,1),section(y-a-.005,.95),
      section(y-a-length+.002,.9),section(y-a-length,.94),section(end+.009,.884),
      section(end+.005,.823),section(end+.002,.693),section(end+.0005,.421),section(end,.065)],
      color,material,10,17,.979,(u,h,d,q,t)=>{
        const fold=bell((h-y+a)/.0024)+.76*bell((h-y+a+length)/.002)
        const pad=.00078*max(0,-q*side)*bell((h-end-.008)/.0052)
        const tone=.148+.11*fold*max(0,-q*side)+.137*bell((h-end)/.009)
        return [u+pad*q,h,d,glove?tint(color,.95+.05*q*side-.113*fold):blend(color,0xf49a92,tone)]
      })
    // A translucent, rounded nail plate follows the distal joint. The
    // narrow radius at the tip prevents a flat squared-off silhouette.
    if(p.fine&&!glove){
      patch(b,7,7,0xffdbcd,skin,(u,v)=>{
        const w=(2*u-1)*(.47+.187*sin(PI*v)),h=end+.003+.0096*v+.0013*w*w
        return [cx+side*r*(.84+.083*v-.54*w*w),h,z+r*w,
          blend(0xf5b6aa,0xffede2,.32+.45*(1-smooth(.04,.28,v)))]
      })
    }
    p.stitch((_,h)=>digitSkin(j,palm,h,n))
  }
  const t=finger(side,4)
  const thumb=(i:number,width:number):Knot=>{
    const [u,y,z]=thumbLine[i]
    return [u*side,y,z,width,width*.966]
  }
  sweep(b,[thumb(0,.0127),thumb(1,.0115),[side*.205,.673,.031,.0105,.01],
    thumb(2,.0097),[side*.202,.658,.04,.0089,.0088],
    [side*.201,.653,.042,.0065,.0064],thumb(3,.0008)],
    color,material,13,17,[side,0,0],(a,c,v,u,y,z)=>
      [u,y,z,glove?tint(color,.93+.086*c):blend(color,0xefaaa1,.12+.138*v)])
  p.stitch((_,y)=>y>.687?[palm,t,1-smooth(.687,.699,y)]:
    y>.673?[t,t+1,1-smooth(.675,.687,y)]:[t+1,t+2,1-smooth(.66,.672,y)])
  if(glove){
    const g=p.g.at(.2346*side,.696,0,PI*.5*side)
    for(const z of [-.013,0,.013]){
      const edge=(z/.013)**2
      piping(b,[g.p(z*.6,.007,-.0009*edge),g.p(z,-.008,.0011-.0025*edge),
        g.p(z*1.12,-.024,.0005-.0021*edge)],.00124,0x545574,leather,7)
    }
    g.tube([0,.012,0],[0,.012,.004],.004,.003,0xd9b276,7,3)
    loft(b,[ring(.702,.019,.023,x),ring(.709,.0208,.024,x),
      ring(.717,.022,.025,x),ring(.725,.0207,.0229,x),
      ring(.736,.0217,.024,x-.001*side),ring(.748,.0225,.025,x-.003*side)],
      0x393d5c,leather,20,10)
    p.stitch((_,y)=>[palm,k+4,smooth(.699,.723,y)])
  }
}
