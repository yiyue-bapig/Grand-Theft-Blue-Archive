import {K,type Build} from '../geometry'
import {abs,half,PI,max,min,mix,tint,type Pt,type XZ} from '../math'
import {lite,compact} from '../build-mode'

// Three scales of the same joinery: vent in a drum tower, a shop's slatted
// shutters and the recessed panels of the spice stalls. Coordinates in the
// front elevation face +Z. No collision geometry is generated in this module.
const sides=[-1,1]
const indigo=0x24364b,umber=0x55272b,oxblood=0x812e2a,vermilion=0xbb4334
const dullGold=0xc28a46,gold=0xeeb965,glaze=0x307770,celadon=0x85b4a7
const stone=0xc7c4bb,shadowStone=0x767a89

// An exposed edge is a continuous moulding, not a stack of interpenetrating
// beams. Its back face seats against existing masonry or the wall plate.
type Section=[number,number,number,number?]
function course(g:Build,w:number,rows:Section[],mat:number=K.carving,end=0){
  const at=(side:number,k:number):Pt=>[side*(w*.5+rows[k][1]*end),rows[k][0],rows[k][1]]
  for(let i=1;i<rows.length;i++){
    const [y,z,col,kind]=rows[i]
    const c=rows[i-1]
    const h=Math.hypot(y-c[0],z-c[1])
    g.quad(at(-1,i-1),at(1,i-1),at(1,i),at(-1,i),col,kind??mat,[[0,0],[w,0],[w,h],[0,h]])
  }
  if(!end){
    // The ends return into the wall. Skip vanishing triangles on the two
    // horizontal lips of a drip edge.
    for(const s of sides)for(let i=1;i<rows.length;i++){
      const a=at(s,i-1),b=at(s,i)
      if(abs(a[1]-b[1])<.0001)continue
      const p:Pt=[a[0],a[1],min(rows[0][1],rows[rows.length-1][1])]
      const q:Pt=[b[0],b[1],p[2]]
      if(abs(a[2]-p[2])>.0001)g.tri(p,a,b,rows[i][2],rows[i][3]??mat)
      if(abs(b[2]-q[2])>.0001)g.tri(p,b,q,rows[i][2],rows[i][3]??mat)
    }
  }
}

function bead(g:Build,x:number,y:number,z:number,w:number,h:number,c:number,mat:number=K.enamel){
  g.quad([x-w/2,y, z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z],c,mat,[[0,0],[w,0],[w,h],[0,h]])
}

// Tangent-cut octagon. Corner pieces on the face plate and reveal meet
// at the same mitres. The slats tilt about their long axes so that both
// the bright leading edge and the shaded return read in the street view.
export function vent(g:Build,w:number,h:number,pale=false,n=6){
  const mid=g.detail(1),near=g.detail(2),m=min(w,h)
  const profile=(r:number,z:number):Pt[]=>{
    const x=w*r/2,y=h*r/2,c=.22*m*r
    return [[-x+c,-y,z],[x-c,-y,z],[x,-y+c,z],[x,y-c,z],
      [x-c,y,z],[-x+c,y,z],[-x,y-c,z],[-x,-y+c,z]]
  }
  const rays:Pt[][]=[profile(1,-.024),profile(.953,.102),profile(.805,.104),profile(.76,.028)]
  const core:Pt=[0,0,.027]
  const colour=pale?glaze:oxblood
  for(let i=0;i<8;i++){
    const j=(i+1)%8
    const [a,b,c,d]=rays
    g.quad(a[i],a[j],b[j],b[i],pale?indigo:umber,K.wood)
    g.quad(b[i],b[j],c[j],c[i],colour,K.lacquer)
    g.quad(c[i],c[j],d[j],d[i],dullGold,K.bronze)
    g.tri(d[i],d[j],core,0x1e2636,K.plain)
  }
  if(!lite){
    const a=profile(.868,.108),b=profile(.901,.108)
    for(let i=0;i<8;i++){
      const j=(i+1)%8
      near.quad(a[i],a[j],b[j],b[i],pale?celadon:gold,K.enamel)
    }
  }
  const pitch=h*.736/n
  for(let k=0;k<n;k++){
    const y=-.368*h+k*pitch
    const edge=(v:number)=>w*.38-max(0,abs(v)-(.38*h-.166*m))
    const x0=edge(y),x1=edge(y+.69*pitch)
    mid.quad([-x0,y,.097],[x0,y,.097],[x1,y+pitch*.69,.034],[-x1,y+pitch*.69,.034],
      pale?0x4c6c73:0x713b34,K.wood,[[0,0],[x0*2,0],[x1*2,pitch],[0,pitch]])
    if(!compact)bead(near,0,y,.102,2*x0,min(.024,.115*pitch),pale?celadon:0xbf7854)
  }
  mid.box(0,-h*.41,.073,max(.047,w*.032),.82*h,.074,pale?glaze:vermilion,K.lacquer)
}

