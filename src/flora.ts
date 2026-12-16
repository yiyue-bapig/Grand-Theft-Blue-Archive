import {Build,K} from './geometry'
import {PI,TAU,abs,min,max,hypot,cos,sin,mix,tint,blend,random,clamp,type Pt} from './math'
import {sides} from './craft'
import {borderSprigs} from './arbor'

function seed(x:number,z:number,s:number){
  return random((Math.round(x*419+z*2369)*19327+Math.floor(143*s))|0)
}
// Rough stone strata with a rolled shoulder and small, flush lichen colonies.
// All geometry remains inside the original footing. Only the original cap
// participates in movement and step-up decisions.
export function rock(g:Build,x:number,y:number,z:number,rx:number,h:number,rz:number,col=0x878d94,solid=false,rough=.19){
  const rng=seed(x+g.x,z+g.z,h),n=5+Math.floor(rng()*3)
  const levels:Pt[][]=[[],[],[],[]]
  const angle=rng()*TAU
  const leanX=(rng()-.5)*rx*.34,leanZ=(rng()-.5)*rz*.34
  const top:Pt=[x+leanX,y+h*1.02,z+leanZ]
  const [cx,cz]=g.xz(x,z)
  const wet=cz>78||cx>92&&cz< -74
  const near=g.detail(2),fine=g.detail(3),small=min(rx,rz,h)
  const lichen=small>.32&&y+g.y+h>-.26&&h<3.35
  const moss=wet?0x638558:0x888a4e
  for(let i=0;i<n;i++){
    const a=i/n*TAU+angle+rough*rng(),r=1+(rng()-.5)*rough
    const xx=rx*r*cos(a),zz=rz*r*sin(a)
    levels[0].push([x+xx,y-h*.08,z+zz])
    const f=.75+rng()*.25
    const shoulder:Pt=[x+f*xx,y+h*(.47+rng()*.31),z+zz*f]
    const u=.43+.32*rng()
    const crown:Pt=[x+leanX+xx*u,y+h*(1-rng()*.14),z+leanZ+zz*u]
    levels[1].push(shoulder)
    levels[2].push([mix(shoulder[0],crown[0],.47),mix(shoulder[1],crown[1],.793),mix(shoulder[2],crown[2],.47)])
    levels[3].push(crown)
  }
  const face=(a:Pt,b:Pt,c:Pt,c0:number,c1:number,c2:number)=>{
    const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2]
    const U=c[0]-a[0],V=c[1]-a[1],W=c[2]-a[2]
    const xx=v*W-w*V,yy=w*U-u*W,zz=u*V-v*U,l=hypot(xx,yy,zz)||1
    const normal:Pt=[xx/l,yy/l,zz/l]
    const soften=(p:Pt):Pt=>{
      const i=xx/l+.473*(p[0]-x)/rx,j=yy/l+.473*(p[1]-y)/h,k=zz/l+.473*(p[2]-z)/rz
      const length=hypot(i,j,k)||1
      return [i/length,j/length,k/length]
    }
    g.tri(a,b,c,c0,K.stone,undefined,[soften(a),soften(b),soften(c)],[c0,c1,c2])
    if(!lichen||yy/l<.335||l<.036||rng()>(wet?.51:.284))return
    const point=(s:number,t:number,offset:number):Pt=>[a[0]+s*u+t*U+normal[0]*offset,a[1]+s*v+t*V+normal[1]*offset,a[2]+s*w+t*W+normal[2]*offset]
    const root=point(.321,.308,.014)
    const color=blend(moss,0x9ab85e,rng()*.36)
    const drift=rng()*TAU
    const border=Array.from({length:8},(_,j)=>{
      const a=drift+j*TAU/8,r=.138+.124*rng()
      return point(.321+r*cos(a),.308+r*.82*sin(a),.005+.006*rng())
    })
    for(let j=0;j<8;j++){
      near.tri(root,border[j],border[(j+1)%8],color,K.pebble,undefined,[normal,normal,normal],
        [tint(color,1.133),blend(color,c1,.337),blend(color,c2,.315)])
    }
    if(!wet||l<.113)return
    for(let j=0;j<3;j++){
      const t=drift+j*2.389,stem=min(.084,.112*small)*(.702+.32*rng())
      const x=cos(t)*stem,z=sin(t)*stem
      const mid:Pt=[root[0]+x*.58,root[1]+stem*.978,root[2]+z*.58]
      const tip:Pt=[root[0]+x,root[1]+stem*1.117,root[2]+z]
      for(const side of sides){
        const edge:Pt=[mid[0]-z*.24*side,mid[1]-.26*stem,mid[2]+x*.24*side]
        fine.tri(root,edge,tip,color,K.leaf,undefined,undefined,[0x466943,tint(color,side>0?1.11:.94),0xb1cb6b])
      }
    }
  }
  for(let i=0;i<n;i++){
    const j=(i+1)%n
    const angle=i*TAU/n
    const crust=lichen?blend(col,moss,max(0,(wet?.45:.238)*sin(3*angle+.762*cx+cz))):col
    const tones=[tint(blend(col,0x50635e,.207),.817),tint(col,.949),tint(crust,1.033),tint(crust,1.087)]
    for(let row=0;row<3;row++){
      const p=levels[row],q=levels[row+1]
      const shade=.922+.107*rng()+row*.018
      const a=tint(tones[row],shade),b=tint(tones[row+1],shade+.023)
      face(p[i],q[i],q[j],a,b,tint(b,.978))
      face(p[i],q[j],p[j],a,tint(b,.978),tint(a,1.026))
    }
    face(levels[3][j],levels[3][i],top,tones[3],tint(tones[3],1.018),tint(col,1.139))
  }
  if(solid){
    const b=g.disc(x,y-.31,z,min(rx,rz)*.77,h+.26,'ground','stone')
    b.cap=(u,v)=>{
      const [lx,lz]=g.local(u,v)
      return g.y+y+h*(.992-.117*hypot((lx-x)/rx,(lz-z)/rz))
    }
  }
}
export {shrub} from './arbor'

