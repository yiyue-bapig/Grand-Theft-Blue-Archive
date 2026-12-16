import {Build,K} from '../geometry'
import {lite,compact} from '../build-mode'
import {abs,min,max,half,sin,tint,type Pt,type XZ} from '../math'
import {sides} from '../craft'
import {trades,type Trade} from './marketRooms'

const dark=0x512327,cedar=0x8b3927,amber=0xe7a958,roof=0x41546a

// Steam kitchens have high side intakes rather than the timber vents of
// low-humidity shops. Fold the blades so the shadow gaps remain visible.
export function vent(g:Build,trade:Trade,side:number){
  const air=trade==='mart'||trade==='cakes'||trade==='dough'||trade==='buns'
  const col=air?0x607987:0x84442e,c=air?0xa7bbc1:0xad6437
  if(side>0&&air){
    const v=g.at(0,.471,0)
    const n=lite?5:8
    for(let i=0;i<n;i++){
      const a=i*Math.PI*2/n
      const p=(t:number,r:number,z:number):Pt=>[Math.cos(t)*r,sin(t)*r,z]
      v.quad(p(a,.097,.03),p(a+.14,.374,.035),p(a+.68,.337,.066),p(a+.58,.092,.061),c,K.enamel)
    }
    v.tube([0,0,.012],[0,0,.101],.093,.089,amber,6,K.bronze)
    v.tube([0,0,.004],[0,0,.107],.393,.415,roof,lite?8:15,K.panel,false)
    if(!lite)for(let i=-2;i<=2;i++){
      const l=Math.sqrt(.418**2-(.141*i)**2)
      v.detail(3).rod([.141*i,-l,.121],[.141*i,l,.121],.012,0x363942,K.panel,4)
    }
  }else{
    const n=air?5:7
    for(let i=0;i<n;i++){
      const y=(i+.17)*.921/n,t=y+.101
      g.quad([-.543,y,.105],[.543,y,.105],[.543,t,.003],[-.543,t,.003],col,air?K.enamel:K.wood)
      g.quad([-.543,y-.027,.105],[.543,y-.027,.105],[.543,y,.105],[-.543,y,.105],c,K.lacquer)
    }
    if(!lite)g.detail(3).box(0,.019,.122,.039,.904,.034,dark,K.panel)
  }
  for(const j of sides){
    g.box(j*.557,-.021,.032,.072,.981,.156,air?roof:dark,air?K.panel:K.wood)
    if(!lite)g.box(0,.435+j*.468,.051,1.224,.068,.173,col,air?K.panel:K.wood)
  }
}

// A folded hanging split curtain on the outer edge of the service hatch.
// Leave the hardware, shutters and ventilation panels on the wall exposed.
function valance(g:Build,w:number,c:number,n:number,seed:number){
  const panels=seed%2?3:5
  for(let i=0;i<panels;i++){
    const a=w/panels
    const drop=.34+.16*sin(i*.77+seed)
    const pt=(u:number,t:number):Pt=>[
      (i-panels*.5+.5+(u-.5)*(.975-t*.041))*a,
      -t*(drop+.068*sin(Math.PI*u)),t*(.044*sin(u*7+i)+.054)]
    for(let j=0;j<n;j++){
      const x=j/n,y=x+1/n
      const k=tint(c,j%2?.86:1)
      g.quad(pt(x,.871),pt(y,.871),pt(y,0),pt(x,0),k,K.cloth)
      g.quad(pt(x,1),pt(y,1),pt(y,.871),pt(x,.871),amber,K.silk)
    }
  }
}