// This is a free-edged spandrel with a continuous through-cut ogee. The
// two faces and underside share a single contour, including the rebate at
// the head. Local X runs down the span, local Y=0 is the underside.
function knee(g:Build,s:number,w:number,h:number,d:number,col:number){
  const path:XZ[]=lite?[[0,1],[.23,1],[.27,.59],[.56,.31],[1,.21],[1,0]]:
    [[0,1],[.19,1],[.21,.858],[.29,.76],[.266,.61],[.32,.47],[.45,.348],[.61,.287],[.74,.318],[.826,.236],[.958,.236],[1,.18],[1,0]]
  const p=(i:number,side:number):Pt=>[w*path[i][0]*s,-h*path[i][1],side*d*.5]
  for(let i=1;i<path.length;i++){
    for(const a of sides)g.tri([0,0,a*d*.5],p(i-1,a),p(i,a),col,K.lacquer)
    g.quad(p(i-1,1),p(i-1,-1),p(i,-1),p(i,1),tint(col,.78),K.wood)
  }
  if(!lite){
    const near=g.detail(2),z=d*.5+.005
    near.quad([s*w*.095,-h*.091,z],[s*w*.43,-h*.091,z],[s*w*.22,-h*.179,z],[s*w*.095,-h*.42,z],gold,K.bronze)
    near.tri([s*w*.16,-h*.201,z+.003],[s*w*.4,-h*.118,z+.003],[s*w*.11,-h*.392,z+.003],celadon,K.enamel)
  }
}

// The two smaller towers formerly had entirely blank sides. A suspended
// acoustic louvre fills that space. On the two taller towers a condensed
// version sits BELOW the large carved plaques so the plaques stay readable.
export function drumBay(f:Build,w:number,h:number,small:boolean,front:boolean){
  const mid=f.detail(1),near=f.detail(2)
  const line=small?.373*h:.129*h
  const ventW=w*(small?.531:.406),ventH=h*(small?.252:.112)
  if(!front){
    vent(f.at(0,line,.029),ventW,ventH,!small,small?7:5)
    const sill=f.at(0,line-ventH*.5-.198)
    course(sill,ventW+.38,[[0,-.035,umber],[.04,.204,umber],[.172,.29,vermilion,K.lacquer],[.21,.29,dullGold,K.bronze],[.25,-.029,umber]],K.wood)
    for(const s of sides)knee(sill.detail(1).at(s*ventW*.438,0,.119),-s,.394,.353,.247,oxblood)
    if(small){
      // Two upright verge timbers carry the abbreviated hood. Slate end
      // ridges turn down at both corners to cap the exposed end grain.
      const z=.506*h
      for(const s of sides){
        mid.box(s*ventW*.57,line-ventH*.5,.064,.167,ventH+.44,.27,vermilion,K.wood)
        mid.beam([0,z+.872,.31],[s*ventW*.778,z+.089,.31],.707,.157,0x35485d,K.roof)
        mid.beam([0,z+.788,.662],[s*ventW*.778,z+.012,.662],.118,.118,oxblood,K.lacquer)
        near.beam([0,z+.944,.623],[s*ventW*.778,z+.165,.623],.091,.058,0x748396,K.enamel)
        knee(mid.at(s*ventW*.57,z+.167,.141),-s,.624,.548,.24,glaze)
      }
      mid.box(0,z+.094,.134,ventW*1.356,.188,.491,umber,K.wood)
      mid.tri([-ventW*.62,z+.216,.28],[ventW*.62,z+.216,.28],[0,z+.818,.28],vermilion,K.wood)
    }
  }
  // A segmented curb with a recessed stone core at the floor seam.
  const base=f.at(0,-.017,.182)
  course(base,w-.38,[[0,-.03,shadowStone],[.132,.235,0x8f8e90],[.21,.231,stone],[.335,.107,0x9a9696],[.392,-.035,stone]])
  if(!compact){
    for(const s of sides){
      const x=s*w*.46
      mid.box(x,.679,.258,.843,.129,.436,umber,K.wood)
      mid.box(x,h-3.478,.287,.831,.235,.416,indigo,K.lacquer)
      near.box(x,h-3.34,.428,.853,.049,.166,gold,K.bronze)
    }
  }
}

