import type { Build } from '../geometry'
import { shrub, tree } from '../flora'
import { PI, TAU, cos, sin, sat, blend, random, tint } from '../math'
import { fern, frond } from './parksLeaves'
import { grainPoint, stratum } from './parksStone'
import { shaleBank } from './westTeaTrail'

type Ground=(x:number,z:number)=>number

// On the bank facing the market, the bands follow the actual incline. Only a
// shallow skin projects above the walkable triangles, with the outer ring
// buried in the grass. The same floor function anchors every spray and twig.
export function marketSlope(g:Build,floor:Ground){
  const rand=random(77231)
  function outcrop(x:number,z:number,rx:number,rz:number,skew:number){
    const cols=Math.ceil(5.4*rz)+3,phase=TAU*rand()
    const rock=blend(0x75948b,0xb3ac8d,rand())
    const grid:ReturnType<typeof grainPoint>[][]=[]
    for(let i=0;i<=cols;i++){
      const t=i/cols*2-1
      const crest=.82+.106*cos(6*t+phase)+.082*sin(t*11+phase)+.079*rand()
      const width=crest*(1-.23*t*t-.46*t**6)
      const turn=.153*sin(3*t+phase)+.117*sin(6*t+.62)+.08*(rand()-.5)
      const shift=rx*turn
      const fault=.353*sin(7*t+phase)+.41*sin(4.9*t)+.31*(rand()-.5)
      const split=.167*sin(3.78*t+phase)+.072*sin(9*t+phase)
      const face=tint(rock,1.041+.173*fault)
      const moss=blend(face,0x719342,.68+.29*turn)
      const slab:ReturnType<typeof grainPoint>[]=[]
      const plane=(row:number,lift:number,c:number)=>{
        const v=t*rz+.083*(rand()-.5)+row*.096*cos(6*t+phase)
        const u=x+skew*v+shift-rx*width*row
        const lip=lift<0?lift:lift*(.91+.175*rand()+.207*fault)
        const protrusion=i===0||i===cols?-.175:lip
        slab.push(grainPoint([u,floor(u,z+v)+protrusion,z+v],c))
      }
      plane(-1.1,-.148,0x4f6335)
      plane(-.891,.094,tint(moss,.81))
      plane(-.794,.16,tint(face,.926))
      plane(split-.229,.196,tint(face,.985))
      plane(split-.08,.115,tint(face,.814))
      plane(split,.046,tint(moss,.627))
      plane(split+.117,.202,tint(rock,1.061))
      plane(.463,.177,blend(tint(face,1.082),moss,sat(.44*fault)))
      plane(.72,.209,blend(face,moss,sat(.64+fault)))
      plane(.84,.16,tint(moss,1.21))
      plane(1.04,-.139,tint(moss,.85))
      grid.push(slab)
    }
    stratum(g,grid,.427,false)
    // The trailing foliage emerges at the uphill margin, then drapes in
    // the fall direction rather than hanging vertically through the rock.
    for(let j=0;j<rz*1.55;j++){
      const d=(rand()-.5)*rz*1.64
      const xx=x+skew*d-rx*(.73+.35*rand()),zz=z+d
      const y=floor(xx,zz)
      if(y<.36)continue
      fern(g,xx,y-.074,zz,.62+.84*rand())
      const dir=.62+.24*(rand()-.5)
      for(let i=0;i<3;i++){
        const a=dir+.42*(i-1)
        const drop=y-floor(xx+cos(a),zz+sin(a))
        frond(g,[xx,y+.018,zz],a,-Math.atan(drop)+.122,.42*(rand()-.5),
          .614+.42*rand(),.89+rand()*1.61,'trail',blend(0x477647,0xa7be47,rand()))
      }
    }
  }
  // Each vein breaks into smaller tapered slabs as it approaches the water.
  for(const [x,z,w,l,a] of [
    [-164.7,-88.91,.69,2.1,-.34],[-166.56,-90.95,.879,1.76,-.55],
    [-162.07,-97.34,1.73,4.24,-.419],[-158.74,-100.32,1.36,2.82,-.915],
    [-159.43,-96.53,.867,1.65,-.43],[-157.32,-102.23,.769,1.64,-.692],
    [-155.83,-108.99,1.74,3.296,.001],[-154.44,-112.26,2.05,3.02,-.812],
    [-153.22,-107.29,.88,1.39,-.813],[-152.45,-115.79,1.19,2.3,-.304],
    [-150.21,-113.21,.967,1.79,-1.074],[-149.16,-115.61,1.28,2.13,-.489],
    [-147.13,-117.76,.93,1.71,-.372],[-145.79,-123.5,1.67,2.81,-.547],
    [-144.72,-126.91,.774,1.22,-.334]
  ])outcrop(x,z,w,l,a)

  // A second, thinner seam of weathered material traces the sharp drops
  // towards the outer road and the steep shoulders below the field.
  const weather=random(767138)
  for(const [x,z] of [
    [-138.46,-140.91],[-139.45,-133.4],[-173.02,-133.05],[-138.98,-156.49],[-166.35,-81.18],
    [-183.25,-115.62],[-130.24,-145.89],[-167.61,-134.92],[-183.62,-102.11],[-161.84,-136.4],
    [-167.9,-88.74],[-183.45,-81.31],[-184.82,-91.87],[-144.68,-154.01],[-177.79,-75.19],
    [-167.73,-75.9],[-178.86,-98.96],[-132.21,-154.5],[-179.63,-93.23],[-160.54,-90.42],
    [-148.6,-146],[-171.02,-84.05],[-181.46,-109.84],[-167.49,-129.41],[-132.34,-140.73]
  ]){
    shaleBank(g,floor,x,z,3.314+weather()*2.13,.754+weather()*.544,weather)
  }

  // Low wind-shaped pines with their root flares set into the sloping turf.
  // Leave the crest path, observation deck, road and swim ladder unobstructed.
  for(const [x,z,h]of [[-159.96,-102.45,5.94],[-151.51,-111.37,4.67]]){
    let low=floor(x,z)
    for(let j=0;j<12;j++){
      const a=TAU*j/12
      low=Math.min(low,floor(x+h*.134*cos(a),z+h*.134*sin(a)))
    }
    tree(g,x,low-.035,z,h,'pine',false)
  }
  for(const [x,z,w,r,n] of [
    [-165.86,-90.34,1.93,.953,3],[-163.52,-94.12,1.98,1.21,4],[-160.58,-100.94,2.036,1.12,5],
    [-157.63,-97.49,2.21,.92,3],[-157.94,-106.38,2.34,1.296,4],
    [-154.71,-104.14,1.74,.836,3],[-151.17,-109.75,2.54,1.287,5],
    [-153.34,-113.22,2.74,1.17,3],[-148.58,-117.29,2.38,.943,4],
    [-146.31,-124.35,2.57,1.39,4],[-148.63,-125.64,1.61,.929,3]
  ]){
    for(let j=0;j<n;j++){
      const dz=w*(j/(n-1)-.5)*1.59
      const u=x-.566*dz+1.03*(rand()-.5),v=z+dz
      const y=floor(u,v)
      // Keep the wild bank low where the clipped tea rows reach the rock.
      // Larger shrubs still soften the exposed stone down by the water.
      const shoulder=sat((y-1.52)/3.38)
      const size=r*(.73+.61*rand())*(1-.21*Math.abs(dz/w))*(1-.48*shoulder)
      if(y<.096)continue
      const c=blend(0x386c55,0xb9c14b,rand())
      shrub(g,u,y-.116,v,size,size*(.731+.45*rand()-.18*shoulder),c)
    }
    for(let j=0;j<12;j++){
      const a=j*PI*.764,d=w*(.54+.72*rand())
      const u=x+d*cos(a),v=z+d*sin(a),y=floor(u,v)
      if(y<.121)continue
      fern(g.detail(1),u,y-.059,v,.57+.67*rand())
    }
  }
}
