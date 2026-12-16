import type { Build } from './geometry'
import { abs, blend, cos, max, mix, PI, sin, smooth, TAU, tint, type Pt } from './math'
import { gaussian, loft, patch, piping, power, spline, sweep } from './streetlife-curves'
import type { Pattern } from './streetlife-model'
import {carryJoint,tieJoint} from './student-rig'
import {carryLoop} from './people-carry'
import {studentNeck} from './student-head-form'
import {silkCloth} from './student-cloth-style'

const sides=[-1,1]
const cloth=17, leather=19, metal=3, striped=23
const suit=0x454a63, shade=0x353953, lapel=0x555a73, welt=0x2b2d43
const white=0xf4f3fb, fold=0xd6d6e7, web=0x30313b, ink=0x1b1c29
const brass=0xe2c285, satin=0xfbdfa4, steel=0xb5bacf, smoke=0x71768b
const enamel=[0xe4cd9b,0xe8ad84,0x93cade,0xdaa9b8]

// Shirt and webbing share a cut, so the buckled bands stay on the shirt
// through the full range of spine rotation. All dimensions are in bind space.
function shirt(y:number){
  const neck=smooth(1.13,1.205,y),rise=gaussian((y-.89)/.029)
  const w=.13+.018*smooth(.952,1.093,y)+rise*.004-.094*neck
  const d=.104+.004*smooth(.92,1.044,y)+rise*.003-.056*neck
  return [w,d]
}
function front(x:number,y:number,h=0):Pt{
  const [w,d]=shirt(y)
  return [x,y,h+d*Math.sqrt(max(.01,1-(x/w)**2))]
}
function bands(p:Pattern){
  const {b,g}=p
  patch(b,38,29,white,cloth,(u,v)=>{
    const y=.85+.355*v,[w,d]=shirt(y),a=u*TAU,s=sin(a),c=cos(a)
    const wrinkle=gaussian((y-.899-.026*c*s)/.033)
    const crease=gaussian((y-.906-.044*abs(s))/.013)*gaussian((abs(s)-.46)/.317)
    const delta=wrinkle*(.0023*sin(11*a+y*24)+.0019*sin(6*a-38*y))-.002*crease
    const shadow=.105*smooth(.46,.79,abs(s))+.071*gaussian((y-.955)/.014)+.087*crease
    const shade=1+delta*13-.095*smooth(1.122,1.191,y)-.055*gaussian((y-.862)/.022)-shadow
    return [s*(w+delta),y,c*(d+delta),tint(white,shade)]
  },true)
  patch(b,4,15,fold,cloth,(u,v)=>front(.003+.004*u,.871+.268*v,.0032))
  for(const s of sides){
    // Flat shoulder web with a turned edge; its ends go under the lapel.
    patch(b,6,15,web,leather,(u,v)=>{
      const x=s*(.077+.016*v+.031*(1-smooth(.01,.21,v)))+.015*(u-.5)
      return [...front(x,.932+.211*v,.0057),u<.12||u>.88?ink:web]
    })
  }
  // Project pressed folds onto the curved shirt so a long dart never
  // tunnels through the waist or floats off the sides when seen in profile.
  for(const s of sides){
    const dart=(x:number,y:number,x1:number,y1:number,x2:number,y2:number,hue:number)=>{
      const point=(u:number,end:boolean)=>front(s*mix(x,end?x1:x2,u),mix(y,end?y1:y2,u),.0058)
      const n=p.fine?5:2
      g.tri(point(0,false),point(1/n,true),point(1/n,false),hue,cloth)
      for(let i=1;i<n;i++)g.quad(point(i/n,true),point((i+1)/n,true),
          point((i+1)/n,false),point(i/n,false),hue,cloth)
    }
    dart(.023,.871,.083,.898,.082,.919,0xd8d8e8)
    dart(.063,.871,.086,.902,.087,.89,0xc4c5dd)
    dart(.029,1.054,.074,1.085,.06,1.087,0xdad9eb)
    dart(.042,1.005,.082,.99,.082,.968,0xd3d4e6)
  }
  for(const y of [.963,1.087]){
    patch(b,20,5,web,leather,(u,v)=>{
      const x=(u-.5)*.245
      return [...front(x,y+.018*v-.004*(x/.123)**2,.0078+.001*sin(PI*v)),v===0||v===1?ink:web]
    })
    const tab=(x:number,t:number,h=0)=>front(x,y+t,.011+h)
    g.quad(tab(.008,0),tab(.039,0),tab(.048,.009),tab(.039,.018),0x41424b,leather)
    g.tri(tab(.008,0),tab(.039,.018),tab(.008,.018),0x41424b,leather)
    const [x,a,z]=tab(.036,.009,.001)
    g.tube([x,a,z],[x,a,z+.0026],.0038,.0031,ink,8,metal)
  }
  p.stitch((_,y)=>[0,1,smooth(.865,.942,y)])
}

