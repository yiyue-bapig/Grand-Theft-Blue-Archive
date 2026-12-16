import {Build,K} from './geometry'
import {clamp,cos,mix,PI,sin,TAU,tint,type Pt,type XZ} from './math'
import {sides} from './craft'
import {contour,curve,shell,skin,sweep,turn} from './rides-forms'

const brass=0xe7ac54,cream=0xffedc3,red=0xbf3827,walnut=0x733722,ink=0x242e3b
type Coat=[number,number]
const gold:Coat=[brass,K.gold],cedar:Coat=[0xbb6b3f,K.wood],edge:Coat=[walnut,K.wood]
const cord:Coat=[0xe7c08a,K.cloth],dark:Coat=[ink,K.rubber],chrome:Coat=[0x9eacb9,K.car]

// A rib is specified by its sheer-line station, half-breadth and height.
// Spline interpolation lets both the rolled rim and the interior follow
// precisely the same curvature through the forefoot and rounded transom.
const stations:Pt[]=curve([
  [-1.724,.038,.506],[-1.687,.322,.503],[-1.644,.466,.482],[-1.544,.562,.454],[-1.325,.648,.417],
  [-1.034,.714,.382],[-.635,.753,.352],[-.236,.766,.342],[.153,.762,.348],
  [.563,.729,.377],[.906,.648,.436],[1.195,.525,.51],[1.46,.342,.594],
  [1.656,.147,.692],[1.748,.017,.759]
],39)
const fore=stations.findIndex(row=>row[0]>.89),aft=stations.findIndex(row=>row[0]>-1.26)-1
function rib(z:number):Pt{
  const i=Math.max(1,stations.findIndex(s=>s[0]>=z))
  const a=stations[i-1],b=stations[i]
  const t=clamp((z-a[0])/(b[0]-a[0]),0,1)
  return [z,mix(a[1],b[1],t),mix(a[2],b[2],t)]
}
function flank(st:Pt,s:number,t:number,gap=0):Pt{
  const [z,w,h]=st,u=1-t
  // The bottom remains broad but the turn of the bilge is rounded. The
  // forward part of the keel recedes beneath the upswept stem.
  const beam=w*(1-.061*u-.175*u*u-.132*u**7)
  return [s*(beam+gap),mix(-.23,h,t),z-u*(.056*z+.029*z*z)]
}
function plank(st:Pt,u:number,raise=0):Pt{
  const [z,w,h]=st
  return [u*w,h-.004+.036*(1-u*u)*Math.min(1,w/.32)+raise,z]
}

// Inlays follow the slope and crown of the actual deck. Each leaf is formed
// from two independently coloured facets around a fine central vein.
function bowRose(g:Build,paint:number){
  const center=1.208
  function point(x:number,z:number,y:number){
    const st=rib(center+z)
    return plank(st,x/st[1],y)
  }
  function polar(a:number,r:number,y:number){return point(cos(a)*r,sin(a)*r,y)}
  const rings=[.004,.052,.065,.173,.188,.195,.213,.224].map(r=>
    Array.from({length:32},(_,j)=>polar(TAU*j/32,r,.003)))
  skin(g,rings,[gold,[cream,K.plain],[paint,K.car],[tint(paint,.63),K.car],gold,edge,gold])
  for(let j=0;j<8;j++){
    const a=TAU*j/8,A=polar(a,.044,.006),C=polar(a,.176,.006),M=polar(a,.114,.01)
    for(const side of sides){
      const b=polar(a+.299*side,.112,.006)
      g.tri(A,b,M,side>0?brass:cream,K.gold)
      g.tri(b,C,M,side>0?0xfece78:brass,K.gold)
      const d=polar(a+.391*side,.164,.006),e=polar(a+.391*side,.124,.006)
      g.tri(d,e,polar(a+.308*side,.148,.006),cream,K.gold)
    }
  }
}

