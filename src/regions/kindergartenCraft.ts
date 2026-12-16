import {Build,K} from '../geometry'
import {sides} from '../craft'
import {sin,cos,PI,TAU,tint,type Pt} from '../math'
import {P,crayons,flower} from './kindergartenArt'
import {bend,path} from './kindergartenForm'
import {spin} from './harborForms'

// A hand-folded crane. Facets meet along real creases, including the
// reverse fold at the beak and the tucked-in rear edge of each wing.
function crane(f:Build,paper:number){
  const fold=tint(paper,.764),edge=tint(paper,1.117)
  const chest:Pt=[-.078,.007,0],tail:Pt=[.097,.047,0],back:Pt=[0,.082,0]
  const belly:Pt=[0,-.063,0],neck:Pt=[-.156,.144,0],beak:Pt=[-.228,.102,0]
  for(const s of sides){
    const shoulder:Pt=[-.046,.017,.046*s],hip:Pt=[.062,.025,.042*s]
    const tip:Pt=[.021,.198,.224*s],wing:Pt=[.09,.076,.105*s]
    f.tri(chest,shoulder,belly,fold,K.cloth)
    f.tri(shoulder,hip,belly,paper,K.cloth)
    f.tri(hip,tail,belly,fold,K.cloth)
    f.tri(chest,shoulder,back,edge,K.cloth)
    f.tri(back,shoulder,hip,paper,K.cloth)
    f.tri(back,hip,tail,fold,K.cloth)
    f.tri(shoulder,hip,tip,paper,K.cloth)
    f.tri(hip,wing,tip,edge,K.cloth)
    f.tri(shoulder,neck,chest,paper,K.cloth)
    f.tri(shoulder,neck,back,fold,K.cloth)
    f.tri(neck,beak,[-.139,.114,.009*s],edge,K.cloth)
    f.tri(tail,[.232,.126,0],hip,paper,K.cloth)
  }
}

export function curtainRail(g:Build,w:number,h:number,show:boolean){
  const d=g.detail(2).at(0,h+.015,-.305),q=d.detail(3)
  d.rod([-w*.49,0,0],[w*.49,0,0],.022,P.timber,K.wood,7)
  for(const s of sides){
    const x=s*w*.466
    d.box(x,-.023,.044,.065,.129,.146,P.beech,K.wood)
    d.oval(s*w*.49,0,0,.047,.052,.052,P.lemon,K.enamel,8,4)
    for(let j=0;j<4;j++){
      const u=s*(w*.5-.117-.151*j)
      q.box(u,-.086,.023,.031,.102,.047,P.lemon,K.cloth)
      q.tube([u-.021,0,0],[u+.021,0,0],.033,.033,P.amber,7,K.bronze,false)
    }
  }
  if(!show)return
  // A dowel hangs from the rod on two cotton ties. Keep the centre clear
  // below the mobile, including the eye-level view between the curtains.
  for(const s of sides)d.rod([s*.37,0,0],[s*.603,-.29,-.021],.006,P.timber,K.cloth,5)
  d.tube([-.733,-.29,-.021],[.733,-.29,-.021],.017,.017,P.beech,7,K.wood)
  for(const i of [-1,0,1]){
    const f=d.at(.595*i,-.29,-.021)
    const dy=[.48,.667,.352][i+1]
    f.rod([0,0,0],[0,-dy+.044,0],.005,P.timber,K.cloth,4)
    f.oval(0,-.101,0,.028,.037,.028,crayons[i+1],K.enamel,7,4)
    f.oval(0,-dy+.151,0,.041,.041,.041,P.lemon,K.enamel,7,4)
    crane(f.at(0,-dy,0,.299+i*.95),[P.coral,P.butter,P.mint][i+1])
  }
}

export function wateringKit(lockers:Build){
  const a=lockers.detail(2).at(.45,.844,.002,-.1)
  const d=a.detail(3)
  spin(a,[[.129,0],[.151,.021],[.151,.052],[.14,.216],[.124,.244],[.077,.254],
    [.073,.262,P.lemon],[.08,.279,P.lemon],[.063,.279,P.cream],[.058,.25],[.058,.209,0x375365],[0,.209,0x24344a]],
    P.mint,K.enamel,12)
  a.tube([.11,.084,0],[.431,.327,0],.063,.021,P.mint,9,K.enamel)
  a.tube([.419,.317,0],[.466,.354,0],.029,.089,P.amber,10,K.enamel)
  a.tube([.463,.351,0],[.476,.361,0],.09,.078,P.butter,10,K.car)
  for(let i=0;i<8;i++){
    const t=TAU*i/8,u=cos(t)*.051,z=sin(t)*.051
    d.tube([.471-.61*u,.356+.792*u,z],[.481-.61*u,.364+.792*u,z],.008,.007,P.timber,6,K.panel)
  }
  bend(a,path(12,t=>[-.111-.152*sin(t*PI),.145+.093*cos(t*PI),0]),.026,P.teal,K.enamel,7)
  bend(a,path(12,t=>[-.105*cos(t*PI),.233+.179*sin(t*PI),0]),.016,P.lemon,K.enamel,6)
  flower(d,0,.133,.145,.082,P.cream,P.lemon)
  // A single labelled propagation tray, resting on the shoe cabinet.
  const tray=lockers.detail(2).at(-.374,.844,.022)
  tray.bevel(0,0,0,.694,.039,.306,P.teal,K.enamel,.013)
  for(const i of [-1,0,1]){
    const f=tray.at(.216*i,.039,0,.12*i)
    f.post(0,0,0,.071,.144,crayons[3+i],9,K.enamel,.096)
    f.post(0,.123,0,.101,.028,P.cream,9,K.enamel)
    f.post(0,.146,0,.089,.012,0x875944,9,K.wood)
    const label=f.detail(3).at(-.041,.152,.055)
    label.box(0,0,0,.013,.102,.01,P.beech,K.wood)
    label.box(0,.083,0,.061,.051,.014,P.cream,K.panel)
    label.box(0,.116,.008,.053,.01,.006,crayons[3+i],K.enamel)
    for(let j=0;j<=i+1;j++)label.box(.014*(j-(i+1)*.5),.092,.008,.007,.014,.005,P.teal,K.panel)
    const y=.268+.021*i
    f.rod([0,.153,0],[.021,y,0],.008,P.grass,K.cloth,5)
    for(const s of sides){
      const p:Pt=[.018,y-.019,0],v:Pt=[.021+.108*s,y+.051,.01],m:Pt=[.022+.064*s,y+.053,0]
      f.tri(p,m,[m[0],y+.027,-.051],0x9dcb57,K.cloth)
      f.tri(p,[m[0],y+.027,.048],m,0x619851,K.cloth)
      f.tri(m,[m[0],y+.027,-.051],v,0x9dcb57,K.cloth)
      f.tri(m,v,[m[0],y+.027,.048],0x76b359,K.cloth)
    }
  }
}
