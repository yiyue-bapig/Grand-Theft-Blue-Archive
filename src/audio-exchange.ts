import type {Vector3} from 'three'
import type {GameCue} from './contracts'
import type {GearTake,Recordings} from './recordings'
import {bus,ease} from './audio-synth'
import {exchangeTiming} from './relic-motion'
import {gearLoadTime} from './gear-profile'

const beats=['Start','Touch','Release','Present','Land','Finish'] as const
const progress=exchangeTiming.map(({touch,release,present,land,finish})=>[0,touch,release,present,land,finish])
export const playerLoadCue=(key:string)=>key.startsWith('gearLoad')&&
  /^gearLoad(?:Stop|(?:Start|Touch|Release|Present|Land|Finish)[1-5])$/.test(key)

// The player's track has no position. Each NPC keeps the same position object
// across frames, including camera cuts and changes of direction.
export function cueLoadProgress(cue:GameCue,style:number,before:number,after:number,at?:Vector3){
  if(before===after||!Number.isFinite(before+after))return
  if(after<before)cue('gearLoadStop',at)
  if(after<=0||!Number.isInteger(style)||style<1||style>5)return
  const from=after<before?0:Math.max(0,before),marks=progress[style]
  for(let i=0;i<beats.length;i++){
    if(i===0?from===0:from<marks[i]&&after>=marks[i]){
      cue('gearLoad'+beats[i]+style,at,at ? .55 : .84)
    }
  }
}

type SetId=1|2|3|4|5
type Detail=Parameters<Recordings['detail']>[0]
type Hit=[hold:number,main:GearTake,gain:number,rate:number,extra?:[Detail,number,number]]
type Row=[Hit,Hit,Hit,Hit,Hit,Hit]
// Each gesture has a distinct contour. The two recordings in a beat share a
// start time and one envelope, so time dilation cannot expose a second accent.
const gestures:Record<SetId,Row>={
  // Light contact, a fine bright click and a short, clean return.
  1:[
    [.107,'pad',.089,1.31,['flick',.081,1.29]],
    [.084,'tab',.194,1.24],
    [.051,'clack',.181,1.31,['detent',.061,1.19]],
    [.135,'travel',.171,1.28],
    [.119,'clack',.271,1.113,['detent',.097,1.26]],
    [.073,'tab',.132,1.36]
  ],
  // A wider slide with an audible metal ring at the central accent.
  2:[
    [.158,'pad',.107,.94,['bag',.092,.937]],
    [.203,'travel',.218,.974],
    [.082,'tab',.216,.952],
    [.153,'clack',.175,1.06,['pivot',.088,1.23]],
    [.189,'alloy',.191,.888,['metal',.11,.93]],
    [.107,'clack',.167,1.036]
  ],
  // A quick double tap separated by the visible crossing.
  3:[
    [.082,'tab',.118,1.52,['flick',.069,1.47]],
    [.116,'travel',.174,1.47],
    [.062,'clack',.166,1.52],
    [.081,'tab',.206,1.395,['detent',.074,1.53]],
    [.096,'clack',.239,1.358,['pivot',.061,1.29]],
    [.088,'pad',.114,1.32,['flick',.074,1.27]]
  ],
  // Muted wood and a deeper return stroke.
  4:[
    [.179,'fibre',.094,.884,['bag',.093,.839]],
    [.171,'clack',.192,.832,['wood',.092,1.071]],
    [.103,'travel',.231,.846],
    [.181,'tab',.164,.852,['paper',.077,.94]],
    [.209,'fibre',.228,.795,['wood',.112,.804]],
    [.146,'clack',.176,.887]
  ],
  // A long, heavy sweep, a dull landing and a small after-click.
  5:[
    [.239,'travel',.167,.756,['bag',.104,.779]],
    [.197,'alloy',.145,.721],
    [.098,'fibre',.162,.696],
    [.244,'pad',.172,.737,['pivot',.101,.824]],
    [.222,'clack',.261,.701,['metal',.129,.729]],
    [.077,'tab',.134,.869,['detent',.059,.918]]
  ]
}

type Live={gain:GainNode;begin:number;until:number}
type Origin=Vector3|undefined
export class ExchangeSound {
  private active=new Map<Origin,Live[]>()
  constructor(private bank?:Recordings){}
  private hit(id:SetId,i:number,out:AudioNode,t:number,strength:number){
    const [hold,sample,gain,rate,extra]=gestures[id][i]
    const clip=bus(out,strength)
    ease(clip.gain,0,t+hold,.013)
    this.bank!.gear(sample,clip,t,gain,rate)
    if(extra)this.bank!.detail(extra[0],clip,t,extra[1],extra[2])
    return {gain:clip,begin:t,until:t+hold+.15}
  }
  stop(at:Origin,now:number){
    const clips=this.active.get(at)
    if(!clips)return
    for(const clip of clips){
      // A propagation delay can leave a future onset in the same frame.
      // Silence it immediately and only fade clips that have already begun.
      if(clip.begin>=now)clip.gain.gain.setValueAtTime(0,now)
      else if(clip.until>now)ease(clip.gain.gain,0,now,.005)
    }
    this.active.delete(at)
  }
  stopAll(now:number){for(const at of this.active.keys())this.stop(at,now)}
  prune(now:number){
    if(!this.active.size)return
    for(const [at,clips] of this.active){
      while(clips.length&&clips[0].until<=now)clips.shift()
      if(!clips.length)this.active.delete(at)
    }
  }
  stage(key:string,at:Origin,out:AudioNode,t:number,strength:number){
    if(!this.bank)return
    const style=Number(key.at(-1)) as SetId
    const index=beats.findIndex(beat=>key==='gearLoad'+beat+style)
    if(index<0)return
    const clips=this.active.get(at)??[]
    clips.push(this.hit(style,index,out,t,strength))
    this.active.set(at,clips)
  }
  // Retain the old single-event interface for the isolated cue sheet.
  // The two game rigs always use the progress-driven stage method above.
  sequence(id:SetId,out:AudioNode,t:number){
    if(!this.bank)return
    for(let i=0;i<beats.length;i++)this.hit(id,i,out,t+gearLoadTime[id]*progress[id][i],1)
  }
}
