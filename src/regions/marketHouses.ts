import { Build, K } from '../geometry'
import type { City } from '../city'
import { C, lantern, sides } from '../craft'
import { roof, street } from '../roofs'
import { PI, half, abs, min, max, sin, cos, tint, type Pt, type XZ } from '../math'
import { crate, counter, type Produce } from './marketFood'
import { letterboard,windowCarving } from './marketJoinery'
import { recessedWall,shopWindow,tradeSign,upstairs,kitchenRack,pendant,type Shop } from './marketArcade'
import {inset,strap,pull,fanInlay,caseLight} from './detail-cabinet'
import {marketShell,workroom,washWindow,type Niche,type Trade} from './marketRooms'
import {loadingBay,vent,roofFinish} from './marketFinish'

const oxblood=0x8a202a
const trim=0xe8b05d
export const boards={
  inn:'鱼跃面馆',tea:'春山茶社',dumpling:'云吞小筑',sugar:'桂花糖水',
  bakery:'瑞香饼铺',fresh:'鲜果',bao:'小笼',market:'西市长街'
}

// All hardware, silk and sign faces share one atlas with the rest of the city.
export function plaque(g:Build,text:string,w:number,h:number) {
  letterboard(g,text,w,h,text===boards.inn||text===boards.market)
}

// The movement shader takes a weight in UV.y. The cords and rods are fixed.
export function pennants(g:Build,w:number,n:number,h:number,c:number=0xb82d2b,crest=true){
  g.box(0,0,0,w+.195,.062,.06,C.bark,K.wood)
  for(let i=0;i<n;i++){
    const f=g.at(w*((i+.5)/n-.5),0,0)
    const a=w/n*.474
    // Inlay the pattern in a single stitched surface. Every point shared
    // between two colours has identical wind weights and a common normal.
    const u=([x,y]:XZ):Pt=>[x*a*(1-.067*y),-y*h*(.97+.046*sin(i*4))-.047*y*y*(1-x*x),
      .049*sin(i+x)*y+.04*cos(3.1*x+i%2)*(.56+.44*y)]
    const normal=([x,y]:XZ):Pt=>{
      const dx=.219*sin(3.1*x+i%2),dy=.047*y*sin(i+x)
      return [dx,dy,Math.sqrt(1-dx*dx-dy*dy)]
    }
    const patch=(col:number,...points:XZ[])=>{
      const p=points.map(u),normals=points.map(normal)
      const tex:XZ[]=points.map(([x,y])=>[(x+1)*.5,1-y])
      if(p.length===4)f.quad(p[0],p[1],p[2],p[3],col,K.flag,tex,normals)
      else f.tri(p[0],p[1],p[2],col,K.flag,tex,normals)
    }
    const band=(a:number,b:number,col:number)=>{
      for(let x=-1;x<1;x++)patch(col,[x,b],[x+1,b],[x+1,a],[x,a])
    }
    band(.853,.917,trim)
    band(.917,1,c)
    if(!crest)band(0,.853,c)
    else{
      const v=min(.48,h/a*.235)
      const ring=(r:number):XZ[]=>[[-v*r,.44],[0,.44+.239*r],[v*r,.44],[0,.44-.239*r]]
      const edge:XZ[]=[[-1,.44],[0,.853],[1,.44],[0,0]]
      const corner:XZ[]=[[-1,.853],[1,.853],[1,0],[-1,0]]
      const layers=[edge,ring(1),ring(.684),ring(.342)]
      for(let j=0;j<4;j++){
        const k=(j+1)%4
        patch(c,edge[j],corner[j],edge[k])
        for(let l=0;l<3;l++){
          const a=layers[l],b=layers[l+1]
          patch(l===1?C.milk:c,a[j],a[k],b[k],b[j])
        }
      }
      patch(trim,...layers[3])
    }
  }
}

