import type {City} from '../city'
import {Build,K} from '../geometry'
import {C,ladder,lantern,railing,sides,stairRails} from '../craft'
import {PI,half,abs,min,max,hypot,mix,tint,clamp,type Pt,type XZ} from '../math'
import {exhibit} from './chamberCases'
import {surround,bracket,canopy} from './chamberCornice'
import {caseLight,inset,strap} from './detail-cabinet'
import {verge,bend,gable,arcade} from './chamberFinish'

const ruby=0xcf3d32, crimson=0x8d262b, frame=0x603039, timber=0x602e2e
const jade=0x23665e, gold=0xe9ae55, honey=0xffdd8b
const tiles=0x383e58, ridge=0x515972

// Flush veneer needs only the exposed face. Leave the actual frame and the
// mullions volumetric so the highlights still track an oblique camera.
function inlay(g:Build,x:number,y:number,z:number,w:number,h:number,col:number){
  g.quad([x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z],col)
}

export function plaque(g:Build,name:string,width:number,h:number){
  g.box(0,-.033,0,width+.19,h+.089,.24,frame,K.wood)
  g.box(0,-.006,.114,width+.073,h+.04,.071,gold,K.gold)
  g.sign(0,0,.16,width,h,name,honey,0x312b39)
  for(const s of sides){
    const x=s*(width/2+.14)
    g.box(x,.16*h,0,.135,.71*h,.15,timber)
    g.detail(2).box(x,.38*h,.058,.177,.27*h,.086,gold,K.gold)
  }
}

// A double layer of red joinery, recessed panes, and a fret with brass inlays.
// The trim shares its plane across bays so there are no seams at the corners.
export function sash(g:Build,w:number,h:number,pattern:number,upper=false){
  const d=g.detail(1),n=g.detail(2),f=g.detail(3)
  const bottom=upper?.69:.86,top=h-.74,dy=top-bottom
  const tall=pattern%3===1,blue=pattern%5===3
  g.box(0,.13,.044,w-.062,h-.17,.108,crimson,K.wood)
  g.box(0,bottom-.095,.118,w-.39,dy+.21,.106,frame,K.wood)
  const panecolor=blue?0x62748b:upper?0xffdbb5:0xd9ae7f
  const pane=w*.5-.255
  const low=tint(panecolor,.676),high=tint(panecolor,1.146)
  g.quad([-pane,bottom,.178],[pane,bottom,.178],[pane,top,.178],[-pane,top,.178],panecolor,
    blue?K.glass:K.coloredGlass,undefined,undefined,[low,tint(panecolor,.76),high,panecolor])
  const l=w*.5-.26
  const panes=w>3.8?4:w>2.3?3:2
  for(let i=0;i<=panes;i++){
    const x=-l+2*l*i/panes
    d.box(x,bottom-.04,.208,.092,dy+.08,.115,ruby,K.wood)
    if(i===panes)continue
    const u=x+l/panes,p=2*l/panes
    d.box(u,.164,.149,p-.084,bottom-.32,.119,ruby,K.wood)
    inlay(n,u,.237,.211,p-.19,bottom-.467,0xb8352d)
    if(!upper){
      // Raised rails, shadowed returns and a folded metal lip. Only the
      // outer leaves get projecting hinge pins.
      for(const s of sides){
        const a=u+s*(p*.5-.046),b=a-.039*s
        n.quad([a,bottom,.255],[b,bottom,.18],[b,top,.18],[a,top,.255],timber,K.lacquer)
        inset(f,b,.273,.215,.019,bottom-.548,gold,K.bronze)
      }
      inset(n,u,bottom-.227,.215,p-.142,.029,frame)
      if(pattern%3===1&&(i===0||i===panes-1)){
        const side=i===0?-1:1
        for(const y of [bottom+.282,top-.231]){
          const a=side*l
          n.box(a-side*.063,y-.054,.222,.179,.111,.092,timber,K.wood)
          strap(n.at(a,y,.268),side,.157)
        }
      }
    }
    if(tall){
      inlay(n,u,bottom+.27,.20,.034,dy-.54,crimson)
      for(const y of [bottom+.25,top-.26])inlay(n,u,y,.202,p,.043,crimson)
    }else{
      const y=bottom+dy/2
      for(const a of sides)for(const b of sides){
        n.quad([u,y+.359*b,.201],[u+a*p*.419,y,.201],[u+a*p*.365,y,.201],[u,y+.295*b,.201],crimson)
      }
      inlay(f,u,y-.044,.204,.087,.087,gold)
    }
    inlay(f,u,top+.176,.104,p-.12,.18,frame)
    inlay(f,u,top+.241,.109,p*.44,.046,gold)
  }
  for(const y of [bottom-.065,top])d.box(0,y,.225,w-.29,.108,.154,ruby,K.wood)
  if(!upper){
    n.box(0,bottom-.118,.22,w-.246,.063,.227,timber,K.lacquer)
    n.box(0,bottom-.103,.331,w-.246,.019,.019,gold,K.bronze)
  }
  for(const i of sides){
    const x=i*(w/2-.096)
    g.box(x,.095,.174,.19,h-.12,.204,ruby,K.wood)
    d.box(x,.132,.193,.222,.307,.232,frame)
    n.box(x,.43,.192,.217,.037,.237,gold,K.gold)
  }
  d.box(0,.071,.166,w+.014,.102,.33,timber,K.wood)
  d.box(0,h-.421,.162,w+.014,.261,.31,ruby,K.wood)
  n.box(0,h-.42,.322,w-.059,.053,.024,gold,K.gold)
}

