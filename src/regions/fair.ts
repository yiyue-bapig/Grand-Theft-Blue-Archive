import type {City} from '../city'
import {Build,K} from '../geometry'
import {sides,lantern} from '../craft'
import {PI,TAU,half,cos,sin,type Pt} from '../math'
import {rosette} from '../ornament'
import {boothBack} from './chamberFinish'
import {ringFace} from './eastCarve'
import {spin,sweep} from './harborForms'
import {awning} from './marketHouses'
import {arch,clipped,disk,mould,panel,turnProfile,bezier,sweep as cord} from './marketCarving'

const brass=0xe2b368,copper=0xb27249,iron=0x263948,jade=0x196964,cream=0xffedc3
const red=0xc53e2f,walnut=0x65352c,apricot=0xf89651,cyan=0x87ece7
const bronzeTint=0xcc9457

// Fit both signs with a stepped frame and a pair of captive corner shoes.
// The water station has a cool enamel edge, the game stall a carved one.
function rimLight(g:Build,w:number,h:number,water:boolean){
  const f=g.detail(1),d=g.detail(2)
  const tone=water?0x297273:0x872922
  mould(f,clipped(w-.009,h-.008,.067),-.029,.058,.031,tone,water?K.enamel:K.lacquer,true)
  mould(f,clipped(w-.034,h-.031,.057),.001,.015,.006,brass,K.bronze,true)
  for(const i of sides){
    const a=d.at(i*(w*.5+.031),0,0)
    panel(a,clipped(.087,h*.655,.033),.012,-.103,tone,water?K.enamel:K.lacquer)
    for(const j of sides){
      a.tube([0,j*h*.227,0],[0,j*h*.227,.037],.022,.019,brass,6,K.bronze)
      if(water)f.box(i*w*.412,j*(h*.5-.025),.013,.139,.017,.019,cyan,K.lamp)
      else mould(d,[[i*w*.355,j*(h*.5-.01)],[i*w*.379,j*(h*.5+.028)],
        [i*w*.424,j*(h*.5+.028)],[i*w*.444,j*(h*.5-.01)]],.001,.024,.014,brass,K.gold)
    }
    a.bevel(0,-.07,.019,.058,.14,.022,water?cyan:apricot,K.lamp,.008)
  }
}

// A narrow brass inlay at foot level. Its open end points at the apparatus.
// No new ground surface, so stairs and the existing footstep sounds are preserved.
function station(g:Build,accent:number){
  const a=g.detail(1)
  const rim=(r:number,u:number):Pt=>[r*sin(u),0,r*cos(u)]
  for(let i=0;i<40;i++){
    if(i===19||i===20)continue
    const s=i*TAU/40,t=(i+1)*TAU/40
    a.quad(rim(.475,s),rim(.475,t),rim(.512,t),rim(.512,s),i%10<2?accent:brass,K.bronze)
    a.quad(rim(.432,s),rim(.432,t),rim(.445,t),rim(.445,s),jade,K.enamel)
  }
  for(const side of sides){
    a.quad([0,0,-.534],[0,0,-.456],[.099*side,0,-.393],[.099*side,0,-.445],brass,K.gold)
    a.flat(side*.499,.001,0,.111,.059,accent,K.enamel)
  }
}

// Distinct ceramic silhouettes. The hollow mouth and rolled glaze on the
// rim remain visible when looking down at the targets in first person.
function bottle(f:Build,color:number,h:number,shape:number){
  const shoulder=shape===1?.117:shape===2?.096:.106,lip=shape===1?.066:.056
  spin(f,[[0,.01],[.093,.01],[.119,.044],[.121,.135],[shoulder,.188],
    [shoulder*.647,shape===1?.211:.235],[.047,.26],[.044,.34],[lip,.354],[lip-.001,.38],[.034,.38],
    [.033,.31,walnut],[0,.302,iron]],color,K.enamel,14,h)
  const d=f.detail(2)
  d.post(0,.344*h,0,.055*h,.016*h,brass,14,K.gold)
  d.post(0,.069*h,0,.123*h,.019*h,brass,14,K.bronze)
  d.tube([0,.148*h,.109*h],[0,.148*h,.125*h],.049*h,.046*h,cream,10,K.enamel)
  const ink=shape===1?jade:red
  const stamp=d.at(0,.149*h,.128*h)
  for(let j=0;j<5;j++){
    const t=TAU*j/5
    const p=(r:number,s:number):Pt=>[h*(r*sin(t)+s*cos(t)),h*(r*cos(t)-s*sin(t)),0]
    stamp.quad(p(.005,0),p(.022,.011),p(.036,0),p(.022,-.011),ink,K.lacquer)
  }
  stamp.oval(0,0,.001,.008,.008,.004,brass,K.gold,6,3)
  const r=h*.122
  for(let j=0;j<20;j++){
    const p=(k:number,dy:number):Pt=>[r*sin(k*TAU/20),h*(.105+.011*sin(k*PI*.5)+dy),r*cos(k*TAU/20)]
    d.quad(p(j,0),p(j+1,0),p(j+1,.009),p(j,.009),cream,K.enamel)
  }
  if(shape===1)d.post(0,.277*h,0,.048*h,.014*h,brass,12,K.gold)
}

