import { Build,K,strip,along } from './geometry'
import {City} from './city'
import { C,plankBridge,lotusMark,railing,landing,ladder,perimeter,stairRails,sides,lamp,bench,lantern } from './craft'
import { half,PI,TAU,clamp,max,min,mix,ring,corners,random,tint,cos,sin,type XZ,type Pt } from './math'
import {gardenNW,gardenNE,gardenSW,gardenSE,shoreline,bankRails} from './ground'
import {tree,shrub,lilies,flowerbed,grass,rock} from './flora'
import {rushes} from './lotuspond'
import {gazebo,ivory,imperial} from './roofs'
import {compass} from './compass'
import {tigerPark} from './tiger-park'
import {pier,soffit,trunking,islandFoundation,timberwork} from './abutments'
import {rosette,turn} from './ornament'
import {crossingCoffers,gardenArch,lampPlinth,pierShoulder} from './lotus-masonry'
import {gardenCanopy,hallEaves,listeningDeck} from './lotus-woodwork'

const oldGold=0xba9156,glint=0xefcc8b,copper=0x356e70,patina=0x244b54

// Cut flags lie over a darker mortar field. The continuous collision slab is
// deliberately independent of these 7 mm bevels and the expansion strips.
function flagstones(f:Build,width:number,len:number){
  const count=Math.round(len/1.431),step=len/count,rng=random(22339+count)
  const bay=width/7
  f.flat(0,.006,-len/2,width,len,0x869295,K.carving)
  for(let row=0;row<count;row++){
    const z=-(row+.5)*step,sz=step*.5-.005
    for(let m=0;m<7+row%2;m++){
      const l=max(0,m-.5*(row%2)),r=min(7,m+1-.5*(row%2))
      const x=(l+r-7)*.5*bay,sx=(r-l)*.5*bay-.005
      const c=tint(row%3===0?0xe5e6db:0xe1e2dc,.958+.073*rng())
      const p=(j:number,inset:number,y:number):Pt=>[
        x+(j%4<2?-1:1)*(sx-inset),y,z+([1,2].includes(j%4)?1:-1)*(sz-inset)]
      for(let j=0;j<4;j++)f.quad(p(j,0,.007),p(j+1,0,.007),p(j+1,.014,.018),p(j,.014,.018),tint(c,.809),K.carving)
      f.quad(p(0,.014,.018),p(1,.014,.018),p(2,.014,.018),p(3,.014,.018),c,K.tessera)
    }
  }
}
function riverScroll(f:Build,edge:number,a:number,b:number,side:number){
  const [span,len]=f.span([edge,-a],[edge,-b])
  const n=Math.max(1,Math.round(len/3.6)),pitch=len/n
  // Only the bridge-facing recesses receive the curling cloud inlays. A
  // single raised arris through each leaf catches the low light sideways.
  const d=span.detail(2).at(0,0,-side*.061,side===1?PI:0)
  d.box(0,.889,.016,len,.017,.016,oldGold,K.bronze)
  for(let i=0;i<n;i++){
    const m=d.at((i+.5)*pitch-len*.5,.508,0)
    for(const j of sides){
      const a=.596,b=.5*pitch-.297
      if(b<a+.24)continue
      const point=(t:number,q:number):Pt=>{
        const m=Math.pow(sin(PI*t),.72)
        return [j*(a+(b-a)*t),m*(q*.066+.041*sin(t*TAU)),.001+m*(1-Math.abs(q))*.022]
      }
      for(let k=0;k<8;k++){
        const s=k/8,t=(k+1)/8
        for(const u of sides){
          const c=u>0?0x94aba5:0x738c89
          if(!k)m.tri(point(s,0),point(t,u),point(t,0),c,K.enamel)
          else if(k===7)m.tri(point(s,0),point(s,u),point(t,0),c,K.enamel)
          else m.quad(point(s,0),point(s,u),point(t,u),point(t,0),c,K.enamel)
        }
      }
      const q=m.at(j*(a+b)*.5,0,.019)
      q.tube([0,0,0],[0,0,.019],.043,.027,glint,6,K.bronze)
    }
  }
  for(let i=0;i<=n;i++){
    const q=d.at(i*pitch-len*.5,-.005,-.061)
    if(i===0||i===n){
      q.post(0,1.101,0,.162,.026,oldGold,12,K.bronze)
      q.post(0,1.127,0,.148,.018,copper,12,K.enamel)
      q.post(0,1.145,0,.142,.014,glint,12,K.gold)
    }
    q.box(0,.309,.127,.112,.029,.014,oldGold,K.bronze)
  }
}

