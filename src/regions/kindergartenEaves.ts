import {Build,K} from '../geometry'
import {compact,lite} from '../build-mode'
import {sides} from '../craft'
import {cos,sin,half,PI,tint,type Pt,type XZ} from '../math'
import {P} from './kindergartenArt'

const glaze=0x327987,oak=0xa85f43,mortise=0x784457,brass=0xe1a259,apricot=0xffcc95

// A round-headed vent above the clock mechanism. The stepped halo casts
// its own shadow; horizontal blades are cut to the inner semicircle.
function atticVent(g:Build,r:number){
  const d=g.detail(1),f=g.detail(2)
  const n=compact?10:lite?14:20
  const slot=(i:number,radius:number,z:number):Pt=>[radius*cos(PI*i/n),radius*sin(PI*i/n),z]
  const bands:XZ[]=[[r+.14,-.004],[r+.14,.153],[r+.098,.214],[r+.031,.227],[r,.198],[r,.042]]
  for(let i=0;i<n;i++){
    g.tri([0,0,.046],slot(i,r,.046),slot(i+1,r,.046),0x463a49,K.panel)
    for(let j=0;j<bands.length-1;j++){
      const a=bands[j],b=bands[j+1]
      g.quad(slot(i,...a),slot(i+1,...a),slot(i+1,...b),slot(i,...b),
        [mortise,oak,P.cream,brass,glaze][j],j===3?K.bronze:K.enamel)
    }
  }
  const count=compact?5:7
  for(let j=0;j<count;j++){
    const y=(j+.18)*r/count,t=y+r*.737/count
    const w=Math.sqrt(r*r-y*y),u=Math.sqrt(r*r-t*t)
    d.quad([-w,y,.191],[w,y,.191],[u,t,.072],[-u,t,.072],j%2?0x57979d:0x539196,K.enamel)
    if(!compact)f.quad([-w,y-.024,.187],[w,y-.024,.187],[w,y,.191],[-w,y,.191],glaze,K.enamel)
  }
  d.box(0,.006,.14,.062,r,.134,glaze,K.wood)
  d.box(0,-.108,.105,r*2+.447,.124,.291,P.cream,K.stone)
  f.box(0,-.155,.086,r*2+.264,.059,.208,oak,K.wood)
  d.box(0,r-.061,.184,.209,.262,.131,P.cream,K.stone)
  if(!compact)f.tube([0,r+.088,.243],[0,r+.088,.271],.056,.046,brass,8,K.gold)
}

// The old gable stood several decimetres behind the verge. Close the
// soffit all the way back to the rake, right through the change in pitch.
export function rake(g:Build,b:number,c:number,h:number,rise:number,visible:boolean){
  const f=g.detail(1),q=g.detail(2)
  for(const s of sides){
    const line:XZ[]=[[0,rise],[c*s,h],[b*s,0]]
    for(let i=1;i<line.length;i++){
      const [u,y]=line[i-1],[v,t]=line[i]
      const a:Pt=[u,y-.126,-.009],e:Pt=[v,t-.126,-.009]
      g.quad(a,e,[v,t-.126,.448],[u,y-.126,.448],mortise,K.wood,[[0,0],[3,0],[3,.457],[0,.457]])
      if(!visible)continue
      f.beam([u,y-.244,.062],[v,t-.244,.062],.138,.161,oak,K.wood)
      if(!compact)q.beam([u,y-.331,.125],[v,t-.331,.125],.047,.064,apricot,K.lacquer)
    }
    if(!visible)continue
    // A pair of small triangular trusses, clear of the turned clock case.
    const post=(c+.992)*s,r=h*(1-.992/(b-c))-.249
    f.box(post,.137,.06,.167,r-.078,.158,P.cream,K.wood)
    f.beam([post,1.492,.061],[(b-.914)*s,.167,.061],.163,.129,P.cream,K.wood)
    f.box(post,.122,.124,.343,.268,.153,glaze,K.lacquer)
    f.box(post,r-.186,.107,.291,.191,.184,glaze,K.lacquer)
    if(!compact)for(const y of [.251,r-.093])q.tube([post,y,.182],[post,y,.233],.046,.038,brass,6,K.bronze)
  }
  if(visible)atticVent(g.at(0,rise*.773),rise*.131)
}

// One sawn corbel. The shoulder seats against the wall, the curved foot
// tapers into a shallow tenon and carries the lower edge of the fascia.
function bracket(g:Build,reach:number){
  const profile:XZ[]=compact?
    [[0,0],[.863,0],[.863,-.104],[.322,-.291],[.139,-.547],[0,-.547]]:
    [[0,0],[.873,0],[.873,-.088],[.767,-.088],[.72,-.166],[.54,-.191],[.395,-.247],
      [.282,-.336],[.222,-.461],[.22,-.539],[.123,-.592],[0,-.592]]
  const p=(i:number,x:number):Pt=>{
    const [z,y]=profile[i%profile.length]
    return [x,y,z*reach]
  }
  g.quad(p(0,-.089),p(1,-.089),p(1,.089),p(0,.089),oak,K.wood)
  for(let i=1;i<profile.length;i++){
    g.quad(p(i,-.089),p(i,.089),p(i+1,.089),p(i+1,-.089),i===1?brass:mortise,K.wood)
    if(i===profile.length-1)break
    for(const s of sides)g.tri(p(0,s*.089),p(i,s*.089),p(i+1,s*.089),oak,K.wood)
  }
  g.box(0,-.133,.127,.279,.146,.347,apricot,K.wood)
  if(compact)return
  const d=g.detail(2)
  d.box(0,-.624,.042,.239,.164,.137,glaze,K.enamel)
  d.box(0,-.511,.046,.267,.071,.188,brass,K.bronze)
  d.beam([0,-.488,.141],[0,-.137,.589*reach],.061,.052,P.cream,K.wood)
  if(!lite)for(const s of sides){
    const peg=g.detail(3).at(.094*s,-.251,.173,s*half)
    peg.tube([0,0,-.009],[0,0,.021],.041,.032,brass,6,K.bronze)
  }
}

