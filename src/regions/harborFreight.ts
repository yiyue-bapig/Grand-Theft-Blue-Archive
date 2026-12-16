import {Build,K} from '../geometry'
import {sides,lamp,bench,railing,ladder} from '../craft'
import type {City} from '../city'
import {PI,half,sin,cos,tint,corners,type Pt} from '../math'
import {curve} from './harborTools'
import {depotFinish} from './harborDepot'
import {containerFinish,craneFinish} from './harborRigging'
import {palletFinish} from './harborBerth'

// Painted marine steel, galvanized edges, dark rubber and faded safety yellow.
const iron=0x344752,dark=0x22323c,cream=0xe2dfce,trim=0x90a0a3
const mustard=0xe5ad3c,teal=0x387677,orange=0xe66631

function caution(g:Build,w:number,h:number){
  const count=Math.max(2,Math.floor(w/h*.83))
  const d=w/count
  g.box(0,0,0,w,h,.022,mustard)
  for(let i=0;i<count;i++){
    const a=i*d-w*.5
    g.quad([a,0,.014],[a+d*.59,0,.014],[a+d,h,.014],[a+d*.41,h,.014],dark)
  }
}

function metalRail(g:Build,w:number){
  const n=Math.ceil(w/1.494)
  g.collider(0,0,0,w,.992,.064,'rail','metal').camera=false
  for(const y of [.521,.966])g.box(0,y,0,w,.057,.052,mustard)
  g.box(0,.037,0,w,.146,.076,iron)
  for(let i=0;i<=n;i++)g.box((i/n-.5)*w,0,0,.056,1.023,.056,mustard)
}

function marker(city:City,g:Build,x:number,y:number,z:number){
  const f=g.at(x,y,z).detail(1)
  f.post(0,0,0,.113,.102,dark,8)
  f.post(0,.091,0,.091,.216,orange,8,K.lamp,.078)
  f.post(0,.297,0,.078,.037,cream,8,K.lamp)
  city.lamp(f,0,.196,0,.492)
}

function isoCrate(g:Build,hue:number,double=false){
  const f=g.at(0,.046,0),s=f.detail(2)
  const w=5.939,h=2.507,depth=2.416
  f.block(0,0,0,w,h,depth,hue,K.panel,'prop','metal')
  for(const a of sides){
    const u=f.at(0,0,depth*.5*a,a>0?0:PI)
    for(const y of [.006,h-.119])u.box(0,y,0,w,.113,.129,tint(hue,.76))
    for(const x of sides){
      u.box(x*(w*.5-.074),0,0,.132,h,.126,tint(hue,.78))
      for(const y of [0,h-.146])u.detail(1).box(x*(w*.5-.083),y,0,.182,.148,.164,iron)
    }
    for(let i=-9;i<=9;i++)u.detail(1).box(.28*i,.111,0,.134,h-.234,.097,tint(hue,.919))
    u.detail(1).box(-1.951,1.293,.068,1.39,.738,.045,cream,K.panel)
    u.detail(1).sign(-1.951,1.314,.096,1.344,.699,'S-07',iron,cream,'plate')
    u.detail(2).box(1.96,.412,.062,.839,.503,.056,tint(hue,.69))
    caution(u.detail(2).at(1.943,.428,.106),.733,.132)
    for(let i=0;i<3;i++)u.detail(2).box(1.89,.633+i*.069,.1,.584,.027,.021,cream)
    const end=f.at(w*.5*a,0,0,a*half)
    for(const p of sides){
      end.box(.587*p,.088,.016,1.117,h-.191,.067,tint(hue,.771))
      end.box(.587*p,.144,.069,1.003,h-.321,.034,hue)
      for(const t of sides){
        const x=.587*p+.327*t
        end.detail(2).post(x,.149,.142,.033,h-.246,trim,6)
        for(const y of [.246,1.78,2.205])end.detail(2).box(x,y,.114,.081,.120,.14,iron)
      }
      end.detail(2).box(.488*p,.858,.178,.429,.046,.055,cream)
    }
  }
  for(let i=-9;i<=9;i++)s.box(.28*i,h,0,.143,.037,2.275,tint(hue,.85))
  containerFinish(f,hue)
  if(double)isoCrate(g.at(0,h+.006,0),0x96a7a7)
}

