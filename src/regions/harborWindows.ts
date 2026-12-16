import {Build,K} from '../geometry'
import {sides} from '../craft'
import {PI,TAU,tint,blend,sin,cos,type Pt} from '../math'
import {sweep} from './harborForms'

const seal=0x263744,satin=0xa3acac,steel=0x657379,bright=0xdee0d0
const paper=0xf1dcaa,strip=0xd3a34d
function face(g:Build,x:number,y:number,z:number,w:number,h:number,c:number,k:number=K.panel,factor=1){
  const a=x-w*.5,b=x+w*.5
  g.quad([a,y,z],[b,y,z],[b,y+h,z],[a,y+h,z],c,k,undefined,undefined,
    factor===1?undefined:[c,c,tint(c,factor),tint(c,factor)])
}

// A folded reveal reaches from the original glass line to the concrete piers.
// The lip and the gasket have different depths, so the edge stays visible
// under both a low sun and reflected sky.
export function casement(g:Build,step:number,h:number,color:number,frame:number,lit:number,blind:boolean,id:number,ground:boolean){
  const a=g.detail(1),b=g.detail(2),s=g.detail(3)
  const w=step-.211,u=w*.5,m=w*.139,head=h-.519
  const rim=blend(frame,satin,.31),c=blend(color,0x76959f,.18)
  const opened=!ground&&id%5===2
  const x0=-u+.015,x1=m-.024,transom=opened?.117:.004
  face(g,0,-.022,-.183,w+.126,h+.074,tint(c,.76),lit,1.23)
  face(a,(x0+x1)*.5,head+.036,-.168,x1-x0,.45,tint(c,opened?.47:.85),K.darkGlass)
  // Slightly tipped vent leaf, complete with bottom grip and side stays.
  const pane=(x:number,v:number):Pt=>[x,head+.04+.412*v,-.09+transom*(1-v)]
  a.quad(pane(x0,0),pane(x1,0),pane(x1,1),pane(x0,1),tint(c,1.16),K.darkGlass)
  a.box((x1+x0)*.5,head+.026,-.078+transom,x1-x0,.038,.045,rim,K.car)
  for(const k of sides){
    const x=k*u,t=x-k*.042
    a.quad([x,0,-.2],[x,h,-.2],[t,h,.024],[t,0,.024],tint(frame,.61),K.panel)
    a.box(x,.014,-.001,.074,h,.101,rim,K.car)
    face(b,x,.014,.052,.043,h,steel)
    face(b,t,.022,.056,.009,h-.031,bright,K.car)
    if(opened){
      const sideX=k===1?x1:x0
      b.beam(pane(sideX,0),pane(sideX,1),.025,.041,satin,K.car)
      b.beam([sideX,head+.069,-.158],pane(sideX,.398),.016,.023,steel,K.car)
    }
  }
  a.box(0,head-.018,-.036,w,.075,.153,rim,K.car)
  b.box(0,h-.025,-.064,w,.048,.136,steel,K.car)
  b.box(m,0,-.062,.063,h,.174,rim,K.car)
  face(b,m,.013,.028,.031,h-.049,seal)
  face(b,m-.016,.028,.03,.007,h-.078,bright,K.car)
  // Returned sill and a dark line below the drip edge.
  a.box(0,-.064,-.024,w+.095,.102,.342,stoneSill(frame),K.ashlar)
  b.box(0,.016,-.066,w+.055,.037,.211,seal,K.rubber)
  face(a,0,-.066,.149,w+.095,.017,0x4e5354)
  b.quad([-u,-.009,.145],[u,-.009,.145],[u,.035,-.162],[-u,.035,-.162],satin,K.car)
  if(blind||ground&&id%3===0){
    const rows=4+id%5
    for(let n=0;n<rows;n++){
      const y=head-.093-n*.073
      b.quad([x0,y,-.105],[x1,y,-.105],[x1,y+.054,-.15],[x0,y+.054,-.15],
        n%2?0x909990:0xa5a899,K.panel)
    }
    for(const x of [x0+.157,x1-.16])face(s,x,head-.073*rows-.069,-.101,.011,.073*rows,0x525c5c)
  }else if(id%3===1){
    // Curtain folds seen between the sash and the inside shadow line.
    for(let i=0;i<6;i++){
      const xx=x0+i*.052
      const edge=(j:number,v:number):Pt=>[xx+j*.052+(1-v)*.05,head*v+.046*(1-v),j%2===i%2?-.142:-.112]
      b.quad(edge(0,0),edge(1,0),edge(1,1),edge(0,1),i%2?0x81888b:0x69747e,K.cloth)
    }
  }
  if(ground||id%6===0){
    // Small items sit on the inner ledge with their own actual occlusion.
    // Warm shades are kept beneath the cool reflections from the glazing.
    const l=(x0+x1)*.5
    b.box(l,.342,-.059,x1-x0,.061,.212,0x3c4e53,K.wood)
    const count=4+id%4
    for(let j=0;j<count;j++){
      const x=x0+.113+j*.095,H=.2+.082*((id+j)%3)
      const hue=[0x627673,0x83755e,0x344855,0x816562][(id+j)%4]
      b.box(x,.403,-.092,.083,H,.142,hue,K.cloth)
      face(s,x,.426,-.018,.056,.055,0xcaaf81)
    }
    if(id%2===0){
      const x=x1-.246
      b.post(x,.403,-.041,.098,.183,0x9a7156,7,K.enamel,.133)
      for(let j=0;j<7;j++){
        const dx=.194*cos(j*2.399),H=.222+.117*sin(j*2.19)
        b.quad([x-.033,.558,-.041],[x+dx-.048,.562+.68*H,-.029],
          [x+dx,.57+H,-.054],[x+dx+.048,.554+.68*H,-.057],j%2?0x476858:0x637d57,K.cloth)
      }
    }
    b.box(m+.074,.823,-.052,.026,.178,.069,steel,K.car)
    b.box(m+.118,.968,-.017,.116,.028,.034,bright,K.car)
  }
}
const stoneSill=(color:number)=>blend(0xc9ccc8,color,.35)

