import {type Build,K} from './geometry'
import {PI,half,mix,type Pt} from './math'
import {type Model,truckBed} from './automobile-models'
import {type Car,alloy,bar,bulb,chrome,disk,graphite,ink,ivory,panel,ring,rubber,sides,steel} from './automobile-parts'

export function windowSeals(g:Build,c:Car,s:number,h:number,t:number,tip:number,n:number){
  const z=c.seat.z-.278,sill=c.seat.y+.615,w=c.W-.09
  for(const edge of [tip,c.rear]){
    const first=edge===tip
    const a:Pt=[s*t,h,edge],b:Pt=[s*(w-.013),sill,first?c.front:c.rear]
    g.tube([a[0]-s*.033,h,edge+.006],[b[0]-s*.033,sill,b[2]+.006],.016,.019,
      first?ink:rubber,6,K.rubber,false)
  }
  const rear=(u:number,v:number,d=0):Pt=>[s*(mix(w,t,v)+d),mix(sill,h,v),mix(z,c.rear,u)]
  bar(g,rear(0,.912,.007),rear(1,.912,.007),.015,.024,ink,K.rubber)
  for(let i=0;i<n;i++){
    const a=i/n,b=(i+1)/n
    g.quad(rear(a,.928,.004),rear(b,.928,.004),rear(b,.987,.004),rear(a,.987,.004),0x263746,K.darkGlass)
    if(n>1){
      const d=.025/n
      bar(g,rear(a+d,.017,.019),rear(b-d,.017,.019),.018,.013,ink,K.rubber)
      if(n>3){
        bar(g,rear(a,.731,.008),rear(b,.731,.008),.019,.029,graphite,K.car)
        bar(g,rear((a+b)*.5,.73,.008),rear((a+b)*.5,.962,.008),.021,.024,rubber,K.rubber)
        bar(g,rear(a+d,.019,-.082),rear(b-d,.019,-.082),.07,.067,c.hide,K.cloth)
        // Ceiling fittings face the passenger, held clear of the halo.
        const z0=mix(z,c.rear,(a+b)*.5)
        g.bevel(s*.69,h-.056,z0,.124,.029,.569,graphite,K.car,.012)
        g.box(s*.69,h-.059,z0,.081,.007,.447,ivory,bulb.running)
      }
    }
  }
}

export function coachExterior(g:Build,c:Car,h:number,tip:number){
  const {W,rear,B}=c
  const back=g.at(0,0,-B,PI)
  for(const s of sides){
    const f=g.at(s*(W-.013),.88,-2.602,s*half)
    panel(f,0,0,.009,.71,.274,.042,.029,graphite,K.car,2)
    panel(f,0,0,.016,.685,.243,.022,.021,ink,K.rubber,2)
    for(let i=-3;i<=3;i++)f.box(0,i*.029,.023,.623,.009,.012,steel,K.car)
    for(const z of [-2.816,-1.398,.134,1.354]){
      const beacon=g.at(s*(W-.021),.607,z,s*half)
      panel(beacon,0,0,.009,.093,.026,.023,.009,0xf1a339,K.car,2)
    }
    const x=(W-.231)*s
    back.bevel(x,.839,.029,.189,.374,.054,graphite,K.car,.024)
    for(let i=0;i<3;i++){
      panel(back,x,.916+i*.106,.062,.134,.061,.02,.014,ivory,i===2?bulb.stop:i===1?bulb.tail:bulb.running,2)
    }
    const trim=g.at(s*.827,h+.053,(tip+rear)*.5)
    trim.rod([0,.058,-1.911],[0,.058,1.912],.009,alloy,K.car,6)
    for(const z of [-1.431,0,1.431])trim.post(0,0,z,.017,.062,steel,6,K.car)
  }
  panel(back,0,1.021,.026,1.179,.304,.023,.022,c.trim,K.car)
  panel(back,0,1.021,.029,1.123,.277,.017,.021,ink,K.rubber)
  for(let i=-3;i<=3;i++)back.box(0,1.008+i*.035,.033,1.073,.017,.012,graphite,K.car)
  const sill=c.seat.y+.615,w=c.W-.09
  const door=g.at(-w,0,c.seat.z-.278-(c.seat.z-.278-rear)*.1,-half)
  for(const j of [-1,0,1]){
    const q=.412*j
    door.beam([q,.343,.079],[q,sill,.037],.016,.027,ink,K.rubber)
    door.beam([q,sill,.009],[q,h,-.019],.025,.032,ink,K.rubber)
  }
  door.bevel(0,.242,.069,.899,.067,.143,alloy,K.car,.019)
  for(const i of sides)panel(door,.16*i,.964,.098,.128,.041,.021,.013,ink,K.rubber,2)
  for(let i=0;i<3;i++)door.box(0,.293+i*.06,.089,.768,.014,.024,alloy,K.car)
  for(let j=-3;j<=3;j++)g.box(0,c.seat.y-.034,-.137+j*.645,.319,.016,.024,steel,K.car)
}

