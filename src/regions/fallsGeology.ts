import {Build,K} from '../geometry'
import {type Pt,type XZ,TAU,abs,sin,cos,hypot,sat,clamp,mix,smooth,max,min,random,tint,blend} from '../math'
import {tree} from '../flora'
import {WATER} from '../render'

type Sample={p:Pt,c:number}
type Relief=[height:number,spread:number,driftX:number,driftZ:number]
type Band=[height:number,radius:number,tone:number]
type Rng=()=>number
const up:Pt=[0,1,0]

// Individual profiles of the outcrops seen from the white bridge. The
// eastern face is recessed around the intake. The west buttress has a
// split crest, a projecting limestone bed and a scoured foot.
const sections=new Map<number,Relief[]>([
  [-10.86,[[0,1.17,-.08,.12],[.19,1,-.02,.19],[.35,.81,.04,.08],[.51,.87,.12,.06],
    [.65,.69,.13,.02],[.84,.81,.18,.13],[.94,.66,.2,.07],[1,.44,.15,.01]]],
  [-12.94,[[0,1.15,-.18,.13],[.22,1.07,-.12,.11],[.29,.93,-.16,.14],[.48,1.02,-.09,.08],
    [.68,.75,-.05,.01],[.86,.82,.01,.04],[1,.57,0,.01]]],
  [-9.03,[[0,1.14,.06,.11],[.24,1.02,.06,.06],[.51,.81,.13,-.09],[.61,.79,.18,-.12],
    [.76,.62,.04,-.24],[1,.35,-.13,-.16]]],
  [9.34,[[0,1.12,-.12,.19],[.21,1.08,.04,.13],[.34,.89,.09,.18],[.46,.78,.03,.09],
    [.79,.83,.16,.04],[.87,.72,.11,-.04],[1,.48,.02,-.17]]],
  [11.98,[[0,1.21,.06,.19],[.19,.96,-.13,.23],[.52,1.02,-.04,.04],[.77,.73,.1,.11],
    [.89,.83,.13,.06],[1,.57,.05,0]]],
  [8.52,[[0,1.12,-.05,.12],[.31,.92,-.12,.21],[.62,.71,-.05,.1],[1,.34,.24,-.25]]],
  [-1,[[0,1.05,0,0],[.62,1.03,.08,.08],[.8,.91,.04,.09],[.92,.78,.02,-.06],
    [1,.48,-.03,-.19]]],
  [-18.25,[[0,1,.01,-.06],[.38,.87,.07,.02],[.55,.96,0,.13],[.79,.88,.03,-.05],[1,.53,.08,-.24]]]
])

function coordinate(a:Pt,b:Pt,t:number):Pt{
  return [mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]
}
function cross(a:Pt,b:Pt,c:Pt,d:Pt):Pt{
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=d[0]-c[0],v=d[1]-c[1],w=d[2]-c[2]
  const r=y*w-z*v,s=z*u-x*w,t=x*v-y*u
  const inv=1/(hypot(r,s,t)||1)
  return [r*inv,s*inv,t*inv]
}

// One indexed surface carries the continuous erosional folds. Vertices
// are shared around a full ring so light travels across curved edges.
function skin(f:Build,rows:Sample[][],head:Sample,seal:boolean,kind:number=K.stone,buried?:(p:Pt)=>boolean){
  const b=f.geo.get(f.x,f.z,f.level),n=rows[0].length
  const base=b.count
  const hidden=buried?rows.map(row=>row.map(s=>buried(s.p))):undefined
  const vertex=(s:Sample,normal:Pt)=>{
    const [x,y,z]=f.p(...s.p),[nx,ny,nz]=normal
    return b.point(x,y,z,f.c*nx+f.s*nz,ny,f.c*nz-f.s*nx,s.c,kind,x+z*.381,y-z*.207)
  }
  for(let j=0;j<rows.length;j++){
    const row=rows[j]
    for(let i=0;i<n;i++){
      const a=row[(i+n-1)%n].p,c=row[(i+1)%n].p
      const before=rows[max(j-1,0)][i].p,after=rows[j+1]?.[i].p??head.p
      const norm=cross(before,after,a,c)
      const k=vertex(row[i],norm)
      if(j===0)continue
      const next=(i+1)%n
      if(hidden&&hidden[j][i]&&hidden[j-1][i]&&hidden[j][next]&&hidden[j-1][next])continue
      const v=i+1===n?k-n+1:k+1
      const u=k-n,w=v-n
      if((i+j)%2===1){b.face(u,k,w);b.face(k,v,w)}
      else{b.face(u,k,v);b.face(u,v,w)}
    }
  }
  const top=b.count-n,center=vertex(head,up)
  for(let i=0;i<n;i++)b.face(top+i,center,top+(i+1)%n)
  if(seal){
    const bottom=vertex({p:[0,0,0],c:tint(rows[0][0].c,.73)},[0,-1,0])
    for(let i=0;i<n;i++)b.face(base+i,base+(i+1)%n,bottom)
  }
}

