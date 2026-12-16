import {bus,stereo,type Synth} from './audio-synth'
import {random,sat,TAU} from './math'
import type {ActionFrame} from './audio-action'
import type {Recordings} from './recordings'

// 《穿过莲影》. Original score in D major, eight eighths per bar.
// Voicings run bass to treble. The melody is written as onset, MIDI note, length in eighths.
const harmony=[
  [43,50,59,66,69], // Gmaj9
  [42,49,57,61,64], // F#m7
  [47,54,57,62,66], // Bm7
  [40,47,55,62,66], // Em9
  [45,52,59,61,66], // A13
  [38,45,54,61,64], // Dmaj9
  [42,50,57,64,66], // D/F#
  [47,54,62,69,73], // Bm9
  [45,52,55,62,64], // A7sus
  [38,45,59,64,66], // D6/9
]
const phrases=[
  [
    [0, 1,69,1, 2,74,3, 5,71,2],
    [1, 0,69,3, 4,66,2, 6,64,1],
    [2, 0,62,4, 5,66,1, 6,69,2],
    [6, 1,64,4],
    [3, 0,66,1, 1,67,2, 4,71,1, 5,74,2],
    [4, 0,73,3, 3,71,1, 4,69,2, 7,64,1],
    [5, 0,66,5, 6,64,2],
    [9, 0,62,5],
  ],
  [
    [7, 0,74,3, 4,76,1, 5,78,2, 7,76,1],
    [0, 0,74,3, 3,71,1, 4,69,4],
    [6, 2,66,1, 3,69,1, 4,76,2, 6,74,1],
    [8, 0,69,4, 6,71,1, 7,73,1],
    [0, 0,74,2, 2,78,2, 5,76,2],
    [1, 0,73,3, 4,69,2, 6,66,1],
    [3, 0,67,3, 3,66,1, 4,64,2],
    [4, 0,64,3, 5,61,2],
  ],
  [
    [9, 2,66,2, 4,69,1, 5,71,2],
    [6, 1,69,4],
    [0, 0,74,3, 4,71,2, 6,69,2],
    [7, 0,66,5],
    [3, 2,64,1, 3,66,1, 4,71,2, 7,69,1],
    [8, 0,67,3, 4,64,3],
    [5, 0,62,6],
    [9],
  ],
]
const arrangements=[
  [0,1,3,2,3],
  [2,3,0,1,2,3],
]
const patterns=[
  [0,-1,1,2,-1,3,4,-1],
  [0,1,-1,3,-1,2,-1,1],
  [0,-1,2,-1,1,-1,3,-1],
  [0,-1,1,-1,2,3,-1,-1],
]
// An answering three-note figure above the existing harmony. It shares the
// bar clock, note bank and volume control, and drops out during a search.
const calls=[[2,-1,-1,3,-1,-1,4,-1],[3,-1,2,-1,-1,1,-1,-1]]
type Voice='felt'|'silk'|'glass'
// A struck string model. Recurrence keeps synthesis off the audio render thread.
// Independently damped partials, paired strings with slight beating, and a quiet attack.
function sample(c:BaseAudioContext,voice:Voice){
  const rate=24000
  const glass=voice==='glass',silk=voice==='silk'
  const out=c.createBuffer(1,rate*(glass?4:silk?3:5),rate),a=out.getChannelData(0)
  const partials=glass
    ? [[1,.78,.74],[1.003,.21,.6],[2.004,.18,.41],[2.72,.11,.16],[4.108,.09,.09],[5.33,.03,.06]]
    : silk
    ? [[1,.84,.45],[1.002,.18,.46],[2,.42,.22],[3,.11,.23],[4,.22,.19],[5,.058,.12],[7,.089,.064],[8,.07,.054]]
    : [[1,.70,.81],[.9988,.24,.95],[2,.32,.53],[2.002,.17,.37],[3,.14,.3],[4,.08,.183],[5,.059,.13],[6,.03,.128],[8,.02,.082]]
  const base=glass?880:silk?440:220
  for(const [r,amp,tail] of partials){
    const freq=base*r*Math.sqrt(1+(glass?0:silk?.000124:.00023)*r*r)
    const w=TAU*freq/rate,d=Math.exp(-1/(tail*rate)),k=2*d*Math.cos(w)
    let y=0,z=-Math.sin(w)*amp
    for(let i=0;i<a.length&&i<tail*rate*8;i++){
      a[i]+=y
      const next=k*y-d*d*z
      z=y;y=next
    }
  }
  const rng=random(2417),attack=rate*(silk?.002:glass?.005:.009)
  for(let i=0;i<rate*.07;i++){
    a[i]=(a[i]+(rng()-.5)*(silk?.12:.038)*Math.exp(-i/(rate*.012)))*Math.min(1,i/attack)
  }
  return out
}