export function bookshelf(g:Build,w:number,h=2.32){
  const d=g.detail(2),n=g.detail(3)
  g.box(0,0,.06,w,h,.156,0x48292b,K.wood)
  for(const s of sides)g.box(s*(w/2-.051),0,.254,.105,h,.466,0x905137,K.wood)
  const covers=[0x314f62,0x815656,0x437673,0x99504a,0xab7550,0x475070,0x798659]
  for(let j=0;j<=5;j++){
    const y=j*(h-.086)/5
    g.detail(1).box(0,y,.261,w+.015,.082,.5,C.cedar,K.wood)
    if(j===5)break
    const count=Math.floor((w-.36)/.28)
    for(let i=0;i<count;i++){
      const dw=(w-.31)/count,x=(i-(count-1)/2)*dw
      const a=(11*i+17*j+Math.floor(abs(g.x*7)))%13
      if(a<5){
        for(let k=0;k<3;k++){
          const xx=x+dw*(k-1)*.292
          d.box(xx,y+.079,.299,dw*.265,.226+.026*((i+j+k)%4),.281,covers[(a+k)%7])
          inlay(n,xx,y+.14,.444,.042,.079,0xffebcb)
        }
      }else{
        for(let k=0;k<3;k++){
          const b=y+.083+k*.088
          d.box(x,b,.298,dw-.017,.081,.243,0xffebcb)
          d.box(x,b+.062,.304,dw-.008,.023,.264,covers[(a+k)%7])
          inlay(n,x-dw*.28,b,.44,.024,.078,0x63503a)
        }
      }
    }
  }
}

// Both wings are built on one continuous polyline. At the two diagonal joints
// this gives the tiles, balcony, walls and collision polygons the same mitres.
function sweep(line:XZ[]){
  const normals:XZ[]=line.slice(1).map(([x,z],i)=>{
    const dx=x-line[i][0],dz=z-line[i][1],l=hypot(dx,dz)
    return [-dz/l,dx/l]
  })
  const mitres:XZ[]=line.map((_,i)=>{
    const a=normals[max(0,i-1)],b=normals[min(i,line.length-2)]
    const l=1+a[0]*b[0]+a[1]*b[1]
    return [(a[0]+b[0])/l,(a[1]+b[1])/l]
  })
  const point=(i:number,d:number):XZ=>[line[i][0]+d*mitres[i][0],line[i][1]+d*mitres[i][1]]
  return {line,point,strip:(a:number,b:number)=>[
    ...line.map((_,i)=>point(i,a)),...line.map((_,i)=>point(i,b)).reverse()
  ]}
}
type Course=ReturnType<typeof sweep>
const rear=-3.27,front=3.27,overhang=6.56,deck=6.06,floor=4.65,top=9.42
const height=(v:number,flare:number)=>3.96*(1-v)**1.55+flare*(.30+.68*v*v)

