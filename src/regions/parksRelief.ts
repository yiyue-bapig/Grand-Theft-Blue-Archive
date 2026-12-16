import type { City } from '../city'
import { Build, K, along } from '../geometry'
import { C, lamp, sides } from '../craft'
import { boulder, grainPoint, stratum } from './parksStone'
import { frond } from './parksLeaves'
export { crag } from './parksStone'
import { WATER } from '../render'
import { TAU, atan2, cos, sin, hypot, max, min, mix, clamp, random, tint, blend, type Pt, type XZ } from '../math'

// All garden outlines run clockwise in a plan with south at the bottom.
export function border(p:XZ[],inset:number):XZ[]{
  return p.map(([x,z],i)=>{
    const a=p[(i+p.length-1)%p.length],b=p[(i+1)%p.length]
    const u=atan2(z-a[1],x-a[0]),v=atan2(b[1]-z,b[0]-x)
    const m=inset/max(.56,1+cos(v-u))
    return [x-m*(sin(u)+sin(v)),z+m*(cos(u)+cos(v))]
  })
}
export function distTo(x:number,z:number,path:XZ[],closed=true){
  let d=Infinity
  for(let i=0;i<path.length-(closed?0:1);i++){
    const [u,v]=path[i],[s,t]=path[(i+1)%path.length]
    const a=s-u,b=t-v
    const k=clamp(((x-u)*a+(z-v)*b)/(a*a+b*b||1),0,1)
    d=min(d,(x-u-k*a)**2+(z-v-k*b)**2)
  }
  return Math.sqrt(d)
}
export function within(x:number,z:number,poly:XZ[]){
  let hit=false
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[i],b=poly[j]
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit
  }
  return hit
}

// Broad golden seams at the foot and a shallow grass lip break up each bank.
// One cap at the actual walkable rim keeps capsule motion stable on the bends.
export function terrace(g:Build,poly:XZ[],base:number,top:number,ground:number,high=false,entrance?:XZ){
  const rnd=random(Math.round(poly[0][0]*177+poly[0][1]*17+top*88))
  const h=top-base
  const edge=border(poly,1),rim=border(poly,.445)
  const grid:ReturnType<typeof grainPoint>[][]=[]
  // The same field controls the folds, colour and crevice depth. Horizontal
  // seams disappear into unbroken faces, so the cliffs vary along their run.
  along(poly,([u,v],[s,t],i)=>{
    const len=hypot(s-u,t-v),next=(i+1)%poly.length
    const dx=(s-u)/len,dz=(t-v)/len,count=Math.ceil(len/1.18)
    const nx=edge[i][0]-u,nz=edge[i][1]-v
    for(let j=0;j<count;j++){
      const k=(j+(j===0?0:(rnd()-.5)*.47))/count
      const x=mix(u,s,k),z=mix(v,t,k)
      const n=mix(nx,edge[next][0]-s,k),m=mix(nz,edge[next][1]-t,k)
      const grain=sin(x*.76+z*.64)+.54*sin(x*1.31-z*1.678)+.321*cos(z*2.54+x*.39)
      const lichen=.26+.21*sin(x*.55-z*.35)+.22*rnd()
      const crevice=clamp(.49+.286*grain+.246*cos(x*.89+z),0,1)
      const ledge=.472+.058*grain+.091*sin(x*.222+z*.117)
      const shift=(j===0?0:rnd()-.5)*.53
      const mineral=blend(0x3e615d,0x778582,.49+.248*grain)
      const layer=blend(mineral,0x416e49,lichen)
      const row:ReturnType<typeof grainPoint>[]=[]
      const add=(inset:number,y:number,col:number,side=0)=>{
        row.push(grainPoint([x+inset*n+side*dx,base+y,z+inset*m+side*dz],col))
      }
      const foot=high?.17:.534+.048*grain+.028*rnd()
      const fluting=.042*grain+.142*rnd()
      add(-.185,-.046,0x495836)
      add(-.103,.024,high?0x515b46:0xb38438)
      add(.025,foot*.83,high?0x425b48:0xe2b754)
      add(.074,foot,high?0x354c44:0xf2ce7a)
      add(.125,foot+.036,0x374d46)
      const middle=h*ledge,sw=middle-(foot+.037)
      add(.069+fluting,foot+.047+sw*.318,tint(mineral,.792),shift*.88)
      const fault=clamp(.446+.439*sin(x*1.1+z*.226)+.397*cos(x*.182-z*1.382),0,1)
      add(.059+fluting*.353,middle-.136,tint(layer,.951+.079*grain),shift)
      add(.071+(.106+.073*crevice)*fault,middle-.033,tint(layer,.941-.287*fault),shift*1.12)
      add(.089+.067*fluting,middle+.066,tint(mineral,.982+.088*grain),shift*.97)
      add(.021+.193*rnd(),mix(middle,h,.483),tint(layer,1.118),shift*.56)
      const lip=h-.654-.139*grain
      add(.136+.128*crevice,max(mix(middle,h,.5),lip-.12),blend(layer,ground,.12),shift*.36)
      add(.074+.132*rnd(),max(mix(middle,h,.58),lip+.074),blend(layer,ground,.25),shift*.2)
      add(.178+.149*rnd(),h-.189-.063*grain,blend(layer,ground,.62))
      add(.445,h,ground)
      grid.push(row)
    }
  })
  stratum(g,grid,.267)
  g.plate(rim,top,ground,K.lawn)
  g.space.polygon(rim,base-.083,top,'grass','ground')
  // Narrow trailing stems, atlas-grown sprays and occasional larger leaves
  // root behind the actual rim. Enough room remains at the lip for climbing.
  const d=g.detail(2)
  along(rim,(a,b)=>{
    const [f,len]=d.span(a,b,top)
    for(let i=.41;i<len-.22;i+=.78+2.4*rnd()){
      const x=i-len*.5
      const h=.449+rnd()*1.87,n=2+Math.floor(rnd()*4)
      for(let j=0;j<n;j++){
        const u=x+.23*j
        if(u>len*.5-.137)break
        const reach=h*(.425+.637*rnd()),deep=-.49-rnd()*.131
        const [px,pz]=f.xz(u,deep)
        if(entrance&&hypot(px-entrance[0],pz-entrance[1])<2.67)continue
        const col=blend(0x347355,0x81984c,rnd())
        f.quad([u,-.058,.118],[u+.025,-.058,.118],[u+.031,-.11,deep+.04],[u,-.11,deep+.04],tint(col,.78),K.reeds)
        frond(f,[u,-.193,deep],-1.57,-1.406+rnd()*.094,(rnd()-.5)*.66,.582+.428*rnd(),reach,'trail',col)
        if(j===0||j===n-1)frond(f,[u,-.15,-.177],-1.57,.271+rnd()*.34,.611,1.34,.832,'lance',tint(col,1.07))
      }
    }
  })
}

