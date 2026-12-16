import {abs,clamp,damp,max,mix,sat,sin,smooth} from './math'
import type {Motion} from './kisaki'
import type {Grounding} from './locomotion'

// Original local-pose tracks, sampled in travel phase. A step begins when
// the heel touches down. The two hips change height twice in a cycle, but
// pelvic rotation, side transfer and each arm have one period. All tracks
// wrap with a continuous derivative including at a change of support.
function curve(row:number[],t:number){
  const n=row.length,x=(t-Math.floor(t))*n,k=Math.floor(x),u=x-k
  const a=row[(k+n-1)%n],b=row[k],c=row[(k+1)%n],d=row[(k+2)%n]
  return b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a)))
}

// Vertical hip offsets in metres. Walking comes up on the stance leg.
// During a run the high point is later, after the toe has left the floor.
const walk=[-.057,-.067,-.058,-.037,-.022,-.014,-.019,-.038]
const jog=[-.062,-.083,-.082,-.064,-.035,-.009,.001,-.029]
const run=[-.073,-.101,-.102,-.078,-.042,-.012,.006,-.021]
const weight=[.04,.39,.74,.936,1,.89,.69,.34,-.04,-.39,-.74,-.936,-1,-.89,-.69,-.34]
const pelvis=[1,.832,.548,.277,-.012,-.421,-.762,-.961,-1,-.832,-.548,-.277,.012,.421,.762,.961]
const shoulder=[.927,1,.839,.52,.169,-.203,-.548,-.816,-.927,-1,-.839,-.52,-.169,.203,.548,.816]
const hand=[.927,1,.878,.571,.154,-.29,-.672,-.895,-1,-.937,-.761,-.479,-.124,.224,.552,.77]
const bend=[.354,.14,.086,.125,.277,.531,.824,.98,.994,.929,.864,.792,.751,.69,.578,.475]
const toeLoad=[.107,.82,1,.706,.275,.047,0,.012]

// Dedicated forward sprint. One cycle begins at left-foot contact.
// Load the pelvis quickly, spend the second part of each step airborne,
// and let the wrist trail the shoulder on the change of direction.
const dashHeight=[-.078,-.104,-.092,-.062,-.019,.012,.016,-.025]
const dashPitch=[.369,.397,.388,.354,.336,.324,.334,.357]
const dashHips=[.84,.48,.12,-.29,-.72,-1,-1.18,-1.09,-.84,-.48,-.12,.29,.72,1,1.18,1.09]
const dashChest=[.98,.74,.29,-.14,-.61,-.995,-1.13,-1.12,-.98,-.74,-.29,.14,.61,.995,1.13,1.12]
const dashArm=[.73,.32,-.108,-.482,-.692,-.789,-.811,-.703,-.461,-.063,.43,.793,.98,1.034,.999,.922]
const dashFlex=[.891,.957,1.087,1.309,1.508,1.616,1.602,1.527,1.481,1.373,1.257,1.174,1.049,.981,.935,.896]
const dashWrist=[-.09,-.08,-.024,.069,.121,.126,.102,.1,.077,.055,.014,-.036,-.097,-.149,-.156,-.128]

function lift(step:number,pace:number,sprint:number){
  return mix(mix(curve(walk,step),curve(jog,step),pace),curve(run,step),sprint)
}
export function cameraStep(g:Grounding){
  const pace=sat(g.run/.63),sprint=sat((g.run-.63)/.37)
  const middle=-.0395-.005*pace-.006*sprint
  const offset=mix(lift(2*g.phase,pace,sprint)-middle,curve(dashHeight,2*g.phase)+.044,g.sprint??0)
  const travel=clamp(offset/(.028+.015*pace+.012*sprint),-1,1)
  return .012*g.move*travel*(1-.31*abs(g.stairs))
}

