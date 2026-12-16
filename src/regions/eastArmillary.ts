import type { City } from '../city'
import { Build,K } from '../geometry'
import { sides } from '../craft'
import { TAU,PI,half,sin,cos,blend,type Pt,type XZ } from '../math'
import { surface,lathe,cord,ringFace } from './eastCarve'

const ink=0x182338,blue=0x354656,patina=0x156565
const brass=0xe8af52,brim=0xffdd94,copper=0x99603a,white=0xeee3b5,aqua=0x83fff5
const axisHeight=2.413,obliquity=.741,horizon=.166
type Dial=(angle:number,r:number,depth:number)=>Pt

// The same circular coordinates drive the rolled lip, engraved dial, index
// lines and the centres of the moving stars. Positive depth faces the reader.
function circle(tilt:number):Dial{
  const st=sin(tilt),ct=cos(tilt)
  return (a,r,d)=>[r*cos(a),r*sin(a)*st-d*ct,r*sin(a)*ct+d*st]
}
const vertical=circle(half),flat=circle(0)

function scaleBand(f:Build,p:Dial,r:number,w:number,h:number,color:number,n:number,radial=false){
  const profile:XZ[]=[[.5,-.371],[.5,.371],[.392,.5],[-.392,.5],
    [-.5,.371],[-.5,-.371],[-.392,-.5],[.392,-.5]]
  surface(f,n,profile.length,(u,_v,_i,j)=>p(u*TAU,r+profile[j][0]*w,profile[j][1]*h),
    (_u,v)=>v>.47&&v<.74?copper:brass,K.bronze,true,true)
  const d=f.detail(2)
  const q=(a:number,t:number,lift:number)=>radial?
    p(a,r+w*.5+lift,t*h):p(a,r+w*t,h*.5+lift)
  // A recessed dark field with two bright polished rails.
  for(let j=0;j<n;j++){
    const a=j*TAU/n,b=(j+1)*TAU/n
    f.quad(q(a,-.364,.002),q(b,-.364,.002),q(b,.364,.002),q(a,.364,.002),color,K.enamel)
    const length=(j%12===0?.32:j%3===0?.174:-.032),gap=(j%3===0?.017:.008)/r
    d.quad(q(a-gap,-.326,.006),q(a+gap,-.326,.006),q(a+gap,length,.006),
      q(a-gap,length,.006),j%12===0?aqua:white,j%12===0?K.spark:K.lamp)
    if(j%12===0){
      const s=.048/r
      d.tri(q(a-s,.476,.012),q(a+s,.476,.012),q(a,.104,.012),brim,K.gold)
    }
    // Replicate the meridian scale on the lift-facing side of the instrument.
    if(!radial&&n===120){
      const back=(a:number,t:number,z=.003)=>p(a,r+w*t,-.5*h-z)
      d.quad(back(a,-.36),back(b,-.36),back(b,.36),back(a,.36),color,K.enamel)
      d.quad(back(a-gap,-.326,.006),back(a+gap,-.326,.006),back(a+gap,length,.006),
        back(a-gap,length,.006),j%12?white:aqua,j%12?K.lamp:K.spark)
    }
  }
}

// Open ring gears with truncated flanks and a machined shoulder at each root.
function wheel(g:Build,p:Dial,r:number,z:number,teeth:number,w:number,d:number,col:number,phase=0){
  const tooth=TAU/teeth
  const pitch=[-.49,-.305,-.166,.166,.305]
  const top=[0,0,1,1,0]
  const at=(j:number,l:number,depth:number):Pt=>{
    const k=j%5,a=(Math.floor(j/5)+pitch[k]+phase)*tooth
    return p(a,r-w*.48+l*w*(.7+.43*top[k]),z+depth*d)
  }
  for(let j=0;j<teeth*5;j++){
    const k=j+1
    g.quad(at(j,1,-.5),at(k,1,-.5),at(k,1,.5),at(j,1,.5),j%5===2?brim:col,K.bronze)
    for(const v of [-.5,.5])g.quad(at(j,0,v),at(k,0,v),at(k,1,v),at(j,1,v),col,K.bronze)
    g.quad(at(j,0,-.5),at(j,0,.5),at(k,0,.5),at(k,0,-.5),copper,K.bronze)
  }
}

