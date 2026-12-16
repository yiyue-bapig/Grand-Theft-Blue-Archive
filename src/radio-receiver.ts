import type {AudioState} from './contracts'
import {Layer,bus,ease,type Synth} from './audio-synth'
import type {Score} from './audio-score'
import type {ActionFrame} from './audio-action'
import type {Recordings} from './recordings'
import {abs,sat} from './math'

// The three original movements of 穿过莲影 share the campus score cache.
export const tunes=['莲池初晴','穿行长街','月下回廊']
export const order=['顺序循环','随机播放','单曲循环','播放一次','随车选曲']
export const carRadio=(kind?:string)=>!!kind&&kind!=='boat'&&kind!=='cycle'
export const title=(file:File)=>file.name.replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,'').slice(0,90)

// The only source for the local queue is a user file picker. In particular
// never hand a URL, playlist or arbitrary file with an audio suffix to the
// media element. Inspect just the header and stream a single local blob.
export async function audioFile(file:File){
  if(!/\.(mp3|ogg|oga|opus|wav|flac|aac|m4a)$/i.test(file.name)||file.size<12)return false
  try{
    const b=new Uint8Array(await file.slice(0,16).arrayBuffer())
    const head=String.fromCharCode(...b)
    return head.startsWith('OggS')||head.startsWith('fLaC')||head.startsWith('ID3')||
      head.startsWith('RIFF')&&head.slice(8,12)==='WAVE'||head.slice(4,8)==='ftyp'||
      b[0]===255&&(b[1]&224)===224
  }catch{return false}
}

