import type {City} from '../city'
import {Build,K,signUV} from '../geometry'
import {sides,lantern} from '../craft'
import {column} from '../roofs'
import {rosette,petal} from '../ornament'
import {spin,sweep,grid,roundel} from './harborForms'
import {abacus,exhibit} from './chamberCases'
import {galleryDetails} from './chamberGallery'
import {canopy} from './chamberCornice'
import {TAU,PI,half,cos,sin,mix,tint,random,ring,blend,type XZ,type Pt} from '../math'

const gold=0xf2c375,bronze=0xbd8742,ink=0x242938,paper=0xffedce,
  timber=0x743b2c,rosewood=0x532323,red=0x9c3426,jade=0x175e5a,slate=0x254b54
const titles=['山海经','鉴玉录','草木谱','茶经','百味谱']
const phrases=['珍藏清册','青玉双环','玄武商会']
const boardY=.871

// Fine inlays follow the outline of the drawing. Joint offsets use the
// neighboring tangents so the line keeps its width through steep turns.
function stroke(f:Build,path:XZ[],z:number,col:number,w:number,kind:number=K.gold){
  const strips=path.map(([x,y],i)=>{
    const a=path[i-1]??path[i],b=path[i+1]??path[i]
    const n=w*.5/(Math.hypot(b[1]-a[1],b[0]-a[0])||1)
    const dx=n*(b[1]-a[1]),dy=n*(a[0]-b[0])
    return [[x+dx,y+dy,z],[x-dx,y-dy,z]] as Pt[]
  })
  for(let j=1;j<strips.length;j++){
    const a=strips[j-1],b=strips[j]
    f.quad(a[0],a[1],b[1],b[0],col,kind)
  }
}
function surface(f:Build,x:number,y:number,z:number,w:number,h:number,c:number,k:number=K.cloth){
  f.quad([x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z],c,k,[[0,0],[w,0],[w,h],[0,h]])
}
function scroll(f:Build,x:number,y:number,z:number,r:number,side:number,color=gold){
  const path:XZ[]=[]
  for(let n=0;n<=20;n++){
    const t=n/20,a=.65+t*TAU*1.14
    const length=r*(1.14-.99*t)
    path.push([x+side*length*cos(a),y+length*sin(a)])
  }
  stroke(f,path,z,color,r*.122)
}

// The screen uses low-relief overlapping mineral washes. A broken gold contour
// on each crest reads from the carpet and the fine strata appear at the desk.
function crane(f:Build,x:number,y:number,scale:number,side:number,wing:number){
  const slope=.186*sin(x*1.073)
  const pt=(u:number,v:number,z=0):Pt=>[x+side*(u-v*slope)*scale,y+(v+u*slope)*scale,.394+z]
  const line=(p:XZ[],color:number,width:number,z=0)=>{
    stroke(f,p.map(([u,v])=>{
      const [a,b]=pt(u,v)
      return [a,b]
    }),.394+z,color,width*scale,K.cloth)
  }
  const belly=0xfff9e8
  line([[-1.22,-.119],[-.711,-.086],[-.201,.001]],ink,.025)
  line([[-1.141,-.217],[-.966,-.183],[-.65,-.126],[-.244,-.04]],ink,.021)
  line([[-1.271,-.148],[-1.223,-.116],[-1.29,-.097]],ink,.013)
  for(let n=0;n<2;n++){
    const sign=n===0?wing:-wing,extent=sign*(n?.786:1.073)
    const curve=(t:number,v:number,z=0):Pt=>{
      const front=.082-.514*t+.273*sin(t*PI)
      const depth=.309+.189*sin(t*PI)-.211*t*t
      return pt(front-v*depth,extent*(t-.089*sin(t*TAU)-.173*v*(1-t)),.004+n*.009+z)
    }
    const face=n===0?belly:0xe7e3cd
    for(let j=0;j<13;j++){
      const a=j/13,b=(j+1)/13
      f.quad(curve(a,0),curve(b,0),curve(b,.736),curve(a,.736),face,K.cloth)
      const out=curve(b+.038+.037*a,1.13+.189*a,.002)
      const col=j<4?0xc4c9be:0x29303d
      const tip=curve(b+.079,1.36+.188*a,.003)
      f.tri(curve(a,.712,.001),curve(b,.712,.001),out,col,K.cloth)
      f.tri(curve(b,.712,.001),out,tip,tint(col,1.297),K.cloth)
      f.tri(curve(a,.469,.004),curve(b,.522,.004),curve(b,.753,.004),0xb8a99a,K.cloth)
    }
  }
  for(let j=0;j<13;j++){
    const t=j/13,q=(v:number,s:number)=>pt(-.592+.934*v,.043*v+s*.127*sin(v*PI),.029)
    if(j===0)f.tri(q(0,0),q(1/13,-1),q(1/13,1),belly,K.cloth)
    else if(j===12)f.tri(q(t,-1),q(1,0),q(t,1),belly,K.cloth)
    else f.quad(q(t,-1),q(t+1/13,-1),q(t+1/13,1),q(t,1),belly,K.cloth)
  }
  line([[-.586,-.035],[-.38,-.046],[-.179,-.018]],0xafa48c,.033,.031)
  line([[.081,.018],[.217,.083],[.418,.196],[.567,.254],[.706,.248]],belly,.104,.033)
  line([[.217,.031],[.46,.171],[.553,.194],[.681,.208]],0x353844,.027,.038)
  f.tri(pt(.68,.272,.039),pt(.688,.231,.039),pt(1.036,.252,.039),0x5c432b,K.cloth)
  f.tri(pt(.497,.284,.042),pt(.599,.354,.042),pt(.704,.292,.042),0xce4336,K.lacquer)
  line([[.606,.259],[.637,.256]],ink,.029,.043)
}

