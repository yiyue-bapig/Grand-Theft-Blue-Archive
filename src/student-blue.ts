import type { Pattern } from './streetlife-model'
import { gaussian as bell, loft, patch, piping, power, spline, type Knot, type Sample } from './streetlife-curves'
import { abs, blend, cos, max, mix, PI, sin, smooth, TAU, tint, type Pt } from './math'
import {charmJoint,pocket,tieJoint} from './student-rig'
import {studentNeck} from './student-head-form'
import {ornamentPin,schoolStyle,silkCloth,type SchoolStyle} from './student-cloth-style'

const sides=[-1,1]
const azure=0x78bdec,marine=0x416faf,sky=0x8ed1f7
const honey=0xf1c987,cream=0xffdfb5,ochre=0xbb8253,fold=0xd3a273
const navy=0x3d3f60,leather=0x525573,edge=0x777995,trim=0xc8bfac
const cloth=17,metal=3,hide=19

const row=(y:number,w:number,d:number,x=0,z=0):Knot=>[y,w,d,x,z]
const blouse:Knot[]=[
  row(.842,.126,.091),row(.868,.131,.098),row(.887,.133,.101),row(.912,.136,.104),
  row(.955,.142,.107),row(1.016,.147,.109,0,.002),row(1.06,.15,.108,0,.004),
  row(1.106,.15,.101,0,.004),row(1.143,.158,.089),row(1.164,.151,.081),
  row(1.182,.128,.073),row(1.193,.103,.065),row(1.202,.068,.055),row(1.205,.048,.046)
]

// Use the same curved shell for the bias binding and the fabric underneath.
// The placket runs from the collar onto the opposite side of the waist.
function tailoring(p:Pattern,id:number){
  const b=p.b
  studentNeck(p,1)

  function surface(a:number,t:number,lift=0):Sample{
    const [y,w,d,,z]=spline(blouse,t)
    const nx=sin(a),nz=cos(a),side=abs(nx)
    const bias=bell((y-.942+.024*nx*nz)/.099)
    const tuck=sin(11*a+.69*sin(y*12)+id*.147)*.0038*bias
    const pinch=.0026*bell((y-.896-.034*nx*nz)/.02)
    const underarm=.004*bell((y-1.086-.03*nx)/.042)*side**4
    const dart=.0031*bell((side-.659)/.246)*(bell((y-.966+.061*side)/.011)-bell((y-.954+.056*side)/.012))
    const ridge=(tuck*(.433+.667*side)+pinch-underarm+dart)*smooth(.855,.892,y)
    const radius=ridge+lift
    const x=(w+radius)*power(nx,.955),front=z+(d+radius)*power(nz,.938)
    const edge=.061*bell((abs(nx)-.79)/.086)*bell((y-1.094+.024*nx)/.076)
    const hue=tint(azure,1+.052*nz-.047*side+.116*ridge/.008-.137*bell((y-.872)/.016)-edge)
    return [x,y,front,hue]
  }
  const seam=(a:number,t:number,lift=.0034):Pt=>{
    const [x,y,z]=surface(a,t,lift)
    return [x,y,z]
  }
  patch(b,p.fine?48:64,p.fine?29:38,azure,cloth,(u,v)=>surface(TAU*u,v),true)
  p.stitch((_,y)=>[0,1,smooth(.857,.939,y)])

  const angle=(t:number)=>-.055-.577*smooth(.83,.442,t)
  const lip=(t:number,height=.003)=>seam(angle(t),t,height)
  patch(b,4,19,honey,cloth,(u,v)=>{
    const t=.39+.472*v
    const edge=(2*u-1)
    return [...seam(angle(t)+edge*.024,t,.0034+.0015*(1-edge*edge)),tint(honey,1-.206*edge*edge)]
  })
  piping(b,Array.from({length:10},(_,i)=>lip(.391-.026*i,.0037)),.00141,marine,cloth,14)
  for(const s of sides){
    const line:Pt[]=[]
    for(let i=0;i<=8;i++)line.push(seam(s*1.531,.172+.382*i/8,.0005))
    piping(b,line,.00133,tint(marine,1.1),cloth,14)
  }
  p.stitch((_,y)=>[0,1,smooth(.857,.939,y)])

  // Contrasting standing collar with a shallow notch at the throat. Both
  // bands curl over the top of the linen, hiding the cut edge from above.
  const collar=(a:number,t:number,lift=0):Pt=>{
    const nx=sin(a),nz=cos(a)
    const notch=bell(Math.atan2(nx,nz)/.317)
    const w=.05+.016*(1-t)**2+.0029*t**5
    const d=.048+.012*(1-t)**2+.0013*t
    return [nx*(w+lift),1.19+t*(.045-.01*notch)-.012*max(0,nz)*(1-t),nz*(d+lift)]
  }
  patch(b,36,9,azure,cloth,(u,t)=>[...collar(u*TAU,t),blend(marine,azure,.64+.17*sin(t*PI))],true)
  patch(b,36,4,honey,cloth,(u,v)=>[...collar(u*TAU,.893+.11*v,.00146+.00077*sin(v*PI)),tint(honey,.914+.11*v)],true)
  patch(b,32,3,honey,cloth,(u,v)=>collar(u*TAU,1,-.009*v+.0016),true)
  piping(b,[collar(0,1,.002),collar(0,.56,.002),[0,1.198,.061],
    [-.002,1.197,.065],lip(.866,.005),lip(.844,.005),lip(.818,.005)],
    .00327,honey,cloth,12)
  p.stitch(1)

  // Toggle cord and two spherical ends. The flattened loop follows the
  // slant of the placket and sits proud of the turquoise chest panel.
  for(const t of [.459,.537]){
    for(const s of sides){
      const loop:Pt[]=[]
      for(let i=0;i<=8;i++){
        const a=i*PI/8
        loop.push(seam(angle(t)+.173*cos(a),t+s*.0068*sin(a)-.006*cos(a),.00744+.002*sin(a)))
      }
      piping(b,loop,.00194,s===1?cream:honey,cloth,11)
      const [x,y,z]=loop[0]
      const [u,v,w]=loop[8]
      p.g.oval(s>0?x:u,s>0?y:v,s>0?z:w,.0051,.005,.0049,honey,metal,p.fine?9:5,p.fine?5:3)
    }
    const [x,y,z]=lip(t,.009)
    loft(b,[row(y-.0044,.004,.002,x,z),row(y,.0062,.004,x,z),
      row(y+.0044,.004,.002,x,z)],cream,cloth,8,5,.62)
  }
  p.stitch(1)
}

