import type { FightPose } from './contracts'
import {max,min,mix,sat,sin,smooth} from './math'
import {attack,attacks} from './melee-moves'

// Clip fractions within the approach, then within the return. All signatures
// land on the existing simulation contact. Even a cancelled clip has the
// same neutral wrist, head and stance at both endpoints.
type Accent=[number,number,number,number,number]
const phrasing:Record<keyof typeof attacks,Accent>={
  // wind, release, extension fade, follow-through, collar lift
  jab:       [.33,.31,.587,.164,.062],
  cross:     [.391,.365,.631,.214,.078],
  hook:      [.457,.388,.724,.245,.093],
  heavy:     [.535,.539,.698,.293,.121],
  palm:      [.457,.397,.625,.253,.078],
  backhand:  [.473,.432,.711,.278,.071],
  frontKick: [.566,.565,.598,.216,.059],
  sideKick:  [.563,.571,.639,.266,.047],
  push:      [.57,.416,.767,.296,.072],
  rush:      [.365,.362,.686,.219,.108]
}
export function sampleFight(f:FightPose,time:number){
  const {move}=f,q=sat(f.phase),side=f.side<0?-1:1,w=sat(f.weight)
  const heavy=move==='heavy',hook=move==='hook',push=move==='push',rush=move==='rush'
  const backhand=move==='backhand',palm=move==='palm'||backhand
  const sideKick=move==='sideKick',kick=move==='frontKick'||sideKick
  const pattern=attack(move)?phrasing[move]:undefined,contact=attack(move)?attacks[move].contact:0
  const beat=(in0:number,peak:number,out:number)=>smooth(in0,peak,q)*(1-smooth(peak,out,q))
  const wind=pattern?beat(0,contact*pattern[0],contact):0
  const strike=pattern?beat(contact*pattern[1],contact,mix(contact,1,pattern[2])):0
  const swing=pattern?beat(contact*.15,contact*.74,contact+.15):0
  const follow=pattern?beat(contact,mix(contact,1,pattern[3]),mix(contact,1,.84)):0
  const raised=kick?smooth(.049,contact*.681,q)*(1-smooth(sideKick?.716:.69,.963,q)):0
  const open=palm||push?smooth(.01,contact*.61,q)*(1-smooth(.618,.91,q)):0
  const guard=move==='guard'?smooth(0,.787,q):0
  const dodge=move==='dodge'?beat(0,.367,1):0
  const recoil=move==='hit'?beat(0,.205,.759):0
  const catchStep=move==='hit'?beat(.192,.584,.994):move==='dodge'?beat(.42,.749,1):0
  const floor=move==='down'?smooth(.027,.231,q):move==='rise'?1-smooth(.144,.931,q):0
  const brace=move==='rise'?beat(.017,.285,.796):move==='down'?beat(.112,.229,.561):0
  const inhale=sin(time*2.81+.21*sin(time*1.18))
  const idle=.5+.302*sin(time*5.9)+.198*inhale
  // Lateral loading and the late settling pulse drive different links of
  // the spine. The free arm trails the turn even after the hand has stopped.
  const charge=pattern?beat(0,contact*.31,contact):0
  const transfer=pattern?beat(contact*.402,contact*.806,mix(contact,1,.436)):0
  const lag=pattern?beat(contact*.69,mix(contact,1,.155),mix(contact,1,.697)):0
  const recover=pattern?beat(mix(contact,1,.47),mix(contact,1,.733),1):0
  const folding=move==='down'?beat(.019,.118,.319):move==='rise'?beat(.459,.711,.986):0
  const direction=side*(backhand?-1:1)
  const hips=direction*((kick?.095:push?.016:.066)*charge-(kick?.097:push?.024:.109)*transfer+.045*recover)
  const shoulders=direction*((push?.042:.134)*transfer-.094*wind-.105*lag+.029*recover)
    +side*(.166*recoil-.128*catchStep+.113*folding)
  const raise=(pattern?.[4]??0)*(transfer-.49*charge-.71*follow)+.049*guard+.061*recoil
  const head=.037*wind-.064*transfer+.063*lag-.034*recover+.117*catchStep+
    .143*recoil+.076*folding-.173*brace-.056*guard
  const blink=move==='down'?.94*beat(.132,.243,.548):move==='hit'?.96*beat(.018,.158,.506):
    heavy||rush?.36*lag:0
  const power=heavy?1.36:rush?1.28:hook?1.14:move==='cross'?1.07:.89
  const drive=power*strike
  const coil=wind*(heavy?1.05:.55)
  // The shoulders lead the return to stance while the loose hand and hem
  // finish the arc. A kick carries the hips over the supporting foot.
  const arc=palm||hook
  const twist=-.132*(1-strike)+side*(.26*recoil-.123*catchStep+.138*folding+(backhand?-1:1)*
    (push?.04*coil:sideKick?-.39*raised-.41*strike:kick?-.21*raised:
      (arc?.84:.46)*coil-(arc?.59:.407)*drive-(arc?.24:.088)*follow))
  const bend=.096+.011*inhale+.115*guard+.215*dodge-.33*recoil+.42*floor+.185*brace+.119*catchStep-.087*folding+.047*follow-.027*recover+
    (kick?-.16*raised-.153*strike:rush?.296*drive+.31*coil:push?.22*strike-.14*wind:.139*drive+.135*coil)
  const drop=.047+.015*idle+.038*guard+.136*dodge+.033*recoil+.404*floor+.025*brace+.052*catchStep+.024*charge+.017*recover+
    (kick?.032*wind-.026*raised+.052*follow:rush?.102*wind+.058*strike:.066*coil+.015*follow)
  const shift=side*(.109*dodge-.055*recoil+.026*catchStep-.019*charge-.017*recover+
    (kick?-.108*raised:push?0:.027*coil+.048*drive))+.025*floor+.014*brace-.011*folding
  const advance=.012+(kick?.068*strike:rush?.098*strike:push?.086*strike:.043*drive)-.062*coil-.047*recoil+.043*floor+
    .034*brace+.016*follow-.021*recover
  const roll=side*(-.169*dodge+.166*recoil-.062*catchStep+.054*folding-.037*follow+
    (kick?raised*(sideKick?.31:.108):push?0:.045*coil-.093*drive))-.129*floor
  const expression=max(recoil,floor)
  const impact=contact?beat(contact*.53,contact,contact+.16):0
  return {move,w,q,side,heavy,hook,palm,backhand,push,rush,kick,sideKick,wind,coil,strike,swing,drive,guard,dodge,recoil,floor,brace,idle,
    drop,shift,advance,roll,bend,twist,expression,impact,follow,raised,open,hips,shoulders,head,raise,blink,
    recover,transfer,lag,catchStep,folding,inhale}
}
export type FightFrame=ReturnType<typeof sampleFight>

