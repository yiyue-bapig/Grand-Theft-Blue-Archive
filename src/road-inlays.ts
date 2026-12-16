import type { Street } from './city'
import { Build, K, along } from './geometry'
import { abs, cos, sin, hypot, half, PI, TAU, mix, tint, type XZ, type Pt } from './math'

const iron=0x465158, bronze=0xb0905b, brass=0xd1b379, slate=0x3a454e, coldSteel=0x89979a
const signs=[-1,1]

// A cast top frame around slots, with bevelled bars. The pan is below the
// crowns of the bars and the slots run across the direction of wheel travel.
function inlet(g:Build,lip=.035){
  const d=g.detail(2)
  g.box(0,-.012,0,1.026,.025,.348,iron,K.panel)
  g.flat(0,.016,0,.932,.289,0x1c292e,K.rubber)
  for(const s of signs){
    d.box(0,.009,.156*s,.973,lip-.013,.027,coldSteel,K.panel)
    d.flat(s*.484,.019,0,.023,.115,bronze,K.bronze)
  }
  for(let j=-6;j<=6;j++){
    const x=j*.069
    d.quad([x-.022,.018,-.144],[x-.022,.018,.144],[x-.013,lip,.144],[x-.013,lip,-.144],iron,K.panel)
    d.quad([x-.013,lip,-.144],[x-.013,lip,.144],[x+.013,lip,.144],[x+.013,lip,-.144],coldSteel,K.panel)
    d.quad([x+.013,lip,-.144],[x+.013,lip,.144],[x+.022,.018,.144],[x+.022,.018,-.144],slate,K.panel)
  }
}

// Two concentric seats and an eight-leaf relief cast into the inspection lid.
function hatch(g:Build,scale=1){
  const d=g.detail(2)
  const point=(a:number,r:number,y:number):Pt=>[r*cos(a),y*scale,r*sin(a)]
  for(let j=0;j<32;j++){
    const a=j*TAU/32,b=(j+1)*TAU/32
    const seat=(r:number,y:number,s:number,h:number,col:number)=>
      g.quad(point(a,r,y),point(b,r,y),point(b,s,h),point(a,s,h),col,K.panel)
    seat(.455,.008,.428,.021,0x343d42)
    seat(.428,.021,.389,.021,coldSteel)
    seat(.389,.021,.365,.015,0x202c34)
    g.tri(point(a,.365,.015),point(b,.365,.015),[0,.015*scale,0],0x474f53,K.panel)
  }
  for(let j=0;j<8;j++){
    const f=d.at(0,0,0,j*PI/4)
    f.quad([0,.02*scale,.087],[-.064,.02*scale,.211],[0,.026*scale,.304],[.064,.02*scale,.211],0x848e8d,K.panel)
    f.tri([0,.027*scale,.265],[-.019,.027*scale,.208],[.019,.027*scale,.208],0x38464c,K.panel)
    const n=f.at(0,0,0,PI/8)
    n.flat(0,.021*scale,.234,.021,.184,0x777f7f,K.panel)
    n.flat(0,.026*scale,.326,.038,.024,0x2a333a,K.panel)
    if(j%2===1)f.flat(0,.027*scale,.407,.036,.023,brass,K.bronze)
  }
  d.post(0,.012*scale,0,.088,.014*scale,bronze,8,K.bronze)
  d.at(0,0,0,PI/4).flat(0,.031*scale,0,.093,.093,0x324c51,K.enamel)
}

function lens(g:Build){
  g.flat(0,.003,0,.234,.113,0x31383e,K.rubber)
  const p=(x:number,y:number,z:number):Pt=>[x,y,z]
  for(const s of signs){
    g.quad(p(.101*s,.004,-.044),p(.101*s,.004,.044),p(.048*s,.034,.044),p(.048*s,.034,-.044),0xffcd76,K.lamp)
    g.quad(p(-.101,.004,.046*s),p(.101,.004,.046*s),p(.048,.034,.046*s),p(-.048,.034,.046*s),iron,K.panel)
  }
  g.flat(0,.034,0,.096,.092,0x9b9d91,K.panel)
}

