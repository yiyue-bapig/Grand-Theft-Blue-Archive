import type { City } from '../city'
import { Build, K } from '../geometry'
import { C, lantern, lotusMark, railing, sides, stairRails } from '../craft'
import { radialRoof, roof, type RoofStyle } from '../roofs'
import { caisson, eaveBell, foundationPanel, haunch, pier } from './parksJoinery'
import { gateEnds, hearingBay, lanternLattice, pineLookout } from './parksPavilion'
import { PI, TAU, half, sin, cos, clamp, ring, corners, type Pt } from '../math'

const slate:RoofStyle={
  tile:0x414966,edge:0x647188,ridge:0x515c78,light:0xa0afbb,wood:0x483835,trim:0xeac276,gold:true
}
const timber=0x593b33,paint=0x326961,ochre=0xdca45c

// A bay faces local +Z, with a continuous inward-facing bench between posts.
function bay(city:City,g:Build,width:number,height:number,open:boolean,title=''){
  const mid=g.detail(1),near=g.detail(2)
  g.bevel(0,height-.49,0,width+.12,.496,.31,paint,K.lacquer,.032)
  mid.box(0,height-.48,.17,width,.054,.077,ochre,K.gold)
  mid.box(0,height-.066,.17,width,.069,.11,ochre,K.gold)
  mid.box(0,height-.56,0,width,.088,.44,timber,K.wood)
  for(const dir of sides)haunch(g,dir,width,height)
  if(title){
    g.bevel(0,height-1.02,.19,3.08,1.19,.206,timber,K.carving,.047)
    g.sign(0,height-.956,.306,2.94,1.043,title,0xffdb8e,0x1d4144)
    for(const s of sides)lantern(city,g,s*(width*.5-.76),height-.59,.48,.358,0xffac59)
  }
  if(open)return
  railing(g,[-width*.5,.04],[width*.5,.04],0,'wood')
  mid.box(0,1.007,.04,width,.057,.164,ochre,K.wood)
  const w=width-.69
  for(const s of sides){
    g.bevel(s*(w*.5-.31),0,-.32,.175,.435,.474,timber,K.wood,.022)
    near.box(s*(w*.5-.31),.09,-.32,.22,.056,.496,ochre,K.gold)
  }
  for(let i=0;i<4;i++)g.bevel(0,.402,-.635+.161*i,w,.078,.151,i%2?0xb16a43:0xa96846,K.wood,.017)
  g.collider(0,0,-.392,w,.48,.656,'prop','wood').camera=false
  city.action(g,'sit','倚栏坐下',[0,.48,-.51],PI,[0,0,-1.38],1.93)
}

export const hallX=49,hallZ=132,hallFloor=3.08

// Recess a blossom into the exposed end of a through-tenon. The leaves
// slope down towards a dark enamel bed and hold a turned pin at the centre.
function endCap(g:Build,r:number){
  const f=g.detail(2)
  f.tube([0,0,-.02],[0,0,.021],r,r*.967,0x956238,12,K.bronze)
  f.tube([0,0,.02],[0,0,.026],r*.87,r*.824,0x164b45,12,K.enamel)
  for(let i=0;i<6;i++){
    const a=i*TAU/6
    const at=(t:number,k:number,z:number):Pt=>[cos(a+t)*r*k,sin(a+t)*r*k,z]
    const left=at(-.31,.472,.03),right=at(.31,.472,.03)
    const tip=at(0,.768,.028),center=at(0,.182,.038),fold=at(0,.452,.055)
    for(const side of [left,right]){
      f.tri(center,side,fold,0xd59548,K.bronze)
      f.tri(fold,side,tip,0xffdb8b,K.gold)
    }
  }
  f.tube([0,0,.025],[0,0,.057],r*.205,r*.15,0xffdb8b,8,K.bronze)
}

