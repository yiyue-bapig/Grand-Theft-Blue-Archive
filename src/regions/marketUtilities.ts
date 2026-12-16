import { Build,K } from '../geometry'
import { C,sides } from '../craft'
import { PI,half,hypot,cos,sin,mix,type Pt } from '../math'
import type { City } from '../city'

// An exposed secondary structure sits just outside the painted beams. It
// carries the wiring, retracting blinds, eave lamps and backlit shop signs.
const steel=0x37404c, edge=0x697583, enamel=0xd7d9d0
const black=0x222832, amber=0xf8b53b, light=0xffefc2, aqua=0xa1eeec

function stripes(g:Build,n:number,pitch:number,h:number){
  for(let i=0;i<n;i++){
    const x=(i-n/2)*pitch,a=pitch*.489,b=pitch*.375
    g.quad([x,0,0],[x+a,0,0],[x+a+b,h,0],[x+b,h,0],amber,K.gold)
  }
}

// A shallow external air-conditioning cassette with a shaded impeller,
// intake vanes, access cover and bundled conduit leading to the eaves.
export function condenser(g:Build,height:number,side=1){
  const q=g.detail(1),d=g.detail(2)
  q.box(0,0,.278,1.729,.936,.498,steel)
  q.box(0,.057,.322,1.672,.824,.521,0xcad0cb)
  q.box(-.324,.102,.592,.926,.747,.048,black)
  q.box(.466,.142,.607,.471,.636,.055,edge)
  for(let i=0;i<6;i++)d.box(.465,.175+i*.098,.649,.444,.047,.061,0xb1babb)
  for(let i=0;i<7;i++){
    const a=i*PI/3.5
    const blade=(r:number,t:number):Pt=>[-.331+r*cos(t),.467+r*sin(t),.62]
    d.quad(blade(.065,a),blade(.315,a+.231),blade(.318,a+.702),blade(.063,a+.578),edge)
  }
  for(let j=-2;j<=2;j++)d.box(-.331+j*.143,.112,.645,.017,.707,.016,steel)
  d.tube([-.33,.47,.632],[-.33,.47,.682],.085,.071,enamel,8)
  d.box(.699,.781,.613,.166,.043,.033,aqua,K.lamp)
  for(const j of sides){
    q.box(j*.587,-.061,.261,.096,.101,.733,edge)
    q.box(j*.587,-.313,.071,.107,.578,.113,steel)
    q.beam([j*.587,-.301,.11],[j*.587,-.055,.58],.059,.062,steel)
    const x=(1.081+.07*j)*side
    q.rod([.829*side,.386+.067*j,.261],[x,.386+.067*j,.261],.039,steel,K.plain,5)
    q.rod([x,.386+.067*j,.261],[x,height,.261],.039,steel,K.plain,5)
  }
  q.box(1.076*side,.876,.236,.287,.095,.137,amber)
}

export function sunshade(g:Build,w:number,reach=.862){
  const q=g.detail(1),d=g.detail(2)
  g.box(0,0,reach/2,w,.104,reach,steel)
  q.box(0,.032,reach,w+.121,.11,.139,edge)
  q.box(0,-.076,reach*.82,w*.91,.064,.109,light,K.lamp)
  for(const s of sides){
    const x=s*(w/2-.131)
    q.box(x,-.111,reach/2,.078,.126,reach+.092,steel)
    q.rod([x,.595,0],[x,.14,reach*.85],.026,steel,0,5)
    q.box(x,.518,.057,.123,.128,.118,0x9aa4a7)
    q.box(x,-.108,reach+.042,.168,.11,.12,amber)
  }
  for(let i=0;i<6;i++)d.box(0,.109,(i+.5)*reach/6,w-.218,.046,reach*.105,0x778591)
}

function feeder(g:Build,a:Pt,b:Pt,sag:number){
  const d=g.detail(1),nx=b[2]-a[2],nz=a[0]-b[0],l=hypot(nx,nz)
  const point=(t:number,i:number):Pt=>[
    mix(a[0],b[0],t)+i*nx/l*.131,
    mix(a[1],b[1],t)-sag*(1+.108*i)*4*t*(1-t)+i*.071,
    mix(a[2],b[2],t)+i*nz/l*.131
  ]
  for(let i=-1;i<=1;i++){
    for(let j=0;j<10;j++)d.rod(point(j/10,i),point((j+1)/10,i),i===0?.038:.022,black,0,4)
  }
  for(const t of [.1,.5,.9]){
    d.beam(point(t,-1),point(t,1),.098,.095,edge)
    const [x,y,z]=point(t,0)
    d.box(x,y-.059,z,.091,.121,.133,amber,K.gold)
  }
}

