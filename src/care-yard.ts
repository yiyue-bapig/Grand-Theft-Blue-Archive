import type {Group,Vector3} from 'three'
import type {City} from './city'
import {Build,K} from './geometry'
import {PI,half,smooth,clamp,cos,sin} from './math'
import {sides} from './craft'
import {tile,gold,lacquer,jade,foil,inlay,lattice} from './regions/eastTrim'
import {flower,P} from './regions/kindergartenArt'
import {roof,column,peach} from './roofs'
import {yardBays} from './yard-bays'

const ink=0x233849,steel=0x476675,alloy=0xb8c2c2,porcelain=0xdde5d6,amber=0xf1b344
const red=0xb94339,green=0x127071

// The three outer shells meet the existing door projection on a flat facade.
// Trim, roof, lamps and the fascia all stay clear of the opening below.
function casement(g:Build,w:number,school:boolean){
  const frame=school?P.snow:steel,d=g.detail(1),n=g.detail(2)
  g.bevel(0,0,0,w,1.88,.14,frame,K.enamel,.035)
  g.box(0,.091,.074,w-.16,1.7,.044,school?0x748f9c:0x335467,K.coloredGlass)
  for(const s of sides){
    d.box(s*w*.237,.119,.1,w*.424,.43,.016,school?P.mint:0x5a7a87,K.panel)
    d.box(s*w*.237,1.441,.1,w*.424,.272,.016,0xb3ddd4,K.glass)
    for(const y of [.548,1.375])d.box(s*w*.237,y,.106,w*.462,.049,.052,frame,K.enamel)
    n.box(.071*s,.93,.134,.027,.128,.035,ink,K.panel)
    n.box(.067*s,.961,.15,.092,.032,.03,alloy,K.bronze)
  }
  d.box(0,.057,.101,.072,1.77,.09,frame,K.enamel)
  d.bevel(0,-.078,.048,w+.16,.12,.32,school?P.teal:ink,K.panel,.029)
  if(!school){
    d.box(0,1.84,.133,w+.26,.067,.58,steel,K.panel)
    for(const s of sides)d.beam([s*w*.38,1.458,.122],[s*w*.38,1.83,.414],.042,.043,alloy)
  }else{
    for(let i=-2;i<=2;i++)flower(n,i*w*.157,.32,.117,.087,i%2===0?P.cream:P.pink)
  }
}

