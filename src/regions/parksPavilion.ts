import {K,type Build} from '../geometry'
import {lite,compact} from '../build-mode'
import {PI,TAU,half,cos,sin,tint,type Pt,type XZ} from '../math'

const sides=[-1,1]
const ink=0x332d2c,padauk=0x844331,cedar=0xa96740,jade=0x236064,peacock=0x17474c
const bronze=0xb87a37,brass=0xe0ad5f,ivory=0xe4d7ae,slate=0x415662

// A carved, bent section. Both broad faces and the edges follow the
// same joints, so looking back through a bay reveals the rebate as well.
function moulding(g:Build,path:XZ[],height:number,depth:number,wood:number,edge:number){
  let len=0
  for(let i=1;i<path.length;i++){
    const [x,y]=path[i-1],[X,Y]=path[i],next=len+Math.hypot(X-x,Y-y)
    const d=.5*depth
    for(const s of sides){
      const z=s*d,v=s>0?height:0
      g.quad([x,y,z],[X,Y,z],[X,Y+height,z],[x,y+height,z],wood,K.lacquer,
        [[0,len],[0,next],[height,next],[height,len]])
      g.quad([x,y+v,-d],[X,Y+v,-d],[X,Y+v,d],[x,y+v,d],s>0?wood:edge,s>0?K.wood:K.bronze)
      if(!lite)g.detail(2).quad([x,y+.016,z+s*.004],[X,Y+.016,z+s*.004],
        [X,Y+.041,z+s*.004],[x,y+.041,z+s*.004],brass,K.bronze)
    }
    len=next
  }
  for(const [x,y]of [path[0],path[path.length-1]]){
    const d=depth*.5
    g.quad([x,y,-d],[x,y,d],[x,y+height,d],[x,y+height,-d],edge,K.carving)
  }
}

// A leaf in relief in the local XY plane. The midrib bends out of the
// surface towards the viewer. Seen by backlight it reads as a silhouette.
function relief(g:Build,x:number,y:number,z:number,dx:number,dy:number,w:number,c:number){
  const a:Pt=[x,y,z],b:Pt=[x+dx,y+dy,z],scale=w/Math.hypot(dx,dy)
  const vein:Pt=[x+.42*dx,y+.42*dy,z+w*.59]
  for(const s of sides){
    const m:Pt=[vein[0]-dy*scale*s,vein[1]+dx*scale*s,z]
    const base=tint(c,s>0?.92:.71)
    g.tri(a,m,vein,c,K.carving,undefined,undefined,[base,c,tint(c,1.21)])
    g.tri(vein,m,b,c,K.carving,undefined,undefined,[tint(c,1.21),base,c])
  }
}

function moon(g:Build,r:number,width:number,depth:number,c:number,n:number){
  for(let i=0;i<n;i++){
    const p=(j:number,radius:number,z:number):Pt=>[radius*cos(j*TAU/n),radius*sin(j*TAU/n),z]
    const u=r-width
    g.quad(p(i,u,depth),p(i,r,depth),p(i+1,r,depth),p(i+1,u,depth),c,K.lacquer)
    for(const t of [r,u])g.quad(p(i,t,0),p(i+1,t,0),p(i+1,t,depth),p(i,t,depth),t===u?ink:bronze,K.wood)
    if(!lite)g.detail(2).quad(p(i,r-.019,depth+.004),p(i,r-.008,depth+.004),
      p(i+1,r-.008,depth+.004),p(i+1,r-.019,depth+.004),brass,K.bronze)
  }
}

