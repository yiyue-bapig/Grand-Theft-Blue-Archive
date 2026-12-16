import {type Build,K} from './geometry'
import {compact} from './build-mode'
import {half,TAU,cos,sin,type Pt} from './math'
import type {Model} from './automobile-models'
import {type Car,steel,chrome,ink,graphite,tyre,rubber,alloy,amber,navy,sides,disk,ring,lily} from './automobile-parts'

// The sliding hub and tyre share a spin axis along local X. The outside of
// the wheel is +X. The opposite pair uses a reflected copy of the mesh.
export function wheel(g:Build,c:Car,id?:Model){
  const d=g.at(0,0,0,half),r=c.R,b=c.tread*.5,n=32
  const trail=id==='rally'||id==='suv',wet=trail?0x3c4049:0x313541
  const profile=[
    [-1,.59,ink],[-1,.84,tyre],[-.89,.95,0x313643],[-.685,.991,wet],
    [-.411,1,tyre],[-.36,.977,ink],[-.293,1,wet],[.293,1,tyre],[.36,.977,ink],
    [.411,1,wet],[.685,.991,tyre],[.89,.95,0x303441],[1,.86,0x39394a],[1,.81,tyre],
    [1,.69,0x2c303a],[.98,.669,ink]
  ]
  for(let i=1;i<profile.length;i++){
    const [x,h]=profile[i-1],[xx,hh,col]=profile[i]
    if(xx===x)ring(d,0,0,xx*b,h*r,hh*r,col,K.rubber,n)
    else d.tube([0,0,x*b],[0,0,xx*b],r*h,r*hh,col,n,K.rubber,false)
  }
  disk(d,0,0,-b-.001,r*.602,0,ink,0,16)
  for(let i=0;i<n;i++)for(const s of sides){
    const a=TAU*i/n,offset=(s===1?.001:.051)
    const p=(u:number,v:number,t:number):Pt=>[r*t*cos(a+v+offset),r*t*sin(a+v+offset),u*s*b]
    const w=trail?.068:.018
    d.quad(p(.43,.007,1),p(.43,w+.007,1),p(.681,w+.051,.995),p(.681,.051,.995),trail?0x434650:ink,K.rubber)
    d.quad(p(.681,.051,.995),p(.681,w+.051,.995),p(.882,w+.089,.958),p(.882,.089,.958),trail?0x3c414a:ink,K.rubber)
  }
  disk(d,0,0,b-.042,r*.675,0,ink,0,24)
  ring(d,0,0,b+.0005,r*.802,r*.781,0x423f46,K.rubber,n,.001)
  ring(d,0,0,b+.0015,r*.781,r*.762,ink,K.rubber,n,-.001)
  // Raised shoulder indices and a brushed chamfer catch the light in profile.
  for(let i=0;i<24;i++){
    const a=TAU*i/24
    const at=(u:number,t:number):Pt=>[r*t*cos(a+u),r*t*sin(a+u),b+.0018]
    d.quad(at(-.08,.838),at(-.037,.857),at(.075,.857),at(.054,.838),i%6===0?0x686366:0x484b52,K.rubber)
    if(i%6<3)d.quad(at(-.073,.742),at(-.073,.726),at(.094,.726),at(.094,.742),0x5a5d62,K.rubber)
  }
  ring(d,0,0,b+.001,r*.675,r*.629,chrome,K.car,24,-.002)
  ring(d,0,0,b-.001,r*.629,r*.594,graphite,K.car,24,-.001)
  ring(d,0,0,b-.002,r*.594,r*.558,steel,K.car,24,-.023)
  if(c.mini){
    disk(d,0,0,b-.029,r*.484,0,alloy,K.car,16)
    // Eight swept aluminium aero vanes, with dark returns under the cut edge.
    for(let i=0;i<8;i++){
      const a=i*TAU/8
      const p=(rr:number,v:number,h:number):Pt=>[r*rr*cos(a+v),r*rr*sin(a+v),b+h]
      const u=p(.236,-.206,.011),v=p(.236,.383,.011),w=p(.602,.646,.001),t=p(.606,.117,.001)
      d.quad(u,v,w,t,i===2?alloy:chrome,K.car)
      d.quad(u,t,p(.595,.04,-.018),p(.235,-.257,-.015),graphite,K.car)
      d.quad(p(.267,.363,.012),p(.595,.63,.002),p(.603,.573,.003),p(.284,.31,.013),i===2?amber:steel,K.car)
      d.quad(p(.354,.056,.010),p(.356,.14,.010),p(.535,.364,.006),p(.535,.273,.006),i===2?amber:alloy)
    }
    disk(d,0,0,b+.012,r*.266,.013,graphite,K.car,16)
    for(let i=0;i<4;i++){
      const a=i*half+.39
      disk(d,r*.209*cos(a),r*.209*sin(a),b+.015,.008,0,chrome,K.car,6)
    }
    disk(d,0,0,b+.016,r*.157,.004,ink,0,12)
    lily(d,0,-.005,b+.018,r*.118,chrome,K.car)
  }else{
    rimDesign(d,c,id)
  }
}

