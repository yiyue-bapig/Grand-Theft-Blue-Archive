import {Build,K} from '../geometry'
import {compact} from '../build-mode'
import {sides} from '../craft'
import {PI,TAU,half,sin,cos,tint,type Pt} from '../math'
import {band,swag,tassel} from './roomCraft'
import {sweep,spin} from './harborForms'
import {kitchenRack} from './marketArcade'

const red=0x943c2d,jade=0x1d716b,blue=0x275365,ivory=0xffebbc,gilt=0xe5af57
const roast=0x6e3928,timber=0x924731,iron=0x3b3835,copper=0xb46734,black=0x23272c
const n=compact?12:18

// A paired ceramic cruet and chilli crock fit beside the chopsticks on
// the left-hand end of each original table, clear of both seat sockets.
export function condiments(g:Build){
  g=g.finishing()
  const f=g.detail(2),d=f.detail(3)
  f.bevel(0,0,0,.369,.029,.496,timber,K.lacquer,.013)
  f.bevel(0,.027,0,.351,.013,.468,roast,K.wood,.006)
  for(const s of sides)f.box(.173*s,.027,0,.012,.026,.498,gilt,K.bronze)
  const jug=g.at(.007,.04,.091)
  spin(jug,[[.063,0],[.075,.018],[.076,.039],[.089,.062],[.092,.141],
    [.083,.179],[.04,.211,ivory],[.038,.248],[.063,.268],[.033,.279],[.028,.304,copper],[0,.316]],
    jade,K.enamel,n)
  jug.tube([-.071,.145,0],[-.122,.221,.022],.026,.014,ivory,8,K.enamel)
  sweep(jug.detail(3),t=>[.069+.056*sin(t*PI),.189-t*.109,0],7,.011,ivory,K.enamel,5)
  const bowl=f.at(0,.04,-.123)
  spin(bowl,[[.058,0],[.08,.015],[.101,.09],[.106,.113,blue],[.087,.118],[.083,.091],[0,.089,red]],
    0xffedce,K.enamel,n)
  bowl.post(0,.086,0,.084,.012,0xab3623,12,K.enamel)
  d.rod([-.011,.101,-.124],[.146,.205,-.151],.009,gilt,K.bronze,6)
  for(let i=0;i<7;i++)bowl.oval(.056*cos(2.365*i),.099,.041*sin(2.365*i),.012,.006,.008,
    i%2?0x304f39:0xec9d49,K.enamel,6,3)
}

function burner(g:Build){
  const f=g.detail(1),d=g.detail(2)
  f.bevel(0,0,0,.887,.072,.683,black,K.panel,.019)
  spin(f,[[.318,.065],[.332,.078],[.333,.128],[.279,.126],[.265,.088],[.251,.089]],iron,K.bronze,n)
  spin(d,[[.264,.069],[.258,.109],[.215,.12],[.207,.062]],0xf37838,K.lamp,n)
  for(let i=0;i<6;i++){
    const a=d.at(0,.098,0,i*PI/3)
    a.box(0,0,.29,.038,.055,.097,black,K.bronze)
    a.box(0,.026,.236,.036,.027,.081,black,K.bronze)
  }
  for(const s of sides){
    const knob=f.at(s*.206,.014,.342)
    knob.tube([0,.004,-.011],[0,.004,.048],.047,.046,gilt,9,K.bronze)
    knob.tube([0,.004,.028],[0,.004,.066],.043,.031,black,10,K.enamel)
    knob.box(.001,.003,.066,.008,.026,.008,ivory,K.enamel)
  }
}

function soup(g:Build){
  const f=g.detail(1),d=g.detail(2)
  burner(g)
  spin(f,[[.194,.141],[.241,.147],[.281,.193],[.286,.239],[.285,.519],
    [.308,.554],[.308,.586,gilt],[.289,.593],[.272,.574],[.264,.464],[0,.464]],
    copper,K.bronze,n+4)
  for(const h of [.232,.487])spin(d,[[.284,h],[.292,h+.008],[.292,h+.027],[.284,h+.034]],gilt,K.bronze,n)
  for(const s of sides){
    const q=d.at(s*.27,.46,0,s*half)
    q.bevel(0,-.042,0,.173,.091,.05,iron,K.bronze,.016)
    sweep(q,t=>[.076*cos(t*PI),-.017+.035*sin(t*PI),.018+.125*sin(t*PI)],9,.015,iron,K.bronze,6)
    for(const j of sides)q.tube([j*.067,0,.02],[j*.067,0,.036],.018,.015,gilt,7,K.bronze)
  }
  f.post(0,.495,0,.267,.022,0xd28335,n,K.enamel)
  for(let i=0;i<12;i++){
    const t=i*TAU/12
    d.oval(.188*sin(t),.519,.179*cos(t),.044,.021,.023,i%3?0xfed88c:0x5a8e41,K.enamel,7,4)
  }
  // A shallow domed lid rests ajar against the raised rim, with a gap for
  // the soup vapour. The ring handle follows its tilted centre line.
  const point=(q:number,r:number):Pt=>{
    const x=-.203+r*sin(q)
    return [x,.595+.11*(1-r*r/.091)-.061*x,r*cos(q)]
  }
  for(let i=0;i<n;i++){
    const a=i*TAU/n,b=(i+1)*TAU/n
    f.quad(point(a,.297),point(b,.297),point(b,.211),point(a,.211),copper,K.bronze)
    f.tri(point(a,.211),point(b,.211),point(0,0),copper,K.bronze)
  }
  sweep(d,t=>point(t*TAU,.298),n,.011,gilt,K.bronze,5)
  sweep(d,t=>[-.203,.705+.081*sin(t*PI),.089*cos(t*PI)],10,.021,iron,K.bronze,6)
}

