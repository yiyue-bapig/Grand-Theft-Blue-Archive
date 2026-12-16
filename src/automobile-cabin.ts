import * as T from 'three'
import {type City} from './city'
import {type Build,K} from './geometry'
import {PI,TAU,abs,sin,cos,clamp,type Pt,type XZ} from './math'
import {type Car,alloy,bulb,chrome,graphite,ink,ivory,pad,panel,ring,rubber,sides,steel} from './automobile-parts'
import type {Model} from './automobile-models'
import {compact} from './build-mode'

// The display reuses the world map's orientation. Everything but the
// vehicle arrow is stationary, so the close dash requires no map texture,
// extra camera or canvas upload. Its triangles live in the vent assembly.
function screen(x:number,z:number):XZ{
  return [clamp((.83205*x+.5547*z)*.000351,-.083,.083),
    clamp((.5547*x-.83205*z)*.000201,-.037,.037)]
}
export function routeDisplay(g:Build,c:Car,city:City){
  const f=g.at(0,.756,c.front-.218,PI)
  panel(f,0,0,.004,.25,.119,.022,.016,graphite,K.car,5)
  panel(f,0,0,.007,.243,.113,.008,.014,ink,K.rubber,5)
  panel(f,0,0,.008,.219,.101,.005,.012,0x153040,K.plain,4)
  panel(f,0,0,.009,.19,.09,.005,.006,0x203c4a,K.plain,3)
  // Muted grid, landmarks and local roads. Keep the fine
  // markings below the dial's peak value so the screen does not bloom.
  for(let i=-4;i<=4;i++)f.quad([i*.021-.0002,-.041,.01],[i*.021+.0002,-.041,.01],
    [i*.021+.0002,.041,.01],[i*.021-.0002,.041,.01],0x415565)
  for(let i=-2;i<=2;i++)f.quad([-.092,.017*i-.0002,.01],[.092,.017*i-.0002,.01],
    [.092,.017*i+.0002,.01],[-.092,.017*i+.0002,.01],0x415565)
  for(const road of city.roads??[]){
    const points=road.points
    if(points.length<2)continue
    const count=points.length+(road.loop?1:0)
    for(let i=1;i<count;i++){
      const a=screen(...points[i-1]),b=screen(...points[i%points.length])
      const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)
      if(len<.00031)continue
      const size=(road.width>7?.00071:.00043)/len
      const p=(v:XZ,s:number):Pt=>[v[0]-dy*size*s,v[1]+dx*size*s,.011]
      f.quad(p(a,-1),p(b,-1),p(b,1),p(a,1),road.type==='wood'?0xcbb590:0x8eb8ba,K.spark)
    }
  }
  for(const spot of city.spots??[]){
    const [x,,z]=spot.pos,[u,v]=screen(x,z)
    f.quad([u-.002,v,.012],[u,v-.0017,.012],[u+.002,v,.012],[u,v+.0017,.012],0xffc478,K.spark)
  }
  for(const s of sides){
    for(let i=0;i<5;i++){
      const h=(5-i)*.0021
      f.box(.103*s,.028-i*.005,.009,h,.0019,.001,s>0?0xb0d2d4:0x8ad7c8,K.spark)
    }
    for(let i=0;i<3;i++)f.box(.102*s,-.016-i*.008,.009,.006,.002,.001,i===0?0xf3ac45:alloy,K.spark)
  }
  const index=g.geo.get(0,0,0).count
  f.tri([0,.006,.016],[-.005,-.004,.016],[.005,-.004,.016],0xff9158,K.spark)
  return index
}

export function movingCursor(geo:T.BufferGeometry,index:number){
  const position=geo.getAttribute('position') as T.BufferAttribute
  const z=position.getZ(index),height=position.getY(index)-.006
  let px=Infinity,pz=Infinity,heading=Infinity
  position.setUsage(T.DynamicDrawUsage)
  return (root:T.Group)=>{
    const p=root.position,a=root.rotation.y
    if(abs(px-p.x)+abs(pz-p.z)<.13&&abs(heading-a)<.021)return
    px=p.x;pz=p.z;heading=a
    const x=clamp((.83205*px+.5547*pz)*.000351,-.083,.083)
    const y=clamp((.5547*px-.83205*pz)*.000201,-.037,.037)
    const u=.000351*(.83205*sin(a)+.5547*cos(a)),v=.000201*(.5547*sin(a)-.83205*cos(a))
    const l=1/Math.hypot(u,v),dx=u*l,dy=v*l
    position.setXYZ(index,-x-.006*dx,height+y+.006*dy,z)
    position.setXYZ(index+1,-x+.004*dx-.005*dy,height+y-.004*dy-.005*dx,z)
    position.setXYZ(index+2,-x+.004*dx+.005*dy,height+y-.004*dy+.005*dx,z)
    position.clearUpdateRanges()
    position.addUpdateRange(3*index,9)
    position.needsUpdate=true
  }
}

