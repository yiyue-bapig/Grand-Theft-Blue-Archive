import type { City } from '../city'
import { Build, K } from '../geometry'
import { railing, bench, sides } from '../craft'
import { flowerbed } from '../flora'
import { sat, half, PI, cos, sin, tint } from '../math'
import { P, flower, star, pennants } from './kindergartenArt'
import { steel } from './kindergartenTech'
import { turn } from '../ornament'
import { bend, path } from './kindergartenForm'
import { scallop, windowGarden } from './kindergartenTrim'
import { artLine, bellTop, joists } from './kindergartenWalk'

const patio=4.48, shade=3.374

function stairs(g:Build,w:number,run:number,rise:number,steps:number){
  const d=g.detail(1),f=g.detail(2)
  g.incline(0,0,0,w,rise,run,0xffd788,K.wood,'wood',steps,.217)
  for(const s of sides){
    const x=(w/2-.05)*s
    const b=g.collider(x,0,0,.111,rise+.984,run,'rail','metal')
    b.cap=(u,v)=>g.y+.938+rise*sat(.5-g.local(u,v)[1]/run)
    b.camera=false
    g.beam([x,-.038,run/2],[x,rise-.039,-run/2],.147,.31,P.lemon)
    g.beam([x,.9,run/2],[x,rise+.9,-run/2],.133,.121,P.melon)
    d.beam([x,.432,run/2],[x,rise+.432,-run/2],.051,.059,P.cream)
    d.beam([x,-.177,run/2],[x,rise-.177,-run/2],.162,.076,steel.grey)
    for(let i=0;i<=steps;i++){
      const t=i/steps,y=rise*t,z=run*(.5-t)
      if(i%4===0||i===steps){
        g.post(x,y-.091,z,.065,1.082,P.snow,7)
        d.oval(x,y+.987,z,.081,.096,.081,P.lemon,K.plain,7,4)
      }else d.post(x,y+.103,z,.026,.772,P.cream,6)
      if(i!==steps){
        f.box(x-s*.173,y+rise/steps-.026,z-.009,.241,.021,.058,steel.white)
        f.box(x-s*.211,y+rise/steps+.003,z-.051,.197,.006,.038,steel.grey)
      }
    }
  }
}

function stairTower(city:City,g:Build){
  // The yellow zigzag visible on the west elevation is a real three-flight stair.
  const a=-142.063,b=-139.955,width=1.986,run=9.28,rise=4.241
  const z0=-21.675,z1=z0-run,z=(z0+z1)/2,x=(a+b)/2
  const north=z1-2.27,south=z0+2.27
  for(let i=0;i<3;i++){
    const h=.064+i*rise,flip=i%2===1,t=flip?south:north
    stairs(g.at(flip?b:a,h,z,flip?PI:0),width,run,rise,24)
    const l=g.at(x,h+rise,t+(flip?-1.135:1.135))
    joists(l,flip)
    l.block(0,-.199,0,4.085,.199,2.28,P.beech,K.wood,'platform','wood')
    l.box(0,-.238,0,4.159,.152,2.309,P.lemon)
    for(const j of sides)railing(l,[j*2.007,-1.13],[j*2.007,1.13],0,'pink')
    if(i!==2)railing(l,[-1.999,flip?1.074:-1.075],[1.999,flip?1.074:-1.075],0,'pink')
    if(i===2)railing(l,[.067,1.086],[1.997,1.086],0,'pink')
    if(i===1)railing(l,[-.055,-1.086],[.04,-1.086],0,'pink')
  }
  const top=.064+rise*3
  const p=g.at(x,top,north-3.287)
  p.block(0,-.269,0,4.084,.269,6.591,P.beech,K.wood,'platform','wood')
  p.box(0,-.236,0,4.164,.16,6.634,P.lemon)
  for(const s of sides)railing(p,[s*1.997,-3.285],[s*1.997,3.285],0,'pink')
  railing(p,[-1.998,-3.18],[1.998,-3.18],0,'pink')
  for(const j of sides)for(const [tz,h]of [[south-.15,.064+rise*2],[north+.213,top],[z1-.108,top],[north-6.416,top]]){
    const px=x+j*1.903
    g.block(px,0,tz,.198,h-.156,.198,steel.shell,K.panel)
    g.box(px,.025,tz,.27,.506,.27,steel.basalt)
    g.box(px,.35,tz,.275,.087,.275,steel.amber)
    for(let y=3.99;y<h;y+=4.231)g.detail(1).box(px,y,tz,.265,.184,.265,steel.grey)
  }
  for(const j of sides){
    const u=x+j*1.903
    for(let i=0;i<3;i++){
      const y=.626+i*4.153
      const from=north-(i%2===0?6.415:-.212),to=north-(i%2===0?-.212:6.415)
      g.beam([u,y,from],[u,y+3.395,to],.12,.139,steel.zinc)
      g.detail(1).beam([u,y+3.524,from],[u,y+3.524,to],.092,.118,steel.grey)
    }
  }
  // High resting point, looking over the wooden causeway and west slope.
  bench(city,p,1.212,-.576,-half,2.35,true,P.timber)
  flowerbed(p,0,.002,-2.619,3.446,.817,0xffe5ae)
  pennants(p.detail(1),[-1.92,2.35,-3.081],[1.921,2.35,-3.081],.366,.301)
  for(const s of sides)p.post(s*1.921,0,-3.081,.061,2.412,P.teal,7)
  city.mark('梅花园西望台',p.p(0,0,.814),'观景')
}

