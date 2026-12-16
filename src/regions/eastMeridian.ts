import {ShapeUtils,Vector2} from 'three'
import {Build,K} from '../geometry'
import {sides} from '../craft'
import {compact} from '../build-mode'
import {PI,TAU,half,cos,sin,tint,type Pt,type XZ} from '../math'
import {mainland,gardenNW,gardenNE,gardenSW,gardenSE,southQuay,westHill,towerLand,wharf,
  bambooIsle,tearoomLand,mainRoad,towerLoop,westLoop} from '../ground'
import {blue,deep,foil,gold,jade,lacquer,ochre,timber,inlay,star} from './eastTrim'
import {spin,sweep} from './harborForms'
import {teaTray} from './harborTools'
import {band,tassel,windBell} from './roomCraft'

const sea=0x163d4a,turquoise=0x80d8cb,rust=0x9d3729

// The ceiling around the armillary is built down from the cross-beams.
// Eight folded brackets support an octagonal step and a suspended gilt dial.
// The lowest point (5.03 m) remains clear of the moving polar axis.
function coffer(g:Build){
  const d=g.detail(2),rim=g.detail(1),n=compact?32:48
  spin(rim,[[0,-.067],[2.84,-.067],[2.89,-.111,ochre],[3.04,-.111,ochre],
    [3.1,-.071],[3.12,.053],[3.11,.123,gold],[3.47,.152],[3.52,.179],[3.52,.263]],deep,K.lacquer,8)
  spin(rim,[[2.429,-.381],[2.478,-.39,gold],[2.522,-.358],[2.52,-.244],
    [2.468,-.219,foil],[2.402,-.244],[2.401,-.323],[2.429,-.381]],jade,K.bronze,n)
  band(d,-.078,2.296,.045,gold,n)
  band(d,-.08,1.956,.02,ochre,n)
  band(d,-.077,1.081,.063,foil,n)
  for(let i=0;i<8;i++){
    const t=i*PI/4,f=rim.at(0,0,0,t),a=f.detail(2)
    f.beam([0,.172,3.43],[0,-.249,2.47],.173,.107,timber,K.lacquer)
    a.beam([0,.123,3.39],[0,-.309,2.47],.072,.06,gold,K.bronze)
    f.post(0,-.049,3.291,.097,.676,ochre,8,K.bronze,.13)
    a.post(0,-.162,2.747,.096,.166,gold,7,K.gold)
    if(i%2)tassel(a.at(0,-.14,2.747),.91,rust,foil)
    const jewel=a.at(0,-.171,2.747)
    jewel.oval(0,0,0,.114,.094,.114,turquoise,K.enamel,8,4)
    // Paired facets alternate bright and oxidised bronze.
    for(const s of sides){
      const c=s<0?gold:ochre
      a.tri([0,-.094,.49],[s*.257,-.089,1.246],[0,-.103,1.897],c,K.bronze)
      a.tri([.059*s,-.107,.886],[s*.147,-.108,1.239],[0,-.109,1.52],jade,K.enamel)
      const y=i%2?2.152:2.126
      a.flat(s*.302,-.092,y,.121,.039,foil,K.gold)
      a.flat(s*.374,-.093,y-.083,.032,.203,foil,K.gold)
    }
    for(let j=-2;j<=2;j++){
      const mark=a.at(0,-.393,0,j*PI/20)
      mark.flat(0,0,2.461,j?.018:.06,j?.032:.069,foil,K.gold)
    }
  }
  spin(d,[[0,-.561],[.17,-.509],[.386,-.379,turquoise],[.423,-.326,gold],[.435,-.287],
    [.521,-.197],[.718,-.165,gold],[.731,-.067]],0xe3aa50,K.enamel,24)
}

