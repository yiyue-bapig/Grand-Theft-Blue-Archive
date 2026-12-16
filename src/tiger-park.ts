import type {City} from './city'
import {Build,K} from './geometry'
import {compact,lite} from './build-mode'
import {PI,TAU,half,sin,cos,corners,ring,random,blend,type Pt,type XZ} from './math'
import {bench} from './fittings'
import {turn} from './ornament'
import {flowerbed,shrub,tree,gardenBloom} from './flora'
import {borderSprigs} from './arbor'
import {tigerScreen} from './white-tiger'

const ivory=0xece9dc,brass=0xd2ab68,jade=0x214c50,ink=0x263b41
const pair=[-1,1]

function direction(city:City,f:Build,corner:boolean){
  const d=f.detail(1),n=f.detail(2),width=corner?2.27:2.817
  const half=width*.5
  for(const side of pair){
    const a=f.at((half-.29)*side,0,0)
    a.bevel(0,-.052,0,.391,.187,.45,0xa19f98,K.ashlar,.045)
    a.bevel(0,.126,0,.286,.147,.33,ivory,K.carving,.038)
    a.bevel(0,.265,0,.15,1.846,.188,jade,K.enamel,.027)
    a.detail(1).bevel(0,.498,0,.179,.065,.204,brass,K.bronze,.011)
    a.detail(1).bevel(0,1.144,0,.179,.065,.204,brass,K.bronze,.011)
    a.detail(2).bevel(0,.582,.091,.063,.528,.017,0x497971,K.enamel,.006)
    for(const sign of pair){
      const p=a.detail(2).at(sign*.084,.607,.098)
      p.beam([0,0,0],[-sign*.084,-.052,.018],.019,.026,brass,K.bronze)
      p.beam([0,.414,0],[-sign*.084,.471,.018],.019,.026,brass,K.bronze)
    }
    a.collider(0,0,0,.224,1.397,.26,'prop','metal').camera=false
    a.detail(1).post(0,2.303,0,.114,.091,brass,12,K.bronze,.094)
    a.detail(2).oval(0,2.409,0,.082,.08,.082,brass,K.gold,12,7)
  }
  f.collider(0,1.234,0,width,.987,.226,'prop','metal').camera=false
  f.bevel(0,1.224,0,width,.926,.228,ink,K.lacquer,.068)
  f.bevel(0,2.117,0,width+.155,.121,.379,ivory,K.carving,.045)
  f.bevel(0,2.201,0,width+.24,.077,.425,jade,K.enamel,.036)
  d.bevel(0,2.276,0,width+.12,.033,.36,brass,K.bronze,.015)
  d.bevel(0,2.081,.149,width-.12,.035,.027,0xffdf92,K.lamp,.011)
  d.bevel(0,1.178,0,width-.119,.06,.169,brass,K.bronze,.02)
  for(const s of pair){
    const face=n.at(0,0,0,s<0?PI:0)
    face.bevel(0,1.277,.114,width-.225,.021,.021,brass,K.bronze,.008)
    face.bevel(0,2.068,.114,width-.225,.021,.021,brass,K.bronze,.008)
    for(const j of pair){
      const x=(half-.098)*j
      face.beam([x,1.281,.126],[x,2.076,.126],.015,.017,brass,K.bronze)
      face.beam([x,1.388,.125],[x-.102*j,1.287,.125],.017,.017,brass,K.bronze)
      face.beam([x,1.967,.125],[x-.101*j,2.077,.125],.017,.017,brass,K.bronze)
    }
  }
  f.sign(.221,1.321,.122,width-.617,.728,'白虎公园',0xfffce7,-1,'plate')
  f.at(0,0,0,PI).sign(0,1.321,.122,width-.372,.728,'白虎公园',0xfffce7,-1,'plate')
  const a=d.at(-half+.35,1.705,.126)
  const mark=(x:number,y:number,u:number,v:number)=>{
    a.beam([x,y,0],[u,v,0],.032,.061,0xffd277,K.gold)
  }
  if(corner){
    mark(-.154,0,.169,0);mark(-.155,0,-.023,.142);mark(-.155,0,-.023,-.142)
  }else{
    mark(.122,-.17,.122,.129);mark(.144,.129,-.197,.129)
    mark(-.201,.129,-.062,.265);mark(-.201,.129,-.062,-.011)
  }
  for(const s of pair)for(const t of pair)n.oval((half-.069)*s,1.689+.352*t,.115,.023,.023,.019,brass,K.bronze,9,6)
  city.lamp(f,0,2.01,.26,.817)
}