function ribbons(g:Build,w:number,depth:number,steps:number){
  const d=g.detail(1)
  g.box(0,-.218,0,w,.164,depth,0xffd7b0,K.wood)
  g.collider(0,-.225,0,w,.225,depth,'roof','metal')
  const step=w/steps
  for(let i=0;i<steps;i++){
    const x=step*(i+.5)-w/2,c=i%2?0xffe9d6:0xee8b91
    // Keep the traversable surface at Y=0. Fold the apron down in front of
    // the wood fascia, with the stripes and the stitched edges in register.
    g.box(x,-.081,0,step,.081,depth,c,K.cloth)
    scallop(g.at(x,0,depth/2+.062),step,c,i%2?0xe7b092:P.cream,.387)
    if(i%2===0)d.box(x-step*.5,-.259,0,.062,.079,depth-.012,P.cream,K.wood)
    d.rod([x-step*.5,-.006,-depth/2],[x-step*.5,-.006,depth/2],.009,0xffdbba,K.cloth,5)
  }
  d.bevel(0,-.277,depth*.5-.107,w,.132,.14,0xcb7665,K.wood,.031)
  for(const j of sides)g.bevel(j*(w/2-.024),-.275,0,.102,.275,depth+.055,P.cream,K.enamel,.024)
}
function rainWalk(city:City,g:Build){
  // Travelling west across the awning reaches a gap in the high terrace rail.
  const f=g.at(-110.687,shade,-24.716)
  ribbons(f,23.366,2.756,32)
  const posts=[-121.314,-115.979,-111.891,-107.203,-102.733,-99.437]
  artLine(g.at(0,shade,-24.716),posts)
  for(const x of posts){
    const a=g.at(x,.019,-23.64)
    a.block(0,.015,0,.173,shade-.223,.173,P.rose,K.wood)
    a.box(0,.029,0,.286,.431,.286,steel.shell)
    a.box(0,.038,0,.317,.114,.317,steel.basalt)
    a.box(0,.459,0,.298,.084,.298,steel.amber)
    a.box(0,2.897,0,.271,.133,.264,steel.white)
    const d=a.detail(1)
    d.bevel(0,.524,0,.242,.099,.242,0xffdbb3,K.stone,.017)
    d.bevel(0,3.017,0,.342,.108,.331,P.peach,K.wood,.025)
    d.box(0,.638,.088,.108,2.249,.024,0xf9ada3,K.wood)
    for(const i of sides){
      bend(d,path(9,t=>[i*(.059+.597*(1-cos(half*t))),2.395+.663*sin(half*t),0]),.045,P.coral,K.enamel,7)
      d.rod([i*.173,2.79,0],[i*.173,3.104,0],.023,0xe4aa6c,K.bronze,6)
      d.rod([i*.338,2.927,0],[i*.338,3.104,0],.023,0xe4aa6c,K.bronze,6)
    }
    a.detail(1).beam([0,2.417,0],[0,3.131,-.812],.088,.125,P.coral)
  }
  f.bevel(0,-.316,1.076,23.335,.12,.17,0xd67d78,K.wood,.022)
  for(const x of [-118,-109.82,-104.87]){
    const housing=g.detail(1).at(x,2.963,-24.379)
    housing.bevel(0,.049,0,1.065,.155,.329,0x8e7065,K.enamel,.046)
    housing.bevel(0,.015,0,1.012,.083,.286,P.lemon,K.bronze,.027)
    housing.bevel(0,0,0,.951,.071,.226,0xffedc1,K.lamp,.032)
    for(const i of sides)housing.box(.348*i,-.009,0,.02,.087,.245,0xd4995e,K.bronze)
    city.lamp(g,x,2.847,-24.379,.92)
  }
  // The outer cheek of the canopy steps down in three graspable heights.
  for(let i=0;i<3;i++){
    const h=.804+i*.766,z=-18.607-i*1.888
    const d=g.at(-100.282,0,z)
    d.block(0,.033,0,2.164,h-.033,1.887,P.brick,K.brick,'platform','stone')
    d.box(0,h-.174,0,2.191,.084,1.899,P.cream)
    d.box(0,h-.091,0,2.215,.091,1.906,[P.mint,P.lemon,P.coral][i])
    for(const s of sides)d.detail(1).beam([0,h+.006,-.368],[s*.346,h+.006,.018],.111,.012,P.snow)
    for(const j of sides)star(d.detail(1).at(j*1.087,h-.435,0,j*half),0,0,.014,.215,P.lemon)
  }
  for(let i=0;i<6;i++){
    const x=-102.715-i*3.237
    for(const s of sides)g.detail(1).beam([x-.305,shade+.012,-24.695],[x+.033,shade+.012,-24.695+s*.343],.117,.015,P.cream)
  }
}

