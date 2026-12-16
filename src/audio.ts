import type * as T from 'three'
import type {City} from './city'
import type {AudioState,Person} from './contracts'
import type {Body} from './space'
import {abs,clamp,cos,hypot,max,min,random,sat,sin,smooth,TAU,vec,type Pt} from './math'
import {WATER} from './render'
import {Layer,Synth,bus,ease,stereo} from './audio-synth'
import {Score} from './audio-score'
import {ActionSounds,actionCue,type ActionFrame} from './audio-action'
import {Events} from './audio-events'
import {Recordings} from './recordings'
import {RoomSound,occluded} from './audio-rooms'
import {streetListener} from './audio-door'
import {footMaterial} from './audio-floor'
import type {DoorView} from './venue-door'
import {contactSurface,equipmentCue,primaryCue,playerLoadCue} from './audio-gear'

const rand=Math.random
const range=(d:number,r:number)=>1-smooth(.1,1,d/r)
// Coordinates of the two east water plants, transfer gantry, dock crane,
// west wind station and the condensers on the market's service walls.
// X, height, Z, audible radius, main rotor frequency, level.
const utilities=[
  [101.65,2,69.48,21,97.9,1],[216.98,2,-50.75,21,97.9,1],
  [203.06,7.8,-39.85,20,73.4,.76],[-166.47,3,19.45,17,73.4,.62],
  [-175,17.6,-121,29,73.4,.84],
  [-63.6,3,-120.71,8,109.9,.57],[-79.38,3,-122.84,8,109.9,.57],
  [-76.78,3,-125.98,8,109.9,.57],[-56.2,3,-91.03,8,109.9,.57],
  [-36.25,3,-90.17,8,109.9,.57],[-100.19,3,-128.28,8,109.9,.57],
]

// Use the avatar for attenuation and the camera for stereo direction. Zooming the
// camera through a doorway should not change the room tone or the player's footsteps.
class Listener {
  readonly pos=vec()
  readonly right=vec(1,0,0)
  pan(x:number,z:number){
    const u=x-this.pos.x,v=z-this.pos.z
    return (this.right.x*u+this.right.z*v)/(1.5+hypot(u,v))
  }
}

// Many tiny impacts share one sparse texture. Only drops close to the listener
// need individual voices. The three loops are created on the first rainy frame.
class Drizzle {
  private readonly rain:GainNode
  private readonly mist:Layer
  private readonly taps:Layer[]
  private nextProbe=0
  private nextDrop=0
  private nextLeaves=0
  private covered=false
  private edge=0
  private atEave=false
  private active=false
  constructor(private city:City,private ear:Listener,private s:Synth,private field?:Recordings){
    const rng=random(41784),buffer=s.c.createBuffer(1,79717,16000)
    const samples=buffer.getChannelData(0)
    for(let i=0;i<485;i++){
      const start=Math.floor(rng()*samples.length),width=82+296*rng()**2,level=.18+.82*rng()**3
      for(let j=0;j<width;j++){
        const envelope=min(1,j/13)*(1-j/width)**3
        samples[(start+j)%samples.length]+=(2*rng()-1)*level*envelope
      }
    }
    this.rain=bus(s.outdoors,0)
    this.mist=new Layer(this.rain,s.noise,1610,.92,2.47)
    this.taps=[new Layer(this.rain,buffer,2920,.87,.17),new Layer(this.rain,buffer,3610,1.03,2.12)]
  }
  private probe(){
    const {x,y,z}=this.ear.pos
    const roof=(u:number,v:number)=>this.city.space.ceiling(u,v,y+1.12,.08)<y+14
    this.covered=roof(x,z)
    // Sample both sides of the eave. Keep runoff on the same world edge as the
    // player walks from the roofed gallery out into the rain.
    let dx=0,dz=0
    for(let i=0;i<8;i++){
      const u=cos(TAU*i/8),v=sin(TAU*i/8)
      if(roof(x+u*2.48,z+v*2.48)!==this.covered){dx+=u;dz+=v}
    }
    this.edge=this.ear.pan(x+dx*2.5,z+dz*2.5)
    this.atEave=abs(dx)+abs(dz)>.12
  }
  update(amount:number,now:number,t:number,state:AudioState,canopy:number,leafSide:number,gust:number){
    if(!amount){
      if(this.active){
        ease(this.rain.gain,0,now,.146)
        this.field?.loop('campus/runoff',this.s.outdoors,now,0,1)
        this.field?.loop('campus/cabin',this.s.master,now,0,1)
        this.field?.loop('nature/rain',this.s.outdoors,now,0,1)
      }
      this.active=false
      this.covered=false
      return
    }
    if(!this.active){
      this.active=true
      this.nextProbe=now
      this.nextDrop=now+.52+rand()*.71
      this.nextLeaves=now+.33+rand()*1.27
    }
    if(now>=this.nextProbe){this.probe();this.nextProbe=now+.239}
    const s=this.s,inside=state.indoors,car=!!state.car&&state.car!=='cycle'&&state.car!=='boat'
    const roof=this.covered||inside||car
    const swell=.9+.12*gust+.076*sin(.87*t)+.038*cos(2.1*t)
    const level=amount*(1-.11*state.night)*(1-.09*state.music)
    const recorded=this.field?.loop('nature/rain',s.outdoors,now,level*(car?.054:roof?.129:.202),1,this.edge*.18,roof?1720:12800)
    this.field?.loop('campus/cabin',s.master,now,car?level*.158:0,.983+.028*gust,0,3980+gust*1190)
    this.field?.loop('campus/runoff',s.outdoors,now,car?0:level*(this.atEave?.136:roof?.08:.021),.972+.044*gust,this.edge*.81,roof?6420:9500)
    const texture=recorded?.31:1
    ease(this.rain.gain,level,now,.278)
    this.mist.set(now,(roof?.022:.038)*swell*texture,roof?914:1490+310*gust,.28*this.edge,.21)
    for(let i=0;i<2;i++){
      const patter=.86+.11*sin(1.92*t+2.4*i)+.075*sin(4.7*t+1.74*i)
      const hz=(car?690:roof?1095:2530)+i*(roof?386:840)+gust*260
      this.taps[i].set(now,(roof?.173:.132)*texture*patter*gust**.29,hz,(i?.59:-.59)+this.edge*.22,.18)
    }
    if(now>=this.nextDrop&&!car){
      const p=abs(this.edge)>.24?this.edge:rand()*1.44-.72
      const out=stereo(this.rain,p),f=590+rand()**2*817
      const k=(.68+rand()*.32)*(roof?1.18:.87)
      const type=roof&&!this.atEave?'roof':this.atEave?'eave':'drop'
      if(!this.field?.detail(type,out,now+.008,.105*k,.912+rand()*.23)){
        s.puff(out,now+.008,2200,.083,.064*k,1.18,.002,1340)
        s.tone(out,now+.014,f,f*(1.27+rand()*.19),.135,.014*k,.004,'sine',.54)
      }else if(rand()<.33)this.field.detail('drop',out,now+.115+rand()*.144,.058*k,1.156)
      this.nextDrop=now+(.54+rand()*1.66)*(1.37-.59*amount)*(roof?.82:1)
    }
    if(now>=this.nextLeaves&&canopy>.18&&!inside&&!car){
      const out=stereo(this.rain,abs(leafSide)>.16?leafSide:rand()*1.6-.8)
      if(this.field?.detail('eave',out,now+.013,.091*canopy,1.31)){
        this.field.detail('eave',out,now+.113+rand()*.17,.067*canopy,1.126)
      }else for(let i=0;i<4;i++){
        s.puff(out,now+.017+i*.074+rand()*.046,2280+rand()*1510,.172,.055*canopy,1.43,.013,1280)
      }
      this.nextLeaves=now+1.88+rand()*3.36
    }
  }
}

