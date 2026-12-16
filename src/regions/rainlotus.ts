import type { City } from '../city'
import { Build, GeometrySet, K } from '../geometry'
import { abs, blend, cos, half, hypot, max, min, mix, PI, sat, sin, smooth, TAU, tint, type Pt, type XZ } from '../math'
import scenicVertex from '../shaders/static.vert?raw'
import {poolBed} from '../lotus-hardware'

// ‘鹤汀承露’. The pool, eight fluted glass leaves and the bird all share a
// vertical centreline. Angles are measured from the front of the sculpture.
const x0=44,z0=-43.65,datum=.041,bearing=-.553,level=.485
const milk=0xfffaeb,pearl=0xe8ebde,ash=0xa4b3b2,slate=0x486069,ink=0x1c3037,
  brass=0xbf8842,gilt=0xf4cb79,edge=0xffe6a1,patina=0x427071,porcelain=0x96d8c4
const sides=[-1,1]
const unit=(v:Pt):Pt=>{
  const mag=hypot(...v)||1
  return [v[0]/mag,v[1]/mag,v[2]/mag]
}
const add=(p:Pt,n:Pt,r=1):Pt=>[p[0]+n[0]*r,p[1]+n[1]*r,p[2]+n[2]*r]
const cross=(a:Pt,b:Pt):Pt=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const sub=(a:Pt,b:Pt):Pt=>add(a,b,-1)
const polar=(r:number,y:number,a:number):Pt=>[r*sin(a),y,r*cos(a)]
type Patch=(u:number,v:number)=>Pt
type Paint=number|((u:number,v:number)=>number)
type Path=(t:number)=>Pt

// Sample each parametric surface once. Shared grid vertices carry consistent
// tangent normals, even where the gilded rim curls tightly over the underside.
function surface(g:Build,n:number,m:number,fn:Patch,color:Paint,k:number,reverse=false,wrap=false){
  const cols=m+1
  const points:Pt[]=[],shades:number[]=[],normals:Pt[]=[],uv:XZ[]=[]
  for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
    const a=i/n,b=j/m
    points.push(fn(a,b))
    shades.push(typeof color==='number'?color:color(a,b))
    uv.push([a,b])
  }
  for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
    const t=cols*i+j
    const p=sub(points[i===n?t:t+cols],points[i===0?t:t-cols])
    const q=sub(points[j===m?(wrap?t+1-m:t):t+1],points[j===0?(wrap?t+m-1:t):t-1])
    normals.push(unit(reverse?cross(q,p):cross(p,q)))
  }
  const batch=g.geo.get(g.x,g.z,g.level),start=batch.count
  for(let i=0;i<points.length;i++){
    const p=g.p(...points[i]),v=normals[i]
    batch.point(...p,g.c*v[0]+g.s*v[2],v[1],g.c*v[2]-g.s*v[0],shades[i],k,uv[i][0],uv[i][1])
  }
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){
    const a=start+i*cols+j,b=a+cols
    if(reverse){batch.face(a,a+1,b);batch.face(a+1,b+1,b)}
    else {batch.face(a,b,a+1);batch.face(a+1,b,b+1)}
  }
}
function spline(nodes:Pt[]):Path{
  return t=>{
    const f=sat(t)*(nodes.length-1),i=min(nodes.length-2,Math.floor(f)),q=f-i
    const a=nodes[max(0,i-1)],b=nodes[i],c=nodes[i+1],d=nodes[min(i+2,nodes.length-1)]
    const nth=(k:number)=>b[k]+.5*q*(c[k]-a[k]+q*(2*a[k]-5*b[k]+4*c[k]-d[k]+q*(3*(b[k]-c[k])+d[k]-a[k])))
    return [nth(0),nth(1),nth(2)]
  }
}
type Size=number|((u:number)=>number)
// Parallel transport a cross section along a curved spine. The same frames
// also locate decorative fillets on the neck and the crest of the wings.
function sweep(g:Build,path:Path,radius:Size,color:Paint,k:number,n:number,m:number,up:Pt=[1,0,0],aspect=1){
  const p:Pt[]=[],x:Pt[]=[],y:Pt[]=[]
  for(let i=0;i<=n;i++){
    const u=i/n,dir=unit(sub(path(min(1,u+.001)),path(max(0,u-.001))))
    let t=cross(dir,up)
    if(hypot(...t)<.01)t=cross(dir,abs(dir[1])>.72?[0,0,1]:[0,1,0])
    const axis=unit(t)
    up=unit(cross(axis,dir))
    x.push(up);y.push(axis);p.push(path(u))
  }
  const at=(u:number,a:number,d=0)=>{
    const i=Math.round(u*n)
    const r=(typeof radius==='number'?radius:radius(u))+d
    return add(add(p[i],x[i],r*cos(a)),y[i],r*aspect*sin(a))
  }
  surface(g,n,m,(u,v)=>at(u,TAU*v),color,k,true,true)
  return at
}
function fillet(g:Build,n:number,p:Path,q:Path,color:number,k:number=K.gold){
  let a=p(0),b=q(0)
  for(let i=1;i<=n;i++){
    const c=p(i/n),d=q(i/n)
    g.quad(a,c,d,b,color,k)
    a=c;b=d
  }
}
type Section=[number,number,number,number?]
function turned(g:Build,rows:Section[],n=64){
  // Each row names the material of the band rising from that station.
  for(let i=1;i<rows.length;i++){
    const [r0,y0,c,k=K.panel]=rows[i-1],[r1,y1]=rows[i]
    const normal=(a:number):Pt=>unit([(y1-y0)*sin(a),r0-r1,(y1-y0)*cos(a)])
    for(let j=0;j<n;j++){
      const a=j*TAU/n,b=(j+1)*TAU/n,u=j*TAU*r0/n,v=(j+1)*TAU*r0/n
      const na=normal(a),nb=normal(b)
      g.quad(polar(r0,y0,a),polar(r0,y0,b),polar(r1,y1,b),polar(r1,y1,a),c,k,
        [[u,y0],[v,y0],[v,y1],[u,y1]],[na,nb,nb,na])
    }
  }
}