// Each hanging standard is woven over the same pleats as its crest.
// The motif is cut into the fabric coordinates, so the curved silk never
// clips through a flat badge, even where the hem is gathered.
function standard(g:Build,side:number,front:boolean){
  const a=g.detail(1),d=g.detail(2),n=compact?12:18
  const silk=front?sea:0x28486a
  const p=(u:number,v:number,dz=0):Pt=>[u*.778,-v*(2.78+.416*(1-Math.abs(u))),
    (.017+.029*u*u)*sin(u*PI*3+.47*v)+.114*v*v+(.004+.009*u*u)*cos(u*PI*5)+dz]
  a.rod([-1.36,.024,0],[1.36,.024,0],.047,gold,K.bronze,8)
  for(const s of sides){
    a.box(.561*s,-.052,0,.072,.347,.067,ochre,K.bronze)
    a.oval(s*1.372,.024,0,.087,.085,.085,turquoise,K.enamel)
    tassel(d.at(s*.748,-2.753,.104),.584,rust,foil)
  }
  for(let i=0;i<n;i++){
    const u=i*2/n-1,v=(i+1)*2/n-1
    for(const [x,y,c]of [[0,.054,ochre],[.054,.256,silk],[.256,.458,silk],[.458,.66,silk],[.66,.862,silk],
      [.862,.876,foil],[.876,.941,jade],[.941,.957,gold],[.957,1,deep]]){
      const pigment=tint(c,.908+.091*cos(3*PI*(u+v)*.5))
      a.quad(p(u,x),p(u,y),p(v,y),p(v,x),pigment,K.cloth,[[u,x],[u,y],[v,y],[v,x]])
    }
  }
  for(const s of sides){
    const q=(u:number,v:number)=>p(s*u,v,.015)
    for(let i=0;i<4;i++){
      const t=.197*i+.06
      d.quad(q(.841,t),q(.841,t+.197),q(.893,t+.197),q(.893,t),gold,K.cloth)
    }
  }
  // A half-open sun with a cloud curl, mirrored about the centre aisle.
  const crest=(x:number,y:number)=>p(side*x,.451-y*.231,.039)
  const stroke=(a:number,b:number,r:number)=>crest(r*cos(a),r*sin(a)+b)
  for(let i=0;i<29;i++){
    const t=PI*(.26+1.576*i/29),u=t+1.576*PI/29
    d.quad(stroke(t,0,.708),stroke(u,0,.708),stroke(u,0,.627),stroke(t,0,.627),gold,K.cloth)
  }
  const line:XZ[]=[[-.596,-.281],[-.313,-.175],[-.076,.064],[-.203,.281],[-.073,.411],
    [.173,.358],[.227,.193],[.135,.112],[.082,.207]]
  const leaf=(i:number,dir:number)=>crest(line[i][0],line[i][1]+dir*(i===0?.018:.053))
  for(let i=1;i<line.length;i++)d.quad(leaf(i-1,-1),leaf(i,-1),leaf(i,1),leaf(i-1,1),foil,K.cloth)
  d.quad(crest(.526,.195),crest(.658,.028),crest(.506,-.11),crest(.348,.051),turquoise,K.cloth)
  d.quad(crest(0,-.859),crest(.252,-1.101),crest(0,-1.267),crest(-.252,-1.101),gold,K.cloth)
}

// Deposit trays occupy the free end of the original clerk's counter.
function dispatch(g:Build){
  const f=g.detail(2),d=g.detail(3)
  f.bevel(0,0,0,.514,.033,.746,lacquer,K.lacquer,.018)
  for(const s of sides){
    f.box(s*.241,.026,0,.031,.139,.745,timber,K.lacquer)
    f.box(s*.241,.153,0,.033,.015,.748,ochre,K.bronze)
    f.box(0,.021,s*.353,.468,.058,.028,timber,K.wood)
  }
  for(let j=-1;j<=1;j++){
    const a=f.at(0,.036,.207*j)
    a.box(0,.01,-.101,.436,.14,.029,blue,K.lacquer)
    const paper=(u:number,v:number):Pt=>[u*.39,.039+(.171+.033*j)*v+.054*j*u,.068-.108*v]
    a.quad(paper(-.5,0),paper(.5,0),paper(.5,1),paper(-.5,1),0xfce5ba,K.cloth)
    const mark=(u:number,v:number,delta=.006):Pt=>{
      const [x,y,z]=paper(u,v)
      return [x,y,z+delta]
    }
    d.tri(mark(-.5,1),mark(0,.499),mark(.5,1),0xe7bd85,K.cloth)
    d.quad(mark(-.063,.531,.01),mark(0,.402,.01),mark(.063,.531,.01),mark(0,.673,.01),rust,K.lacquer)
  }
}

export function meridianHall(g:Build){
  g=g.finishing()
  coffer(g.at(0,6.141,7.711))
  for(const side of sides){
    for(const z of [6.51,12.71])standard(g.at(side*7.431,5.959,z),side,z>10)
    dispatch(g.at(side*5.743-1.479,1.194,-.158))
    // The brass runner stops at the perimeter of the floor lotus.
    const d=g.detail(2)
    for(const [from,to]of [[-3.086,2.56],[12.86,17.881]]){
      const edge=d.at(side*2.211,.036,(from+to)*.5)
      edge.flat(0,0,0,.024,to-from,ochre,K.cloth)
      for(let i=-2;i<=2;i++){
        const fret=edge.at(0,.003,i*(to-from)*.189,PI/4)
        fret.flat(0,0,0,.178,.178,gold,K.cloth)
        fret.flat(0,.003,0,.117,.117,jade,K.cloth)
      }
    }
  }
}