export function awning(g:Build,w:number,reach:number,drop:number,c:number,folds=7,striped=false){
  const d=g.detail(2)
  const row=(i:number,q:number):Pt=>[w*(i/folds-.5),-drop*q-.078*sin(PI*q)-.045*sin(i*PI)**2*sin(PI*q),q*reach]
  for(let j=0;j<folds;j++){
    const color=j%2===0?c:striped?0xffddab:tint(c,1.088)
    for(let i=0;i<3;i++){
      const a=i/3,b=(i+1)/3
      for(let p=0;p<3;p++){
        const u=j+p/3,v=j+(p+1)/3
        g.quad(row(u,a),row(u,b),row(v,b),row(v,a),p===0?tint(color,.951):color,K.cloth)
      }
    }
    const hem=(t:number,rise:number):Pt=>[w*((j+t)/folds-.5),-drop-.168-.114*sin(t*PI)+rise,reach+.026*sin(t*PI)]
    for(let i=0;i<6;i++){
      const a=i/6,b=(i+1)/6
      g.quad(hem(a,.023),hem(b,.023),row(j+b,1),row(j+a,1),color,K.cloth)
      g.quad(hem(a,0),hem(b,0),hem(b,.023),hem(a,.023),trim,K.cloth)
    }
    d.rod(row(j,0),row(j,1),.013,tint(c,1.116),K.cloth,5)
  }
  for(const j of sides){
    const x=j*(w*.5-.097)
    g.beam([x,-drop-1.07,0],[x,-drop-.106,reach-.054],.071,.08,0x393e47)
    g.beam([x,-.05,0],[x,-drop-.073,reach],.07,.091,C.brown,K.wood)
  }
  g.box(0,-drop-.095,reach-.067,w+.14,.073,.077,C.cedar,K.wood)
  const b=g.collider(0,-drop-.105,reach/2,w,drop+.137,reach,'roof','wood')
  b.cap=(x,z)=>{
    const t=max(0,min(1,g.local(x,z)[1]/reach))
    return g.y-drop*t-.078*sin(PI*t)+.023
  }
}

export function windowBay(g:Build,w:number,h:number,paint:number,upper=false,door=false,deep=false,room?:Niche){
  const d=g.detail(1),fine=g.detail(2)
  const base=door?.085:h*.195
  const sill=door?.854:base+.063,high=h-.463
  const glass=upper?0xa7b9bd:0x405e68
  // A whole bay shares one lamp. World-space window masks would cut square
  // dark patches through the round and fan-shaped casements at dusk.
  const lit=upper||door||sin(g.x*.871+g.z*.738)>-.29
  // The back of the recess sits against a solid wall. Only its front and
  // the raised jambs are visible, even when seen along the shopfront.
  const x=w*.5-.046,y=base-.039,t=high+.11
  if(room)workroom(g,w,sill,high,room)
  else if(deep)upstairs(g,w,sill,high)
  else{
    g.quad([-x,y,.055],[x,y,.055],[x,t,.055],[-x,t,.055],0x512429,K.wood,
      [[0,0],[w,0],[w,t-y],[0,t-y]])
    const paneHalf=w/2-.127
    g.quad([-paneHalf,sill,.088],[paneHalf,sill,.088],[paneHalf,high,.088],[-paneHalf,high,.088],glass,lit?K.coloredGlass:K.darkGlass,
      undefined,undefined,[tint(glass,.721),tint(glass,.807),glass,tint(glass,1.121)])
  }
  g.box(0,base-.145,.127,w+.024,.173,.339,paint,K.wood)
  // Omit the concealed backs and cropped ends of the 250+ window frames.
  const bar=(x:number,y:number,z:number,a:number,b:number,col:number,raised=false)=>{
    const L=x-a/2,R=x+a/2,T=y+b
    d.quad([L,y,z],[R,y,z],[R,T,z],[L,T,z],col)
    if(raised){
      d.quad([L,y,.087],[L,y,z],[L,T,z],[L,T,.087],col)
      d.quad([R,y,z],[R,y,.087],[R,T,.087],[R,T,z],col)
    }
  }
  for(const j of sides){
    g.box(j*(w/2-.062),0,.079,.127,h,.18,paint,K.wood)
    bar(j*(w/2-.163),sill-.085,.153,.052,high-sill+.166,0x723228)
  }
  bar(0,sill-.076,.162,w-.164,.103,0x87412e)
  bar(0,high,.173,w-.13,.084,0x7f2c26)
  if(windowCarving(g,w,sill,high,upper,door))return
  if(room&&washWindow(room)){
    // The washroom lattice folds back behind the jambs. Leave a transom
    // for the warm air to escape and a clear view up from the side lane.
    const r=room.span
    bar(0,high-.28,.142,2*r,.059,0x733629,true)
    for(let i=-2;i<=2;i++)bar(i*r*.372,high-.23,.118,.038,.23,0x702f24)
    for(const j of sides){
      const v=fine.at(j*(r-.054),sill,.107)
      v.box(0,0,0,.099,high-sill-.252,.119,0x7b3327,K.wood)
      for(const y of [.141,high-sill-.55])v.box(0,y,.07,.113,.077,.032,trim,K.bronze)
    }
    return
  }
  const n=door?2:w>3.15?4:3
  const pane=(w-.35)/n
  const rail=(x:number,y:number,a:number,b:number,col:number)=>{
    fine.quad([x-a/2,y,.132],[x+a/2,y,.132],[x+a/2,y+b,.132],[x-a/2,y+b,.132],col)
  }
  for(let i=0;i<n;i++){
    const x=(i-(n-1)*.5)*pane
    const tb=upper?.31:.394
    for(const j of sides) {
      rail(x+j*pane*.28,high-tb,.038,tb,0x6d3029)
      rail(x+j*pane*.28,sill,.038,tb,0x6d3029)
      if(!door&&w>3.8)rail(x+j*pane*.39,sill,.025,high-sill,0x764333)
    }
    if(i<n-1)bar(x+pane*.5,sill,.192,door?.126:.077,high-sill,0x782926,true)
  }
  for(const y of [high-.394,sill+.354])bar(0,y,.148,w-.262,.064,0x733828)
  if(door){
    for(const s of sides){
      const v=d.at(s*w*.235,0,0),span=w*.421
      v.bevel(0,.154,.119,span,.612,.062,paint,K.lacquer,.017)
      const q=v.detail(2)
      q.box(0,.209,.155,span-.127,.493,.029,0x57272a,K.wood)
      inset(q,0,.246,.172,span-.202,.424,0x972e28)
      fanInlay(v.detail(3).at(0,.284,.173),.319)
      for(const y of [.331,high-.274]){
        const x=s*(w*.5-.119)
        fine.box(x-s*.117,y-.065,.146,.277,.131,.071,0x562527,K.wood)
        strap(fine.at(x,y,.181),s,.239)
      }
      fine.bevel(s*.129,.912,.136,.131,.544,.123,0x642925,K.lacquer,.019)
      pull(fine.at(s*.129,1.318,.197),.094)
    }
    fine.box(0,.124,.202,w-.138,.034,.092,0xb58658,K.bronze)
  }
}

