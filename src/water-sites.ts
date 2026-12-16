import * as T from 'three'
import type {City} from './city'
import {Build,GeometrySet,K} from './geometry'
import {WATER} from './render'
import {PI,TAU,abs,cos,sin,random,tint,vec,type XZ} from './math'

export const seaBed=WATER-8.04,limit=6.66
export const pontoons=[
  {name:'听竹跳台',x:57,z:80,w:5.1,d:5.1,yaw:PI,board:true},
  {name:'青瓷浮台',x:18,z:72,w:3.8,d:3.2,yaw:.86},
  {name:'渔灯浮台',x:-87,z:115.5,w:4.2,d:3.5,yaw:2.2},
  {name:'水帘暗埠',x:135.9,z:-113,w:2.4,d:1.9,yaw:-1.82}
]
export const deckY=WATER+.38,boardY=deckY+4.8
export const sites=[
  {name:'沉玉门',x:24,z:78,pier:1},
  {name:'月牙岩洞',x:-78,z:116,pier:2},
  {name:'水帘深窟',x:133,z:-124,pier:3}
]
export const finds=[
  {name:'青釉莲盏',site:0,x:19,z:80.6,depth:4.8,box:false},
  {name:'鱼纹佩',site:0,x:28,z:77.6,depth:3.4,box:false},
  {name:'玉门宝箱',site:0,x:24,z:74.7,depth:6.55,box:true},
  {name:'潮汐铜镜',site:1,x:-83.4,z:123.7,depth:4.6,box:false},
  {name:'螺钿盏',site:1,x:-75.2,z:116,depth:5.62,box:false},
  {name:'岩洞宝箱',site:1,x:-78,z:113.8,depth:6.46,box:true},
  {name:'蓝萤石',site:2,x:132,z:-113.7,depth:3.4,box:false},
  {name:'水帘宝箱',site:2,x:135.1,z:-126.6,depth:6.25,box:true}
].map(f=>({...f,pos:vec(f.x,WATER-f.depth,f.z)}))

// World-space passage under the existing bedrock. It connects to the
// lake only at the south mouth. The chamber broadens past the throat.
export function inPassage(x:number,z:number){
  return z> -128.65&&z< -116.4&&abs(x-133)<(z< -120?3.7:1.8)
}
export function inFalls(x:number,z:number){
  return abs(x-133)<3.4&&z< -120&&z> -128
}
export function waterMesh(city:City,name:string,draw:(g:Build)=>void,material:T.Material=city.studio.scenery){
  const set=new GeometrySet(city.space,city.studio.atlas,true)
  draw(new Build(set))
  const mesh=new T.Mesh(set.get(0,0,0).finish(),material)
  mesh.name=name
  return mesh
}

const enamel=0x287db3,ivory=0xf7f5dc,gold=0xfab544,timber=0x96624c,stone=0x66929b

