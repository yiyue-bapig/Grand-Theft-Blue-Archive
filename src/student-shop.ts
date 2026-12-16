import {lap,type Pattern} from './streetlife-model'
import {loft,patch,spline,sweep,piping,gaussian as bell,type Knot} from './streetlife-curves'
import {PI,TAU,sin,cos,mix,blend,clamp,smooth,tint,abs,type Pt} from './math'
import {studentNeck} from './student-head-form'
import {carryJoint} from './student-rig'
import {carryLoop} from './people-carry'
import {silkCloth} from './student-cloth-style'

export const shopDye={red:0xec524d,dark:0x43323d,skirt:0x614d58,skin:0xffe5d3,flower:0xfff6ff,shade:0xd0bde5}
// The same cut-thread blossoms follow the sleeve and the front panel. The
// caller maps this little patch onto the garment before binding the vertices.
export function shopBloom(p:Pattern,at:(x:number,y:number)=>Pt,r:number,angle=0){
  for(let j=0;j<5;j++){
    const a=angle+j*TAU/5,c=cos(a),s=sin(a),h=r*(1+.097*sin(j*4))
    patch(p.b,5,7,shopDye.flower,silkCloth,(u,v)=>{
      const k=u*2-1
      const x=r*k*(.051+(.131+.312*v)*sin(PI*v)**.49)
      const y=h*(.013+.956*v-.137*bell(k/.414)*v**6)
      const edge=.372*(1-v)+.41*k*k+.147*bell(k/.142)*(1-v)
      return [...at(c*x+s*y,c*y-s*x),blend(shopDye.flower,shopDye.shade,edge)]
    })
  }
  const core=at(0,0)
  p.g.oval(...core,r*.146,r*.137,r*.148,0xffdbc2,17,p.fine?8:5,4)
}


const {red,dark,skirt,flower,shade}=shopDye
const ribbon=0x342735,rope=0xecc796,sides=[-1,1]
const waist=.848,collar=1.203
const row=(y:number,x:number,z:number,d=0):Knot=>[y,x,z,0,d]

// Torso, apron's upper edge, piping and embroidery share this pattern.
// Heights are in the common rest pose, before the school-wide proportions
// are applied. Both halves of the diagonal opening follow the same seam.
const cut=[
  [waist,.154,.121,.004],[.889,.143,.107,.002],[.93,.138,.102,.001],
  [.979,.142,.106,.001],[1.036,.148,.11,.003],[1.095,.153,.109,.004],
  [1.135,.158,.096,.003],[1.158,.157,.088,0],[1.175,.144,.077,0],
  [1.19,.109,.067,0],[collar,.064,.059,0]
]
function section(y:number){
  let i=1
  while(i+1<cut.length&&cut[i][0]<y)i++
  const a=cut[i-1],b=cut[i],t=clamp((y-a[0])/(b[0]-a[0]),0,1)
  return [mix(a[1],b[1],t),mix(a[2],b[2],t),mix(a[3],b[3],t)]
}
function wrinkle(a:number,y:number){
  const s=sin(a),c=cos(a)
  const side=bell((abs(a)-1.12)/.39)
  const gather=(.005*bell((y-.904-.046*s*c)/.013)-.002*bell((y-.923-.034*s*c)/.016))*side
  const tuck=.0046*bell((y-.929+.121*s*c)/.012)*bell((abs(s)-.792)/.18)
  const pull=bell((abs(s)-.755)/.239)*(.003*bell((y-1.111-.036*s)/.011)-.0027*bell((y-1.098-.04*s)/.015))
  const drape=.0036*sin(7*a+7.4*y)*bell((y-.967)/.136)
  const seam=.003*bell((abs(a)-1.337)/.092)
  return (drape+gather+tuck+seam+pull)*smooth(waist,.885,y)
}
function blousePoint(a:number,y:number,raise=0):Pt{
  const [w,d,c]=section(y),f=wrinkle(a,y)+raise
  return [sin(a)*(w+f),y,c+cos(a)*(d+f)]
}
function facing(x:number,y:number,raise=.004):Pt{
  const a=Math.asin(clamp(x/section(y)[0],-.996,.996))
  return blousePoint(a,y,raise)
}
function bindCloth(p:Pattern){p.stitch((_,y)=>[0,1,smooth(.813,.946,y)])}
const points=(n:number,fn:(t:number)=>Pt)=>Array.from({length:n+1},(_,i)=>fn(i/n))

