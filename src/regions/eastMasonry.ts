import {Build,K} from '../geometry'
import {sides} from '../craft'
import {PI,half,TAU,cos,sin,tint,type Pt} from '../math'
import {blue,deep,gold,foil,jade,lacquer,ochre,veneer,inlay} from './eastTrim'
import {lathe,ringFace,cord,type Station} from './eastCarve'

const bronze=0xb7803f,slate=0x586678,shadow=0x303d53,joint=0x4f586b
const stone=0xb5bdc5,enamel=0x29545e,bright=0xffdd96,ash=0x8b94a1

// The plinth carries the same folded lozenge as the balustrades. Each face
// sits inside the original coping overhang and outside the pedestrian route.
function revetment(f:Build,w:number,n:number){
  const pitch=w/n,d=f.detail(1),near=f.detail(2)
  f.box(0,.683,.022,w,.107,.109,shadow,K.ashlar)
  d.box(0,.788,.061,w,.038,.071,bronze,K.bronze)
  d.box(0,2.877,.039,w,.128,.102,slate,K.ashlar)
  d.box(0,2.923,.089,w,.033,.031,stone,K.carving)
  for(let j=0;j<n;j++){
    const x=pitch*(j+.5)-w*.5
    const g=f.at(x,0,0),p=g.detail(1),m=g.detail(2)
    g.bevel(0,.843,.011,pitch-.057,2.005,.067,j%2?0x606b79:0x66717e,K.ashlar,.028)
    const rise=1.86,reach=(pitch-.498)*.5
    const cut=.213
    const perimeter:Pt[]=[
      [-reach+cut,1.849-rise*.5,.055],[reach-cut,1.849-rise*.5,.055],
      [reach,1.849-rise*.5+cut,.055],[reach,1.849+rise*.5-cut,.055],
      [reach-cut,1.849+rise*.5,.055],[-reach+cut,1.849+rise*.5,.055],
      [-reach,1.849+rise*.5-cut,.055],[-reach,1.849-rise*.5+cut,.055]
    ]
    for(let i=0;i<8;i++){
      const a=perimeter[i],b=perimeter[(i+1)%8]
      const bevel=(q:Pt):Pt=>[q[0]*.95,1.849+(q[1]-1.849)*.89,.089]
      p.quad(a,b,bevel(b),bevel(a),i===0?0x86939d:i===4?shadow:0x515d72,K.carving)
    }
    // Smooth recessed stone field with a shallow angular foliate relief.
    const face=p.at(0,1.849,.054)
    const diamond=(r:number,h:number,z:number,color:number,k:number)=>{
      face.quad([0,-h,z],[r,0,z],[0,h,z],[-r,0,z],color,k)
    }
    diamond(.741,.698,.004,0x485263,K.carving)
    diamond(.626,.595,.012,j%3===1?bronze:0x8492a1,j%3===1?K.bronze:K.ashlar)
    diamond(.556,.518,.021,j%3===1?enamel:slate,K.carving)
    for(const s of sides){
      for(const t of sides){
        const x=.124*s,y=.114*t,z=.087
        m.quad([x,1.849,z],[4.34*x,1.849+.83*y,z],[x*1.036,1.849+3.97*y,z],
          [x,1.849+1.228*y,z+.019],t>0?0x9eacb2:0x768291,K.carving)
        m.beam([.817*s,1.853,.08],[1.167*s,1.853+.321*t,.076],.029,.045,ash,K.ashlar)
        m.box(s*1.318,1.838+t*.331,.078,.329,.033,.02,ash,K.ashlar)
      }
    }
    if(j%3===1)m.tube([0,1.849,.083],[0,1.849,.123],.091,.062,bright,8,K.bronze)
    if(j>0){
      const x=-pitch*.5
      p.bevel(x,.721,.041,.237,2.169,.123,shadow,K.ashlar,.022)
      p.bevel(x,.805,.08,.158,2.004,.061,ash,K.ashlar,.018)
      m.bevel(x,2.515,.094,.255,.223,.045,bronze,K.bronze,.014)
      m.bevel(x,2.571,.113,.118,.103,.026,enamel,K.enamel,.008)
    }
  }
  for(const s of sides){
    const x=s*(w*.5-.115)
    near.bevel(x,.119,.033,.23,3.008,.133,0x8791a3,K.carving,.024)
    near.bevel(x,2.474,.094,.213,.103,.06,ochre,K.bronze,.009)
  }
}

export function podium(g:Build){
  for(const s of sides){
    revetment(g.at(12.991*s,0,26),9.184,2)
    revetment(g.at(17.6*s,0,5.5,s*half),40.874,10)
  }
  revetment(g.at(0,0,-15,PI),35.099,8)
}

