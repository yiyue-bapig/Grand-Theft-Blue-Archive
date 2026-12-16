import {Build,K} from '../geometry'
import {lite,compact} from '../build-mode'
import {PI,TAU,cos,sin,min,tint,type Pt} from '../math'
import {sides} from '../craft'
import {turnProfile,sweep} from './marketCarving'
import type {Trade} from './marketRooms'

const bamboo=0xd59552,edge=0x8a4725,walnut=0x502724,gold=0xe7b660,paper=0xffdfa0,iron=0x2a393c
const pieces=compact?5:lite?6:9
function bail(g:Build,r:number,h:number,z:number,width:number,col:number){
  const n=lite?5:9
  const path=Array.from({length:n+1},(_,i):Pt=>[r*cos(PI*i/n),h*sin(PI*i/n),z])
  sweep(g,path,width,width,col,K.bamboo,lite?3:6)
}

// Storage rolls, paper parcels with ribbon folded under the lid and
// flared willow hampers. Only exposed edges need separate binding.
function parcel(g:Build,w:number,col:number){
  g.box(0,0,0,w,.236,.404,col,K.cloth)
  g.box(0,.223,0,w+.026,.047,.422,tint(col,1.14),K.lacquer)
  g.quad([-.031,0,.215],[.031,0,.215],[.031,.271,.215],[-.031,.271,.215],paper,K.silk)
  g.flat(0,.274,0,.062,.424,paper,K.silk)
  if(!lite){
    g.detail(2).box(w*.22,.049,.213,w*.22,.135,.015,0xffebb7,K.cloth)
    g.detail(3).post(0,.275,0,.052,.016,0xbe4132,7,K.lacquer)
  }
}
function hamper(g:Build,glaze:number){
  turnProfile(g,1,[[0,.214,edge,K.wood],[.046,.227,bamboo,K.bamboo],[.354,.285,edge,K.wood],
    [.413,.291,glaze,K.bamboo],[.439,.254,0x693a22,K.wood],[.386,0,walnut]],pieces)
  if(!lite){
    const d=g.detail(2)
    for(let i=-3;i<=3;i++){
      const a=i*.396
      d.beam([.219*sin(a),.043,.219*cos(a)],[.288*sin(a),.36,.288*cos(a)],.029,.019,0xf8c374,K.bamboo)
    }
  }
  bail(g.at(0,.403,0),.254,.31,0,.024,edge)
}
function bottle(g:Build,h:number,glaze:number){
  turnProfile(g,1,[[0,.104,glaze],[h*.612,.112,glaze],[h*.754,.061,glaze],
    [h*.903,.061,gold,K.lacquer],[h,.068,gold],[h,0,glaze]],pieces)
  if(!compact)g.detail(2).quad([-.051,h*.17,.116],[.051,h*.17,.116],[.051,h*.492,.116],[-.051,h*.492,.116],paper,K.silk)
}
function steamer(g:Build,count:number,lid:boolean){
  const h=.18*count
  g.post(0,0,0,.296,h,0xdfa75f,pieces,K.bamboo)
  for(let j=0;j<count;j++)g.tube([0,j*.18+.008,0],[0,j*.18+.042,0],.307,.307,edge,pieces,K.wood,false)
  if(!lite){
    g.detail(2).box(.059,.037,.297,.058,h-.042,.043,0xe4c192,K.bamboo)
    for(let j=0;j<count;j++)g.detail(3).box(.06,j*.18+.106,.324,.027,.024,.01,walnut)
  }
  if(lid){
    g.post(0,h,0,.316,.107,0xb77744,pieces,K.bamboo,.248)
    bail(g.at(0,h+.094,0),.095,.081,0,.024,walnut)
  }else for(const s of sides)g.oval(.121*s,h+.056,0,.117,.103,.107,0xffe6b9,K.opaque,6,3)
}
function kettle(g:Build,c:number){
  turnProfile(g,1,[[0,.141,iron],[.058,.213,c],[.208,.287,c],[.342,.265,c],[.468,.167,gold,K.bronze],
    [.502,.184,c],[.541,.062,edge,K.bronze],[.617,.049,gold,K.bronze],[.626,0,c]],lite?7:12)
  sweep(g,[[.207,.183,0],[.344,.23,0],[.469,.428,0],[.565,.459,0]],.096,.043,c,K.enamel,pieces)
  bail(g.at(0,.368,0),.219,.417,0,.036,walnut)
  if(!lite)for(const j of sides)g.detail(2).post(.22*j,.343,0,.052,.08,gold,8,K.bronze)
}
function smallCup(g:Build,c:number){
  turnProfile(g,1,[[0,.063,c],[.05,.075,c],[.151,.119,gold],[.171,.114,c],[.142,0,c]],pieces)
}