function deck(g:Build){
  for(const range of [stations.slice(0,aft+1),stations.slice(fore)]){
    const rows=Array.from({length:17},(_,i)=>range.map(st=>plank(st,-1+i*.125)))
    skin(g,rows,i=>[i%2?0xb76541:0xb05d39,K.wood],false)
    for(let j=1;j<16;j+=2){
      const u=-1+j*.125
      skin(g,[-.005,.005].map(d=>range.map(st=>plank(st,u+d,.001))),[edge],false)
    }
    const st=range[0][0]>0?range[0]:range[range.length-1]
    const top=Array.from({length:13},(_,i)=>plank(st,(i-6)/6))
    const lower=top.map(([x,,z]):Pt=>[x*.85,.082,z*.972])
    skin(g,[lower,top],[edge],false)
    sweep(g,top,.019,walnut,K.wood,6,.016,false,[0,1,0])
  }
  // Planked footwell with a dark caulk line separating each board.
  const span=stations.slice(aft,fore+1).filter((_,j)=>j%2===0||j===fore-aft)
  const strip=(u:number,y:number)=>span.map(([z,w]):Pt=>[w*.906*u,y,z*.972])
  skin(g,[strip(-1,.081),strip(1,.081)],[edge],false)
  for(let i=0;i<9;i++){
    const a=-.997+i*2/9
    skin(g,[strip(a,.089),strip(a+.212,.089)],[[i%2?0xe1a16e:0xd29261,K.wood]],false)
  }
}

function trailOrnament(g:Build,s:number){
  // Gilded scrolled tendril along the bow, fitted to the lapstrake shape.
  const wave=curve([[.514,.538,0],[.755,.577,0],[.944,.652,0],[1.115,.688,0],
    [1.208,.657,0],[1.184,.598,0],[1.122,.598,0],[1.126,.631,0]],32)
  const p=(z:number,h:number)=>flank(rib(z),s,h,.007)
  for(let i=0;i<wave.length-1;i++){
    const span=(j:number,d:number)=>{
      const [z,t]=wave[j]
      const a=wave[Math.max(j-1,0)],b=wave[Math.min(j+1,wave.length-1)]
      const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)
      const width=(.002+.014*sin(PI*j/(wave.length-1)))*d
      return p(z+dy*width/l,t-dx*width/l)
    }
    g.quad(span(i,-1),span(i,1),span(i+1,1),span(i+1,-1),brass,K.gold)
  }
  const tendril=Array.from({length:13},(_,j)=>p(1.174+.02*j,.659+.047*sin(j*.235)))
  sweep(g,tendril,t=>.006-.0045*t,brass,K.gold,4)
  for(const [z,h,rise]of [[.739,.577,.074],[.852,.61,-.076],[1.204,.684,.054],[1.318,.698,-.087]]){
    const leaf=Array.from({length:7},(_,i)=>{
      const t=i/6,x=z+.121*t,y=h+t*rise+.011*sin(PI*t),half=.015*sin(PI*t)+.0007
      return [flank(rib(x),s,y-half,.009),flank(rib(x),s,y,.014),flank(rib(x),s,y+half,.009)]
    })
    skin(g,leaf,(_,j)=>[j?cream:brass,K.gold],false)
  }
}

function railLine(g:Build,s:number){
  const knots=[-1.38,-.813,-.192,.451]
  for(let i=0;i<knots.length;i++){
    const z=knots[i]
    const anchor=flank(rib(z),s,.89,.033)
    g.oval(...anchor,.023,.022,.023,brass,K.gold,6,4)
    if(i>0){
      const loop=Array.from({length:11},(_,j)=>{
        const u=j/10
        return flank(rib(mix(knots[i-1],z,u)),s,.899-.127*4*u*(1-u),.038)
      })
      sweep(g,loop,.0098,0xebc9a2,K.cloth,5)
    }
  }
  for(const z of [-1.011,.214]){
    const [x,y]=flank(rib(z),s,.925,.086)
    sweep(g,curve([[x-.105*s,y+.074,z],[x-.036*s,y+.045,z],[x,y-.005,z],[x,y-.087,z]],6),
      .008,cream,K.cloth,5)
    const buff:Coat=[0xf4ddae,K.rubber],stripe:Coat=[red,K.rubber]
    turn(g,'y',[x,y-.146,z],[[-.12,.003],[-.116,.023],[-.096,.043],[-.079,.051],
      [-.059,.055],[.051,.055],[.073,.052],[.094,.041],[.104,.019],[.127,.015]],
      [buff,buff,buff,stripe,buff,stripe,buff,buff,cord],10)
  }
}

