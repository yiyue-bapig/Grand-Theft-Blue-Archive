import {Build,K} from '../geometry'
import {compact,lite} from '../build-mode'
import {half,PI,TAU,cos,sin,type Pt} from '../math'
import {WATER} from '../render'

const sides=[-1,1],teal=0x276666,steel=0x435b62,iron=0x253740,brass=0xc69b55
const alloy=0x9aacac,cream=0xd8ddcd,paint=0xefaf3d,red=0xc43b28

// Half-round eaves gutter, open on top. Two downturned shoes end at
// the same points as the rain emitters; the other corners are capped.
function gutter(q:Build,outlet:number){
  const f=q.at(0,3.138,1.721),d=f.detail(1),n=f.detail(2)
  const point=(a:number,x:number):Pt=>[x,-.083*sin(a),.083*cos(a)]
  const count=lite?4:6
  for(let j=0;j<count;j++){
    const a=j*PI/count,b=(j+1)*PI/count
    f.quad(point(a,-2.86),point(a,2.86),point(b,2.86),point(b,-2.86),j===0?alloy:steel,K.panel)
    for(const k of sides)d.tri(point(a,k*2.86),point(b,k*2.86),[k*2.86,0,0],cream,K.enamel)
  }
  f.box(0,-.009,.077,5.75,.026,.024,alloy,K.panel)
  f.box(0,-.008,.025,5.684,.009,.097,0x48636d,K.enamel)
  for(const x of [-2.7,-1.55,-.51,.51,1.55,2.7]){
    d.beam([x,-.167,-.192],[x,-.087,.072],.061,.033,iron,K.panel)
    d.box(x,-.099,.083,.068,.104,.034,steel,K.panel)
    if(!lite)n.tube([x,-.039,.101],[x,-.039,.118],.016,.015,brass,6,K.bronze)
  }
  f.tube([outlet,-.056,.018],[outlet,-.069,.13],.052,.055,alloy,8,K.panel)
  f.post(outlet,-.107,.13,.057,.061,steel,8,K.panel)
  d.post(outlet,-.109,.13,.038,.006,iron,8,K.rubber)
  for(const x of [-2.527,-1.258,0,1.258,2.527]){
    d.box(x,-.708,-.132,.066,.491,.056,steel,K.panel)
    d.beam([x,-.194,-.175],[x,-.038,-.055],.082,.063,paint,K.panel)
  }
}

function diffuser(g:Build){
  const d=g.detail(1),n=g.detail(2)
  // A radial diffuser below the existing protection bars. The centre
  // boss and the raised retaining collar can be read from an aerial view.
  const point=(t:number,r:number,h:number):Pt=>[r*cos(t),h,r*sin(t)]
  const count=lite?12:20
  for(let i=0;i<count;i++){
    const a=i*TAU/count,b=(i+1)*TAU/count
    d.quad(point(a,.447,.615),point(a,.43,.694),point(b,.43,.694),point(b,.447,.615),steel,K.panel)
    d.quad(point(a,.429,.694),point(a,.401,.694),point(b,.401,.694),point(b,.429,.694),cream,K.enamel)
  }
  for(let i=0;i<9;i++){
    const a=i*TAU/9
    n.quad(point(a,.078,.668),point(a+.226,.39,.669),point(a+.628,.37,.67),point(a+.49,.091,.669),i%2?alloy:0x7c9894,K.panel)
  }
  d.post(0,.664,0,.121,.044,teal,10,K.enamel)
  n.post(0,.706,0,.065,.013,brass,8,K.bronze)
  for(const x of sides)for(const z of sides){
    d.box(x*.434,.128,z*.48,.093,.433,.085,alloy,K.panel)
    n.post(.431*x,.609,.467*z,.034,.022,iron,6,K.panel)
  }
  for(const s of sides){
    const c=d.at(0,0,0,s>0?0:PI)
    c.box(0,.232,.56,.741,.227,.032,iron,K.rubber)
    for(let i=0;i<3;i++){
      const y=.252+i*.073
      c.quad([-.37,y,.609],[.37,y,.609],[.37,y+.076,.574],[-.37,y+.076,.574],alloy,K.panel)
      if(!lite)c.detail(2).box(0,y-.01,.609,.749,.017,.016,cream,K.enamel)
    }
  }
}

