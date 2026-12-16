import {ArenaDrive,type Racer} from './rush-arena-drive'
import {MatchBall} from './rush-arena-ball'
import {courts,goal} from './rush-arena-stage'
import type {RushSession} from './rush-api'
import {abs,clamp,hypot,max,min,PI,sin,vec} from './math'

export class Soccer extends ArenaDrive{
  readonly ball:MatchBall
  readonly scores=[0,0]
  readonly target=vec()
  pressure=0
  private overtime=false
  private sound=0
  private goals=0
  private defending=0
  private tricks=0
  private lastTouch=-10
  constructor(s:RushSession){
    super(s,courts.soccer,4)
    this.ball=new MatchBall(this.stage,(d,power)=>{
      if(this.time>this.sound){
        this.sound=this.time+.18
        this.h.cue('propBall',this.ball.pos,min(1,power/12))
      }
      if(!d.id&&this.drove&&this.time-this.lastTouch>.44){
        this.lastTouch=this.time
        if(!d.car.grounded){this.tricks++;this.reward('air',120,'空中触球')}
      }
    })
    const q=this.site
    this.target.set(q.x,q.y+2,q.z+q.d)
    this.pin('ball',this.ball.pos,'足球','event')
    this.pin('orange',this.target,'橙队球门')
    this.kickoff()
  }
  private kickoff(){
    const total=this.scores[0]+this.scores[1]
    const side=total%2?-1:1
    this.ball.reset(2.8*sin(total*2.4),0)
    for(const d of this.drivers){
      d.delay=0
      const keeper=d.id%2===1
      const offset=keeper?6*side*(d.team?1:-1):d.team?3.7*side:0
      this.setCar(d,offset,(keeper?24:d.team?16:14)*(d.team?1:-1),d.team?PI:0)
    }
    this.h.g.nitro.readyRace()
  }
  protected controls(){
    const p=this.player
    if(!p.leap&&p.car.grounded&&!p.car.tumbling&&p.pos.distanceToSquared(this.ball.pos)<11**2){
      this.h.offer('起跳争顶',()=>{
        if(!this.ended&&!p.leap&&p.car.jump(1.48)){
          p.leap=2.35;this.h.cue('spring',p.pos,.72)
        }
      },92)
    }
  }
  protected think(d:Racer){
    const {site:q,ball:b}=this,p=d.pos,dir=d.team?-1:1
    const bx=b.pos.x-q.x,bz=b.pos.z-q.z,px=p.x-q.x,pz=p.z-q.z
    const keeper=d.id%2===1
    const distance=hypot(px-bx,pz-bz),lead=clamp(distance*.037,.06,.69)
    let x=bx+b.vel.x*lead,z=bz+b.vel.z*lead,speed=keeper?9.25:12.2
    const approaching=(z-pz)*dir
    if(keeper&&z*dir> -12){
      // A keeper tracks the line from the ball to the centre of its own
      // goal. It leaves that line to clear a threat inside its penalty area.
      x=clamp(x*.55,-goal,goal)
      z=-dir*(q.d-8)
      speed=min(speed,hypot(x-px,z-pz)*1.42)
    }else if(approaching<1.2&&distance>3.2){
      x+=(px>bx?1:-1)*4.5
      z-=dir*5.1
      speed=9
    }else if(approaching>4.7){
      const len=hypot(x,dir*q.d-z)||1
      // Aim behind the ball to turn the next contact towards the net.
      x+=3.65*x/len;z-=3.65*(dir*q.d-z)/len
    }else{
      z+=dir*.76
      if(distance<4&&b.pos.y>q.y+3.4&&!d.leap&&d.car.jump(1.18))d.leap=2.9
    }
    if(abs(bx)>q.w-3.5&&distance<4.4)x=bx*.87
    if(d.car.impact>5&&abs(d.car.speed)<1.28)d.retreat=.52
    d.aim(q.x+clamp(x,2.3-q.w,q.w-2.3),q.z+clamp(z,2.3-q.d,q.d-2.3),speed)
  }
  private conclude(){
    const [us,them]=this.scores
    const draw=us===them
    const won=draw?this.pressure>0:us>them
    const detail=draw?' · 按前场控球时长判定':''
    if(this.lastTouch<0)return this.finish(0,0,'本场没有触球 · 请驾驶蓝队车辆争球')
    const points=us*420+this.goals*140+this.defending*60+this.tricks*40+max(0,this.pressure)*2
    this.finish(!won?0:this.goals>=2||us-them>=2?3:draw?1:2,points,
      '蓝 '+us+' 比 '+them+' 橙 · '+(won?'蓝队获胜':'橙队获胜')+detail)
  }
  protected rules(dt:number){
    const b=this.ball,prior=b.saves
    const goal=b.step(dt,this.drivers)
    if(b.saves>prior&&b.last===this.player){
      this.defending++
      this.reward('event',110,'门前解围')
    }
    const dz=b.pos.z-this.site.z
    if(abs(dz)>.15)this.pressure+=Math.sign(dz)*dt
    if(goal>=0){
      this.scores[goal]++
      if(goal===0){
        if(b.last===this.player)this.goals++
        this.reward('event',230,'蓝队进球')
      }
      this.h.cue('play:hit',b.pos)
      this.announce(goal?'橙队进球':'蓝队进球',this.scores.join(' 比 '))
      if(this.overtime||this.scores[goal]>=4)return this.conclude()
      this.kickoff()
      this.countdown=1.94
    }else if(goal===-2)this.h.say('角落停球 · 场内重新抛球',1100)
    if(this.time>=75&&!this.overtime){
      if(this.scores[0]!==this.scores[1])return this.conclude()
      this.overtime=true
      this.announce('金球加时','先得分获胜 · 仍平分看前场时间')
    }
    if(this.time>=90)return this.conclude()
  }
  protected status(){
    const left=max(0,Math.ceil((this.overtime?90:75)-this.time))
    const label=(this.overtime?'加时 ':'')+'蓝 '+this.scores[0]+' 比 '+this.scores[1]+' 橙 · '+left+' 秒'
    const pressure=this.pressure>0?'蓝队':'橙队'
    const hint=this.overtime?'前场时间 · '+pressure+'领先 '+abs(this.pressure).toFixed(1)+' 秒':
      this.player.delay?'备用车准备中':this.lastTouch<0?'亲自触球 · 攻橙门，守蓝门':'攻橙门 · 守蓝门 · 近球可起跳'
    this.s.status(hint,left/(this.overtime?15:75),label)
    const b=this.player.car.body,p=this.ball.pos
    if(this.player.pos.distanceToSquared(p)<7.3**2&&(p.x-b.x)*b.s+(p.z-b.z)*b.c>0)this.s.target(this.target,'橙队球门')
    else this.s.target(this.ball.pos,'追球')
  }
}
