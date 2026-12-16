import * as T from 'three'
import {Build,K} from './geometry'
import type {City} from './city'
import {TAU,PI,half,cos,sin,abs,hypot,min,max,mix,sat,smooth,tint,blend,random,type Pt,type XZ} from './math'

// All scenery belongs to the reflection-visible far tier. Its geometry is
// entirely outside the playable lake, with no colliders or shadow casters.
const kind=K.mountains
// Negative U selects foliage (-4), built surfaces (-7) and lit panes (-10)
// in the far shader. Terrain itself keeps ordinary UVs for rock sampling.
const greenUV:XZ[]=[[-4,0],[-4,0],[-4,0],[-4,0]]
const rad=PI/180
type RNG=()=>number
const norm=(x:number,y:number,z:number):Pt=>{
  const d=hypot(x,y,z)||1
  return [x/d,y/d,z/d]
}
const between=(a:Pt,b:Pt,t:number):Pt=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]
const ridge=(g:Build,deg:number,r:number)=>g.at(cos(deg*rad)*r,0,sin(deg*rad)*r,-half-deg*rad)

// Crown fragments for distant trees. The silhouette needs to survive a mip
// where a five-metre branch subtends barely eight pixels. Large brush masses
// hold the interior together, followed by grouped, sunlit sprays on the edge.
export function forestAtlas():T.Texture{
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const c=canvas.getContext('2d',{alpha:true,willReadFrequently:true})!
  const grey=(v:number)=>'rgb('+v+','+v+','+v+')'
  const stroke=(x:number,y:number,u:number,v:number,w:number)=>{
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo((x+u)*.5,y,u,v)
    c.lineWidth=w;c.strokeStyle='#646464';c.stroke()
  }
  const dot=(x:number,y:number,r:number,d:number,a:number,v:number)=>{
    c.fillStyle=grey(Math.floor(v))
    c.beginPath();c.ellipse(x,y,r,d,a,0,TAU);c.fill()
  }
  c.lineCap='round'
  for(let i=0;i<16;i++){
    const rng=random(7311+i*41)
    c.save();c.translate(128*(i%4),128*Math.floor(i/4))
    c.beginPath();c.rect(3,3,122,122);c.clip()
    const spray=(x:number,y:number,w:number,h:number,v:number)=>{
      dot(x,y,w*.811,h*.765,0,v*.699)
      for(let j=0;j<11;j++){
        const a=(j+rng())*TAU/11,r=.48+.285*rng()
        const xx=x+r*w*cos(a),yy=y+r*h*sin(a),tone=v*(.807-.165*sin(a)+.225*rng())
        dot(xx,yy,w*(.22+.237*rng()),h*(.221+.213*rng()),.12*cos(a),tone)
        for(let k=0;k<7;k++){
          const b=a+2*(rng()-.5),t=.29+.16*rng()
          dot(xx+w*t*cos(b),yy+h*t*sin(b),w*(.061+.135*rng()),h*(.063+.184*rng()),b*.182,tone*(.8+.33*rng()))
        }
      }
    }
    const fir=(x:number,y:number,h:number,w:number)=>{
      const lean=7*(rng()-.5)
      stroke(x,y,x+lean,y-h,3.72)
      for(let j=0;j<8;j++){
        const t=j/8,r=w*(.913-.73*t)*(.91+.235*rng())
        const xx=x+lean*t,yy=y-h*(.294+.671*t),s=j%2===0?1:-1
        stroke(xx,yy,xx+s*r,yy+h*.038,2)
        spray(xx+s*r*.266,yy,r,h*(.093+.026*rng()),149+81*t)
      }
    }
    if(i<8){
      // Broad crowns and the separate low, horizontal pads of cliff pines.
      const wide=i>=4,turn=(rng()-.5)*21
      stroke(64,119,58,54,6.7)
      for(let j=0;j<8;j++){
        const t=(j+rng())/4-1,x=64+t*42,y=54+(wide?13:25)*t*t+turn*t+13*rng()
        stroke(64,101,x,y,3.78)
      }
      for(let j=0;j<13;j++){
        const t=(j+rng())/6.5-1,x=64+t*41,y=39+(wide?16:33)*t*t+turn*t+26*rng()
        spray(x,y,13+11*rng(),(wide?13:19)+11*rng(),181+64*rng())
      }
      for(let j=0;j<5;j++)spray(32+16*j,79+6*rng(),16,13+10*rng(),144+44*rng())
    }else if(i<12){
      fir(63,124,110,42+11*rng())
    }else{
      for(let j=0;j<6;j++)fir(18+j*18,116,52+62*rng(),14+7*rng())
      for(let j=0;j<6;j++)spray(22+j*17,96+8*rng(),17,17+7*rng(),137+54*rng())
    }
    c.restore()
  }
  const data=c.getImageData(0,0,512,512).data
  for(let i=0;i<data.length;i+=4)if(data[i+3]===0)data[i]=data[i+1]=data[i+2]=178
  const atlas=new T.DataTexture(new Uint8Array(data.buffer),512,512,T.RGBAFormat)
  atlas.generateMipmaps=true
  atlas.minFilter=T.LinearMipmapLinearFilter
  atlas.magFilter=T.LinearFilter
  atlas.needsUpdate=true
  return atlas
}

// Periodic value noise in azimuth, sampled at different depths along the same
// watershed. The last mesh column shares the first column's positions/colors.
function wave(t:number,count:number,salt:number){
  const u=t*count,k=Math.floor(u),f=u-k
  const sample=(i:number)=>{
    let m=(i%count+count)%count+salt*733
    m=Math.imul(m^(m>>>16),0x7feb352d)
    m=Math.imul(m^(m>>>15),0x846ca68b)
    return ((m^(m>>>16))>>>0)/2147483648-1
  }
  return mix(sample(k),sample(k+1),f*f*(3-2*f))
}
function arc(t:number,a:number,width:number){
  const distance=abs(t*360-a)
  const x=min(distance,abs(distance-360),abs(distance+360))/width
  return x>=1?0:(1-x*x)**2
}

// Banked mist catches in the hollows and blows through the passes at a
// common world elevation. Pigment at the actual rock surface keeps the
// profile, lighting and lake reflection in register from either bank.
function veil(p:Pt,c:number,occlusion:number){
  const [x,y,z]=p
  if(y<3||y>134)return c
  const u=.0227*x+.0091*z,v=.0175*z-.0062*x
  const swirl=sin(u)*.57+sin(2.64*v+u*.37)*.29+sin(v*3.83-u*1.56)*.14
  const drift=cos(u*.219-v*.614)+.28*sin(v*1.89+u*.426)
  const first=22+4.8*swirl+4.13*drift
  const upper=68+11.9*swirl-8.1*drift
  const loose=1-smooth(1,15+7*swirl,abs(y-first))
  const high=1-smooth(1.4,17+4*drift,abs(y-upper))
  const gap=smooth(-.53,.93,drift+swirl*.4)
  const density=(loose*(.15+.255*gap)+high*(.31-.302*gap))*smooth(3,13,y)
  return blend(c,0xb2c5c3,density*(.571+.429*sat(occlusion)))
}

