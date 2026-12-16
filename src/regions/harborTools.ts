import {Build,K} from '../geometry'
import {C,sides} from '../craft'
import type {City} from '../city'
import {PI,TAU,sin,cos,tint,random,type Pt} from '../math'
import {spin,sweep,grid} from './harborForms'

export const tea={lacquer:0x71372c,walnut:0x593331,cedar:0x9f5633,amber:0xd59145,chalk:0xffedc6,
  canvas:0xf6dea0,celadon:0x86ccd0,jade:0x135954,tile:0x248466,trim:0xe2b66b,silk:0xe7473d}

export function curve(g:Build,fn:(t:number)=>Pt,count:number,r:number,col:number,kind=0,n=5){
  sweep(g,fn,count,r,col,kind,n)
}

// A woven matchstick shade. Tie cords sit on both sides of the slats.
export function blind(g:Build,x:number,y:number,z:number,w:number,h:number){
  const f=g.at(x,y,z),d=f.detail(2)
  f.detail(1).box(0,-h,0,w,h,.029,0xd8a962,K.wood)
  f.detail(1).tube([-w*.51,-h,.021],[w*.51,-h,.021],.092,.092,0xb67d46,7,K.wood)
  for(let j=0;j<h-.04;j+=.064){
    const y=-h+j+.019
    for(const sign of sides){
      const z=.021*sign
      d.quad([-w*.5,y,z],[w*.5,y,z],[w*.5,y+.023,z],[-w*.5,y+.023,z],0xb58450,K.wood)
    }
  }
  for(const a of [-.43,-.152,.152,.43]){
    d.box(w*a,-h,0,.023,h,.058,0x613c2e)
    d.box(w*a,-h-.105,.017,.06,.21,.186,0x845237)
  }
}

// The eaves over shops are lean-to tile fields, leaving the floor above clear.
export function leanRoof(g:Build,w:number,d:number,y:number,drop:number,col=tea.tile){
  const f=g.at(0,y,0),near=f.detail(2),dark=tint(col,.76)
  const p=(x:number,t:number,dy=0):Pt=>[x,dy-drop*t*(1.56-.56*t),t*d]
  for(let j=0;j<4;j++){
    const a=j/4,b=(j+1)/4,u=w/2
    const v=[p(-u,a),p(-u,b),p(u,b),p(u,a)]
    f.quad(v[0],v[1],v[2],v[3],col,K.roof,v.map(q=>[q[0]/.30,q[2]/.43]))
    f.quad(p(-u,a,-.17),p(-u,b,-.17),p(u,b,-.17),p(u,a,-.17),tea.walnut,K.wood)
    for(const s of sides){
      f.beam(p(s*u,a,-.066),p(s*u,b,-.066),.17,.23,dark)
      f.detail(1).beam(p(s*u,a,.07),p(s*u,b,.07),.11,.08,tea.trim,K.gold)
    }
  }
  f.box(0,-drop-.214,d,w+.18,.23,.231,dark)
  f.detail(1).box(0,-drop-.208,d,w+.205,.056,.25,tea.trim,K.gold)
  for(let i=-w/2+.16;i<w/2;i+=.30){
    f.detail(1).tube(p(i,.93,-.015),p(i,1+.196/d,-.04),.104,.093,col,6)
    near.tube(p(i,1+.195/d,-.04),p(i,1+.212/d,-.04),.053,.051,tea.trim,5)
  }
  for(let x=-w/2+.31;x<w/2;x+=.97)near.beam(p(x,0,-.20),p(x,1,-.193),.098,.107,tea.cedar,K.wood)
  const b=f.collider(0,-drop-.21,d*.5,w,drop+.23,d,'roof','tile')
  b.cap=(x,z)=>p(0,Math.max(0,Math.min(1,f.local(x,z)[1]/d)),f.y+.04)[1]
}

// A framed window, with a deep sill and stepped corner latticework.
export function lattice(g:Build,w:number,h:number,open=false,paint=tea.lacquer,paper=0xffdea2){
  const d=g.detail(1),m=g.detail(2)
  if(!open)g.box(0,0,0,w,h,.072,paper,paper===0xffdea2?K.lamp:K.glass)
  for(const s of sides){
    g.box(s*w*.5,-.06,0,.128,h+.15,.19,paint,K.wood)
    d.box(s*(w*.5-.16),0,0,.042,h,.142,paint,K.wood)
    const y=s===1?h:0
    g.box(0,y-.065,0,w+.21,.139,.231,paint,K.wood)
    m.box(0,y+.083*s,0,w+.14,.045,.151,tea.trim)
    d.box(0,y-.22*s-.037,0,w-.21,.074,.13,paint,K.wood)
    for(const t of sides){
      m.box(t*(w*.5-.37),s===1?h-.494:.044,0,.046,.451,.15,paint)
      m.box(t*(w*.5-.28),y-.448*s-.026,0,.55,.044,.15,paint)
    }
  }
  const n=Math.max(1,Math.round(w/(open?1.44:.65)))
  for(let j=1;j<n;j++)d.box(w*(j/n-.5),0,0,.053,h,.119,paint,K.wood)
}