type Site='clinic'|'station'|'impound'
function shell(city:City,g:Build,w:number,d:number,site:Site){
  const clinic=site==='clinic',tower=site==='station'
  const skirt=clinic?P.teal:tower?0x544959:steel,corner=clinic?P.mint:tower?red:green
  const edge=clinic?P.snow:tower?gold:amber
  const h=3.96
  g.block(0,0,0,w,h,d,clinic?P.cream:tower?0xe5d4b7:0xcad3ce,tower?K.plaster:K.plasterLight)
  g.box(0,0,0,w+.07,.36,d+.07,skirt,tower?K.ashlar:K.panel)
  g.box(0,.35,0,w+.101,.075,d+.101,edge,K.enamel)
  g.box(0,h-.27,0,w+.147,.261,d+.147,corner,tower?K.lacquer:K.panel)
  g.box(0,h-.297,0,w+.169,.066,d+.169,edge,K.enamel)
  for(const side of sides){
    for(const end of sides){
      const a=g.at((w/2-.103)*side,0,(d/2-.103)*end)
      if(tower)column(a,0,0,3.86,.176,red,gold)
      else {
        a.bevel(0,0,0,.346,h,.346,corner,K.panel,.042)
        for(const y of [.13,.56,3.592])a.detail(1).box(0,y,0,.362,.096,.362,edge,K.enamel)
      }
    }
    const f=g.at(side*w/2,.927,0,side*half)
    for(const t of sides){
      const q=f.at(t*d*.237)
      if(tower)lattice(q,d*.398,1.92,true)
      else casement(q,d*.392,clinic)
    }
    if(!tower){
      const a=f.detail(1).at(0,-.9,0)
      a.post(0,.1,.112,.048,3.65,skirt,9,K.panel)
      for(const y of [.36,1.63,3.25])a.post(0,y,.112,.065,.075,edge,8,K.enamel)
      a.rod([0,.154,.112],[0,.084,.245],.048,skirt,K.panel)
    }
  }
  const back=g.at(0,1.12,-d/2,PI)
  if(tower)lattice(back,w*.81,1.88)
  else for(const s of sides)casement(back.at(s*w*.224),w*.385,clinic)
  const entry=g.at(0,0,d/2)
  if(tower){
    for(const s of sides){
      const q=entry.at(s*2.272,0,.135)
      q.bevel(0,.5,.024,.24,2.71,.129,lacquer,K.lacquer,.024)
      inlay(q.detail(1),0,1.86,.098,.185,2.536,.018,foil)
      for(let i=0;i<5;i++)q.detail(2).box(0,.86+i*.484,.104,.092,.082,.023,jade,K.enamel)
    }
    roof(g,0,4.22,0,w+1.49,d+1.58,1.41,tile,.55,.68)
    for(const s of sides){
      const q=g.at(0,3.61,(d/2+.2)*s,s<0?PI:0).detail(1)
      for(let i=-6;i<=6;i++){
        q.box(i*.388,.146,0,.156,.164,.595,red,K.lacquer)
        q.box(i*.388,.179,.308,.118,.091,.045,gold,K.bronze)
      }
    }
  }else if(clinic){
    roof(g,0,4.242,0,w+.948,d+1.174,1.24,peach,.66,.54)
    const q=entry.at(0,3.83,.395)
    q.bevel(0,0,0,4.6,.136,1.41,P.mint,K.enamel,.046)
    for(let i=-7;i<=7;i++)q.detail(1).box(i*.296,-.054,.692,.295,.178,.074,i%2?P.snow:P.teal,K.enamel)
    for(const s of sides)flower(q.detail(2),s*1.86,.001,.742,.187,P.pink)
    // A small brass and enamel clinic roundel over the eaves.
    const seal=entry.at(0,4.55,.319)
    seal.tube([0,0,-1.21],[0,0,.025],.516,.516,P.teal,24,K.enamel)
    seal.tube([0,0,.026],[0,0,.081],.441,.414,P.snow,24,K.enamel)
    seal.bevel(0,-.291,.103,.207,.582,.079,P.coral,K.enamel,.02)
    seal.bevel(0,-.1,.104,.581,.2,.081,P.coral,K.enamel,.019)
  }else{
    // Depot office with a seamed, cantilevered metal roof and rooftop plant.
    g.block(0,3.939,.29,w+.622,.191,d+1.28,ink,K.panel,'roof','metal')
    g.box(0,4.119,.29,w+.57,.073,d+1.24,green,K.panel)
    for(let i=-10;i<=10;i++)g.detail(1).box(i*.341,4.187,.29,.033,.063,d+1.185,steel,K.panel)
    for(const s of sides){
      const a=entry.at(2.535*s,0,.024)
      a.box(0,.754,0,.71,1.568,.12,steel,K.panel)
      for(let i=0;i<12;i++)a.detail(2).box(0,.81+i*.123,.087,.634,.044,.103,alloy,K.panel)
      const b=g.at(s*1.86,4.209,-1.36)
      b.bevel(0,0,0,1.52,.647,.931,alloy,K.panel,.081)
      b.tube([0,.64,0],[0,.718,0],.38,.372,ink,16,K.rubber)
      for(let i=0;i<4;i++){
        const x=.338*cos(i*PI/4),z=.338*sin(i*PI/4)
        b.detail(1).rod([-x,.726,-z],[x,.726,z],.019,steel)
      }
      b.collider(0,0,0,1.52,.718,.931,'prop','metal')
    }
  }
  city.lamp(entry,0,3.44,1.42,.52)
}

const left=-139.906,right=-123.736,laneZ=16.44
type BoomState={arms:Group[];open:number;wait:number}
const entrances=new WeakMap<City,BoomState>()