class Environment {
  readonly ear=new Listener()
  sill?:Pt
  private below=false
  private nextBubble=0
  private drizzle?:Drizzle
  private wind:Layer
  private leaves:Layer[]
  private water:Layer
  private foam:Layer
  private falls:Layer
  private kitchen:Layer
  private traffic:Layer
  private tyres:Layer
  private patrol:Layer
  private partner?:Layer
  private rotor:Layer
  private vent:Layer
  private readonly history=new WeakMap<Body,{x:number;z:number;time:number}>()
  private passing?:Body
  private carProbe=0
  private screened=false
  private readonly carPoint=vec()
  private nearWater=0
  private shoreX=0
  private shoreZ=0
  private distanceToRoad=100
  private covered=false
  private shelter=false
  private rooms:RoomSound
  private nextProbe=0
  private nextBird=1.22
  private nextRipple=.57
  private nextLeaf=2.7
  private nextDrip=1.3
  private nextInsect=.7
  private nextFlutter=0

  constructor(private city:City,private actor:Listener,private s:Synth,private recordings?:Recordings){
    const to=s.outdoors,n=s.noise
    this.rooms=new RoomSound(city,actor,s,recordings)
    this.wind=new Layer(to,n,370,0,.21)
    this.leaves=[new Layer(to,n,1670,.86,.63),new Layer(to,n,2000,.94,1.73)]
    this.water=new Layer(to,n,817,.94,1.31)
    this.foam=new Layer(to,n,1480,.78,2.2)
    this.falls=new Layer(to,n,431,0,2.6)
    this.kitchen=new Layer(to,n,2510,1,1.52)
    this.traffic=new Layer(to,s.motor,31)
    this.tyres=new Layer(to,n,540,.82,.43)
    this.patrol=new Layer(to,s.soft,523)
    this.rotor=new Layer(to,s.soft,98)
    this.vent=new Layer(to,n,340,1.52,1.97)
  }
  private isWater(x:number,z:number){
    for(const body of this.city.space.near(x,z)){
      if(body.solid&&body.active&&body.bottom<=WATER+.05&&body.top>=WATER&&body.contains(x,z))return false
    }
    return true
  }
  private probe(){
    const {x,y,z}=this.ear.pos
    this.covered=y<WATER+1.84&&this.city.space.ceiling(x,z,y+.59)<y+7
    this.shelter=this.city.space.ceiling(x,z,y+1.12,.08)<y+14
    // Sample actual shore geometry. A bridge deck has water underneath it, a quay does not.
    let wet=0,shoreX=0,shoreZ=0
    if(this.isWater(x,z))wet=1
    else for(let i=0;i<8;i++){
      const dx=cos(i*TAU/8),dz=sin(i*TAU/8)
      for(const r of [4,10,18])if(this.isWater(x+dx*r,z+dz*r)){
        const q=(22-r)/74
        wet+=q;shoreX+=q*dx;shoreZ+=q*dz
        break
      }
    }
    this.shoreX=shoreX;this.shoreZ=shoreZ
    this.nearWater=sat(wet)*(1-smooth(0,14,y))
    this.distanceToRoad=100
    for(const {points,loop} of this.city.roads){
      for(let i=loop?0:1;i<points.length;i++){
        const [ax,az]=points[i], [bx,bz]=points[i===0?points.length-1:i-1]
        const dx=ax-bx,dz=az-bz
        const u=sat(((x-bx)*dx+(z-bz)*dz)/(dx*dx+dz*dz||1))
        this.distanceToRoad=min(this.distanceToRoad,hypot(x-bx-dx*u,y,z-bz-dz*u))
      }
    }
  }
  private cars(now:number,state:AudioState,action?:ActionFrame){
    const {x,y,z}=this.ear.pos
    let loudest=0,pan=0,speed=0,car:Body|undefined
    for(const b of this.city.space.dynamic){
      if(!b.active||b.feature!=='vehicle')continue
      const dist=hypot(b.x-x,b.z-z,b.bottom-y)
      const prev=this.history.get(b)
      if(!prev){this.history.set(b,{x:b.x,z:b.z,time:now});continue}
      const dt=max(.01,now-prev.time)
      const vx=(b.x-prev.x)/dt,vz=(b.z-prev.z)/dt
      prev.x=b.x;prev.z=b.z;prev.time=now
      const v=hypot(vx,vz)
      if(v<.45||v>45||dist>44||(state.car&&dist<2.55))continue
      const vol=(.2+.8*sat(v/9))*range(dist,44)/(1+(dist/11)**2)
      if(vol<=loudest)continue
      loudest=vol;speed=v;car=b
      pan=this.ear.pan(b.x,b.z)
    }
    // Only trace the dominant engine, at most once per scenery probe.
    // A wall damps upper frequencies. Direction never changes motor pitch.
    if(car&&(car!==this.passing||now>=this.carProbe)){
      this.carProbe=now+.24
      this.screened=occluded(this.city,this.ear.pos,this.carPoint.set(car.x,car.bottom,car.z),.83)
    }
    this.passing=car
    const blocked=car&&this.screened
    if(blocked){loudest*=.31;pan*=.58}
    const roads=range(this.distanceToRoad,55)*(.84-.41*state.night)
    const live=this.recordings?.loop('cars/rumble',this.s.outdoors,now,.166*loudest,
      .86+speed*.037,pan,blocked?590:1730,'passing')
    this.traffic.set(now,(live?.012:.061)*loudest,31+speed*2.1,pan,.106)
    const wet=sat(state.wetness??state.rain??0)
    this.tyres.set(now,(.093+.039*wet)*loudest+.048*roads,490+speed*(41+26*wet),pan*.78,.15)
    // Two fixed siren voices. Weight the stereo centres by acoustic power
    // so one nearby car is not pulled across the road by distant traffic.
    let a=0,b=0,left=0,right=0
    if(state.stars&&action?.sirens.size){
      for(const [id,p] of action.sirens){
        const d=hypot(p.x-x,p.y-y,p.z-z)
        if(!(d<105))continue
        const power=(range(d,105)/(1+(d/31)**2))**2,side=this.ear.pan(p.x,p.z)
        if((id.charCodeAt(id.length-1)&1)===1){a+=power;left+=side*power}
        else{b+=power;right+=side*power}
      }
      if(b&&!this.partner)this.partner=new Layer(this.s.outdoors,this.s.reed,655)
    }
    const power=Math.sqrt(a+b)
    if(action)action.pressure=state.stars?.69*(action.pressure??0)+.31*sat(power*.78):0
    // Keep a fixed headroom budget as more patrols join. A broad sustained
    // sweep and a shorter reply remain independent of vehicle velocity.
    const level=(.035+.004*state.stars)*(1-.61*(action?.escape??0))/max(1,power)
    this.patrol.set(now,level*Math.sqrt(a),601+149*sin(now*3.65),a?left/a:0,.079)
    this.partner?.set(now,.86*level*Math.sqrt(b),702+169*sin(now*6.41+.52),b?right/b:0,.064)
  }
  private machinery(now:number,t:number,night:number){
    const {x,y,z}=this.ear.pos
    let gain=0,side=0,hz=98
    for(const [u,v,w,r,f,level] of utilities){
      if(abs(x-u)>r||abs(z-w)>r)continue
      const q=range(hypot(x-u,y-v,z-w),r)*level
      if(q>gain){gain=q;side=this.ear.pan(u,w);hz=f}
    }
    const pressure=.83+.11*sin(.72*t)+.06*sin(.31*t+.68)
    const power=gain*pressure*(1-.16*night)
    this.rotor.set(now,.013*power,hz*(.99+.013*pressure),side*.82,.26)
    this.vent.set(now,.126*power,155+hz*1.62+61*sin(.53*t),side*.64,.22)
  }
  alarm(name:string,at:T.Vector3,force=1){
    const s=this.s,now=s.c.currentTime
    if(now<this.nextFlutter)return
    const radius=name==='horn'||name==='boatHorn'?6+12*force:name==='bell'?12:
      name==='splash'?5:name==='bump'?6:name==='carBlast'?23:name==='gearBlast'?18:primaryCue(name)?10:0
    if(!radius)return
    for(const {kind,pos:[x,y,z]} of this.city.particles){
      if(kind!=='birds'||hypot(x-at.x,y-at.y,z-at.z)>radius)continue
      const ear=this.ear.pos,k=range(hypot(x-ear.x,y-ear.y,z-ear.z),34)
      if(!k)continue
      const side=this.ear.pan(x,z)
      const flap=stereo(s.outdoors,side)
      if(this.recordings?.detail('flap',flap,now+.047,.238*k,.95)){
        this.recordings.detail('flap',flap,now+.254,.137*k,1.093)
      }else for(let i=0;i<7;i++){
        s.puff(flap,now+.086+i*.128+rand()*.017,575+rand()*355,.186,(.23-.021*i)*k,.95,.032,1640)
      }
      this.bird(now+.19,side,.85*k)
      this.nextFlutter=now+5
      this.nextBird=now+3.2
      break
    }
  }
  private bird(now:number,pan:number,gain:number){
    const s=this.s,src=stereo(s.outdoors,pan)
    const call=rand()
    const f=(call<.46?1730:2250)*(.91+rand()*.23)
    const notes=call<.46
      ? [[0,1,1.29,.176],[.164,1.23,1.02,.22],[.386,.87,1.14,.17]]
      : call<.78?[[0,.84,1.32,.128],[.129,.95,1.36,.142],[.48,1.18,.74,.232]]
      : [[0,.96,1.31,.257],[.276,1.02,.71,.157]]
    for(const [delay,a,b,dur] of notes){
      const t=now+delay,k=(.021+rand()*.012)*gain
      const o=s.tone(src,t,a*f,b*f,dur,k,dur*.24,'sine',.65)
      o.frequency.exponentialRampToValueAtTime(f*b*.923,t+dur*.92)
      s.tone(src,t,a*f*2,b*f*2,dur*.85,k*.096,dur*.21)
      s.puff(src,t,f,dur*.82,.017*gain,6,dur*.29)
    }
  }
  update(now:number,t:number,state:AudioState,portal?:DoorView,diveDepth=0,action?:ActionFrame){
    // The camera can pass through a door before the actor. Keep room
    // sounds on the actor and project only the outdoor bed to the street.
    this.ear.pos.copy(this.actor.pos)
    this.ear.right.copy(this.actor.right)
    const sill=state.indoors?streetListener(this.ear.pos,this.ear.right):undefined
    if(sill!==this.sill)this.nextProbe=0
    this.sill=sill
    const s=this.s,{x,y,z}=this.ear.pos
    if(now>=this.nextProbe){this.probe();this.nextProbe=now+.225}
    const {night,indoors,swimming}=state
    const bridge=this.covered&&swimming
    const dive=swimming?smooth(.064,.54,diveDepth):0
    this.rooms.update(now,state,bridge,this.shelter,portal,this.ear,dive)
    const bamboo=range(hypot((x-21)*.71,(z-132)*1.17),75)
    const hill=range(hypot(x+174,z+105),76)
    let foliage=0,panLeaf=0,steam=0,panSteam=0,fountain=0,panWater=0,bird=0,birdPan=0
    for(const {kind,pos:[u,v,w],size} of this.city.particles){
      const distance=hypot(u-x,v-y,w-z)
      if(kind==='leaves'||kind==='petals'){
        const q=range(distance,size+14)
        if(q>foliage){foliage=q;panLeaf=this.ear.pan(u,w)}
      }
      if(kind==='birds'){
        const q=range(distance,52+size)
        if(q>bird){bird=q;birdPan=this.ear.pan(u,w)}
      }
      if(kind==='fountain'){
        const q=range(distance,size+14)
        if(q>fountain){fountain=q;panWater=this.ear.pan(u,w)}
      }
      if(kind==='steam'){
        const q=range(distance,size+7)
        if(q>steam){steam=q;panSteam=this.ear.pan(u,w)}
      }
    }
    const canopy=max(bamboo,hill*.93,foliage*.77)
    const wind=sat(state.windStrength??.55)
    const gust=(.63+.195*sin(.51*t)+.115*sin(t*1.17+.62)+.06*sin(.49*x+.32*z-2*t))*(.56+.8*wind)
    const rain=sat(state.rain??this.city.studio?.u?.rain?.value??0)
    const field=this.recordings
    const air=field?.loop('nature/wind',s.outdoors,now,(.049+.117*canopy+.082*smooth(5,36,y))*(.81+.36*gust),.952+.073*gust,panLeaf*.32)
    const flock=field?.loop('nature/birds',s.outdoors,now,(.034+.084*max(bird,canopy))*(1-smooth(.08,.71,night))*(1-.7*rain),1,birdPan*.58)
    if(rain&&!this.drizzle)this.drizzle=new Drizzle(this.city,this.ear,s,field)
    this.drizzle?.update(rain,now,t,state,canopy,panLeaf,gust)
    if(field)field.wetness=indoors?0:sat(state.wetness??rain)*(this.shelter?.16:1)
    // After rain the open field dries first. Water still falls from leaves
    // and eaves in sparse individual drops until the surface film recedes.
    const damp=sat(state.wetness??0)
    if(field&&rain<.07&&damp>.32&&now>=this.nextDrip&&!indoors&&!state.car&&(canopy>.27||this.shelter)){
      const side=foliage>.16?panLeaf:rand()*1.56-.78
      const out=stereo(s.outdoors,side)
      field.detail(this.shelter?'eave':'drop',out,now+.02,.093*damp,.927+rand()*.27)
      if(rand()<.38)field.detail('drop',out,now+.184+rand()*.24,.057*damp,1.179)
      this.nextDrip=now+(1.52+rand()*4.68)/damp
    }
    const high=smooth(2,29,y)
    this.wind.set(now,(air?.27:1)*(.098+.09*high)*(.69+.58*gust)*(1-.32*night),310+270*gust+high*170,.22*sin(.38*t),.32)
    for(let i=0;i<2;i++){
      const pulse=.63+.21*sin(1.13*t+2.25*i)+.095*sin(2.72*t+3*i)+.065*sin(6.1*t+1.4*i)
      this.leaves[i].set(now,(air?.36:1)*(.026+.138*canopy)*pulse*gust,1020+1380*pulse,(i?.61:-.61)+.34*foliage*panLeaf,.154)
    }
    const lake=swimming?1:this.nearWater
    if(lake>fountain)panWater=this.ear.pan(x+this.shoreX*18,z+this.shoreZ*18)
    const lap=.69+.19*sin(.91*t)+.119*sin(1.73*t+.52)
    const waves=field?.loop('nature/waves',s.outdoors,now,.195*lake+.176*fountain,.985+.027*lap-.29*dive,panWater*.66)
    if(dive>.36&&!this.below){
      this.below=true
      this.nextBubble=now+.079
    }else if(this.below&&dive<.1){
      this.below=false
      if(swimming)field?.detail('bubble',s.fx,now+.027,.095,1.32)
    }
    if(this.below&&field&&now>=this.nextBubble){
      const submerged=stereo(s.fx,rand()*.88-.44)
      field.detail('bubble',submerged,now+.008,.076*dive,.59+rand()*.25)
      field.detail('bubble',submerged,now+.141,.051*dive,.89+rand()*.26)
      this.nextBubble=now+1.34+rand()*1.93
    }
    this.water.set(now,(waves?.24:1)*(.136*lake+.18*fountain)*lap,464+563*lap+574*fountain,panWater*.72+.17*sin(.68*t))
    const waterfall=hypot(x-132,(y-1)*.76,z+110),side=this.ear.pan(132,-110)
    const rush=range(waterfall,83)*(.58+.42*range(waterfall,29))
    const spray=field?.loop('nature/fall',s.outdoors,now,.422*rush,.966+.036*gust,side*.66)
    this.falls.set(now,(spray?.072:.395)*rush*(.915+.14*gust),298+287*rush,side*.63,.23)
    this.foam.set(now,(spray?.045:.184)*rush*(.89+.15*lap),866+1770*rush,side*.83,.24)
    this.kitchen.set(now,.066*steam*(.7+.41*lap),2100+440*gust,panSteam*.68)
    this.cars(now,state,action)
    this.machinery(now,t,night)

    if(!flock&&now>=this.nextBird&&night<.63){
      const pan=bird>.15&&rand()<.73?birdPan:(rand()-.5)*1.53
      this.bird(now+.017,pan,(.45+.42*max(canopy,bird))*(1-night)*(1-.48*rain))
      this.nextBird=now+3.2+rand()*6.8-1.68*max(canopy,bird)+rain*3.7
    }
    if(now>=this.nextInsect&&night>.25){
      const to=stereo(s.outdoors,rand()*1.7-.85),f=3110+rand()*890
      for(let i=0;i<3;i++)for(let j=0;j<3;j++){
        s.tone(to,now+.25*i+.046*j,f,f*1.024,.07,night*(.005+.007*canopy)*(1-.53*rain),.013)
      }
      this.nextInsect=now+1.49+rand()*3.9
    }
    if(now>=this.nextRipple&&max(lake,fountain)>.11){
      const to=stereo(s.outdoors,abs(panWater)>.12?panWater:rand()*1.63-.815)
      const k=max(lake,fountain)
      if(field?.detail('drop',to,now+.01,.117*k,.83+rand()*.34)){
        if(rand()<.57)field.detail('bubble',to,now+.082+rand()*.203,.044*k,1.14+rand()*.53)
      }else for(let i=0;i<4;i++){
        const f=585+rand()**2*850
        s.tone(to,now+.04+i*.085+rand()*.039,f,f*(1.16+rand()*.28),.09+rand()*.086,.012*k,.008)
      }
      this.nextRipple=now+.71+rand()*2.45
    }
    if(now>=this.nextLeaf&&canopy>.34){
      const to=stereo(s.outdoors,rand()<.5?-.72:.72)
      for(let i=0;i<6;i++)s.puff(to,now+.017+rand()*.47,1730+rand()*1620,.173,.07*canopy,1.2,.032)
      if(bamboo>.62&&!field?.detail('bamboo',to,now+.074,.098*bamboo,.941+rand()*.104)){
        s.tone(to,now+.23,587,546,.194,.032,.006,s.soft)
        s.tone(to,now+.392,429,419,.251,.024,.006,s.soft)
      }
      this.nextLeaf=now+3.8+rand()*5.9
    }
  }
}

