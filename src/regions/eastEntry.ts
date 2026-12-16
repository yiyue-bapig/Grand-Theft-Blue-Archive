import { Build, K } from '../geometry'
import type { City } from '../city'
import { sides } from '../craft'
import { lantern } from '../fittings'
import { column } from '../roofs'
import { PI, TAU, sin, cos, max, min, tint, type Pt, type XZ } from '../math'
import { lionImpression } from './eastLion'
import { cord, ringFace, surface, type Station } from './eastCarve'
import { deep, timber, blue, veneer, gold, foil, jade } from './eastTrim'

const garnet=0x623733,umber=0x43252a,bronze=0xbd8d49,black=0x201d29

// Profile of a recessed field. Each strip shares its miter with the adjacent
// strip, including the inner shadow line and the small brass reveal.
function frame(g:Build,w:number,h:number,depth:number,scale=1){
  const profile:XZ[]=[[0,0],[.007,.023],[.028,.034],[.041,.033],[.052,.024],
    [.063,.025],[.084,.047],[.097,.042],[.11,.022],[.119,.013],[.139,0]]
  for(let i=0;i<profile.length-1;i++){
    const metal=i===1||i===4||i===8
    const c=metal?(i===4?foil:bronze):i===2?0x743f31:i>7?0x271a22:umber
    for(const s of sides){
      const p=(j:number,a:number,b:number):Pt=>[
        (w/2-profile[j][0]*scale)*a,(h/2-profile[j][0]*scale)*b,depth+profile[j][1]*scale]
      g.quad(p(i,-1,s),p(i,1,s),p(i+1,1,s),p(i+1,-1,s),c,metal?K.bronze:K.lacquer)
      g.quad(p(i,s,-1),p(i,s,1),p(i+1,s,1),p(i+1,s,-1),c,metal?K.bronze:K.lacquer)
    }
  }
}

// A hammered lotus stud cast with its washer. Its front is a continuous
// corrugated cap with a darker seat, so it has depth even in raking light.
function stud(g:Build,x:number,y:number,z:number,r:number,n=9){
  const b=g.at(x,y,z)
  const outer:XZ[]=[[1.02,0],[.935,.121],[.637,.164],[.501,.486],[0,.612]]
  surface(b,n,4,(u,_v,_i,j)=>{
    const a=u*TAU,d=outer[j][0]*r
    return [d*cos(a),d*sin(a),outer[j][1]*r]
  },(_u,v)=>v<.28?0x835c31:v<.55?bronze:gold,K.bronze)
}

function knocker(g:Build,outer:boolean){
  const c=outer?bronze:gold
  // Scalloped backplate and an eight-lobed brass border.
  surface(g,40,5,(u,v)=>{
    const a=TAU*u,r=(.46+.04*cos(8*a))*v
    return [r*cos(a),r*sin(a),.042-.04*v*v]
  },(_u,v)=>v>.79?c:0x343037,K.bronze)
  ringFace(g,0,0,.039,.386,.386,.019,gold,24)
  if(outer)lionImpression(g.at(0,.046,0),.685)
  else{
    surface(g,48,6,(u,v)=>{
      const a=TAU*u,r=(.269+.055*cos(a*8))*v
      return [r*cos(a),r*sin(a),.046+.079*(1-v)+.039*cos(8*a)*sin(v*PI)]
    },(u,v)=>tint(c,.78+.378*cos(u*TAU*8)*sin(v*PI)),K.gold)
  }
  const link=g.at(0,-.152,.101)
  link.tube([0,0,.004],[0,0,.083],.081,.055,bronze,12,K.bronze)
  // Inset ring, free at its lower edge, pierced through a short horizontal lug.
  surface(link,32,8,(u,v)=>{
    const a=u*TAU,b=v*TAU,t=.034+.011*sin(a/2)**4
    const radius=.207+t*cos(b)
    return [radius*sin(a),radius*cos(a)-.202,.051+t*sin(b)+.012*(1-cos(a))]
  },u=>tint(0xffcf78,.967+.083*cos(26*TAU*u)*max(0,-cos(TAU*u))),K.gold,true,true)
  link.tube([-.078,0,.054],[.078,0,.054],.051,.051,gold,12,K.gold)
  for(const j of sides)link.tube([j*.055,0,.054],[j*.079,0,.054],.057,.057,bronze,10,K.bronze)
}

