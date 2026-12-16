import {Build,K} from '../geometry'
import {PI,half,sin,tint,blend,type Pt} from '../math'
import {sides} from '../craft'
import {compact,lite} from '../build-mode'
import {inset} from './detail-cabinet'
import {ledge,lip,recess} from './harborRelief'

const ink=0x24333b,steel=0x546873,aluminium=0xb2c0c0,linen=0xffedc0,amber=0xe6a539,rubber=0x192a32
const paint=[0x315d78,0x2f7777,0x945035]

// A turned-down blade cuts sunlight at the top of the reveal. The light
// leading edge and its narrow shaded return read even from street height.
function louvres(g:Build,w:number,h:number,rows:number){
  g.box(0,0,-.024,w,h,.056,steel,K.panel)
  recess(g,0,0,.009,w,h,.049,.037,steel,rubber)
  const step=(h-.113)/rows,x=w*.5-.061
  for(let i=0;i<rows;i++){
    const y=.073+i*step,z=.064
    g.quad([-x,y,z],[x,y,z],[x,y+.75*step,.017],[-x,y+.75*step,.017],aluminium,K.car)
    if(!compact)inset(g,0,y-.019,z,2*x,.019,steel,K.car)
  }
}

function plantRoom(g:Build,style:number){
  // The three fan wells fit the existing casing. Their centre planes sit
  // between the bottom plates and guard bars at y=1.245 above the base.
  const a=g.at(-.1,.021,1.988).detail(1),d=a.detail(2),tone=paint[style]
  a.box(0,-.022,0,4.463,.057,1.064,ink,K.panel)
  for(const x of [-1.386,0,1.386]){
    lip(a.at(x,1.207,0),.449,.404,.074,aluminium,lite?12:18,true)
    if(!lite){
      lip(d.at(x,1.279,0),.455,.437,.017,tone,16,true)
      for(const s of sides)for(const k of sides){
        const v=x+.397*s
        d.post(v,1.182,.375*k,.026,.018,steel,6,K.car)
      }
    }
    for(const s of sides){
      const f=d.at(x,.258,s*.546,s>0?0:PI)
      louvres(f,1.254,.736,lite?4:7)
      if(!compact){
        f.box(0,.749,.031,1.293,.059,.081,tone,K.enamel)
        for(const k of sides)f.box(k*.668,-.24,.017,.048,1.13,.037,steel,K.car)
      }
    }
  }
  const frame=g.at(-1.166,0,-.374).detail(2)
  for(const s of sides){
    frame.box(.567*s,.012,0,.072,2.137,.094,steel,K.car)
    if(!lite)frame.post(.524*s,.229,0,.023,.261,aluminium,7,K.car)
  }
  frame.box(0,2.094,-.017,1.256,.068,.172,tone,K.enamel)
  louvres(frame.at(0,.148,0),.764,.493,4)
  recess(frame,0,1.319,.014,.418,.294,.04,.023,aluminium,0x264357,K.glass)
  if(!compact){
    frame.box(.393,.831,.025,.083,.294,.062,steel,K.car)
    frame.beam([.401,1.016,.044],[.218,1.016,.099],.041,.046,linen,K.car)
    const rear=g.at(-1.244,.92,-2.676,PI).detail(2)
    louvres(rear,1.663,.69,4)
    ledge(rear,0,1.142,0,3.165,[[0,0],[.053,.124],[.088,.125],[.091,0]],tone,K.car)
  }
  // Waterproof flashing and a folded standing seam stay flush against the
  // top of the stair enclosure. Leave its entire walkable plane clear.
  const top=g.at(-1.244,2.573,-1.567)
  top.detail(1).flat(0,.006,0,3.278,2.142,0x768692,K.panel)
  for(const k of sides)top.detail(2).flat(k*.586,.011,0,.055,2.148,aluminium,K.car)
  if(style===1){
    const tank=g.detail(2).at(2.14,0,.205)
    tank.post(0,.334,.751,.034,1.114,0x507879,7,K.coloredGlass)
    for(const y of [.337,1.404])tank.tube([0,y,.678],[0,y,.817],.066,.054,steel,7,K.panel)
    if(!compact)for(let j=0;j<=8;j++)tank.box(.074,.397+j*.105,.763,j%2?.048:.089,.017,.014,linen,K.enamel)
  }
}