// Five prizes share a ceramic body, but the gaze, glaze and accessories are
// particular to each. Paint follows the curved face rather than floating dots.
function lucky(f:Build,i:number,color:number){
  const rabbit=Math.abs(i)===1
  const d=f.detail(2),paint=rabbit?0xffe6cc:0xf9ecd5
  spin(f,[[.084,0],[.126,.025],[.132,.091],[.095,.197],[.076,.227]],paint,K.enamel,14)
  f.oval(0,.286,0,.157,.137,.134,paint,K.enamel,16,9)
  for(const s of sides){
    if(rabbit){
      f.oval(s*.077,.462,-.009,.052,.132,.045,paint,K.enamel,10,6)
      d.oval(s*.077,.476,.026,.027,.093,.013,0xe98874,K.enamel,9,5)
    }else{
      f.tube([s*.094,.359,-.019],[s*.128,.484,-.031],.064,.008,paint,8,K.enamel)
      d.tri([s*.073,.39,.031],[s*.141,.379,.024],[s*.125,.462,-.013],0xeb9073)
      for(const y of [.242,.267])d.rod([s*.093,y,.105],[s*.163,y-.006,.118],.005,walnut,K.wood,4)
    }
    if(i===-2||i===1&&s===1)mould(d,arch(.06*s,.294,.023,.018,7),.127,.01,.004,iron,K.lacquer)
    else{
      d.oval(.059*s,.301,.122,.015,.023,.009,iron,0,7,5)
      d.oval(.059*s-.003,.309,.131,.005,.006,.003,cream,K.lamp,6,3)
    }
    d.oval(.09*s,.265,.109,.023,.012,.01,0xf08f77,K.lacquer,7,4)
    d.oval(.067*s,.038,.092,.054,.041,.06,paint,K.enamel,9,5)
    const beckon=!rabbit&&i!==0&&s===i/2
    if(beckon){
      d.oval(.161*s,.183,.047,.054,.102,.059,paint,K.enamel,10,6)
      d.oval(.179*s,.285,.048,.054,.059,.05,paint,K.enamel,9,5)
      d.oval(.179*s,.276,.096,.026,.019,.009,0xd97461,K.enamel,8,4)
      for(let j=-1;j<=1;j++)d.oval(.178*s+.019*j,.304,.092,.007,.009,.005,0xe99173,K.enamel,6,3)
    }else d.oval(.112*s,s>0?.159:.107,.079,.044,.071,.046,paint,K.enamel,8,6)
    mould(d,arch(.015*s,.255,.016,.013,6,PI,TAU),.134,.005,.002,walnut,K.enamel)
  }
  f.post(0,.174,0,.108,.039,color,14,K.lacquer)
  d.oval(0,.268,.133,.016,.011,.008,walnut,K.enamel,8,4)
  if(rabbit){
    for(const j of sides)d.oval(.043*j,.184,.111,.046,.031,.027,color,K.lacquer,9,5)
    d.oval(0,.184,.124,.025,.024,.021,brass,K.gold,8,4)
    if(i<0){
      d.tube([-.13,.069,.139],[.097,.137,.138],.009,.051,0xee8132,10,K.enamel)
      for(let j=-1;j<=1;j++)d.tube([.093,.137,.138],[.163,.148+.049*j,.146],.023,.005,0x5f9c54,7,K.enamel)
    }else{
      const fan=d.at(-.081,.087,.134)
      for(let j=0;j<8;j++){
        const t=.563+j*.264,v=t+.264
        fan.tri([0,0,0],[.14*cos(t),.14*sin(t),.011],[.14*cos(v),.14*sin(v),.011],j%2?0xe88651:cream,K.enamel)
      }
      mould(fan,arch(0,0,.139,.139,12,.563,2.675),.01,.014,.003,brass,K.gold)
    }
  }else{
    for(const side of sides){
      const patch=(a:number,b:number):Pt=>[side*.158*cos(a)*sin(b),.286+.138*sin(a),.135*cos(a)*cos(b)]
      for(let x=0;x<5;x++)for(let y=0;y<5;y++){
        const v=(k:number,j:number)=>patch(.461+k*.167+.193*sin(j*1.533+k*.672),.137+j*.294+.112*sin(j+k))
        d.quad(v(x,y),v(x,y+1),v(x+1,y+1),v(x+1,y),side<0?0x593c32:0xd69055,K.lacquer)
      }
    }
    d.oval(0,.143,.127,.042,.041,.034,brass,K.gold,9,5)
    d.box(0,.136,.16,.066,.006,.005,walnut,K.lacquer)
    if(i===0){
      const hat=d.at(0,.396,-.025)
      turnProfile(hat,1,[[0,.122,brass,K.gold],[.021,.116,red,K.lacquer],
        [.064,.078,red,K.lacquer],[.083,.049,brass,K.gold],[.089,0,brass]],12)
      hat.oval(0,.106,0,.028,.029,.03,brass,K.gold,8,5)
      d.oval(0,.086,.155,.114,.033,.051,brass,K.gold,14,6)
      for(const j of sides)d.oval(.098*j,.101,.152,.03,.048,.047,brass,K.gold,8,5)
    }else{
      const coin=d.at(-.052*i,.12,.126)
      coin.tube([0,0,0],[0,0,.028],.064,.062,brass,14,K.gold)
      coin.box(0,-.017,.03,.034,.034,.007,walnut,K.bronze)
      mould(coin,disk(0,0,.052,14),.028,.006,.004,cream,K.gold,true)
    }
  }
}

