import type {Batch} from './geometry'
import {patch,gaussian,type Sample} from './streetlife-curves'
import {PI,abs,cos,sin,blend,mix,smooth,clamp} from './math'

type Pigment={hair:number;low:number;line:number;silk:number}

// The ink pass expands back faces in screen space. Comb shading points the
// normals out from the scalp, but a mirrored fan or a clockwise sweep may
// still be wound the other way. Keep the physical and shading sides paired.
export function alignHairFaces(b:Batch,start:number){
  const {xyz:p,normal:n,index}=b
  for(let i=start;i<b.indexCount;i+=3){
    const ia=index[i],ib=index[i+1],ic=index[i+2]
    const a=ia*3,j=ib*3,k=ic*3
    const x=p[j]-p[a],y=p[j+1]-p[a+1],z=p[j+2]-p[a+2]
    const s=p[k]-p[a],t=p[k+1]-p[a+1],u=p[k+2]-p[a+2]
    const dx=n[a]+n[j]+n[k],dy=n[a+1]+n[j+1]+n[k+1],dz=n[a+2]+n[j+2]+n[k+2]
    if((y*u-z*t)*dx+(z*s-x*u)*dy+(x*t-y*s)*dz<0){
      index[i+1]=ic;index[i+2]=ib
    }
  }
}

export function reverseSweepNormals(b:Batch,first:number){
  for(let i=3*first;i<3*b.count;i++)b.normal[i]=-b.normal[i]
}
type Cut={
  // An angle at each parting, a height for each panel, and a pair
  // [opening in radians, fraction at which the gap begins] per seam.
  edges:number[];hems:number[];gaps:[number,number][]
  arc:number;radius:number;depth:number;offset:number
}
const cuts:Cut[]=[
  {edges:[-1.113,-.896,-.664,-.346,-.056,.237,.394,.637,.851,1.116],
    hems:[1.317,1.311,1.307,1.305,1.306,1.309,1.31,1.313,1.319],
    gaps:[[0,1],[.018,.92],[.034,.825],[.027,.864],[.14,.712],[.023,.897],[.012,.936],[.041,.82],[.018,.91],[0,1]],
    arc:.1742,radius:.159,depth:.17,offset:.01},
  {edges:[-1.107,-.905,-.665,-.405,-.322,-.069,.236,.443,.679,.791,1.095],
    hems:[1.323,1.317,1.311,1.312,1.31,1.309,1.31,1.311,1.315,1.321],
    gaps:[[0,1],[.011,.856],[.017,.864],[.033,.841],[.009,.89],[.022,.873],[.012,.838],[.024,.813],[.015,.863],[.024,.831],[0,1]],
    arc:.1742,radius:.154,depth:.168,offset:.01},
  {edges:[-.925,-.741,-.491,-.416,-.159,.158,.433,.514,.742,.948],
    hems:[1.371,1.368,1.37,1.366,1.365,1.369,1.371,1.369,1.375],
    gaps:[[0,1],[.013,.741],[.033,.623],[.007,.87],[.027,.703],[.011,.89],[.023,.647],[.031,.681],[.011,.89],[0,1]],
    arc:.166,radius:.156,depth:.159,offset:.001}
]

// The two long school cuts keep the illustrated eye-covering line. For
// each shorter cut, sketch across the brow instead of moving the original
// fringe as a whole. The outside pieces still fall beside the cheek.
const schoolHems=[
  [
    [1.317,1.337,1.353,1.342,1.34,1.341,1.352,1.339,1.321],
    [1.31,1.333,1.35,1.343,1.336,1.351,1.357,1.343,1.316],
    [1.317,1.342,1.35,1.342,1.339,1.338,1.339,1.334,1.313]
  ],[
    [1.329,1.344,1.355,1.344,1.339,1.344,1.34,1.354,1.344,1.329],
    [1.323,1.344,1.344,1.341,1.34,1.339,1.339,1.342,1.342,1.325],
    [1.321,1.337,1.344,1.339,1.342,1.337,1.341,1.35,1.346,1.328]
  ]
]

