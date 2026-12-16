import * as T from 'three'
import {Build,GeometrySet,K} from './geometry'
import {abs,atan2,clamp,cos,hypot,max,min,PI,random,sin,smooth,type Pt} from './math'
import type {City} from './city'
import type {Kisaki} from './kisaki'
import type {Walker} from './walker'
import type {DriverView} from './contracts'
import type {RunView} from './challenges'
import {celadon,cone,iceBox,mealCase,porcelainStand,teaBasket} from './route-props'
import {parkingSpan} from './route-rules'

const ink=0x202d33,jasper=0x21615c,brass=0xd59b42,silk=0xfff1cd,amber=0xffc731,jade=0x65efd4
const sides=[-1,1]
const shape=(city:City,draw:(g:Build)=>void)=>{
  const local=new GeometrySet(city.space,city.studio.atlas,true)
  draw(new Build(local))
  return local.get(0,0,0).finish()
}
function seal(g:Build,r:number){
  g.tube([0,0,-r*.09],[0,0,0],r,r,brass,8,K.gold)
  g.tube([0,0,0],[0,0,r*.035],r*.87,r*.87,jasper,8,K.enamel)
  for(let j=0;j<8;j++){
    const a=j*PI/4,tip=a+PI/8,h=r*.049
    const p=(a:number,t:number):Pt=>[cos(a)*t*r,sin(a)*t*r,h]
    g.quad(p(a,.087),p(tip-.63,.38),p(a,.75),p(tip-.17,.38),silk,K.gold)
  }
}

// A folding timber case with an enamel lid, fabric straps, fore-edge catches
// and a paper consignment tag. The same crate moves from the stand to the rig.
function parcel(g:Build){
  g.bevel(0,.01,0,.43,.223,.286,0xc47b3a,K.wood,.018)
  g.bevel(0,.003,0,.444,.033,.293,ink,K.rubber,.007)
  g.bevel(0,.216,0,.445,.054,.299,jasper,K.enamel,.011)
  g.bevel(0,.211,0,.447,.012,.301,brass,K.gold,.004)
  for(const side of sides){
    const x=side*.143
    for(const face of sides){
      const clip=g.at(x,0,face*.152,face<0?PI:0)
      clip.bevel(0,.008,0,.038,.262,.014,ink,K.cloth,.005)
      clip.bevel(0,.136,.008,.057,.069,.018,brass,K.gold,.006)
      clip.bevel(0,.146,.017,.038,.042,.008,ink,K.enamel,.002)
      clip.box(0,.163,.022,.037,.008,.008,silk,K.panel)
      clip.box(0,.06,.009,.024,.026,.005,amber,K.panel)
    }
    g.bevel(x,.269,0,.04,.012,.309,ink,K.cloth,.005)
    g.bevel(.221*side,.086,0,.018,.076,.166,ink,K.rubber,.007)
    g.bevel(.234*side,.102,0,.014,.026,.112,brass,K.gold,.006)
  }
  const face=g.at(0,.119,-.147,PI)
  seal(face,.071)
  for(const x of [-.103,.103])for(let i=0;i<3;i++)face.box(x,.012-i*.017,0,.015,.006,.003,silk)
  g.bevel(.007,.27,0,.173,.005,.125,silk,K.plain,.002)
  for(let j=0;j<8;j++)g.flat(-.058+.012*j,.276,-.021,j%3===0?.007:.004,.045,ink)
  g.flat(.061,.276,-.024,.036,.038,0xb34e31)
  for(let j=0;j<3;j++)g.flat(-.017,.276,.017+.01*j,.104-j*.017,.003,ink)
}
function harness(g:Build){
  // Offsets in case space. The lower edge rests just above the belt line.
  for(const s of sides){
    const x=s*.144
    const points:Pt[]=[[x,.233,.12],[x,.373,.147],[x,.505,.225],[x,.539,.299],
      [x,.491,.386],[x,.316,.47],[x,.167,.46],[s*.192,.094,.31],[x,.082,.147]]
    for(let i=1;i<points.length;i++)g.beam(points[i-1],points[i],.032,.012,0x8d5129,K.cloth)
    g.bevel(x,.339,.132,.042,.034,.021,brass,K.gold,.006)
  }
}
function station(g:Build,receive:boolean,water:boolean){
  const accent=receive?jade:amber
  if(water){
    g.post(0,-.12,0,.68,.21,ink,16,K.rubber,.62)
    g.post(0,.021,0,.684,.043,brass,16,K.gold,.677)
  }
  g.bevel(0,.063,0,.95,.125,.74,ink,K.enamel,.035)
  g.bevel(0,.177,0,.863,.478,.653,jasper,K.lacquer,.042)
  g.bevel(0,.661,0,.944,.075,.726,brass,K.gold,.018)
  g.bevel(0,.708,0,.898,.064,.678,ink,K.enamel,.016)
  g.bevel(0,.771,0,.699,.009,.474,0x62746d,K.rubber,.003)
  for(const s of sides){
    g.bevel(.404*s,.08,0,.048,.643,.691,ink,K.enamel,.016)
    g.bevel(.39*s,.273,-.35,.025,.31,.013,accent,K.lamp,.004)
    g.bevel(.381*s,.618,.205,.069,.973,.075,ink,K.enamel,.018)
    g.bevel(.38*s,1.542,.205,.089,.168,.097,brass,K.gold,.018)
    g.rod([.39*s,.88,.175],[.39*s,.763,-.062],.014,brass,K.gold)
  }
  g.bevel(0,1.356,.206,.867,.298,.119,ink,K.enamel,.026)
  g.bevel(0,1.335,.196,.832,.027,.153,accent,K.lamp,.008)
  for(const s of sides){
    const h=g.at(0,0,.206,s===1?0:PI)
    h.sign(0,1.369,.061,.64,.266,receive?'投递':'取件',accent,ink,'plate')
  }
  const d=g.at(0,.422,-.337,PI)
  seal(d,.149)
  for(let i=0;i<4;i++)d.box(.231,.066-.042*i,0,.084,.017,.023,ink,K.enamel)
  if(receive){
    for(const s of sides){
      g.bevel(.294*s,.781,-.025,.058,.153,.393,0x46756c,K.enamel,.014)
      g.bevel(.295*s,.93,-.025,.063,.014,.342,jade,K.lamp,.006)
    }
    for(let i=0;i<6;i++)g.tube([-.26,.812,-.172+i*.062],[.26,.812,-.172+i*.062],.023,.023,brass,9,K.gold)
  }
}

