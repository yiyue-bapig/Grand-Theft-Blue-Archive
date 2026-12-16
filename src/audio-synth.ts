import {clamp} from './math'

// All sounds use the AudioContext clock. No streaming assets, worklets or music timers.
export function ease(param:AudioParam,value:number,t:number,time=.065){
  param.setTargetAtTime(value,t,time)
}
export function bus(to:AudioNode,level=1){
  const ch=to.context.createGain()
  ch.gain.value=level
  ch.connect(to)
  return ch
}
export function stereo(to:AudioNode,pan:number){
  const ch=to.context.createStereoPanner()
  ch.pan.value=clamp(pan,-1,1)
  ch.connect(to)
  return ch
}
function filter(to:AudioNode,type:BiquadFilterType,hz:number,q=.65){
  const ch=to.context.createBiquadFilter()
  ch.type=type
  ch.frequency.value=hz
  ch.Q.value=q
  ch.connect(to)
  return ch
}
function wave(c:BaseAudioContext,partials:number[]){
  return c.createPeriodicWave(new Float32Array(partials.length+1),Float32Array.of(0,...partials))
}

// Short all-pass diffusers followed by a four-line feedback delay network.
// A Householder reflection sends half of the sum back with opposite polarity
// to each line. This disperses sharp taps rather than repeating four pitches.
function reflections(to:AudioNode){
  const c=to.context,input=c.createGain()
  input.channelCount=1
  input.channelCountMode='explicit'
  let source=input
  for(const time of [.00583,.00917]){
    const delay=c.createDelay(.015),output=c.createGain()
    delay.delayTime.value=time
    source.connect(bus(output,-.63))
    source.connect(delay)
    delay.connect(output)
    output.connect(bus(delay,.63))
    source=output
  }
  const times=[.02579,.03247,.04111,.04853],pans=[-.74,.63,-.41,.79]
  const shared=c.createGain()
  const returns:{gain:AudioParam;cut:AudioParam;time:number}[]=[]
  shared.gain.value=-.5
  times.forEach((time,i)=>{
    const line=c.createDelay(.06)
    line.delayTime.value=time
    source.connect(line)
    line.connect(bus(stereo(to,pans[i]),i===2?-.179:.179))
    const feedback=bus(line,.001**(time/1.29))
    const damp=filter(feedback,'lowpass',4120,-3.4)
    returns.push({gain:feedback.gain,cut:damp.frequency,time})
    line.connect(damp)
    damp.connect(shared)
    shared.connect(feedback)
  })
  let length=1.29,brightness=4120
  const shape=(t:number,seconds:number,hz:number)=>{
    if(Math.abs(seconds-length)<.028&&Math.abs(hz-brightness)<76)return
    length=clamp(seconds,.39,2.24)
    brightness=clamp(hz,1210,6750)
    for(const line of returns){
      ease(line.gain,.001**(line.time/length),t,.207)
      ease(line.cut,brightness,t,.184)
    }
  }
  return {input:filter(input,'highpass',191,-3),shape}
}

// Envelope ends at absolute zero so a long resonance can be stopped without clicking.
function strike(to:AudioNode,t:number,duration:number,attack:number,level:number){
  const env=bus(to,0),p=env.gain
  p.setValueAtTime(0,t)
  p.linearRampToValueAtTime(level,t+attack)
  p.exponentialRampToValueAtTime(Math.max(level*.003,.0000001),t+duration)
  p.linearRampToValueAtTime(0,t+duration+.008)
  return env
}

