import {Euler,Mesh,Quaternion,type BufferGeometry,type Vector4} from 'three'
import type {City} from './city'
import {Build,GeometrySet,K} from './geometry'
import type {Student} from './streetlife-model'
import type {Gesture} from './people-company'
import type {DriverView} from './contracts'
import {finger,fingers,braid,sides,tail,tip,tieJoint} from './student-rig'
import {solve} from './student-rig-solve'
import {fitJoint} from './streetlife-size'
import {abs,angle,clamp,cos,damp,half,max,mix,PI,sin,smooth,TAU,tint,type Pt,vec} from './math'

const canopyColors=[[0x237974,0x73c4ad],[0xc54c43,0xf1976c],[0x425791,0x83a7d6]]
const bamboo=0x975632,gold=0xeeb350
const bun=-1,pot=-2,cup=-3,phone=-4,leaf=-5
const tools={pencil:-6,ledger:-7,print:-8,parcel:-9}
function stationery(g:Build,style:number){
  if(style===tools.parcel){
    // The right palm rests under the taped outer corner.
    g.bevel(-.156,.024,0,.358,.232,.252,0xbc8055,K.wood,.008)
    g.box(-.156,.022,0,.047,.236,.255,0xf1ba70,K.enamel)
    g.box(-.241,.11,.129,.09,.083,.004,0xfff7dc,K.plain)
    for(let i=0;i<7;i++)g.box(-.275+i*.01,.118,.132,i%3?.004:.008,.031,.002,0x343442)
    g.box(-.242,.164,.132,.067,.012,.002,0x137681)
    return
  }
  if(style===tools.pencil){
    g.post(0,-.037,0,.009,.127,0xd55532,8,K.wood)
    g.post(0,-.055,0,.009,.018,0xf5cc88,8,K.wood,.009)
    g.post(0,-.061,0,.002,.009,0xb24532,8,K.wood,.009)
    g.post(0,.078,0,.0095,.008,0xe9b14c,8,K.gold)
    return
  }
  const photo=style===tools.print
  // The right edge is tucked into the carrying palm. The raised page
  // and binding face the reader, with a separately detailed back.
  const x=-.119
  g.bevel(x,-.083,0,.228,.193,.014,photo?0xffecd1:0x265750,K.cloth,.004)
  g.box(x,-.067,-.008,.204,.161,.004,0xfff5d5)
  if(photo){
    g.box(x,-.054,-.011,.18,.132,.002,0x6badbb)
    g.box(x,-.054,-.013,.179,.083,.002,0x78ae86)
    g.oval(x+.037,.042,-.016,.018,.018,.003,0xffd294)
  }else{
    g.box(x,.061,-.011,.144,.019,.002,0xa45547)
    for(let i=0;i<5;i++)g.box(x,.043-.019*i,-.011,.165,.005,.002,i===2?0x9a775a:0x688179)
    g.box(x,-.011,.009,.133,.067,.004,0xf8e1a6)
    g.box(x,.019,.012,.099,.021,.002,0x458075)
    g.box(x-.097,-.082,.008,.013,.191,.004,0xe2a053)
  }
}

