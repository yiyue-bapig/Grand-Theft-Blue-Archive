import {K,type Build} from './geometry'
import {cos,half,PI,sin,TAU,tint,type Pt} from './math'
import {rosette} from './ornament'
import {teaTray,table,shelf,plant,jar} from './regions/harborTools'
import {shopDisplay} from './regions/harborDisplay'
import {gourd,specimen} from './regions/harborAlchemy'
import {cloudVessel} from './regions/harborFurnace'
import {packet,kitchenRack} from './regions/marketArcade'
import {steamers} from './regions/marketFood'
import {dimensions} from './automobile-parts'
import {showroomCar} from './automobile-body'
import {Interior,blue,ink,ivory,glow,brass,cedar,walnut,rim,sides,landscape,counter} from './venue-decor'
import type {Venue} from './venue-plans'
import type {City} from './city'
import {bedroom,duvet,outfitter,showroom,teaSalons} from './venue-living'
import {face,numeral,readingLamp} from './venue-trim'
import {edgeLabels,groceries,herbRoom,mixingBowl,pastryRoom} from './venue-provisions'
import {depot} from './venue-depot'
import {careRoom} from './venue-care'
import {motorShow,workshop} from './venue-transport-art'
import {arcadeArt,photoArt,sportsHallArt} from './venue-recreation'

const jade=0x277c74,coral=0xce5754
function casework(g:Build,kind:number,w=3.25){
  g.box(0,0,-.157,w,.743,.681,walnut,K.wood)
  g.box(0,.099,-.103,w-.134,.483,.646,cedar,K.wood)
  g.box(0,2.31,-.19,w+.08,.144,.78,walnut,K.wood)
  g.collider(0,0,-.159,w,2.45,.71,'prop','wood')
  shopDisplay(g,kind,w,1)
}

function rack(f:Build,c:number){
  for(const s of sides){
    f.post(s*1.41,0,0,.041,2.116,brass,8,K.bronze)
    f.bevel(s*1.41,0,0,.109,.072,.777,ink,K.panel,.029)
  }
  f.rod([-1.49,2.05,0],[1.49,2.05,0],.033,brass,K.bronze)
  f.collider(0,0,0,2.936,2.1,.634,'prop','wood')
  for(let i=0;i<6;i++){
    const q=f.at((i-2.5)*.444,0,0,.944),col=[c,0x557fa4,ivory,0xd18478,jade,0x623d65][i]
    q.post(0,1.843,0,.014,.247,brass,6,K.gold)
    for(const s of sides){
      q.rod([0,1.927,0],[s*.271,1.791,0],.021,cedar,K.wood)
      q.tube([s*.195,1.762,0],[s*.304,1.42,0],.094,.114,col,10,K.cloth)
      q.tube([s*.306,1.422,0],[s*.318,1.387,0],.115,.115,ivory,10,K.cloth)
    }
    // Elliptical cross sections, overlapping lapels and fluted hems.
    const hem=i%2?.662:.954
    const rows=[[hem,.287],[hem+.047,.281],[1.336,.167],[1.411,.169],[1.745,.221],[1.807,.207],[1.852,.097]]
    for(let j=1;j<rows.length;j++){
      const pt=(k:number,t:number):Pt=>{
        const a=t*TAU/16,[y,r]=rows[k]
        return [r*sin(a),y,r*.527*cos(a)*(k<2&&t%2?.814:1)]
      }
      for(let t=0;t<16;t++){
        q.quad(pt(j-1,t),pt(j-1,t+1),pt(j,t+1),pt(j,t),j===1||j===3?brass:col,K.cloth)
      }
    }
    q.beam([-.108,1.826,.076],[.126,1.431,.091],.036,.021,ivory,K.cloth)
    q.beam([.113,1.83,.069],[-.003,1.647,.122],.036,.021,ivory,K.cloth)
  }
}