function rainPipe(g:Build,h:number){
  const q=g.detail(1)
  q.post(0,.281,.179,.086,h-.288,0x545366,7)
  q.post(0,h-.561,.179,.079,.37,0x764951,7,K.plain,.191)
  q.rod([0,.31,.179],[0,.071,.48],.092,0x5d5462,K.plain,7)
  for(let y=.425;y<h-.47;y+=2.056)q.box(0,y,.127,.22,.069,.318,0x352d3e)
}

// Service side of the shophouses. The projecting eaves cover a timber loading
// door, ventilation louvres, a downpipe, and a few tied packing cases.
export function service(g:Build,w:number,h:number,boxes=true,trade?:Trade) {
  const d=g.detail(2)
  const a=Math.min(3.1,w*.462)
  g.box(0,0,.051,a+.25,3.04,.178,0x4b2d33,K.wood)
  g.box(0,.109,.149,a,2.735,.113,0x994734,K.wood)
  for(let i=-3;i<=3;i++)d.box(i*a/8,.109,.211,.024,2.728,.012,C.bark)
  for(const y of [.49,1.224,2.295])g.detail(1).box(0,y,.243,a+.128,.156,.091,0x532d27,K.wood)
  g.box(0,3.037,.469,a+.87,.135,1.122,C.roof,K.wood)
  caseLight(g.at(0,3.037,.517),a*.612,0x65737a)
  for(const j of sides){
    g.box(j*(a/2+.116),0,.11,.177,3.034,.215,C.deep,K.wood)
    pull(d.at(.132*j,1.305,.288),.089)
    for(const y of [.563,2.368])strap(d.at(j*(a*.5-.014),y,.288),j,.346)
    d.beam([j*a*.45,2.44,.201],[j*a*.45,3.041,.931],.085,.096,C.brown,K.wood)
    if(w>6.15){
      const x=(w/2+a/2)*.49*j
      g.box(x,1.851,.021,1.113,.941,.12,C.dark)
      if(trade)vent(g.at(x,1.851,.081,0,2),trade,j)
      else for(let i=0;i<7;i++)d.box(x,1.869+i*.128,.119,1.156,.061,.121,0x6d5860)
    }
  }
  rainPipe(g.at(-w*.455,0,0),h)
  if(boxes&&w>7.1){
    crate(g.at(w*.326,0,.543,.032),1.22,.723,.861)
    crate(g.at(w*.33,.727,.599,-.145),.839,.617,.677,0xa8724a)
  }
}