export function jar(g:Build,x:number,y:number,z:number,r:number,col:number,lid=true){
  const f=g.at(x,y,z),s=f.detail(3)
  const n=r>.255?15:9
  spin(f,[[.525,0,tea.jade],[.563,.086,tea.jade],[.642,.163],[.865,.545],[.993,.973],
    [.975,1.261],[.858,1.521],[.536,1.765],[.516,1.844],[.613,1.887],[.612,1.963],[.49,1.961]],
    col,K.enamel,n,r)
  s.post(0,r*1.185,0,r*.996,r*.052,tea.trim,n,K.gold,.99*r)
  if(lid){
    spin(f,[[.644,1.927],[.673,2.001],[.49,2.113],[.163,2.137],[.127,2.264],[0,2.29]],
      tea.cedar,K.wood,n,r)
  }else f.post(0,r*1.97,0,r*.49,.006,tea.walnut,8)
}

export function plant(g:Build,x:number,y:number,z:number,r=.34,col=0x488f85){
  const f=g.at(x,y,z),d=f.detail(2)
  jar(f,0,0,0,r,col,false)
  if(r>.25)f.disc(0,0,0,r*.85,r*1.93,'prop')
  for(let i=0;i<14;i++){
    const a=i*2.398+f.z,v=i/14,dx=r*cos(a),dz=r*sin(a)
    const l=1.986-1.42*v,h=1+1.65*v+.42*sin(i*6.97)
    const q=(t:number,s:number):Pt=>{
      const rad=.091+l*t**1.52,wide=.198*s*sin(PI*t)**.71
      return [dx*rad-dz*wide,r*(1.93+h*t+.695*sin(3.73*t)+.52*Math.abs(wide)),dz*rad+dx*wide]
    }
    const col=i%3===0?0x468069:i%3===1?0x639c56:0x8ab15e
    for(const k of sides){
      const base=tint(col,.761),edge=tint(col,1.142),high=tint(col,1.119)
      d.tri(q(0,0),q(.2,k),q(.2,0),col,K.reeds,undefined,undefined,[base,high,col])
      for(let j=1;j<4;j++)d.quad(q(j/5,0),q(j/5,k),q((j+1)/5,k),q((j+1)/5,0),
        col,K.reeds,undefined,undefined,[base,edge,high,col])
      d.tri(q(.8,0),q(.8,k),q(1,0),col,K.reeds,undefined,undefined,[base,edge,high])
    }
  }
}

export function teapot(g:Build,x:number,y:number,z:number,yaw=0,col=0x9addc4){
  const f=g.at(x,y,z,yaw),s=f.detail(3)
  spin(f,[[.068,0,tea.jade],[.076,.012,tea.jade],[.102,.023],[.137,.062],[.146,.095],
    [.139,.132],[.117,.162],[.088,.178],[.089,.185,tea.jade],[.095,.188,tea.jade],
    [.107,.193],[.097,.201],[.037,.214],[.017,.216,tea.jade],[.026,.236],[.014,.248],[0,.25]],col,K.enamel,16)
  const spout=(t:number):Pt=>[.107+.137*t,.092+.101*t*t+.013*sin(t*TAU),0]
  sweep(f,spout,9,t=>.021+.036*(1-t)**2+.008*t**8,col,K.enamel,8)
  s.tube([.237,.187,0],[.245,.195,0],.027,.031,tea.trim,10,K.gold)
  s.tube([.245,.195,0],[.246,.198,0],.023,.022,0x253f38,10,K.panel)
  sweep(f,t=>[-.105-.113*sin(t*PI)**.86,.113+.068*cos(t*PI)-.019*sin(t*PI),0],
    13,t=>.013+.009*cos(t*PI)**6,col,K.enamel,6)
  s.post(0,.18,0,.092,.006,tea.trim,16,K.gold)
  for(let i=0;i<12;i++){
    const a=i*TAU/12,leaf=s.at(0,0,0,a)
    leaf.quad([0,.061,.138],[-.023,.085,.147],[0,.137,.139],[.023,.085,.147],0x296f73,K.enamel)
    leaf.tri([-.006,.077,.149],[0,.124,.145],[.007,.077,.149],tea.trim,K.gold)
  }
}

