import {Group} from 'three'
import type {City} from './city'
import {Build,K} from './geometry'
import {sides} from './craft'
import {abs,cos,mix,PI,sin,smooth,TAU,vec,type Pt,type XZ} from './math'
import {contour,curve,shell,skin,sweep,turn} from './rides-forms'
import {levels,part,type RideRig} from './rides-models'
import type {RideAction} from './rides-motion'

type Coat=[number,number]
const navy=0x173955,blue=0x227bc1,sky=0x54c2e2,pearl=0xfff2d7,scarlet=0xf8644b
const steel=0x91a6b5,ink=0x1b2839
const chrome:Coat=[0xd2dfe0,K.car],dark:Coat=[ink,K.rubber],brass:Coat=[0xf8c675,K.gold]
const ivory:Coat=[pearl,K.car],marine:Coat=[blue,K.car],red:Coat=[scarlet,K.car]

function cartWheel(g:Build){
  // Grey rubber outside a split polymer hub. An off-axis recess and
  // moulded index marks are visible as the wheel rolls.
  turn(g,'x',[0,0,0],[[-.024,.003],[-.024,.014],[-.018,.017],[-.018,.038],[-.017,.046],[-.019,.052],
    [-.018,.064],[-.013,.068],[.013,.068],[.018,.064],[.019,.052],[.017,.046],[.018,.038],[.018,.017],[.024,.014],[.024,.003]],
    [chrome,dark,marine,ivory,dark,dark,dark,[0x394555,K.rubber],dark,dark,dark,ivory,marine,dark,chrome],16)
  for(const s of sides)for(let j=0;j<4;j++){
    const a=TAU*j/4
    g.tube([.017*s,.027*cos(a),.027*sin(a)],[.019*s,.027*cos(a),.027*sin(a)],.006,.005,ink,6,K.rubber)
  }
}

function cartFork(g:Build){
  for(const s of sides){
    g.beam([s*.026,.068,-.027],[s*.026,.135,.002],.028,.009,steel,K.car)
    g.tube([s*.02,.068,-.027],[s*.036,.068,-.027],.013,.012,0xc7d5d9,6,K.car)
    g.rod([s*.027,.133,0],[0,.137,0],.012,steel,K.car)
  }
  g.post(0,.132,0,.032,.012,0x566885,10,K.car)
  g.post(0,.145,0,.029,.015,steel,10,K.car)
}

