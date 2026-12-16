import type { City } from '../city'
import { Build, K, strip } from '../geometry'
import { sides, ladder } from '../craft'
import { PI, half, TAU, sin, cos, sat, mix, smooth, tint, ring, corners, type Pt, type XZ } from '../math'
import { P, crayons, star, flower, pennants } from './kindergartenArt'
import { bend, path, skin, lathe } from './kindergartenForm'
import { steel as S } from './kindergartenTech'
import { bridgeTruss, chick, swingSide, trampolineTies } from './kindergartenWalk'

function shoe(g:Build,x:number,z:number,r:number,col:number){
  const d=g.detail(2)
  g.post(x,0,z,r,.053,S.gasket,14,K.rubber)
  g.post(x,.049,z,r,.037,S.zinc,14,K.car,.924*r)
  g.post(x,.086,z,r*.803,.058,col,14,K.car,r*.668)
  d.post(x,.14,z,r*.678,.032,S.white,14,K.car)
  for(const side of sides)d.post(x+r*.858*side,.086,z,.014,.013,S.basalt,6,K.car)
}

function swingSeat(g:Build,drop:number,color:number){
  const b=g.at(0,-drop,0)
  // Shallow saddle with rolled edges, a rubber underside and a grippy tread.
  // The top at the centre remains at Y=0, the controller's seated hip reference.
  const outline:XZ[]=[[-.239,-.056],[-.229,-.026],[-.198,-.005],[-.147,.005],
    [0,0],[.147,.005],[.198,-.005],[.229,-.026],[.239,-.056],[.224,-.084],
    [.181,-.103],[.139,-.112],[-.139,-.112],[-.181,-.103],[-.224,-.084]]
  const shell=[-1,-.986,-.94,-.82,-.72,-.51,-.275,0,.275,.51,.72,.82,.94,.986,1].map(t=>{
    const q=Math.abs(t)
    const f=q===1?.012:q>.98?.624:q>.93?.911:1
    return outline.map(([z,y]):Pt=>[t*.421,.072*q**3-.045+(y+.045)*f,z*f])
  })
  skin(b,shell.reverse(),(i,j)=>j>=10&&j<=13?S.basalt:i===1||i===12?P.cream:color,K.rubber,false,true)
  for(let i=-3;i<=3;i++){
    const x=.063*i,y=.072*Math.abs(x/.421)**3+.001
    b.tube([x,y+.004,-.139],[x,y+.004,.139],.006,.006,tint(color,.79),6,K.rubber)
  }
  for(const side of sides){
    const x=side*.314
    for(const q of sides){
      const z=q*.154
      b.post(x,.014,z,.046,.035,S.basalt,10,K.car)
      b.post(x,.047,z,.036,.029,S.zinc,10,K.car,.025)
      b.rod([x,.067,z],[x,.423,.048],.013,S.grey,K.car,8)
    }
    const eye=b.at(x,.437,.046)
    bend(eye,path(12,t=>[0,.053*cos(TAU*t),.041*sin(TAU*t)],true),.011,S.zinc,K.car,6,true,[1,0,0])
    b.tube([x,.473,.047],[side*.331,1.053,.038],.031,.031,P.teal,10,K.rubber)
    for(let i=0;i<9;i++){
      const p=i/8
      b.post(x+.017*p*side,.49+p*.529,.047-.009*p,.034,.012,i===0||i===8?P.lemon:0x307b88,9,K.rubber)
    }
    // Short interlinked chain with a flexible cord guard near small hands.
    const gap=drop-.445-1.037
    const at=(t:number):Pt=>[side*(.331+.038*t),1.037+gap*t,.038*(1-t)]
    for(let i=0;i<3;i++){
      const wire=path(21,t=>{
        const [x,y,z]=at(t),a=(t*3.5+i/3)*TAU
        return [x+.008*cos(a),y,z+.008*sin(a)]
      })
      bend(b,wire,.0084,i===1?P.cream:S.zinc,K.car,5)
    }
    b.post(side*.369,drop-.507,0,.027,.086,S.grey,8,K.car)
    for(let i=0;i<4;i++){
      const chain=b.at(side*.369,drop-.224-i*.058,0,i%2?half:0)
      bend(chain,path(10,t=>[.024*cos(t*TAU),.042*sin(t*TAU),0],true),.0085,S.zinc,K.car,5,true)
    }
  }
}

