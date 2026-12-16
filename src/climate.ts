import type {City} from './city'
import type {DriverView} from './contracts'
import type {Walker} from './walker'
import {gustAt,weatherPresets} from './climate-presets'
import {abs,damp,max,min,mix,sat,sin,smooth} from './math'
import {clearance} from './room-boundary'

// The ids are the saved menu ids. A front arrives as banks of cloud, builds
// to a shower and clears to damp air. The ground lags behind the sky.
const cycle=[0,3,4,5,2,1,6,7,8]
const seconds=[86,63,55,66,52,57,55,95,54]
const period=seconds.reduce((a,b)=>a+b)
const squall={...weatherPresets[2],mist:.912,hazeScale:2.36,windStrength:1}
// Optional notebook schedule. Ordinary automatic weather still advances
// with simulation time, even when the campus clock is held still.
export const weatherAt=(h:number)=>h<4?7:h<6.5?6:h<9?0:h<12?8:h<14?3:h<16?4:h<17?5:h<18?2:h<19?1:0

export class Climate{
  private chosen=0
  private target=0
  private automatic=false
  byHour=false
  private age=0
  private remaining=seconds[0]
  private duration=0
  private wetDuration=0
  private current={...weatherPresets[0]}
  private from={...weatherPresets[0]}
  private pressure=0
  private planted=0
  private reverse=false
  private gustLevel=0
  private front:''|'storm'|'blackout'=''
  private sky=this.current

