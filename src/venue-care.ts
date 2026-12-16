import type {Interior} from './venue-decor'
import {counter} from './venue-decor'
import {type Build,K} from './geometry'
import {compact} from './build-mode'
import {cos,sin,half,PI,TAU,tint,type Pt} from './math'
import {brass,cascade,cedar,face,ink,ivory,numeral,pendantBar,readingLamp,rim,rug,sides,walnut} from './venue-trim'
import {rosette} from './ornament'
import {grid,spin,sweep} from './regions/harborForms'
import {plant,teaTray} from './regions/harborTools'

const jade=0x408c83,mint=0x9ed7c9,snow=0xf3f8f6,steel=0xacc4ca,red=0xb63836,
  citrus=0xf9a44b,navy=0x183645,paper=0xfff1d7

// File ledger, stamped top sheet, and a pencil with its brass ferrule.
function ledger(f:Build,tone:number){
  f.bevel(0,0,0,.378,.034,.444,tone,K.cloth,.007)
  f.box(.009,.034,0,.334,.021,.416,paper,K.plain)
  f.flat(.005,.056,-.15,.242,.023,tone)
  for(let i=0;i<6;i++)f.flat(-.011,.056,-.104+i*.036,.218+i%3*.017,.004,rim)
  f.flat(.105,.056,.147,.058,.058,red,K.enamel)
  f.flat(.105,.057,.147,.041,.041,paper)
  f.rod([-.167,.054,.144],[-.167,.054,-.091],.012,citrus,K.wood)
  f.rod([-.167,.054,-.09],[-.167,.054,-.117],.013,brass,K.bronze)
  f.tube([-.167,.054,.144],[-.167,.054,.167],.012,.002,cedar,6,K.wood)
}

function reception(r:Interior,formal:boolean){
  const f=r.g.at(0,0,-3.1),accent=r.v.accent
  counter(f,4.42,accent,!formal)
  const top=f.at(0,1.006,0)
  ledger(top.at(-.39,0,.072,-.21),formal?cedar:ink)
  plant(top,-1.85,0,-.095,.117,formal?red:jade)
  if(formal){
    rosette(f.at(0,.514,.458),brass,.233,0,8)
    readingLamp(top.at(1.75,0,0),red)
    top.post(.215,0,.005,.133,.048,cedar,14,K.lacquer)
    top.post(.215,.048,.005,.112,.008,red,14,K.plain)
    top.bevel(.484,0,.032,.129,.185,.129,red,K.lacquer,.015)
    top.oval(.484,.204,.032,.079,.051,.071,brass,K.bronze)
  }
  const pen=top.at(-1.03,0,-.156)
  pen.post(0,0,0,.093,.156,accent,10,K.enamel)
  pen.post(0,.154,0,.097,.011,brass,10,K.bronze)
  for(let i=-1;i<=1;i++)pen.rod([i*.025,.151,0],[i*.081,.304-i*.017,i*.041],.009,i?red:ink,K.lacquer)
  r.stop(0,-1.65,'main',r.v.service)
}

function files(g:Build,w:number,wood:boolean){
  const body=wood?walnut:ink,surface=wood?K.wood:K.enamel,lip=wood?brass:steel
  g.box(0,0,-.31,w,2.561,.107,body,surface)
  for(const s of sides)g.box(s*(w/2-.041),0,0,.082,2.57,.718,body,surface)
  for(let i=0;i<4;i++){
    const shelf=g.at(0,.092+i*.601,0)
    shelf.box(0,0,0,w,.073,.711,body,surface)
    shelf.box(0,.012,.359,w,.021,.013,lip,K.bronze)
    const n=Math.floor((w-.2)/.156)
    for(let j=0;j<n;j++){
      const x=(j-(n-1)*.5)*.156
      const tone=[jade,red,cedar,rim,navy][(i+Math.floor(j/4))%5]
      const h=.39+.047*sin(j*2.17+i),z=.037+.031*cos(i+j*5)
      shelf.box(x,.073,z,.138,h,.44,tone,K.cloth)
      face(shelf,x,.073+h-.169,z+.222,.103,.121,paper)
      face(shelf,x,.073+h-.117,z+.224,.064,.011,tone)
      if(!compact)shelf.tube([x,.144,z+.218],[x,.144,z+.227],.022,.022,lip,8,K.bronze)
    }
  }
  g.bevel(0,2.494,0,w+.061,.097,.765,body,surface,.021)
  g.collider(0,0,0,w,2.59,.74,'prop',wood?'wood':'metal').noClimb=true
}