export function teaTray(g:Build,x:number,y:number,z:number,yaw=0){
  const f=g.at(x,y,z,yaw).detail(2),s=f.detail(3)
  f.bevel(0,0,0,.823,.042,.495,tea.walnut,K.wood,.017)
  f.bevel(0,.037,0,.785,.017,.451,tea.amber,K.wood,.008)
  for(let j=0;j<11;j++)s.flat(j*.064-.319,.055,0,.015,.336,0x71412f,K.wood)
  for(const a of sides)s.box(0,.041,a*.225,.776,.012,.006,tea.trim,K.gold)
  teapot(f,-.173,.056,-.018,.35)
  for(const v of sides){
    const a=.164+v*.034,b=.100*v
    const cup=f.at(a,.056,b)
    spin(cup,[[.045,0],[.076,.012],[.078,.018],[.042,.014],[.024,.014]],0x66a796,K.enamel,10)
    spin(cup,[[.025,.013,tea.jade],[.029,.028],[.045,.043],[.058,.077],[.053,.079,tea.trim],
      [.049,.067],[.042,.055]],C.milk,K.enamel,10)
    s.post(a,.116,b,.048,.004,0xab5a1b,10,K.enamel)
  }
  for(const p of sides)s.tube([.312+.018*p,.064,-.155],[.307+.018*p,.064,.165],.009,.006,tea.walnut,5,K.wood)
}

export function table(city:City,g:Build,x:number,z:number,yaw:number,round=false,seats=2,col=0xf4af68,display?:(p:Build)=>void){
  const f=g.at(x,0,z,yaw),d=f.detail(1),s=f.detail(2),w=round?1.62:2.08
  if(round){
    spin(f,[[0,.712],[.739,.712],[.794,.729],[.813,.758],[.817,.794],
      [.805,.817],[.774,.835,col],[.723,.835,col],[0,.835,col]],tea.cedar,K.wood,24)
    spin(d,[[.413,0],[.426,.046],[.359,.093],[.287,.112],[.228,.177],[.214,.261],[.148,.394],
      [.131,.562],[.168,.633],[.387,.669],[.422,.719]],tea.walnut,K.wood,14)
    s.post(0,.78,0,.82,.011,tea.trim,24,K.gold)
    s.post(0,.243,0,.221,.023,tea.trim,16,K.gold)
    f.disc(0,0,0,.804,.835,'prop','wood').camera=false
  }else{
    f.bevel(0,.701,0,w,.101,1.107,tea.walnut,K.wood,.028)
    d.bevel(0,.795,0,w+.035,.04,1.116,col,K.wood,.013)
    for(const u of sides){
      f.box(.807*u,0,0,.12,.731,.866,tea.cedar,K.wood)
      d.box(.807*u,.03,0,.168,.114,.96,tea.walnut,K.wood)
      for(const v of sides)s.beam([.806*u,.397,.329*v],[.57*u,.715,.329*v],.056,.07,tea.walnut)
    }
    f.collider(0,0,0,w,.835,1.091,'prop','wood').camera=false
  }
  if(display)display(f.at(0,.835,0))
  else{
    teaTray(f,-.083,.835,.011,.13)
    spin(s.at(.515,.834,.025),[[.079,0],[.157,.017],[.171,.032],[.165,.043],[.12,.021],[0,.021]],tea.chalk,K.enamel,14)
    for(let j=0;j<3;j++)s.oval(.515+.083*cos(j*TAU/3),.893,.025+.083*sin(j*TAU/3),.061,.044,.061,
      [0xffda9a,0xff9e81,0x8dc661][j],0,7,4)
  }
  for(let j=0;j<seats;j++){
    const u=f.at(0,0,0,TAU*j/seats).at(0,0,round?1.34:1.12,PI)
    spin(u,[[0,.357],[.308,.357],[.356,.387],[.339,.421],[0,.426]],tea.walnut,K.wood,12)
    spin(u,[[.285,.401],[.317,.422],[.323,.438],[.301,.469],[.218,.485],[0,.478]],j%2?0xb64839:tea.jade,K.cloth,14)
    for(let i=0;i<3;i++){
      const p=u.at(0,0,0,TAU*i/3)
      p.beam([.246,0,0],[.184,.392,0],.078,.072,tea.cedar,K.wood)
      p.detail(2).post(.246,0,0,.061,.049,tea.trim,6,K.gold)
    }
    u.disc(0,0,0,.337,.48,'prop','wood').camera=false
    // Exit to the side of the seat, away from the solid tabletop.
    city.action(u,'sit',display?'坐下观察':'坐下品茶',[0,.48,.052],0,[.78,0,-.23],1.45)
  }
}

