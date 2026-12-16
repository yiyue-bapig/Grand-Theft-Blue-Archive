import {K,type Build} from './geometry'
import {PI,TAU,cos,mix,sin,smooth} from './math'
import {turn,rosette} from './ornament'
import {exhibit} from './regions/chamberCases'
import {plushPositions,plushColors} from './leisure-market'
import {Place,ink,jade,cream,red,gold,bronze,walnut,pair,circle,plaque,sash,handwheel,type Animate} from './leisure-parts'

export function restaurant(site:Place):Animate{
  // Use the shop's existing hotpot, dumpling plate and bowl of chilli sauce.
  const focus=site.part(g=>circle(g,.39,.017,gold,K.lamp,36,6))
  const portion=site.part(g=>{
    turn(g,[[0,.079],[.012,.095],[.023,.143],[.047,.155],[.054,.153],[.038,.114],[.024,.079],[.024,0]],cream,K.enamel,20)
    g.post(0,.027,0,.109,.009,0xc3371e,20,K.enamel)
    for(let j=0;j<3;j++){
      const a=j*TAU/3
      g.oval(.057*sin(a),.052,.057*cos(a),.036,.028,.05,0xffe0af)
      g.oval(.057*sin(a),.079,.057*cos(a),.014,.009,.012,0x528342)
    }
    for(const s of pair)g.rod([-.175,.063,.037*s],[.133,.068,.029*s],.006,walnut,K.lacquer)
  })
  return (round,t)=>{
    const r=round?.id==='food'?round:null
    focus.visible=!!r
    portion.visible=!!r
    if(!r)return
    const [x,y,z]=[[1.096,1.305,.837],[-.743,1.041,.811],[-1.421,1.167,.812]][r.choice]
    focus.position.set(x,y+.012*sin(t*2.4),z)
    focus.rotation.y=t*.53
    focus.scale.setScalar([1.11,.85,.68][r.choice])
    portion.position.set(-.111,.903,.724-.18*smooth(0,.38,r.age)*Number(r.taken))
    portion.scale.setScalar(r.trial?.74:1)
  }
}
export function antiquities(site:Place):Animate{
  const stand=site.part(g=>{
    turn(g,[[0,.119],[.018,.123],[.034,.077],[.083,.049],[.114,.092],[.133,.119]],bronze,K.bronze,16)
    g.post(0,.129,0,.15,.023,jade,16,K.enamel)
    g.post(0,.152,0,.145,.012,gold,16,K.bronze)
  },.393,.905,.557)
  const displays=[0,1,2].map(i=>site.part(g=>{
    exhibit(g.at(0,0,0,PI),i,true)
    rosette(g.at(0,.074,-.19,PI),gold,.041)
  }))
  const focus=site.part(g=>circle(g,.375,.018,gold,K.lamp,32,4))
  return (round,t)=>{
    const r=round?.id==='goods'?round:null
    const j=Math.min(r?.turn??0,2)
    stand.visible=!!r&&!r.phase&&!r.finished
    focus.visible=!!r
    focus.position.set((1-j)*1.213,.982,.86)
    focus.rotation.y=t*.51
    displays.forEach((m,i)=>{
      m.visible=!!r&&i===j&&!r.phase&&!r.finished
      if(!m.visible||!r)return
      m.position.set(.393,1.069,.557)
      m.rotation.y=r.angle-r.goal
      m.scale.setScalar(.637)
    })
  }
}

