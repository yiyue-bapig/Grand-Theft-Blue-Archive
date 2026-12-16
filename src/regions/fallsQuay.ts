import {Build,K} from '../geometry'
import {City} from '../city'
import {C,bench,ladder,lamp,lantern,sides} from '../craft'
import {bankRails,mainland} from '../ground'
import {WATER} from '../render'
import {type Pt,PI,half,TAU,random,cos,sin,blend,corners,chaikin} from '../math'
import {tree,grass,shrub,bamboo,lilies} from '../flora'
import {crag,chip as rock} from './fallsGeology'
import {waterwheel} from './fallsWheel'
import {archFinish,moonFinish,tabletFinish} from './fallsMasonry'

const dark=0x2c4650, brass=0xd6a465

function arch(g:Build){
  const f=g.at(115,0,-64)
  // Voussoirs cross the fascia and wrap around the soffit. All five ribs
  // keep the swimming channel clear down its full length.
  for(const v of [-7.6,-3.72,0,3.72,7.6]){
    const a=f.at(0,0,v,v<0?PI:0)
    const face=Math.abs(v)>7
    const n=22
    for(let i=0;i<n;i++){
      const t0=(i/n)*2-1,t1=((i+1)/n)*2-1
      const y=(t:number)=>-.911-1.44*t*t
      const p=(t:number,z:number,off=0):Pt=>[6.03*t,y(t)+off,z]
      const shade=i%2?0xd9d9d5:0xeae6d8
      for(const z of [-.21,.21]){
        a.quad(p(t0,z),p(t1,z),[6.03*t1,-.27,z],[6.03*t0,-.27,z],shade,K.stone)
      }
      a.quad(p(t0,-.21),p(t1,-.21),p(t1,.21),p(t0,.21),0xbfc8cd,K.stone)
      if(!face)continue
      const b=a.detail(1)
      b.beam(p(t0,.227,.03),p(t1,.227,.03),.18,.12,0xf6f4e9)
      b.beam(p(t0,.219,.39),p(t1,.219,.39),.12,.073,0x8998a7)
      b.beam(p(t0,.239,.47),p(t1,.239,.47),.11,.067,0xf3f4e9)
      b.beam(p(t0,.221,.06),p(t0,.221,.34),.021,.021,0xa8b1b8)
    }
    for(const side of sides){
      a.block(side*5.89,-5.3,0,.39,4.98,.63,0xa5b0ba,K.brick,'wall')
      a.box(side*5.89,-2.5,0,.52,.13,.83,C.stone,K.stone)
      if(face){
        a.box(side*5.89,-2.77,0,.57,.19,.96,C.shade,K.stone)
        a.box(side*5.89,-.336,0,.65,.17,.96,C.marble)
      }
    }
    if(face){
      a.box(0,-.117,0,12.19,.128,.453,0xcfd7d7,K.stone)
      a.box(0,-.28,.221,12.52,.23,.27,C.marble)
      a.box(0,-.68,.29,.63,.56,.31,0xf1efe3,K.stone)
      a.tube([0,-.409,.442],[0,-.409,.489],.234,.214,brass,8,K.gold)
      a.detail(1).sign(0,-.59,.492,.36,.36,'泉',dark,0xe8c17c,'round')
    }
  }
  for(const x of [-3.44,-1.14,1.14,3.44])f.box(x,-.865,0,.39,.218,15.2,0x737f93,K.stone)
  archFinish(f)
}

