import type {Pattern} from './streetlife-model'
import {abs,blend,cos,max,min,mix,PI,sin,smooth,TAU,tint,type Pt} from './math'
import {gaussian as bell,loft,patch,piping,power,spline,sweep,type Knot} from './streetlife-curves'
import {shopBloom,shopDye} from './student-shop'
import {trackSleeve} from './student-outfit'
import {knitCloth} from './student-cloth-style'

import {armSkin,legSkin,footSkin} from './student-rig'
import {commonHand,commonArm} from './student-rig-hands'
import {springLeg} from './spring-template'

const skins=[0xffe6d5,0xffe8db,0xffe4d7,shopDye.skin]
const suit=0x454a63,gloves=0x292b49,gold=0xd9b276
const cream=0xffdf9d,porcelain=0xf9f8ff
const fabric=17,leather=19,stripes=23
const palmSkin=2
const knot=(y:number,width:number,depth:number,x:number,z=0):Knot=>[y,width,depth,x,z]
const arc=(n:number,start:number,end:number,sample:(angle:number)=>Pt)=>
  Array.from({length:n+1},(_,i)=>sample(mix(start,end,i/n)))

// The tailor works in the original joint frame. Keep shoulders and ankles
// aligned when the shared fitter changes the height of the entire skeleton.
function pinstripe(p:Pattern,start:number,count:number){
  // Loft supplies an unwrapped UV on both sides of its seam.
  for(let j=start;j<p.b.count;j++)p.b.uv[j*2]*=count
}

function legs(p:Pattern,role:number,s:number,k:number){
  const x=.078*s,b=p.b,skin=skins[role],socks=role===0?cream:porcelain
  // The knee projects in front of the shin. The calf peaks lower on
  // the outside and the ankle bones sit on opposite levels.
  const profile:Knot[]=springLeg.map(([h,w,d,z])=>{
    const mid=smooth(80,240,h)*(1-smooth(435,558,h))
    const bend=bell((h-418)/66),upper=smooth(430,520,h)
    return knot(.001*h,.001*w*(1+.05*mid+.083*upper),.001*d*(1+.057*mid+.12*upper),
      x-s*(.0014*mid+.0021*bend),.001*(z+16*(1-smooth(314,417,h))-10*smooth(444,540,h)))
  })
  const top=[.474,.183,.162,.362][role]
  const sock:Knot[]=[]
  for(let i=0;i+1<profile.length;i++){
    const a=profile[i],q=profile[i+1]
    if(a[0]>=top)break
    sock.push(knot(a[0],a[1]+.002,a[2]+.002,a[3],a[4]))
    if(q[0]>=top){
      const t=(top-a[0])/(q[0]-a[0])
      sock.push(knot(top,mix(a[1],q[1],t)+.002,mix(a[2],q[2],t)+.002,
        mix(a[3],q[3],t),mix(a[4],q[4],t)))
    }
  }
  if(role!==2){
    // A separate upper leg starts inside the rolled stocking welt. This
    // keeps the colour transition clean even after a deep seated bend.
    const last=sock[sock.length-1]
    const upper=[knot(top-.017,last[1]-.004,last[2]-.004,last[3],last[4]),
      ...profile.filter(q=>q[0]>top&&q[0]<.56),knot(.537,.049,.054,x-.001*s)]
    loft(b,upper,skin,palmSkin,28,role===0?17:36,.989,(u,y,z,a,c)=>{
      const outer=a*s,front=max(0,c),back=max(0,-c)
      const patella=.0031*bell((y-.421)/.018)*front**3
      const shin=.0016*bell((y-.312)/.074)*bell((outer-.184)/.29)*front
      const calf=.00151*bell((y-.324+.029*outer)/.042)*back
      const knee=.0014*bell((y-.44+.012*outer)/.012)*outer*outer
      const mark=.19*bell((y-.421)/.031)*front+.117*bell((y-top)/.015)
      return [u+a*knee,y,z+patella+shin-calf,blend(skin,0xeeaa99,mark)]
    })
  }
  loft(b,sock,socks,knitCloth,26,role===0?35:20,.993,(u,y,z,a,c)=>{
    const folds=bell((y-.112)/.037)*.00118*sin(246*y+1.81*a+1.23*c)
    const knee=bell((y-.419+.005*a)/.016)*.0025*max(c,0)
    const ankle=.0017*bell((y-.092-.01*s*a)/.009)*abs(a)
    return [u+(folds+ankle)*a,y,z+(folds+knee)*c,tint(socks,1+folds*12)]
  })
  if(role!==2){
    const cuff=role===0?0xf8c48b:role===1?0xf2effa:porcelain
    const size=role===0?.036:role===1?.029:.019
    const [,rx,rz,xx,zz]=sock[sock.length-1]
    loft(b,[knot(top-size,rx+.0005,rz+.0006,xx,zz),
      knot(top-size+.003,rx+.002,rz+.002,xx,zz),knot(top-.004,rx+.002,rz+.002,xx,zz),
      knot(top,rx+.001,rz+.002,xx,zz),knot(top-.001,rx-.004,rz-.004,xx,zz)],
      cuff,knitCloth,32,8,.985,(u,y,z,a,c,t)=>{
        const rib=.00061*cos(14*Math.atan2(a,c))
        return [u+a*rib,y+role*.0008*c,z+c*rib,tint(cuff,.964+rib*41+.035*t)]
      })
  }else trousers(p,s,x)
  // The uniform includes opaque athletic shorts. Their hems move with
  // each thigh and stay inside the pleats at rest and during a high step.
  if(role!==2){
    const lining=role===0?0xa36f54:role===1?0x354974:0x45323b
    loft(b,[knot(.512,.0477,.0533,x-.002*s),knot(.515,.0505,.0559,x-.002*s),
      knot(.523,.0516,.0567,x-.002*s),knot(.554,.0554,.0606,x-.001*s),
      knot(.609,.0613,.066,x),knot(.692,.068,.0718,x),
      knot(.748,.071,.0753,x),knot(.79,.072,.075,x*.944),knot(.823,.063,.069,x*.856)],
      lining,fabric,22,17,.979,(u,y,z,a,c)=>[u,y,z,tint(lining,.94+.049*c-.15*bell((y-.519)/.003))])
  }
  p.stitch((_,y,z)=>legSkin(k,y,z))
}