const bank:XZ[]=[[0,0],[.019,.12],[.06,.17],[.105,.235],[.22,.32],[.34,.434],[.47,.61],[.66,.81],[.8,.953],[.94,1],[1.4,0]]
const hills:XZ[]=[[0,0],[.072,.118],[.182,.207],[.282,.326],[.416,.436],[.537,.61],[.631,.684],[.73,.819],[.815,.914],[.936,.974],[1,1],[1.125,.883],[1.4,0]]
const peaks:XZ[]=[[0,0],[.185,.176],[.369,.331],[.582,.53],[.696,.677],[.824,.81],[.93,.937],[1,1],[1.25,0]]
type Row={p:Pt,n:Pt,c:number}[]
function terrain(g:Build,layer:number,rng:RNG){
  const coast=layer===0,alpine=layer===2
  const count=coast?1136:alpine?1248:1160
  const profile=coast?bank:alpine?peaks:hills
  const grid:Row[]=[],underbrush=random(748)
  const k=layer*1000+417
  for(let i=0;i<count;i++){
    const row:Row=[],t=i/count
    const gulf=arc(t,84,26)+arc(t,54,14)+arc(t,-14,15)+arc(t,151,18)+arc(t,-115,16)
    const shoulder=wave(t,15,k)+.55*wave(t,39,k+4)+.32*wave(t,80,k+11)
    const cuts=wave(t,7,k+23)*.61+.28*wave(t,21,k+18)+.17*wave(t,41,k+6)
    const notch=arc(t,82,26)+.67*arc(t,-9,25)+.55*arc(t,157,21)
    const radius=coast?348+25*cuts+12*shoulder+gulf*45:
      alpine?658+70*cuts+27*shoulder:433+34*cuts+21*shoulder
    const depth=coast?97+13*cuts:alpine?278+49*cuts:153+21*cuts
    const range=coast?19+10*shoulder+8*cuts+17*arc(t,128,19)+14*arc(t,-72,11):
      alpine?112+62*shoulder+54*cuts+154*arc(t,-113,34)+95*arc(t,23,22)+126*arc(t,127,27)+114*arc(t,-41,32)+73*arc(t,-174,19):
      66+36*shoulder+24*cuts+43*arc(t,24,24)+67*arc(t,-139,30)+56*arc(t,-65,23)+38*arc(t,108,29)
    const pass=arc(t,151,12)*.38+arc(t,51,17)*.33+arc(t,-47,10)*.38+arc(t,-156,8)*.22+arc(t,-79,13)*.24
    const crest=coast?max(-5,range*(1-gulf*1.09)):max(18,range*(1-notch*.53)*(1-pass*(alpine?.76:1)))
    const inclination=wave(t,14,k+28)*.01
    for(let j=0;j<profile.length;j++){
      const [v,h]=profile[j]
      const axis=t+inclination*(h-.4)+.0026*wave(t+.013*v,33,k+55)
      const broad=wave(axis,46,k+42),vein=wave(axis-.008*h,91,k+43)
      const rough=wave(axis-.024*h,221,k+44)*.51+wave(axis+.043*h,438,k+45)*.27
      const folded=abs(broad+.47*vein+.28*rough)
      const recess=1-smooth(.043,.62,folded)
      const rock=alpine?.122*broad+.094*vein+.073*rough:.15*broad+.12*vein+.09*rough
      const irregular=(.5+wave(axis,19,k+36)*.25)*sin(v*PI)
      const a=TAU*(t+.000096*wave(t+v*.033,256,k+9))
      const r=radius+depth*(v+irregular*(.181*vein+.092*rough))
      const altitude=crest*(1+rock+.104*irregular)+rough*(coast?3:alpine?31:13)
      let y=mix(-10,altitude,h)
      if(coast&&j<=3){
        const beachY=[-9,-3.48,-1.65,.026][j]
        y=mix(beachY,y,.124+.788*sat(gulf))+.61*rough
      }
      const green=(coast?0x388168:alpine?0x285168:0x25615c)
      const light=coast?0x699754:alpine?0x527591:0x558469
      const meadow=blend(green,light,sat(.322+.39*broad+.38*vein+.31*rough+.29*h))
      const stone=coast?0x74786b:alpine?0x637993:0x60767c
      const amount=coast?(j<3?.935:.3*recess):alpine?smooth(.14,.73,h+vein*.34):smooth(.31,.81,h+.37*vein)
      const border=coast&&j===1?.622:1
      const exposure=(.727+.269*folded+.19*rough+.184*wave(axis,112,k+56)-.316*recess)*border
      let c=tint(blend(meadow,stone,amount),exposure)
      if(alpine){
        const snow=smooth(194,271,y+24*vein+45*rough+13*folded)
        c=blend(c,0xc9dade,snow*(.72-.50*recess))
      }
      row.push({p:[r*cos(a),y,r*sin(a)],n:[0,1,0],c})
    }
    grid.push(row)
  }
  for(let i=0;i<count;i++){
    const row=grid[i],prev=grid[(i-1+count)%count],next=grid[(i+1)%count]
    for(let j=0;j<row.length;j++){
      const a=prev[j].p,b=next[j].p,u=row[max(0,j-1)].p,v=row[min(j+1,row.length-1)].p
      const ax=b[0]-a[0],ay=b[1]-a[1],az=b[2]-a[2],bx=v[0]-u[0],by=v[1]-u[1],bz=v[2]-u[2]
      const n=norm(ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx)
      row[j].n=n
      const key=.79+.28*max(0,-n[0]*.794+n[2]*.607)+.12*max(0,n[1])
      const cut=tint(row[j].c,key)
      row[j].c=coast?cut:veil(row[j].p,cut,1-n[1])
    }
  }
  for(let i=0;i<count;i++){
    const row=grid[i],next=grid[(i+1)%count]
    for(let j=0;j<row.length-1;j++){
      const v=[row[j],next[j],next[j+1],row[j+1]]
      g.quad(v[0].p,v[1].p,v[2].p,v[3].p,0,kind,undefined,v.map(p=>p.n),v.map(p=>p.c))
    }
    if(alpine)continue
    if(coast){
      // The broken reef is set flush with the actual shoreline. It never
      // creates a new playable floor or a reflection-only floating bank.
      const shore=wave(i/count+.017,43,811)+.4*wave(i/count,115,920)
      if(i%3===1&&shore>.15&&row[2].p[1]>-2.97){
        const f=shoreFrame(g,row[1].p)
        const w=1.78+2.63*underbrush()+.714*shore
        schist(f,w,w*(.43+.36*underbrush()),1.43+2.85*underbrush(),underbrush)
      }
      for(const j of [3,5,7,9]){
        const p=row[j].p,q=next[j].p
        const grove=wave(i/count,45,j*3+1)
        if(p[1]<-2.79||grove+rng()<(j===3?.52:.733))continue
        const size=(3.05+rng()**2*8.65)*(j===3?.76:1)
        const base=between(p,q,rng())
        pine(g,base,size,rng,grove>.4&&j===3?1:0)
      }
      for(const j of [3,5,6,8,9]){
        const {p,n}=row[j]
        if(p[1]<-2.91||n[1]<.45)continue
        const grove=wave(i/count+.015*j,36,792)
        if(underbrush()>.181+grove*.36)continue
        const s=(2.25+3.86*underbrush())*(j===3?.779:1)
        copse(g,p,s,underbrush)
      }
    }else{
      const j=rng()>.7?7:10
      if(i%2===0||rng()<.18)pine(g,row[j].p,2.68+rng()*5.37,rng,2)
    }
  }
}

function shoreFrame(g:Build,p:Pt){
  return g.at(p[0],0,p[2],-half-Math.atan2(p[2],p[0]))
}

// Detached shoulders run obliquely into the water. Looking along a shore
// reveals successive strips of open gravel, shrubs, dark pines and then
// bedrock. The gaps on the city, bridge and ferry axes stay unobstructed.
function headlands(g:Build){
  const sections=[
    [-165,365,52,27,11],[-149,374,65,32,14],[-129,363,47,27,9],
    [-97,368,58,26,8],[-72,377,62,27,15],[-46,364,67,29,13],
    [-31,375,32,31,6],[8,373,61,27,12],[28,364,53,23,9],
    [73,385,54,38,16],[113,382,69,29,13],[131,374,58,31,8],[170,373,34,29,10]
  ]
  for(const [a,r,w,d,h] of sections){
    const f=ridge(g,a,r),seed=13091+517*a,rng=random(seed)
    const tilt=(rng()-.5)*.543
    const steps=31
    const moss=blend(0x456c47,0x829450,rng())
    const beds=[[-1,-.3],[-.61,.46],[-.27,.93],[.071,1],[.38,.692],[.616,.431],[.82,.243],[.939,.108],[1.06,-.19]]
    let last:Row=[]
    for(let i=0;i<=steps;i++){
      const u=i/steps,x=(u*2-1)*w
      const lift=(sin(PI*u))**.627
      const fault=wave(u*.856,8,seed)+.436*wave(u,19,seed-83)
      const swell=1+.419*wave(u*.61,5,seed+191)+.163*fault
      const shift=tilt*x+d*(.27*sin(u*4.75)+.176*fault)
      const c=blend(0x315946,moss,sat(.525*swell+.23*fault))
      const row:Row=[]
      for(let j=0;j<beds.length;j++){
        const [v,t]=beds[j],groove=wave(u+j*.027,16,seed+34)
        const y=-3.176+h*t*lift*swell+.52*groove-1.8*(1-lift)**4
        const z=shift+d*(v+.062*groove)*(.441+.574*lift)
        const top=j<6?tint(c,.793+.114*groove+.248*t):j===6?0x89926c:j===7?0xa3997f:0x455954
        const p:Pt=[x,y,z]
        row.push({p,n:norm(-fault*.276,.729+.33*t,v*.691),c:top})
      }
      if(i){
        for(let j=1;j<row.length;j++){
          const l=last[j-1],m=last[j],n=row[j],o=row[j-1]
          f.quad(l.p,m.p,n.p,o.p,0,kind,undefined,[l.n,m.n,n.n,o.n],[l.c,m.c,n.c,o.c])
        }
      }
      if(lift>.22&&i>0){
        const j=rng()>.455?3:4
        if(rng()<.63&&row[j].p[1]>-.52){
          const ht=lift*(3.843+rng()*6.63)
          pine(f,row[j].p,ht,rng,0)
        }
        if(row[5].p[1]>-2.146&&rng()<.675)copse(f,row[5].p,2.317+rng()*2.32,rng)
        if(i%5===2&&rng()<.711){
          const p=between(last[7].p,row[7].p,rng())
          const size=1.539+2.673*rng()
          schist(f.at(p[0],0,p[2]),size,size*.821,size*.737,rng)
        }
      }
      last=row
    }
  }
}

// Riprap is fractured along the lake rather than perched on it. A wet
// footing, recessed waterline, split cap and a sloping bed give even the
// small outlying stones a clearly different profile from the high spurs.
function schist(g:Build,w:number,d:number,rise:number,rng:RNG){
  const blocks=5+Math.floor(rng()*3),turn=rng()*TAU
  const strata=Array.from({length:blocks},(_,i)=>{
    const a=turn+TAU*(i+.32*rng())/blocks
    return [cos(a)*(.76+.36*rng()),sin(a)*(.82+.28*rng()),.71+.44*rng()]
  })
  const lean=(rng()-.5)*.586,shift=.24*(rng()-.48)
  const tone=blend(0x516265,0x8b8f7c,rng()),moss=blend(0x294d46,0x719455,rng())
  const bed=blend(tone,moss,.14+.39*rng())
  const top:Pt=[w*lean,-3.1+rise,d*shift]
  const cover=.54+.374*rng(),slope=.41*(rng()-.5)
  let prev:Pt[]=[]
  for(const [j,layer] of [[0,1.04],[1,1.12],[2,.976],[3,cover]].entries()){
    const [,r]=layer
    const pts=strata.map(([u,v]):Pt=>{
      const k=j===3?1:j===2?.17:0
      const t=r*(1+.153*(rng()-.5))
      const y=j===0?-6.71:j===1?-3.49+.217*rng():j===2?-2.816+.148*rise*(.86+.48*rng()):
        -3.1+rise*(.818+slope*u+.096*v+.174*(rng()-.5))
      return [w*(t*u+lean*k),y,d*(v*t+shift*k)]
    })
    for(let i=0;i<blocks;i++){
      const next=(i+1)%blocks,k=strata[i][2]
      if(!j){
        if(i&&next)g.tri(pts[0],pts[next],pts[i],0x20393e,kind)
      }else{
        const face=tint(tone,k*(j===1?.51:j===2?.63:.83))
        const edge=tint(tone,k*(j===1?.41:j===2?.49:1.06))
        g.quad(prev[i],pts[i],pts[next],prev[next],0,kind,undefined,undefined,[face,edge,edge,face])
        if(j===3)g.tri(pts[i],top,pts[next],tint(bed,.874+.193*k),kind)
      }
    }
    prev=pts
  }
  if(rise>5.97&&rng()>.51)pine(g,top,min(w*.71,2.24+3.39*rng()),rng,0)
}

