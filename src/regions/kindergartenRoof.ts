import { Build, K } from '../geometry'
import type { City } from '../city'
import { sides } from '../craft'
import { PI, TAU, half, abs, cos, sin, mix, max, sat, tint, type Pt } from '../math'
import { P, flower, star, nameBoard } from './kindergartenArt'
import { schoolWindow } from './kindergartenClass'
import { officeWindow } from './kindergartenSchool'
import { lathe, bend, path, skin } from './kindergartenForm'
import { sunblind, windowGarden } from './kindergartenTrim'
import { SchoolShell } from './kindergartenBays'
import { rake, soffit, roofEnds, rainHead, finial } from './kindergartenEaves'
import { eyebrow, stoneBase } from './kindergartenGallery'

// The low eaves break to a second, shallower plane below the capped ridge.
// Metal battens follow both planes, with light rolled folds and dark returns.
function fold(g:Build,w:number,d:number,rise:number,panels:number){
  const a=w*.5,b=d*.5,c=b*.462,h=rise*.686,detail=g.detail(1),near=g.detail(2)
  const profile=(z:number)=>z<c?mix(rise,h,z/c):mix(h,0,(z-c)/(b-c))
  const body=g.collider(0,-.213,0,w,rise+.35,d,'roof','metal')
  body.cap=(x,z)=>g.y+profile(Math.min(b,abs(g.local(x,z)[1])))+.035
  g.box(0,-.195,0,w-.092,.195,d-.113,P.cream,K.wood)
  for(const s of sides){
    // Closed gable ends are set back from the white verge.
    const x=(a-.483)*s
    const end=g.at(x,0,0,s*half)
    // The classroom wing meets the clock tower at its west gable.
    rake(end,b,c,h,rise,s>0||rise<6)
    end.quad([-b,0,0],[b,0,0],[c,h,0],[-c,h,0],P.wall)
    end.tri([-c,h,0],[c,h,0],[0,rise,0],P.wall)
    end.box(0,.024,.03,d-1.342,.161,.129,P.snow)
    for(let i=1;i<=9;i++){
      const y=.33+i*.43
      if(y>rise-.213)break
      const u=y<h?mix(b,c,y/h):mix(c,0,(y-h)/(rise-h))
      end.detail(2).box(0,y,.006,Math.max(0,u*2-.468),.027,.023,P.brick)
    }
    const z=b*s
    soffit(g.at(0,0,z,s>0?0:PI),w,rise>6?.997:1.166,rise>6?5:11,-.207,0x488b8b)
    g.box(0,-.236,z,w+.125,.266,.205,P.wine)
    g.box(0,-.078,z+s*.058,w+.176,.165,.174,P.trim)
    // The rolled zinc lip and half-round trough sit below the drip edge.
    const gutter=(x:number)=>path(10,t=>[x,-.063-.117*sin(t*PI),s*(b+.218-.107*cos(t*PI))])
    skin(detail,[gutter(-s*a),gutter(s*a)],0xc78281,K.enamel)
    detail.rod([-a,-.063,z+.324*s],[a,-.063,z+.324*s],.028,P.trim,K.enamel,8)
    detail.box(0,-.202,s*(b-.344),w,.038,.553,0xf5d5ba,K.wood)
    for(const [u,v]of [[0,c],[c,b]]){
      const y0=profile(u),y1=profile(v),z0=s*u,z1=s*v
      for(let i=0;i<panels;i++){
        const l=-a+i*w/panels,r=l+w/panels
        const tone=[0xdc7494,0xe8869d,0xdf7897,0xe67f9b][i%4]
        // A shallow pressed channel leaves a broad unbroken highlight. Each
        // pair of sheets shares one folded seam along the crown of the rib.
        const sheet=(y:number,z:number):Pt[]=>[[l,y+.029,z],[l+.046,y+.029,z],[l+.081,y+.004,z],
          [l+.123,y,z],[(l+r)*.5,y-.009,z],[r-.123,y,z],[r-.081,y+.004,z],[r-.046,y+.029,z],[r,y+.029,z]]
        const strip=[sheet(y0,z0),sheet(y1,z1)]
        skin(g,s>0?strip:strip.reverse(),(_,j)=>j===0||j===7?tint(tone,.89):tone,K.enamel)
        if(i>0){
          const q=i%2===1?detail:g
          q.rod([l,y0+.051,z0],[l,y1+.051,z1],.038,0xffdfcf,K.enamel,8)
          for(const t of [.083,.918]){
            const y=mix(y0,y1,t),z=mix(z0,z1,t)
            near.beam([l,y+.059,z],[l,y+.059+(y1-y0)*.022,z+(z1-z0)*.022],.102,.081,0xd7a595,K.bronze)
          }
        }
      }
      for(const j of sides){
        g.beam([j*a,y0,z0],[j*a,y1,z1],.174,.239,P.snow)
        g.beam([j*(a-.081),y0-.182,z0],[j*(a-.081),y1-.182,z1],.192,.124,P.rose)
        const x=j*(a-.217)
        detail.beam([x,y0-.102,z0],[x,y1-.102,z1],.46,.097,P.wine)
      }
    }
    g.box(0,h-.037,s*c,w+.087,.127,.173,P.trim)
    detail.box(0,h-.117,s*(c+.109),w,.059,.11,P.rose)
    for(let i=0;i<=panels;i++){
      const x=-a+w*i/panels
      detail.beam([x,-.402,s*(b-.915)],[x,-.207,s*(b-.154)],.117,.132,P.coral)
      near.box(x,-.206,s*(b+.125),.052,.145,.094,P.cream)
      if(i%2===0) bend(near,gutter(x),.015,0xffd899,K.gold,5,false,[1,0,0])
      detail.bevel(x,-.33,s*(b-.152),.151,.112,.199,0xf2c3ac,K.wood,.022)
    }
  }
  g.box(0,rise-.083,0,w+.31,.208,.324,P.snow)
  roofEnds(g,w,d,rise,panels)
  g.rod([-a-.156,rise+.104,0],[a+.156,rise+.104,0],.081,0xffbcd3)
  for(const j of sides)g.oval(j*(a+.139),rise+.037,0,.133,.196,.164,P.lemon)
}