function plinth(g:Build){
  const n=g.detail(2)
  const spin=(shape:XZ[],c:number,k:number=K.bronze)=>lathe(g,shape,c,k,64)
  spin([[1.83,0],[1.9,.035],[1.91,.09],[1.91,.139],[1.872,.172],[1.716,.174]],ink,K.enamel)
  spin([[1.894,.141],[1.889,.17],[1.834,.19],[1.74,.197],[1.71,.228],[1.716,.266],[1.653,.287]],brass)
  spin([[1.682,.265],[1.655,.313],[1.462,.369],[1.36,.427],[1.325,.541],[1.342,.699],[1.254,.753]],blue,K.enamel)
  spin([[1.66,.276],[1.714,.292],[1.71,.312],[1.675,.328],[1.582,.333]],copper)
  spin([[1.337,.512],[1.337,.601],[1.36,.625],[1.385,.639]],patina,K.enamel)
  spin([[1.346,.609],[1.405,.637],[1.408,.669],[1.312,.701],[1.308,.757]],copper)
  wheel(n,flat,1.391,-.742,56,.115,.066,brass)
  spin([[1.306,.691],[1.315,.782],[1.472,.794],[1.502,.818],[1.492,.868],[1.416,.908],[.665,.916]],ink,K.enamel)
  spin([[1.497,.833],[1.508,.858],[1.495,.878],[1.446,.89]],brass)
  spin([[.707,.908],[.711,.946],[.662,.974],[.501,.978],[.464,1.032],[0,1.039]],copper)
  // The lower journal sits in a brass retaining cup and a ribbed sleeve.
  lathe(g,[[.376,1.026],[.396,1.046],[.381,1.078],[.226,1.084],[.164,1.12],
    [.138,1.236],[.151,1.264],[.106,1.291],[.047,1.316],[0,1.316]],
    (_u,v)=>v<.14||v>.66?brass:ink,K.bronze,32)
  lathe(n,[[.148,1.196],[.154,1.21],[.151,1.231]],aqua,K.spark,32)
  for(let j=0;j<24;j++){
    const a=j*TAU/24
    const q=(b:number,y:number,r:number):Pt=>[sin(a+b)*r,y,cos(a+b)*r]
    // Splayed lotus flutes and vented gaps follow the rounded drum.
    const ribs:XZ[]=[[.303,1.685],[.354,1.585],[.408,1.486],[.527,1.398],[.611,1.392]]
    for(let i=0;i<4;i++){
      const point=(k:number,s:number)=>q((.037+k*.017)*s,ribs[k][0],ribs[k][1]-(s?.024:0))
      for(const s of sides)n.quad(point(i,s),point(i,0),point(i+1,0),point(i+1,s),
        j%3===0?brass:s===1?patina:0x398187,j%3===0?K.bronze:K.enamel)
    }
    for(let k=-2;k<2;k++){
      const l=k*.039,h=l+.039
      n.quad(q(l,.086,1.914),q(h,.086,1.914),q(h,.112,1.914),q(l,.112,1.914),j%3?brass:aqua,j%3?K.gold:K.spark)
    }
    n.quad(q(-.008,.917,.769),q(.008,.917,.769),q(.006,.919,1.368),q(-.006,.919,1.368),brass,K.bronze)
    // Twenty-four tapered divisions on the black face, with alternate insets.
    const point=(t:number,r:number,y=.921):Pt=>q(PI/24+t,y,r)
    n.quad(point(0,.797),point(-.063,1.129),point(0,1.226),point(.063,1.129),j%2?copper:brass,K.gold)
    n.quad(point(0,.882,.925),point(-.043,1.115,.925),point(0,1.194,.925),point(.043,1.115,.925),j%2?blue:patina,K.enamel)
    if(j%2===0){
      const axis=g.at(0,0,0,a)
      axis.tube([0,1.073,.296],[0,1.097,.296],.034,.028,brass,6,K.bronze)
    }
    for(let i=0;i<4;i++){
      const b=.06545*i
      n.quad(q(b-.004,.916,1.29),q(b+.004,.916,1.29),q(b+.004,.916,1.41),q(b-.004,.916,1.41),white,K.bronze)
    }
  }
}