// Brass wind bell with a flared skirt, clapper and a woven silk drop.
function bell(g:Build,size=1){
  const d=g.detail(1),fine=g.detail(2),a=size
  d.rod([0,0,0],[0,-.215*a,0],.014*a,0xad4830,K.cloth)
  const f=d.at(0,-.222*a,0)
  turn(f,[[-.179*a,.129*a],[-.147*a,.13*a],[-.12*a,.1*a],[-.039*a,.082*a],[0,.034*a],[.024*a,.011*a]],oldGold,K.bronze,12)
  f.post(0,-.166*a,0,.133*a,.013*a,glint,12,K.gold)
  f.post(0,-.237*a,0,.018*a,.186*a,patina,6,K.panel)
  f.oval(0,-.226*a,0,.031*a,.044*a,.031*a,copper,K.enamel,8,5)
  f.tube([0,-.261*a,0],[0,-.56*a,0],.034*a,.067*a,0xcd4429,10,K.cloth,false)
  f.post(0,-.312*a,0,.044*a,.043*a,glint,10,K.bronze)
  for(let i=0;i<8;i++){
    const q=fine.at(0,-.22*a,0,i*PI/4)
    q.tri([-.019*a,-.556*a,.068*a],[.019*a,-.556*a,.068*a],[0,-.31*a,.04*a],i%2?0xf89149:0xfbb848,K.cloth)
    q.tri([-.013*a,-.536*a,.069*a],[.013*a,-.536*a,.069*a],[0,(-.601-.018*sin(3*i))*a,.075*a],0xb83423,K.cloth)
  }
}

// Attach the twin chimes, badges and ribs to the same template as the
// lamp. Loose fixtures retain their trim and leave only the fixed plinth.
function cornerDress(f:Build){
  const d=f.detail(1),n=f.detail(2)
  for(const j of sides){
    // The two pendant stems sit directly beneath the existing shade caps.
    bell(f.at(j*.66,3.115,0),.789)
    const panel=d.at(0,2.184,j*.071,j<0?PI:0)
    panel.tube([0,0,0],[0,0,.062],.172,.154,oldGold,16,K.bronze)
    panel.tube([0,0,.062],[0,0,.071],.131,.131,patina,16,K.enamel)
    rosette(panel.at(0,0,.075),glint,.114)
    for(const k of sides){
      const x=.66*j
      n.rod([x,3.376,.192*k],[x,3.837,.192*k],.012,oldGold,K.bronze)
      for(const s of sides)n.rod([x,3.533,.185*k],[x+.102*s,3.68,.157*k],.011,glint,K.bronze)
    }
    for(const k of sides){
      const u=n.at(0,k*.274,0)
      u.rod([j*.139,2.184-k*.274,.045],[j*.057,2.184,.034],.017,oldGold,K.bronze)
    }
  }
}