// The front face of each post points towards the approaching player (-Z).
// A wave field is applied only to the pennant, with its hoist edge fixed.
function post(g:Build,s:number,finish:boolean,water:boolean){
  if(water){
    g.post(0,-.19,0,.254,.223,ink,12,K.rubber,.365)
    g.post(0,.034,0,.367,.119,amber,12,K.lamp,.27)
    g.post(0,.15,0,.26,.089,jasper,12,K.enamel,.186)
    for(let i=0;i<4;i++)g.bevel(.216*sin(i*PI/2),.102,.216*cos(i*PI/2),.101,.061,.099,silk,K.panel,.012)
  }else{
    g.bevel(0,0,0,.37,.11,.508,ink,K.rubber,.022)
    g.bevel(0,.099,0,.314,.101,.401,jasper,K.enamel,.028)
    for(const d of sides)g.bevel(0,.082,d*.227,.255,.032,.039,amber,K.lamp,.009)
  }
  g.bevel(0,.142,0,.181,2.864,.172,ink,K.enamel,.024)
  g.bevel(0,.223,0,.19,.961,.183,jasper,K.enamel,.022)
  g.bevel(-s*.093,.294,0,.046,2.508,.111,amber,K.lamp,.014)
  g.bevel(.031*s,.279,-.093,.058,2.463,.029,silk,K.lamp,.01)
  for(const y of [.25,1.051,2.765]){
    g.bevel(0,y,0,.216,.087,.213,brass,K.gold,.012)
    g.bevel(0,y+.018,0,.22,.045,.219,ink,K.enamel,.009)
  }
  for(let j=0;j<4;j++){
    const y=.417+.131*j
    g.beam([-.07,y-.043*s,-.114],[.07,y+.043*s,-.114],.013,.047,amber,K.lamp)
  }
  // A tapered bracket and swept cap recall the surrounding tiled eaves.
  g.beam([0,2.56,0],[-s*.392,2.982,0],.08,.078,brass,K.gold)
  g.beam([s*.158,3.041,0],[-s*.58,2.955,0],.185,.119,ink,K.enamel)
  g.beam([s*.128,3.097,0],[-s*.629,3.012,0],.16,.038,amber,K.lamp)
  g.post(0,3.052,0,.071,.125,brass,8,K.gold,.045)
  const f=g.at(0,2.694,-.115,PI)
  seal(f,.139)
  const width=finish?.77:.475,height=finish?.935:.619
  g.rod([.032*s,2.716,0],[s*(width+.168),2.755,0],.024,brass,K.gold,9)
  const cols=finish?6:3,rows=finish?8:4
  const corner=(j:number,k:number):Pt=>{
    const u=j/cols,v=k/rows
    return [s*(.108+width*u),2.696+.036*u-height*v+(finish?0:.187*(1-u)*v),.046*sin(6*u+v)]
  }
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    const color=finish?(i+j)%2?ink:silk:i===0?ink:j===2?silk:amber
    const u=i/cols,v=j/rows,r=(i+1)/cols,b=(j+1)/rows
    g.quad(corner(i,j),corner(i+1,j),corner(i+1,j+1),corner(i,j+1),color,K.flag,[[u,v],[r,v],[r,b],[u,b]])
  }
}