function basin(city:City,g:Build){
  // The shallow basin stays one traversable step below the coping, so an
  // avatar walking back out never gets pushed across the full width of it.
  const pale=0xe7e3d3,foot=0x6e868b,bed=.359
  turned(g,[
    [4.66,-.024,foot],[4.66,.074,0xa5b4b2],[4.605,.127,pale],
    [4.43,.127,brass,K.gold],[4.394,.127,0xbbc7bf],[4.262,.127,slate],[4.262,.208,0x98aca9],
    [4.215,.257,pale],[4.046,.257,ink],[4.046,.294,brass,K.gold],[4.077,.307,0x365a5f],
    [4.077,.481,gilt,K.gold],[4.109,.492,slate],[4.109,.506,ash],
    [4.176,.554,pale],[4.176,.594,milk],[4.13,.635,pale],[3.77,.635,pearl],
    [3.711,.594,0x94aca7],[3.711,.428,0x476b6c],[3.662,bed,0x437676]
  ],96)
  g.disc(0,0,0,4.66,.127,'ground','paving')
  g.disc(0,.126,0,4.262,.131,'ground','paving')
  // Separate the walkable overhang from the narrower drum below it.
  // The capsule can descend past the lip without catching on the stone.
  const rim=g.disc(0,.255,0,4.171,.38,'ground','stone')
  rim.cap=(x,z)=>datum+(hypot(x-x0,z-z0)<3.703?bed:.635)
  rim.solid=false
  const drum=g.disc(0,.255,0,4.038,.23,'ground','stone')
  drum.cap=(x,z)=>datum+(hypot(x-x0,z-z0)<3.703?bed:.485)
  // Radial stone cuts, spaced copper dowels and a fine waterline inlay.
  const d=g.detail(2)
  for(let i=0;i<32;i++){
    const a=i*TAU/32
    const f=d.at(0,0,0,a)
    f.flat(0,.129,4.435,.01,.341,foot)
    f.flat(0,.637,3.949,.012,.37,0x849899)
    if(i%2===0){
      f.at(0,.64,3.939,PI*.25).flat(0,0,0,.122,.122,brass,K.gold)
      f.at(0,.643,3.939,PI*.25).flat(0,0,0,.081,.081,patina,K.car)
      f.post(0,.642,3.939,.024,.006,gilt,8,K.gold)
    }
    // A continuous carved double wave wraps around the dark stone belt.
    for(const offset of [0,PI])fillet(f,10,t=>polar(4.082,.382+.043*sin(TAU*t+offset),t*TAU/32),
      t=>polar(4.082,.397+.043*sin(TAU*t+offset),t*TAU/32),offset===0?0xd5b379:0x7da6a0,K.car)
    if(i%4===0){
      f.bevel(0,.293,4.084,.138,.206,.047,slate,K.car,.016)
      f.bevel(0,.316,4.112,.084,.157,.016,0xffdb92,K.lamp,.008)
    }
    const floor=(r:number,t:number)=>polar(r,bed,a+t*TAU/32)
    g.quad(floor(.63,0),floor(3.68,0),floor(3.68,1),floor(.63,1),i%2===0?0x497f80:0x568e8b)
    d.quad(polar(1.46,bed+.002,a+PI/32),polar(2.78,bed+.002,a+.051*TAU/32),polar(3.52,bed+.002,a+PI/32),polar(2.78,bed+.002,a+.949*TAU/32),0x80aea5)
  }
  for(const r of [3.843,4.04])turned(d,[[r,.638,0xcfaa6e,K.gold],[r-.023,.638,0]],96)
  for(const angle of [0,PI]){
    const f=g.at(0,0,0,angle)
    city.action(f,'sit','池畔小憩',[0,.635,4.033],0,[0,0,5.157],1.55)
  }
}

// The collector above the water rotates on a recessed bronze race. The
// glass flower, the drain spouts and the supporting core remain stationary.
function pedestal(city:City,g:Build){
  turned(g,[
    [1.44,.303,slate],[1.44,.504,0x879790],[1.375,.613,0xc2cabc],
    [1.21,.652,brass,K.gold],[1.21,.7,patina,K.car],[.86,.7,ink],
    [.79,.858,0x8c693c,K.gold],[.923,1.057,brass,K.gold],[.93,1.139,porcelain,K.car],
    [.674,1.308,patina,K.car],[.541,1.58,brass,K.gold],[.712,1.842,edge,K.gold],
    [.725,1.886,0x346462,K.car],[.703,1.909,0]
  ],64)
  g.post(0,1.889,0,.707,.03,0x426a65,48,K.car)
  g.disc(0,.303,0,1.407,.381,'prop','stone').noClimb=true
  g.disc(0,.663,0,1.008,1.237,'prop','metal').noClimb=true
  for(let i=0;i<16;i++){
    const a=TAU*i/16,f=g.at(0,0,0,a)
    f.post(0,1.91,.581,.06,.013,brass,10,K.gold)
    f.oval(0,1.93,.581,.045,.021,.045,i%2?0x98cfb6:0xf8e1aa,K.lamp,8,4)
  }
  const rotor=city.moving(g.at(0,.853,0),local=>{
    turned(local,[[.913,-.148,brass,K.gold],[.998,-.12,ink],[.998,.124,gilt,K.gold],[.919,.148,0]],48)
    for(let i=0;i<12;i++){
      const f=local.at(0,0,0,TAU*i/12)
      const scoop:Patch=(u,v)=>polar(.997+.171*sin(PI*v)*(.66+.34*sin(PI*u)),
        (u-.5)*(.037+.205*sin(v*PI)**.66),.519*v+.084*sin(v*PI)*u)
      surface(f,4,8,scoop,(u,v)=>blend(0x21535a,porcelain,.75*u+.15*v),K.car)
      sweep(f,t=>scoop(.98,t),.011,gilt,K.gold,8,5)
      f.oval(.315,-.003,1.108,.034,.041,.038,i%3===0?0xffdb98:porcelain,K.lamp,7,4)
    }
  }).children[0]
  rotor.name='承露 · 回水轮'
  const rotate=()=>{
    const t=city.studio.u.clockSec.value
    rotor.rotation.y=t*.139+.027*sin(t*1.2)
    rotor.updateMatrixWorld(true)
  }
  rotor.onBeforeRender=rotate
  rotor.onBeforeShadow=rotate
}

