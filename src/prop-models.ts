import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import type {City} from './city'
import type {LooseItem} from './streetlife-items'
import {unlitLamp,type StreetLamp} from './street-lamps'
import {Build,GeometrySet,K} from './geometry'
import {cos,half,PI,sin,TAU,type Pt,vec} from './math'

// All dimensions below are in metres. Models and their compound colliders
// share one origin, half way up the body, even after it comes to rest on its side.
const catalogue={
  // label, width, height, depth, mass in kg, sound, break speed, freeboard
  cart:['鲜果车',2.04,2.12,1.12,33,'propWood',0,.19],
  basket:['竹果筐',.596,.20,.596,.85,'propWood',0,.37],
  orange:['蜜橘',.166,.166,.166,.18,'propFruit',0,.15],
  pear:['青梨',.166,.166,.166,.21,'propFruit',0,.13],
  crate:['木箱',.752,.666,.678,8.5,'propWood',6.55,.24],
  empty:['空木箱',.752,.462,.678,3.45,'propWood',0,.34],
  urn:['青花瓷罐',.58,.702,.58,4.3,'propPot',3.74,0],
  blossom:['花盆',.55,.452,.55,5.8,'propPot',3.39,0],
  table:['茶桌',1.14,.756,.735,12.6,'propWood',0,.18],
  chair:['靠背椅',.484,.898,.5,4.35,'propWood',0,.14],
  bin:['回收桶',.63,.877,.63,6.16,'propMetal',0,.08],
  lid:['桶盖',.665,.099,.665,1.18,'propMetal',0,.27],
  barrier:['路障',1.52,.92,.58,7.1,'propMetal',0,.26],
  board:['店招',.687,1.121,.574,4.35,'propWood',0,.25],
  carton:['纸箱',.684,.54,.621,1.95,'propWood',0,.38],
  stool:['矮凳',.428,.412,.428,2.35,'propWood',0,.27],
  luggage:['行李箱',.458,.669,.31,6.7,'propMetal',0,.13],
  sign:['路牌',.677,1.286,.465,5.3,'propMetal',0,.07],
  basketball:['篮球',.24,.24,.24,.615,'ball',0,.33],
  football:['足球',.22,.22,.22,.428,'ball',0,.36],
  volleyball:['排球',.214,.214,.214,.271,'ball',0,.38],
  umbrella:['雨伞',1.244,1.108,1.244,.53,'propWood',0,.14],
  drink:['果茶',.093,.217,.093,.415,'propFruit',0,.07],
  bun:['鲜包',.134,.106,.134,.105,'propFruit',0,.23],
  haw:['糖葫芦',.066,.414,.066,.156,'propFruit',0,.04],
  parcel:['邮包',.558,.434,.486,1.52,'propWood',0,.36],
  beach:['彩球',.316,.316,.316,.217,'ball',0,.4],
  cone:['路锥',.462,.641,.462,2.78,'propMetal',0,.11],
  hamper:['空竹筐',.575,.395,.575,.91,'propWood',0,.35],
  pole:['路灯',.426,3.65,.426,39,'propMetal',0,0],
  float:['系泊浮标',.693,.866,.693,8.25,'propMetal',0,.19],
  boardEnd:['断板',.493,.052,.151,.48,'propWood',0,.33],
  china:['碎瓷',.192,.051,.132,.16,'propPot',0,0],
  terra:['陶片',.192,.051,.132,.16,'propPot',0,0],
  root:['金盏花',.297,.224,.297,.44,'propWood',0,.31]
} as const
export type PropKind=keyof typeof catalogue
export type StandKind=Exclude<PropKind,'boardEnd'|'china'|'terra'|'root'>
export const handKinds=['carton','crate','empty','chair','stool','table','basket','orange','pear','luggage',
  'bin','lid','barrier','board','sign','basketball','football','volleyball','umbrella','drink','urn','blossom','bun','haw'] as const
export type HandKind=typeof handKinds[number]
export const isHandKind=(v:unknown):v is HandKind=>(handKinds as readonly unknown[]).includes(v)
export const isBall=(kind:PropKind)=>kind==='basketball'||kind==='volleyball'||kind==='football'||kind==='beach'
export const supportsFeet=(k:PropKind)=>k==='carton'||k==='crate'||k==='empty'||k==='stool'||k==='table'||k==='parcel'
export function specification(kind:PropKind){
  const [label,w,h,d,mass,sound,breaking,float]=catalogue[kind]
  return {label,w,h,d,mass,sound,breaking,float}
}
export type PropForm=Omit<ReturnType<typeof specification>,'h'|'w'|'d'>&{
  h:number;w:number;d:number
  geometry:T.BufferGeometry
  parts:R.ColliderDesc[]
}

const cream=0xffe4a3,cedar=0xad5735,wood=0xda934e,dark=0x713929,brass=0xf1b952
const jade=0x26796e,rust=0xba4935,steel=0x3c525d,ivory=0xfff5da,ink=0x254779,teal=0x218589
const sides=[-1,1]
const axisY=vec(0,1,0)
const axisX=vec(1,0,0)