// The two decorative aisles are embedded in the treads. All adjoining
// field stones terminate at the same height as the original stair solids.
export function dressedStep(f:Build,w:number,y:number,z:number,dy:number,dz:number,index:number){
  const d=f.detail(1),n=f.detail(2)
  const zf=z+dz*.5
  const accent=index===0||index===10||index===20
  // A narrow polished nose with a darker drip groove below.
  d.bevel(0,y-.037,zf-.013,w+.029,.038,.105,accent?0xc9b08a:stone,K.carving,.008)
  veneer(d,0,y-.061,zf+.014,w-.041,.01,joint,K.ashlar)
  for(const s of sides){
    // Skirt panels run to the side rail. A recessed warm slot repeats
    // only at the landings and quarter points.
    const side=f.at(s*(w*.5-.786),y,z)
    side.flat(0,.003,0,1.283,dz-.034,0x6b7684,K.tileDark)
    d.flat(s*(w*.5-1.407),y+.005,z,.045,dz-.035,ochre,K.bronze)
    veneer(d,s*(w*.5-1.407),y-dy+.017,zf+.017,.045,dy-.051,gold,K.bronze)
    if(index%4===0){
      const light=d.at(s*(w*.5-.781),y-dy+.031,zf+.018)
      light.bevel(0,0,0,.714,.084,.048,shadow,K.bronze,.016)
      light.bevel(0,.02,.024,.574,.044,.025,bright,K.lamp,.012)
      for(const t of sides)n.box(s*(w*.5-.781)+t*.221,y-.118,zf+.058,.018,.061,.018,blue,K.panel)
    }
    const x=s*2.821
    d.flat(x,y+.003,z,.447,dz-.033,0x4f6871,K.tessera)
    veneer(d,x,y-dy+.008,zf+.011,.445,dy-.053,enamel,K.enamel)
    for(const t of sides){
      d.flat(x+t*.186,y+.006,z,.024,dz-.034,gold,K.bronze)
      veneer(n,x+t*.186,y-dy+.014,zf+.019,.023,dy-.052,bronze,K.bronze)
    }
    if(index%2===0){
      n.quad([x,y+.007,z+.159],[x+.147,y+.007,z],[x,y+.007,z-.159],[x-.147,y+.007,z],gold,K.bronze)
      n.quad([x,y+.009,z+.105],[x+.098,y+.009,z],[x,y+.009,z-.105],[x-.098,y+.009,z],enamel,K.enamel)
      n.flat(x,y+.011,z,.061,.061,foil,K.bronze)
    }
  }
  const phase=index%2
  for(let j=-3;j<=3-phase;j++){
    const x=(j+phase*.5)*1.965
    if(Math.abs(Math.abs(x)-2.821)<.281)continue
    n.flat(x,y+.002,z,.014,dz-.033,joint,K.ashlar)
    veneer(n,x,y-dy+.016,zf+.01,.014,dy-.066,joint,K.ashlar)
  }
}

export function newel(g:Build,end:boolean){
  const d=g.detail(1),n=g.detail(2)
  // A carved stone collar carries a turned bronze knob with a vitreous core.
  d.bevel(0,.063,0,.362,.223,.368,stone,K.ashlar,.03)
  d.bevel(0,.275,0,.313,.095,.309,0x65727e,K.carving,.019)
  d.bevel(0,.358,0,.293,.044,.291,bronze,K.bronze,.009)
  d.bevel(0,.808,0,.294,.093,.291,stone,K.carving,.011)
  d.bevel(0,.897,0,.342,.121,.352,enamel,K.enamel,.021)
  d.bevel(0,1.007,0,.364,.058,.365,bronze,K.bronze,.012)
  const cap=d.at(0,1.052,0)
  lathe(cap,[[.137,0],[.163,.031],[.159,.071],[.11,.098],[.089,.137],[.096,.169],
    [.125,.182],[.121,.221],[.086,.229]],gold,K.bronze,10)
  cap.oval(0,.259,0,.096,end?.151:.119,.096,end?0xffcf80:jade,end?K.lamp:K.enamel,10,6)
  n.post(0,.735,0,.142,.042,bronze,8,K.bronze)
  for(let j=0;j<6;j++){
    const a=j*TAU/6
    const p=(angle:number,r:number,y:number):Pt=>[r*cos(angle),y+1.052,r*sin(angle)]
    n.quad(p(a-.511,.124,.196),p(a,.126,.159),p(a+.511,.124,.196),p(a,.1,.296),foil,K.bronze)
  }
  for(let i=0;i<4;i++){
    const a=n.at(0,.411,0,i*half)
    a.bevel(0,0,.123,.121,.311,.024,0x4c5b69,K.carving,.007)
    a.bevel(0,.037,.132,.047,.234,.019,foil,K.bronze,.007)
  }
}

