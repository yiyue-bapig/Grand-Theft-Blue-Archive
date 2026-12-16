import {Build,K} from '../geometry'
import {min,max,clamp,mix,PI,TAU,abs,sin,cos,tint,type Pt} from '../math'
import {petal,rosette} from '../ornament'
import {spin,sweep} from './harborForms'

const jade=0x216660,blue=0x25455b,plum=0x55222b,coral=0xb5452b
const copper=0xc29150,bright=0xfbd98e,sea=0x6faba2
const sides=[-1,1]

// A corbel is carved from a continuous stepped board. Drop the middle of the
// lower edge and sweep it back up to meet the adjoining mortises. Square
// blocks alternate the grain direction on the next course.
function arm(g:Build,w:number,color:number){
  const d=g.detail(2)
  const edge=(i:number,rear=false,at=0):Pt=>{
    const t=i/8,u=abs(t*2-1)
    return [w*(t-.5),-.33+.281*u*u*(2-u)+at,rear?-.126:.126]
  }
  for(let i=0;i<8;i++){
    const a=edge(i),b=edge(i+1),x=edge(i,true),y=edge(i+1,true)
    const top=(p:Pt):Pt=>[p[0],.044,p[2]]
    g.quad(a,b,top(b),top(a),color,K.lacquer)
    g.quad(y,x,top(x),top(y),color,K.lacquer)
    g.quad(a,x,y,b,tint(color,.73),K.wood)
    const band=(p:Pt,h:number):Pt=>[p[0],p[1]+h,.132]
    d.quad(band(a,.021),band(b,.021),band(b,.046),band(a,.046),copper,K.bronze)
  }
  for(const s of sides)g.box(s*w*.496,-.063,0,w*.026,.119,.279,copper,K.bronze)
}
export function bracket(g:Build,reach:number,w:number,rich=true){
  const c=g.detail(1),d=g.detail(2)
  c.beam([0,-.829,.026],[0,-.23,reach],.204,.206,plum,K.lacquer)
  c.box(0,-.346,reach*.494,.279,.19,reach+.174,jade,K.lacquer)
  c.box(0,-.357,reach+.103,.264,.198,.047,copper,K.bronze)
  c.box(0,-.315,reach+.128,.179,.094,.021,blue,K.enamel)
  arm(c.at(0,-.141,reach*.709),w,jade)
  for(const s of sides){
    c.box(s*w*.355,-.179,reach*.69,.231,.187,.398,coral,K.wood)
    d.box(s*w*.355,-.158,reach*.69,.239,.036,.404,copper,K.bronze)
  }
  if(rich){
    arm(d.at(0,-.511,.245),w*.662,coral)
    for(const s of sides)d.box(s*w*.204,-.532,.247,.269,.281,.295,blue,K.lacquer)
    for(const s of sides)petal(d,.047*s,-.365,.38,s*.237,-.097,.041,.023,sea,K.enamel)
  }
}

// Match the actual piecewise-linear roof silhouette (including flared
// corners). Keep the timber fascia below the existing ceramic tile ends.
export function cornice(g:Build,width:number,depth:number,curve:number,bells=false){
  const c=g.detail(1),d=g.detail(2)
  const n=width>20?16:10
  const rise=clamp(min(width,depth)/8,.45,1.42)*curve*.83
  const point=(u:number,y:number,z:number):Pt=>{
    const j=clamp(Math.floor(u*n),0,n-1)
    const bend=(k:number)=>rise*(k*2/n-1)**6
    return [width*(u-.5),y+mix(bend(j),bend(j+1),u*n-j),depth/2+z]
  }
  for(let i=0;i<n;i++){
    const a=i/n,b=(i+1)/n
    const rail=(y:number,z:number,w:number,h:number,col:number,k:number)=>{
      c.beam(point(a,y,z),point(b,y,z),w,h,col,k)
    }
    rail(-.399,-.142,.336,.214,plum,K.lacquer)
    rail(-.438,.016,.037,.052,copper,K.gold)
    rail(-.51,-.274,.203,.087,jade,K.lacquer)
    const steps=Math.ceil(width/n/.456)
    for(let q=0;q<steps;q++){
      const t=(i+(q+.5)/steps)/n
      const [x,y,z]=point(t,-.45,-.122)
      const start:Pt=[.921*x,-.459,z-1.217]
      const end:Pt=[x,y,z]
      d.beam(start,end,.136,.142,q%2?0xa34a36:0x783333,K.wood)
      if(q%2===0)d.box(x,y-.086,z,.126,.122,.06,sea,K.enamel)
    }
  }
  if(!bells)return
  for(const s of sides){
    const [x,y,z]=point(s>0?.981:.019,-.411,-.126),b=d.at(x,y,z)
    b.rod([0,.044,0],[0,-.429,0],.018,plum,K.lacquer,6)
    b.oval(0,-.344,0,.061,.077,.061,bright,K.bronze,8,4)
    spin(b,[[.219,-.761],[.242,-.738],[.236,-.712],[.17,-.642],[.134,-.476],[.089,-.417],[0,-.377]],copper,K.bronze,13)
    b.post(0,-.693,0,.203,.031,jade,14,K.enamel,.18)
    b.rod([0,-.551,0],[0,-.951,0],.022,bright,K.gold,6)
    b.oval(0,-.898,0,.07,.07,.07,blue,K.enamel,8,4)
    b.post(0,-1.279,0,.083,.373,0xbe3930,8,K.cloth,.033)
  }
}

