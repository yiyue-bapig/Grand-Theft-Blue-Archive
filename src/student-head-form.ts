import type {Batch} from './geometry'
import type {Pattern} from './streetlife-model'
import {abs,blend,clamp,cos,max,min,mix,PI,sin,smooth,TAU,type Pt} from './math'
import {gaussian as bell,patch,spline,sweep,type Knot} from './streetlife-curves'

import {springFace as sections,springEar,springNeck} from './spring-template'
const skinTones=[0xffe8df,0xffece2,0xffe9e4,0xffe5d9]

// The throat turns forward under the jaw and the back rises into the
// cranium. Keeping that last ring well inside the head avoids a cut edge
// at the nape when the student turns or leans over a book.
// Map collar and jaw to the common garment pattern, with the top of the
// neck extending into the head even when the student looks down.
const throat=springNeck.map(([,w,d,z],i)=>[
  [1.157,1.185,1.207,1.218,1.227,1.238,1.252,1.271,1.291][i],
  w*.00121,d*.00118,z*.00068,[0,0,0,0,.001,.009,.024,.023,.014][i]
])
export function studentNeck(p:Pattern,role:number){
  const skin=skinTones[role]
  let r:number[]
  patch(p.b,32,23,skin,2,(u,t,i)=>{
    if(!i)r=spline(throat,t)
    const a=u*TAU,s=sin(a),c=cos(a),[y,w,d,z,turn]=r
    const warmth=.039+.129*smooth(1.209,1.259,y)+.071*(1-c)
    return [s*w,y,z+c*d+turn*max(0,c)**2.6,blend(skin,0xe9ada2,warmth)]
  },true)
  p.stitch((_,y)=>[1,2,smooth(1.194,1.26,y)])
}

// Vertical derivatives are in pattern space. Interpolating against height
// also lets a lash or a hair clip query the very same surface as the face.
const tangent=sections.map((r,i)=>{
  const lo=sections[max(0,i-1)],hi=sections[min(sections.length-1,i+1)]
  return r.map((_,j)=>(hi[j]-lo[j])/(hi[0]-lo[0]))
})
function section(y:number,role:number,cut:number){
  const h=clamp(y*1000,1231,1537)
  let lo=0,hi=sections.length-1
  while(hi>lo+1){
    const k=(lo+hi)>>1
    if(sections[k][0]>h)hi=k
    else lo=k
  }
  const a=sections[lo],b=sections[hi],d=b[0]-a[0],u=(h-a[0])/d
  const s=u*u*(3-2*u),left=u*(1-u)**2*d,right=-u*u*(1-u)*d
  const at=(j:number)=>(mix(a[j],b[j],s)+tangent[lo][j]*left+tangent[hi][j]*right)*.001
  const jaw=bell((y-1.265)/.033),cheek=bell((y-1.302)/.037)
  const brow=smooth(1.359,1.415,y)*(1-smooth(1.451,1.51,y))
  const width=at(1)*(1+jaw*[.036,-.005,-.025,.007][role]+cheek*[.018,.001,-.007,.011][role]
    -(role===3?.017:0)*brow
    +(jaw+.44*cheek)*[0,.01,-.009,.005][cut])
  return {width,at,side:at(2),back:at(3),brow}
}
type Cross=ReturnType<typeof section>
function profile(row:Cross,x:number,y:number,c:number,role:number,cut:number){
  const {at,side,back,width,brow}=row
  if(c<=0)return side+c*(width+(side-back-width)*c*c)
  // Interpolate Spring's sixteen front meridians. Both cheeks meet with
  // zero slope at the midline, and the eye surface queries this same loft.
  const f=clamp(Math.acos(c)*32/PI,0,16),i=min(15,Math.floor(f)),t=f-i
  const z=(k:number)=>k>=16?side:at(4+abs(k))
  const a=z(i),b=z(i+1)
  const left=(b-z(i-1))*.5,right=i===15?-width*PI/32:(z(i+2)-a)*.5
  const base=mix(a,b,t*t*(3-2*t))+left*t*(1-t)**2-right*t*t*(1-t)
  const ax=abs(x)
  const cheek=bell((ax-.065)/.03)*bell((y-1.295)/.025)
  const ridge=bell(ax/.015)*bell((y-1.305)/.016)
  const socket=bell((ax-.052)/.035)*bell((y-1.334)/.02)
  return base+smooth(0,.6,c)*(
    [.0022,.0003,-.0011,.0014][role]*cheek
    +[-.0012,-.0007,.00015,-.001][role]*ridge
    +[.0006,0,-.0002,.0011][role]*socket
    +(role===3?-.003:0)*brow+[0,.00045,-.00027,.00021][cut]*cheek)
}
export function faceDepth(x:number,y:number,role=0,cut=0){
  const row=section(y,role,cut)
  return profile(row,x,y,Math.sqrt(max(0,1-(x/row.width)**2)),role,cut)
}