// Silhouettes on the nearest ridge. Each branch is a tapered brush stroke,
// and each crown is painted in overlapping fans with gold-edged needles.
function pine(g:Build,x:number,y:number,h:number,sign:number){
  const rng=random(Math.abs(Math.floor(x*101)))
  const local=(a:number,b:number):XZ=>[x+sign*a*h,y+b*h]
  const stem=(t:number):XZ=>local(.174*t+.058*sin(10.25*t),t)
  const leaf=(x:number,y:number,r:number,z:number,col:number)=>{
    const p=(t:number,w:number):Pt=>[x+r*(2*t-1),y+r*w,z]
    const edge:XZ[]=[]
    for(let i=0;i<=16;i++){
      const t=i/16
      const level=.072+.45*sin(t*PI)**.667+.131*rng()
      const a=p(t,level)
      edge.push([a[0],a[1]])
      if(i>0){
        const b=edge[i-1]
        g.quad(p(t-.0625,.045),[b[0],b[1],z],a,p(t,.037),col,K.cloth)
      }
    }
    stroke(g,edge,z+.002,0xdfae69,.012)
    for(let i=2;i<16;i+=2){
      const b=edge[i]
      g.tri(p(.442,.011),p(.531,.038),[b[0],b[1],z+.008],0x56857a,K.cloth)
    }
  }
  const trunk=0x342e32
  for(let j=0;j<10;j++)stroke(g,[stem(j/10),stem((j+1)/10)],.381,trunk,h*(.041-.003*j))
  for(let j=0;j<6;j++){
    const t=.252+.119*j,u=(j%2===0?1:-1)*(.379-.152*t)
    const [a,b]=stem(t),ex=a+u*h,ey=b+(.049+rng()*.061)*h
    stroke(g,[[a,b],[a+u*h*.34,b+.011*h],[ex,ey+.024*h]],.382,trunk,.021*h)
    for(let i=0;i<3;i++){
      const r=(.099+rng()*.069)*h
      leaf(ex+r*(i-1)*.682,ey+(i%2)*r*.343,r,.386+j*.014+i*.004,i===1?0x275c51:0x133d3c)
    }
  }
  const top=stem(1)
  leaf(top[0],top[1]-.024*h,.161*h,.476,0x1c504a)
}
function landscape(g:Build){
  const f=g.at(0,.331,-9.396).detail(1),d=f.detail(2),s=f.detail(3)
  f.bevel(0,0,0,14.79,6.932,.173,rosewood,K.lacquer,.05)
  surface(f,0,.191,.098,14.395,6.522,paper)
  f.quad([-7.084,.356,.118],[7.084,.356,.118],[7.084,6.568,.118],[-7.084,6.568,.118],0xf4c585,K.cloth,
    undefined,undefined,[0xf1ad67,0xe8b074,0xffe9b9,0xfbe4b4])
  const sun=f.at(2.952,4.78,.136)
  sun.tube([0,0,0],[0,0,.029],1.09,1.089,0xcb503a,42,K.lacquer)
  roundel(sun.detail(2).at(0,0,.029),1.114,.021,gold,K.gold,52)
  for(let k=0;k<19;k++){
    const a=.254+k*.147
    const p=(h:number):Pt=>[h*cos(a),h*sin(a),.041]
    sun.detail(2).rod(p(1.17),p(k%2===0?1.357:1.268),.012,gold,K.gold,4)
  }
  for(let i=0;i<8;i++){
    const a=i*.814,x=-4.61+sin(a)*1.331+4.56*(i%3),y=5.796-.385*(i%4)
    const len=1.528+.52*cos(a)
    const mist=(t:number):XZ=>[x+(t-.5)*len,y+.067*sin(6.28*t+a)+.024*cos(t*9)]
    stroke(d,Array.from({length:19},(_,n)=>mist(n/18)),.184,0xf7e2b5,.029,K.enamel)
    stroke(d,Array.from({length:13},(_,n)=>{
      const [x,y]=mist(n/17)
      return [x-.141,y-.082]
    }),.186,0xe7b264,.021)
    const p=mist(1)
    scroll(s,p[0]-.067,p[1]-.076,.188,.097,1,0xf9d296)
  }
  const rng=random(1131)
  const peaks=(x:number,n:number)=>{
    const v=(x+.835*n)
    return Math.exp(-((v+3.916)**2)/3.67)*1.392+Math.exp(-((v-5.44)**2)/2.27)*1.826+
      .362*sin(v*2.111)+.151*cos(v*4.13)+.112*sin(v*6.584)
  }
  for(let j=0;j<5;j++){
    const z=.211+j*.036
    const color=[0xb29f79,0x829685,0x427c79,0x24595e,0x173e46][j]
    const size=133
    const p=(i:number):Pt=>{
      const u=i/size,x=14.17*(u-.5)
      const y=3.131-.55*j+peaks(x,j)*(.922-.082*j)+.127*rng()+.063*sin(u*TAU*37)
      return [x,Math.max(.567,y),z]
    }
    const ridge:XZ[]=[]
    let a=p(0)
    for(let i=0;i<size;i++){
      const b=p(i+1)
      ridge.push([a[0],a[1]])
      const light=blend(color,0xeccc91,j<3?.74:.36)
      f.quad([a[0],.337,z],[b[0],.337,z],b,a,color,K.cloth,undefined,undefined,[light,light,color,color])
      if(a[1]-b[1]>.034){
        const base:Pt=[a[0]-.132-rng()*.351,a[1]-.21-rng()*.44,z+.002]
        d.tri(a,b,base,tint(color,.923),K.cloth,undefined,undefined,[tint(color,1.155),tint(color,1.104),color])
      }
      if(i%6===0){
        const yy=.54+rng()*Math.max(.02,a[1]-.953)
        const q=s.at(a[0],yy,z+.009)
        q.tri([-.083,0,0],[.227,.031,0],[.283,.009,0],tint(color,1.173),K.cloth)
      }
      a=b
    }
    ridge.push([a[0],a[1]])
    stroke(d,ridge,z+.011,j<2?0xffdb8a:gold,.029)
  }
  // Narrow gold meanders set into the low foreground, with unpainted water.
  for(let j=0;j<13;j++){
    const x=-5.89+j*.962,a=j*.517
    const line:XZ[]=Array.from({length:22},(_,i)=>[x+.056*i,.517+.23*sin(a)+.081*sin(i*.316+a)])
    stroke(d,line,.382,0xd8ab63,.022)
  }
  for(const [x,y,r,k,v] of [[-2.197,4.997,.837,1,1],[-1.11,4.223,.523,1,-1],[.31,5.415,.476,1,1],
    [3.672,5.482,.375,-1,1],[2.17,4.395,.708,-1,-1]])crane(d,x,y,r,k,v)
  pine(s,-5.326,.624,1.93,1)
  pine(s,-3.904,.512,1.026,1)
  pine(s,5.014,.548,1.633,-1)
  pine(s,4.032,.54,.822,-1)
  // Side grooves are behind the artwork so the cranes read uninterrupted.
  for(const k of sides){
    f.bevel(k*7.287,.036,.196,.235,6.76,.334,timber,K.lacquer,.036)
    f.bevel(0,k<0?.114:6.595,.213,14.801,.235,.432,rosewood,K.lacquer,.059)
    d.bevel(0,k<0?.31:6.538,.415,14.511,.06,.062,gold,K.bronze,.018)
    d.bevel(k*7.107,.304,.41,.064,6.279,.046,gold,K.bronze,.018)
    for(const h of [.763,6.066]){
      const u=d.at(6.674*k,h,.448)
      rosette(u,gold,.198,.016)
      scroll(u,-k*.37,0,.015,.147,k)
      u.bevel(.382*k,-.247,.013,.033,.531,.034,gold,K.gold,.011)
    }
    const a=f.at(6.331*k,3.395,.467)
    a.bevel(0,0,0,.667,2.719,.068,slate,K.lacquer,.025)
    a.sign(0,.057,.04,.585,2.597,k<0?'清雅聚琳琅':'珍奇藏山海',0xffdd96,slate,'vertical')
  }
  for(const x of [-5.731,5.731])d.bevel(x,.368,.157,.024,6.147,.026,0xa47642,K.bronze,.008)
  f.collider(0,0,.062,14.76,6.829,.241,'wall','wood')
}

// The two-sided silk panels carry a small relief of a flowering branch.
// Cream and rose petals are folded around a lacquered centre, with a second
// whorl offset so the outer layer still catches light between them.
function blossom(g:Build,x:number,y:number,r:number,seed:number){
  const f=g.at(x,y,.049)
  for(let j=0;j<2;j++){
    const l=(j===0?1:.706)*r,count=j===0?7:5
    for(let i=0;i<count;i++){
      const a=TAU*i/count+seed+.367*j
      petal(f,0,0,j*.022,l*cos(a),l*sin(a),.295*l,.028,
        j===0?0xffefe2:seed>0?0xef9b85:0xf4b08b,K.enamel,.006*cos(3*a))
    }
  }
  f.tube([0,0,.026],[0,0,.062],.221*r,.167*r,gold,7,K.gold)
  for(let i=0;i<6;i++){
    const a=i*TAU/6
    f.tri([0,0,.053],[.43*r*cos(a),.43*r*sin(a),.049],
      [.31*r*cos(a+.39),.31*r*sin(a+.39),.049],bronze,K.bronze)
  }
}

