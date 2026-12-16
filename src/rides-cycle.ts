import {Build,K} from './geometry'
import {cos,sin,mix,TAU,PI,tint,type Pt,type XZ} from './math'
import {sides} from './craft'
import {contour,curve,shell,skin,sweep,turn} from './rides-forms'

const brass=0xe7aa52,silver=0xb8c6ce,cream=0xffedc3,ink=0x202936,leather=0x984933
const hub=.478
type Coat=[number,number]
const chrome:Coat=[silver,K.car],tread:Coat=[ink,K.rubber],rim:Coat=[brass,K.gold]

export function wheel(g:Build){
  // The tread, sidewalls, reflective pinstripes and rolled aluminium rim
  // are bands of one continuous wheel profile, rather than intersecting rings.
  const side:XZ[]=[[0,.300],[.011,.298],[.019,.292],[.024,.283],[.024,.276],
    [.022,.266],[.018,.261],[.016,.258],[.015,.245],[.009,.242],[0,.241]]
  const coating:Coat[]=[tread,[0x28303a,K.rubber],tread,[0x343842,K.rubber],
    [cream,K.plain],[0xddbf89,K.plain],tread,chrome,[0x718394,K.car],chrome]
  turn(g,'x',[0,0,0],side.concat(side.slice(1,-1).reverse().map(([x,r]):XZ=>[-x,r])),
    coating.concat(coating.slice().reverse()),44,true)
  // An angled herringbone tread reveals the freewheel motion even when
  // the rider stops pedalling. Follow the tyre radius to keep the contact
  // patch round. The tiny warm rim inlay remains below the tread.
  for(let i=0;i<44;i++){
    const a=i*TAU/44
    for(const s of sides){
      const p=(x:number,r:number,t:number):Pt=>[s*x,r*cos(a+t),r*sin(a+t)]
      g.quad(p(.001,.3001,-.036),p(.001,.3001,-.017),p(.012,.298,.028),p(.012,.298,.013),0x303a45,K.rubber)
      g.quad(p(.012,.298,.013),p(.012,.298,.028),p(.019,.2931,.046),p(.019,.2931,.031),0x323e49,K.rubber)
    }
  }
  const barrel:Coat=[0x647887,K.car]
  turn(g,'x',[0,0,0],[[-.061,.008],[-.05,.014],[-.033,.015],[-.029,.028],[-.025,.028],
    [-.021,.015],[.021,.015],[.025,.028],[.029,.028],[.033,.015],[.05,.014],[.061,.008]],
    [chrome,barrel,chrome,rim,chrome,barrel,chrome,rim,chrome,barrel,chrome],12)
  for(let j=0;j<24;j++){
    const a=j*TAU/24,q=a+((j>>1)%2?.52:-.52),s=j%2?1:-1
    g.rod([s*.026,.021*cos(q),.021*sin(q)],[0,.246*cos(a),.246*sin(a)],.00165,0xc5ced4,K.car,4)
    if(j%12===0)g.bevel(0,.193*cos(a)-.011,0,.015,.023,.074,0xffa933,K.lamp,.005)
  }
  g.rod([0,0,.211],[0,0,.246],.0046,ink,K.rubber)
  for(const s of sides)g.tube([.055*s,0,0],[.069*s,0,0],.015,.011,brass,6,K.gold,true,false)
}

function fender(g:Build,z:number,start:number,end:number,paint:number){
  // Crown, edge return and central coachline follow the wheel arch.
  const section:XZ[]=[[-.036,.307],[-.035,.319],[-.027,.326],[-.006,.331],
    [.006,.331],[.027,.326],[.035,.319],[.036,.307]]
  const arcs=section.map(([x,r])=>Array.from({length:28},(_,j):Pt=>{
    const a=mix(start,end,j/27)
    return [x,.3+r*cos(a),z+r*sin(a)]
  }))
  const enamel:Coat=[paint,K.car]
  skin(g,arcs,[chrome,enamel,enamel,[cream,K.plain],enamel,enamel,chrome],false)
  for(const s of sides){
    const a=z>0?start+.27:start+.18
    g.rod([s*.048,.3,z],[s*.034,.3+.32*cos(a),z+.32*sin(a)],.0048,silver,K.car)
    g.oval(s*.035,.3+.32*cos(a),z+.32*sin(a),.005,.008,.008,brass,K.gold,5,3)
  }
}

