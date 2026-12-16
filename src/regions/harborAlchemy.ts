import type {City} from '../city'
import {Build,K} from '../geometry'
import {sides} from '../craft'
import {PI,TAU,cos,sin,tint,random,type Pt} from '../math'
import {spin,sweep,roundel} from './harborForms'
import {tea,table} from './harborTools'

const brass=0xe0ab57,aged=0x915931,oxidized=0x39645d,patina=0x277369
const cloth=0xa73525,ink=0x393640,paper=0xffe8b9
const colours=[0x9edfc7,0x6bb8bf,0xe09059,0x948ac0]

// Double-bellied glazed gourds. The saddle between lobes holds a braided
// red knot. Hanging pieces use the collar and cord rather than a flat decal.
export function gourd(g:Build,h:number,col:number,full=true){
  const d=g.detail(2),s=g.detail(3)
  spin(g,[[0,0],[.14,0,aged],[.174,.018],[.184,.043],[.176,.061],[.226,.12],
    [.254,.207],[.258,.284],[.243,.361],[.207,.411],[.135,.474],[.108,.514],
    [.109,.539],[.143,.577],[.18,.638],[.185,.704],[.165,.781],[.133,.813],
    [.084,.859],[.06,.883],[.059,.924],[.079,.934],[.078,.959],[.041,.962],[0,.964]],
    col,K.enamel,full?18:11,h)
  spin(d,[[.063,.937],[.08,.944],[.081,.968],[.047,.971],[.046,.995,aged],[0,1,aged]],
    brass,K.bronze,10,h)
  d.post(0,.504*h,0,.119*h,.039*h,cloth,12,K.cloth)
  d.post(0,.54*h,0,.116*h,.013*h,brass,12,K.gold)
  if(!full)return
  for(const k of sides){
    const p=(t:number):Pt=>[(.02+.124*sin(t*PI))*k*h,(.523+.046*sin(t*TAU))*h,(.125+.013*sin(t*PI))*h]
    sweep(s,p,9,h*.0095,cloth,K.cloth,5)
    sweep(s,t=>[h*k*(.018+.051*t+.013*sin(t*TAU)),h*(.512-.334*t),h*(.123+.144*sin(2.328*t))],9,h*.009,cloth,K.cloth,5)
    s.post(.068*k*h,.135*h,.228*h,.022*h,.058*h,cloth,8,K.cloth,.013*h)
    s.post(.068*k*h,.187*h,.228*h,.015*h,.021*h,brass,7,K.gold)
  }
  for(let j=0;j<8;j++){
    const q=s.at(0,0,0,j*PI*.25)
    q.quad([0,.132*h,.236*h],[-.039*h,.248*h,.258*h],[0,.307*h,.264*h],[.039*h,.248*h,.258*h],brass,K.gold)
  }
}

// A drawn-out mineral specimen. Each angled face has its own highlight
// and the cut terminates in a genuine apex instead of a degenerate ring.
function prism(f:Build,r:number,h:number,sway:number,col:number,mode=0){
  const p=(a:number,y:number):Pt=>[(sway*y*y+cos(a))*r,h*y,sin(a)*r]
  for(let i=0;i<6;i++){
    const a=i*PI/3,b=(i+1)*PI/3,k=mode?K.spark:K.enamel
    const hue=tint(col,.74+i*.061),tip=tint(col,1.34)
    f.quad(p(a,0),p(b,0),p(b,.71),p(a,.71),hue,k,undefined,undefined,
      [tint(hue,.53),tint(hue,.72),hue,tint(hue,1.22)])
    f.tri(p(a,.71),p(b,.71),[(sway+.12)*r,h,0],hue,k,undefined,undefined,[hue,tint(hue,1.23),tip])
  }
}
export function specimen(g:Build,index:number){
  const f=g.detail(2),d=f.detail(3)
  const col=colours[index%4]
  spin(f,[[.134,0],[.183,.017],[.177,.037],[.165,.041],[.155,.066],[.17,.075],
    [.17,.103],[.137,.105],[.132,.081],[0,.081]],oxidized,K.bronze,16)
  d.post(0,.036,0,.174,.01,brass,18,K.gold)
  for(let j=0;j<6;j++){
    const a=j*TAU/6+.16
    d.oval(.165*cos(a),.08,.165*sin(a),.012,.012,.012,brass,K.gold,6,3)
  }
  prism(f.at(0,.078,0),.062,.327,.62,col)
  for(let j=0;j<5;j++){
    const p=f.at(0,.079,0,j*TAU/5)
    prism(p.at(.071,0,0),.032,.172+.076*cos(j*6.371+index),1.951,colours[(index+(j%2))%4])
  }
  // A pair of fine copper hoops protects the sample without hiding its facets.
  for(const sign of sides)sweep(d,t=>[.144*cos(PI*t),.082+.373*sin(PI*t),sign*.065*sin(PI*t)],15,.007,brass,K.gold,5)
  d.oval(0,.454,0,.027,.03,.027,aged,K.bronze,8,4)
}

