import type {City} from '../city'
import { Build, K, along } from '../geometry'
import { TAU, blend, cos, hypot, mix, random, sin, tint, type Pt, type XZ } from '../math'
import { fern, frond } from './parksLeaves'
import { culmFoot, lowerSpray } from './parksGroveDetail'

// A bamboo spray grows from alternating nodes. A pair of narrow facets bends
// each leaf down from its raised shoulder towards a fine, wind-swept tip.
export function blade(g:Build,p:Pt,a:number,l:number,w:number,tilt:number,hue:number){
  const x=cos(a),z=sin(a)
  const at=(t:number,width:number):Pt=>[
    p[0]+x*l*t-z*w*(width+.72*t*t),
    p[1]+l*(tilt*t-.48*t*t)+w*width*.36,
    p[2]+z*l*t+x*w*(width+.72*t*t)
  ]
  const l1=at(.32,1),r1=at(.32,-1),l2=at(.67,.78),r2=at(.67,-.78)
  const end=at(1,0),tip=tint(hue,1.22),mid=tint(hue,1.055)
  if(p[1]<5.12){
    const a=at(.32,0),b=at(.67,0)
    a[1]+=.432*w;b[1]+=.327*w
    const ridge=tint(hue,1.22),dark=tint(hue,.807)
    for(const [u,v,shade]of [[l1,l2,hue],[r1,r2,dark]] as [Pt,Pt,number][]){
      g.tri(p,u,a,hue,K.bamboo,undefined,undefined,[dark,shade,ridge])
      g.quad(a,u,v,b,hue,K.bamboo,undefined,undefined,[ridge,shade,tint(shade,1.082),ridge])
      g.tri(b,v,end,hue,K.bamboo,undefined,undefined,[ridge,shade,tip])
    }
    return
  }
  g.tri(p,l1,r1,hue,K.bamboo,undefined,undefined,[tint(hue,.78),hue,hue])
  g.quad(l1,l2,r2,r1,hue,K.bamboo,undefined,undefined,[hue,mid,mid,hue])
  g.tri(l2,end,r2,hue,K.bamboo,undefined,undefined,[mid,tip,mid])
}

// Young culms emerge in a spiral of overlapping sheaths. The underside
// of the peeling tip is lighter than the old, rain-darkened outer scale.
function springShoot(g:Build,x:number,y:number,z:number,a:number,height:number){
  const f=g.at(x,y,z,a).detail(2),near=f.detail(3)
  const point=(t:number,v:number,flare=0):Pt=>{
    const r=height*(.181*(1-t)**.76+flare)
    return [r*cos(v)+height*.126*t*t,height*t,r*sin(v)]
  }
  f.tube(point(-.13,0,-.199),point(1,0),height*.141,0,0x7b7a37,7,K.bark,false)
  for(let i=0;i<6;i++){
    const q=i*.127-.043,b=i*2.39996
    const c=blend(0x684129,0xc8ce66,i/6)
    const tip=point(q+.391,b,.057)
    for(const s of [-1,1]){
      const low=point(q,b),rim=point(q+.203,b+s*1.09,.012)
      const mid=point(q+.244,b,.022)
      f.quad(low,point(q+.032,b+s*1.932),rim,mid,c,K.bark,undefined,undefined,[tint(c,.64),c,c,tint(c,1.22)])
      f.tri(mid,rim,tip,c,K.bark,undefined,undefined,[tint(c,1.15),c,0xd8c778])
      near.tri(point(q+.038,b+s*.271,.011),point(q+.042,b+s*.39,.011),mid,tint(c,1.31),K.bark)
    }
  }
  for(const s of [-1,1])blade(near,point(.784,s*1.1),s*.46,.43*height,.044*height,1.04,0x9fbf47)
}

