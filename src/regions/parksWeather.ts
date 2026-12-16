import type { City } from '../city'
import { Build, K, along } from '../geometry'
import { ladder, sides } from '../craft'
import { sweep } from './harborForms'
import { gaugeBack, serviceBay } from './westTeaPaths'
import { PI, TAU, half, sin, cos, corners, ring, type XZ, type Pt } from '../math'

export const stationX=-175,stationZ=-121
const ivory=0xe1e4de,alloy=0x839295,graphite=0x303b40,black=0x1d272e
const ochre=0xf8b72e,mist=0x8dc4c5,white=0xf5f2e4
const level=5.93

// A segmented nacelle in the XY plane, with a deep inner lining. The short
// gaps between the ceramic fairings reveal the continuous structural shroud.
function casing(g:Build,inside:number,outside:number,back:number,front:number,color:number,
                start=0,end=TAU,count=48){
  const p=(a:number,r:number,z:number):Pt=>[sin(a)*r,cos(a)*r,z]
  for(let i=0;i<count;i++){
    const a=start+(end-start)*i/count,b=a+(end-start)/count
    for(const z of [back,front])g.quad(p(a,inside,z),p(a,outside,z),p(b,outside,z),p(b,inside,z),color,K.panel)
    for(const r of [inside,outside])g.quad(p(a,r,back),p(a,r,front),p(b,r,front),p(b,r,back),color,K.panel)
  }
  if(end-start<TAU-.01)for(const a of [start,end])
    g.quad(p(a,inside,back),p(a,inside,front),p(a,outside,front),p(a,outside,back),color,K.panel)
}

// Split panels are bolted into the annular housing. They sit around the
// outer bearing and stay stationary while the five airfoils turn together.
function housing(g:Build){
  const d=g.detail(1),f=g.detail(2)
  for(const s of sides){
    const face=d.at(0,0,0,s<0?PI:0)
    casing(face,2.87,2.914,.445,.475,alloy,0,TAU,56)
    for(let k=0;k<12;k++){
      const a=k*PI/6
      for(const j of [-1,1]){
        const h=a+.214*j,x=3.237*sin(h),y=3.237*cos(h)
        face.tube([x,y,.507],[x,y,.555],.048,.037,black,6,K.panel)
        face.detail(2).tube([x,y,.551],[x,y,.563],.033,.031,alloy,6,K.car)
      }
      if(k%3!==0)for(let j=-1;j<=1;j++){
        const h=a+j*.028
        casing(face,3.173,3.268,.511,.522,graphite,h-.006,h+.006,1)
      }
    }
  }
  casing(d,.331,.421,.551,.632,black,0,TAU,24)
  casing(f,.276,.293,.598,.646,alloy,0,TAU,24)
  for(let i=0;i<8;i++){
    const a=i*PI/4,x=.369*sin(a),y=.369*cos(a)
    d.tube([x,y,.631],[x,y,.658],.027,.024,alloy,6,K.panel)
  }
  for(const side of sides){
    const shade=side<0?graphite:alloy
    sweep(d,t=>[side*(.629+1.958*t-.203*sin(t*PI)), -4.359+2.277*t, .151+.241*sin(PI*t)],
      12,.054,shade,K.rubber,6)
    for(const t of [.16,.43,.71]){
      const x=side*(.629+1.958*t-.203*sin(t*PI)),y=-4.359+2.277*t,z=.151+.241*sin(PI*t)
      d.tube([x-.049*side,y-.052,z],[x+.049*side,y+.052,z],.071,.071,ochre,6,K.panel)
    }
  }
}

