import {Build,K,along,strip} from '../geometry'
import type {City} from '../city'
import {sides,lantern} from '../craft'
import {PI,TAU,chaikin,ring,corners,random,sin,cos,blend,tint,type Pt,type XZ} from '../math'
import {distTo} from './parksRelief'
import {fern,frond} from './parksLeaves'
import {blade,litter} from './parksBamboo'
import {screenCap} from './parksGroveDetail'

// Stone tracks fork, vanish behind the culms and meet the main walk again.
// The eastern track passes through the little clearing behind the entrance.
const east=chaikin([[24.62,128.78],[24.94,130.24],[26.55,131.33],[25.18,133.72],
  [25.97,135.56],[28.13,135.8],[30.99,135.55],[31.19,134.52],[29.68,132.71],[31.46,130.21]],2)
const west=chaikin([[7.33,132.81],[7.98,134.81],[6.81,136.62],[9.65,138.46],
  [12.05,138.49],[14.55,136.3],[13.4,134.2],[15.35,132.45],[17.78,130.23]],2)
const south=chaikin([[9.64,138.44],[8.66,140.71],[6.89,142.39],[5.89,140.28],[6.57,138.81],[5.01,137.65],[3.36,138.4]],2)
const trails=[east,west,south]
const cx=27.83,cz=136.92
const cedar=0x694633,honey=0xc39658,jade=0x26655c,glaze=0x90cbb9

export function keepClear(x:number,z:number){
  return Math.abs(x-cx)<2.99&&Math.abs(z-cz)<2.14||
    Math.abs(x-cx)<1.22&&z>129.42&&z<135.1||
    trails.some(path=>distTo(x,z,path,false)<1.22)
}

function mossTrack(g:Build,path:XZ[],index:number){
  const rnd=random(2685+index*139)
  const y=.106+.004*index
  const border=strip(g,path,1.456,y,0x93866b,K.pebble)
  strip(g,path,1.211,y+.003,0x847f69,K.pebble)
  g.space.polygon([...border.left,...border.right.slice().reverse()],y-.029,y+.032,'stone')
  // Arc-length sampling prevents tiny, overlapping treads around the bends.
  let run=0,step=0
  const near=g.detail(2)
  along(path,(a,b)=>{
    const [f,len]=g.span(a,b,y)
    while(run<len){
      const x=run-len*.5,z=step%2?.107:-.117
      const q=f.at(x,0,z,(rnd()-.5)*.37)
      const length=.294+rnd()*.057,width=.355+rnd()*.083
      const stone=ring(0,0,length,8,.389,width).map(([s,t]):XZ=>[s*(.84+.18*rnd()),t*(.91+.145*rnd())])
      const color=blend(0x93a099,0xddcdb0,rnd())
      const h=.031+rnd()*.013
      const footprint=stone.map(([u,v],j):XZ=>[u*(.927+.017*sin(j)),v*(.905+.044*cos(j))])
      q.plate(footprint,h,color,K.ashlar)
      along(stone,([ax,az],[bx,bz],j)=>{
        const a=footprint[j],b=footprint[(j+1)%footprint.length]
        const toe=h-.019+.003*sin(step+j)
        q.quad([ax,-.009,az],[bx,-.009,bz],[bx,toe,bz],[ax,toe,az],tint(color,.591),K.ashlar)
        q.quad([ax,toe,az],[bx,toe,bz],[b[0],h,b[1]],[a[0],h,a[1]],tint(color,1.046+.142*sin(j+step)),K.ashlar)
      })
      if(step%3===0){
        litter(q.detail(2),-.053,h+.004,.091,step*1.311,.199,0xb9923c)
        litter(q.detail(2),.018,h+.006,.19,-.421,.171,0x657737)
      }
      const side=step%2?1:-1
      if(step%3===1){
        const [u,v]=f.xz(x,side*(.98+rnd()*.31))
        fern(near,u,.10,v,.32+rnd()*.34)
      }
      for(let j=0;j<4;j++){
        const u=(rnd()-.5)*.59,v=side*(.496+rnd()*.22),r=.038+.054*rnd()
        q.detail(2).oval(u,.018,v,r,r*.55,r*.73,tint(color,.64+.36*rnd()),K.pebble,5,3)
      }
      step++
      run+=.639+.117*rnd()
    }
    run-=len
  },false)
}

