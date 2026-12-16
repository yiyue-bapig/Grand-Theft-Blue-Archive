import { Build, K } from '../geometry'
import { TAU, cos, sin, max, min, hypot, type Pt, type XZ } from '../math'

export type Station=[number,number,number,number]
type Paint=number|((u:number,v:number)=>number)
const diff=(a:Pt,b:Pt):Pt=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const cross=(a:Pt,b:Pt):Pt=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=(p:Pt):Pt=>{
  const inv=1/(hypot(...p)||.0001)
  return [p[0]*inv,p[1]*inv,p[2]*inv]
}

// A shared vertex grid for mouldings, curved hardware and reliefs. Derivatives
// wrap at the seams. Positions and normals enter the existing scenery batch.
export function surface(f:Build,nu:number,nv:number,point:(u:number,v:number,i:number,j:number)=>Pt,
  color:Paint,k:number,wrapU=true,wrapV=false){
  const w=nu+(wrapU?0:1),h=nv+(wrapV?0:1)
  const body=f.geo.get(f.x,f.z,f.level),root=body.count
  const grid:Pt[]=[]
  const idx=(x:number,y:number)=>(wrapV?(y+h)%h:max(0,min(y,h-1)))*w+(wrapU?(x+w)%w:max(0,min(x,w-1)))
  for(let j=0;j<h;j++)for(let i=0;i<w;i++)grid.push(point(i/nu,j/nv,i,j))
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const p=grid[idx(i,j)],q=f.p(...p)
    let dx=diff(grid[idx(i+1,j)],grid[idx(i-1,j)])
    const dy=diff(grid[idx(i,j+1)],grid[idx(i,j-1)])
    if(hypot(...dx)<.000001){
      const row=j===0?1:j-1
      dx=diff(grid[idx(i+1,row)],grid[idx(i-1,row)])
    }
    const [a,b,c]=unit(cross(dx,dy)),t=typeof color==='number'?color:color(i/nu,j/nv)
    body.point(...q,a*f.c+c*f.s,b,c*f.c-a*f.s,t,k,p[0]+p[2]*.37,p[1])
    if(i<nu&&j<nv){
      const p=idx(i,j),q=idx(i+1,j),r=idx(i+1,j+1),s=idx(i,j+1)
      // Pole rows meet on the axis of a turned surface. Each sector ends
      // with one triangle there, leaving out the zero-area second half.
      if(hypot(...diff(grid[p],grid[q]))>1e-7)body.face(root+p,root+q,root+r)
      if(hypot(...diff(grid[r],grid[s]))>1e-7)body.face(root+p,root+r,root+s)
    }
  }
}

// Parallel transport along a Catmull-Rom spine keeps the bevels continuous
// through both the straight bars and the curled ends of a carved scroll.
export function cord(g:Build,spine:Station[],c:number,k:number=K.gold,sides=6,sub=3,flat=1){
  const stations:Station[]=[spine[0]]
  for(let i=1;i<spine.length;i++){
    const a=spine[max(i-2,0)],b=spine[i-1],d=spine[i],e=spine[min(spine.length-1,i+1)]
    for(let t=1;t<=sub;t++){
      const u=t/sub
      stations.push(b.map((v,j)=>v+.5*u*((d[j]-a[j])+u*((2*a[j]-5*v+4*d[j]-e[j])+u*(3*(v-d[j])+e[j]-a[j])))) as Station)
    }
  }
  const pts=stations.map(([x,y,z]):Pt=>[x,y,z])
  const ax:Pt[]=[],ay:Pt[]=[]
  for(let j=0;j<pts.length;j++){
    const a=unit(diff(pts[min(j+1,pts.length-1)],pts[max(0,j-1)]))
    const prev:Pt=j>0?ay[j-1]:Math.abs(a[2])>.9?[0,1,0]:[0,0,1]
    const b=unit(cross(prev,a))
    ax.push(b);ay.push(cross(a,b))
  }
  surface(g,sides,stations.length-1,(u,_v,_i,j)=>{
    const p=pts[j],r=stations[j][3],x=r*cos(TAU*u),y=flat*r*sin(TAU*u)
    return [p[0]+x*ax[j][0]+y*ay[j][0],p[1]+x*ax[j][1]+y*ay[j][1],p[2]+x*ax[j][2]+y*ay[j][2]]
  },c,k)
}

// Circular cross-section ring in a vertical plane, with optional shallow relief.
export function ringFace(f:Build,x:number,y:number,z:number,rx:number,ry:number,r:number,c:number,
  count=28,k:number=K.gold){
  surface(f,count,7,(u,v)=>{
    const a=u*TAU,b=v*TAU,t=r*cos(b)
    return [x+(rx+t)*cos(a),y+(ry+t)*sin(a),z+r*sin(b)]
  },c,k,true,true)
}

export function lathe(f:Build,shape:XZ[],color:Paint,k:number=K.gold,count=18){
  surface(f,count,shape.length-1,(u,_v,_i,j)=>[shape[j][0]*sin(u*TAU),shape[j][1],shape[j][0]*cos(u*TAU)],color,k)
}