function vial(g:Build,h:number,color:number,tag:boolean){
  const f=g.detail(2),d=g.detail(3)
  spin(f,[[0,0],[.181,0],[.206,.043],[.206,.491],[.197,.587],[.11,.684],
    [.083,.714],[.083,.818],[.116,.847],[.116,.905],[.076,.922],[0,.922]],
    color,K.enamel,10,h)
  d.post(0,.887*h,0,.087*h,.113*h,aged,8,K.wood,.097*h)
  d.post(0,.789*h,0,.096*h,.037*h,brass,10,K.gold)
  if(tag){
    d.quad([-.112*h,.164*h,.213*h],[.103*h,.178*h,.213*h],[.091*h,.501*h,.213*h],[-.117*h,.462*h,.213*h],paper,K.cloth)
    for(let j=0;j<3;j++)d.box(0,(.24+j*.069)*h,.218*h,(j===2?.092:.149)*h,.009*h,.001,ink)
    d.box(.066*h,.404*h,.218*h,.041*h,.053*h,.002,cloth)
  }
}
function frond(g:Build,h:number,seed:number){
  const rng=random(seed)
  const leaf=(p:Build,size:number,tilt:number,col:number)=>{
    const at=(t:number,w:number):Pt=>[size*(.052*t+.136*w*sin(t*PI)),size*(tilt*t-.086*w*w),size*(.62*t+.062*sin(t*PI))]
    for(const s of sides){
      p.tri(at(0,0),at(.348,s),at(.348,0),col,K.cloth)
      p.quad(at(.348,0),at(.348,s),at(.712,s*.694),at(.712,0),col,K.cloth)
      p.tri(at(.712,0),at(.712,s*.694),at(1,0),col,K.cloth)
    }
  }
  for(let i=0;i<5;i++){
    const f=g.at(0,0,0,i*2.398),dy=h*(.76+.23*rng()),b=h*(.122+.144*rng())
    const p=(t:number):Pt=>[0,-dy*t,b*(.032+t*t)]
    sweep(f,p,4,.009,0x7e6236,K.wood,4)
    for(let j=0;j<4;j++){
      const a=.318+j*.157
      const cluster=f.at(...p(a),(j%2?1:-1)*.94)
      leaf(cluster,h*(.31-.024*j),-.79,0x87924c+(seed%4)*0x080911)
    }
    for(let j=0;j<3;j++){
      const [x,y,z]=p(.88+j*.059),r=h*.038
      f.oval(x+(j-1)*.032,y,z,r,r*1.411,r,seed%2?0xc18c45:0xb3422f,K.cloth,5,3)
    }
  }
  g.post(0,-h*.196,0,h*.046,h*.065,cloth,8,K.cloth)
}
function ledger(f:Build){
  const g=f.detail(2),d=f.detail(3)
  g.bevel(0,0,0,.426,.055,.343,tea.jade,K.cloth,.009)
  for(const sign of sides){
    const q=(t:number,z:number):Pt=>[.195*sign*t,.065+.022*sin(t*PI),z]
    for(let i=0;i<6;i++)d.quad(q(i/6,-.156),q((i+1)/6,-.156),q((i+1)/6,.156),q(i/6,.156),paper,K.cloth)
    for(let i=0;i<5;i++)for(let j=0;j<7;j++){
      const t=.156+i*.172,a=-.139+j*.037
      if(i+j===0||i+j===9)continue
      const p=(u:number,z:number):Pt=>[.195*sign*u,q(u,z)[1]+.002,z]
      d.quad(p(t,a),p(t+.037,a),p(t+.037,a+.022),p(t,a+.022),i===3&&j===4?cloth:ink)
    }
  }
  d.box(.108,.065,.154,.013,.003,.095,cloth,K.cloth)
  d.tube([.24,.027,.147],[.295,.024,-.121],.008,.011,tea.amber,7,K.wood)
  d.tube([.295,.024,-.121],[.301,.013,-.153],.011,.001,ink,7,K.cloth)
}

