import {K,type Build} from './geometry'
import {compact} from './build-mode'
import {cos,half,sin,TAU,tint,type Pt} from './math'
import {roundel,sweep} from './regions/harborForms'
import {plant} from './regions/harborTools'
import {blue,brass,ceilingFan,face,ink,ivory,numeral,pendantBar,rim,sides} from './venue-trim'
import type {Interior} from './venue-decor'

const steel=0xb9c7cb,tyre=0x26303d,yellow=0xf5ae39,red=0xbe442c,pale=0xe2f8ff

function diagonal(f:Build,y:number,z:number,w:number,h:number){
  const n=Math.max(2,Math.round(w/h)),pitch=w/n
  face(f,0,y,z,w,h,tyre,K.rubber)
  for(let i=0;i<n;i++){
    const x=(i-n*.5)*pitch
    f.quad([x,y,z+.002],[x+.52*pitch,y,z+.002],[x+pitch,y+h,z+.002],[x+pitch*.48,y+h,z+.002],yellow,K.enamel)
  }
}

function tools(f:Build){
  f.bevel(0,.124,0,4.253,.834,.746,blue,K.panel,.024)
  f.box(0,.017,0,4.164,.128,.612,tyre,K.rubber)
  f.bevel(0,.949,0,4.342,.077,.837,steel,K.bronze,.011)
  f.box(0,.988,-.308,4.233,1.592,.141,ink,K.panel)
  f.box(0,2.578,-.193,4.327,.138,.414,blue,K.panel)
  f.box(0,2.535,-.091,4.265,.052,.12,pale,K.lamp)
  f.collider(0,0,0,4.255,1.045,.795,'prop','metal').camera=false
  f.collider(0,1.041,-.316,4.265,1.67,.164,'prop','metal').noClimb=true
  for(let i=-2;i<=2;i++)for(let j=0;j<4;j++){
    const a=f.at(i*.831,.146+j*.193,.374)
    a.bevel(0,0,0,.809,.178,.062,(i+2)%2?rim:red,K.enamel,.011)
    a.box(0,.11,.047,.677,.031,.047,steel,K.bronze)
  }
  for(let i=0;i<7;i++){
    const x=-1.844+i*.231,y=1.657+.057*i
    f.rod([x,y,-.139],[x,2.235,-.139],.029,steel,K.bronze,6)
    f.post(x,y+.04,-.139,.039,.162,i%2?yellow:red,7,K.rubber)
    f.tube([x,2.231,-.237],[x,2.231,-.111],.016,.019,brass,6,K.bronze)
    roundel(f.at(x,2.291,-.139),.058,.024,steel,K.bronze,9)
  }
  f.box(.746,1.382,-.133,2.335,.08,.219,rim,K.bronze)
  for(let i=0;i<8;i++){
    const x=.188+i*.193
    f.post(x,1.462,-.119,.077,.089+.013*i,steel,8,K.bronze)
    f.post(x,1.552+.013*i,-.119,.044,.007,tyre,7,K.rubber)
  }
  for(let i=0;i<3;i++){
    const x=.233+i*.545
    f.box(x,2.221,-.18,.249,.095,.134,brass,K.bronze)
    roundel(f.at(x,2.042,-.113),.209,.033,i===0?red:i===1?blue:yellow,K.rubber,15)
  }
  for(let j=0;j<4;j++){
    const a=f.at(-1.552+.201*j,1.026,.093)
    a.post(0,0,0,.069,.263,j%2?red:blue,8,K.enamel)
    a.post(0,.262,0,.071,.053,ivory,8,K.panel,.056)
    a.post(0,.082,0,.071,.077,ivory,8,K.panel)
  }
  const q=f.at(1.344,1.026,.099)
  q.bevel(0,0,0,.737,.285,.391,red,K.lacquer,.022)
  q.box(0,.174,0,.743,.032,.397,ink,K.rubber)
  for(const s of sides){
    q.box(s*.169,.274,0,.047,.119,.061,tyre,K.rubber)
    q.box(s*.194,.134,.202,.063,.093,.021,steel,K.bronze)
  }
  q.box(0,.373,0,.367,.054,.068,tyre,K.rubber)
}

function cart(f:Build){
  f.box(0,.181,0,1.153,.702,.641,red,K.lacquer)
  f.bevel(0,.859,0,1.192,.086,.683,rim,K.bronze,.017)
  for(let i=0;i<5;i++){
    f.box(0,.203+i*.126,.327,1.068,.119,.038,0xa13932,K.enamel)
    f.box(0,.275+i*.126,.359,.926,.022,.029,steel,K.bronze)
  }
  for(const s of sides)for(const t of sides){
    const a=f.at(s*.469,0,t*.242)
    a.box(0,.087,0,.063,.107,.083,rim,K.bronze)
    a.tube([0,.081,-.041],[0,.081,.041],.081,.081,tyre,12,K.rubber)
  }
  for(const s of sides)f.box(.631,.796,s*.218,.126,.052,.052,steel,K.bronze)
  f.rod([.693,.817,-.216],[.693,.817,.216],.029,ink,K.rubber)
  f.collider(0,0,0,1.213,.964,.675,'prop','metal').camera=false
}

