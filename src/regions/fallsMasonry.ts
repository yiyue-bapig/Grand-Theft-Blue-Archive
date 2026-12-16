import {Build,K} from '../geometry'
import {compact,lite} from '../build-mode'
import {half,PI,TAU,cos,sin,tint,type Pt} from '../math'
import {WATER} from '../render'

const ink=0x37434b,teal=0x286260,slate=0x506578,brass=0xc69a57,ivory=0xe9e4d1
const dark=0x573528,wood=0x9b5e3b,red=0x9d3c2b,iron=0x3b4545,sides=[-1,1]

// Stone that tapers towards its crest. The battered toe carries a darker
// band of mineral deposits exactly where it meets the river.
function course(g:Build,y:number,h:number,r:number,z:number,top:number,foot:number){
  const p=(a:number,u:number,v:number):Pt=>[sin(a)*r*u,y+v*h,cos(a)*z*u]
  for(let i=0;i<8;i++){
    const a=TAU*(i+.5)/8,b=a+TAU/8
    g.quad(p(a,1,0),p(b,1,0),p(b,.911,1),p(a,.911,1),top,K.ashlar,
      [[0,0],[r,0],[r,h],[0,h]],undefined,[foot,foot,top,top])
  }
}

export function archFinish(f:Build){
  const d=f.detail(1),n=f.detail(2)
  // The original five stone ribs now carry a recessed, continuously
  // curved lining. Keep the full arch profile above the navigable lane.
  const ribs=[-7.6,-3.72,0,3.72,7.6]
  const point=(s:number,z:number,off=0):Pt=>[s*6.03,-.911-1.44*s*s+.062+off,z]
  const blocks=lite?3:5
  for(let i=0;i<4;i++){
    const a=ribs[i]+.19,b=ribs[i+1]-.19
    for(let j=0;j<22;j++){
      const l=j/11-1,r=(j+1)/11-1
      for(let k=0;k<blocks;k++){
        const u=a+(b-a)*k/blocks,v=a+(b-a)*(k+1)/blocks
        const c=tint(0x97a9ac,.953+.07*sin(j*19.183+k*4.19+i*5))
        f.quad(point(l,u),point(r,u),point(r,v),point(l,v),c,K.ashlar,[[0,0],[.55,0],[.55,v-u],[0,v-u]])
        if(!lite)d.quad(point(l,u,-.007),point(r,u,-.007),point(r,u+.023,-.007),point(l,u+.023,-.007),0x677d81,K.ashlar)
      }
      if(!compact)n.quad(point(l,a,-.009),point(l+.004,a,-.009),point(l+.004,b,-.009),point(l,b,-.009),0x65777a,K.ashlar)
    }
    for(const k of sides){
      const x=5.246*k
      d.rod([x,-2.09,a],[x,-2.09,b],.064,iron,K.bronze,7)
      for(const z of [a+.3,b-.3]){
        n.tube([x,-2.09,z],[x,-2.09,z+.103],.083,.083,brass,7,K.bronze)
        d.beam([x,-2.087,z],[k*5.5,-1.953,z],.082,.062,iron,K.panel)
      }
    }
  }
  for(const z of ribs){
    const face=Math.abs(z)>7
    for(const k of sides){
      const p=f.at(5.89*k,0,z,z<0?PI:0)
      course(p,WATER-.59,.854,.426,face?.718:.527,0x526e70,0x324953)
      course(p,WATER+.262,.311,.391,face?.661:.483,0x9dafa7,0x546d70)
      p.bevel(0,-2.559,0,.728,.103,face?1.221:.913,0xb6bdb4,K.ashlar,.039)
      if(!face)continue
      const a=p.detail(1)
      // Folded prow cap, capped in bronze on the upstream cutwater.
      const nose:Pt=[0,WATER+.289,.967],left:Pt=[-.306,WATER+.289,.316],right:Pt=[.306,WATER+.289,.316]
      const foot:Pt=[0,WATER-.473,1.043]
      a.tri(left,right,nose,0x839690,K.ashlar)
      for(const u of [left,right]){
        a.tri(u,nose,foot,0x607e80,K.ashlar)
        a.tri(u,foot,[u[0],foot[1],u[2]],0x4e686d,K.ashlar)
        a.rod(u,nose,.024,brass,K.bronze,5)
      }
      a.box(0,-2.216,.325,.301,.461,.084,teal,K.enamel)
      a.beam([0,-1.862,.383],[0,-2.106,.383],.115,.031,brass,K.bronze)
    }
    if(!face)continue
    const q=f.at(0,0,z,z>0?0:PI)
    for(const s of sides){
      for(let j=1;j<=5;j++){
        const t=s*(.072+j*.146),x=6.03*t,y=-.911-1.44*t*t
        const a=q.detail(1)
        a.quad([x-.082,y+.344,.269],[x+.082,y+.344,.269],[x+.128,y+.101,.281],[x-.128,y+.101,.281],0xc6cabb,K.ashlar)
        if(!lite)a.detail(2).tube([x,y+.222,.278],[x,y+.222,.304],.041,.033,brass,6,K.bronze)
      }
      q.detail(1).beam([.284*s,-.251,.386],[.223*s,-.701,.387],.046,.051,brass,K.bronze)
    }
  }
}

