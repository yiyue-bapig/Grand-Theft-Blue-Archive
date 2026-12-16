import {Group,Mesh,type BufferAttribute} from 'three'
import type {City} from './city'
import {Build,K} from './geometry'
import {sides} from './craft'
import {abs,cos,sin,PI,TAU,half,vec,mix,smooth,type Pt} from './math'
import {curve,shell,skin,sweep,turn} from './rides-forms'
import {part,levels,type RideRig} from './rides-models'
import {basket,deck} from './rides-street'
import {jet,dinghy} from './rides-marine'
import {cabinet,counter,lids} from './rides-cafe'
import {tunes,type RideAction} from './rides-motion'
import {dirt} from './automobile-models'
import type {Setup} from './workshop-kit'

const ink=0x233449,rubber=0x192936,sky=0x42aadd,blue=0x2063a1,white=0xfff9e7
const brass=0xeac06c,red=0xe56349,mint=0x54c7b4,silver=0xc0d1db
const enamel=K.car
const cream:[number,number]=[white,enamel],edge:[number,number]=[ink,K.rubber]

// Rolled sidewalls, a relief band around the shoulder and a ventilated
// disc share one rotating mesh. Distinct front and back calliper mounts
// are handled by their respective frames.
function tyre(g:Build,r:number,w:number,paint:number,low=false,compactRim=false){
  if(low){
    g.tube([-w,0,0],[w,0,0],r,r,rubber,12,K.rubber)
    for(const s of sides)g.tube([s*w,0,0],[s*(w+.005),0,0],r*.64,r*.635,silver,8,enamel)
    return
  }
  const dark:[number,number]=[rubber,K.rubber]
  const n=compactRim?16:24
  turn(g,'x',[0,0,0],[[-w,.58*r],[-w,.694*r],[-w*.97,.734*r],[-w,.862*r],
    [-w*.73,.973*r],[0,r],[w*.73,.973*r],[w,.862*r],[w*.97,.734*r],[w,.694*r],[w,.58*r]],
    [[silver,enamel],[paint,enamel],edge,dark,dark,dark,dark,edge,[paint,enamel],[silver,enamel],edge],n,true)
  g.tube([-w*1.22,0,0],[w*1.22,0,0],r*.195,r*.195,silver,9,enamel)
  for(let j=0;j<6;j++){
    const a=TAU*j/6
    g.rod([0,.16*r*cos(a),.16*r*sin(a)],[0,.645*r*cos(a+.28),.645*r*sin(a+.28)],.053*r,paint,enamel,5)
  }
  for(const s of sides)g.tube([s*w*1.208,0,0],[s*w*1.34,0,0],.027,.019,ink,6,K.car)
  if(compactRim)return
  const disc=(p:number,t:number):Pt=>[w*.791,r*p*cos(t),r*p*sin(t)]
  for(let i=0;i<n;i++){
    const a=i*TAU/n,b=(i+1)*TAU/n
    g.quad(disc(.271,a),disc(.432,a),disc(.432,b),disc(.271,b),i%2?0xa6b7bf:0xd1dbdd,K.car)
    if(i%4===0)g.quad(disc(.163,a),disc(.271,a),disc(.271,b),disc(.163,b),0x6d7b91,K.car)
    if(i%2===0)g.tube([w*.79,.367*r*cos(a),.367*r*sin(a)],[w*.811,.367*r*cos(a),.367*r*sin(a)],.007,.007,ink,5,K.rubber)
    for(const s of sides){
      const p=(x:number,h:number,t:number):Pt=>[s*w*x,h*r*cos(a+t),h*r*sin(a+t)]
      g.quad(p(.154,.995,-.036),p(.154,.995,.001),p(.751,.974,.097),p(.751,.974,.061),0x313f49,K.rubber)
    }
  }
}

function fender(g:Build,r:number,z:number,w:number,begin:number,end:number,paint:number,far=false){
  const profile=far?[[-1,.009],[0,.03],[1,.009]]:[[-1,0],[-.952,.018],[-.623,.033],[-.13,.038],
    [.13,.038],[.623,.033],[.952,.018],[1,0]]
  const n=far?6:15
  const arch=profile.map(([x,d])=>Array.from({length:n+1},(_,i):Pt=>{
    const t=i/n,a=mix(begin,end,t)
    const h=r+.022+d+.013*(1-t)**3
    return [x*w*(.927+.098*sin(PI*t)),r+h*cos(a),z+h*sin(a)]
  }))
  skin(g,arch,i=>i===3?cream:i===0||i===6?[silver,K.car]:[paint,K.car],false)
}