function softToy(g:Build,kind:number){
  const col=plushColors[kind]
  const bunny=kind===0||kind===4,duck=kind===3
  g.oval(0,.093,0,.104,.109,.095,col,K.cloth,12,8)
  g.oval(0,.109,-.047,.083,.084,.063,cream,K.cloth,12,7)
  g.oval(0,.214,-.007,.129,.105,.106,col,K.cloth,14,9)
  for(const s of pair){
    if(!duck){
      if(kind===2)g.tube([.085*s,.268,-.007],[.117*s,.359,-.009],.047,.003,col,7,K.cloth)
      else g.oval(s*.079,.309,-.01,bunny?.038:.048,bunny?.089:.051,.035,col,K.cloth,9,7)
      g.oval(s*.082,.314,-.035,.022,bunny?.054:.023,.014,0xffc6a5,K.cloth,9,6)
    }
    g.oval(s*.107,.126,0,.031,.056,.052,col,K.cloth)
    g.oval(s*.058,.029,-.054,.047,.032,.047,duck?0xe4a13c:col,K.cloth)
    g.oval(s*.046,.219,-.108,.012,.017,.007,walnut,K.rubber)
    g.oval(s*.046+.004,.223,-.114,.004,.005,.003,cream,K.lamp,6,4)
    g.oval(s*.078,.197,-.088,.022,.009,.006,0xed7d77,K.cloth)
    g.oval(s*.027,.134,-.102,.034,.023,.016,red,K.silk)
  }
  g.oval(0,.135,-.118,.013,.013,.01,gold,K.lamp)
  g.oval(0,.197,-.113,duck?.054:.013,duck?.019:.009,duck?.036:.011,duck?0xf59723:walnut,K.cloth)
}
export function arcade(site:Place):Animate{
  const center=1.15
  site.part(g=>{
    g.bevel(0,.061,0,1.894,.687,1.147,red,K.lacquer,.065)
    g.bevel(0,.008,0,1.751,.084,1.07,ink,K.rubber,.019)
    g.bevel(0,.084,-.567,1.769,.552,.037,jade,K.enamel,.012)
    sash(g,0,.351,-.592,1.66,.452)
    g.bevel(0,.723,0,1.864,.067,1.053,0xe5d6b5,K.enamel,.021)
    g.bevel(0,.757,-.524,1.737,.019,.021,0xf8da9d,K.lamp,.004)
    g.bevel(0,.811,.38,1.683,.021,.045,0xf4cf91,K.lamp,.006)
    g.bevel(0,.69,-.603,1.881,.125,.231,bronze,K.bronze,.032)
    g.bevel(0,.654,0,1.9,.051,1.138,gold,K.enamel,.017)
    g.bevel(0,.76,.527,1.864,1.354,.103,0x316678,K.darkGlass,.027)
    g.bevel(0,2.049,0,1.939,.279,1.207,red,K.lacquer,.057)
    g.bevel(0,2.317,0,1.948,.055,1.239,gold,K.bronze,.021)
    g.bevel(0,2.014,0,1.843,.045,1.107,0xffdf96,K.lamp,.013)
    plaque(g,0,2.067,-.615,1.189,.254,'玩偶小铺')
    g.bevel(.555,.132,-.609,.417,.323,.097,ink,K.rubber,.032)
    g.bevel(.555,.101,-.69,.493,.07,.316,red,K.lacquer,.023)
    g.post(-.277,.805,-.619,.023,.129,ink,10,K.panel)
    g.oval(-.277,.953,-.619,.058,.058,.058,red,K.enamel,11,7)
    g.post(-.533,.812,-.632,.069,.044,0xffdb6d,16,K.lamp)
    g.bevel(-.602,.297,-.591,.208,.183,.058,walnut,K.panel,.013)
    g.box(-.603,.411,-.623,.126,.013,.023,gold,K.lamp)
    for(const s of pair){
      const x=s*.89
      g.oval(s*.773,2.193,-.6,.066,.065,.04,0xe9be5c,K.lamp)
      g.bevel(s*.827,.808,.476,.035,1.19,.038,0xffdc9c,K.lamp,.009)
      for(const a of pair){
        g.bevel(x,.687,.511*a,.096,1.43,.095,red,K.lacquer,.012)
        g.bevel(x,.778,.556*a,.033,1.278,.025,gold,K.bronze,.008)
        for(let j=0;j<6;j++)g.oval(x,.856+j*.212,.571*a,.021,.021,.021,cream,K.lamp)
      }
      rosette(g.at(s*.534,1.649,.456,PI),0x66b5af,.316,0,9)
      g.oval(s*.534,1.649,.369,.038,.038,.018,0xffd380,K.lamp)
      g.bevel(x,.781,0,.035,.142,1.024,red,K.enamel,.012)
    }
    for(let i=0;i<15;i++){
      const x=(i-7)*.104
      g.oval(x,.788,.362+.061*sin(i*4),.073,.064,.059,plushColors[i%5],K.cloth)
    }
  },0,0,center,true)
  site.solid(0,center,1.88,2.36,1.17)
  const spin=handwheel(site,.806)
  const toys=plushColors.map((_,i)=>site.part(g=>softToy(g,i)))
  const carriage=site.part(g=>g.bevel(0,0,0,.163,.087,.18,jade,K.enamel,.015))
  const rail=site.part(g=>g.bevel(0,.071,0,1.761,.034,.064,ink,K.panel,.008))
  const cable=site.part(g=>g.post(0,0,0,.012,1,walnut,8,K.rubber))
  const claw=site.part(g=>{
    turn(g,[[0,.091],[.059,.084],[.111,.051],[.117,.023]],bronze,K.bronze,12)
    g.post(0,.047,0,.096,.027,red,12,K.enamel)
  })
  const arms=Array.from({length:3},(_,i)=>{
    const arm=site.part(g=>{
      g.rod([0,0,0],[0,-.121,.114],.016,cream,K.panel)
      g.rod([0,-.121,.114],[0,-.224,.058],.015,cream,K.panel)
      g.oval(0,-.221,.061,.022,.023,.022,ink,K.rubber)
    })
    claw.add(arm)
    arm.rotation.order='YXZ'
    arm.rotation.y=i*TAU/3
    return arm
  })
  return (round,t)=>{
    const r=round?.id==='claw'?round:null
    spin(r)
    const x=-(r?.clawX??.463*sin(t*.77))*.73,z=center+(r?.clawY??.36)*.399
    const y=1.681-(r?.depth??0)*.478
    carriage.position.set(x,1.89,z)
    rail.position.set(0,1.89,z)
    cable.position.set(x,y,z);cable.scale.y=1.932-y
    claw.position.set(x,y,z)
    const age=r?.phase?r.age:0
    const grip=smooth(.79,1.07,age)*(1-smooth(2.31,2.45,age))
    for(const arm of arms)arm.rotation.x=-.45+.595*grip
    toys.forEach((toy,i)=>{
      const pos=(i-(r?.offset??0)+5)%5
      const [u,v]=plushPositions[pos]
      toy.position.set(-u*.73,.796,center+v*.399)
      toy.rotation.y=sin(i*3.82)*.4
      if(r&&r.prize===pos&&r.phase){
        const pull=smooth(.853,1.107,age),drop=smooth(2.35,2.77,age)
        toy.position.set(mix(-u*.73,x,pull),mix(.796,y-.368,pull)*(1-drop)+.171*drop,mix(center+v*.399,z,pull)-.335*drop)
      }
    })
  }
}
