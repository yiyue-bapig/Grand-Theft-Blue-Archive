import {Build,K} from '../geometry'
import type {City} from '../city'
import {compact} from '../build-mode'
import {PI,TAU,half,sin,cos,tint,type Pt} from '../math'
import {P,crayons} from './kindergartenArt'
import {surface} from './eastCarve'
import {sweep} from './harborForms'

const brass=0xdf9957,pencil=0x355564

// A soft rectangular shell rather than a rectangular block. The folded lid
// follows the same corner radius, with a separate welt and a front pocket.
function satchel(g:Build,dye:number,trim:number){
  const f=g.detail(2),d=g.detail(3)
  const profile=[[.161,.009,.11],[.197,.024,.139],[.216,.091,.157],[.214,.337,.156],
    [.188,.421,.133],[.158,.443,.097],[.107,.451,.054]]
  const shape=(v:number)=>Math.sign(v)*Math.abs(v)**.51
  surface(f,compact?12:16,profile.length-1,(u,_v,_i,j)=>{
    const [x,h,z]=profile[j]
    return [x*shape(sin(u*TAU)),h,z*shape(cos(u*TAU))]
  },dye,K.cloth)
  f.oval(0,.439,0,.164,.022,.095,dye,K.cloth,10,4)
  const flap=(x:number,t:number):Pt=>[x*(.182+.021*t),.446-.213*t+.036*t*x*x-.021*x*x,
    .041+.139*(1-(1-t)**4)-.037*x**4]
  surface(f,compact?6:10,6,(u,v)=>flap(1-u*2,v),trim,K.cloth,false)
  sweep(d,t=>flap(1-t*2,1),8,.006,0xffdfac,K.cloth,4)
  const lip=(x:number,v:number):Pt=>[x*.163,.047+.144*v+.014*x*x,.123+.077*(1-x**4)+.006*sin(v*PI)]
  surface(f,compact?6:10,3,(u,v)=>lip(u*2-1,v),tint(dye,.892),K.cloth,false)
  sweep(d,t=>lip(t*2-1,1),7,.006,trim,K.cloth,4)
  f.bevel(0,.133,.187,.067,.171,.027,0x805043,K.lacquer,.009)
  f.bevel(0,.181,.206,.097,.061,.021,brass,K.bronze,.008)
  d.box(0,.194,.219,.059,.036,.009,pencil,K.enamel)
  d.box(0,.198,.224,.046,.027,.007,0xffd269,K.bronze)
  sweep(f,t=>[.091*cos(t*PI),.444+.078*sin(t*PI),-.03],9,.013,dye,K.cloth,5)
  for(const s of [-1,1]){
    sweep(f,t=>[s*(.091+.075*sin(PI*t)),.089+.331*t,-.079-.125*sin(PI*t)**.695],8,.021,dye,K.cloth,5)
    d.oval(.134*s,.289,.168,.013,.014,.009,P.cream,K.enamel,7,3)
  }
  if(!compact){
    const t=d.at(.192,.272,.061,.921)
    t.rod([0,.032,0],[0,-.096,.038],.005,brass,K.bronze,4)
    t.oval(0,-.093,.041,.031,.035,.017,P.lemon,K.enamel,7,4)
    t.oval(.003,-.092,.051,.012,.018,.009,P.cream,K.enamel,6,3)
  }
}