function prizeWall(f:Build){
  const d=f.detail(2),jadeDark=0x123f41
  // A night-sky frieze and small raised moons frame the individual prizes.
  for(let i=-2;i<=2;i++){
    const g=f.at(.481*i,1.487,-.389,0,1)
    const h=Math.abs(i)===1?.51:.441
    const outline=(r:number):[number,number][]=>[[r,0],...arch(0,h,r,r,15),[-r,0]]
    const back=g.at(0,.271,0)
    panel(back,clipped(.426,.619,.062),.009,-.022,i%2?0x286565:jadeDark,K.lacquer)
    mould(g,outline(.208),.011,.016,.004,brass,K.bronze)
    const moon=g.at(0,h+.029,.014)
    for(let j=0;j<9;j++){
      const t=TAU*j/9
      const p=(r:number,v:number):Pt=>[r*sin(t+v),r*cos(t+v),.01]
      moon.quad(p(.098,-.195),p(.143,0),p(.098,.195),p(.075,0),i===0?0xf6d281:0x579387,K.enamel)
    }
    const foot=d.at(.481*i,1.356,-.091)
    foot.bevel(0,-.024,.025,.216,.052,.019,jadeDark,K.lacquer,.009)
    for(let j=-1;j<=1;j++)foot.oval(j*.041,.002,.039,.012,.012,.007,brass,K.gold,6,3)
  }
  for(const s of sides){
    const u=f.at(s*1.315,1.802,-.348,0,2)
    for(let j=0;j<3;j++){
      const y=.117*j-.117
      mould(u,arch(-.013*s,y,.103,.134,9),.012,.012,.004,j===1?brass:0x73a894,K.bronze)
    }
    const tassel=f.at(s*1.288,2.567,.087,0,2)
    tassel.rod([0,.162,0],[0,.162,.478],.018,brass,K.bronze)
    tassel.rod([0,.162,0],[0,-.222,0],.012,walnut,K.cloth)
    tassel.oval(0,-.218,0,.063,.065,.059,brass,K.gold,9,5)
    turnProfile(tassel.at(0,-.464,0),1,[[0,.074,red,K.cloth],[.032,.063,red,K.cloth],
      [.182,.027,brass,K.gold],[.218,.038,brass,K.gold],[.221,0,brass]],10)
    for(let j=0;j<6;j++){
      const alpha=j*1.047
      tassel.rod([.022*sin(alpha),-.287,.022*cos(alpha)],[.079*sin(alpha),-.48-.016*sin(j*3),.079*cos(alpha)],.009,0xf58d57,K.cloth,4)
    }
    d.bevel(1.531*s,.166,.646,.124,.526,.053,walnut,K.lacquer,.012)
    for(const y of [.232,.623])d.tube([1.531*s,y,.662],[1.531*s,y,.689],.037,.025,brass,8,K.gold)
  }
}

