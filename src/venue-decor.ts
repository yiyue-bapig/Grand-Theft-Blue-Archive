import type {City} from './city'
import {Build,GeometrySet,K} from './geometry'
import {Group} from 'three'
import {PI,TAU,half,cos,sin,tint,blend,type Pt} from './math'
import {FX,Stamps} from './effects-batch'
import {plant} from './regions/harborTools'
import {moon} from './regions/harborCarving'
import {rosette} from './ornament'
import {Space} from './space'
import type {Venue} from './venue-plans'
import {doorHeight,doorWidth} from './venue-door'
import {doorway,DoorLeaves,type Gate} from './venue-door-art'
import {VenueMotion} from './venue-motion-art'
import {blue,ink,ivory,glow,brass,cedar,walnut,rim,sides,cascade} from './venue-trim'
import {finish,floorboards,ceiling,paneling,cornerColumn} from './venue-shell'
import {compact} from './build-mode'

export {blue,ink,ivory,glow,brass,cedar,walnut,rim,sides}
export interface Stop{
  x:number
  z:number
  key:string
  text:string
  radius:number
}

// Lower edge, projection and width relative to the actual storefront.
// The metal canopies take a roof mount, the older shops use a timber fascia.
const fascias:Record<string,[number,number,number]>={
  clinic:[2.63,1.12,3.687],station:[2.63,1.12,3.84],impound:[2.63,1.12,4.21],
  clothes:[2.61,1.106,3.52],mart:[2.687,1.181,3.851],dealer:[3.159,1.539,4.574],
  workshop:[3.159,1.539,4.42],garage:[3.159,1.539,4.571],furniture:[2.681,1.599,3.15],
  tea:[2.799,1.063,3.538],kitchen:[2.92,1.147,4.013],alchemy:[3.032,1.135,3.145],
  arcade:[2.849,1.963,3.967],gym:[4.943,1.157,11.38],photo:[2.88,1.963,3.967],home:[2.88,1.963,3.541]
}
function plate(g:Build,v:Venue,y:number,z:number,w:number,street=false){
  const h=w*.224,classic=['clothes','furniture','tea','kitchen','alchemy','home','station'].includes(v.id)
  const industrial=['dealer','garage','workshop','impound'].includes(v.id)
  const base=classic?walnut:ink,trim=classic?brass:industrial?0xffbf48:0xafe8e9
  const f=g.at(0,y,z),size=Math.min(1.8,w/3.8)
  f.bevel(0,-.076,z<0?-.008:0,w+.197,h+.152,.128,base,classic?K.wood:K.panel,.045)
  f.bevel(0,-.034,.061,w+.075,h+.068,.043,trim,classic?K.bronze:K.enamel,.018)
  f.sign(0,0,.085,w,h,v.tag,ivory,v.accent,'tenant/'+v.id)
  if(!street)return
  for(const s of sides){
    const x=s*(w*.5+.042)
    if(classic){
      f.post(x,-.109,0,.036,h+.219,brass,8,K.bronze)
      for(const y of [-.074,h+.074])f.tube([x,y,0],[x,y,.117],.056,.034,brass,8,K.gold)
    }else{
      f.box(x,-.061,.079,.037,h+.122,.027,trim,K.lamp)
      for(const y of [-.044,h+.041])f.tube([x,y,.082],[x,y,.117],.022,.019,ink,8,K.panel)
    }
    if(v.id==='gym'){
      f.box(s*w*.332,h*.171,-.104,.211,h*.672,.178,ink,K.panel)
      continue
    }
    const pin=w*.327*s
    if(industrial){
      f.box(pin,-.085,-.124,.177,.179,.353,ink,K.panel)
      f.beam([pin,-.071,-.603],[pin,h*.741,-.046],.071,.064,ink,K.panel)
    }else{
      g.box(pin,y+h*.596,z*.5,.069,.085,z,base,classic?K.wood:K.panel)
      f.beam([pin,.021,-.03],[pin,h*.606,-.441],.057,.057,base,K.panel)
    }
    f.box(.282*w*s,-.067,.052,w*.273,.023*size,.086,classic?glow:trim,K.lamp)
  }
  if(classic){
    f.box(0,h+.056,0,w+.327,.069,.244,walnut,K.wood)
    f.box(0,h+.121,0,w+.276,.019,.229,brass,K.bronze)
  }
}