// The wayfinding layer shares world depth and the sun palette. Future gates
// are translucent blue-green, current gates have reflective saffron inserts.
const gateVert=`
attribute vec4 paint;
uniform float clockSec,viewMode;
varying vec3 shade;
varying vec3 axis;
varying float light;
void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  int m=int(paint.w*255.+.5);
  if(m==32){
    float u=uv.x;
    p.xz+=normalize(modelMatrix[2].xz)*u*(.078*sin(u*6.-clockSec*4.4+uv.y*2.)+.048*sin(u*11.-clockSec*7.9));
    p.y+=u*.025*sin(u*6.+clockSec*5.);
  }
  shade=paint.rgb;
  axis=transpose(mat3(viewMatrix))*normalize(normalMatrix*normal);
  light=m==12?1.:m==32?.5:0.;
  gl_Position=projectionMatrix*viewMatrix*p;
  if(viewMode>.5)gl_Position=vec4(2.,2.,2.,1.);
}`
const gateFrag=`
uniform float strength,selected;
uniform vec3 ambientTint,highTint,sunDir;
varying vec3 shade;
varying vec3 axis;
varying float light;
void main(){
  float sun=smoothstep(-.12,.6,dot(normalize(axis),sunDir));
  vec3 lighting=mix(ambientTint,highTint,sun);
  vec3 c=shade*mix(lighting,vec3(1.06),.21+.72*light);
  vec3 echo=mix(vec3(.115,.27,.28),vec3(.55,.99,.93),clamp(shade.r*1.32,.0,1.));
  gl_FragColor=vec4(mix(echo,c,selected),strength*(.79+.21*light));
}`
const floorVert=`
uniform float viewMode,mirrorPass;
varying vec2 at;
varying float good;
attribute float valid;
void main(){
  at=uv;
  good=valid;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  if(viewMode>.5||mirrorPass>.5)gl_Position=vec4(2.,2.,2.,1.);
}`
const floorFrag=`
varying vec2 at;
varying float good;
uniform float strength,selected,terminal,way,angleOut,clockSec;
float band(float d,float w){
  float a=clamp(fwidth(d)*.52,.002,.046);
  return 1.-smoothstep(w-a,w+a,abs(d));
}
void main(){
  if(good<.978)discard;
  float r=length(at);
  vec3 dark=vec3(.039,.111,.129);
  vec3 pale=vec3(1.,.983,.884);
  vec3 gold=mix(vec3(.34,.915,.855),vec3(1.,.81,.126),selected);
  vec3 col=gold;
  float a=0.;
  if(way>4.5){
    // Jump gates use a pair of bright animated chevrons on the approach.
    float p=at.y+abs(at.x)*.72;
    float chevron=max(band(p-.21,.096),band(p+.212,.096));
    float edge=1.-smoothstep(.54,.6,abs(at.x));
    a=max(.92*chevron*edge,.67*band(r-.93,.025));
    col=mix(gold,pale,.38+.35*sin(clockSec*6.-p*4.));
  }else if(way>3.5){
    float rect=max(abs(at.x)*.78,abs(at.y));
    float frame=band(rect-.47,.019)*smoothstep(.16,.28,min(abs(at.x),abs(at.y)));
    float lens=band(r-.235,.03)+.57*band(r-.143,.013);
    float ring=band(r-.88,.026)*(.7+.3*sin(clockSec*4.));
    a=max(.88*ring,max(frame,lens));
    col=mix(gold,pale,frame+.45*lens);
  }else if(way>2.5){
    // Arrow always indicates the car's final nose, including reverse bays.
    vec2 q=abs(at);
    float box=max(q.x/.53,q.y/.93);
    float outer=band(box-.96,.023);
    float dashed=band(box-.88,.01)*step(.39,fract((q.x+q.y)*7.));
    float arrow=band(at.y+q.x*.94-.81,.042)*(1.-smoothstep(.226,.24,q.x));
    arrow=max(arrow,band(at.x,.035)*(1.-smoothstep(.232,.24,abs(at.y-.537))));
    float corner=step(.38,q.x)*step(.674,q.y);
    a=max(.13*(1.-step(.96,box)),max(.96*outer+.73*dashed,arrow));
    col=mix(gold,pale,max(arrow,corner));
  }else if(way>.5){
    if(way>1.5)gold=vec3(.32,.943,.825);
    float scan=fract(clockSec*.79);
    float az=atan(at.y,at.x);
    float wedge=smoothstep(.17,.25,abs(sin(4.*az)));
    float dash=smoothstep(-.35,.25,cos(24.*az+clockSec*1.67));
    float ring=band(r-.825,.024)+band(r-.892,.04)*wedge;
    float halo=band(r-.987,.014)*dash;
    a=.137*(1.-smoothstep(.38,.82,r))+.79*ring+.55*halo;
    a+=.35*band(r-.36-.459*scan,.017)*(1.-scan);
    float m=abs(at.x)+abs(at.y);
    float icon=band(m-.36,.021)+band(m-.225,.045);
    a=max(a,icon*.82);
    col=mix(gold,pale,clamp(halo+icon,0.,1.));
  }else{
    float strip=band(at.y,.085)*(1.-smoothstep(.94,1.,abs(at.x)));
    vec3 base=dark;
    if(terminal>.5){
      float checker=mod(floor(at.x*15.)+floor(at.y*16.),2.);
      base=mix(dark,pale,checker);
    }
    float rim=band(abs(at.y)-.093,.012);
    a=strip*(terminal>.5?.93:.42);
    if(terminal<.5){
      float dash=band(fract(at.x*8.+.5)-.5,.302);
      rim+=band(at.y,.025)*dash;
    }
    rim*=1.-smoothstep(.95,1.,abs(at.x));
    a=max(a,.84*rim);
    col=mix(base,gold,clamp(rim,0.,1.));
    if(terminal<.5){
      // The V points down the outgoing leg, even at a hairpin.
      float c=cos(angleOut),s=sin(angleOut);
      vec2 p=mat2(c,s,-s,c)*at;
      float d=p.y+abs(p.x)*.56;
      float edge=1.-smoothstep(.42,.449,abs(p.x));
      float pulse=sin(clockSec*5.-d*8.);
      float lines=max(band(d-.485,.083),band(d-.193,.068))*edge;
      float border=max(band(d-.485,.113),band(d-.193,.098))*edge;
      col=mix(col,dark,border);
      col=mix(col,mix(gold,pale,.45+.45*pulse),lines);
      a=max(a,max(.59*border,.94*lines));
    }
  }
  if(a<.003)discard;
  gl_FragColor=vec4(col,min(1.,a)*strength);
}`

