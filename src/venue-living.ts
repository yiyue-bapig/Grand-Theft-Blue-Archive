import {type Build,K} from './geometry'
import {compact} from './build-mode'
import {cos,half,PI,sin,tint,TAU,type Pt} from './math'
import {grid,spin,sweep} from './regions/harborForms'
import {plant,jar} from './regions/harborTools'
import {rosette} from './ornament'
import {decorate} from './home-art'
import {item} from './home-plan'
import {landscape,type Interior} from './venue-decor'
import {brass,cascade,cedar,face,glow,ink,ivory,pendantBar,readingLamp,rug,sides,walnut} from './venue-trim'

// An empty tailor's form. The pleats fan out below the sash while the
// piping and contrasting lapels follow the curved surface of the garment.
function mannequin(f:Build,c:number,short:boolean){
  const hem=short?.734:.422
  spin(f,[[.473,.001],[.478,.056],[.434,.082],[.36,.086],[.357,.118],[.068,.131],
    [.046,.193],[.027,.671]],walnut,K.lacquer,20)
  f.post(0,.06,0,.47,.015,brass,20,K.bronze)
  f.post(0,.27,0,.031,1.56,brass,8,K.bronze)
  f.post(0,1.639,0,.071,.148,ivory,12,K.cloth)
  f.post(0,1.78,0,.078,.034,brass,12,K.bronze)
  f.oval(0,1.843,0,.061,.054,.061,brass,K.bronze)
  const rows=[[.323,hem],[.321,hem+.032],[.317,hem+.048],[.222,1.071],[.158,1.142],
    [.153,1.229],[.164,1.305],[.218,1.458],[.236,1.567],[.181,1.618],[.085,1.661]]
  const n=compact?24:36
  grid(f,n,rows.length-1,K.cloth,(i,j)=>{
    const a=TAU*i/n,[r,y]=rows[j]
    const fold=j<3?.055*cos(a*11):j===3?.016*cos(a*11):0
    const nx=sin(a)*.711,nz=cos(a),ny=j<4?.17:j>8?.58:-.061
    const l=Math.hypot(nx,ny,nz)
    return [[r*(1+fold)*sin(a),y,r*(1+fold)*.744*cos(a)],[nx/l,ny/l,nz/l],
      j===1||j===5?ivory:tint(c,1+fold*1.411),i/n,y]
  })
  f.post(0,1.645,0,.097,.042,c,12,K.silk,.083)
  for(const s of sides){
    f.tube([s*.181,1.556,0],[s*.296,1.286,0],.076,.105,c,10,K.cloth)
    f.tube([s*.296,1.286,0],[s*.31,1.253,0],.106,.109,ivory,10,K.cloth)
    f.beam([s*.082,1.659,.039],[0,1.511,.175],.022,.024,ivory,K.cloth)
  }
  f.beam([0,1.512,.174],[.122,1.43,.14],.027,.025,ivory,K.cloth)
  f.beam([.122,1.43,.142],[.093,1.25,.109],.023,.021,ivory,K.cloth)
  for(let i=0;i<3;i++)f.oval(.114-i*.008,1.406-i*.058,.151-i*.009,.016,.016,.017,brass,K.gold,6,3)
  f.oval(0,1.183,.117,.041,.029,.024,brass,K.bronze)
  rosette(f.at(-.087,hem+.184,.219,-.276),ivory,.078,.002,5)
  f.disc(0,0,0,.432,1.728,'prop','wood').noClimb=true
}