// A timetable intended to be legible from across the classroom. Music,
// movement, painting, gardening and reading each have their own picture.
function timetable(g:Build){
  const f=g.detail(1),d=g.detail(2)
  f.bevel(0,0,0,2.165,1.764,.091,P.beech,K.wood,.038)
  f.bevel(0,.062,.045,2.04,1.641,.029,P.cream,K.plaster,.013)
  f.bevel(0,1.377,.065,1.988,.273,.025,P.teal,K.enamel,.012)
  f.sign(0,1.395,.081,.729,.224,'课程表',P.cream,P.teal,'text')
  d.sign(0,1.169,.073,1.858,.184,'一   二   三   四   五',pencil,P.cream,'text')
  for(let i=-2;i<=2;i++){
    for(let j=0;j<4;j++){
      const type=[0,2,1,3,4,1,4,0,2,3,2,0,3,4,1,3,1,4,0,2][j*5+i+2]
      const h=d.at(i*.378,1.012-j*.252,.069)
      const dye=[0xe98875,0x8ec489,0x6cadc0,0xe8b04e,0xb984a7][type]
      h.quad([-.175,-.119,0],[.175,-.119,0],[.175,.106,0],[-.175,.106,0],dye,K.cloth)
      if(type===0){
        for(const s of [-1,1])h.quad([0,-.062,.01],[s*.097,-.034,.01],[s*.097,.065,.01],[0,.034,.01],s>0?P.snow:P.cream)
        h.box(0,-.068,.01,.008,.109,.008,dye)
      }else if(type===1){
        for(const s of [-1,1])h.quad([0,-.037,.014],[s*.072,-.008,.014],[s*.096,.069,.014],[s*.017,.034,.014],P.cream)
        h.tri([-.011,-.076,.011],[.011,-.076,.011],[0,.057,.011],pencil)
      }else if(type===2){
        h.box(.027,-.043,.011,.024,.117,.01,P.cream)
        h.tri([.031,.074,.015],[.032,.018,.015],[.084,.044,.015],P.cream)
        h.oval(-.006,-.045,.016,.046,.034,.01,P.cream,K.plain,7,3)
      }else if(type===3){
        h.quad([-.081,.038,.013],[.046,-.071,.013],[.086,-.034,.013],[-.044,.074,.013],P.cream)
        h.tri([-.082,.037,.014],[-.042,.072,.014],[-.095,.086,.014],pencil)
      }else{
        for(let s=0;s<8;s++){
          const p=(u:number,r:number):Pt=>[r*cos(u*PI/4),r*sin(u*PI/4),.019]
          h.quad(p(s,.051),p(s,.081),p(s+1,.081),p(s+1,.051),P.cream)
        }
        h.tri([-.061,.012,.018],[.06,-.013,.018],[.06,.012,.018],P.cream)
      }
    }
  }
  for(const s of [-1,1]){
    f.oval(s*.921,1.509,.08,.049,.049,.026,P.butter,K.enamel)
    d.rod([s*.414,1.509,.084],[s*.768,1.509,.084],.009,P.cream,K.cloth,5)
  }
}

// A pair of picture ledges in the existing east reading niche. Books lean
// against the wall with their spines, page blocks and bottom lips visible.
function pictureBooks(g:Build){
  const f=g.detail(2),d=g.detail(3)
  for(let j=0;j<2;j++){
    const row=f.at(0,.603+j*.601,.106)
    row.bevel(0,0,0,1.968,.058,.221,P.beech,K.wood,.015)
    row.box(0,.046,.093,1.937,.059,.034,j?P.teal:P.coral,K.enamel)
    for(let i=-2;i<=2;i++){
      const u=row.at(i*.368,.058,.039,.013*sin(i*2.19))
      const c=crayons[(i+2+j*3)%6],h=.317+.081*cos(.819*i+j)
      const p=(x:number,t:number,z=0):Pt=>[x,t*h,z-.091*t]
      u.quad(p(-.164,0),p(.164,0),p(.164,1),p(-.164,1),c,K.cloth)
      u.quad(p(-.164,1),p(.164,1),p(.164,1,-.039),p(-.164,1,-.039),P.cream)
      u.quad(p(-.164,0,-.04),p(-.164,0),p(-.164,1),p(-.164,1,-.04),tint(c,.7),K.cloth)
      const s=(x:number,y:number)=>p(x,y,.006)
      if(i%2){
        u.quad(s(-.073,.267),s(.064,.267),s(.064,.531),s(-.073,.531),P.cream)
        u.tri(s(-.103,.533),s(0,.779),s(.113,.533),P.wine)
      }else{
        u.tri(s(-.131,.241),s(.112,.241),s(.059,.796),P.snow)
        u.tri(p(-.035,.241,.011),p(.137,.241,.011),p(.038,.54,.011),P.teal)
      }
      if(!compact)d.at(i*.368,.058,.039).quad(p(-.121,.889,.006),p(.054,.889,.006),p(.054,.926,.006),p(-.121,.926,.006),P.cream)
    }
  }
}

