import {Build,K,along} from '../geometry'
import {C,sides,bench,lamp,festiveLine,ladder} from '../craft'
import type {City} from '../city'
import {PI,half,TAU,sin,cos,mix,random,tint,type Pt,type XZ} from '../math'
import {tearoomLand} from '../ground'
import {lilies} from '../flora'
import {curve,tea,table,jar,plant,umbrella} from './harborTools'
import {stock} from './harborFreight'
import {sampan} from './harborSampan'
import {grid,spin,sweep} from './harborForms'
import {pileFinish} from './harborBerth'

const hemp=0xd8a869
const dockWood=0x88543b

// Cast iron straps with a recessed pin follow the same pile spacing as the
// shore mesh. The bridge face and the boarding openings stay unobstructed.
function landings(g:Build){
  const iron=0x39434a,alloy=0x89908b
  along(tearoomLand,(a,b)=>{
    const [span,len]=g.span(a,b)
    const n=Math.ceil(len/4.85)
    const lip=span.detail(1),small=span.detail(2)
    lip.box(0,-.271,-.118,len,.038,.079,0x3b3030,K.wood)
    lip.box(0,-.344,-.201,len,.057,.026,0x865138,K.wood)
    lip.box(0,-.652,-.213,len,.077,.041,0x493331,K.wood)
    for(let i=0;i<n;i++){
      const x=i*len/n-len/2,worldX=span.xz(x,0)[0]
      if((Math.abs(span.z-130)<.15&&Math.abs(worldX+126)<2.47)||(Math.abs(span.z-87)<.15&&(Math.abs(worldX+108)<2.02||Math.abs(worldX+119)<3.85)))continue
      const f=lip.at(x,0,0),s=small.at(x,0,0)
      f.tube([0,.075,0],[0,.152,0],.285,.285,iron,8,K.panel,false)
      s.tube([0,.145,0],[0,.163,0],.29,.29,alloy,8,K.car,false)
      s.post(0,.291,0,.237,.009,0x9b6847,10,K.wood)
      f.tube([0,-2.978,0],[0,-2.689,0],.279,.279,0x434c45,8,K.wood,false)
      f.tube([0,-2.551,0],[0,-2.484,0],.295,.295,iron,8,K.panel,false)
      f.post(0,-.905,0,.292,.121,iron,8,K.panel)
      const plate=s.at(0,-.499,-.264,PI)
      plate.bevel(0,-.353,0,.174,.932,.063,0x4f5250,K.bronze,.014)
      for(const y of [-.279,.112,.437]){
        plate.tube([0,y,.022],[0,y,.061],.053,.046,0x855330,8,K.bronze)
        plate.tube([0,y,.059],[0,y,.084],.027,.022,alloy,6,K.car,true,false)
      }
      for(const k of sides){
        s.beam([k*.17,-1.462,.011],[k*.981,-.537,-.048],.118,.159,dockWood,K.wood)
        f.tube([.193*k,.112,-.199],[.221*k,.112,-.23],.029,.026,alloy,6,K.car)
      }
      const end=x+len/n-.684
      for(const y of [-.394,-.597])small.tube([end,y,-.202],[end,y,-.238],.028,.025,alloy,6,K.bronze)
      small.box(end-.154,-.657,-.215,.017,.336,.018,0x432e28,K.wood)
      pileFinish(f.at(0,0,0,PI),i,n)
    }
  })
}

// Keep the centre strand available in the medium distance. At close range
// two plied strands walk around that catenary with different lit shoulders.
function laidRope(d:Build,s:Build,x:number,width:number){
  const core=(t:number):Pt=>[x+width*t,.772-.864*t*(1-t),0]
  curve(d,core,8,.036,0xb28859,K.cloth,6)
  const twists=Math.max(3,Math.round(width*1.49))
  for(const sign of sides){
    const strand=(t:number):Pt=>{
      const [cx,cy]=core(t),a=TAU*twists*t
      return [cx,cy+sign*.026*cos(a),sign*.026*sin(a)]
    }
    sweep(s,strand,twists*5,.0215,sign>0?0xe2bd85:0xc69964,K.cloth,4)
  }
}

