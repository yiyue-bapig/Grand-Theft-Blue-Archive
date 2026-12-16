import { Build, K } from '../geometry'
import { railing, sides, ladder, bench } from '../craft'
import { half, PI, type XZ } from '../math'
import type { City } from '../city'
import { gold, foil, jade, lacquer, blue, deep, veneer } from './eastTrim'
import { warning } from './eastWorks'
import { dressedStep, newel, railPanel } from './eastMasonry'

const step=0x8795a0, stringer=0x262f3b, paint=0xffbc25

// Each short section has an analytic cap and a bottom just below its own
// treads. This leaves real headroom in the arcade below the folding staircase.
export function flight(f:Build,w:number,len:number,rise:number,steps:number,stone=false){
  const d=f.detail(1),n=f.detail(2),dy=rise/steps,dz=len/steps
  for(let i=0;i<steps;i++){
    const z=len/2-(i+.5)*dz,y=dy*(i+1)
    f.box(0,stone?-.044:y-.28,z,w,stone?y+.044:.28,dz+.005,stone?0x8a91a3:step,stone?K.tile:K.plain)
    if(stone)dressedStep(f,w,y,z,dy,dz,i)
    else d.box(0,y-.075,z+dz*.5,w+.012,.07,.052,i%5===0?paint:0xd8dfe2,K.plain)
    if(!stone)n.box(0,y-.134,z+dz*.5,w-.052,.043,.047,blue)
  }
  const sections=stone?1:Math.round(steps/3)
  const cap=(x:number,z:number)=>f.y+rise*Math.max(0,Math.min(1,.5-f.local(x,z)[1]/len))
  for(let i=0;i<sections;i++){
    const z=len*(.5-(i+.5)/sections),y=rise*i/sections
    const slab=f.collider(0,y-.334,z,w,rise/sections+.334,len/sections+.003,'stairs',stone?'stone':'metal')
    slab.cap=cap
    for(const s of sides){
      const guard=f.collider(s*(w*.5-.048),y-.234,z,.135,rise/sections+1.19,len/sections+.009,'rail','metal')
      guard.camera=false
      guard.cap=(x,z)=>cap(x,z)+.98
    }
  }
  for(const s of sides){
    const x=s*(w/2-.048)
    f.beam([x,.043,len/2],[x,rise+.043,-len/2],stone?.34:.186,stone?.376:.365,stone?0xb8bcca:stringer)
    f.beam([x,.959,len/2],[x,rise+.959,-len/2],.115,.103,stone?gold:paint,K.gold)
    d.beam([x,.508,len/2],[x,rise+.508,-len/2],.078,.066,stone?lacquer:stringer)
    for(let j=0;j<=6;j++){
      const y=rise*j/6,z=len*(.5-j/6),r=stone?.247:.105
      f.box(x,y-.092,z,r,1.069,r,stone?0x69758c:stringer)
      if(stone){
        newel(f.at(x,y,z),j===0||j===6)
        if(j<6)railPanel(f,x,y,z,rise/6,len/6)
      }else d.box(x,y+.92,z,r*1.42,.133,r*1.42,paint,K.gold)
    }
    if(!stone){
      for(const y of [-.127,.178])d.beam([x,y,len/2],[x,rise+y,-len/2],.208,.069,paint)
    }
  }
}

// Compass points in the direction of descent, expressed in the deck frame.
export function chevron(f:Build){
  f.flat(0,.008,0,1.19,1.15,jade)
  for(const s of sides){
    f.quad([0,.021,.417],[s*.43,.021,-.06],[s*.43,.021,-.354],[0,.021,.063],paint)
  }
}

function landing(g:Build,x:number,z:number,y:number,w:number,d:number){
  const f=g.at(x,y,z)
  f.block(0,-.323,0,w,.323,d,step,K.tileDark,'platform','metal')
  for(const s of sides){
    f.box(0,-.414,s*(d/2-.061),w,.238,.19,stringer)
    f.box(s*(w/2-.061),-.414,0,.19,.238,d,stringer)
    f.detail(1).box(0,-.174,s*(d/2-.021),w,.093,.118,paint)
  }
  return f
}