function clothes(r:Interior){
  const {g}=r
  outfitter(r)
  const f=r.desk(0,-3.481)
  packet(f.at(-.77,0,0,.145),coral)
  packet(f.at(-.77,.215,0,-.134),ivory,.92)
  for(const s of sides){
    rack(g.at(s*3.068,0,-.028,-s*half),s>0?0x274977:0x95273e)
    casework(g.at(s*4.438,0,-5.194),3)
    r.stop(s*2.37,0,s<0?'wear':'accessory',s<0?'挑选校服花色':'挑选随身配饰')
    const mirror=g.at(s*6.51,0,.391,-s*half)
    mirror.box(0,.053,0,1.561,2.681,.086,brass,K.bronze)
    mirror.box(0,.121,.057,1.437,2.541,.043,0xa6cadd,K.coloredGlass)
    mirror.collider(0,0,0,1.572,2.741,.139,'wall')
    r.seat(g.at(s*3.75,0,4.816,PI),2.441,s>0?blue:coral)
  }
}

function bottles(f:Build,w:number,refrigerator=false){
  f.box(0,.067,0,w,2.161,.273,0x435978,K.panel)
  f.collider(0,0,0,w,2.254,.815,'prop','metal')
  for(const s of sides)f.box(w*.49*s,0,0,.064,2.277,.865,ivory,K.panel)
  for(let i=0;i<5;i++){
    const y=.168+i*.489
    f.box(0,y,0,w,.081,.838,ivory,K.enamel)
    for(const s of sides){
      if(refrigerator&&s<0)continue
      const a=f.at(0,y+.082,0,s>0?0:PI)
      a.box(0,-.067,.423,w-.047,.057,.016,i===4?glow:blue,i===4?K.lamp:K.panel)
      if(i===4)continue
      edgeLabels(a,0,w,i)
      const n=Math.floor(w/.242)
      for(let j=0;j<n;j++){
        const p=a.at(w*((j+.5)/n-.5),0,.26)
        const tone=[0x6da151,0xcd4e33,0xe9b74b,0x47969a,0x5584af,0x927abb][(Math.floor(j/3)+i)%6]
        if(i%2===0){
          p.box(0,0,0,.194,.282,.211,tone,K.panel)
          p.box(0,.177,.106,.167,.064,.009,ivory,K.panel)
          p.box(0,.281,0,.19,.034,.033,ivory,K.panel)
        }else{
          p.post(0,0,0,.079,.227,tone,8,K.enamel)
          p.post(0,.226,0,.079,.057,tone,8,K.enamel,.041)
          p.post(0,.274,0,.044,.034,ivory,8,K.enamel)
          p.post(0,.109,0,.081,.078,glow,8,K.panel)
        }
      }
    }
  }
}

function mart(r:Interior){
  const {g}=r
  groceries(r)
  const f=r.desk(0,-3.463)
  packet(f.at(-1.04,0,.064),coral)
  for(const s of sides){
    bottles(g.at(s*3.041,0,.515,half),3.873)
    r.stop(s*2.17,.54)
    const cooler=g.at(s*4.557,0,-5.363)
    bottles(cooler,3.38,true)
    cooler.box(0,2.21,0,3.511,.404,.941,blue,K.panel)
    cooler.box(0,.093,-.307,3.496,2.124,.362,rim,K.panel)
    for(let j=0;j<3;j++){
      const x=(j-1)*1.108
      cooler.box(x+.532,.106,.426,.04,2.137,.072,rim,K.panel)
      if(j!==1)cooler.box(x+.458,.858,.538,.031,.556,.072,ink,K.panel)
      cooler.box(x,2.344,.476,.678,.115,.02,0x96edff,K.lamp)
    }
    r.stop(s*4.56,-4.104)
    plant(g,s*5.968,0,-1.648)
  }
}

function kitchen(r:Interior){
  const {g}=r
  pastryRoom(r)
  const f=g.at(0,0,-.992)
  counter(f,5.268,coral,false)
  r.stop(0,.2)
  for(const s of sides){
    steamers(r.props,f.at(s*1.864,1.006,0),s>0?3:2,.348,s>0)
    const back=g.at(s*2.751,0,-5.318)
    counter(back,5.051,cedar,false)
    kitchenRack(back.at(0,2.289,-.281),4.631,coral)
    for(const a of sides){
      const x=1.172*a
      back.post(x,1.008,0,.412,.06,ink,18,K.rubber)
      steamers(r.props,back.at(x,1.068,0),2,.394,a>0)
    }
    table(r.props,g,s*4.294,3.014,PI/2,true)
  }
  f.bevel(0,1.002,0,1.911,.047,.671,cedar,K.wood,.018)
  mixingBowl(f.at(.513,1.049,.021))
  f.tube([-.861,1.111,.081],[-.155,1.111,.081],.062,.062,0xe6b97f,12,K.wood)
  f.tube([-.992,1.111,.081],[-.024,1.111,.081],.027,.027,cedar,9,K.wood)
  for(let j=0;j<3;j++)f.oval(-.77+.243*j,1.086,-.154,.109,.052,.119,ivory,K.cloth)
}