// The local front faces the playable valley, with a second set of boughs
// transverse to it. The two halves of a crown have independent tangents, so
// their silhouette and sunlight both respond to the viewing direction.
function towardLake(g:Build,p:Pt){
  const [x,z]=g.xz(p[0],p[2])
  return -half-Math.atan2(z,x)-g.yaw
}
function spray(g:Build,p:Pt,w:number,h:number,a:number,c:number,tile:number,facing=1){
  const dx=cos(a)*w*.5,dz=-sin(a)*w*.5
  const tilt=.049*h*sin(a*5+w),lean=.132*h*cos(a*3.71)
  const u=-5+(tile%4)/4,v=Math.floor(tile/4)/4
  const bottom=v+.244,top=v+.006
  const left=facing>0?u+.006:u+.244,right=facing>0?u+.244:u+.006
  const pos=(s:number,t:number):Pt=>[
    p[0]+s*dx+t*lean*cos(a)-(s!==0?.091*w*sin(a):0),
    p[1]+t*h+s*tilt-.054*h*abs(s),
    p[2]+s*dz-t*lean*sin(a)-(s!==0?.091*w*cos(a):0)
  ]
  const low=tint(c,.548),high=tint(c,1.29)
  const l=pos(-1,0),r=pos(1,0),b=pos(0,0),m=pos(0,1)
  const normal=(s:number,t:number)=>norm(sin(a+.867*s),.287+.932*t,cos(a+.867*s))
  const n=normal(0,0),y=normal(0,1)
  g.quad(l,b,m,pos(-1,1),0,kind,[[left,bottom],[u+.125,bottom],[u+.125,top],[left,top]],
    [normal(-1,0),n,y,normal(-1,1)],[low,low,high,c])
  g.quad(b,r,pos(1,1),m,0,kind,[[u+.125,bottom],[right,bottom],[right,top],[u+.125,top]],
    [n,normal(1,0),normal(1,1),y],[low,low,c,high])
}

// Low overlapping thickets on the far shore. A dark interior remains visible
// through gaps in the sprays. Outer branches break up the contour at the lake.
function copse(g:Build,p:Pt,r:number,rng:RNG){
  const [x,y,z]=p,c=blend(0x1a534d,0x779550,rng())
  const a=towardLake(g,p)+(rng()-.5)*.643
  const d=r*.67,fx=cos(a),fz=-sin(a)
  const n=1+Math.floor(rng()*4)
  spray(g,[x,y-.819*r,z],r*4.23,r*(1.77+.907*rng()),a,c,12+n%4)
  for(let i=-1;i<=1;i++){
    const t=d*(.654+.762*rng())
    const h=(1-.263*abs(i))*r*(1.041+.7*rng())
    const b:Pt=[x+fx*i*t-fz*t*.55,y-.53*r,z+fz*i*t+fx*t*.55]
    spray(g,b,r*(1.43+.812*rng()),h,a+i*.438,tint(c,.806+.472*rng()),(n+i+1)%4)
  }
}

// Asymmetrical pines, with an actual tapering trunk and boughs reaching out
// of the dark side. Sparse spruces on the high line have one bent spray.
function pine(g:Build,p:Pt,h:number,rng:RNG,type=0){
  const [x,y,z]=p
  const view=towardLake(g,p),a=view+(rng()-.5)*1.189
  const broad=type===1||type===0&&rng()>.44
  const c=type===2?blend(0x204948,0x467665,rng()):blend(0x16493f,0x738a43,rng())
  const tile=Math.floor(rng()*4)
  if(type===2){
    spray(g,[x,y-.26*h,z],h*(.696+.288*rng()),h*1.178,a,c,8+tile)
    return
  }
  const lean=h*.418*(rng()-.45),dx=lean*cos(a),dz=-lean*sin(a)
  const thick=h*(broad?.047:.033)
  const axis=(k:number):Pt=>[x+dx*k*k,y+h*k,z+dz*k*k]
  const top=axis(.86),stem=0x3f4031
  g.tri([x-thick,y-.64,z],[x+thick,y-.64,z],top,stem,kind,greenUV)
  g.tri([x,y-.64,z-thick],[x,y-.64,z+thick],top,stem,kind,greenUV)
  const layers=type===1?5:broad?4:3
  for(let j=0;j<layers;j++){
    const k=j/layers,high=j===layers-1,side=j%2?1:-1
    const angle=a+2.74*j
    const sw=h*(broad?.676:.65)*(1-(broad?.084:.53)*k)*(.839+.337*rng())
    const reach=high?0:sw*(.15+.182*rng())
    const dy=high?.691:.257+.476*k+.085*rng()
    const [u,v,w]=axis(dy)
    const q:Pt=[u+reach*cos(angle),v,w-reach*sin(angle)]
    const base=axis(dy-.126)
    const end:Pt=[q[0],v+sw*.138,q[2]]
    if(!high)g.tri(base,[base[0],base[1]+thick,base[2]],end,stem,kind,greenUV)
    const ht=high?.423*h:h*(broad?.458:.409)*(1-.12*k)
    const tone=tint(c,.816+.355*k+.198*rng())
    const art=(broad?0:4)+(tile+j)%4
    spray(g,q,sw*(broad?1.16:1.22),ht,a+sin(2.418*j)*.65,tone,art,side)
    if(high||type===1&&j===1)spray(g,q,sw*.989,ht*.97,a+1.319,tint(tone,.912),art,-side)
  }
}

// Narrow, exposed seams break up the escarpment. Their roots follow the
// actual wall from below water to a shelf. Each seam has an inset back and
// an irregular top, so a tree can be planted on an actual point of support.
const flanks:XZ[]=[[-.641,-.874],[-.914,.527],[-.418,.86],[.169,1.114],[.829,.638],[.667,-.739]]
function buttress(g:Build,row:Row,idx:number,a:number,w:number,rng:RNG){
  const ca=cos(a),sa=sin(a)
  const front=(.723+.381*rng())*w
  const tone=blend(0x687778,0xada999,rng()),shade=blend(0x173d3a,0x62814a,rng())
  const p=row[idx].p
  const sx=(rng()-.5)*.728,sy=(rng()-.5)*.431,tilt=(rng()-.5)*.517
  const peak:Pt=[p[0]+ca*front*.38,p[1]+w*.337,p[2]+sa*front*.38]
  const start=Math.floor(idx*rng()*.31)
  const extent=.77+.43*rng(),cap=.381+.593*rng()
  const axis=flanks.map(([u,v])=>[u+.27*(rng()-.5),v+.217*(rng()-.5),.771+.573*rng()])
  let prev:Row=[]
  for(const [t,size,shear] of [[0,.361,-.569],[.296,1.262,.03],[.512,1.16,.062],[.613,.949,-.139],[.746,.921,-.128],[.836,1.042,.062],[.952,extent,.066],[1,cap,.081]]){
    const k=mix(start,idx,t),n=Math.floor(k),s=sin(PI*t)
    const [x,y,z]=between(row[n].p,row[min(idx,n+1)].p,k-n)
    const contour:Row=[]
    for(let i=0;i<axis.length;i++){
      const [u,v,key]=axis[i]
      const b=w*size*(u+sx*s+.189*(rng()-.5))
      const d=front*(size*(v+.198*(rng()-.5))+shear+sy*s)
      const h=y+w*(u*tilt+(rng()-.5)*.263)
      const pt:Pt=[x+ca*d-sa*b,h,z+sa*d+ca*b]
      const color=tint(tone,key*(.751+.204*t+.239*rng()+shear*.31))
      const c=blend(color,shade,t===1?.49+.44*rng():t===.613?.39:.04)
      contour.push({p:pt,n:norm(ca*v-sa*u,t===1?.92:t===.512?.74:t===.836?-.31:.142,sa*v+ca*u),c})
    }
    for(let i=0;i<axis.length;i++){
      const j=(i+1)%axis.length
      const a=contour[i],b=contour[j]
      if(prev.length){
        const q=prev[i],r=prev[j]
        g.quad(q.p,a.p,b.p,r.p,0,kind,undefined,[q.n,a.n,b.n,r.n],[q.c,a.c,b.c,r.c])
      }else if(i>0&&j!==0)g.tri(contour[0].p,a.p,b.p,tint(tone,.371),kind)
      if(t===1)g.tri(a.p,peak,b.p,0,kind,undefined,[a.n,[0,1,0],b.n],[a.c,shade,b.c])
    }
    prev=contour
  }
  if(rng()>.316){
    const size=min(5.11,w*(.607+.786*rng()))
    pine(g,peak,size,rng,0)
    const j=rng()<.5?2:3
    const b=between(peak,prev[j].p,.723)
    pine(g,b,size*(.472+.311*rng()),rng,0)
  }
}

// A spur starts as an asymmetric section through the main ridge. Each side
// erodes at its own rate. Upper contours close around a single rounded summit
// rather than terminating in a horizontal cap. More samples lie on the crown,
// where a change in slope is especially noticeable against the sky.
const sections=[
  [0,.416,.73,.918],
  [0,.146,.251,.328,.429,.494,.581,.689,.771,.856,.919,.967,.993],
  [0,.108,.176,.238,.322,.372,.426,.504,.549,.588,.631,.69,.745,.782,.831,.873,.917,.946,.97,.991,.998]
]

