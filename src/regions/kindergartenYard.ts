import type { City } from '../city'
import { Build, K, strip, along } from '../geometry'
import { sides, bench, lamp } from '../craft'
import { shrub, flowerbed, tree, grass } from '../flora'
import { half, TAU, PI, sin, cos, ring, chaikin, corners, type XZ, type Pt } from '../math'
import { P, crayons, flower, pennants, plum } from './kindergartenArt'
import { gateBeam, gateHardware } from './kindergartenTech'
import { picketTrim, entryTrim, fountainBowl } from './kindergartenBoundary'

const outline:XZ[]=[
  [-144.47,-41.553],[-141.01,-45.548],[-98.849,-45.548],[-94.892,-41.833],
  [-94.892,-34.414],[-94.892,-29.586],[-94.892,.87],[-98.244,3.874],
  [-115.586,3.874],[-120.414,3.874],[-135.725,3.874],[-138.47,1.676],
  [-140.529,-6.23],[-142.075,-14.392],[-144.47,-20.331]
]

function pickets(g:Build,a:XZ,b:XZ){
  const [s,w]=g.span(a,b,.049)
  const n=Math.max(1,Math.round(w/2.482)),d=s.detail(1),f=s.detail(2)
  picketTrim(s,w,n)
  s.box(0,-.008,0,w,.266,.247,P.brick,K.brick)
  s.box(0,.241,0,w,.073,.277,P.cream)
  s.box(0,.897,0,w,.087,.086,P.coral)
  d.box(0,.392,0,w,.072,.088,P.coral)
  s.collider(0,0,0,w,1.09,.168,'rail','wood').camera=false
  for(let i=0;i<n;i++){
    const x=-w/2+i*w/n
    s.box(x,0,0,.188,1.218,.189,P.snow)
    d.box(x,1.137,0,.241,.112,.239,P.coral)
    f.post(x,1.231,0,.133,.118,0xffba65,4,K.plain,.019)
    for(let j=0;j<7;j++){
      const u=x+(j+1)*w/n/8
      const c=[P.snow,P.snow,0xffb3ad,0xffdb89,0x96d3c6,P.snow,P.snow][j]
      const h=.742+.113*(cos((j+1)*PI/4)+1)*.5
      // Extruded rounded palings. The arch shares the side vertices instead
      // of balancing a separate low-poly sphere on each flat board.
      const tip=h+.311
      const outline:XZ[]=[[-.066,.309],[-.066,tip],[-.046,tip+.047],[0,tip+.066],[.046,tip+.047],[.066,tip],[.066,.309]]
      const at=(n:number,z:number):Pt=>[u+outline[n][0],outline[n][1],z]
      for(let m=0;m<6;m++)d.quad(at(m,-.052),at(m,.052),at(m+1,.052),at(m+1,-.052),c,K.enamel)
      for(const s of sides){
        const z=.052*s
        for(let m=1;m<6;m++)d.tri(at(0,z),at(m,z),at(m+1,z),c,K.enamel)
      }
    }
  }
}

