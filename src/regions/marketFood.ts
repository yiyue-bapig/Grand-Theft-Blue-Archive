import { Build, GeometrySet, K, type Level } from '../geometry'
import type { City } from '../city'
import { C, sides } from '../craft'
import { PI, TAU, half, sin, cos, tint, random, type Pt } from '../math'
import { turnProfile, sweep, bezier, mould, arch, clipped, panel } from './marketCarving'
import { packet } from './marketArcade'

// Tilt the suspended sign towards the pavement, preserving the porcelain
// silhouette from above while making the toppings visible from street level.
export function bowlSign(g:Build){
  const parts=new GeometrySet(g.space,g.geo.atlas)
  noodleBowl(new Build(parts),2.706,true)
  const a=.686,c=cos(a),s=sin(a)
  const direction=(x:number,y:number,z:number):Pt=>{
    const t=s*y+c*z
    return [g.c*x+g.s*t,c*y-s*z,g.c*t-g.s*x]
  }
  for(const [key,b]of parts.batches){
    const dst=g.geo.get(g.x,g.z,(key>>>16)as Level),base=dst.count
    for(let i=0;i<b.count;i++){
      const j=i*3,k=i*4
      const p=direction(b.xyz[j],b.xyz[j+1],b.xyz[j+2])
      const n=direction(b.normal[j]/127,b.normal[j+1]/127,b.normal[j+2]/127)
      dst.point(g.x+p[0],g.y+p[1],g.z+p[2],...n,
        b.paint[k]<<16|b.paint[k+1]<<8|b.paint[k+2],b.paint[k+3],b.uv[i*2],b.uv[i*2+1])
    }
    for(let i=0;i<b.indexCount;i+=3)dst.face(base+b.index[i],base+b.index[i+1],base+b.index[i+2])
  }
  const body=g.disc(0,-.859,1.238,2.512,4.436,'prop')
  body.cap=(x,z)=>g.y+1.962-.675*(g.local(x,z)[1]-1.147)
}

// Painted fish follow the changing radius of the porcelain. The underside
// has a closed foot and concentric glaze rings for the street-level view.
function porcelain(g:Build,r:number){
  const d=g.detail(1),f=g.detail(2)
  g.post(0,-.006*r,0,.394*r,.024*r,0x365568,48,K.enamel)
  d.post(0,-.014*r,0,.369*r,.011*r,0xe7ccb0,36,K.enamel)
  d.post(0,-.017*r,0,.323*r,.01*r,0x255c71,36,K.enamel)
  d.post(0,-.02*r,0,.306*r,.01*r,0xf9edcc,36,K.enamel)
  const line=[[.137,.474],[.24,.644],[.349,.76],[.538,.866]]
  for(let i=0;i<7;i++){
    const a=i*TAU/7
    const pt=(u:number,v:number,k=0):Pt=>{
      const y=.362+.111*v
      const j=y<.24?0:y<.349?1:2,[y0,q0]=line[j],[y1,q1]=line[j+1]
      const q=q0+(q1-q0)*(y-y0)/(y1-y0)+.005+k*.003
      const t=a+.327*u
      return [r*q*sin(t),r*y,r*q*cos(t)]
    }
    const dye=i%2?0x236480:0xcd4a31
    // A split tail, arched back and a pair of fins.
    const points=[[-.637,-.272,.101],[-.429,-.123,.203],[-.243,.037,.369],[-.039,.211,.524],
      [.181,.317,.538],[.391,.328,.481],[.617,.318,.36],[.803,.277,.204],[.924,.229,.054]]
    for(let j=0;j<points.length-1;j++){
      const [x,y,v]=points[j],[l,m,n]=points[j+1]
      d.quad(pt(x,y-v),pt(l,m-n),pt(l,m+n),pt(x,y+v),dye,K.enamel)
    }
    for(const s of sides){
      d.tri(pt(-.581,-.207),pt(-.899,-.319+s*.511),pt(-.771,-.318),dye,K.enamel)
      f.tri(pt(.229,.324,1),pt(-.119,.217+s*.776,1),pt(-.102,.278+s*.116,1),0xd69347,K.enamel)
    }
    for(let j=0;j<8;j++){
      const t=TAU*j/8,b=t+TAU/8
      f.tri(pt(.637,.417,2),pt(.637+.052*sin(t),.417+.118*cos(t),2),pt(.637+.052*sin(b),.417+.118*cos(b),2),0xffefbb,K.enamel)
    }
    const mark=(u:number,v:number,y=-.023):Pt=>[r*u*sin(a+v),y*r,r*u*cos(a+v)]
    f.quad(mark(.067,0),mark(.154,.228),mark(.266,.104),mark(.141,-.151),i%2?0xac4028:0x336c7f,K.enamel)
    for(let j=0;j<7;j++){
      const t=TAU*j/7,b=t+TAU/7
      f.tri(mark(.158,.09,-.025),mark(.158+.023*sin(t),.09+.118*cos(t),-.025),mark(.158+.023*sin(b),.09+.118*cos(b),-.025),0xf4ce83,K.enamel)
    }
  }
}