// Intersect one radial rail with the chosen bed. Most points touched by a
// gallery are at different interpolation heights on adjacent rails. A fixed
// mesh row here would make ledges follow every fold in the summit instead.
function bedPoint(row:Row,y:number):Pt{
  for(let i=1;i<row.length;i++){
    const a=row[i-1].p,b=row[i].p
    if(b[1]>=y&&b[1]>a[1])return between(a,b,sat((y-a[1])/(b[1]-a[1])))
  }
  return row[row.length-1].p
}
function terraceBand(g:Build,grid:Row[],axis:number,h:number,w:number,shade:number,sun:number,rng:RNG){
  const n=grid.length,high=n>30
  const front=(half-axis)*n/TAU
  const groups=high?6:2
  for(let i=0;i<groups;i++){
    const level=(i+.28+.51*rng())/groups
    const y=h*(.167+.677*level)
    const span=high?5+Math.floor(6*rng()):3+Math.floor(4*rng())
    const start=Math.round(front+(.5-rng())*n*.45-span/2)
    const dip=(rng()-.5)*.347
    const overhang=min(w*.132,h*.061)*(.53+.83*rng())
    const stone=blend(shade,sun,.431+.42*rng())
    const cover=blend(0x214440,0x799957,rng())
    const slope=(rng()-.5)*.69
    let last:Pt[]=[]
    for(let j=0;j<=span;j++){
      const index=((start+j)%n+n)%n
      const a=axis+TAU*index/n,dx=cos(a),dz=sin(a)
      const k=j/span
      const r=overhang*(.281+.753*sin(PI*k))*(.829+.325*rng())
      const crack=sin(k*10.7+start)
      const yy=y+dip*(k-.5)*w+overhang*(.417*crack+.271*sin(k*15.121+i))+.135*r*(rng()-.5)
      const pt=bedPoint(grid[index],yy)
      const at=(s:number,u:number):Pt=>[pt[0]+r*s*dx,yy+r*u,pt[2]+r*s*dz]
      const drop=r*(1.92+1.413*rng())
      const root=bedPoint(grid[index],yy-drop)
      root[0]-=r*.517*dx;root[2]-=r*.517*dz
      const points=[root,at(.723+rng()*.25,-.518-.72*rng()),at(1.081,-.104),at(.792,.174),at(-.921,.061)]
      if(last.length){
        const ledger=blend(stone,cover,sat(.372+slope+sin(5*k)*.272))
        const faces=[blend(stone,shade,.446),tint(stone,.883+.198*crack),tint(stone,1.064),ledger]
        for(let q=0;q<4;q++)g.quad(last[q],last[q+1],points[q+1],points[q],faces[q],kind)
      }
      if(!j||j===span){
        for(let q=1;q<4;q++)g.tri(points[0],points[q],points[q+1],tint(stone,.84),kind)
      }
      if(r>.92&&rng()<.22&&j>=1&&j<span){
        const position=between(points[3],points[4],.178+rng()*.179)
        const wide=rng()>.3
        if(wide)pine(g,position,min(6.82,2.12+1.118*r),rng,0)
        else copse(g,position,.718+r*.37,rng)
      }
      last=points
    }
  }
}
function cliff(g:Build,width:number,depth:number,h:number,detail:number){
  const steps=sections[detail],last=steps.length-1
  const n=detail===0?9:detail===1?23:48
  const seed=Math.round(g.x*3277+g.z*5327)
  const form=random(seed),growth=random(seed+7231),stoneRng=random(seed-193)
  const axis=TAU*form(),sign=form()>.5?1:-1
  const drift=sign*(.089+.338*form()),lean=(form()-.5)*.325
  const arch=.701+.546*form(),spine=.514+.242*form()
  const terrace=.384+.335*form(),curl=(form()-.5)*.448
  const base=blend(0x526565,0x878b7b,form())
  const meadow=blend(0x245551,0x5d814b,form())
  // Each massif has a different axis of bedding. Some retain a broad slab
  // of summit rock. Others break into leaning fins with a missing shoulder.
  const geology=random(seed^0x1ac41f)
  const fracture=geology()*TAU
  const bluff=geology(),fin=geology(),bed=geology()*.262+.37
  const beds=[bed*.59,bed,bed+.197+.09*geology()]
  const tilt=(geology()-.5)*.243,weathered=geology()
  const undercut=detail?.058+.09*geology():0
  const aspect=geology()*.155+.082
  const shadowColor=blend(0x344c55,0x274f4a,weathered)
  const litColor=blend(0x919993,0xc3b189,weathered*.799)
  const grid:Row[]=[],peak:Pt=[drift*width,h,lean*depth]
  for(let i=0;i<n;i++){
    const u=(i+.217*form())/n,a=u*TAU+axis,x=cos(a),z=sin(a)
    const halfWidth=1+.148*cos(2*a+axis)+.097*cos(3*a-2*axis)+.071*wave(u,6,seed)
    const inclination=arch+.526*x*sign+.355*wave(u,4,seed+99)
    const bench=terrace+.134*cos(2*a+axis)+.06*wave(u,4,seed-91)
    const shoulder=.248+.195*sin(a+axis)+.164*wave(u,5,seed+3)
    const strike=cos(a-fracture),across=sin(a-fracture)
    const shoulderCut=smooth(.08,.92,cos(a-fracture-.57))*(.23+.41*fin)
    const crosscut=.764+.291*cos(2*(a-fracture))-.114*cos(3*a+fracture)
    const toe=smooth(-.91,.36,strike)+.5*across
    const row:Row=[]
    for(let j=0;j<steps.length;j++){
      const v=steps[j],s=sin(v*PI),q=1-v
      const k=u+curl*.212*v+.011*sin(4*v+a*3)
      const notch=wave(k,7,seed+41),ribs=wave(k-v*.021,13,seed+19)
      const micro=wave(k-v*.102,21,seed-393)
      const fault=.439*notch+.36*ribs+.228*micro
      // A worn ledge daylighting on one side of the spur, with a narrow
      // recessed layer immediately below it and an irregular runoff channel.
      const shelf=1-smooth(bench-.094,bench+.07,v)
      const lip=smooth(bench-.178,bench-.056,v)*shelf
      const shear=v+(.089*x*sign+.128*notch+.045*micro)*s
      const cap=detail===0?.488:mix(.269+.035*fin,spine+.109,bluff)+.097*cos(3*a-axis)
      const shelfY=v+tilt*s*across+.039*notch+.023*micro
      let strata=0,slit=0
      for(const seam of beds){
        const d=shelfY-seam
        strata+=smooth(-.071,-.016,d)*(1-smooth(-.013,.043,d))
        slit+=1-smooth(.003,.048,abs(d+.052))
      }
      const band=undercut*(strata*.832-.928*slit)*(.68+.27*strike+.233*notch)
      const bevel=1-smooth(.534,.965,v)
      const shoulderFall=1-shoulderCut*smooth(.591,.844,v)
      const table=1+(.38-.52*bluff)*smooth(.41,.836,v)
      const blade=mix(1,crosscut,detail?fin*smooth(.26,.858,v):0)
      const envelope=(.854+.532*q**4)*q**cap*(1+.554*v)*shoulderFall*table*blade
      const erosion=1+.437*(inclination-1)*s+shoulder*(shelf-.39)*s
      const knuckle=.138*fault+.098*notch+.167*lip+.113*form()-.056
      const taper=envelope*halfWidth*max(.32,erosion+knuckle*(.961+.384*s)+band+.16*toe*bevel)
      const spur=smooth(.2,.72,v)*(1-smooth(.748,1,v))*(.088+fin*.188)
      const bx=drift*shear+.085*s*sin(axis+v*5.776)+spur*cos(fracture)
      const bz=lean*shear+.124*s*cos(axis+v*6.849)+spur*sin(fracture)
      const warp=.072*sin(a*4+axis+v*2.917)+.056*wave(k,4,seed+611)
      const crown=detail?aspect*(strike-.4*notch)*smooth(.614,.973,v)*q**.66:0
      const t=min(1-q*.212,v+(shear-v)*.734+.057*s*fault+warp*s**.82+crown)
      const p:Pt=[width*(taper*x+bx),mix(-9,h,t),depth*(taper*z+bz)]
      const incline=.861+.115*x+.097*wave(k,8,seed+17)
      const upland=smooth(incline,1,t)
      const lush=sat(.317+.42*notch+.38*ribs+.25*micro)
      const ledge=detail?strata*smooth(.06,.45,t):0
      const moss=sat(.114*lush+.742*upland+.689*lip*lush+.435*lush**3+ledge*.316*lush)
      const planes=smooth(-.72,.53,across*.67+ribs*.29+notch*.36)
      const stone=blend(blend(base,shadowColor,.37*(1-planes)),litColor,sat(.086+.302*t+.086*notch+.236*planes))
      const c=blend(stone,blend(0x174645,meadow,.369+.611*lush),moss)
      const crack=detail?.321*slit*smooth(.12,.51,v):0
      const key=max(.22,.918+.204*ribs+.121*micro+.306*notch+.106*t-.201*shelf*s+.13*ledge-crack+.132*(form()-.5))
      row.push({p,n:[0,1,0],c:tint(c,key)})
    }
    grid.push(row)
  }
  // Use surface tangents shared by neighbouring quads. The light rolls
  // continuously around a shoulder even where the bedrock changes colour.
  for(let i=0;i<n;i++){
    const row=grid[i],left=grid[(i+n-1)%n],right=grid[(i+1)%n]
    for(let j=0;j<=last;j++){
      const a=row[max(j-1,0)].p,b=j===last?peak:row[j+1].p
      const u=left[j].p,v=right[j].p
      const ax=b[0]-a[0],ay=b[1]-a[1],az=b[2]-a[2]
      const bx=v[0]-u[0],by=v[1]-u[1],bz=v[2]-u[2]
      const normal=norm(ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx)
      const slope=smooth(.38,.93,normal[1])
      row[j].n=normal
      const face=sat(-.26*normal[0]+.178*normal[2]+.448)
      const grain=detail?smooth(.25,.926,normal[1])*.212:0
      const pigment=tint(blend(row[j].c,meadow,.761*slope),.844+.175*face+grain+.12*normal[2])
      row[j].c=veil(row[j].p,pigment,1-face)
    }
  }
  for(let i=0;i<n;i++){
    const l=grid[i],r=grid[(i+1)%n]
    const azimuth=i/n*TAU+axis
    const crevice=sin(azimuth)>-.09&&(detail===2&&sin(i*5.197+axis*6.43)>-.209||detail===1&&i%4===1)
    const cut=.335+.173*sin(3.725*i+axis)
    const groove=(j:number)=>{
      const a=l[j],b=r[j],v=steps[j],s=sin(v*PI)
      const t=cut+.099*sin(v*7.334+i*.578)
      const p=between(a.p,b.p,t)
      const n=between(a.n,b.n,t)
      const drop=j===1||j===last-3?0:width*.029*s*(.94+.46*sin(4.475*i+v*7.53))
      p[0]-=cos(azimuth)*drop
      p[2]-=sin(azimuth)*drop
      const shade=mix(.662+.214*sin(i*2.177+axis)+.273*sin(v*8.57+.913*i),1,smooth(.644,.941,v))
      return {p,n,c:tint(blend(a.c,b.c,t),shade)}
    }
    for(let j=0;j<last;j++){
      const a=l[j],b=l[j+1],c=r[j+1],d=r[j]
      if(crevice&&j>0&&j<last-3){
        const u=groove(j),v=groove(j+1)
        g.quad(a.p,b.p,v.p,u.p,0,kind,undefined,[a.n,b.n,v.n,u.n],[a.c,b.c,v.c,u.c])
        g.quad(u.p,v.p,c.p,d.p,0,kind,undefined,[u.n,v.n,c.n,d.n],[u.c,v.c,c.c,d.c])
      }else g.quad(a.p,b.p,c.p,d.p,0,kind,undefined,[a.n,b.n,c.n,d.n],[a.c,b.c,c.c,d.c])
    }
    const a=l[last],b=r[last]
    g.tri(a.p,peak,b.p,0,kind,undefined,[a.n,[0,1,0],b.n],[a.c,meadow,b.c])
    if(!detail)continue
    const grove=wave(i/n,6,seed+45)
    if(sin(azimuth)>-.195&&stoneRng()<(detail===2?.257:.143)){
      const j=Math.floor(last*(.382+.411*stoneRng()))
      const widthBand=min(width*(.132+.128*stoneRng()),h*.11)
      buttress(g,l,j,azimuth,widthBand,stoneRng)
    }
    if(growth()<(detail===2?.314:.167)+.329*grove){
      const j=last-(growth()>.53?1:2)
      const p=between(l[j].p,r[j].p,growth())
      pine(g,p,1.737+growth()**1.223*3.12,growth,0)
      if(grove>.234&&growth()>.36)pine(g,l[j-1].p,1.632+growth()*1.92,growth,0)
    }
  }
  if(detail&&h>36){
    terraceBand(g,grid,axis,h,width,shadowColor,litColor,random(seed+395214))
    const grove=random(seed+1139)
    pine(g,peak,2.381+2.188*grove(),grove,0)
    const p=grid[Math.floor(grove()*n)][last-1].p
    if(detail===2||grove()<.351)pine(g,p,1.626+2.051*grove(),grove,0)
  }
}

