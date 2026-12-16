import * as T from 'three'
import { Build,K } from './geometry'
import type { TreeKind } from './flora'
import { PI,TAU,abs,blend,clamp,cos,hypot,max,min,mix,random,sin,tint,type Pt,type XZ } from './math'

// Sixteen original twig silhouettes. UVs point from the bottom of the
// square (the cut end of a twig) to its crown, except the weeping sprays.
const enum Tile {
  Pine,Tuft,Green,Shoot,
  Bloom,Peach,Maple,Scarlet,
  Gold,Fan,Willow,Lance,
  Cascade,Rain,Blossom,Needles
}
type Ink=CanvasRenderingContext2D
type Rng=()=>number
const shade=(v:number,red=1,blue=1)=>'rgb('+Math.round(v*red)+','+Math.round(v)+','+Math.round(v*blue)+')'
function twig(ctx:Ink,x:number,y:number,u:number,v:number,w:number,color:string){
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v)
  ctx.lineWidth=w;ctx.strokeStyle=color;ctx.stroke()
}
function blade(ctx:Ink,x:number,y:number,a:number,len:number,w:number,light:number){
  ctx.save();ctx.translate(x,y);ctx.rotate(a)
  const sheath=ctx.createLinearGradient(0,0,0,-len)
  sheath.addColorStop(0,shade(light*.78,.87,1.04))
  sheath.addColorStop(.56,shade(light,1,.94))
  sheath.addColorStop(1,shade(light*1.11,1.066,.82))
  ctx.fillStyle=sheath
  ctx.beginPath();ctx.moveTo(0,0)
  ctx.bezierCurveTo(-w*.7,-len*.11,-w*1.39,-len*.51,0,-len)
  ctx.bezierCurveTo(w*.83,-len*.69,w,-len*.29,0,0);ctx.fill()
  ctx.fillStyle=shade(light*.83,.962,1.04)
  ctx.beginPath();ctx.moveTo(0,0)
  ctx.bezierCurveTo(-w*.7,-len*.11,-w*1.39,-len*.51,0,-len)
  ctx.quadraticCurveTo(-w*.24,-len*.6,0,0);ctx.fill()
  if(w>4){
    twig(ctx,0,-1,-w*.085,-len*.79,.9,shade(light*1.09,1.09,.84))
    if(w>7)for(const t of [.28,.49]){
      twig(ctx,-w*.07,-len*t,w*.54,-len*(t+.169),.58,shade(light*1.021,1.09,.83))
      twig(ctx,-w*.07,-len*t,-w*.69,-len*(t+.19),.51,shade(light*.92,1.08,.83))
    }
  }
  ctx.restore()
}
function flower(ctx:Ink,x:number,y:number,a:number,r:number,light:number){
  ctx.save();ctx.translate(x,y);ctx.rotate(a)
  const corolla=ctx.createRadialGradient(0,0,.02*r,0,0,r)
  corolla.addColorStop(0,shade(light*.72,1.39,.97))
  corolla.addColorStop(.583,shade(light,1.173,.99))
  corolla.addColorStop(1,shade(light*1.056,1.115,1.066))
  for(let i=0;i<5;i++){
    ctx.rotate(TAU/5)
    ctx.fillStyle=i===1?shade(light*.918,1.138,1.05):corolla
    ctx.beginPath();ctx.moveTo(0,0)
    ctx.bezierCurveTo(-.79*r,-.586*r,-.442*r,-1.171*r,-.098*r,-.968*r)
    ctx.lineTo(0,-.846*r);ctx.lineTo(.093*r,-.965*r)
    ctx.bezierCurveTo(.447*r,-1.16*r,.788*r,-.54*r,0,0)
    ctx.fill()
    ctx.fillStyle=shade(.766*light,1.36,1.03)
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-r*.14,-r*.49);ctx.lineTo(.11*r,-.41*r);ctx.fill()
    if(r>18)for(let j=-1;j<=1;j++)twig(ctx,0,-r*.31,r*.203*j,-r*(.712-.121*abs(j)),r*.011,shade(light*.93,1.1,1.07))
  }
  ctx.fillStyle='#ffbb68';ctx.beginPath();ctx.arc(0,0,r*.156,0,TAU);ctx.fill()
  if(r>11)for(let j=0;j<8;j++){
    ctx.rotate(TAU/8)
    twig(ctx,0,0,0,-.232*r,r*.022,'#ffd693')
    ctx.fillStyle='#fff6bf';ctx.beginPath();ctx.arc(0,-.232*r,r*.054,0,TAU);ctx.fill()
  }
  ctx.restore()
}
function fan(ctx:Ink,x:number,y:number,a:number,r:number,light:number,maple:boolean){
  ctx.save();ctx.translate(x,y);ctx.rotate(a)
  const p=(t:number,d:number)=>ctx.lineTo(r*d*sin(t),-r*d*cos(t))
  ctx.fillStyle=shade(light,1.05,.93)
  ctx.beginPath();ctx.moveTo(0,0)
  if(maple){
    for(let j=-2;j<=2;j++){
      const t=j*.59,k=1.15-.18*abs(j)
      p(t-.33,.256);p(t-.22,k*.69);p(t-.107,k*.58)
      p(t,k);p(t+.13,k*.53);p(t+.238,k*.77);p(t+.27,.27)
    }
  }else{
    for(let j=-8;j<=8;j++)p(j*.136,j===0?.61:.91+.096*cos(j*2.514))
  }
  ctx.lineTo(0,0);ctx.fill()
  for(let j=-2;j<=2;j++){
    const t=j*(maple?.59:.39),k=r*(maple?.86-.141*abs(j):.818)
    twig(ctx,0,0,k*sin(t),-k*cos(t),.92,shade(light*1.071,1.14,.84))
  }
  ctx.restore()
}
function tuft(ctx:Ink,x:number,y:number,a:number,r:number,light:number,dense:boolean,rng:Rng){
  ctx.save();ctx.translate(x,y);ctx.rotate(a)
  const n=dense?19:11
  for(let i=0;i<n;i++){
    const t=(i+rng()*.83)/n*2.55-1.275,l=r*(.67+.41*rng())*(1-.16*abs(t))
    ctx.fillStyle=shade(light*(.85+.26*rng()),1.04,.95)
    const w=r*(dense?.064:.036)
    ctx.beginPath();ctx.moveTo(-w,0)
    ctx.quadraticCurveTo(.41*l*sin(t)-w,-.58*l*cos(t),l*sin(t),-l*cos(t))
    ctx.lineTo(w,.017*r);ctx.fill()
  }
  ctx.restore()
}
function paintSpray(ctx:Ink,tile:number,rng:Rng){
  if(tile===Tile.Blossom){flower(ctx,128,128,.21,116,246);return}
  if(tile===Tile.Cascade||tile===Tile.Rain){
    const n=tile===Tile.Cascade?4:2
    for(let i=0;i<n;i++){
      const u=52+(i+.36)*156/n,top=rng()*13,height=188+rng()*47,phase=rng()*TAU
      const curve=(t:number)=>u+17*sin(phase+t*3.16)+t*11
      for(let j=0;j<15;j++){
        const t=j/15,x=curve(t),y=top+t*height
        twig(ctx,x,y,curve((j+1)/15),y+height/15,2.33-t,'#978b63')
        const s=j%2===0?1:-1
        blade(ctx,x,y,PI+s*(.45+rng()*.67),(31+22*rng())*(1-t*.34),5.7+4.69*rng(),177+65*rng())
      }
    }
    return
  }
  const pine=tile===Tile.Pine||tile===Tile.Tuft||tile===Tile.Needles
  const peach=tile===Tile.Bloom||tile===Tile.Peach
  const maple=tile===Tile.Maple||tile===Tile.Scarlet
  const gold=tile===Tile.Gold||tile===Tile.Fan
  const willow=tile===Tile.Willow||tile===Tile.Lance
  const dense=tile%2===0
  const n=tile===Tile.Needles?4:dense?10:6
  const stemColor=peach?'#70434e':'#86795b'
  const phase=rng()*TAU,bend=rng()-.5
  const stalk=(t:number)=>128+21*t*sin(phase+4.85*t)+19*t*bend
  for(let i=0;i<14;i++){
    const u=i/14,v=(i+1)/14
    twig(ctx,stalk(u),247-204*u,stalk(v),247-204*v,4.35-3.3*u,stemColor)
  }
  for(let j=0;j<=n;j++){
    const sign=j%2===0?1:-1
    const t0=.075+.739*(j+.49*rng())/n,bx=stalk(t0),by=247-204*t0
    const reach=(.84+.23*rng())*(1-.48*t0**2)
    const ex=j===n?stalk(1):clamp(bx+sign*93*reach,28,228)
    const ey=j===n?36:max(32,by-35-39*rng())
    const lean=Math.atan2(ex-bx,by-ey)
    const m=j===n?3:dense?6:5
    const rise=(rng()-.4)*19,bow=(rng()-.5)*19
    const xAt=(t:number)=>mix(bx,ex,t)+sin(t*PI)*bow
    const yAt=(t:number)=>mix(by,ey,t)+sin(t*PI)*rise
    for(let i=0;i<m;i++){
      const t=i/m,u=(i+1)/m
      twig(ctx,xAt(t),yAt(t),xAt(u),yAt(u),2.55-t*1.5,stemColor)
    }
    for(let i=1;i<=m;i++){
      const t=i/m,x=xAt(t),y=yAt(t)
      const light=146+42*t+24*t0+38*rng()+7*sin(3.77*j)
      if(pine){
        const ang=lean*.49+rng()*.86-.39
        tuft(ctx,x,y,ang,(17+rng()*15)*(dense?1.13:.95),light,tile!==Tile.Needles,rng)
        if(dense&&i%2===0)tuft(ctx,x-8*sign,y+5,ang-.7*sign,18,light*.881,true,rng)
      }else for(const side of [-1,1]){
        const ang=lean+side*(.51+rng()*.83)*(i===m?.55:1)
        const len=16+14*rng(),v=light*(side===1?.939:1.024)
        const x1=x+sin(ang)*5,y1=y-cos(ang)*5
        twig(ctx,x,y,x1,y1,1.42,stemColor)
        if(maple||gold)fan(ctx,x1,y1,ang,len*(maple?.82:.708),v,maple)
        else if(peach){
          const xx=x+sin(ang)*len*.42,yy=y-cos(ang)*len*.42
          twig(ctx,x,y,xx,yy,1.41,stemColor)
          if((j+i)%5===1&&side<0)blade(ctx,x,y,ang-.66,len*.92,len*.22,v*.7)
          flower(ctx,xx,yy,ang,6.2+rng()*8.6,v)
          if(rng()<.24)flower(ctx,xx+12*cos(ang),yy-11*sin(ang),ang+.83,5+rng()*5,v*1.1)
        }else blade(ctx,x1,y1,ang,len*(willow?1.31:1.02),len*(willow?.142:.322),v)
      }
    }
  }
}
export function arborAtlas(){
  const c=document.createElement('canvas')
  // Keep the sixteen UV cells unchanged. Supersample the original paths so
  // pinnae, stamens and the paired maple lobes survive a close camera.
  c.width=c.height=2048
  const ctx=c.getContext('2d',{alpha:true})!
  ctx.scale(2,2)
  ctx.lineCap='round'
  for(let i=0;i<16;i++){
    ctx.save();ctx.translate((i%4)*256,Math.floor(i/4)*256)
    ctx.beginPath();ctx.rect(2,2,252,252);ctx.clip()
    ctx.translate(128,128);ctx.scale(.93,.93);ctx.translate(-128,-128)
    paintSpray(ctx,i,random(81727*i+1661))
    ctx.restore()
  }
  const texture=new T.CanvasTexture(c)
  texture.flipY=false
  texture.anisotropy=4
  return texture
}