// The large porcelain bowl on the corner is also the shop's wayfinding sign.
// Along the counter the same profile is used for individual servings.
export function noodleBowl(g:Build, r:number, emblem=false) {
  const detail=emblem?g.detail(1):g.detail(3)
  const n=emblem?48:22
  const band=emblem||sin(g.x*8+g.z)>.1?0xb63825:0x336789
  turnProfile(g,r,[
    [0,.392,0x2e5666],[.063,.399,0x436c81],[.087,.37,C.white],
    [.137,.474,C.white],[.24,.644,0xf3efda],[.349,.76,C.white],
    [.538,.866,0x23526d],[.572,.882,C.milk],[.61,.898,band],
    [.781,.972,C.milk],[.814,.987,0xf4d190,K.gold],[.854,1,0xffeecc],
    [.889,.979,C.white],[.89,.941,0xe9dabe],[.815,.911,0xd89f5c],
    [.809,.881,0xb4531f,K.opaque],[.803,.759,0xdf8032,K.opaque],[.803,0,0xbe6925,K.opaque]
  ],n)
  // A painted wave is laid into the glaze, following the taper of the bowl.
  const repeats=emblem?14:8
  let previous:Pt=[0,0,0]
  for(let j=0;j<=repeats*6;j++){
    const t=j*TAU/(repeats*6),y=.694-.048*cos(t*repeats),q=.904+.438*(y-.61)
    const p:Pt=[q*r*sin(t),r*y,q*r*cos(t)]
    if(j){
      const d=.024*r
      detail.quad(previous,p,[p[0],p[1]+d,p[2]],[previous[0],previous[1]+d,previous[2]],0xffe2a3,K.enamel)
    }
    previous=p
  }
  const veg=(x:number,z:number,a:number)=>{
    const f=g.at(x*r,.87*r,z*r,a)
    for(let l=-1;l<=1;l++){
      const leaf=f.at(0,0,0,l*.921)
      const pt=(t:number,k:number):Pt=>[r*(l*t*.122+k*.144*sin(t*PI)),r*((.484-.089*l*l)*t-.075-.046*k*k),r*(-.289*t*t+.079*t)]
      for(let i=0;i<4;i++){
        const a=i/4,b=(i+1)/4
        for(const k of sides)leaf.quad(pt(a,0),pt(a,k),pt(b,k),pt(b,0),i<2?0xa5cf6c:k>0?0x3f9434:0x63ad43,K.opaque)
        leaf.rod(pt(a,0),pt(b,0),.012*r,0xd5eb81,K.opaque,4)
      }
    }
  }
  veg(-.625,-.12,-.92);veg(.39,-.464,.49)
  const egg=g.at(.492*r,.932*r,.245*r,.47)
  egg.oval(0,0,0,.308*r,.278*r,.137*r,C.white,K.opaque,emblem?22:14,6)
  egg.oval(.017*r,.027*r,.117*r,.149*r,.145*r,.039*r,0xffa410,K.opaque,emblem?19:13,5)
  egg.oval(-.045*r,.094*r,.156*r,.043*r,.025*r,.008*r,0xffeb90,K.lamp,7,3)
  for(let j=0;j<3;j++){
    const a=-.422+j*.258
    const f=detail.at(a*r,(.847+.014*j)*r,(.485+.078*sin(j))*r,j*.33)
    f.oval(0,0,0,.226*r,.071*r,.181*r,0xa03021,K.opaque,12,4)
    f.oval(0,.038*r,0,.197*r,.058*r,.146*r,0xee7b4d,K.opaque,10,4)
    const ribbon:Pt[]=[]
    for(let k=0;k<=10;k++){
      const u=k/10,t=u*TAU*1.14
      ribbon.push([r*(.03+.13*u)*sin(t),r*(.097-.018*u*u),r*(.024+.062*u)*cos(t)])
    }
    sweep(f,ribbon,r*.012,r*.016,0xffc18c,K.opaque,3)
  }
  const rng=random(574)
  for(let j=0;j<10;j++){
    const a=j*2.4
    const f=detail.at(.791*r*sin(a),.816*r,.77*r*cos(a),a)
    f.post(0,0,0,.056*r,.055*r,rng()>.44?0x80bf39:0x358b35,6)
    f.post(0,.056*r,0,.036*r,.001*r,0xcce277,6)
  }
  for(let j=0;j<5;j++){
    const path:Pt[]=[]
    for(let i=0;i<=11;i++){
      const t=i*.644+j*.334,q=.139+j*.065+.042*sin(i*1.35+j)
      path.push([r*(q*sin(t)-.061),r*(.891+.036*sin(j+i)-.006*j),r*(q*cos(t)-.086)])
    }
    sweep(detail,path,r*.034,r*.036,j%2?0xffdb78:0xf9bf59,K.opaque,4)
  }
  if(!emblem)return
  porcelain(g,r)
  // Long noodles draped over a pair of chopsticks, visible from either end of the lane.
  for(const j of sides){
    const p=(t:number):Pt=>[r*(.55-2.22*t),r*(1.54+.53*t),r*(.062+j*(.071+.052*t))]
    g.tube(p(0),p(1),.029*r,.061*r,0xffebac,8,K.wood)
    for(const t of [.79,.84,.889,.939])detail.tube(p(t),p(t+.023),.06*r,.061*r,C.red,7,K.wood,false)
  }
  for(let j=0;j<9;j++){
    const x=(j-4)*.074, top=1.73-x*.24
    const pt=(u:number):Pt=>[
      r*(x+.035*sin(9*u+j)+.124*(1-u)**2),
      r*(.885+(top-.885)*u),
      r*(.18+.029*sin(j*7+11*u))
    ]
    const color=j%3===0?0xf2b947:0xffde87
    const path=Array.from({length:14},(_,i)=>pt(i/13))
    path.push(...bezier(pt(1),[x*r,(top+.099)*r,.13*r],[x*r,(top+.084)*r,-.106*r],[x*r,(top-.067)*r,-.143*r],6).slice(1))
    path.push([(x-.11)*r,.901*r,-.18*r])
    sweep(g,path,r*.036,r*.035,color,K.opaque,6)
  }
}