function cleats(g:Build){
  // The loose mooring line is one continuous spiral from inner end to cleat.
  const line=Array.from({length:64},(_,i):Pt=>{
    const a=i*TAU/16,r=.035+.00139*i,z=-1.495+r*cos(a)
    return [-.165+r*sin(a),rib(z)[2]+.041,z]
  })
  line.push([-.143,.478,-1.353],[-.268,.485,-1.348],[-.351,.509,-1.39],[-.352,.538,-1.475])
  sweep(g,line,.0108,0xf6c579,K.cloth,5)
  for(const s of sides){
    const f=g.at(s*.346,.448,-1.476)
    f.bevel(0,0,0,.087,.027,.143,0x925330,K.wood,.01)
    f.post(0,.023,0,.027,.061,brass,10,K.gold,.019)
    sweep(f,curve([[0,.095,-.088],[0,.079,-.049],[0,.075,0],[0,.078,.047],[0,.095,.088]],6),
      t=>.009+.009*sin(PI*t),brass,K.gold,6)
  }
}

export function hull(g:Build,paint:number){
  const both=(t:number,gap:number)=>[...stations.map(st=>flank(st,1,t,gap)),
    ...stations.slice().reverse().map(st=>flank(st,-1,t,gap))]
  const heights=[0,.14,.268,.368,.431,.456,.548,.674,.741,.764,.88,.909,.974,1]
  const enamel:Coat=[paint,K.car]
  skin(g,heights.map(t=>both(t,0)),[dark,dark,[0x572f30,K.wood],[red,K.wood],[cream,K.plain],
    enamel,enamel,enamel,gold,[tint(paint,.71),K.car],[0xad682b,K.gold],edge,edge])
  for(const s of sides){
    const hold=stations.slice(aft,fore+1)
    const lining=[.414,.55,.702,.729,.861,.879,1].map(t=>hold.map(st=>flank(st,s,t,-.052)))
    skin(g,lining,[edge,[0x99553b,K.wood],edge,[0xa65b3b,K.wood],edge,[0xb46944,K.wood]],false)
    const lip=hold.map(st=>flank(st,s,1,-.05))
    skin(g,[hold.map(st=>flank(st,s,1)),lip],[cedar],false)
    for(let j=1;j<hold.length-1;j+=3){
      const st=hold[j]
      sweep(g,[.51,.64,.815,.97].map(t=>flank(st,s,t,-.06)),.019,0x673324,K.wood,5)
    }
    trailOrnament(g,s)
    railLine(g,s)
    const light=g.at(.503*s,.48,.962)
    turn(light,'y',[0,0,0],[[-.028,.035],[.005,.052],[.026,.05],[.034,.045],[.058,.042],[.079,.031],[.085,.005]],
      [edge,gold,gold,[s>0?0xfe5842:0x57ebbe,K.lamp],[s>0?0xff8462:0x80f2ce,K.lamp],gold],12)
  }
  skin(g,[-1,1].map(s=>stations.map(st=>flank(st,s,0))),[dark],false)
  sweep(g,both(1,0),.033,0x793622,K.wood,8,.047,true,[0,1,0])
  sweep(g,both(.925,.009),.011,brass,K.gold,5,.016,true,[0,1,0])
  const stem=curve([[0,-.08,1.58],[0,.124,1.637],[0,.47,1.722],[0,.682,1.769],
    [0,.786,1.773],[0,.841,1.714],[0,.818,1.657],[0,.786,1.671]],18)
  sweep(g,stem,t=>.064-.032*t,0xab3926,K.wood,9,t=>.058-.041*t)
  for(const s of sides){
    sweep(g,stem.map(([x,y,z],i):Pt=>[s*(.064-.032*i/18),y,z]),.006,brass,K.gold,5)
  }
  deck(g)
  bowRose(g,paint)
  cleats(g)
}