// Overlapping, folded petals form a cup. Tighter interior petals and
// pollen only appear in the two closer landscape bands.
export function gardenBloom(g:Build,p:Pt,r:number,bearing:number,hue:number,full=true){
  const mid=g.detail(1),near=g.detail(2)
  const dark=blend(hue,0xa5433c,.39),edge=blend(hue,0xfff9e8,.51)
  const [x,y,z]=p,lean=.38*sin(bearing*1.76)
  for(let k=0;k<(full?3:2);k++){
    const count=[8,6,4][k],f=k===2?near:mid
    for(let i=0;i<count;i++){
      const a=bearing+TAU*i/count+1.432*k
      const radius=r*(1-.278*k)*(.94+.129*cos(4.248*a))
      const height=r*(.391+.209*k+.119*sin(3*a))
      const at=(t:number,s:number,h:number):Pt=>{
        const u=radius*t,v=s*r*(.427-.049*k),dz=u*sin(a)+v*cos(a)
        return [x+u*cos(a)-v*sin(a),y+height*h+dz*lean,z+dz]
      }
      const fold=at(.68,0,.39),tip=at(.986,.017,.921)
      for(const side of sides){
        const root=at(.328,.786*side,.271),rim=at(.808,.864*side,.97)
        const c=side>0?hue:tint(hue,.938)
        f.quad(p,root,rim,fold,c,K.petal,undefined,undefined,[dark,c,edge,hue])
        f.tri(fold,rim,tip,c,K.petal,undefined,undefined,[c,edge,edge])
      }
    }
  }
  for(let j=0;j<9;j++){
    const a=bearing+j*TAU/9
    const p0:Pt=[x+r*.14*cos(a),y+.49*r,z+r*.14*sin(a)]
    const p1:Pt=[x+r*.18*cos(a+.63),y+.52*r,z+r*.18*sin(a+.63)]
    near.tri(p,p0,p1,0xffab36,K.petal)
    near.tri(p0,[x+r*.157*cos(a),y+r*(.66+.063*sin(4*a)),z+r*.157*sin(a)],p1,0xffef94,K.petal)
  }
}

