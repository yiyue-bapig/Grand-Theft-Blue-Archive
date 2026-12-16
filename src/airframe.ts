import type {Object3D,Vector3} from 'three'
import {abs,cos,sin,vec} from './math'
import {Body,type Space} from './space'
import {VehicleWear,impactLoss,landingLoss} from './vehicle-wear'

const aircraftWearMultiplier=6

// The parked chassis is a physical obstacle. While airborne the flight
// controller resolves its own motion, so only scene contacts see the hull.
export class Airframe{
  readonly wear=new VehicleWear(1.76,3.42)
  readonly impactPoint=vec()
  readonly body:Body
  readonly parts:Body[]=[]
  readonly rig:{root:Object3D}
  readonly pos:Vector3
  readonly rideHeight=0
  impact=0
  pilot=false
  private readonly local=vec()
  private readonly shape:number[][]
  constructor(private space:Space,root:Object3D,public patrol=false){
    this.rig={root}
    this.pos=root.position
    this.wear.bay={y:patrol?.58:1.87,z:-.54,half:.58}
    this.shape=patrol?[[0,0,2.25,1.51,-.8,.91]]:
      [[0,.11,.875,1.66,0,2.24],[0,1.82,.51,.295,.6,1.68],
       [0,-2.78,.32,1.29,1.03,1.91],[0,-4.38,.32,.74,1.02,2.47],[0,0,.48,.58,1.94,2.61]]
    for(const [,,hw,hd] of this.shape){
      const b=new Body(0,0,hw,hd,0,1,0,'metal','vehicle')
      b.name=patrol?'玄鸢':'云舟 · 直升机'
      b.noClimb=true
      b.giveWay=(_x,_z,v)=>{this.collision(v);return false}
      this.parts.push(b);space.dynamic.push(b)
    }
    this.body=this.parts[0]
    this.sync(false)
  }
  sync(parked:boolean){
    const root=this.rig.root,q=root.quaternion
    const yaw=Math.atan2(2*(q.x*q.z+q.y*q.w),1-2*(q.x*q.x+q.y*q.y)),s=sin(yaw),c=cos(yaw)
    for(let i=0;i<this.parts.length;i++){
      const b=this.parts[i],[x,z,,,lo,hi]=this.shape[i]
      const p=this.local.set(x,(lo+hi)*.5,z).applyQuaternion(q).add(this.pos)
      b.x=p.x;b.z=p.z;b.bottom=p.y-(hi-lo)*.5;b.top=b.bottom+hi-lo
      b.yaw=yaw;b.c=c;b.s=s;b.ex=abs(c)*b.hw+abs(s)*b.hd;b.ez=abs(s)*b.hw+abs(c)*b.hd
      b.solid=parked;b.traceOnly=!parked
    }
  }
  detach(){
    for(const b of this.parts){
      b.active=false
      const i=this.space.dynamic.indexOf(b)
      if(i>=0)this.space.dynamic.splice(i,1)
    }
  }
  takeDamage(loss:number,at:Vector3){
    this.impact=loss*aircraftWearMultiplier;this.impactPoint.copy(at)
    this.wear.damage(this.impact)
  }
  collision(speed:number,landing=false){
    const loss=landing?landingLoss(speed):impactLoss(speed,0)
    if(loss<=.001||this.wear.disabled)return
    this.impact=speed;this.impactPoint.copy(this.pos);this.impactPoint.y+=.83
    this.wear.collision(loss*aircraftWearMultiplier)
  }
}
