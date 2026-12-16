import {Build,K} from '../geometry'
import {compact,lite} from '../build-mode'
import {sides} from '../craft'
import {cos,PI,sin,TAU,tint,type Pt} from '../math'
import {P} from './kindergartenArt'

const cedar=0x965239,paint=0x378383,bronze=0xd69745,blue=0x376581

// A hollow paper carp. The mouth is stiffened with a bamboo hoop and
// the creased tail opens into two leaves. The pair of cords is attached
// to a real beam, outside the reach of both the door leaf and the walker.
function carp(g:Build,c:number,len:number){
  const n=compact?6:10
  const profile=[[0,.141],[.047,.143],[.291,.152],[.566,.127],[.812,.064]]
  function at(u:number,r:number,a:number):Pt{
    return [(u-.5)*len,cos(a)*r+.056*sin(u*PI),sin(a)*r*.613]
  }
  for(let i=0;i<n;i++){
    const a=i*TAU/n,b=(i+1)*TAU/n
    for(let j=0;j<profile.length-1;j++){
      const [u,r]=profile[j],[v,s]=profile[j+1]
      g.quad(at(u,r,a),at(u,r,b),at(v,s,b),at(v,s,a),!j?P.butter:j===2?tint(c,.909):c,K.cloth)
    }
    if(!compact)g.detail(3).quad(at(.015,.136,a),at(.015,.136,b),at(0,.141,b),at(0,.141,a),cedar,K.wood)
  }
  for(const s of sides){
    const face=g.at(-.304*len,.081,.084*s,s===1?0:PI)
    face.tube([0,0,-.012],[0,0,.011],.048,.051,P.snow,8,K.enamel)
    face.tube([0,0,.01],[0,0,.022],.029,.027,P.navy,7,K.enamel)
    const a:Pt=[.312*len,.033,.037*s],b:Pt=[.349*len,.035+.074*s,0]
    const tip:Pt=[.567*len,.048+.17*s,.021*s]
    g.quad(a,b,tip,[.468*len,.077,.014*s],P.lemon,K.cloth)
    g.tri(a,[.468*len,.077,.014*s],[.364*len,.02,0],tint(c,.781),K.cloth)
    g.tri([-.123*len,.046,.085*s],[.072*len,.024,.092*s],[.094*len,-.082,.134*s],P.cream,K.cloth)
    if(compact)continue
    const trim=g.detail(2)
    for(let j=0;j<3;j++){
      const u=.438+.105*j,v=.084-.004*j
      const l:Pt=[(u-.5)*len,.089,s*v]
      trim.quad(l,[l[0]+.029,.074,s*(v+.004)],[l[0]+.055,.043,s*(v+.006)],
        [l[0]+.018,.047,s*(v+.004)],j%2?P.lemon:P.cream,K.silk)
    }
  }
}
export function artLine(g:Build,posts:number[]){
  const f=g.detail(1)
  for(let i=1;i<posts.length;i++){
    const x0=posts[i-1],x1=posts[i],w=x1-x0
    const span=f.at((x0+x1)*.5,0,0)
    // A slatted return under the canvas. The front line is set back from
    // the scallops; a continuous rebate carries the lower light housings.
    span.box(0,-.323,-.924,w,.123,.159,cedar,K.wood)
    span.box(0,-.342,-.886,w,.032,.111,bronze,K.bronze)
    span.box(0,-.299,.813,w,.083,.132,paint,K.wood)
    for(const side of sides){
      const d=span.at(side*(w/2-.23),0,0).detail(2)
      d.box(0,-.324,-.066,.119,.109,2.093,0xf0b875,K.wood)
      d.box(0,-.374,.756,.157,.092,.297,paint,K.wood)
      if(!compact){
        d.box(0,-.347,-.923,.157,.089,.321,paint,K.wood)
        d.post(0,-.39,.829,.04,.029,bronze,6,K.bronze)
      }
    }
    if(i%2&&i!==5)continue
    const holder=span.at(0,-.274,.777)
    holder.rod([-.844,0,0],[.844,0,0],.015,P.lemon,K.bronze,5)
    const pair=i!==5
    for(let j=0;j<(pair?2:1);j++){
      const offset=pair?(j?-.577:.467):0
      const fish=holder.at(offset,0,.013,j?.321:-.215)
      const drop=j?.329:.427,len=j?.719:.929
      for(const s of sides){
        const x=(s>0?.283:-.378)*len
        const [u,v]=fish.local(...holder.xz(offset+x,0))
        fish.rod([u,0,v],[x,-drop+.116,0],.007,P.cream,K.cloth,4)
      }
      carp(fish.at(0,-drop),j?P.lemon:i===2?P.coral:i===4?P.mint:P.blue,len)
    }
  }
}

