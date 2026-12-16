import { type City } from '../city'
import { Build, K, strip } from '../geometry'
import { C, sides, railing, bench, lotusMark } from '../craft'
import { column, roof, finial } from '../roofs'
import { half, PI, TAU, cos, sin, ring, corners, max, mix, sat, clamp, type Pt, type XZ } from '../math'
import { flight, chevron } from './eastStairs'
import { gold, foil, ochre, jade, lacquer, timber, deep, blue, tile, corbel, lattice, inlay,
  star, veneer, pendant, plaque } from './eastTrim'
import { armillary } from './eastArmillary'
import { guardian } from './eastLion'
import { jamb, portalLeaf, screenWindow, portico } from './eastEntry'
import { councilOffice, councilLanding } from './eastCouncil'
import { meridianGallery, meridianHall } from './eastMeridian'
import {chimes,telescope} from './landmarkFinishes'
import { gateFittings, podium } from './eastMasonry'
import { caseLight, inset } from './detail-cabinet'
import { TowerCab, panelWidth, panelZ } from '../tower-lift'

const gallery=21.6, lobby=3.6
const apothem=14.6, turn=PI/8
const deckR=apothem/cos(turn)

function liftGates(city:City,f:Build,cab:TowerCab,entry:ReturnType<City['action']>,up:boolean){
  const h=3.58,w=panelWidth
  const leaf=(side:number)=>{
    const x=side*w*.5
    const body=f.collider(x,-.009,panelZ,w,h+.026,.115,'gate','metal')
    body.noClimb=true;body.name='六和阁电梯门'
    const mesh=city.moving(f.at(x,0,panelZ),p=>{
      p.box(0,0,0,w,h,.092,deep,K.panel)
      p.box(0,.136,0,w-.124,h-.272,.099,jade,K.enamel)
      for(const z of [-.059,.059]){
        const sideFace=p.at(0,0,z,z<0?PI:0)
        inlay(sideFace,0,h*.5,0,w-.142,h-.29,.024)
        for(const t of [-1,1]){
          const r=sideFace.at(.362*t,0,0)
          r.box(0,.313,0,.018,h-.626,.009,foil,K.gold)
          r.box(0,1.432,0,.041,.716,.016,blue,K.lacquer)
        }
        star(sideFace,0,1.796,.011,.287,gold)
        star(sideFace,0,1.796,.015,.159,blue)
        for(const y of [.453,3.083]){
          sideFace.box(0,y,0,.64,.019,.009,gold,K.gold)
          sideFace.box(0,y+.042,0,.35,.015,.009,foil,K.gold)
        }
      }
      p.box(-side*(w*.5-.023),0,0,.042,h,.115,foil,K.gold)
      p.box(side*.492,.093,0,.023,h-.186,.105,ochre,K.bronze)
    },false)
    mesh.name='六和阁 · '+(up?'观景层':'大厅')+(side<0?'左门':'右门')
    return {body,mesh}
  }
  // Leaves retract between the two opaque skins of each side pocket.
  for(const s of sides){
    const x=s*(w+.615)
    f.collider(x,-.016,panelZ,1.23,h+.026,.34,'wall','metal').noClimb=true
    for(const j of sides){
      const plate=f.at(x,0,panelZ+j*.136,j===1?0:PI)
      plate.box(0,0,0,1.23,h,.065,blue,K.lacquer)
      plate.box(0,.211,.035,.907,h-.422,.043,deep,K.panel)
      inlay(plate,0,h*.5,.063,.866,h-.517,.027,ochre)
      for(const t of sides)plate.box(t*.544,.045,.045,.056,h-.09,.047,gold,K.gold)
      for(let k=0;k<3;k++)plate.box((k-1)*.085,.719,.066,.025,2.07,.018,jade,K.enamel)
    }
    for(const j of sides)f.box(s*(w+.052),.102,panelZ+.195*j,.036,3.325,.031,up?0x79e8d9:0xffda86,K.lamp)
  }
  const left=leaf(-1),right=leaf(1)
  const a=city.action(f,'door','打开电梯门',[0,.075,panelZ+.21],0,[-w*1.5,0,panelZ],2.76)
  a.base=left.mesh.position.clone()
  a.body=left.body;a.object=left.mesh
  cab.station(entry,a,left,right,f.collider(0,-.186,0,4.742,.261,4.742,'platform','metal'))
}