function seating(g:Build){
  // A curved thwart with bentwood knees. The cushion has a soft crown and
  // overhanging sides, with the leather piping following the widest seam.
  const seat=g.at(0,0,-.313)
  for(const s of sides){
    const x=.448*s
    sweep(seat,curve([[x,.094,.114],[x,.203,.107],[x,.288,.074],[x,.316,-.013],
      [x,.273,-.105],[x,.09,-.101]],9),.025,walnut,K.wood,6,.036)
    seat.bevel(x,.085,.004,.092,.026,.313,0x783e2a,K.wood,.01)
  }
  shell(seat,[[0,.303,0,1.161,.331,.4],[0,.317,0,1.217,.376,.39],
    [0,.343,0,1.247,.403,.39],[0,.361,0,1.215,.382,.4]],[edge,cedar,[0xd98d58,K.wood]])
  const fabric:Coat=[0xd24b38,K.cloth]
  shell(seat,[[0,.35,.003,.876,.318,.49],[0,.364,.003,.96,.368,.42],
    [0,.392,.003,.976,.372,.44],[0,.414,.003,.962,.351,.43],
    [0,.439,.003,.885,.312,.46],[0,.446,-.002,.696,.268,.55],
    [0,.437,-.007,.514,.19,.81]],[[0x7f2f22,K.cloth],[0xa83d2d,K.cloth],fabric,fabric,
      [0xdc5942,K.cloth],[0xda553e,K.cloth]],28)
  sweep(seat,contour([0,.393,.003,.975,.378,.44],28),.0048,0xffd594,K.cloth,5,.006,true,[0,1,0])
  for(const s of sides){
    seat.oval(.541*s,.361,0,.022,.005,.022,brass,K.gold,7,3)
    const plinth=g.at(.517*s,.087,-1.023)
    plinth.bevel(0,0,0,.084,.195,.302,0x633125,K.wood,.022)
  }
  const berth=g.at(0,0,-1.052)
  shell(berth,[[0,.243,0,1.066,.304,.46],[0,.286,0,1.147,.39,.4],
    [0,.317,0,1.183,.407,.4],[0,.326,0,1.166,.379,.41]],[edge,cedar,cedar],20)
  for(let i=0;i<4;i++)berth.bevel(0,.326,-.131+.086*i,1.085,.018,.081,
    i%2?0xc3754c:0xb56c46,K.wood,.006)
  // The life buoy and its grab line share one swept section; the line
  // touches the rubber body at the four white bands.
  const ring=berth.at(.294,.388,.022,.312)
  const circles=Array.from({length:40},(_,j):Pt[]=>{
    const a=j*TAU/40
    return Array.from({length:8},(_,k):Pt=>{
      const b=k*TAU/8,r=.173+.042*cos(b)
      return [r*cos(a),.042*sin(b),r*sin(a)]
    })
  })
  skin(ring,circles,i=>i%10<2?[cream,K.rubber]:[0xe94b2e,K.rubber],true,true)
  const line=Array.from({length:40},(_,i):Pt=>{
    const a=i*TAU/40,r=.227-.025*cos(4*a-.58)
    return [r*cos(a),0,r*sin(a)]
  })
  sweep(ring,line,.0065,cream,K.cloth,5,.0065,true,[0,1,0])
}