function knee(f:Build){
  const m=f.detail(1),d=f.detail(2)
  f.box(0,-.252,0,.331,.252,.217,red,K.lacquer)
  m.box(0,-.29,.013,.412,.072,.24,teal,K.lacquer)
  for(const k of sides){
    m.beam([k*.114,-.204,.075],[k*.334,-.018,.071],.073,.087,wood,K.wood)
    if(!lite){
      m.beam([k*.116,-.245,-.079],[k*.114,-.034,.198],.084,.088,wood,K.wood)
      d.box(k*.331,-.053,.071,.095,.071,.138,red,K.lacquer)
    }
  }
  if(lite)d.quad([0,-.096,.121],[.069,-.164,.121],[0,-.232,.121],[-.069,-.164,.121],brass,K.bronze)
  else d.at(0,-.169,.125,half).tube([0,0,0],[-.034,0,0],.068,.054,brass,8,K.bronze)
}

export function moonFinish(f:Build){
  const h=4.55
  for(const s of sides){
    const end=f.at(4.011*s,0,0,s*half)
    // A stepped end cap folds over both slopes and protects the exposed
    // ridge joint, including the small triangular gable above the wall.
    const m=end.detail(1)
    end.tri([-.636,h+.205,.408],[.636,h+.205,.408],[0,h+.411,.408],teal,K.enamel)
    end.box(0,.541,.054,.791,.171,.416,0xa9b7b5,K.ashlar)
    end.box(0,.692,.037,.724,.084,.419,slate,K.ashlar)
    end.box(0,4.206,.027,.77,.126,.413,teal,K.lacquer)
    m.box(0,4.29,.02,.87,.057,.466,brass,K.bronze)
    m.box(0,4.344,.019,1.042,.131,.438,red,K.lacquer)
    for(const side of sides){
      m.beam([side*.704,h+.187,.419],[0,h+.416,.419],.097,.078,0x60788a,K.roofLine)
      m.box(side*.272,.735,.204,.066,3.477,.049,wood,K.wood)
      m.box(side*.204,.742,.214,.023,3.47,.029,brass,K.bronze)
      if(!compact)m.beam([0,2.729,.209],[side*.139,2.443,.209],.042,.044,teal,K.lacquer)
      if(!compact)m.beam([0,2.157,.209],[side*.139,2.443,.209],.042,.044,teal,K.lacquer)
    }
    end.post(0,h+.596,.627,.096,.101,brass,8,K.bronze,.063)
    end.oval(0,h+.717,.627,.073,.091,.073,teal,K.enamel,7,4)
    const a=f.at(0,0,0,s===1?0:PI),d=a.detail(1),n=a.detail(2)
    a.box(0,h+.291,.158,8.57,.056,.098,teal,K.lacquer)
    d.box(0,h+.064,.615,8.736,.029,.074,brass,K.bronze)
    d.box(0,h-.023,.502,8.624,.049,.049,teal,K.lacquer)
    for(const k of sides){
      for(const x of [1.268,2.494,3.433])knee(a.at(k*x,h-.061,.315))
      d.beam([k*4.165,h+.381,.123],[k*4.625,h+.576,.124],.059,.058,brass,K.bronze)
      const w=a.at(k*3.27,2.38,.28)
      w.box(0,-.894,.071,1.111,.117,.298,slate,K.ashlar)
      w.detail(1).box(0,-.789,.078,1.027,.066,.263,ivory,K.ashlar)
      w.detail(1).box(0,.784,.062,1.021,.062,.246,teal,K.enamel)
      for(const side of sides){
        w.detail(1).box(.487*side,-.739,.067,.051,1.522,.078,brass,K.bronze)
        n.beam([k*3.27,.503,.343],[k*3.27+side*.465,.78,.344],.038,.067,teal,K.lacquer)
        if(!lite){
          const front=w.detail(3)
          for(const y of sides){
            front.beam([.054*side,.564*y,.093],[.258*side,.283*y,.093],.017,.021,0xb6733d,K.bronze)
            front.beam([.057*side,.53*y,.094],[.057*side,.296*y,.094],.017,.021,0xb6733d,K.bronze)
          }
        }
      }
    }
    // Spaced timber tails and their socket shadows are visible from the
    // path without extending into the round gate or the lantern hangers.
    for(let j=-9;j<=9;j++){
      const x=j*.442
      if(Math.abs(x)<.87)continue
      d.box(x,h+.019,.527,.098,.076,.213,wood,K.wood)
      if(!lite)n.box(x,h+.021,.634,.061,.046,.021,0xd5b572,K.bronze)
    }
  }
}