// The scale hangs from the lintel. Both pans and the counterweight are
// mounted on the inclined beam, so even a street-level view shows its tilt.
function balance(g:Build,a:number,h:number){
  const y=h*.68
  g.rod([0,h,0],[0,y-.049,0],.031,iron,K.bronze)
  g.beam([-.78*a,y+.113,0],[.78*a,y-.113,0],.071,.093,walnut,K.wood)
  g.tube([0,y,-.082],[0,y,.083],.091,.091,gold,pieces,K.bronze)
  for(const j of sides){
    const x=.69*a*j,b=y-.1*j-.675
    for(let i=0;i<3;i++){
      const r=i*TAU/3+.44
      g.rod([x,y-.1*j,0],[x+.235*sin(r),b,.235*cos(r)],.011,edge,K.bronze,4)
    }
    g.post(x,b-.102,0,.116,.11,gold,pieces,K.bronze,.254)
    if(j>0)g.post(x,b+.01,0,.108,.173,iron,pieces,K.bronze,.067)
    else g.oval(x,b+.023,0,.189,.066,.174,0x647440,K.opaque,7,3)
  }
}
function gong(g:Build,a:number,h:number){
  const q=g.at(0,h*.355,0)
  g.box(0,h*.776,0,2*a,.11,.157,walnut,K.wood)
  g.rod([0,h*.775,0],[0,h*.355+.54,0],.056,gold,K.bronze)
  bail(q.at(0,.605,0),.119,.135,0,.041,0xa2703d)
  const bronze=0x927649
  turnProfile(q,1,[[0,.304,bronze,K.bronze],[.065,.312,gold,K.bronze],[.104,.271,bronze,K.bronze],
    [.462,.207,gold,K.bronze],[.502,.193,bronze,K.bronze],[.606,.126,bronze,K.bronze],[.635,0,bronze]],lite?7:13)
  q.post(0,-.361,0,.02,.383,edge,5,K.silk)
  q.box(0,-.548,0,.131,.237,.031,0xba422c,K.silk)
  if(!lite)for(const s of sides)q.detail(2).tube([s*.112,.294,.193],[s*.118,.294,.243],.057,.043,gold,7,K.bronze)
}

