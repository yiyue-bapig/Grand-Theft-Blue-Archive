import * as T from 'three'
import type {City} from './city'
import type {Car} from './motors-chassis'
import type {Airframe} from './airframe'
type Target=Car|Airframe
import {fireDuration,ignitionThreshold} from './vehicle-wear'
import {DamageDraw,Flakes,FX} from './vehicle-damage-draw'
import {TrimDebris} from './vehicle-damage-trim'
import {abs,blend,clamp,cos,max,min,mix,random,sat,sin,smooth,TAU,vec} from './math'
import {deck} from './climate-surfaces'
import {WATER} from './render'

const fraction=(n:number)=>n-Math.floor(n)
const palette=[0x54565b,0x9e9b95,0x30363f,0x8599a0,0xbaafa2,0x434a54]
const renderLimit=126
type Chip={
  to:T.Vector3;height:number;delay:number;life:number;yaw:number;pitch:number;roll:number
  width:number;depth:number;thickness:number;color:number;land:boolean
}
type Burst={center:T.Vector3;foot:T.Vector3;seed:number;chips:Chip[]}

// Retain a short history of the actual presented positions. A curl released
// in a bend stays at that bend, instead of turning with the current bonnet.
class SmokePath{
  private samples=Array.from({length:36},()=>({time:0,p:vec()}))
  private n=0
  record(time:number,p:T.Vector3){
    const points=this.samples
    if(this.n>0&&(time<points[0].time||points[0].p.distanceToSquared(p)>36))this.n=0
    if(!this.n||time>points[0].time&&(this.n===1||time-points[1].time>.093)){
      points.unshift(points.pop()!)
      this.n=min(this.n+1,points.length)
    }
    points[0].p.copy(p);points[0].time=time
  }
  at(t:number,out:T.Vector3){
    const list=this.samples
    for(let i=1;i<this.n;i++){
      const a=list[i],b=list[i-1]
      if(t>=a.time)return out.lerpVectors(a.p,b.p,sat((t-a.time)/max(.00001,b.time-a.time)))
    }
    return out.copy(list[max(0,this.n-1)].p)
  }
}

type State={
  seen:number;seed:number;health:number;last:T.Vector3
  impact:T.Vector3;hitTime:number;power:number
  trail?:SmokePath;burst?:Burst
}