export function tabletFinish(f:Build){
  for(const k of sides){
    const g=f.at(0,0,0,k*half),a=g.detail(1),n=g.detail(2)
    g.bevel(0,.337,.766,.662,.273,.105,ink,K.ashlar,.032)
    g.box(0,3.784,.766,.593,.167,.105,0x66807e,K.ashlar)
    g.box(0,3.943,.789,.667,.052,.12,brass,K.bronze)
    for(const s of sides){
      a.box(s*.233,.592,.802,.041,3.208,.055,ink,K.carving)
      for(let j=0;j<3;j++){
        const y=1.032+j*.954
        a.beam([0,y-.246,.803],[s*.167,y,.803],.036,.037,brass,K.bronze)
        a.beam([s*.167,y,.803],[0,y+.246,.803],.036,.037,brass,K.bronze)
      }
    }
    for(let j=0;j<3;j++){
      const y=1.032+j*.954
      n.tube([0,y,.79],[0,y,.847],.079,.047,0x76bdae,8,K.enamel)
    }
    const cap=f.at(0,4.236,0,k===1?0:PI)
    cap.quad([-.852,0,.557],[.852,0,.557],[.71,.146,0],[-.71,.146,0],0x546a71,K.capTile)
    cap.tri([.852,0,.557],[.852,0,-.557],[.71,.146,0],0x748a88,K.capTile)
    cap.detail(1).box(0,-.016,.552,1.722,.039,.041,brass,K.bronze)
  }
  f.box(0,4.353,0,1.511,.064,.132,teal,K.enamel)
}

