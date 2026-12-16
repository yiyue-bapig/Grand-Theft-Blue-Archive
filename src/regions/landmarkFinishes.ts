import type {City} from '../city'
import {Build,K} from '../geometry'
import {compact} from '../build-mode'
import {cos,sin,half,PI,TAU,type Pt} from '../math'
import {spin,sweep,roundel} from './harborForms'
import {band} from './roomCraft'

const gold=0xf5c16d,copper=0xb7763b,ink=0x252435,jade=0x25635c,teal=0x5caaa3,
  red=0xb63b31,ivory=0xffefce,wood=0x74392c,pink=0xf28689,blue=0x5b91c1
const n=compact?10:16

// A moving ornament is only animated when its mesh is being drawn. All
// parts share a single pivot and use the same lighting as the room.
export function movingFitting(city:City,base:Build,name:string,axis:'y'|'z',model:(local:Build)=>void,
  angle:(clock:number,hour:number)=>number,electric=false){
  const group=city.moving(base,model,false)
  group.name=name
  const part=group.children[0]
  const update=()=>{
    if(electric&&city.studio.u?.blackout?.value)return
    const a=angle(city.studio.u?.clockSec?.value??0,city.studio.hour??12)
    if(part.rotation[axis]===a)return
    part.rotation[axis]=a
    part.updateMatrixWorld(true)
  }
  update()
  part.onBeforeRender=update
}

// Graduated bronze bells slung from the first transverse beam of the hall.
// A rolled, hollow lip and an inset clapper are visible looking up on entry.
export function chimes(room:Build){
  const g=room.finishing().at(0,6.216,12.71,0,2)
  g.bevel(0,-.413,0,6.58,.195,.247,wood,K.lacquer,.04)
  for(const s of [-1,1]){
    g.box(0,-.362,.123*s,6.51,.043,.013,gold,K.bronze)
    for(const x of [.86,2.89]){
      g.box(x*s,-.456,0,.145,.495,.269,copper,K.bronze)
      g.post(x*s,-.534,0,.108,.084,jade,8,K.enamel,.139)
      g.post(x*s,-.095,0,.144,.113,gold,8,K.gold,.184)
    }
    g.oval(s*3.256,-.316,0,.176,.163,.175,gold,K.bronze)
  }
  for(let i=-3;i<=3;i++){
    const h=1.20-.126*Math.abs(i),f=g.at(i*.846,-.682-h,0)
    f.rod([0,h-.012,0],[0,h+.281,0],.049,copper,K.bronze)
    f.rod([0,.23*h,0],[0,h,0],.018,ink,K.bronze)
    f.oval(0,.172*h,0,.074,.128,.074,red,K.lacquer)
    spin(f,[[.154,.908,ink],[.226,.543,ink],[.29,.036,ink],[.311,0,gold],
      [.335,.011],[.34,.067,gold],[.303,.091],[.236,.679],[.222,.85,gold],
      [.177,.918],[.088,.948],[.074,.999,gold],[0,1]],jade,K.bronze,n,h)
    const d=f.detail(3)
    for(const k of [0,1,2,3]){
      const side=d.at(0,0,0,k*half)
      const p=(x:number,y:number,dz=0):Pt=>[h*x,h*y,h*(.324-.111*y)+dz]
      side.quad(p(0,.171),p(.091,.391),p(0,.634),p(-.091,.391),gold,K.gold)
      side.quad(p(0,.246,.004),p(.059,.391,.004),p(0,.538,.004),p(-.059,.391,.004),copper,K.bronze)
      side.oval(0,.398*h,.271*h,.043*h,.043*h,.026*h,teal,K.enamel,6,3)
    }
    if(!compact)for(const h0 of [.13,.665,.76])f.post(0,h0*h,0,h*(.32-.109*h0),.024*h,copper,n,K.bronze)
  }
}