function pivot(g:Build,s:number){
  // Concentric bushings pass through the equator, meridian and fixed ecliptic.
  const f=g.at(1.603*s,0,0,s*half),d=f.detail(2)
  const profile:XZ[]=[[.036,-.352],[.061,-.338],[.066,-.248],[.098,-.223],[.112,-.212],
    [.108,-.12],[.134,-.104],[.173,-.087],[.177,.054],[.139,.079],[.135,.176],
    [.188,.178],[.202,.203],[.202,.256],[.184,.289],[.158,.298],[.143,.307],[0,.307]]
  surface(f,28,profile.length-1,(u,_v,_i,j)=>[profile[j][0]*cos(TAU*u),profile[j][0]*sin(TAU*u),profile[j][1]],
    (_u,v)=>v<.31?brass:v<.59?blue:v<.823?copper:ink,K.bronze)
  ringFace(f,0,0,.309,.143,.143,.016,brim,20)
  wheel(d,vertical,.093,.327,12,.039,.027,brass)
  f.tube([0,0,.297],[0,0,.37],.067,.047,aqua,10,K.spark)
  f.tube([0,.132,.231],[0,.263,.231],.102,.078,ink,12,K.enamel)
  f.tube([0,.257,.231],[0,.282,.231],.078,.067,brass,12,K.bronze)
  const mount=g.at(s*1.606,0,0)
  for(const side of sides){
    const p=mount.at(0,0,0,side===1?0:PI)
    p.tube([0,0,.106],[0,0,.189],.124,.104,brass,16,K.bronze)
    p.tube([0,0,.183],[0,0,.205],.086,.077,ink,14,K.enamel)
    p.tube([0,0,.201],[0,0,.22],.042,.035,white,8,K.lamp)
  }
}

function forks(g:Build,s:number){
  const ribs:XZ[]=[[.76,-1.522],[.87,-1.455],[1.019,-1.404],[1.149,-1.291],
    [1.356,-1.05],[1.53,-.782],[1.647,-.526],[1.682,-.351],[1.643,-.183],[1.609,-.072]]
  const profile:XZ[]=[[-.72,-1],[.72,-1],[1,-.787],[1,.787],[.72,1],[-.72,1],[-1,.787],[-1,-.787]]
  const h=(j:number)=>.088+.118*Math.exp(-j*.744)+.058*Math.exp(-(9-j)*.855)
  surface(g,profile.length,ribs.length-1,(_u,_v,i,j)=>{
    const [b,t]=profile[i],[x,y]=ribs[j]
    return [s*(x+b*h(j)),y,t*(.091+.052*h(j))]
  },(u,v)=>v<.131||v>.85?brass:u===.25||u===.75?copper:ink,K.enamel)
  for(const side of sides)for(const edge of sides){
    cord(g.detail(2),ribs.map(([x,y],j)=>[(x*s+h(j)*edge*.63),y,side*.098,.016]),
      brass,K.bronze,5,1)
  }
  cord(g,[[s*.642,-1.508,0,.093],[s*1.041,-1.203,0,.06],[s*1.319,-.932,0,.046],
    [s*1.457,-.579,0,.039],[s*1.548,-.164,0,.071]],brass,K.bronze,8,3)
}

