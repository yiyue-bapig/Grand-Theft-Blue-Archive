import type { City } from '../city'
import { Build, K, strip } from '../geometry'
import { sides, bench } from '../craft'
import { cos, sin, PI, half, TAU, random, tint, ring, corners, type Pt, type XZ } from '../math'
import { P, crayons, flower, star, pennants } from './kindergartenArt'
import { steel } from './kindergartenTech'
import { bend, lathe, path, arch, skin } from './kindergartenForm'
import { turn } from '../ornament'
import { teacherDesk, plumStudy } from './kindergartenSchool'
import { schoolDays } from './kindergartenStudy'
import {dayAndNight} from './landmarkFinishes'
import { curtainRail, wateringKit } from './kindergartenCraft'
import type { SchoolShell } from './kindergartenBays'
import { classroomOutside, pocket } from './kindergartenGallery'

// Operable panels retract into the blank left-most section of the adjacent wall.
// The same local coordinate frame is used on the east and courtyard façades.
function schoolDoor(city:City,g:Build){
  pocket(g)
  const a=g.at(0,0,.209)
  const door=city.action(a,'door','推开教室门',[0,0,0],0,[-2.51,0,0],2.03)
  door.base=a.v(0,0,0)
  door.body=a.collider(0,0,0,2.451,2.549,.102,'gate','wood')
  door.object=city.moving(a,d=>{
    // One through-cut moon window with a spun brass reveal, open on both sides.
    const cy=1.393,rx=1.122,ry=1.101,r=.849,n=48
    const rim=(i:number,outer:boolean,z:number):Pt=>{
      const a=TAU*i/n,u=cos(a),v=sin(a),s=outer?1/Math.max(Math.abs(u),Math.abs(v)):.841
      return [u*s*(outer?rx:1),cy+v*s*(outer?ry:1),z]
    }
    for(const s of sides){
      d.bevel(1.159*s,0,0,.139,2.54,.142,P.teal,K.panel,.029)
      const f=d.at(0,0,0,s<0?PI:0)
      for(let i=0;i<n;i++){
        f.quad(rim(i,true,.054),rim(i+1,true,.054),rim(i+1,false,.054),rim(i,false,.054),P.teal,K.panel)
      }
      lathe(f.at(0,cy),[[r,0],[r,.065],[r+.017,.084],[r+.047,.091],[r+.069,.089],[r+.085,.072],[r+.116,.064],[r+.121,.05]],
        (i,j)=>j<2?steel.basalt:j<5?0xe3b66f:P.mint,K.car,n)
      const handle=f.at(s*1.149,1.088,.059)
      const grip:Pt[]=[[0,-.245,0],[0,-.245,.071],[0,-.232,.111],[0,-.198,.129],
        [0,.198,.129],[0,.232,.111],[0,.245,.071],[0,.245,0]]
      bend(handle,grip,.024,P.amber,K.gold,8,false,[1,0,0])
      for(const i of sides){
        handle.tube([0,i*.245,0],[0,i*.245,.043],.049,.037,steel.basalt,10,K.car)
        for(const j of sides){
          const a=f.at(i*1.041,cy+j*1.023,.063)
          a.box(-i*.111,-.012,0,.264,.024,.012,P.lemon,K.gold)
          a.box(0,-j*.237-(j===1?0:.235),0,.022,.253,.013,P.lemon,K.gold)
          a.box(-i*.108,-j*.084,0,.098,.016,.013,P.lemon,K.gold)
          a.box(-i*.059,-j*.093-(j>0?0:.086),0,.016,.103,.013,P.lemon,K.gold)
        }
      }
      f.box(0,.105,.068,2.277,.032,.018,0xd6b77c,K.gold)
      f.box(0,.232,.064,2.244,.053,.021,P.mint)
      for(const m of sides)f.box(m*.852,.127,.069,.393,.076,.027,steel.grey,K.car)
    }
    d.bevel(0,.007,0,2.34,.301,.123,steel.basalt,K.car,.019)
    d.bevel(0,2.441,0,2.35,.104,.128,P.teal,K.car,.021)
    // The central aperture stays clear at eye level. Paired curves at the
    // flanks echo the oval shape without turning the opening into a grille.
    for(const s of sides){
      bend(d,path(13,t=>[s*(.681-.238*sin(t*PI)),cy-.536+t*1.074,0]),.022,P.mint,K.car,6)
      d.rod([s*.664,cy-.553,0],[s*.664,cy+.553,0],.019,P.cream,K.car,7)
      for(const j of sides){
        d.rod([s*.525,cy+j*.294,0],[s*.814,cy+j*.294,0],.016,P.cream,K.car,7)
        d.oval(s*.666,cy+j*.294,0,.033,.033,.032,P.amber,K.gold,7,4)
      }
    }
  })
  const d=g.detail(1)
  for(const s of sides){
    g.box(s*1.26,0,.031,.132,2.636,.347,P.wine,K.wood)
    d.box(s*1.268,.025,-.152,.19,2.61,.043,P.beech,K.wood)
  }
  g.box(0,2.538,.202,2.75,.132,.235,P.wine,K.wood)
  // Both thresholds sit just beyond the edge of the timber deck.
  g.incline(0,-.114,.406,2.398,.114,.578,P.beech,K.wood,'wood').feature='ground'
  d.box(-1.26,2.604,.274,5.199,.054,.094,P.amber)
  d.box(-1.238,.002,.191,4.994,.024,.127,P.metal)
  d.bevel(0,2.598,.334,2.346,.434,.099,P.wine,K.wood,.041)
  d.bevel(0,2.626,.386,2.267,.383,.059,P.lemon,K.gold,.026)
  d.sign(0,2.645,.421,1.651,.341,'梅花园教室',P.wine,P.snow,'plate')
  const inner=d.at(0,0,-.188,PI)
  inner.bevel(0,2.647,0,2.157,.419,.094,P.teal,K.wood,.034)
  inner.sign(0,2.681,.053,1.721,.351,'梅花园教室',P.wine,P.snow,'plate')
  for(const s of sides){
    flower(d,s*.98,2.818,.431,.155,P.rose,P.lemon)
    flower(inner,s*.971,2.857,.067,.107,P.snow,P.lemon)
    g.detail(2).post(s*1.242,.037,-.176,.044,2.49,P.beech,8,K.wood)
  }
}