type Library={
  posts:T.BufferGeometry[]; end:T.BufferGeometry
  desk:T.BufferGeometry[]; case:T.BufferGeometry; bag:T.BufferGeometry
  cone:T.BufferGeometry;ceramic:T.BufferGeometry
  freight:Record<string,T.BufferGeometry>
}
function library(city:City):Library{
  const factory=(fn:(g:Build)=>void)=>shape(city,fn)
  const posts:T.BufferGeometry[]=[]
  for(const water of [false,true])for(const finish of [false,true])for(const side of sides){
    posts.push(factory(g=>post(g,side,finish,water)))
  }
  const end=factory(g=>{
    // A checkered silk band suspended between the finish posts.
    for(let i=0;i<24;i++)for(let j=0;j<3;j++){
      const at=(i:number,j:number):Pt=>[i/12-1,3.04-j*.107-.092*sin(i*PI/24),.016*sin(i*.8)]
      g.quad(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1),(i+j)%2?ink:silk,K.cloth)
    }
    for(const y of [3.052,2.708])for(let i=0;i<24;i++){
      const p=(j:number):Pt=>[j/12-1,y-.092*sin(j*PI/24),.017*sin(j*.8)]
      g.rod(p(i),p(i+1),.011,amber,K.lamp)
    }
  })
  const desk=[false,true].flatMap(water=>[false,true].map(receive=>factory(g=>station(g,receive,water))))
  return {posts,end,desk,case:factory(parcel),bag:factory(g=>{parcel(g);harness(g)}),
    cone:factory(cone),ceramic:factory(celadon),
    freight:{porcelain:factory(porcelainStand),ice:factory(iceBox),
      tea:factory(g=>{teaBasket(g);harness(g)}),meal:factory(g=>{mealCase(g);harness(g)})}}
}
const divisions=18
function pad(){
  const pts:number[]=[],uv:number[]=[],idx:number[]=[]
  for(let j=0;j<=divisions;j++)for(let i=0;i<=divisions;i++){
    const n=pts.length/3
    const x=i*2/divisions-1,z=j*2/divisions-1
    pts.push(x,0,z);uv.push(x,z)
    if(i&&j)idx.push(n-1,n,n-divisions-1,n-1,n-divisions-1,n-divisions-2)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pts,3).setUsage(T.DynamicDrawUsage))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('valid',new T.Float32BufferAttribute(pts.length/3,1).setUsage(T.DynamicDrawUsage))
  g.setIndex(idx)
  return g
}
function sampleHeight(city:City,p:Pt,x:number,z:number,water:boolean){
  if(water)return p[1]
  const h=city.space.ground(x,z,p[1]+.48,undefined,false)
  if(!h.body||abs(h.height-p[1])>.71||h.body.feature==='prop'&&abs(h.height-p[1])>.1||h.body.feature==='tree')return NaN
  return h.height
}
const heading=(a:Pt,b:Pt,otherwise:number)=>{
  const x=b[0]-a[0],z=b[2]-a[2]
  return abs(x)+abs(z)>.045?atan2(x,z):otherwise
}

