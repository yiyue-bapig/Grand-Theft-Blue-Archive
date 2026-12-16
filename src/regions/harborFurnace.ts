import {Build,K} from '../geometry'
import type {City} from '../city'
import {PI,TAU,sin,cos,type Pt} from '../math'
import {sides} from '../craft'
import {spin,sweep,roundel,alchemySeal} from './harborForms'
import {gourd} from './harborAlchemy'

const teal=0x214d48,patina=0x347367,bronze=0x905532,dark=0x302727,
  gold=0xc59351,light=0xf0c487,coal=0x263335,rust=0x9d4630
// Relief follows the actual belly profile. Four longitudinal seams form a
// dark groove, an aged shoulder, a polished crest and a recessed return.
const aged=0x835033,deep=0x202e31
function foundry(g:Build){
  const f=g.detail(1),d=g.detail(2)
  const chest=(x:number,y:number,w:number):Pt=>{
    const r=y<1.154?.912+.38426*(y-1.154):y<1.328?.912+.16092*(y-1.154):.94-.268*(y-1.328)
    return [x,y,Math.sqrt(r*r-x*x)+w]
  }
  const motif=(u:Build,s:number)=>{
    const line=(t:number):[number,number]=>{
      const angle=t*TAU*1.28+PI*1.43,r=.114*(1-t)+.018
      return [s*(.115+.797*r*cos(angle)),1.17+r*sin(angle)]
    }
    const p=(t:number,v:number):Pt=>{
      const [x,y]=line(t),[x2,y2]=line(t+.001)
      const band=.028*(1-.5*t)/(Math.hypot(x2-x,y2-y))
      return chest(x-(y2-y)*band*v,y+(x2-x)*band*v,.031-.029*Math.abs(v))
    }
    for(let i=0;i<24;i++){
      const a=i/24,b=(i+1)/24
      for(const k of sides){
        u.quad(p(a,k),p(a,.31*k),p(b,.31*k),p(b,k),k*s<0?deep:aged,K.bronze)
      }
      u.quad(p(a,-.31),p(a,.31),p(b,.31),p(b,-.31),i<14?0xcd995c:0xc17f45,K.gold)
    }
    // Foliate tips taper to a fine chisel point between neighbouring curls.
    const leaf=(v:number,t:number)=>chest(s*(.024+.112*t+v*.026),1.119+.195*t,.012+.031*(1-Math.abs(v)))
    u.tri(leaf(0,.06),leaf(-1,.6),leaf(0,.66),patina,K.enamel)
    u.tri(leaf(0,.06),leaf(0,.66),leaf(1,.6),0x417a70,K.enamel)
    u.tri(leaf(-1,.6),leaf(0,.66),leaf(0,.936),0x629c89,K.enamel)
    u.tri(leaf(0,.66),leaf(1,.6),leaf(0,.936),teal,K.enamel)
  }
  for(let j=0;j<12;j++){
    const h=f.at(0,0,0,j*PI/6),q=d.at(0,0,0,(j+.5)*PI/6)
    if(j%6!==0)for(const k of sides)motif(h,k)
    // A chased centre boss with a pale ceramic insert.
    if(j%6!==0){
      const p=h.at(0,1.166,.936)
      p.tube([0,0,-.037],[0,0,.012],.062,.048,aged,10,K.bronze)
      p.oval(0,0,.013,.031,.042,.022,0x75ab8d,K.enamel,8,4)
    }
    const ridge=(v:number):Pt=>chest(0,1.013+v*.311,.008)
    sweep(q,ridge,7,t=>.016+.007*cos(PI*t*4),aged,K.bronze,5)
    for(const y of [1.048,1.281])q.tube(chest(0,y,.001),chest(0,y,.034),.029,.018,0xb4824a,6,K.gold,true,false)
    const seat=q.at(0,0,0)
    seat.bevel(0,.133,1.064,.094,.052,.154,aged,K.bronze,.012)
    seat.post(0,.185,1.065,.027,.022,gold,6,K.gold)
    // Small black ventilation slits and engraved strokes below the lip.
    for(const k of sides){
      const tab=q.at(0,0,0,k*.073)
      tab.quad([-.018,2.878,1.132],[.017,2.878,1.132],[.023,2.943,1.174],[-.026,2.943,1.174],deep,K.bronze)
      tab.quad([-.015,1.71,.65],[.015,1.71,.65],[.011,1.772,.664],[-.011,1.772,.664],0x9ab886,K.enamel)
    }
  }
  for(const s of sides){
    const m=d.at(0,1.224,.0,s>0?0:PI)
    roundel(m.at(0,0,.967),.279,.019,deep,K.bronze,32)
    for(let j=0;j<8;j++){
      const a=j*TAU/8,x=.282*cos(a),y=.282*sin(a)
      m.tube([x,y,.941],[x,y,.984],.027,.022,bronze,7,K.bronze,true,false)
      m.tube([x,y,.985],[x,y,.995],.017,.014,0xdfad6a,6,K.gold,true,false)
    }
  }
  for(const [y,r]of [[1.011,.864],[1.303,.939],[1.37,.933],[1.44,.913],[1.831,.778],[1.899,.791]]){
    spin(d,[[r-.014,y-.018],[r+.008,y-.008],[r+.01,y+.008],[r-.016,y+.018]],y<1.5?deep:aged,K.bronze,48)
  }
}