function fanlight(g:Build,w:number,h:number,z:number,col:number){
  const a=g.at(0,h*.742,z),b=a.detail(1)
  const rx=w*.469,ry=h*.221
  const arc=path(18,t=>[-rx*cos(t*PI),ry*sin(t*PI),0])
  for(let i=0;i<18;i++){
    const p=arc[i],q=arc[i+1]
    a.quad(p,q,[q[0],ry+.104,0],[p[0],ry+.104,0],col,K.wood)
  }
  arch(b,0,0,.016,rx,ry,.038,P.cream,K.car,16)
  for(let i=1;i<6;i++){
    const [x,y]=arc[i*3]
    b.rod([x*.049,y*.049,.006],[x,y,.006],.016,P.cream,K.car,5)
  }
  b.tube([0,0,-.013],[0,0,.041],.117,.106,P.beech,12,K.gold)
  b.tube([0,0,.038],[0,0,.054],.063,.052,P.teal,10,K.car)
}

// Open classroom windows have a real reveal, a glazed transom and no opaque
// texture over the view into the garden. Upper rooms reflect the sky.
export function schoolWindow(g:Build,w:number,h:number,open=false,curtain=false,frame=P.rose,arched=false,shell?:SchoolShell){
  const d=g.detail(1), f=g.detail(2)
  const glassZ=shell?.window(g,w,h)??.043
  if(!open){
    // The lights belong to whole rooms, across every pane of the same window.
    const lit=Math.abs(Math.round(g.x*1.823+g.z*1.214+g.y*2.327))%7<4
    const glass=lit?K.coloredGlass:K.darkGlass
    const pane=(x:number,y:number,z=glassZ):Pt=>[x*w,h*y,z]
    // The bottom reflects the warm courtyard. The cool upper panes pick up
    // the sky under the eave. Use vertex colour to keep the night response.
    const base=lit?0x9daeb0:0x799895,sky=lit?0x608fae:0x457c98
    g.quad(pane(-.5,0),pane(.5,0),pane(.5,1),pane(-.5,1),sky,glass,
      undefined,undefined,[base,base,sky,sky])
    if(h>1.2){
      for(const [start,width] of [[-.391,.102],[-.26,.022]]){
        const glint=(x:number,y:number)=>pane(x+y*.513,y,glassZ+.005)
        const silver=lit?0x88afbf:0x6399a8
        d.quad(glint(start,.034),glint(start+width,.034),glint(start+width,.738),glint(start,.738),
          silver,glass,undefined,undefined,[base,base,silver,silver])
      }
    }
  }else{
    g.box(0,h*.748,-.02,w,h*.243,.054,0x7fbbc7,K.coloredGlass)
    const pane=g.collider(0,0,0,w,h,.133,'wall','metal')
    pane.noClimb=true
  }
  const dep=open?.34:.148
  if(arched||open&&w>2.12)fanlight(g,w,h,open?.119:.111,frame)
  for(const i of sides){
    const x=i*(w*.5-.023)
    g.box(x,-.035,.033,.127,h+.111,dep,frame,K.wood)
    d.box(x,.012,dep*.5+.053,.062,h+.014,.053,P.snow)
    if(open)d.box(x,.036,-.152,.081,h+.017,.063,P.beech,K.wood)
    if(h>1.2){
      d.box(x+i*.089,-.045,-.004,.089,h+.109,.169,0xffc7ad,K.stone)
      f.box(x+i*.079,.074,.102,.047,h-.114,.058,0xffe2bd,K.enamel)
      f.bevel(x,.002,.04,.226,.167,dep+.097,P.cream,K.stone,.026)
    }
    if(curtain){
      // Gathered cloth, tapering toward a small contrasting tieback.
      const c=open?-.271:glassZ+.107
      // The painted ground floor has real, 1.315 m high bookcases and
      // flower pots. A short hem above their lids fits every open bay.
      const hem=open?.504:.041
      const folds=Array.from({length:13},(_,j)=>{
        const t=j/12,k=cos(t*PI*6),wave=(open?-.031:.013)*(k*.5+.5)
        const cloth=(v:number,y:number,z:number):Pt=>[i*(w*.5-.091-v*t),y,c+z+wave]
        return [cloth(.539,h-.036,0),cloth(.531,h*.78,.002),cloth(.387,h*.563,open?.034:.003),
          cloth(.202,open?.914:.77,open?.058:.009),cloth(.276,open?.706:.468,open?.065:.007),
          cloth(.402,hem+.036+.018*k,open?.069:.002),cloth(.411,hem+.018*k,open?.067:0)]
      })
      skin(d,(i>0)!==open?folds:folds.reverse(),(_,j)=>j===5?0xecac67:P.cream,K.cloth)
      const tie=d.at(i*(w/2-.197),open?.861:.713,open?c+.043:c+.023)
      tie.bevel(0,0,0,.259,.093,.081,0xd98467,K.silk,.023)
      tie.detail(2).oval(-i*.069,.039,open?-.045:.043,.035,.037,.017,P.amber,K.gold,6,3)
    }
  }
  const n=Math.max(2,Math.round(w/1.11))
  for(let i=1;i<n;i++){
    const x=w*(i/n-.5)
    g.box(x,0,.059,.062,h,.074,P.cream)
    f.box(x-.012,.045,.104,.021,h-.08,.014,P.snow)
    if(open)f.box(x,.382,-.01,.103,.047,.081,P.amber)
    if(h>1.2){
      const catchPlate=f.at(x,h*.239,.109)
      catchPlate.box(0,-.057,0,.077,.123,.024,0xbe8861,K.bronze)
      catchPlate.tube([0,0,.014],[0,0,.041],.027,.024,0xffca88,7,K.gold)
      catchPlate.rod([0,0,.039],[.074,.021,.039],.018,0xffd492,K.gold,6)
    }
  }
  g.box(0,h*.741,.055,w,.075,.103,frame)
  for(const y of [-.032,h-.05]){
    g.box(0,y,.039,w+.175,.12,dep,frame)
    d.box(0,y+.035,.063+dep*.5,w+.147,.052,.068,P.cream)
  }
  // The narrow east light adjoins a sliding door. Terminate the sill at
  // that jamb so the stone return doesn't intersect the leaf in its pocket.
  const trim=open&&w<2?.176:0
  if(h>1.2)g.bevel(-trim/2,-.127,.135,w+.427-trim,.111,open?.696:.439,P.snow,K.stone,.025)
  else g.box(0,-.127,.135,w+.427,.111,.439,P.snow,K.stone)
  d.box(-trim/2,-.174,.077,w+.232-trim,.056,.357,P.brick)
  g.box(0,h+.068,.108,w+.32,.122,.281,P.cream)
  if(open)d.box(0,h+.061,-.246,w+.36,.091,.097,P.beech,K.wood)
}

