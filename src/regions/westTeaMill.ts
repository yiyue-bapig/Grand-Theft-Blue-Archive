import {K,type Build} from '../geometry'
import {lite,compact} from '../build-mode'
import {half,PI,TAU,cos,sin,tint,blend,type Pt} from '../math'
import {sweep} from './harborForms'

const wood=0x804529,teak=0x9c5b33,ink=0x39271e,green=0x26564e,brass=0xe2ad5b
const straw=0xe0b662,reed=0xb87a3e,iron=0x364440,bronze=0x976330,cloth=0x9e432b
const sides=[-1,1]

// A hollow slatted tea drum above the existing shallow basket. The two
// bearing frames straddle its rim and the chute narrows into the tray.
function separator(g:Build){
  const d=g.detail(1),fine=g.detail(2)
  const n=lite?10:16
  const end=(x:number,r:number,j:number):Pt=>[x,r*cos(TAU*j/n),r*sin(TAU*j/n)]
  const hoop=(f:Build,x:number,width:number,r:number,k:number,c:number)=>{
    for(let j=0;j<n;j++){
      const a=x-.5*width,b=x+.5*width
      f.quad(end(a,r,j),end(a,r,j+1),end(b,r,j+1),end(b,r,j),c,k,
        [[0,j*.113],[0,(j+1)*.113],[width,(j+1)*.113],[width,j*.113]])
      for(const u of [a,b])f.quad(end(u,r-.036,j),end(u,r,j),end(u,r,j+1),end(u,r-.036,j+1),tint(c,.79),k)
      if(!lite)f.quad(end(a,r-.036,j),end(b,r-.036,j),end(b,r-.036,j+1),end(a,r-.036,j+1),ink,K.wood)
    }
  }
  g.tube([-.573,0,0],[.518,0,0],.038,.038,iron,8,K.panel)
  for(const s of sides){
    const x=.452*s
    g.box(x,-.739,.028,.073,.082,.707,teak,K.wood)
    for(const q of sides){
      g.beam([x,-.681,.031+.286*q],[x,-.065,.052*q],.069,.078,wood,K.wood)
      d.box(x,-.685,.032+.271*q,.086,.087,.113,green,K.lacquer)
      if(!lite)fine.tube([x,-.643,.034+.253*q],[x+.064*s,-.643,.034+.253*q],.022,.017,brass,7,K.bronze)
    }
    g.bevel(x,-.114,0,.086,.209,.206,iron,K.panel,.024)
    g.tube([s*.399,0,0],[s*.511,0,0],.063,.068,brass,10,K.bronze)
    d.tube([s*.373,0,0],[s*.408,0,0],.066,.058,wood,8,K.wood)
    hoop(g,.326*s,.057,.294,K.wood,reed)
    d.tube([s*.281,0,0],[s*.367,0,0],.071,.072,green,8,K.lacquer)
    for(let j=0;j<n;j+=lite?2:4){
      const a=end(.328*s,.052,j),b=end(.328*s,.269,j+.73)
      g.beam(a,b,.034,.037,teak,K.wood)
      if(!lite){
        fine.tube(end(s*.352,.281,j+.73),end(s*.371,.281,j+.73),.018,.014,brass,6,K.bronze)
        fine.beam(end(.327*s,.058,j),end(.328*s,.243,j+2),.014,.023,straw,K.wood)
      }
    }
  }
  // A short twist along the bamboo strips lets the openings remain
  // visible both from the scale and from the path behind the shelter.
  for(let j=0;j<n;j++){
    const a=end(-.331,.274,j),b=end(-.331,.274,j+.604)
    const c=end(.331,.274,j+.932),q=end(.331,.274,j+.326)
    const col=blend(straw,reed,.322+.236*sin(2.483*j))
    g.quad(a,b,c,q,col,K.wood,[[0,0],[.072,0],[.072,.668],[0,.668]])
    d.quad(a,q,end(.331,.248,j+.326),end(-.331,.248,j),wood,K.wood)
    if(!lite){
      fine.quad(b,c,end(.331,.252,j+.932),end(-.331,.252,j+.604),reed,K.wood)
      fine.quad(end(-.331,.248,j),end(.331,.248,j+.326),end(.331,.252,j+.932),end(-.331,.252,j+.604),reed,K.wood)
    }
  }
  hoop(d,0,.036,.283,K.lacquer,green)
  if(!lite)for(const x of [-.276,.276])hoop(fine,x,.017,.282,K.bronze,brass)
  // Round hubs and a stepped offset crank on the garden side.
  const grip:Pt=[-.548,-.132,.153]
  g.beam([-.548,0,0],grip,.042,.047,iron,K.panel)
  g.tube([-.528,0,0],[-.589,0,0],.046,.032,brass,10,K.bronze)
  g.tube(grip,[-.681,grip[1],grip[2]],.021,.029,teak,9,K.lacquer)
  d.tube([-.672,grip[1],grip[2]],[-.706,grip[1],grip[2]],.036,.026,brass,8,K.bronze)
  // Rectangular folded sheet hopper above and shallow wooden chute below.
  const funnel=(upper:boolean)=>{
    const ext=upper?.315:.363,r=upper?.172:.206
    const y=upper?.661:-.312,tip=upper?.319:-.467
    const edge=(x:number,z:number):Pt=>[x*ext,y,z*(upper?.196:.237)-(upper?.081:0)]
    const mouth=(x:number,z:number):Pt=>[x*r,tip,z*.102-(upper?.067:0)]
    const color=upper?green:teak
    for(const t of sides){
      g.quad(edge(t,-1),edge(t,1),mouth(t,1),mouth(t,-1),color,upper?K.lacquer:K.wood)
      g.quad(edge(-1,t),edge(1,t),mouth(1,t),mouth(-1,t),color,upper?K.lacquer:K.wood)
      d.beam(edge(t,-1),edge(t,1),.039,.037,brass,K.bronze)
      d.beam(edge(-1,t),edge(1,t),.039,.037,brass,K.bronze)
      d.beam(mouth(-1,t),mouth(1,t),.034,.034,ink,K.wood)
      g.beam(edge(t,-1),[t*.404,0,-.067],.041,.042,wood,K.wood)
      if(!upper)g.beam(edge(t,1),[t*.404,0,.067],.041,.042,wood,K.wood)
    }
    if(upper){
      g.oval(0,y-.077,-.081,.279,.106,.16,0x65943e,K.hedge,10,4,.073)
      for(let j=0;j<(lite?8:23);j++){
        const a=2.4*j,x=cos(a)*.216,z=sin(a)*.118-.084
        const t=1.74*a,u=.076*cos(t),v=.076*sin(t)
        const c=j%3?0x7dad3e:0x9cc756
        const start:Pt=[x-u,y-.061,z-v],end:Pt=[x+u,y+.017+.032*sin(a),z+v]
        fine.tri(start,end,[x-.41*v,y,z+.41*u],c,K.hedge)
        fine.tri(start,end,[x+.43*v,y-.027,z-.43*u],tint(c,.67),K.hedge)
      }
    }
  }
  funnel(true);funnel(false)
}