function windsock(g:Build){
  const post=g.at(0,3.822,0)
  g.post(0,2.218,0,.05,1.935,graphite,8,K.panel,.041)
  g.post(0,3.944,0,.073,.179,ivory,8,K.panel)
  post.rod([0,.181,0],[-.189,.222,0],.051,graphite,K.panel)
  const point=(i:number,t:number):Pt=>{
    const a=i*TAU/10,r=.227-.14*t
    return [-.477-1.871*t,.173-.477*t*t+r*cos(a),r*sin(a)+.159*sin(3.07*t)]
  }
  for(let i=0;i<10;i++){
    if(i%2===0)post.rod([-.186,.22,0],point(i,0),.009,alloy,K.panel,4)
    post.rod(point(i,0),point(i+1,0),.012,black,K.panel,5)
    for(let j=0;j<7;j++){
      const a=j/7,b=(j+1)/7
      post.quad(point(i,a),point(i+1,a),point(i+1,b),point(i,b),j%2===0?0xe77424:white,K.flag,
        [[i/10,1-a],[(i+1)/10,1-a],[(i+1)/10,1-b],[i/10,1-b]])
    }
  }
}

function gauges(g:Build){
  const d=g.detail(1),f=d.detail(2)
  const panel=d.at(.446,.992,.409)
  panel.bevel(0,-.068,0,.53,.64,.063,graphite,K.panel,.026)
  for(let i=0;i<12;i++){
    panel.box(-.195+.035*i,.257,.04,.027,.126+.081*sin(.761*i+1.02),.012,i>9?ochre:mist,K.lamp)
  }
  panel.box(0,.232,.034,.446,.011,.01,white)
  for(const s of sides){
    const dial=panel.at(s*.112,.083,.041)
    dial.tube([0,0,0],[0,0,.037],.091,.091,black,12,K.panel)
    dial.tube([0,0,.036],[0,0,.041],.076,.075,white,12,K.panel)
    f.at(.446+s*.112,1.075,.491).rod([0,0,.005],[.037*s,.052,.005],.006,0xac4925,K.panel,4)
    for(let j=0;j<7;j++){
      const a=(j-3)*.654
      dial.detail(2).rod([.051*sin(a),.051*cos(a),.043],[.065*sin(a),.065*cos(a),.043],.0032,black,K.panel,4)
    }
    for(let i=0;i<4;i++)d.box(s*.772,.319+i*.319,.419,.112,.059,.038,graphite,K.panel)
  }
  for(let j=0;j<2;j++){
    const u=j*.139-.129
    sweep(d,t=>[u-.167*sin(t*PI),.726-.545*sin(t*2.803),.424-.806*t],15,.021,j?ochre:black,K.rubber,5)
  }
}

function turbine(city:City,g:Build){
  housing(g)
  casing(g,2.825,3.216,-.41,.41,black)
  casing(g,3.13,3.23,-.106,.106,alloy)
  for(const side of sides){
    const f=g.at(0,0,0,side>0?0:PI)
    casing(f,2.807,2.852,.27,.449,ochre)
    casing(f,2.902,3.036,.385,.46,graphite)
    for(let j=0;j<12;j++){
      const a=(j-.5)*PI/6,b=(j+.5)*PI/6
      const c=j===0||j===6?ochre:j===3||j===9?alloy:ivory
      casing(f,3.055,3.369,.061,.513,c,a+.009,b-.009,5)
      if(j===0||j===6)for(let n=-1;n<2;n++)casing(f,3.071,3.33,.511,.516,graphite,j*PI/6+n*.093-.026,j*PI/6+n*.093+.027,1)
      else if(j%3===0)casing(f,3.27,3.395,-.079,.536,graphite,a+.06,b-.06,4)
      else for(const ang of [a+.044,b-.044]){
        const x=sin(ang)*3.215,y=cos(ang)*3.215
        f.detail(1).tube([x,y,.504],[x,y,.553],.056,.047,graphite,6,K.panel)
      }
    }
  }
  // Rear stator holds the motor between the two bearings.
  for(let j=0;j<3;j++){
    const a=TAU*j/3
    g.beam([0,0,-.331],[2.96*sin(a),2.96*cos(a),-.331],.14,.141,alloy)
  }
  g.tube([0,0,-.57],[0,0,.32],.407,.543,graphite,16)
  g.tube([0,0,.31],[0,0,.61],.525,.31,ivory,16)
  g.tube([0,0,.608],[0,0,.692],.253,.18,ochre,16,K.lamp)
  g.tube([0,0,-.561],[0,0,-.624],.342,.279,ochre,16)
  const rotor=city.moving(g,local=>{
    for(let j=0;j<5;j++){
      const a=j*TAU/5
      const point=(v:number,side:number,face:number):Pt=>{
        const angle=a-.296*v*v+side*(.43*(1-v)**2+.048)
        const r=.365+2.366*v
        const camber=(1-side*side)*(.091-.067*v)
        return [sin(angle)*r,cos(angle)*r,.098+side*(.154-.121*v)+camber+face*(.029-.02*v)]
      }
      for(let i=0;i<12;i++){
        const u=i/12,v=(i+1)/12
        const color=i>=11?ochre:i===10?black:i<2?graphite:ivory
        for(const s of sides){
          local.quad(point(u,-1,s),point(u,0,s),point(v,0,s),point(v,-1,s),color,K.panel)
          local.quad(point(u,0,s),point(u,1,s),point(v,1,s),point(v,0,s),color,K.panel)
          local.quad(point(u,s,-1),point(u,s,1),point(v,s,1),point(v,s,-1),alloy,K.panel)
        }
      }
      for(const t of [0,1])for(const s of sides)
        local.quad(point(t,0,-1),point(t,s,-1),point(t,s,1),point(t,0,1),ochre,K.panel)
    }
  })
  const blades=rotor.children[0]
  // The integrated wind phase is shared with the canopy and windsock.
  // A weather transition changes speed without jumping to a new angle.
  blades.onBeforeRender=()=>{
    const time=city.studio.u.breeze.value
    blades.rotation.z=time*.773+.342*sin(.62*time)
    blades.updateMatrixWorld(true)
  }
  const top=g.at(0,3.28,0)
  top.post(0,0,0,.195,.361,graphite,8)
  top.post(0,.351,0,.128,.26,0xff7933,8,K.lamp)
  top.post(0,.607,0,.146,.049,black,8)
}