function bell(city:City,g:Build){
  bellTop(g)
  for(const s of sides){
    g.block(.677*s,0,0,.145,2.082,.15,P.teal,K.wood)
    g.box(.677*s,0,0,.212,.248,.222,P.beech)
    g.box(.677*s,1.866,0,.236,.109,.211,P.lemon)
  }
  g.box(0,2.005,0,1.91,.211,.297,P.rose,K.wood)
  g.box(0,2.137,0,1.934,.109,.338,P.coral,K.wood)
  const a=g.at(0,2,0)
  const item=city.action(g,'bell','摇响铜铃',[0,.471,.259],0,undefined,1.84)
  item.object=city.moving(a,l=>{
    l.post(0,-.247,0,.047,.271,P.wine,8)
    turn(l,[[-.587,.309],[-.554,.28],[-.526,.253],[-.478,.231],[-.301,.199],
      [-.254,.177],[-.217,.127],[-.197,.051],[-.197,.04]],0xe6a854,K.bronze,24)
    turn(l,[[-.588,.31],[-.604,.327],[-.619,.328],[-.634,.316],
      [-.634,.291],[-.625,.283],[-.573,.262],[-.516,.223],[-.391,.188],[-.301,.151],[-.276,0]],0xf6c266,K.gold,24)
    for(const [y,r] of [[-.479,.232],[-.444,.225],[-.267,.186]]){
      turn(l,[[y-.011,r],[y,r+.009],[y+.011,r-.002]],P.lemon,K.gold,20)
    }
    l.oval(0,-.663,0,.073,.099,.073,P.melon)
    l.post(0,-1.161,0,.02,.536,P.wine,6)
    l.post(0,-1.249,0,.048,.119,P.lemon,7)
    l.post(0,-1.41,0,.085,.218,P.coral,8,K.cloth,.045)
  })
  flower(g.detail(1),0,2.17,.171,.221,P.snow)
}