function karst(g:Build,rng:RNG){
  // Bearing, offshore radius, main summit, half width, secondary spurs.
  const clusters=[
    [-173,412,71,24,3],[-158,469,124,33,4],[-147,441,83,26,3],
    [-133,397,43,31,2],[-101,506,121,38,4],[-78,427,72,31,5],
    [-68,467,84,42,3],[-49,419,96,32,4],[-32,405,64,29,3],
    [6,408,81,39,4],[19,475,135,31,3],[28,420,66,32,3],
    [38,405,51,42,2],[69,416,55,33,3],[104,421,53,35,3],
    [114,513,126,32,4],[124,444,73,42,3],[137,398,43,31,2],
    [168,412,91,29,4],[178,456,113,32,3]
  ]
  for(const [deg,r,h,w,count] of clusters){
    const f=ridge(g,deg,r)
    cliff(f,w,w*.79,h,2)
    for(let j=0;j<count;j++){
      const s=j%2?1:-1
      const k=.421+.377*rng(),l=.492+.417*rng()
      const a=s*w*(.477+j*.424+rng()*.219)
      const b=w*(.636*rng()-.212)
      cliff(f.at(a,0,b),w*k,w*k*.833,h*l,1)
      const p=f.at(a*(1.039+.391*rng()),0,b+w*.42)
      cliff(p,w*.427,w*.416,h*l*.469,0)
    }
  }
  // A second saddle beyond the western market, deliberately set back beyond
  // the near face to preserve a light gap between the two mountain ranges.
  cliff(ridge(g,-174.8,591),28,22,128,2)
  cliff(ridge(g,-171.64,582),21,19,91,1)
  // Broken stone beaches just below the first line of pines.
  const stones=random(319883)
  for(let n=0;n<69;n++){
    const a=-180+360*rng()
    if(abs(a-54)<16||abs(a+14)<11||abs(a-151)<13||abs(a-84)<8)continue
    const f=ridge(g,a,337+26*rng()),w=4.74+8*rng()
    schist(f,w,w*.736,2.91+rng()**1.32*8.2,stones)
    for(let k=0;k<2;k++){
      const r=w*(.16+.34*rng())
      schist(f.at((k?1:-1)*(.66+.862*rng())*w,0,.42*w,.72*(stones()-.5)),r,r*.81,1.1+3.71*rng(),stones)
    }
  }
}

// These buildings are read from several hundred metres away. Recessed stone
// bands, paired vertical ribs and bronze seams keep a clean silhouette through
// the mist. No sign atlas entries or extra materials are required.
const chalk=0xe0decd,ceramic=0xb3c1bc,ivory=0xd0d6cb,steel=0x4c626b,carbon=0x1a3646
const glass=0x21546b,bronze=0xd19c4d,seafoam=0x6dbcb3
const sides=[-1,1]
// A negative U separates occupied window strips from rock and roof triangles.
// They still use the same material and distance batch in both render passes.
const windowUV:XZ[]=[[-10,0],[-10,0],[-10,0],[-10,0]]
function litPane(g:Build,x:number,y:number,z:number,w:number,h:number,c=0x446573){
  g.quad([x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z],c,kind,windowUV)
}
function beam(g:Build,a:Pt,b:Pt,w:number,h:number,c:number){
  g.beam(a,b,w,h,c,kind)
}
function shell(g:Build,w:number,h:number,d:number,cut:number,c:number,roof=ceramic){
  const x=w/2,z=d/2
  const base:XZ[]=[[-x+cut,-z],[x-cut,-z],[x,-z+cut],[x,z-cut],[x-cut,z],[-x+cut,z],[-x,z-cut],[-x,-z+cut]]
  // Plain UVs on every face keep the large roof plates out of the lit-pane
  // range. The soffit can be seen from the lake through the twin towers.
  const bottom=(k:number):Pt=>[base[k][0],0,base[k][1]]
  const top=(k:number):Pt=>[base[k][0],h,base[k][1]]
  for(let i=0;i<base.length;i++){
    const j=(i+1)%base.length
    g.quad(bottom(i),top(i),top(j),bottom(j),c,kind)
    if(i>0&&j!==0){
      g.tri(top(0),top(j),top(i),roof,kind)
      g.tri(bottom(0),bottom(i),bottom(j),tint(c,.671),kind)
    }
  }
}

function mast(g:Build,h:number,bright=false){
  g.post(0,0,0,.59,h*.421,steel,6,kind,.392)
  g.post(0,h*.41,0,.305,h*.591,ceramic,6,kind,.113)
  g.box(0,h*.512,0,.961,h*.117,.973,bright?bronze:steel,kind)
  g.post(0,h-.4,0,.244,.514,bright?bronze:chalk,6,kind)
}

function block(g:Build,w:number,d:number,h:number,model:number){
  const rim=min(2.613,w*.145)
  const c=[0xa3b2b8,ivory,0x91aaa5,0x738690,ceramic,0xbab4a4][model%6]
  const inset=model%4===0
  shell(g,w,h,d,rim,c,steel)
  const floors=max(2,Math.floor((h-2)/3.79))
  const pitch=(h-2.45)/floors
  for(let j=0;j<4;j++){
    const side=j%2===1,width=side?d:w,depth=side?w:d
    const f=g.at(0,0,0,j*half).at(0,0,depth/2)
    const length=width-2*rim
    if(j===2)continue
    f.box(0,1.19,.055,length-.23,h-2.86,.174,model%3===0?carbon:glass,kind)
    for(let k=0;k<floors;k++){
      const y=1.23+pitch*k
      const full=(k+model)%4===0||inset&&k===floors-1
      f.box(0,y,.168,length+.13,full?1.157:.568,full?.817:.359,full?c:steel,kind)
      if(full){
        f.box(0,y+.917,.543,length,.169,.184,model%3===2?bronze:chalk,kind)
        if(!side&&h>17){
          f.box(0,y-.134,.442,length+.89,.43,1.448,carbon,kind)
          f.box(0,y+.262,1.17,length+.76,.291,.47,c,kind)
        }
      }
      const panes=length>6?4:2
      const pitchX=(length-1.92)/panes
      for(let m=0;m<panes;m++){
        if(sin(m*17.823+k*7.791+model+g.x*13.912+j*1.79)>.299&&pitchX>.37){
          litPane(f,(m+.5-panes/2)*pitchX,y+(full?1.3:.748),.411,pitchX-.169,1.097)
        }
      }
    }
    for(const s of sides){
      f.box((length/2-.47)*s,.791,.373,.792,h-1.615,.883,c,kind)
      if(!side&&length>7.36)f.box(s*length*.255,.921,.283,.261,h-2.239,.692,ceramic,kind)
    }
    if(model%3===1)f.box(-length*.228,1.303,.657,.639,h*.72,.574,bronze,kind)
    if(!side&&inset&&h>13.4){
      const a=f.at(-width*.313,h*.163,.848)
      const top=h*.876
      blade(a,[[0,0,0,.816,1.239],[0,top*.732,0,.903,1.5],[width*.17,top,0,.561,1.29]],steel,carbon)
      a.box(.19,1,.9,.32,top*.674,.24,bronze,kind)
    }
  }
  shell(g.at(0,h-.681),w+.613,1.24,d+.613,rim+.254,model%3?ivory:steel,steel)
  if(h>14){
    const hood=g.at(0,h-.798)
    shell(hood.at(.32,1.25),w*.817,1.847,d*.791,rim*.83,carbon,steel)
    if(inset){
      shell(hood.at(w*.053,3.09),w*.656,h*.137,d*.626,rim*.772,c,steel)
      hood.box(0,3.881,d*.327,w*.39,h*.083,.419,glass,kind)
    }
  }
  g.box(-w*.097,h+.51,0,w*.571,1.73,d*.642,ceramic,kind)
  g.box(w*.18,h+2.238,0,w*.127,.594,d*.427,carbon,kind)
  for(let j=0;j<3;j++){
    g.box(-w*.139,h+2.244,d*(j-1)*.139,w*.354,.143,d*.091,steel,kind)
  }
  g.box(0,h+.49,d*.478,w-2*rim,.48,.232,ivory,kind)
  if(model%2===0)mast(g.at(-w*.272,h+.264,-d*.235),h*.246+2.9)
}

