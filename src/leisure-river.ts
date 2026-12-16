import * as T from 'three'
import {K,type Build} from './geometry'
import {WATER} from './render'
import {PI,TAU,cos,mix,sin,smooth,vec} from './math'
import {turn,rosette} from './ornament'
import {scales} from './leisure-water'
import {Place,ink,jade,cream,red,gold,bronze,cedar,walnut,pair,circle,plaque,type Animate} from './leisure-parts'

function ripple(site:Place){
  const ring=site.part(g=>{
    circle(g,.992,.027,0x81d7d3,K.foam,48,6)
    circle(g,.731,.018,0xe8ecce,K.foam,48)
  })
  const drops=site.part(g=>{
    for(let i=0;i<12;i++){
      const a=TAU*i/12,r=.124+.173*(i%5)/4
      g.oval(r*cos(a),.1+.297*(i%3+1)/3,r*sin(a),.022,.04,.021,0xd2f2eb,K.foam,6,4)
    }
  })
  return (x:number,z:number,age:number)=>{
    ring.visible=age>=0&&age<1.61
    drops.visible=age>=0&&age<.53
    if(!ring.visible)return
    const r=.115+.738*smooth(-.32,1.61,age)
    ring.scale.setScalar(r)
    ring.position.set(x,WATER+.032-.035*smooth(1.06,1.61,age),z)
    if(drops.visible){
      const u=age/.53
      drops.position.set(x,WATER,z)
      drops.scale.set(.37+u,Math.max(.01,sin(PI*u)),.37+u)
    }
  }
}

