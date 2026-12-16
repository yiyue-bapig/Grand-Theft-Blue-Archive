import {Build,K} from './geometry'
import {sides} from './craft'
import {cos,sin,PI,TAU,random,ring,tint,min,max,mix,type Pt,type XZ} from './math'

const pearl=0xf9f2d8,scoria=0x425c62,bronze=0xc19350,leafGold=0xefd193,jade=0x376d70
function polar(t:number,r:number):XZ{return [sin(t)*r,cos(t)*r]}
// Roll the edges of each cast ring. The two short faces close the actual
// mortar joint between adjacent curved stones, including in grazing views.
function annulus(g:Build,r0:number,r1:number,h:number,color:number,k:number,a=0,b=TAU,n=144){
  const face=min(.017,(r1-r0)*.185),height=min(.005,h*.59,face*.72)
  const joint=b-a<TAU-.0001,lip=joint?min(.013/r1,(b-a)*.07):0
  const p=(j:number,r:number,y:number,fold=0):Pt=>{
    const t=mix(a+fold,b-fold,j/n)
    return [sin(t)*r,y,cos(t)*r]
  }
  const row=(i:number)=>[p(i,r0,h-height),p(i,r0+face,h,lip),p(i,r1-face,h,lip),p(i,r1,h-height)]
  let low=row(0)
  for(let i=1;i<=n;i++){
    const high=row(i)
    for(let j=0;j<3;j++)g.quad(low[j],low[j+1],high[j+1],high[j],j===1?color:tint(color,j?.88:1.06),k)
    low=high
  }
  if(joint){
    const x=row(0)
    g.quad(x[0],x[3],x[2],x[1],tint(color,.69),k)
    g.quad(low[3],low[0],low[1],low[2],tint(color,.69),k)
  }
}
const width=(t:number)=>(.82+.18*t)*Math.pow(max(0,sin(t*PI)),.86)
// Petals converge to a single vertex at each tip. Four longitudinal strips
// form a crown and two sloping sides, cut in short lengths of shell or brass.
function lens(g:Build,y:number,d1:number,d2:number,w:number,color:number,k:number,skew=0){
  const n=w>.65?30:w>.25?22:w>.14?17:12,edge=1-min(.142,.021/w)
  const bevel=min(.0038,w*.013)
  const p=(j:number,s:number,h:number):Pt=>{
    const t=j/n
    return [width(t)*(w*s+skew*t),h,mix(d1,d2,t)]
  }
  const rim=tint(color,.816)
  let prev:Pt[]=[[0,y,d1]]
  for(let i=1;i<=n;i++){
    const row=i===n?[[0,y,d2] as Pt]:[p(i,-1,y-bevel),p(i,-edge,y),p(i,0,y+.00071),p(i,edge,y),p(i,1,y-bevel)]
    for(let m=0;m<4;m++){
      const c=m===0||m===3?rim:m===1?tint(color,1.018):color
      if(i===1)g.tri(prev[0],row[m],row[m+1],c,k)
      else if(i===n)g.tri(prev[m],row[0],prev[m+1],c,k)
      else g.quad(prev[m],row[m],row[m+1],prev[m+1],c,k)
    }
    prev=row
  }
}
function seal(g:Build,x:number,z:number,base:number,r:number){
  // A tiny curved, four-facet enamel boss in a raised bronze socket.
  const f=g.at(x,base,z,PI/4)
  f.bevel(0,-.004,0,r*2.21,.009,r*2.21,leafGold,K.gold,.004)
  const outer=ring(0,0,r*1.326,4,PI/4),inner=ring(0,0,r*.794,4,PI/4)
  const p=(r:XZ[],j:number,y:number):Pt=>[r[j%4][0],y,r[j%4][1]]
  for(let j=0;j<4;j++){
    f.quad(p(outer,j,.005),p(inner,j,.011),p(inner,j+1,.011),p(outer,j+1,.005),j%2?jade:0x529288,K.enamel)
    f.tri(p(inner,j,.011),[0,.013,0],p(inner,j+1,.011),j%2?0x87c5b7:0x73aca8,K.enamel)
  }
}
function petalCut(g:Build){
  const near=g.detail(2)
  // Individual end cuts on the cream band. Stop at the darker stone so
  // a seam never runs through the centre of the gold or jade inlay.
  for(const side of sides){
    const p=(d:number,v:number,y:number):Pt=>{
      const r=d+.088*v
      const a=width((r-.797)/5.541)*1.349,b=width((r-1.579)/3.931)*.854
      return [mix(b+.019,a-.029,v)*side,y,r]
    }
    for(const r of [2.16,3.16,4.12,5.04]){
      near.quad(p(r,0,.0264),p(r,1,.0264),p(r+.012,1,.0264),p(r+.012,0,.0264),0xa8a897,K.carving)
      near.quad(p(r+.012,0,.0264),p(r+.012,1,.0264),p(r+.022,1,.0264),p(r+.022,0,.0264),0xf7eed6,K.tessera)
    }
    // Curved veins sweep continuously into the outer line, leaving large
    // uninterrupted expanses of pale stone around the standing character.
    const v=(t:number,k:number):Pt=>{
      const x=.037+.267*sin(t*PI)*(.73+.27*t)
      return [side*(x+k*(.0095-.006*t)),.03035,4.682+.624*t]
    }
    for(let i=0;i<15;i++)near.quad(v(i/15,-1),v(i/15,1),v((i+1)/15,1),v((i+1)/15,-1),0x748e8b,K.enamel)
  }
}
export function compass(g:Build){
  const f=g.at(0,.074,0),rng=random(17401)
  // Concentric voussoirs and a dark keyed expansion joint at the outer rim.
  f.plate(Array.from({length:160},(_,i)=>polar(i*TAU/160,7.726)),0,0x526166,K.carving)
  for(let ring=0;ring<3;ring++){
    const [n,r0,r1]=[[16,.14,2.836],[32,2.85,5.396],[48,5.408,7.107]][ring]
    for(let j=0;j<n;j++){
      const jitter=.009/r1,start=(j+ring*.5)*TAU/n
      const color=tint(ring===0?0x8ea6a8:ring===1?0x8ba7a8:0x809da2,.957+rng()*.079)
      annulus(f,r0,r1,.007,color,K.tessera,start+jitter*.5,start+TAU/n-jitter*.5,Math.ceil(144/n))
    }
  }
  annulus(f,7.566,7.694,.012,0x838a8b,K.carving)
  annulus(f,7.501,7.556,.013,bronze,K.bronze)
  for(let i=0;i<48;i++){
    annulus(f,7.339,7.49,.017,i%3===0?0xe5d6b8:pearl,K.carving,(i+.013)*TAU/48,(i+.987)*TAU/48,4)
  }
  annulus(f,7.097,7.328,.012,scoria,K.tessera)
  annulus(f,7.053,7.112,.013,leafGold,K.bronze)
  annulus(f,6.976,7.05,.016,pearl,K.tessera)
  annulus(f,6.644,6.678,.017,pearl,K.tessera)
  for(let i=0;i<32;i++){
    const a=f.detail(2).at(0,.016,0,i*TAU/32)
    const isMajor=i%4===0
    const x=isMajor?.098:.05
    a.flat(0,0,6.826,.057,.209,isMajor?bronze:pearl,K.bronze)
    if(isMajor)seal(a,0,6.83,.001,x)
    for(const s of sides){
      const v=a.at(.24*s,.001,6.826,PI/2*s)
      v.plate([[0,.173],[.047,-.085],[0,-.043],[-.047,-.085]],0,isMajor?leafGold:0xc6d0c9,K.bronze)
    }
  }
  annulus(f,5.389,5.42,.022,bronze,K.bronze)
  annulus(f,2.829,2.852,.017,bronze,K.bronze)
  for(let i=0;i<96;i++){
    const f1=f.at(0,0,0,i*TAU/96)
    const large=i%12===0,medium=i%3===0
    f1.flat(0,.016,7.212,large?.213:medium?.071:.025,large?.188:medium?.145:.089,large?leafGold:pearl,medium?K.bronze:K.tessera)
    if(large){
      seal(f1,0,7.21,.017,.057)
    }
  }
  for(let i=0;i<8;i++){
    const v=f.at(0,0,0,i*PI/4),u=v.at(0,0,0,PI/8)
    lens(v,.021,.672,6.375,1.412,0xb58849,K.bronze)
    lens(v,.025,.797,6.322,1.349,pearl,K.tessera)
    lens(v,.027,1.579,5.51,.854,0x3a6564,K.enamel)
    lens(v,.029,1.693,5.423,.796,0x94b6af,K.tessera)
    lens(v,.031,2.166,4.779,.432,pearl,K.tessera)
    lens(v,.032,2.549,4.486,.193,bronze,K.bronze)
    v.bevel(0,.032,4.538,.023,.0034,2.881,leafGold,K.bronze,.0013)
    petalCut(v)
    lens(u,.016,2.839,6.402,.382,0xbfc9c1,K.tessera)
    lens(u,.017,2.91,6.33,.344,0x456e73,K.enamel)
    lens(u,.019,3.742,6.2,.251,pearl,K.tessera)
    lens(u,.022,4.061,5.955,.106,bronze,K.bronze)
    for(const side of sides){
      // Each barb of the filigree is cut from an independent leaf-shaped mesh.
      const a=u.detail(2).at(side*.14,.018,4.243,side*.368)
      lens(a,0,0,1.203,.105,0xdcc89b,K.bronze,side*.054)
      lens(a,.002,.171,1.167,.052,pearl,K.tessera,side*.054)
      const h=u.at(side*.438,.018,5.749,side*.248)
      lens(h,0,.0,.719,.101,pearl,K.carving)
    }
    for(let n=0;n<3;n++){
      const a=u.at(0,.025,3.421-.203*n,PI/4)
      a.flat(0,0,0,.107-.022*n,.107-.022*n,leafGold,K.bronze)
    }
  }
  annulus(f,1.648,1.676,.033,leafGold,K.bronze)
  for(let i=0;i<24;i++)annulus(f,1.449,1.646,.034,i%2?pearl:0xe6dec6,K.tessera,(i+.019)*TAU/24,(i+.981)*TAU/24,6)
  annulus(f,1.413,1.449,.035,0x9b7f4f,K.bronze)
  f.plate(Array.from({length:96},(_,i)=>polar(i*TAU/96,1.42)),.036,0x506d73,K.tessera)
  annulus(f,1.126,1.161,.037,leafGold,K.gold)
  for(let j=0;j<16;j++){
    const d=f.at(0,0,0,j*TAU/16)
    lens(d,.038,.233,j%2===0?1.075:.866,j%2===0?.111:.09,j%2===0?pearl:bronze,j%2===0?K.tessera:K.bronze)
    d.at(0,.038,1.278,PI/4).flat(0,0,0,.088,.088,leafGold,K.bronze)
  }
  annulus(f,.271,.327,.039,bronze,K.bronze)
  f.post(0,.034,0,.249,.007,0x7dbdb1,32,K.enamel)
  f.detail(1).post(0,.041,0,.162,.003,0x27665f,24,K.enamel)
  for(let i=0;i<8;i++){
    const v=f.detail(2).at(0,0,0,i*PI*.25)
    v.plate([[-.018,.048],[0,.134],[.018,.048],[0,.021]],.046,leafGold,K.bronze)
  }
}
