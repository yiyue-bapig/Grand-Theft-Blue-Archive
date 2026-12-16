import {K,type Build} from './geometry'
import {compact} from './build-mode'
import {PI,TAU,cos,half,sin,tint} from './math'
import {spin,sweep} from './regions/harborForms'
import {jar,plant} from './regions/harborTools'
import {counter,type Interior} from './venue-decor'
import {blue,brass,cedar,face,glow,ink,ivory,numeral,pendantBar,rim,sides,walnut} from './venue-trim'

const red=0xb83b35,bean=0x744637,jade=0x447e67,metal=0xa6b9bc

export function edgeLabels(f:Build,y:number,w:number,row:number){
  // Three adjacent packs share a label clipped to the front rail.
  const count=Math.floor(w/.734)
  for(let i=0;i<count;i++){
    const a=f.at(w*((i+.5)/count-.5),y,.433)
    face(a,0,-.091,.001,.192,.084,ivory)
    face(a,-.066,-.085,.003,.041,.074,row%2?red:blue)
    numeral(a,.001,-.079,.003,2+(row*7+i*3)%8,.062,ink,K.enamel)
    face(a,.03,-.08,.003,.012,.012,ink)
    numeral(a,.059,-.08,.003,i%2?5:8,.048,ink,K.enamel)
  }
}

function cup(g:Build,c:number,stack=1){
  g.post(0,0,0,.048,.122,c,9,K.enamel,.064)
  for(let i=0;i<stack;i++){
    const y=.118+i*.014
    g.tube([0,y,0],[0,y+.014,0],.064,.069,ivory,9,K.enamel,false)
  }
  g.post(0,.112+stack*.014,0,.065,.003,stack>1?0xbab8a2:bean,9,K.panel)
}
function brewer(f:Build){
  const dark=0x233040
  f.bevel(0,0,0,.84,.756,.507,dark,K.panel,.066)
  f.bevel(0,.451,.252,.843,.281,.291,metal,K.enamel,.048)
  f.bevel(0,.038,.274,.731,.066,.281,metal,K.bronze,.025)
  f.box(0,.464,.403,.557,.207,.031,dark,K.lacquer)
  face(f,-.083,.497,.427,.317,.149,0x7bb2bc,K.lamp)
  for(const s of sides){
    const x=s*.201
    f.post(x,.743,0,.143,.304,s<0?0xc08f5c:bean,12,K.lacquer,.179)
    f.post(x,1.037,0,.188,.059,dark,12,K.panel)
    f.post(.161*s,.333,.302,.035,.146,dark,8,K.bronze)
    cup(f.at(.161*s,.104,.31),s<0?blue:red)
    f.tube([.159+s*.051,.57,.411],[.159+s*.051,.57,.441],.032,.034,s<0?red:jade,7,K.lamp)
    f.post(x,.851,0,.169,.017,brass,10,K.bronze)
    for(let i=0;i<5;i++)f.box(x+(i-2)*.057,.104,.294,.019,.003,.139,dark,K.panel)
  }
}

