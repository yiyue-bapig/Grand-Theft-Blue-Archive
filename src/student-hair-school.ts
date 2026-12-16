import type {Batch} from './geometry'
import {patch,sweep,piping,gaussian as bell,type Knot} from './streetlife-curves'
import {shapedFringe,yarn,alignHairFaces,reverseSweepNormals} from './student-hair-fringe'
import {PI,TAU,sin,cos,abs,min,mix,smooth,tint,blend,type Pt} from './math'
import {jewel,ornamentPin,type SchoolStyle} from './student-cloth-style'

const sides=[-1,1]
const almond=0xfde1c4,peach=0xe9a499
const gilt=0xeeb96d
const palette=[
  [
    {hair:almond,low:0xcc927c,line:0x955944,silk:0xffefd6},
    {hair:0xf7c7a1,low:0xc77f6d,line:0x984e4e,silk:0xffe0c0},
    {hair:0xf3d198,low:0xb67958,line:0x955439,silk:0xffebc4},
    {hair:0xeab6a3,low:0xb27871,line:0x8b5356,silk:0xffddc8}
  ],[
    {hair:peach,low:0xb27065,line:0x914c4b,silk:0xfec4bb},
    {hair:0xd98278,low:0x99535a,line:0x7b3853,silk:0xffbfa6},
    {hair:0xf6b095,low:0xbf7664,line:0x9d5847,silk:0xffd3b2},
    {hair:0xcb8896,low:0x94545f,line:0x773349,silk:0xffbcc4}
  ]
]
type Dye=typeof palette[number][number]

// The double-sided material turns the normal towards the eye in the
// fragment shader. Shadow bias is evaluated earlier, at the vertex. Give
// the separated pieces a common outward normal field there so the shadow
// doesn't jump across adjacent facets of the same lock.
function combNormals(b:Batch,first:number){
  const n=b.normal,p=b.xyz
  for(let i=3*first;i<3*b.count;i+=3){
    const x=p[i]/.154,y=(p[i+1]-1.395)/.174,z=(p[i+2]+.008)/.169
    const d=127/Math.hypot(x,y,z)
    const dot=(n[i]*x+n[i+1]*y+n[i+2]*z)*d/(127*127)
    const w=.63-.241*min(1,abs(dot)),s=dot<0?w-1:1-w
    const nx=n[i]*s+x*d*w,ny=n[i+1]*s+y*d*w,nz=n[i+2]*s+z*d*w
    const k=127/Math.hypot(nx,ny,nz)
    n[i]=Math.round(nx*k);n[i+1]=Math.round(ny*k);n[i+2]=Math.round(nz*k)
  }
}