export function jar(g:Build,x:number,z:number,s:number,c:number,cap=true) {
  const f=g.at(x,0,z),d=f.detail(3)
  const glaze=tint(c,1.124)
  turnProfile(f,s,[
    [0,.239,0x784829],[.051,.25,c],[.16,.368,c],[.383,.423,glaze],
    [.499,.414,0xe8be75,K.gold],[.532,.408,c],[.656,.37,c],[.748,.235,glaze],
    [.8,.188,c],[.838,.239,0xe8c17a],[.884,.229,cap?c:0x3f2826],[.89,0,c]
  ],g.level===3?9:13)
  if(cap){
    const mat=sin(f.z*2.14+f.x)>.28?0xaf3734:0xe6ad66
    d.post(0,s*.843,0,s*.245,s*.093,mat,10,K.cloth,s*.142)
    d.oval(0,s*.968,0,s*.093,s*.084,s*.094,0x793922,K.wood,7,4)
  }
}

export function teapot(g:Build,s:number,c=0x35787a){
  const f=g.detail(3)
  turnProfile(g,s,[
    [0,.294,0x2d4254],[.049,.32,c],[.097,.347,c],[.176,.461,c],[.319,.486,c],
    [.456,.446,0xf3c776,K.gold],[.489,.424,c],[.56,.329,c],[.611,.269,C.dark],
    [.638,.277,C.gold,K.gold],[.68,.251,c],[.722,.076,c],[.744,0,c]
  ],18)
  const pt=(x:number,y:number,z=0):Pt=>[s*x,s*y,s*z]
  sweep(f,bezier(pt(.224,.578),pt(.926,.858),pt(.961,.091),pt(.358,.157)),s*.051,s*.067,0x733821,K.wood,7)
  const spout=bezier(pt(-.357,.253),pt(-.696,.236),pt(-.581,.691),pt(-.861,.619),11)
  sweep(f,spout,s*.141,s*.049,c,K.enamel,9)
  const e=spout[spout.length-1]
  f.tube(pt(-.832,.623),e,s*.052,s*.064,C.gold,9,K.gold)
  f.tube(e,pt(-.865,.618),s*.046,s*.044,C.dark,8)
  f.oval(0,s*.788,0,s*.083,s*.074,s*.083,C.gold,K.gold,9,4)
}

