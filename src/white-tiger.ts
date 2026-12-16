import type {City} from './city'
import {Build,K} from './geometry'
import {PI,TAU,abs,cos,hypot,max,mix,sin,type Pt} from './math'
import {petal,rosette} from './ornament'

const marble=0xf5f1e5,cool=0xc3c8be,ink=0x25343a,jade=0x265456,
  dark=0x152d33,metal=0xc69d62,gold=0xf2c46f
const both=[-1,1]

// Carve the muzzle, brow and sockets into a single, rounded forehead. Inlaid
// markings sample this same surface so they follow it around the cheekbone.
const w=1.394,h=1.153
function face(x:number,y:number){
  const a=abs(x),r=(a/w)**2+(y/h)**2
  if(r>=1)return 0
  const bulge=(u:number,v:number,rx:number,ry:number)=>Math.exp(-(((a-u)/rx)**2+((y-v)/ry)**2))
  const brow=bulge(.55,.304+(a-.5)*.24,.43,.13)
  const socket=bulge(.58,.102+(a-.55)*.21,.315,.181)
  const nose=bulge(0,-.205,.245,.42)
  const whisker=bulge(.345,-.406,.337,.224)
  const jaw=bulge(0,-.737,.4,.205)
  return .926*Math.sqrt(1-r)+(1-r)*(.175*brow-.203*socket+.306*nose+.442*whisker+.295*jaw)
}
function mask(g:Build){
  const b=g.geo.get(g.x,g.z,g.level)
  const push=(x:number,y:number,z:number,a:number,n:number,c:number)=>{
    const d=1/hypot(a,n,c)
    return b.point(...g.p(x,y,z),(g.c*a+g.s*c)*d,n*d,(g.c*c-g.s*a)*d,marble,K.carving,x,y)
  }
  let prev=[push(0,0,face(0,0),0,0,1)]
  const rings=45,meridians=92
  for(let j=1;j<=rings;j++){
    const row:number[]=[],t=sin(PI*.5*j/rings)
    for(let i=0;i<meridians;i++){
      const a=TAU*i/meridians,x=t*w*cos(a),y=t*h*sin(a)
      if(j===rings)row.push(push(x,y,0,x/w**2,y/h**2,0))
      else row.push(push(x,y,face(x,y),face(x-.003,y)-face(x+.003,y),face(x,y-.003)-face(x,y+.003),.006))
    }
    for(let i=0;i<row.length;i++){
      const k=(i+1)%row.length
      b.face(prev[i]??prev[0],row[i],row[k])
      if(j>1)b.face(prev[i],row[k],prev[k])
    }
    prev=row
  }
  // Round the rim back into the stone, leaving a return visible at the sides.
  for(let j=1;j<=6;j++){
    const row:number[]=[],t=.874*j/6
    for(let i=0;i<meridians;i++){
      const a=TAU*i/meridians,x=w*cos(a)*cos(t),y=h*sin(a)*cos(t)
      row.push(push(x,y,-.75*sin(t),x/w**2,y/h**2,-sin(t)/.75))
    }
    for(let i=0;i<row.length;i++){
      const k=(i+1)%row.length
      b.face(prev[i],row[i],row[k]);b.face(prev[i],row[k],prev[k])
    }
    prev=row
  }
}

type Brush=[number,number,number]
// Sweep an enamel line along a quadratic Bezier. The width is independent
// at the two ends and in the middle, the ridge catches a narrow highlight.
function stroke(g:Build,side:number,from:Brush,through:Brush,to:Brush,offset=.011,col=ink,kind:number=K.enamel){
  const [a,b,l]=from,[u,v,m]=through,[c,d,r]=to
  const p=(t:number,q:number):Pt=>{
    const f=1-t
    const dx=f*(u-a)+t*(c-u),dy=f*(v-b)+t*(d-v)
    const reach=(f*f*l+2*f*t*m+t*t*r)*q/hypot(dx,dy)
    const x=a*f*f+2*t*f*u+t*t*c-dy*reach
    const y=b*f*f+2*t*f*v+t*t*d+dx*reach
    return [side*x,y,face(x,y)+offset+(1-abs(q))*.007]
  }
  let left=p(0,-1),mid=p(0,0),right=p(0,1)
  for(let i=1;i<=12;i++){
    const t=i/12,A=p(t,-1),B=p(t,0),C=p(t,1)
    if(side===1){g.quad(left,A,B,mid,col,kind);g.quad(mid,B,C,right,col,kind)}
    else {g.quad(mid,B,A,left,col,kind);g.quad(right,C,B,mid,col,kind)}
    left=A;mid=B;right=C
  }
}