export class Score {
  private readonly rng=random(1601)
  private at=0
  private bar=0
  private step=0
  private cycle=0
  private key=0
  private eighth=.39
  private incoming=-1
  constructor(private synth:Synth,private output:AudioNode=synth.music,private section=-1,
    private notes=new Map<Voice,AudioBuffer>()){}
  // A receiver can play one eight-bar movement using the same sample
  // cache. Its playback cursor is independent of the ambient arrangement.
  tune(to:AudioNode,part:number){return new Score(this.synth,to,part,this.notes)}
  get part(){return this.section}
  get end(){return this.section>=0&&this.bar>=8&&this.incoming<0?this.at:Infinity}
  // 驾驶选曲沿用同一根节拍时钟，下一小节才进入新段落。
  arrange(part:number){
    if(this.section>=0)this.incoming=part===this.section?-1:part
  }
  wait(seconds:number){if(this.at)this.at+=seconds}
  private play(voice:Voice,note:number,t:number,seconds:number,level:number,pan:number){
    const s=this.synth,root=voice==='felt'?57:voice==='silk'?69:81
    let sound=this.notes.get(voice)
    if(!sound){
      sound=sample(s.c,voice)
      this.notes.set(voice,sound)
    }
    const src=s.c.createBufferSource()
    src.buffer=sound
    src.playbackRate.value=2**((note+this.key-root)/12)
    const length=Math.min(seconds,sound.duration/src.playbackRate.value-.085)
    const env=bus(stereo(this.output,pan),level*(.92+this.rng()*.15))
    env.gain.setTargetAtTime(0,t+length*.73,.045+length*.047)
    env.gain.linearRampToValueAtTime(0,t+length+.065)
    src.connect(env)
    src.start(t)
    src.stop(t+length+.07)
  }
  private sustain(note:number,t:number,length:number,pan:number){
    const s=this.synth
    const f=440*2**((note+this.key-69)/12)
    const g=bus(stereo(this.output,pan),0)
    g.gain.setValueAtTime(0,t)
    g.gain.linearRampToValueAtTime(.017,t+.71)
    g.gain.linearRampToValueAtTime(.013,t+length-.33)
    g.gain.linearRampToValueAtTime(0,t+length+.65)
    for(const detune of [-3.7,3.7]){
      const o=s.c.createOscillator()
      o.setPeriodicWave(s.soft)
      o.frequency.value=f
      o.detune.value=detune
      o.connect(g)
      o.start(t)
      o.stop(t+length+.68)
    }
  }
  private schedule(night:number,action?:ActionFrame,bank?:Recordings){
    if(!this.step&&this.incoming>=0){
      this.section=this.incoming
      this.incoming=-1
      this.bar=0
    }
    const heat=action?.heat??0,rush=action?.rush??0,pace=action?.pace??0
    const energy=sat(.95*heat+.177*pace+.15*rush)
    const pursuit=action?.rank===5?sat(.66*(action.pressure??0)+.36*pace+.27*rush)*(1-(action.escape??0)):0
    const order=arrangements[this.cycle%2],idx=this.bar%8
    let movement=this.section>=0?this.section:order[Math.floor(this.bar/8)]
    if(movement===3&&energy>.135)movement=1
    const row=phrases[movement]?.[idx],step=this.step
    if(step===0){
      if(!idx)this.key=night>.52?-5:this.cycle%2?-2:0
      const target=(.385+night*.047)*(1-.358*energy-.085*pursuit)*(idx===7?1.058:1)*(1+.012*(this.rng()-.5))
      this.eighth=energy||this.eighth<.36?this.eighth+.67*(target-this.eighth):target
    }
    const t=this.at+this.rng()*.011+(step%2?.013:0),e=this.eighth
    if(row){
      const chord=harmony[row[0]],soft=movement===2||night>.62
      const part=patterns[soft?2+idx%2:(idx+this.cycle)%2][step]
      if(energy>.074&&bank){
        // 篮球和竹片实录构成底鼓与边拍。逃离阶段逐步收去切分音。
        const drive=energy*(1-.47*(action?.escape??0))
        if(!step||step===4||step===3&&drive>.63){
          bank.detail('ball',this.output,t,.164*drive,.572+.073*energy)
          this.play('felt',chord[step===3?1:0]-12,t,e*1.81,.089*drive,-.038)
        }
        if(step===2||step===6)bank.detail('bamboo',stereo(this.output,.162),t,.112*drive,.813+.24*energy)
        if(step%2&&drive>.26)bank.detail('detent',stereo(this.output,step<4?-.29:.24),t,.069*drive,1.31)
        if(step%2&&drive>.5){
          this.play('silk',chord[(step+idx)%3+1],t,e*1.24,.061*drive,.22)
        }
        if(action?.rank===5&&drive>.52){
          const voice=calls[idx%2][step]
          if(voice>=0){
            this.play('glass',chord[voice]+12,t+.007,e*1.79,(.064+.031*pursuit)*drive,.25)
            this.play('felt',chord[0]-12,t+e*.48,e*.89,(.056+.041*pursuit)*drive,-.22)
          }
          // Sixteenth-note pickups grow into an alternating two-bar fill
          // as nearby units close in. The next bar keeps its original phase.
          if(pursuit>.18&&(step===7||step===1||step===5&&idx%2)){
            const beat=t+e*.46
            bank.detail('detent',stereo(this.output,step===7?.31:-.26),beat,.102*pursuit,1.52)
            if(step===7&&pursuit>.52){
              bank.detail('ball',this.output,beat,.13*pursuit,.74)
              this.play('silk',chord[2],beat,e*.8,.077*pursuit,-.16)
            }
          }
        }
      }
      // Arpeggios alternate hands. Only the first attack doubles the fifth.
      if(part>=0&&(idx!==7||step<5)){
        this.play('felt',chord[part],t,e*(part===0?8:4),part===0?.081:.064,-.27+part*.056)
        if(step===0&&movement!==2)this.play('felt',chord[1],t+.039,e*5,.033,-.12)
      }
      if(step===0&&(movement===1||idx===4||idx===6)){
        this.sustain(chord[2],t,8*e,-.37)
        this.sustain(chord[3],t+.053,8*e,.35)
      }
      for(let n=1;n<row.length;n+=3)if(step===row[n]){
        const note=row[n+1],len=row[n+2]
        const touch=(soft?.087:len===1?.089:.115)*(1-.39*energy)
        this.play(movement===2?'felt':'silk',note,t+.018,e*(len+1.7),touch,.15)
        if(len>=3&&idx%2===0)this.play('glass',note+12,t+.049,e*5,.031,-.09)
      }
      if(movement===1&&step===6&&idx%2===1)this.play('glass',chord[4]+12,t,e*4,.044,-.32)
    }
    this.at+=e
    if(++this.step===8){
      this.step=0
      this.bar+=!row&&idx===3?5:1
      if(this.bar===order.length*8){this.bar=0;this.cycle++}
    }
  }
  update(t:number,night:number,action?:ActionFrame,bank?:Recordings){
    // Leave space between movements. Never replay a backlog after a pause or hidden tab.
    if(!this.at||this.at<t-1){
      this.at=t+((action?.heat??0)>.2?.07:.42)
      this.step=0
      if(this.bar>=24)this.bar=0
    }
    if(this.at<t)this.at=t+.012
    while(this.at<t+.32&&this.end===Infinity)this.schedule(night,action,bank)
  }
}
