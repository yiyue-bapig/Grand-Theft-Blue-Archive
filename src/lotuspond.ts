import {Build,K} from './geometry'
import {WATER} from './render'
import {PI,TAU,blend,clamp,cos,hypot,max,min,mix,random,sin,tint,type Pt,type XZ} from './math'

type Random=()=>number
type Site={x:number;z:number;r:number}
// The pond-petal branch in static.frag keeps the pale tissue translucent in shade.
const bloomUV:XZ[]=[[3,0],[3,0],[3,0]]
const between=(a:Pt,b:Pt,t:number,dy=0):Pt=>[mix(a[0],b[0],t),mix(a[1],b[1],t)+dy,mix(a[2],b[2],t)]

// A continuous surface shares normals at the rings. Each petal has its own
// seam so the brighter rolled edge stays distinct from the petal behind it.
class Surface {
  points:Pt[]=[]
  colors:number[]=[]
  normals:Pt[]=[]
  indices:number[]=[]
  vertex(p:Pt,color:number){
    this.points.push(p);this.normals.push([0,0,0]);this.colors.push(color)
    return this.points.length-1
  }
  face(a:number,b:number,c:number){
    this.indices.push(a,b,c)
    const p=this.points[a],q=this.points[b],r=this.points[c]
    const u=q[0]-p[0],v=q[1]-p[1],w=q[2]-p[2],x=r[0]-p[0],y=r[1]-p[1],z=r[2]-p[2]
    for(const i of [a,b,c]){
      const n=this.normals[i]
      n[0]+=v*z-w*y;n[1]+=w*x-u*z;n[2]+=u*y-v*x
    }
  }
  link(a:number[],b:number[],loop=false){
    const n=max(a.length,b.length)
    for(let j=0;j<n-(loop?0:1);j++){
      const k=(j+1)%n
      if(a.length>1)this.face(a[j],a[k],b.length>1?b[k]:b[0])
      if(b.length>1)this.face(a.length>1?a[j]:a[0],b[k],b[j])
    }
  }
  emit(g:Build,floral=false){
    const batch=g.geo.get(g.x,g.z,g.level),base=batch.count
    for(let i=0;i<this.points.length;i++){
      const p=this.points[i],n=this.normals[i],k=1/(hypot(...n)||1)
      batch.point(...g.p(...p),k*(g.c*n[0]+g.s*n[2]),k*n[1],k*(g.c*n[2]-g.s*n[0]),this.colors[i],K.petal,floral?3:0,0)
    }
    for(let i=0;i<this.indices.length;i+=3)batch.face(base+this.indices[i],base+this.indices[i+1],base+this.indices[i+2])
  }
}

// Stems and the surfaces they support use the same small vertical wave in
// static.vert. The foot starts below the water plane, including at the crest.
function stem(g:Build,height:number,r:number,rng:Random){
  const a=rng()*TAU
  const color=blend(0x38633d,0x85a449,rng())
  const s=new Surface()
  let previous:number[]=[]
  for(const t of height<.15?[0,1]:[0,.34,.68,1]){
    const bend=-.21*(1-t)*(1-t*.46),sway=.025*sin(PI*t)
    const x=bend*cos(a)+sway*sin(a),z=bend*sin(a)-sway*cos(a)
    const radius=r*(1-.26*t),row:number[]=[]
    for(let j=0;j<4;j++){
      const th=j*TAU/4
      const p:Pt=[x+radius*cos(th),mix(-.23,height-.001,t),z+radius*sin(th)]
      row.push(s.vertex(p,tint(color,.88+.26*t)))
    }
    if(previous.length)s.link(previous,row,true)
    previous=row
  }
  s.emit(g)
}