// A stepped, hollow barrel behind curved spokes. The rotor shares the spin
// of the wheel, the caliper and the upright below have no spin component.
function rimDesign(d:Build,c:Car,id?:Model){
  const r=c.R,b=c.tread*.5
  const utility=id==='bus'||id==='truck'||id==='tow',sport=id==='sports'||id==='supercar'
  const rally=id==='rally',terrain=id==='suv'||rally
  const n=utility?10:rally?12:id==='suv'||id==='supercar'?6:id==='taxi'?7:5
  const cap=utility?.301:terrain?.226:.174
  const brushed=id==='supercar'?0xbab6ab:rally?0xebe9df:utility?0xa8b6c0:chrome
  const finish=c.patrol?graphite:id==='suv'?0x434c56:brushed
  const axle=utility?0x76838c:id==='supercar'?0x303b47:graphite
  const pt=(a:number,q:number,u:number,h:number):Pt=>[r*(q*cos(a)-u*sin(a)),r*(q*sin(a)+u*cos(a)),b+h]
  const width=utility?.074:rally?.039:terrain?.14:.096
  const curve=utility?.02:id==='supercar'?.192:sport?.132:.036
  disk(d,0,0,b-.032,r*.498,0,0x65717a,K.car,24)
  ring(d,0,0,b-.031,r*.448,r*.329,alloy,K.car,24)
  ring(d,0,0,b-.03,r*.323,r*.212,rubber,K.rubber,18)
  if(!compact)for(let i=0;i<(sport?22:12);i++){
    const a=i*TAU/(sport?22:12)
    disk(d,...pt(a,.407,0,-.029),.006,0,ink,K.rubber,5)
    if(sport)disk(d,...pt(a,.363,-.036,-.029),.0045,0,ink,K.rubber,4)
  }
  for(let i=0;i<n;i++){
    const a=i*TAU/n+.23
    const p=(q:number,u:number,h:number):Pt=>pt(a,q,u+(q-.178)*curve,h)
    const arc=sport?.49:.438
    if(utility||terrain||c.patrol||id==='taxi'){
      // Thick milled land with a contrasting chamfer, deep slot return
      // and countersunk fastener. Vans have a deep-dish steel centre.
      const depth=utility?-.008:.006
      d.quad(p(cap-.039,-width*.83,depth),p(arc,-width,.003),
        p(arc,width,.003),p(cap-.039,width*.83,depth),finish,K.car)
      d.quad(p(arc,-width,.003),p(.605,-width*.635,-.004),p(.605,width*.635,-.004),
        p(arc,width,.003),finish,K.car)
      for(const s of sides){
        d.quad(p(cap-.039,s*width*.83,depth),p(arc,s*width,.003),
          p(arc,s*(width+.025),-.019),p(cap-.039,s*(width*.83+.017),-.019),axle,K.car)
        d.quad(p(arc,s*width,.003),p(.605,s*width*.635,-.004),
          p(.605,s*(width*.635+.023),-.014),p(arc,s*(width+.025),-.019),axle,K.car)
      }
      if(!rally)d.quad(p(cap+.019,-width*.206,depth+.002),p(.549,-width*.43,.001),
        p(.534,width*.43,.002),p(cap+.023,width*.206,depth+.002),c.patrol?ink:alloy,K.car)
    }else{
      // Paired split blades. A swept, ribbed outer section on the coupes
      // catches light independently of the edge highlight of the rim.
      for(const s of sides){
        const u=sport?.061:.08,v=sport?.114:.135
        d.quad(p(.106,.012*s,.006),p(.217,.027*s,.011),p(.191,.091*s,.006),p(.126,.065*s,.006),brushed,K.car)
        d.quad(p(.217,.027*s,.011),p(.411,u*s,.006),p(.384,v*s,.002),p(.191,.091*s,.006),brushed,K.car)
        d.quad(p(.411,u*s,.006),p(.603,(u-.011)*s,.001),p(.592,(v+.024)*s,-.003),p(.384,v*s,.002),brushed,K.car)
        d.quad(p(.191,.091*s,.006),p(.384,v*s,.002),p(.385,(v+.023)*s,-.019),p(.158,.096*s,-.012),axle,K.car)
        d.quad(p(.384,v*s,.002),p(.592,(v+.024)*s,-.003),p(.592,(v+.046)*s,-.022),p(.385,(v+.023)*s,-.019),axle,K.car)
        d.quad(p(.207,.023*s,.012),p(.405,u*s,.007),p(.403,(u+.015)*s,.006),p(.213,.038*s,.0115),steel,K.car)
      }
    }
    if(terrain||utility){
      const loc=pt(a,.636,0,.004)
      disk(d,...loc,.008,0,id==='suv'?chrome:ink,K.car,6)
    }
  }
  const face=utility?.014:.009,bolts=utility?8:terrain?6:5
  disk(d,0,0,b+face,r*cap,utility?.032:.016,axle,K.car,utility?20:16)
  ring(d,0,0,b+face,r*cap,r*(cap-.029),brushed,K.car,20,.002)
  for(let i=0;i<bolts;i++){
    const a=i*TAU/bolts+.23,q=cap*.736
    disk(d,...pt(a,q,0,face+.002),.011,0,ink,K.rubber,6)
    disk(d,...pt(a,q,0,face+.004),.0067,.002,steel,K.car,6)
  }
  const r0=r*cap*.535
  disk(d,0,0,b+.015,r0,.007,rally?0xaa3438:navy,K.car,12)
  lily(d,0,-.004,b+.016,r0*.84,terrain?amber:chrome,K.car)
}