export function loadingBay(g:Build,w:number,h:number,id:Trade){
  const [fabric,glaze,,seed]=trades[id],f=g.detail(1)
  const e=min(3.1,w*.462)/2+.447
  const high=min(h-.945,3.578)
  // The edge turns down over the existing wooden canopy. It supports a
  // standing seam cap, with its wall flashing tucked into the red beam.
  const pt=(x:number,t:number):Pt=>[x,3.179+(high-3.179)*(1-t)**1.42,.014+t*1.078]
  for(let i=0;i<3;i++){
    const a=i/3,b=(i+1)/3
    f.quad(pt(-e,a),pt(-e,b),pt(e,b),pt(e,a),roof,K.roof,[[-7,a*3],[-7,b*3],[7,b*3],[7,a*3]])
  }
  f.box(0,3.097,1.096,2*e+.07,.106,.076,0x677582,K.enamel)
  for(const s of sides){
    const x=s*e
    for(let i=0;i<3;i++){
      const a=i/3,b=(i+1)/3
      f.quad([x,3.139,pt(x,a)[2]],[x,3.139,pt(x,b)[2]],pt(x,b),pt(x,a),tint(roof,.73),K.panel)
    }
    if(!compact){
      const q=f.detail(2)
      q.beam([s*1.752,2.647,.041],[s*1.752,3.055,.958],.096,.104,dark,K.wood)
      q.box(s*1.752,2.509,.102,.142,.424,.139,cedar,K.wood)
      q.box(s*1.752,2.599,.178,.158,.064,.047,glaze,K.lacquer)
    }
  }
  if(!lite)for(let i=-3;i<=3;i++){
    const x=i*e*.312
    for(let k=0;k<3;k++)g.detail(2).beam(pt(x,k/3),pt(x,(k+1)/3),.039,.047,0x738aa0,K.capTile)
  }
  if(seed%3!==0){
    const short=id==='kettle'
    const width=short?1.837:3.042,x=short?-.477:0
    f.box(x,2.978,1.013,width+.157,.076,.086,dark,K.wood)
    valance(f.at(x,2.993,1.052),width,fabric,lite?3:6,seed)
  }else{
    // Two small reed blinds are rolled up to admit carts below the eave.
    for(const s of sides){
      const x=s*.783
      f.tube([x-.737,2.955,.968],[x+.737,2.955,.968],.095,.095,0xd4985f,lite?5:9,K.bamboo)
      for(const j of sides)f.detail(2).box(x+j*.463,2.849,.987,.062,.205,.21,fabric,K.silk)
    }
  }
}

// A cut timber bracket in the local YZ plane. Only its cheek and exposed
// lower edge are bevelled by the colour change. The upper edge seats in
// the continuous wooden ceiling under the curved tile field.
function corbel(g:Build,paint:number,long:boolean){
  const edge=long?1.027:.944
  const profile:XZ[]=[[.075,-.302],[edge,-.283],[edge,-.455],[edge-.18,-.513],
    [.586,-.509],[.449,-.695],[.274,-.765],[.075,-.765]]
  const p=(x:number,i:number):Pt=>[x,profile[i][1],profile[i][0]]
  for(const s of sides){
    const x=.083*s
    for(const [a,b,c] of [[0,1,4],[1,2,3],[1,3,4],[0,4,5],[0,5,6],[0,6,7]])
      g.tri(p(x,a),p(x,b),p(x,c),cedar,K.wood)
  }
  for(let i=1;i<7;i++)g.quad(p(-.083,i),p(.083,i),p(.083,i+1),p(-.083,i+1),i===3?paint:dark,K.wood)
  g.box(0,-.459,edge-.117,.42,.162,.223,paint,K.lacquer)
  if(!lite){
    const q=g.detail(2)
    q.box(0,-.48,edge-.113,.493,.053,.254,amber,K.bronze)
    q.box(0,-.387,edge-.133,.665,.101,.217,cedar,K.wood)
    q.box(0,-.31,edge-.226,.849,.064,.125,dark,K.wood)
    q.detail(3).tube([0,-.396,edge-.017],[0,-.396,edge+.027],.049,.039,amber,8,K.bronze)
  }else if(!compact){
    g.detail(2).quad([-.193,-.439,edge],[.193,-.439,edge],[.193,-.395,edge],[-.193,-.395,edge],amber,K.bronze)
  }
}