function galleryRoof(g:Build,course:Course,north:boolean){
  const {line,point}=course
  const count=line.length-1
  const far=g.detail(1),d=g.detail(2)
  for(let i=0;i<count;i++){
    const [f,len]=g.span(line[i],line[i+1])
    const start=i===0,end=i===count-1
    const lo=(z:number)=>f.local(...point(i,z))[0]-(start?1.13:0)
    const hi=(z:number)=>f.local(...point(i+1,z))[0]+(end?1.13:0)
    const flare=(t:number)=>((1-t)**8*(start?1:.24)+t**8*(end?1:.24))
    const n=Math.ceil(len*1.15),m=8
    // A shared cap avoids a false ledge between the two roof planes when
    // sprinting over the ridge. Blend up to the rounded top of the ridge beam.
    const back=-4.85
    const poly=[f.xz(lo(back),back),f.xz(hi(back),back),f.xz(hi(overhang),overhang),f.xz(lo(overhang),overhang)]
    g.space.polygon(poly,g.y-.32,g.y+4.66,'tile','roof',(x,z)=>{
      const [u,w]=f.local(x,z)
      const v=clamp(w/(w<0?back:overhang),0,1)
      const edge=flare(clamp((u-lo(w))/(hi(w)-lo(w)),0,1))
      const cap=clamp((.705-abs(w))/.475,0,1)
      return f.y+mix(height(v,edge)+.077,height(0,edge)+.312,cap)
    })
    for(const depth of [back,overhang]){
      const p=(t:number,v:number,dy=0):Pt=>{
        const z=depth*v
        return [mix(lo(z),hi(z),t),height(v,flare(t))+dy,z]
      }
      const edge=(t:number,v:number,dy=0):Pt=>{
        const [x,y,z]=p(t,v,dy),[u,w]=f.xz(x,z)
        return [u,y,w]
      }
      for(let k=0;k<n;k++){
        const t=k/n,q=(k+1)/n
        for(let j=0;j<m;j++){
          const a=j/m,b=(j+1)/m
          const pts=[p(t,a),p(t,b),p(q,b),p(q,a)] as [Pt,Pt,Pt,Pt]
          f.quad(...pts,tiles,K.roof,pts.map(([x,_,z])=>[x/.30,z/.43]))
        }
        g.beam(edge(t,1,-.106),edge(q,1,-.106),.18,.326,ridge)
        g.beam(edge(t,1,-.294),edge(q,1,-.294),.216,.135,timber,K.wood)
        far.beam(edge(t,1,-.213),edge(q,1,-.213),.24,.048,gold,K.gold)
        const inside=(u:number):Pt=>[p(u,.7)[0],-.289,.70*depth]
        f.quad(p(t,1,-.29),inside(t),inside(q),p(q,1,-.29),frame,K.wood)
        if(depth>0){
          g.beam(edge(t,0,.087),edge(q,0,.087),.51,.39,ridge)
          far.beam(edge(t,0,.283),edge(q,0,.283),.261,.101,0x718098)
        }
      }
      const span=hi(depth)-lo(depth),rolls=Math.ceil(span/.30)
      for(let k=0;k<rolls;k++){
        const t=(k+.5)/rolls,z=depth>0?.12:-.12
        const [x,y]=p(t,1)
        const at=(dist:number):Pt=>{
          const [u,w]=f.xz(x,depth+dist*z)
          return [u,y-.081,w]
        }
        far.tube(at(-1),at(1),.112,.108,0x545d75,7)
        d.tube(at(1),at(1.25),.071,.061,0x9b8d71,6)
        if(k%2===0)f.detail(2).beam([x,y-.32,depth],[x,-.299,depth*.67],.114,.11,0x854132,K.wood)
      }
      for(const side of [0,1]){
        if(side===1&&!end)continue
        const terminal=side===0?start:end
        if(terminal){
          const x=(side-.5)*len,sign=side*2-1
          verge(f,x,sign,depth,t=>p(side,t)[1])
          if(depth>0)gable(f.at(x,0,0,sign*half),4.85,north)
        }
        for(let j=0;j<m;j++){
          const a=j/m,b=(j+1)/m
          g.beam(edge(side,a,.11),edge(side,b,.11),.357,.243,ridge)
          far.beam(edge(side,a,.24),edge(side,b,.24),.125,.077,0x8991a2)
          if(terminal){
            const inner=(v:number,y:number):Pt=>[(side-.5)*len,y,depth*v]
            f.quad(inner(a,-.33),inner(b,-.33),inner(b,p(side,b)[1]),inner(a,p(side,a)[1]),ruby,K.wood)
            f.beam(inner(a,p(side,a)[1]-.26),inner(b,p(side,b)[1]-.26),.26,.29,timber,K.wood)
            f.detail(1).box((side-.5)*len,-.27,depth*a,.174,p(side,a)[1],.092,gold,K.wood)
          }
        }
        if(terminal){
          for(const v of [0,1]){
            if(v===0&&depth<0)continue
            const [x,y,z]=p(side,v)
            const tip:Pt=[x+(side-.5)*.7,y+.57,z]
            f.tube([x,y+.12,z],tip,.201,.156,ridge,7)
            f.tube(tip,[tip[0]-(side-.5)*.26,y+.98,z],.145,.028,0x718098,7)
          }
        }
      }
    }
    // Eave band tucked below the open walking deck.
    for(const s of sides){
      const a=point(i,s===1?deck-.16:rear),b=point(i+1,s===1?deck-.16:rear)
      const u=point(i,s===1?deck+.73:rear-1.1),v=point(i+1,s===1?deck+.73:rear-1.1)
      const y=floor-top
      const l=hypot(a[0]-b[0],a[1]-b[1]),w=hypot(u[0]-v[0],u[1]-v[1])
      g.quad([a[0],y-.01,a[1]],[u[0],y-.38,u[1]],[v[0],y-.38,v[1]],[b[0],y-.01,b[1]],tiles,K.roof,[[0,0],[0,3],[w/.3,3],[l/.3,0]])
      g.beam([u[0],y-.46,u[1]],[v[0],y-.46,v[1]],.16,.21,ridge)
      far.beam([u[0],y-.546,u[1]],[v[0],y-.546,v[1]],.19,.063,gold,K.gold)
    }
  }
}