function stern(g:Build,paint:number){
  const lantern=g.at(.346,.477,-1.328)
  // The lantern's pagoda cap and turned foot are deliberately low enough
  // to pass below the cross-bracing beneath the centre of the lotus bridge.
  const lacquer:Coat=[paint,K.car],glass:Coat=[0xffbe58,K.lamp]
  turn(lantern,'y',[0,0,0],[[-.075,.035],[-.005,.061],[.028,.049],[.055,.021],[.294,.017],
    [.326,.048],[.345,.093],[.362,.096],[.373,.079],[.384,.075],[.419,.082],[.484,.082],
    [.515,.074],[.529,.076],[.539,.099],[.558,.122],[.572,.117],[.579,.085],
    [.613,.046],[.638,.028],[.647,.032],[.671,.021],[.687,.0003]],
    [edge,gold,gold,edge,gold,lacquer,gold,edge,glass,glass,glass,glass,glass,edge,
      lacquer,gold,lacquer,lacquer,lacquer,gold,gold,gold],12)
  for(let i=0;i<6;i++){
    const a=i*TAU/6
    lantern.rod([.081*cos(a),.358,.081*sin(a)],[.081*cos(a),.537,.081*sin(a)],.006,walnut,K.wood,5)
  }
  // Brackets belong to the transom. Only the motor turns about the pin.
  const drive=g.at(0,0,-1.712)
  for(const s of sides){
    drive.bevel(s*.104,.117,.098,.037,.245,.116,0x35404d,K.car,.011)
    drive.tube([s*.103,.186,.122],[s*.152,.186,.122],.025,.022,brass,8,K.gold)
    drive.rod([s*.102,.162,.105],[0,.164,.047],.016,ink,K.car,6)
  }
  drive.post(0,.11,.039,.042,.105,brass,9,K.gold)
}

export function outboard(drive:Build,paint:number){
  const lacquer:Coat=[paint,K.car]
  shell(drive,[[0,-.183,-.024,.088,.123,.69],[0,.014,-.013,.13,.14,.58],
    [0,.14,.021,.167,.21,.5],[0,.23,.021,.274,.218,.52]],[dark,dark,[0x4c5660,K.car]],16)
  shell(drive,[[0,.203,0,.245,.17,.56],[0,.231,0,.339,.226,.54],
    [0,.298,-.009,.371,.242,.55],[0,.37,-.015,.382,.266,.52],
    [0,.392,-.016,.38,.263,.52],[0,.424,-.011,.37,.244,.52],
    [0,.461,0,.327,.218,.56],[0,.485,0,.25,.168,.69],[0,.491,0,.12,.106,.79]],
    [dark,lacquer,lacquer,[cream,K.plain],lacquer,lacquer,lacquer,lacquer],20)
  for(const s of sides){
    for(let j=0;j<3;j++)drive.bevel(s*(.034+j*.034),.267,-.131+j*.002,.017,.064,.021,0x192939,K.rubber,.006)
    drive.rod([s*.133,.387,-.137],[s*.133,.391,.087],.006,brass,K.gold,5)
  }
  drive.bevel(0,-.072,-.046,.206,.015,.249,ink,K.car,.006)
  drive.tube([0,-.147,.059],[0,-.147,-.134],.036,.05,ink,10,K.car)
  drive.tube([0,-.147,-.133],[0,-.147,-.166],.037,.019,brass,8,K.gold)
  drive.beam([0,-.17,-.011],[0,-.225,-.077],.031,.073,ink,K.rubber)
  drive.oval(0,.431,-.135,.052,.025,.008,brass,K.gold,10,4)
}

