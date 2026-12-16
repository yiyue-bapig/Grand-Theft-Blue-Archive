import type { CarKind } from './city'
import {compact} from './build-mode'
import { Build, K } from './geometry'
import { PI, TAU, half, sin, cos, min, tint, blend, vec, type Pt, type XZ } from './math'

// These temporary paint IDs become light switch channels when the mesh is baked.
export const bulb={head:201,tail:202,stop:203,reverse:204,left:205,right:206,red:207,blue:208,running:209,display:210,meter:211}
export const meterTicks=9
export const glass={pane:1,ground:2,spill:3,stop:4,head:5,red:6,blue:7,tail:8,quarter:9,heated:10}
export const ink=0x1a2029, tyre=0x242830, rubber=0x383e47, steel=0x8b99a2,
  chrome=0xc8d2d4, ivory=0xeae6d9, gold=0xc8aa79, navy=0x28394b,
  graphite=0x48525a, alloy=0x737f85, amber=0xec9244, optic=0x354654
export const sides=[-1,1]
export function dimensions(kind:CarKind,tone:number){
  const mini=kind==='mini', patrol=kind==='patrol'
  const W=mini?.79:.90, L=mini?1.63:2.17, R=mini?.269:.314, A=mini?1.02:1.31
  const body=patrol?0xd3d9da:blend(tone,0x889093,mini?.303:.34)
  return {mini,patrol,W,L,R,A,
    tread:mini?.18:.209, track:mini?.674:.771, arch:R+(mini?.047:.055),
    seat:mini?vec(.338,.237,-.135):vec(.39,.23,.02),
    tone:body, trim:patrol?navy:blend(body,ink,.70),
    hide:mini?0x584844:patrol?0x384456:0x383a42, pad:mini?0xb89b7e:patrol?0x69798b:0x79584c,
    front:mini?.549:.757,rear:mini?-.624:-1.319,B:L-(mini?.108:.082),screenSlope:mini?.4:.794,
    height:mini?1.41:patrol?1.645:1.48
  }
}
export type Car=ReturnType<typeof dimensions>

// A 2D rounded rectangle with identical topology at each loft station.
export function rounded(w:number,h:number,r:number,n=3):XZ[]{
  const path:XZ[]=[]
  r=min(r,w*.499,h*.499)
  for(let i=0;i<4;i++){
    const x=(i===0||i===3?1:-1)*(w*.5-r),y=(i<2?1:-1)*(h*.5-r)
    for(let j=0;j<=n;j++){
      const a=(i+j/n)*half
      path.push([x+r*cos(a),y+r*sin(a)])
    }
  }
  return path
}
function cap(g:Build,p:Pt[],col:number,k:number){
  for(let i=2;i<p.length;i++)g.tri(p[0],p[i-1],p[i],col,k)
}
export function ribbon(g:Build,p:Pt[],q:Pt[],col:number,k=0,closed=true){
  for(let i=0;i<p.length-(closed?0:1);i++){
    const j=(i+1)%p.length
    g.quad(p[i],p[j],q[j],q[i],col,k)
  }
}
// Bars need outward normals on every face: the shadow bias acts on vertex
// normals before the double-sided scene shader orients them to the viewer.
export function bar(g:Build,a:Pt,b:Pt,w:number,h:number,col:number,k=0){
  const pool=g.geo.get(0,0,0),first=pool.count
  g.beam(a,b,w,h,col,k)
  const cx=(a[0]+b[0])*.5,cy=(a[1]+b[1])*.5,cz=(a[2]+b[2])*.5
  const p=pool.xyz,n=pool.normal
  for(let i=3*first;i<3*pool.count;i+=3){
    if((p[i]-cx)*n[i]+(p[i+1]-cy)*n[i+1]+(p[i+2]-cz)*n[i+2]>=0)continue
    n[i]*=-1;n[i+1]*=-1;n[i+2]*=-1
  }
}
// Curved bezels and lenses facing local +Z. z denotes the front of the lens.
export function panel(g:Build,x:number,y:number,z:number,w:number,h:number,d:number,r:number,col:number,k=0,n=3,closed=false){
  const shape=rounded(w,h,r,n)
  const front:Pt[]=shape.map(([u,v])=>[x+u,y+v,z])
  cap(g,front,col,k)
  if(d>0){
    const back:Pt[]=shape.map(([u,v])=>[x+u,y+v,z-d])
    ribbon(g,back,front,tint(col,.8),k)
    if(closed)cap(g,back.reverse(),col,k)
  }
}
export function pad(g:Build,x:number,y:number,z:number,w:number,h:number,d:number,r:number,col:number,k=0,slope=0,n=2){
  const b=min(h*.29,r*.41),f=(t:number,shrink:number):Pt[]=>rounded(w-shrink*2,d-shrink*2,r-shrink,n)
    .map(([u,v])=>[x+u,y+t,z+v+slope*t])
  const a=f(0,b),m=f(b,0),q=f(h-b,0),top=f(h,b)
  ribbon(g,m,a,tint(col,.69),k);ribbon(g,q,m,col,k);ribbon(g,top,q,blend(col,ivory,.14),k)
  cap(g,top.reverse(),col,k)
}
export function ring(g:Build,x:number,y:number,z:number,r:number,ri:number,col:number,k=0,n=20,offset=0){
  const edge=(d:number,b:number):Pt[]=>Array.from({length:n},(_,i)=>[x+d*cos(TAU*i/n),y+d*sin(TAU*i/n),z+b])
  ribbon(g,edge(r,0),edge(ri,offset),col,k)
}
export function disk(g:Build,x:number,y:number,z:number,r:number,d:number,col:number,k=0,n=18){
  if(d>0)g.tube([x,y,z-d],[x,y,z],r,r,col,n,k,false)
  cap(g,Array.from({length:n},(_,i)=>[x+r*cos(TAU*i/n),y+r*sin(TAU*i/n),z]),col,k)
}
// A common five-petalled water lily stamp for the little fleet.
export function lily(g:Build,x:number,y:number,z:number,r:number,col:number,k:number=K.gold){
  const p=(a:number,l:number):Pt=>[x+sin(a)*r*l,y+cos(a)*r*l,z]
  for(const j of [-2,-1,0,1,2]){
    const a=j*.739
    g.quad(p(a,.07),p(a-.33,.58),p(a,1),p(a+.33,.58),col,k)
  }
  g.tri([x-.71*r,y-.27*r,z],[x,y-.58*r,z],[x+.71*r,y-.27*r,z],col,k)
}

