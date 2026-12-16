import type {Campus} from './campus-api'
import type {Pedestrian} from './streetlife'
import type {Piece} from './prop-world'
import {canSee} from './streetlife-scuffle'
import {abs,clamp,hypot,min,random,vec} from './math'
import {offset} from './people-company'
import type {Member,Outing} from './people-travel'
import {nature,nick,Notebook} from './people-notes'

type Line={staff:Pedestrian,students:Member[],age:number}
type Pass={ball:Piece,newBall:boolean,runner:Member,delay:number,kick:number,count:number,wait:number,title:string,hint:string}
const shops=['mart','tea','clothes','kitchen','furniture']
const balls=['football','basketball','volleyball','beach']
export class Neighbours {
  private readonly rng=random(48570)
  private readonly at=vec()
  private readonly lines:Line[]=[]
  private pass?:Pass
  private cycle=.52
  private shopTime=1.3
  private pause=0
  constructor(private h:Campus,private outing:Outing,private notes:Notebook){}
  get playing(){return !!this.pass}
  play(m:Member){
    const {h}=this
    if(!h.free||h.g.active||!m.p.mobile||m.seat||m.aboard||h.g.walker.swimming)return false
    if(this.pass)this.endPass()
    const origin=h.pos
    let ball:Piece|undefined,best=7**2
    for(const o of h.call<Piece[]>('object:list')??[]){
      if(o.held||o.car||o.wet||o.removed||!balls.includes(o.kind))continue
      const d=o.pos.distanceToSquared(origin)
      if(d<best&&abs(o.pos.y-origin.y)<1&&!h.call('sport:busy',o)&&canSee(h.g.city.space,origin,o.pos,7)){
        best=d;ball=o
      }
    }
    const newBall=!ball
    if(!ball){
      const start=offset(this.at,origin,h.g.walker.yaw,.29,2.1)
      const p=this.outing.freeSpot(start,0,1.7)
      if(p)ball=h.call<Piece>('object:add','football',p.toArray())
    }
    if(!ball)return false
    this.pass={runner:m,ball,newBall,delay:.32,kick:0,count:0,wait:0,title:'双人传球 · 0 次',hint:'把球抛给'+nick(m.p)}
    h.say(nick(m.p)+'来接球啦，跑向球就能回传')
    return true
  }
  endPass(){
    const a=this.pass
    if(!a)return
    if(a.newBall&&!a.ball.held&&!a.ball.car&&!a.ball.removed&&!this.h.call('sport:busy',a.ball)){
      this.h.call('object:remove',a.ball)
    }
    a.runner.timeout=0
    this.pass=undefined
  }
  private rally(dt:number,a:Pass){
    const {ball:o,runner:m}=a,p=m.p,h=this.h,w=h.g.walker
    const d=o.pos.distanceTo(w.pos)
    if(o.removed||o.car||o.wet||!h.free||h.g.active||w.swimming||w.motion.state==='sit'||
      h.call('sport:busy',o)||!this.outing.friends.includes(m)||d>17||p.pos.distanceToSquared(w.pos)>19**2){
      this.endPass()
      return
    }
    if(!o.held&&d<1.38)a.wait+=dt
    else if(!o.held)a.wait=0
    h.status(a.title,o.held?a.hint:'迎球跑动回传 · 通讯录可结束',min(1,a.count/10),15)
    m.timeout=.35
    const c=m.route
    c.focus.copy(o.pos);c.speed=4.78
    if((a.delay-=dt)>0||o.held||d<1.28&&a.wait<1.5){
      offset(c.goal,w.pos,w.yaw,1.28,3.36)
      return
    }
    const dx=w.pos.x-o.pos.x,dz=w.pos.z-o.pos.z,length=hypot(dx,dz)||1
    const x=dx/length,z=dz/length
    c.goal.copy(o.pos)
    c.goal.x-=x*.45;c.goal.z-=z*.45
    if(a.kick>0){
      if((a.kick-=dt)>0)return
      if(o.pos.distanceToSquared(p.pos)>.98**2)return
      const pace=clamp(1.94+length*.78,3.1,10)
      if(h.call('object:kick',o,[x*pace,min(3.47,1+length*.39),z*pace])){
        a.count++
        a.title='双人传球 · '+a.count+' 次'
        this.notes.mark(p,'传球',4,'',32)
        h.cue('ball',o.pos,.56)
      }
      a.delay=1.52
    }else if(o.pos.distanceToSquared(p.pos)<.724**2&&abs(o.pos.y-p.pos.y)<.52){
      p.express('kick',.61,w.pos)
      a.kick=.19
    }
  }
  private queue(staff:Pedestrian,spots:number){
    const {h}=this,line:Line={staff,students:[],age:0}
    for(const p of h.g.life.visiblePeople){
      if(p.company||p.role||p.guest||p.racing||p.buddy||!p.mobile||!p.atEase||p.leaving||p.gesture||
        p.memory.wary>0||p.memory.concern>0||
        p.pos.distanceToSquared(staff.pos)>8.4**2||!canSee(h.g.city.space,p.pos,staff.pos,8.4))continue
      const spot=this.outing.freeSpot(offset(this.at,staff.pos,staff.facing,0,1.86+line.students.length*1.03),0,.73,p)
      if(!spot||line.students.some(m=>m.target.distanceToSquared(spot)<.84**2))continue
      const m=this.outing.add(p,'queue')
      m.route.goal.copy(spot);m.route.focus.copy(staff.pos);m.route.speed=1.46
      m.target.copy(spot);m.timeout=18
      line.students.push(m)
      if(line.students.length>=spots)break
    }
    if(line.students.length)this.lines.push(line)
  }
  private advance(dt:number){
    for(let i=this.lines.length-1;i>=0;i--){
      const line=this.lines[i],q=line.students
      for(let j=q.length-1;j>=0;j--)if(q[j].role!=='queue'||!q[j].p.company)q.splice(j,1)
      const {life}=this.h.g
      const scatter=line.staff.memory.concern>0
      if(scatter||!line.staff.scheduled(life.day,life.density)||line.staff.pos.distanceToSquared(this.h.pos)>35**2){
        for(const m of q){
          this.outing.remove(m)
          if(scatter)m.p.observe(line.staff.memory.focus,false,m.p.pos.distanceToSquared(line.staff.memory.focus)<4**2)
        }
        this.lines.splice(i,1)
        continue
      }
      if(!q.length){this.lines.splice(i,1);continue}
      const front=q[0]
      if(front.p.pos.distanceToSquared(front.route.goal)>.44**2)continue
      if(!line.age){
        front.p.express('shop',2.73,line.staff.pos)
        line.staff.express('watch',2.72,front.p.pos)
        for(let k=1;k<q.length;k++)q[k].p.express('phone',1.99)
      }
      if((line.age+=dt)<2.85)continue
      for(let k=q.length-1;k>=1;k--)q[k].route.goal.copy(q[k-1].route.goal)
      q.shift()
      this.outing.remove(front)
      front.p.express('snack',2.7)
      line.age=0
    }
  }
  private catNear(p:Pedestrian,radius:number){
    for(const c of this.h.g.life.cats){
      if(c.mesh.visible&&c.mesh.position.distanceToSquared(p.pos)<radius*radius)return c
    }
  }
  private life(){
    const {g,pos}=this.h,life=g.life,day=life.day
    if(!life.visiblePeople.length&&!this.outing.friends.length)return
    const market=day.slot==='lunch'||day.slot==='evening'
    const exercise=day.slot==='drill'&&life.rain<.16&&life.visiblePeople.find(p=>p.role==='exercise')
    let n=0
    for(const p of life.visiblePeople){
      if(p.guest||p.racing||p.company||p.leaving||p.role||!p.mobile||!p.atEase||p.chatting||p.gesture||
        p.memory.wary>0||p.memory.concern>0||
        p.pos.distanceToSquared(pos)>32**2||this.rng()>.39)continue
      const habit=nature(p),cat=life.rain<.16&&this.catNear(p,habit===5?5.7:2.8)
      if(cat){
        p.express(habit===5?'wave':'snap',3.37,cat.mesh.position)
        cat.greet(p.pos)
      }else if(exercise&&p.resting&&canSee(g.city.space,p.pos,exercise.pos,11)){
        p.express(habit===2?'snap':'watch',3.6,exercise.pos)
      }else if(p.shopping)p.express(market?'snack':'shop',habit===3?4.76:2.24)
      else if(p.buddy&&p.buddy.pos.distanceToSquared(p.pos)>2.8**2)p.express('watch',2.48,p.buddy.pos)
      else if(p.resting&&life.rain<.14){
        if(day.slot==='lunch')p.express('snack',2.88)
        else if(day.slot==='quiet'||p.district==='school'&&day.slot==='class')continue
        else if(habit===2||this.rng()<(day.slot==='home'&&p.district==='park'?.72:.33))p.express('snap',3.14)
        else p.express('phone',2.76)
      }else if(p.pos.distanceToSquared(pos)<4.3**2&&(this.notes.read(p)?.bond??0)>=12&&
        p.memory.friendly<=0&&p.memory.wary<=0){
        p.express('wave',1.29,pos)
        p.memory.friendly=27
      }else continue
      if(++n>=3)break
    }
    if(this.shopTime<=0){
      this.shopTime=market?4.4:8.8
      if(this.lines.length<(market?2:1)&&day.slot!=='quiet'&&life.rain<.58){
        const shop=life.visiblePeople.find(p=>p.role==='merchant'&&p.atEase&&!p.memory.concern&&
          p.pos.distanceToSquared(pos)<22**2&&!this.lines.some(q=>q.staff===p))
        if(shop)this.queue(shop,market?3:1)
      }
    }
    if(!this.outing.friends.length||!this.h.free||g.active||this.pass||this.outing.dancing)return
    if(this.pause>0||g.walker.vel.lengthSq()>.44)return
    const shop=life.visiblePeople.find(p=>p.role==='merchant'&&p.pos.distanceToSquared(pos)<5.2**2)
    const browsing=shop||shops.includes(this.h.call<string>('venue:inside'))
    for(const {p,timeout} of this.outing.friends){
      if(timeout>0||p.gesture||p.company?.fixed||p.racing||p.pos.distanceToSquared(pos)>6**2)continue
      if(browsing){
        p.express(shop?'shop':'phone',3.1,shop?.pos)
        this.notes.mark(p,'逛店',3,'',70)
        this.pause=26
      }else if(nature(p)===5){
        const cat=this.catNear(p,4.5)
        if(cat){
          p.express('wave',1.64,cat.mesh.position)
          cat.greet(p.pos)
          this.notes.mark(p,'逗猫',3,'',90)
          this.pause=17
        }
      }else if(nature(p)===2&&life.rain<.12&&this.rng()<.18){
        p.express('snap',3.12,pos)
        this.pause=31
      }
    }
  }
  tick(dt:number){
    if(this.pass)this.rally(dt,this.pass)
    if(this.lines.length)this.advance(dt)
    this.shopTime-=dt;this.pause-=dt
    if((this.cycle-=dt)<=0){
      this.cycle=1.44
      this.life()
    }
  }
  leave(){
    this.endPass()
    this.lines.length=0
    this.pause=0
  }
}
