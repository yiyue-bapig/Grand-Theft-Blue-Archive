import {Build,K} from '../geometry'
import {sides} from '../craft'
import {PI,TAU,half,cos,sin,tint,blend,type Pt} from '../math'
import {compact,lite} from '../build-mode'
import {spin,sweep} from './harborForms'
import {ledge,lip,recess} from './harborRelief'
import {inset} from './detail-cabinet'

const cedar=0x8f4d30,wood=0x553934,ink=0x302831,gold=0xe5b36a,brass=0x9c653e,paper=0xffe3b0
const bronzeCord=0x735237,teaGreen=0x226861
const paints=[0x93624d,0xb24539,0x267477,0x567781,0x488676]

// A projecting shop sign should still identify the trade when seen from
// the back of the lane. Each has a different open silhouette, front and back.
function book(g:Build){
  for(const side of sides){
    const f=g.at(0,0,0,side<0?PI:0)
    for(const s of sides){
      const page=(t:number,y:number,layer:number):Pt=>
        [.408*t*s,y+.089*t+.041*sin(PI*t),.048+.045*sin(t*PI)+layer*.012]
      const binding=(t:number,y:number):Pt=>[.408*t*s,y+.089*t,0]
      const n=lite?3:5
      for(let i=0;i<n;i++){
        const a=i/n,b=(i+1)/n
        f.quad(page(a,-.273,0),page(b,-.273,0),page(b,.159,0),page(a,.159,0),paper,K.cloth)
        f.quad(page(a,.159,0),page(b,.159,0),binding(b,.145),binding(a,.145),0xd8ae74,K.wood)
        f.quad(page(a,-.273,0),page(b,-.273,0),binding(b,-.272),binding(a,-.272),0xbe8751,K.wood)
        if(!compact)for(const y of [-.181,-.098,.011,.067]){
          const u=.12+.69*a,v=.12+.69*b
          f.quad(page(u,y,1),page(v,y,1),page(v,y+.018,1),page(u,y+.018,1),y>0?brass:wood,K.lacquer)
        }
      }
    }
  }
  for(const s of sides){
    g.beam([0,-.279,0],[.437*s,-.188,0],.145,.05,0x993f30,K.lacquer)
    g.box(s*.411,-.199,0,.025,.439,.132,0xb5573b,K.wood)
  }
  g.post(0,-.309,0,.067,.487,brass,7,K.bronze)
  g.quad([.163,-.204,.111],[.24,-.185,.101],[.241,-.334,.102],[.166,-.399,.112],0xbb3438,K.silk)
}

function umbrella(g:Build){
  const n=lite?10:16
  const rim=(i:number,t:number):Pt=>{
    const a=i*TAU/n,r=t*.477
    return [r*cos(a),.299-.146*t-.135*t*t-(i%2?.03:0)*t,r*sin(a)]
  }
  for(let i=0;i<n;i++){
    const color=i%4<2?0xba4536:0xe7794c
    g.tri(rim(i,0),rim(i,.59),rim(i+1,.59),color,K.cloth)
    g.quad(rim(i,.59),rim(i,.91),rim(i+1,.91),rim(i+1,.59),color,K.cloth)
    g.quad(rim(i,.91),rim(i,1),rim(i+1,1),rim(i+1,.91),paper,K.cloth)
    if(!(i%2))g.rod([0,.066,0],rim(i,.827),.011,brass,K.bronze,4)
  }
  g.post(0,-.324,0,.022,.683,gold,6,K.bronze)
  sweep(g,t=>[.087-.087*cos(t*PI),-.32-.095*sin(t*PI),0],lite?5:8,.025,wood,K.lacquer,5)
}