function gauge(g:Build,x:number,z:number){
  const a=g.at(x,WATER,z,half)
  a.box(0,-1.3,0,.312,4.55,.155,0x454e58)
  a.box(0,-.91,.08,.266,4.08,.035,C.marble)
  const d=a.detail(2)
  for(let i=-9;i<=31;i++){
    const y=i/10
    const mark=i%5===0
    const c=Math.floor(i/5)%2===0?0xd33f33:0x31495e
    d.box(-.08,y,.114,mark?.075:.129,.027,.023,c)
    if(mark)d.box(-.058,y-.022,.113,.11,.055,.017,c)
    if(i%10===0&&i>=0){
      const digit=[[0,1,2,3,4,5],[1,2],[0,1,6,4,3],[0,1,6,2,3]][i/10]
      const pattern=[[0,.072,1],[.036,.036,0],[.036,-.036,0],[0,-.072,1],[-.036,-.036,0],[-.036,.036,0],[0,0,1]]
      for(const k of digit){
        const [x,y0,flat]=pattern[k]
        d.box(.068+x,y+y0-(flat?.008:.036),.117,flat?.086:.014,flat?.016:.074,.017,0x2a3645)
      }
    }
  }
  for(const y of [-.75,.67,1.6,2.65]){
    a.box(0,y,-.093,.476,.105,.129,0x48515a)
    for(const k of sides)d.tube([k*.179,y+.053,-.043],[k*.179,y+.053,.04],.031,.027,0xd7aa66,6,K.gold)
  }
}

// Freestanding garden wall. The circular opening is real, including its
// inner stone lining and a passable cut at paving level.
function moon(city:City,f:Build){
  const radius=2.22,mid=1.73
  const h=4.55
  const point=(i:number,r:number,z:number):Pt=>[r*cos(i*TAU/56),mid+r*sin(i*TAU/56),z]
  for(let i=0;i<56;i++){
    const p=point(i,radius,.24),q=point(i+1,radius,.24)
    if(p[1]<0&&q[1]<0)continue
    const up=i<28
    for(const z of [-.24,.24]){
      const a=point(i,radius,z),b=point(i+1,radius,z)
      f.quad(a,b,[b[0],up?h:0,z],[a[0],up?h:0,z],0xf9f5e6,K.plaster)
      for(const [dr,w,c] of [[0,.19,0x4a586a],[.158,.073,0x7f8c91],[.232,.037,brass]]){
        const off=z*1.16+dr*z*.4
        f.beam(point(i,radius+dr,off),point(i+1,radius+dr,off),w,.17,c,K.stone)
      }
    }
    f.quad(p,q,point(i+1,radius,-.24),point(i,radius,-.24),i%2?0x84939f:0x909ba5,K.stone)
  }
  for(const s of sides){
    f.box(3.17*s,0,0,1.91,h,.48,0xf9f5e6,K.plaster)
    f.collider(3.03*s,0,0,2.24,h,.51,'wall')
    f.box(3.08*s,.006,0,2.16,.344,.66,0x7f8b95,K.stone)
    f.box(3.08*s,.34,0,2.18,.073,.72,0xbec5c2)
    f.box(4.01*s,0,0,.39,4.74,.688,0xe8e1cf,K.plaster)
    f.box(4.01*s,.02,0,.46,.61,.73,0x818e9a,K.stone)
    for(const side of sides){
      const frame=f.at(3.27*s,2.38,.283*side,side===1?0:PI)
      frame.box(0,-.713,0,.79,1.42,.09,dark)
      for(const edge of sides){
        frame.box(edge*.401,-.765,.044,.082,1.54,.095,0x8b4437,K.wood)
        frame.box(0,edge*.73-.05,.044,.93,.1,.102,0x8b4437,K.wood)
      }
      const fine=frame.detail(1)
      for(const dir of sides)for(const z of sides){
        fine.beam([0,.37*z,.07],[.302*dir,0,.07],.05,.048,0xe9b362,K.gold)
        fine.beam([.14*dir,.69*z,.07],[.32*dir,.46*z,.07],.04,.046,0xe9b362,K.gold)
      }
      fine.box(0,-.085,.087,.16,.17,.055,C.gold,K.gold)
    }
    const e=f.at(0,0,0,s<0?PI:0)
    e.box(0,3.99,.336,1.56,.56,.153,0x5e392a,K.wood)
    e.sign(0,4.013,.423,1.49,.513,'听　瀑',0xf6d58b,0x205052)
    for(const x of [-3.85,3.85])lantern(city,e,x,4.38,.625,.232,0xf15636)
  }
  f.collider(0,3.33,0,4.12,1.35,.55,'wall')
  f.box(0,h-.08,0,8.64,.19,.97,C.brown,K.wood)
  f.box(0,h+.08,0,8.83,.178,1.26,C.slate)
  f.box(0,h+.321,0,8.94,.143,.27,0x576979)
  for(const side of sides){
    const q=f.at(0,h,0,side===1?0:PI)
    q.quad([-4.42,.205,.65],[4.42,.205,.65],[4.42,.4,0],[-4.42,.4,0],0x364655,K.roof,[[0,0],[39,0],[39,1],[0,1]])
    const d=q.detail(1)
    for(let j=0;j<40;j++){
      const x=-4.31+j*.221
      d.tube([x,.416,.012],[x,.22,.686],.063,.074,0x56627a,7,K.roofLine)
      d.tube([x,.22,.686],[x,.213,.721],.074,.076,0x708599,8)
    }
    f.beam([side*4.07,h+.34,0],[side*4.69,h+.64,0],.26,.18,C.slate)
  }
  moonFinish(f)
}