// Local origin is the fixed outer pintle. The reverse face mirrors the
// hardware, keeping the two knockers on either side of the meeting stile.
export function portalLeaf(m:Build,hand:number){
  const center=m.at(-1.19*hand,0,0)
  center.bevel(0,.012,0,2.374,4.613,.149,black,K.lacquer,.019)
  for(const y of [.36,1.55,3.04,4.24]){
    m.post(0,y-.149,0,.091,.298,bronze,12,K.bronze)
    for(const k of sides)m.post(0,y+k*.145-.018,0,.101,.036,gold,12,K.gold)
  }
  for(const dir of sides){
      const side=hand*dir
      const f=center.at(0,.021,.078*dir,dir>0?0:PI)
      f.bevel(0,0,0,2.342,4.571,.067,umber,K.lacquer,.021)
      for(let j=0;j<7;j++){
        const x=(j-3)*.296
        const bark=tint(garnet,.924+.038*cos(j*7.41))
        if(dir>0)f.bevel(x,.156,.027,.2956,4.281,.036,bark,K.wood,.003)
        else f.box(x,.156,.027,.294,4.281,.036,bark,K.wood)
      }
      frame(f.at(0,2.298,0),2.268,4.461,.043)
      for(const s of sides){
        const y=s>0?3.763:.341
        f.bevel(0,y,.042,1.966,.438,.041,timber,K.lacquer,.017)
        for(const j of [-.727,-.244,.244,.727])stud(f,j,y+.213,.062,.084)
        const trim=f.at(0,s>0?3.468:1.084,.058)
        for(const t of sides){
          const path:Station[]=[[.029,.019,.008,.006],[.209,.023,.009,.019],
            [.37,.102,.013,.021],[.487,.126,.016,.017],[.512,.045,.012,.016],
            [.46,.027,.013,.008]]
          cord(trim,path.map(([x,y,z,r])=>[t*x,s*y,z,r]),bronze,K.bronze,5,2)
          trim.box(.753*t,s*.038-.017,.017,.441,.035,.032,bronze,K.bronze)
          trim.box(.95*t,-.102,.017,.031,.199,.032,bronze,K.bronze)
        }
      }
      for(const j of [-1,1]){
        f.bevel(j*1.109,.095,.056,.077,4.371,.082,0x4b2d2d,K.lacquer,.015)
        for(const y of [.303,1.098,2.178,3.468,4.217])stud(f,1.109*j,y,.094,.037,6)
      }
      knocker(f.at(-.513*side,1.91,.056),dir>0)
      const lock=f.at(1.051*side,2.233,.122)
      for(const y of [-.879,.86])lock.bevel(0,y,0,.141,.224,.066,bronze,K.bronze,.024)
  }
}

function tracery(f:Build,w:number,h:number,teal:boolean){
  const c=teal?jade:bronze
  // 'Ice crack' corner joint. Turn the horizontal bar back into its mortise.
  for(const s of sides){
    const x=s*w*.455
    for(const t of sides){
      const y=t*h*.453
      f.box(x,y-.017,.015,w*.259,.033,.043,c,K.bronze)
      f.box(x-s*w*.127,y-(t>0?.183:0),.016,.037,.206,.041,c,K.bronze)
      f.box(x-s*w*.059,y-.179*t-.017,.016,w*.167,.033,.041,c,K.bronze)
      f.box(x+s*w*.021,y-t*.132-.054,.016,.036,.105,.041,c,K.bronze)
    }
  }
}

