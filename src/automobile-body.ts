import type {Model} from './automobile-models'
import { Build, K } from './geometry'
import {markTrim} from './vehicle-wear'
import {motorBay} from './automobile-action'
import {runningGear} from './automobile-running'
import {doorSwitches,interiorFittings} from './automobile-cabin'
import { PI, half, sin, cos, max, abs, mix, sat, smooth, tint, blend, type Pt, type XZ } from './math'
import { type Car, bulb, glass, sides, ivory, ink, steel, rubber, chrome, navy, gold, amber, graphite, alloy, optic, panel, pad, disk, ring, lily, ribbon, cabin, bar,wiperArms } from './automobile-parts'

// The side, bonnet and wheel arch are sampled from one continuous envelope.
// A larger tumblehome and rounder ends give the two-seater its compact shape.
function waist(c:Car,z:number){
  const nose=sat((z-c.front)/(c.B-c.front)),tail=sat((c.rear-z)/(c.B+c.rear))
  return c.mini?.82-.107*nose**1.8-.059*tail**2:.836-.128*nose**1.52+.041*tail
}
export function span(c:Car,z:number,y:number){
  const a=abs(z)/c.B,u=sat((a-(c.mini?.787:.861))/(c.mini?.213:.139))
  const corner=(c.mini?.126:.104)*u*u+.012*a*a
  const lower=sat((.44-y)/.25),upper=sat((y-waist(c,z)+.161)/.161)
  // Stamp a concave waist between the wheel arches. The shoulder has a
  // separate return so sun and sky run in distinct ribbons along a door.
  const panel=1-smooth(c.A-.5,c.A-.09,abs(z))
  const scoop=(c.mini?.018:.023)*panel*Math.exp(-(((y-.423)/.084)**2))
  const crest=(c.mini?.007:.012)*Math.exp(-(((y-waist(c,z)+.19)/.049)**2))
  return c.W-corner-(c.mini?.057:.035)*lower**2-(c.mini?.057:.046)*upper**2-scoop+crest*(1-u)
}
export function dome(c:Car,x:number,z:number){
  const h=waist(c,z),u=x/span(c,z,h)
  const ridge=Math.exp(-((abs(u)-.75)**2)*70)-Math.exp(-.25*.25*70)
  const crown=(.051-.017*abs(z/c.B))*(1-u*u)
  const cove=Math.exp(-((abs(u)-.58)**2)*97)*(1-u*u)
  return h+crown+.019*ridge*(c.mini?1:.72)-.013*cove
}
function domeNormal(c:Car,[x,,z]:Pt):Pt{
  const dx=dome(c,x-.004,z)-dome(c,x+.004,z),dz=dome(c,x,z-.004)-dome(c,x,z+.004)
  const f=1/Math.hypot(dx,.008,dz)
  return [dx*f,.008*f,dz*f]
}
function lacquer(tone:number){
  const value=(tone>>>16)*.278+(tone>>8&255)*.568+(tone&255)*.154
  return tint(tone,.969-.112*smooth(166,237,value))
}
// The baked prototype records offsets for every variable paint colour. Include
// the shaded sides of the rounded lamp panels and the roof's bevels too.
export function paintFamily(c:Car){
  const {tone,trim}=c,coat=lacquer(tone)
  return {tone,trim,coat,band:blend(tone,0xb9c3c3,.207),low:tint(tone,.85),
    mid:tint(tone,.91),lip:tint(tone,.84),shade:tint(coat,.96),
    seam:blend(tone,ink,.65),shut:blend(tone,ink,.7),
    panelEdge:tint(tone,.8),innerEdge:tint(trim,.8),roofEdge:tint(coat,.69),
    roofTop:blend(coat,ivory,.14),trimShade:tint(trim,.69),trimTop:blend(trim,ivory,.14),
    toneShade:tint(tone,.69),toneTop:blend(tone,ivory,.14)}
}
function side(c:Car,s:number,z:number,y:number,offset=0):Pt{return [s*(span(c,z,y)+offset),y,z]}
function sideNormal(c:Car,s:number,z:number,y:number):Pt{
  const dy=span(c,z,y-.005)-span(c,z,y+.005),dz=span(c,z-.005,y)-span(c,z+.005,y)
  const f=1/Math.hypot(.01,dy,dz)
  return [.01*s*f,dy*f,dz*f]
}
// The hinge and all edges are expressed in local coach coordinates. Both
// moving skins and their stationary jambs sample the same section stations.
export const jamb=(c:Car)=>c.mini?-.584:-.258
export const hinge=(c:Car)=>c.front-.043
export const pivot=(c:Car)=>c.W-.018
export const gripZ=(c:Car)=>c.mini?-.433:-.115
export const gripX=(c:Car)=>span(c,gripZ(c),.713)+.020
export const insideGrip=(c:Car)=>(hinge(c)+jamb(c))*.5+.094
// A deep pull on the wide cab keeps the latch inside the seated arm span.
export const pullDepth=(c:Car)=>max(0,c.W-c.seat.x-.628)
const threshold=.322
function stations(c:Car,far:boolean){
  const n=far?6:18,zs:[number,number][]=[],low=c.mini?.19:.161
  const append=(z:number,y=low)=>zs.push([z,y])
  append(-c.B);append(-c.B+.067)
  if(!far)append(-c.B+(c.mini?.123:.223))
  for(const s of sides){
    const axle=c.A*s
    append(axle-c.arch)
    for(let i=0;i<=n;i++){
      const a=PI*i/n
      append(axle-c.arch*cos(a),c.R+c.arch*sin(a))
    }
    append(axle+c.arch)
    if(s===-1){
      if(c.mini)append(c.rear)
      if(!far&&!c.mini){append(-.75);append(-.503)}
      if(!far){
        append(jamb(c))
        if(c.mini)append(-.31)
      }
      append(0)
      if(!far){
        append(.176);append(.352)
        if(!c.mini)append(.546)
        append(hinge(c))
      }
      append(c.front)
    }
  }
  if(!far)append(c.B-(c.mini?.123:.223))
  append(c.B-.067);append(c.B)
  return zs
}
function flanks(g:Build,c:Car,far:boolean,leaf=0){
  const {tone,trim,mini,patrol}=c
  const zs=stations(c,far),lower=mini?.19:.161
  const paint=patrol?navy:tone,finish=paintFamily(c)
  const sections=(z:number,base:number):number[]=>{
    const high=waist(c,z),h=high-.82
    const rows=far?[lower,.348,mini?.514:.655,mini?.634:.677,high]:
      [lower,.232,.253,.291,threshold,.347,.425,.497+h*.61,.51+h*.61,.526+h*.61,
        .633+h*.69,.645+h*.69,.656+h*.69,high-.077,high-.042,high-.027,high]
    return rows.map(y=>max(y,base))
  }
  const lowerTone=trim,band=finish.band
  const colors=far?[lowerTone,paint,mini?band:patrol?amber:steel,tone]:[
    ink,mini?alloy:graphite,lowerTone,trim,trim,patrol?tint(navy,.85):finish.low,paint,
    mini?finish.mid:paint,paint,mini?band:paint,patrol?amber:paint,
    mini?finish.low:patrol?ivory:steel,tone,tone,trim,tone]
  for(const s of sides){
    if(leaf&&leaf!==s)continue
    let prev:Pt[]=[],prevN:Pt[]=[]
    for(const [z,base]of zs){
      const ys=sections(z,base)
      const row=ys.map(y=>side(c,s,z,y)),norms=ys.map(y=>sideNormal(c,s,z,y))
      // At both tangencies the next station starts a vertical return
      // at the same Z. No skin spans that zero-width interval. For a row
      // clipped by the arch, emit just the surviving half-triangle.
      if(prev.length&&abs(z-prev[0][2])>1e-7)for(let i=0;i<ys.length-1;i++){
        const left=prev[i+1][1]-prev[i][1]<1e-7,right=ys[i+1]-ys[i]<1e-7
        if(left&&right)continue
        const movable=!far&&z<=hinge(c)&&prev[i][2]>=jamb(c)&&ys[i]>=threshold
        if(movable!==!!leaf)continue
        const normals=[prevN[i],prevN[i+1],norms[i+1],norms[i]]
        const kind=i===0?0:K.car
        if(left)g.tri(prev[i],row[i+1],row[i],colors[i],kind,undefined,[prevN[i],norms[i+1],norms[i]])
        else if(right)g.tri(prev[i],prev[i+1],row[i],colors[i],kind,undefined,[prevN[i],prevN[i+1],norms[i]])
        else g.quad(prev[i],prev[i+1],row[i+1],row[i],colors[i],kind,undefined,normals)
      }
      prev=row;prevN=norms
    }
    if(leaf)continue
    for(const dir of sides){
      const axle=c.A*dir,n=far?6:18
      const shape=(dr:number,dx:number):Pt[]=>{
        const row:Pt[]=[]
        for(let j=-1;j<=n+1;j++){
          const a=PI*sat(j/n),y=j===-1||j===n+1?lower:c.R+(c.arch+dr)*sin(a)
          row.push(side(c,s,axle-(c.arch+dr)*cos(a),y,dx))
        }
        return row
      }
      const p=shape(-.004,.011)
      ribbon(g,p,p.map(([,y,z])=>[s*(c.W-.297),y,z]),ink,0,false)
      if(!far){
        const q=shape(.009,.018),r=shape(.029,.022),u=shape(.041,.009)
        ribbon(g,p,q,ink,0,false)
        ribbon(g,q,r,mini?graphite:trim,K.car,false)
        ribbon(g,r,u,mini?alloy:patrol?navy:finish.lip,K.car,false)
        ribbon(g,u,shape(.054,-.003),tone,K.car,false)
      }
    }
    if(!far)door(g,c,s,finish.shut)
  }
  if(leaf)return
  g.box(0,.16,0,(c.W-.271)*2,.057,c.B*1.959,ink)
  for(const z of [-c.A,c.A])g.box(0,.171,z,(c.W-.265)*2,c.R*1.595,c.arch*2,ink)
  // Front and rear valances share every boundary with the adjacent side panels.
  for(const dir of sides){
    const z=dir*c.B,ys=sections(z,lower)
    const clearCoat=finish.coat
    for(let i=1;i<ys.length;i++){
      const a=ys[i-1],b=ys[i],col=a<.274?trim:(c.patrol&&a<.64?navy:tone)
      const count=far?1:12
      for(let j=0;j<count;j++){
        const l=dir*(2*j/count-1),r=dir*(2*(j+1)/count-1)
        g.quad(side(c,l,z,a),side(c,r,z,a),side(c,r,z,b),side(c,l,z,b),col,K.car)
      }
    }
    const widths=far?[-1,-.62,0,.62,1]:[-1,-.947,-.863,-.791,-.741,-.675,-.615,-.558,-.454,-.248,0,.248,.454,.558,.615,.675,.741,.791,.863,.947,1]
    const start=dir>0?c.front:c.rear
    if(dir>0)motorBay(g,c,far,waist(c,z))
    const cap=dir>0?markTrim(g):undefined
    const rows=[...new Set(zs.map(p=>p[0]).filter(v=>v*dir>start*dir+.00001))]
    rows.push(start)
    if(!c.mini&&dir<0)rows.push(-1.505)
    rows.sort((a,b)=>dir*(a-b))
    let prev:Pt[]=[],prevN:Pt[]=[]
    for(const zz of rows){
      const w=span(c,zz,waist(c,zz))
      const points:Pt[]=widths.map(t=>[w*t,dome(c,t*w,zz),zz])
      const normals=points.map(p=>domeNormal(c,p))
      if(prev.length&&prev[0][2]!==zz)for(let i=1;i<points.length;i++){
        const shade=abs(zz-start)<.12?finish.shade:clearCoat
        g.quad(prev[i-1],prev[i],points[i],points[i-1],clearCoat,K.car,undefined,[prevN[i-1],prevN[i],normals[i],normals[i-1]],[shade,shade,clearCoat,clearCoat])
      }
      prev=points;prevN=normals
    }
    const h=waist(c,z)
    const base:Pt[]=prev.map(([x])=>[x,h,z])
    const a=dir>0?base:prev,b=dir>0?prev:base
    for(let i=1;i<a.length;i++){
      if(i===1)g.tri(a[0],a[1],b[1],tone,K.car)
      else if(i===a.length-1)g.tri(a[i-1],a[i],b[i-1],tone,K.car)
      else g.quad(a[i-1],a[i],b[i],b[i-1],tone,K.car)
    }
    if(!far){
      for(const s of sides){
        const line=(offset:number):Pt[]=>rows.map(v=>{
          const x=s*(span(c,v,waist(c,v))*.807+offset)
          return [x,dome(c,x,v)+.003,v]
        })
        ribbon(g,line(-.004),line(.004),finish.seam,0,false)
      }
      if(mini&&dir>0){
        for(const s of sides){
          const hood=(x:number,v:number):Pt=>[s*x,dome(c,s*x,v)+.004,v]
          for(let j=0;j<5;j++){
            const a=.657+.031*j
            const l=.362-j*.007
            g.quad(hood(.201,a),hood(.201,a+.014),hood(l,a+.014),hood(l+.005,a),graphite)
          }
          const p=hood(.464,.643)
          g.oval(...p,.022,.011,.01,graphite,K.car,6,3)
        }
      }
      if(dir>0&&!mini){
        for(const s of sides){
          for(let i=0;i<13;i++){
            const x=s*(.084+i*.032),a=start+.075,b=a+.062
            g.quad([x,dome(c,x,a)+.003,a],[x,dome(c,x,b)+.003,b],[x+.011,dome(c,x+.011,b)+.003,b],[x+.011,dome(c,x+.011,a)+.003,a],c.trim)
          }
        }
      }
    }
    cap?.(3)
  }
}