// Foliage uses the common scene shader and the regular spatial batching.
// The two paint ids share the same cutout but differ slightly in wind response.
const leaf=42,tender=43
function tileUV(id:number,base=1,tip=0):XZ[]{
  const x=(id%4)*.25,y=Math.floor(id/4)*.25
  return [[x,y+.25*base],[x+.25,y+.25*base],[x+.25,y+.25*tip],[x,y+.25*tip]]
}
const sprays=Array.from({length:16},(_,i)=>tileUV(i))
type Species={
  bark:number,deep:number,mid:number,lit:number,glow:number,tiles:[Tile,Tile],
  radius:number,height:number,span:number,first:number,top:number
}
const botany:Record<TreeKind,Species>={
  pine:{bark:0x795044,deep:0x205c53,mid:0x368269,lit:0x62a775,glow:0x9ccb7a,
    tiles:[Tile.Pine,Tile.Tuft],radius:.204,height:.074,span:.276,first:.428,top:.904},
  peach:{bark:0x7b5147,deep:0xbd6280,mid:0xf78ea7,lit:0xffbfce,glow:0xffe6df,
    tiles:[Tile.Bloom,Tile.Peach],radius:.204,height:.146,span:.242,first:.464,top:.848},
  green:{bark:0x70523c,deep:0x295949,mid:0x488b56,lit:0x83bd51,glow:0xc2d965,
    tiles:[Tile.Green,Tile.Shoot],radius:.226,height:.153,span:.217,first:.483,top:.824},
  gold:{bark:0x785038,deep:0xaf5a25,mid:0xed9f2b,lit:0xffd143,glow:0xffe991,
    tiles:[Tile.Gold,Tile.Fan],radius:.204,height:.148,span:.215,first:.464,top:.848},
  maple:{bark:0x684040,deep:0x952744,mid:0xd83e40,lit:0xff653e,glow:0xffab61,
    tiles:[Tile.Maple,Tile.Scarlet],radius:.213,height:.136,span:.234,first:.448,top:.821},
  willow:{bark:0x65523c,deep:0x266450,mid:0x4e9358,lit:0x81b857,glow:0xc4dc7a,
    tiles:[Tile.Willow,Tile.Lance],radius:.226,height:.14,span:.23,first:.541,top:.835}
}
const point=(a:Pt,b:Pt,t:number):Pt=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]
const shift=(p:Pt,x:number,y:number,z:number):Pt=>[p[0]+x,p[1]+y,p[2]+z]
const radial=(p:Pt,a:number,r:number,y:number):Pt=>shift(p,cos(a)*r,y,sin(a)*r)
function unit(x:number,y:number,z:number):Pt{
  const d=hypot(x,y,z)||1
  return [x/d,y/d,z/d]
}
function pigment(s:Species,t:number){
  return t<.49?blend(s.deep,s.mid,clamp(t/.49,0,1)):
    t<.84?blend(s.mid,s.lit,(t-.49)/.35):blend(s.lit,s.glow,min(1,(t-.84)*4.6))
}

