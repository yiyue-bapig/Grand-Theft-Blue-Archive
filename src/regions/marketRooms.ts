import {Build,K} from '../geometry'
import {half,cos,sin,min,max,tint,type Pt} from '../math'
import {lite,compact} from '../build-mode'
import {sides} from '../craft'
import {turnProfile} from './marketCarving'
import {showpiece,stock} from './marketWares'

// Ink of the shop curtains, colour of the ceramic fittings, face of the
// display workshop and type of living space above. Faces turn clockwise.
export const trades={
  reed:[0x637240,0xe6b260,0,0],bell:[0x8a3624,0xe7a94a,0,1],mart:[0x15679a,0x6ec5bc,0,2],
  salon:[0x286561,0xe6bd80,1,3],osmanthus:[0x9d3647,0xffbd45,1,4],cakes:[0x8b3827,0xdb873c,1,5],
  scale:[0x336f58,0xe5b063,3,6],dough:[0xab4127,0xe9ad66,1,7],buns:[0xa83727,0xe7994b,3,8],
  kettle:[0x284e56,0x75b7aa,3,9],fruit:[0x276147,0xe6ac47,3,10],sweets:[0xa44141,0xefa476,1,11]
} as const
export type Trade=keyof typeof trades
export type Niche={trade:Trade,face:number,floor:number,bay:number,span:number}
export const washWindow=(n:Niche)=>!!n.floor&&(n.trade==='dough'&&n.face===1||n.trade==='buns'&&n.face===2)
const depth=.724,walnut=0x522b2a,cedar=0x904a32,brass=0xd69f50,linen=0xffedc6,bamboo=0xdd9f50

// Build the solid between recesses once. The unchanged collision envelope
// and its order in the space are independent of these shallow visual rooms.
export function marketShell(g:Build,w:number,d:number,h:number,paint:number,trade:Trade,floor:number,display:boolean){
  const rooms:(Niche|undefined)[]=[]
  const front=display?.764:depth,rear=floor?depth:0
  g.collider(0,0,0,w,h,d,'wall','wood')
  g.box(0,0,(rear-front)/2,w-depth*2,h,d-front-rear,paint,K.plaster)
  if(display){
    for(const j of sides)g.box(j*(w/2-.096),0,(d-front)/2,.192,h,front,paint,K.plaster)
    g.box(0,h-.673,(d-front)/2,w-.384,.673,front,paint,K.plaster)
  }
  for(let k=0;k<4;k++){
    if((k===0&&display)||(k===2&&!floor))continue
    const side=k%2?d:w,dep=k%2?w:d
    const f=g.at(0,0,0,k*half).at(0,0,dep/2)
    const n=max(2,Math.round(side/(floor?3.54:3.66)))
    const width=(side-(floor?.36:.276))/n
    const seed=trades[trade][3]+floor+k
    // The two kitchens face one another across a very narrow service
    // passage. Place their upstairs windows at its open end, in sight
    // from the side lanes rather than behind each other's overhang.
    let bay=n===2?seed%2:Math.floor((n-1)/2)+(n===4?seed%2:0)
    if(k===0||floor&&trade==='dough'&&k===1)bay=0
    if(floor&&trade==='buns'&&k===2)bay=n-1
    const centre=(bay+.5-n/2)*width
    // At the ends the two deep jambs must not meet inside the corner post.
    const start=-side/2+(k===1?front:k===3?rear:0)
    const end=side/2-(k===1?rear:k===3?front:0)
    const span=min(width*.5-.187,centre-start-.098,end-centre-.098)
    rooms[k]={trade,face:k,floor,bay,span}
    const wall=(a:number,b:number)=>f.box((a+b)*.5,0,-depth/2,b-a,h,depth,paint,K.plaster)
    wall(start,centre-span)
    wall(centre+span,end)
    const frame=f.at(centre,0,0)
    const tall=h-(floor?.776:.837),base=floor?.465:0
    const sill=base+tall*.195+.063,head=base+tall-.463
    // Closed top, base, reveal and sill. Outer ends meet the jamb faces.
    const l=-span,r=span
    for(const [a,b] of [[0,sill],[head,h]])
      frame.quad([l,a,0],[r,a,0],[r,b,0],[l,b,0],paint,K.plaster,[[0,a],[span*2,a],[span*2,b],[0,b]])
    frame.flat(0,sill,-depth*.5,2*span,depth,cedar,K.wood)
    frame.quad([l,head,-depth],[r,head,-depth],[r,head,0],[l,head,0],walnut,K.wood)
  }
  return rooms
}