function guard(g:Build,poly:XZ[],skip:number,top:boolean){
  along(poly,(a,b,i)=>{
    const [f,l]=g.span(a,b)
    const x=-l*.5
    f.box(x,0,0,.134,1.124,.131,graphite)
    f.box(x,.981,0,.154,.181,.154,ochre)
    f.box(x,0,0,.252,.148,.247,black)
    if(i===skip)return
    f.box(0,1.064,0,l,.097,.113,top?ochre:alloy)
    f.box(0,.51,0,l,.056,.055,alloy)
    f.box(0,.094,0,l,.165,.091,graphite)
    f.collider(0,0,0,l,1.17,.133,'rail','metal').camera=false
    const n=Math.ceil(l/2.59)
    for(let j=1;j<n;j++){
      f.box(x+j*l/n,0,0,.102,1.07,.099,graphite)
      f.box(x+j*l/n,.89,0,.104,.127,.105,ochre)
    }
  })
}

// Industrial enclosure with louvres, rubber seals, conduit and pilot lights.
function cabinet(g:Build){
  gauges(g)
  serviceBay(g)
  const d=g.detail(1)
  g.block(0,0,0,1.88,1.62,.756,graphite,K.panel,'prop','metal')
  g.box(0,1.61,0,1.99,.109,.82,ivory)
  for(const s of sides){
    const x=.461*s
    g.box(x,.16,.384,.882,1.408,.074,ivory)
    d.box(x+.3*s,.65,.438,.052,.273,.054,graphite)
    for(let i=0;i<5;i++)d.box(x,.292+i*.049,.427,.6,.026,.044,graphite)
    for(const u of sides)for(const v of sides)
      d.box(x+.355*u,.84+v*.59,.435,.035,.035,.018,graphite)
  }
  g.box(-.461,1.011,.434,.542,.381,.076,black)
  g.box(-.461,1.065,.475,.435,.244,.031,mist,K.lamp)
  d.box(.43,.773,.439,.434,.088,.039,ochre)
  for(let j=0;j<3;j++)d.oval(.32+j*.125,.773,.466,.027,.029,.026,j===2?0x68e6bc:graphite,K.lamp,6,3)
  for(const x of [-.42,.42])d.rod([x,.5,-.37],[x,.28,-.67],.054,graphite,K.panel)
}

