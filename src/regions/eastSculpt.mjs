// Offline model source. Rebuild with node src/regions/eastSculpt.mjs.
// This file is not imported by the game. Every positive and negative cut is
// made in the same distance field, including the face, teeth, claws and mane.
import { surfaceNet } from 'three/addons/libs/surfaceNet.js'
import { writeFileSync } from 'node:fs'
import { simplify } from './eastSimplify.mjs'

const {PI,cos,sin,sqrt,abs,min,max,atan2,floor,ceil,hypot}=Math,T=2*PI
const step=Number(process.argv[2]||.0135),target=Number(process.argv[3]||38600)
const start=[-1.355,-.17,-1.496]
const dims=[2.71,3.632,3.059].map(v=>ceil(v/step))
const [nx,ny,nz]=dims,row=nx*ny
const field=new Float32Array(row*nz).fill(2)
const clamp=(v,l=0,h=1)=>min(h,max(l,v))
const mix=(x,y,t)=>x+(y-x)*t
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a]
const unit=v=>{const L=1/(hypot(...v)||.00001);return v.map(x=>x*L)}
const add=(a,b,t=1)=>a.map((x,i)=>x+b[i]*t)
function blend(a,b,s){
  const x=max(0,s-abs(a-b))
  return min(a,b)-x*x/(4*s)
}
function stamp(center,radius,s,evalSDF,cut=false){
  const lo=center.map((x,i)=>max(0,floor((x-start[i]-radius[i]-s-.045)/step)))
  const hi=center.map((x,i)=>min(dims[i],ceil((x-start[i]+radius[i]+s+.045)/step)+1))
  const [cx,cy,cz]=center
  for(let k=lo[2];k<hi[2];k++){
    const z=start[2]+step*k-cz
    for(let j=lo[1];j<hi[1];j++){
      const y=start[1]+step*j-cy,idx=k*row+j*nx
      for(let i=lo[0];i<hi[0];i++){
        const b=evalSDF(start[0]+step*i-cx,y,z)
        const old=field[idx+i]
        field[idx+i]=cut?-blend(-old,b,s):blend(old,b,s)
      }
    }
  }
}
function mass(c,r,s=.078,cut=false,bank=0,pitch=0){
  const [a,b,d]=r,cb=cos(bank),sb=sin(bank),cp=cos(pitch),sp=sin(pitch)
  const rx=abs(cb*a)+abs(sb*b),ry=abs(sb*a)+abs(cb*b)
  stamp(c,[rx,abs(cp*ry)+abs(sp*d),abs(sp*ry)+abs(cp*d)],s,(x,y,z)=>{
    const t=y*cp+z*sp
    const p=(x*cb+t*sb)/a,q=(t*cb-x*sb)/b,w=(z*cp-y*sp)/d
    const k=sqrt(p*p+q*q+w*w)
    return k<.01?-min(...r):k*(k-1)/sqrt(p*p/a/a+q*q/b/b+w*w/d/d)
  },cut)
}
function sweep(c,d,s,cut){
  const a=d[0]-c[0],b=d[1]-c[1],e=d[2]-c[2],r=c[3],dr=d[3]-r
  const l2=a*a+b*b+e*e||.001
  const m=[a/2,b/2,e/2],z0=m.map((v,i)=>c[i]+v)
  stamp(z0,m.map(v=>abs(v)+max(r,d[3])),s,(x,y,z)=>{
    const t=clamp(.5+(a*x+b*y+z*e)/l2),p=x-a*(t-.5),q=y-b*(t-.5),w=z-e*(t-.5)
    return sqrt(p*p+q*q+w*w)-r-t*dr
  },cut)
}
function stroke(path,s=.04,cut=false,sub=3){
  let prev=path[0]
  for(let j=1;j<path.length;j++){
    const p=path[max(0,j-2)],q=path[j-1],r=path[j],t=path[min(path.length-1,j+1)]
    for(let k=1;k<=sub;k++){
      const u=k/sub
      const v=q.map((x,i)=>x+.5*u*((r[i]-p[i])+u*((2*p[i]-5*x+4*r[i]-t[i])+u*(3*(x-r[i])+t[i]-p[i]))))
      sweep(prev,v,s,cut);prev=v
    }
  }
}
const gouge=(path,s=.009)=>stroke(path,s,true)
const mirror=(s,path)=>path.map(([x,y,z,r])=>[x*s,y,z,r])