// A wrapping stone water table, with an actual splayed side around each
// cut-back corner. The tops remain below the existing walking surface.
export function terraceFoot(g:Build,h:number){
  const path:XZ[]=[[-29,-16.3],[-26.8,-18.5],[26.8,-18.5],[29,-16.3]]
  for(let i=0;i<path.length-1;i++){
    const [f,len]=g.span(path[i+1],path[i])
    const row=f.detail(1)
    course(row,len,[[.034,-.022,stone],[.074,.164,shadowStone],[.19,.164,stone],[.352,.088,0x9d9b9c],
      [.39,-.016,shadowStone],[h-.456,-.018,shadowStone],[h-.29,.091,shadowStone],[h-.209,.136,stone],[h-.094,.136,0xd3ccbc],[h-.02,-.022,stone]],K.carving,.414214)
    const count=i===1?11:1
    for(let j=0;j<count;j++){
      const p=row.at((j+.5-count*.5)*len/count,h*.5,.018)
      const w=(len/count-.223)*.5,H=h*.304
      p.quad([-w,-H,0],[w,-H,0],[w,H,0],[-w,H,0],j%2?0xafaeb0:0xb9b8b9,K.ashlar,[[0,0],[w*2,0],[w*2,H*2],[0,H*2]])
      for(const s of sides){
        const n=h*.221
        p.detail(2).quad([-w,s*H,0],[w,s*H,0],[w-.264,s*n,.052],[-w+.264,s*n,.052],s>0?0xb8b2a8:0xddd7ce,K.carving)
        if(!compact)p.detail(2).quad([s*w,H,0],[s*w,-H,0],[s*(w-.264),-n,.052],[s*(w-.264),n,.052],stone,K.carving)
      }
      if(j%2===0&&!compact)vent(p.at(0,0,.016),1.38,.671,true,3)
    }
  }
}