// A short crossover jacket on a bamboo hanger, with a bound collar,
// sleeve cuffs and a hem that bows slightly between its heavier seams.
function jacket(g:Build,a:number,h:number,col:number){
  const w=a*.351
  const point=(u:number,v:number,d=0):Pt=>[w*u,-h*v-.04*v*(1-u*u),d+.035*sin(u*5+.7*v)-.057*v*v]
  for(const j of sides){
    const shade=j>0?col:tint(col,.913)
    const p=(u:number,v:number,d=0)=>point(j*u,v,d)
    g.quad(p(.57,.086),p(.61,.917),p(0,.95),p(0,.199),shade,K.silk)
    g.tri(p(.57,.086),p(0,.199),p(.207,.027),shade,K.silk)
    g.quad(p(.57,.086),p(.99,.193),p(.884,.451),p(.576,.372),shade,K.silk)
    g.quad(p(.99,.193),p(1.046,.21),p(.941,.469),p(.884,.451),linen,K.silk)
    g.quad(p(.61,.917),p(.622,.978),p(0,1),p(0,.95),linen,K.silk)
    g.quad(p(.222,.024,.011),p(.28,.055,.011),p(0,.253,.011),p(0,.184,.011),linen,K.silk)
    g.rod([0,.029,0],p(.53,.116,-.022),.016,bamboo,K.bamboo,4)
    if(!lite)g.detail(3).quad(p(0,.524,.012),p(.591,.496,.012),p(.592,.558,.012),p(0,.592,.012),0x923e36,K.cloth)
  }
  g.rod([0,.011,0],[0,.102,0],.019,brass,K.bronze,4)
}

function bolt(g:Build,x:number,y:number,z:number,h:number,w:number,col:number,tilt:number){
  const n=lite?4:7
  const p=(i:number,t:number):Pt=>{
    const u=i/n
    return [x+w*(u-.5)+tilt*t,y-h*t+.041*t*sin(u*4),z+.035*sin(i*2.4+t)+.071*t*t]
  }
  for(let i=0;i<n;i++){
    const shade=tint(col,i%2?.88:1)
    g.quad(p(i,.92),p(i+1,.92),p(i+1,0),p(i,0),shade,K.cloth)
    g.quad(p(i,1),p(i+1,1),p(i+1,.92),p(i,.92),linen,K.cloth)
  }
}

// Folded aprons and dyed cloth suspended from real hooks in a sheltered
// drying alcove, clear of the exterior window lattice even at the hem.
function drying(g:Build,a:number,h:number,c:number,seed:number){
  const y=h*.809
  g.rod([-a,y,0],[a,y,0],.032,cedar,K.bamboo,7)
  for(let i=0;i<3;i++){
    const x=(i-1)*a*.59,w=a*(i===1?.51:.435),len=h*(.39+.18*(1+sin(i+seed))*.5)
    if(i===1&&seed%3!==1){
      jacket(g.at(0,y-.097,0),a,h*.517,c)
      continue
    }
    bolt(g,x,y,0,len,w,i===1?linen:i?c:0x437079,.046*cos(seed+i))
    if(!compact)for(const j of sides)g.detail(3).box(x+j*w*.31,y-.054,.043,.039,.112,.062,brass,K.wood)
  }
}