function buns(a:Build,pastel:boolean){
  const n=compact?7:10
  for(let j=0;j<4;j++){
    const p=a.at((j-1.5)*.201)
    const c=pastel?[0xf0ae99,0xf2d790,0x8bb88f,0xf3e1bc][j]:0xf5d29b
    p.oval(0,.074,0,.088,.072,.084,c,K.cloth,n,5)
    if(pastel){
      p.post(0,.134,0,.036,.014,red,7,K.lacquer)
      if(!compact)for(let i=0;i<6;i++){
        const t=TAU*i/6
        p.oval(.067*cos(t),.072,.067*sin(t),.029,.057,.027,c,K.cloth,6,3)
      }
    }else for(let i=0;i<4;i++){
      const f=p.at(0,0,0,i*half+j)
      f.beam([.057,.129,0],[.014,.153,0],.035,.027,0xffe9c2,K.cloth)
    }
  }
}
function heatedCase(f:Build){
  f.bevel(0,0,-.175,1.004,.782,.13,ink,K.panel,.027)
  f.bevel(0,.739,.017,1.022,.149,.521,red,K.enamel,.024)
  face(f,0,.775,.281,.898,.067,0xffc075,K.lamp)
  for(const s of sides)f.box(s*.463,0,.037,.061,.761,.463,ink,K.panel)
  for(let i=0;i<3;i++){
    const y=.044+.232*i
    f.box(0,y,.052,.928,.042,.401,ivory,K.enamel)
    buns(f.at(0,y+.041,.059),!!i)
    f.box(0,y+.032,.251,.915,.016,.013,brass,K.lamp)
  }
  f.box(0,.728,.271,1.071,.028,.023,metal,K.bronze)
}
function baskets(g:Build){
  for(let k=0;k<5;k++){
    const f=g.at(0,k*.084+.026,0,k%2?.017:0)
    if(k===4||k===0)f.box(0,0,0,.656,.035,.474,rim,K.panel)
    for(const s of sides){
      if(compact&&k!==4)f.box(0,.026,s*.223,.661,.146,.033,blue,K.panel)
      else for(let i=-5;i<=5;i++)f.box(i*.061,.026,s*.223,.041,.151,.033,blue,K.panel)
      f.box(0,.174,.223*s,.703,.046,.043,blue,K.lacquer)
      f.box(s*.325,.023,0,.039,.168,.474,blue,K.enamel)
      f.box(s*.321,.165,0,.056,.046,.476,ivory,K.panel)
      f.box(0,.217,.214*s,.696,.018,.024,ivory,K.enamel)
    }
  }
  g.collider(0,0,0,.697,.59,.493,'prop','wood').camera=false
}
function sachet(f:Build,c:number,id:number){
  // Pillow pack with a bulging front and two heat-sealed edges.
  const n=compact?4:7
  const bulge=(i:number,y:number)=>.038*sin(PI*i/n)*sin(PI*y/4)
  for(let i=0;i<n;i++)for(let j=0;j<4;j++){
    const x=.184*(i/n-.5),w=.184/n,y=j*.066
    f.quad([x,y,bulge(i,j)],[x+w,y,bulge(i+1,j)],[x+w,y+.066,bulge(i+1,j+1)],
      [x,y+.066,bulge(i,j+1)],tint(c,1+.07*sin(i*1.911)),K.silk)
  }
  for(const y of [0,.251])face(f,0,y,.006,.186,.013,ivory)
  f.oval(0,.133,.038,.052,.066,.011,ivory,K.enamel,7,4)
  f.oval(.008,.131,.047,.027,.033,.01,id%2?0xdb8738:jade,K.enamel,7,3)
  face(f,0,.226,.026,.112,.011,ivory)
}
export function groceries(r:Interior){
  const {g}=r
  pendantBar(g.at(0,0,-3.46),3.021,r.v.h,2.221)
  const reader=g.at(-.296,1.006,-3.421)
  reader.bevel(0,0,0,.513,.04,.445,ink,K.panel,.016)
  reader.flat(0,.041,0,.451,.385,0x275363,K.darkGlass)
  reader.flat(0,.044,0,.412,.016,0xff5334,K.lamp)
  const handheld=reader.at(-.422,0,.076,-.21)
  handheld.bevel(0,0,0,.183,.037,.231,ink,K.panel,.018)
  handheld.beam([0,.032,0],[0,.212,-.104],.086,.092,rim,K.panel)
  handheld.bevel(0,.182,-.054,.141,.093,.207,ink,K.enamel,.026)
  face(handheld,0,.216,.05,.108,.033,red,K.lamp)
  sweep(handheld,t=>[.161*sin(PI*t),.037+.03*t,-.094-.21*t+.042*sin(t*PI*2)],11,.009,ink,K.rubber,5)
  for(const s of sides){
    const gondola=g.at(s*3.041,0,2.493)
    gondola.bevel(0,.123,0,.838,1.964,.066,ink,K.panel,.021)
    for(let j=0;j<4;j++){
      const rail=gondola.at(0,.519+j*.361,.061)
      rail.box(0,.296,0,.822,.022,.072,metal,K.bronze)
      for(let i=-1;i<=1;i++){
        const a=rail.at(i*.246,0,.088)
        const id=i+1+j*3
        a.rod([0,.283,-.139],[0,.257,.004],.008,metal,K.bronze)
        if(!(s===-1&&id===5))sachet(a,[0xddab35,red,jade,0xbd617b,blue][(id+3+s)%5],id)
      }
    }
    face(gondola,0,.194,.035,.748,.238,s>0?blue:red)
    numeral(gondola,-.071,.221,.042,0,.18,ivory,K.enamel)
    numeral(gondola,.071,.221,.042,s>0?2:1,.18,ivory,K.enamel)
    gondola.box(0,0,.029,.866,.13,.175,rim,K.panel)
    gondola.collider(0,0,.047,.839,2.091,.216,'prop','metal').noClimb=true
    const f=g.at(s*6.28,0,1.18,-s*half)
    counter(f,1.821,s<0?red:blue,false)
    const top=f.at(.211,1.007,0)
    if(s<0)heatedCase(top)
    else brewer(top)
    for(const x of [-.548,-.71])cup(f.at(x,1.007,.04),ivory,6)
    const back=g.at(4.557*s,0,-5.363)
    back.box(0,2.635,.023,3.47,.211,.836,rim,K.panel)
    for(let j=0;j<3;j++){
      const a=back.at((j-1)*1.108,0,0)
      for(let k=-5;k<=5;k++)face(a,k*.071,2.661,.446,.044,.143,ink,K.rubber)
      if(j!==1)for(const y of [.881,1.397])a.box(.458,y,.48,.031,.039,.123,ink,K.panel)
      face(a,.411,2.29,.479,.198,.143,ink)
      numeral(a,.402,2.311,.484,3+j,.109,glow)
      a.box(-.517,.129,.448,.016,2.072,.014,0xcdf6ff,K.lamp)
      // Leave the products visible behind the edge of the cooler pane.
      if(!compact&&j!==1)for(const y of [1.462,1.557])a.quad([-.484,y,.429],[.357,y+.334,.429],
        [.357,y+.353,.429],[-.484,y+.019,.429],0xa9ccdc,K.enamel)
    }
    // Centre leaf travels in front of the fixed panes. The threshold
    // uses the player's position, so orbiting the camera cannot open it.
    for(const y of [.122,2.154])back.box(0,y,.516,3.338,.044,.206,metal,K.bronze)
    const leaf=back.at(0,0,.608)
    r.motion.move(leaf,'cooler',0,()=>{
      for(const t of sides){
        leaf.box(t*.511,.164,0,.037,1.994,.041,metal,K.bronze)
        leaf.box(.423,1.128+t*.278,.054,.027,.036,.117,ink,K.panel)
        const y=1.311+t*.042
        leaf.quad([-.48,y,.001],[.411,y+.383,.001],[.411,y+.426,.001],[-.48,y+.043,.001],0xbde3f4,K.enamel)
      }
      leaf.box(.423,.832,.112,.036,.596,.043,ink,K.panel)
      leaf.box(0,.484,.012,1.031,.071,.018,blue,K.enamel)
    })
    baskets(g.at(s*2.183,0,3.901,s*.159))
  }
  const queue=g.at(0,0,-1.324)
  for(const s of sides)for(let i=0;i<4;i++)
    queue.flat(.937*s,.003,.582*i,.086,.399,0x22979e,K.enamel)
  // A moving point-of-sale indicator, with the read head beneath it.
  const unit=g.at(.016,1.006,-3.68)
  unit.post(0,0,0,.038,.942,ink,8,K.panel)
  unit.bevel(0,.719,0,.873,.481,.154,ink,K.panel,.032)
  face(unit,0,.764,.08,.785,.387,0x1b3042)
  for(const s of sides)numeral(unit,.104*s,.828,.086,s>0?1:0,.253,ivory)
  r.motion.move(unit,'equalizer',1.27,()=>face(unit,-.304,.931,.095,.066,.037,glow,K.lamp))
}