function trousers(p:Pattern,s:number,x:number){
  const b=p.b,start=b.count
  // Pressed centre crease and an angled, faced hem above the oxford.
  loft(b,[knot(.132,.044,.045,x),knot(.128,.049,.052,x),knot(.137,.051,.053,x),
    knot(.213,.054,.056,x,-.004),knot(.297,.059,.065,x,-.006),
    knot(.374,.053,.057,x,-.003),knot(.411,.054,.063,x,.004),knot(.429,.056,.062,x,.005),
    knot(.449,.055,.06,x,.003),knot(.514,.063,.067,x),knot(.616,.071,.076,x),
    knot(.692,.076,.084,x),knot(.747,.077,.094,x),knot(.792,.073,.097,x*.929),
    knot(.85,.067,.09,x*.883),knot(.86,.066,.087,x*.87)],
    suit,stripes,36,33,.946,(u,y,z,a,c)=>{
      const fold=.0035*bell((y-.403-.018*a)/.014)-.0026*bell((y-.393-.018*a)/.012)
      const iron=.0028*bell(a/.12)*(1-smooth(.422,.742,y))
      const join=smooth(.66,.775,y),waist=1-.136*smooth(.762,.86,y)
      const waistX=(.069*s+.081*a)*waist
      const waistZ=.107*waist*Math.sqrt(max(0,1-(waistX/(.15*waist))**2))*Math.sign(c)*smooth(.01,.189,abs(c))
      const shade=1+.09*c+.028*a*s+fold*14-.086*bell((y-.134)/.006)
      return [mix(u+fold*a,waistX,join),y-.008*c*(1-smooth(.13,.184,y)),
        mix(z+(fold+iron)*c,waistZ,join),tint(suit,shade)]
    })
  pinstripe(p,start,30)
  if(s<0)return
  // A closed utility wallet with a short woven strap and an enamel snap.
  loft(b,[knot(.542,.071,.076,x),knot(.545,.072,.078,x),
    knot(.56,.073,.08,x),knot(.565,.072,.079,x)],0x292b3c,leather,20,5)
  const bag=p.g.at(.152,.535,.003,PI*.5)
  bag.bevel(0,-.051,.009,.102,.149,.041,0x242632,leather,.012)
  bag.bevel(0,.021,.031,.099,.068,.014,0x373848,leather,.006)
  bag.bevel(0,-.016,.04,.026,.069,.009,0x222432,leather,.004)
  bag.tube([0,.002,.042],[0,.002,.05],.007,.006,gold,9,3)
}

