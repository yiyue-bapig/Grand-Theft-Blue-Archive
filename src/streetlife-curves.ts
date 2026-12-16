import type { Batch } from './geometry'
import { abs, clamp, cos, max, min, sin, TAU, type Pt, vec } from './math'

// Bicubic curves and fitted cross sections used for close-up modelling. The
// surface shares vertices along each ring. Normals are computed on the actual
// deformed surface, including its folds, and wrap across the UV seam.
export type Knot=[number,number,number,number,number]
export type Sample=[number,number,number,number?,number?,number?]
const detail=new WeakMap<Batch,number>()
export function resolution(b:Batch,value:number){detail.set(b,value)}
export const power=(x:number,p:number)=>Math.sign(x)*abs(x)**p
export const gaussian=(x:number)=>Math.exp(-x*x)
export function spline(path:number[][],t:number){
  const a=clamp(t,0,1)*(path.length-1)
  const i=min(path.length-2,Math.floor(a)),f=a-i
  const start=path[max(i-1,0)],p=path[i],q=path[i+1],end=path[min(i+2,path.length-1)]
  const aa=f*f,bb=aa*f
  const w0=aa-(bb+f)*.5,w1=1+1.5*bb-2.5*aa,w2=2*aa+.5*f-1.5*bb,w3=(bb-aa)*.5
  const values=new Array<number>(p.length)
  for(let j=0;j<p.length;j++)values[j]=w0*start[j]+w1*p[j]+w2*q[j]+w3*end[j]
  return values
}

export function patch(b:Batch,m:number,n:number,col:number,tag:number,
  sample:(u:number,v:number,i:number,j:number)=>Sample,wrap=false){
  const scale=detail.get(b)
  if(scale){
    m=max(wrap?5:3,Math.round(m*scale))
    n=max(3,Math.round(n*scale))
  }
  const start=b.count,stride=m+1
  for(let j=0;j<=n;j++){
    for(let i=0;i<=m;i++){
      const u=i/m,v=j/n
      const [x,y,z,colour=col,tu=u,tv=v]=sample(u,v,i,j)
      const k=b.point(x,y,z,0,1,0,colour,tag,tu,tv)
      if(i&&j){
        b.face(k-stride-1,k-stride,k)
        b.face(k-stride-1,k,k-1)
      }
    }
  }
  const {xyz,normal}=b
  for(let j=0;j<=n;j++)for(let i=0;i<=m;i++){
    const k=start+j*stride+i
    const a=(i===0?wrap?k+m-1:k:k-1)*3
    const c=(i===m?wrap?k-m+1:k:k+1)*3
    const d=(j===0?k:k-stride)*3,e=(j===n?k:k+stride)*3
    const ux=xyz[c]-xyz[a],uy=xyz[c+1]-xyz[a+1],uz=xyz[c+2]-xyz[a+2]
    const vx=xyz[e]-xyz[d],vy=xyz[e+1]-xyz[d+1],vz=xyz[e+2]-xyz[d+2]
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx
    const mag=Math.sqrt(nx*nx+ny*ny+nz*nz)
    if(mag<1e-15)continue
    const f=127/mag
    normal[3*k]=Math.round(nx*f);normal[3*k+1]=Math.round(ny*f);normal[3*k+2]=Math.round(nz*f)
  }
}

// [height, half-width, half-depth, x, z]. An optional final sculpting pass
// provides local asymmetry, seams or surface markings.
export function loft(b:Batch,rows:Knot[],col:number,tag:number,m:number,n:number,round=1,
  sculpt?:(x:number,y:number,z:number,s:number,c:number,t:number)=>Sample){
  let row:number[]
  patch(b,m,n,col,tag,(u,v,i)=>{
    if(i===0)row=spline(rows,v)
    const s=sin(u*TAU),c=cos(u*TAU)
    const x=power(s,round)*max(.00008,row[1])+row[3],y=row[0],z=power(c,round)*max(.00008,row[2])+row[4]
    return sculpt?sculpt(x,y,z,s,c,v):[x,y,z]
  },true)
}

// Sweep an oval along a curve with a rotation-minimising moving frame. Unlike
// a horizontal loft, this stays smooth around the crown, fingers and tail.
export function sweep(b:Batch,path:Knot[],col:number,tag:number,m=9,n=16,normal:Pt=[0,0,1],
  sculpt?:(s:number,c:number,t:number,x:number,y:number,z:number)=>Sample){
  const tangent=vec(),side=vec(),out=vec(...normal).normalize()
  let row:number[]
  patch(b,m,n,col,tag,(u,t,i)=>{
    if(!i){
      row=spline(path,t)
      const l=spline(path,t-.002),r=spline(path,t+.002)
      tangent.set(r[0]-l[0],r[1]-l[1],r[2]-l[2]).normalize()
      if(abs(tangent.dot(out))>.98)out.set(abs(tangent.x)<.8?1:0,abs(tangent.x)<.8?0:1,0)
      side.crossVectors(out,tangent).normalize()
      out.crossVectors(tangent,side).normalize()
    }
    const s=sin(TAU*u),c=cos(TAU*u)
    const w=s*max(.00008,row[3]),d=c*max(.00008,row[4])
    const x=row[0]+side.x*w+out.x*d,y=row[1]+side.y*w+out.y*d,z=row[2]+side.z*w+out.z*d
    return sculpt?sculpt(s,c,t,x,y,z):[x,y,z]
  },true)
}

export function piping(b:Batch,pts:Pt[],r:number,col:number,tag=0,n=12,taper=1){
  const last=pts.length-1
  sweep(b,pts.map(([x,y,z],i)=>[x,y,z,r*(i===last?taper:1),r*(i===last?taper:1)]),col,tag,6,n)
}
