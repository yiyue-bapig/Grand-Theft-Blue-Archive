import type {Object3D,Vector3} from 'three'
import {clamp,cos,sin,smooth} from './math'
import {WATER} from './render'

// The original scene node stays in the water after its traffic body is
// retired. Advance on fixed simulation ticks, independently of the camera.
export class Immersion{
  private age=0
  private next=.31
  private readonly drift
  private readonly pitch
  private readonly bank
  private readonly roll
  private readonly depth
  private readonly duration
  private readonly y
  private readonly x
  private readonly z
  constructor(private root:Object3D,velocity:Vector3,height:number){
    const p=root.position
    this.x=p.x;this.z=p.z;this.y=p.y
    this.drift=velocity.clone().setY(0).multiplyScalar(.34).clampLength(0,3.6)
    this.pitch=root.rotation.x
    this.bank=root.rotation.z
    this.roll=this.bank<0?-.23:.23
    this.depth=Math.max(3.85,height+1.14)
    this.duration=5.1+height*1.04
  }
  update(dt:number,splash:(x:number,z:number,amount:number)=>void){
    const t=this.age+=dt,k=clamp(t/this.duration,0,1)
    const drag=1-Math.exp(-1.82*t),rock=Math.exp(-1.34*t)
    const p=this.root.position,a=smooth(.28,this.duration,t)
    p.x=this.x+this.drift.x*drag;p.z=this.z+this.drift.z*drag
    p.y=this.y+(WATER-this.y)*drag-.21*drag-.16*sin(5.5*t)*rock-this.depth*k*(.28+.72*k)
    this.root.rotation.x=this.pitch+.093*drag+.23*a+.067*sin(4.3*t)*rock
    this.root.rotation.z=this.bank+this.roll*a+.095*sin(3.7*t)*rock
    if(t>=this.next&&k<.77){
      this.next=t+.33+k*.44
      splash(p.x+.5*cos(t*4),p.z+.4*sin(t*3),.43*(1-k))
    }
    return t>=this.duration
  }
}
