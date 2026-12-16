import {Matrix4,Quaternion,type Vector3} from 'three'
import type {Kisaki} from './kisaki'
import type {Body,Space} from './space'
import {support} from './locomotion'
import {WATER} from './render'
import {abs,angle,atan2,clamp,cos,damp,hypot,max,min,mix,PI,sat,sin,smooth,vec,type XZ} from './math'

export type FallReason='player'|'collision'|'npc'|'stairs'|'eject'|'bump'|'height'|'cycle'|'wet'
export type FallSide='front'|'back'|'left'|'right'

// 髋、胸、颈、头，左右成对的肩、肘、腕、股、膝、踝、鞋尖和掌心。
// 后三列是无上一帧骨架或刚跳离座椅时的站立坐标。
const bones=[
  [4,.157,.5,0,.804,-.017],[7,.143,.55,0,1.027,-.008],
  [8,.104,.73,0,1.236,-.047],[9,.202,.64,0,1.404,-.027],
  [16,.09,.95,.112,1.181,-.038],[45,.09,.95,-.112,1.181,-.038],
  [23,.069,1.34,.191,1.019,-.07],[52,.069,1.34,-.191,1.019,-.07],
  [25,.052,1.73,.234,.808,.015],[54,.052,1.73,-.234,.808,.015],
  [103,.108,.91,.077,.786,-.032],[99,.108,.91,-.077,.786,-.032],
  [104,.075,1.13,.091,.434,.012],[100,.075,1.13,-.091,.434,.012],
  [105,.079,1.46,.102,.078,-.022],[101,.079,1.46,-.102,.078,-.022],
  [106,.034,1.82,.104,.034,.086],[102,.034,1.82,-.104,.034,.086],
  [25,.052,1.86,.253,.748,.024],[54,.052,1.86,-.253,.748,.024]
]
const mid=vec(),ab=vec(),delta=vec(),axis=vec(),normal=vec()
const temp=vec(),goal=vec(),plane=vec(),frame=new Matrix4()
type Link={i:number,j:number,lo:number,hi:number,k:number}
class Joint{
  p=vec()
  old=vec()
  v=vec()
  floor=false
  impact=0
  constructor(readonly radius:number,readonly massInv:number){}
}