// The return side of a bow is a continuous strip of silk. Fold lines
// converge at the knot and open out into a softly flattened outer edge.
function ribbon(p:Pattern,waist:boolean,style:SchoolStyle){
  const b=p.b
  const cream=style.trim,fold=style.cut?style.deep:0xd3a273
  const yaw=waist?-.874:0,c=cos(yaw),s=sin(yaw)
  const cx=waist?-.111:0,cy=waist?.859:1.155,cz=waist?.084:.112
  const local=(x:number,y:number,z:number):Pt=>[cx+x*c+z*s,cy+y,cz+z*c-x*s]
  for(const side of sides){
    const silk=(u:number,v:number):Pt=>{
      const a=PI*v,r=sin(a),k=u*2-1
      const opening=(.013+.018*r)*k
      const width=(waist?.061:.073)*[1,.954,1.018,1.042][style.cut]
      const bias=side*(waist?.002:.004)
      const rise=waist?.007*side:.017+.006*side*sin(style.cut*2)
      const roll=.0036*sin(4.3*k+side*.47)*(.88-.6*r)
      return local(side*(.005+r*(width-.007*k**4)+bias*k*r),
        opening+rise*r+side*.0024*cos(2*a),
        .011*sin(2*a)+.008*r-.021*r*r+roll-.0019*k)
    }
    patch(b,9,17,cream,silkCloth,(u,v)=>{
      const shade=.89+.135*cos(PI*v)+.084*sin(11*u+.372*side)
      return [...silk(u,v),blend(tint(cream,shade),fold,.164*(1-sin(PI*v)))]
    })
    p.stitch(waist?0:1)
    if(!waist){
      const tail=(u:number,t:number):Pt=>{
        const k=2*u-1,w=.009+.011*t
        const x=.003+.032*t+.008*sin(PI*t)+(side>0?.033*t*t:0)
        const y=-t*(side>0?.076:.079)+.009*k*t**4+.007*(1-abs(k))*t**9+.007*t*sin(style.cut*side)
        return local(side*(x+w*k),y,.009+.012*sin(t*PI*.623)-.011*x/.083+.0029*cos(k*4.481)-.007*k*k)
      }
      patch(b,8,10,cream,silkCloth,(u,v)=>[...tail(u,v),blend(fold,cream,.77+.177*sin(u*7.1)-.36*(1-v)**4)])
      if(p.fine)piping(b,[tail(0,1),tail(.5,1),tail(1,1)],.00091,honey,cloth,7)
      p.stitch((_,y)=>[1,tieJoint,1-smooth(1.1,1.151,y)])
    }
  }
  const knot:Knot[]=[[-.016,.011,.007,0,.004],[-.013,.016,.012,0,.004],
    [0,.016,.013,0,.004],[.012,.014,.012,0,.004],[.016,.011,.006,0,.004]]
  loft(b,knot,cream,silkCloth,13,7,.785,(x,y,z)=>[...local(x,y,z+.005),blend(fold,cream,.49+z*25)])
  if(!waist)ornamentPin(b,local(0,0,.021),yaw,.05,.0175,style)
  p.stitch(waist?0:1)
}