export class VehicleDamageFX{
  private readonly draw:DamageDraw
  private readonly flakes:Flakes
  private readonly trim:TrimDebris
  private readonly group=new T.Group()
  private readonly states=new Map<Target,State>()
  private p=vec()
  private q=vec()
  private fire=vec()
  private surface=vec()
  private across=vec()
  private along=vec()
  private clock=-1
  private frame=0
  private wind=0
  private wet=0
  private night=0
  constructor(private city:City){
    this.group.name='车损 · 烟尘与余火'
    this.draw=new DamageDraw(city,this.group)
    this.flakes=new Flakes(city,this.group)
    this.trim=new TrimDebris(city,this.group,this.flakes)
    this.group.visible=false
    city.dynamic.add(this.group)
  }
  clear(){
    this.trim.clear()
    this.states.clear()
    this.clock=-1
    this.draw.begin(this.city.studio.camera)
    this.draw.commit()
    this.flakes.commit()
    this.group.visible=false
  }
  private state(car:Target,step:boolean){
    const root=car.rig.root,pos=root.position
    const {wear}=car
    let s=this.states.get(car)
    if(!s||pos.distanceToSquared(s.last)>36||wear.integrity>s.health+.001){
      s={seen:this.frame,seed:fraction(root.id*.61803399)*TAU,health:wear.integrity,last:pos.clone(),
        impact:vec(),hitTime:-10,power:0}
      this.states.set(car,s)
    }
    s.seen=this.frame
    if(step&&s.health-wear.integrity>.004&&s.health>ignitionThreshold&&!wear.wrecked){
      s.hitTime=this.clock
      s.power=sat((s.health-wear.integrity)*3.6+.13)
      const scar=wear.scars.at(-1)
      if(car.impact>.1&&car.impactPoint.distanceToSquared(pos)<8){
        s.impact.copy(car.impactPoint)
      }else{
        if(scar){
          const [face,u,y]=scar
          if(abs(face)===1)s.impact.set(face*car.body.hw,y,u)
          else s.impact.set(u,y,face*.5*car.body.hd)
        }else s.impact.set(0,.63,car.body.hd*.94)
        s.impact.applyQuaternion(root.quaternion).add(pos)
      }
    }
    s.health=wear.integrity
    s.last.copy(pos)
    if(!wear.wrecked)s.burst=undefined
    return s
  }
  private contact(s:State,fade:number){
    const t=(this.clock-s.hitTime)/.55
    if(t<0||t>=1)return
    const power=s.power,a=fade*(1-smooth(.18,1,t))
    for(let j=0;j<7;j++){
      const phase=s.seed+j*2.39996
      const travel=(.082+t*.53)*(.52+power)
      this.p.copy(s.impact)
      this.p.x+=cos(phase)*travel+this.wind*t*.18
      this.p.z+=sin(phase)*travel
      this.p.y+=.37*t+.24*sin(phase*3)*t
      const w=(.064+t*.204)*(.69+power)
      this.draw.face(FX.soot,this.p,w,w*1.17,phase,0xc6b9a6,a*.41*(1-.62*this.wet),t,phase)
      if(t<.49&&power>.35){
        this.q.lerpVectors(this.p,s.impact,.49)
        this.draw.streak(this.q,this.p,.016,0xffc472,a*(1-2*t))
      }
    }
  }
  private smoke(s:State,origin:T.Vector3,power:number,soot:number,heat:number,fade:number){
    if(power<.012||!s.trail)return
    const amount=power*fade
    const tint=blend(0xc2bfb8,0x302f33,soot)
    const n=this.city.studio.quality===0?16:26
    // Draw large, old lobes before the smaller eddies at the source.
    const spin=this.clock/2.84+s.seed
    for(let j=n-1;j>=0;j--){
      const f=(j+fraction(spin*n))/n
      const age=2.84*f*f
      const seed=s.seed+(Math.floor(spin*n)-j)*2.39996%TAU
      const p=s.trail.at(this.clock-age,this.p)
      const strip=1-smooth(16,174,p.distanceToSquared(origin))
      if(strip<.01)continue
      const rot=seed+.68*age
      const spread=(.045+.49*f)*(.55+.64*power)
      p.x+=age*(.18+.58*this.wind)+spread*sin(rot)
      p.z+=age*(.069+.21*this.wind)+spread*cos(rot)
      const roof=this.city.space.ceiling(p.x,p.z,p.y+.08,.15)
      p.y+=.012+age*(.67+.98*soot+.34*heat)+.34*f
      const r=(.072+f*(.23+.48*soot))*(.91+.22*sin(seed*4.8))
      const room=smooth(.0,r*1.21,roof-p.y)
      const opacity=amount*strip*room*smooth(0,.09,f)*(1-smooth(.55,1,f))*(.29+.39*soot)
      const rgb=heat>0?blend(tint,0x9b6547,heat*.57*(1-smooth(.16,.56,f))):tint
      this.draw.face(FX.soot,p,r,r*1.29,rot*.54,rgb,opacity,f,seed)
    }
  }
  private glow(car:Target,foot:T.Vector3,radius:number,light:number,seed:number){
    const {space}=this.city,{x,y,z}=foot
    const g=space.ground(x,z,y+.39,car.body,false)
    const b=g.body
    if(!b||g.height<WATER||abs(y-g.height)>.58||b.tread||b.feature==='vehicle')return
    // Fit a tangent plane to this deck. Do not float a full light pool
    // beyond a ledge or across the next flight of stairs.
    const slopeX=(b.height(x+.17,z)-b.height(x-.17,z))/.34
    const slopeZ=(b.height(x,z+.17)-b.height(x,z-.17))/.34
    const extent=(dx:number,dz:number)=>{
      let length=radius
      for(const sign of [-1,1]){
        for(let h=.53;h<length;h+=.54){
          const a=x+dx*h*sign,c=z+dz*h*sign
          const floor=g.height+h*sign*(slopeX*dx+slopeZ*dz)
          if(abs(space.ground(a,c,floor+.64,car.body,false).height-floor)>.18||
             space.obstacle(a,floor+.07,c,.036,.46,car.body)){
            length=h+.08;break
          }
        }
      }
      return length
    }
    this.across.set(1,slopeX,0).multiplyScalar(extent(1,0))
    this.along.set(0,slopeZ,1).multiplyScalar(extent(0,1))
    this.surface.set(x,g.height+(b.surface==='wood'?.034:.017),z)
    this.draw.spill(this.surface,this.across,this.along,0xffad56,
      light*(.64+.29*this.night+.16*this.wet),seed)
  }
  private flames(car:Target,s:State,power:number,embers:number,fade:number){
    const {position,quaternion}=car.rig.root
    const t=this.clock,seed=s.seed
    const flash=.88+.067*sin(t*13.51+seed)+.044*cos(t*18.42)
    const bay=car.wear.bay,size=min(1.18,car.body.hw/.9)
    const n=this.city.studio.quality===0?6:10
    if(power>.002){
      this.p.copy(this.fire)
      this.p.y+=.24
      this.draw.face(FX.glow,this.p,1.21*size,.84*size,0,0xff943a,.27*flash*power*fade,0,seed)
      for(let j=0;j<n;j++){
        const k=seed+j*2.39996,cycle=t*(1.73+.26*sin(k))+j*.601+seed
        const f=fraction(cycle),wobble=sin(t*8.16+k)
        const fuel=(.69+.24*cos(k*5.7)+.08*wobble)*size
        const column=power*(.61+.76*sin(Math.PI*f))*fuel
        const width=(.143+.173*(1-f))*size*(.47+.71*power)
        const height=.15*power+column*.76
        const reach=j%3===0?.29:.63
        const dx=cos(k)*reach*car.body.hw
        const dz=bay?bay.z+.74*bay.half*sin(k):car.body.hd*(.65+.263*sin(k))
        this.p.set(dx,(bay?.y??.756)+car.rideHeight,dz).applyQuaternion(quaternion).add(position)
        this.p.y+=height*.71+f*f*.21
        this.p.x+=f*.109*this.wind
        const alpha=(.78+.22*flash)*smooth(.0,.12,f)*(1-smooth(.72,1,f))
        const color=j%3?0xff7825:0xff9b32
        this.draw.face(FX.fire,this.p,width,height,.126*wobble,color,alpha*fade*sat(2*power),f,k)
      }
    }
    if(embers<=.01)return
    for(let i=0;i<18;i++){
      const b=seed+i*2.276
      const f=fraction(t*(.68+.23*sin(3*b))+b)
      const shimmer=sin(Math.PI*f)
      const w=(.015+.016*cos(b)**2)*(1+shimmer*.26)
      this.p.copy(this.fire)
      this.p.x+=cos(b+f)*(.11+.63*f)+f*f*this.wind*.9
      this.p.z+=sin(b)*(.16+.68*f)
      this.p.y+=f*(1.01+.84*power+.41*sin(19*b))
      const energy=.63+.23*sin(t*17+b*4)
      this.draw.face(FX.coal,this.p,w,w*1.56,b+f*4,0xffae51,embers*fade*energy*shimmer,f,b)
    }
  }
  private burst(car:Target,seed:number):Burst{
    const root=car.rig.root
    const foot=root.position.clone()
    const center=vec(0,.85,car.body.hd*.21).applyQuaternion(root.quaternion).add(foot)
    const event:Burst={center,foot,seed,chips:[]}
    const {space}=this.city,rng=random(731319^root.id)
    const n=this.city.studio.quality===0?12:23
    for(let i=0;i<n;i++){
      const angle=TAU*(i+.92*rng())/n+seed,c=cos(angle),s=sin(angle)
      const height=.54+2.14*rng()
      const life=.56+.42*rng()+.14*height
      let distance=1.42+3.05*rng()
      // Stop at scenery and low overhangs instead of leaving suspended
      // fragments on the far side of a corridor or a bridge.
      let lift=height
      for(let j=1;j<=10;j++){
        const f=j*.1,r=distance*f
        const x=center.x+c*r,z=center.z+s*r
        const base=mix(center.y,foot.y,f)
        const roof=space.ceiling(x,z,base+.18,.085,car.body)
        const arc=4*f*(1-f)
        if(arc>.05&&Number.isFinite(roof))lift=min(lift,max(.04,(roof-base-.12)/arc))
        if(space.obstacle(x,base+arc*lift+.036,z,.062,.13,car.body)){
          distance=max(.18,r-.25);break
        }
      }
      const x=center.x+distance*c,z=center.z+distance*s
      const ground=space.ground(x,z,foot.y+.81,car.body,false)
      const floor=ground.body?deck(ground.body,ground.height):WATER
      const land=floor>WATER&&abs(floor-foot.y)<1.28
      const y=land?floor+.042:foot.y-.59
      const size=.032+.076*rng()
      event.chips.push({to:vec(x,y,z),height:lift,life,delay:.019+.094*rng(),yaw:angle,
        pitch:3.7+rng()*8.6,roll:4.21+rng()*9.36,width:size,depth:size*(.53+.7*rng()),
        thickness:size*(.096+.19*rng()),color:palette[i%palette.length],land})
    }
    return event
  }
  private fragments(event:Burst,t:number,fade:number){
    const {center,chips}=event
    for(const chip of chips){
      const time=t-chip.delay
      if(time<0)continue
      const f=sat(time/chip.life)
      if(f>=1&&!chip.land)continue
      const after=max(0,time-chip.life)
      const skip=sat(after/.29)
      const alpha=fade*(1-smooth(chip.land?1.32:.63,chip.land?2.68:1,chip.land?time:f))
      if(alpha<.01)continue
      this.p.lerpVectors(center,chip.to,f)
      this.p.y+=4*f*(1-f)*chip.height+.42*skip*(1-skip)
      const spin=f+.13*skip
      const rest=smooth(.0,1,skip)
      const settle=(rate:number)=>spin*rate+rest*(Math.round(1.13*rate/Math.PI)*Math.PI-1.13*rate)
      const tint=blend(chip.color,0xffcf79,.86*(1-smooth(.01,.38,time)))
      this.flakes.add(this.p,settle(chip.pitch),chip.yaw+spin*4.19,
        settle(chip.roll),chip.width,chip.thickness,chip.depth,tint,alpha)
    }
  }
  private explosion(car:Target,event:Burst,age:number,fade:number){
    const {center,foot,seed}=event
    const flash=1-smooth(.018,.34,age)
    if(flash>.001){
      this.glow(car,foot,3.66+.91*smooth(0,.22,age),.94*flash*fade,seed)
      this.p.copy(center);this.p.y+=.57
      const w=1.83+1.22*smooth(0,.25,age)
      this.draw.face(FX.glow,this.p,w,w*.79,0,0xffca71,.69*flash*fade,age,seed)
    }
    if(age<.76){
      // Low dust races outwards in uneven tufts. There is no luminous
      // outline or full-screen filter, and rain suppresses the dry grit.
      const f=sat(age/.76),spread=.31+3.57*(1-(1-f)**3)
      const dust=fade*(1-.77*this.wet)*smooth(0,.074,f)*(1-smooth(.23,1,f))
      for(let j=0;j<16&&dust>.012;j++){
        const a=seed+TAU*j/16,r=spread*(.88+.12*cos(j*2.743))
        const x=foot.x+cos(a)*r,z=foot.z+sin(a)*r
        const hit=this.city.space.ground(x,z,foot.y+.58,car.body,false)
        if(!hit.body||hit.height<WATER||abs(hit.height-foot.y)>.61)continue
        const size=(.29+.47*f)*(.95+.24*sin(j*4.63))
        this.p.set(x,deck(hit.body,hit.height)+.097+size*.18,z)
        this.draw.face(FX.soot,this.p,size*1.41,size*.54,.11*sin(a),0xd9c1a0,.63*dust,f,a)
      }
    }
    if(age<2.48){
      // A hot front grows in distinct lobes, followed by the dark rolling
      // crown. The blast origin stays in world space when a wreck moves.
      for(let j=0;j<15;j++){
        const k=seed+j*2.39996,offset=(j%5)*.033
        const t=age-offset
        if(t<0)continue
        const f=sat(t/2.26),g=sat(t/.68)
        const spread=1-(1-g)**3
        const radius=(.62+.45*sin(3.971*j+seed))*spread
        const band=j%3
        this.p.copy(center)
        this.p.x+=cos(k)*radius+f*this.wind*.81
        this.p.z+=sin(k)*radius+.28*f*this.wind
        this.p.y+=.39+(.35+.48*band)*spread+f*(1.06+.37*band)
        if(j<12&&f<1){
          const width=(.28+.59*spread+.61*f)*(.86+.24*sin(j*3.79))
          const alpha=fade*.81*smooth(.06,.41,t)*(1-smooth(.26,1,f))
          const shade=blend(0x925434,band===2?0x5a5855:0x2a292c,smooth(.035,.69,t))
          this.draw.face(FX.soot,this.p,width,width*1.23,.33*cos(k+f),shade,alpha,f,k)
        }
        if(g<1){
          const w=(.38+.62*spread)*(.91+.18*cos(k*3.8))
          this.p.y-=.21*spread
          this.draw.face(FX.billow,this.p,w,w*(.91+.24*band),k+g*.67,
            j%2?0xff912d:0xffab38,fade*(1-smooth(.22,.92,g)),g,k)
        }
      }
    }
    if(age<1.07)for(let j=0;j<32;j++){
      const k=j*2.39996+seed
      const f=age/(.63+.37*sin(k)**2)
      if(f>=1)continue
      const r=(1.31+2.26*abs(cos(k*7.75)))*(1-(1-f)**2)
      this.p.copy(center)
      this.p.x+=cos(k)*r;this.p.z+=sin(k)*r
      this.p.y+=.24+(2.21+1.91*sin(k*3.27))*4*f*(1-f)-.95*f*f
      const alpha=fade*smooth(0,.046,f)*(1-smooth(.53,1,f))
      this.q.lerpVectors(this.p,center,.092*(1-f))
      this.q.y+=f*.28
      this.draw.streak(this.q,this.p,.018,0xffb553,alpha)
      this.draw.face(FX.coal,this.p,.031,.043,k,0xffcc56,.97*alpha,f,k)
    }
    this.fragments(event,age,fade)
  }
  update(dt:number,t:number,cars:readonly Car[],aircraft?:readonly Airframe[]){
    if(!Number.isFinite(t))return
    if(dt>0&&t<this.clock)this.clear()
    const step=dt>0&&t>this.clock
    const elapsed=step&&this.clock>=0?min(.125,t-this.clock):0
    if(step||this.clock<0)this.clock=t
    const {camera,u}=this.city.studio
    this.night=u.night.value
    this.wind=u.windStrength.value
    this.wet=u.wetness.value
    this.frame++
    this.draw.begin(camera)
    this.trim.step(elapsed)
    for(let i=0;i<cars.length+(aircraft?.length??0);i++){
      const car:Target=i<cars.length?cars[i]:aircraft![i-cars.length]
      if(!car.body.active)continue
      const root=car.rig.root,{wear}=car
      const distance=root.position.distanceToSquared(camera.position)
      if(step&&wear.pending&&!('parts' in car)){
        if(distance<42*42)this.trim.release(car,wear.pending)
        wear.pending=0
      }
      if(distance>renderLimit**2){
        // A photo camera can leave the area and return without advancing
        // the world. Preserve the released smoke, unless the car was fixed.
        const cached=this.states.get(car)
        if(!step&&cached&&wear.integrity<=cached.health)cached.seen=this.frame
        continue
      }
      const s=this.state(car,step)
      const age=wear.blastAge
      const wreck=wear.wrecked
      if((wear.integrity>=1&&!wear.disabled&&wear.engine<.16)||age>32)continue
      const fade=1-smooth(72**2,renderLimit**2,distance)
      const loss=sat(1-wear.integrity)
      const countdown=wear.burning?sat(1-wear.fireLeft/fireDuration):0
      const heat=wreck?.89*(1-smooth(.86,5.1,age)):wear.burning?.51+.59*countdown:0
      const cinders=wreck?1-smooth(3.1,15.7,age):min(1,heat*1.27)
      const strain=max(loss,.41*wear.engine)
      const exhaust=wreck?1-smooth(6,32,age):smooth(.037,.56,strain)
      const black=wreck?.98-.23*smooth(8,32,age):smooth(.22,.79,strain)
      const side=.175*sin(s.seed*3)
      const bay=wear.bay
      this.fire.set(side,(bay?.y??.827)+car.rideHeight,bay?.z??car.body.hd*.645)
        .applyQuaternion(root.quaternion).add(root.position)
      if(!s.trail||step){
        s.trail??=new SmokePath()
        s.trail.record(this.clock,this.fire)
      }
      if(!wreck)this.contact(s,fade)
      if(heat>.002){
        this.q.copy(this.fire);this.q.y=root.position.y
        this.glow(car,this.q,2.32,.39*heat*fade*(.89+.11*sin(this.clock*13+s.seed)),s.seed)
      }
      this.smoke(s,this.fire,exhaust,black,heat,fade)
      this.flames(car,s,heat,cinders,fade)
      // Restored wrecks are already at least 3.1 seconds old. Their ashes
      // remain, but they can never re-enter the one-shot visual sequence.
      if(wreck&&age>=0&&age<2.8){
        s.burst??=this.burst(car,s.seed)
        this.explosion(car,s.burst,age,fade)
      }else s.burst=undefined
    }
    for(const [car,state] of this.states)if(state.seen!==this.frame)this.states.delete(car)
    this.draw.commit()
    this.flakes.commit()
    this.group.visible=this.group.children.some(o=>o.visible)
  }
}
