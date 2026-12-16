import { Build,K,signUV } from '../geometry'
import { C,sides } from '../craft'
import { PI,TAU,sin,cos,abs,min,type Pt,type XZ } from '../math'
import { arch,disk,clipped,mould,panel,sweep,bezier } from './marketCarving'

const brass=0xe8bc6c, bronze=0xad7135, lacquer=0x853024, walnut=0x552922

// Cut a scalloped timber tablet and follow its outline with a brass lip. The
// painted glyphs can use the same slot at any scale and on both sides.
export function letterboard(g:Build,text:string,w:number,h:number,main=false){
  const f=g.at(0,h*.5,0),d=f.detail(2)
  const oval=text.length<3
  const profile=(scale:number):XZ[]=>{
    if(oval)return arch(0,0,w*.562*scale,h*.625*scale,26,0,TAU).slice(0,-1)
    const quarter:XZ[]=[[.548,0],[.543,.112],[.516,.218],[.502,.247],[.489,.433],[.448,.435],[.418,.542],[.12,.543],[.068,.599],[0,.629]]
    const top=[...quarter,...quarter.slice(0,-1).reverse().map(([x,y])=>[-x,y]as XZ)]
    return [...top,...top.slice(1,-1).reverse().map(([x,y])=>[x,-y]as XZ)].map(([x,y])=>[x*w*scale,y*h*scale])
  }
  f.box(0,-h*.405,-.108,w*.924,h*.81,.215,0x303340,K.panel)
  const carved=f.detail(1)
  panel(carved,profile(1),.078,-.126,0x652420,K.lacquer)
  panel(carved,profile(.924),.109,.078,main?0x3e2221:oval?0x27665d:0x4b2f2a,K.lacquer)
  const rim=f.detail(1)
  mould(rim,profile(.966),.076,h*.067,.035,brass,K.gold,true)
  mould(d,profile(.869),.111,h*.021,.007,0xf1c77e,K.gold,true)
  const color=0xffdf91
  const width=oval?w*.699:w*.824,height=h*(oval?.829:.854)
  const slot=f.geo.atlas.slot(text,color,-1,'text')
  const [u0,v0,u1,v1]=signUV(slot),x=width*.5,y=height*.5
  carved.quad([-x,-y,.137],[x,-y,.137],[x,y,.137],[-x,y,.137],0xffffff,K.sign,
    [[u0,v1],[u1,v1],[u1,v0],[u0,v0]])
  for(const i of sides){
    const x=w*.49*i
    d.tube([x,0,.093],[x,0,.128],h*.091,h*.069,bronze,10,K.bronze)
    d.tube([x,0,.128],[x,0,.137],h*.048,h*.045,lightJade,8,K.lamp)
    const u=carved.at(x,0,-.172)
    u.bevel(0,-h*.339,0,.176,h*.688,.13,0x485262,K.panel,.037)
    u.box(.081*i,-h*.238,.059,.031,h*.476,.034,0xffe69a,K.lamp)
  }
  if(!oval)for(const i of sides){
    const y=i*.473*h
    for(const j of sides){
      const scroll:XZ[]=[]
      for(let k=0;k<12;k++){
        const t=k/11
        const r=h*.094*(1-.72*t)
        scroll.push([j*(w*.065+r*cos(t*TAU)),y+i*r*sin(t*TAU)])
      }
      mould(d,scroll,.118,.018,0,brass)
      d.box(j*w*.256,y-.021,.109,w*.256,.031,.063,0xde9e4b,K.gold)
    }
  }
}
const lightJade=0xb2d6b6

function frette(g:Build,x:number,y:number,sx:number,sy:number,z:number){
  const path:XZ[]=[[0,.992],[0,.39],[.136,.39],[.136,.136],[.532,.136],[.532,.287],[.3,.287],[.3,0],[1,0]]
  mould(g,path.map(([u,v])=>[x+sx*u,y+sy*v]),z,.043,0,0x955034,K.wood)
}