// Side and rear columns of the archive carry deep longitudinal wall plates.
// Actual raking tie beams return into the wall behind them. At the turn of
// each colonnade the saddle widens to carry the intersecting purlin.
export function returnWalk(f:Build,reach:number,xs:number[],rear=false){
  const row=f.at(0,8.31,reach),mid=row.detail(1)
  const end=xs[xs.length-1],extra=rear?2.738:2.068
  const w=end*2+extra*2
  row.box(0,rear?-.49:-.48,0,w,rear?.555:.543,.637,oxblood,K.wood)
  course(mid,w-.064,[[-.495,.276,umber],[-.463,.361,umber],[-.359,.376,glaze],[-.184,.376,0x205950],[-.149,.394,dullGold,K.bronze],[-.11,.299,gold,K.lacquer]],K.wood)
  for(let i=0;i<xs.length;i++){
    const x=xs[i]
    const p=mid.at(x)
    p.beam([0,-.234,-reach-.187],[0,-.234,.441],.379,.391,umber,K.wood)
    p.box(0,-.416,.452,.301,.297,.061,glaze,K.lacquer)
    if(!compact){
      bead(p.detail(2),0,-.338,.487,.149,.149,gold,K.bronze)
      p.box(0,-.709,.03,1.23,.239,.701,0xaa3930,K.wood)
      p.box(0,-.737,.024,1.283,.066,.726,0x1e565d,K.lacquer)
    }
    for(const s of sides){
      if((i===0&&s<0)||(i===xs.length-1&&s>0))continue
      knee(p.at(.252*s,-.471,.081),s,1.019,.839,.381,glaze)
    }
  }
  // Chamfered bases catch the sun at foot level. The column bases supplied
  // by the main building remain free-standing on the outer edge.
  course(f.detail(1),2*end-.154,[[.095,.161,shadowStone],[.177,.499,shadowStone],[.264,.509,stone],
    [.382,.439,0x99999f],[.559,.439,0xb9b8b4],[.656,.173,stone]],K.ashlar)
}

// The short boundary walls beside the drum towers are fire breaks. A
// pitched coping and toothed masonry shoulders protect the exposed render.
export function firebreak(g:Build){
  const top=5.68
  g.box(0,top-.34,0,5.23,.292,1.381,umber,K.wood)
  for(const s of sides){
    const f=g.at(0,0,0,s<0?PI:0)
    const wall=f.at(0,0,.61)
    course(wall,5.07,[[.044,-.026,shadowStone],[.078,.149,shadowStone],[.168,.15,stone],[.305,.113,0x949499],
      [.973,.113,0x9b9595,K.brick],[1.063,.173,stone],[1.154,-.032,stone]],K.ashlar)
    vent(wall.at(0,3.202,.012),2.46,2.46,true,8)
    for(const k of sides){
      const strip=f.detail(1).at(k*2.188,0,.634)
      strip.box(0,.997,0,.293,4.41,.215,oxblood,K.wood)
      strip.box(0,5.091,.031,.52,.214,.319,glaze,K.lacquer)
      if(!compact)knee(strip.at(-k*.107,5.329,.037),-k,.817,.704,.19,vermilion)
      strip.box(0,.834,.09,.426,.691,.153,shadowStone,K.carving)
    }
    const d=f.detail(1)
    const edge=(x:number,t:number,dy=0):Pt=>[x,top+.438-.544*t+.189*(abs(x)/2.777)**6+dy,t*1.04]
    for(let j=0;j<8;j++){
      const a=5.554*(j/8-.5),b=a+5.554/8
      f.quad(edge(a,0),edge(a,1),edge(b,1),edge(b,0),0x344459,K.roof,[[0,0],[0,2.4],[2.25,2.4],[2.25,0]])
      d.beam(edge(a,1,-.058),edge(b,1,-.058),.122,.143,0x4d5e71,K.enamel)
      if(s>0)d.beam(edge(a,0,-.028),edge(b,0,-.028),.124,.16,0x5f7284,K.enamel)
      if(!compact)d.beam(edge(a,1,-.154),edge(b,1,-.154),.143,.061,dullGold,K.bronze)
    }
    for(const j of sides){
      const x=j*2.5
      f.tri([x,top-.063,0],[x,top-.063,.931],[x,top+.484,0],oxblood,K.wood)
      d.beam(edge(x,0,-.087),edge(x,1,-.101),.155,.163,umber,K.wood)
    }
    d.box(0,top-.287,.816,5.121,.224,.451,vermilion,K.wood)
  }
}

