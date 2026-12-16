import {type Build,K} from './geometry'
import {compact} from './build-mode'
import {half,PI,TAU,sin,cos,abs,type Pt} from './math'
import {type Car,alloy,bar,bulb,chrome,disk,graphite,ink,ivory,lily,meterTicks,pad,panel,ring,ribbon,rubber,sides,steel} from './automobile-parts'

// Small open vehicles expose their working parts. All piping is modelled
// into the parent that actually moves with it, including the lift saddle.
function hose(g:Build,points:Pt[],r:number,col=ink,k:number=K.rubber){
  for(let i=1;i<points.length;i++)g.tube(points[i-1],points[i],r,r,col,compact?5:8,k,false)
}

export function bucket(g:Build,c:Car){
  const kart=c.R<.2
  for(const s of sides){
    const shaped=(y:number,halfWidth:number,back:number,wing:number):Pt[]=>[
      [s*(halfWidth-.083),y,back-.021],[s*halfWidth,y,back-.043],
      [s*(halfWidth+.022),y,back-.023],[s*(halfWidth+.011),y,back+wing],
      [s*(halfWidth-.009),y,back+wing+.011],[s*(halfWidth-.06),y,back+.048]]
    const shell=[shaped(-.042,.248,-.07,.196),shaped(.081,.267,-.085,.137),
      shaped(.191,.227,-.106,.092),shaped(.331,.218,-.14,.084),
      shaped(.442,.274,-.166,.097),shaped(.549,.241,-.186,.045)]
    for(let j=1;j<shell.length;j++){
      const a=shell[j-1],b=shell[j]
      for(let i=1;i<a.length;i++){
        g.quad(a[i-1],b[i-1],b[i],a[i],i===4?c.tone:i===5?graphite:ink,i===4?K.car:K.rubber)
      }
    }
    const slot=g.at(s*.098,.429,-.073)
    panel(slot,0,0,.007,.089,.043,.025,.018,alloy,K.car,2)
    panel(slot,0,0,.009,.072,.029,.005,.013,ink,K.rubber,2)
    const back=g.at(s*.079,.449,-.209,PI)
    panel(back,0,0,.004,.111,.047,.015,.022,graphite,K.car,2)
    panel(back,0,0,.006,.093,.034,.008,.012,ink,K.rubber,2)
    if(kart){
      g.rod([s*.213,.076,-.147],[s*.296,-.181,-.421],.014,steel,K.car,6)
      for(const y of [.115,.253,.391]){
        const bracket=g.at(s*.257,y,-.089-y*.205,s*half)
        disk(bracket,0,0,.004,.016,.012,chrome,K.car,6)
      }
    }
  }
  const rear=g.at(0,.357,-.208,PI)
  panel(rear,0,0,.005,.163,.036,.028,.008,graphite,K.car,2)
  for(let j=-2;j<=2;j++)rear.box(.023*j,-.006,.008,.013,.013,.003,j?alloy:c.trim,K.car)
  const display=g.at(0,.325,.426,PI)
  panel(display,0,0,.004,.209,.073,.012,.017,graphite,K.car,2)
  panel(display,0,0,.008,.196,.061,.004,.01,ink,K.rubber,2)
  for(let j=0;j<meterTicks;j++){
    const x=(j-4)*.018,t=.016+.0026*j
    display.box(x,-.019,.011,.012,t,.004,ivory,bulb.meter+j)
  }
}

export function kartNose(g:Build,c:Car){
  const {tone,trim}=c
  const rows=[[-.02,.592,.168],[.09,.633,.154],[.23,.616,.156],[.62,.391,.222],[.78,.279,.281],[.94,.247,.316],[1,.213,.308]]
  const cols=[-1,-.914,-.683,-.587,-.271,-.187,0,.187,.271,.587,.683,.914,1]
  const steelEdge=(i:number,j:number):Pt=>{
    const [v,y,w]=rows[j],t=cols[i]
    return [t*w,y-.066*t*t-.054*abs(t)**7,.407+.602*v-.026*t*t]
  }
  for(let j=1;j<rows.length;j++){
    for(let i=1;i<cols.length;i++){
      const line=i===6||i===7||i===3||i===10
      g.quad(steelEdge(i-1,j-1),steelEdge(i-1,j),steelEdge(i,j),steelEdge(i,j-1),line?trim:tone,K.car)
    }
    for(const s of sides){
      const i=s<0?0:cols.length-1,p=steelEdge(i,j-1),q=steelEdge(i,j)
      g.quad(p,q,[s*.157,.135,q[2]],[s*.147,.135,p[2]],c.trim,K.car)
    }
  }
  for(const s of sides){
    const p=(v:number):Pt=>[s*.283,.23+v,.937]
    bar(g,p(.026),[s*.429,.164,.988],.029,.042,graphite,K.car)
    g.tube([s*.152,.451,.492],[s*.239,.263,.854],.018,.015,ink,6,K.rubber)
    g.tube([s*.252,.249,.893],[s*.47,.181,.977],.014,.014,alloy,6,K.car)
    // Return the race stripe into a small, recessed air channel.
    const vent=g.at(s*.137,.29,.922)
    panel(vent,0,0,.013,.094,.044,.036,.012,ink,K.rubber,2)
    for(let i=-1;i<2;i++)vent.box(.023*i,-.017,.017,.006,.035,.005,steel,K.car)
  }
}