// Rolled split-cane sunblind. Woven bands and the hanging edge share
// one shallow curve. Only the side bays are shaded, leaving an open aisle.
function blind(g:Build,w:number,h:number,roll:boolean){
  const d=g.detail(1),fine=g.detail(2)
  const n=compact?6:lite?8:14
  const p=(u:number,t:number,d=0):Pt=>[(u-.5)*w,-t*h,.046*t*t+.022*sin(PI*t)+d]
  for(let i=0;i<n;i++){
    const a=i/n,b=(i+.941)/n
    const color=blend(0xb67b40,0xeac886,.424+.19*sin(2.76*i))
    const hi=tint(color,1.15),lo=tint(color,.636)
    g.quad(p(0,a),p(1,a),p(1,b),p(0,b),color,K.wood,[[0,0],[0,w],[.082,w],[.082,0]],undefined,[hi,color,lo,lo])
    if(!lite)fine.rod(p(0,b),p(1,b),.011,i%4?reed:wood,K.wood,4)
  }
  for(const s of sides){
    const u=.5+s*.364
    const a=p(u,0,.014),m=p(u,.52,.013),b=p(u,1,.014)
    d.beam(a,m,.038,.016,green,K.cloth)
    d.beam(m,b,.038,.016,green,K.cloth)
    if(roll&&!lite){
      fine.beam(p(u,0,-.022),p(u,.52,-.024),.031,.013,green,K.cloth)
      fine.beam(p(u,.52,-.024),p(u,1,-.046),.031,.013,green,K.cloth)
    }
    const t=roll?.071:.038
    d.tube(p(u-.02,1,.017),p(u+.02,1,.017),t,t,green,9,K.cloth,false)
  }
  const r=roll?.066:.034
  g.tube(p(-.032,1,.019),p(1.032,1,.019),r,r,roll?straw:wood,lite?7:12,K.wood)
  g.rod(p(-.027,0),p(1.027,0),.037,wood,K.wood,6)
  if(roll){
    d.tube(p(-.039,1,.019),p(1.039,1,.019),.026,.026,teak,7,K.wood)
    const a=p(.862,1,.083),b:Pt=[a[0]+.014,a[1]-.154,a[2]+.016]
    d.rod(a,b,.009,wood,K.cloth,5)
    d.oval(...b,.026,.039,.026,brass,K.bronze,7,3)
    d.post(b[0],b[1]-.107,b[2],.032,.088,cloth,6,K.cloth,.016)
  }
}