// Hipped side shop surrounds. Scarfed sills, opened louvres and the dark
// framing of the ventilation slot all stay within the existing eave returns.
export function shopWindow(g:Build,w:number,kind:number,side:boolean){
  const f=g.detail(1),near=g.detail(2)
  const trim=kind%2?glaze:oxblood
  const span=w*.5
  const cover=kind%3===0&&!side
  for(const s of sides){
    const frame=f.at(s*(span-.036),0,.236)
    frame.box(0,.041,0,.109,1.214,.195,trim,K.wood)
    if(cover)continue
    // Pivot about the jamb. Two narrow hinged leaves turn outwards.
    // Keep the centre of the pane clear for the interior shadow.
    const t=frame.at(-s*.042,.121,.095,s*(.38+.073*(kind%2)))
    const r=min(.356,(w-.99)*.365)
    if(compact){
      bead(t,-s*r*.5,0,.023,r,1.041,trim,K.wood)
      t.quad([-s*r,0,.023],[-s*r,1.041,.023],[-s*r,1.041,-.031],[-s*r,0,-.031],umber,K.wood)
      continue
    }
    t.box(-s*r*.5,0,0,r,1.041,.056,umber,K.wood)
    const leaf=t.detail(2)
    bead(leaf,-s*r*.5,.069,.033,r*.77,.891,trim,K.lacquer)
    if(!lite){
      for(let j=0;j<5;j++){
        const y=.192+j*.151
        leaf.quad([0,y,.039],[-s*r*.867,y,.039],[-s*r*.867,y-.078,.069],[0,y-.078,.069],0x986044,K.wood)
      }
      for(const y of [.091,.872])leaf.box(0,y,.054,.054,.09,.052,dullGold,K.bronze)
    }
  }
  if(side&&!compact){
    // Upper reveal slants down from the projecting hood to the lintel.
    course(near,w+.184,[[1.35,.16,umber],[1.399,.449,umber],[1.448,.454,0x47627a,K.enamel],[1.596,.119,0x32445c,K.tile]],K.wood)
  }
  if(!lite)for(const s of sides){
    const a=near.at(s*span*.731,-.062,.155,-s*half)
    knee(a,s,.25,.221,.081,umber)
  }
}

export function shopWall(g:Build,w:number,h:number,seed:number,side:boolean){
  const mid=g.detail(1)
  // A continuous staunched wall shoe, bevelled out to a rain lip.
  course(mid,w-.144,[[.139,.158,shadowStone],[.185,.296,shadowStone],[.249,.284,stone],[.303,.194,0x969398]],K.ashlar)
  if(!compact)course(mid,w-.191,[[h-.62,.063,umber],[h-.53,.315,umber],[h-.42,.337,seed%2?indigo:glaze],[h-.38,.282,gold,K.bronze]],K.wood)
  const pitch=w/max(2,Math.round(w/3.86))
  for(const s of sides){
    const x=s*(w/2-.011)
    const saddle=mid.at(x,h-.552,.227)
    knee(saddle,-s,pitch*.289,.449,.158,seed%2?glaze:vermilion)
  }
  if(side&&!lite){
    for(const s of sides){
      const p=g.detail(2).at(s*.342*w,.617,.224)
      // A small through-drain with an internal return and three iron webs.
      bead(p,0,-.184,.002,.414,.194,indigo,K.plain)
      for(const a of [-.121,0,.121])p.box(a,-.19,.013,.034,.206,.041,shadowStone,K.carving)
    }
  }
}

// Two tiers of tiles on the taller shophouses leave the underside of the
// lower roof exposed down the side alleys. Fan the joists into that return.
export function shopCanopy(g:Build,a:number,b:number){
  const d=g.detail(1)
  const row=(side:number,y:number,z:number):Pt=>[side*mix(a,b,z/1.433),y,z]
  for(const [y,z,y1,z1,col] of [[-.218,1.392,-.249,.437,oxblood],[-.249,.437,-.126,0,umber]]){
    d.quad(row(-1,y,z),row(1,y,z),row(1,y1,z1),row(-1,y1,z1),col,K.wood,
      [[0,0],[a*2,0],[a*2,1],[0,1]])
  }
  const count=lite?4:8
  for(let i=-count+2;i<=count;i+=2){
    const t=i/count
    d.beam([t*a,-.159,.012],[t*b,-.271,1.419],.114,.115,i===0?glaze:0x78312e,K.lacquer)
  }
  d.quad([a,.354,.015],[b,-.096,1.433],[b,-.241,1.433],[a,-.181,.015],0x603236,K.wood)
}

