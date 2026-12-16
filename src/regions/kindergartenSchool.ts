import type { City } from '../city'
import { Build, K } from '../geometry'
import { sides } from '../craft'
import { PI, TAU, cos, sin, type Pt, type XZ } from '../math'
import { P, flower, plum, nameBoard } from './kindergartenArt'
import { bend, path, skin } from './kindergartenForm'

const cedar=0x854f3b, walnut=0x633945, gilt=0xe5ad61, paper=0xfff3d8, green=0x225e61

// A public notice case in the centre bay of the administration wing. A plum
// seal on the minutes is specific to the garden, including the mail slot.
export function officeWindow(g:Build){
  const f=g.detail(1),d=g.detail(2)
  nameBoard(g.at(0,4.37,.274),'园务处',3.811,.919)
  for(const s of sides)f.box(1.204*s,4.055,.081,.146,.639,.296,walnut,K.wood)
  g.bevel(0,.273,.095,3.24,3.198,.186,walnut,K.wood,.047)
  f.bevel(0,1.229,.204,3.035,2.112,.118,P.beech,K.wood,.038)
  f.box(0,1.337,.257,2.846,1.881,.049,green,K.lacquer)
  const notice=f.at(0,1.539,.293)
  notice.bevel(0,0,0,2.153,1.488,.041,paper,K.plain,.01)
  notice.sign(0,1.015,.031,1.047,.353,'园务公示',P.wine,paper,'plate')
  notice.sign(0,.637,.032,2.026,.258,'课程与园务由本园议定',P.ink,paper,'plate')
  d.box(0,2.476,.323,1.94,.012,.009,P.rose)
  for(const s of sides){
    d.box(.977*s,1.642,.323,.011,1.29,.01,0xd39b56)
    for(const y of [1.662,2.916]){
      d.tube([.953*s,y,.316],[.953*s,y,.363],.043,.035,gilt,8,K.gold)
    }
    f.bevel(1.523*s,1.063,.286,.123,2.421,.235,P.timber,K.wood,.023)
    f.bevel(1.508*s,.334,.221,.167,.684,.201,P.beech,K.wood,.021)
    for(let i=0;i<3;i++){
      const form=d.at(1.24*s,1.557+i*.486,.309)
      form.box(0,.002,0,.235,.362,.017,i===1?P.lemon:P.snow)
      form.box(0,.28,.012,.181,.043,.008,i===1?P.wine:P.teal)
      form.oval(0,.342,.022,.027,.027,.016,gilt,K.gold,6,3)
      for(let j=0;j<3;j++)form.box(-.018*(j%2),.074+j*.061,.013,.181-.034*(j%2),.011,.006,P.metal)
    }
  }
  for(let j=0;j<3;j++)d.box(-.351-.108*(j%2),1.781+j*.086,.324,1.073-.216*(j%2),.012,.007,0x897f77)
  const seal=d.at(.675,1.897,.321)
  seal.tube([0,0,0],[0,0,.018],.195,.192,P.wine,22,K.lacquer)
  seal.tube([0,0,.017],[0,0,.024],.171,.168,P.coral,22,K.enamel)
  flower(seal,0,0,.032,.149,P.snow,P.lemon)
  // Hood, brass edging, and a letter box with a sloped return and key plate.
  f.beam([0,3.706,.02],[0,3.49,.823],3.623,.117,green,K.enamel)
  f.bevel(0,3.414,.815,3.639,.103,.079,gilt,K.gold,.031)
  f.box(0,3.386,.538,2.278,.041,.096,P.butter,K.lamp)
  f.bevel(0,1.071,.269,3.394,.134,.579,P.beech,K.wood,.036)
  f.bevel(0,.345,.232,1.464,.653,.378,green,K.enamel,.039)
  f.bevel(0,.715,.434,.948,.122,.037,P.ink,K.panel,.014)
  d.beam([0,.883,.427],[0,.791,.537],1.057,.036,gilt,K.gold)
  d.tube([0,.528,.423],[0,.528,.468],.065,.059,gilt,12,K.gold)
  d.box(0,.49,.471,.019,.053,.01,P.ink)
  for(const s of sides){
    d.rod([1.527*s,3.099,.367],[1.527*s,3.485,.745],.026,gilt,K.gold)
    d.box(s*.571,.409,.427,.028,.524,.018,gilt,K.gold)
    flower(d,s*.571,.6,.453,.109,P.snow,P.lemon)
  }
  g.collider(0,.21,.279,3.34,1.013,.512,'prop','wood').camera=false
}