function ear(b:Batch,role:number,s:number){
  const skin=skinTones[role],shade=blend(skin,0xd87474,.448)
  const bowl=[[.009,-.0008],[.249,-.0009],[.496,.0003],[.641,.0031],
    [.755,.0063],[.862,.0069],[.96,.0042],[1,.0012],[.913,-.0039],
    [.65,-.0083],[.39,-.0107],[.023,-.012]]
  const [x,y,z,rx,ry,rz]=springEar
  const local=(u:number,v:number,w:number):Pt=>[
    s*(.001*(x+rx*(.37*v+.91*u))+.777*w),
    .001*(y+ry*(.90*v+.073*u)),
    .001*(z-rz*(.17*v+.74*u))+.629*w
  ]
  patch(b,32,22,skin,2,(u,v)=>{
    const [r,z]=spline(bowl,v),a=-s*u*TAU
    const y=r*sin(a),x=r*cos(a)*(1+.281*y)
    const inner=1-smooth(.061,.396,v)
    const warmth=.085+.79*inner+.17*max(0,-y)-.102*bell((v-.5)/.101)
    return [...local(x,y,z),blend(skin,shade,clamp(warmth,0,1))]
  },true)
  const fold=(line:Pt[],size:number,col:number)=>{
    const knots:Knot[]=line.map(([x,y,z],j)=>{
      const d=size*(.095+.905*sin(PI*j/(line.length-1))**.51)
      return [...local(x,y,z),d,d*.72]
    })
    sweep(b,knots,col,2,7,19,[s*.77,0,.635])
  }
  fold([[-.43,.25,.004],[-.23,.51,.005],[.08,.564,.0056],[.39,.461,.0055],
    [.494,.217,.0042],[.397,.012,.003],[.218,-.128,.002]],.00133,blend(skin,0xa94453,.531))
  fold([[-.337,.22,.003],[-.08,.369,.0038],[.188,.347,.0031],[.281,.171,.0019],
    [.134,-.014,.0013],[.094,-.25,.002],[-.164,-.382,.0031]],.00197,blend(skin,shade,.28))
  fold([[-.476,.126,.002],[-.333,.08,.0042],[-.235,-.026,.0031],
    [-.275,-.164,.0016],[-.251,-.27,.0019]],.0014,shade)
}

export const staffRole=[1,0,2,1,1,0,3,3]

export function studentFace(b:Batch,role:number,cut:number,tag=24+role){
  const first=b.count,skin=skinTones[role]
  let stride=0,y=0,row:Cross
  patch(b,112,70,skin,tag,(u,v,i,j)=>{
    if(!i){
      const k=v*(sections.length-1),index=min(sections.length-2,Math.floor(k))
      y=.001*mix(sections[index][0],sections[index+1][0],k-index)
      row=section(y,role,cut)
    }
    if(!j)stride++
    const a=TAU*(u-.5),theta=a-.416*sin(a),c=cos(theta)
    const x=row.width*sin(theta),z=profile(row,x,y,c,role,cut)
    const warmth=.31*bell((y-1.251)/.037)*(1-smooth(.046,.096,z))
    return [x,y,z,blend(skin,0xd47d77,warmth)]
  },true)
  const last=b.count-stride
  for(let i=1;i<stride-2;i++){
    b.face(first,first+i+1,first+i)
    b.face(last,last+i,last+i+1)
  }
  for(const s of [-1,1])ear(b,role,s)
  return stride-1
}