// Tiny beads sit in a pleat of the actual pad. They share its wave shader
// and the underside picks up the leaf colour through the drop.
function dew(g:Build,p:Pt,r:number,base:number){
  const f=g.detail(3),drop=new Surface()
  const cap=drop.vertex([p[0]-.21*r,p[1]+1.33*r,p[2]+.26*r],0xf9ffef)
  const low:number[]=[],high:number[]=[]
  for(let j=0;j<6;j++){
    const a=TAU*j/6,x=r*cos(a),z=r*sin(a)
    low.push(drop.vertex([p[0]+x,p[1]-.08*r,p[2]+z],blend(base,0x208468,.69)))
    high.push(drop.vertex([p[0]+.82*x,p[1]+.79*r,p[2]+.82*z],j===2?0xffffff:0x94d6b7))
  }
  drop.link(low,high,true)
  drop.link(high,[cap],true)
  drop.emit(f)
}

function leaf(g:Build,r:number,rng:Random){
  const raised=rng()<.37,n=r>.45?24:18
  const y=raised?.15+rng()*.33:.036+rng()*.008
  const phase=rng()*TAU,tilt=raised?.19+rng()*.28:.024+rng()*.025
  const cup=raised?.21+rng()*.19:.072+rng()*.063
  const aspect=.84+rng()*.15
  const base=blend(0x117451,0x89c55a,rng()*.87)
  const veinColor=blend(base,0xe7f69d,.61)
  stem(g,y,r*.033,rng)
  const s=new Surface()
  const rows=[[s.vertex([0,y,0],0xe1e88d)]]
  const profile=[.12,.58,.89,1]
  for(let i=0;i<profile.length;i++){
    const row:number[]=[],t=profile[i]
    for(let j=0;j<n;j++){
      const a=TAU*j/n+.038*sin(j*7+phase)*t+.03*t
      const ridge=j%2===0?1:-1
      const scallop=.053*sin(3*a-phase)+.034*cos(5*a+phase)+.016*ridge
      const roll=max(0,cos(a+phase))**8
      const reach=r*(t*(1+scallop)-(i===3?(raised?.129:.072)*roll:0))
      const waves=.092*sin(3*a+phase)+.042*cos(5*a-1.2)+.025*ridge
      const lift=cup*[.39,.62,.81,1][i]+tilt*t*cos(a)+t**3*waves*(raised?1.1:.56)
        +(i===3?roll*(raised?.18:.12)-.052:0)-(raised?0:.064*min(1,t*1.77))
      // The shared wind shader limits vertical travel to 32 mm. Keep a few
      // millimetres of clearance at the lowest point of the wave.
      const p:Pt=[reach*cos(a),raised?y+r*lift:max(.0355,y+r*lift),reach*aspect*sin(a)]
      let color=tint(base,.919+.103*sin(3*a+phase)+.053*ridge+.085*t)
      if(i===1)color=blend(color,0x1c655d,.09+.115*cos(4*a+phase)**2)
      if(i===0)color=blend(color,veinColor,.51)
      if(i===3)color=blend(color,0xc7e367,.29+.18*roll)
      row.push(s.vertex(p,color))
    }
    s.link(rows[i],row,true)
    rows.push(row)
  }
  s.emit(g)
  if(r>.399&&cos(phase)>.024){
    const a=s.points[rows[1][1]],b=s.points[rows[2][1]]
    dew(g,between(a,b,.66),r*.044,base)
    dew(g,between(a,b,.39),r*.018,base)
  }
  if(raised&&r>.388){
    // The rolled return edge is visible from below when the player swims
    // through a cluster. Match the water displacement of the upper leaf.
    const edge=rows[4],lip=g.detail(2)
    for(let j=0;j<n;j++){
      const i=(j+1)%n,a=s.points[edge[j]],b=s.points[edge[i]]
      const below=(p:Pt):Pt=>[p[0]*.986,p[1]-.012,p[2]*.986]
      lip.quad(a,b,below(b),below(a),blend(base,0xd8e676,.34),K.petal)
    }
  }
  // Narrow tapered ribbons follow the actual pleats, including the ridges
  // under the raised lip. They disappear before becoming sub-pixel lines.
  const fine=g.detail(3)
  for(let j=0;j<n;j+=2){
    const side=(j+n-1)%n
    const point=(i:number,k:number)=>s.points[rows[i][k]]
    const a=point(1,j),b=point(2,j),c=point(3,j)
    const left=between(a,point(1,side),.177,.003),right=between(a,point(1,j+1),.177,.003)
    const l=between(b,point(2,side),.029,.003),h=between(b,point(2,j+1),.029,.003)
    fine.quad(left,right,h,l,veinColor,K.petal)
    fine.tri(l,h,between(b,c,.96,.0023),veinColor,K.petal)
    const fork=.62+.174*sin(j*2.96+phase)
    fine.tri(h,between(b,a,.059,.0024),between(b,point(3,j+1),fork,.0025),blend(base,veinColor,.68),K.petal)
  }
}