function outerHandle(g:Build,c:Car,s:number,handle:number){
  const d=g.at(s*span(c,handle,.713),.713,handle,s*half)
  panel(d,0,0,.005,.191,.046,.019,.013,c.trim)
  for(const k of [-1,1])d.bevel(k*.065,-.011,.011,.024,.022,.022,chrome,K.car,.009)
  panel(d,0,.001,.028,.151,.024,.014,.009,steel,K.car,2,true)
  d.box(.076*s,-.009,.013,.012,.019,.005,amber)
}
function door(g:Build,c:Car,s:number,seam:number){
  const {mini,patrol,W}=c
  const line=(points:XZ[])=>{
    for(let i=1;i<points.length;i++){
      const [a,b]=points[i-1],[u,v]=points[i]
      g.rod(side(c,s,a,b,.001),side(c,s,u,v,.001),.005,seam,0,4)
    }
  }
  if(!mini){
    line([[-.258,.322],[-.815,.322],[-.914,.416],[-1.057,.657],[-1.168,.758],[-1.23,.838]])
    outerHandle(g,c,s,-.897)
  }
  // A folded sill rail and recessed charging port fit the body contour.
  const sill=mini?.63:.867
  const strip=(z:number,y:number,u:number):Pt=>side(c,s,z,y,u)
  g.quad(strip(-sill,.231,.024),strip(-sill+.073,.291,.025),strip(sill-.074,.291,.025),strip(sill,.231,.024),graphite,K.car)
  g.quad(strip(-sill,.231,.024),strip(-sill,.22,-.001),strip(sill,.22,-.001),strip(sill,.231,.024),ink)
  const rail=g.at(s*(span(c,0,.256)+.036),.261,0,s*half)
  const sk=(a:number,h:number,out:number):Pt=>[a*sill,h+.017*a*a,out-.012*a*a]
  const bead=[[-.98,.019,-.025],[-.83,.003,.001],[.78,.003,.001],[.98,.019,-.025]]
  for(let j=0;j<3;j++){
    const [l,y,z]=bead[j],[u,v,w]=bead[j+1]
    const a=sk(l,y,z),b=sk(u,v,w),d=sk(l,y-.03,z-.008),e=sk(u,v-.03,w-.008)
    rail.quad(d,e,b,a,mini?rubber:ink,K.rubber)
    rail.quad(a,b,sk(u,v+.009,w-.003),sk(l,y+.009,z-.003),mini?chrome:steel,K.car)
    rail.quad(d,sk(l,y-.041,z-.025),sk(u,v-.041,w-.025),e,c.trim,K.car)
  }
  for(let i=0;i<3;i++){
    const u=s*(sill-.285-i*.036)
    rail.quad([u,-.024,-.003],[u+s*.021,-.024,-.003],[u+s*.031,-.004,.003],[u+s*.01,-.004,.003],i===0?amber:steel,K.car)
  }
  for(const dir of sides){
    disk(rail,(sill-.068)*dir,-.004,.008,.012,.009,ink,0,6)
    disk(rail,(sill-.068)*dir,-.004,.01,.007,0,chrome,K.car,6)
  }
  if(s===1){
    const z=mini?-.838:-1.546,y=mini?.654:.714
    const plug=g.at(s*span(c,z,y),y,z,s*half)
    panel(plug,0,0,.004,.179,.096,.018,.028,c.trim)
    panel(plug,-.017,0,.008,.133,.082,.01,.022,c.tone,K.car,2)
    for(let i=0;i<3;i++)plug.box(.067,-.025+.021*i,.008,.012,.011,.005,steel,bulb.display)
  }
  if(patrol){
    const badge=g.at(s*(W+.004),.505,-.589,s*half)
    badge.quad([-.115,.074,0],[0,.129,0],[.115,.074,0],[0,-.126,0],gold,K.gold)
    badge.quad([-.079,.069,.002],[0,.100,.002],[.079,.069,.002],[0,-.085,.002],navy)
    lily(badge,0,.013,.005,.064,ivory)
    for(let i=0;i<3;i++){
      const z=-.765+i*.077
      g.quad(side(c,s,z,.35,.007),side(c,s,z+.046,.35,.007),
        side(c,s,z+.085,.393,.007),side(c,s,z+.039,.393,.007),i===0?amber:steel)
    }
  }
  if(!patrol){
    for(let i=0;i<3;i++){
      const q=g.at(s*(W+.003),mini?.469:.503,(mini?.591:.767)+i*(mini?.039:.056),half*s)
      q.quad([0,-.033,0],[s*.021,-.033,0],[-s*.007,.045,0],[-s*.036,.045,0],c.trim,K.car)
      q.quad([s*.014,-.029,.001],[s*.02,-.029,.001],[-s*.008,.041,.001],[-s*.016,.041,.001],i===2?amber:alloy)
    }
  }
  const lamp=g.at(s*span(c,c.A,.691),.691,c.A,s*half)
  panel(lamp,0,0,.011,.096,.029,.023,.012,steel,K.car,2)
  panel(lamp,0,0,.014,.079,.019,.004,.008,0xf4a344,s===1?bulb.left:bulb.right,2)
}