function wok(g:Build){
  const f=g.detail(1),d=g.detail(2)
  burner(g)
  spin(f,[[0,.137],[.126,.14],[.232,.187],[.309,.285],[.342,.338],[.351,.36,copper],
    [.334,.369],[.316,.337],[.267,.283],[.182,.215],[.085,.188],[0,.185]],iron,K.bronze,n+6)
  const a:Pt=[-.293,.314,0],b:Pt=[-.463,.411,.066],c:Pt=[-.858,.499,.206]
  d.tube(a,b,.047,.028,black,7,K.bronze)
  d.tube(b,c,.041,.047,roast,8,K.wood)
  d.tube([-.443,.405,.059],[-.493,.418,.075],.045,.046,gilt,8,K.bronze)
  sweep(d,t=>[.323+.101*sin(PI*t),.354+.03*sin(PI*t),.08*cos(PI*t)],7,.015,black,K.bronze,6)
  for(let i=0;i<14;i++){
    const t=i*2.399,z=.168*cos(t),x=.166*sin(t)
    const q=d.at(x,.278+.017*sin(i*4),z,t)
    q.oval(0,0,0,.074,.034,.046,i%3===0?0xee9538:i%2?0xe6d496:0x7dac52,K.enamel,6,3)
    if(i%3===1)q.quad([-.081,.012,.021],[-.004,.066,-.024],[.039,.012,.023],[.028,-.02,.056],0x4c783e,K.cloth)
  }
  d.oval(0,.298,0,.127,.041,.118,0xf0c26f,K.enamel,10,4)
}

// The herb-green splashback fills only the two open cooking bays, with a
// folded copper canopy and a chimney seated against the beam above it.
function hood(g:Build){
  const f=g.detail(1),d=g.detail(2),a=g.detail(3)
  f.box(0,.87,-.328,4.011,1.724,.08,0x394a47,K.panel)
  for(let j=0;j<6;j++)for(let i=0;i<12;i++){
    const x=(i-5.5)*.33,y=.882+j*.266
    const dye=(i+2*j)%3?0x4a8473:0x428174
    const p=(u:number,v:number):Pt=>[x+u,y+v,-.284]
    d.quad(p(-.16,0),p(.16,0),p(.16,.257),p(-.16,.257),dye,K.enamel)
    if(j===4){
      d.quad([x-.11,y+.128,-.279],[x,y+.046,-.279],[x+.11,y+.128,-.279],[x,y+.209,-.279],gilt,K.enamel)
    }
  }
  for(const s of sides){
    const f=g.at(s*1.015,0,0)
    f.detail(2).box(0,2.51,.141,2.047,.086,.938,iron,K.bronze)
    f.detail(2).box(0,2.557,.605,2.035,.081,.057,gilt,K.bronze)
    f.detail(2).box(0,2.49,.381,1.862,.022,.048,0xffdfa2,K.lamp)
    const cone=(i:number,top:boolean):Pt=>[(i===0||i===3?-1:1)*(top?.31:1.012),top?3.15:2.592,
      (top?.104:.137)+(i===0||i===1?1:-1)*(top?.233:.462)]
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      d.at(s*1.015).quad(cone(i,false),cone(j,false),cone(j,true),cone(i,true),i?0x3c5350:0x457169,K.bronze)
      a.at(s*1.015).rod(cone(i,false),cone(i,true),.017,copper,K.bronze,5)
    }
    f.detail(1).bevel(0,3.14,.104,.632,1.389,.467,0x344744,K.bronze,.033)
    for(const y of [3.145,3.774,4.419])f.detail(2).box(0,y,.104,.661,.079,.498,copper,K.bronze)
  }
  f.box(0,.859,-.001,3.97,.018,.925,0x8e8f83,K.bronze)
  kitchenRack(f.at(-.884,2.286,.033),1.231,jade)
  kitchenRack(f.at(1.074,2.286,.033),1.277,red)
  const board=f.at(0,.887,.154,.047)
  board.bevel(0,0,0,.833,.036,.566,0xdfa957,K.wood,.014)
  for(let j=0;j<3;j++){
    const k=board.detail(2).at(-.144,.048,j*.069,.098*j)
    k.tube([-.21,0,0],[.211,0,.017],.014,.035,j===1?0x54814c:0x699943,7,K.cloth)
    k.tube([.19,0,.017],[.258,0,.023],.032,.021,ivory,7,K.enamel)
  }
  for(let j=0;j<5;j++)board.post(.192+j*.031,.036,.03+.044*sin(j),.037,.022+j*.003,0xed9b3e,8,K.enamel)
}