function classroomWall(city:City,g:Build,width:number,openings:[number,number,boolean?][]){
  const h=4.1
  const fill=(x1:number,x2:number,y:number,height:number)=>{
    if(x2-x1<.001)return
    const x=(x1+x2)*.5,w=x2-x1
    g.block(x,y,0,w,height,.28,P.wall,K.plaster)
    g.detail(1).box(x,y,-.138,w,height,.019,0xffead2,K.plaster)
    if(y===0){
      g.box(x,.009,.141,w,.626,.053,P.brick,K.brick)
      g.detail(1).box(x,.632,.158,w,.091,.078,P.cream)
      g.detail(1).box(x,.013,-.155,w,.525,.051,0xffd192,K.wood)
      g.detail(1).box(x,.488,-.171,w,.069,.065,P.beech,K.wood)
      g.detail(1).box(x,.001,-.18,w,.086,.068,P.timber,K.wood)
    }
  }
  let prev=-width/2
  for(const [x,w,door]of openings){
    const a=x-w/2,b=x+w/2
    fill(prev,a,0,h)
    if(door){
      fill(a,b,2.578,h-2.578)
      schoolDoor(city,g.at(x))
    }else{
      fill(a,b,0,.88)
      fill(a,b,3.081,h-3.081)
      const window=g.at(x,.88,0)
      schoolWindow(window,w,2.21,true,true,P.teal)
      curtainRail(window,w,2.21,w>3.4&&Math.abs(x)<.5)
    }
    prev=b
  }
  fill(prev,width/2,0,h)
  g.box(0,3.878,-.141,width,.213,.23,P.beech,K.wood)
}