// Align each brass ring with the scope's optical axis, including the dark
// eyecup on the visitor side. The turntable indexes the azimuth on the deck.
export function telescope(frame:Build){
  const g=frame.finishing().detail(2),d=g.detail(3)
  const p=(z:number):Pt=>[0,1.37+.224*z,z]
  for(const [z,len,r,c] of [[-.844,.071,.105,ink],[-.78,.19,.075,copper],
    [-.601,.052,.109,gold],[-.479,.03,.117,gold],[-.29,.033,.116,copper],
    [.142,.091,.154,jade],[.229,.023,.155,gold],[.544,.031,.17,gold],[.712,.062,.189,copper]]){
    g.tube(p(z),p(z+len),r,r,c,n,K.bronze)
  }
  g.tube(p(-.858),p(-.837),.073,.079,0x3e6274,n,K.glass)
  for(const s of [-1,1]){
    g.tube([s*.118,1.349,0],[s*.194,1.349,0],.116,.083,gold,n,K.bronze)
    d.tube([s*.19,1.349,0],[s*.211,1.349,0],.063,.062,jade,8,K.enamel)
    g.beam([s*.144,1.346,0],[s*.076,1.152,0],.058,.077,copper,K.bronze)
    for(let i=-3;i<=3;i++){
      const z=.277+i*.033
      d.rod([s*.139,1.37+.224*z,z],[s*.133,1.37+.224*z+(i?.035:.061),z-.01],.006,ivory,K.enamel,4)
    }
  }
  g.post(0,1.091,0,.19,.048,ink,n,K.lacquer)
  g.post(0,1.137,0,.171,.03,gold,n,K.bronze)
  band(g,.027,.758,.026,copper,32)
  for(let i=0;i<32;i++){
    const f=d.at(0,0,0,i*TAU/32)
    if(i%8===0)f.tri([-.051,.031,.79],[0,.031,.96],[.051,.031,.79],i?gold:red,K.enamel)
    else f.flat(0,.031,.827,.018,i%4?.059:.109,gold,K.bronze)
  }
}

// A miniature tortoise seal carved out of pale jade. It fits one of the
// existing lacquer bases and turns very slowly inside the glazed case.
export function jadeSeal(city:City,base:Build){
  const g=base.finishing().detail(2)
  g.post(0,0,0,.152,.023,ink,n,K.lacquer)
  g.post(0,.022,0,.141,.013,gold,n,K.bronze)
  movingFitting(city,g.at(0,.035,0),'玄武珍藏馆 · 玉龟印','y',d=>{
    d.bevel(0,0,0,.207,.204,.207,0x488c81,K.enamel,.017)
    d.bevel(0,.012,0,.211,.022,.211,0x9acbaf,K.enamel,.007)
    d.bevel(0,.177,0,.213,.024,.213,0x9ad8b8,K.enamel,.007)
    for(let i=0;i<4;i++){
      const a=d.at(0,.102,0,i*half)
      a.quad([0,-.057,.104],[.061,0,.104],[0,.057,.104],[-.061,0,.104],gold,K.bronze)
      a.quad([0,-.041,.106],[.042,0,.106],[0,.041,.106],[-.042,0,.106],jade,K.enamel)
      a.rod([-.015,0,.106],[.015,0,.106],.006,gold,K.bronze,5)
    }
    d.oval(0,.255,-.008,.099,.062,.111,0x6cbfaa,K.enamel,14,6)
    d.oval(0,.297,.109,.031,.031,.037,0xa2dabc,K.enamel)
    d.tube([0,.243,.044],[0,.293,.112],.029,.024,teal,8,K.enamel)
    for(const s of [-1,1]){
      d.oval(s*.023,.304,.124,.006,.007,.006,ink,K.enamel,6,3)
      for(const k of [-1,1])d.oval(s*.068,.226,k*.063,.025,.026,.032,0xb2dbb4,K.enamel)
    }
    for(let i=0;i<6;i++){
      const a=d.at(0,.255,-.008,i*PI/3)
      a.rod([-.023,.058,.034],[.023,.058,.034],.004,gold,K.bronze,4)
      a.rod([.021,.058,.034],[.043,.032,.078],.004,jade,K.enamel,4)
    }
  },t=>t*.29,true)
}