function shoppingFrame(g:Build,far=false){
  // Both wire grids are evaluated on the same tapered plane so their
  // intersections remain welded, including at the rolled upper edge.
  const hoop=(h:number)=>contour([0,.429+.371*h,.151,.474+.082*h,.731+.139*h,.112],far?12:24)
  for(const s of sides){
    const rear=s*.232
    const base=curve([[rear,.16,-.306],[rear,.16,.369],[s*.218,.16,.457],[s*.154,.16,.482],[0,.16,.482]],far?4:12)
    sweep(g,base,.019,steel,K.car,far?4:7,.019,false,[0,1,0])
    sweep(g,curve([[rear,.16,-.31],[s*.231,.233,-.318],[s*.252,.801,-.339],
      [s*.258,.931,-.337],[s*.242,.967,-.337],[s*.182,.967,-.337]],far?6:16),.018,steel,K.car,far?4:7)
    g.rod([rear,.171,-.306],[s*.224,.403,.436],.019,steel,K.car)
    g.rod([rear,.16,-.306],[s*.217,.404,-.196],.018,steel,K.car)
    for(const t of sides)g.rod([s*.237,.429,.151+t*.365],[s*.278,.8,.151+t*.435],.014,blue,K.car)
    g.tube([s*.191,.967,-.337],[s*.238,.967,-.337],.026,.023,navy,7,K.rubber)
    if(far)continue
    for(let j=-6;j<=6;j++)g.rod([.237*s,.428,.151+j*.054],[.278*s,.8,.151+j*.0643],.0042,steel,K.car,4)
    for(let j=-4;j<=4;j++)g.rod([j*.05,.429,.151+s*.366],[j*.0587,.8,.151+s*.435],.0044,steel,K.car,4)
    g.rod([.237*s,.408,-.215],[.237*s,.408,.519],.012,navy,K.car)
    for(let j=0;j<4;j++)g.bevel(.26*s,.651,j*.024+.403,.012,.076,.017,j===1?scarlet:blue,K.car,.005)
    // Moulded seat gate, rolled corner guards and the return spring.
    g.tube([s*.225,.813,-.267],[s*.295,.813,-.267],.021,.021,blue,10,K.car)
    g.bevel(.264*s,.743,.575,.058,.076,.068,blue,K.car,.017)
    g.bevel(.251*s,.778,-.301,.074,.047,.123,navy,K.car,.014)
    g.bevel(s*.198,.409,.142,.028,.019,.731,navy,K.car,.006)
  }
  for(const h of far?[0,1]:[0,.167,.333,.5,.667,.833,1]){
    const r=h===1?.015:h===0?.012:.0047
    sweep(g,hoop(h),r,h===1?sky:steel,K.car,h===1?6:4,r,true,[0,1,0])
  }
  g.tube([-.203,.967,-.337],[.203,.967,-.337],.024,.024,scarlet,far?7:14,K.rubber)
  g.bevel(0,.392,.151,.474,.018,.73,blue,K.car,.009)
  if(far){
    for(const s of sides)for(const z of [-.264,.438]){
      const x=s*.229
      g.tube([x-.026,.068,z],[x+.026,.068,z],.068,.068,ink,9,K.rubber)
      g.rod([x,.071,z],[x,.163,z+.027],.019,steel,K.car,4)
    }
    return
  }
  // Slatted deck, a short parcel shelf under the wire basket, and a
  // coin return with striped release paddle beside the right grip.
  for(let j=-6;j<=6;j++)g.bevel(j*.034,.409,.151,.024,.006,.718,sky,K.car,.002)
  for(let j=-3;j<=3;j++)g.rod([j*.049,.158,-.151],[j*.049,.158,.479],.006,steel,K.car,4)
  for(const z of [-.15,.02,.19,.36])g.rod([-.235,.158,z],[.235,.158,z],.007,steel,K.car,5)
  g.bevel(-.234,.932,-.336,.081,.066,.114,blue,K.car,.013)
  g.bevel(-.232,.95,-.393,.061,.012,.023,navy,K.rubber,.003)
  g.bevel(-.232,.95,-.405,.043,.009,.021,0xfbb74d,K.gold,.003)
  for(const x of [-.161,-.149,.161,.149])g.tube([x,.967,-.337],[x+.006,.967,-.337],.0248,.0248,0xf99a73,10,K.rubber,false)
  g.bevel(0,.528,-.268,.382,.173,.022,navy,K.car,.011)
  g.bevel(0,.542,-.282,.358,.144,.009,blue,K.car,.004)
  for(const x of [-.113,0,.113]){
    const f=g.at(x,.614,-.29)
    f.quad([-.034,0,0],[0,.047,0],[.034,0,0],[0,-.047,0],x?pearl:0xffb248,K.car)
  }
}

export function basket(city:City,a:RideAction):RideRig{
  const root=new Group(),seat=vec(0,0,-.707)
  root.name=a.spec.name
  part(city,root,'购物车筐',[0,0,0],shoppingFrame)
  const wheelRig=part(city,root,'转向架',[.229,0,.465],cartFork)
  const roller=part(city,wheelRig,'脚轮',[0,.068,-.027],cartWheel)
  const casters=[wheelRig]
  for(const [x,z] of [[-.229,.465],[-.229,-.237],[.229,-.237]]){
    const caster=wheelRig.clone()
    caster.position.set(x,0,z)
    root.add(caster)
    casters.push(caster)
  }
  const wheels=casters.map(c=>c.getObjectByName(roller.name)!)
  const grip=part(city,root,'折叠扶条',[0,.44,.442],g=>{
    for(const s of sides){
      g.rod([s*.212,0,0],[s*.212,.342,0],.009,steel,K.car)
      g.tube([s*.212,-.005,0],[s*.241,-.005,0],.022,.017,navy,7,K.car)
    }
    g.tube([-.224,.342,0],[.224,.342,0],.016,.016,scarlet,12,K.rubber)
  })
  return {root:levels(city,root,41,g=>shoppingFrame(g,true)),seat,pose(steer,spin){
    const f=smooth(0,1,a.seatMix)
    seat.set(0,.166*f+.59*sin(f*PI),mix(-.707,.038,f))
    grip.rotation.x=-(1-f)*1.54
    for(let i=0;i<4;i++){
      casters[i].rotation.y=(i<2?.358:-.071)*steer
      wheels[i].rotation.x=spin
    }
  }}
}

// The whole deck is one continuous cross-section. The slightly concave
// tread, laminated rail, rolled bevel, underside and upturned kicks share
// stations, so the graphic never separates from the curved tip.
type DeckSample=[z:number,halfWidth:number,lift:number]
const street:DeckSample[]=[[-.454,.003,.061],[-.448,.052,.058],[-.425,.093,.047],
  [-.398,.114,.035],[-.351,.126,.014],[-.309,.127,.002],[-.273,.127,0],
  [-.135,.125,0],[0,.124,0],[.135,.125,0],[.272,.127,0],[.314,.129,.002],
  [.354,.132,.014],[.405,.12,.036],[.438,.093,.052],[.456,.038,.062],[.459,.003,.063]]
