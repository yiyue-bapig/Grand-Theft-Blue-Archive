import {K,type Build} from './geometry'
import {C,sides} from './craft'
import {abs,blend,cos,hypot,PI,sin,TAU,tint,type Pt,type XZ} from './math'
import type {RoofStyle} from './roofs'

// Profile coordinates are in the vertical XY plane of the ridge. Local +X is
// outboard at both ends. The two radii control the sweep and its thickness.
type Section=[x:number,y:number,width:number,depth:number,offset?:number]
type Paint={base:number;rim:number;shade:number;enamel:number;kind:number}
const unit=(x:number,y:number,z:number):Pt=>{
  const length=hypot(x,y,z)||1
  return [x/length,y/length,z/length]
}

function rounded(path:Section[]){
  const samples:Section[]=[path[0]]
  for(let i=1;i<path.length;i++){
    const a=path[i-2]??path[0],b=path[i-1],c=path[i],d=path[i+1]??c
    const half=(j:number)=>(9*((b[j]??0)+(c[j]??0))-(a[j]??0)-(d[j]??0))/16
    samples.push([half(0),half(1),half(2),half(3),half(4)],c)
  }
  return samples
}

// Transport a rounded cross section along the hand-drawn scroll. The taper is
// included in the normals, so a pointed end also catches the sun at a low angle.
function sweep(g:Build,s:number,path:Section[],n:number,p:Paint,smooth=false){
  if(smooth)path=rounded(path)
  const rings:Pt[][]=[],norms:Pt[][]=[],colors:number[][]=[]
  for(let i=0;i<path.length;i++){
    const [x,y,w,d,z=0]=path[i],a=path[i-1]??path[i],b=path[i+1]??path[i]
    const [tx,ty]=unit(b[0]-a[0],b[1]-a[1],0)
    const len=hypot(b[0]-a[0],b[1]-a[1])
    const row:Pt[]=[],norm:Pt[]=[],ink:number[]=[]
    for(let j=0;j<n;j++){
      const theta=j*TAU/n,u=cos(theta),v=sin(theta)
      const along=((a[2]-b[2])*d*u*u+(a[3]-b[3])*w*v*v)/len
      row.push([s*(x-ty*w*u),s*(y+tx*w*u),s*(z+d*v)])
      norm.push(w?unit(-ty*d*u+tx*along,tx*d*u+ty*along,w*v):i?[tx,ty,0]:[-tx,-ty,0])
      const h=ty*.31+tx*u
      ink.push(!w?p.rim:h<0?blend(p.base,p.shade,-h*.68):blend(p.base,p.rim,h*.7))
    }
    rings.push(row);norms.push(norm);colors.push(ink)
  }
  for(let i=1;i<path.length;i++){
    const a=rings[i-1],b=rings[i],u=norms[i-1],v=norms[i],c=colors[i-1],d=colors[i]
    for(let j=0;j<n;j++){
      const k=(j+1)%n
      if(!path[i-1][2])g.tri(a[j],b[k],b[j],p.base,p.kind,undefined,[u[j],v[k],v[j]],[c[j],d[k],d[j]])
      else if(!path[i][2])g.tri(a[j],a[k],b[j],p.rim,p.kind,undefined,[u[j],u[k],v[j]],[c[j],c[k],d[j]])
      else g.quad(a[j],a[k],b[k],b[j],p.base,p.kind,undefined,[u[j],u[k],v[k],v[j]],[c[j],c[k],d[k],d[j]])
    }
  }
  for(const i of [0,path.length-1])if(path[i][2]){
    const a=rings[i]
    for(let j=2;j<n;j++)g.tri(a[0],a[j-1],a[j],p.shade,p.kind)
  }
}