function layout(profile:Relief[],t:number):Pt{
  for(let i=1;i<profile.length;i++){
    const [a,r,x,z]=profile[i-1],[b,s,u,v]=profile[i]
    if(t<=b){
      const k=sat((t-a)/(b-a))
      return [mix(r,s,k),mix(x,u,k),mix(z,v,k)]
    }
  }
  return [1,0,0]
}

// Rounded fracture lips, tracing the same bedding dip throughout the range.
// The dark line recessed between lighter bands is real geometry.
function beds(h:number,rng:Rng,shore:boolean,main:boolean):Band[]{
  const rows:Band[]=[]
  if(shore)rows.push([-.386,1.08,.55],[-.017,.976,.58],[.009,.895,.64],[.032,1.025,.82])
  else rows.push([0,.93,.75],[.041,1,.91])
  const count=clamp(Math.round(h/(main?3.08:4.8)),1,main?6:4)
  for(let i=1;i<=count;i++){
    const t=.08+.785*(i-.33-rng()*.36)/count
    const d=min(.024,.143/h,.18/count)
    const depth=.041+.076*rng()
    if(i>1||t>.23)rows.push([t-d*2,1.032,.98])
    rows.push([t-d,1,.984],[t,1-depth,.803],[t+d*.75,1.043,.938],[t+d*2.38,1,1.038])
  }
  rows.push([.922,1.022,1],[.975,.952,1.07],[1,.865,1.11])
  return rows
}

function fern(g:Build,p:Pt,r:number,rng:Rng,color:number){
  const d=g.detail(2)
  const center:Pt=[p[0],p[1]-.032,p[2]]
  const phase=rng()*TAU
  for(let i=0;i<8;i++){
    const a=phase+i*2.4,dx=r*cos(a),dz=r*sin(a)
    const length=.53+.46*rng(),t=(.38+.33*rng())*r
    const tip:Pt=[p[0]+length*dx,p[1]+t*.58,p[2]+length*dz]
    const side=(s:number):Pt=>[p[0]+length*dx*.48+s*dz*.068,p[1]+t,p[2]+length*dz*.48-s*dx*.068]
    const mid:Pt=[p[0]+length*dx*.46,p[1]+t*1.19,p[2]+length*dz*.46]
    d.quad(center,side(1),tip,mid,tint(color,.77+rng()*.19),K.leaves)
    d.quad(center,mid,tip,side(-1),tint(color,1.03+rng()*.126),K.leaves)
  }
}

// Upright saxifrage and trailing sprays use different sectors of the
// campus twig atlas. Their feet grow from the fracture, not from a plane
// offset in front of the rock.
function leaves(g:Build,p:Pt,size:number,rng:Rng,hanging=false){
  const [x,y,z]=p
  const phase=rng()*TAU
  for(let j=0;j<(hanging?3:8);j++){
    const a=phase+j*2.391
    const h=size*(.41+rng()*.72)
    const u=cos(a),v=sin(a),s=size*(.23+.21*rng())
    const dx=hanging?.24*h*u:.75*h*u,dz=hanging?.19*h:.75*h*v
    const dy=h*(hanging?-1:.3+.46*rng())
    const tile=hanging?12+j%2:2+j%2
    const t=(tile%4)*.25,r=Math.floor(tile/4)*.25
    const start=hanging?r:r+.25,end=hanging?r+.25:r
    const uv:XZ[]=[[t,start],[t+.25,start],[t+.25,end],[t,end]]
    const normal:Pt=[u*.52,.71,v*.52]
    g.quad([x-v*s,y,z+u*s],[x+v*s,y,z-u*s],[x+v*s+dx,y+dy,z-u*s+dz],
      [x-v*s+dx,y+dy,z+u*s+dz],blend(0x3c714d,0x86a150,rng()),43,uv,[normal,normal,normal,normal])
  }
}

// A small saxifrage colony with two long lower petals. The flowers point
// towards the light outside the gallery. Rosettes share one rock crevice.
function saxifrage(g:Build,p:Pt,rng:Rng){
  const d=g.detail(2),n=g.detail(3)
  const [x,y,z]=p
  const centre:Pt=[x+.047*(rng()-.5),y+.16+.129*rng(),z+.079]
  d.tube(p,centre,.006,.003,0x626f35,4,K.reeds,false)
  for(let j=0;j<5;j++){
    const a=TAU*j/5+.469*rng()
    const root:Pt=[centre[0]+.103*cos(a),centre[1]+.094*sin(a),centre[2]+rng()*.07]
    d.tube(centre,root,.003,.002,0x7c743f,3,K.reeds,false)
    const size=.029+.019*rng()
    for(let i=0;i<5;i++){
      const b=i*TAU/5+1.57,len=size*(i===2||i===3?1.78:.71)
      const petal=(s:number,v:number,lift:number):Pt=>[root[0]+len*s*cos(b)-v*size*sin(b),
        root[1]+len*s*sin(b)+v*size*cos(b),root[2]+size*lift]
      const left=petal(.663,-.293,.14),right=petal(.664,.293,.13),tip=petal(1,0,.33)
      d.quad(root,left,tip,right,0xffefcc,K.reeds,undefined,undefined,[0xf0826f,0xfff6e4,0xfff9de,0xf3d9e1])
      n.tri(petal(.23,-.11,.079),petal(.23,.11,.076),petal(.61,0,.26),0xac4a45,K.reeds)
    }
  }
}

