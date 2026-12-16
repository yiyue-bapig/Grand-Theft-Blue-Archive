import type {Euler,Vector3} from 'three'

const timing=(touch:number,release:number,present:number,land:number,finish:number)=>
  ({touch,release,present,land,finish})
export const exchangeTiming=[
  timing(0,0,0,0,0),
  timing(.13,.358,.422,.643,.875),
  timing(.145,.393,.46,.682,.924),
  timing(.115,.339,.404,.625,.864),
  timing(.156,.416,.49,.703,.942),
  timing(.17,.422,.486,.727,.958)
]
export function phase(a:number,b:number,q:number){
  const x=Math.min(1,Math.max(0,(q-a)/(b-a)))
  return x*x*(3-2*x)
}

// Artist landmarks are in the character's animated prop frame. The
// other skeleton is mirrored in X. Both rigs sample exactly this path.
const palm=[
  [0,0,0],[.014,-.053,-.016],[.024,-.052,.148],[.035,-.055,.204],
    [.024,.032,.138],[.032,.12838,.20305]
]
export function exchangeContact(style:number,out:Vector3,student=false){
  const [x,y,z]=palm[style]??palm[0]
  return out.set(student?-x:x,y,z)
}
const sweep=[
  [0,0,0],[.111,-.052,.066],[.133,-.085,-.016],[.114,-.033,.072],
  [.152,-.075,.029]
]
export function exchangePose(style:number,q:number,out:Vector3,student=false,camera=0){
  exchangeContact(style,out,student)
  if(!style||q<=0||q>=1)return 0
  const {touch,release,present,land,finish}=exchangeTiming[style]
  if(style===5){
    // One continuous hand-off. Arc outside the fixed silhouette, then
    // blend onto the rest mark without a last-frame rotation or pop.
    const away=phase(touch-.02,release,q),reach=phase(present+.028,land-.06,q)
    const free=away*(1-phase(present+.063,land-.022,q)),lift=phase(present-.02,present+.079,q)
    const settle=phase(land-.062,land,q)
    out.x+=(student?-1:1)*(.144+.014*camera)*free
    out.y-=free*(.123+.059*(1-lift))+.023*Math.sin(Math.PI*reach)
    const arc=student?.285:.161+camera*(.124-.061*phase(land-.12,land-.071,q))
    out.z+=away*(-.133+arc*reach)*(1-settle)
    return phase(.012,touch,q)*(1-phase(land+.02,finish,q))
  }
  // Give the broad blue silhouette room to clear the sleeve in portrait.
  const t=phase(touch+.02,release-.026-(style===3?.032*camera:0),q)*(1-phase(present+.018,land-.016,q))
  const [x,y,z]=sweep[style]
  const slide=phase(release-.021,present+.003,q)*(1-phase(present+.003,present+.093,q))
  const arc=Math.sin(Math.PI*t)
  const incoming=phase(release,present,q)
  const turn=style===4?.023:style===3?-.015:.014
  const side=student?-1:1
  // The first-person hand briefly crosses the lower edge of the frame.
  // Keep the geometry fully opaque and continue the underlying motion.
  const edge=slide*slide*camera
  out.x+=side*(t*x+turn*arc+.026*slide+.018*t*incoming-edge*.07)
  if(style===4){
    // Sweep the sleeve clear of the smaller silhouette when looking down.
    const clear=phase(release-.006,release+.036,q)*(1-phase(present,present+.072,q))
    out.x+=camera*(.087*clear-.024*t*(1-incoming))
  }
  out.y+=t*y-(style===3?.058:.073)*slide-.014*arc-edge*.108
  const span=style===3&&!student?z-.07*(1-camera):z
  out.z+=t*span+.023*slide+.024*arc*(1-2*incoming)
  return phase(.012,touch,q)*(1-phase(land+.02,finish,q))
}

const turnKeys=[
  [0,0,0],[.36,-.23,-.55],[-.24,.44,.48],[.47,.38,-.66],
  [-.31,-.55,.36],[.014,.244,-.121]
]
export function exchangeRotation(style:number,q:number,out:Euler,student=false){
  const {touch,release,present,land}=exchangeTiming[style]
  const [a,b,c]=turnKeys[style]
  const swing=phase(touch+.018,release,q)*(1-phase(present+.014,land-.009,q))
  const returning=phase(release,present,q)
  const side=student?-1:1
  if(style===5){
    const float=phase(touch,release,q)*(1-phase(present+.023,land-.072,q))
    out.set(-.29*float,-.44*side*float,-.116*side*float,'YXZ')
    return
  }
  out.set(swing*(a-.23*returning),side*swing*b*(1-1.55*returning),
    side*swing*(c-.176*returning),'YXZ')
}
