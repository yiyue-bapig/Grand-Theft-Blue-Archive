import type {Vector3} from 'three'
import type {City} from './city'
import type {Walker} from './walker'
import type {StreetLife} from './streetlife'
import type {Combatant, FightPose, FrameInput, GameCue, Strike} from './contracts'
import {attack,attacks,family,StrikeBag} from './melee-moves'
import {canTouchSeated} from './seated-contact'
import {abs,angle,atan2,clamp,cos,damp,hypot,max,min,sin,smooth,turn,vec} from './math'

type Move=FightPose['move']
const noKeys=()=>false
const still:FrameInput={x:0,y:0,run:false,slow:false,tap:noKeys,down:noKeys}
const span=(p:number,q:number,a:number,b:number)=>smooth(a,b,q)-smooth(a,b,p)
const present=(v:Combatant)=>v.cabin?v.live===true&&v.cabin.active:v.live!==false
const seatWeight=(v:Combatant)=>clamp(v.seatedWeight??(v.cabin?1:0),0,1)

// Time and hit windows use the fixed-step simulation. Inputs can buffer one
// follow-up, but a swing can only settle once and on one visible opponent.
export class Combat {
  enabled=true
  invincible=false
  hp=100
  lossReason=''
  heal(amount:number){
    if(!Number.isFinite(amount)||amount<=0||this.hp<=0)return 0
    const before=this.hp
    this.hp=min(100,this.hp+amount)
    return Math.ceil(this.hp)-Math.ceil(before)
  }
  revive(){
    this.reset()
    this.lossReason=''
    this.protectedFor=4
  }
  restrain(){
    this.reset(false)
    this.protectedFor=4
  }
  accident(amount:number,reason:string){
    if(this.invincible||this.life.mode==='peace'||this.protectedFor>0||this.hp<=0||!Number.isFinite(amount)||amount<1)return
    this.hp=max(0,this.hp-Math.round(amount))
    this.protectedFor=1.25;this.hurtDelay=5.6
    if(!this.hp)this.lossReason=reason
  }
  hit=0
  hurt=0
  combo=0
  target:Combatant|null=null
  move:Move='ready'
  phase=0
  weight=0
  private side=1
  private timer=0
  private duration=0
  private inFight=0
  private hurtDelay=0
  private protectedFor=0
  private nextDodge=0
  private lastHit=0
  private buffer=0
  private queued:'attack'|'dodge'='attack'
  private moves=new StrikeBag()
  private hitStop=0
  private caption=''
  private captionTime=0
  private guardTime=0
  private byTraffic=false
  private riposte=0
  private facing=0
  private shove=vec()
  private mark=vec()
  private seatMark=vec()
  private axis=vec()
  private weightAim=0
  private canTakeHit=false
  private get pos(){return this.walker.pos}
  get active(){return this.inFight>0||this.move!=='ready'}
  get guard(){return this.move==='guard'}
  get busy(){return this.move!=='ready'&&this.move!=='guard'}
  get status(){
    if(this.captionTime>0)return this.caption
    if(this.move==='down'||this.move==='rise')return '起身中'
    if(this.byTraffic&&this.move==='ready')return '恢复中'
    if(this.target?.angry&&(this.target.windup??0)>.04)return '对方准备反击'
    return this.guard?'防御中':''
  }
  constructor(private city:City,private walker:Walker,private life:StreetLife,private cue:GameCue){
    life.onCounter=(from,power)=>this.counter(from,power)
  }
  private say(text:string,seconds=.56){this.caption=text;this.captionTime=seconds}
  private set(move:Move,duration=0,side=1){
    if(move!=='ready'&&move!=='rise')this.byTraffic=false
    this.move=move;this.timer=this.phase=this.hitStop=0;this.duration=duration;this.side=side
  }
  reset(refill=true){
    this.set('ready')
    this.byTraffic=false
    this.target=null
    this.buffer=this.lastHit=this.combo=this.inFight=this.weight=this.weightAim=0
    this.hit=this.hurt=this.captionTime=this.riposte=this.guardTime=this.nextDodge=0
    this.canTakeHit=this.life.fightingAllowed=false
    if(refill){this.hp=100;this.lossReason='';this.protectedFor=this.hurtDelay=0}
    this.life.peace()
  }
  // Compare against the original swing yaw as well as the current separation.
  // Narrow probes catch doors, railings and intervening car bodies.
  private clear(point:Vector3){
    const p=this.pos,dx=point.x-p.x,dz=point.z-p.z
    const n=Math.ceil(hypot(dx,dz)/.135)
    for(let i=1;i<n;i++){
      const t=i/n
      if(this.city.space.obstacle(p.x+dx*t,p.y+.905+(point.y-p.y)*t,p.z+dz*t,.074,.32))return false
    }
    return true
  }
  // A passenger may leave during the vehicle or crowd update, after combat
  // has sampled its target but before the HUD and camera read it.
  private checkTarget(){
    const v=this.target
    if(v&&(!present(v)||!this.life.targets.includes(v)||v.pos.distanceToSquared(this.pos)>7*7))this.target=null
  }
  private choose(yaw:number,range:number,cone:number){
    let found:Combatant|null=null,score=Infinity
    for(const other of this.life.targets){
      if(!present(other)||other.down||other.hp<=0)continue
      const p=other.pos,x=p.x-this.pos.x,z=p.z-this.pos.z
      const d=hypot(x,z)
      const seated=seatWeight(other)>0
      if(!seated&&(abs(p.y-this.pos.y)>.55||d>range))continue
      const a=abs(angle(atan2(x,z)-yaw))
      if(a>cone&&d>.17)continue
      const s=d+a*.55-(other===this.target?.18:0)-(other.angry?.08:0)
      if(s>=score)continue
      const reachable=seated?canTouchSeated(this.city.space,this.pos,other,range):this.clear(p)
      if(!reachable)continue
      score=s;found=other
    }
    return found
  }
  private offset(x:number,z:number){
    const p=this.pos,space=this.city.space,a=p.x,b=p.z
    space.move(p,x,z,.245,1.57,.245)
    const g=space.ground(p.x,p.z,p.y+.245)
    if(!g.body||g.height<p.y-.265||g.body.feature==='vehicle'||space.ceiling(p.x,p.z,p.y+.49,.2)<g.height+1.56){
      p.x=a;p.z=b
    }else p.y=g.height
  }
  private face(to:number,dt:number,rate=24){
    this.walker.yaw=turn(this.walker.yaw,to,rate,dt)
    this.walker.motion.yaw=this.walker.yaw
  }
  private strike(k:Strike,yaw:number,eye:boolean){
    const spec=attacks[k]
    this.set(k,spec.duration,spec.side)
    const f=this.walker.yaw
    const dir=eye?yaw:abs(angle(f-yaw))<1.2?f:yaw
    this.target=this.choose(dir,spec.reach+spec.travel+.17,eye?.88:1.32)
    this.facing=dir
    if(this.target){
      const {x,z}=this.target.pos,p=this.pos
      this.facing=atan2(x-p.x,z-p.z)
    }
    this.buffer=0
    this.inFight=3.36
  }
  private contactPoint(v:Combatant,height:number){
    const weight=seatWeight(v)
    this.mark.copy(v.pos)
    const seatedHeight=v.cabin?max(.90,height-.23):height-.23
    this.mark.y+=height+(seatedHeight-height)*weight
    // Preserve the standing contact plane. Use the passenger's world pose
    // when available, including any lean or movement of the seat itself.
    const pose=weight>0?v.pose:undefined
    if(pose){
      const {center,head,hip}=pose
      this.seatMark.copy(center)
      if(!v.cabin&&height<1.07)this.seatMark.lerp(hip,clamp((1.07-height)/.37,0,.43))
      else this.seatMark.lerp(head,clamp((height-1.07)/.32,v.cabin?.24:0,.64))
      this.mark.lerp(this.seatMark,weight)
    }
    let a=this.facing
    if(weight>0)a+=angle(atan2(this.mark.x-this.pos.x,this.mark.z-this.pos.z)-a)*weight
    this.mark.x-=.16*sin(a);this.mark.z-=.16*cos(a)
  }
  private contact(k:Strike){
    const spec=attacks[k],p=this.pos
    const victim=this.choose(this.facing,spec.reach,spec.cone)
    const intensity=clamp(spec.power/42,.45,1)
    if(!victim){
      if(this.target&&seatWeight(this.target)>0)this.target=null
      this.cue('meleeMiss',p,intensity)
      return
    }
    const bonus=this.riposte>0
    const heavy=k==='heavy'||k==='rush'||k==='sideKick'
    const driver=!!victim.cabin,seated=seatWeight(victim)>.5
    this.contactPoint(victim,spec.height)
    if(!this.life.strike(victim,p,spec.power+(bonus?18:0),this.side,k)){
      this.checkTarget()
      this.cue('meleeMiss',p,intensity)
      return
    }
    this.target=present(victim)?victim:null
    this.hit=heavy?1:.48+.40*intensity
    this.hitStop=heavy?.042:.021
    this.combo=this.lastHit>0?this.combo+1:1;this.lastHit=1.52
    this.cue(k==='heavy'?'punchHeavy':family(k)+'Hit',this.mark,intensity)
    const down=victim.down||victim.hp<=0
    if(driver)this.say(down?'司机倒下了':'击中司机',down?1.05:.48)
    else if(down){this.say('击倒',1.05);this.cue('knockdown',victim.pos,.82)}
    else if(seated)this.say('对方受惊了',.46)
    else if(bonus)this.say('反击')
    else if(k==='rush')this.say('跑动冲击')
    else if(k==='push')this.say('推开')
    else if(heavy)this.say('重击')
    else this.captionTime=0
    this.riposte=0
  }
  private counter(from:Vector3,power:number){
    if(!this.life.fightingAllowed||!this.vulnerable)return
    const p=this.pos,x=from.x-p.x,z=from.z-p.z
    if(hypot(x,z)>1.73||abs(from.y-p.y)>.68||!this.clear(from))return
    this.receive(from,power,false)
  }
  // The light effect already checks its path. It needn't originate within
  // arm's reach, but uses the same protection and recovery as a local hit.
  pulseHit(from:Vector3,amount:number):boolean{
    return this.receive(from,amount,true)
  }
  private get vulnerable(){
    return !this.invincible&&this.life.mode!=='peace'&&this.canTakeHit&&this.protectedFor<=0&&this.hp>0
  }
  private receive(from:Vector3,power:number,pulse:boolean):boolean{
    if(!this.vulnerable||!Number.isFinite(power)||power<=0||!Number.isFinite(from.x+from.y+from.z))return false
    if(this.move==='dodge'&&this.phase>.057&&this.phase<.84){this.say('闪过');this.riposte=.45;return false}
    const p=this.pos,x=from.x-p.x,z=from.z-p.z
    const a=atan2(x,z),delta=angle(a-this.walker.yaw)
    const guarded=this.guard&&abs(delta)<1.48
    this.mark.copy(p)
    this.mark.y+=1.15
    this.mark.x+=sin(a)*.28;this.mark.z+=cos(a)*.28
    this.inFight=4.7
    this.protectedFor=.48
    if(!pulse)this.target=this.choose(a,1.75,.41)??this.target
    if(guarded){
      const timed=this.guardTime<=.235
      this.riposte=timed?.88:.32
      this.hit=.48
      this.cue('guardImpact',this.mark,timed?1:.61)
      this.say(timed?'精准格挡':'挡住了')
      this.offset(-sin(a)*.048,-cos(a)*.048)
      return false
    }
    this.shove.set(-sin(a),0,-cos(a))
    this.hp=max(0,this.hp-power)
    this.hurt=1;this.hurtDelay=5.6
    this.combo=this.buffer=this.lastHit=this.riposte=0
    this.cue('playerHit',this.mark,1)
    this.set(this.hp?'hit':'down',this.hp?.31:1.53,delta>0?1:-1)
    if(!this.hp){
      this.life.peace();this.protectedFor=3.5
      this.lossReason='街头冲突'
      this.cue('knockdown',p,1)
    }else this.say(pulse?'受到攻击':'受到反击',.41)
    return true
  }
  trafficHit(from:Vector3,point:Vector3,strength:number){
    if(!this.vulnerable)return
    const yaw=atan2(from.x-point.x,from.z-point.z)
    this.shove.set(-sin(yaw),0,-cos(yaw))
    this.target=null
    this.combo=this.lastHit=this.buffer=this.riposte=0
    this.protectedFor=1.54;this.hurtDelay=3.31
    this.hurt=.29+.7*strength
    this.inFight=2.92
    this.hp=max(0,this.hp-Math.round(2+29*strength))
    if(!this.hp)this.lossReason='交通事故'
    this.weight=max(.55,this.weight)
    const fall=strength>=.455||!this.hp
    this.set(fall?'down':'hit',fall?1.03:.31,angle(yaw-this.walker.yaw)<0?-1:1)
    this.byTraffic=true
    if(fall){this.protectedFor=2.64;this.life.peace()}
    this.say(fall?'碰撞倒地':'擦碰',.69)
  }
  private age(dt:number){
    this.hit=max(0,this.hit-dt*4.9)
    this.hurt=max(0,this.hurt-dt*2.76)
    this.inFight=max(0,this.inFight-dt)
    this.lastHit-=dt
    if(this.lastHit<=0)this.combo=0
    this.nextDodge-=dt;this.captionTime-=dt;this.protectedFor-=dt
    this.buffer=max(0,this.buffer-dt);this.riposte-=dt
    this.hurtDelay-=dt
    if(this.hurtDelay<=0&&this.hp>0&&this.hp<50&&!this.active)this.hp=min(50,this.hp+dt*8)
  }
  update(dt:number,t:number,h:FrameInput,yaw:number,eye:boolean,riding:boolean){
    const w=this.walker
    this.age(dt)
    this.canTakeHit=this.life.fightingAllowed=false
    if(riding||!w.canBoard||!w.grounded||w.swimming){
      if(this.active||this.weight>.001||this.target)this.reset(false)
      if(!riding)w.update(dt,t,h,yaw)
      return
    }
    if(this.hp<=0&&this.move!=='down'){
      this.shove.set(0,0,0)
      this.set('down',1.24)
    }
    this.checkTarget()
    if(this.duration>0&&this.timer>=this.duration){
      if(this.move==='down'&&!this.hp)this.timer=this.duration
      else if(this.move==='down'){this.set('rise',.69);this.hurtDelay=2}
      else this.set('ready')
    }
    const allowed=this.enabled&&this.life.mode!=='peace'
    if(!allowed){
      this.buffer=this.combo=this.lastHit=this.riposte=0
      this.target=null
      if(attack(this.move)||this.guard||this.move==='dodge')this.set('ready')
      if(this.move==='ready'&&this.hurtDelay<=0)this.inFight=0
    }else if(this.move!=='hit'&&this.move!=='down'&&this.move!=='rise'){
      // Only an edge can fill the single slot. Extra clicks during an
      // already buffered swing cannot prolong it or start a third one.
      if(h.tap('KeyU')){
        this.queued='dodge'
        this.buffer=.32
      }else if(h.tap('Mouse0')&&(!this.buffer||this.queued==='dodge')){
        this.queued='attack'
        this.buffer=max(.18,this.duration-this.timer+.08)
      }
      const kicking=attack(this.move)&&family(this.move)==='kick'
      if(this.buffer&&this.queued==='dodge'&&this.nextDodge<=0&&(!this.busy||attack(this.move)&&this.phase>(kicking?.84:.67))){
        const x=h.x,y=h.y||(!x?-1:0)
        this.axis.set(sin(yaw)*y-cos(yaw)*x,0,cos(yaw)*y+sin(yaw)*x).normalize()
        this.set('dodge',.394,x?-Math.sign(x):-1)
        this.facing=yaw;this.buffer=0;this.nextDodge=.66;this.inFight=2.4
        this.cue('dodge',w.pos,this.side)
      }else if(!this.busy||attack(this.move)&&this.phase>(kicking?.94:this.move==='heavy'?.91:.86)){
        if(this.buffer>0&&this.queued==='attack'){
          const running=h.run&&h.y>0&&w.motion.speed>3.52
          this.strike(this.moves.draw(running),yaw,eye)
        }else if(!this.busy){
          if(h.down('KeyI')){
            if(!this.guard){this.set('guard');this.guardTime=0}
            this.guardTime+=dt;this.inFight=2.2
            this.target=this.choose(yaw,3.48,1.31)
          }else if(this.guard)this.set('ready')
        }
      }
    }
    const input=this.busy?still:this.guard?
      {x:h.x*.46,y:h.y*.46,slow:false,run:false,tap:noKeys,down:noKeys}:h
    w.update(dt,t,input,yaw)
    if(!w.canBoard||!w.grounded||w.swimming)return
    this.canTakeHit=this.move!=='down'&&this.move!=='rise'
    // Other interactions use the same crowd eligibility while the player's
    // left click is assigned elsewhere. Only the melee controls use enabled.
    this.life.fightingAllowed=this.life.mode!=='peace'&&this.canTakeHit
    const before=this.phase
    const pause=min(dt,this.hitStop)
    this.timer+=dt-pause
    this.hitStop-=pause
    this.phase=this.duration>0?min(1,this.timer/this.duration):smooth(0,.155,this.timer)
    const k=this.move
    if(attack(k)){
      const spec=attacks[k],kind=family(k)
      const swish=max(.01,spec.contact-(k==='heavy'||kind==='kick'?.129:.096)/spec.duration)
      if(before<swish&&this.phase>=swish)this.cue(kind+'Swing',this.pos,clamp(spec.power/43,.4,1))
      if((kind==='kick'||k==='rush'||k==='hook')&&before<.78&&this.phase>=.78){
        this.cue('solePivot',this.pos,k==='hook'?.43:.81)
      }
      if(this.phase<spec.contact&&this.target){
        const dx=this.target.pos.x-w.pos.x,dz=this.target.pos.z-w.pos.z
        const a=atan2(dx,dz)
        if(abs(angle(a-this.facing))<.74)this.facing=turn(this.facing,a,21,dt)
      }
      this.face(this.facing,dt,27)
      // Spend the remaining approach over the remaining part of the clip.
      // Running momentum and a moving partner can change the gap mid-step.
      const start=smooth(.02,spec.contact,before),delta=smooth(.02,spec.contact,this.phase)-start
      let d=spec.travel*delta
      if(!this.target)d*=k==='rush'?.89:.53
      else if(delta>0){
        const gap=hypot(this.target.pos.x-w.pos.x,this.target.pos.z-w.pos.z)-spec.spacing
        d=min(d,max(0,gap)*delta/(1-start))
      }
      if(d>.00001)this.offset(d*sin(this.facing),d*cos(this.facing))
      if(before<spec.contact&&this.phase>=spec.contact)this.contact(k)
    }else if(k==='guard'){
      const u=this.target?.pos
      this.face(u?atan2(u.x-w.pos.x,u.z-w.pos.z):yaw,dt,25)
    }else if(k==='dodge'){
      const d=1.52*span(before,this.phase,.01,.938)
      this.offset(d*this.axis.x,d*this.axis.z)
      this.face(this.facing,dt)
    }else if(k==='hit'||k==='down'){
      const d=(k==='down'?.383:.174)*span(before,this.phase,0,k==='down'?.19:.62)
      this.offset(d*this.shove.x,d*this.shove.z)
    }
    this.weightAim=this.busy||this.guard?1:allowed&&this.active&&!h.run?.81:0
    this.weight=damp(this.weight,this.weightAim,this.busy?39:15,dt)
    if((!this.active||!allowed)&&this.weight<.008){this.target=null;this.weight=0}
    if(this.busy){w.prompt=w.promptKey='';w.motion.stride=0}
  }
  // A counter may have landed during this very same crowd update.
  pose(){
    const w=this.walker
    this.checkTarget()
    if((this.weight>.001||this.busy)&&w.grounded&&w.canBoard&&!w.swimming){
      w.motion.fight={move:this.move,phase:this.phase,side:this.side,weight:this.weight}
      w.motion.wave=0
    }
  }
}