function collar(p:Pattern,cut:number){
  const {b,g}=p
  studentNeck(p,2)
  loft(b,[[1.174,.078,.071,0,0],[1.189,.074,.068,0,0],[1.209,.056,.057,0,0],
    [1.211,.044,.047,0,0]],fold,cloth,28,8)
  for(const s of sides){
    // Fold-down collar points with a contrasting undercollar and pin.
    const a:Pt=[s*.002,1.184,.077],d:Pt=[s*.047,1.199,.048]
    const e:Pt=[s*.077,1.17,.072],f:Pt=[s*.043,1.128,.111]
    g.quad(a,f,e,d,white,cloth)
    const edge:Pt=[s*.043,1.125,.109]
    g.tri(a,edge,f,0xb8bbd2,cloth)
    g.tri(f,edge,e,0xb8bbd2,cloth)
    g.tube([s*.045,1.138,.102],[s*.045,1.138,.109],.0039,.003,brass,8,metal)
  }
  // Tie has a folded ridge, a pointed blade, a raised knot and a return
  // on the clip. Lift the blade clear of the two harness buckles.
  p.stitch(1)
  const tie=[0x34354d,0x383055,0x2f475d,0x523750][cut]
  // Both sides follow one pressed ridge. The clip pins the upper part,
  // leaving just the pointed tip free to swing against the shirt.
  const blade=(a:number,v:number,raise=0):Pt=>{
    const y=.899+.023*abs(a)*(1-v)**9+.248*v
    const x=(.025-.011*v)*a-.006*gaussian((v-.29)/.35)+.0028*sin(cut*2)*(1-v)
    const z=front(x,y)[2]+.018+.0033*(1-abs(a))+.0032*sin(PI*v)
    return [x,y,z+raise]
  }
  patch(b,10,19,shade,silkCloth,(u,v)=>{
    const a=2*u-1
    const c=1+.24*smooth(.29,.83,v)-.11*abs(a)-.098*gaussian((a+.27)/.19)
    return [...blade(a,v),tint(tie,c)]
  })
  for(const s of sides){
    piping(b,Array.from({length:12},(_,i)=>blade(s,i/11)),.00105,tint(tie,.675),cloth,14)
    piping(b,Array.from({length:6},(_,i)=>blade(s*i/5,0)),.0011,tint(tie,.675),cloth,7)
  }
  if(cut>=2)for(const v of [.17,.203]){
    patch(b,10,3,steel,cloth,(u,t)=>blade(2*u-1,v+.048*u+.009*t,.0011))
  }
  p.stitch((_,y)=>[1,tieJoint,1-smooth(.921,1.075,y)])
  loft(b,[[1.127,.012,.007,0,.126],[1.135,.016,.011,0,.127],
    [1.157,.027,.016,0,.114],[1.17,.021,.015,0,.095],[1.179,.009,.01,0,.081]],
    tint(tie,.879),silkCloth,14,11,.72)
  g.bevel(.012,1.073,.133,.032,.007,.006,brass,metal,.002)
  g.box(.01,1.077,.136,.026,.0015,.001,satin,metal)
  g.rod([.026,1.076,.132],[.026,1.076,.117],.003,brass,metal)
  if(cut)g.oval(.023,1.076,.137,.00357,.0034,.00127,enamel[cut],metal,8,5)
  p.stitch(1)
}