// A moon window over the lower canopy. Side lights lead into the round
// centre, leaving a clear patch of lantern glass between the bamboo sprays.
export function lanternLattice(face:Build,z:number,w:number,side:number){
  const frame=face.at(0,3.79,z+.117),g=frame.detail(1)
  const end=w*.5-.34,turn=side%2?1:-1
  moon(frame,.533,.062,.081,peacock,lite?12:20)
  for(const s of sides){
    const post=(x:number)=>g.box(s*x,-.56,.037,.047,1.145,.061,ink,K.wood)
    post(.562);post(end)
    const x=s*(end+.562)*.5
    for(const t of sides){
      const q:Pt=[x,t*.426,.042]
      g.beam([s*.562,0,.042],q,.043,.052,ink,K.wood)
      g.beam(q,[s*end,0,.042],.043,.052,ink,K.wood)
      if(!lite)g.beam([s*.562,t*.306,.034],[s*end,t*.306,.034],.039,.038,padauk,K.wood)
      else g.beam([x,0,.035],[x,t*.56,.035],.041,.044,ink,K.lacquer)
      if(!lite){
        g.detail(2).beam([s*(end-.259),t*.537,.04],[s*end,t*.26,.04],.049,.045,ink,K.wood)
        g.detail(2).beam([s*.827,t*.537,.04],[s*.562,t*.26,.04],.049,.045,ink,K.wood)
      }
    }
    if(!lite){
      const f=g.detail(2)
      for(const t of sides)relief(f,x,0,.027,t*.195,t*s*turn*.216,.058,peacock)
    }
  }
  const stem=(x:number,y:number):Pt=>[turn*x,y,.036]
  g.beam(stem(-.28,-.419),stem(.029,.088),.052,.037,peacock,K.lacquer)
  g.beam(stem(.029,.088),stem(.313,.391),.041,.026,peacock,K.lacquer)
  for(const [x,y,dx,dy]of [[-.149,-.191,-.257,.137],[-.149,-.191,.28,-.116],
    [-.016,.008,.385,.063],[-.015,.008,-.248,.241],[.126,.199,-.031,.218]]){
    relief(g,turn*x,y,.054,turn*dx,dy,.055,turn>0?jade:padauk)
  }
  const cap=face.at(0,4.77,0,PI/8).at(0,0,5.055)
  const d=cap.detail(1)
  cap.beam([0,-.565,.031],[0,-.031,1.173],.214,.177,padauk,K.wood)
  d.box(0,-.551,.122,.272,.141,.383,peacock,K.lacquer)
  d.beam([0,-.114,1.066],[0,.485,2.037],.146,.146,cedar,K.wood)
  for(const s of sides){
    d.beam([s*.07,-.462,.086],[s*.526,-.167,.585],.126,.107,jade,K.lacquer)
    if(!lite){
      const a=cap.detail(2)
      a.box(s*.469,-.246,.518,.225,.083,.243,brass,K.bronze)
      a.beam([s*.111,-.538,.076],[s*.096,-.042,1.14],.034,.032,brass,K.bronze)
      a.beam([s*.091,-.085,1.081],[s*.07,.419,2.045],.033,.031,brass,K.bronze)
    }
  }
}