function dockCrane(city:City,f:Build){
  const d=f.detail(1),m=f.detail(2)
  f.slab(corners(4.372,3.65,.471),.048,.383,0x78858f,K.tileDark,'stone','platform')
  f.box(0,.382,0,3.771,.168,3.168,dark)
  f.block(0,.551,0,2.346,3.791,2.193,cream,K.panel,'wall','metal')
  for(const k of sides){
    const u=f.at(0,0,0,k>0?0:PI)
    u.box(0,1.418,1.121,1.629,2.529,.107,teal)
    u.detail(1).sign(0,2.203,1.181,1.472,.742,'S-07',iron,cream,'plate')
    u.detail(1).box(0,1.537,1.181,1.383,.204,.049,iron)
    caution(u.detail(2).at(0,.695,1.101),2.238,.296)
    for(const a of sides){
      u.beam([a*1.736,.549,1.241],[a*1.074,3.687,.986],.286,.307,iron)
      u.detail(2).box(1.732*a,.523,1.247,.341,.132,.361,mustard)
    }
  }
  f.post(0,4.14,0,1.811,.53,iron,14,K.panel,1.602)
  f.post(0,4.662,0,1.684,.146,mustard,14)
  f.post(0,4.803,0,1.523,.492,dark,14)
  f.block(.151,5.129,0,6.601,.496,3.784,iron,K.panel,'platform','metal')
  for(const k of sides){
    metalRail(d.at(.177,5.616,1.868*k),6.493)
    f.box(.141,5.425,k*1.898,6.709,.135,.067,mustard)
  }
  metalRail(d.at(3.416,5.616,0,half),3.688)
  metalRail(d.at(-3.09,5.616,-1.535,half),.61)
  metalRail(d.at(-3.09,5.616,.847,half),1.966)
  // Leave a clear floor behind the top rung on the inspection platform.
  const service=ladder(city,f,-3.158,5.625,-.681,-half,6.145,false)
  service.name='登上吊机检修台'
  for(const k of sides){
    f.post(-3.332,0,-.681+.397*k,.067,5.207,mustard,7)
    for(let j=0;j<4;j++)d.beam([-3.347,.706+j*1.167,-.681+.397*k],[-1.093,.712+j*1.167,-.681+.397*k],.051,.067,iron)
  }
  for(let i=0;i<4;i++)curve(m,t=>[-3.36-.497*sin(t*PI),2.906+.637*i,-.681+.447*cos(t*PI)],9,.029,iron)
  f.block(1.43,1.934,0,.416,1.312,1.526,teal,K.panel,'prop','metal')
  for(let j=0;j<6;j++)d.box(1.676,2.075+.169*j,0,.115,.079,1.21,trim)
  for(const k of sides)f.detail(1).post(1.34,.592,k*.868,.096,3.677,k===1?mustard:iron,8)
  f.block(1.889,5.608,0,2.597,1.634,2.727,cream,K.panel,'wall','metal')
  f.box(1.912,6.978,0,2.667,.323,2.779,teal,K.panel)
  for(const a of sides){
    f.box(1.982,5.886,a*1.392,1.792,.831,.048,iron)
    for(let j=0;j<6;j++)m.box(1.989,5.913+.132*j,a*1.427,1.659,.061,.084,trim)
  }
  // Enclosed operator cab on the outer edge. The glass wraps around its nose.
  const cab=f.at(-1.841,5.618,1.032)
  cab.collider(0,0,0,2.372,2.156,1.481,'wall','metal')
  cab.box(0,0,0,2.371,.55,1.486,mustard)
  cab.box(0,.534,0,2.247,1.429,1.395,0x25434e,K.darkGlass)
  cab.box(0,1.951,0,2.557,.214,1.613,cream)
  for(const k of sides){
    for(const a of sides)cab.box(1.076*k,.51,.684*a,.107,1.48,.101,iron)
    cab.box(-.077,.537,k*.709,.063,1.437,.081,iron)
    cab.detail(2).box(-1.001,.441,k*.739,.338,.105,.038,0xfff3b9,K.lamp)
  }
  marker(city,cab,.94,2.15,0)
  // The upper A-frame carries twin stays to a box truss with a short counter-jib.
  const foot:Pt=[-.805,7.416,0],tip:Pt=[-16.57,12.083,0]
  for(const k of sides){
    const z=k*.756
    f.beam([-1.612,5.589,z],[.064,13.744,z*.542],.276,.405,cream)
    f.beam([2.433,7.253,z],[.064,13.744,z*.542],.323,.327,iron)
    f.beam([.074,13.649,z*.496],[-15.624,12.289,z*.619],.049,.052,dark)
    f.beam([.069,13.63,z*.51],[3.543,8.338,z*.75],.063,.066,dark)
    f.beam([-1.214,7.722,z],[3.652,8.287,z],.495,.664,iron)
    f.beam([-1.214,7.936,z*1.298],[3.652,8.501,z*1.298],.085,.184,mustard)
    for(const level of [0,1])f.beam([foot[0],foot[1]+level*.923,z],[tip[0],tip[1]+level*.366,z*.52],
      .247,.234,level?cream:mustard)
    const joint=(a:number,top:boolean):Pt=>[foot[0]-15.765*a,foot[1]+4.667*a+(top?.92-.554*a:0),z*(1-.48*a)]
    for(let j=0;j<12;j++){
      const a=j/12,b=(j+1)/12
      f.beam(joint(a,j%2===0),joint(b,j%2===1),.138,.163,iron)
      if(j%2===0)d.beam(joint(a,false),joint(a,true),.107,.137,cream)
      if(k===1)d.beam(joint(a,true),[joint(a,true)[0],joint(a,true)[1],-joint(a,true)[2]],.153,.108,iron)
    }
    f.tube([-16.53,12.224,.302*k],[-16.53,12.224,.524*k],.409,.409,iron,10)
    d.rod([-16.685,12.112,.369*k],[-16.635,4.371,.253*k],.033,dark)
  }
  f.box(.083,13.599,0,.844,.292,1.185,mustard)
  marker(city,f,.089,13.842,0)
  marker(city,f,-16.51,12.539,0)
  f.box(-16.642,3.971,0,.667,.698,.898,mustard)
  for(const k of sides)caution(d.at(-16.635,4.134,k*.467,k>0?0:PI),.654,.202)
  curve(d,t=>[-16.642+.266*sin(t*PI*1.59),3.658+.336*cos(t*PI*1.59),0],13,.071,iron)
  f.box(3.403,7.003,0,1.064,1.703,2.19,0x869499)
  for(let j=0;j<4;j++)d.box(3.944,7.063+j*.419,0,.041,.069,2.091,iron)
  for(let j=0;j<6;j++){
    const u=(j+.5)/6
    f.collider(-.805-15.765*u,7.346+4.667*j/6,0,2.651,1.726-.53*u,1.638-.724*u,'wall','metal').noClimb=true
  }
  craneFinish(f)
}

