import type { City } from '../city'
import { K, type Build } from '../geometry'
import {gardenBloom} from '../flora'
import { westHill } from '../ground'
import { abs, atan2, blend, clamp, cos, hypot, max, min, mix, PI, random, sin, smooth, TAU, tint, type Pt, type XZ } from '../math'
import { distTo, within } from './parksRelief'
import { harvestShelter, teaSign, teaBasket, pennant } from './westTeaHarvest'
import { packFrame } from './westTeaMill'

type Ground=(x:number,z:number)=>number
const herbs=[
  [-160.4,-114.8,.53],
  [-158.63,-125.5,-PI/2],
  [-169.38,-94.38,-PI/2]
]
const spaces=[
  [-159.35,-118.1,1.67],[-154.74,-128.09,3.19],[-175,-121,7.41],[-166,-112,3.71],
  [-159.96,-102.45,1.54],[-151.51,-111.37,1.67],[-174.62,-113.47,1.77],[-165.32,-119.53,1.74],
  [-178.8,-73.71,1.68],[-176.42,-69.01,1.67],[-171.82,-82.31,1.72],[-147.73,-119.88,1.57],
  [-142.66,-131.29,1.56],[-132.33,-146.42,1.38],[-154.41,-157,1.52],[-162.45,-146.83,1.44],
  [-185.6,-89.42,1.73],[-177.02,-128.2,1.54],[-189.37,-98.53,1.57]
]
const shoots:XZ[][]=[.5,.75].map(x=>[[x+.002,.248],[x+.248,.248],[x+.248,.002],[x+.002,.002]])
const normal=(x:number,y:number,z:number):Pt=>{
  const l=hypot(x,y,z)||1
  return [x/l,y/l,z/l]
}

// The highlights follow a folded central vein. Premium shoots get a finely
// serrated margin, a tapered stalk, a folded bud and two smaller new leaves.
export function teaLeaf(g:Build,root:Pt,a:number,len:number,rise:number,width:number,color:number,fine=false){
  const dx=cos(a),dz=sin(a),[x,y,z]=root
  const tip:Pt=[x+dx*len,y+rise,z+dz*len]
  const steps=fine?13:1
  const base=tint(color,.59),vein=blend(tint(color,1.18),0xd2e98b,.18),light=blend(color,0xf7f8af,.32)
  const curl=sin((x+y)*38+z*106+a*.61)
  const axis=(t:number):Pt=>{
    const bow=.82*width*sin(t*PI),flex=.32*curl*bow
    return [x+dx*len*t-dz*flex,y+rise*t+bow,z+dz*len*t+dx*flex]
  }
  for(const side of [-1,1]){
    let old=root,edge=root,prev=base
    const hue=tint(color,side===1?1:.78)
    for(let i=1;i<=steps;i++){
      const t=i/(steps+1),curve=sin(t*PI)
      const scale=fine?(.04+.96*curve**.78)*(i%2===1?1:.855):1
      const s=width*side*scale
      const mid=axis(t)
      const barb=fine?width*(i%2===1?.126:-.052)*curve:0
      const p:Pt=[mid[0]-dz*s+dx*barb,mid[1]-.454*abs(s)+s*.17*curl*t,mid[2]+dx*s+dz*barb]
      const edgeInk=tint(hue,.69+.32*t+(i%2===1?.089:-.017))
      if(i===1)g.tri(root,mid,p,hue,K.reeds,undefined,undefined,[base,vein,edgeInk])
      else g.quad(old,mid,p,edge,hue,K.reeds,undefined,undefined,[vein,vein,edgeInk,prev])
      // Dull secondary veins taper just before the sawtooth on the very
      // nearest leaves. They fold with the blade instead of floating over it.
      if(fine&&i%2===1&&i>2&&i<steps){
        const shade=blend(hue,vein,.45)
        const end:Pt=[mix(p[0],mid[0],.18),mix(p[1],mid[1],.18)+.00055,mix(p[2],mid[2],.18)]
        const rib:Pt=[old[0],old[1]+.00055,old[2]]
        const near:Pt=[mix(old[0],mid[0],.22),mix(old[1],mid[1],.22)+.00055,mix(old[2],mid[2],.22)]
        g.tri(rib,near,end,shade,K.reeds)
      }
      old=mid;edge=p;prev=edgeInk
    }
    g.tri(old,tip,edge,hue,K.reeds,undefined,undefined,[vein,light,prev])
  }
}