// A split-bamboo screen with a bronze-edged moon opening. Individual slats
// end at the circular frame. The live forest behind it remains visible.
function screen(g:Build){
  const f=g.at(0,0,1.322),d=f.detail(1),n=f.detail(2)
  screenCap(f)
  const y=1.793,r=1.023
  const point=(a:number,offset:number,depth:number):Pt=>[cos(a)*(r+offset),y+sin(a)*(r+offset),depth]
  for(let i=0;i<40;i++){
    const a=TAU*i/40,b=TAU*(i+1)/40
    f.quad(point(a,-.032,-.108),point(b,-.032,-.108),point(b,.113,-.108),point(a,.113,-.108),cedar,K.wood)
    for(const offset of [-.032,.113])d.quad(point(a,offset,-.108),point(a,offset,.078),point(b,offset,.078),point(b,offset,-.108),0x54412e,K.wood)
    d.quad(point(a,-.032,.078),point(b,-.032,.078),point(b,.113,.078),point(a,.113,.078),0x935c37,K.lacquer)
    n.quad(point(a,.004,-.112),point(b,.004,-.112),point(b,.027,-.112),point(a,.027,-.112),0xe6bd73,K.bronze)
  }
  for(const h of [.226,3.189]){
    f.bevel(0,h,0,4.516,.184,.178,cedar,K.wood,.027)
    d.bevel(0,h+.061,-.087,4.457,.033,.043,honey,K.bronze,.009)
  }
  for(let j=-14;j<=14;j++){
    const x=j*.142
    const gap=Math.abs(x)<r+.04?Math.sqrt((r+.04)**2-x*x):0
    const slat=(low:number,high:number)=>{
      if(high<=low)return
      const c=blend(0x466442,0x9d985f,.46+.22*sin(j*2.423))
      f.post(x,low,0,.056,high-low,c,7,K.bark)
      for(let h=.506+.117*cos(j*4.62);h<3.16;h+=.678)if(h>low&&h<high-.03){
        d.post(x,h,0,.062,.028,tint(c,1.321),7,K.bark)
      }
    }
    if(gap){slat(.336,y-gap);slat(y+gap,3.199)}
    else slat(.336,3.199)
  }
  for(const s of sides){
    const x=s*2.133
    f.bevel(x,-.025,0,.177,3.517,.195,cedar,K.lacquer,.025)
    d.bevel(x,3.48,0,.205,.085,.221,honey,K.bronze,.021)
    d.bevel(x,3.563,0,.134,.063,.14,jade,K.enamel,.019)
  }
  f.collider(0,0,0,4.42,3.41,.187,'rail','wood').camera=false
  // Slender canes rise between the opening and the cliff. Their low shoots
  // silhouette against the lichen, with the upper boughs above the screen.
  for(let i=0;i<5;i++){
    const x=(i-2)*.362,dx=(i-1.5)*.144
    const z=.34+.11*sin(i*1.5)
    const p=(y:number):Pt=>[x+dx*y/4,y,z+.016*y]
    f.tube(p(-.25),p(5.52),.061,.026,0x5e874d,8,K.bark)
    for(let j=1;j<11;j++){
      const y=j*.494-.13+i*.076
      const width=.065-.0028*j
      n.tube(p(y),p(y+.033),width,width*.975,0xaab664,8,K.bark,false)
      if(j%2===i%2)frond(d,p(y+.03),(j+i)%4===0?.11:3.06,.52,.67,.468,.846,'lance',0x74a359)
      if(j===2||j===4||j===6){
        const side=i%2?1:-1
        const q=p(y)
        const at=(t:number):Pt=>[q[0]+side*t*.473,q[1]+.456*t-.117*t*t,q[2]-.15*t]
        n.tube(q,at(1),.018,.009,0x7c934f,6,K.bamboo,false)
        for(let k=1;k<=5;k++){
          const a=side>0?0:PI
          blade(n,at(.17*k),a+(k%2?.56:-.61),.215+.138*sin(k),.029+.015*cos(i+k),.354+.41*sin(j+k),k%2?0x7ea642:0x558947)
        }
      }
    }
  }
  // Three curved lengths of inlaid brass on the lower crescent and pinned
  // joints around it. The gaps expose the grain of the dark timber.
  for(let i=0;i<20;i++){
    const a=TAU*i/20
    const p=point(a,.072,-.11)
    n.tube(p,[p[0],p[1],p[2]-.019],.021,.015,honey,8,K.bronze)
    if(i!==12&&i!==14&&i!==16)continue
    for(let k=0;k<6;k++){
      const u=a+k*.048,v=u+.048
      n.quad(point(u,.053,-.112),point(v,.053,-.112),point(v,.071,-.112),point(u,.071,-.112),0xf1c27a,K.bronze)
    }
  }
  for(const s of sides){
    const top=f.at(1.704*s,2.42,-.092)
    top.rod([0,.85,0],[0,0,0],.008,0x955433,K.cloth)
    top.bevel(0,-.271,0,.151,.298,.043,0x9f6e36,K.wood,.016)
    const slot=top.at(0,0,0,PI)
    slot.sign(0,-.235,.024,.113,.204,s<0?'篁':'泉',0xf3cf89,0x485847,'vertical')
    top.oval(0,-.299,0,.034,.05,.033,honey,K.bronze,10,5)
    top.tube([0,-.483,0],[0,-.328,0],.041,.017,0xa93126,8,K.cloth)
  }
}

