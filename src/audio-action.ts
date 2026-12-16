import type {Vector3} from 'three'
import type {City} from './city'
import type {Recordings} from './recordings'
import {bus,ease,stereo,type Synth} from './audio-synth'
import {occluded} from './audio-rooms'
import {max,min,sat,sin,smooth} from './math'

export const actionFrame=()=>({
  mode:'' as ''|'heli',speed:0,height:0,thrust:0,rpm:0,ground:false,landing:false,
  driving:false,wheels:true,road:'road',stalled:false,
  heat:0,escape:0,pace:0,rush:0,rank:0,pressure:0,sky:null as Vector3|null,
  // Reuse positions already published to the map. Off-duty vehicles
  // remain in traffic but never keep an emergency voice active.
  sirens:new Map<string,Vector3>()
})
export type ActionFrame=ReturnType<typeof actionFrame>
type Ear={pos:Vector3;pan:(x:number,z:number)=>number}
type Take=Parameters<Recordings['detail']>[0]
type Hit=[sample:Take,level:number,rate:number,delay?:number]

// 破损材料沿用场景的实录，同一组的碎屑稍后落下。
const debris:Record<string,Hit[]>={
  stand:[['crack',.193,.92],['fruit',.227,.96,.087],['fruit',.123,1.19,.217]],
  dining:[['wood',.202,.79],['pot',.246,1.08,.053],['shatter',.163,.91,.131]],
  glass:[['shatter',.282,1.19],['bead',.149,1.32,.081],['shatter',.078,1.43,.154]],
  hanging:[['metal',.244,.82],['detent',.122,.74,.074],['metal',.119,1.19,.192]],
  fence:[['crack',.225,.856],['wood',.19,.819,.061],['wood',.102,1.04,.184]],
  trash:[['metal',.194,1.031],['cone',.191,.838,.057],['bag',.164,.938,.164]],
  hydrant:[['metal',.22,.743],['eave',.143,.676,.088],['drop',.153,1.12,.271]],
  timber:[['wood',.231,.665],['crack',.223,.733,.035],['bamboo',.094,.91,.175]],
  tile:[['pot',.216,.788],['shatter',.193,.748,.038],['pot',.095,1.143,.181]]
}
const accents:Record<string,Hit[]>={
  pursuit:[['detent',.182,1.04],['chime',.185,.876,.013],['chime',.149,1.168,.112]],
  lockdown:[['ball',.246,.565],['chime',.207,.876,.02],['chime',.187,1.168,.108],['chime',.154,1.313,.21]],
  search:[['bead',.118,1.16],['bead',.092,.874,.115]],
  resume:[['pivot',.121,1.04],['detent',.173,1.21,.079]],
  ready:[['detent',.152,.941],['bamboo',.083,1.074]],
  start:[['flick',.181,1.129],['chime',.202,1.24,.036]],
  win:[['coin',.134,1.062],['chime',.219,1.054,.062],['chime',.156,1.58,.217]],
  fail:[['wood',.154,.859],['bamboo',.117,.741,.106]],
  bonus:[['coin',.146,1.172],['bead',.099,1.257,.083]],
  event:[['metal',.132,.628],['chime',.296,.817,.055],['chime',.226,1.224,.287]],
  drift:[['pivot',.127,.775],['flick',.078,.829,.078]],
  near:[['flick',.136,1.163],['bag',.066,.974,.064]],
  fly:[['flick',.114,.788],['bamboo',.08,1.093,.094]],
  air:[['flap',.102,.839],['flick',.093,.717,.048]],
  roll:[['flick',.095,.826],['flick',.084,1.196,.141]],
  flip:[['flick',.124,.682],['bead',.108,1.16,.145]],
  stunt:[['bamboo',.117,1.22],['detent',.094,1.182,.074]],
  collect:[['coin',.121,1.313],['detent',.103,1.21,.035]],
  shock:[['cone',.124,.629],['metal',.086,.663,.146]],
  blackout:[['detent',.173,.724],['metal',.112,.602,.075]],
  storm:[['roof',.147,.572],['eave',.138,.771,.16]],
  clear:[['drop',.092,1.174],['bamboo',.102,1.022,.07]],
  'flight:start':[['detent',.155,.977],['flick',.171,.664,.064]],
  'flight:land':[['cone',.174,.798],['metal',.087,.937,.052],['bag',.089,.821,.113]],
  'flight:bump':[['metal',.159,.714],['flick',.091,.718,.054]]
}
export const materialCue=(id:string)=>Object.hasOwn(debris,id)
export const actionCue=(id:string)=>id.startsWith('action:')||id.startsWith('flight:')

