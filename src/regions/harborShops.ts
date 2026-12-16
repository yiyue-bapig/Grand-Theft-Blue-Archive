import {Build,K,along} from '../geometry'
import {C,sides,lantern,railing} from '../craft'
import type {City} from '../city'
import {PI,TAU,half,corners,random,tint,sin,cos,type Pt} from '../math'
import {roof,ivory} from '../roofs'
import {tea,plant,lattice,leanRoof,blind} from './harborTools'
import {shopDisplay,wharfDoor} from './harborDisplay'
import {warehouse} from './harborFreight'
import {casement,rainPipe,dispatchDoor} from './harborWindows'
import {shopFinish} from './harborMerchants'

const grey={...ivory,tile:0x384559,ridge:0x3e485f,wood:0x433331,trim:0xb2b7b3}
const timber=0x4b3835

function utility(g:Build){
  const d=g.detail(2),q=g.detail(3)
  const steel=0x57656f,casework=0xc3c8c9
  g.bevel(0,0,0,1.614,.825,.627,casework,K.panel,.037)
  d.box(0,.821,0,1.641,.062,.677,0xf6efdc,K.car)
  for(const s of sides){
    const x=.376*s
    d.tube([x,.451,.301],[x,.451,.336],.331,.319,steel,14,K.panel)
    d.tube([x,.451,.335],[x,.451,.347],.297,.284,0x253542,14,K.rubber)
    for(let j=0;j<7;j++){
      const p=(r:number,v:number):Pt=>[x+r*cos(TAU*j/7+v),.451+r*sin(TAU*j/7+v),.351]
      q.quad(p(.046,0),p(.261,.28),p(.246,.873),p(.052,.511),0x779097,K.car)
    }
    for(let i=-3;i<=3;i++){
      const w=2*Math.sqrt(.317**2-(i*.079)**2)
      d.box(x,.451+i*.079,.365,w,.018,.019,0xdedcd3,K.car)
    }
    d.box(x,.119,.377,.017,.648,.035,0x9fa4a2,K.car)
    d.tube([x,.451,.342],[x,.451,.397],.068,.056,casework,9,K.car)
    const r=.627*s
    d.box(r,-.119,-.139,.133,.122,.817,steel,K.panel)
    d.box(r,-.382,-.472,.131,.619,.354,steel,K.panel)
    d.beam([r,-.335,-.334],[r,-.066,.174],.069,.065,0x8b9ca1,K.car)
    q.tube([r,-.284,-.307],[r,-.284,-.274],.024,.019,casework,6,K.car)
    q.box(s*.728,.033,.312,.096,.043,.022,s>0?0xf6b749:0x49918d,K.enamel)
  }
  // Copper return and insulated line turn together behind the casing.
  for(let i=0;i<2;i++){
    const y=.214+.107*i,x=.947+.091*i,z=-.063+i*.076
    const r=.024+.008*i,hue=i?steel:0xb57a50
    d.tube([.788,y,z],[.853,y,z],r+.013,r+.012,steel,7,K.panel)
    d.rod([.844,y,z],[x,y,z],r,hue,K.bronze,7)
    d.oval(x,y,z,r,r,r,hue,K.bronze,7,4)
    d.rod([x,y,z],[x,y,-.664],r,hue,K.bronze,7)
    d.tube([x,y,-.178],[x,y,-.233],r+.009,r+.009,casework,7,K.car)
  }
}

function drain(g:Build,x:number,h:number){
  rainPipe(g.at(x,0,.194).detail(1),h)
}