export function umbrella(g:Build,x:number,z:number,r:number,col:number,trim=0xf1d48c,h=3.1){
  const f=g.at(x,0,z),d=f.detail(2)
  spin(f,[[.25,0],[.291,.051],[.289,.073],[.213,.12],[.093,.137],[.082,.292]],tea.walnut,K.lacquer,12)
  f.post(0,.10,0,.066,h+.15,tea.amber,8,K.wood)
  f.disc(0,0,0,.138,h,'prop','wood').camera=false
  spin(d.at(0,h,0),[[.131,-.023],[.146,.06],[.116,.122],[.066,.15],[.053,.284],[0,.314]],
    tea.walnut,K.lacquer,12)
  const panel=[.018,.22,.48,.674,.781,.816,.961,.982,1]
  const p=(u:number,v:number):Pt=>{
    const a=u*TAU/16,c=sin(PI*u)**2,rad=r*v*(1-.029*c*v*v)
    return [rad*cos(a),h+.078-r*(.175*v+.204*v*v+.016*v*c),rad*sin(a)]
  }
  grid(f,32,8,K.cloth,(i,j)=>{
    const a=i*TAU/32,v=panel[j],q=p(i/2,v),sl=.175+.408*v
    const inv=1/Math.hypot(sl,1)
    const color=j===4||j===5||j===7?trim:tint(col,i%2?.956:1.063)
    return [q,[cos(a)*sl*inv,inv,sin(a)*sl*inv],color,i/32,v]
  })
  for(let i=0;i<16;i++){
    const q=(t:number):Pt=>{const a=p(i,t);a[1]-=.042;return a}
    for(const [a,b]of [[0,.37],[.37,.742],[.742,1.012]])d.rod(q(a),q(b),.019,tea.amber,K.wood,4)
    d.rod([0,h-.872,0],q(.379),.012,tea.amber,K.wood,4)
    const seam=(u:number,v:number):Pt=>{
      const [x,y,z]=p(i+u,v)
      return [x,y+.009,z]
    }
    const edge=f.detail(2)
    for(let t=2;t<panel.length-1;t++){
      const a=panel[t],b=panel[t+1]
      edge.quad(seam(-.013,a),seam(.013,a),seam(.013,b),seam(-.013,b),tint(col,.779),K.cloth)
    }
    const at=q(1)
    edge.tube(q(.976),at,.023,.024,trim,6,K.bronze,false)
    if(i%2===0){
      const [x,y,z]=at
      edge.rod([x,y,z],[x,y-.158,z],.009,tea.walnut,K.cloth,4)
      edge.post(x,y-.224,z,.026,.078,trim,6,K.bronze,.012)
    }
  }
  d.post(0,h-.924,0,.123,.093,tea.walnut,10,K.wood)
  d.post(0,h-.893,0,.13,.026,tea.trim,10,K.bronze)
}

export function shelf(g:Build,w:number,h:number,seed:number){
  const f=g.detail(1),d=g.detail(2),rng=random(seed)
  f.box(0,0,-.204,w,h,.113,0x623531,K.wood)
  f.box(0,.046,0,w,.54,.47,tea.cedar,K.wood)
  f.collider(0,0,0,w,h,.47,'prop','wood')
  const n=Math.floor(w/1.14)
  for(let i=0;i<=n;i++){
    const x=w*(i/n-.5)
    f.box(x,0,0,.071,h,.529,tea.walnut,K.wood)
    if(i!==n)for(const s of sides){
      const a=x+(2+s)*w/n/4
      d.box(a,.102,.248,w/n*.461,.399,.033,tea.lacquer,K.wood)
      d.box(a,.327,.286,.083,.064,.048,tea.trim,K.gold)
    }
  }
  for(let j=0;j<=3;j++){
    const y=.602+(h-.602)*j/3
    f.box(0,y-.006,0,w+.142,.079,.574,tea.cedar,K.wood)
    d.box(0,y+.057,.291,w+.09,.02,.018,tea.trim)
    if(j===3)continue
    for(let i=0;i<n;i++){
      const u=w*((i+.5)/n-.5)
      const c=[0xffecbe,0x76adae,0x9dd3b8,0xbe7548,0x46857b][Math.floor(rng()*5)]
      if(rng()>.57){
        jar(d,u-.223,y+.074,.088,.167,c)
        jar(d,u+.221,y+.074,-.028,.21,c)
      }else for(let z=0;z<3;z++){
        const a=u+(z-1)*.324
        d.tube([a,y+.073,.036],[a,y+.369,.036],.132,.132,c,8,K.lacquer,false)
        d.post(a,y+.369,.036,.14,.05,tea.trim,8,K.bronze)
        d.quad([a-.051,y+.15,.17],[a+.051,y+.15,.17],[a+.051,y+.32,.17],[a-.051,y+.32,.17],tea.chalk)
      }
    }
  }
}