function pavilionRoof(g:Build,w:number,rise:number){
  const d=g.detail(1),a=w/2
  const roof=g.collider(0,-.24,0,w,rise+.249,w,'roof','metal')
  roof.cap=(x,z)=>{
    const [u,v]=g.local(x,z)
    return g.y+.015+rise*sat(1-max(abs(u),abs(v))/a)
  }
  g.box(0,-.218,0,w,.212,w,P.wine)
  for(let j=0;j<4;j++){
    const f=g.at(0,0,0,half*j)
    soffit(f.at(0,0,a),w,.82,3,-.229,0x409294)
    f.box(0,-.147,a,w+.178,.165,.174,P.snow)
    for(let i=0;i<8;i++){
      const u=w*(i/8-.5),v=u+w/8
      f.tri([u,0,a],[v,0,a],[0,rise,0],i%2?0xde7692:0xe8809e,K.enamel)
      const h=i===0?.143:.071
      f.rod([u,.018,a],[0,rise+.019,0],h,i===0?P.snow:P.trim)
    }
  }
  g.post(0,rise-.18,0,.341,.386,P.wine,8,K.plain,.121)
  d.post(0,rise+.125,0,.136,.48,P.amber,9)
  g.oval(0,rise+.639,0,.282,.28,.282,P.lemon)
  finial(g,rise,a)
}