function bridgeWing(city:City,g:Build,distance:number,passage:number){
  const start=10,w=15.4,len=distance-start,f=g.at(0,0,-start),d=f.detail(1),s=f.detail(2)
  f.block(0,-.72,-len/2,w,.72,len,0xf0eee6,K.tile,'ground','paving')
  f.bevel(0,-.842,-len/2,w+.29,.24,len,0xc5cdd9,K.ashlar,.036)
  trunking(f,len)
  flagstones(f,w-4.19,len)
  for(const j of sides){
    const edge=j*(w/2-.31)
    f.box(edge,-.473,-len/2,1.10,.489,len,C.marble,K.tile)
    f.box(j*(w/2-.2),-.57,-len/2,1.012,.122,len,C.shade)
    for(const [a,b]of [[0,passage-2.25],[passage+2.25,len]]){
      railing(f,[edge,-a],[edge,-b],0,'marble')
      riverScroll(f,edge,a,b,j)
    }
    f.bevel(j*5.54,.005,-len/2,.11,.033,len,0x789392,K.enamel,.011)
    f.bevel(j*5.73,.003,-len/2,.084,.029,len,0xd3aa63,K.bronze,.009)
    f.bevel(j*5.928,.004,-len/2,.103,.035,len,0x718985,K.enamel,.012)
    for(let k=2;k<len;k+=4.25){
      const u=d.at(j*5.712,.063,-k,PI/4)
      u.flat(0,0,0,.37,.37,0x778b9e)
      u.flat(0,.006,0,.21,.21,0xe1b571)
    }
    for(let m=0;m<3;m++){
      const z=-(m+.5)*len/3
      const x=edge-j*.78
      pier(f,x,z,j)
      pierShoulder(f.at(x,0,z,j*half))
      if(j===1)f.bevel(0,-1.04,z,14.9,.24,.64,C.light,K.ashlar,.055)
      d.beam([x,-1.387,z],[x-2.23*j,-.81,z],.275,.26,C.marble,K.carving)
    }
    for(let m=0;m<2;m++){
      const z=-(m+1)*len/3
      soffit(f,z,len/3,j,edge-j*.78)
    }
    if(len>35){
      for(const z of [-2.08,-len+2.31]){
        lamp(city,f,edge-j*.67,z,'stone')
      }
    }
  }
  // Recessed expansion joints and wind-rose insets.
  for(let i=0;i<3;i++){
    const z=-len*(i+1)/4
    d.bevel(0,.008,z,10.76,.019,.083,0x728185,K.panel,.008)
    for(const k of sides)d.flat(0,.029,z+k*.029,10.72,.014,0xc4ac7d,K.bronze)
    if(i===1){
      const p=d.at(0,.036,z,PI/4)
      p.flat(0,0,0,1.46,1.46,0xbac4cd)
      p.flat(0,.006,0,1.36,1.36,C.light)
      p.flat(0,.009,0,1.166,1.166,C.marble)
      const flower=p.at(0,.012,0)
      for(let k=0;k<8;k++){
        const leaf=flower.at(0,0,0,k*PI/4)
        leaf.plate([[0,.065],[.094,.313],[0,k%2?.645:.519],[-.094,.313]],0,k%2?0x94aaa4:0x6e908d,K.enamel)
        leaf.plate([[0,.088],[.037,.255],[0,.486],[-.037,.255]],.002,glint,K.bronze)
      }
      flower.post(0,.001,0,.092,.006,oldGold,12,K.bronze)
    }
  }
  s.box(0,-.91,-len/2,.296,.16,len,C.shade)
}
function smallBridge(g:Build,a:XZ,b:XZ,style:'marble'|'wood'='marble',w=4.6){
  const [d,len]=g.span(a,b,.054)
  d.block(0,-.405,0,len,.405,w,C.stone,K.paving,'ground','paving')
  gardenArch(d,len,w,style==='wood')
  if(style==='marble'){
    const f=d.detail(1),s=f.detail(2)
    // End-to-end blocks are bedded across the span. The closed borders are
    // set back from both approaches to keep the thresholds unobstructed.
    f.flat(0,.004,0,len-.05,w-.513,0x869998,K.tileDark)
    for(let j=0;j<8;j++){
      const step=(len-.05)/8
      for(let i=-1;i<=1;i++){
        const u=f.at((j-3.5)*step,0,i*1.265)
        u.bevel(0,.001,0,step-.009,.014,1.254,(i+j)%2===0?0xdde1d6:0xeee8d9,K.carving,.006)
      }
    }
    for(const i of sides){
      f.bevel(0,-.001,i*1.971,len-.05,.024,.095,oldGold,K.bronze,.009)
      s.flat(0,.025,i*1.971,len-.073,.027,glint,K.gold)
      f.bevel(i*(len/2-.101),.009,0,.082,.016,3.841,oldGold,K.bronze,.006)
      s.flat(i*(len/2-.101),.027,0,.029,3.812,patina,K.enamel)
    }
    f.post(0,.013,0,.616,.009,0x829693,32,K.tessera)
    f.post(0,.021,0,.579,.005,0xebc590,32,K.bronze)
    f.post(0,.026,0,.546,.005,patina,32,K.enamel)
    for(let j=0;j<8;j++){
      const petal=s.at(0,.033,0,PI*j/4)
      petal.plate([[0,.042],[.079,.244],[.071,.373],[0,.504],[-.071,.373],[-.079,.244]],0,C.stone,K.carving)
      petal.plate([[0,.124],[.033,.28],[0,.432],[-.033,.28]],.003,glint,K.gold)
    }
    s.post(0,.033,0,.069,.009,oldGold,14,K.bronze)
  }
  for(const j of sides){
    d.box(0,-.422,w*.5*j,len,.345,.213,C.edge)
    // The marble plinth is 37 cm wide. Seat the entire plinth on the slab,
    // including the first and last pier, without closing the crossing.
    const end=len/2-.203,z=(w*.5-.206)*j
    railing(d,[-end,z],[end,z],-.002,style)
  }
}
function marker(city:City,g:Build,x:number,z:number,yaw:number,words:string){
  const f=g.at(x,0,z,yaw)
  f.bevel(0,0,0,.595,.165,.541,0xb8b8b2,K.ashlar,.045)
  turn(f,[[.145,.229],[.204,.231],[.221,.186],[.307,.136],[.37,.154],[.417,.138]],C.stone,K.carving,12)
  f.post(0,.401,0,.11,2.149,C.bark,12,K.lacquer)
  turn(f.detail(1),[[2.372,.107],[2.399,.126],[2.451,.098],[2.584,.131],[2.763,.074],[2.815,0]],C.gold,K.gold,16,6)
  f.bevel(0,1.714,0,1.837,.612,.241,C.ink,K.wood,.041)
  for(const s of sides){
    const d=f.detail(1)
    d.bevel(0,2.027+.309*s,0,1.923,.052,.308,oldGold,K.bronze,.018)
    d.bevel(.916*s,1.714,0,.064,.642,.286,oldGold,K.bronze,.018)
    d.rod([.098*s,1.374,0],[.482*s,1.688,0],.025,oldGold,K.bronze,8)
    d.post(0,1.268+s*.054,0,.117,.053,copper,10,K.enamel)
  }
  f.sign(0,1.733,.129,1.753,.554,words,C.milk,C.jade)
  f.at(0,0,0,PI).sign(0,1.733,.129,1.72,.554,'莲心桥',C.milk,C.jade)
  f.disc(0,0,0,.136,2.6,'prop','wood').camera=false
}