// Short-lived body inertia is driven by measured acceleration, not the
// movement keys. A blocked character cannot continue running in place.
export class StridePose {
  bob=0
  shift=0
  advance=0
  lower=0
  lean=0
  bank=0
  twist=0
  counter=0
  tilt=0
  lift=0
  yaw=0
  lag=0
  stop=0
  push=0
  sprint=0
  shoulderLag=0
  headLead=0
  private settle=0
  private landingLoad=0
  private stance=0
  private phase=0
  private pivot=0
  private leanRate=0
  private bankRate=0
  private swayRate=0
  private effort=0
  private side=0
  private yawLag=0
  private step=0
  private facing=1
  reset(){
    this.lean=this.bank=this.pivot=this.leanRate=this.bankRate=0
    this.stop=this.push=this.swayRate=this.side=this.yawLag=this.effort=this.lag=0
    this.shoulderLag=this.headLead=this.settle=this.landingLoad=this.stance=0
    this.facing=1;this.sprint=0
  }
  sample(m:Motion,dt:number,phase:number,move:number,runWeight:number,forward:number,side:number,
      movingTurn:number){
    const g=m.grounding,step=phase*2
    const crouch=sat(m.crouch??0)
    const pace=sat(runWeight/.63),sprint=sat((runWeight-.63)/.37)
    const turn=g?.turn??0
    const weightShift=curve(weight,phase+.057*pace)
    const compression=curve(toeLoad,step)
    const calm=1-.58*crouch-.31*abs(g?.stairs??0)
    const weightMove=move*calm
    // As stance shortens the leading knee reaches its extreme earlier,
    // while the shin and heel are still unfolding. Advance the arm drive
    // with that knee, allowing a little follow-through at the wrist.
    const advance=.022+.176*runWeight
    this.step=phase+advance
    this.phase=phase
    const fast=this.sprint=g?.sprint??0
    this.bob=mix(lift(step,pace,sprint),curve(dashHeight,step),fast)*calm
    this.push=g?.push??0
    this.stop=damp(this.stop,g?.brake??0,(g?.brake??0)>this.stop?31:12,dt)
    this.side=damp(this.side,g?.sidePush??0,17,dt)
    this.pivot=damp(this.pivot,abs(turn)*(1-move),19,dt)
    this.yawLag=damp(this.yawLag,turn,12,dt)
    // The supporting shoe takes the load first. Retain its side through
    // the short double-support interval and let the upper body recoil
    // after the legs straighten. Never infer support from input keys.
    const stepLoad=g?g.feet[0].plant-g.feet[1].plant:0
    this.stance=damp(this.stance,stepLoad,abs(stepLoad)>.18?25:6,dt)
    const impact=this.landingLoad=damp(this.landingLoad,g?m.landing??0:0,19,dt)
    const catchLoad=this.stop+.84*impact
    this.settle=damp(this.settle,catchLoad,9,dt)
    this.shoulderLag=clamp(catchLoad-this.settle,-.44,.66)
    const brace=this.stance*catchLoad*(1-.72*crouch)
    const curveLoad=this.yawLag*weightMove
    const grade=g?.grade??0
    this.headLead=damp(this.headLead,.127*curveLoad+.042*(turn-this.yawLag),21,dt)
    this.facing=damp(this.facing,clamp(forward+.288*abs(side),-1,1),22,dt)
    this.effort=weightMove*(1-.35*abs(side))
    // The shoe and knee take the impulse first. Chest pitch and roll
    // catch up on damped springs so braking leaves a small follow-through.
    const lean=mix(.052+.089*pace+.104*sprint,curve(dashPitch,step),fast)*forward*move+
      .176*this.push+.043*this.stop+.044*compression*runWeight*weightMove+
      .073*this.shoulderLag+.066*grade*weightMove*forward
    const bank=-(.024+.022*fast)*movingTurn*move-.073*side*move-.11*this.side-
      .047*curveLoad-.041*brace
    this.leanRate=(this.leanRate+dt*426*(lean-this.lean))/(1+dt*(28+426*dt))
    this.bankRate=(this.bankRate+dt*393*(bank-this.bank))/(1+dt*(27+393*dt))
    this.lean+=dt*this.leanRate
    this.bank+=dt*this.bankRate
    this.swayRate=damp(this.swayRate,.041*this.side+.014*turn,11,dt)
    this.advance=.042*this.push-.038*this.stop*forward+.012*(compression-.5)*weightMove+.025*fast
    this.lower=.071*this.stop+.026*this.pivot+.023*abs(this.side)+.027*max(0,this.push)+
      .04*max(0,-(g?.grade??0))*move
    this.shift=weightShift*((.036-.014*pace)*weightMove+.04*this.pivot)+this.swayRate+
      .016*brace+.01*curveLoad
    this.tilt=weightShift*(.055*weightMove+.067*this.pivot)+.043*brace
    this.twist=mix(curve(pelvis,phase+.628*advance),curve(dashHips,phase),fast)*this.effort*this.facing
    this.counter=mix(curve(shoulder,this.step),curve(dashChest,phase),fast)*this.effort*this.facing
    this.yaw=clamp(.187*this.yawLag+.089*side*move,-.216,.216)
    this.lag=damp(this.lag,-.207*this.yawLag*(1-.76*move),13,dt)
    this.lift=runWeight*weightMove*(.034+.037*compression)+.067*this.stop
  }
  sweep(side:number,run:number){
    const u=this.step+(side<0?.5:0)
    const drive=mix(curve(hand,u-.013*run)*(.332+.447*run),curve(dashArm,this.phase+(side<0?.5:0)),this.sprint)
    return drive*this.facing*(1+.136*max(0,this.push))+
      side*(.12*this.pivot-.083*this.stop)
  }
  curl(side:number,run:number){
    const drive=curve(bend,this.step+(side<0?.5:0))
    return mix(.112+.726*run+(.165+.277*run)*drive,curve(dashFlex,this.phase+(side<0?.5:0)),this.sprint)
  }
  wrist(side:number,ordinary:number){
    return mix(ordinary,curve(dashWrist,this.phase+(side<0?.5:0)),this.sprint)
  }
}

