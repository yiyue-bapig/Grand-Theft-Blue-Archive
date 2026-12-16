import type {Vector3} from 'three'
import type {City,Interaction} from './city'
import type {Recordings} from './recordings'
import {bus,ease,stereo,type Synth} from './audio-synth'
import {abs,cos,hypot,max,min,sin,smooth} from './math'
import {ends,turnDoor,type DoorView} from './venue-door'
import {venues,venueAt} from './venue-plans'

export type Ear={pos:Vector3;pan:(x:number,z:number)=>number}
export type Room=City['interiors'][number]
const doors=venues.map(v=>({...ends(v),v}))

// Exterior ambiences continue from the shop's real address when the player
// crosses to an instanced floor. The reset of Y must never put the listener
// in a wind tunnel high overhead, or deafen them to the street outside.
export function streetListener(pos:Vector3,right:Vector3){
  const v=venueAt(pos.x,pos.y,pos.z)
  if(!v)return
  const {outside,room}=doors[venues.indexOf(v)]
  const [x,y,z]=outside.floor
  pos.set(x+sin(outside.yaw)*.28,y,z+cos(outside.yaw)*.28)
  turnDoor(right,room,outside)
  return room.floor
}

type Travel={phase:number;dir:number;voice?:GainNode}
const travel=(phase=0):Travel=>({phase,dir:0})
type DoorKind='swing'|'wood'|'motor'|'lift'
const kind=(a:Interaction):DoorKind=>a.hinge?'swing':a.name.includes('电梯')?'lift':'wood'
function nearRoom(city:City,a:Interaction){
  // Interior lift doors do not open onto the street.
  if(a.name.includes('电梯')||a.name.includes('观测室'))return
  for(const r of city.interiors??[]){
    if(!r.g||abs(r.g.y-a.pos.y)>.92)continue
    const [x,z]=r.g.local(a.pos.x,a.pos.z)
    if(abs(x)<r.w/2+1.2&&abs(z)<r.d/2+1.2)return r
  }
}

// Follow actual travel rather than scheduling a "close" on pressing E.
// If a guest or the camera holds the threshold, no end stop or lock fires.
export class DoorSound {
  private readonly doors
  private last?:DoorView
  private portal=travel()
  opening=0
  pan=0
  room?:Room
  tag=''
  constructor(city:City,private ear:Ear,private s:Synth,private field?:Recordings){
    this.doors=(city.actions??[]).filter(a=>a.kind==='door').map(a=>({
      a,room:nearRoom(city,a),motion:travel(a.value),kind:kind(a),
    }))
  }
  private motion(t:number,m:Travel,q:number,style:DoorKind,x:number,y:number,z:number){
    if(q===m.phase)return
    const {field,ear}=this,dir=q>m.phase?1:-1
    const start=dir!==m.dir,end=q===1||q===0
    m.dir=end?0:dir
    m.phase=q
    if((!start&&!end)||!field)return
    if(m.voice){
      ease(m.voice.gain,0,t,.016)
      m.voice=undefined
    }
    const r=(ear.pos.x-x)**2+(ear.pos.z-z)**2+(ear.pos.y-y)**2
    if(r>15*15||abs(ear.pos.y-y)>3.2)return
    const level=1/(1+r/25),side=stereo(this.s.fx,ear.pan(x,z))
    const swing=style==='swing',wood=style==='wood',lift=style==='lift'
    if(end){
      if(swing){
        field.detail('wood',side,t,level*(q?.06:.135),.66)
        field.detail('wood',side,t+.057,level*(q?.05:.094),.78)
      }
      if(!q)field.detail('detent',side,t+(swing?.093:.022),level*(wood?.103:.137),lift?1.13:swing?.71:.95)
      else if(wood)field.detail('wood',side,t,level*.062,1.24)
      return
    }
    m.voice=bus(side,level*(wood?.92:lift?.6:.75))
    if(swing){
      // Two heavy leaves swing in sequence. No sliding-rail sample.
      field.detail('wood',m.voice,t,.137,.63)
      field.detail('bag',m.voice,t+.012,.109,.55)
      field.detail('bag',m.voice,t+.296,.083,.66)
    }else{
      const move=dir>0?'open':'close'
      if(!field.event('door',move,m.voice,t,1))field.defer('door',move,m.voice,t,1,false)
      if(!wood)field.detail('detent',m.voice,t+.038,.071,lift?.83:1.14)
    }
  }
  private aperture(room:Room|undefined,tag:string,x:number,y:number,z:number,yaw:number,hw:number,open:number){
    const {pos:p}=this.ear
    if(abs(y-p.y)>2.65)return
    const dx=p.x-x,dz=p.z-z,c=cos(yaw),s=sin(yaw)
    const lateral=max(0,abs(dx*c-dz*s)-hw*open)
    const dist=hypot(lateral*1.52,dx*s+dz*c,y-p.y)
    // Distance is measured from the clear span, not its centre. Deeper
    // sound penetration is reserved for broad double-leaf entrances.
    const radius=1.96+min(.94,.3*hw)
    const amount=open*(1-smooth(.18,radius,dist))
    if(amount>this.opening){
      this.opening=amount
      this.pan=this.ear.pan(x,z)
      this.room=room
      this.tag=tag
    }
  }
  update(t:number,current?:Room,view?:DoorView){
    this.opening=this.pan=0
    this.room=current
    this.tag=current?.tag??''
    for(const {a,room,motion,kind} of this.doors){
      const {x,y,z}=a.pos,phase=a.value??0
      this.motion(t,motion,phase,kind,x,y,z)
      if(!room||!phase||current&&room!==current)continue
      const width=(a.body?.hw??1)*(a.pair?2:1)
      this.aperture(room,room.tag,x,y,z,a.yaw,width,smooth(0,1,phase))
    }
    if(view!==this.last){
      const old=this.last
      if(old){
        const end=old.inside?old.room:old.outside
        if(this.portal.dir<0)this.motion(t,this.portal,0,'motor',...end.floor)
        else if(this.portal.voice)ease(this.portal.voice.gain,0,t,.022)
      }
      this.portal=travel(view?.fraction===1?1:0)
      this.last=view
    }
    if(!view)return
    const end=view.inside?view.room:view.outside
    this.motion(t,this.portal,view.fraction,'motor',...end.floor)
    if(view.fraction<=0)return
    const tag=current?.tag??doors.find(d=>d.v.id===view.id)?.v.tag
    if(tag)this.aperture(current,tag,...end.floor,end.yaw,view.width*.5,min(1,view.fraction))
  }
}