export function dispatchDoor(g:Build,style:number,w:number,frame:number){
  const d=g.detail(1),s=g.detail(2),q=g.detail(3),glaze=style===1?0x3f696e:0x365566
  g.bevel(0,.141,.041,2.722,2.753,.181,seal,K.panel,.031)
  for(const k of sides){
    const p=g.at(k*.579,.165,.177)
    // Tempered glass panes with a frosted band, sealing lip and bevelled
    // bottom rail. The transom is a separate piece above the door closer.
    face(p,0,.034,0,1.105,2.514,glaze,K.coloredGlass,1.36)
    d.box(.554*k,0,.012,.055,2.574,.083,frame,K.car)
    d.box(-.546*k,.012,.019,.037,2.551,.072,seal,K.rubber)
    d.box(-.538*k,.026,.056,.012,2.526,.012,satin,K.car)
    for(const y of [.056,2.509])d.bevel(0,y-.045,.023,1.143,.092,.081,rimColor(style),K.car,.009)
    face(s,0,.124,.004,1.075,.131,steel,K.car,1.34)
    face(s,0,.257,.006,1.074,.009,bright,K.car)
    const panel=blend(0x95ada8,paper,.24)
    face(d,0,1.142,.007,1.045,.084,panel,K.panel)
    for(const y of [1.116,1.248])face(s,0,y,.008,1.048,.012,bright)
    for(let j=0;j<5;j++){
      const x=k*(.234+j*.056)
      s.quad([x,1.144,.012],[x+.025*k,1.144,.012],[x+.053*k,1.226,.012],[x+.027*k,1.226,.012],frame,K.panel)
    }
    const x=-.414*k
    for(const y of [.884,1.469]){
      s.tube([x,y,.006],[x,y,.044],.053,.047,steel,12,K.car)
      s.tube([x,y,.044],[x,y,.063],.038,.033,bright,12,K.car)
      q.tube([x,y,.061],[x,y,.075],.025,.028,seal,8,K.rubber)
    }
    // Straight central grip with curved end returns and brushed collars.
    sweep(d,t=>[x,.883+.586*t-.036*sin(TAU*t),.046+.109*(1-Math.abs(2*t-1)**8)],
      20,.024,bright,K.car,9)
    for(const y of [.971,1.378])s.post(x,y,.155,.026,.021,steel,10,K.car)
    for(const y of [.339,1.908,2.326]){
      s.post(.551*k,y,.064,.024,.132,satin,8,K.car)
      s.post(.551*k,y+.058,.064,.026,.015,seal,8)
    }
    d.bevel(.306*k,2.359,.045,.412,.103,.092,steel,K.car,.017)
    s.rod([.384*k,2.451,.086],[.192*k,2.49,.189],.014,satin,K.car)
    s.rod([.192*k,2.49,.189],[.02*k,2.537,.112],.014,steel,K.car)
    g.bevel(1.27*k,.139,.231,.208,2.626,.259,0xc5c8bd,K.ashlar,.026)
    s.box(1.27*k,.175,.368,.113,2.562,.036,frame,K.car)
    for(const y of [.21,1.831,2.608])s.box(1.27*k,y,.387,.113,.022,.015,seal)
    const light=d.at(k*1.143,2.752,.867)
    light.bevel(0,-.037,0,.347,.078,.898,0x495356,K.car,.017)
    light.bevel(0,-.064,0,.276,.036,.825,0xffedba,K.lamp,.014)
    for(let j=-2;j<=2;j++)s.box(k*1.143,2.683,.867+j*.148,.286,.011,.014,steel,K.car)
  }
  const a=s.at(1.277,1.036,.399)
  a.bevel(0,0,0,.186,.343,.049,seal,K.panel,.019)
  a.box(0,.238,.03,.136,.076,.011,0x2b383e,K.darkGlass)
  a.box(0,.248,.039,.097,.018,.009,0x8ad8bc,K.spark)
  for(let j=0;j<3;j++)for(let i=0;i<3;i++)a.box(.04*(i-1),.083+.043*j,.031,.029,.021,.009,satin,K.panel)
  a.box(0,.026,.032,.112,.014,.008,strip,K.car)
  // Slotted anti-slip shoe plate under the entrance awning.
  d.box(0,.148,.548,2.61,.012,.592,seal,K.rubber)
  for(let i=-3;i<=3;i++)d.box(0,.159,.547+i*.078,2.552,.007,.029,steel,K.car)
  for(const k of sides)d.box(k*1.29,.151,.548,.041,.019,.608,satin,K.car)
  d.box(0,2.758,.774,w-.146,.055,1.548,0x45525a,K.panel)
  for(let i=0;i<11;i++){
    const x=(i-5)*(w-.312)/10
    d.box(x,2.742,.762,.04,.026,1.508,0x9a9d97,K.car)
  }
  d.box(0,2.798,1.599,w-.04,.037,.023,seal,K.rubber)
  d.box(0,2.971,1.687,w,.027,.021,satin,K.car)
  for(const k of sides){
    d.beam([k*(w*.5-.22),3.542,.071],[k*(w*.5-.22),3.053,1.44],.039,.039,steel,K.car)
    d.bevel(k*(w*.5-.22),3.469,.094,.146,.169,.102,rimColor(style),K.panel,.023)
  }
}
function rimColor(style:number){return [0x778796,0x57867d,0x9b8465][style]}

