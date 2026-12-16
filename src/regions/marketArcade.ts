import {Build,K} from '../geometry'
import {sides} from '../craft'
import {half,PI,TAU,cos,sin,tint,min,type Pt,type XZ} from '../math'
import {mould,clipped,arch,turnProfile,panel,disk,bezier,sweep} from './marketCarving'
import {caseLight} from './detail-cabinet'

// The shop windows are actual shallow rooms. Keep the complete building as
// one collider and close the returns behind the posts at the two corners.
const depth=.764,walnut=0x552b29,bronze=0xb07641,gilt=0xf0c27d,iron=0x273843
export function recessedWall(g:Build,w:number,d:number,h:number,paint:number){
  g.collider(0,0,0,w,h,d,'wall','wood')
  g.box(0,0,-depth/2,w,h,d-depth,paint,K.plaster)
  for(const j of sides)g.box(j*(w/2-.096),0,(d-depth)/2,.192,h,depth,paint,K.plaster)
  g.box(0,h-.673,(d-depth)/2,w-.384,.673,depth,paint,K.plaster)
}

function reveal(g:Build,w:number,sill:number,top:number,light:number,dim:boolean){
  const a=w/2-.119
  g.box(0,0,-.361,w,sill,.813,walnut,K.wood)
  g.box(0,top,-.365,w,.626,.799,0x502629,K.wood)
  for(const j of sides)g.box((w/2-.061)*j,sill,-.363,.124,top-sill,.816,0x763831,K.wood)
  const dark=tint(light,.38)
  g.quad([-a,sill,-.747],[a,sill,-.747],[a,top,-.747],[-a,top,-.747],
    light,dim?K.darkGlass:K.lamp,undefined,undefined,[dark,tint(light,.58),light,tint(light,.68)])
  const rib=g.detail(1)
  for(const j of sides)rib.box(j*a*.66,sill,-.708,.052,top-sill,.092,walnut,K.wood)
  rib.box(0,top-.28,-.704,a*2,.054,.102,0x744237,K.wood)
  rib.box(0,top-.127,-.338,a*2,.117,.146,0x321f23,K.wood)
}

// Folded panels are tied back part way up the window. The inner leading
// edges descend in a catenary and catch the light along a narrow woven hem.
function drape(g:Build,w:number,h:number,col:number){
  const rows=[[0,.66],[.124,.825],[.285,.321],[.54,.68],[.824,1.35],[1,1.618]]
  for(const j of sides){
    const p=(i:number,u:number):Pt=>{
      const [v,full]=rows[i]
      const x=w*.5-.106-min(.524,w*.146)*u*full
      return [x*j,h*v+.046*(1-v)*sin(PI*u),-.242+.064*cos(u*5*PI+.36*v)+.092*sin(PI*v)]
    }
    for(let i=1;i<rows.length;i++)for(let k=0;k<9;k++){
      const u=k/9,v=(k+1)/9
      const dye=k===8?gilt:k%3===1?tint(col,.819):col
      g.quad(p(i-1,u),p(i-1,v),p(i,v),p(i,u),dye,K.cloth,[[u,0],[v,0],[v,1],[u,1]])
    }
    const a=p(2,.07),b=p(2,.997)
    g.beam([a[0],a[1],-.074],[b[0],b[1],-.074],.053,.047,gilt,K.gold)
  }
}

export function pendant(g:Build,drop:number,r:number,glaze:number){
  const f=g.at(0,-drop,0),d=f.detail(2)
  f.post(0,r*.72,0,.017,drop-r*.72,iron,6,K.rubber)
  turnProfile(f,r,[
    [0,.71,0xffc382,K.lamp],[.09,.87,0xffe3a8,K.lamp],[.214,.946,bronze,K.bronze],
    [.231,1.067,glaze],[.31,1.021,glaze],[.47,.697,glaze],[.624,.492,gilt,K.bronze],
    [.661,.384,iron,K.enamel],[.858,.366,iron],[.879,0,iron]
  ],12)
  d.oval(0,.058*r,0,.726*r,.168*r,.726*r,0xffefc4,K.lamp,10,4)
  d.post(0,r*.741,0,r*.379,r*.062,bronze,10,K.bronze)
}