// Rear and side faces of the weighing counter. A shallow fielded door
// sits within the old footprint and opens towards the packing bench.
function cabinet(g:Build,w:number,pull:boolean){
  const d=g.detail(1),fine=g.detail(2)
  d.box(0,.086,0,w,.608,.026,ink,K.wood)
  const n=w>1.1?6:4
  for(let i=0;i<n;i++)d.box((i-(n-1)/2)*w/n,.12,.021,w/n-.014,.534,.029,i%2?teak:0xa96739,K.wood)
  for(const s of sides){
    d.box(s*(w/2-.067),.058,.039,.085,.656,.061,wood,K.wood)
    d.box(0,.362+s*.299,.047,w,.061,.05,teak,K.wood)
    if(!lite)for(const y of [.165,.612])fine.tube([s*(w/2-.063),y,.063],[s*(w/2-.063),y,.081],.019,.013,brass,7,K.bronze)
  }
  if(!pull){
    d.beam([.434*w,.139,.059],[-.434*w,.648,.059],.029,.058,wood,K.wood)
    return
  }
  d.box(0,.412,.046,.229,.159,.039,green,K.lacquer)
  d.tube([0,.512,.054],[0,.512,.109],.044,.031,brass,8,K.bronze)
  sweep(d,t=>[.069*sin(t*TAU),.448+.069*cos(t*TAU),.094+.018*sin(PI*t)**2],lite?8:14,.012,brass,K.bronze,4)
  for(const y of [.221,.558]){
    d.box(.551,y,.058,.248,.052,.023,iron,K.panel)
    d.post(.652,y-.011,.071,.018,.074,brass,6,K.bronze)
  }
}

// The awning is tensioned over a central ridge, with gussets and diagonal
// struts supporting both open gables. All fittings stay inside its outline.
function frame(g:Build){
  const d=g.detail(1),fine=g.detail(2)
  g.box(0,2.849,0,4.176,.111,.126,wood,K.wood)
  g.box(1.089,1.584,-.886,1.217,.076,.072,wood,K.wood)
  for(const x of [.519,1.645]){
    g.box(x,.043,-.858,.062,2.339,.074,teak,K.wood)
    g.box(x,.072,.068,.061,1.395,.072,teak,K.wood)
    for(const y of [.092,.714,1.361])d.box(x,y,.068,.073,.064,.094,green,K.lacquer)
  }
  for(const s of sides){
    const f=g.at(s*1.69,2.386,0,s*half)
    f.box(0,.039,0,.124,.481,.122,teak,K.wood)
    f.detail(1).box(0,.316,0,.14,.067,.138,brass,K.bronze)
    for(const t of sides){
      f.beam([t*1.147,.018,0],[t*.587,.381,0],.106,.095,wood,K.wood)
      f.beam([t*.587,.381,0],[0,.528,0],.106,.101,teak,K.wood)
      d.beam([s*1.671,1.924,t*.902],[s*1.671,2.391,t*.487],.062,.085,wood,K.lacquer)
      d.box(s*1.691,2.298,t*.891,.231,.067,.214,green,K.lacquer)
      if(!lite){
        f.detail(2).beam([0,.063,.018],[t*.388,.383,.018],.046,.047,green,K.lacquer)
        f.detail(2).beam([t*.392,.071,0],[t*.392,.389,0],.032,.044,brass,K.bronze)
        f.detail(2).tube([t*.806,.014,.056],[t*.806,.014,.103],.043,.028,brass,9,K.bronze)
        fine.box(s*1.691,2.274,t*.891,.193,.027,.188,brass,K.bronze)
      }
    }
    const end=d.at(s*2.085,2.917,0,s*half)
    end.box(0,-.076,0,.148,.134,.089,green,K.lacquer)
    end.tube([0,0,.034],[0,0,.062],.041,.029,brass,9,K.bronze)
  }
  blind(g.at(1.087,2.368,-.911,PI),1.143,.583,true)
  blind(g.at(1.711,2.363,-.414,half),.857,.664,false)
  // Two staggered three-way ties distinguish the outgoing packing bay.
  for(const y of [.316,.948]){
    const f=d.at(1.091,y,-.909,PI)
    for(const s of sides){
      f.beam([s*.503,-.194,0],[0,.071,0],.019,.048,green,K.cloth)
      f.beam([s*.503,.372,0],[s*.011,.067,.005],.02,.043,green,K.cloth)
      for(const y of [-.194,.372])f.box(s*.532,y-.031,-.028,.11,.063,.096,bronze,K.bronze)
    }
    f.box(0,.025,.011,.15,.093,.019,brass,K.bronze)
    f.box(0,.045,.025,.119,.054,.011,cloth,K.lacquer)
  }
}