function window(f:Build,w:number){
  const a=f.detail(1),n=f.detail(2)
  const r=w*.5-.044
  for(const s of sides){
    a.box(s*r,.91,.082,.055,1.415,.073,iron,K.panel)
    if(!lite)n.box(s*(r-.032),1.161,.086,.017,.882,.051,alloy,K.panel)
  }
  a.box(0,1.989,.097,2*r,.055,.047,steel,K.panel)
  a.box(0,.898,.078,w-.028,.049,.137,iron,K.panel)
  a.quad([-r,.884,.164],[r,.884,.164],[r,.941,.065],[-r,.941,.065],alloy,K.panel)
  a.box(0,.869,.159,w-.028,.026,.026,cream,K.enamel)
  if(lite)return
  n.box(-r+.131,1.241,.091,.196,.047,.058,steel,K.panel)
  n.box(-r+.074,1.217,.137,.043,.104,.032,brass,K.bronze)
  n.quad([-r+.048,1.919,.067],[r-.176,1.687,.067],[r-.176,1.736,.067],[-r+.048,1.979,.067],0x54727a,K.darkGlass)
}

// The service side has a sealed, filter-lined hatch. Access to its
// quarter-turn latch stays on the narrow outer platform beside the rail.
function hatch(f:Build){
  const d=f.detail(1),n=f.detail(2)
  for(const s of sides){
    f.box(1.064*s,.147,.102,.103,2.163,.111,steel,K.panel)
    d.box(1.002*s,.215,.134,.038,2.048,.044,iron,K.rubber)
  }
  f.box(0,.164,.121,2.124,.128,.138,iron,K.panel)
  f.box(0,.285,.114,1.954,.492,.099,teal,K.enamel)
  d.box(0,.489,.171,1.814,.048,.018,cream,K.enamel)
  d.box(0,2.252,.096,2.193,.054,.113,iron,K.panel)
  for(const y of [.507,1.334,2.011]){
    d.box(-1.039,y-.052,.177,.217,.107,.058,alloy,K.panel)
    n.post(-1.029,y-.087,.209,.03,.174,iron,6,K.bronze)
  }
  d.bevel(.931,.902,.149,.124,.498,.053,iron,K.enamel,.017)
  d.tube([.934,1.136,.161],[.934,1.136,.207],.057,.051,alloy,9,K.panel)
  d.beam([.934,1.136,.216],[.689,1.085,.216],.049,.063,paint,K.enamel)
  for(let i=0;i<4;i++){
    const x=-.689+i*.154
    n.beam([x,.948,.068],[x+.07,1.062,.068],.02,.063,i%2?paint:steel,K.enamel)
  }
}

function condenser(g:Build){
  const m=g.detail(1),d=g.detail(2)
  for(const s of sides){
    const x=.088*s
    m.post(x,.262,.133,.034,2.039,s>0?brass:alloy,7,K.panel)
    for(const y of [.381,.918,1.569,2.129]){
      d.post(x,y,.133,.051,.071,steel,7,K.panel)
      if(s>0)d.box(0,y+.017,.119,.298,.036,.145,iron,K.panel)
    }
    m.tube([x,2.29,.133],[x,2.43,.056],.034,.034,alloy,6,K.panel)
    for(const k of sides){
      const u=1.15*s+k*.877
      m.box(u,1.171,.119,.057,.962,.116,iron,K.panel)
      if(!compact)for(const y of [1.209,1.536,2.082])d.tube([u,y,.171],[u,y,.192],.018,.018,brass,6,K.bronze)
    }
    m.bevel(s*1.15,.233,.078,1.639,.473,.131,teal,K.enamel,.031)
    d.box(s*1.15,.303,.154,1.392,.033,.026,paint,K.enamel)
    m.box(s*1.15,2.125,.133,1.871,.073,.187,steel,K.panel)
    m.quad([s*1.15-.932,2.148,.251],[s*1.15+.932,2.148,.251],[s*1.15+.932,2.222,.095],[s*1.15-.932,2.222,.095],alloy,K.panel)
  }
}