// One last, four distinct upper patterns. A fitted stocking remains visible
// through the instep on both pairs of strapped shoes.
function shoes(p:Pattern,role:number,side:number){
  const b=p.b,x=side*.078
  const strapped=role===0||role===3,loafer=role===1
  const col=[0x36343b,0x775560,0x33374d,0x584752][role]
  const sole=role===1?0x39313c:0x221e28
  const outline=(a:number,scale:number,y:number):Pt=>{
    const s=power(sin(a),loafer?.747:.87),c=power(cos(a),loafer?.755:.88)
    const z=.046+c*.109*scale
    const toe=smooth(.108,.158,z),arch=bell((z-.032)/.032)
    const w=(.052+.003*c)*(1-.171*arch*max(0,-side*s))
    return [x+w*scale*s-side*.004*toe,y+.006*toe,z]
  }
  const lip=(a:number,lift=0):Pt=>{
    const s=sin(a),c=cos(a)
    const rz=strapped?.073:.045,z=(strapped?.026:.004)+rz*c
    return [x+.037*power(s,.91),.077-.013*s*s-.014*c+(strapped?0:.019*max(0,c))+lift,z]
  }
  const soleH=loafer?.023:role===3?.016:.019
  const outsole=[[.048,.001],[.837,.001],[.981,.006],[1,.011],[.998,soleH],[.963,soleH+.003]]
  patch(b,29,9,sole,leather,(u,v)=>{
    const [scale,y]=spline(outsole,v)
    const q=outline(u*TAU,scale,y)
    q[1]+=(role===3?.014*(1-smooth(.012,.045,q[2]))+.006*bell((q[2]-.021)/.023):
      .008*bell((q[2]-.019)/.028))*(1-v)
    return [...q,tint(sole,.76+.42*v)]
  },true)
  const upper=(a:number,t:number):Pt=>{
    const p0=outline(a,.965,soleH),p1=outline(a,.995,.039)
    const p2=outline(a,.947,.055),p3=lip(a)
    const q:Pt=[mix(p2[0],p3[0],.56),mix(p2[1],p3[1],.61)+.009,mix(p2[2],p3[2],.56)]
    const inner:Pt=[mix(x,p3[0],.915),p3[1]-.006,p3[2]*.94]
    return spline([p0,p1,p2,q,p3,inner],t) as Pt
  }
  patch(b,32,17,col,leather,(u,v)=>{
    const a=u*TAU
    return [...upper(a,v),tint(col,.936+.084*cos(a)-.092*bell((v-.82)/.035))]
  },true)
  piping(b,arc(24,0,TAU,a=>lip(a,.001)),.0024,tint(col,.827),leather,25)
  piping(b,arc(24,0,TAU,a=>outline(a,.985,soleH+.001)),.0019,tint(sole,1.36),leather,25)
  patch(b,24,9,role===0?cream:porcelain,fabric,(u,v)=>{
    const a=u*TAU,q=lip(a,-.004)
    return [mix(q[0],x+.026*sin(a),v),mix(q[1],.095,v)+.007*sin(v*PI),
      mix(q[2],.029*cos(a),v)]
  },true)
  if(strapped||loafer){
    const width=role===0?.024:role===3?.01:.029
    const band=(u:number,v:number):Pt=>{
      const a=u*2-1
      return [x+side*.047*a,(strapped?.0985:.106)-(strapped?.049:.038)*a*a-width*.42*v,
        (strapped?.047:.054)+width*v-.01*a*a]
    }
    patch(b,18,6,col,leather,(u,v)=>[...band(u,v),tint(col,.91+.103*sin(v*PI))])
    for(const v of [0,1])piping(b,arc(8,0,1,u=>band(u,v)),.0015,tint(col,.69),leather,11)
    if(role===3){
      const buckle=p.g.at(x+.044*side,.061,.047,side*PI*.5)
      buckle.bevel(0,-.008,0,.019,.017,.005,0x978690,3,.002)
      buckle.box(0,-.005,.003,.012,.01,.002,col,leather)
    }
  }
  if(loafer){
    // A raised penny strap and moccasin apron over a separate tongue.
    patch(b,16,8,col,leather,(u,v)=>{
      const a=u*2-1
      return [x+.034*a,.108-.023*v-.022*a*a-.005*a**6,.034+.061*v+.007*a*a]
    })
    piping(b,arc(22,-1.453,1.453,a=>upper(a,.522)),.0024,tint(col,.74),leather,21)
    piping(b,[[-.015+x,.096,.072],[x,.1,.072],[.015+x,.096,.072]],.002,sole,leather,6)
  }
  if(role===3)loft(b,[knot(0,.029,.023,x,-.026),knot(.002,.033,.026,x,-.026),
    knot(.015,.036,.028,x,-.026),knot(.02,.037,.029,x,-.026)],sole,leather,16,6,.71)
  if(role===2)toeSeam(b,upper)
}
function toeSeam(b:Pattern['b'],at:(a:number,t:number)=>Pt){
  const edge=arc(16,-1.023,1.023,a=>at(a,.623-.3*a*a))
  piping(b,edge,.0016,0x202333,leather,20)
}