function gate(city:City,g:Build){
  entryTrim(g)
  const d=g.detail(1)
  for(const s of sides){
    const x=2.414*s
    g.block(x,0,0,.438,3.374,.467,P.coral,K.wood)
    gateHardware(g.at(x,0,0),s<0)
    g.post(x,3.138,0,.477,.335,P.pink,4,K.plain,.271)
    g.oval(x,3.536,0,.216,.218,.216,P.lemon)
    d.rod([x,2.214,0],[s*1.877,2.993,0],.073,P.cream)
    for(const j of sides){
      flower(d,x,2.465,.293*j,.223,P.snow)
    }
    const p=s*.831
    g.post(p,0,0,.115,.653,P.teal,9)
    g.post(p,.475,0,.122,.102,P.lemon,9)
    g.oval(p,.657,0,.12,.119,.119,P.blue)
    g.disc(p,0,0,.12,.738,'prop','metal').camera=false
    city.lamp(g,x,2.808,.368,.68)
  }
  gateBeam(g)
  g.block(0,2.981,0,4.718,.647,.303,P.teal,K.wood)
  g.box(0,2.937,0,4.549,.096,.394,P.cream)
  for(const s of sides){
    const f=g.at(0,0,0,s===1?0:PI)
    f.sign(0,2.998,.166,1.832,.593,'梅花园',P.snow,P.teal,'plate')
    for(const i of sides){
      const u=f.detail(1)
      u.box(1.33*i,3.322,.16,.738,.025,.022,P.butter,K.gold)
      u.box(1.241*i,3.251,.16,.514,.018,.022,P.butter,K.gold)
      u.oval(1.711*i,3.336,.181,.049,.049,.028,P.butter,K.gold,8,4)
    }
    f.beam([0,4.082,0],[2.322,3.619,0],.697,.129,P.coral)
    f.tri([-2.286,3.598,.127],[2.286,3.598,.127],[0,4.068,.127],P.peach)
    d.at(0,0,0,s===1?0:PI).beam([0,4.073,.364],[2.355,3.607,.364],.058,.107,P.cream)
    d.at(0,0,0,s===1?0:PI).beam([0,4.073,.364],[-2.355,3.607,.364],.058,.107,P.cream)
    f.tube([0,3.97,.128],[0,3.97,.401],.361,.436,P.wine,24,K.lacquer)
    f.tube([0,3.97,.399],[0,3.97,.438],.443,.427,0xeeb35a,24,K.gold)
    f.tube([0,3.97,.436],[0,3.97,.458],.398,.391,P.rose,24,K.enamel)
    plum(f.detail(1),0,3.97,.467,.376)
    flower(f.detail(1),-1.948,3.328,.174,.15,P.lemon,P.amber)
    flower(f.detail(1),1.948,3.328,.174,.15,P.lemon,P.amber)
  }
  const crown=g.collider(0,3.614,0,4.74,.584,.673,'roof','wood')
  crown.cap=(x,z)=>g.y+4.151-.215*Math.abs(g.local(x,z)[0])
  d.box(0,2.884,0,1.548,.067,.139,P.butter,K.lamp)
}

function track(g:Build){
  g.slab(outline,.009,.047,0xffe9d1,K.paving,'paving')
  const points=chaikin([[-138.06,-4.21],[-136.954,1.243],[-98.25,1.243],[-96.997,-.882],[-96.997,-39.46]],2)
  strip(g,points,3.446,.051,P.cream,K.line)
  const line=strip(g,points,3.038,.057,0xed709c)
  strip(g,line.left,.113,.06,0xfff6db,K.line)
  strip(g,line.right,.113,.06,0xfff6db,K.line)
  strip(g.detail(1),points,.043,.063,0xffaec3,K.line)
  for(const [x,z,angle]of [[-127.625,1.24,0],[-110.73,1.24,0],[-102.672,1.24,0],[-97.002,-6.924,half],[-97.002,-19.788,half],[-97.002,-29.101,half]]){
    const d=g.at(x,.069,z,angle).detail(1)
    for(const s of sides){
      d.flat(0,0,.732*s,.781,.091,P.cream)
      d.tri([.209,.001,.55*s],[.596,.001,.732*s],[.209,.001,.921*s],P.cream)
    }
  }
  const a=g.at(-118,.068,1.222)
  for(let i=-3;i<=3;i++)a.flat(0,0,i*.438,2.807,.225,P.snow)
  for(const s of sides){
    a.flat(1.638*s,0,0,.115,2.99,P.cream)
    g.flat(-96.919,.067,-32+s*1.611,3.221,.097,P.cream)
  }
  g.flat(-98.663,.071,-32,6.183,2.974,0xf9c3a7,K.paving)
  g.flat(-118,.058,-24.1,3.649,3.879,0xf9c3a7,K.paving)
  for(const [x,z,angle] of [[-100.996,-32,half],[-118,-24.961,0]]){
    const p=g.at(x,.079,z,angle)
    p.plate(corners(2.428,1.216,.134),0,P.teal,K.rubber)
    p.plate(corners(2.323,1.113,.098),.004,P.mint,K.rubber)
    for(const s of sides)p.plate(ring(s*.299,0,.135,12,0,.237),.009,P.snow,K.line)
  }
}

function fountain(city:City,g:Build){
  fountainBowl(g)
  g.post(0,-.023,0,1.556,.16,P.beech,20)
  g.post(0,.096,0,1.492,.235,0x55afbd,20)
  g.post(0,.314,0,1.584,.106,P.cream,20)
  g.post(0,.419,0,1.371,.006,0x67cbce,24,K.darkGlass)
  g.disc(0,0,0,1.569,.429,'prop','stone').camera=false
  g.post(0,.424,0,.219,.036,P.lemon,12,K.gold)
  const d=g.detail(1)
  for(let i=0;i<10;i++){
    const f=d.at(0,0,0,TAU*i/10)
    f.plate(ring(0,1.101,.123,12,0,.198),.431,i%2?0x8ae1cf:0xafe6cf)
    f.oval(0,.239,1.468,.062,.058,.073,P.lemon,K.plain,6,3)
  }
  city.effect('fountain',g.p(0,.458,0),1.35,32)
}