function steps(g:Build,y:number,z:number,height:number){
  const f=g.at(0,y,z)
  for(const s of [-1,1]){
    f.post(.396*s,-height,.19,.041,height+.61,gold,7,K.gold)
    f.rod([.396*s,.61,.19],[.396*s,.61,-.16],.043,ivory)
    f.post(.396*s,0,-.16,.036,.616,enamel,6)
  }
  for(let i=.218;i<height;i+=.311)f.box(0,-i,.19,.84,.051,.081,gold,K.gold)
}
function platform(g:Build,p:typeof pontoons[number]){
  const {w,d}=p
  g.bevel(0,-.452,0,w,.385,d,enamel,K.enamel,.084)
  const n=Math.ceil(w/.24)
  for(let i=0;i<n;i++){
    const x=w*((i+.5)/n-.5)
    g.box(x,-.073,0,w/n-.009,.073,d-.079,tint(0xc38e66,.95+.085*cos(i*235)),K.wood)
  }
  for(const s of [-1,1]){
    g.box(0,-.091,s*(d*.5-.03),w,.09,.077,ivory,K.enamel)
    g.box(s*(w*.5-.068),-.081,0,.121,.087,d,ivory,K.enamel)
    const x=s*(w*.5-.205)
    for(const side of [-1,1]){
      const z=side*(d*.5-.212)
      g.post(x,-.62,z,.112,.82,timber,8,K.wood)
      g.post(x,.184,z,.149,.059,ivory,8,K.enamel)
      g.post(x,.242,z,.065,.095,0xb0fdff,7,K.lamp)
      g.post(x,.328,z,.099,.041,gold,8,K.gold)
    }
    g.box(x,-.288,0,.522,.098,d*.74,ivory,K.enamel)
  }
  steps(g.at(.714-w*.5),0,d*.5,1.28)
  if(!p.board)return
  const top=boardY-deckY
  for(const s of [-1,1]){
    for(const z of [-1.57,.197]){
      g.post(s*.73,-.052,z,.089,top,ivory,7,K.enamel)
      g.post(s*.73,.02,z,.119,.354,enamel,7,K.enamel)
    }
    g.rod([s*.73,.11,.197],[s*.73,top-.14,-1.57],.056,enamel)
    g.rod([s*.73,.11,-1.57],[s*.73,top-.14,.197],.056,enamel)
    for(const z of [-1.6,.19])g.post(s*.798,top-.01,z,.045,.79,ivory,6)
    g.rod([s*.798,top+.775,-1.64],[s*.798,top+.775,.28],.053,enamel)
  }
  g.bevel(0,top-.247,-.61,1.81,.226,2.05,enamel,K.enamel,.035)
  g.box(0,top-.148,-2.144,1.075,.128,2.53,ivory,K.enamel)
  g.box(0,top-.029,-1.505,1.07,.029,3.77,0x6bcce0,K.enamel)
  for(let i=0;i<4;i++)g.flat(0,top+.003,-3.27+.115*i,.96,.033,ivory)
  steps(g,top,.415,top)
}

// Only the four walkable surfaces and their rung anchors are permanent.
// Geometry is batched on first approach, then entirely culled at distance.
export function installPiers(city:City){
  return pontoons.map(p=>{
    const {x,z,w,d,board}=p
    const frame=city.g.at(x,deckY,z)
    const body=frame.collider(0,-.451,0,w,.451,d,'platform','wood')
    body.name=p.name
    const ladder=city.action(frame.at(.714-w*.5),'ladder','登上'+p.name,[0,-1.17,d/2+.482],PI,[0,.013,d/2-.448],.94)
    if(board){
      frame.collider(0,4.55,-.61,1.81,.25,2.05,'platform','metal')
      frame.collider(0,4.648,-2.144,1.075,.152,2.53,'platform','metal')
      for(const s of [-1,1]){
        frame.collider(.73*s,0,-.68,.177,4.596,1.95,'wall','metal')
        frame.collider(.798*s,4.8,-.68,.092,.805,1.95,'rail','metal').camera=false
      }
      city.action(frame,'ladder','攀上五米跳台',[0,.058,.865],PI,[0,4.805,-.268],1.23)
    }
    return {p,body,ladder,mesh:undefined as T.Mesh|undefined}
  })
}
export function updatePiers(city:City,piers:ReturnType<typeof installPiers>,x:number,z:number,t:number){
  for(const it of piers){
    const {p,body,ladder}=it
    const d=(x-p.x)**2+(z-p.z)**2
    if(d>=(p.board?132*132:78*78)){
      if(it.mesh)it.mesh.visible=false
      continue
    }
    if(!it.mesh){
      it.mesh=waterMesh(city,p.name,g=>platform(g,p))
      city.studio.scene.add(it.mesh)
    }
    const drift=p.board?0:.026*sin(t*2.14+p.x)+.013*cos(t*3.3+p.z)
    body.top=deckY+drift
    body.bottom=body.top-.451
    ladder.to.y=body.top+.013
    it.mesh.visible=true
    it.mesh.position.set(p.x,body.top,p.z)
  }
}

