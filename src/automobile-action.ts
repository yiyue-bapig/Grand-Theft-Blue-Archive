import {type Build,K} from './geometry'
import {PI,half,TAU,cos,sin,type Pt} from './math'
import {type Car,alloy,bar,bulb,chrome,disk,graphite,ink,ivory,lily,pad,panel,ring,rubber,sides,steel,tyre} from './automobile-parts'
import {type Model} from './automobile-models'
import {markTrim} from './vehicle-wear'
import {hubCap,runningGear,wheel} from './automobile-running'
import {bucket,kartNose,kartPod,kartMotor,operatorDeck,liftDetail} from './automobile-machinery'
import {compact} from './build-mode'

// A recessed engine bay stays on the chassis after the lid separates.
export function motorBay(g:Build,c:Car,far:boolean,lip:number){
  const length=c.B-c.front,z=(c.front+c.B)*.5
  g.box(0,lip-.214,z,2*c.W-.302,.032,length,ink,K.rubber)
  if(far)return
  g.bevel(0,lip-.186,z-.064,.665,.14,length*.56,graphite,K.car)
  for(let i=-3;i<=3;i++)g.box(i*.074,lip-.051,z-.064,.032,.022,length*.452,i?steel:c.trim,K.car)
  for(const s of sides){
    g.bevel(s*(c.W-.194),lip-.197,z,.168,.131,length-.092,rubber,K.rubber)
    g.rod([s*.229,lip-.126,z+.117],[s*(c.W-.19),lip-.1,z-.083],.023,chrome,K.car)
    g.post(s*(c.W-.178),lip-.081,z-.091,.064,.053,steel,8,K.car)
  }
}