// Pick the actual exposed edge of the cliff mesh at the planting height.
// The galleries have different elevations but the same railing clearance.
function galleryPlants(f:Build,rows:Sample[][],x:number,top:boolean){
  const width=top?9.05:16.87
  if(abs(abs(x)-(width-1.22))<.81)return
  const rng=random(Math.round(f.x*3127+f.z*6519))
  const count=1+Math.floor(rng()*2.77)
  for(let j=0;j<count;j++){
    const y=2.24+.52+1.44*rng(),offset=(rng()-.5)*1.49
    let score=-Infinity,anchor:Pt|undefined
    for(let k=1;k<rows.length;k++)for(let i=0;i<rows[k].length;i++){
      const a=rows[k-1][i].p,b=rows[k][i].p
      if(a[1]>y||b[1]<y||b[1]-a[1]<.001)continue
      const p=coordinate(a,b,(y-a[1])/(b[1]-a[1]))
      const weight=p[2]-.3*abs(p[0]-offset)
      if(weight>score){score=weight;anchor=p}
    }
    if(!anchor||anchor[2]<.17)continue
    const [u,h,v]=anchor
    const size=.191+.169*rng()
    const p:Pt=[u,h+.032,v+.046]
    chip(f.detail(1),u,h-.046,v-.019,size,.112,size*.51,blend(0x407054,0x737f55,rng()),false,0)
    leaves(f.detail(1),p,size*1.35,rng,true)
    if(j%2===0)fern(f,p,size,rng,blend(0x3a7550,0x8baf51,rng()))
    else leaves(f.detail(1),p,size*.83,rng)
    if(rng()<.43)saxifrage(f,p,rng)
  }
}

// Chiselled plates along oblique faults. Each is a six-sided splinter with
// individual corner fillets and a tilted upper plane, not a scaled boulder.
function splinter(g:Build,x:number,y:number,z:number,rx:number,h:number,rz:number,
  yaw:number,lean:number,pitch:number,col:number,rng:Rng){
  const f=g.at(x,y,z,yaw)
  const hex:XZ[]=[[-1,-.27],[-.63,-.93],[.42,-1],[1,-.39],[.76,.86],[-.49,1]]
  const points=hex.map(([u,v])=>[u*(.9+.16*rng()),v*(.83+.21*rng())])
  const path=points.flatMap(([u,v],i)=>{
    const prev=points[(i+5)%6],next=points[(i+1)%6]
    const bevel=.06+.17*rng()
    return [[mix(u,prev[0],bevel),mix(v,prev[1],bevel)],[mix(u,next[0],bevel),mix(v,next[1],bevel)]]
  })
  const layers=[[0,.86],[.105,1],[.74+rng()*.131,.97],[.951,.862],[1,.666]]
  const droop=(rng()-.5)*.37
  const rows=layers.map(([t,s],j)=>path.map(([u,v],i):Sample=>{
    const r=s*(.955+.091*rng())
    const yy=t*h+u*rx*pitch+v*rz*droop+.084*h*sin(i*1.254+x*3.724)
    const norm=clamp(.5+.3*sin(x+4.17*i),.2,.9)
    const c=blend(col,0x345557,(1-smooth(WATER+.15,WATER+.93,f.y+yy))*.51)
    return {p:[rx*(u*r+lean*t),yy,rz*(v*r+.29*droop*t)],
      c:tint(c,.789+.202*norm+.12*j/4)}
  }))
  skin(f,rows,{p:[lean*rx,h,.29*droop*rz],c:tint(col,1.08)},true)
}