export function shopfronts(city:City,venues:Venue[]){
  const set=new GeometrySet(city.space,city.studio.atlas,true)
  // Reserve the one shared exit plate before the first texture upload.
  city.studio.atlas.slot('出口',0xfff2d9,0x0a7b77,'plate')
  const gates:Gate[]=[]
  for(const v of venues){
    const g=new Build(set,...v.facade,v.yaw)
    const gate=doorway(g,v,true,gates.length)
    gates.push(gate)
    const office=['dealer','garage','workshop'].includes(v.id)
    const east=['arcade','photo','gym','home'].includes(v.id)
    const lab=v.id==='alchemy'
    plate(g,v,...fascias[v.id],true)
    const curb=gate.end.floor[1]>g.y
    const mat=g.at(0,.007,lab?.585:east?1.239:curb?1.681:office?1.564:1.483)
    const depth=lab?.327:east?.595:curb?.842:office?1.046:1.098
    const lift=east||lab?0:curb?.059:.017
    mat.flat(0,lift,0,1.93,depth,v.accent,K.cloth)
    for(const s of sides){
      mat.flat(.862*s,lift+.003,0,.03,depth-.1,ivory,K.cloth)
      mat.beam([0,lift+.009,-.12],[s*.201,lift+.009,.068],.052,.009,glow,K.lamp)
    }
  }
  const group=new Group()
  group.name='校园商铺 · 门牌'
  set.finish(city.studio.scenery,group,false)
  city.interactives.add(group)
  return {front:group,gates,leaves:new DoorLeaves(city,group,gates)}
}

// Inlaid mountain panels. Successive layers sit just behind the lattice,
// keeping the sky and foothills visible when seen from off centre.
export function landscape(g:Build,w:number,h:number,sun=false,view?:{offset:number;sun:boolean;town:boolean}){
  const high=sun?0xf7a585:0x357caa,low=sun?0xffdea3:0xffeac4
  const paint=view?K.lamp:K.cloth,phase=view?.offset??0
  g.quad([-w/2,0,0],[w/2,0,0],[w/2,h,0],[-w/2,h,0],high,paint,undefined,undefined,[low,low,high,high])
  const x=w*(sun?-.21:.22),r=h*.129
  if(!view||view.sun)g.tube([x,h*.72,.001],[x,h*.72,.007],r,r,sun?0xffedc4:0xfffae2,30,paint)
  for(let k=0;k<3;k++){
    const top=(i:number)=>h*(.425-k*.115+.097*sin((i+phase)*.471+k*2.54)+.046*cos((i+phase)*1.047-k))
    const tone=[0x8ababc,0x4e8490,0x2a5d74][k],light=blend(tone,ivory,.34)
    for(let i=0;i<24;i++){
      const a=w*(i/24-.5),b=a+w/24,z=.011+k*.009
      g.quad([a,0,z],[b,0,z],[b,top(i+1),z],[a,top(i),z],tone,K.panel,undefined,undefined,[light,light,tone,tone])
    }
  }
  // Neighbouring windows show adjacent pieces of the ridge and tiled
  // roofs, with only one sun/moon disc per floor. The low eaves keep the
  // real aperture above the sill open to daylight.
  if(view?.town){
    const u=sin(phase*.517)*.211*w
    const a=g.at(u,0,.036)
    const tier=1+(Math.abs(Math.floor(phase))%3)
    for(let j=0;j<tier;j++){
      const v=(.168+j*.121)*h,d=w*(.183-.022*j),c=j===0?0x97554a:0xa26753
      const z=.004*j
      a.quad([-d*.631,v-.145*h,z],[d*.631,v-.145*h,z],[d*.631,v,z],[-d*.631,v,z],c,K.panel)
      for(const s of sides){
        const tip=d*s
        a.quad([0,v-.008,z+.003],[tip,v-.012,z+.003],[tip*1.056,v+.047,z+.003],
          [0,v+.139,z+.003],0x245865,K.panel)
        a.tri([tip*.67,v+.068,z+.004],[tip*1.049,v+.04,z+.004],[tip*1.181,v+.107,z+.004],0x245865,K.panel)
        a.quad([tip*.12,v-.165,z+.006],[tip*.409,v-.165,z+.006],[tip*.409,v-.066,z+.006],
          [tip*.12,v-.066,z+.006],0xe4bb83,K.panel)
      }
    }
  }
  if(view&&!(phase%2))return
  for(let i=0;i<3;i++){
    const x=w*((sun&&view?.sun ? .117 : -.27)+i*.07),y=h*(.73+.071*sin(i*4.4+phase))
    for(const s of sides)g.beam([x,y,.04],[x+s*h*.034,y+h*.015,.04],.009,.016,ink)
  }
}