function carp(g:Build){
  const n=lite?6:10
  const rings=[[-.439,.017],[-.273,.147],[-.069,.176],[.198,.084],[.263,.053]]
  const p=(j:number,k:number):Pt=>{
    const [x,r]=rings[j],a=k*TAU/n
    return [x,r*cos(a)+.025*sin(x*8),r*.714*sin(a)]
  }
  for(let j=0;j<4;j++)for(let k=0;k<n;k++){
    const dye=(q:number)=>blend(0x155369,0xfcd7a4,(1-cos(q*TAU/n))*.5)
    const a=dye(k),b=dye(k+1)
    g.quad(p(j,k),p(j,k+1),p(j+1,k+1),p(j+1,k),a,K.enamel,undefined,undefined,[a,b,b,a])
  }
  for(const s of sides){
    g.quad([.206,0,0],[.436,s*.197,0],[.39,s*.032,0],[.247,-s*.037,0],0xdf6b41,K.lacquer)
    const eye=g.at(-.266,.022,.097*s,s<0?PI:0)
    eye.tube([0,0,-.046],[0,0,.021],.047,.043,gold,8,K.gold)
    eye.tube([0,0,.016],[0,0,.026],.023,.019,ink,7,K.panel)
    if(!compact)for(let i=0;i<3;i++){
      const x=-.177+.093*i,z=s*(.129-.005*i)
      g.quad([x,.094,z],[x+.021,.061,z+.006*s],[x-.021,-.049,z],[x-.038,.018,z],gold,K.bronze)
    }
  }
  g.tri([-.066,.153,0],[.051,.243,0],[.168,.075,0],0xd68945,K.bronze)
  g.tri([-.153,-.114,.018],[.03,-.244,.063],[.032,-.093,.02],0xc56044,K.lacquer)
}

function spool(g:Build){
  for(const s of sides){
    const f=g.at(.202*s,.139,0)
    f.post(0,-.266,0,.12,.484,s>0?0x378b91:0xc74f4b,9,K.cloth)
    for(const a of sides)f.post(0,.242*a-.043,0,.144,.043,gold,9,K.bronze)
    f.post(0,-.051,0,.127,.085,paper,9,K.cloth)
  }
  const p=(k:number,t:number):Pt=>[.117*k+.197*cos(t*PI),.211-t*.595,.179+.043*sin(t*TAU)]
  for(let i=0;i<8;i++){
    const a=i/8,b=(i+1)/8
    g.quad(p(-1,a),p(1,a),p(1,b),p(-1,b),i===6?gold:0x75c4be,K.silk)
  }
}

function celadon(g:Build){
  spin(g,[[.14,-.361],[.18,-.328],[.17,-.282],[.312,-.093],[.277,.083],[.113,.157],
    [.101,.297],[.157,.356,gold],[.098,.356],[.075,.284],[0,.268,0x215563]],0x69b8ab,K.enamel,lite?8:14)
  for(const s of sides)sweep(g,t=>[s*(.106+.105*sin(t*PI)),.267-.168*t,0],
    lite?4:7,.022,gold,K.bronze,4)
  g.post(0,-.364,0,.189,.038,wood,9,K.wood)
  if(!lite)spin(g,[[.303,-.074],[.317,-.058],[.306,-.033]],0xe2c27c,K.gold,14)
}

function emblem(f:Build,kind:number){
  const arm=f.detail(1),tone=paints[kind]
  arm.box(0,3.106,.118,.139,.578,.158,wood,K.wood)
  arm.beam([0,3.575,.129],[0,3.575,1.575],.095,.114,cedar,K.wood)
  arm.beam([0,3.159,.179],[0,3.55,.628],.079,.069,wood,K.wood)
  const a=arm.at(0,2.981,.958,half)
  // A thin octagonal surround and two tenons carry the suspended sign.
  const p=(i:number,r:number,z:number):Pt=>{
    const t=(i+.5)*TAU/8
    return [r*cos(t),r*sin(t),z]
  }
  for(let i=0;i<8;i++){
    a.quad(p(i,.591,-.041),p(i+1,.591,-.041),p(i+1,.591,.041),p(i,.591,.041),tone,K.lacquer)
    a.quad(p(i,.526,.041),p(i+1,.526,.041),p(i+1,.526,-.041),p(i,.526,-.041),brass,K.bronze)
    for(const s of sides){
      const z=s*.041
      a.quad(p(i,.591,z),p(i+1,.591,z),p(i+1,.526,z),p(i,.526,z),gold,K.bronze)
      if(!lite)a.quad(p(i,.572,z*1.12),p(i+1,.572,z*1.12),p(i+1,.554,z*1.12),p(i,.554,z*1.12),tone,K.lacquer)
    }
  }
  for(const s of sides){
    const x=kind===2?.132*s:kind===0?.173*s:.202*s
    const ends=[.229,.161,.124,.38,.096]
    a.rod([x,.503,0],[x,ends[kind],0],.014,brass,K.bronze,5)
    a.box(.171*s,.487,0,.074,.142,.104,brass,K.bronze)
  }
  ;[book,umbrella,carp,spool,celadon][kind](a)
}