function eye(g:Build,s:number){
  // Recessed amber glass in the black, tilted almond border. The pupil and
  // catchlight sit on the same convex lens instead of facing the camera.
  const shell=(q:number,v:number,h:number):Pt=>{
    const x=.575+q*.379,y=.11+q*.099+v*(.146-.023*q)
    return [s*x,y,face(x,y)+.04+.17*max(0,1-q*q-v*v)+h]
  }
  const lens=(cx:number,cy:number,rx:number,ry:number,depth:number,col:number,k:number)=>{
    let prev:Pt[]=[]
    for(let j=-13;j<=13;j++){
      const q=j/13,r=(1-q*q)**.7
      const row=j===-13||j===13?[shell(cx+q*rx,cy,depth)]:
        Array.from({length:9},(_,i)=>shell(cx+q*rx,cy+(i-4)*ry*r/4,depth))
      if(prev.length)for(let i=0;i<8;i++){
        const tri=(a:Pt,b:Pt,c:Pt)=>s===1?g.tri(a,b,c,col,k):g.tri(a,c,b,col,k)
        if(row.length>1)tri(prev[i]??prev[0],row[i],row[i+1])
        if(prev.length>1)tri(prev[i],row[i+1]??row[0],prev[i+1])
      }
      prev=row
    }
  }
  lens(0,0,1,1,0,0x152126,K.enamel)
  lens(-.027,-.046,.75,.687,.009,0x9d561d,K.bronze)
  lens(-.068,-.079,.561,.608,.017,0xffca5b,K.gold)
  lens(-.1,-.016,.137,.679,.026,0x13181c,K.darkGlass)
  const [x,y,z]=shell(-.206,.22,.039)
  g.oval(x,y,z,.022,.024,.018,0xfff7ce,K.enamel,8,5)
}

function ear(g:Build,s:number){
  const f=g.at(.997*s,.762,-.034,s*.24)
  const profile=[
    [.05,-.253,cool],[.71,-.202,cool],[.93,-.125,ink],[1,.002,ink],
    [.977,.14,ink],[.81,.232,marble],[.705,.247,marble],[.604,.201,cool],
    [.554,.178,metal],[.545,.139,metal],[.42,.10,0x686560],[.05,.068,0x867463]
  ]
  const pt=(t:number,a:number,z:number):Pt=>[.453*t*cos(a)+s*.146*t*sin(a),.505*t*sin(a),z+.055*sin(a)*t]
  for(let i=1;i<profile.length;i++){
    const [r,z,c]=profile[i],[u,y]=profile[i-1]
    for(let j=0;j<28;j++){
      const a=TAU*j/28,b=TAU*(j+1)/28
      f.quad(pt(u,a,y),pt(u,b,y),pt(r,b,z),pt(r,a,z),c,c===metal?K.gold:K.carving)
    }
  }
  f.oval(0,0,-.08,.22,.245,.16,cool,K.carving,14,8)
}