// The cabin runs in a clear five-metre shaft, including the hidden storey
// between the hall and the gallery. Both floors keep an independent landing.
function elevator(city:City,g:Build){
  const shaft=g.at(0,lobby,-6),lift=gallery-lobby
  shaft.block(0,0,-2.5,5.24,lift+5.4,.25,deep,K.panel)
  for(const s of sides){
    shaft.block(s*2.5,0,0,.25,lift+5.4,5.24,blue,K.panel)
    const f=shaft.at(s*2.356,0,0,-s*half)
    for(const z of [-1.9,-.72,.72,1.9])f.box(z,0,0,.057,lift+5.34,.069,gold,K.gold)
    for(let i=0;i<10;i++)f.box(0,2+i*1.94,.018,4.49,.085,.063,i%3===0?foil:0x6d7690,K.lamp)
    shaft.box(s*1.857,0,-2.34,.144,lift+5.3,.14,gold,K.gold)
    shaft.box(s*2.5,0,2.596,.42,lift+5.36,.28,lacquer,K.wood)
    shaft.box(s*2.49,0,2.754,.135,lift+5.36,.066,gold,K.gold)
  }
  // Both stations keep their own pair of sliding doors across the shaft.
  shaft.block(0,5.75,2.47,4.8,lift-5.75,.24,timber,K.wood)
  const sill=.075
  const cab=city.moving(shaft.at(0,sill,0),local=>{
    const f=local.at(0,-sill,0)
    f.box(0,-.24,0,4.654,.249,4.694,blue,K.tile)
    f.flat(0,.014,0,4.51,4.52,gold,K.gold)
    f.flat(0,.023,0,4.44,4.43,0x566678,K.tileDark)
    lotusMark(f,0,.029,0,1.339,foil,0x3f5560)
    for(const s of sides){
      f.box(2.191*s,.828,0,.059,.083,4.54,foil,K.gold)
      for(const j of sides){
        f.post(s*2.186,0,j*2.195,.073,1.029,gold,8,K.gold)
        f.oval(s*2.186,1.02,j*2.195,.106,.131,.106,foil,K.gold,7,3)
      }
    }
    f.box(0,.828,-2.19,4.42,.083,.059,foil,K.gold)
    for(const s of sides){
      f.box(s*2.19,.042,0,.128,.085,4.45,ochre,K.bronze)
      f.box(s*2.19,.128,0,.057,.009,4.36,foil,K.lamp)
    }
  })
  cab.name='六和阁 · 升降轿厢'
  const controller=new TowerCab(city,shaft,cab)
  for(const up of [false,true]){
    const floor=up?lift:0,h=up?5.08:6.72
    const f=shaft.at(0,floor,0)
    const entry=city.action(f,'lift',up?'乘电梯下楼':'乘电梯上观景层',[0,sill,0],0,[0,(up?-lift:lift)+sill,0],3.22)
    entry.object=cab
    liftGates(city,f,controller,entry,up)
    if(!up)f.box(0,-.185,0,4.74,.172,4.74,0x455467,K.tile)
    f.box(0,-.009,2.488,4.77,.027,.324,gold,K.gold)
    f.block(0,3.74,2.517,4.76,h-3.74,.314,lacquer,K.wood)
    f.box(0,3.684,2.55,5.67,.185,.55,gold,K.gold)
    f.box(0,3.581,2.53,4.81,.108,.281,0xffe8ac,K.lamp)
    const d=f.detail(2),q=f.detail(3)
    d.box(0,3.559,2.542,4.851,.033,.312,blue,K.lacquer)
    for(let i=-9;i<=9;i++)d.box(i*.231,3.576,2.53,.024,.112,.31,ochre,K.bronze)
    // Narrow grooves stay entirely on the landing. The moving platform
    // clears the return at Z=2.37 even when fully raised.
    for(let j=0;j<3;j++)d.flat(0,.02,2.416+j*.079,4.668,.023,blue,K.panel)
    f.box(0,.066,-2.317,3.42,3.12,.136,0x304654,K.plain)
    inlay(f,0,1.596,-2.233,3.17,2.86,.042)
    star(f,0,1.672,-2.211,1.04)
    f.box(0,3.351,-2.27,3.73,.069,.113,foil,K.lamp)
    plaque(f.at(0,3.97,2.71),3.3,.873,up?'下行 · 大厅':'上行 · 观景')
    for(const s of sides){
      const a=d.at(s*2.48,1.458,2.93),glow=up?0x72e1c1:0xffcf72
      f.bevel(s*2.48,1.129,2.85,.375,.666,.162,deep,K.panel,.024)
      a.bevel(0,-.301,.012,.32,.602,.039,ochre,K.bronze,.019)
      inset(a,0,-.264,.034,.266,.527,blue,K.lacquer)
      a.tube([0,0,.029],[0,0,.065],.139,.123,foil,14,K.bronze)
      f.oval(s*2.48,1.458,3.003,.103,.103,.05,glow,K.lamp,12,5)
      for(const k of sides){
        const y=up?-.182:.182
        q.beam([0,y,.04],[.062*k,y+(up?.05:-.05),.04],.014,.014,glow,K.lamp)
        for(const m of sides)q.tube([k*.117,.272*m,.026],[k*.117,.272*m,.043],.012,.009,foil,6,K.bronze)
      }
      // Split guide rails with recessed shoes are mounted on the jamb.
      // The gold strip covers the mounting seam behind each rail.
      a.box(0,.323,-.123,.064,1.873,.079,ochre,K.bronze)
      a.box(0,.337,-.084,.021,1.826,.019,foil,K.bronze)
      for(const y of [.472,1.251,2.053])a.box(0,y,-.122,.133,.053,.094,blue,K.panel)
      f.box(s*2.06,0,2.48,.196,3.71,.22,jade)
    }
    city.lamp(f,0,2.982,1.6,2.6)
  }
}

