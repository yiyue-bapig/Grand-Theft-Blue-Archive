import {City} from '../city'
import {Build,K} from '../geometry'
import {bench,ladder,lamp,lantern,railing,sides} from '../craft'
import {type Pt,type XZ,half,cos,tint} from '../math'
import {flowingWater,ledge} from './fallsWater'
import {mountain} from './fallsStone'
import {waterLane} from './fallsQuay'
import {hydrology,servicePier,sensors} from './fallsStation'
import {stairShoe,wetDeck} from './fallsMasonry'

const base=.10,top=ledge+.10
const oak=0xb87949, dark=0x63392c, mineral=0x75818a, brass=0xd69e51
function deck(g:Build,x:number,z:number,y:number,w:number,d:number,stone=false){
  const f=g.at(x,y,z),s=f.detail(1)
  wetDeck(f,w,d,stone)
  const depth=stone?y+5.3:.39
  f.block(0,-depth,0,w,depth,d,stone?mineral:dark,stone?K.stone:K.wood,'ground',stone?'stone':'wood')
  if(stone){
    f.box(0,-.33,0,w+.03,.337,d+.03,0xcecfcb,K.paving)
    s.box(0,-.58,0,w+.08,.13,d+.08,0x9ca3a3,K.stone)
  }else{
    const n=Math.ceil(w/.38),step=w/n
    for(let i=0;i<n;i++){
      const x=(i+.5)*step-.5*w
      f.box(x,-.035,0,step-.011,.062,d+.04,tint(oak,.93+.073*cos(x*36)),K.wood)
      for(const b of sides)s.post(x,.027,b*(d*.5-.19),.018,.008,0x55382d,5)
    }
    for(const k of sides){
      const z=k*(d*.5-.2)
      f.box(0,-.58,z,w,.25,.27,dark,K.wood)
      if(y>5&&d>3.6){
        if(k>0)for(const side of sides){
          const x=side*1.59
          f.beam([x,-3.1,-d*.5],[x,-.46,z],.34,.36,dark,K.wood)
          f.beam([x,-1.09,-d*.5],[x,-.47,z*.4],.19,.22,oak,K.wood)
          s.box(x,-.81,z,.42,.16,.373,brass,K.gold)
        }
        continue
      }
      const posts=Math.ceil(w/5.85)
      for(let j=0;j<=posts;j++){
        const x=(j/posts-.5)*(w-.5)
        f.post(x,-5.7-y,z,.175,5.4+y,dark,8,K.wood)
        f.disc(x,-5.69-y,z,.173,5.39+y)
        s.post(x,-.87,z,.183,.149,0x423537,8)
        s.post(x,-.749,z,.182,.043,brass,8,K.gold)
        if(j<posts)s.beam([x,-1.79,z],[x+1.21,-.51,z],.19,.21,0x774333,K.wood)
        if(j>0)s.beam([x,-1.79,z],[x-1.21,-.51,z],.19,.21,0x774333,K.wood)
      }
    }
  }
}
function steps(g:Build,x:number,z:number,y:number,run:number,h:number,yaw=0){
  const f=g.at(x,y,z,yaw),fine=f.detail(2),d=f.detail(1)
  const w=3.2
  const floor=f.incline(0,0,0,w,h,run,0xc7c9c7,K.stone,'stone',Math.ceil(h/.17))
  f.block(0,-y-5.2,0,w-.1,y+5.19,run,0x84929a,K.stone,'wall')
  const n=Math.round(run/2.22)
  for(const s of sides){
    const u=s*(w*.5-.085),at=(t:number,off:number):Pt=>[u,t*h+off,run*(.5-t)]
    if(yaw===0){
      // Graded mossy verges close the seams between the cliff and each stair.
      // Anyone jumping over the rail can follow the same grade back down.
      const shoulder=f.at(s*(w*.5+1.58),-.088,0)
      const verge=shoulder.incline(0,0,0,3.17,h,run,0x7e9976,K.lawn,'grass')
      verge.feature='ground'
      verge.name='松石护坡'
      shoulder.block(0,-5.4-y,0,3.16,5.39+y,run,0x657784,K.stone,'ground')
      for(let i=0;i<14;i++){
        const t=(i+.5)/14
        d.oval(s*(1.99+.19*cos(1.94*i)),t*h-.093,run*(.5-t),.285,.15+.075*cos(i),.473,
          tint(0x58925a,1+.16*cos(i*3)),K.hedge,7,4,.16)
      }
    }
    f.beam(at(0,.061),at(1,.061),.224,.26,0x7d8c93,K.stone)
    f.beam(at(0,.92),at(1,.92),.138,.14,oak,K.wood)
    d.beam(at(0,.53),at(1,.53),.069,.076,dark,K.wood)
    const b=f.collider(u,0,0,.152,h+.96,run,'rail','wood')
    b.camera=false
    b.cap=(x,z)=>floor.height(x,z)+.95
    for(let i=0;i<=n;i++){
      const [xx,yy,zz]=at(i/n,0)
      f.box(xx,yy,zz,.155,1,.155,dark,K.wood)
      d.box(xx,yy+.97,zz,.2,.077,.2,brass,K.gold)
      fine.box(xx,yy+.18,zz,.17,.12,.17,0xab7552,K.wood)
      fine.box(xx,yy+.318,zz,.159,.035,.159,brass,K.gold)
      stairShoe(f.at(xx,yy,zz),s)
    }
  }
}
function paths(city:City,g:Build){
  const low=g.at(0,base,0),high=g.at(0,top,0)
  deck(g,-3.4,-6.5,base,54,3)
  for(const [a,b] of [[-30,-23.1],[-21.15,-5.2],[-3.21,15.4],[17.52,23.5]]){
    railing(low,[a,-5.12],[b,-5.12],0,'wood')
  }
  for(const [a,b] of [[-30,-25.8],[-22.22,20.2]])railing(low,[a,-7.88],[b,-7.88],0,'wood')
  for(const x of [-22.1,-4.2,16.42])ladder(city,low,x,0,-5)
  for(const x of [-27.8,-18,-12,-7,0,7,12,19,23.2]){
    lamp(city,low,x,-7.76,'stone')
    if(Math.abs(x)<10){
      low.rod([x,3.79,-5.65],[x,5.9,-5.65],.041,0x332831,K.wood)
      lantern(city,low,x,3.79,-5.65,.32,0xff6a31)
    }
  }
  steps(g,-24,-13.8,base,11.6,5.8)
  deck(g,-24,-21.3,5.9,3.2,3.4,true)
  steps(g,-24,-28.5,5.9,11,5.5)
  deck(g,-24,-35.7,11.4,3.2,3.4,true)
  steps(g,-18.4,-35.7,11.4,8,top-11.4,-half)
  steps(g,22,-13.8,base,11.6,6.15)
  deck(g,22,-21.3,6.25,3.2,3.4,true)
  steps(g,22,-28.5,6.25,11,6.15)
  deck(g,22,-35.7,12.4,3.2,3.4,true)
  steps(g,17.7,-35.7,12.4,5.4,top-12.4,half)
  for(const [x,y,h] of [[-24,5.9,11.4],[22,6.25,12.4]]){
    const sign=Math.sign(x)
    g.block(x,-5.6,-21.3,9.51,y+5.49,3.4,0x76907c,K.lawn,'ground','grass')
    g.block(x,-5.6,-35.7,9.51,h+5.49,3.4,0x76907c,K.lawn,'ground','grass')
    railing(g,[x+sign*1.51,-19.6],[x+sign*1.51,-23],y,'wood')
    if(sign>0)railing(g,[x+sign*1.51,-37.22],[x+sign*1.51,-34],h,'wood')
    railing(g,[x+sign*1.51,-37.22],[x-sign*1.51,-37.22],h,'wood')
    lamp(city,g.at(0,y,0),x-sign*1.25,-21.32,'stone')
    lamp(city,g.at(0,h,0),x+sign*1.19,-36.98,'stone')
  }
  // High traverse under the second cascade, with a balcony on either end.
  deck(g,-12.55,-23.7,top,3.7,27.4,true)
  deck(g,13.2,-23.7,top,3.6,27.4,true)
  deck(g,.35,-21.53,top,22.1,3.06)
  railing(high,[-10.61,-20.11],[11.3,-20.11],0,'wood')
  railing(high,[-10.61,-22.91],[11.3,-22.91],0,'wood')
  // On the cliff edge a low-angle orbit can pass through a rail from
  // outside the deck. Give the viewing rail its full camera clearance.
  const viewRail=(a:XZ,b:XZ)=>{
    railing(high,a,b,0,'red',true)
    const [segment,length]=high.span(a,b)
    segment.collider(0,0,0,length,1.033,.174,'rail','wood')
  }
  for(const [x,s] of [[-12.55,-1],[13.2,1]]){
    railing(high,[x+1.63*s,-33.91],[x+1.63*s,-11],0,'wood')
    railing(high,[x-1.63*s,-37.22],[x+1.63*s,-37.22],0,'wood')
    railing(high,[x-1.63*s,-37.22],[x-1.63*s,-23.2],0,'wood')
    railing(high,[x-1.63*s,-19.79],[x-1.63*s,-11],0,'wood')
    deck(g,x,-8,top,6.2,4)
    for(const k of sides){
      if(s<0||k<0)viewRail([x+k*2.96,-9.86],[x+k*2.96,-6.14])
      viewRail([x+k*2.96,-9.86],[x+k*1.76,-9.86])
    }
    viewRail([x-2.96,-6.14],[x+2.96,-6.14])
    lamp(city,high,x+2.54*s,-6.57,'stone')
    lamp(city,high,x+1.25*s,-31.41,'stone')
    if(s<0)bench(city,high,x+s*2.39,-8.33,-s*half,2.1)
    else bench(city,high,x+2.21,-9.44,0,1.41,false)
  }
  for(const x of [-8.75,-3.5,3.5,8.75])lamp(city,high,x,-22.73,'stone')
  sensors(city,low.at(0,0,-7.79),33.74)
  sensors(city,high.at(0,0,-22.8),18.1)
  city.mark('水帘小径',low.p(0,0,-6.5))
  city.mark('听泉望台',high.p(-12.51,0,-8.1))
  city.walk([low.xz(-20,-6.41),low.xz(11,-6.41),low.xz(18,-6.52)],2,false,base)
  city.walk([high.xz(-9,-21.5),high.xz(9.5,-21.5)],1,false,top)
}
export function populate(city:City){
  const g=city.g.at(132,0,-110,-.075)
  mountain(g)
  paths(city,g)
  hydrology(city,g,top)
  servicePier(city,g)
  flowingWater(city,g)
  waterLane(city)
  city.spot(4,[102.6,0,-87.25],2.47)
  city.frame('三叠飞瀑',[108,36,-71],[134,12.5,-128],50)
  city.frame('听泉望台',[120,16.93,-116.92],[134,17.89,-129],55)
}
