import {Build,K} from './geometry'
import {turn,rosette} from './ornament'
import {C,sides} from './craft'
import {PI,half,sin,cos,TAU,min,tint,type Pt,type XZ} from './math'

const ochre=0xb69d6b,iron=0x40505a,gray=0x8e9a9e,salt=0xc6ccc4,dark=0x3a494b

// Ground falls to -3.10 metres at the waterline. The chamfered collars sit
// outside the boat run, with a clear 2 m tall continuous passage at centre.
export function pier(f:Build,x:number,z:number,side:number){
  const g=f.at(x,0,z),d=g.detail(1),n=g.detail(2)
  g.post(0,-6,0,.611,3.34,0x687a7d,16,K.brick,.581)
  g.post(0,-2.681,0,.584,1.32,0xc4c6bf,16,K.ashlar,.509)
  turn(g,[[-2.979,.621],[-2.922,.676],[-2.818,.676],[-2.737,.609],[-2.672,.607],[-2.644,.582]],0x596b72,K.panel,16)
  turn(g,[[-1.739,.519],[-1.695,.59],[-1.571,.611],[-1.526,.556],[-1.458,.566],[-1.30,.638],
    [-1.119,.821],[-1.031,.961],[-.98,1.147],[-.714,1.181]],0xbcc0bb,K.carving,16)
  d.post(0,-1.736,0,.58,.068,iron,16,K.panel)
  d.post(0,-1.549,0,.607,.039,ochre,16,K.bronze)
  n.post(0,-2.9,0,.688,.056,0xcbbe94,16,K.bronze)
  d.bevel(0,-1.078,0,2.081,.167,2.04,0x909b9e,K.ashlar,.071)
  d.bevel(0,-.933,0,2.217,.156,2.144,0xaeb4b2,K.carving,.044)
  for(let j=0;j<8;j++){
    const r=n.at(0,0,0,j*PI/4)
    r.bevel(0,-2.661,.536,.109,.935,.046,0x778482,K.ashlar,.017)
    r.bevel(0,-2.475,.558,.042,.374,.025,0xd5cba0,K.bronze,.007)
    r.tube([0,-2.82,.646],[0,-2.82,.714],.034,.03,0xa9b2a9,6,K.panel,true,false)
    r.tube([0,-1.656,.582],[0,-1.656,.642],.046,.039,0xaba18e,6,K.bronze,true,false)
    if(j%2===1)r.bevel(0,-2.534,.571,.072,.461,.021,0xf6df9c,K.lamp,.009)
  }
  // Cast-in ears and hanging bronze mooring rings.
  for(const i of sides){
    const a=n.at(0,-2.28,0,half*i)
    a.bevel(0,-.093,.588,.224,.249,.078,0x586369,K.panel,.027)
    a.rod([-.089,.03,.677],[.089,.03,.677],.042,dark,K.panel)
    for(const v of sides)a.rod([v*.063,.03,.635],[v*.063,.03,.675],.031,gray,K.panel)
    const point=(u:number):Pt=>[.139*sin(u),-.113+.137*cos(u),.693+.009*cos(u)]
    for(let k=0;k<14;k++)a.rod(point(k*TAU/14),point((k+1)*TAU/14),.018,ochre,K.bronze,5)
  }
  g.disc(0,-5,0,.644,4.39,'wall','stone')
}
export function soffit(f:Build,centerZ:number,span:number,side:number,offset:number){
  const g=f.at(offset,0,centerZ),d=g.detail(1),n=g.detail(2)
  const m=span/2
  const stone=(v:number)=>-1.039-.524*v*v-.57*Math.pow(v,8)
  const steel=(v:number)=>-1.126-.517*v*v-.562*Math.pow(v,8)
  const at=(v:number,x:number,y:number):Pt=>[side*x,y,m*v]
  const count=Math.ceil(span/.706)
  for(let j=0;j<count;j++){
    const a=-1+2*j/count,b=-1+2*(j+1)/count
    const u=a+.013/m,v=b-.013/m
    const col=tint(salt,.956+.072*cos(j*52.31))
    const beam=(x:number,w:number,y:number,func:(t:number)=>number,c:number,k:number)=>{
      d.quad(at(u,x,func(u)+y),at(v,x,func(v)+y),at(v,x+w,func(v)+y),at(u,x+w,func(u)+y),c,k)
    }
    for(const sign of sides){
      const l=sign*.24
      d.quad(at(u,l,stone(u)),at(v,l,stone(v)),at(v,l,-.704),at(u,l,-.704),col,K.carving)
      d.quad(at(u,l,stone(u)),at(v,l,stone(v)),at(v,sign*.177,steel(v)),at(u,sign*.177,steel(u)),0xb0b4af,K.carving)
      n.beam(at(a,l,stone(a)+.057),at(b,l,stone(b)+.057),.037,.035,ochre,K.bronze)
      d.quad(at(u,sign*.186,stone(u)),at(v,sign*.186,stone(v)),at(v,sign*.186,-.731),at(u,sign*.186,-.731),0x596662,K.ashlar)
    }
    beam(-.178,.356,0,steel,col,K.carving)
    if(j%4===1)n.tube(at((a+b)/2,.233,-.88),at((a+b)/2,.273,-.88),.059,.049,iron,8,K.panel)
  }
  const q=d.at(side*.253,-.797,0,half*side)
  q.bevel(0,-.279,.027,.437,.425,.168,iron,K.panel,.049)
  q.bevel(0,-.232,.098,.361,.342,.073,ochre,K.bronze,.034)
  rosette(q.at(0,-.07,.14),0xfaffcf,.149,0)
}
export function trunking(g:Build,len:number){
  const d=g.detail(1),n=g.detail(2)
  for(const sign of sides){
    const x=sign*4.45
    // Twin service conduits, clipped to the underside of each span.
    d.tube([x,-.994,0],[x,-.994,-len],.088,.088,0x4e6669,8,K.panel)
    d.tube([x-.206*sign,-.977,0],[x-.206*sign,-.977,-len],.052,.052,0xb99b6f,7,K.bronze)
    for(let j=1;j<=len;j+=3.87){
      d.bevel(x-.102*sign,-1.113,-j,.525,.062,.137,iron,K.panel,.016)
      for(const t of [-.197,.197]){
        n.post(x-.103*sign+t,-1.131,-j,.031,.328,0x8f978f,6,K.panel)
        n.post(x-.103*sign+t,-1.154,-j,.053,.05,ochre,6,K.bronze)
      }
      n.tube([x,-.994,-j+.123],[x,-.994,-j+.19],.112,.112,gray,10,K.panel)
    }
    d.bevel(sign*2.613,-.876,-len/2,.371,.144,len,0x697778,K.ashlar,.031)
    for(let j=2;j<len;j+=5){
      d.bevel(sign*2.613,-.907,-j,.154,.064,1.231,0x394654,K.panel,.026)
      d.bevel(sign*2.613,-.93,-j,.09,.028,.976,0xb9e1d9,K.lamp,.011)
    }
  }
}
export function islandFoundation(g:Build,x:number,z:number,r:number,wood=false){
  const d=g.detail(1).at(x,0,z),s=d.detail(2)
  const start=wood?-.584:-1.097
  const color=wood?0x684433:0x828e8c
  const h=wood?-.886:-1.387
  const tier=(y:number,r0:number,r1:number,c:number,k:number)=>{
    turn(d,[[y-.117,r*r0*.96],[y-.08,r*r0],[y+.037,r*r1],[y+.09,r*r1*.954]],c,k,16)
  }
  tier(-2.877,1.139,1.091,iron,K.panel)
  tier(-2.639,1.089,1.058,wood?0x754830:0xa4aba9,wood?K.wood:K.carving)
  tier(h-.22,1.071,1.206,color,wood?K.lacquer:K.carving)
  d.post(0,h-.121,0,r*1.174,start-h+.142,color,16,wood?K.wood:K.ashlar,r*1.438)
  d.bevel(0,h+.009,0,r*2.93,.226,r*2.93,color,wood?K.lacquer:K.ashlar,.044)
  for(let j=0;j<8;j++){
    const u=s.at(0,0,0,j*PI/4)
    u.tube([0,-2.863,r*1.04],[0,-2.863,r*1.217],.04,.029,0xaa9166,6,K.bronze)
    u.tube([0,h-.217,r*1.089],[0,h-.217,r*1.269],.047,.038,0xcbb271,6,K.bronze)
    if(wood&&j%2===0){
      u.beam([0,-1.49,.286],[0,-.688,1.181],.134,.163,0x533a30,K.wood)
      u.bevel(0,-1.523,.365,.182,.274,.109,0x465051,K.panel,.018)
    }else if(!wood){
      u.bevel(0,-2.5,r*.94,.22,.662,.076,0x525c61,K.panel,.021)
      u.bevel(0,-2.44,r*.972,.136,.537,.048,0xe7cd95,K.lamp,.012)
    }
  }
}

