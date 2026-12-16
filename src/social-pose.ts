import type {Bone, Group} from 'three'
import type {Motion} from './kisaki'
import type {FightFrame} from './kisaki-action'
import type {ActivityFrame} from './kisaki-activity'
import {gestureTime} from './kisaki-motion'
import {clamp,cos,damp,max,mix,PI,sat,sin,smooth,TAU,vec} from './math'

type Aim=(side:number,x:number,y:number,z:number,weight:number,up:number,roll:number,pole:number,heading?:number,centre?:boolean)=>void
const lap=vec(),knee=vec()
const pulse=(t:number,a:number,b:number,d:number)=>smooth(a,b,t)*(1-smooth(b,d,t))

// Timings here run on the simulation clock. The greeting has its own
// beginning, regardless of when the player pressed Q in the walk cycle.
export class SocialPose {
  private greeting=0
  private speaking=false
  private seated=false
  private floorKnown=false
  private floor=0
  private loose=0
  private pendulum=0
  private heel=0
  private reaching=0
  private release=0
  private handSide=0
  private seatedTime=0
  private settle=0
  private rest=0
  private down=0
  private pleased=0
  private wink=0
  private blink=0
  private wonder=0
  private mouth=0
  private pain=0
  private clavicle=0
  private lifting=0
  private arc=0
  private wrist=0
  private swing=0
  private foreground=0
  private elevation=0
  get eye(){return this.foreground}
  wave=0
  bench=0
  seatedLift=0
  reset(){
    this.speaking=this.seated=false
    this.floorKnown=false
    this.floor=this.loose=this.pendulum=this.heel=0
    this.reaching=this.release=this.handSide=0
    this.greeting=this.seatedTime=this.settle=this.rest=this.down=0
    this.pleased=this.wink=this.blink=this.wonder=this.mouth=this.pain=0
    this.wave=this.bench=this.seatedLift=this.clavicle=this.lifting=this.arc=this.wrist=this.swing=0
    this.foreground=this.elevation=0
  }

