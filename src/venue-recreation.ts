import {K,strip,type Build} from './geometry'
import {compact} from './build-mode'
import {corners,cos,half,PI,sin,TAU,type Pt,type XZ} from './math'
import {sweep} from './regions/harborForms'
import {counter,landscape,type Interior} from './venue-decor'
import {blue,brass,cascade,ceilingFan,face,glow,ink,ivory,numeral,rim,sides,walnut} from './venue-trim'

const rose=0xff759f,ice=0x7fe8ff,violet=0x7e59b7,navy=0x28233e

// Tiny festival prizes in the window of the machine. The ears, whiskers
// and paws are very small. Keep these static with the rest of the case.
function mascot(g:Build,c:number){
  const n=compact?6:9
  g.oval(0,.102,0,.114,.101,.118,c,K.cloth,n,5)
  g.oval(0,.235,.007,.152,.127,.142,c,K.cloth,n,6)
  for(const s of sides){
    g.oval(.078*s,.338,.006,.041,.121,.053,c,K.cloth,n,5)
    g.oval(.078*s,.355,.049,.021,.077,.018,rose,K.cloth,6,3)
    g.oval(.066*s,.242,.137,.013,.019,.012,navy,K.lacquer,6,3)
    g.oval(.076*s,.052,.083,.048,.054,.063,c,K.cloth,6,4)
    if(!compact)g.rod([.053*s,.207,.14],[.138*s,.186,.112],.004,navy,K.cloth,4)
  }
  g.oval(0,.211,.148,.015,.011,.009,0x7a4235,K.cloth,6,3)
}

