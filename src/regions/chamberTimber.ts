import {Build,K} from '../geometry'
import {sides} from '../craft'
import {cos,sin,TAU,tint,type Pt} from '../math'
import {inset} from './detail-cabinet'

const dark=0x57262b,jade=0x246662,glaze=0x639f94,clay=0x95372b
const gilt=0xeab76a,bronze=0xc28d53,blue=0x213e4c

// Downward-facing octagonal caisson. Rings share an exact soffit plane
// with each previous course. The retaining frame sits below the painted
// boards and the ribs run back out to the corners of the square panel.
export function caisson(g:Build,width:number,large=false){
  const a=g.detail(1),d=g.detail(2),q=g.detail(3)
  const r=width*.445
  a.box(0,-.041,0,width,.057,width,dark,K.wood)
  a.box(0,-.058,0,width-.207,.027,width-.207,0x813629,K.lacquer)
  for(const s of sides){
    a.box(s*(width*.5-.063),-.223,0,.132,.241,width,jade,K.lacquer)
    a.box(0,-.223,s*(width*.5-.064),width-.125,.241,.129,jade,K.lacquer)
    d.box(s*(width*.5-.065),-.231,0,.032,.012,width-.073,bronze,K.bronze)
    d.box(0,-.232,s*(width*.5-.064),width-.147,.014,.033,bronze,K.bronze)
  }
  const point=(i:number,u:number,y:number):Pt=>[cos(TAU*i/8)*u*r,y,sin(TAU*i/8)*u*r]
  const ring=(f:Build,u:number,v:number,y:number,y1:number,col:number,k:number)=>{
    for(let i=0;i<8;i++){
      const c=tint(col,i%2?.94:1)
      f.quad(point(i,u,y),point(i+1,u,y),point(i+1,v,y1),point(i,v,y1),c,k)
    }
  }
  ring(a,1,.951,-.056,-.163,clay,K.lacquer)
  ring(a,.951,.904,-.163,-.164,bronze,K.bronze)
  ring(a,.904,.817,-.164,-.094,blue,K.lacquer)
  ring(a,.817,.56,-.094,-.077,jade,K.lacquer)
  ring(a,.56,.53,-.077,-.121,bronze,K.bronze)
  ring(a,.53,.413,-.121,-.074,blue,K.lacquer)
  for(let i=0;i<8;i++){
    a.tri([0,-.074,0],point(i,.413,-.074),point(i+1,.413,-.074),glaze,K.lacquer)
    const span=i%2?1.54:1.086
    d.beam(point(i,.953,-.112),point(i,span,-.112),.097,.116,dark,K.lacquer)
    d.beam(point(i,.954,-.171),point(i,span,-.171),.036,.022,bronze,K.bronze)
    const p=point(i,.538,-.093),m=point(i+.5,.589,-.162),b=point(i+.5,.746,-.104)
    d.tri(p,m,b,gilt,K.bronze)
    d.tri(point(i+1,.538,-.093),b,m,bronze,K.bronze)
    q.tri(point(i,.802,-.106),point(i+.101,.677,-.107),point(i-.101,.677,-.107),glaze,K.enamel)
    const x=point(i,.929,-.195)
    q.post(...x,.044,.046,gilt,8,K.bronze,.062)
  }
  const cap=large?.34:.239
  d.post(0,-.128,0,cap*1.242,.069,dark,12,K.lacquer)
  d.post(0,-.173,0,cap*1.05,.048,bronze,12,K.bronze,cap*1.211)
  d.post(0,-.276,0,cap*.841,.117,large?0xffdc9c:0xe8c390,12,large?K.lamp:K.enamel,cap)
  for(let i=0;i<8;i++){
    const f=q.at(0,0,0,i*TAU/8)
    f.rod([0,-.275,cap*.838],[0,-.166,cap*1.031],.016,bronze,K.bronze,5)
  }
  q.post(0,-.288,0,cap*.907,.029,bronze,12,K.bronze)
  q.post(0,-.301,0,cap*.747,.016,large?0xffe9c0:jade,12,large?K.lamp:K.lacquer)
}

// A bolted, two-stage saddle carries the beam across the column and
// exposes a reduced tenon through a bronze plate. Local +Z faces the lane.
export function beamSeat(g:Build,span:number){
  const d=g.detail(2),q=g.detail(3)
  const b=span*.5
  d.box(0,-.049,.023,span,.117,.236,dark,K.lacquer)
  d.bevel(0,-.002,.063,span+.148,.146,.288,jade,K.lacquer,.022)
  d.box(0,.104,.218,span+.104,.023,.023,bronze,K.bronze)
  for(const s of sides){
    const x=s*(b-.092)
    d.box(x,-.038,.131,.108,.254,.229,clay,K.lacquer)
    d.box(x,.063,.171,.125,.043,.166,gilt,K.bronze)
    q.tube([x,.016,.242],[x,.016,.269],.03,.025,bronze,6,K.bronze)
  }
  d.bevel(0,-.109,.206,.298,.267,.11,bronze,K.bronze,.03)
  d.box(0,-.064,.244,.203,.169,.078,blue,K.enamel)
  d.box(0,-.035,.288,.121,.103,.049,clay,K.wood)
  q.box(0,-.026,.312,.021,.086,.01,dark,K.wood)
}

// A sloping, lacquered reveal brings the shadowed pane forward to meet
// the muntins. The sill is capped with a brass drip and two end protectors.
export function redReveal(g:Build,w:number,h:number,lit:boolean){
  const d=g.detail(2),q=g.detail(3)
  const l=w*.5-.133
  for(const s of sides){
    const x=l*s,u=x-.084*s
    d.quad([x,0,.113],[u,.07,.055],[u,h-.067,.055],[x,h,.113],dark,K.lacquer)
    d.box(x,.014,.104,.027,h-.025,.069,bronze,K.bronze)
    d.box(s*(l+.115),-.115,.105,.151,.139,.177,bronze,K.bronze)
    q.tube([s*(l+.115),-.049,.19],[s*(l+.115),-.049,.204],.027,.021,dark,7,K.lacquer)
    for(const y of [.174*h,.684*h]){
      d.box(x-.037*s,y-.044,.135,.189,.148,.047,dark,K.lacquer)
      inset(q,x-.037*s,y-.022,.161,.136,.102,bronze,K.bronze)
      q.tube([x-.037*s,y+.028,.158],[x-.037*s,y+.028,.181],.031,.025,gilt,6,K.gold)
    }
  }
  d.box(0,-.062,.182,w-.211,.029,.026,gilt,K.bronze)
  d.box(0,h-.089,.163,w-.238,.029,.038,bronze,K.bronze)
  if(!lit)return
  // Backlit bamboo silhouettes are applied to the paper, behind the sash.
  // Two unequal culms, a leaf pair and a fine offshoot at each node.
  for(const s of sides){
    const p=(v:number):Pt=>[s*l*(.673-.28*v),h*(.052+v*(s>0?.51:.684)),.057]
    for(let i=0;i<4;i++){
      const a=p(i/4),b=p((i+1)/4),x=b[0],y=b[1]
      q.quad(a,[a[0]+.031,a[1],.057],[x+.025,y,.057],b,0xad7352,K.wood)
      for(const k of sides){
        const u=x+k*l*.146,v=y+h*(.076+.035*sin(i*3+k))
        q.tri(b,[u,v,.059],[x+.21*k,.058+y,.059],0xb08458,K.wood)
      }
    }
  }
}