// A soft, furled shoot with overlapping outer scales. Its pale tip is the
// point of contact for the picking animation.
function bud(g:Build,base:Pt,a:number,h:number){
  const [x,y,z]=base
  for(let side=0;side<3;side++){
    const bearing=a+side*TAU/3
    const pt=(q:number,d:number):Pt=>{
      const width=h*(.124*sin(q*PI)+.008)
      const u=bearing+q*.733+d*1.28
      return [x+.25*h*q*cos(a)+width*cos(u),y+h*q*(1-side*.044),z+.25*h*q*sin(a)+width*sin(u)]
    }
    for(let i=0;i<4;i++)for(const dir of [-1,1]){
      const left=pt(i/4,0),right=pt(i/4,dir),next=pt((i+1)/4,dir),point=pt((i+1)/4,0)
      const v=blend(0xb4d036,0xfff5a4,i/4),edge=tint(v,.826)
      g.quad(left,right,next,point,v,K.reeds,undefined,undefined,[v,edge,tint(edge,1.073),tint(v,1.097)])
    }
  }
}

function stem(g:Build,base:Pt,a:number,h:number,rich=false){
  const [x,y,z]=base,dx=cos(a),dz=sin(a)
  const t=(p:number):Pt=>[x+dx*h*p*.33,y+h*p,z+dz*h*p*.33]
  if(rich)g.tube(base,t(.91),.007,.003,0xa6be44,5,K.hedge,false)
  else g.tri([x-.009,y,z+.007],[x+.009,y,z-.007],t(1),0x8ead34,K.reeds)
  teaLeaf(g,t(.34),a-.8,h*.72,h*.29,h*.164,rich?0x8fc536:0x9aba42,rich)
  teaLeaf(g,t(.53),a+2.47,h*.61,h*.33,h*.15,rich?0xc4df4b:0xbbd357,rich)
  teaLeaf(g,t(.73),a+.41,h*.23,h*.398,h*.104,0xe2eb71,rich)
  if(rich)bud(g,t(.726),a+2.33,.495*h)
}