// Front elevation. The brass shoulder straps lap over the lacquer slab,
// carrying a chased corner fitting instead of a flat gold border.
export function surround(g:Build,w:number,h:number){
  const c=g.detail(1),d=g.detail(2)
  for(const s of sides){
    c.bevel(0,s*(h*.5+.058)-.043,-.048,w+.458,.098,.156,plum,K.lacquer,.022)
    c.bevel(0,s*(h*.5+.013)-.013,.006,w+.115,.026,.054,bright,K.gold,.01)
    c.bevel(s*(w*.5+.108),-h*.5-.129,-.039,.174,h+.258,.187,0x155851,K.lacquer,.026)
    d.box(s*(w*.5+.11),-h*.5-.09,.059,.036,h+.18,.015,copper,K.gold)
    for(const k of sides){
      const f=d.at(s*(w*.5+.104),k*(h*.5+.031),.072)
      f.bevel(0,-.108,0,.261,.216,.059,copper,K.bronze,.021)
      f.tube([0,0,.028],[0,0,.059],.082,.067,blue,10,K.enamel)
      f.oval(0,0,.059,.047,.047,.028,bright,K.gold,8,4)
      for(const i of [-1,1])petal(f,.145*s,.023*i,.006,.22*s,.071*i,.042,.036,copper,K.bronze)
    }
  }
}

export function canopy(g:Build,w:number,drop:number,col:number){
  const c=g.detail(1),d=g.detail(2)
  // The fabric is pulled to a series of hooks. Gold piping uses exactly
  // the same samples as the folds to keep grazing views from tearing.
  const v=(t:number,p:number,off=0):Pt=>{
    const a=sin(PI*t),a2=sin(PI*3*t),pleat=sin(TAU*6*t+.05)
    return [w*(t-.5),-drop*(.195+.805*a**.78)*p-.051*a2*p,
      (.054+.057*p)*pleat+.137*a*p+off]
  }
  const stitches=36
  for(let j=0;j<stitches;j++){
    const a=j/stitches,b=(j+1)/stitches
    const levels=[0,.34,.815,.887,.967,1]
    for(let i=0;i<levels.length-1;i++){
      const y=levels[i],z=levels[i+1]
      const gilt=i===2||i===4
      c.quad(v(a,y),v(a,z),v(b,z),v(b,y),gilt?copper:col,gilt?K.bronze:K.cloth,[[a,1-y],[a,1-z],[b,1-z],[b,1-y]])
    }
  }
  c.rod([-w*.519,0,0],[w*.519,0,0],.051,plum,K.lacquer,7)
  for(const s of sides){
    const f=d.at(s*w*.488,-drop*.17,.097)
    f.oval(0,.04,0,.105,.081,.057,copper,K.bronze)
    f.rod([0,.046,0],[0,-.257,.038],.016,bright,K.cloth)
    f.post(0,-.568,.038,.076,.338,0xb4402f,9,K.cloth,.034)
    f.post(0,-.313,.038,.054,.049,copper,9,K.bronze)
  }
}

export function plinth(g:Build,w:number,h:number){
  const c=g.detail(1),d=g.detail(2)
  for(const [y,size,depth,col]of [[.04,.087,.067,0x918e89],[.134,.048,.089,0xe1dfcd],[.822,.055,.096,0x908c81],[.894,.074,.125,0xe3dcce]]){
    c.bevel(0,h*y,.004,w,h*size,depth,col,K.carving,.018)
  }
  const n=max(1,Math.floor(w/2.57)),span=w/n
  for(let j=0;j<n;j++){
    const f=d.at((j+.5-n/2)*span,h*.503,.047)
    f.bevel(0,-h*.219,-.032,span-.101,h*.442,.084,0xb1b0ac,K.ashlar,.036)
    for(const side of sides){
      f.box(0,h*.174*side,.019,span-.331,.032,.041,0xddd5c7,K.carving)
      f.box((span*.5-.165)*side,-h*.172,.019,.032,h*.351,.041,0xddd5c7,K.carving)
    }
    if(j%2===0){
      rosette(f.at(0,0,.04),0xb8ac95,min(h*.16,.294),.025)
      for(const s of sides)petal(f,s*.297,0,.051,s*(span*.339-.29),.045,.052,.031,0xede8d8,K.carving)
    }
  }
}

// A low relief of interlocked cloud curls. The empty area around the
// ornament is deliberate so the gilding reads against vermilion from afar.
export function cloudBand(g:Build,w:number,h:number){
  const c=g.detail(1),d=g.detail(2)
  c.bevel(0,-h*.5,0,w,h,.134,jade,K.lacquer,.027)
  for(const s of sides)c.box(0,s*h*.437-.019,.079,w+.026,.041,.058,copper,K.bronze)
  for(const s of sides){
    const f=d.at(s*w*.224,0,.084)
    sweep(f,t=>{
      const a=PI*2.12*t-.063,r=h*(.301-.229*t)
      return [s*r*cos(a),r*sin(a),0]
    },13,.022,copper,K.gold,4)
    petal(f,-s*.144,0,.012,-s*w*.142,-.063,h*.075,.029,sea,K.enamel)
    petal(f,s*.184,.009,.012,s*w*.159,.036,h*.082,.03,sea,K.enamel)
  }
  rosette(d.at(0,0,.079),bright,h*.282,.009)
}