export function wetDeck(f:Build,w:number,d:number,stone:boolean){
  const a=f.detail(1),n=f.detail(2)
  if(stone){
    if(d<10)return
    // Paired cliff walks have a stone overhang. Individual saddle
    // stones and a narrow drip kerf end the cap on all four elevations.
    for(let i=0;i<4;i++){
      const width=i%2?d:w,t=i%2?w:d
      const face=f.at(0,0,0,half*i).at(0,0,t*.5)
      face.box(0,-.428,.013,width,.081,.114,0x405261,K.ashlar)
      face.box(0,-.371,.032,width,.058,.117,0xbcc6bc,K.ashlar)
      const m=Math.ceil(width/1.771)
      for(let j=0;j<m;j++){
        const x=(j+.5)*width/m-width/2
        const c=tint(0x748993,.89+.13*cos(j*7.327))
        const a=face.at(x,-.61,0).detail(1)
        const r=.5*width/m-.019
        a.quad([-r,-.71,.027],[r,-.71,.027],[r,0,.063],[-r,0,.063],c,K.ashlar,
          [[0,0],[2*r,0],[2*r,.711],[0,.711]],undefined,[0x3c535b,0x4a5a65,c,c])
        if(j%3===1){
          a.beam([0,-.774,.018],[0,.1,.124],.28,.136,0x617984,K.ashlar)
          a.box(0,-.087,.099,.387,.123,.239,0xa0b5b2,K.ashlar)
          if(!lite)a.detail(2).box(0,-.036,.228,.291,.023,.015,brass,K.bronze)
        }
        if(!lite)face.detail(2).box(x-r,-.336,.017,.021,.319,.023,0x808e94,K.ashlar)
      }
    }
    return
  }
  const projecting=f.y>5&&d>3.6
  const posts=projecting?1:Math.ceil(w/5.85)
  // Cross-heads actually span the two outer rows of piles, rather than
  // terminating as decorative caps on the visible face of the gallery.
  for(let j=0;j<=posts;j++){
    const x=projecting?(j?1.59:-1.59):(j/posts-.5)*(w-.5)
    f.box(x,-.739,0,.236,.173,d+.158,dark,K.wood)
    for(const s of sides){
      const z=s*(d*.5-.2)
      a.box(x,-.748,s*d*.5,.276,.18,.104,iron,K.bronze)
      if(!lite)n.tube([x,-.658,s*(d*.5+.057)],[x,-.658,s*(d*.5+.098)],.045,.032,brass,6,K.bronze)
      if(projecting){
        f.beam([x,-2.989,-1.93],[x+s*1.19,-.649,1.413],.184,.201,wood,K.wood)
        a.beam([x,-2.889,-1.89],[x+s*.254,-.728,.057],.096,.108,teal,K.lacquer)
        n.beam([x,-1.469,.182],[x+s*.489,-.737,.399],.095,.092,brass,K.bronze)
        continue
      }
      a.beam([x,-1.551,z],[x,-.692,s*.344],.159,.162,wood,K.wood)
      if(f.y>1)continue
      const post=f.at(x,WATER-f.y,z)
      course(post,-.39,.561,.252,.252,0x426263,0x304446)
      a.post(x,WATER-f.y+.137,z,.216,.154,iron,8,K.bronze)
      if(!lite){
        post.detail(2).post(0,.263,0,.218,.047,brass,8,K.bronze)
        post.detail(2).post(0,.322,0,.188,.492,0x573b2f,8,K.wood,.179)
        post.detail(3).post(0,.711,0,.191,.082,teal,8,K.lacquer)
      }
    }
  }
  if(projecting){
    f.box(0,-.751,1.52,w-.278,.202,.194,wood,K.wood)
    f.box(0,-2.982,-1.933,3.512,.301,.207,dark,K.wood)
    for(const k of sides){
      a.bevel(1.59*k,-3.21,-1.859,.468,.644,.241,iron,K.bronze,.046)
      for(const y of [-3.07,-2.719])n.tube([1.59*k,y,-1.793],[1.59*k,y,-1.693],.048,.042,brass,7,K.bronze)
    }
  }
  for(const k of sides){
    a.box(0,-.513,d*.197*k,w,.139,.144,wood,K.wood)
    f.box(0,-.286,k*(d*.5+.011),w,.118,.061,teal,K.lacquer)
    a.box(0,-.174,k*(d*.5+.018),w,.038,.068,brass,K.bronze)
  }
}

export function stairShoe(g:Build,side:number){
  const d=g.detail(1),n=g.detail(2)
  if(lite){
    for(const s of sides){
      const z=s*.108
      d.quad([-.101,.078,z],[.101,.078,z],[.091,.179,z],[-.091,.179,z],0x54646b,K.ashlar)
      d.quad([z,.078,-.105],[z,.078,.105],[z,.179,.096],[z,.179,-.096],0x54646b,K.ashlar)
    }
    return
  }
  d.box(0,.038,0,.225,.137,.221,0x54646b,K.ashlar)
  d.beam([0,.591,-.018],[0,.787,-.251],.061,.061,wood,K.wood)
  n.box(0,.173,0,.212,.051,.21,teal,K.enamel)
  n.tube([.077*side,.263,0],[.111*side,.263,0],.023,.019,brass,6,K.bronze)
  g.detail(3).box(.083*side,.752,0,.015,.078,.077,0x57362c,K.lacquer)
}
