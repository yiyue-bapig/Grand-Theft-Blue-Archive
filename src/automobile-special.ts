import {type Build,K} from './geometry'
import {PI,half,mix,vec,type Pt} from './math'
import {type Car,bar,bulb,cabin,chrome,disk,glass,graphite,ink,ivory,panel,ring,sides,steel,wiperArms} from './automobile-parts'
import {type Model,truckBed} from './automobile-models'
import {dozerBody,kartBody,monsterKit,rallyKit,superKit} from './automobile-action'
import {formedHull,roofPress} from './automobile-skin'
import {shapedEnds} from './automobile-fascia'
import {runningGear} from './automobile-running'
import {interiorFittings} from './automobile-cabin'
import {coachExterior,freightTrim,hatchDetails,monsterTrim,windowSeals} from './automobile-fittings'

export function lampsFor(c:Car,id?:Model){
  if(!id||id==='taxi')return
  if(id==='kart')return {x:.416,y:.257,z:c.L-.036,tail:.209}
  if(id==='monster')return {x:c.W-.319,y:1.441,z:c.L-.012,tail:1.352}
  if(id==='dozer')return {x:.576,y:2.209,z:.678,tail:.946}
  if(id==='supercar')return {x:c.W-.267,y:.496,z:c.L-.012,tail:.618}
  const low=id==='sports'
  return {x:c.W-.28,y:low?.514:id==='suv'?.769:.849,z:c.L-.012,tail:low?.612:id==='truck'||id==='tow'?.579:.734}
}
// Same handwheel, heated mirrors and two independently hinged doors as the
// original saloon. Keep the shift of the entire cab separate from wheelbase.
export function localCab(c:Car){
  const dz=c.seat.z-.02
  return {...c,seat:vec(c.seat.x,.23,.02),rear:c.rear-dz,front:.757,A:1.31,R:.314,arch:.369,B:2.088,L:2.17}
}
export function taxiMark(g:Build){
  g.bevel(0,1.477,-.503,.726,.047,.236,ink,K.rubber)
  g.bevel(0,1.518,-.503,.651,.158,.205,ivory,bulb.running,.044)
  for(const s of sides){
    const sign=g.at(0,1.6,-.503,s>0?0:PI)
    sign.sign(0,-.057,.105,.429,.114,'出租车',0x173e57,-1,'plate')
    for(const x of [-.254,.254])disk(sign,x,0,.105,.032,.012,0x278969,K.car,8)
  }
}
export function checker(g:Build,c:Car,s:number){
  const d=g.at(s*(c.W+.008),.551,.212,s*half)
  for(let i=0;i<12;i++)for(let j=0;j<2;j++){
    d.box((i-5.5)*.073,j*.048,.001,.073,.048,.004,(i+j)%2?ivory:c.trim,K.car)
  }
}