function prizeMachine(r:Interior,f:Build,c:number){
  f.bevel(0,.075,0,1.669,.786,1.256,c,K.enamel,.065)
  f.box(0,.021,0,1.512,.093,1.061,navy,K.rubber)
  f.bevel(0,.14,.66,.727,.366,.058,navy,K.panel,.043)
  f.box(0,.391,.698,.663,.049,.037,brass,K.bronze)
  f.box(0,.837,-.569,1.632,1.472,.104,navy,K.panel)
  f.bevel(0,2.29,0,1.742,.421,1.34,c,K.lacquer,.046)
  f.box(0,2.337,.68,1.556,.292,.042,navy,K.panel)
  f.box(0,2.26,.241,1.552,.054,.279,glow,K.lamp)
  for(const s of sides){
    for(const t of sides)f.box(.783*s,.811,.561*t,.085,1.535,.072,navy,K.panel)
    f.box(.782*s,.886,.613,.046,1.335,.041,ivory,K.lamp)
    f.beam([s*.205,2.361,.722],[s*.607,2.596,.722],.024,.029,c,K.lamp)
    for(let j=0;j<3;j++)f.box(s*(.081+.146*j),2.451,.731,.067,.081,.019,j%2?ice:rose,K.lamp)
  }
  f.bevel(0,.701,.629,1.43,.198,.429,navy,K.panel,.044)
  f.post(-.343,.878,.688,.022,.176,brass,6,K.bronze)
  f.oval(-.343,1.058,.688,.074,.074,.074,rose,K.lacquer)
  f.post(.346,.901,.706,.107,.046,ice,12,K.lamp)
  f.box(0,.778,.847,.197,.069,.012,ink,K.rubber)
  f.rod([-.729,2.167,.093],[.728,2.167,.093],.031,rim,K.bronze)
  r.motion.move(f,'claw',f.x,()=>{
    f.box(0,2.079,.091,.241,.182,.174,ink,K.bronze)
    f.post(0,1.72,.098,.017,.378,rim,6,K.rubber)
    f.post(0,1.694,.096,.082,.096,c,8,K.enamel)
    for(let i=0;i<3;i++){
      const a=f.at(0,0,.096,i*TAU/3)
      a.beam([0,1.704,.064],[0,1.586,.213],.042,.047,ivory,K.bronze)
      a.beam([0,1.586,.213],[0,1.437,.124],.034,.037,ivory,K.bronze)
    }
  })
  for(let i=-1;i<=1;i++){
    mascot(f.at(i*.452,.859,.24,i*.319),[0xffdda6,0xfff5df,0xb6e3e6][i+1])
    for(let j=0;j<2;j++)f.oval(i*.471,.969+j*.17,-.154,.179,.172,.152,j?rose:violet,K.cloth,8,5)
  }
  f.collider(0,0,.063,1.679,2.713,1.369,'prop','metal').noClimb=true
}
function token(f:Build,c:number){
  f.bevel(0,.021,0,.938,.211,.802,navy,K.panel,.064)
  f.bevel(0,.159,0,.787,1.861,.684,c,K.lacquer,.065)
  f.bevel(0,1.381,.041,.791,.671,.754,navy,K.panel,.044)
  face(f,0,1.466,.429,.682,.48,c,K.lamp)
  for(const s of sides){
    numeral(f,.097*s,1.548,.433,s<0?1:0,.289,ivory)
    f.box(.349*s,.341,.344,.024,.846,.017,ice,K.lamp)
  }
  f.bevel(0,.503,.34,.581,.317,.092,navy,K.panel,.036)
  f.box(0,.541,.415,.617,.071,.11,brass,K.bronze)
  f.box(0,1.062,.346,.521,.153,.075,navy,K.panel)
  f.box(0,1.122,.394,.39,.026,.029,glow,K.lamp)
  f.collider(0,0,0,.863,2.064,.849,'prop','metal').noClimb=true
}
function starfloor(g:Build){
  const mat=g.at(0,0,2.723)
  mat.plate(corners(4.128,4.613,.604),.0024,0x171a36,K.cloth)
  mat.plate(corners(4.031,4.523,.563),.0032,0xb19acb,K.cloth)
  mat.plate(corners(3.959,4.452,.522),.004,0x393f72,K.cloth)
  const p=(a:number,d:number,y=.005):Pt=>[d*sin(a),y,d*cos(a)]
  for(let j=0;j<48;j++){
    const a=TAU*j/48,b=TAU*(j+1)/48
    const c=j<24?0x7699c9:0xba83a5
    mat.quad(p(a,1.393),p(b,1.393),p(b,1.154),p(a,1.154),c,K.cloth)
    if(j%6!==5)mat.quad(p(a,1.333,.0059),p(b,1.333,.0059),
      p(b,1.22,.0059),p(a,1.22,.0059),0x454373,K.cloth)
  }
  for(let j=0;j<8;j++){
    const a=TAU*j/8,tip=p(a,j%2?.773:1.115)
    mat.tri(p(a,0),p(a-.361,.359),tip,j%2?0xb293a5:0xecbd72,K.cloth)
    mat.tri(p(a,0),tip,p(a+.361,.359),j%2?0x897da6:0xffebbb,K.cloth)
  }
  for(const s of sides){
    const c=s<0?rose:ice
    const path:XZ[]=[[s*.442,4.773],[s*1.635,4.148],[s*1.635,1.241],[s*3.227,-.468],[s*3.227,-1.331]]
    strip(g,path,.192,.0087,s<0?0x723454:0x284f78,K.cloth)
    strip(g,path,.069,.0095,c,K.enamel)
    for(let i=0;i<3;i++){
      const a=g.at(3.227*s,.01,-.511-i*.357)
      for(const k of sides)a.quad([0,0,-.163],[k*.284,0,.017],[k*.284,0,.106],[0,0,-.074],c,i===0?K.lamp:K.enamel)
    }
    for(const t of sides)for(let j=0;j<3;j++){
      const x=s*(.509+j*.309),z=t*(1.653+.178*sin(j*4.072))
      const f=mat.at(x,.0053,z)
      const a=j===1?.104:.062
      f.quad([0,0,-a],[a*.393,0,0],[0,0,a],[-a*.393,0,0],ivory,K.cloth)
      f.quad([-a*.809,.0008,0],[0,.0008,-a*.376],[a*.809,.0008,0],[0,.0008,a*.376],ivory,K.cloth)
    }
  }
}
export function arcadeArt(r:Interior){
  const {g}=r
  starfloor(g)
  for(const s of sides){
    const c=s<0?rose:ice
    // Hang the pixel mascots *above* the game rows. Moving stereo
    // indicators are part of the same buffer as the cabinet displays.
    const beat=g.at(3.228*s,3.086,-3.614)
    for(const t of sides)beat.post(t*1.593,.362,0,.022,r.v.h-3.448,rim,8,K.bronze)
    beat.bevel(0,-.396,0,4.461,.817,.278,navy,K.panel,.054)
    face(beat,0,-.338,.143,4.31,.691,0x130f26,K.darkGlass)
    for(const t of sides){
      for(let j=0;j<5;j++){
        const x=(.647+j*.304)*t
        face(beat,x,-.231,.146,.228,.471,0x362554)
        for(let i=0;i<5;i++)face(beat,x,-.172+i*.083,.15,.199,.012,violet,K.enamel)
        r.motion.move(beat,'equalizer',x*2.91,()=>{
          face(beat,x,-.038,.154,.211,.076,c,K.lamp)
        })
      }
      beat.box(0,t*.362,.142,4.076,.016,.012,c,K.lamp)
    }
    const sprite=s<0?[0x22,0x14,0x3e,0x6b,0x7f,0x22,0x41]:[0x08,0x08,0x1c,0x1c,0x3e,0x77,0x49]
    for(let j=0;j<7;j++)for(let i=0;i<7;i++)if(sprite[j]&(1<<i))
      face(beat,(i-3)*.087,(3-j)*.083-.038,.158,.079,.078,j<4?ivory:c,K.lamp)
    prizeMachine(r,g.at(s*6.836,0,-1.63,-s*half),c)
    token(g.at(s*4.31,0,1.7,-s*.376),s<0?violet:blue)
    const rail=g.at(3.217*s,0,-6.754)
    rail.box(0,.036,0,5.651,3.687,.264,navy,K.panel)
    rail.collider(0,0,0,5.684,3.746,.362,'prop','metal').noClimb=true
    const p=(j:number,dy:number):Pt=>[j*.361,2.963+dy+.361*sin(j*1.77),.191]
    for(let j=-7;j<7;j++){
      rail.rod(p(j,0),p(j+1,0),.036,c,K.lamp)
      rail.rod(p(j,-.263),p(j+1,-.263),.022,violet,K.lamp)
      rail.oval(j*.362,2.035+.307*cos(j*2.273),.167,.071,.071,.023,c,K.lamp,6,3)
    }
    for(let j=-1;j<=1;j++){
      const y=3.12+j*.41
      g.box(s*7.871,y,2.846,.148,.053,4.312,c,K.lamp)
      g.box(s*7.941,y,2.846,.146,.146,4.417,ink,K.panel)
    }
  }
}

