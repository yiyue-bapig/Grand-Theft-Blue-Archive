import {Build,K} from '../geometry'
import {sides} from '../craft'
import {sin,cos,TAU,PI,tint,blend,type Pt} from '../math'
import {sweep,roundel,spin} from './harborForms'
import {petal,rosette} from '../ornament'
import {jadeSeal} from './landmarkFinishes'
import type {City} from '../city'

const red=0x811d23,gold=0xf1bd62,bronze=0xa16e37,black=0x2b2222
const silk=0xc64132,jade=0x398679,ink=0x1d4040

// A drilled bi disc. Separate rounded inner and outer edges catch the light
// across the central hole when viewed almost parallel to the display stand.
function jadeDisc(g:Build,near:boolean){
  const f=g.at(0,.282)
  const band=(r:number,z:number,t:number):Pt=>[r*cos(t),r*sin(t),z]
  const rings=[[.059,-.019],[.064,-.026],[.187,-.026],[.206,-.021],[.211,-.008],
    [.211,.012],[.198,.024],[.065,.024],[.059,.017]]
  for(let j=0;j<rings.length;j++){
    const [r,z]=rings[j],[rr,zz]=rings[(j+1)%rings.length]
    const n=near?52:24
    for(let i=0;i<n;i++){
      const a=i*TAU/n,b=(i+1)*TAU/n
      const pigment=(u:number,v:number)=>{
        const key=.51+.211*sin(3*u+v*6)+.106*sin(7*u+v*13)+.132*cos(14*u-v*28)
        return blend(0x1d645f,0x92daa9,key)
      }
      f.quad(band(r,z,a),band(r,z,b),band(rr,zz,b),band(rr,zz,a),jade,K.enamel,undefined,undefined,
        [pigment(a,r),pigment(b,r),pigment(b,rr),pigment(a,rr)])
    }
  }
  const d=f.detail(3)
  for(const radius of [.078,.181])roundel(d.at(0,0,.025),radius,.0042,gold,K.bronze,near?40:22)
  for(let i=0;i<12;i++){
    const a=i*PI/6
    petal(d,.096*sin(a),.096*cos(a),.025,.066*sin(a+.34),.066*cos(a+.34),.015,.013,0xd1edc7,K.enamel)
    if(near){
      const u=a+.24
      d.tube([.139*sin(u),.139*cos(u),.024],[.139*sin(u),.139*cos(u),.031],.0076,.0056,gold,6,K.gold)
      const point=(t:number,l:number):Pt=>[l*sin(a+t),l*cos(a+t),.0269]
      d.quad(point(0,.191),point(.17,.191),point(.17,.197),point(0,.197),0xa9d9b8,K.enamel)
    }
  }
  for(const s of sides){
    g.beam([s*.18,0,.003],[s*.102,.118,.003],.042,.049,black,K.lacquer)
    g.bevel(s*.104,.077,.036,.032,.069,.019,bronze,K.bronze,.008)
  }
  g.bevel(0,0,0,.478,.049,.175,black,K.lacquer,.016)
  g.bevel(0,.045,0,.331,.032,.141,bronze,K.bronze,.007)
}

function censer(g:Build,near:boolean){
  for(let i=0;i<3;i++){
    const a=i*TAU/3
    g.tube([.173*cos(a),.008,.173*sin(a)],[.126*cos(a),.142,.126*sin(a)],.026,.041,bronze,8,K.bronze)
    if(near)g.at(.173*cos(a),.002,.173*sin(a)).post(0,0,0,.03,.021,0xd5a650,8,K.gold,.024)
  }
  const segments=near?28:18
  spin(g,[[.038,.079],[.162,.115],[.198,.149],[.209,.222],[.174,.267],[.141,.277],[.164,.298]],0x155957,K.enamel,segments)
  spin(g,[[.168,.291],[.196,.304,gold],[.197,.318],[.165,.322],[.144,.362],[.095,.395],[.027,.407],[0,.411]],0xd69b4f,K.bronze,segments)
  if(near){
    spin(g,[[.029,.393],[.065,.408],[.067,.417],[.039,.426],[.03,.44],[.045,.446],[.043,.463],[.011,.492],[0,.497]],gold,K.bronze,14)
    for(const [y,r]of [[.127,.181],[.246,.198],[.284,.156],[.325,.168]])
      g.tube([0,y,0],[0,y+.009,0],r+.001,r-.004,gold,24,K.gold,false)
  }else g.oval(0,.437,0,.047,.045,.047,gold,K.bronze,10,4)
  for(const s of sides){
    sweep(g,t=>[s*(.187+.096*sin(t*PI)),.186+.135*t+.034*sin(t*PI),0],11,t=>.012+.012*cos(t*PI)**2,gold,K.bronze)
  }
  for(let i=0;i<10;i++){
    const a=i*TAU/10,q=g.detail(3).at(0,0,0,a)
    // Flush dark vents follow the dome. Standing pegs on its outside rim
    // used to protrude into the silhouette.
    const p=(x:number,h:number):Pt=>[x,.342+h,.158-.6*h]
    q.quad(p(-.014,0),p(0,-.017),p(.014,0),p(0,.018),0x492a24,K.lacquer)
    petal(q,0,.166,.205,.029,.071,.018,.012,gold,K.gold)
    if(near){
      const k=q.at(0,0,0,PI/10)
      petal(k,0,.176,.206,-.017,.049,.012,.007,0xace0bc,K.enamel)
      q.tube([.005,.184,.202],[.005,.184,.224],.008,.006,bronze,6,K.gold)
      const u=(x:number,y:number):Pt=>[x,.367+y,.143-1.45*y]
      k.quad(u(-.014,0),u(0,-.012),u(.014,0),u(0,.013),0x4c2b20,K.lacquer)
    }
  }
}

