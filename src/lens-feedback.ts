import {clamp,cos,PI,sin,smooth} from './math'

// Animation keys in fractions of picture height and seconds. Keep them
// independent of world scale and of the current lens magnification.
const beats=[
  {lift:.026,side:.0040,peak:.057,end:.274},
  {lift:.037,side:.0056,peak:.068,end:.327},
  {lift:.019,side:.0044,peak:.045,end:.206},
  {lift:.048,side:.0031,peak:.082,end:.427},
  {lift:.066,side:.0073,peak:.097,end:.491}
]
type Beat={shape:typeof beats[number],age:number,weight:number,side:number}

/** Additive, finite camera gestures. Never integrate a displacement
 * back into the player's look input, even at the vertical look limits. */
export class ViewFeedback {
  private playing:Beat[]=[]
  private sequence=0
  pitch=0
  yaw=0
  get active(){return this.playing.length>0}
  clear(){
    this.playing.length=0
    this.sequence=this.pitch=this.yaw=0
  }
  add(slot:number){
    const shape=beats[slot-1]
    if(!shape||!Number.isInteger(slot))return
    // More than one simulation tick can precede a presentation. Give
    // coinciding events extra weight without building a queue on pause.
    const last=this.playing[this.playing.length-1]
    if(last&&last.age===0&&last.shape===shape){
      last.weight=Math.min(1.5,last.weight+.25)
      return
    }
    const phase=++this.sequence*2.4
    this.playing.push({shape,age:0,weight:1+.068*cos(phase),side:sin(phase)})
  }
  step(dt:number,field:number,shake:number){
    if(!this.active||!(dt>0))return
    let x=0,y=0,count=0
    for(const beat of this.playing){
      const {peak,end,lift,side}=beat.shape
      const t=beat.age+=Math.min(dt,.1)
      if(t>=end)continue
      this.playing[count++]=beat
      // The shorter upward stroke leads the lateral sway. Both ends of
      // each curve are flat, including the end of the opposing side arc.
      const tail=1-smooth(peak,end,t)
      y+=lift*beat.weight*smooth(0,peak,t)*tail*tail
      const lag=peak*1.35
      x+=side*beat.side*smooth(0,lag,t)*(1-smooth(lag,end,t))*cos(PI*t/end)
    }
    this.playing.length=count
    const motion=clamp(shake,0,1),gain=.22+.78*smooth(0,.30,motion)+.26*smooth(.30,1,motion)
    const scale=2*Math.tan(field*PI/360)
    // Limit overlapping gestures softly. At minimum motion keep just a
    // small vertical cue and suppress lateral movement entirely.
    this.pitch=-Math.atan(scale*gain*.080*Math.tanh(y/.080))
    this.yaw=Math.atan(scale*smooth(0,.30,motion)*.014*Math.tanh(x/.014))
  }
}