// The road bends slightly north as it goes under this gate. The axis of
// the opening follows that bend, leaving both paving strips unobstructed.
export function kunlunGate(city:City){
  const g=city.g.at(20.14,.1,127.405,-1.366),h=4.59,r=3.17
  const d=g.detail(1),fine=g.detail(2)
  const stone=0x879995,bronze=0xdeaf6a,ink=0x1e3f3a
  const style:RoofStyle={...slate,tile:0x344d53,light:0x88998b,edge:0x466565,ridge:0x416560,trim:0xcc9f57}
  for(const s of sides){
    const f=g.at(s*r,0,0)
    f.bevel(0,-.08,0,.977,.24,.977,stone,K.ashlar,.066)
    pier(g,s*r,0,h,.222,0x714532)
    haunch(g,s,2*r,h)
    for(const dir of sides){
      const t=f.at(0,0,0,dir>0?0:PI)
      t.bevel(0,.051,.477,.354,.28,.491,0x81938e,K.ashlar,.035)
      t.beam([0,.30,.60],[0,1.486,.09],.166,.211,0x875136,K.wood)
      for(const a of sides)t.detail(2).tube([a*.08,.44,.555],[a*.096,.44,.555],.046,.038,bronze,8,K.bronze)
      t.disc(0,.008,.482,.175,.42,'prop','stone').camera=false
      // Stepped corbel, shoulder key and inset tie on each post face.
      const p=t.at(0,h-.757,.236)
      p.bevel(0,0,.078,.612,.166,.416,timber,K.lacquer,.036)
      p.bevel(0,.144,.164,.819,.163,.588,ink,K.enamel,.038)
      p.bevel(0,.287,.181,.961,.088,.625,bronze,K.bronze,.019)
      p.bevel(0,.352,.213,.884,.17,.581,0x88452a,K.wood,.024)
      for(const a of sides){
        p.beam([a*.132,.173,.304],[a*.543,.688,.416],.112,.168,0x19574b,K.lacquer)
        p.beam([a*.184,.159,.403],[a*.579,.641,.506],.031,.043,bronze,K.bronze)
      }
      endCap(p.at(0,.276,.506),.119)
      t.detail(1).bevel(0,1.427,.185,.451,.076,.131,bronze,K.bronze,.017)
      t.detail(1).bevel(0,1.36,.177,.512,.081,.172,ink,K.lacquer,.016)
    }
    const lampX=s*(r-.887)
    d.bevel(lampX,h-.203,.11,.117,.136,1.54,timber,K.lacquer,.023)
    d.rod([lampX,h-.112,.729],[lampX,h-.65,.729],.018,bronze,K.bronze)
    lantern(city,g,lampX,h-.644,.729,.347,0xf08445)
    eaveBell(g.at(s*3.89,0,.927),h+.798)
    f.bevel(0,1.565,.214,.385,1.75,.082,ink,K.lacquer,.027)
    f.sign(0,1.626,.263,.335,1.631,s<0?'风过松间':'月照竹影',0xfadc9d,ink,'vertical')
  }
  g.bevel(0,h-.513,0,7.714,.514,.473,paint,K.lacquer,.053)
  g.bevel(0,h-.623,0,7.435,.114,.541,timber,K.wood,.026)
  for(const dir of sides){
    const f=g.at(0,h,0,dir>0?0:PI)
    for(const y of [-.475,-.094])f.detail(1).box(0,y,.246,7.654,.033,.032,bronze,K.bronze)
    f.bevel(0,-1.203,.295,3.877,1.279,.202,timber,K.carving,.058)
    f.detail(1).bevel(0,-1.131,.394,3.739,1.151,.061,bronze,K.bronze,.024)
    f.sign(0,-1.097,.438,3.638,1.069,dir>0?'昆仑山入口':'竹径归舟',0xffdda0,ink)
    for(const s of sides){
      for(const y of [-1.101,-.047])endCap(f.at(s*1.871,y,.413),.071)
      const trim=f.detail(2)
      for(const x of [2.016,2.85,3.427]){
        for(const v of [-1,1]){
          trim.beam([s*x,-.264,.267],[s*(x+.116),-.268+v*.113,.267],.029,.025,bronze,K.bronze)
          trim.beam([s*(x+.116),-.268+v*.113,.267],[s*(x+.232),-.264,.267],.029,.025,bronze,K.bronze)
        }
      }
      // A small fan of gilt bamboo leaves extends past each plaque corner.
      const x=s*1.97
      const a=f.detail(2)
      a.rod([x,-.457,.263],[x+s*.666,-.146,.263],.016,bronze,K.gold)
      for(let i=0;i<3;i++){
        const u=x+s*(.134+i*.136),y=-.398+.067*i
        a.quad([u,y,.272],[u+s*.095,y+.109,.272],[u+s*.239,y+.169,.272],
          [u+s*.112,y+.053,.272],0xf4d494,K.bronze)
      }
    }
  }
  for(let i=-5;i<=5;i++){
    fine.bevel(i*.653,h+.037,0,.156,.12,2.232,timber,K.wood,.024)
    fine.box(i*.653,h+.048,1.122,.144,.104,.014,bronze,K.bronze)
  }
  // The underside is visible while walking beneath the gate. Set shallow
  // recessed panels between rafters and line their shoulders in gilt.
  for(const s of sides){
    fine.bevel(0,h+.019,s*.986,7.12,.113,.128,ink,K.lacquer,.02)
    fine.box(0,h+.013,s*1.025,7.05,.026,.037,bronze,K.bronze)
    for(let i=-5;i<5;i++){
      const p=fine.at((i+.5)*.653,h,s*.614)
      p.bevel(0,.088,0,.554,.065,.643,0x1d534c,K.enamel,.016)
      p.box(0,.075,0,.04,.02,.623,0xb68343,K.wood)
      p.box(0,.074,0,.523,.02,.037,0xb68343,K.wood)
      p.at(0,0,0,PI*.25).box(0,.058,0,.188,.024,.188,bronze,K.bronze)
      p.post(0,.043,0,.066,.023,0x1b4543,8,K.enamel)
    }
  }
  roof(g,0,h+.355,0,8.61,2.68,1.125,style,.746,.96)
  gateEnds(g,h)
  city.mark('昆仑山入口',g.p(0,.033,0),'山门')
}