// Headlight, rear light, and number plate subassemblies face local +Z.
export function plate(g:Build,c:Car,y:number,z:number){
  panel(g,0,y,z,.404,.143,.024,.012,ink)
  panel(g,0,y,z+.005,.388,.123,.008,.008,steel,K.car,2)
  panel(g,0,y,z+.008,.375,.114,.004,.006,0x27323c,0,1)
  g.box(-.168,y-.056,z+.009,.023,.112,.003,c.patrol?0x78afb9:amber)
  g.sign(.011,y-.05,z+.011,.303,.099,c.patrol?'巡·A01':c.mini?'山·K716':'海·S508',0xebeee7,-1,'plate')
  for(const s of sides)disk(g,.178*s,y+.037,z+.013,.006,0,alloy,K.car,6)
}
function badge(g:Build,y:number,z:number){
  disk(g,0,y,z+.001,.055,.014,graphite,K.car,16)
  ring(g,0,y,z+.001,.055,.046,chrome,K.car,16,.005)
  disk(g,0,y,z+.005,.046,.004,0x143536,K.car,16)
  lily(g,0,y-.009,z+.007,.041,0xffce77,K.gold)
}
// The annular daytime signature stays distinct from the main projector.
// The two rear rings surround separate brake and reversing lamps.
function roundLight(g:Build,x:number,y:number,z:number,r:number,rear:boolean){
  disk(g,x,y,z,r,.076,ink,K.plain,24)
  ring(g,x,y,z+.001,r,r*.922,graphite,K.car,24,.015)
  ring(g,x,y,z+.016,r*.922,r*.872,steel,K.car,24,.003)
  disk(g,x,y,z+.017,r*.873,0,rear?0x461c29:optic,K.darkGlass,24)
  ring(g,x,y,z+.018,r*.867,r*.814,rear?0x9c1b35:0x8bb2ce,K.car,24,.002)
  // Small moulded prisms make a scalloped return behind the running ring.
  for(let j=0;j<18;j++){
    const a=PI*j/9
    const cell=(u:number,t:number):Pt=>[x+r*cos(a+u)*t,y+r*sin(a+u)*t,z+.0205-.012*(t-.562)]
    g.quad(cell(.006,.559),cell(.27,.56),cell(.24,.643),cell(.068,.642),j%2?rear?0xb42b48:chrome:rear?0x752339:steel,K.car)
  }
  const pt=(a:number,q:number):Pt=>[x+cos(a)*r*q,y+sin(a)*r*q,z+.021]
  const intervals=rear?4:2,step=2*PI/intervals,n=28/intervals
  for(let j=0;j<intervals;j++){
    for(let i=0;i<n;i++){
      const a=j*step+.048+(step-.096)*i/n,b=a+(step-.096)/n
      g.quad(pt(a,.795),pt(b,.795),pt(b,.648),pt(a,.648),ivory,rear?bulb.tail:bulb.running)
    }
  }
  disk(g,x,y,z+.022,.55*r,0,ink,0,20)
  if(rear){
    const w=r*.602
    ring(g,x,y,z+.023,r*.528,r*.463,0x932136,K.car,18,-.001)
    for(const i of [-1,0,1]){
      const len=i===0?1.38:1
      panel(g,x,y+i*r*.244,z+.024,w*len,r*.165,0,.006,0xcf2843,bulb.stop,1)
    }
  }else{
    ring(g,x,y,z+.023,.471*r,.393*r,alloy,K.car,18,.002)
    disk(g,x,y,z+.027,.391*r,0,chrome,bulb.head,18)
    ring(g,x,y,z+.0276,.389*r,.29*r,0x81a2b6,K.car,18,.006)
    disk(g,x,y,z+.034,.287*r,0,chrome,bulb.head,18)
    panel(g,x,y-.002,z+.035,.143,.012,0,.004,ivory,bulb.running,1)
    panel(g,x,y+.022,z+.035,.064,.007,0,.003,ivory,K.car,1)
  }
}
// A compound-curved bumper return blends the rear and front faces into
// the quarter-panels. Each section follows the actual shell at the corners.
function bumper(g:Build,c:Car,dir:number){
  const r=c.mini?.079:.057
  for(const s of sides){
    const section=(u:number):Pt[]=>{
      const a=u*half,z=c.B-(c.mini?.122:.173)*(1-cos(a))
      const line=(y:number,x:number,d:number):Pt=>{
        const w=span(c,z,y)
        return [s*mix(w-(c.mini?.068:.078),w+x,sin(a)),y,dir*(z+d*cos(a))]
      }
      return [line(.206,.004,r*.54),line(.239,.013,r*.84),line(.26,.017,r),
        line(.309,.017,r*1.06),line(.382,.016,r*.89),line(.419,.009,r*.49),
        line(.439,.002,.006),line(.474,-.003,-.007)]
    }
    const colors=[ink,graphite,c.trim,c.patrol?navy:c.tone,c.patrol?navy:c.tone,c.trim,c.tone]
    let prev=section(0)
    for(let j=1;j<=6;j++){
      const now=section(j/6)
      for(let i=0;i<colors.length;i++)g.quad(prev[i],now[i],now[i+1],prev[i+1],colors[i],i?K.car:K.rubber)
      prev=now
    }
  }
}
// Each rear lamp is built as an insert. The outboard end curves away
// from the boot lid, with a red light guide over a smoked reflector bed.
function rearLights(d:Build,c:Car){
  panel(d,0,.638,.022,1.545,.192,.067,.043,ink,K.rubber,4)
  const p=(s:number,u:number,y:number,dh:number):Pt=>{
    const a=smooth(.54,.794,u)
    return [s*u,y+.027*a+.019*u*u,.044+dh-.012*a]
  }
  for(const s of sides){
    const strip=(l:number,r:number,lo:number,hi:number,z:number,k:number,col:number,dist=0,n=9)=>{
      for(let j=0;j<n;j++){
        const x=mix(l,r,j/n),q=mix(l,r,(j+1)/n)
        d.quad(p(s,x,lo,z),p(s,q,lo,z),p(s,q,hi,z+dist),p(s,x,hi,z+dist),col,k)
      }
    }
    strip(.001,.755,.579,.696,-.005,K.car,0x4f1725)
    strip(.001,.755,.696,.716,-.004,K.car,0x251c24,-.006)
    strip(.001,.755,.716,.722,-.009,K.car,alloy,-.008)
    strip(.001,.755,.571,.582,-.012,K.car,0x7c2d35,.008)
    strip(.001,.747,.669,.692,.003,bulb.tail,ivory,.002)
    strip(.001,.747,.691,.694,.005,K.car,0xff8c80)
    strip(.115,.281,.623,.641,.005,K.car,0x702536,.002,3)
    strip(.146,.31,.609,.616,.004,K.car,steel,0,3)
    for(let j=0;j<4;j++){
      const u=.314+j*.098
      const a=p(s,u,.599,.007),b=p(s,u+.057,.599,.007)
      const e=p(s,u+.089,.659,.008),f=p(s,u+.033,.659,.008)
      d.quad(a,b,e,f,ivory,bulb.stop)
      d.quad(a,f,p(s,u+.027,.659,.002),p(s,u-.009,.59,.001),0x9a2438,K.car)
      d.quad(f,e,p(s,u+.093,.664,.001),p(s,u+.027,.664,.001),0xff9482,K.car)
    }
    d.quad(p(s,.727,.6,.006),p(s,.749,.611,.006),p(s,.747,.69,.004),p(s,.724,.682,.004),ivory,bulb.tail)
    strip(.496,.718,.549,.569,.006,s===1?bulb.right:bulb.left,amber,0,6)
    strip(.311,.468,.55,.568,.006,bulb.reverse,ivory,0,3)
    strip(.097,.739,.543,.549,.002,K.car,graphite,-.002)
    // Clear reflectors roll around the quarter panel, with staggered facets.
    for(let j=0;j<4;j++){
      const z=c.B-.052*j,l=z-.052
      const wing=(v:number,y:number,offset:number):Pt=>[s*(span(c,-v,y)+offset),y,v-c.B]
      d.quad(wing(z,.621+j*.015,.005),wing(l,.636+j*.015,.005),
        wing(l,.735-j*.005,.005),wing(z,.74-j*.005,.005),j===0?0x4d1e29:0x842339,K.car)
      d.quad(wing(z,.706-j*.007,.009),wing(l,.699-j*.007,.009),
        wing(l,.714-j*.007,.009),wing(z,.721-j*.007,.009),ivory,bulb.tail)
    }
  }
  // Pressed recess and lamp bridge above the rear plate.
  panel(d,0,.457,.029,.56,.149,.028,.039,c.trim,K.car,4)
  panel(d,0,.462,.034,.523,.131,.014,.034,ink,K.rubber,4)
  panel(d,0,.532,.049,.483,.025,.024,.009,graphite,K.car,2)
  for(const s of sides){
    panel(d,.133*s,.521,.051,.068,.009,.007,.003,ivory,bulb.running,1)
    disk(d,s*.377,.442,.009,.017,.012,c.trim,K.car,8)
    disk(d,s*.377,.442,.011,.012,0,c.tone,K.car,8)
  }
  badge(d,.651,.054)
  plate(d,c,.444,.055)
}
function deckLip(g:Build,c:Car){
  const finish=paintFamily(c),w=c.mini?.588:.739
  const profile=(u:number):Pt[]=>{
    const x=w*u,z=-c.B+.017+.043*u*u,lift=c.mini?.019:.049-.014*u*u
    const edge=(dz:number,y:number):Pt=>[x,dome(c,x,z+dz)+y,z+dz]
    return [edge(-.016,-.041),edge(-.029,-.008),edge(-.038,lift*.53),
      edge(-.033,lift*.86),edge(-.009,lift),edge(.004,lift*.91),edge(.091,lift*.33),edge(.126,-.003)]
  }
  const colors=[finish.shut,c.trim,c.trim,c.mini?chrome:finish.coat,finish.band,c.tone,c.tone]
  let next=profile(-1)
  for(let j=1;j<=16;j++){
    const prev=next
    next=profile(j/8-1)
    for(let i=0;i<colors.length;i++)g.quad(prev[i],prev[i+1],next[i+1],next[i],colors[i],K.car)
    if(j===1||j===16){
      const q=j===1?prev:next
      for(let i=2;i<q.length;i++)g.tri(q[0],q[i-1],q[i],c.trim,K.car)
    }
  }
}
function tinyEnds(g:Build,c:Car,dir:number){
  const d=g.at(0,0,dir*c.B,dir>0?0:PI),front=dir>0
  const {tone,trim}=c
  const shell=markTrim(g)
  // Folded aluminium lip, rubber corner pads and a recessed lower intake.
  panel(d,0,.298,.055,1.331,.182,.143,.066,trim,K.car,4)
  panel(d,0,.307,.062,1.213,.123,.011,.051,ink)
  panel(d,0,.233,.084,1.008,.039,.021,.014,alloy,K.car,2)
  for(const s of sides){
    const pad=d.at(s*.58,.301,.057,s*.21)
    panel(pad,0,0,.02,.119,.131,.113,.036,graphite,K.car,2)
    panel(pad,0,0,.023,.083,.087,.013,.02,ink,0,2)
    panel(pad,0,-.009,.025,.061,.021,0,.006,front?steel:0x8d2735,0,1)
    for(let j=0;j<4;j++)d.box(s*(.267+.059*j),.267,.064,.012,.087,.008,graphite,K.car)
    disk(d,s*.465,.234,.088,.011,0,ink,0,6)
  }
  shell(2*dir)
  if(front){
    panel(d,0,.557,.028,.981,.192,.038,.064,trim,K.car,3)
    panel(d,0,.565,.038,.969,.148,.016,.062,ink)
    for(const s of sides){
      panel(d,s*.226,.606,.041,.364,.015,0,.006,ivory,bulb.running,1)
      for(let j=0;j<6;j++){
        const x=s*(.095+j*.04)
        d.quad([x,.524,.042],[x+s*.018,.524,.042],[x+s*.036,.567,.042],[x+s*.018,.567,.042],alloy,K.car)
      }
      // The housing tapers into the bonnet. Its front lip meets the black
      // projector barrel halfway down.
      const x=s*.477
      d.tube([x,.611,-.306],[x,.611,.018],.145,.16,tone,24,K.car,false)
      d.tube([x,.611,.018],[x,.611,.038],.16,.146,tone,24,K.car,false)
      roundLight(d,s*.477,.611,.072,.147,false)
      panel(d,s*.487,.417,.033,.191,.045,.038,.018,graphite,K.car)
      panel(d,s*.487,.417,.038,.148,.02,.006,.007,ivory,s===1?bulb.left:bulb.right,2)
    }
    badge(d,.58,.052)
    const tag=markTrim(g)
    plate(d,c,.31,.092)
    tag(2*dir)
  }else{
    panel(d,0,.624,.017,1.067,.111,.028,.042,trim,K.car)
    panel(d,0,.65,.023,.949,.015,.007,.006,0x9e2338,bulb.tail)
    panel(d,0,.479,.014,.446,.172,.023,.021,trim)
    plate(d,c,.48,.029)
    badge(d,.638,.029)
    for(const s of sides){
      const arm=(u:number,h:number):Pt=>[s*u,.615+h+.056*u*u,.025-.006*u*u]
      d.quad(arm(.066,0),arm(.403,.012),arm(.404,.027),arm(.065,.024),steel,K.car)
      d.quad(arm(.065,-.008),arm(.403,.001),arm(.404,.008),arm(.066,.001),0x263342,K.car)
      ring(d,s*.493,.602,.035,.116,.108,chrome,K.car,24,.009)
      roundLight(d,s*.493,.602,.034,.107,true)
      panel(d,s*.493,.448,.027,.193,.051,.034,.016,trim,K.car)
      panel(d,s*.46,.448,.031,.085,.021,.003,.007,ivory,bulb.reverse)
      panel(d,s*.541,.448,.031,.056,.021,.003,.007,amber,s===1?bulb.right:bulb.left)
    }
  }
}
function grandEnds(g:Build,c:Car,dir:number){
  const d=g.at(0,0,dir*c.B,dir>0?0:PI),front=dir>0
  const {patrol,tone,trim}=c
  const shell=markTrim(g)
  panel(d,0,.319,.037,1.602,.241,.129,.053,patrol?navy:tone,K.car)
  panel(d,0,.267,.051,1.571,.139,.025,.039,trim,K.car)
  panel(d,0,.278,.056,1.472,.088,.019,.023,ink)
  panel(d,0,.217,.061,.973,.037,.016,.012,alloy,K.car,2)
  for(const s of sides){
    for(let j=0;j<5;j++){
      const x=s*(.246+j*.052)
      d.quad([x,.244,.057],[x+.011*s,.244,.057],[x+.031*s,.313,.057],[x+.02*s,.313,.057],graphite,K.car)
    }
    // Chamfered splitters overlap the lower cooling slots.
    const p=(x:number,y:number,z=.058):Pt=>[s*x,y,z]
    d.quad(p(.487,.236),p(.721,.236),p(.763,.398),p(.556,.398),ink)
    d.quad(p(.47,.222,.062),p(.498,.231,.062),p(.576,.397,.062),p(.541,.397,.062),steel,K.car)
    for(let i=0;i<3;i++){
      const h=.262+i*.033
      d.quad(p(.536+i*.014,h,.063),p(.69+i*.008,h,.063),p(.693+i*.008,h+.012,.063),p(.54+i*.014,h+.012,.063),i===2?chrome:graphite,K.car)
    }
    panel(d,s*.644,.379,.065,.154,.022,.013,.007,ivory,front?bulb.head:bulb.tail,1)
  }
  shell(2*dir)
  if(front){
    panel(d,0,.557,.031,1.525,.197,.079,.038,trim,K.car)
    panel(d,0,.558,.036,1.495,.169,.019,.033,ink)
    panel(d,0,.605,.039,.82,.019,.005,.008,ivory,bulb.running,2)
    for(const s of sides){
      for(let j=0;j<7;j++){
        const x=s*(.077+.042*j)
        d.quad([x,.505,.038],[x+s*.016,.505,.038],[x+s*.033,.556,.038],[x+s*.017,.556,.038],graphite,K.car)
      }
      if(patrol)panel(d,s*.208,.535,.049,.184,.043,.016,.01,ivory,s===1?bulb.blue:bulb.red)
      const x=s*.555
      panel(d,x,.534,.043,.337,.076,.009,.017,optic,K.darkGlass)
      for(let i=-1;i<=1;i++){
        const u=x+i*.105
        panel(d,u,.532,.047,.096,.062,.008,.012,steel,K.car,2)
        panel(d,u,.532,.049,.089,.053,.007,.011,0x274052,K.car,2)
        ring(d,u,.531,.05,.025,.019,0xa6cad9,K.car,12,.005)
        disk(d,u,.531,.056,.018,0,chrome,bulb.head,12)
        d.box(u,.546,.058,.066,.007,.004,ivory,bulb.head)
        d.box(u,.506,.051,.072,.004,.003,0x84a2ae,K.car)
      }
      panel(d,x,.614,.049,.328,.023,.012,.008,ivory,bulb.running,2)
      d.quad([s*.714,.626,.051],[s*.735,.626,.051],[s*.735,.542,.051],[s*.719,.567,.051],ivory,bulb.running)
      panel(d,s*.665,.441,.047,.14,.019,.024,.008,amber,s===1?bulb.left:bulb.right,2)
    }
    badge(d,.564,.054)
    const tag=markTrim(g)
    plate(d,c,.351,.067)
    tag(2*dir)
  }else rearLights(d,c)
}
function rack(g:Build,c:Car){
  // The rolled-up soft top sits behind a pair of separate low headrests.
  for(let i=0;i<3;i++)pad(g,0,.786+.045*i,-.596-.022*i,1.277-.028*i,.072,.24-.015*i,.09,tint(graphite,.659+.112*i),K.cloth)
  for(const s of sides){
    bar(g,[s*.449,.927,-.73],[s*.449,.928,-.54],.049,.012,ink)
    g.box(s*.449,.934,-.615,.049,.006,.024,alloy)
    g.rod([s*.414,.827,-.853],[s*.414,.842,-1.373],.014,steel,K.car)
    for(const t of [-1.357,-.862])g.post(s*.414,.764,t,.012,.081,chrome,6,K.car)
  }
  for(const z of [-.859,-1.093,-1.353])g.rod([-.477,.836,z],[.477,.836,z],.015,chrome,K.car)
  // Ribbed travel case with two toggle catches and an identification plate.
  const cover=0xafa38c
  pad(g,0,.849,-1.104,.787,.132,.415,.045,0x827b6c,K.car)
  pad(g,0,.974,-1.104,.795,.019,.421,.044,ink)
  pad(g,0,.993,-1.104,.782,.058,.408,.046,cover,K.car)
  for(let i=-2;i<=2;i++){
    const x=i*.072
    g.box(x,1.05,-1.058,.039,.011,.207,cover,K.car)
    g.box(x-.018,1.05,-1.058,.006,.009,.209,0x807562)
  }
  for(const s of sides){
    const x=.251*s
    // A turned leather welt, metal guards and an enamel brass corner
    // fastener terminate each strap instead of a hard, square cut.
    g.rod([s*.387,1.019,-1.255],[s*.387,1.019,-.951],.005,0xe4cea5,K.cloth,5)
    g.box(x,1.05,-1.104,.048,.007,.384,rubber)
    for(const d of sides){
      const p=g.at(0,0,-1.104,d===1?0:PI)
      p.rod([s*.365,1.039,.205],[s*.365,.998,.205],.007,0x785a3e,K.cloth,5)
      p.rod([s*.356,1.038,.202],[s*.016,1.038,.202],.004,0xe4cea5,K.cloth,5)
      p.bevel(.355*s,1.006,.202,.055,.039,.014,0xbc945e,K.gold,.005)
      disk(p,.355*s,1.024,.212,.005,.004,0x553a2e,K.bronze,7)
      for(const side of sides){
        p.rod([x+side*.017,1.022,.209],[x+side*.017,1.059,.169],.002,0xd0b58c,K.cloth,5)
      }
      g.box(x,.866,-1.104+d*.207,.048,.168,.014,rubber)
      bar(g,[x,1.026,-1.104+d*.21],[x,1.054,-1.104+d*.186],.048,.012,rubber)
      g.box(x,.914,-1.104+d*.216,.068,.097,.011,ink)
      g.box(x,.927,-1.104+d*.224,.045,.056,.009,amber)
      g.box(x,.958,-1.104+d*.231,.047,.02,.006,graphite)
      g.box(s*.35,.861,-1.104+d*.197,.05,.054,.026,graphite)
    }
    g.box(s*.395,.89,-1.104,.013,.03,.229,graphite)
  }
  const rear=g.at(0,.942,-1.315,PI)
  panel(rear,.163,-.017,.006,.074,.045,.008,.007,0x896644,K.bronze,2)
  lily(rear,.163,-.019,.008,.022,0xe5c793,K.gold)
  for(const s of sides){
    rear.box(s*.086,.008,.016,.028,.026,.047,steel,K.car)
    rear.rod([s*.088,.019,.028],[s*.073,-.009,.052],.009,rubber)
  }
  rear.rod([-.075,-.009,.052],[.075,-.009,.052],.012,rubber)
  const plaque=g.at(0,1.053,-1.223)
  plaque.flat(0,0,0,.205,.066,graphite)
  plaque.flat(-.078,.001,0,.021,.053,amber)
  for(let i=0;i<12;i++)plaque.flat(-.045+.011*i,.001,0,i%3===0?.009:.004,.042,chrome)
}

