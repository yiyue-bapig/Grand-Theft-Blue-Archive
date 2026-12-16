import type {Pattern} from './streetlife-model'
import {abs,blend,cos,hypot,max,min,mix,PI,sin,smooth,TAU,tint,type Pt} from './math'
import {gaussian,loft,patch,piping,power,spline,sweep,type Knot} from './streetlife-curves'
import {badgeJoint,tieJoint} from './student-rig'
import {studentNeck} from './student-head-form'
import {ornamentPin,schoolStyle,silkCloth,type SchoolStyle} from './student-cloth-style'

// The ochre edging and pearl-white blouse continue across the sleeve seams.
const linen=0xfffaf7,saffron=0xffe5a7,amber=0xffb678,orange=0xf59c61
const shaded=0xbc6942,braid=0xe58e50,ivory=0xfff4d7,cloth=17
const sides=[-1,1]
const ring=(y:number,w:number,r:number,x=0,z=0):Knot=>[y,w,r,x,z]

function pleats(p:Pattern,seated:boolean,style:SchoolStyle){
  // A separate pattern piece per pleat keeps the inset crease at all
  // LODs even when the moving surface drops to three columns per panel.
  const count=12,b=p.b
  const at=(i:number,u:number,t:number):Pt=>{
    const th=TAU*(i+u-.49-.108*sin(PI*u)*(1-t))/count+.034*t
    const x=sin(th),z=cos(th)
    const fold=(.0131-.0262*gaussian(min(u,1-u)/(u<.5?.086:.154))-.0028*sin(PI*u))*(1-t)
    const fall=(.0065*cos(th*3+.32+.49*style.cut)+.004*sin(th*5)-.0029*sin(u*PI))*(1-t)
    if(seated){
      // Bend over the knees, then taper into the waist at the back. Seated
      // geometry is bound to the pelvis so the hem stays above the seat.
      const ease=smooth(.04,.49,t)
      const reach=smooth(.28,.97,t),front=smooth(-.36,.91,z)
      const width=.213-.019*ease-.072*reach
      const frontZ=.446-.038*ease-.311*reach
      const backZ=.14-.046*reach
      const y=mix(.699+.076*t+.062*reach,.681+.108*ease+.041*reach,front)+fall
      return [power(x,.708)*(width+fold),y+ease*fold*front,
        mix(-backZ,frontZ,.5+.5*power(z,.612))+z*fold*(1-ease)]
    }
    return [x*(.238-.137*t+.035*t*t+fold),.502+.325*t+fall,
      z*(.191-.13*t+.033*t*t+fold)]
  }
  for(let i=0;i<count;i++){
    const orangeEdge=(seated?.104:.087)*[1,.92,.89,.95][style.cut]
    const facing=blend(amber,style.trim,style.cut?.48:0)
    for(const [a,c,col,rows]of [[0,orangeEdge,facing,4],[orangeEdge,1,saffron,seated?14:9]]){
      patch(b,9,rows,col,cloth,(u,v)=>{
        const t=mix(a,c,v)
        const shadow=.198*gaussian(min(u,1-u)/(u<.5?.086:.161))+.107*gaussian((t-.457)/.069)
        const thread=style.cut&&a===0?gaussian((v-.75)/.108)*.71:0
        return [...at(i,u,t),tint(blend(col,style.light,thread),1.018-.05*u-shadow)]
      })
    }
    // Fold the cloth back under the round hem. The warm opaque lining
    // spans each bottom pleat and follows the same split skirt bones.
    patch(b,9,3,0xd1824c,cloth,(u,v)=>{
      const [x,y,z]=at(i,u,0)
      return [x*(1-.046*v),y-.0036*sin(PI*v)+.004*v,z*(1-.045*v)]
    })
    if(!seated){
      patch(b,6,3,0xe1b56f,cloth,(u,v)=>{
        const [x,y,z]=at(i,u,0)
        return [x*mix(.965,.018,v),y+.002+.037*v,z*mix(.965,.018,v)]
      })
    }
  }
  if(seated)p.stitch(0)
  else p.skirt()
}