function swings(city:City,g:Build){
  const h=3.04, seat=.49, d=g.detail(1), f=g.detail(2)
  for(const side of sides){
    const x=side*2.33
    swingSide(g.at(x,0,0,side*half).detail(1))
    for(const j of sides){
      const z=j*1.19
      const front=(t:number):Pt=>[x,t*h,z*(1-t)]
      g.tube(front(.012),front(.991),.099,.084,P.blue,16,K.car)
      shoe(g,x,z,.179,P.teal)
      d.tube(front(.047),front(.155),.11,.105,P.lemon,14,K.car)
      d.tube(front(.155),front(.174),.106,.105,P.cream,14,K.panel)
      d.tube(front(.849),front(.973),.116,.135,P.teal,14,K.car)
      f.tube(front(.841),front(.856),.11,.11,S.zinc,12,K.car)
      f.tube(front(.368),front(.387),.108,.108,P.teal,12,K.car)
    }
    bend(g,path(14,t=>[x,.959+.235*sin(t*PI),.824*cos(t*PI)]),.051,P.teal,K.car,9,false,[1,0,0])
    g.collider(x,0,0,.2,3.1,2.31,'prop','metal').camera=false
    const axle=g.at(x,h,0,side*half)
    lathe(axle,[[.107,-.18],[.186,-.17],[.229,-.132],[.244,-.035],[.23,.084],[.205,.131],
      [.167,.143],[.159,.168],[.153,.233],[.107,.29],[.028,.306]],(i,j)=>j<5?P.amber:j<7?P.navy:P.coral,K.car,18)
    axle.tube([0,0,.288],[0,0,.311],.064,.058,P.cream,12,K.car)
    for(let j=0;j<5;j++){
      const a=TAU*j/5
      axle.detail(2).tube([.178*cos(a),.178*sin(a),.124],[.178*cos(a),.178*sin(a),.161],.019,.019,S.basalt,6,K.car)
    }
  }
  g.tube([-2.57,h,0],[2.57,h,0],.112,.112,P.lemon,20,K.car)
  g.collider(0,h-.12,0,5.23,.24,.22,'prop','metal').camera=false
  for(const i of sides){
    const x=i*1.044,a=g.at(x,h,0)
    const item=city.action(g,'swing','荡秋千',[x,seat,0],0,[x,0,1.16],1.82)
    item.base=a.v(0,0,0)
    for(const s of sides){
      const u=x+s*.37,p=d.at(u,h,0,half)
      lathe(p,[[.11,-.088],[.134,-.083],[.149,-.059],[.149,.059],[.137,.083],[.11,.088]],P.teal,K.car,16)
      for(const j of sides){
        p.bevel(0,-.237,j*.054,.101,.145,.037,S.grey,K.car,.014)
        p.detail(2).tube([0,-.202,j*.068],[0,-.202,j*.081],.027,.024,S.amber,6,K.car)
      }
      p.tube([0,-.202,-.088],[0,-.202,.088],.017,.017,S.zinc,8,K.car)
      p.tube([0,0,-.026],[0,0,.026],.154,.154,S.white,16,K.car)
    }
    item.object=city.moving(a,l=>swingSeat(l,h-seat,i===1?P.melon:P.lemon))
    item.object.rotation.order='YXZ'
  }
  for(const s of sides){
    g.plate(ring(s*1.04,0,.92,24,0,2.27),.012,0x569caa,K.rubber)
    d.plate(ring(s*1.04,0,.82,24,0,2.18),.018,0x67b8bf,K.rubber)
  }
}