function highCollar(p:Pattern){
  const {b}=p
  studentNeck(p,3)
  const stand=(a:number,t:number):Pt=>{
    const front=bell(Math.atan2(sin(a),cos(a))/.27)
    return [(1-t*.213)*.068*sin(a),1.183+.039*t+.009*(1-cos(a))*.5-.014*t*front,
      (.077-.019*t)*cos(a)+.003]
  }
  patch(b,42,9,red,17,(u,v)=>[...stand(u*TAU,v),tint(red,.877+.123*v)],true)
  piping(b,points(34,t=>stand(TAU*t,1)),.0042,0x58404b,17,46)
  piping(b,points(34,t=>stand(TAU*t,.068)),.0024,0x9d343e,17,40)
  p.stitch(1)
}

function frog(p:Pattern,a:number,y:number,w:number,tilt:number){
  const {b,g}=p
  const pos=(x:number,v:number,lift:number):Pt=>blousePoint(a+(x*cos(tilt)-v*sin(tilt))/section(y)[0],y+x*sin(tilt)+v*cos(tilt),lift)
  // Two closed silk loops pass through a slightly raised cord ball.
  for(const s of sides){
    const loop=points(14,t=>{
      const u=PI*t
      return pos(s*w*(.071+.9*sin(u)),w*.322*sin(2*u),.0094+.0021*sin(3*u))
    })
    piping(b,loop,w*.16,dark,19,17)
    if(p.fine)piping(b,points(6,t=>pos(s*w*(.26+.564*t),w*(.244+.087*sin(PI*t)),.0143)),.00116,0x855d70,17,8)
  }
  const center=pos(0,0,.013)
  g.oval(...center,w*.329,w*.306,w*.367,ribbon,19,p.fine?12:6,p.fine?7:4)
  if(p.fine)piping(b,[pos(-.004,.003,.019),pos(-.001,0,.023),pos(.004,-.003,.019)],.0019,0x6c525e,17,7)
}

function brocade(p:Pattern){
  const {b}=p
  const root=(x:number,y:number)=>(u:number,v:number)=>facing(x+u,y+v,.005)
  // The flowering spray starts at the stand collar, crosses the shoulder
  // and disappears under the plaited cord on its way to the right sleeve.
  const stem=(xys:number[][])=>{
    const pts=xys.map(([x,y])=>facing(x,y,.0041))
    piping(b,pts,.0021,shade,17,12,.28)
  }
  const leaf=(x:number,y:number,dx:number,dy:number,w:number)=>{
    const inv=1/Math.hypot(dx,dy)
    patch(b,6,8,flower,silkCloth,(u,t)=>{
      const v=(u*2-1)*w*(.046+.96*sin(t*PI)**.73)
      const a=x+dx*t-dy*v*inv+.0035*sin(t*PI),h=y+dy*t+dx*v*inv
      return [...facing(a,h,.0051+.001*sin(PI*u)),blend(shade,flower,sin(PI*u)*.6+.3*t)]
    })
  }
  stem([[.05,1.174],[.063,1.166],[.089,1.163],[.108,1.175],[.13,1.149]])
  stem([[.092,1.137],[.077,1.121],[.071,1.098],[.053,1.078]])
  stem([[.106,1.154],[.128,1.119],[.14,1.1]])
  shopBloom(p,root(.089,1.139),.027,.523)
  shopBloom(p,root(.042,1.132),.016,.19)
  shopBloom(p,root(.132,1.12),.017,.805)
  leaf(.075,1.113,-.016,-.031,.008)
  leaf(.075,1.112,.019,-.017,.007)
  leaf(.111,1.139,.019,-.037,.007)
  leaf(.066,1.166,-.009,.014,.006)
  leaf(.05,1.158,-.013,-.011,.004)
  piping(b,points(13,t=>{
    const a=TAU*t*1.14,r=.012-.01*t
    return facing(.05+r*cos(a),1.169+r*sin(a),.006)
  }),.0028,flower,17,16,.6)
}