export function screenWindow(g:Build,w:number,h:number,warm=false,round=true){
  const f=g.at(0,h*.5,0)
  const d=f.detail(1),n=f.detail(2)
  f.box(0,-h*.5,0,w,h,.149,deep,K.lacquer)
  veneer(f,0,-h*.5+.144,.091,w-.294,h-.288,warm?0xf3d9a8:0x425c6c,warm?K.lamp:K.coloredGlass)
  frame(d,w+.077,h+.086,.082,1.12)
  // Deep lower rail and a projecting stone drip edge.
  d.bevel(0,-h/2-.092,.049,w+.306,.146,.427,0xa3a6a0,K.ashlar,.029)
  d.bevel(0,-h/2-.164,.061,w+.198,.101,.293,0x535765,K.ashlar,.019)
  const cells=w>2.3?4:2,pitch=(w-.266)/cells
  for(let i=0;i<=cells;i++){
    const x=pitch*(i-cells*.5)
    d.box(x,-h*.5+.073,.132,.063,h-.141,.087,timber,K.wood)
    n.box(x,-h*.5+.138,.183,.017,h-.276,.018,0xa37546,K.bronze)
    for(const j of sides)n.box(x,j*h*.321-.067,.14,.099,.134,.127,gold,K.bronze)
  }
  for(const s of sides){
    const y=s*h*.328
    d.bevel(0,y-.042,.117,w-.172,.087,.163,timber,K.lacquer,.014)
    n.box(0,y-.021,.206,w-.285,.024,.014,bronze,K.bronze)
    for(let i=0;i<cells;i++){
      const x=(i+.5-cells*.5)*pitch,a=n.at(x,s*(h*.416-.08),.165)
      const rx=pitch*.491,ry=h*.073
      for(const j of sides){
        a.beam([0,-ry,0],[j*rx,0,0],.057,.049,bronze,K.bronze)
        a.beam([0,ry,0],[j*rx,0,0],.057,.049,bronze,K.bronze)
      }
      const z=.043
      a.quad([0,-ry*.698,z],[rx*.709,0,z],[0,ry*.698,z],[-rx*.709,0,z],0x255351,K.enamel)
      a.quad([0,-ry*.543,z+.01],[rx*.578,0,z+.01],[0,ry*.543,z+.01],[-rx*.578,0,z+.01],gold,K.bronze)
    }
  }
  if(round){
    tracery(n.at(0,0,.179),w-.646,h*.671,false)
    const r=min(w*.231,h*.181)
    ringFace(d,0,0,.203,r,r,.046,umber,26,K.lacquer)
    ringFace(n,0,0,.232,r*.883,r*.883,.017,bronze,26,K.bronze)
    for(let i=0;i<8;i++){
      const a=i*PI/4,p=(b:number,t:number):Pt=>[r*t*sin(b),r*t*cos(b),.223]
      n.beam(p(a,.842),p(a+PI/8,.336),.037,.043,bronze,K.bronze)
      n.beam(p(a,.842),p(a-PI/8,.336),.037,.043,bronze,K.bronze)
    }
    stud(n,0,0,.191,r*.379,14)
  }
}

// Lacquered pilasters are fluted behind the bases. The metal shoes cover the
// joints at the rails, where the sliding screen enters its recess.
export function jamb(f:Build){
  const d=f.detail(1)
  f.bevel(0,.117,-.237,.397,6.663,.934,blue,K.lacquer,.044)
  f.bevel(0,0,-.227,.563,.339,1.082,0x929ca5,K.carving,.046)
  f.bevel(0,.291,-.242,.514,.128,1.004,0xd4cfc2,K.carving,.028)
  f.bevel(0,.391,-.262,.487,.481,1.013,timber,K.lacquer,.032)
  f.bevel(0,.809,-.259,.523,.136,1.073,bronze,K.bronze,.016)
  for(const x of [-.119,.119]){
    d.box(x,1.033,.233,.021,3.737,.032,0x925f33,K.bronze)
    d.box(x,1.033,-.712,.021,3.737,.032,0x925f33,K.bronze)
  }
  for(const y of [1.22,4.461])stud(d,0,y,.249,.074,9)
}