const deck=2.35,run=5.64
function chute(city:City,g:Build,color:number,trim:number){
  const d=g.detail(1), f=g.detail(2)
  const height=(z:number)=>.5*deck*(1+cos(PI*sat(z/run)))
  const rim=(z:number)=>.264+.187*(1-smooth(.1,1.59,z))-.193*smooth(run-1.294,run,z)
  const rail=g.collider(0,-.025,run/2,1.30,deck+.027,run,'stairs','metal')
  rail.cap=(x,z)=>g.y+height(g.local(x,z)[1])
  city.action(g,'slide','滑下滑梯',[0,deck,0],0,[0,0,run],1.24)
  // Mirrored, continuous polyethylene trough. The centreline uses the same
  // half cosine as the seated animation. The rim flares and drops at the toe.
  const joints=[run*.26,run*.52,run*.78]
  const lengths=Array.from({length:39},(_,i)=>i*run/38).filter(z=>joints.every(j=>Math.abs(z-j)>.042))
  for(const z of joints)lengths.push(z-.026,z-.014,z+.014,z+.026)
  lengths.sort((a,b)=>a-b)
  // Loft a single closed section. Both the centre of the bed and the bottom
  // use shared tangents. The inner fillet shrinks with the rim, so even the
  // very low flared exit has a monotone wall and no self-intersection.
  const mirror=([x,y,z]:Pt):Pt=>[-x,y,z]
  const sections=lengths.map(z=>{
    const t=smooth(run-1.226,run,z),y=height(z),h=rim(z)
    const seam=joints.some(j=>Math.abs(z-j)<.019)
    const throat=Math.min(h/.264,1)
    const shape:XZ[]=[[0,0],[.238,0],[.356,.007*throat],[.423,.016*throat],
      [.467,.036*throat],[.492,.065*throat],[.51,.11*throat],[.531,.683*h],[.54,h-.011],
      [.549,h+.028],[.582,h+.059],[.619,h+.066],[.656,h+.057],[.686,h+.032],
      [.702,h-.004],[.702,.736*h],[.706,.682*h],[.706,.614*h],[.703,.557*h],
      [.696,.006],[.679,-.054],[.646,-.096],[.591,-.122],[.487,-.133],[.308,-.112],[0,-.102]]
    return shape.map(([x,v],j):Pt=>{
      const inset=seam&&j>=9&&j<24?.005:0
      // Leave the rolled lip proud of the painted play mat at the exit.
      return [x*(1+t*.059)-inset,y+v+.024*t*t*t-(j>=9&&j<14?inset:0),z+t*.053*(1-x/.71)]
    })
  })
  const paint=(i:number,k:number)=>{
    const j=Math.min(k,49-k)
    if(joints.some(v=>Math.abs((lengths[i]+lengths[i+1])*.5-v)<.011))return j<6?tint(color,.948):tint(trim,.79)
    if(j<4)return j===3?tint(color,.978):color
    if(j===4)return P.cream
    if(j===16)return 0xffdf94
    if(j>=21)return tint(trim,.83)
    return j===10||j===11?tint(trim,1.08):trim
  }
  const loop=(r:Pt[])=>r.concat(r.slice(1,-1).reverse().map(mirror))
  const rows=sections.map(loop)
  skin(g,rows,paint,K.car,false,true)
  // Round the mouth round its entire perimeter; bridge each bed interval
  // separately at the end, rather than leaving a flat plate through the toe.
  const nose=sections[sections.length-1]
  const rolled=(inset:number,dz:number)=>nose.map(([x,y,z],i):Pt=>[
    x-inset*Math.min(1,x/.31)*Math.max(-1,Math.min(1,(i-11)/3)),
    y+inset*(i<=11?-1:i<15?(i-15)*.25:i<19?0:1),z+dz])
  const end=rolled(.019,.031)
  skin(g,[loop(nose),loop(rolled(.005,.019)),loop(end)],(_,k)=>Math.min(k,49-k)<4?color:trim,K.car,false,true)
  for(const s of sides){
    const b=g.collider(s*.617,-.012,run/2,.142,deck+.507,run,'rail','metal')
    b.cap=(x,z)=>{const zz=g.local(x,z)[1];return g.y+height(zz)+rim(zz)+.063}
    b.camera=false
    for(const front of [true,false]){
      const r=front?end:sections[0],v=s===1?r:r.map(mirror)
      const hub:Pt=[s*(front?.643:.606),front?.067:deck+.047,front?run+.036:0]
      const flip=front===(s>0)
      const face=(a:Pt,b:Pt,c:Pt,paint:number)=>flip?g.tri(a,c,b,paint,K.car):g.tri(a,b,c,paint,K.car)
      for(let j=0;j<4;j++){
        face(v[j],v[j+1],v[25-j],color)
        face(v[j+1],v[24-j],v[25-j],color)
      }
      for(let j=4;j<21;j++)face(v[j],v[j+1],hub,trim)
      face(v[21],v[4],hub,trim)
    }
    const connector=f.at(s*.612,deck+.22,.004,s*half)
    connector.bevel(0,-.146,.082,.207,.288,.04,P.teal,K.enamel,.018)
    for(const j of sides)connector.tube([0,.084*j,.098],[0,.084*j,.122],.03,.024,S.zinc,7,K.car)
    for(const z of joints){
      const x=.709+.043*smooth(run-1.226,run,z),y=height(z)+.034
      const bearing=d.at(x*s,y,z,s*half)
      bearing.tube([0,0,-.031],[0,0,.012],.055,.047,tint(trim,.684),14,K.panel)
      bearing.tube([0,0,.012],[0,0,.024],.033,.031,S.zinc,12,K.car)
      bearing.detail(2).tube([0,0,.024],[0,0,.027],.014,.014,S.basalt,6)
    }
    const hand=path(13,t=>[s*.641,deck+.345+.405*sin(t*PI)-.069*t,.366-.802*cos(PI*t)])
    bend(d,hand,.044,P.teal,K.car,9,false,[1,0,0])
    for(const p of [hand[0],hand[13]]){
      const base=p[2]<0?deck:height(p[2])+rim(p[2])-.034
      d.post(p[0],base,p[2],.055,p[1]-base+.052,P.teal,12,K.car)
      d.post(p[0],base-.009,p[2],.079,.117,P.lemon,12,K.car,.06)
      f.post(p[0],base+.106,p[2],.063,.019,S.zinc,12,K.car)
    }
  }
  // Steel cradles below each bolted joint are swept as a continuous U.
  const low=joints[2],seat=height(low)-.119
  d.bevel(0,.011,low,1.055,seat-.01,.269,P.teal,K.rubber,.047)
  f.bevel(0,.011,low,1.109,.051,.308,S.gasket,K.rubber,.021)
  for(const s of sides)f.tube([.476*s,.087,low],[.476*s,.087,low+.15],.029,.026,S.zinc,8,K.car)
  f.bevel(0,deck-.024,-.012,.921,.043,.144,0xffc46e,K.enamel,.02)
  for(const z of [-.043,-.01,.023])f.rod([-.415,deck+.019,z],[.415,deck+.019,z],.006,0xe5974b,K.rubber,6)
  for(const z of joints.slice(0,2)){
    const h=height(z)-.147
    const bow:Pt[]=[[-.427,.029,z],[-.427,h-.149,z]]
    for(let j=1;j<=4;j++){
      const a=j*half/4
      bow.push([-.278-.149*cos(a),h-.149+.149*sin(a),z])
    }
    bend(g,[...bow,...bow.slice().reverse().map(([x,y,z]):Pt=>[-x,y,z])],.073,P.blue,K.car,10)
    for(const s of sides){
      shoe(d,.427*s,z,.128,P.teal)
      f.post(s*.427,h-.356,z,.084,.088,S.zinc,11,K.car)
    }
  }
  for(let i=0;i<3;i++)for(const s of sides){
    d.beam([0,.022,run+.77+i*.36],[s*.32,.022,run+.54+i*.36],.077,.012,P.cream,K.line)
  }
}

