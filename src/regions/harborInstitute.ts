import {Build,K} from '../geometry'
import {compact,lite} from '../build-mode'
import {PI,TAU,half,cos,sin,type Pt} from '../math'
import {sides} from '../craft'
import {inset} from './detail-cabinet'
import {ledge,lip,recess} from './harborRelief'
import {sweep} from './harborForms'
import type {City} from '../city'
import {movingFitting} from './landmarkFinishes'

const bronze=0x9d6740,gold=0xdba456,verdigris=0x579384,teal=0x215955,
  soot=0x2c3537,walnut=0x563232,red=0x9e4229,paper=0xfee1ac,inkMetal=0x373d40

// The three chimneys land on different curved tile fields. Lay a low lead
// apron over the actual pitch and turn its skirt *into* the roof. Projecting
// a level disk here would either float downhill or cut through the ridge.
function flashing(f:Build,r:number){
  const a=f.detail(1),d=f.detail(2),n=lite?12:21
  const roofs=f.space.near(f.x,f.z).filter(b=>b.feature==='roof'&&b.cap)
  function seat(j:number,R:number,raised:number):Pt{
    const x=r*R*cos(TAU*j/n),z=r*R*sin(TAU*j/n),[u,v]=f.xz(x,z)
    let top=-Infinity
    for(const body of roofs)if(body.contains(u,v))top=Math.max(top,body.height(u,v))
    return [x,top-f.y+raised,z]
  }
  for(let i=0;i<n;i++){
    const j=i+1
    a.quad(seat(i,.486,.071),seat(j,.486,.071),seat(j,.924,.026),seat(i,.924,.026),i%4?teal:0x32665b,K.bronze)
    a.quad(seat(i,.924,.026),seat(j,.924,.026),seat(j,1.079,.011),seat(i,1.079,.011),bronze,K.bronze)
    a.quad(seat(i,1.079,.011),seat(j,1.079,.011),seat(j,1.079,-.196),seat(i,1.079,-.196),soot,K.bronze)
    if(!compact&&i%3===0){
      d.beam(seat(i,.59,.083),seat(i,1.018,.035),.04,.046,0x578075,K.bronze)
      if(!lite){
        const [x,y,z]=seat(i,.972,.049)
        d.post(x,y,z,.037,.034,gold,6,K.bronze,.026)
      }
    }
  }
}

// Local coordinates on the two existing curved risers. Corrosion follows
// the casting below a seam and thins out as the water runs down the pipe.
function repair(g:Build,k:number){
  const a=g.detail(2),d=g.detail(3)
  const p=(t:number,angle:number,r:number):Pt=>[
    .094*k*sin(PI*t)+r*sin(angle),.744+6.432*t,.022+.365*sin(PI*t)**2+r*cos(angle)]
  const n=lite?6:11
  for(const t of (k>0?[.197,.688,.856]:[.172,.423,.811])){
    const R=.144,L=t<.3?.023:.015
    for(let j=0;j<n;j++){
      const x=j/n*TAU,y=(j+1)/n*TAU
      a.quad(p(t-L,x,R),p(t-L,y,R),p(t+L,y,R),p(t+L,x,R),t<.3?0x69533e:0x41635b,K.bronze)
      if(!compact)for(const s of sides){
        const u=t+s*L
        a.quad(p(u,x,R+.013),p(u,y,R+.013),p(u+s*.004,y,.13),p(u+s*.004,x,.13),bronze,K.bronze)
      }
    }
    const clasp=a.at(...p(t,k*.545,R),k*.545)
    clasp.box(0,-.054,0,.111,.108,.045,bronze,K.bronze)
    if(!lite)clasp.tube([0,0,.014],[0,0,.046],.036,.031,gold,6,K.bronze,true,false)
    for(let j=0;j<3;j++){
      const start=t-L-.002,u=(j-1)*.659+.213*sin(27*t+j)
      const q=(v:number,x:number)=>p(start-v*(.017+.023*(1+cos(j*2+t))),u+.084*sin(v*5)+x*(1-v*.92),.136)
      a.quad(q(0,-.292),q(0,.222),q(.41,.109),q(.41,-.121),verdigris,K.bronze)
      a.quad(q(.41,-.121),q(.41,.109),q(1,.038),q(.83,-.062),0x448675,K.bronze)
    }
  }
  if(lite)return
  // Each original strap is bolted to the backing, not to the painted wall.
  for(let i=0;i<6;i++){
    const t=(i+.425)/6,u=d.at(...p(t,0,0))
    u.box(.181*k,-.047,0,.125,.089,.096,0x5b4033,K.bronze)
    u.tube([k*.195,0,.043],[k*.195,0,.075],.037,.032,gold,6,K.bronze,true,false)
  }
}