function inlay(f:Build,r:number,y:number,w:number,col:number,k:number,n=44){
  const a=ring(0,0,r,n),b=ring(0,0,r-w,n)
  const p=([x,z]:XZ):Pt=>[x,y,z]
  for(let j=0;j<n;j++){
    const l=(j+1)%n
    f.quad(p(a[j]),p(b[j]),p(b[l]),p(a[l]),col,k)
  }
}

// Flush brass markers for the two rows of morning exercises. Keep a wide
// centre aisle open for players coming from the westbound garden bridge.
function floor(g:Build){
  const f=g.at(-21,0,-41.39),fr=f.detail(1)
  const border=corners(12.91,8.519,.77)
  f.plate(border,.052,jade,K.tileDark)
  f.plate(corners(12.68,8.296,.72),.055,brass,K.bronze)
  f.plate(corners(12.545,8.161,.687),.058,0xc1c9c0,K.tessera)
  f.plate(corners(12.001,7.62,.551),.062,0xf6eee1,K.paving)
  const paving=f.collider(0,.037,0,12.56,.026,8.16,'ground','paving')
  paving.solid=false
  for(const s of pair){
    for(let i=-8;i<=8;i++){
      const x=i*.656
      const p=fr.at(x,.063,s*3.956,PI/4)
      p.flat(0,0,0,.111,.111,jade,K.enamel)
      p.flat(0,.002,0,.062,.062,ivory,K.carving)
    }
    for(let i=-5;i<=5;i++){
      const p=fr.at(s*6.137,.063,i*.599,PI/4)
      p.flat(0,0,0,.105,.105,jade,K.enamel)
    }
  }
  for(const x of [-26,-23,-21,-19,-16]){
    for(const z of [-40,-43.2]){
      const centre=x===-21
      if(centre&&z!==-40)continue
      const mark=g.detail(1).at(x,0,z)
      const size=centre?.865:.56
      inlay(mark,size,.065,centre?.071:.038,centre?jade:0x89a5a0,K.enamel)
      inlay(mark,size+.052,.066,.021,brass,K.bronze)
      const small=mark.detail(2)
      for(let i=0;i<8;i++){
        const s=small.at(0,.065,0,TAU*i/8)
        const len=size*.87
        const petal:XZ[]=[[0,.05],[.16*len,.58*len],[.126*len,.81*len],[0,len],[-.126*len,.81*len],[-.16*len,.58*len]]
        s.plate(petal,0,centre?0x78a49c:0xd7d4c2,K.tessera)
        s.plate([[0,.131*len],[.04*len,.56*len],[0,.814*len],[-.04*len,.56*len]],.002,brass,K.bronze)
        if(centre)s.at(0,.001,size+.173,PI/4).flat(0,0,0,.122,.122,brass,K.bronze)
      }
      mark.plate(ring(0,0,.071,12),.068,jade,K.enamel)
    }
  }
}