function windowBay(g:Build,v:Venue,motion:VenueMotion,traditional:boolean,side:number,index:number,circular:boolean){
  const c=finish(v)[3],w=traditional?3.51:3.02
  const f=g.at(0,.91,.035)
  f.bevel(0,-.058,0,w+.13,2.12,.108,c,K.panel,.029)
  const offset=side*87+index*27+Math.floor(v.center[0])
  const town=v.id!=='gym'&&v.id!=='alchemy'&&v.id!=='tea'
  motion.sky(f,()=>landscape(f.at(0,0,.06),w,2,side===1,{offset,sun:side===1&&!index,town}))
  if(circular)moon(g.at(0,0,.19),w)
  else{
    for(const s of sides){
      f.box(s*w*.482,-.036,.142,.089,2.094,.148,c,traditional?K.wood:K.panel)
      f.box(s*w*.171,0,.127,.043,2,.083,c,traditional?K.wood:K.panel)
      const y=s===1?1.645:.23
      f.box(0,y,.133,w,.062,.089,c,traditional?K.wood:K.panel)
      if(traditional)for(let j=-5;j<=5;j++)
        f.box(j*w*.086,s>0?1.699:.011,.134,.026,s>0?.311:.219,.048,cedar,K.wood)
    }
  }
  if(v.id==='gym'){
    f.box(0,-.117,.097,w+.084,.112,.319,ivory,K.enamel)
    return
  }
  const rail=g.at(0,3.144,circular?.404:.308)
  // Projecting sills share the wall's collision profile. Home's rear
  // aisle is intentionally reserved for seats in existing saved layouts.
  if(v.id!=='home')g.collider(0,.743,.179,w+.12,2.446,.358,'wall','wood').noClimb=true
  const silk=['tea','clothes','home','furniture','photo'].includes(v.id)
  const bar=silk?brass:c
  rail.tube([-w*.5-.126,0,0],[w*.5+.126,0,0],.029,.029,bar,8,K.bronze)
  f.bevel(0,-.149,.154,w+.245,.109,.411,c,traditional?K.wood:K.panel,.017)
  for(const s of sides){
    const x=s*(w*.5-.121)
    const depth=circular?.404:.308
    rail.box(x,-.032,-depth*.5,.071,.066,depth+.051,c,K.panel)
    rail.oval(s*(w*.5+.127),0,0,.067,.067,.067,bar,K.bronze,8,4)
    if(silk){
      const color=blend(v.accent,ivory,v.id==='home'?.311:.155)
      const a=rail.at(s*(w*.5-.088),-.016,.024)
      for(let i=-2;i<=2;i++)a.post(i*.076,-.098,0,.018,.133,brass,6,K.gold)
      cascade(a,motion,2.611,.436,s,color,g.x+g.z+s*1.414)
    }
  }
  if(!silk){
    const slat=traditional?0xb47d4f:0x8cabbc
    const n=compact?4:7
    for(let j=0;j<n;j++)rail.box(0,-.402+j*.391/n,0,w+.061,.291/n,.078,slat,traditional?K.wood:K.panel)
    for(const s of sides)rail.post(s*w*.394,-.413,.046,.009,.429,c,5,K.cloth)
  }
}

