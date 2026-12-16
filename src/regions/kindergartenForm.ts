import { Build, K } from '../geometry'
import { TAU, PI, cos, sin, hypot, type Pt, type XZ } from '../math'

const unit=(a:Pt):Pt=>{
  const d=hypot(...a)||1
  return [a[0]/d,a[1]/d,a[2]/d]
}
const cross=(a:Pt,b:Pt):Pt=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const diff=(b:Pt,a:Pt):Pt=>[b[0]-a[0],b[1]-a[1],b[2]-a[2]]
const between=(a:Pt,b:Pt,c:Pt):Pt=>{
  const x=unit(diff(b,a)),y=unit(diff(c,b))
  return unit([x[0]+y[0],x[1]+y[1],x[2]+y[2]])
}
export const path=(steps:number,fn:(t:number)=>Pt,loop=false)=>Array.from({length:steps+(loop?0:1)},(_,i)=>fn(i/steps))

// Loft a sequence of profiles. Average unit tangents, rather than raw spans,
// so a 5 mm rolled edge can meet a broad face without a lighting discontinuity.
export function skin(g:Build,rows:Pt[][],color:number|((i:number,j:number)=>number),kind:number=K.panel,loopRows=false,loopProfile=false){
  const m=rows.length,n=rows[0].length
  const normals=rows.map((row,i)=>row.map((b,j)=>{
    const p=i?rows[i-1][j]:loopRows?rows[m-1][j]:b
    const q=i+1<m?rows[i+1][j]:loopRows?rows[0][j]:b
    const a=j?row[j-1]:loopProfile?row[n-1]:b
    const c=j+1<n?row[j+1]:loopProfile?row[0]:b
    return unit(cross(between(p,b,q),between(a,b,c)))
  }))
  for(let i=0;i<m-(loopRows?0:1);i++)for(let j=0;j<n-(loopProfile?0:1);j++){
    const u=(i+1)%m,v=(j+1)%n,col=typeof color==='number'?color:color(i,j)
    g.quad(rows[i][j],rows[u][j],rows[u][v],rows[i][v],col,kind,
      [[i/m,j/n],[(i+1)/m,j/n],[(i+1)/m,(j+1)/n],[i/m,(j+1)/n]],
      [normals[i][j],normals[u][j],normals[u][v],normals[i][v]])
  }
}

// Constant-section bent tubing. The reference direction is reprojected at
// every sample, keeping both the elbow and its tangent straight sections smooth.
export function bend(g:Build,points:Pt[],r:number,col:number,k:number=K.car,n=7,closed=false,ref:Pt=[0,0,1]){
  const m=points.length
  const rows=points.map((p,i)=>{
    const a=i?points[i-1]:closed?points[m-1]:p
    const b=i+1<m?points[i+1]:closed?points[0]:p
    const dir=between(a,p,b)
    let u=unit(cross(dir,ref))
    if(hypot(...u)<.5)u=unit(cross(dir,[1,0,0]))
    const v=unit(cross(u,dir))
    return path(n,t=>{
      const c=r*cos(TAU*t),s=r*sin(TAU*t)
      return [p[0]+u[0]*c+v[0]*s,p[1]+u[1]*c+v[1]*s,p[2]+u[2]*c+v[2]*s]
    },true)
  })
  skin(g,rows,col,k,closed,true)
}

// Sections of spun metal and ceramic, revolved around the local Z axis.
export function lathe(g:Build,profile:XZ[],col:number|((i:number,j:number)=>number),k:number=K.car,steps=40){
  const rows=path(steps,t=>[cos(t*TAU),sin(t*TAU),0],true).map(([x,y])=>profile.map(([r,z]):Pt=>[x*r,y*r,z]))
  skin(g,rows,col,k,true)
}

export function arch(g:Build,x:number,y:number,z:number,rx:number,ry:number,r:number,color:number,k:number=K.car,n=14){
  bend(g,path(n,t=>[x-rx*cos(t*PI),y+ry*sin(t*PI),z]),r,color,k,6)
}