// Slotted copper gores enclose the luminous enamel core. Each lune narrows
// towards the poles and the exposed seams carry a thin helix of sunlight.
function sun(f:Build){
  const globe=(a:number,b:number,r:number):Pt=>[r*sin(a)*cos(b),r*sin(b),r*cos(a)*cos(b)]
  surface(f,32,16,(u,v)=>globe(u*TAU,(v-.5)*PI,.408),
    (u,v)=>blend(0xef6524,0xffffc9,.046+.774*v+.16*sin(u*TAU*12)**2),K.spark)
  for(let i=0;i<12;i++){
    const a=i*TAU/12
    surface(f,4,12,(u,v)=>{
      const b=PI*(v-.5)*.911,t=a+.384*sin(b)+(.071+.088*sin(b)**2)*(u*2-1)
      return globe(t,b,.417+.012*sin(PI*u))
    },(u,v)=>u===0||u===1?brim:blend(0xc27227,0xffeb8c,v),K.gold,false)
  }
  lathe(f,[[.42,-.033],[.436,-.022],[.44,.022],[.42,.033]],brim,K.gold,32)
  lathe(f,[[.439,-.012],[.441,.012]],0xfff1b5,K.spark,32)
  for(const s of sides){
    f.tube([0,s*.367,0],[0,s*.435,0],.169,.118,copper,16,K.bronze)
    f.tube([0,s*.428,0],[0,s*.475,0],.122,.074,brim,16,K.gold)
  }
}

function pinion(g:Build,a:number){
  // Fifteen teeth to forty-eight. An odd tooth count puts the root exactly
  // opposite a tooth on the larger rim. Both wheels are locked to the carrier.
  const pitch=.618,r=pitch*15/48,d=pitch+r+.003
  const f=g.at(d*cos(a),d*sin(a),0)
  wheel(f,vertical,r-.435*.085,0,15,.085,.056,copper,a*15/TAU)
  ringFace(f,0,0,.014,.123,.123,.014,brim,20,K.bronze)
  for(let i=0;i<5;i++){
    const b=a+i*TAU/5
    f.quad(vertical(b-.31,.033,.019),vertical(b+.31,.033,.019),
      vertical(b+.059,.133,.019),vertical(b-.154,.133,.019),brass,K.bronze)
  }
  f.tube([0,0,-.082],[0,0,.049],.031,.049,ink,12,K.enamel)
  f.tube([0,0,.049],[0,0,.066],.036,.026,aqua,8,K.spark)
  g.rod(vertical(a,d,-.064),vertical(a,1.191,-.064),.025,brass,K.bronze)
  g.tube(vertical(a,1.191,-.077),vertical(a,1.191,.038),.049,.034,brim,10,K.gold)
}

function rotor(g:Build){
  // A single rotating assembly carries the lunar pointer, counterweight,
  // circulating pearls and the inner chapter ring.
  scaleBand(g,vertical,1.183,.077,.05,ink,72)
  wheel(g,vertical,.618-.435*.085,0,48,.085,.059,brass)
  for(const a of [3*PI/8,11*PI/8])pinion(g,a)
  ringFace(g,0,0,.018,.572,.572,.031,patina,48,K.enamel)
  for(let j=0;j<8;j++){
    const a=TAU*j/8
    const q=(x:number,r:number,d:number)=>vertical(a+x,r,d)
    for(const s of sides){
      g.quad(q(-.061,.602,.019*s),q(.061,.602,.019*s),q(.018,1.165,.018*s),q(-.018,1.165,.018*s),brass,K.bronze)
      g.tri(q(-.117,.718,.024*s),q(.117,.718,.024*s),q(0,1.021,.024*s),j%2?blue:patina,K.enamel)
      g.tri(q(-.044,.744,.03*s),q(.044,.744,.03*s),q(0,.964,.03*s),brim,K.gold)
    }
    if(j===0||j===4)continue
    g.oval(...q(0,1.177,.046),.043,.043,.043,j%2?aqua:brim,K.spark,8,4)
  }
  const moon=g.at(.965,0,.036)
  surface(moon,24,12,(u,v)=>{
    const a=u*TAU,b=PI*(v-.5)
    return [.167*cos(b)*sin(a),.167*sin(b),.167*cos(b)*cos(a)]
  },(u,v)=>blend(0x306283,0xd4fff9,.422+.397*sin(u*TAU)+.159*sin(v*PI)),K.enamel)
  // The silver crescent leaves the darker face of the moon visible.
  surface(moon,9,16,(u,v)=>{
    const b=(v-.5)*PI,a=-1.594+u*(1.399-.254*cos(b))
    return [.174*cos(b)*sin(a),.174*sin(b),.174*cos(b)*cos(a)]
  },(_u,v)=>blend(0x7fc6ce,0xffffe3,sin(v*PI)),K.spark,false)
  ringFace(moon,0,0,0,.184,.184,.02,white,24,K.bronze)
  moon.oval(-.059,.042,.148,.029,.029,.023,aqua,K.spark,8,4)
  const count=g.at(-.961,0,.024)
  count.tube([0,0,-.07],[0,0,.086],.106,.109,patina,16,K.enamel)
  ringFace(count,0,0,.089,.092,.092,.02,copper,16,K.bronze)
  count.oval(0,0,.101,.065,.065,.039,aqua,K.spark,12,5)
}