// Open, scalloped hanging panels. No curtain across a doorway or the
// sightline from the benches. Pine and bamboo occupy different bays.
function valance(g:Build,w:number,pine:boolean,mirror:number){
  const d=g.detail(1),fine=g.detail(2),L=w*.5-.41
  const y=(t:number)=>-.627-.219*t*t-.54*(1-t*t)**2+.106*sin(2*t*PI)**2
  const n=lite?12:24
  const samples=Array.from({length:n+1},(_,i):XZ=>[(2*i/n-1)*L,y(2*i/n-1)])
  moulding(d,samples,.115,.148,pine?padauk:jade,bronze)
  for(const s of sides){
    const q=d.at(s*L*.76,-.758,0)
    q.beam([0,-.029,0],[s*.257,.291,0],.096,.082,padauk,K.wood)
    for(const sign of sides){
      const r0:Pt=[s*L*.272,y(.272)+.086,0]
      d.beam(r0,[r0[0]+sign*.29,-.532,0],.063,.057,padauk,K.wood)
      if(!lite){
        const u=s*L*.486
        fine.beam([u,y(.486)+.067,0],[u+sign*.167,-.523,0],.068,.046,cedar,K.lacquer)
      }
    }
    const front=d.at(0,-.759,.077*s,s<0?PI:0)
    const col=pine?brass:jade
    for(let j=-2;j<=2;j++){
      const t=(j+.112*mirror)*.461,x=.368*sin(t),h=.325*cos(t)
      relief(front,0,-.3,0,x,h,.048,j%2?bronze:col)
    }
  }
  d.tube([0,-1.063,-.108],[0,-1.063,.108],.077,.077,brass,8,K.bronze)
  d.box(0,-1.061,0,.066,.55,.07,padauk,K.wood)
  if(lite)return
  for(const s of sides){
    const x=.583*s,t=x/L
    fine.beam([x,y(t)+.021,.01],[x,-.529,.01],.049,.043,ink,K.lacquer)
    for(const z of sides){
      const a=fine.at(0,0,z*.08,z===1?0:PI)
      const u=s*L*.682
      relief(a,u,y(.682)+.056,0,-s*.446,-.029,.031,ivory)
      relief(a,u,y(.682)+.056,0,-s*.239,.123,.042,brass)
    }
  }
}

// The octagonal lantern is carried on diagonal bearing arms. The curved
// lower chord rises to the existing corner bell instead of stopping in air.
function bracket(f:Build){
  const g=f.detail(1),near=f.detail(2)
  g.box(0,-.49,.053,.587,.197,.501,padauk,K.wood)
  g.box(0,-.313,.14,.752,.099,.625,peacock,K.lacquer)
  g.beam([0,-.299,.144],[0,.148,1.12],.246,.179,padauk,K.wood)
  g.beam([0,.148,1.12],[0,.194,1.483],.216,.146,jade,K.lacquer)
  g.beam([0,.192,1.376],[0,.784,2.231],.165,.167,padauk,K.wood)
  for(const s of sides){
    g.beam([s*.197,-.347,.061],[s*.72,.073,.294],.149,.109,jade,K.wood)
    g.box(.667*s,.004,.282,.203,.114,.231,cedar,K.wood)
    if(lite)continue
    near.beam([s*.109,-.366,.155],[s*.105,.051,1.1],.043,.047,brass,K.bronze)
    near.beam([s*.111,.049,1.084],[s*.091,.111,1.484],.042,.042,brass,K.bronze)
    near.beam([s*.094,.112,1.467],[s*.077,.723,2.223],.039,.039,brass,K.bronze)
    near.box(s*.665,-.069,.292,.172,.069,.175,bronze,K.bronze)
    near.box(s*.645,.099,.285,.184,.099,.207,peacock,K.lacquer)
  }
  if(!lite)near.tube([-.139,.163,1.328],[.139,.163,1.328],.059,.061,brass,8,K.bronze)
}