function canopy(g:Build,e:number,color:number,edge:number){
  const d=g.detail(1),radius=1.556
  const roof=(x:number)=>{
    const t=Math.abs(x/radius)
    return e+.689*(.5+.5*cos(PI*sat(t)))+.046*t**8
  }
  const section:XZ[]=[[-1.495,-.052],[-1.545,-.011],[-1.546,.073],[-1.498,.128],[-1.441,.157],
    [0,.168],[1.441,.157],[1.498,.128],[1.546,.073],[1.545,-.011],[1.495,-.052],[0,-.047]]
  const cols=Array.from({length:25},(_,i)=>radius*(1-i/12))
  skin(g,cols.map(x=>section.map(([z,y]):Pt=>[x,roof(x)+y,z])),(i,j)=>j>=4&&j<6?color:j===3||j===6?P.lemon:edge,K.enamel,false,true)
  for(const s of sides){
    const f=g.at(0,0,0,s>0?0:PI)
    const row=(x:number):Pt=>[x,roof(x)-.038,1.362]
    const low=(x:number):Pt=>[x,e-.178+.157*cos(x*PI*.671)**2,1.362]
    for(let i=0;i+1<cols.length;i++){
      const a=cols[i],b=cols[i+1]
      f.quad(low(a),low(b),row(b),row(a),P.lemon,K.panel)
    }
    bend(f.detail(1),cols.map(low),.039,edge,K.car,6)
    const rim=f.at(radius,roof(radius)+.054,0,half)
    for(let i=0;i<section.length;i++){
      const [z0,y0]=section[i],[z1,y1]=section[(i+1)%section.length]
      rim.tri([-z0,y0-.054,0],[-z1,y1-.054,0],[0,0,0],edge,K.enamel)
    }
    f.rod([radius,e+.099,-1.503],[radius,e+.099,1.503],.111,edge,K.car,12)
    for(const j of sides){
      f.oval(radius,e+.099,j*1.503,.112,.112,.112,edge,K.car,10,5)
      const block=f.detail(2).at(radius,e+.096,j*1.241,half)
      block.tube([0,0,.095],[0,0,.12],.061,.057,P.cream,12,K.enamel)
      block.tube([0,0,.12],[0,0,.132],.032,.03,S.zinc,7,K.car)
    }
    bend(f.detail(1),cols.map(x=>[x,roof(x)-.073,1.091]),.044,P.teal,K.enamel,7)
    for(const x of [-1.09,1.09])f.detail(1).post(x,e-.139,1.091,.095,roof(x)-e+.067,P.amber,12,K.car,.127)
  }
  for(const z of [-1.034,-.494,.494,1.034]){
    bend(d,cols.map(x=>[x,roof(x)+.162,z]),.019,P.lemon,K.car,5)
  }
  const body=g.collider(0,e-.181,0,3.103,1.052,3.032,'roof','metal')
  body.cap=(x,z)=>g.y+roof(g.local(x,z)[0])+.163
  const petal=d.at(0,e+.243,1.422)
  lathe(petal,[[.391,0],[.39,.041],[.361,.087],[.31,.094],[.236,.08],[.199,.043]],0xffbc58,K.gold,22)
  flower(petal,0,0,.107,.344,P.snow,edge)
}