function bollard(g:Build){
  g.post(0,.017,0,.137,.768,iron,8)
  for(const y of [.363,.622])g.post(0,y,0,.14,.114,mustard,8)
  g.post(0,.771,0,.127,.044,cream,8,K.lamp)
  g.disc(0,0,0,.14,.772,'prop','metal').camera=false
}

export function freightPier(city:City,g:Build){
  g.flat(-168.861,.032,15.762,19.016,9.047,0x969fa3,K.tileDark)
  for(const z of [10.843,20.693]){
    g.flat(-168.966,.048,z,18.978,.111,0xe3d6b1)
    railing(g,[-180.648,z<14?9.373:22.607],[-158.238,z<14?9.373:22.607],0,'dark')
  }
  for(const z of [10.748,20.899])lamp(city,g,-177.891,z,'electric',4.218)
  dockCrane(city,g.at(-166.469,0,19.449,.369))
  isoCrate(g.at(-172.153,0,11.266),0x43787c,true)
  isoCrate(g.at(-165.966,0,11.266),0xb9a175)
  bench(city,g,-173.633,21.394,PI,2.919)
  for(const x of [-175.672,-162.382])bollard(g.at(x,0,12.51))
  for(const z of [13.16,17.156])g.flat(-168.771,.053,z,16.188,.088,0xe8c366)
  for(let j=0;j<8;j++){
    const x=-175.212+j*1.612
    g.detail(2).flat(x,.058,15.314,.894,.085,cream)
    g.detail(1).at(x,.061,12.931,.737).flat(0,0,0,.737,.139,mustard)
  }
  g.box(-166.542,.046,19.274,5.863,.031,4.458,iron,K.panel)
  caution(g.at(-166.53,.112,21.493),5.635,.205)
  g.box(-166.53,.064,21.436,5.693,.275,.094,iron)
  city.mark('西渡口',[-174.775,0,15.239],'码头')
}