function chalkboard(g:Build){
  const d=g.detail(2),f=g.detail(3)
  d.bevel(0,.788,0,6.51,2.438,.15,P.timber,K.wood,.042)
  d.box(0,.916,.078,6.275,2.219,.052,0x235756)
  d.box(0,.963,.103,6.151,2.113,.017,0x30665e)
  d.bevel(0,.853,.151,6.411,.052,.285,P.beech,K.wood,.019)
  d.bevel(0,.895,.284,6.382,.046,.038,0xe99d65,K.wood,.012)
  for(const s of sides){
    d.bevel(s*3.164,.883,.093,.136,2.238,.097,0xce8b58,K.wood,.023)
    f.box(s*3.097,.914,.115,.014,2.186,.034,0xebbf86,K.bronze)
    f.bevel(s*3.164,3.048,.13,.162,.127,.054,0xdcab7d,K.bronze,.017)
    for(const y of [1.063,3.103])f.tube([s*3.164,y,.133],[s*3.164,y,.166],.019,.016,0x986655,8,K.bronze)
  }
  d.bevel(0,3.103,.093,6.457,.118,.171,0xd4915b,K.wood,.033)
  d.box(0,3.073,.116,6.204,.034,.052,0xf5c598,K.bronze)
  d.sign(-1.273,2.381,.123,2.95,.536,'今天的天空',P.snow,-1,'text')
  const chalk=(pts:XZ[],c:number,r=.017)=>{
    for(let i=1;i<pts.length;i++){
      const [x,y]=pts[i-1],[a,b]=pts[i]
      d.rod([x,y,.138],[a,b,.138],r,c,K.plain,5)
    }
  }
  const loop=(x:number,y:number,r:number,c:number)=>chalk(ring(x,y,r,23).concat([[x+r,y]]),c)
  loop(2.32,2.55,.234,P.lemon)
  for(let j=0;j<12;j++){
    const t=j*TAU/12
    chalk([[2.32+.322*cos(t),2.55+.322*sin(t)],[2.32+.426*cos(t),2.55+.426*sin(t)]],P.lemon)
  }
  for(const i of [0,1,2,3]){
    const r=.687+i*.092
    chalk(Array.from({length:22},(_,j)=>[.695+r*cos(PI*j/21),1.684+r*sin(PI*j/21)]),[P.aqua,P.mint,P.lemon,P.coral][i],.029)
  }
  chalk([[-2.93,1.146],[-2.234,1.794],[-1.866,1.409],[-1.139,2.049],[.251,1.148]],P.mint,.027)
  chalk([[-1.373,1.834],[-1.189,1.741],[-1.056,1.846],[-.895,1.739],[-.764,1.804]],P.snow)
  chalk([[.273,1.139],[1.35,1.388],[2.148,1.318],[2.896,1.542]],P.grass)
  for(let n=0;n<3;n++){
    const x=-.091+n*.41,y=2.493+n*.132
    chalk([[x,y+.052],[x+.095,y],[x+.167,y+.065]],P.snow,.011)
  }
  for(let i=0;i<7;i++){
    const x=-2.216+i*.173
    f.tube([x,.926,.217],[x+.096+.038*sin(i*1.291),.926,.22],.018,.017,i===1?P.snow:crayons[i%6],8)
  }
  f.bevel(2.382,.906,.186,.302,.048,.148,0x524655,K.cloth,.014)
  f.bevel(2.382,.951,.186,.307,.054,.152,P.melon,K.rubber,.017)
  for(let i=-3;i<=3;i++)f.box(2.382+i*.03,1.004,.186,.012,.006,.123,0xf7a36a,K.rubber)
  // A narrow picture rail with a child's folded garland above the board.
  d.box(0,3.741,.038,6.492,.058,.11,0xdfad73,K.wood)
  for(let j=0;j<4;j++){
    const left=-3.135+j*1.568
    const cord=(t:number):Pt=>[left+1.568*t,3.761-.155*sin(PI*t),.135]
    bend(d,path(12,cord),.009,0x996b4e,K.cloth,5)
    for(let i=0;i<5;i++){
      const [x,y,z]=cord((i+.5)/5),a=(j+i)*1.719
      const col=[0xffbf70,0x83cec0,0xff978e,0xfada84,0x98c9d8][(i+j*2)%5]
      const tip:Pt=[x+.026*sin(a),y-.164,z+.018],crease:Pt=[x,y,z+.034]
      d.tri([x-.096,y+.016,z],tip,crease,col,K.cloth)
      d.tri(crease,tip,[x+.096,y-.016,z],tint(col,.86),K.cloth)
    }
  }
}

function cubbies(g:Build,n=7,books=false){
  const d=g.detail(2), f=g.detail(3),width=n*.606,rng=random(11115+n)
  g.collider(0,0,0,width+.07,1.31,.461,'prop','wood').camera=false
  d.box(0,0,-.205,width,1.31,.063,P.timber,K.wood)
  for(let j=0;j<=3;j++)d.bevel(0,.047+j*.403,0,width+.076,.059,.486,j===3?P.beech:P.cream,K.wood,.016)
  for(let i=0;i<=n;i++){
    const x=.606*i-width/2
    d.box(x,.034,0,.046,1.226,.454,P.beech,K.wood)
    if(i===n)continue
    for(let j=0;j<3;j++){
      const a=d.at(x+.303,.106+.403*j,0)
      if(books||rng()<.24){
        const count=4+Math.floor(rng()*4)
        for(let k=0;k<count;k++){
          const h=.222+rng()*.099,c=crayons[Math.floor(6*rng())]
          a.box(-.207+k*.069,.001,.012,.064,h,.306,c,K.wood)
          a.detail(3).box(-.207+k*.069,h-.066,.167,.061,.021,.009,P.snow)
        }
      }else{
        const c=crayons[(i+2*j)%6]
        a.box(0,0,.018,.501,.227,.375,c)
        a.bevel(0,.212,.022,.531,.038,.405,tint(c,1.11),K.rubber,.016)
        a.box(0,.071,.209,.249,.098,.012,P.cream)
        const grip=f.at(x+.303,.224+.403*j,.223)
        grip.box(0,-.014,0,.134,.022,.015,P.timber)
        for(const s of sides)grip.tube([s*.098,0,-.013],[s*.098,0,.003],.012,.011,0xce8e5e,6,K.bronze)
      }
    }
  }
}