// A curl is a shell with a spiralling incised channel. Its convex core grows
// straight out of the stone and tapers off into the neighbouring locks.
function curl(c,normal,diam,depth,hand=1,phase=0,aspect=1){
  const n=unit(normal),u=unit(cross(abs(n[1])<.96?[0,1,0]:[0,0,1],n)),v=cross(n,u)
  stamp(c,[diam*1.33,diam*1.29,diam*1.33],.037,(x,y,z)=>{
    const a=(u[0]*x+u[1]*y+u[2]*z)/diam,b=(v[0]*x+v[1]*y+v[2]*z)/(diam*aspect)
    const t=(n[0]*x+n[1]*y+n[2]*z)/depth
    const ang=atan2(b,a)*hand+phase
    const rho=sqrt(a*a+b*b)*(1+.035*sin(ang*3))
    const r=clamp((rho-.03)*7)*clamp((1.045-rho)*3.9)
    const flute=(.5+.5*cos(ang+rho*9.9))**1.78
    const front=sqrt(max(0,1-rho*rho))+.084*(1-rho)-r*(.462*flute+.086*cos(ang+rho*9.9+.71))
    return max((rho-1)*diam,(-t-.624+rho*rho*.564)*depth,(t-front)*depth*.761)
  })
}

console.time('carving')
// Haunches, arched belly and scapulae. The paired front legs deliberately
// take different loads. The positive-X foot bears on the openwork ball.
mass([0,.699,-.456],[.744,.751,.695],.189)
mass([0,1.131,-.104],[.648,.933,.669],.196,false,0,.356)
mass([0,1.497,.058],[.707,.618,.608],.128)
for(const s of [-1,1]){
  mass([.571*s,.554,-.568],[.468,.604,.565],.129,false,-s*.107,.276)
  mass([.638*s,.316,-.766],[.388,.337,.458],.087)
  mass([.661*s,.206,-.249],[.337,.234,.433],.069)
  mass([s*.586,1.237,.191],[.326,.541,.382],.103,false,-s*.267)
  for(let i=-1;i<=1;i++)mass([s*(.703+i*.163),.113,.008],[.124,.152,.207-i*.018],.036)
  const arm=s>0?[[.585,1.294,.18,.347],[.712,1.061,.359,.249],[.641,.959,.609,.233],
    [.572,.866,.782,.176]]:[[.559,1.33,.241,.345],[.628,.989,.369,.257],
    [.587,.737,.512,.191],[.572,.413,.636,.203],[.57,.24,.811,.213]]
  stroke(mirror(s,arm),.048,false,3)
  const h=s>0?.678:0
  mass([s*.578,.188+h,.796],[.331,.211,.293],.068)
  // Toe fan, knuckles and channels between the pads.
  for(let i=0;i<4;i++){
    const j=i-1.5,x=(.574+j*.148)*s,z=1.044-.043*j*j
    const y=.139+h-.02*j*j
    mass([x,y,z],[.109,.154,.19],.023,false,-s*j*.123,.206)
    mass([x+s*.01*j,y-.043,z+.106],[.072,.097,.127],.019)
    gouge([[x-.05,y+.089,z+.139,.013],[x,y+.103,z+.162,.014],[x+.053,y+.077,z+.139,.01]],.006)
    if(i>0)gouge([[x-s*.073,y+.152,z-.054,.011],[x-s*.073,y+.111,z+.078,.012],
      [x-s*.073,y+.023,z+.158,.011]],.007)
  }
  const y=h+.261
  stroke(mirror(s,[[.326,y,.819,.048],[.387,y+.048,.932,.047],[.576,y+.076,.98,.045],
    [.759,y+.054,.926,.048],[.839,y-.01,.791,.045]]),.021)
  // Feather-shaped locks curling away from the elbow.
  curl([s*.918,1.156,.212],[s*.954,.087,.296],.182,.157,s,.5,1.21)
  curl([s*1.002,.561,-.615],[s*.972,.016,.232],.216,.093,s,.1,1.11)
  for(let row=0;row<3;row++){
    const j=row*.064
    stroke(mirror(s,[[.724,1.234,.377,.065],[.794,1.121,.251-j,.076],
      [.849,1.043,.106-j,.062],[.863,.886,.011-j,.038],[.841,.765,.041-j,.008]]),.023)
  }
  stroke(mirror(s,[[.863,.783,-.827,.087],[.915,.844,-.661,.088],
    [.969,.774,-.386,.089],[.929,.548,-.237,.06],[.855,.349,-.239,.024]]),.04)
  gouge(mirror(s,[[.925,.451,-.198,.027],[.936,.525,-.273,.026],
    [.96,.698,-.401,.022],[.931,.748,-.535,.011]]))
}

