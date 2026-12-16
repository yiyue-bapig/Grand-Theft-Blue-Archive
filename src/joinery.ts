import {Build,K} from './geometry'
import {C,sides} from './craft'
import {abs,PI,half,TAU,tint,mix,max,min,cos,sin,hypot,type Pt,type XZ} from './math'
import {turn,petal,rosette} from './ornament'

const copper=0xb68949,cream=0xddd2b5,umber=0x5b2b22,dark=0x31272a,teal=0x276a64
export function baseAndCapital(g:Build,h:number,r:number,col:number,trim:number,bw:number){
  const d=g.detail(1),f=g.detail(2),big=r>.31
  const count=big?24:14
  g.bevel(0,0,0,3.14*r,.126,3.14*r,0x797d83,K.ashlar,.037)
  // A solid carved inverted lotus over a rebated square plinth.
  const p:XZ[]=[[.092,r*1.394],[.131,r*1.604],[.166,r*1.648],[.206,r*1.62],
    [.249,r*1.305],[.282,r*1.25],[.337,r*1.31],[.36,r*1.34],[.411,r*1.29],[.455,r*.86]]
  turn(g,p,0xd9d5c7,K.carving,count,0)
  g.post(0,.412,0,r,h-.396,col,count,K.lacquer,r*.945)
  g.disc(0,0,0,r*1.1,h,'wall','wood')
  d.post(0,.433,0,r*1.077,.135,tint(col,.638),count,K.lacquer)
  d.post(0,.557,0,r*1.062,.04,trim,count,K.bronze)
  d.post(0,h-.64,0,r*1.097,.063,trim,count,K.gold)
  d.post(0,h-.537,0,r*1.116,.19,tint(col,.68),count,K.lacquer)
  d.bevel(0,h-.333,0,r*2.64,.331,r*2.64,col,K.lacquer,.043)
  f.post(0,h-.854,0,r*1.035,.035,trim,count,K.bronze)
  if(big){
    const u=f.at(0,.269,0)
    u.post(0,.01,0,r*1.292,.032,0x8f8161,24,K.bronze)
    d.post(0,.673,0,r*1.035,.291,0x672825,20,K.lacquer)
    for(let j=0;j<16;j++){
      const a=u.at(0,0,0,j*TAU/16)
      // Splayed collar leaves. Their foot follows the curved coved base.
      const w=.248*r,lo:Pt=[0,-.114,r*1.668],top:Pt=[0,.008,r*1.291]
      const spine:Pt=[0,-.044,1.59*r],p:Pt=[-w,-.066,1.56*r],q:Pt=[w,-.066,1.56*r]
      a.tri(lo,p,spine,0xbbb3a4,K.carving);a.tri(lo,spine,q,0xd6ceb8,K.carving)
      a.tri(spine,p,top,0xc6c4ba,K.carving);a.tri(spine,top,q,0xdad4c8,K.carving)
      const rim=a.at(0,.553,1.06*r)
      if((j&1)===0)rosette(rim,tint(trim,.97),min(.09,r*.187),-.012,6)
      else petal(rim,0,-.073,-.005,0,.146,.032,.017,copper,K.bronze)
    }
    for(const y of [.667,.956])d.post(0,y,0,r*1.069,.022,trim,24,K.bronze)
    for(const y of [.619,.999])f.post(0,y,0,r*1.014,.011,copper,24,K.bronze)
  }
  if(bw<=0)return
  const bracket=col===C.red?0x246d6c:C.wood
  g.bevel(0,h-.17,0,1.4*bw,.26,2.76*r,bracket,K.lacquer,.024)
  d.bevel(0,h-.28,0,.75*bw,.11,.78*bw,trim,K.bronze,.014)
  for(const i of sides){
    d.bevel(i*.485*bw,h+.02,0,.33*bw,.24,.64*bw,col,K.lacquer,.032)
    d.bevel(0,h+.09,i*.39*bw,.24*bw,.21,.64*bw,bracket,K.lacquer,.031)
    d.beam([i*.23*bw,h-.486,0],[i*.78*bw,h-.084,0],r*.77,.106*bw,col,K.lacquer)
    f.bevel(i*.626*bw,h-.13,.39*r,.143,.168,.39,trim,K.bronze,.019)
    if(big)for(const j of sides){
      const a=f.at(0,h-.072,0,j>0?0:PI)
      bracketArm(a,i,bw*.866,.216,bracket,trim)
    }
  }
}
function bracketArm(g:Build,i:number,l:number,halfZ:number,col:number,metal:number){
  const outline:XZ[]=[[.16,-.2],[.33,-.2],[.39,-.14],[.434,-.028],[.51,.056],[.58,.071],[.63,.13],[.726,.224],
    [.807,.261],[.94,.258],[1,.328],[1,.438],[.91,.451],[.85,.392],[.69,.395],[.58,.306],[.44,.285],[.21,.189]]
  const p=(j:number,z:number):Pt=>{
    const [x,y]=outline[j]
    return [i*x*l,(y-.35)*l,z]
  }
  const c:Pt=[i*.49*l,-l*.22,halfZ]
  for(let j=0;j<outline.length;j++){
    const k=(j+1)%outline.length
    g.tri(c,p(j,halfZ),p(k,halfZ),col,K.lacquer)
    g.quad(p(j,halfZ),p(j,0),p(k,0),p(k,halfZ),tint(col,.85),K.lacquer)
  }
  const edge:Pt[]=[]
  for(const j of [1,2,3,4,5,6,7,8,9,10,11]){
    const a=p(j,halfZ+.002)
    a[0]-=.013*i;a[1]+=.023
    edge.push(a)
  }
  for(let j=1;j<edge.length;j++)g.rod(edge[j-1],edge[j],.012,metal,K.bronze,4)
  rosette(g.at(i*.51*l,-.153*l,halfZ),0xd6b86e,.075,.006,6)
}
// Projecting carved corner spandrels: three waves grow from a central curl
// into a bracket seated under the beam, terminating in trefoil leaves.
export function cloudSpandrel(g:Build,len:number,high:number,sign:number){
  const c=g.detail(1),f=g.detail(2)
  const q=(t:number):XZ=>[.032+.968*t,.101+.846*(1-Math.pow(1-t,2.71))+.027*sin(t*PI*7)]
  const p=(t:number,d:number,z:number):Pt=>{
    const [x,y]=q(t)
    return [x*len*sign,(y+d-1.036)*high,z]
  }
  const n=25
  for(let j=0;j<n;j++){
    const a=j/n,b=(j+1)/n
    c.quad(p(a,0,.105),p(b,0,.105),[p(b,0,0)[0],0,.105],[p(a,0,0)[0],0,.105],0x8b2e24,K.lacquer)
    c.quad(p(a,0,.105),p(a,0,-.128),p(b,0,-.128),p(b,0,.105),umber,K.lacquer)
    c.quad(p(a,.019,.11),p(b,.019,.11),p(b,.037,.118),p(a,.037,.118),0xe0bd6b,K.gold)
    f.quad(p(a,.053,.108),p(b,.053,.108),p(b,.061,.109),p(a,.061,.109),0xceb581,K.gold)
  }
  const a=f.at(.191*len*sign,-.24*high,.117)
  const r=high*.141
  rosette(a,0xd4aa5e,r,0,8)
  for(const j of [1,-1]){
    let prev:Pt=[0,0,.016]
    for(let n=0;n<26;n++){
      const u=n/25,angle=-1.95*PI*u
      const radius=high*.114*(1-u*.923)
      const p:Pt=[sign*(high*.175+cos(angle)*radius)*j,0+sin(angle)*radius,.012]
      if(n)a.rod(prev,p,.015,0xecc876,K.bronze,5)
      prev=p
    }
    if(j===1)petal(a,sign*high*.23,.016,0,sign*len*.204,.139*high,.067,.033,0xc99952,K.bronze)
    if(j===1)petal(a,-sign*high*.131,-.086,.01,-sign*.126*len,-high*.241,.074,.023,0xcf9450,K.bronze)
    if(j===1)a.bevel(-.086*len*sign,.08*high,-.027,.32*len,.071,.106,teal,K.lacquer,.014)
  }
}