// The central pivot catches a short spray of leaves in an oval casement.
// Each leaf is folded across its vein instead of lying flat on the glass.
function sprig(g:Build,r:number,z:number,right:number){
  const point=(x:number,y:number,d=0):Pt=>[x*right*r,y*r,z+d]
  const branch=bezier(point(-.794,-.592),point(-.374,-.472),point(.164,.452),point(.679,.43),11)
  sweep(g,branch,.024,.007,0x79412d,K.wood,4)
  for(let j=0;j<9;j++){
    const [x,y]=branch[j+2]
    const a=(j%2===0?2.04:-.721)+.367*sin(j*4)
    const l=(.324-.062*sin(j))*r
    const q=(u:number,v:number,d=0):Pt=>[x+right*l*(u*cos(a)-v*sin(a)),y+l*(u*sin(a)+v*cos(a)),z+d]
    for(const s of sides)g.quad(q(0,0),q(.42,.148*s),q(1,.132),q(.405,.023,.024),s>0?0xe5b960:0xb4813c,K.gold)
  }
}

function moon(g:Build,r:number,variant:number){
  const f=g.detail(2),d=g.detail(3)
  const wood=variant?0x712e20:0x643322
  mould(f,disk(0,0,r,32),.118,.131,.083,wood,K.lacquer,true)
  mould(d,disk(0,0,r*.983,32),.205,.021,0,brass,K.gold,true)
  if(!variant)sprig(d,r*.879,.164,1)
  else{
    const circle=disk(0,0,.817*r,26)
    mould(d,circle,.146,.033,0,bronze,K.gold,true)
    for(let i=0;i<8;i++){
      const a=TAU*i/8
      const pt=(r0:number,a0:number):XZ=>[r0*r*cos(a+a0),r0*r*sin(a+a0)]
      mould(f,[pt(.808,0),pt(.662,.213),pt(.568,.227),pt(.517,0),pt(.568,-.227),pt(.662,-.213),pt(.808,0)],.147,.041,0,0xa44b2f,K.wood)
    }
    mould(f,disk(0,0,r*.504,18),.152,.048,0,bronze,K.gold,true)
  }
}

function fan(g:Build,w:number,h:number){
  const q=g.detail(2),d=g.detail(3)
  const r=w*.475,b=h*.382,y=h*.118
  mould(q,arch(0,y,r,b,19),.127,.115,.074,walnut,K.wood)
  mould(d,arch(0,y,r,b,19),.206,.019,0,brass)
  mould(q,arch(0,y,.294*r,.382*b,9),.134,.084,.037,lacquer,K.wood)
  for(let j=1;j<12;j++){
    const t=j*PI/12,X=r*cos(t),Y=b*sin(t)
    mould(q,[[.294*X,y+.382*Y],[X,y+Y]],.143,.037,0,j%2===0?walnut:bronze,j%2===0?K.wood:K.gold)
  }
  mould(q,[[-r,y],[r,y]],.129,.062,.048,walnut,K.wood)
  for(const s of sides){
    for(const fraction of [.36,.693]){
      const x=s*r*fraction
      mould(q,[[x,-h/2],[x,y]],.118,.068,.044,0x72372d,K.wood)
    }
    frette(d,s*r*.31,-h*.425,-s*r*.273,h*.214,.144)
  }
}

export function windowCarving(g:Build,w:number,sill:number,high:number,upper:boolean,door:boolean){
  const inn=abs(g.x+71.5)<8.321&&abs(g.z+120.15)<6.027
  const lane=abs(g.z+111.9)<3.45||abs(g.z+100.2)<1.092||abs(g.z+73.7)<.66
  if(!inn&&!lane||door)return false
  const h=high-sill,pane=w-.348
  const f=g.at(0,sill+h/2,0),d=f.detail(2)
  const style=Math.abs(Math.round(g.x*.373+g.z*.426))%3
  if(g.y>4&&!inn&&style!==1)return false
  if(style===1&&pane<4.1&&(!inn||upper))fan(f,pane,h)
  else{
    const r=min(pane*.251,h*.4)
    moon(f,r,style%2)
    for(const j of sides){
      const X=(pane*.5+r)/2
      mould(d,[[r*j,-h/2],[r*j,h/2]],.123,.079,.048,walnut,K.wood)
      mould(d,[[X*j,-h/2],[X*j,h/2]],.128,.041,0,lacquer,K.wood)
      mould(d,[[r*j,0],[pane*.5*j,0]],.126,.069,.058,walnut,K.wood)
      for(const k of sides){
        const y=(h*.5-.043)*k
        frette(d,pane*.5*j,y,-j*(pane*.5-X)*.942,-k*h*.297,.134)
        mould(d,[[r*j,y],[r*j*.379,r*.991*k],[0,r*k]],.134,.067,0,0x6d312a,K.wood)
      }
    }
  }
  for(const j of sides){
    const y=(h*.5-.019)*j
    d.box(0,y-.044,.164,w-.159,.086,.109,0x722824,K.wood)
    d.box(0,y-j*.038,.218,w-.279,.012,.019,0xca8652,K.gold)
  }
  return true
}