export function stationFinish(f:Build){
  const a=f.detail(1),d=f.detail(2)
  for(const s of sides){
    gutter(f.at(0,0,0,s===1?0:PI),s>0?2.46:2.34)
    a.box(0,3.158,s*1.567,5.708,.027,.112,steel,K.panel)
    a.box(2.77*s,3.158,0,.112,.026,3.049,steel,K.panel)
    a.box(2.845*s,2.958,0,.063,.137,3.29,alloy,K.panel)
    for(const k of sides){
      const x=s*2.58,z=k*1.469
      d.beam([x,2.395,z],[s*2.84,2.984,k*1.61],.133,.082,alloy,K.panel)
      d.box(x,2.499,k*1.671,.224,.216,.036,teal,K.enamel)
      if(!lite)for(const y of [2.551,2.661])d.tube([x,y,k*1.678],[x,y,k*1.709],.019,.017,brass,6,K.bronze)
    }
  }
  for(const x of [-1.86,1.69])diffuser(f.at(x,3,-.16))
  for(const x of [-1.231,-.879,.281,.721])d.box(x,3.158,0,.031,.014,3.021,alloy,K.panel)
  for(const t of [-1,1]){
    const k=t>0?1.69:-1.86
    a.beam([k,3.25,-.606],[k,3.194,-1.182],.102,.084,iron,K.panel)
    a.box((k-.41)*.5,3.176,-1.182,Math.abs(k+.41)+.118,.068,.111,steel,K.panel)
  }
  a.box(-.41,3.176,-1.046,.117,.068,.33,steel,K.panel)
  for(const y of [3.612,4.97,5.577,6.291])a.post(-.41,y,-.77,.091,.064,teal,8,K.enamel)
  for(const side of [0,3]){
    const count=side?2:4,w=((side?2.91:5.26)-.358)/count
    const frame=f.at(0,0,0,side*half).at(0,0,side?2.63:1.455)
    for(let i=0;i<count;i++)window(frame.at((i+.5-count/2)*w),w)
  }
  hatch(f.at(2.63,0,0,half))
  condenser(f.at(0,0,-1.455,PI))
  const panel=f.at(.25,0,1.66)
  panel.box(0,.091,.072,1.154,.134,.398,iron,K.panel)
  a.bevel(.019,.309,1.892,.321,.343,.072,teal,K.enamel,.025)
  for(const k of sides){
    panel.detail(1).box(k*.55,.456,.204,.045,.962,.102,alloy,K.panel)
    panel.detail(1).beam([k*.476,1.351,.2],[k*.476,1.294,.338],.053,.042,steel,K.panel)
  }
  panel.detail(1).box(0,1.297,.281,1.024,.042,.153,steel,K.panel)
  d.tube([.111,.493,1.874],[.111,.493,1.957],.06,.047,brass,8,K.bronze)
  for(let i=0;i<3;i++){
    const x=.424+.104*i
    d.tube([x,.514,1.88],[x,.514,1.952],.034,.027,i===1?red:iron,7,K.enamel)
    d.box(x,.408,1.933,.067,.032,.028,steel,K.panel)
  }
}

// Rolled upper and lower chords carry the deck. The web of flat gussets
// alternates with braces, so the same frame reads from underneath.
function truss(f:Build,length:number,depth:number,n:number){
  const d=f.detail(1),s=f.detail(2),r=length*.5,step=length/n
  f.box(0,-depth,0,length,.109,.163,iron,K.panel)
  d.box(0,-depth-.014,0,length,.034,.221,alloy,K.panel)
  const p=(i:number):Pt=>[i*step-r,i%2?.031-depth:0,0]
  for(let i=0;i<=n;i++){
    if(i<n)f.beam(p(i),p(i+1),.094,.076,i%2?teal:steel,K.panel)
    const [x,y]=p(i),u=i%2?1:-1
    for(const k of sides){
      const l=i===0?0:.153,b=i===n?0:.153,z=.058*k
      d.tri([x-l,y,z],[x+b,y,z],[x,y+.158*u,z],i===0||i===n?paint:steel,K.panel)
      if(!lite)s.tube([x,y+.053*u,z],[x,y+.053*u,z+.022*k],.024,.019,brass,6,K.bronze)
    }
  }
}