// Trees sharing an exposed slope grow out of the same wind, but the
// individual leader, width and amount of dieback are not identical.
function habit(f:Build,kind:TreeKind){
  const rng=random(Math.round(1893*f.x-5801*f.z+777*f.y))
  const pine=kind==='pine',fan=kind==='peach'||kind==='maple'
  const exposed=pine&&(f.y>3||f.x< -122)
  const spread=rng()-.5,season=rng()-.5
  const wind=f.yaw+.53+.82*sin(f.x*.032+f.z*.074)+(rng()-.5)*(exposed?.79:2.23)
  const drift=(exposed?.075:pine?.049:fan?.041:.028)*(.54+.74*rng())
  return {wind,drift,exposed,phase:rng()*TAU,
    width:1+spread*(fan?.302:.243),height:1-.208*spread,
    tone:season*(fan?.221:.163),split:.65+.53*rng()}
}
type Habit=ReturnType<typeof habit>

// Flutes follow the spine from each spreading root into the first forks.
// Bark normals include the slope of the root flare and the tilt of the axis.
function trunk(f:Build,h:number,r:number,kind:TreeKind,rng:Rng,form:Habit){
  const s=f.detail(1),d=f.detail(2),pine=kind==='pine',bark=botany[kind].bark
  const bend=(pine?.151:kind==='willow'?.123:kind==='gold'?.065:.093)*h*(rng()<.5?-1:1),lean=h*(rng()-.5)*.13
  const levels=[-.148/h,.016,.043,.091,.157,.237,.329,.431,.517,.617,.716,.79,botany[kind].top]
  const widths=[1.42,1.29,1.163,1.067,.986,.908,.815,.703,.574,.438,.294,.166,.043]
  const turns=[0,0,.014,.031,.099,.224,.426,.631,.496,.108,-.063,-.13,.01]
  const axes=levels.map((t,j):Pt=>{
    const trunk:Pt=[lean*t+turns[j]*bend,t*h,bend*.59*sin(6.3*t)*t]
    const crown=max(0,t-.317)/.59
    return radial(trunk,form.wind+.31*sin(8.1*t+form.phase),h*form.drift*crown*crown,0)
  })
  const locate=(y:number)=>{
    let i=1
    while(i<levels.length-1&&y>levels[i])i++
    const t=clamp((y-levels[i-1])/(levels[i]-levels[i-1]),0,1)
    return {center:point(axes[i-1],axes[i],t),radius:mix(widths[i-1],widths[i],t)*r}
  }
  const N=12,offset=rng()*TAU,phase=TAU*rng()
  const ring:Pt[][]=[],norms:Pt[][]=[],stain:number[][]=[]
  const grooves=Array.from({length:N},(_,j)=>.93+.098*rng()+.057*sin(j*2.31))
  const roots=Array.from({length:6},()=>.69+.51*rng())
  const rays=Array.from({length:N},(_,j)=>offset+j*TAU/N+.14*(rng()-.5))
  const spread=[1.14,.92,.531,.229,.097,.031]
  const radiusAt=(i:number,j:number)=>{
    const flare=j%2===0?roots[j/2]*(spread[i]??0):0
    return r*(widths[i]*grooves[j]+flare)*(.99+.033*sin(.74*i+.96*j))
  }
  const lip=(p:Pt,q:Pt,normal:Pt)=>{
    const fold=point(p,q,.11)
    return shift(fold,normal[0]*r*.021,normal[1]*r*.021,normal[2]*r*.021)
  }
  for(let row=0;row<axes.length;row++){
    const v:Pt[]=[],n:Pt[]=[],colors:number[]=[]
    const lo=max(0,row-1),hi=min(axes.length-1,row+1)
    const a0=axes[lo],a1=axes[hi]
    const dx=a1[0]-a0[0],dz=a1[2]-a0[2],dy=a1[1]-a0[1]
    for(let j=0;j<N;j++){
      const a=rays[j]+.136*sin(row*.73+phase+j*.25)+.087*row
      const width=radiusAt(row,j)
      const u=cos(a),w=sin(a),bump=(dx*u+dz*w)/dy
      const slope=(radiusAt(lo,j)-radiusAt(hi,j))/dy
      v.push(shift(axes[row],u*width,-bump*width,w*width))
      n.push(unit(u,slope-bump,w))
      const lit=.934+.087*sin(j*2.39+row*.24)+.058*cos(row*.92+phase)
      const rain=clamp((.249-levels[row])*3.41+.14*cos(a*2.0+phase+levels[row]*6),0,.78)
      colors.push(blend(tint(bark,lit),j%2===0?0x74733c:0x3d5231,rain))
    }
    ring.push(v);norms.push(n);stain.push(colors)
    if(!row)continue
    const prev=ring[row-1],n0=norms[row-1],c0=stain[row-1]
    for(let j=0;j<N;j++){
      const k=(j+1)%N,u0=j*TAU*r/N,u1=(j+1)*TAU*r/N,y0=levels[row-1]*h,y1=levels[row]*h
      f.quad(prev[j],v[j],v[k],prev[k],bark,K.bark,[[u0,y0],[u0,y1],[u1,y1],[u1,y0]],
        [n0[j],n[j],n[k],n0[k]],[c0[j],colors[j],colors[k],c0[k]])
      if(row>8)continue
      const w=.173+.108*rng(),u=lip(prev[j],prev[k],n0[j]),b=lip(v[j],v[k],n[j])
      const u2=mix(u0,u1,.11),u3=mix(u0,u1,w)
      d.quad(prev[j],v[j],b,u,tint(colors[j],.865),K.bark,[[u0,y0],[u0,y1],[u2,y1],[u2,y0]],[n0[j],n[j],n[j],n0[j]])
      d.quad(u,b,point(v[j],v[k],w),point(prev[j],prev[k],w),tint(colors[j],1.08),K.bark,
        [[u2,y0],[u2,y1],[u3,y1],[u3,y0]],[n0[j],n[j],n[k],n0[k]],[tint(c0[j],1.073),tint(colors[j],1.114),colors[j],c0[j]])
      // Short peeling flakes, on the actual two triangles of the bark.
      // Their size varies independently of the spiral flutes.
      const fleck=sin(j*4.327+phase+row*1.073)
      if(row>1&&row<7&&fleck>.53){
        const near=f.detail(3)
        const at=(t:number,q:number,lift:number):Pt=>{
          const p=q<t?point(point(prev[j],v[j],(t-q)/(1-q)),v[k],q):
            point(point(prev[j],prev[k],(q-t)/(1-t)),v[k],t)
          const dir=point(n[j],n[k],q)
          return shift(p,r*lift*dir[0],r*lift*dir[1],r*lift*dir[2])
        }
        const top=.66+.196*sin(3*j+form.phase)
        const start=at(.09,.46,.009),tip=at(top,.74,.016)
        const ridge=at(top*.58,.63,.049)
        const stain=blend(colors[j],row<4?0x91a960:0xc99269,.41)
        const left=at(top*.47,.33,.012),right=at(top*.69,.87,.008)
        near.quad(start,left,tip,ridge,stain,K.bark)
        near.quad(start,ridge,tip,right,tint(stain,.68),K.bark)
      }
    }
  }
  const cap=ring[ring.length-1]
  for(let j=0;j<N;j++)f.tri(cap[j],axes[axes.length-1],cap[(j+1)%N],bark,K.bark)
  for(let j=0;j<6;j++){
    const a=rays[j*2]+.19,reach=(2.54+1.36*rng())*r
    const root=radial(axes[3],a,.31*r,-.014*h)
    const knee=radial(axes[2],a,.89*r,.031*h)
    const elbow=radial(axes[1],a+.48*(rng()-.5),1.847*r,-.0073*h)
    const tip:Pt=[reach*cos(a),-.018*h,reach*sin(a)]
    const color=blend(tint(bark,.91),0x65703c,.31+.19*sin(a+phase))
    const fork=limb(s,root,knee,elbow,tip,r*.452*roots[j],a,color,4,5)
    const toe=radial(fork(.82),a+(j%2?1.21:-1.438),r*.931,-.014*h)
    d.tube(fork(.594),toe,r*.164,r*.023,tint(color,.93),4,K.bark,false)
    // Small wood-sorrel rosettes emerge in the shade between buttresses.
    // Anchor high enough on the visible root to work on sloping banks.
    if(j%2===1||kind==='peach'){
      const near=f.detail(3),foot=fork(.713)
      for(let i=0;i<5;i++){
        const heading=a+2.39996*i,k=r*(.39+.119*cos(i+a))
        const base=radial(foot,heading,r*.06,r*.028)
        const center=radial(base,heading,k*.58,k*.66)
        const point=radial(base,heading,k,k*.693)
        const n=unit(.33*cos(heading),1,.33*sin(heading))
        for(const side of [-1,1]){
          const p=radial(center,heading+side*PI/2,k*.23,-k*.14)
          near.tri(base,p,point,0x768b48,K.leaves,undefined,[n,n,n],
            [0x354e35,side<0?0x628348:0x88a554,0xabc75e])
        }
      }
    }
  }
  // A pruned twig leaves a low callused knot with a darker exposed centre.
  for(let j=0;j<2;j++){
    const p=locate(.186+.104*j+.048*rng()),a=phase+j*2.68
    const w=p.radius*(.241+.122*rng())
    const scar=radial(p.center,a,p.radius*1.104,.37*w)
    const end=radial(scar,a,.039*w,.012*w)
    const base=radial(p.center,a,.658*p.radius,-.41*w)
    d.tube(base,scar,w*1.26,w,tint(bark,.80),7,K.bark,false)
    d.tube(scar,end,w,w*.71,tint(bark,1.24),7,K.bark,false)
    d.tube(end,radial(end,a,.021*w,.006*w),w*.71,w*.63,tint(bark,.69),7,K.bark,true)
  }
  return locate
}