function pendant(g:Build,h:number,warm:boolean){
  const c=warm?walnut:ink
  g.post(0,h-.748,0,.018,.751,c,6,K.panel)
  g.post(0,h-.046,0,.144,.046,c,12,K.bronze)
  g.post(0,h-1.049,0,.302,.448,warm?0xffd79d:0xe1f8ff,12,K.lamp,.209)
  for(const y of [h-1.08,h-.617])g.post(0,y,0,y<h-1?.319:.214,.058,c,12,K.lacquer)
  for(let j=0;j<8;j++){
    const f=g.at(0,h-1.049,0,j*TAU/8)
    f.beam([0,0,.305],[0,.446,.215],.019,.021,brass,K.gold)
  }
  if(warm){
    g.post(0,h-1.195,0,.039,.132,brass,8,K.gold)
    g.post(0,h-1.485,0,.061,.304,0xb83632,8,K.cloth,.017)
  }
}

function envelope(g:Build,v:Venue,motion:VenueMotion){
  const {w,d,h,id,accent}=v,hw=w/2,hd=d/2
  const warm=['clothes','furniture','home','kitchen','tea','alchemy','station'].includes(id)
  const gym=id==='gym',garage=id==='garage',dark=id==='arcade',works=garage||id==='workshop'||id==='impound'
  const [wall,,roof,trim]=finish(v)
  floorboards(g,v,gym||warm&&id!=='kitchen')
  g.block(0,h,0,w+.36,.22,d+.36,roof,K.plaster,'roof').noClimb=true
  for(let side=0;side<4;side++){
    const len=side%2?d:w
    const f=g.at(0,0,0,side*half).at(0,0,side%2?-hw:-hd)
    const door=side===2
    // Keep a true opening throughout the slab, the baseboard and skirting.
    const span=door?(len-doorWidth)*.5:len
    for(let j=0;j<(door?2:1);j++){
      const x=door?(j?1:-1)*(doorWidth+span)/2:0
      f.block(x,-.12,-.125,span,h+.194,.25,wall,K.plaster).noClimb=true
      f.box(x,0,.029,span,.184,.068,trim,K.panel)
      f.box(x,.182,.03,span,.028,.063,warm?brass:accent,K.enamel)
    }
    if(door)f.block(0,doorHeight,-.125,doorWidth,h-doorHeight+.074,.25,wall,K.plaster).noClimb=true
    f.box(0,h-.31,.079,len,.31,.16,trim,K.panel)
    f.box(0,h-.325,.163,len,.058,.038,warm?brass:dark?0xad6cfe:0xd8fbff,dark?K.lamp:K.enamel)
    const bays=Math.max(3,Math.floor(len/4)|1)
    for(let i=0;i<bays;i++){
      const x=len*((i+.5)/bays-.5)
      const a=f.at(x,0,0)
      if(i)a.box(-len/bays/2,0,.053,.131,h,.106,trim,warm?K.wood:K.panel)
      if(door&&i===(bays>>1))continue
      if(gym||garage||works){
        a.box(0,1.171,.022,len/bays,.421,.044,accent,K.enamel)
        a.box(0,1.637,.02,len/bays,.078,.043,ivory,K.enamel)
        if(gym)windowBay(a.at(0,5.742,.063),v,motion,false,side,i,false)
      }else if(side%2&&i!==bays>>1&&!dark){
        const circular=(id==='tea'||id==='alchemy'||id==='home')&&i===0
        windowBay(a,v,motion,warm,side,i,circular)
      }else if(!dark){
        paneling(a,len/bays,h,warm,trim,wall)
      }else{
        for(const s of sides)a.beam([s*.63,.046,.022],[s*1.69,4.512,.022],.098,.053,s>0?0xff6bb3:0x66e2ff,K.lamp)
      }
    }
  }
  for(const s of sides){
    for(const t of sides){
      const a=g.at(s*(hw-.188),0,t*(hd-.188))
      cornerColumn(a,v,warm)
    }
  }
  ceiling(g,v,warm)
  if(!works&&!gym&&!dark)for(const s of sides)pendant(g.at(s*hw*.552,-.128,0),h,warm)
  const gate=doorway(g,v,false)
  plate(g,v,gym?4.208:h-.997,-hd+.159,3.28)
  if(id!=='garage'&&!gym){
    for(const s of sides)plant(g,-s*(hw-.875),.004,hd-.824,.318,accent)
  }
  return gate
}

