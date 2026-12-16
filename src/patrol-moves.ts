import type {Car} from './motors-chassis'
import type {PursuitTarget} from './motors-traffic'
import type {Roads} from './motors-roads'
import type {City} from './city'
import {abs,clamp,cos,hypot,max,min,sin} from './math'

// A long straight can keep the entire road in the camera frustum. A unit
// around the next bend may enter only when a solid building hides its full
// footprint including the roof lights. Thin props and traffic never qualify.
export function behindCorner(city:City,x:number,y:number,z:number,radius:number){
  const eye=city.studio.camera.position,dx=x-eye.x,dz=z-eye.z
  const dist=hypot(dx,dz)
  if(dist<70)return false
  for(let i=12;i<dist-6;i+=2){
    const t=i/dist,a=eye.x+dx*t,b=eye.z+dz*t,h=eye.y+(y-eye.y)*t
    const r=radius*t+.55
    for(const box of city.space.near(a,b)){
      if(box.feature==='wall'&&box.camera&&box.active&&box.solid&&!box.cap&&!box.radius&&!box.poly&&
        box.bottom<h&&box.top>h+3*t+.35&&box.contains(a,b,-r))return true
    }
  }
  return false
}

// Orders change only the aim point and requested speed. Steering, queues,
// contact impulses, wear and braking all stay in the normal car simulation.
export type DriveOrder={car?:Car;x:number;z:number;speed:number}
function order():DriveOrder{return {x:0,z:0,speed:0}}
function ready(c:Car){
  const d=c.rig.root.userData
  return c.police&&c.body.active&&c.body.solid&&c.grounded&&!c.contactLock&&!c.awaitingPatrol&&
    !c.tumbling&&!c.wear.disabled&&!d.offDuty&&!d.doorOpen&&!d.driverDoorOpen&&!d.patrolBike
}

export class PatrolMoves{
  private player?:Car
  private bump=order()
  private front=order()
  private rest=0
  private age=0
  private wait=0
  private hold=0
  private scan=0
  private side=0
  private passing=false
  private bend=false
  private heading=0
  private lateral=0
  private along=0
  private alternate=1
  private rank=0

  clear(){
    this.player=this.bump.car=this.front.car=undefined
    this.rest=this.age=this.wait=this.hold=this.scan=this.rank=0
    this.passing=false
  }
  forCar(c:Car){
    if(this.bump.car===c)return this.bump
    if(this.front.car===c)return this.front
  }
  contact(a:Car,b:Car){
    if(!this.player)return
    const unit=a===this.player?b:b===this.player?a:undefined
    if(!unit)return
    if(unit===this.bump.car){
      this.bump.car=undefined
      this.rest=4.8-this.rank*.55
    }
    if(unit===this.front.car){
      if(this.passing){this.front.car=undefined;this.wait=1.6}
      this.front.speed=0
      this.hold=min(this.hold,.98)
      this.rest=max(this.rest,1.15)
    }
  }