function loading(g:Build,style:number){
  const a=g.detail(1),d=g.detail(2),q=g.detail(3),tone=paint[style]
  // A motor sits inside the roll hood. The end cap can be removed without
  // disturbing the diagonal supports or the weather seal down either jamb.
  a.tube([2.137,2.791,.146],[2.482,2.791,.146],.177,.151,tone,9,K.car)
  d.tube([2.467,2.791,.146],[2.517,2.791,.146],.123,.107,aluminium,8,K.car)
  a.box(0,2.886,.854,4.426,.07,.061,tone,K.enamel)
  for(const s of sides){
    const x=s*1.919
    a.box(x,.178,.184,.059,2.434,.114,rubber,K.rubber)
    inset(d,x,.199,.245,.022,2.361,aluminium,K.car)
    a.beam([s*1.961,2.368,.226],[s*1.961,2.903,.794],.069,.071,steel,K.car)
    if(!compact){
      const bumper=d.at(s*1.813,.413,.191)
      bumper.bevel(0,0,0,.147,.661,.129,ink,K.rubber,.026)
      for(const y of [.07,.531])bumper.tube([0,y,.052],[0,y,.075],.029,.028,aluminium,6,K.panel)
      d.beam([x,2.419,.325],[x,2.848,.325],.042,.06,aluminium,K.car)
    }
    const f=d.at(.889*s,.284,.17)
    recess(f,0,0,.002,.415,.139,.018,.023,steel,rubber)
    f.box(0,.072,.04,.296,.027,.044,aluminium,K.car)
  }
  const casework=d.at(2.078,1.128,.262)
  casework.box(0,0,0,.193,.409,.078,tone,K.enamel)
  inset(casework,0,.209,.044,.141,.129,ink,K.darkGlass)
  for(const s of sides)casework.tube([.044*s,.122,.036],[.044*s,.122,.068],.027,.022,s>0?0xcc5535:linen,7,K.enamel)
  if(lite)return
  q.rod([2.076,1.537,.267],[2.076,2.649,.267],.018,aluminium,K.car)
  for(const y of [1.661,2.239])d.box(2.076,y,.262,.078,.049,.081,ink,K.panel)
  // Shallow handling stamps on the shutter, with a recessed twin window.
  for(const k of sides){
    const p=d.at(k*.612,1.619,.176)
    p.bevel(0,0,0,.844,.301,.055,tone,K.panel,.027)
    recess(p,0,.036,.034,.761,.231,.031,.022,aluminium,0x2d4758,K.darkGlass)
    p.quad([-.326,.067,.039],[-.172,.067,.039],[-.079,.23,.039],[-.233,.23,.039],0x71888b,K.glass)
  }
}