// Real leaves break the symmetry of the cast leaves. The radial split is
// left open and the outer edge just grazes the water.
function lilies(g:Build){
  const d=g.detail(2)
  const leaf=(frame:Build,r:number,warm:boolean)=>{
    const at:Patch=(u,v)=>{
      const a=.123+(TAU-.246)*v,q=.004+r*u*(1+.039*sin(a*5.12))
      return [.954*sin(a)*q,.008+r*(.075+.094*sin(a*3+2))*u*u,cos(a)*q]
    }
    const low=warm?0x4c7651:0x2e7060
    surface(frame,4,20,at,(u,v)=>blend(low,warm?0xbbcf76:0x8bb879,.176+.523*u+.091*cos(TAU*v*5)),K.panel)
    for(let i=1;i<10;i++){
      const line=(w:number):Path=>u=>add(at(u*.883+.073,i/10+w*(1-.84*u)),[0,.004,0])
      fillet(frame,4,line(-.008),line(.008),0x93bf7e,K.panel)
    }
  }
  for(const [a,r,w]of [[-.39,3.228,1.09],[1.216,3.106,.859],[-2.756,3.07,.93],[2.777,2.916,.77]]){
    const origin=polar(r,level,a)
    const f=d.at(...origin,a+.153)
    leaf(f.at(.189*w,0,.053,.463+a),.259*w,true)
    leaf(f.at(-.228*w,0,-.017,-.919+a),.195*w,false)
    if(w<.82)continue
    leaf(f.at(-.041,.003,-.247,2.69),.157*w,false)
    const flower=f.at(-.063,.012,.069,a)
    for(let i=0;i<13;i++){
      const open=i<8,petal=flower.at(0,0,0,open?i*PI/4:(i-8)*TAU/5+.219)
      const at:Patch=(u,v)=>{
        const q=sin(PI*u)**.64,l=2*v-1
        return [(.001+.052*q)*l*w,w*(.014+u*u*(open?.085:.143)+l*l*q*.026),w*(.009+u*(open?.164:.088))]
      }
      surface(petal,5,4,at,(u,v)=>blend(0xfff3d5,0xf4758e,sat(u*u*.866+.12*abs(v*2-1))),K.car)
    }
    flower.oval(0,.047,0,.045,.047,.045,0xffc354,K.gold,9,5)
    for(let j=0;j<6;j++){
      const a=j*TAU/6
      flower.oval(.029*sin(a),.084,.029*cos(a),.008,.014,.008,edge,K.lamp,5,3)
    }
  }
}

