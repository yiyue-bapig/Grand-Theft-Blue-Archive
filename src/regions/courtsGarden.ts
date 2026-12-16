import type {City} from '../city'
import {Build,K,strip} from '../geometry'
import {C,bench,railing,lamp,lotusMark,festiveLine,sides} from '../craft'
import {tree,bamboo,grass,rock,shrub,flowerbed} from '../flora'
import {PI,TAU,half,cos,sin,tint,mix,corners,ring,type XZ,type Pt} from '../math'
import {tea} from './courtsShops'

// Full-sized ribbed paper parasols. The stand is part of the table, so both
// stools have an unobstructed approach from the outer edge of the canopy.
function parasol(city:City,g:Build,c:number,r=2.16){
  const d=g.detail(1),s=g.detail(2)
  const n=16,post=0x77402e,shade=0x2c7359,gold=0xffcf70
  const p=(i:number,t:number,y=0):Pt=>[
    r*t*cos(i*TAU/n),3.42-r*(.182*t+.233*t*t)+y,r*t*sin(i*TAU/n)
  ]
  for(let i=0;i<n;i++){
    const col=tint(c,[.94,1.04,.98,1.08][i%4])
    g.tri(p(i,0),p(i+1,.41),p(i,.41),col,K.cloth)
    for(const [a,b] of [[.41,.86],[.86,1]]){
      g.quad(p(i,a),p(i+1,a),p(i+1,b),p(i,b),col,K.cloth)
    }
    const u=p(i,1),v=p(i+1,1)
    const mid:Pt=[(u[0]+v[0])*.5,u[1]-.188,(u[2]+v[2])*.5]
    g.tri(u,mid,v,shade,K.cloth)
    g.tri(u,p(i,1,-.126),mid,col,K.cloth)
    g.tri(v,p(i+1,1,-.126),mid,col,K.cloth)
    d.rod(u,v,.019,gold,K.wood,4)
    d.rod(p(i,0,-.018),p(i,.41,-.018),.017,post,K.wood,4)
    d.rod(p(i,.41,-.018),p(i,1,-.029),.014,post,K.wood,4)
    s.rod([0,2.597,0],p(i,.41,-.018),.014,C.wood,K.wood,4)
    s.rod(p(i,.864,.007),p(i+1,.864,.007),.013,0xc7efba,K.plain,4)
    if(i%4===0){
      const [x,y,z]=u
      d.post(x,y-.23,z,.032,.24,gold,5)
      d.post(x,y-.354,z,.048,.143,0xf8913f,6,K.lamp,.026)
    }
  }
  g.post(0,0,0,.059,3.48,post,8,K.wood)
  g.post(0,3.389,0,.136,.191,shade,8,K.wood,.041)
  d.post(0,3.545,0,.052,.077,gold,6,K.gold)
  g.disc(0,0,0,.083,3.44,'prop','wood').camera=false
  const hit=g.disc(0,2.484,0,r,1.012,'roof','wood')
  hit.cap=(x,z)=>{
    const t=Math.hypot(x-g.x,z-g.z)/r
    return g.y+3.428-r*(.182*t+.233*t*t)
  }
  g.post(0,.69,0,.743,.116,C.cedar,14,K.wood)
  g.post(0,.068,0,.268,.641,post,8,K.wood,.211)
  g.post(0,0,0,.414,.09,post,8,K.wood)
  d.post(0,.711,0,.749,.025,0xeeb268,14,K.gold)
  d.post(0,.804,0,.624,.012,0xd59b60,14,K.wood)
  g.disc(0,0,0,.738,.815,'prop','wood').camera=false
  tea(g.at(.026,.816,.293))
  for(const j of sides){
    const f=g.at(1.35*j,0,0,-j*half)
    f.post(0,.362,0,.354,.094,C.cedar,9,K.wood)
    f.post(0,.425,0,.31,.048,0xf2bd64,9)
    f.post(0,.048,0,.198,.314,post,6,K.wood,.126)
    f.post(0,.002,0,.281,.071,post,6,K.wood)
    f.disc(0,0,0,.351,.474,'prop','wood').camera=false
    city.action(f,'sit','坐下品茶',[0,.474,.049],0,[.031,0,-.665],1.615)
  }
}