export function roofHeight(c:Car,id:Model){
  return id==='sports'?1.407:id==='bus'?2.237:id==='suv'?1.786:id==='rally'?1.644:
    id==='monster'?2.486:id==='supercar'?1.396:id==='kart'?.924:id==='dozer'?2.286:2.124
}
export function tipOf(c:Car,id:Model){
  return c.front-(roofHeight(c,id)-c.seat.y-.619)*c.screenSlope
}
function canopy(g:Build,fx:Build|undefined,c:Car,id:Model,far:boolean){
  const {W,front,rear,tone,trim}=c,h=roofHeight(c,id),tip=tipOf(c,id)
  const sport=id==='sports',bus=id==='bus'
  const sill=c.seat.y+.615,t=W-(sport||id==='supercar'?.17:.119)
  const pane=(a:Pt,b:Pt,d:Pt,e:Pt,k:number)=>{
    if(fx)fx.quad(a,b,d,e,ivory,k,[[-1,0],[1,0],[1,1],[-1,1]])
    else g.quad(a,b,d,e,0x364d62,K.darkGlass)
  }
  const bottom=(s:number):Pt=>[s*(W-.103),sill,front]
  const top=(s:number):Pt=>[s*t,h,tip]
  for(const s of sides){
    bar(g,bottom(s),top(s),.061,.066,tone,K.car)
    if(!sport){
      const z=c.seat.z-.278
      const p:Pt=[s*(W-.09),sill,z],q:Pt=[s*t,h,z]
      bar(g,p,q,.077,.081,ink)
      bar(g,q,[s*t,h,rear],.063,.056,trim,K.car)
      const n=bus?5:id==='suv'||id==='rally'?2:1
      if(!far)windowSeals(g,c,s,h,t,tip,n)
      for(let i=0;i<n;i++){
        const a=mix(z,rear,i/n),b=mix(z,rear,(i+1)/n)
        const v:Pt=[s*(W-.09),sill,b],u:Pt=[s*t,h,b]
        pane([s*(W-.09),sill,a],v,u,[s*t,h,a],glass.quarter)
        bar(g,v,u,i===n-1?.12:.069,i===n-1?.129:.071,i===n-1?tone:ink,K.car)
        bar(g,v,[s*(W-.09),sill,a],.047,.039,steel,K.car)
      }
      if(bus){
        if(far)g.box(s*(W-.042),1.161,-.778,.032,.088,4.741,trim,K.car)
        if(!far){
          g.rod([s*.316,2.038,-2.73],[s*.316,2.038,1.343],.017,steel)
          for(let j=0;j<5;j++){
            const z=1.069-j*.875
            g.rod([s*.316,2.041,z],[s*.316,1.914,z],.009,graphite)
            ring(g.at(s*.316,1.858,z),0,0,0,.061,.046,0xffbe52,K.car,12)
          }
        }
      }
    }
  }
  pane(bottom(-1),bottom(1),top(1),top(-1),glass.pane)
  bar(g,bottom(-1),bottom(1),.044,.028,ink)
  bar(g,top(-1),top(1),.061,.05,trim,K.car)
  if(!far){
    const mirror=g.at(0,1.358+c.seat.y-.23,tip-.041,PI)
    mirror.rod([0,h-mirror.y,-.052],[0,0,0],.01,ink)
    panel(mirror,0,0,.014,.193,.061,.03,.019,ink,0,3,true)
    panel(mirror,0,0,.015,.171,.044,.001,.015,0x85aec8,K.darkGlass)
    wiperArms(g,c,W-.103,h,()=>sill)
  }
  if(sport){
    for(const s of sides){
      const x=.402*s
      g.bevel(x,.791,-.836,.522,.175,.481,trim,K.car,.076)
      g.bevel(x,.895,-.749,.443,.182,.267,tone,K.car,.068)
      for(const k of sides)g.post(x+k*.171,.863,-.596,.027,.369,chrome,8,K.car)
      g.rod([x-.171,1.232,-.596],[x+.171,1.232,-.596],.028,chrome,K.car)
      g.bevel(s*.516,.783,-1.343,.297,.031,.393,ink,K.rubber)
      if(!far)for(let i=0;i<5;i++)g.box(s*.516,.814,-1.481+.068*i,.264,.012,.024,graphite)
    }
    return
  }
  roofPress(g,c,id,t,h,tip,far)
  if(id==='supercar'){
    const end=rear-.687
    pane([t,sill,end],[-t,sill,end],[-t,h,rear],[t,h,rear],glass.heated)
    for(const s of sides){
      g.tri([s*t,h,rear],[s*t,sill,end],[s*t,sill,rear],tone,K.car)
      bar(g,[s*t,h,rear],[s*t,sill,end],.107,.067,tone,K.car)
    }
    return
  }
  pane([t,sill,rear],[-t,sill,rear],[-t,h,rear],[t,h,rear],glass.heated)
  g.bevel(0,sill-.342,rear,2*t+.064,.346,.092,tone,K.car)
  if(id==='suv'||bus||id==='rally'){
    if(id!=='rally')for(const s of sides){
      g.rod([s*(t-.082),h+.133,rear+.12],[s*(t-.082),h+.133,tip-.086],.024,ink)
      for(const z of [rear+.126,tip-.086])g.post(s*(t-.082),h+.064,z,.026,.075,graphite,8,K.car)
    }
  }
  if(bus){
    if(!far)coachExterior(g,c,h,tip)
    g.bevel(0,h+.077,-.45,1.2,.162,1.736,ivory,K.car,.056)
    for(let i=0;i<5;i++)g.box(0,h+.239,-.946+.17*i,.879,.008,.068,graphite)
    for(const s of sides){
      const d=g.at(0,0,s>0?tip:rear,s>0?0:PI)
      d.bevel(0,h-.231,.038,1.13,.232,.079,ink,K.rubber,.021)
      d.sign(0,h-.207,.079,1.01,.178,'校内环线',0xffd565,-1,'plate')
      for(const x of [-.79,.79])d.box(x,h-.059,.037,.114,.043,.068,ivory,bulb.running)
    }
  }else if(id==='suv'){
    for(const z of [-1.24,.023])g.rod([-.794,h+.138,z],[.794,h+.138,z],.024,steel,K.car)
    for(const s of sides)g.bevel(s*(W-.024),.383,-.664,.057,.057,.811,trim,K.car)
  }
  if(!far&&(id==='suv'||id==='rally'))hatchDetails(g,c,id,h)
}
function deck(g:Build,c:Car,id:Model,far:boolean){
  const {W,tone,trim}=c,bed=truckBed
  g.bevel(0,.792,bed.z,W*2-.064,.092,2.934,trim,K.car)
  if(!far)for(let i=-7;i<=7;i++)g.box(i*.12,.884,bed.z,.077,.013,2.804,steel,K.car)
  if(!far)freightTrim(g,c,id==='tow')
  for(const s of sides){
    const x=s*(W-.061)
    g.bevel(x,.87,bed.z,.081,id==='truck'?.425:.111,2.927,tone,K.car,.021)
    if(id==='truck'){
      g.box(x,1.295,bed.z,.089,.037,2.914,trim,K.car)
      for(let i=0;i<5;i++){
        const z=bed.z+(i-2)*.682
        g.bevel(x+s*.041,.847,z,.028,.461,.067,steel,K.car,.01)
        g.box(x+s*.056,.917,z,.006,.106,.047,0xffc247,K.car)
      }
    }else{
      bar(g,[s*.409,.918,-.991],[s*.409,2.025,-.186],.076,.076,steel,K.car)
      bar(g,[s*.409,2.025,-.186],[s*.409,.915,.125],.107,.131,tone,K.car)
      g.rod([s*.409,2.013,-.186],[0,1.861,-1.856],.014,ink,K.rubber)
      for(let i=-3;i<=3;i++)g.box(x+s*.047,.874,bed.z+i*.352,.016,.104,.156,0xffd154,K.car)
    }
  }
  if(id==='truck'){
    for(const x of [-.861,.861])g.post(x,.873,.319,.045,1.178,trim,8,K.car)
    g.rod([-.861,2.051,.319],[.861,2.051,.319],.046,trim,K.car)
    if(far)g.box(0,.887,-2.613,1.844,.398,.067,tone,K.car)
  }else{
    g.bevel(0,.906,-.171,.785,.439,.789,trim,K.car)
    bar(g,[0,1.215,-.136],[0,1.842,-1.929],.238,.207,tone,K.car)
    g.tube([-.16,1.849,-1.909],[.16,1.849,-1.909],.118,.118,ink,12)
    if(far)g.rod([0,1.826,-1.985],[0,.478,-2.712],.021,graphite)
    for(const s of sides)g.box(s*.483,2.203,.742,.263,.14,.174,0xffbb31,bulb.running)
    g.bevel(0,2.182,.742,1.244,.056,.201,ink,K.rubber)
  }
}
export function tailgate(g:Build,c:Car){
  g.bevel(0,0,0,1.849,.416,.067,c.tone,K.car,.021)
  for(let i=-2;i<=2;i++)g.box(i*.35,.022,-.041,.05,.366,.022,steel,K.car)
  for(const s of sides)g.box(s*.694,.232,-.043,.261,.063,.017,0xffb737,K.car)
  g.box(0,.369,-.029,1.85,.038,.046,c.trim,K.car)
  const back=g.at(0,0,0,PI)
  for(const s of sides){
    back.rod([s*.572,.023,.052],[s*.804,.023,.052],.018,graphite,K.car,8)
    for(const x of [.58,.789])back.rod([s*x,.023,.052],[s*x,.089,.044],.014,chrome,K.car,6)
    back.bevel(s*.85,.248,.039,.087,.14,.024,c.trim,K.car,.009)
    back.rod([s*.836,.271,.061],[s*.861,.357,.057],.012,chrome,K.car,6)
  }
  panel(back,0,.265,.066,.247,.083,.024,.019,ink,K.rubber,3)
  panel(back,0,.271,.074,.195,.027,.014,.012,steel,K.car,2)
}
export function specialBody(g:Build,fx:Build|undefined,c:Car,id:Model){
  const far=!fx
  if(id==='kart')return kartBody(g,c,far)
  if(id==='dozer')return dozerBody(g,c,far)
  const cab=localCab(c)
  formedHull(g,c,id,cab,far)
  shapedEnds(g,c,id,far,lampsFor(c,id)!)
  canopy(g,fx,c,id,far)
  if(id==='truck'||id==='tow')deck(g,c,id,far)
  if(id==='monster')monsterKit(g,c,far)
  if(id==='supercar')superKit(g,c,far)
  if(id==='rally')rallyKit(g,c,far,roofHeight(c,id))
  if(!far){
    const rows=id==='bus'?[-1.02,-2.06,-3.1,-4.14]:id==='suv'?[-.944-c.seat.z+.02]:id==='rally'?[-.837-c.seat.z+.02]:[]
    const interior=g.at(0,c.seat.y-.23,c.seat.z-.02)
    cabin(interior,cab,rows)
    interiorFittings(interior,cab,id)
    runningGear(g,c,id)
    if(id==='monster')monsterTrim(g,c)
  }
}