function grips(g:Build,paint:number,small:boolean){
  const x=small?.078:.098
  for(const s of sides){
    const f=g.at(.223*s,1.122,.262,s*.407)
    f.tube([-.008*s,0,0],[.126*s,0,0],.026,.023,ink,9,K.rubber)
    f.bevel(-.019*s,-.024,0,.048,.051,.062,ink,enamel,.006)
    f.rod([.106*s,0,0],[.116*s,0,0],.025,silver,K.car,8)
    f.rod([-.022*s,0,.03],[.076*s,-.021,.067],.006,silver,K.car,5)
    f.oval(.077*s,-.021,.067,.01,.009,.009,ink,K.rubber,5,3)
    g.rod([0,1.048,.35],[.215*s,1.122,.267],.017,silver,enamel)
    g.rod([.191*s,1.118,.286],[.284*s,1.242,.376],.008,ink,enamel)
    const mirror=g.at(.29*s,1.249,.376,-.214*s)
    mirror.oval(0,0,0,.073,.044,.024,paint,enamel,8,4)
    mirror.oval(0,0,-.013,.06,.034,.018,silver,K.darkGlass,8,4)
    g.oval(.135*s,.889,.493,.042,.028,.031,0xffa340,K.lamp,6,3)
    g.rod([s*x,.743,.391],[s*x,.943,.368],.026,paint,enamel,7)
    g.rod([s*x,.894,.37],[s*.139,.889,.493],.011,ink,enamel,5)
    if(!small){
      sweep(g,curve([[.195*s,1.121,.297],[.111*s,1.044,.299],[.063*s,.968,.316],
        [.05*s,.837,.379],[s*x,.633,.466]],8),.005,rubber,K.rubber,4)
      for(let j=0;j<4;j++)f.rod([s*(.007+j*.024),0,0],[s*(.013+j*.024),0,0],.026,0x39475a,K.rubber,7)
    }
  }
  g.tube([-x,.805,.391],[x,.805,.391],.035,.035,ink,9,enamel)
  g.tube([0,.782,.374],[0,1.065,.35],.041,.026,silver,9,enamel)
  g.bevel(0,1.047,.332,.164,.061,.112,ink,K.rubber,.017)
  g.bevel(0,1.108,.32,.121,.009,.071,sky,K.lamp,.008)
  for(const s of sides)g.bevel(s*.063,1.111,.32,.012,.009,.048,s<0?red:brass,K.lamp,.003)
  turn(g,'z',[0,.928,0],[[.347,.035],[.392,.091],[.467,.107],[.494,.107],[.506,.095],[.527,.08],[.543,.002]],
    [[paint,enamel],[paint,enamel],[silver,enamel],[ink,K.rubber],[cream[0],K.lamp],[0xdbf2fa,K.lamp]],small?10:16)
}
function forkLegs(g:Build,paint:number,r:number,small:boolean){
  // The fork, mudguard and caliper articulate together. The top of
  // each stanchion slides inside its sleeve as the frame leans.
  const x=small?.078:.098
  for(const s of sides){
    g.rod([s*x,r,.637],[s*x,.838,.39],.019,silver,enamel,7)
    g.rod([s*x,r,.637],[s*x,r+.204,.637-.204*.247/(.838-r)],.032,ink,enamel,7)
    g.rod([s*x,r,.637],[0,r,.637],.019,silver,enamel,6)
    g.rod([s*x,r+.154,.556],[s*x*.74,2*r+.039,.644],.009,ink,enamel,5)
  }
  fender(g,r,.637,x-.004,-1.21,.848,paint,small)
  if(!small)g.bevel(.081,r+.028,.532,.041,.087,.065,red,K.car,.013)
}
function coil(g:Build,x:number,y:number,z:number,h:number,dx:number,dz:number,color:number){
  g.rod([x,y,z],[x+dx,y+h,z+dz],.018,ink,K.car,7)
  const path=Array.from({length:27},(_,i):Pt=>{
    const t=.103+i/33,a=i*TAU/5
    return [x+dx*t+.03*cos(a),y+h*t,z+dz*t+.03*sin(a)]
  })
  sweep(g,path,.0065,color,K.car,4)
}
function saddle(g:Build,paint:number,moto:boolean,food:boolean,far=false){
  const z=food?-.14:-.353,depth=food?.382:.96
  shell(g,[[0,.655,z,.197,depth*.912,.53],[0,.684,z,.286,depth*.997,.465],
    [0,.719,z,.306,depth,.458],[0,.732,z,.307,depth,.458],[0,.784,z,.295,depth*.98,.477],
    [0,.803,z,.242,depth*.884,.512]],[[paint,enamel],edge,cream,edge,[rubber,K.rubber]],far?10:20)
  if(!food){
    const y=moto?.854:.818
    shell(g,[[0,.77,-.619,.268,.395,.476],[0,y-.012,-.608,.259,.357,.552],
      [0,y,-.601,.219,.313,.579]],[[ink,K.rubber],[rubber,K.rubber]],far?8:16)
  }
}