export const dialTilt=.414,dialY=.724,dialZ=.44,dialX=.096
function gauges(g:Build){
  const c=cos(dialTilt),s=sin(dialTilt)
  for(const sign of sides){
    const point=(r:number,a:number,h:number):Pt=>[sign*dialX+sin(a)*r,dialY+r*cos(a)*s+h*c,dialZ+r*cos(a)*c-h*s]
    const profile:XZ[]=[[.074,-.022],[.079,-.01],[.081,.014],[.077,.026],[.069,.031],
      [.064,.026],[.064,.02],[.059,.019],[.002,.019]]
    const rings=profile.map(([r,h])=>Array.from({length:24},(_,j)=>point(r,TAU*j/24,h)))
    skin(g,rings,[dark,dark,gold,gold,chrome,dark,[0xd5b889,K.lamp],[0xffedbe,K.lamp]])
    for(let j=-10;j<=10;j++){
      const a=j*.216,d=j%2?.015:.033,inner=j%2?.049:.041
      const warn=sign<0?j<-7:Math.abs(j)>8
      g.quad(point(inner,a-d,.0197),point(.055,a-d,.0197),point(.055,a+d,.0197),point(inner,a+d,.0197),warn?red:ink)
    }
    // The speed dial uses tiny inlaid 0–40 km/h indices. Individual dial
    // markings avoid extra texture slots in the campus sign atlas.
    const flat=(x:number,y:number):Pt=>[sign*dialX-x,dialY+y*s+.020*c,dialZ+y*c-.020*s]
    if(sign<0)for(let i=0;i<=4;i++){
      const a=2.16-1.08*i,x=-.032*sin(a),y=.032*cos(a)
      const glyphs=[0x3f,0x06,0x5b,0x4f,0x66]
      for(let j=0;j<=(i?1:0);j++){
        const glyph=glyphs[j?0:i]
        for(let n=0;n<7;n++)if(glyph&(1<<n)){
          const horizontal=n%3===0,w=horizontal?.003:.00062,h=horizontal?.00063:.0026
          const u=x+(i?(j?.0045:-.0045):0)+[0,.003,.003,0,-.003,-.003,0][n]
          const v=y+[.005,.0025,-.0025,-.005,-.0025,.0025,0][n]
          g.quad(flat(u-w,v-h),flat(u+w,v-h),flat(u+w,v+h),flat(u-w,v+h),ink)
        }
      }
    }else{
      for(const side of sides){
        g.tri(flat(.013*side,-.008),flat(.032*side,.008),flat(.029*side,-.013),side>0?0x398772:red)
        g.tri(flat(0,.031),flat(.005*side,.023),flat(0,.021),brass,K.gold)
      }
    }
    const cap=profile[5]
    for(const x of [-1,1])g.oval(...point(cap[0]+.009,x*PI/2,.029),.004,.004,.004,cream,K.car,5,3)
  }
}