// A raised, folded tail plume, curved around the posterior rather than
// projecting into the camera corridor behind the plinth.
stroke([[.198,.435,-.983,.161],[-.245,.317,-1.073,.144],[-.561,.414,-1.064,.143],
  [-.61,.721,-1.057,.128],[-.426,.913,-1.022,.131],[-.073,.966,-.99,.156],
  [.232,1.068,-.918,.187],[.362,1.25,-.859,.17]],.06)
for(let i=-2;i<=2;i++){
  const j=i*.097
  stroke([[.021,1.006,-1.065,.076],[.228+j,1.162,-1.028,.089],
    [.304+j,1.379,-.935-.036*i,.086],[.177+j*1.12,1.556,-.962,.056],
    [.055+j,1.626,-.934,.014]],.018)
}
curl([-.433,.643,-1.131],[-.082,.042,-1],.192,.125,-1)

// Crescents of the mane follow the neck and crown. Every spiral is oriented
// in the tangent plane of the head, with the rear rings interlocking.
mass([0,2.142,-.153],[.958,.931,.829],.128)
for(const [el,j0,count,rad]of [[-.686,.943,9,.232],[-.22,.959,10,.254],
  [.259,1.071,9,.276],[.749,.598,9,.262],[1.193,.016,5,.233]]){
  for(let j=0;j<count;j++){
    const a=count===5?j*T/count:mix(j0,T-j0,j/(count-1))
    const n=[sin(a)*cos(el),sin(el),cos(a)*cos(el)]
    const c=[n[0]*.899,2.139+n[1]*.887,n[2]*.787-.142]
    curl(c,n,rad*(1+.05*sin(j*2.3)),rad*.821,j<count/2?-1:1,2.133*j,.965)
  }
}
curl([0,3.006,-.157],[0,1,0],.261,.197,-1)
// The tapering V of the breast is carved into three lappets on either side.
for(const s of [-1,1])for(let j=0;j<3;j++){
  const x=.107+j*.124
  stroke(mirror(s,[[x,1.397,.617,.104],[x-.031,1.239,.604-j*.018,.082],
    [x-.086,1.107+j*.031,.591-j*.047,.053],[x-.039,.938+j*.069,.519-j*.046,.011]]),.025)
}