const poolKind=91,jetKind=92,crystalKind=93
const glaze=`
varying vec3 vWorld,vN,vPigment;
varying vec2 vUv;
flat varying int kind;
uniform vec3 bowl;
uniform float turn;
void main(){
  vec3 d=vWorld-bowl;
  vec3 view=normalize(cameraPosition-vWorld);
  float dist=length(cameraPosition-vWorld);
  vec3 n=normalize(vN);
  if(dot(n,view)<0.)n=-n;
  float ndl=max(0.,dot(n,sunDir));
  float sun=occlusion()*sunlightAt(vWorld);
  float studio=artWeight(0.),cel=artWeight(1.),film=artWeight(2.);
  float mineral=artWeight(3.),wash=artWeight(4.),realism=artWeight(5.);
  float pearl=artWeight(6.),scroll=artWeight(7.);
  float drawn=cel+mineral+wash+pearl+scroll;
  float power=1.-blackout;
  // A fluted petal can span many shadow texels. Remap visibility together
  // with its normal so the blue shadow remains a single shape in cel mode.
  float direct=(.39+.61*ndl)*sun;
  float aa=clamp(fwidth(direct)*.64,.027,.186);
  float plane=smoothstep(.56-aa,.56+aa,direct);
  float shade=mix(direct,.18+.74*plane,cel);
  shade=mix(shade,.18+.72*smoothstep(.12,.62,direct),mineral);
  shade=mix(shade,.21+.67*direct,wash);
  shade=mix(shade,.32*direct+.58*smoothstep(.23,.39,direct),studio);
  shade=mix(shade,.086+.89*direct,film);
  shade=mix(shade,.16+.61*smoothstep(.28-aa,.6+aa,direct)+.173*plane,pearl);
  vec3 lit=mix(ambientTint,highTint,shade);
  float grazing=1.-clamp(dot(n,view),0.,1.);
  float rim=grazing*grazing;
  float back=smoothstep(.24,.92,-dot(sunDir,view))*sun*(1.-night);
  vec3 ray=reflect(-view,n);
  float glint=max(0.,dot(ray,sunDir));
  float coarse=smoothstep(16.,49.,dist)+viewMode;
  float detail=1.-clamp(coarse,0.,1.)*artMix;
  vec3 color;
  float alpha;
  if(kind==${poolKind}){
    // Every one of the eight spouts ends at the exact centre of a ripple.
    float a=mod(atan(d.x,d.z)-turn+.39269908,.78539816)-.39269908;
    float r=length(d.xz);
    vec2 delta=vec2(sin(a)*r,cos(a)*r-3.228);
    float impact=length(delta);
    vec2 q=d.xz*5.;
    float t=clockSec;
    float u=wind(q+vec2(t*.42,-t*.3));
    vec2 roll=vec2(-t*.66,t*.37);
    float v=drawn>=1.?0.:wind(2.8*q+roll);
    if(drawn>0.)v=mix(v,wind(1.11*q+roll),drawn);
    float rainRing=rain>.01?splashPattern(vWorld.xz,t*1.31)*rain:0.;
    float phase=impact*31.-t*5.3;
    float crest=drawn>=1.?0.:sin(phase+.87*v);
    if(drawn>0.)crest=mix(crest,sin(.61*phase+.28*v),drawn);
    float ripple=crest*exp(-2.8*impact)+.41*rainRing;
    float foam=(1.-smoothstep(.049,.216,impact+.043*(u-.5)))*(.53+.33*v);
    float well=1.-smoothstep(1.3,2.42,r);
    vec2 drift=vec2((u-.5)*.29,(v-.5)*.21)*detail*(1.-drawn);
    vec3 m=normalize(vec3(drift.x+delta.x*ripple,1.,drift.y+delta.y*ripple));
    vec3 ref=reflect(-view,m);
    vec3 deep=mix(vec3(.116,.409,.429),vec3(.043,.252,.282),well);
    float lightAngle=max(0.,dot(sunDir,ref));
    float glimmer=drawn>=1.?0.:pow(lightAngle,75.)*sun;
    float lineWidth=clamp(fwidth(impact*31.*(1.-.39*drawn)+(.87-.59*drawn)*v),.13,1.16);
    float band=1.-smoothstep(.03,.13+.18*lineWidth,1.-crest);
    band*=detail*(1.-smoothstep(.08,.94,impact));
    float lacing=smoothstep(.30,.98,abs(sin(q.x*.78+u*6.16+sin(q.y+v*3.94))));
    color=deep*lit*(.95+.2*lacing)+mix(zenith,horizon,.74)*(.165+.37*rim);
    color+=vec3(.64,.93,.95)*(.53*glimmer+foam+.34*max(0.,ripple))*(1.-.61*night);
    alpha=min(.98,.51+rim*.27+foam*.35+.16*glimmer+.031*rain);
    if(studio>0.){
      vec3 glaze=mix(deep*lit,skyGradient(.32),.11+.31*rim);
      color=mix(color,glaze+highTint*(foam*.76+.21*band+.48*glimmer),studio);
    }else if(cel>0.){
      vec3 pond=mix(vec3(.068,.369,.647),vec3(.121,.733,.868),plane*(1.-well));
      float foamShape=max(band,smoothstep(.16,.34,foam));
      color=mix(color,mix(pond,vec3(.869,.993,1.),foamShape)*lit,cel);
      alpha=mix(alpha,.69+.22*foamShape,cel);
    }else if(film>0.){
      vec3 reflected=skyGradient(clamp(ref.y,.0,1.));
      vec3 pond=mix(deep*lit,reflected,.18+.51*rim);
      float lightPath=smoothstep(.81,.991,lightAngle)*(.41+.59*lacing)*sun;
      color=mix(color,pond+highTint*(.72*foam+.28*lightPath+.65*glimmer)
        +vec3(.95,.603,.351)*back*(.087+.23*band),film);
    }else if(mineral>0.){
      vec3 paper=mix(vec3(.816,.868,.651),vec3(.197,.496,.436),well);
      float line=band*(.51+.49*smoothstep(.18,.62,u))*artInk;
      color=mix(color,mix(paper,vec3(.067,.282,.272),line)*lit,mineral);
      alpha=mix(alpha,.58+.29*line,mineral);
    }else if(wash>0.){
      float wet=.58*u+.42*v-.21*well;
      float dry=1.-smoothstep(.014,.084+.064*rain,abs(wet-.4));
      vec3 pond=mix(vec3(.204,.453,.54),vec3(.807,.904,.775),smoothstep(.073,.92,wet));
      color=mix(color,pond*lit*(1.-.26*dry*artInk)+highTint*(.47*foam+.12*band),wash);
      alpha=mix(alpha,.46+.22*dry+.11*rim,wash);
    }else if(realism>0.){
      // F0 of water is close to 0.02. Foam scatters and masks the view of
      // the inlaid floor below it, most clearly when looking straight down.
      float g=clamp(1.-dot(m,view),0.,1.);
      float fresnel=.02+.98*g*g*g*g*g;
      vec3 sky=skyGradient(clamp(ref.y,0.,1.));
      vec3 bed=deep*lit*(.85+.26*lacing*detail);
      vec3 energy=mix(bed*bed,sky*sky,fresnel*artMirror);
      energy+=highTint*highTint*glimmer*(.15+.52*fresnel);
      color=mix(color,mix(sqrt(max(vec3(0.),energy)),lit*.94,foam),realism);
      alpha=mix(alpha,clamp(.318+.57*fresnel+.61*foam+.23*glimmer,.0,.98),realism);
    }else if(pearl>0.){
      // Soft shadow planes from the actual overhanging leaves. The lip
      // facing the sun carries a narrow warm crescent around each impact.
      float sunward=.5+.5*dot(delta,sunDir.xz)/max(.024,impact);
      float ledge=smoothstep(.13,.65,u-.49*well+.22*crest);
      float gloss=smoothstep(.816,.978,lightAngle)*sun;
      vec3 shell=mix(vec3(.337,.273,.463),vec3(.519,.765,.734),.36*ledge+.631*plane);
      vec3 pond=mix(shell,skyGradient(.46),.14+.35*rim)*lit;
      float fleck=band*(.31+.69*sunward)+gloss*.38*lacing;
      pond=mix(pond,vec3(1.,.908,.736)*highTint,min(.98,fleck+foam));
      color=mix(color,pond,pearl);
      alpha=mix(alpha,.47+.36*band+.14*well,pearl);
    }else if(scroll>0.){
      float trace=band*smoothstep(.173,.47,v+.29*u);
      float outline=1.-smoothstep(.014,.051+.05*aa,abs(r-3.651));
      float hair=1.-smoothstep(.074,.18+.11*lineWidth,abs(crest-.721));
      float brush=artInk*(trace+.69*outline+.47*hair*detail*(1.-smoothstep(.17,.69,impact)));
      vec3 paper=mix(vec3(.985,.967,.897),vec3(.499,.537,.571),night);
      vec3 pigment=mix(paper,vec3(.079,.075,.108),min(.91,.057+.24*well+.29*(1.-plane)+brush));
      color=mix(color,mix(pigment,paper,.76*foam),scroll);
      alpha=mix(alpha,min(.912,.529+.135*well+.48*brush),scroll);
    }
    color+=mix(vec3(.049,.18,.135),vec3(.062,.04,.017),scroll)*night*(.46+v)*power;
    color+=mix(vec3(.56,.82,.91),vec3(-.167,-.162,-.114),scroll)*rainRing*(.18+.16*mix(.78,artSurface,artMix));
  }else if(kind==${jetKind}){
    float run=-clockSec*2.66+vUv.x*5.8;
    float stripe=wind(vec2(vUv.y*(6.35-4.62*drawn),run*1.34));
    float misting=drawn>=1.?stripe:mix(wind(vec2(run*4.7,11.5*vUv.y)),stripe,drawn);
    float shape=smoothstep(.02,.28,vUv.y)*(1.-smoothstep(.67,.99,vUv.y));
    float sheen=.35+.28*stripe+.17*misting+.23*(1.-shape)+.31*rim;
    sheen=mix(sheen,.32+.68*smoothstep(.647,.703,sheen),cel);
    sheen=mix(sheen,.974-.28*shape*(1.-stripe),mineral);
    sheen=mix(sheen,.54+.31*stripe-.18*(1.-smoothstep(.026,.16,abs(stripe-.47))),wash);
    sheen=mix(sheen,.43+.52*shape+.37*rim,studio);
    sheen=mix(sheen,.19+.33*stripe+.42*rim+.24*glint*sun,realism);
    color=mix(vec3(.28,.72,.74),vec3(.931,.994,.973),sheen)*lit;
    color+=vec3(.07,.173,.16)*(.42+.46*night*power);
    color+=vec3(1.,.741,.365)*film*back*(.092+.391*stripe);
    alpha=clamp(.24+.39*sheen+.19*rim+.13*cel-.108*realism,.25,.92);
    if(pearl>0.){
      float side=smoothstep(.31,.67,stripe+.27*shape+.21*plane);
      vec3 body=mix(vec3(.42,.454,.662),vec3(.94,.926,.82),side);
      color=mix(color,body*lit+vec3(.276,.233,.165)*rim*sun,pearl);
      alpha=mix(alpha,.36+.23*side+.34*rim,pearl);
    }else if(scroll>0.){
      float slip=(1.-shape)*(.29+.64*smoothstep(.18,.73,stripe));
      vec3 paper=mix(vec3(.994,.972,.935),vec3(.561,.611,.677),night);
      color=mix(color,mix(paper,vec3(.081,.077,.097),artInk*slip),scroll);
      alpha=mix(alpha,.37+.48*slip+.07*stripe,scroll);
    }
  }else{
    // Cast glass, with its brush and vein patterns fixed to the mould UVs.
    vec2 q=vec2(vUv.x,abs(vUv.y-.5));
    float grain=wash>=1.?0.:wind(vWorld.xz*12.+vec2(vWorld.y));
    if(wash>0.)grain=mix(grain,wind(vWorld.xz*4.+vec2(vWorld.y)),wash);
    float streak=.5+.5*cos(q.y*47.+.822*sin(4.*q.x)+grain*.77);
    float shine=drawn>=1.?0.:pow(glint,35.)+.24*pow(glint,6.);
    float sky=smoothstep(.09,.73,ray.y);
    vec3 sheen=mix(vec3(.22,.73,.66),horizon,.56);
    color=vPigment*lit*(.883+.105*streak+.065*grain);
    color+=sheen*(rim*.36+.085*sky)+highTint*(shine*.61*sun);
    alpha=.79+.17*rim;
    if(studio>0.){
      float blade=smoothstep(.769,.866,glint)*(1.-smoothstep(.935,.976,glint));
      color=mix(color,vPigment*lit*(.92+.12*streak)+sheen*(.31*rim+.09*sky)
        +highTint*(blade*.27+.31*shine)*sun,studio);
    }else if(cel>0.){
      vec3 pane=mix(vec3(.081,.297,.509),vec3(.218,.857,.807),plane);
      float facet=smoothstep(.68,.75,glint)*smoothstep(.28,.53,streak);
      color=mix(color,pane*lit+vec3(.547,.778,.795)*facet*sun,cel);
      alpha=mix(alpha,.884,cel);
    }else if(film>0.){
      color+=vec3(.962,.661,.244)*film*back*(.19+.64*rim)*(.38+.62*q.x);
      color+=film*highTint*sun*.37*shine;
    }else if(mineral>0.){
      float line=(1.-smoothstep(.009,.027,q.y))+smoothstep(.453,.495,q.y);
      vec3 pane=mix(vec3(.056,.289,.304),vec3(.499,.767,.516),smoothstep(.06,.95,q.x));
      color=mix(color,mix(pane,vec3(.914,.691,.281),line*artInk)*lit,mineral);
      alpha=mix(alpha,.91,mineral);
    }else if(wash>0.){
      float stain=q.x*.66+.44*grain;
      float pool=1.-smoothstep(.012,.082+.044*rain,abs(stain-.573));
      vec3 pane=mix(vec3(.137,.394,.424),vec3(.842,.916,.727),smoothstep(.14,.93,stain));
      color=mix(color,pane*lit*(1.-.32*pool*artInk),wash);
      alpha=mix(alpha,.74+.162*pool,wash);
    }else if(realism>0.){
      float fresnel=.042+.958*rim*rim*grazing;
      vec3 glass=vPigment*lit*(.81+.21*streak);
      vec3 reflected=skyGradient(clamp(ray.y,0.,1.));
      vec3 energy=mix(glass*glass,reflected*reflected,fresnel*artMirror);
      energy+=highTint*highTint*sun*(pow(glint,129.)+.16*shine);
      color=mix(color,sqrt(max(vec3(0.),energy)),realism);
      alpha=mix(alpha,.564+.374*fresnel+.053*streak,realism);
    }else if(pearl>0.){
      float blade=smoothstep(.697,.779,streak+.243*glint);
      float inner=smoothstep(.297,.598,q.x+.062*grain);
      vec3 cool=mix(vec3(.173,.153,.284),vec3(.513,.518,.719),inner);
      vec3 glass=mix(cool,vPigment*vec3(.96,.886,.919),.27+.46*plane);
      glass+=vec3(.615,.519,.355)*sun*(blade*.349+.52*rim);
      glass=mix(glass,vec3(1.,.974,.84),smoothstep(.882,.956,glint)*sun);
      color=mix(color,glass*lit,pearl);
      alpha=mix(alpha,.694+.18*blade+.113*rim,pearl);
    }else if(scroll>0.){
      float vein=1.-smoothstep(.019,.064,abs(q.y-.038));
      float brush=smoothstep(.534,.873,streak+.521*grain-.36*q.x);
      float hair=1.-smoothstep(.027,.092,abs(streak-.426));
      vec3 paper=mix(vec3(.971,.952,.891),vec3(.392,.436,.501),night);
      vec3 carbon=vec3(.085,.092,.116);
      float stain=.13+.24*(1.-plane)+.34*brush+.19*hair*artInk+.19*rim;
      vec3 leaf=mix(paper,carbon,min(.97,stain));
      leaf=mix(leaf,vec3(.695,.162,.098),vein*(.46+.42*grain));
      color=mix(color,leaf,scroll);
      alpha=mix(alpha,.741+.145*brush+.103*vein,scroll);
    }
    vec3 lampColour=mix(vec3(.121,.442,.361),vec3(.401,.278,.161),pearl);
    lampColour=mix(lampColour,vec3(.154,.061,.034),scroll);
    color+=lampColour*(.12+(.52*night+.21*dusk)*power)*(.70+.3*q.x);
  }
  gl_FragColor=vec4(aerial(color,vWorld,dist),alpha);
}`