const water:DeckSample[]=[[-1.01,.109,.048],[-.983,.176,.035],[-.913,.206,.023],
  [-.783,.237,.009],[-.571,.265,.002],[-.301,.29,0],[-.109,.302,0],[.11,.304,0],
  [.32,.301,0],[.512,.29,.004],[.69,.257,.019],[.811,.196,.04],[.92,.126,.067],
  [.992,.066,.095],[1.031,.006,.112]]

function board(g:Build,surf:boolean,far=false){
  const stations=surf?water:street
  const profile:XZ[]=surf?
    [[0,0],[.49,.001],[.81,-.005],[.927,-.015],[.983,-.035],[1,-.062],[.992,-.086],[.953,-.112],[.812,-.131],[.414,-.157],[0,-.174]]:
    [[0,0],[.36,.0007],[.795,.0039],[.951,.0087],[.998,.006],[1,.001],[1,-.003],[.99,-.008],[.942,-.011],[.51,-.017],[0,-.019]]
  const paint:Coat[]=surf?[dark,dark,ivory,marine,red,ivory,marine,marine,[navy,K.car],marine]:
    [dark,dark,dark,marine,[0xc17a45,K.wood],ivory,[0xe9ae68,K.wood],[0x9b522f,K.wood],marine,marine]
  const points=profile.concat(profile.slice(1,-1).reverse().map(([x,y]):XZ=>[-x,y]))
  const knots=far?stations.filter((_,i)=>i%2===0):stations
  const rows=knots.map(([z,w,h])=>points.map(([u,y]):Pt=>[u*w,h+y*(surf?.63+.37*smooth(0,.22,w):1),z]))
  skin(g,rows,(i,j)=>{
    const k=j>=10?19-j:j
    if(k===1&&i===Math.floor(knots.length*.5))return marine
    if(surf&&k<2&&(knots[i][0]>.61||knots[i+1][0]<-.71))return ivory
    return paint[k]
  })
  for(const i of [0,knots.length-1]){
    const [z,,y]=knots[i],r=rows[i]
    for(let j=0;j<r.length;j++)g.tri([0,y-(surf?.042:.008),z],r[j],r[(j+1)%r.length],blue,K.car)
  }
  if(surf){
    for(const s of sides){
      // Recessed non-slip foam pads, a traction block and a pair of fins.
      const pad=g.at(0,0,s*.252,.185)
      pad.bevel(0,-.002,0,.421,.011,.224,0x154568,K.rubber,.005)
      g.beam([.152*s,-.118,-.649],[.149*s,-.241,-.773],.019,.138,navy,K.car)
      if(far)continue
      for(let i=-4;i<=4;i++)for(const t of sides){
        const z=.021*i
        pad.beam([.197*t,.009,z-.008],[0,.009,z+.009],.013,.005,0x28789a,K.rubber)
      }
      for(const c of [-.19,.19])pad.bevel(c,.008,0,.012,.006,.207,sky,K.rubber,.003)
      const fin=g.at(.151*s,-.127,-.67)
      skin(fin,[[-.009,.009],[-.005,.024],[.005,.024],[.009,.009]].map(([x,w])=>
        [[x,.012,.11*w/.024],[x,-.048,.018*w/.024],[x,-.111,-.126*w/.024],[x,-.072,-.147*w/.024],[x,.012,-.09*w/.024]]),[red])
      for(let i=0;i<3;i++)g.bevel(.234*s,-.005,-.065+i*.053,.013,.009,.034,i?sky:scarlet,K.car,.004)
    }
    g.bevel(0,.005,-.593,.322,.052,.086,blue,K.rubber,.02)
    g.bevel(0,.011,-.595,.279,.052,.043,scarlet,K.rubber,.012)
  }else{
    for(const s of sides){
      const z=s*.277
      g.bevel(0,-.036,z,.103,.019,.076,steel,K.car,.006)
      g.post(0,-.07,z,.027,.037,0xeba85d,8,K.rubber)
      if(far){
        for(const x of [-.103,.103])g.tube([x-.023,-.077,z],[x+.023,-.077,z],.036,.036,pearl,8,K.rubber)
        g.rod([-.114,-.077,z],[.114,-.077,z],.013,steel,K.car,5)
        continue
      }
      for(const i of sides)for(const j of sides){
        const x=i*.036,q=z+j*.022
        g.post(x,.001,q,.006,.0018,0x99abba,8,K.car)
        g.box(x,.0028,q,.008,.0005,.0018,ink,K.rubber)
        g.post(x,-.042,q,.006,.009,steel,6,K.car)
      }
      g.beam([0,-.041,z+.019*s],[0,-.061,z-.019*s],.017,.041,steel,K.car)
      g.post(0,-.086,z,.011,.027,navy,8,K.car)
    }
  }
  if(far)return
  // The crest sits on an actual deck facet, not a floating horizontal
  // decal. Each ray runs across one strip of the superelliptic section.
  const point=(u:number,z:number,top:boolean):Pt=>{
    let i=1
    while(i<stations.length-1&&stations[i][0]<z)i++
    const [az,aw,ah]=stations[i-1],[bz,bw,bh]=stations[i]
    const t=(z-az)/(bz-az),w=mix(aw,bw,t),h=mix(ah,bh,t)
    const v=abs(u)
    const y=top?v/profile[1][0]*profile[1][1]+.0015:
      (mix(profile[10][1],profile[9][1],v/profile[9][0])*(surf?.63+.37*smooth(0,.22,w):1))-.0016
    return [w*u,h+y,z]
  }
  const crest=(z:number,r:number,top:boolean)=>{
    const p=(a:number,k:number)=>point(cos(a)*.349*k,z+r*sin(a)*k,top)
    for(let k=0;k<24;k++){
      const a=TAU*k/24,b=TAU*(k+1)/24
      g.quad(p(a,.77),p(a,1),p(b,1),p(b,.77),k%6<4?scarlet:0xf4c777,K.car)
      const t=k%3===0?.74:.394,d=k%3===2?.74:.394
      g.tri(p(0,0),p(a,t),p(b,d),k%3?pearl:sky,K.car)
    }
  }
  crest(surf?.732:.369,surf?.124:.059,true)
  crest(0,surf?.289:.127,false)
  for(const s of sides){
    const f=surf?.459:.226
    const a=point(.31*s,-f,false),b=point(.163*s,-f,false)
    const c=point(.05*s,-.034,false)
    g.tri(a,b,c,pearl,K.car)
    for(let j=0;j<4;j++){
      const z=(surf?-.456:-.171)+j*(surf?.062:.034)
      g.quad(point(s*.341,z,true),point(s*.11,z+.009,true),point(s*.048,z+.022,true),
        point(s*.237,z+.018,true),j===1?scarlet:sky,K.plain)
    }
  }
}