// Chamfered shop-house corners open the junctions. Each elevation has continuous
// recessed ribbon windows, concrete piers and individual window opening lights.
export function offices(city:City,f:Build,w:number,d:number,levels:number,style:number){
  const chamfer=style===2?2.36:.61
  const ht=3.052,bottom=3.645,h=bottom+(levels-1)*ht
  const shell=corners(w,d,chamfer),inset=corners(w-.43,d-.439,chamfer*.936)
  const stone=[0xe0e5e8,0xf5f2e5,0xe9e5db][style]
  const frame=[0x6e8499,0x518e90,0x8a6650][style]
  const glass=[0x2c4560,0x365468,0x455769][style]
  const rnd=random(201+style),mid=f.detail(1)
  f.slab(shell,-.061,.163,0xa2a9b5,K.stone,'stone','wall')
  f.slab(inset,.163,h-.242,stone,K.plaster,'stone','wall',glass,K.glass)
  f.slab(shell,h-.232,h+.166,0xcbcdd1,K.tileDark,'stone','platform',stone)
  for(let j=0;j<levels-1;j++){
    const y=bottom+j*ht
    f.slab(shell,y-.48,y+.382,stone,K.plaster)
    mid.slab(corners(w+.172,d+.172,chamfer+.05),y-.53,y-.39,frame)
  }
  along(shell,(p,q,k)=>{
    const [g,len]=f.span(q,p)
    const a=g.detail(1),b=g.detail(2),steps=Math.max(1,Math.round(len/2.31))
    g.box(0,h+.167,0,len+.16,.523,.194,stone)
    g.box(0,h+.683,0,len+.193,.116,.25,0xf9f9ee)
    g.collider(0,h+.148,0,len,.641,.2,'rail')
    g.box(-len*.5,0,0,.377,h,.292,stone,K.plaster)
    if(len<1)return
    for(let j=0;j<steps;j++){
      const step=len/steps,x=-len*.5+(j+.5)*step
      if(j)g.box(x-step/2,0,-.035,style===1?.364:.224,h,.324,stone,K.plaster)
      for(let i=0;i<levels;i++){
        const y=i===0?.279:bottom+.425+(i-1)*ht,u=i===0?2.846:2.013
        const hue=tint(glass,.94+.199*rnd()),lit=rnd()>.75?K.darkGlass:K.glass
        const blind=rnd()>.68
        if(!(k===4&&i===0&&Math.abs(x)+step*.5<=1.36)){
          casement(g.at(x,y,0),step,u,hue,frame,lit,blind,style*23+k*11+i*3+j,i===0)
        }
        if(i>0){
          b.box(x,y-.408,.014,step-.164,.017,.012,0x969589,K.ashlar)
          for(const t of sides)b.box(x+step*.423*t,y-.55,.014,.013,.41,.019,0xa2a49e,K.ashlar)
        }
      }
    }
    if(k===4){
      const shade=Math.min(len-.2,5.69)
      dispatchDoor(g,style,shade,frame)
      g.box(0,2.79,.722,shade,.24,1.744,frame)
      g.box(0,2.971,.726,shade+.073,.105,1.906,stone)
      g.box(0,.038,.502,3.418,.107,.897,C.stone,K.paving)
      g.collider(0,0,.073,2.969,2.834,.301,'wall')
      city.lamp(g,0,2.37,.696,1.233)
      plant(g,-1.988,0,.712,.334,0x788595)
    }else if(k%2===0&&len>3.6){
      drain(g,len/2-.452,h)
      if(k===2&&style===1){
        for(let j=1;j<levels-1;j++)utility(a.at(-.395,bottom+j*ht-.71,.41))
      }
    }
  })
  const r=f.at(0,h+.166,0)
  r.block(-1.244,0,-1.567,3.261,2.38,2.216,stone,K.plaster)
  r.box(-1.244,2.361,-1.567,3.509,.212,2.404,0xb9bfc4)
  r.box(-1.166,.015,-.419,1.117,2.09,.083,frame)
  warehouse(city,f,w,d,h,style)
  r.post(1.441,0,-1.692,.113,3.935,frame,7)
  for(let j=0;j<3;j++)mid.box(1.441,h+2.94+.362*j,-1.692,1.47-.242*j,.053,.062,0x647181)
  if(style===1){
    r.post(2.14,.062,.205,.741,1.624,0xbdc6c8,10)
    r.disc(2.14,0,.205,.75,1.76)
    for(let j=0;j<3;j++)r.detail(1).post(2.14,.216+.573*j,.205,.76,.084,frame,10)
    r.post(2.14,1.68,.205,.773,.339,stone,10,0,.168)
  }
}