// One reusable leaf above the static exercise book. Its hinge is the fitted
// book spine in pelvis space, so breathing or a glance leaves it in place.
const bindHip=vec(...fitJoint(0,.778,0,false))
const spine=vec(...fitJoint(0,.844,.171,false)).sub(bindHip)
function sheet(g:Build){
  const point=(x:number,z:number,y=0):Pt=>[x,.004*sin(x*PI/.112)+y,z]
  const strip=(x:number,z:number,w:number,d:number,y:number,c:number)=>{
    const a=point(x,z,y),b=point(x+w,z,y),p=point(x+w,z+d,y),q=point(x,z+d,y)
    g.quad(a,q,p,b,c)
    g.quad(a,b,p,q,c)
  }
  for(let i=0;i<5;i++)strip(i*.0224,0,.0224,.146,0,0xfff3d3)
  for(let i=0;i<8;i++)strip(.014,.016+i*.013,.056+.023*cos(i*1.71),.002,.0012,0xb2a88f)
  strip(.014,.128,.084,.008,.0011,0xc48f65)
}
function handset(g:Build){
  g.bevel(-.024,.025,0,.079,.151,.013,0x1c3353,K.car,.005)
  g.box(-.024,.025,-.007,.07,.136,.002,0x8bd3fd,K.enamel)
  g.box(-.024,.063,-.009,.059,.031,.001,0xf7fbff)
  for(let i=0;i<3;i++)g.box(-.024,.026-i*.017,-.009,.054,.009,.001,i===1?0x346ab5:0xe5f6ff)
  g.box(-.024,.026,.007,.073,.145,.002,0xc9eafa,K.car)
  g.oval(-.047,.076,.009,.01,.01,.004,0x182440)
}
// Bowed panels meet at the ribs. A lighter double border follows the drops
// of the scalloped hem. The grip at the origin remains inside the fist.
function umbrella(g:Build,style:number){
  const [cloth,accent]=canopyColors[style]
  g.post(0,-.105,0,.016,.196,bamboo,9,K.wood)
  g.post(0,.083,0,.008,.956,0x623f39,8,K.wood)
  g.post(0,1.006,0,.023,.071,gold,10,K.gold,.013)
  g.post(0,-.113,0,.019,.024,gold,10,K.gold)
  g.post(0,.687,0,.022,.068,bamboo,9,K.wood)
  g.oval(0,1.082,0,.02,.026,.02,cloth,K.lacquer)
  const n=12,rows=[.027,.24,.5,.73,.78,.81,.939,.963,1]
  const pt=(i:number,r:number):Pt=>{
    const a=i*TAU/n,peak=cos(i*TAU)
    const radius=r*(.57+.016*peak)
    return [radius*sin(a),1.033-.089*r-.151*r*r+.012*peak*r*r,radius*cos(a)]
  }
  for(let i=0;i<n;i++){
    g.rod([0,.712,0],pt(i,.63),.0032,bamboo,K.wood,4)
    for(let j=1;j<rows.length;j++){
      const u=rows[j-1],v=rows[j]
      const color=j===5||j===7?0xffe3ac:j===8?gold:j===6?accent:i%2?cloth:tint(cloth,1.09)
      for(let k=0;k<3;k++){
        const a=i+k/3,b=i+(k+1)/3
        g.quad(pt(a,u),pt(a,v),pt(b,v),pt(b,u),color,K.silk)
      }
      if(j!==5&&j!==7)g.rod(pt(i,u),pt(i,v),.0029,gold,K.gold,4)
    }
    const tip=pt(i,1)
    g.oval(...tip,.006,.012,.006,gold,K.gold,5,3)
  }
}
function snack(g:Build){
  g.oval(0,.047,0,.056,.048,.055,0xffe5b7,K.plain,15,8)
  for(let j=0;j<8;j++){
    const a=j*TAU/8
    g.rod([.032*sin(a),.085,.032*cos(a)],[.01*sin(a+.39),.098,.01*cos(a+.39)],.005,0xe6b880,0,6)
  }
  g.post(0,-.046,0,.044,.082,0xfffbeb,9,0,.068)
  g.post(0,-.031,0,.05,.012,0xd74434,9,K.silk,.054)
}
function tea(g:Build,kind:number){
  const glaze=0xe3f0de,jade=0x286f74
  if(kind===cup){
    g.post(.033,-.04,0,.025,.013,jade,12,K.enamel)
    g.post(.033,-.029,0,.029,.068,glaze,18,K.enamel,.054)
    g.post(.033,.034,0,.054,.007,jade,18,K.enamel)
    g.post(.033,.041,0,.048,.001,0xb96422,18,K.lacquer)
    return
  }
  g.oval(-.117,.001,0,.079,.059,.074,glaze,K.enamel,18,11)
  g.post(-.117,-.056,0,.043,.008,jade,16,K.enamel)
  g.post(-.117,.054,0,.046,.008,jade,16,K.enamel)
  g.post(-.117,.062,0,.042,.018,glaze,16,K.enamel,.013)
  g.oval(-.117,.084,0,.013,.011,.013,gold,K.gold)
  const loop:Pt[]=[[-.067,-.026,0],[-.025,-.045,0],[-.001,-.033,0],[.003,.031,0],[-.018,.043,0],[-.066,.029,0]]
  for(let i=1;i<loop.length;i++)g.rod(loop[i-1],loop[i],.0094,jade,K.enamel,8)
  g.tube([-.171,-.009,0],[-.217,.017,0],.028,.014,glaze,11,K.enamel)
  g.tube([-.217,.017,0],[-.247,.046,0],.014,.011,jade,11,K.enamel)
  for(const side of [-1,1]){
    for(let i=0;i<6;i++){
      const a=i*TAU/6
      g.oval(-.117+.018*sin(a),.001+.018*cos(a),side*.072,.008,.009,.003,jade,K.enamel,7,4)
    }
    g.oval(-.117,.001,side*.075,.008,.008,.003,gold,K.gold,7,4)
  }
}

