import { Build,K } from '../geometry'
import { abs,cos,max,min,PI,sin,tint,TAU, type Pt } from '../math'
import { sides } from '../craft'
import { veneer } from './eastTrim'
import {weatherCowl} from './eastCantilevers'

// A limited palette per building makes the different curtain wall systems
// identifiable across the canal. Glazing is recessed behind folded returns.
const steel=0x293448,pewter=0x52657a,aluminium=0xb3c1cd,ceramic=0xe7e8e2
const yellow=0xeab045,smoke=0x182539,ice=0xc1ece8
const mirrors=[0x577b89,0x536482,0x697c8f,0x53717d,0x436482]
const ions=[0x4d9c97,0x6472ac,0xc4564c,0x769eaa,0xd79742]
const floorTrim=[0x9db7bc,0x8896b5,0xd5c5b0,0x8fa7b0,0xb6a98c]
const seed=(g:Build)=>abs(Math.round(g.x*53+g.z*101))

// No independent black strips on the glass. Each frame has actual recess
// depth, a darker underside and a brighter top surface under the sash.
function returns(f:Build,x:number,y:number,w:number,h:number,z:number,front:number){
  const l=x-w*.5,r=x+w*.5,t=y+h
  f.quad([l,y,z],[l,t,z],[l,t,front],[l,y,front],pewter,K.panel)
  f.quad([r,y,z],[r,y,front],[r,t,front],[r,t,z],pewter,K.panel)
  f.quad([l,t,z],[r,t,z],[r,t,front],[l,t,front],steel,K.panel)
  f.quad([l,y,front],[r,y,front],[r,y,z],[l,y,z],aluminium,K.panel)
}

function room(f:Build,x:number,y:number,w:number,h:number,style:number,key:number,ground=false){
  const near=f.detail(2),d=f.detail(1)
  const open=key%9,occupied=open===0||open===4||open===8
  const base=mirrors[style],glazing=occupied?K.coloredGlass:open===3||open===7?K.glass:K.darkGlass
  const back=ground?.036:.044
  const tone=tint(base,(occupied?1.14:.85)+.055*(key%4))
  const top=tint(tone,1.21),bottom=tint(tone,.617)
  const pos=(u:number,v:number,z=back):Pt=>[x+u*w,y+v*h,z]
  f.quad(pos(-.5,0),pos(.5,0),pos(.5,1),pos(-.5,1),tone,glazing,undefined,undefined,[bottom,bottom,top,top])
  returns(d,x,y,w,h,back,ground?.162:.229)
  if(w<.79)return
  const left=key%2?-1:1
  if(open===2||open===5||open===6){
    // Fabric rollers stop at different points. The bottom extrusion casts
    // its own slight shadow and the sloped hem leaves the side reveal open.
    const top=.67-(key%7)*.049
    const roll=tint(open===2?0xa3917f:0x8ba2ae,.81+.05*(key%5))
    d.quad(pos(-.49,top,.078),pos(.49,top,.078),pos(.49,.993,.052),pos(-.49,.993,.052),roll,K.cloth)
    veneer(near,x,y+h*top,.085,w*.986,.036,pewter,K.panel)
    if(open===6&&w>1.43){
      for(let i=1;i<=3;i++)veneer(near,x,y+h*top+i*.067,.087,w*.982,.015,aluminium)
    }
  }else if(occupied){
    // Offset the reflected ceiling panel from the cabinets and book spines.
    d.quad(pos(-.33,.872,.068),pos(.33,.872,.068),pos(.26,.939,.05),pos(-.26,.939,.05),
      ground?0xf0e9ce:0xb0bcb5,K.night)
    const stack=y+.21*h
    d.box(x,stack-.062,.073,w*.981,.074,.068,steel,K.panel)
    veneer(d,x+left*w*.297,stack,.083,w*.243,h*.204,0x37465a,K.panel)
    veneer(near,x+left*w*.297,stack+.052,.105,w*.185,h*.105,0x536978,K.glass)
    if(ground||open===0){
      for(let j=0;j<4;j++){
        const u=x-left*w*(.072+j*.066)
        veneer(near,u,stack,.104,w*.053,h*(.109+((key+3*j)%5)*.017),
          [0x586674,0xa88961,0x958275,0x34465b][j],K.cloth)
      }
    }
  }else if(open===7||ground){
    // These double-height glazing sections have a pivoting upper light.
    const low=pos(-.466,.652,.13),high=pos(.466,.652,.13)
    d.quad(low,high,pos(.466,.964,.066),pos(-.466,.964,.066),tint(base,1.2),K.glass)
    veneer(near,x,y+.643*h,.142,w*.956,.054,aluminium,K.panel)
  }
  if(ground){
    // A folded stainless curb and reveals are inside the existing jamb depth.
    const z=.171
    for(const s of sides)near.bevel(x+s*(w*.5-.032),y,z,.074,h,.071,pewter,K.panel,.009)
    d.box(x,y+h-.059,z,w+.026,.082,.092,steel,K.panel)
    veneer(near,x,y+h*.487,z+.02,w-.06,.056,0xa8b3bd)
    if(w>2){
      d.box(x,y,.138,.071,h,.134,steel,K.panel)
      veneer(near,x,y,.209,.024,h,aluminium,K.panel)
    }
  }
}