function alchemy(r:Interior){
  const {g}=r
  herbRoom(r)
  cloudVessel(r.props,g.at(0,0,-.711))
  g.post(0,4.382,-.711,.346,1.52,jade,20,K.bronze)
  for(const y of [4.39,4.963,5.703])g.post(0,y,-.711,.38,.083,brass,20,K.gold)
  g.disc(0,2.832,-.711,1.149,.434,'roof','metal')
  r.stop(0,1.23)
  for(const s of sides){
    shelf(g.at(3.24*s,0,-5.58),5.39,2.869,s+314)
    const f=g.at(s*4.97,0,.091,-s*half)
    counter(f,4.202,jade,false)
    for(let i=-2;i<=2;i++){
      const a=f.at(.762*i,1.006,0)
      if(i===0)gourd(a,.961,0xe0ac5d)
      else specimen(a,i+2)
    }
    r.stop(4.107*s,.09,'main','查看丹方')
  }
}

function bed(g:Build,col:number){
  g.bevel(0,.04,0,2.69,.291,1.62,walnut,K.wood,.053)
  g.bevel(0,.331,0,2.641,.196,1.566,ivory,K.cloth,.089)
  g.bevel(.217,.437,0,2.114,.209,1.725,col,K.cloth,.086)
  g.bevel(-.628,.502,0,.39,.178,1.738,0xe8bc7f,K.cloth,.063)
  g.bevel(-1.316,.115,0,.132,.89,1.731,cedar,K.wood,.054)
  for(const s of sides){
    g.oval(-1.037,.585,.383*s,.25,.133,.371,ivory,K.cloth,16,9)
    g.bevel(.051,.068,.746*s,2.568,.255,.091,cedar,K.wood,.026)
    g.box(.072,.241,.792*s,2.473,.017,.016,brass,K.bronze)
    for(let j=0;j<2;j++)
      g.box(.047,.6462,(.671+j*.071)*s,1.943,j?.002:.003,j?.016:.024,0xe8b679,K.cloth)
    for(let j=0;j<8;j++){
      const x=-.623+.243*j
      g.beam([x,.391,.814*s],[x+.066,.462,.845*s],.011,.013,0xffce95,K.cloth)
      g.post(x,.317,.814*s,.017,.093,brass,6,K.cloth,.006)
    }
    g.bevel(-1.316,.918,s*.723,.167,.109,.177,brass,K.bronze,.026)
  }
  // Quilt stitching and a woven footer, all inside the collision outline.
  duvet(g,col)
  g.bevel(.922,.626,0,.387,.049,1.707,0xe0a675,K.cloth,.024)
  g.flat(.922,.676,0,.288,1.621,0x8e4545,K.cloth)
  for(let j=-3;j<=3;j++){
    const a=g.at(.922,.678,.212*j,PI*.25)
    a.flat(0,0,0,.126,.126,brass,K.cloth)
    a.flat(0,.002,0,.067,.067,ivory,K.cloth)
  }
  g.collider(0,0,0,2.681,.647,1.701,'prop','wood').camera=false
}

function furniture(r:Interior){
  const {g}=r
  showroom(r)
  for(const s of sides){
    casework(g.at(s*4.337,0,-6.241),4,3.634)
    r.seat(g.at(s*5.714,0,-1.879,-s*half),2.894,s<0?0x3c8888:coral)
    r.stop(s*4.21,-3.528,'sofa','选购沙发')
    plant(g,s*6.886,0,.132,.472,jade)
  }
  const f=r.desk(0,-4.418)
  jar(f,-.818,0,.05,.199,jade)
  table(r.props,g,-4.344,3.068,half,true)
  r.stop(-4.344,1.684,'table','选购茶几')
  r.seat(g.at(4.611,0,3.132,PI),2.687,0xa45265)
  r.stop(3.038,2.167,'sofa','选购沙发')
}

