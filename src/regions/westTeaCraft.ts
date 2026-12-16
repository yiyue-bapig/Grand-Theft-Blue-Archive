import { K, type Build } from '../geometry'
import { blend, cos, sin, TAU, PI, tint, random, type Pt } from '../math'
import { spin, sweep, grid, roundel } from './harborForms'

const hemp=0xab763f,straw=0xe0af6e,amber=0xe7ad48,cedar=0x613227
const paper=0xffedc3,ink=0x163e39,jade=0x29665b,red=0xad3d24

// Interlaced strips pass in front of and behind the uprights. Darker lower
// edges and a slight radial offset keep them legible in the shadow of the rim.
export function weave(g:Build,r:number,h:number,deep:boolean){
  const n=deep?32:40,count=deep?11:4,foot=deep?.671:.906
  const section=(t:number)=>r*(foot+.071+(1-foot-.071)*t)
  const p=(j:number,k:number,inner=0):Pt=>{
    const a=j*TAU/n,t=k/count
    const w=section(t)+.006+inner
    return [w*cos(a),h*(.102+t*.847),w*sin(a)]
  }
  const d=g.detail(2)
  for(let i=0;i<n;i++){
    const col=i%3===0?0xbd8846:0xe6b978
    const a=i+.157,b=i-.157
    d.quad(p(a,0),p(a,count),p(b,count),p(b,0),col,K.wood,[[0,0],[0,.37],[.031,.37],[.031,0]])
    for(let k=0;k<count;k++){
      const r=((i+k)%2===0?.006:-.006)
      const u=p(i,k+.078,r),v=p(i,k+.922,r),w=p(i+1,k+.922,-r),z=p(i+1,k+.078,-r)
      const hi=(i*3+k)%5===0?0xd39957:straw,lo=tint(hi,.687)
      const l=r>0?hi:lo,m=r>0?lo:hi
      d.quad(u,v,w,z,hi,K.wood,[[0,0],[.027,0],[.027,.082],[0,.082]],undefined,
        [tint(l,.88),l,m,tint(m,.86)])
    }
  }
  for(let i=0;i<n;i+=2){
    const a=i*TAU/n
    const tie=(u:number,s:number):Pt=>{
      const rad=r*(.985+.086*sin(u)),v=a+s*.015
      return [rad*cos(v),h+.019*cos(u),rad*sin(v)]
    }
    for(let j=0;j<7;j++){
      const b=j*.64-2.26
      d.quad(tie(b,-1),tie(b,1),tie(b+.64,1),tie(b+.64,-1),i%4?cedar:hemp,K.wood)
    }
  }
}

// Layer individual folded blades across the load. Each has two distinct
// faces and a continuous, brighter midrib from its base to the pointed tip.
export function teaLoad(g:Build,r:number,y:number,h:number,amount:number){
  const rng=random(Math.floor((g.x+g.z)*4185)|0)
  const d=g.detail(2)
  for(let i=0;i<amount;i++){
    const t=Math.sqrt((i+.25*rng())/amount)
    const u=r*.861*t,a=i*2.39996+.45*rng()
    const px=u*cos(a),pz=u*sin(a)
    const py=y+h*(1-.877*t*t)-.013*rng()
    const b=a+1.87*rng()-.21,l=(.082+.197*rng())*r
    const dx=cos(b)*l,dz=sin(b)*l,dy=l*(.087+.316*rng())
    const col=blend(0x266846,0xb8d348,rng()),v=tint(col,1.247)
    const base:Pt=[px-dx,py-.408*dy,pz-dz],top:Pt=[px+dx,py+.793*dy,pz+dz]
    const ridge:Pt=[px,py+dy,pz]
    for(const s of [-.378,.378]){
      const edge:Pt=[px-dz*s,py+.22*dy,pz+dx*s]
      d.tri(base,ridge,edge,col,K.hedge,undefined,undefined,[tint(col,.625),v,col])
      d.tri(edge,ridge,top,col,K.hedge,undefined,undefined,[col,v,tint(col,1.11)])
    }
  }
}