function fishingRod(g:Build){
  g.tube([0,0,-.258],[0,0,.261],.022,.02,walnut,10,K.wood)
  g.tube([0,0,.26],[0,0,2.49],.017,.005,0x426862,9,K.enamel)
  for(let i=0;i<7;i++){
    const z=.255+.36*i,r=.019-.0018*i
    g.tube([0,0,z],[0,0,z+.035],r,r,i%2?cream:gold,8,K.bronze)
  }
  g.tube([-.032,-.047,.109],[.032,-.047,.109],.054,.054,bronze,12,K.bronze)
  g.tube([-.041,-.047,.109],[-.032,-.047,.109],.032,.032,ink,10,K.panel)
  g.rod([0,0,1.823],[0,-.027,1.823],.004,cream)
}
function catchFish(g:Build,col:number){
  g.oval(0,0,0,.089,.147,.294,col,K.silk,15,9)
  g.oval(0,-.066,.024,.071,.088,.231,0xffefcf,K.silk,13,7)
  for(const s of pair){
    g.oval(.064*s,.047,.17,.016,.024,.026,ink)
    g.oval(.079*s,.056,.18,.006,.008,.006,cream,K.lamp)
    g.tri([.063*s,-.017,.038],[.201*s,-.088,-.138],[.075*s,-.064,-.079],0xeb9a3d,K.silk)
    g.tri([0,0,-.217],[0,s*.153,-.411],[0,0,-.342],col,K.silk)
  }
  g.tri([0,.108,.101],[0,.234,-.137],[0,.099,-.146],0xe9953c,K.silk)
}
export function fishing(site:Place):Animate{
  site.part(g=>{
    turn(g,[[0,.182],[.048,.214],[.396,.248],[.421,.247],[.438,.231],[.428,.198],[.358,.199]],0xb17745,K.wood,24,12)
    g.post(0,.351,0,.199,.011,walnut,20,K.wood)
    for(let j=0;j<7;j++)g.post(0,.046+j*.058,0,.219+j*.006,.02,0xdeaa61,24,K.wood)
    for(let j=0;j<4;j++)g.oval(.117*sin(j*1.85),.367,.122*cos(j*1.85),.031,.046,.034,red)
    plaque(g,0,.159,-.223,.387,.185,'垂钓')
  },.89,.031,.222,true)
  site.solid(.89,.222,.438,.421,.426)
  const stand=site.part(fishingRod,.89,.541,.241)
  stand.rotation.x=-1.136;stand.rotation.y=-.11
  const pole=site.part(fishingRod)
  site.actor.activityAnchor.add(pole)
  pole.visible=false
  const bobber=site.part(g=>{
    turn(g,[[-.136,.019],[-.063,.077],[.03,.079],[.085,.037]],red,K.enamel,12)
    g.post(0,.082,0,.014,.156,cream,9,K.enamel)
    g.post(0,.206,0,.016,.051,gold,9,K.lamp)
  })
  const lineGeo=new T.BufferGeometry()
  const linePoints=new T.Float32BufferAttribute(new Float32Array(17*3),3)
  lineGeo.setAttribute('position',linePoints)
  const line=new T.Line(lineGeo,new T.LineBasicMaterial({color:0xffefd1,transparent:true,opacity:.83,depthWrite:false}))
  line.frustumCulled=false
  site.root.add(line)
  const tip=vec(),splash=ripple(site)
  const fish=scales.map(col=>site.part(g=>catchFish(g,col)))
  return (round,t)=>{
    const r=round?.id==='fish'?round:null
    pole.visible=!!r&&!!r.phase&&!r.finished&&r.poseTime<1.741
    stand.visible=!pole.visible
    if(pole.visible&&r){
      const k=1-smooth(1.55,1.741,r.poseTime)
      pole.scale.setScalar(Math.max(.001,k*smooth(0,.2,r.poseTime)))
      pole.rotation.x=r.phase===4?-.21*r.strain-.04*sin(t*13):0
      pole.rotation.y=r.phase===4?.099*sin(t*4):0
    }
    bobber.visible=line.visible=!!r&&(r.phase===1&&r.age>.76||r.phase>=2&&r.phase<=4)
    if(bobber.visible&&r){
      const u=r.phase===1?smooth(.76,1.54,r.age):1
      const dart=r.phase===4?.39*sin(4*t):.064*sin(2*t)
      const dip=r.phase===3?.37:r.phase===2&&r.age>r.delay-.51?.119*Math.abs(sin(t*11)):0
      const y=mix(1.227,WATER+.049-dip+.035*sin(t*3),u)+1.69*u*(1-u)
      bobber.position.set(-.118+dart,y,mix(2.73,r.distance,u))
      site.root.worldToLocal(pole.localToWorld(tip.set(0,0,2.49)))
      for(let i=0;i<=16;i++){
        const v=i/16,sag=r.phase===4?.73*(1-r.strain):.71
        linePoints.setXYZ(i,mix(tip.x,bobber.position.x,v),mix(tip.y,y+.244,v)-sag*v*(1-v),mix(tip.z,bobber.position.z,v))
      }
      linePoints.needsUpdate=true
    }
    const jump=r&&r.phase===5&&r.landed?r.age:-1
    for(let i=0;i<fish.length;i++){
      const m=fish[i]
      m.visible=!!r&&r.kind===i&&jump>=0&&jump<1.1
      if(m.visible){
        const v=jump/1.1
        m.position.set(-.213+.271*sin(4*v),WATER+2.069*sin(v*PI)-.131,3.65+.769*v)
        m.rotation.set(-.974+1.994*v,.83+.48*sin(27*v),.58*sin(14*v))
      }
    }
    if(jump>=0)splash(-.17,3.65+(jump>1?.769:0),jump>1?jump-1:jump)
    else if(r&&r.phase>=2&&r.phase<=4)splash(bobber.position.x,bobber.position.z,r.phase===4?r.age%.72:r.age)
    else splash(0,0,-1)
  }
}
export function stones(site:Place):Animate{
  site.part(g=>{
    g.bevel(0,.003,0,.529,.123,.404,cedar,K.wood,.023)
    g.bevel(0,.127,0,.552,.048,.427,bronze,K.bronze,.014)
    for(let j=0;j<12;j++){
      const a=j*2.421,r=.041+.14*(j%5)/4
      g.oval(r*cos(a),.18+.031*Math.floor(j/4),r*sin(a),.091,.022,.056,[0x805e51,0x8799a1,0x6b8677][j%3],K.stone,9,5)
    }
    plaque(g,0,.04,-.197,.446,.133,'打水漂')
  },-.811,.029,.229,true)
  const stone=site.part(g=>{
    g.oval(0,0,0,.094,.028,.073,0xc6d5d1,K.stone,13,6)
    g.oval(-.021,.027,.014,.032,.004,.019,0xf6ffed,K.lamp,8,4)
  })
  const splash=ripple(site)
  return round=>{
    const r=round?.id==='skip'?round:null
    stone.visible=r?.phase===3
    if(!r){splash(0,0,-1);return}
    stone.position.set(-.14,WATER+r.height+.055,r.z)
    stone.rotation.y=r.elapsed*18
    stone.rotation.x=.153*sin(13*r.elapsed)
    splash(-.14,r.splashZ,r.splashAge)
  }
}