function ring(g:Build,r:number,w:number,z:number,c:number,num:number){
  const p=(a:number,r:number,z:number):Pt=>[cos(a)*r,sin(a)*r,z]
  for(let i=0;i<num;i++){
    const a=TAU*i/num,b=TAU*(i+1)/num
    const col=i%4===0?tintColor(c):c
    g.quad(p(a,r,z-w),p(b,r,z-w),p(b,r,z+w),p(a,r,z+w),col,K.enamel)
    g.quad(p(a,r,z+w),p(b,r,z+w),p(b,r-w*1.6,z+w),p(a,r-w*1.6,z+w),col,K.enamel)
    g.quad(p(a,r-w*1.6,z+w),p(b,r-w*1.6,z+w),p(b,r-w*1.6,z-w),p(a,r-w*1.6,z-w),col,K.enamel)
    g.quad(p(a,r,z-w),p(a,r-w*1.6,z-w),p(b,r-w*1.6,z-w),p(b,r,z-w),col,K.enamel)
  }
}
const tintColor=(c:number)=>c===red?cream:0xf79031
function valve(f:Build,large:boolean){
  const d=f.detail(1),n=f.detail(2)
  f.tube([0,0,-.137],[0,0,.072],.179,.166,steel,10,K.panel)
  d.tube([0,0,.061],[0,0,.107],.194,.191,brass,10,K.bronze)
  d.rod([0,0,.067],[0,0,.273],.047,alloy,K.panel,8)
  const r=large?.234:.165
  ring(d,r,.027,.274,red,16)
  for(let j=0;j<4;j++){
    const a=j*half+.334
    d.beam([0,0,.234],[cos(a)*(r-.022),sin(a)*(r-.022),.274],.033,.027,red,K.enamel)
    if(!lite)n.tube([.148*cos(a),.148*sin(a),.1],[.148*cos(a),.148*sin(a),.137],.025,.023,iron,6,K.panel)
  }
  d.tube([0,0,.211],[0,0,.289],.067,.046,brass,8,K.bronze)
}

export function platformFinish(g:Build,y:number){
  const f=g.at(20.35,y,-7.85),d=f.detail(1)
  for(const x of [-1.88,2.86])truss(f.at(x,-.492,0,half),6.184,.576,6)
  for(const u of sides){
    const z=u*2.979
    truss(f.at(0,-.553,z),7.817,.443,10)
    d.box(0,-.261,z+u*.34,7.921,.053,.08,0x2f4149,K.panel)
    for(const x of [-3.728,-1.913,0,2.86,3.783]){
      d.box(x,-.492,u*3.316,.164,.484,.111,steel,K.panel)
      d.box(x,-.347,u*3.384,.18,.08,.027,paint,K.enamel)
      if(!compact)for(const h of [-.116,-.413])f.detail(2).tube([x,h,u*3.352],[x,h,u*3.394],.027,.022,alloy,7,K.panel)
    }
  }
  const deck=g.detail(1)
  for(const x of [18.47,23.21]){
    const k=x<20?1:-1
    g.beam([x,5.32,-3.474],[x+k*4.74,10.43,-3.454],.147,.142,alloy,K.panel)
    g.beam([x,10.42,-3.54],[x,14.479,-8.91],.184,.21,steel,K.panel)
    for(const h of [5.17,10.284,14.293]){
      deck.beam([x,h-.438,-3.48],[x+.547*k,h+.087,-3.48],.167,.107,teal,K.enamel)
      deck.tri([x-.222*k,h+.13,-3.14],[x+.56*k,h+.13,-3.14],[x-.222*k,h-.589,-3.14],steel,K.panel)
    }
    g.bevel(x,WATER-.27,-3.47,.632,1.049,.641,0x5c7373,K.ashlar,.093)
    deck.box(x,WATER+.719,-3.47,.668,.097,.681,iron,K.panel)
    deck.box(x,WATER+.843,-3.47,.509,.133,.532,teal,K.panel)
  }
  for(const h of [5.17,10.284,14.293])g.box(20.84,h+.047,-3.48,4.916,.124,.317,steel,K.panel)
  // Feed pipes turn under the deck. The two different valve diameters
  // and the intake hood distinguish the feed from the instrument return.
  valve(g.at(16.87,2.747,.378),true)
  valve(g.at(17.51,2.183,.192,.29),false)
  for(const [x,r,z] of [[16.87,.316,.083],[17.51,.132,.089]]){
    const a=g.at(x,0,z),s=a.detail(1)
    a.post(0,WATER-.289,0,r+.107,.611,0x415958,10,K.bronze,r+.04)
    s.post(0,WATER+.285,0,r+.049,.107,alloy,10,K.panel)
    a.post(0,1.23,0,r+.029,.194,teal,10,K.enamel)
    for(let i=0;i<(lite?0:8);i++){
      const t=i*TAU/8
      a.detail(2).rod([(r+.058)*cos(t),WATER+.151,(r+.058)*sin(t)],[(r+.106)*cos(t),WATER-.243,(r+.106)*sin(t)],.021,iron,K.panel,5)
    }
  }
}