function hangPlate(g:Build,x:number){
  const q=g.at(x,0,-.681)
  q.bevel(0,-.168,0,.304,.217,.143,0x4a514f,K.panel,.021)
  for(const k of sides){
    q.box(.117*k,.047,.116,.043,.131,.337,0x484238,K.bronze)
    q.post(.117*k,.171,.041,.031,.024,0xcfad74,6,K.bronze)
  }
  q.rod([-.139,.138,-.015],[.139,.138,-.015],.036,0x9eadac,K.car,8)
  return q
}

// Clip each timber to the existing shoreline, staggering the end joints.
function deck(f:Build){
  const outline=tearoomLand.map(p=>f.local(...p)),rng=random(1966)
  function section(z:number){
    const xs:number[]=[]
    along(outline,([a,b],[u,v])=>{
      if((b<=z)!==(v<=z))xs.push(mix(a,u,(z-b)/(v-b)))
    })
    return [Math.min(...xs)+.113,Math.max(...xs)-.113]
  }
  const d=f.detail(1),s=f.detail(3)
  for(let i=-45;i<71;i++){
    const z=i*.46,w=.441,h=.016
    const [a,b]=section(z),[c,e]=section(z+w)
    if(!Number.isFinite(a)||!Number.isFinite(c))continue
    const n=Math.ceil((b-a)/4.85)
    for(let j=0;j<n;j++){
      const edge=(t:number)=>t===0||t===n?t/n:(t+(i%2===0?-.24:.24))/n
      const l=mix(a,b,edge(j)),r=mix(a,b,edge(j+1))
      const u=j===0?c:Math.max(c,Math.min(e,l))
      const v=j===n-1?e:Math.max(c,Math.min(e,r))
      const col=tint(0xa8714b,.914+rng()*.155)
      const pts:Pt[]=[[u,h,z+w-.015],[v,h,z+w-.015],[r,h,z],[l,h,z]]
      d.quad(pts[0],pts[1],pts[2],pts[3],col,K.wood,pts.map(([x,,b])=>[b,x]))
      d.quad(pts[0],pts[1],[v,.007,z+w],[u,.007,z+w],tint(col,1.06),K.wood)
      s.quad([u,.007,z+w],[v,.007,z+w],[v,.008,z+.46],[u,.008,z+.46],0x644132,K.wood)
      if(j>0){
        s.flat(l,.019,z+w/2,.013,w,0x70452e)
        s.quad([l+.012,.019,z],[l+.012,.019,z+w],[l+.025,.018,z+w],[l+.025,.018,z],0xbb8559,K.wood)
      }
      // The countersunk pins are kept off the chamfered board ends.
      if(i%2===0){
        for(const dy of [.096,.365]){
          const cx=mix(l,u,dy/w)+.094
          s.flat(cx,.018,z+dy,.037,.037,0x583b2b)
          if(j%2===1)s.post(cx,.018,z+dy,.013,.004,0x796b52,5,K.bronze)
        }
      }
    }
  }
}

function bearings(g:Build){
  const d=g.detail(1)
  d.plate(tearoomLand,-.448,0x542f29,K.wood)
  for(const z of [94.18,104.36,115.36,124.247]){
    const x0=z<100?-136.41:-138.264,x1=z<100?-97.036:z>120?-99.154:-92.691
    d.box((x0+x1)/2,-.702,z,x1-x0,.331,.37,0x583535,K.wood)
    for(let j=0;j<4;j++){
      const x=-132.873+j*10.311
      d.post(x,-5.02,z,.312,4.419,0x653e32,8,K.wood)
      d.post(x,-2.88,z,.329,.286,0x384650,8)
      for(const s of sides)d.beam([x,-2.039,z],[x+2.03*s,-.601,z],.181,.194,0x815035,K.wood)
    }
  }
}