// Eight hip fields on the listening pavilion. Their cross sections follow the
// actual curved eave, so the glazed ribs and ceramic drip tiles cast real edges.
function ceramicRoof(g:Build,h:number,r:number){
  const d=g.detail(1).at(0,h+.23,0),n=d.detail(2)
  const R=r+1.59,H=r*.61+1.24,lift=.117*R
  for(let i=0;i<8;i++){
    const a=(i+.5)*PI/4,b=a+PI/4
    const field=(t:number,v:number,up=0):Pt=>{
      const radius=R*mix(.06,1,v),u=t*8,m=Math.floor(u)
      const shape=mix((m/4-1)**4,((m+1)/4-1)**4,u-m)
      return [radius*mix(cos(a),cos(b),t),H*max(0,1-v)**1.52+lift*shape*v*v+up,radius*mix(sin(a),sin(b),t)]
    }
    for(let j=1;j<20;j++){
      const t=j/20,freq=j%2?.047:.054
      const steps=j%2?3:1
      d.tube(field(t,(steps-1)/6,-.015),field(t,steps/6,.009),.008,freq*(.51+steps*.081),0x75899b,6,K.capTile,false)
      for(let m=steps;m<6;m++){
        const top=freq*(.51+m*.081)
        d.tube(field(t,m/6,.009),field(t,(m+1)/6,.009),top,top+.005,0x75899b,6,K.capTile,false)
      }
      const col=j%5?0x7e939c:oldGold
      n.tube(field(t,.989,-.046),field(t,1.014,-.046),.069,.092,col,8,j%5?K.capTile:K.bronze)
      if(j%5===0)n.tube(field(t,1.013,-.046),field(t,1.019,-.046),.058,.046,copper,8,K.enamel)
    }
    bell(d.at(...field(.043,1,-.164),half-a),1.23)
  }
}

// Pairs of gathered silk curtains. Each pleat follows a different arc between
// the rail, the tie and the free hem, leaving the clear height above the seats.
function drape(f:Build,s:number,h:number){
  const d=f.detail(1),n=f.detail(2)
  const at=(u:number,t:number,push=0):Pt=>{
    const gather=Math.exp(-((t-.683)**2)/.019)
    const phase=7*PI*u+.79*sin(PI*t*2)
    const tongue=.631*(1-t)**2+.318-.171*gather
    const side=1.682+.463*sin(PI*t*.681)
    const fall=2.826+.245*(u-.5)+.052*cos(phase)
    const depth=.079+.147*t+.147*sin(PI*t)+(.067-.043*gather)*sin(phase)
    return [s*(side+(u-.5)*tongue),h-.435-fall*t,depth+push]
  }
  for(let j=0;j<16;j++){
    const u=j/16,v=(j+1)/16
    for(let k=0;k<10;k++){
      const a=k/10,b=(k+1)/10
      d.quad(at(u,a),at(v,a),at(v,b),at(u,b),j===0||j===15?0x296365:0x589793,K.cloth)
    }
    // Bias the braid slightly outward to avoid intersections with the folds.
    for(const [a,b] of [[.923,.942],[.965,.974]])n.quad(at(u,a,.021),at(v,a,.021),at(v,b,.021),at(u,b,.021),glint,K.cloth)
  }
  const [x,y,z]=at(.54,.688)
  d.oval(x,y,z,.149,.089,.127,oldGold,K.bronze,12,6)
  rosette(n.at(x,y,z+.11),glint,.081)
  bell(f.at(x,y,z+.079),.837)
}