// Each projecting bracket follows the bearing line of a post. The copper
// shoe wraps around the cut end, while the curved cheek is cut from cedar.
function bracket(g:Build,h:number,col:number){
  const a=g.at(0,h-.57,0).detail(1),b=a.detail(2)
  a.box(0,.008,.323,.192,.123,.681,wood,K.wood)
  a.box(0,.132,.524,.22,.095,.704,cedar,K.wood)
  a.box(0,.153,.823,.239,.067,.139,col,K.lacquer)
  const x=.073,n=lite?2:4
  const p=(i:number,s:number):Pt=>{
    const t=i/n
    return [x*s,-.394+.42*(1-(1-t)**2),.073+.54*t]
  }
  for(let i=0;i<n;i++){
    b.quad(p(i,-1),p(i,1),p(i+1,1),p(i+1,-1),wood,K.wood)
    for(const s of sides)b.tri([x*s,.02,.074],p(i,s),p(i+1,s),cedar,K.wood)
  }
  if(!lite){
    b.beam([0,-.224,.131],[0,.087,.422],.173,.037,brass,K.bronze)
    inset(b,0,.165,.896,.136,.037,gold,K.gold)
  }
}

function hatch(f:Build,w:number,col:number){
  const a=f.detail(1),b=f.detail(2),x=w*.5-.202
  for(const s of sides){
    a.box(s*x,.137,.181,.116,2.344,.097,col,K.lacquer)
    a.beam([s*(x+.069),2.144,.13],[s*(x+.069),2.566,.614],.074,.102,wood,K.wood)
    if(!compact){
      b.box(s*(x-.006),.128,.246,.034,2.368,.046,brass,K.bronze)
      b.box(s*x,2.507,.371,.109,.074,.694,cedar,K.wood)
      for(const y of [.323,2.017]){
        b.box(s*x,y,.257,.154,.148,.084,wood,K.lacquer)
        b.tube([s*x,y+.072,.298],[s*x,y+.072,.32],.031,.023,gold,7,K.bronze)
      }
    }
  }
  a.box(0,.068,.186,w-.229,.143,.14,0x4b4a46,K.bronze)
  a.box(0,2.291,.184,w-.371,.178,.115,col,K.lacquer)
  a.box(0,2.554,.686,w+.092,.079,.075,brass,K.bronze)
  const latch=b.at(x-.411,1.072,.191)
  latch.box(0,0,0,.267,.326,.048,wood,K.wood)
  latch.box(0,.126,.042,.32,.078,.061,brass,K.bronze)
  latch.beam([-.073,.133,.076],[.073,.133,.152],.042,.048,gold,K.bronze)
  if(!lite){
    latch.post(.062,-.026,.146,.023,.189,brass,6,K.bronze)
    for(const k of sides){
      latch.tube([k*.102,.161,.069],[k*.102,.161,.083],.019,.016,gold,6,K.gold)
      b.box(k*.216,.953,.211,.052,.34,.046,wood,K.wood)
      b.beam([k*.21,1.153,.22],[k*.21,1.028,.31],.054,.056,col,K.lacquer)
    }
    b.box(0,1.012,.312,.463,.068,.058,col,K.lacquer)
  }
}

