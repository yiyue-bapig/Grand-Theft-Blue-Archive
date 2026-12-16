import {Build,K} from '../geometry'
import {sides} from '../craft'
import {half,PI,TAU,sin,cos,tint,type Pt} from '../math'
import {compact,lite} from '../build-mode'
import {WATER} from '../render'
import {sweep} from './harborForms'
import {lip,ledge} from './harborRelief'
import {inset} from './detail-cabinet'

const cedar=0x955638,walnut=0x53352f,bronze=0xa66537,gold=0xe6b564,rope=0xd1a575,
  steel=0x45616a,ink=0x213945,jade=0x246a6d,pearl=0xf3e4be,red=0xbd4934

// The outer faces of the piles are regularly wet. Follow the original
// octagonal timber facets, with a shorter streak above each band joint.
export function pileFinish(g:Build,i:number,n:number){
  const a=g.detail(2),s=g.detail(3)
  const phase=sin(g.x*1.24+g.z),water=WATER-g.y
  const p=(j:number,y:number,r=.283):Pt=>[r*sin(j*PI/4),water+y,r*cos(j*PI/4)]
  const top=(j:number)=>.146+.057*sin(j*1.61+phase*5)
  for(let j=-2;j<2;j++){
    const col=j%2?0x4e6254:0x496054,shade=0x2d4441
    a.quad(p(j,-.553),p(j+1,-.553),p(j+1,top(j+1)),p(j,top(j)),col,K.wood,
      [[0,0],[.219,0],[.219,.69],[0,.69]],undefined,[shade,shade,col,col])
    if(!compact){
      const y=top(j)
      s.tri(p(j,y,.291),p(j+.26,y+.099,.289),p(j+.72,y-.019,.286),0x73774c,K.wood)
      if(!lite&&phase>0)s.tri(p(j+.18,y+.106,.288),p(j+.247,y+.139,.289),p(j+.34,y+.072,.289),0x85805c,K.wood)
    }
  }
  if(i===1&&n>=5){
    // A painted tide board faces the water, tight to the post. The red
    // bands step by half a metre, alternating sides at each graduation.
    const f=a.at(0,water,.296)
    f.box(0,-.285,0,.235,2.222,.073,steel,K.panel)
    inset(f,0,-.231,.042,.19,2.11,pearl,K.enamel)
    for(let j=-2;j<19;j++){
      const k=j%2===0?1:-1,y=j*.1
      inset(f,k*.041,y,.049,j%5?.072:.103,j%5?.028:.052,j%5?ink:red,K.enamel)
      if(j%5===0)inset(f,-.038*k,y,.05,.097,.052,red,K.enamel)
    }
    for(const y of [-.237,1.893]){
      f.box(0,y,-.018,.277,.056,.081,bronze,K.bronze)
      if(!compact)f.tube([0,y+.021,.021],[0,y+.021,.074],.029,.027,gold,6,K.bronze)
    }
  }else if(!lite&&i%2===0){
    const plate=a.at(0,-1.404,.269)
    plate.box(0,-.143,.003,.284,.299,.068,steel,K.panel)
    for(const k of sides)plate.tube([k*.082,.026,.023],[k*.082,.026,.073],.046,.037,bronze,6,K.bronze)
    plate.beam([-.102,-.052,.079],[.102,-.052,.079],.094,.043,ink,K.car)
    sweep(s,t=>[.122*sin(TAU*t),-.19+.129*cos(TAU*t),.111+.038*cos(TAU*t)],
      11,.024,0x986c43,K.bronze,4)
  }
  if(compact||i%3!==0)return
  // Surveyor's compass cut into a pile cap, inside its original footprint.
  const tip=(j:number,r:number):Pt=>[r*cos(j*half),.304,r*sin(j*half)]
  for(let j=0;j<4;j++){
    s.tri(tip(j,.209),tip(j+.5,.069),[0,.308,0],j===0?red:gold,K.enamel)
    s.tri(tip(j,.209),tip(j-.5,.069),[0,.308,0],walnut,K.lacquer)
  }
}

// Fold a weather cover over each existing wire cage, then pull a pair of
// narrow webbing straps across its lip. Leave the upper centre walkable.
export function palletFinish(g:Build,hue:number){
  for(const k of sides){
    const a=g.detail(2).at(0,0,k*.614,k>0?0:PI)
    const edge=(i:number,t:number):Pt=>[
      (i/8-.5)*(1.273+.119*t),1.427-(.213+.077*sin(PI*i/8))*t,
      -.089+.177*t+.024*cos(3.04*i)*t]
    for(let j=0;j<8;j++){
      a.quad(edge(j,0),edge(j+1,0),edge(j+1,.873),edge(j,.873),tint(hue,j%2?.954:1.1),K.cloth)
      if(!compact)a.quad(edge(j,.873),edge(j+1,.873),edge(j+1,1),edge(j,1),rope,K.cloth)
    }
    for(const s of sides){
      const x=.453*s
      a.beam([x,1.401,-.066],[x,1.156,.136],.059,.029,rope,K.cloth)
      a.beam([x,1.162,.131],[x,.433,.043],.059,.028,rope,K.cloth)
      a.box(x,.706,.091,.092,.129,.038,bronze,K.bronze)
      if(!compact)a.box(x,.734,.119,.059,.067,.023,ink,K.panel)
    }
  }
}