function cabinet(g:Build,paint:number){
  const lacquer:Coat=[paint,K.car],deep:Coat=[tint(paint,.67),K.car],ivory:Coat=[cream,K.plain]
  // Bent veneered pedestal sweeps towards the pilot and broadens into a
  // rounded dash. The hood falls away from the angled instrument faces.
  shell(g,[[0,.089,.596,.421,.367,.56],[0,.114,.596,.442,.368,.55],
    [0,.151,.599,.407,.317,.57],[0,.185,.599,.348,.278,.58],
    [0,.351,.587,.298,.214,.6],[0,.454,.555,.321,.234,.6],
    [0,.506,.517,.384,.312,.61],[0,.535,.492,.48,.394,.62],
    [0,.559,.486,.536,.453,.6],[0,.615,.475,.586,.465,.57,.055],
    [0,.632,.478,.588,.467,.58,.067],[0,.674,.489,.578,.458,.6,.16],
    [0,.723,.53,.511,.347,.57,.214],[0,.756,.595,.429,.216,.66,.226],
    [0,.773,.621,.337,.149,.74,.182],[0,.78,.632,.254,.097,.85,.128]],
    [edge,gold,edge,deep,lacquer,lacquer,gold,edge,cedar,gold,lacquer,lacquer,lacquer,lacquer,lacquer],24)
  // Ivory panel, raised lip and a wood-and-brass wheel boss.
  shell(g,[[0,.616,.408,.394,.202,.54,.425],[0,.697,.44,.43,.227,.52,.43],
    [0,.721,.44,.414,.218,.52,.436],[0,.725,.44,.39,.194,.52,.439]],[edge,gold,ivory],18)
  gauges(g)
  g.tube([0,.621,.323],[0,.674,.11],.055,.028,0x73818b,12,K.car)
  g.tube([0,.634,.266],[0,.644,.223],.069,.045,brass,14,K.gold)
  for(const s of sides){
    g.rod([s*.073,.126,.398],[s*.229,.126,.398],.016,brass,K.gold)
    g.rod([s*.151,.101,.433],[s*.151,.124,.398],.012,0x594036,K.car)
    g.tube([s*.154,.594,.288],[s*.154,.594,.347],.015,.014,ink,7,K.rubber)
    g.oval(s*.154,.591,.278,.015,.014,.015,s>0?0xeb422c:0x67d2ba,K.lamp,9,5)
    g.oval(s*.154,.594,.289,.021,.021,.022,brass,K.gold,9,4)
  }
  // Side-mounted throttle lever with a lacquered knob.
  g.tube([-.275,.607,.437],[-.314,.607,.437],.04,.031,brass,12,K.gold)
  for(let j=-3;j<=3;j++){
    const a=j*.215+.379
    g.rod([-.314,.607+.039*cos(a),.437+.039*sin(a)],[-.314,.607+.05*cos(a),.437+.05*sin(a)],.0026,j===0?red:cream,K.plain,4)
  }
}
export function throttle(g:Build){
  g.tube([0,0,0],[.001,.115,.066],.013,.009,0xaebac0,8,K.car)
  g.oval(.001,.12,.068,.027,.032,.027,0xb93927,K.car,10,6)
  g.tube([0,.086,.049],[.001,.096,.054],.015,.016,brass,8,K.gold)
}

export function fittings(g:Build,paint:number,articulated=false){
  seating(g)
  cabinet(g,paint)
  stern(g,paint)
  if(!articulated){
    outboard(g.at(0,0,-1.712),paint)
    throttle(g.at(-.312,.607,.437))
  }
}

export function pointer(g:Build,rudder:boolean){
  g.tri([-.004,0,0],[.004,0,0],[0,0,.052],rudder?0x194c54:red)
  g.tri([-.005,0,0],[.005,0,0],[0,0,-.015],brass,K.gold)
  g.post(0,-.001,0,.007,.005,ink,9,K.car)
}

export function helm(g:Build,paint:number){
  const wood:Coat=[0x692f1c,K.wood]
  turn(g,'z',[0,0,0],[[0,.21],[-.011,.213],[-.018,.229],[-.014,.24],[-.005,.245],
    [.004,.245],[.014,.24],[.018,.229],[.011,.215]], [wood,wood,wood,wood,gold,wood,wood,wood,wood],36,true)
  for(let i=0;i<3;i++){
    const a=TAU*i/3+.45
    for(const s of sides){
      sweep(g,[.03,.082,.142,.216].map((r,j):Pt=>{
        const theta=a+s*[.4,.197,.153,.164][j]
        return [r*cos(theta),r*sin(theta),.018*(1-j/3)]
      }),t=>.012-.004*t,brass,K.gold,6)
    }
    g.rod([.209*cos(a-.177),.209*sin(a-.177),.002],[.209*cos(a+.177),.209*sin(a+.177),.002],.009,brass,K.gold,6)
  }
  turn(g,'z',[0,0,0],[[.026,.039],[.018,.055],[-.014,.055],[-.028,.048],
    [-.031,.041],[-.036,.034],[-.041,.006]], [chrome,gold,gold,gold,[paint,K.car],[paint,K.car]],16)
  g.oval(0,0,-.043,.012,.012,.005,brass,K.gold,8,4)
}