function saddle(g:Build){
  // Pear-shaped leather cover on two sprung rails. The section is wide
  // beneath the seat and rolls away to a much narrower padded nose.
  const slices=[
    [-.257,.0005,.794,.0005],[-.242,.075,.788,.028],[-.216,.104,.785,.032],
    [-.173,.116,.781,.036],[-.126,.101,.777,.032],[-.086,.066,.776,.027],
    [-.041,.048,.78,.024],[.012,.043,.784,.025],[.039,.027,.784,.02],[.046,.0005,.786,.0005]
  ]
  const cover=slices.map(([z,w,y,h])=>Array.from({length:14},(_,i):Pt=>{
    const a=i*TAU/14
    return [w*cos(a),y+h*sin(a),z]
  }))
  skin(g,cover,(_,j)=>j>=8&&j<=12?[0x563128,K.wood]:j===7||j===13?[0xebbd7d,K.cloth]:[leather,K.cloth])
  for(const s of sides){
    sweep(g,curve([[s*.051,.749,-.19],[s*.039,.72,-.149],[s*.022,.733,-.09],[s*.023,.77,.019]],9),.0058,silver,K.car,5)
    const spring=Array.from({length:19},(_,i):Pt=>[s*.058+.016*cos(i*TAU/6),.704+.0029*i,-.185+.016*sin(i*TAU/6)])
    sweep(g,spring,.0038,0x45434c,K.car,4)
    g.rod([0,.708,-.112],[s*.058,.704,-.186],.008,ink,K.car)
    for(let j=0;j<3;j++){
      const [z,w,y]=slices[j+2]
      g.oval(s*(w-.002),y+.005,z,.005,.006,.006,brass,K.gold,6,3)
    }
  }
}

function rack(g:Build){
  const lip=contour([0,.679,-.502,.189,.446,.29],20)
  sweep(g,lip,.0085,silver,K.car,6,.0085,true,[0,1,0])
  for(const s of sides){
    sweep(g,curve([[.078*s,.684,-.68],[.063*s,.572,-.645],[.052*s,.301,-hub]],6),.007,silver,K.car,5)
    g.rod([.052*s,.3,-hub],[.072*s,.686,-.341],.007,silver,K.car)
    g.rod([.025*s,.672,-.095],[.083*s,.669,-.324],.006,silver,K.car)
  }
  for(let j=0;j<6;j++)g.bevel(0,.671,-.676+j*.069,.178,.018,.057,j%2?0xb5724b:0xcf8857,K.wood,.005)
  // A rolled checked rug, bound with two buckled leather straps.
  const red:Coat=[0xb7443b,K.cloth],cotton:Coat=[0xffbd80,K.cloth],belt:Coat=[0x652e24,K.cloth]
  const half:XZ[]=[[0,.077],[.06,.076],[.069,.081],[.094,.081],[.097,.075],[.114,.076],[.125,.0765],
    [.137,.077],[.143,.077],[.15,.076],[.159,.071],[.16,.005]]
  const finish:Coat[]=[red,red,belt,red,red,cotton,red,cotton,red,red,red]
  turn(g,'x',[0,.759,-.528],half.slice(1).reverse().map(([x,r]):XZ=>[-x,r]).concat(half),
    finish.slice().reverse().concat(finish),16)
  for(const s of sides){
    const spiral=Array.from({length:35},(_,j):Pt=>{
      const a=j*TAU/13,r=.008+.0019*j
      return [s*.161,.759+r*sin(a),-.528+r*cos(a)]
    })
    sweep(g,spiral,.0029,0xf78d75,K.cloth,4)
    g.bevel(.082*s,.681,-.46,.026,.089,.011,0x693529,K.wood,.003)
    g.bevel(.082*s,.728,-.452,.033,.023,.007,brass,K.gold,.002)
    g.box(.082*s,.734,-.448,.02,.011,.003,0x462a29)
  }
  g.bevel(0,.612,-.715,.094,.063,.041,ink,K.rubber,.014)
  g.oval(0,.644,-.737,.037,.022,.017,0xfc302b,K.lamp)
}

