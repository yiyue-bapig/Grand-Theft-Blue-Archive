import * as T from 'three'
import type {City} from './city'
import {exchangeContact} from './relic-motion'
import {blend,cos,hypot,min,sin,TAU,tint,type Pt,type XZ} from './math'

import {gearNames} from './gear-symbols.ts'

// Drawing-space anchors for the two character rigs. The source illustration
// is projected in rest space, so paint stays attached through every pose.
export const supportPose:Pt[]=[
  [0,0,0],[.035,-.012,.022],[.032,.047,.221],[.031,.03,.142],[.032,.052,.221],[.048,.041,.185]
]
export const relicColors=[0xffffff,0xe93345,0xf04b4e,0x81c8ff,0xe2bd78,0x8ca9f6] as const
const layout=[
  [0,0,0,0,0],[335,143,.85,714,53],[380,140,1.28,787,71],
  [345,108,.99,841,69],[305,180,1.23,887,102],[518,189,1.31,729,91]
]
const ink=0x171b26,carbon=0x282d39,steel=0x495568,nickel=0x8394a8,
  frost=0xd8dfed,deep=0x101421
const alloy=0,matte=1,polymer=2,enamel=3,glass=4,accent=5,print=6
const both=[-1,1]
const unit=(x:number,y:number,z:number):Pt=>{
  const d=hypot(x,y,z)||1
  return [x/d,y/d,z/d]
}
const faceNormal=(a:Pt,b:Pt,c:Pt):Pt=>{
  const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2],x=c[0]-a[0],y=c[1]-a[1],z=c[2]-a[2]
  return unit(v*z-w*y,w*x-u*z,u*y-v*x)
}