function boutiqueBag(f:Build,c:number){
  // The folded gusset is inset between the two broad paper faces.
  for(const s of sides){
    const p=f.at(0,0,0,s>0?0:PI)
    p.box(0,0,.096,.397,.384,.009,c,K.cloth)
    face(p,0,.032,.101,.396,.016,brass)
    face(p,0,.317,.101,.396,.007,brass)
    p.quad([.198,0,.096],[.198,0,-.096],[.174,.383,0],[.198,.383,.096],tint(c,.87),K.cloth)
    p.tri([.198,0,-.096],[.198,.383,-.096],[.174,.383,0],tint(c,.72),K.cloth)
    rosette(p.at(0,.177,.104),ivory,.082,.003,5)
    sweep(p,t=>[-.093*cos(t*PI),.335+.19*sin(t*PI),.11],11,.008,brass,K.silk,5)
    for(const a of sides)p.tube([.093*a,.335,.103],[.093*a,.335,.117],.016,.016,brass,7,K.gold)
  }
}
export function outfitter(r:Interior){
  const {g,v}=r
  rug(g.at(0,0,.75),2.7,6.36,0xa74753,0xffd398)
  pendantBar(g.at(0,0,-3.5),3.049,v.h,2.153,true)
  for(const s of sides){
    mannequin(g.at(2.137*s,0,2.571,-s*.408),s>0?0x365884:0xbd4f60,s>0)
    const f=g.at(s*6.51,0,.391,-s*half)
    const edge=s>0?0x225776:0x8a3443
    for(const a of sides){
      f.bevel(a*1.073,.003,.799,.086,2.734,1.967,edge,K.lacquer,.024)
      f.collider(a*1.073,0,.799,.105,2.743,1.978,'prop','wood').noClimb=true
      f.box(a*1.073,.196,1.791,.066,2.411,.026,brass,K.gold)
      f.post(a*.869,.057,.041,.027,2.571,brass,8,K.bronze)
      f.box(a*.865,.117,.023,.097,2.572,.061,ivory,K.lamp)
      const q=f.at(a*.883,2.612,1.802)
      f.collider(a*.904,0,1.797,.398,2.632,.144,'prop','wood').noClimb=true
      cascade(q,r.motion,2.562,.491,a,edge,5*s+a)
    }
    f.rod([-1.09,2.624,1.787],[1.09,2.624,1.787],.028,brass,K.bronze)
    f.bevel(0,2.691,.793,2.278,.124,2.076,walnut,K.wood,.034)
    f.box(0,2.72,1.833,2.177,.039,.018,brass,K.gold)
    // Thin highlights across the silver backing. Mirror glass remains
    // visible between them and retains the selected style's roughness.
    for(const t of [0,.158])f.quad([-.699,1.241+t,.082],[.669,1.845+t,.082],
      [.669,1.934+t,.082],[-.699,1.33+t,.082],0xdeedf0,K.enamel)
  }
  const threads=g.at(0,1.51,-5.844)
  threads.bevel(0,-.149,.004,3.454,1.258,.147,walnut,K.wood,.04)
  face(threads,0,-.057,.081,3.264,1.071,ivory)
  for(let j=-6;j<=6;j++){
    const x=j*.236,y=.27+.083*sin(j*2.337)
    const c=[0xb84f53,0xce8d70,0xe6ba68,0x78aa99,0x417693,0x514775,0x77405a][Math.floor((j+6)/2)]
    threads.box(x,y,.127,.208,.94-y,.037,c,K.cloth)
    threads.box(x,y+.059,.149,.207,.021,.012,brass,K.bronze)
    threads.post(x,.067,.156,.066,.166,c,10,K.cloth)
    threads.post(x,.212,.156,.072,.026,cedar,10,K.wood)
  }
  threads.box(0,0,.153,3.333,.067,.274,cedar,K.wood)
  boutiqueBag(g.at(-1.362,1.006,-3.541,.191),0x23516b)
  boutiqueBag(g.at(-.291,1.006,-3.423,-.183),0xc44866)
  // A pair of textile banners over the central runway, leaving an
  // uninterrupted sightline from the front window to the sample wall.
  for(const s of sides){
    const f=g.at(s*2.137,0,2.571)
    const col=s>0?0x365884:0xbd4f60
    f.rod([-.562,3.707,0],[.562,3.707,0],.022,brass,K.gold)
    for(const t of sides)f.post(t*.462,3.706,0,.009,v.h-3.706,brass,5,K.bronze)
    face(f,0,2.741,0,.87,.972,col,K.cloth)
    face(f,0,2.806,.003,.87,.034,brass,K.silk)
    rosette(f.at(0,3.24,.008),ivory,.263,.006,5)
    for(let i=-4;i<=4;i++)f.post(i*.097,2.643,0,.015,.104,brass,5,K.silk)
  }
}

function lampStand(g:Build,w:number=1.013,h=.572){
  g.bevel(0,.057,0,w-.127,h-.083,.664,walnut,K.wood,.026)
  g.bevel(0,h-.064,0,w,.064,.747,cedar,K.wood,.024)
  for(const s of sides){
    g.bevel(0,h*(.18+(s+1)*.151),.326,w-.203,h*.263,.051,0x954638,K.lacquer,.014)
    g.oval(0,h*(.311+(s+1)*.151),.37,.031,.031,.033,brass,K.bronze)
    for(const t of sides)g.post(s*(w*.5-.152),0,t*.272,.038,.121,walnut,6,K.wood)
  }
  g.collider(0,0,0,w,h,.726,'prop','wood').camera=false
}