// Each segment shares its end ring with the next, including around the bottom
// of the fenders seen by swimmers from directly below.
function floatRing(f:Build,r:number,w:number,striped=false){
  const n=striped?24:13
  if(!striped){
    grid(f,n,5,K.rubber,(i,j)=>{
      const a=i*TAU/n,b=j*TAU/5,h=r+w*cos(b)
      return [[h*cos(a),h*sin(a),w*sin(b)],[cos(a)*cos(b),sin(a)*cos(b),sin(b)],0x353947,a*r,b*w]
    })
    return
  }
  const p=(a:number,b:number):Pt=>{
    const radius=r+w*cos(b*TAU/6)
    return [radius*cos(a*TAU/n),radius*sin(a*TAU/n),w*sin(b*TAU/6)]
  }
  for(let i=0;i<n;i++){
    const color=(i+1)%6<2?0xfff7d6:0xe35530
    for(let j=0;j<6;j++)f.quad(p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1),color,K.cloth)
  }
}

function lifebuoy(g:Build,x:number,z:number,yaw:number){
  const f=g.at(x,0,z,yaw),d=f.detail(2)
  f.box(0,.112,0,.094,1.206,.119,0x3e4c5a)
  f.box(0,1.183,0,.374,.056,.146,0xeabe6c)
  const circle=(a:number,r:number):Pt=>[r*cos(a*TAU),.807+r*sin(a*TAU),.146]
  floatRing(f.detail(1).at(0,.807,.146),.315,.077,true)
  curve(d,t=>circle(t,.411-.036*cos(t*TAU*4)),32,.012,0xf1d8a2,K.wood,4)
}

// Bundled hemp wraps, sagging lines and fenders. Gaps are deliberate at all
// three boarding points, the bridge and the loading face of the wharf.
function lines(g:Build,a:XZ,b:XZ,last:boolean){
  const [f,len]=g.span(a,b),n=Math.ceil(len/3.386)
  const d=f.detail(1),s=f.detail(2)
  const hit=f.collider(0,0,0,len,.856,.157,'rail','wood')
  hit.camera=false
  for(let i=0;i<=n;i++){
    if(i===n&&!last)break
    const x=len*(i/n-.5)
    f.post(x,-.028,0,.148,.998,dockWood,8,K.wood,.129)
    d.post(x,.937,0,.153,.061,0xc08150,9,K.wood,.128)
    d.rod([x,.633,0],[x,.85,0],.153,0xb98959,K.cloth,8)
    if(i%2===0){
      sweep(s,t=>[x+.148*cos(5.97*PI*t),.856-.219*t,.148*sin(5.97*PI*t)],25,.035,hemp,K.cloth,4)
      d.rod([x,.127,0],[x,.239,0],.158,0x614330,K.bronze,8)
    }else for(let j=0;j<3;j++)s.tube([x,.644+.074*j,0],[x,.686+.074*j,0],.169,.168,hemp,8,K.cloth,false)
    if(i%2===0){
      d.beam([x,-.744,0],[x+.78,-.328,0],.144,.21,tea.walnut,K.wood)
        const hanger=s.at(x,-1.647,-.867)
        // The fender now hangs seaward of the wharf edge, lashed at both
        // shoulders to a riveted tie plate instead of vanishing below the deck.
        for(const k of sides){
          s.rod([x,.645,-.119],[x+.068*k,.164,-.705],.024,hemp,K.cloth,5)
          s.rod([x+.068*k,.164,-.705],[x+.159*k,-1.323,-.866],.023,hemp,K.cloth,5)
          hanger.tube([.159*k,.311,-.156],[.159*k,.311,.142],.032,.041,0x996c37,6,K.bronze)
        }
        floatRing(hanger,.333,.119)
        const strap=hangPlate(s,x)
        strap.box(0,.041,0,.073,.09,.086,0xa69063,K.bronze)
    }
    if(i===n)continue
    laidRope(d,s,x,len/n)
    if(i%3===1){
      curve(s,t=>[x+.101*cos(t*TAU*2),.731+.125*sin(t*TAU),.143+.058*sin(t*TAU*2)],
        16,.028,0xc49354,K.cloth)
      s.tube([x+.101,.731,.143],[x+.147,.421,.181],.033,.026,hemp,5,K.cloth)
    }
  }
}