function ringStand(city:City){
  const f=city.g.at(-63.04,.016,-109.55,.245),d=f.detail(1),s=f.detail(2)
  station(f.at(0,.009,1.95),red)
  // Display cases and the deep shelf have a solid footprint. The pitched
  // canvas uses the same wind, seams and fabric bands as the adjoining stalls.
  f.bevel(0,.041,0,3.19,.723,1.264,walnut,K.wood,.047)
  f.bevel(0,.063,0,3.245,.095,1.316,0x97432f,K.lacquer,.023)
  f.bevel(0,.718,0,3.421,.108,1.424,0xb5603e,K.lacquer,.029)
  f.bevel(0,.822,.052,3.286,.028,1.123,jade,K.cloth,.012)
  f.collider(0,-.016,.012,3.333,1.102,1.377,'prop','wood').noClimb=true
  f.collider(0,.943,-.518,3.204,1.804,.167,'prop','wood').noClimb=true
  f.box(0,.843,-.522,3.251,1.836,.119,0x793129,K.lacquer)
  boothBack(f.at(0,.847,-.583,PI),3.196,1.803,0x367d73,true)
  d.box(0,1.064,-.439,3.126,1.478,.049,jade,K.wood)
  for(let i=-6;i<=6;i++)s.box(i*.229,1.079,-.407,.035,1.456,.027,0x277772,K.lacquer)
  prizeWall(f)
  for(const y of [.157,.662,.735])d.box(0,y,.65,3.2,.037,.036,brass,K.gold)
  // Inset lacquer panels and repeated loop-shaped handles.
  for(let i=-2;i<=2;i++){
    const a=d.at(.603*i,.411,.644)
    a.bevel(0,-.211,0,.558,.421,.039,i%2?0xb63b2a:0xa83529,K.lacquer,.017)
    ringFace(a,0,0,.037,.14,.14,.014,brass,18,K.bronze)
    rosette(a.at(0,0,.037),cream,.109,0,6)
    s.oval(.603*i,.683,.673,.017,.018,.021,brass,K.gold)
  }
  for(const side of sides){
    const x=side*1.532
    for(const z of [-.518,.489]){
      const h=z<0?3.047:2.826
      f.post(x,0,z,.071,h,0x9a3a2a,12,K.lacquer)
      for(const y of [.23,.588,.881,2.2,h-.145])d.post(x,y,z,.079,.058,brass,12,K.bronze)
      f.disc(x,.784,z,.076,h-.784).camera=false
    }
    d.beam([x,1.934,.49],[x,2.488,.06],.092,.068,walnut,K.wood)
    const handle=side*1.252
    d.beam([x,1.603,.442],[handle,1.603,.442],.055,.055,walnut,K.wood)
    d.oval(handle,1.603,.626,.034,.038,.034,brass,K.bronze,7,4)
    d.rod([handle,1.603,.428],[handle,1.603,.621],.021,brass,K.bronze)
    for(let i=0;i<3;i++){
      const color=[0xedb662,0xdf4528,0x61c8bd][i]
      ringFace(d,handle+.045*(i-1),1.432-.012*i,.504+.042*i,.171,.171,.017,color,24,K.lacquer)
    }
  }
  // A stepped prize wall leaves real gaps between the targets.
  for(const [z,y] of [[-.31,1.426],[-.171,1.036]]){
    f.bevel(0,y-.098,z,2.924,.098,.429,0xbb663f,K.wood)
    d.box(0,y-.046,z+.215,2.928,.021,.017,brass,K.gold)
  }
  const glazes=[0xffc575,0x72cacb,0xe74d38,cream,0x65a695]
  for(let i=-2;i<=2;i++){
    const q=f.at(i*.481,1.425,-.238,-.13*i)
    q.post(0,0,0,.171,.036,brass,16,K.gold)
    lucky(q.at(0,.034,0),i,glazes[i+2])
  }
  for(let i=-2;i<=2;i++)bottle(d.at(.426*i,1.038,-.164),glazes[i+2],.91,(i+2)%3)
  for(let i=0;i<6;i++)bottle(d.at((i-2.5)*.431,.846,.266),glazes[(i+2)%5],i%2?.842:.961,i%3)
  // Lacquered stacking rings have actual open centres.
  for(const side of sides)for(let i=0;i<4;i++){
    const z=.289+.013*sin(i),x=1.346*side+.019*cos(i)
    sweep(s,t=>[x+.155*cos(TAU*t),.866+i*.03,z+.155*sin(TAU*t)],22,.014,[apricot,cream,red,brass][i],K.lacquer,6)
  }
  const shade=f.at(0,3.083,-.689)
  awning(shade,3.782,1.634,.329,0xcc352b,11,true)
  f.box(0,2.677,.565,3.455,.113,.139,walnut,K.wood)
  f.box(0,2.487,-.558,3.452,.204,.237,walnut,K.wood)
  for(const side of sides){
    const x=side*1.487
    d.beam([x,2.734,.435],[x,2.734,1.054],.055,.061,brass,K.bronze)
    lantern(city,f,x,2.717,1.011,.204,0xff612d)
    d.post(side*.782,2.385,.999,.016,.376,brass,6,K.gold)
  }
  f.bevel(0,2.104,1,2.28,.612,.122,walnut,K.lacquer,.041)
  f.sign(0,2.145,1.067,2.18,.534,'灯市套圈',0xffe1a3,0x184a48)
  rimLight(f.at(0,2.41,1.073),2.28,.612,false)
  for(const sgn of sides)rosette(d.at(1.084*sgn,2.41,1.073),brass,.066,0,6)
  // Lacquered reverse, readable on the alley approach as well.
  const back=f.at(0,1.784,-.59,PI)
  back.sign(0,-.28,.012,2.21,.549,'灯市套圈',0xffe1a3,0x184a48)
  for(const j of sides)ringFace(back.detail(1),1.284*j,0,.014,.134,.134,.017,brass,16)
  for(const side of sides)f.at(side*1.599,0,-.102,side*half).sign(0,.23,.005,.45,.383,'福',cream,0xa12e23,'round')
  city.frame('灯市套圈',f.p(.94,1.665,4.636),f.p(0,1.429,0),46)
}