// Instances are attached to the hand. Geometry is shared by every character
// using a given pattern and only created after its first appearance.
export class HandProps {
  private patterns=new Map<number,BufferGeometry>()
  private idle=new Map<number,Mesh[]>()
  constructor(private city:City){}
  release(m:Mesh){
    m.visible=false
    m.removeFromParent()
    this.idle.get(m.userData.pattern)!.push(m)
  }
  make(figure:Student,style:number,side=1){
    let geo=this.patterns.get(style)
    if(!geo){
      const set=new GeometrySet(this.city.space,this.city.studio.atlas,true),g=new Build(set)
      if(style===bun)snack(g)
      else if(style===phone)handset(g)
      else if(style===pot||style===cup)tea(g,style)
      else if(style===leaf)sheet(g)
      else if(style<=tools.pencil)stationery(g,style)
      else umbrella(g,style)
      geo=set.get(0,0,0).finish()
      // The paper sleeve rests against the curled fingers. Its centre sits
      // beside the grip so the wrapper doesn't completely enclose the hand.
      if(style===bun)geo.scale(.62,.78,.62).translate(-.041,0,0)
      this.patterns.set(style,geo)
      this.idle.set(style,[])
    }
    const mesh=this.idle.get(style)!.pop()??new Mesh(geo,this.city.studio.scenery)
    mesh.userData.pattern=style
    mesh.visible=true
    if(style===leaf){
      mesh.position.copy(spine)
      mesh.name='翻动的书页'
      mesh.receiveShadow=true
      figure.bones[0].add(mesh)
      return mesh
    }
    figure.gripOffset(side,mesh.position)
    mesh.rotation.x=half
    mesh.name=style===phone?'随身手机':style===bun?'纸包点心':style===pot?'青瓷茶壶':style===cup?'青瓷茶盏':'竹骨花伞'
    if(style<=tools.pencil)mesh.name=style===tools.pencil?'画笔':style===tools.print?'相纸':style===tools.parcel?'快件':'手册'
    mesh.receiveShadow=true
    mesh.castShadow=style>=0
    figure.bones[side>0?18:12].add(mesh)
    return mesh
  }
}
const goal=vec(),palm=new Quaternion(),angles=new Euler()
const up=new Quaternion().setFromEuler(new Euler(-half,0,0))
const knee=vec(),inverse=new Quaternion(),aim=vec(),lip=vec()
function grip(x:number,y:number,z:number){
  return palm.setFromEuler(angles.set(x,y,z,'YXZ')).multiply(up)
}