// Both geometry and the rain pass use this measured sweep. A school bus has
// much more glass to clear than the roadster. Limit reach in the inclined
// windscreen plane, keeping the tip clear of the upper rubber at full speed.
export function wiperSpan(c:Car,width:number,head:number,heel:number){
  const r=min(width*.86,(head-heel-.044)*Math.sqrt(1+c.screenSlope*c.screenSlope))
  return vec(min(width*.451,r*.506),r*.5+.026,r)
}
export function wiperArms(g:Build,c:Car,width:number,head:number,base:(x:number)=>number){
  const sweep=wiperSpan(c,width,head,base(0)),len=sweep.z
  const pool=g.geo.get(0,0,0)
  for(const s of sides){
    const x=s*sweep.x-sweep.y,y=base(x),slope=c.screenSlope
    const p=(t:number,h:number,z=0):Pt=>[x+t*len,y+h,c.front+.016+z-h*slope]
    const tip=(u:number,z=0)=>p(u,.054+.031*u-.015*(u-.45)**2,z)
    // The spindle is fixed. The mounting bracket, sprung arm, yoke and
    // blade share one UV hinge without a mesh or animation per piece.
    g.tube(p(0,.018,-.048),p(0,.018,.005),.017,.014,ink,8,K.rubber)
    const first=pool.count
    g.tube(p(0,.018,.004),p(.19,.036,.019),.012,.008,rubber,6,K.rubber,false)
    g.tube(p(.19,.036,.019),tip(.538,.022),.008,.006,graphite,6,K.car,false)
    g.tube(tip(.496,.012),tip(.593,.012),.012,.011,ink,6,K.rubber)
    for(const [a,b] of [[.079,.31],[.31,.73],[.73,1]]){
      g.tube(tip(a,-.003),tip(b,-.003),.005,.005,ink,5,K.rubber,false)
      if(!compact)g.tube(tip(a,.005),tip(b,.005),.003,.003,graphite,5,K.car,false)
    }
    for(const u of [.29,.813])g.tube(tip(.553,.018),tip(u,.004),.004,.004,ink,4,K.rubber,false)
    for(let i=first;i<pool.count;i++){
      pool.uv[2*i]=-8+x;pool.uv[2*i+1]=y
    }
  }
}