// A second shared assembly is generated only after a bonnet actually comes
// off. It is absent from intact traffic, including reflections and shadows.
export function exposedMotor(g:Build,c:Car,id?:Model){
  if(id==='dozer'){
    const d=g.at(0,1.268,-1.47)
    d.bevel(0,0,0,1.24,.029,.727,graphite,K.car)
    for(let i=-6;i<=6;i++)d.box(i*.082,.024,0,.037,.013,.604,steel,K.car)
    for(const s of sides)d.rod([-.582,.045,s*.217],[.582,.045,s*.217],.016,ink,K.rubber)
    return
  }
  const lip=c.mini?.713:!id||id==='taxi'?.708:
    c.seat.y+.606-(id==='sports'||id==='supercar'?.226:id==='bus'?.042:.105)
  const l=c.B-c.front
  const a=g.at(0,lip,(c.front+c.B)*.5)
  // Finned alloy cover, cast manifolds, coolant lines and lower radiator.
  a.bevel(0,-.035,-.064,.369,.037,l*.384,rubber,K.rubber)
  for(let j=-3;j<=3;j++)a.box(j*.043,-.003,-.064,.017,.011,l*.281,alloy,K.car)
  a.bevel(0,-.159,.34*l,c.W*1.25,.108,.082,graphite,K.car,.018)
  for(let j=-8;j<=8;j++)a.box(j*.061,-.056,.34*l,.019,.008,.071,alloy,K.car)
  for(const s of sides){
    const x=s*(c.W-.288)
    a.bevel(x,-.151,-.112*l,.183,.106,.292*l,ink,K.rubber,.021)
    a.post(x,-.052,-.163*l,.052,.031,steel,12,K.car)
    a.post(x,-.021,-.163*l,.043,.013,s>0?0x4f88c1:0xdd9542,10,K.car)
    a.rod([x,-.086,-.057*l],[x,-.039,.183*l],.021,ink,K.rubber)
    a.rod([x,-.039,.183*l],[x*.78,-.058,.303*l],.02,ink,K.rubber)
    for(let k=0;k<4;k++){
      const z=(k-2)*.086*l
      const p:Pt=[s*.348,-.011,z]
      a.tube([s*.266,-.049,z+.011],p,.028,.027,chrome,8,K.car,false)
      a.tube(p,[s*.391,-.082,z-.018],.027,.024,alloy,8,K.car,false)
    }
    a.rod([s*.471,-.117,-.261*l],[s*.417,-.069,.269*l],.028,graphite,K.car,7)
  }
}
export function actionWheel(g:Build,c:Car,id?:Model){
  if(id!=='monster'&&id!=='dozer'&&id!=='kart'){wheel(g,c,id);return}
  const d=g.at(0,0,0,half),r=c.R,w=c.tread*.5,roller=id==='dozer',slick=id==='kart'
  const col=roller?0xb4833c:steel
  d.tube([0,0,-w],[0,0,w],r*(slick?1:.926),r*(slick?1:.926),roller?graphite:tyre,28,K.rubber,!slick)
  if(slick){
    disk(d,0,0,-w,r,0,ink,K.rubber,28)
    disk(d,0,0,w-.034,r*.789,0,graphite,K.car,24)
    ring(d,0,0,w,r,r*.59,tyre,K.rubber,28)
    disk(d,0,0,w-.028,r*.421,0,alloy,K.car,16)
  }
  ring(d,0,0,w+.003,.907*r,.778*r,rubber,K.rubber,28)
  const hub=roller?.774:slick?.591:.556
  if(!slick)disk(d,0,0,w+.004,hub*r,.019,ink,K.rubber,24)
  ring(d,0,0,w+.006,hub*r,(hub-.106)*r,col,K.car,24)
  disk(d,0,0,w+.014,r*.218,.013,col,K.car,12)
  for(let i=0;i<8;i++){
    const a=TAU*i/8
    const p=(u:number,h:number,z:number):Pt=>[r*h*cos(a+u),r*h*sin(a+u),w+z]
    d.quad(p(-.24,.194,.009),p(-.119,hub-.038,.005),p(.119,hub-.038,.005),p(.24,.194,.009),col,K.car)
    disk(d,...p(0,.155,.016),r*.036,.004,chrome,K.car,6)
  }
  hubCap(d,c,id,hub)
  if(slick)return
  // Chevron lugs span the tread. Crawler sprockets use straight shoes.
  const n=roller?15:19
  for(let i=0;i<n;i++)for(const s of sides){
    const a=TAU*i/n
    const pt=(x:number,u:number,h:number):Pt=>{
      const ang=a+u+(roller?0:x*.159)
      return [cos(ang)*h*r,sin(ang)*h*r,x*w*s]
    }
    const t=roller?.183:.087,color=roller?steel:rubber
    d.quad(pt(0,-t,1),pt(1,-t,1),pt(1,t,1),pt(0,t,1),color,K.rubber)
    d.quad(pt(1,-t,1),pt(1,-t,.893),pt(1,t,.893),pt(1,t,1),graphite,K.rubber)
    for(const v of sides)d.quad(pt(0,t*v,.921),pt(0,t*v,1),pt(1,t*v,1),pt(1,t*v,.921),tyre,K.rubber)
  }
}