// The foundation recedes above the eyebrows. The lower silhouette is
// defined by the separate fringe panels, including the spaces between them.
function crown(b:Batch,role:number,p:Dye){
  const y0=1.395,top=role?1.5707747:1.5706401
  const shell=(phi:number,t:number,d=0):Pt=>{
    const c=cos(phi),s=sin(phi)
    const side=smooth(.22,.67,c),back=smooth(.045,.803,-c)
    const overEar=.0046*bell((c-.131)/.246)-.0021*bell((c+.186)/.206)
    const base=(role?mix(1.352,1.342,side)-.084*back:mix(1.351,1.336,side)-.08*back)+overEar
    const hem=mix(base,1.422,smooth(.29,.609,c))
    const a=.006+Math.acos((hem-y0)/.172)*t
    const edge=smooth(.72,1,t),arc=sin(a)
    const drift=.012*arc*sin(.9*PI*t)*(1-side)
    const angle=phi+.065*sin(a*1.24)*s+drift
    const tuck=edge*back
    const scalp=.152+(role?-.004:.002)+.00081*cos(12*angle+a*2.32)*arc-.0036*edge-.013*tuck+d
    const x=scalp*arc*sin(angle)-.011*cos(a)**4
    const y=y0+(.172+d)*cos(a)+(top-1.567)*Math.max(0,cos(a))**6
    const z=-.008+arc*cos(angle)*(.158+.006*side+.0017*sin(8*angle)*arc-.023*tuck+d)
    return [x,y,z]
  }
  const scalpTint=(phi:number,t:number)=>{
    const side=smooth(.22,.67,cos(phi)),edge=smooth(.72,1,t)
    const shade=side*smooth(.09,.43,t)
    const dark=.105+.354*edge+.234*shade+.035*sin(11*phi+t*PI)
    return blend(p.hair,p.low,min(.91,dark))
  }
  const start=b.count
  let rim=0
  patch(b,68,33,p.hair,16,(u,t)=>{
    if(!t)rim++
    const phi=-u*TAU
    const [x,y,z]=shell(phi,t)
    return [x,y,z,scalpTint(phi,t),u*3.86+.069*sin(t*PI),.613+(1.459-y)*3.18+.041*sin(phi*3.07)]
  },true)
  const pole=b.point(-.011,top,-.008,0,1,0,p.hair,16,0,.25)
  for(let i=0;i<rim-1;i++)b.face(start+i+1,start+i,pole)
  // The fan sections follow the same scalp as the smooth foundation,
  // starting at a low centre parting and ending under the seam of the cap.
  for(const s of sides){
    for(let i=0;i<7;i++){
      patch(b,8,22,p.hair,16,(u,t)=>{
        const q=(i+1.07*u-.035)/7,r=sin(PI*t)
        const emerge=smooth(0,.084,t)
        const phi=s*(PI-1.319*t+.014*emerge*sin(s*4.2+3.31*q))
        const nape=.163*smooth(.62,1,q)
        const path=mix(.061+.911*q,(role?.562:.553)+.17*q,t)-r*(.119-.028*q-nape)
        const lift=-.0009+emerge*(.00136+.0027*sin(PI*u)**.87*(.69+.31*r))
        const [x,y,z]=shell(phi,path,lift)
        const shade=.033+.115*q+.145*abs(2*u-1)**5+.136*smooth(.74,1,t)+.119*smooth(.86,1,q)+.069*(1-emerge)
        const base=blend(p.hair,p.low,shade)
        const lit=blend(base,p.silk,.154*bell((u-.226)/.221))
        return [x,y,z,blend(scalpTint(phi,path),lit,smooth(.029,.176,t)),.24+q*.557,
          .617+(1.45-y)*3.78+.054*sin(t*PI+q*4.31)]
      })
    }
    for(let i=0;i<4;i++){
      patch(b,9,17,p.hair,16,(u,t)=>{
        const q=(i+u)/4
        const phi=s*mix(.825+.283*q,1.963,t)
        const path=mix(.126+.869*q,(role?.55:.57)+.155*q,t)+.034*sin(t*PI)
        const lift=.0034*sin(PI*u)**.89*sin(PI*t)**.63
        const [x,y,z]=shell(phi,path,lift-.00074)
        const shadow=.061+.224*q+.184*abs(2*u-1)**5+.234*smooth(.76,1,t)
        return [x,y,z,blend(p.hair,p.low,shadow),.24+q*.352,.617+(1.45-y)*3.78+.041*sin(t*PI+q*2.51)]
      })
    }
    // A few small tapered sections break up the edge behind the ear.
    // Their roots lie underneath the fan, and the ends curl into the nape.
    for(let i=0;i<5;i++){
      const mid=1.754+i*.267+.032*sin(s*3.7+i)
      const length=.004+.005*sin(i*1.63+.49)**2
      patch(b,7,12,p.hair,16,(u,t)=>{
        const k=2*u-1
        const angle=s*(mid+.081*(1-t)**2+.049*sin(4.6*t)+k*(.157-.151*t**2))
        const at=.831+.169*t
        const rise=.0041*(1-k*k)*sin(PI*t*.83)-.0018*(1-t)**3
        const [x,y,z]=shell(angle,at,rise)
        const fade=t**4
        const down=.164+.165*k*k+.266*t
        return [x-s*.006*fade,y-length*fade,z+.007*fade,
          blend(p.hair,p.low,down),.071*i+.064*u,.613+(1.458-y)*3.36]
      })
    }
  }
}

// The same UV phase on different locks keeps the satin highlight continuous.
function lock(b:Batch,p:Dye,line:Knot[],normal:Pt,key:number,n=20,m=9,shade=.035){
  const base=blend(p.hair,p.low,shade)
  const first=b.count
  sweep(b,line,base,16,m,n,normal,(s,c,t,x,y,z)=>{
    const dye=yarn(base,p.low,p.silk,key,s,c,t)
    return [x,y,z,dye,key*.083+s*.054,.613+(1.461-y)*3.28+.033*s+.014*sin(key)]
  })
  reverseSweepNormals(b,first)
}