function home(r:Interior){
  const {g}=r
  bedroom(r)
  const f=g.at(-4.137,0,4.316,PI)
  counter(f,3.172,walnut,false)
  teaTray(f,0,1.006,0,.132)
  for(let i=0;i<3;i++)f.at(-.871,1.006+.068*i,.036,i*.181).box(0,0,0,.491,.067,.337,i===1?ivory:jade,K.cloth)
  readingLamp(f.at(.949,1.006,0),r.v.accent)
  r.stop(-4.142,3.014)
  bed(g.at(4.05,0,3.917),r.v.accent)
  r.stop(4.05,2.571,'rest','休息到清晨')
}

function photo(r:Interior){
  const {g}=r
  photoArt(r)
  r.desk(-4.873,2.577,half,2.842)
  r.seat(g.at(5.414,0,2.677,-half),2.69,0x8196bc)
  const set=g.at(0,0,-4.942)
  landscape(set.at(0,.035,.012),6.572,3.418,true)
  set.box(0,.027,-.026,6.758,3.521,.059,ink,K.panel)
  set.collider(0,0,0,6.748,3.527,.104,'wall')
  set.rod([-3.68,3.531,0],[3.68,3.531,0],.063,brass,K.bronze,12)
  set.flat(0,.008,1.637,5.761,3.203,0xffdebd,K.cloth)
  const tripod=(a:Build,h:number)=>{
    for(let i=0;i<3;i++)a.at(0,0,0,i*TAU/3).rod([0,.889,0],[0,.016,.448],.027,rim,K.car)
    a.post(0,.839,0,.036,h-.83,ink,10,K.panel)
    a.post(0,.897,0,.064,.097,brass,8,K.gold)
    a.disc(0,0,0,.292,h+.147,'prop','metal').camera=false
  }
  for(const s of sides){
    set.post(s*3.432,0,0,.052,3.53,rim,8,K.car)
    set.disc(s*3.432,0,0,.074,3.552)
    const a=g.at(s*3.175,0,-1.837,-s*half-.298*s)
    tripod(a,2.134)
    a.tube([0,2.151,-.511],[0,2.151,.165],.139,.64,ink,8,K.panel)
    a.tube([0,2.151,.167],[0,2.151,.191],.597,.587,glow,8,K.lamp)
  }
  const cam=g.at(0,0,1.874,PI)
  tripod(cam,1.263)
  cam.bevel(0,1.23,0,.551,.375,.233,ink,K.panel,.034)
  cam.box(0,1.603,0,.234,.135,.177,ink,K.rubber)
  cam.box(0,1.623,.094,.184,.095,.019,glow,K.lamp)
  cam.tube([0,1.417,.081],[0,1.417,.397],.139,.166,rim,16,K.panel)
  cam.tube([0,1.417,.398],[0,1.417,.409],.141,.139,0x214c65,16,K.glass)
  r.stop(0,2.663,'portrait','拍摄棚内人像')
  r.stop(0,-2.4,'portrait','拍摄棚内人像')
}