function chainCase(g:Build,paint:number){
  // Pressed chain case with a rolled lower lip and an inlaid spear line.
  const edge:Pt[]=[]
  for(let j=0;j<=13;j++){
    const a=j*PI/13
    edge.push([-.073,.30+.101*cos(a),.062+.101*sin(a)])
  }
  edge.push([-.073,.225,-.004],[-.073,.291,-.054],[-.073,.319,-.113])
  for(let j=0;j<7;j++){
    const a=j*PI/6
    edge.push([-.073,.336-.036*cos(a),-hub-.036*sin(a)])
  }
  const rows=[[-.044,.937],[-.06,1],[-.076,.996],[-.084,.938],[-.086,.872]]
  const body=rows.map(([x,k])=>edge.map(([,y,z]):Pt=>[x,.337+(y-.337)*k,z]))
  skin(g,body,[[0x4a535b,K.car],[0xe0c088,K.gold],[cream,K.car],[cream,K.car]])
  const front=body[body.length-1]
  const cut=front.length
  for(let i=0;i<cut;i++){
    const p=front[i],q=front[(i+1)%cut]
    g.tri([-.086,.346,.02],p,q,cream,K.car)
  }
  g.tri([-.087,.325,-hub-.016],[-.087,.352,-.015],[-.087,.379,-.015],paint,K.car)
  g.tube([-.076,.3,-hub],[-.046,.3,-hub],.037,.037,ink,12,K.rubber)
  g.rod([-.063,.267,-hub],[-.063,.208,.062],.006,ink,K.rubber)
  for(let i=0;i<25;i++){
    const z=mix(-hub,.062,(i+.5)/25),y=mix(.267,.208,(i+.5)/25)
    g.quad([-.07,y-.004,z-.009],[-.07,y+.006,z-.009],[-.07,y+.004,z+.009],[-.07,y-.006,z+.009],
      i%2?0xa09079:0x76624f,K.car)
  }
  turn(g,'x',[0,.3,-hub],[[-.087,.024],[-.091,.024],[-.092,.018],[-.092,.002]],[chrome,rim,tread],10)
}

export function chassis(g:Build,paint:number){
  fender(g,-hub,-1.78,1.42,paint)
  const lower=curve([[0,.305,.055],[0,.327,.135],[0,.368,.22],[0,.45,.285],[0,.581,.345],[0,.687,.37]],18)
  sweep(g,lower,t=>.026-.009*sin(PI*t),paint,K.car,10,t=>.039-.015*sin(PI*t))
  const upper=curve([[0,.474,-.004],[0,.46,.113],[0,.483,.213],[0,.583,.284],[0,.767,.349]],16)
  sweep(g,upper,.0114,paint,K.car,8)
  for(const s of sides){
    const flare=lower.slice(3,14).map(([,y,z],j):Pt=>[s*(.027-.009*sin(PI*(j+3)/18)),y,z])
    sweep(g,flare,t=>.0035*sin(t*PI)+.0007,cream,K.plain,5)
    sweep(g,curve([[.047*s,.3,-hub],[.058*s,.288,-.296],[.053*s,.282,-.014],[.029*s,.301,.062]],10),
      .01,paint,K.car,7,t=>.012+.006*t)
    sweep(g,curve([[.049*s,.302,-hub],[.056*s,.454,-.356],[.049*s,.593,-.208],[.011*s,.674,-.081]],10),
      t=>.008+.005*sin(t*PI),paint,K.car,7)
  }
  g.rod([0,.291,.062],[0,.707,-.099],.023,paint,K.car)
  g.rod([0,.416,.012],[0,.435,.005],.024,brass,K.gold)
  g.rod([0,.674,-.084],[0,.77,-.123],.016,silver,K.car)
  g.rod([0,.683,-.089],[0,.704,-.097],.026,brass,K.gold)
  g.rod([0,.645,.382],[0,.843,.321],.032,paint,K.car)
  for(const y of [.645,.815])g.rod([0,y,.382-(y-.645)*.309],[0,y+.027,.374-(y-.645)*.309],.035,brass,K.gold)
  g.tube([-.085,.30,.062],[.085,.30,.062],.04,.04,paint,14,K.car)
  // Frame joints and the brake cable running along the low step-through
  // tube. A return bend at the seat stay clears the luggage rack.
  for(const s of sides){
    g.oval(s*.019,.318,.059,.018,.029,.033,paint,K.car,7,4)
    g.oval(s*.017,.657,-.077,.012,.021,.022,paint,K.car,7,4)
    const path=curve([[s*.011,.672,-.076],[s*.031,.638,-.123],[s*.052,.603,-.175],
      [s*.049,.577,-.26],[s*.037,.558,-.398]],7)
    sweep(g,path,.0056,0x5b6372,K.car,5)
    g.bevel(s*.028,.539,-.417,.018,.02,.056,ink,K.rubber,.004)
  }
  sweep(g,curve([[-.023,.816,.331],[-.031,.699,.339],[-.028,.524,.249],
    [-.023,.436,.124],[-.027,.417,.018],[-.031,.596,-.041],[-.032,.634,-.12]],16),.0036,ink,K.rubber,4)
  g.tube([-.028,.692,-.093],[-.047,.692,-.093],.009,.008,brass,6,K.gold)
  saddle(g)
  rack(g)
  chainCase(g,paint)
}