// The eight deep leaves around the original lotus caisson form a coffered
// timber ceiling. Narrow open joints frame the radial beams, and leave
// the central pendant in the clear.
function coffer(g:Build,r:number,wide:number,c:number){
  const d=g.detail(1),near=g.detail(2)
  const p=(x:number,y:number,z:number):Pt=>[x*wide,y,z*r]
  const profile=[[.27,-.037,1.51],[.77,-.103,2.078],[.95,-.132,2.607],[.63,-.071,2.974],[.042,-.033,3.231]]
  for(const s of sides){
    let [x,y,z]=profile[0]
    for(const [u,v,w] of profile.slice(1)){
      const a=p(x*s,y,z),b=p(u*s,v,w)
      const shade=tint(c,s>0?.93:1.06)
      d.quad(a,b,p(0,v-.044,w),p(0,y-.044,z),shade,K.lacquer,
        [[x,z],[u,w],[0,w],[0,z]],undefined,[peacock,c,shade,tint(shade,.87)])
      d.beam(a,b,.099*wide,.097,padauk,K.wood)
      if(!lite){
        near.beam(p(.885*x*s,y-.012,z),p(.885*u*s,v-.012,w),.032,.032,brass,K.bronze)
        if(w<3){
          const start=p(0,v-.073,w-.071),end=p(s*u*.76,v-.043,w-.22)
          near.beam(start,end,.041,.024,bronze,K.bronze)
        }
      }
      x=u;y=v;z=w
    }
  }
  d.beam(p(0,-.127,1.535),p(0,-.236,2.56),.097,.103,cedar,K.lacquer)
  d.beam(p(0,-.232,2.544),p(0,-.081,3.206),.092,.082,cedar,K.lacquer)
  if(!lite)for(const s of sides){
    const q=p(0,-.281,2.56)
    near.tri(q,p(.325*s,-.167,2.415),p(0,-.204,2.138),brass,K.carving)
    near.tri(q,p(.325*s,-.167,2.415),p(0,-.139,2.888),bronze,K.carving)
  }
}

// Hand-laid parquet bordering the circular floor medallion. The wedge
// ends stop before the columns, with a darker return beside each bench.
function parquet(g:Build){
  const f=g.detail(1),n=lite?5:9,angle=PI/8
  const p=(k:number,r:number,h:number):Pt=>[r*sin(angle)*k,h,r*cos(angle)]
  const grain=[0xa4633f,0xae714a,0xa96341,0xb2734c]
  for(let i=0;i<n;i++){
    const a=2*i/n-1,b=a+2/n-.004
    const lo=2.87,hi=7.353
    const c=grain[i%4]
    f.quad(p(a,lo,.054),p(a,hi,.054),p(b,hi,.054),p(b,lo,.054),c,K.wood,
      [[i*.46,0],[i*.46,4.36],[(i+1)*.46,4.36],[(i+1)*.46,0]],undefined,
      [c,tint(c,.778),tint(c,.862),tint(c,1.027)])
  }
  for(const r of [2.865,6.317]){
    f.quad(p(-1,r,.058),p(-1,r+.064,.058),p(1,r+.064,.058),p(1,r,.058),r>5?peacock:brass,K.bronze)
  }
  if(lite)return
  for(const s of sides){
    const d=g.detail(2)
    const base:Pt=[.293*s,.061,2.727],mid:Pt=[.307*s,.065,2.934]
    d.quad(mid,base,[.186*s,.061,2.931],[.226*s,.06,3.299],brass,K.tessera)
    d.quad(mid,base,[.38*s,.062,2.967],[.226*s,.06,3.299],bronze,K.tessera)
    d.tri(base,[.572*s,.061,2.796],[.678*s,.061,2.961],ivory,K.tessera)
  }
}

// The long seat spans need a middle trestle. Its two raking shoulders
// and stretcher stay under the existing slats, inside the seat volume.
function trestle(f:Build){
  const d=f.detail(1)
  d.box(0,.326,-.323,4.37,.079,.093,padauk,K.wood)
  d.box(0,.316,-.179,4.37,.089,.079,padauk,K.wood)
  d.box(0,.038,-.231,.152,.324,.254,jade,K.lacquer)
  d.box(0,.007,-.231,.262,.066,.301,padauk,K.wood)
  for(const s of sides){
    d.beam([0,.11,-.251],[s*.409,.342,-.251],.107,.081,cedar,K.wood)
    if(!lite){
      const near=f.detail(2)
      near.beam([s*.092,.109,-.304],[s*.393,.271,-.304],.044,.024,brass,K.bronze)
      near.box(s*.144,.267,-.316,.13,.056,.086,jade,K.lacquer)
      near.tube([s*.144,.289,-.338],[s*.144,.289,-.374],.024,.019,brass,6,K.bronze)
    }
  }
}