function puzzle(a:Build,chess:boolean){
  const hue=chess?0xf7c576:jade
  a.bevel(0,0,0,.936,.031,.921,hue,chess?K.wood:K.cloth,.011)
  if(chess){
    for(let i=-4;i<=4;i++){
      a.flat(.097*i,.032,0,.007,.779,walnut)
      a.flat(0,.033,.097*i,.779,.007,walnut)
    }
    for(const [i,j,n]of [[0,0,0],[1,0,1],[1,1,0],[-1,-1,1],[2,2,0],[0,1,1],[2,1,0],[3,3,1]])
      a.oval(i*.097,.058,j*.097,.046,.026,.046,n?ivory:ink,K.enamel)
  }else{
    for(let i=0;i<24;i++){
      const x=(i%6-2.5)*.142,z=(Math.floor(i/6)-1.5)*.191
      a.bevel(x,.031,z,.121,.064,.165,ivory,K.enamel,.013)
      a.post(x,.094,z,.031,.005,[jade,coral,ink][i%3],6,K.enamel)
    }
  }
}
function teaHouse(r:Interior){
  const {g}=r
  teaSalons(r)
  for(const s of sides){
    const x=3.593*s
    shelf(g.at(x,0,-6.432),4.468,2.79,s+723)
    table(r.props,g,x,-1.694,0,false,0,0xcb7d4d,a=>puzzle(a,s>0))
    for(const t of sides)r.seat(g.at(x+t*1.748,0,-1.694,-t*half),1.029,jade,t*.974)
    r.stop(x,-.579,s>0?'right':'left',s>0?'茶席连珠':'青瓷连对')
    table(r.props,g,x,3.705,half,true)
  }
  const f=r.desk(0,-4.542)
  teaTray(f,-.703,0,.043)
}

function machine(f:Build,r:Interior,left:boolean,c:number,phase:number){
  f.box(0,.06,0,1.282,.911,.913,ink,K.panel)
  f.bevel(0,.185,.449,1.13,.561,.113,c,K.lacquer,.041)
  f.bevel(0,.861,.286,1.371,.192,.924,c,K.panel,.065)
  f.bevel(0,.969,-.249,1.393,1.453,.647,ink,K.panel,.062)
  f.box(0,1.179,.082,1.151,.934,.046,0x142c4a,K.darkGlass)
  f.bevel(0,2.187,-.046,1.452,.302,.501,c,K.enamel,.04)
  f.box(0,2.225,.211,1.274,.162,.036,tint(c,1.37),K.lamp)
  f.bevel(0,.281,.512,.404,.312,.064,ink,K.panel,.022)
  f.box(0,.337,.552,.309,.063,.044,brass,K.gold)
  for(let i=-1;i<=1;i++)face(f,i*.105,.466,.549,.041,.064,i===0?glow:rim,K.lamp)
  for(let j=-2;j<=2;j++)face(f,j*.201,2.265,.232,.092,.078,j%2?ivory:brass,K.enamel)
  for(const s of sides){
    f.box(s*.642,1.06,.108,.029,1.088,.021,s>0?0xff9585:0x6dd9ff,K.lamp)
    f.post(.344*s,1.049,.394,.024,.146,ink,8,K.panel)
    f.oval(.344*s,1.207,.394,.079,.079,.079,s<0?coral:brass,K.enamel)
    for(const j of sides)f.post(s*(.182+.051*j),1.053,.508,.043,.039,j<0?0x89fffd:0xffab78,8,K.lamp)
  }
  if(left){
    for(const s of sides){
      f.beam([s*.428,1.37,.126],[s*.064,1.243,.126],.039,.047,0xff8198,K.lamp)
      for(let j=0;j<2;j++)rosette(f.at(s*(.17+j*.212),1.617+j*.277,.123),brass,.112)
    }
  }else{
    for(let i=0;i<18;i++)f.box((i%6-2.5)*.173,1.627+Math.floor(i/6)*.147,.122,.152,.103,.023,[coral,brass,0x62ebe6][i%3],K.lamp)
    r.motion.move(f,'bat',phase,()=>f.box(0,1.259,.122,.384,.046,.026,0x72ffdb,K.lamp))
  }
  r.motion.move(f,left?'pin':'ball',phase,()=>f.oval(0,1.491,.171,.05,.05,.026,ivory,K.lamp))
  f.collider(0,0,.004,1.381,2.474,1.209,'prop','metal')
}
function arcade(r:Interior){
  const {g}=r
  arcadeArt(r)
  for(const s of sides){
    for(let j=-1;j<=1;j++){
      const x=s*3.228+j*1.6
      machine(g.at(x,0,-3.684),r,s<0,s<0?0xba436a:0x287dad,x*1.39)
      r.stop(x,-2.49,s<0?'left':'right',s<0?'流星弹珠台':'云海击砖')
    }
    r.seat(g.at(6.68*s,0,2.329,-s*half),3.319,s>0?blue:coral)
    g.flat(s*3.228,.008,-2.27,4.646,2.861,s<0?0x783867:0x334674,K.cloth)
  }
}