function dressing(f:Build){
  counter(f,2.698,0x70627f,false)
  f.bevel(0,1.036,-.286,2.48,1.504,.199,walnut,K.wood,.051)
  f.bevel(0,1.179,-.19,2.153,1.202,.067,0x97bfd0,K.coloredGlass,.024)
  f.collider(0,1.002,-.282,2.48,1.548,.221,'prop','wood')
  for(const s of sides){
    for(let j=0;j<5;j++)f.oval(s*1.14,1.232+j*.273,-.148,.059,.059,.059,glow,K.lamp,8,4)
    for(let i=0;i<5;i++){
      const x=s*(.112+.207*i)
      f.oval(x,2.46,-.148,.069,.069,.069,glow,K.lamp,8,4)
    }
    f.post(s*.902,1.006,.113,.091,.19,ivory,10,K.enamel)
    for(let i=-1;i<=1;i++){
      const x=s*.902+i*.054,z=.125+.035*cos(i*5.764)
      f.rod([x,1.119,z],[x+i*.049,1.32+i*.025,z],.011,ink,K.lacquer)
      f.oval(x+i*.05,1.339+i*.025,z,.031,.049,.034,i%2?0xa75c51:0x714945,K.cloth)
    }
    for(let j=0;j<3;j++){
      const x=s*(.317+.14*j)
      f.bevel(x,1.006,.139,.116,.144+j*.036,.121,j%2?0xc06f8a:0xd4b197,K.enamel,.033)
      f.post(x,1.147+j*.036,.14,.037,.088,brass,7,K.gold)
    }
  }
  f.post(0,1.006,.137,.124,.055,ink,12,K.lacquer)
  f.post(0,1.059,.137,.103,.014,ivory,12,K.cloth)
}