function paperScreen(g:Build,w:number,h:number,side:number){
  const f=g.detail(1),d=f.detail(2)
  f.bevel(0,0,0,w,h,.137,0xe5cca3,K.cloth,.025)
  for(const k of sides){
    f.bevel(k*(w*.5-.082),0,0,.166,h+.082,.225,rosewood,K.lacquer,.027)
    f.bevel(k*(w*.5-.181),0,.168*side,.565,.129,.542,timber,K.lacquer,.037)
    f.bevel(k*(w*.5-.192),.127,.068*side,.382,.187,.318,bronze,K.bronze,.047)
    const cap=d.at(k*(w*.5-.082),h+.044)
    spin(cap,[[.114,0],[.116,.052],[.061,.089],[.077,.142],[.068,.171],[0,.246]],bronze,K.bronze,10)
  }
  for(const y of [.055,h-.095,.731,3.541])f.bevel(0,y,0,w,.093,.207,timber,K.lacquer,.012)
  for(let i=-2;i<=2;i++)f.bevel(i*w/6,0,0,.061,h,.181,rosewood,K.lacquer,.011)
  for(const k of sides){
    const q=d.at(0,0,k*.087,k>0?0:PI),small=q.detail(3)
    for(let j=0;j<6;j++){
      const x=w*((j+.5)/6-.5)
      for(const a of sides){
        q.box(x+a*.351,.813,0,.023,2.713,.025,timber,K.wood)
        for(const y of [.434,3.786]){
          const p=(b:number,c:number):XZ=>[x+a*b,y+c]
          stroke(q,[p(0,.161),p(.297,0),p(0,-.161)],.012,bronze,.033)
        }
      }
      q.box(x,.919,0,.871,.032,.029,timber,K.wood)
      q.box(x,3.407,0,.871,.032,.029,timber,K.wood)
      const height=1.664+.417*sin(j*3+1.34)
      const stem=(t:number):XZ=>[x-.241+.421*t+.047*sin(t*5),.947+.213*t+height*t]
      stroke(small,Array.from({length:13},(_,i)=>stem(i/12)),.021,0x526f52,.031,K.cloth)
      const t=stem(1)
      blossom(small,t[0],t[1],.153,j-2.11)
      const a=stem(.61),b=stem(.72)
      stroke(small,[a,[a[0]-.127,b[1]-.033],[x-.203,b[1]+.182]],.023,0x506740,.019,K.cloth)
      blossom(small,x-.203,b[1]+.182,.103,-j)
      for(let i=2;i<8;i++){
        const [u,v]=stem(i/8),sg=i%2?1:-1
        const dx=sg*(.155+.077*cos(i)),dy=.168+.129*sin(i)
        petal(small,u,v,.026,dx,dy,.054,.023,0x416c5a,K.enamel)
        stroke(small,[[u,v],[u+.455*dx,v+.455*dy],[u+.828*dx,v+.828*dy]],.05,0xcfb46f,.007)
      }
      for(const y of [.434,3.786]){
        const u=small.at(x,y,.026)
        petal(u,0,-.084,0,0,.168,.051,.019,0x41746a,K.enamel)
        for(const v of sides)petal(u,.062*v,0,0,.116*v,0,.021,.012,bronze,K.gold)
      }
    }
  }
  f.collider(0,0,0,w,h,.148,'wall','wood')
}

function vase(g:Build,x:number,y:number,z:number,r:number,h:number,col:number=jade,flowers=false){
  const q=g.at(x,y,z),d=q.detail(3),n=r>.31?30:flowers?24:r<.18?16:12
  const body:[number,number,number?][]=[
    [.49,0,bronze],[.52,.051,bronze],[.436,.083],[.589,.151],[.872,.308],
    [1,.478],[.974,.562],[.822,.667],[.433,.761],[.326,.818],[.33,.928],
    [.452,.981],[.469,1,gold],[.393,.999,bronze],[.312,.947],[.298,.88,0x163d42]
  ]
  spin(q,body.map(([a,b,c])=>[a*r,b*h,c]),col,K.enamel,n)
  q.post(0,.887*h,0,.296*r,.006,0x182d34,n,K.enamel)
  for(const [v,s]of [[.501,1],[.919,.346]])d.tube([0,h*v,0],[0,h*(v+.019),0],s*r,s*r,gold,n,K.bronze,false)
  for(let i=0;i<n;i+=2){
    const f=d.at(0,.217*h,0,TAU*i/n)
    f.quad([0,0,.71*r],[-r*.167,h*.103,.876*r],[0,.262*h,1.009*r],[r*.167,.103*h,.876*r],bronze,K.bronze)
    f.tri([-.061*r,.12*h,.918*r],[.061*r,.12*h,.918*r],[0,.249*h,1.021*r],0xe7d7aa,K.enamel)
  }
  if(!flowers)return
  // Gold and celadon lappets follow the receding shoulder. The inlay is
  // subdivided along the same profile as the ceramic to avoid clipping.
  for(let i=0;i<n;i+=2){
    const a=i*TAU/n,shade=i%4===0?0xffd990:0xe5bf76
    const point=(k:number,j:number):Pt=>{
      const [rad,t]=body[6+j],angle=a+TAU/n*k*[.907,.664,.513,.036][j]
      const l=rad*r+.003
      return [l*sin(angle),t*h,l*cos(angle)]
    }
    for(const k of sides)for(let j=0;j<3;j++){
      d.quad(point(k,j),point(k,j+1),point(.82*k,j+1),point(.82*k,j),shade,K.bronze)
      d.quad(point(0,j),point(.35*k,j),point(.35*k,j+1),point(0,j+1),0x92bdaf,K.enamel)
    }
  }
  spin(d,[[.865*r,.627*h],[.911*r,.617*h],[.93*r,.603*h],[.887*r,.592*h]],bronze,K.bronze,n)
  // Winter plum blossom in the two large entry vases and on the main desk.
  for(let j=0;j<4;j++){
    const a=j*2.356+q.x
    const base=q.at(0,h*.91,0,a),height=r*(2.13+sin(j*1.11)*.938)
    const curve=(t:number):Pt=>[r*(t+.849*t*t-.143*sin(7*t)),height*t,r*.29*sin(6*t)]
    sweep(base,curve,8,t=>r*(.052-.044*t),0x553324,K.bark,5)
    for(let i=1;i<=4;i++){
      const p=curve(.298+.161*i),v=i%2?.561:-.491
      const end:Pt=[p[0]+r*v,p[1]+r*(.383+.163*sin(a+i)),p[2]+.138*r]
      base.rod(p,end,r*.018,0x633528,K.bark,4)
      const small=base.at(...end,-a).detail(3)
      for(let k=0;k<5;k++){
        const t=k*TAU/5
        petal(small,0,0,0,.193*r*cos(t),.193*r*sin(t),.078*r,.034*r,i===3?0xffc1ae:0xffede3,K.cloth)
      }
      small.tube([0,0,.016*r],[0,0,.047*r],.052*r,.037*r,0xffad55,6,K.gold,false)
    }
  }
}