function clock(city:City,g:Build,r:number){
  const d=g.detail(1)
  // A turned porcelain case with a recessed face, a brass fillet and a
  // contrasting ceramic bezel. Avoid a stack of intersecting flat discs.
  lathe(g,[[1.157*r,.012],[1.159*r,.113],[1.13*r,.188],[1.09*r,.226],
    [1.058*r,.249],[1.039*r,.362],[1.006*r,.438],[.985*r,.472],[.947*r,.49],
    [.933*r,.47],[.927*r,.417],[.903*r,.385],[.883*r,.381]],
    (i,j)=>[P.wine,0xb66764,0xe8b671,P.cream,P.cream,0x286776,0x296470,0xe9c37e,0xc48a4b,0x294755,0x1b5056,0xb8864f][j],K.car,48)
  g.tube([0,0,.354],[0,0,.387],.903*r,.903*r,0xf6e5c4,48,K.lamp)
  const at=(a:number,t:number,width:number,z:number):Pt=>[r*(t*sin(a)+width*cos(a)),r*(t*cos(a)-width*sin(a)),z]
  for(let i=0;i<60;i++){
    const a=i*TAU/60
    if(i%5){
      d.quad(at(a,.796,-.006,.391),at(a,.796,.006,.391),at(a,.846,.006,.391),at(a,.846,-.006,.391),P.teal)
    }else{
      const t=i%15?.674:.592,w=i%15?.024:.045
      const fg=i%15?P.teal:P.wine
      g.quad(at(a,t,0,.398),at(a,.724,w,.398),at(a,.849,w*.816,.398),at(a,.849,-w*.816,.398),fg)
      g.tri(at(a,t,0,.398),at(a,.849,-w*.816,.398),at(a,.724,-w,.398),fg)
      d.tri(at(a,t+.037,0,.408),at(a,.802,w*.41,.41),at(a,.802,-w*.41,.41),0xe5ae5f,K.gold)
    }
  }
  // Five outlined plum petals and a stamen below each of the clock hands.
  for(let i=0;i<5;i++){
    const a=i*TAU/5
    const p=(t:number,inset:number)=>at(a,.326+(.203-inset)*cos(TAU*t),
      (.157+.036*cos(TAU*t)-inset)*sin(TAU*t),.397)
    for(let j=0;j<18;j++){
      const t=j/18,u=(j+1)/18
      d.quad(p(t,0),p(u,0),p(u,.012),p(t,.012),0xc5895d,K.gold)
    }
    d.rod(at(a,.126,0,.4),at(a,.333,0,.4),.007*r,0xbb8554,K.gold,5)
    d.tube(at(a,.333,0,.393),at(a,.333,0,.412),.024*r,.022*r,P.rose,9,K.enamel)
  }
  // Local hands read the same time as the lighting controls, even when the
  // player scrubs photo mode. Only visible hands need a transform update.
  for(const minute of [false,true]){
    const hand=city.moving(g.at(0,0,minute?.51:.451),l=>{
      const w=r*(minute?.034:.052),len=r*(minute?.753:.554)
      for(const s of sides){
        l.quad([0,-.173*r,0],[s*w*.713,.025*r,0],[s*w,.691*len,0],[0,.662*len,.039],P.navy,K.car)
        l.tri([s*w,.691*len,0],[0,.662*len,.039],[0,len,0],P.navy,K.car)
      }
      l.tri([0,.109*r,.051],[-w*.31,.639*len,.052],[w*.31,.639*len,.052],0xd4ab6c,K.gold)
      l.tube([0,-.173*r,-.01],[0,-.173*r,.042],w*.875,w*.806,P.teal,10,K.car)
    },false).children[0]
    const sync=()=>{
      const angle=-TAU*(city.studio.hour??14.6)/(minute?1:12)
      if(angle!==hand.rotation.z){
        hand.rotation.z=angle
        hand.updateMatrixWorld(true)
      }
    }
    sync()
    hand.onBeforeRender=sync
  }
  g.tube([0,0,.385],[0,0,.538],.113*r,.085*r,P.navy,20,K.car)
  g.oval(0,0,.56,.078*r,.078*r,.066*r,0xe7ae57,K.gold,14,5)
  for(const side of sides){
    const q=(x:number,y:number):Pt=>[r*x*side,r*y,.091]
    const curl:Pt[]=[q(1.019,-.098),q(1.228,-.194),q(1.481,-.166),q(1.653,-.237),
      q(1.717,-.369),q(1.689,-.495),q(1.599,-.559),q(1.515,-.523),q(1.489,-.425),q(1.544,-.361)]
    bend(d,curl,.049,0xf6ca75,K.gold,6)
    bend(d,[q(1.006,-.203),q(1.215,-.326),q(1.354,-.502),q(1.367,-.605)],.043,P.cream,K.car,6)
    star(d,r*1.366*side,-.605*r,.145,.105*r,P.lemon,.077*side)
    star(d,r*1.856*side,-.267*r,.073,.132*r,P.lemon,.175*side)
  }
}

