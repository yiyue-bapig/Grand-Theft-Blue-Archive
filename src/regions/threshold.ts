import {Build,K} from '../geometry'
import {PI,TAU,cos,sin,type Pt} from '../math'
import {petal,rosette} from '../ornament'
import {cloudSpandrel} from '../joinery'

const ink=0x492729, rose=0x8c2e23,amber=0xd5a257,tip=0xf4ce86,jade=0x1c6060

// Swept brass rod with a complete toroidal cross section. The bend and end
// tangents are shared by adjoining segments, even on an elliptical fanlight.
function loop(g:Build,x:number,y:number,z:number,w:number,h:number,r:number,col:number,k:number,arc=TAU,n=36,m=7){
  const b=g.geo.get(g.x,g.z,g.level)
  for(let i=0;i<=n;i++){
    const a=i*arc/n,ca=cos(a),sa=sin(a),inv=1/Math.hypot(h*ca,w*sa)
    const u=h*ca*inv,v=w*sa*inv
    for(let j=0;j<=m;j++){
      const t=j*TAU/m,c=cos(t),s=sin(t),nx=u*c,ny=v*c
      const p=g.p(x+w*ca+nx*r,y+h*sa+ny*r,z+s*r)
      const l=b.point(p[0],p[1],p[2],g.c*nx+g.s*s,ny,g.c*s-g.s*nx,col,k,w*a,r*t)
      if(i&&j){b.face(l-m-2,l-1,l);b.face(l-m-2,l,l-m-1)}
    }
  }
}
function pull(g:Build){
  g.tube([0,0,0],[0,0,.012],.169,.151,0x6a432f,24,K.bronze)
  g.tube([0,0,.012],[0,0,.020],.146,.145,jade,24,K.enamel)
  loop(g,0,0,.019,.146,.146,.009,amber,K.gold,TAU,24,5)
  for(let j=0;j<10;j++){
    const a=j*TAU/10
    petal(g,0,0,.022,.14*sin(a),.14*cos(a),.023,.012,amber,K.bronze)
  }
  g.oval(0,-.012,.037,.065,.052,.036,tip,K.bronze,14,7)
  loop(g,0,-.155,.058,.126,.145,.019,0xd09947,K.bronze,TAU,32,8)
  g.tube([-.049,-.02,.054],[.049,-.02,.054],.031,.031,0xefbc62,10,K.gold)
}
export function hallLeaf(g:Build,w:number,h:number){
  const half=w*.5
  g.bevel(0,0,0,w,h,.17,rose,K.wood,.022)
  for(const s of [-1,1]){
    g.bevel(s*(half-.10),0,0,.188,h,.245,ink,K.lacquer,.025)
    g.bevel(0,s>0?h-.248:.066,0,w,.182,.236,ink,K.lacquer,.022)
  }
  for(const side of [-1,1]){
    const d=g.at(0,0,0,side<0?PI:0)
    d.bevel(0,.303,.085,w-.451,h-.606,.024,0xa8392f,K.lacquer,.011)
    for(const s of [-1,1]){
      d.bevel(s*(half-.173),.186,.127,.034,h-.372,.019,amber,K.bronze,.008)
      d.bevel(s*(half-.236),.276,.102,.041,h-.552,.028,0xd07043,K.lacquer,.009)
      d.bevel(0,s<0?.226:h-.253,.12,w-.336,.028,.027,amber,K.bronze,.007)
      for(const j of [-1,1]){
        const f=d.at(s*(half-.21),j<0?.254:h-.254,.118)
        f.tri([0,0,.006],[-s*.38,0,.006],[0,-j*.415,.006],0xb57638,K.bronze)
        petal(f,-s*.026,-j*.033,.01,-s*.29,-j*.239,.062,.023,tip)
        petal(f,-s*.014,-j*.121,.014,-s*.063,-j*.353,.033,.024,amber)
        rosette(f.at(-s*.104,-j*.113,.029),amber,.076,0,6)
      }
    }
    for(const py of [.933,3.54]){
      d.bevel(0,py-.064,.11,w-.344,.128,.06,ink,K.wood,.018)
      d.box(0,py-.011,.143,w-.423,.022,.008,amber,K.bronze)
    }
    for(const y of [.604,1.29,3.18,3.901])for(let x=-2;x<=2;x++){
      if(y===1.29&&x===0)continue
      d.tube([x*.246,y,.092],[x*.246,y,.109],.056,.049,0x966239,10,K.bronze)
      d.oval(x*.246,y,.111,.043,.043,.033,tip,K.gold,10,5)
    }
    d.tube([0,2.267,.094],[0,2.267,.106],.568,.537,0x63302b,32,K.lacquer)
    for(const r of [.548,.483])loop(d,0,2.267,.118,r,r,.012,amber,K.gold,TAU,36,5)
    // Raised lotus petals and a circular inset painted with the academy seal.
    for(let j=0;j<16;j++){
      const a=TAU*j/16
      petal(d,.426*sin(a),2.267+.426*cos(a),.11,.218*sin(a),.218*cos(a),.038,.025,amber)
    }
    const coin=d.at(0,2.267,.106)
    coin.tube([0,0,0],[0,0,.031],.396,.376,jade,36,K.enamel)
    loop(coin,0,0,.029,.367,.367,.012,tip,K.gold,TAU,32,6)
    loop(coin,0,0,.028,.329,.329,.006,amber,K.bronze,TAU,32,5)
    for(const i of [-1,0,1]){
      const high=i?.09:.224
      coin.bevel(i*.174,-.159,.043,.041,.152+high,.041,tip,K.gold,.011)
      coin.tube([i*.174-.007,high+.012,.042],[i*.174,high-.021,.042],.032,.022,tip,8,K.gold)
    }
    coin.bevel(0,-.133,.044,.359,.044,.036,tip,K.gold,.009)
    pull(d.at(0,1.477,.102))
  }
}
// A three-light transom and six low, splayed lattice windows. The infill can
// catch the warm lamps without requiring a separate transparent material.
function lattice(g:Build,w:number,h:number,center:boolean){
  const r=w*.5-.063,v=center?h*.82:w*.381,y=h-v-.08
  const fill=0xf4c88f,frame=0x643129
  const xy=(a:number,f:number,z:number):Pt=>[cos(a)*r*f,y+sin(a)*v*f,z]
  const n=32
  g.bevel(0,-.084,0,w+.294,.17,.22,frame,K.lacquer,.03)
  if(y>.015)g.box(0,0,.022,2*r,y,.03,fill,K.lamp)
  for(let i=0;i<n;i++)g.tri([0,y,.036],xy(i*PI/n,1,.036),xy((i+1)*PI/n,1,.036),fill,K.lamp)
  for(const s of [-1,1]){
    g.bevel(s*r,0,.044,.128,y+.08,.117,frame,K.lacquer,.025)
    g.bevel(s*(r-.054),0,.084,.017,y+.056,.021,amber,K.bronze,.007)
  }
  if(!center){
    for(let i=-4;i<=4;i++){
      const x=r*i/5
      g.box(x,.024,.058,.047,y,.056,frame,K.wood)
      g.box(x*1.0,y*.865,.081,.098,.073,.032,amber,K.bronze)
    }
    for(const f of [.16,.37,.865])g.box(0,y*f,.072,2*r,.044,.059,frame,K.wood)
    for(let j=-5;j<5;j++){
      const x=(j+.5)*r/5
      g.beam([x-r*.1,y*.16,.076],[x,y*.37,.076],.036,.045,frame,K.wood)
      g.beam([x+r*.1,y*.16,.076],[x,y*.37,.076],.036,.045,frame,K.wood)
    }
  }
  g.bevel(0,y-.042,.062,w,.097,.124,frame,K.lacquer,.014)
  for(const k of [1,.922,.59,.24]){
    loop(g,0,y,.062,k*r,k*v,k===1?.069:k>.9?.016:.029,k===.922?amber:frame,k===.922?K.gold:K.lacquer,PI,n,6)
  }
  for(let i=1;i<14;i++)g.beam(xy(i*PI/14,.224,.058),xy(i*PI/14,.99,.058),.049,.045,frame,K.wood)
  rosette(g.at(0,y,.129),tip,w*.076,.006,10)
}
export function insidePortal(front:Build){
  const g=front.at(0,0,-.202,PI).detail(1)
  for(const i of [-1,1]){
    const f=g.at(i*12.329,0,0)
    f.bevel(0,0,.034,16.111,1.03,.12,ink,K.wood,.026)
    f.bevel(0,.95,.069,16.112,.107,.146,amber,K.bronze,.018)
    f.bevel(0,6.741,.014,16.145,.177,.121,ink,K.wood,.028)
    f.box(0,6.778,.077,16.151,.054,.03,amber,K.bronze)
    for(const x of [-5.11,0,5.11]){
      const d=f.at(x,1.233,.018)
      lattice(d,3.674,4.76,false)
      d.bevel(0,-1.013,.028,4.24,.552,.122,rose,K.lacquer,.026)
      for(const j of [-1,1]){
        d.box(j*2.22,-.101,.011,.108,5.638,.103,ink,K.wood)
        petal(d.detail(2),.131*j,-.74,.097,1.644*j,.01,.136,.059,0xb78145,K.bronze)
      }
      rosette(d.at(0,-.743,.091),tip,.201,0,8)
    }
    g.bevel(i*4.503,0,.061,.321,7.71,.264,rose,K.lacquer,.038)
    g.bevel(i*4.525,.13,.071,.406,.622,.379,jade,K.lacquer,.023)
    g.box(i*4.525,.753,.071,.406,.072,.376,amber,K.bronze)
    cloudSpandrel(g.at(i*2.161,4.83,.238),1.164,.891,-i)
  }
  for(const i of [-1,0,1])lattice(g.at(i*2.812,5.603,.072),2.578,1.673,true)
}
export function plaqueBack(g:Build){
  const f=g.at(0,6.008,2.861,PI).detail(1)
  f.bevel(0,-.896,0,5.904,1.792,.07,0x194b50,K.lacquer,.026)
  for(const j of [-1,1]){
    f.bevel(0,.766*j-.023,.044,5.572,.046,.023,amber,K.bronze,.008)
    f.bevel(j*2.766,-.761,.044,.045,1.52,.023,amber,K.bronze,.008)
    for(let i=0;i<2;i++){
      const d=f.at(j*(1.082+i*.968),0,.043)
      for(const a of [-1,1])for(const b of [-1,1]){
        d.beam([0,.511*a,0],[.472*b,0,0],.041,.052,0xb38243,K.bronze)
        petal(d,0,.001,.011,.347*b,.055*a,.049,.052,0x8fc6a1,K.enamel)
      }
      rosette(d,tip,.21,.028)
    }
  }
  loop(f,0,0,.063,.646,.646,.037,amber,K.bronze,TAU,36,6)
  rosette(f,amber,.58,.052,12)
}