// Weights describe how the total mass is distributed. The canopy is light,
// while the axles, produce, seat frames and cast iron feet sit much lower.
class Hull{
  private parts:{shape:R.ColliderDesc,weight:number}[]=[]
  constructor(private h:number){}
  add(shape:R.ColliderDesc,x:number,y:number,z:number,weight=1){
    this.parts.push({shape:shape.setTranslation(x,y-this.h*.5,z),weight})
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,weight=1,yaw=0){
    const shape=R.ColliderDesc.cuboid(w*.5,h*.5,d*.5)
    if(yaw)shape.setRotation(new T.Quaternion().setFromAxisAngle(axisY,yaw))
    this.add(shape,x,y+h*.5,z,weight)
  }
  post(y:number,r:number,h:number,weight=1){
    this.add(R.ColliderDesc.cylinder(h*.5,r),0,y+h*.5,0,weight)
  }
  // The radius of a turned pot varies considerably from neck to shoulder.
  profile(rings:number[][]){
    const points:number[]=[]
    for(const [y,r] of rings)for(let i=0;i<16;i++){
      const a=i*TAU/16
      points.push(r*cos(a),y-this.h*.5,r*sin(a))
    }
    const shape=R.ColliderDesc.convexHull(new Float32Array(points))
    if(shape)this.add(shape,0,this.h*.5,0)
    else this.post(0,rings[0][1],this.h)
  }
  finish(mass:number,fruit:boolean,bounce=0){
    const sum=this.parts.reduce((n,p)=>n+p.weight,0)
    return this.parts.map(({shape,weight})=>shape.setMass(mass*weight/sum)
      .setRestitution(bounce||(fruit?.36:.105)).setFriction(bounce?.57:fruit?.47:.675)
      .setRestitutionCombineRule(bounce?R.CoefficientCombineRule.Max:R.CoefficientCombineRule.Average)
      .setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS|R.ActiveEvents.COLLISION_EVENTS)
      .setContactForceEventThreshold(mass*10))
  }
}

function cart(g:Build,h:Hull){
  // Four spoked wheels, paired axles and brass hub pins.
  for(const s of sides){
    const x=.63*s
    g.tube([x,.265,-.469],[x,.265,.469],.034,.034,steel,9,K.panel)
    g.bevel(x-.07*s,.267,0,.087,.326,.753,dark,K.wood)
    for(const j of sides){
      const f=g.at(x,.265,.406*j)
      const p=(i:number,r:number):Pt=>[r*cos(i*TAU/18),r*sin(i*TAU/18),0]
      for(let i=0;i<18;i++){
        f.rod(p(i,.246),p(i+1,.246),.02,steel,K.rubber,7)
        f.rod(p(i,.22),p(i+1,.22),.019,wood,K.wood,6)
        if(!(i%2))f.rod([0,0,0],p(i,.221),.014,cedar,K.wood,6)
      }
      f.tube([0,0,-.041],[0,0,.041],.057,.057,brass,10,K.bronze)
      const wheel=R.ColliderDesc.cylinder(.026,.265)
      wheel.setRotation(new T.Quaternion().setFromAxisAngle(axisX,half))
      h.add(wheel,x,.265,.406*j,1.57)
    }
  }
  g.bevel(0,.515,0,1.83,.252,.782,cedar,K.wood)
  g.bevel(0,.752,0,1.898,.066,.903,wood,K.wood)
  h.box(0,.507,0,1.891,.311,.896,9)
  for(const s of sides){
    const f=g.at(0,0,s*.401,s===1?0:PI)
    for(let i=-6;i<=6;i++)f.bevel(.136*i,.549,0,.132,.192,.026,i%2?jade:0x358c7a,K.lacquer,.006)
    for(const y of [.531,.726])f.box(0,y,.016,1.812,.025,.022,brass,K.bronze)
    f.bevel(0,.547,.022,.538,.194,.027,0x154938,K.lacquer)
    f.sign(0,.555,.037,.435,.177,'鲜果',0xffdf91,-1,'text')
    for(const j of sides){
      const x=.854*j
      f.post(x,.741,-.029,.031,1.252,cedar,9,K.wood)
      f.post(x,.807,-.029,.038,.094,brass,9,K.bronze)
      // Posts are separate so fruit can roll through the opening.
      h.box(x,.817,s*.372,.063,1.192,.063,.38)
      f.beam([x,1.666,-.029],[x-j*.253,1.916,-.029],.046,.048,dark,K.wood)
      f.post(.733*j,1.745,.021,.009,.161,brass)
      f.oval(.733*j,1.69,.021,.071,.098,.071,0xd6412d,K.silk,10,6)
      for(const y of [1.591,1.774])f.post(.733*j,y,.021,.041,.019,brass,9,K.bronze)
      f.post(.733*j,1.506,.021,.013,.086,rust,6,K.silk)
    }
    f.box(0,1.907,-.029,1.86,.063,.087,dark,K.wood)
    // A striped tent with a stitched round valance. Both faces have thickness.
    for(let i=-5;i<=5;i++){
      const x=i*.185,c=i%2?0xd8462f:ivory
      f.beam([x,2.116,-.403],[x,1.95,.153],.185,.026,c,K.cloth)
      f.box(x,1.864,.15,.185,.091,.019,c,K.cloth)
      for(let j=0;j<6;j++){
        const p=(k:number):Pt=>[x+.0925*cos(k*PI/6),1.865-.061*sin(k*PI/6),.16]
        f.tri([x,1.866,.16],p(j+1),p(j),c,K.cloth)
        f.rod(p(j),p(j+1),.005,cream,K.silk)
      }
    }
    h.add(R.ColliderDesc.cuboid(1.017,.019,.289)
      .setRotation(new T.Quaternion().setFromAxisAngle(axisX,.29*s)),0,2.029,.276*s,.51)
  }
  g.bevel(0,2.103,0,2.056,.043,.057,brass,K.bronze)
}

