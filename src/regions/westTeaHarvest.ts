import type { City } from '../city'
import { K, type Build } from '../geometry'
import { PI, TAU, cos, sin, tint, type Pt } from '../math'
import { dial, lantern, ledger, sunHat, teaLoad, vessel, weave } from './westTeaCraft'
import { spin, sweep } from './harborForms'
import { signGables, teaMill } from './westTeaMill'

type Ground=(x:number,z:number)=>number
const tea=0x22584b,black=0x153734,cream=0xffefc5,gold=0xe6ab4b,amber=0xf2c965
const cedar=0x9f6136,wood=0x573629,straw=0xd4a85d,reed=0x946333,red=0xb74029
const sides=[-1,1]
const garden='山海经茶园',school='专供圣三一综合学院',district='直送基沃托斯各区'
const speciality='山海经特产'

// Open bamboo vessels. The thicker willow rim turns in over the wicker,
// carrying two plaited ears. A shallow vessel doubles as a drying screen.
export function teaBasket(g:Build,r:number,h:number,handle=false){
  const deep=h>r*.66
  const fine=g.detail(2), a=deep?.671:.906
  spin(g,[[0,0,reed],[r*a,0,reed],[r*(a+.071),h*.102,straw],[r,h*.949,straw],
    [r*1.051,h*.989,reed],[r*1.017,h+.016,straw],[r*.917,h+.015,straw],[r*.898,h*.912,reed],
    [r*a*.929,h*.118,wood],[0,h*.117,wood]],straw,K.wood,16)
  weave(g,r,h,deep)
  if(handle){
    const bail=(t:number):Pt=>[r*cos(t*PI),h-.034+sin(t*PI)*r*1.284,.023*sin(t*PI)]
    sweep(g.detail(1),bail,15,.017,0xb57236,K.wood,5)
    sweep(fine,t=>bail(.401+t*.199),5,.024,0x533123,K.wood,6)
    for(let j=0;j<=8;j++){
      const mid=.42+.02*j
      fine.tube(bail(mid-.004),bail(mid+.004),.025,.025,j===0||j===8?gold:reed,6,K.wood,false)
    }
    for(const s of sides){
      g.detail(1).oval(r*s,h-.013,0,.027,.032,.02,gold,K.bronze,6,3)
      g.detail(1).box(r*s,h-.091,0,.019,.087,.042,wood,K.wood)
    }
  }
  const fill=deep?h-.048:h-.017
  g.oval(0,fill-.025,0,r*.9,deep?.095:.041,r*.894,0x497931,K.hedge,12,5,.049)
  teaLoad(g,r,fill,deep?.104:.067,deep?79:106)
}

export function pennant(g:Build,short=false){
  const h=short?1.244:2.761,r=short?.023:.041,w=short?.338:.609
  g.post(0,-.26,0,r,h+.39,cedar,7,K.wood,.73*r)
  g.oval(0,h+.128,0,r*1.66,r*2.54,r*1.66,gold,K.bronze,7,4)
  g.rod([-.076,h,0],[w+.113,h,0],r*.92,wood,K.wood)
  const h0=h-w*1.876
  g.box(w*.5+.075,h0,0,w,h-h0-.04,.014,tea,K.cloth)
  g.rod([.069,h0,0],[w+.078,h0,0],.014,amber,K.wood)
  for(const x of [.106,w+.044]){
    for(const y of [h,h0]){
      g.detail(2).tube([x-.013,y,0],[x+.013,y,0],r*1.28,r*1.28,amber,7,K.bronze,false)
    }
    g.rod([x,h0-.009,0],[x,h,0],.009,straw,K.wood)
    g.post(x,h0-.117,0,.015,.074,red,5,K.cloth,.011)
    g.oval(x,h0-.038,0,.017,.025,.017,gold,K.bronze,6,4)
  }
  for(let s=0;s<2;s++){
    const face=g.at(w*.5+.075,0,0,s*PI)
    face.sign(0,h0+.031,.012,w*.943,h-h0-.109,'采青',cream,tea,'vertical')
  }
}

function tile(g:Build,x:number,y:number,z:number,width:number,height:number,title:string,bg=tea){
  g.bevel(x,y,z,width,height,.119,wood,K.wood,.024)
  g.sign(x,y+.026,z+.063,width-.075,height-.052,title,cream,bg,'plate')
}