function stripes(g:Build){
  const near=g.detail(2)
  for(const s of both){
    const line=(a:Brush,b:Brush,c:Brush)=>stroke(g,s,a,b,c)
    line([.22,1.027,.013],[.283,.72,.087],[.67,.544,.008])
    line([.543,.936,.011],[.631,.595,.095],[1.133,.511,.013])
    line([1.267,.174,.015],[1.064,.228,.104],[.667,-.075,.008])
    line([1.336,-.031,.009],[1.139,-.109,.155],[.751,-.205,.012])
    line([1.228,-.382,.01],[1.071,-.307,.123],[.832,-.485,.01])
    line([1.022,-.628,.011],[.875,-.482,.107],[.5,-.846,.012])
    line([.758,-.861,.008],[.506,-.742,.067],[.382,-1.006,.011])
    line([.213,.18,.009],[.439,.272,.081],[.905,.428,.009])
    line([.446,.028,.018],[.191,-.058,.043],[.189,-.205,.006])
    line([.828,.131,.024],[1.024,.245,.067],[1.152,.371,.008])
    line([.007,-.582,.022],[.332,-.724,.047],[.627,-.539,.006])
    stroke(g,s,[.155,-.777,.004],[.391,-.735,.036],[.512,-.663,.004],.022,metal,K.bronze)
    for(let i=0;i<3;i++){
      const x=.324+i*.049,y=-.544+.079*i
      const z=face(x,y)
      for(let j=0;j<3;j++){
        const u=x+j*.088,v=y+.038*j
        near.oval(u*s,v,face(u,v)+.016,.017,.017,.018,ink,K.bronze,7,4)
      }
      const pt=(t:number):Pt=>[s*(x+.092+t*.841),y+t*(.172*i-.23)+.052*sin(t*PI),z+.065+t*.028-.396*t*t]
      for(let j=0;j<9;j++)near.tube(pt(j/9),pt((j+1)/9),.016-j*.0013,.016-(j+1)*.0013,metal,7,K.bronze,false)
    }
    ear(g,s);eye(g,s)
  }
  for(let i=0;i<3;i++){
    const y=.371+i*.265,x=[.245,.355,.253][i]
    stroke(g,1,[-x,y+.053,.009],[0,y-.045,.110],[x,y+.053,.009])
  }
  stroke(g,1,[0,1.092,.018],[.006,.661,.102],[0,.193,.01],.018)
  stroke(g,1,[0,-.331,.027],[0,-.54,.024],[0,-.597,.016])
  for(const s of both){
    stroke(g,s,[.011,.069,.01],[.083,.091,.034],[.088,.16,.005],.016,metal,K.bronze)
    near.oval(.156*s,-.316,1.39,.065,.037,.029,0x101820,K.darkGlass,12,6)
  }
  const rows:[number,number,number][]=[[-.426,.046,1.269],[-.39,.131,1.34],[-.351,.215,1.386],[-.267,.289,1.396],[-.23,.266,1.331],[-.213,.17,1.228]]
  for(let j=1;j<rows.length;j++)for(let i=0;i<16;i++){
    const p=(row:number,n:number):Pt=>{
      const [y,r,z]=rows[row],q=n/8-1
      return [r*q,y+.034*q*q,z-.136*q*q]
    }
    g.quad(p(j-1,i),p(j-1,i+1),p(j,i+1),p(j,i),j<4?0x242b31:0x455155,K.enamel)
  }
}

function crescent(d:Build,r:number,width:number,z:number,c:number,from=0,to=TAU,n=80){
  const pt=(a:number,v:number,b:number):Pt=>[(r+v)*cos(a),(r+v)*sin(a),z+b]
  for(let i=0;i<n;i++){
    const a=mix(from,to,i/n),b=mix(from,to,(i+1)/n)
    d.quad(pt(a,-width,0),pt(a,0,width*.56),pt(b,0,width*.56),pt(b,-width,0),c,K.bronze)
    d.quad(pt(a,0,width*.56),pt(a,width,0),pt(b,width,0),pt(b,0,width*.56),c,K.bronze)
  }
}

function cloud(g:Build,s:number,dx:number,dy:number,z:number,size:number){
  const pt=(q:number):Pt=>[s*(dx+size*((1-q)*cos(PI*q*2.6))),dy+size*(1-q)*sin(PI*q*2.6),z+q*.037]
  for(let i=0;i<27;i++){
    const t=i/27,u=(i+1)/27
    g.tube(pt(t),pt(u),size*(.122-.09*t),size*(.122-.09*u),metal,7,K.bronze,false)
  }
  for(let i=0;i<2;i++){
    const v=pt(0),u:Pt=[v[0]+s*(.938-.34*i),v[1]-.188*i,v[2]]
    g.bevel((v[0]+u[0])*.5,u[1]-.038,z,.964-.34*i,.077,.081,metal,K.bronze,.037)
  }
}

// A recessed sunburst in enamel, with a bronze ridge down each lobe.
// The small turquoise windows sit between the two existing outer rings.
function aureole(wheel:Build){
  const d=wheel.detail(1),n=wheel.detail(2)
  for(let i=0;i<24;i++){
    const a=TAU*i/24,u=cos(a),v=sin(a)
    const outer=i%2?1.811:1.916
    const radial=(r:number,z:number,b=0):Pt=>[r*cos(a+b),r*sin(a+b),z]
    petal(d,u*1.26,v*1.26,.213,u*(outer-1.26),v*(outer-1.26),.134,.038,i%2?0x2d5858:0x426666,K.enamel)
    n.tri(radial(1.43,.253,-.014),radial(1.43,.253,.014),radial(outer-.021,.232),metal,K.bronze)
    if(i%3===0)continue
    for(const s of both){
      const shade=s>0?0x9ccfbe:0x4c9689
      d.tri(radial(2.02,.218),radial(2.083,.218),radial(2.05,.226,s*.058),shade,K.lamp)
    }
  }
}