class Transport {
  private engine:Layer
  private intake:Layer
  private tread:Layer
  private boost?:{left:Layer;right:Layer;spin:Layer}
  private boosting=false
  private nextChain=0
  private lastSpeed=0
  constructor(private s:Synth,private recordings?:Recordings){
    this.engine=new Layer(s.fx,s.motor,27)
    this.intake=new Layer(s.fx,s.noise,215,1.65,.91)
    this.tread=new Layer(s.fx,s.noise,753,.87,1.15)
  }
  release(now:number){
    if(!this.boosting||!this.boost)return
    this.boosting=false
    this.boost.left.set(now,0,370,-.56,.052)
    this.boost.right.set(now,0,490,.56,.052)
    this.boost.spin.set(now,0,193,0,.055)
  }
  private surge(now:number,amount:number,speed:number){
    if(amount<=.001){this.release(now);return}
    const s=this.s
    // Distinct offsets let the rush open towards both edges of the stereo
    // field while leaving the centre free for the car and the gear changes.
    this.boost??={
      left:new Layer(s.fx,s.noise,625,1.1,.39),
      right:new Layer(s.fx,s.noise,770,1.17,1.68),
      spin:new Layer(s.fx,s.soft,214)
    }
    this.boosting=true
    const v=sat(speed/32)
    const air=amount*(.103+.114*v)*(.97+.05*sin(now*9.8)+.057*sin(now*21.7))
    const tone=367+530*amount+460*v
    const pan=.28+amount*.33
    this.boost.left.set(now,air,tone+71*sin(now*8.53),-pan,.048)
    this.boost.right.set(now,air*.91,1.18*tone+83*cos(now*9.14),pan,.049)
    this.boost.spin.set(now,amount*(.014+.012*v),198+243*amount+198*v+5*sin(now*13),0,.073)
  }
  update(now:number,state:AudioState,action?:ActionFrame){
    const {car}=state,boat=car==='boat',cycle=car==='cycle'
    const still=action?.driving&&action.stalled
    const touching=!action?.driving||action.wheels
    const boost=car&&!boat&&!cycle&&!still?sat(state.boost??0):0
    const speed=abs(state.speed),v=car?sat(speed/(cycle?8:boat?13:21)):0
    const power=car&&!cycle&&!still?1:0
    const rev=boat?29+v*40:(car==='mini'?32:26)+speed*3.31
      -10*smooth(7,8,speed)-11*smooth(13,14,speed)
    const throttle=sat((speed-this.lastSpeed)*2.81)
    this.lastSpeed=speed
    const rpm=clamp(rev+throttle*7+boost*7.5+.59*sin(now*12.7)+.33*sin(now*17),23,109+16*boost)
    const sampled=this.recordings?.engine(this.s.fx,now,still?'':car,speed,rpm,throttle,boost)
    this.engine.set(now,(sampled?.13:1)*power*(.054+.046*v+.027*throttle+.026*boost),rpm,0,.089)
    this.intake.set(now,(sampled?.31:1)*power*(.072+.135*v+.07*boost),rpm*(boat?3.4:4.9),-.08,.096)
    const wet=sat(state.wetness??state.rain??0)
    const tread=cycle ? .088+.038*wet : boat ? .207 : action?.driving ? .112+.031*wet : .18+.064*wet
    this.tread.set(now,touching?v*tread:0,boat?1130+v*600:484+v*(674+510*wet),.073,touching?.11:.037)
    this.surge(now,boost,speed)
    if(cycle&&speed>.71&&now>=this.nextChain){
      this.s.puff(this.s.fx,now+.004,1890+rand()*377,.053,.091,1.34,.002,1180)
      this.nextChain=now+.055+.135*(1-v)
    }
  }
}