// Local front is the eave, the backing wall is behind it. Keep a cornice
// shadow at all distances and a warm wood intrados within walking range.
export function soffit(g:Build,w:number,reach:number,count:number,height:number,col:number){
  const d=g.detail(1),f=g.detail(2)
  g.box(0,height-.087,-reach+.047,w,.116,.209,col,K.wood)
  d.box(0,height-.161,-reach+.008,w-.031,.081,.153,mortise,K.wood)
  const span=(w-reach*2)/count
  for(let i=0;i<count;i++){
    const left=span*(i-count/2),x=left+span*.5
    const u=x-span/2+.051,v=x+span/2-.051
    const underside=(x:number,z:number):Pt=>[x,height-.009,z]
    d.quad(underside(u,-reach+.131),underside(v,-reach+.131),underside(v,-.142),underside(u,-.142),
      i%2?0xf1c698:0xf3cba4,K.wood,[[0,0],[span,0],[span,reach],[0,reach]])
    if(!compact){
      f.box(x,height-.039,-.176,span-.106,.056,.06,brass,K.enamel)
      for(const side of sides)f.box(x+side*(span*.5-.092),height-.048,-reach*.5,.074,.051,reach-.194,
        P.cream,K.wood)
    }
  }
  for(let i=0;i<=count;i++){
    if(compact&&i%2&&i!==count)continue
    bracket(d.at(span*(i-count/2),height-.006,-reach+.049),reach)
  }
}

export function roofEnds(g:Build,w:number,d:number,rise:number,n:number){
  const f=g.detail(1),q=g.detail(2)
  // Zinc stop ends span the rolled half-round gutter on both pitches.
  for(const i of sides)for(const j of sides){
    const end=f.at(i*(w/2+.006),-.061,j*(d/2+.218),half*i)
    const rim=(a:number):Pt=>[.113*cos(a),-.121*sin(a),0]
    for(let k=0;k<7;k++)end.tri([0,0,0],rim(PI*(k+1)/7),rim(PI*k/7),brass,K.bronze)
    if(!compact)end.detail(2).tube([0,-.05,0],[0,-.05,.018],.025,.023,mortise,7,K.bronze)
  }
  // The rolled crown turns down onto each roof sheet. A wider pair of
  // sleeves closes the ends without raising the traversal profile.
  const shape:XZ[]=[[-.199,-.053],[-.172,.117],[-.093,.139],[-.052,.185],
    [.052,.185],[.093,.139],[.172,.117],[.199,-.053]]
  for(let i=0;i<=n;i+=3){
    const x=w*(i/n-.5),end=i===0||i===n,t=end?.137:.068
    const sleeve=end?f:q
    const point=(j:number,s:number):Pt=>[x+t*s,rise+shape[j][1]+.013,shape[j][0]]
    for(let j=1;j<shape.length;j++)sleeve.quad(point(j-1,-1),point(j,-1),point(j,1),point(j-1,1),
      end?brass:0xe7a6a3,K.bronze)
  }
}

export function rainHead(g:Build,h:number,reach:number){
  const f=g.detail(1).at(0,h-.188,reach)
  // A broad shoe collects both sides of the tapered downpipe elbow.
  f.box(0,.012,0,.303,.069,.328,mortise,K.enamel)
  f.post(0,-.153,0,.089,.185,0xc07964,6,K.bronze,.171)
  f.rod([0,-.123,0],[0,.172,.814-reach],.075,P.trim,K.enamel,7)
  if(!compact)f.detail(2).box(0,.059,0,.325,.045,.357,apricot,K.bronze)
}

export function finial(g:Build,rise:number,a:number){
  const f=g.detail(1)
  const surface=(s:number,k:number):Pt=>[s*k,rise*(1-k/a)+.041,k]
  for(let i=0;i<4;i++){
    const q=f.at(0,0,0,i*half)
    q.quad(surface(-1,.516),surface(1,.516),surface(1,.155),surface(-1,.155),i%2?glaze:tint(glaze,1.12),K.lacquer)
    q.beam(surface(-1,.513),surface(1,.513),.052,.048,brass,K.bronze)
    if(!compact)q.detail(2).beam(surface(-1,.163),surface(-1,.528),.042,.052,brass,K.bronze)
  }
  f.post(0,rise+.136,0,.185,.102,brass,10,K.bronze,.146)
  f.post(0,rise+.226,0,.127,.053,glaze,10,K.enamel)
}