// Riveted steel gussets under the west stair landings. Nothing projects
// above the tread, across the rail or into the flight below.
export function joists(g:Build,south:boolean){
  const f=g.detail(1),d=g.detail(2)
  for(const z of [-.914,.914]){
    f.box(0,-.401,z,3.939,.177,.154,blue,K.panel)
    f.box(0,-.448,z,3.963,.054,.262,P.cream,K.enamel)
    for(const s of sides){
      const x=1.882*s,u=x-s*.652
      for(const k of sides){
        const v=z+k*.079
        d.quad([x,-.825,v],[u,-.434,v],[u,-.311,v],[x,-.311,v],0x649aa5,K.panel)
        if(!compact)for(const j of [0,1]){
          const p=x-s*(.062+.19*j),h=-.627+.109*j
          d.tube([p,h,v-k*.012],[p,h,v+k*.019],.029,.025,P.lemon,6,K.bronze)
        }
      }
      d.beam([x,-.842,z],[u,-.432,z],.165,.043,blue,K.panel)
    }
  }
  const side=south?1:-1
  if(!compact)for(const s of sides){
    const marker=d.at(1.545*s,-.197,side*1.168,south?0:PI)
    marker.box(0,0,0,.401,.073,.029,P.cream,K.enamel)
    for(const j of [-1,0,1])marker.box(j*.113,.013,.015,.071,.048,.013,bronze,K.bronze)
  }
}

export function bellTop(g:Build){
  const d=g.detail(1).at(0,2.231)
  for(const s of sides){
    d.beam([0,.173,0],[s*1.064,.031,0],.415,.085,paint,K.lacquer)
    d.box(s*.976,-.033,0,.139,.088,.453,bronze,K.bronze)
    for(const t of sides){
      const q=d.at(0,0,0,t>0?0:PI)
      q.tri([0,.155,.092],[0,-.021,.092],[s*.998,-.021,.092],0xffc678,K.wood)
      if(!compact)q.detail(2).beam([0,.133,.211],[s*1.04,-.004,.211],.049,.037,P.cream,K.enamel)
    }
    const foot=d.at(s*.674,-1.949)
    foot.box(0,0,0,.229,.054,.239,bronze,K.bronze)
    foot.box(0,.045,0,.192,.173,.196,paint,K.lacquer)
  }
  d.tube([0,.14,-.252],[0,.14,.252],.069,.069,bronze,8,K.bronze)
}

// A cast bird peeks over the end of each play tower. The face and the
// folded beak stand proud of the yellow moulding, opposite the plum badge.
export function chick(g:Build,index:number){
  const c=index?P.mint:P.cream
  g.oval(0,.183,.013,.351,.271,.075,c,K.enamel,lite?8:12,6)
  for(const s of sides){
    const eye=g.at(.138*s,.235,.069)
    eye.tube([0,0,-.019],[0,0,.024],.048,.044,P.navy,8,K.enamel)
    if(!compact)eye.detail(2).tube([-.01,.012,.023],[-.01,.012,.032],.014,.013,P.snow,6,K.enamel)
    const wing=g.at(.378*s,.11,.023)
    wing.quad([-.143*s,.058,.019],[.29*s,.089,.011],[.118*s,-.017,.079],[-.018*s,-.056,.053],c,K.enamel)
    wing.tri([.072*s,.041,.028],[.231*s,.019,.026],[.041*s,-.073,.034],paint,K.enamel)
    g.tri([0,.224,.079],[.093*s,.13,.068],[0,.129,.168],P.amber,K.enamel)
    g.tri([0,.129,.168],[.093*s,.13,.068],[0,.051,.078],P.melon,K.enamel)
  }
  const d=g.detail(2)
  d.tube([0,.398,0],[index?.093:-.087,.509,.021],.061,.034,P.coral,6,K.enamel)
}