// A clipped order rail offset from the existing valance. Each paper curls
// forward at the end. The crimson mark stays on its own slip's fold.
function orders(g:Build){
  const f=g.detail(2),d=g.detail(3)
  f.rod([-1.519,0,0],[1.519,0,0],.024,gilt,K.bronze,7)
  for(const s of sides)f.rod([s*1.43,0,0],[s*1.43,.796,-.046],.017,iron,K.bronze)
  for(let j=-4;j<=4;j++){
    if(j===2||j===-1)continue
    const x=j*.286+.033*sin(j*8)
    const h=.213+.062*sin(j*2.18)
    const p=(u:number,t:number,dz=0):Pt=>[x+u+.025*t*cos(j*1.991),-h*t,.018+.047*t*t*t+dz]
    const color=j%3?ivory:0xffdb86
    f.quad(p(-.086,0),p(-.086,.7),p(.086,.7),p(.086,0),color,K.cloth)
    f.quad(p(-.086,.7),p(-.086,1),p(.086,1),p(.086,.7),color,K.cloth)
    f.box(x,-.029,.025,.053,.059,.02,j%2?jade:red,K.enamel)
    for(let i=0;i<4;i++){
      const y=.241+i*.123
      d.quad(p(-.057,y,.01),p(-.057,y+.061,.01),p(i%2?.017:.059,y+.061,.01),p(i%2?.017:.059,y,.01),iron,K.lacquer)
    }
    d.quad(p(.031,.756,.008),p(.031,.913,.008),p(.062,.913,.008),p(.062,.756,.008),red,K.cloth)
  }
}

// Two contrasting carp are cut into the aisle rather than painted on
// through the door sills. Their fins follow the tangent of the curved body.
function fish(g:Build,color:number){
  const p=(t:number,v:number,h=0):Pt=>{
    const a=.52+t*1.949,r=.564+.055*cos(t*PI)+v*(.018+.196*sin(t*PI)**.771*(1.37-t))
    return [r*sin(a),h,r*cos(a)]
  }
  for(let i=0;i<16;i++){
    const a=i/16,b=(i+1)/16
    for(const s of sides)g.quad(p(a,0),p(b,0),p(b,s),p(a,s),s>0?color:tint(color,.819),K.enamel)
  }
  for(const s of sides){
    g.tri(p(.413,s*.826,.003),p(.591,s*1.626,.003),p(.533,s*.661,.003),gilt,K.enamel)
    g.tri(p(.943,s*.783,.003),p(1,0,.003),[.029,.003,s<0?-.336:-.812],color,K.enamel)
  }
  const [x,,z]=p(.145,.385)
  g.at(x,.004,z,PI/4).flat(0,0,0,.062,.062,ivory,K.enamel)
  g.at(x,.007,z,PI/4).flat(0,0,0,.041,.041,iron,K.enamel)
}

export function kitchenFinishing(floor:Build,kitchen:Build){
  floor=floor.finishing()
  kitchen=kitchen.finishing()
  const shelf=kitchen.at(0,0,-1.041)
  hood(shelf)
  soup(shelf.at(-1.31,.877,.037))
  wok(shelf.at(1.46,.877,.131))
  orders(kitchen.at(0,2.578,2.292))
  for(let i=-1;i<=1;i++){
    const rail=floor.at(-7.267,3.861,i*3.817,half).detail(2)
    rail.box(0,0,0,3.744,.113,.129,roast,K.wood)
    rail.box(0,.014,.062,3.718,.032,.021,gilt,K.bronze)
    for(const side of sides){
      swag(rail.at(.9*side,0,0),1.811,.591,i===0?red:jade,gilt,roast)
      rail.box(1.579*side,.015,-.091,.046,.063,.223,roast,K.wood)
    }
    tassel(rail.at(0,-.13,.033),.488,red,gilt)
  }
  const mosaic=floor.at(0,.015,-.07,.164).detail(2)
  band(mosaic,0,.976,.021,roast)
  band(mosaic,0,.904,.031,jade)
  fish(mosaic,0xb13829)
  fish(mosaic.at(0,0,0,PI),0x216361)
}