// A twisted crown is pinched into the dough. Continuing each pleat into the
// sides avoids separate spikes, and makes the shadow follow the folded top.
function bun(g:Build,r:number,close:boolean){
  const n=close?20:9
  const levels=close?[[.58,0],[.947,.248],[1,.687],[.772,1.083],[.316,1.314],[.132,1.299]]:
    [[.6,0],[1,.508],[.829,.921],[.331,1.409]]
  const rings:Pt[][]=[],normals:Pt[][]=[]
  for(let i=0;i<levels.length;i++){
    const [rad,h]=levels[i]
    const ring:Pt[]=[],normal:Pt[]=[]
    for(let j=0;j<n;j++){
      const t=TAU*j/n+h*.283
      const fold=(j%2||i<2)?0:Math.min(.135,.06*(i-1))
      const r0=(rad-fold*.71)*r,x=sin(t),z=cos(t)
      const tilt=close?[-.714,-.225,.077,.575,.817,.986][i]:[-.575,-.067,.436,.891][i]
      const u=Math.sqrt(1-tilt*tilt),rot=(i>1?.36:0)*(j%2?1:-1)
      ring.push([x*r0,(h-fold*.378)*r,z*r0]);normal.push([sin(t+rot)*u,tilt,cos(t+rot)*u])
    }
    rings.push(ring);normals.push(normal)
  }
  for(let i=1;i<rings.length;i++){
    const a=rings[i-1],b=rings[i],p=normals[i-1],q=normals[i]
    for(let j=0;j<n;j++){
      const l=(j+1)%n
      g.quad(a[j],a[l],b[l],b[j],i>2&&j%2===0?0xffebc1:0xfff4d6,K.opaque,undefined,[p[j],p[l],q[l],q[j]])
      if(i===rings.length-1)g.tri(b[j],b[l],[0,r*1.353,0],0xeabf83)
    }
  }
}

