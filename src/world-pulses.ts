import type * as T from 'three'
import type {City} from './city'
import {WATER} from './render'
import {abs,atan2,clamp,cos,max,min,random,sin,smooth,TAU,vec} from './math'
import {Mark,PulseDraw} from './world-pulse-draw'
import {GroundDust} from './world-pulse-dust'
import {media,medium,paintPatch,type PaintPatch,type PulseSurface} from './world-pulse-surface'
import {wideImpact} from './gear-profile'

// The game's animation, sound and prop reactions share one cue time.
export function effectDelay(a:T.Vector3,b:T.Vector3,style:number):number{
  return style===5?clamp(.16+.008*a.distanceTo(b),.2,.82):0
}

const styles=[
  {flash:0,blink:0,stroke:0,scale:0,trail:0},
  {flash:.115,blink:.088,stroke:.012,scale:.91,trail:.098},
  {flash:.142,blink:.082,stroke:.014,scale:1.04,trail:.087},
  {flash:.088,blink:.066,stroke:.009,scale:.76,trail:.071},
  {flash:.175,blink:.107,stroke:.015,scale:1.24,trail:.122},
  {flash:.218,blink:.125,stroke:.023,scale:1.85,trail:.28}
]
const warm=0xffdb99,cream=0xffedc0,straw=0xf6c377
const east=vec(1,0,0),south=vec(0,0,1)
type Mote={
  x:number;y:number;z:number;rise:number;size:number;spin:number;phase:number
  kind:number;tone:number;life:number;slim:number
}
export type PulseEntry={
  a:T.Vector3;b:T.Vector3;time:number;style:number;span:number;hit:boolean;own:boolean;seed:number
  delay:number;surface:PulseSurface;len:number;floor:number;angle:number;wave:boolean
  dir:T.Vector3;side:T.Vector3;up:T.Vector3;patch:PaintPatch|null;bits:Mote[]
  dust?:GroundDust
}

function flecks(surface:PulseSurface,style:number,seed:number):Mote[]{
  const ui=media[surface],wide=style===5
  const rng=random(784293^Math.imul(seed,17639))
  const count=Math.round(ui.pieces*(wide?1.75:style===3?.71:1))
  const sparks=Math.round(ui.sparks*(wide?1.4:style===3?.72:1))
  const cloth=surface==='cloth',water=surface==='water',leaf=surface==='grass'
  const bits:Mote[]=[]
  for(let j=0;j<count+sparks;j++){
    const spark=j>=count
    const a=TAU*(j+rng())/max(1,count+sparks)
    const scatter=styles[style].scale*(.19+.53*rng())*(cloth?.54:spark?1.21:1)
    const kind=spark?Mark.spark:ui.chip
    const tone=spark?(rng()>.5?warm:straw):ui.tones[j%3]
    const height=(water?.87:leaf?.65:spark?.31:cloth?.17:.42)*(.38+.83*rng())*(wide?1.64:1)
    const slim=water?.53:cloth?.22:surface==='wood'?.23:leaf?.39:surface==='glass'?.45:.57+.37*rng()
    const size=(spark?.009:water?.024:leaf?.046:cloth?.023:surface==='wood'?.058:.037)*(.64+.62*rng())*(wide?1.35:1)
    const life=(spark?.17:leaf?.71:water?.46:cloth?.36:.48)*(.74+.49*rng())*(wide?1.18:1)
    bits.push({x:cos(a)*scatter,y:sin(a)*scatter*(water?.17:.76),z:(.17+.81*rng())*scatter,
      rise:height,size,spin:(rng()-.5)*16,phase:rng()*TAU,kind,tone,life,slim})
  }
  return bits
}