function foot(g:Build,floor:(x:number,z:number)=>number,delta:number){
  const d=g.detail(1),fine=g.detail(2)
  for(let i=0;i<4;i++){
    const length=i%2?2.077:3.65,at=i%2?1.829:1.047
    const f=d.at(0,0,0,i*half).at(0,0,at)
    const n=i%2?3:5
    f.box(0,-.147,.019,length+.047,.094,.084,wood,K.wood)
    // Stop each course at the hillside. Offset the vertical joints and
    // sink the bottom course so that the uphill corner never floats.
    for(let row=0;row<(lite?3:5);row++){
      const h=lite?.39:.259,y=-.146-h*row
      const push=row%2?.437:0,L=length/n
      for(let j=0;j<n+(row%2);j++){
        const start=Math.max(-length/2,L*(j-push)-length/2)
        const end=Math.min(length/2,L*(j+1-push)-length/2)
        const x=(start+end)/2
        if(!i&&Math.abs(x)<.48)continue
        const soil=floor(...f.xz(x,.04))-f.y
        if(soil>=y+.046)continue
        const tone=blend(0x738275,0xa0a490,.54+.29*sin(i*2.81+j*1.26-row*4))
        const lo=Math.min(h,y-soil+.089),front=.022+.014*cos(j*7.36+row)
        f.box(x,y-lo,front,end-start-.017,lo-.015,.063,tone,K.ashlar)
      }
    }
  }
  for(const s of sides){
    const x=.572*s
    d.beam([x,-delta+.064,2.937],[x,-.107,1.021],.081,.133,wood,K.wood)
    if(!lite)for(let j=0;j<6;j++){
      const z=2.773-.328*j,y=-(5-j)*delta/6
      fine.tube([x-.03*s,y-.077,z],[x+.049*s,y-.077,z],.029,.022,brass,7,K.bronze)
    }
  }
}

export function teaMill(g:Build,floor:(x:number,z:number)=>number,delta:number){
  separator(g.at(-1.107,1.566,-.344))
  cabinet(g.at(-1.621,0,.067,-half),1.552,false)
  cabinet(g.at(-1.107,0,-.756,PI),.984,false)
  cabinet(g.at(-.593,0,.067,half),1.485,true)
  frame(g)
  foot(g,floor,delta)
}

// A split cane pack support fits behind each existing picking basket. The
// carrying straps curl around the two ears and hang down the uphill side.
export function packFrame(g:Build,floor:(x:number,z:number)=>number,id:number){
  const f=g.detail(1),d=f.detail(2)
  const band=[cloth,green,0x6d5639][id]
  for(const s of sides){
    const at=(t:number):Pt=>[s*(.179+.036*t),.65*t,.187+.089*t]
    const base=at(0)
    base[1]=Math.min(.125,floor(...g.xz(base[0],base[2]))-g.y)-.049
    f.tube(base,at(1),.028,.022,teak,6,K.wood)
    f.tube(at(.87),at(.96),.027,.026,band,7,K.cloth,false)
    if(lite)continue
    const point=(t:number,v:number):Pt=>[s*(.189+.068*sin(PI*t))+v*.026,.58-.464*t,
      .269+.114*sin(PI*t)-.042*t]
    for(let j=0;j<6;j++){
      const a=j/6,b=(j+1)/6
      d.quad(point(a,-1),point(a,1),point(b,1),point(b,-1),band,K.cloth)
      d.rod(point(a,-1),point(b,-1),.005,straw,K.cloth,4)
    }
  }
  for(const y of [.124,.378,.593]){
    const z=.199+.126*y
    f.beam([-.246,y,z],[.246,y,z],.041,.045,reed,K.wood)
  }
  if(!lite){
    const strap=(t:number):Pt=>[.279*cos(t*PI),.339-.074*sin(t*PI),-.286*sin(t*PI)]
    sweep(d,strap,11,.009,band,K.cloth,4)
    d.box(.029,.217,-.289,.138,.089,.019,green,K.lacquer)
    d.tube([.03,.257,-.292],[.03,.257,-.307],.032,.026,brass,7,K.bronze)
  }
}

export function signGables(g:Build){
  for(const s of sides){
    const f=g.at(1.507*s,2.468,0,s*half),d=f.detail(1)
    for(const t of sides){
      f.beam([0,.287,0],[t*.403,-.019,0],.063,.093,wood,K.wood)
      d.beam([t*.057,.007,0],[t*.229,.133,0],.042,.045,green,K.wood)
      if(!lite)d.detail(2).beam([0,.249,.036],[t*.406,-.049,.036],.024,.024,brass,K.bronze)
    }
    f.box(0,-.057,0,.861,.069,.083,green,K.lacquer)
    f.tube([0,.081,-.053],[0,.081,.074],.061,.046,brass,lite?6:9,K.bronze)
    g.detail(1).beam([s*1.11,2.429,0],[s*1.494,2.441,0],.074,.094,wood,K.wood)
  }
}