// A creased fin, or a relief on one cheek. The folded spine lets the two
// faces read distinctly in silhouette and on a backlit roof.
function crest(g:Build,s:number,edge:XZ[],tip:Pt,col:number,k:number,z=0){
  const points:Pt[]=edge.map(([x,y])=>[x*s,y*s,z*s])
  for(const dir of sides){
    if(z&&dir*z<0)continue
    const apex:Pt=[tip[0]*s,tip[1]*s,(z+dir*tip[2])*s]
    const root:Pt=[tip[0]*s,tip[1]*s,z*s*.45]
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length]
      const paint=a[0]<b[0]?tint(col,.87):col
      g.tri(a,b,apex,paint,k,undefined,undefined,[paint,paint,tint(col,1.16)])
      if(z)g.tri(b,a,root,tint(col,.74),k)
    }
  }
}

function corner(g:Build,s:number,p:Paint,rich:boolean){
  sweep(g,s,[
    [-.242,-.036,.057,.086],[-.095,.042,.139,.173],[.069,.133,.146,.162],
    [.207,.206,.118,.128],[.318,.347,.085,.096],[.351,.492,.064,.074],
    [.334,.633,.038,.042],[.269,.775,0,0],
  ],rich?8:6,p,rich)
  // Back-swept inner leaf. It touches the tip only at its crest, leaving
  // a sliver of sky between the two ridges of the casting.
  sweep(g,s,[
    [-.017,.126,.081,.109],[-.044,.283,.066,.085],[.04,.397,.049,.066],
    [.19,.446,.035,.048],[.32,.562,0,0],
  ],rich?6:4,{...p,base:p.rim},rich)
  const detail=g.detail(1)
  crest(detail,s,[[.14,.179],[.355,.149],[.509,.222],[.402,.251],[.275,.328]],
    [.31,.221,.068],p.base,p.kind)
  if(!rich)return
  const close=g.detail(2)
  for(const sign of sides){
    crest(detail,s,[[-.144,.112],[.022,.041],[.182,.14],[.132,.206],[-.024,.233]],
      [.041,.144,.044],p.enamel,K.plain,.143*sign)
    crest(close,s,[[-.082,.132],[.035,.085],[.156,.154],[.054,.19]],
      [.048,.14,.027],p.rim,p.kind,.181*sign)
    close.oval(.043*s,.144*s,.205*sign*s,.024*s,.024*s,.014*s,p.shade,p.kind,6,3)
  }
}