function wristTie(p:Pattern){
  // A single gathered blue scrunchie on the hand opposite the shoulder bag.
  patch(p.b,48,11,0x528fcb,fabric,(u,v)=>{
    const a=u*TAU,t=v*TAU,wave=cos(9*a+.44*sin(4*a))
    const r=.034+.007*wave+.013*cos(t)
    return [-.216+r*sin(a),.744+.006*sin(7*a)+(.015+.004*wave)*sin(t),
      r*cos(a),blend(0x4277a8,0x77c2f2,.423+.228*wave+.333*cos(t))]
  },true)
  p.stitch(11)
}

function arm(p:Pattern,role:number,s:number,k:number){
  commonArm(p,s,k,role===2?gloves:skins[role],role===2||role===3)
  if(role===1&&s===-1)wristTie(p)
}

// The four cuts share no sleeve silhouette. A single parametric surface is
// sampled again for every folded binding, decorative knot and embroidered leaf.
type Sleeve=(a:number,t:number,off?:number)=>Pt
function binding(p:Pattern,shape:Sleeve,t:number,col:number){
  patch(p.b,32,6,col,fabric,(u,v)=>{
    const a=TAU*u
    const [k,r]=spline([[0,-.005],[0,.001],[t*.16,.0024],[t*.852,.0024],[t,.001],[t,-.001]],v)
    return shape(a,k,r)
  },true)
}
function shoulder(p:Pattern,k:number){
  p.stitch((x,y,z)=>armSkin(k,x,y,z,true))
}