// Oriented rings parallel to a curved branch. A short swollen collar at
// each fork blends the broad parent wood into a slender, rising shoot.
function limb(f:Build,p:Pt,q:Pt,s:Pt,e:Pt,width:number,a:number,col:number,steps=5,sides=5){
  const pos=(u:number):Pt=>{
    const v=1-u,j=v*v*v,k=3*u*v*v,l=3*u*u*v,m=u*u*u
    return [p[0]*j+q[0]*k+s[0]*l+e[0]*m,p[1]*j+q[1]*k+s[1]*l+e[1]*m,p[2]*j+q[2]*k+s[2]*l+e[2]*m]
  }
  let last:Pt[]=[],prev:Pt[]=[],length=0,previous=p
  const dx=sin(a),dz=-cos(a)
  const axis=(u:Pt,v:Pt)=>unit(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])
  for(let i=0;i<=steps;i++){
    const points:Pt[]=[],normals:Pt[]=[],t=steps===5?[.013,.125,.276,.536,.788,1][i]:i/steps
    const at=pos(t),v=pos(t+.018),u=pos(t-.018)
    const tangent=unit(v[0]-u[0],v[1]-u[1],v[2]-u[2])
    const top=axis(tangent,[dx,0,dz]),side=axis(top,tangent)
    const swelling=steps===5?Math.exp(-t*10):.26*(1.-t)
    const r=width*(1.-t*.812+swelling*.38)
    for(let j=0;j<sides;j++){
      const phase=TAU*j/sides+.16*t,c=cos(phase),s=sin(phase)
      const x=c*side[0]+s*top[0],y=c*side[1]+s*top[1],z=c*side[2]+s*top[2]
      const radius=r*(1+.046*sin(j*2.61+t*.92))
      const normal=unit(x+tangent[0]*.12+swelling*cos(a),y+.063,z+tangent[2]*.12+swelling*sin(a))
      points.push(shift(at,x*radius,y*radius*(1.+swelling*.54),z*radius));normals.push(normal)
    }
    if(i>0){
      const next=length+hypot(at[0]-previous[0],at[1]-previous[1],at[2]-previous[2])
      for(let j=0;j<sides;j++){
        const k=(j+1)%sides,r=width*TAU/sides
        const c0=tint(col,.951+.086*sin(j*2.4)),c1=tint(col,.951+.086*sin(k*2.4))
        f.quad(last[j],last[k],points[k],points[j],col,K.bark,
          [[r*j,length],[r*(j+1),length],[r*(j+1),next],[r*j,next]],[prev[j],prev[k],normals[k],normals[j]],
          [c0,c1,c1,c0])
      }
      length=next
    }
    last=points;prev=normals;previous=at
  }
  return pos
}
// Rotate a twig about its own growing axis. Its lighting normal follows the
// curved canopy envelope instead of the plane of the individual leaves.
function spray(g:Build,p:Pt,a:number,pitch:number,roll:number,w:number,l:number,tile:Tile,n:Pt,col:number,k=leaf){
  const x=cos(a),z=sin(a),y=sin(pitch),h=cos(pitch)
  const v=.5*w*sin(roll),u=.5*w*cos(roll)
  const sx=-z*u-x*y*v,sy=h*v,sz=x*u-z*y*v
  const dx=x*h*l*.5,dy=y*l*.5,dz=z*h*l*.5
  const c=blend(tint(col,.853),0x304850,.055),hi=tint(col,1.114)
  // Bend the lighting over each shoot as it emerges from the canopy.
  const normal=(i:number,j:number):Pt=>{
    const q=i*.61/w,t=j*.58/l
    return unit(n[0]+q*sx+t*dx,n[1]+q*sy+t*dy,n[2]+q*sz+t*dz)
  }
  // Twist the upper corners in opposite directions. The stem stays centred
  // at its attachment but side views retain a folded silhouette.
  const bend=tile===Tile.Blossom?.041*w:.082*sin(a*3.151+roll)*w
  const flare=tile===Tile.Blossom?1:1.046
  const tx=flare*sx+bend*n[0],ty=flare*sy+bend*n[1],tz=flare*sz+bend*n[2]
  g.quad(shift(p,-dx-sx,-dy-sy,-dz-sz),shift(p,-dx+sx,-dy+sy,-dz+sz),
    shift(p,dx+tx,dy+ty,dz+tz),shift(p,dx-tx,dy-ty,dz-tz),col,k,sprays[tile],
    [normal(-1,-1),normal(1,-1),normal(1,1),normal(-1,1)],[c,c,hi,tint(hi,.953)])
}