export function scree(g:Build){
  const rng=random(31202711),stone=()=>blend(0x56696a,0xa59e89,.16+.81*rng())
  // Both talus fans rest on a shallow sill. Keep the pockets between
  // neighbouring fragments shallow enough to wade out in any direction.
  g.slab([[-17.8,-1.68],[-9,-1.4],[-6.49,.8],[-6.19,2.39],[-7.72,2.97],
    [-10.17,3.46],[-13.62,3.57],[-16.63,2.91],[-17.8,1]],-5.91,WATER-.48,0x395456,K.pebble,'stone')
  g.slab([[6.88,-1.38],[10.1,-2.77],[17.91,-1.99],[19.18,-.32],[16.99,.43],
    [15.31,1.52],[12.03,2.26],[9.05,2.46],[7.28,2.06]],-5.99,WATER-.47,0x495958,K.pebble,'stone')
  // Shear planes meet at the foot of the two forecliffs, then turn into
  // smaller shards around the tongue of land on the western side.
  const folds=[
    [-13.59,-3.66,1.81,2.18,4.29,1.16,.04,.22,.15],
    [-13.15,-2.07,1.43,1.73,3.54,.92,-.21,.41,.28],
    [-14.63,-3.39,1.46,1.28,3.13,.81,.32,.36,.21],
    [-12.08,-3.52,2.07,1.61,2.51,.94,-.21,.38,.19],
    [-11.37,-1.3,1.02,1.48,3.32,.85,.71,-.36,.51],
    [-8.25,-3.47,1.55,1.42,1.93,1.01,.48,-.36,-.32],
    [-9.32,-1.84,1.45,1.19,2.42,.97,.07,-.25,-.42],
    [-10.12,1.17,.36,1.49,5.31,.94,.438,.44,.52],
    [-11.86,1.69,.135,.95,2.95,1.03,-.075,.64,.21],
    [-11.09,4.21,.361,1.16,4.23,.75,.54,.53,.11],
    [-9.29,7.03,.18,1.27,3.81,.92,.23,.44,.48],
    [-10.09,9.67,.17,1.62,1.56,.83,-.21,.31,.35],
    [-16.22,-2.8,.27,2.21,3.22,1.33,.3,.3,.41],
    [-17.57,-3.49,.33,1.64,1.91,.92,-.11,.32,.17],
    [-15.45,1.52,-.35,1.79,1.49,.91,.54,.21,.17],
    [7.7,-3.62,1.11,1.27,1.8,1.11,-.27,.56,.16],
    [9.42,-3.82,1.58,2.3,2.95,1.25,-.53,.26,.06],
    [11.21,-3.52,1.15,1.93,3.67,1.54,.14,-.26,-.29],
    [11.38,.23,.235,1.67,3.67,1.23,-.28,-.21,-.24],
    [10.14,1.81,-.154,1.38,4.67,1.145,-.18,.26,-.12],
    [11.61,4.88,-.18,1.46,5.19,1.04,.16,-.33,-.37],
    [13.82,-2.24,-.1,1.89,4.87,.87,.04,-.14,.25],
    [14.54,1.54,-.36,1.62,4.47,.81,.17,-.49,-.35],
    [13.52,-3.61,.759,1.91,2.24,.84,-.12,-.25,.12],
    [-5.37,30.21,-39.11,2.19,3.84,1.914,-.24,.07,.34],
    [-2.45,30.21,-42.42,2.32,4.69,1.79,.12,.29,.12],
    [3.4,30.22,-40.49,2.52,4.16,1.67,.15,-.23,-.31],
    [-18.62,6.07,-8.99,1.89,7.48,1.41,.31,.44,.51],
    [-16.39,6.27,-9,1.78,7.82,1.22,.18,.14,.11],
    [-14.98,5.48,-8.82,1.54,6.21,.97,.63,.31,-.44],
    [-15.78,9.97,-8.63,1.63,4.8,1.31,-.22,-.43,-.26],
    [-12.92,8.69,-8.56,2.35,5.94,1.6,-.17,-.28,.26],
    [-11.56,11.26,-9.41,1.86,2.87,1.64,-.52,-.18,.14]
  ]
  for(const [x,y,z,r,h,d,yaw,lean,dip] of folds){
    const color=stone()
    splinter(g,x,y,z,r,h,d,yaw,lean,dip,color,rng)
    const q=g.at(x,y,z,yaw)
    if(y<WATER+.52)q.collider(lean*r*.38,-.87,0,r*1.53,h+.71,d*1.63,'ground','stone')
    for(let j=0;j<3;j++){
      const side=j%2===0?1:-1
      const y0=.14*j*h
      splinter(q.detail(1),r*(.47*side+.18*lean),y0,.61*d,
        r*(.31+.23*rng()),h*(.24+.29*rng()),d*(.3+.16*rng()),.16*side,lean*1.13,dip,tint(color,.92+rng()*.21),rng)
    }
    if(y+h>WATER+.27&&rng()>.36){
      const p:Pt=[lean*r,h-.093,.036]
      leaves(q.detail(1),p,.434+.41*rng(),rng)
      fern(q,p,.27+rng()*.24,rng,0x64934b)
    }
  }
  for(const [x,z,w,angle] of [[-15.2,2.43,2.21,.08],[-12.31,3.1,1.64,-.23],[-9.55,3.16,2.64,.03],
    [8.63,1.91,1.68,.33],[11.3,1.81,1.64,.11],[14.59,1.12,1.83,.31],[-16.32,-48.21,4.4,.02]]){
    const q=g.at(x,WATER,z,angle)
    for(let i=0;i<17;i++){
      const r=.131+.794*rng()**2,u=w*(rng()*2-1),v=rng()*.63-.18
      const h=r*(.45+.78*rng())
      const c=stone()
      chip(q.detail(1),u,-h*.42,v,r,h,r*.73,c,h>.54)
      if(i<4)splinter(q.detail(2),u,-h*.57,v+.23,r*.67,h*.91,r*.54,angle+rng()*.75,.17,.14,tint(c,1.07),rng)
    }
  }
}