// Curved, narrow hip eaves surrounding upper storeys. The centre stays hollow
// so that high-level walkways never collide with a hidden roof volume.
function eave(g:Build,w:number,d:number,reach:number,rise:number){
  const e=g.detail(1)
  const n=8
  for(let face=0;face<4;face++){
    const f=g.at(0,0,0,face*half),side=(face%2===0?w:d)/2
    const dep=(face%2===0?d:w)/2
    const p=(i:number,t:number,y=0):Pt=>{
      const u=i/n*2-1
      return [u*(side+reach*t),rise*max(0,1-t)**1.5+u**6*.483*t*t+y,dep+reach*t]
    }
    for(let i=0;i<n;i++){
      for(let j=0;j<3;j++){
        const pts=[p(i,j/3),p(i,(j+1)/3),p(i+1,(j+1)/3),p(i+1,j/3)]
        f.quad(pts[0],pts[1],pts[2],pts[3],street.tile,K.roof,pts.map(v=>[v[0]/.265,v[2]/.374]))
      }
      f.quad(p(i,1,-.171),p(i+1,1,-.171),p(i+1,1,.036),p(i,1,.036),street.edge)
      f.quad(p(i,1,-.17),p(i,0,-.16-rise),p(i+1,0,-.16-rise),p(i+1,1,-.17),0x703129,K.wood)
      f.detail(1).beam(p(i,1,-.196),p(i+1,1,-.196),.115,.098,C.deep)
      f.detail(2).beam(p(i,1,.01),p(i+1,1,.01),.116,.056,0x758095)
    }
    for(let i=0;i<3;i++)f.beam(p(n,i/3,.084),p(n,(i+1)/3,.084),.166,.141,street.ridge)
    f.tube(p(n,1,.084),p(n,1.073,.204),.142,.021,street.edge,5,0,false)
    e.at(0,0,0,face*half).box(0,-.132,dep+.12,side*2+.359,.18,.333,C.goldDark)
    const hit=f.collider(0,-.16,dep+reach/2,side*2+reach*2,rise+.728,reach,'roof','tile')
    hit.cap=(x,z)=>{
      const [u,v]=f.local(x,z),t=min(1,max(0,(v-dep)/reach))
      return f.y+rise*(1-t)**1.5+min(1,abs(u)/(side+reach*t))**6*.483*t*t+.044
    }
  }
}