function sill(g:Build,w:number,kind:number,j:number){
  const a=g.detail(1),b=g.detail(2),color=paints[kind]
  ledge(a,0,1.044,.013,w-.349,[[0,0],[.056,.167],[.094,.253],[.161,.253],[.176,0]],cedar,K.wood)
  a.box(0,.499,.045,w-.214,.529,.109,tint(color,.74),K.lacquer)
  const vent=(kind+j)%3===0
  if(vent){
    recess(b,0,.574,.105,w-.586,.378,.05,.056,brass,ink)
    const l=(w-.755)*.5
    for(const y of [.669,.751,.833])b.quad([-l,y,.141],[l,y,.141],[l,y+.046,.111],[-l,y+.046,.111],color,K.panel)
  }else{
    for(const s of sides)recess(b,s*(w-.432)*.243,.56,.105,(w-.498)*.49,.405,.042,.049,cedar,color,K.wood)
  }
  if(compact)return
  for(const s of sides){
    const x=s*(w*.5-.319)
    b.beam([x,.933,.095],[x,1.146,.23],.087,.078,wood,K.wood)
    if(!lite)b.box(x,.652,.137,.043,.351,.042,brass,K.bronze)
  }
  inset(b,0,1.158,.272,w-.47,.023,brass,K.bronze)
}

// A bookbinder's papers, an oiled parasol drying on a rack, net floats,
// brocade and glaze tests each hang above an unshaded side window.
function samples(g:Build,kind:number){
  const a=g.detail(2),tone=paints[kind]
  a.box(0,2.396,.287,1.566,.079,.102,wood,K.wood)
  for(const k of sides)a.box(.725*k,2.368,.138,.067,.103,.284,brass,K.bronze)
  if(kind===2){
    const at=(t:number,h:number):Pt=>[1.382*(t-.5),2.318-.161*sin(PI*t)-h*(.471-.088*cos(PI*t)),.308+.019*h]
    const n=lite?5:8
    for(let i=0;i<n;i++){
      const u=i/n,v=(i+1)/n
      a.rod(at(u,0),at(v,0),.016,paper,K.cloth,4)
      if(i%2===1)a.oval(...at(u,0),.087,.041,.044,0xe18645,K.lacquer,7,4)
      for(let j=0;j<4;j++){
        const y=j/4
        for(const x of [u,v])a.rod(at(x,y),at((u+v)*.5,y+.25),.0075,0xa68d70,K.cloth,3)
      }
    }
    for(const x of [0,1])a.rod(at(x,0),[1.382*(x-.5),2.426,.308],.019,brass,K.bronze)
  }else if(kind===4){
    for(let j=-2;j<=2;j++){
      const f=a.at(j*.286,2.168-.08*cos(j*2.5),.317,j*.129)
      f.rod([0,.058,0],[0,2.407-f.y+g.y,0],.013,gold,K.bronze,4)
      f.tube([0,0,-.028],[0,0,.027],.124,.119,0xe3c99d,10,K.enamel)
      f.tube([0,0,.024],[0,0,.039],.096,.081,[0x205065,0x2f7d78,0x65b3a8,0x9fc7b0,0xe1d7ad][j+2],10,K.enamel)
    }
  }else if(kind===1){
    for(const x of [-.462,0,.462]){
      const p=a.at(x,2.175,.331,.078*sin(x))
      p.post(0,-.647,0,.016,.729,cedar,6,K.wood)
      p.tube([0,-.61,0],[0,-.047,0],.051,.132,x===0?0xe4be77:tone,7,K.cloth)
      p.post(0,-.322,0,.105,.045,brass,7,K.bronze)
      sweep(p,t=>[.061-.061*cos(PI*t),.084+.128*sin(PI*t),-.052*t],6,.018,brass,K.bronze,5)
    }
  }else{
    const n=kind===3?2:3
    for(let j=0;j<n;j++){
      const w=1.276/n,f=a.at((j+.5-n/2)*w,2.393,.341)
      const p=(u:number,t:number):Pt=>[(u-.5)*(w-.037),-t*(.772+.108*sin(j*3.99))-.022*u*t,.024*sin(t*5+j)+.025*cos(5*u+j)]
      for(let k=0;k<5;k++)for(let i=0;i<4;i++){
        const a=k/5,b=(k+1)/5,x=i/4,y=(i+1)/4
        const hue=kind===3?[0xab3e46,0x329490][j]:[0xe7c190,0xf0d2a4,0xf6e3c0][j]
        f.quad(p(x,a),p(y,a),p(y,b),p(x,b),k===3?kind===3?gold:tone:hue,K.cloth)
      }
      for(const x of [-.314,.314])f.box(x*w,-.047,.01,.049,.102,.096,brass,K.bronze)
      if(!lite)for(let i=1;i<=4;i++){
        const x=i/5,y=kind===3?.239:.174
        const mark=f.detail(3).at(0,0,.019)
        mark.quad(p(x-.013,y),p(x+.013,y),p(x+.013,y+.206),p(x-.013,y+.206),kind===3?paper:ink,K.cloth)
      }
    }
  }
}