export class ActionSounds {
  private gate?:GainNode
  private blade?:GainNode
  private mode=''
  private overhead?:GainNode
  private flutter=0
  private rolling?:BiquadFilterNode
  private phase=0
  private busy=0
  private last=new Map<string,number>()
  constructor(private s:Synth,private bank:Recordings){}
  private get output(){return this.gate??=bus(this.s.fx)}
  trigger(name:string,p:Vector3|undefined,amount:number,ear:Ear,city:City){
    const key=name.startsWith('action:')?name.slice(7):name
    const material=key.startsWith('break:')?key.slice(6):''
    const hits=material?debris[material]:accents[key]
    if(!Array.isArray(hits)||!(amount>0)||!Number.isFinite(amount))return
    const now=this.s.c.currentTime,warning=key==='event'
    const d=p?ear.pos.distanceTo(p):0
    const radius=warning?151:key==='shock'?38:material?14:8.8
    if(!(d<radius*4)||material&&now<this.busy||now<(this.last.get(key)??-1))return
    if(material)this.busy=now+.042
    this.last.set(key,now+(material?.068:key==='flight:bump'?.161:.119))
    const side=stereo(this.output,p?ear.pan(p.x,p.z):0)
    const blocked=!!p&&d>2.5&&occluded(city,ear.pos,p,warning?5.1:1.05)
    const level=(.29+.71*sat(amount))*(blocked?(warning?.69:.43):1)/(1+(d/radius)**1.68)
    const filter=this.s.c.createBiquadFilter()
    filter.type='lowpass'
    filter.Q.value=-1.84
    filter.frequency.value=blocked?1360:max(1140,15800/(1+d*(warning?.027:.067)))
    filter.connect(side)
    const out=bus(filter,level),t=now+.005+min(.37,d/343)
    for(const [id,gain,rate,delay=0] of hits)this.bank.detail(id,out,t+delay,gain,rate)
    if(material==='hydrant'){
      this.bank.event('swim','water',out,t+.062,.76)
      for(let i=0;i<3;i++)this.bank.event('carHiss','metal',out,t+.09+.246*i,.93-.19*i)
    }else if(key==='shock'||key==='storm'||key==='flight:start'){
      this.bank.event('carHiss','metal',out,t+.022,.88)
      if(key==='storm')this.bank.event('carHiss','metal',out,t+.218,.62)
    }
  }
  private stopAir(t:number){
    if(!this.mode)return
    const b=this.bank,to=this.output
    b.loop('cars/rumble',to,t,0,1,0,900,'heli:body')
    b.loop('cars/idle',to,t,0,1,0,1900,'heli:pulse')
    b.loop('nature/wind',to,t,0,1,0,6800,'flight:wind')
    this.blade=undefined
    this.mode=''
  }
  private overheadMix(t:number,at:Vector3|null,ear?:Ear){
    const d=at&&ear?ear.pos.distanceTo(at):Infinity
    if(!at||!ear||!(d<140)){
      if(this.overhead){
        this.bank.loop('cars/cruise',this.overhead,t,0,1,0,1100,'sky:pass')
        this.bank.loop('cars/rumble',this.s.outdoors,t,0,1,0,650,'sky:body')
        this.overhead=undefined
      }
      return
    }
    // The distant motor arrives first. The individual blade pulses open up
    // nearer the listener, on the audio clock even when the frame rate drops.
    if(!this.overhead){this.overhead=bus(this.s.outdoors,.32);this.flutter=t}
    const near=1-smooth(16,94,d),side=ear.pan(at.x,at.z)
    const level=(1-smooth(94,140,d))/(1+(d/36)**2)
    if(this.flutter<t)this.flutter=t
    while(this.flutter<t+.109){
      ease(this.overhead.gain,1,this.flutter,.008)
      ease(this.overhead.gain,.64-.42*near,this.flutter+.032,.018)
      this.flutter+=.112
    }
    this.bank.loop('cars/rumble',this.s.outdoors,t,.087*level,.591,side*.74,430+370*near,'sky:body')
    this.bank.loop('cars/cruise',this.overhead,t,.162*level,.696,side,650+1520*near,'sky:pass')
  }
  private roadMix(t:number,f?:ActionFrame,wet=0){
    const b=this.bank
    if(!f?.driving||!f.wheels||f.speed<.85){
      if(this.rolling){
        b.loop('cars/cruise',this.rolling,t,0,1,0,1200,'rolling:dry')
        b.loop('campus/runoff',this.rolling,t,0,1,0,1200,'rolling:wet')
        this.rolling=undefined
      }
      return
    }
    if(!this.rolling){
      const high=this.rolling=this.s.c.createBiquadFilter()
      high.type='highpass'
      high.frequency.value=496
      high.Q.value=-2.7
      high.connect(this.output)
    }
    // 保留木桥已有的接缝声，湿路的水声随轮速增加，离地即淡出。
    const loose=f.road==='grass'||f.road==='sand',wood=f.road==='wood'
    const speed=sat((f.speed-.85)/24),load=speed*(wood?.54:loose?.76:1)
    const cut=(loose?960:wood?1370:f.road==='road'?2590:1980)+speed*850
    b.loop('cars/cruise',this.rolling,t,.126*load*(1-.42*wet),.733+.83*speed,-.11,cut,'rolling:dry')
    b.loop('campus/runoff',this.rolling,t,.15*load*wet,.892+.52*speed,.134,2520+speed*2910,'rolling:wet')
  }
  update(t:number,f?:ActionFrame,ear?:Ear,wet=0){
    this.roadMix(t,f,wet)
    this.overheadMix(t,f?.sky??null,ear)
    if(this.mode!==f?.mode)this.stopAir(t)
    if(!f?.mode)return
    const k=f.thrust*(f.landing?.76:1),speed=sat(f.speed/34),lift=sat(f.height/11)
    const to=this.output,b=this.bank
    this.mode=f.mode
    if(f.mode==='heli'){
      if(!this.blade){this.blade=bus(to,.48);this.phase=t}
      // 只改变现有马达录音的包络，推进改变时保持脉冲相位。
      const rpm=f.rpm,cycle=1/(2.1+4.3*rpm+4.71*k+1.25*speed)
      if(this.phase<t)this.phase=t
      while(this.phase<t+.103){
        ease(this.blade.gain,1,this.phase,.008)
        ease(this.blade.gain,.251,this.phase+cycle*.31,.018)
        this.phase+=cycle
      }
      b.loop('cars/idle',this.blade,t,rpm*(.114+.086*k),.47+.316*rpm+.36*k,.079,1350+speed*870,'heli:pulse')
      b.loop('cars/rumble',to,t,rpm*(.123+.066*k),.36+.271*rpm+.213*k,-.041,630+571*k,'heli:body')
    }
    b.loop('nature/wind',to,t,.027*lift+.161*speed,.981+.39*speed,.14*sin(t*1.16),1740+speed*5340,'flight:wind')
  }
  pause(){
    const t=this.s.c.currentTime
    this.stopAir(t)
    this.roadMix(t)
    this.overheadMix(t,null)
    if(this.gate)ease(this.gate.gain,0,t,.008)
    this.gate=undefined
    this.last.clear()
    this.busy=0
  }
}
