import * as T from 'three'
import type {City} from './city'
import {Build,K,type Batch} from './geometry'
import {compact,lite} from './build-mode'
import {TAU,PI,cos,sin,min,max,abs,sat,mix,blend,tint,random,type Pt,type XZ} from './math'

type RNG=()=>number
type Ink=CanvasRenderingContext2D
type Paint=string|CanvasGradient
const cx=(c:number)=>'#'+c.toString(16).padStart(6,'0')
const grey=(v:number)=>cx(tint(0xfffee8,v))

function stroke(c:Ink,x:number,y:number,u:number,v:number,width:number,color:Paint){
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v)
  c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
function petal(c:Ink,x:number,y:number,turn:number,l:number,w:number,color:Paint,midrib=false){
  c.save();c.translate(x,y);c.rotate(turn)
  c.beginPath()
  c.moveTo(0,0);c.bezierCurveTo(-w*.77,-l*.16,-w,-l*.86,0,-l)
  c.bezierCurveTo(w*.68,-l*.95,w*.864,-l*.24,0,0)
  c.fillStyle=color;c.fill()
  if(midrib)stroke(c,0,-1,0,-l*.89,.91,'rgba(249,255,219,.44)')
  c.restore()
}

function tuft(c:Ink,k:number,rng:RNG){
  const wide=k>=4,soft=k===0||k===1,lean=k%2===0?1:-1
  const count=wide?27:soft?51:41
  const tones=Array.from({length:7},(_,i)=>{
    const wash=c.createLinearGradient(0,244,0,74)
    wash.addColorStop(0,grey(.567+.039*i))
    wash.addColorStop(.38,grey(.714+.042*i))
    wash.addColorStop(.85,grey(.869+.035*i))
    wash.addColorStop(1,grey(.901+.038*i))
    return wash
  })
  for(let j=0;j<count;j++){
    const h=rng(),side=(j+rng())/count*2-1
    const x=128+(wide?98:108)*side+10*(rng()-.5)+2.74*sin(side*31)
    const y=251-4*rng()
    const off=(wide?37:21)*sin(8.77*side+lean*1.386)+lean*42*(rng()-.363)+side*21
    const tip=max(8,min(248,x+off+13*(rng()-.5)))
    const height=(.328+.616*rng())*(wide?222:213)*(1-.324*abs(side)**2)
    const peak=y-height,w=(wide?3.716:soft?1.681:2.22)*(.705+rng()*.684)
    const bend=(rng()-.5)*16+(tip-x)*.36
    const fold=wide?11+25*abs(side):3+8*abs(side)
    c.fillStyle=tones[Math.floor(h*7)];c.beginPath();c.moveTo(x-w*.441,y)
    c.bezierCurveTo(x-w*1.557,y-height*.396,x+bend-w,peak-fold,tip,peak)
    c.bezierCurveTo(x+bend+w*1.072,peak-fold,x+w*1.723,y-height*.379,x+w*.487,y)
    c.fill()
    if(wide||j%3===1){
      c.fillStyle='rgba(79,108,88,.35)'
      c.beginPath();c.moveTo(x-w*.441,y)
      c.bezierCurveTo(x-w*1.557,y-height*.396,x+bend-w,peak-fold,tip,peak)
      c.bezierCurveTo(x+bend,peak-fold,x+.16*w,y-height*.41,x,y)
      c.fill()
      c.strokeStyle='rgba(249,255,197,.57)'
      c.lineWidth=wide?.819:.58;c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x,y-height*.39,x+bend,peak-fold,tip,peak);c.stroke()
    }
  }
  for(let j=0;j<(k>=2?4:2);j++){
    const x=56+rng()*132,y=19+83*rng(),u=52+121*rng(),a=Math.atan2(x-u,242-y)
    stroke(c,u,242,x,y,1.38,'#aeb38a')
    const l=10+rng()*12,col=grey(.82+rng()*.18)
    petal(c,x,y+6,a,l,1.823,col)
    if(k===2||k===4)for(let i=0;i<4;i++){
      petal(c,x+.113*i*sin(a)*l,y+5-.113*i*cos(a)*l,a+(i%2?.53:-.51),l*.47,1.813,col)
    }
  }
}
function understory(c:Ink,k:number,rng:RNG){
  if(k===6){
    // Wood sorrel fans grow in threes from low, slightly curved stems.
    for(let i=0;i<29;i++){
      const a=rng()*TAU,r=84*rng(),x=128+r*cos(a),y=142+r*sin(a)
      stroke(c,128,239,x,y,2.09,'#6f8260')
      for(let j=0;j<3;j++){
        const v=a+j*TAU/3,l=14+15*rng(),paint=grey(.56+.406*rng())
        petal(c,x,y,v-.282,l,l*.56,paint)
        petal(c,x,y,v+.282,l,l*.55,paint,true)
      }
    }
    return
  }
  // Paired fern pinnae taper towards the end of the frond.
  const n=k===7?8:5
  for(let j=0;j<n;j++){
    const t=(j+.45+rng()*.22)/n*2-1,h=(.65+.35*rng())*203
    const base=129+29*t,bend=t*(57+13*rng())
    const p=(u:number):XZ=>[base+bend*(u*.55+.45*u*u),244-h*u+47*abs(t)*u*u]
    let last=p(0)
    for(let q=1;q<=14;q++){
      const u=q/14,here=p(u),a=Math.atan2(here[0]-last[0],last[1]-here[1])
      stroke(c,...last,...here,2.62-u,'#bac69d')
      last=here
      if(q<3)continue
      const len=(7+22*sin(u*PI))*(.82+.31*rng())
      const color=grey(.53+.318*u+.14*rng())
      for(const s of [-1,1]){
        petal(c,...here,a+s*(1.19-u*.618),len,k===7?8.21:5.68,color,true)
      }
      if(q===14)petal(c,...here,a,13,4.89,color)
    }
  }
}
function bloom(c:Ink,k:number,rng:RNG){
  const plume=k<12
  const choices=[0xff9282,0xfff3de,0xffbd53,0xab93f0]
  const flower=choices[k-12]
  const n=plume?5:7
  for(let j=0;j<n;j++){
    const t=(j+.18+rng()*.65)/n*2-1
    const x=128+102*t,y=42+69*rng()+28*t*t
    const u=128+89*t+19*(rng()-.5),turn=Math.atan2(x-u,246-y)
    const stem=plume?'#b1a55c':'#6a9547'
    const shade=plume?'#998a46':'#467743'
    stroke(c,u,247,x,y,plume?1.87:2.25,stem)
    for(let i=1;i<5;i++){
      const v=i*.155+.065*rng(),a=turn+(i%2===0?1:-1)*(.42+.563*rng())
      petal(c,mix(u,x,v),mix(247,y,v),a,(plume?39:35)*(1-.483*v),plume?3.1:7.35,i%3===0?shade:stem,true)
    }
    if(plume){
      for(let q=0;q<12;q++){
        const a=q*2.399,u0=x+sin(a)*2.9+sin(turn)*q*1.73,v=y-q*1.726
        petal(c,u0,v,turn+.81*cos(a),11+3.56*rng(),3.61,q%3===0?'#daa154':k===11?'#f2e8cf':'#ffe18e')
      }
    }else{
      const n=k===12?5:k===15?6:8
      const size=9.79+8.71*rng()
      c.save();c.translate(x,y);c.scale(1,.53+rng()*.47)
      for(let q=0;q<n;q++){
        const a=q*TAU/n+17*j,col=cx(tint(flower,.89+.218*rng()))
        petal(c,0,0,a,size*(.97+.119*cos(a+.625)),size*(n===5?.672:.496),col,true)
        petal(c,0,0,a+.159,size*.406,size*.194,cx(blend(flower,0xe99124,.316)),false)
      }
      c.fillStyle='#ffd461';c.beginPath();c.arc(0,0,size*.297,0,TAU);c.fill()
      c.fillStyle='#fff0a4';c.beginPath();c.arc(-.076*size,-.079*size,size*.132,0,TAU);c.fill()
      c.restore()
    }
  }
}