// Occiput to chin, two cheek planes and a projecting muzzle.
mass([0,2.257,.354],[.744,.674,.646],.11)
mass([0,1.953,.407],[.611,.418,.511],.126)
mass([0,1.761,.827],[.426,.205,.331],.076)
for(const s of [-1,1]){
  mass([s*.421,2.096,.534],[.359,.39,.384],.082)
  mass([s*.224,2.068,.862],[.333,.213,.315],.069)
  mass([s*.174,2.042,1.009],[.215,.159,.193],.056)
  mass([s*.423,1.931,.739],[.165,.224,.217],.046)
  // Ears with heavy outer rim, triangular hollow and folded concha.
  mass([s*.747,2.577,.245],[.227,.346,.185],.042,false,-s*.518)
  mass([s*.764,2.633,.401],[.141,.24,.161],.031,true,-s*.573)
  stroke(mirror(s,[[.704,2.418,.332,.059],[.709,2.58,.293,.071],
    [.789,2.641,.301,.042],[.881,2.708,.309,.009]]),.023)
  // Three lengths of the whiskers turn back into the spiral mane.
  for(let k=0;k<3;k++){
    const v=k*.083
    stroke(mirror(s,[[.263,2.069-v*.466,1.087,.051],[.458,2.08-v*.737,.962,.062],
      [.603,2.14-v,.807,.067],[.715,2.22-v*1.3,.619,.074],
      [.792,2.167-v*1.569,.536,.05],[.731,2.089-v*1.734,.493,.009]]),.021)
  }
  curl([s*.689,2.006,.556],[s*.655,.055,.766],.176,.137,s,1.25)
  curl([s*.716,1.764,.417],[s*.734,-.18,.64],.198,.146,s,.438)
}
// Pierced mouth, arched gums, paired canine teeth and a rolled tongue.
mass([0,1.885,1.043],[.507,.161,.385],.033,true)
for(const s of [-1,1]){
  stroke(mirror(s,[[.014,1.992,1.189,.047],[.151,1.968,1.177,.047],[.308,1.951,1.105,.055],
    [.447,1.996,.967,.061],[.527,2.076,.855,.055],[.573,2.126,.829,.028]]),.023)
  stroke(mirror(s,[[.001,1.717,1.094,.058],[.281,1.739,1.031,.053],
    [.416,1.821,.96,.051],[.469,1.963,.921,.047]]),.035)
  stroke(mirror(s,[[.327,1.984,1.043,.068],[.326,1.896,1.077,.061],
    [.334,1.809,1.063,.013]]),.016)
  stroke(mirror(s,[[.247,1.754,1.017,.044],[.229,1.856,1.041,.013]]),.014)
  for(const x of [.056,.154])mass([s*x,1.93,1.064],[.049,.083,.044],.011)
  for(let j=0;j<3;j++){
    const d=.059*j
    stroke(mirror(s,[[.238+d,1.808,.984,.051],[.294+d,1.678,.949,.063],
      [.234+d,1.551,.88,.058],[.066+d,1.521,.778,.027]]),.025)
  }
}
mass([0,1.772,.988],[.211,.063,.171],.026)
gouge([[0,1.844,1.109,.014],[0,1.837,1.004,.016],[0,1.822,.926,.008]])

// Nasal bridge, nostril openings, philtrum and moustache follicles.
mass([0,2.333,.858],[.196,.264,.251],.069)
mass([0,2.226,1.125],[.239,.123,.168],.047)
mass([0,2.186,1.215],[.106,.092,.099],.035)
for(const s of [-1,1]){
  mass([s*.172,2.239,1.177],[.104,.096,.102],.036)
  mass([s*.142,2.211,1.278],[.068,.045,.085],.012,true,s*.466)
  gouge(mirror(s,[[.138,2.192,1.272,.014],[.191,2.202,1.226,.018],
    [.207,2.239,1.213,.012]]))
  for(let j=0;j<3;j++){
    const d=j*.084
    mass([s*(.107+d),2.076+.056*j,1.193-.027*j],[.021,.019,.03],.009,true)
  }
}
gouge([[0,2.112,1.235,.015],[0,2.066,1.189,.015],[0,2.012,1.168,.016]])