function terrace(city:City,g:Build){
  const h=patio
  for(const [x,z,w,d]of [[-124.197,-23.209,3.684,5.579],[-125.194,-16.364,5.688,8.13]]){
    g.block(x,h-.272,z,w,.272,d,P.beech,K.wood,'platform','wood')
    g.box(x,h-.318,z,w+.083,.201,d+.049,P.rose)
    g.box(x,h-.171,z,w+.12,.077,d+.089,P.cream)
    for(let i=0;i<Math.floor(d/.339);i++)g.detail(1).flat(x,h+.004,z-d*.5+i*.339,w,.009,P.timber)
  }
  const f=g.at(0,h)
  railing(f,[-122.383,-23.35],[-122.383,-12.397],0,'pink')
  railing(f,[-127.921,-12.405],[-125.818,-12.405],0,'pink')
  railing(f,[-122.934,-12.405],[-122.38,-12.405],0,'pink')
  for(const [i,z] of [-13.771,-16.506,-21.978].entries()){
    const garden=f.at(-122.322,.376,z,half)
    windowGarden(garden,1.856,i+1)
    for(const s of sides){
      const a=garden.detail(2).at(s*.64)
      bend(a,[[0,.213,.39],[0,.241,.437],[0,.345,.438],[0,.478,.164],
        [0,.514,.024],[0,.514,-.14],[0,.463,-.151],[0,.377,-.15]],.016,0x945540,K.bronze,6,false,[1,0,0])
    }
  }
  for(const z of [-12.614,-17.307,-21.897,-25.439]){
    g.block(-122.624,.009,z,.231,h-.18,.232,P.coral)
    g.box(-122.624,.064,z,.331,.434,.331,P.cream)
    g.box(-122.624,h-.482,z,.372,.178,.362,P.lemon)
    const d=g.detail(1).at(-122.624,0,z,half)
    d.bevel(0,.482,0,.384,.113,.384,0xf3b978,K.stone,.024)
    d.bevel(0,.571,0,.314,.098,.314,P.cream,K.stone,.023)
    d.bevel(0,h-.593,0,.334,.113,.334,P.cream,K.stone,.025)
    d.box(0,.68,.112,.087,h-1.299,.04,0xfca798,K.wood)
    const reach=z>-20?5.481:3.459
    d.bevel(0,h-.501,-reach/2+.104,.185,.226,reach,0xc37663,K.wood,.034)
    d.beam([0,h-1.215,-.087],[0,h-.454,-1.071],.133,.129,0xe9997c,K.wood)
    for(const s of sides){
      if((s<0&&z>-13)||(s>0&&z<-25))continue
      bend(d,path(10,t=>[s*(.081+.962*(1-cos(t*half))),h-1.342+.916*sin(t*half),0]),.061,0xffd699,K.enamel,8)
      d.rod([s*.396,h-.694,0],[s*.396,h-.365,0],.04,P.coral,K.wood,7)
    }
  }
  f.detail(1).bevel(-122.554,-.442,-19.183,.219,.192,13.515,0xd48080,K.wood,.022)
  stairs(g.at(-124.381,.063,-8.177),2.877,8.251,h-.063,24)
  bench(city,f,-127.27,-16.232,half,2.813,true,P.timber)
  bell(city,f.at(-123.363,0,-18.909,-half))
  flowerbed(f,-126.747,0,-12.945,1.712,.852,P.trim)
  flowerbed(f,-127.321,0,-19.312,1.184,1.552,P.cream)
  flowerbed(g,-123.655,.063,-16.769,1.582,3.826,P.trim)
  const b=f.at(-127.75,0,-16.503,half)
  ribbons(b.at(0,2.623,.778),4.252,1.777,10)
  for(const j of sides)b.beam([1.918*j,1.734,0],[1.918*j,2.445,1.34],.09,.09,P.rose)
  city.mark('风铃露台',f.p(-125,0,-15.8),'观景')
}

export function schoolCourse(city:City,g:Build){
  rainWalk(city,g)
  terrace(city,g)
  stairTower(city,g)
}