// The folded gallery roofs overhang by 1.13 m at both open ends. Carry
// the gable boards all the way to the verge, including the two underside
// faces. The terminal built by galleryRoof previously stopped at the wall.
export function verge(f:Build,x:number,sign:number,depth:number,y:(t:number)=>number){
  const mid=f.detail(1),near=f.detail(2)
  const p=(t:number,out:number,dy:number):Pt=>[x+out*sign,y(t)+dy,t*depth]
  for(let i=0;i<8;i++){
    const a=i/8,b=(i+1)/8
    f.quad(p(a,-.029,-.205),p(b,-.029,-.205),p(b,1.121,-.205),p(a,1.121,-.205),
      i%2?0x87322e:0x7e302c,K.wood,[[0,0],[0,1],[1,1],[1,0]])
    f.quad(p(a,1.121,-.224),p(b,1.121,-.224),p(b,1.121,.038),p(a,1.121,.038),indigo,K.enamel)
    mid.beam(p(a,1.074,-.218),p(b,1.074,-.218),.196,.111,oxblood,K.lacquer)
    if(!compact){
      if(!lite)near.beam(p(a,1.168,-.133),p(b,1.168,-.133),.042,.052,gold,K.bronze)
      if(i>0&&!(i%2))mid.beam(p(a,0,-.286),p(a,1.087,-.286),.16,.161,umber,K.wood)
    }
  }
}

export function gable(g:Build,depth:number,north:boolean){
  const mid=g.detail(1)
  vent(g.at(0,1.19,.097),2.414,1.628,north,6)
  course(mid,3.653,[[.163,.077,umber],[.212,.331,umber],[.273,.384,glaze],[.323,.386,dullGold,K.bronze],[.333,.079,umber]],K.wood)
  for(const s of sides){
    const w=s*2.003
    mid.beam([w,.081,.162],[s*.163,3.397,.162],.187,.212,umber,K.wood)
    mid.beam([w,.053,.186],[s*(depth*.73),.042,.186],.162,.203,oxblood,K.lacquer)
    if(!compact){
      const t=g.detail(2)
      t.beam([w,.121,.255],[s*.163,3.418,.255],.064,.055,dullGold,K.bronze)
      knee(t.at(w,-.026,.149),-s,.705,.343,.179,glaze)
    }
  }
  // The ridge vent has a short king post, supported by a saddle at its foot.
  mid.box(0,2.049,.106,.171,1.529,.216,oxblood,K.lacquer)
  mid.box(0,1.988,.106,.799,.112,.295,glaze,K.lacquer)
  const ridge=g.at(0,2.741,.191)
  // Interlocking bronze shell ribs cover the king-post tenon. The four
  // petals stand proud of the join with a crease down each folded blade.
  ridge.tube([0,0,-.041],[0,0,.102],.423,.386,indigo,8,K.lacquer,true,false)
  ridge.detail(1).tube([0,0,.097],[0,0,.141],.349,.316,dullGold,8,K.bronze,true,false)
  const rim=(t:number,r:number,z:number):Pt=>[r*Math.cos(t*half),r*Math.sin(t*half),z]
  for(let i=0;i<4;i++){
    const tip=rim(i,.268,.15),centre:Pt=[0,0,.221]
    for(const s of sides){
      const side=rim(i+s*.5,.147,.158)
      ridge.detail(1).tri(centre,tip,side,s<0?celadon:glaze,K.enamel)
    }
  }
}