// Sculpt the two laminated rims in the plane of rotation so the side bevels
// and the open spaces remain readable at an oblique viewing angle.
function rim(g:Build,z:number){
  const section=[
    [.726,-.037],[.741,-.055],[.849,-.055],[.866,-.036],
    [.866,.036],[.849,.055],[.741,.055],[.726,.037]
  ]
  const at=(i:number,k:number):Pt=>{
    const [r,dz]=section[k%section.length],t=i*TAU/48
    return [cos(t)*r,sin(t)*r,z+dz]
  }
  for(let j=0;j<48;j++){
    for(let k=0;k<section.length;k++){
      const edging=k===0||k===2||k===4||k===6
      g.quad(at(j,k),at(j+1,k),at(j+1,k+1),at(j,k+1),
        edging?brass:j%6<3?0x945537:0xa2643e,edging?K.bronze:K.wood)
    }
  }
}

function rotor(g:Build){
  for(const side of sides){
    const z=side*.177
    rim(g,z)
    for(let j=0;j<8;j++){
      const a=j*TAU/8,ux=cos(a),uy=sin(a)
      const axis=(r:number,s=0):Pt=>[r*ux-uy*s,r*uy+ux*s,z]
      g.beam(axis(.112),axis(.76),.077,.092,0xb77544,K.wood)
      for(const b of sides)g.beam(axis(.52),axis(.728,b*.178),.05,.044,copper,K.bronze)
      const z0=z+side*.056
      g.tube([ux*.794,uy*.794,z0],[ux*.794,uy*.794,z0+side*.027],.033,.025,brass,6,K.gold)
    }
    g.tube([0,0,z-.057],[0,0,z+.057],.227,.227,0x45676b,20,K.enamel)
    ringFace(g,0,0,z+.059*side,.192,.192,.019,brass,22,K.bronze)
    // Pairs of dovetail fishplates meet at each spoke. These are built in
    // rotor space so the rivets travel with the outer band and buckets.
    const skin=g.at(0,0,z+.056*side,side<0?PI:0)
    for(let k=0;k<8;k++){
      const angle=k*TAU/8
      const p=(r:number,t:number,h=0):Pt=>[r*cos(angle+t),r*sin(angle+t),h]
      for(const s of sides){
        skin.quad(p(.751,0),p(.751,s*.067),p(.793,.12*s),p(.836,.071*s),iron,K.bronze)
        skin.tri(p(.751,0),p(.836,0),p(.836,.071*s),iron,K.bronze)
        skin.tube(p(.794,s*.073),p(.794,s*.073,.014),.012,.01,brass,6,K.bronze)
      }
      const a=angle+.164,b=angle+.621
      mould(skin,arch(0,0,.8,.8,5,a,b),.001,.012,.004,0xe2ae70,K.bronze)
      skin.tube(p(.264,0,-.079),p(.264,0,-.011),.048,.041,iron,8,K.bronze)
      skin.tube(p(.264,0,-.011),p(.264,0,.006),.026,.02,brass,6,K.gold)
    }
  }
  g.tube([0,0,-.314],[0,0,.314],.135,.135,copper,16,K.bronze)
  // A folded bucket has a wide floor, a tipped lip, and open ends.
  for(let i=0;i<16;i++){
    const a=i*TAU/16
    const p=(r:number,v:number,z:number):Pt=>[r*cos(a)-v*sin(a),r*sin(a)+v*cos(a),z]
    const tone=i%2?0x2d8681:0x317273
    const line=[[.748,-.047],[.861,-.028],[.961,.024],[.985,.092]]
    for(let j=0;j<3;j++){
      const [r,v]=line[j],[s,w]=line[j+1]
      g.quad(p(r,v,-.148),p(r,v,.148),p(s,w,.148),p(s,w,-.148),tone,K.enamel)
      for(const side of sides)g.beam(p(r,v,side*.145),p(s,w,side*.145),.028,.036,brass,K.bronze)
    }
    g.rod(p(.985,.092,-.177),p(.985,.092,.177),.019,brass,K.bronze,7)
    g.rod(p(.801,-.032,-.234),p(.801,-.032,.234),.023,iron,K.bronze,7)
  }
}

function regulator(f:Build){
  f.bevel(0,-.458,0,.543,.899,.238,iron,K.bronze,.059)
  f.bevel(0,-.409,.121,.486,.791,.038,0x3d7774,K.enamel,.034)
  const d=f.detail(2)
  for(const side of sides)for(const y of [-.377,.34]){
    d.tube([.191*side,y,.134],[.191*side,y,.163],.024,.017,brass,6,K.bronze)
  }
  const q=d.at(0,.112,.164)
  q.tube([0,0,-.074],[0,0,.062],.194,.195,copper,20,K.bronze)
  q.tube([0,0,.062],[0,0,.068],.17,.17,cream,28,K.lamp)
  ringFace(q,0,0,.065,.181,.181,.016,brass)
  const dial=(t:number,r:number,z:number):Pt=>[-r*cos(t),r*sin(t),z]
  for(let i=0;i<19;i++){
    const a=-.488+4.14*i/18
    q.beam(dial(a,i%3?.124:.098,.073),dial(a,.153,.073),.009,.009,i>14?red:iron)
  }
  q.beam(dial(.85,-.028,.081),dial(.85,.122,.081),.014,.014,red,K.lacquer)
  q.tube([0,0,.074],[0,0,.091],.022,.021,iron)
  for(let j=-1;j<=1;j++){
    d.bevel(j*.106,-.19,.163,.085,.076,.046,walnut,K.bronze,.01)
    d.bevel(j*.106,-.183,.184,.066,.059,.024,j===1?apricot:cyan,K.lamp,.012)
  }
  f.sign(0,-.354,.144,.37,.107,'流量',cream,0x294750,'plate')
}