function belt(p:Pattern){
  const {b,g}=p
  loft(b,[[.823,.137,.102,0,0],[.842,.138,.104,0,0],[.865,.134,.102,0,0],
    [.871,.131,.102,0,0]],suit,striped,32,6,1,(x,y,z,s,c,u)=>{
      const a=Math.atan2(s,c)
      return [x,y,z,suit,(a<0?TAU+a:a)*54/TAU,u]
    })
  loft(b,[[.842,.138,.107,0,0],[.844,.144,.111,0,0],[.856,.143,.112,0,0],
    [.867,.142,.111,0,0],[.87,.136,.105,0,0]],web,leather,34,8)
  for(const s of sides){
    const loop=g.at(.062*s,.841,.103,.36*s)
    loop.bevel(0,0,0,.012,.032,.009,shade,cloth,.002)
    loop.box(0,.001,.004,.008,.029,.002,lapel,cloth)
    // A four-lobed clasp. Recessed centres keep the silhouette legible.
    g.oval(.014*s,.856,.115,.012,.0065,.004,brass,metal,9,4)
    g.oval(.015*s,.856,.118,.005,.0028,.0018,web,0,7,3)
    g.oval(0,.856+.0067*s,.117,.009,.009,.005,satin,metal,9,4)
    g.oval(0,.856+.007*s,.121,.0043,.0045,.0016,ink,0,7,3)
  }
  g.oval(0,.856,.122,.0037,.0032,.0017,brass,metal,7,3)
  if(p.fine)for(let i=0;i<3;i++){
    const x=.032+i*.008
    g.oval(x,.856,.113-.002*i,.0016,.0016,.0011,ink,0,6,3)
  }
  p.stitch(0)
}