// The former storage depots now share the quayside street with traditional shops.
// Loading shutters, exterior services and roof plant stay within their parcels.
export function warehouse(city:City,g:Build,w:number,d:number,h:number,style:number){
  const service=g.at(0,0,-d/2,PI)
  const side=g.at(w/2,0,0,half)
  const tintColor=style===1?teal:iron
  if(style!==2){
    const panel=g.at(0,0,d/2)
    for(const a of sides){
      panel.box(a*(w/2-.478),.198,.257,.428,h-.179,.317,tintColor,K.panel)
      panel.box(a*(w/2-.478),3.012,.449,.405,1.571,.084,mustard)
      panel.detail(2).box(a*(w/2-.478),3.178,.497,.419,.204,.064,iron)
      panel.detail(2).box(a*(w/2-.478),3.633,.497,.419,.201,.064,iron)
    }
    const fascia=panel.at(0,h-2.89,.385)
    fascia.box(0,0,0,w-.906,2.894,.246,tintColor,K.panel)
    fascia.box(0,.131,.113,w-.841,.134,.139,mustard)
    for(let j=0;j<3;j++){
      const x=-w*.23+j*.43
      fascia.beam([x,.597,.143],[x+.511,1.378,.143],.168,.062,mustard,K.enamel)
      fascia.beam([x+.511,1.378,.143],[x,2.159,.143],.168,.062,mustard,K.enamel)
    }
    for(let j=0;j<8;j++)fascia.detail(1).box(w*.234,.539+j*.231,.196,w*.319,.154,.187,trim)
    for(let j=0;j<3;j++){
      const x=1.674+.218*j
      side.detail(1).post(x,.176,.23,.083,h+.839,j===2?mustard:trim,8)
      side.detail(1).rod([x,h+.981,.22],[x,h+.981,-1.127],.087,j===2?mustard:trim)
    }
    for(let i=0;i<h/2.682;i++)side.detail(2).box(1.875,.441+2.682*i,.271,.816,.109,.286,iron)
    side.box(0,.122,.238,2.368,1.297,.583,tintColor,K.panel)
    side.collider(0,0,.241,2.371,1.445,.592,'prop','metal')
    for(let j=0;j<7;j++)side.detail(2).box(-.368,.339+.123*j,.542,1.04,.069,.053,trim)
    caution(side.detail(2).at(.63,.263,.544),.734,.168)
    marker(city,side,.812,1.441,.322)
  }
  const roll=service.at(0,0,.515)
  roll.box(0,.111,0,4.113,2.635,.155,iron)
  roll.box(0,.146,.088,3.748,2.368,.073,0x7b8d94)
  for(let i=0;i<19;i++)roll.detail(1).box(0,.19+.122*i,.132,3.731,.029,.051,0x576d79)
  roll.box(0,.098,.161,3.876,.113,.139,mustard)
  roll.box(0,2.637,.117,4.322,.338,.348,tintColor)
  roll.box(0,2.87,.362,4.532,.166,.968,trim)
  roll.box(0,2.726,.369,1.818,.055,.223,0xfff6d2,K.lamp)
  roll.collider(0,0,-.206,4.125,2.974,.801,'wall','metal')
  for(const s of sides){
    caution(roll.detail(2).at(1.532*s,2.654,.309),.899,.167)
    roll.box(2.081*s,.036,.137,.183,2.673,.209,iron)
    bollard(roll.at(2.103*s,0,.579))
    roll.detail(1).flat(2.076*s,.041,1.063,.092,2.021,mustard)
  }
  const r=g.at(.36,h+.187,0)
  const deck=r.at(-.46,0,1.988)
  deck.block(0,0,0,4.553,1.182,1.092,0x97a6ac,K.panel,'prop','metal')
  for(const x of [-1.386,0,1.386]){
    // Keep the rotor clear at +1.245. A lower sheet closes the well and
    // the old bars span the new annular lip above the fan.
    deck.detail(1).post(x,1.179,0,.447,.033,dark,12)
    deck.detail(1).post(x,1.279,0,.127,.047,trim,8)
    for(let j=0;j<5;j++)deck.detail(2).at(x,1.275,0,PI*j/5).box(0,0,0,.838,.027,.029,trim)
  }
  for(const z of [-.34,.341])r.detail(1).box(0,.071,z,w-.878,.089,.099,iron)
  marker(city,r,-w/2+.011,.769,-d*.5+.194)
  depotFinish(g,w,d,h,style)
}

// Two lockable pallet cages by the unloading point, with canvas-covered stock.
export function stock(g:Build){
  for(const x of [-.872,.872]){
    const f=g.at(x,.02,0),d=f.detail(2)
    f.block(0,0,0,1.601,1.291,1.221,0x948575,K.cloth,'prop','metal')
    for(const k of sides){
      f.box(k*.754,0,0,.113,1.494,1.31,iron)
      for(const y of [.034,.489,.978,1.366])f.detail(1).box(0,y,.614*k,1.616,.072,.084,trim)
      for(let j=-2;j<=2;j++)d.box(j*.264,.106,.623*k,.027,1.293,.055,iron)
      caution(d.at(0,1.007,.684*k,k>0?0:PI),.733,.128)
    }
    f.detail(1).box(0,1.294,0,1.288,.131,1.078,x<0?teal:mustard,K.cloth)
    palletFinish(f,x<0?teal:mustard)
  }
}