// Short rows of hand-labelled bottles and a partially unrolled notebook
// turn the old reading tables into individual observation benches.
export function bench(city:City,g:Build,x:number,z:number,variant:number,round=true){
  table(city,g,x,z,round?PI*.5:0,round,round?4:2,variant%2?0x997653:0x92674b,f=>{
    const top=f.detail(1),d=f.detail(2)
    top.bevel(0,.002,0,1.205,.017,.674,variant%2?0x375854:0x514645,K.cloth,.005)
    if(variant%3===0)gourd(d.at(-.315,.019,0),.694,0xe2a441)
    else specimen(f.at(-.296,.019,.008),variant%4)
    ledger(f.at(.18,.019,.094,.07))
    for(let i=0;i<3;i++)vial(f.at(.07+.134*i,.021,-.191),.202+.063*((variant+i)%2),colours[(variant+i)%4],i!==1)
  })
}

// A bank of drawer boxes. The few open drawers have their own base, dividers,
// and loose leaf clusters, all inside the volume occupied by the old shelf.
export function apothecary(g:Build){
  const w=6.72,h=2.892,f=g.detail(1),d=g.detail(2),s=g.detail(3)
  f.collider(0,0,0,w,h,.47,'prop','wood')
  f.bevel(0,0,-.012,w,.251,.532,tea.walnut,K.wood,.029)
  f.box(0,.238,-.148,w-.111,2.537,.151,ink,K.wood)
  f.bevel(0,h-.127,0,w+.144,.127,.603,tea.lacquer,K.wood,.033)
  f.box(0,h-.081,.305,w+.116,.021,.012,brass,K.gold)
  for(let i=-6;i<=6;i++){
    f.box(.536*i,.234,.087,.031,2.563,.37,tea.walnut,K.wood)
  }
  for(let j=0;j<8;j++){
    const y=.253+j*.312
    f.box(0,y,.103,w,.029,.314,tea.walnut,K.wood)
    for(let i=0;i<12;i++){
      const open=(j===4&&i===2)||(j===6&&i===8)||(j===3&&i===10)
      const x=(i-5.5)*.536,dx=open?.235:((i*13+j*7)%9)*.0011
      const v=d.at(x,y+.036,.191+dx)
      const hue=[0x754435,0x844931,0x97593c,0x8e563c][(i+3*j+j%3)%4]
      v.bevel(0,0,0,.495,.267,.114,hue,K.wood,.012)
      const label=s.at(x,y+.212,.254+dx)
      label.box(0,-.038,0,.208,.076,.017,aged,K.bronze)
      label.box(0,-.028,.012,.184,.056,.009,paper,K.cloth)
      for(let k=-2;k<=2;k++)label.box(k*.029,-.014,.018,.011,.026+.006*((k+i)%2),.003,k===2?cloth:ink)
      const pull=s.at(x,y+.124,.294+dx)
      pull.tube([0,.021,-.049],[0,.021,.007],.032,.014,brass,7,K.gold)
      roundel(pull.at(0,-.017,.008),.039,.007,brass,K.bronze,9)
      if(open){
        const tray=d.at(x,y+.019,.261)
        tray.box(0,.019,0,.475,.036,.337,tea.cedar,K.wood)
        for(const k of sides)tray.box(.216*k,.054,0,.031,.136,.327,tea.cedar,K.wood)
        for(let n=0;n<21;n++){
          const z=.134*cos(n*3.015),u=.169*sin(n*2.399)
          tray.oval(u,.165+.029*cos(n*7.7),z,.031,.016,.047,(n%2?0xc39745:0x919545),K.cloth,5,3)
        }
      }
    }
  }
  for(const k of sides){
    const a=d.at(k*3.274,0,0)
    a.bevel(0,.087,0,.163,2.739,.556,tea.lacquer,K.lacquer,.023)
    for(const y of [.211,2.671])a.box(0,y,0,.185,.067,.574,brass,K.bronze)
  }
  for(let j=-5;j<=5;j++){
    if(Math.abs(j)<=2)continue
    const o=d.at(j*.544,2.892,0)
    if(j%2===0)gourd(o,.731,0xcc913e,false)
    else vial(o,.555,j>0?0x478978:0x76544c,true)
  }
}