export function steering(g:Build,c:Car){
  // Rim calculated from measured wrist and finger positions in the drive pose.
  const rim=.226,mat=c.mini?0x413937:0x293041
  const n=28
  for(let i=0;i<n;i++){
    const a=TAU*i/n,b=TAU*(i+1)/n
    g.rod([rim*cos(a),rim*sin(a),0],[rim*cos(b),rim*sin(b),0],.016,i===6||i===7?amber:mat,0,7)
  }
  for(const a of [0,PI,PI*1.5]){
    const p=(r:number,w:number,z:number):Pt=>[r*cos(a)-w*sin(a),r*sin(a)+w*cos(a),z]
    g.quad(p(.024,-.032,.017),p(.216,-.016,0),p(.216,.016,0),p(.024,.032,.017),graphite,K.car)
    g.quad(p(.071,-.011,.012),p(.182,-.006,-.001),p(.182,.006,-.001),p(.071,.011,.012),steel)
  }
  const face=g.at(0,0,0,PI)
  for(const s of sides){
    panel(face,s*.128,.001,.002,.071,.036,.009,.01,ink,0,1)
    for(const j of [-1,0,1])face.box(s*.128+.018*j,-.006,.003,.009,.012,.003,j===0?amber:alloy)
  }
  disk(face,0,0,.016,.061,.051,mat,0,16)
  ring(face,0,0,.017,.055,.049,steel,K.car,16)
  lily(face,0,-.008,.019,.039,chrome,K.car)
}

// Driver's close-up. The grip follows the original .226 m circle so the
// same wrist targets work for both levels of detail.
export function leatherWheel(g:Build,c:Car){
  const face=g.at(0,0,0,PI),skin=c.mini?0x493f3c:0x303746
  const thread=c.mini?0xdab88f:0x9cabb8,bright=c.mini?0xe4bf83:0xc0ccd4
  const n=128,m=14
  const normal=(a:number,b:number):Pt=>[sin(a)*cos(b),cos(a)*cos(b),sin(b)]
  const point=(a:number,b:number,extra=0):Pt=>{
    const t=cos(a),grip=Math.exp(-((t-.31)**2)*29)
    const r=.016+grip*.003+extra,q=.226+r*cos(b)
    return [sin(a)*q,cos(a)*q,r*sin(b)]
  }
  for(let i=0;i<n;i++){
    const a=TAU*i/n,b=TAU*(i+1)/n,h=min(i,n-1-i)
    const band=h<2||h===5,grip=h>19&&h<40
    const color=band?(h<2?0xffb759:bright):grip?tint(skin,.76):skin
    for(let j=0;j<m;j++){
      const u=TAU*j/m,v=TAU*(j+1)/m
      face.quad(point(a,u),point(a,v),point(b,v),point(b,u),color,band?K.car:K.rubber,undefined,
        [normal(a,u),normal(a,v),normal(b,v),normal(b,u)])
    }
    if(h>5){
      for(const q of [2.14,2.44])face.quad(point(a+.006,q,.0006),point(a+.006,q+.065,.0006),
        point(b-.012,q+.124,.0006),point(b-.012,q+.059,.0006),thread)
      if(grip)for(let k=0;k<4;k++){
        const q=.52+.286*k
        face.quad(point(a,q,.0004),point(a+.007,q+.091,.0004),point(a+.013,q,.0004),point(a+.007,q-.091,.0004),ink)
      }
    }
  }
  for(const angle of [0,PI,-half]){
    const p=(r:number,w:number,z:number):Pt=>[r*cos(angle)-w*sin(angle),r*sin(angle)+w*cos(angle),z]
    const outline:Pt[]=[[.031,-.042,-.005],[.161,-.028,.001],[.218,-.033,.003],
      [.217,.027,.003],[.177,.021,.003],[.081,.032,.005],[.033,.044,.004]]
    const front=outline.map(q=>p(...q)),rear=outline.map(([r,w,z])=>p(r,w,z-.022))
    cap(face,front,graphite,K.car);cap(face,rear.reverse(),ink,K.rubber)
    ribbon(face,rear.reverse(),front,ink,K.rubber)
    for(const s of sides){
      face.quad(p(.052,s*.035,.006),p(.196,s*.022,.005),p(.208,s*.017,.005),p(.052,s*.028,.007),bright,K.car)
    }
    if(angle<0){
      face.quad(p(.079,-.022,.008),p(.194,-.012,.007),p(.194,.012,.007),p(.079,.022,.008),ink,K.rubber)
      for(let i=0;i<4;i++)face.quad(p(.083+i*.009,-.013,.009),p(.086+i*.009,-.013,.009),
        p(.09+i*.009,.013,.009),p(.087+i*.009,.013,.009),bright,K.car)
    }
  }
  for(const s of sides){
    const x=s*.134
    panel(face,x,0,.008,.088,.044,.016,.016,alloy,K.car,5)
    panel(face,x,0,.01,.084,.04,.005,.014,ink,K.rubber,5)
    for(const j of [-1,1]){
      const bx=x+s*.025*j
      panel(face,bx,0,.012,.02,.028,.004,.007,rubber,K.rubber,4)
      if(s<0){
        face.box(bx,-.0009,.012,.009,.0018,.001,0xb1d4d4,K.spark)
        if(j>0)face.box(bx,-.0045,.012,.0018,.009,.001,0xb1d4d4,K.spark)
      }else{
        for(const k of sides)face.quad([bx+j*.003,0,.013],[bx-j*.002,.004*k,.013],
          [bx-j*.002,.006*k,.013],[bx+j*.005,0,.013],0xb1d4d4,K.spark)
      }
    }
    disk(face,x,0,.015,.013,.006,bright,K.car,24)
    disk(face,x,0,.016,.011,0,rubber,0,24)
    for(let j=-2;j<=2;j++)face.box(x,.0031*j-.0004,.016,.012,.0008,.0006,steel)
  }
  disk(face,0,0,.018,.062,.054,skin,K.rubber,48)
  ring(face,0,0,.018,.062,.057,graphite,K.car,48,.004)
  ring(face,0,0,.022,.057,.054,bright,K.car,48,.001)
  disk(face,0,0,.022,.054,.004,ink,K.rubber,48)
  ring(face,0,0,.0224,.048,.047,alloy,K.car,48)
  lily(face,0,-.008,.023,.034,bright,K.car)
  for(const s of sides)disk(face,s*.041,0,.023,.0019,.001,steel,K.car,8)
}