function shrine(g:Build){
  // Two broken pairs of octagonal columns frame a sunken ceremonial gate.
  g.bevel(0,-.14,0,7.5,.36,4.1,stone,K.stone,.12)
  for(const s of [-1,1]){
    const x=s*2.13
    for(const z of [-1.3,1.3]){
      const h=z<0?4.68:s>0?1.81:2.94
      g.bevel(x,.22,z,1.22,.47,1.16,0x94bcac,K.stone,.072)
      g.post(x,.62,z,.47,h-.63,0x597e8a,8,K.ashlar,.34)
      for(const y of [.71,.92,h-.25,h-.09])g.post(x,y,z,.485-y*.019,.103,gold,8,K.bronze)
      if(z>0)g.oval(x,h,z,.37,.152,.334,0x9edacf,K.stone,7,3,.24)
    }
    g.beam([0,4.98,-1.3],[s*3.8,5.36,-1.3],.69,.42,0x4e706e,K.ashlar)
    g.post(s*2.13,4.31,-1.3,.585,.465,0x769c94,8,K.ashlar)
    for(let i=0;i<3;i++)g.oval(s*(2.67+i*.36),5.33+i*.058,-1.3,.136,.14,.135,0x7effe7,K.lamp,6,4)
    for(let i=0;i<4;i++)g.box(s*1.5,.146-.069*i,2.25+i*.34,2.97,.067,.34,stone,K.ashlar)
  }
  g.box(0,4.39,-1.3,6.85,.56,.588,0x91b7af,K.ashlar)
  for(const s of [-1,1])g.box(0,4.48,-1.3+s*.307,5.76,.087,.094,gold,K.bronze)
  for(let i=0;i<10;i++){
    const a=i*TAU/10
    g.oval(sin(a)*.424,4.845+cos(a)*.424,-.893,.135,.132,.081,0x8dfdec,K.lamp,6,3)
  }
  g.oval(0,4.845,-.92,.354,.354,.13,0x437ab3,K.enamel)
  const rnd=random(711)
  for(let i=0;i<36;i++){
    const a=rnd()*TAU,r=4.11+3*rnd()
    g.at(cos(a)*r,0,sin(a)*r,rnd()*TAU).box(0,-.26,0,.5+rnd(),.32+.36*rnd(),.49+rnd(),stone,K.ashlar)
  }
}

function shell(falls:boolean,rock:(x:number,z:number,rx:number,h:number,rz:number)=>void){
  for(const s of [-1,1]){
    rock(s*4.62,0,.78,4.78,5.8)
    if(falls)rock(s*3.24,6,1.21,4.76,2.34)
    else rock(s*3.21,4.38,1.17,4.9,.75)
  }
  rock(0,-5.39,4.66,4.76,.61)
}
function roof(falls:boolean):[number,number,number,number,number,number]{
  return [0,falls?4.47:4.8,falls?1.42:0,9.8,.644,falls?14.1:10.74]
}

// Physics is installed exactly once, before the first dive step. Neither
// the camera nor scene culling determines which solid walls a diver meets.
export function installReef(city:City){
  for(let i=0;i<sites.length;i++){
    const site=sites[i],g=city.g.at(site.x,seaBed,site.z)
    if(i===0){
      for(const s of [-1,1])for(const z of [-1.3,1.3]){
        g.disc(s*2.13,-.06,z,.497,(z<0?4.68:s>0?1.81:2.94)+.061)
      }
      g.collider(0,4.39,-1.3,6.85,.56,.588)
    }else{
      shell(i===2,(x,z,rx,h,rz)=>g.collider(x,-.18,z,rx*2,h,rz*2))
      g.collider(...roof(i===2))
    }
  }
  for(const o of finds)city.g.disc(o.x,seaBed-.15,o.z,.436,o.pos.y-seaBed-(o.box?.32:.39)+.15)
}

