import {Frustum,Group,Matrix4,Sphere,type Vector3} from 'three'
import type {Campus} from './campus-api'
import {Build,GeometrySet,K} from './geometry'
import {Body} from './space'
import {FX,Stamps} from './effects-batch'
import {Student,driverWardrobes} from './streetlife-model'
import {activityPose} from './streetlife-activities'
import {abs,atan2,cos,max,mix,PI,random,sin,smooth,TAU,vec,type Pt} from './math'
import {compact} from './build-mode'
import {WATER} from './render'

// The carts are the existing three in the western court. Their solid backs,
// parasols and the occupied seats in the aisle are deliberately left intact.
export const stalls=[
  {at:vec(-103.43,0,-98.29),yaw:-1.464,name:'鲜果铺',goods:'青橘',color:0x76f8cd},
  {at:vec(-103.07,0,-92.26),yaw:-1.493,name:'蒸笼铺',goods:'笋肉包',color:0xffbc48},
  {at:vec(-91.72,0,-97.76),yaw:1.412,name:'糖画摊',goods:'糖葫芦',color:0xff748d}
]
export const stage=vec(-99.15,0,-102.47),audience=vec(stage.x,0,-105.3)
export const stageBeat=.54
export const pads=[vec(-97.24,0,audience.z),audience,vec(-101.06,0,audience.z)]
export const camp=vec(-20.9,.041,-35.45)
export const banks=[vec(-23.45,.041,-31.74),vec(-20.9,.041,-31.74),vec(-18.35,.041,-31.74)]
export const watch=vec(0,.06,14.3),skyCenter=vec(12,21,-21)
const cream=0xfff9cf,ink=0x234669,edge=0x53c0df,gold=0xffbf4d,white=0xf4fdff
export type Market='morning'|'night'|'closed'
export interface SceneState{
  market:Market
  stage:boolean
  fireworks:boolean
  meteor:boolean
  pos:Vector3
}
export interface Display {
  lights:number
  shade:number
  launch:number
  pad:number
  snow:number[]
  rival:number
  fromBank:number
  turn:number
  duck:number
  puddles:Vector3[]
  current:number
  shots:SnowPlay[]
}
export interface SnowPlay{
  from:Vector3
  to:Vector3
  start:number
  duration:number
}
const palettes=[[0xffce5f,0xff8792,0x9fefff],[0x66ffe2,0x94dfff,0xc3ff91],[0xffac42,0xffef92,0xff765b],[0xff78c3,0xd9afff,0xfff3e7]]
export const paletteNames=['五彩','青柑','金穗','桃花']
function burstPattern(){
  const rand=random(71372),n=compact?36:68
  return Array.from({length:n},(_,i)=>{
    const a=i*2.399963,b=rand()*2-1,h=Math.sqrt(1-b*b),q=i*TAU/n
    return {x:cos(a)*h,z:sin(a)*h,y:b,r:.7+rand()*.33,t:rand(),rx:cos(q),ry:sin(q)}
  })
}
let sparks:ReturnType<typeof burstPattern>|undefined