// Double-sided timber lattice. The central roundel remains open, so a player
// standing outside can see the tables and the door on the opposite side.
export function slidingScreen(f:Build,w:number,h:number){
  const pivot=1.922,r=.732
  f.bevel(0,.041,0,w,.807,.123,0x913a2b,K.lacquer,.021)
  f.bevel(0,.841,0,w,.106,.168,walnut,K.wood,.029)
  f.bevel(0,h-.141,0,w,.148,.169,walnut,K.wood,.029)
  for(const j of sides){
    f.bevel(j*(w*.5-.073),0,0,.152,h,.184,0x942e22,K.lacquer,.026)
    for(const x of [1.096,.894]){
      f.box(x*j,.922,0,.049,h-1.022,.089,walnut,K.wood)
    }
    for(let i=0;i<3;i++){
      const x=j*(.15+i*.299),dh=Math.sqrt(r*r-Math.min(.512,x*x))
      f.box(x,.944,0,.045,pivot-dh-.911,.072,walnut,K.wood)
      f.box(x,pivot+dh-.035,0,.045,h-pivot-dh-.061,.072,walnut,K.wood)
    }
    const q=f.at(0,0,j*.041,j>0?0:PI)
    const a=q.at(0,pivot,0)
    mould(a,disk(0,0,r,40),-.053,.164,.072,0x632725,K.wood,true)
    mould(a,disk(0,0,r,40),.019,.071,.017,0xe6b263,K.gold,true)
    mould(a,disk(0,0,r*.818,32),-.03,.043,.04,0x83432c,K.wood,true)
    for(let i=0;i<12;i++){
      const u=i*TAU/12
      a.beam([r*.803*sin(u),r*.804*cos(u),0],[r*.934*sin(u),r*.934*cos(u),0],.037,.041,walnut,K.wood)
    }
    for(const s of sides){
      for(const t of sides){
        frette(a,s*1.179,t*.917,-s*.572,-t*.587,.018)
        a.tube([s*1.013,t*.697,.003],[s*1.013,t*.697,.043],.04,.028,brass,7,K.gold)
      }
    }
    const lower=q.at(0,.445,.039)
    panel(lower,clipped(w-.451,.562,.101),.037,-.042,0x702921,K.lacquer)
    mould(lower,clipped(w-.431,.588,.114),.018,.058,.033,0xa74f2b,K.wood,true)
    mould(lower,clipped(w-.57,.474,.086),.04,.014,0,brass,K.gold,true)
    for(let i=-2;i<=2;i++)for(let row=0;row<3;row++){
      const r0=.188-row*.04
      mould(lower,arch(i*.384,-.084,r0,r0*.95,9),.042,.016,0,0xb97844)
    }
    const v=q.at(.995*j,1.423,.027)
    panel(v,clipped(.215,.571,.066),.031,-.041,0x573126)
    for(const i of sides)v.tube([0,.192*i,.019],[0,.192*i,.094],.069,.032,brass,10,K.gold)
    sweep(v,bezier([0,-.193,.091],[-.041,-.161,.196],[-.04,.163,.196],[0,.193,.092]),.036,.034,0xe2a658,K.gold,8)
  }
}
