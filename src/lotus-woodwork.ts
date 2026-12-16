import {Build,K} from './geometry'
import {compact,lite} from './build-mode'
import {PI,half,corners,mix,type Pt,type XZ} from './math'
import {petal} from './ornament'

const walnut=0x5b392b,cedar=0x9b5439,red=0xae422c,jade=0x316964,
  patina=0x1a484c,brass=0xc49a55,glaze=0x86b9aa,blue=0x40525d
const pair=[-1,1]

// A raking shoulder below the hip of each roof plane. The tongue at the
// top bites into the rising soffit, the root enters the capital at z=0.
function hipBrace(g:Build){
  const f=g.detail(1),d=f.detail(2)
  const knots:XZ[]=[
    [.031,-.611],[.274,-.613],[.45,-.436],[.763,-.365],
    [.876,-.187],[1.084,-.152],[1.235,.089],[1.426,.148],
    [1.574,.386],[1.752,.414],[1.799,.492],[1.782,.596]
  ]
  const upper=(i:number)=>mix(-.009,.912,i/(knots.length-1))
  const at=(i:number,s:number,v:number,pad=0):Pt=>{
    const [z,y]=knots[i]
    return [s*(.157-.052*i/(knots.length-1)+pad),mix(y,upper(i),v),z]
  }
  for(let j=1;j<knots.length;j++){
    const a=j-1
    for(const s of pair){
      f.quad(at(a,s,0),at(j,s,0),at(j,s,1),at(a,s,1),j===9?red:cedar,K.lacquer)
      if(!lite)d.quad(at(a,s,.061,.003),at(j,s,.061,.003),at(j,s,.136,.003),at(a,s,.136,.003),brass,K.bronze)
    }
    f.quad(at(a,-1,0),at(j,-1,0),at(j,1,0),at(a,1,0),walnut,K.wood)
    f.quad(at(a,-1,1),at(j,-1,1),at(j,1,1),at(a,1,1),walnut,K.wood)
  }
  for(const i of [0,knots.length-1])f.quad(at(i,-1,0),at(i,1,0),at(i,1,1),at(i,-1,1),jade,K.enamel)
  // Paired cross arms terminate in a bronze, inset end-grain cap.
  for(const [z,y,w] of [[.474,-.251,1.27],[1.032,.041,.966]]){
    f.bevel(0,y,z,w,.214,.18,patina,K.lacquer,.026)
    for(const s of pair){
      const u=d.at(s*w*.5,y+.107,z,s*half)
      u.box(0,-.086,0,.144,.172,.017,brass,K.bronze)
      if(!compact)u.tube([0,0,.006],[0,0,.029],.074,.047,jade,8,K.enamel)
    }
  }
  if(!lite)for(const s of pair){
    const p=d.at(s*.132,.128,1.284,s*half)
    p.tube([0,0,-.039],[0,0,.015],.076,.055,brass,8,K.bronze)
  }
}

export function hallEaves(g:Build,r:number,h:number){
  const a=PI/8
  for(let i=0;i<8;i++){
    const f=g.at(0,h,0,i*PI/4)
    hipBrace(f.at(0,0,0,a).at(0,0,r*.9))
    // Alternating coffers close the dark gap between the central caisson
    // and the wood lintel. The outer land sits on the structural crossbar.
    const d=f.detail(1),n=f.detail(2)
    const pos=(x:number,y:number,z:number):Pt=>[x*z*Math.tan(a),y,z]
    const band=(x:number,u:number,h:number,z:number,w:number,c:number,k:number)=>{
      d.quad(pos(x,h,z),pos(x,h,w),pos(u,h,w),pos(u,h,z),c,k)
    }
    band(-1,1,-.061,5.083,6.713,walnut,K.wood)
    // Tapered fret panels and small folded lotus leaves on the underside.
    const bays=compact?3:5
    for(let v=0;v<bays;v++){
      const x=(v+.5)*2/bays-1,b=.905/bays
      band(x-b,x+b,-.069,5.384,6.497,v%2?jade:patina,K.lacquer)
      const rafter=(t:number)=>pos(x-b,.005,t)
      d.beam(rafter(5.201),rafter(6.734),.091,.213,cedar,K.wood)
      if(!lite){
        for(const s of pair){
          const heel=pos(x,-.075,5.459),rib=pos(x,-.129,5.989),tip=pos(x,-.077,6.423)
          const l=pos(x+s*b*.517,-.073,5.823),q=pos(x+s*b*.438,-.073,6.133)
          n.tri(heel,rib,l,glaze,K.enamel)
          n.quad(l,rib,tip,q,s>0?glaze:0x64a494,K.enamel)
          n.tri(heel,l,pos(x,-.054,5.842),jade,K.lacquer)
        }
      }
    }
    for(const z of [5.328,6.524]){
      const w=Math.tan(a)*z
      d.beam([-w,-.054,z],[w,-.054,z],.105,.157,red,K.lacquer)
      n.beam([-w,-.136,z],[w,-.136,z],.067,.018,brass,K.bronze)
    }
  }
}