export class Receiver{
  readonly files:File[]=[]
  playing=false
  index=0
  volume=82
  carOnly=false
  order=4
  private candidate=-1
  private since=0
  private manual=false
  private hold=0
  private filter?:BiquadFilterNode
  private gain?:GainNode
  private noise?:Layer
  private track?:Score
  private channel?:GainNode
  private media?:HTMLAudioElement
  private url=''
  private started=false
  private change=0
  private pauseAt=-1
  private fadeAt=-1
  private shuffle:number[]=[]
  private history:number[]=[]
  constructor(private say:(s:string)=>void){}
  get local(){return this.index>=tunes.length}
  get name(){return this.local?title(this.files[this.index-tunes.length]):tunes[this.index]}
  get duration(){return this.media?.duration??0}
  get time(){return this.media?.currentTime??0}
  seek(t:number){if(this.media&&Number.isFinite(t)&&t>=0&&t<=this.duration)this.media.currentTime=t}
  pause(){
    this.change++
    if(this.media&&(this.started||!this.media.paused))this.media.pause()
    this.started=false
    if(this.pauseAt<0&&this.gain){
      this.pauseAt=this.gain.context.currentTime
      ease(this.gain.gain,0,this.pauseAt,.025)
    }
  }
  private release(){
    this.pause()
    this.candidate=-1
    if(this.url){
      this.media!.removeAttribute('src')
      this.media!.load()
      URL.revokeObjectURL(this.url)
      this.url=''
    }
    this.channel?.disconnect()
    this.channel=this.track=undefined
    this.fadeAt=this.pauseAt=-1
  }
  clear(){
    if(this.local){
      this.release()
      this.playing=false
      this.index=0
    }
    this.files.length=this.shuffle.length=this.history.length=0
  }
  select(i:number){
    if(i<0||i>=tunes.length+this.files.length||!Number.isInteger(i))return
    this.release()
    this.index=i;this.playing=true
    this.manual=true
    this.history.length=this.shuffle.length=0
  }
  next(direction=1,auto=false){
    if(auto&&this.order===3){
      this.release()
      this.playing=false
      return
    }
    const start=this.local?tunes.length:0,count=this.local?this.files.length:tunes.length
    let i=this.index
    if(!auto||this.order!==2){
      if(this.order===1&&count>1){
        if(direction<0&&this.history.length){
          this.shuffle.push(i)
          i=this.history.pop()!
        }else{
          if(!this.shuffle.length)for(let n=start;n<start+count;n++)if(n!==i)this.shuffle.push(n)
          this.history.push(i)
          if(this.history.length>64)this.history.shift()
          const n=direction<0?this.shuffle.length-1:Math.floor(Math.random()*this.shuffle.length)
          i=this.shuffle.splice(n,1)[0]
        }
      }else i=start+(i-start+direction+count)%count
    }
    this.release()
    this.index=i;this.playing=true
    this.manual=!auto
  }
  private unavailable(){
    this.playing=false
    this.release()
    this.say('无法播放这首歌，请换一首或选择其他音频格式。')
  }
  private localPlay(s:Synth){
    if(!this.media){
      const ctx=s.c as AudioContext
      const media=new Audio()
      media.preload='metadata'
      ctx.createMediaElementSource(media).connect(bus(this.filter!,.47))
      this.media=media
    }
    const media=this.media
    if(!this.url)media.src=this.url=URL.createObjectURL(this.files[this.index-tunes.length])
    if(media.error){this.unavailable();return}
    if(!this.started){
      const change=++this.change
      this.started=true
      void media.play().catch(()=>{
        if(this.change===change)this.unavailable()
      })
    }
  }
  private connect(s:Synth){
    if(this.gain)return
    const gain=this.gain=bus(s.master,0),f=this.filter=s.c.createBiquadFilter()
    f.type='lowpass';f.Q.value=-1.5
    f.connect(gain)
  }
  prime(s:Synth){
    if(!this.local||!this.playing||!this.volume)return
    try{this.connect(s);this.localPlay(s)}catch{this.unavailable()}
  }
  private driving(now:number,state:AudioState,car:boolean,frame?:ActionFrame){
    if(this.manual){this.hold=now+6;this.manual=false}
    if(this.order!==4||!car||now<this.hold){
      this.candidate=-1
      this.track?.arrange(-1)
      return
    }
    const chase=state.stars>0||(frame?.heat??0)>.21
    const fast=chase||abs(state.speed)>(this.index===1?10.5:16.2)||(state.boost??0)>.54
    const target=fast?1:state.night>.49||(state.rain??0)>.52?2:0
    if(target!==this.candidate){
      this.candidate=target
      this.since=now
      this.track?.arrange(-1)
    }
    if(!this.track)this.index=target
    else if(now-this.since>(chase?.22:1.51))this.track.arrange(target)
  }
  mix(s:Synth,score:Score,now:number,state:AudioState,level:number,frame?:ActionFrame,bank?:Recordings){
    const car=carRadio(state.car)
    const active=this.playing&&(car||!this.carOnly)
    if(!active||!this.volume||!state.volume||!level){
      if(this.gain&&this.pauseAt<0){
        if(this.fadeAt<0){
          this.fadeAt=now+.51
          ease(this.gain.gain,0,now,.098)
        }
        if(now>=this.fadeAt)this.pause()
      }
      return active?0:1
    }
    try{
      this.connect(s)
      const f=this.filter!
      if(this.pauseAt>=0)this.track?.wait(now-this.pauseAt)
      this.pauseAt=this.fadeAt=-1
      if(this.local?this.media?.ended:now>=(this.track?.end??Infinity)){
        if(!this.local&&this.order===4&&car)this.release()
        else this.next(1,true)
        if(!this.playing)return 1
      }
      if(this.local)this.localPlay(s)
      else{
        this.driving(now,state,car,frame)
        if(!this.track)this.track=score.tune(this.channel=bus(f),this.index)
        this.track.update(now,this.index===2?1:.16*this.index,frame,bank)
        this.index=this.track.part
        ease(this.channel!.gain,this.track.end<Infinity?0:1,now,.064)
      }
      const speed=car?sat(abs(state.speed)/24):0
      const open=state.car==='mini'
      ease(f.frequency,car?(open?9670:6740)+speed*740:15900,now,.155)
      ease(this.gain!.gain,level*this.volume*.01*(car?.86+.085*speed:1),now,.115)
      if(car&&speed>.02)this.noise??=new Layer(this.gain!,s.noise,318,.76,.47)
      this.noise?.set(now,speed*(open?.041:.027)*(1+.51*(state.wetness??0)),269+speed*437,.085)
      return this.playing?0:1
    }catch{
      this.unavailable()
      return 1
    }
  }
}
