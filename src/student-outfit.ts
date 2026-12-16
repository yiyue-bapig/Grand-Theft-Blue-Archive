import type {Pattern} from './streetlife-model'
import {abs,cos,max,mix,PI,sin,smooth,TAU,tint,type Pt} from './math'
import {gaussian,patch,piping,spline} from './streetlife-curves'
import {armSkin} from './student-rig'
import {knitCloth} from './student-cloth-style'

export function schoolOutfit(id:number){
  if(id===2||id===3||id===8||id===9)return 1
  if(id===4||id===5||id>=16&&id<20)return 2
  return 0
}

const cloth=17,ivory=0xfff6de,metal=0xf2ca83
const colours=[
  {knit:0xe8b783,sport:0x98583e,edge:0x713f3b,panel:0xffaf68},
  {knit:0x92b8d6,sport:0x334f83,edge:0x334569,panel:0x69c4dc}
]

// A rolled cuff and two narrow stripes run down the outside of the sleeve.
// They all share the original upper arm, elbow roll and wrist weights.
export function trackSleeve(p:Pattern,role:number,s:number,k:number){
  const {sport,edge,panel}=colours[role]
  const rows=[[.744,.034,.035,.216],[.773,.044,.044,.214],[.824,.051,.052,.209],
    [.913,.047,.05,.193],[.956,.052,.055,.19],[1.026,.056,.062,.185],
    [1.096,.063,.064,.177],[1.145,.062,.054,.164],[1.175,.042,.036,.142],[1.182,.006,.006,.131]]
  const point=(a:number,t:number,lift=0):Pt=>{
    const [y,w,d,x]=spline(rows,t)
    const r=lift+.0026*sin(7*a+4*t)*gaussian((y-.821)/.078)+.0028*sin(36*t)*gaussian((y-.934)/.049)
    return [x*s+(w+r)*sin(a),y,(d+r)*cos(a)-.004*gaussian((y-.96)/.029)]
  }
  patch(p.b,30,32,sport,cloth,(u,t)=>point(TAU*u,t),true)
  for(const [a,b,c] of [[0,.095,edge],[.052,.077,ivory]]){
    patch(p.b,24,4,c,cloth,(u,t)=>point(TAU*u,mix(a,b,t),c===ivory?.003:.002),true)
  }
  for(const [at,col] of [[1.09,ivory],[1.425,panel]]){
    patch(p.b,4,24,col,cloth,(u,t)=>point(s*(at+.23*u),.098+.82*t,.0025))
  }
  p.stitch((x,y,z)=>armSkin(k,x,y,z,true))
}

// Wrap the same chest profile as the blouse. The V-shaped cut leaves the
// original tie or bow visible. Hem, lapel and pocket details share one skin.
export function schoolLayer(p:Pattern,role:number,outfit:number){
  const {knit,sport,edge,panel}=colours[role],jacket=outfit===2
  const colour=jacket?sport:knit
  const seam=(a:number,v:number,lift=0):Pt=>{
    const s=sin(a),c=cos(a)
    const notch=max(0,1-abs(a)/(jacket?.57:.795))
    const neck=1.182-(jacket?.12:.164)*notch-.021*abs(s)**5
    const y=mix(jacket?.868:.877,neck,v)
    const belly=gaussian((y-.867)/.041),shoulder=smooth(.924,1.14,y),collar=smooth(1.086,1.193,y)
    const r=lift+.0027*sin(12*a+4*v)*(1-v)*v*3+.006*belly+(jacket?.004:0)
    const width=.152+.013*shoulder-.014*collar+r
    const depth=.116+.012*shoulder-.034*collar+r
    return [s*width,y,c*depth]
  }
  const b=p.b
  patch(b,64,24,colour,jacket?cloth:knitCloth,(u,t)=>{
    const a=TAU*u-PI
    const rib=!jacket&&p.fine?.039*cos(46*a):0
    return [...seam(a,t),tint(colour,.95+.065*cos(a)+rib-.051*gaussian((t-.134)/.064))]
  },true)
  for(const [lo,hi,col] of [[0,.106,edge],[.039,.067,ivory],[.921,1,edge],[.944,.971,ivory]]){
    patch(b,64,4,col,cloth,(u,t)=>seam(TAU*u-PI,mix(lo,hi,t),col===ivory?.0033:.002),true)
  }
  if(jacket){
    for(const side of [-1,1]){
      patch(b,22,4,panel,cloth,(u,t)=>seam(side*(.074+1.49*u),.72-.23*u+.106*t,.0025))
      patch(b,16,3,ivory,cloth,(u,t)=>seam(side*(.074+1.49*u),.67-.23*u+.031*t,.0025))
      const pocket=Array.from({length:9},(_,j)=>seam(side*(.814-.046*j),.188+.028*j,.003))
      piping(b,pocket,.006,edge,cloth,12)
      piping(b,pocket.map(([x,y,z]):Pt=>[x,y+.004,z+.003]),.0018,ivory,cloth,12)
    }
    patch(b,4,17,edge,cloth,(u,t)=>seam((u-.5)*.104,t,.004))
    piping(b,Array.from({length:13},(_,i)=>seam(0,i/12,.005)),.00195,metal,3,15)
    p.g.bevel(...seam(0,.895,.008),.008,.018,.004,metal,3,.001)
  }else{
    // A row of sewn lozenges and a small enamel crest on the left breast.
    for(const a of [-.78,-.39,0,.39,.78]){
      patch(b,5,8,ivory,cloth,(u,t)=>seam(a+.163*(2*u-1)*(1-abs(2*t-1)),.22+.23*t,.0022))
      for(const s of [-1,1])piping(b,Array.from({length:7},(_,i)=>seam(a+s*.058*(i-3),.206+.042*i,.0036)),.0015,edge,cloth,8)
    }
    const [x,y,z]=seam(.67,.704,.002)
    const badge=p.g.at(x,y,z,.58)
    badge.oval(0,0,0,.017,.021,.0034,edge,cloth,10,5)
    badge.oval(0,0,.003,.014,.018,.002,metal,3,10,5)
    badge.oval(0,.002,.005,.008,.011,.002,panel,cloth,9,4)
  }
  p.stitch((_,y)=>[0,1,smooth(.86,.946,y)])
}