// The RGB at a transparent texel is extended from the closest run of foliage
// on the scanline, keeping filtered silhouettes clean even at oblique angles.
function bleed(p:Uint8ClampedArray){
  for(let y=0;y<1024;y++)for(let tile=0;tile<4;tile++){
    const first=(y*1024+tile*256)*4,end=first+1024
    let previous=first-4
    for(let i=first;i<=end;i+=4){
      if(i!==end&&!p[i+3])continue
      if(i>previous+4){
        for(let j=previous+4;j<i;j+=4){
          const from=previous<first?i:i===end?previous:j-previous<i-j?previous:i
          p[j]=from===end?143:p[from]
          p[j+1]=from===end?156:p[from+1]
          p[j+2]=from===end?123:p[from+2]
        }
      }
      previous=i
    }
  }
}

export function meadowAtlas():T.Texture{
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1024
  const c=canvas.getContext('2d',{alpha:true,willReadFrequently:true})!
  c.lineCap='round'
  for(let i=0;i<16;i++){
    const rng=random(i*12453+65721)
    c.save();c.translate((i%4)*256,Math.floor(i/4)*256)
    c.beginPath();c.rect(3,3,250,250);c.clip()
    if(i<6)tuft(c,i,rng)
    else if(i<10)understory(c,i,rng)
    else bloom(c,i,rng)
    c.restore()
  }
  const p=c.getImageData(0,0,1024,1024).data
  bleed(p)
  const texture=new T.DataTexture(new Uint8Array(p.buffer),1024,1024,T.RGBAFormat)
  texture.flipY=false
  texture.generateMipmaps=true
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.magFilter=T.LinearFilter
  texture.anisotropy=4
  texture.needsUpdate=true
  return texture
}

