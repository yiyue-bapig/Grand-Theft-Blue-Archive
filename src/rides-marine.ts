import {Group} from 'three'
import type {City} from './city'
import {Build,K} from './geometry'
import {sides} from './craft'
import {abs,cos,mix,PI,sin,smooth,TAU,vec,type Pt,type XZ} from './math'
import {contour,curve,shell,skin,sweep,turn} from './rides-forms'
import {levels,part,type RideRig} from './rides-models'
import type {RideAction} from './rides-motion'

type Coat=[number,number]
const blue=0x1165a4,sky=0x32acdc,navy=0x183758,ink=0x202939,red=0xec6145,steel=0xa4bbc7
const cream=0xfff3d6,cedar=0xb36032,teak=0x81442c,pine=0xd89854,gold=0xeeb964
const dark:Coat=[ink,K.rubber],pearl:Coat=[0xfff8e6,K.car],sea:Coat=[blue,K.car]
const copper:Coat=[gold,K.gold],wood:Coat=[teak,K.wood],redwood:Coat=[cedar,K.wood]

function jetHull(g:Build,far=false){
  // Longitudinal stations hold the chine, moulded bumper and footwell
  // at a consistent height on both sides of the scalloped bow.
  const stations:Pt[]=[[-1.34,.233,.127],[-1.28,.398,.158],[-1.062,.461,.178],
    [-.74,.479,.185],[-.283,.486,.199],[.063,.493,.208],[.361,.508,.25],
    [.652,.502,.319],[.926,.455,.39],[1.148,.332,.465],[1.287,.199,.503],
    [1.365,.084,.524],[1.389,.008,.531]]
  const line=far?stations.filter((_,i)=>i%2===0):curve(stations,25)
  const cross:XZ[]=[[0,0],[.33,.102],[.338,.155],[.592,.198],[.829,.359],[.939,.57],
    [.983,.714],[.994,.728],[1,.805],[.982,.821],[.963,.893],[.861,.989],[.773,.981],[.726,.93],[0,.93]]
  const surface:Coat[]=[[navy,K.car],dark,[0x21496e,K.car],sea,sea,[0x226899,K.car],pearl,dark,dark,
    [red,K.car],pearl,[sky,K.car],dark,dark]
  for(const s of sides){
    const point=([z,w,h]:Pt,[u,k]:XZ):Pt=>{
      const y=mix(-.283+.379*smooth(.438,1.4,z),h,k)
      return [s*w*u,y,z-.339*(1-k)*smooth(.591,1.4,z)]
    }
    const rings=cross.map(c=>line.map(st=>point(st,c)))
    skin(g,rings,surface,false)
    // Close the transom in its own plane. The nose tapers to a small,
    // visible lip with a stern-coloured rubber edge.
    for(const i of [0,line.length-1]){
      const center=point(line[i],[.19,.527])
      for(let j=0;j<rings.length-1;j++)g.tri(center,rings[j][i],rings[j+1][i],i?blue:navy,K.car)
      g.tri(center,rings.at(-1)![i],rings[0][i],navy,K.car)
    }
    if(!far){
      sweep(g,line.slice(1,-1).map(st=>point(st,[.995,.765])),.012,0x253344,K.rubber,5)
      const rail=line.slice(6,-3)
      skin(g,[.327,.398].map((v,j)=>rail.map(st=>point(st,[.789+j*.074,v]))),[[sky,K.car]],false)
    }
    // Foam running boards flanked by a curled lip meet the rider's soles.
    const platform=g.at(.303*s,0,-.319)
    platform.bevel(0,.158,0,.198,.084,1.053,navy,K.car,.021)
    platform.bevel(0,.227,0,.184,.022,1.009,ink,K.rubber,.011)
    if(far)continue
    for(let k=0;k<11;k++){
      const z=k*.086-.436
      platform.beam([-.079*s,.25,z+.022],[.077*s,.25,z-.012],.028,.011,0x3e4a55,K.rubber)
    }
    sweep(g,curve([[.399*s,.233,-.942],[.406*s,.246,-.715],[.411*s,.269,-.219],[.416*s,.283,.122],
      [.41*s,.333,.306],[.377*s,.407,.539]],11),.021,0xe94730,K.car,7,.029)
    // This clear length matches the palm target during a water boarding.
    const hand=g.at(.407*s,.398,-.214)
    hand.tube([0,0,-.081],[0,0,.081],.018,.018,ink,10,K.rubber)
    for(const end of sides){
      sweep(hand,curve([[0,0,.075*end],[0,-.004,.112*end],[.002*s,-.031,.139*end],
        [.003*s,-.129,.152*end]],6),.015,steel,K.car,6)
      hand.tube([0,0,.069*end],[0,0,.076*end],.019,.019,sky,9,K.car,false)
    }
    const anchor=g.at(.248*s,.189,-1.079)
    anchor.bevel(0,-.035,0,.208,.041,.303,ink,K.rubber,.011)
    for(let i=0;i<5;i++)anchor.bevel(0,.005,-.112+.055*i,.173,.008,.029,0x36455a,K.rubber,.003)
  }
  shell(g,[[0,.159,-.27,.439,1.395,.58],[0,.241,-.229,.488,1.419,.514],
    [0,.372,-.249,.446,1.281,.478],[0,.441,-.261,.369,1.224,.47],[0,.46,-.247,.336,1.18,.513]],
    [sea,pearl,[sky,K.car],dark],far?12:24)
  // Sculpted two-tone saddle and raised rear bolsters. Keep the dip below
  // the pelvis clear of the cowl even with the handlebars at full lock.
  const seat:Pt[]=[[-.867,.02,.518],[-.817,.156,.548],[-.718,.184,.575],[-.56,.181,.576],
    [-.4,.151,.559],[-.178,.137,.558],[.053,.139,.573],[.186,.124,.632],[.27,.05,.64]]
  const rings=(far?seat:curve(seat,14)).map(([z,w,y])=>
    [[-1,.455],[-.979,y-.061],[-.904,y-.038],[-.868,y-.03],[-.743,y-.013],[-.483,y-.003],
      [0,y],[.483,y-.003],[.743,y-.013],[.868,y-.03],[.904,y-.038],[.979,y-.061],[1,.455]].map(([u,h]):Pt=>[u*w,h,z]))
  skin(g,rings,(_,j)=>j===2||j===9?[0x9edbdb,K.cloth]:j<4||j>7?[0x153252,K.rubber]:dark,false)
  for(const r of [rings[0],rings.at(-1)!])for(let j=1;j<r.length-1;j++)g.tri(r[0],r[j],r[j+1],ink,K.rubber)
  shell(g,[[0,.233,.58,.697,1.09,.59,.092],[0,.323,.63,.824,1.243,.613,.113],
    [0,.407,.646,.847,1.169,.625,.134],[0,.486,.67,.817,1.113,.63,.049],
    [0,.513,.67,.803,1.101,.694,.031],[0,.585,.617,.743,.964,.669,-.071],
    [0,.706,.485,.591,.679,.641,-.215],[0,.775,.426,.417,.513,.619,-.126],
    [0,.79,.42,.246,.352,.728,-.143]], [dark,sea,pearl,[red,K.car],sea,[sky,K.car],sea,dark],far?12:26)
  if(far){
    g.rod([-.321,.887,.227],[.321,.887,.227],.029,ink,K.rubber)
    g.rod([0,.704,.39],[0,.847,.333],.062,navy,K.car)
    g.tube([0,-.021,-1.291],[0,-.021,-1.399],.089,.074,ink,9,K.car)
    return
  }
  for(const s of sides){
    // Cut-in cooling channels rise into the fairing behind the lights.
    const channel=curve([[.247*s,.72,.414],[.322*s,.641,.63],[.36*s,.585,.773],
      [.341*s,.547,.907],[.283*s,.53,1.041],[.211*s,.522,1.11]],9)
    sweep(g,channel,t=>.014+.02*sin(PI*t),navy,K.rubber,7,t=>.009+.024*sin(PI*t),false,[0,1,0])
    for(let i=2;i<6;i++){
      const [x,y,z]=channel[i]
      g.rod([x-.013*s,y+.032,z],[x+.036*s,y+.004,z+.011],.006,0x91b8c5,K.car,4)
    }
    const light=g.at(.206*s,.468,1.122,.51*s)
    light.oval(0,0,0,.151,.047,.066,navy,K.rubber,12,5)
    light.oval(0,.002,.018,.13,.032,.063,0xd8ecf1,K.lamp,12,5)
    light.oval(.069*s,.003,.055,.029,.017,.019,gold,K.lamp,7,4)
    const rail=curve([[s*.15,.419,-.451],[s*.21,.461,-.638],[s*.225,.487,-.811],
      [s*.171,.484,-.911],[s*.118,.446,-.904],[s*.094,.394,-.838]],9)
    sweep(g,rail,.022,navy,K.rubber,7)
    g.rod([s*.141,.264,-.986],[s*.152,.418,-.831],.022,blue,K.car)
  }
  g.bevel(0,.104,-1.015,.24,.109,.166,blue,K.car,.023)
  g.bevel(0,.204,-1.015,.173,.026,.117,navy,K.car,.012)
  g.bevel(0,.226,-1.016,.102,.017,.082,steel,K.car,.007)
  g.post(0,.563,1.026,.067,.012,navy,12,K.car)
  g.post(0,.575,1.026,.053,.008,red,12,K.car)
  g.tube([0,-.038,-1.289],[0,-.038,-1.356],.149,.146,0x4a5e72,18,K.car)
  g.tube([0,-.038,-1.353],[0,-.038,-1.358],.13,.127,ink,18,K.rubber)
}