// Dark woody skirts sit below the lit crown. Each section shares vertices
// with its neighbours, including the changing normal of the sloping row.
const profile=[
  [-.55,-.08,.183],[-.82,.28,.312],[-1,.57,.536],[-.93,.79,.711],[-.64,.952,.882],
  [-.25,1,.962],[.2,1.01,1],[.61,.961,.937],[.925,.846,.817],[1,.56,.622],
  [.84,.24,.406],[.56,-.083,.257]
]
type Knot={x:number;z:number;path:number}
function bed(g:Build,floor:Ground,line:Knot[],index:number,rng:()=>number){
  const halfway=line[line.length>>1]
  const solid=g.geo.get(halfway.x,halfway.z,0)
  const tips=g.detail(2),foliage=g.detail(1)
  const color=blend(0x57944b,0x92bd41,.42+.213*sin(index*3.26)+.245*rng())
  const hue=blend(0x28614b,0x618c43,rng())
  const sections=profile.length
  let previous=0
  for(let i=0;i<line.length;i++){
    const {x,z,path}=line[i],ground=floor(x,z)
    const p=line[max(0,i-1)],q=line[min(line.length-1,i+1)]
    const angle=atan2(q.z-p.z,q.x-p.x)
    const ex=cos(angle),ez=sin(angle)
    const end=min(i,line.length-1-i)
    const taper=end===0?.628:end===1?.954:1
    const r=(.676+.046*rng()+.059*sin(x*1.41+z*.67))*taper
    const height=(.86+.063*sin(x*2.39+z)+.042*sin(z*.56-x*.55)+.119*(rng()-.54))*(.26+.74*taper)
    const rise=clamp((floor(q.x,q.z)-floor(p.x,p.z))/hypot(q.x-p.x,q.z-p.z),-.92,.92)
    const slope=clamp((floor(x-ez*r,z+ex*r)-floor(x+ez*r,z-ex*r))/(2*r),-.87,.87)
    const shade=.876+.174*rng()+.066*sin(x*2.44+z*.72)
    const face=(u:number,h:number):Pt=>{
      const xx=x-ez*r*u,zz=z+ex*r*u
      const base=floor(xx,zz)
      return [xx,mix(base,ground,.54*max(h,0))+height*h,zz]
    }
    const start=solid.count
    for(let j=0;j<sections;j++){
      const [u,h,t]=profile[j]
      const [xx,y,zz]=face(u,h)
      const side=Math.sign(u)*(1-smooth(.55,1,h)*.92)
      const up=smooth(.38,.985,h)*.94+.067
      const n=normal(-ez*side-up*(ex*rise-ez*slope*.44),up,ex*side-up*(ez*rise+ex*slope*.44))
      const pigment=tint(blend(hue,color,t),(.471+.434*t)*shade*(.79+.26*rng()+.095*sin(i*1.77+j*.91)))
      solid.point(xx,y+.092*(rng()-.5),zz,n[0],n[1],n[2],pigment,K.hedge,j*.19,i*.55)
      if(i>0&&j>0){
        solid.face(previous+j-1,previous+j,start+j)
        solid.face(previous+j-1,start+j,start+j-1)
      }
    }
    if(end===0){
      const k=i===0?-1:1
      const lid=solid.point(x+.045*ex*k,ground+height*.45,z+.045*ez*k,ex*k,.006,ez*k,tint(hue,.77),K.hedge,0,0)
      for(let j=1;j<sections;j++)solid.face(lid,start+j-1,start+j)
    }
    previous=start
    // An overlapping mantle of leaves wraps the sides as well as the top.
    // The cut ends face the paths, so close those with their own fans.
    const count=end===0?7:10
    const cap=(cx:number,cy:number,cz:number,u:Pt,v:Pt,n:Pt,shade:number,fresh:boolean)=>{
      const tone=blend(hue,color,.65+.299*rng())
      const ink=tint(tone,shade*(.65+.154*rng()))
      const tip=blend(tint(tone,shade*1.146),fresh?0xe0eb74:0xafca59,.126+rng()*.31)
      const lifted=normal(n[0]+v[0]*.39,n[1]+.209,n[2]+v[2]*.39)
      const corner=(j:number,k:number):Pt=>[cx+j*u[0]+k*v[0],cy+j*u[1]+k*v[1],cz+j*u[2]+k*v[2]]
      foliage.quad(corner(-1,-1),corner(1,-1),corner(1,1),corner(-1,1),color,42,shoots[rng()<.76?0:1],
        [n,n,lifted,lifted],[ink,ink,tip,tint(tip,.918)])
    }
    for(let j=0;j<count;j++){
      const u=-1+2*(j+.108+.784*rng())/count
      const offset=(rng()-.5)*.526
      const [xx,y,zz]=face(u,1.003-.248*u**4)
      const roll=(rng()-.5)*.137
      const a=angle+(rng()-.5)*1.89+(u<0?-1:1)*1.37
      const along=.24+rng()*.156,half=.301+rng()*.247
      const n=normal(-ez*u*.816-ex*rise*.496,1.071-.337*u**4,ex*u*.816-ez*rise*.496)
      const dy=.092+.097*rng()+rise*cos(a-angle)*along*.63-slope*abs(u)*.043
      cap(xx+ex*offset,y+.041+rng()*.066+rise*offset*.58,zz+ez*offset,
        [-sin(a)*half,roll,cos(a)*half],[cos(a)*along,dy,sin(a)*along],n,1.13-.19*abs(u),true)
    }
    for(const dir of [-1,1]){
      const a=end===0?angle+(i===0?PI:0)+dir*.587:angle+dir*1.571
      const dx=cos(a),dz=sin(a)
      for(let j=0;j<2;j++){
        const t=j===0?.35:.611
        const side=end===0?dir*.54:dir*(j===0?.887:.983)
        const [xx,y,zz]=face(side,t)
        const d=end===0?.139:.091
        const off=end===0?0:(rng()-.5)*.355
        const w=.35+.128*rng(),h=(.283+rng()*.119)*taper
        const n=normal(dx,.34+j*.48,dz)
        const lean=j===0?.102:-.016
        cap(xx+dx*d+ex*off,y+.047+rise*off,zz+dz*d+ez*off,[-dz*w,.17*w*(rng()-.5)-dir*rise*w*.57,dx*w],
          [dx*lean,h,dz*lean],n,.781+j*.149,false)
      }
    }
    if(end>0){
      // Physical crowns catch light beyond the silhouette of the cutout
      // foliage. Only plants beside a footpath get the extra lateral shoots.
      const bloom=face((rng()-.5)*1.448,1.026)
      const dir=TAU*rng()
      stem(tips,bloom,dir,.203+.103*rng())
      if(path<4.3&&(i+index)%7===0){
        const pos=face(.48*sin(dir),1.046)
        const head:Pt=[pos[0]+.078*cos(dir),pos[1]+.133,pos[2]+.078*sin(dir)]
        foliage.tube(pos,head,.009,.004,0x8aa741,3,K.petal,false)
        gardenBloom(foliage,head,.079,dir,0xfff4d3,false)
      }
      if(path<3.2){
        for(const side of [-1,1]){
          const root=face(side*(.805+rng()*.186),.723)
          const a=angle+side*1.53
          teaLeaf(tips,root,a+.486,.245,.142,.081,blend(0x518a3e,0x9ec239,rng()))
          teaLeaf(tips,root,a-.499,.274,.081,.069,blend(0x46984d,0xa5bf52,rng()))
        }
      }
    }
  }
}

