import { Build,K } from '../geometry'
import { C,sides } from '../craft'
import { PI,TAU,cos,sin,hypot,mix,tint,type Pt,type XZ } from '../math'

const dark=0x432e27,cedar=0x784535,jade=0x286460,brass=0xc99c56,bright=0xf2c36e
type Turn=[number,number,number,number]

// Profile of a turned support in the radius/height plane. Surface normals
// follow the arc around the column while each fillet retains its own slope.
function turned(g:Build,profile:Turn[],n:number){
  for(let j=1;j<profile.length;j++){
    const [r,y]=profile[j-1],[r1,y1,c,k]=profile[j]
    const d=hypot(r-r1,y1-y),up=(r-r1)/d,out=(y1-y)/d
    const segment=(a:number,u:number,v:number):Pt=>[sin(a)*u,v,cos(a)*u]
    for(let i=0;i<n;i++){
      const a=i*TAU/n,b=(i+1)*TAU/n
      const p=segment(a,out,up),q=segment(b,out,up)
      g.quad(segment(a,r,y),segment(b,r,y),segment(b,r1,y1),segment(a,r1,y1),
        c,k,[[a*r,y],[b*r,y],[b*r,y1],[a*r,y1]],[p,q,q,p])
    }
  }
}

export function pier(g:Build,x:number,z:number,h:number,r:number,col:number){
  const f=g.at(x,0,z),d=f.detail(1)
  f.bevel(0,.004,0,3.59*r,.164,3.59*r,0x8e9ca2,K.stone,.034)
  const stone=0xb9bdb6
  turned(f,[
    [1.68*r,.128,stone,K.stone],[1.71*r,.209,stone,K.stone],
    [1.51*r,.263,0xdbd9ce,K.stone],[1.32*r,.334,0x999f9d,K.stone],
    [1.45*r,.378,0xefeadc,K.stone],[1.36*r,.454,0xd8dad6,K.stone],
    [1.04*r,.455,0xc7c4b6,K.stone],[1.039*r,.65,dark,K.lacquer],
    [r,.677,brass,K.bronze],[r,h*.314,col,K.lacquer],[.93*r,h-.77,tint(col,1.08),K.lacquer],
    [1.02*r,h-.742,brass,K.bronze],[1.103*r,h-.582,0x482521,K.lacquer],
    [1.263*r,h-.535,jade,K.lacquer],[1.232*r,h-.301,cedar,K.wood]
  ],16)
  f.disc(0,0,0,r*1.16,h,'wall','wood')
  for(const [y,w]of [[.486,1.079],[.599,1.059],[h-.813,.964],[h-.609,1.126]]){
    d.tube([0,y,0],[0,y+.029,0],r*w,r*w+.008,brass,16,K.bronze,false)
  }
  // A spreading cap and paired bearing blocks transfer load to the purlins.
  const s=r/.254
  f.bevel(0,h-.509,0,.774*s,.224,.773*s,dark,K.wood,.034)
  f.bevel(0,h-.329,0,1.493*s,.211,.437*s,jade,K.lacquer,.032)
  d.bevel(0,h-.438,0,.883*s,.111,.865*s,brass,K.bronze,.025)
  for(const dir of sides){
    d.bevel(dir*.582*s,h-.171,0,.394*s,.175,.545*s,cedar,K.wood,.031)
    d.box(0,h-.187,dir*.398*s,.253*s,.219,.682*s,cedar,K.wood)
    d.box(dir*.651*s,h-.143,.254*s,.104,.097,.116,brass,K.bronze)
  }
}

// A haunch has a carved ogee lower edge. The copper pins are through-bolts
// and the inset band on both faces follows the moulding continuously.
export function haunch(g:Build,dir:number,width:number,height:number){
  const d=g.detail(1),n=9
  const p=(u:number,b:number,z:number):Pt=>{
    const v=.133+1.21*u
    const y=height-.536-.148-.925*(1-u)**2.36-.047*sin(u*PI*3)**2
    return [dir*(width*.5-v),y+b,z]
  }
  const top=(u:number,z:number):Pt=>[p(u,0,z)[0],height-.439,z]
  for(let j=0;j<n;j++){
    const a=j/n,b=(j+1)/n
    g.quad(p(a,.032,-.162),p(b,.032,-.162),p(b,.032,.162),p(a,.032,.162),dark,K.wood)
    for(const s of sides){
      const z=.16*s
      g.quad(p(a,.037,z),p(b,.037,z),top(b,z),top(a,z),cedar,K.carving)
      d.quad(p(a,.072,z*1.02),p(b,.072,z*1.02),p(b,.115,z*1.02),p(a,.115,z*1.02),brass,K.bronze)
      d.quad(p(a,.173,z*1.035),p(b,.173,z*1.035),top(b,z*1.035),top(a,z*1.035),jade,K.lacquer)
      d.quad(p(a,0,z*.84),p(b,0,z*.84),p(b,.04,z),p(a,.04,z),dark,K.wood)
    }
  }
  g.quad(p(1,.021,-.16),p(1,.021,.16),top(1,.16),top(1,-.16),dark,K.wood)
  for(const [v,y,r]of [[.339,.827,.079],[.698,.68,.043]]){
    const x=dir*(width*.5-v)
    d.tube([x,height-y,-.182],[x,height-y,.182],r,r,brass,8,K.bronze)
  }
}

