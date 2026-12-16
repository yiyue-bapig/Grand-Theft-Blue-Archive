import {Build,K} from '../geometry'
import {compact,lite} from '../build-mode'
import {sides} from '../craft'
import {sin,cos,PI,TAU,abs,min,type Pt} from '../math'
import {blue,deep,foil,gold,jade,lacquer,ochre,timber,veneer} from './eastTrim'

const slate=0x62687e,pale=0xb7bbc0,malachite=0x1e5b60,vermilion=0x8b3b36

// A cast, concave star dial on the north annex. The southern relief uses
// two sweeping arcs and a moon, like the half-round fan over its gates.
function roundel(g:Build,r:number,north:boolean){
  const c=north?malachite:vermilion
  g.tube([0,0,0],[0,0,.121],r,r*.948,ochre,compact?8:12,K.bronze)
  g.tube([0,0,.117],[0,0,.14],r*.848,r*.848,c,compact?8:12,K.enamel)
  const face=g.detail(2),n=north?8:6
  for(let j=0;j<n;j++){
    const a=TAU*j/n
    const p=(t:number,k:number,z:number):Pt=>[k*r*cos(a+t),k*r*sin(a+t),z]
    const l=p(0,.235,.145),peak=p(.146,.52,.221)
    const q=p(north?0:.458,j%2&&!north?.53:.758,.153),v=p(north?PI/n:.712,.303,.146)
    face.tri(l,q,peak,foil,K.bronze)
    face.tri(peak,q,v,gold,K.bronze)
  }
  face.tube([0,0,.138],[0,0,.212],r*.239,r*.201,foil,8,K.bronze)
}

// Recessed transoms and folded stone cheeks address the deep blank
// clerestory between the ground-floor glazing and the upper structure.
function lanternWindow(g:Build,width:number,h:number,north:boolean,alternate:boolean){
  const a=(width-.924)/2
  const cap=h*.455-6.283
  const d=g.detail(1),n=g.detail(2)
  const shade=north?malachite:vermilion
  d.box(0,6.201,.083,2*a+.248,.19,.369,lacquer,K.wood)
  const low=6.405,high=low+cap*.868
  const run=high-low,r=min(.51,a*.397)
  // Mitred fanlight frame. The sloping collar is visible looking up from
  // the lane. The glass and scrollwork sit behind the frame.
  const p=(x:number,y:number,z:number):Pt=>[x,low+y*run,z]
  const ring=(z:number,inset:number)=>{
    const u=a-inset,l=.051+inset/run,t=.947-inset/run
    return [p(-u,l,z),p(u,l,z),p(u,t-r/run,z),p(u-r,t,z),p(r-u,t,z),p(-u,t-r/run,z)]
  }
  const edge=ring(.169,0),inner=ring(.047,.142),reveal=ring(-.144,0)
  for(let j=0;j<6;j++){
    const i=(j+1)%6
    g.quad(reveal[j],reveal[i],edge[i],edge[j],lacquer,K.wood)
    g.quad(edge[j],edge[i],inner[i],inner[j],j===0?ochre:timber,K.lacquer)
    if(!compact)n.beam(edge[j],edge[i],.069,.068,gold,K.bronze)
  }
  for(let i=1;i<5;i++)g.tri(inner[0],inner[i],inner[i+1],alternate?0x45576d:0x344450,K.coloredGlass)
  const center=g.at(0,low+run*.5,.053)
  if(alternate){
    const radius=min(run*.313,.852)
    for(const s of sides){
      d.beam([s*a*.832,low+.083*run,.079],[s*.342,low+run*.79,.079],.056,.084,shade,K.lacquer)
      if(!compact)n.beam([s*a*.595,low+run*.093,.078],[0,low+run*.696,.078],.051,.058,ochre,K.bronze)
    }
    center.box(0,-radius,.012,.093,2*radius,.093,timber,K.wood)
  }else{
    const count=compact?1:3
    for(let j=0;j<count;j++)d.box((j-(count-1)*.5)*a*.46,low+.045*run,.098,.093,.905*run,.098,shade,K.lacquer)
    veneer(d,0,low+run*.44,.156,1.88*a,.098,ochre,K.bronze)
  }
  for(const s of sides){
    const u=s*(a-.139)
    d.beam([u,5.714,.009],[u,6.223,.28],.151,.168,timber,K.wood)
    if(!lite)n.box(u,6.134,.276,.178,.166,.152,ochre,K.bronze)
  }
}