// Undercut eye sockets and swept brows. The pupils are recesses within
// the same stone, rather than separate glossy eyeballs.
for(const s of [-1,1]){
  mass([s*.327,2.38,.887],[.23,.179,.177],.038,true,s*.204)
  mass([s*.324,2.363,.827],[.153,.129,.133],.032)
  stroke(mirror(s,[[.124,2.403,.989,.061],[.256,2.49,.958,.074],
    [.421,2.514,.872,.082],[.531,2.476,.771,.059],[.627,2.463,.663,.024]]),.027)
  stroke(mirror(s,[[.145,2.338,.928,.034],[.237,2.254,.919,.044],
    [.36,2.256,.901,.038],[.459,2.324,.833,.041],[.522,2.439,.807,.031]]),.019)
  stroke(mirror(s,[[.081,2.479,.922,.098],[.233,2.583,.909,.089],
    [.412,2.63,.806,.121],[.562,2.612,.721,.082],[.628,2.687,.595,.021]]),.036)
  curl([s*.503,2.584,.715],[s*.419,.377,.891],.133,.112,s,.703)
  gouge(mirror(s,[[.086,2.483,1.022,.018],[.232,2.556,.997,.023],
    [.384,2.596,.929,.023],[.456,2.603,.874,.014]]))
  mass([s*.322,2.368,.925],[.224,.143,.145],.017,true,s*.295)
  mass([s*.319,2.354,.899],[.153,.128,.136],.021,false,s*.149)
  stroke(mirror(s,[[.147,2.359,.891,.033],[.215,2.417,.971,.031],[.344,2.474,.974,.035],
    [.461,2.46,.92,.029],[.533,2.422,.837,.013]]),.012)
  stroke(mirror(s,[[.145,2.327,.891,.021],[.212,2.256,.935,.035],[.325,2.224,.929,.037],
    [.422,2.256,.877,.033],[.498,2.338,.826,.012]]),.018)
  mass([s*.295,2.353,1.035],[.068,.073,.046],.01,true)
  mass([s*.296,2.35,.997],[.034,.039,.025],.008)
  stroke(mirror(s,[[.014,2.556,.979,.056],[.088,2.643,.901,.069],
    [.198,2.736,.83,.07],[.339,2.799,.73,.026]]),.025)
  curl([s*.388,2.737,.555],[s*.264,.49,.824],.176,.147,s,2.735)
}
curl([0,2.859,.534],[0,.49,.871],.216,.179,-1,.362)
// Lay fine incisions on the sculpted cheek and the pads. Sampling the
// existing surface first keeps the tool at the same depth around a bend.
function incision(points){
  const samples=[]
  for(const [x,y,d]of points){
    const i=Math.round((x-start[0])/step),j=Math.round((y-start[1])/step)
    let k=nz-2
    const at=i+j*nx
    while(k>0&&field[at+k*row]>0)k--
    const a=field[at+k*row],b=field[at+(k+1)*row]
    samples.push([x,y,start[2]+step*(k-a/(b-a))+.004,d])
  }
  gouge(samples,.008)
}
for(const s of [-1,1]){
  for(let j=0;j<3;j++){
    const y=2.103-j*.054
    incision([[s*.263,y,.011],[s*.362,y+.011,.018],[s*.454,y+.047,.019],
      [s*.537,y+.067,.019],[s*.609,y+.084,.018],[s*.698,y+.154,.01]])
  }
  for(let i=0;i<4;i++){
    const x=s*(.574+(i-1.5)*.148),y=(s>0?.678:0)+.155-.012*(i-1.5)**2
    incision([[x-.053,y-.048,.014],[x-.042,y+.019,.016],[x,y+.038,.015],
      [x+.042,y+.019,.016],[x+.053,y-.048,.012]])
  }
}
for(let k=0;k<row*nz;k++)field[k]=max(field[k],-(start[1]+step*(floor(k/nx)%ny)))
// A light finishing pass across the chisel marks suppresses chips smaller
// than a voxel. Clamp off-surface distances before filtering the volume.
const scratch=new Float32Array(field.length)
for(let pass=0;pass<2;pass++){
  for(let k=row;k<field.length-row;k++){
    scratch[k]=field[k]*.388+.102*(field[k-1]+field[k+1]+field[k-nx]+field[k+nx]+field[k-row]+field[k+row])
  }
  field.set(scratch.subarray(row,field.length-row),row)
}
// Resolve the alternating signs on a face before contouring. Without this,
// adjacent curl channels can share a non-manifold edge at voxel resolution.
for(let pass=0;pass<8;pass++){
  let edits=0
  for(const [a,b] of [[1,nx],[1,row],[nx,row]]){
    for(let k=1;k<field.length-row-nx-1;k++){
      if((field[k]<0)===(field[k+a]<0)||(field[k]<0)===(field[k+b]<0)||
        (field[k]<0)!==(field[k+a+b]<0))continue
      const p=field[k]<0?k+a:k,q=field[k]<0?k+b:k+a+b
      field[field[p]<field[q]?p:q]=-.0026
      edits++
    }
  }
  for(let k=0;k<field.length-row-nx-1;k++){
    if(abs(field[k])>.046)continue
    const mask=(field[k]<0)+2*(field[k+1]<0)+4*(field[k+nx]<0)+8*(field[k+nx+1]<0)+
      16*(field[k+row]<0)+32*(field[k+row+1]<0)+64*(field[k+row+nx]<0)+128*(field[k+row+nx+1]<0)
    if(mask!==129&&mask!==66&&mask!==36&&mask!==24&&mask!==126&&mask!==189&&mask!==219&&mask!==231)continue
    let target=k,nearest=1
    for(const off of [0,1,nx,nx+1,row,row+1,row+nx,row+nx+1]){
      if(field[k+off]>=0&&field[k+off]<nearest){target=k+off;nearest=field[k+off]}
    }
    field[target]=-.0026
    edits++
  }
  if(!edits)break
}
console.timeEnd('carving')

