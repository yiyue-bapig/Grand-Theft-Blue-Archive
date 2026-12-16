import type {Campus} from './campus-api'
import type {Car} from './motors-chassis'
import {clamp,PI,type Pt} from './math'
import {recoveryHP,type FoodKind} from './kitchen-recipes'
import {openTask} from './task-rules'
import {home} from './districts'
import {Custody} from './custody'
import type {Pedestrian} from './streetlife'
import './care.css'

type Ending='caught'|'down'
type Result={kind:Ending;age:number;duration:number;eye:boolean;moved:boolean;held:boolean;peak:number}

// One decision after all collision, job and pursuit events of the current
// simulation step. The presentation clock runs in seconds of real play.
export class RecoverySequence{
  private event?:Result
  private arrest=0
  private escort?:Pedestrian
  private custody=new Custody()
  private view?:HTMLElement
  private drop=0
  private hpBefore=100
  private heldCar?:Car
  private flight=false
  private landing=false
  get active(){return !!this.event}
  get surrender(){
    const e=this.event,g=this.h.g
    return e?.kind==='caught'&&!e.moved&&!g.active&&!g.transferring&&g.walker.grounded?
      this.custody.hands:0
  }
  get guided(){return this.surrender?this.custody.guide:0}
  pose(){if(this.guided)this.custody.pose(this.h.g)}
  get gain(){return !this.event?1:this.event.moved?.74:.34}
  constructor(private h:Campus,private interrupt:()=>void){
    const g=h.g
    h.on('heat:caught',(_:number,peak:number,isolated?:boolean,escort?:Pedestrian)=>{
      if(!isolated&&!g.jobs.run&&!this.active){
        this.arrest=clamp(peak|0,1,5)
        this.escort=escort
      }
    })
    h.on('care:food',(kind:FoodKind)=>g.combat.heal(recoveryHP[kind]))
    h.on('ride:impact',(speed:number)=>{
      if(!this.active&&!g.jobs.run&&(!h.task||openTask(h.task.id)))
        g.combat.accident(Math.min(35,(speed-6)*2),'骑行事故')
    })
    h.on('care:injury',(amount:number,label:string)=>{
      if(!this.active)g.combat.accident(amount,label)
    })
    h.on('care:service',(id:string)=>{
      if(this.active||g.combat.hp<=0)return false
      if(id==='station')return h.call('care:record')
      if(id==='impound')return h.call('care:reclaim')
      if(id!=='clinic'&&id!=='rest')return false
      const n=g.combat.heal(100)
      h.say(n?(id==='rest'?'休息完毕':'治疗完成')+'　生命 +'+n:'生命值已满')
      if(n)h.cue('play:flip')
      return true
    })
  }
  before(){
    const g=this.h.g,w=g.walker
    if(this.active){g.input.clear();return}
    this.hpBefore=g.combat.hp
    this.heldCar=g.fleet.active??undefined
    this.flight=!!this.h.call('action:fly')
    this.landing=!this.flight&&!g.active&&!g.transferring&&!w.grounded&&!w.swimming&&!w.fallen
    this.drop=this.landing?-w.vel.y:0
  }
  impacts(car:Car|null){
    const h=this.h,g=h.g,w=g.walker
    if(this.active||g.jobs.run||h.task&&!openTask(h.task.id))return
    if(this.landing&&w.grounded&&!w.swimming&&this.drop>13.5)
      g.combat.accident((this.drop-13)*5.6,'高处坠落')
    if(this.heldCar?.wear.wrecked)g.combat.accident(100,'座驾损毁')
    else if(car&&car.impact>12)g.combat.accident(Math.min(36,(car.impact-12)*2.2),'交通事故')
  }
  after(){
    if(this.active)return
    const h=this.h,g=h.g,c=g.combat,w=g.walker
    const peak=this.arrest,escort=this.escort
    this.escort=undefined
    this.arrest=0
    if(!peak&&c.hp>0)return
    const kind:Ending=c.hp<=0?'down':'caught'
    const wet=w.swimming||g.active?.kind==='boat'
    const reason=wet?'水上救援':c.lossReason||(this.flight?'飞行事故':g.active?'交通事故':'失去行动能力')
    const task=h.task?.title??g.jobs.run?.course.name
    const eye=g.lens.firstPerson
    const incidentCar=g.fleet.active??g.fleet.custodyExit?.car
    this.event={kind,age:0,duration:kind==='down'?4.4:3.45,eye,moved:false,held:false,peak}
    if(g.input.panel!=='play')h.resume()
    g.input.clear();g.equipment.dial.finish(true);g.nitro.stop()
    if(h.task)h.finish(0,0,kind==='caught'?'被捕，委托中止':'倒下，委托中止')
    if(kind==='down'){
      h.call('heat:abort')
      h.call('care:down',reason)
    }else{
      c.restrain()
      g.equipment.clear()
      this.custody.begin(escort)
    }
    if(g.active?.kind==='cycle'&&kind==='down')g.rides.leave(w)
    if(wet)g.studio.splash(w.pos.x,w.pos.z,1)
    g.lens.firstPerson=false
    g.actionTime.clear()
    if(kind==='caught'&&incidentCar&&(incidentCar===g.fleet.active||incidentCar===g.fleet.custodyExit?.car)){
      this.event.held=!!h.call('care:impound',incidentCar)
      if(incidentCar===g.fleet.active&&g.fleet.exitForCustody(w))this.event.duration=4.86
    }
    const expected=kind==='caught'?peak:reason==='座驾损毁'||reason==='飞行事故'?3:this.hpBefore<=25?1:2
    const fee=g.opt.penalties&&!h.unlimited?Math.min(h.tickets,expected):0
    const paid=fee&&h.pay(fee)?fee:0
    h.call('care:paid',kind,paid,this.event.held)
    const place=kind==='caught'?'玄龙门执勤所':'梅花园医务室'
    const panel=this.view??=document.createElement('section')
    panel.className='care-result '+kind
    panel.setAttribute('role','status')
    panel.innerHTML='<div class="care-strip"><small></small><strong></strong><p></p><div></div></div><aside></aside>'
    const set=(selector:string,text:string)=>{panel.querySelector(selector)!.textContent=text}
    set('small',kind==='down'?reason:peak+' 星追逐结束')
    set('strong',kind==='down'?'倒下了':'被捕')
    set('p',place+'　·　'+(kind==='down'?'医疗费':'罚款')+'  '+(paid?'−':'')+paid+' 校园券')
    set('.care-strip div',[task?task+' · 本次未完成':'',this.event.held?'座驾已送往南埠车辆保管场':''].filter(Boolean).join('　'))
    set('aside',g.input.label('Space')+'　跳过')
    panel.hidden=false
    document.body.append(panel)
    document.body.classList.add('care-lock')
  }
  key(code:string){
    const e=this.event
    if(!e||e.moved||e.age<.2)return
    if(code==='Space'||code==='Enter'||code==='Escape')e.age=Math.max(e.age,e.duration-.82)
  }
  clock(dt:number){
    const e=this.event!
    const h=this.h,g=h.g
    e.age+=dt
    const left=e.duration-e.age
    const style=this.view!.style
    style.setProperty('--care-veil',String(clamp((.97-left)/.38,0,1)*clamp(left/.38,0,1)))
    const intro=e.kind==='down'?.33:e.duration-2.6
    style.setProperty('--care-copy',String(clamp((e.age-intro)/.34,0,1)*clamp((left-.68)/.32,0,1)))
    if(!e.moved){
      if(e.kind==='caught')this.custody.update(g,dt)
      g.lens.outcome=clamp(e.age/1.65,0,1)
      g.lens.pitch+=(.39-g.lens.pitch)*(1-Math.exp(-dt*1.55))
      g.lens.yaw+=dt*.085
      if(left<=.59){
        e.moved=true
        this.custody.end()
        g.lens.outcome=0
        this.interrupt()
        const dest=e.kind==='down'?'clinic':'station'
        let ok=dest==='clinic'&&h.call('venue:go',dest,3.25,2.6,-PI/2)
        if(!ok)ok=h.call('venue:go',dest)
        if(!ok)g.teleport(...(h.call<Pt|undefined>('venue:door',dest)??home),PI)
        g.combat.revive()
        g.lens.firstPerson=e.eye
        g.input.clear()
        // Both the full sequence and the skip path reach this covered frame.
        // Release vehicles before checking the original footprints of props.
        g.fx.clear()
        g.damageFX.clear()
        g.fleet.refreshStreets()
        h.call('care:clearAircraft')
        g.rides.restorePublic(g.walker.pos)
        g.props.restorePublic(g.walker.pos)
        h.call('world:repair')
        h.call('care:arrived')
      }
    }
    if(left<=0){
      this.event=undefined
      this.view!.hidden=true
      document.body.classList.remove('care-lock')
      g.input.clear()
      if(e.kind==='caught')h.say(e.held?'座驾已送往南埠车辆保管场':g.input.label('KeyJ')+'　重新挑战 '+e.peak+' 星追逐',2800)
    }
    return e.moved?1:e.kind==='caught'?g.transferring?.94:.76:.39
  }
}