function mast(city:City,g:Build){
  const f=g.at(0,0,-.65),d=f.detail(1)
  f.post(0,0,0,1.243,.28,graphite,12,K.panel)
  f.post(0,.259,0,1.07,.163,ochre,12)
  f.post(0,.416,0,.944,5.22,graphite,12,K.panel,.687)
  f.disc(0,0,0,1.135,5.639,'wall','metal')
  for(let i=0;i<8;i++){
    const v=f.at(0,0,0,i*PI/4)
    v.beam([0,.436,.982],[0,5.49,.71],.513,.167,i%4===0?alloy:ivory,K.panel)
    v.detail(1).post(0,.241,1.143,.063,.128,black,6)
    v.beam([0,3.84,.814],[0,5.544,2.781],.227,.238,graphite)
    v.box(0,5.342,1.83,.262,.2,2.71,alloy)
  }
  for(const y of [1.04,3.42,4.19])f.post(0,y,0,1.114-y*.047,.104,black,16)
  const balcony=ring(0,0,3.26,8,PI/8)
  f.slab(balcony,level-.431,level,alloy,K.panel,'metal','platform',graphite)
  f.slab(ring(0,0,3.288,8,PI/8),level-.21,level-.07,ivory)
  f.plate(ring(0,0,3.117,8,PI/8),level+.007,ochre)
  f.plate(ring(0,0,2.97,8,PI/8),level+.013,0x59676c,K.tileDark)
  guard(f.at(0,level,0),balcony,1,true)
  const lip=3.26*cos(PI/8)
  ladder(city,f,0,level,lip,0,level,false)
  for(const s of sides){
    f.post(s*.399,0,lip+.206,.057,level+.55,ochre,8)
    for(const y of [.48,1.91,3.34,4.77])d.rod([.399*s,y,lip+.187],[.79*s,y,.61],.039,alloy)
  }
  const upper=f.at(0,level,0,-1.393)
  upper.post(0,0,0,.753,.354,black,12)
  upper.disc(0,0,0,.803,4.34,'wall','metal')
  upper.post(0,.32,0,.538,3.86,alloy,12,K.panel,.413)
  upper.post(0,.68,0,.624,.146,ochre,12)
  for(const s of sides){
    upper.beam([s*.496,.203,0],[s*.677,2.93,0],.724,.336,ivory,K.panel)
    upper.beam([s*.652,2.801,0],[s*2.742,5.89,0],.778,.376,graphite,K.panel)
    upper.beam([s*.766,2.77,0],[s*2.903,5.87,0],.813,.208,ivory,K.panel)
    upper.beam([s*1.23,3.45,.409],[s*1.835,4.35,.409],.053,.164,ochre)
    upper.beam([s*1.39,3.715,-.409],[s*1.953,4.54,-.409],.053,.164,ochre)
  }
  upper.post(0,3.56,0,.607,.564,graphite,12)
  upper.post(0,3.84,0,.618,.17,ochre,12)
  turbine(city,upper.at(0,7.336,0))
}

function windGauge(city:City,f:Build){
  f.post(0,2.23,0,.073,1.984,alloy,8,K.panel,.051)
  f.post(0,3.938,0,.139,.079,ochre,9)
  const rotor=city.moving(f.at(0,4.17,0),local=>{
    local.post(0,-.11,0,.121,.27,graphite,10)
    local.post(0,.153,0,.12,.119,white,10,K.panel,.045)
    for(let i=0;i<3;i++){
      const q=local.at(0,0,0,TAU*i/3)
      q.rod([0,0,0],[.681,0,0],.026,alloy,K.panel,6)
      q.tube([.713,0,-.125],[.713,0,.016],.064,.17,ochre,10,K.panel)
      q.tube([.713,0,.01],[.713,0,.08],.171,.186,ivory,10,K.panel)
      q.tube([.713,0,.08],[.713,0,.088],.156,.156,graphite,10,K.panel)
    }
  })
  const cups=rotor.children[0]
  cups.onBeforeRender=()=>{
    const t=city.studio.u.breeze.value
    cups.rotation.y=t*2.018+.88*sin(t*.62)
    cups.updateMatrixWorld(true)
  }
}