// Five hollow, staggered resonators hang from the offset crosspiece.
// A disc, central striker and tapered silk wind catcher share its axis.
function bambooChime(g:Build){
  const f=g.at(26.49,.1,134.14,-.192),d=f.detail(1),n=f.detail(2)
  const green=0x596942,pale=0xb8a666,cord=0x66361f
  f.post(0,-.064,0,.129,.285,0x616963,8,K.ashlar,.112)
  f.post(0,.17,0,.074,2.775,green,10,K.bark,.062)
  f.disc(0,-.025,0,.109,2.9,'prop','wood').camera=false
  for(let i=0;i<6;i++)d.post(0,.383+.457*i,0,.082-.002*i,.033,pale,10,K.bark)
  f.tube([-.21,2.681,-.046],[.941,2.681,-.046],.058,.047,green,9,K.bark)
  d.rod([0,2.229,.018],[.469,2.683,-.046],.039,green,K.bark,7)
  for(const h of [2.21,2.56,2.74])for(let j=0;j<3;j++)n.post(0,h+j*.031,0,.078,.024,cord,10,K.cloth)
  for(const x of [.542,.738])n.tube([x,2.681,-.046],[x+.038,2.681,-.046],.059,.059,pale,9,K.bark,false)
  const rack=f.at(.66,2.401,-.046)
  rack.rod([0,.046,0],[0,.30,0],.011,cord,K.cloth)
  rack.post(0,0,0,.205,.051,0x98603b,18,K.wood,.179)
  rack.post(0,.048,0,.181,.022,honey,18,K.bronze,.122)
  const fine=rack.detail(2)
  for(let i=0;i<5;i++){
    const t=rack.at(0,0,0,.291+i*TAU/5).at(0,0,.149)
    const length=[.56,.402,.514,.366,.479][i]
    t.rod([0,-.13,0],[0,.021,0],.007,cord,K.cloth,5)
    const tube=t.detail(1).at(0,-.123,0)
    tube.post(0,-.038,0,.046,.04,0xbc985e,10,K.bark)
    tube.tube([0,-length,0],[0,-.035,0],.042,.044,0x9fac59,10,K.bark,false)
    tube.tube([0,-length,0],[0,-length+.093,0],.034,.035,0x423b25,10,K.wood,false)
    tube.post(0,-length+.091,0,.035,.002,0x3c3524,10,K.wood)
    tube.post(0,-.207,0,.048,.019,0xddc578,10,K.bark)
    for(let j=0;j<10;j++){
      const rim=(k:number,r:number):Pt=>[r*cos(k*TAU/10),-length,r*sin(k*TAU/10)]
      tube.quad(rim(j,.034),rim(j,.042),rim(j+1,.042),rim(j+1,.034),0xe6dca5,K.wood)
    }
  }
  fine.rod([0,0,0],[0,-.754,0],.009,cord,K.cloth,6)
  fine.post(0,-.405,0,.095,.043,0x956643,18,K.wood)
  fine.post(0,-.381,0,.097,.008,honey,18,K.bronze)
  fine.oval(0,-.709,0,.042,.043,.042,0xc38f4e,K.bronze,16,9)
  fine.oval(0,-.767,0,.017,.022,.017,0x2d7b75,K.enamel,12,6)
  const pinned:XZ[]=[[0,0],[1,0],[1,1],[0,1]]
  // Braided attachment and a stiff lacquered tag above the split streamers.
  for(const s of sides){
    const knot=(a:number):Pt=>[s*(.018+.018*cos(a)),-.748+.026*sin(a),-.015-.011*sin(a)]
    for(let i=0;i<9;i++)fine.rod(knot(TAU*i/9),knot(TAU*(i+1)/9),.0048,0xb33727,K.cloth,5)
    fine.rod([0,-.748,0],[s*.056,-.805,-.011],.0039,cord,K.cloth,5)
  }
  const tag=fine.at(0,-.799,0,PI)
  tag.bevel(0,-.152,0,.143,.155,.018,0xa02e1c,K.lacquer,.008)
  tag.sign(0,-.138,.011,.117,.117,'风',0xf8d593,0xa12e23,'round')
  tag.box(0,-.022,0,.137,.009,.019,honey,K.bronze)
  for(const j of [-1,0,1]){
    const t=.045*j,drop=.185+.046*cos(2.47*j+.76)
    const x=t*1.33-.048
    fine.quad([x-.021,-.142-drop,.027],[x+.019,-.163-drop,.031],[t+.022,-.149,0],[t-.022,-.149,0],j===0?0xe3a943:0xb02f24,K.flag,pinned)
  }
}