// Test an expanded main frustum plus the images in both reflecting planes.
// The reflected virtual camera uses a 0.929 projection scale. The actual
// draw still uses its own camera and the union of the accepted effects.
class Visibility{
  readonly bound=new Sphere()
  private sample=new Sphere()
  private projection=new Matrix4()
  private inverse=new Matrix4()
  private view=new Frustum()
  private rear=false
  private water=false
  private wet=false
  prepare(g:Campus['g']){
    const {studio}=g,eye=studio.camera
    this.bound.makeEmpty()
    this.rear=!!g.active&&g.lens.firstPerson
    if(this.rear)return
    this.water=studio.quality>0&&eye.position.y>WATER-.1
    this.wet=this.water&&studio.u.wetness.value>.1&&eye.position.y>.18&&eye.position.y<49
    this.inverse.compose(eye.position,eye.quaternion,eye.scale).invert()
    const p=this.projection.copy(eye.projectionMatrix).elements
    // Centring the overscan also covers an asymmetric shoulder camera.
    p[0]*=.925/(1+abs(p[8]));p[5]*=.925/(1+abs(p[9]))
    p[8]=p[9]=0
    this.view.setFromProjectionMatrix(this.projection.multiply(this.inverse))
  }
  accept(x:number,y:number,z:number,r:number,keep=false){
    const b=this.sample
    b.center.set(x,y,z);b.radius=r
    if(!keep&&!this.rear&&!this.view.intersectsSphere(b)){
      if(!this.water)return false
      b.center.y=2*WATER-y
      if(!this.view.intersectsSphere(b)){
        if(!this.wet)return false
        b.center.y=.088-y
        if(!this.view.intersectsSphere(b))return false
      }
      b.center.y=y
    }
    this.bound.union(b)
    return true
  }
}
const stringLight=(b:Build,x:number,y:number,z:number,color:number,size:number)=>{
  const f=b.at(x,y,z),s=size
  const batch=b.geo.get(0,0,0),first=batch.count
  f.oval(0,0,0,s,s*1.17,s,color,K.silk,9,5)
  // Silk's transmission curve runs from one cap to the other.
  for(let i=first;i<batch.count;i++)batch.uv[i*2+1]=.5+.5*batch.uv[i*2+1]
  for(const d of [-1,1])f.post(0,d*s*1.04-.022,0,s*.56,.049,gold,8,K.bronze)
  f.post(0,-1.94*s,0,.021,.84*s,0xc73739,6,K.cloth)
  f.post(0,-1.59*s,0,.033,.047,cream,6,K.lamp)
}
function pavilion(b:Build){
  // A shallow festival carpet over the paving leaves both street paths open.
  const f=b.at(stage.x,.026,stage.z,PI)
  f.bevel(0,0,0,5.87,.054,2.32,ink,K.enamel,.02)
  f.flat(0,.056,0,5.74,2.2,gold,K.gold)
  f.flat(0,.058,0,5.63,2.11,0x1d6596,K.cloth)
  for(let j=-2;j<=2;j++){
    const x=1.11*j
    for(let n=0;n<6;n++){
      const r=f.at(x,.062,0,TAU*n/6)
      r.quad([0,0,0],[.098,0,.224],[0,0,.5],[-.098,0,.224],j%2?edge:cream,K.lamp)
    }
  }
  for(const side of [-1,1]){
    f.box(0,.016,side*1.161,5.79,.027,.007,edge,K.lamp)
    const x=side*2.797
    f.post(x,.048,-.989,.077,3.34,ink,8,K.lacquer)
    for(const y of [.079,.17,2.73,3.32])f.post(x,y,-.989,.106,.061,gold,8,K.gold)
    f.box(x,2.62,-.988,.48,.076,.233,0x226492,K.enamel)
    stringLight(f,x,2.24,-.989,0xfe7256,.295)
  }
  f.box(0,3.27,-.989,6.19,.141,.146,ink,K.enamel)
  f.box(0,3.311,-.914,6.2,.041,.012,gold,K.lamp)
  for(let i=-4;i<=4;i++){
    const x=i*.553
    f.tri([x-.25,3.27,-.977],[x,2.83-.098*cos(i*1.56),-.977],[x+.25,3.27,-.977],i%2?edge:cream,K.flag)
  }
  for(let j=0;j<3;j++){
    const p=pads[j]
    b.post(p.x,.037,p.z,.72,.012,ink,16,K.enamel)
    b.post(p.x,.05,p.z,.67,.008,stalls[j].color,16,K.lamp)
    b.post(p.x,.059,p.z,.562,.007,0x326f93,16,K.enamel)
    for(let i=0;i<=j;i++)b.flat(p.x+(i-j*.5)*.176,.067,p.z,.092,.347,cream,K.lamp)
  }
}
const cords:[Pt,Pt][]=[
  [[-105.9,3.42,-99.8],[-89.6,3.42,-99.47]],
  [[-105.58,3.42,-96.25],[-89.53,3.42,-95.42]],
  [[-105.34,3.42,-93.59],[-89.53,3.42,-95.42]]
]
function cordLights(b:Build,points:Vector3[]){
  for(const [a,c] of cords){
    let prev:Pt=a
    for(let j=1;j<=9;j++){
      const t=j/9,x=mix(a[0],c[0],t),y=3.42-.395*sin(t*PI),z=mix(a[2],c[2],t)
      const next:Pt=[x,y,z]
      b.rod(prev,next,.015,0x764126,K.wood,5)
      prev=next
      if(j===9)continue
      b.rod(next,[x,y-.13,z],.012,gold,K.bronze,4)
      stringLight(b,x,y-.315,z,j%3===0?cream:0xff6742,j%3?.183:.213)
      points.push(vec(x,y-.315,z))
    }
  }
}
function rabbit(b:Build,step:number){
  b.oval(0,.415,0,.445,.46,.381,0xe2f3fe,0,12,8)
  if(step===1)return
  b.oval(0,.993,0,.335,.343,.32,white,0,12,8)
  if(step===2)return
  for(const s of [-1,1]){
    b.oval(.123*s,1.376,0,.093,.236,.088,white,0,8,5)
    b.oval(.123*s,1.376,.041,.052,.173,.066,0xffbfc9,0,8,4)
    b.oval(.123*s,1.042,.295,.034,.047,.029,ink)
    b.oval(.181*s,.976,.263,.054,.029,.021,0xfca7bc)
    b.rod([s*.265,.57,0],[s*.546,.796,.051],.021,0x976240,K.wood)
  }
  b.oval(0,.969,.316,.038,.026,.029,0xcc6047)
  b.post(0,.741,0,.306,.109,edge,12,K.cloth)
  b.box(.114,.442,.419,.139,.304,.05,edge,K.cloth)
  b.box(.114,.48,.447,.139,.043,.006,cream)
}