// Contour bands wind around both hills. Cut every row before a public path,
// tree, tower or road shoulder. Hedge tops never become invisible walkways.
function rows(city:City,floor:Ground,paths:XZ[][]){
  const rng=random(31289),roads=city.roads[0].points
  for(let j=-24;j<=24;j++){
    let line:Knot[]=[]
    const flush=()=>{
      if(line.length>=5)bed(city.g,floor,line,j,rng)
      line=[]
    }
    for(let i=0;i<=156;i++){
      const x=-192+i*.534
      const z=-119.13-2.42*j+.246*(x+158)-1.79*cos((x+158)*.159+j*.16)
      if(floor(x,z)<.053||!within(x,z,westHill)||distTo(x,z,westHill)<3.5||
        distTo(x,z,roads)<6.88||spaces.some(([u,v,d])=>(x-u)**2+(z-v)**2<d*d)){flush();continue}
      const path=min(...paths.map(p=>distTo(x,z,p,false)))
      if(path<1.536){flush();continue}
      line.push({x,z,path})
    }
    flush()
  }
}

function pickPoint(city:City,floor:Ground,x:number,z:number,yaw:number,i:number){
  const y=floor(x,z)
  const k=city.g.at(x,y,z,yaw)
  const spot=(u:number,v:number):Pt=>{
    const [xx,zz]=k.xz(u,v)
    return [u,floor(xx,zz)-y,v]
  }
  const root=spot(.041,1.53)
  const elbow:Pt=[.013,.363,1.12],joint:Pt=[-.031,.566,.793]
  const foreground=k.detail(1)
  foreground.tube(root,elbow,.043,.025,0x644531,7,K.bark)
  foreground.tube(elbow,joint,.026,.013,0x8c6d37,7,K.bark)
  foreground.tube(joint,[0,.618,.57],.013,.007,0x9eb641,6,K.hedge)
  stem(foreground,[0,.565,.624],-PI*.51,.227,true)
  const rng=random(9741+i)
  for(let j=0;j<23;j++){
    const t=rng(),u=(rng()-.5)*.77,v=1.076+.51*rng()
    const base=spot(u,v)
    base[1]=max(.18,.347+base[1]*.68+rng()*.195)
    const angle=j*2.398+t*.87
    foreground.tube(elbow,base,.012,.005,0x737937,4,K.hedge,false)
    teaLeaf(foreground,base,angle,.224+.099*t,.095+.085*t,.084,blend(0x34854b,0x8aaa3d,t))
    teaLeaf(foreground,base,angle+PI,.183+.114*t,.176+.073*t,.058,blend(0x4d9341,0xb3ce49,t))
    if(j%6===0)stem(foreground,base,angle,.243,true)
    if(j===4||j===13||j===21){
      const head:Pt=[base[0]-.079,base[1]+.141,base[2]+.064]
      foreground.tube(base,head,.008,.004,0x718443,4,K.petal,false)
      gardenBloom(foreground,head,.082,angle,0xfff5dd,false)
    }
  }
  for(const s of [-1,1]){
    teaLeaf(foreground,joint,-PI/2+s*.876,.23,.069,.074,s>0?0x5bab37:0x83bb38,true)
    teaLeaf(foreground,[0,.462,.955],.34+PI*(s+1)*.5,.302,.075,.096,0x478341,true)
  }
  const [u,h,v]=spot(-.796,1.04)
  const rack=k.at(u,h,v,.18)
  teaBasket(rack,.28,.391,true)
  packFrame(rack,floor,i)
  pennant(k.at(.79,spot(.79,1.28)[1],1.28,PI),true)
}

export function teaGarden(city:City,floor:Ground,paths:XZ[][]){
  rows(city,floor,paths)
  herbs.forEach(([x,z,yaw],i)=>pickPoint(city,floor,x,z,yaw,i))
  teaSign(city,floor)
  harvestShelter(city,floor)
  city.mark('山海经茶园',[-160.4,10.15,-114.8],'茶园')
  city.frame('西坡春茶',[-166.56,12.86,-110.7],[-151,9.87,-123.7],52)
  city.frame('茶垄远眺',[-137.17,22.46,-161.26],[-161.4,8.16,-120.34],53)
  city.frame('拈取一芽',[-161.22,11.246,-115.61],[-160.08,10.875,-114.27],40)
}
