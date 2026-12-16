import type {City} from '../city'
import {Build,K} from '../geometry'
import {half,TAU,sin,cos,tint,type Pt} from '../math'
import {lite,compact} from '../build-mode'

const bronze=0xcf9850,iron=0x33454e,cedar=0x8f482f,elm=0xc57e48,teal=0x216664
const sides=[-1,1]
// +Z faces the channel. Negative rotation sends the lower paddles with
// the current. Each tilted bamboo cup empties towards the stone bank.
export const wheel={x:106.78,y:.045,z:-91.82,cups:16,period:1.44}
export const wheelFrame=(g:Build)=>g.at(wheel.x,wheel.y,wheel.z,half)

function drum(g:Build){
  const steps=lite?32:48,facets=compact?5:lite?6:9
  const axle=(a:number,b:number,r:number,t:number,c:number,k:number)=>g.tube([0,0,a],[0,0,b],r,t,c,lite?12:20,k)
  axle(-.32,.32,.347,.347,cedar,K.wood)
  for(const s of sides){
    axle(.304*s,.353*s,.384,.341,iron,K.bronze)
    axle(.352*s,.366*s,.311,.297,bronze,K.bronze)
    axle(.365*s,.381*s,.185,.175,teal,K.enamel)
    // The two rims have bevelled outer cheeks and real inner faces.
    const at=(i:number,r:number,z:number):Pt=>[r*cos(TAU*i/steps),r*sin(TAU*i/steps),z*s]
    for(let i=0;i<steps;i++){
      const strip=(r:number,z:number,rr:number,zz:number,c:number,k:number)=>{
        const j=s>0?i:i+1,l=s>0?i+1:i
        g.quad(at(j,r,z),at(l,r,z),at(l,rr,zz),at(j,rr,zz),c,k,
          [[0,0],[r*TAU/steps,0],[r*TAU/steps,.18],[0,.18]])
      }
      const c=tint(cedar,.99+.11*sin(11.43*i))
      strip(2.97,.16,2.97,.249,elm,K.wood)
      strip(2.97,.249,2.764,.249,c,K.wood)
      strip(2.764,.249,2.764,.16,0x643626,K.wood)
      strip(2.764,.16,2.97,.16,c,K.wood)
      if(!compact)strip(2.951,.253,2.922,.253,bronze,K.bronze)
      if(!lite)strip(2.794,.253,2.775,.253,0xe8b76d,K.bronze)
    }
  }
  for(let i=0;i<wheel.cups;i++){
    const t=i*TAU/wheel.cups,c=cos(t),s=sin(t)
    const p=(r:number,u:number,z:number):Pt=>[r*c-u*s,r*s+u*c,z]
    const wood=tint(elm,1+.084*sin(i*7.1))
    // Forked spokes are tenoned to both cheeks. The smaller braces close
    // the triangles at every alternate joint without blocking the view.
    if(i%2===0){
      for(const b of sides){
        const z=.196*b
        g.beam(p(.241,0,z),p(2.874,0,z),.089,.122,cedar,K.wood)
        for(const k of sides)g.beam(p(1.45,0,z),p(2.79,.551*k,z),.063,.076,wood,K.wood)
        if(!compact)g.tube(p(.252,0,b*.362),p(.252,0,b*.393),.031,.027,iron,6,K.panel)
      }
    }
    g.rod(p(2.846,0,-.267),p(2.846,0,.267),.047,iron,K.bronze,6)
    for(const b of sides)g.tube(p(2.846,0,.25*b),p(2.846,0,.287*b),.081,.064,bronze,lite?5:7,K.bronze)
    // A raked scoop with a folded leading edge. Close both edges so the
    // overhead camera sees the thickness of each individual board.
    const edge=(n:number,side:number):Pt=>p(n?3.324:2.899,n?-.092:.03,side*.237)
    const a=edge(0,-1),b=edge(0,1),d=edge(1,-1),e=edge(1,1)
    const l=p(2.913,.086,-.237),m=p(2.913,.086,.237),q=p(3.34,-.035,-.237),u=p(3.34,-.035,.237)
    g.quad(a,d,e,b,wood,K.wood)
    g.quad(l,m,u,q,tint(cedar,1.05),K.wood)
    g.quad(d,q,u,e,teal,K.lacquer)
    g.quad(a,b,m,l,cedar,K.wood)
    g.quad(a,l,q,d,bronze,K.bronze)
    g.quad(b,e,u,m,bronze,K.bronze)
    const cup=(t:number)=>p(3.165-.16*t,.129+.087*t,.194-.602*t)
    g.tube(cup(0),cup(.97),.084,.116,i%3===1?0xb68f52:0xd7aa61,facets,K.wood)
    g.tube(cup(.917),cup(1),.126,.128,teal,facets,K.enamel,false)
    g.tube(cup(.973),cup(.986),.101,.105,0x233d3d,facets,K.panel)
    if(!lite){
      for(const f of [.12,.57])g.tube(cup(f),cup(f+.059),.117,.117,0x573c2b,7,K.wood,false)
      g.tube(cup(.995),cup(1.012),.131,.131,bronze,facets,K.bronze,false)
    }
    g.beam(p(3.11,-.012,-.152),p(3.106,.171,-.152),.079,.081,iron,K.bronze)
  }
}