// Split slabs, gravel and water-worn fragments use asymmetric sections,
// a pitched upper plane and worn corners. Small gravel omits hidden rings.
export function chip(g:Build,x:number,y:number,z:number,rx:number,h:number,rz:number,col=0x778481,solid=false,heading?:number){
  const rng=random(Math.round((g.x+x)*159241+(g.z+z)*13027+rx*61329))
  const a=heading??(rng()-.5)*1.84
  const f=g.at(x,y,z,a)
  const n=max(rx,rz)>.62?12:rx>.175?9:6
  const tilt=(rng()-.5)*.47,lean=(rng()-.5)*.44
  const skew=(rng()-.5)*.51
  const dry=blend(col,0xc1b69f,.04+.165*rng())
  const cuts=n===6?[[-.27,.93],[.59,.95],[.92,.51]]:
    [[-.23,.83],[.22,1],[.47+rng()*.16,.967],[.82,.737],[.94,.42]]
  const profile=Array.from({length:n},(_,i)=>{
    const theta=(i+.22*rng())*TAU/n
    const power=.55+.37*rng(),scale=.78+.258*rng()
    const p=(v:number)=>Math.sign(v)*Math.pow(abs(v),power)*scale
    const u=p(cos(theta)),v=p(sin(theta))
    return [u+.146*v,v,tilt*u+skew*v,rng()*.1]
  })
  const rows:Sample[][]=cuts.map(([t,s],j)=>profile.map(([u,v,slope,w])=>{
    const r=s*(.917+.135*rng())
    const p:Pt=[rx*(r*u+lean*t),h*(t+(.85*t+.15)*slope-w),rz*(r*v+skew*.47*t)]
    const stain=1-smooth(WATER-.06,WATER+.41,p[1]+f.y)
    const pigment=blend(dry,0x294e4e,stain*.56)
    return {p,c:tint(pigment,(.79+.296*j/(cuts.length-1))*(.945+.1*rng()))}
  }))
  const tip:Pt=[lean*rx,h,skew*.47*rz]
  skin(f,rows,{p:tip,c:tint(dry,1.05)},false,K.pebble)
  if(solid){
    const hit=f.disc(0,-.31,0,min(rx,rz)*.77,h+.26,'ground','stone')
    hit.cap=(u,v)=>{
      const [ox,oz]=f.local(u,v)
      return f.y+h*(.98-.196*hypot(ox/rx-lean,oz/rz))
    }
  }
}

// Give long silhouette chords a worn shoulder. A crack follows the bed
// through several rows instead of a separate set of random points per ring.
function eroded(rows:Sample[][],phase:number,scale:number,near:boolean){
  const n=rows[0].length,length=rows.length
  const spans=rows[1].map(({p},i)=>{
    const q=rows[1][(i+1)%n].p
    const span=hypot(p[0]-q[0],p[2]-q[2])
    return span>(near?.453:.837)&&sin(i*2.4+phase)>-.659
  })
  return rows.map((row,j)=>{
    const next:Sample[]=[]
    for(let i=0;i<n;i++){
      next.push(row[i])
      if(!spans[i])continue
      const a=row[(i+n-1)%n].p,b=row[i].p,c=row[(i+1)%n].p,d=row[(i+2)%n].p
      const t=j/(length-1),seed=i*2.92+phase
      const s=.47+.079*sin(seed+4.8*t)
      const r=coordinate(b,c,s)
      const ripple=sin(seed*1.778+.13*j)+.37*sin(11.*t+seed)
      const depression=smooth(.36,1,sin(seed+.92*t))*.071
      const shape=.017*ripple-depression
      const q=(k:number)=>clamp(r[k]+(b[k]-a[k]+c[k]-d[k])*.059+shape*r[k],min(b[k],c[k])-.045,max(b[k],c[k])+.045)
      const h=r[1]+.028*scale*sin(seed*1.317+1.6*t)*smooth(.14,.75,t)
      const color=blend(row[i].c,row[(i+1)%n].c,s)
      next.push({p:[q(0),h,q(2)],c:tint(color,1-.93*depression+.037*ripple)})
    }
    return next
  })
}