function cornice(g:Build,w:number,d:number,y:number,base=P.coral){
  g.box(0,y,0,w+.18,.264,d+.18,base)
  g.box(0,y+.212,0,w+.352,.097,d+.352,P.snow)
  g.detail(1).box(0,y-.052,0,w+.109,.067,d+.109,P.rose)
}

function downpipe(g:Build,h:number,reach:number){
  const d=g.detail(1)
  rainHead(g,h,reach)
  d.post(0,.22,.11,.084,h-.515,P.trim,8)
  d.rod([0,h-.299,.11],[0,h+.052,.814],.087,P.trim)
  d.tube([0,.231,.109],[0,.119,.391],.089,.101,P.metal,9)
  for(let i=.578;i<h-.36;i+=2.176){
    d.post(0,i,.11,.095,.095,P.rose,9)
    d.box(0,i+.014,.012,.176,.045,.088,P.wine)
  }
}

function windowRow(shell:SchoolShell,g:Build,w:number,count:number,y:number,tall:number,shade=false,frame=P.rose){
  const spacing=w/count
  for(let i=0;i<count;i++){
    const a=g.at(-w*.5+spacing*(i+.5),y,.078)
    schoolWindow(a,spacing*.668,tall,false,i%2===0,frame,shade||tall===2.097,shell)
    if(shade){
      sunblind(a.at(0,tall),spacing*.787,i%2?0xa5d4cd:0xffe1ba)
      if(i%2===0)windowGarden(a.at(0,-.011,.026),spacing*.497,i+count)
    }else eyebrow(a,spacing*.668,tall)
  }
}

function lower(g:Build,w:number,d:number,h:number){
  const shell=new SchoolShell(g,w,d,0,h,h>10?0xffbfc0:0xffcfb8)
  g.box(0,0,0,w+.112,.978,d+.112,0xffdf8a,K.brick)
  g.box(0,.964,0,w+.176,.141,d+.176,P.cream)
  g.box(0,.059,0,w+.184,.164,d+.184,P.beech)
  for(const i of sides)for(const j of sides){
    g.box(i*(w/2-.124),.073,j*(d/2-.124),.373,h-.115,.373,P.trim,K.plaster)
  }
  cornice(g,w,d,h-.433)
  stoneBase(g,w,d,h)
  return shell
}