// A small number of dimensional terminal leaves break the edge of the
// textured sprays. Each species retains its silhouette in a close-up.
function tipLeaves(g:Build,p:Pt,a:number,l:number,kind:TreeKind,hue:number){
  const dx=cos(a),dz=sin(a)
  const at=(u:number,v:number,h:number):Pt=>shift(p,(dx*u-dz*v)*l,h*l,(dz*u+dx*v)*l)
  const root=blend(tint(hue,.74),0x214636,.1),lit=tint(hue,1.166)
  const n=unit(dx*.49,.89,dz*.49)
  if(kind==='pine'){
    const mid=at(.13,0,.168)
    for(let j=-4;j<=4;j++){
      const u=j/4,t=cos(j*5.49+a)
      const end=at(.53+.19*t,u*.66,.497-.27*t+.116*u)
      g.tri(p,at(.14,u*.19+.107,.161),end,hue,K.leaves,undefined,[n,n,n],[root,hue,j%2?lit:hue])
    }
    g.tri(p,at(.1,-.08,.19),mid,lit,K.leaves)
    return
  }
  if(kind==='peach'){
    const flower=blend(hue,0xffdedb,.481)
    for(let j=0;j<5;j++){
      const b=TAU*j/5+a
      const petal=(t:number,r:number,up:number)=>at(r*sin(b+t)*.731+up*.449,r*cos(b+t),up-r*.654*sin(b+t))
      const end=petal(.01,.377,.154)
      g.quad(p,petal(-.668,.214,.068),end,petal(.648,.217,.059),flower,K.petal,undefined,undefined,
        [0xd45b6c,flower,tint(flower,1.067),tint(flower,.968)])
    }
    return
  }
  if(kind==='gold'||kind==='maple'){
    const ginkgo=kind==='gold'
    const rim=(j:number)=>{
      const s=(j-5)*.236
      const r=(ginkgo?(j===5?.442:.722+.095*sin(j*5.88)):j%2?.894-.076*abs(j-5):.351)
      return at(r*cos(s),r*sin(s),.182+.275*r*sin(a-.854*s))
    }
    for(let j=0;j<10;j++)g.tri(p,rim(j),rim(j+1),hue,K.leaves,undefined,[n,n,n],[root,j%2?hue:lit,j%2?lit:hue])
    return
  }
  for(const side of [-1,1]){
    const willow=kind==='willow',width=willow?.096:.194
    const point=at(.797,.588*side,willow?-.39:.173+.184*side)
    const vein=at(.42,.311*side,willow?.027:.321)
    for(const k of [-1,1]){
      const edge=at(.46,.31*side+k*width,willow?-.11:.215)
      const color=k<0?hue:tint(hue,.89)
      g.tri(p,edge,vein,color,K.leaves,undefined,[n,n,n],[root,color,lit])
      g.tri(vein,edge,point,color,K.leaves,undefined,[n,n,n],[lit,color,lit])
    }
  }
}