// Loose, padded fabric with a shallow central depression. The bright band
// at the side is the welt seam, set below the actual seating surface.
function pillow(g:Build){
  const steps=48
  const contour=(a:number,h:number,r:number):Pt=>{
    const q=(v:number)=>Math.sign(v)*Math.abs(v)**.323
    return [.436*r*q(cos(a)),h+.0025*Math.sin(6*a)*r,.017+.264*r*q(sin(a))]
  }
  const rings=[
    [.451,.933,0x204738],[.466,.98,0x1b574f],[.478,1,0x24776b],
    [.483,1.004,0xe1aa52],[.487,1,0xe9c274],[.493,.973,0x236358],
    [.499,.943,0x31816e],[.501,.88,0x377f6c],[.498,.49,0x306451]
  ]
  for(let j=0;j<steps;j++){
    const a=TAU*j/steps,b=TAU*(j+1)/steps
    for(let i=1;i<rings.length;i++){
      const [h,r,c]=rings[i],[h0,r0]=rings[i-1]
      g.quad(contour(a,h0,r0),contour(b,h0,r0),contour(b,h,r),contour(a,h,r),c,K.cloth)
    }
    g.tri(contour(a,.498,.49),contour(b,.498,.49),[0,.495,.017],0x306451,K.cloth)
  }
}