export function crankset(g:Build,paint:number){
  const enamel:Coat=[paint,K.car]
  turn(g,'x',[0,0,0],[[-.086,.019],[-.091,.071],[-.093,.079],[-.089,.084],[-.086,.085]],
    [enamel,rim,rim,chrome],24)
  for(let i=0;i<5;i++){
    const a=TAU*i/5
    const cut=Array.from({length:12},(_,j):Pt=>{
      const q=TAU*j/12,r=.05+.018*cos(q)
      const t=a+.324*sin(q)
      return [-.092,r*cos(t),r*sin(t)]
    })
    for(let j=1;j<11;j++)g.tri(cut[0],cut[j],cut[j+1],0x294952,K.car)
    sweep(g,cut,.0015,silver,K.car,4,.0015,true)
    const q=a+PI/5
    g.tube([-.089,.054*cos(q),.054*sin(q)],[-.097,.054*cos(q),.054*sin(q)],.005,.004,brass,6,K.gold)
  }
  for(const s of sides){
    g.tube([.086*s,0,0],[.113*s,0,0],.024,.017,silver,12,K.car)
    g.tube([.112*s,0,0],[.117*s,0,0],.01,.009,brass,6,K.gold)
    g.tube([.104*s,0,0],[.104*s,s*.134,0],.017,.011,silver,8,K.car)
    g.rod([.104*s,s*.134,0],[.172*s,s*.134,0],.008,silver,K.car)
  }
}
export function pedal(g:Build){
  g.bevel(0,-.014,0,.096,.026,.076,ink,K.rubber,.005)
  for(const s of sides)g.bevel(0,-.007,.038*s,.065,.014,.005,0xffb546,K.lamp,.002)
  for(let i=-1;i<=1;i++)g.box(0,.011,.021*i,.085,.004,.005,0x485362,K.rubber)
}