function peachSleeve(p:Pattern,s:number,k:number){
  const b=p.b,orange=0xffbf7d,edge=0xdb854e
  const rows=[ [1.003,.041,.047,.19],[1.027,.043,.048,.19],[1.04,.054,.056,.187],
    [1.068,.061,.065,.185],[1.107,.062,.063,.179],[1.141,.054,.059,.17],
    [1.161,.043,.045,.154],[1.175,.023,.026,.142],[1.18,.003,.004,.132] ]
  const shape:Sleeve=(a,t,offset=0)=>{
    const [y,w,d,x]=spline(rows,t)
    const fold=.00353*sin(8*a+14*y)*bell((t-.278)/.187)+.002*sin(3*a-2*t)*bell((t-.54)/.173)
    return [s*x+(w+fold+offset)*sin(a),y+.008*s*sin(a)*bell(t/.183),(d+fold+offset)*cos(a)]
  }
  patch(b,32,22,0xfffaf7,fabric,(u,t)=>shape(u*TAU,t),true)
  binding(p,shape,.124,orange)
  // Two little tied loops sit over each outer seam, with two folded ends.
  const origin=shape(.903*s,.082,.005)
  const f=p.g.at(...origin,s*.794)
  for(const d of [-1,1]){
    const tail=(u:number,t:number):Pt=>{
      const a=2*u-1
      return f.p(s*d*(.004+t*.021+a*(.005+.005*t)),-t*.026+.005*a*t,.006+.005*sin(t*PI))
    }
    patch(b,6,7,orange,fabric,(u,t)=>tail(u,t))
    piping(b,[tail(0,1),tail(.5,1),tail(1,1)],.00138,edge,17,5)
    const loop=arc(9,0,PI,t=>f.p(d*s*(.003+.021*sin(t)),.01*sin(t)+.008*sin(2*t),.003+.003*cos(2*t)))
    piping(b,loop,.004,edge,17,15)
    piping(b,loop.map(([x,y,z])=>[x+.001*s,y,z+.0015]),.0035,orange,17,14)
  }
  const top=arc(12,0,TAU,t=>f.p(.007*sin(t),.015-.015*cos(t),.004))
  piping(b,top,.0025,edge,17,18)
  f.oval(0,0,.007,.008,.009,.006,orange,fabric,8,5)
  shoulder(p,k)
}

function blueSleeve(p:Pattern,s:number,k:number){
  const rows=[[1.064,.064,.068,.179],[1.087,.064,.066,.177],[1.12,.058,.061,.173],
    [1.149,.047,.05,.161],[1.17,.038,.04,.145],[1.18,.021,.021,.129],[1.186,.006,.007,.118]]
  const shape:Sleeve=(a,t,r=0)=>{
    const [y,w,d,x]=spline(rows,t)
    const fold=.0027*sin(5*a+4*t)*bell(t/.43)
    return [s*x+(w+r+fold)*sin(a),y+.037*sin(a)*s*(1-t)**2,(d+r+fold)*cos(a)]
  }
  patch(p.b,28,17,0x78bdec,fabric,(u,t)=>shape(u*TAU,t),true)
  binding(p,shape,.066,0xf1c987)
  piping(p.b,arc(23,0,TAU,t=>shape(t,.068,.001)),.001,0xc7a675,17,28)
  shoulder(p,k)
}

function jacketSleeve(p:Pattern,s:number,k:number){
  const b=p.b,start=b.count
  const rows:Knot[]=[knot(.742,.033,.036,s*.216),knot(.741,.043,.044,s*.216),
    knot(.752,.044,.045,s*.214),knot(.833,.045,.048,s*.202),
    knot(.89,.045,.047,s*.193),knot(.919,.044,.047,s*.19,-.004),
    knot(.941,.045,.049,s*.19,-.003),knot(.968,.046,.049,s*.19),
    knot(1.03,.049,.055,s*.187),knot(1.09,.054,.057,s*.179),
    knot(1.14,.054,.054,s*.171),knot(1.167,.043,.041,s*.159),
    knot(1.18,.021,.024,s*.141),knot(1.181,.003,.004,s*.129)]
  loft(b,rows,suit,stripes,28,34,.979,(x,y,z,a,c)=>{
    const fold=.0044*bell((y-.908+.026*c-.019*a*s)/.014)
      -.0032*bell((y-.923+.018*c-.013*a*s)/.013)+.0023*bell((y-.958+.021*a*s)/.013)
    return [x+fold*a,y,z+fold*c,tint(suit,.979+.074*c+fold*11)]
  })
  pinstripe(p,start,19)
  loft(b,[knot(.729,.026,.028,s*.216),knot(.73,.037,.036,s*.216),
    knot(.741,.039,.04,s*.216),knot(.754,.038,.04,s*.214)],porcelain,fabric,20,6)
  for(let j=0;j<2;j++){
    const f=p.g.at((.253-.003*j)*s,.771+j*.023,-.013,s*PI*.5)
    f.tube([0,0,-.013],[0,0,.004],.007,.006,gold,9,3)
  }
  shoulder(p,k)
}

