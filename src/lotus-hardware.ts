import {Build,K} from './geometry'
import {compact,lite} from './build-mode'
import {half,PI,cos,sin,TAU,tint,type Pt} from './math'
import {petal} from './ornament'

const brass=0xc39958,slate=0x405158,ivory=0xebebdb,jade=0x2d665e,
  ink=0x253a41,coral=0xb84f34,copper=0x8bb2a9
const pair=[-1,1]

// Flexible dark seal, folded access cheeks and shaped aluminium kick plates
// on the pair of garden terminals. Opening the map needs the front slot clear.
export function kioskFrame(g:Build,tiger:boolean){
  const d=g.detail(1),q=d.detail(2)
  const stripe=tiger?coral:jade
  g.bevel(0,-.068,0,.986,.109,.62,slate,K.panel,.032)
  for(const s of pair){
    const f=d.at(s*.556,0,0,s*half)
    // Side cheeks bridge the height difference between the two outer skins.
    f.bevel(0,.382,-.011,.517,1.265,.116,ink,K.panel,.025)
    f.bevel(0,.437,.037,.458,.321,.052,slate,K.panel,.013)
    for(let j=0;j<4;j++){
      const y=.482+j*.07
      f.beam([-.187,y,.063],[.172,y+.023,.063],.044,.028,ivory,K.enamel)
    }
    f.box(0,1.519,.044,.441,.051,.025,stripe,K.lacquer)
    const edge=q.at(s*.408,.841,.344)
    for(const y of [-.298,.509])edge.tube([0,y,-.03],[0,y,.018],.024,.021,brass,8,K.bronze)
    // Top visor gussets tie the projecting rain hood back into the case.
    const shape=(x:number,y:number,z:number):Pt=>[s*(.344+x),y,z]
    for(const v of [-.013,.013]){
      q.tri(shape(v,1.753,.434),shape(v,1.753,.29),shape(v,1.58,.29),stripe,K.enamel)
    }
    q.quad(shape(-.013,1.753,.434),shape(.013,1.753,.434),shape(.013,1.58,.29),shape(-.013,1.58,.29),brass,K.bronze)
  }
  // Directional relief on the rear hatch is visible from the return walk.
  const back=q.at(0,1.752,-.304,PI)
  back.bevel(0,-.05,-.029,.786,.086,.096,ink,K.panel,.011)
  back.box(0,-.024,.021,.653,.019,.014,brass,K.bronze)
  if(!lite)for(const s of pair)for(const x of [-.102,.102]){
    const h=q.at(x,.098,.37*s,s>0?0:PI)
    h.tube([0,0,-.011],[0,0,.023],.035,.028,brass,8,K.bronze)
    h.tube([0,0,.022],[0,0,.027],.019,.016,ink,6,K.panel)
  }
}

// A brass hood and a flush glass strip on each pedestrian call box. The
// unlit backplate is tied to the curb, not to the thin roadway markings.
export function callBox(g:Build){
  const d=g.detail(2)
  g.post(0,-.037,0,.184,.118,slate,8,K.panel,.161)
  d.post(0,.081,0,.187,.02,jade,12,K.enamel)
  for(const s of pair){
    const f=d.at(0,2.71,s*.175,s>0?0:PI)
    f.beam([-.311,.287,.029],[.311,.287,.029],.183,.026,ink,K.panel)
    f.beam([-.304,.279,.112],[.304,.279,.112],.021,.019,brass,K.bronze)
    for(const j of pair){
      f.tri([j*.307,.282,-.015],[j*.307,.282,.113],[j*.307,.097,-.015],slate,K.enamel)
    }
  }
}