// Slatted shade gallery with storage for exercise mats and water flasks.
// Wisteria over the exercise benches. Both the blossom and its short
// stalk use the same signed UV phase. The canopy attachment stays still.
function raceme(g:Build,side:number,length:number,phase:number){
  const d=g.detail(2),florets=compact?10:lite?12:15
  const axis=(q:number):Pt=>[.047*q*sin(phase+3.48*q),-length*q,.031*q*cos(q*3.25+phase)]
  const at=(q:number):XZ=>[-4.2-phase,q]
  for(let i=0;i<4;i++){
    const a=i/4,b=(i+1)/4,p=axis(a),t=axis(b)
    const shift=(p:Pt,w:number):Pt=>[p[0]+w,p[1],p[2]]
    d.quad(shift(p,-.006),shift(p,.006),shift(t,.004),shift(t,-.004),0x8c9270,K.petal,[at(a),at(a),at(b),at(b)])
  }
  for(let i=0;i<florets;i++){
    const q=(i+.39)/florets,theta=phase+2.39996*i,x=cos(theta),z=sin(theta)
    const p=axis(q),span=(.105-.067*q*q)*(.91+.13*sin(i*3.6+phase)),angle=side*.16
    const petal=(u:number,v:number,h:number):Pt=>[
      p[0]+span*(u*x-v*z),p[1]+span*h,p[2]+span*(u*z+v*x+u*angle)]
    const fold=petal(.51,0,-.34),lip=petal(1.08,0,-.741)
    const a=petal(.294,-.487,-.11),b=petal(.347,.515,-.072)
    const left=petal(.972,-.419,-.37),right=petal(.973,.387,-.386)
    const hue=blend(0x9671c2,0xe9cbff,q*.85),edge=blend(hue,0xfff4ff,.49)
    const u=at(q),v=at(Math.min(1,q+.05))
    d.quad(p,a,left,fold,hue,K.petal,[u,u,v,u],undefined,[0x69538d,hue,edge,hue])
    d.quad(p,fold,right,b,hue,K.petal,[u,u,v,u],undefined,[0x7860a4,hue,edge,hue])
    d.tri(left,lip,fold,hue,K.petal,[v,v,u],undefined,[edge,0xffe8f8,hue])
    d.tri(fold,lip,right,hue,K.petal,[u,v,v],undefined,[hue,0xffe8f8,edge])
    if(!lite&&i<florets-3)d.detail(3).tri(fold,petal(.67,-.12,-.528),petal(.78,.085,-.51),0xffe28a,K.petal,[u,v,v])
  }
}

function canopy(city:City,g:Build){
  const d=g.detail(1),n=g.detail(2),rng=random(93619)
  g.bevel(0,-.016,0,8.828,.062,2.667,0xbfc8bf,K.tile,.027)
  g.collider(0,-.014,0,8.815,.061,2.66,'ground','paving').solid=false
  for(const i of pair){
    bench(city,g.at(0,.047,0),i*2.152,-.221,0,2.87,true,0xbd7a49)
    for(const j of pair){
      const f=g.at(i*3.994,.046,j*1.049)
      f.bevel(0,0,0,.37,.27,.39,ivory,K.ashlar,.044)
      f.post(0,.175,0,.119,2.69,jade,12,K.lacquer)
      f.disc(0,0,0,.155,2.9,'prop','metal').camera=false
      const root=f.detail(2)
      const vine=(t:number):Pt=>{
        const a=j*(t*TAU*1.736+.31*i)
        return [.133*sin(a),.232+2.822*t,.133*cos(a)+j*.218*Math.pow(t,8)]
      }
      const sections=compact?18:26
      for(let h=0;h<sections;h++){
        const a=h/sections,b=(h+1)/sections
        root.tube(vine(a),vine(b),.034-.017*a,.034-.017*b,0x77533c,5,K.bark,false)
        if(h>sections*.23&&h%5===0)borderSprigs(root,vine(a),TAU*a,.133,.186,0x477848)
      }
      for(const y of [.251,.376,2.51,2.59])f.detail(1).post(0,y,0,.14,.042,brass,12,K.bronze)
      f.detail(1).beam([0,2.284,0],[-.58*i,2.813,0],.09,.144,jade,K.enamel)
      f.detail(1).beam([0,2.31,0],[0,2.791,-.454*j],.09,.113,jade,K.enamel)
    }
    g.bevel(0,2.805,i*1.049,9.124,.214,.197,ink,K.wood,.036)
    d.bevel(0,2.956,i*1.155,9.024,.035,.034,brass,K.bronze,.013)
    d.bevel(0,2.756,i*1.046,3.588,.041,.111,0xffe8c3,K.lamp,.014)
  }
  g.collider(0,2.807,0,8.953,.336,2.737,'roof','wood')
  for(const side of pair){
    const point=(i:number):Pt=>[i*.264,3.165+.022*sin(i*.824),side*(1.328+.066*sin(1.78*i+side))]
    for(let i=-16;i<16;i++)d.tube(point(i),point(i+1),.027,.027,0x68442d,5,K.bark,false)
  }
  for(let k=-16;k<=16;k++){
    const x=k*.264
    g.bevel(x,3.014,0,.172,.118,2.994,k%3?0x965634:0xac693f,K.wood,.017)
    for(const j of pair){
      d.bevel(x,3.022,j*1.438,.181,.104,.081,brass,K.bronze,.018)
      const rail=1.328+.066*sin(1.78*k+j)
      const f=d.at(x,3.165+.022*sin(k*.824),j*rail)
      const leaf=rng()<.5?0x4c7c47:0x78a555
      borderSprigs(f,[0,0,0],k*.716,.286,.197+.083*rng(),leaf)
      if(rng()>.41)borderSprigs(f,[.069,.028,.122*j],k*.318,.221,.13,blend(leaf,0x19473c,.26))
      if(rng()<.38)continue
      for(let w=0;w<(k%3?2:3);w++){
        const baseX=(w-.53)*.133+.083*(rng()-.5),len=.29+rng()*.557
        const p:Pt=[baseX,.065*rng(),j*(1.661+.097*rng()-rail)]
        f.tube([0,0,0],p,.011,.006,0x476338,4,K.bark,false)
        const stalk=f.at(...p)
        raceme(stalk,j,len,TAU*rng())
      }
    }
  }
  city.lamp(g,0,2.701,.7,1.43)
  const shelf=g.at(0,.044,-.158)
  shelf.bevel(0,.014,0,1.052,.384,.745,jade,K.lacquer,.029)
  shelf.bevel(0,.374,0,1.12,.053,.796,0xc18e55,K.wood,.018)
  shelf.collider(0,0,0,1.095,.43,.783,'prop','wood').camera=false
  for(let j=0;j<3;j++){
    const x=j===2?.086:j*.17
    const c=[0x9ebac1,0x668d83,0xc5ab82][j]
    const m=shelf.at(-.362+x,.517+(j===2?.141:0),0).detail(2)
    m.tube([0,0,-.311],[0,0,.315],.087,.087,c,20,K.rubber)
    for(const i of pair)m.tube([0,0,.157*i-.019],[0,0,.157*i+.019],.089,.089,ink,14,K.cloth)
    for(let k=0;k<2;k++)m.tube([0,0,.316+k*.003],[0,0,.319+k*.003],.056-k*.02,.056-k*.02,k?c:ink,14,K.rubber)
  }
  for(const i of pair){
    const m=n.at(.27+i*.081,.473,.126*i-.154)
    turn(m,[[0,.052],[.018,.059],[.219,.059],[.234,.052],[.246,.035],[.261,.035]],i<0?ivory:0x70aea7,K.enamel,12)
    m.post(0,.255,0,.042,.038,ink,12,K.rubber)
    m.post(0,.053,0,.061,.024,brass,12,K.bronze)
  }
}

