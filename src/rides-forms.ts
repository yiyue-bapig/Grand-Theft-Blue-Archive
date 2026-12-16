import * as T from 'three'
import { Build, K } from './geometry'
import { TAU, abs, cos, sin, vec, type Pt, type XZ } from './math'

type Finish=[color:number,material:number]
type Section=[x:number,y:number,z:number,width:number,depth:number,exponent:number,tilt?:number]
type Axis='x'|'y'|'z'
const v=(p:Pt)=>vec(...p)
const xyz=(p:T.Vector3)=>p.toArray() as Pt
const power=(x:number,k:number)=>Math.sign(x)*abs(x)**k

// A shared surface net for tapering tubes, turned parts and compound-curved
// bodywork. Adjacent paint stripes share the same analytic tangent planes.
export function skin(g:Build,rings:Pt[][],finish:Finish[]|((i:number,j:number)=>Finish),
  wrap=true,loop=false){
  const h=rings.length,w=rings[0].length
  const normals=rings.map((ring,i)=>{
    const a=rings[i-1]??(loop?rings[h-1]:ring),b=rings[i+1]??(loop?rings[0]:ring)
    return ring.map((p,j)=>{
      const left=ring[j-1]??(wrap?ring[w-1]:p),right=ring[j+1]??(wrap?ring[0]:p)
      const along=v(b[j]).sub(v(a[j])),across=v(right).sub(v(left))
      return xyz(along.cross(across).normalize())
    })
  })
  let u=0
  for(let i=0;i<h-(loop?0:1);i++){
    const next=(i+1)%h,a=rings[i],b=rings[next],n=normals[i],m=normals[next]
    const du=v(a[0]).distanceTo(v(b[0]))
    let t=0
    for(let j=0;j<w-(wrap?0:1);j++){
      const k=(j+1)%w
      const [color,kind]=typeof finish==='function'?finish(i,j):finish[i]??finish[0]
      const dt=v(a[j]).distanceTo(v(a[k]))
      g.quad(a[j],b[j],b[k],a[k],color,kind,[[u,t],[u+du,t],[u+du,t+dt],[u,t+dt]],[n[j],m[j],m[k],n[k]])
      t+=dt
    }
    u+=du
  }
  return normals
}

export function curve(points:Pt[],n:number){
  return new T.CatmullRomCurve3(points.map(v),false,'centripetal').getPoints(n).map(xyz)
}

// Parallel transport avoids twists on bent fork blades, brake cables and
// the upward return of the bow. Both radii can vary along a single part.
type Radius=number|((t:number)=>number)
const rad=(r:Radius,t:number)=>typeof r==='number'?r:r(t)
export function sweep(g:Build,path:Pt[],r:Radius,color:number,material:number=K.plain,
  n=7,second:Radius=r,loop=false,seed:Pt=[1,0,0]){
  let u=v(seed)
  const a=path.map((p,i)=>{
    const t=i/(path.length-1)
    const before=path[i-1]??(loop?path[path.length-1]:p),after=path[i+1]??(loop?path[0]:p)
    const dir=v(after).sub(v(before)).normalize()
    if(abs(dir.dot(u))>.994)u.set(0,abs(dir.y)<.85?1:0,abs(dir.y)<.85?0:1)
    u.addScaledVector(dir,-u.dot(dir)).normalize()
    const b=vec().crossVectors(dir,u)
    return Array.from({length:n},(_,j)=>{
      const alpha=j*TAU/n
      return xyz(v(p).addScaledVector(u,cos(alpha)*rad(r,t)).addScaledVector(b,sin(alpha)*rad(second,t)))
    })
  })
  skin(g,a,[[color,material]],true,loop)
}

// A turned profile is given as (station along shaft, distance from shaft).
export function turn(g:Build,axis:Axis,center:Pt,profile:XZ[],coat:Finish[],n=24,closed=false){
  const [x,y,z]=center
  const sections=profile.map(([a,r])=>Array.from({length:n},(_,j):Pt=>{
    const c=cos(TAU*j/n)*r,s=sin(TAU*j/n)*r
    return axis==='x'?[x+a,y+c,z+s]:axis==='y'?[x+c,y+a,z+s]:[x+c,y+s,z+a]
  }))
  skin(g,sections,coat,true,closed)
}

// Horizontal superellipses. A raised leading edge turns the instrument panel
// toward the driver; changing section centres gives the casing its overhang.
export function contour([x,y,z,w,d,k,tilt=0]:Section,n=24):Pt[]{
  return Array.from({length:n},(_,j)=>{
    const a=(j+.5)*TAU/n,u=power(cos(a),k)*w*.5,t=power(sin(a),k)*d*.5
    return [x+u,y+tilt*t,z+t]
  })
}
export function shell(g:Build,sections:Section[],coat:Finish[],n=24,cap=true){
  const rings=sections.map(row=>contour(row,n))
  const normals=skin(g,rings,coat)
  if(!cap)return
  for(const i of [0,rings.length-1]){
    const ring=rings[i],p=sections[i]
    const [c,k]=coat[i?coat.length-1:0]
    const center=xyz(vec(0,1,-(p[6]??0)).normalize().multiplyScalar(i?1:-1))
    for(let j=0;j<n;j++){
      const a=ring[j],b=ring[(j+1)%n]
      g.tri([p[0],p[1],p[2]],a,b,c,k,[[0,0],[a[0]-p[0],a[2]-p[2]],[b[0]-p[0],b[2]-p[2]]],
        [center,normals[i][j],normals[i][(j+1)%n]])
    }
  }
}