function cargo(g:Build,x:number,z:number,yaw:number,count:number){
  const f=g.at(x,.021,z,yaw),d=f.detail(1),s=f.detail(2)
  for(let i=0;i<count;i++){
    const u=(i%3-1)*1.218,v=Math.floor(i/3)*1.063
    const h=(i%2===0?.867:1.121)
    f.bevel(u,0,v,1.081,h,.959,i%2?0xb57950:0xae6339,K.wood,.019)
    f.collider(u,0,v,1.081,h,.959,'prop','wood')
    for(const k of sides){
      d.box(u+.422*k,0,v,.081,h,1.004,tea.walnut,K.wood)
      d.box(u,(k===1?h-.102:.032),v,1.129,.064,.998,0x825035,K.wood)
      d.beam([u-.431,.086,v+.499*k],[u+.421,h-.094,v+.499*k],.061,.081,hemp,K.wood)
      s.box(u+.282*k,h-.003,v,.047,.042,.981,0x694435,K.wood)
      for(const j of sides)s.box(u+.401*k,h-.023,v+.417*j,.037,.046,.037,C.ink)
    }
    if(i===1){
      const q=f.at(u,h,v)
      curve(q.detail(2),t=>[(.123+t*.32)*cos(12*PI*t),.042,(.123+t*.32)*sin(12*PI*t)],86,.036,hemp,K.wood)
      curve(q.detail(2),t=>[.45+.231*t,.041-.724*t*t,.021-.178*t],12,.035,hemp,K.wood)
    }
  }
}

function shade(city:City,g:Build,x:number,z:number,r:number,hue:number){
  umbrella(g,x,z,r,hue,hue===tea.silk?0xfabd67:0xc5a66e,3.576)
  for(const k of sides)table(city,g,x+1.681*k,z,0,true,2,0xdb975f)
}

function restingSpot(city:City,g:Build,x:number,z:number,yaw:number){
  const f=g.at(x,.017,z,yaw)
  for(const s of sides){
    const d=f.at(s*1.166,0,0)
    spin(d,[[.195,0],[.204,.052],[.123,.112],[.097,.292],[.179,.351],[.19,.405]],tea.walnut,K.lacquer,10)
    d.detail(1).bevel(0,.018,0,.424,.079,.558,tea.cedar,K.wood,.035)
    d.detail(1).post(0,.122,0,.123,.033,tea.trim,10,K.bronze)
  }
  for(const s of sides){
    f.bevel(0,.382,s*.161,3.169,.091,.302,0xbb7045,K.wood,.026)
    for(const k of sides)f.detail(2).post(k*1.166,.471,s*.161,.023,.006,0x624534,7,K.bronze)
  }
  f.bevel(0,.199,0,2.416,.109,.103,tea.walnut,K.wood,.013)
  f.collider(0,0,0,3.17,.473,.641,'prop','wood').camera=false
  city.action(f,'sit','坐在埠头',[0,.477,.19],0,[0,0,-.919],1.977)
}