function wingMirror(g:Build,c:Car,s:number){
  const {W,mini,tone,front}=c
  const m=g.at(s*(W+.025),.936,front-.131,PI-s*.28)
  const mount=waist(c,front-.138)-.015
  g.oval(s*(W-.085),mount,front-.138,.046,.028,.064,ink,K.rubber,12,5)
  g.tube([s*(W-.086),mount+.014,front-.138],[s*(W+.008),.924,front-.119],.022,.015,ink,10,K.panel)
  if(mini){
    m.oval(0,0,-.02,.101,.072,.049,tone,K.car,12,6)
    m.oval(0,0,.008,.092,.063,.023,ink,K.plain,12,6)
    m.oval(0,0,.018,.082,.053,.019,0x85aec9,K.darkGlass,12,6)
  }else{
    panel(m,0,0,.02,.208,.104,.097,.042,tone,K.car,3,true)
    panel(m,0,0,.025,.203,.102,.043,.04,ink)
    panel(m,0,0,.027,.181,.083,.003,.03,0x81a1bd,K.darkGlass)
  }
}
function windowRail(g:Build,c:Car,s:number,a:number,b:number){
  const {W}=c
  const n=Math.max(1,Math.ceil((b-a)*7))
  const zs=Array.from({length:n+1},(_,i)=>mix(a,b,i/n))
  const rim=zs.map(z=>side(c,s,z,waist(c,z)))
  const inner:Pt[]=zs.map(z=>[s*(W-.139),waist(c,z)-.015,z])
  ribbon(g,rim,inner,c.tone,K.car,false)
  ribbon(g,inner,inner.map(([x,,z])=>[x,.748,z]),c.hide,0,false)
  for(let i=1;i<inner.length;i++)g.rod(inner[i-1],inner[i],.011,steel,K.car,5)
}
// Return the sheet metal around a real opening. The inner and outer faces of
// the fixed jambs back the dark closure lines when the door is shut.
function frame(g:Build,c:Car,s:number){
  const {W,mini}=c,a=jamb(c),b=hinge(c)
  const mid=(a+b)*.5,len=b-a
  const seam=paintFamily(c).shut
  const path=(z:number)=>[threshold,.425,.66,.742,waist(c,z)].map(y=>side(c,s,z,y))
  for(const z of [a,b]){
    const edge=path(z),v=z===a?-1:1
    const inner:Pt[]=edge.map(([,y])=>[s*(W-.13),y,z+v*.01])
    ribbon(g,edge,inner,c.trim,K.car,false)
    for(let i=1;i<edge.length;i++){
      g.rod(edge[i-1],edge[i],.005,seam,K.rubber,5)
      g.rod(inner[i-1],inner[i],.009,ink,K.rubber,6)
    }
    const strike=g.at(s*(W-.078),.586,z,v<0?0:PI)
    panel(strike,0,0,.007,.046,.089,.013,.008,steel,K.car,2)
    disk(strike,0,-.031,.009,.004,0,ink,K.plain,6)
    disk(strike,0,.031,.009,.004,0,ink,K.plain,6)
    if(v<0){
      strike.rod([-.012,0,.012],[-.012,0,.031],.006,chrome,K.car)
      strike.rod([.012,0,.012],[.012,0,.031],.006,chrome,K.car)
      strike.rod([-.012,0,.031],[.012,0,.031],.006,chrome,K.car)
    }
  }
  const base:Pt[]=[a,0,b].map(z=>side(c,s,z,threshold))
  ribbon(g,base,base.map(([,y,z])=>[s*(W-.148),y-.017,z]),c.trim,K.car,false)
  for(let i=1;i<base.length;i++)g.rod(base[i-1],base[i],.005,seam,K.rubber,5)
  g.box(s*(W-.107),.171,mid,.097,.137,len+.014,c.hide,K.cloth)
  g.bevel(s*(W-.099),.306,mid,.068,.012,len*.74,alloy,K.car,.004)
  for(let i=-3;i<=3;i++)g.box(s*(W-.098),.318,mid+i*.046,.046,.0015,.014,steel)
  for(const y of [.405,.68]){
    g.post(s*pivot(c),y,b,.017,.071,steel,8,K.car)
    g.post(s*pivot(c),y+.014,b,.022,.043,graphite,8,K.car)
  }
  windowRail(g,c,s,c.rear,a)
  windowRail(g,c,s,b,c.front)
  const z=mini?c.rear:-.963
  const length=a-z
  g.box(s*(W-.105),.21,(a+z)/2,.061,.555,length,c.hide,K.cloth)
  g.box(s*(W-.105),.208,(b+c.front)/2,.061,.557,c.front-b,c.hide,K.cloth)
  if(!mini){
    const rear=g.at(s*(W-.127),0,(a+z)*.5,-s*half)
    g.box(s*(W-.111),.652,(z+c.rear)*.5,.052,.114,z-c.rear,c.hide,K.cloth)
    g.box(s*(W-.121),.736,(a+c.rear)*.5,.04,.021,a-c.rear,steel,K.car)
    panel(rear,0,.664,.046,.156,.035,.015,.014,steel,K.car,2)
    pad(rear,0,.538,.053,.449,.066,.093,.032,c.pad)
  }
}
export function frontDoor(g:Build,c:Car,s:number){
  flanks(g,c,false,s)
  const {W,mini}=c
  const a=jamb(c),b=hinge(c),z=(a+b)*.5,len=b-a
  windowRail(g,c,s,a,b)
  for(const edge of [a,b]){
    const border=[threshold,.425,.66,.742,waist(c,edge)].map(y=>side(c,s,edge,y))
    const inner:Pt[]=border.map(([,y])=>[s*(W-.119),y,edge+(edge===a?.012:-.012)])
    ribbon(g,border,inner,c.tone,K.car,false)
    if(edge===a){
      const latch=g.at(s*(W-.073),.58,a,PI)
      panel(latch,0,0,.005,.053,.102,.01,.008,ink,K.rubber,2)
      panel(latch,0,.005,.006,.022,.046,.01,.007,alloy,K.car,2)
      for(const h of [-.036,.036])disk(latch,0,h,.007,.004,0,steel,K.car,6)
      panel(latch,0,-.194,.004,.042,.037,.006,.009,0xcb3337,K.car,2)
    }
  }
  const lower:Pt[]=[a,0,b].map(v=>side(c,s,v,threshold))
  ribbon(g,lower,lower.map(([,y,j])=>[s*(W-.113),y+.012,j]),c.trim,K.car,false)
  const card=g.at(s*(W-.127),0,z,-s*half)
  card.bevel(0,threshold+.004,-.024,len-.019,.452,.071,c.hide,K.cloth,.017)
  panel(card,0,.607,.014,len-.108,.246,.014,.028,c.pad,K.cloth,3)
  card.box(0,.687,.019,len-.035,.056,.026,mini?0x685048:0x4c5157,K.wood)
  card.box(0,.743,.019,len-.028,.012,.026,mini?gold:steel,K.car)
  pad(card,0,.546,.052,mini?.65:.51,.061,.093,.032,c.hide)
  const reach=pullDepth(c)
  if(reach){
    for(const q of [-.066,.066])card.bevel(s*.094+q,.633,.037+reach*.5,.024,.045,.026+reach,c.hide,K.cloth,.009)
    card.bevel(s*.094,.575,.041+reach*.5,.177,.046,.035+reach,c.hide,K.cloth,.015)
  }
  panel(card,s*.094,.659,.044+reach,.177,.048,.019,.013,ink)
  panel(card,s*.094,.659,.051+reach,.15,.023,.014,.009,chrome,K.car,2,true)
  panel(card,-s*.072,.412,.019,len*.53,.087,.012,.015,ink)
  pad(card,-s*.072,.375,.033,len*.56,.054,.065,.013,c.hide)
  disk(card,.33*s,.442,.024,.069,.019,graphite,K.rubber,16)
  disk(card,.33*s,.442,.028,.055,.005,ink,K.plain,16)
  for(let i=-2;i<=2;i++)card.box(.33*s,.44+i*.016,.03,.09-Math.abs(i)*.012,.004,.004,steel)
  doorSwitches(card,s,c)
  outerHandle(g,c,s,gripZ(c))
  const mirror=markTrim(g)
  wingMirror(g,c,s)
  mirror(s)
  if(c.patrol){
    const d=g.at(s*(W+.005),0,.204,s*half)
    d.sign(0,.417,.005,.611,.17,'学园巡逻',0xfff4d5,-1,'plate')
  }
  if(mini){
    const d=g.at(s*(W+.003),.561,.387,s*half)
    panel(d,0,0,.003,.176,.049,.01,.012,c.trim)
    lily(d,-s*.054,-.009,.005,.027,chrome,K.car)
    for(let i=0;i<3;i++){
      const x=s*(-.012+.028*i)
      d.quad([x-.008,-.012,.006],[x+.008,-.012,.006],[x+.018,.012,.006],[x+.002,.012,.006],i===0?amber:steel)
    }
  }
}