// Tapered laminated steel, expressed as transverse sections. The upper and
// lower faces are independently closed at the end of each spar.
function blade(g:Build,stations:number[][],c:number,side:number){
  const at=(a:number[],i:number,j:number):Pt=>[a[0]+a[3]*i*.5,a[1],a[2]+a[4]*j*.5]
  for(let k=0;k<stations.length-1;k++){
    const a=stations[k],b=stations[k+1]
    for(const s of sides){
      g.quad(at(a,1,s),at(a,-1,s),at(b,-1,s),at(b,1,s),s>0?c:side,kind)
      g.quad(at(a,s,-1),at(a,s,1),at(b,s,1),at(b,s,-1),side,kind)
    }
  }
  for(const p of [stations[0],stations[stations.length-1]])g.quad(at(p,-1,-1),at(p,-1,1),at(p,1,1),at(p,1,-1),c,kind)
}

// The hill town repeats the academy's swept corners and dark glazed ridges.
// Sixteen radial bearings are shared between the soffit, gold drip and tiles.
// The longer sides bow towards the middle independently of the corner lift.
function pavilionRoof(g:Build,w:number,d:number,h:number,slate:number){
  const n=16
  const rim=(u:number,v:number,bend:number):Pt[]=>{
    const ring:Pt[]=[]
    for(let i=0;i<n;i++){
      const a=TAU*i/n,edge=max(abs(cos(a)),abs(sin(a)))
      const x=cos(a)/edge,z=sin(a)/edge
      const tip=(x*z)**2
      ring.push([x*w*u*.5,h*(v+bend*tip),z*d*u*.5])
    }
    return ring
  }
  const rims=[
    rim(.62,-.168,.018),rim(1,0,.326),rim(1.013,.078,.337),
    rim(.953,.141,.306),rim(.676,.341,.194),rim(.428,.633,.092),rim(.174,1,.027)
  ]
  const palette=[0x472f29,bronze,0x253442,slate,tint(slate,1.13),tint(slate,1.23)]
  for(let j=0;j<rims.length;j++){
    const l=rims[j],r=rims[j+1]
    for(let i=0;i<n;i++){
      const k=(i+1)%n
      if(r)g.quad(l[i],r[i],r[k],l[k],palette[j],kind)
      else g.tri(l[i],[0,h*1.036,0],l[k],slate,kind)
      if(i%4===2&&j>=3&&r){
        const u=l[i],v=r[i]
        const rib=j===3?bronze:0x596673
        g.rod([u[0],u[1]+.082,u[2]],[v[0],v[1]+.082,v[2]],w*.012,rib,kind,4)
      }
    }
  }
  g.box(0,h,.012,.311*w,.319,.416,bronze,kind)
}

function pavilion(g:Build,width:number,levels:number,teal=false){
  const tile=teal?0x1f504e:0x29394c
  const timber=teal?0x572e24:0x752f23
  let y=0
  for(let j=0;j<levels;j++){
    const f=g.at(0,y),w=width*(1-j*.073),d=w*(levels===1?.77:.898)
    const dx=w*.665,dz=d*.665,hh=(j===0?4.76:3.72)*(.836+w*.012)
    const roofHeight=j===levels-1?w*.273:w*.18
    f.box(0,0,0,dx,hh,dz,timber,kind)
    f.box(0,-.13,0,.768*w,.63,.749*d,0x392e2c,kind)
    f.box(0,hh-.68,0,.744*w,.52,.72*d,0x256060,kind)
    f.box(0,hh-.23,0,.82*w,.241,.791*d,bronze,kind)
    for(const side of [-1,0,1]){
      const a=f.at(0,0,0,side*half).at(0,.44,(side?dx:dz)/2+.058)
      const span=side?dz:dx
      a.box(0,.07,0,span-.085,hh-1.181,.181,0x253338,kind)
      const bays=side?3:4
      for(let k=0;k<bays;k++){
        const x=(k+.5-bays/2)*span/bays
        const glassHeight=hh-1.671
        if(!side||k===1)litPane(a,x,.216,.174,span/bays-.548,glassHeight,0xb6844a)
        else a.box(x,.187,.142,span/bays-.534,glassHeight,.114,0x99653e,kind)
      }
      a.box(0,.642,.26,span+.281,.181,.291,timber,kind)
      for(let k=0;k<=bays;k++)a.box((k/bays-.5)*span,-.039,.246,.32,hh-.573,.532,timber,kind)
    }
    pavilionRoof(f.at(0,hh),w,d,roofHeight,tile)
    y+=hh+roofHeight*.714
    if(j===levels-1)y+=roofHeight*.286
  }
  const post=g.at(0,y)
  post.post(0,0,0,.83,.671,bronze,8,kind,.514)
  if(levels>1){
    post.post(0,.648,0,.374,5.4,bronze,7,kind,.077)
    for(let i=0;i<4;i++)post.post(0,.927+i*.81,0,.733-i*.107,.27,0x4d4842,7,kind)
  }
}

// Two nested metal races and a ring of asymmetric vanes fill the empty bay
// under the science district's footbridge. Leave the gaps open to the sky.
function stationWheel(g:Build){
  const n=30
  const p=(j:number,r:number,z:number):Pt=>[r*sin(j*TAU/n),r*cos(j*TAU/n),z]
  for(const [r,d,c] of [[5.58,.473,carbon],[5.053,.276,bronze],[1.367,.32,steel]]){
    for(let i=0;i<n;i++){
      const a=p(i,r,.42),b=p(i+1,r,.42),q=p(i,r-d,.42),v=p(i+1,r-d,.42)
      g.quad(a,b,v,q,c,kind)
      g.quad(a,p(i,r,-.467),p(i+1,r,-.467),b,steel,kind)
      g.quad(q,v,p(i+1,r-d,-.467),p(i,r-d,-.467),carbon,kind)
    }
  }
  for(let j=0;j<10;j++){
    const k=3*j
    g.quad(p(k,1.21,0),p(k+2.3,4.89,.362),p(k+3.31,4.891,.21),p(k+1.13,1.21,-.33),j%2?ceramic:seafoam,kind)
    g.rod(p(k,1.27,.219),p(k+2.3,5.39,.362),.128,steel,kind,4)
  }
  for(const s of sides){
    beam(g,[s*5.164,1.764,.084],[s*7.728,4.399,-1.851],.578,.519,steel)
    beam(g,[s*3.453,-4.242,.294],[s*6.839,-7.109,-1.893],.668,.58,steel)
  }
  g.rod([0,0,-1.11],[0,0,.493],1.084,carbon,kind,8)
  litPane(g,0,-.584,.528,1.173,1.169,bronze)
}

// River traffic is moored behind the pilings. Both the gunwale and the
// woven canopy curve independently, so a low viewpoint sees through them.
function coveredBoat(g:Build){
  const hull=0x503e32,trim=0x9c6e3e,canopy=0x1f5048
  for(const side of sides){
    const rail=(i:number,top:boolean):Pt=>{
      const v=i/5
      return [6.92*v,-3.537+(top?1.243:0)+.692*v**4,side*(1.508-.976*v*v)*(top?1:.734)]
    }
    for(let j=-5;j<5;j++){
      const u=rail(j,true),v=rail(j+1,true)
      g.quad(rail(j,false),rail(j+1,false),v,u,hull,kind)
      beam(g,u,v,.139,.147,trim)
    }
    g.box(0,-2.114,1.115*side,7.943,.313,.344,hull,kind)
    for(const x of [-3.45,0,3.45])g.box(x,-2.249,side*1.106,.149,1.787,.145,trim,kind)
    g.box(6.76*side,-3,0,.197,1.43,1.14,hull,kind)
  }
  g.box(0,-2.736,0,9.32,.462,2.3,hull,kind)
  const arch=(x:number,i:number):Pt=>[x,-.719+1.182*sin(PI*i/8),1.408*cos(PI*i/8)]
  for(let i=0;i<8;i++){
    g.quad(arch(-3.96,i),arch(3.96,i),arch(3.96,i+1),arch(-3.96,i+1),canopy,kind)
    for(const x of [-3.941,-1.212,1.212,3.941])g.rod(arch(x,i),arch(x,i+1),.078,trim,kind,4)
  }
}

function landing(g:Build,length:number,width:number,deck:number,posts:number){
  g.box(0,deck-.736,0,length,.725,width,0x624c39,kind)
  for(const s of sides){
    const z=s*(width*.5-.412)
    g.box(0,deck-.734,z,length+.217,.237,.949,0x392d28,kind)
    for(let j=0;j<=posts;j++){
      const x=(length-1.025)*(j/posts-.5)
      g.post(x,-5.3,z,.286,deck+6.074,0x423730,6,kind)
      g.post(x,deck+.51,z,.329,.281,bronze,6,kind)
    }
  }
}