// Cupped petals are longitudinal strips with separate transverse curvature,
// a twisted keel and a tapered recurve. Vary the opening between individual flowers.
function blossom(g:Build,r:number,rng:Random){
  const y=.29+rng()*.41,open=rng(),phase=rng()*TAU
  stem(g,y,.017,rng)
  const f=g.at(0,y,0),inner=f.detail(2),fine=f.detail(3)
  const pale=rng()<.21
  const mid=pale?0xfff4db:blend(0xff9ebd,0xffe3e0,rng())
  const edge=pale?0xf68ba5:blend(0xcf1b5a,0xff508c,rng())
  for(let ring=0;ring<3;ring++){
    const surface=new Surface()
    const count=[8,6,5][ring],columns=ring===2?2:4
    for(let j=0;j<count;j++){
      const a=phase+ring*2.23+TAU*(j+rng()*.14)/count
      const co=cos(a),si=sin(a)
      const length=[1,.76,.54][ring]*(.9+rng()*.16)*(.81+open*.27)
      const height=[.55,.78,.93][ring]+rng()*.14-open*[.32,.42,.46][ring]
      const width=[.324,.292,.248][ring]*(.9+rng()*.18)
      const twist=(rng()-.5)*.18,tip=tint(edge,.92+.14*rng())
      const at=(t:number,u:number):Pt=>{
        const w=width*sin(PI*t)**.69
        const along=.04+t*length+.127*sin(PI*t)-.047*u*u*sin(PI*t)
        const across=u*w+t*t*twist
        const lift=t*height-.112*sin(PI*t)+.114*u*u*sin(PI*t)+.033*u*t+
          .057*sin(a*3.13)*t**3+.021*cos(PI*u)*sin(PI*t)
        return [r*(co*along-si*across),r*(lift+.095*si*along),r*(si*along+co*across)]
      }
      let prev=[surface.vertex(at(0,0),0xffca6b)]
      for(const t of [.2,.476,.744,.924]){
        const row:number[]=[]
        for(let col=0;col<=columns;col++){
          const u=2*col/columns-1
          const hue=blend(0xfffaeb,mid,clamp(.08+t*.73+u*u*.15,0,1))
          const tissue=col===columns/2?blend(hue,0xfffbed,.27):hue
          row.push(surface.vertex(at(t,u),blend(tissue,tip,t**3*(.57+.39*u*u))))
        }
        surface.link(prev,row);prev=row
      }
      surface.link(prev,[surface.vertex(at(1,0),tip)])
    }
    surface.emit(ring===2?inner:f,true)
  }
  const pod=new Surface()
  const ring=(w:number,h:number,c:number)=>Array.from({length:10},(_,i)=>{
    const a=i*TAU/10
    return pod.vertex([w*r*cos(a),h*r,w*r*sin(a)],c)
  })
  pod.link(ring(.094,.04,0xd27613),ring(.201,.387,0xffb41e),true)
  pod.link(ring(.201,.387,0xffd63e),[pod.vertex([0,.39*r,0],0xfff06b)],true)
  pod.emit(inner,true)
  for(let j=0;j<15;j++){
    const a=phase+j*TAU/15,co=cos(a),si=sin(a)
    const h=r*(.30+.142*rng())
    const tip:Pt=[r*.255*co,h,r*.255*si]
    const left:Pt=[tip[0]+si*r*.026,h,tip[2]-co*r*.026]
    const right:Pt=[tip[0]-si*r*.026,h,tip[2]+co*r*.026]
    fine.tri([r*.097*co,.05*r,r*.097*si],left,right,0xffac13,K.petal,bloomUV)
    fine.tri(left,[tip[0],h+r*.059,tip[2]],right,0xffeb56,K.petal,bloomUV)
  }
  const seeds=new Surface()
  for(let j=0;j<7;j++){
    const a=phase+j*TAU/6,d=j===6?0:.122*r
    const dots:number[]=[]
    for(let i=0;i<6;i++){
      const th=TAU*i/6
      dots.push(seeds.vertex([d*cos(a)+r*.031*cos(th),.395*r,d*sin(a)+r*.031*sin(th)],i<3?0xb66e14:0xe5a628))
    }
    for(let i=1;i<5;i++)seeds.face(dots[0],dots[i+1],dots[i])
  }
  seeds.emit(fine,true)
}