// Porcelain teapot with an upturned spout, a loop handle and two cups.
function tea(g:Build){
  const d=g.detail(2)
  d.post(0,0,0,.282,.019,cedar,18,K.wood)
  d.post(0,.018,0,.263,.009,honey,18,K.bronze)
  d.post(0,.024,0,.244,.007,0x413932,18,K.lacquer)
  const f=d.at(-.003,.03,.043,.38)
  f.post(0,0,0,.061,.017,jade,14,K.enamel)
  f.oval(0,.085,0,.098,.08,.098,glaze,K.enamel,24,13)
  for(const h of [.036,.042,.116,.122]){
    const r=.098*Math.sqrt(1-((h-.085)/.08)**2)+.001
    f.post(0,h,0,r,.003,0x276058,24,K.enamel,r+.001*Math.sign(.085-h))
  }
  f.post(0,.144,0,.072,.027,0x569082,14,K.enamel,.053)
  f.oval(0,.183,0,.018,.015,.018,honey,K.bronze)
  const spout=(t:number):Pt=>[.065+.115*t,.064+.088*(.5-.5*cos(t*PI)),0]
  const lip=(t:number)=>.014+.025*(1-t)**2+.004*t**9
  for(let i=0;i<12;i++)f.tube(spout(i/12),spout((i+1)/12),lip(i/12),lip((i+1)/12),i===11?0xc8a164:glaze,12,K.enamel,false)
  f.tube(spout(.98),spout(1),.013,.014,0x265755,12,K.enamel)
  for(let i=0;i<10;i++){
    const p=(j:number):Pt=>[-.07-.08*sin(PI*j/10),.087+.054*cos(PI*j/10),0]
    f.rod(p(i),p(i+1),.011,jade,K.enamel)
  }
  for(const s of sides){
    const cup=d.at(.122*s,.032,-.108)
    cup.post(0,0,0,.062,.011,glaze,12,K.enamel)
    cup.post(0,.012,0,.033,.054,0xc4dbbb,18,K.enamel,.052)
    cup.post(0,.055,0,.05,.005,0x427774,18,K.enamel)
    cup.tube([0,.066,0],[0,.074,0],.053,.053,honey,18,K.bronze,false)
    cup.tube([0,.063,0],[0,.074,0],.043,.047,0xacc4a2,18,K.enamel,false)
    cup.post(0,.064,0,.046,.002,0x835737,18,K.lacquer)
    for(let i=0;i<18;i++){
      const p=(a:number,r:number):Pt=>[r*cos(a),.074,r*sin(a)]
      const a=TAU*i/18,b=TAU*(i+1)/18
      cup.quad(p(a,.047),p(a,.053),p(b,.053),p(b,.047),0xe5c984,K.bronze)
    }
  }
}