function porthole(g:Build){
  // An actual circular through-hole in the moulded guard, with a flared edge.
  const d=g.detail(1)
  const count=32
  for(const s of sides){
    const f=g.at(0,0,0,s>0?0:PI)
    const p=(i:number,outer=false):Pt=>{
      const a=TAU*i/count,u=cos(a),v=sin(a),m=1/Math.max(Math.abs(u),Math.abs(v))
      return outer?[1.085*u*m,.501+.495*m*v+.065*cos(u*m*PI)*Math.max(0,v*m),.052]:[.295*u,.507+.295*v,.052]
    }
    for(let i=0;i<count;i++)f.quad(p(i,true),p(i+1,true),p(i+1),p(i),P.lemon,K.panel)
    lathe(f.at(0,.507),[[.343,.035],[.336,.088],[.301,.112],[.268,.079],[.264,-.002]],P.melon,K.car,24)
    for(const a of sides){
      star(f.detail(1),a*.717,.488,.063,.161,P.snow)
      f.detail(2).tube([a*.924,.173,.046],[a*.924,.173,.072],.033,.028,S.zinc,8,K.car)
    }
  }
  bend(g,path(18,t=>[(t*2-1)*1.074,.989-.068*cos(t*TAU),0]),.079,P.melon,K.car,8)
  d.bevel(0,.009,0,2.16,.089,.118,P.amber,K.car,.028)
  g.collider(0,0,0,2.27,.997,.112,'rail','metal').camera=false
}