function longWing(city:City,g:Build){
  const top=10.662
  const shell=new SchoolShell(g,24.224,14.62,4.368,top-4.369,0xffc2bb)
  cornice(g,24.341,14.703,4.278)
  cornice(g,24.345,14.70,top-.489,P.rose)
  for(const j of sides){
    const f=g.at(0,0,7.321*j,j<0?PI:0)
    windowRow(shell,f,23.529,5,5.559,3.182,j===1,j>0?P.rose:0x347985)
    for(let i=0;i<=5;i++){
      const x=23.53*(i/5-.5)
      f.box(x,4.573,.041,.234,5.552,.125,P.trim,K.plaster)
      const pier=f.at(x,4.548,.132).detail(1)
      pier.bevel(0,.01,0,.406,.134,.211,0xffdfbd,K.stone,.028)
      pier.box(0,.143,-.012,.296,.482,.142,0xd58184,K.plaster)
      pier.bevel(0,.6,-.003,.354,.112,.192,P.cream,K.stone,.027)
      pier.box(0,.719,-.009,.091,3.766,.051,0xffedce,K.enamel)
      f.detail(1).box(x,9.529,.124,.394,.61,.221,P.coral)
      f.detail(1).box(x,9.983,.131,.522,.174,.281,P.cream)
      if(i>0&&i<5)flower(f.detail(1),x,9.155,.181,.228,P.cream)
    }
    downpipe(f.at(11.672,0,.061),top,1.142)
    if(j>0){
      f.box(0,9.153,.147,23.913,.138,.164,P.coral)
      f.box(0,9.275,.171,23.935,.196,.197,P.trim)
      f.box(0,9.446,.176,23.88,.134,.162,P.coral)
      const d=f.detail(1)
      d.rod([-11.932,9.463,.268],[11.932,9.463,.268],.035,0xffe5be,K.enamel,8)
      for(let i=0;i<5;i++){
        const bay=d.at(23.53*(i/5-.4),9.789,.04)
        for(let k=-4;k<=4;k++){
          const x=k*.361,h=.145+.105*cos(k*.687)
          bay.box(x,-h/2,0,.223,h,.087,0xd77e85,K.plaster)
          bay.box(x,.031-h/2,.046,.17,h-.052,.015,0xffc7b1,K.enamel)
        }
      }
    }
  }
  const east=g.at(12.128,0,0,half)
  windowRow(shell,east,13.798,3,5.554,3.152,true)
  shell.close()
  for(const front of [g.at(-4,4.655,7.602),east.at(-1.2,4.685,.338)]){
    nameBoard(front,'梅花园主楼',5.984,1.18)
    for(const s of sides)front.box(2.312*s,-.447,-.235,.193,.864,.298,P.timber,K.wood)
    front.collider(0,-.59,-.064,5.977,1.18,.441,'wall','wood').noClimb=true
  }
  for(const j of sides){
    east.box(j*6.929,.045,.094,.275,top-.129,.234,P.trim)
    east.box(j*6.929,.048,.164,.403,.57,.306,P.coral)
  }
  fold(g.at(0,top,0),25.882,16.613,6.877,18)
  clock(city,g.at(12.471,top+2.751,0,half),1.653)
}