function willowStrand(g:Build,root:Pt,a:number,h:number,rng:Rng,col:number,segments:number){
  const len=min(root[1]-.79,h*(.153+.335*rng()))
  if(len<.34)return
  const tile=segments===2||rng()>.35?Tile.Cascade:Tile.Rain
  const reach=h*(.043+.063*rng()),width=min(.097*h,len*.34)*(.69+.45*rng())
  const sweep=a+(rng()-.5)*1.15,phase=rng()*TAU
  const n=unit(cos(a),.47,sin(a)),dark=tint(col,.83),sun=tint(col,1.117)
  const pt=(t:number,side:number):Pt=>{
    const arc=1-(1-t)**3,tilt=sweep+.41*sin(3*t+phase)
    const back=reach*(arc-.27*t*t)
    const wobble=.012*h*sin(phase+t*6)*t
    const w=side*width*.5*(1.-.29*t)
    return shift(root,cos(a)*back-sin(tilt)*w+wobble,-len*(.81*t+.19*t*t),sin(a)*back+cos(tilt)*w+wobble*.6)
  }
  for(let j=0;j<segments;j++){
    const t=j/segments,v=(j+1)/segments
    const c=blend(dark,col,min(1,t*2)),b=blend(col,sun,v)
    g.quad(pt(t,-1),pt(t,1),pt(v,1),pt(v,-1),col,tender,tileUV(tile,t,v),[n,n,n,n],[c,c,b,b])
  }
}

// Compact pendants on the exposed underside of a lower pine branch.
// The scales turn between tiers, leaving a dark notch at the open end.
function cone(g:Build,root:Pt,angle:number,size:number){
  const f=g.at(...root,-angle)
  f.tube([0,0,0],[.12*size,-.224*size,0],.061*size,.058*size,0x573b2b,4,K.bark,false)
  const pt=(i:number,j:number):Pt=>{
    const a=TAU*j/6+i*.513,r=size*[.068,.231,.262,.197,.039][i]
    const h=i*.192+.193+(j%2?.033:0)
    return [r*cos(a)+h*.39*size,-size*h,r*sin(a)]
  }
  for(let i=0;i<4;i++)for(let j=0;j<6;j++){
    const c=j%2?0xac703a:0x865137
    f.quad(pt(i,j),pt(i,j+1),pt(i+1,j+1),pt(i+1,j),c,K.bark,undefined,undefined,
      [0x4d3226,0x643c26,tint(c,.88),tint(c,1.25)])
  }
}