// A brass transit instrument faces the open horizon.
function scope(f:Build){
  const d=f.detail(1)
  for(let j=0;j<3;j++){
    const t=d.at(0,0,0,TAU*j/3)
    t.tube([0,.055,.516],[0,1.201,.076],.044,.066,timber,6,K.wood)
    t.post(0,0,.519,.071,.077,gold,7,K.gold)
  }
  f.disc(0,0,0,.425,1.57,'prop','metal').camera=false
  d.post(0,1.083,0,.114,.307,gold,8,K.gold)
  d.tube([0,1.23,-.625],[0,1.558,.839],.088,.169,ochre,10,K.gold)
  for(const z of [-.66,-.38,.419,.77]){
    const r=z>0?.191:.124
    d.tube([0,1.372+z*.223,z],[0,1.394+z*.223,z+.1],r,r,blue,10,K.plain)
  }
  d.tube([0,1.551,.851],[0,1.559,.885],.16,.16,0x6db8cd,10,K.glass)
  telescope(f)
}

function upperDeck(city:City,g:Build){
  const f=g.at(0,gallery,0)
  // Split the deck along the shaft edges. Neither the passenger nor the
  // following camera crosses an opaque floor on approach to the upper stop.
  const segments=(r:number):XZ[][]=>{
    const p=ring(0,0,r,8,turn),a=r*cos(turn),w=2.364
    return [
      [[w,a],[w,-a],p[6],p[7],p[0],p[1]],
      [[-w,a],p[2],p[3],p[4],p[5],[-w,-a]],
      [[-w,-6+w],[w,-6+w],[w,a],[-w,a]],
      [[-w,-a],[w,-a],[w,-6-w],[-w,-6-w]]
    ]
  }
  for(const poly of segments(deckR))f.slab(poly,-.841,0,0xc2b194,K.tileDark,'tile','platform',blue)
  for(const poly of segments(deckR-.46))f.plate(poly,.012,0x8f6349,K.wood)
  strip(f,ring(0,0,deckR-.76,8,turn),.117,.025,foil,K.gold,true)
  strip(f,ring(0,0,deckR-3.24,8,turn),.107,.023,foil,K.gold,true)
  const edge=apothem*Math.tan(turn)
  for(let i=0;i<8;i++){
    const side=f.at(0,0,0,i*PI/4).at(0,0,apothem-.129)
    const d=side.detail(1)
    side.box(0,-.754,.12,edge*2+.16,.251,.321,gold,K.gold)
    side.box(0,-.364,.145,edge*2+.12,.151,.228,ochre,K.gold)
    if(i===2){
      railing(side,[-edge,0],[-5.218,0],0,'gold')
      railing(side,[-1.944,0],[edge,0],0,'gold')
      chevron(side.at(-3.6,.025,-1.22))
      side.box(-.81,0,-.046,.113,2.12,.13,blue)
      side.box(-.81,1.484,-.046,1.825,.631,.121,jade)
      side.at(-.81,1.521,-.127,PI).sign(0,0,0,1.696,.56,'外梯  ↓',C.white,jade,'plate')
    }else railing(side,[-edge,0],[edge,0],0,'gold')
    side.box(0,4.511,-.831,edge*2-.41,.656,.536,lacquer,K.wood)
    side.box(0,4.591,-.831,edge*2-.39,.101,.575,gold,K.gold)
    for(const x of [-5.62,0]){
      column(side,x,-.98,4.8,.211,blue,gold,0)
      corbel(side.at(x,4.727,-1),1.12)
    }
    d.box(0,5.081,-2.23,edge*2,.223,4.26,timber,K.wood)
    if(i%2===0)pendant(city,side.at(3.07,4.525,-.91),.368)
    if(i===0||i===1||i===7)scope(side.at(-2.844,0,-1.54))
  }
  f.post(0,4.992,0,13.18,.267,blue,8,K.wood)
  f.detail(1).post(0,4.913,2.4,3.33,.11,gold,12,K.gold)
  f.detail(1).post(0,4.872,2.4,3.09,.12,jade,12)
  for(const s of sides){
    bench(city,f,s*6.64,-3.52,-s*half,2.7)
    bench(city,f,s*7.64,3.18,s*.59,2.17)
  }
  lotusMark(f,0,.043,2.518,3.877,foil,0x425360)
  meridianGallery(f)
  city.room(f,22.8,22.8,5.1,'六和阁观景层')
  city.frame('观景层望莲池',f.p(3,1.58,12.98),[36,2,-6],55)
  city.walk([f.xz(-5,7.2),f.xz(3.6,7.3),f.xz(8.6,5.72)],1,false,gallery)
}

