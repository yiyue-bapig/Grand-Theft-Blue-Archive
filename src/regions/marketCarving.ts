import { Build,K } from '../geometry'
import { type Pt,type XZ,TAU,cos,sin,hypot,min,max,PI,mix,tint } from '../math'

// Profile points run up the outside and continue down inside the lip.
// Adjacent segments share normals so glazed ware reads as one thrown piece.
export type Section=[y:number,radius:number,col:number,material?:number]
export function turnProfile(g:Build,scale:number,profile:Section[],sides=16) {
  const rings:Pt[][]=[],normals:Pt[][]=[]
  for(let j=0;j<profile.length;j++){
    const [y,r]=profile[j],prev=profile[max(0,j-1)],next=profile[min(j+1,profile.length-1)]
    const dy=next[0]-prev[0],dr=next[1]-prev[1],d=hypot(dy,dr)||1
    const ring:Pt[]=[],ns:Pt[]=[]
    for(let i=0;i<sides;i++){
      const a=TAU*i/sides,u=sin(a),v=cos(a)
      ring.push([r*scale*u,y*scale,r*scale*v])
      ns.push([dy*u/d,-dr/d,dy*v/d])
    }
    rings.push(ring);normals.push(ns)
  }
  for(let j=1;j<rings.length;j++){
    const a=rings[j-1],b=rings[j],p=normals[j-1],q=normals[j]
    const [y,r,c,k=K.enamel]=profile[j-1],v=profile[j][0]
    const size=scale*TAU/sides*max(.1,r)
    for(let i=0;i<sides;i++){
      const t=(i+1)%sides
      const uv:XZ[]=[[size*i,y*scale],[size*(i+1),y*scale],[size*(i+1),v*scale],[size*i,v*scale]]
      if(profile[j][1]===0)g.tri(a[i],a[t],b[i],c,k,uv,[p[i],p[t],[0,1,0]])
      else g.quad(a[i],a[t],b[t],b[i],c,k,uv,[p[i],p[t],q[t],q[i]])
    }
  }
}

// Transport a tapered round section along the spline. The rings meet exactly,
// including at tight bends on teapot handles, bamboo ties and noodle strands.
export function sweep(g:Build,path:Pt[],radius:number,end:number,c:number,k:number=0,n=5){
  const unit=(a:Pt):Pt=>{
    const d=hypot(...a)||1
    return [a[0]/d,a[1]/d,a[2]/d]
  }
  const cross=(a:Pt,b:Pt):Pt=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
  let prev:Pt[]=[],prevNormals:Pt[]=[],normal:Pt=[0,0,1]
  let length=0
  for(let i=0;i<path.length;i++){
    const a=path[max(0,i-1)],b=path[min(i+1,path.length-1)],p=path[i]
    const tangent=unit([b[0]-a[0],b[1]-a[1],b[2]-a[2]])
    if(i===0&&Math.abs(tangent[2])>.86)normal=[1,0,0]
    const binormal=unit(cross(tangent,normal))
    normal=unit(cross(binormal,tangent))
    const row:Pt[]=[],ns:Pt[]=[]
    const r=mix(radius,end,i/(path.length-1))
    for(let j=0;j<n;j++){
      const t=j*TAU/n
      const u:Pt=[0,0,0],pt:Pt=[0,0,0]
      for(let k=0;k<3;k++){
        u[k]=normal[k]*cos(t)+binormal[k]*sin(t)
        pt[k]=p[k]+u[k]*r
      }
      row.push(pt);ns.push(u)
    }
    const distance=length+hypot(p[0]-a[0],p[1]-a[1],p[2]-a[2])
    if(i>0)for(let j=0;j<n;j++){
      const l=(j+1)%n,x=j*r*TAU/n,y=(j+1)*r*TAU/n
      g.quad(prev[j],prev[l],row[l],row[j],c,k,[[x,length],[y,length],[y,distance],[x,distance]],
        [prevNormals[j],prevNormals[l],ns[l],ns[j]])
    }
    length=distance;prev=row;prevNormals=ns
  }
}

export function bezier(a:Pt,b:Pt,c:Pt,d:Pt,n=9) {
  return Array.from({length:n+1},(_,i)=>{
    const t=i/n,s=1-t
    return a.map((x,j)=>x*s**3+3*b[j]*s*s*t+3*c[j]*s*t*t+d[j]*t**3)as Pt
  })
}

export function arch(x:number,y:number,w:number,h:number,n=12,s=0,e=PI):XZ[]{
  return Array.from({length:n+1},(_,i)=>[x+w*cos(mix(s,e,i/n)),y+h*sin(mix(s,e,i/n))])
}

// A raised ribbon cut along a hand-drawn curve in a wall or panel. The
// two bevels are modelled and the rear edge is buried in the timber.
export function mould(g:Build,path:XZ[],z:number,width:number,depth:number,col:number,k:number=K.gold,closed=false){
  const len=path.length
  const rows:Pt[][]=[]
  const offset=(i:number,delta:number)=>path[closed?(i+delta+len)%len:max(0,min(i+delta,len-1))]
  for(let i=0;i<len;i++){
    const a=offset(i,-1),b=offset(i,1),p=path[i]
    const u=b[0]-a[0],v=b[1]-a[1],inv=width*.5/(hypot(u,v)||1)
    const q=(scale:number,h:number):Pt=>[p[0]-v*inv*scale,p[1]+u*inv*scale,z+h]
    rows.push(depth? [q(-1,0),q(-.62,depth),q(.62,depth),q(1,0)] : [q(-1,0),q(1,0)])
  }
  for(let i=0;i<(closed?len:len-1);i++){
    const a=rows[i],b=rows[(i+1)%len]
    for(let j=0;j<a.length-1;j++){
      g.quad(a[j],b[j],b[j+1],a[j+1],depth&&j!==1?tint(col,.86):col,k,
        [[0,i*.101],[0,(i+1)*.101],[width,(i+1)*.101],[width,i*.101]])
    }
  }
}

// A carved, shaped plaque. The signed front outline is a convex polygon.
export function panel(g:Build,path:XZ[],z:number,back:number,c:number,k:number=K.wood){
  for(let i=0;i<path.length;i++){
    const a=path[i],b=path[(i+1)%path.length]
    const p:Pt=[...a,z],q:Pt=[...b,z]
    g.tri([0,0,z],p,q,c,k,[[0,0],a,b])
    g.quad(p,q,[...b,back],[...a,back],tint(c,.79),k)
  }
}

export function clipped(w:number,h:number,cut:number):XZ[]{
  const x=w/2,y=h/2,r=min(x*.857,y*.857,cut)
  return [[x-r,y],[-x+r,y],[-x,y-r],[-x,-y+r],[-x+r,-y],[x-r,-y],[x,-y+r],[x,y-r]]
}

export function disk(x:number,y:number,r:number,n=24):XZ[]{
  return arch(x,y,r,r,n,0,TAU).slice(0,-1)
}