function bed(g:Build,n:number){
  for(const s of sides){
    for(const t of sides){
      const x=s*.53,z=t*1.04
      g.tube([x-.046,.094,z],[x+.046,.094,z],.093,.093,ink,12,K.rubber)
      g.tube([x-.053,.094,z],[x+.053,.094,z],.051,.051,steel,10,K.bronze)
      g.post(x,.123,z,.033,.341,steel,7,K.bronze)
    }
    g.bevel(0,.352,1.179*s,1.303,s>0?.509:.741,.076,mint,K.enamel,.037)
    g.rod([-.61,s>0?.86:1.09,1.179*s],[.61,s>0?.86:1.09,1.179*s],.031,snow,K.enamel)
    for(const end of sides)g.post(end*.619,.376,s*1.179,.035,s>0?.496:.73,snow,8,K.enamel)
    const x=s*.671
    for(const y of [.469,.779])g.rod([x,y,-1.021],[x,y,-.133],.019,steel,K.bronze)
    for(let j=0;j<4;j++)g.post(x,.472,-1.021+j*.296,.017,.306,steel,7,K.bronze)
  }
  g.bevel(0,.349,0,1.336,.127,2.352,steel,K.panel,.039)
  g.bevel(0,.476,0,1.284,.163,2.276,snow,K.cloth,.072)
  g.oval(0,.664,-.809,.512,.119,.289,ivory,K.cloth,18,9)
  // The sheet rolls over both sides of the mattress. Its creases fade
  // toward the exposed hem and peak under the folded band.
  const nx=compact?22:38,nz=compact?11:21
  const surface=(u:number,v:number):Pt=>{
    const a=(u-.5)*PI
    const fold=sin(40*u+v*5)*.008+cos(18*v+u*9)*.009
    return [.682*sin(a),.687+.035*cos(a)-.207*sin(a)**12+fold,-.502+1.566*v+.021*cos(22*u)]
  }
  grid(g,nx,nz,K.cloth,(i,j)=>{
    const u=i/nx,v=j/nz,p=surface(u,v),a=surface(u+.001,v)
    const dx=a[0]-p[0],dy=a[1]-p[1],len=Math.hypot(dx,dy)||1
    return [p,[-dy/len,dx/len,0],j===1||j===nz-1?ivory:mint,u*1.64,v*1.566]
  })
  for(const v of [0,1]){
    sweep(g,t=>surface(t,v),nx,.011,ivory,K.cloth,4)
    for(let i=0;i<nx;i++){
      const a=surface(i/nx,v),b=surface((i+1)/nx,v)
      g.quad(a,b,[b[0],b[1]-.089,b[2]],[a[0],a[1]-.089,a[2]],mint,K.cloth)
    }
  }
  face(g,0,.56,1.22,.29,.21,jade)
  numeral(g,0,.59,1.223,n,.146,snow,K.enamel)
  g.collider(0,0,0,1.36,.82,2.44,'prop','metal').noClimb=true
}

function ward(r:Interior,z:number,n:number){
  const {g}=r
  bed(g.at(5.1,0,z,-half),n)
  const f=g.at(5.18,3.04,z-1.32)
  for(const s of sides)f.post(s*1.491,0,0,.019,r.v.h-3.04,steel,7,K.bronze)
  f.rod([-1.685,0,0],[1.685,0,0],.027,steel,K.bronze)
  const rail=f.at(.321,-.098,0)
  for(let i=0;i<=6;i++)rail.post(i*.21,0,0,.012,.103,jade,6,K.enamel)
  r.motion.move(rail,'fabric',n,()=>{
    const nx=compact?24:42
    grid(rail,nx,12,K.cloth,(i,j)=>{
      const u=i/nx,v=j/12,a=u*TAU*6+v*.271
      const q=.059*TAU*6/1.26*cos(a),l=Math.hypot(q,1)
      return [[u*1.26,(v-1)*2.63,.059*sin(a)],[-q/l,0,1/l],
        j===1||j===11?jade:tint(mint,.939+.077*sin(a)),u*1.26,v*2.63]
    })
  })
  g.collider(6.14,.298,z-1.32,1.396,2.664,.14,'wall').noClimb=true
}