// Machined flange with a captive gasket and a hexagonal bolt circle.
function coupling(f:Build,r:number,paint:number){
  const d=f.detail(2)
  turnProfile(f,r,[
    [0,.538,copper,K.bronze],[.139,.792,paint],[.183,.983,paint],[.303,1,iron,K.rubber],
    [.347,.973,brass,K.bronze],[.411,.979,paint],[.49,1,paint],[.532,.851,copper,K.bronze],
    [.701,.54,copper,K.bronze]
  ],16)
  for(let i=0;i<8;i++){
    const t=TAU*i/8,x=.847*r*sin(t),z=.847*r*cos(t)
    d.post(x,.131*r,z,.083*r,.442*r,brass,6,K.bronze)
    d.post(x,.556*r,z,.107*r,.086*r,iron,6,K.bronze)
  }
}

function intake(f:Build){
  const d=f.detail(1),s=f.detail(2)
  for(const y of [.546,1.649])coupling(d.at(0,y,0),.169,jade)
  const a=d.at(0,1.235,0)
  a.oval(0,0,0,.149,.175,.137,0xc98045,K.bronze,16,8)
  a.tube([0,0,.086],[0,0,.174],.137,.104,iron,16,K.enamel)
  a.tube([0,0,.173],[0,0,.299],.079,.051,copper,12,K.bronze)
  for(let j=0;j<3;j++)a.tube([0,0,.176+.022*j],[0,0,.19+.022*j],.087,.083,brass,12,K.gold,false)
  // Isolation cock and a small vitreous dial with contrasting enamel sectors.
  const v=a.at(0,0,.297)
  ringFace(v,0,0,0,.191,.191,.023,0xb33a29,28,K.lacquer)
  for(let j=0;j<4;j++){
    const t=TAU*j/4+.191
    const p=(r:number,z:number):Pt=>[r*cos(t),r*sin(t),z]
    v.tube(p(.044,.009),p(.192,0),.025,.016,iron,8,K.bronze)
    v.tube(p(.173,.001),p(.173,.022),.026,.019,brass,6,K.bronze)
  }
  v.tube([0,0,-.016],[0,0,.043],.068,.057,jade,16,K.enamel)
  v.tube([0,0,.043],[0,0,.062],.036,.032,brass,6,K.bronze,true,false)
  const gauge=s.at(0,.815,.191)
  gauge.tube([0,0,-.14],[0,0,.06],.066,.078,copper,12,K.bronze)
  gauge.tube([0,0,.031],[0,0,.078],.114,.112,iron,18,K.enamel)
  gauge.tube([0,0,.077],[0,0,.09],.094,.094,cream,18,K.lamp)
  mould(gauge,arch(0,0,.075,.075,11,-.312,PI*.814),.092,.012,.003,0x297773,K.enamel)
  mould(gauge,arch(0,0,.075,.075,4,PI*.814,PI+.336),.092,.012,.003,red,K.enamel)
  gauge.beam([0,0,.099],[.026,.065,.099],.008,.011,iron,K.bronze)
  gauge.tube([0,0,.098],[0,0,.107],.012,.011,copper,8,K.bronze)
  // Thin return tube, clamped at the collars rather than crossing the wheel.
  const path:Pt[]=[[0,.825,-.045],[.132,.825,-.045],[.181,.861,-.045],[.201,.928,-.045],
    [.201,1.633,-.045],[.178,1.705,-.045],[.123,1.736,-.045],[0,1.736,-.045]]
  cord(s,path,.021,.021,0xe7ac5a,K.bronze,7)
  for(const y of [.996,1.49])s.box(.098,y,-.045,.252,.044,.052,iron,K.enamel)
}

function discharge(f:Build){
  const d=f.detail(1),s=f.detail(2)
  for(const u of sides){
    // Protected sight glass with a readable scale and two guards.
    d.post(1.345+u*.089,1.76,.091,.009,.497,iron,7,K.bronze)
    s.post(1.345+u*.089,1.771,.091,.021,.049,copper,8,K.bronze)
    s.post(1.345+u*.089,2.181,.091,.021,.049,copper,8,K.bronze)
    const x=1.346+u*.104
    coupling(s.at(x,.378,.083),.078,0x487979)
    d.post(x,.701,.083,.051,.028,bronzeTint,10,K.bronze)
  }
  const path=bezier([1.521,1.089,.047],[1.724,1.083,.011],[1.683,.691,-.098],[1.446,.613,.058],14)
  cord(d,path,.027,.027,iron,K.rubber,7)
  for(let j=1;j<path.length-2;j+=3) s.tube(path[j],path[j+1],.032,.032,0x916442,8,K.bronze,false)
  const trunk=bezier([1.345,2.263,.041],[1.346,2.625,.041],[1.325,2.618,-.339],[1.219,2.618,-.31],11)
  cord(d,trunk,.035,.035,copper,K.bronze,9)
  for(const p of [path[0],path[path.length-1]])s.oval(...p,.049,.043,.053,brass,K.gold,8,4)
}

