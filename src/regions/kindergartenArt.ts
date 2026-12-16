import { Build, K } from '../geometry'
import { PI, TAU, cos, sin, mix, hypot, tint, type Pt } from '../math'
import { bend, path, skin } from './kindergartenForm'

// One palette shared by the enamel play equipment, the classroom and its crest.
export const P={
  snow:0xfffbeb, cream:0xffedc9, peach:0xffcdbb, wall:0xffb4c1, coral:0xf3778a,
  pink:0xf461a0, rose:0xd9477b, wine:0x8c3858, trim:0xffe5dd, brick:0xf0a7ab,
  amber:0xf79c30, lemon:0xffcf4a, butter:0xffeb8b, melon:0xf47b53,
  blue:0x54b0ce, teal:0x247b89, mint:0x70cbb7, lake:0x369b99,
  grass:0x89c967, navy:0x3c5370, aqua:0x9fdee1, ink:0x50354a,
  timber:0xbc7747, beech:0xebad6b, metal:0x658597, pane:0x477c9c,
}
export const crayons=[P.coral,P.lemon,P.mint,P.blue,P.melon,P.pink]

// Small five-lobed enamel flowers recur on the gate, clock, cubbies and playhouse.
export function flower(g:Build,x:number,y:number,z:number,r:number,color=P.snow,heart=P.lemon){
  const d=g.at(x,y,z)
  const steps=r>.281?40:30
  const rows=Array.from({length:steps},(_,i)=>{
    const a=TAU*i/steps,curve=Math.sqrt(Math.max(0,.5+.5*cos(a*5)))
    const reach=.558+.442*curve
    const p=(u:number,h:number):Pt=>[r*u*sin(a),r*u*cos(a),h*r]
    return [p(.235,.074),p(.348+.323*curve,.124+.102*curve),p(reach,.041),p(reach*.924,-.081),p(.256,-.088)]
  })
  skin(d,rows,(i,j)=>j<2?color:tint(color,.863),K.car,true)
  d.tube([0,0,-.29*r],[0,0,.201*r],.309*r,.29*r,heart,10,K.enamel)
  if(r>.26)d.tube([0,0,.199*r],[0,0,.248*r],.235*r,.177*r,0xffc550,9,K.gold)
}

// The school seal has five individually dished enamel petals with rolled
// metal edges. The gaps between the petals stay open against the backing.
export function plum(g:Build,x:number,y:number,z:number,r:number,col=P.snow){
  const d=g.at(x,y,z)
  const n=r>.3?16:12
  for(let i=0;i<5;i++){
    const a=i*TAU/5
    const p=(u:number,v:number,w:number):Pt=>[r*(u*cos(a)+v*sin(a)),r*(v*cos(a)-u*sin(a)),w*r]
    const rows=Array.from({length:n},(_,k)=>{
      const t=k*TAU/n,u=sin(t)*(.319+.101*cos(t)),v=.423*cos(t)
      return [[.144,.119],[.614,.168],[.914,.131],[.946,.145],[1,.107],[.976,-.032]]
        .map(([scale,h])=>p(u*scale,.571+v*scale,h))
    })
    skin(d,rows.map(row=>row.slice(0,3)),col,K.enamel,true)
    skin(d,rows.map(row=>row.slice(2)),0xe7ae57,K.gold,true)
    for(let k=0;k<n;k++){
      d.tri(rows[k][0],p(0,.571,.116),rows[(k+1)%n][0],col,K.enamel)
      d.tri(rows[k][5],rows[(k+1)%n][5],p(0,.571,-.032),P.wine,K.gold)
    }
    const tip=p(.052,.49,.182)
    d.rod(p(0,.126,.214),tip,.021*r,P.amber,K.gold,5)
    d.oval(...tip,.049*r,.049*r,.047*r,0xc57335,K.gold,7,4)
  }
  d.tube([0,0,-.032*r],[0,0,.242*r],.208*r,.164*r,0xfac655,15,K.gold)
  d.oval(0,0,.237*r,.128*r,.128*r,.069*r,P.coral,K.enamel,10,5)
}

// Architectural name boards stand proud of the cornice. A turned-up brass
// border surrounds the dark lacquer and the two plum blossom inlays.
export function nameBoard(g:Build,title:string,w:number,h:number){
  const d=g.detail(1),f=g.detail(2),w2=w/2,h2=h/2
  const base=0x235d64
  g.bevel(0,-h2,-.061,w,h,.229,P.wine,K.wood,.081)
  g.bevel(0,-h2+.043,.044,w-.111,h-.086,.104,0xdca35e,K.gold,.045)
  g.bevel(0,-h2+.076,.089,w-.173,h-.152,.091,base,K.lacquer,.033)
  g.sign(0,-h*.353,.141,w-h*2.051,h*.709,title,P.snow,-1,'text')
  for(const j of [-1,1]){
    const x=(w2-h*.551)*j
    plum(d,x,0,.149,h*.305)
    for(const s of [-1,1]){
      if(j<0)f.box(0,s*(h2-.14),.143,w-1.034*h,.018,.018,0xe1b76f,K.gold)
      const curl=path(8,t=>[x+j*.237*h*sin(t*PI*.5),s*(h2-.131-.203*h*(1-cos(t*PI*.5))),.151])
      bend(f,curl,.013,0xf3c77e,K.gold,5)
      f.tube([j*(w2-.188),s*(h2-.192),.129],[j*(w2-.188),s*(h2-.192),.171],.032,.024,0xf4ce75,8,K.gold)
    }
  }
}

export function star(g:Build,x:number,y:number,z:number,r:number,color=P.lemon,spin=0){
  const p=(i:number):Pt=>{
    const a=spin+PI*i/5,h=i%2===0?r:r*.482
    return [x+h*sin(a),y+h*cos(a),z]
  }
  for(let i=0;i<10;i++)g.tri(p(i+1),p(i),[x,y,z+.24*r],i%2===0?color:tint(color,.93))
}

export function pennants(g:Build,a:Pt,b:Pt,sag:number,size=.45){
  const n=Math.max(3,Math.floor(hypot(b[0]-a[0],b[2]-a[2])/(size*1.37)))
  const point=(t:number):Pt=>[mix(a[0],b[0],t),mix(a[1],b[1],t)-4*t*(1-t)*sag,mix(a[2],b[2],t)]
  for(let i=0;i<n;i++){
    const [x,y,z]=point((i+.5)/n)
    g.rod(point(i/n),point((i+1)/n),.014,P.navy,K.plain,4)
    g.tri(point((i+.11)/n),[x,y-size*1.04,z],point((i+.89)/n),crayons[i%6],K.flag,[[0,1],[.5,0],[1,1]])
  }
}