// All four brake assemblies share the main body draw. The vertex program
// places the hubs in the un-sprung chassis frame. UV.y blends the outboard
// end of a lower control arm back to the two fixed chassis hard points.
export function runningGear(g:Build,c:Car,id?:Model){
  if(id==='dozer'||id==='monster')return
  const {R:r,tread,track,A}=c,b=tread*.5
  const red=id==='sports'||id==='supercar'||id==='rally'||id==='kart'
  const iron=red?0xbc392c:c.patrol?navy:c.mini?0xae6f37:0x677787
  const pool=g.geo.get(0,0,0)
  for(const side of sides)for(const axle of sides){
    const x=side*track,z=axle*A,d=g.at(x,r,z,side*half),tag=pool.count
    const rotor=id==='kart'?.42:.461
    const pt=(j:number,u:number,v:number):Pt=>{
      const angle=.883*j/4-.219
      return [side*axle*r*u*cos(angle),r*u*sin(angle),b+v]
    }
    for(let j=0;j<4;j++){
      const low=rotor-.139+((j===0||j===3)?.023:0)
      d.quad(pt(j,low,-.018),pt(j,rotor+.04,-.018),pt(j+1,rotor+.04,-.018),pt(j+1,low,-.018),iron,K.car)
      d.quad(pt(j,rotor+.04,-.018),pt(j,rotor+.062,-.025),pt(j+1,rotor+.062,-.025),pt(j+1,rotor+.04,-.018),red?0x852d29:graphite,K.car)
      d.quad(pt(j,rotor+.062,-.025),pt(j,rotor+.062,-.046),pt(j+1,rotor+.062,-.046),pt(j+1,rotor+.062,-.025),graphite,K.car)
    }
    if(!compact){
      for(const j of [.64,3.36])disk(d,...pt(j,rotor-.019,-.015),r*.024,.003,steel,K.car,6)
      d.quad(pt(1.41,rotor-.046,-.016),pt(1.41,rotor-.01,-.016),pt(2.59,rotor-.01,-.016),
        pt(2.59,rotor-.046,-.016),chrome,K.car)
    }
    for(let i=tag;i<pool.count;i++){pool.uv[2*i]=-13;pool.uv[2*i+1]=1}
    if(compact&&id!=='kart')continue
    // The two wishbone halves pivot around a shared outboard joint.
    const first=pool.count,inner=track-b-.198,outer=track-b+.029
    for(const s of sides){
      const y=maxClearance(id,r)
      g.tube([side*inner,y,z+s*r*.485],[side*outer,r*.789,z],
        id==='kart'?.014:.023,id==='kart'?.009:.014,graphite,6,K.car,false)
    }
    for(let i=first;i<pool.count;i++){
      const dx=Math.abs(pool.xyz[3*i])
      pool.uv[2*i]=-13;pool.uv[2*i+1]=Math.max(0,Math.min(1,(dx-inner)/(outer-inner)))
    }
  }
}
function maxClearance(id:Model|undefined,r:number){
  return id==='kart'?.138:id==='suv'?.324:r*.719
}

// Edge return, stacked axle cap and bead-lock ring for the three bespoke
// chassis. Keep the patterned rubber below the physical rolling radius.
export function hubCap(d:Build,c:Car,id:'monster'|'kart'|'dozer',hub:number){
  const r=c.R,w=c.tread*.5,slick=id==='kart',roller=id==='dozer'
  const bolt=roller?0xb5975d:slick?steel:chrome
  ring(d,0,0,w+.007,hub*r,(hub+.049)*r,roller?0x5a5352:tyre,K.rubber,28,.006)
  ring(d,0,0,w+.013,(hub+.049)*r,(hub+.075)*r,rubber,K.rubber,28,-.01)
  if(!slick){
    ring(d,0,0,w+.009,(hub-.028)*r,(hub-.061)*r,roller?0xe1b369:alloy,K.car,28,.002)
    for(let i=0;i<12;i++){
      const a=TAU*i/12
      disk(d,r*(hub-.044)*cos(a),r*(hub-.044)*sin(a),w+.016,r*.013,.005,bolt,K.car,6)
      if(roller)continue
      const p=(v:number,t:number):Pt=>[r*t*cos(a+v),r*t*sin(a+v),w+.003]
      d.quad(p(.075,.69),p(.354,.69),p(.281,.752),p(.121,.752),i%3===1?0x514d4b:rubber,K.rubber)
    }
  }
  disk(d,0,0,w+.02,r*.117,.006,graphite,K.car,12)
  disk(d,0,0,w+.023,r*.076,.004,bolt,K.car,8)
}