function barrier(city:City,x:number,direction:number){
  const g=city.g.at(x,.045,laneZ),n=g.detail(2),reach=(right-left)/2-.036
  g.bevel(0,0,0,.55,.15,.64,alloy,K.panel,.058)
  g.bevel(0,.127,0,.457,1.19,.494,green,K.panel,.044)
  g.bevel(0,1.22,0,.507,.143,.565,amber,K.enamel,.034)
  g.post(0,1.365,0,.087,.054,ink,10,K.rubber)
  g.post(0,1.412,0,.078,.102,0xff8732,10,K.lamp,.059)
  g.collider(0,0,0,.467,1.39,.55,'prop','metal')
  n.box(0,.232,-.252,.344,.728,.027,steel,K.enamel)
  for(let i=0;i<4;i++)n.box(0,.313+i*.061,-.273,.267,.014,.024,ink)
  n.box(-.091,.703,-.277,.091,.064,.018,amber,K.enamel)
  g.rod([0,1.074,-.337],[0,1.074,.346],.133,ink,K.rubber,12)
  // Counterweighted arms pivot in the vertical plane. Only the bollards
  // block vehicles; approaching from either side always admits the driver.
  const pivot=g.at(0,1.074,-.357)
  const arm=city.moving(pivot,u=>{
    u.bevel((reach-.5)*.5*direction,-.066,0,reach+.5,.132,.104,porcelain,K.enamel,.026)
    u.bevel(-direction*.31,-.163,0,.49,.326,.179,ink,K.panel,.031)
    for(let i=0;i<12;i++)u.box((i+.74)*direction*.655,-.069,0,.331,.138,.108,red,K.enamel)
    u.rod([0,0,-.102],[0,0,.102],.111,steel,K.bronze,10)
    u.rod([0,0,-.119],[0,0,.119],.054,amber,K.bronze,6)
  })
  arm.name='南埠保管场 · 起落杆'
  return arm
}

export function tickImpound(city:City,p:Vector3,dt:number){
  const state=entrances.get(city)
  if(!state)return
  if(p.y<5&&p.y> -1&&p.x>left-6.4&&p.x<right+6.4&&p.z>laneZ-8.8&&p.z<22.64)state.wait=1.42
  else state.wait=Math.max(0,state.wait-dt)
  // Quick arrivals (or a car retrieved in the yard) must never see the
  // horizontal bars running through the windscreen on the first frame.
  const clearance=state.wait>0?smooth(7.8,3.3,Math.abs(p.z-laneZ))*smooth(0,2.7,Math.min(p.x-left+2,right-p.x+2)):0
  const next=clamp(state.open+dt*(state.wait>0?2.08:-.85),clearance,1)
  if(next===state.open)return
  state.open=next
  const rotation=smooth(0,1,next)*1.523
  state.arms[0].rotation.z=rotation
  state.arms[1].rotation.z=-rotation
}

function rail(g:Build,width:number,count:number){
  g.block(0,0,0,width,.24,.163,0x909698,K.ashlar,'rail').camera=false
  const bar=g.collider(0,.239,0,width,1.377,.116,'rail','metal')
  bar.camera=false
  const step=width/count,q=g.detail(1),n=g.detail(2)
  for(const y of [.263,1.606])g.box(0,y,0,width,.069,.077,steel,K.panel)
  for(let j=0;j<=count;j++){
    const x=-width/2+step*j
    g.box(x,.221,0,.086,1.532,.095,ink,K.panel)
    q.box(x,1.692,0,.114,.092,.127,amber,K.enamel)
    if(j===count)break
    const f=q.at(x),l=n.at(x)
    for(let i=0;i<12;i++){
      const a=i*step/12,b=(i+1)*step/12
      f.box((a+b)*.5,.306,0,.022,1.306,.022,steel,K.panel)
      if(i%2===0){
        l.beam([a,.306,.022],[b+step/12,1.604,.022],.016,.013,alloy)
        l.beam([a,1.604,.022],[b+step/12,.306,.022],.016,.013,alloy)
      }
    }
    for(const y of [.57,1.28])f.box(step/2,y,0,step,.026,.026,steel,K.panel)
  }
}