// Relative changes for the planted leg leave the ground solver in charge.
// The free leg blends to a folded knee, extends and folds again before touch-down.
export function legTrack(a:FightFrame,side:number){
  const {q,w,kick,sideKick,strike,raised,swing,follow}=a
  const lead=side===a.side
  let weight=0,thigh=0,hinge=0,tip=0,outward=0,pivot=0
  if(kick){
    if(lead){
      weight=raised
      if(sideKick){
        // The rig uses YZX here. Rolling past horizontal raises the heel
        // while the hip turns the bent leg into the forward contact plane.
        thigh=mix(-1.43,-.46,strike)
        hinge=mix(1.88,.19,strike)
        tip=mix(.12,-.72,strike)
        outward=side*(.43*raised+1.40*strike)
        pivot=-side*(.21*raised+.67*strike)
      }else{
        thigh=-1.47-.41*strike+.18*follow
        hinge=mix(1.81,.20,strike)
        tip=mix(.53,-1.22,strike)
        outward=-side*.12*raised
        pivot=side*.125*raised
      }
    }else pivot=side*(sideKick?.23:.12)*raised
  }else if(a.rush){
    const step=lead?smooth(0,.17,q)*(1-smooth(.17,.42,q)):
      smooth(.27,.49,q)*(1-smooth(.49,.86,q))
    weight=step
    thigh=lead?-1.14:.27-.94*smooth(.45,.79,q)
    hinge=lead?1.18:1.24
    tip=lead?-.14:.76
    pivot=-side*.15*step
  }else if(attack(a.move)){
    // Keep the rear foot grounded while the front foot takes a short step.
    if(side>0){
      const step=smooth(.031,.272,q)*(1-smooth(.274,.516,q))
      weight=(a.heavy?.512:a.push?.318:.407)*step
      thigh=-.793-.083*a.wind;hinge=.966+.167*a.wind;tip=.066-.177*a.transfer
    }
    pivot=-side*(a.push?.05:.16)*strike+side*.044*a.recover
  }else if(a.dodge||a.catchStep){
    const step=lead?a.dodge:a.catchStep
    weight=.478*step
    thigh=-.671-.143*step;hinge=.881+.201*step;tip=.044-.126*step
    outward=side*.127*step
  }
  return {weight:weight*w,thigh,hinge,tip,outward:outward*w,pivot:pivot*w}
}