function waistband(p:Pattern,style:SchoolStyle){
  const b=p.b
  const honey=style.cut?blend(0xf1c987,style.trim,.739):0xf1c987
  const divisions=p.fine?44:74
  loft(b,[row(.83,.145,.112),row(.835,.152,.114),row(.845,.151,.115),row(.86,.147,.112),
    row(.875,.144,.11),row(.883,.143,.109),row(.886,.139,.106)],honey,cloth,divisions,10,.952,
    (x,y,z,s,c,t)=>[x,y+.0017*sin(s*4+z*6),z,tint(honey,.818+.148*sin(t*PI)+.046*c+.028*cos(t*11))])
  for(const [y,w,d] of [[.837,.152,.115],[.88,.144,.11]]){
    patch(b,divisions,3,ochre,cloth,(u,v)=>{
      const a=u*TAU,s=sin(a),c=cos(a),k=sin(PI*v)*.00084
      return [power(s,.952)*(w+k),y+.0026*v+.0017*sin(s*4+c*d*6),power(c,.952)*(d+k),blend(fold,honey,v)]
    },true)
  }
  p.stitch(0)
  ribbon(p,true,style)
}

// Each overlapping knife pleat owns a smooth panel and a narrow, darker
// return. Keep the folds themselves even when the distant mesh is simplified.
function skirt(p:Pattern,seated:boolean,style:SchoolStyle){
  const b=p.b,panels=16
  const seat=[
    [.209,.691,.666,-.142,.449],[.207,.709,.711,-.144,.442],
    [.204,.726,.747,-.146,.437],[.2,.748,.789,-.146,.417],
    [.195,.772,.816,-.14,.366],[.183,.798,.837,-.129,.249],
    [.151,.82,.825,-.11,.133],[.129,.851,.852,-.096,.099]
  ]
  const drape=(i:number,u:number,t:number):Pt=>{
    const trough=(.0148*bell((u-.112)/.092)+.006*bell((u-.043)/.093))*smooth(0,.046,u)
    const seam=(.0064+.0049*sin(PI*u)-trough)*(.24+.76*(1-t))
    const overhang=.038*sin(PI*u)*sin(PI*u)*(1-t)
    const a=TAU*(i+u-.473+overhang)/panels+.041*t
    const sx=sin(a),cz=cos(a)
    const wave=(.0053*sin(3*a+.9+style.cut*.42)+.0041*cos(5*a)+.0037*sin(PI*u))*(1-t)**2
    if(seated){
      const [w,back,front,z0,z1]=spline(seat,t)
      const top=smooth(-.41,.86,cz)
      const dz=mix(z0,z1,.5+.5*power(cz,.645))
      return [power(sx,.785)*(w+seam),mix(back,front,top)+wave+seam*top*smooth(.21,.49,t),
        dz+cz*seam*(1-smooth(.24,.61,t))]
    }
    const width=.136+.049*(1-t)+.053*(1-t)**1.427
    const depth=.098+.053*(1-t)+.051*(1-t)**1.291
    return [power(sx,.942)*(width+seam),.487+.365*t+wave,power(cz,.96)*(depth+seam)]
  }
  for(let i=0;i<panels;i++){
    const blue=blend(azure,style.cut?style.bun:sky,.16+.08*sin(i*1.83))
    for(const [a,z,panelsAcross] of [[0,.167,3],[.167,1,6]]){
      patch(b,panelsAcross,seated?12:9,blue,cloth,(u,v)=>{
        const t=mix(a,z,u)
        const inner=.236*bell((t-.114)/.131)+.047*bell((t-.31)/.091)
        const hue=blend(blue,marine,inner*1.71+.07*v+.038*cos(TAU*t))
        return [...drape(i,t,v),hue]
      })
      patch(b,panelsAcross,3,marine,cloth,(u,v)=>{
        const [x,y,d]=drape(i,mix(a,z,u),0)
        const inset=1-v*.061
        return [x*inset,y+.0051*v-.0027*sin(PI*v),d*inset,
          blend(style.cut?style.trim:azure,marine,.413+.578*v)]
      })
      // Close the inner facing beneath the hem. The lining shares the
      // front/back skirt weights and follows the same silhouette in motion.
      patch(b,panelsAcross,3,0x365780,cloth,(u,v)=>{
        const [x,y,d]=drape(i,mix(a,z,u),0)
        return [x*(.94-.937*v),y+.0046+.031*v,d*(.94-.937*v)]
      })
    }
  }
  if(seated)p.stitch(0)
  else p.skirt()
}