function bud(g:Build,r:number,rng:Random){
  const y=.22+.56*rng(),lean=(rng()-.5)*.91
  stem(g,y,.013,rng)
  const s=new Surface()
  let prev=[s.vertex([0,y,0],0x619748)]
  for(const [t,w,shade]of [[.16,.72,0x78a749],[.38,1,0xf1c184],[.63,.82,0xf37b98],[.86,.33,0xd73872]]){
    const row:number[]=[]
    for(let j=0;j<14;j++){
      const a=TAU*j/14-.78*t,d=r*w*(j%2?.917:1)
      const hue=j%2===0?tint(shade,1.12):tint(shade,.81)
      row.push(s.vertex([d*cos(a)+lean*t*r,y+2.64*r*t+.099*r*sin(a*3.),d*sin(a)],hue))
    }
    s.link(prev,row,true);prev=row
  }
  s.link(prev,[s.vertex([r*lean,y+2.68*r,0],0xe2326b)],true)
  s.emit(g,true)
  const cup=new Surface()
  for(let j=0;j<5;j++){
    const a=j*TAU/5
    const p=(t:number,k:number,w:number):Pt=>[r*(lean*t+w*cos(a+k)),y+2.65*r*t,r*w*sin(a+k)]
    let last=[cup.vertex(p(0,0,.055),0x32613f)]
    for(const [t,a,w] of [[.16,.57,.79],[.32,.5,1.054],[.47,.31,1.035]]){
      const row=[cup.vertex(p(t,-a,w),0x649546),cup.vertex(p(t,0,w+.042),0x98b651),cup.vertex(p(t,a,w),0x7d9e43)]
      cup.link(last,row);last=row
    }
    cup.link(last,[cup.vertex(p(.64,0,.898),0xc4cd62)])
  }
  cup.emit(g)
}

// Two more stages of the same colony. The leaf unrolls from both sides
// of its spine and the pod has a sloping face with inset, green kernels.
function shoot(g:Build,r:number,rng:Random){
  const height=.24+.24*rng()
  stem(g,height,.011,rng)
  const curl=new Surface()
  for(const side of [-1,1]){
    let prev:number[]=[]
    for(let i=0;i<=5;i++){
      const t=i/5,width=r*(.12+.29*sin(PI*t)**.84),row:number[]=[]
      const axis=r*(.25*t+.32*t*t)
      for(let j=0;j<=6;j++){
        const a=(.84+.087*t)*j
        const x=axis+side*width*(.64-.64*cos(a))
        const y=height+2.85*r*t-.34*r*(1-t)*j/6
        const z=width*(sin(a)*.48+.093*j)
        const c=blend(0x33754a,0xbcd65c,.2+.51*t+(j===0||j===6?.25:0))
        row.push(curl.vertex([x,y,z],c))
      }
      if(i)curl.link(prev,row)
      prev=row
    }
  }
  curl.emit(g)
}
function receptacle(g:Build,r:number,rng:Random){
  const height=.42+.31*rng(),tilt=.27+.23*rng()
  stem(g,height,.013,rng)
  const pod=new Surface()
  const point=(x:number,y:number,z:number):Pt=>[r*(x*cos(tilt)+y*sin(tilt)),height+r*(y*cos(tilt)-x*sin(tilt)),r*z]
  let last:number[]=[]
  for(const [h,w,c] of [[-.017,.12,0x527039],[.51,.68,0x7e9d3e],[1.03,1,0xb0bb4c],[1.13,.94,0xe1d676]]){
    const row:number[]=[]
    for(let i=0;i<14;i++){
      const a=TAU*i/14
      row.push(pod.vertex(point(w*cos(a),h,w*sin(a)),tint(c,1-.087*(i%2))))
    }
    if(last.length)pod.link(last,row,true)
    last=row
  }
  pod.link(last,[pod.vertex(point(0,1.132,0),0xc4c666)],true)
  pod.emit(g)
  const seeds=new Surface()
  for(let i=0;i<10;i++){
    const a=i*2.39996,d=.711*Math.sqrt(i/9),x=d*cos(a),z=d*sin(a)
    const ring:number[]=[]
    for(let j=0;j<6;j++){
      const b=TAU*j/6
      ring.push(seeds.vertex(point(x+.14*cos(b),1.15,z+.14*sin(b)),0x445832))
    }
    seeds.link(ring,[seeds.vertex(point(x,1.254,z),0xc2cd6b)],true)
  }
  seeds.emit(g.detail(2))
}