export function rallyKit(g:Build,c:Car,far:boolean,h:number){
  const {W,B,tone,trim}=c
  g.bevel(0,h+.061,-.32,.53,.116,.481,tone,K.car,.042)
  g.bevel(0,h+.087,-.077,.419,.058,.017,ink,K.rubber,.012)
  const lights=g.at(0,.677,B+.023)
  lights.bevel(0,-.159,0,1.135,.093,.095,ink,K.rubber)
  for(const s of sides){
    for(const x of [.128,.386]){
      disk(lights,s*x,0,.05,.126,.115,ink,K.rubber,16)
      disk(lights,s*x,0,.055,.103,.017,ivory,bulb.head,16)
      ring(lights,s*x,0,.058,.118,.103,chrome,K.car,16)
    }
    g.bevel(s*.624,h-.032,c.rear+.073,.065,.121,.172,tone,K.car)
    for(const z of [-c.A,c.A])g.box(s*c.track,.092,z-c.arch-.029,.251,.32,.034,0xb23033,K.rubber)
    if(!far){
      g.rod([s*.731,.507,-1.534],[-s*.731,1.529,-1.286],.023,trim,K.car)
      const u=g.at(s*(W-.012),.497,-.642,s*half)
      for(let i=-1;i<=1;i++){
        const a=i*.081
        u.quad([a-.127,-.168,0],[a-.084,-.168,0],[a+.127,.338,0],[a+.084,.338,0],trim,K.car)
      }
    }
  }
  g.bevel(0,h+.073,c.rear+.054,1.66,.064,.224,tone,K.car)
}
export function monsterKit(g:Build,c:Car,far:boolean){
  const {W,B,trim,tone,rear}=c
  const center=(rear-B)*.5
  g.bevel(0,1.377,center,W*2-.224,.083,rear+B,graphite,K.car)
  g.box(0,1.449,-B+.059,W*2-.222,.242,.098,trim,K.car)
  for(const s of sides){
    g.bevel(s*(W-.137),1.415,center,.121,.298,rear+B,trim,K.car)
    g.rod([s*.803,1.433,-2.18],[s*.803,2.417,-.82],.053,tone,K.car)
    g.post(s*.803,1.439,-.823,.052,.989,tone,8,K.car)
    g.rod([s*.833,1.033,2.31],[s*.833,1.591,2.391],.045,steel,K.car)
    if(!far){
      for(let i=0;i<4;i++)g.box(s*(W-.053),.834+i*.119,-.038,.133,.028,.456,steel,K.car)
      for(const z of [-c.A,c.A])g.bevel(s*.609,.947,z,.224,.247,.231,trim,K.car)
    }
    for(let j=0;j<3;j++)disk(g.at(0,2.21,-.816,PI),s*(.135+.257*j),.073,.092,.094,.123,ivory,bulb.running,12)
  }
  g.rod([-.803,2.417,-.821],[.803,2.417,-.821],.052,tone,K.car)
  g.rod([-.851,1.27,2.415],[.851,1.27,2.415],.04,steel,K.car)
  if(far)for(const a of sides)monsterAxle(g.at(0,c.R,a*c.A))
}
export function monsterAxle(g:Build){
  g.rod([-.952,0,0],[.952,0,0],.091,graphite,K.car)
  g.oval(0,0,0,.29,.201,.201,ink,K.rubber,12,6)
  for(const s of sides){
    g.tube([s*.617,0,0],[s*.792,0,0],.121,.114,steel,10,K.car)
    g.bevel(s*.61,.071,0,.224,.047,.231,ink,K.rubber)
  }
}
export function coilOver(g:Build){
  g.post(0,0,0,.043,.487,chrome,10,K.car)
  g.post(0,.068,0,.056,.201,ink,10,K.rubber)
  const point=(i:number):Pt=>[.079*cos(i*PI*.25),.098+i*.0069,.079*sin(i*PI*.25)]
  for(let i=0;i<48;i++)g.rod(point(i),point(i+1),.013,0xff672f,K.car,5)
  for(const y of [.081,.431])g.post(0,y,0,.092,.024,steel,10,K.car)
}
export function superKit(g:Build,c:Car,far:boolean){
  const {W,B,tone,trim}=c
  for(const s of sides){
    g.bevel(s*(W-.113),.135,.038,.156,.087,1.923,trim,K.car)
    const cheek=g.at(s*(W-.011),.239,-.653,s*half)
    const point=(x:number,y:number,z=0):Pt=>[s*x,y,z]
    cheek.quad(point(-.256,.038),point(.29,-.045),point(.29,.474),point(.134,.404),ink,K.rubber)
    cheek.quad(point(-.312,.03,.008),point(-.222,.027,.008),point(.185,.418,.008),point(.173,.518,.008),trim,K.car)
    const rear=g.at(0,0,-B,PI)
    rear.bevel(s*.37,.248,.033,.449,.219,.049,graphite,K.rubber)
    if(!far){
      for(let i=0;i<6;i++)rear.box(s*(.196+i*.069),.256,.064,.012,.196,.011,ink,K.rubber)
      for(let i=0;i<3;i++)cheek.box(s*(.11+i*.052),.049,.007,.016,.237+i*.052,.01,steel,K.car)
      g.bevel(s*.694,.762,-1.54,.192,.072,1.231,tone,K.car,.032)
    }
  }
  g.bevel(0,.743,-1.568,1.255,.055,1.193,ink,K.rubber)
  for(let i=0;i<8;i++)g.bevel(0,.78,-1.21-.105*i,1.186-i*.039,.024,.067,trim,K.car,.009)
}