function pierBadge(g:Build){
  const a=g.detail(2)
  a.tube([0,0,-.067],[0,0,.002],.31,.318,jade,lite?10:16,K.enamel)
  lip(a,.326,.293,.035,bronze,lite?10:16)
  const wave=(u:number,y:number):Pt=>[.412*(u-.5),y+.023*sin(3*PI*u),.011]
  for(let j=0;j<9;j++)for(const y of [-.156,-.098]){
    const t=j/9,u=(j+1)/9
    a.quad(wave(t,y),wave(u,y),wave(u,y+.021),wave(t,y+.021),pearl,K.enamel)
  }
  a.tri([-.178,-.024,.012],[-.011,-.024,.012],[-.011,.205,.012],gold,K.bronze)
  a.tri([.014,.147,.012],[.014,-.024,.012],[.174,-.024,.012],pearl,K.enamel)
  if(!lite)for(const t of [-1,1]){
    const v=a.at(t*.268,0,.003)
    v.tube([0,0,-.03],[0,0,.041],.021,.017,gold,6,K.gold)
  }
}

// Match the spacing of the three existing iron balustrades east of the
// old street. Return the channel into the paving at the end of each span.
export function promenadeFinish(g:Build){
  for(const [start,end] of [[18.229,28.349],[33.698,47.689],[50.49,62.863]]){
    const n=Math.round((end-start)/2.55),step=(end-start)/n
    const f=g.at(-77.33,0,start,-half)
    for(const idx of [0,n-1]){
      const a=f.at((idx+.5)*step,.489,.083)
      pierBadge(a)
      if(!compact){
        const trim=a.detail(2)
        for(const k of sides){
          const x=k*(step*.5-.071)
          trim.beam([k*.221,.184,-.016],[x,.413,-.021],.032,.035,steel,K.panel)
          trim.beam([k*.221,-.184,-.016],[x,-.326,-.021],.032,.035,steel,K.panel)
        }
      }
    }
    // Recessed bronze heel plates. They sit outside the bench and wheel
    // path and stay below the existing seam between the paving stones.
    for(const j of [1,n-1]){
      const d=f.at(j*step,0,.493).detail(2)
      d.flat(0,.008,0,.47,.534,steel,K.car)
      d.flat(0,.012,0,.413,.487,ink,K.rubber)
      for(let i=-2;i<=2;i++)d.flat(0,.018,i*.088,.414,.036,i?steel:bronze,K.car)
    }
  }
}

export function gateFinish(g:Build){
  for(const s of sides){
    const f=g.at(s*3.986,0,0),a=f.detail(1)
    for(const k of sides){
      // The old diagonal braces ended above the deck. Seat each on a
      // chamfered stone heel with a folded copper strap around the joint.
      const foot=a.at(0,0,k*.918,k<0?PI:0)
      foot.bevel(0,.012,0,.373,.201,.476,0x98978a,K.ashlar,.041)
      foot.box(0,.202,0,.252,.121,.291,walnut,K.wood)
      foot.box(0,.261,0,.271,.042,.315,gold,K.bronze)
      if(!compact){
        const d=foot.detail(2)
        d.tube([-.14,.268,.031],[.142,.268,.031],.045,.045,bronze,7,K.bronze)
        d.tube([-.162,.268,.031],[-.137,.268,.031],.052,.049,steel,6,K.car,true,false)
      }
      const u=f.at(0,4.184,0,k<0?PI:0).detail(1)
      u.box(0,.012,.382,.234,.197,.921,walnut,K.wood)
      u.box(0,.207,.541,.356,.163,1.061,cedar,K.wood)
      u.box(0,.362,.769,.261,.219,1.409,jade,K.lacquer)
      u.beam([0,-.268,.071],[0,.125,.814],.139,.192,cedar,K.wood)
      const d=u.detail(2)
      d.box(0,.468,1.379,.312,.109,.187,bronze,K.bronze)
      if(!compact)d.tube([0,.487,1.46],[0,.487,1.499],.064,.049,gold,8,K.gold)
    }
    for(const y of [.596,2.648])a.post(0,y,0,.251,.074,bronze,10,K.bronze)
  }
  for(const k of sides){
    const a=g.detail(1).at(0,4.75,0,k>0?0:PI)
    ledge(a,0,-.031,1.126,8.699,[[0,0],[.026,.19],[.182,.19],[.204,0]],walnut,K.wood)
    for(const x of [-2.733,0,2.733]){
      const d=a.detail(2).at(x,0,0)
      d.beam([0,.062,.217],[0,.098,1.639],.119,.108,cedar,K.wood)
      if(!compact)d.box(0,.043,1.606,.156,.105,.115,bronze,K.bronze)
    }
  }
}
