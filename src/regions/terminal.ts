import {City} from '../city'
import {Build,K,strip} from '../geometry'
import {TAU,PI,half,cos,sin,mix,random,ring,corners,blend,tint,type Pt,type XZ} from '../math'
import {C,sides,bench,railing,lotusMark} from '../craft'
import {flowerbed,tree,shrub,grass,rock} from '../flora'
import {petal} from '../ornament'
import {kioskFrame,callBox,bridgeApron} from '../lotus-hardware'

// Contemporary additions share the proportions of the historic promenade:
// chamfered porcelain panels, gunmetal subframes and a narrow yellow wayline.
const ivory=0xe3e4d9,onyx=0x293239,slate=0x475058,iron=0x75878b
const signal=0xffce14,glow=0xb9f8ef,edge=0x46595b,brushed=0xbfbfae
const brass=0xc79c5c,glaze=0x38746e,glass=0x172932
function stud(f:Build,x:number,y:number,z:number,r=.015){
  f.tube([x,y,z-.011],[x,y,z+.009],r*1.12,r,brushed,6,K.bronze,false)
  f.tube([x,y,z+.009],[x,y,z+.013],r,r*.776,iron,6,K.panel)
}
function stripe(g:Build,x:number,y:number,z:number,w:number,h:number,n=5,c=signal){
  const d=g.detail(1).at(x,y,z)
  const size=w/n
  d.bevel(0,0,-.017,w,h,.014,onyx,K.panel,.018)
  for(let j=0;j<n;j++){
    const at=-w/2+j*size
    d.quad([at,0,0],[at+.48*size,0,0],[at+.93*size,h,0],[at+.45*size,h,0],c,K.line)
  }
}