// A short arm under each awning, with the elbow and pivot offset from the
// canvas. The canvas itself sags along the same curve in harborShops.
function arm(g:Build,color:number){
  const a=g.detail(1),d=g.detail(2)
  const p=(t:number):Pt=>[0,-.537*t-.051*sin(PI*t)-.031,1.24*t]
  const n=compact?2:4
  for(let j=0;j<n;j++)a.beam(p(j/n),p((j+1)/n),.042,.049,brass,K.bronze)
  a.beam([0,-.669,0],p(.628),.043,.054,wood,K.wood)
  d.box(0,-.735,-.04,.083,.203,.167,color,K.lacquer)
  if(!compact)d.tube([-.057,-.668,.02],[.057,-.668,.02],.038,.038,gold,7,K.bronze)
}

function chimes(g:Build){
  const a=g.detail(2)
  a.rod([-.34,0,0],[.34,0,0],.022,brass,K.bronze,6)
  for(const k of sides)a.rod([k*.287,0,0],[k*.287,.677,-.141],.012,wood,K.wood,4)
  for(const k of [-1,0,1]){
    const x=k*.234,y=-.36+.117*Math.abs(k)
    a.rod([x,.008,0],[x,y-.079,0],.009,bronzeCord,K.cloth,4)
    spin(a.at(x,y,0),[[.069,.157],[.092,.069],[.099,.024],[.117,.009],[.107,0,brass],
      [.087,.007],[.062,.101],[0,.128]],k===1?0x469e98:k===-1?0x699b8f:0xeee3c4,K.enamel,lite?6:10)
    a.post(x,y-.078,0,.023,.037,gold,5,K.bronze)
    if(!compact)a.quad([x-.029,y-.076,0],[x+.028,y-.076,0],[x+.052,y-.239,.017],
      [x-.009,y-.262,.031],k?paper:0xc4513e,K.silk)
  }
}

function brocade(g:Build,k:number){
  const a=g.detail(1),color=k<0?0xa8444a:0x246978
  a.rod([-.724,0,0],[.724,0,0],.033,brass,K.bronze,6)
  for(const s of sides)a.rod([s*.634,0,0],[s*.634,.318,.015],.023,wood,K.wood,5)
  const n=lite?6:10
  const p=(t:number,u:number):Pt=>[(t-.5)*1.325,-(.616+.109*sin(t*PI))*u,.021+.062*u*cos(t*TAU*3)+.039*u*u]
  for(let i=0;i<n;i++){
    const t=i/n,v=(i+1)/n
    for(const [lo,hi,hue] of [[0,.759,color],[.759,.828,gold],[.828,1,tint(color,.791)]])
      a.quad(p(t,lo),p(v,lo),p(v,hi),p(t,hi),hue,K.silk)
    if(!compact){
      const hem=a.detail(2)
      const x=(t+v)/2
      hem.rod(p(x,1),p(x,1.122+.029*cos(7*i)),.011,gold,K.cloth,4)
    }
  }
  // Stitch the diamonds directly to the folded surface.
  const stitch=a.detail(2).at(0,0,.009)
  const q=(t:number,v:number):Pt=>{
    const i=Math.floor(t*n),u=t*n-i,r=v/.759
    const l=p(i/n,0),h=p((i+1)/n,.759),c=u>r?p((i+1)/n,0):p(i/n,.759)
    const mix=(j:number)=>l[j]*(1-Math.max(u,r))+h[j]*Math.min(u,r)+c[j]*Math.abs(u-r)
    return [mix(0),mix(1),mix(2)]
  }
  for(const x of [1/n,.5,1-1/n])for(const s of sides)for(const k of sides){
    stitch.tri(q(x,.403+.159*s),q(x+k*.065,.403),q(x,.403+.092*s),paper,K.silk)
  }
}