export function steamers(city:City,g:Build,n:number,r=.374,opened=true){
  const d=g.detail(2),f=g.detail(3),h=r*.488
  const close=g.x>-80&&g.x<-63&&g.z<-108
  const segments=close?23:12
  for(let j=0;j<n;j++){
    const body=d.at(0,j*h,0)
    turnProfile(body,r,[
      [0,.944,0x85522b,K.wood],[.049,.995,0xe9ae61,K.lacquer],[.082,1,0xca8543,K.lacquer],
      [.408,1,0xefbd7b,K.lacquer],[.449,1.016,0xe6a855,K.lacquer],[.488,.985,0xffce82,K.lacquer],
      [.487,.934,0xb47637,K.wood],[.28,.928,0xae7047,K.wood]
    ],segments)
    for(let k=0;k<4;k++){
      const s=f.at(0,j*h,0,(k+j*.313)*half)
      s.box(0,.026,r,.033,h-.058,.01,0xa56635,K.wood)
      if(close)for(let i=0;i<3;i++)s.box(0,.044+i*.034,r+.007,.051,.01,.009,0xffcb7d,K.wood)
    }
  }
  const top=d.at(0,h*n,0)
  if(!opened){
    top.post(0,0,0,r,.064,0xd5954a,segments,K.wood,r*.927)
    const lid=f.at(0,h*n+.066,0,.419)
    for(let j=-6;j<=6;j++){
      const x=r*j*.134,l=2*Math.sqrt(r*r*.849-x*x)
      lid.flat(x,.001,0,r*.108,l,j%2?0xeab263:0xffcc81,K.wood)
      lid.flat(0,.004,x,l,r*.049,0xb66e30,K.wood)
    }
    sweep(lid,bezier([-.094,0,0],[-.089,.117,0],[.089,.117,0],[.094,0,0]),.016,.016,C.brown,K.wood)
    return
  }
  top.post(0,-.072,0,r*.959,.049,0x995937,segments,K.wood)
  const pieces=close?6:4
  for(let j=0;j<=pieces;j++){
    const a=TAU*j/pieces,x=j===pieces?0:r*.607*sin(a),z=j===pieces?0:r*.607*cos(a)
    const p=top.at(x,-.022,z,j*.841)
    if(close)p.detail(3).flat(0,0,0,r*.406,r*.451,0xffe3bf)
    bun(p,r*(.267+.012*cos(a)),close)
  }
  city.effect('steam',top.p(0,r*.264,0),.68,7)
}

// A shallow box has two projecting cross pieces that catch the light.
export function crate(g:Build,w=.84,h=.63,d=.72,color:number=0xb37342,solid=true){
  g.box(0,0,0,w-.055,h-.037,d-.054,color,K.wood)
  if(solid)g.collider(0,0,0,w,h,d,'prop','wood').camera=false
  const q=g.detail(2)
  for(const y of [0,h-.089])q.box(0,y,0,w,.089,d,0xdca064,K.wood)
  for(const j of sides){
    q.box(j*(w/2-.052),.077,0,.089,h-.15,d+.006,0xc88c55,K.wood)
    q.box(0,h*.622,j*(d/2-.018),w*.21,.042,.044,0x70422b)
  }
}

function fruit(g:Build,w:number,c:number,i:number){
  crate(g,w,.16,.68,C.wood,false)
  const q=g.detail(2),d=g.detail(3),rng=random(7524+i)
  for(let u=0;u<3;u++)for(let j=0;j<3;j++){
    const x=(u-1)*w*.294+.039*(rng()-.5),z=(j-1)*.203+.05*(rng()-.5),r=Math.min(.117,w*.122)
    const y=.216+.032*rng(),k=tint(c,.877+.209*rng())
    q.oval(x,y,z,r,r*1.036,r,k,K.opaque,8,4)
    const leaf=d.at(x,y+r*.865,z,rng()*PI)
    leaf.rod([0,-.027,0],[.019,.042,0],.006,0x4d371c,K.wood,4)
    for(const s of sides)leaf.quad([.014,.027,0],[r*.456,.038,r*.274*s],[r*1.014,.056,.011],[r*.468,.059,0],s<0?0x468534:0x649340,K.opaque)
  }
}

function sweets(g:Build) {
  const q=g.detail(2),d=g.detail(3)
  turnProfile(q,.51,[[0,.362,C.brown,K.wood],[.14,.417,0x963e26,K.lacquer],[.42,.496,0xbf5e37,K.lacquer],
    [.481,.523,C.yellow,K.gold],[.56,.518,C.brown,K.lacquer],[.56,.453,0x643123],[.361,.378,C.bark],[.361,0,C.bark]],14)
  const count=sin(g.x*5+g.z)>.366?6:5
  for(let i=0;i<count;i++){
    const t=i*TAU/count,u=i%2===0?1:.76, x=sin(t)*u*.285,z=cos(t)*u*.285
    q.rod([x*.52,.21,z*.52],[x,.82*u+.156,z],.01,0xe7bf73,K.wood,4)
    for(let j=0;j<4;j++){
      const k=.73+j*.079
      const y=.119+u*(.441+j*.109)
      q.oval(x*k,y,z*k,.061,.061,.061,j===3&&i%3===1?0xffae27:0xe43a25,K.enamel,8,4)
      d.tri([x*k-.015,y+.04,z*k+.043],[x*k-.029,y+.021,z*k+.049],[x*k-.01,y+.023,z*k+.057],0xffebad,K.lamp)
    }
  }
}