function parcel(f:Build,paint:number){
  const bag=f.at(-.032,.051,-.003,.165)
  const linen:Coat=[0xf3c998,K.cloth],cloth:Coat=[paint,K.cloth]
  shell(bag,[[0,0,0,.182,.154,.52],[0,.095,0,.237,.19,.41],[0,.125,0,.23,.187,.44],
    [0,.135,0,.224,.181,.43],[0,.169,0,.234,.179,.48],[0,.184,0,.197,.149,.53],
    [-.006,.205,0,.136,.097,.79],[-.009,.211,0,.055,.036,.88]],
    [linen,linen,[0xffe3b4,K.cloth],cloth,cloth,cloth,[tint(paint,.86),K.cloth]],16)
  for(const s of sides){
    const loop=curve([[0,.212,0],[s*.033,.235,-.005],[s*.068,.245,.004],[s*.075,.227,.006],
      [s*.051,.216,.003],[0,.213,0]],11)
    sweep(bag,loop,.011,0xcb3534,K.cloth,5,.004,false,[0,0,1])
    sweep(bag,curve([[0,.213,0],[.01,.204,s*.047],[.014,.177,s*.084],[.015,.113,s*.093]],7),
      .014,0xe54035,K.cloth,5,.0025)
  }
  bag.oval(0,.219,0,.017,.016,.015,0xb12929,K.cloth)
  // Loose leaves and small camellias tucked next to the parcel.
  f.post(.103,.005,.015,.044,.148,0xbe8845,8,K.wood,.031)
  f.rod([.103,.137,.013],[.119,.216,.019],.009,0x497644,K.cloth,6)
  f.rod([.101,.136,.013],[.087,.207,.026],.006,0x497644,K.cloth,5)
  for(let i=0;i<7;i++){
    const a=i*2.4,b=f.at(.118,.199,.021,a)
    const h=.052+.02*sin(i*4.1),w=.052+.033*cos(i*3.1)
    const leaf=Array.from({length:5},(_,j):Pt[]=>{
      const t=j/4,span=.017*sin(t*PI)+.0004,y=h*t+.011*sin(t*PI)
      return [[-span,y,w*t],[0,y+.005*sin(t*PI),w*t],[span,y,w*t]]
    })
    skin(b,leaf,(_,j)=>[j?0x629d3c:0x92b941,K.cloth],false)
  }
  for(const [x,y,z,col]of [[.109,.272,.052,0xffce6d],[.091,.31,-.019,0xffeede],[.152,.266,-.06,0xf98c88]]){
    const flower=f.at(x,y,z)
    f.rod([.102,.135,.012],[x,y,z],.003,0x45763a,K.cloth,5)
    for(let i=0;i<7;i++){
      const petal=flower.at(0,0,0,TAU*i/7)
      const w=.011+.003*sin(i)
      skin(petal,[[[-.002,0,.004],[0,.004,.004],[.002,0,.004]],
        [[-w,.009,.018],[0,.003,.017],[w,.009,.018]],
        [[-w*.96,.014,.032],[0,.01,.031],[w*.96,.014,.032]],
        [[-w*.56,.016,.037],[0,.017,.04],[w*.56,.016,.037]]],[[col,K.cloth]],false)
    }
    flower.oval(0,.012,0,.011,.011,.011,0xffca3a,K.lamp,7,4)
  }
}

function wicker(f:Build,paint:number){
  const n=32
  const rimAt=(h:number)=>contour([0,.216*h,0,.326+.069*h,.238+.075*h,.57],n)
  const tintA=0xdc9e5e,tintB=0xc37a42
  // Broad cane wefts pass alternately in front of and behind each stake.
  const row=(h:number,i:number)=>rimAt(h).map(([x,y,z],j):Pt=>{
    const k=(i+j)%2?1.025:.972
    return [x*k,y,z*k]
  })
  for(let i=0;i<10;i++){
    const a=row(i/10,i),b=row((i+.88)/10,i)
    skin(f,[a,b],(_,j)=>[(i+j)%2?tintA:tintB,K.wood])
  }
  const base=rimAt(0),lip=rimAt(1)
  const inner=[base.map(([x,y,z]):Pt=>[x*.95,y,z*.95]),lip.map(([x,y,z]):Pt=>[x*.954,y,z*.954])]
  skin(f,inner,[[0x895430,K.wood]])
  for(let j=0;j<n;j++){
    const a=base[j],b=lip[j]
    f.rod(a,b,.0053,j%2?0x93532d:0xb86b3f,K.wood,4)
  }
  sweep(f,base,.009,0x995430,K.wood,5,.009,true,[0,1,0])
  sweep(f,lip,.011,0xab6030,K.wood,6,.011,true,[0,1,0])
  sweep(f,rimAt(.96),.004,0xf2be78,K.wood,4,.004,true,[0,1,0])
  f.plate(base.map(([x,,z])=>[x,z]),.004,0x8d4c2c,K.wood)
  parcel(f,paint)
  // Fork-mounted enamel shell, rolled bezel and a convex milk-glass lens.
  const lamp=f.at(0,.092,0)
  turn(lamp,'z',[0,0,0],[[.125,.021],[.139,.042],[.172,.056],[.192,.056],[.195,.059],
    [.204,.059],[.21,.052],[.21,.046],[.219,.041],[.225,.027],[.227,.0003]],
    [tread,[paint,K.car],[paint,K.car],rim,rim,rim,chrome,[0xffda88,K.lamp],
      [0xffeda7,K.lamp],[0xfff7cb,K.lamp]],18)
  for(const s of sides){
    f.rod([.071*s,-.014,-.074],[.043*s,.09,.149],.005,0x634134,K.car,5)
    f.oval(.055*s,.091,.172,.007,.009,.009,brass,K.gold,5,3)
  }
}