// A desk lit through an asymmetric screen. The windows vary between a
// reading room, an open drying room, a plant veranda and a storeroom.
function writing(g:Build,a:number,h:number,c:number,seed:number){
  const desk=g.at(0,0,0),d=g.detail(2)
  const sign=seed%2?-1:1,x=sign*a*.18
  desk.box(x,0,-.012,a*1.19,.375,.473,walnut,K.wood)
  desk.box(x,.37,0,a*1.29,.067,.545,cedar,K.wood)
  for(const s of sides)d.box(x+s*a*.287,.096,.232,.51*a,.208,.047,0x995439,K.lacquer)
  // Books lean against a standing binding board and a bound manuscript
  // lies open at the other end of the desk.
  const t=g.at(x,.437,0)
  for(let i=0;i<(lite?3:5);i++){
    const u=(.27+i*.073)*sign*a
    t.box(u,0,0,.07*a,.33+.119*cos(i*2.25),.28,i%2?c:0x416368,K.cloth)
  }
  for(const s of sides){
    const r=-sign*a*.186,l=r+s*a*.217
    d.quad([r,.025,.193],[l,.048,.186],[l,.125,-.123],[r,.098,-.114],linen,K.cloth)
    if(!lite)d.detail(3).beam([r,.023,.195],[l,.045,.188],.021,.038,c,K.lacquer)
  }
  const q=g.at(-sign*a*.58,h,-.058)
  const drop=h*.263
  q.post(0,-drop,0,.022,drop,walnut,5,K.wood)
  q.post(0,-drop-.281,0,.138,.292,0xffd497,lite?6:10,K.lamp,.192)
  if(!compact)q.detail(2).post(0,-drop-.299,0,.148,.034,brass,8,K.bronze)
}

function conservatory(g:Build,a:number,h:number,c:number){
  for(const side of sides){
    const n=side>0?5:3
    const f=g.at(side*a*.355,0,0)
    turnProfile(f,1,[[0,.134,c],[.217,.193,0xb77148],[.258,.214,brass],[.295,.195,walnut],[.295,0,walnut]],lite?5:8)
    const d=f.detail(2)
    for(let i=0;i<n;i++){
      const x=a*.492*(i/(n-1)*2-1),y=h*(.27+.26*sin((i+.5)*2.85/n))*(side>0?1:.76)
      const u=.096*sin(i*3.63)
      f.quad([-.028,.291,0],[.028,.291,0],[x+.019,y,u],[x-.019,y,u],0x45643b,K.bamboo)
      for(const k of sides){
        const m=k*a*.112
        d.quad([x,y,u],[x+m*.35,y+.132,u+.064],[x+m*1.32,y+.154,u+.098],[x+m*.72,y+.042,u+.055],k>0?0x568455:0x88a654,K.leaf)
      }
    }
  }
}

// A top-hung drying shutter or a counterbalanced cloth hood shields the
// display. The props bear on the outside of the original lintel. The open
// bottom edge stays above heads, signs and the sightline into the room.
function hood(g:Build,a:number,cloth:number,kind:number,hasBoard:boolean){
  const material=kind===0?K.lacquer:K.cloth
  // The salon and the tea scales share a bay with a removable sign.
  // Terminate their lintel cap behind the sign's entire swept panel,
  // including the sheet between battens on the lighter meshes.
  const arm=hasBoard?.213:kind===1?.694:.811
  const start=hasBoard?.081:.167,drop=hasBoard?.063:.181
  const n=kind===0?1:lite?4:8
  const seam=(i:number,end:boolean):Pt=>{
    const u=i/n
    return [(2*u-1)*a,end?-drop-(kind!==0&&i%2?.045:0):0,end?arm:start]
  }
  for(let i=0;i<n;i++){
    const color=kind===2&&i%2?tint(cloth,1.26):cloth
    g.quad(seam(i,false),seam(i,true),seam(i+1,true),seam(i+1,false),color,material)
  }
  g.box(0,-drop-.061,arm,a*2+.07,.079,.062,kind===0?cedar:brass,K.wood)
  if(kind===0&&!lite)for(let i=0;i<4;i++){
    const t=(i+.42)/4
    g.detail(3).box(0,-t*drop-.044,start+(arm-start)*t,a*2,.043,hasBoard?.022:.048,cedar,K.wood)
  }
  for(const j of sides){
    const x=j*(a-.076)
    g.rod([x,-.678,hasBoard?.153:.19],[x,-drop-.016,arm],.026,walnut,K.bronze,5)
    if(!lite){
      const t=g.detail(2)
      t.box(x,-.776,.155,.081,.188,.133,walnut,K.wood)
      t.tube([x,-.704,.21],[x,-.704,.27],.033,.043,brass,6,K.bronze)
      t.beam([x,-.024,start-.019],[x,-drop-.02,arm],.047,.065,cedar,K.wood)
    }
  }
}