function playhouse(city:City,g:Build,index:number){
  const d=g.detail(1),f=g.detail(2)
  const color=index===0?P.amber:0xf99839
  const edge=index===0?P.melon:P.amber
  const e=deck+2.13
  g.collider(0,deck-.201,0,2.55,.201,2.55,'platform','wood')
  g.bevel(0,deck-.201,0,2.55,.201,2.55,P.teal,K.panel,.074)
  d.bevel(0,deck-.221,0,2.387,.076,2.388,S.grey,K.car,.031)
  for(let j=-4;j<=4;j++){
    d.bevel(0,deck-.006,j*.273,2.43,.021,.257,j%2?0xf3b97b:0xe8ac6d,K.wood,.008)
    for(const s of sides)f.post(s*.97,deck+.013,j*.273,.019,.006,S.zinc,8,K.car)
  }
  for(const s of sides)for(const j of sides){
    const x=s*1.09,z=j*1.09
    g.post(x,0,z,.109,e+.192,P.blue,14,K.car)
    g.disc(x,0,z,.119,e,'prop','metal').camera=false
    for(const y of [deck-.28,deck+.052,e-.29])d.post(x,y,z,.14,.156,P.lemon,12,K.car)
    f.post(x,.154,z,.122,.055,P.snow,9)
    f.post(x,.216,z,.125,.072,P.mint,9)
    shoe(g,x,z,.184,P.teal)
    d.rod([x,deck+1.69,z],[x*.55,e,z],.071,P.teal)
    d.rod([x,deck-.647,z],[x*.593,deck-.224,z],.049,P.teal,K.car,7)
    d.rod([x,deck-.647,z],[x,deck-.224,z*.593],.049,P.teal,K.car,7)
  }
  for(const s of sides){
    bend(g,[[s*.814,deck,1.1],[s*.814,deck+.953,1.1],[s*.822,deck+1.024,1.1],
      [s*.876,deck+1.068,1.1],[s*1.104,deck+1.068,1.1]],.052,P.lemon,K.enamel,8)
  }
  canopy(g,e,color,edge)
  chick(g.at(0,e+.028,-1.411,PI).detail(1),index)
  d.bevel(0,e-.121,1.321,1.069,.115,.147,P.teal,K.panel,.043)
  d.bevel(0,e-.144,1.332,.807,.038,.108,0xffe0a5,K.lamp,.015)
  city.lamp(g,0,e-.398,1.344,.841)
  g.post(0,e+.763,0,.044,1.08,P.teal,8)
  g.oval(0,e+1.852,0,.084,.084,.084,P.lemon)
  g.tri([0,e+1.772,0],[0,e+1.212,0],[.894,e+1.495,0],index?P.coral:P.mint,K.flag,[[0,1],[0,1],[1,0]])
  const side=index===0?-1:1
  porthole(g.at(side*1.118,deck,0,side*half))
  if(index===0){
    const stair=g.at(0,0,-3.225,PI)
    stair.incline(0,0,0,1.657,deck,3.91,P.beech,K.wood,'wood',13,.205)
    for(let i=0;i<13;i++){
      const z=1.955-3.91*i/13,y=deck*(i+1)/13
      stair.detail(1).bevel(0,y-.019,z-.063,1.591,.027,.071,i%2?0xffda85:P.cream,K.rubber,.011)
      stair.detail(2).box(0,y+.002,z-.129,1.366,.004,.021,0xc58659,K.rubber)
    }
    for(const a of sides){
      const x=.835*a
      stair.beam([x,.01,1.975],[x,deck,-1.97],.109,.311,P.teal)
      stair.rod([x,.821,1.974],[x,deck+.825,-1.97],.069,P.lemon)
      for(let i=0;i<=7;i++){
        const t=i/7
        stair.post(x,deck*t,1.964-3.926*t,.039,.855,P.blue,7)
      }
      const b=stair.collider(x,0,0,.135,deck+.92,3.91,'rail','metal')
      b.cap=(x,z)=>stair.y+.874+deck*sat(.5-stair.local(x,z)[1]/3.91)
      b.camera=false
    }
  }else{
    for(const j of sides)g.rod([j*.863,deck+.948,-1.115],[j*.863,deck,-1.115],.059,P.lemon)
    ladder(city,g,0,deck,-1.249,PI,deck,false)
  }
  chute(city,g.at(0,0,1.27),index===0?P.lemon:P.butter,index===0?P.amber:P.melon)
}