export function hearingBay(f:Build,h:number,port:boolean,i:number){
  const a=PI/8,bay=f.at(0,h,7.72*cos(a))
  if(!port)valance(bay,15.44*sin(a),false,i%2?-1:1)
  const ray=f.at(0,h,0,a)
  bracket(ray.at(0,0,7.72))
  coffer(ray,2.035,1.69,i%2?0x266660:0x2d7169)
  parquet(f)
  if(!port){
    trestle(f.at(0,.046,7.72*cos(a)))
    const base=f.at(0,-2.98,8.35*cos(a))
    const d=base.detail(1)
    // The existing blossom panel sits forward of this running stone sill.
    for(const s of sides){
      d.beam([s*2.757,.424,.017],[s*2.42,.771,.017],.195,.14,slate,K.ashlar)
      d.box(s*2.532,.681,0,.147,1.755,.155,0x8a989c,K.ashlar)
      d.beam([s*2.757,2.694,.017],[s*2.42,2.391,.017],.195,.14,slate,K.ashlar)
      if(lite)continue
      const m=base.detail(2).at(2.539*s,1.577,.096)
      for(const t of sides){
        relief(m,0,0,0,.108*t,.561*t,.071,0xb4b9ac)
        relief(m,0,0,0,-.13*t,.258*t,.063,0xd4c7ad)
        const panel=base.detail(2).at(1.21*s,1.56+t*.308,.138)
        panel.beam([-.454*s,-t*.038,0],[s*.55,t*.107,.011],.025,.026,0x74888b,K.carving)
        for(let j=0;j<3;j++){
          const dir=j%2?1:-1
          relief(panel,s*(-.288+j*.305),t*(-.014+j*.043),.014,s*.338,t*dir*.148,.05,0xdccfb0)
        }
      }
    }
    d.box(0,.594,.052,5.464,.123,.082,0x7d9192,K.ashlar)
    d.box(0,2.384,.047,5.464,.082,.13,0x879593,K.ashlar)
  }
}

function pine(g:Build,sign:number){
  const f=g.detail(1),d=g.detail(2)
  const branch=(x:number,y:number):Pt=>[sign*x,y,0]
  const line=[[0,-.043],[.33,.031],[.485,.177],[.926,.221],[1.122,.326],[1.46,.458]]
  for(let i=1;i<line.length;i++){
    const [x,y]=line[i-1],[u,v]=line[i]
    f.tube(branch(x,y),branch(u,v),.066-i*.008,.058-i*.008,padauk,6,K.wood,false)
    if(i===2||i===4)continue
    const n=lite?3:7
    for(let j=0;j<n;j++){
      const angle=2.38*(j/(n-1)-.5)+(i%3?.21:-.21),r=.225+.036*cos(j*4.97+i)
      relief(lite?f:d,sign*u,v,-.01+.006*j,r*sign*sin(angle),r*cos(angle),.041,j%2?jade:bronze)
    }
  }
}