// A jittered lattice in world space, projected onto the very same triangles
// that will be rendered. Sampling the final, visible surface avoids duplicate
// grass in overlapping terraces, and respects the diagonal of sloping quads.
const step=.591,N=800,origin=N*.5
function hash(i:number){
  let n=Math.imul(i^(i>>>16),0x7feb352d)
  n=Math.imul(n^(n>>>15),0x846ca68b)
  return (n^(n>>>16))>>>0
}
const px=(i:number,n:number)=>step*(i%N-origin+.1+(n&65535)/81920)
const pz=(i:number,n:number)=>step*(Math.floor(i/N)-origin+.1+(n>>>16)/81920)
function sampleGround(city:City){
  const height=new Float32Array(N*N),color=new Uint32Array(N*N)
  const slopeX=new Int8Array(N*N),slopeZ=new Int8Array(N*N)
  const shelter=new Uint8Array(N*N)
  const active:number[]=[]
  const masks=new Uint8Array(256)
  for(const k of [K.stone,K.tile,K.tileDark,K.paving,K.wood,K.road,K.pebble])masks[k]=1
  for(const [key,b] of city.geo.batches){
    if((key>>16)>1)continue
    const {paint,normal,xyz,index}=b
    for(let j=0;j<b.indexCount;j+=3){
      const v=index[j],kind=paint[4*v+3],soil=kind===K.lawn
      if(!soil&&!masks[kind])continue
      const a=v*3
      if(normal[a+1]<43)continue
      const y=xyz[a+1]
      if(y<-.25||(!soil&&y>19))continue
      const b=index[j+1]*3,c=index[j+2]*3
      const x=xyz[a],z=xyz[a+2]
      const ax=xyz[b]-x,az=xyz[b+2]-z,bx=xyz[c]-x,bz=xyz[c+2]-z
      const det=ax*bz-az*bx
      if(abs(det)<.069)continue
      const x0=max(0,Math.floor((x+min(0,ax,bx))/step)+origin)
      const x1=min(N-1,Math.floor((x+max(0,ax,bx))/step)+origin)
      const z0=max(0,Math.floor((z+min(0,az,bz))/step)+origin)
      const z1=min(N-1,Math.floor((z+max(0,az,bz))/step)+origin)
      const ay=xyz[b+1]-y,by=xyz[c+1]-y
      const dx=127*max(-1,min(1,(ay*bz-az*by)/det)),dz=127*max(-1,min(1,(ax*by-ay*bx)/det))
      const pigment=soil?(paint[4*v]<<16|paint[4*v+1]<<8|paint[4*v+2]):0
      for(let iz=z0;iz<=z1;iz++)for(let ix=x0;ix<=x1;ix++){
        const i=iz*N+ix,m=hash(i),u=px(i,m)-x,w=pz(i,m)-z
        const t=(u*bz-w*bx)/det
        if(t<0||t>1)continue
        const s=(ax*w-az*u)/det
        if(s<0||s+t>1)continue
        const h=.5+y+ay*t+by*s
        if(height[i]>=h)continue
        if(soil&&!color[i])active.push(i)
        height[i]=h;color[i]=soil?pigment:color[i]?0xff000000:0
        slopeX[i]=dx;slopeZ[i]=dz
      }
    }
  }
  let count=0,weight=0
  // Reject road shoulders and overhead platforms before finding the edges.
  next: for(const i of active){
    if(color[i]===0xff000000){color[i]=0;continue}
    const seed=hash(i),x=px(i,seed),y=height[i]-.5,z=pz(i,seed)
    let supported=false
    for(const b of city.space.near(x,z)){
      if(!b.active||(!b.solid&&b.surface!=='road')||b.top<y-.114||b.bottom>y+1.63)continue
      // Cool, low growth close to the real roots. Stay within the
      // broad-phase margin so adjacent cells agree on the colour.
      if(b.feature==='tree'&&abs(b.bottom-y)<.75){
        const distance2=(x-b.x)**2+(z-b.z)**2
        const shade=sat(1-distance2/(1.39+b.radius)**2)
        shelter[i]=max(shelter[i],Math.round(255*shade))
      }
      const pad=b.surface==='road'?1.063:b.feature==='tree'?.16:.053
      if(!b.contains(x,z,pad))continue
      const delta=b.height(x,z)-y
      if(delta>=.009||b.surface==='road'){color[i]=0;continue next}
      if(delta>-.114&&b.contains(x,z))supported=true
    }
    if(!supported){color[i]=0;continue}
    active[count++]=i
    weight+=priority(x,z,y)
  }
  active.length=count
  return {active,height,color,slopeX,slopeZ,shelter,weight}
}
// The small ornamental beds are often at eye level from a bench or stair.
// Give them more individually modelled plants than the open park interiors.
function priority(x:number,z:number,y:number){
  if(z>85&&x>-80)return 1.03
  if(x<-83&&z< -53)return y>.26?1.042:.67
  if(x>88&&z< -76)return y>14?.59:2.51
  return y>.22?4.62:3.29
}