function pedestal(g:Build){
  const f=g.detail(1)
  for(const [y,h,w,c] of [
    [0,.181,3.94,C.shade],[.18,.227,3.58,C.stone],[.399,.151,3.26,C.light],
    [.549,1.39,2.88,0xb9c2c5],[1.924,.161,3.04,C.shade],[2.078,.226,3.42,C.stone],
    [2.294,.106,3.18,C.edge]
  ]){
    g.slab(corners(w,w,w*.124),y,y+h,c,K.stone,'stone','prop')
  }
  for(let j=0;j<4;j++){
    const u=f.at(0,.764,0,j*half).at(0,0,1.45)
    u.box(0,0,0,1.769,.963,.069,C.stone)
    u.box(0,.072,.031,1.613,.828,.059,0x809299)
    for(const sign of sides){
      const a=u.at(.31*sign,.485,.078)
      a.beam([-.181,0,0],[0,.291,0],.069,.067,0xf6dda4)
      a.beam([.181,0,0],[0,.291,0],.069,.067,0xf6dda4)
      a.beam([-.181,0,0],[0,-.291,0],.068,.066,C.stone)
      a.beam([.181,0,0],[0,-.291,0],.068,.066,C.stone)
    }
  }
}

// A crane taking flight above carved clouds. Each tapered feather is a separate
// blade with a raised central fold and two differently lit faces.
function stoneCrane(g:Build){
  pedestal(g)
  const f=g.at(0,2.394,0,-.57),d=f.detail(1),stone=0xf0ede2,white=0xfff6e1
  f.post(0,0,0,1.31,.294,0xbdcbd0,11,K.stone,1.141)
  f.oval(0,.37,0,1.14,.363,.977,0xd2dbdd,K.stone,11,5)
  for(let j=0;j<9;j++){
    const a=j*TAU/9
    f.oval(.952*cos(a),.334,.82*sin(a),.31,.2+.167*cos(j*2.119)**2,.291,C.light,K.stone,7,4)
  }
  const leg=0x6e7e84
  for(const j of sides){
    const knee:Pt=[.236*j,1.305,-.292+.186*j]
    f.tube([.254*j,.282,.083*j],knee,.086,.073,leg,7)
    f.tube(knee,[.201*j,2.027,.14],.073,.142,leg,7)
    d.oval(...knee,.106,.136,.105,0x879291,K.plain,7,4)
  }
  f.oval(0,2.181,0,.724,.64,1.226,stone,K.stone,14,8)
  f.oval(0,2.323,.689,.582,.541,.689,white,K.stone,12,6)
  const neck:Pt[]=[[0,2.233,.797],[0,2.698,1.024],[0,3.187,.992],[-.052,3.641,.816],
    [-.145,4.041,.834],[-.324,4.318,.998],[-.469,4.461,1.131]]
  const radii=[.426,.325,.232,.196,.19,.187,.177]
  for(let j=0;j<neck.length-1;j++){
    const c=j>1?0x728490:stone
    f.tube(neck[j],neck[j+1],radii[j],radii[j+1],c,11,K.stone,false)
    f.oval(...neck[j],radii[j],radii[j],radii[j],c,K.stone,11,6)
  }
  const head=f.at(-.488,4.454,1.167,-.72)
  head.oval(0,.03,.03,.268,.268,.394,white,K.stone,12,6)
  head.oval(0,.194,.006,.231,.128,.261,0xc94638,K.stone,10,5)
  head.tube([0,.027,.23],[0,-.031,1.249],.113,.009,0xd89947,7,K.gold)
  for(const j of sides){
    head.oval(.213*j,.079,.156,.059,.062,.065,0x354653,K.plain,7,4)
    const wing:Pt=[.369*j,2.285,.048]
    const leading:Pt=[1.205*j,3.138,.338]
    f.tube(wing,leading,.358,.19,stone,10,K.stone,false)
    f.oval(.656*j,2.417,-.049,.339,.408,.836,stone,K.stone,10,6)
    let prev:Pt=leading
    for(let k=0;k<15;k++){
      const a=k/14
      const root:Pt=[j*(.726+.072*a),2.606+.205*sin(a*PI),.404-1.15*a]
      const tip:Pt=[j*(2.27+1.39*sin(a*3.077)),4.582+.33*sin(a*4.912)-2.095*a*a,.68-3.86*a]
      const mid:Pt=[mix(root[0],tip[0],.546),mix(root[1],tip[1],.56)+.184,mix(root[2],tip[2],.52)]
      const l:Pt=[mid[0]-.048*j,mid[1]-.212,mid[2]-.317]
      const r:Pt=[mid[0]+.022*j,mid[1]+.103,mid[2]+.301]
      const color=k>10?0x748598:k%2===0?0xd7e1df:0xe7e6d8
      f.tri(wing,prev,mid,stone,K.stone)
      f.tri(wing,mid,root,stone,K.stone)
      f.tube(root,mid,.162,.096,k%2===0?stone:white,7,K.stone)
      prev=mid
      f.tri(root,l,mid,color,K.stone)
      f.tri(l,tip,mid,color,K.stone)
      f.tri(root,mid,r,tint(color,1.075),K.stone)
      f.tri(mid,tip,r,tint(color,1.075),K.stone)
      f.tri(l,r,tip,color,K.stone)
      f.tri(root,r,l,color,K.stone)
      d.rod(mid,tip,.019,0xb5c3c9,K.stone,4)
    }
  }
  for(let j=-3;j<=3;j++)f.tube([0,2.27,-.526],[j*.218,1.736+.021*j*j,-1.96+.056*j*j],.243,.026,0x798a9b,7,K.stone)
  f.disc(0,0,0,.958,2.889,'prop','stone').noClimb=true
  f.disc(-.283,2.32,.981,.284,2.413,'prop','stone').noClimb=true
}