function jets(g:Build){
  turn(g,'z',[0,0,0],[[.054,.109],[-.049,.107],[-.103,.089],[-.107,.081],[-.099,.071],[.054,.085]],
    [[0x566779,K.car],sea,pearl,dark,dark,dark],18,true)
  for(const s of sides){
    g.beam([s*.095,.059,.057],[s*.087,.079,-.073],.025,.024,steel,K.car)
    g.tube([s*.089,0,-.025],[s*.115,0,-.025],.023,.021,copper[0],8,K.gold)
  }
}
function jetBar(g:Build){
  for(const s of sides){
    sweep(g,curve([[0,.813,.359],[s*.126,.814,.347],[s*.193,.877,.282],
      [s*.233,.893,.258],[s*.332,.893,.215]],9),.017,steel,K.car,7)
    const a=g.at(.223*s,.893,.262,s*.407)
    a.tube([-.014*s,0,0],[.123*s,0,0],.025,.024,ink,12,K.rubber)
    for(const t of [0,.019,.042,.065,.088,.113])a.rod([t*s,0,0],[(t+.006)*s,0,0],.026,t===.113?sky:0x39475a,K.rubber,8)
    a.bevel(-.013*s,-.023,0,.04,.059,.061,blue,K.car,.006)
    a.rod([-.019*s,0,.035],[.086*s,-.016,.046],.005,red,K.car,6)
    a.oval(-.023*s,.014,-.03,.009,.009,.008,s>0?gold:red,K.lamp,6,3)
  }
  g.tube([0,.696,.39],[0,.827,.348],.054,.039,navy,12,K.car)
  shell(g,[[0,.786,.35,.262,.151,.5],[0,.852,.351,.266,.143,.42,.36],
    [0,.875,.347,.251,.129,.42,.37],[0,.88,.346,.228,.119,.43,.37]],
    [dark,[sky,K.car],dark],16)
  g.bevel(0,.872,.343,.102,.008,.018,sky,K.lamp,.003)
  for(let i=0;i<11;i++){
    const x=(i-5)*.017
    const z=.336+.028*cos(x*22)
    g.bevel(x,.883+(z-.346)*.37,z,.009,.004,.012,i>8?red:cream,K.lamp,.002)
  }
}

