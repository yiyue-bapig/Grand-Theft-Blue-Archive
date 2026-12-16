import {K,type Build} from '../geometry'
import {compact,lite} from '../build-mode'
import {abs,blend,cos,half,hypot,min,mix,PI,TAU,random,sin,tint,type Pt,type XZ} from '../math'
import {distTo} from './parksRelief'
import {frond} from './parksLeaves'

type Ground=(x:number,z:number)=>number
const sides=[-1,1]
const amber=0xd9a050,wood=0x814227,cedar=0xb67749,jade=0x265351,iron=0x384947

// Lay the cut stone rills on the existing hill triangles. One bank is
// higher than the other. Silt catches at the foot and the broken outer
// edge sinks back under the turf. No collision is added to the path.
export function gardenRills(g:Build,floor:Ground,paths:XZ[][],road:XZ[]){
  const d=g.detail(1),fine=g.detail(2)
  const rng=random(712637)
  for(const [id,line]of paths.entries()){
    const lengths=[0]
    for(let i=1;i<line.length;i++)lengths.push(lengths[i-1]+hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]))
    const total=lengths.at(-1)!
    const at=(s:number):XZ=>{
      let j=1
      while(j<line.length-1&&s>lengths[j])j++
      const t=(s-lengths[j-1])/(lengths[j]-lengths[j-1])
      return [mix(line[j-1][0],line[j][0],t),mix(line[j-1][1],line[j][1],t)]
    }
    const side=id===0||id===2?1:-1
    const section=(s:number,offset:number)=>{
      const [x,z]=at(s),[a,b]=at(s-.31),[u,v]=at(s+.31)
      const n=hypot(u-a,v-b),dx=(b-v)/n*side,dz=(u-a)/n*side
      const base=1.107+.058*cos(s*.846)
      const sample=(k:number,h:number):Pt=>{
        const width=base+k+offset
        const X=x+width*dx,Z=z+width*dz
        return [X,floor(X,Z)+h,Z]
      }
      const profile=lite?[[-.231,-.082],[-.143,.054],[.024,.017],[.163,.083],[.266,-.072]]:
        [[-.223,-.083],[-.17,.039],[-.104,.052],[-.071,.021],[.043,.015],[.097,.093],[.179,.097],[.253,-.083]]
      return profile.map(([k,h])=>sample(k,h))
    }
    const other=paths.filter(p=>p!==line)
    for(let s=.63;s<total-1.27;){
      const start=s,len=(lite?1.085:.673)+.318*rng()
      s+=len+.022+.038*rng()
      const next=min(start+len,total-.59)
      const a=section(start,.024*rng()),b=section(next,.024*rng())
      const x=(a[2][0]+b[2][0])*.5,z=(a[2][2]+b[2][2])*.5
      if(floor(x,z)<.064||distTo(x,z,road)<6.12||hypot(x+166,z+112)<3.33||
        hypot(x+154.74,z+128.09)<3.44||hypot(x+175,z+121)<6.26||
        other.some(p=>distTo(x,z,p,false)<1.39))continue
      // A fork may fold an inward offset across itself, or an intervening
      // deep dip would put the stone up in the air. Break the channel here.
      const [x1,z1]=at(start),[x2,z2]=at(next)
      if(a.some(([x,y,z],i)=>{
        const [u,v,w]=b[i]
        return (u-x)*(x2-x1)+(w-z)*(z2-z1)<.139||abs(y-v)>.882||
          (y+v)*.5-floor((x+u)*.5,(z+w)*.5)>.16
      }))continue
      const tone=blend(0x6b786b,0xb5af8d,.225+.521*rng())
      const hue=blend(0x544333,0x68733e,rng())
      const colors=lite?[hue,tone,hue,tint(tone,1.22),hue]:
        [hue,tone,tint(tone,1.183),hue,0x72634b,tone,tint(tone,1.201),hue]
      for(let i=1;i<a.length;i++){
        const c=colors[i],lo=colors[i-1]
        d.quad(a[i-1],a[i],b[i],b[i-1],c,K.ashlar,
          [[0,0],[.143,0],[.143,len],[0,len]],undefined,[lo,c,tint(c,.956),tint(lo,.892)])
      }
      if(lite)continue
      for(const end of [a,b]){
        const base=(i:number):Pt=>[end[i][0],end[i][1]-.148,end[i][2]]
        for(let j=2;j<end.length-1;j++)fine.quad(end[j-1],end[j],base(j),base(j-1),tint(tone,.566),K.ashlar)
      }
      if(rng()<.48){
        const p=a.at(-1)!
        const root:Pt=[p[0],floor(p[0],p[2]),p[2]]
        const tilt=rng()*PI
        frond(fine,root,tilt,.341,.38,.257,.361,'fern',0x789143)
        frond(fine,root,tilt+2.6,.414,-.77,.212,.277,'shoot',0x969e44)
      }
    }
  }
}