// Merchant houses on the quieter lanes have two pitched surfaces and a
// closed gable. Their flat end walls contrast with the inn's four hip slopes.
function gable(g:Build,w:number,d:number,h:number){
  const W=w/2,D=d/2
  const Y=(u:number,v:number)=>h*max(0,1-v)**1.54+.577*u**6*(.344+.656*v*v)
  const b=g.collider(0,-.297,0,w,h+.859,d,'roof','tile')
  b.cap=(x,z)=>{
    const [u,v]=g.local(x,z)
    return g.y+Y(u/W,abs(v)/D)+.06
  }
  g.box(0,-.344,0,w-.78,.334,d-.824,0x5f2a2c,K.wood)
  for(const s of sides){
    const f=g.at(0,0,0,s>0?0:PI),near=f.detail(2)
    const pt=(u:number,v:number,dy=0):Pt=>[u*W,Y(u,v)+dy,v*D]
    for(let i=0;i<10;i++){
      const a=i/5-1,c=a+.2
      for(let j=0;j<7;j++){
        const v=j/7,t=(j+1)/7
        const p=[pt(a,v),pt(a,t),pt(c,t),pt(c,v)]
        f.quad(p[0],p[1],p[2],p[3],street.tile,K.roof,p.map(q=>[q[0]/.279,q[2]/.412]))
      }
      f.quad(pt(a,1),pt(a,1,-.339),pt(c,1,-.339),pt(c,1),street.edge)
      f.quad(pt(a,1,-.294),[a*(W-.351),-.28,D-.528],[c*(W-.351),-.28,D-.528],pt(c,1,-.294),C.brown,K.wood)
      f.beam(pt(a,1,-.318),pt(c,1,-.318),.149,.126,0x802729,K.wood)
      f.beam(pt(a,1,.027),pt(c,1,.027),.137,.092,street.ridge)
      if(s>0){
        f.beam(pt(a,0,.095),pt(c,0,.095),.389,.327,street.ridge)
        f.detail(1).beam(pt(a,0,.258),pt(c,0,.258),.226,.107,street.edge)
      }
      const n=Math.ceil(w*.31)
      for(let j=0;j<n;j++){
        const u=a+.2*(j+.5)/n,tip=pt(u,1,-.125)
        near.rod([tip[0],tip[1],D-.111],[tip[0],tip[1],D+.056],.091,street.edge,0,6)
        near.quad([tip[0]-.086,tip[1],D+.056],[tip[0],tip[1]-.086,D+.056],
          [tip[0]+.086,tip[1],D+.056],[tip[0],tip[1]+.086,D+.056],0x8190a4)
      }
    }
    for(const j of sides){
      const foot=(v:number):Pt=>[j*(W-.219),-.275,v*D]
      for(let i=0;i<7;i++){
        const v=i/7,t=(i+1)/7,p=pt(j,v),q=pt(j,t)
        f.quad(foot(v),foot(t),q,p,0x78322a,K.wood)
        f.beam(pt(j,v,.037),pt(j,t,.037),.214,.238,street.edge)
        f.detail(1).beam(pt(j,v,-.175),pt(j,t,-.175),.147,.078,trim,K.gold)
        f.detail(1).beam([p[0],-.268,p[2]],[p[0],p[1]-.224,p[2]],.103,.128,0xa63c2b,K.wood)
      }
      f.tube(pt(j,1,.055),[j*(W+.175),.941,D+.139],.133,.031,street.ridge,6)
    }
    f.box(0,-.281,D-.136,w-.17,.192,.17,C.deep,K.wood)
    f.tube(pt(1,0,.14),[W+.169,h+.717,0],.198,.068,street.ridge,7)
    f.tube([W+.144,h+.612,0],[W-.088,h+.846,0],.117,.035,street.edge,6)
    const crest=f.at(W-.14,h*.446,0,half)
    for(const [z,r,col] of [[0,.643,trim],[.051,.576,C.bark],[.067,.471,0xffe3b4]]){
      crest.tube([0,0,z],[0,0,z+.051],r,r,col,12,K.plain)
    }
    for(let i=-1;i<=1;i++){
      crest.detail(1).box(.219*i,-.416,.137,.047,.833,.049,C.brown)
      crest.detail(1).box(0,.211*i,.136,.841,.043,.052,C.brown)
    }
  }
}

function story(g:Build,w:number,d:number,h:number,paint:number,variant:number,trade?:Trade,floor=1){
  const rooms=trade?marketShell(g,w,d,h,paint,trade,floor,true):undefined
  if(!trade)recessedWall(g,w,d,h,paint)
  g.box(0,.13,0,w+.32,.275,d+.32,oxblood,K.wood)
  g.box(0,.407,0,w+.25,.071,d+.25,trim,K.gold)
  for(let k=0;k<4;k++){
    const side=k%2===0?w:d,dep=k%2===0?d:w
    const f=g.at(0,0,0,k*half).at(0,.465,dep*.5)
    const n=max(2,Math.round(side/3.54))
    const width=(side-.36)/n
    const bayH=h-.776
    for(let j=0;j<n;j++){
      const bay=f.at((j+.5-n/2)*width,0,0)
      const room=rooms?.[k]
      windowBay(bay,width,bayH,oxblood,true,false,k===0,room?.bay===j?room:undefined)
      if(k===0&&(j+variant)%3===0&&width>2.67){
        const d=bay.detail(1)
        d.box(0,bayH-.475,.364,width-.195,.134,.748,0x72352b,K.wood)
        const l=variant%2===0?.673:.42
        d.box(0,bayH-.51-l,.689,width-.305,l,.046,0xe8b575,K.wood)
        for(let i=.05;i<l;i+=.089)bay.detail(2).box(0,bayH-.53-i,.717,width-.321,.023,.015,0xbb7e4b)
        for(const s of sides)d.box(s*width*.289,bayH-.52-l,.735,.044,l,.041,C.brown)
      }
    }
    f.box(0,bayH-.218,.143,side+.252,.258,.391,0x7a2928,K.wood)
    f.detail(1).box(0,bayH-.064,.271,side+.388,.085,.188,trim)
    for(let j=0;j<=n;j++){
      const x=(j-n/2)*width
      f.box(x,-.454,.17,.226,bayH+.231,.273,paint,K.wood)
      const cap=f.detail(1).at(x,bayH-.396,.206)
      cap.box(0,0,0,.413,.194,.453,C.jade)
      cap.box(0,.154,0,.696,.113,.71,C.deep)
      cap.box(0,.269,0,.868,.171,.822,paint)
    }
    f.box(0,-.162,.158,side+.268,.385,.544,oxblood,K.wood)
  }
}