export function grove(g:Build,x:number,y:number,z:number,h:number,count:number,
  clear?:(u:number,v:number)=>boolean,spread=1.71){
  const rnd=random(Math.round(x*751+z*569+h*2351))
  const canopy=random(Math.round(x*732-z*879+h*1291))
  const stems:XZ[]=[]
  const safe=(u:number,v:number)=>{
    const ground=g.space.ground(u,v,y+.13,undefined,false)
    if(ground.body?.surface!=='grass'||Math.abs(ground.height-y)>.062||clear?.(u,v))return false
    return !g.space.obstacle(u,y+.076,v,.227,1.74)
  }
  for(let i=0;i<count;i++){
    const a=TAU*rnd(),r=i===0?0:.38+(spread-.38)*Math.sqrt(rnd())
    const u=x+cos(a)*r,v=z+sin(a)*r
    if(!safe(u,v)||stems.some(([x,z])=>hypot(x-u,z-v)<.308))continue
    stems.push([u,v])
    const height=h*(i===0?1:.656+.393*rnd())
    const drift=Math.min(1.1,r*.54)+rnd()*.26
    const stemTint=blend(0x206751,0x9baa53,.14+.83*rnd())
    const leaf=blend(0x18634a,0x7fac46,rnd())
    const d=g.detail(1)
    const baseR=.068+.063*rnd(),nodeCount=11
    const bend=(t:number)=>{
      const q=Math.floor(t*4)*.25
      return mix(q*q,(q+.25)**2,(t-q)*4)
    }
    const radius=(t:number)=>baseR*mix(1,.157,bend(t))
    const point=(t:number):Pt=>[u+cos(a)*drift*bend(t),t*height+y,v+sin(a)*drift*bend(t)]
    for(let j=0;j<4;j++){
      const t=j*.25,w=t+.25
      const tone=blend(stemTint,0xbee193,.014+.103*t)
      g.tube(point(t-(j===0?.034:.0013)),point(w),radius(t),radius(w),tint(tone,.942+.304*t),8,K.bark,false)
    }
    g.disc(u,y-.078,v,baseR,height*.69,'tree','wood').camera=false
    if(stems.length===1){
      culmFoot(g,point,radius,height,a,stemTint)
      if(y<.2&&u> -21&&u<45&&v>116&&v<149&&height>7.28)
        lowerSpray(g,point(Math.max(.296,3.245/height)),a+1.274,tint(leaf,.921))
    }
    // Shorter basal internodes, raised pale collars and a dark lower lip.
    // Keep the full height of each culm independent of the leaf layers.
    const fine=g.detail(2)
    const rings=Math.max(11,Math.round(height/.548))
    for(let j=1;j<rings;j++){
      const q=j/rings,t=q*(.79+.21*q)
      const r=radius(t),k=.018/height
      d.tube(point(t-k),point(t+k),r*1.158,r*1.077,tint(stemTint,1.32),8,K.bark,false)
      if(t<.48){
        fine.tube(point(t-1.61*k),point(t-k),r*1.061,r*1.16,tint(stemTint,.659),8,K.bark,false)
        if(j%3===1){
          const e=point(t),s=a+j*2.39
          const bud=(angle:number,dy:number,amount:number):Pt=>[e[0]+r*amount*cos(angle),e[1]+dy,e[2]+r*amount*sin(angle)]
          const tip=bud(s,.128,1.338)
          for(const side of [-1,1]){
            fine.tri(bud(s+.36*side,.012,1.091),bud(s,.014,1.28),tip,0xb09b59,K.wood)
          }
        }
      }
    }
    // A few low shoots let the player see the folded leaf blades and the
    // split base of the branch at eye level without filling the walking lane.
    if(i%3===1){
      const start=point(.216),angle=a+2.111
      const tip:Pt=[start[0]+.54*cos(angle),start[1]+.333,start[2]+.54*sin(angle)]
      fine.rod(start,tip,.018,tint(stemTint,1.116),K.bamboo,5)
      frond(fine,tip,angle,.261,.15,.694,.826,'lance',leaf)
      for(const s of [-1,1])blade(fine,tip,angle+s*.535,.5,.038,.418,tint(leaf,1.18))
      if(u> -18&&u<63)for(let k=0;k<5;k++){
        const t=.31+k*.127,s=k%2?1:-1
        const p:Pt=[mix(start[0],tip[0],t),mix(start[1],tip[1],t),mix(start[2],tip[2],t)]
        blade(fine,p,angle+s*(1.466-t*.614),.399+.157*sin(3.348*k+a),.034,.613-.067*k,tint(leaf,1.01+.041*k))
      }
    }
    for(let j=1;j<=nodeCount;j++){
      const t=j/nodeCount
      if(j<5||j<10&&rnd()<.188)continue
      const angle=a+2.399*j+rnd()*.7
      const size=(.64+.521*rnd())*(j===nodeCount?.74:1.21)
      const start=point(t)
      const end:Pt=[start[0]+size*cos(angle),start[1]+.174+.55*rnd(),start[2]+size*sin(angle)]
      g.tube(start,end,.032,.011,stemTint,4,K.bamboo,false)
      const hue=tint(leaf,.79+.246*t)
      // Lower branches keep a few long, individually modelled leaves. Two
      // crossing sprays fill the fine secondary branches and the crown.
      for(let m=0;m<3;m++){
        const dir=angle+(m-1)*.861
        const t=.48+.233*m
        const p:Pt=[mix(start[0],end[0],t),mix(start[1],end[1],t),mix(start[2],end[2],t)]
        const large=m===1,scale=.866+canopy()*.611
        frond(large?g:d,p,dir,.116+canopy()*.58,canopy()*1.9-.95,
          scale*(large?1.187:.83),scale*(large?1.317:.933),large?'willow':'lance',tint(hue,1.18))
      }
      for(let k=0;k<9;k++){
        const s=.193+k*.097
        const p:Pt=[mix(start[0],end[0],s),mix(start[1],end[1],s),mix(start[2],end[2],s)]
        const dir=angle+(k%2?1:-1)*(.29+rnd()*.829)*(1-.47*s)
        const len=(.579+.58*rnd())*(1-.23*s)
        const w=.03+.038*rnd(),tilt=.141+.373*rnd(),tone=tint(hue,.85+.33*rnd())
        if(k%2)blade(k===3||k===7?g:d,p,dir,len*.95,w,tilt,tone)
      }
      if(j===nodeCount){
        for(let j=0;j<5;j++)blade(g,start,angle+1.21*j,.508+rnd()*.475,.073,.63+rnd()*.32,tint(hue,1.12))
      }
    }
  }
  // Sample from the culms that were actually accepted. Use a separate
  // sequence so adding detail cannot shift any tree, path or collision.
  const young=random(Math.round(x*1549-z*931))
  for(let j=0;j<Math.min(2,stems.length);j++){
    const [a,b]=stems[j],dir=young()*TAU
    const u=a+.479*cos(dir),v=b+.479*sin(dir)
    if(safe(u,v))springShoot(g,u,y,v,dir,.31+.28*young())
  }
  for(let j=0;j<9;j++){
    const angle=TAU*(j+.27*canopy())/9,r=.76+canopy()*1.3
    const u=x+r*cos(angle),v=z+r*sin(angle)
    if(safe(u,v))fern(g.detail(2),u,y,v,.42+.523*canopy())
  }
  const near=g.detail(2)
  for(let i=0;i<53;i++){
    const a=TAU*rnd(),r=.36+rnd()*2.62,u=x+r*cos(a),v=z+r*sin(a)
    if(!safe(u,v))continue
    const l=.14+.16*rnd(),d=a+rnd()*1.628
    const color=blend(0x658b45,0xe1bc61,rnd())
    near.quad([u,y+.017,v],[u+.06*cos(d)-.024*sin(d),y+.031,v+.06*sin(d)+.024*cos(d)],
      [u+l*cos(d),y+.019,v+l*sin(d)],[u+.12*cos(d)+.022*sin(d),y+.029,v+.12*sin(d)-.022*cos(d)],color,K.lawn)
  }
}