  update(dt:number,player:Car|null,target:PursuitTarget,level:number,cars:Car[],roads:Roads){
    if(!player||!target.press||target.body!==player.body||!level||target.foot||target.search||
       target.roadOnly||!player.body.solid||!player.grounded||player.wear.disabled||player.tumbling||
       player.contactLock||player.speed< -1){
      if(this.player)this.clear()
      return
    }
    if(this.player!==player||this.rank!==level){
      this.clear();this.player=player;this.rank=level
    }
    const {s,c}=player.body,{x,z}=player.pos,v=player.speed
    this.rest-=dt;this.wait-=dt;this.scan-=dt
    const b=this.bump,f=this.front,gate=target.gate
    const atGate=gate&&(gate.x-x)**2+(gate.z-z)**2<23**2
    // Choose one car per role. A second police car cannot start a new
    // impact during recovery. A bike or a driver opening a door never joins.
    if(this.scan<=0){
      this.scan=.12
      let fromBack:Car|undefined,fromFront:Car|undefined,passing:Car|undefined
      let rear=30,ahead=76,passGap=25,bendYaw:number|undefined
      if(v>2.2&&!atGate)for(const unit of cars){
        if(!unit?.police||unit===player||unit===b.car||unit===f.car||
          abs(unit.pos.y-player.pos.y)>1.2||!ready(unit))continue
        const dx=unit.pos.x-x,dz=unit.pos.z-z,d=dx*s+dz*c,h=dx*c-dz*s
        const dot=s*unit.body.s+c*unit.body.c
        if(abs(h)>5.25){
          // Sample the next bend only for a potential meeting on a different
          // leg of the same road. Reject unrelated parallel streets.
          if(level>=3&&!f.car&&this.wait<=0&&d>7&&dot<.5){
            const range=hypot(dx,dz)
            if(range<35||range>=ahead)continue
            const {node,yaw}=roads.along(roads.nearest(player.pos),player.yaw,range)
            const us=sin(yaw),uc=cos(yaw),ax=unit.pos.x-node.x,az=unit.pos.z-node.z
            if(us*unit.body.s+uc*unit.body.c<-.89&&abs(ax*uc-az*us)<4.3&&abs(ax*us+az*uc)<28&&
              dx*us+dz*uc>23){
              fromFront=unit;ahead=range;bendYaw=yaw
            }
          }
          continue
        }
        if(level>=2&&!f.car&&this.wait<=0&&d>max(17,v*.84+5)&&d<ahead&&dot<-.81){
          fromFront=unit;ahead=d;bendYaw=undefined
        }
        if(dot<.84||unit.speed<1||d>-.5)continue
        if(!b.car&&this.rest<=0&&-d<rear&&-d>2.6&&abs(h)<min(4.5,1.9-d*.14)){
          fromBack=unit;rear=-d
        }
        if(level>=3&&!f.car&&this.wait<=0&&-d<passGap&&unit.spec.top>v+4&&unit.speed>v+.65){
          passing=unit;passGap=-d
        }
      }
      if(fromBack){
        b.car=fromBack;this.age=0
        const side=(fromBack.pos.x-x)*c-(fromBack.pos.z-z)*s
        this.side=(abs(side)>.34?Math.sign(side):this.alternate)*min(.87,player.body.hw*.83)
        this.alternate*=-1
      }
      // With no oncoming car, a spare fast unit can pass in the open
      // lane. Reserve it only if the ordinary road has room on both sides.
      const front=fromFront??(passing!==b.car?passing:undefined)
      if(front){
        const node=roads.nearest(player.pos)
        const lane=(x-node.x)*c-(z-node.z)*s
        const pass=!fromFront
        const sign=lane>0?-1:1
        const left=pass?sign*1.79:clamp(lane,-1.72,1.72)
        const offset=left-lane
        const reachAhead=clamp(ahead*.5,10,31),heading=bendYaw??player.yaw
        let px=x+s*reachAhead+c*offset,pz=z+c*reachAhead-s*offset
        if(bendYaw!==undefined){
          const start=roads.nearest(front.pos),reach=clamp(ahead*.24,10,19)
          px=start.x-sin(heading)*reach+cos(heading)*left
          pz=start.z-cos(heading)*reach-sin(heading)*left
        }
        const mid=roads.nearest({x:px,z:pz})
        const clear=abs(lane)<3.45&&(!pass||abs(lane)>1.16)&&
          (mid.x-px)**2+(mid.z-pz)**2<3.2**2&&
          (!gate||(gate.x-px)**2+(gate.z-pz)**2>25**2)&&
          front.clear(px,player.pos.y,pz,heading,.18)
        if(clear){
          f.car=front;this.passing=pass;this.bend=bendYaw!==undefined
          this.hold=this.bend?5.6:pass?5.5:4.4
          this.heading=heading;this.lateral=px*cos(heading)-pz*sin(heading)
          this.along=px*sin(heading)+pz*cos(heading)
        }else this.wait=.32
      }
    }
    if(f.car){
      const unit=f.car,ux=unit.pos.x,uz=unit.pos.z
      const fs=sin(this.heading),fc=cos(this.heading)
      const d=(ux-x)*fs+(uz-z)*fc
      const h=ux*fc-uz*fs
      this.hold-=dt
      if(!ready(unit)||this.hold<=0||atGate||abs(unit.pos.y-player.pos.y)>1.35||
        s*fs+c*fc<(this.bend?-.45:.78)||abs(h-this.lateral)>6||d< (this.passing?-30:-1.5)||d>85){
        f.car=undefined;this.wait=1.6
      }else{
        if(this.passing&&d>max(9,v*.55)){
          this.passing=false;this.hold=3.15
          this.lateral=x*fc-z*fs
          this.along=ux*fs+uz*fc+max(9,unit.speed*.65)
        }
        const dir=unit.body.s*fs+unit.body.c*fc>0?1:-1
        const look=clamp(4.1+abs(unit.speed)*.33,5.3,13.8)
        f.x=ux+dir*fs*look+fc*(this.lateral-h)
        f.z=uz+dir*fc*look-fs*(this.lateral-h)
        if(this.passing)f.speed=min(unit.spec.top,v+9)
        else if(dir<0){
          // The lane is committed once, leaving a real way past it.
          const room=min(d-max(6,v*.58),this.bend?ux*fs+uz*fc-this.along:Infinity)
          f.speed=min(12,max(0,room*.48))
        }else{
          const room=this.along-ux*fs-uz*fc
          f.speed=max(0,min(v+1,room*.68))
        }
      }
    }
    if(b.car){
      const unit=b.car,dx=x-unit.pos.x,dz=z-unit.pos.z
      const d=dx*s+dz*c,h=dx*c-dz*s
      this.age+=dt
      if(!ready(unit)||v<1.9||atGate||d<.25||d>36||abs(h)>5.8||
          abs(unit.pos.y-player.pos.y)>1.25||this.age>3.4||unit.body.s*s+unit.body.c*c<.5||
          f.car&&!this.passing&&f.car.pos.distanceToSquared(player.pos)<11**2){
        b.car=undefined;this.rest=.65
      }else{
        const look=clamp(d*.38+v*.12,1.4,7)
        b.x=x+s*look+c*this.side
        b.z=z+c*look-s*this.side
        b.speed=min(unit.spec.top,v+2+level*1.04+min(4,d*.18))
      }
    }
  }
}