export class WorldPulses{
  readonly entries:PulseEntry[]=[]
  private draw:PulseDraw
  private seed=0
  private right=vec()
  private up=vec()
  private p=vec()
  private q=vec()
  private wind=0
  constructor(private city:City){
    this.draw=new PulseDraw(city)
  }
  get n(){return this.draw.count}
  get mesh(){return this.draw.mesh}
  show(a:T.Vector3,b:T.Vector3,t:number,style:number,hit:boolean,own:boolean,surface='stone'){
    const len=a.distanceTo(b)
    if(!styles[style]||!style||!Number.isFinite(len+t)||len<.05)return
    const delay=effectDelay(a,b,style)
    const kind=hit?medium(surface):'air'
    const seed=++this.seed,angle=(seed*2.399963)%TAU
    const dir=vec().subVectors(b,a).multiplyScalar(1/len)
    const side=vec(dir.z,0,-dir.x)
    if(side.lengthSq()<1e-5)side.set(1,0,0)
    else side.normalize()
    const up=vec().crossVectors(dir,side)
    const at=b.clone()
    const support=this.city.space.ground(b.x,b.z,b.y+.047,undefined,false)
    if(kind==='water'&&abs(at.y-WATER)<.26)at.y=WATER
    const floor=kind==='water'?at.y:max(WATER,min(b.y,support.height))
    const patch=media[kind].scar?paintPatch(this.city,at,angle,.156*styles[style].scale):null
    const span=delay+(patch?style===5?3.6:2.54:style===5?1.56:kind==='air'?.41:kind==='water'?.91:1.02)
    if(this.entries.length>=72)this.entries.shift()
    this.entries.push({a:a.clone(),b:at,time:t,style,span,hit,own,seed,delay,surface:kind,len,
      floor,angle,wave:false,dir,side,up,patch,bits:flecks(kind,style,seed)})
  }
  clear(){
    this.entries.length=0
    this.draw.count=0
    this.draw.commit()
  }
  private surface(e:PulseEntry,time:number){
    const {surface,b,patch,angle,style}=e
    const age=time-e.delay
    if(age<-.000001)return
    if(patch?.body.active){
      const fade=1-smooth(.44,1,age/(e.span-e.delay))
      this.draw.stamp(Mark.crack,patch.center,patch.across,patch.along,patch.radius,
        media[surface].scar,.73*fade,angle)
    }
    if(surface!=='water'){
      if(style===5&&surface!=='air'&&age>=0&&age<.86){
        e.dust??=new GroundDust(this.city,e)
        e.dust.draw(this.city,this.draw,age)
      }
      return
    }
    if(!e.wave){
      e.wave=true
      if(abs(b.y-WATER)<.02&&age<.24)this.city.studio.splash(b.x,b.z,style===5?.87:.29)
    }
    const scale=styles[style].scale*(style===5?wideImpact.scale:1)
    this.p.copy(b);this.p.y+=.025
    for(let k=0;k<2;k++){
      const f=(age-.128*k)/.74
      if(f<0||f>=1)continue
      const r=(.085+.71*(1-(1-f)**1.67))*scale
      this.draw.stamp(Mark.water,this.p,east,south,r,0xe7f3f1,(1-f)*(.91-.29*k),angle+f)
    }
  }
  private haze(e:PulseEntry,t:number){
    const {a,b,surface,style:s,angle,dir,side,up,delay}=e
    const wide=s===5,scale=styles[s].scale
    const water=surface==='water',cloth=surface==='cloth'
    const source=t/(wide?.61:s===3?.29:.39)
    if(source<1){
      const near=e.own&&a.distanceToSquared(this.city.studio.camera.position)<1.69
      const opacity=(near?.16:.34)*(1-smooth(.07,1,source))
      const n=wide?3:1
      for(let j=0;j<n;j++){
        const seed=angle+j*2.2
        const r=(.043+.13*source)*scale*(1+.15*cos(seed))
        this.p.copy(a).addScaledVector(dir,.056+.13*source)
          .addScaledVector(side,.34*r*sin(seed+source))
        this.p.y+=.022+source*(.15+.087*j)
        this.p.x+=.13*source*this.wind
        this.draw.face(Mark.smoke,this.p,r,r*1.21,.45*sin(seed+source),0xbab8b4,
          opacity,seed,source,.058)
      }
    }
    if(wide){
      // Soft, separated puffs stay behind in world space. Their ages are
      // tied to the effect clock, so pausing a photo freezes every curl.
      const count=clamp(Math.ceil(e.len*.58),4,23)
      for(let j=1;j<count;j++){
        const f=j/count,k=(t-f*delay)/.42
        if(k<0||k>=1)continue
        const seed=angle+j*1.764
        const r=(.061+.167*k)*(.92+.16*cos(seed))
        this.p.lerpVectors(a,b,f).addScaledVector(side,r*.46*sin(seed+k))
        this.p.x+=.17*this.wind*k
        this.p.y+=r*.36*cos(seed)+.19*k
        this.draw.face(Mark.smoke,this.p,r,r*.94,.32*sin(seed),j%2?0xb0aeaa:0x8d9090,
          .34*(1-k)*smooth(0,.14,f),seed,k,.056)
      }
    }
    const age=t-delay
    if(age<-.000001||surface==='air'&&!wide)return
    const span=wide?surface==='air'?.67:water?.83:1.47:cloth?.31:water?.41:.54
    const f=max(0,age/span)
    if(f>=1)return
    const ease=1-(1-f)**2
    const view=wide?.55+.45*smooth(.49,12,b.distanceToSquared(this.city.studio.camera.position)):1
    const intensity=wide?(surface==='air'?.28:water?.51:.82)*view:media[surface].fill
    const color=wide&&!water?0xaaa8a4:media[surface].mist
    const n=wide?surface==='air'?4:10:cloth?2:3
    const size=wide?surface==='air'?.38:water?.77:1.02:scale*(cloth?.146:.267)
    for(let i=0;i<n;i++){
      const k=angle+i*2.465
      const radial=size*(.44+.47*sin(i*5.7+angle))*(.23+ease)
      const r=size*(.11+.51*ease+.087*f)*(1+.28*cos(k*1.162))
      const alpha=intensity*(.57+.22*cos(k*1.89))*(1-smooth(.11,.96,f))
      this.p.copy(b).addScaledVector(dir,-(.032+.12*ease))
        .addScaledVector(side,radial*cos(k)).addScaledVector(up,radial*sin(k))
      this.p.y=max(e.floor+r*.33,this.p.y+size*(.095+f*(wide?.92:.61)))
      this.p.x+=f*f*this.wind*size*.41
      // The centre of a billow moves away from a vertical wall as it
      // grows. This keeps its top from slicing through the supporting face.
      if(e.patch?.body.active){
        const {normal,center}=e.patch
        const gap=this.q.subVectors(this.p,center).dot(normal)
        const offset=(1.05-.23*abs(normal.y))*r
        if(gap<offset)this.p.addScaledVector(normal,offset-gap)
      }
      const tint=wide&&!water&&i%3===0?0x777875:color
      this.draw.face(Mark.smoke,this.p,r,r*(water?1.36:1.07),.46*sin(k+f),tint,alpha,k,f,.22*view)
    }
  }
  private flicker(e:PulseEntry,t:number){
    const {a,b,dir,style:s,angle,own,delay,len}=e
    const profile=styles[s],wide=s===5
    const facing=atan2(dir.dot(this.up),dir.dot(this.right))
    const blink=t/profile.blink
    if(blink<1){
      const fade=(1-smooth(.11,1,blink))*(own?.91:1)
      const r=profile.flash*(.89+.16*sin(angle))*(1+.3*sin(blink*Math.PI))
      this.p.copy(a).addScaledVector(dir,r*.45)
      this.draw.face(Mark.flash,this.p,r*1.24,r*.91,facing+.29*sin(angle),warm,fade,angle,blink,.049)
      this.q.copy(a).addScaledVector(dir,min(len,r*(1.67+blink*.95)))
      this.draw.stroke(Mark.spark,a,this.q,r*.195,cream,fade*.88)
    }
    if(wide&&t<delay){
      const k=t/delay
      this.p.lerpVectors(a,b,max(0,k-min(.32,1.32/len)))
      this.q.lerpVectors(a,b,k)
      this.draw.stroke(Mark.speed,this.p,this.q,.025,cream,.76)
      this.draw.face(Mark.flash,this.q,.095,.069,facing,warm,.83,angle,k,.036)
    }else if(!wide&&t<profile.trail&&len>.46){
      // A short dash and the much fainter tail read as motion. There is
      // never a persistent illuminated line connecting the two subjects.
      const f=t/profile.trail
      const end=.32+.67*(1-(1-f)**2)
      const start=max(0,end-min(.29,(s===4?4.4:2.45)/len))
      const alpha=(own?.75:.92)*(1-smooth(.16,1,f))
      this.p.lerpVectors(a,b,start)
      this.q.lerpVectors(a,b,end)
      this.draw.stroke(Mark.speed,this.p,this.q,profile.stroke,cream,alpha)
      if(len>3.1&&s!==3){
        this.p.lerpVectors(a,b,max(0,start-.29*(end-start)))
        this.q.lerpVectors(a,b,max(0,start-.08*(end-start)))
        this.draw.stroke(Mark.speed,this.p,this.q,profile.stroke*.68,0xe8dfc5,alpha*.52)
      }
    }
  }
  private scatter(e:PulseEntry,t:number){
    const {b,style:s,dir,side,up,surface,bits,angle}=e
    if(surface==='air'||t<-.000001||t>1.06)return
    const wide=s===5,water=surface==='water',cloth=surface==='cloth'
    const scale=styles[s].scale
    const blink=max(0,t)/(wide?.245:.109)
    if(blink<1&&!water){
      const hot=surface==='metal'||surface==='stone'||wide
      const radius=(wide?.58:cloth?.103:.167*scale)*(1+.61*sin(blink*Math.PI))
      const view=wide?.58+.42*smooth(.49,9,b.distanceToSquared(this.city.studio.camera.position)):1
      const fade=(1-smooth(.16,1,blink))*(hot?.98:.68)*view
      this.p.copy(b).addScaledVector(dir,-.039)
      if(e.patch?.body.active)this.p.addScaledVector(e.patch.normal,radius*(wide?.52:.57))
      this.draw.face(wide?Mark.burst:Mark.flash,this.p,radius,radius*.85,angle,hot?warm:0xf1ebd6,fade,angle,blink,.128)
      if(wide){
        this.p.y+=.23*radius
        this.draw.face(Mark.burst,this.p,radius*.8,radius*1.19,angle+1.13,cream,fade*.64,angle+1,blink,.122)
      }
    }
    for(const bit of bits){
      const f=max(0,t)/bit.life
      if(f>=1)continue
      const spark=bit.kind===Mark.spark
      const reach=.056+.944*(1-(1-f)**2)
      const lift=4*bit.rise*f*(1-f)-f*f*(water?0:.41)
      this.p.copy(b).addScaledVector(side,bit.x*reach).addScaledVector(up,bit.y*reach)
        .addScaledVector(dir,-bit.z*reach)
      this.p.y+=lift
      if(this.p.y<e.floor-.026&&f>.2)continue
      this.p.y=max(this.p.y,e.floor+.019)
      if(water)this.p.y=max(b.y+.018,b.y+lift)
      const fade=1-smooth(spark?.34:.54,1,f)
      if(spark){
        this.q.lerpVectors(this.p,b,.22+.34*(1-f))
        this.q.y+=.063*f
        this.draw.stroke(Mark.spark,this.q,this.p,bit.size,bit.tone,fade*.96)
      }else{
        const tilt=water?atan2(-bit.x,bit.rise*3*(1-2*f)):bit.phase+f*bit.spin
        const turn=water?1:.39+.61*abs(cos(tilt*1.42))
        const w=bit.size*(.75+.33*sin(f*Math.PI))
        this.draw.face(bit.kind,this.p,w*bit.slim*turn,w,tilt,bit.tone,
          fade*(cloth?.67:.95),bit.phase,f,.026)
      }
    }
  }
  update(t:number){
    const {camera,u}=this.city.studio
    this.wind=u.windStrength.value
    this.right.set(1,0,0).applyQuaternion(camera.quaternion)
    this.up.set(0,1,0).applyQuaternion(camera.quaternion)
    this.draw.count=0
    let keep=0
    for(const entry of this.entries){
      const age=t-entry.time
      if(age>entry.span)continue
      this.entries[keep++]=entry
      if(age>=0)this.surface(entry,age)
    }
    this.entries.length=keep
    // Back-to-front layers inside the shared draw preserve the density of
    // the ash-grey puffs without veiling the short white contact flecks.
    for(const e of this.entries)if(t>=e.time)this.haze(e,t-e.time)
    for(const e of this.entries)if(t>=e.time){
      this.flicker(e,t-e.time)
      this.scatter(e,t-e.time-e.delay)
    }
    this.draw.commit()
  }
}