function race(f:Build){
  const d=f.detail(1),s=f.detail(2)
  for(const sign of sides){
    const a=d.at(sign*1.228,.34,.218)
    a.bevel(0,-.013,.064,.617,.061,.251,iron,K.enamel,.019)
    for(let i=-5;i<=5;i++)s.box(1.228*sign+i*.052,.389,.281,.021,.017,.214,0xb3875e,K.bronze)
    for(const z of [.171,.39])a.box(0,.044,z-.218,.601,.033,.022,copper,K.bronze)
    const cover=s.at(sign*1.267,.098,.565)
    panel(cover,clipped(.795,.115,.032),.018,-.013,iron,K.enamel)
    for(let j=-4;j<=4;j++)cover.beam([j*.076-.024,-.029,.025],[j*.076+.024,.029,.025],.014,.012,
      Math.abs(j)>2?brass:bronzeTint,K.bronze)
    for(const j of sides)cover.tube([.347*j,0,.015],[.347*j,0,.037],.023,.02,brass,6,K.bronze)
    const edge=d.at(sign*.512,.32,.506)
    edge.bevel(0,-.057,0,.236,.13,.051,iron,K.bronze,.018)
    edge.tube([0,0,.024],[0,0,.053],.048,.042,brass,6,K.gold,true,false)
    const bearing=d.at(sign*.512,.444,.368)
    bearing.rod([0,0,0],[0,0,.071],.077,iron,K.enamel,12)
    bearing.tube([0,0,.058],[0,0,.102],.064,.044,brass,6,K.bronze)
    // Ripples travel in short arcs out from the submerged paddles.
    for(let k=0;k<3;k++){
      const point=(i:number,r:number):Pt=>{
        const t=(i/12-.5)*PI*.689
        return [sign*(.381+r*cos(t)),.339+.001*k,r*.576*sin(t)]
      }
      const r=.182+k*.124
      for(let i=0;i<12;i++){
        const u=i/12,v=(i+1)/12
        s.quad(point(i,r),point(i+1,r),point(i+1,r+.021),point(i,r+.021),
          k===2?0x78cfc4:0x91e1d5,K.stream,[[u,.2],[v,.2],[v,.248],[u,.248]])
      }
    }
  }
  const center=s.at(0,.091,.568)
  panel(center,clipped(1.47,.104,.031),.009,-.021,jade,K.enamel)
  for(let j=-3;j<=3;j++)mould(center,arch(j*.186,-.017,.087,.047,8),.011,.012,.003,brass,K.bronze)
}