function ridge(g:Build,s:number,p:Paint,rich:boolean){
  // A bifurcated fish tail above a head that grips the ridge beam.
  sweep(g,s,[
    [-.102,.104,.139,.212],[.083,.133,.189,.246],[.263,.224,.178,.193],
    [.388,.377,.146,.153],[.426,.55,.126,.121],[.379,.711,.108,.108],
    [.245,.831,.092,.096],[.061,.873,.067,.078],[-.075,.937,.034,.044],
    [-.145,1.052,0,0],
  ],rich?10:8,p,rich)
  sweep(g,s,[
    [-.046,.305,.077,.12],[-.131,.444,.066,.083],[-.119,.57,.056,.073],
    [-.018,.655,.046,.061],[.125,.693,.039,.047],[.263,.816,0,0],
  ],rich?6:5,{...p,base:blend(p.base,p.rim,.41)},rich)
  crest(g,s,[[.212,.817],[.395,.883],[.576,1.035],[.536,.835],[.472,.683],[.366,.627]],
    [.409,.799,.084],p.base,p.kind)
  crest(g,s,[[.22,.249],[.449,.141],[.591,.192],[.681,.333],[.475,.276],[.348,.358]],
    [.444,.23,.078],p.rim,p.kind)
  // Raised upper muzzle and lower jaw are separate, with a real gap between them.
  sweep(g,s,[
    [-.463,.283,0,0],[-.435,.278,.052,.114],[-.364,.25,.087,.165],[-.236,.237,.069,.186],
    [-.086,.28,.122,.222],[.033,.271,.12,.234],[.184,.209,.081,.157],
  ],rich?10:5,p,rich)
  sweep(g,s,[
    [-.399,.058,.018,.204],[-.294,.014,.052,.234],[-.11,.035,.069,.244],[.068,.097,.092,.201],
  ],rich?8:6,{...p,base:blend(p.base,p.shade,.21)},rich)
  const d=g.detail(1),near=g.detail(2)
  if(rich){
    crest(d,s,[[.384,.435],[.539,.515],[.659,.661],[.617,.503],[.561,.426],[.429,.388]],
      [.528,.496,.072],p.base,p.kind)
    crest(d,s,[[.433,.551],[.489,.717],[.604,.843],[.588,.711],[.517,.553]],
      [.499,.661,.074],p.rim,p.kind)
  }
  for(const sign of sides){
    const cheek=(z:number)=>sign*z
    const eye=(x:number,y:number,z:number,rx:number,ry:number,color:number,k:number)=>{
      const v:Pt=[x*s,y*s,sign*z*s]
      const edge=(a:number):Pt=>[v[0]+rx*s*cos(a),v[1]+s*(ry*sin(a)*(1-abs(cos(a))*.26)+.11*rx*cos(a)),v[2]]
      const count=rich?12:6
      for(let i=0;i<count;i++){
        const a=edge(i*TAU/count),b=edge((i+1)*TAU/count)
        d.tri(a,b,[v[0],v[1],v[2]+.017*s*sign],color,k)
        d.tri(b,a,[v[0],v[1],v[2]-.059*s*sign],color,k)
      }
    }
    eye(-.065,.293,.232,.086,.059,p.enamel,K.plain)
    eye(-.075,.293,.249,.036,.036,p.rim,p.kind)
    crest(d,s,[[-.187,.34],[-.063,.395],[.071,.412],[.167,.481],[.102,.361],[-.049,.339]],
      [.018,.369,.042],p.rim,p.kind,cheek(.212))
    const tooth=(x:number,y:number,z:number):Pt=>[x*s,y*s,cheek(z)*s]
    const root=[tooth(-.346,.227,.106),tooth(-.27,.223,.118),tooth(-.31,.207,.172)]
    const tip=tooth(-.309,.071,.183)
    for(let i=0;i<3;i++)d.tri(root[i],root[(i+1)%3],tip,i===0?p.base:p.rim,p.kind)
    crest(d,s,[[-.399,.252],[-.348,.242],[-.317,.275],[-.383,.294]],
      [-.362,.264,.017],p.enamel,K.plain,cheek(.162))
    if(!rich)continue
    near.oval(-.086*s,.295*s,cheek(.264)*s,.017*s,.023*s,.011*s,p.enamel,K.plain,6,3)
    // Three overlapping gilt scales, spaced along the outside bend.
    for(const [x,y,z,a] of [[.187,.247,.22,.58],[.344,.367,.157,.944],[.409,.528,.122,1.423]]){
      const arc=(u:number,v:number):XZ=>[x+cos(a)*u-sin(a)*v,y+sin(a)*u+cos(a)*v]
      crest(near,s,[arc(-.08,-.082),arc(.037,-.065),arc(.079,0),arc(.037,.067),arc(-.08,.082),arc(-.021,0)],
        [x+.017*cos(a),y+.017*sin(a),.036],p.enamel,K.plain,cheek(z))
      crest(near,s,[arc(-.051,-.055),arc(.041,0),arc(-.051,.055),arc(-.009,0)],
        [x,y,.013],p.rim,p.kind,cheek(z+.031))
    }
    // Fine spiral whiskers sit clear of the textured ridge.
    sweep(near,s,[
      [-.334,.225,.021,.018,cheek(.141)],[-.29,.156,.022,.021,cheek(.204)],
      [-.177,.117,.019,.019,cheek(.249)],[-.048,.125,.017,.017,cheek(.271)],
      [.064,.183,.016,.016,cheek(.258)],[.071,.23,.013,.013,cheek(.253)],
      [.032,.242,.011,.011,cheek(.251)],[.009,.217,.008,.008,cheek(.248)],
      [.025,.201,0,0,cheek(.246)],
    ],5,{...p,base:p.rim},true)
  }
}