function coffer(city:City,g:Build,h:number){
  const f=g.at(0,h-.075,0),d=f.detail(1)
  // Stepped octagonal lotus caisson: shadow gaps, copper fretwork, carved
  // spokes and a suspended lantern. It never descends into walking space.
  for(const [r,y,col]of [[5.52,-.061,0x815139],[4.77,-.161,patina],[4.02,-.276,0x744833],[3.111,-.379,copper],[2.157,-.503,0x703B31],[1.31,-.637,patina]]){
    const a=f.at(0,0,0,PI/8)
    a.tube([0,y,0],[0,y+.13,0],r,r+.045,col,8,K.lacquer)
    d.at(0,0,0,PI/8).tube([0,y-.022,0],[0,y+.012,0],r-.042,r-.007,oldGold,8,K.bronze,false,false)
  }
  for(let j=0;j<16;j++){
    const v=f.at(0,0,0,j*PI/8),s=v.detail(2)
    const end=j%2?5.254:4.966
    v.beam([0,-.651,1.177],[0,-.05,end],j%2?.147:.086,.164,0x603a2f,K.lacquer)
    d.at(0,0,0,j*PI/8).beam([0,-.733,1.156],[0,-.13,end],.024,.025,oldGold,K.bronze)
    const pt=(x:number,z:number,y:number):Pt=>[x,y,z]
    for(const side of sides){
      const a=pt(0,.277,-.756),b=pt(side*.126,.724,-.763),c=pt(0,1.067,-.765),p=pt(0,.674,-.829)
      s.tri(a,b,p,0xf7d286,K.gold);s.tri(p,b,c,0xbe8e4d,K.bronze)
    }
  }
  f.post(0,-.754,0,1.096,.128,0x72503c,32,K.lacquer,1.205)
  f.post(0,-.847,0,.419,.22,0xb59254,16,K.bronze)
  lantern(city,f,0,-.823,0,.384,0xffb862)
}
function listeningPavilion(city:City,g:Build,r:number){
  const h=4.65+r*.208,span=r*cos(PI/8)
  ceramicRoof(g,h,r)
  coffer(city,g,h)
  hallEaves(g,r,h)
  for(let i=0;i<8;i++){
    const f=g.at(0,0,0,i*PI/4).at(0,0,span)
    const d=f.detail(1)
    d.bevel(0,h-.485,-.001,5.53,.164,.136,patina,K.enamel,.031)
    d.bevel(0,h-.389,.069,5.518,.024,.021,glint,K.bronze,.008)
    if(i%2===1)d.rod([-2.39,h-.426,.077],[2.39,h-.426,.077],.091,oldGold,K.bronze,10)
    for(const s of sides){
      // Pierced quarter-arch stays with gilded inner lips.
      const p=(t:number,q:number,z:number):Pt=>[s*(2.476-1.218*t),h-.43-(1-t)**2*1.364+q,z]
      for(let j=0;j<11;j++){
        const t=j/11,u=(j+1)/11
        d.quad(p(t,-.097,.023),p(u,-.097,.023),p(u,.053,.023),p(t,.053,.023),0x804833,K.lacquer)
        d.quad(p(t,-.097,-.157),p(u,-.097,-.157),p(u,-.097,.023),p(t,-.097,.023),0x593529,K.lacquer)
        d.quad(p(t,.053,-.157),p(u,.053,-.157),p(u,.053,.023),p(t,.053,.023),0x622e23,K.lacquer)
        d.quad(p(t,-.093,.027),p(u,-.093,.027),p(u,-.054,.027),p(t,-.054,.027),glint,K.gold)
      }
      for(const t of [.121,.256,.39,.527,.657])d.beam(p(t,0,-.097),[s*(2.476-1.218*t),h-.387,-.097],.042,.055,oldGold,K.bronze)
      // Tie the screen into the column line inside the eave.
      d.bevel(s*2.47,h-1.807,-.304,.139,1.624,.138,0x6c4433,K.lacquer,.019)
      d.beam([s*2.469,h-1.674,-.606],[s*2.469,h-1.681,-.019],.135,.194,0x704331,K.lacquer)
      if(i%2===1)drape(f,s,h)
    }
    if(i===6||i===2){
      f.bevel(0,h-1.286,.138,2.716,1.024,.182,oldGold,K.bronze,.067)
      f.bevel(0,h-1.252,.193,2.642,.964,.134,patina,K.lacquer,.052)
      f.sign(0,h-1.223,.264,2.565,.889,'听荷榭',0xffe3a4,-1,'plaque')
      for(const s of sides){
        const k=d.at(s*1.43,h-.781,.161)
        k.tube([0,0,-.141],[0,0,.047],.208,.141,oldGold,8,K.bronze)
        rosette(k.at(0,0,.055),glint,.146)
        bell(k,.861)
      }
    }else{
      for(let j=-4;j<=4;j++){
        const a=d.at(j*.255,h-.514,.026)
        for(const s of sides)a.beam([0,0,0],[s*.126,-.148,0],.035,.04,oldGold,K.bronze)
        if(j%2===0)a.post(0,-.19,0,.023,.037,glint,6,K.bronze)
      }
    }
    // Warm hardwood floor with inset perimeter joints.
    const base=g.detail(1).at(0,0,0,i*PI/4+PI/8)
    base.bevel(0,.185,5.338,4.342,.031,.192,0x603b2b,K.wood,.013)
    base.flat(0,.219,5.315,4.216,.032,oldGold,K.bronze)
  }
  const boss=g.detail(1).at(0,.211,0)
  boss.plate(ring(0,0,2.379,64),0,oldGold,K.bronze)
  boss.plate(ring(0,0,2.344,64),.002,0x6a4031,K.wood)
  boss.plate(ring(0,0,2.154,64),.004,patina,K.enamel)
  for(let i=0;i<16;i++){
    const a=boss.at(0,.007,0,i*PI/8)
    const r=i%2?1.556:2.028
    a.plate([[0,.396],[-.144,.898],[-.151,r*.722],[0,r],[.151,r*.722],[.144,.898]],0,i%2?copper:glint,K.bronze)
    a.plate([[0,.458],[-.071,.945],[0,r*.897],[.071,.945]],.0015,i%2?glint:0xb06a3f,K.lacquer)
  }
  boss.post(0,.005,0,.423,.006,oldGold,32,K.bronze)
}
export function lotus(city:City){
  const g=city.g
  g.block(0,-.902,0,20,.902,20,C.stone,K.tile,'ground','paving')
  g.bevel(0,-1.246,0,19.71,.36,19.71,0x879caf,K.ashlar,.044)
  crossingCoffers(g)
  for(let j=-4;j<=4;j++){
    const d=g.detail(1),x=j*2.13
    d.bevel(x,-1.341,0,.216,.177,19.71,0x778682,K.ashlar,.028)
    d.bevel(0,-1.376,x,19.71,.132,.189,0x7c8786,K.ashlar,.022)
    for(const s of sides)d.bevel(x,-1.399,s*6.35,.32,.1,.52,0x495255,K.panel,.029)
  }
  g.flat(0,.03,0,18.99,18.99,0x8496a4)
  g.flat(0,.04,0,18.45,18.45,0xfcf6e5)
  g.flat(0,.05,0,17.08,17.08,0x718fa3)
  g.flat(0,.06,0,16.84,16.84,0xe3eef0,K.tile)
  g.flat(0,.07,0,15.89,15.89,0xb9c2c9)
  compass(g)
  g.collider(0,.001,0,19.02,.055,19.02,'ground','paving').solid=false
  g.disc(0,.04,0,7.544,.071,'ground','paving').solid=false
  for(const i of sides)for(const j of sides){
    const f=g.at(i*8.65,0,j*8.65)
    f.box(0,-.091,0,2.6,.28,2.6,0xf9f6ed,K.tile)
    lampPlinth(f)
    f.post(0,-5,0,.857,4.16,C.light,16,K.brick)
    islandFoundation(f,0,0,.857)
    f.disc(0,-5,0,.87,4.1,'wall','stone')
    f.detail(1).bevel(0,.168,0,.631,.084,.629,0xb6bcb6,K.ashlar,.027)
    f.detail(1).post(0,.238,0,.276,.034,oldGold,8,K.bronze,.246)
    lamp(city,f,0,0,'classic',4.25,cornerDress)
    const a=g.at(i*6.67,.079,j*6.67,PI/4)
    a.flat(0,0,0,1.15,1.15,0xfef6de)
    a.flat(0,.013,0,.766,.766,C.gold)
  }
  bridgeWing(city,g,54.4,24)
  bridgeWing(city,g.at(0,0,0,half),57,24)
  bridgeWing(city,g.at(0,0,0,PI),61,24)
  bridgeWing(city,g.at(0,0,0,-half),56,24)
  plankBridge(g,[-77.5,0],[-56.9,0],7,.021,'rope')
  timberwork(g,[-77.5,0],[-56.9,0],7,.021)
  for(const j of sides)railing(g,[-56.79,j*3.64],[-56.79,j*7.39],0,'marble')
  // Garden islets have through paths to both adjacent arms of the cross.
  for(const [i,poly]of [gardenNW,gardenNE,gardenSW,gardenSE].entries()){
    shoreline(g,poly,.041,i%2===0?0xdedcd5:0xe8e5d9)
  }
  for(const i of sides){
    for(const j of sides){
      smallBridge(g,[i*7.7,j*34],[i*15.54,j*34])
      smallBridge(g,[i*34,j*7.7],[i*34,j*16.53])
    }
  }
  smallBridge(g,[-69,-25],[-77.7,-25],'wood',4.67)
  // Lifted lotus garden and cedar deck at the east and south tips.
  const east=g.at(63.4,0,0)
  east.slab(corners(20,25,2.6),-.77,.118,0x986141,K.wood,'wood')
  east.plate(corners(20,25,2.6),-.767,0x6f4430,K.wood)
  listeningDeck(east)
  for(let j=-8;j<=8;j++){
    const len=24.79-2*Math.max(0,Math.abs(j*1.154)-7.1)
    east.detail(1).bevel(j*1.154,-.85,0,.163,.119,len,0x513429,K.lacquer,.013)
  }
  for(const x of [-8.98,0,8.98])for(const z of [-10.86,10.86]){
    east.post(x,-5,z,.384,4.4,C.bark,9,K.wood);east.disc(x,-5,z,.39,4.25)
    islandFoundation(east,x,z,.384,true)
  }
  gazebo(city,east.at(0,.124,0),7.45,ivory,[0,2,4,6])
  listeningPavilion(city,east.at(0,.124,0),7.45)
  railing(east,[-7,-12.07],[7,-12.07],.116,'wood')
  railing(east,[9.65,-9.41],[9.65,9.41],.116,'wood')
  railing(east,[-7,12],[7,12],.116,'wood')
  ladder(city,east,8.81,.11,10.93,.78)
  marker(city,g,53,-5.73,-half,'听荷榭')
  const south=g.at(0,0,67)
  shoreline(south,ring(0,0,13.6,12,PI/12),.103,C.stone)
  tree(south,4.59,.113,1.5,8.43,'pine')
  flowerbed(south,4.6,.11,4.75,4.62,1.42)
  shrub(south,6,.19,2.4,1.37,1.73)
  bench(city,south,-4,2,-half,2.71)
  landing(city,south.at(0,.103,0),0,13.08,0,5.8)
  for(const i of sides)lamp(city,south,i*6.8,6.56,'stone')
  smallBridge(g,[-9.47,65],[-21,65])
  smallBridge(g,[9.47,62],[17,62])
  marker(city,g,5.93,50,PI,'望竹台')
  // Paved promenades, plant beds, resting places, cut-throughs.
  for(const j of sides)for(const i of sides){
    const fx=34*i,fz=34*j
    const p:XZ[]=[[14*i,fz],[25*i,fz],[fx,26*j],[fx,15*j]]
    strip(g,p,5.65,.062,0xf7f4e9,K.paving)
    strip(g,p,4.966,.072,0xbcc3c7,K.tileDark)
    const u=g.at(34*i,.064,34*j)
    flowerbed(u,2.45*i,0,3.36*j,4.5,2.25)
    bench(city,u,4.6*i,-2.23*j,i===1?-half:half)
    lamp(city,u,-2.7*i,4.39*j,'classic',3.28)
    bench(city,u,-5.7*i,4.28*j,j>0?PI:0)
    shrub(u,5.5*i,.01,4.26*j,.96,.88)
    for(let n=0;n<3;n++)u.flat(-7.78*i+n*i,.027,2.36*j,.63,.61,0x8093a2)
  }
  // West shade garden.
  g.plate([[-65,-44],[-44,-44],[-44,-19],[-59,-19],[-65,-24]],.068,0x82ad5d,K.lawn)
  tree(g,-51,.08,-32,10.84,'pine')
  tree(g,-61,.08,-38,6.63,'green')
  for(const p of [[-48,-21],[-53,-39],[-61,-35],[-64,-23]])shrub(g,p[0],.09,p[1],1.68,1.38)
  bench(city,g.at(0,.07,0),-57,-28,PI)
  for(let n=0;n<4;n++)rock(g,-49+n*1.7,.051,-34+n*.96,1.18,1.1+sin(n)*.64,.891)
  grass(g,-53,.081,-33,16,19,198)
  // Sunken green courtyards at the two southern corners.
  for(const i of sides){
    const f=g.at(i*33,.07,49)
    f.plate(corners(18,10,2.28),.021,0x90bd61,K.lawn)
    tree(f,-6.5,.03,.86,8.37,i===1?'willow':'peach')
    tree(f,5.55,.03,-1.06,6.59,'green')
    shrub(f,4,.04,3,1.87,1.18)
    flowerbed(f,-1,0,-5.85,8.11,1.39)
    grass(f,0,.04,0,17,8,74)
    bench(city,f,-2,6.51,0,2.9)
  }
  landing(city,g,-57,39,-half,5.85)
  ladder(city,g,51,.036,34,half)
  ladder(city,g,40,.041,-19.73,.82)
  ladder(city,g,-46,.039,-14)
  bankRails(g,gardenSW,.041,'marble',[
    [4,undefined,62.02],[4,68.01],[5,undefined,-41],[7,undefined,43],[7,35,26]
  ])
  bankRails(g,gardenSE,.041,'marble',[[3,25,32],[3,36],[4],[5,undefined,20]])
  bankRails(g,gardenNW,.041,'marble',[[4,-49]])
  bankRails(g,gardenNE,.041,'marble',[[1,-48]])
  for(const [x,z,r,n]of [[-55,15,4.4,28],[-68,32,5,32],[-44,75,5,25],[10,84,4,19],[48,64,4,22],
    [64,18,6,39],[75,6,5,28],[74,-14,3.8,21],[57,-24,6,23],[-20,-17,4,21],[17,15,4.6,30],
    [28,-9,3,13],[-29,10,4,18],[-12,19,3,15],[-64,-12,4,18],[-32,-11,3,13],[15,-21,3.4,20]
  ])lilies(g,x,z,r,n)
  for(const [x,z,u,v]of [
    [-15.7,-27.3,-21.3,-21.7],[-37.8,-14,-42.1,-14],[-51.7,-14,-60.4,-14],
    [30.2,-16.108,23.4,-17.677],[-48,14,-39.7,14],[-27,16.812,-18.4,24.875],
    [-14,40.41,-14,46.3],[15.8,27.32,25.9,17.9],[38,15,41.83,15],[51,38,51,43]
  ])rushes(g,[x,z],[u,v])
  city.effect('fish',[-11,-3.23,-12],9,9)
  city.effect('fish',[45,-3.31,9.6],7,6)
  city.effect('birds',[-16,1.8,22],11,6)
  city.effect('petals',[-37,4,47],7,17)
  city.walk([[-3,-58],[-3,-20],[-3,-3],[-30,-3],[-49,-3]],3)
  city.walk([[3,-55],[3,-5],[3,28],[3,53],[1,65]],3)
  city.walk([[62,2.26],[44,1.32],[7,1.84],[-18,2.04],[-54,2.5]],3)
  city.walk([[-34,16],[-34,25],[-25,34],[-15,34]],2)
  city.walk([[16,34],[25,34],[34,25],[34,16]],2)
  tigerPark(city)
  gardenCanopy(g.at(-33.015,.041,-44.51,half))
  city.frame('莲心朝朱门',[.1,1.73,6],[0,6.1,-70])
  city.frame('桥下',[15,-2.49,-19],[2,-1.66,-8])
  city.frame('听荷水榭',[37,2.49,8.7],[64,3.07,0],48)
}
