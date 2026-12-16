import type {Vector3} from 'three'
import type {Campus} from './campus-api'
import type {Pedestrian} from './streetlife'
import {abs,atan2,cos,max,min,PI,sin,vec} from './math'
import {footing,offset} from './people-company'
import {nick,Notebook} from './people-notes'
import type {Member,Outing} from './people-travel'

type Meeting={type:'five'|'photo',members:Member[],start:Vector3,age:number,ready:number,yaw:number}
export class MeetingPlace{
  private meet?:Meeting
  private framing?:Meeting
  private shot:Pedestrian[]=[]
  private readonly look=vec()
  constructor(private h:Campus,private outing:Outing,private book:Notebook){
    h.on('photo',()=>{
      for(const p of this.shot)this.book.mark(p,'合影',7,'',8)
      this.shot.length=0
    })
  }
  get busy(){return !!this.meet}
  private arrange(p:Pedestrian){
    const existing=this.outing.member(p)
    if(existing?.role==='friend')return existing
    const m=this.outing.add(p,'visit')
    m.timeout=7
    return m
  }
  begin(type:'five'|'photo',p:Pedestrian){
    const h=this.h,{g}=h,w=g.walker
    if(!h.free||g.active||g.transferring||!w.canBoard||!w.grounded||w.swimming||
      h.call('object:held')||!p.readyForWalk||!p.mobile||p.company?.fixed||g.combat.busy){
      h.say('请和空闲的同学一起站在平地上，先腾出双手')
      return
    }
    this.clear()
    this.outing.dancing=false
    const members=[this.arrange(p)]
    if(type==='photo')for(const m of this.outing.friends){
      if(m.p!==p&&m.p.mobile&&!m.route.fixed&&m.p.pos.distanceToSquared(w.pos)<10**2)members.push(m)
    }
    const yaw=type==='five'?atan2(p.pos.x-w.pos.x,p.pos.z-w.pos.z):w.yaw
    for(let i=0;i<members.length;i++){
      const m=members[i],c=m.route
      const side=type==='five'?0:(i%2===0?1:-1)*(i<2?.86:1.69)
      offset(c.goal,w.pos,yaw,side,type==='five'?.622:-.085)
      const y=footing(g.city,c.goal.x,c.goal.z,w.pos.y)
      if(y===undefined){
        if(type==='five'){
          if(m.role==='visit')this.outing.remove(m)
          h.say('这里有遮挡，换个开阔的地方击掌吧')
          return
        }
        const alternate=this.outing.freeSpot(c.goal,0,1.8,m.p)
        c.goal.copy(alternate??m.p.pos)
      }else c.goal.y=y
      c.speed=3.9
      c.turn=type==='five'?yaw+PI:yaw
      c.focus.copy(w.pos)
      m.timeout=6
      m.p.gesture=undefined
    }
    this.meet={type,members,start:w.pos.clone(),age:0,ready:0,yaw}
    h.resume()
  }
  private release(a:Meeting){
    for(const m of a.members){
      m.route.turn=undefined
      m.timeout=m.role==='visit'?.32:0
      m.check=0
    }
  }
  clear(){
    if(this.meet)this.release(this.meet)
    if(this.framing)this.release(this.framing)
    this.meet=this.framing=undefined
    this.shot.length=0
  }
  tick(dt:number){
    const h=this.h,{g}=h,w=g.walker,a=this.meet
    if(!a){
      if(this.shot.length&&!g.lens.photo)this.shot.length=0
      return
    }
    if(!h.playable||!h.free||g.active||g.transferring||!w.grounded||w.pos.distanceToSquared(a.start)>.37**2||
      h.down('KeyW')||h.down('KeyS')||h.down('KeyA')||h.down('KeyD')||h.hit('Space')||h.hit('KeyF')){
      this.clear()
      return
    }
    h.block()
    w.yaw=a.yaw
    const five=a.type==='five',p=a.members[0].p
    a.age+=dt
    if(!a.ready){
      const late=a.members.some(m=>m.p.pos.distanceToSquared(m.route.goal)>(five?.165:.42)**2)
      if(late&&a.age<3.2){
        h.status(five?'击掌':'准备合影','同学正走过来 · 移动可取消',undefined,34)
        return
      }
      if(five&&(late||abs(w.pos.y-p.pos.y)>.17)||!five&&p.pos.distanceToSquared(w.pos)>3.75**2){
        h.say('中间有障碍，靠近同学后再试')
        this.clear()
        return
      }
      if(five){
        const target=offset(vec(),w.pos,a.yaw,-.16,.365)
        target.y+=1.39
        w.greet('five',target)
        p.express('five',.86,w.pos,target)
      }else{
        w.greet('photo')
        offset(this.look,w.pos,a.yaw,0,4)
        for(const m of a.members)m.p.express('portrait',2,this.look)
      }
      a.ready=.001
    }
    a.ready+=dt
    if(five&&a.ready>=.375&&a.ready-dt<.375){
      this.book.mark(p,'击掌',4)
      h.cue('npcWave',p.pos,.8)
      h.say(nick(p)+' 和你击了个掌！')
    }
    if(a.ready<(five?.82:.58))return
    this.meet=undefined
    if(five)this.release(a)
    else this.framing=a
  }
  // Evaluate the real camera after the avatar pose has been sampled. The
  // photo mode takes ownership of this view and still requires a shutter.
  pose(){
    const a=this.framing
    if(!a)return
    this.framing=undefined
    const h=this.h,g=h.g,cam=g.studio.camera,w=g.walker
    const center=w.pos.clone()
    this.shot=a.members.map(m=>m.p).filter(p=>p.pos.distanceToSquared(w.pos)<3.75**2)
    for(const p of this.shot)center.add(p.pos)
    center.divideScalar(1+this.shot.length)
    center.y+=.96
    let width=.76
    for(const p of this.shot)width=max(width,Math.hypot(p.pos.x-center.x,p.pos.z-center.z)+.48)
    const desired=max(2.61,width*2.45/max(.59,cam.aspect))
    let best=-1
    const ray=vec(),place=vec()
    for(const angle of [0,.29,-.29,.58,-.58,.91,-.91]){
      for(const rise of [.132,.29,.49]){
        ray.set(sin(a.yaw+angle),rise,cos(a.yaw+angle)).normalize()
        const d=min(desired,g.city.space.cameraDistance(center,ray,desired+.19))
        const quality=d-abs(angle)*.55-rise*.64
        if(quality>best){best=quality;place.copy(center).addScaledVector(ray,d)}
      }
    }
    this.release(a)
    if(best<1){
      this.shot.length=0
      h.say('镜头前有遮挡，到空旷处再试试')
      return
    }
    cam.position.copy(place)
    cam.lookAt(center)
    cam.fov=min(81,max(46,2*Math.atan(width/max(.8,cam.aspect*place.distanceTo(center)))*180/PI))
    cam.updateProjectionMatrix()
    h.call('friend:photo')
  }
}