function tower(city:City,g:Build){
  const w=12.4,d=22,h=15.42
  const shell=lower(g,w,d,h)
  cornice(g,w,d,4.291)
  cornice(g,w,d,9.353)
  const west=g.at(-6.215,0,0,-half),east=g.at(6.201,0,0,half)
  for(const j of sides){
    const f=g.at(0,0,j*11.014,j===1?0:PI)
    if(j<0){
      // Keep the service bay behind the distribution box solid.
      for(const x of [0,3.854]){
        const window=f.at(x,1.579,.078)
        schoolWindow(window,2.574,2.03,false,x!==0,P.teal,false,shell)
        eyebrow(window,2.574,2.03)
      }
      windowRow(shell,f,11.51,3,5.694,2.838)
    }
    windowRow(shell,f,11.591,3,10.608,2.786)
    downpipe(f.at(5.737,0,.12),h,.842)
    for(const s of sides){
      f.box(s*4.86,h-.852,.321,.262,.424,.614,P.coral)
      f.box(s*4.86,h-.444,.318,.388,.19,.779,P.cream)
    }
  }
  for(const y of [1.476,5.687,10.808]){
    windowRow(shell,west,21.403,5,y,y===1.476?2.142:2.915,false,y>10?P.rose:P.teal)
    windowRow(shell,east.at(-8.095,0,.01),4.955,1,y,y===1.476?2.195:2.972)
  }
  shell.close()
  downpipe(west.at(-10.287,0,.093),h,.962)
  // A low skirt, a glazed clerestory, and a second folded roof above the clock.
  const skirt=g.at(0,h,0,half)
  const ww=23.95,dd=14.54
  for(const j of sides){
    const f=skirt.at(0,0,0,j>0?0:PI)
    soffit(f.at(0,0,dd*.5),ww,1.054,5,-.125,P.cream)
    f.beam([0,1.685,4.875],[0,0,dd*.5],ww,.148,0xdf7996,K.enamel)
    f.box(0,-.141,dd*.5,ww+.09,.227,.19,P.trim)
    for(let i=-8;i<=8;i++)f.rod([i*ww/16,1.782,4.875],[i*ww/16,.098,dd*.5],.047,P.trim)
    const v=f.at(ww/2,0,0,half)
    v.quad([-dd/2,-.08,0],[dd/2,-.08,0],[4.898,1.744,0],[-4.898,1.744,0],P.wall)
    v.box(0,-.137,0,dd+.085,.201,.218,P.snow)
    for(const s of sides)v.beam([s*4.882,1.708,0],[s*dd/2,0,0],.147,.17,P.trim)
  }
  skirt.box(0,-.113,0,ww,.136,dd,P.cream)
  const lip=skirt.collider(0,-.173,0,ww,1.94,dd,'roof','metal')
  lip.cap=(x,z)=>h+1.745*sat((dd/2-abs(skirt.local(x,z)[1]))/2.34)
  const clerestory=new SchoolShell(skirt,ww-.096,9.777,1.612,1.772,P.coral,true)
  for(const j of sides){
    for(let i=-5;i<=5;i++)schoolWindow(skirt.at(i*2.085,2.054,j*4.913,j>0?0:PI),1.395,.873,false,false,P.cream,false,clerestory)
  }
  clerestory.close()
  fold(skirt.at(0,3.378,0),ww+1.069,12.11,5.827,18)
  for(const s of sides)clock(city,g.at(0,h+5.569,s*(ww/2+.061),s>0?0:PI),1.718)
  const pole=skirt.at(5.862,9.148,0)
  pole.post(0,0,0,.068,1.819,P.teal,9)
  pole.oval(0,1.823,0,.142,.142,.142,P.lemon)
  pole.quad([0,.798,0],[1.646,.717,0],[1.646,1.629,0],[0,1.701,0],P.coral,K.flag,[[0,1],[0,0],[1,0],[1,1]])
}

function annex(g:Build){
  const w=10.288,d=10.31,h=8.134
  const shell=lower(g,w,d,h)
  cornice(g,w,d,4.293,P.peach)
  for(const [a,b,angle]of [[0,d/2,0],[-w/2,0,-half],[w/2,0,half]]){
    const f=g.at(a,0,b,angle)
    if(a===0){
      for(const s of sides){
        const window=f.at(s*9.94/3,1.412,.078)
        schoolWindow(window,2.213,2.097,false,true,P.teal,true,shell)
        eyebrow(window,2.213,2.097)
      }
      officeWindow(f)
    }else windowRow(shell,f,9.94,3,1.412,2.097,false,P.teal)
    windowRow(shell,f,9.86,3,5.087,2.038,false,P.teal)
    if(a===0){
      for(const i of [-3,-2,2,3])flower(f.detail(1),i*1.293,.748,.134,.264,i%2?P.snow:P.pink,P.amber)
    }
  }
  shell.close()
  for(const s of sides)downpipe(g.at(4.944*s,0,d/2+.083),h,.726)
  pavilionRoof(g.at(0,h,0),11.928,5.268)
}

export function schoolRoofs(city:City,g:Build){
  longWing(city,g.at(-114,0,-33.2))
  tower(city,g.at(-132.364,0,-31.502))
  annex(g.at(-133.103,0,-15.367))
}