class Gate {
  group=new T.Group()
  private strength={value:1}
  private selected={value:1}
  private terminal={value:0}
  private way={value:0}
  private angleOut={value:0}
  private legs:T.Mesh<T.BufferGeometry,T.ShaderMaterial>[]
  private banner:T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  private stand:T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  private pickupCase:T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  private pickupVase:T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  private decal:T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  private last=''
  private since=0
  private heading=0
  private width=1
  private water=false
  private baseHeight=0
  constructor(private city:City,private geo:Library,private order:number){
    const {u,scenery}=city.studio
    const {ambientTint,highTint,sunDir,clockSec,viewMode,mirrorPass}=u
    const common={clockSec,viewMode,strength:this.strength,selected:this.selected}
    const metal=new T.ShaderMaterial({
      uniforms:{...common,ambientTint,highTint,sunDir},vertexShader:gateVert,fragmentShader:gateFrag,
      transparent:true,depthWrite:order===0,side:T.DoubleSide,forceSinglePass:true
    })
    this.legs=geo.posts.slice(0,2).map(g=>new T.Mesh(g,metal))
    this.banner=new T.Mesh(geo.end,metal)
    this.stand=new T.Mesh(geo.desk[0],scenery)
    this.pickupCase=new T.Mesh(geo.case,scenery)
    this.pickupCase.position.set(0,.776,-.041)
    this.pickupVase=new T.Mesh(geo.ceramic,scenery)
    this.pickupVase.position.y=.056
    this.pickupCase.add(this.pickupVase)
    this.stand.add(this.pickupCase)
    const floor=new T.ShaderMaterial({
      uniforms:{...common,mirrorPass,terminal:this.terminal,way:this.way,angleOut:this.angleOut},
      vertexShader:floorVert,fragmentShader:floorFrag,
      transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-1
    })
    this.decal=new T.Mesh(pad(),floor)
    this.decal.frustumCulled=false
    this.decal.renderOrder=9-order
    for(const m of [...this.legs,this.banner])m.renderOrder=13-order
    this.group.add(...this.legs,this.banner,this.decal,this.stand)
    this.group.name='赛道引导 '+(order+1)
    this.group.visible=false
  }
  hide(){this.group.visible=false;this.last=''}
  private terrain(p:Pt,span:number,a:number,water:boolean){
    const c=cos(a),s=sin(a),geo=this.decal.geometry
    const xyz=geo.getAttribute('position'),valid=geo.getAttribute('valid'),uv=geo.getAttribute('uv')
    for(let k=0;k<uv.count;k++){
      const u=span*uv.getX(k),v=span*uv.getY(k)
      const y=sampleHeight(this.city,p,p[0]+u*c+v*s,p[2]-u*s+v*c,water)
      const ok=Number.isFinite(y)
      xyz.setXYZ(k,u,(ok?y-p[1]:0)+(water?.126:.061),v)
      valid.setX(k,ok?1:0)
    }
    xyz.needsUpdate=true;valid.needsUpdate=true
  }
  private placeDesk(p:Pt,a:number,width:number,water:boolean,pickup:boolean){
    const space=this.city.space
    let best=-Infinity
    this.stand.visible=false
    for(const s of sides)for(const offset of [0,.65,-.65,1.33,-1.33]){
      const side=s*(width+.195),u=side*cos(offset),v=-side*sin(offset)+(pickup?.85:0)
      const x=p[0]+u*cos(a)+v*sin(a),z=p[2]+v*cos(a)-u*sin(a)
      const base=sampleHeight(this.city,p,x,z,water)
      if(!Number.isFinite(base)||space.obstacle(x,base+.101,z,.482,1.59))continue
      const score=-abs(offset)-abs(base-p[1])*2
      if(score<=best)continue
      best=score
      this.stand.position.set(u,base-p[1]-(water?0:.042),v)
      this.stand.rotation.y=offset+s*.67
      this.stand.visible=true
    }
  }
  show(run:RunView,time:number,origin:T.Vector3){
    const {course}=run,pickup=run.phase==='pickup',i=run.index+this.order
    const cp=course.points[i]
    if(((pickup||course.rule==='photo'||course.rule==='parking')&&this.order>0)||(!pickup&&!cp)){this.hide();return}
    const p=pickup?course.start:cp.pos
    const dx=p[0]-origin.x,dz=p[2]-origin.z,d=hypot(dx,dz)
    const water=course.vehicle==='boat',foot=course.vehicle==='foot'
    const far=this.order===0?320:this.order===1?142:104
    if(d>far){this.hide();return}
    const finish=!pickup&&i===course.points.length-1
    const delivery=course.kind==='delivery'&&(pickup||!cp.through)
    const photo=course.rule==='photo',park=cp.parking
    const slalom=course.rule==='slalom'&&!finish
    const stamp=course.id+'|'+(pickup?'pickup':i)
    if(stamp!==this.last){
      this.since=time;this.last=stamp
      const from=pickup?course.start:i===0?course.start:course.points[i-1].pos
      const to=pickup?course.points[0]?.pos:course.points[i+1]?.pos
      const a=park?.yaw??(slalom?PI/2:heading(from,p,course.yaw))
      this.heading=a;this.water=water
      this.angleOut.value=to?heading(p,to,a)-a:0
      this.group.position.fromArray(p)
      this.group.rotation.y=a
      const radius=pickup?run.target.radius:cp.radius
      const width=this.width=delivery?clamp(radius,.83,3.9):clamp(radius,foot?.76:water?1.65:1.18,water?5.4:foot?2.6:4.55)
      this.terminal.value=finish?1:0
      this.way.value=delivery?(pickup?1:2):cp.airborne?5:photo?4:park?3:0
      this.terrain(p,park?parkingSpan(course.vehicle):width,a,water)
      const space=this.city.space
      const ideal=foot?2.32:water?2.86:course.vehicle==='cycle'?2.57:3.33
      const cap=space.ceiling(p[0],p[2],p[1]+.54,.71)
      const top=this.baseHeight=min(ideal,max(.47,cap-p[1]-.17))
      const useBridge=finish&&!delivery&&!photo&&!park&&top>1.87
      this.banner.visible=useBridge
      if(useBridge)this.banner.scale.set(width,top/3.04,1)
      for(let j=0;j<2;j++){
        const side=sides[j],u=side*width
        const x=p[0]+u*cos(a),z=p[2]-u*sin(a)
        const y=sampleHeight(this.city,p,x,z,water)
        const leg=this.legs[j]
        leg.visible=!delivery&&!photo&&!park
        const floorY=Number.isFinite(y)?y-p[1]:0
        leg.geometry=slalom?this.geo.cone:this.geo.posts[(water?4:0)+(finish?2:0)+j]
        leg.position.set(u,floorY,0)
        const w=foot?.69:course.vehicle==='cycle'?.83:1
        leg.scale.set(w,slalom?1.08:max(.19,top-floorY)/3.04,w)
      }
      this.stand.visible=false
      if(delivery&&!this.order){
        this.stand.geometry=this.geo.desk[(water?2:0)+(pickup?0:1)]
        this.pickupCase.visible=pickup
        this.pickupCase.geometry=this.geo.freight[course.rule??'']??this.geo.case
        this.pickupVase.visible=course.rule==='porcelain'
        this.placeDesk(p,a,width,water,pickup)
      }
    }
    if(this.water){
      this.group.position.y=p[1]+.021*sin(time*2.4+p[0]*.3)
    }
    const appear=smooth(0,.21,time-this.since)
    const near=this.order===0
    const cover=near?.67+.33*appear:appear
    this.selected.value=near?.53+.47*appear:0
    this.strength.value=cover*(near?1:this.order===1?.46:.265)*(1.-smooth(.68*far,far,d))
    this.group.visible=this.strength.value>.004
  }
  get headingAndWidth(){return {yaw:this.heading,radius:this.width,height:this.baseHeight}}
}