export function dragonTip(g:Build,point:Pt,heading:number,scale:number,style:RoofStyle,major=false){
  const f=g.at(...point,heading)
  const paint:Paint={
    base:style.gold?blend(style.trim,0xd1893e,.23):blend(style.edge,style.light,.12),
    rim:style.gold?blend(style.trim,0xffefb7,.53):blend(style.light,C.milk,.16),
    shade:style.gold?blend(C.goldDark,style.ridge,.34):style.tile,
    enamel:style.gold?blend(style.ridge,0x12383c,.78):tint(style.ridge,.61),
    kind:style.gold?K.gold:K.plain,
  }
  const rich=style.gold&&abs(f.x)<=30
  if(major)ridge(f,scale,paint,rich)
  else corner(f,scale,paint,rich)
}

// A turned lotus plinth, three recurved canopy disks and a jewel held in a
// second, open lotus. All rings share vertices geometrically to avoid cracks.
export function finial(g:Build,x:number,y:number,z:number,size=1,col=C.gold){
  const f=g.at(x,y,z),d=f.detail(1),n=size>1.55?16:12
  const gold=col,bright=blend(col,0xfff0c2,.49),aged=blend(col,0x4e3f38,.43)
  const inlay=blend(0x173740,col,.16),jewel=blend(0x2d7979,col,.095)
  const shape:[number,number,number][]=[
    [-.058,.486,aged],[.021,.489,bright],[.066,.448,gold],[.104,.447,inlay],
    [.139,.453,bright],[.174,.371,aged],[.322,.237,gold],[.352,.243,bright],
    [.391,.183,aged],[.422,.161,inlay],
  ]
  for(let i=0;i<3;i++){
    const h=.425+.182*i,r=.32-.047*i
    shape.push([h,r*.64,aged],[h+.021,r,aged],[h+.058,r*.987,bright],
      [h+.119,r*.451,gold],[h+.167,r*.426,inlay])
  }
  shape.push([.982,.138,bright],[1.037,.166,gold],[1.153,.194,jewel],
    [1.225,.181,jewel],[1.314,.115,jewel],[1.348,.107,bright],[1.383,.079,gold],
    [1.448,.092,bright],[1.526,.046,gold],[1.737,0,bright])
  const ring=(radius:number,h:number,a:number):Pt=>[size*radius*cos(a),size*h,size*radius*sin(a)]
  for(let j=1;j<shape.length;j++){
    const [low,r]=shape[j-1],[high,q,paint]=shape[j],mat=paint===jewel||paint===inlay?K.plain:K.gold
    for(let i=0;i<n;i++){
      const a=TAU*i/n,b=TAU*(i+1)/n
      const A=ring(r,low,a),B=ring(q,high,a),C=ring(q,high,b),D=ring(r,low,b)
      if(q===0)f.tri(A,B,D,paint,mat)
      else f.quad(A,B,C,D,paint,mat)
      if(j===1&&i>0&&i<n-1)f.tri(ring(r,low,0),A,D,aged,K.gold)
    }
  }
  for(let i=0;i<8;i++){
    const a=i*PI/4
    // Stagger the lower petals and the eight prongs of the gem setting.
    for(const upper of [false,true]){
      const angle=a+(upper?PI/8:0)
      const petal=(r:number,h:number,da=0)=>ring(r,h,angle+da)
      const tip=upper?petal(.212,1.284):petal(.268,.384)
      const base=upper?petal(.076,.949):petal(.402,.128)
      const spine=upper?petal(.247,1.138):petal(.419,.258)
      for(const sign of sides){
        const mid=upper?petal(.211,1.117,.283*sign):petal(.359,.245,.334*sign)
        const foot=upper?petal(.139,1.029,.216*sign):petal(.383,.159,.271*sign)
        d.tri(base,foot,spine,aged,K.gold)
        d.tri(foot,mid,spine,gold,K.gold)
        d.tri(mid,tip,spine,sign>0?bright:gold,K.gold)
      }
    }
    const [u,v,w]=ring(.334,.234,a+PI/8)
    d.oval(u,v,w,size*.034,size*.052,size*.034,bright,K.gold,6,3)
  }
}