type Edges={left:XZ[],right:XZ[]}
const crossings=[
  [[-86,-32,half],[-118,12,0]],
  [[-41,-64,0],[0,-64,0],[68,-64,0]],
  [[133,-33,half],[170,44,0]]
]
export function nearCrossing(index:number,x:number,z:number,r=3.55){
  return crossings[index].some(([p,q])=>hypot(p-x,q-z)<r)
}
// Interpolate the actual mitres returned by strip(), not a parallel chord.
// All bevels end at exactly the same cross section on both sides of a bend.
export function shoulders(g:Build,road:Street,index:number,y:number,rim:Edges,shoulder:Edges){
  const {points,loop}=road,avenue=index===1,east=index===2
  const d=g.detail(1),n=d.detail(2)
  const stone=east?0x979ea5:avenue?0xd5d2c8:0xbfbdaf
  const bed=east?0x666d78:avenue?0x9c9e9e:0x878d8d
  let length=0,serial=0,cover=11.6,lead=1
  const grate=[6.5,17.4],stud=[1.4,4.55],clasp=[3.4,6.7]
  along(points,(a,b,i)=>{
    const j=(i+1)%points.length,l=hypot(b[0]-a[0],b[1]-a[1])
    if(l<.001)return
    const c=points[(i-1+points.length)%points.length]
    const turn=abs((a[0]-c[0])*(b[1]-a[1])-(a[1]-c[1])*(b[0]-a[0]))/l/(hypot(a[0]-c[0],a[1]-c[1])||1)
    const pieces=Math.ceil(l/2.1)
    for(let step=0;step<pieces;step++){
      const t=step/pieces,u=(step+1)/pieces,f=(t+u)/2
      const x=mix(a[0],b[0],f),z=mix(a[1],b[1],f),m=length+f*l
      const cross=nearCrossing(index,x,z,3.45)
      const tee=avenue?(x< -80.7||x>127.5):abs(z+64)<6.7&&(abs(x+86)<13||abs(x-133)<8)
      const wood=index===0&&x> -185&&x< -153&&abs(x-z+126)<2.6
      if(wood||tee)continue
      // The shoulders drop gently at zebra crossings. Adjacent cut stones
      // share a height at each joint, including the transition to the ramp.
      const height=(s:number)=>nearCrossing(index,mix(a[0],b[0],s),mix(a[1],b[1],s),2.36)?.012:.043
      const h0=height(t),h1=height(u)
      for(let k=0;k<2;k++){
        const edge=k?rim.left:rim.right,outer=k?shoulder.left:shoulder.right
        const pos=(s:number,w:number,h:number):Pt=>{
          const at=(v:number,axis:number)=>mix(edge[v][axis],outer[v][axis],w/.82)
          const rise=h===.043?mix(h0,h1,(s-t)/(u-t)):h
          return [mix(at(i,0),at(j,0),s),y+rise,mix(at(i,1),at(j,1),s)]
        }
        const span=(w:number,h:number,r:number,v:number,col:number,kind:number=K.ashlar,seam=false)=>{
          const left=t+(seam?.009/l:0),right=u-(seam?.009/l:0)
          const lo=k?right:left,hi=k?left:right
          d.quad(pos(lo,w,h),pos(lo,r,v),pos(hi,r,v),pos(hi,w,h),col,kind,
            [[0,0],[0,r-w],[l*(u-t),r-w],[l*(u-t),0]])
        }
        // Across the boulevard the existing drain frames are 431 mm wide.
        const start=avenue?.172:.122,end=avenue?.662:.526
        const base=tint(stone,.967+.03*sin(serial*18.79+k))
        span(start-.024,-.009,end+.035,-.009,slate,K.rubber)
        span(start,.004,end,.004,tint(bed,.99+.035*cos(serial*6.94)),K.ashlar,true)
        const top=.043
        span(end+.024,-.009,end+.072,top,tint(base,.84))
        span(end+.072,top,.821,top,base,K.ashlar,true)
        span(.821,top,.867,-.061,tint(base,.74))
        const [xx,,zz]=pos(f,(start+end)*.5,0)
        const [p,,q]=pos(t,(start+end)*.5,0),[r,,s]=pos(u,(start+end)*.5,0)
        const yaw=-Math.atan2(s-q,r-p)
        if(cross)continue
        if(!avenue&&m>=grate[k]){
          inlet(d.at(xx,y+.004,zz,yaw))
          grate[k]=m+15.4+1.4*cos(m)
        }
        if(m>=clasp[k]){
          const [cx,,cz]=pos(f,(.821+end+.072)/2,0)
          const key=n.at(cx,y+top,cz,yaw)
          const depth=.821-end-.072
          key.flat(0,.004,0,.239,depth,iron,K.panel)
          key.flat(0,.008,0,.148,depth*.94,bronze,K.bronze)
          for(const sign of signs)key.flat(.046*sign,.012,0,.023,.03,slate,K.panel)
          clasp[k]=m+8
        }
        if(!avenue&&m>=stud[k]){
          const [px,,pz]=pos(f,-.116,0)
          lens(n.at(px,y+.009,pz,yaw))
          stud[k]=m+(turn>.074?3.45:7.35)
        }
      }
      if(!avenue&&!cross&&m>cover&&turn<.079){
        const [f]=d.span(a,b,y)
        hatch(f.at((t+u-1)*l/2,0,lead*2.74))
        cover=m+41+5*sin(m)
        lead=-lead
      }
      serial++
    }
    length+=l
  },loop)
}