export function upstairs(g:Build,w:number,sill:number,top:number){
  const light=sin(g.x*.548+g.z*.691),h=top-sill,d=g.detail(2)
  reveal(g,w,sill,top,light<-.71?0x759296:light<0?0xffcb98:0xffe6ba,light<-.71)
  const y=g.at(0,sill,0)
  if(light<.58)drape(y.detail(2),w,h,light<0?0x3c6966:0xb6543c)
  if(light>-.71&&light<.83)pendant(y.at(w*light*.167,h-.091,-.431,0,1),h*.376,.227,0x894331)
  // A shallow bookcase at the back silhouettes the porcelain against the shade.
  if(light>.046){
    const a=w*(light>.6?-.179:.174)
    d.box(a,sill+.027,-.417,w*.416,.358,.423,0x60342d,K.wood)
    d.box(a,sill+.361,-.401,w*.461,.057,.51,0x7c4934,K.wood)
    turnProfile(d.at(a+.09,sill+.419,-.433),.405,[
      [0,.265,0x365658],[.461,.442,0x48827e],[.728,.361,0x49857f],
      [1.058,.147,0x568e8c],[1.264,.171,bronze],[1.296,0,bronze]
    ],8)
    for(let k=0;k<3;k++)d.box(a-.314,sill+.416+k*.067,-.367,.267+k*.051,.064,.222,
      k===1?0xd3a567:0x624138,K.cloth)
  }
}

export type Shop='tea'|'sugar'|'dumpling'|'bakery'|'fruit'
const finishes={
  tea:[0x1a675f,0x53a391,'茶'],sugar:[0x9c3650,0xe89173,'蜜'],
  dumpling:[0xa12e24,0xe48746,'汤'],bakery:[0x8d4c2d,0xefad51,'饼'],
  fruit:[0x336b4a,0x93c580,'果']
} as const

// Lacquer caddy, wax-sealed tea packet and paper-wrapped pastry box. Small
// gold bands are integrated into each profile so there are no coplanar decals.
export function packet(g:Build,col:number,scale=1){
  const r=scale
  g.bevel(0,0,0,.397*r,.19*r,.283*r,col,K.cloth,.025*r)
  g.box(0,.135*r,0,.407*r,.025*r,.294*r,tint(col,1.193),K.cloth)
  g.box(-.072*r,.002*r,0,.037*r,.192*r,.304*r,0xf9ce87,K.cloth)
  g.box(0,.158*r,0,.399*r,.039*r,.04*r,0xf9ce87,K.cloth)
  g.post(-.072*r,.194*r,0,.046*r,.021*r,0xa92822,7,K.lacquer)
}
function caddy(g:Build,col:number,h:number){
  turnProfile(g,h,[
    [0,.316,bronze,K.bronze],[.074,.345,col,K.lacquer],[.808,.345,gilt,K.bronze],
    [.853,.36,col,K.lacquer],[.959,.36,bronze,K.bronze],[1,.266,col,K.lacquer],[1,0,col]
  ],8)
  const w=h*.094
  g.quad([-w,h*.27,h*.347],[w,h*.27,h*.347],[w,h*.729,h*.347],[-w,h*.729,h*.347],0xffebbd,K.cloth)
  g.quad([-w*.6,h*.323,h*.35],[w*.6,h*.323,h*.35],[w*.6,h*.425,h*.35],[-w*.6,h*.425,h*.35],0xb92223,K.lacquer)
}
function wares(g:Build,kind:Shop,i:number,c:number){
  if(kind==='tea')caddy(g,i%2?c:0x347673,.354+.106*(1+sin(i*4)))
  if(kind==='bakery'){
    packet(g,i%2?0xf5c584:c)
    if(i%3!==0)packet(g.at(.007,.203,-.017,.118),i%2?c:0xefc16b,.917)
  }
  if(kind==='sugar'){
    const glaze=[0x4c8585,0xcb6658,0xe4b258,0xf2d6b5][i%4]
    turnProfile(g,.451+.1*sin(i*3.72),[
      [0,.236,c],[.077,.264,glaze],[.419,.376,glaze],[.693,.329,glaze],
      [.822,.183,bronze],[.886,.196,c,K.lacquer],[.974,.095,bronze],[1,0,bronze]
    ],9)
  }
  if(kind==='dumpling'){
    const n=1+i%3
    for(let j=0;j<n;j++)turnProfile(g.at(0,j*.141,0),1,[
      [0,.179,0xb57438,K.wood],[.023,.194,0xe8ae61,K.wood],[.123,.194,0xaf5d2b,K.wood],
      [.14,.186,0xdca251,K.wood],[.147,0,0xbc7839,K.wood]
    ],9)
  }
  if(kind==='fruit'){
    g.post(0,0,0,.173,.142,0xbe7442,8,K.wood,.241)
    for(let j=0;j<4;j++){
      const a=TAU*j/3
      g.oval(j===3?0:.115*cos(a),j===3?.28:.163,j===3?0:.115*sin(a),
        .094,.111,.091,[0xe79233,0xe94c37,0xf6b63e][i%3],K.opaque,6,3)
    }
  }
}