function registerWheel(g:Build,r:number){
  const d=g.detail(2),small=g.detail(3)
  g.tube([0,0,-.187],[0,0,.027],.053,.042,oxidized,12,K.bronze)
  roundel(d,r,.018,0x9e3b2d,K.lacquer,24)
  for(let i=0;i<5;i++){
    const a=i*TAU/5
    d.rod([0,0,.019],[r*cos(a),r*sin(a),0],.013,bronze,K.bronze,6)
    small.oval(r*cos(a),r*sin(a),0,.028,.028,.02,0xb54f35,K.lacquer,7,4)
  }
  d.tube([0,0,.023],[0,0,.049],.035,.029,gold,6,K.gold,true,false)
  d.tube([0,0,.045],[0,0,.059],.023,.019,dark,6,K.bronze)
}

// Old service dial protected by a concentric cast bezel and a folded bracket.
function gauge(g:Build){
  const f=g.detail(2),s=g.detail(3)
  g.tube([0,0,-.236],[0,0,-.019],.182,.204,coal,20,K.bronze)
  f.tube([0,0,-.021],[0,0,.001],.171,.166,0xe5c48b,24,K.enamel)
  roundel(f,.187,.021,bronze,K.bronze,26)
  roundel(s.at(0,0,.007),.164,.005,aged,K.gold,27)
  for(let j=0;j<25;j++){
    const a=(j/24-.5)*PI*1.41
    const base=(y:number):Pt=>[y*sin(a),y*cos(a),.006]
    s.rod(base(.146),base(j%4?.132:.108),j%4?.0021:.004,j>20?rust:deep,K.panel,4)
  }
  f.tri([-.012,-.021,.014],[.012,.018,.014],[-.087,.074,.014],rust,K.lacquer)
  f.tube([0,0,.014],[0,0,.032],.018,.015,deep,8,K.car)
  f.bevel(0,-.286,-.124,.144,.129,.111,aged,K.bronze,.019)
  f.post(0,-.39,-.124,.034,.109,oxidized,9,K.bronze)
}
// This is the old club's cloud vessel, with a scalloped shoulder, three
// individual feet and an open throat. The hood hangs from the ceiling beams.
export function cloudVessel(city:City,g:Build){
  const d=g.detail(1),s=g.detail(2)
  g.disc(0,0,0,1.198,2.146,'prop','metal')
  foundry(g)
  spin(g,[[1.22,.01],[1.237,.043],[1.23,.089],[1.127,.163],[.94,.17],[.89,.199],[0,.199]],
    coal,K.ashlar,40)
  d.post(0,.071,0,1.24,.015,bronze,40,K.bronze)
  d.post(0,.169,0,.969,.028,gold,36,K.gold)
  spin(d,[[.6,.2],[.75,.21],[.733,.27],[.627,.31],[.642,.377],[.585,.413],[0,.435]],dark,K.bronze,27)
  spin(d,[[.336,.368],[.421,.432],[.33,.475],[.45,.512],[.318,.564],[.479,.654],[0,.688]],
    0xff9642,K.spark,28)
  for(let j=0;j<3;j++){
    const f=g.at(0,0,0,TAU*(j+.5)/3)
    const path=(t:number):Pt=>[0,.224+.814*t,.902-.377*t+.114*sin(t*TAU)]
    sweep(f,path,15,t=>.143-.068*sin(PI*t)+.081*t**3,teal,K.bronze,11)
    sweep(f.detail(2),t=>{
      const [,y,z]=path(t)
      return [0,y,z+.143-.068*sin(PI*t)+.081*t**3]
    },17,.018,gold,K.gold,5)
    for(const a of [-1,0,1]){
      f.detail(2).oval(a*.095,.253,.942-.069*a*a,.073,.069,.118,bronze,K.bronze,8,4)
    }
    f.detail(1).post(0,.298,.909,.152,.053,gold,12,K.gold,.133)
  }
  // The patina follows the casting. An inturned lip leaves an actual opening
  // above a luminous pool and an enamelled inner lining.
  spin(g,[[0,.593],[.325,.603,bronze],[.499,.671],[.718,.804],[.829,.938],
    [.912,1.154,patina],[.94,1.328],[.903,1.466],[.793,1.586],[.664,1.633],
    [.634,1.686],[.652,1.793],[.774,1.829,bronze],[.795,1.879,gold],
    [.76,1.93],[.626,1.931],[.605,1.894,dark],[.558,1.844],[.518,1.631],[.364,1.568],[0,1.568]],
    teal,K.bronze,72)
  d.post(0,1.807,0,.55,.024,0x76e1c4,32,K.spark)
  for(const [r,y,w] of [[.684,.799,.03],[.854,.974,.046],[.951,1.335,.034],[.899,1.477,.05],[.667,1.693,.027],[.803,1.86,.026]]){
    spin(d,[[r-.028,y-w],[r-.002,y-w*.5],[r+.008,y],[r-.002,y+w*.5],[r-.024,y+w]],gold,K.gold,42)
  }
  for(let j=0;j<12;j++){
    const f=s.at(0,0,0,j*PI/6)
    f.oval(0,1.42,.924,.037,.037,.021,gold,K.gold,9,5)
    f.oval(0,1.728,.645,.071,.059,.024,bronze,K.bronze)
    const edge=f.at(0,.193,0)
    edge.beam([0,.018,.82],[0,.018,1.029],.039,.009,bronze,K.gold)
  }
  for(const k of sides){
    // Two inverted animal-ear handles with an inner braid and a hanging ring.
    const ear=(t:number):Pt=>[k*(.715+.418*sin(PI*t)**.747+.041*sin(t*TAU)),1.4+.537*t+.083*sin(PI*t),0]
    sweep(g,ear,22,t=>.074+.04*cos(t*TAU)**2,bronze,K.bronze,12)
    for(const sign of sides)sweep(s,t=>{
      const [x,y]=ear(t)
      return [x,y,sign*(.072+.039*cos(t*TAU)**2)]
    },22,.014,gold,K.gold,5)
    const q=d.at(k*1.124,1.493,0,.648*k)
    roundel(q,.16,.021,gold,K.bronze,22)
    q.post(0,-.277,0,.045,.121,bronze,8,K.gold,.03)
    q.post(0,-.484,0,.038,.221,rust,9,K.cloth,.019)
  }
  for(const side of sides){
    const f=d.at(0,0,0,side>0?0:PI)
    f.tube([0,1.224,.774],[0,1.224,.968],.313,.265,bronze,30,K.bronze)
    const sig=f.at(0,1.224,.977)
    alchemySeal(sig,.233,0x783e27,light)
    roundel(sig,.253,.023,gold,K.gold,32)
  }
  // Overhead canopy and suspension links.
  spin(g,[[1.107,2.849,dark],[1.159,2.917],[1.158,2.991,gold],[1.069,3.005],
    [.995,3.071],[.735,3.207],[.619,3.336],[.535,3.58],[.349,3.639],[.316,3.781],[.332,4.394]],
    teal,K.bronze,30)
  spin(d,[[.344,3.63],[.38,3.679],[.351,3.732],[.312,3.75]],bronze,K.gold,24)
  d.post(0,3.152,0,.718,.044,coal,24,K.bronze)
  d.post(0,3.128,0,.445,.021,0x78bca2,22,K.lamp)
  for(let j=0;j<12;j++){
    const p=s.at(0,0,0,TAU*j/12)
    sweep(p,t=>[0,3.006+.525*t,1.091-.831*t+.288*t*t],8,.021,gold,K.gold,6)
    p.oval(0,2.984,1.132,.031,.032,.052,bronze,K.bronze,7,4)
    if(j%3===1)for(let i=0;i<10;i++){
      const u=p.at(0,3.01+i*.137,1.009,i%2?PI/2:0)
      sweep(u,t=>[.042*cos(TAU*t),.085*sin(TAU*t),0],12,.012,bronze,K.bronze,4)
    }
  }
  city.lamp(g,0,2.048,.604,1.64)
  city.lamp(g,.194,.432,.294,1.32)
  city.effect('steam',g.p(0,1.894,0),1.138,21)
  city.effect('steam',g.p(.388,1.924,.144),.802,9)
  city.effect('firefly',g.p(0,2.21,0),.66,11)
}