// A thread-bound volume seen on edge. Separate leaves, a bowed spine,
// two gold tooling bands, a cloth bookmark and a narrow silk title slip.
function volume(g:Build,x:number,w:number,h:number,c:number,slant:number,i:number,label:boolean){
  const f=g.detail(2),s=g.detail(3),D=.336
  const p=(a:number,t:number,z:number):Pt=>[x+a*w+t*slant,h*t,z]
  const v=(t:number,j:number):Pt=>p(.5*cos(t*PI),j,D+.037*sin(t*PI))
  const edge=tint(c,.68)
  for(let j=0;j<4;j++){
    const a=j/4,b=(j+1)/4
    f.quad(v(a,0),v(b,0),v(b,1),v(a,1),tint(c,.842+.193*sin((a+.122)*PI)),K.cloth)
  }
  for(const k of sides){
    f.quad(p(.5*k,0,0),p(.5*k,0,D),p(.5*k,1,D),p(.5*k,1,0),edge,K.cloth)
  }
  f.quad(p(-.5,1,0),p(.5,1,0),v(0,1),v(1,1),0xe3cca0,K.cloth)
  // The rolled cloth continues over the head of the spine.
  s.quad(v(0,1),v(.25,1),v(.5,1),v(.75,1),c,K.cloth)
  s.tri(v(.75,1),v(1,1),v(0,1),c,K.cloth)
  for(const v of [.136,.786]){
    const strip=(a:number,b:number)=>p(a,b,.377)
    s.quad(strip(-.463,v),strip(.463,v),strip(.463,v+.036),strip(-.463,v+.036),gold,K.bronze)
  }
  if(label){
    const x0=x+slant*.56
    s.sign(x0,h*.308,.379,w*.614,h*.44,titles[i%titles.length],ink,paper,'vertical')
  }else if(i%3===0){
    s.quad(p(-.139,.871,.376),p(.164,.871,.376),p(.176,.523,.385),p(-.057,.567,.388),0xdca451,K.cloth)
  }
}

function folio(g:Build,width:number,shade:number,thickness=.098,openBack=false){
  const d=g.detail(2),s=g.detail(3),a=width/2,b=.395
  const top=thickness
  const pages=0xe6cf99
  d.box(0,.007,b/2,width-.026,top-.017,b-.024,pages,K.cloth)
  for(const y of [.002,top-.009]){
    d.quad([-a,y,0],[-a,y,b],[a,y,b],[a,y,0],shade,K.cloth)
    surface(d,0,y-.004,b,width,.01,shade)
  }
  for(const i of sides)d.quad([i*a,0,0],[i*a,.002,b],[i*a,top,b],[i*a,top,0],shade,K.cloth)
  for(let j=0;j<5;j++){
    const x=(j-2)*width*.191
    s.quad([x-.008,.006,b+.004],[x+.008,.006,b+.004],[x+.008,top-.004,b+.004],[x-.008,top-.004,b+.004],0x905636,K.cloth)
    s.flat(x,top-.006,b-.033,.014,.067,0xc19d68,K.cloth)
  }
  s.flat(0,top-.006,b-.065,.797*width,.011,0xa98f5e,K.cloth)
  s.flat(width*.311,top-.005,.207,.089,.208,paper,K.cloth)
  surface(s,0,top*.381,b-.011,width-.046,.005,0x9a6e48)
  if(openBack){
    const rear=s.at(0,0,0,PI)
    for(const y of [.002,top-.009])surface(rear,0,y-.004,0,width,.01,shade)
    for(let j=0;j<4;j++)surface(rear,0,top*(.223+.166*j),-.011,width-.031,.003,0xc2a06e)
    for(const k of sides){
      surface(rear,k*a*.897,0,.001,width*.083,top-.005,shade)
      surface(rear,k*a*.897,top*.143,.002,width*.031,top*.711,bronze,K.bronze)
    }
  }
}

function collection(g:Build,width:number,index:number){
  const rng=random(5837+Math.round(g.x*65+g.z))
  const f=g.detail(1),d=g.detail(2),s=g.detail(3),unit=width/4
  const hues=[0x216d6f,0x315367,0x34446b,0xb14e2b,0x965339,0xb5813b,0x407464,0x923d32]
  const color=()=>hues[Math.floor(rng()*hues.length)]
  // Keep the back stop, then cover the doors and projecting shelf lip so
  // the reader cannot lean right through the books at eye level.
  g.collider(0,0,-.26,width,4.87,.498,'prop','wood')
  g.collider(0,0,.147,width,4.843,.324,'prop','wood')
  f.bevel(0,0,-.39,width,4.868,.184,0x432222,K.lacquer,.021)
  f.bevel(0,.063,-.051,width,.531,.652,timber,K.lacquer,.032)
  f.bevel(0,.012,-.031,width+.037,.111,.689,rosewood,K.wood,.027)
  for(let i=0;i<6;i++){
    const y=.591+i*.695
    f.bevel(0,y,-.026,width,.097,.629,0x965438,K.lacquer,.015)
    surface(d,0,y+.033,.292,width,.019,bronze,K.gold)
    for(let j=0;j<4;j++){
      const a=(j-1.5)*unit
      const q=d.at(a,y+.098,-.176)
      const id=i*4+j+index*3
      if(i===1&&j===index%4||i===3&&j===(index+1)%4){
        exhibit(q.at(0,0,.198),i===1?index%2:2,true)
      }else if(i===2&&j===index%3||i===4&&j===(index+2)%4){
        vase(q,0,0,.199,.198,.545,(j+i)%2?0x538b80:0xb04c34)
      }else if(id%9===0){
        // Scroll ends, ivory dowels and a red silk tie.
        for(let v=0;v<3;v++){
          const x=(v-1)*.242
          q.tube([x,.111,0],[x,.111,.444],.109,.109,v===0?0xd5b981:paper,13,K.cloth)
          q.tube([x,.111,.443],[x,.111,.489],.043,.047,bronze,9,K.bronze)
          q.tube([x,.111,.239],[x,.111,.306],.111,.111,red,13,K.lacquer,false)
          const detail=q.detail(3).at(x,.111,.447)
          const spiral:XZ[]=Array.from({length:18},(_,b)=>{
            const t=b/17,angle=t*TAU*1.37
            return [cos(angle)*(.049+t*.047),sin(angle)*(.049+t*.047)]
          })
          stroke(detail,spiral,0,0xb98b58,.007,K.cloth)
        }
      }else if(id%3===1){
        const n=2+Math.floor(rng()*3)
        for(let b=0;b<n;b++){
          const v=q.at((rng()-.5)*.121,b*.106,.046*rng(),(rng()-.5)*.103)
          folio(v,.721+.117*rng(),color(),.106)
          if(b===n-1){
            const a=.168+v.x*.001
            v.quad([a,.102,.298],[a+.042,.102,.298],[a+.036,.098,.461],[a,.098,.461],red,K.cloth)
            v.quad([a,.098,.461],[a+.036,.098,.461],[a+.033,-.016,.46],[a,-.036,.46],red,K.cloth)
          }
        }
      }else{
        const n=4+Math.floor(rng()*3),spacing=.152
        const start=-n*.5*spacing+.083-.038
        for(let b=0;b<n;b++){
          const lean=b===n-1&&id%2===0?.101:0
          const width=.123+rng()*.023,height=.382+.159*rng()
          volume(q.at(0,0,.021+rng()*.058),start+b*spacing,width,height,color(),lean,id+b,!lean&&b%3===1)
        }
      }
    }
  }
  for(let i=0;i<=4;i++){
    const x=(i-2)*unit
    f.bevel(x,.037,-.063,.104,4.846,.716,rosewood,K.lacquer,.019)
    d.box(x,.597,.302,.038,4.173,.019,bronze,K.bronze)
    for(const y of [.558,4.672])d.bevel(x,y,.217,.163,.106,.2,0xb07744,K.bronze,.016)
  }
  for(let i=0;i<4;i++){
    const q=d.at((i-1.5)*unit,.327,.282)
    q.bevel(0,-.171,0,unit-.198,.342,.065,0x592e25,K.lacquer,.022)
    surface(q,0,-.121,.037,unit-.328,.241,0x9f5f39,K.wood)
    q.tube([0,0,.044],[0,0,.081],.072,.057,bronze,8,K.bronze)
    roundel(q.detail(3).at(0,-.046,.087),.073,.012,gold,K.gold,10)
  }
  f.bevel(0,4.843,0,width+.133,.126,.841,rosewood,K.lacquer,.041)
  d.bevel(0,4.983,0,width+.207,.081,.867,0x97502b,K.lacquer,.023)
  d.bevel(0,4.961,0,width+.153,.029,.854,bronze,K.bronze,.009)
  // Mount in front of the cornice. Its overhang otherwise hides the top
  // line of type when the reader stands at the foot of the shelf.
  d.bevel(0,4.763,.297,.912,.174,.295,timber,K.lacquer,.019)
  const label=d.at(0,4.654,.466)
  label.bevel(0,0,0,1.072,.433,.136,slate,K.enamel,.046)
  label.sign(0,.043,.071,.971,.355,index%2?'铜器':'古玉',0xf1bd62,0x1d4040,'plaque')
  for(const k of sides){
    const c=s.at(k*(width*.5-.258),4.652,.241)
    scroll(c,0,0,.073,.163,-k)
    c.bevel(0,.086,.03,.485,.061,.083,gold,K.gold,.012)
    const b=label.detail(3).at(k*.58,.231,-.051)
    b.bevel(0,-.069,0,.174,.138,.198,bronze,K.bronze,.029)
    petal(b,k*.042,0,.046,k*.394,.006,.089,.027,gold,K.gold)
    petal(b,k*.051,0,.047,k*.206,-.115,.042,.022,bronze,K.gold)
    petal(b,k*.051,0,.047,k*.206,.115,.042,.022,bronze,K.gold)
  }
}

