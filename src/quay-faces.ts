import { Build, K, along } from './geometry'
import { abs, cos, hypot, max, PI, sin, TAU, tint, type Pt, type XZ } from './math'
import { WATER } from './render'

const bronze=0xae9369,iron=0x4f6067,slate=0x394c56
const sides=[-1,1]

// Dedicated cutouts for the landing flights, ladders and the four bridge arms.
// These affect facing stones and grilles only. The bank collider stays continuous.
const openings=[
  [-77,31,3.05],[106,-99,3.6],[121,-39,3],[-181,15,3.7],[-77,49,1.1],[121,-19,1.1],
  [-126,-82.65,1.15],[104,118.45,1.1],[-42.5,70,1.1],[222,-15,1.1],[-57,39,3.53],
  [51,34,1],[40,-19.73,1],[-46,-14,1],[0,80,3.4],[-77,0,3.89],[-119,72,4.15]
]
const free=([x,z]:XZ)=>!openings.some(([u,v,r])=>abs(x-u)<r&&abs(z-v)<r)

function outlet(g:Build){
  const d=g.detail(2)
  // Deep recess, splayed jambs, and the weathering lip underneath the grille.
  g.box(0,-.29,.043,.796,.479,.085,slate,K.panel)
  g.quad([-.335,-.239,.094],[.335,-.239,.094],[.335,.139,.094],[-.335,.139,.094],0x18272d,K.rubber)
  g.quad([-.445,-.327,.042],[.445,-.327,.042],[.496,-.386,.227],[-.496,-.386,.227],0x8f9fa4,K.ashlar)
  g.quad([-.496,-.386,.227],[.496,-.386,.227],[.496,-.449,.207],[-.496,-.449,.207],0xb7bdb5,K.ashlar)
  g.box(0,.134,.085,.912,.095,.146,0x62777c,K.panel)
  for(const s of sides){
    const x=s*.369
    g.quad([x-.033,-.295,.102],[x+.033,-.295,.102],[x+.033,.141,.102],[x-.033,.141,.102],bronze,K.bronze)
    d.tube([x,.182,.144],[x,.182,.18],.023,.022,0xc9b488,6,K.bronze,true,false)
  }
  for(let i=-2;i<=2;i++){
    const h=i*.071-.039
    d.quad([-.34,h,.097],[.34,h,.097],[.34,h-.031,.158],[-.34,h-.031,.158],iron,K.panel)
    d.quad([-.34,h-.031,.158],[.34,h-.031,.158],[.34,h-.045,.158],[-.34,h-.045,.158],0x929f9c,K.panel)
  }
}

// A continuous forged eye, caught in a short square keeper. The lower
// half leans back against the stone instead of floating parallel to it.
function mooring(g:Build){
  const p=(i:number,j:number):Pt=>{
    const u=TAU*(i%14)/14,v=TAU*(j%5)/5,r=.141+.022*cos(v)
    return [r*sin(u),r*cos(u)-.14,.218+.019*cos(u)+.022*sin(v)]
  }
  g.box(0,-.093,.174,.287,.192,.057,iron,K.panel)
  g.box(0,-.053,.224,.081,.106,.112,bronze,K.bronze)
  for(const s of sides)g.tube([s*.093,0,.196],[s*.093,0,.228],.026,.021,0xcbb786,6,K.bronze,false,false)
  for(let i=0;i<14;i++)for(let j=0;j<5;j++){
    g.quad(p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1),0xac865b,K.bronze)
  }
}

// Front and two returns of a coursed, battered buttress. All hidden faces
// terminate inside the original quay so there are no buried boxes per course.
function buttress(g:Build,water:number,cold:boolean,id:number){
  const cap=cold?0x9ba4b1:0xc1c6bc
  const stone=tint(cold?0x697784:0x8b999e,.97+.048*cos(id*2.21))
  const shoe=water+.77
  type Step=[level:number,radius:number,out:number]
  let old:Step=[-.24,.308,.118]
  const next=(y:number,w:number,z:number,col:number,material:number=K.ashlar)=>{
    const [h,r,u]=old
    const face=(a:Pt,b:Pt,c:Pt,d:Pt,width:number)=>
      g.quad(a,b,c,d,col,material,[[0,-h],[0,-y],[width,-y],[width,-h]])
    face([-r,h,u],[-w,y,z],[w,y,z],[r,h,u],2*r)
    for(const s of sides){
      const a:Pt=[s*r,h,0],b:Pt=[s*w,y,0],c:Pt=[s*w,y,z],d:Pt=[s*r,h,u]
      if(s<0)face(a,b,c,d,u)
      else face(d,c,b,a,u)
    }
    old=[y,w,z]
  }
  next(-.36,.318,.234,cap)
  next(-.494,.318,.234,cap)
  next(-.604,.211,.147,tint(cap,.85))
  next(shoe,.239,.179,stone)
  next(shoe-.176,.315,.244,0x879799)
  next(water-.37,.333,.252,cold?0x475963:0x657a7d)
  const d=g.detail(2)
  d.quad([-.119,-.711,.159],[-.119,-1.021,.168],[.119,-1.021,.168],[.119,-.711,.159],iron,K.panel)
  d.quad([0,-.743,.169],[-.077,-.853,.172],[0,-.972,.176],[.077,-.853,.172],bronze,K.bronze)
  if(id%5===1){
    d.quad([-.05,-.812,.184],[-.038,-.91,.188],[.038,-.91,.188],[.05,-.812,.184],0xffcf82,K.lamp)
  }
  if(id%6===2)mooring(d.at(0,-1.53))
  // An iron footing with a calibrated narrow band just above normal water.
  d.quad([-.312,water+.334,.257],[-.312,water+.219,.259],[.312,water+.219,.259],[.312,water+.334,.257],0x415762,K.panel)
  d.quad([-.241,water+.305,.263],[-.241,water+.272,.265],[.241,water+.272,.265],[.241,water+.305,.263],bronze,K.bronze)
}