function pot(g:Build,x:number,y:number,z:number,c:number){
  const d=g.at(x,y,z).detail(2)
  d.post(0,0,0,.144,.253,c,10,K.plain,.207)
  d.post(0,.232,0,.218,.053,tint(c,1.15),10)
  d.post(0,.28,0,.189,.013,P.timber,10)
  // Fold each leaf around an arched midrib. The rosette grows upwards,
  // then turns outwards towards the light beyond the casement.
  for(let i=0;i<10;i++){
    const a=2.399963*i+x*.97,stem=i<6?.236:.143
    const base:Pt=[0,.292,0]
    const h=.397+.035*sin(2.197*i)+(i<6?0:.092)
    const point=(t:number,v:number,lift:number):Pt=>[
      stem*t*cos(a)-v*sin(a),.292+(h-.292)*t+lift,stem*t*sin(a)+v*cos(a)]
    const tip=point(1,0,i<6?-.034:.068)
    const col=i%3===0?0x479970:i%3===1?0x88bf64:0x5fa877
    for(const side of sides){
      const b=point(.331,.064*side,.058),e=point(.716,.052*side,.049)
      const spine=point(.52,0,.061)
      const shade=tint(col,side<0?1.091:.899)
      d.tri(base,b,spine,shade,K.leaf)
      d.tri(spine,b,e,shade,K.leaf)
      d.tri(spine,e,tip,tint(shade,1.112),K.leaf)
    }
  }
}

function artTable(g:Build,index:number){
  const f=g.detail(2),d=g.detail(3)
  const c=[P.mint,P.lemon,P.blue][index]
  g.disc(0,0,0,.842,.613,'prop','wood').camera=false
  d.plate(ring(0,0,.787,24),.008,0xe3b681)
  turn(f,[[.496,0],[.496,.79],[.5,.823],[.515,.844],[.539,.852],[.577,.852],
    [.598,.847],[.611,.837],[.615,.818],[.612,.803]],c,K.enamel,32)
  f.post(0,.581,0,.816,.036,0xffe1ae,32,K.wood)
  for(let i=0;i<4;i++){
    const a=g.at(0,0,0,half*i+.231*index),b=a.detail(2)
    b.post(0,0,.576,.051,.501,P.timber,10,K.wood,.062)
    b.post(0,0,.576,.069,.091,c,10,K.rubber,.064)
    b.post(0,.086,.576,.063,.024,0xffd8a0,10,K.enamel)
    b.post(0,.433,.576,.071,.063,P.beech,10,K.wood,.099)
    const s=b.at(0,0,1.153)
    s.disc(0,0,0,.237,.326,'prop','wood').camera=false
    s.detail(3).plate(ring(0,0,.223,14),.009,0xd9aa79)
    const seat=crayons[(index+i)%6]
    for(let n=0;n<3;n++){
      const leg=s.at(0,0,0,TAU*n/3)
      leg.tube([0,.019,.177],[0,.273,.129],.026,.034,P.beech,8,K.wood,false)
      leg.post(0,.005,.177,.03,.034,tint(seat,.72),8,K.rubber)
    }
    turn(s,[[.248,0],[.248,.195],[.253,.212],[.262,.226],[.275,.233],[.296,.233],
      [.311,.226],[.32,.209],[.324,.19],[.324,.135],[.319,0]],seat,K.enamel,16)
    if(i!==index){
      const p=b.at(0,.622,.544,(i-1)*.093)
      p.flat(0,0,0,.419,.318,P.snow)
      p.flat(0,.003,.086,.362,.039,P.mint)
      p.plate(ring(.123,-.076,.044,12),.004,P.lemon)
      if((i+index)%2){
        p.tri([-.157,.005,.083],[-.032,.005,.083],[-.103,.005,-.059],P.blue)
        p.tri([-.011,.005,.071],[.046,.005,.071],[.019,.005,-.056],P.grass)
      }else{
        p.flat(-.053,.004,.034,.102,.091,P.peach)
        p.tri([-.145,.006,-.01],[.036,.006,-.01],[-.049,.006,-.098],P.coral)
        p.flat(-.054,.006,.055,.032,.05,P.timber)
      }
      const crayon=p.detail(3).at(.091,.016,.119,.232*i)
      crayon.tube([-.091,0,0],[.065,0,0],.013,.013,crayons[(i+index)%6],7,K.enamel)
      crayon.tube([.065,0,0],[.095,0,0],.013,.003,P.cream,7,K.wood)
      crayon.tube([-.071,0,0],[-.042,0,0],.014,.014,P.peach,7,K.cloth)
    }else{
      const p=b.at(0,.619,.517,-.202*index-.049)
      p.bevel(0,0,0,.406,.037,.318,0x60989f,K.cloth,.011)
      p.box(0,.037,0,.392,.041,.308,P.snow)
      p.bevel(0,.078,0,.405,.013,.318,crayons[(index+2)%6],K.cloth,.006)
      p.flat(.023,.094,0,.253,.169,P.cream)
      for(let k=-2;k<=2;k++)p.detail(3).rod([-.165,.095,k*.054],[-.212,.09,k*.054],.007,0xeec47c,K.gold,5)
      // Folded paper boat standing on the sketchbook.
      const boat=p.at(.024,.096,.004,.18)
      for(const j of sides){
        const q=boat.at(0,0,0,j>0?0:PI)
        q.quad([-.067,0,.024],[.067,0,.024],[.141,.061,0],[-.141,.061,0],0xe3f1e3,K.cloth)
        q.tri([-.084,.031,0],[.084,.031,0],[0,.146,.005],P.snow,K.cloth)
        q.tri([-.067,0,.026],[0,.061,.002],[.012,.061,.002],0xa1c9b7,K.cloth)
      }
    }
  }
  f.post(0,.615,0,.108,.186,c,11)
  d.post(0,.793,0,.112,.019,P.cream,11)
  for(let i=0;i<9;i++){
    const t=i*TAU/9,tip:Pt=[.153*cos(t),.916+.066*cos(5.038*i),.139*sin(t)]
    d.tube([.043*cos(t),.714,.043*sin(t)],tip,.014,.014,crayons[i%6],6)
    d.tube(tip,[tip[0]*1.107,tip[1]+.036,tip[2]*1.107],.015,.002,P.cream,6)
  }
}