export function showroom(r:Interior){
  const {g}=r
  rug(g.at(-4.344,0,3.068),4.14,3.58,0xeece94,0x684348)
  rug(g.at(4.611,0,2.51),3.84,3.46,0x336761,0xe2c18a)
  // Reuse the exact pieces the Home catalogue places. Preview lamps and
  // side tables occupy their own solids but never enter the saved layout.
  for(const s of sides){
    const f=g.at(4*s,0,5)
    decorate(f,item('lamp',s<0?2:1))
    f.disc(0,0,0,.243,1.593,'prop','wood').noClimb=true
    const q=g.at(7.806*s,0,-.08,-s*half)
    q.bevel(0,.971,0,3.523,1.966,.116,walnut,K.wood,.046)
    face(q,0,1.034,.063,3.381,1.841,0xecdec0,K.cloth)
    for(let j=0;j<4;j++){
      const x=(j-1.5)*.781
      const c=[0x7db4ca,0x74ab91,0xb44950,0xe4a84d][j]
      q.box(x,1.277,.113,.687,1.239,.081,c,K.cloth)
      q.box(x,1.28,.156,.578,.407,.024,tint(c,.717),K.cloth)
      q.box(x,2.325,.157,.573,.167,.023,tint(c,1.221),K.cloth)
      q.post(x,2.512,.167,.026,.139,brass,6,K.gold)
    }
    q.rod([-1.622,2.617,.151],[1.622,2.617,.151],.035,brass,K.bronze)
  }
  const tea=g.at(4.712,0,1.063)
  decorate(tea,item('table',1))
  tea.collider(0,0,0,1.32,.51,.7,'prop','wood').camera=false
  const a=g.at(-.034,0,-6.611)
  decorate(a,item('divider',1))
  a.collider(0,0,0,1.919,1.754,.38,'prop','wood')
  // Partial ceiling rafts divide two walk-in room sets. The light leaks
  // through the timber slats instead of a solid floating ceiling.
  for(const s of sides){
    const p=g.at(s*4.5,3.373,2.868)
    for(const k of sides){
      p.box(k*1.838,0,0,.147,.163,3.368,walnut,K.wood)
      p.box(k*1.838,-.038,0,.09,.043,3.221,glow,K.lamp)
      for(const t of sides)p.post(k*1.838,.153,1.446*t,.017,r.v.h-3.526,brass,6,K.bronze)
    }
    for(let i=-7;i<=7;i++)p.bevel(0,.166,.218*i,4.251,.085,.124,i%3?cedar:walnut,K.wood,.013)
    const card=g.at(4.611*s,1.904,-6.517)
    card.beam([0,0,0],[0,-.473,.723],.014,.014,brass,K.bronze)
    card.bevel(0,-.874,.723,.33,.41,.037,ivory,K.cloth,.014)
    for(let j=0;j<3;j++)face(card,-.022,-.809+j*.058,.745,j===2?.123:.197,.016,walnut)
    face(card,0,-.571,.745,.31,.091,0x267761)
  }
}

