import type { City } from './city'
import { type Build, type Kind, K } from './geometry'
import { C } from './craft'
import { abs, cos, half, hypot, PI, ring, sin, TAU, tint, type Pt, type XZ } from './math'

const both=[-1,1]
const iron=0x273844,edge=0x465c66,black=0x182733,bronze=0xb48040,brass=0xe8b967

// Solid curved casting, swept through the centres of its sections in the YZ
// plane. The width runs along X. Variable thickness gives the feet a flare.
function casting(g:Build,x:number,width:number,path:Pt[],color=iron,line=false){
  const v=path.map(([z,y,r],i)=>{
    const a=path[i-1]??path[i],b=path[i+1]??path[i]
    const dy=b[1]-a[1],dz=b[0]-a[0],f=r/hypot(dy,dz)
    return (side:number,across:number):Pt=>[x+width*.5*side,y-dz*f*across,z+dy*f*across]
  })
  for(let i=1;i<v.length;i++){
    const a=v[i-1],b=v[i]
    for(const side of both){
      g.quad(a(side,-1),b(side,-1),b(side,1),a(side,1),color)
      g.quad(a(-1,side),b(-1,side),b(1,side),a(1,side),tint(color,side>0?1.23:.73))
      if(line&&side*x>0)g.detail(2).quad(a(side*1.036,.58),b(side*1.036,.58),b(side*1.036,.78),a(side*1.036,.78),bronze,K.gold)
    }
  }
  for(const cap of [v[0],v[v.length-1]])g.quad(cap(-1,-1),cap(-1,1),cap(1,1),cap(1,-1),color)
}

// A milled profile rather than a rectangular plank. Preserve longitudinal
// wood grain on the raked backrest and on the seat, with sealed end grain.
function plank(g:Build,w:number,y:number,z:number,h:number,depth:number,tilt:number,col:number){
  const a=h/2,b=depth/2,r=.012
  const profile:XZ[]=[[-b+r,-a],[b-r,-a],[b,-a+r],[b,a-r],[b-r,a],[-b+r,a],[-b,a-r],[-b,-a+r]]
  const c=cos(tilt),s=sin(tilt)
  const side=(sign:number):Pt[]=>profile.map(([u,v])=>[sign*w/2,y+v*c-u*s,z+u*c+v*s])
  const l=side(-1),q=side(1)
  for(let i=0;i<8;i++){
    const j=(i+1)%8
    const uv=(x:number,k:number):XZ=>{
      const [u,v]=profile[k]
      return depth>h?[x,u+z]:[v+y,x]
    }
    const shade=[.67,.82,.96,1.09,1.02,1.075,.89,.79][i]
    g.quad(l[i],q[i],q[j],l[j],tint(col,shade),K.wood,[uv(0,i),uv(w,i),uv(w,j),uv(0,j)])
  }
  for(const cap of [l,q])for(let i=1;i<7;i++)g.tri(cap[0],cap[i],cap[i+1],tint(col,.83),K.wood)
}

// Small turned fasteners use only the visible face.
function rivet(g:Build,x:number,y:number,z:number,r:number,col=brass){
  const p=(i:number):Pt=>[x+r*cos(i*PI/3),y+r*sin(i*PI/3),z]
  for(let i=1;i<5;i++)g.tri(p(0),p(i),p(i+1),col,K.gold)
}