function outdoorLockers(g:Build){
  const f=g.detail(1),d=g.detail(2),n=7,w=3.521
  g.collider(0,0,0,w,.843,.459,'prop','metal').camera=false
  f.box(0,0,0,w-.126,.112,.396,steel.basalt,K.panel)
  f.box(0,.096,-.173,w,.729,.097,steel.zinc,K.panel)
  for(let j=0;j<3;j++)f.box(0,.108+j*.345,0,w,.046,.459,steel.white,K.panel)
  for(let i=0;i<=n;i++){
    const x=w*(i/n-.5)
    f.box(x,.112,0,.032,.714,.441,steel.white,K.panel)
    if(i===n)continue
    for(let j=0;j<2;j++){
      const a=d.at(x+.251,.154+j*.345,0)
      const col=crayons[(i+4*j)%6]
      if((i+2*j)%3!==2){
        a.box(0,.008,.194,.452,.278,.062,i%3?steel.shell:0xf4d6bc,K.panel)
        a.box(0,.152,.229,.119,.029,.018,steel.grey)
        a.box(-.145,.221,.228,.094,.033,.015,col)
        for(const k of [-1,0,1])a.box(k*.081,.042,.229,.067,.013,.009,steel.grey)
      }else{
        for(const s of sides){
          a.oval(s*.094,.074,.062,.081,.072,.144,col,K.rubber,8,4)
          a.oval(s*.094,.025,.062,.086,.029,.151,steel.white,K.rubber,8,4)
          a.post(s*.094,.076,-.004,.074,.157,col,8,K.rubber)
          a.post(s*.094,.197,-.004,.078,.035,P.cream,8)
          a.post(s*.094,.229,-.004,.062,.006,steel.grey,8)
        }
      }
    }
  }
  pot(g,1.389,.845,-.014,P.mint)
  wateringKit(g)
  // A sun hat waiting to be collected.
  d.post(-1.199,.844,.02,.205,.027,0xffd078,18)
  d.oval(-1.199,.879,.02,.149,.107,.149,0xffdc88,K.cloth,14,6)
  d.post(-1.199,.879,.02,.152,.037,P.coral,14,K.cloth)
}