function flower(city:City,g:Build){
  const wet=new GeometrySet(city.space,city.studio.atlas,true),gem=new GeometrySet(city.space,city.studio.atlas,true)
  const water=new Build(wet,g.x,g.y,g.z,g.yaw),leaves=new Build(gem,g.x,g.y,g.z,g.yaw)
  for(let j=0;j<96;j++){
    const a=j*TAU/96,b=(j+1)*TAU/96
    water.quad(polar(1.409,level,a),polar(3.719,level,a),polar(3.719,level,b),polar(1.409,level,b),0xffffff,poolKind)
  }
  const shader=city.studio.lit(scenicVertex,glaze,{
    transparent:true,depthWrite:false,uniforms:{bowl:{value:g.v(0,level,0)},turn:{value:g.yaw}}
  })
  shader.forceSinglePass=true
  for(let i=0;i<8;i++){
    const a=i*PI/4,tall=i%2===1,f=g.at(0,0,0,a),crystal=leaves.at(0,0,0,a)
    const d=f.detail(2),stagger=tall?.428:0,twist=tall?1:-1
    // Width goes to a small, finite pouring lip. Over the last fifth, the
    // central tangent rolls back down and the edge folds into a gold spout.
    const leaf:Patch=(u,v)=>{
      const x=2*v-1,t=Math.pow(max(0,sin(PI*u)),.71)
      const a=.055*twist*sin(PI*u)+(.044+.443*t)*x
      const r=.389+u*(tall?2.127:2.413)+.184*sin(PI*u)-.115*x*x*t
      const y=1.194+(.949+stagger)*u**1.82+.282*x*x*t+.068*sin(PI*u*2)
        +twist*x*.098*t-.263*sat((u-.83)/.17)**2+.051*sin(PI*u)*cos(x*PI)
      return polar(r,y,a)
    }
    const colors=(u:number,v:number)=>blend(tall?0x076365:0x09565e,0xacecce,
      sat(.12+.62*u+.18*abs(2*v-1)+.066*cos((v-.5)*PI*12)))
    surface(crystal,22,14,leaf,colors,crystalKind)
    for(const s of sides){
      const v=(s+1)/2
      const lip:Path=t=>leaf(t,v)
      const trim:Path=t=>add(leaf(t,v-.026*s),[0,.003,0])
      fillet(f,22,lip,trim,gilt)
      sweep(f,lip,t=>.015+.014*smooth(.62,1,t),gilt,K.gold,22,6)
      // Raised, swept veins branch off the keel. The tapers end within the
      // glass border, with a finer vein nesting between each pair.
      for(let j=0;j<5;j++){
        const o=.067+.125*j
        const path=(side:number):Path=>t=>{
          const point=leaf(o+t*(.363-.035*j),.5+s*(.018+.407*Math.pow(t,.77)+side*.009*(1-.78*t)))
          return add(point,[0,.017,0])
        }
        fillet(d,10,path(-1),path(1),j%2===1?0xa3dcab:0xd5dfb1,K.car)
      }
    }
    sweep(f,t=>leaf(t,.5),t=>.033-.02*t,gilt,K.gold,22,8)
    sweep(f,t=>add(leaf(t,.5),[0,-.045+.034*t,0]),t=>.065-.046*t,patina,K.car,22,8)
    const hood:Patch=(u,v)=>{
      const t=u*(.915+.085*Math.pow(1-abs(v*2-1),2))
      return add(leaf(.877+.123*t,v),[0,.009,0])
    }
    surface(d,6,10,hood,(u,v)=>blend(brass,edge,.25+.64*u),K.gold)
    const start=leaf(1,.5),h=start[1],end=3.228
    // A bronze return holds both ends of the rolled rim and pours through
    // an actual gap in the lip. The falling sheet narrows as it accelerates.
    const outlet:Path=t=>[start[2]*.044*(t*2-1),h-.015*sin(PI*t),start[2]+.003]
    sweep(f,outlet,.022,gilt,K.gold,10,6,[0,1,0])
    for(const s of sides)f.oval(s*start[2]*.044,h,start[2],.03,.03,.033,gilt,K.gold,7,4)
    const jet:Patch=(u,v)=>{
      const x=cos(TAU*v)*(.101-.071*smooth(0,.44,u)+.004*sin(6.4*u))
      const dz=.016*sin(TAU*v)
      return [x,h+.012-(h-level+.029)*u*u,start[2]+(end-start[2])*u+dz]
    }
    surface(water.at(0,0,0,a),16,8,jet,0xeaffff,jetKind,false,true)
    city.effect('spray',f.p(0,level,end),.206,7)
    // Eight shorter, burnished sepals rise between the fluted glass leaves.
    const inner=f.at(0,0,0,PI/8)
    const bud:Patch=(u,v)=>{
      const x=v*2-1,t=sin(PI*u)
      const r=.417+.935*u+.116*t
      return polar(r,1.314+.722*u*u+.136*x*x*t,.068*t+x*(.021+.366*t**.71))
    }
    surface(inner,11,8,bud,(u,v)=>blend(0x3c796d,porcelain,.76*u+.2*abs(v*2-1)),K.car)
    for(const v of [0,1])sweep(inner, t=>bud(t,v),.0095,gilt,K.gold,11,5)
    sweep(inner,t=>bud(t,.5),t=>.022-.011*t,gilt,K.gold,11,5)
    const footprint:XZ[]=[]
    for(const side of sides)for(let j=0;j<=12;j++){
      const [x,,z]=leaf((side===1?j:12-j)/12,side===1?0:1)
      footprint.push(f.xz(x,z))
    }
    const body=g.space.polygon(footprint,datum+1.12,datum+2.29+stagger,'metal','prop',(x,z)=>{
      const u=sat((hypot(x-x0,z-z0)-.389)/(tall?2.127:2.413))
      return datum+1.203+(.949+stagger)*u**1.82-.263*sat((u-.83)/.17)**2+.196*sin(PI*u)
    })
    body.noClimb=true
  }
  const liquid=wet.finish(shader,city.dynamic,false)[0].mesh
  city.studio.prepareActor?.(liquid)
  liquid.name='承露 · 落水及水波';liquid.renderOrder=1
  const petals=gem.finish(shader,city.dynamic,true)[0].mesh
  petals.name='承露 · 八叶琉璃';petals.renderOrder=2
}