function pearlCase(g:Build,near:boolean){
  g.bevel(0,0,0,.621,.147,.315,black,K.lacquer,.024)
  g.bevel(0,.128,0,.621,.031,.315,bronze,K.bronze,.009)
  g.bevel(0,.153,0,.583,.026,.289,silk,K.silk,.012)
  g.bevel(0,.133,-.137,.618,.315,.073,black,K.lacquer,.023)
  g.bevel(0,.169,-.104,.575,.242,.018,bronze,K.bronze,.008)
  g.bevel(0,.18,-.094,.551,.219,.017,red,K.silk,.008)
  rosette(g.detail(3).at(0,.286,-.083),gold,.094,0,8)
  g.bevel(0,.055,.169,.072,.094,.018,gold,K.bronze,.008)
  for(const s of sides)g.box(.223*s,.04,.16,.037,.101,.008,bronze,K.bronze)
  const f=g.detail(3)
  if(near){
    for(const s of sides){
      f.rod([.23*s,.177,-.077],[.121*s,.177,-.077],.012,gold,K.bronze,9)
      f.rod([.23*s,.048,.166],[.23*s,.124,.166],.006,gold,K.gold,6)
      for(const k of sides)petal(f,.145*s,.277,-.073,s*.089,k*.049,.016,.012,bronze,K.gold)
    }
    f.oval(0,.096,.187,.02,.021,.01,jade,K.enamel,8,4)
    roundel(f.at(0,.054,.192),.022,.0041,gold,K.gold,12)
    spin(f.at(0,0,.021),[[.065,.18],[.074,.186],[.069,.206],[.056,.21],[.055,.204]],gold,K.gold,14)
  }
  for(let i=0;i<22;i++){
    const a=i*TAU/22
    const x=.216*sin(a),z=.095*cos(a)+.023
    f.oval(x,.202,z,.019,.021,.021,i%6?0xffedce:gold,K.enamel,near?9:6,near?5:3)
    if(near){
      f.oval(x-.004,.215,z+.013,.004,.004,.004,0xfffaeb,K.lamp,5,3)
      const b=(i+1)*TAU/22
      f.rod([x,.202,z],[.216*sin(b),.202,.095*cos(b)+.023],.0032,gold,K.bronze,4)
    }
  }
  g.oval(0,.214,.021,.066,.044,.052,jade,K.enamel,10,5)
}

// Small public-facing lacquer plinths preserve the original table footprint.
export function exhibit(g:Build,kind:number,shelf=false,turntable?:City){
  const d=g.detail(2)
  d.bevel(0,0,0,.812,.059,.363,black,K.lacquer,.019)
  d.bevel(0,.057,0,.762,.014,.346,bronze,K.bronze,.005)
  d.bevel(0,.07,0,.74,.025,.337,red,K.silk,.009)
  const a=d.at(0,.095)
  const close=!shelf&&g.z< -135&&g.z> -148
  if(turntable)jadeSeal(turntable,a)
  else if(kind%3===0)jadeDisc(a,close)
  else if(kind%3===1)censer(a,close)
  else pearlCase(a,close)
  if(!shelf){
    const q=d.at(0,.005,.319)
    q.bevel(0,0,0,.386,.044,.168,black,K.lacquer,.014)
    q.bevel(0,.019,0,.333,.143,.033,ink,K.enamel,.009)
    q.sign(0,.027,.018,.319,.124,kind%3===0?'古玉':kind%3===1?'铜器':'珠宝',gold,ink)
  }
}

export function abacus(g:Build){
  const d=g.detail(2),n=g.detail(3)
  const wood=0x8c4635
  d.bevel(0,0,0,.838,.032,.469,black,K.lacquer,.014)
  for(const s of sides){
    d.bevel(s*.402,.026,0,.039,.067,.463,wood,K.wood,.009)
    d.bevel(0,.026,s*.211,.821,.067,.041,wood,K.wood,.008)
    for(const k of sides)n.post(s*.389,.093,k*.21,.013,.006,gold,7,K.gold)
  }
  d.box(0,.04,-.076,.814,.052,.023,bronze,K.bronze)
  for(let j=-5;j<=5;j++){
    const x=j*.068
    d.rod([x,.054,-.205],[x,.054,.211],.005,bronze,K.bronze,5)
    const num=(j*j+3)%6
    for(let i=0;i<7;i++){
      const z=i<2?-.168+i*.043+(j%2?.009:0):-.035+(i-2)*.04+(i-2>=num?.041:0)
      n.oval(x,.058,z,.03,.025,.018,j%3===0?0xd38849:0xd2a064,K.wood,6,3)
    }
  }
}