// Cut the water-facing edge into three bays, each with a tide gauge over
// the corresponding pier. Never bridge the pedestrian gap at the side spur.
export function bridgeApron(g:Build,length:number,side:number){
  const x=side*7.94
  const d=g.at(x,0,0,side*half,1)
  const ranges=[[-31.66,-10.21],[-length-9.79,-36.37]]
  for(const [a,b] of ranges){
    const left=-side*b,right=-side*a
    const mid=(left+right)*.5,w=b-a
    d.box(mid,-.442,.003,w,.133,.072,slate,K.panel)
    d.box(mid,-.416,.042,w,.031,.016,0x98bcb0,K.enamel)
    const near=d.detail(2)
    const rows=Math.max(1,Math.round(w/3.6))
    for(let j=0;j<rows;j++){
      const k=left+(j+.5)*(right-left)/rows,f=near.at(k,-.196,-.003)
      for(const s of pair){
        const p=(n:number,y:number,z:number):Pt=>[s*n,y,z]
        // Folded stone scarf on either side of a small polished keel.
        f.tri(p(.049,.021,.015),p(.749,.061,0),p(.371,-.025,.026),0xb3c8c6,K.carving)
        f.tri(p(.049,.021,.015),p(.371,-.025,.026),p(.233,-.057,0),0x88a3a7,K.carving)
      }
      if(!lite)f.tube([0,0,-.012],[0,0,.031],.071,.054,brass,6,K.bronze)
    }
  }
  for(const j of [0,2]){
    const f=d.at(side*(10+(j+.5)*length/3),-.193,.028)
    f.bevel(0,-.174,0,.283,.347,.103,jade,K.lacquer,.023)
    f.tube([0,0,.036],[0,0,.082],.125,.109,brass,8,K.bronze)
    f.tube([0,0,.076],[0,0,.097],.091,.076,0xffefbf,8,K.lamp)
  }
}

// Segmented, low-relief ceramic fans lie under the translucent water, on
// the radial tile bed. Each return grille is centred below a falling stream.
export function poolBed(g:Build){
  const d=g.detail(2),seat=.359
  for(let j=0;j<8;j++){
    const s=d.at(0,seat,0,j*PI/4)
    const r=s.at(0,0,3.228)
    const n=compact?8:12
    r.post(0,.001,0,.182,.021,brass,n,K.bronze,.173)
    r.post(0,.021,0,.139,.009,ink,n,K.enamel)
    for(let k=-2;k<=2;k++){
      const x=k*.044
      const z=Math.sqrt(.138**2-x*x)
      r.box(x,.029,0,.018,.008,z*2,0x90b9ab,K.enamel)
    }
    const at=(u:number,v:number,y=-.001):Pt=>{
      const a=v*.337*(.58+.42*u)+.074*(1-u),r=1.537+u*1.36
      return [r*sin(a),y,r*cos(a)]
    }
    for(const t of pair){
      const col=j%2?0x86c3b7:0x609c9c
      const k=compact?3:5
      for(let i=0;i<k;i++){
        const a=i/k,b=(i+1)/k
        const p=(u:number)=>at(u,t*(.075+.39*sin(u*PI)),lite?-.001:.008)
        const rib=(u:number)=>at(u,0,.009+.019*sin(u*PI))
        s.quad(rib(a),rib(b),p(b),p(a),tint(col,t>0?1:.88),K.tessera)
        if(i===0||i===k-1){
          const q=i===0?0:1
          s.tri(rib(q),p(q),at(q,0,-.002),jade,K.enamel)
        }
        if(!lite)s.quad(p(a),p(b),at(b,t*(.103+.39*sin(b*PI))),at(a,t*(.103+.39*sin(a*PI))),brass,K.bronze)
      }
    }
    // The eight dark outer belt plates stay below the seat's raised top.
    const outer=s.at(0,.385-seat,4.083)
    outer.tube([0,0,-.026],[0,0,.046],.104,.088,ink,8,K.panel)
    if(!compact)for(let i=0;i<5;i++){
      const a=i*TAU/5
      petal(outer,0,0,.046,.076*sin(a),.076*cos(a),.017,.012,brass,K.bronze)
    }
    outer.tube([0,0,.046],[0,0,.057],.022,.018,copper,6,K.enamel)
  }
}