function curvedLeg(g:Build,sx:number,sz:number,h:number,wide:number){
  const f=g.detail(2)
  const legs=[.042,.095,.115,.152,.208,.315,.48,.68,.795,.918,1]
  const radii=[.74,.791,.76,.671,.55,.563,.624,.704,.869,1.12,.889]
  grid(f,10,legs.length-1,K.lacquer,(i,j)=>{
    const a=i*TAU/10,v=legs[j],r=wide*radii[j]
    const t=Math.max(.115,v)
    const l=wide*(.365-.676*sin(t*PI*1.31)+.413*cos(t*PI*2.38))
    return [[l*sx+r*cos(a),h*v,l*sz+r*sin(a)],[cos(a),.143*sin(2*v*PI),sin(a)],rosewood,r*a,h*v]
  })
  const foot=f.at(wide*.326*sx,0,wide*.326*sz)
  spin(foot,[[.859*wide,0],[.915*wide,h*.027],[.98*wide,h*.069],[.922*wide,h*.097],
    [.779*wide,h*.109],[.706*wide,h*.109]],bronze,K.bronze,10)
  foot.detail(3).plate(ring(0,0,wide*1.126,10),.003,0x4d251f,K.wood)
}
function apron(g:Build,w:number,h:number){
  const f=g.detail(2),n=28
  const p=(i:number,k:number,off=0):Pt=>{
    const t=i/n,v=Math.abs(t-.5)*2
    const sag=.113+.044*cos(t*PI*6)+.213*v**7+.026*cos(t*PI*16)*v**5
    return [(t-.5)*w,h-k*sag,off]
  }
  const path:XZ[]=[]
  for(let i=0;i<n;i++){
    f.quad(p(i,0),p(i,1),p(i+1,1),p(i+1,0),timber,K.lacquer)
    f.quad(p(i,1),p(i,1,-.051),p(i+1,1,-.051),p(i+1,1),rosewood,K.wood)
    const a=p(i,.846)
    path.push([a[0],a[1]])
  }
  const last=p(n,.846)
  path.push([last[0],last[1]])
  stroke(f,path,.009,bronze,.017)
  for(const k of sides)scroll(f,w*.451*k,h-.097,.012,.066,-k)
}
function desk(g:Build,w:number,d:number){
  const f=g.detail(1),edge=g.detail(2)
  g.collider(0,0,0,w,boardY,d,'prop','wood')
  f.bevel(0,.743,0,w,.128,d,0x87442e,K.lacquer,.038)
  edge.bevel(0,.678,0,w-.138,.083,d-.086,rosewood,K.lacquer,.024)
  edge.bevel(0,.714,0,w-.094,.026,d-.049,bronze,K.bronze,.009)
  for(const x of sides)for(const z of sides)curvedLeg(g.at(x*(w*.5-.183),0,z*(d*.5-.18)),x,z,.707,.102)
  for(const k of sides){
    apron(g.at(0,0,k*(d*.5-.188),k===1?0:PI),w-.359,.692)
    apron(g.at(k*(w*.5-.188),0,0,k*half),d-.359,.692)
    f.bevel(k*(w*.5-.22),.347,0,.083,.073,d-.341,timber,K.lacquer,.02)
    edge.flat(0,boardY+.003,(d/2-.073)*k,w-.117,.012,gold,K.bronze)
    edge.flat(k*(w/2-.073),boardY+.003,0,.012,d-.133,gold,K.bronze)
  }
  if(w>5){
    for(const side of sides){
      const f=edge.at(side*w*.323,0,0)
      f.bevel(0,0,0,.258,.095,d-.206,timber,K.lacquer,.032)
      f.bevel(0,.063,0,.253,.026,d-.231,bronze,K.bronze,.011)
      for(const k of sides){
        const c=f.at(0,.084,k*(d*.5-.292))
        spin(c,[[.097,0],[.116,.046],[.099,.084],[.061,.122],[.066,.212],[.083,.348],
          [.121,.414],[.116,.457],[.083,.514],[.105,.541],[.101,.613]],rosewood,K.lacquer,12)
        for(const [y,r] of [[.065,.116],[.433,.122]])c.tube([0,y,0],[0,y+.023,0],r,r,gold,12,K.bronze,false)
      }
      sweep(f,t=>[0,.323+.311*sin(PI*t),(.5-t)*(d-.568)],18,.039,timber,K.lacquer,8)
      for(const k of sides){
        const u=f.at(k*.04,.484,0,k*half)
        for(const a of sides)scroll(u,.358*a,.019,.006,.083,a)
        petal(u,0,.15,0,.188,0,.045,.039,gold,K.gold)
        petal(u,0,.15,0,-.188,0,.045,.039,gold,K.gold)
      }
    }
  }
}
function cushion(g:Build,w:number,color:number){
  // A stuffed pad, with a gently domed crown and contrasting piping. Keep
  // the centre exactly level with the animation's 48 cm seated contact.
  const profile:[number,number][]=[[.873,.391],[.978,.402],[1,.421],[.997,.435],[.981,.456],[.891,.469],[0,.48]]
  const shaped=(t:number)=>Math.sign(t)*Math.abs(t)**.277
  grid(g,36,profile.length-1,K.cloth,(i,j)=>{
    const a=TAU*i/36,[s,y]=profile[j]
    const x=shaped(cos(a)),z=shaped(sin(a)),slope=Math.min(1,(j-1)/4+.1)
    const edge=[1,1,.928,.57,.184,.047,0][j]
    const dx=x**7*edge,dy=slope,dz=z**7*edge,n=Math.hypot(dx,dy,dz)
    return [[x*s*w/2,y,z*s*.26],[dx/n,dy/n,dz/n],j===2?blend(color,bronze,.742):color,x*s*w*.5,z*s*.26]
  },profile)
}

