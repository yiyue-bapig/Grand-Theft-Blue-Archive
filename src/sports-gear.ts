import {Mesh,type BufferGeometry} from 'three'
import {Build,GeometrySet,K} from './geometry'
import {shell,skin,turn} from './rides-forms'
import {helm} from './rides-launch'
import {PI,TAU,sin,cos,type Pt} from './math'
import type {Campus} from './campus-api'

export type BallKind='basketball'|'football'|'volleyball'
const blue=0x2384ce,navy=0x1d426b,white=0xf4fbff,ice=0x9ae7fa,red=0xf26834,gold=0xffbb32
const sides=[-1,1]
const alloy=0xacbcca
function arc(g:Build,r:number,y:number,w:number,color:number,span=TAU,z=0){
  const p=(i:number,d:number):Pt=>[sin(i*span/36-span/2)*d,y,z+cos(i*span/36-span/2)*d]
  for(let i=0;i<36;i++)g.quad(p(i,r),p(i+1,r),p(i+1,r-w),p(i,r-w),color)
}
function rect(g:Build,w:number,d:number,z:number,c:number){
  for(const s of sides){
    g.flat(s*w/2,.014,z,.066,d,c)
    g.flat(0,.014,z+d*s/2,w+.066,.066,c)
  }
}
function court(g:Build,k:BallKind){
  if(k==='basketball'){
    g.flat(0,.005,4.55,10.65,8.75,blue)
    g.flat(0,.006,4.55,10.38,8.5,0x68b7d5)
    g.flat(0,.007,2.525,3.6,4.45,blue)
    rect(g,10.38,8.5,4.55,white)
    rect(g,3.6,4.45,2.525,white)
    arc(g,1.8,.015,.062,white,PI,4.75)
    arc(g,6.03,.016,.084,white,2.07,.95)
    arc(g,1.245,.017,.058,ice,PI,.95)
    for(const s of sides)g.flat(s*5.155,.016,2.15,.084,3.7,white)
  }else if(k==='volleyball'){
    g.flat(0,.005,0,7.56,12.54,navy)
    g.flat(0,.006,0,7.39,12.37,0x42b3cc)
    g.flat(0,.007,0,7.05,12,0xd99c69)
    rect(g,7,12,0,white)
    for(const j of [-1,0,1])g.flat(0,.015,2.65*j,7.05,.069,white)
  }else{
    rect(g,4.45,2.22,1.11,blue)
    arc(g,1.38,.017,.086,blue,PI,2.22)
    g.flat(0,.016,2.9,.21,.21,blue)
  }
}
function rig(g:Build,k:BallKind){
  if(k==='basketball'){
    g.bevel(0,0,-.115,.71,.185,.75,navy,K.rubber,.065)
    g.post(0,.18,0,.093,3.32,blue,9,K.enamel)
    g.post(0,.18,0,.137,1.2,navy,10,K.rubber)
    g.post(0,1.36,0,.14,.07,gold)
    g.beam([0,2.475,0],[0,3.24,.53],.11,.11,blue,K.enamel)
    g.bevel(0,2.841,.5,1.81,1.024,.083,navy,K.enamel)
    g.box(0,2.912,.55,1.69,.889,.024,white)
    g.box(0,3.05,.57,.63,.5,.016,red)
    g.box(0,3.083,.582,.56,.43,.012,white)
    g.box(0,2.98,.66,.153,.091,.23,red)
    const p=(i:number,r=.25,y=3.05):Pt=>[sin(i*TAU/24)*r,y,.95+cos(i*TAU/24)*r]
    for(let i=0;i<24;i++){
      g.rod(p(i),p(i+1),.022,red,K.enamel,6)
      if(i%2===0)for(const s of sides){
        const mid=p(i+s*2,.191,2.846)
        g.rod(p(i),mid,.007,white,0,4)
        g.rod(mid,p(i+s*4,.14,2.66),.007,white,0,4)
      }
    }
    return
  }
  const net=k==='volleyball',r=net?3.8:1.95,base=net?1.34:.045
  for(const s of sides){
    g.post(r*s,0,0,.052,net?2.4:2.19,white,8)
    g.post(r*s,0,0,net?.094:.061,net?1.4:.252,blue,8)
    for(let j=0;j<3;j++)g.post(r*s,2.05-j*.32,0,.057,.14,net?red:blue,8)
    if(!net){
      g.beam([r*s,2.13,0],[r*s,.042,-.65],.04,.04,navy)
      g.box(r*s,.018,-.325,.067,.063,.65,white)
    }
  }
  g.box(0,2.102,0,2*r,.096,.081,white)
  const depth=(y:number)=>net?0:-.65*(2.15-y)/2.105
  for(let i=0;i<=(net?5:10);i++){
    const y=base+(2.13-base)*i/(net?5:10)
    g.box(0,y,depth(y),2*r,.011,.012,net?navy:white)
  }
  const n=net?38:18
  for(let i=1;i<n;i++){
    const x=i*2*r/n-r
    g.beam([x,base,depth(base)],[x,2.13,0],.012,.011,net?navy:white)
  }
}
function bumper(g:Build,c:number){
  // One continuous rounded collar follows the 1.128 m contact radius.
  // Strips and bosses are set into the surface rather than sticking out.
  const vinyl:[number,number]=[0x223b55,K.rubber],stripe:[number,number]=[c,K.enamel]
  turn(g,'y',[0,0,0],[[-.19,.004],[-.189,.627],[-.114,.781],[.123,.927],[.256,.93],
    [.353,.901],[.402,.862],[.417,.801],[.367,.746],[.156,.705],[.113,.62],[.109,.004]],
    [vinyl,stripe,stripe,vinyl,stripe,[white,K.enamel],stripe,stripe,vinyl,vinyl,[0x426189,K.rubber]],36)
  const rim=[[-.013,.903],[-.026,.98],[.009,1.056],[.069,1.101],[.124,1.123],
    [.137,1.126],[.171,1.126],[.189,1.123],[.239,1.097],[.278,1.055],[.31,.977],[.283,.897]]
  const rings=rim.map(([y,r])=>Array.from({length:48},(_,j):Pt=>{
    const a=j*TAU/48,d=j%4?r:r-.009
    return [d*cos(a),y,d*sin(a)]
  }))
  skin(g,rings,(i,j)=>i===5?[j%4?ice:c,K.enamel]:i===4||i===6?[navy,K.rubber]:vinyl,true,true)
  for(let i=0;i<12;i++){
    const f=g.at(0,0,0,TAU*i/12)
    f.bevel(0,.409,.808,.146,.032,.076,navy,K.rubber,.012)
    if(i%3===0)f.bevel(0,.44,.806,.118,.013,.064,gold,K.lamp,.006)
    else f.post(0,.438,.805,.014,.009,alloy,6,K.car)
  }
  // The padded bucket and helm use the same seat offset as the player.
  g.bevel(0,.101,-.098,.515,.271,.433,navy,K.rubber,.043)
  shell(g,[[0,.32,-.108,.531,.467,.484],[0,.389,-.108,.667,.533,.489],
    [0,.453,-.108,.674,.521,.512],[0,.481,-.109,.597,.453,.591]],
    [stripe,[white,K.rubber],[0xafd7e8,K.cloth]],20)
  shell(g,[[0,.377,-.351,.615,.226,.479],[0,.544,-.391,.703,.196,.459],
    [0,.796,-.447,.712,.163,.471],[0,.86,-.457,.689,.161,.452],
    [0,.934,-.472,.555,.138,.541],[0,.946,-.478,.403,.121,.654]],
    [stripe,stripe,[white,K.enamel],stripe,stripe],18)
  for(const s of sides){
    g.beam([.283*s,.487,-.289],[.279*s,.825,-.381],.042,.049,white,K.rubber)
    g.bevel(.307*s,.412,-.074,.072,.139,.44,navy,K.rubber,.028)
    g.bevel(.307*s,.55,-.074,.082,.045,.462,c,K.enamel,.019)
    g.rod([s*.539,.333,-.49],[s*.589,.45,-.432],.017,navy,K.rubber)
    g.rod([s*.589,.45,-.432],[s*.589,.45,.432],.024,navy,K.rubber)
    g.rod([s*.589,.45,.432],[s*.539,.333,.49],.017,navy,K.rubber)
    g.oval(.303*s,.431,.75,.111,.075,.083,navy,K.rubber,10,5)
    g.oval(.303*s,.453,.778,.091,.058,.075,white,K.lamp,10,5)
    for(let j=-2;j<=2;j++)g.bevel(.164*s,.105,.407+.057*j,.132,.018,.033,navy,K.rubber,.009)
  }
  shell(g,[[0,.101,.534,.284,.212,.48],[0,.228,.535,.177,.176,.492],
    [0,.619,.512,.149,.166,.509],[0,.736,.483,.357,.227,.422],[0,.774,.48,.361,.226,.455],
    [0,.821,.491,.317,.195,.551]], [vinyl,stripe,stripe,[white,K.enamel],stripe],16)
  g.tube([0,.734,.482],[0,.787,.308],.044,.032,alloy,12,K.panel)
  g.bevel(0,.811,.468,.181,.016,.071,navy,K.panel,.006)
  for(let j=-2;j<=2;j++)g.bevel(.031*j,.826,.471,.019,.006,.043,j===2?gold:ice,K.lamp,.003)
}
type Prop=BallKind|'blue'|'gold'|'red'|'gate'|'balloon'|'prize'|'bumper'|'rival'|'helm'|'lake'|'snacks'|'plate'|'pointer'|'spot'|'stool'|'safe'
export class SportArt{
  private cache=new Map<string,BufferGeometry>()
  constructor(private h:Campus){}
  mesh(k:Prop,lines=false):Mesh{
    const key=k+(lines?'+':'')
    let geo=this.cache.get(key)
    if(!geo){
      const {space,studio}=this.h.g.city
      const set=new GeometrySet(space,studio.atlas,true),g=new Build(set)
      switch(k){
        case 'basketball':case 'football':case 'volleyball':if(lines)court(g,k);else rig(g,k);break
        case 'blue':case 'gold':case 'red':case 'safe':{
          const col=k==='gold'?gold:k==='blue'?blue:k==='red'?0xf24357:0x27e1a1
          arc(g,1,.022,.155,col)
          arc(g,.79,.022,.04,white)
          break
        }
        case 'pointer':
          for(const i of sides)g.beam([.147*i,.146,0],[0,0,0],.067,.074,white)
          g.bevel(0,.309,0,.123,.123,.123,gold,K.spark)
          break
        case 'gate':
          for(const s of sides){
            g.post(1.46*s,0,0,.189,.067,navy,8)
            g.post(1.46*s,.057,0,.139,.39,red,8,0,.022)
            g.post(1.46*s,.218,0,.102,.081,white,8,0,.08)
          }
          for(let j=-4;j<=4;j++)g.flat(j*.271,.047,0,.18,.104,gold)
          break
        case 'balloon':case 'prize':{
          const c=k==='prize'?gold:0x23bce4
          g.oval(0,0,0,.265,.315,.265,c,K.car,10,6)
          g.oval(.091,.117,.212,.044,.071,.021,white,K.spark,6,4)
          g.post(0,-.357,0,.047,.085,c,6,0,.014)
          g.rod([0,-.315,0],[.027,-.57,0],.008,navy,0,4)
          g.rod([.027,-.57,0],[-.062,-.831,0],.008,navy,0,4)
          break
        }
        case 'lake':
          for(let i=0;i<56;i++){
            const f=g.at(0,0,0,i*TAU/56)
            f.oval(0,.042,12.3,.45,.21,.17,i%2?red:white,K.car,8,4)
            f.box(0,.05,12.3,1.41,.048,.063,navy)
          }
          break
        case 'bumper':case 'rival':bumper(g,k==='bumper'?blue:red);break
        case 'helm':helm(g,navy);break
        case 'stool':
          g.post(0,.35,0,.32,.097,blue,14,K.enamel)
          g.post(0,.445,0,.277,.033,white,14,K.rubber)
          for(const s of sides)for(const j of sides)g.post(.162*s,0,.162*j,.029,.38,navy,6,K.panel)
          break
        case 'snacks':
          g.bevel(0,.634,0,4.44,.099,.777,0xc6844b,K.wood,.038)
          for(const x of [-2,2])for(const z of [-.286,.286])g.box(x,0,z,.104,.65,.104,navy,K.panel)
          for(const x of [-1.48,0,1.48]){
            g.flat(x,.735,0,1.19,.51,blue)
            g.post(x+.375,.739,0,.089,.177,white,9)
            g.post(x+.375,.915,0,.077,.005,0xa46d32,9)
          }
          break
        case 'plate':
          g.post(0,0,0,.205,.049,white,14,K.enamel,.226)
          for(const j of [-1,0,1])g.oval(.113*j,.095,0,.069,.065,.067,j===1?gold:0xfde3ac,0,8,4)
          break
        case 'spot':g.post(0,0,0,.079,.009,white,10,K.spark);break
      }
      geo=set.get(0,0,0).finish()
      this.cache.set(key,geo)
    }
    const mesh=new Mesh(geo,this.h.g.studio.scenery)
    mesh.name='校园体育·'+k
    mesh.receiveShadow=true
    if(k==='bumper'||k==='rival'){
      const wheel=this.mesh('helm')
      wheel.position.set(0,.789,.308)
      wheel.rotation.set(-.27,0,0,'XZY')
      mesh.add(wheel)
    }
    return mesh
  }
}