// The upper tower has 1,600 visible tile ends. A shallow hexagonal face on
// the fascia gives each one a lip without drawing thousands of hidden backs.
function canopyRing(g:Build,r:number,h:number,apex:boolean){
  const top=apex?.044:.634,w=r*sin(turn),d=r*cos(turn),rise=r*.111
  const curve=(u:number,v:number)=>h*(1-v)**1.52+rise*u**4*v*v
  const outline=ring(0,0,r,8,turn).map(([x,z])=>g.xz(x,z))
  g.space.polygon(outline,g.y-.323,g.y+h+.211,'tile','roof',(x,z)=>{
    const [dx,dz]=g.local(x,z)
    const angle=Math.round(Math.atan2(dx,dz)*4/PI)*PI/4
    const b=sin(angle)*dx+cos(angle)*dz,a=cos(angle)*dx-sin(angle)*dz
    return g.y+.081+curve(clamp(a/max(.001,b*Math.tan(turn)),-1,1),sat((b/d-top)/(1-top)))
  })
  for(let side=0;side<8;side++){
    const f=g.at(0,0,0,side*PI/4),near=f.detail(1)
    const at=(u:number,v:number,y=0,dz=0):Pt=>{
      const s=mix(top,1,v)
      return [u*w*s,curve(u,v)+y,d*s+dz]
    }
    const uv=(u:number,v:number):XZ=>[u*w*mix(top,1,v)/.337,d*(1-top)*v/.479]
    for(let i=0;i<8;i++){
      const a=i/4-1,b=a+.25
      for(let j=0;j<6;j++){
        const v=j/6,t=(j+1)/6
        f.quad(at(a,v),at(a,t),at(b,t),at(b,v),tile.tile,K.roof,
          [uv(a,v),uv(a,t),uv(b,t),uv(b,v)])
        if(i===0){
          f.beam(at(a,v,.088),at(a,t,.088),.371,.264,tile.ridge)
          // Upper glint of the gilded seam. Unlike a full bar this remains
          // a single highlight-width at the farthest survey distance.
          f.quad(at(a-.008,v,.237),at(a-.008,t,.237),at(a+.008,t,.237),at(a+.008,v,.237),gold,K.gold)
        }
      }
      const inner=(u:number):Pt=>[u*w*.68,-.31,d*.68]
      f.quad(at(a,1,-.365),at(b,1,-.365),at(b,1,.015),at(a,1,.015),tile.edge)
      f.quad(at(a,1,-.342,.014),at(b,1,-.342,.014),at(b,1,-.208,.014),at(a,1,-.208,.014),gold,K.gold)
      f.quad(at(a,1,-.365),inner(a),inner(b),at(b,1,-.365),tile.wood,K.wood)
      const pa=at(a,1,-.371),pb=at(a+.024,1,-.371)
      near.quad(pa,inner(a),inner(a+.024),pb,ochre,K.gold)
      for(let q=0;q<5;q++){
        const u=mix(a,b,(q+.5)/5),x=u*w,y=curve(u,1)-.076
        const vertex=(i:number):Pt=>[x+.091*cos(i*PI/3),y+.091*sin(i*PI/3),d+.042]
        near.quad(vertex(0),vertex(1),vertex(2),vertex(3),tile.light,K.plain)
        near.quad(vertex(3),vertex(4),vertex(5),vertex(0),tile.ridge,K.plain)
      }
    }
    const tip=f.at(w,rise,d,turn)
    tip.tube([0,.012,-.454],[0,.24,.129],.203,.151,gold,6,K.gold,false,false)
    tip.tube([0,.234,.114],[0,1.098,.364],.163,.022,gold,6,K.gold,true,false)
    tip.detail(1).tube([0,.243,.105],[0,.587,-.271],.128,.012,foil,6,K.gold)
  }
  g.post(0,-.316,0,r*.741,.347,blue,8,K.wood)
  if(apex)finial(g,0,h,0,2.42,foil)
}