// A hanging day/night craft over the art tables. The sun faces the
// courtyard at noon, the crescent at midnight. Cut paper clouds sit on
// either side of the beam. The lowest string stays above the door head.
export function dayAndNight(city:City,room:Build){
  const g=room.finishing().at(0,3.9,-.67,0,2)
  g.post(0,-.243,0,.013,.287,wood,6,K.wood)
  g.post(0,-.078,0,.118,.108,teal,10,K.enamel,.17)
  for(const s of [-1,1]){
    const f=g.at(s*1.627,.148,0)
    f.rod([0,0,0],[0,-1.007,0],.008,wood,K.wood,4)
    for(const [x,y,r] of [[0,-.988,.183],[-.186,-1.011,.127],[.161,-1.042,.109]])
      f.oval(x,y,0,r,r,.046,ivory,K.cloth,12,5)
    for(let j=-1;j<=1;j++){
      const x=j*.149,h=1.283+.069*sin(j*2+s)
      f.rod([x,-1.093,0],[x,-h,0],.006,teal,K.cloth,4)
      f.tube([x,-h+.018,0],[x,-h-.053,0],.004,.037,blue,7,K.enamel)
      f.oval(x,-h-.054,0,.037,.042,.037,blue,K.enamel,7,4)
    }
  }
  movingFitting(city,g.at(0,-.211,0),'梅花园 · 日月吊饰','y',d=>{
    d.rod([0,0,-1.013],[0,0,1.013],.021,wood,K.wood,7)
    d.oval(0,0,0,.083,.059,.083,pink,K.enamel)
    for(const s of [-1,1]){
      const a=d.at(0,0,.968*s)
      a.rod([0,0,0],[0,-.486,0],.01,copper,K.bronze,5)
      a.oval(0,0,0,.042,.042,.042,s>0?gold:blue,K.enamel)
    }
    const sun=d.at(0,-.652,.968)
    sun.tube([0,0,-.023],[0,0,.023],.174,.174,gold,n,K.enamel)
    for(let i=0;i<12;i++){
      const t=i*TAU/12
      const p=(r:number,a=t):Pt=>[r*sin(a),r*cos(a),0]
      const u=p(.166,t-.217),v=p(.166,t+.217),tip=p(i%2?.224:.266)
      sun.tri(u,v,tip,pink,K.cloth)
    }
    const moon=d.at(0,-.646,-.968)
    const pt=(t:number,inside:boolean):Pt=>{
      const a=(t-.5)*PI,r=inside?.036:.194
      return [-r*cos(a),.196*sin(a),0]
    }
    for(let i=0;i<n;i++){
      const a=pt(i/n,false),b=pt((i+1)/n,false),u=pt(i/n,true),v=pt((i+1)/n,true)
      if(i)moon.tri(a,b,u,blue,K.enamel)
      if(i+1<n)moon.tri(b,v,u,blue,K.enamel)
    }
    moon.rod([0,.238,0],[.098,.058,0],.006,copper,K.bronze,4)
    moon.oval(.098,.046,0,.046,.046,.041,gold,K.enamel)
  },(t,h)=>(h-12)*TAU/24+.148*sin(t*.71))
}

// Enamel wall fan over the serving hatch, with a hanging pull switch and
// a stationary wire guard. Keep the blade angle when the power goes out.
export function ventilation(city:City,room:Build){
  const g=room.finishing().at(0,3.79,-5.441,0,2)
  g.bevel(0,-.547,-.074,1.106,1.094,.183,ink,K.panel,.043)
  g.tube([0,0,.005],[0,0,.186],.52,.499,jade,24,K.enamel)
  g.tube([0,0,.184],[0,0,.199],.455,.455,ink,24,K.lacquer)
  for(const s of [-1,1])for(const k of [-1,1])
    g.tube([.46*s,.46*k,.006],[.46*s,.46*k,.024],.032,.028,copper,6,K.bronze)
  for(const r of [.209,.388,.469])roundel(g.at(0,0,.274),r,r>.4?.021:.008,ivory,K.enamel,compact?16:24)
  for(let j=0;j<10;j++){
    const a=TAU*j/10
    g.rod([.064*cos(a),.064*sin(a),.296],[.469*cos(a),.469*sin(a),.273],.008,ivory,K.enamel,4)
    if(j%2===0)g.rod([.469*cos(a),.469*sin(a),.274],[.471*cos(a),.471*sin(a),.131],.014,ivory,K.enamel,5)
  }
  g.oval(0,0,.29,.109,.109,.048,red,K.enamel,14,4)
  g.rod([.492,-.521,.009],[.492,-1.079,.021],.008,copper,K.cloth,4)
  g.oval(.492,-1.102,.022,.034,.057,.034,red,K.enamel)
  let prior=0,phase=0
  movingFitting(city,g.at(0,0,.223),'鱼跃面馆 · 排风扇','z',d=>{
    for(let i=0;i<5;i++){
      const a=i*TAU/5
      const point=(r:number,b:number,z:number):Pt=>[r*cos(a+b),r*sin(a+b),z]
      const u=point(.053,.1,0),v=point(.389,.27,-.016),w=point(.411,.677,.021),x=point(.102,.848,.017)
      d.quad(u,v,w,x,teal,K.enamel)
      d.tri(v,point(.436,.431,0),w,teal,K.enamel)
    }
  },t=>{
    if(!city.studio.u?.blackout?.value)phase=(phase+Math.min(.1,Math.max(0,t-prior))*4.71)%TAU
    prior=t
    return phase
  })
}