// Compact pier under each timber arcade post. Recessed side brackets avoid
// clipping the camera when a player rounds the acute inner corner.
function pier(g:Build,h:number){
  const d=g.detail(1),n=g.detail(2)
  g.disc(0,0,0,.183,h,'wall','wood')
  g.box(0,0,0,.48,.14,.48,C.shade,K.stone)
  d.post(0,.129,0,.248,.154,C.stone,8,K.stone,.17)
  g.post(0,.138,0,.161,h-.137,ruby,14,K.lacquer,.149)
  for(const y of [.285,h-.43]){
    d.post(0,y,0,.179,.12,frame,9)
    n.post(0,y+.029,0,.182,.042,gold,9,K.gold)
  }
  g.box(0,h-.275,0,.61,.22,.45,ruby,K.wood)
  d.box(0,h-.106,0,1.16,.135,.36,jade)
  for(const s of sides){
    d.beam([0,h-.53,0],[s*.522,h-.087,0],.171,.114,crimson)
    n.box(s*.449,h-.17,0,.178,.13,.389,gold,K.gold)
  }
}

function stair(g:Build){
  const w=2.35,depth=8.85
  const f=g.at(0,0,depth/2)
  f.incline(0,0,0,w,floor,depth,0xb47043,K.wood,'wood',26)
  stairRails(f,w,depth,floor,'red',6)
  for(const s of sides){
    const b=f.collider(s*(w/2-.04),0,0,.16,floor+.94,depth,'rail','wood')
    b.cap=(x,z)=>f.y+.94+floor*clamp(.5-f.local(x,z)[1]/depth,0,1)
    b.camera=false
    const x=s*(w/2+.009)
    f.beam([x,.96,depth/2],[x,.96+floor,-depth/2],.147,.069,timber)
    f.beam([x,-.076,depth/2],[x,floor-.076,-depth/2],.184,.41,crimson,K.wood)
    f.tri([x,0,-depth/2],[x,0,depth/2],[x,floor,-depth/2],timber,K.wood)
    for(let i=1;i<7;i++){
      const t=i/7
      f.detail(1).box(x,0,depth*(.5-t),.12,t*floor,.154,ruby,K.wood)
    }
  }
}