// From the tail hem to the nape: y, half width, depth, front cut, depth bias.
// The two fronts and the back vent are cut in the same curved panel. Stripe
// coordinates live in garment space and stay attached to the cloth in motion.
function jacket(p:Pattern,seated:boolean,variant:number){
  const {b,g}=p
  const trim=variant?brass:welt,facing=variant?0xcbd4e6:lapel
  const rows=[
    [.673,.185,.152,.827,-.008],[.699,.183,.151,.812,-.008],
    [.768,.173,.14,.76,-.006],[.841,.159,.129,.684,-.005],
    [.902,.149,.122,.625,-.004],[.974,.153,.122,.66,-.003],
    [1.049,.164,.126,.715,-.002],[1.111,.172,.12,.68,-.002],
    [1.145,.175,.103,.564,-.003],[1.165,.16,.092,.467,-.004],
    [1.183,.134,.078,.54,-.005],[1.198,.089,.069,.765,-.004],
    [1.204,.059,.061,.833,-.002]
  ]
  if(seated)rows.splice(0,3,[.782,.17,.144,1.19,-.014],[.797,.168,.139,1.02,-.009],[.819,.165,.134,.825,-.006])
  for(const s of sides){
    const cut=(u:number,v:number,pad=0):Pt=>{
      const [y,w,d,start,shift]=spline(rows,v)
      const tail=1-smooth(.68,.834,y)
      const a=mix(start,PI-.055*(1-smooth(.679,.768,y)),u)
      const sn=sin(a),cs=cos(a),edge=(1-smooth(.015,.089,u))
      const pull=.0035*gaussian((a-1.49)/.38)*gaussian((y-.964+.047*cs)/.027)
      const crease=.0035*sin(12*a+2*v+.48*variant)*tail+.0018*cos(18*a-4*v)*gaussian((y-1.107)/.106)-pull
      const flare=pad+crease+.004*edge*(1-smooth(.88,1.1,y))
      const drop=seated?.031*smooth(.16,.49,cs):-.034*gaussian(u/.193)+.013*sin(a-.2)+
        .016*gaussian((u-1)/.063)+(variant>1?.013:0)
      return [s*power(sn,.966)*(w+flare),y+tail*drop,shift+power(cs,.96)*(d+flare)]
    }
    const edge=(u:number)=>s>0?u:1-u
    patch(b,23,32,suit,striped,(u,v)=>{
      const t=edge(u),[x,y,z]=cut(t,v)
      const shade=.966+.097*sin(t*PI)+.064*gaussian((v-.69)/.17)-.12*gaussian((t-.086)/.043)
      return [x,y,z,tint(suit,shade),22.5*t+.15,v]
    })
    // A lightly coloured facing is visible where the open coat flares
    // beyond the trouser. Turn each exposed edge over the lining.
    patch(b,17,11,0x8692a2,cloth,(u,v)=>cut(edge(1-u),v*.413,-.006))
    patch(b,3,29,welt,cloth,(u,v)=>cut(0,v,-.006*edge(u)))
    patch(b,23,3,welt,cloth,(u,v)=>cut(edge(u),0,-.006*v))
    patch(b,3,10,shade,cloth,(u,v)=>cut(1,.33*v,-.006*edge(1-u)))
    if(p.fine){
      const seam:Pt[]=[]
      for(let j=0;j<=10;j++)seam.push(cut(.441-.088*gaussian((j-5)/3),j*.077,.001))
      piping(b,seam,.00125,shade,cloth,17)
      const centre:Pt[]=[]
      for(let j=0;j<=12;j++)centre.push(cut(.995,j/12,.001))
      piping(b,centre,.0012,welt,cloth,19)
    }
    if(!seated){
      const flap=(u:number,v:number,h=0)=>cut(.04+.186*u,.08+.072*v+.043*u+.006*(u-.5)**2,h)
      patch(b,10,4,welt,cloth,(u,v)=>flap(edge(u),v,.0032))
      patch(b,10,5,lapel,striped,(u,v)=>{
        const a=.022+.956*edge(u)
        return [...flap(a,.057+.889*v,.005+.002*sin(PI*v)),lapel,(.04+.186*a)*22.5+.15,v]
      })
    }
    // Floating, notched lapels turn outward from the waist seam. A dark
    // underfold, piping and a tiny brass pin give a readable stepped edge.
    const lap=(u:number,v:number,offset=0):Pt=>{
      const t=.37+.275*v
      const width=.008+.151*v
      const ease=.06+.94*smooth(0,.492,v)
      const [x,y,z]=cut(u*width,t,.004*ease+offset+.005*ease*sin(PI*u))
      return [x-s*ease*(.004+.012*v)*(1-u),y+.011*u*v,z+.006*ease]
    }
    patch(b,9,15,facing,variant?cloth:striped,(u,v)=>{
      const t=edge(u)
      return [...lap(t,v),tint(facing,1+.116*(1-t)-.13*t*t),23.5*(.008+.151*v)*t+.15,v]
    })
    const a=lap(0,1),d=lap(.61,1),e:Pt=[s*.141,1.157,.076],f:Pt=[s*.077,1.189,.05]
    const k:Pt=[s*.058,1.179,.084]
    const uv=([x,y]:Pt):[number,number]=>[s*x*66-4.982,y]
    g.quad(a,d,e,k,facing,variant?cloth:striped,[uv(a),uv(d),uv(e),uv(k)])
    g.tri(e,f,k,facing,variant?cloth:striped,[uv(e),uv(f),uv(k)])
    const cord:Pt[]=[]
    for(let j=0;j<9;j++)cord.push(lap(1,j/8,.0006))
    piping(b,cord,variant?.0024:.00145,trim,cloth,13)
    g.rod(cord[8],d,.0013,trim,cloth,4)
    g.rod(d,e,.0013,trim,cloth,4)
    g.rod(e,f,.0013,trim,cloth,4)
    if(variant){
      // A second fine braid follows the flared hem, including the back vent.
      for(const t of [.047,.065])patch(b,24,2,brass,cloth,(u,v)=>cut(edge(u),t+.007*v,.0021))
    }
    const peg=g.at(s*.112,1.151,.089,.37*s)
    peg.beam([-.009,-s*.002,0],[.009,s*.002,0],.004,.005,brass,metal)
    if(s<0&&variant){
      const crest=g.at(s*.101,1.133,.099,.53*s)
      const shape=(r:number,a:number,depth:number):Pt=>[r*sin(a),r*cos(a),depth]
      for(let j=0;j<8;j++){
        const a=(j+.5)*PI/4,z=a+PI/4
        crest.quad(shape(.011,a,0),shape(.011,z,0),shape(.008,z,.003),shape(.008,a,.003),brass,metal)
        crest.tri(shape(.008,a,.003),shape(.008,z,.003),[0,0,.006],enamel[variant],19)
      }
      crest.oval(0,0,.006,.0027,.0027,.001,satin,metal,8,4)
    }
  }
  p.stitch((x,y,z)=>{
    if(y>=.825)return [0,1,smooth(.844,.965,y)]
    // The tucked back of the seated coat remains with the pelvis. Walking
    // fronts follow their own thigh while the split vent follows the rear.
    if(seated)return [0,1,0]
    const amount=1-smooth(.678,.825,y)
    if(z<0)return [0,6,amount*smooth(0,.114,-z)*.82]
    return [0,x<0?7:13,amount*(.25+.64*smooth(0,.079,z))]
  })
}