// The road-side sign has a second view for hikers returning from the
// terraces. Recessed timber boards and overlapping fitted mountain shapes
// span the two faces either side of the original upright.
export function wayboard(g:Build){
  const d=g.detail(1),back=d.at(0,1.776,.065,PI)
  const sun=back.at(-.588,.081,.029)
  sun.tube([0,0,-.016],[0,0,.027],.162,.163,amber,lite?10:18,K.bronze)
  for(const s of sides){
    back.box(.553*s,-.293,0,.924,.607,.037,0x326a5c,K.lacquer)
    back.box(0,.318*s,.061,2.176,.053,.098,cedar,K.wood)
    back.box(1.036*s,-.328,.033,.066,.694,.061,wood,K.wood)
    back.box(.108*s,-.325,.03,.056,.691,.056,wood,K.wood)
    const height=(j:number,layer:number)=>{
      const t=j/9
      const mountain=.766+.124*cos(2.431*j+1.5*layer+s)+.081*sin(3.4*j)
      return -.287+(.446-layer*.093)*mountain*(.647+.371*sin(3*t+.12*s))
    }
    for(let k=0;k<(lite?2:3);k++){
      const f=back.at(0,0,.057+k*.017)
      const pigment=[0xc4c7a6,0x7dafa0,0x25675f][k]
      for(let j=0;j<9;j++){
        const a=s*(.136+.0961*j),b=a+s*.0961
        const p:Pt=[a,height(j,k),0],q:Pt=[b,height(j+1,k),0]
        f.quad([a,-.287,0],[b,-.287,0],q,p,pigment,K.carving,undefined,undefined,
          [tint(pigment,.569),tint(pigment,.669),pigment,tint(pigment,1.051)])
        const depth=.041+k*.017
        f.quad(p,q,[b,q[1],-depth],[a,p[1],-depth],tint(pigment,1.25),K.carving)
      }
    }
    back.beam([0,-.819,.013],[s*.841,-.39,.071],.078,.077,jade,K.lacquer)
    d.box(s*.938,2.277,.134,.145,.057,.256,jade,K.lacquer)
    const p=g.at(s*1.082,1.788,.134,s*half)
    p.detail(1).box(0,-.337,0,.143,.713,.047,jade,K.lacquer)
    if(!lite)for(const t of sides)p.detail(2).tube([0,.266*t,.019],[0,.266*t,.043],.037,.026,amber,7,K.bronze)
  }
  g.box(0,.899,0,.182,.058,.189,jade,K.lacquer)
  d.box(0,.957,0,.189,.029,.201,amber,K.bronze)
}