function pharmacy(g:Build){
  g.bevel(0,.016,0,3.31,1.042,.741,jade,K.enamel,.036)
  g.box(0,1.052,0,3.359,.062,.792,snow,K.enamel)
  g.box(0,1.106,-.264,3.314,1.985,.074,steel,K.panel)
  for(let j=-1;j<=1;j++){
    const f=g.at(j*1.062,.062,.384)
    f.bevel(0,0,0,1.041,.949,.062,snow,K.enamel,.024)
    f.box(0,.831,.061,.418,.029,.051,rim,K.bronze)
  }
  for(let i=0;i<=4;i++){
    const a=g.at(0,1.111+i*.475,.046)
    a.box(0,0,0,3.291,.049,.552,snow,K.enamel)
    if(i===4)break
    for(let j=-6;j<=6;j++){
      const tone=[mint,citrus,jade,red][(i+Math.floor((j+6)/3))%4]
      const f=a.at(j*.238,.049,.057)
      if((j+6)%5<2){
        f.post(0,0,0,.089,.229,ivory,10,K.enamel,.083)
        f.post(0,.101,0,.089,.048,tone,10,K.enamel)
        f.post(0,.226,0,.069,.043,tone,10,K.panel)
      }else{
        f.box(0,0,0,.208,.307,.252,ivory,K.panel)
        face(f,0,.22,.128,.208,.07,tone)
        face(f,0,.093,.129,.127,.011,rim)
        if(!compact)face(f,-.022,.061,.129,.083,.009,steel)
      }
    }
  }
  for(const s of [-1,0,1])g.box(s*1.612,1.09,.046,.061,1.955,.573,snow,K.enamel)
  g.collider(0,0,0,3.36,3.047,.873,'prop','metal').noClimb=true
}

function clinic(r:Interior){
  const g=r.g
  for(const s of sides){
    ward(r,s*2.6,s>0?2:1)
    pendantBar(g.at(5.1,0,s*2.6),3.46,r.v.h,1.741)
  }
  r.stop(3.25,2.6,'bed','在病床旁休息',1.25)
  pharmacy(g.at(-4.8,0,-6.323))
  r.seat(g.at(-4.49,0,5.68,PI),3.37,jade)
  r.seat(g.at(-6.835,0,2.509,half),3.37,mint)
  const basin=g.at(-7.013,0,-.947,half)
  basin.bevel(0,.086,0,2.07,.81,.786,steel,K.enamel,.026)
  basin.bevel(0,.891,0,2.176,.132,.85,snow,K.enamel,.042)
  const bowl=basin.at(0,1.024,.061)
  // Revolve an elliptical basin through both the ceramic lip and the
  // recessed drain, avoiding a solid cap across the mouth of the bowl.
  const profile=[[.233,0],[.367,.029],[.478,.137],[.482,.147],[.452,.159],[.421,.134],[.289,.044],[.118,.022],[.061,.017]]
  grid(bowl,24,profile.length-1,K.enamel,(i,j)=>{
    const a=TAU*i/24,[radius,height]=profile[j]
    const [lo,b]=profile[Math.max(0,j-1)],[hi,t]=profile[Math.min(j+1,profile.length-1)]
    const nx=(t-b)*cos(a),ny=lo-hi,nz=(t-b)*sin(a)/.601,l=Math.hypot(nx,ny,nz)
    return [[cos(a)*radius,height,sin(a)*radius*.601],[nx/l,ny/l,nz/l],j<4?mint:snow,a*.32,height]
  })
  bowl.post(0,0,0,.062,.019,rim,12,K.bronze)
  bowl.post(0,.019,0,.038,.004,ink,12,K.rubber)
  sweep(basin,t=>[0,1.032+.422*sin(t*2.53),-.316+.369*t],12,.021,rim,K.bronze)
  for(const s of sides){
    basin.bevel(.488*s,.123,.405,.941,.698,.047,snow,K.enamel,.017)
    basin.box(.153*s,.636,.452,.029,.152,.048,rim,K.bronze)
    basin.bevel(.883*s,0,0,.094,.092,.515,rim,K.panel,.019)
  }
  basin.post(-.747,1.023,-.177,.081,.231,jade,9,K.enamel,.065)
  basin.post(-.747,1.254,-.177,.021,.052,ivory,7,K.panel)
  basin.rod([-.747,1.306,-.177],[-.747,1.306,-.093],.014,ivory,K.panel)
  basin.collider(0,0,0,2.189,1.226,.859,'prop','tile')
  const chart=basin.at(0,1.42,-.827)
  chart.bevel(0,0,0,.998,1.564,.053,rim,K.panel,.018)
  face(chart,0,.035,.029,.933,1.498,ivory)
  for(let i=0;i<7;i++){
    const k=.226-i*.031
    for(let j=0;j<=i;j++){
      const x=(j-i/2)*(.788/(i+1)),y=1.276-i*.291+.017*i*i
      for(let a=0;a<4;a++){
        const angle=(i+j)%4*half
        const u=a===3?-.4:0,v=a===3?0:(a-1)*.4
        const bar=a===3?0:1,wide=(i+j)%2?1-bar:bar
        face(chart,x+k*(cos(angle)*u-sin(angle)*v),y+k*(sin(angle)*u+cos(angle)*v),.031,
          k*(wide?.94:.16),k*(wide?.16:.96),ink)
      }
    }
  }
  const seal=g.at(0,2.19,-6.728)
  seal.tube([0,0,-.18],[0,0,0],1.04,1.04,mint,32,K.enamel)
  seal.tube([0,0,0],[0,0,.04],.927,.927,snow,32,K.enamel)
  seal.bevel(0,-.179,.075,1.241,.358,.061,jade,K.enamel,.025)
  seal.bevel(0,-.623,.073,.358,1.246,.06,jade,K.enamel,.025)
}