const body:Knot[]=[
  ring(.862,.147,.109),ring(.88,.144,.107),ring(.902,.141,.105),
  ring(.94,.14,.104),ring(.998,.144,.106,0,.001),ring(1.047,.148,.108,0,.003),
  ring(1.098,.151,.105,0,.004),ring(1.14,.152,.094),ring(1.166,.145,.085),
  ring(1.182,.126,.077),ring(1.194,.104,.068),ring(1.201,.074,.059),ring(1.205,.044,.042)
]
function tunic(p:Pattern,seated:boolean,style:SchoolStyle){
  const b=p.b
  studentNeck(p,0)
  // Fabric converges around the right-side waist fastener; the three soft
  // diagonals are sewn into the surface rather than painted shadow strokes.
  loft(b,body,linen,cloth,48,36,.944,(x,y,z,s,c)=>{
    const a=Math.atan2(s,c)
    const near=gaussian((a-1.029)/.99)*gaussian((y-.896)/.178)
    const gathers=.0031*sin(7*a+2*y)*gaussian((y-.939)/.156)
    const seam=abs(s)*(.0028*sin(13*a-1.851)*gaussian((y-.831)/.121)
      +.0027*sin(16*a+.918)*gaussian((y-1.123)/.074))
    const fold=(.0038*gaussian((y-.853+.086*(a-1.15))/.015)
      -.0031*gaussian((y-.878+.068*(a-1.15))/.014)
      +.0027*gaussian((y-.849-.099*(a-1.24))/.018))*near
    const armpit=gaussian((abs(a)-.873)/.44)
    const dart=.0035*armpit*(gaussian((y-1.117-.053*abs(s))/.013)-gaussian((y-1.105-.052*abs(s))/.013))
    const r=(seam+gathers+fold+dart)*smooth(.862,.889,y)
    const blush=blend(linen,0xdecfe5,(gaussian((y-1.162)/.056)*.28+.061*(1+c)
      +.152*armpit*gaussian((y-1.044+.058*abs(s))/.032))*smooth(.862,.91,y))
    return [x+s*r,y,z+c*r,tint(blush,1+r*7)]
  })
  p.stitch((_,y)=>[0,1,smooth(.862,.951,y)])
  // A flared lower panel covers the skirt waist. A small split and a folded
  // orange binding stay in register as the legs move or the wearer sits.
  const cut=(u:number,t:number):Pt=>{
    const a=TAU*u,s=sin(a),c=cos(a)
    const side=smooth(.82,1,s),slit=gaussian((a-1.244)/.072)
    const lift=(.012*side+.073*slit-.007*c+.004*sin(3*a))*(1-t)
    const front=smooth(-.387,.985,c),rear=1-smooth(-.98,-.15,c)
    const fold=.004*sin(9*a+.21)*(.74+abs(s)*.33)*(1-t)
    const ease=(1-t)*(1-.334*t)
    // Sitting brings the outer pleats round the hips. Keep the side seam
    // wide and release the back panel with the front over the knees.
    const width=.147+.056*ease+fold
    const depth=.109+((seated?.23:.17)-.109)*ease+fold-.009*rear*(seated?1-t:0)
    const y=mix(seated?.769+.061*front:.642,.862,t)+lift*(seated?.373:1)
    return [power(s,.944)*width,y,power(c,.944)*depth+(seated?.074*(1-t):0)]
  }
  for(const [from,to,col,n] of [[0,.042,blend(amber,style.trim,.7),3],[.042,1,linen,13]]){
    patch(b,48,n,col,cloth,(u,v)=>{
      const t=mix(from,to,v)
      return [...cut(u,t),tint(col,1+(-.009+.019*sin(u*TAU*9)-.065*gaussian((u-.19)/.017))*(1-t))]
    },true)
  }
  if(seated)p.stitch(0)
  else p.skirt()
}