// A recirculating flume discharges onto the descending side of the rotor.
// Keep the feed pipes in the dry strip between the lane and the balustrade.
function waterStand(city:City){
  const f=city.g.at(105.05,.026,-90.98,-half),d=f.detail(1),s=f.detail(2)
  station(f.at(0,.014,1.51),jade)
  f.bevel(0,-.008,0,3.48,.189,1.124,0x75858a,K.ashlar,.051)
  f.bevel(0,.175,0,3.373,.079,1.043,0xe1d6b9,K.carving,.023)
  f.collider(0,-.026,0,3.449,2.565,1.073,'prop','metal').noClimb=true
  for(const side of sides){
    f.bevel(0,.224,side*.445,3.34,.187,.114,0x58676a,K.ashlar,.026)
    f.bevel(1.61*side,.224,0,.119,.189,.872,0x58676a,K.ashlar,.019)
    d.box(0,.361,side*.504,3.268,.022,.016,brass,K.bronze)
  }
  f.flat(0,.335,0,3.15,.809,0x47999c,K.stream)
  race(f)
  // The two axle stands are bolted through bronze shoes. One reaches the
  // downstream control wheel, the other is set behind the wheel drum.
  for(const side of sides){
    const z=side*.342
    for(const k of sides){
      const x=k*.516
      f.beam([x,.361,z],[0,1.245,z],.102,.135,0x245351,K.enamel)
      d.bevel(x,.342,z,.268,.166,.183,copper,K.bronze,.022)
      s.tube([x,.423,z],[x,.423,z+side*.118],.033,.032,brass,6,K.gold)
    }
    f.tube([0,1.214,z-.066],[0,1.214,z+.066],.158,.158,iron,18,K.bronze)
  }
  const front=d.at(0,1.214,.415)
  front.tube([0,0,-.021],[0,0,.099],.077,.078,brass,14,K.gold)
  ringFace(front,0,0,.108,.236,.236,.033,red,32,K.lacquer)
  for(let i=0;i<5;i++){
    const t=i*TAU/5
    front.tube([0,0,.095],[.232*cos(t),.232*sin(t),.107],.031,.021,copper,8,K.bronze)
  }
  front.tube([0,0,.09],[0,0,.148],.091,.072,iron,8,K.bronze)
  rosette(front.detail(2).at(0,0,.147),brass,.065,0,6)
  const wheel=city.moving(f.at(0,1.214,0),rotor,false)
  wheel.name='fair-wheel'
  wheel.rotation.set(0,-half,0,'YXZ')
  // Back gantry carries the station name and the small work lamps.
  for(const j of sides){
    const x=1.233*j
    f.bevel(x,.236,-.318,.155,2.616,.178,jade,K.enamel,.023)
    d.beam([x,2.045,-.315],[.726*j,2.554,-.315],.091,.091,copper,K.bronze)
    for(const y of [.468,2.303,2.751])d.box(x,y,-.318,.198,.068,.205,brass,K.bronze)
    d.bevel(x,2.793,-.318,.276,.047,.306,iron,K.enamel)
    d.bevel(x,2.826,-.318,.196,.147,.204,cream,K.lamp)
    d.bevel(x,2.965,-.318,.243,.061,.238,copper,K.bronze)
    for(const v of sides)s.box(x+.091*v,2.839,-.211,.014,.122,.012,iron,K.bronze)
    s.bevel(x,3.019,-.318,.13,.036,.153,iron,K.enamel,.012)
  }
  f.bevel(0,2.576,-.31,2.489,.184,.169,jade,K.enamel,.029)
  f.bevel(0,2.362,-.287,1.846,.598,.209,iron,K.bronze,.061)
  f.sign(0,2.412,-.176,1.702,.493,'飞瀑引水',0xfaf2d6,0x244d55,'tech')
  rimLight(f.at(0,2.661,-.168),1.846,.598,true)
  city.lamp(f,0,2.588,.324,1.34)
  const pipe=d.at(0,0,.01)
  intake(pipe.at(-1.357,0,0))
  pipe.post(-1.357,.256,0,.091,1.934,copper,14,K.bronze)
  sweep(pipe,t=>[-1.157-.2*cos(half*t),2.19+.2*sin(half*t),0],10,.091,copper,K.bronze,12)
  for(const y of [.426,.984,1.499,2.114]){
    d.post(-1.357,y,0,.123,.065,iron,14,K.enamel)
    d.post(-1.357,y+.023,0,.127,.019,brass,14,K.bronze)
    d.box(-1.301,y,-.148,.066,.071,.309,iron,K.bronze)
  }
  d.tube([-1.157,2.39,.01],[-1.048,2.39,.01],.092,.106,iron,14,K.enamel)
  d.beam([-1.167,2.267,.01],[-.721,2.225,.01],.286,.056,0x7a3f2f,K.wood)
  for(const side of sides){
    d.beam([-1.164,2.353,.142*side],[-.707,2.318,.142*side],.043,.177,0x4b7776,K.enamel)
    d.beam([-1.164,2.436,.142*side],[-.707,2.397,.142*side],.049,.018,brass,K.bronze)
  }
  // UV length follows the channel, so the animated water streaks turn over
  // the lip and descend into the open buckets, instead of scrolling sideways.
  const stream=(t:number,side:number):Pt=>[-.726+.17*t,2.303-.048*t-.407*t*t,.109*side*(1-.23*t)]
  d.quad([-1.115,2.337,-.109],[-1.115,2.337,.109],stream(0,1),stream(0,-1),0x63c9d1,K.stream)
  for(let i=0;i<6;i++){
    const a=i/6,b=(i+1)/6
    d.quad(stream(a,1),stream(a,-1),stream(b,-1),stream(b,1),0x6cc2cf,K.stream,
      [[0,1.9-a*1.9],[.8,1.9-a*1.9],[.8,1.9-b*1.9],[0,1.9-b*1.9]])
  }
  for(const k of sides){
    s.post(1.346+.104*k,.313,.083,.045,.795,brass,8,K.bronze)
    s.post(1.346+.104*k,.512,.083,.061,.162,iron,10,K.enamel)
    d.beam([1.233,1.158+k*.244,-.312],[1.347,1.158+k*.244,.116],.107,.079,iron,K.bronze)
  }
  regulator(f.at(1.329,1.349,.072))
  discharge(f)
  const glass=d.at(1.345,1.927,.041)
  glass.post(0,-.165,0,.064,.476,0x66c8c3,12,K.lamp)
  for(const y of [-.169,.292]){
    glass.post(0,y,0,.099,.065,brass,12,K.bronze)
    glass.box(-.057,y,-.158,.078,.057,.338,iron,K.bronze)
  }
  for(let i=0;i<6;i++)s.box(1.349,1.854+.053*i,.105,i%2?.062:.101,.012,.012,iron,K.enamel)
  city.frame('飞瀑引水',f.p(-1.415,1.726,4.818),f.p(0,1.411,0),46)
}

export function populate(city:City){
  ringStand(city)
  waterStand(city)
}