// Folding district map with river, street grid and inset enamel pins. The
// reading side faces the visitor; the back has an X brace in its own frame.
function districtBoard(g:Build){
  for(const s of sides){
    g.bevel(s*1.624,.023,0,.218,.115,1.077,walnut,K.wood)
    g.post(s*1.624,0,0,.063,2.67,cedar,8,K.wood)
    g.post(s*1.624,2.59,0,.084,.131,brass,8,K.gold,.019)
    g.beam([-1.602,1.64+.842*s,-.121],[1.602,1.64-.842*s,-.121],.078,.06,cedar,K.wood)
  }
  g.bevel(0,.77,0,3.21,1.801,.18,walnut,K.wood,.028)
  face(g,0,.842,.093,3.097,1.662,brass)
  face(g,0,.865,.096,3.051,1.616,navy)
  for(let i=0;i<9;i++)for(let j=0;j<5;j++){
    const x=(i-4)*.332,y=.911+j*.31
    face(g,x,y,.101,.298,.265,i%2?jade:0x316470)
    if((j+i)%2){
      face(g,x,y+.119,.104,.29,.031,navy)
      face(g,x-.049,y,.105,.024,.126,navy)
    }
  }
  for(let j=0;j<16;j++){
    const river=(k:number,dy:number):Pt=>[(k-8)*.188,1.703+.271*sin(k*.579)+dy,.11]
    g.quad(river(j,-.073),river(j+1,-.073),river(j+1,.073),river(j,.073),0x5ea8c4,K.enamel)
  }
  for(let i=0;i<9;i++){
    const x=(i-4)*.332,y=1.06+((i*7+3)%5)*.306
    g.tube([x,y,.108],[x,y,.138],.064,.049,brass,8,K.gold)
    g.tube([x,y,.137],[x,y,.147],.043,.04,i===4?red:ivory,8,K.lamp)
  }
  g.collider(0,0,0,3.362,2.67,.285,'prop','wood').noClimb=true
  for(const s of sides)g.collider(s*1.624,0,0,.218,.132,1.077,'prop','wood')
}

