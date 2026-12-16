import type {Vector3} from 'three'
import type {City} from './city'
import type {Recordings} from './recordings'
import {bus,ease,stereo,type Synth} from './audio-synth'
import {occluded} from './audio-rooms'
import {fireDuration} from './vehicle-wear'
import {clamp,max,min,sat,sin,smooth,vec} from './math'

type Ear={pos:Vector3;pan:(x:number,z:number)=>number}
type Channel={input:GainNode;side:StereoPannerNode;filter:BiquadFilterNode}
type Fire={since:number;strength:number;nextAir:number;nextPop:number;nextPan:number;voice?:Channel}
type Fault='carBreak'|'carBlast'|'carBurn'
const rand=Math.random
export const carDamageCue=(name:string):name is Fault=>name==='carBreak'||name==='carBurn'||name==='carBlast'
const level=(distance:number,reach:number,blocked:boolean)=>(blocked?.39:1)/(1+(distance/reach)**2)
const cutoff=(distance:number,blocked:boolean)=>blocked?1150:max(2170,15100/(1+.071*distance))

function channel(target:AudioNode,distance:number,pan:number,blocked:boolean,reach:number):Channel{
  const side=stereo(target,pan),filter=target.context.createBiquadFilter()
  filter.type='lowpass'
  filter.Q.value=-1.4
  filter.frequency.value=cutoff(distance,blocked)
  filter.connect(side)
  // Downmix the stereo air texture before panning it with the bodywork takes.
  const input=bus(filter,level(distance,reach,blocked))
  input.channelCount=1
  input.channelCountMode='explicit'
  return {input,side,filter}
}

// Clips stay short. The game owns the fire clock, world position and termination;
// only the most recent group of embers can still be sounding when a car is reset.
export class VehicleAudio {
  private fires=new Map<Vector3,Fire>()
  private time=0
  private readonly contactAt=vec()
  private contactUntil=-1
  constructor(private s:Synth,private bank?:Recordings){}
  contact(point:Vector3){
    this.contactAt.copy(point)
    this.contactUntil=this.s.c.currentTime+.097
  }
  private release(f:Fire){
    if(f.voice)ease(f.voice.input.gain,0,this.s.c.currentTime,.007)
    f.voice=undefined
    f.nextAir=f.nextPop=f.nextPan=0
  }
  pause(){this.contactUntil=-1;for(const f of this.fires.values())this.release(f)}
  // Keep the simulation clock running while the sound slider is at zero.
  // Restoring the volume must never replay the ignition or start a fresh fire.
  remember(at:Vector3,strength:number){
    if(this.fires.has(at))return
    const f:Fire={since:this.time,strength:sat(strength),nextAir:0,nextPan:0,nextPop:0}
    this.fires.set(at,f)
    return f
  }
  stop(at?:Vector3){
    if(!at){this.pause();this.fires.clear();return}
    let source=at
    // Preserve the reference for a moving car. A cloned position supplied by
    // a reset or a queued cue can instead match the closest vehicle centre.
    if(!this.fires.has(source)){
      let nearest=.15**2
      for(const other of this.fires.keys()){
        const d=other.distanceToSquared(at)
        if(d<nearest){source=other;nearest=d}
      }
    }
    const f=this.fires.get(source)
    if(f){this.release(f);this.fires.delete(source)}
  }
  trigger(name:Fault,at:Vector3|undefined,distance:number,pan:number,blocked:boolean,strength:number,to:AudioNode){
    const s=this.s,b=this.bank,blast=name==='carBlast'
    if(blast&&at)this.stop(at)
    const a=sat(strength),reach=blast?24:name==='carBurn'?9:10.5
    let fire:Fire|undefined
    if(name==='carBurn'&&at){
      fire=this.remember(at,a)
      if(!fire)return
    }
    if(distance>reach*5)return
    const voice=channel(to,distance,pan,blocked,reach)
    const out=voice.input,t=s.c.currentTime+.004+min(.092,distance/343)
    // 底盘已报告同一次撞击时，车损只补一声较轻的金属余响。
    if(name==='carBreak'&&at&&s.c.currentTime<this.contactUntil&&at.distanceToSquared(this.contactAt)<3.5**2){
      b?.detail('metal',out,t+.084,.067+.086*a,.938-.18*a)
      return
    }
    if(fire){
      fire.voice=voice
      fire.nextAir=t+.13
      fire.nextPop=t+.18
      fire.nextPan=t+.09
    }
    const recorded=b?.event(name,'metal',out,t,a)
    if(!recorded)b?.defer(name,'metal',out,t,a,false)
    if(blast){
      // A single chassis fold, swelling low air and descending panel resonance.
      // The room return comes from the common spatial FX bus.
      const weight=.55+.45*a
      s.puff(out,t+.006,298,.73,.524*weight,.81,.034,103)
      s.tone(out,t+.015,98,39,.624,.17*weight,.019,'sine',.49)
      s.puff(out,t+.062,1240,.71,.242*weight,1.21,.098,418)
    }else if(name==='carBurn'){
      s.puff(out,t+.004,413,.41,.193+.151*a,.91,.041,1270)
      s.puff(out,t+.069,2384,.29,.105+.054*a,1.07,.025,770)
    }else if(!recorded){
      // Keep the first collision audible while the local body panels decode.
      s.puff(out,t,812,.104,.102+.109*a,1.51,.003,356)
      s.tone(out,t+.013,236,159,.164,.026+.035*a,.007,'sine',.58)
    }
  }
  update(time:number,ear:Ear,city:City,audible:boolean){
    this.time=time
    if(!this.fires.size)return
    const s=this.s,b=this.bank,now=s.c.currentTime
    for(const [at,f] of this.fires){
      const age=time-f.since
      if(age<-.001||age>=fireDuration){
        this.release(f)
        this.fires.delete(at)
        continue
      }
      const distance=ear.pos.distanceTo(at)
      if(!audible||distance>45){
        if(f.voice)this.release(f)
        continue
      }
      if(now>=f.nextPan||!f.voice){
        const pan=ear.pan(at.x,at.z)
        const blocked=distance>2.2&&occluded(city,ear.pos,at,.84)
        if(!f.voice)f.voice=channel(s.fx,distance,pan,blocked,9)
        const voice=f.voice
        ease(voice.input.gain,level(distance,9,blocked),now,.074)
        ease(voice.side.pan,clamp(pan,-1,1),now,.061)
        ease(voice.filter.frequency,cutoff(distance,blocked),now,.089)
        f.nextPan=now+.095
      }
      const out=f.voice.input
      const swell=.73+.27*smooth(.05,.86,age/fireDuration)
      const k=(.55+.45*f.strength)*swell*(.91+.09*sin(7.62*age))
      if(now>=f.nextAir){
        b?.event('carHiss','metal',out,now+.004,k)
        s.puff(out,now+.004,281+rand()*274,.36,.161*k,1.12,.071,846+rand()*550)
        f.nextAir=now+.128+.066*rand()
      }
      if(now>=f.nextPop){
        b?.event('carCrackle','metal',out,now+.004,k)
        f.nextPop=now+(.136+.391*rand())*(1.21-.37*swell)
      }
    }
  }
}