// A cloud-shaped brace under the first beam. The profile is relieved on
// both sides and gilded only along the arris of the exposed, scalloped edge.
function cloudBrace(g:Build,sign:number){
  const f=g.detail(1),n=g.detail(2)
  const shape:XZ[]=[
    [.043,-1.093],[.28,-1.093],[.388,-1.056],[.476,-.977],[.529,-.865],
    [.563,-.779],[.607,-.72],[.689,-.685],[.793,-.68],[.874,-.639],
    [.948,-.535],[1.017,-.484],[1.102,-.466],[1.226,-.484],[1.347,-.462],
    [1.435,-.394],[1.493,-.283],[1.556,-.213],[1.634,-.189],
    [1.863,-.182],[1.938,-.129],[1.983,-.058],[2.003,.017]
  ]
  const p=(i:number,d:number,z:number):Pt=>[shape[i][0]*sign,shape[i][1]+d,z]
  for(let i=0;i<shape.length-1;i++){
    const j=i+1
    for(const a of sides){
      const z=a*.149
      f.quad(p(i,.034,z),p(j,.034,z),[shape[j][0]*sign,.067,z],[shape[i][0]*sign,.067,z],0x294954,K.lacquer)
      f.quad(p(i,.034,z),p(j,.034,z),p(j,0,a*.119),p(i,0,a*.119),bronze,K.bronze)
    }
    f.quad(p(i,0,-.119),p(i,0,.119),p(j,0,.119),p(j,0,-.119),umber,K.lacquer)
    n.quad(p(i,.072,.152),p(j,.072,.152),p(j,.094,.152),p(i,.094,.152),foil,K.gold)
  }
  // Curled sprays laid into the face. Taper the terminals into the lacquer.
  const stem:Station[]=[[.247,-.756,.143,.013],[.389,-.488,.155,.042],
    [.674,-.335,.163,.037],[.914,-.297,.161,.042],[1.207,-.114,.154,.035],
    [1.459,-.13,.156,.028],[1.658,-.085,.151,.007]]
  const curl:Station[]=[[.593,-.381,.147,.01],[.621,-.246,.163,.026],
    [.533,-.136,.161,.036],[.385,-.117,.157,.043],[.32,-.211,.162,.038],
    [.356,-.304,.169,.031],[.443,-.297,.168,.024],[.436,-.243,.154,.011]]
  const bud:Station[]=[[.627,-.35,.147,.012],[.749,-.285,.155,.064],[.852,-.174,.163,.042],
    [.981,-.098,.147,.006]]
  for(const shape of [stem,curl,bud])
    cord(n,shape.map(([x,y,z,r])=>[x*sign,y,z,r]),shape===bud?jade:gold,K.bronze,5,2,.62)
  stud(n,1.247*sign,-.294,.153,.071,7)
}

export function portico(city:City,front:Build,s:number){
  for(const x of [3.37,7.78]){
    column(front,s*x,4.118,7.768,.281,blue,gold,0)
    const t=front.at(s*x,7.49,4.118),d=t.detail(1),n=t.detail(2)
    cloudBrace(front.at(s*x,7.128,4.217),x<5?s:-s)
    t.bevel(0,-.561,0,.858,.564,.94,umber,K.lacquer,.052)
    d.bevel(0,-.594,0,.891,.112,.987,gold,K.bronze,.021)
    d.bevel(0,-.349,.205,1.123,.28,1.124,jade,K.enamel,.037)
    t.bevel(0,-.209,.341,2.218,.361,1.379,blue,K.lacquer,.048)
    for(const side of sides){
      d.bevel(.856*side,.063,.478,.431,.267,1.417,bronze,K.bronze,.04)
      d.bevel(.856*side,.158,.773,.563,.302,1.057,timber,K.wood,.034)
      d.bevel(1.344*side,.24,.773,.403,.296,1.017,jade,K.enamel,.034)
      n.beam([side*.241,-.752,.341],[side*1.571,.211,.799],.213,.184,gold,K.bronze)
      stud(n,.856*side,.299,1.299,.083,7)
    }
    d.bevel(0,-.081,.852,.372,.281,1.233,bronze,K.bronze,.038)
    d.bevel(0,.136,.844,3.047,.296,.257,timber,K.lacquer,.032)
    const light=front.at(s*(x+.917),7.164,4.515)
    light.post(0,-.157,0,.099,.166,bronze,10,K.bronze,.155)
    light.post(0,-.46,0,.021,.31,umber,8,K.cloth)
    lantern(city,light,0,-.436,0,.446,0xffb64f)
  }
}