export function pier(city:City,f:Build){
  const g=city.g
  deck(f)
  bearings(g)
  landings(g)
  const rail:XZ[][]=[
    [[-137.7,94.37],[-130.7,87.41],[-123.03,87.41]],
    [[-115.09,87.41],[-110.37,87.41]],
    [[-105.69,87.41],[-104.22,87.41],[-92.41,98.23],[-92.41,114.64]],
    [[-92.41,117.31],[-92.41,118.748],[-104.22,129.61],[-107.368,129.61]],
    [[-122.971,129.61],[-117.58,129.61]],
    [[-128.91,129.61],[-134.71,129.61],[-141.53,122.88],[-139.9,110.62]],
    [[-139.188,104.495],[-137.7,94.37]]
  ]
  for(const a of rail)along(a,(p,q,i)=>lines(g,p,q,i===a.length-2),false)
  lifebuoy(g,-129.38,129.64,0)
  lifebuoy(g,-111.07,87.266,PI)
  lifebuoy(g,-92.288,114.23,half)
  lifebuoy(g,-139.881,111.037,-1.708)
  ladder(city,g,-139.89,0,107.762,-1.708)
  sampan(city,g)
  shade(city,f,-12.88,14.68,3.31,0xf7dfb2)
  shade(city,f,12.78,12.685,2.847,tea.silk)
  shade(city,f,-9.666,22.895,3.16,0xeac887)
  umbrella(f,-22.128,2.8,2.819,tea.jade)
  bench(city,f,-20.53,2.51,.71,2.497,false)
  bench(city,f,-23.96,2.602,-1.2,2.47,false)
  restingSpot(city,g,-134.671,128.006,0)
  restingSpot(city,g,-93.685,105.622,half)
  restingSpot(city,g,-120.126,128.168,0)
  restingSpot(city,g,-129.084,89.034,PI)
  // At the bridge foot, space to turn a bicycle between the two lanterns.
  for(const [x,z]of [[-114.55,89.172],[-123.23,89.29],[-129.34,128.12],[-122.939,128.34],
    [-93.74,113.87],[-109.83,88.48],[-139.97,114.24],[-137.655,103.63]])
    lamp(city,g,x,z,'paper',3.54)
  for(const [x,z,r]of [[-9.62,8.277,.507],[9.576,8.926,.444],[3.444,8.22,.307],[-13.17,-5.677,.42],
    [-3.126,-8.674,.348],[5.431,-8.84,.416],[-20.76,14.392,.395],[16.79,8.854,.419]])
    plant(f,x,.012,z,r)
  stock(f.at(-20.377,0,-2.13,.37))
  cargo(f,-21.596,8.164,.876,6)
  cargo(f,-16.023,21.872,-.288,5)
  stock(f.at(9.038,0,-11.225,-.379))
  for(let i=0;i<4;i++){
    const x=-15.33+i*.963
    const r=i%2?.378:.442
    jar(f,x,.014,6.36,r,i%2===0?0x9c5844:tea.jade)
    f.disc(x,0,6.36,r,r*2.092,'prop')
  }
  for(const [x,z]of [[-19.389,5.988],[-17.861,6.689],[5.97,18.676],[-7.364,26.128]])
    city.item('basket',f.p(x,.018,z))
  city.item('box',f.p(-20.312,.018,12.336))
  for(const [x,z]of [[-7.546,10.96],[8.517,10.983]]){
    f.post(x,0,z,.088,4.427,tea.walnut,8,K.wood)
    f.disc(x,0,z,.102,4.427,'prop','wood').camera=false
    f.post(x,4.394,z,.12,.217,tea.trim,6,K.gold,.016)
  }
  festiveLine(city,f,[-7.54,4.208,10.96],[-12.88,3.789,14.68],.291,2.288,.226)
  festiveLine(city,f,[8.53,4.231,10.98],[12.78,3.798,12.685],.194,1.93,.201)
  for(const [x,z,r,n]of [[-98,92,4.13,24],[-87.67,105.74,3.643,13],
    [-135.646,137.56,4.65,21],[-99.117,132.61,2.92,11],[-147.78,100.5,4.739,22]])lilies(g,x,z,r,n)
  city.effect('fish',[-121.11,-3.307,135.897],5,7)
  city.effect('fish',[-89.91,-3.244,108.768],6,5)
  city.effect('birds',[-134.26,2.11,124.73],5.83,4)
  city.mark('南埠码头',[-126,0,130],'码头')
  city.walk([[-119.04,66.4],[-119.04,90.32],f.xz(-8.1,-10.919),f.xz(4.602,-11.135)],2)
  city.walk([f.xz(-17.742,4.17),f.xz(-16.117,9.304),f.xz(-6.096,12.49),f.xz(3.37,14.259),f.xz(8.536,12.782)],2)
  city.frame('埠头水线',[-101.487,-1.267,139.962],[-115.789,-1.14,130.328],52)
}
