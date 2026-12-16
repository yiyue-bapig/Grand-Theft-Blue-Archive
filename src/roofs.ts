import {Build,K,sample} from './geometry'
import {courses} from './courses'
import {C,sides,railing,lantern} from './craft'
import {City} from './city'
import {abs,PI,half,TAU,clamp,sin,cos,max,min,sat,hypot,mix,tint,ring,type Pt,type XZ} from './math'

export type RoofStyle={tile:number;edge:number;light:number;wood:number;trim:number;ridge:number;gold:boolean}
export const imperial:RoofStyle={tile:0x36445e,edge:0x536381,light:0x7f90aa,wood:0x8c3029,trim:0xe59c3e,ridge:0x4e5a75,gold:true}
export const street:RoofStyle={tile:0x3b4a60,edge:0x54677f,light:0x83929c,wood:0x72362f,trim:0xab4832,ridge:0x495570,gold:false}
export const ink:RoofStyle={tile:0x2d354f,edge:0x47506b,light:0x646e8d,wood:0x493934,trim:0xf1c45b,ridge:0x363a4d,gold:true}
export const moss:RoofStyle={tile:0x1f705d,edge:0x378877,light:0x7eb8a1,wood:0x71513c,trim:0xcda354,ridge:0x255b59,gold:true}
export const peach:RoofStyle={tile:0xef739b,edge:0xffb7cc,light:0xffeee5,wood:0xae475b,trim:0xfff9e4,ridge:0xff93ad,gold:false}
export const ivory:RoofStyle={tile:0x59637c,edge:0x67768f,light:0x9bacba,wood:0x554237,trim:0xdfdac7,ridge:0x57647b,gold:false}