export function landingFinish(top:Build,lower:Build){
  const d=top.detail(1)
  for(const k of sides){
    truss(top.at(1.046*k,-.292,-8.323,half),14.396,.681,12)
    d.box(k*1.159,-.167,-8.34,.041,.044,14.319,paint,K.panel)
    for(let j=0;j<5;j++){
      const y=-1.736-j*2.34
      d.beam([k*.889,y,-15.104],[k*.889,y+1.144,-13.243],.092,.098,teal,K.panel)
      d.box(k*.889,y-.111,-15.177,.269,.269,.282,iron,K.panel)
      if(!lite)top.detail(2).tube([k*.977,y,-15.17],[k*1.064,y,-15.17],.056,.043,brass,7,K.bronze)
    }
    const a=lower.at(0,0,k*1.849,k>0?0:PI)
    a.box(0,-.478,0,4.442,.157,.141,iron,K.rubber)
    a.detail(1).box(0,-.209,0,4.441,.077,.084,paint,K.panel)
    for(const x of sides){
      a.post(x*1.909,WATER+1.068,-.356,.186,.623,teal,8,K.enamel)
      a.detail(1).post(x*1.909,WATER+1.542,-.356,.206,.088,iron,8,K.panel)
      a.detail(1).box(x*1.977,-.473,.02,.222,.471,.122,steel,K.panel)
    }
  }
  for(const z of [-3.87,-7.011,-10.764,-14.499])d.box(0,-.527,z,2.08,.257,.106,steel,K.panel)
  const frame=lower.at(2.174,.594,.598,half)
  ring(frame.detail(1),.324,.074,.073,red,16)
  for(const b of sides)frame.detail(2).beam([b*.225,.026,-.102],[b*.143,.418,.083],.041,.04,cream,K.silk)
}

// Short drip loop below the instrument, a rain hood above the gauge and
// a backing strap to the handrail. Keep the sight glass unobstructed.
export function probeFinish(f:Build){
  const d=f.detail(1),n=f.detail(2),close=f.detail(3)
  d.box(0,.928,-.119,.115,.465,.081,steel,K.panel)
  d.box(0,1.056,-.095,.151,.059,.117,brass,K.bronze)
  d.beam([-.019,2.132,.121],[-.019,2.084,.267],.513,.036,teal,K.enamel)
  n.box(-.019,2.047,.267,.513,.046,.025,alloy,K.panel)
  for(const x of sides)n.tri([.222*x,2.127,.124],[.222*x,2.089,.254],[.222*x,2.016,.124],steel,K.panel)
  if(lite)return
  for(const s of sides){
    const x=.143*s
    n.post(x,1.273,.046,.047,.069,iron,8,K.rubber)
    close.post(x,1.277,.046,.049,.016,brass,6,K.bronze)
    n.rod([x,1.283,.046],[x,1.211,.046],.019,iron,K.rubber)
    const p=(i:number):Pt=>[x,1.211-.091*sin(PI*i/6),-.045+.091*cos(PI*i/6)]
    for(let i=0;i<6;i++)n.rod(p(i),p(i+1),.019,iron,K.rubber,6)
    n.rod(p(6),[x,.953,-.136],.019,iron,K.rubber)
  }
}