// A swept fringe is a family of open sheets on one continuous scalp, each
// with a rolled lower rim. The partings share their root and split only near
// the hem. The negative space below them remains clear from oblique angles.
export function shapedFringe(b:Batch,role:number,p:Pigment,cut:number){
  const data=cuts[role]
  const {edges,gaps,arc,radius,depth,offset}=data
  const guard=role===2,peach=role===1
  const open=!guard&&cut<3
  const hems=open?schoolHems[role][cut]:data.hems
  const cy=guard?1.391:1.395,cz=guard?-.012:-.008
  const rake=[0,.074,-.072,.043][cut]
  const part=[0,.088,-.119,guard?.071:.036][cut]
  const tilt=(peach?.0017:guard?.0012:.0034)*[1,-.67,.28,-1.43][cut]
  const hairline=edges.map((a,j)=>a+.017*cut*sin(a*5.31+j*.63)+part*(1-abs(a)*.72))
  const length=hairline.length-1
  const join=(i:number,t:number)=>{
    const [size,start]=gaps[i]
    if(!size)return 0
    const flick=open&&i>1&&i<length-1
    const spread=flick?size<.061?1.59:1.19:!guard?.48:1
    return spread*size*smooth(start-(flick?.078:0),1,t)**.77
  }
  const drift=(a:number,t:number)=>{
    const fall=sin(PI*t)
    const parting=guard?-.027+.018*sin(a*3.48):peach?.043+.038*sin(a*3.21):.084+.091*sin(a*2.21-.46)
    const roll=peach?.002:guard?.008:.018
    return a*(.955+.045*t)+(rake+parting)*fall-roll*smooth(.74,1,t)*cos(3.87*a+.45)
  }
  for(let i=0;i<length;i++){
    const left=hairline[i],right=hairline[i+1],mid=(left+right)*.5
    const root=blend(p.hair,p.low,.038+.035*cos(i*2.47+cut))
    const drop=hems[i]+tilt*mid+(cut?.0021*sin(1.376*i+cut):0)
    const skew=(guard?.00083:peach?.00129:.00263)*sin(2.63*i+.3)
    const lay=.4+.56*cos(1.86*i+.37)
    // Each side of a gap has a different curvature. A narrow underturn
    // softens the ends while the centre keeps a flat, cut-paper profile.
    const point=(u:number,t:number,extra=0):Sample=>{
      const split=smooth(.53,.984,t),tip=smooth(.8,1,t)
      const bend=sin(t*PI)
      const l=join(i,t),r=join(i+1,t)
      const lap=.022*(1-split)
      const narrow=open?smooth(.783,1,t)*(.023+.088*sin(3.7*i+.8)**2):0
      const raw=mix(left+.47*l-lap,right-.53*r+lap,mix(u,.451+.19*sin(2.73*i),narrow))
      const a=drift(raw,t)
      const s=2*u-1,side=abs(s),edge=side**5
      const nick=(peach?.0012:guard?.0013:.0028)*gaussian((s-.317*sin(2.144*i))/.244)
      // A long inside corner grazes the iris. Over the outer half of
      // each eye the hem arcs up, revealing the sweep of the lashes.
      const eye=abs(sin(raw))*radius
      const brow=open?(.0064*gaussian((eye-.067)/.017)-.0033*gaussian((eye-.035)/.016)):0
      const hem=drop+brow+skew*s+(guard?.0013:open?.0048:peach?.0016:.0028)*edge+
        (i%3===cut%3?nick:0)+.00136*sin(3.81*a)*tip
      const theta=mix(.107,Math.acos((hem-cy)/arc),t)
      const wave=sin(theta),rise=cos(theta)
      const crest=(.0011+.0027*bend)*(1-edge)+.00052*lay
      const roll=-.00166*smooth(.939,1,t)-.00081*edge
      const d=crest+roll+extra
      const depthAdd=guard?.0017:open?-.0132:peach?.005:.0061
      const x=(radius+d-.0031*(1-bend))*sin(a)*wave-offset*rise**4
      const y=cy+(arc+.22*d-.0014*(1-smooth(0,.21,t)))*rise
      const z=cz+(depth+.0044*bend+depthAdd*tip+d)*cos(a)*wave
      const rim=(i%3?u:1-u)
      const groove=.18*edge+.127*rim**8
      const foot=.113*smooth(.88,.996,t)
      const strand=gaussian((s+.35+.078*sin(4*t+.756*i))/.31)
      const streak=.104*strand*(.27+.73*bend)
      const sheen=gaussian((y-1.459-.016*sin(a*3.08+.13))/.013)
      const glow=(guard?.155:peach?.31:.185)*sheen*(1-s*s)
      const shadow=.106*(1-smooth(.012,.36,t))+.096*abs(mid)**3
      const tone=blend(bleach(root,p.silk,streak+glow),p.low,clamp(shadow+groove+foot,0,.78))
      const col=blend(tone,p.line,.17*smooth(.79,1,side)*smooth(.19,.93,t))
      return [x,y,z,col,.051+i*.109+u*.095+.005*bend,.613+(1.457-y)*3.42+.036*sin(a*2.83)-.011*s]
    }
    // The front, turned edge and exposed inner edges are fitted to the
    // same sampler so no open triangle appears even at the distant LOD.
    patch(b,11,26,p.hair,16,(u,t)=>point(1-u,t))
    patch(b,11,3,p.hair,16,(u,t)=>{
      const [x,y,z,c,a,v]=point(1-u,1,-.0032*t)
      return [x,y+.0023*t*t-.00046*sin(t*PI),z,blend(c!,p.line,.45+.257*t),a,v]
    })
    for(const s of [0,1]){
      patch(b,3,26,p.low,16,(u,t)=>{
        const [x,y,z,c,a,v]=point(s,t,-.0032*u)
        return [x,y+.0023*u*u-.00046*sin(u*PI),z,blend(c!,p.line,.458+.25*u),a,v]
      })
    }
    // A tapering painted stroke grows out of every second parting. Its
    // width is in metres and is independent of the size of the panel.
    const stroke=(from:number,end:number,edge:number,r:number,hue:number,opacity:number,curve:number)=>{
      patch(b,3,16,hue,16,(u,v)=>{
        const t=mix(from,end,v),s=sin(PI*(.014+.97*v))
        const w=Math.min(.47,r*(.081+.919*s**.76)/(radius*(right-left)))
        const k=clamp(edge+curve*(1-v)**2,w+.0003,.9997-w)+(1-2*u)*w
        const [x,y,z,c,a,h]=point(k,t,.00058+.00017*s)
        return [x,y,z,blend(c!,hue,opacity*(.65+.3*s)),a,h]
      })
    }
    if(i>0){
      const rise=[.46,.719,.523,.267,.561,.655,.363,.579,.235,.421][i]
      stroke(rise,.994,.032,.00079,p.line,guard?.737:.537,.123*sin(1.34*i))
    }
    if(i===2||i===length-2||i===4){
      stroke(.19,.531,.723,.00081,p.silk,guard?.183:.288,-.214)
    }
    if(!guard&&right-left>.265){
      stroke(.646,.977,.814,.00059,p.low,.587,.16)
    }
    if(i!==1&&i!==length-2&&i!==(peach?6:4))continue
    // A thin, curved veil breaks the straight cut in three places.
    const hand=i===1?-1:1
    patch(b,6,16,p.hair,16,(u,v)=>{
      const s=sin(PI*(.006+.992*v)),w=(.5-u)*(.043+.115*s)
      const t=.609+.391*v
      const k=hand>0?.723+.154*v:.213-.102*v
      const [x,y,z,c,a,h]=point(k+w,t,.00068+.0011*s)
      const shade=.075+.233*abs(2*u-1)
      return [x+hand*v**4*.0031,y-(peach?.0045:.0071)*v**6,z+.0012*v,
        blend(bleach(c!,p.silk,.123),p.low,shade),a,h]
    })
  }
}
const bleach=(base:number,highlight:number,w:number)=>blend(base,highlight,clamp(w,0,1))

// The back and side sections can use the same flattened finish on
// differently oriented paths. The convex face stays broad; ink pools
// in the narrow overlaps and the paler, tapered edge faces the light.
export function yarn(base:number,shade:number,glint:number,key:number,s:number,c:number,t:number){
  const side=abs(s),edge=smooth(.771,.997,side)
  const accent=.118*gaussian((s+.34+.116*sin(4.71*t+key))/.297)
  const root=.102*(1-smooth(.016,.31,t))
  const low=.096*(1-c)+.235*edge+.114*t*t+root
  const tip=.14*gaussian((s-.43+.069*sin(4*t+key))/.16)*smooth(.56,.824,t)*(1-smooth(.873,1,t))
  return blend(bleach(base,glint,accent+tip),shade,clamp(low,0,.73))
}