// Axis-normal garden steps leading onto a terrace. Local +Z is downhill.
export function stair(city:City,x:number,z:number,base:number,top:number,out:number,run:number,width=3.55,entry=false){
  const f=city.g.at(x,base,z,out),rise=top-base
  const steps=Math.ceil(rise/.172)
  f.incline(0,0,run*.5-.52,width,rise,run,C.light,K.tile,'stone',steps)
  for(const s of sides){
    const u=s*(width*.5-.022)
    f.beam([u,.086,run-.46],[u,rise+.086,-.52],.268,.208,0xc0c8c4,K.stone)
    f.beam([u,.17,run-.46],[u,rise+.17,-.52],.195,.08,0xe4d6b6,K.stone)
    const a=f.detail(1)
    for(let i=0;i<=5;i++){
      const v=run*(1-i/5)-.52,h=rise*i/5
      a.box(u,h-.007,v,.132,.922,.131,0x64845a,K.wood)
      a.box(u,h+.909,v,.156,.051,.156,0xd3af6a)
      a.box(u,h+.65,v,.153,.086,.154,0x765137,K.wood)
      if(entry){
        const joint=f.detail(2).at(u,h,v)
        joint.bevel(0,.152,0,.204,.112,.204,0x434e3c,K.lacquer,.019)
        joint.box(0,.247,0,.213,.026,.212,0xc69655,K.bronze)
        joint.tube([0,.953,0],[0,1.017,0],.056,.032,0x977348,8,K.bronze,false)
        joint.tube([-s*.066,.668,0],[-s*.089,.668,0],.039,.028,0xe3af65,9,K.bronze)
        if(i<5){
          const thread=(t:number,dy:number):Pt=>[0,rise*t/5+dy,-run*t/5]
          for(const side of [-1,1]){
            joint.beam(thread(.331,.621),thread(.5,.621+side*.117),.038,.031,0x99704a,K.wood)
            joint.beam(thread(.5,.621+side*.117),thread(.669,.621),.038,.031,0x99704a,K.wood)
          }
        }
      }
    }
    f.beam([u,.756,run-.52],[u,rise+.756,-.52],.123,.114,0x917044,K.wood)
    a.beam([u,.482,run-.52],[u,rise+.482,-.52],.091,.065,0x80663e,K.wood)
    const b=f.collider(u,0,run*.5-.52,.163,rise+.93,run,'rail','wood')
    b.cap=(xx,zz)=>f.y+.86+rise*clamp(1-(f.local(xx,zz)[1]+.52)/run,0,1)
    b.camera=false
  }
  if(entry){
    // Inlay the ribbons on the exposed riser, clear of the walkable tread.
    const d=f.detail(2)
    for(let i=1;i<=steps;i++){
      const z=run*(1-(i-1)/steps)-.507,h=rise*i/steps
      for(const s of sides){
        d.quad([s*1.22,h-.085,z],[s*1.61,h-.085,z],[s*1.61,h-.044,z],[s*1.22,h-.044,z],0x6f837e,K.ashlar)
        d.quad([s*1.184,h-.064,z],[s*1.222,h-.102,z],[s*1.26,h-.064,z+.003],[s*1.222,h-.026,z],0xb79054,K.bronze)
      }
    }
  }
  lamp(city,f,width*.5+.65,run-.51,'stone')
}