function telltale(g:Build){
  // Ceramic sight column in a metal cage. Dark enamel behind the transparent
  // green scale keeps the meniscus readable against sunlit plaster.
  const a=g.detail(2),d=g.detail(3)
  a.box(0,0,-.021,.359,.97,.143,teal,K.panel)
  recess(a,0,.088,.056,.284,.795,.042,.043,bronze,soot)
  a.post(-.031,.152,.101,.065,.649,0x7dcac0,8,K.coloredGlass)
  a.post(-.031,.142,.101,.069,.272,0xd18b43,8,K.enamel)
  for(const y of [.127,.786]){
    a.post(-.031,y,.101,.092,.066,bronze,7,K.bronze)
    if(!compact)d.tube([.128,y,.042],[.128,y,.121],.026,.022,gold,6,K.gold)
  }
  if(!compact)for(let j=0;j<=12;j++){
    const y=.194+j*.049
    inset(d,.089,y,.138,j%3?.047:.098,.01,paper,K.enamel)
  }
  for(const s of sides){
    const k=a.at(-.031,s>0?.855:.121,.101)
    sweep(k,t=>[0,.149*s*sin(t*half),.194*(cos(t*half)-1)],lite?3:6,.03,bronze,K.bronze,lite?4:6)
  }
}

function condenser(g:Build){
  // The bridge-facing exhaust has a folded copper return and a cooled trap,
  // fitted to the opaque outside of the westernmost wall panel.
  const f=g.at(-8.921,0,-7.173,PI),a=f.detail(1),d=f.detail(2)
  telltale(f.at(.158,.971,.019))
  a.rod([.125,1.935,.027],[.125,2.959,.027],.052,verdigris,K.bronze)
  a.rod([.125,.621,.027],[.125,.984,.027],.052,verdigris,K.bronze)
  sweep(a,t=>[.125-.229*(1-cos(t*half)),2.946+.224*sin(t*half),.027],
    lite?4:8,.053,bronze,K.bronze,lite?5:8)
  a.rod([-.097,3.17,.027],[-1.693,3.17,.027],.052,verdigris,K.bronze)
  a.rod([-1.693,3.17,.027],[-1.693,2.833,.027],.053,bronze,K.bronze)
  for(const y of [.635,2.206,2.791]){
    const s=a.at(.125,y,.027)
    s.post(0,-.012,0,.078,.066,bronze,8,K.bronze)
    s.box(0,0,-.082,.095,.048,.167,soot,K.panel)
  }
  for(const x of [-.408,-1.379]){
    d.tube([x,3.172,.027],[x+.102,3.172,.027],.074,.068,gold,8,K.bronze)
    d.box(x+.061,3.103,-.036,.052,.142,.182,walnut,K.wood)
  }
  const q=f.at(.125,.619,.027).detail(2)
  q.tube([0,0,-.223],[0,0,0],.089,.074,teal,8,K.bronze)
  q.post(0,-.184,0,.066,.186,bronze,8,K.bronze,.108)
  q.post(0,-.211,0,.049,.029,gold,6,K.bronze)
  if(!lite){
    // Short drip streaks beneath the three metal transom screws.
    for(const x of [-.116,-.039,.033]){
      const p=f.at(x+.127,.968,-.008).detail(3)
      p.tri([-.029,0,0],[.034,0,0],[.017,-.114-.068*cos(x*64),0],0x65513b,K.panel)
    }
  }
}

