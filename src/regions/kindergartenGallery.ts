import {Build,K} from '../geometry'
import {compact,lite} from '../build-mode'
import {sides} from '../craft'
import {cos,half,PI,sin,tint,TAU,type Pt} from '../math'
import {P} from './kindergartenArt'

const cedar=0x995b42,glaze=0x458c88,ivy=0x397968,brass=0xd5994b,shadow=0x633947

// Earthenware hoods on the exposed elevations. Long projecting canvas
// blinds belong to the sunny side, the service alley gets shallow hoods.
export function eyebrow(g:Build,w:number,h:number){
  const d=g.detail(1).at(0,h+.184,.045)
  const inner=w*.5+.098,edge=inner+.154,c=h<2.2?glaze:0xb2546b
  d.quad([-inner,.178,-.077],[inner,.178,-.077],[edge,.069,.321],[-edge,.069,.321],c,K.enamel)
  d.quad([-edge,.018,.321],[edge,.018,.321],[edge,.069,.321],[-edge,.069,.321],brass,K.bronze)
  d.quad([-edge,.018,.321],[edge,.018,.321],[inner,.018,-.077],[-inner,.018,-.077],shadow,K.wood)
  for(const s of sides){
    const x=edge*s,l=inner*s
    d.quad([x,.018,.321],[l,.018,-.077],[l,.178,-.077],[x,.069,.321],tint(c,.81),K.enamel)
    const f=g.detail(2).at((w/2+.032)*s,-.119,.018)
    // A triangular cheek returns the cast sill to the window pier.
    for(const k of sides){
      const u=k*.076
      f.quad([u,-.183,-.087],[u,-.183,.052],[u,-.056,.29],[u,0,.29],cedar,K.wood)
      f.tri([u,0,.29],[u,0,-.087],[u,-.183,-.087],cedar,K.wood)
    }
    f.quad([-.076,-.183,.052],[.076,-.183,.052],[.076,-.056,.29],[-.076,-.056,.29],brass,K.bronze)
    if(!compact){
      f.box(0,-.077,.261,.173,.071,.094,glaze,K.enamel)
      d.detail(2).beam([l,.179,-.077],[x,.079,.321],.042,.045,P.cream,K.enamel)
    }
  }
  if(compact)return
  const q=d.detail(2)
  // Rolled edging above the glass, including the drip groove underneath.
  q.rod([-edge,.069,.333],[edge,.069,.333],.023,P.trim,K.enamel,5)
  q.box(0,-.009,.257,w+.242,.032,.061,glaze,K.enamel)
}

// Low clay air bricks. Recess the dark cavity into the frame and turn
// every slat toward the pavement, keeping the rain out.
function airBrick(g:Build){
  const w=.806,h=.263
  g.box(0,0,0,w,h,.083,0xf9d3a8,K.stone)
  g.quad([-.341,.041,.043],[.341,.041,.043],[.341,h-.041,.043],[-.341,h-.041,.043],0x624751,K.panel)
  for(let i=0;i<3;i++){
    const y=h-.114-.053*i
    g.quad([-.34,y,.089],[.34,y,.089],[.34,y+.042,.043],[-.34,y+.042,.043],0xc8805c,K.enamel)
  }
  if(!compact)g.detail(3).box(0,.021,.066,.034,h-.048,.052,0xf3b57c,K.stone)
}

// The projecting reels and weather cover sit *above* the moving leaf.
// The full 2.51 metre travel into the pocket stays clear.
export function pocket(g:Build){
  const d=g.detail(1).at(-2.566,2.638,.256),f=d.detail(2)
  d.box(0,-.017,-.074,2.648,.199,.089,shadow,K.panel)
  d.beam([0,.266,-.099],[0,.178,.166],2.728,.059,glaze,K.enamel)
  d.box(0,.12,.164,2.757,.068,.042,0xefbd73,K.bronze)
  d.box(0,.012,.039,2.612,.044,.043,0xc9bdab,K.car)
  for(const s of sides){
    const x=s*1.13
    f.tube([x,.095,-.053],[x,.095,.029],.066,.067,0x647580,8,K.car)
    f.tube([x,.095,.022],[x,.095,.054],.03,.026,brass,7,K.bronze)
    f.box(s*1.284,.043,-.008,.062,.124,.197,cedar,K.wood)
  }
  // The leaf stop has a bronze shoe and an inset rubber strike.
  d.box(-1.247,-2.602,-.069,.063,2.611,.14,glaze,K.panel)
  for(const y of [-2.519,-.365]){
    d.box(-1.246,y,-.043,.09,.218,.176,brass,K.bronze)
    f.box(-1.192,y+.01,-.046,.018,.194,.142,P.ink,K.rubber)
  }
}