// Ellipsoidal cloth caps are seated in a narrow gathered frill. The blue
// variant has a gold rolled lip and curling porcelain-white wavework.
function cover(b:Batch,s:number,role:number,style:SchoolStyle){
  const y0=role?1.449:1.431,z0=role?-.052:-.062
  const cx=role?.165:.17,rx=role?.046:.036,ry=role?.049:.054,rz=role?.048:.042
  const base=style.bun
  const seam=role?gilt:blend(0xffedca,style.trim,style.cut?.29:0)
  const dome=(a:number,t:number,r=0):Pt=>[s*(cx+(rx+r)*cos(a)*cos(t)),y0+(ry+r)*sin(t),z0+(rz+r)*sin(a)*cos(t)]
  patch(b,40,26,base,role?19:17,(u,v)=>{
    const a=s*u*TAU,t=(.5-v)*(PI-.012),h=sin(t)
    const baseTone=blend(base,role?0x427daf:0xe0c9ac,.77*(1-smooth(-.837,-.236,h)))
    return [...dome(a,t),blend(baseTone,0xffffff,.135*bell((h-.565)/.246))]
  },true)
  patch(b,78,12,seam,role?3:17,(u,v)=>{
    const a=s*u*TAU,k=v*TAU,ruffle=cos((role?12:14)*a)
    const d=(role?.0034:.0054)*ruffle+(role?.0046:.0069)*sin(k)
    const y=ry+.0027+d,z=rz+.0018+d
    return [s*(cx-.018+.0061*cos(k)+.002*ruffle),y0+y*sin(a),z0+z*cos(a),
      tint(seam,.873+.112*cos(k)+.081*ruffle)]
  },true)
  const ring:Pt[]=[]
  for(let i=0;i<=30;i++){
    const a=TAU*i/30
    ring.push([s*(cx-.013),y0+.956*ry*sin(a),z0+.956*rz*cos(a)])
  }
  const rimStart=b.count
  piping(b,ring,.0025,role?0xffdd92:0xe7c9a4,role?3:17,34)
  reverseSweepNormals(b,rimStart)
  if(style.cut){
    const yaw=s*.712
    ornamentPin(b,dome(.873,.028,.0008),yaw,s*.23,.023,style)
    const cord:Pt[]=[]
    for(let i=0;i<=10;i++)cord.push(dome(.83+.79*i/10,-.49+.41*i/10,.001))
    piping(b,cord,.00156,gilt,3,14,.58)
    jewel(b,cord[0],.0043,style.light)
  }
  if(!role){
    // A warm ivory seam is worked into the cloth, just inside the frill.
    const seamStart=b.count
    const arc:Pt[]=[]
    for(let j=0;j<=48;j++){
      const a=TAU*j/48
      arc.push([s*(cx+.0031+.00073*sin(14*a)),y0+ry*sin(a),z0+rz*cos(a)])
    }
    piping(b,arc,.00143,blend(base,0xc59276,.379),17,50)
    reverseSweepNormals(b,seamStart)
    return
  }
  // Latitude-longitude paths keep the motifs on the rounded bun rather
  // than on a flat stamp in front of it.
  const waveStart=b.count
  const curl=(x:number,y:number,scale:number,flip:number)=>{
    const pts:Pt[]=[]
    for(let i=0;i<=21;i++){
      const q=i/21,a=-1.93+q*TAU*1.115,r=.054+.39*q
      pts.push(dome(x+flip*scale*r*cos(a),y+scale*r*sin(a),.0003))
    }
    piping(b,pts,.00237,0xd7edf2,19,25,.91)
  }
  curl(.198,.461,.862,-1)
  curl(1.103,.04,1,1)
  curl(-.746,.053,.903,1)
  curl(.252,-.583,.886,-1)
  const crest:Pt[]=[]
  for(let i=0;i<=19;i++){
    const a=-1.76+3.68*i/19
    crest.push(dome(a,-.213+.139*cos(3.655*a)-.071*sin(6.988*a),.0004))
  }
  piping(b,crest,.00229,0xdcf1f7,19,28)
  reverseSweepNormals(b,waveStart)
}