export function coachwork(g:Build,c:Car,far=false,id?:Model){
  flanks(g,c,far)
  if(far){
    simple(g,c)
    return
  }
  for(const dir of sides){
    const shell=markTrim(g)
    bumper(g,c,dir)
    shell(dir*2)
    if(c.mini)tinyEnds(g,c,dir);else grandEnds(g,c,dir)
  }
  deckLip(g,c)
  const valance=g.at(0,0,-c.B,PI)
  for(let i=-3;i<=3;i++){
    const x=i*(c.mini?.101:.119)
    const p=(u:number,y:number,z:number):Pt=>[x+u,y,z]
    const a=p(-.008,.214,.065),b=p(.008,.214,.065)
    const e=p(.011,.143,.077),f=p(-.011,.143,.077)
    valance.quad(a,b,e,f,graphite,K.car)
    for(const s of sides)valance.quad(p(s*.008,.214,.065),p(s*.011,.143,.077),p(s*.011,.16,-.193),p(s*.008,.211,-.223),ink,K.rubber)
  }
  cabin(g,c)
  interiorFittings(g,c,id)
  runningGear(g,c)
  // Recessed exhaust barrels with a rolled rim and a ceramic sleeve.
  if(!c.patrol)for(const s of sides){
    const d=g.at(s*(c.mini?.427:.533),c.mini?.176:.165,c.mini?-1.623:-2.164,PI)
    d.tube([0,0,-.199],[0,0,-.009],.038,.049,graphite,14,K.car,false)
    d.tube([0,0,-.072],[0,0,-.002],.045,.044,steel,16,K.car,false)
    ring(d,0,0,0,.044,.034,chrome,K.car,16,-.003)
    d.tube([0,0,-.071],[0,0,-.003],.031,.034,ink,16,K.rubber,false)
    disk(d,0,0,-.038,.034,0,ink,K.plain,16)
  }
  if(c.mini)rack(g,c)
}