function spire(g:Build){
  // Five flaring tile courses. The chamfered stone/wall faces line up with
  // the eave ridges so the upper building still reads from across the lake.
  for(let i=0;i<5;i++){
    const r=18.57-i*.33,h=27+i*11.83,top=i===4
    const f=g.at(0,h,0)
    canopyRing(f,r,top?7.416:4.077,top)
    if(top){
      f.post(0,7.276,0,1.318,.432,ochre,8,K.gold,.824)
      f.post(0,7.613,0,.868,.281,foil,8,K.gold,.487)
      continue
    }
    const tower=f.at(0,3.68,0),a=r*.619,b=r*.78,wide=2*a*Math.tan(turn)
    tower.slab(ring(0,0,a/cos(turn),8,turn),-.185,8.086,deep,K.plain,'stone','wall',blue)
    tower.slab(ring(0,0,b/cos(turn),8,turn),-.19,.27,ochre,K.gold,'tile','platform',gold)
    for(let j=0;j<8;j++){
      const side=tower.at(0,0,0,j*PI/4).at(0,0,a)
      const d=side.detail(1),m=side.detail(2)
      const rail=side.at(0,0,b-a-.101),rw=2*b*Math.tan(turn)
      veneer(side,0,1.26,.044,wide-.64,4.64,i%2?0x78848e:0x52667b,K.coloredGlass)
      side.box(0,6.515,.21,wide+.13,.954,.712,deep,K.wood)
      side.box(0,6.451,.4,wide+.06,.192,.471,gold,K.gold)
      for(const x of [-wide/2,-wide/4,0,wide/4]){
        side.box(x,.271,.09,.297,6.372,.381,lacquer,K.wood)
        d.box(x,5.374,.12,.351,.136,.427,ochre,K.gold)
      }
      for(const y of [2.75,5.16])d.box(0,y,.112,wide,.13,.251,lacquer)
      rail.box(0,.296,0,rw,.817,.147,blue,K.wood)
      rail.box(0,1.411,0,rw,.192,.232,gold,K.gold)
      rail.box(0,7.199,-.671,rw-.347,.839,.532,lacquer,K.wood)
      rail.box(0,7.271,-.664,rw-.337,.139,.599,ochre,K.gold)
      d.box(0,.74,b-a,rw,.104,.112,ochre,K.gold)
      for(const x of [-rw/2,-rw/4,0,rw/4]){
        rail.box(x,.238,0,.174,1.529,.178,gold,K.gold)
        m.box(x,1.735,b-a-.095,.231,.108,.227,foil,K.gold)
      }
      for(const x of [-rw*.46,0]){
        rail.box(x,.273,-.621,.411,7.226,.384,lacquer,K.wood)
        d.box(x,5.994,b-a-.73,.447,.14,.432,gold,K.gold)
        d.box(x,6.785,b-a-.563,1.486,.28,.901,timber,K.wood)
      }
      if(j%2===0){
        d.box(0,4.19,b-a-.261,1.428,1.427,.27,gold,K.gold)
        veneer(d,0,4.282,b-a-.111,1.267,1.241,deep)
        star(d,0,4.887,b-a-.099,.523)
      }
    }
  }
}

