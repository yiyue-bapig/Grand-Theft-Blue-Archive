import type {City} from '../city'
import {sides} from '../craft'
import {Build,K} from '../geometry'
import {TAU,PI,sin,cos,mix,type Pt} from '../math'
import {roundel,alchemySeal,spin,sweep} from './harborForms'
import {tea} from './harborTools'

const copper=0xd89846

// A moon window with a real opening. The slots at the top and bottom of the
// surrounding lattice end on the outer moulding instead of crossing the view.
export function moon(g:Build,w:number){
  const f=g.at(0,1.927,0),d=f.detail(1),s=f.detail(2),R=.975
  for(const k of sides){
    f.bevel(0,k*1.026-.05,0,w-.082,.145,.328,tea.walnut,K.wood,.026)
    f.bevel((w*.5-.213)*k,-1.039,0,.158,2.091,.247,tea.cedar,K.wood,.017)
    f.box(k*(w*.5-.433),-.97,0,.064,1.956,.155,tea.lacquer,K.wood)
    d.box(.5*(1.509+w*.5)*k,-.041,0,.362,.064,.166,tea.lacquer,K.wood)
    const front=f.at(0,0,0,k===1?0:PI)
    roundel(front.detail(2).at(0,0,.11),R,.025,copper,K.gold,52)
    roundel(front.detail(2).at(0,0,.083),R-.08,.021,tea.amber,K.wood,52)
    for(const a of sides)for(const b of sides){
      const p=front.at(1.262*a,.597*b,.097)
      for(let j=0;j<3;j++){
        const size=.265-j*.067
        for(const t of sides){
          p.detail(2).beam([0,b*size,0],[a*t*size,0,0],.031,.039,tea.amber,K.wood)
          p.detail(2).beam([0,-b*size,0],[a*t*size,0,0],.031,.039,tea.amber,K.wood)
        }
      }
      for(let j=0;j<6;j++){
        const u=(j+.5)*.183,v=Math.sqrt(Math.max(0,1.045**2-u*u))
        if(v>=1.01)continue
        const y=b>0?v:-1.031
        if(k===1)s.box(u*a,y,0,.057,1.031-v,.093,tea.cedar,K.wood)
      }
      if(k===1){
        d.box(1.051*a,b>0?0:-.989,0,.059,.989,.123,tea.cedar,K.wood)
        d.box(1.237*a,.292*b-.04,0,.638,.073,.135,tea.cedar,K.wood)
      }
    }
  }
  roundel(f,R,.112,tea.walnut,K.wood,52)
  for(const k of sides){
    d.tube([1.277*k,0,.077],[1.277*k,0,.161],.177,.149,tea.jade,8,K.panel)
    roundel(s.at(1.277*k,0,.16),.152,.011,tea.trim,K.gold,12)
  }
}

export function medallion(g:Build,r:number,depth:number,full=true){
  const p=g.at(0,0,depth)
  p.tube([0,0,-.074],[0,0,-.01],r*1.091,r*1.067,tea.walnut,32,K.wood)
  alchemySeal(p,r,tea.jade,tea.chalk)
  roundel(p,r*1.018,r*.066,tea.trim,K.gold,40)
  if(!full)return
  roundel(p.at(0,0,-.028),r*1.139,.028,tea.jade,K.wood,40)
  for(let i=0;i<12;i++){
    const a=i*TAU/12
    const q=(u:number,v:number,z:number):Pt=>[r*(u*cos(a)-v*sin(a)),r*(v*cos(a)+u*sin(a)),z]
    p.quad(q(1.06,0,0),q(1.162,-.078,-.029),q(1.294,0,-.046),q(1.162,.078,-.029),copper,K.gold)
    p.tube(q(1.139,0,-.042),q(1.139,0,.019),.017,.022,tea.trim,7,K.gold)
  }
}

// Compression brackets carved out of a solid board. The underside follows a
// swept ogee ending in a coiled ruyi head, with thin brass on the exposed edge.
export function corbel(g:Build,direction:number,scale=1){
  const s=g.detail(2),f=g.detail(1)
  const edge=(t:number,c:number,z:number):Pt=>{
    const h=t*t*(3-2*t)
    const y=mix(.774*h+.098*t+.048*sin(t*PI*4),.579+.377*t,c)
    return [direction*(.044+1.084*t)*scale,y*scale,z*.107*scale]
  }
  for(let i=0;i<15;i++){
    const a=i/15,b=(i+1)/15
    for(const k of sides){
      f.quad(edge(a,0,k),edge(b,0,k),edge(b,1,k),edge(a,1,k),tea.cedar,K.carving)
      s.quad(edge(a,.17,k*1.04),edge(b,.17,k*1.04),edge(b,.82,k*1.04),edge(a,.82,k*1.04),tea.lacquer,K.lacquer)
      s.quad(edge(a,.22,k*1.061),edge(b,.22,k*1.061),edge(b,.273,k*1.061),edge(a,.273,k*1.061),copper,K.gold)
    }
    for(const h of [0,1])f.quad(edge(a,h,-1),edge(b,h,-1),edge(b,h,1),edge(a,h,1),tea.walnut,K.wood)
  }
  for(const k of sides){
    const p=s.at(.281*scale*direction,.481*scale,k*.117*scale)
    const a=(t:number):Pt=>{
      const theta=TAU*t*1.237,r=scale*(.167-.144*t)
      return [r*cos(theta)*direction+.102*scale*t,r*sin(theta),0]
    }
    sweep(p,a,20,.017*scale,tea.trim,K.gold,4)
  }
  f.bevel(.923*scale*direction,.858*scale,0,.533*scale,.16*scale,.315*scale,tea.walnut,K.wood,.029)
  f.bevel(.866*scale*direction,.979*scale,0,.748*scale,.11*scale,.366*scale,tea.cedar,K.wood,.021)
}