// Eject a pair of folded paper fans from the last crossed posts. This is
// deliberately world-space: they stay on the completed gate during a turn.
const scatterVert=`
attribute vec4 seed;
attribute vec3 ink;
uniform float age,spread,finish,viewMode,mirrorPass;
varying vec4 shade;
void main(){
  float side=seed.x;
  float u=clamp((age-.08*seed.y)*1.12,0.,1.);
  float t=u*(.72+.41*finish);
  vec3 p=vec3(side*spread*(1.-u*(.17+.73*seed.z)),.31+seed.w*.61,0.);
  p.y+=t*(2.74+2.89*seed.y+finish*1.08)-4.51*t*t;
  p.z+=t*(.11+4.38*seed.w);
  p.x+=.092*sin(t*12.+seed.y*8.);
  vec4 v=modelViewMatrix*vec4(p,1.);
  float a=seed.y*6.28+u*(5.+seed.w*9.);
  vec2 size=vec2(.015+.032*abs(cos(1.9*a)),.047+.064*seed.z);
  v.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*(position.xy*size)*(1.+finish*.17);
  shade=vec4(ink,smoothstep(.0,.057,u)*(1.-smoothstep(.45,1.,u))*smoothstep(.55,1.93,-v.z));
  gl_Position=projectionMatrix*v;
  if(viewMode>.5||mirrorPass>.5||shade.a<=.003)gl_Position=vec4(2.,2.,2.,1.);
}`
const scatterFrag=`
varying vec4 shade;
void main(){gl_FragColor=shade;}`
function pennants(city:City){
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([-.8,-1,0,.83,-1,0,1,1,0,-1,.87,0],3))
  g.setIndex([0,1,2,0,2,3])
  const rng=random(37331),seed:number[]=[],ink:number[]=[]
  for(let i=0;i<76;i++){
    seed.push((i%2)*2-1,rng(),rng(),rng())
    ink.push(...[[1,.81,.214],[1,.96,.81],[.26,.88,.804],[1,.525,.12],[.98,.925,.69]][i%5])
  }
  g.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seed),4))
  g.setAttribute('ink',new T.InstancedBufferAttribute(new Float32Array(ink),3))
  const {viewMode,mirrorPass}=city.studio.u
  const material=new T.ShaderMaterial({
    uniforms:{age:{value:1},finish:{value:0},spread:{value:2},viewMode,mirrorPass},
    vertexShader:scatterVert,fragmentShader:scatterFrag,side:T.DoubleSide,
    transparent:true,depthWrite:false,forceSinglePass:true
  })
  const mesh=new T.Mesh(g,material)
  mesh.frustumCulled=false;mesh.renderOrder=15;mesh.visible=false
  return {mesh,pending:false,born:-3,life:1}
}
type Carrier=DriverView&{rig?:{root:T.Object3D}}
export class CourseMarkers {
  private readonly root=new T.Group()
  private readonly gates:Gate[]=[]
  private readonly effects:ReturnType<typeof pennants>[]
  private readonly holder=new T.Group()
  private readonly shoulder?:T.Object3D
  private readonly subject?:T.Object3D
  private pack:T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  private vase:T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  private readonly lib:Library
  private cursor=0
  private carrier:Carrier|null=null
  private socket?:T.Object3D
  constructor(private city:City,actor?:Kisaki){
    const lib=this.lib=library(city)
    this.root.name='山海行 · 赛道与站点'
    for(let i=0;i<3;i++){
      const gate=new Gate(city,lib,i)
      this.gates.push(gate)
      this.root.add(gate.group)
    }
    this.effects=[pennants(city),pennants(city)]
    for(const e of this.effects)this.root.add(e.mesh)
    this.subject=actor?.root
    this.shoulder=actor?.bones[7]
    this.pack=new T.Mesh(lib.case,city.studio.scenery)
    this.vase=new T.Mesh(lib.ceramic,city.studio.scenery)
    this.vase.position.y=.056
    this.pack.add(this.vase)
    this.holder.name='随行包裹'
    this.holder.add(this.pack);this.root.add(this.holder)
    this.holder.visible=false
    this.root.visible=false
    city.dynamic.add(this.root)
  }
  pass(pos:Pt,finish:boolean){
    const e=this.effects[this.cursor++%this.effects.length]
    const {yaw,radius}=this.gates[0].headingAndWidth
    e.life=finish?1.16:.71;e.pending=true
    e.mesh.position.fromArray(pos)
    e.mesh.rotation.y=yaw
    e.mesh.material.uniforms.spread.value=radius*.95
    e.mesh.material.uniforms.finish.value=finish?1:0
    e.mesh.geometry.instanceCount=finish?76:27
  }
  private cargo(run:RunView,w:Walker,vehicle:Carrier|null,eye:boolean){
    const anchor=this.holder,pack=this.pack
    anchor.visible=false
    if(eye||w.motion.transfer)return
    if(vehicle!==this.carrier){
      this.carrier=vehicle
      const root=vehicle?.rig?.root
      this.socket=root?.getObjectByName('车身与内饰')?.parent??root
    }
    const attach=vehicle?this.socket:this.shoulder??this.subject
    if(attach){
      attach.updateWorldMatrix(true,false)
      anchor.position.setFromMatrixPosition(attach.matrixWorld)
      anchor.quaternion.setFromRotationMatrix(attach.matrixWorld)
    }else{
      anchor.position.copy(vehicle?.pos??w.pos)
      anchor.rotation.set(0,vehicle?.yaw??w.yaw,0)
    }
    anchor.visible=true
    pack.geometry=this.lib.freight[run.course.rule??'']??(vehicle?this.lib.case:this.lib.bag)
    this.vase.visible=run.course.rule==='porcelain'
    if(this.vase.visible)this.vase.rotation.set((run.tilt??0)*.39,0,(run.sway??0)*.43)
    pack.rotation.set(0,0,0)
    switch(vehicle?.kind){
      case 'mini':
        pack.position.set(0,1.058,-1.097);pack.scale.setScalar(1.14);break
      case 'sedan':case 'patrol':
        pack.position.set(0,.893,-1.739);pack.scale.setScalar(1.23);pack.rotation.x=.026;break
      case 'cycle':
        pack.position.set(0,.831,-.554);pack.scale.setScalar(.771);break
      case 'boat':
        pack.position.set(-.257,.346,-1.047);pack.scale.setScalar(1.104);break
      default:
        pack.position.set(0,this.shoulder?-.236:.794,-.235)
        pack.scale.setScalar(.745);pack.rotation.x=-.063
    }
  }
  update(time:number,run:RunView|null,walker:Walker,vehicle:DriverView|null,firstPerson:boolean,visible:boolean){
    if(run?.phase==='failed')run=null
    let alive=!!run
    for(const e of this.effects){
      if(e.pending){e.born=time;e.pending=false}
      const u=(time-e.born)/e.life
      e.mesh.visible=u>=0&&u<1
      if(e.mesh.visible){e.mesh.material.uniforms.age.value=u;alive=true}
    }
    this.root.visible=visible&&alive
    if(!run){
      for(const gate of this.gates)gate.hide()
      this.holder.visible=false
      this.carrier=null;this.socket=undefined
      return
    }
    if(!visible)return
    for(const gate of this.gates)gate.show(run,time,vehicle?.pos??walker.pos)
    if(run.carrying)this.cargo(run,walker,vehicle,firstPerson)
    else this.holder.visible=false
  }
}