export function tigerScreen(city:City,g:Build){
  const d=g.detail(1),n=g.detail(2)
  g.bevel(0,-.024,.24,9.24,.273,3.18,cool,K.ashlar,.117)
  g.bevel(0,.209,.24,8.94,.142,2.914,marble,K.carving,.042)
  g.bevel(0,.345,.24,8.63,.647,2.59,0x39565c,K.tileDark,.086)
  g.bevel(0,.915,.24,8.74,.11,2.72,metal,K.bronze,.039)
  g.bevel(0,1.025,.24,8.97,.116,2.851,marble,K.carving,.046)
  g.collider(0,0,.24,9.01,1.14,2.94,'prop','stone')
  g.bevel(0,1.14,.358,5.16,.666,2.331,cool,K.ashlar,.093)
  g.bevel(0,1.737,.46,5.22,.144,2.439,marble,K.carving,.061)
  g.collider(0,1.14,.3,5.17,.74,2.417,'prop','stone')
  g.bevel(0,.568,1.587,4.38,1.226,.254,metal,K.bronze,.071)
  g.bevel(0,.615,1.637,4.243,1.121,.212,dark,K.enamel,.056)
  d.sign(0,.62,1.749,4.193,1.102,'白虎公园',0xf9e8b5,-1,'plaque')
  const wheel=g.at(0,3.41,-.445),rim=wheel.detail(1)
  wheel.tube([0,0,-.23],[0,0,.127],2.55,2.536,0x4a565a,72,K.ashlar)
  wheel.tube([0,0,.126],[0,0,.197],2.46,2.396,jade,72,K.enamel)
  wheel.tube([0,0,.194],[0,0,.203],2.116,2.116,dark,72,K.tileDark)
  g.collider(0,1.83,-.46,4.95,4.083,.535,'prop','stone').noClimb=true
  g.collider(0,1.83,.676,3.52,3.385,1.776,'prop','stone').noClimb=true
  crescent(wheel,2.485,.04,.13,gold)
  crescent(rim,2.319,.021,.198,metal)
  crescent(rim,2.142,.033,.204,gold)
  crescent(rim,1.945,.017,.205,metal)
  aureole(wheel)
  for(let i=0;i<48;i++){
    const a=i*TAU/48
    if(i%6===0)rosette(rim.at(2.229*cos(a),2.229*sin(a),.206),gold,.086)
    else crescent(rim,2.23,.021,.207,metal,a-.038,a+.038,3)
  }
  const head=g.at(0,3.918,.474)
  g.oval(0,2.561,.296,1.659,1.036,.843,marble,K.carving,36,21)
  g.oval(0,2.874,.327,1.189,.857,.619,cool,K.carving,26,14)
  const collar=(x:number,dy:number,h:number):Pt=>{
    const y=2.55+.3*x*x+dy
    return [x,y,.296+.843*Math.sqrt(max(0,1-(x/1.659)**2-((y-2.561)/1.036)**2))+h]
  }
  for(let i=-18;i<18;i++){
    const x=i*.065,u=x+.065
    d.quad(collar(x,-.124,.009),collar(u,-.124,.009),collar(u,.107,.009),collar(x,.107,.009),0x97443a,K.lacquer)
    for(const h of [-.105,.09])d.rod(collar(x,h,.023),collar(u,h,.023),.022,metal,K.bronze,8)
    if(i%2===0)rosette(n.at(...collar(x,-.007,.026)),gold,.054)
  }
  d.tube([0,2.386,1.11],[0,2.386,1.222],.216,.215,metal,24,K.bronze)
  d.tube([0,2.386,1.222],[0,2.386,1.247],.186,.186,dark,24,K.enamel)
  rosette(d.at(0,2.386,1.249),gold,.16)
  for(const s of both){
    d.bevel(s*.068,1.936,1.077,.023,.261,.018,0xa14031,K.silk,.005)
    d.post(s*.068,2.078,1.077,.043,.084,metal,7,K.bronze)
    d.post(s*.068,1.932,1.077,.057,.146,0xb94127,9,K.silk,.039)
  }
  for(const s of both){
    const x=s*1.506
    g.oval(x,2.351,.788,.553,.654,.723,cool,K.carving,22,12)
    g.oval(x,2.164,1.247,.649,.348,.488,marble,K.carving,24,12)
    for(let i=0;i<4;i++){
      const a=s*(i-1.5),z=1.698-.067*a*a
      g.oval(x+a*.281,2.078,z,.163,.222-.025*abs(a),.223,marble,K.carving,14,8)
      d.oval(x+a*.281,2.024,z+.197,.073,.068,.047,metal,K.bronze,11,6)
    }
    for(const j of [0,1]){
      const at=(t:number,u:number):Pt=>{
        const dx=.418-t*.434,dy=.128+j*.181+.166*t+u*(.066-.061*t)
        return [s*(1.506+dx),2.351+dy,.788+.72*Math.sqrt(max(0,1-(dx/.553)**2-(dy/.654)**2))+.009]
      }
      for(let k=0;k<14;k++){
        const a=k/14,b=(k+1)/14
        d.quad(at(a,-1),at(a,1),at(b,1),at(b,-1),ink,K.enamel)
      }
    }
    g.bevel(s*3.27,1.116,-.242,2.043,1.749,.325,cool,K.carving,.133)
    d.bevel(s*3.268,1.207,-.06,1.824,1.478,.068,jade,K.enamel,.061)
    d.bevel(s*3.223,2.817,-.187,2.272,.142,.556,marble,K.carving,.047)
    d.bevel(s*3.26,2.723,-.175,2.107,.093,.486,metal,K.bronze,.026)
    g.collider(s*3.29,1.14,-.21,2.083,1.813,.42,'prop','stone')
    cloud(d,s,2.89,2.245,.026,.308)
    cloud(d,s,2.805,1.679,.026,.225)
    // Inset reverse-corner band and stepped stone course on both sides of
    // the park name. The bronze curl remains the main read at a distance.
    const course=n.at(s*3.19,.624,1.536)
    course.bevel(0,-.135,.002,1.738,.271,.027,metal,K.bronze,.011)
    course.bevel(0,-.11,.016,1.691,.221,.023,jade,K.enamel,.009)
    for(let i=-3;i<=3;i++){
      const x=i*.218
      for(const t of both){
        const p=(u:number,y:number):Pt=>[x+u,t*y,.034]
        course.quad(p(-.109,0),p(0,.091),p(0,.068),p(-.083,0),metal,K.bronze)
        course.quad(p(.109,0),p(0,.091),p(0,.068),p(.083,0),metal,K.bronze)
      }
    }
    const a=g.at(s*3.831,1.141,.948)
    a.post(0,0,0,.268,.26,0x515c5f,8,K.ashlar,.221)
    a.post(0,.256,0,.236,.064,metal,12,K.bronze)
    a.post(0,.32,0,.176,.433,0xffdaa1,10,K.lamp,.187)
    a.post(0,.75,0,.291,.134,ink,8,K.lacquer,.099)
    a.oval(0,.92,0,.088,.107,.088,metal,K.bronze,10,7)
    const cap=a.detail(2)
    cap.post(0,.724,0,.224,.034,metal,12,K.bronze)
    cap.post(0,.065,0,.266,.032,metal,8,K.bronze,.259)
    for(let m=0;m<6;m++){
      const angle=TAU*m/6
      n.post(s*3.831+.182*cos(angle),1.457,.948+.182*sin(angle),.017,.44,metal,6,K.bronze)
      const q=cap.at(0,0,0,angle+PI/6)
      for(const j of both){
        q.rod([0,.425,.183],[j*.048,.535,.189],.0081,ink,K.enamel,5)
        q.rod([0,.631,.183],[j*.048,.535,.189],.0081,ink,K.enamel,5)
      }
    }
    city.lamp(a,0,.56,.12,1.18)
  }
  mask(head);stripes(head)
  // The reverse faces the northern promenade and is visible from the avenue.
  const back=wheel.at(0,0,-.237,PI)
  crescent(back,2.395,.053,0,metal)
  crescent(back,2.224,.022,.002,metal)
  back.tube([0,0,-.003],[0,0,.074],1.734,1.658,jade,48,K.enamel)
  back.sign(0,-1.14,.085,2.28,2.28,'虎',0xf2cb85,-1,'seal')
  for(const s of both)rosette(back.detail(1).at(s*1.998,0,.027),metal,.162)
}