// A coloured runner for the central sample. The folds turn over the
// lacquered front and rear lips on the same curve before hanging freely.
function runner(g:Build,shade:number){
  const d=g.detail(2)
  d.flat(0,.003,0,1.019,1.315,shade,K.cloth)
  for(const side of sides){
    d.flat(side*.469,.004,0,.021,1.314,gold,K.cloth)
    const edge=d.at(0,0,0,side>0?0:PI)
    const hem=[[-.003,.656],[-.008,.675],[-.029,.693],[-.172,.712],[-.198,.714],[-.264,.725],[-.273,.726]]
    const p=(i:number,j:number):Pt=>{
      const [v,z]=hem[j]
      return [(i/16-.5)*1.019,.006+v-.012*(1-Math.cos(i*1.57))*(j/6),z+.009*sin(i*1.514)*j/6]
    }
    for(let i=0;i<16;i++){
      for(let j=0;j<hem.length-1;j++){
        edge.quad(p(i,j+1),p(i+1,j+1),p(i+1,j),p(i,j),j===3||j===5?gold:shade,K.cloth)
      }
      const [x,y,z]=p(i,6)
      if(i%2===0)edge.tube([x+.03,y+.002,z],[x+.032,y-.072,z+.009],.004,.012,0xdda35c,5,K.cloth,false)
    }
  }
}

function chair(city:City,g:Build,x:number,z:number,yaw:number,w:number,back=false){
  const f=g.at(x,0,z,yaw),d=f.detail(2),m=f.detail(3)
  f.collider(0,0,0,w,.481,.57,'prop','wood').camera=false
  f.detail(1).bevel(0,.321,0,w,.087,.563,rosewood,K.lacquer,.032)
  cushion(d,w-.076,back?0x296968:0x903728)
  d.bevel(0,.376,0,w-.029,.019,.571,bronze,K.bronze,.008)
  for(const a of sides){
    for(const b of sides)curvedLeg(f.at(a*(w*.5-.194),0,b*.153),a,b,.351,.062)
    d.bevel(0,.256,.152*a,w-.271,.069,.073,timber,K.lacquer,.016)
    for(const side of sides){
      const p=m.at(a*(w/2-.259),.289,.192*side,side===1?0:PI)
      petal(p,0,0,0,-.25*a*side,-.026,.029,.014,gold,K.gold)
      scroll(p,-.075*a*side,-.019,.004,.029,-a*side)
    }
  }
  if(back){
    f.collider(0,.48,-.241,w,.46,.08,'rail','wood').camera=false
    const width=(w-.252)*.5
    const crest=(t:number):Pt=>[(t-.5)*width*2,.803+.077*cos(t*TAU*2),-.219]
    sweep(d,crest,36,.052,timber,K.lacquer,10)
    for(const k of sides){
      const fin=d.at(k*width,.805,-.219)
      spin(fin,[[.041,0],[.073,.039],[.076,.088],[.066,.113],[.044,.127],
        [.069,.163],[.051,.194],[0,.245]],bronze,K.bronze,12)
      d.tube(crest(.5+k*.456),crest(.5+k*.473),.059,.059,gold,12,K.gold,false)
    }
    for(let i=-4;i<=4;i++){
      if(i===0)continue
      const a=i/4
      const h=crest(.5+a*.5)[1]
      sweep(d,t=>[width*a+.037*sin(t*PI*2),mix(.385,h,t),-.221],6,.032,rosewood,K.lacquer,6)
    }
    d.bevel(0,.431,-.218,.446,.428,.082,jade,K.enamel,.038)
    for(const k of sides){
      const face=m.at(0,.648,-.218+k*.039,k===1?0:PI)
      rosette(face,gold,.156,.002)
      roundel(face,.164,.008,bronze,K.bronze,18)
    }
  }
  // The dais seat is 1.79 m behind the large desk. At .92 m the old
  // stand-up target clipped its edge, so use the center of the leg space.
  city.action(f,'sit','坐下',[0,.48,.102],0,[0,0,back?.636:.92],1.92)
}

function writing(g:Build,x:number,y:number,z:number,w:number,h:number,text:string){
  const slot=g.geo.atlas.slot(text,0x252627,-1,'text')
  const [u0,v0,u1,v1]=signUV(slot)
  // Leave a transparent gutter to protect the white paper from neighbouring
  // atlas cells whose backgrounds are opaque vermilion or jade.
  g.quad([x-w/2,y,z+h/2],[x+w/2,y,z+h/2],[x+w/2,y,z-h/2],[x-w/2,y,z-h/2],0xffffff,K.sign,
    [[u0,v1],[u1,v1],[u1,v0],[u0,v0]])
}
function letter(g:Build,large:boolean,index:number){
  const f=g.detail(2),s=g.detail(3)
  const w=large?2.029:.893,d=large?.894:.587
  f.flat(0,.002,0,w+.052,d+.039,0x382621,K.lacquer)
  const rise=(t:number)=>.009+(large?.089:.018)*Math.abs(2*t-1)**12
  const pos=(t:number,k:number):Pt=>[(t-.5)*w,rise(t),k*d*.5]
  for(let i=0;i<24;i++){
    const a=i/24,b=(i+1)/24
    f.quad(pos(a,1),pos(b,1),pos(b,-1),pos(a,-1),paper,K.cloth,[[a,0],[b,0],[b,1],[a,1]])
  }
  writing(f,0,.015,-d*.118,w*.641,d*.414,phrases[index%3])
  writing(s,-w*.154,.015,d*.206,w*.242,d*.159,phrases[(index+1)%3])
  writing(s,w*.106,.015,d*.206,w*.242,d*.159,phrases[(index+2)%3])
  const stamp=(large?.105:.061)
  const seal=s.at(-.338*w,.016,.207*d)
  seal.flat(0,0,0,stamp,stamp,0xbb4436,K.lacquer)
  seal.flat(0,.001,0,.091*stamp,.69*stamp,paper,K.cloth)
  seal.flat(0,.001,.251*stamp,.628*stamp,.088*stamp,paper,K.cloth)
  for(const k of sides){
    seal.flat(.272*k*stamp,.001,.029*stamp,.092*stamp,.538*stamp,paper,K.cloth)
    if(!large)continue
    const x=k*(w*.5+.041)
    f.tube([x,.084,-d*.57],[x,.084,d*.57],.082,.082,0xdab178,18,K.cloth)
    for(const sign of sides){
      f.tube([x,.084,sign*d*.52],[x,.084,sign*d*.681],.035,.039,rosewood,9,K.lacquer)
      f.tube([x,.084,sign*d*.598],[x,.084,sign*d*.645],.056,.05,gold,10,K.bronze)
    }
  }
}

