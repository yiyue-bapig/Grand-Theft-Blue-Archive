import { Build, K } from '../geometry'
import { TAU, atan2, cos, sin, hypot, max, min, mix, clamp, sat, smooth, random, tint, blend, ring, type Pt, type XZ } from '../math'

type StoneVertex={p:Pt;color:number;n:Pt}
export function grainPoint(p:Pt,color:number):StoneVertex{return {p,color,n:[0,0,0]}}
const unit=(x:number,y:number,z:number):Pt=>{
  const inv=1/max(.00001,hypot(x,y,z))
  return [x*inv,y*inv,z*inv]
}
function plane(a:Pt,b:Pt,c:Pt,d:Pt){
  const x=a[0]-c[0],y=a[1]-c[1],z=a[2]-c[2]
  const u=b[0]-d[0],v=b[1]-d[1],w=b[2]-d[2]
  return unit(y*w-z*v,z*u-x*w,x*v-y*u)
}

// Shared corner normals soften fractured surfaces without averaging across
// undercuts. Per-vertex albedo stays continuous along the whole formation.
export function stratum(g:Build,grid:StoneVertex[][],facet:number,wrap=true){
  const count=grid.length,rows=grid[0].length
  for(let i=0;i<count;i++){
    const left=grid[i?i-1:wrap?count-1:0],right=grid[i+1<count?i+1:wrap?0:i]
    for(let j=0;j<rows;j++)grid[i][j].n=plane(grid[i][min(rows-1,j+1)].p,right[j].p,grid[i][max(0,j-1)].p,left[j].p)
  }
  for(let i=0;i<count-(wrap?0:1);i++){
    const a=grid[i],b=grid[(i+1)%count]
    for(let j=1;j<rows;j++){
      const corners=[b[j-1],a[j-1],a[j],b[j]]
      const p=corners.map(q=>q.p)
      const normal=plane(p[0],p[1],p[2],p[3])
      const ns=corners.map(({n})=>{
        const k=facet+(1-facet)*smooth(.65,.04,normal[0]*n[0]+normal[1]*n[1]+normal[2]*n[2])
        return unit(mix(n[0],normal[0],k),mix(n[1],normal[1],k),mix(n[2],normal[2],k))
      })
      g.quad(p[0],p[1],p[2],p[3],corners[0].color,K.stone,p.map(([x,y,z])=>[x+.35*z,y-.24*z]),ns,corners.map(q=>q.color))
    }
  }
}

// Cracks and mineral veins wander through adjacent strata. Summits retain
// a level tread and the same collision outline as the original jump routes.
export function crag(g:Build,x:number,z:number,base:number,top:number,rx:number,rz:number,moss=false,tone=0x7f9197){
  const rnd=random(Math.round(x*488+z*371+top*116))
  const sides=7+Math.floor(2*rnd()),a=TAU*rnd(),h=top-base
  const rim=ring(x,z,rx,sides,a,rz).map(([u,v]):XZ=>[mix(x,u,.926+rnd()*.108),mix(z,v,.926+rnd()*.108)])
  const big=rx>2.75,div=big?3:2,n=sides*div
  const bands=big?min(6,2+Math.floor(h/5)):1
  const phase=rnd()*TAU,leanX=(rnd()-.5)*.23,leanZ=(rnd()-.5)*.21
  const lichens=blend(0x48634b,0x68815c,rnd())
  const shades=Array.from({length:bands},()=>blend(0x536677,0xb7a888,rnd()))
  const grid:StoneVertex[][]=[]
  for(let i=0;i<n;i++){
    const j=Math.floor(i/div),t=(i%div)/div
    const p=rim[j],q=rim[(j+1)%sides]
    const u=mix(p[0],q[0],t)-x,v=mix(p[1],q[1],t)-z
    const th=atan2(v/rz,u/rx)
    const column:StoneVertex[]=[]
    const folding=.068*sin(th*3+phase)+.052*sin(5*th-a)+.036*cos(9*th+phase)
    const scar=(rnd()-.48)*(big?.192:.076)
    const shadow=1+.064*sin(7*th)+.73*scar
    const tintBase=blend(tone,0xb1a887,.18*sat(.37+.77*cos(4*th+phase)))
    const face=(t:number,r:number,color:number,light:number,noise=1)=>{
      const rockline=folding*sin(1.21+t*2.86+phase)+.037*cos(th*3+t*10.71)+scar
      const fissure=big?.128*sat(.5+.5*cos(th*6.1+.81*sin(t*7.+a)+phase))**5:0
      const s=r+(rockline-fissure)*noise
      const dx=rx*leanX*sin(t*2.78),dz=rz*leanZ*sin(t*2.78)
      const y=base+h*t
      const wet=smooth(-.14,-3.03,y)
      const weather=blend(color,0x344e55,wet*.497)
      column.push(grainPoint([x+u*s+dx,y,z+v*s+dz],tint(weather,light*shadow*(1-fissure))))
    }
    face(0,1.02,tone,.74)
    const shear=.043*sin(2*th+phase)+.028*cos(3*th-a)+.017*(rnd()-.5)
    for(let k=0;k<bands;k++){
      const t=.783*(k+.76+.14*sin(1.34*k+2*th+a)+shear)/bands
      const radius=1-.136*t+.048*sin(2.6*k+3*th)+.041*cos(5*th-1.14*k)
      const slab=blend(tintBase,shades[k],.27+.155*rnd())
      const lift=.026/(.47+bands*.245)
      const opening=sat(.49+.53*sin(k*3.4+th*3.+a)+.29*sin(phase+8*th-5.05*k))
      const split=big?.008+opening*(.031+.079*rnd()):.016+.032*rnd()
      const damp=sat(.57+.75*cos(3*th+k+phase))
      const vein=blend(slab,lichens,.386*damp)
      face(t-lift*2,radius+.009,slab,.94+.16*rnd())
      face(t-lift,radius-split,vein,.952-.321*opening+.074*rnd())
      face(t,radius-split*.745,vein,.942-.182*opening+.101*rnd())
      face(t+lift,radius+.024*opening,slab,1.018+.087*rnd())
    }
    const mantle=moss?blend(tintBase,lichens,.62):tintBase
    const cap=moss?blend(0x427551,0x669158,.43+.32*sin(th*3)):tint(tintBase,1.09)
    face(.838+.027*cos(2*th+phase),.858,tintBase,.963)
    face(.919+shear*.613,.835,mantle,1.001,.81)
    face(.97+shear*.209,.816,blend(mantle,cap,.57),1.028,.69)
    face(1,.786,cap,1,big?.59:.135)
    grid.push(column)
  }
  stratum(g,grid,big?.325:.264)
  const edge=grid.map(v=>v[v.length-1])
  const crown=moss?0x549259:tint(tone,1.125)
  for(let i=0;i<edge.length;i++){
    const p=edge[i],q=edge[(i+1)%edge.length]
    g.tri([x,top,z],q.p,p.p,crown,moss?K.lawn:K.stone,undefined,undefined,[crown,q.color,p.color])
  }
  g.space.polygon(rim.map(([u,v])=>[mix(x,u,.837),mix(z,v,.837)]),base,top,moss?'grass':'stone')
}