function gym(r:Interior){
  const {g}=r
  sportsHallArt(r)
  r.desk(4.127,11.427,PI)
  for(const s of sides){
    for(let j=-1;j<=1;j++){
      r.seat(g.at(s*17.287,0,j*4.37,-half*s),3.696,j?0x2783b4:0xe19a3c)
    }
    const lockers=g.at(11.752*s,0,12.323,PI)
    for(let j=0;j<9;j++){
      const f=lockers.at(.704*(j-4))
      f.box(0,.016,0,.704,2.168,.911,ink,K.panel)
      for(let k=0;k<2;k++){
        const y=.074+k*1.041
        f.bevel(0,y,.478,.663,.986,.063,(j+k)%3?ivory:blue,K.enamel,.031)
        f.box(.228,y+.451,.517,.046,.137,.033,ink,K.panel)
        face(f,-.142,y+.604,.515,.244,.142,ink,K.panel)
        numeral(f,-.189,y+.622,.519,1+2*(s>0?1:0)+k,.101,ivory,K.enamel)
        numeral(f,-.094,y+.622,.519,j+1,.101,ivory,K.enamel)
        for(let a=0;a<3;a++)f.box(0,y+.793+a*.048,.513,.373,.018,.012,rim,K.panel)
      }
    }
    lockers.collider(0,0,0,6.359,2.171,.979,'prop','metal')
  }
}

function display(g:Build,mini:boolean,tone:number,lift=0){
  const car=dimensions(mini?'mini':'sedan',tone)
  showroomCar(g.at(0,lift,0),car)
  g.collider(0,0,0,car.W*2+.05,lift+car.height,car.L*2,'prop','metal').noClimb=true
}
function auto(r:Interior){
  const {g,v}=r,work=v.id==='workshop'
  if(work)workshop(r)
  else motorShow(r)
  r.desk(0,-4.827)
  for(const s of sides){
    const x=(work?4.317:5.389)*s
    const f=g.at(x,0,.032,work?0:-s*.631)
    display(f,s<0,s<0?0xf8bb4f:blue,work?.62:.104)
    if(work){
      for(const t of sides){
        const a=f.at(t*1.431,0,0)
        a.block(0,0,0,.238,3.148,.402,blue,K.panel,'prop','metal')
        a.box(0,.876,0,.246,.222,.411,brass,K.panel)
        a.box(-t*.671,.467,0,.377,.151,4.605,rim,K.panel)
        a.box(-t*.407,.294,0,.787,.193,.337,brass,K.panel)
        a.box(0,.039,0,.47,.127,.757,ink,K.rubber)
      }
      f.box(0,3.107,0,3.133,.209,.412,blue,K.panel)
      f.box(0,3.084,.218,2.475,.111,.025,glow,K.lamp)
      for(let j=0;j<4;j++){
        const a=g.at(s*5.329,j*.22,-5.063)
        a.post(0,0,0,.404,.217,ink,16,K.rubber)
        a.post(0,.209,0,.293,.009,rim,16,K.panel)
        a.post(0,.217,0,.182,.004,ink,16,K.panel)
        for(const y of [.059,.162])a.post(0,y,0,.411,.014,0x293241,16,K.rubber)
      }
      g.disc(s*5.329,0,-5.063,.409,.939,'prop','metal')
    }else{
      f.post(0,.003,0,2.696,.078,ink,40,K.panel)
      f.post(0,.081,0,2.683,.022,ivory,40,K.enamel)
      f.disc(0,0,0,2.693,.103,'ground','tile')
      r.seat(g.at(s*5.701,0,5.647,PI),3.14,blue)
    }
    r.stop(x,3.146)
    r.stop(x-s*2.167,0)
  }
}

const makers:Record<string,(r:Interior)=>void>={
  clinic:careRoom,station:careRoom,impound:careRoom,
  gym,home,photo,arcade,tea:teaHouse,clothes,mart,alchemy,kitchen,furniture,
  garage:depot,workshop:auto,dealer:auto
}
export function buildInterior(city:City,v:Venue){
  const room=new Interior(city,v)
  makers[v.id](room)
  return room.finish()
}