type House={
  w:number;d:number;floors?:number;paint?:number;h?:number;kind?:Produce;
  board?:string;cover?:number;side?:number;blank?:boolean;compact?:boolean;variant?:number;trade?:Trade
}
export function house(city:City,g:Build,opt:House){
  const { w,d,paint=C.red,floors=2,h=4.8,variant=1 }=opt
  const floorH=4.06+variant*.19
  if(!opt.blank){
    const shop:Shop|undefined=!opt.board?undefined:opt.board===boards.tea?'tea':
      opt.board===boards.sugar?'sugar':opt.board===boards.bakery?'bakery':opt.board===boards.fresh?'fruit':'dumpling'
    const rooms=opt.trade?marketShell(g,w,d,h,paint,opt.trade,0,!!shop):undefined
    if(!opt.trade){
      if(shop)recessedWall(g,w,d,h,paint)
      else g.block(0,0,0,w,h,d,paint,K.plaster,'wall','wood')
    }
    g.box(0,.014,0,w+.201,.357,d+.206,0x685258,K.brick)
    g.box(0,.362,0,w+.244,.124,d+.252,0xe6c49b,K.stone)
    for(let i=0;i<4;i++){
      const face=g.at(0,0,0,i*half)
      const side=i%2===0?w:d,dep=i%2===0?d:w
      const f=face.at(0,0,dep/2)
      if(i===2){
        service(f,side,h,!opt.compact,opt.trade)
        if(opt.trade)loadingBay(f,side,h,opt.trade)
      }
      else{
        const n=max(2,Math.round(side/3.66))
        const size=(side-.276)/n
        for(let j=0;j<n;j++){
          const piece=f.at((j+.5-n/2)*size,0,0)
          const door=i===0&&j===Math.floor(n/2)
          if(i===0&&shop&&!door)shopWindow(piece,size,h-.837,shop,j)
          else{
            if(door&&shop)piece.box(0,0,-.382,size,h-.702,.764,paint,K.plaster)
            const room=rooms?.[i]
            windowBay(piece,size,h-.837,oxblood,false,door,false,room?.bay===j?room:undefined)
          }
        }
        if(i===1)rainPipe(f.at(-side/2+.419,0,0),h-.354)
      }
      for(const k of sides)f.box(k*(side*.5-.07),.348,.104,.249,h-.547,.33,oxblood,K.wood)
      f.box(0,h-.898,.116,side+.23,.401,.37,0x74222a,K.wood)
      f.detail(1).box(0,h-.531,.227,side+.32,.082,.249,C.gold)
    }
    const front=g.at(0,0,d/2)
    const tenant=opt.trade==='salon'||opt.trade==='dough'
    if(shop&&!tenant)tradeSign(front.at((variant%2?1:-1)*(w/2-.389),h-1.289,0),shop)
    if(opt.kind){
      const w1=min(w-1.3,6.85),a=opt.side??0
      const col=opt.cover??[0xb62c29,0x197571,0xcd4a29,0xf7af43][variant%4]
      const cover=front.at(a,h-.903,.178)
      awning(cover,w1,2.08,.745,col,Math.round(w1/.826),variant%2===1)
      counter(city,front.at(a,0,1.406),w1-.897,opt.kind,col)
      const q=front.at(a,0,2.078)
      if(opt.board)plaque(q.at(0,h-1.966,.211),opt.board,Math.min(3.27,w1*.667),.79)
      for(const j of sides){
        const x=j*(w1/2-.162)
        q.box(x,0,0,.123,h-1.685,.123,C.brown,K.wood)
        q.collider(x,0,0,.136,h-1.669,.136,'prop','wood').camera=false
        lantern(city,q,x*.773,h-1.682,.028,.223)
      }
    }else if(opt.board){
      if(!tenant)plaque(front.at(0,3.018,.394),opt.board,min(4.27,w*.61),1.055)
      for(const j of sides)lantern(city,front,w*.371*j,h-.79,.574,.31)
    }
  }
  g.box(0,h-.514,0,w+.582,.45,d+.572,0x6d2a29,K.wood)
  for(let j=1;j<floors;j++){
    const y=h+(j-1)*floorH
    const dw=opt.compact?.15:.37
    const u=w-dw*j,v=d-dw*j
    story(g.at(0,y,0),u,v,floorH,paint,variant+j,opt.trade,j)
    if(!opt.compact||j>1)eave(g.at(0,y-.136,0),u,v,1.254,.593)
    else g.box(0,y-.292,0,w+.899,.284,d+.889,C.roof)
  }
  const top=h+(floors-1)*floorH
  if(opt.compact)gable(g.at(0,top,0),w+2.022,d+2.372,1.195+min(w,d)*.204)
  else roof(g,0,top,0,w+2.34,d+2.616,1.597+min(w,d)*.19,street,floors>2?.29:w<8?.485:.761,.87)
  if(opt.trade)roofFinish(g.at(0,top,0),w,d,floors,!!opt.compact,opt.trade)
  return top
}