import {dragonTip,finial} from './chimera'
export {finial}
import {baseAndCapital} from './joinery'
export function column(g:Build,x:number,z:number,h:number,r:number,col=C.red,trim=C.gold,bw=1){
  baseAndCapital(g.at(x,0,z),h,r,col,trim,bw)
}
// Four continuous curved tile fields sharing an uplifted eave. The matching
// height function is used for traversable rooftops and camera clearance.
export function roof(g:Build,x:number,y:number,z:number,w:number,d:number,h:number,style:RoofStyle=imperial,ridgeRatio=.58,curve=1,collide=true){
  const f=g.at(x,y,z)
  const W=w*.5,D=d*.5,R=W*clamp(ridgeRatio,.03,.984)
  const S=clamp(min(w,d)/8,.45,1.42)
  const lift=S*curve*.83
  const ridgeWing=.205*curve*S
  const segments=w>19?10:7
  function Y(edge:number,v:number){
    return h*(1-v)**1.49+lift*edge**6*v*v+ridgeWing*edge**6*(1-v)**4
  }
  if(collide){
    const hit=f.collider(0,-.27,0,w,h+.33+ridgeWing,d,'roof','tile')
    hit.cap=(xx,zz)=>{
      const [u,v]=f.local(xx,zz)
      const t=sat(max(abs(v)/D,(abs(u)-R)/(W-R)))
      const long=abs(v)/D>=t
      const edge=sat(long?abs(u)/mix(R,W,t):abs(v)/(D*t))
      // The short face collapses to one raised ridge tip. Its first
      // ring must converge to that same height from every direction.
      const y=Y(edge,t)
      return f.y+.06+(!long&&t*segments<1?mix(Y(1,t),y,t*segments):y)
    }
  }
  f.box(0,-.34,0,w*.833,.302,d*.827,style.wood,K.wood)
  const xsteps=w>20?16:10
  // Adjacent soffits share one mitre. Keep the returns on top of the
  // central timber ceiling, including on roofs wider than the halls.
  const cutX=min(W*.275,max(W*.172,1.24))
  const cutZ=min(D*.275,max(D*.179,1.2))
  for(let face=0;face<4;face++){
    const long=face%2===0,facing=f.at(0,0,0,face*half)
    const det=facing.detail(1),close=facing.detail(2)
    const width=long?W:D,deep=long?D:W
    const len=long?xsteps:8
    const point=(u:number,v:number,delta=0):Pt=>{
      const dist=long?D*v:R+(W-R)*v
      return [u*(long?mix(R,W,v):D*v),Y(u,v)+delta,dist]
    }
    const grid:Pt[][]=[]
    for(let j=0;j<=segments;j++){
      const row:Pt[]=[]
      for(let i=0;i<=len;i++)row.push(point(2*i/len-1,j/segments))
      grid.push(row)
    }
    const tex=(q:Pt):XZ=>[q[0]/.299,q[2]/.483]
    courses(facing,grid,long?R:0,width,h,deep,style)
    for(let j=0;j<segments;j++){
      const row=grid[j],next=grid[j+1]
      for(let i=0;i<len;i++){
        const pts=[row[i],next[i],next[i+1],row[i+1]]
        // On a flat hip the first ring collapses against the ridge. Emit
        // just the valid triangle if its two top vertices coincide in XYZ.
        if(!long&&!j&&Math.fround(f.y+pts[0][1])===Math.fround(f.y+pts[3][1]))
          facing.tri(pts[0],pts[1],pts[2],style.tile,K.roof,pts.slice(0,3).map(tex))
        else facing.quad(pts[0],pts[1],pts[2],pts[3],style.tile,K.roof,pts.map(tex))
      }
      const aa=row[len],bb=next[len]
      facing.beam([aa[0],aa[1]+.084,aa[2]],[bb[0],bb[1]+.084,bb[2]],S*.32,S*.209,style.ridge)
      det.beam([aa[0],aa[1]+.20,aa[2]],[bb[0],bb[1]+.20,bb[2]],.113,.088,style.gold?style.trim:style.light,style.gold?K.gold:0)
    }
    const tip=point(1,1)
    dragonTip(facing,tip,-.62,S*.97,style)
    const insetX=long?cutX:cutZ,insetZ=long?cutZ:cutX
    for(let i=0;i<len;i++){
      const u=i*2/len-1,v=(i+1)*2/len-1
      const a=point(u,1),b=point(v,1)
      const front=(p:Pt,n:number,l=0):Pt=>[p[0],p[1]+n,p[2]+l]
      facing.quad(front(a,-.352),front(b,-.352),b,a,style.edge,K.plain)
      facing.beam(front(a,-.327,-.023),front(b,-.327,-.023),.165,.12,style.wood,K.wood)
      facing.beam(front(a,.034),front(b,.034),.16,.105,style.ridge)
      const inner=(p:Pt):Pt=>[p[0]*(width-insetX)/width,-.29,deep-insetZ]
      facing.quad(front(a,-.25),inner(a),inner(b),front(b,-.25),tint(style.wood,.79),K.wood)
      det.beam(front(a,-.222,.016),front(b,-.222,.016),.067,.061,style.trim,style.gold?K.gold:0)
      const n=Math.ceil(width*2/len/.36)
      for(let q=0;q<n;q+=2){
        const p=sample(a,b,(q+.5)/n)
        close.beam(front(p,-.286,-.004),inner(p),.11,.112,style.wood,K.wood)
      }
    }
  }
  const m=f.detail(1)
  for(let i=0;i<10;i++){
    const a=(i/5-1),b=((i+1)/5-1)
    const p=(t:number,delta:number):Pt=>[R*t,Y(t,0)+delta,0]
    f.beam(p(a,.12*S),p(b,.12*S),.46*S,.38*S,style.ridge)
    m.beam(p(a,.33*S),p(b,.33*S),.225*S,.08*S,style.gold?style.trim:style.light,style.gold?K.gold:0)
  }
  for(const sign of sides)dragonTip(f,[sign*R,h+ridgeWing+.16,0],sign>0?0:PI,S*1.33,style,true)
}
// Bell-shaped roofs on pavilions and on the black-gold pagoda.
export function radialRoof(g:Build,x:number,y:number,z:number,r:number,h:number,style:RoofStyle=ivory,n=8,top=.08,phase=PI/n){
  const f=g.at(x,y,z),det=f.detail(1),near=f.detail(2),size=clamp(r/8,.62,1.7)
  const lift=.117*r,sub=8,steps=6
  const Y=(along:number,v:number)=>h*Math.pow(1-v,1.52)+lift*along**4*v*v
  for(let i=0;i<n;i++){
    const a=phase+TAU*i/n,b=a+TAU/n
    const p=(t:number,v:number,y0=0):Pt=>{
      const rad=r*mix(top,1,v)
      return [rad*mix(cos(a),cos(b),t),Y(t*2-1,v)+y0,rad*mix(sin(a),sin(b),t)]
    }
    const u=(t:number,v:number):XZ=>[(t-.5)*r*mix(top,1,v)*2*sin(PI/n)/.32,v*r/.48]
    for(let j=0;j<sub;j++){
      const t=j/sub,t1=(j+1)/sub
      for(let m=0;m<steps;m++){
        const v=m/steps,v1=(m+1)/steps
        f.quad(p(t,v),p(t1,v),p(t1,v1),p(t,v1),style.tile,K.roof,[u(t,v),u(t1,v),u(t1,v1),u(t,v1)])
        if(j===0){
          f.beam(p(0,v,.065),p(0,v1,.065),.24*size,.18*size,style.ridge)
          det.beam(p(0,v,.18*size),p(0,v1,.18*size),.099*size,.113*size,style.gold?style.trim:style.light,style.gold?K.gold:0)
        }
      }
      f.beam(p(t,1,-.107),p(t1,1,-.107),.189*size,.28*size,style.edge)
      f.beam(p(t,1,-.212),p(t1,1,-.212),.205*size,.093*size,style.trim,style.gold?K.gold:0)
      const inner=(k:number):Pt=>[r*.68*mix(cos(a),cos(b),k),-.213,r*.68*mix(sin(a),sin(b),k)]
      f.quad(p(t,1,-.19),inner(t),inner(t1),p(t1,1,-.19),style.wood,K.wood)
      near.beam(p(t,1,-.19),inner(t),.118,.122,style.trim)
      const count=Math.ceil(r*TAU/n/sub/.29)
      for(let m=0;m<count;m++){
        const q=mix(t,t1,(m+.5)/count),v=p(q,1,-.049)
        det.tube(p(q,1-.18/r,-.08),v,.088,.091,style.light,6)
      }
    }
    dragonTip(f,p(0,1,.08),-a,size*.83,style)
  }
  if(top<.28)finial(f,0,h,0,size*1.42,style.gold?C.gold:style.light)
  f.post(0,-.2,0,r*.765,.235,style.wood,n,K.wood)
  const hit=f.disc(0,-.242,0,r*.976,h+.25,'roof','tile')
  hit.cap=(x,z)=>{
    const [a,b]=f.local(x,z)
    const angle=Math.atan2(b,a)-phase
    const local=((angle*n/TAU)%1+1)%1
    const rad=hypot(a,b)*cos((local-.5)*TAU/n)/cos(PI/n)
    return f.y+Y(2*local-1,sat((rad/r-top)/(1-top)))+.05
  }
}
export function gazebo(city:City,g:Build,r:number,style:RoofStyle=ivory,openSides:number[]=[0,2,4,6],levels=1){
  const n=8,a=PI/n
  const h=4.65+r*.208
  for(let j=0;j<levels;j++){
    const f=g.at(0,j*(h+.48),0),rad=r*(1-j*.14)
    const poly=ring(0,0,rad,n,a)
    f.slab(poly,-.163,.164,C.stone,K.tile,'paving','platform')
    f.post(0,.166,0,rad*.82,.042,C.wood,n,K.wood)
    const col=style===imperial?C.red:style===moss?C.brown:0x55483e
    for(let i=0;i<n;i++){
      const p=poly[i],q=poly[(i+1)%n],u=p[0]*.90,v=p[1]*.90
      column(f,u,v,h,.192,col,style.trim,.93)
      const [s,len]=f.span(p,q)
      const dir=s.at(0,0,.14)
      dir.box(0,h-.46,0,len+.35,.4,.31,col,K.wood)
      dir.detail(1).box(0,h-.54,0,len+.31,.086,.25,style.trim,K.gold)
      if(!openSides.includes((i+1)%n)||j>0){
        railing(s,[-len/2+.117,.124],[len/2-.117,.124],.16,style===imperial?'red':'wood')
        s.box(0,.512,.482,len-.42,.112,.59,C.cedar,K.wood)
        s.collider(0,.13,.46,len-.46,.488,.59,'prop','wood')
        if(len>1.5)city.action(s,'sit','倚栏坐下',[0,.621,.618],0,[0,.19,1.26])
      }
      if(i%2===0)lantern(city,f,u,h-.61,v,.29,style.gold?0xff8a35:0xffc264)
    }
    radialRoof(f,0,h+.23,0,rad+1.59,levels>1&&j===0?2.48:rad*.61+1.24,style,8,j<levels-1?.56:.06,a)
  }
}