export function bench(city:City,g:Build,x:number,z:number,yaw=0,w=2.25,back=true,wood=0xb27a50){
  const f=g.at(x,0,z,yaw),d=f.detail(1),near=f.detail(2),foot=w/2-.241
  // The seat is slightly dished. The two centre boards meet at the authored
  // sitting height, and the front board has a soft rolled nose.
  for(let i=0;i<4;i++){
    plank(f,w,[.45,.446,.446,.448][i],(i-1.5)*.147,.064,.137,[.059,.012,-.01,.046][i],tint(wood,[.958,1.025,.99,1.037][i]))
  }
  if(back){
    plank(f,w,.679,-.199,.133,.054,-.112,tint(wood,.957))
    plank(f,w,.858,-.22,.165,.056,-.112,tint(wood,1.035))
  }
  for(const side of both){
    const xx=side*foot
    // One arched casting, from the rear mounting pad to the front one.
    casting(f,xx,.089,[[-.217,.036,.049],[-.176,.17,.027],[-.161,.282,.029],[-.13,.34,.034],
      [-.066,.37,.034],[.075,.37,.034],[.13,.343,.034],[.161,.285,.028],[.175,.17,.027],[.217,.036,.049]],iron,true)
    d.box(xx,.368,0,.107,.053,.566,black)
    for(const j of both){
      d.box(xx,.005,j*.217,.142,.046,.139,iron)
      near.box(xx,.05,j*.22,.11,.012,.1,bronze,K.gold)
      const outer=near.at(xx+side*.046,.355,j*.116,side*half)
      rivet(outer,0,0,0,.016)
    }
    for(let i=0;i<4;i++){
      const y=[.45,.446,.446,.448][i]+.0335,z=.147*(i-1.5)
      const bolt=(k:number):Pt=>[xx+.009*cos(k*PI/3),y,z+.009*sin(k*PI/3)]
      for(let j=1;j<5;j++)near.tri(bolt(0),bolt(j),bolt(j+1),bronze,K.gold)
    }
    if(back){
      casting(f,xx,.072,[[-.157,.341,.034],[-.229,.386,.031],[-.246,.48,.027],
        [-.239,.56,.023],[-.275,.893,.024]],iron)
      // The front post returns into the curved arm, with no exposed joint.
      casting(d,xx,.052,[[.148,.462,.026],[.185,.537,.019],[.209,.593,.018],
        [.207,.638,.02],[.179,.673,.022],[.117,.682,.019],[-.23,.682,.02]],edge)
      casting(d,xx,.094,[[-.212,.708,.025],[.145,.708,.025],[.199,.696,.022],[.219,.681,.014]],tint(wood,.905))
      for(const [y,z]of [[.679,-.169],[.858,-.189]]){
        rivet(near,xx,y,z,.015)
        rivet(near,xx,y,z+.001,.006,black)
      }
      rivet(near.at(xx+side*.028,.621,.205,side*half),0,0,0,.014)
    }
  }
  // A single stretcher ties the side frames; end ferrules pick up the gold
  // line of the armrests without adding a bright band across the seat.
  d.box(0,.305,-.126,w-.421,.073,.055,iron)
  for(const side of both)near.box(side*(foot-.059),.301,-.126,.019,.081,.061,bronze,K.gold)
  f.collider(0,0,0,w,.481,.57,'prop','wood').camera=false
  if(back)f.collider(0,.48,-.241,w,.46,.08,'rail','wood').camera=false
  city.action(f,'sit','坐下',[0,.48,.102],0,[0,0,.92],1.92)
}

// Contiguous conical sections share rings. No hidden end caps between
// sections. Each row gives height, radius, and the finish below that ring.
type Ring=[number,number,number?,Kind?]
function turning(f:Build,n:number,path:Ring[],smooth=true){
  for(let i=1;i<path.length;i++){
    const [y,r]=path[i-1],[h,s,col=iron,k=K.plain]=path[i]
    f.tube([0,y,0],[0,h,0],r,s,col,n,k,false,smooth)
  }
}