// The mini is open at the sides. The saloon has the front windows lowered
// and a panoramic opening above the driver, leaving the halo unobstructed.
export function canopy(g:Build,fx:Build,c:Car){
  const {W,mini,tone,front,rear,patrol}=c
  const post=mini?chrome:tone, h=mini?1.383:1.426,tip=mini?.312:.281,t=W-(mini?.164:.172)
  const b=W-(mini?.101:.117),back=-.717
  const from=(s:number):Pt=>[s*b,dome(c,s*b,front),front]
  const to=(s:number):Pt=>[s*t,h+.016*(1-s*s),tip+.024*(1-s*s)]
  const bottom=(s:number):Pt=>[s*(W-.105),.878,rear]
  const top=(s:number):Pt=>[s*(t-.044),1.41+.022*(1-s*s),back-.02*(1-s*s)]
  for(const s of sides){
    const a=from(s),p=to(s)
    bar(g,a,p,mini?.043:.071,mini?.053:.061,ink)
    bar(g,[a[0]+.009*s,a[1],a[2]+.018],[p[0]+.01*s,p[1],p[2]+.017],mini?.039:.066,.047,post,K.car)
    const start=mini?0:-.262
    if(!mini){
      const base:[number,number,number]=[s*(W-.083),.835,start],up:Pt=[s*t,1.428,start-.042]
      const q=top(s),v=bottom(s)
      bar(g,base,up,.065,.076,ink)
      bar(g,p,up,.051,.048,ink)
      bar(g,[p[0]+.013*s,h+.02,p[2]],[up[0]+.014*s,up[1]+.026,up[2]],.068,.039,post,K.car)
      g.quad(q,v,[s*(W-.083),.845,-1.014],[s*t,1.425,-.598],tone,K.car)
      g.quad(v,[s*(W-.088),.832,rear-.012],[s*(W-.083),.832,-1.014],[s*(W-.083),.845,-1.014],ink)
      bar(g,q,v,.095,.104,tone,K.car)
      bar(g,[s*t,1.425,-.598],[s*(W-.083),.845,-1.014],.045,.037,ink)
      fx.quad(base,up,[s*t,1.425,-.598],[s*(W-.083),.845,-1.014],0xffffff,glass.quarter,[[-1,0],[-1,1],[1,1],[1,0]])
      bar(g,up,[s*t,1.425,-.614],.067,.026,ink)
      bar(g,[s*(W-.076),.859,-.282],[s*(W-.08),.865,-1.106],.025,.018,chrome,K.car)
    }
    frame(g,c,s)
  }
  const n=8
  for(let i=0;i<n;i++){
    const a=2*i/n-1,b=a+2/n
    const pane=(l:(s:number)=>Pt,u:(s:number)=>Pt,id:number=glass.pane)=>{
      fx.quad(l(a),l(b),u(b),u(a),0xffffff,id,[[a,0],[b,0],[b,1],[a,1]])
      bar(g,l(a),l(b),.046,.03,ink)
      bar(g,u(a),u(b),.046,.034,ink)
      const p=u(a),q=u(b)
      bar(g,[p[0],p[1]+.012,p[2]+.008],[q[0],q[1]+.012,q[2]+.008],mini?.046:.066,mini?.017:.038,post,K.car)
    }
    pane(from,to)
    if(!mini){
      pane(bottom,top,glass.heated)
      const edge=(u:number):Pt=>[u*t,1.432+.009*(1-u*u),-.303]
      g.quad(edge(a),edge(b),top(b),top(a),tone,K.car)
    }
  }
  // Paired wipers, interior mirror and the hanging red-knot charm.
  wiperArms(g,c,b,h,x=>dome(c,x,front))
  const mirror=g.at(0,h-.068,tip-.041,PI)
  mirror.rod([0,.068,-.05],[0,0,0],.01,ink)
  panel(mirror,0,0,.014,.193,.061,.03,.019,ink,0,3,true)
  panel(mirror,0,0,.015,.171,.044,.001,.015,0x85aec8,K.darkGlass)
  if(mini){
    mirror.rod([.056,-.022,0],[.056,-.112,0],.002,0xb42832)
    const knot=mirror.at(.056,-.126,0)
    knot.oval(0,0,0,.017,.018,.013,0xab2423,K.cloth,10,6)
    for(const s of sides)for(const j of sides){
      knot.rod([s*.021,.001,.004],[0,j*.022,.004],.0037,0xdc3625,K.cloth,5)
      knot.rod([s*.015,.001,.008],[0,j*.016,.008],.002,0xf88b53,K.cloth,5)
    }
    disk(knot,0,0,.014,.009,.006,gold,K.gold,10)
    disk(knot,0,0,.015,.005,0,0x168483,K.enamel,10)
    knot.post(0,-.029,0,.008,.012,gold,10,K.gold)
    knot.post(0,-.079,0,.011,.05,0xb62c26,10,K.cloth,.006)
    for(let j=-2;j<=2;j++)knot.rod([j*.0025,-.029,.005],[j*.0053,-.078-Math.abs(j)*.001,.009],.0013,j%2?0xed6441:0xd83a29,K.cloth,4)
  }else{
    pad(g,0,1.421,-.501,t*2+.074,.059,.492,.095,lacquer(tone),K.car)
    if(patrol){
      for(const s of sides)g.box(s*.299,1.463,-.516,.083,.058,.159,ink)
      pad(g,0,1.51,-.516,1.198,.041,.245,.084,ink)
      for(const s of sides){
        const channel=s>0?bulb.red:bulb.blue
        pad(g,s*.362,1.547,-.516,.452,.094,.214,.065,s>0?0x73253a:0x223b6b,K.darkGlass)
        for(let i=0;i<4;i++)g.box(s*(.193+.106*i),1.565,-.516,.084,.053,.224,ivory,channel)
        g.box(s*.587,1.568,-.516,.021,.042,.106,ivory,channel)
      }
      for(const dir of sides){
        const core=g.at(0,1.596,-.516,dir>0?0:PI)
        panel(core,0,0,.096,.259,.089,.099,.018,steel,K.car)
        panel(core,0,0,.098,.207,.06,.004,.011,ink,0,2)
        for(const s of sides)disk(core,s*.074,0,.099,.011,0,chrome,K.car,6)
        panel(core,0,0,.101,.073,.024,0,.008,ivory,bulb.running,2)
      }
    }
  }
}

