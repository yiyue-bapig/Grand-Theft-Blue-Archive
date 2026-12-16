import type {Vector3} from 'three'
import type {Campus,Module} from './campus-api'
import {Tumble,type FallReason} from './kisaki-fall'
import {abs,clamp,cos,hypot,max,min,sat,sin,vec} from './math'

type Rules={gravity?:number,elastic?:boolean}
export default function(h:Campus):Module{
  const g=h.g,w=g.walker
  let current:Tumble|undefined
  let pause=0,count=0,stairTime=0
  function ready(){
    return h.free&&h.playable&&!g.transferring&&!g.actor.activity&&!g.combat?.busy&&
      !g.combat?.active&&!h.call('action:fly')&&!h.call('object:held')&&!h.call('wardrobe:fitting')
  }
  function start(kind:FallReason,power:number,velocity?:Vector3){
    if(!ready()||g.active||!w.canFall||!Number.isFinite(power))return false
    const vel=velocity?.clone()??w.vel.clone()
    if(!Number.isFinite(vel.lengthSq()))return false
    const force=clamp(power,.18,1)
    const hit=g.city.space.ground(w.pos.x,w.pos.z,w.pos.y+.22)
    const slope=hit.body
    if(slope?.tread&&w.pos.y-hit.height<.42){
      if(kind==='height'||kind==='wet')kind='stairs'
      const extra=max(0,2.76+force*2.08-(vel.x*slope.s+vel.z*slope.c))
      vel.x+=slope.s*extra;vel.z+=slope.c*extra
    }else if(hypot(vel.x,vel.z)<.61){
      const dir=w.yaw+(kind==='player'?[.12,3.05,.86,-.63][count++%4]:0)
      vel.x=(1.05+force)*sin(dir);vel.z=(1.05+force)*cos(dir)
    }
    if(kind==='eject'){
      vel.multiplyScalar(.78)
      vel.y=2.29
    }else if(w.grounded)vel.y=kind==='height'||kind==='stairs'?.26:.46+1.35*force
    const body=new Tumble(g.city.space,w.pos,w.yaw,vel,force,kind,g.actor)
    if(!w.fall(body))return false
    current=body
    pause=3.2
    stairTime=0
    if(kind==='collision'||kind==='eject'||kind==='npc')h.call('world:alert',w.pos,force*.56)
    return true
  }
  h.on('action:flop',(force=.6,v?:Vector3,reason:'player'|'npc'|'collision'='player')=>
    start(reason,force,v))
  h.on('action:fallen',()=>w.fallen)
  w.onSpill=(kind,x,z,speed)=>{
    if(!w.freestyle&&kind!=='cycle'||kind==='bump'&&speed<5.26||kind==='wet'&&speed<5.25)return false
    const length=hypot(x,z),k=length>0?min(9,speed*(kind==='bump'?.41:.77))/length:0
    return start(kind,sat(speed/10),vec(x*k,0,z*k))
  }
  function tick(dt:number){
    pause=max(0,pause-dt)
    if(h.hit('Digit3')){
      h.use('Digit3')
      if(!w.fallen&&ready()){
        if(g.fleet?.active){
          const out=g.fleet.eject(w)
          if(out)start('eject',sat(out.velocity.length()/17),out.velocity)
          else h.say('车速过低或车侧没有落脚点')
        }else if(!g.active)start('player',.72)
      }
    }
    if(!w.fallen)return
    const a=w.motion.ragdoll
    if(a){
      const rules=h.call<Rules>('action:flags')
      const gravity=rules?.gravity??w.boost.gravity
      a.gravity=Number.isFinite(gravity)?clamp(gravity,.3,1.6):1
      a.elastic=!!rules?.elastic
      if(h.hit('KeyZ'))a.recoverSoon()
    }
    h.block()
  }
  function contact(dt:number){
    if(pause>0||g.active||!w.grounded||!w.freestyle){
      stairTime=0
      return
    }
    const {x,z}=w.vel,speed=hypot(x,z)
    if(speed<4.83||!w.canFall||!ready()){stairTime=0;return}
    const p=w.pos,space=g.city.space
    const stairs=space.ground(p.x,p.z,p.y+.08).body
    if(stairs?.tread&&x*stairs.s+z*stairs.c>4.6&&w.wet>.67){
      stairTime+=dt
      if(stairTime>.46&&h.down('ShiftLeft')&&start('stairs',.68))return
    }else stairTime=0
    if(g.life?.mode==='peace')return
    for(const other of g.life?.visiblePeople??[]){
      if(!other.readyForWalk||other.seatedHere||other.guest||other.company||other.engaged||
        other.racing||other.down||other.gesture||other.leaving||other.awayFromSeat||
        other.mobile===false||abs(other.pos.y-p.y)>.48)continue
      const dx=other.pos.x-p.x,dz=other.pos.z-p.z,d=hypot(dx,dz)
      if(d>.51||d<.02||(dx*x+dz*z)<d*speed*.71)continue
      if(space.obstacle(p.x+dx*.5,p.y+.32,p.z+dz*.5,.08,.77))continue
      const side=x*dz-z*dx>0?1:-1,k=sat(.51+(speed-4.83)*.085)
      const recoil=vec(x*.24-z*.38*side,0,z*.24+x*.38*side)
      if(!h.call<boolean>('people:fall',other,vec(x*.56,0,z*.56),k))continue
      start('npc',k,recoil)
      break
    }
  }
  function after(dt:number){
    if(w.fallen){
      if(h.call('action:enabled')===undefined&&current&&current.time>.26&&current.getUp===0)
        h.status(current.onStairs?'顺阶翻滚':'失去平衡',g.input.label('KeyZ')+' 提早起身',undefined,26)
      return
    }
    if(current){
      const a=current
      current=undefined
      if(a.getUp>=1&&(a.reason==='eject'||a.reason==='stairs')&&a.rotation>1.25)
        h.call('action:score','roll',min(195,65+Math.round(a.distance*12)),a.reason==='eject'?'跳车落地':'顺阶翻滚',w.pos,a.distance)
    }
    contact(dt)
  }
  function leave(){
    w.stopFall()
    current=undefined
    pause=count=stairTime=0
  }
  return {tick,after,leave,reset:leave}
}
