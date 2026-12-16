import type {Campus} from './campus-api'
import type {Car} from './motors-chassis'
import {abs,angle,clamp,max,min,vec} from './math'
import type {VehicleId} from './automobile-models'

export const ability:Partial<Record<VehicleId,string>>={
  supercar:'切换尾翼下压力',rally:'切换砂石与公路模式',monster:'液压弹跳',
  kart:'释放出弯加速',dozer:'升降前铲',dirtbike:'越坡起跳',tow:'挂钩或松钩',truck:'开关后栏'
}
type Loose={held:boolean;car?:unknown;removed:boolean;pos:{x:number;y:number;z:number};form:{w:number;d:number;h:number}}

export class SpecialDrive{
  private contact=vec()
  private swipe=0
  private charge=0
  private burst=0
  private yaw=0
  private last?:Car
  constructor(private h:Campus){}
  reset(){
    this.last=undefined
    this.swipe=this.charge=this.burst=0
  }
  press(car:Car,retune:()=>void){
    const {h}=this,d=car.rig.root.userData
    switch(d.model){
      case 'supercar':
        d.aero=!d.aero
        retune()
        h.say(d.aero?'弯道模式 · 尾翼展开，抓地和制动增强':'直线模式 · 尾翼自动升降，恢复极速')
        break
      case 'rally':
        d.gravel=!d.gravel
        retune()
        h.say(d.gravel?'砂石模式 · 悬挂放软，越野动力增强':'公路模式 · 恢复铺装路面调校')
        break
      case 'monster':
        if(d.readyAt>h.time){h.say('液压系统蓄压中');return}
        if(!car.jump(1.52)){h.say('请在上方开阔的平地起跳');return}
        d.readyAt=h.time+3.35
        h.cue('jump',car.pos,.74)
        return
      case 'dozer':
        if(car.wear.lost&4){h.say('前铲已脱落，请先维修');return}
        d.bladeRaised=!d.bladeRaised
        this.swipe=0
        h.say(d.bladeRaised?'抬铲行驶 · 松油门可原地转向':'低铲推物 · 向前开动清理路障')
        break
      case 'kart':
        if(!car.grounded||this.charge<.35||car.speed<2.4||car.brake){h.say('持续转弯蓄力，回正后按键加速');return}
        this.burst=.25+.68*this.charge
        this.charge=0
        h.cue('jump',car.pos,.42)
        return
    }
    h.cue('doorLatch',car.pos,.45)
  }
  step(car:Car,dt:number,key:string){
    const {h}=this,d=car.rig.root.userData,b=car.body,v=car.speed
    if(car!==this.last){this.reset();this.last=car;this.yaw=car.yaw}
    if(d.model==='monster'&&d.readyAt>h.time){
      h.status('液压蓄能',key+' 弹跳',1-(d.readyAt-h.time)/3.35,26)
    }else if(d.model==='dozer'){
      if(!car.grounded)return
      if(d.bladeRaised){
        if(abs(v)<.22&&abs(car.steer)>.1&&!h.g.input.y&&!car.brake){
          const p=car.pos,a=car.yaw+dt*car.steer*1.217
          if(car.clear(p.x,p.y,p.z,a,.012)){car.yaw=a;car.sync()}
        }
      }else if(!(car.wear.lost&4)&&v>.42){
        this.swipe-=dt*v
        if(this.swipe<=0){this.swipe=.46;this.push(car)}
      }
    }else if(d.model==='kart'){
      if(this.burst>0){
        if(!car.grounded||v<1.5||car.brake)this.burst=0
        else{
          const gain=clamp(car.spec.top+3.7-v,0,dt*11.9)
          car.vel.x+=b.s*gain;car.vel.z+=b.c*gain
          car.speed+=gain
          this.burst=max(0,this.burst-dt)
        }
      }else{
        const build=car.grounded&&v>4&&abs(car.steer)>.46&&abs(angle(car.yaw-this.yaw))>.24*dt
        this.charge=clamp(this.charge+dt*(build?.81*abs(car.steer):v>2?-.067:-.56),0,1)
      }
      this.yaw=car.yaw
      if(this.charge||this.burst)h.status(this.burst?'出弯冲刺':'过弯蓄力',this.burst?'保持前进':this.charge>=.35?key+' 加速':'持续过弯充能',this.burst||this.charge,27)
    }
  }
  private push(car:Car){
    const {h}=this,b=car.body,{s,c}=b,v=car.speed,p=car.pos
    const end=this.contact.set(p.x+s*b.hd,p.y+.38,p.z+c*b.hd)
    if(v>2.25)h.call('world:break',end,b.hw+.069,min(1,.38+v*.061),true)
    const objects=h.call<Loose[]|undefined>('object:list')
    if(!objects)return
    for(const o of objects){
      if(o.car||o.removed||o.held||abs(o.pos.y-end.y)>.42+.5*o.form.h)continue
      const x=o.pos.x-end.x,z=o.pos.z-end.z
      const side=x*c-z*s,ahead=x*s+z*c,r=min(.812,max(o.form.w,o.form.d)*.5)
      if(abs(side)>b.hw+r||ahead<-.27-r||ahead>r+.246)continue
      const speed=v+1.44
      h.call('object:kick',o,[s*speed+c*side*.45,.64+v*.096,c*speed-s*side*.45])
    }
  }
}