// At a bend in the arcade the two roofs share a valley, but independent
// wall planes leave the return visible. The diagonal tie lies on the true
// bisector from the existing wall mitre to the existing column centre.
export function bend(g:Build,from:XZ,to:XZ,y:number,h:number,north:boolean){
  const [frame,span]=g.span(from,to,y+h-.219)
  const d=frame.detail(1),a=span*.5-.15
  frame.box(0,-.099,0,span+.282,.244,.253,umber,K.wood)
  for(const s of sides){
    const side=d.at(0,0,.124*s,s<0?PI:0)
    bead(side,0,-.027,.012,2*a,.107,north?glaze:vermilion)
    for(const t of sides){
      const b=side.at(a*t,-.088,-.102)
      knee(b,-t,.756,.529,.12,oxblood)
      if(!compact)b.detail(2).box(t*.033,-.14,.094,.224,.235,.078,dullGold,K.bronze)
    }
  }
  d.box(0,-.132,0,.353,.284,.389,glaze,K.lacquer)
  if(!compact)d.box(0,-.156,0,.195,.053,.245,dullGold,K.bronze)
}

// The two passage soffits repeat the trade seal as an eight-sided recess.
// Long side rails carry its tapered bands without obscuring the lanterns.
export function arcade(g:Build,north:boolean){
  const y=4.103,f=g.detail(1).at(0,y,0)
  const board=north?glaze:oxblood
  for(const s of sides){
    f.box(s*1.791,-.134,0,.176,.153,6.52,umber,K.wood)
    f.box(0,-.216,s*2.912,4.529,.241,.323,board,K.lacquer)
    for(const t of sides)knee(f.at(2.129*t,-.204,s*2.912),-t,.931,.707,.226,vermilion)
  }
  const point=(i:number,r:number,drop:number):Pt=>{
    const t=(i+.5)*Math.PI*.25
    return [Math.sin(t)*r,-drop,Math.cos(t)*r]
  }
  const bands=[[1.647,.006,umber],[1.561,.18,board],[1.478,.186,gold],[1.398,.079,umber],
    [.842,.042,board],[.701,.129,dullGold],[.604,.135,celadon],[.541,.047,indigo]]
  for(let i=0;i<8;i++){
    for(let j=1;j<bands.length;j++){
      const [a,u]=bands[j-1],[b,v,c]=bands[j]
      f.quad(point(i,a,u),point(i+1,a,u),point(i+1,b,v),point(i,b,v),c,c===gold?K.bronze:K.lacquer)
    }
    f.tri([0,-.152,0],point(i,.541,.047),point(i+1,.541,.047),i%2?glaze:celadon,K.enamel)
    if(!lite){
      const d=f.detail(2)
      d.beam(point(i,.752,.132),point(i,1.486,.156),.067,.075,umber,K.wood)
      d.tri(point(i+.26,.889,.097),point(i+.5,1.344,.131),point(i+.74,.889,.097),gold,K.bronze)
    }
  }
}

// The gate's two occupied walkways expose their timber construction from
// below. Run the headers exactly between the paired columns. The outer
// landing and both stair throats stay clear of the hanging timberwork.
export function wingCeiling(g:Build){
  const mid=g.detail(1),near=g.detail(2)
  const xs=[-6.46,-2.942,-.65,1.62]
  for(const [i,x] of xs.entries()){
    mid.box(x,-.273,0,.314,.303,5.576,umber,K.wood)
    for(const s of sides){
      const end=mid.at(x,-.266,s*2.302,half)
      if(i>1)knee(end,s,.934,.624,.22,oxblood)
      if(!lite)near.box(x,-.282,s*2.343,.351,.171,.124,dullGold,K.bronze)
    }
    if(i===0)continue
    const x0=xs[i-1],w=x-x0-.333
    const panel=mid.at((x+x0)*.5)
    panel.flat(0,-.061,0,w,4.98,i===2?glaze:oxblood,K.lacquer)
    for(const s of sides){
      panel.box(0,-.178,s*2.414,w,.184,.172,indigo,K.lacquer)
      if(!compact)panel.detail(2).box(0,-.09,s*2.256,w,.048,.069,dullGold,K.bronze)
      if(!lite){
        const centre=s*1.107
        for(const k of sides){
          panel.detail(2).beam([k*w*.446,-.096,centre],[0,-.096,centre+.961],.075,.08,vermilion,K.wood)
          panel.detail(2).beam([k*w*.446,-.096,centre],[0,-.096,centre-.961],.075,.08,vermilion,K.wood)
        }
      }
    }
  }
}