// Fallen leaves cup slightly above the stone. Their muted lower facet
// follows the verge; a second fold catches the soft light from the canopy.
export function litter(g:Build,x:number,y:number,z:number,a:number,size:number,c:number){
  const f=g.at(x,y,z,a),s=size
  const A:Pt=[-.51*s,0,.044*s],B:Pt=[.53*s,.031*s,-.12*s]
  const L:Pt=[-.11*s,.034*s,-.124*s],R:Pt=[-.079*s,.012*s,.106*s]
  const H:Pt=[.08*s,.061*s,-.012*s]
  const mid=tint(c,1.169),dark=tint(c,.807)
  f.tri(A,L,H,c,K.lawn,undefined,undefined,[dark,c,mid])
  f.tri(A,H,R,c,K.lawn,undefined,undefined,[dark,mid,dark])
  f.tri(H,L,B,c,K.lawn,undefined,undefined,[mid,c,mid])
  f.tri(R,H,B,c,K.lawn,undefined,undefined,[dark,mid,c])
}

export function pathInsets(city:City,line:XZ[],w:number,y:number){
  const g=city.g.detail(2)
  const rng=random(Math.round(w*235523))
  for(const s of [-1,1]){
    let start=.58+rng()
    along(line,(a,b)=>{
      const [f,len]=g.span(a,b,y+.016)
      while(start<len){
        const x=start-len*.5,z=s*(w*.5-.31)
        const [u,v]=f.xz(x,z)
        const h=city.space.ground(u,v,f.y+.18,undefined,false)
        if(h.body?.surface==='paving'&&Math.abs(f.y-h.height)<.012){
          const edge=f.at(x,.01,z)
          const gold=0xb99758
          for(const dir of [-1,1]){
            for(const side of [-1,1]){
              edge.quad([dir*.229,0,0],[dir*.214,0,0],[dir*.083,0,side*.053],[dir*.082,0,side*.073],gold,K.bronze)
            }
          }
          edge.flat(0,.007,0,.147,.163,0x3a655e,K.enamel)
          edge.at(0,.011,0,.7854).flat(0,0,0,.081,.081,gold,K.bronze)
          edge.post(0,.014,0,.021,.009,0xe9d6a4,7,K.gold)
          for(let i=0;i<4;i++){
            const t=(rng()-.5)*1.31,r=1.133*rng()**2
            const color=blend(0x617139,0xeabb58,rng())
            litter(f,x+t,.006+rng()*.008,z-s*(.13+r),rng()*TAU,.157+rng()*.174,color)
          }
          const [px,pz]=f.xz(x,z+s*.749)
          const soil=city.space.ground(px,pz,f.y+.066,undefined,false)
          if(soil.body?.surface==='grass'&&!city.space.obstacle(px,f.y+.114,pz,.38,.51)){
            for(let j=0;j<3;j++){
              const c=blend(0x7c9381,0x9ca590,rng())
              const r=.064+.076*rng()
              edge.oval((rng()-.5)*.526,soil.height-edge.y+.006,s*(.575+rng()*.159),r,.441*r,r*.61,c,K.pebble,5,3)
            }
          }
        }
        start+=3.04+.473*rng()
      }
      start-=len
    },false)
  }
}