export function counter(g:Build,w:number,col:number,register=true){
  const shadow=tint(col,.68),trim=register?brass:cedar
  g.box(0,0,0,w-.138,.137,.765,ink,K.rubber)
  g.bevel(0,.107,0,w,.804,.851,shadow,K.lacquer,.031)
  g.bevel(0,.862,0,w+.053,.061,.937,trim,K.bronze,.016)
  g.bevel(0,.913,0,w+.115,.093,.989,ivory,K.enamel,.028)
  g.box(0,.816,.433,w-.091,.026,.019,register?glow:trim,register?K.lamp:K.wood)
  g.box(0,.167,.439,w-.137,.021,.014,trim,K.gold)
  const n=Math.max(3,Math.floor(w/.85)|1),step=(w-.109)/n
  const rear=g.at(0,0,0,PI)
  for(let i=0;i<n;i++){
    const x=(i-(n-1)*.5)*step
    g.bevel(x,.203,.429,step-.022,.586,.037,col,K.lacquer,.015)
    const a=rear.at(x,0,.43)
    a.bevel(0,.166,0,step-.028,.434,.043,col,K.lacquer,.017)
    a.bevel(0,.618,0,step-.028,.218,.043,col,K.lacquer,.017)
    for(const y of [.503,.735]){
      a.box(0,y,.058,.23,.023,.031,trim,K.bronze)
      for(const s of sides)a.box(.094*s,y,.037,.025,.024,.051,trim,K.bronze)
    }
    if(register&&i!==(n>>1))for(const s of sides){
      g.box(x+s*step*.427,.26,.449,.013,.472,.012,brass,K.gold)
      g.box(x,.487+s*.236,.451,step*.865,.014,.012,brass,K.gold)
    }
  }
  for(const s of sides)g.bevel((w*.5-.028)*s,.187,0,.048,.635,.743,col,K.lacquer,.022)
  g.collider(0,0,0,w,1.003,.892,'prop','wood').camera=false
  if(register){
    rosette(g.at(0,.502,.452),brass,.191,.002,7)
    const f=g.at(w*.252,1.006,0,.142)
    f.bevel(0,0,0,.353,.027,.249,ink,K.panel,.012)
    f.box(0,.022,-.048,.057,.262,.041,ink,K.panel)
    f.bevel(0,.194,0,.521,.319,.071,ink,K.panel,.018)
    f.box(0,.214,.039,.471,.269,.012,0x5ec1de,K.lamp)
    for(let i=0;i<3;i++)f.box(-.053,.396-.055*i,.048,.299-.047*i,.018,.009,ivory,K.lamp)
    f.bevel(0,.018,-.239,.481,.052,.167,rim,K.panel,.019)
    for(let i=-3;i<=3;i++)for(let j=-1;j<=1;j++)f.box(.061*i,.07,-.239+j*.041,.051,.009,.032,ivory,K.enamel)
    const a=f.at(-.369,0,.191,-.19)
    a.bevel(0,0,0,.191,.074,.281,ink,K.panel,.023)
    a.flat(0,.075,-.064,.143,.104,0x8cd1d7,K.lamp)
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)a.flat(i*.046,.076,.059+.041*j,.037,.032,j===1?brass:ivory)
    f.bevel(.293,0,-.241,.138,.143,.183,ivory,K.enamel,.022)
    f.box(.292,.141,-.24,.109,.006,.019,rim,K.rubber)
    f.beam([.292,.148,-.24],[.292,.207,-.213],.081,.008,ivory,K.plain)
  }
}