// One instanced batch for the entire sky, all sales counters, snow and
// stage glints. Only active weather or an in-range activity mounts a batch.
export class FestivalScene{
  private root?:Group
  private fx?:Stamps
  private stage?:Group
  private lights?:Group
  private bulbs:Vector3[]=[]
  private mounds?:Group[]
  private figures?:Group[]
  private people:Student[]=[]
  private clip?:Visibility
  private snowRoot?:Group
  private meteors?:{x:number,y:number,z:number,dx:number,dz:number,fade:number}[]
  private previous=-1
  private beat=-1
  private supports?:Body[]
  private installed=false
  constructor(private h:Campus){}
  support(active:boolean){
    if(this.installed===active)return
    this.installed=active
    const {dynamic}=this.h.g.city.space
    if(!this.supports){
      const rug=new Body(stage.x,stage.z,2.935,1.16,.022,.084,0,'carpet','platform')
      rug.solid=false
      this.supports=[rug]
      for(const side of [-1,1]){
        const post=new Body(stage.x+2.797*side,stage.z+.989,.088,.088,.026,3.427,0,'metal','prop')
        post.radius=.088;post.noClimb=true
        this.supports.push(post)
      }
    }
    for(const b of this.supports){
      b.active=active
      if(active)dynamic.push(b)
      else{
        const i=dynamic.indexOf(b)
        if(i>=0)dynamic.splice(i,1)
      }
    }
  }
  private batch(draw:(b:Build)=>void,parent=this.root!){
    const {city}=this.h.g
    const g=new Group(),set=new GeometrySet(city.space,city.studio.atlas,true)
    draw(new Build(set))
    set.finish(city.studio.scenery,g,false)
    parent.add(g)
    return g
  }
  private student(i:number,style:number,x:number,y:number,z:number,yaw:number,dance:boolean,t:number,wave=0,speed=0,tilt=0,offset=0){
    const {studio,city}=this.h.g,kit=driverWardrobes.get(city)
    if(!kit)return
    const eye=studio.camera.position
    const r=Math.sqrt((eye.x-x)**2+(eye.y-y)**2+(eye.z-z)**2)
    if(r>(compact?18:27))return
    let a=this.people[i]
    const reused=!!a?.mesh.parent
    if(!a){
      a=this.people[i]=new Student(kit,style,.99+(i%3)*.013,false,true)
    }
    const m=a.mesh
    if(!m.parent)this.root!.add(m)
    m.position.set(x,y,z)
    m.visible=true;m.rotation.y=yaw
    m.castShadow=r<13
    a.view(r,studio.quality,false)
    if(reused&&i!==9&&r>11&&this.previous>=0&&Math.floor(this.previous*12)===Math.floor(t*12)){
      a.reusePose();return a
    }
    a.pose(t,t*7.25+i,speed,.17*sin(t*1.1+i),tilt,wave,0,0)
    if(dance){
      const beat=(t-offset)/stageBeat
      activityPose(a.bones,.5*beat+.034*i,style,'exercise',1,0,0)
      // Feet keep the original planted leg solve. The three students
      // pass a separate shoulder and wrist wave down the line.
      for(let j=0;j<2;j++){
        const side=j?1:-1,k=10+j*6,phase=beat*PI*.5-.62*i+.89*j
        a.bones[k].rotation.x-=.21+.23*cos(phase)
        a.bones[k+1].rotation.x-=.19+.18*sin(phase)
        a.bones[k+2].rotation.z+=side*.23*sin(phase*2)
      }
    }
    return a
  }
  private theatre(t:number,s:SceneState,d:Display,night:boolean){
    const h=this.h,{g}=h,fx=this.fx!
    const power=!g.studio.u.blackout?.value
    const busy=s.stage&&night
    if(busy){
      this.stage??=this.batch(pavilion)
      if(!this.stage.parent)this.root!.add(this.stage)
      const music=t-d.launch,m=Math.floor(music/stageBeat)
      if(h.playable&&m!==this.beat&&h.pos.distanceToSquared(stage)<11**2&&this.previous>=0){
        h.cue('play:'+['do','mi','sol','la','sol','mi','re','mi'][m%8],stage,.54)
      }
      this.beat=m
      for(let j=0;j<3;j++){
        const x=stage.x+1.69*(1-j),y=.088,z=stage.z
        const hot=d.pad===j||d.pad<0&&m%3===j
        const v=.69+.25*cos((music/stageBeat-m)*TAU)
        const p=pads[j],color=stalls[j].color
        this.student(j,j===1?1:2+j,x,y,z,PI+.11*sin(t*2+j),true,t,0,0,0,d.launch)
        fx.add(FX.shadow,x,y+.007,z,.51,.32,0,ink,.46)
        fx.add(FX.shadow,x,y+.009,z,.86,.93,0,color,hot?.55:.13)
        fx.add(FX.glow,x,3.29,z+.944,.51,.43,0,color,hot?v:.27)
        fx.add(FX.ring,p.x,.085,p.z,.85,.85,0,color,hot?.93:.21)
        if(hot){
          fx.add(FX.shadow,p.x,.077,p.z,.9,.9,0,color,.69)
          fx.add(FX.glow,p.x,.23,p.z,.595,.492,0,color,v)
          for(let k=0;k<4;k++){
            const a=t*2+k*PI*.5
            fx.add(FX.glint,p.x+.53*cos(a),.238+.063*sin(a*2),p.z+.53*sin(a),.064,.106,0,white,.94)
          }
        }
      }
    }
    if(night&&power){
      this.lights??=this.batch(b=>cordLights(b,this.bulbs))
      if(!this.lights.parent)this.root!.add(this.lights)
      for(let i=0;i<this.bulbs.length;i++){
        const p=this.bulbs[i],r=.53+.068*cos(t*2+i*.84)
        fx.add(FX.glow,p.x,p.y,p.z,r,r,0,i%3===2?0xffe5a1:0xff874b,.57)
        fx.add(FX.shadow,p.x,.035,p.z,1.14,1.06,0,0xffb870,.122)
      }
    }
    const hour=g.studio.hour,peak=night?hour>=19&&hour<22:hour>=7&&hour<9
    const count=Math.round(g.opt.density*(peak?6:3)*(compact?.65:1)*(1-.68*g.climate.rain))
    for(let i=0;i<3;i++){
      const {at,color,yaw}=stalls[i],glow=d.lights&(1<<i)
      const x=at.x+.78*sin(yaw),z=at.z+.78*cos(yaw)
      if(power)fx.add(FX.glow,x,1.63,z,.51,.59,0,color,glow?.8:.41)
      for(let j=0;j<3;j++){
        const a=(t*.58+j/3)%1
        if(i===1)fx.add(FX.steam,x+.095*sin(t*1.5+j),1.14+.68*a,z+j*.14,.13+.091*a,.27,0,0xfff2d8,.57*(1-a))
        if(power&&glow)fx.add(FX.glint,x+.19*sin(t+j*2),1.48+a*.47,z+.41*cos(t+j*2),.057,.105,t,color,1-a)
      }
    }
    for(let j=0;j<count;j++){
      const {at,yaw}=stalls[j%3]
      const viewing=j>=3&&busy,ph=.92*t+j*1.327
      // The queue advances by a few paces, pauses at the display, then
      // filters back. Its approach lane stays outside the E landing point.
      const a=.5+.5*cos(ph),q=smooth(.065,.94,a)
      let x=at.x-sin(yaw)*(.19+q*1.17)+cos(yaw)*(j<3?-1.08:1.12)
      let z=at.z-cos(yaw)*(.19+q*1.17)-sin(yaw)*(j<3?-1.08:1.12)
      if(viewing){x=stage.x+(j-4)*2.65;z=-106.73}
      if((x-h.pos.x)**2+(z-h.pos.z)**2<.43)continue
      const move=viewing?0:abs(sin(ph))>.55?.667:0
      const guest=this.student(3+j,j+3,x,.021,z,viewing?0:yaw+PI*smooth(-.54,.54,-sin(ph)),false,t,
        viewing?smooth(.62,.95,sin(ph*4)):0,move)
      if(guest)fx.add(FX.shadow,x,.04,z,.35,.24,0,ink,.41)
    }
  }
  private winter(t:number,d:Display){
    const fx=this.fx!,cover=this.h.g.climate.cover
    if(!this.mounds){
      this.snowRoot=new Group()
      const first=this.batch(b=>{
        b.oval(0,.073,0,.72,.437,.585,0xe3f2ff,0,11,6)
        b.oval(.396,.077,-.12,.48,.258,.481,white,0,9,5)
        b.oval(-.491,.064,.146,.384,.239,.449,white,0,9,5)
      },this.snowRoot)
      this.mounds=[first,first.clone(),first.clone()]
      this.snowRoot.add(this.mounds[1],this.mounds[2])
    }
    const snow=this.snowRoot!
    if(!snow.parent)this.root!.add(snow)
    if(!this.figures&&(d.snow[0]||d.snow[1]||d.snow[2])){
      const figure=new Group()
      for(let step=1;step<=3;step++)this.batch(b=>rabbit(b,step),figure)
      this.figures=[figure,figure.clone(),figure.clone()]
    }
    for(let i=0;i<3;i++){
      const p=banks[i],m=this.mounds[i],a=this.figures?.[i],height=d.snow[i]
      m.visible=true;m.position.copy(p)
      m.scale.y=cover*(1-.178*height)
      if(a&&height>0){
        if(!a.parent)snow.add(a)
        a.position.copy(p);a.rotation.y=PI
        a.scale.setScalar(cover)
        for(let j=0;j<3;j++)a.children[j].visible=height===j+1
      }else if(a?.parent)a.removeFromParent()
      if(height===3)fx.add(FX.glint,p.x+.28,p.y+1.42+.061*sin(t*2.1),p.z,.064,.11,t,white,.62)
      fx.add(FX.shadow,p.x,p.y+.023,p.z,1.09,.846,0,0x5289ab,.37*cover)
    }
    if(d.rival>=0){
      const p=banks[d.rival],start=banks[d.fromBank]??p
      const progress=smooth(0,.705,d.turn),dx=p.x-start.x
      const x=mix(start.x,p.x,progress),z=p.z+.89
      const yaw=atan2(this.h.pos.x-x,this.h.pos.z-z)
      const running=dx!==0&&progress<1
      const throwHand=smooth(.48,.73,d.turn)*(1-smooth(.755,1.17,d.turn))
      const a=this.student(9,1,x,.046,z,yaw,false,t,throwHand,running?2.19:0,.08*d.duck)
      if(a){
        // Duck by flexing both knees and leaning aside. No scale change
        // to the student's fitted proportions, hair or halo.
        const b=a.bones,knee=d.duck*.54
        b[0].position.y-=.68*(1-cos(knee))
        b[1].rotation.x+=.37*d.duck
        b[1].rotation.z+=.24*d.duck
        for(let k=7;k<=13;k+=6){
          b[k].rotation.x-=knee
          b[k+1].rotation.x+=2*knee
          b[k+2].rotation.x-=knee
        }
      }
      fx.add(FX.ring,p.x,.079,p.z,1.04,1.04,0,0x42ddfe,.83)
    }
    for(const shot of d.shots){
      const {from,to}=shot,q=(t-shot.start)/shot.duration
      if(q<0)continue
      if(q<=1){
        const x=mix(from.x,to.x,q),y=mix(from.y,to.y,q)+3.82*q*(1-q),z=mix(from.z,to.z,q)
        fx.add(FX.drop,x,y,z,.128,.128,0,0xebfcff,1)
        fx.add(FX.glow,x,y,z,.197,.18,0,0xbdeaff,.67)
        fx.add(FX.shadow,x,.074,z,.22,.22,0,ink,.39)
        if(from.z>to.z)fx.add(FX.ring,to.x,.084,to.z,.89,.89,0,0xf39436,.917)
      }else if(q<1.48){
        const u=(q-1)/.48
        const pattern=sparks??=burstPattern()
        for(let j=0;j<9;j++){
          const a=j*TAU/9,v=pattern[j].r*.71*u
          fx.add(FX.haze,to.x+v*cos(a),to.y+1.35*u*(1-u),to.z+v*sin(a),
            .145,.18,0,white,1-u)
        }
      }
    }
  }
  private trails(t:number){
    const cam=this.h.g.studio.camera.position
    const streaks=this.meteors??=Array.from({length:5},(_,i)=>{
      const angle=i*1.21+.26
      return {x:0,y:0,z:0,dx:-cos(angle)*34,dz:-sin(angle)*34,fade:0}
    })
    let any=false
    for(let i=0;i<5;i++){
      const u=(t*.186+i*.201)%1,a=streaks[i]
      a.fade=0
      if(u>.329||u<=0)continue
      const q=u/.329
      a.x=cam.x-a.dz*(87/34)+a.dx*(q-.5)
      a.z=cam.z+a.dx*(87/34)+a.dz*(q-.5)
      a.y=cam.y+45+9*(i%3)-19*q
      // Enclose the whole tail as well as the luminous point.
      if(!this.clip!.accept(a.x-a.dx*.117,a.y+2.223,a.z-a.dz*.117,6.1))continue
      a.fade=smooth(0,.19,q)*(1-smooth(.68,1,q))
      any=true
    }
    return any
  }
  private sky(t:number,fireworks:boolean,d:Display){
    const fx=this.fx!,colors=palettes[d.shade]
    if(fireworks){
      const elapsed=t-d.launch
      for(let i=0;i<3;i++){
        const time=elapsed-i*1.75
        if(time<0)continue
        const round=Math.floor(time/5.25),u=time-round*5.25
        if(u>3.35)continue
        const x=skyCenter.x+(i-1)*10+3.7*sin(round*3.79+i),z=skyCenter.z+4*cos(round*1.52+i)
        const y=skyCenter.y+(i===1?5:0)+2*sin(round*2+i)
        const tone=colors[(i+round)%3]
        if(u<1.15){
          for(let j=0;j<11;j++){
            const v=max(0,u-j*.027)/1.15
            fx.add(FX.glow,x+.284*sin(v*8),6+(y-6)*v*(2-v),z,.175,.39,0,gold,1-j/11)
          }
          continue
        }
        const q=(u-1.15)/2.2,fade=1-smooth(.49,1,q),size=6.9*(1-(1-q)**3)
        fx.add(FX.glow,x,y,z,1.25+q*2.67,1.25+q*2.67,0,tone,.85*(1-smooth(.02,.42,q)))
        const pattern=sparks??=burstPattern()
        const n=pattern.length,ring=(i+round)%3===1,drop=4.73*q*q
        for(let j=0;j<n;j++){
          const b=pattern[j],r=size*(ring?1:b.r)
          const dx=ring?b.rx:b.x,dy=ring?b.ry:b.y,dz=ring?.35*b.ry:b.z
          const color=j%5===0?cream:tone
          const level=fade*(.82+.18*sin(b.t*42+q*31))
          const X=x+dx*r,Y=y+dy*r-drop,Z=z+dz*r
          fx.add(FX.glow,X,Y,Z,.347,.382,0,color,level)
          if(!compact||j%2===0){
            const angle=fx.angle(dx*(1-q),dy*(1-q)-q,dz*(1-q))
            fx.add(FX.haze,X-.24*dx,Y-.24*dy+.22*q,Z-.24*dz,.108,.417,angle,color,.83*level)
          }
        }
      }
      return
    }
    for(const a of this.meteors!){
      const {x,y,z,dx,dz,fade}=a,dy=-19
      if(fade<.004)continue
      fx.add(FX.glow,x,y,z,.88,.88,0,0xeaffff,fade)
      const tilt=fx.angle(dx,dy,dz)
      for(let j=0;j<10;j++){
        const w=j*.026
        fx.add(FX.haze,x-dx*w,y-dy*w,z-dz*w,.137,.995,tilt,0xbbeaff,fade*(1-j/10))
      }
    }
  }
  frame(t:number,s:SceneState,d:Display){
    const {g}=this.h,{studio,city,climate}=g,eye=studio.camera.position
    if(eye.y>85){this.sleep();return}
    const marketGap=s.market!=='closed'?eye.distanceToSquared(stage):Infinity
    const parkGap=climate.cover>.1?eye.distanceToSquared(camp):Infinity
    let market=marketGap<(compact?32:52)**2,ice=parkGap<36**2
    const show=s.fireworks&&eye.distanceToSquared(skyCenter)<149**2
    if(!market&&!ice&&!show&&!s.meteor&&!d.puddles.length){this.sleep();return}
    const clip=this.clip??=new Visibility()
    clip.prepare(g)
    // Keep the nearby cast even behind the camera for directional shadows.
    market=market&&clip.accept(stage.x,1,stage.z,16,marketGap<29**2)
    ice=ice&&clip.accept(camp.x,1,camp.z,11,parkGap<19**2)
    const fireworks=show&&clip.accept(skyCenter.x,20,skyCenter.z,25)
    const sky=fireworks||s.meteor&&this.trails(t-d.launch)
    let rain=0
    for(let i=d.current;i<d.puddles.length;i++){
      const p=d.puddles[i]
      if(clip.accept(p.x,p.y,p.z,1.3))rain|=1<<i
    }
    if(!market&&!ice&&!sky&&!rain){this.sleep();return}
    if(!this.root){
      this.root=new Group()
      this.root.name='西市灯会与四时活动'
      // At most two overlapping 137-stamp fireworks and 108 market
      // stamps. Keep headroom for a shower marking the course below.
      this.fx=new Stamps(city,this.root,512,clip.bound)
    }
    if(!this.root.parent)city.dynamic.add(this.root)
    this.root.visible=true
    const fx=this.fx!
    fx.begin(studio.camera)
    if((!market||!s.stage)&&this.stage?.parent)this.stage.removeFromParent()
    if((!market||s.market!=='night'||studio.u.blackout?.value)&&this.lights?.parent)this.lights.removeFromParent()
    if(!ice&&this.snowRoot?.parent)this.snowRoot.removeFromParent()
    for(const a of this.people)if(a)a.mesh.visible=false
    if(market)this.theatre(t,s,d,s.market==='night')
    if(ice)this.winter(t,d)
    for(const a of this.people)if(a&&!a.mesh.visible&&a.mesh.parent)a.mesh.removeFromParent()
    if(sky)this.sky(t,fireworks,d)
    if(rain)for(let i=d.current;i<d.puddles.length;i++){
      if(!(rain&(1<<i)))continue
      const p=d.puddles[i],u=(t*1.41+i*.15)%1,r=.23+.58*u
      fx.add(FX.ring,p.x,p.y+.052,p.z,r,r,0,i===d.current?gold:0xacdcff,(1-u)*.94)
      fx.add(FX.shadow,p.x,p.y+.047,p.z,.812,.74,0,0x64c9fa,.368)
    }
    fx.finish()
    this.previous=t
  }
  sleep(){
    if(this.root?.parent)this.root.removeFromParent()
    this.previous=-1
  }
}