function chimney(city:City,g:Build,r:number,height:number){
  // Ribs, old bronze clamps and a rain cap over an open, recessed flue.
  const d=g.detail(1),s=g.detail(2)
  g.disc(0,0,0,.724*r,height+.411*r,'prop','metal')
  spin(g,[[.91,0],[.874,.587],[.684,.772],[.618,.934],[.511,1.571],
    [.511,height/r-.318],[.589,height/r-.166],[.607,height/r],[.476,height/r+.041],
    [.409,height/r-.087],[.406,height/r-.602],[0,height/r-.699]],oxidized,K.bronze,20,r)
  for(let i=0;i<4;i++){
    const yy=.331*height+.193*height*i
    d.post(0,yy,0,.594*r,.147*r,bronze,18,K.bronze,.622*r)
    d.post(0,yy+.114*r,0,.628*r,.039*r,gold,20,K.gold)
  }
  const cap=g.at(0,height,0)
  for(let j=0;j<8;j++){
    const q=s.at(0,0,0,j*TAU/8)
    q.rod([0,.71*r,.523*r],[0,height-.132*r,.523*r],.019*r,bronze,K.bronze,5)
    if(j%2===0)q.rod([0,height-.083*r,.48*r],[0,height+.751*r,.526*r],.047*r,bronze,K.bronze,7)
  }
  spin(cap,[[.858,.482,coal],[.894,.518,gold],[.874,.589],[.546,.658],[.282,.822],
    [.128,.947],[.112,1.104],[.04,1.204],[0,1.226]],patina,K.bronze,20,r)
  d.post(0,height-.08*r,0,.62*r,.081*r,bronze,19,K.bronze)
  city.effect('steam',cap.p(.217*r,.38*r,.46*r),2.954*r,16)
}
const oxidized=0x496d67
// The silver blade edges, sooty timber and warm vapour are visible from the
// quay. All the hardware is carried on the outside of existing solid walls.
function vent(city:City,g:Build,r:number){
  const f=g.detail(1),s=g.detail(2)
  // The old transom is blanked with a sheet of oxidised metal. A dark
  // streak above each grille follows the panel, even when seen edge-on.
  g.bevel(0,-1.034*r,-.309,2.19*r,2.36*r,.204,0x5e5947,K.bronze,.046)
  for(const k of sides){
    f.bevel(1.077*k*r,-1.042*r,-.193,.057,2.363*r,.059,bronze,K.bronze,.013)
    f.bevel(0,(k>0?1.297:-1.048)*r,-.196,2.207*r,.072,.061,bronze,K.bronze,.013)
    for(let j=0;j<4;j++)s.oval(k*.986*r,r*(j*.729-.929),-.185,.034,.034,.028,gold,K.bronze)
  }
  g.tube([0,0,-.271],[0,0,.014],r*.88,r,teal,28,K.bronze)
  g.tube([0,0,.012],[0,0,.046],r*.939,r*.938,coal,28,K.panel)
  roundel(f.at(0,0,.061),r*.975,.053,bronze,K.bronze,28)
  for(let j=0;j<8;j++){
    const a=TAU*j/8
    const p=(d:number,v:number,z:number):Pt=>[r*d*sin(a+v),r*d*cos(a+v),z]
    f.quad(p(.212,0,.074),p(.829,.094,.086),p(.759,.415,.147),p(.203,.363,.104),patina,K.bronze)
    s.quad(p(.708,.431,.157),p(.759,.415,.147),p(.829,.094,.086),p(.787,.126,.095),gold,K.gold)
    s.rod(p(.186,.047,.172),p(.982,.046,.149),.015,bronze,K.bronze,5)
  }
  for(const m of [.43,.67,.892])roundel(s.at(0,0,.159),r*m,.013,bronze,K.bronze,24)
  for(let j=0;j<12;j++){
    const x=.981*r*cos(TAU*j/12),y=.981*r*sin(TAU*j/12)
    s.tube([x,y,.096],[x,y,.143],.041,.037,gold,6,K.bronze,true,false)
    s.tube([x,y,.143],[x,y,.15],.021,.02,dark,6,K.bronze,true,false)
  }
  g.oval(0,0,.167,.206*r,.206*r,.126*r,bronze,K.bronze,11,6)
  f.oval(0,0,.252,.119*r,.119*r,.089*r,gold,K.gold,12,4)
  for(let j=-2;j<=2;j++){
    const x=.182*j,y=r*Math.sqrt(1-(x/r)**2)
    f.tri([x-.053,y,-.204],[x+.112,y+.024,-.204],[x+.14,y+.168+.082*sin(38.24*x),-.204],0x463832,K.bronze)
  }
  city.effect('steam',g.p(.31,.148,.172),1.261,11)
}