export class Soundscape {
  portal?:DoorView
  private indoors=false
  action?:ActionFrame
  private actionSounds?:ActionSounds
  resetAction(){
    this.actionSounds?.pause()
    if(this.pending.length)this.pending=this.pending.filter(([name])=>!actionCue(name))
  }
  // Optional receiver runs on the same audio clock and master gain as
  // other music. A media element must pause immediately even though the
  // context itself waits for the short world fade before suspending.
  radio?:{
    mix(s:Synth,score:Score,now:number,state:AudioState,level:number,frame?:ActionFrame,bank?:Recordings):number
    prime?(s:Synth):void
    pause():void
  }
  primeRadio(){
    if(this.ctx&&!this.paused&&!this.unavailable)this.radio?.prime?.(this.mixer())
  }
  private accentAt=-10
  private accentDepth=0
  private duck(now:number){
    const end=.49+.27*smooth(.4,.65,this.accentDepth)
    return this.accentDepth*(1-smooth(.095,end,now-this.accentAt))
  }
  private accent(depth:number){
    const now=this.ctx!.currentTime
    // A follow-up scrape or horn must not cancel an ongoing crash accent.
    if(depth>0&&depth>=this.duck(now)){
      this.accentAt=now
      this.accentDepth=depth
    }
  }
  private readonly ear=new Listener()
  private recordings?:Recordings
  private ctx?:AudioContext
  private sound?:Synth
  private events?:Events
  private score?:Score
  private environment?:Environment
  private transport?:Transport
  private nextMix=0
  private nextScene=0
  private paused=false
  private resumed=false
  private sleepTimer?:number
  private unavailable=false
  private volume=0
  private swing=0
  private pending:[string,T.Vector3|undefined,number|undefined][]=[]
  constructor(private city:City){}