function card(b:Batch,x:number,y:number,z:number,width:number,h:number,a:number,dx:number,dz:number,tile:number,c:number){
  const tx=cos(a),tz=sin(a)
  // Break up long, edge-on strips. The standing blades fill the space
  // between these shorter sprays. The flower and fern shapes stay intact.
  if(tile<6){width*=.68;h*=.84}
  const u=width*.5*tx,v=width*.5*tz,rise=u*dx+v*dz
  const s=(tile%4)*.25+2,t=Math.floor(tile/4)*.25
  const root=y-.023-h*.039
  const slant=tile<6?.326+.157*sin(x*3.81-z*2.169):tile<10?.593:.193
  const cx=x-tz*h*slant,cz=z+tx*h*slant
  const shade=tint(c,tile>=10?.879:.837),lit=tint(c,1.134)
  // A loose torsion across the clump: the bottom conforms to the tangent
  // plane, the upper edge curls gently around a wind-combed centre.
  const twist=.086*h*sin(2.551*x+.517*z+3*a)
  const head=sat(width/h*.24),u1=u*(.951+.049*head)-tz*twist,v1=v*(.951+.049*head)+tx*twist
  const nx=-.137*tz-.277*dx,nz=.137*tx-.277*dz
  const ny=.962
  const i=b.point(x-u,root-rise,z-v,nx,ny,nz,shade,K.reeds,s+.002,t+.248)
  b.point(x+u,root+rise,z+v,nx,ny,nz,shade,K.reeds,s+.248,t+.248)
  b.point(cx+u1,root+h+rise+twist,cz+v1,nx+.17*tx,ny,nz+.17*tz,lit,K.reeds,s+.248,t+.002)
  b.point(cx-u1,root+h-rise-twist,cz-v1,nx-.17*tx,ny,nz-.17*tz,tint(lit,.964),K.reeds,s+.002,t+.002)
  b.pair(i)
}