function island(g:Build,x:number,z:number,w:number,d:number,angle:number,color:number){
  const f=g.at(x,0,z,angle)
  const poly=chaikin(corners(w,d,Math.min(w,d)*.23),2,true)
  f.slab(poly,-.1,.201,0xb4b8b3,K.stone,'stone','ground',0x919da1,K.stone)
  f.slab(poly.map(([x,z])=>[x*.92,z*.93]),.196,.235,color,K.lawn)
  grass(f,0,.219,0,w*.77,d*.73,Math.floor(w*d*2.9))
  const rng=random(Math.round(31*x+1147*z))
  for(let i=0;i<11;i++){
    const a=TAU*rng(),r=.18+rng()*.46
    const u=w*.341*cos(a),v=d*.377*sin(a)
    if(i%3!==0)shrub(f,u,.213,v,r,.32+.52*rng(),blend(0x3b7b54,0x9abb57,rng()))
    else rock(f,u,.17,v,r,r*.86,r*.79,0x7d8188,r>.59)
  }
  return f.at(0,.23,0)
}

function shrineStone(g:Build){
  g.slab(corners(2.2,1.37,.28),0,.253,0x9ca6a0,K.stone,'stone')
  g.slab(corners(2.04,1.29,.266),.246,.35,0xced4ce,K.stone)
  g.slab(corners(1.58,1.05,.21),.34,3.98,0x466269,K.stone,'stone')
  g.box(0,4,.01,1.78,.137,1.16,0x8c9894,K.stone)
  g.box(0,4.136,.01,1.64,.106,1.08,0x64716e,K.stone)
  for(const s of sides){
    const f=g.at(0,0,0,s>0?0:PI)
    f.sign(0,.752,.531,.765,2.93,'飞瀑水巷',0xffde94,0x39595d,'vertical')
    f.sign(.407,.514,.537,.156,.153,'泉',0xfdf2d6,0xc44737,'round')
    for(const j of sides)f.box(.479*j,.521,.534,.019,3.289,.021,0xd8ad67,K.gold)
  }
  tabletFinish(g)
}

function shore(city:City,g:Build){
  const lane=g.at(102,.026,-94)
  lane.flat(0,0,0,6.81,46,0xe7e2d9,K.paving)
  for(const s of sides){
    lane.flat(s*3.25,.006,0,.226,46,0x809597,K.tile)
    lane.flat(s*3.045,.011,0,.046,46,0xc6a26b)
    lane.flat(s*2.96,.009,0,.051,46,0x819396)
  }
  bankRails(g,mainland,0,'marble',[
    [9,-116.17,-112.41],[9,-110.3,-102.25],[9,-95.75,-82.44],[9,-80.41],[10,undefined,-71.89]
  ])
  ladder(city,g,106,0,-111.42,half)
  ladder(city,g,106,0,-81.43,half)
  gauge(g,106.28,-95.42)
  gauge(g,106.31,-102.88)
  waterwheel(city)
  for(const z of [-78.94,-94.44,-103.24,-114.63])lamp(city,g,105.03,z,'classic',3.28)
  for(const z of [-85.37,-107.14])bench(city,g,99.35,z,half,2.6)
  for(const z of [-112.41,-104.7,-90.41,-82.37]){
    for(let j=0;j<6;j++){
      const h=WATER+.2+.28*Math.sin(j*1.93+z)
      rock(g,106.32+.191*sin(j*1.7),WATER-.57,z+.57*j,.42,h-WATER+.61,.51,0x576a71,true)
    }
  }
  lilies(g,107.71,-88.5,1.34,7)
  lilies(g,108.7,-109.33,1.43,8)
  city.effect('fish',[110.9,WATER-.31,-90.68],3.5,6)
  city.walk([[101.42,-73.4],[101.45,-79.8],[101.66,-93],[101.5,-99.86],[101.42,-108],[101.74,-116.16]],2)
}