function basket(g:Build,h:Hull){
  const n=20
  g.post(0,0,0,.268,.03,wood,n,K.wood)
  h.post(0,.268,.029,1.4)
  for(let i=0;i<n;i++){
    const f=g.at(0,0,0,TAU*i/n)
    f.rod([0,.011,.267],[0,.191,.285],.009,cream,K.plain,5)
    for(let j=0;j<7;j++){
      const y=.016+j*.023
      const p=(k:number,t:number):Pt=>{
        const a=TAU*(i+k)/n,r=.267+t*.094+((i+j+k)%2?.006:-.006)
        return [r*sin(a),t,r*cos(a)]
      }
      g.quad(p(0,y),p(1,y),p(1,y+.021),p(0,y+.021),j===5?jade:j%2?0xe6ab57:wood)
    }
    for(const y of [.026,.178,.191]){
      const r=.266+.093*y
      f.rod([0,y,r],[r*sin(TAU/n),y,r*cos(TAU/n)],.011,y===.191?cream:dark)
    }
  }
  for(let i=0;i<10;i++){
    const a=i*TAU/10
    h.box(.265*sin(a),.024,.265*cos(a),.172,.171,.024,.23,a)
  }
}

function fruit(g:Build,h:Hull,pear:boolean){
  const color=pear?0xc2d74a:0xff861c
  g.oval(0,.082,0,.083,.081,.083,color,K.plain,12,8,.014)
  if(pear)g.oval(0,.125,0,.054,.053,.054,0xd5e456,K.plain,10,6)
  g.rod([0,.15,0],[.011,.198,.003],.005,dark,K.wood,6)
  g.oval(-.019,.176,.005,.034,.008,.015,0x4f9a36,K.plain,7,4)
  g.oval(.025,.17,-.01,.022,.007,.011,0x79bd39,K.plain,7,4)
  h.add(R.ColliderDesc.ball(.083),0,.083,0)
}

function crate(g:Build,h:Hull,open:boolean){
  const height=open?.462:.666
  for(let i=-2;i<=2;i++){
    g.bevel(.138*i,0,0,.136,.051,.616,wood,K.wood,.008)
    if(!open)g.bevel(.138*i,.621,0,.136,.045,.616,i%2?wood:0xe8b06a,K.wood,.007)
  }
  if(open)h.box(0,0,0,.687,.05,.616)
  else h.box(0,0,0,.748,height,.674)
  for(let i=0;i<4;i++){
    const w=i%2?.678:.752,d=i%2?.752:.678
    const f=g.at(0,0,0,i*half).at(0,0,d*.5-.045)
    if(open)h.box(f.x,0,f.z,w,.462,.075,.8,f.yaw)
    for(let j=0;j<(open?4:6);j++){
      const y=.015+j*.107
      if(open&&j===3){
        for(const s of sides)f.bevel((w*.25+.048)*s,y,0,w*.5-.163,.095,.044,wood,K.wood,.009)
      }else f.bevel(0,y,0,w-.057,.098,.044,j%2?wood:0xe7a963,K.wood,.008)
    }
    for(const s of sides){
      const x=(w*.5-.065)*s
      f.bevel(x,0,.021,.087,height,.046,cedar,K.wood,.009)
      for(const y of [.048,height-.05])f.oval(x,y,.045,.01,.01,.004,steel,K.panel,6,4)
    }
    if(!open)f.beam([.109-w*.5,.04,.033],[w*.5-.109,height-.04,.033],.029,.08,cedar,K.wood)
    for(const y of [0,height-.048])f.box(0,y,.031,w,.048,.024,dark,K.wood)
  }
}