export function listeningHall(city:City){
  const base=city.g.at(hallX,.10,hallZ),rise=hallFloor-base.y
  const r=8.35,h=6.38,a=PI/8,halfSide=r*sin(a),edge=r*cos(a)
  const deck=base.at(0,rise,0),d=deck.detail(1)
  const oct=(radius:number)=>ring(0,0,radius,8,a)
  base.slab(oct(r),-.1,rise,C.stone,K.tile,'stone','platform',0x929da5,K.brick)
  base.slab(oct(r+.168),0,.39,C.light,K.stone)
  base.slab(oct(r+.087),.39,.54,0x637384,K.stone)
  base.slab(oct(r+.145),rise-.41,rise-.292,C.shade,K.stone)
  base.slab(oct(r+.205),rise-.292,rise-.008,C.marble,K.stone)
  deck.slab(oct(r-.44),0,.044,0xb08159,K.wood,'wood','platform')
  deck.plate(oct(r-.94),.05,0xa26842,K.wood)
  lotusMark(deck,0,.055,0,2.45,0xecbe71,0x754538)
  deck.disc(0,.044,0,2.52,.032,'platform','wood')
  const colR=r-.63
  for(let i=0;i<8;i++){
    const side=deck.at(0,0,0,i*PI/4)
    const port=i===2||i===6
    hearingBay(side,h,port,i)
    const x=colR*sin(a),z=colR*cos(a)
    const ray=side.at(0,0,0,a)
    pier(ray,0,colR,h,.258,timber)
    bay(city,side.at(0,.046,z),2*x,h-.046,port,port?'听篁亭':'')
    // Paired cantilevers hold the upturned eaves, with bells at the corners.
    ray.bevel(0,h-.21,colR+.38,.4,.32,2.21,paint,K.lacquer,.031)
    ray.detail(1).beam([0,h-.07,colR+.73],[0,h+.87,9.75],.29,.255,timber,K.wood)
    eaveBell(ray.at(0,0,9.94),h+1.08)
    d.at(0,0,0,i*PI/4).box(0,h-.15,3.5,.235,.239,7.1,0x78503d,K.wood)
    if(!port){
      foundationPanel(side.at(0,-rise,edge))
      for(const s of sides){
        side.bevel(s*(halfSide-.26),-rise,edge,.475,rise-.26,.307,0xb6bfc2,K.stone,.043)
        side.detail(1).bevel(s*(halfSide-.26),-rise+.36,edge,.562,.315,.38,C.light,K.stone,.029)
      }
      continue
    }
    const stairs=side.at(0,-rise,edge+3.134)
    stairs.incline(0,0,0,4.7,rise,6.36,C.stone,K.tile,'stone',18)
    stairRails(stairs,4.76,6.34,rise,'marble',6)
    for(const s of sides){
      const rail=stairs.collider(s*2.34,0,0,.202,rise+1.18,6.34,'rail','stone')
      rail.cap=(x,z)=>stairs.y+1.044+rise*clamp(.5-stairs.local(x,z)[1]/6.34,0,1)
      rail.camera=false
    }
  }
  // The raised lantern drum fills the centre of the lower roof entirely.
  radialRoof(deck,0,h+.21,0,10.16,3.11,slate,8,.46)
  deck.slab(oct(5.055),h+.19,h+4.74,timber,K.wood,'wood','wall')
  for(let i=0;i<8;i++){
    const f=deck.at(0,h,0,i*PI/4),s=f.detail(1)
    const z=5.055*cos(a),w=10.11*sin(a)
    f.box(0,3.08,z,w-.22,1.49,.117,paint,K.wood)
    f.box(0,3.24,z+.079,w-.67,1.13,.061,0xffcc7a,K.lamp)
    for(const v of [3.04,4.393])f.box(0,v,z+.129,w+.044,.132,.32,0x986041,K.wood)
    lanternLattice(f,z,w,i)
    s.box(w*.5,2.8,z,.27,1.83,.28,timber,K.wood)
    s.box(w*.5,3.172,z,.292,.103,.296,ochre,K.gold)
  }
  radialRoof(deck,0,h+4.77,0,7.36,4.37,slate,8,.044)
  // The underside can be seen from the benches.
  caisson(deck,h,2.083)
  lantern(city,deck,0,h-.344,0,.626,0xffb453)
  city.mark('听篁亭',[hallX,hallFloor,hallZ],'山亭')
}