// Rounded water-worn talus. Fine rubble remains uncollided, large blocks have
// a walkable, slightly crowned top under the same weathered exterior.
export function boulder(g:Build,x:number,y:number,z:number,rx:number,h:number,rz:number,col:number,solid=false){
  const [u,v]=g.xz(x,z)
  const rnd=random(Math.floor(107*u+481*v+93*h))
  const main=solid&&h>1.38&&g.y+y+h>-1.9
  const n=main?8:7,a=TAU*rnd(),lean=(rnd()-.5)*.29
  const grid:StoneVertex[][]=[],top:Pt=[x+rx*lean,y+h,z]
  const c=blend(col,0x867f72,.237*rnd())
  for(let j=0;j<n;j++){
    const th=a+TAU*(j+rnd()*.272)/n
    const ux=rx*cos(th),vz=rz*sin(th)
    const r=.94+.09*sin(th*3)+.138*rnd()
    const hue=blend(c,0x586e52,.225*sat(.235+.72*cos(2*th+a)+.23*rnd()))
    const row:StoneVertex[]=[]
    const p=(f:number,w:number,light:number)=>{
      const pt:Pt=[x+ux*r*w+rx*lean*f,y+h*f,z+vz*w*r]
      const wet=smooth(-.39,-2.85,g.y+pt[1])
      row.push(grainPoint(pt,tint(blend(hue,0x3a565e,.43*wet),light)))
    }
    p(-.19,.974,.744)
    if(g.y+y> -3.89||h>5)p(.329+.167*rnd(),1.032,.884+.106*rnd())
    if(main)p(.681+.113*sin(th*3+a),.91+.12*rnd(),.942+.102*rnd())
    p(.798+.083*rnd(),.736+.119*rnd(),.969+.096*rnd())
    p(.92+.051*rnd(),.365+.154*rnd(),1.046+.106*rnd())
    grid.push(row)
  }
  stratum(g,grid,.204)
  for(let i=0;i<n;i++){
    const p=grid[i].at(-1)!,q=grid[(i+1)%n].at(-1)!
    g.tri(top,q.p,p.p,c,K.stone,undefined,[[0,1,0],q.n,p.n],[tint(c,1.143),q.color,p.color])
  }
  if(solid){
    const b=g.disc(x,y-.31,z,min(rx,rz)*.771,h+.31,'ground','stone')
    b.cap=(u,v)=>{
      const [s,t]=g.local(u,v)
      return g.y+y+h*(.997-.166*clamp(hypot((s-x)/rx,(t-z)/rz),0,1)**1.6)
    }
  }
}