export function hall(city:City,line:XZ[],north=false){
  const g=city.g,course=sweep(line),{point,strip}=course
  const name=north?'听泉轩':'集珍廊'
  const n=line.length-1
  const side=(i:number,z:number)=>g.span(point(i,z),point(i+1,z))
  g.slab(strip(rear-.42,deck+.24),-.028,.118,C.stone,K.tile,'stone','platform',C.shade)
  g.slab(strip(rear-.046,deck),floor-.38,floor,tint(C.cedar,1.05),K.wood,'wood','platform',frame)
  g.slab(strip(rear-.45,deck),top-.371,top-.092,frame,K.wood,'wood','wall',timber)
  g.slab(strip(rear,front),floor,top-.28,crimson,K.wood,'wood','wall')
  const solid=(poly:XZ[])=>g.slab(poly,.09,floor-.28,crimson,K.wood,'wood','wall')
  // The west wing is pierced by a covered reading passage. Its inside faces
  // have real bookshelves and ceiling lanterns all the way to the back lane.
  const [base]=g.span(line[0],line[1])
  const gap=2.28
  const through=base.at(-.55,0,0)
  for(const s of sides){
    const p=s<0?0:1
    solid([point(p,rear),through.xz(s*gap,rear),through.xz(s*gap,front),point(p,front)])
    const wing=through.at(gap*s,.121,0,-s*half)
    if(north)bookshelf(wing,4.32)
    else {
      // Same footprint as the former shelves. The centre of the portico
      // stays open between the lane and the inner court.
      wing.bevel(0,0,.067,4.32,2.934,.166,timber,K.lacquer,.021)
      for(const j of sides)wing.bevel(2.11*j,0,.225,.12,2.928,.441,ruby,K.lacquer,.017)
      for(let n=0;n<3;n++){
        const y=.62+n*.761
        wing.bevel(0,y,.227,4.218,.089,.492,frame,K.wood,.017)
        wing.detail(1).box(0,y+.042,.474,4.197,.012,.009,gold,K.gold)
        if(n)caseLight(wing.at(0,y,.362),3.987)
        for(const j of sides)exhibit(wing.at(1.10*j,y+.089,.322),n,true)
      }
      plaque(wing.at(0,2.451,.197),'珍宝斋',1.331,.441)
    }
    for(const j of sides){
      wing.box(2.76*j,0,.049,.94,3.99,.155,ruby,K.wood)
      wing.box(2.76*j,.18,.139,.66,3.44,.166,crimson,K.wood)
      wing.box(2.76*j,0,.117,1.05,.259,.281,C.shade,K.stone)
    }
    lantern(city,through,0,4.14,s*1.99,.276,0xffb76c)
  }
  through.box(0,4.107,0,gap*2+.1,.205,6.59,frame,K.wood)
  arcade(through,north)
  through.flat(0,.129,0,gap*2-.86,6.62,0x94867d,K.paving)
  for(const j of sides)through.flat(j*1.71,.132,0,.072,6.62,0xf5d8a3)
  for(let i=1;i<n;i++)solid([point(i,rear),point(i+1,rear),point(i+1,front),point(i,front)])
  for(let i=0;i<n;i++){
    for(const s of sides){
      const o=s>0?front:rear
      const [b,len]=side(i,o)
      const f=b.at(0,0,0,s>0?0:PI)
      for(const upper of [false,true]){
        const y=upper?floor:.118,h=upper?top-floor-.31:floor-.49
        const face=f.at(0,y)
        const wall=(x:number,r:number)=>{
          const count=max(1,Math.round(r/(upper?3.26:3.81)))
          const w=r/count
          for(let j=0;j<count;j++)sash(face.at(x+(j+.5)*w),w,h,j+2*i+(upper?2:0),upper)
        }
        if(!upper&&i===0){
          const center=f.local(through.x,through.z)[0]
          wall(-len/2,center-gap+len/2)
          wall(center+gap,len/2-center-gap)
          face.box(center,h-.59,.101,gap*2,.637,.247,ruby,K.wood)
          face.box(center,h-.671,.109,gap*2,.122,.285,jade)
          for(const d of sides)face.box(center+d*gap,0,.14,.238,h,.249,timber,K.wood)
        }else wall(-len/2,len)
        face.box(0,h-.21,.184,len+.074,.237,.397,frame,K.wood)
        if(s<0)continue
        const [edge,w]=side(i,deck-.244)
        if(i>0)bend(g,point(i,front),point(i,deck-.244),y,h,north)
        const e=edge.at(0,y)
        e.box(0,h-.29,0,w+.091,.286,.294,crimson,K.wood)
        e.detail(1).box(0,h-.33,0,w,.064,.337,gold,K.gold)
        const count=Math.ceil(w/4.78)
        for(let j=0;j<count+(i===n-1?1:0);j++){
          let x=-w/2+w*j/count
          if(i===0&&x< -w/2+3.04&&j!==0)continue
          if(i===0&&!upper){
            const mid=e.local(through.x,through.z)[0]
            if(abs(x-mid)<1.25)x=mid+(x>mid?1.8:-1.8)
          }
          pier(e.at(x),h-.116)
          if(!upper&&j>0&&j<count)bracket(e.at(x,h-.064),.517,1.496,false)
          if(j<count&&((j+i)%2===0||i===1)){
            const xx=x+.29*w/count
            lantern(city,e,xx,h-.29,.052,upper?.285:.308,upper?0xe73c2e:0xff8f4c)
          }
        }
        if(!upper&&i===1){
          plaque(e.at(0,2.899,.317),name,4.44,1.072)
          surround(e.at(0,3.435,.499),4.44,1.072)
          canopy(e.at(0,3.742,-.144),3.89,1.021,north?0x326667:0x913632)
          for(const j of sides)lantern(city,e,2.91*j,3.96,.366,.401)
          city.mark(name,e.p(0,0,1.1))
        }
      }
      if(s<0){
        if(i===0){
          const center=f.local(through.x,through.z)[0]
          for(const j of sides){
            const from=center+j*gap,to=j*len*.5
            f.box((from+to)/2,.125,.081,abs(to-from),.386,.321,C.shade,K.stone)
          }
        }else f.box(0,.125,.081,len+.04,.386,.321,C.shade,K.stone)
        for(const y of [floor-.71,top-.78])f.box(0,y,.24,len+.02,.194,.313,jade)
      }
    }
    const [edge,w]=side(i,deck-.045)
    if(i===0){
      const x=-w/2
      railing(edge,[x,0],[x+.395,0],floor,'red')
      railing(edge,[x+2.83,0],[x+6.06,0],floor,'red')
      railing(edge,[x+8.62,0],[w/2,0],floor,'red')
      // Leave 18 mm of overlap so even a short stride crosses the join
      // without a gap or an automatic vault at the last tread.
      stair(edge.at(x+1.609,0,.027))
      // A widened landing brings the foot of the ladder past the projecting eave.
      const landing=edge.at(x+7.34,0,0)
      landing.block(0,floor-.27,1.06,2.56,.27,2.22,C.cedar,K.wood,'platform','wood')
      railing(landing,[-1.23,2.11],[1.23,2.11],floor,'red')
      for(const s of sides)railing(landing,[s*1.23,0],[s*1.23,2.11],floor,'red')
      ladder(city,landing,0,top+.238,.884,0,top+.238-floor,false)
    }else railing(edge,[-w/2,0],[w/2,0],floor,'red')
  }
  for(const side of [0,n]){
    const a=point(side,rear),b=point(side,front)
    const [wall,w]=g.span(a,b)
    const end=wall.at(0,0,0,side===0?0:PI)
    for(const y of [.12,floor]){
      const h=y===floor?top-y-.3:floor-y-.371
      for(const s of sides)sash(end.at(s*w/4,y),w/2,h,2,y===floor)
      end.box(0,y+h-.282,.07,w,.279,.389,frame,K.wood)
      end.box(0,y,.071,w,.17,.473,C.shade)
    }
    if(side===0)railing(g,b,point(side,deck),floor,'red')
    else{
      const [foot]=g.span(b,point(side,deck))
      stair(foot.at(0,0,.018,PI))
    }
  }
  galleryRoof(g.at(0,top),course,north)
}