function inkstone(g:Build){
  const f=g.detail(2),s=g.detail(3)
  f.bevel(0,0,0,.373,.048,.266,0x493a32,K.lacquer,.022)
  grid(f,24,6,K.carving,(i,j)=>{
    const a=TAU*i/24,rad=[.914,1,1,.956,.844,.774,.025][j],h=[.032,.054,.093,.107,.101,.081,.066][j]
    const r=rad*(.963+.061*cos(a*3)+.033*sin(a*5))
    return [[.179*r*cos(a),h,.118*r*sin(a)],[j<3?cos(a):0,j<3?.164:1,j<3?sin(a):0],0x48525b,a,h]
  })
  s.plate(ring(0,0,.123,22,0,.083),.089,0x121a24,K.enamel)
  s.bevel(.072,.091,.016,.057,.042,.149,ink,K.enamel,.008)
  s.flat(.074,.134,.004,.022,.074,gold,K.gold)
}
function brush(g:Build,length:number,col:number,up=false){
  const f=g.detail(3)
  const p=(t:number):Pt=>up?[.093*t,t*length,.022*t]:[t*length,.019+.039*t,0]
  f.tube(p(.181),p(.972),.011,.014,col,8,K.lacquer)
  f.tube(p(.134),p(.205),.014,.014,gold,8,K.bronze)
  f.tube(p(.932),p(.973),.016,.016,gold,8,K.bronze)
  f.tube(p(.973),p(1),.014,.013,rosewood,8,K.lacquer)
  f.tube(p(.026),p(.094),.004,.019,0x353037,7,K.cloth)
  f.tube(p(.094),p(.155),.019,.013,0x9b8062,7,K.cloth)
}
function stationery(g:Build,main:boolean){
  const d=g.detail(2),s=g.detail(3)
  inkstone(d)
  const inkCup=d.at(.091,0,-.31)
  spin(inkCup,[[.071,0],[.093,.032],[.088,.21],[.099,.248],[.098,.265],[.083,.266],[.079,.206]],jade,K.enamel,14)
  for(const y of [.035,.204])s.tube([.091,y,-.31],[.091,y+.009,-.31],y<.05?.094:.091,y<.05?.094:.091,gold,14,K.bronze,false)
  for(let i=0;i<4;i++){
    const a=i*2.397
    brush(inkCup.at(.022*cos(a),.104,-.022*sin(a),a),.338+.049*i,i%2?timber:ink,true)
  }
  const support=d.at(.214,0,.326,-.116)
  support.bevel(0,0,0,.094,.033,.192,0x689b88,K.enamel,.016)
  for(const k of sides)spin(support.detail(3).at(0,.017,.06*k),[[.037,0],[.029,.021],[.022,.039],[.016,.045],[0,.048]],0x699b8a,K.enamel,8)
  brush(g.at(-.174,.003,.281,-.116),.568,rosewood)
  if(main){
    s.bevel(.019,0,.41,.112,.093,.112,0xb84834,K.carving,.017)
    spin(s.at(.019,.091,.41),[[.037,0],[.019,.043],[.036,.062],[.031,.086],[0,.094]],gold,K.bronze,9)
  }
}

function carpet(g:Build){
  const f=g.detail(1),d=g.detail(2)
  const rug=0x912931
  f.flat(0,.006,4.24,7.352,12.003,0x481d24,K.cloth)
  f.flat(0,.011,4.24,7.264,11.966,rug,K.cloth)
  for(const k of sides){
    for(const [x,w,c]of [[3.556,.04,bronze],[3.394,.172,0x184849],[3.246,.035,gold],[3.138,.029,0xcd693c]])
      f.flat(k*x,.016,4.242,w,11.928,c,K.cloth)
    for(let i=0;i<31;i++){
      const z=-1.536+i*.384
      d.quad([3.39*k,.02,z-.16],[3.464*k,.02,z],[3.39*k,.02,z+.16],[3.316*k,.02,z],gold,K.cloth)
      d.flat(3.39*k,.024,z,.044,.047,rug,K.cloth)
    }
  }
  for(const z of [-1.489,9.746])f.flat(0,.022,z,6.511,.061,bronze,K.cloth)
  for(const [z,r]of [[5.763,2.31],[.361,.863]]){
    const q=f.at(0,.013,z)
    for(const [size,c,y]of [[1,bronze,.001],[.989,rug,.003],[.963,gold,.005],[.946,0x173f46,.007],
      [.838,bronze,.009],[.819,rug,.011],[.203,gold,.013],[.169,slate,.015]])
      q.plate(ring(0,0,size*r,52),y,c,K.cloth)
    for(let i=0;i<16;i++){
      const a=q.at(0,.017,0,i*TAU/16),length=i%2?.682:.791
      const p=(x:number,z:number,y:number):Pt=>[x*r,y,z*r]
      for(const k of sides){
        a.quad(p(0,.175,0),p(k*.104,.447,0),p(k*.082,.578,0),p(0,length,0),gold,K.cloth)
        a.quad(p(0,.224,.004),p(k*.071,.439,.004),p(k*.047,.563,.004),p(0,length-.082,.004),i%2?0xc45030:jade,K.cloth)
      }
      for(let j=0;j<3;j++){
        const v=a.detail(2).at(0,0,0,.129*j)
        v.quad(p(0,.914,0),p(.04,.884,0),p(0,.853,0),p(-.04,.884,0),gold,K.cloth)
      }
    }
  }
}

