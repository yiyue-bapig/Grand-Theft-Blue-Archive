import {Build,K} from './geometry'
import {sides} from './craft'
import {cos,sin,TAU,type Pt} from './math'
import {skin,turn} from './rides-forms'

const navy=0x134373,blue=0x236cbc,sky=0x54bde3,cream=0xfff3d2,red=0xe9432d
const wood=0xb36b36,honey=0xf2b96b,brass=0xeeba69,iron=0x243444

// The dough pinches into six folds so a bun still reads clearly up close.
function bun(g:Build){
  const rings=[[0,.029],[.018,.061],[.046,.061],[.073,.035],[.088,.018],[.079,.002]]
  const pleats=rings.map(([y,r],i)=>Array.from({length:10},(_,j):Pt=>{
    const a=TAU*j/10+.14*i
    const d=r*(i>1&&i<5&&j%2?.816:1)
    return [d*cos(a),y,d*sin(a)]
  }))
  skin(g,pleats,(i,j)=>[i===4?0xe7a25b:i<2?0xfad39d:j%2?cream:0xffeccd,K.plain])
}

function tray(g:Build,cover:boolean){
  // A dark inside, banded outer wall and level lip on each bamboo steamer.
  const amber:[number,number]=[honey,K.wood],brown:[number,number]=[wood,K.wood]
  if(cover){
    turn(g,'y',[0,0,0],[[0,.163],[.013,.18],[.018,.181],[.063,.182],[.078,.175],[.086,.16],
      [.09,.18],[.099,.182],[.141,.18],[.149,.18],[.157,.156],[.165,.001]],
      [brown,amber,amber,brown,brown,brown,amber,amber,brown,amber,amber],12)
  }else{
    turn(g,'y',[0,0,0],[[0,.161],[.007,.176],[.036,.178],[.049,.18],[.055,.175],[.056,.165],[.023,.155],[.021,.001]],
      [brown,amber,brown,amber,amber,brown,amber],12)
    for(let i=0;i<4;i++)bun(g.at(.096*cos(i*TAU/4),.021,.096*sin(i*TAU/4)))
  }
}

export function cabinet(g:Build,far=false){
  const c=g.at(0,0,-.771)
  // The axle and wheel wells sit below the cabinet. Wheel clearance is
  // also maintained below both side flanges, including the distant rig.
  c.bevel(0,.277,0,.73,.269,.951,navy,K.car,.046)
  c.bevel(0,.518,0,.952,.338,.988,cream,K.car,.042)
  c.bevel(0,.525,0,.962,.065,.994,blue,K.car,.024)
  c.bevel(0,.847,0,1.024,.068,1.016,wood,K.wood,.027)
  for(const s of sides)for(const d of sides)c.post(s*.423,.873,.422*d,.019,.51,brass,6,K.gold)
  for(const s of sides){
    c.bevel(.364*s,.446,-.499,.132,.068,.044,red,K.lamp,.014)
    c.bevel(.477*s,.603,0,.021,.212,.854,sky,K.car,.009)
    if(far)continue
    c.bevel(.487*s,.615,0,.017,.189,.829,navy,K.car,.007)
    c.bevel(.495*s,.628,0,.014,.163,.796,blue,K.car,.004)
    c.rod([.508*s,.764,.123],[.508*s,.764,-.123],.009,brass,K.gold)
    for(const d of sides){
      c.rod([.41*s,1.325,.423*d],[0,1.325,.423*d],.012,navy,K.car)
      c.post(.423*s,.891,.422*d,.027,.082,navy,7,K.car,.022)
      c.tube([.495*s,.754,.123*d],[.513*s,.767,.123*d],.007,.01,brass,6,K.gold)
    }
    c.post(.213*s,.915,.375,.012,.164,brass,7,K.gold)
    c.tube([.213*s-.046,1.078,.375],[.213*s+.046,1.078,.375],.013,.013,brass,9,K.gold)
    c.rod([.421*s,1.325,-.424],[.421*s,1.325,.424],.014,navy,K.car)
    tray(c.at(.213*s,.915,.2),true)
    tray(c.at(.213*s,.915,-.2),false)
  }
  c.bevel(0,1.339,0,1.014,.045,1.018,navy,K.car,.018)
  // Canvas awning with a scalloped skirt and a visible underside.
  for(let j=-3;j<=3;j++){
    const x=j*.151,color=j%2?sky:cream
    const profile=[[-.548,1.387],[-.333,1.419],[0,1.457],[.333,1.419],[.548,1.387]]
    const cloth=(v:number)=>profile.map(([z,y]):Pt=>[x+v*.0755,y+.007*(1-v*v),z])
    skin(c,far?[cloth(-1),cloth(1)]:[cloth(-1),cloth(0),cloth(1)],[[color,K.cloth]],false)
    for(const s of sides){
      const lip=(down:boolean)=>Array.from({length:far?3:7},(_,i):Pt=>{
        const h=i/(far?2:6)
        return [x+.151*(h-.5),down?1.314-.067*sin(h*Math.PI):1.386+.007*4*h*(1-h),s*(down?.559:.548)]
      })
      skin(c,[lip(false),lip(true)],[[color,K.cloth]],false)
    }
  }
  if(far){
    for(const s of sides)c.post(.216*s,.915,.144,.161,.195,honey,8,K.wood)
  }else{
    c.bevel(0,1.367,0,1.053,.029,1.079,sky,K.cloth,.014)
    c.bevel(0,1.328,-.313,.783,.016,.067,0xffda90,K.lamp,.007)
    c.bevel(0,.3,-.489,.271,.107,.042,cream,K.car,.014)
    for(let j=-2;j<=2;j++)c.box(j*.034,.324,-.512,.017,.047,.004,blue,K.car)
  }
}

export function lids(g:Build){
  for(const s of sides){
    const f=g.at(s*.213,0,0)
    f.bevel(0,-.006,.165,.059,.027,.043,brass,K.gold,.009)
    turn(f,'y',[0,0,0],[[0,.174],[.013,.183],[.033,.167],[.047,.121],[.048,.001]],
      [[wood,K.wood],[honey,K.wood],[0xd69651,K.wood],[honey,K.wood]],12)
    f.rod([-.047,.071,0],[.047,.071,0],.011,wood,K.wood,6)
    for(const t of sides)f.rod([t*.042,.042,0],[t*.042,.071,0],.009,wood,K.wood,5)
  }
}

export function counter(g:Build){
  g.bevel(0,-.351,0,.947,.351,.041,wood,K.wood,.016)
  for(let j=0;j<3;j++)g.bevel(0,-.107-.112*j,.023,.932,.105,.014,j===1?0xd89255:0xe7a462,K.wood,.006)
  for(const s of sides){
    g.tube([.23*s,-.009,.007],[.335*s,-.009,.007],.022,.022,brass,8,K.gold)
    g.bevel(.426*s,-.342,.007,.034,.334,.051,navy,K.car,.006)
    g.rod([.389*s,-.296,-.024],[.389*s,-.048,-.024],.009,brass,K.gold)
  }
  // Matching enamel bun emblem, upright when the counter is stowed.
  const mark=g.at(0,-.179,-.024)
  mark.oval(0,0,0,.178,.115,.009,red,K.car,14,5)
  mark.oval(0,-.018,-.009,.102,.054,.005,cream,K.car,10,5)
  for(let j=-1;j<=1;j++)mark.rod([j*.032,.021,-.013],[j*.043,.055,-.013],.009,cream,K.car,6)
  mark.rod([-.086,-.059,-.013],[.086,-.059,-.013],.006,iron,K.car)
}