// The polygons all wind clockwise on the site plan. At each corner the
// bisector intersects both offset edges, so even the chamfers stay watertight.
export function quayFace(g:Build,poly:XZ[],top:number,cold:boolean){
  const n=poly.length
  const normals=poly.map(([x,z],i):XZ=>{
    const [u,v]=poly[(i+1)%n],l=hypot(u-x,v-z)||1
    return [(v-z)/l,(x-u)/l]
  })
  const mitres=normals.map(([x,z],i):XZ=>{
    const [u,v]=normals[(i+n-1)%n],q=1/max(.43,1+x*u+z*v)
    return [(x+u)*q,(z+v)*q]
  })
  const d=g.detail(1),point=(i:number,y:number,w:number):Pt=>
    [poly[i][0]+w*mitres[i][0],top+y,poly[i][1]+w*mitres[i][1]]
  const water=WATER-g.y-top
  const cap=cold?0xa7afb8:0xd8d7cc
  let count=0,arc=0,scupper=7.12
  along(poly,(a,b,i)=>{
    const j=(i+1)%n
    const [s,len]=d.span(a,b,top)
    let h=.022,w=-.155
    const course=(v:number,r:number,col:number,k:number=K.ashlar,base=col)=>{
      const distance=hypot(r-w,v-h)
      g.quad(point(i,h,w),point(j,h,w),point(j,v,r),point(i,v,r),col,k,
        [[arc,0],[arc+len,0],[arc+len,distance],[arc,distance]],undefined,[col,col,base,base])
      h=v;w=r
    }
    course(.022,.126,cap)
    course(-.022,.179,tint(cap,1.05),K.carving)
    course(-.189,.179,tint(cap,.9))
    course(-.249,.12,tint(cap,.82))
    course(-.311,.113,iron,K.panel)
    course(-.337,.101,bronze,K.bronze)
    course(-.419,.007,slate,K.panel)
    // The mid-section exposes the original bonded masonry. The splash zone
    // has a separate battered toe with a dark wet gradient across the tide line.
    h=water+.811;w=.008
    course(water+.673,.119,cold?0x596875:0x869699)
    course(water+.519,.119,cold?0x728290:0xabb7b6)
    course(water+.462,.089,slate,K.panel)
    course(water+.382,.115,0x5d777d,K.ashlar)
    course(water-.274,.152,0x546b70,K.brick,0x2b444c)
    course(water-.481,.003,0x364b58,K.brick)
    // Fold a narrow protector around a convex corner. Its two leaves
    // follow the masonry's mitre rather than overlapping at an angle.
    for(const end of [i,j]){
      const [ax,az]=normals[(end+n-1)%n],[bx,bz]=normals[end]
      if(ax*bz-az*bx<.25)continue
      const o=end===i?1:-1
      const leaf=(y:number,w:number,offset:number):Pt=>{
        const p=point(end,y,w)
        return [p[0]+(b[0]-a[0])/len*offset*o,p[1],p[2]+(b[1]-a[1])/len*offset*o]
      }
      const trim=(h:number,w:number,y:number,r:number,col:number)=>{
        d.quad(leaf(h,w,0),leaf(h,w,.373),leaf(y,r,.373),leaf(y,r,0),col,K.bronze)
      }
      trim(.027,-.125,.027,.129,bronze)
      trim(.027,.129,-.019,.186,0xcca86d)
      trim(-.019,.186,-.179,.186,bronze)
      d.quad(leaf(-.057,.191,.068),leaf(-.057,.191,.265),leaf(-.124,.191,.265),leaf(-.124,.191,.068),0x465d62,K.enamel)
    }
    const cells=Math.ceil(len/6.5)
    const pitch=len/cells
    for(let q=0;q<cells;q++){
      const x=pitch*(q+.5)-len/2
      if(free(s.xz(x,0)))buttress(s.at(x,0,0,PI),water,cold,count++)
      // Wedge keys in the coping break up long horizontal silhouettes.
      if(pitch>2.01){
        for(const side of sides){
          const t=x+side*pitch*.242
          const trim=s.at(t,0,0,PI)
          trim.flat(0,.026,0,.025,.273,0x818a89,K.ashlar)
          trim.quad([-.011,-.019,.184],[-.011,-.192,.184],[.011,-.192,.184],[.011,-.019,.184],0x79888f,K.ashlar)
        }
      }
      const m=arc+pitch*(q+1),v=x+pitch*.5
      if(m>=scupper&&q<cells-1&&free(s.xz(v,0))){
        outlet(s.at(v,-.879,0,PI))
        scupper=m+18.7
      }
    }
    arc+=len
  })
}
