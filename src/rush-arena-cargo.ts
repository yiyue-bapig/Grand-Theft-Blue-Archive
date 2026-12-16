import type {RushSession} from './rush-api'
import {ArenaDrive,type Racer} from './rush-arena-drive'
import {courts,cream,gold,ice,jade,navy,palette,stripe} from './rush-arena-stage'
import {K} from './geometry'
import {abs,atan2,clamp,cos,hypot,max,min,PI,sin,TAU,vec} from './math'

const teams=['蓝队','橙队','紫队']
// One shared parcel. A steal moves the actual marker and changes the AI
// pursuit target, but the destination stays fixed until the next delivery.
export class CargoArena extends ArenaDrive{
  readonly scores=[0,0,0]
  readonly carried=[0,0,0]
  readonly goal=vec()
  readonly parcel
  readonly gate
  private beacon
  owner?:Racer
  private destination=-1
  private loose=0
  private phase=0
  private lock=0
  private origin=vec()
  passes=0
  steals=0
  personal=0
  deliveries=0
  changes=0
  constructor(s:RushSession){
    super(s,courts.cargo,6)
    const q=this.site
    for(const d of this.drivers){
      const a=PI+d.team*TAU/3,side=d.id%2?4.6:-4.6
      const x=25*sin(a)+side*cos(a),z=25*cos(a)-side*sin(a)
      this.setCar(d,x,z,atan2(-x,-z))
      this.stage.mesh(b=>{
        const f=b.at(x,.015,z,atan2(-x,-z))
        f.flat(0,0,0,3.2,5.42,palette[d.team],K.enamel)
        for(const j of [-1,1])f.flat(j*1.61,.006,0,.107,5.45,cream,K.lamp)
      })
    }
    this.parcel=this.stage.mesh(b=>{
      b.bevel(0,0,0,1.42,.92,1.04,0xed9b29,K.enamel,.11)
      b.bevel(0,.69,0,1.55,.22,1.17,navy,K.enamel,.049)
      for(const s of [-1,1]){
        b.box(.48*s,0,0,.12,.951,1.13,cream,K.lamp)
        b.box(0,.35,.57*s,.32,.37,.073,jade,K.lamp)
      }
      b.rod([-.26,1.03,0],[.26,1.03,0],.043,navy,K.rubber)
      for(const k of [-1,1])b.post(.24*k,.89,0,.04,.15,navy,6,K.rubber)
      stripe(b,1.24,-.058,gold,.13,20,.27)
    },true)
    this.gate=this.stage.mesh(b=>{
      stripe(b,4.9,.023,gold,.31,56)
      stripe(b,4.3,.027,cream,.14,32,.32)
      for(let i=0;i<4;i++){
        const f=b.at(0,0,0,PI*i/2)
        f.post(0,0,4.88,.18,3.15,navy,8,K.enamel)
        f.post(0,.54,4.88,.192,1.98,gold,8,K.lamp)
        f.post(0,3.15,4.88,.31,.51,cream,8,K.lamp)
        f.flat(0,.032,1.79,.48,2.37,gold,K.lamp)
      }
    })
    this.beacon=this.stage.mesh(b=>stripe(b,1.91,.05,ice,.195,20,.18))
    this.origin.set(q.x,q.y,q.z)
    this.newGoal()
    this.moveParcel()
    this.pin('prize',this.parcel.position,'货箱','treasure')
    this.pin('delivery',this.goal,'交付点')
  }
  private newGoal(){
    const q=this.site
    // Reject adjacent docks. A new leg always goes across the court.
    const index=this.destination<0?Math.floor(Math.random()*8):
      (this.destination+2+Math.floor(Math.random()*5))%8
    this.destination=index
    const a=index*PI/4
    this.goal.set(q.x+sin(a)*29,q.y,q.z+cos(a)*31)
    this.gate.position.copy(this.goal)
    this.gate.rotation.y=a+PI*.25
    this.phase=Math.random()*TAU
  }
  private moveParcel(){
    const {parcel,owner:d,site:q}=this,p=parcel.position
    if(d){
      p.copy(d.pos);p.y+=d.car.rig.height+.48+.085*sin(this.time*3.2)
      parcel.rotation.y=d.car.yaw
    }else{
      const a=this.phase+this.time*.69,t=clamp(this.loose/5,0,1)
      const blend=t*t*(3-2*t)
      p.x=this.origin.x+(q.x+5.1*sin(a)-this.origin.x)*blend
      p.z=this.origin.z+(q.z+4.86*cos(a)-this.origin.z)*blend
      p.y=q.y+.46+.24*sin(a*3)
      parcel.rotation.y=this.time*1.53
    }
    this.beacon.position.set(p.x,q.y,p.z)
  }
  private take(d:Racer){
    const prior=this.owner
    this.owner=d;this.changes++;this.lock=1.03
    if(prior&&prior.team!==d.team){
      if(d===this.player){this.steals++;this.reward('collect',155,'拦截夺箱')}
      this.h.say(teams[d.team]+'抢到货箱',920)
    }else if(prior){
      this.passes++
      this.h.say(d.id===0?'你已接手货箱':'队友接手 · 护送到黄圈',1150)
    }else if(d===this.player)this.reward('collect',65,'率先取箱')
    this.h.cue('play:hit',d.pos)
    this.moveParcel()
  }
  protected contactRule(a:Racer,b:Racer,speed:number){
    if(this.lock>0||speed<2.7||!this.owner||a.team===b.team)return
    if(a===this.owner)this.take(b)
    else if(b===this.owner)this.take(a)
  }
  protected controls(){
    const {owner:d,player:p}=this,ally=this.drivers[1]
    if(!d||d.team||ally.delay>0||this.lock>0||ally.pos.distanceToSquared(p.pos)>8.2**2)return
    this.h.offer(d===p?'传给蓝队队友':'接过队友的货箱',()=>{
      if(this.owner===d&&!this.ended&&!this.lock)this.take(d===p?ally:p)
    },91)
  }
  protected think(d:Racer){
    const q=this.site,p=d.pos,owner=this.owner
    let x=this.parcel.position.x,z=this.parcel.position.z,speed=12.4
    if(owner===d){
      x=this.goal.x;z=this.goal.z;speed=14.1
    }else if(owner){
      const ally=owner.team===d.team
      if(ally){
        let gap=Infinity
        for(const b of this.drivers)if(!b.delay&&b.team!==d.team){
          const dist=owner.pos.distanceToSquared(b.pos)
          if(dist<gap){gap=dist;x=b.pos.x+b.car.vel.x*.27;z=b.pos.z+b.car.vel.z*.27}
        }
      }else{
        const eta=clamp(hypot(x-p.x,z-p.z)/21,.13,.92)
        x+=owner.car.vel.x*eta;z+=owner.car.vel.z*eta
        const cut=d.id%2?.18:0
        x+=(this.goal.x-x)*cut;z+=(this.goal.z-z)*cut
        speed=15.35
      }
    }
    const dx=x-p.x,dz=z-p.z,len=max(.1,hypot(dx,dz)),u=dx/len,v=dz/len
    let nearest=min(14,len-1)
    for(let i=0;i<4;i++){
      const a=q.x+(i%2?14:-14),b=q.z+(i<2?12:-12)
      const along=(a-p.x)*u+(b-p.z)*v,side=(a-p.x)*v-(b-p.z)*u
      if(along<0||along>nearest||abs(side)>3.45)continue
      nearest=along
      const bypass=side>0?-5.2:5.2
      x=a+v*bypass;z=b-u*bypass;speed=min(speed,8)
    }
    if(this.time-d.struck<.35&&abs(d.car.speed)<2)d.retreat=.37
    d.aim(clamp(x,q.x-q.w+2.5,q.x+q.w-2.5),clamp(z,q.z-q.d+2.5,q.z+q.d-2.5),speed)
  }
  private release(delivered:boolean){
    const p=this.parcel.position,q=this.site
    if(delivered){
      this.newGoal()
      this.origin.set(q.x,q.y,q.z)
    }else{
      this.origin.set(clamp(p.x,q.x-q.w+3,q.x+q.w-3),q.y,clamp(p.z,q.z-q.d+3,q.z+q.d-3))
      this.h.say('货箱掉落 · 谁都能接手',1000)
    }
    this.lock=delivered?1.37:.68;this.loose=0;this.owner=undefined
    this.moveParcel()
  }
  protected rules(dt:number){
    this.lock=max(0,this.lock-dt)
    const d=this.owner
    if(d&&(d.delay||d.car.tumbling)){this.release(false)}
    if(!this.owner)this.loose+=dt
    this.moveParcel()
    if(!this.owner&&!this.lock){
      let nearest=Infinity,taker:Racer|undefined
      for(const k of this.drivers){
        if(k.delay||!k.car.grounded||k.car.tumbling)continue
        const b=k.car.body,x=this.parcel.position.x-b.x,z=this.parcel.position.z-b.z
        if(abs(x*b.c-z*b.s)>b.hw+1.04||abs(x*b.s+z*b.c)>b.hd+.92)continue
        if(x*x+z*z<nearest){nearest=x*x+z*z;taker=k}
      }
      if(taker)this.take(taker)
    }
    if(this.owner){
      const holder=this.owner,i=holder.team
      this.carried[i]+=dt
      if(holder.pos.distanceToSquared(this.goal)<4.9**2&&holder.car.grounded){
        this.scores[i]++;this.deliveries++
        if(i===0){
          if(holder.id===0)this.personal++
          this.reward('event',235,'蓝队送达')
        }
        this.announce(teams[i]+'交付成功','新货箱已到场')
        this.release(true)
      }
    }
    if(max(...this.scores)>=3||this.time>=95){
      const total=(i:number)=>this.scores[i]*100+this.carried[i]
      const win=total(0)>max(total(1),total(2))
      const stars=!win?0:this.scores[0]===3&&this.personal>0?3:this.scores[0]>=2?2:1
      const value=this.scores[0]*450+this.personal*140+this.steals*92+this.passes*36+this.carried[0]*4
      this.finish(stars,value,(win?'蓝队获胜':'对方获胜')+' · 蓝橙紫 '+this.scores.join(' / ')+' · 个人送达 '+this.personal+' 次')
    }
  }
  protected status(){
    const o=this.owner
    const text=!o?'跟上移动货箱':o.team===0?o===this.player?'持箱驶入黄圈':'掩护队友交付':'碰到'+teams[o.team]+'持箱车抢回货箱'
    this.s.status(this.player.delay?'备用车即将出发':text,1-this.time/95,
      '蓝 '+this.scores[0]+' · 橙 '+this.scores[1]+' · 紫 '+this.scores[2]+'　'+Math.ceil(95-this.time)+' 秒')
    if(o?.team===0)this.s.target(this.goal,'交付点')
    else this.s.target(this.parcel.position,o?'拦截'+teams[o.team]:'移动货箱')
  }
}