export function storefront(f:Build,x:number,width:number,style:number,j:number){
  room(f,x,.789,width,2.276,style,seed(f)+j*7,true)
}

export function glazing(f:Build,w:number,h:number,style:number,face:number,floors:number,cladding:number){
  const height=(h-3.98)/floors,vertical=style===4||style===3&&(face===1||face===3)
  const band=w-(w>3.3?1.014:.491),key=seed(f)
  const divisions=max(1,Math.round(band/(vertical?1.483:2.62)))
  const d=f.detail(1),n=f.detail(2)
  const pitch=band/divisions
  for(let i=0;i<floors;i++){
    const y=3.98+i*height
    const next=i===floors-1
    const wh=height*(vertical?.783:.657)
    const key2=key+11*i+15*face
    const cased=style===2||style===3&&i%2===0
    if(cased)f.box(0,y-.164,.032,w+.027,.211,.48,ceramic,K.panel)
    else d.box(0,y-.102,.05,band+.132,.12,.259,pewter,K.panel)
    // Most of the silhouette is carried by the larger metal returns,
    // so window variation reads without turning every seam into a black grid.
    for(let j=0;j<divisions;j++){
      const x=band*((j+.5)/divisions-.5)
      const mullion=vertical?.138:.098
      room(f,x,y+.052,pitch-mullion,wh-.064,style,key2+j*23)
      if(j){
        const core=vertical&&j%2===1
        const u=x-.5*pitch
        f.box(u,y+.013,.137,mullion+.013,wh-.014,.239,core?cladding:pewter,K.panel)
        veneer(n,u,y+.087,.26,.026,wh-.136,core?0xf6f3d9:aluminium)
      }
      if(!vertical&&pitch>1.52){
        const partition=(key+j*3+face)%4===1
        const offset=partition?pitch*.163:(style===1?-.121*pitch:0)
        veneer(d,x+offset,y+.052,.154,.05,wh-.064,partition?cladding:0x8196aa,K.panel)
      }
    }
    const z=cased?.283:.258
    d.box(0,y+.006,.186,band+.083,.047,z*2-.371,aluminium,K.panel)
    d.box(0,y+wh-.05,.155,band+.079,.087,.272,steel,K.panel)
    if(next){
      f.box(0,y+wh+.028,.12,band+.071,h-y-wh-.103,.137,floorTrim[style],K.panel)
    }
    if(w>4.68&&(style===0&&i%3===0||style===1&&i%3===1)){
      const shade=d.at(0,y+wh-.043,.218)
      const aw=band*(style===0?.649:.733),off=band*(key%2?-.115:.115)
      shade.box(off,0,.189,aw,.114,.589,style===0?cladding:ions[style],K.panel)
      shade.box(off,-.073,.377,aw-.047,.081,.118,steel,K.panel)
      n.box(off,.012,.476,aw-.073,.036,.031,aluminium,K.panel)
    }
  }
}