// A folded, arched lance with a lit central vein, two shoulders and a point.
function leaf(g:Build,p:Pt,a:number,l:number,h:number,w:number,c:number){
  const tx=cos(a),tz=sin(a)
  const [x,y,z]=p
  const mid:Pt=[x+.521*l*tx,y+.849*h,z+.521*l*tz]
  const tip:Pt=[x+l*tx-tz*w*.29,y+h*(.624+.193*cos(2*a)),z+l*tz+tx*w*.29]
  const vein=tint(c,1.172),base=tint(c,.538)
  if(lite){
    const left:Pt=[mid[0]-tz*w,mid[1]-w*.508,mid[2]+tx*w]
    const right:Pt=[mid[0]+tz*w,mid[1]-w*.508,mid[2]-tx*w]
    g.quad(p,right,tip,left,c,K.reeds,undefined,undefined,[base,tint(c,.816),tint(c,1.27),vein])
    return
  }
  for(let j=0;j<2;j++){
    const d=j?w:-w,k=j?1.032:.816
    const q:Pt=[mid[0]-tz*d,mid[1]-w*.508,mid[2]+tx*d]
    const col=tint(c,k)
    g.tri(p,mid,q,col,K.reeds,undefined,undefined,[base,vein,col])
    g.tri(q,mid,tip,col,K.reeds,undefined,undefined,[col,vein,tint(c,1.27)])
  }
}
function rosette(g:Build,p:Pt,r:number,c:number,rng:RNG){
  const a0=TAU*rng()
  for(let j=0;j<7;j++){
    const a=a0+2.39996*j,k=j/6,l=r*(.96-.483*k)*(.85+.348*rng())
    leaf(g,p,a,l,r*(.42+.901*k),l*.153,tint(c,.784+.421*k))
  }
}
function tussock(g:Build,p:Pt,r:number,c:number,rng:RNG){
  const offset=rng()*TAU
  for(let j=0;j<6;j++){
    const a=offset+j*2.39996,u=cos(a),v=sin(a),w=r*(.024+.024*rng())
    const h=r*(.598+.51*rng()),l=r*(.213+rng()*.594)
    const pos=(k:number,y:number,s:number):Pt=>[p[0]+k*l*u-s*w*v,p[1]+h*y,p[2]+k*l*v+s*w*u]
    const base=tint(c,.583),mid=tint(c,.943+.162*rng()),tip=tint(c,1.299)
    if(lite){
      g.tri(pos(.04,0,1),pos(.04,0,-1),pos(1,.848+.357*rng(),.31*sin(3*a)),mid,K.reeds,undefined,undefined,[base,mid,tip])
      continue
    }
    const left=pos(.421,.82,.758),right=pos(.421,.781,-.792)
    g.quad(pos(.04,0,1),pos(.04,0,-1),right,left,mid,K.reeds,undefined,undefined,[base,base,mid,mid])
    g.tri(left,right,pos(1,.848+.357*rng(),.31*sin(3*a)),tip,K.reeds,undefined,undefined,[mid,tint(mid,.885),tip])
  }
}
function fern(g:Build,p:Pt,r:number,c:number,rng:RNG){
  const a0=rng()*TAU
  for(let j=0;j<3;j++){
    const a=a0+j*2.383,dx=cos(a),dz=sin(a),l=r*(.736+.32*rng()),h=r*(.516+.424*rng())
    const node=(t:number,w:number,up=0):Pt=>[p[0]+dx*t*l-dz*w,p[1]+h*(1.74*t-1.118*t*t)+up,p[2]+dz*t*l+dx*w]
    const stalk=tint(c,1.193)
    for(let i=0;i<7;i++){
      const t=i/7,v=(i+1)/7
      g.quad(node(t,-.007),node(t,.007),node(v,.007),node(v,-.007),stalk,K.reeds)
      if(i===0)continue
      for(const side of [-1,1]){
        const s=t+(side===1?.028:0)
        const w=side*r*(.092+.153*sin(PI*t))
        const center=node(s,0),outer=node(s+.211,w,-r*.064)
        const hue=tint(c,.782+.389*s+.115*rng())
        if(lite){
          g.tri(center,outer,node(s+.137,w*.452,r*.051),hue,K.reeds,undefined,undefined,
            [tint(hue,.798),tint(hue,1.338),tint(hue,1.139)])
          continue
        }
        g.quad(center,node(s+.064,w*.599,r*.047),outer,node(s+.137,w*.452,r*.051),
          hue,K.reeds,undefined,undefined,[tint(hue,.798),hue,tint(hue,1.338),tint(hue,1.139)])
      }
    }
  }
}