// Sectioned alloy rim. The polished lip rolls over a dark recessed barrel.
function alloy(f:Build,spokes:number,col:number,tire=false){
  const n=compact?16:28
  if(tire){
    f.tube([0,0,-.096],[0,0,.059],.315,.315,tyre,n,K.rubber)
    f.tube([0,0,.059],[0,0,.086],.315,.292,tyre,n,K.rubber)
    for(let i=0;i<n;i++){
      const u=sin(TAU*i/n),v=cos(TAU*i/n)
      f.beam([.31*u,.31*v,-.088],[.316*u-.009*v,.316*v+.009*u,.062],.02,.012,0x38404a,K.rubber)
    }
  }
  f.tube([0,0,-.085],[0,0,.128],.234,.245,col,n,K.bronze)
  f.tube([0,0,.127],[0,0,.132],.219,.218,tyre,n,K.rubber)
  f.tube([0,0,.132],[0,0,.14],.154,.156,rim,n,K.panel)
  for(let j=0;j<spokes;j++){
    const u=cos(j*TAU/spokes),v=sin(j*TAU/spokes)
    f.beam([.047*u,.047*v,.17],[.223*u+.025*v,.223*v-.025*u,.138],.039,.027,col,K.car)
    if(!compact)f.beam([.082*u,.082*v,.161],[.212*u-.051*v,.212*v+.051*u,.132],.018,.023,col,K.bronze)
  }
  f.tube([0,0,.143],[0,0,.195],.082,.065,col,12,K.bronze)
  f.tube([0,0,.196],[0,0,.204],.039,.037,tyre,9,K.enamel)
  for(let j=0;j<5;j++){
    const x=.053*cos(TAU*j/5),y=.053*sin(TAU*j/5)
    f.tube([x,y,.194],[x,y,.202],.009,.009,ivory,6,K.bronze)
  }
}

function rimRack(f:Build,s:number){
  f.bevel(0,0,0,3.077,1.106,.082,ink,K.panel,.04)
  f.box(0,.027,.114,3.113,.082,.344,steel,K.bronze)
  f.box(0,1.089,.086,3.104,.08,.27,blue,K.lacquer)
  f.box(0,1.066,.17,3.041,.027,.096,pale,K.lamp)
  for(let j=0;j<4;j++){
    const a=f.at((j-1.5)*.723,.631,.187)
    alloy(a,4+j+(s>0?1:0),[steel,brass,rim,ivory][j],true)
    a.box(0,0,-.102,.099,.097,.146,rim,K.panel)
    face(a,0,-.482,-.143,.434,.123,steel)
    numeral(a,0,-.465,-.136,4+j+(s>0?1:0),.084,ink,K.enamel)
  }
}

export function workshop(r:Interior){
  const {g}=r
  ceilingFan(g.at(0,r.v.h,1.238),r.motion,1.464,3.73)
  for(const s of sides){
    rimRack(g.at(8.836*s,1.765,3.471,-s*half),s)
    const lift=g.at(4.317*s,0,.032)
    // Spring-loaded cable reels and lit bay numbers on the underside
    // of the crossbar, clear of the moving technician and the car.
    const sign=lift.at(0,3.253,.259)
    sign.bevel(0,-.079,0,.844,.543,.084,tyre,K.panel,.028)
    for(const t of sides){
      numeral(sign,t*.147,0,.044,t<0?0:s<0?1:2,.371,yellow)
      sign.post(.291*t,.452,0,.014,r.v.h-3.7,steel,6,K.bronze)
    }
    for(const d of [1.263,1.301])sweep(lift,t=>[s*d,2.836+.186*cos(t*TAU),.221+.186*sin(t*TAU)],16,.031,red,K.rubber,5)
    lift.rod([1.27*s,2.83,.407],[1.27*s,1.997,.407],.021,tyre,K.rubber,6)
    lift.post(s*1.27,1.808,.407,.041,.203,yellow,7,K.panel)
    for(const t of sides){
      const q=lift.at(t*1.431,0,0)
      q.box(0,.422,.219,.14,2.509,.034,rim,K.panel)
      q.box(0,1.052,.242,.077,1.69,.017,steel,K.bronze)
      q.bevel(0,1.232,.29,.249,.419,.139,tyre,K.panel,.017)
      for(const a of sides)q.tube([0,1.445+.093*a,.357],[0,1.445+.093*a,.383],.049,.049,a>0?red:0x5ec897,8,K.enamel)
      diagonal(q,.866,.229,.237,.174)
      for(const z of [-1.519,1.519])q.beam([0,.381,0],[-t*.671,.521,z],.104,.136,yellow,K.enamel)
      lift.flat(t*1.885,.003,0,.086,5.788,yellow,K.enamel)
      lift.flat(0,.0036,t*2.88,3.822,.086,yellow,K.enamel)
    }
    tools(g.at(5.391*s,0,-6.409))
    cart(g.at(7.353*s,0,2.582,-s*1.328))
    const h=g.at(8.771*s,0,-1.437,-s*half)
    h.box(0,1.591,0,.297,.191,.427,steel,K.bronze)
    for(let j=0;j<(compact?2:4);j++)roundel(h.at(0,1.331,.07*j),.345,.033,red,K.rubber,17)
    sweep(h,t=>[.347+.346*t,1.331-1.704*t+.995*t*t,.16+.11*t],14,.027,red,K.rubber,5)
    h.box(.692,.564,.269,.094,.227,.091,ink,K.panel)
  }
  pendantBar(g.at(0,0,-4.827),3.098,r.v.h,2.163)
}