function shopSleeve(p:Pattern,s:number,k:number){
  const b=p.b,d=shopDye
  // Flared elbow-length red sleeves. Reversing the first course turns a
  // dark facing back into the broad opening instead of exposing a hard cap.
  const rows=[[.93,.079,.083,.197],[.945,.078,.08,.196],[.982,.067,.069,.19],
    [1.027,.058,.063,.187],[1.061,.056,.061,.184],[1.107,.062,.06,.174],
    [1.144,.056,.056,.161],[1.166,.042,.04,.15],[1.177,.022,.023,.137],[1.182,.004,.004,.127]]
  const shape:Sleeve=(a,t,r=0)=>{
    const [y,w,h,x]=spline(rows,t)
    const crease=bell((t-.244-.066*cos(a))/.077)
    const fold=.0032*sin(6*a+4*t)*bell((t-.165)/.31)+.004*crease-.003*bell((t-.418+.032*sin(a))/.051)
    return [s*x+(w+fold+r)*sin(a),y+.011*s*sin(a)*(1-t)**2,(h+r+fold)*cos(a)]
  }
  patch(b,34,31,d.red,fabric,(u,t)=>{
    const a=u*TAU,shade=1+.05*cos(a)-.163*bell((t-.295-.059*cos(a))/.064)
    return [...shape(a,t),tint(d.red,shade)]
  },true)
  patch(b,30,5,d.dark,fabric,(u,t)=>shape(u*TAU,t*.231,-.003-.002*t),true)
  binding(p,shape,.117,d.dark)
  if(s===1){
    // Wrap the two white sprays across the front, outside and back of
    // the sleeve. The flower centres follow each cross section's radius.
    const curve=(a:number,t:number,x=0,y=0,r=.0025):Pt=>
      shape(a+x/.072,t+y/.269,r)
    const branch=(base:number,level:number,phase:number,count:number)=>{
      const angle=(u:number)=>base+u*2.316
      const h=(u:number)=>level+.053*sin(5.09*u+phase)+.118*u
      const line=arc(22,0,1,u=>shape(angle(u),h(u),.003))
      piping(b,line,.0025,d.flower,fabric,25)
      for(let i=0;i<count;i++){
        const u=(i+.55)/count,a=angle(u),t=h(u),dir=i%2===0?1:-1
        const leaf=(x:number,v:number):Pt=>curve(a,t,.023*v+.007*x,.035*v*dir-.007*x,.0037)
        patch(b,5,7,d.flower,fabric,(x,v)=>{
          const w=(2*x-1)*(.103+.926*sin(PI*v))
          return [...leaf(w,v),blend(d.flower,d.shade,.21*(1-x)+.59*(1-v))]
        })
        if(i%2===0){
          const turn=dir*.074
          p.g.oval(...shape(a,t,.004),.004,.004,.004,d.flower,fabric,7,3)
          shopBloom(p,(x,y)=>curve(a,t+turn,x,y,.005),i%4?.017:.023,a*.72)
        }
      }
    }
    branch(.031,.257,-.9,5)
    branch(-.23,.529,.66,5)
    shopBloom(p,(x,y)=>curve(.67,.482,x,y,.005),.027,.25)
  }
  shoulder(p,k)
}

export function referenceLimbs(p:Pattern,role:number,outfit=0){
  for(const s of [-1,1]){
    const k=s<0?7:13
    legs(p,role,s,k)
    const start=p.b.count
    shoes(p,role,s)
    p.fitFoot(start,s)
    p.stitch((_,y,z)=>footSkin(k,z))
    arm(p,role,s,k)
    if(outfit===2)trackSleeve(p,role,s,k)
    else if(role===0)peachSleeve(p,s,k)
    else if(role===1)blueSleeve(p,s,k)
    else if(role===2)jacketSleeve(p,s,k)
    else shopSleeve(p,s,k)
    commonHand(p,s,k,role===2?gloves:skins[role],role===2)
  }
}