export const watchX=-198.6,watchZ=-51.7,watchY=3.82
export function lookout(city:City){
  const g=city.g.at(watchX,watchY,watchZ,PI*.73),h=4.45
  g.slab(corners(8.4,7.48,.41),-.39,.157,0xb17b51,K.wood,'wood','platform',0x808b8f,K.brick)
  g.slab(corners(8.51,7.59,.47),.012,.149,0xdac6a2,K.stone)
  const deck=g.at(0,.158,0)
  deck.plate(corners(7.8,6.88,.4),.009,0x995933,K.wood)
  for(const s of sides){
    for(const u of sides)pier(deck,3.41*u,2.94*s,h,.199,0x773f32)
    bay(city,deck.at(0,0,2.94*s,s===1?0:PI),6.82,h,true,s===1?'望松亭':'')
    bay(city,deck.at(3.41*s,0,0,s*half),5.88,h,false)
  }
  roof(deck,0,h+.28,0,10.6,9.43,3.38,{...slate,tile:0x353f50,trim:0xd3a364},.41,1.14)
  for(const s of sides)for(const t of sides)eaveBell(deck.at(5.12*s,0,4.54*t),h+1.23)
  caisson(deck,h,1.286)
  pineLookout(deck,h)
  lantern(city,deck,0,h-.344,0,.366,0xf99042)
  city.mark('望松亭',[watchX,watchY+.157,watchZ],'山亭')
}