// Bay window fins have a canted metal cheek rather than the facade's normal
// horizontal parapet. They start above the doors. Roof terraces and links
// never receive a projecting bay, which keeps the service walks clear.
export function oriel(f:Build,w:number,h:number,style:number,face:number,floors:number){
  if(w<5.52||face>3||style===2&&w>9||style===1&&face===0&&w>11)return
  const seed0=seed(f)
  if(face!==0&&face!==3&&!(face===1&&style===0))return
  const side=seed0%2?1:-1
  const width=min(3.63,w*(style===3?.42:.315))
  const x=side*(w*.5-width*.5-.714)
  const height=(h-3.98)/floors
  const offset=face===0||floors<5?0:1
  const fin=style===4||face===3&&(style+face*3)%4===2
  const limit=fin?floors-1:floors
  const foot=3.794+offset*height
  const crown=limit<floors?3.76+height*limit:h+.52+.182*(seed0%4)
  const run=crown-foot
  if(run<1)return
  const g=f.at(x,foot,0),d=g.detail(1),n=g.detail(2)
  const skin=style===3?0x354354:style===1?0x4c607a:0xe0e4e5
  const enamel=ions[style]
  const glass=style===0?0x55848b:style===1?0x64768b:0x536076
  const a=width*.5,b=a-.233
  const z=style===3?1.093:.891
  const contour=(y:number):Pt[]=>[[-a,y,.254],[-b,y,z],[b,y,z],[a,y,.254]]
  const lower=contour(0),upper=contour(run)
  g.quad(lower[3],lower[2],lower[1],lower[0],steel,K.panel)
  g.quad(upper[0],upper[1],upper[2],upper[3],skin,K.panel)
  for(let j=0;j<3;j++)g.quad(lower[j],lower[j+1],upper[j+1],upper[j],j===1?steel:skin,K.panel)
  for(const s of sides){
    g.bevel(b*s,.012,z,.137,run,.177,skin,K.panel,.022)
    n.box((b-.057)*s,.171,z+.082,.021,run-.29,.044,aluminium,K.panel)
    d.beam([s*(a-.09),-.019,.243],[s*(b-.088),-.019,z],.085,.14,pewter,K.panel)
  }
  const wide=b*2-.165
  for(let i=0;i<limit-offset;i++){
    const y=i*height+.207
    const wh=height*.725
    veneer(g,0,y,z+.016,wide,wh,glass,(seed0+i)%4===1?K.coloredGlass:K.glass)
    d.box(0,y+wh*.66,z+.043,wide,.078,.122,aluminium,K.panel)
    d.box(0,y-.066,z+.071,wide,.082,.159,pewter,K.panel)
    if(i<limit-offset-1)veneer(d,0,y+wh+.046,z+.029,wide,height-wh-.165,
      style===3?pewter:tint(steel,1.145),K.panel)
    if(style===1||style===2){
      for(const s of sides)d.box(s*.198*wide,y+.028,z+.044,.048,wh-.047,.073,pewter,K.panel)
    }
    if(i===0){
      const v=g.at(0,.117,z+.054)
      v.box(0,-.156,0,width-.271,.174,.217,skin,K.panel)
      veneer(v,0,-.148,.117,width-.32,.056,enamel,K.enamel)
    }
  }
  if(style===3||style===4){
    const fins=style===4?4:3
    for(let i=0;i<fins;i++){
      const shade=g.at(wide*((i+.5)/fins-.5),.192,z+.189,side*.314)
      shade.box(0,0,0,.062,run-.487,.341,style===4?0xbc8a49:aluminium,K.panel)
      veneer(shade.detail(1),0,.057,.175,.041,run-.593,style===4?0xedd39c:ceramic,K.panel)
    }
  }else{
    d.box(-.127*wide,.19,z+.094,.088,run-.466,.148,skin,K.panel)
  }
  g.bevel(0,run-.258,z*.65,width+.119,.29,z*.95,skin,K.panel,.049)
  d.box(0,run-.172,z*1.122,width+.124,.081,.086,enamel,K.enamel)
  d.box(width*.243,run-.252,z*1.131,width*.309,.053,.061,ice,K.lamp)
}