// One enamel number board per bay. Draw digits with strips to avoid using
// up scarce slots in the shared street sign atlas.
function numberBoard(f:Build,index:number){
  f.bevel(0,0,0,.849,.535,.075,ink,K.panel,.039)
  f.bevel(0,.026,.031,.791,.484,.033,amber,K.enamel,.018)
  for(const x of [-.174,.174]){
    const digit=x<0?0:index
    for(let i=0;i<3;i++)if(digit===2||!digit&&i!==1)
      f.box(x,.069+i*.178,.061,.228,.044,.017,ink,K.enamel)
    if(!digit)for(const s of sides)f.box(x+s*.092,.112,.061,.044,.313,.017,ink,K.enamel)
    else if(digit===1)f.box(x+.092,.069,.061,.044,.4,.017,ink,K.enamel)
    else{
      f.box(x+.092,.291,.061,.044,.134,.017,ink,K.enamel)
      f.box(x-.092,.112,.061,.044,.134,.017,ink,K.enamel)
    }
  }
  for(const s of sides){
    f.box(s*.316,.042,-.051,.039,.466,.074,steel,K.panel)
    f.tube([s*.345,.254,.058],[s*.345,.254,.083],.02,.019,steel,6,K.panel)
  }
}
function impound(city:City){
  const g=city.g
  const slab=g.block(-132.22,.002,18.828,17.95,.043,4.79,0x8d8884,K.tileDark,'ground','road')
  slab.solid=false
  const d=g.detail(1),n=g.detail(2)
  d.flat(-132.22,.049,16.608,17.942,.108,amber,K.line)
  for(let i=0;i<52;i++){
    n.flat(-140.68+i*.331,.052,16.607,.081,.112,ink)
  }
  rail(g.at(-132.235,0,21.276),18.12,7)
  rail(g.at(-123.25,0,18.931,half),4.619,2)
  // A bumper-height line, parking end guards and wheel-guiding chevrons.
  for(const [index,[x,y,z,yaw]] of yardBays.entries()){
    numberBoard(d.at(x,1.012,21.167,PI),index+1)
    const f=d.at(x,y,z,yaw)
    for(const s of sides){
      f.flat(s*1.55,.006,0,.077,5.174,porcelain,K.line)
      f.flat(s*1.25,.007,-2.56,.613,.089,porcelain,K.line)
      const tip=f.at(s*.231,.01,2.474,-s*.75)
      tip.flat(0,0,0,.094,.635,amber,K.line)
    }
  }
  for(let i=0;i<4;i++){
    const x=-139.1+4.49*i
    d.bevel(x,.051,21.062,1.702,.132,.19,ink,K.rubber,.042)
    for(const s of sides)n.box(x+.588*s,.132,21.04,.292,.056,.152,amber,K.enamel)
  }
  // Inspection canopy carried by rear cantilevers, keeping the travel
  // envelope clear even for tall vehicles. Ribbed metal and task lighting.
  const bay=g.at(-127.64,0,19.05)
  for(const s of sides){
    const x=s*3.382
    bay.block(x,0,2.006,.185,4.122,.216,steel,K.panel,'prop','metal')
    bay.beam([x,3.052,1.966],[x,4.084,-.633],.108,.127,green,K.panel)
    bay.box(x,4.003,0,.167,.149,4.545,ink,K.panel)
    bay.detail(1).box(x,.668,2.01,.197,.433,.229,amber,K.enamel)
    for(let i=0;i<4;i++)bay.detail(2).box(x,.701+i*.102,1.884,.17,.054,.034,ink)
  }
  bay.block(0,4.129,0,8.405,.108,4.548,green,K.panel,'roof','metal')
  bay.box(0,4.08,-2.226,8.429,.174,.124,amber,K.enamel)
  for(let j=-14;j<=14;j++)bay.detail(1).box(.29*j,4.232,0,.046,.037,4.534,steel,K.panel)
  for(const s of sides){
    bay.box(s*1.641,4.048,.012,2.039,.094,.262,ink,K.panel)
    bay.box(s*1.641,4.023,.012,1.838,.033,.171,0xe5f8ff,K.lamp)
  }
  city.lamp(bay,0,3.95,0,.63)
  // Drain, numbered bay separators and spare tyres in the service pocket.
  for(let i=0;i<3;i++){
    const f=g.at(-140.55,.045,18.02+i*.942)
    for(let j=0;j<=i;j++){
      f.post(0,j*.236,0,.414,.226,0x27252d,14,K.rubber)
      f.detail(1).post(0,j*.236+.22,0,.236,.017,steel,14,K.panel)
      f.detail(2).post(0,j*.236+.231,0,.169,.008,ink,14,K.rubber)
    }
    f.disc(0,0,0,.407,.236*(i+1),'prop','metal')
  }
  d.flat(-139.81,.051,18.868,.289,3.9,ink)
  for(let i=0;i<34;i++)n.flat(-139.81,.054,17.003+i*.113,.282,.047,alloy)
  entrances.set(city,{open:0,wait:0,arms:[barrier(city,left,1),barrier(city,right,-1)]})
}

export function populateCare(city:City){
  shell(city,city.g.at(-106,0,-48.75,half),4.8,7.8,'clinic')
  shell(city,city.g.at(150.4,0,3.95,-half),5.1,6.2,'station')
  shell(city,city.g.at(-144.6,0,17.7,PI),6.6,5.4,'impound')
  impound(city)
}