function duckweed(g:Build,rng:Random){
  const f=g.detail(3)
  for(let i=0;i<5;i++){
    const a=rng()*TAU,m=.056+.23*rng(),r=.024+.045*rng()
    const h=.006+.003*rng(),x=m*cos(a),z=m*sin(a)
    const hue=blend(0x619a45,0xb0d956,rng())
    for(let k=0;k<2;k++){
      const th=a+2.13*k,l=r*(1.61-.42*k)
      const p=(t:number,u:number):Pt=>[x+l*(t*cos(th)-u*sin(th)),h+t*.008,z+l*(t*sin(th)+u*cos(th))]
      const start=p(.32,-.34),b=p(.32,.34),c=p(.79,.31),d=p(.79,-.31)
      f.tri(p(0,0),start,b,tint(hue,.89),K.reeds)
      f.quad(start,b,c,d,hue,K.reeds)
      f.tri(c,d,p(1,0),tint(hue,1.1),K.reeds)
    }
  }
}

function iris(g:Build,p:Pt,phase:number,size:number,light:boolean){
  const colour=light?0xffcf52:0xad9be8
  const dark=light?0xeb822e:0x6249ad,tip=light?0xfff7b4:0xe6dcff
  for(let i=0;i<6;i++){
    const a=phase+i*PI/3,fall=i%2===0
    const at=(t:number,w:number):Pt=>{
      const x=t*(fall?1.02:.58),z=w*(fall?.36:.263)
      const y=(fall?.857*t-1.22*t*t:1.073*t-.163*t*t)+.076*w*w
      return [p[0]+size*(x*cos(a)-z*sin(a)),p[1]+size*y,p[2]+size*(x*sin(a)+z*cos(a))]
    }
    const c=at(.48,0)
    for(const side of [-1,1]){
      const edge=at(.56,side),returnEdge=at(.923,.61*side)
      g.tri(p,c,edge,colour,K.reeds,undefined,undefined,[dark,fall?0xffdd52:tip,colour])
      g.quad(c,edge,returnEdge,at(1,0),colour,K.reeds,undefined,undefined,[colour,colour,tip,colour])
    }
  }
}