export function entrance(g:Build,w:number,accent:number){
  const f=g.detail(1),n=g.detail(2)
  const clear=w*.65
  for(const s of sides){
    const x=w*.167*s
    const a=f.at(x,0,.386)
    // Double-leaf sash, leather guard rail and a glazed fanlight.
    for(const t of sides)a.box(t*w*.155,.201,.011,.055,2.684,.074,pewter,K.panel)
    a.box(0,.233,.054,w*.3,.101,.043,aluminium,K.panel)
    a.box(0,2.811,.034,w*.31,.071,.077,aluminium,K.panel)
    a.box(0,2.316,.022,w*.312,.076,.068,steel,K.panel)
    const hx=.175*s
    for(const y of [.86,1.506])n.tube([hx,y,.365],[hx,y,.548],.026,.021,aluminium,7,K.panel)
    n.rod([hx,.855,.545],[hx,1.519,.545],.023,aluminium,K.panel,8)
    const brace=g.at(s*w*.421,0,1.434)
    brace.bevel(0,.147,0,.211,.173,.214,steel,K.panel,.024)
    brace.bevel(0,2.895,0,.218,.246,.301,pewter,K.panel,.025)
    const trim=brace.detail(2)
    trim.beam([0,2.554,0],[0,3.132,-.472],.084,.092,aluminium,K.panel)
    trim.box(0,.574,.079,.097,1.855,.029,pewter,K.panel)
    trim.box(0,.353,0,.147,.102,.173,accent,K.enamel)
    trim.box(0,2.583,-.052,.149,.105,.174,pewter,K.panel)
    trim.box(0,3.087,-.464,.196,.056,.273,steel,K.panel)
    for(const y of [.218,.402,2.634,2.971]){
      const z=y>2.8?.147:y<.3?.101:y<1?.082:.07
      trim.tube([0,y,z-.012],[0,y,z+.014],.021,.018,aluminium,6,K.car)
    }
  }
  const pad=f.at(-w*.338,1.153,.447)
  pad.box(0,.048,-.077,.156,.217,.142,pewter,K.panel)
  pad.bevel(0,0,0,.208,.333,.091,steel,K.panel,.022)
  pad.box(0,.092,.051,.144,.164,.016,0x39435a,K.darkGlass)
  pad.box(0,.239,.067,.125,.012,.027,ice,K.lamp)
  g.bevel(0,3.179,1.82,w+.715,.21,.152,steel,K.panel,.026)
  f.box(0,3.242,1.91,w+.664,.044,.062,accent,K.enamel)
  for(let i=-2;i<=2;i++)n.box(clear*i*.227,3.027,1.21,.061,.107,.836,pewter,K.panel)
  // Folded lead edge, weep slots and aluminium end cheeks for the hood.
  n.box(0,3.119,1.737,w+.69,.074,.142,steel,K.panel)
  n.box(0,3.148,1.811,w+.684,.028,.032,aluminium,K.car)
  for(const s of sides){
    const u=s*(w*.5+.326)
    n.box(u,3.119,.819,.069,.265,2.063,pewter,K.panel)
    n.box(u,3.351,.841,.093,.037,2.077,aluminium,K.car)
    for(let j=0;j<3;j++)
      veneer(n,u-s*(.119+.111*j),3.205,1.899,.079,.016,smoke)
  }
  g.bevel(0,.121,1.564,w-.095,.043,.114,pewter,K.panel,.011)
  g.flat(0,.158,.879,w*.554,.802,steel,K.rubber)
  for(let i=0;i<5;i++)n.flat(0,.166,1.525+i*.021,w*.973,.008,aluminium,K.car)
}

// Tie the paired condenser lines into the back of the equipment room.
// Route them above the roof slab with a soft elbow and saddles at each end.
function conduits(g:Build,w:number,d:number,small:boolean){
  const f=g.detail(1),n=g.detail(2)
  if(small){
    const z=-.052*d
    f.bevel(-.158*w,.298,z,.193*w,.198,.449,pewter,K.panel,.028)
    for(const s of sides)n.box(-w*.158,.403,z+s*.126,.156*w,.143,.064,aluminium,K.panel)
    return
  }
  const x=-w*.151,end=w*.208
  const path=[x+.36,end-.334]
  for(const s of sides){
    const r=s>0?.116:.089,z=-d*.034+s*.145,far=-d*.243+.806
    const bent=.156+s*.024
    const first=x+s*.156,last=end+s*.155
    const shell=s<0?pewter:aluminium
    const line:Pt[]=[[first,.25,d*.041],[first,.25,z+bent]]
    for(let j=1;j<=4;j++){
      const a=j*PI/8
      line.push([first+bent-bent*cos(a),.25,z+bent-bent*sin(a)])
    }
    line.push([last-bent,.25,z])
    for(let j=1;j<=4;j++){
      const a=j*PI/8
      line.push([last-bent+bent*sin(a),.25,z-bent+bent*cos(a)])
    }
    line.push([last,.25,far])
    for(let j=1;j<line.length;j++){
      const a=line[j-1],b=line[j]
      f.rod(a,b,r,shell,K.panel,8)
      if(j!==1&&j<line.length-1)n.oval(...b,r,r,r,shell,K.panel,7,4)
    }
    for(const px of path)n.tube([px-.046,.25,z],[px+.046,.25,z],r+.019,r+.019,s<0?yellow:steel,7,K.panel)
  }
  for(const px of path){
    f.box(px,.012,-d*.034,.188,.132,.687,steel,K.panel)
    n.box(px,.136,-d*.034,.217,.044,.727,aluminium,K.panel)
  }
}