// Rear instrument access and cable returns inside the wind station's
// steel plinth. The service ladder, moving rotor and meter faces stay clear.
export function serviceBay(g:Build){
  const d=g.detail(1),near=g.detail(2),cream=0xd0d6cf,slate=0x728386
  const f=d.at(0,0,0,PI)
  f.box(0,.207,.384,1.695,1.25,.054,slate,K.panel)
  for(const s of sides){
    const vent=f.at(.407*s,.366,.426)
    vent.box(0,0,0,.723,.86,.053,iron,K.panel)
    for(let i=0;i<(compact?4:6);i++){
      const y=.11+i*(compact?.183:.124)
      vent.quad([-.315,y-.027,.105],[.315,y-.027,.105],[.315,y+.045,.026],[-.315,y+.045,.026],cream,K.panel)
      if(!lite)vent.detail(2).box(0,y-.033,.103,.626,.013,.014,slate,K.panel)
    }
    f.box(.773*s,1.436,.442,.059,.064,.033,amber,K.panel)
    const side=d.at(.932*s,0,0,s*half)
    side.box(0,.286,.021,.556,1.054,.069,slate,K.panel)
    side.box(0,.331,.057,.451,.964,.026,cream,K.panel)
    side.box(0,.873,.074,.459,.072,.019,amber,K.panel)
    for(const k of sides){
      const z=.143*k
      side.rod([z,.596,.077],[z,.596,.132],.023,iron,K.panel,5)
      if(!lite)for(const y of [.37,1.251])side.detail(2).tube([z,y,.074],[z,y,.085],.019,.018,iron,6,K.panel)
    }
    side.rod([-.166,.596,.134],[.166,.596,.134],.026,iron,K.panel,6)
    const x=s*.42
    f.tube([x,.069,.672],[x,.316,.672],.052,.052,iron,7,K.rubber)
    f.box(x,.014,.677,.167,.061,.161,amber,K.panel)
    if(!lite)near.at(0,0,0,PI).post(x,.203,.673,.067,.051,slate,8,K.panel)
  }
}

// The approach carries the existing station number. Hikers leaving the
// mast see the mounting brackets and an enamel wind rose on the reverse.
export function gaugeBack(g:Build){
  const f=g.at(0,.976,0,PI),d=f.detail(1),n=f.detail(2)
  const light=0xd6e8e1,slate=0x4c656c
  f.box(0,-.478,.126,1.523,.961,.044,slate,K.panel)
  const N=lite?12:24
  const polar=(i:number,r:number,z:number):Pt=>[r*sin(i*TAU/N),r*cos(i*TAU/N),z]
  for(let j=0;j<N;j++){
    d.quad(polar(j,.394,.174),polar(j,.444,.174),polar(j+1,.444,.174),polar(j+1,.394,.174),
      j%3===0?amber:light,K.enamel)
    d.quad(polar(j,.444,.174),polar(j,.444,.144),polar(j+1,.444,.144),polar(j+1,.444,.174),iron,K.panel)
    if(!lite)n.quad(polar(j,.394,.174),polar(j,.394,.144),polar(j+1,.394,.144),polar(j+1,.394,.174),iron,K.panel)
  }
  for(let j=0;j<8;j++)for(const s of sides){
    const a=j*PI/4,rad=j%2?.226:.366
    const point=(r:number,u:number,z:number):Pt=>[sin(a)*r+cos(a)*u,cos(a)*r-sin(a)*u,z]
    const low=point(.123,s*.047,.15),tip=point(rad,0,.155)
    d.tri(point(.036,0,.207),low,tip,j===0?amber:s>0?light:0x94b2b4,K.enamel)
    if(!lite)n.tri(point(0,0,.149),low,point(.036,0,.207),iron,K.panel)
  }
  d.tube([0,0,.148],[0,0,.226],.069,.052,iron,9,K.panel)
  d.tube([0,0,.224],[0,0,.242],.041,.038,amber,8,K.bronze)
  for(const s of sides){
    d.box(s*.641,-1.424,.133,.141,2.128,.088,iron,K.panel)
    d.box(s*.641,-1.468,.153,.191,.129,.132,amber,K.panel)
  }
  for(const y of [-1.26,-.641,.62]){
    d.box(0,y,.167,1.606,.065,.043,slate,K.panel)
    if(!lite)for(const s of sides)n.tube([s*.641,y+.032,.183],[s*.641,y+.032,.203],.028,.026,light,6,K.panel)
  }
}