function flour(g:Build,c:number){
  spin(g,[[.176,0],[.222,.061],[.229,.266],[.201,.391],[.086,.521],[.068,.566],
    [.126,.638],[.021,.625]],c,K.cloth,11)
  g.post(0,.523,0,.088,.034,cedar,11,K.wood)
  g.post(0,.126,0,.229,.028,red,11,K.cloth)
  g.oval(0,.271,.223,.099,.108,.009,red,K.cloth,8,4)
  g.beam([-.058,.218,.236],[.066,.301,.236],.009,.023,ivory,K.cloth)
}
function oven(f:Build){
  f.bevel(0,.097,0,1.561,1.909,.763,ink,K.panel,.059)
  f.box(0,0,0,1.408,.148,.674,ink,K.rubber)
  f.collider(0,0,0,1.573,2.022,.887,'prop','metal')
  for(let i=0;i<3;i++){
    const a=f.at(0,.172+i*.581,.386)
    a.bevel(0,0,0,1.472,.552,.066,metal,K.enamel,.023)
    face(a,-.154,.076,.038,1.087,.338,0x582e26,K.lacquer)
    for(let j=-2;j<=2;j++)a.oval(-.145+.18*j,.197,.047,.076,.051,.013,0xf1ac62,K.cloth)
    face(a,-.154,.321,.041,1.044,.019,0xffb068,K.lamp)
    for(const s of sides){
      a.box(-.148+s*.467,.449,.082,.036,.053,.127,ink,K.panel)
      a.tube([.558,.271+.119*s,.039],[.558,.271+.119*s,.103],.069,.065,ink,8,K.panel)
    }
    a.rod([-.639,.472,.134],[.347,.472,.134],.024,ink,K.panel)
  }
}
export function mixingBowl(f:Build){
  spin(f,[[.118,0],[.121,.018],[.155,.039],[.219,.104],[.253,.177],[.261,.227],
    [.251,.244],[.236,.241],[.225,.164],[.197,.119],[0,.072]],0xece5ce,K.enamel,22)
  f.tube([0,.176,0],[0,.193,0],.254,.258,red,22,K.enamel,false)
  f.tube([0,.198,0],[0,.203,0],.259,.26,brass,22,K.bronze,false)
  f.oval(0,.148,0,.227,.039,.227,0xfbe1a7,K.cloth,14,6)
  for(let j=0;j<5;j++){
    const a=TAU*j/5
    f.oval(.107*cos(a),.174,.104*sin(a),.065,.041,.067,0xffeab2,K.cloth,7,4)
  }
  f.tube([.117,.308,0],[.351,.553,0],.019,.033,cedar,9,K.wood)
  f.tube([.11,.302,0],[.148,.341,0],.027,.026,metal,8,K.bronze)
  for(let i=0;i<3;i++){
    const c=cos(PI*i/3),s=sin(PI*i/3)
    sweep(f,t=>{
      const w=.044*sin(t*TAU),d=.079*(1-cos(t*TAU))
      return [.115-d+c*w,.307-d-c*w,w*s]
    },12,.004,metal,K.bronze,4)
  }
}
export function pastryRoom(r:Interior){
  const {g,v}=r
  pendantBar(g.at(0,0,-1),3.071,v.h,3.967,true)
  for(const s of sides){
    // Fitted tray at the preparation bench. The different stages of
    // moulding use the same pastry profile as the finished counter trays.
    const b=g.at(2.751*s,1.006,-5.143)
    b.bevel(0,0,0,1.236,.033,.489,metal,K.bronze,.013)
    for(const t of sides){
      b.box(.594*t,.032,0,.028,.036,.476,metal,K.panel)
      b.box(0,.032,t*.221,1.176,.036,.023,metal,K.panel)
    }
    buns(b.at(0,.033,.016),s>0)
    const q=g.at(s*2.116,0,3.152)
    q.post(0,3.31,0,.014,v.h-3.31,walnut,8,K.wood)
    spin(q,[[.062,2.864],[.192,2.905],[.272,3.011],[.248,3.126],[.118,3.287],[.059,3.313]],glow,K.lamp,16)
    for(const y of [2.859,3.294])q.post(0,y,0,.109,.041,cedar,12,K.lacquer)
    for(let k=0;k<8;k++){
      const a=q.at(0,0,0,k*TAU/8)
      a.beam([0,2.877,.093],[0,3.021,.279],.009,.013,red,K.silk)
      a.beam([0,3.021,.279],[0,3.303,.075],.009,.013,red,K.silk)
    }
    q.post(0,2.637,0,.037,.227,red,8,K.silk,.011)
    q.post(0,2.813,0,.052,.03,brass,8,K.gold)
    const hood=g.at(s*2.751,0,-5.318)
    // Relief tile splashback, a lit extraction canopy, flue and underside
    // steel filters behind the hooks and baskets of the cooking line.
    for(let i=0;i<6;i++)for(let j=-7;j<=7;j++)
      face(hood,j*.326,1.033+.26*i,-.571,.315,.25,i===4?0xb66241:0xfff2d6,K.tile)
    hood.box(0,3.061,-.149,1.331,v.h-3.047,.721,metal,K.panel)
    hood.bevel(0,2.531,0,4.912,.234,1.056,cedar,K.lacquer,.04)
    hood.box(0,2.722,0,4.822,.332,.961,metal,K.bronze)
    hood.box(0,2.491,.374,4.606,.061,.14,glow,K.lamp)
    for(let k=-3;k<=3;k++)hood.box(0,2.493,k*.083-.141,4.537,.045,.037,rim,K.panel)
    for(let k=-2;k<=2;k++){
      hood.tube([k*.403,.71,.449],[k*.403,.71,.528],.057,.055,ink,10,K.panel)
      hood.box(k*.403,.72,.529,.012,.034,.008,brass,K.bronze)
    }
    const side=g.at(s*6.232,0,-.828,-s*half)
    if(s<0)oven(side)
    else{
      counter(side,2.231,cedar,false)
      heatedCase(side.at(.443,1.007,0))
      for(const t of sides)flour(side.at(-.551+t*.259,1.007,0),t<0?ivory:0xe9cfa6)
    }
    const rail=g.at(1.6*s,0,-1.47)
    rail.post(-.428,1.003,0,.014,.761,brass,7,K.bronze)
    rail.post(.428,1.003,0,.014,.761,brass,7,K.bronze)
    rail.rod([-.48,1.717,0],[.48,1.717,0],.016,brass,K.bronze)
    for(let j=0;j<4;j++){
      const a=rail.at((j-1.5)*.194,1.715,0,.09*sin(j))
      a.box(0,-.041,.012,.028,.064,.022,red,K.lacquer)
      r.motion.move(a,'fabric',j*1.7+s,()=>{
        a.box(0,-.285,0,.159,.286,.008,ivory,K.cloth)
        for(let k=0;k<4;k++)face(a,-.007,-.094-k*.037,.006,k===3?.077:.115,.009,bean,K.panel)
      })
    }
  }
}