function plant(g:Build,x:number,z:number,r:number,c:number){
  const f=g.at(x,0,z)
  f.post(0,0,0,r*.804,.46,0x8a543b,8,K.wood,r)
  f.detail(1).post(0,.382,0,r+.024,.13,0xb3764e,8)
  f.disc(0,0,0,r,.543,'prop','stone')
  shrub(f,0,.437,0,r*.994,r*1.463,c)
  for(let j=0;j<8;j++)f.detail(2).oval(.692*r*cos(j*2.4),.526+r*(.64+.31*cos(j*1.71)),.633*r*sin(j*2.4),.081,.055,.08,j%3===0?0xffcd60:0xffb2ad,K.petal,5,3)
}

function meadow(g:Build,w:number,d:number,c:number,cut=1.23){
  const poly=corners(w,d,cut)
  g.slab(poly,0,.126,0xa1a49b,K.stone,'stone','platform')
  g.slab(corners(w-.47,d-.47,cut-.109),.121,.179,c,K.lawn,'grass')
  strip(g,poly,.248,.162,0xebdeca,K.stone,true)
  grass(g,0,.179,0,w-cut-.64,d-cut-.64,Math.round(w*d*.83))
}
function treeRing(g:Build,h:number,kind:'pine'|'peach'|'green'|'maple'){
  const r=h*.179+.505
  g.slab(ring(0,0,r,12),.008,.176,C.stone,K.stone,'stone','platform')
  g.plate(ring(0,0,r-.207,12),.18,0x769955,K.lawn)
  tree(g,0,.172,0,h,kind)
  for(let j=0;j<5;j++)shrub(g,(r-.657)*cos(j*1.257),.176,(r-.657)*sin(j*1.257),.44+.131*sin(j*3.7),.51,j%2?0x629953:0x91b649)
}
function walkway(g:Build,path:XZ[],w:number,y:number){
  strip(g,path,w+.49,y,0xa2a5a9,K.paving)
  strip(g,path,w+.325,y+.006,0xffefdc,K.paving)
  strip(g,path,w,y+.013,0xc9c8c1,K.paving)
}