export function station(city:City,terrain:number){
  const g=city.g.at(stationX,terrain,stationZ,PI/4)
  const floor=.83,deck=g.at(0,floor,0)
  const foot=corners(9.81,8.62,1.71)
  g.slab(foot,-terrain,floor,0x7f8b8d,K.tileDark,'metal','platform',0x808582,K.stone)
  along(foot,(a,b,i)=>{
    if(i>=2&&i<=6)return
    const [f,l]=g.span(a,b)
    f.box(0,-.12,0,l,.26,.13,alloy)
    f.box(0,-1.73,0,l,.11,.11,0x585f62)
    for(const s of sides){
      const x=s*(l*.5-.145)
      f.box(x,-6.56,0,.225,6.961,.294,0x707c80,K.stone)
      for(const y of [-.48,-2.61,-4.72])f.box(x,y,-.174,.225,.248,.085,graphite)
    }
  })
  g.slab(corners(9.94,8.72,1.78),.416,.744,graphite)
  g.slab(corners(9.89,8.66,1.74),.681,.796,ivory)
  deck.plate(corners(9.43,8.24,1.69),.008,ochre)
  deck.plate(corners(9.25,8.03,1.63),.015,0x566268,K.tileDark)
  const outline=corners(9.64,8.46,1.71)
  outline.splice(5,0,[1.635,4.23],[-1.635,4.23])
  guard(deck,outline,5,false)
  g.incline(0,0,5.151,3.095,floor,1.822,alloy,K.panel,'metal',5)
  for(const s of sides){
    g.beam([s*1.535,.09,6.07],[s*1.535,.907,4.261],.092,.171,ochre)
    g.beam([s*1.535,1.07,6.07],[s*1.535,1.89,4.261],.089,.087,ochre)
    g.box(s*1.535,0,6.07,.102,1.115,.104,graphite)
    deck.box(s*1.528,-.016,4.067,.124,.056,.39,ochre)
  }
  for(let i=0;i<5;i++)g.box(0,floor*(i+1)/5-.041,6.069-i*.364,2.953,.047,.05,black)
  for(let i=0;i<3;i++)g.flat(0,.022,6.4+i*.51,2.42,.147,i===0?ochre:white)
  const grates=deck.detail(1)
  for(const s of sides){
    grates.box(s*2.56,.018,.59,.653,.014,3.59,black,K.panel)
    for(let i=0;i<24;i++)grates.box(s*2.56,.032,-1.087+.145*i,.597,.009,.057,alloy,K.panel)
    for(let i=0;i<5;i++)grates.box(s*1.276,-.011-i*.166,4.528+i*.364,.166,.021,.036,ochre,K.panel)
  }
  mast(city,deck)
  cabinet(deck.at(-3.13,0,-1.58,half))
  const sign=deck.at(2.682,.627,3.619)
  gaugeBack(sign)
  sign.block(0,-.627,0,1.792,2.44,.225,graphite,K.panel,'prop','metal')
  sign.box(0,.604,.121,1.721,1.166,.042,ivory)
  sign.box(-.705,.646,.145,.206,1.096,.025,ochre)
  sign.sign(.102,1.001,.151,1.318,.69,'测风站',black,ivory,'plate')
  sign.sign(-.257,.658,.151,.613,.35,'09',ivory,graphite,'plate')
  for(let j=0;j<6;j++)sign.box(.232+.086*j,.719,.167,.043,.17,.025,black)
  for(const s of sides){
    const p=deck.at(s*3.18,0,-3.093)
    p.post(0,0,0,.139,2.3,black,8)
    p.post(0,1.85,0,.182,.334,ochre,8,K.lamp)
    p.post(0,2.173,0,.197,.09,ivory,8)
    p.disc(0,0,0,.141,2.3,'prop','metal')
    city.lamp(p,0,2.04,0,1.24)
    if(s===1)windGauge(city,p)
    else windsock(p)
  }
  city.mark('西丘测风站',g.p(0,floor,3.568),'观景点')
  city.frame('西丘测风站',[-198,5.88,-96],[-175,17.98,-121],49)
}