// Two banks of overlapping chased feathers cover a curved structural wing.
// Chord spans from the folded leading edge to the extended primary tips.
function wing(g:Build,s:number){
  const d=g.detail(2)
  const point:Patch=(u,v)=>{
    const curl=sin(PI*v),arm=sin(PI*u),lift=s*.267
    const reach=mix(.188+1.546*u,.212+2.954*sin(half*u)+.132*u,v)
    const height=mix(3.702+1.124*u+.102*arm+.362*u**3,3.117+2.818*max(0,u)**1.74-.209*arm,v)
    const back=mix(.399+.403*sin(u*half)+.113*u,-1.439+1.849*u-.377*arm,v)
    return [s*(reach+.096*curl),height+.224*curl+lift*u*(.22+.78*v),back+.095*curl]
  }
  const lifted=(u:number,v:number,offset:number)=>{
    const p=point(u,v)
    const along=sub(point(u+.001,v),point(u-.001,v)),across=sub(point(u,v+.001),point(u,v-.001))
    return add(p,unit(cross(along,across)),s*offset)
  }
  // The upper spar thins from the shoulder to the knuckle.
  for(const side of sides){
    const cover:Patch=(u,v)=>lifted(u,.64*v,.102*side*sin(PI*v)**.58*(1-.36*u))
    surface(g,20,10,cover,(u,v)=>blend(ash,pearl,.71-.58*v),K.car,s!==side)
  }
  sweep(g,t=>point(t,0),t=>.074-.043*t,gilt,K.gold,23,8,[0,0,1])
  sweep(g,t=>point(1,t*.681),t=>.033-.013*t,gilt,K.gold,12,6)
  const vanes=(n:number,layer:number,face:number)=>{
    for(let j=0;j<n;j++){
      const q=(j+.5)/n,primary=layer===0
      const start=primary?.245:layer===1?.113:.053
      const end=primary?.968+.05*sin(j*1.857+.112*s):layer===1?.676+.032*sin(2.3*j):.351+.024*cos(j*1.73)
      const pointOnFeather=(t:number,x:number,extra=0):Pt=>{
        const bend=sin(t*PI),taper=.021+.986*bend**(primary?.48:.56)
        const u=q+(x*taper*(primary?.615:.658)+.139*bend)/n
        const v=mix(start,end,t)
        const shoulder=layer===0?.034:layer===1?.102:.137
        const bevel=primary?1-smooth(.567,.841,t)*abs(x)**3:1
        const camber=(shoulder*(1-.23*u)*(1-.62*t*t)*smooth(0,.178,t)+.036*(1-x*x)*bend+.013*x*bend)*bevel
        return lifted(u,v,face*(camber+extra))
      }
      const cap=(t:number,v:number)=>pointOnFeather(t,2*v-1)
      const color=(t:number,v:number)=>{
        let base=blend(0xb1c5c5,milk,.21+.74*smooth(.08,.57,t)+.044*cos(j*.82))
        if(primary){
          const depth=smooth(.37,.698,q)
          base=blend(base,0x172e37,depth*smooth(.271,.653,t)*.975)
          base=blend(base,0x395759,smooth(.881,1,t)*.36)
        }
        const ridge=(1-abs(v*2-1))**2
        return tint(base,.904+.106*ridge+.023*v)
      }
      const steps=primary?12:9
      surface(primary?g:d,steps,primary?6:4,cap,color,K.car,s===face)
      const bright=primary&&q>.55
      const seam=(x:number):Path=>u=>pointOnFeather((1+u*(steps-2))/steps,x*(1-u*.78),.0058)
      fillet(d,steps-2,seam(-.061),seam(.061),bright?0xe9bd72:0xcfa35f,K.gold)
      if(primary&&j%2===1)for(const side of sides){
        const darkEdge=(b:number):Path=>u=>pointOnFeather(.286+.592*u,side*(.81+b*.037),.004)
        fillet(d,8,darkEdge(0),darkEdge(1),bright?0x90b1a6:0xd0c293,K.car)
      }
    }
  }
  for(const side of sides){
    vanes(14,0,side)
    vanes(12,1,side)
    vanes(9,2,side)
  }
}