// A working chart drum on the underside of the stair screen. Pins hold the
// end of the scroll over the two rollers, with graph traces drawn across
// successive folds. All components sit within the western stringer's depth.
function chart(city:City,g:Build){
  const f=g.at(6.504,.935,-2.591,-half).detail(1),a=f.detail(2),d=f.detail(3)
  f.box(0,0,-.053,2.328,1.178,.132,walnut,K.wood)
  f.box(0,.074,.023,2.179,1.017,.065,teal,K.lacquer)
  const surface=(t:number,y:number,depth=0):Pt=>[(t-.5)*1.597,y,.089+.011*cos(TAU*t)+depth]
  for(let i=0;i<8;i++){
    const u=i/8,v=(i+1)/8
    a.quad(surface(u,.199),surface(v,.199),surface(v,.963),surface(u,.963),paper,K.cloth)
  }
  for(const s of sides){
    f.post(.825*s,.119,.085,.067,.891,bronze,8,K.bronze)
    for(const y of [.133,.904])a.box(.832*s,y,.021,.154,.092,.144,0xb87e42,K.bronze)
  }
  if(!compact)for(const y of [.314,.483,.652,.821]){
    for(let j=0;j<8;j++){
      const x=j/8,u=(j+1)/8
      d.quad(surface(x,y,.005),surface(u,y,.005),surface(u,y+.007,.005),surface(x,y+.007,.005),0xb38151,K.cloth)
    }
  }
  for(const s of sides){
    const n=lite?15:28
    const at=(t:number,v:number)=>surface(t,.536+.108*s+.119*sin(t*18+s*2)+.054*cos(t*35)+v,.011)
    for(let j=0;j<n;j++)a.quad(at(j/n,0),at((j+1)/n,0),at((j+1)/n,.018),at(j/n,.018),s<0?red:teal,K.cloth)
  }
  const arm=f.at(-.985,.811,.073)
  arm.tube([0,0,-.053],[0,0,.073],.113,.072,bronze,10,K.bronze)
  // The crank must clear the left scroll roller, even at full travel.
  // Keep the nib against the parchment while the counterweight oscillates.
  movingFitting(city,arm,'炼丹术研究所 · 描记笔','z',pen=>{
    pen.beam([-.083,0,.125],[.722,0,.116],.036,.05,inkMetal,K.bronze)
    pen.tube([0,0,.064],[0,0,.163],.069,.038,gold,9,K.bronze)
    pen.oval(-.083,0,.126,.041,.051,.046,bronze,K.bronze,8,4)
    pen.tube([.717,0,.116],[.744,0,.024],.043,.009,red,7,K.lacquer)
    pen.tube([.717,0,.107],[.717,0,.155],.041,.034,gold,7,K.bronze)
  },t=>-.272+.142*sin(t*1.71)+.054*cos(t*3.83))
  if(!lite)for(const k of sides)for(const y of [.065,1.111])
    d.tube([k*1.09,y,.006],[k*1.09,y,.048],.024,.023,gold,6,K.gold)
}

function consoleBlock(g:Build,length:number){
  const a=g.detail(1),d=g.detail(2)
  const p=(t:number,s:number):Pt=>[s*.105,-.549+.572*(1-(1-t)**2),.039+length*t]
  const n=lite?3:6
  for(let i=0;i<n;i++){
    const x=i/n,y=(i+1)/n
    a.quad(p(x,-1),p(x,1),p(y,1),p(y,-1),walnut,K.wood)
    for(const s of sides)a.tri(p(x,s),p(y,s),[s*.105,.029,.039],s<0?0x83452f:0x9d6135,K.wood)
  }
  a.box(0,0,length*.512,.231,.127,length+.143,walnut,K.wood)
  a.box(0,.107,length*.713,.209,.159,length*.927,0x853834,K.lacquer)
  if(compact)return
  const b=d.at(0,.211,length*1.13)
  b.box(0,-.011,0,.293,.13,.351,teal,K.lacquer)
  b.box(0,.066,.021,.317,.027,.349,gold,K.bronze)
  if(!lite){
    b.tube([0,.046,.167],[0,.046,.209],.047,.041,gold,7,K.gold)
    for(const s of sides){
      const c=d.at(.109*s,0,.066,s*half)
      c.tri([-.038,-.316,0],[-.178,-.099,0],[.034,-.194,0],bronze,K.bronze)
    }
  }
}