function collarAndTie(p:Pattern,style:SchoolStyle){
  const b=p.b
  const accent=style.cut?style.trim:orange
  const border=style.cut?style.deep:shaded
  // Each collar leaf rolls into the standing band at the back of the neck.
  for(const s of sides){
    const point=(u:number,t:number):Pt=>{
      const a=t*PI
      const down=gaussian((t-.165)/.158)
      const v=1-u,roll=.007*sin(PI*u)
      const radius=.049+.029*v+.013*down*v+roll
      const width=.048+(.082+.022*down)*v+roll
      const y=1.186-.017*down+.021*gaussian(t/.06)
      return [s*width*sin(a),mix(y,1.225-.003*cos(a),u),radius*cos(a)]
    }
    patch(b,9,29,saffron,cloth,(u,t)=>[...point(u,t),blend(0xe99961,saffron,.968-.47*u**4)])
    piping(b,Array.from({length:19},(_,i)=>point(1,i/18)),.0022,orange,cloth,28)
    piping(b,Array.from({length:19},(_,i)=>point(0,i/18)),.0027,style.trim,cloth,26)
    if(style.cut){
      const line=Array.from({length:21},(_,i)=>{
        const [x,y,z]=point(.186,i/20)
        return [x+.0011*s,y+.0008,z+.0004] as Pt
      })
      piping(b,line,.00156,style.light,cloth,28)
    }
  }
  const knot=[
    ring(1.139,.012,.009,0,.106),ring(1.149,.02,.015,0,.107),
    ring(1.173,.029,.023,0,.089),ring(1.191,.019,.016,0,.075),ring(1.199,.003,.004,0,.065)
  ]
  loft(b,knot,accent,silkCloth,18,11,.67,(x,y,z,u,c)=>[x,y,z,tint(accent,.947+.09*c-.094*u)])
  p.stitch(1)
  const blade=(u:number,t:number):Pt=>{
    const w=.014+.032*smooth(.04,.75,t)
    const point=t**4*(.032*abs(u)-.008*u)
    return [u*w+[-.018,-.012,-.007,-.021][style.cut]*t*t,1.157-.129*t+point,
      .106+.021*sin(t*PI*.905)+.015*t+.004*gaussian(u/.35)-.0032*u*u]
  }
  patch(b,16,16,accent,silkCloth,(u,t)=>{
    const a=u*2-1
    return [...blade(a,t),blend(style.cut?border:0xde7d50,style.cut?tint(accent,1.095):0xffbd82,
      min(1,.741+.242*sin(PI*(t-.061))-.136*a))]
  })
  for(const s of sides){
    // The white chevron is inset from the seam and follows both fabric folds.
    patch(b,9,3,0xfffbeb,cloth,(u,v)=>{
      const [x,y,z]=blade(s*u*.945,.774+.043*u+.059*v)
      return [x,y,z+.0016]
    })
    piping(b,Array.from({length:11},(_,i)=>blade(s,i/10)),.00146,border,cloth,15)
    piping(b,Array.from({length:6},(_,i)=>blade(s*i/5,1)),.0015,border,cloth,8)
  }
  p.stitch((_,y)=>[1,tieJoint,1-smooth(1.108,1.15,y)])
}

// Pairs of cord loops sit astride the diagonal front seam. Turn each clasp
// outwards on the shoulder tangent, then pinch both leaves into a central bead.
function frog(p:Pattern,at:Pt,angle:number,lean:number,size:number,trefoil=false){
  const b=p.b,f=p.g.at(...at,angle)
  const pt=(x:number,y:number,z:number):Pt=>f.p((x*cos(lean)-y*sin(lean))*size,
    (y*cos(lean)+x*sin(lean))*size,z*size)
  for(let j=0;j<(trefoil?3:2);j++){
    const a=j*(trefoil?TAU/3:PI)
    const flow:Knot[]=[]
    for(let i=0;i<=10;i++){
      const u=i/10,v=u*TAU,r=sin(PI*u)
      const x=.0073*sin(v)*r**.5,y=.021*r
      const q=pt(x*cos(a)+y*sin(a),y*cos(a)-x*sin(a),.0021+.0013*sin(v))
      flow.push([...q,.00257*size,.00225*size])
    }
    sweep(b,flow,amber,cloth,6,13,[0,0,1],(s,c,t,x,y,z)=>[x,y,z,blend(braid,ivory,.29+.28*c)])
  }
  const [x,y,z]=pt(0,0,.004)
  p.g.oval(x,y,z,.0055*size,.0058*size,.0057*size,orange,cloth,8,5)
  if(p.fine){
    const v=pt(-.001,.001,.0091)
    p.g.oval(...v,.002,.002,.0015,ivory,3,6,4)
  }
}
function clasp(p:Pattern){
  const seam:Pt[]=[[-.011,1.175,.088],[-.034,1.161,.092],[-.065,1.149,.091],
    [-.097,1.132,.083],[-.119,1.116,.075],[-.135,1.092,.06],[-.143,1.073,.042]]
  piping(p.b,seam,.0031,braid,cloth,21)
  piping(p.b,seam.map(([x,y,z])=>[x,y+.0031,z+.0018]),.0023,saffron,cloth,21)
  frog(p,[-.063,1.151,.093],-.26,-.379,.983)
  frog(p,[-.1,1.131,.087],-.551,-.397,1)
  p.stitch(1)
  frog(p,[.126,.857,.064],.98,.095,1.186,true)
  p.stitch((_,y)=>[0,1,smooth(.862,.951,y)])
}