export function silkLamp(city:City,g:Build,x:number,y:number,z:number,r:number){
  const f=g.at(x,y,z),d=f.detail(2),s=f.detail(3)
  f.post(0,-.627*r,0,.027,.643*r,tea.walnut,8,K.wood)
  const globe=f.at(0,-1.63*r,0)
  const rad=(t:number)=>r*(.48+.52*sin(t*PI)**.67)*(1+.023*cos(t*TAU*10))
  const body:[number,number,number][]=[]
  for(let i=0;i<=20;i++){
    const t=i/20
    body.push([rad(t),r*(2.16*t-1.08),i%2===0?0xe9432b:0xcf3328])
  }
  spin(globe,body,tea.silk,K.lamp,16)
  for(const a of sides){
    const h=r*(a*1.092-1.63)
    f.post(0,h-.057,0,.562*r,.106,tea.walnut,14,K.wood)
    d.post(0,h-.017,0,.588*r,.033,copper,16,K.gold)
    d.post(0,h+.096*a-.057,0,.419*r,.107,tea.walnut,14,K.wood,.319*r)
    d.post(0,h-.274*a*r,0,.891*r,.029*r,tea.trim,20,K.gold)
  }
  for(let i=0;i<8;i++){
    const a=TAU*i/8
    sweep(s,t=>[rad(t)*cos(a),r*(2.16*t-2.707),rad(t)*sin(a)],12,.0045,0xa63022,K.wood,3)
  }
  d.post(0,-3.213*r,0,.015,.417*r,tea.trim,8,K.gold)
  spin(d,[[.141,-3.978],[.132,-3.837],[.097,-3.55],[.073,-3.291],[.111,-3.229],[.076,-3.112],[0,-3.082]],
    0xeb983c,K.cloth,10,r)
  d.post(0,-3.372*r,0,.089*r,.106*r,tea.trim,9,K.gold)
  city.lamp(globe,0,0,0,1.13)
}

export function kettle(g:Build){
  const body=0x263036,rim=0xa47f50
  spin(g,[[.237,0],[.27,.018],[.265,.042],[.232,.063],[.24,.146],[.247,.169],[.217,.181],[.152,.137],[.071,.101]],
    0x7d4132,K.panel,24)
  g.post(0,.164,0,.197,.036,0xff743c,20,K.lamp)
  g.post(0,.046,0,.259,.013,rim,24,K.gold)
  spin(g,[[.127,.184],[.175,.199],[.202,.226],[.225,.278],[.231,.356],[.227,.388],
    [.218,.411],[.177,.457],[.137,.473],[.137,.491],[.145,.507],[.094,.52],[.041,.526],[.019,.535],[.027,.555],[0,.577]],
    body,K.enamel,24)
  for(let j=0;j<6;j++){
    const h=.289+.017*j
    g.post(0,h,0,.233-.003*(j-3)**2,.006,0x414b4a,24,K.panel)
  }
  g.post(0,.485,0,.148,.015,tea.trim,24,K.gold)
  g.post(0,.528,0,.034,.029,tea.trim,12,K.gold,.026)
  sweep(g,t=>[.133+.209*t,.319+.187*t-.031*sin(t*TAU),0],
    14,t=>.029+.069*(1-t)**1.47+.011*t**9,body,K.panel,12)
  g.tube([.335,.494,0],[.345,.512,0],.044,.047,rim,14,K.gold)
  g.tube([.343,.51,0],[.347,.514,0],.032,.031,0x17151e,14)
  const arc=(t:number):Pt=>[0,.404+.371*sin(PI*t),.222*cos(t*PI)]
  sweep(g,arc,26,.017,body,K.panel,8)
  sweep(g,t=>arc(.33+.34*t),14,.026,rim,K.wood)
  for(const k of sides){
    g.tube([0,.402,.157*k],[0,.402,.252*k],.052,.04,body,13,K.panel)
    g.tube([0,.402,.252*k],[0,.402,.259*k],.022,.023,tea.trim,10,K.gold)
  }
  for(let j=0;j<12;j++){
    const a=.331+j*.028
    g.tube(arc(a),arc(a+.006),.027,.027,tea.walnut,7,K.wood,false)
  }
}