export function steering(g:Build,paint:number){
  fender(g,hub,-1.47,.78,paint)
  sweep(g,curve([[0,.653,.381],[0,.86,.322],[0,.978,.293],[0,1.024,.29],[0,1.056,.333]],10),
    t=>.014+.004*t,silver,K.car,9)
  g.tube([-.024,1.054,.336],[.024,1.054,.336],.025,.025,silver,10,K.car)
  for(const s of sides){
    const blade=curve([[s*.049,.3,hub],[s*.051,.344,.452],[s*.053,.462,.406],[s*.053,.596,.379],
      [s*.045,.638,.372],[s*.018,.664,.374],[0,.666,.374]],14)
    sweep(g,blade,t=>.01+.011*t,paint,K.car,8,t=>.014+.011*t)
    g.tube([s*.047,.3,hub],[s*.055,.3,hub],.026,.024,paint,8,K.car)
    sweep(g,curve([[0,1.054,.336],[s*.118,1.057,.333],[s*.168,1.074,.315],
      [s*.211,1.111,.278],[s*.244,1.122,.253],[s*.31,1.122,.224]],14),.0115,silver,K.car,8)
    const grip=g.at(.223*s,1.122,.262,.407*s)
    const axis:XZ[]=[[0,.014],[.006,.022],[.012,.022],[.019,.017],[.03,.018],
      [.09,.021],[.104,.021],[.109,.023],[.117,.023],[.122,.015],[.124,.0002]]
    turn(grip,'x',[0,0,0],axis.map(([d,r])=>[d*s,r]),[chrome,rim,rim,[leather,K.cloth],
      [leather,K.cloth],[tint(leather,.82),K.cloth],rim,rim,rim,rim],10)
    for(const x of [.027,.094])grip.rod([s*x,0,0],[s*(x+.004),0,0],x<.04?.0195:.022,0x622214,K.cloth,8)
    const lever=curve([[.211*s,1.117,.273],[.205*s,1.096,.303],[.244*s,1.078,.295],[.302*s,1.081,.271]],9)
    sweep(g,lever,.005,ink,K.car,5,.008)
    g.oval(.301*s,1.081,.271,.008,.008,.008,silver,K.car,5,3)
    const cable=curve([[.207*s,1.097,.299],[.158*s,.976,.336],[.078*s,.896,.298],
      [-.018*s,.827,.305],[-.028*s,.717,.376],[-.027*s,.645,.418]],16)
    sweep(g,cable,.0034,ink,K.rubber,5)
    const clamp=curve([[.005*s,.647,.415],[.045*s,.625,.427],[.049*s,.598,.449],[.037*s,.555,.471]],7)
    sweep(g,clamp,.0067,0x58636b,K.car,5)
    g.bevel(s*.028,.543,hub,.019,.021,.05,ink,K.rubber,.005)
    g.rod([s*.053,.304,hub],[s*.102,.687,.618],.0058,silver,K.car)
    g.rod([s*.115,.69,.474],[s*.101,.69,.654],.008,silver,K.car)
    g.rod([s*.098,.69,.476],[0,.73,.371],.008,silver,K.car)
  }
  turn(g,'y',[-.151,1.052,.319],[[0,.014],[.026,.016],[.032,.034],[.036,.034],[.049,.03],
    [.059,.021],[.064,.007],[.071,.004]], [chrome,tread,rim,rim,rim,rim,tread],14)
  g.rod([-.15,1.089,.291],[-.194,1.087,.284],.006,ink,K.rubber)
  wicker(g.at(0,.691,.556),paint)
}