function almondBob(b:Batch,p:Dye,cut:number){
  for(const s of sides){
    const xs=(v:number)=>s*v
    const edge=.007*s+[.025,.013,.028,.016][cut]
    const end=[.088,.112,.1,.104][cut]+s*[.002,.003,-.005,.006][cut]
    const kick=[.002,.009,.014,-.002][cut]
    lock(b,p,[
      [xs(.049),1.535,.017,.009,.003],[xs(.099),1.488,.063,.027,.008],
      [xs(.134),1.41,.078,.033,.011],[xs(.133),1.321,.062,.028,.011],
      [xs(.13+kick*.32),1.267,.074,.025,.009],[xs(.118+kick),1.238+edge*.51,.082,.023,.007],
      [xs(end+.015),1.223+edge*.67,.078,.013,.0037],
      [xs(end),1.218+edge*.71,.075,.0004,.00021]
    ],[s*.54,.409,.805],s*4.7,28,12)
    lock(b,p,[
      [xs(.126),1.465,.063,.011,.006],[xs(.149),1.392,.047,.019,.01],
      [xs(.151+kick*.25),1.296,.044,.017,.008],[xs(.139+kick),1.243+edge*.22,.079,.009,.006],
      [xs(.122+kick),1.224+edge*.48,.081,.00063,.00042]
    ],[s*.85,.009,.504],s*7.61,20,10,.164)
    lock(b,p,[
      [xs(.135),1.443,.077,.005,.004],[xs(.146),1.371,.063,.006,.004],
      [xs(.146+kick*.51),1.286,.076,.005,.003],[xs(.131+kick),1.233+edge*.49,.084,.003,.0018],
      [xs(.117+kick),1.216+edge*.68,.085,.00038,.00023]
    ],[s*.33,.1,.859],3.41*s,17,7,.054)
    lock(b,p,[
      [xs(.121),1.424,.105,.001,.0007],[xs(.117),1.36,.084,.0058,.0023],
      [xs(.114+kick*.17),1.292,.086,.0047,.0028],
      [xs(end+.012),1.244+edge*.28,.089,.0026,.0016],
      [xs(end-.006),1.229+edge*.36,.082,.00026,.00016]
    ],[s*.32,.09,.92],5.72*s,16,7,.009)
  }
}

function peachTemples(b:Batch,p:Dye,cut:number){
  for(const s of sides){
    const curl=[.003,.016,-.002,.011][cut]
    lock(b,p,[
      [s*.102,1.456,.076,.009,.005],[s*.131,1.408,.072,.016,.009],
      [s*.132,1.361,.061,.013,.008],[s*.127,1.338,.057,.008,.005],
      [s*(.119+curl*.41),1.316-curl,.058,.00045,.00037]
    ],[s*.796,.013,.61],3.76*s,15,9,.226)
    lock(b,p,[
      [s*.128,1.403,.078,.0014,.0008],[s*.137,1.367,.063,.005,.003],
      [s*.134,1.334,.057,.0036,.0019],[s*(.124+curl),1.303-curl,.062,.00032,.00022]
    ],[s*.71,0,.705],7.12*s,13,7,.052)
  }
}

function flicks(b:Batch,p:Dye,style:SchoolStyle){
  for(const s of sides){
    const y=1.239+.013*s+[0,-.017,.009,-.012][style.cut]
    lock(b,p,[
      [.144*s,1.421,-.064,.013,.01],[.158*s,1.385,-.072,.012,.009],
      [.184*s,1.319,-.073,.013,.008],[.189*s,y+.029,-.044,.012,.008],
      [.177*s,y+.007,-.025,.007,.004],[.158*s,y,-.018,.0009,.00051]
    ],[s*.239,.14,.93],5.64*s,20,8,.39)
    lock(b,p,[
      [.153*s,1.401,-.054,.003,.002],[.166*s,1.367,-.059,.005,.0027],
      [.193*s,1.302,-.061,.004,.0024],[.191*s,y+.02,-.034,.0026,.0019],
      [.182*s,y+.008,-.026,.00048,.00021]
    ],[s*.421,.17,.841],4.21*s,14,6,.17)
    if(style.cut){
      // A separate dangling bead is skinned with the small curl beneath
      // the bun. All three contact points use the same braid joint pair.
      const a:Pt=[.176*s,1.389,-.045],bail:Pt=[.182*s,1.367,-.028]
      const end:Pt=[.184*s,1.332+.005*s,-.018]
      piping(b,[a,bail,end],.00143,gilt,3,10)
      jewel(b,bail,.0058,style.light)
      jewel(b,end,.0073,style.trim)
      jewel(b,[end[0],end[1]-.008,end[2]],.0039,gilt,3)
    }
  }
}