// Low signs with no lettering. A winged wheel, a descending ramp and two
// wakes under a packet boat distinguish the three surviving warehouses.
function badge(g:Build,style:number){
  const a=g.detail(1),d=g.detail(2),tone=paint[style]
  a.bevel(0,-.338,0,1.896,.676,.093,tone,K.enamel,.039)
  if(style===0){
    lip(a.at(0,0,.043),.251,.178,.052,linen,lite?10:14)
    for(const k of sides){
      for(let j=0;j<3;j++){
        const x=.816-.109*j,y=.118-j*.096
        d.quad([.228*k,y,.062],[x*k,y+.049,.062],[(x-.056)*k,y-.017,.062],[.226*k,y-.059,.062],linen,K.car)
      }
      a.rod([0,0,.08],[0,.202*k,.08],.018,linen,K.car,5)
    }
    d.tube([0,0,.044],[0,0,.083],.087,.064,amber,8,K.bronze)
  }else if(style===1){
    for(const s of sides){
      for(const y of [-.251,.052])a.beam([0,y,.078],[.283*s,y+.096,.078],.029,.027,linen,K.enamel)
      a.box(.283*s,-.154,.078,.029,.302,.029,linen,K.enamel)
      a.beam([.283*s,.148,.078],[0,.244,.078],.029,.027,linen,K.enamel)
      for(let j=0;j<3;j++)d.box(s*(.55+j*.041),-.083+j*.083,.077,.258,.026,.026,amber,K.enamel)
    }
    a.box(0,-.245,.078,.029,.302,.029,linen,K.enamel)
    d.beam([-.14,.196,.078],[.14,.101,.078],.035,.027,amber,K.enamel)
  }else{
    a.quad([-.61,.021,.063],[.539,.062,.063],[.413,-.08,.063],[-.467,-.08,.063],linen,K.car)
    a.box(.006,.046,.062,.534,.101,.035,linen,K.car)
    a.box(.079,.147,.061,.187,.102,.035,amber,K.car)
    for(let j=0;j<12;j++){
      const p=(i:number,t:number):Pt=>[(i/12-.5)*1.394,-.163+.04*sin(PI*i/3)+t,.065]
      d.quad(p(j,0),p(j+1,0),p(j+1,.043),p(j,.043),0x93d4da,K.enamel)
    }
  }
  if(!compact)for(const s of sides){
    d.box(s*.895,-.243,.052,.033,.486,.026,aluminium,K.car)
    for(const y of [-.201,.205])d.tube([s*.895,y,.065],[s*.895,y,.084],.023,.023,ink,6,K.panel)
  }
}

function canopy(f:Build,width:number,col:number){
  const a=f.detail(1),d=f.detail(2)
  const L=width*.5
  a.quad([-L,.181,.017],[-L,.059,.528],[L,.059,.528],[L,.181,.017],col,K.car)
  a.box(0,.007,.517,width,.06,.057,blend(col,linen,.36),K.car)
  for(const s of sides){
    const x=(L-.201)*s
    d.beam([x,.071,.524],[x,.218,.036],.058,.063,steel,K.car)
    a.tri([L*s,.009,.536],[L*s,.182,.019],[L*s,.059,.011],col,K.car)
  }
}

export function depotFinish(g:Build,w:number,d:number,h:number,style:number){
  const c=style===2?2.36:.61,tone=paint[style]
  plantRoom(g.at(0,h+.166,0),style)
  loading(g.at(0,0,-d/2-.515,PI),style)
  for(const s of sides){
    const a=g.at(w*s*.5,0,0,s*half),width=d-2*c
    // Above the lower ribbon windows, but below all of the upper floor
    // lights. Keep a return at the downpipe and the exposed service risers.
    if(style!==2&&s<0)badge(a.at(-.43,3.614,.113),style)
    if(style===2)badge(g.at(s*(w-c)*.5,3.616,(d-c)*.5,s*PI/4).at(0,0,.122),style)
    for(let i=0;3.645+i*3.052<h-.6;i++){
      const y=3.645+i*3.052
      if(s>0&&style!==2)continue
      const f=a.at(-.297,y,0),L=width-1.244
      ledge(f.detail(2),0,.182,.021,L,[[0,0],[.055,.172],[.131,.177],[.146,0]],tint(tone,1.24),K.car)
      if(!compact&&(i===1||i===2&&style!==2))canopy(f,L,tone)
      if(!lite)for(const k of sides){
        const x=k*(L*.5-.283)
        f.detail(3).box(x,.141,.178,.077,.229,.059,steel,K.car)
      }
    }
    // Cast corner guards stay close to the original chamfer. This does not
    // shift the road boundary even in the narrow lane beside the garage.
    const corner=g.at(s*(w-c)*.5,0,-(d-c)*.5,PI-s*PI/4)
    if(style!==2){
      const b=corner.detail(1)
      b.box(0,.124,.008,.581,1.046,.109,tone,K.panel)
      for(const y of [.214,.936])b.box(0,y,.068,.604,.102,.061,amber,K.enamel)
    }else{
      canopy(corner.at(0,3.142,0),2.938,tone)
      if(!lite)louvres(corner.detail(2).at(.077,.237,.093),2.177,.757,5)
    }
  }
}