export class Tumble {
  readonly points=bones.map(b=>new Joint(b[1],b[2]))
  private links:Link[]=[]
  private lateral:XZ=[0,0]
  private settle=0
  private riseTime=0
  private quick=false
  private target=vec()
  private riseFrom=vec()
  private aim=0
  private ageOnGround=0
  private priorUp=vec(0,1,0)
  private along=vec()
  private heading=0
  private drift=0
  readonly root=vec()
  readonly velocity=vec()
  readonly left=vec()
  readonly up=vec()
  readonly front=vec()
  readonly orientation=new Quaternion()
  yaw:number
  face:FallSide='front'
  time=0
  getUp=0
  focus=1.17
  hits=0
  rotation=0
  impact=0
  onStairs=false
  gravity=1
  elastic=false
  get speed(){return hypot(this.velocity.x,this.velocity.z)}
  get hip(){return this.points[0].p}
  constructor(readonly space:Space,origin:Vector3,yaw:number,velocity:Vector3,
      readonly force:number,readonly reason:FallReason,actor?:Kisaki){
    this.yaw=this.heading=yaw
    this.root.copy(origin)
    const valid=actor?.bones?.[106]&&reason!=='eject'&&reason!=='cycle'&&
      actor.root.position.distanceToSquared(origin)<.75&&abs(actor.root.scale.x-1)<.05
    const speed=hypot(velocity.x,velocity.z)
    const launch=this.along.set(velocity.x,0,velocity.z)
    if(speed<.18)launch.set(sin(yaw),0,cos(yaw))
    else launch.normalize()
    const spin=2.18+force*3.62
    axis.set(launch.z*spin,force*.85,-launch.x*spin)
    for(let i=0;i<bones.length;i++){
      const [index,,,x,y,z]=bones[i],n=this.points[i],p=n.p
      if(valid&&actor){
        p.set(0,0,0)
        if(i===3)p.set(0,.106,.022)
        if(i===16||i===17)p.set(0,.019,.028)
        if(i>=18)p.set(i===18?.036:-.036,-.056,.003)
        actor.bones[index].localToWorld(p).sub(actor.root.position)
      }else p.set(x*cos(yaw)+z*sin(yaw),y,z*cos(yaw)-x*sin(yaw))
      p.add(origin)
      const twist=i===3?.8:i>=18?1.19:1
      n.v.crossVectors(axis,delta.subVectors(p,this.hip)).multiplyScalar(twist)
      n.v.addScaledVector(launch,min(13.7,speed)*(.93-.11*(i>=14&&i<18?1:0)))
      n.v.y+=clamp(velocity.y,-9,4.4)
      if(i>=18)n.v.y+=.86+force*.91
      n.old.copy(p)
    }
    const join=(i:number,j:number,k=1)=>{
      const d=this.points[i].p.distanceTo(this.points[j].p)
      this.links.push({i,j,lo:d,hi:d,k})
    }
    // 躯干用交叉距离保持体积，四肢保持骨长，肘膝允许屈伸但不折叠。
    const trunk=[0,1,2,4,5,10,11]
    for(let a=0;a<trunk.length;a++)for(let b=0;b<a;b++)join(trunk[a],trunk[b],.81)
    join(2,3)
    join(1,3,.73)
    for(const s of [0,1]){
      join(3,4+s,.49)
      join(4+s,6+s);join(6+s,8+s);join(8+s,18+s)
      join(10+s,12+s);join(12+s,14+s);join(14+s,16+s)
      this.limit(4+s,8+s,.16,.419)
      this.limit(10+s,14+s,.273,.715)
      this.limit(12+s,16+s,.346,.465)
      this.limit(6+s,18+s,.231,.307)
      this.limit(3,8+s,.213);this.limit(3,12+s,.298)
      this.limit(1,6+s,.154);this.limit(1,8+s,.172)
      this.limit(0,8+s,.158);this.limit(0,18+s,.166)
    }
    this.limit(12,13,.148);this.limit(14,15,.125);this.limit(8,9,.112)
    this.axes()
    this.priorUp.copy(this.up)
  }
  private limit(i:number,j:number,lo:number,hi=Infinity){
    this.links.push({i,j,lo,hi,k:.79})
  }
  private axes(){
    const n=this.points
    this.up.subVectors(n[2].p,n[0].p).normalize()
    this.left.subVectors(n[4].p,n[5].p).add(delta.subVectors(n[10].p,n[11].p)).normalize()
    this.front.crossVectors(this.left,this.up).normalize()
    this.left.crossVectors(this.up,this.front).normalize()
    this.orientation.setFromRotationMatrix(frame.makeBasis(this.left,this.up,this.front)).normalize()
  }
  private constrain(){
    for(const {i,j,lo,hi,k} of this.links){
      const a=this.points[i],b=this.points[j]
      ab.subVectors(b.p,a.p)
      const d=ab.length()
      if(d<1e-7||d>=lo&&d<=hi)continue
      const correction=k*(d-clamp(d,lo,hi))/d/(a.massInv+b.massInv)
      a.p.addScaledVector(ab,correction*a.massInv)
      b.p.addScaledVector(ab,-correction*b.massInv)
    }
  }
  // 每个肘、膝各有一条弯曲方向约束。保留平面内的惯性与接触反应。
  private hinge(root:number,joint:number,end:number,side:number,arm:boolean){
    const parent=this.points[root],child=this.points[joint],tip=this.points[end]
    const a=parent.p,b=child.p,c=tip.p
    axis.subVectors(c,a).normalize()
    const t=arm?.434:.494
    mid.copy(a).lerp(c,t)
    normal.copy(this.front).multiplyScalar(arm?-1:1).addScaledVector(this.left,side*(arm?.48:.13))
    normal.projectOnPlane(axis)
    if(normal.lengthSq()<.02)return
    normal.normalize()
    delta.subVectors(b,mid).projectOnPlane(axis)
    const bend=delta.dot(normal)
    plane.crossVectors(axis,normal)
    const dist=temp.subVectors(b,this.hip).dot(this.left)*side
    const width=arm?.137:.055
    temp.copy(plane).multiplyScalar(-delta.dot(plane)*(arm?.16:.43))
    if(bend<.008)temp.addScaledVector(normal,(.008-bend)*.72)
    if(dist<width)temp.addScaledVector(this.left,(width-dist)*.59*side)
    // 给两段相邻骨骼反向约束，不让压住的手肘把整个身体弹飞。
    const weight=child.massInv+parent.massInv*(1-t)**2+tip.massInv*t*t
    temp.multiplyScalar(1/weight).clampLength(0,.012)
    b.addScaledVector(temp,child.massInv)
    a.addScaledVector(temp,-(1-t)*parent.massInv)
    c.addScaledVector(temp,-t*tip.massInv)
  }
  private collide(n:Joint){
    const p=n.p,o=n.old,r=n.radius
    const hit=this.space.ground(p.x,p.z,max(o.y,p.y)+.083)
    const b=hit.body
    let y=b?support(b,p.x,p.z):-20
    if(b?.tread){
      const drop=(y-hit.height)/b.tread
      y=min(b.top,y+b.tread*(1-smooth(0,.26+2.23*r,drop)))
    }
    if(b&&p.y<y+r){
      p.y=y+r
      n.floor=true
      if(b.tread)this.onStairs=true
    }
    const top=this.space.ceiling(p.x,p.z,o.y+.018,r,b??undefined)
    if(p.y+r>top&&top>y+r*2)p.y=top-r
    for(let i=0;i<2;i++){
      const list=i?this.space.dynamic:this.space.near(p.x,p.z)
      for(const wall of list){
        if(!wall.active||!wall.solid||wall===b||wall.bottom>=p.y+r||wall.top<=p.y-r)continue
        if(wall.cap&&wall.height(p.x,p.z)<p.y+.057)continue
        if(!wall.separate(p.x,p.z,r,this.lateral))continue
        const [x,z]=this.lateral
        // 车辆经过时不把受约束的某一肢体单独拉出数米。
        const k=min(1,.064/max(.0001,hypot(x,z)))
        p.x+=x*k;p.z+=z*k
      }
    }
  }
  private simulate(dt:number){
    const decay=Math.exp(-dt*(.34+min(4,this.time*1.47)))
    const g=20*this.gravity
    this.axes()
    const slope=this.space.ground(this.hip.x,this.hip.z,this.hip.y+.1).body
    const stairs=!!slope?.tread&&this.time<1.72
    if(stairs&&slope)this.along.set(slope.s,0,slope.c)
    let before=0,after=0
    for(let i=0;i<this.points.length;i++){
      const n=this.points[i],v=n.v
      n.old.copy(n.p)
      v.multiplyScalar(decay)
      v.y-=dt*g
      if(stairs&&n.floor){
        // 只在台阶接触的瞬间传递顺坡的冲量，越过平台后自动失效。
        v.addScaledVector(this.along,dt*7.2)
      }
      // 放松时肘部略向外，膝盖向前，手指方向延续前臂的摆动。
      if(i>=6){
        const s=i%2?-1:1
        if(i<10||i>=18){
          goal.copy(this.points[4+i%2].p).addScaledVector(this.left,s*(i<8?.154:.24))
            .addScaledVector(this.up,i<8?-.113:-.252)
            .addScaledVector(this.front,i<8?-.024:.206)
          v.addScaledVector(delta.subVectors(goal,n.p),dt*(i<8?13:9))
        }else if(i>=12){
          const knee=i<14
          goal.copy(this.points[10+i%2].p).addScaledVector(this.left,s*(knee?.043:.088))
            .addScaledVector(this.up,knee?-.31:-.606)
            .addScaledVector(this.front,knee?.157:i<16?-.074:.04)
          v.addScaledVector(delta.subVectors(goal,n.p),dt*(knee?28:19))
        }
      }
      n.floor=false
      before+=v.lengthSq()/n.massInv
      n.p.addScaledVector(v,dt)
    }
    for(let k=0;k<8;k++){
      this.constrain()
      if(!(k%2)){
        this.axes()
        for(let s=0;s<2;s++){
          this.hinge(4+s,6+s,8+s,s?-1:1,true)
          this.hinge(10+s,12+s,14+s,s?-1:1,false)
        }
      }
      if(k===1||k===4||k===7)for(const n of this.points)this.collide(n)
    }
    let power=0,contacts=0
    for(const n of this.points){
      const downward=-n.v.y
      n.v.subVectors(n.p,n.old).multiplyScalar(1/dt).clampLength(0,17)
      n.impact=max(0,n.impact-6*dt)
      if(n.floor){
        const friction=Math.exp(-dt*(stairs?7.4:17.8))
        n.v.x*=friction;n.v.z*=friction
        if(downward>1.3){
          n.impact=sat(downward/7)
          power=max(power,n.impact)
        }
        n.v.y=clamp(n.v.y,0,.37)
        if(downward>1.95)n.v.y=max(n.v.y,downward*(this.elastic?.43:.126))
        contacts++
      }
      after+=n.v.lengthSq()/n.massInv
    }
    // 约束纠正穿插时会改变粒子位移。接触只允许耗散或转移动能。
    if(after>before){
      const scale=Math.sqrt(before/after)
      for(const n of this.points)n.v.multiplyScalar(scale)
    }
    if(power>max(.24,this.impact+.09))this.hits++
    this.impact=max(this.impact,power)
    if(contacts>=2)this.ageOnGround+=dt
    this.axes()
    this.rotation+=this.priorUp.angleTo(this.up)
    this.priorUp.copy(this.up)
    const rest=this.points[0].v.length()+this.points[1].v.length()
    this.settle=contacts>=2&&rest<1.45?this.settle+dt:max(0,this.settle-dt)
  }
  private foothold(x:number,z:number,b:Body){
    // Space.ground 已选好可走表面。桥面纹章、路面和地毯故意关闭侧向阻挡，
    // 仍然承托脚底。真正的立体障碍物和头顶净空在下方另行检查。
    if(b.feature==='vehicle'||b.feature==='rail'||b.feature==='tree')return false
    if(b.tread){
      const rate=(b.height(x-.04*b.s,z-.04*b.c)-b.height(x,z))/.04
      if(rate>.05){
        const offset=clamp((b.height(x,z)-support(b,x,z)+b.tread*.49)/rate,-.167,.167)
        const u=x+b.s*offset,v=z+b.c*offset
        if(b.contains(u,v)){x=u;z=v}
      }
    }
    const y=b.height(x,z)
    if(this.space.obstacle(x,y+.041,z,.249,1.55,b))return false
    if(this.space.ceiling(x,z,y+.2,.26,b)<y+1.6)return false
    this.target.set(x,y,z)
    return true
  }
  private stand(){
    const p=this.hip
    for(let i=0;i<33;i++){
      const r=i?(.13+Math.floor((i-1)/8)*.18):0
      const x=p.x+cos(i*PI/4)*r,z=p.z+sin(i*PI/4)*r
      const hit=this.space.ground(x,z,p.y+.17)
      if(!hit.body||p.y-hit.height>.68||!this.foothold(x,z,hit.body))continue
      if(i&&this.space.obstacle((x+p.x)/2,max(hit.height,p.y)+.075,(z+p.z)/2,.21,.56))continue
      this.face=abs(this.front.y)>=abs(this.left.y)?this.front.y<0?'front':'back':this.left.y<0?'left':'right'
      const heading=this.face==='front'?this.up:this.face==='back'?temp.copy(this.up).negate():this.front
      this.aim=hypot(heading.x,heading.z)>.19?atan2(heading.x,heading.z):this.yaw
      this.heading=this.yaw
      this.riseFrom.copy(this.root)
      this.riseTime=this.time
      return true
    }
    return false
  }
  recoverSoon(){if(!this.riseTime)this.quick=true}
  advance(dt:number){
    const oldX=this.root.x,oldY=this.root.y,oldZ=this.root.z
    this.time+=dt
    this.impact=max(0,this.impact-4.51*dt)
    this.onStairs=false
    if(!this.riseTime){
      const steps=Math.ceil(dt*150)
      for(let i=0;i<steps;i++)this.simulate(dt/steps)
      const hip=this.hip
      const {body,height}=this.space.ground(hip.x,hip.z,hip.y+.18)
      const floor=body?max(hip.y-.812,height):hip.y-.812
      this.root.set(hip.x,clamp(floor,oldY-dt*16,oldY+dt*7),hip.z)
      // 头与肩接地后仍保留短暂惯性。稳定后从真实停留点选择起身朝向。
      if(!Number.isFinite(hip.x+hip.y+hip.z)||this.time>7)return 'recover'
      if(hip.y<WATER-.84&&(!body||height<WATER-.92))return 'water'
      if(this.time>.47&&this.ageOnGround>(this.quick?.14:.37)&&
        (this.quick||this.settle>.21||this.time>(this.onStairs?2.62:1.94)))this.stand()
    }else{
      this.getUp=sat((this.time-this.riseTime)/(this.quick?.67:.92))
      const u=smooth(.045,.78,this.getUp)
      this.yaw=this.heading+angle(this.aim-this.heading)*u
      this.root.lerpVectors(this.riseFrom,this.target,u)
      if(this.getUp>=1)return 'stand'
    }
    this.velocity.set(this.root.x-oldX,this.root.y-oldY,this.root.z-oldZ).multiplyScalar(1/dt)
    this.drift+=hypot(this.root.x-oldX,this.root.z-oldZ)
    this.focus=damp(this.focus,mix(clamp(this.hip.y-this.root.y+.32,.51,1.22),1.225,
      smooth(.16,.94,this.getUp)),10,dt)
    return 'fall'
  }
  get distance(){return this.drift}
}