// Fern fronds turn towards the open side of the ledge. The coppery tips
// are the youngest leaflets on the tapering, recurved spine.
function lipFern(g:Build,p:Pt,bearing:number,r:number,rng:Rng){
  const f=g.at(...p,-bearing).detail(2)
  const color=blend(0x337054,0x94a953,rng()*.89)
  for(let j=-2;j<=2;j++){
    const a=f.at(0,0,0,j*.56+.21*rng())
    const size=r*(.71+.338*rng()),lift=.83+.53*rng()
    const stem=(t:number,w=0):Pt=>[t*size,size*(lift*t-.892*t*t+abs(w)*.24),w*size]
    let last=stem(0)
    for(let k=1;k<8;k++){
      const t=k/8,q=stem(t)
      a.rod(last,q,.009*size,tint(color,1.18),K.leaves,3)
      last=q
      if(k<2)continue
      const span=.185*sin(t*2.81)
      for(const s of [-1,1]){
        const tilt=t+.18-.032*t,leaf=tint(color,.78+t*.455+.08*s)
        a.quad(q,stem(t+.111,s*span*.375),stem(tilt,s*span),stem(t+.052,s*span*.576),leaf,K.leaves)
      }
    }
    a.tri(stem(.778,.066),stem(.778,-.066),stem(1.019),tint(color,1.25),K.leaves)
  }
}

// Chip points and moss are tied to the actual eroded surface. The places
// used for climbing, crossing the catwalks and both ladders stay bare.
function cleftGarden(f:Build,rows:Sample[][],x:number,z:number,phase:number,r:number){
  const rng=random(Math.round((phase+23.71)*128421))
  const n=rows[0].length
  for(let k=0;k<7;k++){
    const i=Math.floor((.044+.432*rng())*n)
    const j=rows.length-2-Math.floor(rng()*(rows.length-5)*.71)
    const q=rows[j][i],p=q.p
    const xx=x+p[0],zz=z+p[2],yy=f.y+p[1]
    if(yy<1.97||zz< -4.93&&zz> -8.42&&yy<4.2||
       zz< -7.03&&zz> -38&&yy<17.72&&(abs(xx+24)<2.54||abs(xx-22)<2.55)||
       yy>14&&yy<19.2&&(abs(xx+12.55)<2.79||abs(xx-13.2)<2.74||abs(zz+21.53)<2.26))continue
    const a=Math.atan2(p[2],p[0]),radius=min(1.11,r*(.15+.197*rng()))
    const rock=f.detail(1)
    if(k%3===0){
      const h=radius*(.34+.29*rng())
      chip(rock,p[0],p[1]-.54*h,p[2],radius*.687,h,radius*.553,blend(q.c,0x91a56b,.36),false,-a)
      if(k===0||rng()<.38){
        lipFern(f,[p[0],p[1]+h*.355,p[2]],a,.727*radius,rng)
      }else leaves(rock,[p[0],p[1]+h*.319,p[2]],.575*radius,rng,true)
      continue
    }
    // Irregular enamel-like streaks of pale rock sit proud of a darker
    // recessed bed. Keep their contour flush with the indexed triangles.
    const point=(u:number,v:number):Pt=>{
      const b=rows[j][i+1].p,c=rows[j+1][i].p
      const q:Pt=[p[0]+(b[0]-p[0])*u+(c[0]-p[0])*v,p[1]+(b[1]-p[1])*u+(c[1]-p[1])*v,p[2]+(b[2]-p[2])*u+(c[2]-p[2])*v]
      q[0]+=.013*cos(a);q[2]+=.013*sin(a)
      return q
    }
    const c=blend(q.c,0xcabc94,.25+rng()*.29)
    const v=.182+rng()*.13
    const det=rock.detail(2)
    det.quad(point(.03,v),point(.262,v+.041),point(.251,v+.126),point(.044,v+.06),c,K.stone)
    det.tri(point(.262,v+.041),point(.627,v*.81),point(.251,v+.126),c,K.stone)
  }
}