// Decorative infill follows the slope of the actual stair. The open areas
// maintain visibility from street level to the forecourt and across the water.
export function railPanel(g:Build,x:number,bottom:number,start:number,height:number,dz:number){
  const d=g.detail(1),n=g.detail(2)
  const P=(u:number,v:number,dx=0):Pt=>[x+dx,bottom+height*u+v,start-dz*u]
  d.beam(P(0,.721),P(1,.721),.073,.062,0x445665,K.carving)
  d.beam(P(0,.333),P(1,.333),.076,.063,bronze,K.bronze)
  n.rod(P(0,1.017),P(1,1.017),.029,foil,K.bronze,8)
  for(const s of sides){
    const a=.5+s*.264,b=.5+s*.091
    d.beam(P(a,.415),P(a,.721),.069,.047,0x546276,K.carving)
    d.beam(P(a,.422),P(b,.422),.052,.046,gold,K.bronze)
    d.beam(P(b,.407),P(b,.628),.061,.041,bronze,K.bronze)
    d.beam(P(b,.622),P(.5,.802),.056,.052,foil,K.bronze)
    n.beam(P(.5+s*.331,.604),P(.5+s*.217,.853),.043,.035,bronze,K.bronze)
    const dx=.038*s
    d.quad(P(.5,.326,dx),P(.676,.536,dx),P(.5,.744,dx),P(.324,.536,dx),bronze,K.bronze)
    d.quad(P(.5,.379,dx*1.17),P(.631,.536,dx*1.17),P(.5,.689,dx*1.17),P(.369,.536,dx*1.17),enamel,K.enamel)
  }
  n.tube(P(.5,.536,-.064),P(.5,.536,.064),.062,.062,gold,8,K.bronze)
}

export function gateFittings(front:Build){
  // Twin brass straps suspend the principal plaque from the lower beam.
  const f=front.at(0,0,4.612),d=f.detail(1),n=f.detail(2)
  for(const s of sides){
    const x=s*2.042
    const hook=d.at(x,7.165,.037)
    hook.bevel(0,-.129,-.01,.283,.474,.161,ochre,K.bronze,.021)
    hook.bevel(0,-.032,.072,.214,.294,.056,enamel,K.enamel,.011)
    hook.tube([0,.109,.104],[0,.109,.186],.063,.053,foil,10,K.bronze)
    ringFace(n,x,7.117,.167,.146,.161,.027,foil,16,K.bronze)
    const p=d.at(s*2.789,4.986,.114)
    for(const y of [.251,1.764]){
      p.bevel(0,y-.061,0,.31,.129,.113,bronze,K.bronze,.018)
      p.oval(s*.05,y,.071,.049,.055,.047,foil,K.bronze)
    }
    const sash=n.at(s*2.892,5.126,.033)
    sash.tube([0,.069,0],[0,-.248,0],.023,.022,rimMetal,7,K.bronze)
    sash.oval(0,-.231,0,.065,.092,.066,jade,K.enamel)
    sash.post(0,-.326,0,.072,.028,gold,8,K.bronze)
    for(let i=-2;i<=2;i++){
      const x=i*.023
      sash.tube([x*.36,-.339,0],[x,-.656+.021*Math.abs(i),.04],.011,.016,0x96372c,5,K.cloth)
    }
    const brace:Station[]=[
      [.101,.172,.062,.046],[.297,.197,.066,.066],[.504,.332,.073,.049],
      [.607,.505,.075,.056],[.523,.546,.082,.053],[.412,.468,.087,.044],[.47,.419,.078,.011]
    ]
    const bracket=front.at(s*3.433,4.797,4.202)
    cord(bracket.detail(2),brace.map(([u,v,z,t])=>[-s*u,v,z,t]),gold,K.bronze,7,3,.77)
    bracket.beam([0,.093,.007],[-s*.203,.176,.078],.08,.117,lacquer,K.lacquer)
    const band=front.at(s*3.37,0,4.118)
    d.box(x,6.976,.018,.144,.158,.154,bronze,K.bronze)
    for(const y of [1.084,3.907]){
      band.detail(1).post(0,y,0,.303,.088,bronze,16,K.bronze)
      band.detail(2).post(0,y+.081,0,.296,.036,foil,16,K.bronze)
    }
  }
}

const rimMetal=0xac713b
export function cabinetBack(g:Build){
  const d=g.detail(1),n=g.detail(2)
  const f=d.at(0,1.93,-.795)
  f.bevel(0,0,0,1.386,.718,.124,deep,K.lacquer,.029)
  inlay(f,0,.362,.071,1.32,.646,.023,bronze)
  for(let i=-3;i<=3;i++){
    const x=i*.167,y=.183-.039*(i%2)
    f.bevel(x,y,.097,.114,.284,.032,i===1||i===-2?jade:0x9d4940,K.lacquer,.016)
    n.rod([x,2.467,-.738],[x,2.467,-.641],.016,bronze,K.bronze)
    n.rod([x,2.467,-.639],[x,1.93+y+.225,-.679],.012,foil,K.gold)
    veneer(f,x,y+.153,.119,.057,.056,foil,K.bronze)
    veneer(f,x,y+.079,.119,.021,.051,tint(foil,.839),K.bronze)
  }
  for(const s of sides){
    const post=g.at(1.492*s,2.342,.79)
    const bar:Station[]=[
      [0,0,0,.024],[-s*.106,.111,.019,.037],[-s*.149,.321,.074,.052],
      [-s*.257,.467,.082,.056],[-s*.414,.517,.087,.022],[-s*.449,.631,.087,.014]
    ]
    cord(post.detail(2),bar,bronze,K.bronze,7,3)
    d.bevel(s*1.492,2.329,.79,.182,.087,.193,ochre,K.bronze,.02)
    d.bevel(s*1.492,2.566,.79,.171,.074,.181,gold,K.bronze,.021)
  }
}