function canalFront(g:Build){
  // The quayside under the western terrace is an open arched retaining
  // wall. Recessed dark stone remains visible through the half-round vaults.
  const gray=0x73817f,seal=0x334848
  g.box(0,-5,.72,116.77,10.73,1.164,seal,kind)
  g.box(0,5.515,2.813,117.71,.547,4.49,gray,kind)
  g.box(0,5.863,3.86,118.282,.39,3.182,ceramic,kind)
  for(let j=-4;j<=4;j++){
    const f=g.at(j*12.83,0,4.396)
    const arch=(k:number,r:number,z:number):Pt=>[cos(k*PI/12)*r,-.186+sin(k*PI/12)*r,z]
    for(let i=0;i<12;i++){
      const a=arch(i,4.82,0),b=arch(i+1,4.82,0),q=arch(i,5.689,0),r=arch(i+1,5.689,0)
      const up=(p:Pt):Pt=>[p[0],5.84,-.019]
      f.quad(a,b,arch(i+1,4.82,-2.925),arch(i,4.82,-2.925),seal,kind)
      f.quad(a,b,r,q,i%3===0?0x8d968d:0xa6afa3,kind)
      f.quad(q,r,up(r),up(q),tint(gray,.87+.08*(i%2)),kind)
    }
    for(const s of sides){
      f.box(s*5.59,-5,-.911,1.54,4.849,2.142,gray,kind)
      f.box(5.966*s,-.206,-.637,.751,5.989,1.429,gray,kind)
    }
    const pier=f.at(-6.415,-4.6,.05)
    shell(pier,1.931,7.415,2.191,.421,gray)
    shell(pier.at(0,7.214),2.392,.632,2.862,.533,ceramic)
    pier.box(0,7.786,-.55,1.294,3.355,1.419,gray,kind)
    pier.box(0,10.917,-.27,1.693,.478,1.881,ceramic,kind)
    if(j%2!==0)litPane(f,-6.415,2.141,1.484,.927,.656,bronze)
  }
  for(const s of sides){
    const q=g.at(30.7*s,-.34,11.01)
    landing(q,32.161,12.11,0,6)
    pavilion(q.at(6.981*s,0,.181),13.124,1,s<0)
    const x=-8.687*s
    for(let i=0;i<12;i++)q.box(x,6.39-.545*(i+1),-7.34+i*.715,5.184,.577,.731,0x8d937e,kind)
    coveredBoat(q.at(-5.018*s,.34,9.319,s*.076))
  }
  const gate=g.at(0,6.12,3.514)
  pavilion(gate,17.243,2)
  for(const s of sides)gate.box(s*8.733,-.171,-.923,4.275,1.087,3.11,0x683d2f,kind)
}

function lockHouse(f:Build){
  // Recessed bronze gates with a separate strip of night glazing, facing
  // the open lake between the two stepped galleries at the research quay.
  const seal=0x304653,red=0x884c36
  for(const [x,w] of [[-8.721,11.14],[44.055,18.739],[-56.643,10.942]]){
    const gate=f.at(x,0,28.891)
    shell(gate.at(0,-6.9),w+2.947,12.918,6.08,1.186,steel)
    gate.box(0,-4.642,3.14,w,9.612,.544,seal,kind)
    for(let j=0;j<6;j++){
      const u=(j/6-.4167)*w
      gate.box(u,-4.23,3.543,w*.143,7.638,.472,red,kind)
      gate.box(u,3.243,3.578,w*.156,.651,.612,bronze,kind)
      if(j%2===0)litPane(gate,u,4.169,3.784,w*.121,.525,seafoam)
    }
    for(const s of sides){
      const xx=s*(w*.5+.34)
      gate.box(xx,-5.569,3.916,1.117,12.391,1.981,ceramic,kind)
      gate.box(xx,5.869,3.952,1.744,1.393,2.453,carbon,kind)
      gate.box(xx,-5.614,5.427,1.69,5.519,2.19,steel,kind)
      beam(gate,[xx,.037,6.18],[xx,4.842,4.485],.571,.837,ivory)
    }
    gate.box(0,5.18,3.73,w+3.772,.788,3.143,ivory,kind)
    gate.box(0,5.641,5.203,w+1.741,.337,.543,bronze,kind)
    for(let j=-2;j<=2;j++)gate.box(j*w*.18,5.972,4.97,.214,.973,.187,carbon,kind)
    gate.box(0,6.914,4.971,w,.166,.188,steel,kind)
  }
}

function surveyStation(g:Build,rng:RNG){
  const f=ridge(g,-13.5,383)
  const shore=f.at(0,0,14)
  lockHouse(shore)
  shell(shore.at(0,-9),135,14,55,9,0x59666b,0x85928c)
  shell(shore.at(0,3.5),139,2.86,57,9,ceramic,0xa8b5a2)
  shell(shore.at(0,6.36,-5),121,2.46,41,8,carbon,0x9eaa95)
  for(let j=-7;j<=7;j++){
    shore.box(7.39*j,-6,27.83,1.069,10.1,1.13,steel,kind)
    if(j%2===0)shore.box(7.39*j,3.14,28.57,3.51,.391,.328,bronze,kind)
  }
  // Two inset service galleries interrupt the long flood wall. Stair-stepped
  // aprons, steel braces and dark water intakes give the station a waterline.
  for(const [x,w]of [[-33.32,31.44],[17.741,24.778]]){
    const face=shore.at(x,0,27.6)
    shell(face.at(0,-6,1.629),w+3.626,5.561,7.94,1.06,steel)
    shell(face.at(0,-1.26,1.691),w+4.45,1.103,8.681,1.246,ivory)
    face.box(0,-.169,1.699,w,4.518,3.141,carbon,kind)
    face.box(0,4.182,1.696,w+1.03,1.138,3.928,ceramic,kind)
    face.box(0,4.473,3.712,w-.653,.386,.173,bronze,kind)
    for(let j=-3;j<=3;j++){
      const a=w*j/7
      face.box(a,1.326,3.31,w*.107,2.344,.246,glass,kind)
      face.box(a-w/14,-.173,3.331,.36,4.403,.643,ivory,kind)
      if(j%2===0)litPane(face,a,2.712,3.683,w*.093,.342,seafoam)
    }
    for(const j of sides){
      const a=j*(w/2+.477)
      face.box(a,-.21,2.722,1.18,6.522,3.851,steel,kind)
      beam(face,[a,-.19,5.15],[a,5.993,1.283],.692,.911,chalk)
    }
  }
  shore.box(0,6.346,27.509,112,.807,.351,steel,kind)
  shore.box(0,7.105,27.49,112,.151,.5,ivory,kind)
  for(let i=-5;i<=5;i++){
    const b=shore.at(10.725*i,6.32,26.39)
    b.box(0,0,0,.434,2.588,.387,steel,kind)
    b.box(.322,2.44,0,1.01,.181,.426,i%3===1?bronze:ceramic,kind)
  }
  // The main observatory is two unequal pylons linked by a glazed lookout.
  const core=f.at(-11,8.818,10,.067)
  stationWheel(core.at(0,36,8.79))
  for(const s of sides){
    const h=s<0?71:55
    const anchor=core.at(12*s)
    shell(anchor,12.8,h,18,2.3,steel)
    shell(anchor.at(0,2.4),13.7,h-6,18.75,2.612,glass)
    for(let j=1;j<h-4;j+=4.28){
      anchor.box(0,j,9.576,9.421,.473,.725,0x739e9e,kind)
      anchor.box(6.99*s,j,0,.418,.526,13.584,ceramic,kind)
      if(j>9&&j<h-7.313){
        for(let m=-1;m<=1;m++)if(cos(j*.91+s*1.44+m*1.61)>.036)
          litPane(anchor,m*2.62,j+1.416,9.663,2.355,1.16,0x396372)
      }
    }
    shell(anchor.at(0,h-4.86),14.337,5.14,19.53,2.98,ivory)
    const track=(y:number,dx:number)=>[s*dx,y,0]
    const sections=[
      [...track(0,22.761),6.416,22.387],[...track(17,19.095),4.61,22.387],
      [...track(h-13,18.062),4.683,21.1],[...track(h+7,14.92),3.286,17.991],
      [...track(h+13.48,13.21),1.179,10.528]
    ]
    blade(core,sections,chalk,0xb3c0bd)
    blade(core.at(0,0,9.8),[[s*6.498,0,0,3.3,2.49],[s*7.87,h-9.24,0,2.273,2.21],[s*10.91,h+2.014,0,.482,1.797]],chalk,steel)
    for(const z of [11.24,-11.24]){
      beam(core,[s*21.485,1,z],[s*17.63,17,z],.669,.643,bronze)
      beam(core,[s*17.63,17,z],[s*16.96,h-11,z-.52],.502,.563,bronze)
    }
    for(let j=0;j<4;j++)anchor.box(-s*1.387,h-4.12+j*.749,9.878,3.149,.359,.277,carbon,kind)
    mast(core.at(s*12,h-.14,0),s<0?18:9.44,true)
  }
  for(const [y,w,d]of [[21.884,52.43,23.87],[43.24,38.77,23.54]]){
    const t=core.at(0,y)
    shell(t,w,1.68,d,3.74,carbon)
    shell(t.at(0,1.65),w-2.101,4.059,d-2.05,2.665,glass)
    shell(t.at(0,5.646),w+.847,1.802,d+.921,4.138,chalk)
    for(const s of sides){
      for(let k=1;k<=6;k++)t.box(s*2.32*k,1.619,d/2-.913,.256,4.11,.638,ceramic,kind)
      for(let k=1;k<=6;k++)if((k+s)%3!==0)litPane(t,s*2.32*(k-.5),2.589,d/2-.746,1.994,1.248)
      t.box(s*w*.329,5.75,d/2+.562,w*.193,.37,.344,bronze,kind)
    }
    for(const s of sides)beam(t,[s*20.028,-5.98,8.784],[s*(w/2-3.871),.231,8.784],1.409,1.082,ceramic)
  }
  shell(core.at(0,-.212),62,9.034,28.91,5.258,ceramic)
  shell(core.at(0,3.974),64.258,3.196,30.35,5.769,glass)
  core.box(0,7.722,15.07,47.146,.527,1.989,bronze,kind)
  for(const [x,z,w,d,h,model]of [
    [36,9,21,19,27,1],[47,-18,15,14,46,3],[25,-31,12,12,36,2],
    [-71,-12,17,14,26,1],[-52,-24,19,15,37,5],[-23,-36,23,18,22,2]
  ]){
    const b=shore.at(x,0,z,.057*(model-2))
    shell(b.at(0,-9),w+4,17.84,d+4,3.074,steel)
    block(b.at(0,8.799),w,d,h,model)
  }
  for(const s of sides){
    for(const j of [0,1,2]){
      const pipe=shore.at((48.961+j*4.39)*s,8.774,3)
      pipe.post(0,0,0,1.839,11,ivory,10,kind)
      pipe.post(0,8.45,0,1.948,.861,bronze,10,kind)
      pipe.post(0,10.841,0,1.584,1.881,steel,10,kind)
    }
  }
  for(let i=0;i<40;i++){
    const x=(rng()-.5)*113.51
    if(abs(x)>4)pine(shore,[x,6.312,18.86+7.41*rng()],3.32+6.484*rng(),rng,i%5===0?1:0)
  }
}