export function shopWindow(g:Build,w:number,h:number,kind:Shop,index:number){
  const [c,light]=finishes[kind]
  const top=h-.426,sill=h*.201,edge=w/2-.123,seed=Math.round(Math.abs(g.x+g.z*.59))+index
  const wood=kind==='tea'?0x56342c:0x733125,d=g.detail(1),f=g.detail(2)
  reveal(g,w,sill,top,kind==='tea'?0xfac584:0xfdd499,false)
  d.box(0,sill-.129,.023,w-.052,.149,.52,wood,K.wood)
  d.box(0,sill+.006,.076,w-.239,.034,.446,bronze,K.bronze)
  d.box(0,sill+.038,-.211,w-.224,.074,.788,0xb26a42,K.wood)
  d.box(0,top-.49,.069,w-.056,.109,.181,wood,K.wood)
  d.box(0,top-.409,.167,w-.157,.023,.026,gilt,K.bronze)
  for(const j of sides){
    d.box(j*edge,.373,.058,.189,top-.301,.199,wood,K.wood)
    f.box(j*edge,.596,.153,.087,.148,.025,bronze,K.bronze)
    f.box(j*(edge-.088),sill+.132,.118,.027,top-sill-.609,.041,bronze,K.bronze)
    const x=edge*j
    mould(f,[[x,top-.91],[x-.14*j,top-.875],[x-.219*j,top-.698],
      [x-.38*j,top-.648],[x-.487*j,top-.451]],.083,.081,.067,wood,K.wood)
  }
  const r=(w-.357)/2
  if(kind==='bakery'||kind==='dumpling'){
    for(let j=-3;j<=3;j++)mould(f,arch(j*r*.271,top-.431,r*.132,.314,9),.043,.049,.022,c,K.lacquer)
  }else{
    const n=kind==='tea'?3:5
    for(let i=0;i<n;i++){
      const x=(2*i+1-n)/n*r,R=.826*r/n
      mould(f,[[x-R,top-.219],[x,top-.379],[x+R,top-.219],[x,top-.043]],.047,.037,.024,c,K.lacquer,true)
    }
  }
  // A stepped case on one side leaves a long unbroken pool of warm light.
  const side=index%2?1:-1,row=sill+.789,offset=side*w*.164
  d.box(offset,row-.071,-.346,w*.526,.068,.573,wood,K.wood)
  d.box(offset,row-.035,-.051,w*.523,.029,.023,gilt,K.bronze)
  // Concealed strip and two returned support brackets. The back rail ties
  // the stepped shelf into the case even with the finer braces culled.
  d.box(offset,row-.105,-.678,w*.532,.109,.15,walnut,K.wood)
  caseLight(d.at(offset,row-.071,-.172),w*.417)
  for(const j of sides)f.beam([offset+j*w*.169,row-.439,-.692],[offset+j*w*.169,row-.071,-.128],.069,.067,walnut,K.wood)
  const n=Math.min(6,Math.floor((w-.498)/.502))
  for(let i=0;i<n;i++){
    const x=((i+.5)/n-.5)*(w-.565)
    wares(f.at(x,sill+.112,-.186+.072*sin(i*4+seed),.136*sin(i*4)),kind,i+seed,i%2?c:light)
    if(i%2===0){
      // Folded stock tags rest on the display ledge, below the goods.
      const tag=g.detail(3).at(x,sill+.113,.135)
      tag.beam([0,0,.021],[0,.088,-.024],.17,.014,0xedd7ac,K.cloth)
      tag.beam([0,0,-.071],[0,.088,-.024],.166,.009,0xcaa373,K.cloth)
      tag.quad([-.083,0,.031],[.083,0,.031],[.083,.088,-.014],[-.083,.088,-.014],0xffebc2,K.cloth)
      tag.quad([-.074,.008,.031],[-.052,.008,.031],[-.052,.08,-.006],[-.074,.08,-.006],c,K.lacquer)
      for(const [y,l]of [[.024,.078],[.054,.099]]){
        const z=.036-.512*y
        tag.quad([-.03,y,z],[l-.03,y,z],[l-.03,y+.009,z-.005],[-.03,y+.009,z-.005],walnut,K.lacquer)
      }
    }
  }
  const count=Math.floor(w*.525/.495)
  for(let i=0;i<count;i++){
    const x=offset+((i+.5)/count-.5)*w*.51
    wares(f.at(x,row-.003,-.321,.085*i),kind,i+seed+3,i%2?light:c)
  }
  pendant(d.at(-side*w*.227,top-.081,-.32),.75+.119*(seed%3),.209,c)
  if(index%2===0){
    // Rolled bamboo shade with a pair of cord loops, set behind the transom.
    const X=.195*w,dz=-.056
    f.tube([X-w*.23,top-.542,dz],[X+w*.23,top-.542,dz],.067,.067,0xd39863,10,K.wood)
    for(const s of sides){
      const x=X+s*w*.167
      f.tube([x-.021,top-.542,dz],[x+.021,top-.542,dz],.077,.077,walnut,9,K.wood)
      f.box(x,top-.539,dz,.043,.537,.032,walnut,K.wood)
      f.box(x,top-.158,dz,.087,.103,.113,bronze,K.bronze)
    }
  }
}