function flowering(g:Build){
  for(let i=0;i<9;i++){
    const a=i*2.4,r=.086+i*.018,y=.242+.122*cos(a)
    const f=g.at(0,0,0,a)
    f.beam([0,0,0],[r,y,0],.012,.012,0x468443)
    f.oval(r*.7,y*.64,0,.098,.029,.049,i%2?0x55a258:0x8ebf4c,K.plain,7,4)
    f.oval(r,y,0,.036,.029,.036,0xee8e2d,K.plain,7,4)
    for(let j=0;j<6;j++)f.at(r,y,0,j*PI/3).oval(.039,0,0,.036,.019,.018,
      i%3?0xffcc50:0xff7553,K.plain,7,4)
  }
}
function ceramic(g:Build,h:Hull,flower:boolean){
  const body=flower?0xd06543:0xe6f6ec
  const rings=flower?[[0,.165],[.045,.18],[.378,.238],[.385,.274],[.452,.274]]:
    [[0,.16],[.042,.177],[.078,.179],[.18,.244],[.337,.29],[.427,.286],[.536,.254],
      [.602,.176],[.623,.115],[.661,.114],[.677,.14],[.702,.14]]
  h.profile(rings)
  const n=22
  for(let i=1;i<rings.length;i++){
    const [a,r]=rings[i-1],[b,s]=rings[i]
    const trim=flower?i===1||i===3:i===2||i===7||i===9
    g.tube([0,a,0],[0,b,0],r,s,trim?(flower?0x94432e:ink):body,n,K.enamel,false)
  }
  const [top,r]=rings.at(-1)!
  g.flat(0,.001,0,.185,.185,body)
  g.post(0,0,0,.161,.021,flower?0x9a452f:ink,n,K.enamel)
  g.post(0,top-.021,0,r,.021,flower?0xeb9963:ink,n,K.enamel)
  g.post(0,top,0,r-.023,.001,flower?0x613833:0x283b40,n)
  if(flower){flowering(g.at(0,.421,0));return}
  for(let i=0;i<12;i++){
    const f=g.at(0,0,0,TAU*i/12)
    for(const y of [.331,.432])f.rod([0,y,.292],[.143,y,.251],.009,ink,K.enamel)
    const p:Pt=[0,.408,.29]
    for(const s of sides){
      f.beam(p,[s*.066,.355,.281],.009,.012,ink,K.enamel)
      f.beam([s*.066,.355,.281],[s*.071,.37,.28],.009,.012,ink,K.enamel)
    }
    f.oval(0,.368,.29,.019,.014,.004,ink,K.enamel,7,4)
  }
}

function furniture(g:Build,h:Hull,chair:boolean){
  const w=chair?.484:1.14,d=chair?.5:.735,y=chair?.413:.687
  const color=chair?cedar:dark
  for(const a of sides)for(const b of sides){
    const x=(w*.5-.062)*a,z=(d*.5-.06)*b
    const leg=chair&&b<0?.88:y
    g.bevel(x,0,z,.06,leg,.06,color,K.wood,.009)
    g.bevel(x,.023,z,.064,.052,.064,brass,K.bronze,.008)
    h.box(x,0,z,.062,leg,.062,.52)
  }
  g.bevel(0,y-.071,0,w-.086,.079,d-.089,color,K.wood)
  g.bevel(0,y,0,w,.069,d,chair?0xcc704a:wood,K.lacquer,.018)
  h.box(0,y-.026,0,w,.095,d,1.85)
  if(chair){
    g.bevel(0,.776,-.191,w,.122,.067,cedar,K.wood)
    for(let j=-2;j<=2;j++)g.bevel(.055*j,.478,-.196,.025,.302,.022,wood,K.wood,.006)
    g.bevel(0,.475,0,.409,.029,.335,jade,K.silk,.012)
    h.box(0,.48,-.191,.463,.414,.045,.48)
  }else{
    g.bevel(0,.755,0,.406,.008,.736,jade,K.silk,.004)
    for(const s of sides){
      g.box(0,.521,.364*s,.409,.231,.012,jade,K.silk)
      for(const y of [.535,.562])g.box(0,y,.371*s,.407,.014,.006,cream,K.silk)
      g.flat(s*.172,.764,0,.011,.733,cream)
    }
  }
}

function bin(g:Build,h:Hull,lid:boolean){
  if(lid){
    g.post(0,0,0,.332,.036,steel,20,K.panel)
    g.post(0,.036,0,.322,.029,teal,20,K.enamel,.245)
    g.bevel(0,.065,0,.177,.033,.047,steel,K.panel,.009)
    h.post(0,.331,.059)
    return
  }
  g.post(0,0,0,.263,.048,steel,20,K.panel)
  g.tube([0,.048,0],[0,.859,0],.257,.304,teal,20,K.enamel,false)
  h.post(0,.263,.049)
  for(let i=0;i<20;i++){
    const a=TAU*i/20,f=g.at(0,0,0,a)
    f.rod([0,.063,.26],[0,.654,.295],.009,0x59b7ac,K.enamel)
    for(const y of [.711,.767,.856])f.rod([0,y,.303],[.094,y,.288],y===.856?.019:.012,
      y===.856?steel:cream,K.panel)
    if(i%2)continue
    const c=R.ColliderDesc.cuboid(.094,.41,.014)
    c.setRotation(new T.Quaternion().setFromEuler(new T.Euler(.057,a,0,'YXZ')))
    h.add(c,.273*sin(a),.457,.273*cos(a))
  }
  for(const s of sides){
    const f=g.at(0,0,0,s>0?0:PI)
    f.bevel(0,.368,.295,.208,.214,.02,ivory,K.panel)
    for(let j=0;j<3;j++){
      const pt=(a:number,r:number):Pt=>[r*sin(a),.478+r*cos(a),.309]
      const a=TAU*j/3
      f.beam(pt(a,.081),pt(a+1.8,.081),.005,.022,teal)
      f.tri(pt(a+2,.081),pt(a+1.54,.044),pt(a+1.4,.101),teal)
    }
  }
}