export function photoArt(r:Interior){
  const {g}=r
  dressing(g.at(6.236,0,-.352,-half))
  const gallery=g.at(-6.782,0,-.339,half)
  // Backlit contact strip above the gallery with cut film perforations
  // and a dozen differently tinted exposures.
  const reel=gallery.at(0,3.081,0)
  reel.box(0,-.223,0,3.604,.537,.098,ink,K.panel)
  for(let j=0;j<12;j++){
    const x=(j-5.5)*.287
    face(reel,x,-.151,.053,.262,.321,[0x463947,0x365674,0x99443b,0x997447][(j+2)%4],K.enamel)
    reel.oval(x+.06,.073,.057,.041,.041,.008,glow,K.lamp,8,4)
    reel.tri([x-.114,-.132,.062],[x+.119,-.132,.062],[x+.044,.03,.062],0x263755,K.panel)
    reel.tri([x-.121,-.137,.064],[x+.053,-.137,.064],[x-.058,.071,.064],rim,K.enamel)
    for(const t of sides)for(let i=-1;i<=1;i++)face(reel,x+.09*i,.018+.221*t,.055,.052,.041,glow,K.lamp)
  }
  for(const t of sides)reel.box(t*1.483,-.138,-.134,.076,.245,.212,rim,K.panel)
  // Lenses and the contact printer sit on the customer side of the desk.
  const c=g.at(-4.873,1.006,2.577,half)
  for(let j=0;j<3;j++){
    const a=c.at(-1.07+j*.304,0,.136)
    a.post(0,0,0,.109,.194+j*.049,ink,14,K.rubber)
    for(const y of [.043,.075,.189+j*.049])a.post(0,y,0,.112,.019,y>.14?brass:rim,14,K.bronze)
    a.post(0,.208+j*.049,0,.098,.011,0x17455f,14,K.glass)
  }
  for(let j=0;j<4;j++){
    const print=c.at(-.469+j*.099,j*.005,-.173,.09*j)
    print.flat(0,.003,0,.221,.261,ivory,K.cloth)
    print.flat(0,.005,-.019,.197,.184,j%2?0x315770:0xb95a62,K.enamel)
    print.post(.043,.006,-.064,.034,.001,glow,8,K.enamel)
  }
  for(let i=-1;i<=1;i++)for(let j=0;j<2;j++){
    const a=gallery.at(i*1.095,1.061+j*.886,0)
    a.bevel(0,-.087,0,1.014,.737,.139,walnut,K.wood,.026)
    face(a,0,-.047,.072,.929,.666,ivory,K.cloth)
    landscape(a.at(0,.061,.077),.821,.496,(i+j)%2===0)
  }
  const set=g.at(0,0,-4.942)
  for(const s of sides){
    const x=s*3.152
    cascade(set.at(x,3.522,.253),r.motion,3.453,.728,s,0x984a5d,3+s)
    for(let i=-2;i<=2;i++)set.post(x+i*.142,3.408,.134,.016,.142,brass,6,K.bronze)
    const a=g.at(s*3.175,0,-1.837,-s*half-.298*s)
    for(let j=0;j<8;j++){
      const t=j*TAU/8,u=cos(t),v=sin(t)
      a.rod([u*.136,2.151+v*.136,-.509],[u*.648,2.151+v*.648,.172],.013,rim,K.bronze,5)
      a.rod([u*.646,2.151+v*.646,.164],[.646*cos(t+TAU/8),2.151+.646*sin(t+TAU/8),.164],.018,ivory,K.cloth,5)
    }
    a.bevel(0,2.016,-.596,.329,.277,.237,ink,K.panel,.039)
    a.post(0,2.264,-.568,.064,.091,brass,8,K.bronze)
    a.rod([0,1.523,0],[0,1.959,-.583],.028,rim,K.bronze,7)
    sweep(a,t=>[.065*sin(t*TAU),2.068-2.053*t,-.64+.611*t*t],12,.012,ink,K.rubber,5)
    const rail=g.at(s*2.439,0,-4.129)
    rail.box(0,3.979,0,.091,.151,3.366,rim,K.panel)
    for(const t of sides){
      rail.post(0,4.117,t*1.498,.017,.743,ink,6,K.bronze)
      rail.post(0,3.686,t*.949,.079,.319,ink,8,K.panel,.053)
      rail.post(0,3.564,t*.949,.173,.157,rim,12,K.panel,.097)
      rail.post(0,3.547,t*.949,.153,.019,glow,12,K.lamp)
    }
  }
  const cam=g.at(0,0,1.874,PI)
  for(let i=0;i<4;i++){
    const z=.153+i*.061
    cam.tube([0,1.417,z],[0,1.417,z+.026],.156+i*.005,.156+i*.005,ink,20,K.rubber)
  }
  const screen=cam.at(0,0,-.128,PI)
  screen.bevel(0,1.276,0,.471,.254,.036,rim,K.bronze,.008)
  face(screen,-.048,1.299,.021,.323,.204,0x294166,K.lamp)
  for(let j=-1;j<=1;j++){
    screen.tube([.176,1.39+j*.074,.012],[.176,1.39+j*.074,.037],.024,.024,j?ink:brass,9,K.panel)
    face(screen,-.059+j*.081,1.309,.026,.005,.183,ice,K.lamp)
  }
  for(const s of sides)face(screen,-.046,1.401+s*.037,.026,.297,.005,ice,K.lamp)
  cam.post(.168,1.598,0,.057,.053,rim,12,K.panel)
  cam.post(-.171,1.592,0,.044,.044,brass,12,K.bronze)
}