// A single inexpensive silhouette replaces separate wheels and cabin parts
// beyond street distance. The switched lights remain visible on this mesh.
function simple(g:Build,c:Car,display=false){
  const {R,A,W,track,mini,tone,patrol,front,rear}=c
  const t=W-(mini?.164:.172),h=mini?1.395:1.435,tip=mini?.312:.281
  const p=(s:number):Pt=>[s*t,h,tip],q=(s:number):Pt=>[s*(t-.044),1.428,-.718]
  const a=(s:number):Pt=>[s*(W-.101),.821,front],b=(s:number):Pt=>[s*(W-.101),.865,rear]
  for(const s of sides){
    if(!display)for(const dir of sides){
      const d=g.at(s*track,R,dir*A,s*half)
      disk(d,0,0,c.tread/2,R,c.tread,ink,0,12)
      disk(d,0,0,c.tread/2+.002,R*.656,0,steel,0,12)
      disk(d,0,0,c.tread/2+.004,R*.338,0,mini?steel:rubber,0,8)
    }
    bar(g,a(s),p(s),mini?.043:.073,.052,mini?chrome:tone,K.car)
    const mirror=markTrim(g)
    if(display){
      g.bevel(s*(W+.03),.891,front-.114,.197,.104,.113,tone,K.car,.033)
      g.bevel(s*(W+.03),.901,front-.174,.168,.084,.013,0x85aec9,K.darkGlass,.006)
      g.rod([s*(W-.082),.778,front-.114],[s*W,.929,front-.114],.014,ink,K.rubber,6)
    }else g.box(s*(W+.03),.891,front-.114,.197,.104,.113,tone,K.car)
    mirror(s)
    g.box(s*(W-.074),.793,(front+rear)*.5,.077,.033,front-rear,tone)
    if(mini){
      g.box(s*.336,.481,-.31,.455,.437,.143,c.hide)
      g.box(s*.336,.932,-.331,.281,.123,.121,c.hide)
      g.box(s*.336,.592,-.216,.361,.288,.053,c.pad)
      g.box(s*(W+.002),.53,.387,.011,.052,.161,c.trim)
    }else{
      bar(g,q(s),b(s),.116,.097,tone,K.car)
      g.quad(a(s),p(s),q(s),b(s),0x344560,K.darkGlass)
      bar(g,[s*(W-.09),.829,-.261],[s*t,h,-.309],.061,.076,ink)
      bar(g,p(s),q(s),.072,.046,tone,K.car)
      g.quad(b(s),q(s),[s*t,1.429,-.533],[s*(W-.085),.85,-.987],tone,K.car)
      if(patrol){
        const door=g.at(s*(W+.006),.502,.041,s*half)
        door.sign(0,-.082,0,.716,.164,'学园巡逻',0xfff4d5,-1,'plate')
        door.box(0,-.177,0,1.478,.039,.015,ivory)
      }
    }
    const face=g.at(0,0,s*c.B,s>0?0:PI)
    const shell=markTrim(g)
    face.box(0,.22,.029,W*1.6,.146,.095,c.trim,K.car)
    face.box(0,.261,.079,W*1.426,.043,.013,ink)
    shell(s*2)
    if(s>0){
      panel(face,0,.557,.03,mini?.913:1.507,.179,.046,.034,ink,0,2)
      face.box(0,.603,.034,mini?.83:1.475,.026,.011,ivory,bulb.running)
    }else{
      face.box(0,.573,.009,mini?.986:1.511,.146,.056,0x391d33)
      face.box(0,.66,.041,mini?.946:1.463,.025,.015,ivory,bulb.tail)
    }
    const y=s>0?.351:mini?.494:.425
    face.box(0,y-.077,.071,.403,.14,.034,ink)
    face.box(0,y-.032,.091,.253,.063,.017,alloy)
    disk(face,0,.587,.061,.055,0,steel,K.car,8)
    for(const x of sides){
      const channel=s>0?bulb.head:bulb.stop
      if(mini){
        disk(face,x*.487,.604,.061,s>0?.132:.096,.071,ink,0,12)
        disk(face,x*.487,.604,.063,s>0?.099:.07,0,ivory,s>0?bulb.running:channel,12)
        disk(face,x*.487,.604,.065,s>0?.071:.047,0,ivory,channel,12)
      }else{
        face.box(x*.562,s>0?.504:.583,.055,.294,.067,.023,ivory,channel)
      }
    }
  }
  if(mini){
    g.box(0,1.383,.307,1.282,.034,.042,chrome)
    g.box(0,.618,.458,1.371,.197,.168,c.hide)
    if(display){
      g.bevel(0,.78,-.579,1.238,.132,.255,graphite,K.cloth,.057)
      g.bevel(0,.828,-1.103,.784,.218,.406,0x9d937f,K.cloth,.042)
    }else{
      g.box(0,.78,-.579,1.238,.132,.255,graphite)
      g.box(0,.828,-1.103,.784,.218,.406,0x9d937f)
    }
    for(const s of sides)g.box(s*.242,.826,-1.103,.047,.224,.413,rubber)
  }else{
    const shade=[0x354663,0x354663,0x7598bd,0x7598bd]
    g.quad(a(-1),a(1),p(1),p(-1),0x475976,K.darkGlass,undefined,undefined,shade)
    g.quad(b(1),b(-1),q(-1),q(1),0x475976,K.darkGlass,undefined,undefined,shade)
    g.quad(p(-1),p(1),q(1),q(-1),ink)
    g.box(0,1.421,-.514,1.472,.053,.494,lacquer(tone),K.car)
    g.box(0,1.421,tip,1.478,.041,.072,tone,K.car)
    if(patrol){
      g.box(0,1.491,-.516,1.127,.07,.236,ink)
      for(const s of sides)g.box(s*.326,1.546,-.516,.484,.095,.211,ivory,s>0?bulb.red:bulb.blue)
    }
  }
}