// A blade sign projects from the jamb. It reads from either end of a lane.
// Each trade has a different hanging silhouette and one shared atlas cell.
export function tradeSign(g:Build,kind:Shop){
  const [c,,glyph]=finishes[kind],a=g.at(0,0,1.105,half,1),d=a.detail(2)
  const H=.74
  a.bevel(1.012,-.062,0,.211,.921,.248,iron,K.panel,.031)
  a.box(.212,H,0,1.654,.088,.114,iron,K.bronze)
  a.beam([.982,.175,0],[.46,H,0],.067,.079,bronze,K.bronze)
  a.oval(-.629,H+.041,0,.078,.077,.081,gilt,K.gold,10,5)
  for(const i of sides){
    d.post(.189*i,.318,0,.022,.449,gilt,7,K.bronze)
    d.post(.189*i,.619,0,.039,.048,iron,8,K.bronze)
  }
  const edge=(r:number)=>{
    if(kind==='tea'||kind==='fruit')return disk(0,0,.483*r,24)
    if(kind==='sugar'){
      const pts:XZ[]=[]
      for(let j=0;j<36;j++){
        const t=j*TAU/36,b=r*(.477+.04*cos(t*6))
        pts.push([b*cos(t),b*sin(t)])
      }
      return pts
    }
    return clipped(.894*r,(kind==='dumpling'?1.126:.976)*r,.153*r)
  }
  for(const side of sides){
    const b=a.at(0,0,0,side<0?PI:0)
    panel(b,edge(1),.076,0,iron,K.bronze)
    panel(b,edge(.927),.088,.075,c,K.lacquer)
    mould(b.detail(2),edge(.931),.088,.034,.014,gilt,K.gold,true)
    b.sign(0,-.348,.106,.696,.696,glyph,0xffefbe,-1,'round')
  }
  d.post(0,-.692,0,.024,.254,gilt,6,K.bronze)
  d.oval(0,-.632,0,.065,.061,.067,0xe2863c,K.lacquer,8,4)
  turnProfile(d.at(0,-.846,0),1,[[0,.092,0x962a27,K.cloth],[.034,.084,0xca402e,K.cloth],
    [.15,.039,gilt,K.gold],[.197,.045,gilt,K.gold],[.211,0,gilt]],8)
}

export function kitchenRack(g:Build,w:number,c:number){
  const f=g.detail(2)
  f.rod([-w/2,0,0],[w/2,0,0],.026,bronze,K.bronze,8)
  for(const s of sides)f.box(s*w*.479,-.066,-.141,.071,.128,.355,iron,K.panel)
  for(let j=0;j<3;j++){
    const x=w*(j-1)*.29,a=f.at(x,-.028,0,.19*sin(j+g.x))
    sweep(a,bezier([0,-.047,.037],[0,.113,.09],[0,.073,-.126],[0,-.069,-.033],7),.011,.01,gilt,K.bronze,5)
    if(j===1){
      a.bevel(0,-.461,0,.229,.397,.044,0xce8b53,K.wood,.021)
      a.bevel(0,-.111,0,.066,.097,.041,0xbd7043,K.wood,.011)
      a.box(0,-.434,.023,.201,.021,.009,c,K.lacquer)
    }else{
      a.post(0,-.369,0,.016,.346,j===0?c:iron,8,K.enamel)
      a.post(0,-.147,0,.023,.087,bronze,8,K.bronze)
      a.oval(0,-.41,0,.089,.109,.044,j===0?0x82a0a4:0xdaad66,K.bronze,10,5)
      a.oval(0,-.406,.022,.074,.092,.032,j===0?0x4e6b70:0x865737,K.bronze,10,4)
    }
  }
}