export function armillary(city:City,g:Build){
  const f=g.detail(1),o=f.at(0,axisHeight,0,.19),n=o.detail(2)
  f.disc(0,0,0,1.815,3.88)
  plinth(f)
  scaleBand(o,vertical,1.612,.173,.086,patina,120)
  const e=o.at(0,horizon,0)
  scaleBand(e,flat,1.837,.076,.146,ink,144,true)
  scaleBand(o,circle(obliquity),1.296,.102,.071,patina,96)
  const cross=o.at(0,0,0,half)
  ringFace(cross,0,0,0,1.452,1.452,.032,brim,64,K.bronze)
  for(let i=0;i<16;i++){
    const a=TAU*i/16
    if(i%4){
      const pin=e.at(0,0,0,half-a,2).at(0,0,1.837)
      pin.tube([0,0,-.063],[0,0,.064],.062,.063,copper,10,K.bronze)
      pin.tube([0,0,.062],[0,0,.076],.053,.046,ink,10,K.enamel)
      pin.oval(0,0,.076,.034,.034,.018,i%2?brim:aqua,i%2?K.gold:K.spark,8,4)
    }
    if(i%2)cross.oval(...vertical(a,1.452,0),.06,.06,.06,i%4===1?aqua:brim,K.spark)
  }
  for(const s of sides){
    forks(o,s)
    pivot(o,s)
    o.tube([0,s*.422,0],[0,s*1.625,0],.033,.039,brass,10,K.bronze)
    for(const [y,h,r,c]of [[.508,.086,.058,copper],[1.341,.157,.084,ink],[1.476,.119,.105,brass],
      [1.581,.088,.124,patina],[1.666,.084,.091,brim]])
      o.tube([0,s*y,0],[0,s*(y+h),0],r,r*.851,c,14,K.bronze)
  }
  // Twin compensating collars on the polarity shaft, with a fine crown.
  lathe(o,[[.044,.683],[.072,.721],[.072,.752],[.058,.758],[.05,.821],
    [.05,1.011],[.065,1.031],[.065,1.061],[.038,1.088]],(_u,v)=>v>.38&&v<.68?blue:brass,K.bronze,16)
  lathe(o,[[.088,1.659],[.133,1.697],[.135,1.728],[.108,1.739],[.067,1.746]],brass,K.bronze,20)
  for(let i=0;i<8;i++){
    const f=n.at(0,1.731,0,i*PI/4)
    f.tri([-.044,0,.093],[.044,0,.093],[0,.096,.078],brim,K.gold)
    // Keep the folded tips just inside the equatorial railing.
    const t=e.at(0,0,0,i*PI/4+PI/8,2).at(0,0,1.84)
    t.tube([0,.065,0],[0,.091,0],.059,.045,brass,8,K.bronze)
    t.tube([0,.085,0],[0,.131,0],.037,.016,white,7,K.lamp)
  }
  o.oval(0,1.793,0,.075,.108,.075,aqua,K.spark,12,6)
  sun(o)
  const spindle=city.moving(o,rotor,false).children[0]
  const sync=()=>{
    const phase=1.155+TAU*((city.studio.hour??14.6)-14.6)/24+(city.studio.u?.clockSec?.value??0)*.064
    spindle.rotation.set(half-obliquity,0,phase,'XYZ')
    spindle.updateMatrixWorld(true)
  }
  sync()
  spindle.onBeforeRender=sync
  city.lamp(o,0,0,0,2.53)
}