function crownLamp(city:City,g:Build,z:number){
  const f=g.at(0,7.811,z).detail(1),d=f.detail(2),s=f.detail(3)
  const amber=0xffdd97
  spin(f,[[.137,-.596],[.083,-.483],[.141,-.416],[.12,-.365],[.109,-.253],[.294,-.215],
    [.377,-.143],[.43,-.052],[.403,.01],[0,.021]],bronze,K.bronze,20)
  spin(f,[[.046,-1.889],[.249,-1.815],[.328,-1.747],[.45,-1.577],[.536,-1.371],
    [.547,-1.19],[.522,-.982],[.483,-.892],[.36,-.739],[.136,-.593]],amber,K.lamp,24)
  spin(d,[[.126,-.831],[.476,-.847],[.611,-.801],[.721,-.79],[.735,-.747],[.646,-.692],
    [.42,-.656],[.276,-.592],[.22,-.487],[.132,-.455]],jade,K.enamel,24)
  spin(d,[[.058,-2.039],[.124,-1.994],[.168,-1.925],[.26,-1.877],[.329,-1.801],
    [.35,-1.757],[.352,-1.736],[.291,-1.729]],jade,K.enamel,24)
  for(const [y,r,h,t]of [[-.735,.74,.054,.731],[-.956,.532,.018,.546],[-1.516,.491,.033,.47],
    [-1.766,.354,.03,.341],[-1.901,.237,.026,.181],[-2.006,.114,.03,.079]])
    spin(d,[[t-.019,y-h],[t,y-h],[r,y],[r-.019,y]],gold,K.bronze,24)
  for(let i=0;i<8;i++){
    const p=d.at(0,0,0,TAU*i/8),m=p.detail(3)
    // The dark ribs sit just proud of the silk so their silhouette stays
    // continuous across the rounded shoulder and the reverse-curved lip.
    sweep(p,t=>[0,-.791-1.012*t,.546+.036*sin(4.933*t)+.08*(1-t)**7-.189*t**3.77],12,.021,rosewood,K.lacquer,6)
    sweep(m,t=>[0,-.183-.537*t,.216+.406*t-.062*sin(PI*2*t)],8,.019,bronze,K.bronze,5)
    const leaf=m.at(0,-1.295,.563,0)
    for(const k of sides){
      petal(leaf,0,.024,0,.091*k,.102,.031,.017,gold,K.gold)
      petal(leaf,0,-.024,0,.091*k,-.102,.031,.017,gold,K.gold)
    }
    petal(leaf,0,-.11,.018,0,.22,.047,.042,0xb34832,K.enamel)
    if(i%2===1){
      p.rod([0,-.759,.689],[0,-1.172,.689],.009,gold,K.gold,5)
      spin(p.at(0,-1.335,.689),[[0,0],[.028,.064],[.052,.095],[.052,.132],[.027,.151],[0,.194]],gold,K.gold,8)
      m.tube([0,-1.24,.689],[0,-1.218,.689],.055,.055,jade,8,K.enamel,false)
    }
  }
  spin(d,[[.033,-2.201],[.076,-2.164],[.077,-2.115],[.058,-2.088],[.071,-2.051],[.073,-2.024]],
    red,K.cloth,12)
  d.tube([0,-2.194,0],[0,-2.161,0],.06,.08,gold,14,K.bronze)
  // Individually fluted strands, with an uneven edge to the tassel.
  grid(s,32,4,K.cloth,(i,j)=>{
    const a=i*TAU/32+.11*j
    const r=[.091,.087,.068,.062,.042][j]*(i%2?.81:1)
    const y=-2.576+.101*j+(j===0?.019*sin(a*5):0)
    return [[r*cos(a),y,r*sin(a)],[cos(a),.04,sin(a)],i%2?0xa72b1f:0xe96942,r*a,y]
  })
  spin(d,[[0,-2.556],[.061,-2.549],[.056,-2.346],[.038,-2.182]],0xc43924,K.cloth,9)
  city.lamp(g,0,6.519,z,1.931)
  city.lamp(g,0,4.1,z,3.4)
}

function ceiling(city:City,g:Build){
  const f=g.detail(1),d=g.detail(2)
  for(let j=-3;j<=3;j++){
    const z=j*2.96
    f.bevel(0,7.811,z,40.438,.439,.393,rosewood,K.lacquer,.029)
    f.bevel(0,7.746,z,40.442,.092,.424,jade,K.enamel,.018)
    d.box(0,7.736,z,40.45,.031,.208,gold,K.bronze)
  }
  for(let j=-4;j<=4;j++)f.bevel(j*4.5,8.012,0,.197,.322,19.96,timber,K.lacquer,.018)
  for(let i=-4;i<=3;i++)for(let j=-3;j<=2;j++){
    const a=d.at((i+.5)*4.5,8.256,(j+.5)*2.96)
    a.flat(0,.012,0,4.382,2.644,0x522427,K.lacquer)
    for(const k of sides){
      a.flat(0,.004,1.18*k,4.079,.05,bronze,K.bronze)
      a.flat(2.012*k,.004,0,.057,2.397,bronze,K.bronze)
    }
    a.plate(ring(0,0,.665,8,PI/8),0,bronze,K.bronze)
    a.plate(ring(0,0,.584,8,PI/8),-.009,jade,K.enamel)
    for(let j=0;j<8;j++){
      const p=a.at(0,-.023,0,TAU*j/8)
      p.quad([0,0,.041],[.079,0,.249],[0,0,.493],[-.079,0,.249],gold,K.gold)
    }
  }
  for(const z of [-6,0,6])crownLamp(city,g,z)
}

export function library(city:City,g:Build){
  city.room(g,40.4,19.96,8.55,'玄武珍藏馆')
  const c=g.detail(1),d=g.detail(2)
  const deck=g.at(0,.321,-4.63)
  g.collider(0,0,-6,16.5,.321,6.91,'ground','wood')
  c.bevel(0,0,-6,16.5,.321,6.91,timber,K.wood,.026)
  g.collider(0,0,-2.21,11,.174,.713,'stairs','wood')
  c.bevel(0,0,-2.21,11,.174,.713,0xb37246,K.wood,.016)
  d.box(0,.119,-1.854,10.98,.021,.011,bronze,K.bronze)
  d.box(0,.233,-2.544,16.479,.041,.019,bronze,K.bronze)
  for(const k of sides){
    d.flat(k*7.766,.325,-6,.052,6.459,bronze,K.bronze)
    d.flat(k*3.515,.325,-4.253,.026,3.097,bronze,K.bronze)
  }
  carpet(g)
  landscape(g)
  desk(deck,6.63,1.61)
  const master=deck.at(0,boardY,0)
  master.detail(2).flat(-.159,.001,0,4.232,1.174,0x376360,K.cloth)
  letter(master.at(-.17,.003,0),true,0)
  stationery(master.at(1.436,.003,0),true)
  vase(master.detail(2),2.523,0,-.18,.233,.712,0x437f79,true)
  abacus(master.at(-1.891,0,.048,-.073))
  exhibit(master.at(-2.799,0,-.099),2)
  chair(city,deck,0,-1.79,0,3.78,true)
  for(const k of sides){
    canopy(g.at(4.52*k,7.739,-2.833),5.103,1.24,0x923330)
    paperScreen(g.at(k*8.139,.321,-6,-half),5.69,4.08,k)
    for(let i=0;i<3;i++)collection(g.at(19.71*k,0,[-6.247,-.23,6.11][i],-k*half),5.24,i+(k<0?0:5))
    for(let i=0;i<2;i++)collection(g.at((11.72+i*5.3)*k,0,-9.46),5.1,i+(k<0?3:8))
    for(const z of [-.66,5.44]){
      const q=g.at(12.38*k,.002,z)
      desk(q,4.27,1.38)
      runner(q.at(0,boardY),k<0?0x235458:0x7e302b)
      chair(city,q,0,-1.986,0,2.94)
      chair(city,q,0,1.986,PI,2.94)
      const specimen=k<0?0:1
      exhibit(q.at(-1.285,boardY,0,.08),specimen)
      exhibit(q.at(0,boardY+.004,0),z<0?2:1-specimen)
      const ledger=q.at(1.25,boardY,0,-.049)
      if(z<0){
        letter(ledger,false,k>0?1:2)
        stationery(ledger.at(.61,0,-.031),false)
      }else if(k>0)exhibit(ledger,0,false,city)
      else exhibit(ledger,2)
      city.lamp(q,0,1.911,.259,1.291)
    }
    for(const z of [-6,0,6]){
      const foot=z<0?.321:0
      column(g.at(0,foot),k*7.47,z,8.3-foot,.344,0x962c26,gold,1.53)
      lantern(city,c,k*6.91,6.4,z,.416)
      city.lamp(g,k*6.9,3.63,z,4)
      d.rod([k*6.91,6.34,z],[k*6.91,7.869,z],.029,bronze,K.bronze,7)
    }
    vase(c,k*5.62,.002,8.12,.6,1.76,0x317275,true)
    g.disc(k*5.62,0,8.12,.491,1.746,'prop','stone')
  }
  ceiling(city,g)
  galleryDetails(city,g)
  city.frame('玄武珍藏馆',g.p(0,1.72,9.08),g.p(0,3.06,-6.32),60)
  city.frame('古玉展台',g.p(-13.96,1.615,6.861),g.p(-13.005,1.128,5.433),39)
}