// Split boards, a canted cornice, and the folded awning stored under its
// roof. The solid stall backs face busy side alleys or the open plaza.
export function boothBack(g:Build,w:number,h:number,accent:number,raised=false){
  const mid=g.detail(1),near=g.detail(2)
  const span=w*.5-.133
  const low=raised?.141:.29,high=h-.224
  course(mid,w,[[low-.063,-.021,umber],[low-.013,.071,umber],[low+.036,.089,accent],[low+.102,-.016,oxblood]],K.wood)
  course(mid,w+.083,[[high-.132,-.018,umber],[high-.077,.093,umber],[high+.036,.142,accent],[high+.13,-.036,oxblood]],K.wood)
  for(const s of sides){
    mid.box(s*span,.009,.026,.12,h-.11,.107,oxblood,K.wood)
    const f=mid.at(s*span*.5,low+.124,.014)
    const bottom=high-low-.295
    bead(f,0,0,0,span-.179,bottom,0x653434,K.wood)
    const step=(span-.197)/4
    for(let i=0;i<4;i++)bead(f,(i-1.5)*step,0,.01,step-.012,bottom,tint(accent,i%2?.82:.91),K.wood)
    f.box(0,bottom*.22,.026,span-.127,.082,.049,umber,K.wood)
    if(!lite){
      f.beam([-s*span*.376,bottom*.224,.025],[s*span*.382,bottom*.74,.025],.061,.066,oxblood,K.wood)
      f.box(0,bottom*.754,.038,span-.144,.061,.059,umber,K.wood)
      near.box(s*(span-.073),high-.522,.108,.278,.102,.046,dullGold,K.bronze)
    }
  }
  if(!lite){
    const y=high-.026
    near.tube([-span+.082,y,.169],[span-.082,y,.169],.088,.088,0xe6bf86,8,K.cloth)
    for(const s of sides){
      const x=s*span*.749
      near.tube([x-.036,y,.169],[x+.036,y,.169],.104,.104,oxblood,8,K.lacquer)
      near.box(x,y-.065,.084,.058,.128,.167,umber,K.wood)
    }
  }
}

// The curved canvas of the two main food stalls is pitched about a ridge
// while the smaller vendors use a shallow asymmetric lean-to. The side
// profiles rest on the crosspieces below, not on the hanging valance.
export function canopyYoke(g:Build,curved:boolean){
  for(const s of sides){
    const x=s*(curved?1.953:1.472),ridge=curved?-.827:.26
    const y=curved?3.347+.144*(abs(x)/2.222)**5:2.97
    const y0=curved?2.744:2.661
    const row=g.detail(1),n=curved?4:1
    row.box(x,y0-.024,ridge,.117,y-y0,.116,umber,K.wood)
    for(const a of sides){
      const p=(t:number):Pt=>[x,y-.067-(curved?.51*t*(2-t):t*(a<0?.253:.417)),ridge+a*t*(curved?1.502:a<0?1.468:1.05)]
      for(let i=0;i<n;i++)row.beam(p(i/n),p((i+1)/n),.102,.085,oxblood,K.wood)
      if(!lite){
        const [,h,z]=p(.64)
        row.beam([x,y0-.016,z],[x,h+.014,z],.068,.073,umber,K.wood)
        const tip=p(.975)
        row.detail(2).box(x,tip[1]-.068,tip[2],.136,.102,.096,dullGold,K.bronze)
      }
    }
    if(!compact){
      const key=row.at(x,y-.083,ridge,s*half)
      key.box(0,-.091,0,.219,.147,.159,glaze,K.lacquer)
      if(!lite)key.detail(3).tube([0,-.021,.084],[0,-.021,.113],.041,.031,gold,8,K.bronze)
    }
  }
}