// Each illustration is one opaque, rigid mesh. The profiles describe the
// outside of a solid prop in art coordinates with the palm at the origin.
class Skin {
  private points:number[]=[]
  private normals:number[]=[]
  private paint:number[]=[]
  private indices:number[]=[]
  private point(p:Pt,n:Pt,c:number,k:number){
    this.points.push(.001*p[0],.001*p[1],.001*p[2])
    this.normals.push(...n)
    this.paint.push(c>>16&255,c>>8&255,c&255,k)
    return this.points.length/3-1
  }
  private tri(a:Pt,b:Pt,c:Pt,col:number,k:number,n=faceNormal(a,b,c)){
    const i=this.point(a,n,col,k)
    this.point(b,n,col,k);this.point(c,n,col,k)
    this.indices.push(i,i+1,i+2)
  }
  private quad(a:Pt,b:Pt,c:Pt,d:Pt,col:number,k:number,ns?:Pt[],colours?:number[]){
    const n=ns?.[0]??faceNormal(a,b,c)
    const i=this.point(a,n,colours?.[0]??col,k)
    this.point(b,ns?.[1]??n,colours?.[1]??col,k)
    this.point(c,ns?.[2]??n,colours?.[2]??col,k)
    this.point(d,ns?.[3]??n,colours?.[3]??col,k)
    this.indices.push(i,i+1,i+2,i,i+2,i+3)
  }
  // Side profiles are in (forward, up). Offset each edge in its own
  // direction and trim the mitres to avoid folds at very narrow corners.
  form(x:number,path:XZ[],col:number,k=alloy,b=2,back=0){
    const n=path.length
    const area=path.reduce((s,[z,y],i)=>s+z*path[(i+1)%n][1]-y*path[(i+1)%n][0],0)
    const dir=Math.sign(area)
    const inset=path.map(([z,y],i):XZ=>{
      if(!b)return [z,y]
      const [p,q]=path[(i+n-1)%n],[u,v]=path[(i+1)%n]
      const a=hypot(y-q,z-p),c=hypot(v-y,u-z)
      const nz=((q-y)/a+(y-v)/c)*dir,ny=((z-p)/a+(u-z)/c)*dir
      const len=hypot(nz,ny)||1
      const d=min(.36*min(a,c),2*b/len)/len
      return [z+d*nz,y+d*ny]
    })
    const faces=T.ShapeUtils.triangulateShape(inset.map(([z,y])=>new T.Vector2(z,y)),[])
    const outer=(s:number,i:number):Pt=>[s*(x-b),path[i][1],path[i][0]]
    const inner=(s:number,i:number):Pt=>[s*x,inset[i][1],inset[i][0]]
    for(const s of both){
      const normal:Pt=[s,0,0]
      for(const [i,j,k2] of faces)this.tri(inner(s,i),inner(s,j),inner(s,k2),col,k,normal)
      if(!b)continue
      for(let i=0;i<n;i++){
        const j=(i+1)%n
        const [z,y]=path[i],[u,v]=path[j]
        const normal=unit(0,dir*(z-u),dir*(v-y))
        const low=unit(.37*s,normal[1],normal[2])
        const high=unit(s,.39*normal[1],.39*normal[2])
        const polish=blend(col,0xc7d3dc,k===polymer?.036:k===matte?.061:.124)
        this.quad(outer(s,i),inner(s,i),inner(s,j),outer(s,j),polish,k+8,[low,high,high,low])
        if(back&&x-b>back){
          const a:Pt=[back*s,y,z],c:Pt=[back*s,v,u]
          this.quad(a,outer(s,i),outer(s,j),c,tint(col,.77),k)
        }
      }
    }
    if(!b||back)return
    for(let i=0;i<n;i++){
      const j=(i+1)%n
      const c=tint(col,.864+.101*Math.sign(dir*(path[i][0]-path[j][0])))
      this.quad(outer(-1,i),outer(1,i),outer(1,j),outer(-1,j),c,k)
    }
  }
  box(x:number,z:number,y:number,w:number,h:number,col:number,k=alloy,b=2,back=0){
    const l=z+w,t=y+h,r=min(w*.23,h*.23,b*1.3)
    const outline:XZ[]=b?[[z+r,y],[l-r,y],[l,y+r],[l,t-r],[l-r,t],[z+r,t],[z,t-r],[z,y+r]]:
      [[z,y],[l,y],[l,t],[z,t]]
    this.form(x,outline,col,k,min(b,x*.71),back)
  }
  // Smooth ribbons of reflected light around the curved silhouette.
  // End faces are capped, even for the smallest decorative relief.
  roll(y:number,rows:[number,number,number,number?][],count=24,ratio=1){
    const at=(j:number,t:number):Pt=>[ratio*rows[j][1]*cos(t),y+rows[j][1]*sin(t),rows[j][0]]
    for(let i=0;i<count;i++){
      const a=TAU*i/count,b=TAU*(i+1)/count
      const cap=(j:number)=>{
        const [z,,colour,k]=rows[j]
        if(k!==glass){
          this.tri([0,y,z],at(j,a),at(j,b),tint(colour,.81),k??alloy)
          return
        }
        // A shallow convex blue surface reflects different patches of the
        // city at its centre and perimeter. All of it stays opaque.
        const side=j===0?-1:1
        const normal=(t:number)=>unit(.39*cos(t),.39*sin(t),side)
        const index=this.point([0,y,z+side*1.6],[0,0,side],colour,glass)
        const c=tint(colour,.53)
        this.point(at(j,a),normal(a),c,glass)
        this.point(at(j,b),normal(b),c,glass)
        this.indices.push(index,index+1,index+2)
      }
      cap(0);cap(rows.length-1)
      for(let j=1;j<rows.length;j++){
        const [z,r]=rows[j-1],[u,v,c,k]=rows[j]
        const normal=(t:number)=>unit(cos(t)*(u-z)/ratio,sin(t)*(u-z),r-v)
        const na=normal(a),nb=normal(b)
        this.quad(at(j-1,a),at(j-1,b),at(j,b),at(j,a),c,k??alloy,[na,nb,nb,na])
      }
    }
  }
  // Inlaid medallions, with a darker narrow ring at the contact edge.
  dot(x:number,z:number,y:number,r:number,c=nickel){
    for(const s of both){
      const p=(t:number,d:number,h:number):Pt=>[s*(x+h),y+r*d*sin(t),z+r*d*cos(t)]
      const n:Pt=[s,0,0]
      for(let j=0;j<10;j++){
        const a=j*TAU/10,b=(j+1)*TAU/10
        this.quad(p(a,1.18,0),p(b,1.18,0),p(b,.83,.59),p(a,.83,.59),deep,matte)
        this.tri(p(a,.83,.59),p(b,.83,.59),p(0,0,.72),c,alloy,n)
      }
    }
    this.box(x+.78,z-r*.46,y-r*.12,r*.92,r*.24,ink,matte,0)
  }
  stroke(x:number,z:number,y:number,w:number,h:number,lean:number,c:number,k=print){
    this.form(x,[[z,y],[z+w,y],[z+w+lean,y+h],[z+lean,y+h]],c,k,0)
  }
  // Two narrow highlights along the upper face break up the dark mass
  // when the camera is looking forward over the shoulder.
  top(y:number,z:number,x:number,w:number,length:number,c:number,k=print){
    this.quad([x-w,y,z],[x+w,y,z],[x+w,y,z+length],[x-w,y,z+length],c,k)
  }
  // Each row follows the supplied art in pixel coordinates. Projected
  // colour is shared on the two flanks. Edge colours wrap around the back.
  panel(x:number,path:XZ[],color:number,k=enamel,r=2,inner=0){
    this.form(x,path.map(([u,v])=>[u,-v]),color,k,r,inner)
  }
  rect(x:number,u:number,v:number,w:number,h:number,color:number,k=enamel,r=1.5,inner=0){
    this.box(x,u,-v-h,w,h,color,k,r,inner)
  }
  pin(x:number,u:number,v:number,r:number,color=nickel){
    this.dot(x,u,-v,r,color)
  }
  // Varying inset planes on both faces, without a second transparent pass.
  seam(x:number,u:number,v:number,a:number,b:number,w:number,c:number,k=print){
    const len=hypot(a-u,b-v),i=(b-v)*w/(2*len),j=(u-a)*w/(2*len)
    this.panel(x,[[u-i,v-j],[a-i,b-j],[a+i,b+j],[u+i,v+j]],c,k,0)
  }
  finish(style:number){
    const [u,v,scale]=layout[style]
    const points=this.points
    for(let i=0;i<points.length;i+=3){
      points[i]*=scale
      points[i+1]=(points[i+1]+v*.001)*scale
      points[i+2]=(points[i+2]-u*.001)*scale
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(points,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(this.normals,3))
    g.setAttribute('paint',new T.Uint8BufferAttribute(this.paint,4,true))
    g.setIndex(this.indices)
    g.computeBoundingSphere();g.computeBoundingBox()
    return g
  }
}


// Porcelain, graphite and three diagonals of red lacquer.
function porcelain(m:Skin,p:Skin){
  const white=0xf2f4fa,dark=0x282832,red=0x971729
  m.panel(14,[[276,75],[516,74],[510,107],[458,107],[453,112],[387,112],[381,124],[384,137],[372,151],[371,160],[366,173],[363,187],[358,192],[281,192],[287,160],[300,128],[294,111],[278,103]],dark,polymer,3)
  m.panel(15,[[296,111],[360,127],[348,149],[335,191],[280,192],[285,167],[300,128]],white,enamel,2,12)
  m.panel(16,[[388,83],[424,85],[424,94],[392,99]],ink,matte,1,13)
  m.panel(9,[[378,103],[440,103],[437,126],[440,142],[434,149],[373,151],[378,135],[390,137],[417,137],[427,134],[426,116],[422,109],[382,109]],dark,matte,2)
  m.panel(6,[[391,106],[406,106],[406,120],[421,135],[411,137],[399,131],[392,122]],red,accent,1)
  m.panel(11,[[263,88],[267,65],[278,39],[293,44],[316,66],[275,81],[266,89]],ink,matte,2)
  m.panel(20,[[269,76],[290,40],[291,32],[391,32],[393,45],[425,45],[427,32],[510,32],[521,42],[521,68],[515,81],[272,81]],white,enamel,3.1)
  m.panel(21.3,[[279,76],[297,37],[320,37],[320,48],[349,74],[349,77]],0xe5e7ee,enamel,1.2,18)
  m.rect(16,392,44,35,17,steel,alloy,1.5)
  m.panel(9,[[291,33],[293,20],[301,20],[330,33]],dark,matte,1.5)
  m.rect(6,490,24,17,12,carbon,matte,1.4)
  m.rect(3,501,24,5,2,red,accent,.42)
  for(let j=0;j<4;j++){
    const u=460+j*13
    m.panel(20.9,[[u,49],[u+5,49],[u+1,67],[u-4,67]],j===0?steel:red,accent,.55,19.8)
    m.top(-31.7,u,0,12,3.2,j===0?nickel:red)
  }
  m.pin(15.8,411,91,5,frost)
  m.pin(15.5,328,185,3.9,dark)
  m.roll(-53,[[513,10,steel],[520,13,nickel],[523,14,ink],[524,19,ink],
    [532,23,carbon],[549,24,dark],[552,24,frost],[554,24.3,0xe2e4ed],
    [557,24,dark],[679,24,0x202128,matte],[683,24.6,red,accent],[692,24.6,red,accent],
    [695,24,dark],[708,23.7,dark],[713,22,carbon],[715,15,ink]],32)
  p.panel(11,[[301,153],[360,154],[361,191],[366,203],[363,212],[350,220],[292,222],[283,208]],carbon,polymer,2.2)
  p.panel(16,[[281,190],[360,192],[363,208],[346,221],[289,223],[277,215]],dark,matte,2.7)
  p.panel(17,[[280,191],[294,191],[289,216],[277,216]],white,enamel,1.2,14)
  p.rect(14,294,217,47,5,0x464854,matte,1)
  for(let i=0;i<3;i++)p.seam(11.2,302,160+i*8,344,162+i*8,1.4,nickel)
}

// Vermilion panels, inset rivets and a pair of apricot chevrons.
function scarlet(m:Skin,p:Skin){
  const red=0xbe2838,light=0xdc3141,grey=0x626774,blue=0x354159,orange=0xfbb471
  m.panel(17,[[237,69],[323,69],[350,58],[365,66],[357,102],[341,102],[256,146],[238,145]],blue,polymer,4)
  m.rect(19,237,69,16,76,carbon,matte,2)
  for(let i=0;i<2;i++){
    const u=253+i*26
    m.panel(17.9,[[u,70],[u+15,70],[u+60,114-i*9],[u+47,120-i*10]],orange,accent,.68,16)
    m.top(-69.15,u,0,15,15,orange,accent)
  }
  m.pin(18,265,115,2.5);m.pin(18,278,115,2.5)
  m.panel(10,[[367,104],[417,103],[407,130],[385,171],[385,186],[378,191],[347,174],[351,158],[373,119],[363,110]],red,polymer,2.5)
  m.panel(11,[[378,117],[398,126],[375,172],[355,166]],light,enamel,1.5,8)
  m.panel(7,[[402,96],[465,97],[465,103],[416,103],[416,121],[435,121],[439,118],[436,129],[411,129],[402,121]],ink,matte,1.4)
  m.panel(6,[[416,100],[425,100],[425,111],[430,119],[422,119],[416,109]],blue,alloy,1)
  m.panel(11,[[434,98],[507,95],[510,109],[455,121],[451,136],[445,136]],carbon,matte,1.6)
  m.panel(18,[[343,62],[372,36],[518,36],[546,58],[540,100],[402,102],[397,117],[374,117],[345,99]],grey,alloy,3.2)
  m.panel(19.5,[[354,55],[375,39],[514,39],[525,54]],steel,alloy,1.6,16)
  m.panel(20.7,[[390,67],[402,61],[467,56],[479,63],[475,69],[419,77],[394,77]],blue,alloy,2,17)
  m.rect(20,467,84,26,8,steel,matte,1.1,17)
  m.rect(19.2,377,88,22,6,orange,accent,.72,16)
  for(const [u,v,r] of [[357,69,3.6],[368,91,2.1],[402,71,3],[444,91,6],[500,88,2.7],[512,75,2.1]])m.pin(20.8,u,v,r)
  m.panel(19,[[517,37],[618,36],[636,54],[630,96],[540,101],[536,71],[517,59]],red,enamel,3.7)
  m.rect(20,517,38,111,17,light,enamel,1.8,17)
  m.panel(21,[[542,62],[565,65],[576,78],[589,75],[597,62],[625,61],[629,91],[545,96]],0xd92d40,enamel,2,17)
  m.pin(21.5,616,70,3,steel);m.pin(21.5,609,81,3,blue)
  m.panel(10,[[538,22],[557,24],[559,30],[614,30],[618,23],[624,25],[623,41],[540,39]],blue,alloy,2)
  m.top(-27.8,561,0,5.5,47,steel,alloy)
  m.roll(-71,[[629,17,ink],[640,19,blue],[686,19,blue],[704,13,steel],[710,12,ink],[713,11,blue],
    [758,11,blue],[762,11,blue],[780,11,steel],[782,6,carbon],[788,4,carbon]],24)
  m.panel(15,[[630,43],[689,43],[706,60],[759,62],[759,91],[630,91]],blue,matte,2)
  m.rect(15,642,48,34,8,carbon,polymer,1.2,12)
  m.panel(11,[[735,58],[745,29],[761,29],[762,61],[757,90],[744,90]],blue,alloy,1.7)
  m.rect(8,749,36,9,14,carbon,matte,1)
  p.panel(17,[[454,96],[507,96],[516,130],[531,161],[546,166],[557,184],[517,215],[497,211],[469,160],[458,132]],0x404653,matte,3)
  p.panel(18.8,[[464,103],[495,103],[505,143],[529,179],[504,197],[482,161]],grey,alloy,2,15)
  p.panel(21.5,[[494,206],[542,164],[558,176],[558,184],[513,223],[505,223]],0x565d68,polymer,2.5)
  p.pin(22,519,206,4.1,steel)
  p.seam(19,484,105,494,145,2,ink);p.seam(19,494,145,517,188,2,ink)
}


// Snow white and sky blue. The rounded badge and folded rim stand proud
// of the two painted side panels so the silhouette also reads from above.
function azure(m:Skin,p:Skin){
  const white=0xf6f8fc,shade=0xe3e8f1,blue=0x293251,black=0x1c213c,cyan=0x81cbff
  m.panel(18,[[160,98],[164,92],[191,92],[194,182],[173,184],[169,170],[166,132]],cyan,polymer,3.5)
  m.panel(16,[[185,94],[190,91],[302,91],[315,94],[320,100],[346,86],[386,88],[369,119],
    [348,122],[332,131],[323,138],[310,134],[312,120],[306,119],[293,132],[294,139],[303,139],
    [309,134],[322,139],[309,155],[298,159],[268,157],[188,183]],white,enamel,2.4)
  m.panel(17.3,[[188,116],[289,116],[279,139],[189,153]],shade,enamel,1.2,15)
  m.rect(17.8,186,111,77,2.2,black,matte,.55,15)
  m.rect(14,220,93,67,3,cyan,accent,.7)
  m.panel(9,[[349,113],[421,113],[413,129],[412,148],[381,148],[359,130],[366,127],[380,136],[395,136],
    [398,129],[391,122],[354,122]],shade,alloy,1.5)
  m.panel(6,[[355,117],[377,118],[380,130],[389,136],[368,135],[356,125]],cyan,enamel,1.1)
  m.rect(17,343,52,47,39,blue,matte,3.5)
  m.rect(17.8,345,56,35,15,steel,alloy,2,15)
  m.panel(21,[[370,60],[377,47],[475,47],[479,46],[522,46],[528,52],[528,121],
    [392,121],[386,114],[348,113],[340,94],[372,90]],white,enamel,3.4)
  m.panel(22.5,[[370,61],[382,54],[424,54],[424,91],[373,90]],shade,enamel,1.3,19)
  m.rect(22.6,444,58,30,13,0xb4bdd3,alloy,1.8,19)
  m.rect(22.7,443,113,78,6,shade,alloy,1.1,19)
  m.panel(11,[[368,37],[377,37],[384,55],[373,55]],blue,alloy,1.2)
  m.rect(8,449,44,23,12,blue,matte,1.4)
  m.panel(12,[[477,56],[478,14],[498,14],[504,27],[504,60]],white,enamel,2)
  m.rect(8,480,19,14,5,0xc5eaff,accent,1)
  m.top(-46.85,385,0,3,59,cyan,accent)
  m.panel(16,[[504,110],[526,110],[521,149],[511,149]],black,matte,1)
  m.panel(19,[[527,52],[602,52],[617,56],[599,86],[598,98],[586,105],[545,82],[527,83]],blue,alloy,2.5)
  m.rect(20.2,534,64,30,9,0xeab477,accent,1.4,17)
  m.rect(15,591,56,139,26,blue,matte,2.7)
  m.rect(16.4,564,65,163,3,0x569dea,accent,.62,14)
  for(const u of [619,655,690]){
    for(const v of [58,76])m.rect(16,u,v,25,4.2,deep,matte,.7,14)
    m.top(-55.8,u,0,5,25,ink)
  }
  m.panel(10,[[696,57],[707,51],[707,38],[719,41],[719,59]],blue,matte,1.5)
  m.roll(-69,[[722,10,black],[729,11,cyan],[730,19,cyan],[734,23,blue],[740,23,blue],
    [741,23.1,cyan],[744,23.1,cyan],[746,23,blue],[837,23,blue],[840,20,steel],[842,13,black]],28)
  m.rect(16.4,672,53,13,34,blue,alloy,1.4)
  m.pin(16.8,677,58,2.5,steel)
  p.panel(37,[[529,90],[535,82],[565,82],[578,112],[578,190],[571,215],[570,229],
    [564,232],[535,232],[529,226],[529,184],[525,163],[525,141],[529,134]],shade,enamel,5)
  p.panel(39,[[533,87],[543,83],[562,83],[568,103],[568,221],[564,230],[535,230],[531,219]],white,enamel,3,33)
  p.rect(40,544,83,12,148,cyan,accent,.9,38.3)
  p.rect(37.5,568,110,5,87,0xb0bed6,alloy,1.4,32)
  p.rect(38.5,533,214,32,13,0x8c96af,polymer,2.1,35)
}

// Faceted rose, brocade-coloured bands and a stepped golden silhouette.
function regalia(m:Skin,p:Skin){
  const wine=0x633647,dusk=0x432634,plum=0x77455d,gold=0xc5a36b,pale=0xe2c185,edge=0x9f7954
  m.panel(16,[[119,90],[132,80],[156,87],[174,84],[236,84],[237,88],[259,87],[285,68],[332,70],[341,131],
    [269,131],[237,154],[242,174],[237,186],[163,185],[134,196],[120,195],[127,143],[125,117]],gold,enamel,3)
  m.panel(18,[[149,151],[159,144],[222,144],[262,119],[328,118],[328,140],
    [270,130],[236,156],[229,181],[146,183]],wine,matte,2,14)
  m.panel(18.4,[[154,91],[162,85],[234,86],[220,132],[167,134]],carbon,matte,1.9,15)
  m.panel(20,[[120,90],[132,83],[155,90],[148,110],[163,184],[122,196],[127,140]],gold,alloy,2.3)
  m.seam(20.5,144,105,154,167,4,dusk)
  m.rect(19,183,179,54,8,pale,alloy,1.3,16)
  for(const u of [165,202])m.pin(18.5,u,161,3.5,pale)
  m.panel(13,[[319,127],[348,140],[341,159],[322,205],[269,203],[296,163]],gold,enamel,2.4)
  m.panel(15,[[306,158],[319,137],[352,148],[340,165]],carbon,matte,2)
  m.panel(17,[[264,202],[324,204],[327,220],[319,224],[261,219]],dusk,polymer,2)
  m.panel(8,[[340,140],[388,126],[371,153],[363,166],[337,166],[341,160],[360,160],[365,152],[366,143]],carbon,alloy,1.3)
  m.panel(5,[[351,137],[357,137],[359,149],[363,155],[352,156],[349,149]],dusk,matte,1)
  m.panel(22,[[282,70],[306,67],[480,69],[494,115],[441,123],[376,144],[314,145],[299,132],[275,127]],wine,enamel,3.4)
  m.panel(23.7,[[343,72],[430,72],[427,94],[419,104],[375,99],[358,87]],plum,enamel,1.8,19)
  m.panel(24.5,[[281,96],[316,96],[327,105],[395,111],[427,110],[419,119],[303,118],[280,108]],dusk,matte,2,20)
  m.panel(26,[[310,105],[326,86],[347,91],[359,109],[347,125],[328,131],[315,121]],gold,alloy,2.3,21)
  const flower:XZ[]=[]
  for(let i=0;i<10;i++){
    const t=TAU*i/10,r=i%2?11:18
    flower.push([334+r*sin(t),109-r*cos(t)])
  }
  m.panel(28,flower,pale,accent,1.25,25)
  m.pin(28.3,334,109,6.5,gold)
  m.rect(23,370,127,19,8,gold,alloy,1.1,20)
  m.roll(-102,[[642,8,ink],[687,9.6,carbon],[690,9.9,gold],[699,9.9,gold],[700,9.6,carbon],
    [729,9.6,carbon],[732,9.9,gold],[739,9.9,gold],[740,9.6,carbon],[886,9.6,carbon],[888,8.5,ink]],20)
  m.panel(17,[[438,70],[676,70],[682,79],[681,94],[673,121],[452,129]],carbon,matte,2)
  m.panel(21,[[441,114],[470,94],[517,105],[538,102],[557,85],[657,85],[665,68],[675,70],
    [686,130],[450,132]],gold,enamel,3)
  m.rect(22,455,123,228,7,pale,alloy,1.6,19)
  for(const u of [451,486,624]){
    m.panel(23,[[u,69],[u+20,69],[u+21,84],[u+18,124],[u,124]],wine,matte,1.9)
    m.rect(24,u,79,21,8,gold,alloy,1.4,21)
    for(const v of [93,116])m.pin(23.7,u+10,v,2.6,pale)
  }
  for(const u of [532,601,667])m.pin(22.6,u,124,2,edge)
  m.rect(11,358,51,65,23,dusk,alloy,2)
  m.rect(11,429,54,8,19,dusk,alloy,2)
  m.roll(-47,[[248,16,0x432347,glass],[250,26,gold],[266,26,gold],[268,20,edge],
    [270,20,pale],[284,20,gold],[287,14,dusk],[303,14,carbon],[306,16,plum],
    [330,16,wine],[347,11,plum],[446,12,wine],[455,18,gold],[463,22,pale],
    [496,22,gold],[499,19,edge],[500,12,0x6a4355,glass]],32)
  m.rect(9,404,29,17,9,gold,alloy,1.4)
  m.rect(15,380,55,31,16,dusk,matte,1.8)
  m.pin(15.6,397,56,7.7,pale)
  p.panel(18,[[376,136],[434,119],[445,155],[395,170],[390,169],[388,153]],gold,alloy,2.4)
  p.panel(19.9,[[388,134],[427,121],[437,142],[396,157]],carbon,matte,1.6,16)
  p.panel(21,[[391,161],[441,142],[445,155],[395,169]],gold,enamel,1.4,17)
  p.seam(20.4,413,129,421,149,2,pale)
}


// The twin blue X motifs belong to the permanent silhouette. The separate
// rounded ornament is mostly occluded at rest and has its own paint below.
function midnight(m:Skin,p:Skin){
  const dark=0x1a2239,blue=0x334165,light=0x536492,ice=0x95aff1,mid=0x273455
  m.roll(-91,[[232,15,dark],[235,37,mid],[239,49,blue],[245,51,blue],[251,38,dark],
    [252,38,mid],[281,38,mid],[286,37,blue],[292,30,dark],[293,29,mid],[294,31,blue],
    [302,31,mid],[305,29,dark],[308,29,blue],[312,31,blue],[317,31,mid],[320,29,dark],
    [324,28,mid],[334,28,mid],[337,31,ice],[350,31,ice],[351,28,blue],[461,28,blue],
    [463,31,ice],[474,31,ice],[475,28,blue],[514,28,mid]],32)
  m.panel(31,[[346,87],[419,91],[501,87],[500,100],[436,105],[347,100]],dark,polymer,2.2,25)
  m.rect(32,407,89,4,18,ice,alloy,.65,29)
  for(const v of [89,105])m.rect(32.8,399,v,20,2,frost,alloy,.45,30)
  m.panel(15,[[507,147],[534,147],[536,193],[542,219],[504,225],[499,219]],blue,matte,3.1)
  m.panel(17,[[510,166],[530,166],[539,216],[504,220]],mid,polymer,2,14)
  m.panel(19,[[478,122],[505,118],[509,149],[490,147],[488,137],[477,137]],mid,alloy,2)
  m.pin(19.3,486,132,3,ice)
  m.rect(29,498,45,186,122,dark,matte,5)
  m.rect(26,506,35,173,12,blue,alloy,2)
  m.rect(23,510,37,166,7,dark,matte,1)
  m.rect(16,508,20,22,18,mid,alloy,2)
  m.rect(10,555,30,22,9,blue,alloy,1.6)
  m.rect(14,657,32,16,7,blue,alloy,1.2)
  m.top(-34.85,534,0,1.4,112,light,accent)
  m.roll(-91,[[650,38,mid],[681,44,dark],[687,44,blue],[704,44,mid],[711,37,mid]],32)
  m.panel(26,[[543,151],[595,151],[603,189],[585,200],[550,199],[539,189]],mid,alloy,3.3)
  m.rect(28,539,184,64,9,blue,matte,1.6)
  m.rect(27,599,161,78,24,mid,matte,2.3)
  m.pin(27.5,616,178,2.1,steel)
  m.rect(43,501,46,185,120,dark,matte,3.2)
  for(const u of [518,540,564,588,614,639,663]){
    m.rect(44.7,u,58,14,96,deep,polymer,1.4,42)
    m.rect(45.2,u+2,67,10,79,mid,alloy,1.4,43)
  }
  for(const u of [503,586,676])m.rect(48,u,49,8,115,blue,alloy,1.7,42)
  for(const v of [47,155])m.rect(48,502,v,182,10,blue,alloy,1.7,42)
  for(const u of [507,597]){
    m.panel(50,[[u,55],[u+11,55],[u+78,146],[u+78,158],[u+68,158],[u,68]],blue,alloy,2.3,43)
    m.panel(50.3,[[u,145],[u+68,55],[u+78,55],[u+78,68],[u+11,158],[u,158]],blue,alloy,2.3,43)
    m.pin(50.6,u+39,106,3.5,ice)
  }
  for(const u of [507,680])for(const v of [52,160])m.pin(48.4,u,v,2.1,light)
  p.roll(-91,[[613,12,dark],[619,18,mid],[628,18,blue],[631,19,ice,accent],
    [637,19,ice,accent],[639,19,blue],[676,19,blue],[681,20,light],[691,20,mid],
    [695,21,blue],[711,21,dark],[715,20,blue],[722,16,mid],[727,9,mid],[728,4,dark]],32)
}
const designs=[porcelain,scarlet,azure,regalia,midnight]
export function makeRelic(_city:City|null,style:number){
  const shell=new Skin(),part=new Skin()
  designs[style-1](shell,part)
  const body=shell.finish(style),exchange=part.finish(style)
  const origin=exchangeContact(style,new T.Vector3())
  origin.x=0
  exchange.translate(0,-origin.y,-origin.z)
  const name=gearNames[style]
  body.name=name
  exchange.name=name+' · 独立外观'
  const [u,v,scale,edge,height]=layout[style]
  return {name,body,exchange,origin,tip:new T.Vector3(0,(v-height)*scale*.001,(edge-u)*scale*.001)}
}