// A compact lit line diagram. Its repeated angular rings and paired white
// dashes can also be seen on the hardware at each end of the raised walkway.
function guide(g:Build){
  const q=g.detail(1)
  g.box(0,0,0,.81,2.217,.302,steel)
  g.collider(0,0,0,.844,2.218,.337,'prop','metal')
  g.box(0,0,0,.974,.163,.46,black)
  g.box(0,2.102,0,.902,.107,.346,enamel)
  g.box(0,.791,.157,.735,1.248,.043,0x192e3a)
  g.box(0,1.946,.193,.61,.057,.028,light,K.lamp)
  const path:Pt[]=[[-.261,.927,.204],[-.11,1.084,.204],[-.11,1.447,.204],[.119,1.672,.204],[.244,1.672,.204]]
  for(let j=1;j<path.length;j++)q.beam(path[j-1],path[j],.017,.023,aqua,K.lamp)
  for(const p of path)q.box(p[0],p[1]-.026,.213,.055,.055,.016,light,K.lamp)
  for(const z of [.199,-.184])q.box(-.362,.242,z,.044,1.771,.035,amber,K.lamp)
  q.box(.184,.453,.163,.157,.146,.058,black)
  q.box(.181,.522,.197,.108,.017,.015,aqua,K.lamp)
  stripes(q.at(.093,.265,.155),4,.127,.082)
}