// Integrated cable-stayed viaduct. The rails continue into the rock on both
// shores, with a small three-car shuttle crossing in front of the far peaks.
function crossing(g:Build){
  const f=ridge(g,54,354)
  const y=22.86
  for(const s of sides){
    const b=f.at(132*s,y-4.8,0)
    shell(b.at(s*1.376,-25.49),12.933,25.66,14.521,1.242,steel)
    b.box(0,0,0,12.717,11.101,14.86,steel,kind)
    b.box(-s*6.28,4.982,0,.645,4.782,8.517,carbon,kind)
    b.box(0,10.79,0,14.115,1.035,16.32,ivory,kind)
    for(let j=0;j<4;j++)b.box(-s*5.838+j*s*2.7,1.437,7.677,1.281,9.628,.941,ceramic,kind)
  }
  const deck=f.at(0,y)
  for(const [dy,depth,height,c]of [[-2.85,6.42,2.3,steel],[-1.329,9.1,1.458,ivory],[.041,8.82,.292,carbon]]){
    deck.box(0,dy,0,269.7,height,depth,c,kind)
  }
  for(const s of sides){
    deck.box(0,.285,s*4.081,264,.88,.301,ceramic,kind)
    deck.box(0,-1.106,s*4.586,264,.251,.184,bronze,kind)
    deck.box(0,.296,s*1.748,264,.325,.372,steel,kind)
  }
  for(let x=-126;x<128;x+=5.086){
    deck.box(x,-2.711,0,.519,1.634,7.78,carbon,kind)
    deck.box(x,-1.487,0,1.408,.641,9.39,ceramic,kind)
    litPane(deck,x,-1.298,4.958,.961,.312,0xecbe80)
  }
  for(const x of [-121,-89,-47,46,88,121]){
    const pier=f.at(x,0,0),main=x===-47||x===46
    const width=main?4.12:2.47
    shell(pier.at(0,-8),width*2.53,10.339,12.25,2.365,steel)
    shell(pier.at(0,1.756),width*2.753,1.735,12.855,2.494,ceramic)
    for(const s of sides){
      blade(pier,[[s*width*.727,3.447,0,width*.697,7.328],[s*width*.474,14.349,0,width*.611,5.268],[s*width*1.359,y-2.328,0,width*.933,8.516]],ivory,steel)
    }
    pier.box(0,y-4.109,0,width*3.127,1.941,7.999,steel,kind)
    if(main){
      const sign=x<0?-1:1
      const h=sign<0?44:32
      const u=deck.at(x,0,0)
      for(const s of sides){
        // Offset fins flare above the deck to frame the opening.
        const v=u.at(0,0,s*4.966)
        const pts=[[0,-2.735,-s*.841,4.349,2.211],[0,7.7,s*1.78,4.02,2.105],
          [sign*6.992,h-9.25,-s*2.112,2.779,1.77],[sign*7.671,h,-s*4.281,1.597,1.445]]
        blade(v,pts,chalk,ceramic)
        beam(v,[0,7.671,s*2.925],[sign*6.992,h-9.25,-s*1.175],.359,.472,bronze)
        v.box(0,5.928,s*1.602,4.107,1.769,2.389,steel,kind)
        for(let k=0;k<7;k++){
          const y0=h-13.419+1.439*k
          const segment=y0>h-9.25?2:1
          const to=(p:number[]):Pt=>[p[0],p[1],p[2]]
          const cable=between(to(pts[segment]),to(pts[segment+1]),
            (y0-pts[segment][1])/(pts[segment+1][1]-pts[segment][1]))
          for(const j of sides){
            const span=j*sign>0?5.734:5.162
            const end:Pt=[j*(13.455+k*span),.011,-s*.759]
            v.rod(cable,end,.115,0xc5cfca,kind,4)
            v.box(end[0],.094,end[2],1.127,1.33,.981,steel,kind)
            v.box(end[0],1.339,end[2],.972,.169,.904,bronze,kind)
          }
        }
      }
      u.box(sign*7.351,h-2.49,0,1.782,2.49,2.744,bronze,kind)
      u.post(sign*7.67,h,0,.278,.75,chalk,6,kind)
      litPane(u,sign*7.351,h-1.503,1.764,1.357,.646,bronze)
    }
  }
  for(let k=0;k<3;k++){
    const train=deck.at(4.29+k*10.76,.592,0)
    shell(train,10.133,2.858,3.488,.679,chalk)
    shell(train.at(0,.827),10.263,1.511,3.527,.694,glass)
    train.box(0,.558,0,9.81,.31,3.663,bronze,kind)
    train.box(0,2.819,0,6.431,.42,2.571,steel,kind)
    for(let j=-3;j<=3;j++)train.box(j*1.252,.847,1.784,.122,1.492,.119,ivory,kind)
    for(let j=-3;j<3;j++)litPane(train,(j+.5)*1.252,1.052,1.994,1.064,.942)
    if(k<2)train.box(5.37,.208,0,1.347,2.19,2.62,carbon,kind)
  }
}

// A smaller stepped town at the western pass. It recedes onto a wooded ridge
// so a turn around the lake never produces a uniformly built-up horizon.
function hillsideTown(g:Build,rng:RNG){
  const f=ridge(g,151,416)
  for(let j=0;j<3;j++){
    const front=j===0
    const row=f.at(j===2?-11:4,0,21-20*j,.034*j)
    const terrace=6+6*j
    shell(row.at(0,-8),142-12*j,8+terrace,29,6,0x607a78,0x547959)
    const count=front?9:j===1?7:6
    for(let i=0;i<count;i++){
      const x=(i-(count-1)/2)*(front?14.55:17.38)
      const b=row.at(x,terrace,-2.11+3.88*rng(),(rng()-.5)*.28)
      const h=(front?7:19)+rng()**1.35*(7+j*11)
      const w=8.91+3.371*rng(),d=8+4*rng()
      if(j===2&&i===3){
        shell(b,13.377,8.454,11.29,1.429,steel)
        shell(b.at(0,7.218),14.387,1.778,12.216,1.583,ivory)
        pavilion(b.at(0,8.933),17.83,6)
      }
      else if(front&&(i===2||i===6))pavilion(b,14.11,2,true)
      else block(b,w,d,h,i+j)
      if(i%3===1&&j<2){
        b.box(0,h+3.01,0,w+1.14,.812,d+1.56,steel,kind)
        for(const s of sides)beam(b,[s*w*.37,h+.491,d*.28],[s*w*.486,h+3.108,d*.28],.729,.702,ceramic)
      }
      const n=front?6:2
      for(let k=0;k<n;k++)pine(row,[x+9*(rng()-.5),terrace,9.084+rng()*3.09],4.18+rng()*8.7,rng,1)
    }
    if(front){
      canalFront(row.at(0,0,14.113))
      row.box(0,3.531,14.642,128,.526,.464,ceramic,kind)
      for(let i=-9;i<=9;i++)row.box(i*6.717,-6,14.713,1.97,12.221,.727,steel,kind)
    }
  }
}

export function skyline(city:City){
  const g=city.g.detail(4)
  for(let i=0;i<3;i++)terrain(g,i,random(10900+i))
  headlands(g)
  karst(g,random(80247))
  const footings=random(51784)
  for(const s of sides)cliff(ridge(g,54,354).at(145*s,0,1),34,27,32+7*footings(),1)
  // Mark just the new geometry emitted by the shared structural builders.
  // This keeps artist UV conventions out of Build.box / beam / post.
  const start=new Map<number,number>()
  for(const [k,b] of g.geo.batches)if(k>>16===4){
    start.set(k,b.count)
    // A circular shore can still intrude at the corners of the rectangular
    // swim area. Ease those four inlets outwards. All coincident rock, pine
    // and bank vertices use the same warp, including under the waterline.
    for(let i=0;i<b.count*3;i+=3){
      const x=abs(b.xyz[i])/265,z=abs(b.xyz[i+2])/238
      if(max(x,z)>=1.19)continue
      const edge=(x+z+hypot(x-z,.05))*.5
      const ratio=1+.129*(1-smooth(.914,1.19,edge))
      b.xyz[i]*=ratio;b.xyz[i+2]*=ratio
    }
  }
  surveyStation(g,random(42901))
  crossing(g)
  hillsideTown(g,random(7104))
  for(const [k,b] of g.geo.batches)if(k>>16===4){
    for(let i=start.get(k)??0;i<b.count;i++)if(b.uv[i*2]>-4)b.uv[i*2]=-7
  }
}