export function waterLane(city:City){
  const g=city.g
  arch(g)
  shore(city,g)
  const court=g.at(94.61,0,-112)
  moon(city,court)
  court.flat(0,.03,1.8,3.26,22.46,0xbbc1bb,K.paving)
  for(const s of sides)court.flat(s*1.576,.04,1.8,.112,22.46,0x799195,K.tile)
  for(const s of sides){
    const pocket=island(g,94.61+s*2.994,-106.8,2.43,6.46,0,0x91ab65)
    if(s===1)bamboo(pocket,.41,0,-.65,5.74,4)
    else tree(pocket,0,0,-.91,6.89,'pine')
    rock(pocket,0,0,.96,.72,1.22,.59,0x70838a,true)
    lamp(city,pocket,0,2.14,'stone')
  }
  const south=island(g,94.38,-89.04,7.29,9.93,.124,0x84af5d)
  shrineStone(south.at(.39,0,2.14,.57))
  tree(south,-1.63,0,-.61,8.24,'pine')
  rock(south,1.22,0,-1.7,1.44,1.75,1.17,0x738783,true)
  shrub(south,1.87,0,.11,1.04,.75,0x568559)
  lamp(city,south,-1.66,3.04,'stone')
  const west=island(g,93.54,-75.12,7.71,4.78,-.032,0x96b686)
  tree(west,.9,0,0,6.36,'pine')
  rock(west,-1.61,0,0,.96,1.33,.72,0x728286,true)
  bench(city,g,93.25,-78.42,PI,2.39)
  lamp(city,g,98.05,-74.08,'paper',3.38)
  const upper=island(g,94.6,-129.89,6.12,7.9,.18,0x75a564)
  tree(upper,-.82,0,-1,7.87,'pine')
  rock(upper,1.13,0,.28,1.01,1.6,.84,0x8d9899,true)
  lamp(city,upper,-1.37,1.69,'stone')
  const north=island(g,95.09,-144.1,6.69,10.21,.094,0x91b761)
  bamboo(north,-1.49,0,.33,7.33,7)
  tree(north,1.36,0,-2.1,6.32,'pine')
  bench(city,g,94.44,-137.69,0,2.45)
  for(const [x,z,rx,rz,h,pine] of [[95,-157.62,5.1,4.16,5.6,6],[89.42,-163.6,3.46,3.11,4.78,1],
    [101.2,-153.91,3.3,3.9,7.8,5.8],[100.09,-160.91,3.74,4.11,4.9,1],[86.98,-158.03,2.38,2.7,2.7,4.4]]){
    crag(g,x,z,rx,rz,h,-5.8,pine)
  }
  for(const [x,z] of [[91.81,-151.61],[99.6,-144.94],[99.7,-129.18],[98.03,-115.23],[90.23,-92.42]])lamp(city,g,x,z,'stone')
  city.walk([[89.43,-81],[89.69,-98],[94.61,-98.81],[94.61,-122],[89.4,-123.3],[89.4,-136]],2)
  city.walk([[89.67,-97],[93.32,-96.4],[97.7,-96.5],[101.02,-96.5]],1)
  city.item('basket',[98.39,0,-102.72])
  city.item('box',[98.18,0,-103.52])
  city.effect('leaves',[94,3.1,-130],3.5,12)
  city.effect('firefly',[97,.96,-85],3.34,11)
}