function station(r:Interior){
  const {g}=r
  districtBoard(g.at(-5.1,0,-3.861))
  pendantBar(g.at(-5.1,0,-3.465),3.094,r.v.h,2.96,true)
  files(g.at(4.977,0,-6.371),3.932,true)
  const crest=g.at(0,2.075,-6.757)
  for(const [r,d,c] of [[1.082,0,walnut],[1.041,.041,brass],[.976,.081,red],[.786,.121,walnut]])
    crest.tube([0,0,d-.057],[0,0,d],r,r,c,32,K.lacquer)
  rosette(crest,brass,.694,.124,8)
  // Pennants hang from brass end caps at the two sides of the medallion.
  for(const s of sides){
    const f=g.at(s*1.772,3.299,-6.66)
    f.rod([0,0,-.336],[0,0,.034],.036,walnut,K.wood)
    f.rod([-.413,0,0],[.413,0,0],.031,brass,K.bronze)
    cascade(f.at(0,-.011,0),r.motion,2.403,.738,s,red,s+3)
  }
  r.seat(g.at(-6.814,0,2.33,half),3.617,red)
  r.seat(g.at(-4.61,0,5.427,PI),2.4,jade)
  const tea=g.at(4.937,0,2.682)
  rug(tea,3.665,5.589,0x455c68)
  for(const s of sides){
    r.seat(tea.at(0,0,2.279*s,s>0?PI:0),2.662,jade)
    for(const t of sides){
      const col=tea.at(s*.984,0,t*.416)
      col.post(0,.006,0,.072,.642,walnut,8,K.wood,.06)
      col.post(0,.048,0,.075,.069,brass,8,K.bronze)
    }
    tea.box(0,.485,s*.41,1.996,.152,.084,cedar,K.wood)
  }
  tea.bevel(0,.621,0,2.281,.092,1.144,walnut,K.wood,.035)
  tea.bevel(0,.712,0,2.214,.014,1.077,brass,K.gold)
  tea.bevel(0,.726,0,2.18,.036,1.042,cedar,K.wood)
  tea.collider(0,0,0,2.267,.763,1.145,'prop','wood').camera=false
  teaTray(tea,0,.762,0,.089)
  ledger(tea.at(-.774,.762,.08,-.186),jade)
  readingLamp(tea.at(.756,.762,-.162),red)
}

function tire(g:Build,r:number){
  spin(g,[[.699,0],[.917,0],[1,.085],[1,.483],[.917,.563],[.699,.563],
    [.637,.527],[.637,.042],[.699,0]],0x212935,K.rubber,compact?14:22,r)
  for(const s of sides){
    const off=.279+.105*s
    spin(g,[[1,off-.018],[1.012,off],[1,off+.018]],0x151b2b,K.rubber,compact?14:22,r)
  }
}
function workshop(r:Interior,g:Build){
  const utility=0x486379
  g.bevel(0,.088,0,3.423,.827,.857,utility,K.panel,.041)
  g.bevel(0,.891,0,3.534,.097,.967,steel,K.bronze)
  for(let j=-1;j<=1;j++)for(let i=0;i<3;i++){
    const f=g.at(j*1.112,.141+i*.244,.438)
    f.bevel(0,0,0,1.072,.232,.057,i===2?citrus:ink,K.enamel,.012)
    f.box(0,.131,.047,.473,.031,.078,steel,K.bronze)
  }
  g.box(0,.983,-.372,3.391,1.514,.087,navy,K.panel)
  for(const s of sides)g.box(1.694*s,0,-.366,.101,2.582,.097,steel,K.bronze)
  g.box(0,2.501,-.23,3.543,.099,.482,citrus,K.enamel)
  g.box(0,2.439,-.119,2.975,.067,.125,snow,K.lamp)
  for(let j=0;j<3;j++){
    const x=j*1.051-1.024
    g.tube([x,1.727,-.339],[x,1.727,-.226],.433,.433,steel,18,K.bronze)
    g.tube([x,1.727,-.227],[x,1.727,-.209],.36,.36,ink,18,K.panel)
    for(let i=0;i<5+j;i++){
      const a=TAU*i/(5+j)
      g.beam([x,1.727,-.169],[x+.39*sin(a),1.727+.39*cos(a),-.21],.097,.056,steel,K.bronze)
    }
    g.tube([x,1.727,-.201],[x,1.727,-.131],.111,.095,citrus,12,K.enamel)
    g.box(x,1.128,-.319,.227,.083,.042,ivory,K.enamel)
  }
  // A lit carriage glides back and forth along the receipt printer rail.
  const printer=g.at(.679,.988,.11)
  printer.bevel(0,0,0,1.256,.116,.442,ink,K.panel)
  printer.box(0,.117,0,1.071,.009,.362,paper,K.plain)
  for(const s of sides)printer.box(.583*s,.115,0,.076,.114,.426,steel,K.panel)
  printer.rod([-.56,.192,0],[.56,.192,0],.016,steel,K.bronze)
  r.motion.move(printer,'claw',.326,()=>{
    printer.bevel(0,.147,0,.132,.111,.394,citrus,K.enamel,.012)
    printer.box(0,.137,.018,.039,.014,.373,0x71f1ff,K.lamp)
  })
  ledger(g.at(-.985,.988,.107,.074),red)
  g.collider(0,0,0,3.536,.994,.945,'prop','metal')
  g.collider(0,.986,-.369,3.486,1.588,.16,'wall','metal')
}

