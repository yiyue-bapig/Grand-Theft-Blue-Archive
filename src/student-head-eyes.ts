import type {Batch} from './geometry'
import {blend,clamp,cos,max,mix,PI,sin,smooth,tint} from './math'
import {gaussian as bell,patch,type Sample} from './streetlife-curves'
import {faceDepth} from './student-head-form'

const eyes=[
  {width:.058,slant:-.0016,high:.0124,low:.0138,ink:0x482d32,edge:0x9c594b,shade:0xd9bcbc},
  {width:.059,slant:-.0003,high:.0116,low:.0136,ink:0x482737,edge:0x9b5461,shade:0xd7babe},
  {width:.057,slant:.0014,high:.0106,low:.0118,ink:0x292236,edge:0x75455e,shade:0xc1a5ba},
  {width:.061,slant:.0017,high:.0119,low:.0139,ink:0x422834,edge:0x8a5158,shade:0xd8c2cc}
]

// The white, tear line, lashes and lid crease have matching columns. Each
// vertex carries its second position in UV space. Moving the eyelids closes
// the aperture on the cheek surface without stretching the iris painting.
export function studentEyes(b:Batch,role:number,cut:number,faceColumns:number,staff=-1){
  const shape=eyes[role],ink=shape.ink
  const eyeTag=staff<0?30+role:38+staff,lidTag=staff<0?34+role:46+staff
  const aperture=staff<0?1:staff===0?.977:.924
  const wide=shape.width+[0,.0012,-.001,.0007][cut]-(staff<0?0:.0021)
  const rise=shape.slant+[0,-.0009,.0007,-.0005][cut]
  const columns=34
  // At the coarsest subdivision the chords of the eye socket span the
  // inner lid. Reserve clearance for the complete open-to-closed sweep.
  const clearance=.00073*(1-smooth(24,52,faceColumns))
  for(const side of [-1,1]){
    const sample=(x:number,y:number,d:number,shade:number,yClosed:number,dClosed:number):Sample=>[
      x,y,faceDepth(x,y,role,cut)+d+clearance,shade,yClosed,faceDepth(x,yClosed,role,cut)+dClosed+clearance
    ]
    function lid(t:number){
      const k=2*t-1,arc=max(.0001,sin(PI*(.002+t*.996)))
      const x=side*(.054+wide*(t-.5))
      const chord=1.3352+rise*k-.00046*cos(PI*t)
      const span=max(.003,1-Math.abs(k)**2.878)
      const top=chord+shape.high*span**.616*(.918+.167*t)*aperture
      const low=chord-shape.low*span**.794*(1.077-.118*t)*aperture
      const shut=1.3316+rise*.341*k+.0034*sin(PI*t)
      const thickness=(.0003+.00583*span**.417)*(.57+.878*t)+.00107*bell((t-.914)/.132)
      return {x,top,low,shut,thickness,arc}
    }
    const along=(u:number)=>side>0?u:1-u
    patch(b,columns,12,0xfff9f7,eyeTag,(u,v)=>{
      const t=along(u),{x,top,low,shut,arc}=lid(t)
      const corner=1-smooth(.002,.205,Math.min(t,1-t))
      const upper=.76*smooth(.635,.956,v)+.171*v
      const white=blend(0xfffefd,shape.shade,clamp(upper+.139*corner,0,1))
      const shadow=blend(white,0xe88e8a,.137*corner+.12*bell(v/.091))
      const dome=.00258*arc*sin(PI*v)
      return sample(x,mix(low,top,v),.00156+dome,shadow,shut,.00142)
    })
    // The warm lower waterline rolls into the skin. Only the outer third
    // carries a dark lash, keeping the inside corner light in profile.
    patch(b,columns,4,0xe6948b,lidTag,(u,v)=>{
      const t=along(u),{x,low,shut,arc}=lid(t)
      const w=.00017+.00131*arc**.44
      const edge=blend(0xffe6dd,0xebada3,.22+.373*v)
      const pigment=.562*smooth(.592,.884,t)*(1-smooth(.893,1,t))
      return sample(x,low+w*(v-.757),mix(-.00068,.00212,v),blend(edge,shape.edge,pigment),
        shut-.00028*(1-v),.00113)
    })
    patch(b,columns,6,ink,lidTag,(u,v)=>{
      const t=along(u),{x,top,shut,thickness,arc}=lid(t)
      const warm=.44*(1-arc)+.107*bell((v-.78)/.189)
      const colour=blend(ink,shape.edge,warm)
      const h=thickness*(v-.135)
      const depth=.0023+.00095*arc*sin(PI*v)-.0028*v**8
      return sample(x,top+h,depth,colour,shut+thickness*(v-.489)*.604,
        .00217+.00054*sin(PI*v)-.00177*v**7)
    })
    // A separate tapered crease. It follows the blink over a shorter arc
    // and sits slightly behind the floating tips of the outer lashes.
    patch(b,23,3,0xe09a96,lidTag,(u,v)=>{
      const f=along(u),t=.098+.741*f,{x,top,thickness,shut}=lid(t)
      const arch=.05+.95*sin(PI*f)**.61
      const y=top+thickness+.00245+.00062*arch+.00128*arch*(v-.5)
      const colour=blend(0xffdbd2,shape.edge,.36*arch+.266)
      return sample(x,y,.00091,colour,shut+.0063+.00153*arch+.00086*(v-.5)*arch,.00079)
    })
    const lash=(t:number,reach:number,up:number,w:number,lower=false)=>{
      const root=lid(t),base=lower?root.low:root.top+root.thickness*.49
      patch(b,10,4,ink,lidTag,(u,v)=>{
        const f=along(u),s=v-.5
        const x=root.x+side*f*reach
        const width=w*(.019+.981*(1-f)**1.57)
        const y=base+up*(f*.49+.51*f*f)+width*s
        const closed=root.shut+up*(lower?.197:.5)*f*f+width*s*(lower?.11:.672)
        const tone=blend(ink,shape.edge,(lower?.597:.057)+.261*f)
        return sample(x,y,(lower?.0019:.00288)+f*.00044,tone,closed,lower?.00131:.00245)
      })
    }
    lash(.864,.0142,.0048,.0064)
    lash(.83,.0088,.0068,.00229)
    lash(.937,.0083,.0046,.0032)
    lash(.792,.0029,-.00154,.0014,true)
    lash(.866,.0027,-.0011,.00142,true)
    // A fine tapered tip at the inner corner flows up into the lash band.
    patch(b,9,3,ink,lidTag,(u,v)=>{
      const t=along(u),{x,top,shut}=lid(.082*t)
      const y=top+.00023*(v-.5)-.00135*(1-t)**2
      return sample(x-.00245*side*(1-t)**2,y,.00174,
        tint(shape.edge,.997-.18*t),shut,.00145)
    })
  }
}