function tunic(p:Pattern,cut:number){
  highCollar(p)
  const {b}=p
  patch(b,56,38,red,17,(u,v)=>{
    const a=TAU*(u-.5),y=mix(waist,collar,v)
    const tone=1+wrinkle(a,y)*9-.062*bell((y-.879)/.019)-.076*bell((abs(a)-1.5)/.243)
    return [...blousePoint(a,y),tint(red,tone)]
  },true)
  // A diagonal shaped placket, with a shallow raised strip on each side.
  const path=[[0,1.209],[-.102,1.191],[-.416,1.158],[-.793,1.124],[-1.123,1.094],[-1.399,1.053],[-1.381,.996],[-1.224,.848]]
  const seam=(t:number,offset=0,lift=.004):Pt=>{
    const [a,y]=spline(path,t)
    const w=smooth(.56,.83,t)
    return blousePoint(a+offset*(1-1.1*w)*5,y+offset*(1-w),lift)
  }
  piping(b,points(27,t=>seam(t)),.0061,dark,17,34)
  piping(b,points(20,t=>seam(.067+.933*t,.007,.0031)),.0018,0x8b3840,17,31)
  piping(b,points(20,t=>blousePoint(1.224+.153*t,mix(waist,1.077,t),.0018)),.0045,dark,17,18)
  frog(p,-.036,1.191,.026,.043)
  frog(p,-.473,1.153,.025,.478)
  frog(p,-.923,1.113,.024,.374)
  frog(p,-1.452,1.023,.019,.167)
  brocade(p)
  if(cut){
    // The counter uniform repeats the kerchief stitching at the collar.
    piping(b,points(27,t=>seam(.095+.847*t,.011,.0048)),.00151,0xffbe9a,17,34,.37)
    shopBloom(p,(x,y)=>facing(.061+x,1.087+y,.0056),.014,.634)
  }
  bindCloth(p)
}


function pleatedSkirt(p:Pattern){
  const {b}=p,count=14
  const panels=[[0,.004],[.51,.009],[.79,.011],[.927,.01],[.947,.001],[.793,-.014],[.896,-.01],[.972,-.004],[1,.004]]
  const edge=(j:number,u:number,v:number):Pt=>{
    const [a,puff]=spline(panels,u)
    const t=(a+j+.45)/count*TAU-.055*v
    const w=1-smooth(.18,1,v),fold=w*(puff+.0022*sin(7*t+v))
    const y=.513+.354*v+(.003*cos(5*t)+.005*sin(3*t+.5)+.004*sin(u*TAU))*w
    const x=.225-.081*v+.007*sin(PI*v)-.011*v**6
    const z=.193-.076*v-.008*v*v-.013*v**6
    return [sin(t)*(x+fold),y,cos(t)*(z+fold)]
  }
  for(let i=0;i<count;i++){
    patch(b,11,15,skirt,17,(u,t)=>[...edge(i,u,t),tint(skirt,
      .992+.092*cos(5*u)-.392*bell((u-.705)/.156)-.091*t**5+.056*cos(i*2.47))])
    // The hem rolls inward and returns over a matching dark underskirt.
    patch(b,11,3,ribbon,17,(u,t)=>{
      const [x,y,z]=edge(i,u,0),q=1-.116*t
      return [q*x,y-.003*sin(PI*t)+.01*t,q*z]
    })
  }
  loft(b,[row(.52,.207,.177),row(.588,.193,.163),row(.716,.165,.128),row(.834,.124,.098)],ribbon,17,32,6)
  p.skirt()
}