function plaits(b:Batch,p:Dye,style:SchoolStyle){
  for(const s of sides){
    // Three continuous strands follow the same figure-eight crossing.
    // Each offset in phase passes alternately in front of and behind its
    // neighbour. Both ends taper under the frill and the jade tie.
    const {cut}=style
    const length=[.196,.18,.22,.203][cut]+.0038*s
    const swing=[.006,.022,-.001,.012][cut]
    const centre=(t:number):Pt=>[s*(.145-.017*t+swing*sin(t*PI)),1.432-length*t,
      -.058-.014*sin(t*PI)+(.01+.003*s)*t]
    const guide:Knot[]=[]
    for(let j=0;j<=7;j++){
      const t=j/7
      guide.push([...centre(t),.0149,.0132])
    }
    lock(b,p,guide,[0,0,1],s,16,7,.54)
    for(let j=0;j<3;j++){
      const path:Knot[]=[]
      for(let k=0;k<=32;k++){
        const t=k/32,a=TAU*(t*(1.935+.112*cut)+.017*sin(4.17*t)+j/3),[x,y,z]=centre(t)
        const q=.454+.546*smooth(0,.128,t)*(1-smooth(.887,1,t))
        const size=.0099+.0034*sin(t*PI)+.0009*cos(2*a)
        path.push([x+s*.0143*q*sin(a),y,z+.0104*q*sin(2*a),size,.818*size])
      }
      lock(b,p,path,[s*.44,.04,.898],.31+j,62,10,.07+.048*j)
    }
    const [x,y,z]=centre(1)
    const tie=cut?style.trim:0x45bfae
    patch(b,24,8,tie,19,(u,v)=>{
      const a=-TAU*u,h=TAU*v,r=.0164+.0027*cos(h)
      return [x+r*cos(a),y+.0048*sin(h),z+r*.926*sin(a),tint(tie,.849+.169*cos(h))]
    },true)
    if(cut){
      jewel(b,[x+s*.009,y,z+.013],.0058,style.light)
      const pts:Pt[]=[[x+s*.014,y,z+.007],[x+s*.022,y-.019,z+.014],[x+s*.024,y-.034,z+.023]]
      piping(b,pts,.00183,tie,17,10)
      jewel(b,pts[2],.0058,gilt,3)
    }
    lock(b,p,[
      [x,y+.003,z,.0117,.009],[x,y-.012,z,.017,.0124],
      [x+.002*s,y-.031,z+.004,.016,.012],[x+.005*s,y-.049,z+.009,.0072,.006],
      [x-.002*s,y-.056,z+.014,.00068,.00053]
    ],[s*.233,.04,.96],5.3,16,9,.119)
    lock(b,p,[
      [x-.005*s,y-.003,z+.004,.005,.004],[x-.009*s,y-.021,z+.009,.007,.0047],
      [x-.011*s,y-.042,z+.008,.003,.002],[x-.006*s,y-.05,z+.007,.0007,.00036]
    ],[s*.24,.17,.94],1.7,11,7,.105)
    lock(b,p,[
      [x+s*.008,y-.004,z+.004,.0018,.001],[x+s*.018,y-.026,z+.004,.004,.0025],
      [x+s*.015,y-.047,z+.009,.0026,.0019],[x+s*.004,y-.059,z+.017,.00031,.0002]
    ],[s*.38,.11,.9],s+4.1,12,6,.013)
  }
}

export function schoolHair(b:Batch,role:number,bind:(n:number)=>void,style:SchoolStyle){
  const p=palette[role][style.cut]
  const first=b.count,start=b.indexCount
  crown(b,role,p)
  shapedFringe(b,role,p,style.cut)
  combNormals(b,first)
  if(role===0)almondBob(b,p,style.cut)
  else peachTemples(b,p,style.cut)
  for(const side of sides)cover(b,side,role,style)
  bind(2)
  if(role===1)plaits(b,p,style)
  else flicks(b,p,style)
  bind(3)
  alignHairFaces(b,start)
}