type BagSpace=(x:number,y:number,z:number)=>Pt

function strap(p:Pattern,bag:BagSpace,seated:boolean){
  const b=p.b
  // The bag sits on the bench when reading. Take the slack down the
  // ribcage, behind the bent elbow instead of through the forearm.
  const front:Pt[]=seated
    ?[[.189,.912,.037],[.149,.97,.064],[.132,1.013,.093]]
    :[[.194,.947,.081],[.15,1.002,.109]]
  const path:Pt[]=[
    bag(-.013,.831,.155),bag(-.015,.876,seated?.108:.155),...front,
    [.125,1.054,.114],[.121,1.078,.109],[.117,1.103,.104],[.115,1.145,.083],
    [.112,1.193,.044],[.108,1.203,.014],[.108,1.201,-.024],[.114,1.18,-.069],
    [.125,1.143,-.098],[.153,1.088,-.142],[.197,1.003,-.188],
    bag(-.014,.882,-.151),bag(-.014,.828,-.152)
  ]
  // The width vector stays tangent to the shoulder, keeping the flat face
  // of the leather on the outside from the front buckle to the rear buckle.
  const P=(t:number,u:number,v:number):Pt=>{
    const [x,y,z]=spline(path,t)
    const a=spline(path,t-.001),c=spline(path,t+.001)
    const dx=c[0]-a[0],dy=c[1]-a[1],dz=c[2]-a[2]
    const len=Math.hypot(dx,dy,dz)||1,r=Math.hypot(dy,dz)||1
    const bias=-dx*u/(len*r)
    return [x+r*u/len,y+dy*bias-v*dz/r,z+dz*bias+v*dy/r]
  }
  patch(b,12,52,leather,hide,(u,v)=>{
    const k=TAU*u
    const edge=power(sin(k),.428),facing=power(cos(k),.412)
    return [...P(v,.016*edge,.0045*facing),blend(navy,leather,abs(edge)>.908?.147:.674)]
  },true)
  if(p.fine){
    for(const s of sides){
      const line=Array.from({length:33},(_,i)=>P(i/32,.013*s,.00445))
      piping(b,line,.00077,edge,hide,40)
    }
  }
  p.stitch((x,y,z)=>{
    const attach=1-smooth(.872,.98,y)
    return [1,pocket,attach]
  })
}