export function rainPipe(g:Build,height:number){
  const d=g.detail(2),q=g.detail(3),tone=0x738189
  g.post(0,.278,0,.081,height-.255,tone,11,K.car)
  sweep(d,t=>[0,.278-.146*sin(t*PI/2),.176-.176*cos(t*PI/2)],8,.081,tone,K.car,9)
  d.tube([0,.132,.171],[0,.132,.236],.092,.092,steel,10,K.car,false)
  d.tube([0,.132,.219],[0,.132,.237],.073,.079,seal,10,K.rubber)
  for(let y=.437;y<height;y+=2.843){
    d.box(0,y,-.136,.073,.066,.182,steel,K.panel)
    d.post(0,y-.012,0,.098,.061,satin,10,K.car)
    d.box(0,y-.002,.086,.049,.039,.029,steel,K.car)
    q.tube([0,y+.018,.107],[0,y+.018,.118],.013,.01,bright,6,K.car)
  }
  d.bevel(0,.028,.273,.463,.028,.485,0x899392,K.car,.012)
  d.box(0,.057,.273,.394,.007,.417,seal,K.rubber)
  for(let i=-3;i<=3;i++)q.box(.058*i,.066,.273,.015,.009,.408,steel,K.car)
  for(const k of sides)q.box(0,.063,.273+k*.101,.386,.008,.017,satin,K.car)
}