// The enamel name badge is a single rigid part. Draw the three seal-script
// characters directly on its metal face so they survive without a text atlas.
const sealGlyphs=[
  [[1,4,1,10,10,10,10,4],[5.5,1,5.5,10]],
  [[.5,1,2.1,2.5],[.3,4,1.9,5.4],[.4,10.2,2.3,7.3],[5,.3,3.2,3.3],
   [4,1.9,10.6,1.9],[3.1,6.6,11,6.6],[5,3.8,3.9,9.2,10.8,9.2],
   [4.8,3.8,9.7,3.8,9,10.4,7.6,10.5],[6.3,4.9,7.4,5.7],[6,7.3,7.1,8.2]],
  [[3,.4,.65,4,3.2,3.9],[4.1,2.7,.99,7,4.1,6.6],[.5,10,4.2,8.9],[4.8,1.4,10,1.4,7.4,4,4.7,5.2],
   [7.4,3.8,10.8,5.7],[4.9,6.5,10.1,6.5],[7.5,6.4,7.5,10.1],[4.2,10.1,10.9,10.1]]
]
function badge(p:Pattern,seated:boolean,style:SchoolStyle){
  const [x,y,z]=seated?[.198,.763,.378]:[.154,.609,.162]
  const f=p.g.at(x,y,z,seated?.793:.481)
  const tilt=seated?-.068:.119
  const pt=(u:number,v:number,h:number):Pt=>f.p(u*cos(tilt)-v*sin(tilt),v*cos(tilt)+u*sin(tilt),h)
  const panel=(x:number,y:number,w:number,h:number,c:number,d:number,k=cloth)=>{
    p.g.quad(pt(x,y,d),pt(x+w,y,d),pt(x+w,y+h,d),pt(x,y+h,d),c,k)
  }
  panel(-.039,-.057,.078,.114,shaded,-.003)
  panel(-.039,-.057,.078,.114,style.trim,.003)
  panel(-.0368,-.047,.0736,.101,0xfffef7,.00333)
  for(const s of sides){
    p.g.quad(pt(.039*s,-.057,-.003),pt(.039*s,.057,-.003),pt(.039*s,.057,.003),pt(.039*s,-.057,.003),braid,cloth)
    p.g.quad(pt(-.039,.057*s,-.003),pt(.039,.057*s,-.003),pt(.039,.057*s,.003),pt(-.039,.057*s,.003),braid,cloth)
  }
  panel(-.016,.037,.032,.0068,0x905039,.00366)
  const stamp=style.cut?style.deep:0xe4814d,n=p.fine?36:12
  const point=(i:number,r:number)=>pt(cos(i*TAU/n)*r,sin(i*TAU/n)*r-.005,.00394)
  for(let i=0;i<n;i++){
    p.g.quad(point(i,.0288),point(i+1,.0288),point(i+1,.0265),point(i,.0265),stamp,cloth)
  }
  if(p.fine){
    for(let i=0;i<3;i++){
      const bx=i===0?-.0206:i===1?.0009:-.0103,by=i<2?.0139:-.0069
      for(const chain of sealGlyphs[i]){
        for(let j=2;j<chain.length;j+=2){
          const dx=chain[j]-chain[j-2],dy=chain[j+1]-chain[j-1]
          const inv=.54/hypot(dx,dy)
          const P=(a:number,e:number):Pt=>pt(
            bx+.00174*(chain[j-2]+dx*a+dy*inv*e),by-.001742*(chain[j-1]+dy*a-dx*inv*e),.00416)
          p.g.quad(P(-inv*.61,-1),P(1+inv*.61,-1),P(1+inv*.61,1),P(-inv*.61,1),stamp,cloth)
        }
      }
    }
  }else{
    panel(-.017,.001,.013,.011,stamp,.004)
    panel(.004,.001,.013,.011,stamp,.004)
    panel(-.008,-.019,.016,.013,stamp,.004)
  }
  if(seated)p.stitch(0)
  else p.stitch(badgeJoint)
  return pt(0,.041,.006)
}