export function shop(city:City,g:Build,w:number,d:number,tall:boolean,kind:number){
  const title=['南埠书局','雨伞铺','河鲜坊'][kind]
  const color=[0x8a6650,0x9e403a,0x155974,0x577f80,0x497b65][kind]
  const pale=kind===0?0xfff0d5:0xece6de
  const h=tall?7.469:4.164
  g.block(0,.018,-.35,w,h,d-.70,pale,K.plaster)
  g.collider(0,.016,d/2-.371,w,3.616,.712,'wall')
  g.box(0,.033,0,w+.182,.374,d+.142,0x666775,K.brick)
  g.box(0,.391,0,w+.193,.121,d+.16,timber,K.wood)
  if(tall){
    g.box(0,3.76,0,w+.371,.427,d+.311,timber,K.wood)
    g.box(0,4.169,0,w+.153,.115,d+.165,0x945436,K.wood)
  }
  for(let i=0;i<4;i++){
    const len=i%2===0?w:d,depth=i%2===0?d:w
    const f=g.at(0,0,0,i*half).at(0,0,depth/2),m=f.detail(1)
    const n=Math.max(2,Math.round(len/3.49)),step=len/n
    for(let j=0;j<=n;j++){
      const u=len*(j/n-.5)
      // The lintel spans the whole showcase. Upper posts must stop here
      // instead of passing in front of the wares and the entrance.
      if(i===0&&j>0&&j<n)f.box(u,2.376,0,.218,h-2.361,.23,timber,K.wood)
      else{
        f.box(u,.086,0,.218,h-.071,.23,timber,K.wood)
        m.box(u,.077,0,.309,.321,.341,C.shade,K.stone)
      }
      if(j===n)continue
      const panel=f.at(u+step*.5,0,0)
      if(i!==0){
        if(i===2&&j===0){
          panel.box(0,.06,.086,step-.222,2.471,.122,timber,K.wood)
          for(let k=0;k<11;k++)panel.detail(2).box(0,.224+k*.185,.153,step-.404,.149,.038,0x78615a,K.wood)
          panel.box(0,2.559,.334,step+.085,.137,.732,grey.tile)
        }else{
          lattice(panel.at(0,1.24,.117),step-.579,1.423,false,timber,0x435565)
          if(i===1&&kind%2===0)blind(panel,0,2.74,.296,step-.554,.582)
        }
      }
      if(tall){
        lattice(panel.at(0,4.571,.135),step-.341,1.947,false,timber,i===0?0xffdea2:0x496279)
        if(i===0&&j%2===0)blind(panel,0,6.727,.389,step-.186,.886)
        panel.box(0,6.934,0,step,.29,.357,timber,K.wood)
      }
    }
    f.box(0,h-.43,0,len+.738,.26,.483,timber,K.wood)
    if(i===2){
      drain(f,len*.5-.468,h)
      utility(m.at(.63,2.883,.461))
    }
  }
  const f=g.at(0,0,d*.5)
  f.box(0,2.401,.053,w,.145,.248,timber,K.wood)
  f.detail(1).box(0,2.412,.175,w,.026,.038,tea.trim,K.bronze)
  f.box(0,.169,-.027,.119,2.442,.147,timber,K.wood)
  for(const a of sides){
    const len=w/2-1.17,x=a*(1.074+len*.5)
    f.box(x,.431,0,len,.246,.231,timber,K.wood)
    f.box(x,.686,0,len,.065,.529,tea.amber,K.wood)
    f.box(x,2.328,-.259,len,1.463,.588,pale,K.plaster)
    shopDisplay(f.at(x,0,-.123),kind,len-.139,a)
    lattice(f.at(x,.717,.079),len-.169,1.689,true,timber)
    f.box(1.041*a,.129,.095,.195,2.552,.246,tea.walnut,K.wood)
    f.box(.505*a,.17,-.025,.933,2.472,.096,tea.lacquer,K.wood)
    lattice(f.at(.495*a,1.083,.052),.77,1.313,false,timber,0x405968)
    wharfDoor(f,a)
    if(kind===0||kind===2){
      const hanger=f.at((w*.5-.623)*a,tall?3.368:2.891,.916)
      hanger.box(0,0,-.404,.076,.088,1.093,timber,K.wood)
      hanger.detail(2).beam([0,-.221,-.888],[0,.036,-.466],.062,.057,tea.amber,K.wood)
      hanger.detail(2).post(0,-.026,0,.054,.132,tea.trim,8,K.bronze)
      lantern(city,hanger,0,-.024,0,tall?.289:.249,0xff7845)
    }
    if(tall){
      f.detail(1).beam([a*w*.375,4.071,.153],[a*w*.375,4.66,1.076],.134,.132,timber,K.wood)
      f.box(a*w*.414,.076,.353,.197,3.596,.212,timber,K.wood)
    }
  }
  f.box(0,2.593,.217,2.169,.792,.298,tea.walnut,K.wood)
  // Open shops have one name and mounting frame, supplied by shopfronts.
  if(title){
    const label=f.at(0,tall?0:.452,tall?0:1.092)
    label.box(0,2.562,.394,2.511,.848,.159,timber,K.wood)
    label.sign(0,2.623,.481,2.346,.736,title,C.milk,color,kind===0?'modern':'plaque')
    if(!tall)for(const x of [-.91,.91])f.beam([x,3.613,.092],[x,3.295,1.486],.081,.073,timber,K.wood)
  }
  city.lamp(f,0,2.371,.813,1.233)
  if(tall){
    leanRoof(f,w+1.879,1.586,3.955,.399,grey.tile)
    f.box(0,4.204,.416,w+.501,.177,1.214,timber,K.wood)
    railing(f,[-w*.5,.947],[w*.5,.947],4.341,'dark',true)
    f.collider(0,4.196,.453,w+.373,.186,1.16,'platform','wood')
  }else{
    const shade=f.at(0,3.414,.095)
    const n=kind===1?9:7
    for(let j=0;j<n;j++){
      const l=(w-.49)*(j/n-.5),r=l+(w-.49)/n,v=j%3===1?tint(color,1.37):color
      // The canvas panels sag between struts. The contrast binding and
      // scalloped hem share wind weights, so neither can tear off in a gust.
      const top=(u:number,t:number):Pt=>[l+(r-l)*u,-t*.537-.051*sin(t*PI)*(.35+.65*sin(u*PI)),1.24*t]
      for(let i=0;i<4;i++)for(let m=0;m<2;m++){
        const a=i/4,b=(i+1)/4
        shade.quad(top(m/2,a),top(m/2,b),top((m+1)/2,b),top((m+1)/2,a),v,K.cloth)
      }
      const edge=(u:number,row:number):Pt=>[l+.009+(r-l-.018)*u,
        -.537-row*(.231+.107*sin(u*PI)**.674),1.246]
      for(let i=0;i<7;i++){
        const a=i/7,b=(i+1)/7
        for(const [lo,hi,hue]of [[0,.761,v],[.761,.838,tea.canvas],[.838,1,v]]){
          shade.quad(edge(a,hi),edge(b,hi),edge(b,lo),edge(a,lo),hue,K.flag,
            [[a,1-hi],[b,1-hi],[b,1-lo],[a,1-lo]])
        }
      }
      for(const a of [l+.044,r-.044]){
        shade.detail(2).tube([a,-.561,1.218],[a,-.561,1.267],.021,.017,0xa87b45,6,K.bronze)
      }
    }
    shade.box(0,-.552,1.236,w-.235,.06,.072,tea.amber)
    for(const s of sides)shade.beam([s*(w/2-.33),-.742,.027],[s*(w/2-.33),-.535,1.206],.055,.063,timber)
  }
  roof(g,0,h,0,w+2.11,d+2.151,tall?3.116:2.26,grey,.818,.493)
  plant(f,-w*.5+.54,0,.756,.271,0x668b81)
  if(kind===1){
    const sign=f.at(w/2-.04,0,.741,half)
    sign.box(0,1.835,0,1.604,.651,.114,timber,K.wood)
    sign.box(0,2.611,0,1.779,.082,.104,tea.walnut,K.lacquer)
    sign.detail(2).beam([.703,3.027,0],[.18,2.642,0],.073,.071,tea.trim,K.bronze)
    for(const x of [-.541,.541])sign.detail(1).post(x,2.47,0,.027,.157,tea.trim,7,K.bronze)
    for(const s of sides)sign.at(0,0,0,s===1?0:PI).sign(0,1.871,.063,1.448,.57,title,C.milk,color,'plaque')
  }
  shopFinish(g,w,d,tall,kind)
}