export function jet(city:City,a:RideAction):RideRig{
  const root=new Group()
  root.name=a.spec.name
  part(city,root,'喷泵船身',[0,0,0],jetHull)
  const bar=part(city,root,'分流把手',[0,0,.35],g=>jetBar(g.at(0,0,-.35)))
  const nozzle=part(city,root,'导流喷嘴',[0,-.038,-1.332],jets)
  const gauge=part(city,bar,'航速光标',[0,.867,-.048],g=>{
    g.tri([-.003,0,0],[.003,0,0],[0,0,.058],0xff7242,K.lamp)
    g.post(0,-.004,0,.007,.009,0x91d0ef,8,K.car)
  })
  return {root:levels(city,root,72,g=>jetHull(g,true)),seat:vec(0,.323,-.115),pose(steer,_spin,_phase,_active,_time,speed){
    bar.rotation.y=steer*.27
    nozzle.rotation.y=-steer*.436
    nozzle.rotation.x=a.boosting?.048:0
    gauge.rotation.set(-.355,1.124-2.248*Math.min(1,abs(speed)/22),0,'XYZ')
  }}
}

// A small clinker-built rowboat. Both skins, the strakes, ribs and
// gunwales are built directly from the same smooth sheer-line samples.
const ribs:Pt[]=[[-1.471,.045,.406],[-1.402,.251,.365],[-1.211,.446,.306],
  [-.79,.554,.281],[-.242,.591,.264],[.111,.597,.258],[.54,.557,.282],
  [.883,.485,.313],[1.188,.319,.37],[1.429,.11,.431],[1.512,.022,.456]]