function motor(g:Build,paint:number,far=false){
  // The knee recesses narrow the rear of the fuel tank below the rider.
  shell(g,[[0,.599,.149,.142,.342,.64],[0,.678,.181,.279,.492,.63],
    [0,.74,.192,.341,.525,.644],[0,.789,.202,.367,.514,.682],
    [0,.814,.211,.349,.489,.733],[0,.884,.215,.279,.337,.682],[0,.911,.224,.155,.191,.83]],
    [[ink,K.car],[paint,enamel],[paint,enamel],cream,[paint,enamel],[paint,enamel]],far?10:20)
  g.bevel(0,.341,-.042,.264,.264,.362,ink,enamel,.044)
  for(const s of sides){
    const x=s*.122
    g.rod([x,.541,.227],[x,.706,-.514],.029,brass,K.gold)
    g.rod([x,.541,.227],[x*.753,.808,.402],.029,ink,enamel)
    g.rod([x,.341,-.071],[x,.61,-.106],.024,ink,enamel)
    g.rod([x,.384,-.078],[x*.776,.294,-.632],.027,0x8499ad,enamel)
    g.tube([s*.15,.31,-.224],[s*.193,.449,-.738],.044,.064,silver,far?6:11,enamel)
    if(far){
      g.rod([x,.698,-.412],[x,.294,-.632],.026,silver,enamel)
      continue
    }
    g.beam([x,.667,-.252],[x*.811,.536,-.127],.026,.034,paint,enamel)
    g.rod([x,.449,-.42],[x,.421,-.61],.017,ink,K.car,6)
    g.rod([x,.605,-.371],[x*.979,.425,-.122],.019,silver,K.car)
    g.oval(s*.151,.621,-.279,.01,.058,.131,paint,K.car,9,4)
    g.tube([x,.467,.006],[s*.167,.467,.006],.117,.099,0x455565,13,enamel)
    g.tube([s*.167,.467,.006],[s*.174,.467,.006],.083,.081,rubber,12,K.rubber)
    g.tube([s*.174,.467,.006],[s*.18,.467,.006],.048,.038,0x8999a1,10,K.car)
    g.tube([s*.193,.449,-.738],[s*.198,.461,-.781],.058,.043,ink,10,K.rubber)
    g.tube([s*.171,.373,-.462],[s*.173,.377,-.477],.058,.059,ink,10,K.car)
    const down=curve([[s*.077,.642,.149],[s*.081,.449,.212],[s*.099,.278,.141],
      [s*.137,.261,-.074],[s*.15,.31,-.224]],8)
    sweep(g,down,.026,0xbb986d,K.car,7)
    coil(g,s*.122,.298,-.632,.392,-s*.004,.203,brass)
    g.rod([x,.588,-.507],[s*.163,.45,-.428],.011,ink,enamel)
    g.rod([s*.16,.451,-.429],[s*.208,.453,-.429],.018,ink,K.rubber)
    for(let j=0;j<4;j++){
      const a=TAU*j/4+.73
      g.tube([s*.164,.467+.09*cos(a),.006+.09*sin(a)],[s*.17,.467+.09*cos(a),.006+.09*sin(a)],.009,.009,silver,6,K.car)
    }
  }
  if(far)return
  for(let j=0;j<5;j++)g.bevel(0,.535+j*.026,.041,.296,.011,.217,silver,enamel,.004)
  g.post(0,.909,.221,.054,.008,ink,12,K.car)
  g.post(0,.917,.221,.047,.008,silver,12,K.car)
  g.bevel(0,.923,.221,.039,.009,.016,ink,enamel,.004)
  for(const s of sides)g.rod([-.11,.294+s*.1,-.632],[-.11,.378+s*.063,-.1],.008,ink,K.rubber,5)
}
function stepThrough(g:Build,r:number,paint:number,food:boolean,far=false){
  const enamelPaint:[number,number]=[paint,enamel]
  const n=far?10:food?12:20
  // Pressed leg shield folds forward and flares out around the stem.
  shell(g,[[0,.215,.229,.329,.151,.58],[0,.301,.279,.401,.208,.481],
    [0,.516,.369,.436,.22,.517],[0,.752,.4,.389,.161,.536],
    [0,.786,.393,.366,.151,.562],[0,.814,.381,.311,.116,.551]],
    [edge,enamelPaint,enamelPaint,cream,enamelPaint],n)
  const d=food?.368:.712,z=food?-.118:-.331
  shell(g,[[0,.243,z+.076,.275,d*.538,.614],[0,.314,z+.05,.346,d*.703,.571],
    [0,.518,z-.017,.387,d*.939,.543],[0,.621,z-.03,.404,d,.493],
    [0,.658,z-.029,.38,d,.503],[0,.714,z-.014,.318,d*.941,.526]],
    [edge,enamelPaint,enamelPaint,cream,enamelPaint],n)
  g.bevel(0,.213,.069,.369,.077,.439,ink,K.rubber,.022)
  if(food){
    g.bevel(0,.289,-.425,.318,.218,.638,paint,enamel,.052)
    g.tube([-.443,r,-1.117],[.443,r,-1.117],.035,.035,ink,8,enamel)
  }else for(const s of sides){
    g.rod([s*.078,r,-.632],[s*.121,.357,-.193],.029,ink,enamel)
    if(!far)coil(g,s*.089,r,-.632,.364,.036*s,.177,silver)
  }
  if(far)return
  g.bevel(0,.429,.477,.095,.241,.033,silver,enamel,.014)
  g.bevel(0,.458,.49,.063,.19,.022,ink,enamel,.009)
  for(let j=0;j<4;j++)g.box(0,.485+j*.041,.503,.067,.012,.014,silver,enamel)
  const c=g.at(0,0,.076)
  for(const s of sides){
    g.rod([s*.166,.27,.213],[s*.146,.693,.359],.012,cream[0],K.car)
    g.rod([s*.123,.667,-.287],[s*.151,.456,-.225],.013,silver,K.car)
    if(food)continue
    for(let j=0;j<4;j++){
      c.bevel(.129*s,.29,-.096+j*.058,.069,.005,.01,0x60707f,K.rubber,.002)
      g.beam([.196*s,.538+j*.013,-.468+j*.064],[.199*s,.59+j*.013,-.439+j*.064],
        .012,.008,0x185e64,K.car)
    }
    sweep(g,curve([[.139*s,.684,-.403],[.185*s,.735,-.527],[.189*s,.77,-.737],
      [.123*s,.78,-.819],[0,.78,-.839]],8),.014,silver,K.car,7)
    const lens=g.at(.135*s,.693,-.762,-.216*s)
    lens.oval(0,0,0,.041,.017,.052,brass,K.lamp,7,4)
  }
}
function scooter(city:City,a:RideAction):RideRig{
  const root=new Group(),moto=a.id==='moto',food=a.id==='food',r=a.spec.radius
  const paint=food?blue:moto?0x266fc6:mint,z=food?.355:0,rear=food?-.762:-.632
  root.name=a.spec.name
  const draw=(g:Build,far=false)=>{
    const b=g.at(0,0,z)
    saddle(b,paint,moto,food,far)
    if(moto)motor(b,paint,far)
    else stepThrough(b,r,paint,food,far)
    if(food)cabinet(g,far)
    else{
      fender(b,r,rear,moto?.086:.075,-1.28,.711,paint,far)
      b.beam([-.099,.268,-.148],[-.124,.402,-.086],.044,.043,ink,K.car)
      b.tube([-.083,.271,-.148],[-.126,.271,-.148],.022,.022,silver,8,K.car)
      b.bevel(0,.66,-.811,.221,.067,.066,red,K.lamp,.019)
      b.bevel(0,.581,-.806,.146,.069,.026,white,enamel,.008)
      b.bevel(0,.624,-.782,.186,.045,.048,ink,K.rubber,.014)
    }
    for(const s of sides){
      b.rod([s*.108,.299,.062],[s*.218,.299,.062],.017,ink,K.rubber)
      if(!far)b.bevel(s*.183,.292,.062,.099,.024,.073,ink,K.rubber,.008)
    }
    if(far){
      b.rod([-.318,1.12,.247],[.318,1.12,.247],.025,ink,enamel)
      b.rod([0,r,.637],[0,1.117,.337],.033,silver,enamel)
      b.tube([0,.928,.365],[0,.928,.515],.088,.105,paint,8,enamel)
      tyre(b.at(0,r,.637),r,.064,paint,true)
      for(const x of food?[-.437,.437]:[0])tyre(g.at(x,r,rear),r,.065,paint,true)
      return
    }
  }
  part(city,root,'车架',[0,0,0],draw)
  const bar=part(city,root,'车把',[0,0,.35+z],g=>grips(g.at(0,0,-.35),paint,food))
  const fork=part(city,bar,'前叉',[0,0,0],g=>forkLegs(g.at(0,0,-.35),paint,r,food))
  const wheel=part(city,fork,'前轮',[0,r,.287],g=>tyre(g,r,moto?.076:.054,paint,false,food))
  const back=wheel.clone()
  back.name='后轮'
  back.position.set(food?.437:0,r,rear)
  root.add(back)
  const twin=food?back.clone():null
  if(twin){twin.position.x*=-1;root.add(twin)}
  const hatch=food?part(city,root,'折叠餐台',[0,.878,-1.283],counter):null
  const steamer=food?part(city,root,'开合笼盖',[0,1.078,-.396],g=>lids(g.at(0,0,-.175))):null
  const stand=food?null:part(city,root,'脚撑',[-.099,.27,-.148],g=>{
    g.rod([0,0,0],[-.13,-.235,-.096],.012,ink,K.car,7)
    g.bevel(-.13,-.246,-.096,.064,.018,.06,ink,K.rubber,.008)
  })
  const outer=levels(city,root,68,g=>draw(g,true))
  return {root:outer,seat:vec(0,.552,-.115+z),pose(steer,spin,_phase,riding,_time,_speed,prop){
    bar.rotation.y=.27*steer
    // Compensate fork trail about the steering pivot. Without this the
    // outside shoulder would sink by up to five centimetres in a turn.
    fork.position.y=riding?-.287*sin(bar.rotation.y)*Math.tan(outer.rotation.z):0
    wheel.rotation.x=back.rotation.x=spin
    if(twin)twin.rotation.x=spin
    if(hatch&&steamer){
      hatch.rotation.x=half*smooth(0,1,a.hatch)
      steamer.rotation.x=.591*smooth(.14,1,a.hatch)
    }
    if(stand)stand.rotation.x=(prop??(riding?1:0))*1.114
  }}
}