function weighingPan(g:Build){
  const a=g.detail(2)
  a.rod([0,.179,0],[0,.494,0],.018,brass,K.bronze,6)
  a.tube([0,0,-.066],[0,0,.046],.191,.189,teaGreen,14,K.lacquer)
  lip(a.at(0,0,.043),.191,.155,.041,gold,lite?10:16)
  a.tube([0,0,.049],[0,0,.061],.157,.152,paper,lite?10:16,K.enamel)
  a.tri([-.019,-.014,.071],[.019,.017,.071],[-.091,.097,.071],0xb44938,K.lacquer)
  if(!compact)for(let i=-4;i<=4;i++){
    const t=i*.47
    a.beam([.112*sin(t),.112*cos(t),.071],[.133*sin(t),.133*cos(t),.071],.011,.012,wood,K.wood)
  }
  for(let i=0;i<3;i++){
    const t=TAU*i/3
    a.rod([0,-.143,0],[.304*sin(t),-.437,.304*cos(t)],.009,brass,K.bronze,4)
  }
  spin(a,[[0,-.542],[.132,-.538],[.297,-.459],[.318,-.426],[.295,-.418],[.142,-.518],[0,-.52]],gold,K.bronze,lite?8:14)
}

export function shopFinish(g:Build,w:number,d:number,tall:boolean,kind:number){
  const h=tall?7.469:4.164,color=paints[kind]
  for(let k=0;k<4;k++){
    const len=k%2?d:w,span=k%2?w:d,f=g.at(0,0,0,k*half).at(0,0,span/2)
    const n=Math.max(2,Math.round(len/3.49)),step=len/n
    if(k===3)emblem(f.at(len*.5-.899,0,0),kind)
    if(k===(kind%2?1:3))samples(f.at(-step*.5*(n-1),.079,-.046),kind)
    for(let j=0;j<n;j++){
      const bay=f.at((j+.5-n/2)*step,0,0)
      if(k===2&&j===0)hatch(bay,step,color)
      else if(k)sill(bay,step,kind,j+k)
      if(!k&&!tall)continue
      bracket(f.at((j-n/2)*step,0,0),h,color)
    }
    if(!k&&!tall)continue
    const a=f.detail(1)
    bracket(f.at(len*.5,0,0),h,color)
    a.box(0,h-.347,.675,len+.193,.143,.166,wood,K.wood)
    ledge(a,0,h-.176,.046,len+.249,[[0,0],[.066,.286],[.147,.327],[.246,.197]],tint(wood,1.12),K.wood)
    if(!compact)a.box(0,h-.211,.257,len+.099,.041,.065,color,K.lacquer)
  }
  const front=g.at(0,0,d*.5)
  if(kind===4)chimes(front.at(-2.694,2.532,.641))
  if(kind===2)weighingPan(front.at(2.722,3.077,.711))
  for(const k of sides){
    if(kind===3)brocade(front.at(2.518*k,3.337,.649),k)
    if(!tall){
      const n=kind===1?9:7,x=(w-.49)*(.5-2/n)
      arm(front.at(x*k,3.414,.095),color)
    }
    const start=kind===3||kind===4?2.142:1.193,end=w*.5-.194,W=end-start
    const x=(start+end)*.5*k,a=front.detail(1).at(x,0,0)
    recess(a,0,.449,.12,W-.048,.209,.035,.043,brass,tint(color,.91),K.lacquer)
    for(const s of sides){
      a.beam([s*(W*.5-.147),.481,.128],[s*(W*.5-.147),.689,.24],.112,.085,wood,K.wood)
      if(!lite)a.detail(3).tube([s*(W*.5-.147),.596,.16],[s*(W*.5-.147),.596,.246],.021,.021,gold,6,K.gold)
    }
    if(tall){
      const u=front.at(k*w*.414,3.396,.34)
      u.detail(1).box(0,0,0,.294,.131,.289,wood,K.wood)
      for(const dir of sides)u.detail(2).beam([0,.074,0],[dir*.424,.304,0],.092,.11,cedar,K.wood)
      u.detail(1).beam([0,-.085,0],[0,.218,.804],.139,.136,wood,K.wood)
      u.detail(1).box(0,.184,.824,.205,.122,.286,brass,K.wood)
    }
  }
}