function plank([z,w,h]:Pt,s:number,t:number,gap=0):Pt{
  const a=1-t
  const bottom=-.174+.074*smooth(.81,1.43,abs(z))
  const width=w*(1-.137*a-.198*a*a-.103*a**6)
  return [s*(width+gap),mix(bottom,h,t),z*(1-.076*a)]
}
function rowboat(g:Build,far=false){
  const stations=far?ribs:curve(ribs,23)
  const heights=far?[0,.323,.559,.921,1]:[0,.122,.325,.356,.535,.557,.721,.745,.874,.936,.975,1]
  const coats:Coat[]=far?[wood,redwood,redwood,sea]:
    [wood,redwood,wood,[0xc47e4e,K.wood],wood,redwood,wood,[0xe2a062,K.wood],sea,copper,wood]
  for(const s of sides){
    const line=(t:number,d=0)=>stations.map(st=>plank(st,s,t,d))
    skin(g,heights.map(t=>line(t)),coats,false)
    skin(g,[line(1),line(1,-.042),line(.858,-.05),line(.613,-.053),line(.364,-.054)],
      [[pine,K.wood],wood,redwood,[0xbb7045,K.wood]],false)
    for(const st of [stations[0],stations.at(-1)!]){
      // Seal the narrow cut-water instead of leaving a gap below the bow.
      const a=plank(st,s,0),b=plank(st,s,1)
      g.quad(a,b,[0,b[1],b[2]],[0,a[1],a[2]],teak,K.wood)
    }
    if(far)continue
    sweep(g,line(.994,-.011),.024,teak,K.wood,6,.031,false,[0,1,0])
    sweep(g,line(.948,.003),.006,gold,K.gold,4)
    for(let i=4;i<stations.length-3;i+=3){
      const points=[.423,.559,.741,.979].map(t=>plank(stations[i],s,t,-.059))
      sweep(g,points,.019,0x683927,K.wood,6,.026,false,[0,0,1])
    }
    // Bearing yoke. The oar rotates about the exact centre at y=.408.
    const mount=g.at(.576*s,.252,.122)
    mount.bevel(0,0,0,.074,.033,.163,teak,K.wood,.012)
    mount.post(0,.031,0,.027,.086,gold,9,K.gold,.017)
    mount.tube([0,.154,-.047],[0,.154,.047],.024,.024,gold,10,K.gold)
    for(const t of sides){
      mount.rod([0,.107,0],[0,.126,.039*t],.009,gold,K.gold)
      mount.rod([0,.126,.039*t],[0,.188,.042*t],.009,gold,K.gold)
      mount.oval(0,.19,.041*t,.013,.013,.013,0xffd58f,K.gold,6,3)
    }
    for(const z of [-.777,.668])g.bevel(s*.393,.161,z,.072,.106,.17,teak,K.wood,.011)
  }
  skin(g,sides.map(s=>stations.map(st=>plank(st,s,0))),[wood],false)
  const span=stations.filter(([z])=>abs(z)<1.39)
  skin(g,sides.map(s=>span.map(([z,w]):Pt=>[s*w*.79,.032,z*.966])),[wood],false)
  for(const [z,w] of [[-.987,.912],[-.271,1.064],[.673,1.021]]){
    const seat=g.at(0,0,z)
    seat.bevel(0,.246,0,w,.061,.321,pine,K.wood,.019)
    if(far)continue
    for(const s of sides){
      seat.bevel(0,.306,.079*s,w-.008,.009,.154,s===1?0xdf995a:0xd79156,K.wood,.004)
      seat.bevel(0,.237,.133*s,w*.94,.059,.026,teak,K.wood,.009)
      seat.bevel((w*.5-.06)*s,.176,0,.043,.083,.295,teak,K.wood,.013)
      for(const d of sides)seat.post((w*.5-.064)*s,.315,.097*d,.011,.003,gold,8,K.gold)
    }
  }
  if(far){
    for(const s of sides)g.rod([.218*s,.563,.103],[1.463*s,.015,.181],.028,pine,K.wood,4)
    return
  }
  for(let j=-3;j<=3;j++){
    const band=(u:number)=>span.map(([z,w]):Pt=>[u*w*.778,.04,z*.961])
    skin(g,[band((j-.474)/3.5),band((j+.474)/3.5)],[[j%2?0xe4a463:0xd59352,K.wood]],false)
  }
  for(const [z,w] of [[-.467,.788],[.115,.909],[.936,.65]])g.bevel(0,.034,z,w,.038,.094,teak,K.wood,.014)
  for(const s of sides){
    const end=s<0?stations.slice(0,4):stations.slice(-5)
    const rim=(u:number)=>end.map(([z,w,h]):Pt=>[u*w*.96,h+.004+.014*(1-u*u),z])
    const bands=Array.from({length:7},(_,j)=>rim((j-3)/3))
    skin(g,bands,i=>i%2?redwood:[0xc77946,K.wood],false)
    sweep(g,s<0?bands.map(r=>r[r.length-1]):bands.map(r=>r[0]),.014,teak,K.wood,5)
  }
  const keel=curve([[0,.042,1.32],[0,.18,1.422],[0,.4,1.511],[0,.496,1.51],[0,.524,1.466],[0,.503,1.428]],10)
  sweep(g,keel,.036,cedar,K.wood,7,t=>.051-.03*t)
  for(const s of sides)sweep(g,keel.map(([,y,z]):Pt=>[s*.035,y,z]),.005,gold,K.gold,4)
  // Loosely coiled line on the bow thwart, tucked under the cleat.
  const rope=Array.from({length:53},(_,j):Pt=>{
    const a=TAU*j/12,d=.019+.002*j
    return [-.228+d*cos(a),.326+.004*sin(a*2),.668+d*sin(a)]
  })
  rope.push([-.278,.335,.813],[-.233,.302,.926],[-.174,.375,1.151],[-.049,.42,1.211])
  sweep(g,rope,.008,cream,K.cloth,5)
  g.post(0,.361,1.224,.026,.051,gold,9,K.gold)
  g.tube([-.077,.411,1.224],[.077,.411,1.224],.018,.018,gold,9,K.gold)
  // A single cushion on the bow seat leaves the passenger slot free.
  const pad=g.at(.181,.314,.662,.092)
  shell(pad,[[0,0,0,.281,.197,.44],[0,.025,0,.306,.228,.49],[0,.047,0,.295,.224,.52],
    [0,.062,0,.258,.164,.55]],[[navy,K.cloth],[sky,K.cloth],[blue,K.cloth]],16)
  sweep(pad,contour([0,.026,0,.304,.229,.49],16),.004,cream,K.cloth,4,.004,true,[0,1,0])
}