// One sidepod per side, with a narrowing trailing edge and a recessed
// radiator behind the rounded lip at the front.
export function kartPod(g:Build,c:Car,s:number){
  const row=(z:number,x:number,h:number,w:number):Pt[]=>[
    [s*(x-w*.93),.109,z],[s*(x+w*.76),.109,z],[s*(x+w),.161,z],
    [s*(x+w),.19,z],[s*(x+w),.224,z],[s*(x+w*.927),h-.034,z],
    [s*(x+w*.712),h,z],[s*(x-.058),h+.011,z],[s*(x-w),h-.018,z]]
  const slices=[row(-.526,.466,.232,.086),row(-.437,.468,.294,.131),row(-.29,.482,.346,.148),
    row(.073,.494,.35,.155),row(.293,.485,.293,.147),row(.38,.486,.257,.132),row(.419,.478,.251,.114)]
  for(let j=1;j<slices.length;j++){
    const a=slices[j-1],b=slices[j]
    for(let i=1;i<a.length;i++){
      const col=i===1?ink:i===4||i===8?c.trim:c.tone
      g.quad(a[i-1],a[i],b[i],b[i-1],col,K.car)
    }
    g.quad(a[0],a[8],b[8],b[0],ink,K.rubber)
  }
  for(const i of [0,slices.length-1]){
    const p=slices[i]
    for(let j=2;j<p.length;j++)g.tri(p[0],p[j-1],p[j],c.tone,K.car)
  }
  const well=g.at(s*.479,.19,.419)
  panel(well,0,0,.006,.177,.094,.013,.023,rubber,K.rubber,2)
  panel(well,0,0,.008,.164,.083,.008,.021,ink,K.rubber,2)
  for(let j=-3;j<=3;j++)well.box(j*.019,-.031,.011,.004,.064,.004,steel,K.car)
  for(let i=0;i<5;i++){
    const z=-.245+.058*i
    g.quad([s*.441,.364,z],[s*.554,.357,z+.012],[s*.566,.357,z+.035],[s*.445,.364,z+.02],graphite,K.rubber)
  }
  g.rod([s*.241,.129,-.478],[s*.586,.113,-.334],.016,chrome,K.car)
  g.rod([s*.297,.119,.38],[s*.497,.126,.267],.019,chrome,K.car)
}
export function kartMotor(g:Build,c:Car){
  const engine=g.at(.059,.192,-.702)
  engine.bevel(0,0,0,.384,.19,.354,graphite,K.car,.058)
  // Exposed centrifugal fan, steel flywheel rim and a ceramic cylinder head.
  const fan=engine.at(0,.098,-.17,PI)
  disk(fan,0,0,.018,.117,.061,ink,K.rubber,20)
  ring(fan,0,0,.018,.117,.103,steel,K.car,20,.006)
  for(let i=0;i<11;i++){
    const pt=(t:number,q:number):Pt=>[q*cos((i+t)*TAU/11),q*sin((i+t)*TAU/11),.026]
    fan.quad(pt(0,.051),pt(.33,.1),pt(.66,.1),pt(.79,.037),i%4?alloy:chrome,K.car)
  }
  disk(fan,0,0,.032,.04,.014,c.tone,K.car,12)
  disk(fan,0,0,.04,.024,.013,chrome,K.car,6)
  engine.bevel(0,.165,.003,.184,.175,.207,rubber,K.car,.019)
  for(let j=0;j<5;j++){
    engine.bevel(0,.179+.025*j,0,.269-j*.009,.012,.253,j===0?alloy:steel,K.car,.005)
  }
  pad(engine,0,.316,0,.232,.064,.236,.042,c.tone,K.car)
  engine.bevel(0,.373,0,.113,.012,.195,c.trim,K.car,.006)
  for(const s of sides)for(const j of sides)engine.post(s*.077,.378,j*.078,.013,.012,chrome,6,K.car)
  // Intake, airbox, fuel line and a flexible connector at the silencer.
  hose(engine,[[-.119,.231,.004],[-.191,.251,.008],[-.248,.232,.013],[-.284,.162,.034]],.039)
  g.bevel(-.225,.211,-.602,.148,.185,.198,c.trim,K.car,.04)
  for(let i=-2;i<=2;i++)g.box(-.304,.278+i*.018,-.607,.008,.009,.124,graphite,K.rubber)
  hose(engine,[[.038,.369,.042],[.087,.419,.073],[.186,.409,.085],[.221,.143,.143]],.009)
  hose(engine,[[.106,.225,-.082],[.161,.179,-.14],[.198,.149,-.145],[.255,.131,-.102]],.021,steel,K.car)
  const clutch=engine.at(.192,.124,.014,half)
  disk(clutch,0,0,.046,.104,.05,alloy,K.car,14)
  ring(clutch,0,0,.048,.086,.063,ink,K.rubber,16)
  disk(clutch,0,0,.059,.043,.014,chrome,K.car,8)
  for(const s of sides){
    const pipe=g.at(s*.298,.259,-.958,PI)
    pipe.tube([0,0,-.284],[0,0,-.028],.061,.081,steel,16,K.car,false)
    for(const z of [-.21,-.056])pipe.tube([0,0,z],[0,0,z+.021],.084,.084,graphite,14,K.car,false)
    pipe.tube([0,0,-.027],[0,0,.01],.081,.053,chrome,14,K.car,false)
    ring(pipe,0,0,.01,.053,.044,alloy,K.car,16,-.003)
    disk(pipe,0,0,.007,.044,0,ink,K.rubber,16)
    hose(g,[[s*.11,.284,-.616],[s*.184,.302,-.66],[s*.298,.259,-.674]],.033,alloy,K.car)
  }
  for(const s of sides){
    const rail:Pt[]=[[s*.223,.126,-.698],[s*.36,.184,-.838],[s*.368,.179,-.991],[s*.287,.165,-1.015]]
    hose(g,rail,.016,graphite,K.car)
    g.box(s*.389,.136,-1.079,.037,.092,.017,ink,K.rubber)
    g.rod([s*.242,.171,-.508],[s*.376,.169,-.419],.015,c.tone,K.car)
  }
}