export function pineLookout(deck:Build,h:number){
  for(const s of sides){
    const side=deck.at(3.41*s,h,0,s*half)
    valance(side,5.88,true,s)
    trestle(side.at(0,-h,.061))
    const rear=deck.at(0,h,-2.94,PI)
    const f=rear.detail(1)
    f.beam([0,-1.14,0],[s*1.604,-.633,0],.136,.107,jade,K.lacquer)
    pine(rear.at(0,-1.086,0),s)
    for(const t of sides){
      const ray=deck.at(0,h,0,s*(t>0?.859:PI-.859))
      const g=ray.detail(1)
      g.beam([0,-.278,1.566],[0,-.17,4.6],.183,.189,padauk,K.wood)
      g.beam([0,-.166,4.248],[0,.119,5.756],.211,.186,jade,K.lacquer)
      g.beam([0,.078,5.522],[0,.918,6.838],.204,.175,cedar,K.wood)
      for(const u of sides){
        const p=g.at(0,-.431,4.521)
        p.beam([0,0,0],[u*.539,.263,.357],.141,.139,jade,K.wood)
        if(!lite)p.detail(2).beam([0,-.049,0],[u*.539,.213,.357],.143,.041,brass,K.bronze)
      }
      for(const k of [0,1]){
        const facing=deck.at(0,h,0,(k*half)+(s===1?0:PI))
        const x=(k===0?3.37:2.91)*t,z=k===0?2.93:3.42
        facing.detail(1).beam([x,-.237,.131],[x,-.17,z],.106,.154,cedar,K.wood)
        if(!lite)facing.detail(2).beam([x,-.32,.131],[x,-.259,z],.049,.047,brass,K.bronze)
      }
    }
  }
  const f=deck.detail(1)
  for(let i=0;i<8;i++){
    const ray=deck.at(0,h,0,PI*i/4)
    ray.detail(1).beam([0,-.181,1.719],[0,-.086,i%2===0?3.419:4.024],.116,.145,jade,K.lacquer)
    if(!compact)ray.detail(2).box(0,-.294,1.817,.171,.057,.293,brass,K.bronze)
  }
  const n=lite?16:32
  const pt=(i:number,r:number,y:number):Pt=>[sin(i*TAU/n)*r,y,cos(i*TAU/n)*r]
  for(let i=0;i<n;i++){
    const a=pt(i,1.31,.014),b=pt(i+1,1.31,.014)
    f.quad(a,b,pt(i+1,1.433,.014),pt(i,1.433,.014),i%2?slate:peacock,K.tessera)
    f.quad(pt(i,1.403,.018),pt(i+1,1.403,.018),pt(i+1,1.443,.018),pt(i,1.443,.018),brass,K.bronze)
    if(i%(n/8)===0){
      const p=f.at(0,.017,0,i*TAU/n)
      p.quad([0,.006,.766],[0,0,.096],[-.166,0,.691],[0,0,1.282],0xc29757,K.tessera)
      p.quad([0,.006,.766],[0,0,.096],[.166,0,.691],[0,0,1.282],0xe2bd79,K.tessera)
    }
  }
  f.post(0,.012,0,.19,.016,peacock,8,K.enamel)
}

// Each short end of the gate has a real return bracket under the swept hip.
// From the side path the reveal is visible behind the main inscribed face.
export function gateEnds(g:Build,h:number){
  for(const s of sides){
    const f=g.at(s*3.301,h,0,s*half),d=f.detail(1)
    for(const t of sides){
      d.beam([0,-.969,.006],[t*.709,-.331,.167],.168,.146,jade,K.lacquer)
      d.beam([t*.644,-.368,.162],[t*.899,-.088,.206],.145,.137,padauk,K.wood)
      d.beam([t*.589,-.378,.192],[t*.737,-.06,.655],.111,.114,cedar,K.wood)
      d.box(t*.711,-.113,.457,.158,.134,.662,peacock,K.wood)
      if(!lite){
        const n=d.detail(2)
        n.beam([0,-.986,.089],[t*.696,-.363,.25],.044,.036,brass,K.bronze)
        n.box(t*.711,-.112,.792,.112,.093,.019,brass,K.bronze)
      }
    }
    d.beam([0,-.606,.075],[0,-.125,.721],.183,.17,padauk,K.wood)
    d.box(0,-.148,.69,2.018,.12,.191,jade,K.lacquer)
    const end=d.at(0,-.379,.581)
    moon(end,.286,.069,.068,brass,lite?8:16)
    end.tube([0,0,-.093],[0,0,.03],.246,.246,peacock,lite?8:16,K.enamel)
    for(let i=0;i<5;i++){
      const a=TAU*i/5
      relief(end,0,0,.039,.193*cos(a),.193*sin(a),.054,i%2?brass:ivory)
    }
    d.box(0,-.104,.799,1.948,.046,.029,brass,K.bronze)
  }
}