function charm(p:Pattern,space:BagSpace,x:number,y:number,r:number,col:number,side:number,cut:number){
  const b=p.b
  const [cx,cy,cz]=space(x,y,.19)
  const tip:Pt=space(.015,.738,.183)
  const middle:Pt=space(.014+.6*x,.729-(.738-y)*.48,.2)
  const top:Pt=[cx,cy+r,cz]
  piping(b,[tip,middle,top],.00159,trim,metal,8)
  if(p.fine){
    for(let j=1;j<6;j++){
      const [u,v,w]=spline([tip,middle,top],j/6)
      p.g.oval(u,v,w,.0022,.0024,.0022,trim,metal,5,3)
    }
  }
  p.g.oval(cx,cy+r,cz,.0043,.004,.0046,edge,metal,6,3)
  patch(b,15,11,col,hide,(u,v)=>{
    const a=TAU*u,t=PI*(.002+.996*v)
    const sx=sin(a)*sin(t),sy=-cos(t),sz=cos(a)*sin(t)
    const blush=blend(col,0xffe6ff,.071+max(0,sy)*.19)
    const pale=1-smooth(-.216,-.096,sy-.056*sx)
    return [cx+sx*r,cy+r*sy,cz+sz*r,blend(blush,0xfff5de,pale*.89)]
  },true)
  for(const j of sides){
    const dx=r*(j*.369+side*.091),dy=r*(.054+j*.035)
    p.g.oval(cx+dx,cy+dy,cz+r*.914,r*.108,r*.163,r*.074,0x363143,0,p.fine?7:5,4)
    if(p.fine)p.g.oval(cx+dx-.013*r,cy+dy+.046*r,cz+r*.988,r*.039,r*.046,r*.032,0xfffefa,0,5,3)
    if(cut===1){
      const tab=p.g.at(cx+.572*j*r,cy+.663*r,cz,.16*j)
      tab.oval(0,0,0,.312*r,.331*r,.251*r,col,hide,9,5)
      tab.oval(0,0,.135*r,.226*r,.229*r,.186*r,0xffddcc,hide,8,4)
    }else if(cut===2){
      p.g.oval(cx+.658*r*j,cy+.913*r,cz,.203*r,.483*r,.213*r,col,hide,9,5)
      p.g.oval(cx+.658*r*j,cy+.913*r,cz+.11*r,.139*r,.366*r,.115*r,0xffdcde,hide,9,5)
    }else if(cut===3){
      const ear:Pt=[cx+.611*r*j,cy+1.214*r,cz]
      p.g.tube([cx+.516*r*j,cy+.591*r,cz],ear,.327*r,.012*r,col,9,hide)
    }
    if(cut)p.g.oval(cx+j*.617*r,cy-.118*r,cz+r*.786,.147*r,.066*r,.043*r,0xf59894,17,6,4)
  }
  if(p.fine){
    piping(b,[[cx-.146*r,cy-.078*r,cz+r],[cx,cy-.131*r,cz+r*.998],
      [cx+.146*r,cy-.078*r,cz+r]],.00086,0x57425a,0,7)
    for(const j of sides)p.g.oval(cx+j*r*.993,cy-.078*r,cz+.13*r,.175*r,.067*r,.086*r,col,17,6,3)
  }
}

