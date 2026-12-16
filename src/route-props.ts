import {K,type Build} from './geometry'
import {PI,sin,cos,type Pt} from './math'

const navy=0x202e3b,cream=0xfff6dc,gold=0xe9b956,reed=0xc78544,leaf=0x468a56
const sides=[-1,1]
export function cone(g:Build){
  g.bevel(0,0,0,.61,.077,.61,navy,K.rubber,.039)
  g.bevel(0,.074,0,.53,.058,.53,0xdf682f,K.enamel,.023)
  for(const [j,h] of [.13,.34,.48,.62,.75,.88].entries()){
    const top=[.34,.48,.62,.75,.88,.908][j]
    const r=(v:number)=>.26-v*.22
    g.post(0,h,0,r(h),top-h,j%2?cream:0xf96d25,12,j%2?K.lamp:K.enamel,r(top))
  }
  g.post(0,.907,0,.058,.024,navy,10,K.rubber)
}

// The ceramic pivots independently of its wicker frame on the rear carrier.
export function porcelainStand(g:Build){
  g.bevel(0,0,0,.47,.062,.42,navy,K.rubber,.016)
  for(const side of sides){
    for(const z of sides)g.bevel(.198*side,.037,.177*z,.033,.218,.031,reed,K.wood,.007)
    for(const h of [.061,.139,.212]){
      g.box(0,h,.188*side,.438,.046,.019,0xe4b468,K.wood)
      g.box(.215*side,h,0,.019,.046,.367,0xbc7e42,K.wood)
    }
    g.bevel(0,.201,side*.201,.11,.081,.018,navy,K.enamel,.007)
    for(const a of sides)g.beam([0,.261,side*.215],[a*.036,.215,side*.215],.011,.011,cream,K.lamp)
  }
}
export function celadon(g:Build){
  const glaze=0x9adfcf,blue=0x185584
  const profile=[
    [0,.088],[.026,.096],[.036,.085],[.081,.122],[.177,.153],
    [.223,.144],[.258,.126],[.302,.078],[.33,.059],[.398,.057],
    [.421,.079],[.444,.08],[.452,.073]
  ]
  for(let i=1;i<profile.length;i++){
    const [a,r]=profile[i-1],[b,s]=profile[i]
    g.post(0,a,0,r,b-a,[1,8,11].includes(i)?blue:i===12?gold:glaze,20,K.enamel,s)
  }
  g.post(0,.451,0,.063,.002,navy,18,K.plain)
  for(let j=0;j<10;j++){
    const f=g.at(0,0,0,j*PI/5)
    const p=(u:number,v:number):Pt=>[u,.24+v,.141-v*.44]
    f.quad(p(-.027,0),p(0,-.025),p(.027,0),p(0,.025),blue,K.enamel)
    f.oval(0,.239,.143,.011,.008,.006,cream,K.enamel,6,3)
  }
  for(const h of [.348,.382])g.post(0,h,0,.059,.008,blue,18,K.enamel)
}
export function mealCase(g:Build){
  g.post(0,.012,0,.172,.053,navy,16,K.rubber)
  for(let j=0;j<3;j++){
    const y=.051+j*.101
    g.post(0,y,0,.181,.094,j===1?0xba3428:0xdb5035,16,K.lacquer,.185)
    g.post(0,y+.092,0,.188,.013,gold,16,K.gold)
    for(let k=0;k<14;k++){
      const d=g.at(0,y+.05,0,k*PI/7)
      d.oval(0,0,.183,.016,.011,.005,cream,K.enamel,5,3)
    }
  }
  g.post(0,.359,0,.186,.031,0x6f211b,16,K.lacquer,.156)
  for(const j of sides){
    g.bevel(.184*j,.029,0,.027,.374,.061,navy,K.enamel,.008)
    g.beam([.188*j,.383,0],[.082*j,.429,0],.028,.031,gold,K.gold)
  }
  g.bevel(0,.416,0,.172,.029,.042,navy,K.enamel,.009)
}
export function teaBasket(g:Build){
  g.post(0,0,0,.137,.31,reed,14,K.wood,.186)
  for(let j=0;j<13;j++){
    const y=.025*j
    g.post(0,y,0,.14+y*.161,.012,j%2?0xe6b466:0x975830,16,K.wood)
  }
  for(let i=0;i<20;i++){
    const a=i*PI/10,s=sin(a),c=cos(a)
    g.rod([.141*s,.015,.141*c],[.19*s,.317,.19*c],.006,0xf4ce80,K.wood,5)
  }
  g.post(0,.297,0,.194,.028,0xf3c272,16,K.wood)
  for(let j=0;j<26;j++){
    const f=g.at(0,.33,0,j*2.399),z=(j%7)*.017
    const tip:Pt=[0,.062+.035*sin(j*5),z+.07]
    f.quad([0,-.028,z-.04],[-.037,.023,z+.026],tip,[.037,.023,z+.026],j%3?leaf:0x8ab345,K.leaf)
    f.rod([0,-.008,z-.017],tip,.003,0xc2c965,K.wood,4)
  }
}
export function iceBox(g:Build){
  g.bevel(0,.003,0,.527,.33,.361,0x2884ab,K.enamel,.039)
  g.bevel(0,.308,0,.535,.055,.366,0xe7fafa,K.enamel,.016)
  g.bevel(0,.282,0,.539,.024,.37,navy,K.rubber,.008)
  for(const s of sides){
    g.bevel(.182*s,.249,-.185,.049,.098,.021,gold,K.enamel,.006)
    g.bevel(.267*s,.159,0,.036,.063,.17,navy,K.enamel,.008)
    for(let j=0;j<3;j++){
      const a=j*PI/3,x=cos(a)*.102,y=sin(a)*.102
      g.rod([x,.145+y,s*.183],[-x,.145-y,s*.183],.009,cream,K.lamp,6)
    }
  }
}
