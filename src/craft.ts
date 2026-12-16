import { Build, K, along } from './geometry'
import { PI,half,TAU,cos,sin,abs,max,min,hypot,mix,tint,ring,corners,type Pt,type XZ } from './math'
import type { City } from './city'
import { WATER } from './render'
import {fret,railPillar,turn,petal,rosette} from './ornament'

export const C={
  milk:0xfff5db, stone:0xe9e2d6,white:0xfff9ef,light:0xd6d4ca,
  marble:0xf7f4eb,edge:0xbcc1c8,shade:0x8997ab,foundation:0x788599,
  red:0xc93833,deep:0x8f222b,lacquer:0xe24933,orange:0xf4763f,
  yellow:0xfccc64,gold:0xe4ad4c,goldDark:0xb97a3a,
  roof:0x38425a,roofEdge:0x52617a,slate:0x333952,dark:0x283047,
  brown:0x724236,cedar:0xab6540,wood:0xbc7752,bark:0x50302c,
  teal:0x188d88, jade:0x276e6b,leaf:0x6ba95d,grass:0x91c75a,
  ink:0x263445,water:0x56c3ce,glass:0x447892, rose:0xf46e9e
}
export type Rail='marble'|'red'|'wood'|'dark'|'pink'|'gold'|'rope'|'low'
export const sides=[-1,1]
export function railing(g:Build,a:XZ,b:XZ,y=0,style:Rail='marble',skipCollide=false,sharedEnd=false){
  const [s,len]=g.span(a,b,y)
  if(len<.21)return
  const white=style==='marble',low=style==='low',metal=style==='dark'||style==='gold',rope=style==='rope'
  const post=white?C.marble:style==='red'?C.red:style==='pink'?0xfcf1df:metal?C.dark:0x754b37
  const cap=white?0xe1e3e4:style==='red'?C.brown:style==='gold'?C.gold:style==='pink'?0xea8dad:metal?0x434d65:0x956148
  const k=white?K.carving:metal?K.panel:K.wood
  const h=white?1.04:low?.54:rope?.87:.97
  const blocks=max(1,Math.round(len/(white?3.6:rope?3.3:2.55)))
  const step=len/blocks
  const d=s.detail(1),fine=s.detail(2)
  if(!skipCollide){const body=s.collider(0,0,0,len,h,.17,'rail',white?'stone':'wood');body.camera=false}
  if(!rope){
    s.bevel(0,h-.12,0,len,.12,white?.185:.12,cap,k,white?.029:.014)
    s.bevel(0,.10,0,len,white?.155:.115,white?.21:.095,post,k,.014)
    if(white){
      d.bevel(0,h-.155,0,len,.052,.145,0xbab6ab,k,.013)
      s.box(0,.32,0,len,.38,.083,0xcac6be,k)
      d.bevel(0,.253,0,len,.086,.146,C.white,k,.016)
      d.bevel(0,.69,0,len,.069,.173,C.marble,k,.015)
      fine.box(0,.349,0,len,.012,.098,0xc1a57c,K.bronze)
      fine.box(0,.669,0,len,.012,.098,0xc1a57c,K.bronze)
    }else if(!low)d.box(0,h*.53,0,len,.08,.091,post,k)
  }
  for(let i=0;i<=blocks;i++){
    if(i===blocks&&sharedEnd)break
    const x=-len/2+step*i
    const w=white?.245:rope?.125:.16
    if(rope){
      s.post(x,0,0,.105,h,post,7,K.wood)
      d.post(x,.64,0,.116,.12,0xd5ad74,7)
    }else if(white){
      railPillar(s.at(x,0,0),h,0,.218,abs(s.x)<83&&abs(s.z)<93)
    }else{
      s.box(x,0,0,w,h+.082,w,post,k)
      d.box(x,h+.05,0,w*1.2,.074,w*1.2,cap,k)
      if(style==='red'||style==='gold'){
        d.bevel(x,h+.1,0,.162,.099,.162,C.gold,K.gold,.023)
        fine.box(x,h-.23,0,.183,.074,.183,C.gold,K.gold)
      }
    }
    if(i===blocks)continue
    if(rope){
      const mid:Pt=[x+step/2,.48,0]
      d.rod([x,.71,0],mid,.032,0xdcbb81,K.wood)
      d.rod(mid,[x+step,.71,0],.032,0xdcbb81,K.wood)
    }else if(white){
      const xx=x+step*.5
      for(const dir of sides){
        fret(d.at(xx,0,dir*.043,dir>0?0:PI),step)
      }
      for(let j=1;j<4;j++)d.bevel(x+step*j/4,.72,0,.089,.19,.111,C.marble,k,.014)
    }else if(!low){
      const n=style==='pink'?7:4
      for(let j=1;j<=n;j++){
        const rib=style==='pink'?[0xeca1b2,0xf2c369,0x98cbaa,0x7fc2d4][j%4]:post
        d.box(x+step*j/(n+1),.2,0,.056,h-.29,.058,rib,k)
      }
    }
  }
}
export function perimeter(g:Build,path:XZ[],y:number,style:Rail='marble',skip:number[]=[],closed=true){
  along(path,(a,b,i)=>{if(!skip.includes(i))railing(g,a,b,y,style)},closed)
}
import {lantern} from './fittings'
export {lamp,bench,lantern} from './fittings'
export function festiveLine(city:City,g:Build,a:Pt,b:Pt,sag=1.3,spacing=3,size=.32){
  const n=max(2,Math.floor(hypot(b[0]-a[0],b[2]-a[2])/spacing))
  let prev=a
  for(let i=1;i<=n;i++){
    const t=i/n
    const p:Pt=[mix(a[0],b[0],t),mix(a[1],b[1],t)-4*sag*t*(1-t),mix(a[2],b[2],t)]
    g.rod(prev,p,.021,C.bark,K.plain,4)
    if(i<n)lantern(city,g,...p,size,i%3===0?0xffb13b:0xea3b29)
    prev=p
  }
}
// Positive Z faces the water. A stair landing goes below the surface, and an
// independent ladder provides an alternative when the angle of approach is poor.
export function landing(city:City,g:Build,x:number,z:number,yaw=0,width=5.6){
  const f=g.at(x,0,z,yaw)
  const rise=f.y-WATER+.56,d=rise*1.9
  f.incline(0,-rise,d/2-.08,width,rise,d,C.light,K.tile,'stone',Math.ceil(rise/.168))
  for(const i of sides){
    f.beam([i*width/2,.05,-.05],[i*width/2,-rise+.05,d],.32,.32,C.stone,K.stone)
    f.beam([i*width/2,.895,0],[i*width/2,-rise+.895,d],.107,.126,C.marble)
    for(let j=0;j<=5;j++)f.box(i*width/2,-rise*j/5-.19,d*j/5,.133,1.12,.138,C.marble)
  }
  city.piers.push({x:f.x,z:f.z,yaw:f.yaw,h:f.y})
}
export function ladder(city:City,g:Build,x:number,y:number,z:number,yaw=0,height=g.y+y-WATER+.65,atWater=true){
  const f=g.at(x,y,z,yaw)
  const color=atWater?0xffc454:0x303d52
  for(const s of sides){
    f.post(.395*s,-height,.205,.048,height+.617,color,7,K.gold)
    f.rod([.395*s,.616,.205],[.395*s,.616,-.23],.049,color)
    f.post(.395*s,-.012,-.23,.048,.63,color,7)
  }
  for(let i=.22;i<height;i+=.31)f.box(0,-i,.193,.83,.051,.088,color,K.gold)
  const item=city.action(f,'ladder',atWater?'沿梯上岸':'攀上梯子',[0,-height+.62,.44],PI,[0,.03,-.66],2.1)
  if(atWater)city.piers.push({x:f.x,z:f.z,yaw:f.yaw,h:f.y})
  return item
}
export function lotusMark(g:Build,x:number,y:number,z:number,r:number,col:number,base:number,petals=8){
  const f=g.at(x,y,z)
  // The layered inlay is 46 mm high at the boss. Carry the foot contact
  // surface with it; a non-solid floor does not add a ledge or vehicle wall.
  if(!g.geo.movable){
    const hit=f.space.ground(f.x,f.z,f.y+.025)
    if(hit.body&&f.y-hit.height<.166&&hit.body.feature!=='prop'){
      const disk=f.disc(0,-.003,0,r*1.05,.049,'ground',hit.body.surface)
      disk.solid=false
      disk.cap=(u,v)=>{
        const t=hypot(u-f.x,v-f.z)/r
        return f.y+(t<.218?.046:t<.835?.031:t<.924?.018:t<.984?.008:.002)
      }
    }
  }
  f.plate(ring(0,0,r*1.05,48),0,col)
  f.plate(ring(0,0,r*.984,48),.007,base)
  f.plate(ring(0,0,r*.924,48),.012,col)
  f.plate(ring(0,0,r*.88,48),.016,base)
  for(let i=0;i<petals;i++){
    const a=f.at(0,.022,0,TAU*i/petals)
    a.plate([[0,.071*r],[.177*r,.38*r],[.177*r,.59*r],[0,.837*r],[-.177*r,.59*r],[-.177*r,.38*r]],0,col)
    a.plate([[0,.232*r],[.116*r,.415*r],[.115*r,.56*r],[0,.701*r],[-.115*r,.56*r],[-.116*r,.415*r]],.005,base)
    a.plate([[0,.29*r],[.049*r,.438*r],[0,.565*r],[-.049*r,.438*r]],.011,col)
  }
  f.plate(ring(0,0,r*.218,16),.04,col)
  f.plate(ring(0,0,r*.147,16),.046,base)
}
export function pathStone(g:Build,points:XZ[],w:number,col:number,y=.04){
  along(points,(a,b)=>{
    const [f,d]=g.span(a,b,y)
    f.flat(0,0,0,d,w,col,K.paving)
    g.plate(ring(a[0],a[1],w*.49,10),y+.003,col,K.paving)
  },false)
}
export function stairRails(g:Build,w:number,d:number,rise:number,style:Rail='marble',posts=5){
  const bright=style==='marble',color=bright?C.white:style==='red'?C.red:C.brown
  for(const s of sides){
    const x=s*(w*.5-.04)
    const k=bright?K.carving:K.lacquer
    g.beam([x,.881,d/2],[x,rise+.881,-d/2],.135,.11,color,k)
    g.detail(1).tube([x,.928,d/2],[x,rise+.928,-d/2],.078,.078,color,12,k,false)
    g.beam([x,.12,d/2],[x,rise+.12,-d/2],.238,.296,bright?C.light:C.wood,k)
    g.detail(1).beam([x,.247,d/2],[x,rise+.247,-d/2],.259,.07,color,k)
    g.detail(1).beam([x,.51,d/2],[x,rise+.51,-d/2],.088,.08,color,k)
    if(bright)for(let m=0;m<posts;m++){
      const at=(n:number,h:number):Pt=>[x,rise*(m+n)/posts+h,d/2-d*(m+n)/posts]
      for(const j of sides){
        const f=g.detail(2)
        f.beam(at(.5,.714),at(.5+j*.248,.511),.071,.054,C.light,K.carving)
        f.beam(at(.5,.329),at(.5+j*.248,.511),.071,.054,C.light,K.carving)
      }
      const p=at(.5,.52)
      const a=g.detail(2).at(...p,half)
      const span=d/posts
      if(span>.76)a.tube([0,0,-.058],[0,0,.058],.118,.118,C.shade,10,K.enamel)
      if(span>.76)for(const j of sides)rosette(a.at(0,0,j*.05,j>0?0:PI),C.gold,.112,0,6)
    }
    for(let i=0;i<=posts;i++){
      const y=rise*i/posts,z=d/2-d*i/posts
      if(bright)railPillar(g.at(x,y,z),.954,-.108,.223,true)
      else {
        g.bevel(x,y-.064,z,.223,1.028,.211,color,k,.018)
        g.bevel(x,y+.957,z,.30,.086,.284,C.gold,K.gold,.022)
        g.detail(1).post(x,y+1.04,z,.14,.14,C.gold,8,K.gold,.05)
      }
    }
  }
}
// Horizontal timber bridge whose endpoints are flush with the quays.
export function plankBridge(g:Build,a:XZ,b:XZ,w:number,y=0,style:Rail='wood',car=false){
  const [d,len]=g.span(a,b,y)
  d.block(0,-.55,0,len,.55,w,0x81573d,K.wood,'ground','wood')
  const count=Math.ceil(len/.542)
  const det=car?d:d.detail(1)
  for(let i=0;i<count;i++){
    const b=len/count
    det.box(-len*.5+b*(i+.5),.003,0,b-.019,.035,w+.063,i%3===0?0xbe8551:0xb1784f,K.wood)
  }
  for(const j of sides){
    const z=j*(w/2-.11)
    railing(d,[-len/2,z],[len/2,z],.037,style)
    // Keep a solid seat below the posts when the deck planks fade at distance.
    d.box(0,-.014,z,len,.051,.208,C.wood,K.wood)
    d.box(0,-.703,z,len,.41,.48,C.bark,K.wood)
    if(car)d.box(0,.04,z-.36*j,len,.106,.19,C.wood,K.wood)
    for(let i=3;i<len-1;i+=6){
      const x=-len/2+i
      d.post(x,-5,z,.226,4.95,C.bark,8,K.wood)
      d.disc(x,-5,z,.226,4.92)
      d.beam([x,-1.95,z],[x+1.21,-.613,z],.21,.218,C.brown,K.wood)
      d.post(x,-2.89,z,.24,.179,C.dark,8)
    }
  }
}