export type Produce='bao'|'tea'|'fruit'|'candy'|'noodles'
function nameCard(g:Build,text:string){
  const f=g.detail(3)
  f.bevel(0,0,0,.351,.05,.158,0x713529,K.wood,.014)
  f.bevel(0,.041,0,.317,.197,.049,0xc9944e,K.gold,.014)
  f.sign(0,.058,.026,.291,.164,text,0x52231f,0xffe4ab,'text')
  f.box(.113,.058,.028,.019,.023,.005,0xba2828)
}

function utensils(g:Build){
  const f=g.detail(3)
  const rng=random(Math.round(g.x*871))
  turnProfile(f,.385,[[0,.269,C.brown,K.wood],[.064,.302,0xd4a154,K.gold],[.128,.315,C.cedar,K.wood],
    [.713,.384,C.gold,K.gold],[.784,.381,C.bark],[.802,.327,0x391d1b],[.647,.266,C.bark],[.647,0,C.bark]],14)
  for(let j=0;j<16;j++){
    const t=j*2.4,x=.129*cos(t),z=.112*sin(t)
    const color=j%3===1?0xd1924a:0x6e2e26
    const h=.405+.103*rng()
    f.tube([x*.41,.183,z*.495],[x,h,z],.007,.011,color,5,K.wood)
    f.tube([x,h,z],[x*1.031,h+.015,z*1.03],.011,.011,C.gold,5,K.gold)
  }
  for(let i=0;i<3;i++)f.post(.274,.088*i,-.052,.071,.123,0xf6e4c1,14,K.plain,.117)
}

// Traditional wave crests and inlaid scallops run along a single raised
// lacquer panel. End grain, the brass line and corner shoes are separate.
function carving(g:Build,w:number,c:number,kind:Produce){
  const f=g.detail(2).at(0,.406,.369)
  const edge=w-.408,h=.633
  const form=clipped(edge,h,.106)
  panel(f,form,.035,-.026,c,K.lacquer)
  mould(f,clipped(edge-.101,h-.076,.082),.034,.036,.015,0xdaab66,K.gold,true)
  const fine=f.detail(3)
  const span=edge-.297,steps=Math.ceil(span/.48),a=span/steps/2
  const tint=kind==='tea'||kind==='noodles'?0x8fb9a1:0xe49356
  for(let i=0;i<steps;i++){
    const x=(i+.5)*2*a-span*.5
    if(kind==='fruit'||kind==='candy'){
      const curve=(t:number):Pt=>[x+t*a*2-a,.118*sin((i+t)*PI),.046]
      for(let j=0;j<6;j++){
        const u=curve(j/6),v=curve((j+1)/6)
        fine.quad(u,v,[v[0],v[1]+.022,.046],[u[0],u[1]+.022,.046],C.gold,K.gold)
      }
      const y=i%2?.077:-.061
      for(let n=0;n<5;n++){
        const t=n*TAU/5
        const p=(k:number,l:number):Pt=>[x+k*sin(t)+l*cos(t),y+k*cos(t)-l*sin(t),.052]
        fine.quad(p(0,0),p(.063,.032),p(.109,0),p(.063,-.032),0xffd077,K.gold)
      }
      continue
    }
    for(let k=0;k<3;k++){
      const r=a*(1-k*.25)
      mould(fine,arch(x,-.198,r,r*.82,7),.041,.014,0,k===2?0xffd48a:tint)
    }
    if(i%3===1)mould(fine,arch(x,.189,a*.87,-a*.605,8),.041,.018,0,0xe4b26b)
  }
  if(kind==='noodles'){
    f.tube([0,.034,.046],[0,.034,.079],.249,.228,0xdfac5a,24,K.gold)
    f.tube([0,.034,.08],[0,.034,.107],.208,.215,0x872f24,24,K.wood)
    f.sign(0,-.164,.113,.391,.391,'面',0xffe797,-1,'round')
  }
  for(const s of sides){
    const x=s*(w/2-.106)
    f.bevel(x,-.404,-.367,.128,.804,.822,0x6d382a,K.wood,.021)
    f.bevel(x,-.375,-.364,.136,.084,.845,0x6a5444,K.gold,.015)
    f.bevel(x,.254,-.364,.142,.061,.846,C.goldDark,K.gold,.011)
  }
}