function shoulderWheel(g:Build){
  // Park shoulder-turning wheel, enamel grips and a ribbed exercise rail.
  for(const side of pair){
    const f=g.at(side*.611,0,0)
    f.post(0,0,0,.162,.077,0x696f71,14,K.panel)
    f.post(0,.071,0,.07,1.376,0x4c918b,12,K.enamel)
    f.post(0,1.413,0,.081,.068,0xe5b63b,12,K.gold)
    f.tube([0,1.235,0],[0,1.235,.305],.104,.112,0x646d69,10,K.panel)
    f.tube([0,1.235,.302],[0,1.235,.351],.097,.094,brass,14,K.bronze)
    const d=f.detail(1)
    const p=(t:number,z=.27):Pt=>[.397*cos(t),1.235+.397*sin(t),z]
    for(let j=0;j<32;j++){
      const a=TAU*j/32,b=TAU*(j+1)/32
      d.rod(p(a),p(b),.031,0xffbd41,K.enamel,8)
      if(j%8===0)d.rod([0,1.235,.27],p(a),.025,0x7d8d8a,K.panel)
    }
    const a=side*1.11
    d.tube(p(a),p(a,.456),.038,.041,0x384140,9,K.rubber)
  }
  g.bevel(0,.451,0,1.17,.108,.085,jade,K.panel,.033)
  g.collider(0,.018,.084,2.063,1.543,.41,'prop','metal').camera=false
}