function playBridge(g:Build){
  bridgeTruss(g.at(0,deck))
  const w=3.65, d=g.detail(1)
  for(let i=0;i<14;i++)g.box((i-6.5)*w/14,deck-.159,0,w/14-.014,.159,1.634,i%2?P.beech:0xea9e65,K.wood)
  g.collider(0,deck-.176,0,w,.176,1.64,'platform','wood')
  for(const s of sides){
    const z=.802*s
    g.bevel(0,deck-.233,z,w+.101,.188,.118,P.teal,K.enamel,.032)
    const rail=path(14,t=>[(t-.5)*w,deck+.914+.079*sin(t*PI),z])
    bend(g,[[-2.013,deck+.925,1.09*s],[-1.981,deck+.925,.914*s],[-1.926,deck+.925,.836*s],...rail,
      [1.926,deck+.925,.836*s],[1.981,deck+.925,.914*s],[2.013,deck+.925,1.09*s]],.077,P.amber,K.enamel,8,false,[0,1,0])
    g.collider(0,deck,z,w,.99,.111,'rail','wood').camera=false
    for(let i=0;i<12;i++){
      const x=w*(i/11-.5)
      d.post(x,deck-.061,z,.037,.982+.079*sin(i*PI/11),crayons[i%6],7,K.enamel)
      d.oval(x,deck+.475+.151*cos(i*TAU/11),z,.079,.119,.079,i%2?P.mint:P.lemon,K.enamel,7,4)
    }
  }
  pennants(d,[-1.971,deck+2.329,.971],[1.971,deck+2.329,.971],.144,.274)
}

function trampoline(city:City,g:Build){
  trampolineTies(g.detail(2))
  const r=1.594
  g.post(0,0,0,r,.071,P.teal,48,K.rubber)
  g.disc(0,0,0,r,.161,'platform','carpet')
  g.post(0,.049,0,r*.844,.115,P.navy,48,K.rubber)
  const sleeve:XZ[]=[[1.574,.029],[1.601,.058],[1.607,.127],[1.594,.178],[1.56,.199],[1.439,.209],[1.377,.197],[1.337,.17],[1.327,.116]]
  const rows=path(60,t=>[cos(TAU*t),0,sin(TAU*t)],true).map(([x,,z])=>sleeve.map(([u,y]):Pt=>[x*u,y,z*u]))
  skin(g,rows.reverse(),(i,j)=>j<=1?P.teal:j===2?P.mint:j>=6?P.teal:i%10<5?P.lemon:P.amber,K.rubber,true)
  strip(g.detail(1),ring(0,0,1.26,48),.025,.167,P.cream,K.line,true)
  const star:XZ[]=Array.from({length:10},(_,i)=>{const a=i*PI/5,b=i%2?.384:.824;return [b*sin(a),-b*cos(a)]})
  g.plate(star,.17,P.lemon,K.line)
  g.plate(star.map(([x,z])=>[x*.812,z*.812]),.177,P.amber,K.line)
  city.action(g,'spring','蹦床弹跳',[0,.162,0],0,undefined,1.51)
}