export function crag(g:Build,x:number,z:number,rx:number,rz:number,top:number,bottom=-6,cover=0){
  const rng=random(Math.round((g.x+x)*98213+z*1317+top*173))
  const f=g.at(x,bottom,z)
  const minR=min(rx,rz)
  const wet=bottom<=WATER+.05&&top>WATER+.85
  const h=top-bottom,water=wet?WATER-bottom:0,H=h-water
  const basalt=blend(0x687774,0xa4a39a,.15+rng()*.79)
  const base:XZ[]=[[-.72,-1],[.46,-1],[1,-.54],[1,.57],[.64,1],[-.51,1],[-1,.6],[-1,-.57]]
  const footprint:XZ[]=base.map(([a,b])=>[a*rx*(.88+rng()*.12),b*rz*(.86+rng()*.14)])
  const feature=z>-5&&x>-19&&x<22
  const hero=feature||z< -28&&abs(x)<10||z===-17.8||z===-17.53||z===-24.75
  const close=minR<1.2
  const sampleCount=feature?5:hero?4:close||z< -23?2:3
  const n=8*sampleCount
  const phase=rng()*TAU
  const dx=rng()-.5,dz=rng()-.5
  const peak=cover>1.1?.73:.61
  const shape:Relief[]=(x===-9.03&&z< -7?undefined:sections.get(x))??[
    [0,1.035,0,0],[.33,.98+.117*rng(),dx*.23,dz*.14],
    [.67,.89+.169*rng(),dx*.15,dz*.31],[.91,.81+.161*rng(),dx*.24,dz*.153],
    [1,peak+.148*rng(),dx*.23,dz*.21]]
  const [width,shiftX,shiftZ]=layout(shape,1)
  const crown:Pt=[rx*shiftX,h,rz*shiftZ]
  const shade=blend(0x375f42,0x7e8e49,rng()*.64)
  const color=blend(basalt,0x465959,feature?.135:0)
  const aspect=TAU*(.5+.5*sin(3.189*x+z*4.417))
  const cleft=Array.from({length:n},(_,i)=>{
    const k=i/sampleCount,side=Math.floor(k),a=k-side
    const [u,v]=footprint[side],[u1,v1]=footprint[(side+1)%8]
    const [u0,v0]=footprint[(side+7)%8]
    const cut=(1-a)*a*.15
    const U=mix(u,u1,a)+(a===0?(u0+u1-2*u)*.065:u*cut)
    const V=mix(v,v1,a)+(a===0?(v0+v1-2*v)*.065:v*cut)
    const notch=rng()<(feature?.18:.15)?rng()*.175+.051:0
    return {u:U,v:V,notch,relief:rng()-.5,phase:rng()*TAU}
  })
  const layers=beds(H,rng,wet,hero)
  const crestSlope=clamp(H*.109,.15,hero?1.39:.91)
  const bedding=clamp(.061*H,.22,1.43)
  const rows:Sample[][]=layers.map(([t,shapeScale,tone],j)=>{
    const [size,sx,sz]=layout(shape,max(t,0))
    return cleft.map(({u,v,notch,relief,phase:phi},i):Sample=>{
      const a=TAU*i/n
      const roll=sin(a*3+phase+t*4.75)+.42*sin(a*6-phase+t*3.5)
      const gap=notch*(.52+.67*sin(t*8+phi))
      const shift=.046*sin(a*5+t*5+phi)+.045*roll+.087*relief
      const bed=.19+.81*smooth(-.25,.71,sin(phase+a*2.92+t*11.3)+.31*cos(a*7+phi*.37+t*23.6))
      const sizeChange=t>.91||t<.07?1:bed
      const hollow=.104*smooth(.38,.94,cos(2*a-aspect+.771*t))*sin(t*4.31+aspect)
      const scarp=smooth(.52,.96,t)*(.176*sin(a+aspect)+.095*cos(3*a+phase))
      const step=clamp(size*mix(1,shapeScale,sizeChange)*(1+shift-gap+hollow+scarp),.26,feature?1.37:1.176)
      const lean=sin(phase+t*5.3)*.041
      let xx=u*step+sx*rx+v*lean,zz=v*step+sz*rz-u*lean
      const fold=.17*dx*cos(a)+.33*dz*sin(a)+.174*roll+.088*relief+.091*sin(phi+t*4.1)
      const upper=smooth(.76,1,t)
      const slope=(fold*bedding+.169*xx-.112*zz)*smooth(.01,.22,t)*(1-upper)
      const etched=(.312*sin(a*2+phase)+.21*roll+relief*.31-.364+.32*sin(a+aspect))*crestSlope*upper
      const yy=j===0?0:water+H*t+slope+etched
      // Rock was excavated around the service stairs. Preserve the same
      // clearance on all the new ridges, not only on the collision hull.
      const elevation=yy+bottom
      if(z< -7.9&&z> -37.52&&elevation<16.72){
        if(x< -25.7)xx=min(xx,-25.76-x)
        if(x> -22.4)xx=max(xx,-22.16-x)
        if(x>23.75)xx=max(xx,23.84-x)
        if(x<20.38)xx=min(xx,20.21-x)
      }
      if(z< -7&&z> -38&&elevation>15.31&&elevation<18.77){
        if(x< -14.4)xx=min(xx,-14.57-x)
        if(x> -10.7)xx=max(xx,-10.62-x)
        if(x>15)xx=max(xx,15.11-x)
        if(x<11.4)xx=min(xx,11.26-x)
      }
      if(z< -8&&elevation<3.2)zz=min(zz,-8.033-z)
      if(z>=-5&&elevation<3.2)zz=max(zz,-4.981-z)
      if(z< -23.16&&elevation>=15.45&&elevation<18.44&&abs(x)<11)zz=min(zz,-23.06-z)
      const atW=WATER-(yy+bottom)
      const crestLine=.069*sin(u*4.531+v*1.313)+.187*sin(u*1.27+v*2.63)
      const tide=-atW+crestLine
      const worldX=xx+x,worldZ=zz+z
      const poolHeight=worldZ< -32.4?31.9:worldZ< -22.04?24.7:worldZ< -6.77?15.4:WATER
      const flowEdge=(1-smooth(6.,9.,abs(worldX)))*(1-smooth(.16,1.1,abs(poolHeight-elevation+crestLine)))
      const stain=max(flowEdge,1-smooth(.093,.897,tide))
      const streak=smooth(.34,.94,cos(15*a+aspect+1.47*t)+.33*cos(31*a+aspect))
      const humid=.055+.131*(.5+.5*sin(a*6.74+t*2+phase))+.136*streak
      const moss=sat((upper*(cover>0?.57:.19)+gap*.91)*(.74+.53*sin(phase+a*3)))
      const vein=blend(color,0x4f7865,clamp(humid,0,.72))
      const dryBand=(1-smooth(.013,.137,abs(tide-.78)))*.29
      const rockFace=blend(blend(vein,shade,moss),0x284c50,stain*.69)
      const pigment=blend(rockFace,0xbac1aa,dryBand)
      const light=mix(1,tone,sizeChange)*(.986+.072*sin(a*3.44+phase+t*9.3)+.152*relief-gap*.79-.069*streak)
      return {p:[xx,yy,zz],c:tint(pigment,light)}
    })
  })
  // A second, irregular top contour gives each summit a crown rather
  // than a flat lid. Roots and grasses are fitted to this surface.
  const outer=rows[rows.length-1]
  const inner=outer.map(({p,c},i)=>{
    const q=coordinate(crown,p,.44+.167*rng())
    q[1]=h+(.069*sin(phase+i*TAU*4/n)-.037)*crestSlope
    return {p:q,c:cover>0?blend(c,shade,.48+rng()*.47):tint(c,1.04)}
  })
  rows.push(inner)
  const buried=([a,b,c]:Pt)=>{
    const u=x+a,v=z+c,y=bottom+b
    return y<14.76&&u> -19.37&&u<17.34&&v> -34.03&&v< -8.29
  }
  const silhouette=H>4.6&&minR>1.4?eroded(rows,phase,min(3,minR),hero):rows
  skin(f,silhouette,{p:crown,c:cover>0?shade:tint(color,1.07)},bottom>WATER,K.stone,buried)
  if(z===-8.63||z===-23.7)galleryPlants(f,silhouette,x,z===-23.7)
  if(minR>1.83&&H>6.3&&z> -44.5&&abs(x)<31){
    cleftGarden(f,silhouette,x,z,phase,minR)
  }
  const shapeAt=(r:number,x:number,z:number)=>footprint.map(([u,v])=>f.xz(u*r+x,v*r+z))
  if(!feature||h<3.5){
    f.space.polygon(shapeAt(.91,0,0),f.y,f.y+h,'stone','ground')
  }else{
    const split=water+.48*H,upper=water+.86*H
    const [s,cx,cz]=layout(shape,.69)
    f.space.polygon(shapeAt(.91,0,0),f.y,f.y+split,'stone','ground')
    f.space.polygon(shapeAt(s*.96,cx*rx,cz*rz),f.y+split,f.y+upper,'stone','ground')
    f.space.polygon(shapeAt(width*.98,crown[0],crown[2]),f.y+upper,f.y+h,'stone','ground')
  }
  if(cover>1.1)tree(f,...crown,cover,'pine')
  if(cover>0){
    for(let i=0;i<n;i+=3){
      const [u,y,v]=inner[i].p
      if(rng()<.65){
        fern(f,[u,y,v],clamp(minR*.133,.12,.47),rng,tint(shade,1.38))
        if(minR>1.66)leaves(f.detail(1),[u,y-.036,v],clamp(minR*.252,.22,.89),rng)
      }
      else if(minR>1.7){
        const size=.18+.25*rng()
        chip(f.detail(1),u,y-.077,v,size,size*.67,size*.68,color)
      }
    }
  }
  if(minR>1.7&&top>2){
    const d=f.detail(1)
    for(let i=0;i<n;i++){
      if(rng()>.19||outer[i].p[2]<0)continue
      const l=clamp(H*.27*rng(),.56,4.12)
      const off=(p:Pt):Pt=>[p[0]*1.017,p[1],p[2]*1.017]
      let prev=off(outer[i].p)
      for(let j=rows.length-3;j>0;j--){
        const target=off(rows[j][i].p)
        const step=clamp((l-(outer[i].p[1]-prev[1]))/max(.01,prev[1]-target[1]),0,1)
        if(step<=0)break
        const end=coordinate(prev,target,step)
        d.rod(prev,end,.015,0x455934,K.reeds,3)
        const groups=Math.ceil(hypot(end[0]-prev[0],end[1]-prev[1],end[2]-prev[2])/.181)
        for(let k=0;k<groups;k++){
          const p=coordinate(prev,end,k/groups)
          if(k%2===0)leaves(d,p,.423+.324*rng(),rng,true)
        }
        prev=end
        if(step<1)break
      }
    }
  }
}