function teaLamp(f:Build,h:number){
  f.post(0,3.236,0,.018,h-3.227,brass,7,K.bronze)
  spin(f,[[.042,2.64],[.184,2.681],[.288,2.796],[.306,2.918],[.287,3.046],
    [.179,3.167],[.064,3.239]],0xffdda5,K.lamp,16)
  for(const y of [2.621,3.181])f.post(0,y,0,.143,.055,walnut,12,K.lacquer)
  f.post(0,2.437,0,.039,.181,0xb83439,8,K.cloth,.016)
  for(let j=0;j<8;j++){
    const a=f.at(0,0,0,TAU*j/8)
    a.rod([0,2.644,.133],[0,2.911,.31],.012,cedar,K.wood,4)
    a.rod([0,2.911,.31],[0,3.218,.133],.012,cedar,K.wood,4)
  }
}
export function teaSalons(r:Interior){
  const {g,v}=r
  for(const s of sides){
    const x=3.593*s
    rug(g.at(x,0,-1.694),4.62,3.5,0x723e35)
    rug(g.at(x,0,3.705),4.12,3.27,0x2c5d56)
    teaLamp(g.at(x,0,-1.694),v.h)
    // The round tables already include their trays and cups.
    r.props.effect('steam',g.p(x+.004,1.096,3.892),.392,4)
    const p=g.at(x,0,1.047)
    p.collider(0,0,0,3.998,1.297,.267,'prop','wood').noClimb=true
    p.box(0,.087,0,3.982,.934,.131,walnut,K.wood)
    for(const t of sides){
      p.box(t*1.919,0,0,.137,1.354,.196,cedar,K.wood)
      p.bevel(t*1.919,.006,0,.241,.113,.491,walnut,K.wood,.021)
      p.post(t*1.919,1.343,0,.093,.065,brass,8,K.bronze,.063)
      const a=p.at(0,0,0,t<0?0:PI)
      for(let j=-2;j<=2;j++){
        a.box(j*.72,.203,.066,.677,.726,.086,cedar,K.wood)
        face(a,j*.72,.239,.114,.574,.648,0xedd6ab,K.cloth)
        const q=a.at(j*.72,.459,.116)
        q.beam([-.18,-.147,.021],[.123,.247,.021],.012,.018,0x566750,K.panel)
        for(let i=0;i<3;i++)q.oval(-.121+.091*i,-.083+i*.122,.033,.083,.022,.013,0x62906e,K.cloth,6,3)
        rosette(q.at(.145,.261,.025),j%2?0xc15555:0xed9358,.076,.004,5)
      }
    }
    for(let i=-12;i<=12;i++)p.box(.146*i,1.005,0,.032,.231,.065,cedar,K.wood)
    p.bevel(0,1.207,0,3.943,.086,.203,walnut,K.wood,.02)
    for(const t of sides)p.box(0,1.232,.101*t,3.919,.016,.012,brass,K.gold)
    plant(g,s*6.778,0,1.057,.298,0x9dd2be)
  }
  r.props.effect('steam',g.p(-.879,1.26,-4.489),.366,4)
  const f=g.at(.896,1.006,-4.442)
  // Ceramic tea caddies with rolled rims, gilt paper bands and wooden lids.
  for(let i=0;i<4;i++){
    const jar=g.at(-1.395+i*.252,1.006,-4.817)
    spin(jar,[[.066,0],[.087,.02],[.092,.077],[.093,.269],[.084,.284],[.07,.297]],
      [0x377871,0x743535,0xc28b4e,0x415579][i],K.enamel,12)
    jar.post(0,.114,0,.096,.085,ivory,12,K.cloth)
    jar.post(0,.295,0,.082,.033,cedar,12,K.wood)
    jar.post(0,.319,0,.083,.011,brass,12,K.bronze)
  }
  // A tiered fretwork canopy over the counter.
  for(const s of sides){
    const a=f.at(-.896+1.886*s,2.06,-.1)
    a.post(0,.27,0,.053,v.h-3.336,cedar,8,K.wood)
    a.beam([0,.022,0],[-.651*s,.414,0],.072,.053,brass,K.bronze)
    a.post(0,-.112,0,.093,.512,walnut,8,K.lacquer)
    a.post(0,-.151,0,.088,.057,brass,8,K.bronze)
  }
  for(let i=0;i<3;i++)f.bevel(-.896,2.33+.088*i,-.1,4.33+i*.25,.09,.543+i*.144,i===1?brass:walnut,K.wood,.031)
  for(let i=-10;i<=10;i++)f.box(-.896+.163*i,2.126,-.093,.073,.206,.071,cedar,K.wood)
  f.box(-.896,2.053,-.093,3.601,.083,.146,walnut,K.wood)
}

function linenCloset(g:Build){
  g.bevel(0,.081,0,3.192,2.527,.678,walnut,K.wood,.043)
  g.bevel(0,2.574,0,3.282,.102,.729,cedar,K.wood,.021)
  g.box(0,.024,0,3.017,.122,.589,walnut,K.wood)
  for(const s of sides){
    for(const j of sides){
      const x=s*.767+j*.379
      g.bevel(x,.172,.331,.722,2.302,.111,cedar,K.wood,.026)
      face(g,x,.307,.391,.588,2.018,0x6d3737,K.lacquer)
      face(g,x,.337,.394,.539,1.959,0x9f5142,K.wood)
      for(let i=0;i<3;i++)g.box(x,1.972+.071*i,.4,.387,.019,.012,brass,K.bronze)
      g.rod([x-j*.242,1.062,.451],[x-j*.242,1.414,.451],.016,brass,K.gold,7)
      for(const y of [1.062,1.414])g.rod([x-j*.242,y,.393],[x-j*.242,y,.451],.018,brass,K.bronze)
    }
  }
  g.collider(0,0,0,3.221,2.642,.823,'prop','wood').noClimb=true
}