// Sample the vehicle once per simulation step. Re-rendering the same
// passenger for a doorway or mirror must not advance the suspension.
class RiderMotion {
  private speed=0
  private yaw=0
  private lean=0
  private sway=0
  private wave=0
  private follow=0
  private back=0
  private brace=0
  private side=false
  private boat=false
  step(ride:DriverView,dt:number){
    const speed=ride.speed||0,yaw=ride.yaw||0
    this.side=ride.kind==='cycle'
    this.boat=ride.kind==='boat'
    if(dt>0&&dt<=.23){
      const k=this.side?.68:this.boat?1.12:1
      const acc=clamp((this.speed-speed)/dt,-10,17)
      const arc=clamp(angle(yaw-this.yaw)*speed/dt,-16,16)
      const pitch=clamp(ride.pitch||0,-.41,.41),roll=clamp(ride.roll||0,-.42,.42)
      this.lean=damp(this.lean,k*acc*.012-.31*pitch,11.3,dt)
      this.sway=damp(this.sway,k*arc*.0086-.27*roll,9.4,dt)
      this.wave=damp(this.wave,this.lean,7.7,dt)
      this.follow=damp(this.follow,this.sway,6.9,dt)
      this.back=damp(this.back,smooth(1.2,4.3,-speed),5.7,dt)
      this.brace=damp(this.brace,smooth(6.1,15,max(abs(arc),acc)),8.3,dt)
    }else{
      this.lean=this.sway=this.wave=this.follow=this.back=this.brace=0
    }
    this.speed=speed;this.yaw=yaw
  }
  apply(figure:Student){
    const b=figure.bones,side=this.side,k=figure.id%2?-1:1
    const lean=side?this.sway:this.lean,bank=side?-this.lean:this.sway
    const tilt=side?this.follow:this.wave,lag=side?-this.wave:this.follow
    b[1].rotation.x+=lean+(side?.052:this.boat?.021:0)
    b[1].rotation.z+=bank
    b[1].rotation.y+=side?-.224:.064*k*this.back
    b[2].rotation.x-=.76*tilt
    b[2].rotation.y+=side?-.261:.183*k*this.back
    b[2].rotation.z-=.71*lag
    b[tail].rotation.x+=.34*tilt
    b[tip].rotation.z-=.44*lag
    b[tieJoint].rotation.z-=.57*lag
    for(const s of sides){
      b[braid(s)+1].rotation.x+=.48*tilt
      // The side-saddle rider holds the edge of the rear pad. In a
      // cabin the hands stay low on the lap and tense under braking.
      const brace=side&&s<0?1:this.brace
      if(side&&s<0)goal.set(-.188,.542,.019)
      else goal.set(.111*s,.685+.045*brace,.24+.045*brace)
      figure.reach(s,goal,grip(-.359-.213*brace,s*.35,s*.3),
        side?.98:.46+.47*brace,.09+.39*brace)
    }
  }
}