function blossom(g:Build,p:Pt,r:number,c:number,flower:number,rng:RNG){
  const phase=TAU*rng(),tx=cos(phase),tz=sin(phase)
  const x=p[0]+tx*r*.144,y=p[1]+r,z=p[2]+tz*r*.144
  const mid:Pt=[x,y,z],center:Pt=[x,y+r*.059,z]
  g.rod(p,mid,.008,c,K.reeds,3)
  for(const side of [-1,1]){
    const k=side===1?.423:.274
    leaf(g,[mix(p[0],x,k),p[1]+k*r,mix(p[2],z,k)],phase+side*1.48,r*.325,r*.233,r*.049,c)
  }
  const petal=tint(flower,.755)
  for(let j=0;j<7;j++){
    const angle=phase+j*TAU/7,lean=.102+.167*sin(j*3.43)
    const at=(d:number,l:number,h:number):Pt=>[x+cos(angle+d)*l*r,y+(h+lean*l)*r,z+sin(angle+d)*l*r]
    const tip=at(0,.201+.023*sin(j*4.37),.071)
    g.quad(mid,at(-.468,.153,.028),tip,at(.462,.139,.04),flower,K.reeds,undefined,undefined,
      [petal,tint(flower,1.038),blend(flower,0xfff4d0,.276),tint(flower,.916)])
    g.tri(center,at(0,.064,.019),at(TAU/7,.064,.019),j%2?0xffbd46:0xf29531,K.reeds)
  }
}
function plume(g:Build,p:Pt,r:number,c:number,rng:RNG){
  const phase=rng()*TAU
  for(let j=0;j<2;j++){
    const a=phase+j*1.37,h=r*(.846+.34*rng()),x=cos(a),z=sin(a)
    const tip:Pt=[p[0]+x*r*.29,p[1]+h,p[2]+z*r*.29]
    g.rod(p,tip,.009,tint(c,1.276),K.reeds,3)
    for(let i=0;i<8;i++){
      const a=i*2.4-.149*j,l=r*(.127-.006*i)
      const t=.833+.0238*i,u=cos(a),v=sin(a)
      const at=(d:number,w:number,up:number):Pt=>[mix(p[0],tip[0],t)+l*(u*d-v*w+up*x*.28),
        p[1]+h*t+l*up,mix(p[2],tip[2],t)+l*(v*d+u*w+up*z*.28)]
      g.quad(at(0,0,0),at(.292,.137,.544),at(.399,0,1.152),at(.131,-.191,.69),
        0xe8db99,K.reeds,undefined,undefined,[0xb9904c,0xdebc72,0xffefc2,0xead69d])
    }
  }
}
function pebble(g:Build,p:Pt,r:number,c:number,rng:RNG){
  const q:Pt[]=[],n=6
  const tip:Pt=[p[0]-.036*r,p[1]+.59*r,p[2]+.039*r]
  const a0=rng()*TAU
  for(let i=0;i<n;i++){
    const a=a0+i*TAU/n,w=r*(.55+.282*rng())
    q.push([p[0]+w*cos(a),p[1]+r*(.081+.328*rng()),p[2]+w*sin(a)*.742])
  }
  const below:Pt=[p[0],p[1]-r*.696,p[2]]
  for(let i=0;i<n;i++){
    const a=q[i],b=q[(i+1)%n]
    g.tri(a,tip,b,c,K.pebble,undefined,undefined,[c,tint(c,1.176),tint(c,.926)])
    g.tri(a,b,below,tint(c,.814),K.pebble)
  }
}