function mat(g:Build){
  g.slab(corners(23,19.5,.84),-.031,0,0x429d93,K.rubber,'carpet')
  g.plate(corners(22.76,19.26,.76),.003,0x71b9a8,K.rubber)
  const d=g.detail(1)
  strip(d,corners(22.1,18.6,.916),.071,.011,0xfff4cb,K.line,true)
  // Painted rubber, not raised stepping stones. The pattern continues below both towers.
  for(const [x,z,r,c]of [[-4.18,-.45,4.32,0x61aca3],[.97,-.14,3.73,0x64afa5],[7.36,.59,3.134,0x489da7]]){
    g.plate(ring(x,z,r,32),.005,c,K.rubber)
  }
  const xs=[-3.54,2.66]
  for(const x of xs){
    for(const j of sides)d.flat(x+.683*j,.009,3.278,.046,4.329,P.cream)
    d.plate(ring(x,5.36,1.081,18),.011,0x92cdc0,K.rubber)
  }
  for(let i=0;i<8;i++){
    const z=6.804-i*1.297
    const a=i===2||i===5||i===7?[-1,1]:[0]
    for(const s of a){
      const h=d.at(-8.681+s*.524,.007,z)
      h.plate(corners(1.004,1.156,.19),0,P.cream,K.rubber)
      h.plate(corners(.888,1.035,.156),.006,crayons[i%6],K.rubber)
      for(let n=0;n<=i%4;n++){
        const j=n-i%4*.5
        h.plate(ring(j*.184,0,.069,7),.009,P.snow,K.line)
      }
    }
  }
  for(let i=0;i<14;i++){
    const u=i/13
    const p=d.at(-6.61+11.1*u,0,6.847+.831*sin(PI*u),.61*sin(i*1.344))
    const r=.264+i%2*.055
    p.plate(ring(0,0,r,16),.01,crayons[(i+1)%6],K.rubber)
    if(i%3===0){
      for(let j=0;j<5;j++)p.at(0,0,0,j*TAU/5).plate(ring(0,.413*r,.197*r,9,0,.324*r),.014,P.cream,K.line)
      p.plate(ring(0,0,.196*r,10),.018,P.lemon,K.line)
    }else{
      const side=i%2?1:-1
      p.plate(ring(.011,.014,.241*r,11,0,.405*r),.014,P.cream,K.line)
      for(let j=0;j<3;j++)p.plate(ring((j-1)*.198*r,-.497*r,.039+j*.004*side,9),.014,P.cream,K.line)
    }
  }
}

export function playground(city:City,g:Build){
  const f=g.at(-109.9,.076,-12.6)
  mat(f)
  playhouse(city,f.at(-3.54,.01,-2.74),0)
  playhouse(city,f.at(2.66,.01,-2.74),1)
  playBridge(f.at(-.44,.01,-2.74))
  swings(city,f.at(7.36,.009,.59))
  trampoline(city,f.at(7.408,.01,6.205))
  city.item('ball',f.p(-6.66,.019,2.19))
  city.item('ball',f.p(3.275,.019,-7.36))
  city.mark('彩虹滑梯',f.p(-3.54,deck,-1.47),'游乐')
  city.mark('双人秋千',f.p(7.36,.48,.59),'游乐')
}