function scale(f:Build){
  f.bevel(0,0,0,1.311,.074,.524,walnut,K.wood,.029)
  f.post(0,.074,0,.124,.079,brass,12,K.bronze,.068)
  f.post(0,.149,0,.027,.713,brass,8,K.bronze)
  f.beam([-.58,.754,0],[.58,.827,0],.052,.037,brass,K.bronze)
  for(const s of sides){
    const x=s*.491,y=.231+s*.031
    for(let j=0;j<3;j++){
      const t=TAU*j/3
      f.rod([x,.793+s*.031,0],[x+.161*cos(t),y+.074,.161*sin(t)],.006,brass,K.bronze,4)
    }
    spin(f.at(x,y,0),[[0,0],[.115,.019],[.169,.063],[.173,.079],[.144,.066],[.101,.04],[0,.03]],
      brass,K.bronze,14)
    if(s<0)for(let j=-1;j<=1;j++)f.post(x+j*.064,y+.039,0,.026,.064,ink,6,K.bronze)
  }
}
function drying(f:Build,h:number){
  for(const s of sides)f.post(1.61*s,2.453,0,.014,h-2.454,cedar,6,K.wood)
  f.rod([-1.822,2.488,0],[1.822,2.488,0],.034,cedar,K.wood)
  for(let i=-3;i<=3;i++){
    const a=f.at(i*.481,2.47,0,i*.368)
    a.post(0,-.222,0,.014,.212,brass,6,K.bronze)
    for(let j=0;j<(compact?4:7);j++){
      const p=a.at(0,-.21,0,j*2.399)
      const y=-.463-.067*cos(i*1.77+j)
      p.rod([0,0,0],[.172,y,0],.008,0x78653a,K.wood,4)
      const c=[0x65845c,0xab883c,0x74834e,0xb46442][(i+3+j)%4]
      p.quad([.073,y*.4,0],[.079,y*.846,.032],[.191,y-.107,0],[.182,y*.79,-.043],c,K.cloth)
      p.tri([.119,y*.62,0],[.195,y*.47,.028],[.249,y*.81,.037],tint(c,1.23),K.cloth)
    }
    a.post(0,-.246,0,.044,.04,red,6,K.cloth)
  }
}
function apothecary(f:Build){
  const width=3.114
  f.box(0,.082,0,width,1.139,.786,walnut,K.wood)
  f.bevel(0,1.134,0,width+.091,.119,.919,cedar,K.wood,.031)
  f.box(0,0,0,width-.143,.111,.712,walnut,K.wood)
  f.collider(0,0,0,width,1.263,.841,'prop','wood').noClimb=true
  for(let i=-3;i<=3;i++)for(let j=0;j<4;j++){
    const q=f.at(.427*i,.127+j*.248,.394)
    q.bevel(0,0,0,.398,.224,.047,(i+j)%2?cedar:0x884a2e,K.wood,.013)
    face(q,0,.111,.026,.156,.082,0xf6d6aa)
    face(q,.052,.124,.027,.022,.035,j%2?red:jade)
    for(let n=-1;n<=0;n++)face(q,-.013,.138+n*.019+.017,.027,.066,.007,walnut)
    q.tube([0,.064,.021],[0,.064,.047],.022,.031,brass,7,K.gold)
  }
}
export function herbRoom(r:Interior){
  const {g,v}=r
  for(const s of sides){
    const f=g.at(s*4.019,0,3.669,-s*.159)
    apothecary(f)
    drying(f.at(0,0,-.19),v.h)
    if(s<0)scale(f.at(-.569,1.254,0))
    else{
      const a=f.at(.727,1.254,-.041)
      spin(a,[[.179,0],[.174,.098],[.263,.233],[.277,.326],[.239,.326],[.212,.206],[0,.119]],0xb8b0a0,K.stone,14)
      a.tube([0,.169,0],[.318,.619,-.097],.058,.041,ink,8,K.stone)
      plant(f,.018,1.254,.027,.142,jade)
    }
    for(let i=0;i<3;i++)jar(f,-s*(.591+.318*i),1.254,.014,.145,[jade,ivory,0xd9ab74][i])
  }
  const a=g.at(0,0,-.711)
  // A clockwork zodiac around the flue. Silk-bound bamboo slips hang
  // from the outer ring. Fixed crosspieces attach it to the chimney.
  const spindle=a.at(0,4.684,0)
  spindle.post(0,-.081,0,.428,.162,walnut,20,K.lacquer)
  for(const s of sides){
    spindle.post(0,.085*s,0,.442,.021,brass,20,K.bronze)
    for(let j=0;j<2;j++){
      const ray=spindle.at(0,0,0,j*half+(s>0?0:PI))
      ray.beam([0,0,.412],[0,.223,1.381],.044,.041,0x97735a,K.bronze)
    }
  }
  const orbit=spindle.at(0,.226,0)
  r.motion.move(orbit,'spin',.186,()=>{
    sweep(orbit,t=>[1.376*cos(TAU*t),0,1.376*sin(TAU*t)],36,.04,brass,K.gold,6)
    for(let j=0;j<12;j++){
      const q=orbit.at(0,0,0,TAU*j/12).at(0,0,1.376),col=j%3===0?red:jade
      q.rod([0,0,0],[0,-.281,0],.01,brass,K.bronze)
      q.bevel(0,-.622,0,.199,.409,.061,col,K.lacquer,.013)
      for(const s of sides){
        q.box(0,-.417+.173*s,0,.204,.031,.071,brass,K.bronze)
        q.box(.061*s,-.482,0,.016,.133,.073,glow,K.lamp)
      }
      q.oval(0,-.703,0,.021,.085,.021,brass,K.gold,6,3)
    }
  })
  for(let j=0;j<12;j++){
    const b=a.at(0,0,0,j*TAU/12)
    b.flat(0,.002,1.434,.257,.035,brass,K.bronze)
    b.flat(0,.002,1.343,.268,.018,brass,K.bronze)
  }
}