// The school seal is linework on the plaque itself, not a screen-space
// label. The three characters remain mirrored correctly on the left breast.
function seal(g:Build,fine:boolean){
  const trace=(points:number[][],width=.001)=>{
    for(let i=1;i<points.length;i++){
      const a=points[i-1],d=points[i],dx=d[0]-a[0],dy=d[1]-a[1]
      const t=.5*width/Math.hypot(dx,dy),u=-dy*t,v=dx*t
      const pt=(k:number[],s:number):Pt=>[.001*k[0]+s*u,.001*k[1]+s*v,.0041]
      g.quad(pt(a,-1),pt(d,-1),pt(d,1),pt(a,1),brass,metal)
    }
  }
  const ring:number[][]=[]
  const n=fine?30:13
  for(let i=0;i<=n;i++){
    const a=PI*1.05+i*PI*1.906/n
    ring.push([20*cos(a),20*sin(a)])
  }
  trace(ring,.00165)
  if(!fine){
    g.box(0,-.008,.0036,.02,.002,.001,brass,metal)
    g.box(0,-.006,.0036,.002,.016,.001,brass,metal)
    return
  }
  trace([[-13,10],[-13,3],[-3,4],[-3,10]],1.3e-3)
  trace([[-8,14],[-8,4]],1.3e-3)
  trace([[-.2,12],[1.5,10.5]])
  trace([[-.4,8],[1.4,7]])
  trace([[0,2],[2,5]])
  trace([[6,15],[3,10]])
  trace([[5,13],[12,13]])
  trace([[5,10],[3.5,3],[11,3],[11.8,10],[5,10]])
  trace([[2.5,6.5],[14,6.5]])
  trace([[7.2,9.4],[8.6,7.9]])
  trace([[7,5.8],[8.5,4.4]])
  trace([[-5,-1],[-8,-6],[-4,-5],[-8,-10],[-3,-9]])
  trace([[-8,-13],[-3,-11]])
  trace([[-1,-2],[7,-2],[4,-5],[-2,-8]])
  trace([[4,-5],[9,-7.5]])
  trace([[0,-9],[7,-9]])
  trace([[3,-9],[3,-13]])
  trace([[-2,-13],[8,-13]])
}

function badge(p:Pattern,cut:number){
  const {b,g}=p
  const tag=g.at(.121,.949,.099,.61)
  for(const s of sides){
    piping(b,[[.109+s*.018,1.139,.102-.013*s],[.117+s*.013,1.078,.115-s*.009],
      [.122+s*.008,1.016,.108-s*.006],tag.p(s*.003,.043,0)],.00155,ink,leather,12)
  }
  tag.bevel(0,-.041,0,.055,.082,.0055,ink,leather,.0025)
  tag.box(0,-.037,.0028,.05,.075,.001,blend(0x22222b,enamel[cut],cut?.088:0))
  tag.box(0,.034,.003,.021,.002,.002,ink)
  tag.box(0,.034,.0038,.006,.013,.004,smoke,metal)
  tag.box(0,.044,.006,.005,.001,.001,steel,metal)
  seal(tag,p.fine)
  if(cut)for(let j=0;j<cut;j++){
    const x=-.006*(cut-1)+.012*j
    tag.rod([x-.003,-.029,.004],[x+.003,-.029,.004],.00142,enamel[cut],metal,5)
  }
  p.stitch(1)
}