function crown(f:Build,hub:Pt,bearing:number,h:number,t:number,kind:TreeKind,rng:Rng,form:Habit,parent?:((u:number)=>Pt)){
  const s=f.detail(1),d=f.detail(2),bot=botany[kind]
  const pine=kind==='pine',willow=kind==='willow',pink=kind==='peach'
  const leeward=cos(bearing-form.wind)
  const rx=h*bot.radius*(.743+rng()*.337)*form.width
  const rz=rx*(.729+rng()*.351),ry=bot.height*h*(.769+rng()*.398)*form.height
  const shade=.244+t*.503+.093*rng()+form.tone-.046*leeward
  const slope=(pine?.334:.184)*sin(bearing*2.147+hub[1]*3.04)
  const flared=pine||kind==='maple'
  const vertical=kind==='gold'||kind==='green'
  const nLobes=7
  // Broad overlapping sprays keep the interior textured when viewed from
  // below. No opaque proxy geometry protrudes through the outer leaves.
  for(let i=0;i<nLobes;i++){
    const a=bearing+i*2.39996,r=.121+.157*rng()
    const n=unit(cos(a),.32,sin(a))
    const p=shift(hub,cos(a)*rx*r,ry*(rng()-.5)*.38,sin(a)*rz*r)
    spray(f,p,a,(rng()-.47)*(pine?.69:1.21),(rng()-.5)*(pine?.75:1.48),rx*.939,rx*.821,bot.tiles[0],n,pigment(bot,shade-.06))
  }
  for(let j=0;j<nLobes;j++){
    const a=bearing+j*TAU/(nLobes-1)+(.5-rng())*.647
    const along=cos(a-bearing),across=sin(a-bearing)
    const offset=j===0?.03:(.374+.39*rng())*(1.+(flared?.251:.132)*along)
    const x=cos(a)*offset,z=sin(a)*offset
    const y=(j===0?(vertical?.612:.487):.762*rng()-.369)+slope*across+(willow?-.125*along:0)
    const growth=j===0?0:form.drift*h*offset*.79
    const center=radial(shift(hub,x*rx,y*ry,z*rz),form.wind,growth,-.22*growth)
    const lush=.707+rng()*.38+.116*along
    const col=shade+.279*y+.083*along+(rng()-.5)*.083
    if(j>0){
      const origin=parent?parent(.831+.149*cos(j*2.39)):radial(hub,a,.001,-h*.044)
      const joint=radial(point(origin,center,.46),a+.97,h*.017,-h*(pine?.023:.033))
      limb(s,origin,joint,point(joint,center,.26),center,h*.0073,a,bot.bark,2,3)
    }
    // Each set of small shoots grows out of a common supporting twig.
    for(let i=0;i<5;i++){
      const b=a+i*TAU*.2+.38*rng(),az=(rng()-.417)*2.07,flat=cos(az)
      const u=cos(b)*flat,v=sin(b)*flat,w=sin(az)
      const normal=unit(x+u*.69,.43+y*1.26+w*.92,z+v*.69)
      const tilt=pine?.034+.297*w+slope*.44:willow?-.091+.731*w:vertical?.194+.986*w:.076+.86*w
      const size=rx*lush*(.881+.248*rng()),value=col+.227*w
      const node=shift(center,.391*size*u,.513*ry*w,.391*size*v)
      const woody=i===0||i===3
      d.tube(center,node,h*.00212,woody?h*.00093:0,tint(bot.bark,1.12),3,K.bark,false)
      if(i===(j*3+1)%5)tipLeaves(f.detail(3),node,b,size*(pink?.143:.114),kind,pigment(bot,value+.211))
      const twist=(rng()-.5)*(pine?1.14:2.36)
      spray(f,point(center,node,.62),b,tilt,twist,size*(vertical?.71:.768),size*(flared?.791:.754),bot.tiles[0],normal,pigment(bot,value))
      for(let k=-1;k<=1;k+=2){
        const dir=b+k*(.366+.451*rng()),pitch=tilt+k*(pine?.225:.384)
        const p=radial(point(center,node,.43),dir,size*.14*cos(pitch),size*.14*sin(pitch))
        spray(s,p,dir,pitch,twist+k*.79,size*.46,size*.571,bot.tiles[k===1?0:1],normal,pigment(bot,value+.038+.103*rng()))
      }
      for(let k=-1;k<=1;k++){
        const dir=b+k*.84+.23*rng(),pitch=tilt+(rng()-.45)*(pine?.56:1.14)
        const width=size*(.216+rng()*.139)
        const length=k===0?.58:.36
        const p=radial(node,dir,width*length*cos(pitch),width*length*sin(pitch))
        const n=unit(normal[0]+.25*cos(dir),normal[1]+.19*sin(pitch),normal[2]+.25*sin(dir))
        const color=pigment(bot,value+.051+.121*rng())
        spray(d,p,dir,pitch,twist+k*.99,width,width*1.24,pine?Tile.Needles:bot.tiles[1],n,color,tender)
        if(pink&&k===0){
          const w0=width*(.184+.157*rng())
          spray(d,radial(p,dir,.188*width,.09*width),dir,1.21-tilt,twist,w0,w0,Tile.Blossom,n,pigment(bot,value+.39),tender)
        }
      }
    }
    if(willow&&j>0){
      const edge=shift(center,.16*rx*cos(a),.012*h,.16*rz*sin(a))
      const c=pigment(bot,col+.135)
      if(j%2===1)willowStrand(f,edge,a,h,rng,c,2)
      willowStrand(s,edge,a+.4,h,rng,c,3)
      willowStrand(d,radial(edge,a-.9,.037*h,0),a,h,rng,pigment(bot,col+.21),5)
    }
  }
}

export function tree(g:Build,x:number,y:number,z:number,h=6,kind:TreeKind='pine',solid=true){
  const base=g.at(x,y,z)
  const rng=random((Math.round(base.x*419+base.z*2369)*19327+Math.floor(143*h))|0)
  const bot=botany[kind],pine=kind==='pine',r=h*(pine?.034:.038)
  if(solid)base.disc(0,0,0,r*1.4,h*.71,'tree','wood')
  const f=base.at(0,0,0,TAU*rng())
  const form=habit(f,kind)
  const spine=trunk(f,h,r,kind,rng,form)
  const boughs=kind==='green'?9:8,angle=rng()*TAU
  const fan=kind==='maple'||kind==='peach',spike=kind==='gold'
  for(let j=0;j<=boughs;j++){
    const t=j/boughs,a=angle+j*2.39996+rng()*.617+.214*sin(j*.92+form.phase)
    const stretch=1+(form.exposed?.33:pine?.193:fan?.149:.108)*cos(a-form.wind)
    const span=(j===boughs?0:1-t*(pine?.486:fan?.223:spike?.589:.362))*bot.span*h*(.801+.381*rng())*stretch
    const layer=sin(form.phase+j*(pine?1.73:2.71))
    const height=max(min(2.16/h,.49),mix(bot.first,bot.top,t)+.043*(rng()-.42)+(pine?.043:.031)*layer*form.split)
    const node=spine((pine?.285:.26)+t*(pine?.441:.425)+.035*rng()),root=node.center
    const b=spine(min(height-.038,.884)).center
    const hub=radial([b[0],height*h,b[2]],a,span,0)
    const elbow=radial(point(root,hub,.29),a+1.58,h*(rng()-.5)*.124,-(pine?.036:spike?.006:.021)*h)
    const wrist=radial(point(root,hub,.68),a-1.54,h*(rng()-.5)*.113,-(pine?.076:spike?.027:.052)*h*form.split)
    const width=min(r*(.597-.233*t)*(.92+rng()*.18),node.radius*.87)
    const branch=j<boughs?limb(f,root,elbow,wrist,hub,width,a,bot.bark):undefined
    const detail=f.detail(1)
    const local=random((Math.round(f.x*301+f.z*1847)*62317+Math.round(h*7419)+j*9761)|0)
    if(branch)for(const sign of [-1,1]){
      const origin=branch(.548+.087*sign+.049*sin(j*2.31))
      const pitch=a+sign*(1.06+.32*local())
      const mid=radial(origin,pitch,h*.052,h*.013)
      const tip=radial(mid,pitch-.36*sign,h*(.065+.066*local()),h*(.012+.071*local()))
      const spur=limb(detail,origin,mid,point(mid,tip,.45),tip,.44*width,pitch,bot.bark,3,4)
      const fork=spur(.697),end=radial(fork,pitch+sign*.978,.061*h,.018*h)
      const fine=f.detail(2)
      fine.tube(fork,end,width*.146,0,bot.bark,4,K.bark,false)
      if(pine&&sign>0&&j<3&&layer<.67){
        const near=f.detail(3)
        cone(near,spur(.74),pitch,.116+.037*layer)
        cone(near,spur(.88),pitch+.873,.079+.018*cos(f.x+j))
      }
      spray(fine,end,pitch+sign*.978,pine?.13:.261,.84*sign,h*.043,h*.052,bot.tiles[1],
        unit(cos(pitch),.293,sin(pitch)),pigment(bot,.307+.4*t))
      for(let k=0;k<4;k++){
        const dir=pitch+k*1.64,pt=radial(tip,dir,.018*h,.007*h)
        spray(detail,pt,dir,.13+.53*local(),local()*2.3,.082*h,.089*h,
          bot.tiles[k%2],unit(cos(dir),.34,sin(dir)),pigment(bot,.22+.23*local()+.28*t))
      }
    }
    crown(f,hub,a,h,t,kind,local,form,branch)
  }
}