function entry(city:City,f:Build){
  const plate=f.at(0,0,18.4)
  const front=plate.at(0,0,.28)
  const action=city.action(plate,'door','推开六和阁大门',[0,0,0],0,undefined,2.96)
  const leaf=(hand:number)=>{
    const pin=plate.at(2.38*hand,0,0),base=pin.v(0,0,0)
    const object=city.moving(pin,m=>portalLeaf(m,hand))
    const body=plate.collider(hand*1.19,0,0,2.38,4.628,.325,'gate','wood')
    object.name=body.name=hand<0?'六和阁大门 · 左扇':'六和阁大门 · 右扇'
    body.noClimb=true
    return {object,body,base,to:base}
  }
  Object.assign(action,leaf(-1))
  action.pair=leaf(1)
  action.hinge=1
  front.block(0,4.634,-.28,4.86,2.41,.77,lacquer,K.lacquer)
  front.bevel(0,4.608,-.272,5.726,.289,1.094,timber,K.lacquer,.042)
  front.bevel(0,4.866,-.271,5.85,.056,1.165,gold,K.bronze,.011)
  for(const s of sides){
    front.block(s*8.654,0,-.281,12.508,6.986,.752,0xc29152,K.plasterDark)
    front.box(s*8.645,0,-.279,12.524,.58,.78,blue,K.brick)
    screenWindow(front.at(s*4.436,.82,.117),3.222,3.754)
    screenWindow(front.at(s*7.644,.82,.117),1.842,3.754,false,false)
    screenWindow(front.at(s*4.436,.82,-.692,PI),3.218,3.754,true,false)
    for(const x of [8.394,12.348]){
      lattice(front.at(s*x,.82,-.704,PI),3.218,3.754,true)
    }
    for(const x of [2.535,6.417,10.374,14.386]){
      jamb(front.at(s*x,0,0))
      corbel(front.at(s*x,5.891,.211),1.04)
    }
    portico(city,front,s)
    for(const x of [11.7]){
      const bastion=front.at(s*x,0,1.18)
      bastion.block(0,0,0,5.69,13.77,4.28,0xbf8946,K.plasterDark)
      bastion.box(0,0,0,5.81,.683,4.481,blue,K.brick)
      bastion.box(0,6.271,0,5.841,.671,4.481,lacquer,K.wood)
      for(const j of [0,1,-1]){
        const side=bastion.at(0,0,0,j*half).at(0,0,j===0?2.16:2.867)
        if(j===0)screenWindow(side.at(0,1.354,.041),2.89,3.493,false,false)
        else lattice(side.at(0,1.354,.041),2.89,3.493)
        side.box(0,7.86,.121,3.32,4.88,.198,blue)
        lattice(side.at(0,8.293,.209),2.15,4.191)
        for(const t of sides)side.box(1.558*t,6.97,.201,.196,6.14,.236,ochre,K.gold)
      }
      roof(bastion,0,13.64,0,7.57,6.23,2.3,tile,.31,.627)
      finial(bastion,0,16.067,0,.668)
    }
  }
  front.bevel(0,7.126,4.164,16.41,.941,.944,blue,K.lacquer,.054)
  front.bevel(0,7.226,4.161,16.49,.153,1.014,gold,K.bronze,.017)
  front.bevel(0,5.177,-.293,29.2,.293,1.192,lacquer,K.wood,.029)
  front.bevel(0,5.177,-.291,29.3,.078,1.218,gold,K.bronze,.017)
  plaque(front.at(0,5.006,4.612),5.421,1.965,'六和阁')
  gateFittings(front)
  plaque(front.at(0,4.77,-.89,PI),4.303,1.391,'六和阁')
  roof(front,0,8.451,1.524,18.931,9.381,4.339,tile,.722,1.154)
  for(const s of sides)city.lamp(front,2.316*s,2.55,.85,2.28)
}