export function marketSystems(city:City,g:Build){
  const front=g.at(-71.5,0,-114.425)
  const supports=front.detail(1)
  // The bracket under the noodle bowl is fixed to both floors.
  for(const j of sides){
    const x=3.565+.661*j
    front.box(x,5.412,.269,.197,2.878,.268,steel)
    front.beam([x,5.712,.349],[x,6.543,1.994],.157,.176,edge)
    front.beam([x,7.794,.336],[x,6.543,1.994],.118,.133,steel)
    supports.box(x,5.719,.382,.321,.198,.168,amber)
    supports.box(x,6.229,.401,.054,1.102,.037,light,K.lamp)
    const f=front.at(j*7.658,0,.487)
    f.box(0,.218,0,.224,4.686,.237,steel)
    for(const s of sides)f.detail(1).post(.083*s,.244,.143,.035,4.128,edge,5)
    for(const y of [.169,.593,2.659,4.143])f.detail(1).box(0,y,0,.286,.096,.359,enamel)
    f.box(0,.772,.163,.169,.581,.091,black)
    f.box(0,.863,.219,.066,.334,.044,light,K.lamp)
    const hood=front.at(j*4.559,3.707,.262)
    sunshade(hood,6.225,.832)
    supports.box(j*4.556,2.916,1.94,6.039,.106,.137,steel)
    supports.box(j*4.556,2.968,2.019,5.866,.045,.041,light,K.lamp)
    supports.box(j*6.989,2.802,1.901,.189,.21,.263,black)
    supports.box(j*6.989,2.853,2.048,.096,.094,.038,amber)
  }
  const beam=front.at(0,4.773,.453)
  beam.box(0,0,0,15.774,.175,.173,steel)
  for(let i=-3;i<=3;i++)beam.detail(1).box(i*2.206,.005,.099,.121,.176,.089,enamel)
  // Double-sided light box between the fabric banner and upper awning.
  const blade=front.at(-7.549,0,0,half)
  for(const y of [3.408,6.257]){
    blade.box(-1.807,y,0,3.818,.118,.131,steel)
    blade.box(-3.63,y-.049,0,.137,.222,.208,amber)
    blade.beam([-.068,y+.582,0],[-1.065,y+.048,0],.091,.094,edge)
  }
  blade.box(-2.934,3.491,0,1.34,2.769,.288,black)
  for(const s of sides){
    const f=blade.at(-2.934,3.617,s*.154,s>0?0:PI)
    f.sign(0,0,0,.918,2.474,'手打拉面',0xffdf85,0x97232a,'vertical')
    f.box(-.566,-.064,.005,.084,2.635,.047,light,K.lamp)
    f.box(.567,.218,.005,.051,2.36,.043,enamel)
    stripes(f.at(.532,-.024,.009),2,.083,.113)
  }
  city.lamp(blade,-2.942,3.157,0,1.127)
  // Street utilities converge at the back of the kitchens, away from the
  // roof route and the run-up to the stairs.
  condenser(g.at(-63.601,2.108,-120.711,half),2.49)
  condenser(g.at(-79.378,2.627,-122.841,-half),2.079,-1)
  condenser(g.at(-76.78,2.218,-125.982,PI),2.305)
  condenser(g.at(-56.202,2.352,-91.026),1.897)
  condenser(g.at(-36.251,2.361,-90.166,-half),1.911,-1)
  condenser(g.at(-100.193,2.254,-128.28,half),1.877)
  for(const [x,z,w,y]of [[-91.208,-115.091,10.78,4.058],[-53.51,-111.791,12.124,4.665],[-31.999,-111.988,8.506,4.222]]){
    sunshade(g.at(x,y,z+.232),w,.813)
  }
  sunshade(g.at(-57.776,4.121,-100.113,PI),13.217)
  sunshade(g.at(-74.742,4.209,-99.944,PI),10.018)
  sunshade(g.at(-36.41,4.418,-96.017,-half),15.114)
  sunshade(g.at(-71.5,4.319,-126.273,PI),5.377)
  feeder(g,[-95.608,6.573,-114.768],[-78.953,6.864,-114.161],.783)
  feeder(g,[-64.031,5.206,-114.089],[-59.844,4.578,-112.538],.672)
  feeder(g,[-56.333,5.129,-119.785],[-57.217,6.048,-134.539],1.214)
  feeder(g,[-75.667,6.733,-125.829],[-69.273,7.955,-135.893],.83)
  feeder(g,[-88.314,7.53,-126.108],[-87.212,6.331,-135.128],.848)
  feeder(g,[-69.718,6.614,-99.542],[-64.429,7.331,-99.809],.551)
  guide(g.at(-48.777,0,-91.784,PI+.129))
  guide(g.at(-43.743,0,-111.358,.141))
  guide(g.at(-36.754,0,-77.529,-.265))
  const top=g.at(0,5.4,-80)
  for(const s of sides){
    const f=top.at(-46.75,0,1.858*s,s>0?0:PI)
    f.box(0,-.782,0,45.493,.314,.132,steel)
    f.box(0,-.803,.065,45.511,.074,.087,edge)
    f.box(0,-.528,.074,45.49,.052,.088,0xadb6b8)
    for(let i=-9;i<=9;i++){
      const x=i*2.357
      f.detail(1).box(x,-.786,.099,.16,.339,.125,edge)
      f.detail(1).box(x,-.671,.172,.097,.087,.029,i%3===1?amber:enamel)
      if(i%2===0)f.box(x+1.039,-.713,.096,1.67,.061,.056,light,K.lamp)
    }
    for(const x of [-67.34,-52.826,-48.157,-44.286,-37.72,-31.293,-25.57]){
      const leg=top.at(x,-5.4,1.676*s,s>0?0:PI)
      leg.box(0,3.149,.259,.169,1.383,.141,steel)
      leg.detail(1).box(0,3.322,.341,.063,.893,.038,light,K.lamp)
      leg.box(0,3.053,.235,.254,.156,.197,edge)
      for(const j of sides){
        if(s<0&&(x===-48.157||x===-44.286))continue
        leg.beam([0,3.509,.231],[j*.963,4.655,.231],.14,.117,steel)
        leg.detail(1).box(j*.912,4.505,.273,.221,.112,.126,amber)
      }
    }
    // Laminated anti-slip edge and unobtrusive luminous stair indicators.
    const x=-46.2+s*1.403
    g.beam([x,.032,-91.481],[x,5.426,-81.792],.096,.068,edge)
    for(let i=0;i<10;i++){
      g.detail(1).box(x,.183+i*.54,-91.377+.971*i,.111,.025,.177,light,K.lamp)
    }
    const ladder=top.at(-33.7+s*.455,0,1.977)
    ladder.box(0,-5.399,0,.092,5.65,.139,amber)
    ladder.box(0,-.17,.039,.148,.467,.159,black)
    ladder.box(0,.026,.109,.115,.206,.074,light,K.lamp)
  }
  // The yellow tabs also identify the first and last grab edges.
  for(const [z,y,w]of [[-70.865,.569,1.976],[-72.277,1.341,3.388],[-76.781,4.315,5.238]]){
    const f=g.at(-60.1,y,z)
    f.box(0,0,0,w,.161,.065,steel)
    f.box(0,.038,.031,w*.416,.054,.03,light,K.lamp)
    for(const j of sides)stripes(f.at(w*.364*j,.014,.042),3,.111,.124)
  }
}
