import {K,type Build} from './geometry'
import {compact} from './build-mode'
import {cos,PI,sin,TAU,tint,type Pt} from './math'
import {grid,spin} from './regions/harborForms'
import type {VenueMotion} from './venue-motion-art'

export const blue=0x176a98,ink=0x213c59,ivory=0xf8f4e7,glow=0xffefc3,
  brass=0xe9b962,cedar=0x9a5438,walnut=0x512d2b,rim=0x537289,sides=[-1,1]

export function ceilingFan(f:Build,m:VenueMotion,length:number,speed:number){
  // f sits at the underside of the beam, with blades clear of the light bays.
  f.post(0,-.112,0,.161,.114,rim,12,K.bronze)
  f.post(0,-.512,0,.037,.429,ink,9,K.panel)
  spin(f,[[.048,-.753],[.177,-.694],[.202,-.647],[.2,-.513],[.107,-.454]],ink,K.panel,14)
  f.post(0,-.679,0,.202,.036,brass,14,K.bronze)
  f.post(0,-.76,0,.053,.03,glow,9,K.lamp)
  m.move(f,'spin',speed,()=>{
    for(let j=0;j<4;j++){
      const p=f.at(0,-.591,0,j*TAU/4)
      p.box(0,-.017,.239,.089,.038,.162,rim,K.bronze)
      const z=length-.115
      p.bevel(0,-.02,.284+(z-.284)/2,.219,.039,z-.284,ivory,K.panel,.017)
      p.bevel(0,-.021,z+.053,.219,.041,.106,brass,K.panel,.016)
    }
  })
}

// Decals are a single face just proud of a backing board. Keep the atlas
// reserved for the directory and exit signs, including in the standalone file.
export function face(f:Build,x:number,y:number,z:number,w:number,h:number,col:number,k:number=K.enamel){
  f.quad([x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z],col,k,
    [[0,0],[w,0],[w,h],[0,h]])
}
export const digits=[0x3f,6,0x5b,0x4f,0x66,0x6d,0x7d,7,0x7f,0x6f]
export function numeral(g:Build,x:number,y:number,z:number,value:number,h:number,c:number,k:number=K.lamp){
  const n=digits[value%10],w=h*.517,l=h*.087
  for(let i=0;i<7;i++)if(n&(1<<i)){
    if(!i||i===3||i===6){
      face(g,x,y+(i===3?0:i===6?.5:1)*(h-l),z,w-l*1.3,l,c,k)
    }else{
      face(g,x+(i<3?1:-1)*(w-l)*.5,y+(i===1||i===5?.5:0)*h+l*.69,z,l,h*.5-l*1.38,c,k)
    }
  }
}
export function rug(f:Build,w:number,d:number,col:number,thread:number=brass){
  const edge=tint(col,.71)
  f.flat(0,.0032,0,w,d,edge,K.cloth)
  f.flat(0,.0041,0,w-.079,d-.079,thread,K.cloth)
  f.flat(0,.005,0,w-.123,d-.123,col,K.cloth)
  for(const s of sides){
    f.flat(s*(w*.5-.164),.0058,0,.012,d-.314,thread,K.cloth)
    f.flat(0,.0059,s*(d*.5-.164),w-.315,.012,thread,K.cloth)
    for(const t of sides){
      const a=f.at(s*(w*.5-.176),.0063,t*(d*.5-.177),PI*.25)
      a.flat(0,0,0,.161,.161,edge,K.cloth)
      a.flat(0,.0007,0,.103,.103,thread,K.cloth)
      a.flat(0,.0013,0,.052,.052,col,K.cloth)
    }
    const n=Math.round(w*(compact?6:11))
    for(let i=0;i<n;i++)
      f.flat(w*.94*((i+.5)/n-.5),.0028,s*(d*.5+.041),w*.52/n,.112,thread,K.cloth)
  }
}

// Folded silk is gathered at a real waist band. The same strip serves a
// window, a changing stall or the edge of a backdrop. The rod remains still.
export function cascade(f:Build,m:VenueMotion,h:number,w:number,s:number,col:number,seed:number){
  const n=compact?12:20
  const fold=(u:number,v:number):Pt=>{
    const pattern=u*TAU*3+seed+.44*v
    const gather=Math.exp(-Math.pow((v-.62)/.166,2))
    const x=s*(w*(u-.5)*(.78-.479*gather+.221*v)-gather*.053)
    return [x,-v*h-.019*v**3*cos(pattern),.064*sin(pattern)*(1-.44*gather)+.049*v]
  }
  m.move(f,'fabric',seed,()=>{
    grid(f,n,9,K.cloth,(i,j)=>{
      const u=i/n,v=j/9,p=fold(u,v)
      const [x,,z]=fold(u+.001,v)
      const nx=p[2]-z,nz=x-p[0],mag=Math.hypot(nx,nz)||1
      return [p,[s*nx/mag,0,s*nz/mag],tint(col,.91+.085*sin(u*TAU*3+seed+.44*v)),u*w,v*h]
    })
    for(let j=0;j<n;j++){
      const a=fold(j/n,1),b=fold((j+1)/n,1)
      f.rod(a,b,.009,brass,K.gold,4)
    }
    f.bevel(-s*.055,-h*.638,.038,w*.479,.083,.159,brass,K.bronze,.023)
    f.rod([-s*.055,-h*.629,.113],[s*.017,-h*.668,.12],.011,ivory,K.cloth)
    f.post(s*.017,-h*.668-.17,.12,.036,.171,brass,7,K.cloth,.011)
  })
}

export function pendantBar(g:Build,y:number,h:number,w:number,wood=false){
  const c=wood?walnut:ink
  for(const s of sides){
    g.post(s*w*.367,y,0,.016,h-y,c,6,K.bronze)
    g.post(s*w*.367,h-.121,0,.076,.087,c,8,K.bronze)
  }
  g.bevel(0,y,0,w,.142,.207,c,wood?K.wood:K.panel,.037)
  g.box(0,y-.042,0,w-.194,.056,.164,wood?glow:0xe1faff,K.lamp)
  g.box(0,y+.013,.103,w-.076,.021,.009,brass,K.bronze)
}

export function readingLamp(g:Build,accent:number){
  spin(g,[[.168,0],[.177,.026],[.156,.054],[.128,.055],[.084,.078],[.021,.12],
    [.019,.483],[.077,.507],[.039,.542]],brass,K.bronze,12)
  const n=compact?12:20
  for(let i=0;i<n;i++){
    const a=i*TAU/n,b=(i+1)*TAU/n
    const p=(q:number,l:number,t:number):Pt=>[cos(q)*l,t,sin(q)*l]
    g.quad(p(a,.282,.406),p(b,.282,.406),p(b,.165,.737),p(a,.165,.737),i%2?glow:0xf5d79e,K.lamp)
  }
  for(const [y,r] of [[.396,.282],[.728,.17]])g.post(0,y,0,r,.023,accent,n,K.lacquer)
  g.post(0,.751,0,.065,.047,brass,8,K.gold,.031)
  g.post(.136,.295,.057,.005,.246,brass,5,K.gold)
  g.oval(.136,.288,.057,.024,.034,.024,accent,K.lacquer,6,3)
}