export function bedroom(r:Interior){
  const {g}=r
  rug(g.at(4.05,0,2.42),3.56,1.11,0xbf6670,0xffdda1)
  const side=g.at(2.125,0,4.175,PI)
  lampStand(side,.866)
  readingLamp(side.at(0,.572,0),0x983746)
  linenCloset(g.at(4.143,0,5.516,PI))
  const study=g.at(-4.137,0,5.746,PI)
  study.box(0,1.199,0,3.331,1.436,.089,walnut,K.wood)
  for(const y of [1.226,1.832,2.515])study.bevel(0,y,.142,3.372,.061,.421,cedar,K.wood,.013)
  for(const t of sides)study.box(1.587*t,1.246,.128,.097,1.317,.396,cedar,K.wood)
  for(const t of sides){
    for(let i=0;i<9;i++){
      const x=(i-4)*.115+t*.927,h=.285+.151*(.5+.5*sin(i*2.69+t*1.71))
      const a=study.at(x,t>0?1.288:1.895,.167)
      a.box(0,0,0,.103,h,.21,[0x476487,0xcd7160,ivory,0x4c857c][i%4],K.cloth)
      face(a,0,h-.113,.108,.078,.043,brass,K.gold)
    }
    const a=study.at(-t*1.09,t>0?1.288:1.895,.168)
    jar(a,0,0,0,.165,0x83b69e)
    plant(a,t*.457,0,0,.102,ivory)
  }
  r.props.effect('steam',g.p(-3.965,1.243,4.299),.314,3)
  for(const s of sides){
    const a=g.at(s*3.967,.951,-5.864)
    a.box(0,0,0,.786,2.017,.055,0x9a4748,K.cloth)
    face(a,0,.132,.031,.698,1.756,ivory,K.cloth)
    for(const y of [-.028,2.027])a.tube([-.48,y,.033],[.48,y,.033],.039,.039,cedar,8,K.wood)
    const sprig=(t:number):Pt=>[s*(.158*sin(t*5)-.041),.218+t*1.47,.058]
    for(let j=0;j<8;j++){
      a.rod(sprig(j/8),sprig((j+1)/8),.018-j*.001,walnut,K.wood,5)
      if(j>1)rosette(a.at(...sprig((j+1)/8)),j%2?0xbb414b:0xe19382,.086,.008,5)
    }
  }
  g.box(0,.919,-5.904,4.579,2.166,.093,walnut,K.wood)
  landscape(g.at(0,.941,-5.851),4.375,2.096)
  // Hand bound album, blank cream pages and a ribbon bookmark.
  const book=study.at(.054,1.288,.184,.062)
  for(const s of sides){
    book.box(s*.129,0,0,.258,.017,.284,0xc35364,K.lacquer)
    book.box(s*.127,.017,0,.244,.039,.267,ivory,K.cloth)
    for(let j=0;j<5;j++)book.flat(.128*s,.057,.043*j-.092,j===4?.113:.163,.007,0x907275,K.cloth)
  }
  book.box(0,.046,.029,.018,.012,.344,brass,K.silk)
  book.box(0,-.084,.201,.018,.142,.002,brass,K.silk)
  const toy=study.at(0,1.894,.154)
  toy.oval(0,.142,0,.133,.14,.108,ivory,K.cloth)
  toy.oval(0,.309,0,.159,.137,.117,ivory,K.cloth)
  for(const s of sides){
    toy.oval(s*.107,.447,0,.055,.091,.044,ivory,K.cloth)
    toy.oval(s*.107,.459,.031,.032,.048,.021,0xe6a4a8,K.cloth,7,4)
    toy.oval(s*.061,.331,.109,.014,.021,.009,ink,K.enamel,7,4)
    toy.oval(s*.093,.049,.084,.06,.047,.063,ivory,K.cloth)
    toy.oval(s*.054,.211,.108,.057,.037,.019,0xa93c47,K.silk)
  }
  toy.oval(0,.28,.119,.019,.012,.009,walnut,K.cloth,7,4)
}

// A raised patchwork surface on the bed. The stitch depressions and
// asymmetric folds share one normal field, rather than strips of flat trim.
export function duvet(f:Build,c:number){
  const n=compact?32:56
  const height=(x:number,z:number)=>{
    const seam=sin(x*PI*5)**2*sin(z*PI*5)**2
    return .647+.039*Math.sin(PI*x)*Math.sin(PI*z)+.022*seam+
      .018*(.5+.5*sin(x*19+z*8))*Math.sin(PI*x)*Math.sin(PI*z)
  }
  grid(f,n,n,K.cloth,(i,j)=>{
    const x=j/n,z=i/n,y=height(x,z)
    const nx=(y-height(x+.001,z))/.001138,nz=(y-height(x,z+.001))/.00125
    const l=Math.hypot(nx,1,nz)
    return [[-.425+1.138*x,y,-.625+1.25*z],[nx/l,1/l,nz/l],tint(c,1+(y-.647)*2.8),x*1.32,z*1.25]
  })
}