function impound(r:Interior){
  const {g}=r
  files(g.at(-5.159,0,-3.837),3.54,false)
  workshop(r,g.at(4.931,0,-3.892))
  const board=g.at(0,1.011,-6.727)
  board.bevel(0,0,0,4.121,2.212,.168,navy,K.panel,.038)
  face(board,0,2.016,.091,3.996,.127,citrus)
  for(let i=0;i<8;i++){
    const x=(i-3.5)*.491
    for(let j=0;j<3;j++){
      const f=board.at(x,j*.614+.162,.097)
      face(f,0,0,0,.437,.585,ink)
      numeral(f,-.061,.359,.012,j,.147,ivory,K.enamel)
      numeral(f,.061,.359,.012,i+1,.147,ivory,K.enamel)
      f.rod([0,.294,0],[0,.294,.137],.014,steel,K.bronze)
      if((j*7+i)%3===1)continue
      f.tube([0,.248,.072],[0,.248,.089],.059,.059,steel,8,K.bronze)
      f.bevel(0,.128,.068,.139,.119,.035,(i+j)%2?citrus:jade,K.enamel,.014)
      f.box(0,.027,.073,.036,.103,.024,brass,K.bronze)
      f.box(.027,.047,.073,.021,.038,.024,brass,K.bronze)
    }
  }
  r.seat(g.at(-4.827,0,5.391,PI),3.41,ink)
  r.seat(g.at(-6.869,0,1.884,half),2.57,ink)
  const bay=g.at(5.252,0,2.424)
  for(const s of sides)for(const t of sides){
    const x=s*1.647,z=t*1.258
    bay.post(x,0,z,.158,.106,ink,12,K.rubber)
    bay.post(x,.091,z,.126,.756,citrus,10,K.enamel)
    for(const y of [.261,.61])bay.post(x,y,z,.13,.123,snow,10,K.enamel)
    bay.disc(x,0,z,.148,.841,'prop','metal')
  }
  for(const s of sides){
    bay.flat(0,.004,1.258*s,3.294,.084,citrus,K.enamel)
    bay.flat(1.647*s,.004,0,.082,2.521,citrus,K.enamel)
  }
  for(let i=0;i<3;i++){
    const f=bay.at(i-1,0,i===1?.384:-.328)
    f.bevel(0,.006,0,.931,.14,.931,cedar,K.wood)
    for(let j=0;j<=i+1;j++)tire(f.at(0,.146+.251*j,0),.447)
    f.collider(0,0,0,.93,.146+.251*(i+2),.93,'prop','wood')
  }
}

export function careRoom(r:Interior){
  const id=r.v.id
  reception(r,id==='station')
  if(id==='clinic')clinic(r)
  else if(id==='station')station(r)
  else impound(r)
  const clock=r.g.at(-4.768,1.832,6.726,PI)
  for(const x of [-1.412,1.412])clock.box(x,.216,-.159,.122,.711,.234,rim,K.panel)
  clock.bevel(0,-.209,0,4.019,1.578,.118,ink,K.panel,.043)
  face(clock,0,-.146,.063,3.906,1.451,0x132034,K.darkGlass)
  for(const y of [.398,.762])face(clock,0,y,.07,.082,.082,citrus,K.lamp)
  r.motion.clock(clock.at(0,0,.07))
}