// A loop is constructed once. Game updates only adjust its gain, pan and tone.
export class Layer {
  private readonly pan:StereoPannerNode
  private readonly level:GainNode
  private readonly pitch:AudioParam
  private readonly rate?:AudioParam
  private readonly baseRate:number
  constructor(to:AudioNode,sound:AudioBuffer|PeriodicWave,hz:number,bandwidth=0,offset=0){
    const c=to.context
    this.pan=stereo(to,0)
    this.level=bus(this.pan,0)
    this.baseRate=.84+.13*offset
    if('getChannelData' in sound){
      const f=filter(this.level,bandwidth?'bandpass':'lowpass',hz,bandwidth||.6)
      const src=c.createBufferSource()
      src.buffer=sound
      src.loop=true
      this.rate=src.playbackRate
      this.rate.value=this.baseRate
      src.connect(f)
      src.start(c.currentTime,offset%sound.duration)
      this.pitch=f.frequency
    }else{
      const src=c.createOscillator()
      src.setPeriodicWave(sound)
      src.frequency.value=hz
      src.connect(this.level)
      src.start()
      this.pitch=src.frequency
    }
  }
  set(t:number,level:number,hz:number,pan=0,ramp=.14){
    ease(this.level.gain,level,t,ramp)
    ease(this.pan.pan,clamp(pan,-.98,.98),t,ramp)
    ease(this.pitch,hz,t,ramp)
    // A slow speed drift prevents identical gust and surf patterns on long stops.
    if(this.rate&&level>.001)ease(this.rate,this.baseRate+.026*Math.sin(.79*t+13*this.baseRate),t,.24)
  }
}

export class Synth {
  readonly noise:AudioBuffer
  readonly master:GainNode
  readonly feedback:GainNode
  readonly music:GainNode
  readonly outdoors:GainNode
  readonly ambient:BiquadFilterNode
  readonly fx:GainNode
  readonly room:GainNode
  readonly echo:GainNode
  readonly reflect:(t:number,seconds:number,hz:number)=>void
  readonly motor:PeriodicWave
  readonly reed:PeriodicWave
  readonly soft:PeriodicWave

  constructor(readonly c:BaseAudioContext){
    this.noise=c.createBuffer(1,Math.ceil(c.sampleRate*2.71),c.sampleRate)
    const white=this.noise.getChannelData(0)
    let seed=16044
    for(let i=0;i<white.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)|0
      white[i]=seed/0x80000000
    }
    this.motor=wave(c,[.26,.98,.28,.62,.17,.41,.14,.29,.22,.06,.1,.1,.04,.09,.03,.05])
    this.reed=wave(c,[1,.49,.22,.13,.041,.04,.017])
    this.soft=wave(c,[1,.18,.058,.016])

    const limit=c.createDynamicsCompressor()
    limit.threshold.value=-10
    limit.knee.value=7
    limit.ratio.value=10
    limit.attack.value=.003
    limit.release.value=.15
    limit.connect(c.destination)
    const output=filter(limit,'highpass',33,.6)
    this.master=bus(output,0)
    this.feedback=bus(output,0)
    const {input:hall,shape}=reflections(this.master)
    this.reflect=shape
    this.music=bus(this.master,0)
    this.music.connect(bus(hall,.31))
    this.fx=bus(this.master)
    this.room=bus(hall,.085)
    this.fx.connect(this.room)
    this.ambient=filter(this.master,'lowpass',15000)
    this.outdoors=bus(this.ambient)
    this.outdoors.connect(bus(hall,.084))
    // Two short, damped returns local to enclosed spaces and the underside of bridges.
    this.echo=bus(filter(this.master,'lowpass',2550),0)
    for(const [time,side] of [[.054,-.41],[.089,.44]]){
      const delay=c.createDelay(.1)
      delay.delayTime.value=time
      delay.connect(stereo(this.echo,side))
      this.fx.connect(delay)
      this.ambient.connect(bus(delay,.42))
    }
  }
  tone(to:AudioNode,t:number,from:number,toHz:number,duration:number,gain:number,
       attack=.004,shape:OscillatorType|PeriodicWave='sine',bend=1){
    const src=this.c.createOscillator()
    if(typeof shape==='string')src.type=shape as OscillatorType
    else src.setPeriodicWave(shape)
    src.frequency.setValueAtTime(from,t)
    if(from!==toHz)src.frequency.exponentialRampToValueAtTime(toHz,t+duration*bend)
    src.connect(strike(to,t,duration,attack,gain))
    src.start(t)
    src.stop(t+duration+.012)
    return src
  }
  puff(to:AudioNode,t:number,hz:number,duration:number,gain:number,q=.72,attack=.005,end=hz){
    const f=filter(strike(to,t,duration,attack,gain),'bandpass',hz,q)
    if(end!==hz)f.frequency.exponentialRampToValueAtTime(end,t+duration)
    const src=this.c.createBufferSource()
    src.buffer=this.noise
    src.connect(f)
    src.loop=true
    src.start(t,Math.random()*this.noise.duration)
    src.stop(t+duration+.012)
  }
}
