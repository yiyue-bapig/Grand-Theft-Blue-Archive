import {K,type Build} from './geometry'
import {PI,TAU,abs,cos,mix,sin,smooth,type Pt} from './math'
import {turn,rosette} from './ornament'
import {teapot} from './regions/harborTools'
import {latestPainting} from './leisure-records'
import {inkColors,prismColor,teaHues} from './leisure-garden'
import {Place,ink,jade,cream,red,gold,bronze,cedar,walnut,pair,circle,colorize,plaque,desk,handwheel,type Animate} from './leisure-parts'

export const blooms=[[.204,.048],[.119,-.097],[.025,.118],[-.093,.023],[-.187,-.097]]
export function easel(site:Place):Animate{
  let saved=latestPainting()
  site.part(g=>{
    for(const s of pair){
      g.beam([s*.341,.015,.57],[s*.089,1.582,.646],.044,.05,cedar,K.wood)
      g.bevel(s*.337,0,.569,.076,.073,.066,walnut,K.rubber,.011)
    }
    g.beam([0,0,1.149],[0,1.561,.645],.052,.057,cedar,K.wood)
    g.bevel(0,.82,.607,.921,.059,.241,walnut,K.wood,.017)
    g.bevel(0,.873,.621,.864,.642,.091,cedar,K.wood,.015)
    g.bevel(0,.901,.571,.82,.59,.022,0xe2cba6,K.cloth,.009)
    g.bevel(0,.914,.559,.776,.56,.009,0xfff2d3,K.plain,.003)
    g.bevel(0,1.454,.562,.153,.088,.049,gold,K.bronze,.008)
    g.bevel(.316,1.31,.547,.042,.086,.009,red,K.lacquer,.003)
    g.at(.316,1.312,.541,PI).sign(0,.002,0,.036,.075,'梅',cream,red,'text')
    const twig=(x:number,y:number,u:number,v:number,w:number)=>{
      g.tube([x,1.194+y,.55],[u,1.194+v,.55],w,w*.47,0x463837,5)
    }
    twig(.355,-.231,.171,-.061,.016);twig(.171,-.061,-.065,.026,.011)
    twig(-.065,.026,-.257,.043,.007);twig(-.143,.035,-.23,-.158,.006)
    twig(-.226,.04,-.315,.12,.004);twig(.178,-.061,.23,.121,.008)
    twig(.129,-.04,.113,-.113,.009);twig(.068,-.028,-.023,.209,.006)
    twig(.01,.113,.116,.169,.004);twig(-.065,.024,-.147,.139,.004)
    for(let i=0;i<4;i++){
      const x=i*.098-.15
      g.oval(x,.88,.525,.037,.017,.025,inkColors[i%4],K.enamel)
    }
  },0,0,0,true)
  site.solid(0,.828,.834,1.514,.539)
  const flowers=blooms.map(([x,y],i)=>{
    const blossom=site.part(g=>{
      for(let j=0;j<5;j++){
        const a=j*TAU/5+i*.667
        g.oval(.032*cos(a),.032*sin(a),0,.031,.032,.008,red,K.plain,11,6,.081)
      }
    },x,1.194+y,.529)
    const heart=site.part(g=>{
      for(let j=0;j<8;j++){
        const a=TAU*j/8
        g.rod([0,0,0],[.019*cos(a),.019*sin(a),-.007],.0017,walnut)
        g.oval(.019*cos(a),.019*sin(a),-.008,.003,.003,.003,gold,K.gold,5,3)
      }
    },x,1.194+y,.517)
    return {blossom,heart,dye:colorize(blossom)}
  })
  const seal=site.part(g=>circle(g,.063,.004,gold,K.gold))
  seal.rotation.x=-PI/2
  return (round,t)=>{
    const r=round?.id==='paint'?round:null
    if(r?.finished)saved=r.colors
    const colors=r?r.colors:saved.length?saved:[0,0,1,0,0]
    flowers.forEach(({blossom,heart,dye},i)=>{
      const f=colors[i]!==undefined?1:r?.turn===i?r.stroke:0
      blossom.visible=heart.visible=f>.01
      if(f>.01){
        dye(inkColors[colors[i]??r?.color??0])
        blossom.scale.setScalar(f)
        heart.scale.setScalar(f)
      }
    })
    seal.visible=!!r&&!r.finished&&r.phase!==2
    if(r&&seal.visible){
      const [x,y]=blooms[r.turn]
      seal.position.set(x,1.194+y,.513)
      seal.scale.setScalar(1+.087*sin(t*5.2))
    }
  }
}