// The pop-up spoiler and the dozer's lift arms have separate pivots. Their
// motors ease both directions and return to the same geometry at rest.
export function aerofoil(g:Build,c:Car){
  g.bevel(0,0,0,1.736,.048,.261,c.trim,K.car,.021)
  g.box(0,.029,-.126,1.607,.024,.016,c.tone,K.car)
  for(const s of sides){
    g.bevel(s*.842,-.039,0,.036,.126,.267,c.tone,K.car,.011)
    g.rod([s*.468,-.272,.043],[s*.468,.006,.018],.027,steel,K.car)
  }
}
function cockpit(g:Build,c:Car){
  const {y,z}=c.seat,upper=y+.254
  const a=g.at(0,upper,z)
  pad(a,0,-.181,.091,.524,.188,.432,.058,ink,K.rubber)
  pad(a,0,-.03,.103,.433,.043,.412,.037,graphite,K.cloth)
  bar(a,[0,-.04,-.066],[0,.552,-.174],.479,.096,ink,K.rubber)
  pad(a,0,.526,-.175,.284,.172,.097,.049,c.trim,K.cloth)
  for(const s of sides){
    bar(a,[s*.192,0,-.043],[s*.145,.51,-.124],.052,.071,c.tone,K.cloth)
    a.beam([s*.126,-.222,.596],[s*.126,-.158,.669],.071,.026,rubber)
    a.rod([s*.179,-.16,.591],[s*.199,.291,.479],.018,graphite,K.car)
  }
  a.tube([0,.331,.393],[0,.106,.635],.032,.047,steel,10,K.car)
  a.bevel(0,.285,.469,.422,.104,.069,ink,K.rubber)
  bucket(a,c)
}
function distanceWheels(g:Build,c:Car){
  for(const s of sides)for(const ax of sides){
    const d=g.at(s*c.track,c.R,ax*c.A,s*half)
    disk(d,0,0,c.tread*.5,c.R,c.tread,ink,K.rubber,14)
    disk(d,0,0,c.tread*.5+.003,c.R*.569,0,steel,K.car,12)
  }
}
export function kartBody(g:Build,c:Car,far:boolean){
  const {tone,trim,B}=c
  g.bevel(0,.101,.082,.827,.07,1.687,graphite,K.car)
  for(const a of sides)g.rod([-.578,.167,a*.695],[.578,.167,a*.695],.037,steel,K.car)
  if(far)distanceWheels(g,c)
  else {cockpit(g,c);runningGear(g,c,'kart')}
  const tail=markTrim(g)
  g.bevel(0,.141,-B,.987,.121,.118,trim,K.car)
  tail(-2)
  const front=markTrim(g)
  g.bevel(0,.094,B,1.236,.13,.124,tone,K.car,.049)
  g.box(0,.123,B+.065,1.085,.028,.014,trim,K.car)
  front(2)
  const cover=markTrim(g)
  if(far){
    bar(g,[0,.213,.964],[0,.601,.405],.386,.103,tone,K.car)
    bar(g,[0,.263,1.003],[0,.649,.444],.117,.01,trim,K.car)
  }else kartNose(g,c)
  cover(3)
  for(const s of sides){
    g.rod([s*.399,.115,-.687],[s*.399,.173,.736],.031,tone,K.car)
    if(far){
      g.bevel(s*.497,.117,-.043,.247,.221,.936,tone,K.car,.056)
      g.box(s*.617,.218,-.043,.01,.049,.813,trim,K.car)
    }else kartPod(g,c,s)
    const x=s*.416
    g.rod([s*.214,.278,-.55],[x,.225,-.923],.03,steel,K.car)
    disk(g,x,.257,B+.044,.068,.069,ink,K.rubber,12)
    disk(g,x,.257,B+.046,.05,.005,ivory,bulb.head,12)
    g.box(x,.185,-B-.053,.092,.059,.038,ivory,bulb.stop)
    g.box(x+s*.079,.19,B+.053,.051,.034,.026,ivory,s>0?bulb.left:bulb.right)
    g.box(x+s*.059,.181,-B-.059,.026,.052,.018,ivory,s>0?bulb.left:bulb.right)
    if(!far){
      ring(g,x,.257,B+.05,.065,.052,chrome,K.car,16,.006)
      g.rod([x,.208,B-.062],[x,.28,B-.056],.017,graphite,K.car,6)
    }
  }
  if(!far){kartMotor(g,c);return}
  g.bevel(0,.193,-.693,.491,.279,.391,ink,K.rubber)
  for(let j=0;j<5;j++)g.bevel(.078,.358+.029*j,-.721,.286,.018,.312,steel,K.car,.007)
  for(const s of sides){
    g.tube([s*.256,.284,-.581],[s*.298,.259,-.968],.071,.081,chrome,12,K.car)
    disk(g.at(s*.298,.259,-.968,PI),0,0,.003,.057,.003,ink,K.rubber,12)
  }
}