function briefcase(p:Pattern,id:number){
  const {g,b}=p
  carryLoop(g,id)
  p.stitch(0)
  // Grip relative to the curled glove. The necks slope out to the deeper
  // half of the case, providing clearance at the knee in the passing pose.
  const grip=-.2,base=.334,h=.246,w=.354,rail=-.229
  const top=base+h
  const shell=g.at(-.245,base,0)
  shell.bevel(0,0,0,.096,h,w,0x373b51,leather,.012)
  shell.bevel(.016,-.0015,0,.014,h+.003,w+.004,ink,leather,.005)
  shell.bevel(.016,-.002,0,.008,h+.004,w+.005,steel,metal,.0034)
  for(const s of sides){
    // Pressed side panels with a perimeter lip.
    shell.bevel(s*.047,.014,0,.005,h-.028,w-.028,0x26293b,leather,.002)
    shell.bevel(s*.049,.017,0,.004,h-.034,w-.034,s<0?0x444961:shade,cloth,.0018)
    for(const end of sides){
      shell.bevel(s*.039,h-.018,.164*end,.023,.02,.032,steel,metal,.004)
      shell.bevel(s*.039,-.002,.164*end,.023,.02,.032,steel,metal,.004)
    }
    shell.bevel(.015,h-.002,s*.118,.044,.008,.026,ink,leather,.003)
    shell.box(.01,h+.004,s*.118,.024,.004,.019,smoke,metal)
    shell.box(.012,h+.007,s*.118,.016,.002,.013,steel,metal)
    shell.box(.014,-.004,s*.112,.024,.006,.048,ink)
    shell.box(.014,-.005,s*.112,.014,.003,.034,smoke,metal)
    const gripBase=g.at(rail,top,s*.059)
    gripBase.bevel(0,0,0,.03,.01,.024,ink,leather,.003)
    gripBase.box(0,.008,0,.022,.005,.019,smoke,metal)
    gripBase.tube([-.013,.014,0],[.013,.014,0],.005,.005,brass,9,metal)
    if(p.fine){
      shell.box(0,.105,s*.177,.091,.002,.0012,ink)
      shell.box(-.043,.106,s*.178,.012,.045,.003,0x222531,leather)
      shell.box(.042,.106,s*.178,.012,.045,.003,0x222531,leather)
      shell.box(-.051,.105,s*.142,.001,.001,.034,smoke,metal)
    }
  }
  sweep(b,[[rail,.591,-.059,.008,.009],[-.218,.618,-.058,.009,.01],
    [grip-.003,.644,-.05,.009,.01],[grip,.648,-.032,.0115,.0115],
    [grip,.648,.032,.0115,.0115],[grip-.003,.644,.05,.009,.01],
    [-.218,.618,.058,.009,.01],[rail,.591,.059,.008,.009]],0x292a3e,leather,10,20,[1,0,0])
  if(p.fine){
    const plate=shell.at(-.052,h-.045,.092,-PI/2)
    plate.bevel(0,-.009,0,.067,.018,.003,web,leather,.0014)
    plate.box(-.024,-.004,.002,.006,.008,.001,brass,metal)
    plate.box(.005,.001,.002,.041,.002,.001,steel,metal)
    plate.box(0,-.004,.002,.031,.0016,.001,smoke,metal)
  }
  p.stitch(carryJoint)
}

export function guardSuit(p:Pattern,seated:boolean,id:number,outfit=0){
  const cut=outfit?2:0
  bands(p)
  collar(p,cut)
  belt(p)
  jacket(p,seated,cut)
  badge(p,cut)
  if(!seated&&(id===12||id===13))briefcase(p,id)
}