// Keep the painted checkpoint intact while it tumbles. The mesh is shared
// by every released sign, with its origin at the centre of the collider.
export function checkpointForm(mesh:T.BufferGeometry):PropForm{
  const spec=specification('barrier'),h=1.16,hull=new Hull(h)
  for(const s of sides){
    hull.box(s*.824,0,0,.33,.135,.64,1.5)
    hull.box(s*.824,.135,0,.16,1,.16,.7)
  }
  hull.box(0,.347,0,2.076,.55,.17,1.3)
  return {...spec,w:2.08,d:.64,h,geometry:mesh.clone().translate(0,-h*.5,0),parts:hull.finish(spec.mass,false)}
}

function barrier(g:Build,h:Hull){
  const orange=0xee5227
  for(const s of sides){
    const x=.551*s
    g.bevel(x,0,0,.19,.078,.58,steel,K.rubber)
    g.bevel(x,.069,0,.094,.744,.08,orange,K.panel)
    g.post(x,.803,0,.063,.046,steel,10,K.panel)
    g.oval(x,.864,0,.055,.055,.055,0xffad26,K.lamp,10,6)
    h.box(x,0,0,.18,.079,.58,1.4)
    h.box(x,.073,0,.094,.796,.08,.56)
    const f=g.at(0,0,0,s>0?0:PI)
    for(const y of [.264,.54]){
      f.bevel(0,y,.051,1.52,.205,.033,ivory,K.panel,.012)
      for(let i=-3;i<=3;i++){
        const u=i*.201
        f.quad([u-.113,y+.01,.068],[u-.011,y+.01,.068],[u+.113,y+.195,.068],[u+.011,y+.195,.068],orange,K.enamel)
      }
      for(const j of sides)f.oval(.554*j,y+.101,.073,.015,.015,.007,steel,K.panel,6,4)
      h.box(0,y,.051*s,1.52,.205,.033,.41)
    }
  }
}
function board(g:Build,h:Hull){
  const angle=.225
  for(const s of sides){
    const f=g.at(0,0,0,s===1?0:PI)
    const z=(y:number)=>.249-y*.223
    for(const j of sides){
      f.beam([.31*j,.007,.249],[.31*j,1.12,0],.067,.058,dark,K.wood)
      f.beam([.31*j,.273,.182],[.31*j,.273,0],.022,.024,brass,K.bronze)
    }
    f.beam([0,.228,z(.228)],[0,1.047,z(1.047)],.583,.044,jade,K.lacquer)
    for(const y of [.209,1.044])f.bevel(0,y,z(y),.647,.057,.088,wood,K.wood,.011)
    for(const y of [.32,.36,.855,.902])f.box(0,y,z(y)+.025,.489,.008,.008,cream)
    // Painted arrow and a five-petal rosette on each enamel face.
    const p=(x:number,y:number):Pt=>[x,y,z(y)+.026]
    f.quad(p(-.221,.457),p(.073,.457),p(.073,.516),p(-.221,.516),cream)
    f.tri(p(.067,.408),p(.242,.491),p(.067,.569),cream)
    for(let j=0;j<5;j++){
      const a=TAU*j/5
      f.oval(...p(.078*sin(a),.709+.077*cos(a)),.054,.047,.012,0xffbd57,K.enamel,8,5)
    }
    f.oval(...p(0,.709),.046,.04,.015,cream,K.enamel,9,5)
    const q=new T.Quaternion().setFromAxisAngle(axisX,-s*angle)
    for(const j of sides)h.add(R.ColliderDesc.cuboid(.032,.559,.028).setRotation(q),j*.31,.556,.124*s,.48)
    h.add(R.ColliderDesc.cuboid(.29,.43,.025).setRotation(q),0,.639,.106*s)
  }
  g.tube([-.344,1.084,0],[.344,1.084,0],.031,.031,brass,10,K.bronze)
}
const sky=0x55b9e8,navy=0x254c74,white=0xf5f9fc
function carton(g:Build,h:Hull){
  // Tape wraps across the lid and down both ends, with a return label.
  g.bevel(0,0,0,.681,.534,.617,0xd69d62,K.plain,.011)
  for(const s of sides){
    g.box(s*.171,.534,0,.336,.004,.614,0xeaaf71)
    const f=g.at(0,0,s*.31,s>0?0:PI)
    f.box(0,.398,0,.085,.141,.002,0xf3c58b)
    f.box(-.159,.19,.001,.242,.157,.004,white)
    f.box(-.159,.303,.004,.24,.039,.002,sky)
    for(let i=0;i<18;i++)f.box(-.248+i*.01,.22,.004,i%3?.004:.008,.042,.002,navy)
    for(const x of [.137,.228]){
      f.box(x,.136,.002,.018,.089,.003,navy)
      f.tri([x-.034,.222,.004],[x+.034,.222,.004],[x,.265,.004],navy)
    }
    f.box(.182,.115,.002,.17,.014,.003,navy)
    g.box(s*.272,0,0,.036,.54,.621,0x247f96,K.cloth)
  }
  g.box(0,.537,0,.085,.003,.619,0xf7cb91)
  g.flat(0,.5401,0,.004,.617,0x9a6741)
  h.box(0,0,0,.684,.54,.621)
}
function stool(g:Build,h:Hull){
  for(const sx of sides)for(const sz of sides){
    const x=sx*.157,z=sz*.157
    g.bevel(x,0,z,.049,.366,.049,wood,K.wood,.008)
    g.box(x,.019,z,.054,.061,.054,teal,K.enamel)
    h.box(x,0,z,.05,.366,.05,.67)
  }
  for(const s of sides){
    g.box(0,.159,s*.157,.301,.036,.029,cedar,K.wood)
    g.box(s*.157,.136,0,.029,.036,.301,cedar,K.wood)
  }
  g.bevel(0,.342,0,.429,.052,.429,teal,K.lacquer,.014)
  g.bevel(0,.391,0,.413,.021,.413,0x93dbc6,K.silk,.009)
  h.box(0,.342,0,.428,.07,.428,1.34)
}
function luggage(g:Build,h:Hull){
  g.bevel(0,.057,0,.455,.549,.302,sky,K.panel,.047)
  g.bevel(0,.068,0,.458,.537,.032,navy,K.rubber,.011)
  for(const s of sides){
    for(const j of sides){
      g.oval(s*.161,.037,j*.098,.033,.037,.032,steel,K.rubber,9,6)
      g.bevel(s*.19,.065,j*.113,.065,.066,.059,navy,K.rubber,.019)
    }
    g.post(s*.078,.592,.016,.015,.066,navy,8,K.panel)
    for(let i=-2;i<3;i++)g.bevel(.069*i,.111,s*.148,.021,.431,.018,0x79d5ed,K.panel,.007)
    g.bevel(-s*.082,.338,s*.156,.166,.092,.005,white,K.plain,.002)
    g.oval(-s*.082,.384,s*.159,.027,.027,.004,0xea7854,K.plain,8,4)
  }
  g.bevel(0,.637,.016,.196,.032,.04,navy,K.rubber,.012)
  h.box(0,0,0,.42,.13,.262,1.25)
  h.box(0,.13,0,.456,.476,.304,3)
  h.box(0,.606,.016,.193,.063,.041,.07)
}
function sign(g:Build,h:Hull){
  g.post(0,0,0,.232,.054,steel,16,K.rubber,.211)
  g.post(0,.051,0,.082,.126,navy,12,K.enamel,.051)
  g.post(0,.168,0,.023,.993,steel,10,K.panel)
  for(let i=0;i<5;i++)g.post(0,.194+.146*i,0,.024,.074,ivory,10,K.enamel)
  g.bevel(0,.917,0,.677,.369,.042,white,K.panel,.016)
  for(const s of sides){
    const f=g.at(0,1.102,s*.023,s===1?0:PI)
    f.box(0,-.159,0,.631,.318,.005,0x2063ac,K.enamel)
    f.box(-.059,-.032,.004,.368,.064,.003,white)
    f.tri([.072,-.115,.006],[.24,0,.006],[.072,.115,.006],white)
  }
  h.post(0,.232,.064,4)
  h.post(.064,.037,.876)
  h.box(0,.917,0,.677,.369,.048,.75)
}
function ball(g:Build,h:Hull,kind:PropKind,r:number){
  const b=g.at(0,r,0),basket=kind==='basketball',foot=kind==='football'
  if(basket||foot)b.oval(0,0,0,r,r,r,basket?0xed772b:white,K.rubber,24,14)
  if(basket){
    for(let j=0;j<4;j++){
      const p=(i:number):Pt=>{
        const a=TAU*i/26,u=sin(a),v=cos(a),x=.56+.22*v*v
        const side=Math.sqrt(1-x*x)
        return j===0?[r*u,0,r*v]:j===1?[r*u,r*v,0]:[r*u*side,r*v*side,(j===2?1:-1)*r*x]
      }
      for(let i=0;i<26;i++)b.rod(p(i),p(i+1),.0027,0x522c22,K.rubber,4)
    }
  }else if(foot){
    // Twelve pentagons around the vertices of an icosahedron. Project
    // their corners back to the leather, with narrow seams between them.
    const centers=[vec(0,1,0),vec(0,-1,0)]
    for(let i=0;i<10;i++)centers.push(vec(2*sin(i*PI/5),i%2?-1:1,2*cos(i*PI/5)).normalize())
    for(const n of centers){
      const basis=vec().crossVectors(n,Math.abs(n.y)>.95?axisX:axisY).normalize()
      const tangent=vec().crossVectors(n,basis)
      const near=centers.filter(m=>n.dot(m)>.4&&m!==n).sort((a,b)=>
        Math.atan2(a.dot(tangent),a.dot(basis))-Math.atan2(b.dot(tangent),b.dot(basis)))
      const corners=near.map(m=>n.clone().multiplyScalar(2).add(m).setLength(r+.0041))
      for(let i=0;i<5;i++){
        const a=corners[i],c=corners[(i+1)%5]
        b.tri(n.clone().multiplyScalar(r+.006).toArray(),a.toArray(),c.toArray(),navy,K.rubber)
        if(n.y>near[i].y)b.rod(a.toArray(),n.clone().addScaledVector(near[i],2).setLength(r+.0041).toArray(),.0018,0x6382a5,K.rubber,4)
      }
    }
  }else{
    const p=(i:number,j:number):Pt=>{
      const a=PI*j/14,t=TAU*i/30+.82*cos(a)
      return [r*sin(a)*sin(t),r*cos(a),r*sin(a)*cos(t)]
    }
    for(let i=0;i<30;i++)for(let j=0;j<14;j++){
      const color=[0x2183ca,0xffce54,white][Math.floor(i/5)%3]
      const a=p(i,j),c=p(i,j+1),d=p(i+1,j+1),e=p(i+1,j)
      if(j<13)b.tri(a,c,d,color,K.rubber)
      if(j)b.tri(a,d,e,color,K.rubber)
    }
  }
  h.add(R.ColliderDesc.ball(r),0,r,0)
}
function umbrella(g:Build,h:Hull){
  g.post(0,.071,0,.009,1.036,steel,8,K.panel)
  g.post(0,.07,0,.017,.172,navy,9,K.rubber)
  const handle=(i:number):Pt=>[-.054+.054*cos(i*PI/10),.07-.054*sin(i*PI/10),0]
  for(let i=0;i<10;i++)g.rod(handle(i),handle(i+1),.016,navy,K.rubber,7)
  const rim=(i:number,r:number,y:number):Pt=>[r*sin(i*TAU/24),y,r*cos(i*TAU/24)]
  const peak:Pt=[0,1.076,0]
  for(let i=0;i<24;i++){
    const a=rim(i,.376,1.019),b=rim(i+1,.376,1.019)
    const c=rim(i,.622,i%2?.866:.827),d=rim(i+1,.622,i%2?.866:.827)
    const color=[0x3184c5,0x60c6ee,white][Math.floor(i/2)%3]
    g.tri(peak,a,b,color,K.cloth)
    g.tri(peak,b,a,color,K.cloth)
    g.quad(a,c,d,b,color,K.cloth)
    g.quad(a,b,d,c,color,K.cloth)
    g.rod(c,d,.005,white,K.cloth,4)
    if(!(i%2)){
      g.rod([0,.699,0],a,.004,steel,K.panel,4)
      g.rod(a,c,.004,navy,K.panel,4)
    }
  }
  g.post(0,1.072,0,.022,.036,brass,10,K.bronze)
  h.post(.017,.02,.85,.38)
  h.post(.824,.608,.054,.39)
  h.post(.879,.378,.138,.21)
  h.post(1.017,.17,.069,.16)
}
function drink(g:Build,h:Hull){
  g.post(0,0,0,.034,.155,0xf1ae56,14,K.enamel,.044)
  g.post(0,.032,0,.037,.099,0xffefd1,14,K.plain,.043)
  g.post(0,.154,0,.046,.014,teal,14,K.panel)
  g.rod([0,.161,0],[.018,.215,0],.004,navy,K.panel,7)
  for(const s of sides){
    g.oval(0,.084,s*.041,.023,.023,.003,0xee7b40,K.plain,9,5)
    g.oval(.009,.108,s*.043,.014,.007,.002,teal,K.plain,7,4)
  }
  h.post(0,.044,.168,1)
  h.post(.168,.006,.048,.013)
}
function snack(g:Build,h:Hull,bun:boolean){
  if(bun){
    g.post(0,0,0,.056,.012,cream,14,K.plain,.062)
    g.oval(0,.047,0,.067,.046,.067,ivory,K.plain,14,8)
    for(let i=0;i<9;i++){
      const f=g.at(0,0,0,i*TAU/9)
      f.oval(.014,.081,.021,.017,.022,.018,i%2?0xffefd0:ivory,K.plain,7,5)
      f.rod([0,.101,.011],[.012,.081,.043],.002,0xf0c38d,K.plain,4)
    }
    h.post(0,.059,.098)
  }else{
    g.post(0,0,0,.004,.406,wood,6,K.wood)
    for(let i=0;i<5;i++){
      const y=.157+i*.056,r=.033-.0011*i
      g.oval(0,y,0,r,r,r,i%2?0xeb3d26:0xc22623,K.lacquer,10,7)
      g.oval(.009,y+.008,r-.003,.006,.009,.003,0xffc8a3,K.plain,6,4)
    }
    h.post(0,.007,.13,.18)
    h.post(.13,.031,.277,1)
  }
}
function marker(g:Build,h:Hull){
  const rings=[[0,.10],[.154,.221],[.221,.308],[.391,.333],[.456,.284],[.51,.171],[.622,.116]]
  for(let j=1;j<rings.length;j++){
    const [a,r]=rings[j-1],[b,s]=rings[j]
    g.post(0,a,0,r,b-a,j<3?steel:j===4?ivory:0xe45825,18,K.enamel,s)
  }
  g.post(0,.62,0,.119,.052,steel,12,K.panel)
  g.post(0,.665,0,.085,.146,0xffb941,12,K.lamp)
  g.post(0,.802,0,.106,.061,steel,12,K.panel,.074)
  h.profile(rings)
  h.post(.616,.106,.25,.15)
}
function fragment(g:Build,h:Hull,kind:PropKind){
  if(kind==='boardEnd'){
    g.bevel(-.027,0,0,.427,.048,.149,wood,K.wood,.007)
    for(let i=-2;i<=2;i++)g.box(.187+.007*sin(i*7),.001,.029*i,.079+.024*cos(i*3),.04,.027,wood,K.wood)
    g.oval(-.18,.045,.004,.013,.011,.013,steel,K.panel,7,4)
    h.box(0,0,0,.478,.048,.147)
  }else if(kind==='root'){
    g.oval(0,.095,0,.138,.095,.138,0x5c3929,K.wood)
    flowering(g.at(0,.113,0))
    h.post(0,.127,.183)
  }else{
    const china=kind==='china'
    const shade=china?0xe6f6ec:0xd06543
    const p:Pt[]=[[-.083,.037,-.062],[.016,.048,-.042],[.093,.036,.018],[-.035,.027,.069]]
    const b=p.map(([x,y,z]):Pt=>[x,y-.027,z])
    g.quad(p[0],p[3],p[2],p[1],shade,K.enamel)
    g.quad(b[0],b[1],b[2],b[3],china?0x94abbb:0x974435,K.enamel)
    for(let i=0;i<4;i++)g.quad(p[i],p[(i+1)%4],b[(i+1)%4],b[i],china?ivory:0xef9e67)
    g.rod([-.049,.038,.036],[.014,.051,-.042],.009,china?ink:0xfaab61,K.enamel)
    h.box(-.006,0,0,.147,.042,.093)
  }
}