// Local origin of the hydraulic arms at the frame trunnion.
export function blade(g:Build,c:Car,far=false){
  const {W,tone,trim}=c
  const lip=markTrim(g)
  const profile=[[-.547,1.832],[-.423,1.726],[-.141,1.614],[.129,1.625],[.357,1.723],[.439,1.804]]
  for(let i=1;i<profile.length;i++){
    const [a,b]=profile[i-1],[u,v]=profile[i]
    bar(g,[0,a,b],[0,u,v],W*2-.065,.063,i===1?steel:tone,K.car)
    for(const s of sides){
      const x=s*(W-.051)
      g.quad([x,a,b-.177],[x,a,b],[x,u,v],[x,u,v-.177],trim,K.car)
    }
  }
  g.bevel(0,-.544,1.832,W*2-.031,.053,.093,graphite,K.car)
  for(let i=-5;i<=5;i++)disk(g,i*.196,-.491,1.855,.021,.049,chrome,K.car,7)
  for(const s of sides){
    const x=s*.977
    bar(g,[x,0,0],[x,-.23,1.561],.121,.128,trim,K.car)
    g.rod([s*.466,.295,.49],[s*.751,-.169,1.567],.06,chrome,K.car)
    g.rod([s*.466,.295,.49],[s*.619,.05,1.079],.093,graphite,K.car)
    bar(g,[x,-.443,1.625],[x,.336,1.576],.083,.132,trim,K.car)
    g.post(x,.31,1.729,.047,.285,tone,8,K.car)
    g.box(x,.569,1.733,.092,.047,.064,0xf75536,K.spark)
  }
  if(!far)liftDetail(g,c)
  lip(2)
}
export const beltPitch=.162
export function trackPads(g:Build,c:Car){
  for(let j=-8;j<8;j++){
    const z=beltPitch*(j+.5)
    g.box(0,0,z,c.tread,.033,.128,steel,K.car)
    g.box(0,.029,z,c.tread+.011,.017,.041,graphite,K.car)
    if(!compact)for(const s of sides)g.flat(.154*s,.017,z+.041,.049,.018,ink,K.rubber)
  }
}
export function undercarriage(g:Build,c:Car,far=false){
  for(const s of sides){
    const x=s*c.track
    g.bevel(x,.019,0,c.tread-.003,.865,2*c.A,ink,K.rubber)
    g.bevel(x,.123,0,c.tread+.016,.624,2*c.A-.51,graphite,K.rubber)
    if(far)continue
    const side=g.at(x+s*(c.tread*.5+.01),.371,0,s*half)
    for(let i=-2;i<=2;i++){
      const w=i*.368
      disk(side,w,0,.013,.167,.043,ink,K.rubber,14)
      disk(side,w,0,.016,.121,.016,c.tone,K.car,12)
      disk(side,w,0,.021,.061,.007,steel,K.car,8)
      ring(side,w,0,.023,.143,.129,graphite,K.rubber,16)
      disk(side,w,0,.026,.037,.007,graphite,K.car,6)
      if(!compact)for(let j=0;j<6;j++){
        const a=TAU*j/6
        disk(side,w+.086*cos(a),.086*sin(a),.022,.008,0,chrome,K.car,5)
      }
    }
    for(const u of [-.626,0,.626]){
      disk(side,u,.266,.017,.076,.046,ink,K.rubber,12)
      disk(side,u,.266,.02,.055,.019,alloy,K.car,12)
      disk(side,u,.266,.023,.026,.011,graphite,K.car,6)
    }
    for(const y of [-.184,.159])side.bevel(0,y,.022,1.835,.033,.049,steel,K.car,.013)
  }
}
export function dozerBody(g:Build,c:Car,far:boolean){
  const {tone,trim,B}=c
  g.bevel(0,.257,-.195,1.383,.594,3.683,trim,K.car,.063)
  g.bevel(0,.734,-.283,1.944,.109,3.471,tone,K.car)
  if(far){distanceWheels(g,c);blade(g.at(0,.641,.477),c,true);undercarriage(g,c,true)}
  else {cockpit(g,c);operatorDeck(g,c)}
  const tail=markTrim(g)
  g.bevel(0,.57,-B+.134,1.723,.451,.37,trim,K.car,.073)
  tail(-2)
  g.bevel(0,.842,-1.453,1.551,.427,1.009,tone,K.car,.067)
  const hatch=markTrim(g)
  g.bevel(0,1.248,-1.453,1.436,.069,.923,trim,K.car)
  hatch(3)
  g.bevel(0,.833,.948,1.013,.369,.907,tone,K.car,.069)
  if(far){
    g.bevel(0,2.26,-.208,1.683,.112,1.718,tone,K.car,.05)
    g.post(0,2.369,-.63,.113,.113,0xff9a39,12,bulb.running)
  }
  g.bevel(0,2.177,.603,1.469,.104,.074,trim,K.car)
  for(const s of sides){
    g.rod([s*.722,.826,-.912],[s*.733,2.306,-.912],.053,trim,K.car)
    g.rod([s*.713,.813,.338],[s*.733,2.306,.554],.051,trim,K.car)
    g.bevel(s*.576,2.146,.644,.286,.111,.087,ink,K.rubber)
    g.box(s*.576,2.171,.683,.217,.076,.021,ivory,bulb.head)
    g.box(s*.618,.91,-B-.05,.196,.084,.014,ivory,bulb.stop)
    g.box(s*.771,.91,-B-.048,.084,.084,.015,ivory,s>0?bulb.left:bulb.right)
    g.box(s*.433,.91,-B-.046,.091,.084,.017,ivory,bulb.reverse)
    g.rod([s*.741,1.228,-.793],[s*.741,1.35,.288],.026,graphite,K.car)
    g.post(s*.741,.822,.288,.028,.52,graphite,8,K.car)
    if(!far){
      for(let i=0;i<4;i++)g.box(s*.514,.934,.72+.13*i,.023,.17,.069,graphite,K.car)
      for(let i=0;i<4;i++)g.box(s*.707,1.24,-1.668+i*.151,.059,.102,.078,steel,K.car)
      for(let i=0;i<3;i++)g.box(s*.911,.869,-.658+.193*i,.249,.044,.097,steel,K.car)
    }
  }
  g.post(.501,1.265,-1.35,.057,.766,graphite,10,K.car)
  g.post(.501,1.361,-1.35,.088,.317,steel,10,K.car)
  g.bevel(.501,2.036,-1.35,.148,.039,.142,ink,K.rubber)
  const d=g.at(0,1.166,-1.958,PI)
  panel(d,0,-.109,0,.739,.344,.024,.048,ink)
  for(let j=0;j<5;j++)d.box(0,-.22+j*.05,.012,.697,.013,.017,steel,K.car)
  lily(d,0,-.123,.026,.102,tone,K.car)
}