export function vehicle(city:City,a:RideAction):RideRig{
  if(a.id==='dirtbike')return dirtRunner(city,a)
  return a.board?deck(city,a):a.id==='cart'?basket(city,a):a.id==='jetski'?jet(city,a):a.id==='row'?dinghy(city,a):scooter(city,a)
}

// The tyres remain at the two contact probes. Spring movement shortens
// the upper fork and rotates the swing arm around the frame, not the rider.
function dirtRunner(city:City,a:RideAction):RideRig{
  const root=new Group(),r=a.spec.radius,axle=.706,base=tunes.dirtbike
  const {tone,trim}=dirt,seat=vec(0,.595,-.111)
  root.name=dirt.name
  function rubberBand(g:Build){
    tyre(g,r-.016,.065,tone)
    for(let i=0;i<24;i++){
      const a=TAU*i/24
      const p=(x:number,v:number,h:number):Pt=>[x,h*cos(v+a),h*sin(v+a)]
      g.quad(p(-.061,-.082,r),p(.061,-.037,r),p(.061,.075,r),p(-.061,.041,r),0x384148,K.rubber)
      for(const s of sides){
        g.quad(p(s*.061,-.082,r),p(s*.068,-.082,r-.041),p(s*.068,.075,r-.041),p(s*.061,.075,r),ink,K.rubber)
        g.quad(p(-.061,.071*s,r),p(.061,.071*s,r),p(.061,.071*s,r-.026),p(-.061,.071*s,r-.026),rubber,K.rubber)
      }
      if(i%2)g.rod(p(.043,.216,.053),p(0,0,.217),.005,silver,enamel,4)
    }
  }
  // Pressed panels carry the rider and a small recessed fuel cap. The
  // raised tail keeps its striped trim when the camera changes LOD.
  function plastics(g:Build,far:boolean){
    const main:[number,number]=[tone,K.car],accent:[number,number]=[trim,K.car]
    shell(g,[[0,.641,.156,.197,.249,.592],[0,.711,.194,.331,.461,.643],
      [0,.819,.198,.369,.484,.621,.137],[0,.848,.197,.358,.464,.63,.137],
      [0,.911,.221,.262,.335,.65,.123],[0,.939,.222,.148,.179,.74,.038]],
      [edge,main,accent,main,main],far?8:18)
    shell(g,[[0,.764,-.147,.202,.629,.462,.036],[0,.789,-.14,.246,.702,.521,.061],
      [0,.803,-.14,.239,.684,.54,.091],[0,.835,-.146,.207,.621,.55,.037],
      [0,.841,-.158,.158,.596,.589,.034]], [main,accent,edge,[rubber,K.rubber]],far?8:16)
    const tail=[[0,.887,-.942],[.076,.93,-.855],[.113,.903,-.717],[.137,.866,-.521],[.1,.799,-.254]]
    const curtain=tail.map(([w,h,z])=>{
      const v=Math.max(w,.012)
      return [[-v,h-.058,z],[-v,h,z],[-.86*v,h+.011,z],[0,h+.02,z],[.86*v,h+.011,z],[v,h,z],[v,h-.058,z]] as Pt[]
    })
    skin(g,curtain,[accent,edge,main,main,edge,accent],false)
    const plate=curtain[0]
    for(let i=1;i<plate.length-1;i++)g.tri(plate[0],plate[i],plate[i+1],trim,enamel)
    g.bevel(0,.849,-.884,.138,.049,.082,ink,K.rubber,.011)
    g.bevel(0,.854,-.92,.116,.038,.031,red,K.lamp,.009)
    if(far)return
    g.post(0,.935,.226,.047,.017,ink,12,K.rubber)
    g.post(0,.948,.226,.043,.009,silver,12,K.car)
    g.box(0,.956,.226,.052,.007,.016,ink,K.rubber)
    for(const s of sides){
      const side=g.at(.154*s,.694,.055,half*s)
      const rows=[[.297,.034,.013],[.197,.104,.029],[.067,.136,.03],[-.161,.159,.027],[-.311,.164,-.026]]
      const shell=rows.map(([z,h,x]):Pt[]=>[[s*z,-.012,x-.019],[s*z,.014,x],[s*z,h*.43,x+.008],
        [s*z,h*.63,x+.005],[s*z,h,x-.004],[s*z,h+.012,x-.044]])
      skin(side,shell,[main,accent,main,accent,main],false)
      for(let j=0;j<4;j++)g.beam([s*.151,.615,.146+j*.037],[s*.162,.716,.186+j*.037],
        .011,.016,j<3?rubber:trim,enamel)
    }
  }
  function draw(g:Build,far=false){
    for(const s of sides){
      const x=s*.126
      g.rod([x,.372,-.181],[x,.427,.195],.024,ink,enamel)
      g.rod([x,.427,.195],[x*.6,.959,.396],.026,ink,enamel)
      g.rod([x*.6,.959,.396],[x,.84,-.364],.023,tone,enamel)
      g.rod([x,.372,-.181],[x,.877,-.193],.028,tone,enamel)
      g.beam([x,.788,-.27],[x*.71,.937,-.817],.098,.046,tone,enamel)
      if(!far){
        const d=g.at(s*.184,.44,.003,s*half)
        d.bevel(0,-.036,0,.112,.029,.127,ink,K.rubber,.009)
        for(let j=-2;j<=2;j++)d.box(.021*j,-.007,0,.011,.007,.117,silver,enamel)
        g.tube([x,.491,-.067],[s*.173,.491,-.067],.109,.092,0x52677b,12,K.car)
        g.tube([s*.171,.491,-.067],[s*.181,.491,-.067],.075,.073,ink,12,K.rubber)
        g.tube([s*.18,.491,-.067],[s*.191,.491,-.067],.055,.039,trim,10,enamel)
        const down=curve([[x*.82,.646,.17],[x,.588,.249],[x,.421,.203],
          [x,.34,.125],[x,.34,-.117],[x,.408,-.204],[x,.508,-.194]],11)
        sweep(g,down,.02,tone,K.car,6)
        g.beam([x,.538,.232],[x,.688,.31],.033,.042,silver,enamel)
        for(let i=0;i<3;i++)g.tube([x,.566+i*.041,.244+i*.021],[x,.566+i*.041,.28+i*.021],.011,.009,ink,6,K.rubber)
      }
    }
    g.bevel(0,.4,.009,.251,.251,.316,ink,K.rubber,.055)
    plastics(g,far)
    if(far){
      for(const s of sides)tyre(g.at(0,r,s*axle),r,.073,tone,true)
      g.rod([0,r,axle],[0,1.174,.351],.057,silver,enamel)
      g.rod([0,r,-axle],[0,.451,-.1],.031,ink,enamel)
      g.beam([0,.837,.371],[0,.818,1.03],.209,.052,tone,enamel)
      g.bevel(0,.861,.445,.262,.229,.087,trim,enamel,.023)
      for(const s of sides)g.rod([0,1.053,.395],[s*.355,1.165,.248],.02,silver,K.car)
      return
    }
    g.tube([-.065,.638,-.291],[-.107,.811,-.82],.057,.072,silver,12,enamel)
    g.tube([-.107,.811,-.82],[-.112,.828,-.87],.061,.035,rubber,10,K.rubber)
    for(let j=0;j<6;j++)g.bevel(0,.517+.028*j,.067,.291,.013,.222,silver,enamel,.006)
    sweep(g,curve([[-.102,.651,.158],[-.145,.662,.114],[-.166,.636,-.085],[-.107,.628,-.206],[-.07,.643,-.325]],9),.029,silver,K.car,7)
    g.rod([-.107,.802,-.801],[-.102,.826,-.825],.075,ink,K.car,10)
    g.bevel(0,.35,.007,.255,.039,.386,silver,enamel,.011)
    g.beam([0,.355,.184],[0,.448,.246],.229,.035,silver,enamel)
    for(const s of sides)g.rod([s*.096,.839,-.407],[s*.058,.819,-.265],.016,ink,enamel)
  }
  const frame=part(city,root,'越野车架',[0,0,0],draw)
  const front=part(city,root,'越野前轮',[0,r,axle],rubberBand)
  const back=front.clone()
  back.name='越野后轮'
  back.position.z=-axle
  root.add(back)
  const arm=part(city,root,'后摇臂',[0,r,-axle],g=>{
    for(const s of sides){
      g.beam([s*.093,0,0],[s*.118,.118,.638],.064,.046,0x61717c,enamel)
      g.beam([s*.094,.027,.049],[s*.11,.122,.421],.021,.011,silver,enamel)
      g.tube([s*.074,0,0],[s*.132,0,0],.026,.022,ink,8,K.car)
      g.tube([s*.126,0,0],[s*.142,0,0],.019,.017,silver,6,K.car)
    }
    g.tube([-.119,.066,.347],[.119,.066,.347],.034,.034,ink,8,K.car)
    for(const y of [-.067,.067])g.rod([.087,y,0],[.137,.113+y*.56,.608],.009,ink,K.rubber)
  })
  const shock=part(city,root,'后悬弹簧',[0,.398,-.359],g=>{
    coil(g,0,0,0,.438,0,0,0xffb62b)
    for(const y of [.01,.368])g.post(0,y,0,.042,.056,ink,10,K.car,.038)
    for(const y of [.064,.349])g.post(0,y,0,.044,.016,brass,10,K.car)
  })
  const fork=part(city,root,'转向前叉',[0,r,axle],g=>{
    for(const s of sides){
      g.rod([s*.092,0,0],[s*.092,.579,-.242],.024,silver,enamel)
      g.rod([s*.092,.259,-.111],[s*.092,.557,-.229],.036,brass,enamel)
      g.beam([s*.097,.013,-.006],[s*.103,.271,-.109],.049,.047,tone,enamel)
      g.tube([s*.078,0,0],[s*.119,0,0],.028,.024,silver,8,K.car)
      for(let j=0;j<4;j++)g.rod([s*.092,.182+.019*j,-.075-.008*j],[s*.092,.196+.019*j,-.082-.008*j],
        .029,ink,K.rubber,7)
    }
    g.bevel(.074,.031,-.119,.041,.086,.064,trim,enamel,.012)
  })
  const upper=part(city,root,'护手与挡泥板',[0,.952,.44],g=>{
    const sections=[[-.08,.1,-.117],[.012,.123,-.083],[.125,.13,-.066],[.248,.126,-.053],
      [.372,.112,-.069],[.468,.101,-.107],[.567,.083,-.127],[.608,.026,-.126]]
    const fender=sections.map(([z,w,y]):Pt[]=>[[-w,y-.045,z],[-w,y-.02,z],[-w*.77,y-.013,z],[-w*.28,y,z],
      [w*.28,y,z],[w*.77,y-.013,z],[w,y-.02,z],[w,y-.045,z]])
    skin(g,fender,i=>[i===5||i===6?trim:tone,K.car],false)
    g.bevel(0,-.112,.012,.254,.298,.076,trim,enamel,.026)
    g.bevel(0,-.072,.054,.213,.141,.031,ink,enamel,.014)
    g.bevel(0,-.064,.067,.192,.117,.031,white,K.lamp,.014)
    g.bevel(0,.087,-.041,.165,.077,.077,ink,K.rubber,.016)
    g.bevel(0,.105,-.081,.111,.043,.016,sky,K.lamp,.005)
    for(const s of sides){
      g.rod([s*.092,-.243,.111],[s*.092,.114,-.038],.038,brass,enamel)
      const grip=g.at(s*.223,.213,-.134,.407*s)
      sweep(g,curve([[0,.101,-.045],[s*.134,.126,-.098],[s*.181,.189,-.114],
        [s*.221,.213,-.132],[s*.327,.213,-.181]],8),.018,silver,K.car,7)
      grip.tube([s*-.016,0,0],[s*.123,0,0],.026,.023,rubber,10,K.rubber)
      grip.tube([s*.104,0,0],[s*.119,0,0],.026,.026,trim,8,K.car)
      grip.rod([s*-.012,0,.024],[s*.086,-.017,.058],.005,silver,K.car,5)
      grip.bevel(s*.033,-.048,.081,.184,.079,.037,trim,enamel,.015)
      grip.beam([s*.127,0,0],[s*.122,-.016,.087],.021,.027,tone,K.car)
      grip.bevel(s*.041,-.041,.098,.13,.051,.015,tone,enamel,.005)
      sweep(g,curve([[s*.184,.198,-.104],[s*.13,.179,.031],[s*.061,.064,.014],
        [s*.079,-.031,.028],[s*.088,-.181,.078]],9),.006,ink,K.rubber,4)
    }
  })
  const outer=levels(city,root,64,g=>draw(g,true))
  const slots=new Map<BufferAttribute,[number[],number[]]>()
  outer.traverse(part=>{
    if(!(part instanceof Mesh))return
    const attr=part.geometry.getAttribute('paint') as BufferAttribute
    if(!attr||slots.has(attr))return
    const buf=attr.array,indices:[number[],number[]]=[[],[]]
    for(let i=0;i<buf.length;i+=4){
      const c=buf[i]<<16|buf[i+1]<<8|buf[i+2]
      if(c===tone||c===trim)indices[c===tone?0:1].push(i)
    }
    slots.set(attr,indices)
  })
  let rise=0,spring=1,paint=tone,accent=trim
  outer.userData.customize=(q:Setup)=>{
    const s=a.spec
    s.start=base.start*q.engine*.01
    s.fast=base.fast*(1+(q.engine-100)*.004)
    s.cruise=base.cruise*(1+(q.engine-100)*.004)
    s.brake=base.brake*q.brake*.01
    s.turn=base.turn*q.steer*.01
    rise=q.rise*.01
    spring=q.spring*.01
    s.height=base.height+rise
    if(paint===q.paint&&accent===q.trim)return
    paint=q.paint;accent=q.trim
    for(const [attr,pair] of slots){
      for(let j=0;j<2;j++)for(const i of pair[j]){
        const n=j?accent:paint
        attr.array[i]=n>>>16;attr.array[i+1]=n>>>8;attr.array[i+2]=n
      }
      attr.needsUpdate=true
    }
  }
  return {root:outer,seat,pose(steer,spin,_phase,riding,_time,speed){
    const down=(a.landing*.071-a.tuck*.039+(riding?.013:0))/spring
    const travel=rise-down
    seat.y=.595+travel
    frame.position.y=travel
    const armAngle=arm.rotation.x=-travel/.647
    const y=r+.066*cos(armAngle)-.347*sin(armAngle),z=-axle+.347*cos(armAngle)+.066*sin(armAngle)
    shock.position.set(0,y,z)
    shock.rotation.x=Math.atan2(-.212-z,.816+travel-y)
    shock.scale.y=Math.hypot(-.212-z,.816+travel-y)/.438
    upper.position.y=.952+travel
    upper.position.z=.44-travel*.38
    upper.rotation.y=fork.rotation.y=steer*(.354-.13*Math.min(1,abs(speed)/15))
    // The fork and wheel share the upper bearing rather than steering
    // around separate pivots. Their hub stays centred on the fork ends.
    const dz=axle-upper.position.z
    const x=dz*sin(fork.rotation.y)
    fork.position.set(x,r-(riding?x*Math.tan(outer.rotation.z):0),upper.position.z+dz*cos(fork.rotation.y))
    front.position.copy(fork.position)
    front.rotation.set(spin,fork.rotation.y,0,'YXZ')
    back.rotation.x=spin
  }}
}