function stoneLamp(city:City,f:Build){
  const d=f.detail(1),near=f.detail(2),granite=0xb2bbb9,limestone=0xdce0d6,cap=0x61727e
  // Octagonal foot, waisted stem and a projecting two-stage drip table.
  turning(f,8,[[0,.302],[.081,.298,0x85949e,K.stone],[.129,.232,granite,K.stone],
    [.157,.207,limestone,K.stone],[.209,.149,0x8e9fa8,K.stone],[.514,.117,granite,K.stone],
    [.592,.19,0x9da9b3,K.stone],[.65,.317,granite,K.stone],[.699,.329,limestone,K.stone],
    [.734,.259,0xcecfc6,K.stone]],false)
  d.plate(ring(0,0,.259,8),.734,0xcecfc6,K.stone)
  d.post(0,.529,0,.153,.026,0xa3aaae,8,K.stone,.158)
  f.box(0,.723,0,.322,.359,.322,0xffdfa1,K.lamp)
  for(let i=0;i<4;i++){
    const q=f.at(0,0,0,i*half),a=q.detail(2)
    q.box(.161,.722,.161,.055,.361,.055,granite,K.stone)
    q.detail(1).box(0,.721,.169,.337,.041,.044,0xd0d1ca,K.stone)
    for(const s of both){
      a.tri([s*.132,1.004,.167],[s*.055,1.075,.167],[s*.132,1.075,.167],0x7b858d)
      a.tri([s*.134,.755,.167],[s*.072,.755,.167],[s*.134,.81,.167],0xa6ada9)
    }
    // A thin bronze lozenge casts a distinct silhouette against the glass.
    const lozenge=(j:number,r:number):Pt=>[.056*r*cos(j*half),.898+.086*r*sin(j*half),.164]
    for(let j=0;j<4;j++)a.quad(lozenge(j,1),lozenge(j+1,1),lozenge(j+1,.79),lozenge(j,.79),0x87623d,K.gold)
    rivet(a,0,.898,.165,.014,bronze)
    // Four hipped fields with raised corners and a continuous rolled eave.
    const row=(u:number,r:number,y:number,k:number):Pt=>[r*u,y+k*u*u,r]
    for(let j=0;j<3;j++){
      const u=j*2/3-1,v=u+2/3
      const section=(t:number)=>[row(t,.188,1.052,.004),row(t,.312,1.042,.048),
        row(t,.318,1.086,.052),row(t,.205,1.139,.026),row(t,.093,1.247,0)]
      const b=section(u),e=section(v)
      for(let k=0;k<4;k++)q.quad(b[k],e[k],e[k+1],b[k+1],[0x6a777d,0x8d9aa2,cap,0x718491][k],K.stone)
    }
  }
  turning(d,8,[[1.242,.131],[1.276,.093,cap,K.stone],[1.291,.066,0x9aabac,K.stone],
    [1.327,.079,limestone,K.stone],[1.382,.057,granite,K.stone],[1.446,.004,limestone,K.stone]])
  near.tube([0,1.288,0],[0,1.304,0],.072,.072,bronze,8,K.gold,false)
  city.lamp(f,0,.91,0,.8)
}

function standard(f:Build,h:number,hero:boolean){
  const base=hero?.182:0,d=f.detail(1),near=f.detail(2)
  const foot=f.at(0,base,0)
  turning(foot,8,[[0,.213],[.069,.213,black],[.104,.174,edge],[.151,.159,iron],
    [.191,.129,edge],[.247,.12,iron],[.612,.093,edge],[.664,.118,iron],
    [.708,.096,bronze,K.gold],[.751,.082,iron]],false)
  f.post(0,base+.746,0,.082,h-base-.801,iron,9,K.plain,.054)
  d.post(0,h-.134,0,.073,.106,edge,8)
  d.tube([0,h-.055,0],[0,h-.032,0],.076,.076,brass,8,K.gold,false)
  near.tube([0,base+.218,0],[0,base+.242,0],.131,.131,bronze,8,K.gold,false)
  if(hero){
    for(let j=0;j<8;j++){
      const s=foot.at(0,0,0,j*PI/4)
      s.detail(2).post(0,.068,.185,.018,.021,bronze,6,K.gold)
      s.detail(1).quad([-.013,.266,.118],[.013,.266,.118],[.009,.581,.095],[-.009,.581,.095],0x9fac9c)
      const p=s.detail(2).at(0,.841,0)
      p.tri([-.018,0,.081],[.018,0,.081],[0,.109,.081],brass,K.gold)
    }
    d.post(0,base+.781,0,.094,.03,brass,10,K.gold)
    d.post(0,h-.932,0,.087,.058,bronze,10,K.gold,.074)
  }
}

function electric(city:Pick<City,'lamp'>,f:Build,h:number){
  const d=f.detail(1)
  const joint=f.at(0,h,0,half)
  casting(joint,0,.094,[[0,-.167,.049],[.061,-.097,.041],[.145,-.048,.037],[.264,-.013,.031],[.464,0,.026]],edge)
  // Enamelled aluminium housing, recessed reflector and inset diffuser.
  f.bevel(.613,h-.06,0,.601,.114,.284,0x364e5c,K.car,.047)
  d.bevel(.619,h-.086,0,.541,.044,.248,0x97aab4,K.car,.018)
  d.bevel(.626,h-.104,0,.481,.031,.205,0xfff1d0,K.lamp,.013)
  const near=f.detail(2)
  for(let j=-1;j<=1;j++)near.box(.621+j*.093,h-.112,0,.007,.011,.204,0xa8b2ae)
  city.lamp(f,.59,h-.11,0,2)
}