// Recessed, stepped caisson with nested octagons, interlocking ribs and
// a carved sixteen-petal boss around the pendant lamp.
export function caisson(g:Build,h:number,r:number){
  const f=g.at(0,h,0),d=f.detail(1)
  const bands:Turn[]=[
    [.066,-.341,brass,K.bronze],[.233,-.371,brass,K.bronze],[.272,-.315,dark,K.wood],
    [.641,-.29,jade,K.lacquer],[.677,-.342,brass,K.bronze],[.719,-.346,bright,K.bronze],
    [.782,-.291,dark,K.wood],[.822,-.208,cedar,K.carving],[1.016,-.255,jade,K.lacquer],
    [1.092,-.322,brass,K.bronze],[1.144,-.322,brass,K.bronze],[1.17,-.204,dark,K.wood],
    [1.419,-.204,cedar,K.wood],[1.421,-.032,dark,K.wood]
  ]
  turned(f.at(0,0,0,PI/8),bands.map(([w,y,c,k])=>[w*r,y,c,k]),8)
  for(let i=0;i<16;i++){
    const a=f.at(0,0,0,i*PI/8),near=a.detail(1)
    const petal:XZ[]=[[0,r*.177],[r*.082,r*.317],[r*.055,r*.467],[0,r*.566],[-r*.055,r*.467],[-r*.082,r*.317]]
    const center:Pt=[0,-.386,r*.378]
    for(let j=0;j<petal.length;j++){
      const p=petal[j],q=petal[(j+1)%petal.length]
      near.tri([p[0],-.331,p[1]],center,[q[0],-.331,q[1]],i%2?brass:bright,K.carving)
    }
    const outward=i%2===0
    const v=(outward?1.282:1.35)*r
    a.beam([0,-.24,v],[0,-.099,r*1.77],.128,.107,outward?jade:dark,K.wood)
    near.bevel(0,-.337,v-.13,.172,.171,.322,cedar,K.wood,.022)
    near.box(0,-.359,v-.13,.139,.029,.109,brass,K.bronze)
  }
  for(let i=0;i<8;i++){
    const f=d.at(0,0,0,i*PI/4),v=1.313*r
    const w=v*sin(PI/8)
    for(let j=-2;j<3;j++){
      const x=j*w*.326
      f.beam([x-.043,-.233,r*1.084],[x+.027,-.229,r*1.292],.037,.045,j%2===0?brass:dark,K.carving)
    }
  }
}

export function foundationPanel(g:Build){
  const f=g.detail(1),near=g.detail(2)
  const w=4.47,y=1.56
  f.bevel(0,y-.79,.006,w,1.58,.132,0xa0aaa9,K.ashlar,.055)
  f.bevel(0,y-.691,.076,w-.21,1.382,.064,0x7d8989,K.carving,.027)
  f.bevel(0,y-.647,.11,w-.298,1.294,.046,0xb1b9b6,K.carving,.017)
  for(const s of sides){
    const r=s*.67
    f.beam([s*1.76,y,.166],[s*1.57,y+.159,.166],.052,.056,C.light,K.carving)
    f.beam([s*1.76,y,.166],[s*1.57,y-.159,.166],.052,.056,C.light,K.carving)
    f.box(1.111*s,y-.038,.157,1.004,.081,.043,C.light,K.carving)
    for(const t of sides)near.beam([r,y,.158],[r*1.35,y+t*.23,.158],.043,.051,0xd3d6c7,K.carving)
  }
  f.tube([0,y,.124],[0,y,.197],.567,.504,0x818e8e,16,K.carving)
  f.tube([0,y,.196],[0,y,.238],.436,.415,C.light,16,K.carving)
  for(let i=0;i<8;i++){
    const petal=(angle:number,r:number,z:number):Pt=>[r*cos(angle),y+r*sin(angle),z]
    const a=i*PI/4,p=petal(a,.096,.242),l=petal(a-.315,.221,.261),r=petal(a+.315,.221,.261)
    const mid=petal(a,.241,.313),q=petal(a,.392,.243)
    near.quad(p,l,q,mid,0x94a39e,K.carving)
    near.quad(p,r,q,mid,0x82918a,K.carving)
  }
  near.tube([0,y,.232],[0,y,.297],.127,.09,0xbbaa78,8,K.bronze)
}

export function eaveBell(f:Build,y:number){
  const g=f.at(0,y,0).detail(1),d=g.detail(2)
  g.rod([0,-.459,0],[0,.093,0],.019,0x644131,K.wood,5)
  turned(g,[[.033,-.338,brass,K.bronze],[.084,-.376,brass,K.bronze],[.15,-.486,0x957443,K.bronze],
    [.158,-.587,brass,K.bronze],[.216,-.674,0xefc378,K.bronze],[.196,-.692,brass,K.bronze],
    [.136,-.594,0x6d5332,K.bronze],[.05,-.468,0x7c5432,K.bronze]],10)
  d.oval(0,-.706,0,.051,.073,.051,0xa87040,K.bronze,7,3)
  d.rod([0,-.42,0],[0,-.948,0],.015,brass,K.bronze,4)
  d.quad([-.065,-1.392,.059],[.084,-1.392,.059],[.069,-.91,0],[-.069,-.91,0],0xcf5b35,K.flag)
}