// Preserve the leg that was in support when the character left the
// ground. A drop off a roof has no push-off. A running jump keeps a
// scissor pose while a jump in place raises both arms and folds both
// knees. Landing readiness comes from the walker's real height probe.
export class FlightPose {
  private travelling=0
  private support=1
  private previous=0
  private previousSide=0
  private previousForward=1
  private airborne=false
  private age=0
  private jump=0
  private fore=0
  private pull=0
  private rise=0
  private unwind=0
  private float=0
  lateral=0
  load=0
  twist=0
  lean=0
  reach=0
  ready=0
  spread=0
  tilt=0
  reset(){
    this.previous=this.age=this.previousSide=this.lateral=this.float=0
    this.previousForward=1
    this.airborne=false
  }
  sample(m:Motion,dt:number,phase:number,airborne:boolean){
    if(!airborne){
      if(m.grounding){
        this.previous=phase
        this.previousSide=clamp((m.localX??0)/max(.29,m.speed),-1,1)
        this.previousForward=m.speed>.29?clamp((m.localZ??m.speed)/m.speed,-1,1):1
      }
      this.airborne=false
      return
    }
    if(!this.airborne){
      this.airborne=true
      this.age=0
      this.jump=m.vy>.56?1:0
      this.travelling=smooth(.51,4.26,m.speed)
      this.support=(this.previous+.068)%1<.5?1:-1
    }
    this.age+=dt
    const fly=this.travelling,standing=1-fly
    const rise=this.rise=smooth(.006,.202,this.age)*this.jump
    const drop=smooth(.17,5.73,-m.vy)
    const ready=this.ready=sat((m.anticipate??0)+.244*drop)
    const press=(1-rise)*(m.takeoff??0)
    const fold=smooth(.029,.29,this.age)*(1-.47*drop)*(1-ready)
    this.pull=(this.jump?.842:.413)*fold
    this.unwind=smooth(.061,.348,this.age)*(1-ready)
    const drift=smooth(5.8,11.5,-m.vy)*(1-ready)
    this.float=drift*sin(this.age*6.88-.63)
    this.lateral=this.previousSide*fly*(.23+.77*this.unwind)
    this.fore=-this.support*mix(.36,this.previousForward,fly)
    this.load=.071*press+.013+.021*fold+.039*ready
    this.lean=.196*press+.102*fold+.193*fly*this.previousForward*(1-.74*drop)+.129*ready
    this.twist=this.fore*(.24*rise+.119*fly)*(1-.78*ready)
    this.tilt=.043*this.fore*this.unwind-.096*this.lateral+.056*this.float
    this.spread=(.28+.34*drop+.153*standing+.159*abs(this.lateral))*(1-.62*ready)
    this.reach=standing*(.233*press-.745*rise*(1-.64*drop))-.173*ready+.122*this.float
  }
  thigh(side:number){
    const scissor=side*this.fore
    const raise=.198+.609*this.pull+scissor*(.373+.105*this.rise)
    return mix(-raise,-.415-.162*scissor,this.ready)+side*.136*this.float
  }
  hinge(side:number){
    const trailing=-side*this.fore
    const curl=.572+.95*this.pull+trailing*(.166+.236*this.unwind)
    return mix(curl,.786+.018*trailing,this.ready)+side*.169*this.float
  }
  ankle(side:number){
    const rise=.324+.369*this.pull-.214*side*this.fore
    return mix(rise,.076,this.ready)
  }
  arm(side:number){
    return this.reach+side*this.fore*(.474+.381*this.rise)*(1-.72*this.ready)-
      side*(.171*this.float+.214*this.lateral)
  }
  elbow(side:number){
    return -.451-.481*this.travelling-.182*this.pull+.166*side*this.fore-.065*this.ready
  }
}