function palaceShade(city:Pick<City,'lamp'>,f:Build,hero:boolean){
  const d=f.detail(1),near=f.detail(2),n=hero?8:6
  const r=hero?.201:.166,R=hero?.226:.188
  // The lower brass ring, milky glass and roof are one turned profile.
  turning(f,n,[[-.939,.009],[-.895,.101,bronze,K.gold],[-.85,r+.017,black],
    [-.81,r+.013,edge],[-.797,r,brass,K.gold],[-.452,R,0xffdfa8,K.lamp],
    [-.428,R+.058,black],[-.405,R+.059,edge],[-.382,R-.012,iron],[-.307,.043,edge]],false)
  d.post(0,-.319,0,.046,.054,bronze,6,K.gold)
  for(let i=0;i<n;i++){
    const a=i*TAU/n
    d.rod([r*cos(a),-.812,r*sin(a)],[R*cos(a),-.425,R*sin(a)],.015,iron,K.plain,4)
    if(hero){
      const side=f.at(0,0,0,half-a-PI/n).detail(2)
      const outer=R*cos(PI/n)
      side.tri([-.057,-.452,outer+.002],[.057,-.452,outer+.002],[0,-.527,outer+.002],bronze,K.gold)
      side.tri([-.046,-.799,r*cos(PI/n)+.009],[.046,-.799,r*cos(PI/n)+.009],[0,-.725,r*cos(PI/n)+.009],bronze,K.gold)
      near.rod([cos(a)*(R+.066),-.4,sin(a)*(R+.066)],[cos(a)*.052,-.314,sin(a)*.052],.008,brass,K.gold,4)
    }
  }
  if(hero){
    near.post(0,-.998,0,.022,.087,brass,6,K.gold)
    near.oval(0,-1.014,0,.043,.067,.043,C.red,K.wood,7,4)
    near.post(0,-1.176,0,.032,.128,bronze,6,K.gold,.014)
  }
  city.lamp(f,0,-.5,0,1.4)
}

// Arc-height coordinates deliberately cluster at the shoulders. The red silk
// has a long, very gently swelling belly, drawn taut between two small hoops.
const silkProfile:XZ[]=[
  [0,.516],[.052,.713],[.156,.893],[.308,.983],[.5,1.027],
  [.692,.983],[.844,.893],[.948,.713],[1,.516]
]
const littleProfile:XZ[]=[
  [0,.516],[.082,.786],[.231,.95],[.5,1.027],[.769,.95],[.918,.786],[1,.516]
]

export function lantern(city:Pick<City,'lamp'>,g:Build,x:number,y:number,z:number,size=.32,color=0xed3830,detail=true){
  const f=g.at(x,y,z),s=size,d=f.detail(1),near=f.detail(2),fine=f.detail(3)
  const small=s<.26,profile=small?littleProfile:silkProfile
  const n=small?16:s<.36?18:s<.5?20:24
  const batch=f.geo.get(f.x,f.z,f.level),start=batch.count
  // Weld rings within the grid and duplicate just the UV seam. U makes one
  // turn, V runs down from the top collar. Side normals match across the seam.
  for(let j=0;j<profile.length;j++){
    const [v,r]=profile[j],a=profile[j-1]??profile[j],b=profile[j+1]??profile[j]
    const dy=2.04*(b[0]-a[0]),dr=b[1]-a[1],inv=1/hypot(dy,dr)
    const pigment=tint(color,.74+.246*sin(PI*v)**.53+.018*v)
    for(let i=0;i<=n;i++){
      const u=i/n,ang=f.yaw+u*TAU,sx=sin(ang),cz=cos(ang)
      const index=batch.point(f.x+sx*s*r,f.y-s*(.55+v*2.04),f.z+cz*s*r,
        sx*dy*inv,dr*inv,cz*dy*inv,pigment,K.silk,u,v)
      if(j&&i){
        const a=start+(j-1)*(n+1)+i-1
        batch.face(a,index-1,index)
        batch.face(a,index,a+1)
      }
    }
  }
  // Clear end grain and an inset spun brass band on each lacquered hoop.
  f.tube([0,-.475*s,0],[0,.009*s,0],.036*s,.033*s,0x7c3b2a,5,K.cloth,false)
  for(const top of [true,false]){
    const foot=(top?-.565:-2.721)*s,h=.146*s,r=.567*s
    d.tube([0,foot,0],[0,foot+h,0],r,r,0x66332a,10,K.wood,false)
    d.plate(ring(0,0,r,10),foot+(top?h:0),0x5c3427,K.wood)
    if(detail)near.tube([0,foot+.059*s,0],[0,foot+.095*s,0],r+.008*s,r+.008*s,brass,10,K.gold,false)
  }
  if(detail){
    // A knotted cord and separate loop above a weighted, slightly splayed
    // bundle. The uneven ends only become visible within close-up range.
    d.rod([0,-2.714*s,0],[0,-2.955*s,0],.023*s,0x8d3022,K.cloth,5)
    near.oval(0,-2.886*s,0,.087*s,.094*s,.087*s,brass,K.gold,6,3)
    d.tube([0,-3.584*s,0],[0,-2.973*s,0],.133*s,.076*s,0xd1792f,8,K.cloth,false)
    near.tube([0,-3.061*s,0],[0,-2.938*s,0],.09*s,.067*s,0x96301f,7,K.lacquer,false)
    for(let i=0;i<8;i++){
      const a=i*TAU/8,shaft=fine.at(0,0,0,a)
      const end=(-3.61-.049*cos(11*a))*s
      shaft.tri([-.039*s,end,.141*s],[.039*s,end,.141*s],[0,-3.046*s,.089*s],i%2?0xe6a242:0xf5bf63,K.cloth)
    }
  }
  city.lamp(f,0,-1.57*s,0,.74+size)
}