// Flowering trees sit on the islets, set back from the two access bridges.
// The open paving between them preserves the long view towards the gate.
function waterside(g:Build,s:number){
  const f=g.at(s*18.945,.041,-27.75),d=f.detail(1)
  f.post(0,0,0,1.634,.109,0xafbdbb,32,K.ashlar)
  f.post(0,.107,0,1.547,.207,jade,32,K.tileDark)
  f.post(0,.31,0,1.593,.101,ivory,32,K.carving)
  f.post(0,.411,0,1.414,.031,0x697d4f,32,K.lawn)
  f.disc(0,0,0,1.599,.437,'prop','stone')
  d.post(0,.246,0,1.56,.032,brass,32,K.bronze)
  tree(f,0,.415,0,s>0?7.353:8.23,'peach')
  const rng=random(4507+s),n=d.detail(2)
  for(let j=0;j<16;j++){
    const a=TAU*j/16+.054*rng(),r=.947+.23*rng()
    const stem=d.at(r*cos(a),.427,r*sin(a),-a)
    const hue=blend(0x246d55,0x92b64e,rng())
    borderSprigs(stem,[0,0,0],a,.476,.42,hue)
    borderSprigs(stem.detail(2),[.126,0,.116],a+.38,.342,.284,0x589249)
    for(let k=0;k<2;k++){
      const x=k===0?.14:-.069
      const bloom:Pt=[x,.254+.196*rng(),.22*k-.11]
      stem.tube([0,-.052,0],bloom,.011,.005,0x639044,4,K.petal,false)
      const color=[0xff869c,0xf5ae84,0xfff1c9,0xff6885][((j>>1)+k)%4]
      gardenBloom(stem,bloom,.075+.042*rng(),a+1.32*k,color,k===1)
    }
    // Bronze clips follow the stone segments and protect the recessed
    // amber strips. Their faces remain inside the lower stone footprint.
    if(j%2===0){
      const clip=n.at(0,0,0,TAU*j/16+PI/32)
      clip.bevel(0,.113,1.551,.124,.19,.058,ink,K.panel,.014)
      clip.bevel(0,.141,1.581,.067,.114,.027,brass,K.bronze,.011)
      clip.box(0,.171,1.597,.042,.061,.01,0xffdb8c,K.lamp)
    }
  }
  // Fallen blossom in the soil and on the limestone lip only. Neither
  // surface moves in the wind like the living flower tier above it.
  for(let j=0;j<78;j++){
    const outer=j%3!==1,r=outer?1.451+.083*rng():.727+.463*rng(),a=rng()*TAU
    const p=n.at(r*cos(a),outer?.415:.446,r*sin(a),rng()*TAU)
    const l=.034+.032*rng(),w=l*.431
    p.quad([-l*.44,0,0],[.086*l,.005,w],[l*.55,.009,.04*w],[.037*l,.003,-w],
      0xffbec6,K.plain,undefined,undefined,[0xe97a85,0xffb7bf,0xffeadc,0xffbdbc])
  }
}

export function tigerPark(city:City){
  const g=city.g
  floor(g)
  tigerScreen(city,g.at(-21,.041,-47.934))
  direction(city,g.at(-6.023,.056,-9.124),false)
  direction(city,g.at(-6.286,.037,-38.384),true)
  canopy(city,g.at(-33.015,.041,-44.51,half))
  shoulderWheel(g.at(-28.936,.041,-46.752,.507))
  for(const i of pair){
    waterside(g,i)
    const x=-21+i*5.677
    flowerbed(g,x,.041,-47.23,1.711,2.434,0xbbc8bc,[0xf49398,0xfff7da,0xffca74])
    shrub(g,x,.05,-49.09,.811,.773)
    tree(g,-21+i*5.12,.058,-49.885,i===1?6.85:7.73,i===1?'peach':'pine')
  }
  flowerbed(g,-36.76,.041,-43.29,1.92,8.466,0xc4cabe)
  tree(g,-37.07,.059,-49.72,7.98,'green')
  city.effect('petals',[-17.51,3.844,-43.44],5,12)
  for(const s of pair)city.effect('petals',[s*18.945,4.03,-27.75],3.1,8)
  city.frame('白虎公园晨练',[-18.3,3.05,-31.5],[-21.1,1.47,-42.2],48)
  city.frame('白虎石屏',[-18.386,2.713,-39.414],[-21,3.053,-47.137],48)
  city.mark('白虎公园',[-21,.065,-37.52],'景观')
}