export function lantern(g:Build,r:number){
  const d=g.detail(1),w=r/.145
  grid(g,24,9,K.silk,(i,j)=>{
    const u=i/24,v=j/9,a=u*TAU,b=(v-.5)*1.988
    const x=cos(a)*cos(b),z=sin(a)*cos(b)
    return [[x*r,1.52*r*sin(b),z*r],[x,sin(b),z],0xfa9447,u,v]
  })
  for(const s of [-1,1]){
    g.post(0,r*(s*1.27-.096),0,r*.607,r*.192,ink,12,K.lacquer)
    g.post(0,r*(s*1.377-.037),0,r*.542,r*.074,amber,12,K.bronze)
  }
  for(let j=0;j<8;j++){
    const a=TAU*j/8
    sweep(d,t=>{
      const b=(t-.5)*2
      return [cos(a)*r*cos(b),r*1.52*sin(b),sin(a)*r*cos(b)]
    },7,.0024*w,0xeab054,K.bronze,3)
  }
  d.post(0,-r*1.86,0,.013*w,r*.472,cedar,5)
  d.oval(0,-r*1.69,0,.031*w,.038*w,.031*w,amber,K.bronze,7,4)
  d.post(0,-r*2.34,0,.041*w,r*.581,red,8,K.cloth,.023*w)
}

export function sunHat(g:Build){
  // The harvester's hanging hat faces the path. Woven concentric panels
  // are gathered over a small brass point and a tied chin strap.
  const p=(t:number,a:number):Pt=>{
    const u=.306*t
    return [u*cos(a),u*sin(a),.206*(1-t)**1.28+.016*cos(2*a)*t]
  }
  const rnd=random(408)
  for(let j=0;j<28;j++){
    const a=TAU*j/28,b=TAU*(j+1)/28
    const c=blend(straw,hemp,rnd()*.62)
    for(let k=0;k<5;k++){
      const u=.06+.188*k,v=k===4?1:u+.188
      g.quad(p(u,a),p(u,b),p(v,b),p(v,a),k===3?jade:c,K.wood,[[0,u],[.046,u],[.046,v],[0,v]])
    }
    if(j%2===0)g.rod(p(.081,a),p(.998,a),.0035,0xe4bb75,K.wood,4)
  }
  g.oval(0,0,.199,.036,.036,.019,amber,K.bronze,10,4)
  sweep(g,t=>p(1,TAU*t),28,.012,hemp,K.wood,5)
  sweep(g,t=>[-.181*cos(t*PI),-.109-.336*sin(t*PI),.016*sin(t*PI)],20,.009,red,K.cloth,4)
  g.oval(0,-.44,.017,.023,.031,.023,amber,K.bronze,6,4)
}

export function dial(g:Build){
  roundel(g,.151,.009,amber,K.bronze,24)
  roundel(g,.133,.005,jade,K.lacquer,24)
  for(let i=0;i<=48;i++){
    const a=PI*(i-24)/32,rad=i%4===0?.097:.116
    g.rod([rad*sin(a),rad*cos(a),.006],[.126*sin(a),.126*cos(a),.006],
      i%4===0?.0034:.00173,i>40?red:ink,K.panel,4)
  }
  g.rod([.023,-.032,.011],[-.067,.083,.011],.005,red,K.lacquer,5)
  g.tube([0,0,.008],[0,0,.018],.017,.013,amber,10,K.bronze)
  g.sign(0,-.089,.009,.093,.037,'500 g',ink,-1,'plate')
}

export function vessel(g:Build){
  spin(g,[[0,0],[.064,0],[.064,.015],[.079,.046],[.091,.13],[.084,.132],[.071,.042],[0,.024]],0x90b9ab,K.enamel,16)
  g.tube([0,.124,0],[0,.13,0],.093,.093,amber,16,K.bronze,false)
  g.post(0,.079,0,.08,.022,0x99612b,16,K.lacquer)
  sweep(g,t=>[.077+.054*sin(PI*t),.079+.042*cos(PI*t),0],10,.011,paper,K.enamel,5)
  g.oval(.011,.102,.009,.031,.004,.009,0x619045,K.hedge,7,3)
}

export function ledger(g:Build){
  for(let i=0;i<2;i++){
    const pile=g.at(0,.035*i,0,(i-.5)*.288)
    pile.box(0,0,0,.232,.031,.305,0xe5d8b3,K.cloth)
    for(const z of [0,.03])pile.box(0,z,0,.247,.005,.312,i===0?ink:0x853a23,K.cloth)
    pile.box(-.099,.034,0,.008,.004,.311,0xebc874,K.wood)
    pile.box(.068,.034,-.055,.051,.004,.142,paper,K.cloth)
    for(let j=0;j<6;j++)pile.box(.068,.038,-.105+j*.018,.033,.002,.003,cedar)
  }
  g.tube([-.17,.091,.157],[.137,.091,.081],.008,.007,0x3e3b36,7,K.lacquer)
  g.tube([-.193,.091,.163],[-.17,.091,.157],0,.008,amber,6,K.gold)
}