function cavern(g:Build,falls:boolean){
  const rnd=random(falls?278:341)
  const rock=(x:number,z:number,rx:number,h:number,rz:number)=>{
    g.box(x,-.18,z,rx*2,h,rz*2,0x435c73,K.stone)
    for(let j=0;j<Math.ceil(1.25*rx*rz)+2;j++){
      const u=x+(rnd()-.5)*rx*1.8,v=z+(rnd()-.5)*rz*1.81
      const a=.33+rnd()*.621
      g.post(u,-.22,v,a,h+rnd()*.521,tint(0x698694,.7+.39*rnd()),6,K.stone,a*.71)
    }
  }
  shell(falls,rock)
  for(const s of [-1,1]){
    for(let i=0;i<9;i++){
      const z=i-.5-3.55,x=s*(3.3+rnd()*.54),r=.089+rnd()*.219
      const c=i%2===1?0x72dbd5:0x70a9e1
      g.post(x,-.144,z,r,.51+rnd()*.68,c,5,K.enamel,r*.77)
      g.post(x,4.35-r*3,z,r*.167,.17+r*3,0x81e1d8,5,K.ashlar,r)
      g.oval(x,.66,z,.088,.16,.087,0x7dfffb,K.lamp,6,4)
    }
  }
  const top=roof(falls)
  g.box(...top,0x527785,K.stone)
  for(let i=0;i<33;i++){
    const x=(rnd()-.5)*8.9,z=(rnd()-.47)*10.4
    g.oval(x,top[1]+.44,z,.48+1.17*rnd(),.52+rnd()*.41,1.04,0x7094a1,K.stone,6,3,.25)
  }
  for(const s of [-1,1]){
    for(let j=0;j<4;j++){
      const z=falls?7.65-j*.93:4.8-j*.83
      g.post(s*1.72,-.23,z,.156,.821,0x427999,6)
      g.oval(s*1.72,.717,z,.123,.206,.122,0x9dfffb,K.lamp,6,3)
    }
  }
}

export function buildSite(city:City,i:number){
  const s=sites[i]
  return waterMesh(city,s.name,g=>{
    const f=g.at(s.x,seaBed,s.z)
    if(i===0)shrine(f)
    else cavern(f,i===2)
    for(const o of finds)if(o.site===i){
      const y=o.pos.y-seaBed-(o.box?.32:.39)
      const a=g.at(o.x,seaBed,o.z)
      a.post(0,-.43,0,.68,y+.43,0x618999,7,K.stone,.409)
      a.post(0,y-.15,0,.53,.15,gold,7,K.bronze)
      a.post(0,y-.07,0,.54,.056,0x8fffe8,7,K.lamp)
    }
  })
}

export function chest(g:Build){
  g.bevel(0,-.31,0,.896,.112,.633,0x326993,K.enamel,.042)
  for(const s of [-1,1]){
    g.box(0,-.241,s*.291,.896,.358,.056,0x326993,K.enamel)
    g.box(s*.416,-.241,0,.053,.358,.531,0x256088,K.enamel)
    g.box(s*.318,-.297,s*.321,.066,.398,.034,gold,K.gold)
    g.box(-s*.318,-.297,s*.321,.066,.398,.034,gold,K.gold)
    g.box(0,.078,s*.303,.93,.041,.062,gold,K.gold)
    g.box(s*.432,.078,0,.068,.041,.56,gold,K.gold)
  }
  g.box(0,-.29,0,.931,.041,.684,gold,K.gold)
  g.box(0,-.22,0,.772,.046,.537,0x284a62)
}

export function lid(g:Build){
  g.bevel(0,0,.335,.945,.196,.68,0x549ab9,K.enamel,.079)
  g.box(0,.052,.335,.963,.041,.691,gold,K.gold)
  for(const s of [-1,1])g.box(s*.318,.008,.335,.066,.193,.7,gold,K.gold)
  g.box(0,-.109,.697,.143,.191,.044,ivory,K.gold)
  g.oval(0,-.017,.728,.045,.056,.022,0x69fff9,K.lamp)
}