export function lookout(site:Place):Animate{
  site.part(g=>{
    const f=g.at(.843,.683,.298)
    plaque(f,0,0,0,.669,.237,'山海胜览')
    for(const s of pair)g.bevel(.843+.191*s,.728,.339,.026,.239,.033,bronze,K.bronze,.004)
    const dial=g.at(.843,.973,.379)
    dial.post(0,-.01,0,.172,.027,bronze,24,K.bronze)
    dial.post(0,.017,0,.162,.009,ink,24,K.enamel)
    circle(dial.at(0,.028,0),.149,.008,gold,K.bronze,32,4)
    for(const k of [-1,0,1])dial.at(0,.029,0,k*.661).flat(0,0,.129,.012,.038,gold,K.bronze)
  })
  const brass=site.part(g=>{
    g.beam([0,.034,-.059],[0,.034,.127],.017,.008,red,K.lacquer)
    g.post(0,.034,0,.014,.009,gold,10,K.gold)
  },.843,.973,.379)
  return round=>{brass.rotation.y=round?.id==='view'?-round.x:0}
}

export function bronzeBell(site:Place):Animate{
  site.part(g=>{
    for(const s of pair){
      const f=g.at(.702*s,0,0)
      f.bevel(0,0,0,.257,.179,.664,ink,K.ashlar,.039)
      f.bevel(0,.153,0,.169,1.998,.172,red,K.lacquer,.026)
      for(const h of [.234,.324,1.739,1.883])f.bevel(0,h,0,.196,.053,.198,gold,K.bronze,.008)
      f.beam([0,1.53,0],[-.39*s,2.014,0],.094,.109,cedar,K.wood)
      f.post(0,2.151,0,.105,.096,gold,10,K.bronze,.066)
      f.oval(0,2.249,0,.053,.072,.053,bronze,K.gold)
      for(const a of pair)f.beam([0,.166,.275*a],[0,.73,0],.061,.068,walnut,K.lacquer)
      const lamp=f.at(.197*s,1.713,0)
      lamp.rod([-.125*s,.312,0],[0,.312,0],.024,walnut,K.wood)
      lamp.rod([0,.316,0],[0,.137,0],.008,red,K.silk)
      turn(lamp,[[0,.038],[.032,.071],[.118,.071],[.148,.034]],0xf4b569,K.lamp,12,6)
      for(const y of [-.012,.138])lamp.post(0,y,0,.054,.025,bronze,10,K.bronze)
      for(let j=0;j<8;j++){
        const a=TAU*j/8
        lamp.post(.071*cos(a),.023,.071*sin(a),.004,.106,cedar,5,K.wood)
      }
      lamp.post(0,-.092,0,.019,.082,red,8,K.silk,.005)
    }
    g.bevel(0,1.958,0,1.78,.168,.212,jade,K.lacquer,.028)
    g.bevel(0,2.114,0,1.818,.047,.236,gold,K.gold,.015)
    plaque(g,0,1.968,-.114,.693,.239,'六和钟')
    g.post(0,1.713,0,.04,.271,bronze,12,K.bronze)
  },0,.018,1.085,true)
  site.solid(0,1.085,1.512,2.134,.636)
  const bell=site.part(g=>{
    turn(g,[[-.963,.456],[-.916,.458],[-.866,.43],[-.769,.379],[-.581,.337],[-.359,.309],
      [-.274,.279],[-.226,.185],[-.197,.113],[-.186,.078]],0x89713e,K.bronze,40,10)
    for(const [h,r] of [[-.911,.46],[-.824,.415],[-.544,.343],[-.342,.315],[-.273,.295]]){
      g.post(0,h,0,r,.027,gold,32,K.bronze)
    }
    g.post(0,-.925,0,.462,.006,0xe9ac45,36,K.lamp)
    g.post(0,-.529,0,.344,.006,0xe9ac45,36,K.lamp)
    for(let j=0;j<12;j++){
      const a=g.at(0,0,0,j*TAU/12)
      rosette(a.at(0,-.676,.355),gold,.079,.015,6)
      for(let k=0;k<3;k++)a.oval(0,-.402-k*.044,.321+.004*k,.019,.018,.019,k===1?gold:bronze,k===1?K.lamp:K.bronze)
    }
    g.post(0,-.214,0,.091,.154,gold,12,K.bronze)
    g.bevel(0,-.108,0,.151,.13,.117,bronze,K.bronze,.032)
    g.tube([0,-.745,-.369],[0,-.745,-.408],.084,.073,gold,14,K.bronze)
  },0,1.916,1.085)
  const echo=site.part(g=>circle(g,.89,.014,gold,K.lamp,36,6))
  return round=>{
    const age=round?.id==='bell'?round.echo:9
    bell.rotation.x=-.241*sin(age*6.83)*Math.exp(-1.34*age)
    echo.visible=age<.89
    echo.scale.setScalar(.44+age*.76)
    echo.position.set(0,1.21-.35*age,1.085)
  }
}