function drawings(g:Build){
  const d=g.detail(2)
  d.bevel(0,.972,0,3.051,1.673,.089,P.beech,K.wood,.038)
  d.box(0,1.048,.046,2.918,1.511,.022,0xc3895e,K.cloth)
  for(const s of sides){
    d.bevel(0,1.768+.779*s,.048,3.014,.075,.075,0xf0b67e,K.wood,.019)
    d.bevel(s*1.471,1.061,.048,.088,1.508,.064,0xf0b67e,K.wood,.018)
    for(const y of [1.094,2.526])d.tube([s*1.465,y,.076],[s*1.465,y,.094],.019,.017,0xcb8558,7,K.bronze)
  }
  d.sign(0,2.737,.072,1.611,.385,'小小画展',0xa35249,-1,'text')
  for(const s of sides){
    const k=d.at(s*1.106,2.922,.075)
    for(let j=0;j<5;j++){
      const a=j*TAU/5
      k.oval(.085*cos(a),.085*sin(a),.018,.067,.067,.023,j%2?P.trim:P.lemon,K.cloth,8,4)
    }
    k.oval(0,0,.023,.057,.057,.037,P.melon,K.enamel,8,4)
  }
  for(let i=-1;i<=1;i++){
    const p=d.at(i*.909,1.285+(i%2)*.057,.068)
    const sky=[0xafe0ea,0xf6b2a2,0xf8e4bd][i+1]
    p.box(0,0,0,.813,1.043,.019,P.snow)
    p.box(0,.14,.012,.721,.829,.015,sky)
    p.tube([.201,.807,.021],[.201,.807,.028],.087,.087,P.lemon,12)
    for(const s of sides){
      const z=s===1?.033:.029
      p.tri([-.347,.159,z],[s*.202,.602,z],[.349,.159,z],s===1?0x58a08f:0x80b783)
      p.box(s*.213,.072,.024,.139,.013,.014,crayons[2+i])
    }
    if(i===1){
      flower(p,0,.497,.079,.208,P.cream,P.melon)
    }else if(i===0){
      p.box(0,.157,.038,.704,.213,.011,0x74bac9)
      p.quad([-.129,.226,.049],[.098,.226,.049],[.184,.324,.049],[-.199,.324,.049],P.melon,K.cloth)
      p.rod([-.022,.309,.052],[-.022,.762,.052],.012,P.timber,K.wood,6)
      p.tri([-.04,.371,.062],[-.04,.718,.062],[-.226,.371,.062],P.snow,K.cloth)
      p.tri([.001,.357,.062],[.203,.357,.062],[.001,.69,.062],0xffd480,K.cloth)
      for(let j=0;j<5;j++)p.box(-.289+.142*j,.188+.025*sin(j*2.135),.056,.097,.013,.006,P.snow)
    }else{
      p.box(-.036,.196,.042,.235,.269,.017,P.cream)
      p.tri([-.221,.462,.062],[-.042,.639,.062],[.144,.462,.062],P.coral)
      p.box(-.017,.196,.065,.074,.121,.009,P.timber)
      p.box(-.116,.328,.065,.066,.071,.009,P.aqua)
    }
    p.tube([0,1.011,.014],[0,1.011,.056],.044,.038,crayons[2+i],10,K.enamel)
    p.oval(0,1.011,.047,.036,.036,.027,crayons[2+i],K.enamel,8,4)
  }
}

function trainSet(g:Build){
  const d=g.detail(2),f=g.detail(3)
  d.plate(corners(6.098,3.016,.482),.014,0xeb9557)
  d.plate(corners(5.955,2.893,.447),.021,0xffddb1)
  d.plate(corners(5.742,2.678,.421),.028,0x81ccc1)
  const p=(a:number):XZ=>[2.145*cos(a),.86*sin(a)]
  for(let i=0;i<44;i++){
    const t=TAU*i/44,[x,z]=p(t)
    d.at(x,0,z,Math.atan2(2.145*sin(t),.86*cos(t))).box(0,.033,0,.352,.033,.067,P.timber,K.wood)
  }
  for(const s of sides)strip(d,ring(0,0,2.143+.125*s,48,0,.86+.125*s),.025,.07,P.navy,K.line,true)
  for(let i=0;i<4;i++){
    const t=1.16+i*.307,[x,z]=p(t),b=d.at(x,.074,z,Math.atan2(.86*cos(t),2.145*sin(t)))
    b.box(0,.077,0,.499,.069,.29,P.teal)
    for(const s of sides)for(const j of sides)b.tube([s*.147,.081,j*.125],[s*.147,.081,j*.169],.079,.079,P.navy,11)
    if(i===0){
      b.box(-.121,.141,0,.217,.243,.273,P.coral)
      b.box(-.121,.391,0,.271,.041,.318,P.lemon)
      b.box(.117,.141,0,.251,.134,.237,P.coral)
      b.post(.156,.257,0,.045,.129,P.navy,7)
      b.post(.156,.354,0,.067,.037,P.navy,7)
    }else b.box(0,.146,0,.461,.127,.268,crayons[i])
  }
  for(let i=-1;i<=1;i++){
    const a=f.at(i*.462,0,0,i*.242)
    a.box(0,.033,0,.332,.261,.298,crayons[i+2])
    for(const s of sides)a.beam([s*.207,.288,0],[0,.476,0],.344,.043,P.coral)
  }
}