export function bridgeTruss(g:Build){
  const f=g.detail(1),d=g.detail(2)
  for(const s of sides){
    const z=s*.688
    f.box(0,-.293,z,3.855,.14,.103,blue,K.panel)
    f.box(0,-.326,z,3.871,.043,.164,P.mint,K.enamel)
    for(const j of sides){
      const node=f.at(j*1.72,0,z)
      node.box(0,-.343,0,.159,.178,.212,P.amber,K.enamel)
      if(!compact)node.detail(2).tube([0,-.242,s*.039],[0,-.242,s*.206],.045,.035,0xb27536,7,K.bronze)
    }
    const y=-.213+s*.013
    d.beam([-1.547,y,z],[-.051,y,-z],.103,.071,blue,K.panel)
    d.beam([.051,y,-z],[1.547,y,z],.103,.071,blue,K.panel)
    if(!compact)d.post(.799*s,-.281,0,.093,.091,bronze,7,K.bronze)
  }
  for(const x of [-1.731,0,1.731])f.box(x,-.261,0,.121,.121,1.38,0x61989f,K.panel)
}

export function trampolineTies(g:Build){
  const n=compact?15:30
  for(let i=0;i<n;i++){
    const clip=g.at(0,0,0,TAU*(i+.5)/n)
    // Buckles bridge the actual height change from the woven bed to its
    // padded rim. There are no raised metal parts on the jumping surface.
    clip.quad([-.081,.17,1.281],[.081,.17,1.281],[.048,.211,1.413],[-.048,.211,1.413],blue,K.cloth)
    clip.quad([-.049,.184,1.315],[.049,.184,1.315],[.044,.196,1.349],[-.044,.196,1.349],P.cream,K.cloth)
    if(!compact)for(const s of sides){
      clip.rod([s*.062,.17,1.282],[s*.041,.211,1.411],.006,paint,K.rubber,4)
    }
  }
}

export function swingSide(g:Build){
  // Arched side plates terminate on the two raked tubes. An open centre
  // leaves the swing itself visible through the triangular frame.
  const plate=(side:number):Pt[]=>[
    [-.599,1.482,side*.037],[-.468,1.87,side*.037],[0,2.192,side*.037],
    [.468,1.87,side*.037],[.599,1.482,side*.037],[0,1.267,side*.037]
  ]
  const front=plate(1),rear=plate(-1),edge=g.detail(2)
  for(let i=0;i<6;i++){
    const j=(i+1)%6
    g.quad(front[i],rear[i],rear[j],front[j],paint,K.enamel)
  }
  for(const s of sides){
    const f=g.at(0,0,0,s>0?0:PI)
    const inner=front.map((_,i):Pt=>[-.252*cos(i*TAU/6-PI/6),1.678+.221*sin(i*TAU/6-PI/6),.037])
    for(let i=0;i<6;i++){
      const j=(i+1)%6,a=inner[i],b=inner[j]
      f.quad(front[i],front[j],b,a,P.cream,K.enamel)
      f.quad(a,b,[b[0],b[1],0],[a[0],a[1],0],P.amber,K.enamel)
    }
    for(const i of sides)edge.tube([i*.427,1.641,.011*s],[i*.427,1.641,.065*s],.045,.033,bronze,7,K.bronze)
    f.beam([-.526,1.853,.046],[0,2.213,.046],.069,.058,P.coral,K.enamel)
    f.beam([0,2.213,.046],[.526,1.853,.046],.069,.058,P.coral,K.enamel)
  }
}