function ribbon(p:Pattern,seated:boolean,style:SchoolStyle){
  const b=p.b
  const corner=seated?[.172,.844,.148] as Pt:[.145,.728,.117] as Pt
  const [x,y,z]=corner
  for(const s of sides){
    const strand:Pt[]=[[.126+s*.003,.857,.063],[.135+s*.009,mix(.857,y,.493),mix(.063,z,.55)],[x+s*.015,y,z]]
    piping(b,strand,.00281,braid,cloth,11)
  }
  if(seated)p.stitch(0)
  else p.stitch((_,h)=>[0,5,1-smooth(y,.857,h)])
  for(const side of sides){
    // A turned silk loop, gathered where it meets the central stitched band.
    patch(b,9,15,style.trim,silkCloth,(u,v)=>{
      const t=sin(PI*v),edge=u*2-1,w=.011+.018*t
      const dx=.008+t*(.064-.009*edge**4)
      const depth=.014*sin(TAU*v)+.004*t+.0026*sin(edge*4.4)
      return [x+side*dx*.874+depth*.488,y+edge*w+side*.018*t-.008*t,
        z-side*dx*.488+depth*.874,tint(style.trim,.943+.103*cos(v*PI)+.075*edge)]
    })
    const knots:Knot[]=seated?
      [[x,y,z,.012,0],[.211,.843,.213,.013,.024],[.24,.798,.278,.017,.27],
       [.251,.734,.307,.017,.31],[.257,.634,.326,.014,.48]]:
      [[x,y,z,.011,.455],[.173,.671,.122,.014,.526],[.189,.59,.132,.018,.569],
       [.206,.485,.146,.018,.422],[.199,.375,.17,.016,.608]]
    const trail=(u:number,v:number,lift:number):Pt=>{
      const [a,h,c,r,rot]=spline(knots,v)
      const edge=u*2-1,fold=.0035*sin(edge*PI)*sin(v*PI)+lift
      const flutter=.009*sin(PI*v)*sin(TAU*v+side*.9+.4*style.cut)
      return [a+side*.024*v+cos(rot)*r*edge+sin(rot)*fold+flutter,
        h+v*(side>0?.038:-.011)+.014*v**5*edge,
        c-sin(rot)*r*edge+cos(rot)*fold+side*.003*v+.41*flutter]
    }
    patch(b,8,19,style.trim,silkCloth,(u,v)=>[...trail(u,v,0),tint(style.trim,.984-.17*abs(2*u-1)**4-.09*cos(v*TAU))])
    patch(b,8,3,style.cut?style.light:orange,silkCloth,(u,v)=>trail(u,.918+.079*v,.0013))
  }
  p.g.oval(x,y,z,.0175,.016,.016,style.cut?style.deep:orange,silkCloth,12,7)
  ornamentPin(b,[x+.007,y,z+.014],.481,-.136,.021,style)
  if(seated)p.stitch(0)
  else p.stitch((_,h)=>[5,badgeJoint,.76*(1-smooth(.396,.699,h))])
  const end=badge(p,seated,style)
  for(const side of sides){
    const points:Pt[]=[corner,[x+side*.008,mix(y,end[1],.58),mix(z,end[2],.5)+.009],[end[0]+side*.006,end[1],end[2]]]
    piping(b,points,.0029,shaded,cloth,11)
  }
  if(seated)p.stitch(0)
  else p.stitch(badgeJoint)
}

export function goldenUniform(p:Pattern,seated:boolean,id:number){
  const style=schoolStyle(id)
  pleats(p,seated,style)
  tunic(p,seated,style)
  collarAndTie(p,style)
  clasp(p)
  ribbon(p,seated,style)
}