export function annexFace(f:Build,w:number,h:number,count:number,face:number,north:boolean){
  const bay=w/count
  const d=f.detail(1),a=f.detail(2)
  const shade=north?malachite:vermilion
  for(let i=0;i<count;i++){
    const x=(i+.5)*bay-w*.5
    // The north loading dock and the central doors occupy full bays.
    const occupied=face===0&&abs(x)<3.69+bay*.5||face===2&&north&&abs(x-1.756)<5.016+bay*.5
    if(!occupied)lanternWindow(f.at(x,0,0),bay,h,north,(face+i)%2===1)
    const post=x-bay*.5
    if(!occupied&&i>0){
      d.box(post,.095,.026,.628,1.23,.53,slate,K.ashlar)
      d.box(post,1.129,.069,.744,.232,.543,pale,K.ashlar)
      if(!compact){
        a.box(post,1.351,.029,.519,.227,.479,shade,K.lacquer)
        a.box(post,1.556,.024,.464,.081,.491,gold,K.bronze)
      }
    }
    if(!lite){
      const head=f.at(post,h*.891,.112).detail(2)
      for(const s of sides)head.beam([0,-.825,.139],[s*.645,.307,.249],.095,.152,ochre,K.wood)
    }
  }
  const seal=f.at(0,h*.531,.09)
  const r=h*.036
  // Shallow folded ribbons bridge the raised seal and the eave columns.
  for(const s of sides){
    const end=w*.5-.63
    const t=f.detail(1)
    t.beam([s*r*.792,h*.509,.063],[s*(r+.927),h*.544,.063],.137,.217,shade,K.lacquer)
    t.box(s*(end+r+.927)*.5,h*.544-.108,.063,end-r-.927,.216,.137,shade,K.lacquer)
    d.beam([s*r*.801,h*.524,.121],[s*(r+.872),h*.553,.121],.092,.072,gold,K.bronze)
    if(!compact){
      a.box(s*(end+r+.872)*.5,h*.553-.037,.121,end-r-.872,.074,.092,ochre,K.bronze)
      a.beam([s*end,h*.544,.084],[s*(end+.612),h*.578,.084],.129,.217,timber,K.wood)
    }
  }
  d.box(0,h*.531-r*.51,.034,r*1.02,r*1.02,.136,timber,K.wood)
  roundel(seal.detail(1),r,north)
  // The upper wall was previously open below the very deep swept eaves.
  d.box(0,h-.565,.432,w+.32,.159,.849,lacquer,K.wood)
  d.box(0,h-.487,.848,w+.31,.148,.229,shade,K.lacquer)
}

export function lanternCrown(f:Build,w:number,h:number,north:boolean){
  const c=north?jade:vermilion,d=f.detail(1)
  f.box(0,h*.834,.114,w+.417,.33,.549,c,K.lacquer)
  d.box(0,h*.834+.274,.252,w+.58,.128,.387,gold,K.bronze)
  for(const s of sides){
    const x=s*(w*.5-.261)
    d.beam([x,h*.813,.088],[x,h-.183,1.016],.241,.218,timber,K.wood)
    if(!compact)f.detail(2).box(x,h-.461,.799,.433,.267,.714,ochre,K.bronze)
  }
}

export function annexDoor(g:Build,north:boolean){
  const d=g.detail(1),n=g.detail(2),c=north?jade:vermilion
  g.box(0,4.769,.643,4.28,.297,.377,c,K.lacquer)
  d.box(0,4.934,.83,4.51,.083,.106,foil,K.bronze)
  g.box(0,.203,.689,.124,4.612,.232,timber,K.wood)
  for(const s of sides){
    const leaf=d.at(s*.295,1.582,.718)
    leaf.box(0,-.292,0,.256,.552,.126,c,K.lacquer)
    leaf.tube([0,0,.061],[0,0,.154],.107,.103,gold,8,K.bronze)
    if(!compact)for(let j=0;j<8;j++){
      const p=(i:number):Pt=>[.144*sin(PI*i/4),.144*cos(PI*i/4)-.136,.147]
      leaf.detail(2).rod(p(j),p(j+1),.022,foil,K.bronze,5)
    }
    const jamb=d.at(s*2.269,0,.566)
    jamb.box(0,.173,0,.266,5.094,.263,timber,K.wood)
    jamb.box(0,.191,0,.383,.803,.411,slate,K.ashlar)
    jamb.box(0,.854,0,.409,.137,.429,ochre,K.bronze)
    d.beam([s*3.031,4.628,1.539],[s*3.738,5.39,1.544],.161,.199,c,K.lacquer)
    n.box(s*3.014,5.298,1.527,.738,.245,.791,ochre,K.bronze)
    if(!lite)for(let j=0;j<4;j++){
      const u=s*(.897+j*.489)
      n.beam([u,5.414,1.783],[u+s*.21,5.689,1.783],.075,.086,gold,K.bronze)
    }
  }
}

export function underpass(g:Build){
  const d=g.detail(1),n=g.detail(2)
  // Coffered soffit between the original piers, seen from the service road.
  g.box(0,6.984,0,13.315,.104,6.876,lacquer,K.wood)
  for(const x of [-5.9,-3.54,-1.18,1.18,3.54,5.9]){
    d.box(x,6.85,0,.154,.169,6.854,blue,K.lacquer)
    if(!compact)n.box(x,6.837,0,.053,.017,6.889,gold,K.bronze)
  }
  for(const s of sides){
    d.box(0,6.836,2.321*s,13.11,.177,.209,timber,K.wood)
    for(const x of [-4.332,1.879]){
      const brace=d.at(x,6.783,s*2.996)
      brace.box(0,-.131,0,.754,.278,.711,jade,K.lacquer)
      brace.beam([0,-.938,0],[0,.045,-1.086*s],.207,.231,ochre,K.wood)
      if(!compact)for(const t of sides)brace.beam([0,-.719,0],[1.086*t,.083,0],.204,.179,timber,K.wood)
    }
  }
}