function twin(city:Pick<City,'lamp'>,f:Build,h:number,paper:boolean,hero:boolean){
  const span=paper?.54:.66,d=f.detail(1),near=f.detail(2)
  // Twin rising arms. Each curved lower stay meets the crossbar behind
  // the suspension socket; brass sleeves visually register the joints.
  for(const s of both){
    const q=f.at(0,h,0,s*half)
    casting(q,0,.077,[[0,-.28,.049],[span*.58,-.28,.032],[span,-.271,.042],[span+.1,-.253,.029]])
    casting(q.detail(1),0,.049,[[0,-.647,.028],[.129,-.476,.023],[.237,-.394,.02],[span*.62,-.333,.017],[span*.84,-.285,.021]],edge)
    q.detail(2).post(0,-.302,span+.075,.043,.076,bronze,6,K.gold,.038)
    if(paper)lantern(city,f,s*span,h-.29,0,.254)
    else palaceShade(city,f.at(s*span,h,0),hero)
    if(hero){
      const tip=q.detail(1)
      casting(tip,0,.038,[[.044,-.22,.018],[.094,-.138,.018],[.18,-.133,.018],
        [.251,-.23,.018],[.353,-.268,.015],[.507,-.22,.013],[.591,-.138,.009]],bronze)
      tip.post(0,-.229,span+.075,.046,.068,brass,7,K.gold,.002)
      q.detail(2).rod([0,-.566,.056],[0,-.31,.436],.01,brass,K.gold,4)
      q.detail(2).rod([0,-.305,.286],[0,-.409,.201],.013,bronze,K.gold,4)
    }
  }
  d.post(0,h-.67,0,.089,.061,bronze,7,K.gold,.087)
  d.post(0,h-.373,0,.111,.19,edge,8,K.plain,.078)
  d.post(0,h-.378,0,.114,.032,brass,8,K.gold)
  turning(d,7,[[h-.04,.073],[h+.032,.095,bronze,K.gold],[h+.09,.074,brass,K.gold],[h+.217,.003,bronze,K.gold]])
  if(hero){
    for(let i=0;i<8;i++){
      const a=near.at(0,h,0,i*PI/4)
      a.quad([0,-.063,.07],[.047,.026,.1],[0,.094,.144],[-.047,.026,.1],brass,K.gold)
    }
  }
}

export function lamp(city:City,g:Build,x:number,z:number,style:'classic'|'stone'|'electric'|'paper'='classic',height=3.65,trim?:(f:Build)=>void){
  const f=g.at(x,0,z),h=style==='stone'?1.31:height
  const mount=f.disc(0,0,0,.148,h,'prop',style==='stone'?'stone':'metal')
  mount.camera=false
  if(style==='stone')stoneLamp(city,f)
  else{
    const bridge=style==='classic'&&abs(abs(f.x)-8.65)<.03&&abs(abs(f.z)-8.65)<.03
    city.lampBank.add(city,f,mount,style,h,bridge,(local,sink)=>{
      standard(local,h,bridge)
      if(style==='electric')electric(sink,local,h)
      else twin(sink,local,h,style==='paper',bridge)
      trim?.(local)
    },trim?'bridge-trim':'')
  }
}