// The bound lower tab curves over the pleated skirt. At the bench it lies
// across the lap instead, with the same rounded corners and piping.
function tab(p:Pattern,sit:boolean,cut:number){
  const b=p.b
  const fabric=cut?0xffe9bc:red,binding=cut?0x78414a:dark
  const shape=(x:number,t:number,off=0):Pt=>{
    const bend=.034*x**12*(1-t)**4
    const u=x*(.119+.026*t*t-.011*(1-t)**8)
    if(sit){
      const z=.326-.301*t-bend
      return [u,.852+.008*t-.015*x**4+.01*sin(PI*t)+off,z+.038*(1-x*x)]
    }
    const y=mix(cut?.649:.668,waist+.003,t)+bend+.0041*cos(PI*x*2)*(1-t)
    // Match both the section and its tangent at the waist. The tiny
    // overlap is enough for the coarser subdivisions of the standing pose.
    const r=(waist-y)/.18
    const w=.154+.051*r,d=.121+.055*r
    const drape=.0041*sin(x*6+t)*sin(t*PI)**2+.0028*cos(9*x-2*t)*(1-t)
    const z=d*Math.sqrt(1-(u/w)**2)+.004+drape
    return [u,y,z+off+.0005]
  }
  patch(b,36,18,fabric,17,(u,t)=>{
    const x=2*u-1
    return [...shape(x,t),tint(fabric,1-(.057*x**6+.02*cos(x*5+t))*(1-t*t)-.006*t)]
  })
  patch(b,36,3,binding,17,(u,t)=>shape(2*u-1,.056*t,.0013))
  piping(b,points(32,t=>shape(2*t-1,0)),.00467,ribbon,17,36)
  for(const s of sides){
    patch(b,4,18,binding,17,(u,t)=>shape(s*(1-.063*u),t,.0014))
    piping(b,points(16,t=>shape(s,t)),.004,binding,17,20)
  }
  if(cut){
    // The bias-bound edge and blossom are evaluated on the apron itself,
    // including the sitting surface which turns across the knees.
    piping(b,points(24,t=>shape(t*1.81-.905,.092,.0016)),.00147,0xc35a47,17,32)
    const pocket=(u:number,v:number,lift=0)=>shape(.13+.63*u,.31+.46*v+.081*(2*u-1)**4*(1-v),
      .003+.004*sin(PI*u)*v+lift)
    patch(b,14,10,0xf6c894,17,(u,v)=>pocket(u,v))
    patch(b,14,3,binding,17,(u,v)=>pocket(u,.918+.082*v,.0014))
    for(const u of [.083,.918])p.g.oval(...pocket(u,.955,.0023),.0028,.0028,.0028,0xffdf93,3,6,4)
    const at=(x:number,y:number,d=.0036)=>shape(x/.117,y/.197,d)
    const stem=points(13,t=>at(-.092+.064*t,.071-.044*t+.008*sin(PI*t),.002))
    piping(b,stem,.00138,shade,17,16,.43)
    shopBloom(p,(x,y)=>at(x-.067,y+.062),.023,.86)
    shopBloom(p,(x,y)=>at(x-.043,y+.031),.012,.35)
  }
  if(sit)p.stitch(0)
  else p.skirt()
}



// Twist three hemp strands into one connected profile. Reusing a single
// moving frame along each run keeps their lay continuous over the shoulder.
function cord(p:Pattern,pts:Pt[],radius:number,turns:number){
  const path:Knot[]=pts.map(([x,y,z])=>[x,y,z,radius,radius])
  sweep(p.b,path,rope,17,12,turns*4,[0,0,1],(s,c,t,x,y,z)=>{
    const [a,b,d]=spline(path,t)
    const lobe=cos(3*Math.atan2(s,c)+turns*TAU*t)
    const r=.947+.095*lobe
    return [a+(x-a)*r,b+(y-b)*r,d+(z-d)*r,tint(rope,.924+.127*lobe-.145*lobe**4)]
  })
}
function pack(p:Pattern){
  const {g,b}=p
  const handle=0x382f37,iron=0x414049,steel=0xa8afc0
  const cx=.009,cy=.946,cz=-.144
  for(const s of sides){
    cord(p,[
      [cx+s*.14,cy-.145,cz-.061],[cx+s*.152,cy-.156,cz-.028],[cx+s*.159,cy-.162,cz-.009],
      [cx+s*.156,cy-.158,cz+.01],[s*.153,.904,-.098],[s*.15,.973,.018],
      [s*.142,1.052,.046],[s*.128,1.109,.064],[s*.118,1.161,.064],
      [s*.107,1.191,.04],[s*.102,1.197,.005],[s*.113,1.18,-.061],
      [cx+s*.132,cy+.163,-.139],[cx+s*.17,cy+.127,-.144],
      [cx+s*.196,cy+.115,cz+.008],[cx+s*.198,cy+.115,cz-.011],
      [cx+s*.178,cy+.132,cz-.023],[cx+s*.166,cy+.121,cz-.054]
    ],.013,22)
    cord(p,[[s*.15,.96,-.01],[s*.149,.925,-.069],[s*.176,.983,-.113],
      [cx+s*.194,cy+.109,cz]],.0094,9)
  }
  p.stitch((_,y,z)=>[1,4,smooth(.06,.161,-z)*(1-smooth(1.137,1.197,y))])
  // The pressed shell rolls back around its lip, exposing a silver edge.
  // Separate metal bands form the foot and the two riveted side handles.
  const profile=[
    [.0004,.138],[.063,.133],[.118,.105],[.177,.062],[.208,.009],
    [.218,.003],[.221,.008],[.218,.018],[.202,.049],[.171,.086],
    [.124,.128],[.076,.15],[.04,.154],[.0005,.1545]
  ]
  patch(b,55,29,iron,19,(u,t)=>{
    const [r,d]=spline(profile,t)
    const a=u*TAU
    const tone=.815+.17*bell((t-.599)/.12)+.106*cos(a-.8)-.32*bell((t-.927)/.052)
    return [cx+r*sin(a),cy+r*cos(a),cz-d,tint(iron,tone)]
  },true)
  function ring(r:number,d:number,w:number,col:number){
    piping(b,points(36,t=>[cx+r*sin(t*TAU),cy+r*cos(t*TAU),cz-d]),w,col,3,52)
  }
  ring(.219,.006,.0042,0x878691)
  ring(.069,.153,.005,0x292531)
  if(p.fine){
    ring(.068,.157,.002,0x716b74)
    ring(.126,.127,.001,0x504f5a)
  }
  for(const s of sides){
    const at=(r:number,w:number,z:number):Pt=>[cx+s*(.875*r-.484*w),cy+.484*r+.875*w,cz-z]
    const path:Knot[]=[
      [.193,-.045,.058,.011],[.226,-.049,.024,.011],[.259,-.045,.007,.015],
      [.271,-.029,.004,.015],[.272,0,.004,.014],[.271,.029,.004,.015],
      [.259,.045,.007,.015],[.226,.049,.024,.011],[.193,.045,.058,.011]
    ].map(([r,w,z,h])=>[...at(r,w,z),h,h*.81])
    sweep(b,path,handle,19,11,26)
    for(const v of sides){
      const a=.045*v
      g.tube(at(.183,a,.068),at(.215,a,.035),.014,.013,0x696370,p.fine?12:7,3)
      g.tube(at(.192,a,.031),at(.192,a,.067),.0068,.0068,steel,p.fine?10:6,3)
    }
    // The carrying net is drawn taut against the curved pan, with one
    // strand passing over the other at their crossing.
    cord(p,points(17,t=>{
      const x=s*(.178-.33*t),y=.132-.288*t
      const r=Math.hypot(x,y)
      const depth=.014+.144*Math.max(0,1-(r/.221)**2)**.735
      return [cx+x,cy+y,cz-depth-.009-(s>0?.016*bell((t-.53)/.093):0)]
    }),.0096,15)
  }
  p.stitch(4)
}