function serving(g:Build,kind:Produce){
  const tea=kind==='tea',glaze=tea?0x4f8881:0x3e7088
  if(kind==='bao'){
    g.bevel(0,0,0,.74,.058,.643,0x80432c,K.wood,.021)
    for(const i of sides)for(let k=0;k<2;k++){
      packet(g.at(.171*i,.059,-.154+.286*k,.057*i),k?0xf1c581:0xad3826,.776)
    }
    packet(g.at(.026,.224,.014,.279),0xb85634,1.04)
    return
  }
  turnProfile(g,1,[[0,.169,0x623627],[.036,.217,glaze],[.069,.299,glaze],[.081,.314,0xe4b266,K.gold],
    [.104,.324,0xffe9c1],[.11,.308,0xf8dda9],[.074,.244,0xffeed7],[.074,0,0xffeed7]],14)
  if(tea){
    for(let j=0;j<3;j++){
      const t=j*TAU/3,base=g.at(.164*sin(t),.074,.164*cos(t),t)
      turnProfile(base,1,[[0,.066,0x2c6465],[.034,.069,glaze],[.093,.099,0xe8ac57,K.gold],
        [.112,.1,0xfff0cd],[.113,.089,0xffe2bf],[.098,.085,0xa97531],[.098,0,0xc08242]],10)
    }
  }else{
    // Sweet rice cakes and a folded leaf on a celadon plate.
    for(let j=0;j<5;j++){
      const t=TAU*j/5,x=.168*cos(t),z=.168*sin(t)
      const dye=[0xe6ada2,0xf5e0b9,0x9eb75b][j%3]
      g.oval(x,.149,z,.09,.074,.092,dye,K.opaque,10,5)
      g.oval(x,.219,z,.029,.012,.022,0xbd6441,K.lacquer,6,3)
    }
    g.oval(0,.195,0,.102,.099,.101,0xfee0bf,K.opaque,9,5)
    for(const s of sides)g.quad([0,.284,0],[.073*s,.305,.066],[.166*s,.354,.013],[.078*s,.338,-.012],0x658945,K.opaque)
  }
}

export function counter(city:City,g:Build,w:number,kind:Produce,c:number=C.deep){
  g.box(0,.019,0,w-.122,.774,.742,C.brown,K.wood)
  g.bevel(0,.791,0,w,.112,.934,0xc17a4a,K.lacquer,.036)
  g.box(0,.083,.367,w-.383,.611,.019,c,K.cloth)
  g.collider(0,0,0,w,.92,.864,'prop','wood').camera=false
  const d=g.detail(2)
  carving(g,w,c,kind)
  d.box(0,.732,.395,w-.125,.052,.071,0x5f3423,K.wood)
  d.box(0,.773,.421,w-.127,.024,.037,C.goldDark,K.gold)
  const count=Math.round(w/.971)
  for(let i=0;i<count;i++){
    const x=w*((i+.5)/count-.5)
    const a=d.at(x,.904,.053*sin(i*2.32)-.031,.169*cos(i*5+g.x))
    if(i===1&&kind==='bao')nameCard(d.at(x-.43,.904,.347),'笋肉包')
    if(i===2&&kind==='noodles')nameCard(d.at(x-.44,.904,.341),'手打面')
    if(i===2&&kind==='tea')nameCard(d.at(x-.36,.904,.337),'碧螺春')
    if(kind==='noodles'&&count>6&&(i===2||i===5)){
      if(i===2)utensils(a.at(-.111,0,0))
      else teapot(a,.531)
      continue
    }
    const category=kind==='noodles'?(i===0?'bao':i===count-1?'tea':'noodles'):kind
    if(i===1&&(kind==='tea'||kind==='candy'||kind==='bao'&&w>5.073)){
      serving(a,kind)
      continue
    }
    if(category==='fruit')fruit(a,w/count-.033,[0xffbc2f,0xe74537,0x98be4f,0xf9945a][i%4],i)
    if(category==='bao')steamers(city,a,(i+Math.round(Math.abs(g.x)))%3+1,.357+.023*sin(g.x+i),i%3!==1)
    if(category==='candy'){
      if(i%2===0)sweets(a)
      else fruit(a,w/count-.031,0xf59c78,i)
    }
    if(category==='tea'){
      if(kind==='noodles'||i%4===2){
        teapot(a,.507,i%2?0x8f482f:0x368786)
        continue
      }
      jar(a,-.161,-.05,.548,i%2?0x3d7373:0xf4e1b3)
      jar(a,.169,.108,.348,i%2?0xeab061:0x689794)
    }
    if(category==='noodles'){
      a.post(0,0,0,.341,.027,0x7a3528,18,K.wood,.359)
      a.post(0,.025,0,.341,.006,0xb67f50,18,K.wood)
      noodleBowl(a.at(0,.033,0,.29*sin(i)),.243+.018*sin(i*4.35))
    }
  }
}