function satchel(p:Pattern,seated:boolean,style:SchoolStyle){
  const b=p.b
  const top=.874,bottom=.542
  const at:BagSpace=(x,y,z)=>[
    .252+x+.017*(top-y)/.332+(seated?.024:0),
    y+(seated?.134*(top-y)/.332:0)-.038*z,
    z-.109+.029*(top-y)/.332+(seated?.084:0)]
  const leather=blend(0x525573,style.deep,style.cut?.35:0)
  strap(p,at,seated)
  const panel=[
    [bottom,.051,.135],[.546,.066,.149],[.558,.072,.157],[.595,.073,.158],
    [.679,.071,.155],[.715,.071,.155],[.781,.074,.158],[.84,.073,.157],
    [.861,.068,.153],[.869,.059,.146],[top,.041,.138]
  ]
  const point=(a:number,t:number):Pt=>{
    const [y,w,l]=spline(panel,t)
    const u=power(sin(a),.361),v=power(cos(a),.372)
    const pinch=.0062*(1-smooth(.02,.774,abs(u)))*smooth(.833,1,abs(v))*(1-t)
    return at(w*u,y,(l-pinch)*v)
  }
  patch(b,34,20,navy,hide,(u,t)=>{
    const a=u*TAU
    const broad=abs(sin(a))
    return [...point(a,t),tint(blend(leather,navy,.26+.58*broad),.83+.12*t+.09*cos(a*2))]
  },true)
  for(const end of [0,1]){
    const [x,y,z]=at(0,end?top:bottom,0)
    patch(b,34,3,navy,hide,(u,t)=>{
      const q=point(u*TAU,end)
      return [mix(q[0],x,t*.998),mix(q[1],y,t*.998),mix(q[2],z,t*.998)]
    },true)
  }
  // The front card pocket curves over the gusset. A broad reflective web
  // encircles the satchel underneath its stitched leather strap.
  patch(b,35,4,0x93959e,hide,(u,v)=>{
    const a=u*TAU,t=.427+.083*v
    const [x,y,z]=point(a,t)
    return [x+.0024*sin(a),y,z+.0023*cos(a),v<.17||v>.83?edge:0x95969f]
  },true)
  patch(b,20,16,leather,hide,(u,v)=>{
    const x=u*2-1,y=v*2-1
    return [...at(.074+.0067*(1-y*y)-.0024*x*x,.705+.143*y,.144*x),
      tint(leather,.93+.054*cos(PI*x)+.069*sin(PI*y))]
  })
  const perimeter=(scale:number)=>Array.from({length:29},(_,i)=>{
    const a=TAU*i/28
    const y=power(sin(a),.254),z=power(cos(a),.26)
    return at(.074+.0067*(1-y*y)-.0024*z*z+.002,.705+.14*y*scale,.141*z*scale)
  })
  piping(b,perimeter(1),.0036,navy,hide,37)
  ornamentPin(b,at(.083,.777,.073),PI/2,.177,.031,style)
  if(p.fine){
    piping(b,perimeter(.963),.00122,trim,hide,39)
    const zip:Pt[]=[at(.012,.869,.15),at(.015,.875,.133),at(.013,.88,.074),
      at(.013,.88,-.075),at(.011,.875,-.132),at(.007,.869,-.15)]
    piping(b,zip,.0035,edge,hide,20)
    for(let j=0;j<19;j++){
      const z=.125-.25*j/18
      const [x,y,w]=at(.013,.88,z)
      p.g.box(x,y+.0028,w,.0075,.0016,.00172,trim,metal)
    }
    const pull=at(.014,.884,.074)
    p.g.bevel(...pull,.014,.009,.025,trim,metal,.003)
    piping(b,[pull,at(.025,.895,.065),at(.049,.886,.05)],.0029,trim,metal,6)
  }
  const anchor=at(.014,.765,.161)
  const tab=p.g.at(...anchor)
  tab.bevel(0,-.018,0,.041,.097,.009,navy,hide,.004)
  tab.bevel(0,-.022,.006,.032,.018,.009,trim,metal,.003)
  tab.box(0,-.016,.011,.021,.008,.003,navy,hide)
  if(p.fine){
    for(const s of sides)tab.rod([s*.014,.071,.005],[-s*.014,.046,.005],.00119,edge,hide,5)
    const tag=p.g.at(...at(.012,.627,.162))
    tag.bevel(0,-.042,0,.053,.084,.006,0xb28876,hide,.005)
    tag.box(0,-.036,.003,.044,.071,.003,0xffeed5,cloth)
    tag.box(0,-.028,.006,.03,.008,.001,0x956654,cloth)
    tag.box(0,-.014,.006,.023,.003,.001,0xb0948f,cloth)
  }
  p.stitch(pocket)
  const {cut}=style
  charm(p,at,-.009,.684,.02,[0xf3c92e,0xffb97e,0xffa7b3,0x78d5cf][cut],-1,cut)
  charm(p,at,.026,.637,.028,[0xec93d1,0xf2859c,0x65cfbe,0xc6a0e8][cut],1,cut)
  p.stitch(seated?pocket:charmJoint)
}

export function blueUniform(p:Pattern,seated:boolean,id:number){
  const style=schoolStyle(id)
  tailoring(p,id)
  ribbon(p,false,style)
  skirt(p,seated,style)
  waistband(p,style)
  satchel(p,seated,style)
}