function rack(f:Build,football:boolean){
  for(const s of sides)for(const t of sides){
    f.post(s*1.501,0,t*.267,.038,1.672,rim,7,K.bronze)
    f.post(s*1.501,0,t*.267,.054,.097,ink,7,K.rubber)
  }
  for(let j=0;j<3;j++){
    const a=f.at(0,.106+j*.509)
    a.box(0,0,0,3.092,.094,.701,blue,K.enamel)
    for(const s of sides)a.rod([-1.487,.217,s*.27],[1.497,.217,.27*s],.024,steel,K.bronze)
    if(j===2)for(let i=-2;i<=2;i++){
      const x=i*.529
      a.tube([x,.31,-.284],[x,.31,.291],.218,.218,i%2?blue:0xb64146,12,K.rubber)
      a.tube([x,.31,.29],[x,.31,.307],.121,.121,rim,12,K.rubber)
      a.tube([x,.31,.306],[x,.31,.309],.067,.067,ink,12,K.rubber)
    }
    else for(let i=-2;i<=2;i++){
      const x=i*.54,ball=a.at(x,.31,0,i*.937)
      ball.oval(0,0,0,.216,.216,.216,football?ivory:0xe68044,K.rubber,10,7)
      if(football){
        for(let k=0;k<5;k++)ball.at(0,0,0,k*TAU/5).tube([0,0,.19],[0,0,.218],.066,.067,ink,5,K.rubber)
        ball.post(0,.172,0,.082,.04,ink,5,K.rubber)
      }else{
        for(const angle of [0,half]){
          const q=ball.at(0,0,0,angle)
          sweep(q,t=>[.218*cos(t*TAU),.218*sin(t*TAU),0],compact?10:14,.008,ink,K.rubber,4)
        }
      }
    }
  }
  f.collider(0,0,0,3.11,1.68,.74,'prop','metal').noClimb=true
}
const steel=0x9caebb
export function sportsHallArt(r:Interior){
  const {g}=r
  // Subtly framed play areas. Sports gear installs its own exact court
  // markings, hoops, nets and physics, also when looking through the door.
  for(const s of sides){
    for(const t of sides){
      ceilingFan(g.at(s*11.124,9.587,t*4.981),r.motion,1.923,2.449*s)
      const board=g.at(s*17.777,2.334,t*4.37,-s*half)
      board.bevel(0,0,0,3.109,1.297,.116,ink,K.panel,.055)
      face(board,0,.049,.061,2.989,1.183,t>0?blue:0xab4b38)
      face(board,0,.093,.064,2.888,1.093,ivory)
      const figure=board.at(-.796,.609,.069)
      // Runner and speed lines, legible from across the playing court.
      figure.oval(.133,.313,.032,.091,.091,.034,ink,K.enamel,12,5)
      figure.beam([.091,.194,.032],[-.103,-.067,.032],.126,.054,ink,K.panel)
      for(const sign of sides){
        figure.beam([.02,.128,.034],[sign*.21,.131-sign*.087,.034],.061,.036,ink,K.panel)
        figure.beam([sign*.21,.131-sign*.087,.034],[sign*.346,.16+sign*.041,.034],.061,.036,ink,K.panel)
        figure.beam([-.089,-.044,.034],[-.057+sign*.216,-.156+.11*sign,.034],.093,.047,ink,K.panel)
        figure.beam([-.057+sign*.216,-.156+.11*sign,.034],[sign*.402,-.337,.034],.074,.046,ink,K.panel)
      }
      for(let j=0;j<4;j++)face(board,.566,.262+j*.228,.069,1.621-.217*j,.087,j%2?ink:blue)
      for(const k of sides)board.box(k*1.194,.349,-.137,.153,.546,.175,rim,K.panel)
    }
    const x=14.924*s
    g.flat(x,.002,0,.081,19.883,ivory,K.enamel)
    g.flat(0,.0024,9.943*s,29.904,.089,ivory,K.enamel)
    g.flat(15.638*s,.002,0,1.035,14.963,blue,K.rubber)
    for(let i=-3;i<=3;i++)g.flat(15.638*s,.0027,1.972*i,.818,.048,ivory,K.enamel)
    rack(g.at(s*13.121,0,-11.779),s<0)
    for(let j=0;j<2;j++){
      const f=g.at(s*(5.39+4.162*j),5.746,-12.709)
      const c=j?blue:0xd7543e
      f.rod([-1.123,0,0],[1.123,0,0],.033,brass,K.bronze)
      face(f,0,-2.796,0,1.706,2.801,c,K.cloth)
      f.tri([-.853,-2.795,0],[0,-3.417,0],[.853,-2.795,0],c,K.cloth)
      for(const a of sides){
        f.box(.736*a,-2.702,.016,.026,2.585,.02,brass,K.cloth)
        f.beam([0,-3.17,.015],[a*.717,-2.656,.015],.016,.029,brass,K.cloth)
        f.box(a*.849,-.04,-.111,.091,.107,.324,ink,K.bronze)
      }
      numeral(f,0,-1.951,.036,1+j+(s>0?2:0),1.231,ivory,K.cloth)
    }
    for(let i=0;i<3;i++){
      const a=g.at(s*17.697,0,(i-1)*4.37,-half*s)
      a.bevel(0,1.536,0,3.691,.393,.178,ink,K.panel,.037)
      for(let j=-3;j<=3;j++)face(a,j*.493,1.685,.098,.271,.06,(i+j)%2?ivory:brass)
    }
  }
  const clock=g.at(0,2.356,-12.676)
  clock.bevel(0,-.338,0,5.557,1.763,.256,ink,K.panel,.068)
  face(clock,0,-.218,.133,5.284,1.514,0x101924,K.rubber)
  r.motion.clock(clock.at(0,0,.147))
  for(const s of sides){
    face(clock,0,.524+s*.238,.151,.1,.101,glow,K.lamp)
    clock.box(2.083*s,-.104,.133,.393,1.263,.091,s<0?blue:0xcb5348,K.panel)
    clock.box(s*1.905,.416,-.172,.274,.48,.316,rim,K.panel)
  }
}