// Both hands follow the game's actual sky clock. Local pivot points on the
// dial keep the case and porcelain hour marks in the immutable city batch.
function dial(city:City,g:Build){
  const f=g.detail(1),d=g.detail(2)
  const drum=(r:number,z:number,color:number)=>f.tube([0,0,z-.066],[0,0,z],r,r-.006,color,32,K.enamel,true,false)
  drum(.447,.063,P.teal)
  drum(.408,.112,brass)
  drum(.384,.128,P.snow)
  for(let j=0;j<12;j++){
    const a=TAU*j/12,c=sin(a),s=cos(a)
    const p=(r:number):Pt=>[c*r,s*r,.136]
    d.rod(p(j%3===0?.241:.287),p(.336),j%3===0?.021:.011,j%3===0?P.rose:pencil,K.enamel,5)
  }
  d.oval(0,0,.185,.044,.044,.045,P.coral,K.enamel)
  for(const minute of [true,false]){
    const group=city.moving(g.at(0,0,minute?.186:.161),r=>{
      const len=minute?.269:.183,w=minute?.014:.021
      r.quad([-w,-.04,0],[w,-.04,0],[.009,len,0],[-.009,len,0],pencil,K.enamel)
    },false)
    group.name=minute?'梅花园教室 · 分针':'梅花园教室 · 时针'
    const hand=group.children[0]
    const sync=()=>{
      const z=-(city.studio.hour??14.6)*TAU/(minute?1:12)
      if(z===hand.rotation.z)return
      hand.rotation.z=z
      hand.updateMatrixWorld(true)
    }
    sync()
    hand.onBeforeRender=sync
  }
}

// Folded paper swallows hang above the open floor, with a ridge through the
// body, two creased wings and cut tails. Cords terminate at the timber beam.
function flock(g:Build){
  const d=g.detail(2)
  d.rod([-1.31,3.674,0],[1.31,3.674,0],.017,P.timber,K.wood,6)
  for(const j of [-1,1])d.rod([0,3.944,0],[j*1.141,3.674,0],.009,P.timber,K.wood,5)
  for(let i=-2;i<=2;i++){
    const f=d.at(i*.569,3.674,0,i*.482+.247)
    const h=.562+.233*sin(i*2.49+.731)
    const q=f.at(0,-h,0),c=crayons[i+2]
    f.rod([0,0,0],[0,-h+.067,0],.006,P.beech,K.cloth,4)
    for(const k of [-1,1]){
      q.tri([0,0,-.212],[k*.058,-.021,.109],[0,.071,0],c,K.cloth)
      q.tri([0,.071,0],[k*.058,-.021,.109],[k*.106,.025,.257],tint(c,.94),K.cloth)
      q.tri([0,.071,0],[k*.329,.239,-.081],[k*.062,.116,.081],P.cream,K.cloth)
      q.tri([k*.062,.116,.081],[k*.329,.239,-.081],[k*.206,.094,.072],c,K.cloth)
      q.tri([k*.062,.116,.081],[k*.058,-.021,.109],[0,.071,0],c,K.cloth)
    }
    q.tri([0,.021,-.192],[-.028,0,-.161],[.028,0,-.161],P.amber,K.enamel)
  }
}

export function schoolDays(city:City,g:Build){
  g=g.finishing()
  // Existing storage top is 1.315 above the classroom datum.
  for(const [i,x]of [-9.476,-5.629,-.857,.076,2.334].entries())
    satchel(g.at(x,1.307,-6.676,.077*sin(i*3.714)),crayons[i],i%2?P.teal:P.rose)
  for(const [i,x]of [-1.174,8.226].entries())
    satchel(g.at(x,1.307,6.676,PI+.033*cos(i)),i?P.teal:P.lemon,i?P.amber:P.blue)
  timetable(g.at(-6.667,1.119,7.018,PI))
  pictureBooks(g.at(11.848,0,3.856,-half))
  dial(city,g.at(11.848,3.073,3.856,-half))
  flock(g.at(0,0,4.682))
}