function annulus(g:Build,y:number,r:number,w:number,c:number,k:number,n=48){
  const p=(i:number,d:number):Pt=>[d*sin(i*TAU/n),y,d*cos(i*TAU/n)]
  for(let i=0;i<n;i++)g.quad(p(i,r),p(i+1,r),p(i+1,r-w),p(i,r-w),c,k)
}
function platform(f:Build,h:number,s:number){
  annulus(f,.104,2.627,.046,blue,K.lacquer)
  annulus(f,.105,2.54,.015,brass,K.bronze)
  annulus(f,3.653,2.339,.183,pale,K.lamp)
  for(const d of [2.153,2.337]){
    f.tube([0,3.651,0],[0,3.807,0],d,d,ink,48,K.panel,false)
    f.tube([0,3.701,0],[0,3.724,0],d+.003,d+.003,steel,48,K.bronze,false)
  }
  annulus(f,3.808,2.339,.183,steel,K.bronze)
  for(let i=0;i<6;i++){
    const a=f.at(0,0,0,TAU*i/6)
    a.post(0,3.806,2.242,.014,h-3.806,steel,6,K.bronze)
    a.post(0,h-.078,2.242,.061,.075,ink,8,K.panel)
  }
  const p=f.at(s*2.196,.104,1.148,-s*.741)
  p.bevel(0,0,0,.691,.038,.43,ink,K.panel,.018)
  p.box(0,.038,-.068,.107,.947,.087,steel,K.bronze)
  p.bevel(0,.766,0,.71,.692,.096,ink,K.panel,.036)
  p.collider(0,0,0,.69,1.467,.252,'prop','metal').camera=false
  face(p,0,.823,.049,.603,.569,pale)
  face(p,0,1.202,.051,.591,.173,s<0?yellow:blue)
  for(let j=0;j<4;j++){
    face(p,-.157,.882+.081*j,.051,.197,.024,rim)
    face(p,.093,.882+.081*j,.051,.236+.072*sin(j*2.173),.024,blue)
  }
}
export function motorShow(r:Interior){
  const {g,v}=r
  for(const s of sides){
    platform(g.at(s*5.389,0,.032),v.h,s)
    const dais=g.at(s*5.389,0,.032)
    // An illuminated carousel on the fixed plinth makes motion visible
    // around the vehicle without letting the chassis clip through visitors.
    r.motion.move(dais,'spin',s*.28,()=>{
      for(let j=0;j<18;j++){
        const q=dais.at(0,0,0,TAU*j/18)
        q.flat(0,.108,2.582,.327,.043,j%3?blue:brass,K.lamp)
      }
    })
    const sample=g.at(s*8.998,0,3.76)
    sample.disc(0,0,0,.571,1.632,'prop','metal').noClimb=true
    sample.post(0,.012,0,.574,.089,ink,24,K.panel)
    sample.post(0,.093,0,.428,.817,ivory,24,K.enamel,.344)
    sample.post(0,.902,0,.472,.08,rim,24,K.bronze)
    sample.post(0,.981,0,.46,.024,pale,24,K.lamp)
    r.motion.move(sample,'spin',-s*.491,()=>{
      sample.post(0,1.005,0,.398,.041,ink,20,K.panel)
      sample.post(0,1.041,-.145,.036,.317,steel,8,K.bronze)
      sample.rod([0,1.371,-.145],[0,1.371,0],.044,rim,K.bronze)
      alloy(sample.at(0,1.371,-.033),s>0?5:7,s>0?steel:brass,true)
    })
    const display=g.at(s*5.561,0,-6.741)
    display.bevel(0,.523,0,5.292,2.538,.257,ink,K.panel,.067)
    face(display,0,.721,.132,4.987,2.142,0x557288)
    display.box(0,2.927,.191,4.976,.079,.178,pale,K.lamp)
    const colors=[0xffc15b,0xda545a,0x864754,0x485eb2,0x318a9a,0x78968c,0x94aebe,0xc6ddde,0xfff3df,0x394554]
    for(let j=0;j<10;j++){
      const a=display.at((j%5-2)*.919,1.263+Math.floor(j/5)*.951,.158)
      const c=colors[s>0?j:9-j]
      a.bevel(0,-.261,0,.841,.567,.153,c,K.car,.073)
      a.oval(0,.022,.081,.388,.241,.041,tint(c,1.056),K.car,12,6)
      face(a,0,-.375,.008,.447,.041,ivory)
    }
    plant(g,s*2.486,0,-5.563,.338,blue)
  }
  pendantBar(g.at(0,0,-4.831),3.101,v.h,2.449)
}