// A stitched atlas with a curved gutter, turned corners and visible leaves.
// Follow each page's actual curvature for all the ink and the illustration.
function book(g:Build){
  const f=g.detail(3)
  g.bevel(0,0,0,.663,.023,.429,green,K.lacquer,.009)
  g.rod([0,.017,-.215],[0,.017,.214],.023,walnut,K.wood,9)
  for(const s of sides){
    const page=(t:number,v:number,h=0):Pt=>[
      s*(.006+.304*t),.05+.037*sin(PI*t*.984)+.008*t+.023*(.5-v)+h,
      .393*(v-.5)+.01*sin(PI*t)
    ]
    const rows=Array.from({length:13},(_,i)=>[page(i/12,0),page(i/12,.5),page(i/12,1)])
    skin(g,rows,paper,K.plain)
    for(let i=0;i<12;i++){
      const a=i/12,b=(i+1)/12
      for(const v of [0,1]){
        const p=page(a,v),q=page(b,v)
        g.quad(p,q,[q[0],.021,q[2]],[p[0],.021,p[2]],0xe8cea7)
        for(const h of [-.007,-.012])f.rod(page(a,v,h),page(b,v,h),.0011,0xae8365,K.plain,4)
      }
    }
    const p=page(1,0),q=page(1,1)
    g.quad(p,q,[q[0],.021,q[2]],[p[0],.021,p[2]],0xe0c19b)
    const stroke=(u:number,v:number,x:number,y:number,col:number,r=.002)=>{
      const count=1+Math.ceil(Math.abs(x-u)*11)
      const pts=path(count,t=>page(u+t*(x-u),v+t*(y-v),.002))
      for(let i=0;i<count;i++)f.rod(pts[i],pts[i+1],r,col,K.plain,4)
    }
    stroke(.113,.171,.88,.171,0xd88460)
    stroke(.171,.122,.596,.122,P.wine,.008)
    if(s<0){
      for(let i=0;i<7;i++)for(let j=0;j<3;j++){
        if(i===6&&j>0)break
        const u=.14+.254*j+.063*(i===0&&j===2?1:0)
        stroke(u,.251+i*.086,u+.2,.251+i*.086,P.ink,.003)
      }
    }else{
      // A botanical sketch of the same five petals as the specimen beside the board.
      for(let i=0;i<5;i++){
        const a=i*TAU/5
        const pt=(t:number):XZ=>{
          const u=.113*sin(t),v=.162+.139*cos(t)
          return [.491+u*cos(a)+v*sin(a),.499+.741*(u*sin(a)-v*cos(a))]
        }
        for(let j=0;j<12;j++)stroke(...pt(j*TAU/12),...pt((j+1)*TAU/12),P.rose,.003)
      }
      stroke(.251,.808,.765,.808,P.teal,.005)
    }
    for(const u of [.089,.921])g.oval(.317*s,.022,(u-.5)*.463,.011,.006,.011,gilt,K.gold,6,3)
  }
  bend(f,[[.004,.051,.078],[.004,.043,.181],[.004,.021,.218],[.008,.005,.232],[.042,.004,.277]],.008,P.coral,K.silk,5,false,[1,0,0])
}

function countingFrame(g:Build){
  const d=g.detail(3)
  for(const s of sides){
    g.bevel(.34*s,0,0,.05,.504,.087,cedar,K.wood,.015)
    g.bevel(0,.23+s*.216,0,.71,.047,.069,P.beech,K.wood,.012)
    g.bevel(.314*s,0,-.049,.089,.037,.277,green,K.lacquer,.011)
    d.rod([.315*s,.017,-.165],[.315*s,.293,-.026],.013,P.amber,K.gold)
  }
  for(let i=0;i<4;i++){
    const y=.104+i*.096
    g.rod([-.335,y,0],[.335,y,0],.011,gilt,K.gold)
    for(let j=0;j<5;j++){
      const x=-.264+.083*j+(j<=i?0:.193)
      d.oval(x,y,0,.038,.043,.044,[P.melon,P.teal,P.amber,P.rose][i],K.enamel,10,5)
    }
  }
}