// The crowns face the canal. The access hatches and the two walkable roofs
// remain unobstructed, including all ladder tops.
export function roofPlant(g:Build,w:number,d:number,style:number,small:boolean){
  const k=seed(g)%4,trim=ions[style]
  const f=g.detail(1),n=g.detail(2)
  const x=small?w*.124:-w*.242,z=small?-.014*d:d*.123
  const aw=small?w*.409:w*.247,ad=small?d*.342:d*.303
  const body=g.at(x,small?.263:2.042,z)
  conduits(g,w,d,small)
  const coverHeight=small?1.72+.236*k:.719+.246*k
  body.bevel(0,0,0,aw-.059,coverHeight,ad-.078,steel,K.panel,.061)
  body.box(0,.049,0,aw+.098,.114,ad+.092,aluminium,K.panel)
  weatherCowl(body,aw,ad,coverHeight,style)
  for(const s of sides){
    const c=body.at(0,0,s*ad*.5,s<0?PI:0),a=c.detail(1)
    c.box(0,coverHeight-.247,0,aw+.053,.234,.189,ceramic,K.panel)
    for(let i=0;i<3;i++)a.box(0,.163+(coverHeight-.48)*i/3,.057,aw-.309,.084,.123,pewter,K.panel)
    for(const u of sides)a.box(u*(aw*.5-.067),.04,.018,.131,coverHeight-.046,.179,aluminium,K.panel)
    a.box(s*.274*aw,coverHeight-.179,.106,aw*.337,.07,.044,trim,K.enamel)
  }
  // A stepped skylight or two different height exhaust stacks.
  const deck=body.at(0,coverHeight,0)
  if(k%2){
    const p=deck.detail(1)
    for(const s of sides){
      const high=s<0?.611:.936
      const q=p.at(s*.222*aw,0,0)
      q.post(0,-.019,0,.286,high,pewter,10,K.panel)
      q.post(0,high-.148,0,.309,.124,aluminium,10,K.panel)
      q.post(0,high-.024,0,.252,.143,steel,10,K.panel)
      q.post(0,high+.071,0,.376,.133,ceramic,10,K.panel,.257)
    }
  }else{
    deck.box(0,-.081,0,aw*.851,.348,ad*.741,aluminium,K.panel)
    for(const s of sides){
      const f=deck.at(0,0,0,s<0?PI:0)
      const a=aw*.381,b=ad*.328
      f.quad([-a,.522,0],[-a,.271,b],[a,.271,b],[a,.522,0],0x607b89,K.darkGlass)
      f.tri([a,.26,-b],[a,.522,0],[a,.26,b],aluminium,K.panel)
      for(const t of [-1,0,1])f.detail(1).beam([a*t,.524,0],[a*t,.265,b],.065,.061,ceramic,K.panel)
    }
  }
  if(w>6.9&&d>6.04){
    const lip=g.at(0,.378,d*.5-.037)
    const bw=min(w*.493,w-3.5)
    const h=k===0?.561:k===1?.934:.366
    const frame=lip.at(-w*.113,0,0)
    frame.box(0,0,0,bw,h,.272,steel,K.panel)
    frame.box(0,h-.115,.056,bw+.122,.152,.362,ceramic,K.panel)
    frame.box(0,-.016,.172,bw,.095,.124,trim,K.enamel)
    for(const s of sides){
      frame.detail(1).beam([s*bw*.436,h*.883,-.089],[s*bw*.436,-.358,-.912],.082,.135,aluminium,K.panel)
    }
  }
  if(small){
    const unit=f.at(-w*.207,.289,-d*.052)
    unit.box(0,.026,0,.597,.093,.729,pewter,K.panel)
    unit.tube([0,.084,0],[0,1.947,0],.071,.038,aluminium,7,K.panel)
    unit.post(0,1.724,0,.128,.186,trim,8,K.enamel)
    for(const j of [1.039,1.721])n.box(-w*.207,.289+j,-d*.052,.926,.046,.043,aluminium,K.panel)
  }
}

export function fanCage(g:Build,w:number){
  const d=g.detail(1),n=g.detail(2)
  for(const s of sides){
    const x=(w/2-.054)*s
    d.bevel(x,.014,0,.169,1.397,1.745,0x8695a4,K.panel,.036)
    d.box(x,.309,.887,.088,.529,.054,yellow,K.enamel)
    d.box(x,1.317,0,.183,.093,1.78,steel,K.panel)
  }
  const a=g.at(0,1.612,0)
  for(let i=0;i<16;i++){
    const b=i*TAU/16,c=b+PI/8
    n.rod([.638*cos(b),-.083,.638*sin(b)],[.638*cos(c),-.083,.638*sin(c)],.017,pewter,K.panel,5)
    if(i%2===0)n.rod([.054*cos(b),.02,.054*sin(b)],[.637*cos(b),-.02,.637*sin(b)],.009,aluminium,K.panel,5)
  }
  n.post(0,-.018,0,.091,.061,steel,9,K.panel)
}
