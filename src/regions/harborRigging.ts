import {Build,K} from '../geometry'
import {sides} from '../craft'
import {PI,half,TAU,sin,cos,tint,blend,type Pt} from '../math'
import {compact,lite} from '../build-mode'
import {sweep,spin} from './harborForms'
import {inset} from './detail-cabinet'
import {lip,recess} from './harborRelief'

const iron=0x354650,blue=0x376975,seal=0x182c35,steel=0x92a5a2,
  cream=0xf8e2b7,amber=0xe8a93e,inkBlue=0x415866,vermilion=0xdc593f

// A gland, a retaining ring and the exposed head of the axle. There is a
// different depth between the dark centre, turned edge and fasteners.
function bearing(g:Build,r:number,paint:number){
  const a=g.detail(2),n=lite?9:15
  g.tube([0,0,-r*.16],[0,0,r*.044],r,r*.991,seal,n,K.panel)
  lip(g.at(0,0,r*.022),r,r*.683,r*.197,paint,n)
  a.tube([0,0,0],[0,0,r*.211],r*.477,r*.408,steel,9,K.car)
  if(compact)return
  a.tube([0,0,r*.206],[0,0,r*.325],r*.3,r*.264,iron,6,K.panel,true,false)
  if(!lite)for(let i=0;i<6;i++){
    const x=.824*r*cos(i*TAU/6),y=.824*r*sin(i*TAU/6)
    g.detail(3).tube([x,y,.203*r],[x,y,.286*r],r*.074,r*.063,cream,6,K.car,true,false)
  }
}

function wheelhouse(f:Build){
  const g=f.at(-1.125,0,0,-half).detail(1),a=g.detail(2)
  // Windscreen, deep shade, demisting grille and a lower hinged service
  // panel. The lower window line stays clear of the ladder at the stern.
  g.box(0,1.926,.146,1.593,.071,.328,iron,K.panel)
  g.box(0,.552,.027,1.42,.089,.093,steel,K.car)
  g.box(0,.599,.012,.047,1.343,.067,seal,K.rubber)
  for(const k of sides){
    const x=.318*k
    a.box(x,1.851,.027,.492,.049,.099,seal,K.rubber)
    a.beam([x-.108,1.876,.092],[x+.134,1.034,.091],.027,.034,iron,K.car)
    a.beam([x+.062,1.244,.111],[x+.194,.779,.111],.049,.026,seal,K.rubber)
    a.beam([.611*k,1.744,.011],[.611*k,1.934,.23],.037,.047,steel,K.car)
    if(!compact){
      inset(a,x,.673,.008,.487,.074,0x466976,K.coloredGlass)
      a.tube([x-.108,1.876,.039],[x-.108,1.876,.132],.044,.039,steel,6,K.car)
    }
    const side=f.at(0,0,k*.699,k>0?0:PI).detail(2)
    side.box(0,1.903,.051,2.32,.064,.114,iron,K.panel)
    side.box(0,.574,.044,2.319,.053,.128,steel,K.car)
    if(!lite){
      const door=side.at(-.62*k,.611,.036)
      for(const s of sides)door.box(.44*s,0,0,.033,1.291,.051,iron,K.car)
      door.box(.338*k,.263,.037,.059,.303,.031,steel,K.car)
      door.box(.338*k,.279,.063,.031,.244,.056,seal,K.rubber)
    }
  }
  recess(a,0,.099,.071,1.044,.339,.037,.037,blue,iron)
  for(let i=0;i<3;i++){
    const y=.169+.087*i
    a.quad([-.459,y,.112],[.459,y,.112],[.459,y+.051,.081],[-.459,y+.051,.081],steel,K.car)
  }
}