// The binnacle is a separate, slightly tilted assembly above the original
// dashboard. The dark return under the visor shields the dials from glare.
export function instrumentCase(g:Build,c:Car){
  const edge=c.mini?0xd8b678:0xa6bbcc,skin=c.mini?0x433b3a:0x303747
  const profile=(w:number,h:number,r:number,z:number):Pt[]=>rounded(w,h,r,8)
    .map(([x,y])=>[x,y,z+y*.116])
  const a=profile(.363,.164,.058,-.142),b=profile(.398,.195,.073,-.021)
  const d=profile(.394,.192,.071,-.01),e=profile(.375,.178,.067,-.006)
  ribbon(g,a,b,skin,K.rubber);ribbon(g,b,d,rubber,K.car)
  ribbon(g,d,e,edge,K.car)
  panel(g,0,-.003,.001,.38,.181,.068,.062,ink,K.rubber,8)
  for(const [x,r] of [[-.082,.084],[.087,.069]]){
    disk(g,x,0,.003,r,.009,graphite,K.car,64)
    ring(g,x,0,.003,r,r-.0035,edge,K.car,64,.002)
    ring(g,x,0,.005,r-.0035,r-.007,0x121e29,K.rubber,64,-.001)
    ring(g,x,0,.0054,r+.0024,r,0x4e5761,K.car,64,-.002)
    for(let j=0;j<56;j++){
      const pt=(u:number,height:number):Pt=>[x+(r-.001)*sin(TAU*(j+u)/56),(r-.001)*cos(TAU*(j+u)/56),height]
      const edge=(u:number):Pt=>[x+(r+.0019)*sin(TAU*(j+u)/56),(r+.0019)*cos(TAU*(j+u)/56),.0057]
      g.quad(pt(0,.0058),pt(.18,.0058),edge(.34),edge(.16),j%7===0?chrome:alloy,K.car)
    }
    for(const s of sides)disk(g,x+r*.96*s,0,.006,.0017,.002,alloy,K.car,8)
  }
  for(const s of sides){
    const stalk=g.at(s*.152,-.075,.012,s*.18)
    stalk.tube([0,0,0],[s*.106,.018,.012],.009,.012,ink,12,K.rubber)
    stalk.tube([s*.106,.018,.012],[s*.17,.028,.016],.015,.014,graphite,16,K.car)
    for(let i=0;i<6;i++){
      const t=.111+i*.009
      stalk.tube([s*t,.018+(t-.106)*.156,.012+(t-.106)*.063],
        [s*(t+.002),.018+(t-.104)*.156,.012+(t-.104)*.063],.0155,.0155,i===1?edge:ink,16,K.car,false)
    }
  }
}