export function teaSign(city:City,floor:Ground){
  const x=-159.35,z=-118.1
  const sign=city.g.at(x,floor(x,z),z,-.67)
  const fine=sign.detail(1)
  for(const side of sides){
    const post=sign.at(side*1.104,0,0)
    post.post(0,-.26,0,.08,2.832,wood,10,K.wood,.068)
    post.post(0,-.201,0,.176,.481,0x86918d,8,K.stone,.137)
    post.post(0,.241,0,.164,.081,0xbdc2ad,8,K.ashlar,.181)
    post.disc(0,-.163,0,.157,2.62,'prop','wood').camera=false
    for(const y of [.408,1.267,2.171])post.post(0,y,0,.087,.058,gold,9,K.bronze)
    const a=sign.at(0,0,0,side===1?0:PI)
    const edge=a.detail(1)
    a.bevel(0,1.383,.119,2.603,.872,.116,tea,K.lacquer,.055)
    a.sign(0,1.415,.183,2.534,.808,garden,cream,tea)
    for(const u of sides){
      edge.box(0,1.803+.421*u,.183,2.59,.023,.023,amber,K.bronze)
      edge.box(u*1.284,1.404,.184,.022,.837,.025,gold,K.bronze)
      for(const y of [1.408,2.2]){
        edge.tube([u*1.257,y,.17],[u*1.257,y,.228],.028,.02,gold,7,K.bronze)
      }
      edge.post(u*1.104,.33,0,.094,.036,gold,8,K.bronze)
      edge.beam([u*.811,2.194,.092],[u*1.107,2.444,.092],.069,.081,cedar,K.wood)
      for(const y of [.538,.949]){
        edge.tube([u*1.119,y,.139],[u*1.119,y,.177],.024,.019,amber,7,K.bronze)
      }
    }
    tile(a,0,.908,.084,2.347,.394,school)
    tile(a,0,.5,.084,2.347,.389,district)
    for(const dir of sides)for(const y of [.69,1.102]){
      a.detail(2).post(.963*dir,y,.167,.019,.088,gold,5,K.bronze)
    }
  }
  for(const s of sides){
    const peak=(u:number,d:number):Pt=>[u,2.593+.176*(u/1.49)**4-.307*d,d*s*.431]
    for(let i=0;i<10;i++){
      const u=(i/10-.5)*3.033,v=u+.3033
      sign.quad(peak(u,0),peak(v,0),peak(v,1),peak(u,1),black,K.roof)
      fine.rod(peak(u,0),peak(u,1),.034,tea,K.wood,7)
      const a=peak(u,1),b=peak(u,1.122)
      fine.tube(a,b,.053,.061,0x24594b,8,K.enamel)
      fine.detail(2).tube(b,peak(u,1.141),.044,.039,amber,8,K.bronze)
      sign.beam(peak(u,1),peak(v,1),.09,.112,0x256056,K.wood)
      fine.rod(peak(u,1.116),peak(v,1.116),.021,gold,K.gold)
    }
  }
  const ridge=(u:number):Pt=>[u,2.625+.176*(u/1.49)**4,0]
  sweep(sign,t=>ridge(3.094*t-1.547),22,.058,tea,K.enamel,8)
  for(const side of sides){
    const corner=sign.at(...ridge(side*1.523))
    corner.post(0,.011,0,.084,.067,amber,8,K.bronze,.072)
    corner.oval(0,.131,0,.066,.083,.066,tea,K.enamel,10,5)
    corner.post(0,.188,0,.037,.074,amber,7,K.bronze,.005)
  }
  for(const side of sides){
    const f=sign.at(1.365*side,0,0)
    f.post(0,2.174,0,.016,.498,cedar,5)
    lantern(f.at(0,2.01,0),.147)
    f.rod([-side*.239,2.357,0],[side*.048,2.477,0],.034,wood,K.wood)
    f.beam([-side*.288,2.127,0],[-side*.084,2.347,0],.049,.047,amber,K.bronze)
  }
  city.lamp(sign,0,2.02,.29,.79)
  signGables(sign)
}