function alcove(city:City){
  const f=city.g.at(cx,.1,cz)
  f.slab(corners(5.053,3.466,.548),-.081,.133,0x898c82,K.ashlar,'stone','platform',0x626b64,K.ashlar)
  f.slab(corners(4.897,3.332,.541),.131,.176,0xb48252,K.wood,'wood','platform')
  for(let j=-7;j<=7;j++){
    const span=4.811-Math.max(0,Math.abs(j)-4)*.357
    f.detail(1).bevel(0,.166,j*.217,span,.016,.214,j%2?0xb27d52:0xbf8b5f,K.wood,.004)
  }
  const deck=f.at(0,.182,0)
  screen(deck)
  const table=deck.at(0,0,.063)
  for(const r of [-1,1])table.bevel(r*.219,.002,0,.087,.427,.515,cedar,K.wood,.021)
  table.bevel(0,.232,0,.54,.067,.088,jade,K.lacquer,.013)
  table.bevel(0,.384,0,.8,.084,.688,0x885539,K.lacquer,.023)
  table.bevel(0,.441,0,.821,.013,.704,honey,K.bronze,.005)
  table.collider(0,0,0,.793,.475,.661,'prop','wood').camera=false
  tea(table.at(0,.468,0))
  city.effect('steam',table.p(.047,.622,.031),.228,4)
  for(const s of sides){
    const side=table.at(s*.226,.367,-.293)
    side.bevel(0,-.061,0,.21,.084,.097,0x986440,K.wood,.022)
    side.tube([0,-.01,-.049],[0,-.01,-.067],.032,.024,honey,10,K.bronze)
    side.beam([-.02*s,-.051,0],[-.141*s,-.01,0],.031,.025,0xba894d,K.wood)
  }
  for(const s of sides){
    const stool=deck.at(s*1.123,0,.345,PI+s*.191),n=stool.detail(2)
    for(const a of sides){
      stool.bevel(a*.59,0,0,.151,.423,.513,0x6d4734,K.wood,.024)
      n.bevel(a*.59,.035,0,.183,.073,.532,jade,K.lacquer,.018)
      n.bevel(a*.59,.104,0,.171,.026,.532,honey,K.bronze,.008)
    }
    stool.bevel(0,.392,0,1.522,.058,.625,cedar,K.wood,.019)
    for(let j=0;j<8;j++)stool.tube([-.76,.45,(j-3.5)*.072],[.76,.45,(j-3.5)*.072],.033,.033,honey,8,K.wood)
    pillow(n)
    for(const a of sides){
      const leg=stool.at(a*.59,0,0)
      leg.bevel(0,.027,0,.193,.03,.543,honey,K.bronze,.012)
      leg.bevel(0,.315,0,.201,.074,.523,0x85513a,K.wood,.013)
      leg.detail(2).tube([0,.212,.252],[0,.212,.281],.039,.029,0xbf8a4a,10,K.bronze)
      n.beam([a*.534,.216,.189],[a*.394,.365,.189],.061,.048,0x795238,K.wood)
      n.bevel(a*.607,.481,0,.023,.012,.638,0x623d2f,K.cloth,.005)
      n.bevel(a*.664,.481,0,.023,.012,.638,0x623d2f,K.cloth,.005)
    }
    stool.collider(0,0,0,1.516,.496,.619,'prop','wood').camera=false
    city.action(stool,'sit',s<0?'静坐听竹':'倚竹小憩',[0,.497,.094],0,[0,0,1.022],1.76)
    const lamp=deck.at(s*2.127,0,1.322)
    lamp.rod([0,3.285,0],[0,3.285,-.686],.042,cedar,K.wood,8)
    lamp.rod([0,3.286,-.554],[0,2.655,-.554],.018,honey,K.bronze,6)
    lantern(city,lamp,0,2.676,-.554,.256,0xffb465)
  }
  city.mark('竹林私语',deck.p(0,0,-1.09),'小憩')
  city.frame('竹林私语',[27.7,1.407,132.47],[27.83,1.61,137.63],47)
  city.effect('firefly',[cx,1.62,135.86],3.5,7)
}

export function whisperPaths(city:City){
  const g=city.g
  trails.forEach((p,i)=>mossTrack(g,p,i))
  alcove(city)
  bambooChime(g)
  // A small marker set into the verge, with no wall across the fork.
  const post=g.at(23.79,.1,130.073,-1.85)
  post.bevel(0,-.028,0,.601,.232,.631,0x74867b,K.ashlar,.047)
  post.post(0,.197,0,.121,2.083,cedar,8,K.wood,.093)
  post.bevel(0,.664,.123,.456,1.529,.117,0x70452e,K.lacquer,.024)
  post.sign(0,.728,.188,.394,1.407,'竹林私语',0xf6ce85,0x244c46,'vertical')
  post.bevel(0,2.207,0,.679,.11,.571,jade,K.lacquer,.022)
  post.post(0,2.316,0,.147,.145,honey,8,K.bronze,.066)
  post.disc(0,0,0,.202,2.279,'prop','wood').camera=false
  for(const [x,z]of [[26.07,129.69],[29.01,133.51],[31.52,132.12],[8.99,135.86],[12.36,136.52],[8.45,142.31]]){
    const f=g.at(x,.1,z)
    f.post(0,0,0,.153,.421,0x4f604e,9,K.bark,.122)
    f.post(0,.41,0,.136,.244,0xffdb94,9,K.lamp)
    f.post(0,.647,0,.189,.088,jade,9,K.lacquer,.102)
    f.post(0,.727,0,.055,.065,honey,9,K.bronze,.039)
    for(let i=0;i<5;i++)f.detail(1).post(.134*cos(i*TAU/5),.409,.134*sin(i*TAU/5),.012,.248,cedar,5,K.wood)
    f.disc(0,0,0,.146,.732,'prop','wood').camera=false
    city.lamp(f,0,.549,0,.51)
  }
  city.effect('leaves',[10.68,5.17,137.92],4.5,12)
  city.frame('侧径听风',[7.85,1.674,134.22],[8.06,1.44,138.39],58)
}