// The original slab has eight clipped sides. All rolled edges meet on
// the angle bisectors, including the diagonal edge by the swim ladder.
export function listeningDeck(g:Build){
  const deck=corners(20,25,2.6),d=g.detail(1)
  const rim=(i:number,y:number,e:number):Pt=>{
    const [x,z]=deck[i%8],s=Math.SQRT2-1
    return [x+Math.sign(x)*e*(Math.abs(x)<9?s:1),y,z+Math.sign(z)*e*(Math.abs(z)<11?s:1)]
  }
  const profile=[
    [.115,-.061,cedar,K.wood],[.115,.048,red,K.lacquer],[.071,.117,walnut,K.wood],
    [-.082,.117,brass,K.bronze],[-.103,.117,jade,K.enamel],[-.154,.068,walnut,K.wood],[-.164,-.005,walnut,K.wood]
  ]
  for(let i=0;i<8;i++){
    const j=(i+1)%8
    const [span,len]=g.span(deck[j],deck[i]),f=span.detail(1),near=f.detail(2)
    for(let k=1;k<profile.length;k++){
      const [y,r,c,m]=profile[k-1],[v,t]=profile[k]
      d.quad(rim(i,y,r),rim(i,v,t),rim(j,v,t),rim(j,y,r),c,m,[[0,y],[0,v],[len,v],[len,y]])
    }
    // Avoid running trim all the way across the bridge threshold.
    const ranges=i===7?[[-len/2,-8.145],[8.145,len/2]]:[[-len/2,len/2]]
    for(const [l,r] of ranges){
      const size=r-l,n=Math.max(1,Math.round(size/2.31))
      const at=(v:number)=>l+size*v/n
      f.box((l+r)/2,-.743,.018,size,.121,.124,walnut,K.wood)
      f.box((l+r)/2,-.608,.016,size,.049,.094,blue,K.panel)
      for(let m=0;m<n;m++){
        const q=f.at((at(m)+at(m+1))*.5,-.381,.023)
        const w=size/n-.096
        q.box(0,-.177,0,w,.393,.062,m%2?0x78452e:0x814b36,K.wood)
        // Two-toned stitching plates cover the lower housing joint.
        if(m>0){
          const u=near.at(at(m),-.389,.057)
          u.bevel(0,-.308,0,.163,.572,.083,blue,K.panel,.016)
          if(!lite)for(const y of [-.147,.126])u.tube([0,y,.034],[0,y,.073],.042,.032,brass,6,K.bronze)
        }
        if(!compact&&m%3===1){
          const box=near.at((at(m)+at(m+1))*.5,-.37,.055)
          box.tube([0,0,-.015],[0,0,.018],.181,.158,brass,8,K.bronze)
          box.tube([0,0,.014],[0,0,.036],.134,.116,patina,8,K.enamel)
          if(!lite)for(let k=-1;k<=1;k++)petal(box,0,-.052,.034,k*.071,k?.091:.135,.018,.016,glaze,K.enamel)
        }
      }
    }
  }
  // Bedded beam seats link the end grain of the existing joists to the
  // two pile bents. The cross bracing clears the swim ladder on the east.
  for(const s of pair){
    const f=d.at(0,0,s*10.86)
    f.bevel(0,-.986,0,18.98,.173,.316,walnut,K.wood,.024)
    for(const x of [-8.98,0,8.98]){
      const q=f.at(x,0,0)
      for(const j of pair){
        if(Math.abs(x+j*1.604)>9.3)continue
        q.beam([j*.314,-1.623,0],[j*1.701,-.915,0],.157,.19,cedar,K.wood)
        q.detail(2).box(j*1.627,-1.034,0,.143,.237,.364,blue,K.panel)
      }
    }
  }
}

// The small exercise shelter is open to the park on both faces. Real
// pierced fanlights spring from the ends of each lintel, above head level.
export function gardenCanopy(g:Build){
  for(const s of pair){
    const f=g.at(0,2.805,s*1.049,s>0?0:PI,1)
    for(const side of pair){
      const u=f.at(side*3.336,0,0)
      const at=(t:number,h:number,z:number):Pt=>[side*(-1.264+t*1.612),-.088-.487*t*t+h,z]
      const n=compact?5:8
      for(let j=0;j<n;j++){
        const a=j/n,b=(j+1)/n
        for(const k of pair)u.quad(at(a,0,.053*k),at(b,0,.053*k),at(b,.097,.053*k),at(a,.097,.053*k),jade,K.enamel)
        u.quad(at(a,0,-.053),at(b,0,-.053),at(b,0,.053),at(a,0,.053),patina,K.lacquer)
        u.quad(at(a,.097,-.053),at(b,.097,-.053),at(b,.097,.053),at(a,.097,.053),brass,K.bronze)
        if(j>1)u.beam(at(a,.037,0),at(b,.102+.487*b*b,0),.043,.049,walnut,K.wood)
      }
      u.beam(at(1,.046,0),[side*.631,-.389,0],.115,.094,jade,K.lacquer)
      if(!lite){
        const d=u.detail(2)
        for(const t of [.54,.773])d.tube(at(t,.04,.046),at(t,.04,.074),.031,.024,brass,6,K.bronze)
      }
    }
  }
  const shelf=g.at(0,.044,-.158,2)
  for(const i of pair){
    const face=shelf.at(0,0,.371*i,i<0?PI:0)
    face.bevel(0,.067,0,.932,.259,.031,patina,K.enamel,.011)
    for(const j of pair){
      face.box(j*.226,.097,.021,.421,.203,.027,walnut,K.wood)
      face.beam([j*.144,.231,.041],[j*.308,.231,.041],.022,.025,brass,K.bronze)
      if(!lite)for(const k of pair)face.rod([j*.226+k*.061,.231,.014],[j*.226+k*.061,.231,.05],.013,brass,K.bronze,5)
    }
  }
}