function joinery(g:Build){
  for(const s of sides){
    const side=g.at(s*10,0,0,s*half)
    for(const x of [-5.25,-1.75,1.75,5.25]){
      if(s>0&&x<0)continue
      consoleBlock(side.at(x,4.058,0),1.036)
    }
    // The upstairs screens remain open at eye level. The arms of the
    // upper brackets carry one continuous eaves purlin on each elevation.
    for(const k of sides){
      const p=g.at(s*10,9.262,.53+3.93*k,s*half)
      consoleBlock(p,1.628)
    }
    const upper=side.at(-.493*s,9.527,1.894).detail(1)
    upper.box(0,0,0,16.054,.215,.197,walnut,K.wood)
    const front=g.at(0,9.257,s>0?8.48:-7.375,s<0?PI:0)
    for(const x of [-6,-2,2,6]){
      if(s>0&&x===-6)continue
      consoleBlock(front.at(x,0,0),1.245)
    }
    ledge(front.detail(1),0,.245,1.273,19.78,[[0,0],[.028,.202],[.223,.202],[.231,0]],walnut,K.wood)
  }
}

function pipeBridge(g:Build){
  // Copper lines run from the hood across the ceiling into the existing
  // south vent. The two long curves follow the beams above the seats.
  const a=g.detail(1),d=g.detail(2)
  for(const k of sides){
    const x=-1.94+.206*k,y=8.746,z=6.939+.202*k
    a.rod([x,y,.87],[x,y,z],.068,0x6b8373,K.bronze,8)
    sweep(a,t=>[x-.43*(1-cos(half*t)),y,z+.43*sin(half*t)],lite?4:8,.069,bronze,K.bronze,lite?5:8)
    a.rod([x-.426,y,z+.43],[-7.837,y,z+.43],.068,0x6b8373,K.bronze,8)
    a.rod([-7.814,y,z+.43],[-7.814+.224*k,7.024,8.474],.072,teal,K.bronze,8)
    const n=compact?2:4
    for(let i=0;i<n;i++){
      const u=1.524+(z-2)*i/n
      d.tube([x,y,u],[x,y,u+.115],.089,.087,bronze,7,K.bronze)
      if(!compact){
        d.box(x,y+.035,u+.057,.058,.453,.038,soot,K.panel)
        if(!lite)d.tube([x,y,u+.051],[x,y,u+.079],.097,.097,gold,9,K.gold)
      }
    }
  }
  a.box(-7.811,8.628,7.368,.34,.244,.692,teal,K.lacquer)
  a.box(-7.811,8.791,7.368,.355,.064,.709,bronze,K.bronze)
}

export function hallFinish(city:City,g:Build){
  flashing(g.at(-7.697,11.457,5.831),1.061)
  flashing(g.at(-5.672,11.507,5.606),.697)
  flashing(g.at(14.075,5.874,3.849),.785)
  for(const k of sides)repair(g.at(-8.011+1.21*k,0,7.444),k)
  condenser(g)
  chart(city,g)
  joinery(g)
  pipeBridge(g)
  // A flared bronze throat and a timber splash board at the sample annex.
  const wall=g.at(14.035,0,2.89).at(4.069,0,-.352,half)
  const a=wall.detail(1)
  ledge(a,0,.822,.054,6.934,[[0,0],[.044,.171],[.096,.195],[.125,0]],walnut,K.wood)
  const duct=wall.at(-.3,3.695,.217).detail(2)
  duct.tube([0,0,-.115],[0,0,.027],.329,.399,bronze,12,K.bronze)
  lip(duct.at(0,0,.023),.404,.337,.073,teal,lite?10:16)
  duct.tube([0,0,.013],[0,0,.038],.348,.344,soot,11,K.panel)
  for(let j=-2;j<=2;j++){
    const y=.128*j,w=2*Math.sqrt(.116-y*y)
    duct.beam([-w*.5,y,.082],[w*.5,y,.082],.063,.036,0x709085,K.bronze)
  }
}
