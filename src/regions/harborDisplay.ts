import {Build,K} from '../geometry'
import {sides} from '../craft'
import {sin,cos,TAU,tint,type Pt} from '../math'
import {jar,tea} from './harborTools'
import {spin} from './harborForms'
import {caseLight,inset,strap,pull,fanInlay} from './detail-cabinet'

const walnut=0x4b3430,brass=0xc29054,cream=0xffecc0
const glazes=[0x659e96,0xe7dbc0,0xc25443,0xe5ac55,0x34677b,0x59657d]
const tickets=['新刊','纸伞','今晨到港','云锦','手造']

function bookStack(g:Build,id:number){
  const d=g.detail(3)
  for(let k=0;k<3+id%3;k++){
    const a=g.at(.017*sin(k*7),k*.088,0,.072*sin(id+3*k))
    const color=glazes[(id+k)%6]
    a.box(0,0,0,.414,.088,.326,color,K.cloth)
    inset(a,.012,.011,.165,.367,.066,0xf3dbb3,K.plain)
    inset(a,-.17,.012,.167,.016,.064,cream,K.cloth)
    inset(a,.1,.01,.167,.021,.067,tea.silk,K.cloth)
    if(k===2+id%3)d.flat(.024,.09,0,.267,.102,cream,K.cloth)
    for(const y of [.037,.06])inset(d,0,y,.169,.34,.004,0xbfa787,K.plain)
  }
}

// A folded bolt is wound around a core. The rim and the leading edge are
// separate so the spiral is still visible end-on through the wooden grille.
function silk(g:Build,id:number){
  for(const k of [-1,1,0]){
    const x=.121*k,y=k?.119:.324,c=glazes[(id+1+k)%6],s=g.detail(3)
    g.tube([x,y,-.193],[x,y,.18],.119,.119,c,10,K.cloth)
    g.tube([x,y,.175],[x,y,.189],.086,.083,tint(c,.747),10,K.cloth)
    g.tube([x,y,.187],[x,y,.195],.04,.043,cream,8,K.wood)
    s.tube([x,y,.195],[x,y,.199],.026,.022,walnut,7,K.wood)
    s.tube([x,y,-.082],[x,y,-.042],.123,.124,cream,10,K.cloth,false)
  }
}

// The paper is pleated into twelve sectors. A bound rim follows the sag
// of each sector, while the ribs run to the crown on the fold lines.
function parasol(g:Build,id:number){
  const c=glazes[id%6],s=g.detail(3)
  spin(g,[[.134,0],[.128,.034],[.054,.057],[.026,.074],[.026,.316]],walnut,K.lacquer,9)
  g.post(0,.231,0,.043,.048,brass,8,K.bronze)
  const p=(j:number,t:number):Pt=>{
    const a=j*TAU/24,r=t*.266
    return [r*cos(a),.559-t*(.102+.072*t+(j%2?.017:0)),r*sin(a)]
  }
  for(let j=0;j<24;j++){
    const dye=j%2?c:tint(c,.876)
    g.tri(p(j,0),p(j,.904),p(j+1,.904),dye,K.cloth)
    g.quad(p(j,.904),p(j,1),p(j+1,1),p(j+1,.904),cream,K.cloth)
    if(j%2===0)s.rod([0,.26,0],p(j,.815),.006,tea.cedar,K.wood,4)
  }
  g.post(0,.283,0,.018,.319,brass,7,K.bronze)
  g.post(0,.552,0,.033,.035,walnut,7,K.lacquer,.024)
}