// The north garden doubles as a seasonal study. Four fired plaques
// depict one branch at bud, full bloom, fruit and leaf fall.
function seasons(g:Build,stage:number){
  const d=g.detail(2)
  g.box(0,0,.017,.563,1.387,.087,cedar,K.wood)
  g.box(0,.053,.059,.49,1.269,.042,[0x59828e,0x36978c,0xedbc75,0x9d596b][stage],K.enamel)
  g.beam([0,1.468,-.039],[0,1.413,.151],.659,.047,glaze,K.lacquer)
  const branch:Pt[]=[[-.136,.122,.088],[-.004,.46,.097],[-.048,.738,.098],[.104,1.107,.097]]
  for(let j=1;j<branch.length;j++)g.rod(branch[j-1],branch[j],.029,shadow,K.wood,5)
  for(const [j,[x,y]]of [[.123,.546],[-.139,.894],[.098,1.11]].entries()){
    const root=branch[j+1]
    const tip:Pt=[x,y,.105]
    if(j<2)g.rod(root,tip,.019,shadow,K.wood,4)
    if(stage===0){
      d.oval(x,y+.018,.127,.062,.086,.046,P.coral,K.enamel,7,4)
      d.oval(x-.036,y+.009,.156,.023,.045,.017,P.cream,K.enamel,5,3)
    }else if(stage===1){
      for(let i=0;i<5;i++){
        const a=TAU*i/5+.38*j
        const p=(u:number,v:number):Pt=>[x+cos(a)*u-sin(a)*v,y+sin(a)*u+cos(a)*v,.139]
        d.quad(tip,p(.071,-.051),p(.109,-.021),p(.091,.032),P.snow,K.enamel)
      }
      d.tube([x,y,.108],[x,y,.17],.032,.028,P.amber,6,K.gold)
    }else if(stage===2){
      d.oval(x,y-.026,.131,.078,.084,.058,P.melon,K.enamel,7,4)
    }
    if(stage>1){
      const sign=x<0?1:-1,c=stage===2?ivy:0xe69349
      const end:Pt=[x+sign*.116,y+.147,.143]
      const mid:Pt=[x+sign*.064,y+.088,.172]
      d.tri(tip,[x+sign*.099,y+.041,.139],mid,c,K.enamel)
      d.tri(mid,[x+sign*.099,y+.041,.139],end,c,K.enamel)
      d.quad(tip,mid,end,[x+sign*.018,y+.112,.132],tint(c,1.27),K.enamel)
    }
  }
  for(let n=0;n<stage+1;n++)d.box((n-stage/2)*.083,1.238,.092,.044,.032,.027,P.snow,K.plain)
  for(const i of sides)g.box(i*.192,-.026,.043,.073,.082,.125,brass,K.bronze)
}

function schoolBag(g:Build,colour:number){
  const d=g.detail(2)
  for(const s of sides){
    const x=.138*s
    g.rod([0,.484,.018],[x,.284,.041],.019,shadow,K.silk,5)
    d.rod([x,.22,.024],[x,-.15,.021],.036,shadow,K.cloth,5)
  }
  g.bevel(0,-.221,.122,.489,.518,.22,colour,K.cloth,.068)
  g.bevel(0,-.09,.243,.448,.181,.077,tint(colour,.76),K.cloth,.032)
  g.bevel(0,.081,.206,.501,.219,.104,0xffce83,K.cloth,.048)
  d.box(0,.046,.263,.086,.126,.069,cedar,K.wood)
  d.tube([0,.102,.297],[0,.102,.319],.041,.034,brass,7,K.bronze)
  if(!compact)for(const s of sides){
    d.box(.127*s,-.048,.288,.025,.108,.014,porcelain,K.silk)
    d.rod([s*.17,.277,.089],[s*.217,.292,.145],.016,brass,K.bronze,5)
  }
}