function bookWall(g:Build){
  const d=g.detail(1),n=g.detail(2)
  g.block(0,0,0,4.977,2.688,.786,deep,K.wood,'prop','wood')
  d.bevel(0,2.667,.411,5.139,.082,.382,timber,K.lacquer,.018)
  caseLight(g.at(0,2.667,.533),4.672)
  for(const s of sides){
    d.box(s*2.429,.011,.431,.117,2.687,.276,timber,K.wood)
    n.box(s*2.429,.121,.569,.03,2.435,.018,ochre,K.bronze)
  }
  for(let i=0;i<5;i++){
    const y=.196+i*.478
    d.box(0,y,.378,5.12,.077,.347,timber,K.wood)
    d.box(0,y+.006,.563,5.09,.033,.027,gold,K.gold)
    for(let j=0;j<16;j++){
      const x=(j-7.5)*.298,h=.275+.109*((3*j+2*i)%5)/4
      const c=[0x9a533f,jade,0xb9ad89,0x587586,0xcc8750][(i*7+j*3)%5]
      const z=.437+.024*cos(i*71+j*7)
      n.box(x,y+.077,z,.229,h,.173,c,K.cloth)
      const s=g.detail(3)
      inset(n,x,y+.235,z+.088,.173,.057,0xf6d497,K.cloth)
      inset(s,x-.012,y+.262,z+.09,.101,.01,deep,K.lacquer)
      inset(s,x+.074,y+.242,z+.09,.014,.044,0xb33732,K.lacquer)
      if(j%3){
        inset(s,x,y+.123,z+.088,.221,.012,ochre,K.bronze)
        inset(s,x,y+h+.03,z+.088,.221,.009,foil,K.bronze)
      }
      if(!(j%4))n.box(x-.143,y+.076,.456,.028,.377,.207,blue,K.lacquer)
    }
  }
}