export function teaTable(city:City,g:Build,seat=false){
  const d=g.detail(2)
  g.post(0,.053,0,.145,.656,C.bark,7,K.wood)
  g.post(0,.013,0,.376,.119,C.brown,8,K.wood,.22)
  g.post(0,.679,0,.78,.106,C.wood,14,K.wood)
  g.disc(0,0,0,.78,.785,'prop','wood').camera=false
  d.post(0,.785,0,.648,.005,0xffddb3,14,K.plain)
  jar(d.at(0,.797,0),-.295,-.043,.364,0x45807f)
  packet(d.at(.352,.79,.028,.314),0xc5523e,.692)
  for(const i of sides) {
    const cup=d.at(.117,.79,.39*i)
    turnProfile(cup,1,[[0,.087,0x357579],[.024,.146,0x426e77],[.039,.163,0xe0b665,K.gold],
      [.045,.153,0xabcebf],[.031,.087,0x9abaaf],[.031,0,0x91c9b8]],12)
    cup.post(0,.031,0,.061,.108,C.milk,9,K.enamel,.091)
    cup.post(0,.139,0,.077,.004,C.cedar,9)
    const f=g.at(0,0,1.21*i,i>0?PI:0)
    f.post(0,.37,0,.296,.1,C.wood,10,K.wood)
    f.post(0,0,0,.217,.38,C.brown,8,K.wood,.141)
    f.disc(0,0,0,.287,.473,'prop','wood').camera=false
    if(seat)city.action(f,'sit','坐下品茶',[0,.475,.035],0,[.859,0,.097],1.48)
  }
}

export function parasol(g:Build, r=2.33, col=0x178f88){
  const d=g.detail(2)
  g.post(0,0,0,.057,3.42,0x6f4232,8,K.wood)
  g.disc(0,0,0,.067,3.415,'prop','wood').camera=false
  g.post(0,3.35,0,.127,.215,C.gold,8,K.gold,.05)
  for(let i=0;i<16;i++){
    const p=(t:number,q:number):Pt=>[r*q*sin(t*TAU/16),3.395-q*.626,r*q*cos(t*TAU/16)]
    const k=i%2?col:tint(col,1.11)
    g.tri([0,3.395,0],p(i,1),p(i+1,1),k,K.cloth)
    d.quad(p(i,.916),p(i+1,.916),p(i+1,.937),p(i,.937),C.yellow)
    d.rod([0,3.34,0],p(i,1),.022,C.brown,K.wood,4)
    if(i%2===0)d.rod([0,2.623,0],p(i,.53),.016,C.wood,K.wood,4)
    const a=p(i,1),b=p(i+1,1)
    g.tri(a,b,[.5*(a[0]+b[0]),2.619,.5*(a[2]+b[2])],k,K.cloth)
  }
  g.disc(0,2.725,0,r,.671,'roof','wood').cap=(x,z)=>g.y+3.394-.621*Math.hypot(x-g.x,z-g.z)/r
}