// Parcel boards, mitred reinforcement, straw padding, tie-downs and a
// matching destination slip. The labels repeat the names on the farm gate.
function shipment(g:Build,local:boolean){
  const d=g.detail(1)
  g.bevel(0,.011,0,1.021,.604,.678,cedar,K.wood,.038)
  for(let j=0;j<5;j++)d.box(0,.043+j*.097,.341,1.028,.091,.023,j%2?straw:0xc99c59,K.wood)
  for(const s of sides){
    d.box(0,s>0?.537:.01,0,1.091,.085,.738,reed,K.wood)
    d.box(.427*s,.019,0,.043,.618,.758,black,K.panel)
    d.bevel(.427*s,.367,.384,.064,.09,.027,amber,K.bronze,.01)
    g.box(s*.514,.057,.029,.075,.476,.748,0xad7539,K.wood)
  }
  g.box(0,.137,.373,.742,.321,.028,cream,K.cloth)
  g.sign(0,.158,.39,.71,.111,local?district:school,cream,tea,'plate')
  g.sign(0,.296,.391,.66,.142,speciality,0x71381f,cream,'plate')
  d.box(.314,.331,.391,.061,.058,.012,red,K.lacquer)
  for(const s of sides){
    d.box(s*.433,.082,.387,.058,.043,.008,amber,K.bronze)
    for(const y of [.072,.569])d.tube([s*.513,y,.371],[s*.513,y,.384],.011,.008,straw,6,K.bronze)
    const edge=g.at(s*.559,.373,.015,s*PI/2)
    edge.bevel(0,-.083,.014,.291,.159,.023,wood,K.wood,.01)
    edge.rod([-.124,0,.047],[.124,0,.047],.027,gold,K.bronze)
    for(const j of sides)edge.box(.121*j,-.03,.027,.031,.059,.071,black,K.panel)
  }
  for(let i=0;i<3;i++)d.box(.214+.023*i,.32,.396,.011,.048-.008*i,.015,0xa46334,K.wood)
}

function balance(g:Build){
  const d=g.detail(2)
  g.bevel(0,0,0,.411,.076,.397,tea,K.lacquer,.024)
  g.post(0,.073,0,.12,.182,0x386864,10,K.enamel,.092)
  g.post(0,.248,0,.032,.158,gold,8,K.bronze)
  g.tube([0,.227,.032],[0,.227,.182],.157,.157,black,18,K.panel)
  d.tube([0,.227,.18],[0,.227,.187],.135,.134,cream,24,K.panel)
  dial(d.at(0,.227,.188))
  teaLoad(g,.247,.462,.064,32)
  for(const s of sides)g.box(s*.179,.064,.08,.033,.021,.091,amber,K.bronze)
  spin(g.at(0,.399,0),[[0,0],[.171,0],[.267,.076],[.268,.099],[.227,.073],[.165,.021],[0,.021]],gold,K.bronze,20)
}