function cushion(g:Build,c:Car,x:number,z:number,front:boolean){
  const w=c.mini?.497:.549,top=c.seat.y+.25
  pad(g,x,top-.142,z+.118,w,.15,.477,.08,c.hide,K.cloth)
  pad(g,x,top-.016,z+.13,w-.108,.048,.434,.047,c.pad,K.cloth)
  for(const s of sides){
    g.box(x+s*w*.35,top-.25,z+.1,.042,.125,.4,ink)
    g.rod([x+s*(w*.5-.044),top,z-.04],[x+s*(w*.5-.044),top+.02,z+.274],.006,ivory)
  }
  const backZ=z-.132,ht=c.mini?.415:.44
  pad(g,x,top-.039,backZ,w,.038+ht,.142,.064,c.hide,K.cloth,-.18)
  pad(g,x,top+.044,backZ+.03,w-.11,ht-.056,.107,.037,c.pad,K.cloth,-.18)
  const stitch=blend(c.pad,ivory,.33)
  for(let i=-2;i<=2;i++){
    const dx=i*.059
    g.rod([x+dx,top+.075,backZ+.081],[x+dx,top+ht-.054,backZ+.104-.18*ht],.0037,stitch)
    g.rod([x+dx,top+.033,z+.004],[x+dx,top+.033,z+.298],.0037,stitch)
  }
  for(const s of sides){
    g.rod([x+s*(w*.5-.037),top+.044,backZ+.062],[x+s*(w*.5-.056),top+ht-.047,backZ-.002],.006,ivory)
    if(front)g.post(x+s*.065,top+ht-.028,backZ-.069,.009,.098,chrome,6,K.car)
  }
  if(front){
    pad(g,x,top+ht+.018,backZ-.071,.298,.137,.135,.058,c.hide,K.cloth,-.08)
    panel(g,x,top+ht+.088,backZ-.004,.231,.093,.018,.035,c.pad,K.cloth,2)
    const back=g.at(x,top+ht+.081,backZ-.145,PI)
    lily(back,0,-.01,0,.039,c.mini?gold:stitch)
  }
}
function dial(g:Build,x:number,y:number,r:number,speedometer=false){
  disk(g,x,y,0,r,.018,steel,K.car,16)
  disk(g,x,y,.003,r*.89,0,ink,0,16)
  for(let i=0;i<meterTicks;i++){
    const a=-2.17+i*4.34/(meterTicks-1)
    const p=(len:number,d:number):Pt=>[x+r*(sin(a)*len+cos(a)*d),y+r*(cos(a)*len-sin(a)*d),.004]
    g.quad(p(.6,-.039),p(.84,-.057),p(.84,.057),p(.6,.039),ivory,speedometer?bulb.meter+i:bulb.display)
  }
  if(!speedometer)g.tri([x-r*.08,y-r*.08,.005],[x+r*.08,y+r*.08,.005],[x-r*.56,y+r*.43,.005],amber)
}
export function cabin(g:Build,c:Car,rows?:number[]){
  const {mini,W,seat,front,rear,hide}=c
  const fw=W-.124,tip=seat.z+.393,base=seat.y+.585
  const coffee=mini?0x685048:0x4c5157,dash=mini?0x433b3b:0x303442
  // Floor, carpet, inner door cards and arm rests.
  g.box(0,.17,(front+rear)*.5,W*1.83,.044,front-rear+.02,ink)
  g.box(0,.207,rear+.045,fw*2,.618,.104,hide,K.cloth)
  g.box(0,.204,front-.015,fw*2,.422,.057,ink)
  if(!mini&&!rows){
    g.box(0,.741,rear+.111,fw*2+.048,.091,.227,dash)
    panel(g.at(0,0,-1.263,PI),0,.868,.017,.422,.071,.061,.024,ink,K.plain,2,true)
    panel(g.at(0,0,-1.263,PI),0,.868,.021,.375,.029,.004,.011,0x8d2542,bulb.stop,2)
  }
  for(const s of sides){
    cushion(g,c,s*seat.x,seat.z,true)
    if(rows){
      for(const z of rows)cushion(g,c,s*seat.x,z,false)
    }else if(!mini)cushion(g,c,s*seat.x,-.837,false)
  }
  pad(g,0,.209,seat.z+.076,.157,.248,.701,.037,dash)
  pad(g,0,.447,seat.z-.069,.16,.087,.29,.041,hide,K.cloth)
  pad(g,0,.453,seat.z+.206,.128,.029,.178,.027,steel,K.car)
  const well=seat.z+.227
  pad(g,0,.48,well,.056,.007,.119,.022,ink,K.rubber)
  for(const s of sides)g.box(s*.029,.486,well,.003,.002,.113,chrome,K.car)
  for(let i=0;i<3;i++){
    const z=well-.04+.04*i
    g.box(.043,.482,z,.011,.002,.007,i===0?amber:i===1?ink:0x96d5be,K.car)
  }
  const pool=g.geo.get(0,0,0),start=pool.count
  g.rod([0,.476,seat.z+.227],[0,.583,seat.z+.192],.012,chrome,K.car)
  g.oval(0,.591,seat.z+.189,.029,.035,.029,coffee,K.wood)
  g.oval(0,.607,seat.z+.189,.0295,.006,.0295,steel,K.car,12,4)
  g.oval(0,.616,seat.z+.189,.024,.012,.024,hide,K.cloth,12,5)
  // Mark only the lever. Its base and the gate stay fixed to the tunnel.
  for(let i=start;i<pool.count;i++)pool.uv[i*2]=-11
  const a=g.at(0,0,front-.177,PI)
  a.box(0,.574,-.092,W*1.734,.206,.184,dash)
  pad(a,0,.764,-.079,W*1.764,.061,.259,.058,dash)
  panel(a,0,.72,.003,fw*1.92,.096,.018,.024,coffee,K.wood)
  a.box(0,.666,.009,fw*1.854,.01,.013,mini?gold:steel,K.car)
  for(const pos of [-fw+.074,fw-.074]){
    panel(a,pos,.746,.012,.086,.061,.015,.017,steel,K.car)
    for(let i=0;i<3;i++)a.box(pos,.724+i*.017,.014,.072,.01,.004,ink)
  }
  panel(a,seat.x,.712,.012,.305,.11,.016,.021,coffee,K.wood)
  a.box(seat.x,.731,.021,.105,.017,.014,chrome,K.car)
  panel(a,-seat.x,.805,.059,.326,.164,.107,.069,ink)
  const instruments=a.at(0,0,.062)
  dial(instruments,-seat.x-.063,.809,.065,true)
  dial(instruments,-seat.x+.07,.811,.049)
  // Flush route display, fan controls and a line of tactile keys.
  panel(a,0,.708,.026,.25,.14,.038,.014,ink)
  panel(a,0,.731,.029,.212,.068,0,.006,0x283f48,0,1)
  for(let i=0;i<4;i++)a.box(-.084+.012*i,.718,.031,.007,.009+i*.007,.002,ivory,bulb.display)
  for(const s of sides){
    disk(a,s*.092,.674,.042,.018,.016,steel,K.car,10)
    disk(a,s*.092,.674,.044,.012,.003,ink,0,10)
    a.box(s*.092,.679,.046,.003,.008,.002,ivory)
    a.quad([s*.031,.704,.033],[s*.012,.751,.033],[s*.017,.751,.033],[s*.038,.704,.033],steel)
  }
  a.tri([-.009,.717,.034],[0,.74,.034],[.009,.717,.034],ivory,bulb.display)
  for(let i=0;i<4;i++)a.box(.043,.745-.009*i,.032,i===0?.046:.029,.003,.002,ivory,bulb.display)
  for(let i=-2;i<=2;i++)a.box(.023*i,.661,.032,.018,.018,.012,i===0?amber:alloy)
  g.tube([seat.x,base,tip],[seat.x,.714,front-.102],.038,.055,ink,10)
  for(const s of sides)g.beam([seat.x+s*.122,.231,seat.z+.613],[seat.x+s*.122,.308,seat.z+.665],.077,.015,rubber)
}