console.time('extract')
const sample=(x,y,z)=>field[x+y*nx+z*row]
const {positions,cells}=surfaceNet(dims,sample)
// Strip any isolated internal shells left by chamfering the curls. The
// sculpted body must be one connected surface before decimation.
const roots=Int32Array.from({length:positions.length},(_,i)=>i)
function root(i){
  while(roots[i]!==i){roots[i]=roots[roots[i]];i=roots[i]}
  return i
}
for(const [a,b,c]of cells)roots[root(b)]=roots[root(c)]=root(a)
const sizes=new Int32Array(roots.length)
let biggest=0
for(let i=0;i<roots.length;i++){
  const k=root(i);sizes[k]++
  if(sizes[k]>sizes[biggest])biggest=k
}
let kept=0
for(const f of cells)if(root(f[0])===biggest)cells[kept++]=f
cells.length=kept
console.timeEnd('extract')
console.log('full resolution',positions.length,cells.length)
console.time('decimate')
const high=simplify(positions,cells,target)
console.timeEnd('decimate')

function distance([x,y,z]){
  const i=floor(x),j=floor(y),k=floor(z)
  if(i<0||i>=nx-1||j<0||j>=ny-1||k<0||k>=nz-1)return 1
  const a=x-i,b=y-j,c=z-k
  const xy=(l)=>mix(mix(sample(i,j,l),sample(i+1,j,l),a),mix(sample(i,j+1,l),sample(i+1,j+1,l),a),b)
  return mix(xy(k),xy(k+1),c)
}
const axes=[[1,0,0],[0,1,0],[0,0,1]]
const gradient=p=>unit(axes.map(v=>distance(add(p,v,.824))-distance(add(p,v,-.824))))
// Vertex illumination baked from the carved volume only. Sun visibility
// remains dynamic in the game.
function cavity(p,n){
  const u=unit(cross(n,abs(n[1])>.9?axes[0]:axes[1])),v=cross(n,u)
  let total=0
  for(let i=0;i<11;i++){
    const a=i*2.39996,t=.146+.833*(i+.5)/11,r=sqrt(1-t*t)
    const dir=add(add(n.map(q=>q*t),u,r*cos(a)),v,r*sin(a))
    let occ=0
    for(const l of [.034,.076,.155,.302,.56]){
      const sd=distance(add(p,dir,l/step))
      occ=max(occ,clamp((.64*l*t-sd)/(.91*l*t+.006))*(1-l*.543))
    }
    total+=occ
  }
  return clamp(1-total/11*.89,.19,1)
}
// Compact binary, 10 bytes per vertex. Both guardians share the same mesh.
function pack({points,faces}){
const out=Buffer.alloc(8+points.length*10+faces.length*6)
out.writeUInt32LE(points.length)
out.writeUInt32LE(faces.length,4)
for(let i=0;i<points.length;i++){
  const p=points[i],at=8+i*10
  const n=gradient(p),q=p.map((v,j)=>v*step+start[j])
  for(let j=0;j<3;j++){
    out.writeInt16LE(Math.round(q[j]*9000),at+2*j)
    out.writeInt8(Math.round(n[j]*127),at+6+j)
  }
  const [x,y,z]=q
  let pigment=.953
  const pupil=hypot(abs(x)-.295,y-2.352)
  if(pupil<.103&&z>.964)pigment=.364+.617*clamp((pupil-.061)/.026)
  if(y>2.12&&y<2.31&&z>1.215)pigment=.843
  if(y>1.77&&y<1.986&&z<1.026&&z>.654&&abs(x)<.426)pigment=.665
  out.writeUInt8(Math.round(255*pigment*cavity(p,n)),at+9)
}
let i=8+points.length*10
for(const face of faces)for(const j of face){out.writeUInt16LE(j,i);i+=2}
console.log('baked',points.length,faces.length,out.length,'bytes')
return out
}
const a=pack(high)
const b=pack(simplify(high.points,high.faces,11240))
writeFileSync(new URL('./eastLion.bin',import.meta.url),Buffer.concat([a,b]))