function body(g:Build){
  // One continuous loft from rump to throat keeps the breast seamless in
  // grazing light. The diameter follows the stations along the centreline.
  const spine=spline([
    [0,3.46,-1.18],[0,3.518,-.88],[0,3.551,-.42],[0,3.564,.07],
    [-.008,3.584,.414],[-.037,3.711,.716],[-.071,3.979,.895],
    [-.096,4.243,.834],[-.151,4.499,.64],[-.232,4.786,.532],
    [-.347,5.092,.59],[-.502,5.261,.746],[-.7,5.306,.892]
  ])
  const radius=spline([.023,.281,.468,.482,.404,.293,.191,.162,.149,.134,.141,.158,.173].map(r=>[r,0,0]))
  const surfaceAt=sweep(g,spine,u=>radius(u)[0],(u,v)=>{
    const base=blend(0xa0b1b0,milk,.634+.242*sin(v*TAU)+.121*sin(PI*u*2.4))
    const white=blend(0xbecdc9,milk,.82+.123*cos(v*TAU))
    const mask=smooth(.611,.824,u)*(1-smooth(.15,.317,sin(v*TAU)))
    return blend(blend(base,white,smooth(.31,.459,u)),ink,mask)
  },K.panel,72,32,[1,0,0],.951)
  const d=g.detail(2)
  for(const a of [.195,PI-.195]){
    const line=(b:number):Path=>u=>surfaceAt((17+55*u)/72,a+b*.039,.004)
    fillet(d,55,line(-1),line(1),gilt)
  }
  for(let j=-3;j<=3;j++){
    const tail:Patch=(t,b)=>{
      const v=b*2-1,a=j*.236+.215*v*(.021+.979*sin(t*PI)**.5)
      return [a*(.351+.614*t),3.568+.132*sin(t*PI)-(.468-.047*abs(j))*t*t+.053*(1-v*v)-.112*a*a,
        -.547-(1.469-.076*abs(j))*t+.107*a*a]
    }
    surface(g,10,6,tail,(u,v)=>blend(0x8da7a5,ink,sat(.406+u*.78-.07*cos(v*TAU))),K.car)
    fillet(d,10,t=>tail(t,.476),t=>tail(t,.524),0xf2c980)
  }
  head(g.at(-.743,5.337,.919,-.914))
  for(const s of sides)wing(g,s)
}