export function operatorDeck(g:Build,c:Car){
  const {tone,trim}=c
  // A curved canopy overhang, sealed beacon base, awning lamps, grab posts.
  pad(g,0,2.258,-.208,1.689,.091,1.729,.139,tone,K.car)
  pad(g,0,2.349,-.208,1.633,.023,1.665,.123,trim,K.car)
  g.post(0,2.366,-.63,.141,.027,ink,16,K.rubber)
  g.post(0,2.39,-.63,.106,.092,0xff9a39,16,bulb.running,.094)
  g.post(0,2.478,-.63,.094,.009,chrome,16,K.car)
  for(const s of sides){
    for(const z of [-.819,.427]){
      g.bevel(s*.703,2.208,z,.164,.056,.273,graphite,K.car)
      g.bevel(s*.713,2.137,z,.053,.087,.098,trim,K.car)
    }
    const x=s*.645
    hose(g,[[x,.912,-.907],[x,1.444,-.912],[x,2.106,-.852],[x,2.22,-.746]],.016)
    hose(g,[[s*.728,.857,.127],[s*.846,1.118,.14],[s*.846,1.578,.167],[s*.744,1.675,.432]],.024,tone,K.car)
    const block=g.at(s*.411,.888,-.174)
    block.bevel(0,0,0,.18,.307,.585,graphite,K.car,.033)
    pad(block,0,.284,-.068,.166,.076,.314,.044,ink,K.rubber)
    for(let i=0;i<2;i++){
      const x=(i-.5)*.07
      block.post(x,.307,.182,.031,.068,rubber,8,K.rubber,.016)
      block.rod([x,.36,.182],[x,.524,.234],.011,chrome,K.car)
      block.oval(x,.524,.234,.033,.043,.033,i?tone:ink,K.rubber,8,4)
    }
    for(let i=0;i<5;i++)g.box(s*.478,.843,.036+.056*i,.393,.013,.021,steel,K.car)
    const flank=g.at(s*.779,1.033,-1.447,s*half)
    panel(flank,0,0,.005,.867,.321,.032,.043,trim,K.car,3)
    panel(flank,0,0,.009,.842,.293,.011,.034,tone,K.car,3)
    panel(flank,.123*s,0,.013,.509,.235,.017,.022,ink,K.rubber,3)
    for(let j=-3;j<=3;j++){
      const a=.123*s+j*.066
      flank.quad([a-.031,-.099,.015],[a-.017,-.099,.025],[a+.032,.098,.025],[a+.011,.098,.015],graphite,K.car)
      flank.quad([a-.017,-.099,.025],[a-.012,-.099,.024],[a+.041,.098,.023],[a+.032,.098,.025],steel,K.car)
    }
    panel(flank,-s*.267,.066,.015,.153,.04,.008,.011,trim,K.car,2)
    for(const i of sides)for(const j of sides)disk(flank,.391*i,.113*j,.017,.011,.011,chrome,K.car,6)
    const corner=g.at(.616*s,.768,-2.331,PI)
    panel(corner,0,0,.01,.369,.228,.024,.033,ink,K.rubber,3)
    for(let j=-2;j<=2;j++){
      const x=j*.057
      corner.quad([x-.011,-.076,.014],[x+.021,-.076,.014],[x-.008,.077,.014],[x-.041,.077,.014],j%2?0xd87132:ivory,K.car)
    }
  }
  const hood=g.at(0,1.198,.973)
  pad(hood,0,0,0,.987,.031,.818,.12,trim,K.car)
  for(let i=-4;i<=4;i++){
    hood.bevel(0,.028,.066*i,.719,.016,.037,i%2?alloy:graphite,K.car,.007)
  }
  const d=g.at(0,1.03,1.405)
  panel(d,0,0,.018,.868,.253,.066,.047,ink,K.rubber)
  for(let i=-2;i<=2;i++)d.box(0,.043*i,.022,.793,.016,.014,steel,K.car)
  disk(d,0,0,.039,.09,.032,trim,K.car,14)
  lily(d,0,-.017,.042,.071,tone,K.car)
  // Braced rear guard above the compartment. Horizontal bars are real
  // openings so the driver can still see through them in a rear view.
  for(let i=0;i<5;i++){
    g.rod([-.719,1.375+i*.162,-.922],[.719,1.375+i*.162,-.922],.014,graphite,K.car,6)
  }
  bar(g,[-.69,1.376,-.923],[.691,2.184,-.923],.051,.027,trim,K.car)
  for(const x of [-.513,0,.513])g.post(x,1.307,-.909,.014,.904,steel,6,K.car)
  g.bevel(0,2.14,-.912,1.61,.117,.095,trim,K.car)
  for(const x of [-.603,.603])panel(g.at(0,0,-.96,PI),x,2.198,.016,.228,.061,.022,.026,ivory,bulb.running,3)
}
export function liftDetail(g:Build,c:Car){
  for(const s of sides){
    // This entire assembly is in the blade's pivot frame.
    hose(g,[[s*.433,.263,.483],[s*.506,.39,.479],[s*.624,.312,.702],[s*.656,.108,1.071]],.018)
    g.tube([s*.609,.071,1.031],[s*.622,.046,1.089],.098,.098,c.trim,10,K.car,false)
    for(const v of [.048,.094,.146])g.tube([s*(.463+v*.16),.297-v*.417,.498+v],[s*(.466+v*.16),.289-v*.417,.519+v],.096,.096,alloy,8,K.car,false)
    const lug=g.at(s*1.048,-.21,1.534,s*half)
    disk(lug,0,0,.024,.109,.031,graphite,K.car,12)
    disk(lug,0,0,.03,.055,.024,alloy,K.car,12)
    disk(lug,0,0,.04,.029,.014,chrome,K.car,6)
    for(let i=0;i<2;i++){
      const x=s*(.373+.343*i)
      bar(g,[x,-.442,1.636],[x,.031,1.501],.056,.063,c.trim,K.car)
      bar(g,[x,.031,1.501],[x,.367,1.691],.056,.063,c.trim,K.car)
    }
  }
  g.rod([-1.113,.428,1.805],[1.113,.428,1.805],.025,steel,K.car)
}