// Tiered slatted trays. The fish sit across the shelf, with a bright
// belly, a blue-grey dorsal line and a forked tail visible from the street.
function catchTray(g:Build,id:number){
  const d=g.detail(3),wood=id%2?0xb97741:0xca9253
  g.box(0,0,0,.617,.125,.416,wood,K.wood)
  g.box(0,.124,0,.582,.028,.381,0xa2c8c8,K.enamel)
  for(const s of sides){
    g.box(.284*s,.009,0,.063,.174,.448,wood,K.wood)
    g.box(0,.075,.204*s,.597,.083,.03,tint(wood,.87),K.wood)
    d.box(.237*s,.003,.218,.039,.151,.018,brass,K.bronze)
    for(const u of [-.148,0,.156])d.oval(u,.151,.146*s,.07,.033,.054,0xd5ede4,K.enamel,5,3)
  }
  for(const k of [0,1]){
    const f=g.at(0,.253+.056*k,.064-.157*k),body=(k+id)%3===1?0xed8d68:0x629da7
    const ribs=[[-.233,.02],[-.165,.079],[-.033,.102],[.139,.04],[.167,.022]]
    const p=(i:number,u:number):Pt=>[ribs[i][0],ribs[i][1]*cos(u*TAU/6),ribs[i][1]*.63*sin(u*TAU/6)]
    const colors=[tint(body,.61),body,0xffe8c6,cream,0xffe8c6,body]
    for(let i=0;i<4;i++)for(let j=0;j<6;j++){
      const v=colors[j],u=colors[(j+1)%6]
      f.quad(p(i,j),p(i,j+1),p(i+1,j+1),p(i+1,j),body,K.enamel,undefined,undefined,[v,u,u,v])
    }
    for(let j=0;j<6;j++){
      f.tri([-.25,0,0],p(0,j+1),p(0,j),body,K.enamel)
      f.tri([.179,0,0],p(4,j),p(4,j+1),body,K.enamel)
    }
    for(const side of sides)
      f.quad([.151,0,0],[.151,.024*side,0],[.276,.091*side,0],[.239,0,0],body,K.enamel)
    f.tube([-.157,.019,.041],[-.157,.019,.056],.022,.021,cream,7,K.enamel)
    f.tube([-.157,.019,.055],[-.157,.019,.061],.014,.013,0x23373c,7,K.enamel)
    f.tri([-.061,.077,0],[.059,.129,0],[.031,.063,0],body,K.enamel)
    // The rear specimen is lifted by a small ice block behind the first.
    if(k===1)g.box(-.037,.147,-.091,.264,.069,.146,0xd4f1e9,K.enamel)
  }
}

function pottery(g:Build,id:number){
  const shade=[0x76baaf,0x548783,0xcfe1c3][id%3]
  if(id%2)jar(g,0,0,0,.202,shade)
  else{
    spin(g,[[.09,0],[.102,.034],[.167,.139],[.161,.266],[.07,.378],[.056,.513],[.082,.537],
      [.084,.559,cream],[.061,.559],[.047,.505,0x2a4c51],[0,.485,0x213a44]],shade,K.enamel,10)
    g.tube([0,.217,0],[0,.241,0],.169,.166,brass,10,K.bronze,false)
  }
}

export function shopDisplay(f:Build,kind:number,w:number,side:number){
  const s=f.detail(2),q=f.detail(3)
  f.box(0,.612,-.488,w,1.96,.091,0x593833,K.wood)
  const pitch=[.534,.618,.69,.556,.529][kind]
  const n=Math.floor((w-.073)/pitch)
  const display=[bookStack,parasol,catchTray,silk,pottery][kind]
  for(let j=0;j<2;j++){
    const y=.816+j*.716,top=j?2.328:1.434
    f.box(0,y-.098,-.202,w,.098,.621,tea.cedar,K.wood)
    s.box(0,y-.092,.112,w,.075,.025,walnut,K.lacquer)
    s.box(0,y-.029,.127,w,.017,.014,brass,K.bronze)
    caseLight(f.at(0,top,-.058),w-.137)
    // Warm light fades down the timber, behind the shelf contents.
    const a=w*.5-.047,glow=kind===2?0x98c9c8:0xf2b87e
    s.quad([-a,y,-.437],[a,y,-.437],[a,top,-.437],[-a,top,-.437],
      glow,K.wood,undefined,undefined,[walnut,walnut,glow,glow])
    for(let i=0;i<n;i++){
      const id=i+j*2+(side>0?3:0),x=(w-.059)*((i+.5)/n-.5)
      display(s.at(x,y,-.157,.067*sin(id)),id)
    }
    for(const k of sides){
      const x=k*(w*.5-.042)
      s.box(x,y,-.184,.074,top-y,.579,walnut,K.wood)
      q.beam([x,top-.186,.081],[x-k*.191,top-.011,.081],.061,.06,brass,K.bronze)
    }
  }
  // The ticket is on the central shelf, offset from the lattice uprights.
  const lanes=Math.max(1,Math.round((w-.03)/1.44))
  const x=lanes%2?0:-(w-.03)*.5/lanes*side
  s.bevel(x,1.399,.134,.349,.149,.042,brass,K.bronze,.008)
  q.sign(x,1.414,.158,.32,.117,tickets[kind],walnut,cream,'text')
}

export function wharfDoor(f:Build,s:number){
  const d=f.detail(2),q=f.detail(3),x=s*.505
  d.bevel(x,.523,.041,.728,.427,.065,walnut,K.lacquer,.018)
  inset(d,x,.566,.076,.652,.345,tea.lacquer)
  fanInlay(q.at(x,.62,.077),.214)
  for(const y of [.634,2.323]){
    d.box(s*.819,y-.053,.091,.236,.106,.141,walnut,K.lacquer)
    strap(d.at(s*.926,y,.161),s,.209)
  }
  d.box(s*.174,1.01,.105,.131,.45,.179,walnut,K.wood)
  pull(d.at(s*.174,1.292,.194),.083)
}