const porcelain=0xffefd9
function smock(g:Build){
  const cloth=0x67b8c0,pocket=0x307f85
  const edge=(s:number):Pt[]=>[[s*.112,.289,.082],[s*.183,.21,.127],[s*.149,-.119,.14],[s*.234,-.452,.161]]
  for(const s of sides){
    const row=edge(s)
    g.rod([0,.436,.017],row[0],.015,P.beech,K.wood,5)
    g.quad(row[0],row[1],[s*.229,.054,.108],[s*.292,.188,.075],pocket,K.cloth)
    for(let i=1;i<4;i++){
      const a=row[i-1],b=row[i]
      g.quad([0,a[1],a[2]+.054],a,b,[0,b[1],b[2]+.054],cloth,K.cloth)
      g.quad(a,[a[0],a[1],.028],[b[0],b[1],.028],b,tint(cloth,.82),K.cloth)
    }
    g.quad([0,.29,.156],row[0],[s*.107,.132,.177],[s*.049,.103,.188],porcelain,K.cloth)
    g.quad([s*.035,-.122,.212],[s*.133,-.128,.176],[s*.136,-.248,.179],[s*.039,-.263,.213],pocket,K.cloth)
  }
  if(!compact)for(let i=0;i<3;i++)g.detail(3).tube([0,.063-.124*i,.169],[0,.063-.124*i,.212],.016,.016,P.lemon,6,K.enamel)
}

// Wall hooks are limited to solid piers between the classroom apertures.
// Shoe bins, moving handles, curtain rods and both door thresholds stay clear.
export function classroomOutside(g:Build){
  const back=g.at(0,0,-7.2,PI),front=g.at(0,0,7.2)
  for(let i=0;i<4;i++)seasons(back.at((i-1.5)*4.665,1.071,.139).detail(1),i)
  for(const x of [-9.325,-4.665,0,4.665,9.325])airBrick(back.at(x,.173,.178).detail(2))
  for(const x of [-9.868,-.238,9.162])airBrick(front.at(x,.173,.178).detail(2))
  for(const [i,x] of [2.077,6.79].entries()){
    const rack=front.at(x,1.671,.141).detail(1)
    rack.box(0,.369,.013,.552,.136,.078,P.beech,K.wood)
    rack.rod([0,.427,.039],[0,.512,.147],.022,brass,K.bronze,6)
    rack.oval(0,.513,.15,.039,.042,.037,glaze,K.enamel,6,3)
    if(i)smock(rack.at(0,0,.082))
    else schoolBag(rack.at(0,0,.068),0xba545b)
  }
  // Porcelain tile cove and the groove beneath the splash apron. Stop
  // each run either side of the two sloping thresholds.
  const run=(f:Build,a:number,b:number)=>{
    const u=(a+b)*.5,w=b-a
    f.box(u,.021,.169,w,.071,.065,glaze,K.enamel)
    f.beam([a,.106,.185],[b,.106,.185],.034,.051,P.cream,K.stone)
  }
  run(back.detail(1),-11.942,11.942)
  run(front.detail(1),-11.942,-5.355)
  run(front.detail(1),-2.646,11.942)
  const east=g.at(12,0,0,half).detail(1)
  run(east,-7.161,-2.541)
  run(east,.142,7.161)
}

export function stoneBase(g:Build,w:number,d:number,h:number){
  for(let i=0;i<4;i++){
    // Do not tile the covered party wall against the adjoining wing.
    if(i===2&&h<10||i===0&&h>=10)continue
    const span=i%2?d:w,front=g.at(0,0,0,i*half).at(0,0,(i%2?w:d)/2)
    const line=front.detail(1)
    line.box(0,.24,.07,span-.148,.079,.059,0xce795e,K.stone)
    line.box(0,.914,.062,span-.167,.052,.061,glaze,K.enamel)
    if(i!==0){
      const count=span>16?5:3
      for(let j=0;j<count;j++){
        if(h>10&&(i===1&&j>0||i===2&&j===2))continue
        const x=span*(.5-(j+.5)/count)
        airBrick(front.at(x,.467,.079).detail(2))
      }
    }
    for(const s of sides){
      const pier=line.at(s*(span*.5-.292),0,0)
      pier.box(0,.897,.017,.344,.276,.191,0xf8c687,K.stone)
      pier.box(0,1.117,.067,.351,.138,.183,porcelain,K.stone)
      if(compact)continue
      const f=pier.detail(2)
      // Ceramic corner quoins are restricted to the floor transitions.
      for(const y of h>10?[3.845,8.907,14.493]:[3.845,7.237]){
        f.box(0,y,.043,.354,.337,.077,0xffd7b2,K.stone)
        f.box(0,y+.31,.078,.374,.111,.125,porcelain,K.stone)
        if(!lite)f.box(-s*.021,y+.041,.087,.061,.19,.019,brass,K.bronze)
      }
    }
  }
}
