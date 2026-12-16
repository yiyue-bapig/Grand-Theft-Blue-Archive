import type {Vector3} from 'three'
import type {City} from './city'
import type {Body} from './space'
import {abs,clamp,cos,hypot,max,min,sin,vec} from './math'
import {deck} from './climate-surfaces'
import {Mark} from './world-pulse-draw'

export const media={
  stone:{mist:0xbdb7ac,fill:.66,chip:Mark.chip,tones:[0x887e72,0xaaa59f,0xd8d6c7],pieces:7,sparks:3,scar:0x363634},
  metal:{mist:0xa0a4a7,fill:.28,chip:Mark.chip,tones:[0x747b7e,0xa6aaab,0xe7e1cb],pieces:3,sparks:10,scar:0x292d31},
  wood:{mist:0xbca88a,fill:.47,chip:Mark.chip,tones:[0x906840,0xcfab79,0xe5c188],pieces:9,sparks:0,scar:0x4a372b},
  pot:{mist:0xcac3b0,fill:.58,chip:Mark.chip,tones:[0xe3dcc7,0xb5986d,0x9aaca7],pieces:11,sparks:0,scar:0},
  glass:{mist:0xc6ccce,fill:.19,chip:Mark.sliver,tones:[0xc9d5d8,0xf2f5ef,0xb1c4ca],pieces:12,sparks:2,scar:0xd0dbdc},
  grass:{mist:0xb7ae8c,fill:.31,chip:Mark.leaf,tones:[0x8c9756,0xb2b66a,0x6a8b4a],pieces:9,sparks:0,scar:0},
  water:{mist:0xe1e8e7,fill:.4,chip:Mark.drop,tones:[0xc0d9dc,0xebf7f7,0xf8fffa],pieces:13,sparks:0,scar:0},
  cloth:{mist:0xb6b3aa,fill:.34,chip:Mark.chip,tones:[0xedeadd,0xd6c6aa,0xaaa8a1],pieces:5,sparks:0,scar:0},
  air:{mist:0xa7a7a4,fill:0,chip:Mark.chip,tones:[0,0,0],pieces:0,sparks:0,scar:0}
}
export type PulseSurface=keyof typeof media
export function medium(surface:string):PulseSurface{
  return Object.hasOwn(media,surface)?surface as PulseSurface:'stone'
}

// Anchor the short-lived paint chip to a static face. A floating fragment,
// an actor and a moving prop have no such face and leave no fixed decal.
export type PaintPatch={
  body:Body
  center:Vector3
  normal:Vector3
  across:Vector3
  along:Vector3
  radius:number
}
export function paintPatch(city:City,at:Vector3,angle:number,size:number):PaintPatch|null{
  const {x,y,z}=at
  const normal=vec(),center=vec()
  let support:Body|null=null,best=.225,radius=size
  const floor=city.space.ground(x,z,y+.045,undefined,false)
  if(floor.body&&floor.body.feature!=='vehicle'&&floor.body.feature!=='gate'){
    const b=floor.body,h=deck(b,floor.height)
    const delta=abs(h-y)
    if(delta<best&&b.contains(x,z,-min(size,.077))){
      normal.set(0,1,0)
      if(b.cap&&!b.tread){
        const dx=b.height(x-.045,z)-b.height(x+.045,z)
        const dz=b.height(x,z-.045)-b.height(x,z+.045)
        normal.set(dx,.09,dz).normalize()
      }
      center.set(x,h,z)
      radius=b.tread?min(.085,size):size
      best=delta;support=b
    }
  }
  for(const b of city.space.near(x,z)){
    if(!b.active||b.feature==='vehicle'||b.feature==='gate'||b.poly||y<b.bottom+.027||
       !b.contains(x,z,.245)||y>b.height(x,z)-.021)continue
    const dx=x-b.x,dz=z-b.z
    let gap:number,nx:number,nz:number,edge:number
    if(b.radius){
      const d=hypot(dx,dz)
      if(d<.01||b.radius<.17)continue
      gap=d-b.radius;nx=dx/d;nz=dz/d
      edge=Math.sqrt(.016*b.radius)
    }else{
      const u=dx*b.c-dz*b.s,v=dx*b.s+dz*b.c
      const a=abs(u)-b.hw,f=abs(v)-b.hd
      if(a>=f){
        const side=u<0?-1:1
        gap=a;nx=side*b.c;nz=-side*b.s;edge=-f
      }else{
        const side=v<0?-1:1
        gap=f;nx=side*b.s;nz=side*b.c;edge=-a
      }
    }
    if(abs(gap)>=best||edge<.028)continue
    const r=min(size,edge,y-b.bottom,b.height(x,z)-y)
    if(r<.027)continue
    best=abs(gap);radius=r;support=b
    normal.set(nx,0,nz)
    center.copy(at).addScaledVector(normal,-gap)
  }
  if(!support)return null
  center.addScaledVector(normal,.012)
  const across=vec()
  if(abs(normal.y)>.98)across.set(1,0,0)
  else across.set(normal.z,0,-normal.x).normalize()
  const along=vec().crossVectors(normal,across).normalize()
  across.crossVectors(along,normal).normalize()
  across.multiplyScalar(cos(angle)).addScaledVector(along,sin(angle))
  along.crossVectors(normal,across).normalize()
  return {body:support,center,normal,across,along,radius:clamp(radius,.026,max(size,.026))}
}