function cradle(f:Build){
  const d=f.detail(1),fine=f.detail(2)
  // The cantilever plate is bolted into the existing coping. The entire
  // wheel and its discharge channel stay on the water side of the parapet.
  for(const k of sides){
    const x=k*1.084
    f.bevel(x,-1.432,-.671,.529,1.41,.248,0x738789,K.ashlar,.071)
    f.box(x,-.572,-.526,.329,.432,.111,iron,K.panel)
    f.beam([x,-.369,-.501],[0,.042,-.501],.111,.194,cedar,K.wood)
    f.beam([x,-1.229,-.528],[0,.04,-.528],.107,.102,teal,K.lacquer)
    d.tube([x,-.347,-.492],[x,-.347,-.438],.063,.058,bronze,8,K.bronze)
    d.beam([x,-1.359,-.684],[x,-.279,-.491],.131,.121,iron,K.panel)
  }
  f.tube([0,0,-.766],[0,0,-.431],.388,.3,iron,12,K.bronze)
  f.tube([0,0,-.47],[0,0,.44],.117,.117,iron,12,K.panel)
  f.tube([0,0,.415],[0,0,.494],.139,.141,bronze,10,K.gold)
  d.tube([0,0,.494],[0,0,.517],.107,.094,teal,8,K.lacquer)
  d.beam([0,-.097,.523],[0,.097,.523],.027,.024,bronze,K.gold)
  const fall=(x:number)=>2.481-x*.082
  for(const k of sides){
    const z=-.619+k*.119
    f.beam([-.657,fall(-.657),z],[2.586,fall(2.586),z],.042,.194,teal,K.lacquer)
    d.beam([-.669,fall(-.669)+.097,z],[2.586,fall(2.586)+.097,z],.051,.032,bronze,K.bronze)
  }
  f.beam([-.65,fall(-.65)-.095,-.619],[2.56,fall(2.56)-.095,-.619],.255,.038,cedar,K.wood)
  f.box(-.651,fall(-.651)-.087,-.619,.047,.187,.233,teal,K.lacquer)
  const flow=(x:number,k:number):Pt=>[x,fall(x)-.027,-.619+.098*k]
  f.quad(flow(-.631,1),flow(2.554,1),flow(2.554,-1),flow(-.631,-1),0x64c7ce,K.stream,[[0,3.16],[0,0],[1,0],[1,3.16]])
  for(const x of [-.391,1.57]){
    f.post(x,-.132,-.626,.086,fall(x)+.04,cedar,7,K.wood)
    d.post(x,-.083,-.626,.127,.384,iron,8,K.panel)
    for(const k of sides)d.beam([x,1.93,-.592],[x+k*.392,fall(x+k*.392)-.092,-.592],.074,.074,cedar,K.wood)
    if(!lite)for(const y of [.32,1.86,2.136])fine.post(x,y,-.626,.096,.046,bronze,8,K.bronze)
  }
  f.post(2.531,-.437,-.62,.116,2.721,0x31726d,10,K.enamel)
  f.post(2.531,2.051,-.62,.123,.244,iron,10,K.panel,.164)
  for(const y of [-.063,.578,1.494,2.271])d.post(2.531,y,-.62,.167,.071,bronze,9,K.bronze)
  f.beam([2.531,-.334,-.617],[2.531,-.378,-.889],.219,.21,teal,K.enamel)
}

export function waterwheel(city:City){
  const f=wheelFrame(city.g)
  cradle(f)
  const rotor=city.moving(f,drum).children[0]
  if(!rotor)return
  rotor.name='听瀑 · 提水筒车'
  const rotate=()=>{
    const angle=-city.studio.u.clockSec.value*(TAU/(wheel.cups*wheel.period))
    if(rotor.rotation.z===angle)return
    rotor.rotation.z=angle
    rotor.updateMatrixWorld(true)
  }
  rotor.onBeforeRender=rotate
  rotor.onBeforeShadow=rotate
}