export function gardens(city:City){
  const g=city.g
  walkway(g,[[68,-69.02],[68,-78.2],[61,-81.4],[53,-81.4],[39,-90.7],[32.6,-101],[32.6,-111]],3.04,.028)
  walkway(g,[[76.62,-69.12],[76.62,-98.22],[76.6,-120.3],[69.4,-126],[64.22,-126],[63.08,-117.5],[63.08,-103.86]],2.2,.017)
  walkway(g,[[31.41,-107.09],[48.43,-107.09],[55.59,-105.12],[77.71,-105.12],[86.76,-101.18]],2.59,.061)
  walkway(g,[[50.42,-145.12],[63.45,-145.12],[63.45,-165.28]],2.16,.026)
  walkway(g,[[62.97,-127.07],[63.45,-144.93],[71.22,-144.93]],2.09,.048)
  walkway(g,[[66.44,-128.34],[80.69,-128.34],[87.37,-125.736]],2.385,.023)
  // Forecourt lawn with a low white curb.
  const lawn=g.at(46,0,-75.615)
  meadow(lawn,16.294,8.761,0x7bb652,2.76)
  const bird=lawn.at(.28,.179,0,-.173)
  stoneCrane(bird)
  for(const s of sides){
    lamp(city,lawn.at(0,.184),3.878*s,2.389,'stone')
    for(let j=0;j<5;j++)shrub(lawn,(5.85-.5*cos(j*1.11))*s,.167,j*1.081-2.218,.762,.771+.267*sin(j*1.4),j%2?0x398058:0x4b9654)
    rock(lawn,s*3.622,.126,-.455,1.171,.84,.794,0x919d9e,true)
    grass(lawn,3.499*s,.18,1,2.79,2.586,44,0xbad866)
    flowerbed(lawn,3.081*s,.168,-2.731,4.39,1.073)
  }
  city.mark('翔鹤庭',bird.p(0,0,2.78))
  city.effect('birds',bird.p(0,1.231,2.654),4.6,4)
  // Three groups of parasols frame the two courtyards and the street.
  parasol(city,g.at(58.285,0,-75.365,-.16),0x0fa77f)
  parasol(city,g.at(63.287,0,-75.264,.11),0x21b28a)
  parasol(city,g.at(70.78,0,-141.284,.12),0x129c79,2.024)
  parasol(city,g.at(70.76,0,-135.667,.622),0x19af86)
  parasol(city,g.at(65.751,0,-138.367,-half),0x0b9e82,1.923)
  parasol(city,g.at(71.1,0,-54.775,-.064),0x17af84)
  parasol(city,g.at(76.274,0,-54.811,.117),0x0aa984)
  parasol(city,g.at(64.369,0,-99.258,0),0x17a983,1.929)
  parasol(city,g.at(59.451,0,-99.471,.212),0x0c9071,1.972)
  lotusMark(g.detail(1),67.912,.073,-129.32,2.407,0xfaf1db,0xb5b4b5)
  lotusMark(g.detail(1),68.36,.087,-105.16,1.731,0xf5eddf,0xafb0b2)
  // Plantings at the entrance and by the upper square. Inside the lanes,
  // trees are set in stone wells to keep roots clear of the stair landings.
  treeRing(g.at(29.75,0,-74.47),8.93,'pine')
  treeRing(g.at(82.73,0,-77.238),8.441,'pine')
  treeRing(g.at(71.28,0,-76.123),6.791,'green')
  treeRing(g.at(56.261,0,-124.522),5.88,'peach')
  treeRing(g.at(27.952,0,-101.38),7.508,'peach')
  treeRing(g.at(69.543,0,-98.371),5.88,'green')
  treeRing(g.at(80.982,0,-100.363),6.957,'pine')
  treeRing(g.at(79.823,0,-125.445),6.286,'maple')
  treeRing(g.at(68.35,0,-162.312),9.224,'pine')
  treeRing(g.at(55.248,0,-162.855),8.66,'green')
  city.effect('petals',[56.21,3.344,-124],3.66,8)
  city.effect('leaves',[71.66,4.146,-77.94],3.846,9)
  const bambooBed=g.at(29.65,0,-111.245)
  meadow(bambooBed,5.74,3.701,0x789d55,.776)
  bamboo(bambooBed,-.506,.179,0,6.313,6)
  rock(bambooBed,1.292,.148,-.226,.872,.96,.744,0x82928e,true)
  shrub(bambooBed,-1.929,.176,.721,.77,.593)
  const far=g.at(73.04,0,-163.523)
  meadow(far,5.954,5.689,0x75a254,.755)
  bamboo(far,.453,.18,0,7.749,9)
  rock(far,-1.12,.181,-1.012,1.41,1.232,1.131,0x8c948c,true)
  railing(g,[49.124,-168.67],[79.558,-168.67],0,'marble')
  bench(city,g,62.496,-167.315,0,3.09)
  bench(city,g,77.976,-163.133,PI,2.54)
  lamp(city,g,58.282,-166.36,'classic')
  lamp(city,g,75.87,-166.756,'classic')
  city.effect('birds',[63.44,2.12,-166.274],5.28,6)
  railing(g,[60.23,-50.271],[79.748,-50.271],0,'marble')
  bench(city,g,63.709,-53.36,0,2.664)
  bench(city,g,35.297,-73.485,PI,2.531)
  bench(city,g,79.123,-74.629,0,2.39)
  bench(city,g,60.415,-130.44,half,2.318,false)
  bench(city,g,29.352,-98.28,half,2.255)
  bench(city,g,82.23,-136.135,-half,2.46)
  bench(city,g,49.324,-109.886,half,2.169,false)
  bench(city,g.at(0,4.65),57.45,-86.089,0,2.236,false)
  bench(city,g.at(0,4.65),68.7,-150.13,0,2.586,false)
  for(const [x,z] of [[33.294,-71.832],[55.791,-78.315],[66.26,-72.416],[75.069,-80.671],[67.029,-52.178],[65.17,-146.022],[29.591,-105.676]]){
    lamp(city,g,x,z,'classic',3.473)
  }
  for(const [x,z,w,d] of [[35.282,-72.558,3.234,1.07],[63.625,-51.922,4.917,1.223],[79.116,-75.66,2.97,1.074],[60.579,-72.561,6.874,1.16],[83.647,-136.186,1.344,3.576],[65.758,-165.114,3.84,1.23]]){
    flowerbed(g,x,.008,z,w,d,0xc7bca8)
  }
  for(const [i,[x,z]] of [[28.31,-80.43],[35.496,-80.656],[77.811,-84.129],[85.72,-84.275],[52.069,-110.364],[60.367,-110.48],[65.497,-110.626],[72.875,-110.613],[59.814,-134.312],[59.822,-126.325],[78.272,-121.47],[78.082,-108.052],[75.076,-132.745]].entries()){
    plant(g,x,z,.489+.066*sin(i),i%2?0x5c9857:0x569455)
  }
  festiveLine(city,g,[48.42,5.37,-104.839],[52.235,4.45,-110.674],.774,2.176,.256)
  festiveLine(city,g,[61.034,6.681,-117.761],[78.448,4.492,-119.49],1.273,2.39,.251)
  festiveLine(city,g,[57.366,4.09,-135.056],[70.671,4.667,-148.369],.809,2.641,.237)
}