  unlock=()=>{
    if(this.unavailable||typeof AudioContext==='undefined')return
    try{
      this.ctx??=new AudioContext({latencyHint:'interactive'})
      this.recordings??=new Recordings(this.ctx)
      if(!this.paused)this.wake()
    }catch{this.unavailable=true} // Sound is optional on devices without an audio output.
  }
  private wake(){
    window.clearTimeout(this.sleepTimer)
    if(this.ctx?.state==='suspended')void this.ctx.resume().catch(()=>{})
  }
  private rest(){
    const c=this.ctx
    if(!c||'startRendering' in c)return
    window.clearTimeout(this.sleepTimer)
    // Let the final fade finish before suspending the render thread and the score clock.
    this.sleepTimer=window.setTimeout(()=>{
      if(this.paused&&c.state==='running'){
        void c.suspend().then(()=>{if(!this.paused)this.wake()}).catch(()=>{})
      }
    },210)
  }
  private mixer(){
    if(!this.sound){
      // No graph is allocated before an actual user gesture.
      const s=this.sound=new Synth(this.ctx!)
      this.score=new Score(s)
      this.events=new Events(s,this.recordings)
      this.environment=new Environment(this.city,this.ear,s,this.recordings)
      this.transport=new Transport(s,this.recordings)
    }
    return this.sound
  }
  mute=(paused:boolean)=>{
    if(this.paused===paused)return
    this.paused=paused
    if(paused){
      this.radio?.pause()
      this.actionSounds?.pause()
      this.pending.length=0
      this.recordings?.clearPending()
      this.events?.stopAllLoads()
      this.events?.vehicles.pause()
      const s=this.sound
      if(s){
        this.transport?.release(s.c.currentTime)
        ease(s.master.gain,0,s.c.currentTime,.012)
      }
      this.rest()
    }else{
      this.wake()
      // Read the current sliders on the next frame before restoring the world mix.
      this.resumed=true
    }
    this.nextMix=this.nextScene=0
  }
  cue=(name:string,p?:T.Vector3,value?:number)=>{
    if(!this.ctx)return
    if(name==='carBurnStop'||(name==='carBlast'&&p)){
      if(this.pending.length)this.pending=this.pending.filter(([key,origin])=>
        key!=='carBurn'||!!(p&&origin&&p.distanceToSquared(origin)>.15**2))
      if(name==='carBurnStop'||this.paused||!this.volume)this.events?.vehicles.stop(p)
      if(name==='carBurnStop')return
    }
    if(name==='gearLoadStop'){
      if(this.pending.length)this.pending=this.pending.filter(([key,origin])=>origin!==p||!playerLoadCue(key))
      this.events?.stopPlayerLoad(p)
      return
    }
    if(this.paused){
      if(name!=='shutter'||document.hidden||!document.hasFocus())return
      const volume=sat(value??this.volume)
      if(!volume)return
      this.wake()
      const s=this.mixer()
      s.feedback.gain.setValueAtTime(volume,s.c.currentTime)
      this.events!.trigger(name,0,0,1,s.feedback)
      this.rest()
      return
    }
    if(!this.events||this.resumed){
      // A step and the latch can share the first gesture after a garage menu.
      const tracked=name==='carBurn'||name==='carBlast'||playerLoadCue(name)
      if(this.pending.length<12)this.pending.push([name,tracked?p:p?.clone(),value])
      return
    }
    if(!this.volume){
      if(name==='carBurn'&&p)this.events.vehicles.remember(p,value??1)
      return
    }
    if(actionCue(name)){
      if(name==='flight:bump')this.accent(.58*sat(value??1))
      if(this.recordings){
        this.actionSounds??=new ActionSounds(this.sound!,this.recordings)
        this.actionSounds.trigger(name,p,value??1,this.ear,this.city)
      }
      return
    }
    // A garage spawn can move the avatar before the next listener transform.
    if(name==='carIn'||name==='cycleIn'||name==='boatIn')p=undefined
    if(name==='doorLatch'&&p&&p.distanceToSquared(this.ear.pos)>36)p=undefined
    const source=p??this.ear.pos
    let distance=p?this.ear.pos.distanceTo(p):0
    let pan=p?this.ear.pan(p.x,p.z):0
    // When looking back at the street from inside, footsteps and horns
    // reach the room through the actual opening. Never measure that path
    // with the vertical offset between the city and an instanced floor.
    const exterior=p&&this.indoors&&(name.startsWith('npc')||name==='horn'||name==='bell'||
      name==='cycleBell'||name==='boatHorn'||name==='swim'||name==='splash')&&!this.city.inside?.(p)
    const sill=exterior?this.environment?.sill:undefined
    if(sill&&p){
      const ear=this.ear.pos
      distance=hypot(sill[0]-ear.x,sill[1]-ear.y,sill[2]-ear.z)+this.environment!.ear.pos.distanceTo(p)
      pan=this.ear.pan(sill[0],sill[2])
    }
    const blast=name==='gearBlast'||name.startsWith('gearBlast:')
    if(p)this.environment?.alarm(name,p,value)
    if(name==='horn'&&(value??1)>=.75&&distance<5){
      this.accent(.27)
    }else if(name==='bump'||name==='fender'||name==='hullContact'||name==='carBreak'){
      const weight=sat(value??1)
      this.accent((.105*weight+.55*smooth(.35,.94,weight))*range(distance,17))
    }else if(name==='streetContact'||name==='scrape'||name==='cycleContact'||name==='suspension'){
      this.accent((.09+.17*sat(value??1))*range(distance,14))
    }else if(name==='punchHit'||name==='punchHeavy'||name==='guardImpact'||name==='playerHit'||
      name==='kickHit'||name==='palmHit'||name==='pushHit'){
      this.accent(.17*range(distance,12))
    }
    if(name==='carBlast'&&distance<45){
      this.accent(.62*range(distance,45))
    }else if((blast||primaryCue(name))&&distance<22){
      this.accent((blast?.385:.221)*range(distance,22)*(.56+.44*sat(value??1)))
    }
    const isFloor=name==='solePivot'||name==='land'||name==='jump'
    let surface='stone'
    if((blast||name.startsWith('relicTouch'))&&!name.includes(':')&&p){
      surface=contactSurface(this.city,p,WATER)
    }else if(isFloor){
      const {x,y,z}=source
      const floor=this.city.space.ground(x,z,y+.32)
      surface=name==='jump'&&floor.body?.feature==='vehicle'?'vehicle':floor.height<WATER-.025?'water':
        footMaterial(this.city,source,floor.body?.surface??'stone')
    }else if(name.startsWith('step:')||name.startsWith('npcStep:')){
      const n=name.indexOf(':')+1
      name=name.slice(0,n)+footMaterial(this.city,source,name.slice(n))
    }else if(name==='door'){
      // Only the handle is immediate. DoorSound follows the leaf through
      // movement, reversals and automatic closure at the real jamb.
      surface='handle'
    }
    const low=isFloor||name.startsWith('npcStep:')||name.startsWith('prop')
    const gear=equipmentCue(name)
    const blocked=sill?!(this.portal?.inside&&this.portal.fraction>.29):distance>2.2&&distance<(gear?60:40)&&name!=='door'&&
      occluded(this.city,this.ear.pos,source,playerLoadCue(name)?1.17:gear?0:low?.15:.86)
    this.events.trigger(name,distance,pan,value,
      name.startsWith('dial')?this.sound!.master:exterior?this.sound!.outdoors:undefined,surface,blocked,p)
  }
  update(_dt:number,t:number,camera:T.Camera,person:Person,state:AudioState){
    if(!this.ctx||this.paused||this.unavailable)return
    this.ear.pos.copy(person.pos)
    this.ear.right.set(1,0,0).applyQuaternion(camera.quaternion)
    const now=this.ctx.currentTime
    if(now<this.nextMix)return
    this.nextMix=now+.041
    const s=this.mixer()
    if(this.volume>0&&state.volume<=0){
      this.events?.stopAllLoads()
      this.actionSounds?.pause()
    }
    this.events!.pruneLoads(now)
    this.indoors=state.indoors
    this.events!.water?.(now,state.swimming,person.motion?.diveDepth??0)
    this.volume=sat(state.volume)
    this.events!.vehicles.update(t,this.ear,this.city,!!this.volume)
    ease(s.master.gain,this.volume,now,.034)
    const duck=this.duck(now)
    const level=sat(state.music)*(1-.068*min(state.stars,3))*(1-duck)
    const music=level*(this.radio?.mix(s,this.score!,now,state,level,this.action,this.recordings)??1)
    if(this.resumed){
      s.music.gain.setValueAtTime(music,now)
      this.resumed=false
    }else ease(s.music.gain,music,now,duck>.4&&now-this.accentAt<.12?.016:.112)
    for(const event of this.pending)this.cue(...event)
    this.pending.length=0
    if(!this.volume){this.transport!.release(now);return}
    // Motion.slope crosses zero when the seat passes the bottom of its actual swing.
    const angle=person.motion?.state==='swing'?person.motion.slope??0:0
    if(angle*this.swing<0)this.cue('swing',person.pos,.64)
    this.swing=angle
    if((this.action?.mode||this.action?.sky||this.action?.driving)&&this.recordings)this.actionSounds??=new ActionSounds(s,this.recordings)
    this.actionSounds?.update(now,this.action,state.indoors?this.environment!.ear??this.ear:this.ear,sat(state.wetness??state.rain??0))
    if(music>0)this.score!.update(now,state.night,this.action,this.recordings)
    this.transport!.update(now,state,this.action)
    if(now>=this.nextScene){
      this.environment!.update(now,t,state,this.portal,person.motion?.diveDepth??0,this.action)
      this.nextScene=now+.087
    }
  }
}