// Folded noodle bundles, hung above the counter ends where the order slips
// stop. The two horizontal laths are supported by the overhead valance.
export function noodleRail(stand:Build){
  const f=stand.finishing().detail(2)
  for(const s of [-1,1]){
    const g=f.at(2.773*s,2.521,.019)
    for(const side of [-1,1]){
      g.rod([side*.657,0,0],[side*.657,.876,0],.019,copper,K.bronze,5)
      g.oval(side*.741,0,0,.052,.052,.052,red,K.lacquer,8,4)
    }
    g.rod([-.743,0,0],[.743,0,0],.027,wood,K.wood,7)
    for(let i=-2;i<=2;i++){
      const b=g.at(i*.244,0,0,sin(i)*.106)
      const h=.407+.061*cos(i*5.71+s)
      for(let j=-2;j<=2;j++){
        const x=.025*j
        const l=h+.044*cos(i*3.2+j*2.13+s)
        sweep(b,t=>[x*(1+.142*sin(t*TAU)),.047-(.047+l)*(2*t-1)**2,.042*Math.tanh((t-.5)*14)],
          compact?6:10,.012,i%2?ivory:0xffdc90,K.cloth,4)
      }
      b.bevel(0,-.236,0,.145,.085,.119,i%2?red:jade,K.silk,.012)
      b.box(0,-.206,.061,.086,.017,.006,gold,K.gold)
    }
  }
}

// The floor-level counter's five recessed fronts once had no hardware.
// Give the doors bronze corner straps, bosses and hanging ring pulls.
export function fittings(counter:Build){
  const f=counter.finishing().detail(2)
  for(let i=-2;i<=2;i++){
    const g=f.at(i,.476,.798)
    for(const s of [-1,1])for(const k of [-1,1]){
      const x=.36*s,y=.30*k
      g.quad([x-.046,y,0],[x,y-.034,0],[x+.046,y,0],[x,y+.034,0],copper,K.bronze)
      g.oval(x,y,.002,.014,.014,.012,gold,K.gold,6,3)
    }
    if(!i)continue
    g.tube([0,.101,-.014],[0,.101,.014],.092,.088,copper,8,K.bronze)
    g.tube([0,.101,.014],[0,.101,.041],.042,.033,gold,8,K.bronze)
    roundel(g.at(0,.011,.034),.091,.013,gold,K.bronze,n)
    g.post(0,-.153,.041,.025,.074,i%2?red:teal,8,K.enamel)
    g.post(0,-.247,.041,.041,.095,i%2?red:teal,7,K.silk,.019)
  }
}

// A revolving band, guided by the lower flange of the fume hood. The
// amber facets read as a slow rotation around the existing rising vapour.
export function furnaceBand(city:City,room:Build){
  const g=room.finishing().at(-1.92,2.846,.713,0,2)
  const rim=(y:number,r:number)=>sweep(g,t=>[r*sin(TAU*t),y,r*cos(TAU*t)],compact?24:40,.022,gold,K.bronze,5)
  rim(.033,1.109);rim(-.241,1.109)
  for(let i=0;i<6;i++){
    const a=g.at(0,0,0,i*PI/3)
    a.post(0,-.258,1.123,.023,.336,copper,6,K.bronze)
    a.oval(0,-.239,1.116,.055,.055,.058,gold,K.bronze,7,4)
    a.rod([0,-.237,1.112],[0,-.237,.972],.024,copper,K.bronze)
    a.post(0,-.216,.989,.044,.056,gold,8,K.bronze)
  }
  movingFitting(city,g,'丹鼎观测室 · 回纹转环','y',d=>{
    const p=(a:number,y:number,r=1.021):Pt=>[r*sin(a),y,r*cos(a)]
    for(let j=0;j<32;j++){
      const a=j*PI/16,b=a+PI/16
      d.quad(p(a,-.159),p(b,-.159),p(b,.015),p(a,.015),jade,K.enamel)
      const mid=a+PI/32
      const facet=(dx:number,h:number)=>p(mid+dx,-.072+h,1.034)
      d.quad(facet(-.076,0),facet(0,-.069),facet(.076,0),facet(0,.069),j%4?gold:0xffa849,j%4?K.bronze:K.lamp)
    }
  },t=>t*.208)
}
