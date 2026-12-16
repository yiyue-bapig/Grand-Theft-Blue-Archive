import type {Vector3} from 'three'
import {PI,TAU,clamp,cos,hypot,max,min,sin,turn,vec} from './math'
import {WATER} from './render'
import {grade,ground,type Round,type Sport} from './sports-stage'
import {gap,heading,localPoint} from './sports-ball'

export const lake=vec(-126,WATER,152)
export const dock=vec(-126,0,127.1)
type Vessel={p:Vector3;v:Vector3}
// Equal masses with a rubber collar. Score the closing speed before any
// positional correction, never a scrape or a pair already moving apart.
export function bump(a:Vessel,b:Vessel){
  const d=gap(a.p,b.p)
  if(d>=2.255)return 0
  const nx=d>.0001?(b.p.x-a.p.x)/d:1,nz=d>.0001?(b.p.z-a.p.z)/d:0
  const depth=(2.256-d)*.5
  a.p.x-=nx*depth;a.p.z-=nz*depth
  b.p.x+=nx*depth;b.p.z+=nz*depth
  const closing=(a.v.x-b.v.x)*nx+(a.v.z-b.v.z)*nz
  if(closing<=0)return 0
  const impulse=.914*closing
  a.v.x-=nx*impulse;a.v.z-=nz*impulse
  b.v.x+=nx*impulse;b.v.z+=nz*impulse
  return closing
}
function boats(r:Round){
  const {h}=r
  r.mesh('lake',lake)
  const boats=Array.from({length:4},(_,i)=>{
    const a=i*TAU/4,pos=ground(lake,sin(a)*7.27,cos(a)*7.27)
    if(i)r.player(i-1,pos,true)
    const mesh=r.mesh(i?'rival':'bumper',pos)
    const helm=mesh.getObjectByName('校园体育·helm')
    return {p:pos,v:vec(),mesh,helm,yaw:a+PI,lock:0,boost:0,energy:i?1.61+i:0,turn:0,seat:vec(),target:vec(),cool:0}
  })
  const me=boats[0],flag=r.mesh('pointer',me.p),zone=r.mesh('gold',me.p,1.46)
  let score=0,hits=0,combo=0,streak=0,hitMax=0
  r.view(PI,.394,7.55)
  function moveRivals(){
    for(let i=0;i<boats.length;i++){
      const b=boats[i],t=r.clock*3.28+i,speed=hypot(b.v.x,b.v.z),bob=.04*sin(t)
      b.mesh.rotation.set(.023*cos(t)+speed*.003,b.yaw,-.061*b.turn,'YXZ')
      if(b.helm)b.helm.rotation.z=-.95*b.turn
      b.mesh.position.copy(b.p);b.mesh.position.y+=bob
      localPoint(b.seat,b.mesh.position,b.yaw,0,i?.463:.236,-.086)
      if(i)r.pin(i-1,b.seat,b.yaw,true,undefined,speed,b.helm)
    }
  }
  moveRivals()
  r.after=dt=>{
    r.place(me.seat,me.yaw,'boat',me.v.length())
    r.w.motion.steering=me.turn;r.w.motion.tilt=-.061*me.turn
    h.g.lens.yaw=turn(h.g.lens.yaw,me.yaw,5.95,dt)
  }
  return (dt:number)=>{
    h.block()
    if(r.left<=0)return r.end(grade(score,35,95,175),'有效碰船 '+hits+' 次 · 最长 '+hitMax+' 连 · '+score+' 分',score)
    const gold=boats[1+Math.floor(r.clock/7)%3]
    combo=max(0,combo-dt)
    const thrust=Number(h.down('KeyW'))-Number(h.down('KeyS'))
    const steer=Number(h.down('KeyA'))-Number(h.down('KeyD'))
    for(let i=0;i<boats.length;i++){
      const b=boats[i]
      b.energy=max(0,b.energy-dt);b.cool=max(0,b.cool-dt);b.lock=max(0,b.lock-dt)
      let power=thrust,rate=steer,boost=h.hit('KeyX')
      if(i){
        const aim=i===1||sin(r.clock*.52+i)>.35?me:boats[1+i%3]
        b.target.copy(aim.p).addScaledVector(aim.v,.19)
        const a=heading(b.p,b.target),error=Math.atan2(sin(a-b.yaw),cos(a-b.yaw))
        rate=clamp(error*1.64,-1,1)
        power=.24+.55*max(0,cos(error))
        boost=Math.abs(error)<.316&&gap(b.p,b.target)>4.1
      }
      b.turn+=(rate-b.turn)*dt*8
      b.yaw+=b.turn*dt*(i?1.86:2.56)
      const sx=sin(b.yaw),sz=cos(b.yaw)
      if(boost&&!b.energy&&!b.lock){
        b.energy=i?5+2*r.random():2.54;b.boost=.406
        if(!i)h.cue('splash',b.p,.469)
      }
      b.boost=max(0,b.boost-dt)
      if(!b.lock){
        const a=(b.boost>0?32:power*(i?5.6:8.2))*dt
        b.v.x+=sx*a;b.v.z+=sz*a
      }
      const speed=b.v.length()
      b.v.multiplyScalar(Math.exp(-dt*(.51+.083*speed))).clampLength(0,12.2)
      b.p.addScaledVector(b.v,dt)
      const d=gap(b.p,lake)
      if(d>11){
        const nx=(b.p.x-lake.x)/d,nz=(b.p.z-lake.z)/d
        b.p.x=lake.x+11*nx;b.p.z=lake.z+11*nz
        const vn=nx*b.v.x+nz*b.v.z
        if(vn>0){
          b.v.x-=nx*1.66*vn;b.v.z-=nz*1.66*vn
          b.lock=.169
          if(!i&&vn>2.1)h.cue('splash',b.p,.45)
        }
      }
    }
    for(let i=0;i<boats.length;i++)for(let j=i+1;j<boats.length;j++){
      const a=boats[i],b=boats[j]
      const driving=i===0&&(a.v.x*(b.p.x-a.p.x)+a.v.z*(b.p.z-a.p.z))>3.3
      const closing=bump(a,b)
      if(closing<=1.64)continue
      a.lock=b.lock=.154
      if(i||b.cool>0)continue
      b.cool=.87
      h.cue('splash',b.p,min(1,.24+closing*.06))
      if(!driving)continue
      hits++;streak=combo>0?streak+1:1;hitMax=max(hitMax,streak);combo=3.91
      const add=Math.round(clamp(closing*1.85,6,32))*(b===gold?2:1)+min(4,streak-1)*3
      score+=add
      h.say((b===gold?'金标翻倍！':'碰船！')+' +'+add+(streak>1?' · '+streak+' 连':''),940)
    }
    moveRivals()
    flag.position.copy(gold.p);flag.position.y+=2.41+.15*sin(r.clock*3)
    zone.position.copy(gold.p);zone.position.y+=.09
    h.target(gold.p,'金标双倍')
    const detail=r.key('W')+' 前进 · '+r.key('S')+' 倒船 · '+r.key('A')+'/'+r.key('D')+' 转向 · '+r.x+(me.energy?' 冷却 '+me.energy.toFixed(1):' 冲刺')
    r.status(detail,1-me.energy/2.54,'水上碰碰船 · '+score+' 分')
  }
}
export const boatGame:Sport={
  id:'boats',name:'水上碰碰船',time:50,start:[lake.x,lake.y-1,lake.z+7.27],play:boats,
  rules:'驾驶蓝船主动碰红船，圈内反弹。金标每七秒换船，碰中得双倍。连续碰船有加分，175 分获三星。'
}