function globeLights(city:City,g:Build){
  const d=g.detail(2)
  for(const z of [-3.2,3.32]){
    for(const x of [-8,-2,4,9]){
      const b=d.at(x,0,z)
      b.post(0,3.645,0,.021,.379,0x866455,8,K.bronze)
      turn(b,[[3.912,.031],[3.96,.064],[3.981,.114],[4.014,.165],[4.065,.165]],0xe1b37b,K.wood,12)
      // Spun enamel pendant with a rolled lip and one opal glass diffuser.
      turn(b,[[3.156,0],[3.159,.079],[3.175,.148],[3.204,.223],[3.249,.28],
        [3.308,.327],[3.364,.345],[3.407,.344]],0xffedc7,K.lamp,20)
      turn(b,[[3.397,.328],[3.347,.391],[3.331,.431],[3.344,.448],[3.365,.449],
        [3.389,.419],[3.514,.266],[3.566,.164],[3.579,.091]],x===-2||x===9?0x80c2b2:0xf4c56a,K.enamel,20)
      turn(b,[[3.563,.116],[3.574,.128],[3.6,.104],[3.621,.079],[3.649,.074],[3.673,.041],[3.674,0]],
        0xcc9860,K.bronze,12)
      city.lamp(b,0,3.028,0,1.851)
    }
  }
  for(const x of [-10,-5,0,5,10]){
    d.bevel(x,3.921,0,.183,.173,14.27,0xffd39e,K.wood,.029)
    d.box(x,3.909,0,.098,.025,14.17,0xe7b280,K.wood)
  }
  for(const z of [-6.35,6.35]){
    const b=d.at(0,0,z)
    for(let i=0;i<4;i++)pennants(b,[-10+i*5,3.845,0],[-5+i*5,3.845,0],.293,.327)
  }
  const f=d.at(6.166,0,4.552)
  f.post(0,3.184,0,.024,.921,P.teal,6)
  for(let i=0;i<8;i++){
    const a=TAU*i/8,x=1.108*cos(a),z=1.108*sin(a),y=2.446+.275*sin(2.352*i)
    f.rod([0,3.175,0],[x,3.175,z],.011,P.beech)
    f.rod([x,3.175,z],[x,y,z],.009,P.teal)
    star(f.at(x,y,z,i*.716),0,0,0,i%2?.129:.183,crayons[i%6],a)
  }
}

export function classroom(city:City,g:Build){
  // Room centre is (-114, -33.2). The 2.45 m doors align with each crosswalk.
  city.room(g,23.91,14.32,4.08,'梅花园教室')
  g.block(0,-.165,0,24.24,.165,14.64,P.beech,K.wood,'platform','wood')
  g.block(0,4.061,0,24.22,.171,14.651,P.cream,K.plaster,'roof')
  classroomWall(city,g.at(0,0,7.2),24,[[-9.868,3.415],[-4,2.459,true],[-.238,3.585],[4.43,3.534],[9.162,3.565]])
  classroomWall(city,g.at(12,0,0,half),14.4,[[-5.952,1.682],[-1.2,2.459,true],[1.933,2.531],[5.211,2.479]])
  classroomWall(city,g.at(0,0,-7.2,PI),24,[[-9.325,3.585],[-4.665,3.585],[0,3.585],[4.665,3.585],[9.325,3.585]])
  classroomWall(city,g.at(-12,0,0,-half),14.4,[])
  classroomOutside(g)
  const d=g.detail(2), f=g.detail(3)
  for(let j=0;j<36;j++){
    const z=-7+(.393*j)
    d.flat(0,.004,z,23.67,.385,j%4?0xf1c591:0xeabe87,K.wood)
    for(let i=1;i<=4;i++)f.flat(-12+i*4.83+(j%3-1)*1.263,.005,z,.009,.376,0xc79462)
  }
  chalkboard(g.at(-11.781,0,-.235,half))
  teacherDesk(city,g.at(-9.667,0,-.235,half))
  plumStudy(city,g.at(-11.729,0,-5.02,half))
  drawings(g.at(-11.781,0,4.936,half))
  outdoorLockers(g.at(4.241,-.112,7.681))
  cubbies(g.at(-8.832,0,-6.676),8)
  cubbies(g.at(-3.73,0,-6.676),8)
  cubbies(g.at(1.324,0,-6.676),8,true)
  cubbies(g.at(7.628,0,6.675,PI),10,true)
  cubbies(g.at(-.031,0,6.675,PI),6)
  for(const [x,z,c]of [[-10.91,-6.673,P.blue],[-2.184,-6.654,P.melon],[3.311,-6.675,P.lemon],[.994,6.706,P.melon],[9.925,6.622,P.blue]])pot(g,x,1.317,z,c)
  d.at(11.813,0,3.856,-half).sign(0,1.912,.065,1.506,.529,'绘本角',P.snow,P.teal,'plate')
  for(const [i,p] of [[-7.56,-3.11],[-7.56,3.442],[3.792,-2.88],[-.461,-2.88]].entries())artTable(g.at(p[0],0,p[1]),i%3)
  trainSet(g.at(7.395,0,4.398))
  bench(city,g,8.127,-5.164,0,3.285,true,P.beech)
  const b=g.at(8.312,0,-2.75)
  b.detail(2).plate(ring(0,0,1.833,24,0,1.425),.012,0xf99b83)
  b.detail(2).plate(ring(0,0,1.649,24,0,1.274),.019,0xffefb3)
  for(let i=0;i<7;i++)b.detail(2).at(0,0,0,i*TAU/7).plate(ring(0,.72,.239,11,0,.381),.024,crayons[i%6])
  b.detail(2).plate(ring(0,0,.398,19),.028,P.amber)
  const aisle:XZ[]=[[-4,7.042],[-4,1.683],[-3.375,1.2],[11.818,1.2]]
  strip(d,aisle,1.543,.01,0x79c0b2,K.cloth)
  strip(d,aisle,1.439,.013,0xfff0c5,K.cloth)
  strip(d,aisle,1.365,.016,0x99d2bf,K.cloth)
  for(let i=0;i<13;i++)d.at(-3.311+i*1.16,.018,1.195,PI/4).flat(0,0,0,.148,.148,P.snow)
  globeLights(city,g)
  schoolDays(city,g)
  dayAndNight(city,g)
}