// World-scale wrist tracks relative to the player's origin. The solver
// preserves the lengths of the arm bones, even during broad arcs.
export function handTrack(a:FightFrame,side:number,eye=0){
  const front=side>0
  const {guard,dodge,recoil,floor,brace,drop,shift,swing,strike,drive}=a
  const swinging=side===a.side
  let x=side*((front?.133:.145)-.049*guard)+shift+.006*a.inhale
  let y=1.26+(front?.006:-.032)+.093*guard+.006*a.idle-drop
  let z=(front?.258:.211)+.029*guard
  let angle=.28+.09*guard,roll=.16,heading=0,open=0
  let pole=-1.2
  if(a.kick){
    // The free arm counterbalances the leg. Keep the other hand close.
    const spread=a.raised*(swinging?1:.32)
    x+=side*(.173*spread+(a.sideKick?.1:.041)*strike+.039*a.follow)
    y-=.183*spread-(swinging?0:.103)*strike
    z-=(swinging?.23:-.043)*a.raised+.14*spread*strike
    roll+=.51*spread+.119*a.follow
    heading=side*.46*spread
    pole+=.62*spread
  }else if(a.rush){
    const drive=swinging?strike:a.wind
    x+=side*(.093*a.wind-(swinging?.195:.055)*strike)
    y-=.185*a.wind+.13*strike+(swinging?0:.20*strike)
    z+=.146*drive-(swinging?.14*a.wind:.386*strike)
    angle+=.48*drive
    heading=-side*1.19*drive
    pole+=.84*drive
  }else if(a.push){
    open=a.open
    x+=side*(.049*a.wind+.015*strike)
    y-=.146*a.wind+.13*strike
    z-=.084*a.wind
    z+=((front?.311:.358)*strike+.041*a.follow)+side*.031*(swing-a.follow)
    angle+=.97*open
    roll+=1.35*open
    heading=side*.155*open
    pole+=.313*a.wind
  }else if(swinging&&a.palm){
    open=a.open
    const inward=a.backhand?-1:1
    x+=side*(a.backhand?-.385*a.wind-.12*strike+.217*a.follow:
      .303*a.wind-.179*strike-.172*a.follow)
    y+=(a.backhand?.092:.017)*a.wind+.016*strike-.08*a.follow
    z+=.277*strike+(a.backhand?.056:-.064)*a.wind+.112*a.follow
    angle+=.37*open
    roll+=(a.backhand?-.384:1.02)*open
    heading=-side*inward*(.85*strike+.47*a.follow)
    pole+=.932*swing+.42*a.follow
    const arc=swing*(1-strike)
    x+=side*(a.backhand?-.021:.034)*arc
    z+=.106*arc
    y+=.065*arc-.038*a.recover
    roll+=.438*a.follow-.133*a.recover
  }else if(swinging){
    x+=side*(.041*a.wind+(a.hook?.237:.035)*swing-(a.hook?.224:.087)*strike)
    y+=(a.heavy?-.215:-.049)*a.wind+(a.heavy?.038:.006)*strike
    z-=(a.heavy?.215:.134)*a.wind
    z+=((a.hook?.29:a.heavy?.37:.339)+(front?0:.05))*strike
    angle=mix(angle,a.heavy?.17:.036,strike)
    roll+=1.18*strike
    pole+=a.hook?1.42*swing:.33*swing
    // Following the arc back exactly reads as a reversed clip.
    const trail=a.follow*(1-strike)+.33*a.recover
    x-=side*(a.hook?.24:.054)*trail
    y-=(a.heavy?.159:.082)*trail
    z+=.077*trail
    roll+=.19*a.follow-.071*a.recover
  }else{
    x-=side*.018*drive
    y+=.06*drive
    z-=.034*drive+.031*a.transfer
    x+=side*(.036*a.lag-.025*a.recover)
    y+=.055*a.wind-.067*a.follow
    angle+=.156*a.wind-.181*a.follow
    if(a.backhand){
      x+=side*.074*a.wind
      y-=.15*a.wind+.105*swing
      z-=.045*a.wind+.062*swing
    }
  }
  x+=side*((swinging?.103:.061)*recoil+.027*dodge+.057*a.catchStep)
  y-=(swinging?.126:.046)*recoil+.043*dodge+.092*a.catchStep
  z-=.082*recoil-(swinging?.113:.019)*a.catchStep
  const low=side>0
  if(eye>.001){
    // Keep the free forearm visible from the real eye camera. During a
    // contact the moving wrist returns to its authored world-space mark.
    const framing=eye*(1-floor)*(1-.65*recoil)
    const relax=framing*(1-((swinging||a.push)?smooth(.22,.911,strike):0))
    x-=side*.017*relax
    y+=relax*(front?.047:.092)
    z+=relax*(front?.036:.065)
    if(a.kick&&!swinging){
      const balance=framing*a.raised
      x=mix(x,side*.173,balance)
      y=mix(y,1.288+.022*a.follow,balance)
      z=mix(z,.347+.027*a.follow,balance)
      heading-=side*.254*balance
    }else if(!swinging&&!a.push&&attack(a.move)){
      const balance=framing*smooth(.01,.64,strike+.51*a.wind+.29*a.follow)
      x=mix(x,side*(a.rush?.212:front?.161:.176),balance)
      y=mix(y,a.rush?1.213:front?1.259:1.236,balance)
      z=mix(z,a.rush?.351:front?.283:.309,balance)
      if(a.backhand){
        const cross=framing*smooth(.043,.162,a.q)*(1-smooth(.253,.417,a.q))
        y-=.148*cross
        z-=.049*cross
      }
    }
  }
  x=mix(x,side*(low?.166:.121),floor)+side*.095*a.folding
  y=mix(y,low?.446:.621,floor)-.056*brace+.023*a.folding
  z=mix(z,low?.306:.284,floor)+.047*brace+.057*a.folding
  angle=mix(angle,low?-.283:.332,floor)
  roll=mix(roll,low?1.33:.308,floor)
  return {x,y,z,angle,roll,pole,heading,close:1-min(1,(low?.96:.373)*floor+.568*recoil+open)}
}