// A few narrow planting shelves under the coping. The supplied endpoints
// follow the bank, omitting boat approaches, stair openings and ladders.
export function rushes(g:Build,a:XZ,b:XZ){
  const [f,length]=g.span(a,b,WATER-g.y)
  const rng=random(Math.round(1887*f.x+771*f.z))
  const d=f.detail(2)
  for(let x=-length*.5+.28;x<length*.5;x+=.241+rng()**2*1.07){
    const z=-.284-.39*rng(),height=.488+.64*rng(),angle=rng()*TAU
    const root:Pt=[x,-.21,z]
    for(let j=0;j<9;j++){
      const th=angle+j*2.39996,t=height*(.53+.51*rng()),r=.081+.37*rng()
      const u=cos(th),v=sin(th),w=.016+.023*rng()
      const pos=(q:number,b:number):Pt=>[x+r*u*q*q-b*v*w,-.16+t*(1.36*q-.35*q*q)-.014*b*b,z+r*v*q*q+b*u*w]
      const centre=pos(.64,0),end=pos(1,0)
      const leaf=blend(0x2d8260,0xadc35d,rng()),rim=tint(leaf,1.23)
      const tier=j%3?d:f.detail(1)
      for(const side of [-1,1]){
        const mid=side===1?leaf:tint(leaf,.74)
        const edge=pos(.54,side)
        tier.tri(root,centre,edge,mid,K.reeds,undefined,undefined,[0x22554d,rim,mid])
        tier.tri(edge,centre,end,mid,K.reeds,undefined,undefined,[mid,rim,0xcada72])
      }
    }
    if(rng()<.28)continue
    const p:Pt=[x+.127*cos(angle),height*.91,z+.127*sin(angle)]
    const m=f.detail(1)
    m.tube(root,p,.013,.008,0x729944,4,K.reeds,false)
    if(rng()<.46){
      const q:Pt=[p[0]+.027*cos(angle),p[1]+.176,p[2]+.027*sin(angle)]
      m.tube(p,q,.024,.021,0x98603a,6,K.reeds)
      d.post(...q,.005,.071,0xf6df98,4,K.reeds,.002)
    }else iris(m,p,angle,.084+.039*rng(),rng()>.58)
  }
}

export function lilies(g:Build,x:number,z:number,size:number,count=13){
  const f=g.at(x,WATER-g.y,z).detail(1)
  const seed=(Math.round(f.x*419+f.z*2369)*19327+Math.floor(size*143))|0
  const rng=random(seed),form=random(seed^0x4a57d)
  const sites:Site[]=[],scratch:XZ=[0,0]
  function free(u:number,v:number,r:number){
    const [px,pz]=f.xz(u,v)
    for(const b of g.space.near(px,pz)){
      if(b.active&&b.solid&&b.bottom< WATER+2.85&&b.top>WATER-.12&&b.separate(px,pz,r+.025,scratch))return false
    }
    return true
  }
  // Grow irregular colonies from existing pads. Reject bank/bridge footprints
  // and leave the water between colonies open. Nothing here adds a collider.
  function plant(r:number,kind:'pad'|'bloom'|'bud'|'duck'|'pod'|'shoot'){
    for(let trial=0;trial<34;trial++){
      const a=TAU*rng(),anchor=sites.length&&rng()<.73?sites[Math.floor(rng()*sites.length)]:null
      const scale=trial>21?.72:trial>10?.88:1
      const radius=r*scale,space=kind==='bloom'?radius*.72:radius
      const m=anchor?(anchor.r+space)*(.99+.34*rng()):size*Math.sqrt(rng())
      const u=(anchor?.x??0)+m*cos(a),v=(anchor?.z??0)+m*sin(a)
      if(hypot(u,v)>size||sites.some(s=>hypot(u-s.x,v-s.z)<(space+s.r)*.98)||!free(u,v,radius))continue
      const frame=f.at(u,0,v,form()*TAU)
      sites.push({x:u,z:v,r:space})
      if(kind==='pad')leaf(frame,radius,form)
      if(kind==='bloom')blossom(frame,radius,form)
      if(kind==='bud')bud(frame,radius,form)
      if(kind==='duck')duckweed(frame,form)
      if(kind==='pod')receptacle(frame,radius,form)
      if(kind==='shoot')shoot(frame,radius,form)
      return
    }
  }
  for(let i=0;i<count;i++){
    if(i%7===0)plant(.215+.094*rng(),'bloom')
    if(i%11===2)plant(.064+.034*rng(),'bud')
    plant(.32+.31*rng(),'pad')
  }
  plant(.11,'shoot')
  if(count>15)plant(.122,'pod')
  for(let i=0;i<count*.41;i++)plant(.256,'duck')
}