export function exhausts(city:City,g:Build){
  chimney(city,g.at(-7.697,11.457,5.831),1.061,5.15)
  chimney(city,g.at(-5.672,11.507,5.606),.697,3.68)
  chimney(city,g.at(14.075,5.874,3.849),.785,3.956)
  // Curved exhaust runs on the façade, cracked black sleeves and retaining bands.
  const f=g.at(-8.011,0,7.444)
  vent(city,f.at(0,1.921,.017),1.059)
  for(const k of sides){
    const u=f.at(k*1.24,0,0)
    u.tube([0,1.099,.091],[0,1.099,.316],.118,.086,bronze,10,K.bronze)
    registerWheel(u.at(0,1.099,.421),.178)
    gauge(u.at(0,1.719,.319))
    u.tube([0,1.328,.195],[0,1.146,.195],.043,.063,aged,11,K.bronze)
    sweep(u.detail(2),t=>[.082*k*sin(t*PI),1.897+.612*t,.171-.136*t*t],9,.024,bronze,K.bronze,6)
  }
  for(const k of sides){
    const q=f.at(1.21*k,0,0)
    sweep(q,t=>[k*.094*sin(t*PI),.744+6.432*t,.022+.365*Math.pow(sin(PI*t),2)],
      20,.13,oxidized,K.bronze,12)
    // The old risers return into the upper fan through two offset elbows.
    const dx=.179-.16*k
    sweep(q,t=>[dx*t,7.165+.299*sin(t*PI)-.196*t*t,.022+1.197*(.5-.5*cos(PI*t))],13,.131,oxidized,K.bronze,11)
    q.post(0,.619,.022,.154,.13,bronze,12,K.bronze)
    q.tube([0,.644,.057],[0,.647,-.382],.144,.161,oxidized,11,K.bronze)
    for(let i=0;i<6;i++){
      const t=(i+.425)/6
      const p=q.detail(1).at(k*.094*sin(t*PI),.744+6.432*t,.022+.365*Math.pow(sin(PI*t),2))
      p.post(0,-.061,0,.167,.116,bronze,12,K.bronze)
      p.post(0,-.017,0,.175,.032,gold,12,K.gold)
      p.box(0,-.049,-.225,.094,.082,.454,coal,K.panel)
    }
  }
  // The lowered rear vent faces the bridge approach as well.
  vent(city,g.at(-7.764,1.886,-7.455,PI),.839)
  const q=g.at(-7.832,7.017,8.663)
  vent(city,q,.872)
  for(const k of sides){
    const p=q.at(k*1.05,-.048,0)
    p.rod([0,0,0],[-.363*k,0,0],.134,patina,K.bronze)
    p.beam([0,0,0],[0,-1.986,0],.23,.249,teal,K.bronze)
  }
  const high=g.at(-.03,5.408,9.427)
  high.rod([-1.804,3.585,-.37],[1.804,3.585,-.37],.104,bronze,K.bronze,10)
  for(const k of sides){
    high.beam([k*1.696,3.581,-.37],[k*2.014,3.239,-.922],.109,.137,teal,K.bronze)
    high.rod([k*1.786,3.58,-.37],[k*2.018,3.639,-.918],.081,gold,K.bronze)
    high.oval(k*1.791,3.585,-.37,.148,.123,.123,gold,K.bronze,10,5)
    high.rod([k*.664,3.62,-.37],[k*.664,2.993,-.37],.026,bronze,K.bronze,6)
    high.rod([k*.664,2.993,-.37],[k*.176,2.551,-.37],.019,bronze,K.bronze,6)
  }
  high.rod([0,3.621,-.37],[0,2.256,-.37],.035,bronze,K.bronze,7)
  gourd(high.at(0,.24,-.37),2.491,0xd6873b)
  for(const k of sides){
    const a=high.at(k*1.211,.041,.042)
    const w=.672
    for(let j=0;j<10;j++){
      const p=(s:number,t:number):Pt=>[w*s,3.273-t*2.632-.114*(1-s*s)*t**8,.036*cos(t*4)+.093*sin(t*8+k)]
      a.quad(p(-.5,j/10),p(.5,j/10),p(.5,(j+1)/10),p(-.5,(j+1)/10),j===1||j===8?gold:teal,K.cloth)
    }
    const z=.036+.093*sin(k)
    a.rod([-.369,3.273,z],[.369,3.273,z],.029,gold,K.bronze,7)
    a.rod([0,3.273,z],[0,3.547,-.388],.02,bronze,K.bronze,6)
    alchemySeal(a.at(0,2,.136),.264,light,teal)
  }
}