// The five fixed dealer / workshop displays share one room batch. No
// vehicle rig, sign slot, moving suspension or indexed light material.
export function showroomCar(g:Build,c:Car){
  const pool=g.geo.get(0,0,0),first=pool.count
  const {W,A,R,track,tread,mini,trim,front}=c
  flanks(g,c,true)
  simple(g,c,true)
  const open=jamb(c),closed=hinge(c),sill=mini?.638:.876
  for(const s of sides){
    for(const axle of sides){
      const d=g.at(s*track,R,axle*A,s*half),b=tread*.5
      d.tube([0,0,-b],[0,0,b*.743],R,R,0x2b2e37,24,K.rubber,false)
      d.tube([0,0,b*.743],[0,0,b],R,R*.863,0x363a40,24,K.rubber,false)
      ring(d,0,0,b,R*.863,R*.681,ink,K.rubber,24)
      ring(d,0,0,b,R*.681,R*.594,chrome,K.car,24,-.006)
      disk(d,0,0,b-.012,R*.601,0,0x27303c,K.rubber,20)
      disk(d,0,0,b-.008,R*.426,0,alloy,K.car,16)
      const n=mini?8:5
      for(let i=0;i<n;i++){
        const a=i*PI*2/n
        const p=(q:number,u:number,z:number):Pt=>[q*R*cos(a+u),q*R*sin(a+u),b+z]
        d.quad(p(.182,-.17,.007),p(.58,.024,-.002),p(.605,.221,.001),p(.162,.266,.009),chrome,K.car)
        d.quad(p(.164,.266,.009),p(.605,.221,.001),p(.598,.267,-.009),p(.151,.297,-.003),steel,K.car)
      }
      disk(d,0,0,b+.011,R*.191,.012,ink,K.rubber,12)
      lily(d,0,-.009,b+.013,R*.146,chrome,K.car)
      const face=g.at(0,0,c.B*axle,axle<0?PI:0)
      if(mini)ring(face,s*.487,.604,.066,axle>0?.117:.096,axle>0?.097:.078,chrome,K.car,16,.006)
      else{
        for(let j=-1;j<=1;j++)disk(face,s*.562+j*.085,axle>0?.531:.61,.07,.027,0,axle>0?ivory:0xe55751,K.car,9)
      }
      for(let j=0;j<4;j++)face.box(s*(.254+.05*j),.237,.086,.012,.088,.011,alloy,K.car)
    }
    const side=g.at(s*(W+.004),0,0,s*half)
    const loc=(z:number)=>-s*z
    for(const z of [open,closed])side.box(loc(z),.331,.001,.008,.449,.008,trim,K.rubber)
    side.box(loc((open+closed)*.5),.323,.002,closed-open,.008,.012,trim,K.rubber)
    for(const z of mini?[gripZ(c)]:[gripZ(c),-.895]){
      side.bevel(loc(z),.687,-.004,.175,.041,.031,trim,K.car,.009)
      side.bevel(loc(z),.699,.016,.148,.02,.016,chrome,K.car,.007)
    }
    side.bevel(0,.249,-.022,sill*2,.047,.057,graphite,K.car,.017)
    side.box(0,.287,.008,sill*1.82,.009,.008,chrome,K.car)
    side.bevel(loc(front+.055),.481,.001,.091,.022,.014,amber,K.car,.007)
    if(mini){
      g.rod([s*.086,.944,-.312],[s*.583,.945,-.312],.015,c.pad,K.cloth,6)
      g.box(s*.336,.469,-.009,.466,.059,.469,c.pad,K.cloth)
      g.post(s*.241,.967,-1.274,.015,.094,chrome,6,K.car)
    }
  }
  for(let i=first;i<pool.count;i++){
    const j=i*4,k=pool.paint[j+3]
    if(k<bulb.head)continue
    const color=k===bulb.stop||k===bulb.tail?0xb92645:0xd8e8f1
    pool.paint[j]=color>>>16;pool.paint[j+1]=color>>>8;pool.paint[j+2]=color;pool.paint[j+3]=K.car
  }
}