// Both garden terminals have a sloped photovoltaic cap and a small
// botanical enamel on the reverse, visible from the footpaths.
function gardenPanel(g:Build,lotus:boolean){
  const roof=g.detail(2).at(0,2.459,0)
  const p=(x:number,z:number,rise=0):Pt=>[x,.067-.185*z+rise,z]
  for(const s of sides){
    roof.bevel(s*.389,.001,-.231,.063,.108,.069,slate,K.panel,.007)
    roof.beam(p(s*.467,-.264),p(s*.467,.264),.028,.029,brushed,K.panel)
    roof.rod(p(-.47,s*.261),p(.47,s*.261),.014,brushed,K.panel,6)
  }
  roof.quad(p(-.462,-.258),p(-.462,.258),p(.462,.258),p(.462,-.258),onyx,K.panel)
  for(let i=0;i<7;i++)for(let j=0;j<4;j++){
    const x=-.452+i*.13,z=-.244+j*.123
    roof.quad(p(x,z,.006),p(x,z+.116,.006),p(x+.124,z+.116,.006),p(x+.124,z,.006),
      (i+j)%2?0x34505b:0x263d58,K.darkGlass)
  }
  const seal=g.detail(2).at(0,1.341,-.322,PI)
  seal.bevel(0,-.213,0,.549,.426,.019,glaze,K.enamel,.012)
  seal.bevel(0,-.194,.011,.511,.388,.012,onyx,K.panel,.008)
  if(lotus){
    for(let i=-2;i<=2;i++){
      const a=i*.619
      petal(seal,0,-.059,.022,.186*sin(a),.204*cos(a),.041,.023,i%2?brass:glow,K.enamel)
    }
    for(const s of sides)seal.beam([0,-.097,.028],[s*.161,-.121,.028],.011,.011,brass,K.bronze)
  }else{
    for(let i=0;i<3;i++){
      const x=-.139+.088*i
      seal.rod([x,-.126,.024],[x+.087,.104,.024],.007,brass,K.bronze,5)
      petal(seal,x+.033,-.034,.024,.117,.124,.023,.011,glow,K.enamel)
      petal(seal,x+.064,.044,.024,-.074,.085,.019,.014,brass,K.bronze)
    }
  }
}
function terminal(city:City,g:Build,number:string,name:string){
  const f=g,d=g.detail(1),s=g.detail(2)
  f.bevel(0,0,0,1.114,.196,.75,onyx,K.panel,.047)
  f.collider(0,0,0,1.114,.196,.75,'prop','metal')
  f.bevel(0,.185,0,.985,1.714,.529,slate,K.panel,.045)
  f.collider(0,.185,0,.985,1.714,.529,'prop','metal')
  f.bevel(0,1.90,0,1.096,.081,.627,onyx,K.panel,.018)
  d.bevel(-.417,.272,.295,.096,1.592,.093,ivory,K.panel,.018)
  d.bevel(.403,.272,.295,.096,1.592,.093,ivory,K.panel,.018)
  d.bevel(0,.248,.28,.67,.378,.04,0x363b3f,K.panel,.018)
  d.bevel(0,.704,.27,.68,.241,.046,0x141e22,K.panel,.018)
  for(let j=0;j<9;j++)s.box(-.265+j*.066,.721,.3,.027,.194,.035,edge)
  d.bevel(0,.995,.292,.712,.744,.069,0x162128,K.panel,.018)
  d.sign(0,1.29,.334,.691,.366,name,glow,0x1e363d,'tech')
  d.bevel(.042,1.151,.334,.576,.084,.033,0x5e6d70,K.panel,.018)
  d.bevel(.227,1.17,.356,.094,.028,.027,glow,K.spark,.018)
  d.bevel(-.182,1.153,.36,.085,.088,.036,signal,K.lamp,.018)
  f.bevel(-.38,1.973,0,.242,.338,.469,ivory,K.panel,.018)
  f.bevel(.329,1.973,0,.242,.338,.469,ivory,K.panel,.018)
  f.bevel(-.015,2.026,0,.613,.166,.44,0x475359,K.panel,.018)
  f.bevel(0,2.289,0,1.09,.173,.642,onyx,K.panel,.018)
  d.bevel(0,2.31,.332,.982,.059,.026,glow,K.spark,.018)
  gardenPanel(g,number==='01')
  kioskFrame(g,number==='01')
  d.bevel(-.534,.197,0,.104,1.649,.656,signal,K.panel,.018)
  f.bevel(.521,.197,0,.088,1.648,.64,ivory,K.panel,.018)
  stripe(d,0,.426,.317,.56,.095,6)
  // A folded rain hood, backlit legend and inset engraved feed rail.
  d.bevel(0,1.755,.34,.811,.068,.211,onyx,K.panel,.024)
  d.bevel(0,1.743,.414,.684,.018,.041,glow,K.lamp,.008)
  d.box(0,1.063,.328,.465,.021,.012,0x59696d,K.panel)
  for(let j=0;j<5;j++)s.box(.095*(j-2),1.063,.339,.068,.021,.012,j<3?0x96dad1:0x94a099,j<3?K.lamp:K.panel)
  const rear=g.at(0,0,-.266,PI).detail(2)
  rear.bevel(0,.306,.002,.794,1.412,.031,edge,K.panel,.011)
  rear.bevel(0,.338,.023,.743,1.349,.027,iron,K.panel,.012)
  rear.bevel(0,.453,.041,.531,.584,.024,slate,K.panel,.011)
  for(let j=0;j<7;j++)rear.box(0,.501+j*.076,.061,.464,.031,.03,onyx,K.panel)
  for(const i of sides){
    stud(s,i*.426,.382,.343,.022);stud(s,i*.426,1.672,.343,.022)
    for(const y of [.383,1.631])stud(rear,i*.318,y,.039,.017)
    for(const y of [.268,1.798])d.bevel(i*.518,y,0,.147,.036,.671,brass,K.bronze,.013)
    d.rod([i*.448,1.911,.035],[i*.448,2.312,-.236],.028,iron,K.panel)
  }
  const dial=g.at(0,2.109,.224).detail(1)
  dial.tube([0,0,-.023],[0,0,.028],.097,.089,brass,16,K.bronze)
  dial.tube([0,0,.028],[0,0,.044],.075,.064,glass,16,K.darkGlass)
  dial.tube([0,0,.044],[0,0,.049],.034,.032,glow,12,K.lamp)
  for(const j of sides){
    const side=g.at(.588*j,0,0,j*half).detail(2)
    side.bevel(0,1.032,0,.454,.417,.041,onyx,K.panel,.017)
    side.sign(0,1.059,.023,.412,.359,number,onyx,ivory,'plate')
    side.box(0,.85,0,.427,.099,.017,0x27333a)
  }
  city.lamp(g,0,1.57,.32,.53)
  city.action(g,'look','打开导览终端',[0,.13,.64],0,[0,.11,1.28],1.76).value=1
}
// Combines a bridge beacon, dipping eave and a framed route panel.
function beacon(city:City,g:Build,i:number,name:string,plate=true){
  const h=plate?5.31:4.82
  const mount=g.collider(0,0,0,.813,h+.84,.683,'prop','metal')
  city.lampBank.add(city,g,mount,'beacon',h+.84,false,
    (f,sink)=>beaconBody(sink,f,i,name,plate,h),i+(plate?name:''))
}
function beaconBody(city:Pick<City,'lamp'>,g:Build,i:number,name:string,plate:boolean,h:number){
  const f=g,d=g.detail(1),s=g.detail(2)
  f.slab(corners(.924,.76,.123),0,.22,0x656e6c,K.stone)
  f.slab(corners(.804,.621,.134),.22,.399,onyx,K.plain)
  f.plate(corners(.924,.76,.123),0,0x656e6c,K.stone)
  f.bevel(0,.355,0,.456,h-.313,.401,onyx,K.panel,.018)
  for(const j of sides){
    f.bevel(j*.224,.42,0,.144,h-.55,.496,ivory,K.panel,.018)
    d.bevel(j*.244,.43,.242,.112,.682,.044,iron,K.panel,.018)
    d.bevel(j*.233,1.23,.248,.116,.544,.05,signal,K.panel,.018)
    d.bevel(j*.24,1.94,.245,.116,h-2.45,.03,0x949e9e,K.panel,.018)
    d.bevel(j*.131,1.15,.248,.033,h-1.57,.035,0x929f9d,K.panel,.018)
    s.bevel(j*.131,1.97,.276,.05,1.449,.025,glow,K.lamp,.018)
    d.bevel(j*.262,h-.93,0,.163,.321,.562,0x303c3e,K.panel,.018)
    f.bevel(j*.307,h-.398,0,.097,.518,.594,slate,K.panel,.018)
  }
  f.bevel(-.60*i,h+.149,0,1.61,.135,.516,onyx,K.panel,.042)
  f.bevel(-.82*i,h+.069,0,1.83,.125,.343,ivory,K.panel,.048)
  f.bevel(-.86*i,h+.015,0,1.646,.045,.305,0xfff2be,K.lamp,.015)
  if(plate){
    f.bevel(-i*.778,2.589,0,.968,.985,.169,onyx,K.panel,.06)
    for(const y of [2.676,3.47])s.bevel(-.341*i,y,0,.311,.101,.18,0x594d34,K.gold,.022)
    // A compact bronze mount and a pair of short suspension loops.
    d.bevel(-i*.794,3.533,0,1.109,.072,.265,glaze,K.enamel,.027)
    for(const x of [.531,1.024]){
      d.post(-x*i,3.594,0,.021,.306,brass,8,K.bronze)
      d.post(-x*i,3.62,0,.044,.081,iron,8,K.panel)
    }
    d.bevel(-.679*i,3.873,0,1.084,.079,.125,slate,K.panel,.024)
  }
  for(const j of [-1,1]){
    const a=f.at(0,0,0,j>0?0:PI)
    const b=a.detail(1)
    b.bevel(0,.984,.219,.49,.125,.126,slate,K.panel,.018)
    b.bevel(0,1.844,.224,.476,.082,.086,onyx,K.panel,.018)
    b.beam([0,h-.331,.10],[-.658*i*j,h+.048,.1],.094,.103,slate)
    const trim=a.detail(2)
    for(const x of sides)for(const y of [1.036,1.889])stud(trim,x*.181,y,.286,.019)
    for(let m=0;m<5;m++)trim.box(0,.677+m*.047,.205,.191,.022,.026,iron,K.panel)
    // A swept cap runs over the reflector. The second strip turns under
    // itself at the outer end to make a short, rounded drip lip.
    const P=(t:number,l:number,q:number):Pt=>[-i*j*(.03+1.721*t),h+.309+.156*(t-.48)**2+.092*t**7+l,q]
    for(let m=0;m<8;m++){
      const t=m/8,v=(m+1)/8
      b.quad(P(t,0,.008),P(v,0,.008),P(v,0,.236),P(t,0,.236),ivory,K.panel)
      b.quad(P(t,0,.236),P(v,0,.236),P(v,-.078,.227),P(t,-.078,.227),glaze,K.enamel)
      b.quad(P(t,-.078,.227),P(v,-.078,.227),P(v,-.084,.01),P(t,-.084,.01),slate,K.panel)
      b.quad(P(t,-.081,.229),P(v,-.081,.229),P(v,-.059,.235),P(t,-.059,.235),brass,K.bronze)
    }
    b.quad(P(1,0,.008),P(1,0,.236),P(1,-.078,.227),P(1,-.084,.01),iron,K.panel)
    if(plate){
      b.bevel(-i*j*.801,2.589,.081,.827,.96,.077,ivory,K.panel,.018)
      b.bevel(-i*j*.805,2.62,.124,.81,.071,.017,signal,K.panel,.018)
      b.sign(-i*j*.789,2.718,.133,.794,.72,name,0xfbfcf2,0x24353b,'tech')
    }
  }
  d.bevel(0,h+.245,0,.198,.51,.233,onyx,K.panel,.018)
  d.bevel(0,h+.413,0,.224,.271,.258,glow,K.spark,.018)
  d.bevel(0,h+.734,0,.265,.108,.267,slate,K.panel,.018)
  city.lamp(f,-.531*i,h-.2,0,3.71)
}
// Flush inspection covers, curb gullies and reflectors never intrude into the
// driving volume. All dimensions are authored in metres against the road bed.
function covers(g:Build){
  const d=g.detail(2)
  for(const x of [-72,-53,-23,26,47,82,123]){
    const f=d.at(x,.082,-64+(x%2===0?2.84:-2.84))
    f.post(0,-.012,0,.419,.015,0x393e41,32,K.panel)
    f.post(0,.002,0,.396,.008,0x777c77,32,K.panel)
    f.post(0,.009,0,.364,.008,0x454a4a,28,K.panel)
    f.post(0,.016,0,.118,.005,0x707575,16,K.panel)
    for(let i=0;i<12;i++){
      const a=f.at(0,.017,0,i*TAU/12)
      a.flat(0,.004,.231,.043,.173,0x626866,K.panel)
      a.flat(.05,.005,.289,.018,.086,0x707576,K.panel)
      if(i%3===0)a.post(0,-.002,.327,.018,.012,0x8b8b86,6,K.bronze)
      if(i%2===0)a.at(0,.007,.07,PI/4).flat(0,0,0,.024,.024,0x364847,K.panel)
    }
  }
  for(const i of sides){
    for(let x=-79;x<133;x+=8.68){
      const f=d.at(x,.068,-64+4.72*i)
      f.bevel(0,-.032,0,1.056,.046,.431,0x424b4d,K.panel,.017)
      f.bevel(0,.011,0,.959,.016,.375,0x1e292b,K.panel,.007)
      for(let j=0;j<15;j++)f.bevel((j-7)*.062,.021,0,.024,.014,.357,0x6e7675,K.panel,.005)
      for(const j of sides)f.bevel(0,.02,j*.171,.99,.024,.037,0x797c74,K.panel,.005)
      for(const z of [-.13,.13])for(const j of sides)f.post(j*.5,.009,z,.017,.012,0xadab9e,6,K.panel)
    }
  }
  for(let x=-78;x<127;x+=5.68){
    if([-41,0,68].some(t=>Math.abs(x-t)<3.64))continue
    const f=g.detail(1).at(x,.087,-64)
    f.flat(0,0,0,1.95,.068,0xecce90,K.line)
    for(const a of sides){
      const u=f.detail(2).at(-1.285,0,a*.079)
      u.bevel(0,-.007,0,.136,.022,.106,0x646665,K.panel,.011)
      u.bevel(-.024,.009,0,.063,.014,.089,0xf5cc6d,K.lamp,.006)
    }
  }
}
function crossing(f:Build){
  const d=f.detail(1),s=f.detail(2)
  callBox(f)
  f.post(0,.052,0,.157,.284,onyx,12,K.panel,.109)
  f.post(0,.214,0,.103,2.506,0x293a40,12,K.panel,.078)
  f.disc(0,0,0,.133,2.66,'prop','metal')
  d.post(0,.073,0,.194,.074,slate,12,K.panel)
  for(const y of [.33,.851,1.13,1.67,2.321])d.post(0,y,0,.119,.043,y===1.13||y===1.67?signal:iron,12,K.panel)
  f.bevel(0,1.19,0,.225,.411,.226,signal,K.panel,.036)
  d.bevel(0,1.22,.114,.149,.356,.044,onyx,K.rubber,.017)
  s.tube([0,1.433,.116],[0,1.433,.151],.049,.045,0x9cdacb,12,K.lamp)
  s.bevel(0,1.273,.138,.084,.042,.015,0xa3b1b1,K.panel,.007)
  const slab=corners(.651,.358,.073)
  f.slab(slab,2.348,3.054,slate,K.panel)
  f.bevel(0,3.035,0,.72,.107,.507,onyx,K.panel,.035)
  for(const a of sides){
    const u=d.at(0,2.71,0,a>0?0:PI)
    u.bevel(0,-.289,.166,.581,.589,.08,0x253334,K.panel,.027)
    u.bevel(0,-.249,.205,.504,.503,.033,0xffce22,K.panel,.015)
    const v=u.detail(2).at(0,0,.228)
    for(let j=-2;j<=2;j++)v.box(j*.081,-.205,0,.067,.029,.009,onyx,K.plain)
    const black=0x18282a
    v.tube([.026,.141,0],[.026,.141,.017],.04,.043,black,14,K.plain)
    for(const chain of [[[.02,.077],[-.035,-.018],[.056,-.066],[.102,-.145]],
                       [[-.036,-.016],[-.088,-.114],[-.148,-.146]],
                       [[.014,.073],[.099,.016],[.167,.034]],
                       [[-.004,.086],[-.085,.053],[-.139,.001]]]){
      for(let k=1;k<chain.length;k++){
        const [x,y]=chain[k-1],[xx,yy]=chain[k],r=(Math.abs(x)<.04&&Math.abs(xx)<.04)?.042:.021
        v.tube([x,y,0],[xx,yy,0],r,r,black,6,K.rubber)
      }
    }
    u.bevel(0,.309,.212,.493,.03,.077,0x92d1bf,K.lamp,.012)
    for(const j of sides){
      u.bevel(j*.311,-.232,.112,.029,.43,.031,0xb2b8ac,K.panel,.009)
      v.tube([j*.244,-.251,-.038],[j*.244,-.251,-.01],.012,.013,iron,6,K.panel)
    }
  }
  for(const a of sides)d.rod([0,.383,0],[a*.146,.137,0],.031,slate,K.panel,6)
}
function junction(city:City){
  covers(city.g)
  const g=city.g
  const path=g.detail(1)
  for(let arm=0;arm<4;arm++){
    const f=g.at(0,0,0,arm*half)
    for(const i of sides){
      const d=f.detail(1),n=f.detail(2)
      // Flush service covers and inset beacons don't block vaulting.
      for(let slot=0;slot<8;slot++){
        const z=-12.7-slot*5.23
        const a=d.at(i*6.09,.051,z)
        a.flat(0,0,0,.223,3.73,edge)
        a.flat(0,.005,0,.127,3.597,0xe6d477)
        a.flat(0,.012,-.82,.131,.869,0xfef9c1,K.lamp)
        a.flat(0,.01,.741,.123,.626,slate)
        const cap=n.at(i*6.69,.033,z-.41)
        cap.flat(0,0,0,.599,1.124,onyx)
        cap.flat(0,.007,0,.509,.998,iron)
        for(let j=0;j<7;j++)cap.flat(0,.013,-.31+j*.101,.361,.034,onyx)
        for(let j=0;j<2;j++)for(const s of sides)cap.flat(s*.226,.016,j?.438:-.438,.034,.034,ivory)
      }
      const names=['商会','西市','竹林','公园']
      if(arm===0||arm===2){
        beacon(city,f.at(i*6.43,.036,-18.58),i,names[arm],true)
        beacon(city,f.at(i*6.293,.036,-44.71),i,names[arm],false)
      }else{
        beacon(city,f.at(i*6.293,.036,-26.381),i,names[arm],false)
      }
      // Align the skirt with the outer face of the limestone deck.
      bridgeApron(f,[44.4,47,51,46][arm],i)
    }
  }
  // Transit identification uses the same paint language as the bridge machinery.
  for(const [x,z,dir]of [[-14,-59,0],[13.17,-59,0],[-33,-69,PI],[38,-69,PI],[97,-59,0]]){
    crossing(g.at(x,.026,z,dir))
  }
  terminal(city,g.at(-14.22,.061,-40.17,half),'01','白虎公园')
  terminal(city,g.at(14.81,.08,47.03,-half),'08','竹林')
  // A ring of narrow cast metal insets locates the centre medallion.
  for(let j=0;j<4;j++){
    const f=path.at(0,.111,0,j*half)
    f.bevel(0,-.074,-8.956,14.976,.038,.218,slate,K.panel,.014)
    for(let m=0;m<4;m++){
      const u=-7.2+3.6*m
      f.bevel(u+1.4,-.039,-8.96,2.78,.011,.056,brushed,K.bronze,.004)
      f.bevel(u+3.09,-.038,-8.96,.316,.011,.079,signal,K.enamel,.004)
      for(const s of sides)f.post(u+3.09+s*.225,-.04,-8.96,.028,.012,brass,8,K.bronze)
    }
  }
}

export function populate(city:City){junction(city)}