export function workroom(g:Build,w:number,sill:number,high:number,room:Niche){
  const {trade,face,floor,span:a}=room,[cloth,glaze,principal,serial]=trades[trade]
  const h=high-sill,seed=serial*7+floor+face
  const back=-depth+.015
  const light=seed%4===1?0x6b9797:seed%4===2?0xc38f65:0xffddaa
  const frame=g.at(0,sill,0)
  frame.quad([-a,0,back],[a,0,back],[a,h,back],[-a,h,back],light,seed%4===1?K.darkGlass:K.lamp,
    undefined,undefined,[tint(light,.39),tint(light,.55),light,tint(light,.74)])
  const d=frame.detail(1)
  // Inset transom with an illuminated paper lattice. At narrow corner
  // apertures wider timber shutters occupy the remainder of the bay.
  const wing=w/2-a-.143
  for(const j of sides){
    if(wing>.048)d.box(j*(a+wing*.5),-.04,.035,wing,h+.095,.072,cloth,K.lacquer)
    if(lite){
      // Two visible surfaces of the jamb. Its other four sides meet
      // the wall, the sill, the head and the existing casement.
      const u=j*(a-.051)
      d.quad([u,0,0],[u,0,-.598],[u,h,-.598],[u,h,0],walnut,K.wood)
      d.quad([u,0,0],[j*a,0,0],[j*a,h,0],[u,h,0],walnut,K.wood)
    }else d.box(j*(a-.02),0,-.299,.061,h,.598,walnut,K.wood)
    const x=j*a*.681
    if(lite)d.quad([x-.021,0,-.65],[x+.021,0,-.65],[x+.021,h,-.65],[x-.021,h,-.65],walnut,K.wood)
    else d.box(x,0,-.674,.042,h,.054,walnut,K.wood)
  }
  if(lite){
    const y=h*.825
    d.quad([-a,y,-.669],[a,y,-.669],[a,y+.063,-.669],[-a,y+.063,-.669],walnut,K.wood)
  }else d.box(0,h*.825,-.683,2*a,.063,.041,walnut,K.wood)
  if(!lite){
    const e=d.detail(2)
    e.box(0,h-.052,-.322,a*1.95,.051,.147,0x693731,K.wood)
    e.box(0,h-.063,-.327,a*1.48,.012,.093,0xffd89b,K.lamp)
  }
  const f=d.at(0,0,-.348)
  if(!floor){
    if(face===principal){
      showpiece(f,a,h,trade,cloth,glaze)
      hood(d.at(0,h+.046,0),min(w*.5-.211,a+.198),cloth,serial%3,trade==='salon'||trade==='scale')
    }
    else stock(f,a,h,trade,cloth,glaze,face)
  }else if(washWindow(room))drying(d.at(0,0,-.162),a,h,cloth,seed)
  else if(floor>1||seed%4===0)writing(f,a,h,cloth,seed)
  else if(seed%4===1)conservatory(f,a,h,glaze)
  else if(seed%4===2)drying(f,a,h,cloth,seed)
  else stock(f,a,h,trade,cloth,glaze,2)
}
