import { Build, K } from '../geometry'
import { sides } from '../craft'
import { PI, TAU, cos, sin, tint, type Pt } from '../math'
import { P } from './kindergartenArt'
import { bend, path, skin } from './kindergartenForm'

// The seams continue from the canvas onto the scallops. The front bead is
// turned back underneath, with a smaller stitched hem on the visible face.
export function scallop(g:Build,width:number,col:number,hem:number,h:number){
  const lip=(t:number)=>h*(.58+.42*sin(PI*t)**.65)
  const bands=path(10,t=>[width*(t-.5),-lip(t),.026*sin(PI*t)])
  skin(g,bands.reverse().map(([x,y,z]):Pt[]=>[[x,0,-.072],[x,-.014,-.02],[x,-.053,z],
    [x,y+.051,z+.016],[x,y+.024,z+.014],[x,y+.005,z+.009],[x,y,z-.012],[x,y+.014,z-.035]]),
    (_,j)=>j===4?hem:j>=5?tint(col,.87):col,K.cloth)
}

export function sunblind(g:Build,w:number,col:number){
  const d=g.detail(1),f=g.detail(2)
  const rib=(x:number):Pt[]=>path(9,t=>[x,.258-.374*(1-cos(PI*t*.5)),.089+.838*sin(PI*t*.5)])
  const cloth=Array.from({length:15},(_,i)=>rib(w*(.5-i/14)).map(([x,y,z],j):Pt=>
    [x,y-(i%2?.024:0)*sin(j*PI/9),z]))
  skin(g,cloth,(i)=>i%2?col:tint(col,.968),K.cloth)
  d.bevel(0,.211,.139,w+.101,.124,.178,0xffe8cc,K.enamel,.031)
  d.rod([-w/2,-.123,.884],[w/2,-.123,.884],.042,P.trim,K.car,8)
  for(let i=0;i<7;i++)scallop(g.at(w*((i+.5)/7-.5),-.104,.959),w/7,col,P.snow,.212)
  for(const s of sides){
    const x=s*(w/2-.146)
    bend(d,rib(w/2*s),.029,P.cream,K.enamel,6,false,[1,0,0])
    d.bevel(x,-.579,.122,.117,.817,.112,P.wine,K.wood,.021)
    d.rod([x,-.466,.14],[x,-.127,.886],.029,P.beech,K.gold,8)
    f.rod([x,-.136,.18],[x,-.127,.855],.019,P.timber,K.bronze,6)
    f.rod([x,-.132,.346],[x,-.328,.427],.017,P.timber,K.bronze,6)
    f.tube([x,-.469,.163],[x,-.469,.208],.042,.033,P.lemon,8,K.gold)
  }
}

// Folded leaves, corollas and timber liners on the outside of the rail.
// Keep the soil and the flowers inside the box or just over its front rim.
export function windowGarden(g:Build,w:number,seed:number){
  const d=g.detail(1),f=g.detail(2)
  const lacquer=seed%2?0x448b89:0xd58266
  d.bevel(0,0,.213,w,.26,.35,lacquer,K.wood,.028)
  d.bevel(0,.201,.213,w+.061,.073,.411,P.cream,K.enamel,.021)
  d.box(0,.268,.213,w-.065,.013,.287,0x765246,K.bark)
  for(const s of sides){
    d.box(s*w*.345,.012,.39,.067,.189,.033,0x9f6544,K.bronze)
    f.tube([s*w*.345,.134,.401],[s*w*.345,.134,.425],.021,.018,0xf3c68e,8,K.gold)
    d.beam([s*w*.345,-.106,.027],[s*w*.345,.01,.342],.064,.047,P.wine,K.car)
  }
  for(let i=0;i<7;i++){
    const x=w*((i+.5)/7-.5),phase=seed*.747+i*3.347
    const y=.452+.079*cos(phase),z=.222+.058*sin(phase*1.41)
    for(let j=0;j<8;j++){
      const a=j*TAU/8+phase,c=cos(a),s=sin(a)
      const h=.419+.065*cos(j*4+phase),reach=.14+.064*sin(phase+3*j)
      const p=(t:number,l:number,v:number):Pt=>[x+c*reach*t-s*l,v,z+s*reach*t+c*l]
      const left=p(.54,-.039,h-.017),right=p(.54,.039,h-.017),mid=p(.49,0,h+.011)
      const root=p(0,0,.276),tip=p(1,0,h+.032*cos(j*1.27))
      const paint=[0x58976a,0x8dbb69,0x3e8770,0x9ec973][(j+i)%4]
      f.quad(root,left,tip,mid,paint,K.leaf)
      f.quad(root,mid,tip,right,tint(paint,.86),K.leaf)
    }
    if((seed+i)%4===0)continue
    const blossom=f.at(x,y+.074,z,.73*sin(phase)),c=[P.trim,0xffbd70,P.snow,0xff91a1][(i+seed*3)%4]
    blossom.rod([0,-.259,0],[0,0,0],.008,0x428d64,K.wood,5)
    for(let j=0;j<5;j++){
      const a=j*TAU/5+phase
      const p=(r:number,u:number,v:number):Pt=>[r*cos(a)-u*sin(a),r*sin(a)+u*cos(a),v]
      const b=p(.048,-.029,.013),e=p(.048,.029,.013)
      blossom.quad([0,0,0],b,p(.062,-.018,.021),p(.067,0,.024),c,K.petal)
      blossom.quad([0,0,0],p(.067,0,.024),p(.062,.018,.021),e,c,K.petal)
    }
    blossom.tube([0,0,0],[0,0,.024],.028,.019,P.amber,7,K.enamel)
  }
}