function brushes(g:Build){
  g.post(0,0,0,.082,.037,gilt,15,K.gold,.096)
  g.post(0,.026,0,.097,.179,green,15,K.enamel,.091)
  g.post(0,.196,0,.094,.024,gilt,15,K.gold,.098)
  g.post(0,.219,0,.084,.003,walnut,15,K.wood)
  for(let i=0;i<5;i++){
    const a=TAU*i/5,h=.363+.071*sin(i*1.98)
    const p=(k:number):Pt=>[(.061+.05*k)*cos(a),.2+(h-.2)*k,(.061+.05*k)*sin(a)]
    g.rod(p(0),p(1),.012,i%2?cedar:P.beech,K.wood,7)
    g.rod(p(.871),p(1.051),.014,gilt,K.gold,7)
    g.tube(p(1.043),p(1.277),.017,.003,i%2?P.ink:P.snow,7,K.plain)
  }
  flower(g,0,.114,.093,.059,P.snow,P.lemon)
}

// The reading spot is on the east side. Leave the other side open so the
// teacher can stand between the desk and the blackboard.
export function teacherDesk(city:City,g:Build){
  const f=g.detail(2),d=g.detail(3)
  f.collider(0,0,0,2.481,.874,.904,'prop','wood').camera=false
  f.bevel(0,.809,0,2.48,.062,.904,P.beech,K.wood,.021)
  f.bevel(0,.764,0,2.404,.062,.832,cedar,K.wood,.017)
  f.bevel(0,.869,0,2.33,.008,.794,0x63a89b,K.silk,.004)
  f.bevel(0,.238,.297,2.113,.453,.087,green,K.lacquer,.021)
  f.bevel(0,.166,.303,2.179,.087,.121,P.beech,K.wood,.018)
  f.bevel(0,.657,.301,2.169,.124,.142,P.beech,K.wood,.014)
  plum(f,0,.457,.359,.174)
  for(const i of sides){
    f.box(0,.466+i*.166,.347,1.948,.018,.013,gilt,K.gold)
    f.bevel(1.098*i,.066,0,.1,.733,.638,P.timber,K.wood,.023)
    for(const s of sides){
      f.post(i*1.101,.031,s*.306,.073,.781,cedar,12,K.wood,.058)
      f.post(i*1.101,.015,s*.306,.077,.093,gilt,12,K.gold,.076)
      f.post(i*1.101,.627,s*.306,.072,.062,P.beech,12,K.wood)
    }
    const drawer=d.at(.555*i,0,-.196,PI)
    drawer.bevel(0,.588,0,.956,.193,.271,P.timber,K.wood,.012)
    drawer.bevel(0,.619,.143,.847,.134,.026,P.beech,K.wood,.011)
    drawer.tube([0,.686,.147],[0,.686,.193],.031,.046,gilt,10,K.gold)
    d.box(.607*i,.462,.352,.622,.019,.017,gilt,K.gold)
    d.at(.313*i,.474,.352).tube([0,0,0],[0,0,.016],.051,.037,gilt,7,K.gold)
  }
  book(f.at(0,.879,.097))
  countingFrame(f.at(-.82,.879,-.144,.176))
  brushes(d.at(.928,.879,-.146))
  const pen=d.at(.428,.887,.117,-.364)
  pen.rod([0,0,-.129],[0,0,.116],.011,walnut,K.wood,8)
  pen.rod([0,0,.086],[0,0,.137],.012,gilt,K.gold,8)
  pen.tube([0,0,.137],[0,0,.186],.013,.001,P.ink,8)
  const stack=d.at(.888,.88,.161,.163)
  for(let j=0;j<3;j++){
    const a=stack.at(0,.053*j,0,-j*.118)
    a.bevel(0,0,0,.415,.053,.288,[P.teal,P.wine,P.melon][j],K.cloth,.009)
    a.box(0,.01,.006,.406,.033,.284,paper)
    a.flat(0,.054,0,.243,.089,P.cream)
  }
  city.mark('梅花园讲桌',g.p(0,.91,.097),'教学')
}