export function towerEscape(city:City,g:Build){
  // Gallery → suspended bridge → terrace. The two stair axes meet level decks.
  const high=landing(g,15.85,3.6,21.6,2.7,3.3)
  for(const s of sides){
    railing(high,[-1.35,s*1.57],[1.35,s*1.57],0,'gold')
    g.beam([14.01,18.4,3.6+s*1.34],[17.19,21.29,3.6+s*1.34],.28,.33,blue)
    g.beam([19,18.4,3.6+s*1.34],[24.68,17.192,3.6+s*1.34],.195,.231,blue)
    g.beam([17.17,20.65,3.6+s*1.34],[28.05,15.26,3.6+s*1.34],.36,.425,blue)
    g.beam([17.17,20.83,3.6+s*1.34],[28.05,15.44,3.6+s*1.34],.374,.084,gold,K.gold)
    for(const x of [18.2,26.28]){
      const z=3.6+s*1.34,h=20.65-(x-17.17)*.5
      g.block(x,0,z,.41,h,.397,blue,K.plain,'wall','metal')
      g.box(x,.22,z,.76,.44,.72,0x8992a4)
      g.box(x,.67,z,.5,.139,.48,gold,K.gold)
    }
  }
  flight(g.at(22.6,16.2,3.6,half),3.3,10.8,5.4,30)
  chevron(high.at(0,0,0,half))

  const roof=g.at(0,16.2,0)
  const rim=(a:XZ,b:XZ)=>railing(roof,a,b,0,'dark')
  rim([28.15,1.14],[42.86,1.14])
  rim([42.86,1.14],[42.86,12.15])
  rim([42.86,15.32],[42.86,17.86])
  rim([42.86,17.86],[31.91,17.86])
  rim([28.15,17.86],[28.74,17.86])
  rim([28.15,17.86],[28.15,5.21])
  rim([28.15,1.14],[28.15,1.95])
  for(const z of [5.72,12.27,16.78])chevron(roof.at(30.3,.036,z))
  bench(city,roof,35,9.92,-half,2.65)
  for(const x of [32.7,36.7,40.7])chevron(roof.at(x,.036,13.737,half))
  // Use the staggered back-and-forth walkways as cross braces for the frame.
  const top=landing(g,30.3,19.5,16.2,3.2,3)
  const middle=landing(g,31.95,33.4,10.8,6.5,3.2)
  const low=landing(g,35.25,19.5,5.4,6.5,3)
  for(const s of sides){
    railing(top,[s*1.55,-1.5],[s*1.55,1.5],0,'dark')
    railing(middle,[s*3.2,-1.57],[s*3.2,1.57],0,'dark')
    railing(low,[s*3.2,-1.46],[s*3.2,1.46],0,'dark')
  }
  railing(middle,[-3.2,1.55],[-2.54,1.55],0,'dark')
  railing(middle,[-.84,1.55],[3.2,1.55],0,'dark')
  railing(low,[-3.2,-1.36],[3.2,-1.36],0,'dark')
  flight(g.at(30.3,10.8,26.4),3.2,10.8,5.4,30)
  flight(g.at(33.6,5.4,26.4,PI),3.2,10.8,5.4,30)
  flight(g.at(36.9,0,26.4),3.2,10.8,5.4,30)
  for(const [x,y,z]of [[30.3,16.2,19.5],[31.94,10.8,33.38],[35.25,5.4,19.5]])
    chevron(g.at(x,y,z,x===30.3?0:half))
  ladder(city,g,30.3,10.8,35,0,10.99,false)
  for(const [x,z,h]of [[28.86,34.8,10.8],[35.06,34.8,10.8],[28.86,31.91,10.8],
    [35.06,31.91,10.8],[28.86,20.82,16.2],[31.74,20.82,16.2],[38.26,20.82,5.4]]){
    g.block(x,0,z,.197,h-.255,.216,stringer,K.plain,'wall','metal')
    g.box(x,.054,z,.44,.213,.485,0x949fab)
    for(const y of [.34,.56,.78])g.detail(1).box(x,y,z,.216,.119,.237,gold,K.gold)
    g.detail(1).beam([x,h-1.86,z],[x,h-.374,z-1.532],.19,.19,stringer)
  }
  const front=g.at(33.28,9.87,35.03)
  front.box(0,0,0,3.04,.87,.17,deep)
  veneer(front,0,.077,.09,2.94,.708,jade)
  front.sign(0,.11,.114,2.85,.658,'观景层  ↑',0xf6f0de,jade,'plate')
  warning(front,0,.874,.116,3.085,.187,10)
  for(const y of [4.93,10.34,15.85]){
    const f=y>14?top:y>8?middle:low
    f.box(0,-.39,0,2.05,.084,.16,0xffedcc,K.lamp)
    city.lamp(f,0,-.581,0,.8)
  }
  city.mark('星桥外梯',g.p(36.9,0,32.62),'步道')
}