function head(g:Build){
  // Crown follows the skull curvature, with a dark eye mask and a bright
  // enamel cap. The upper and lower parts of the bill share the same taper.
  const skull:Patch=(u,v)=>{
    const a=(u-.5)*(PI-.013),b=v*TAU
    return [.187*cos(a)*sin(b),.177*sin(a),.264*cos(a)*cos(b)]
  }
  surface(g,16,24,skull,(u,v)=>{
    const brow=.439+.132*cos(v*TAU)
    return blend(ink,milk,smooth(brow-.045,brow+.015,u))
  },K.car,true,true)
  const crown:Patch=(u,v)=>{
    const q=skull(.676+.321*u+.04*cos(v*TAU)*(1-u),v)
    return [q[0]*1.041,q[1]*1.081,q[2]*1.043-.025]
  }
  surface(g,7,24,crown,(u,v)=>blend(0x9c2922,0xf85d3c,.28+.57*u),K.car,true,true)
  sweep(g,t=>crown(0,t),.0065,gilt,K.gold,24,5,[0,1,0])
  for(const s of sides){
    const eye=g.at(s*.153,.022,.13,s*1.008)
    eye.oval(0,0,0,.092,.059,.031,ink,K.car,12,6)
    eye.oval(0,.009,.026,.038,.033,.015,gilt,K.gold,12,6)
    eye.oval(.003,.012,.037,.024,.022,.009,0x102731,K.car,10,5)
    eye.oval(-.006,.019,.046,.006,.006,.003,milk,K.spark,6,4)
    eye.rod([-.05*s,.042,.018],[.041*s,.066,.009],.005,brass,K.gold)
  }
  const bill=(t:number,b:number,lower:boolean):Pt=>{
    const scale=1-t,x=(2*b-1)*(.083*scale+.003)
    const ridge=(1-abs(2*b-1))*.045*scale
    const y=-.024-.114*t-.03*t*t
    return [x,lower?y-ridge-.007:y+ridge+.008,.186+.753*t]
  }
  for(const lower of [false,true]){
    surface(g,8,6,(u,v)=>bill(u,v,lower),(u,v)=>blend(lower?0x906638:0xf1c476,0x5b4731,smooth(.684,1,u)),K.gold,lower)
  }
  for(const v of [0,1])fillet(g,8,t=>bill(t,v,false),t=>bill(t,v,true),ink,K.panel)
  fillet(g,8,t=>bill(t,.459,false),t=>bill(t,.541,false),edge)
}

function talons(g:Build){
  // A planted claw rests on the crown of the seed pod. The opposite hock
  // folds toward the tail, with four individually curved, tapered toes.
  for(const s of sides){
    const planted=s===1
    const hip:Pt=[.141*s,3.266,-.067],heel:Pt=planted?[.115,2.66,-.182]:[-.281,2.842,-.745]
    const ankle:Pt=planted?[.07,1.989,.108]:[-.30,2.526,-.087]
    g.tube(hip,heel,.082,.043,ink,12,K.car)
    g.tube(heel,ankle,.053,.045,0x37464a,12,K.car)
    g.oval(...heel,.061,.083,.063,brass,K.gold,10,6)
    g.oval(...ankle,.081,.073,.084,0x564936,K.car,10,6)
    for(let i=1;i<=3;i++){
      const rule=(t:number)=>add(ankle,sub(heel,ankle),t)
      g.tube(rule(i*.064),rule(i*.064+.017),.048,.049,gilt,10,K.gold,false)
    }
    for(const [x,z]of [[-.198,.252],[0,.356],[.204,.26],[-.057,-.246]]){
      const rise=planted?0:-.115,drop=planted?-.067:-.157
      const path=spline([ankle,add(ankle,[x*.29,-.026,z*.29]),add(ankle,[x*.75,drop,z*.764]),add(ankle,[x,drop+rise,z])])
      sweep(g,path,t=>.027-.019*t,(u,v)=>u>.73?gilt:brass,K.gold,9,8,[0,1,0])
    }
  }
  g.disc(.02,1.876,-.036,.51,1.64,'prop','metal').noClimb=true
  g.disc(0,3.246,0,.656,.791,'prop','metal').noClimb=true
}

export function populate(city:City){
  const g=city.g.at(x0,datum,z0,bearing)
  basin(city,g)
  // Place two jets either side of each seat, keeping the sightline open.
  const petals=g.at(0,0,0,PI/8)
  poolBed(petals)
  lilies(petals)
  pedestal(city,g)
  flower(city,petals)
  talons(g)
  body(g)
  city.lamp(g,0,1.459,0,.79)
  for(const s of sides)city.lamp(g,s*1.587,4.241,.263,.539)
  city.mark('鹤汀承露',g.p(0,0,5.28),'景观')
  city.frame('鹤汀承露',g.p(.45,2.71,11.94),g.p(0,2.85,0),38)
}
