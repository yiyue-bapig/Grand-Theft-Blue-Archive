import {Build,K} from './geometry'
import {PI,TAU,mix,tint,abs,cos,sin,hypot,max,min,type Pt,type XZ} from './math'

// A lathe shares vertices around the ring and along each meridian. The profile
// is given as (height,radius). A small transverse undercut forms the neck of
// turned limestone or a concave shoulder in lacquered timber.
export function turn(g:Build,profile:XZ[],col:number,k:number,n=16,flutes=0,twist=0){
  const b=g.geo.get(g.x,g.z,g.level),start=b.count
  for(let j=0;j<profile.length;j++){
    const [y,r]=profile[j],lo=profile[max(0,j-1)],hi=profile[min(profile.length-1,j+1)]
    const slope=Math.atan2(lo[1]-hi[1],hi[0]-lo[0])
    const c=cos(slope),v=sin(slope)
    const paint=tint(col,1+min(.0,v)*.19)
    for(let i=0;i<=n;i++){
      const a=TAU*i/n+g.yaw,th=i*TAU/n*flutes+y*twist
      const rad=flutes?r*(.964+.036*cos(th)):r
      const sn=sin(a),cs=cos(a),na=a+(flutes?.176*sin(th):0)
      const u=b.point(g.x+sn*rad,g.y+y,g.z+cs*rad,c*sin(na),v,c*cos(na),paint,k,i/n*r*TAU,y)
      if(i&&j){
        // Each pole is a triangle fan. Retain the meridian UV and normal
        // at the tip without inserting a second face across a zero radius.
        if(profile[j-1][1]>0)b.face(u-n-2,u-n-1,u)
        if(r>0)b.face(u-n-2,u,u-1)
      }
    }
  }
}
// Convex projecting leaf in a vertical plane, with a folded central crease.
// The two flanks have separate tangent planes and meet at the midrib.
export function petal(g:Build,x:number,y:number,z:number,dx:number,dy:number,w:number,lift:number,col:number,k=K.gold as number,roll=0){
  const l=hypot(dx,dy)||1,ax=-dy/l*w,ay=dx/l*w
  const p=(t:number,v:number,h:number):Pt=>[x+t*dx+v*ax,y+t*dy+v*ay,z+h*lift+v*roll]
  const tip=p(1,0,.07),foot=p(0,0,.12),c=p(.51,0,1)
  for(const s of [1,-1]){
    const a=p(.36,s*.93,.14),b=p(.68,s,.16),f=p(.87,s*.53,.08)
    const tone=s===1?col:tint(col,.863)
    g.tri(foot,a,c,tone,k)
    g.tri(c,a,b,tone,k)
    g.tri(c,b,f,tone,k)
    g.tri(c,f,tip,tone,k)
  }
}
const chalk=0xeee6d8,shadow=0x979ba2,gold=0xcfa465,carved=0xd2cdc3
export function lotusCrown(g:Build,col=chalk,fancy=true){
  const d=g.detail(2)
  turn(g,[[-.015,.112],[.016,.141],[.047,.132],[.059,.087],[.082,.10],[.137,.115],[.186,.101],[.26,.024],[.272,0]],col,K.carving,12,6,4)
  if(!fancy)return
  for(let j=0;j<6;j++){
    const k=d.at(0,0,0,j*PI/3)
    const p:Pt=[0,.072,.083],a:Pt=[-.056,.133,.119],b:Pt=[.056,.133,.119],c:Pt=[0,.122,.154]
    const t:Pt=[0,.203,.137]
    k.tri(p,c,a,carved,K.carving);k.tri(p,b,c,chalk,K.carving)
    k.tri(a,c,t,carved,K.carving);k.tri(c,b,t,chalk,K.carving)
    k.tri(t,b,[0,.165,.068],col,K.carving);k.tri(a,t,[0,.165,.068],col,K.carving)
  }
}
export function rosette(f:Build,col=gold,r=.145,z=0,segments=8){
  const a=f.at(0,0,z)
  for(let j=0;j<segments;j++){
    const t=j*TAU/segments
    petal(a,0,0,.007,sin(t)*r,cos(t)*r,.183*r,.192*r,col,K.gold)
  }
  a.tube([0,0,0],[0,0,r*.229],r*.24,r*.157,0xf4c575,10,K.gold,false)
  a.tube([0,0,r*.227],[0,0,r*.296],r*.157,0,0xb37d34,10,K.bronze,false)
}
// Rail motifs carved into a recessed contrasting stone. Vary the radius of
// the flanking scroll to fit the clear span instead of stretching the centre.
export function fret(d:Build,step:number){
  const w=min(.544,step*.24),s=d.detail(2)
  if(step<1.06)return
  const y=.508
  const pt=(x:number,h:number,z=0):Pt=>[x,y+h,z]
  const contour:XZ[]=[[0,.179],[.42,.148],[.58,.113],[.69,.05],[1,0],[.69,-.05],[.58,-.113],[.42,-.148],[0,-.179]]
  for(const i of [-1,1]){
    for(let m=1;m<contour.length;m++){
      const [x,h]=contour[m-1],[xx,hh]=contour[m]
      d.tri(pt(i*w*x,h),pt(i*w*xx,hh),pt(0,0,.024),0x52666a,K.enamel)
      d.quad(pt(i*w*x,h),pt(i*w*xx,hh),pt(i*w*xx*1.07,hh*1.08,.009),pt(i*w*x*1.07,h*1.08,.009),0xc5b182,K.bronze)
    }
    if(step>1.7){
      const span=step*.5-.236-w
      const u=s.at(i*(w+span*.5),y,.006)
      u.bevel(0,-.09,0,span-.033,.18,.012,0xe1dcd2,K.carving,.006)
      for(const j of [-1,1]){
        const z=.012
        const P=(t:number,h:number):Pt=>[(t-.5)*span*i,j*h,z]
        const path=[P(.074,.0),P(.184,.055),P(.53,.055),P(.67,.025),P(.755,.025),P(.836,.044)]
        for(let l=1;l<path.length;l++){
          const a=path[l-1],b=path[l]
          u.quad(a,b,[b[0],b[1]+.017*j,z+.006],[a[0],a[1]+.017*j,z+.006],0x9ca19b,K.carving)
        }
      }
    }
    if(step>1.39)petal(s,i*.137,y,.017,i*(w*.69-.127),.002,.046,.037,0xa9b9ae,K.enamel)
  }
  rosette(s.at(0,y,0),0xe6b660,.148,.021)
}
export function railPillar(g:Build,h:number,base=0,edge=.231,ornate=true){
  const d=g.detail(1),s=g.detail(2)
  const rad=edge*.51
  g.bevel(0,base,0,edge,h+.043-base,edge,0xe1ded5,K.carving,.024)
  d.bevel(0,h+.01,0,edge*1.14,.073,edge*1.14,chalk,K.carving,.021)
  d.bevel(0,h+.074,0,edge*1.28,.055,edge*1.28,0xd3cdc3,K.carving,.018)
  d.bevel(0,h-.035,0,edge*1.064,.041,edge*1.064,0xb9ab8b,K.bronze,.007)
  d.bevel(0,base,0,.37,.151,.37,0xbab9b3,K.ashlar,.028)
  d.bevel(0,base+.139,0,.334,.092,.334,chalk,K.carving,.023)
  d.bevel(0,base+.22,0,.274,.056,.274,0xc5bda9,K.carving,.011)
  if(ornate)for(const a of [0,PI]){
    const f=s.at(0,.5,0,a)
    f.bevel(0,-.192,rad-.003,.138,.451,.019,0xc3bba8,K.carving,.009)
    f.bevel(0,-.175,rad+.007,.114,.422,.013,chalk,K.carving,.006)
    petal(f,0,-.06,rad+.014,0,.253,.037,.015,0xc5b99e,K.carving)
  }
  lotusCrown(d.at(0,h+.127,0),chalk,ornate)
}