// The botany station pairs a flowering branch with its bud, blossom and
// fruit diagrams. The small magnifier has a rolled rim and an open centre.
export function plumStudy(city:City,g:Build){
  const d=g.detail(2),f=g.detail(3)
  d.bevel(0,1.545,.036,2.137,1.511,.096,cedar,K.wood,.035)
  d.bevel(0,1.601,.092,2.034,1.397,.052,paper,K.plaster,.021)
  d.sign(0,2.587,.129,1.41,.334,'梅花观察记',P.wine,paper,'plate')
  d.box(0,2.516,.126,1.838,.012,.013,gilt,K.gold)
  for(const i of [-1,0,1]){
    const a=d.at(.656*i,2.158,.136)
    a.tube([0,0,-.009],[0,0,.01],.26,.26,0xf0deb8,20)
    if(i<0){
      a.rod([-.183,-.179,.037],[.076,.05,.037],.019,cedar,K.wood)
      a.oval(.078,.076,.065,.092,.127,.059,P.rose,K.enamel,10,6)
      a.oval(-.089,.011,.064,.076,.056,.047,0x79a362)
    }else if(i===0)plum(a,0,0,.034,.208,0xf87991)
    else{
      a.oval(0,-.013,.082,.148,.151,.058,P.amber,K.enamel,13,6)
      a.rod([0,.077,.11],[.018,.186,.097],.014,cedar,K.wood)
      a.oval(.097,.133,.123,.096,.046,.034,0x588761)
    }
    for(let j=0;j<=i+1;j++)a.oval((j-(i+1)/2)*.086,-.361,.012,.025,.025,.011,P.teal,K.enamel,6,3)
  }
  g.collider(0,.007,.347,2.11,.832,.628,'prop','wood').camera=false
  d.bevel(0,.051,.285,1.992,.709,.489,P.timber,K.wood,.022)
  d.bevel(0,.749,.358,2.131,.087,.647,P.beech,K.wood,.018)
  for(const j of sides){
    d.bevel(.491*j,.116,.54,.923,.591,.067,P.cream,K.wood,.017)
    d.box(.491*j,.472,.579,.848,.094,.017,P.mint,K.enamel)
    d.tube([j*.098,.57,.578],[j*.098,.57,.632],.024,.036,gilt,9,K.gold)
  }
  const vase=f.at(-.49,.839,.356,-.046)
  const profile=[ [.124,0],[.13,.054],[.137,.056],[.19,.224],[.185,.267],[.099,.361],[.087,.423],[.101,.46],[.083,.462],[.074,.429] ]
  const rows=Array.from({length:20},(_,i)=>profile.map(([r,y]):Pt=>[r*sin(TAU*i/20),y,r*cos(TAU*i/20)]))
  skin(vase,rows,(_i,j)=>j===1||j===6?gilt:j===4?P.teal:0xc5e2cd,K.enamel,true)
  vase.post(0,.414,0,.083,.007,cedar)
  const points:Pt[]=[[0,.39,0],[-.093,.595,-.012],[.009,.683,.02],[.269,.779,.043],[.526,.792,.018],[.821,.959,.037]]
  bend(vase,points,.021,cedar,K.bark,7)
  for(let i=1;i<=5;i++){
    const a=points[i]
    const q:Pt=[a[0]+(i%2?.142:-.091),a[1]+.087+(i%2)*.071,a[2]+.063]
    vase.tube(a,q,.015,.006,cedar,6,K.bark)
    flower(vase,q[0],q[1],q[2],i%2?.082:.059,i%2?P.coral:P.snow)
    vase.oval(a[0],a[1]+.019,a[2]+.011,.036,.048,.038,P.pink,K.enamel,7,4)
  }
  const lens=f.at(.436,.872,.409,.352)
  bend(lens,path(22,t=>[.121*cos(TAU*t),0,.121*sin(TAU*t)],true),.016,gilt,K.gold,7,true,[0,1,0])
  lens.tube([.132,0,0],[.22,0,0],.018,.023,gilt,8,K.gold)
  lens.tube([.211,0,0],[.471,0,0],.03,.035,cedar,8,K.wood)
  city.mark('梅花观察台',g.p(0,.86,.31),'教学')
}