function gableEnd(g:Build,d:number,H:number,c:number){
  for(const s of sides){
    // Shell of the verges, centred on the round crest left by the gable.
    const f=g.detail(1)
    f.beam([s*.55,H*.56,0],[s*d*.778,.125,0],.124,.158,cedar,K.wood)
    f.beam([s*.32,-.013,0],[s*d*.818,-.013,0],.156,.146,dark,K.wood)
    f.beam([s*.808,-.012,0],[s*.808,H*.531,0],.15,.152,c,K.lacquer)
    f.box(s*.808,.074,-.134,.159,.127,.282,dark,K.wood)
    if(lite)continue
    const q=g.detail(2)
    q.beam([s*.947,H*.502,.071],[s*d*.746,.11,.071],.035,.043,amber,K.bronze)
    q.beam([s*.853,.126,.046],[s*d*.438,.54,.046],.08,.072,0xb7673b,K.wood)
    q.box(s*.807,.196,.029,.267,.146,.181,amber,K.bronze)
  }
}

export function roofFinish(g:Build,w:number,d:number,floors:number,gable:boolean,id:Trade){
  const [c,glaze]=trades[id],sx=gable?1.011:1.17,sz=gable?1.186:1.308
  const W=w/2+sx,D=d/2+sz,H=gable?1.195+min(w,d)*.204:1.597+min(w,d)*.19
  for(let k=0;k<4;k++){
    const b=g.at(0,0,0,half*k)
    const side=k%2?d:w,dep=(k%2?w:d)*.5
    if(gable&&k%2)gableEnd(b.at(0,0,W+.016),D,H,c)
    const reach=dep-(floors-1)*(gable?.075:.185)
    for(const j of sides){
      const x=side*(side>12?.272:.238)*j
      corbel(b.at(x,0,reach,0,1),c,k%2===0)
    }
  }
  // Low bronze couplings follow the authored ridge, leaving the wings
  // and its walkable flanks clear. Each wraps over the existing raised beam.
  const r=gable?W:W*(floors>2?.29:w<8?.485:.761)
  const s=gable?1:min(1.42,max(.45,min(W,D)/4))
  if(!gable){
    // Follow the exact hip-soffit mitre used by roof(), not a flat ceiling.
    // A fork bears the return of each eave at the top of the corner post.
    const dx=min(W*.275,max(W*.172,1.24)),dz=min(D*.275,max(D*.179,1.2))
    for(const i of sides)for(const j of sides){
      const point=(u:number):Pt=>[(W-dx*(1-u))*i,-.289+(.04+s*.87*.83)*u,(D-dz*(1-u))*j]
      const a:Pt=[(w*.5-(floors-1)*.185)*i,-.711,(d*.5-(floors-1)*.185)*j]
      const f=g.detail(1)
      f.beam(a,point(.668),.189,.213,cedar,K.wood)
      f.beam(point(.097),point(.822),.199,.159,c,K.lacquer)
      if(!lite){
        const q=f.detail(2)
        q.beam(a,point(.313),.143,.116,dark,K.wood)
        const [x,y,z]=point(.512)
        q.box(x,y-.177,z,.271,.246,.278,glaze,K.lacquer)
        q.box(x,y-.13,z,.317,.048,.319,amber,K.bronze)
      }
    }
  }
  const top=(x:number)=>H+(gable?.577*.344:.205*.87*s)*abs(x/r)**6+(gable?.312:.37*s)
  const plate=g.detail(2)
  for(const part of [-.58,0,.58]){
    const u=r*part,L=u-.115,R=u+.115
    const path:XZ[]=gable?[[-.181,-.218],[-.206,-.036],[-.126,.044],[.126,.044],[.206,-.036],[.181,-.218]]:
      [[-.218,-.28],[-.246,-.054],[-.127,.044],[.127,.044],[.246,-.054],[.218,-.28]]
    const p=(x:number,i:number):Pt=>[x,top(x)+path[i][1]*s,path[i][0]*s]
    for(let i=0;i<path.length-1;i++){
      plate.quad(p(L,i),p(R,i),p(R,i+1),p(L,i+1),i===2?glaze:0xa56c42,K.bronze)
      if(!lite)for(const j of sides){
        const x=j<0?L:R
        plate.tri(p(x,i),p(x,i+1),[x,top(x)-.186*s,0],0x694739,K.bronze)
      }
    }
  }
}