// Gradual, wide sand bars include a submerged transition for the swimming pose.
export function shoal(city:City,x:number,z:number,yaw:number,top=.10){
  const g=city.g.at(x,top,z,yaw),d=g.detail(1),near=g.detail(2)
  const rng=random(Math.round(x*167+z))
  const y=(v:number)=>-v*(top-WATER)/9.6
  const half=(v:number)=>4.4+max(0,1-v/8)*1.4
  const strips=[0,1.7,4.8,7.9,9.75,13.9]
  const colors=[0xebd6ab,0xe9d1a3,0xdabf97,0xd7bb97,0xbbab8b,0x7e9192]
  for(let i=0;i+1<strips.length;i++){
    const a=strips[i],b=strips[i+1],u=half(a),v=half(b)
    const c=colors[i],e=colors[i+1]
    g.quad([-v,y(b),b],[v,y(b),b],[u,y(a),a],[-u,y(a),a],e,K.pebble,[[-v,b],[v,b],[u,a],[-u,a]],undefined,[e,e,c,c])
    for(const s of sides){
      g.quad([s*u,-6,a],[s*v,-6,b],[s*v,y(b),b],[s*u,y(a),a],0x798b88,K.stone)
    }
  }
  // Keep the underwater toe out of the shoreline mask. The same slope is
  // continuous across the seam, so swimming transitions to wading naturally.
  const cap=(u:number,v:number)=>top+y(clamp(g.local(u,v)[1],0,13.9))
  const dry:XZ[]=[g.xz(half(0),0),g.xz(half(8),8)]
  const seam:XZ[]=[]
  for(let i=0;i<=10;i++)seam.push(g.xz(4.4-.88*i,9.72+.09*sin(1.53*i)))
  g.space.polygon([...dry,...seam,g.xz(-half(8),8),g.xz(-half(0),0)],-6,top,'sand','stairs',cap)
  g.space.polygon([...seam.reverse(),g.xz(4.4,13.9),g.xz(-4.4,13.9)],-6,WATER-.006,'sand','stairs',cap)
  // Half-buried pebbles only need the dome above the sloping sand.
  const pebble=(f:Build,u:number,v:number,r:number,h:number,col:number)=>{
    const peak:Pt=[u,y(v)+r*h,v],shade=tint(col,.79)
    const point=(j:number):[Pt,Pt]=>{
      const a=j*TAU/6+u*23+v*17,x=cos(a),z=sin(a),zz=v+.78*r*z
      return [[u+r*x,y(zz)-.018,zz],[x*.835,.55,z*.835]]
    }
    let [p,n]=point(0)
    for(let j=1;j<=6;j++){
      const [q,m]=point(j)
      f.tri(peak,q,p,col,K.pebble,undefined,[[0,.95,.312],m,n],[tint(col,1.09),shade,shade])
      p=q;n=m
    }
  }
  for(const dir of sides){
    for(let j=0;j<7;j++){
      const v=j*1.47+.33,u=dir*(half(v)+.14+rng()*.39)
      const h=.36+.71*rng()
      boulder(g,u,y(v)-.49,v,1.147,h+.5,1.226,blend(0x718489,0xb2aba0,rng()),true)
      for(let k=0;k<6;k++){
        const xx=u-dir*(rng()+.32),zz=v+.25*rng(),r=.095+.13*rng()
        pebble(d,xx,zz,r,.529,0xa79888)
      }
    }
    const u=dir*4.66
    g.post(u,-.23,.6,.161,2.565,0x795439,8,K.wood)
    g.post(u,1.904,.6,.174,.159,0xb99b60,8,K.wood)
    g.post(u,1.29,.6,.213,.565,0xffcd75,8,K.lamp)
    g.post(u,1.851,.6,.381,.174,0x345756,6,K.plain,.129)
    g.disc(u,-.28,.6,.2,2.6,'prop','wood')
    city.lamp(g,u,1.56,.6,.9)
  }
  for(let i=0;i<94;i++){
    const v=rng()*9.65,u=(rng()-.5)*8,r=.054+rng()*.132
    pebble(near,u,v,r,.38,blend(0xa18f75,0xf0dabc,rng()))
  }
  city.piers.push({x,z,yaw,h:top})
}