function truck(g:Build){
  g.tube([-.121,0,0],[.121,0,0],.009,.009,steel,8,K.car)
  for(const s of sides){
    g.tube([0,.012,0],[s*.087,0,0],.022,.012,0xb5c1c1,8,K.car)
    g.beam([s*.067,.003,0],[s*.028,.028,.01],.011,.012,steel,K.car)
    g.tube([.119*s,0,0],[.128*s,0,0],.011,.011,navy,6,K.car)
  }
}
function rollers(g:Build){
  for(const s of sides){
    const at:[number,number,number]=[.102*s,0,0]
    turn(g,'x',at,[[-.019,.011],[-.019,.024],[-.019,.031],[-.014,.036],[.014,.036],
      [.019,.031],[.019,.024],[.019,.018],[.019,.011]], [chrome,ivory,ivory,[0xf4d693,K.rubber],
        ivory,ivory,red,chrome,dark],16,true)
    const f=g.at(...at)
    for(let j=0;j<6;j++){
      const a=j*TAU/6
      const p=(d:number,r:number):Pt=>[.0197*s,r*cos(a+d),r*sin(a+d)]
      f.quad(p(-.13,.019),p(.07,.031),p(.25,.031),p(.13,.019),j%2?blue:scarlet,K.car)
    }
  }
}

export function deck(city:City,a:RideAction):RideRig{
  const root=new Group(),surf=a.id==='surf',height=surf?.13:.113
  root.name=a.spec.name
  const panel=part(city,root,'滑板',[0,height,0],g=>board(g,surf))
  const axles=surf?[]:sides.map(s=>part(city,panel,'转向轮桥',[0,-.077,s*.277],truck))
  const pairs=axles.map(t=>part(city,t,'滑板轮',[0,0,0],rollers))
  return {root:levels(city,root,surf?57:41,g=>board(g.at(0,height,0),surf,true)),seat:vec(0,height,0),pose(steer,spin){
    panel.rotation.set(a.deckPitch,a.twist+a.deckTurn,a.deckFlip,'YXZ')
    for(let i=0;i<axles.length;i++){
      axles[i].rotation.y=steer*sides[i]*.108
      pairs[i].rotation.x=spin
    }
  }}
}