// The existing plank deck, pile bodies and traffic lanes are authoritative.
// These clips and knees are set from the same 542 mm course and 6 m pile grid.
export function timberwork(g:Build,a:XZ,b:XZ,width:number,y=0,traffic=false){
  const [f,len]=g.span(a,b,y),d=f.detail(1),n=f.detail(2),close=f.detail(3)
  const maple=0xb68656,walnut=0x643c30,steel=0x445151,cap=0x7a5b3d
  const count=Math.ceil(len/.542),board=len/count,edge=width/2-.11
  // The original span has horizontal planks. Side stringers, crossheads and
  // the iron shoes here transfer their load into the piles below.
  for(const z of [-.307,0,.307]){
    const h=z===0?.176:.153
    d.bevel(0,-.543-h,z*width,len-.07,h+.012,.236,walnut,K.wood,.023)
  }
  for(let i=3;i<len-1;i+=6){
    const x=i-len/2
    d.bevel(x,-.91,0,.343,.245,width+.524,walnut,K.wood,.027)
    n.box(x,-.916,0,.273,.033,width-.618,0x985d3b,K.wood)
    for(const side of sides){
      const z=edge*side
      d.beam([x,-1.928,z],[x-1.225,-.618,z],.208,.217,0x774730,K.wood)
      const shoe=d.at(x,0,z,side<0?PI:0),s=shoe.detail(2),t=shoe.detail(3)
      shoe.bevel(0,-1.118,0,.546,.239,.605,0x754533,K.wood,.032)
      // Forge-welded bands have a slightly flared lower lip. Their open
      // centres are concealed by the timber, including at the waterline.
      for(const [level,r,h] of [[-2.927,.249,.054],[-2.719,.246,.046],[-2.102,.242,.172],[-1.197,.245,.132]]){
        s.tube([0,level,0],[0,level+h,0],r,r-.006,level< -2.7?ochre:steel,8,K.panel,false,false)
      }
      s.bevel(0,-2.086,.211,.165,.128,.062,iron,K.panel,.012)
      t.tube([0,-2.024,.237],[0,-2.024,.296],.037,.031,ochre,6,K.bronze,true,false)
      // Exposed end grain and through-bolted straps, clear of the arch.
      shoe.box(0,-.882,.376,.276,.197,.036,maple,K.wood)
      s.box(0,-.938,.405,.119,.386,.043,steel,K.panel)
      s.box(0,-.66,.237,.118,.609,.053,steel,K.panel)
      s.box(0,-.718,.319,.111,.041,.201,steel,K.panel)
      for(const v of [-.821,-.627,-.267]){
        const u=v<-.717?.42:.268
        t.tube([0,v,u-.014],[0,v,u+.024],.042,.035,ochre,6,K.bronze,true,false)
      }
      if(side>0)continue
      for(const j of sides)n.tube([x+.102*j,-.944,z+.396],[x+.102*j,-.944,-z-.396],.019,.019,iron,6,K.panel,false)
    }
  }
  for(const side of sides){
    const z=(edge-(traffic?.657:.498))*side
    const beam=d.at(0,0,z)
    // Rebated longitudinal runners are split at actual plank joints.
    for(let i=0;i<count;i+=6){
      const span=min(6,count-i)*board
      const x=-len*.5+i*board+span*.5
      beam.box(x,.032,0,span-.018,.026,.167,cap,K.wood)
      beam.flat(x,.063,side*.061,span-.026,.023,0xcfb279,K.bronze)
      const plate=beam.detail(2).at(x-span/2+.138,.063,0)
      plate.flat(0,.004,0,.218,.166,steel,K.panel)
      plate.flat(0,.008,0,.032,.131,ochre,K.bronze)
      for(const j of sides)plate.flat(.071*j,.013,0,.031,.031,0xdbc697,K.bronze)
    }
    for(let i=0;i<count;i++){
      const x=(i+.5)*board-len*.5
      const strip=close.at(x,.041,z-side*.227)
      // Recess and raised bolt heads. Alternating scarf cuts make the long
      // driving deck legible as two staggered runs of individual boards.
      strip.flat(0,.002,0,.072,.071,0x5d3c2a,K.wood)
      strip.at(0,0,0,PI/4).flat(0,.007,0,.043,.043,0xa58a64,K.bronze)
      if((i+(side===1?1:0))%2===0){
        const cut=n.at(x,.041,width*side*.164)
        cut.flat(0,.002,0,board-.016,.017,0x654229,K.wood)
        cut.flat(0,.004,.019,board-.054,.011,maple,K.wood)
        for(const t of sides)cut.flat(.123*t,.005,.081*t,.034,.034,0x543e32,K.panel)
      }
      if(traffic&&i%6===3){
        const cat=n.at(x,.146,side*(edge-.36))
        cat.box(0,0,0,.284,.021,.149,iron,K.panel)
        cat.flat(0,.026,0,.197,.102,0xffd782,K.lamp)
      }
    }
    const s=d.at(side*(len*.5-.158),.039,0)
    s.box(0,0,0,.193,.014,width-1.467,steel,K.panel)
    for(const k of sides)s.detail(2).flat(.067*k,.019,0,.022,width-1.51,ochre,K.bronze)
    const num=Math.ceil((width-1.56)/.425)
    for(let j=0;j<num;j++){
      const t=(j+.5-num/2)*(width-1.56)/num
      s.detail(2).flat(0,.021,t,.057,.101,0x9aa5a7,K.panel)
    }
    d.box(0,-.417,(edge+.253)*side,len-.152,.076,.033,0x9d663f,K.wood)
    d.box(0,-.611,(edge+.249)*side,len-.121,.043,.048,0xac8655,K.bronze)
  }
  if(traffic){
    // Low ceramic lane keys, recessed into every third pair of timbers.
    for(let i=2;i<count-1;i+=6){
      const x=(i+.5)*board-len*.5
      const f=n.at(x,.04,0)
      f.box(0,-.012,0,.409,.022,.117,0x484d47,K.panel)
      for(const side of sides){
        f.flat(side*.127,.015,0,.097,.085,0xf2c88a,K.lamp)
        f.flat(side*.036,.015,0,.042,.079,ochre,K.bronze)
      }
    }
    // Recessed traction ribs at both transitions to asphalt.
    for(const sign of sides)for(const lane of sides){
      const base=n.at(sign*(len*.5-1.32),.043,lane*2.07)
      for(const axle of sides)for(let j=-2;j<=2;j++){
        const rib=base.at(j*board,0,axle*.751)
        rib.flat(0,0,0,.152,.675,0x755038,K.wood)
        for(const s of sides)rib.flat(.044*s,.006,0,.032,.653,0x9c805d,K.bronze)
      }
    }
  }
}