// Step-touch for the shared dance. Keep the loaded shoe fixed while the
// trailing foot taps and the pelvis crosses. The cheer uses a smaller dip.
function stepTouch(figure:Student,weight:number,swing:number,pulse:number,dance:boolean){
  const b=figure.bones,hip=b[0]
  const lateral=dance?.081*swing:.016*swing
  hip.position.x=mix(hip.position.x,lateral,weight)
  hip.position.y-=weight*(.028+.031*pulse*pulse)
  hip.rotation.y+=weight*(dance?.227:.038)*swing
  hip.rotation.z+=weight*(dance?.063:.025)*swing
  inverse.copy(hip.quaternion).invert()
  for(const s of sides){
    const k=s<0?7:13
    const light=dance?smooth(.12,.9,-s*swing):0
    const up=light*(.044+.029*pulse)
    goal.set(s*(.136-.048*light),.073+up,.015*s+.042*light)
      .sub(hip.position).applyQuaternion(inverse).sub(b[k].position)
    palm.setFromEuler(angles.set(.23*light,s*(.126+.188*light),0)).premultiply(inverse)
    solve(b,k,goal,palm,knee.set(.168*s,0,1).applyQuaternion(inverse),weight)
  }
}
export class Accessories {
  private canopy?:Mesh
  private bun?:Mesh
  private pot?:Mesh
  private cup?:Mesh
  private phone?:Mesh
  private page?:Mesh
  private workItem?:Mesh
  private forced?:RiderMotion
  private attached=0
  private showing=0
  get inUse(){return this.attached!==0}
  // Hidden descendants still participate in the skeleton's world-matrix
  // walk. Detach only when an item disappears, then share it with the next
  // student who needs that pattern. Never reparent a continuously held item.
  finish(props:HandProps){
    const old=this.attached&~this.showing
    this.attached=this.showing
    this.showing=0
    if(!old)return
    if(old&1){props.release(this.canopy!);this.canopy=undefined}
    if(old&2){props.release(this.bun!);this.bun=undefined}
    if(old&4){props.release(this.pot!);props.release(this.cup!);this.pot=this.cup=undefined}
    if(old&8){props.release(this.phone!);this.phone=undefined}
    if(old&16){props.release(this.page!);this.page=undefined}
    if(old&32){props.release(this.workItem!);this.workItem=undefined}
  }
  get shading(){return !!this.canopy?.visible}
  cover(out:Vector4,scale:number){
    const m=this.canopy!
    const top=m.localToWorld(goal.set(0,1.035,0))
    return out.set(top.x,top.y,top.z,m.scale.x*.57*scale)
  }
  turnPage(props:HandProps,figure:Student,rotation:number,weight:number){
    const page=this.page??=props.make(figure,leaf)
    this.showing|=16
    page.rotation.set(-.173,0,rotation)
    page.scale.set(weight,1,1)
  }
  work(props:HandProps,figure:Student,id:keyof typeof tools,side:number,weight:number){
    if(weight<.18)return
    const item=this.workItem??=props.make(figure,tools[id],side)
    this.showing|=32
    item.scale.setScalar(smooth(.18,.74,weight))
  }
  show(props:HandProps,figure:Student,t:number,seated:boolean,umbrellaWeight:number,eating:number,distance:number,
    serving=0,acknowledge=0){
    const drop=seated?.22:0
    if(serving>.01&&distance<34){
      const age=(t%5.86+5.86)%5.86
      const tip=smooth(.61,1.54,age)*(1-smooth(2.32,2.95,age))
      const pour=smooth(.23,1.21,age)*(1-smooth(2.75,3.61,age))
      const extend=(1-pour)*acknowledge
      const weight=smooth(0,.83,serving)
      figure.bones[2].rotation.x+=weight*(.092*pour-.061*extend)
      figure.bones[1].rotation.y+=weight*(.069*pour-.119*extend)
      // Raise the pot first, then tip it. The far hand stays beneath the
      // spout until it has been righted and only then offers the cup.
      goal.set(.211-.052*pour,1.078+.164*pour+.018*sin(PI*pour),.28+.011*pour)
      figure.reach(1,goal,grip(0,.22*(1-pour),-.017+.589*tip),weight)
      goal.set(-.166+.053*pour,1.052+.042*extend+.018*pour,.284+.11*extend)
      figure.reach(-1,goal,grip(0,0,0),weight,.46)
      if(weight<=.26)return
      const kettle=this.pot??=props.make(figure,pot)
      const bowl=this.cup??=props.make(figure,cup,-1)
      this.showing|=4
      kettle.scale.setScalar(weight)
      bowl.scale.setScalar(weight)
    }else if(umbrellaWeight>.018&&distance<69){
      const open=smooth(.08,.92,umbrellaWeight)
      const pose=smooth(.015,.44,umbrellaWeight)
      const lift=sin(PI*open),sway=sin(t*1.87)
      goal.set(.253+.007*cos(2*t)+.036*lift,1.076-drop+.011*sin(t*2)-.074*(1-open),.227+.057*lift)
      figure.reach(1,goal,grip(-.145+.018*cos(2*t)+.25*(1-open),
        .059*sin(t),.147+.024*sway-.161*lift),pose)
      if(pose<.79)return
      const m=this.canopy??=props.make(figure,figure.id%canopyColors.length)
      m.scale.set(.063+.937*open,.75+.25*open,.063+.937*open)
      this.showing|=1
    }else if(eating>.02&&distance<35){
      const elapsed=(t%5.14+5.14)%5.14
      const bite=smooth(.36,1.29,elapsed)*(1-smooth(1.71,2.52,elapsed))
      const chew=smooth(1.55,1.92,elapsed)*(1-smooth(3.22,3.78,elapsed))
      const b=figure.bones,weight=bite*eating
      b[2].rotation.x+=eating*(.077*bite+.021*chew*sin(t*13.47))
      b[2].rotation.z-=.076*weight
      b[1].rotation.x+=.048*weight
      // The grip follows the posed mouth, even on the bench. Subtract
      // the paper sleeve's offset after accounting for the wrist angle.
      lip.set(0,.034,.153)
      for(let k=2;k>=0;k--)lip.applyQuaternion(b[k].quaternion).add(b[k].position)
      goal.set(.198,1.018-drop+.015*sin(t*2.3),.235)
      goal.lerp(aim.set(.048,-.049,.033).add(lip),bite)
      goal.z+=.073*sin(bite*PI)
      figure.reach(1,goal,grip(.065-.238*bite,.049,.135),eating,.54)
      if(eating<=.25)return
      const m=this.bun??=props.make(figure,bun)
      m.scale.setScalar(smooth(.25,.88,eating))
      this.showing|=2
    }
  }
  ride(vehicle:DriverView,dt:number){
    const rider=this.forced??=new RiderMotion()
    rider.step(vehicle,dt)
  }
  passenger(figure:Student,y:number,z:number){
    const b=figure.bones,hip=b[0]
    this.forced?.apply(figure)
    const sideSaddle=y===0
    inverse.copy(hip.quaternion).invert()
    for(let i=0;i<2;i++){
      const s=i?1:-1,k=7+i*6
      if(sideSaddle)goal.set(s*.074,.27+.014*s,.331+s*.022)
      else goal.set(s*.092,y,z+s*.012)
      goal.sub(hip.position).applyQuaternion(inverse).sub(b[k].position)
      palm.setFromEuler(angles.set(sideSaddle?.289:-.02,s*.056,0)).premultiply(inverse)
      solve(b,k,goal,palm,knee.set(s*.19,.44,1),1)
    }
  }
  gesture(props:HandProps,figure:Student,a:Gesture,t:number,seated:boolean){
    const b=figure.bones,u=a.length-a.left,w=smooth(0,.25,u)*smooth(0,.24,a.left),kind=a.kind
    if(kind==='snap'||kind==='phone'){
      const up=kind==='snap'?1:0
      const lift=smooth(.05,.76,u)
      const tap=smooth(.39,.99,cos(u*6.31))*lift
      const swipe=!up?sin(u*4.93)*.024:.007*tap
      const y=.889+(.21+.224*up)*lift-(seated?.219:0)
      const x=.104+.028*(1-lift)+.012*cos(t*1.317)
      const tilt=-.38+.313*up*lift+.024*sin(1.72*t)
      b[2].rotation.x+=w*(up?.022+.158*(1-lift):.336+.018*tap)
      b[2].rotation.y+=w*(.12-.046*lift)
      b[1].rotation.x+=w*(.046+.047*(1-lift))
      figure.reach(1,goal.set(x,y,.281+.029*lift),grip(tilt,0,.042),w,.6)
      figure.reach(-1,goal.set(x-.101,y+swipe,.226+.028*tap),grip(-.27,.16,.74),w,.13)
      fingers(b,-1,.29,.02,.93,0,w)
      if(w<=.38)return
      const m=this.phone??=props.make(figure,phone)
      this.showing|=8
      m.scale.setScalar(w)
    }else if(kind==='dance'||kind==='cheer'||kind==='portrait'){
      const dance=kind==='dance',pose=kind==='portrait'
      const beat=dance?u*TAU*1.75:t*6.52
      const pulse=sin(beat),swing=sin(beat*.5-.34),sway=dance?.117*swing:pose?.062:.032*swing
      if(!seated&&!pose)stepTouch(figure,w,swing,pulse,dance)
      b[1].rotation.z+=sway*w
      b[1].rotation.y+=w*((dance?-.29:.067)*swing+.051*pulse)
      b[1].rotation.x+=w*(.036+.071*pulse)
      b[2].rotation.z-=w*(sway*.61+(pose?.14:0))
      b[2].rotation.x-=.102*pulse*w
      b[tail].rotation.z-=w*.138*sin(beat*.5-.76)
      for(let i=0;i<2;i++){
        const s=i?1:-1
        if(!i&&(pose||figure.id===20||figure.id===12||figure.id===13))continue
        if(pose)goal.set(.226,1.372,.178)
        else if(dance)goal.set(s*(.299+.067*cos(beat))+.045*swing,
          1.298+.153*s*pulse+.054*swing,.177+.088*cos(beat-.56*s))
        else goal.set(s*(.27+.09*cos(beat)),1.386+.136*pulse,.153)
        if(seated)goal.y-=.218
        figure.reach(s,goal,grip(-1.39,.22*s,.26*s+.16*sin(beat-.45)*(pose?0:1)),w,.04)
        fingers(b,s,pose?.77:.074,pose?.09:.72,pose?1:0,0,w)
        if(pose){
          const index=finger(s,3),middle=finger(s,2)
          b[index].rotation.x-=w*.096
          b[middle].rotation.x+=w*.149
          for(let j=0;j<3;j++)b[middle+j].rotation.z*=1-w
        }
      }
    }else if(kind==='five'&&a.contact){
      const m=figure.mesh
      b[1].rotation.y-=.081*w
      b[2].rotation.x-=.041*w
      goal.copy(a.contact).sub(m.position).applyQuaternion(inverse.copy(m.quaternion).invert()).divide(m.scale)
      goal.z-=.084*(1-smooth(.08,.325,u))
      figure.reach(1,goal,grip(-1.52,-.15,.064),w,.01)
      fingers(b,1,.01,.72,0,0,w)
    }else if(kind==='kick'&&!seated){
      // Football pass. Draw the heel back and counterbalance with the
      // opposite arm, then follow the ball for the rest of the step.
      const wind=sin(smooth(0,.261,u)*PI)*w
      const swing=sin(smooth(.127,.668,u)*PI)*w
      b[13].rotation.x+=.317*wind-.911*swing
      b[14].rotation.x+=.64*wind+.16*swing
      b[15].rotation.x+=.237*swing
      b[1].rotation.z+=.183*swing+.12*wind
      b[1].rotation.y+=.248*swing-.113*wind
      b[2].rotation.x+=.201*wind
      b[16].rotation.z+=.413*swing
      b[10].rotation.x-=.427*swing
    }else if(kind==='bow'){
      const settle=smooth(.08,.32,u)*smooth(.03,.47,a.left)
      b[1].rotation.x+=.306*w+.049*settle
      b[2].rotation.x+=.174*settle+.03*w
      b[tail].rotation.x-=.24*settle
      b[tieJoint].rotation.x-=.22*settle
      if(!seated)for(const s of sides){
        if(s<0&&(figure.id===12||figure.id===13||figure.id===20))continue
        figure.reach(s,goal.set(s*.061,.829+.017*s,.163+.043*settle),grip(.02,s*.49,.61*s),w*.81,.087)
      }
    }else if(kind==='shop'){
      const select=smooth(.12,.773,u)*smooth(.257,.607,a.left)
      b[2].rotation.x+=(.147+.082*select)*w
      b[1].rotation.x+=.061*w*select
      b[1].rotation.y-=.086*w
      figure.reach(1,goal.set(.147+.043*cos(2.3*t),1.021+.061*select,.241+.142*select),
        grip(-.38+.29*select,.21,.133),w,.19+.35*select)
    }
  }
}