// Rubber seating, interlocking fingers and paired brass hold-downs.
function expansion(g:Build,width:number){
  const n=g.detail(2)
  g.flat(0,0,0,.278,width,0x2e3941,K.rubber)
  const count=Math.round(width/.161),gap=width/count
  for(const side of signs){
    g.flat(side*.095,.006,0,.068,width,coldSteel,K.panel)
    for(let i=0;i<count;i++){
      const z=-width/2+gap*(i+.5)
      n.flat(side*.025,.009,z+gap*.241*side,.098,gap*.438,0x818e8f,K.panel)
      if(i%5===2)n.flat(.098*side,.012,z,.042,.054,brass,K.bronze)
    }
  }
}

// Pressed warning tiles at the lowered kerb. The existing east-district
// crossings use their own striped thresholds and illuminated poles.
function tactile(g:Build){
  const d=g.detail(2)
  g.box(0,-.009,0,2.487,.026,.397,0x816f50,K.ashlar)
  for(let i=-1;i<=1;i++){
    const f=d.at(i*.823,.022,0)
    f.flat(0,0,0,.809,.373,0xe1b663,K.carving)
    for(const side of signs)for(let j=-3;j<=3;j++){
      const x=j*.112,z=side*.084
      // A pressed dome catches both a golden rim and a darker forward face.
      for(let k=0;k<5;k++){
        const a=k*TAU/5,b=(k+1)*TAU/5
        f.tri([x,.018,z],[x+.036*cos(b),0,z+.036*sin(b)],[x+.036*cos(a),0,z+.036*sin(a)],0xf4c873,K.carving)
      }
    }
  }
}

function crossing(g:Build,index:number){
  const y=.055+.012*index
  const f=g.at(0,y+.021)
  for(let i=-4;i<5;i++)f.flat(0,0,i*.85,2.75,.419,0xf1eee2,K.line)
  for(const s of signs){
    const approach=f.at(0,0,0,s<0?PI:0)
    approach.flat(-2,0,1.87,.14,3.47,0xe9e6d9,K.line)
    const arrow=approach.detail(1).at(-7.15,0,1.82)
    arrow.plate([[-1.16,-.082],[.19,-.082],[-.107,-.349],[.231,-.349],[1.127,0],
      [.231,.349],[-.107,.349],[.19,.082],[-1.16,.082]],0,0xeae8dd,K.line)
    if(index!==2)tactile(g.detail(1).at(0,0,s*5.47))
  }
}

export function streetHardware(g:Build){
  const d=g.detail(1)
  for(const [i,list] of crossings.entries())for(const [x,z,yaw]of list)crossing(g.at(x,0,z,yaw),i)
  for(const x of [108.2,121.5])expansion(d.at(x,.098,-64),7.77)
  // Old port delivery streets are outside the car circuits.
  for(const [start,end] of [[-149.03,-123.86],[-113.72,-87.43]])for(const s of signs){
    const f=d.at((start+end)/2,.060,38.489+s*3.324)
    const length=end-start,count=Math.ceil(length/2.08),pitch=length/count
    f.flat(0,0,0,length,.063,0xe7dfc7,K.line)
    const curb=f.at(0,-.010,.267*s)
    for(let i=0;i<count;i++){
      const a=curb.at((i+.5)*pitch-length/2)
      a.box(0,-.05,0,pitch-.018,.053,.203,i%2?0xbcbebc:0xc5c6bf,K.ashlar)
      a.flat(-.92,.006,0,.074,.195,0x6a7374,K.panel)
    }
    for(const j of signs)inlet(f.at(j*length*.248,-.016,-.299*s),.022)
  }
  for(const [x,z,h] of [[-145.824,37.1,.057],[-109.61,40.13,.057],[-117.01,47.99,.083]])hatch(d.at(x,h,z),.34)
  for(const z of [20.39,26.37,44.42,51.61]){
    for(const s of signs)inlet(d.at(-118.791+s*3.592,.070,z,half),.022)
  }
}