export function loosePole(lamp:StreetLamp):PropForm{
  const {h,style}=lamp.template,shape=new Hull(h)
  const spec=specification('pole')
  if(style==='beacon'){
    const side=Math.sign(lamp.template.bulbs[0].pos[0])
    shape.box(0,0,0,.91,.4,.748,5)
    shape.box(0,.4,0,.56,h-1.09,.49,6)
    shape.box(.82*side,h-.84,0,1.83,.38,.49,1.6)
    if(h>6)shape.box(.75*side,2.59,0,.92,.98,.21,.7)
    return {...spec,h,geometry:unlitLamp(lamp.template),parts:shape.finish(spec.mass,false)}
  }
  shape.post(0,.196,.17,3)
  shape.post(.17,.106,.52,1.6)
  shape.post(.69,.078,h-.69,3.5)
  if(style==='electric')shape.box(.47,h-.136,0,.87,.139,.28,1.4)
  else{
    const span=style==='classic'?.66:.54
    shape.box(0,h-.31,0,span*2+.16,.076,.082,.5)
    for(const s of sides)shape.add(R.ColliderDesc.cylinder(.244,.19),s*span,h-.631,0,1.13)
  }
  return {...spec,h,geometry:unlitLamp(lamp.template),parts:shape.finish(spec.mass,false)}
}
// Convert an old street prop only once the player actually picks it up.
// The old mesh has its origin at the foot, except the inflatable ball.
export const legacyKinds={ball:'beach',basket:'hamper',box:'parcel',cone:'cone'} as const
export function legacyForm(item:LooseItem):PropForm{
  const kind=legacyKinds[item.type],spec=specification(kind)
  const hull=new Hull(spec.h)
  if(kind==='beach')hull.add(R.ColliderDesc.ball(.158),0,.158,0)
  else if(kind==='parcel')hull.box(0,0,0,.558,.434,.486)
  else if(kind==='cone'){
    hull.box(0,0,0,.462,.061,.462,3)
    hull.profile([[.061,.166],[.641,.048]])
  }else hull.profile([[0,.201],[.368,.283]])
  const geometry=item.mesh.geometry.clone()
  if(kind!=='beach')geometry.translate(0,-spec.h*.5,0)
  return {...spec,geometry,parts:hull.finish(spec.mass,kind==='beach',kind==='beach'?.629:0)}
}
export function modelLibrary(city:City){
  const models=new Map<PropKind,PropForm>()
  return (kind:PropKind)=>{
    const cached=models.get(kind)
    if(cached)return cached
    const spec=specification(kind),h=new Hull(spec.h)
    const set=new GeometrySet(city.space,city.studio.atlas,true)
    const g=new Build(set,0,-spec.h*.5)
    switch(kind){
      case 'pole':throw new Error('Lamp geometry requires its matching street fixture')
      case 'cart':cart(g,h);break
      case 'basket':basket(g,h);break
      case 'orange':case 'pear':fruit(g,h,kind==='pear');break
      case 'crate':case 'empty':crate(g,h,kind==='empty');break
      case 'blossom':case 'urn':ceramic(g,h,kind==='blossom');break
      case 'chair':case 'table':furniture(g,h,kind==='chair');break
      case 'lid':case 'bin':bin(g,h,kind==='lid');break
      case 'barrier':barrier(g,h);break
      case 'board':board(g,h);break
      case 'carton':carton(g,h);break
      case 'stool':stool(g,h);break
      case 'sign':sign(g,h);break
      case 'luggage':luggage(g,h);break
      case 'basketball':case 'volleyball':case 'football':ball(g,h,kind,spec.h*.5);break
      case 'umbrella':umbrella(g,h);break
      case 'drink':drink(g,h);break
      case 'bun':case 'haw':snack(g,h,kind==='bun');break
      case 'beach':case 'parcel':case 'hamper':case 'cone':throw new Error('This prop uses its original street mesh')
      case 'float':marker(g,h);break
      default:fragment(g,h,kind)
    }
    const bounce=kind==='basketball'?.823:kind==='volleyball'?.76:kind==='football'?.684:0
    const model={...spec,geometry:set.get(0,0,0).finish(),parts:h.finish(spec.mass,spec.sound==='propFruit',bounce)}
    models.set(kind,model)
    return model
  }
}