export function treasure(g:Build,id:number){
  if(id===0||id===4){
    const glaze=id===0?0x4dd6c1:0xd7a6fa
    g.post(0,-.177,0,.084,.071,gold,10,K.bronze,.122)
    g.post(0,-.106,0,.123,.165,glaze,10,K.enamel,.243)
    g.post(0,.059,0,.245,.023,ivory,10,K.gold)
    g.post(0,.082,0,.213,.013,0x226293,10,K.enamel)
    for(let i=0;i<8;i++){
      const a=i*TAU/8
      g.at(0,0,0,a).oval(0,.034,.189,.065,.099,.059,i%2?glaze:ivory,K.enamel,6,3)
    }
  }else if(id===1){
    g.oval(.024,0,0,.19,.116,.05,0x6eddb1,K.enamel,10,5)
    for(const s of [-1,1]){
      g.oval(.134,.019,s*.043,.023,.023,.013,0x134567,K.enamel)
      g.beam([-.116,0,0],[-.231,s*.089,0],.05,.062,gold,K.gold)
      g.oval(-.016,.009,.054*s,.05,.079,.009,ivory,K.gold)
    }
    g.post(0,.098,0,.019,.173,0xf27546,6)
    g.oval(0,.266,0,.036,.041,.036,gold,K.gold)
  }else if(id===3){
    g.post(0,-.327,0,.042,.245,gold,8,K.bronze)
    g.tube([0,.066,-.042],[0,.066,.042],.22,.22,gold,14,K.bronze)
    for(const s of [-1,1]){
      g.tube([0,.066,s*.042],[0,.066,s*.051],.178,.177,0xa8feef,14,K.enamel)
      for(let i=0;i<7;i++){
        const a=i*TAU/7
        g.oval(.202*sin(a),.066+.202*cos(a),s*.043,.021,.021,.015,ivory,K.gold,5,3)
      }
    }
  }else{
    g.post(0,-.128,0,.081,.26,0x4ddeda,6,K.enamel,.154)
    g.post(0,.132,0,.154,.176,0xaafff2,6,K.lamp,.005)
  }
  for(let i=0;i<3;i++)g.oval(0,.54+i*.201,0,.041,.08,.041,0xffeb9e,K.lamp,5,3)
}

// Existing quay slabs end three metres below the lake. Continue their
// exposed edges to the lake bed, preserving the passage beneath the falls.
export function shoreFaces(city:City,material:T.Material){
  return waterMesh(city,'湖岸岩层',g=>{
    for(const b of city.space.all){
      if(!b.active||!b.solid||b.bottom>WATER-.55||b.top<WATER-.73||b.bottom<seaBed||
        b.feature!=='ground'&&b.feature!=='wall'||b.hw+b.hd<.93)continue
      if(b.x+b.ex>130.5&&b.x-b.ex<135.5&&b.z-b.ez< -117.5&&b.z+b.ez> -129)continue
      const poly=b.poly??[
        [-b.hw,-b.hd],[b.hw,-b.hd],[b.hw,b.hd],[-b.hw,b.hd]
      ].map(([x,z]):XZ=>[b.x+b.c*x+b.s*z,b.z+b.c*z-b.s*x])
      for(let i=0;i<poly.length;i++){
        const [x,z]=poly[i],[u,v]=poly[(i+1)%poly.length],top=b.bottom+.042
        g.quad([x,seaBed-.21,z],[u,seaBed-.21,v],[u,top,v],[x,top,z],0x577e90,K.stone)
      }
    }
    for(const s of [-1,1])g.box(133+s*10.48,seaBed-.37,-119.54,16.89,5.52,2.7,0x577e90,K.stone)
  },material)
}