function oar(g:Build,s:number){
  const point=(t:number,f=0,z=0):Pt=>[s*t,-.63536*t+f,z]
  g.tube(point(-.434),point(.731),.017,.023,0xc98546,10,K.wood)
  g.tube(point(-.43),point(-.287),.026,.024,teak,10,K.wood)
  for(const t of [-.426,-.402,-.313,-.288])g.tube(point(t),point(t+.008),.027,.027,gold,9,K.gold,false)
  g.tube(point(-.051),point(.056),.029,.029,navy,12,K.rubber)
  for(const t of [-.059,.055,.57])g.tube(point(t),point(t+.014),.03,t>.5?.023:.03,gold,9,K.gold,false)
  // Feathered blade with a central ridge and contrasting painted tip.
  const profile:XZ[]=[[-1,0],[-.884,.008],[0,.022],[.884,.008],[1,0],[.883,-.009],[0,-.019],[-.883,-.009]]
  const blade=[[.54,.019],[.62,.029],[.72,.072],[.806,.098],[.873,.098],[.894,.097],[.933,.09],[.958,.066],[.968,.007]]
  const rings=blade.map(([t,w],i)=>profile.map(([u,f])=>point(t,f*(1-i/13),w*u)))
  skin(g,rings,(i,j)=>i===4?copper:i>4?sea:j===2||j===5?redwood:[pine,K.wood])
  for(const row of [rings[0],rings.at(-1)!])for(let j=1;j<row.length-1;j++)g.tri(row[0],row[j],row[j+1],teak,K.wood)
}
export function dinghy(city:City,a:RideAction):RideRig{
  const root=new Group()
  root.name=a.spec.name
  part(city,root,'舷板与横座',[0,0,0],rowboat)
  const oars=sides.map(s=>part(city,root,'船桨',[s*.576,.408,.122],g=>oar(g,s)))
  return {root:levels(city,root,73,g=>rowboat(g,true)),seat:vec(0,.054,-.271),pose(steer){
    for(let i=0;i<2;i++){
      const s=sides[i]
      oars[i].rotation.set(0,a.oarTurn(s,steer),a.oarRoll(s),'YXZ')
    }
  }}
}
