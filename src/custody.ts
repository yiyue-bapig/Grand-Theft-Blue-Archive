import {Euler,Quaternion} from 'three'
import type {Game} from './game'
import type {Pedestrian} from './streetlife'
import {atan2,clamp,hypot,max,smooth,turn,vec} from './math'

// Keep the nearest officer in the result shot. The same actor resumes
// the normal trip to the patrol car when the transition starts.
const busy=new WeakSet<Pedestrian>()
export const escorting=(q:Pedestrian)=>busy.has(q)
export class Custody{
  private actor?:Pedestrian
  private elapsed=0
  private gap=0
  private point=vec()
  private palm=new Quaternion()
  private angle=new Euler()
  begin(q?:Pedestrian){
    this.end()
    if(!q?.company||q.doorAction||q.motionLocked)return
    this.actor=q
    busy.add(q)
    q.company.goal.copy(q.pos)
  }
  end(){
    const q=this.actor
    if(q){
      if(q.company)q.company.turn=undefined
      busy.delete(q)
    }
    this.actor=undefined
    this.elapsed=this.gap=0
  }
  get hands(){return smooth(0,.48,this.elapsed)}
  get guide(){return this.actor?smooth(.53,1.19,this.elapsed)*(1-smooth(.86,1.34,this.gap)):0}
  update(g:Game,dt:number){
    const q=this.actor,w=g.walker
    if(q&&(!q.company||q.doorAction||q.motionLocked))this.end()
    if(g.transferring||g.active||!w.grounded){
      this.actor?.company?.focus.copy(w.pos)
      return
    }
    this.elapsed+=dt
    if(!this.actor)return
    const r=this.actor.company!,p=this.actor.pos
    const x=p.x-w.pos.x,z=p.z-w.pos.z,d=this.gap=hypot(x,z)
    if(d>10||Math.abs(p.y-w.pos.y)>.82){this.end();return}
    const f=.74/max(.05,d)
    r.focus.copy(w.pos)
    r.goal.set(w.pos.x+x*f,w.pos.y,w.pos.z+z*f)
    r.speed=clamp((d-.64)*3.2,1.2,4.5)
    r.turn=atan2(-x,-z)
    w.yaw=w.motion.yaw=turn(w.yaw,atan2(x,z),6.7,dt)
  }
  pose(g:Game){
    const q=this.actor,w=this.guide
    if(!q||!q.company||w<=0||!q.figure.mesh.visible)return
    const m=q.figure.mesh
    for(let side=-1;side<=1;side+=2){
      g.actor.bones[side<0?25:54].getWorldPosition(this.point)
      m.worldToLocal(this.point)
      const weight=w*(1-smooth(.52,.77,this.point.z))
      this.palm.setFromEuler(this.angle.set(-1.66,side*.68,side*.17,'ZXY'))
      q.figure.reach(side,this.point,this.palm,weight,.59)
    }
  }
}