export function craneFinish(g:Build){
  const a=g.detail(1),d=g.detail(2)
  wheelhouse(g.at(-1.841,5.618,1.032))
  // Slewing ring at the top of the pedestal. Stepped seal, inspection
  // covers and a return feed leave all the original deck clearance intact.
  spin(a,[[1.645,4.577],[1.736,4.621],[1.741,4.737],[1.694,4.764]],iron,K.panel,lite?14:24)
  spin(d,[[1.535,4.861],[1.586,4.877],[1.591,4.959],[1.526,4.97]],steel,K.car,lite?14:24)
  const bolts=compact?7:14
  for(let i=0;i<bolts;i++){
    const f=d.at(0,4.682,0,TAU*(i+.5)/bolts)
    f.tube([0,0,1.675],[0,0,1.777],.065,.051,amber,6,K.car,true,false)
  }
  a.rod([-.807,7.439,-.978],[-.807,7.439,.978],.173,steel,K.car,8)
  for(const k of sides){
    const face=g.at(0,0,0,k>0?0:PI)
    const cabinet=face.detail(2).at(-.027,1.686,1.192)
    recess(cabinet,0,0,.007,.929,.352,.042,.036,steel,seal)
    for(let i=0;i<3;i++)inset(cabinet,0,.068+.079*i,.022,.768,.026,steel,K.panel)
    // An uninterrupted line follows the contour of the return elbow. Only
    // the collars are separate, so a glancing view sees a round conduit.
    const u=face.at(k*1.124,0,.813).detail(2)
    u.rod([0,3.362,0],[0,3.854,0],.064,blue,K.panel,7)
    sweep(u,t=>[.277*k*(1-cos(t*half)),3.382-.311*sin(t*half),0],lite?4:7,.064,blue,K.panel,lite?4:6)
    u.rod([.254*k,3.071,0],[.264*k,2.46,0],.067,blue,K.panel,7)
    u.rod([.25*k,2.507,0],[.25*k,2.507,-.238],.079,steel,K.car,6)
    u.rod([0,3.838,0],[0,3.838,-.264],.068,steel,K.car,6)
    const plate=a.at(-.807,7.439,.984*k,k>0?0:PI)
    plate.tri([-.638*k,.405,-.043],[.461*k,.412,-.026],[-.011,-.451,-.088],iron,K.panel)
    bearing(plate,.267,amber)
    // Tapered bridge plates at truss nodes, with close-up joint pins.
    for(let i=1;i<12;i+=compact?4:2){
      const t=i/12,x=-.805-15.765*t,y=7.416+4.667*t,z=k*(.887-.366*t)
      const p=d.at(x,y,z,k>0?0:PI)
      p.tri([-.426*k,.257,0],[.07*k,-.164,.013],[.323*k,-.012,0],inkBlue,K.car)
      if(!lite){
        p.tube([0,.02,-.067],[0,.02,.036],.053,.047,steel,7,K.car)
        p.tube([0,.02,.029],[0,.02,.061],.031,.027,iron,6,K.bronze,true,false)
      }
    }
    bearing(a.at(-16.53,12.224,.518*k,k>0?0:PI),.343,steel)
    bearing(d.at(3.408,7.863,k*1.096,k>0?0:PI),.308,iron)
    const hook=d.at(-16.635,4.651,.261*k)
    hook.post(0,-.017,0,.069,.116,iron,7,K.panel,.046)
    if(!compact)hook.tube([0,.057,0],[0,.104,0],.071,.067,steel,7,K.car)
  }
  // Cable drum and loose end returning along the top of the boom.
  const drum=a.at(-.104,12.963,0)
  drum.tube([0,0,-.459],[0,0,.459],.264,.264,seal,lite?10:16,K.panel)
  drum.rod([-.038,.257,0],[-16.426,-.388,0],.033,iron,K.car,6)
  drum.rod([-16.426,-.737,-.324],[-16.426,-.737,.324],.227,steel,K.car,10)
  drum.tube([-16.426,-.737,-.109],[-16.426,-.737,.109],.351,.351,iron,lite?10:18,K.panel)
  for(const k of sides){
    drum.tube([0,0,k*.199],[0,0,k*.294],.376,.356,amber,lite?10:16,K.panel)
    drum.tube([0,0,k*.298],[0,0,k*.705],.134,.134,steel,7,K.car)
    drum.detail(2).tube([0,0,k*.692],[0,0,k*.762],.167,.127,iron,6,K.panel)
  }
  if(!lite)for(let j=-2;j<=2;j++)drum.detail(3).tube([0,0,j*.07-.027],[0,0,j*.07+.027],.275,.276,steel,14,K.car,false)
}

export function containerFinish(g:Build,hue:number){
  const tone=tint(hue,.71),edge=blend(hue,cream,.317)
  for(const sign of sides){
    const side=g.at(0,0,1.208*sign,sign>0?0:PI).detail(2)
    // Pressed air vent and socket castings on the corrugated shell.
    const vent=side.at(2.085,1.992,.053)
    vent.box(0,0,0,.763,.268,.067,tone,K.panel)
    recess(vent,0,.016,.039,.712,.239,.026,.033,edge,seal)
    for(let i=0;i<3;i++){
      const y=.063+i*.059
      vent.quad([-.317,y,.078],[.317,y,.078],[.317,y+.039,.045],[-.317,y+.039,.045],steel,K.car)
    }
    const end=g.at(2.9695*sign,0,0,sign*half).detail(2)
    for(const k of sides){
      for(const y of [.025,2.391])recess(side,2.884*k,y,.085,.141,.089,.018,.017,steel,seal)
      // Cam locks swing over the two existing operating handles.
      const latch=end.at(k*.584,.823,.17)
      latch.box(0,0,.037,.087,.144,.048,iron,K.panel)
      latch.tube([0,.068,.043],[0,.068,.092],.025,.022,steel,7,K.car)
      if(compact)continue
      latch.box(k*.144,.114,-.062,.084,.124,.041,steel,K.car)
      inset(latch,k*.144,.144,-.038,.054,.047,vermilion,K.enamel)
      for(const y of [.41,1.468,2.104]){
        const p=end.at(k*1.113,y,.099)
        p.box(-k*.052,0,0,.214,.099,.082,tone,K.panel)
        p.post(0,-.032,.052,.034,.161,steel,6,K.car)
        if(!lite)p.tube([-k*.106,.048,.039],[-k*.106,.048,.053],.017,.014,cream,6,K.car)
      }
    }
    if(!lite){
      // Two dark forklift pockets returned into the lower side rail.
      for(const k of sides)recess(side,k*.983,.019,.068,.452,.084,.022,.018,steel,seal)
    }
  }
}