const flowers=[0xff9184,0xfff7de,0xffbc42,0xcbb5ff]
const cost=[18,28,114,35,44,12]
const emitted=lite?[6,14,78,31,44,12]:cost
export function meadow(city:City){
  const {active,height,color,slopeX,slopeZ,shelter,weight}=sampleGround(city)
  const near=city.g.detail(3),detail=city.g.detail(2)
  const stats={sites:active.length,cards:0,plants:0,triangles:0}
  const maxCards=198000,limit=330000
  // Keep the original distribution budget independent of mesh detail so
  // thinning a clump does not advance the local random stream differently.
  let budget=0
  const chance=(limit-min(maxCards,4*active.length)*.96-11500)/max(1,weight*36.1)
  const density=min(1,maxCards/max(1,4*active.length))
  const rng=random(725991)
  const counts=[0,0,0,0,0,0]
  // Shuffle once so a triangle budget cut cannot favor one end of the map.
  for(let i=active.length-1;i>0;i--){
    const j=Math.floor(rng()*(i+1)),t=active[j]
    active[j]=active[i];active[i]=t
  }
  for(let j=0;j<active.length;j++){
    const i=active[j],h=height[i],m=hash(i)
    const x=px(i,m),z=pz(i,m),y=h-.5
    const dx=slopeX[i]/127,dz=slopeZ[i]/127
    const west=x< -83&&z< -53,bamboo=z>85&&x> -80
    const damp=bamboo||(x>88&&z< -75)
    const wild=west||damp
    const plot=priority(x,z,y)
    const bed=!wild&&y>.252
    const left=!color[i-1]||abs(height[i-1]-h)>.41,right=!color[i+1]||abs(height[i+1]-h)>.41
    const north=!color[i-N]||abs(height[i-N]-h)>.41,south=!color[i+N]||abs(height[i+N]-h)>.41
    const edgeX=left||right,edgeZ=north||south
    const edge=edgeX||edgeZ
    const subtle=.53*sin(x*.474+z*.297)+.289*sin(z*1.148-x*.401)+.181*cos(x*2.96+z*1.89)
    const growth=.47*sin(x*.158-z*.351)+.38*cos(x*.751+z*.169)+.15*sin(z*3.123-x*1.36)
    const petals=Math.floor(4*sat(.479+.267*cos(x*.398+z*.599)+.199*sin(z*.31-x*.39)))
    const t=sat(.52+subtle*.303+(rng()-.5)*.531)
    const base=damp?blend(0x206752,0x92c777,t):west?blend(0x598948,0xc9df66,t):blend(0x42804f,0xb6d764,t)
    const shade=shelter[i]/255
    const c=blend(blend(base,color[i],damp?.251:.393),0x235c50,shade*.59)
    // Use the terrain sample and its slope, never a camera-centred grid.
    // Hash a separate variation so the existing flower placements stay put.
    const seed=hash(i^0x8ac493)
    const insetX=(Number(left)-Number(right))*.21
    const insetZ=(Number(north)-Number(south))*.21
    const spread=(edge?.38:1)*(.93+(seed&255)*.00056)
    const bladeHeight=(.79+((seed>>>8)&255)*.00147+.14*growth)*(1-.32*shade)*(edge?.75:1)
    if(!(left&&right||north&&south))city.studio.lawn?.plant(
      x+insetX,y+dx*insetX+dz*insetZ,z+insetZ,dx,dz,(seed>>>16)*(TAU/65536),spread,bladeHeight,
      tint(blend(c,color[i],.52),1.01))
    const plantSize=(edge?.84:1)*(bed?1.31:wild?1:.87)*(1-.267*shade)
    const r=plantSize*(.828+.324*rng()+.227*growth)
    const a=edgeX&&!edgeZ?(left?-1:1)*PI/2+.51*(rng()-.5):
      edgeZ&&!edgeX?(north?0:PI)+.591*(rng()-.5):rng()*TAU
    const width=(edgeX&&edgeZ?.452:edge?.768:1.166)*(.762+rng()*.422)
    const size=r*(.284+.203*rng())
    if(budget+4<=limit&&rng()<density*(.982+.142*growth)){
      const batches=near.geo.get(x,z,3)
      const k=shade>.42?7+m%3:bed?6:subtle>.46?4:Math.floor(4*rng())
      if(!compact||edge||bed||m%3!==0){
        card(batches,x,y,z,width,size,a,dx,dz,k,c)
        stats.cards++;stats.triangles+=2
      }
      const seed=rng()
      const unique=seed<(bed?.348:wild?.088:.149)*(.88+.457*subtle)*(1-.67*shade)
      const tile=unique?growth>.389&&wild?(seed<.033?10:11):12+petals:
        seed<.222?6:seed<.318&&damp?7+Math.floor(3*rng()):Math.floor(6*rng())
      const roll=edge?.41:1.06
      const length=size*(tile>=10?tile<12?1.819:1.187:.845+.413*rng())
      let ox=0,oz=0
      const second=!lite||tile>=10||bed||!compact&&m%4===0
      if(second&&!edge){
        const tx=sin(a)*.151,tz=-cos(a)*.151
        const support=city.space.ground(x+tx,z+tz,y+.317,undefined,false)
        if(abs(support.height-y-tx*dx-tz*dz)<.108){ox=tx;oz=tz}
      }
      const w=width*(.777+.271*rng()),turn=a+roll+.699*rng()
      if(second){
        card(batches,x+ox,y+ox*dx+oz*dz,z+oz,w,length,turn,dx,dz,tile,tile>=10?0xffffff:tint(c,1.072))
        stats.cards++;stats.triangles+=2
      }
      budget+=4
    }
    // Separate blades soften the edge of a clump on a path or planter rim.
    if(edge&&(!wild||m%7===0)&&budget+3<=limit){
      const blades=lite?1:3
      for(let k=0;k<blades;k++){
        const dir=a+2.39*k+sin(i*.28),u=cos(dir),v=sin(dir)
        const ox=u*.134,oz=v*.134,bottom=y+ox*dx+oz*dz-.041
        const l=size*(.42+.267*cos(i*11.61+k*5.64))
        const w=l*.111
        near.tri([x+ox-v*w,bottom,z+oz+u*w],[x+ox+v*w,bottom,z+oz-u*w],
          [x+ox+l*u*.42,bottom+l,z+oz+l*v*.42],c,K.reeds,undefined,undefined,[tint(c,.782),c,tint(c,1.24)])
      }
      stats.triangles+=blades;budget+=3
    }
    if(rng()>chance*plot*(1+.29*growth))continue
    const pick=rng()
    const kind=pick<.303?0:pick<.53?1:pick<(damp?.647:.57)+.143*shade?2:pick<(wild?.792:.919)?3:pick<.919?4:5
    if(budget+cost[kind]>limit)continue
    const p:Pt=[x,y-.016,z],s=r*(.306+rng()*.209)
    switch(kind){
      case 0:tussock(near,p,s,c,rng);break
      case 1:rosette(detail,p,s,tint(c,.878),rng);break
      case 2:fern(detail,p,s*1.29,blend(c,0x2c7e57,.442),rng);break
      case 3:blossom(detail,p,s*1.048,c,flowers[petals],rng);break
      case 4:plume(detail,p,s*1.425,c,rng);break
      case 5:pebble(near,p,s*.391,blend(0x686b60,0xb7b4a4,rng()),rng);break
    }
    counts[kind]++;stats.plants++;stats.triangles+=emitted[kind];budget+=cost[kind]
  }
  return {...stats,counts}
}