function hall(city:City,g:Build){
  const f=g.at(0,lobby,0)
  // Broad podium with a twelve-metre landing in front of the doors.
  g.block(0,-.039,5.5,35.2,lobby+.039,41,0x465068,K.tileDark,'platform','stone')
  g.box(0,.124,5.5,35.388,.554,41.188,0x8791a6,K.brick)
  g.box(0,2.984,5.5,35.506,.421,41.237,0xb6becd,K.ashlar)
  podium(g)
  f.flat(0,.009,5.51,34.924,40.71,0x7b8395,K.tileDark)
  strip(f,corners(33.95,40.1,.94).map(([x,z]):XZ=>[x,z+5.5]),.117,.026,foil,K.gold,true)
  f.flat(0,.015,2.314,29.3,31.881,0xc8b59c,K.tile)
  f.flat(0,.023,5.837,5.177,24.37,0x33525c,K.cloth)
  for(const s of sides){
    f.flat(2.407*s,.034,5.85,.072,24.17,foil,K.gold)
    const wall=f.at(s*14.616,0,2.317,half*s)
    wall.block(0,0,0,32.239,7.02,.58,0xd7a65f,K.plaster)
    wall.box(0,.002,0,32.244,.912,.732,blue,K.brick)
    wall.box(0,5.4,0,32.295,1.251,.746,timber,K.wood)
    for(let j=-3;j<=3;j++){
      const x=4.427*j
      lattice(wall.at(x,1.463,.297),3.446,3.295)
      lattice(wall.at(-x,1.463,-.316,PI),3.446,3.295,true)
      wall.box(x+1.995,.22,0,.358,6.49,.948,blue,K.wood)
    }
    for(const z of [-12.6,-6.71,.07,6.51,12.71]){
      column(f,8.75*s,z,6.7,.327,timber,gold,0)
      corbel(f.at(8.75*s,6.41,z),1.311)
    }
    for(const z of [-8.77,1.02])bookWall(f.at(s*13.643,0,z,-s*half))
    for(const z of [8.21,13.8])bench(city,f,s*12.707,z,-s*half,3)
    for(const z of [-9.1,.25,10.71,16.57])pendant(city,f.at(6.3*s,6.462,z),.477)
    const desk=f.at(s*5.743,0,-.15)
    desk.block(0,0,0,3.7,1.102,1.366,timber,K.wood,'prop','wood')
    desk.box(0,1.101,0,3.88,.093,1.433,ochre,K.gold)
    desk.box(0,.371,.69,3.532,.521,.062,jade,K.wood)
    inlay(desk,0,.639,.732,3.303,.39,.034)
    for(let i=0;i<4;i++){
      const b=desk.detail(2).at(-.826,1.201+i*.073,.07,i*.161)
      b.box(0,0,0,.657,.074,.423,i%2===0?deep:timber)
      b.box(0,.013,.025,.628,.049,.393,0xffe9b7)
    }
    desk.post(.84,1.17,0,.176,.052,gold,8,K.gold)
    desk.post(.84,1.18,0,.042,.695,blue,8)
    desk.post(.84,1.768,0,.37,.335,0xffdf90,8,K.lamp,.191)
    const lamp=desk.detail(2).at(.84,1.194,0)
    lamp.post(0,.026,0,.112,.047,ochre,12,K.bronze,.062)
    lamp.post(0,.487,0,.063,.109,ochre,10,K.bronze,.127)
    lamp.post(0,.544,0,.371,.049,timber,8,K.lacquer,.382)
    lamp.post(0,.895,0,.211,.047,jade,8,K.enamel,.182)
    lamp.post(0,.939,0,.073,.046,foil,10,K.bronze,.034)
    for(let k=0;k<8;k++){
      const u=lamp.at(0,0,0,k*TAU/8)
      u.rod([.364,.586,0],[.198,.91,0],.013,ochre,K.bronze,5)
    }
    const chain=lamp.detail(3)
    chain.rod([.228,.561,0],[.228,.349,0],.007,ochre,K.bronze,5)
    chain.oval(.228,.334,0,.023,.037,.023,jade,K.enamel,8,4)
    city.lamp(desk,.84,1.85,0,1.83)
    railing(f,[s*11.428,25.805],[s*17.325,25.805],0,'gold')
    railing(f,[s*17.325,25.805],[s*17.325,-14.812],0,'gold')
    guardian(f.at(s*9.976,0,24.098,-s*.193),-s)
    // Ceiling and its matching occupied upper mass are split around the shaft.
    f.block(s*8.732,6.77,2.285,12.22,1.041,32.52,blue,K.wood,'wall','wood')
    f.block(s*8.365,7.771,0,11.486,9.711,25.351,blue,K.plaster)
  }
  f.block(0,0,-13.684,29.1,7.008,.486,0x8d614b,K.wood)
  for(const s of sides){
    const back=f.at(0,0,-13.937,PI)
    for(const x of [2.62,7.36,12.02]){
      lattice(back.at(x*s,.955,0),3.678,3.62)
      lattice(f.at(x*s,.955,-13.417),3.678,3.62,true)
    }
  }
  for(const [z,d]of [[-11.289,5.306],[7.58,21.91]]){
    f.block(0,6.77,z,5.248,1.025,d,blue,K.wood)
  }
  f.block(0,7.771,4.656,5.248,9.711,16.063,blue,K.plaster)
  f.block(0,7.771,-10.644,5.248,9.711,4.025,blue,K.plaster)
  for(const z of [-12.6,.07,6.51,12.71,17.52]){
    f.box(0,6.216,z,29.03,.572,.492,timber,K.wood)
    f.detail(1).box(0,6.281,z,29.12,.104,.523,gold,K.gold)
  }
  for(const x of [-11.53,-8.74,-5.629,-3.23,3.23,5.629,8.74,11.53]){
    f.box(x,6.402,2.37,.29,.43,31.899,timber,K.wood)
  }
  // Side galleries, recessed blue window panels and gold belt courses.
  for(const i of [0,1,2,3]){
    const wall=f.at(0,0,0,i*half).at(0,0,i%2?14.131:12.69)
    const w=i%2?25.22:28.25
    wall.box(0,7.356,0,w,.653,.344,timber,K.wood)
    wall.box(0,7.91,0,w,.18,.389,gold,K.gold)
    wall.box(0,14.57,.02,w,.981,.233,ochre,K.gold)
    for(let j=-2;j<=2;j++)lattice(wall.at(w*.18*j,9.6,.11),w*.154,3.82)
  }
  flight(g.at(0,0,30.2),16.5,8.4,lobby,21,true)
  entry(city,f)
  councilLanding(city,f)
  councilOffice(city,f)
  elevator(city,g)
  lotusMark(f,0,.054,7.711,5.16,0xf5c579,0x385264)
  armillary(city,f.at(0,.083,7.711))
  meridianHall(f)
  chimes(f)
  city.room(f.at(0,0,2.31),29.25,32.08,6.772,'六和阁大厅')
  city.frame('塔厅浑仪',f.p(-3.56,1.63,14.936),f.p(.42,2.43,6.4),54)
}

export function tower(city:City,g:Build){
  hall(city,g)
  upperDeck(city,g)
  spire(g)
  city.spot(5,g.p(0,0,42.36),g.yaw+PI)
  city.frame('六和阁正门',g.p(2,2.17,41.3),g.p(0,8.269,20.6),54)
}