function pastry(g:Build,a:number){
  // Staggered racks rise from the two permanent stiles.
  for(const j of sides)g.box(j*a*.689,0,-.154,.089,1.01,.092,walnut,K.wood)
  for(let j=0;j<3;j++){
    const f=g.at(0,.038+j*.351,0)
    f.box(0,0,0,a*1.448,.051,.482,bamboo,K.wood)
    f.box(0,.037,.235,a*1.462,.064,.038,edge,K.wood)
    for(let i=-1;i<=1;i++){
      const x=i*a*.407
      f.post(x,.051,0,.137,.123,j%2?0xe79c45:0xf7bd63,pieces,K.opaque,.15)
      if(!lite)f.detail(2).post(x,.173,0,.092,.022,0xae5a28,6,K.opaque,.074)
    }
  }
}
function dough(g:Build,a:number,h:number){
  g.rod([-a,h*.69,0],[a,h*.69,0],.037,edge,K.bamboo)
  for(let i=0;i<5;i++){
    const x=.322*a*(i-2),y=h*.69,end=y-.526-.202*cos(i*3)
    const r=.117*a
    const point=(u:number,v:number):Pt=>[x+r*u+.041*sin(PI*v),y+(end-y)*v,.013+v*(.028+.046*cos(i*3+u+v*2))]
    for(let j=0;j<3;j++)g.quad(point(-1,j/3),point(-1,(j+1)/3),point(1,(j+1)/3),point(1,j/3),0xf5d7a0,K.cloth)
  }
  g.box(0,0,0,a*1.539,.13,.479,0xb87846,K.wood)
  g.tube([-.54*a,.217,.069],[.54*a,.217,.069],.087,.087,bamboo,pieces,K.bamboo)
  g.rod([-.739*a,.217,.069],[.739*a,.217,.069],.039,edge,K.wood)
}
function skewer(g:Build,a:number,accent:number){
  const t=g.at(0,.32,0)
  g.post(0,0,0,.22,.377,accent,pieces,K.lacquer,.283)
  g.post(0,.311,0,.29,.063,gold,pieces,K.bronze)
  for(let i=-2;i<=2;i++){
    const x=i*a*.272,y=.984-.121*Math.abs(i)
    t.rod([.061*i,0,0],[x,y,0],.013,bamboo,K.bamboo,4)
    for(let j=0;j<3;j++){
      const f=.44+j*.212
      t.oval(x*f+i*.061*(1-f),y*f,0,.085,.094,.086,i%2?0xfbb14c:0xc63734,K.lacquer,lite?4:7,3)
    }
  }
}
function cellaret(g:Build,a:number,c:number){
  const w=min(a*1.342,1.971)
  g.box(0,0,-.247,w,1.423,.094,iron,K.panel)
  for(const s of sides)g.box(s*(w/2-.07),0,0,.14,1.411,.513,c,K.enamel)
  g.box(0,1.377,0,w,.196,.52,c,K.lacquer)
  g.box(0,1.41,.27,w*.791,.096,.029,0xcefff6,K.lamp)
  for(let j=0;j<2;j++){
    const f=g.at(0,j*.638+.058,0)
    f.box(0,0,0,w-.214,.068,.463,0x7393a2,K.enamel)
    const n=lite?3:5
    for(let i=0;i<n;i++)bottle(f.at(((i+.5)/n-.5)*(w-.272),.068,0),.393+(i%2)*.09,[0x50ab9c,0xee9740,0xdb5853][(i+j)%3])
  }
}
function jars(g:Build,a:number,accent:number){
  for(let i=-1;i<=1;i++){
    const jar=g.at(i*a*.494,0,0),h=i?.74:.959
    turnProfile(jar,h,[[0,.154,accent],[.174,.228,accent],[.469,.262,accent],
      [.582,.169,paper],[.731,.163,accent],[.77,.181,accent],[.78,0,paper]],pieces)
    jar.post(0,.69*h,0,.232*h,.146*h,i?0x813e41:0xe09d42,pieces,K.cloth,.151*h)
    jar.post(0,.749*h,0,.206*h,.042*h,gold,pieces,K.bamboo)
  }
}
function poles(g:Build,a:number,h:number){
  for(let i=0;i<7;i++){
    const x=a*(.211+.059*i),r=.041+.021*(i%3)
    g.rod([x,0,0],[x+.211*cos(i*2.2),h*(.59+.174*sin(i*1.414)),.126*sin(i)],r,i%2?0x7a914a:0xd7ae65,K.bamboo,5)
  }
  for(const y of [.172,.684])g.post(a*.388,y,0,.289,.059,edge,pieces,K.bamboo)
  hamper(g.at(-a*.388,0,0),0xcd713a)
}
function orchard(g:Build,a:number){
  const w=min(1.45,a*1.35)
  for(const j of sides)g.box(j*w*.46,0,0,.073,.349,.504,bamboo,K.wood)
  for(let i=0;i<2;i++)g.box(0,.023+i*.137,.228,w,.115,.064,0xc08043,K.wood)
  g.box(0,.209,0,w*.977,.038,.491,walnut,K.wood)
  for(let row=0;row<3;row++){
    const n=5-row
    for(let i=0;i<n;i++){
      const x=(i+.5-n/2)*w*.179
      g.oval(x,.32+row*.173,.08*cos(row*3+i),.123,.118,.14,
        [0xe9602b,0xec9c2d,0x9db43c][(i+row*2)%3],K.opaque,lite?5:8,lite?3:4)
    }
  }
}
function teaSeat(g:Build,a:number,c:number){
  g.box(0,.277,0,a*1.427,.1,.581,0x91382c,K.lacquer)
  for(const s of sides){
    g.box(s*a*.55,0,0,.117,.284,.343,walnut,K.wood)
    smallCup(g.at(s*a*.408,.378,.072),c)
  }
  g.box(0,.377,0,.54,.056,.511,bamboo,K.wood)
  for(let i=-2;i<=2;i++){
    g.flat(i*.092,.434,0,.009,.44,edge)
    g.flat(0,.435,i*.092,.44,.009,edge)
    g.post(i*.092,.438,.092*(i%2),.041,.027,i%2?paper:iron,5,K.enamel)
  }
}
export function showpiece(g:Build,a:number,h:number,id:Trade,c:number,accent:number){
  switch(id){
    case 'reed':poles(g,a,h);break
    case 'bell':gong(g,a,h);break
    case 'mart':cellaret(g,a,c);break
    case 'salon':teaSeat(g,a,c);break
    case 'osmanthus':jars(g,a,accent);break
    case 'cakes':pastry(g,a);break
    case 'scale':balance(g,a,h);break
    case 'dough':dough(g,a,h);break
    case 'buns':
      steamer(g.at(-a*.35,0,0),4,true);steamer(g.at(a*.35,0,0),2,false);break
    case 'kettle':
      kettle(g.at(-a*.26,0,0),c)
      for(const s of sides)smallCup(g.at(a*(.49+.118*s),0,.062),accent)
      break
    case 'fruit':orchard(g,a);break
    case 'sweets':skewer(g,a,c)
  }
}

export function stock(g:Build,a:number,h:number,id:Trade,c:number,accent:number,face:number){
  const y=min(h*.412,.822),sign=face===3?-1:1
  g.box(0,y-.071,-.031,2*a-.07,.071,.524,walnut,K.wood)
  g.box(0,y-.051,.236,a*1.92,.053,.044,accent,K.lacquer)
  const top=g.at(0,y,0)
  if(id==='mart'||id==='sweets'||id==='osmanthus'||id==='salon'){
    for(const s of sides)bottle(top.at(s*a*.268,0,0),s>0?.434:.582,s>0?c:accent)
  }else if(id==='reed'||id==='fruit')hamper(top,accent)
  else if(id==='buns'||id==='dough')steamer(top,2,true)
  else parcel(top.at(-a*.217*sign,0,0),a*.759,c)
  const x=sign*a*.416
  parcel(g.at(x,0,0),a*.712,accent)
  if(!compact)parcel(g.detail(2).at(x+.029,.272,0,.092),a*.526,c)
  if(!lite){
    parcel(g.detail(2).at(-x,0,.001,-.084),a*.654,c)
    for(const s of sides)g.detail(2).beam([s*a*.849,y-.33,-.293],[s*a*.849,y-.071,.157],.049,.063,walnut,K.wood)
  }
}