export function flowerbed(g:Build,x:number,y:number,z:number,w:number,d:number,c=0xd4daa2,flowers=[0xff7189,0xfff5df,0xffca47]){
  const f=g.at(x,y,z),rng=seed(f.x,f.z,w)
  const mid=f.detail(1)
  f.collider(0,0,0,w,.235,d,'prop','stone')
  f.bevel(0,0,0,w,.235,d,c,K.stone,.034)
  mid.box(0,.058,0,w+.003,.017,d+.003,tint(c,.718),K.stone)
  f.box(0,.235,0,w-.18,.037,d-.18,0x617c42,K.lawn)
  for(const side of sides){
    mid.bevel(0,.219,side*(d/2-.048),w,.064,.096,tint(c,1.063),K.stone,.011)
    mid.bevel(side*(w/2-.048),.219,0,.096,.064,d-.202,tint(c,1.068),K.stone,.011)
  }
  const count=Math.ceil(w*d*.68)
  const tall=d>w,depth=tall?w:d,length=tall?d:w
  const bed=tall?f.at(0,0,0,PI/2):f
  // Overlapping, irregular colonies. One cultivar tends to dominate each
  // patch and the occasional lighter flower carries over from the next.
  const shift=rng()*TAU,offset=Math.floor(rng()*flowers.length)
  for(let i=0;i<count;i++){
    const px=(length-.73)*((i+.24+.529*rng())/count-.5)
    const pz=(depth-.59)*(.343*sin(shift+i*2.39996)+.241*(rng()-.5))
    const green=blend(0x387b58,0x84b74e,rng())
    const r=min(.56,depth*.464)*(.817+rng()*.381)
    borderSprigs(bed,[px,.265,pz],shift+i*.369,r,.33,green)
    borderSprigs(bed.detail(1),[px,.265,-pz],shift+i*2.317,r,.278,blend(green,0x498345,.45))
    for(let j=0;j<5;j++){
      const a=rng()*TAU
      const u=clamp(px+(.22+.283*rng())*cos(a),-.5*length+.15,.5*length-.15)
      const v=clamp(pz+(.19+.294*rng())*sin(a),-.5*depth+.15,.5*depth-.15)
      const g=bed.at(u,.26,v,a)
      const spread=.068+rng()*.041,H=.215+rng()*.179
      const col=flowers[(offset+i+(j===1?1:0))%flowers.length]??0xffd388
      const head:Pt=[spread*.435,H,0],root:Pt=[0,-.032,0]
      const s=g.detail(2),m=g.detail(1)
      m.tube(root,head,.009,.004,0x628947,3,K.petal,false)
      for(const side of sides){
        const leaf:Pt=[head[0]*.351,H*.351,0],tip:Pt=[side*.121,H*.716,.073]
        const spine:Pt=[side*.064,H*.69,.038]
        for(const k of sides){
          const rim:Pt=[side*.073,H*.597,.039+k*.047]
          s.tri(leaf,spine,rim,green,K.petal,undefined,undefined,[0x295943,0x93b754,green])
          s.tri(rim,spine,tip,green,K.petal,undefined,undefined,[green,0x93b754,tint(green,1.18)])
        }
      }
      if(j===0&&i%2===0){
        gardenBloom(g,head,spread*1.29,a,col)
        continue
      }
      const n=j===0?5:j===4?8:6,tilt=.403*sin(13.867*a)
      const at=(angle:number,l:number,h:number):Pt=>[head[0]+spread*cos(angle)*l,H+spread*(h+tilt*l*sin(angle)),spread*sin(angle)*l]
      const center=at(0,0,.315)
      const rim=blend(col,0xffebdc,.237),throat=blend(col,0xb95133,.407)
      for(let k=0;k<n;k++){
        const t=k*TAU/n
        const raised=.427+.116*cos(t*2+i)
        const tip=at(t,1.12+.062*sin(t*3.7),raised)
        const a=at(t-2.31/n,.708,raised*.57),b=at(t+2.31/n,.708,raised*.61)
        m.quad(head,a,tip,b,col,K.petal,undefined,undefined,[throat,col,rim,tint(col,.967)])
        m.tri(center,at(t,.354,.104),at(t+TAU/n,.354,.104),0xffb539,K.petal,undefined,undefined,
          [0xffdf73,0xe99028,0xffac38])
      }
    }
  }
}
export type TreeKind='pine'|'green'|'peach'|'gold'|'willow'|'maple'
export {tree} from './arbor'
export function bamboo(g:Build,x:number,y:number,z:number,h:number,count=6){
  const f=g.at(x,y,z),rng=seed(f.x,f.z,h)
  const d=f.detail(1),s=f.detail(2)
  for(let i=0;i<count;i++){
    const a=rng()*TAU,r=rng()*1.76,u=cos(a)*r,v=sin(a)*r,sz=h*(.57+rng()*.52)
    const dx=cos(a)*sz*r*.12,dz=sin(a)*sz*r*.12
    const c=blend(0x357849,0x84ac53,rng())
    const radius=.064+.055*rng()
    const pos=(t:number):Pt=>{
      const arc=t*(.88+.12*t),bow=.026*sz*sin(t*PI)
      return [u+arc*dx-bow*sin(a),t*sz,v+arc*dz+bow*cos(a)]
    }
    const width=(t:number)=>mix(radius,.035,clamp(t,0,1))
    // A natural stalk is widest at the node. Adjacent sections share the
    // collar position so the old straight trunk cannot show outside a bend.
    for(let j=0;j<11;j++){
      const t=j===0?-.09:j/11,b=j===10?1.02:(j+1)/11
      const hue=blend(0x345d3f,c,.59+.392*clamp(t+.082,0,1))
      f.tube(pos(t),pos(b),width(t),width(b),hue,7,K.bamboo,false)
    }
    for(let j=1;j<11;j++){
      const k=j/11
      const size=width(k)*1.144
      d.tube(pos(k-.002),pos(k+.003),size*.973,size,tint(c,.73),7,K.bamboo,false)
      d.tube(pos(k+.003),pos(k+.006),size,size*.849,blend(c,0xeac979,.317),7,K.bamboo,false)
      if(j<4||rng()<.24)continue
      const dir=a+(i%2===0?-1:1)*j*1.76
      const root=pos(k)
      const length=1.017+.157*cos(a+j*1.792)
      const to:Pt=[root[0]+length*cos(dir),root[1]+.408+.119*sin(j*1.413),root[2]+length*sin(dir)]
      d.tube(root,to,.018,.004,blend(c,0x9aab67,.339),4,K.bamboo,false)
      for(let n=0;n<8;n++){
        const th=dir+(rng()-.5)*2.47,l=.397+rng()*.525
        const base=to.map((t,k)=>mix(root[k],t,.43+.56*(n/8))) as Pt
        const xx=base[0]+l*cos(th),yy=base[1]+rng()*.43-.24,zz=base[2]+l*sin(th)
        const side=.052+rng()*.046
        const leaf=blend(0x17674c,0x75b752,rng())
        const grp=n%3===0?f:d
        const crease:Pt=[xx,yy+.18,zz]
        const tip:Pt=[xx+.331*cos(th),yy-.29+.107*sin(th),zz+.331*sin(th)]
        const vein=tint(leaf,1.211),bright=blend(vein,0xc8d977,.31)
        for(const k of sides){
          const q:Pt=[xx-k*side*sin(th),yy+.11,zz+k*side*cos(th)]
          const tone=k<0?leaf:tint(leaf,.817)
          grp.tri(base,q,crease,leaf,K.reeds,undefined,undefined,[tint(tone,.79),tone,vein])
          grp.tri(crease,q,tip,leaf,K.reeds,undefined,undefined,[vein,tone,bright])
        }
        if(n===0)s.rod(base,crease,.005,0x9bbb62,K.reeds,3)
      }
    }
  }
  f.disc(0,-.04,0,.44,h*.72,'tree','wood')
}
export function grass(g:Build,x:number,y:number,z:number,w:number,d:number,count:number,col=0x86ba56){
  const f=g.at(x,y,z).detail(2)
  const rng=seed(f.x,f.z,w)
  for(let i=0;i<count;i++){
    const u=w*(rng()-.5),v=d*(rng()-.5)
    for(let j=0;j<5;j++){
      const a=TAU*rng(),h=.081+.247*rng(),r=h*.116,l=h*(.521+.13*sin(a*3.347+i))
      const c=tint(col,.876+.308*rng()),x=cos(a),z=sin(a)
      const t:Pt=[u+l*x,h*(.844+.14*sin(3.264*i+j)),v+l*z]
      const left:Pt=[u+l*.279*x-r*z,h*.658,v+l*.279*z+r*x]
      const right:Pt=[u+l*.326*x+r*z,h*.612,v+l*.326*z-r*x]
      f.quad([u,-.018,v],left,t,right,c,K.reeds,undefined,undefined,
        [blend(c,0x2a5938,.57),c,tint(c,1.24),tint(c,.816)])
    }
  }
}
export {lilies} from './lotuspond'