  constructor(private city:City){}
  get mode(){return this.target}
  get rain(){return this.sky.rain}
  get snow(){return this.sky.snow}
  get cover(){return this.sky.cover}
  get gust(){return this.gustLevel}
  get wetness(){return this.sky.wetness}
  get cloudCover(){return this.sky.cloudCover}
  get mist(){return this.sky.mist}
  get windStrength(){return this.sky.windStrength}
  // A temporary front has no menu id. The saved weather, remaining cycle
  // and any in-progress blend are untouched, including a half-melted snowpack.
  overrideWeather(mode:''|'storm'|'blackout',t:number){
    this.front=mode
    this.sky=mode==='storm'?squall:this.current
    this.gustLevel=gustAt(this.sky.windStrength,t)
    this.apply()
  }
  get auto(){return this.automatic}
  set auto(value:boolean){
    if(value===this.automatic)return
    this.automatic=value
    if(!value)this.byHour=false
    if(value)this.remaining=seconds[this.target]-min(this.age,seconds[this.target]*.38)
    else if(this.target!==this.chosen)this.begin(this.chosen,false,false)
  }
  set(mode:number,instant=false){
    const next=cycle.includes(mode)?mode:0
    if(!instant&&next===this.chosen)return
    this.chosen=next
    this.begin(next,instant,false)
  }
  private begin(mode:number,instant:boolean,front:boolean){
    this.target=mode
    this.age=0
    this.remaining=seconds[mode]
    Object.assign(this.from,this.current)
    const preset=weatherPresets[mode]
    this.duration=instant?0:front?21:4.8
    const change=preset.wetness-this.from.wetness
    this.wetDuration=instant?0:change<0?
      this.duration+abs(change)*(front?27:20):
      this.duration+change*(front?9:3.2)
    // Keep Studio.weather and the reflection invalidation in sync with the
    // menu. Rewrite the actual frame values before an intervening draw.
    this.city.studio.setWeather(mode)
    if(instant)Object.assign(this.current,preset)
    this.apply()
  }
  private apply(){
    const {u}=this.city.studio,c=this.sky
    u.rain.value=c.rain
    u.snow.value=c.snow
    u.cover.value=c.cover
    u.wetness.value=c.wetness
    u.cloudCover.value=c.cloudCover
    u.mist.value=c.mist
    u.windStrength.value=c.windStrength
    u.hazeScale.value=c.hazeScale
    // Sign orients the short recovery zone behind the trailing axle.
    u.trample.value=this.reverse?-this.planted:this.planted
  }
  private advance(dt:number){
    if(this.automatic&&this.byHour){
      const next=weatherAt(this.city.studio.hour)
      if(next!==this.target)this.begin(next,false,false)
      this.age+=dt
      this.sample()
      return
    }
    // Preserve the wet film when automation is toggled long after a shower.
    // Advancing across a boundary samples its endpoint before starting the
    // next blend, even if both occur within one simulation step.
    if(this.automatic&&dt>2*period)dt=period+dt%period
    while(this.automatic&&dt>=this.remaining){
      dt-=this.remaining
      this.age+=this.remaining
      this.sample()
      this.begin(cycle[(cycle.indexOf(this.target)+1)%cycle.length],false,true)
    }
    if(this.automatic)this.remaining-=dt
    this.age+=dt
    this.sample()
  }
  private sample(){
    const a=this.from,b=weatherPresets[this.target],v=this.current
    const time=this.duration>0?sat(this.age/this.duration):1
    const sky=smooth(0,1,time)
    v.cloudCover=mix(a.cloudCover,b.cloudCover,sky)
    v.mist=mix(a.mist,b.mist,sky)
    v.hazeScale=mix(a.hazeScale,b.hazeScale,sky)
    v.windStrength=mix(a.windStrength,b.windStrength,smooth(0,.83,time))
    // The heavier drops arrive under cloud and stop before it breaks.
    const fall=b.rain>a.rain?smooth(.23,1,time):smooth(0,.7,time)
    v.rain=mix(a.rain,b.rain,fall)
    v.snow=mix(a.snow,b.snow,b.snow>a.snow?smooth(.08,.84,time):smooth(0,.69,time))
    // Fine powder gathers more slowly than the flakes appear. Rain melts
    // it sooner than a dry wind does. Instant photography remains exact.
    const buildup=this.duration>0?this.age/(this.duration+(b.rain>0?3:14)):1
    v.cover=mix(a.cover,b.cover,smooth(b.snow>a.snow?.065:0,1,buildup))
    const wetTime=this.wetDuration>0?this.age/this.wetDuration:1
    const dampness=smooth(b.rain>a.rain?.16:0,1,wetTime)
    v.wetness=mix(a.wetness,b.wetness,dampness)
    // Fixed post-rain scenes also dry. A thin film remains in the deepest
    // hollows so this preset stays distinct from a clear afternoon.
    if(this.target===1)v.wetness*=1-.68*smooth(14,147,this.age)
  }
  update(dt:number,t:number,w:Walker,vehicles:DriverView[],active:DriverView|null){
    if(!(dt>0)||!Number.isFinite(dt))return
    if(!this.front)this.advance(dt)
    this.gustLevel=gustAt(this.sky.windStrength,t)
    const moving=active?abs(active.speed):w.motion.speed
    this.reverse=!!active&&active.speed<-.1
    const land=(active?active.kind!=='boat':w.grounded&&!w.swimming)&&clearance(this.city,w.pos.x,w.pos.y,w.pos.z)>0
    const weight=land?(active?.kind==='cycle'?.35:active?.69:.23)+.62*sat(moving/4):0
    // A passing bumper gives the verge a short secondary push; it cannot
    // disturb plants across a wall on a different floor or the deck above.
    let wake=0
    if(!active&&land)for(const car of vehicles){
      if(car.kind==='boat'||!car.body?.active||abs(car.speed)<4||abs(car.pos.y-w.pos.y)>1.5)continue
      const d2=(car.pos.x-w.pos.x)**2+(car.pos.z-w.pos.z)**2
      if(d2<15)wake=max(wake,(1-smooth(1.5,15,d2))*sat(abs(car.speed)/13))
    }
    this.pressure=damp(this.pressure,wake,wake>this.pressure?11:3,dt)
    const bend=land?sat(weight+.35*this.pressure+.054*sat(moving)*sin(t*10)):0
    this.planted=damp(this.planted,bend,bend>this.planted?18:6,dt)
    this.apply()
  }
  clear(){
    this.reverse=false
    this.pressure=this.planted=0
    this.city.studio.u.trample.value=0
  }
}