export function stall(city:City,g:Build,w:number,kind:Produce,text:string,c:number,flat=false){
  const d=g.detail(1)
  g.block(0,0,-.326,w-.259,.796,1.771,C.cedar,K.wood,'prop','wood')
  g.box(0,.757,-.34,w,.116,1.84,0x86562f,K.wood)
  g.box(0,.869,-1.217,w-.251,.603,.092,0x8e3d28,K.wood)
  d.box(0,1.319,-1.217,w-.174,.115,.184,C.brown,K.wood)
  for(const k of sides){
    const x=(w/2-.189)*k
    g.box(x,0,-.127,.124,2.853,.127,C.brown,K.wood)
    g.collider(x,0,-.127,.134,2.85,.132,'prop','wood').camera=false
    d.box(x,1.953,-.127,.146,.113,.151,C.gold)
    d.beam([x,2.207,-.121],[x,2.761,.592],.087,.094,C.cedar,K.wood)
  }
  const h=flat?3.121:3.436
  for(const j of sides)awning(g.at(0,h,-.221,j>0?0:PI),w+.317,1.667,h-2.764,c,7,true)
  g.box(0,h-.029,-.22,w+.532,.097,.088,C.bark,K.wood)
  g.box(0,2.716,-.131,w+.316,.112,.175,C.brown,K.wood)
  pendant(g.at(w*.227,2.714,-.132,0,1),.472,.188,c)
  kitchenRack(g.at(-w*.224,2.675,-.029),1.047,c)
  counter(city,g.at(0,0,.814),w-.107,kind,c)
  plaque(g.at(0,2.172,1.527),text,Math.min(2.324,w*.561),.632)
  pennants(g.at(0,2.709,-1.775,PI),w,.8*w>4?5:4,.729,c)
  for(const i of sides)lantern(city,g,i*w*.409,2.735,1.287,.201)
}

export function gutter(g:Build,a:XZ,b:XZ){
  const [f,l]=g.span(a,b,.033)
  f.flat(0,0,0,l,.395,0x777a7e,K.stone)
  f.flat(0,.009,0,l,.201,0x3e4c59)
  for(const j of sides)f.flat(0,.011,j*.228,l,.077,0xb8afb0,K.paving)
  const d=f.detail(2),n=Math.ceil(l/.913)
  for(let i=0;i<n;i++){
    const x=l*((i+.5)/n-.5)
    if(i%5===1){
      d.flat(x,.017,0,l/n-.04,.374,0x465362)
      for(let j=-4;j<=4;j++)d.flat(x+j*.088,.023,0,.048,.325,0x868c97)
    }else d.flat(x,.017,0,l/n-.041,.373,0x949192,K.stone)
  }
}