export function handTalk(figure:Student,clock:number,voice:number,listening:number,reading:number,
    props?:Accessories,pool?:HandProps){
  const b=figure.bones
  if(voice+listening>.004){
    const t=clock*4.7,side=figure.id%3===1?1:-1
    const drop=clamp(.788-b[0].position.y,0,.237)
    const nod=smooth(.21,.97,sin(t-.49))
    b[2].rotation.x+=.113*listening*smooth(.28,.97,sin(t))-.039*voice
    b[2].rotation.z+=.053*listening*sin(t*.43)
    b[1].rotation.y+=.071*voice*sin(t*.62)
    b[1].rotation.x+=.037*listening*nod
    if(voice>.008){
      const open=.5+.5*sin(t)
      const point=smooth(.53,.95,sin(t*.41))
      const weight=voice*(.53+.47*open)
      goal.set(side*(.208+.077*open-.047*point),.928+.127*open-drop,.235+.046*cos(t)+.076*point)
      palm.setFromEuler(angles.set(-1.725,-side*.57,-side*(1.078+.319*open),'ZXY'))
      figure.reach(side,goal,palm,weight,.11)
      fingers(b,side,.108+.32*point,.48*open,point,0,weight)
    }
  }
  if(reading>.012){
    // Read three lines, with a quick return to the margin. Lift one page
    // by its outside corner only after the hand has reached the book.
    const period=5.33,age=(clock%period+period)%period
    const cycle=age/1.27%1
    const line=smooth(0,.78,cycle)*(1-smooth(.78,1,cycle))
    const follow=reading*(1-smooth(3.53,3.95,age))
    const turn=reading*smooth(3.42,3.86,age)*(1-smooth(4.83,5.32,age))
    const tablet=figure.id>=8
    const fraction=smooth(3.83,4.89,age)
    const rotation=mix(PI-.148,.148,fraction)
    b[2].rotation.y+=follow*(.076-.157*line)+turn*(.117*fraction-.069)
    b[2].rotation.x+=follow*(.028+.049*sin(clock*2.28))-.062*turn
    goal.set(-.124+.097*line,.682+.006*sin(cycle*PI),.312-.05*age/3.95)
    palm.setFromEuler(angles.set(-1.93,.527,1.78,'ZXY'))
    figure.reach(-1,goal,palm,follow*.65,.12)
    if(turn>.007){
      if(tablet)goal.set(-.093+.073*fraction,.673,.219+.084*fraction)
      else{
        const lift=.107*sin(rotation)
        goal.set(.106*cos(rotation),lift,.081).add(spine)
        goal.applyQuaternion(b[0].quaternion).add(b[0].position)
        goal.y+=.037
        if(props&&pool&&turn>.22&&figure.mesh.geometry.userData.cut)
          props.turnPage(pool,figure,rotation,smooth(.22,.89,turn))
      }
      palm.setFromEuler(angles.set(-1.924+.221*sin(rotation),.34,1.71+.34*fraction,'ZXY'))
      figure.reach(-1,goal,palm,turn,.21)
      fingers(b,-1,.21,.01,tablet?.99:.72,0,turn)
    }
  }
}

export function channel(figure:Student,weight:number,style:number,power:number,flash:number,reload=0){
  figure.channel(style,weight,power,flash,reload)
}