  body(m:Motion,b:Bone[],fight:FightFrame|undefined,act:ActivityFrame|undefined,wave:number,seat:number){
    const dt=clamp(m.dt,0,.05),hip=b[4].position
    const free=!m.grips&&!m.transfer&&!m.carry&&!m.floor&&!m.ragdoll&&!fight&&!act&&m.rod===undefined
    const allowed=free&&m.steering===undefined&&!m.model
    const onBench=allowed&&m.state==='sit'
    const standing=this.seated&&allowed&&m.state==='idle'&&m.seatWeight!=null&&seat>.001
    const arrived=onBench&&!this.seated
    this.seated=onBench||standing
    this.seatedLift=this.bench=this.wave=this.clavicle=this.lifting=0
    this.loose=this.pendulum=this.heel=0
    let pleased=0,wink=0,blink=0,wonder=0,mouth=0,pain=0

    if(this.seated){
      const fold=4*seat*(1-seat)
      const grounded=smooth(.83,.999,seat)
      this.seatedTime=onBench&&grounded>.92?this.seatedTime+dt:standing?this.seatedTime:0
      const t=this.seatedTime
      const contact=standing?smooth(.426,.997,seat):1
      const relax=contact*smooth(.12,.93,t),breath=sin(t*1.67-.25)
      this.settle=contact*pulse(t,0,.122,.39)
      const y=b[4].parent!.getWorldPosition(lap).y
      if(arrived){
        this.floorKnown=seat<.202
        this.floor=y
      }
      // Observe the approach height instead of assuming a ground-floor
      // bench. Shoes reaching a low stool stay still. On higher seats each
      // shin settles into its own pendulum and the toe relaxes downward.
      if(this.floorKnown){
        this.loose=grounded*smooth(.005,.087,y-this.floor-.151)
        this.pendulum=this.loose*sin(10.07*t)*Math.exp(-3.12*t)
        this.heel=this.loose*pulse(t,2.7,3.82,5.9)*cos(5.69*t)
      }
      // Slide the palms down onto the lap after the weight reaches the seat.
      // Standing reverses the order. The palms release before full extension.
      this.bench=smooth(.073,.9,seat)
      this.rest=relax
      this.down=standing?fold:0
      const check=contact*(pulse(t,2.55,3.97,5.52)-.69*pulse(t,6.09,7.41,8.97))
      const shift=.009*check+.006*relax*sin(t*.872)
      const lean=fold*(standing?.203:.087)+.046*this.settle+
        relax*(.032+.014*breath+.041*check)
      hip.x+=shift
      hip.z+=fold*(standing?.036:-.022)
      hip.y-=.007*this.settle
      b[6].rotation.x+=.63*lean
      b[7].rotation.x+=.37*lean
      b[7].rotation.y+=.076*check
      b[7].rotation.z+=shift*1.38
      b[8].rotation.x-=.29*lean
      b[9].rotation.x+=.112*fold-.39*lean+.048*check
      b[9].rotation.y+=.212*check
      b[9].rotation.z-=shift*2.37
      // Allow for the sole thickness at the lower public benches.
      this.seatedLift=grounded*(.037+.009*this.settle)-.089*this.loose
      blink=.58*contact*pulse(t,.022,.101,.193)
      pleased=.16*relax
    }else this.seatedTime=this.settle=this.rest=this.down=0

    const touch=m.grips?.kind==='touch'&&!m.model&&!act&&!fight&&!m.transfer?m.grips:undefined
    if(touch){
      const s=this.handSide=touch.right?-1:1,pressure=sat(touch.weight)
      const lag=this.reaching=damp(this.reaching,pressure,15,dt)
      const follow=this.release=clamp(lag-pressure,-.4,.4)
      const step=1-smooth(.14,1.67,m.speed)
      hip.x+=s*step*(.027*pressure+.018*follow)
      hip.z+=step*(.02*pressure-.042*follow)
      b[5].rotation.y+=s*.048*lag
      b[6].rotation.z-=s*(.084*lag-.027*follow)
      b[7].rotation.y-=s*(.112*pressure-.061*follow)
      b[9].rotation.y+=s*.091*lag
      b[9].rotation.x+=.061*follow
      blink=.37*max(0,follow)
    }else this.handSide=this.reaching=this.release=0

    const request=allowed&&!m.gesture&&((m.wave??0)>.001||m.state==='wave')
    const help=allowed&&!m.gesture&&!this.seated&&wave>.001
    this.foreground=damp(this.foreground,m.firstPerson?1:0,25,dt)
    this.elevation=damp(this.elevation,clamp(m.viewPitch??0,-.419,.634),14,dt)
    if(request&&!this.speaking)this.greeting=0
    this.speaking=request
    if(help){
      if(this.greeting>1.341&&(m.wave??0)>.567)this.greeting=.159
      const t=this.greeting+=dt
      const lift=smooth(.022,.249,t)
      const swing=smooth(.158,.332,t)*(1-smooth(.853,1.302,t))
      const cycle=TAU*(t-.244)*(1.836-.097*t)
      const tap=pulse(t,.063,.209,.427),release=pulse(t,.906,1.151,1.416)
      const energy=wave*(m.firstPerson?.68:1)
      this.wave=wave
      this.lifting=lift
      this.swing=swing
      this.arc=sin(cycle)*swing
      this.wrist=sin(cycle-.713)*swing
      this.clavicle=wave*(.142*tap+.099*lift+.026*this.arc-.039*release)
      const freeLeg=1-smooth(.16,1.61,m.speed)
      hip.x-=energy*freeLeg*(.019*lift-.014*release)
      hip.y-=energy*freeLeg*(.018*tap+.014*release)
      b[6].rotation.z-=energy*(.035*lift-.017*release)
      b[7].rotation.y+=energy*(.097*tap+.061*lift+.024*this.arc)
      b[8].rotation.x+=energy*(.064*tap-.033*release)
      b[9].rotation.x+=energy*(.054*tap-.039*pulse(t,.265,.417,.739))
      b[9].rotation.y-=energy*.071*lift
      mouth=wave*(.112*tap+.072*pulse(t,.201,.347,.51))
      pleased=wave*(.126+.118*swing)
      blink=wave*.47*pulse(t,.704,.781,.912)
    }else this.greeting=0

    if(fight){
      const {w,hips,shoulders,head,side,expression}=fight
      // An upper-body accent travels through the hips and rib cage.
      // The chin returns to the focal point ahead of the hands.
      b[5].rotation.y+=hips*w
      b[6].rotation.y-=.29*w*shoulders
      b[7].rotation.y+=.74*w*shoulders
      b[8].rotation.x+=head*w*.31
      b[9].rotation.x+=head*w*.69
      b[9].rotation.y-=.51*w*shoulders
      b[9].rotation.z+=side*head*w*.31
      blink=w*fight.blink
      pain=w*expression*.48
    }else if(act){
      const {w,breath,counter,eye}=act
      b[5].rotation.y-=w*.38*counter
      b[6].rotation.x+=w*.63*breath
      b[7].rotation.x+=w*.37*breath
      b[7].rotation.y+=w*counter
      b[8].rotation.x-=w*.62*breath
      b[9].rotation.y+=w*(eye-.46*counter)
      b[9].rotation.z+=w*.24*eye
    }else if(m.gesture){
      const {kind,time}=m.gesture
      const q=sat(time/gestureTime[kind]),w=smooth(.025,.311,q)*(1-smooth(.764,.98,q))
      if(kind==='photo'){
        pleased=.88*w
        wink=.89*pulse(q,.366,.511,.732)
        mouth=.043*w
      }else if(kind==='five'){
        pleased=.694*w
        blink=.49*pulse(time,.336,.4,.497)
        mouth=.132*pulse(time,.203,.38,.59)
      }else if(kind==='dance'){
        pleased=w*(.59+.26*sin(time*4.9))
        mouth=.118*w*(.51+.49*cos(time*10.996))
        blink=.78*pulse(time,.38,.453,.56)
      }else if(kind==='collar'){
        blink=.88*pulse(q,.352,.406,.479)
        pleased=.348*pulse(q,.426,.771,.99)
      }else if(kind==='throw')mouth=.113*w
    }
    if(m.ragdoll){
      const {getUp,time,impact}=m.ragdoll
      const flinch=pulse(time,.018,.104,.303)
      wonder=.42*flinch
      pain=(.57+.26*impact)*(1-smooth(.473,1,getUp))
      blink=max(.79*impact,pain*smooth(.075,.299,time))
      mouth=.21*flinch+.14*pulse(getUp,.146,.494,.917)
    }else if(m.floor?.spill){
      const f=m.floor
      pain=.68*(1-smooth(.357,.94,f.recovery))
      blink=.8*pulse(f.time,.072,.218,.471)
      wonder=.57*pulse(f.time,.021,.101,.193)
      mouth=.14*blink
    }
    this.pleased=damp(this.pleased,pleased,16,dt)
    this.wink=damp(this.wink,wink,28,dt)
    this.blink=blink
    this.mouth=damp(this.mouth,mouth,24,dt)
    this.wonder=damp(this.wonder,wonder,24,dt)
    this.pain=damp(this.pain,pain,15,dt)
  }
  shoulder(bone:Bone,s:number,fight?:FightFrame,act?:ActivityFrame){
    if(fight){
      const w=fight.w,swinging=s===fight.side||fight.push
      bone.rotation.z+=s*w*(swinging?fight.raise:-fight.raise*.33)
      bone.rotation.y-=s*w*fight.shoulders*(swinging?1:-.53)
    }else if(act){
      const lift=s>0?act.leftLift:act.rightLift
      bone.rotation.z+=s*lift*act.w
      bone.rotation.y-=s*lift*act.w*.61
    }else if(this.wave>.001){
      bone.rotation.z+=s*(s<0?this.clavicle:-.214*this.clavicle)
      bone.rotation.y-=this.clavicle*.363
    }else if(this.handSide){
      const reach=this.handSide===s
      bone.rotation.y+=s*(reach?-.121:.073)*this.reaching
      bone.rotation.z+=s*(reach?.087:-.031)*(this.reaching-this.release)
    }else if(this.bench>.001)bone.rotation.z-=s*(.041*this.rest+.023*this.settle)
  }
  swingLeg(s:number){
    return this.loose*(.056+s*.017)+this.pendulum*(s<0?.193:.121)+this.heel*(s>0?.167:-.023)
  }
  relaxToe(s:number){
    return this.loose*(.302-s*.031)-.063*this.pendulum+this.heel*(s>0?.091:-.015)
  }
  lap(root:Group,b:Bone[],s:number,aim:Aim){
    const i=s>0?103:99
    const t=this.seatedTime,move=this.rest*pulse(t,3.7,4.8,6.01)
    // Rest the palm on the actual thigh even when the shin swings.
    root.worldToLocal(b[i].getWorldPosition(lap).lerp(b[i+1].getWorldPosition(knee),
      .674+.061*s-.074*this.rest+.079*this.down))
    lap.x+=s*(.035-.022*this.rest-.009*s*move)
    lap.y+=.107+.009*s+.014*move+.013*this.down
    lap.z+=.045+.019*s*move
    const w=this.bench
    aim(s,lap.x+s*.076*(1-w),lap.y,lap.z+.088*(1-w),w,
      -.132+.103*this.down,1.404,-.36,-s*mix(.29,.54,this.rest),true)
  }
  hello(aim:Aim){
    const lift=this.lifting,t=this.greeting
    const lead=cos(TAU*(t-.244)*(1.836-.097*t))
    // From the eye camera a palm beside the temple is outside the view.
    // Wave a little farther forward, keeping the player's hand on screen.
    const close=this.foreground
    aim(-1,-.254-.041*lift-.075*this.arc+close*(.149+.031*this.arc),
      1.023+.335*lift+.026*this.swing*lead*lead-close*(.081+.269*this.elevation),
      .202-.066*lift+.042*this.wrist+close*(.196-.022*this.wrist),
      this.wave,.63+.67*lift-.214*this.wrist,
      1.446+.153*this.wrist,-.49+.214*lift,-.106-.47*this.arc)
  }
  expression(goal:Float32Array){
    goal[0]=max(goal[0],this.blink)
    const smile=this.pleased*(1-this.pain)
    goal[17]=sat(goal[17]+.72*smile)
    goal[23]=sat(goal[23]+.48*smile)
    goal[22]=max(goal[22],this.pain)
    goal[8]=this.wonder*(1-goal[0])
    goal[9]=max(goal[9],this.mouth)
    goal[2]=this.wink*(1-max(goal[0],goal[1]))
  }
}