// Open an automobile door and the trim moves with its panel. Tactile
// controls sit beside the existing handle, clear of both hand targets.
export function doorSwitches(d:Build,s:number,c:Car){
  d.bevel(s*.114,.607,.064,.187,.009,.045,ink,K.rubber,.003)
  d.bevel(s*.114,.613,.064,.169,.007,.038,steel,K.car,.003)
  for(let i=-1;i<=1;i++){
    const x=s*(.114+.046*i)
    d.bevel(x,.618,.064,.033,.009,.031,graphite,K.car,.003)
    d.box(x,.627,.064,.014,.001,.002,i===0?0x96d1ca:chrome)
  }
  ring(d,.33*s,.442,.031,.069,.064,steel,K.car,18,.001)
  if(compact)return
  const seam=(x:number,y:number):Pt=>[s*x,y,.016]
  for(let i=0;i<16;i++){
    const a=-.297+i*.02
    d.quad(seam(a,.516),seam(a+.012,.516),seam(a+.012,.518),seam(a,.518),c.mini?0xe0cfb5:0xab9481,K.cloth)
  }
}

// Side bolsters, rear seat pocket, shoulder tabs and inboard belt release.
function cushionTrim(g:Build,c:Car,x:number,top:number,z:number,w:number){
  const side=x<0?-1:1
  for(const s of sides){
    const u=x+s*(w*.5-.031)
    const p=(y:number,dx:number,dz:number):Pt=>[u+s*dx,top+y,z-.132-.18*y+dz]
    const profile=[[.031,.109],[.137,.152],[.262,.111],[.382,.081]]
    for(let i=1;i<profile.length;i++){
      const [u,d]=profile[i-1],[v,e]=profile[i]
      g.quad(p(u,-.066,.076),p(u,-.022,d),p(v,-.022,e),p(v,-.066,.076),c.hide,K.cloth)
      g.quad(p(u,-.022,d),p(u,.021,d-.019),p(v,.021,e-.019),p(v,-.022,e),c.pad,K.cloth)
      g.quad(p(u,.021,d-.019),p(u,.028,.031),p(v,.028,.031),p(v,.021,e-.019),c.hide,K.cloth)
    }
    const belt=x-side*(w*.5+.008)
    if(s===side){
      g.bevel(belt,top-.073,z+.051,.041,.131,.059,ink,K.rubber,.009)
      g.bevel(belt,top+.051,z+.057,.034,.013,.03,0xdd493b,K.car,.004)
    }
    if(!compact){
      g.rod([u,top+.067,z-.221],[u,top+.153,z-.241],.004,steel,K.car,5)
      g.quad(p(.041,-.181,-.083),p(.041,-.025,-.083),p(.209,-.025,-.103),p(.209,-.181,-.103),c.hide,K.cloth)
      g.quad(p(.194,-.181,-.103),p(.194,-.025,-.103),p(.209,-.025,-.106),p(.209,-.181,-.106),c.pad,K.cloth)
    }
  }
}
export function interiorFittings(g:Build,c:Car,id?:Model){
  for(const side of sides){
    cushionTrim(g,c,side*c.seat.x,c.seat.y+.25,c.seat.z,c.mini?.497:.549)
    const f=g.at(c.seat.x*side,.214,c.seat.z+.513)
    pad(f,0,0,0,.39,.009,.34,.044,graphite,K.rubber)
    for(let i=-3;i<=3;i++)f.box(.042*i,.008,.004,.007,.004,.244,rubber,K.rubber)
  }
  if(id==='taxi'||c.patrol||id==='truck'||id==='tow'||id==='bus'){
    const meter=g.at(-.191,.827,c.front-.154,PI)
    meter.bevel(0,0,-.039,.209,.085,.095,graphite,K.car,.014)
    panel(meter,0,.049,.011,.183,.049,.015,.009,ink,K.rubber,2)
    for(let j=0;j<6;j++){
      const x=-.058+.023*j
      if(id==='taxi'){
        meter.box(x,.033,.013,.016,.031,.005,0xecba62,bulb.display)
        meter.box(x,.039,.016,.009,.019,.003,ink,K.plain)
      }else{
        meter.box(x,.037,.014,.015,j===3?.021:.009,.007,j===3?0xf8ad48:ivory,bulb.display)
      }
    }
  }
  const console=g.at(0,.658,c.front-.207,PI)
  for(const s of sides){
    ring(console,s*.092,.016,.016,.018,.014,chrome,K.car,16,.002)
    if(!compact)for(let j=0;j<10;j++){
      const angle=(j+3)*TAU/16
      console.box(s*.092+.024*cos(angle),.016+.024*sin(angle),.009,.002,.003,.002,j===3?0xe2b464:ivory)
    }
    console.bevel(s*.157,.003,-.013,.016,.137,.031,alloy,K.car,.007)
  }
}