export function hatchDetails(g:Build,c:Car,id:'rally'|'suv',h:number){
  const {B,rear,trim}=c,sill=c.seat.y+.615
  const back=g.at(0,0,-B,PI)
  const w=c.W-.147
  const hatch=g.at(0,0,rear,PI)
  hatch.bevel(0,sill-.024,.034,w*1.93,.036,.053,ink,K.rubber,.015)
  hatch.bevel(0,h-.035,.021,w*1.932,.041,.061,trim,K.car,.016)
  panel(hatch,0,h-.022,.058,.472,.019,.013,.009,ivory,bulb.stop,2)
  // Fixed rear park position. The front pair uses the weather-driven sweep.
  disk(hatch,-.123,sill+.055,.026,.023,.028,ink,K.rubber,12)
  hatch.rod([-.123,sill+.055,.026],[.146,sill+.106,.044],.01,graphite,K.car)
  hatch.rod([-.081,sill+.103,.026],[.396,sill+.092,.027],.008,ink,K.rubber)
  hatch.rod([.113,sill+.105,.042],[.278,sill+.096,.026],.006,ink,K.rubber)
  if(id==='suv'){
    g.bevel(0,h+.036,rear-.069,w*2.056,.057,.162,c.tone,K.car,.023)
    panel(back,0,.88,.035,.293,.068,.024,.027,trim,K.car)
    panel(back,0,.87,.041,.215,.031,.024,.013,ink,K.rubber)
    for(const s of sides){
      const lip=back.at(s*(w-.031),.642,.011)
      lip.box(0,-.141,0,.009,.442,.027,graphite,K.rubber)
      const rail=g.at(-s*.764,.409,B+.033)
      rail.bevel(0,-.047,0,.175,.123,.041,graphite,K.car)
      for(let i=-1;i<=1;i++)rail.box(i*.044,-.016,.021,.011,.057,.005,alloy,K.car)
      // Cross-braced skids, with a taper beneath the bumper.
      const p=(t:number,y:number,z:number):Pt=>[s*t,y,z]
      back.quad(p(0,.257,.059),p(.544,.253,.059),p(.483,.212,-.067),p(0,.212,-.067),steel,K.car)
    }
  }else{
    g.tube([-.601,h+.061,-.746],[-.641,h+.187,-.805],.012,.006,graphite,6,K.car)
    g.post(.761,h-.064,-.607,.027,.081,ink,8,K.rubber)
    for(const s of sides)for(const x of [.128,.386]){
      const cage=g.at(s*x,.677,B+.081)
      ring(cage,0,0,.003,.103,.095,graphite,K.car,16,.002)
      for(let j=-1;j<=1;j++)cage.box(.047*j,-.081,.008,.005,.16,.006,steel,K.car)
    }
  }
}