// A broken brass ring in the floor indicates where to stand. The actual
// key stays in the input prompt so a remapped binding never goes stale.
function inlay(g:Build,x:number,z:number,y:number,col:number){
  const p=(a:number,r:number):Pt=>[x+r*sin(a),y,z+r*cos(a)]
  for(let i=0;i<4;i++){
    const a=i*half
    for(let j=0;j<5;j++){
      const u=a+.146+j*.256,v=u+.256
      g.quad(p(u,.217),p(u,.25),p(v,.25),p(v,.217),col,K.enamel)
    }
    g.quad(p(a,.197),p(a-.11,.232),p(a,.284),p(a+.11,.232),glow,K.lamp)
  }
  g.quad(p(0,.117),p(half,.117),p(PI,.117),p(PI+half,.117),col,K.lacquer)
  g.at(0,.002,0).flat(x,y,z,.068,.068,glow,K.lamp)
}

// One merged mesh, plus the city's seat interactions and a private spatial
// index. Building a prospective room cannot alter the current collision map.
export class Interior{
  readonly space=new Space()
  readonly group=new Group()
  readonly g:Build
  readonly props:City
  readonly gate:Gate
  readonly motion=new VenueMotion()
  readonly stops:Stop[]=[]
  constructor(readonly city:City,readonly v:Venue){
    const geo=new GeometrySet(this.space,city.studio.atlas,true)
    this.g=new Build(geo,...v.center)
    this.group.name=v.tag
    this.props=Object.create(city) as City
    this.props.g=this.g
    this.props.geo=geo
    this.props.space=this.space
    this.props.actions=[]
    this.props.particles=[]
    this.props.lamp=()=>{}
    this.gate=envelope(this.g,v,this.motion)
  }
  stop(x:number,z:number,key='main',text=this.v.service,radius=1.81){
    this.stops.push({x:this.g.x+x,z:this.g.z+z,key,text,radius})
  }
  desk(x:number,z:number,yaw=0,w=3.48){
    const f=this.g.at(x,0,z,yaw)
    counter(f,w,this.v.accent)
    this.stop(x+sin(yaw)*1.089,z+cos(yaw)*1.089)
    return f.at(0,1.006,0)
  }
  seat(g:Build,w:number,col:number,sideExit=0){
    const n=w<1.5?1:Math.round(w/1.098),step=(w-.225)/n
    const leather=tint(col,.768),trim=blend(col,ivory,.447)
    g.bevel(0,.13,0,w-.121,.22,.603,walnut,K.wood,.032)
    g.bevel(0,.283,0,w-.129,.047,.638,cedar,K.wood,.016)
    g.box(0,.295,.321,w-.163,.016,.01,brass,K.bronze)
    g.bevel(0,.313,-.321,w-.051,.687,.121,leather,K.cloth,.053)
    for(let i=0;i<n;i++){
      const x=(i-(n-1)*.5)*step
      g.bevel(x,.33,.031,step-.01,.15,.62,col,K.cloth,.069)
      g.bevel(x,.44,-.236,step-.025,.567,.172,col,K.cloth,.073)
      g.rod([x-step*.417,.409,.342],[x+step*.417,.409,.342],.007,trim,K.cloth,4)
      if(!compact)for(const s of sides){
        g.oval(x+s*step*.188,.747,-.149,.021,.021,.015,leather,K.cloth,6,3)
        g.beam([x+s*step*.188,.73,-.148],[x+s*step*.188,.589,-.148],.004,.007,leather,K.cloth)
      }
    }
    for(const a of sides){
      for(const s of sides)g.post(a*(w/2-.177),0,s*.217,.04,.171,walnut,7,K.wood,.061)
      g.bevel(a*(w/2-.058),.103,0,.127,.574,.687,cedar,K.wood,.031)
      g.bevel(a*(w/2-.058),.639,0,.148,.093,.701,brass,K.bronze,.024)
      g.bevel(a*(w/2-.058),.712,0,.147,.049,.627,leather,K.cloth,.021)
    }
    g.collider(0,0,0,w,.479,.651,'prop','wood').camera=false
    g.collider(0,.48,-.315,w,.52,.106,'rail','wood').camera=false
    this.props.action(g,'sit','坐下休息',[0,.48,.092],0,sideExit?[sideExit,0,.12]:[0,0,1.047],1.627)
  }
  finish(){
    for(const s of this.stops){
      if(s.key==='portrait'&&s.z<this.g.z)continue
      const {height}=this.space.ground(s.x,s.z,this.g.y+.24)
      inlay(this.g,s.x-this.g.x,s.z-this.g.z,height-this.g.y+.013,this.v.accent)
    }
    this.g.geo.finish(this.city.studio.scenery,this.group,false)
    this.city.studio.rooms?.prepare(this.v,this.group,this.space)
    this.motion.bind(this.g.geo.clusters[0]?.mesh.geometry)
    this.animate(0)
    return this
  }
  animate(t:number){this.motion.update(t,this.city.studio)}
  dispose(){for(const c of this.g.geo.clusters)c.mesh.geometry.dispose()}
}