function ladle(p:Pattern){
  const {b,g}=p
  carryLoop(g,20)
  p.stitch(0)
  const x=-.2,y=.648,wood=0xa35c40,silver=0xc3c8d8
  const axis=(z:number):Pt=>[x,y,z]
  const handle:Knot[]=[
    [.132,.001],[.131,.012],[.119,.015],[.073,.014],[.038,.0117],
    [-.031,.0114],[-.057,.012],[-.068,.0124],[-.076,.0118],[-.078,.007]
  ].map(([z,r])=>[...axis(z),r,r])
  sweep(b,handle,wood,19,16,19,[0,1,0],(u,v,t,a,h,z)=>[
    a,h,z,tint(wood,.934+.1*cos(7*Math.atan2(u,v)+sin(6*t))+.095*t)
  ])
  const metal=(start:number,end:number,r:number,r2:number,col=silver)=>
    g.tube(axis(start),axis(end),r,r2,col,p.fine?14:8,3)
  metal(.133,.127,.0121,.0139,0x524644)
  metal(.127,.122,.014,.0147,0xd7ae74)
  metal(-.064,-.081,.0134,.0126)
  metal(-.081,-.29,.0077,.006)
  metal(-.081,-.085,.0112,.009,0x636979)
  // The raised wrist rolls through half a turn. In the relaxed pose the
  // hollow of the bowl must face down so it rests upright at the shoulder.
  sweep(b,[[x,y,-.273,.0058,.006],[x,y,-.29,.0074,.004],[x,y+.004,-.303,.013,.003],
    [x,y+.012,-.315,.014,.002]],silver,3,11,12,[0,1,0])
  // A shallow, concave serving spoon with a curled edge and brushed cup.
  const rows=[[.004,-.023],[.52,-.019],[.79,-.011],[.98,-.0001],[1,0],[1.01,-.0021],
    [.841,-.014],[.56,-.022],[.322,-.0249],[.004,-.026]]
  patch(b,33,22,silver,3,(u,t)=>{
    const [r,h]=spline(rows,t),a=u*TAU
    return [x+.048*r*sin(a),y-h,-.346+.061*r*cos(a),
      tint(silver,.877+.16*bell((t-.492)/.16)+.07*cos(a+.42))]
  },true)
  p.stitch(carryJoint)
}

export function shopUniform(p:Pattern,seated:boolean,id:number,cut=0){
  if(seated)lap(p,skirt)
  else pleatedSkirt(p)
  tab(p,seated,cut)
  tunic(p,cut)
  pack(p)
  if(id===20)ladle(p)
}