// Loose evergreen understory. All shoots meet a fork inside the mound,
// including the two low tiers used in distant planters and cliff pockets.
export function shrub(g:Build,x:number,y:number,z:number,r=.8,h=.80,col=0x5e9d56){
  const f=g.at(x,y,z),s=f.detail(1),d=f.detail(2)
  const rng=random((Math.round(f.x*1399+f.z*5791)*6391+Math.floor(r*371+h*139))|0)
  const deep=blend(tint(col,.72),0x12484b,.41),bright=blend(tint(col,1.137),0xc6db5e,.31)
  const garden=min(r,h)>.46&&h<1.21&&f.y>.055&&f.y<1.98&&f.x>-149&&f.x<114
  const flowering=garden&&rng()<.34
  const foot:Pt=[0,-.034,0],phase=TAU*rng(),small=min(r,h)
  const branch=(from:Pt,dir:number,reach:number,rise:number,wide:number,surface:Build,light:number,tile:Tile,angle:number)=>{
    const tip=radial(from,dir,reach,rise),p=point(from,tip,.493)
    const n=unit(p[0]/r+.27*cos(dir),p[1]/h*.94-.12,p[2]/r+.27*sin(dir))
    const c=blend(deep,bright,clamp(light+(rng()-.5)*.23,0,1))
    spray(surface,p,dir,Math.atan2(rise,reach),angle,wide,hypot(reach,rise)*1.19,tile,n,c)
  }
  for(let i=0;i<7;i++){
    const a=phase+i*2.4+.369*rng(),dist=i===6?.06:.236+.29*rng()
    const fork=radial(foot,a,r*dist,(i===6?.52:.21+.14*rng())*h)
    s.tube(foot,fork,.039*small,.015*small,0x694538,3,K.bark,false)
    const value=i===6?.66:.367+.25*rng()+.072*cos(a-phase)
    for(let j=0;j<4;j++){
      const b=a+(j-1.48)*.93
      const rise=(.28+.31*rng())*h,reach=(.43+.19*rng())*r
      branch(fork,b,reach,rise,r*.871,f,value,Tile.Green,(rng()-.5)*2.4)
      branch(fork,b-.34,reach*.73,rise*.12,.63*r,s,value*.56,Tile.Green,.69)
    }
    for(let j=0;j<3;j++){
      const b=a+(j-1)*1.46+.26*rng(),high=i===6?.32:.24+.18*rng()
      const node=radial(fork,b,r*.27,high*h)
      if(j===1)s.tube(fork,node,.016*small,.006*small,0x735443,3,K.bark,false)
      if(j===1){
        const n=unit(cos(b),1.14,sin(b))
        if(flowering&&i%2===0){
          const head=radial(node,b,.097*r,.124*h)
          d.tube(node,head,.009*small,.004*small,deep,3,K.bark,false)
          const r0=min(.219,.27*small)
          const color=phase>PI?0xffc39a:0xfff6d9
          spray(d,head,b,1.25,.15,r0,r0,Tile.Blossom,n,color,tender)
          spray(d,radial(head,b+.73,r0*.272,r0*.29),b+.87,.39,-.69,r0*.66,r0*.66,Tile.Blossom,n,color,tender)
        }else tipLeaves(f.detail(3),node,b,min(.191,.226*small),'green',blend(col,bright,value))
      }
      for(let k=-1;k<=1;k++){
        const dir=b+k*.95+rng()*.35
        branch(node,dir,(.19+.17*rng())*r,(.05+.22*rng())*h,.433*r,k===1?s:d,
          value+.21+high*.16,Tile.Shoot,(rng()-.5)*2.76)
      }
    }
  }
}

// Flower beds borrow the garden's cutout foliage but stay low enough for
// the contiguous clumps to show their own rooted leaves and stem networks.
export function borderSprigs(g:Build,p:Pt,a:number,r:number,h:number,color:number){
  for(let i=0;i<7;i++){
    const angle=a+i*2.39996,s=i%2===0?.66:.47
    const tip=radial(p,angle,r*(.59+.25*cos(a+i)),h*(.56+.31*sin(a+3.67*i)))
    const n=unit(cos(angle)*.79,.76,sin(angle)*.79)
    const reach=hypot(tip[0]-p[0],tip[2]-p[2]),pitch=Math.atan2(tip[1]-p[1],reach)
    spray(g,point(p,tip,.521),angle,pitch,sin(i*1.642)*.86,r*1.04,hypot(reach,tip[1]-p[1])*1.196,
      i%3===0?Tile.Shoot:Tile.Green,n,tint(color,s+.378))
  }
}