export function prism(site:Place):Animate{
  site.part(g=>{
    desk(g,1.879,.932)
    g.bevel(0,.831,0,1.798,.064,.842,ink,K.enamel,.019)
    g.bevel(0,.859,.276,1.641,.159,.189,bronze,K.bronze,.013)
    plaque(g,0,.483,-.393,.833,.258,'三色棱镜')
    for(const s of pair){
      g.post(.665*s,.88,.252,.049,.894,bronze,12,K.bronze)
      g.post(.665*s,1.758,.252,.084,.068,gold,10,K.gold)
      g.oval(.665*s,1.845,.252,.067,.088,.067,0x57d5d5,K.lamp)
      g.rod([.665*s,1.793,.25],[0,1.793,.25],.033,cedar,K.lacquer)
      for(const y of [1.2,1.356,1.505])g.rod([.665*s,y,.25],[.493*s,y,.25],.014,gold,K.bronze)
    }
    for(let i=0;i<3;i++){
      const x=(1-i)*.26
      g.post(x,.891,-.255,.109,.068,bronze,16,K.bronze)
      g.post(x,.951,-.255,.091,.034,jade,16,K.enamel)
      for(const s of pair)g.post(x+.077*s,.974,-.255,.009,.232,gold,8,K.bronze)
      for(let j=0;j<4;j++)g.post(x,.981+j*.064,-.255,.086,.015,gold,14,K.gold)
    }
    turn(g.at(0,1.019,.244),[[0,.256],[.048,.29],[.129,.219],[.137,.117]],jade,K.enamel,16,8)
  },0,0,.991,true)
  site.solid(0,.99,1.862,.946,.923)
  const spin=handwheel(site,.83)
  const columns=[0xfa5940,0x63edbf,0x5daafe].map((c,i)=>site.part(g=>g.post(0,0,0,.077,.244,c,12,K.lamp),(1-i)*.26,.982,.733))
  const select=site.part(g=>circle(g,.128,.015,gold,K.lamp))
  const crystal=site.part(g=>turn(g,[[-.237,0],[-.06,.184],[.048,.173],[.247,0]],cream,K.lamp,6),0,1.434,1.233)
  const cage=site.part(g=>{
    for(let i=0;i<8;i++){
      const a=i*PI/4
      const u:Pt=[.269*sin(a),0,.269*cos(a)]
      g.rod([0,-.286,0],u,.008,gold,K.bronze)
      g.rod([0,.286,0],u,.008,gold,K.bronze)
      g.oval(...u,.018,.021,.018,0xe7a559,K.gold)
    }
  },0,1.434,1.233)
  const dye=colorize(crystal)
  return (round,t)=>{
    const r=round?.id==='prism'?round:null
    spin(r)
    select.visible=!!r
    select.position.set((1-(r?.selected??1))*.26,.986,.734)
    columns.forEach((m,i)=>m.scale.y=r?.values?.[i]!==undefined?.076+.24*r.values[i]:.61+.29*sin(t*1.8+i*3.7))
    dye(r?prismColor(r.values):0x54d7ca)
    crystal.rotation.y=-t*.94
    crystal.scale.setScalar(1+.051*sin(t*3)+.14*(1-smooth(0,.4,r?.pulse??1)))
    cage.rotation.y=t*.693+(r?.phase?smooth(.38,1.52,r.age)*TAU:0)
    cage.rotation.z=.167*sin(t*2)
  }
}

export const bellColors=[0x62cbb5,0xf4b958,0xdd7365,0x849cd5,0xae9ace]
export function wind(site:Place):Animate{
  site.part(g=>{
    for(const s of pair){
      g.post(1.012*s,0,0,.073,2.19,jade,12,K.bamboo)
      g.post(1.012*s,-.028,0,.119,.164,ink,12,K.ashlar,.104)
      for(let j=0;j<6;j++)g.post(1.012*s,.279+j*.333,0,.079,.039,0x739955,12,K.bamboo)
      g.beam([1.012*s,1.677,0],[.61*s,2.034,0],.069,.069,cedar,K.wood)
    }
    g.tube([-1.194,2.078,0],[1.194,2.078,0],.071,.063,0x91b164,12,K.bamboo)
    for(let i=-4;i<=4;i++)g.tube([i*.264,2.078,0],[i*.264+.035,2.078,0],.075,.075,bronze,12,K.bronze)
    plaque(g,0,1.951,-.087,.687,.236,'风铃')
  },0,0,1.12,true)
  site.solid(0,1.12,2.103,2.066,.126)
  const bells=bellColors.map((col,i)=>site.part(g=>{
    const h=-.26-.113*(i%2)-.031*i
    g.rod([0,.02,0],[0,h,0],.008,red,K.silk)
    turn(g.at(0,h,0),[[-.211,.123],[-.176,.109],[-.078,.107],[-.021,.073],[.006,.025]],col,K.enamel,20,5)
    g.post(0,h-.217,0,.126,.018,gold,20,K.bronze)
    g.rod([0,h-.184,0],[0,h-.455,0],.005,red,K.silk)
    g.oval(0,h-.274,0,.033,.036,.033,gold,K.gold)
    g.bevel(0,h-.677,0,.089,.265,.009,cream,K.silk,.003)
    rosette(g.at(0,h-.487,-.008,PI),col,.039)
    g.box(0,h-.672,-.006,.076,.036,.006,col,K.silk)
  },(2-i)*.354,2.048,1.119))
  return (round,t)=>{
    const r=round?.id==='chime'?round:null
    bells.forEach((bell,i)=>{
      const d=r?.strikes[i]??9
      bell.rotation.z=.073*sin(t*1.81+i*.65)+.427*Math.exp(-3.2*d)*sin(d*12)
      bell.rotation.x=.082*sin(t*2.38+i)+.31*Math.exp(-3.2*d)*sin(d*14)
    })
  }
}