export function freightTrim(g:Build,c:Car,tow:boolean){
  const {W,trim}=c,z=truckBed.z
  // Restrict all fittings to the edges of the usable cargo rectangle.
  for(const s of sides){
    const side=g.at(s*(W-.023),0,z,s*half)
    {
      const u=-s*.651
      panel(side,u,.503,.019,.871,.328,.061,.026,ink,K.rubber,2)
      panel(side,u,.503,.023,.841,.301,.008,.019,trim,K.car,2)
      panel(side,u,.589,.027,.228,.045,.009,.014,graphite,K.car,2)
      for(const k of sides)side.box(u+k*.326,.349,.03,.093,.032,.019,chrome,K.car)
    }
    for(let j=-2;j<=2;j++){
      const t=z+.521*j
      g.rod([s*(W-.063),.914,t-.043],[s*(W-.063),.914,t+.043],.011,chrome,K.car,6)
      if(!tow)for(const e of [-1,1]){
        const f=g.at(s*(W-.026),1.083,t+e*.102,s*half)
        f.bevel(0,-.128,.012,.021,.254,.02,alloy,K.car,.007)
        for(const h of [-.108,.108])disk(f,0,h,.027,.011,.007,chrome,K.car,6)
      }
    }
    if(!tow){
      for(let i=0;i<3;i++)side.box(0,1.026+.061*i,.012,2.739,.017,.012,alloy,K.car)
      for(const i of [-1,1]){
        const q=i*1.333
        side.bevel(q,1.017,.029,.103,.23,.033,trim,K.car,.008)
        side.rod([q-.018,1.062,.054],[q+.017,1.195,.054],.013,steel,K.car,6)
      }
    }
  }
  if(!tow){
    for(let j=-4;j<=4;j++)g.post(j*.157,1.346,.315,.012,.662,graphite,6,K.car)
    g.rod([-.837,1.654,.317],[.837,1.654,.317],.016,steel,K.car,6)
    return
  }
  const spool=g.at(0,1.849,-1.909)
  for(const s of sides){
    const pulley=spool.at(s*.156,0,0,s*half)
    disk(pulley,0,0,.017,.142,.026,trim,K.car,16)
    ring(pulley,0,0,.02,.117,.101,chrome,K.car,16)
    disk(pulley,0,0,.032,.058,.019,alloy,K.car,10)
    disk(pulley,0,0,.038,.032,.009,ink,K.rubber,6)
    bar(g,[s*.276,.974,-.448],[s*.138,1.7,-1.671],.07,.077,alloy,K.car)
    g.tube([s*.276,.974,-.448],[s*.192,1.402,-1.162],.066,.066,graphite,10,K.car)
    g.tube([s*.192,1.402,-1.162],[s*.138,1.7,-1.671],.034,.034,chrome,10,K.car)
    g.bevel(s*.408,1.979,-.186,.131,.109,.156,trim,K.car)
    disk(g.at(s*.483,2.015,-.186,s*half),0,0,.002,.033,.008,chrome,K.car,8)
  }
  for(let j=-5;j<=5;j++){
    const x=.023*j
    spool.tube([x,0,0],[x+.014,0,0],.121,.121,alloy,12,K.car,false)
  }
  // Follow the fairlead outboard of the cargo deck, then return to the
  // hitch anchor used by the dynamic tow line.
  const guide=g.at(0,.936,-2.677,PI)
  guide.bevel(0,-.097,0,.356,.096,.174,trim,K.car)
  guide.rod([-.134,0,0],[.134,0,0],.046,steel,K.car)
  g.rod([0,1.826,-1.985],[0,.969,-2.691],.018,ink,K.rubber)
  g.rod([0,.969,-2.691],[0,.478,-c.L+.078],.018,steel,K.car)
  const hook=g.at(0,.478,-c.L+.044,PI)
  ring(hook,0,0,.022,.062,.033,steel,K.car,12,-.012)
  disk(hook,0,0,.032,.027,.026,0xd59d48,K.car,8)
}

export function monsterTrim(g:Build,c:Car){
  const {W,B,trim,tone}=c
  const nose=g.at(0,0,B)
  for(const s of sides){
    const ladder=g.at(s*(W-.046),0,-.038,s*half)
    for(const y of [-.192,.192]){
      ladder.post(y,.772,-.047,.022,.504,trim,8,K.car)
      for(const h of [.811,1.24])ladder.rod([y,h,-.135],[y,h,.023],.019,steel,K.car,6)
    }
    for(let j=0;j<4;j++){
      const y=.864+j*.119
      for(let k=-2;k<=2;k++)ladder.box(k*.059,y,-.004,.019,.006,.099,graphite,K.rubber)
    }
    const guard=nose.at(s*.684,1.091,.067)
    guard.post(0,-.297,0,.039,.586,trim,10,K.car)
    for(const y of [-.264,.198]){
      guard.rod([0,y,0],[s*.329,y-.038,-.024],.027,alloy,K.car)
      guard.rod([s*.329,y-.038,-.024],[s*.432,y+.036,-.188],.027,alloy,K.car)
    }
    disk(guard,0,.03,.031,.105,.053,trim,K.car,16)
    disk(guard,0,.03,.039,.088,.012,ivory,bulb.running,16)
    g.rod([s*.796,1.469,-.848],[-s*.79,2.371,-.865],.024,trim,K.car)
    const pipe=g.at(s*.487,.782,-B-.06,PI)
    disk(pipe,0,0,.006,.081,.087,graphite,K.car,16)
    ring(pipe,0,0,.006,.081,.066,chrome,K.car,16,.009)
    disk(pipe,0,0,.014,.065,0,ink,K.rubber,16)
    for(const y of [1.584,1.63])g.box(s*(W-.14),y,-1.721,.149,.018,1.22,tone,K.car)
  }
  for(let i=-5;i<=5;i++)g.box(i*.144,1.46,-1.593,.071,.017,1.404,steel,K.car)
  nose.rod([-.68,.819,.069],[.68,.819,.069],.027,graphite,K.car)
  nose.rod([-.68,1.197,.069],[.68,1.197,.069],.027,graphite,K.car)
}
