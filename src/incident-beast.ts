import {Group,type Vector3} from 'three'
import type {Campus} from './campus-api'
import type {SetPieces} from './incident-art'
import {flat,ground,type Plan} from './incident-routes'
import {lanePoint} from './motors-roads'
import {abs,atan2,clamp,cos,damp,hypot,max,min,sin,TAU,turn} from './math'

// The opposing diagonal feet share a contact phase. In stance their local
// position moves back by the actual distance travelled. In swing the toe
// follows an arc. The two bars of each knee are solved from the paw upward.
export class Lion{
  readonly root=new Group()
  readonly pos=this.root.position
  private sample=lanePoint()
  private body
  private head
  private lamp
  private eye
  private legs
  private tail
  private m=0
  private travel=0
  private stretch=0
  private next=13
  private speed=0
  private phase=Math.random()*TAU
  rest=0
  signals=0
  constructor(private h:Campus,private route:Plan,kit:SetPieces){
    kit.root.add(this.root)
    this.root.name='赤金机巧狮'
    this.body=kit.part('hull',this.root)
    this.head=kit.part('mane',this.body)
    this.head.position.set(0,-.016,.741)
    this.lamp=kit.part('amber',this.body)
    this.eye=kit.part('green',this.body)
    this.eye.position.set(0,.796,0)
    this.lamp.position.copy(this.eye.position)
    this.legs=[-1,1].flatMap(side=>[-1,1].map(front=>{
      const thigh=kit.part('limb',this.body),knee=kit.part('limb',thigh),toe=kit.part('paw',knee)
      thigh.position.set(side*.443,-.073,.534*front)
      knee.position.y=toe.position.y=-.48
      return {thigh,knee,toe,front,phase:side===front?0:.5}
    }))
    const a=kit.part('tail',this.body),b=kit.part('tail',a),c=kit.part('tail',b)
    a.position.set(0,.13,-.692)
    b.position.set(0,.05,-.3);c.position.copy(b.position)
    this.tail=[a,b,c]
    const p=route.track!.at(route.origin+4,1,0,this.sample)
    this.m=4
    this.pos.set(p.x,ground(h.g.city,p.x,p.z),p.z)
    this.root.rotation.y=p.yaw
    this.step(0,0)
  }
  get ready(){return this.rest>.12}
  signal(p:Vector3){
    if(!this.ready||flat(p,this.pos)>5.25||abs(p.y-this.pos.y)>1.67)return false
    this.signals++
    this.rest=0
    this.h.call('friend:react',this.pos,'cheer',11)
    return true
  }
  step(dt:number,t:number){
    const {h,route:r}=this,city=h.g.city
    this.rest=max(0,this.rest-dt)
    const beat=this.phase+t
    const pace=5.4+1.55*sin(beat*1.36)+.95*sin(beat*2.62)
    this.speed=damp(this.speed,this.rest>0?0:pace,7.8,dt)
    const step=this.speed*dt
    this.stretch=damp(this.stretch,min(1,this.speed/3),9,dt)
    this.travel+=step
    this.m+=step
    const path=r.track!,p=path.at(r.origin+this.m,1,.58*sin(this.m*.27+this.phase),this.sample)
    const y=ground(city,p.x,p.z)
    this.pos.set(p.x,y,p.z)
    this.root.rotation.y=turn(this.root.rotation.y,p.yaw+.139*cos(this.m*.27+this.phase),12,dt)
    if(this.travel>this.next){
      this.rest=3.4+Math.random()*.85
      this.next=this.travel+12+Math.random()*7
      h.call('world:alert',this.pos,.28)
      h.call('action:sfx','event',this.pos,.37)
    }
    this.eye.visible=this.ready
    this.lamp.visible=!this.ready
    this.lamp.scale.setScalar(.78+.17*cos(9*t))
    this.eye.scale.setScalar(1+.14*cos(14*t))
    const cycle=this.travel/1.51,walk=this.stretch
    const hip=.924+.026*sin(cycle*TAU*2)*walk+.019*sin(t*4)
    this.body.position.y=hip
    this.body.rotation.y=.031*sin(cycle*TAU)*walk
    this.head.rotation.x=.087*sin(cycle*TAU*2+.3)*walk+.073*sin(beat*3)
    const dx=h.pos.x-p.x,dz=h.pos.z-p.z
    this.head.rotation.y=this.ready?clamp(Math.sin(atan2(dx,dz)-this.root.rotation.y),-.58,.58):.07*sin(beat*5)
    for(const leg of this.legs){
      const phase=(cycle+leg.phase)%1
      const z=phase<.5?.3775-phase*1.51:-.3775+(phase-.5)*1.51
      const lift=phase>.5?.26*sin((phase-.5)*TAU):0
      const dy=hip-.073-.113-lift*walk,dz2=z*walk+.047*leg.front
      const bend=leg.front*Math.acos(clamp(hypot(dy,dz2)/.96,0,1))
      const pitch=atan2(-dz2,dy)
      leg.thigh.rotation.x=pitch+bend
      leg.knee.rotation.x=-2*bend
      leg.toe.rotation.x=bend-pitch
    }
    for(let i=0;i<this.tail.length;i++){
      this.tail[i].rotation.set(.192+.212*cos(beat*4-i*.72),.41*sin(beat*3-i*.46),0)
    }
  }
}
