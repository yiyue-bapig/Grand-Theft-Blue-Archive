import {damp,mix,PI,sat,sin,smooth,vec} from './math'
import {exchangePose,exchangeTiming} from './relic-motion'

// Each silhouette has its own weight and shoulder follow-through.
// The hands and the prop draw from a single animation clock.
const gestures=[
  {weight:.86,delay:.077,rock:-.115},
  {weight:1,delay:.086,rock:.123},
  {weight:.73,delay:.046,rock:-.183},
  {weight:1.14,delay:.108,rock:.089},
  {weight:1.32,delay:.129,rock:-.057}
]
const shape=(t:number,start:number,peak:number,end:number)=>
  smooth(start,peak,t)*(1-smooth(peak,end,t))

export class GestureMotion {
  readonly target=vec()
  // The hand, shoulder and hair reach their animation peaks on different
  // ticks. The signed curves include the small return past neutral.
  hand=0
  shoulder=0
  chest=0
  head=0
  roll=0
  load=0
  rise=0
  pressure=0
  display=0
  exchange=0
  relax=0
  touch=0
  cant=0
  turn=0
  air=0
  land=0
  private float=0
  reset(){
    this.hand=this.shoulder=this.chest=this.head=this.roll=0
    this.load=this.rise=this.pressure=this.display=this.touch=this.exchange=this.relax=0
    this.cant=this.turn=this.air=this.land=this.float=0
  }
  sample(style:number,t:number,q:number,dt:number,airborne:boolean,vy:number,landing:number,camera:number){
    const g=gestures[style-1]
    const short=style===3,wide=style===5
    const initial=shape(t,-.026,short?.143:.121,.433)
    const bounce=shape(t,.247,.55,.924)
    const finish=shape(t,.638,.88,1.22)
    this.hand=damp(this.hand,initial-.364*bounce+.082*finish,short?87:68,dt)
    const delayed=t-g.delay
    const pulse=shape(delayed,-.051,.131,.49)-.343*shape(delayed,.325,.617,1.02)
    this.shoulder=damp(this.shoulder,g.weight*pulse,short?72:51,dt)
    this.chest=damp(this.chest,this.shoulder,wide?22:31,dt)
    this.head=damp(this.head,this.chest,17,dt)
    this.roll=g.rock*(.58*this.hand+.28*this.shoulder)
    const u=sat(q)
    const {touch,release,present,land,finish:rest}=exchangeTiming[style]
    this.exchange=exchangePose(style,u,this.target,false,camera)
    const anticipation=shape(u,0,touch,release)
    const first=shape(u,touch,release,land)
    const second=shape(u,present,land,rest)
    const pass=shape(u,release-.061,present,land-.043)
    const settle=shape(u,land,rest,1)
    const triple=short?shape(u,release-.075,present+.059,land):0
    this.load=.23*anticipation+first+.19*pass-.39*settle
    this.rise=second-.22*settle+.264*triple
    this.pressure=g.weight*(.71*first+.32*pass-.37*second+.179*settle)
    this.display=smooth(0,touch+.069,u)*(1-smooth(land,rest,u))
    this.touch=anticipation+.76*second
    this.relax=shape(u,release-.058,(release+present)*.5,present+.062)
    const sweep=style===1?first-.58*second:style===2?.79*first-.47*pass+.31*settle:
      short?.74*first-.67*triple+.34*second:style===4?pass-.54*second:.74*first+.42*pass-.41*second
    this.cant=g.rock*sweep+.062*sin(PI*u)*second
    this.turn=.097*g.weight*(first-.62*second)+.066*triple
    this.air=damp(this.air,airborne?1:0,airborne?17:23,dt)
    this.float=damp(this.float,this.air*sat(.5-vy*.067),13,dt)
    this.land=damp(this.land,landing,landing>this.land?31:16,dt)
  }
  drift(camera:number){
    return mix(.027,.013,camera)*(this.float-.57*this.air)-.039*this.land
  }
}