// The model is engraved from the actual outlines of the occupied islands.
// The same plan on opposite faces of the lift shaft is readable in both
// directions. The party entering the lift still has the full landing width.
function relief(g:Build,east:boolean){
  const f=g.detail(1),d=g.detail(2),q=g.detail(3)
  const p=(x:number,z:number,y:number):Pt=>[x*.00782,-(z+11)*.00782,y]
  f.bevel(0,-1.798,.047,4.446,3.596,.116,timber,K.lacquer,.027)
  f.bevel(0,-1.697,.112,4.253,3.394,.046,sea,K.enamel,.015)
  inlay(d,0,0,.143,4.162,3.346,.027,foil)
  for(const k of sides){
    f.box(0,1.755*k-.051,.062,4.531,.102,.178,ochre,K.bronze)
    for(const j of sides)d.oval(2.128*k,1.624*j,.119,.057,.057,.046,foil,K.gold,8,4)
  }
  for(const [i,land] of [mainland,gardenNW,gardenNE,gardenSW,gardenSE,southQuay,westHill,towerLand,
    wharf,bambooIsle,tearoomLand].entries()){
    const h=.171+i*.0014,color=i===7?0xffbd66:i===0?0xc49b5a:i===5?0xb78e55:0x729785
    const pts=land.map(([x,z])=>p(x,z,h))
    const tris=ShapeUtils.triangulateShape(pts.map(([x,y])=>new Vector2(x,y)),[])
    for(const [a,b,c]of tris)d.tri(pts[a],pts[b],pts[c],color,K.enamel)
    for(let j=0;j<land.length;j++){
      const m=(j+1)%land.length
      const [x,y]=pts[j],[u,v]=pts[m]
      d.quad([x,y,.128],[u,v,.128],pts[m],pts[j],ochre,K.bronze)
    }
  }
  for(const line of [mainRoad,westLoop,towerLoop]){
    const m=line===mainRoad?line.length-1:line.length
    for(let i=0;i<m;i++)q.rod(p(...line[i],.196),p(...line[(i+1)%line.length],.196),.009,deep,K.bronze,4)
  }
  for(const [x,z]of [[0,-145],[-71,-120],[91,-93],[182,-10],[-114,-33],[-111,107],[32,129],[-170,-115],[0,0]]){
    const [u,v]=p(x,z,.194),r=x===182?.083:.043
    d.tube([u,v,.147],[u,v,.227],r,r*.807,x===182?rust:gold,8,K.bronze)
    d.oval(u,v,.226,r*.648,r*.648,r*.434,x===182?foil:turquoise,K.enamel,8,4)
  }
  const compass=d.at(1.582,-1.061,.165)
  star(compass,0,0,0,.294,foil)
  compass.tri([0,.297,.005],[-.053,.029,.005],[.053,.029,.005],rust,K.enamel)
  const seal=f.at(-1.514,-1.212,.16)
  seal.sign(0,0,0,.767,.282,east?'六和阁':'山海经',foil,sea,'plate')
}

export function meridianGallery(g:Build){
  g=g.finishing()
  const floor=g.at(0,0,2.518).detail(2)
  for(const [r,w,c]of [[4.08,.049,ochre],[4.291,.024,foil],[5.007,.064,ochre]])band(floor,.033,r,w,c,64)
  for(let j=0;j<64;j++){
    const f=floor.at(0,0,0,j*TAU/64)
    if(j%8===0){
      f.tri([0,.037,4.137],[.188,.037,4.541],[0,.037,5.621],j===48?rust:gold,K.bronze)
      f.tri([0,.037,4.137],[-.188,.037,4.541],[0,.037,5.621],j===48?rust:foil,K.bronze)
    }else f.flat(0,.037,4.634,.041,j%4===0?.523:j%2===0?.298:.167,gold,K.bronze)
  }
  for(const side of sides){
    relief(g.at(side*2.628,2.312,-6,side*half),side>0)
    const e=g.at(0,0,0,side>0?0:PI)
    windBell(e.at(-1.51,4.518,13.64))
    // The tea tray fits inside the armrest at the end of the bench.
    const seat=g.at(side*6.64,0,-3.52,-side*half)
    if(side<0)teaTray(seat,.689,.485,.061)
    else{
      const diary=seat.at(.751,.483,.021,.081).detail(2)
      diary.bevel(0,0,0,.546,.057,.364,deep,K.lacquer,.011)
      for(const s of sides){
        const page=diary.at(.129*s,.057,0)
        page.bevel(0,0,0,.249,.016,.347,0xf4e6bd,K.cloth,.006)
        if(s<0)for(let i=0;i<7;i++)page.flat(0,.018,(i-3)*.035,.166-i*.007,.005,0x634936)
        else sweep(page,t=>[.081*cos(t*TAU),.018,.102*sin(t*TAU)],14,.004,sea,K.cloth,4)
      }
      diary.rod([.153,.087,.126],[.263,.077,-.11],.009,ochre,K.bronze,5)
    }
  }
  // A small north-star pattern under the original circular ceiling.
  const rose=g.at(0,4.87,2.4).detail(2)
  band(rose,-.009,2.941,.046,foil,compact?32:48)
  for(let j=0;j<16;j++){
    const v=rose.at(0,-.017,0,j*PI/8)
    for(const s of sides)v.tri([0,.002,.329],[s*.258,0,1.513],[0,0,j%2?2.081:2.786],s>0?gold:deep,K.bronze)
  }
}