// Two uneven scales, three wires per pan, an enamel plumb bob and a pointer.
function balance(g:Build){
  const d=g.detail(3)
  spin(g,[[0,0],[.184,0],[.212,.032],[.199,.073],[.111,.116],[.054,.13],[.047,.214],
    [.024,.241],[.025,.633],[.057,.69],[.052,.78],[.084,.827],[.037,.858],[0,.86]],aged,K.bronze,14)
  g.post(0,.283,0,.029,.342,brass,10,K.gold)
  g.tube([0,.698,.03],[0,.698,.123],.057,.072,brass,10,K.gold)
  roundel(d.at(0,.698,.133),.151,.008,brass,K.gold,19)
  g.rod([-.539,.655,.089],[.539,.741,.089],.019,brass,K.bronze,7)
  for(const side of sides){
    const x=.443*side,y=.698+.035*side,a=g.at(x,y,.089)
    a.oval(0,0,0,.036,.038,.036,oxidized,K.bronze)
    for(let j=0;j<3;j++)d.rod([0,-.02,0],[.151*sin(j*TAU/3),-.401,.151*cos(j*TAU/3)],.004,brass,K.gold,4)
    spin(a,[[0,-.454],[.11,-.436],[.162,-.408],[.171,-.395],[.157,-.391],[.122,-.412],[0,-.421]],brass,K.bronze,13)
    if(side<0)prism(a.at(0,-.423,0),.069,.155,.4,0x92dbc6)
    else a.oval(0,-.385,0,.053,.045,.053,tea.jade,K.enamel)
  }
  d.rod([0,.682,.136],[-.043,.505,.134],.006,cloth,K.lacquer,5)
  g.oval(-.043,.491,.134,.028,.047,.028,patina,K.enamel)
}

export function counterObjects(city:City,f:Build){
  const g=f.detail(1),d=f.detail(2)
  g.bevel(0,1.068,.212,4.955,.026,.912,0x43382f,K.cloth,.011)
  balance(g.at(-.234,1.094,.14))
  gourd(g.at(-1.895,1.094,.124),.893,0xdd9645)
  gourd(g.at(-1.482,1.094,.319),.631,0x50937a)
  specimen(d.at(.839,1.094,.363),1)
  const notes=f.at(1.712,1.094,.319,-.16)
  ledger(notes)
  for(let j=0;j<7;j++)vial(f.at(.632+j*.264,1.094,-.068),.386+.102*cos(j*3.274),colours[j%4],true)
  for(const k of sides){
    const line=g.at(k*2.559,3.757,-1.207)
    line.rod([-.638,0,0],[.638,0,0],.022,aged,K.wood,7)
    for(const i of sides)line.rod([.488*i,0,0],[.488*i,.673,0],.011,brass,K.bronze,5)
    for(let j=-1;j<=1;j++)frond(d.at(k*2.559+j*.367,3.752,-1.207),.692+.131*j,(k+2)*2+j+1)
  }
  // The plume comes from a cracked specimen, not the weighing pans.
  city.effect('steam',f.p(.852,1.556,.362),.247,6)
}