function grounds(city:City,g:Build){
  const lawn=g.at(-132.531,.05,-5.943)
  lawn.slab(corners(11.156,6.882,.971),0,.016,0x9aca67,K.lawn,'grass')
  strip(lawn,corners(11.289,7.011,1.036),.136,.027,P.cream,K.line,true)
  fountain(city,lawn.at(-.542,.018,.021))
  tree(lawn,3.88,.012,1.382,5.873,'green')
  for(const x of [-4.214,-2.901,1.496,3.121,4.468])shrub(lawn,x,.048,-2.574,.711,1.165,0x4f9963)
  bench(city,lawn,-4.282,.546,half,2.586,true,P.timber)
  grass(lawn,3.456,.017,.103,3.785,5.977,65)
  flowerbed(lawn,2.144,.026,2.749,4.766,.925,P.cream)
  city.effect('leaves',lawn.p(3.767,3,1.271),2.632,8)
  // Narrow north garden. The eaves, rear windows and utility side are reachable.
  const north=g.at(-116.627,.05,-44.281)
  north.slab(corners(34.717,1.762,.64),0,.028,0x9ec75d,K.lawn,'grass')
  for(const [x,h,kind]of [[-13.34,6.98,'green'],[-5.011,7.829,'peach'],[5.508,7.237,'green'],[14.32,5.184,'green']]as const){
    tree(north,x,.023,0,h,kind)
    shrub(north,x-1.11,.025,0,.927,.862)
    shrub(north,x+1.216,.025,0,.799,1.056,0x78b657)
  }
  grass(north,0,.023,0,33,1.559,119)
  bench(city,north,0,.212,0,2.778,true,P.beech)
  const court=g.at(-99.257,.051,-38.432)
  flowerbed(court,0,0,.073,1.712,6.223,P.cream)
  tree(court,.014,.205,.186,6.634,'peach')
  city.effect('petals',court.p(.147,4.453,.328),3.352,16)
  flowerbed(g,-99.634,.057,-27.675,2.453,2.148,P.cream)
  shrub(g,-99.647,.252,-27.715,.913,1.421)
  for(const x of [-112.164,-106.547])flowerbed(g,x,.049,-1.514,4.145,.994,P.cream)
  for(const [x,z]of [[-137.207,.137],[-120.951,3.062],[-99.702,2.854],[-95.37,-16.094],[-95.768,-36.473],[-129.493,-44.213],[-141.419,-40.524]]){
    lamp(city,g.at(0,.062),x,z,'electric',3.586)
  }
  const west=g.at(-141.033,.05,-36.016)
  flowerbed(west,0,0,0,2.565,4.722,P.cream)
  for(const s of sides)shrub(west,0,.253,s*1.334,.931,1.251)
  for(const [x,z]of [[-140.39,-14.817],[-139.621,-11.473],[-97.97,-42.292],[-103.549,-1.428]]){
    shrub(g,x,.064,z,.926,1.262,0x449164)
  }
  pennants(g.detail(1),[-112.164,2.689,-1.436],[-106.59,2.69,-1.436],.296,.367)
  for(const x of [-112.164,-106.59]){
    g.post(x,.07,-1.436,.059,2.707,P.teal,8)
    g.oval(x,2.817,-1.436,.11,.121,.109,P.lemon)
  }
}

export function schoolYard(city:City,g:Build){
  track(g)
  along(outline,(a,b,i)=>{if(i!==4&&i!==8)pickets(g,a,b)})
  gate(city,g.at(-118,.048,3.874))
  gate(city,g.at(-94.892,.048,-32,half))
  grounds(city,g)
  city.walk([[-118,6.347],[-118,.526],[-120.27,-2.87],[-120.27,-22.898],[-116.49,-22.898],[-116.49,-4.041]],2,false,.076)
  city.walk([[-93.267,-32],[-100.99,-32],[-101.016,-41.806],[-124.014,-41.849]],1,false,.062)
  city.walk([[-128.097,1.816],[-116.004,1.816],[-101.512,1.816],[-96.725,-2.1],[-96.725,-26.941]],2,false,.066)
}