function cup(g:Build){
  turn(g,[[0,.048],[.019,.062],[.036,.076],[.092,.091],[.105,.089],[.101,.079],[.089,.071],[.045,.055],[.03,0]],cream,K.enamel,18)
  g.post(0,.084,0,.093,.01,gold,18,K.bronze)
}
export function teaTable(site:Place):Animate{
  site.part(g=>{
    desk(g,1.77,.839)
    g.bevel(0,.832,0,1.431,.039,.649,0x4c776a,K.silk,.007)
    for(let i=-8;i<=8;i++)g.bevel(i*.082,.869,0,.075,.012,.618,0xbf8c58,K.wood,.003)
    for(let i=0;i<3;i++){
      const x=(1-i)*.29
      g.post(x,.883,.197,.057,.145,teaHues[i],12,K.enamel,.073)
      g.post(x,1.022,.197,.076,.027,bronze,12,K.bronze)
      g.post(x,1.049,.197,.019,.016,gold,10,K.gold)
    }
    plaque(g,0,.52,-.383,.799,.214,'松风茶席')
    // The pouring cradle rises on two brass rails. The pot pivots about
    // its shoulder while the spout comes to rest directly over the cup.
    for(const s of pair){
      const x=.29+s*.052
      g.post(x,.871,.052,.021,.419,bronze,10,K.bronze)
      g.post(x,1.274,.052,.031,.039,gold,10,K.gold)
    }
    g.bevel(.29,1.297,.052,.168,.029,.049,walnut,K.wood,.008)
    g.post(-.091,.878,-.218,.133,.018,cream,18,K.enamel)
    for(let i=0;i<3;i++)g.oval(-.526+.064*cos(i*TAU/3),.934,-.132+.066*sin(i*TAU/3),.055,.056,.053,[0xfac296,0x99b365,0xe58772][i],K.plain)
  },0,-.039,.842,true)
  site.solid(0,.846,1.768,.814,.81,-.039)
  const pot=site.part(g=>{
    teapot(g,0,0,0,PI)
    g.tube([0,.11,.105],[0,.11,.236],.015,.015,bronze,10,K.bronze)
    g.post(0,-.012,0,.105,.019,bronze,16,K.bronze)
  })
  const lift=site.part(g=>g.bevel(0,0,0,.195,.056,.061,jade,K.enamel,.013))
  const vessel=site.part(cup,-.091,.859,.625)
  const infusion=site.part(g=>g.post(0,0,0,.079,.006,cream,14,K.enamel),-.091,.952,.625)
  const dye=colorize(infusion)
  const stream=site.part(g=>g.post(0,0,0,.011,.205,0xdba343,9,K.lamp),-.091,.949,.625)
  const vapor=site.part(g=>{
    for(let i=0;i<9;i++)g.oval(.011*sin(i*1.17),.017*i,.011*cos(i*.92),.009,.015,.01,0xe3e6dc,K.plain,6,4)
  },-.091,.953,.625)
  return (round,t)=>{
    const r=round?.id==='tea'?round:null
    const u=r?.phase===3?smooth(0,.37,r.age)*(1-smooth(.68,1.03,r.age)):0
    const tilt=r?.phase===1?.14*(.72+.28*sin(t*4)):0
    pot.rotation.z=.695*u+tilt
    pot.position.set(mix(.273,.219,u),.852+.296*u+tilt,.661-.036*u)
    lift.position.set(.269,pot.position.y+.071,.891)
    stream.visible=u>.91
    vessel.visible=!(r?.phase===3&&r.age>1.372&&r.age<3.048)
    infusion.visible=!!r&&r.phase===3&&r.age>.411&&r.age<1.37
    dye(teaHues[r?.choice??0])
    vapor.visible=infusion.visible||r?.phase===2
    vapor.position.set(vapor.visible&&!infusion.visible?.273:-.091,(infusion.visible?.953:1.093)+.031*sin(t*3),.625)
    vapor.rotation.y=t*2.53
  }
}
