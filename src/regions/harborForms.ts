import {Build,K,signUV} from '../geometry'
import {TAU,sin,cos,hypot,type Pt} from '../math'

const unit=(x:number,y:number,z:number):Pt=>{
  const l=hypot(x,y,z)||1
  return [x/l,y/l,z/l]
}
const cross=(a:Pt,b:Pt):Pt=>unit(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])

// A shared, indexed surface for timber mouldings, thrown ceramics and rigging.
// The profile can return a different pigment at each control point.
export function grid(g:Build,n:number,m:number,kind:number,
  sample:(i:number,j:number)=>[Pt,Pt,number,number,number],profile?:Band[]){
  const b=g.geo.get(g.x,g.z,g.level)
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
    const [p,q,col,u,v]=sample(i,j)
    const k=b.point(g.x+g.c*p[0]+g.s*p[2],g.y+p[1],g.z+g.c*p[2]-g.s*p[0],
      g.c*q[0]+g.s*q[2],q[1],g.c*q[2]-g.s*q[0],col,kind,u,v)
    if(i&&j){
      if(profile?.[j][0]!==0)b.face(k-n-2,k-1,k)
      if(profile?.[j-1][0]!==0)b.face(k-n-2,k,k-n-1)
    }
  }
}

type Band=[number,number,number?]
// Radius, height and optional pigment at each profile ring. A profile that
// curves back on itself describes porcelain thickness and the glazed interior.
export function spin(g:Build,line:Band[],color:number,k:number=K.panel,n=16,scale=1){
  const tangents=line.map((p,i)=>{
    const a=line[Math.max(0,i-1)],b=line[Math.min(i+1,line.length-1)]
    const lo=hypot(p[0]-a[0],p[1]-a[1])||1,hi=hypot(b[0]-p[0],b[1]-p[1])||1
    return unit((p[1]-a[1])/lo+(b[1]-p[1])/hi,(a[0]-p[0])/lo+(p[0]-b[0])/hi,0)
  })
  let v=0
  grid(g,n,line.length-1,k,(i,j)=>{
    if(i===0&&j)v+=scale*hypot(line[j][0]-line[j-1][0],line[j][1]-line[j-1][1])
    const [r,h,shade]=line[j],a=TAU*i/n,c=cos(a),s=sin(a),t=tangents[j]
    return [[r*c*scale,h*scale,r*s*scale],[c*t[0],t[1],s*t[0]],shade??color,r*a*scale,v]
  },line)
}

// Rotation-minimizing frame. Joined rings keep handles, bent bamboo and
// mooring lines watertight through tight bends, with no separate rod caps.
export function sweep(g:Build,fn:(t:number)=>Pt,count:number,r:number|((t:number)=>number),col:number,k:number,n=7){
  let axis:Pt=[0,1,0],side:Pt=[1,0,0],length=0
  let a=fn(0),b=a
  grid(g,n,count,k,(i,j)=>{
    const t=j/count
    if(i===0){
      a=b;b=fn(t)
      length+=hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])
      const p=fn(Math.max(0,t-.0001)),q=fn(Math.min(1,t+.0001))
      const tangent=unit(q[0]-p[0],q[1]-p[1],q[2]-p[2])
      if(!j&&Math.abs(tangent[1])>.9)axis=[1,0,0]
      side=cross(axis,tangent);axis=cross(tangent,side)
    }
    const radius=typeof r==='number'?r:r(t),a0=i*TAU/n,c=cos(a0),s=sin(a0)
    const normal:Pt=[axis[0]*c+side[0]*s,axis[1]*c+side[1]*s,axis[2]*c+side[2]*s]
    return [[b[0]+radius*normal[0],b[1]+radius*normal[1],b[2]+radius*normal[2]],normal,col,a0*radius,length]
  })
}

export function roundel(g:Build,r:number,w:number,col:number,k:number,n=36){
  sweep(g,t=>[r*sin(t*TAU),r*cos(t*TAU),0],n,w,col,k,7)
}

// Atlas coordinates are clipped to a genuine circular inlay.
export function alchemySeal(g:Build,r:number,col:number,paper:number){
  const slot=g.geo.atlas.slot('丹',col,paper,'seal')
  const [u0,v0,u1,v1]=signUV(slot)
  const a=(u0+u1)/2,b=(v0+v1)/2,s=(u1-u0)*.48/r,t=(v1-v0)*.48/r
  const p=(i:number):Pt=>[r*cos(i*TAU/40),r*sin(i*TAU/40),0]
  for(let i=0;i<40;i++){
    const v:Pt[]=[[0,0,0],p(i),p(i+1)]
    g.tri(v[0],v[1],v[2],0xffffff,K.sign,v.map(q=>[a+q[0]*s,b-q[1]*t]))
  }
}