export function harvestShelter(city:City,floor:Ground){
  const x=-154.74,z=-128.09
  const g=city.g.at(x,8.71,z,-.316),d=g.detail(1)
  g.block(0,-1.421,0,3.657,1.417,2.093,0x888d78,K.ashlar,'platform','stone')
  for(let j=0;j<12;j++)g.box(0,-.085,(j-5.5)*.179,3.754,.089,.17,j%2?0xa86b42:cedar,K.wood)
  const end=g.xz(0,2.964),delta=8.71-floor(...end)
  g.incline(0,-delta,1.982,1.119,delta,1.968,cedar,K.wood,'wood',6)
  for(const s of sides){
    const f=g.at(1.69*s,0,0)
    for(const j of sides){
      const pole=f.at(0,0,.891*j)
      pole.post(0,-.07,0,.071,2.729,wood,9,K.wood)
      pole.disc(0,0,0,.081,2.55,'prop','wood')
      pole.post(0,.012,0,.116,.156,black,8,K.panel)
      pole.post(0,2.019,0,.084,.166,tea,8,K.lacquer)
      pole.post(0,2.174,0,.096,.044,gold,8,K.bronze)
      pole.beam([0,1.924,0],[-s*.431,2.414,0],.077,.086,cedar,K.wood)
    }
    f.box(0,2.329,0,.126,.164,2.788,cedar,K.wood)
    g.box(0,2.359,.891*s,3.715,.143,.146,wood,K.wood)
  }
  // Shared fold samples close the valance exactly against the awning.
  const point=(j:number,v:number):Pt=>{
    const x=-2.143+4.286*j/54
    const sag=.044*sin(j*PI/6)**2
    return [x,2.473+.571*(1-v*v)+.077*(x/2.143)**4-sag,v*1.447]
  }
  for(let j=0;j<54;j++){
    const strip=Math.floor(j/6)
    const col=strip===0||strip===8?0xe8ac42:strip%2?0x327862:0x428366
    const tone=tint(col,.937+.063*cos(2*j*PI/6))
    for(let i=0;i<8;i++){
      const a=i*.25-1,b=a+.25
      g.quad(point(j,a),point(j,b),point(j+1,b),point(j+1,a),tone,K.cloth,
        [[j*.083,a],[j*.083,b],[(j+1)*.083,b],[(j+1)*.083,a]])
      if(j%6===0)d.rod(point(j,a),point(j,b),.011,0xe6b663,K.wood,5)
      if(j===53)d.rod(point(54,a),point(54,b),.022,0xe5cd8c,K.wood,6)
    }
    const flap=(k:number):Pt=>{
      const p=point(k,1)
      p[1]-=.104+.06*Math.abs(sin(k*PI/6))
      p[2]+=.008+.028*sin(k*PI/6)**2
      return p
    }
    d.quad(point(j,1),point(j+1,1),flap(j+1),flap(j),tone,K.cloth)
    d.rod(flap(j),flap(j+1),.009,amber,K.wood,4)
    d.rod(point(j,1),point(j+1,1),.012,0xd9c478,K.wood,4)
  }
  for(let j=0;j<=54;j+=18){
    sweep(d,t=>{
      const p=point(j,2*t-1)
      p[1]-=.051
      return p
    },16,.046,wood,K.wood,6)
  }
  for(const s of sides)g.beam(point(0,.85*s),point(54,.85*s),.084,.095,cedar,K.wood)
  g.collider(0,2.32,0,4.241,.733,2.88,'roof','wood').cap=(u,v)=>g.y+2.473+.571*(1-(g.local(u,v)[1]/1.447)**2)
  tile(g,0,1.931,1.025,1.683,.483,'鲜叶收运',tea)
  for(const side of sides){
    g.post(side*.613,2.348,1.009,.018,.161,gold,6,K.bronze)
    lantern(g.at(side*1.253,2.014,1.046),.133)
    g.post(side*1.253,2.14,1.046,.048,.253,cedar,6)
  }
  city.lamp(g,0,2.13,.18,1.22)
  // Fresh leaves are weighed on the left, sorted in shallow woven pans and
  // bundled at the right. Leave enough space in the centre for a visitor.
  g.block(-1.107,0,.067,1.026,.761,1.645,wood,K.wood,'prop','wood')
  g.bevel(-1.107,.738,.067,1.09,.089,1.689,cedar,K.wood,.018)
  balance(g.at(-1.075,.827,.574))
  teaBasket(g.at(-1.073,.827,-.307),.406,.122)
  tile(g,-1.108,.287,.911,.743,.287,speciality,tea)
  for(let i=0;i<3;i++){
    const a=g.at(1.091,.137+.632*i,-.391)
    a.box(0,-.091,0,1.188,.101,.88,wood,K.wood)
    if(i<2)shipment(a,i===0)
    else teaBasket(a,.411,.123)
  }
  g.collider(1.091,0,-.391,1.19,1.496,.91,'prop','wood')
  teaBasket(g.at(1.127,.021,.531),.326,.463,true)
  const flag=g.at(-2.276,0,.863,PI-.216)
  pennant(g.at(-2.276,floor(flag.x,flag.z)-g.y,.863,PI-.216))
  sunHat(g.at(1.671,1.314,1.048,-.14))
  g.rod([1.679,1.543,.877],[1.672,1.557,1.062],.021,amber,K.bronze)
  vessel(g.at(-.796,.829,.331,.12))
  ledger(g.at(-1.445,.827,.279,-.13))
  for(const s of sides){
    d.box(-1.104+s*.454,.094,.886,.074,.653,.059,cedar,K.wood)
    for(const y of [.109,.69])d.tube([-1.104+s*.454,y,.924],[-1.104+s*.454,y,.948],.017,.014,gold,7,K.bronze)
    for(const y of [.071,.639])d.box(-1.096,y,.906,.993,.046,.035,reed,K.wood)
    for(let i=0;i<5;i++){
      const x=s*(.72+.229*i)
      d.box(x,-.169,1.047,.177,.125,.07,i%2?0xeac26e:0xa07047,K.wood)
      d.tube([x,-.107,1.089],[x,-.107,1.104],.019,.017,black,7,K.panel)
    }
  }
  for(let i=0;i<6;i++){
    const z=2.966-i*.328,y=-(5-i)*delta/6
    d.box(0,y-.031,z+.008,1.153,.034,.033,tea,K.lacquer)
    for(const s of sides)d.box(.493*s,y-.031,z+.009,.108,.035,.042,amber,K.bronze)
  }
  city.mark('鲜叶收运棚',g.p(0,.014,.74),'茶园')
  teaMill(g,floor,delta)
  city.frame('新茶出园',g.p(-.49,1.53,4.634),g.p(.217,1.239,.076),47)
}