// A single reusable batch for contact shadows and the emitters already
// attached to the steamers and suspended vessel. No outdoor simulation.
export class VenueAtmosphere{
  readonly group=new Group()
  private fx:Stamps
  constructor(city:City){
    this.group.name='室内 · 灯影与热气'
    this.fx=new Stamps(city,this.group,128)
  }
  draw(r:Interior,t:number){
    const {fx}=this,{city,space,v}=r,y=v.center[1]
    fx.begin(city.studio.camera)
    for(const b of space.all){
      if(b.feature!=='prop'||b.bottom>y+.11||b.top<y+.26)continue
      const showroom=v.id==='dealer'&&b.noClimb
      fx.add(FX.shadow,b.x,y+(showroom?.11:.01),b.z,b.hw*1.32+.23,b.hd*1.32+.23,-b.yaw,ink,.42)
    }
    for(const source of r.props.particles){
      const [x,a,z]=source.pos,n=city.studio.quality===0?Math.ceil(source.count*.58):source.count
      for(let i=0;i<n;i++){
        const phase=i*2.399+x,u=(t*(.517+.093*cos(phase))+i*.618)%1
        const size=(.081+u*.138)*source.size,fade=sin(PI*u)
        if(source.kind==='steam'){
          fx.add(FX.kettle,x+(.078*sin(phase+u*6)+u*u*.132)*source.size,a+u*source.size,
            z+.111*cos(phase+u*3)*source.size,size,size*1.76,phase+t*.16,ivory,fade*.287)
        }else if(source.kind==='firefly'){
          fx.add(FX.glow,x+.49*sin(phase+t*.59),a+u*.52,z+.51*cos(phase+t*.59),
            .063,.063,0,0x97fff4,fade*.79)
        }
      }
    }
    if(v.id==='arcade'&&!city.studio.u?.blackout?.value)for(const s of sides)for(let j=-1;j<=1;j++){
      const x=r.g.x+3.228*s+1.6*j,z=r.g.z-3.402
      fx.add(FX.glow,x+.552*sin(2.74*t+j),y+2.293,z,.143,.175,0,s<0?0xffbac4:0x8ff5ff,.82)
    }
    fx.finish()
  }
}
