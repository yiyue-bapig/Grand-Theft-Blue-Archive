import {type Bone,Euler,Matrix4,Quaternion,type SkinnedMesh,type Vector3} from 'three'
import {abs,angle,clamp,cos,damp,max,min,mix,PI,sin,smooth,TAU,vec} from './math'
import {campusFits,dockFit,dockFitSeat,fitJoint,fitSeat} from './streetlife-size'
import type {Reaction} from './streetlife-scuffle'
import {aux,badgeJoint,braid,charmJoint,fingers,fringeL,fringeR,front,head,limb,palmOffset,pocket,rear,sides,tail,tieJoint,tip} from './student-rig'
import {Plant,solve} from './student-rig-solve'
import {bearing,ClosingStep,Footing,Travel} from './student-rig-path'
import {stridePeriod} from './student-rig-stride'
import type {Space} from './space'
import {displayPose,freePalm} from './student-rig-display'
import {settleCarry} from './people-carry'
import {SeatedResponse} from './student-rig-seated-response'

const target=vec(),delta=vec(),pole=vec(),offset=vec(),centre=vec()
const inverse=new Quaternion(),orient=new Quaternion(),hand=new Quaternion()
const euler=new Euler(),basis=new Matrix4()
const axis=vec(1,0,0)
const point=(x:number,y:number,z:number)=>vec(...fitJoint(x,y,z,false))
const torso=point(0,.868,0)
const waist=point(.156,.885,.082).sub(torso)
const strap=point(.121,1.076,.121).sub(torso)
const tangent=point(.117,1.103,.104).sub(point(.125,1.054,.114)).normalize()
tangent.applyAxisAngle(vec(0,0,1),-.619)
const across=vec().crossVectors(tangent,vec(0,0,1)).normalize()
const normal=vec().crossVectors(across,tangent)
const strapQ=new Quaternion().setFromRotationMatrix(basis.makeBasis(normal,across,tangent))
const waistQ=new Quaternion().setFromEuler(new Euler(-.27,.28,-.723,'ZXY'))
const lapQ=sides.map(s=>{
  const across=vec(.04,s,.021).normalize()
  const thumb=vec().crossVectors(across,vec(.615*s,.089,-.755)).normalize()
  const wristLine=vec().crossVectors(thumb,across)
  return new Quaternion().setFromRotationMatrix(basis.makeBasis(across,wristLine,thumb))
})
const page=sides.map(s=>point(.113*s,.873,.256).sub(point(0,.778,0)))
const lap=sides.map(s=>point(.098*s,.842,.228).sub(point(0,.778,0)))

export class StudentMotion {
  private readonly feet=[new Plant(),new Plant()]
  private readonly close=[new ClosingStep(),new ClosingStep()]
  private readonly travel=new Travel()
  readonly floor:Footing
  private readonly seated=new SeatedResponse()
  private readonly fit
  private readonly legLength:number
  private readonly ankleHeight:number
  private readonly ball:number
  private readonly sole:number
  private readonly toeHeight:number
  private readonly restY:number
  private readonly shoulder=vec()
  private readonly bag=vec()
  private previous=NaN
  private lastHeading=0
  private lastSeat=0
  private seatTravel=.53
  private seatSide=0
  private pivotPhase=0
  private lastX=0
  private lastZ=0
  private lastSpeed=0
  private lastPhase=0
  private readonly displayReach=this.reach.bind(this)
  private readonly held={style:0,at:0,weight:0,power:0,flash:0,reload:0}
  private turn=0
  private lean=0
  private lag=0
  private hair=0
  private velocity=0
  private recoil=0
  private aftershock=0
  private struck=1
  private readonly grasp=[0,0]
  gazeX=0
  gazeY=0
  constructor(private mesh:SkinnedMesh,private bones:Bone[],private id:number,readonly role:number,private driver=false,space?:Space){
    this.floor=new Footing(mesh,space)
    mesh.userData.freePalm=freePalm(id)
    mesh.userData.palmRelease=0
    this.fit=role===4?dockFit:campusFits[0]
    this.legLength=bones[8].position.length()+bones[9].position.length()
    this.restY=bones[0].position.y
    this.ankleHeight=this.restY-this.legLength
    this.sole=mesh.geometry.boundingBox?.min.y??0
    this.ball=bones[aux(-1)+4].position.z
    this.toeHeight=this.ankleHeight+bones[aux(-1)+4].position.y
    this.shoulder.copy(bones[16].position)
    this.bag.copy(bones[pocket].position)
  }

  // Convert a model-space target to the current chest frame. The target
  // is the centre of a handle; the wrist pivot lies above and outside it.
  reach(side:number,grip:Vector3,orientation:Quaternion,strength=1,curl=1){
    if(strength<=.0001)return
    const b=this.bones
    inverse.multiplyQuaternions(b[0].quaternion,b[1].quaternion).invert()
    centre.copy(b[1].position).applyQuaternion(b[0].quaternion).add(b[0].position)
    target.copy(grip).sub(centre).applyQuaternion(inverse)
    orient.multiplyQuaternions(inverse,orientation)
    pole.set(side*.744,-.88,-.379)
    this.arm(side,target,orient,clamp(strength,0,1),curl)
  }

  private arm(side:number,grip:Vector3,q:Quaternion,amount:number,curl:number){
    if(amount<=.0001)return
    const k=side<0?10:16,i=side<0?0:1
    delta.copy(grip).sub(this.bones[k].position)
    delta.sub(palmOffset(this.role,side,offset).applyQuaternion(q))
    solve(this.bones,k,delta,q,pole,amount,true)
    this.grasp[i]=mix(this.grasp[i],curl,amount)
    fingers(this.bones,side,curl,0,0,0,amount)
  }

  channel(style:number,weight:number,power:number,flash:number,reload=0){
    if(!Number.isFinite(this.previous))return
    const last=this.held
    if(style){
      // A short interruption can clear the progress while keeping the
      // same costume. Retain the interrupted arm pose as it eases back to
      // the belt. The actual prop and its clock remain in the game state.
      if(!this.mesh.userData.freePalm&&style===last.style&&!reload&&last.reload>.02&&last.reload<.96&&
        weight<last.weight&&weight<.994&&weight>.188)reload=last.reload
      last.style=style;last.at=this.previous
      last.weight=weight;last.power=power;last.flash=flash;last.reload=reload
    }else{
      // The item disappears as the encounter ends. Finish the arm arc from
      // the last visible pose, even if it ended halfway through a gesture.
      const elapsed=this.previous-last.at
      if(!last.style||elapsed<0||elapsed>.391){last.style=0;return}
      style=last.style
      // displayPose already eases the weight at both ends of the gesture.
      weight=last.weight*(1-elapsed/.391)
      power=last.power*(1-smooth(0,.28,elapsed))
      flash=last.flash*(1-smooth(0,.147,elapsed))
      reload=last.reload
    }
    if(!this.driver&&this.lastSeat>0)weight*=1-smooth(.02,.416,this.lastSeat)
    if(!this.mesh.userData.freePalm){
      this.mesh.userData.palmRelease=smooth(.032,.046,reload)*(1-smooth(.948,.96,reload))*smooth(.23,.37,weight)
    }
    const attention=displayPose(this.bones,this.feet,this.id,this.role,this.displayReach,
      this.previous,this.lastPhase,this.lastSpeed,this.turn,style,weight,power,flash,reload)
    settleCarry(this.bones,this.role,this.id,this.mesh.userData.palmRelease)
    this.gazeY=clamp(this.gazeY+attention,-1,1)
  }

  private trail(time:number,speed:number,look:number,sit:number){
    const m=this.mesh,heading=m.rotation.y
    const dt=time-this.previous,dx=m.position.x-this.lastX,dz=m.position.z-this.lastZ
    const valid=dt>0&&dt<=.18&&dx*dx+dz*dz<.49
    if(valid){
      const turnAngle=angle(heading-this.lastHeading)
      const turnRate=clamp(turnAngle/dt,-3.4,3.4)
      const accel=clamp((speed-this.lastSpeed)/dt,-5,5)
      this.turn=damp(this.turn,turnRate,7.4,dt)
      this.lean=damp(this.lean,accel,7.2,dt)
      this.lag=damp(this.lag,look,5.3,dt)
      const signed=dx*sin(heading)+dz*cos(heading)
      if(speed<.43)this.pivotPhase=(this.pivotPhase+min(abs(turnAngle),dt*4.91)*.728)%1
      // Benches have different clearances to the aisle. Measure that
      // travel directly so each foot can take a separate step on rising.
      const ds=sit-this.lastSeat
      if(abs(ds)>.0001&&abs(ds)<.27&&abs(signed)>.00001){
        this.seatTravel=clamp(-signed/(m.scale.z*ds),.307,.868)
        const across=dx*cos(heading)-dz*sin(heading)
        this.seatSide=clamp(-across/(m.scale.x*ds),-.618,.618)
      }
      const goal=-.139*this.turn-.39*look
      // Critically damped follower, stable at both street update rates.
      const rate=9.8,a=this.hair-goal,b=this.velocity+rate*a
      const decay=Math.exp(-rate*dt)
      this.hair=goal+(a+b*dt)*decay
      this.velocity=(this.velocity-rate*b*dt)*decay
    }else if(dt!==0){
      this.turn=this.lean=this.velocity=0
      this.lag=look
      this.hair=-.39*look
    }
    this.travel.advance(dt,dx,dz,heading,speed,this.turn,this.lean,sit)
    this.previous=time;this.lastHeading=heading;this.lastSeat=sit
    this.lastX=m.position.x;this.lastZ=m.position.z;this.lastSpeed=speed
    return this.travel.moving
  }

  pose(time:number,phase:number,speed:number,look:number,tilt:number,wave:number,
    sit:number,surprise:number,fight?:Reaction){
    const m=this.mesh,b=this.bones,id=this.id,adult=this.driver,dock=this.role===4
    m.userData.palmRelease=0
    settleCarry(b,this.role,id,0)
    if(!fight?.guard||fight.move)this.held.style=0
    const elapsed=time-this.previous,repeated=elapsed===0&&phase===this.lastPhase&&speed===this.lastSpeed
    // An explicit pose seek (same clock, different phase) has no travel
    // connecting it to the last footfall. Do not reuse an old plant.
    if(elapsed===0&&!repeated)this.previous=NaN
    const moving=this.trail(time,speed,look,sit)
    this.lastPhase=phase
    const scale=this.fit.legScale,legX=this.fit.legX
    const bench=!adult&&id<12,seat=bench?smooth(.02,.416,sit):0
    const free=1-seat,response=this.seated
    response.step(elapsed,seat,surprise,fight)
    const rawHit=clamp(fight?.hurt??0,0,1.29),fall=clamp(fight?.drop??0,0,1)*free
    // The first jolt enters at the shoulders. The hands and loose ends
    // follow on the next beat, then settle as support returns to the feet.
    const incoming=fight?.struck??1
    const delay=elapsed===0&&rawHit>0&&!this.recoil?1/60:elapsed
    if(!(delay>=0&&delay<=.18)||seat>.99){
      this.recoil=this.aftershock=rawHit
      this.struck=incoming
    }else if(delay>0&&(rawHit>0||this.recoil||this.aftershock)){
      this.struck=this.recoil<.01?incoming:damp(this.struck,incoming,19,delay)
      this.recoil=damp(this.recoil,rawHit,rawHit>this.recoil?30:18,delay)
      this.aftershock=damp(this.aftershock,this.recoil,13,delay)
      if(this.recoil<.0005&&!rawHit)this.recoil=0
      if(this.aftershock<.0005&&!this.recoil)this.aftershock=0
    }
    const hit=seat>0?mix(this.recoil,response.impact,smooth(.02,.148,sit))*free:this.recoil
    const jolt=(this.recoil-this.aftershock)*free*(1-fall)
    const guard=(fight?.guard??0)*free,wind=(fight?.wind??0)*free,swing=(fight?.swing??0)*free
    surprise*=free
    wave*=1-max(response.cover,response.recoil,response.fold)
    const lead=fight?.hand??1,hurtSide=fall>.1?incoming:this.struck
    const move=fight?.move,hitBy=fight?.hitBy
    const kick=move==='frontKick'||move==='sideKick',sideKick=move==='sideKick'
    const kickUp=kick?min(1,wind*.95+swing):0,extension=kick?swing:0
    const push=move==='push'||move==='rush',open=move==='palm'||move==='backhand'||push
    const hard=move==='heavy'||move==='cross'
    const hook=move==='hook'||move==='backhand'
    const strip=hitBy==='backhand'?-1:1
    const turnHit=hitBy==='hook'||hitBy==='backhand'||hitBy==='sideKick'
    const recoil=hitBy==='push'||hitBy==='rush'
    const path=this.travel,style=bearing[this.role]??bearing[0]
    const starting=moving?smooth(-.01,.86,path.start):1
    const weight=smooth(.032,.442,speed)*starting*(1-sit)*(1-fall)*(1-.88*kickUp)
    const quick=smooth(1.39,2.57,speed),rest=1-weight
    const sprint=smooth(2.68,6.91,speed)
    const available=(1-sit)*(1-guard)*(1-fall)*(1-min(1,hit))
    const still=rest*available*(1-.68*wave)
    const pivot=smooth(.16,1.68,abs(this.turn))*still*(1-smooth(.069,.43,speed))
    const character=sin(id*2.317+m.scale.y*133.51)
    const cycle=TAU*phase,w=sin(cycle),stride=cos(cycle)
    const effort=weight*(.47+.53*smooth(.18,1.14,speed))
    const drive=effort*path.forward
    const across=path.across*weight
    const tempo=time*(1.71+.046*(id%5))+.16*id
    const breath=sin(tempo)*(.83+.11*cos(tempo))+.083*sin(tempo*2.3)
    const drift=.67*sin(.932*time+.63*id)+.33*sin(time*1.387+.59)
    const balance=clamp(1.43*sin(time*(.594+.033*character)+id*2.72),-1,1)*still
    const casual=still*(.47*drift+.53*balance)*style.spread
    const load=id===12||id===13,ladle=id===20
    const offsetSide=(load?-.006:id<8&&id%2===1?.005:0)*(1-guard)*(1-sit)
    const step=sin(cycle-.17+.2*quick)
    const transfer=style.spread*(.033-.014*quick)*(.69*effort+.31*weight)
    const shift=(-transfer*step+.022*casual+.014*balance+offsetSide-.034*pivot*sin(this.pivotPhase*TAU)
      +(.006*across-.014*path.bank)*available
      +.025*guard*lead+.036*hit*hurtSide-.039*fall*hurtSide-.095*kickUp*lead-.006*this.turn)*legX
    const twist=lead*(.119*guard+.421*wind-(kick?.257:hook?.79:hard?.633:.492)*swing)
      +strip*hurtSide*((turnHit?.475:.219)*hit+.137*fall)
    const pitch=.011*breath*(1-sit)-.027*drive-.072*guard+.041*swing+
      available*(.18*path.lean-.017*quick*sin(2*cycle-.69))
    const hips=.107*stride*drive*style.twist+.04*across*step
    b[0].rotation.set(pitch,hips+.313*twist+.035*casual,
      (.042-.012*quick)*step*weight-.042*casual+.033*guard*lead+.069*lead*kickUp+path.bank*.14*available)
    b[0].position.set(shift,0,scale*(.009*casual+.012*w*drive-.026*guard
      +.063*path.lean*available
      -.027*wind+.062*swing-.042*hit-.067*fall))
    // The phase belongs to actual travel. During the load interval the
    // shoe moves back by exactly the distance the root has travelled.
    const period=stridePeriod(id,speed)*scale
    const stance=.584-.202*quick-.172*sprint+.008*character,flight=1-stance
    const floor=(dock?dockFitSeat:fitSeat)-.48/m.scale.y
    // Support the underside of the thigh on the board. The shorter dock
    // pattern needs a little more clearance over the rounded front edge.
    const seatedHeight=adult?.553:this.fit.lower(.553)+(bench?(dock?.033:.025):0)
    const loadCurve=.5+.5*cos(2*cycle-.61-1.32*quick)
    let height=mix(this.restY-scale*(.0036-.0013*breath+.0032*abs(casual)+.009*pivot
      +path.heel*.117*available+weight*(.009+.012*quick+style.drop)
      +effort*(.04+.048*quick)*style.bounce*loadCurve),seatedHeight,sit)
    height=mix(height-scale*(.048*guard+.033*wind+.073*hit+.018*extension),.306*scale,fall)
    const walkLock=moving&&speed>.05&&sit<.02&&guard<.11&&hit<.05&&fall<.01
    const idleFoot=.025*sin(id*3.62+.39)*still
    this.floor.begin(adult?0:smooth(.9,.56,sit)*(1-fall)*(1-kickUp))
    for(let i=0;i<2;i++){
      const s=sides[i],shoe=this.feet[i]
      const f=(phase+i*.5+1)%1,t=clamp((f-stance)/flight,0,1)
      const turning=(this.pivotPhase+i*.5)%1
      const footTurn=pivot?smooth(.52,.94,turning)*PI:0
      const arc=sin(t*PI),raise=s===lead?kickUp:0,stretch=s===lead?extension:0
      const out=smooth(.665*stance,stance,f)*(1-smooth(.051,.592,t))
      // The jog lands nearer the middle of the sole. The faster the
      // sprint, the shorter the heel roll before the next push-off.
      const heel=1-smooth(0,.121-.066*quick-.017*sprint,f)+smooth(.628,1,t)
      const pitch=(out*(.407+.186*quick)-heel*(.16-.068*quick-.054*sprint))*drive
      const track=(stance*.5-f+smooth(0,1,t))*period*weight
      const advance=track*path.forward
      const lift=(.049+.129*quick+.079*sprint)*effort*arc**2*(1+.34*cos(t*PI))*style.raise
      // The inside foot gathers before the outside foot opens. Keep the
      // knees apart, including while backing around a parked vehicle.
      const widen=abs(across)*.054
      const side=path.across*track*.57
      const width=s*max(.031,.078*legX+.007*rest+.013*weight*arc+.048*guard+.031*hit+widen+s*side)
      const guardZ=(-.131*lead*s*guard+.033*s*hit)*scale
      const z=advance+mix(s*idleFoot,guardZ,guard)+.066*s*hit
      shoe.bank=0
      shoe.yaw=s*(.087+.046*rest+.17*guard+.11*fall)+.057*this.turn*weight+.239*across
      shoe.ankle.set(width,(lift+.024*pivot*sin(footTurn)**2)*scale,z)
      if(pivot>.075)shoe.ground(m,turning,.52,true,pivot,.411,repeated)
      else shoe.ground(m,f,stance,walkLock,weight,.189+.102*quick,repeated)
      const stepLength=abs(shoe.ankle.z)/scale
      if(stepLength>.368&&guard<.11&&hit<.05){
        shoe.ankle.z=Math.sign(shoe.ankle.z)*scale*(.368+.055*Math.tanh((stepLength-.368)/.055))
      }
      shoe.pitch=pitch
      this.close[i].step(shoe,f,stance,path.stop,available>.9&&pivot<.031,s,.078*legX+.007,
        s*.025*sin(id*3.62+.39))
      const contactX=shoe.ankle.x,contactZ=shoe.ankle.z
      shoe.roll(this.ankleHeight-this.sole,this.ball,this.toeHeight-this.sole,-.044*scale,
        1-smooth(.016,.267,t))
      this.floor.adjust(shoe,walkLock?t:0,period*path.across,period*path.forward,contactX,contactZ)
      if(sit>.001){
        const seatedZ=(adult?.382:.338+.011*s+.016*sin(time*.742+s*2.27))*scale
        // The foot on the aisle side moves first. Keep the opposite sole
        // planted while the pelvis starts crossing to an offset landing.
        const first=this.seatSide<-.032?!i:!!i
        const span=adult?0:smooth(.177,.63,Math.hypot(this.seatSide,this.seatTravel-seatedZ))
        const position=adult?sit:smooth(first?.361-.206*span:.072-.049*span,first?.948+.04*span:.59+.23*span,sit)
        const footZ=adult?seatedZ*sit:this.seatTravel*sit+(seatedZ-this.seatTravel)*position
        const footX=adult?0:s*max(-.024,s*this.seatSide*(sit-position))
        const liftPhase=first?smooth(.467,.978,sit):smooth(.039,.546,sit)
        const clear=adult?0:(.042+.024*abs(this.seatSide))*scale*sin(PI*liftPhase)**2
        // A seated student rests on the front of the shoe. The shorter
        // legs hang loosely, then extend until the soles meet the paving.
        const hang=bench?smooth(.541,1,sit):0
        const heel=(dock?.148:.075+.04*(1-hang))*hang
        shoe.ankle.set(mix(shoe.ankle.x,(.076+.003*s)*s*legX,sit)+footX,
          mix(shoe.ankle.y,this.ankleHeight+floor-this.sole+.0014,sit)+clear+heel,
          shoe.ankle.z*(1-sit)+footZ)
        shoe.pitch=mix(shoe.pitch,adult?-.13:0,sit)+(dock?.611:.847)*hang
        shoe.yaw=mix(shoe.yaw,s*.064,sit)
      }
      if(raise>0){
        shoe.ankle.x+=s*((sideKick?.155:-.039)*stretch-.052*raise)
        shoe.ankle.y+=scale*(.26*raise+.274*stretch)
        shoe.ankle.z+=scale*(.235*raise+(sideKick?.528:.585)*stretch)
        shoe.pitch+=.646*raise-.821*stretch
        shoe.yaw+=s*(sideKick?.82:.088)*stretch
      }
      if(fall>0){
        const kneel=s===hurtSide
        shoe.ankle.x=mix(shoe.ankle.x,s*(kneel?.106:.13)*legX,fall)
        const tucked=dock?-.151:-.176
        shoe.ankle.z=mix(shoe.ankle.z,(kneel?tucked:.393)*scale,fall)
        shoe.pitch=mix(shoe.pitch,kneel?1.14:0,fall)
        shoe.toe=mix(shoe.toe,kneel?-.312:0,fall)
        if(kneel){
          // The contact migrates from the sole to the toe cap as the
          // trailing leg folds. Account for both shoe rotations.
          const p=shoe.pitch,t=p+shoe.toe
          const toe=(this.toeHeight-.007)*cos(t)+.739*this.ball*sin(t)
          const support=(this.ankleHeight-this.toeHeight)*cos(p)+this.ball*sin(p)
            +max(this.toeHeight*cos(t),toe)
          shoe.ankle.y=max(shoe.ankle.y,support+.002*fall+.0018*sin(PI*min(1,fall*3)))
        }else shoe.ankle.y=mix(shoe.ankle.y,this.ankleHeight,fall)
      }
      // A single common pelvis height must be reachable from both feet.
      // Limit it before solving either leg, including lateral weight shift.
      if(raise<.05&&sit<.99){
        centre.copy(b[limb+i*6].position).applyQuaternion(b[0].quaternion).add(b[0].position)
        const dx=shoe.ankle.x-centre.x,dz=shoe.ankle.z-centre.z
        // Keep some flexion through the sideways step. A fully straight
        // leg at the edge of the reachable circle would snap at the knee.
        const reachLength=this.legLength-.0015-(bench&&sit>0?.011*sin(PI*sit)**2:0)
        const reach=shoe.ankle.y-centre.y+Math.sqrt(max(.0001,reachLength**2-dx*dx-dz*dz))
        height=min(height,reach)
      }
    }
    b[0].position.y=height
    const sway=sin(time*1.612+id*.67)
    const lean=(.071+.162*quick+.091*sprint)*drive+(.007*this.lean+.81*path.lean+style.carriage)*available
    const chuckle=(fight?.talk??0)*(.018+.03*(fight?.smile??0))
    b[1].rotation.set(lean-.012*breath-.095*surprise+.075*sit+.147*guard-.119*wind+
      (kick?-.245:.201)*swing-(recoil?.432:.29)*hit+.974*fall+chuckle,
      -(.207+.052*quick)*drive*cos(cycle-.16)*style.twist+look*.18+twist*.687+.021*drift*still,
      -.068*step*weight-.015*sway*rest-(.215*hit+.226*fall)*hurtSide
        +(.91*path.bank-.047*across)*available
        -.07*lead*swing-.044*balance+.218*kickUp*lead-.014*this.turn)
    const eyeLead=clamp(look-this.lag,-.39,.39)
    const glance=sin(time*.918+id*3.181)
    const eyes=smooth(.69,.84,abs(glance))*Math.sign(glance)*still*(1-smooth(.18,.5,abs(look)))
    this.gazeX=clamp(.58*look+1.09*eyeLead+.026*this.turn+.16*eyes,-1,1)
    this.gazeY=clamp(tilt*1.84-.14*surprise+.077*guard,-1,1)
    b[head].rotation.set(-.017+tilt+.015*cos(time*1.558)-.54*lean-.113*surprise+
      .082*guard+.022*casual-.146*swing-.191*hit+.178*fall-.51*chuckle+.132*jolt,
      look*.839-.18*eyeLead+.031*sin(time*1.1)+.093*stride*drive*style.twist-.774*twist
        +.044*eyes+.043*this.turn*available
        +hit*hurtSide*strip*(turnHit?.557:.277),
      .033*rest*cos(time*1.46)+.081*wave-hit*hurtSide*.131+.029*casual+.021*step*weight
        -.66*path.bank*available)
    const bounce=weight*sin(2*cycle-.32)
    b[tail].rotation.set(.071+.094*effort+.041*sin(time*3.61)+.077*bounce+.019*this.lean+.67*path.carry,
      this.hair-.252*eyeLead+.047*stride*weight+.21*jolt*hurtSide,-.054*sin(time*2.17)-.083*w*weight)
    b[tip].rotation.set(.067*sin(time*3.61-.66)+.092*weight*sin(2*cycle-1.11)+path.follow,
      -.047*this.velocity,-.084*sin(time*2.17-.81)-.082*weight*sin(cycle-.393)-.45*path.bank)
    for(const s of sides){
      const a=braid(s),phase=.57*s
      b[a].rotation.set(.063+.093*effort+.053*sin(time*3.07+phase)+.081*bounce+.017*this.lean+.68*path.carry,
        this.hair*.59-.19*eyeLead,-.042*w*weight+.039*sin(time*2.07+phase)+.055*s-.42*path.bank)
      b[a+1].rotation.set(.036+.062*sin(time*3.07+phase-.54)+.097*weight*sin(2*cycle-.984)+path.follow+.25*jolt,
        -.057*this.velocity,-.057*weight*sin(cycle-.528)+.056*sin(time*2.07+phase-.634))
      b[s<0?fringeL:fringeR].rotation.set(-.044-.53*tilt-.039*weight+
        .027*sin(time*2.31+s)+.043*w*weight*s,this.hair*.696-.21*eyeLead,
        .056*s+.036*sway+.031*stride*weight)
    }
    b[pocket].rotation.set(.009+.043*weight*(1+cos(2*cycle-.649))+.014*this.lean+.38*path.follow,
      .034*w*weight-.041*this.turn,.026*stride*weight-.036*casual-.33*path.bank)
    const hang=(1-sit)*(1-fall),turnLag=clamp(this.turn*.026,-.085,.085)
    b[badgeJoint].rotation.set(-hang*(.028+.073*weight*(1+sin(2*cycle-.43))),
      hang*.057*step*weight,hang*(.089*weight*sin(cycle-.94)-turnLag+.018*sway))
    b[charmJoint].rotation.set(-hang*(.013+.162*weight*cos(cycle-.375)+.023*this.lean),
      hang*.048*step*weight,hang*(.138*weight*sin(cycle-.732)-turnLag+.029*breath))
    b[tieJoint].rotation.set(-.017-.045*weight*(1+sin(2*cycle-.517))-.043*guard-.095*fall,
      .039*stride*weight,.063*weight*sin(cycle-.361)-.69*turnLag+.014*sway)
    if(bench&&sit>0){
      // Apply the lean before arm IK so the hands stay on the open book.
      b[1].rotation.x+=.37*sin(PI*sit)
      if(seat>0){
        response.upperBody(b)
        this.gazeY=clamp(this.gazeY-.489*response.recoil+.227*response.fold,-1,1)
      }
    }
    if(bench&&this.role===1){
      // The bag rests beside the reader. Let the flexible strap follow
      // the shrug while the rigid lower pocket stays on the bench.
      const support=smooth(.11,.921,sit)
      inverse.copy(b[1].quaternion).invert()
      target.copy(this.bag);target.y+=.01
      b[pocket].position.copy(this.bag).lerp(target.applyQuaternion(inverse),support)
      b[pocket].quaternion.slerp(inverse,support)
    }
    let frontAngle=0,backAngle=-PI
    const drape=this.role<2?1-smooth(.072,.783,sit):1
    inverse.copy(b[0].quaternion).invert()
    for(let i=0;i<2;i++){
      const s=sides[i],k=limb+i*6,shoe=this.feet[i],helper=aux(s)
      orient.setFromEuler(euler.set(shoe.pitch,shoe.yaw,shoe.bank,'YXZ')).premultiply(inverse)
      delta.copy(shoe.ankle).sub(b[0].position).applyQuaternion(inverse).sub(b[k].position)
      const lift=s===lead?kickUp:0
      shoe.bend.set((.054+guard*.069+.097*abs(across))*s-.053*fall*hurtSide+.184*across,
        .944*lift+fall*(s===hurtSide?-.275:.646),1-.548*lift)
      pole.copy(shoe.bend).applyQuaternion(inverse)
      if(sideKick)pole.x+=s*.262*lift
      solve(b,k,delta,orient,pole,1)
      b[helper+4].rotation.x=shoe.toe
      const thigh=delta.copy(b[k+1].position).applyQuaternion(b[k].quaternion)
      const bend=-Math.atan2(thigh.z,-thigh.y)
      frontAngle=min(frontAngle,bend)
      backAngle=max(backAngle,bend)
      b[helper+5].rotation.set(drape*clamp(bend*(.523+.283*lift+.236*fall),-1.51,.448),
        -.031*stride*weight,.029*s*weight+.032*step*weight+.057*s*guard+s*(sideKick?.31:.115)*lift)
    }
    b[front].position.x=legX*(lead*(sideKick?.075:.029)*kickUp-.028*hurtSide*fall)
    b[front].position.z=scale*(.043*kickUp+.056*fall)
    const seatedFold=this.role<2?0:sit
    b[front].rotation.set(mix(drape*min(-.021,frontAngle*(.756+.11*kickUp+.064*fall))-.031*weight*(1+sin(2*cycle-.7)),-1.44,seatedFold),
      -.047*w*weight,.015*step*weight)
    b[rear].rotation.set(mix(drape*max(.047,backAngle*.81)+.049*weight*(1+sin(2*cycle-.86)),-1.16,seatedFold),
      -.041*w*weight,.016*step*weight)
    const busy=(1-sit)*(1-guard)*(1-min(1,max(hit,fall)))
    const swingCycle=cos(cycle-.225+.086*quick),lagCycle=cos(cycle-.592+.055*quick)
    for(let i=0;i<2;i++){
      const s=sides[i],k=limb+i*6,arm=b[k+3],fore=b[k+4],wrist=b[k+5]
      const carrying=(load||ladle)&&s<0
      const greet=s===((load||id>=20)?1:-1)?wave*(1-guard)*(1-fall):0
      const swingPhase=s*swingCycle
      const relax=rest*(1-sit)*(1-guard)
      const lag=s*lagCycle
      const fingerPose=.101+.06*rest*(1+sin(time*1.41+s*1.72))+.086*quick
      // Opposite shoulder leads the swing, with the elbow and wrist lagging.
      arm.position.copy(this.shoulder)
      arm.position.x*=s
      arm.position.y+=.0045*breath+.0076*swingPhase*drive+.011*greet+.012*surprise+.008*quick*weight
      arm.position.z+=-.011*swingPhase*drive+.012*guard+.016*swing*(s===lead?1:.19)
      if(seat>0)response.shoulderLift(arm,s,dock?.83:1)
      const active=s===lead||push
      this.grasp[i]=carrying?1:mix(fingerPose*(1-greet),open&&active?.016:.957,guard)
      // Full strap IK replaces the entire arm and all finger angles. Keep
      // the underlying swing for every partial contact and release.
      const strapArm=s>0&&!adult&&id<8&&id%2===1
      const strapWeight=strapArm?busy*(1-.63*surprise):0
      if(strapWeight===1){
        pole.set(.592,-1,.14)
        this.arm(s,strap,strapQ,1,.889)
        continue
      }
      if(carrying){
        const loadSwing=.119*drive*swingPhase+.015*sway-.41*path.carry
        arm.rotation.set(.092-loadSwing,-.046,load?-.105:-.153)
        fore.rotation.set(-.143-.049*quick,.043,.016)
        // Cancel the trunk rotation at the grip. Only the small inertial
        // swing of the case remains, independent of the student's gaze.
        inverse.multiplyQuaternions(b[0].quaternion,b[1].quaternion)
          .multiply(arm.quaternion).multiply(fore.quaternion).invert()
        wrist.quaternion.copy(orient.setFromEuler(euler.set(-.037*weight*lag+.008*breath,
          -.018*this.turn,-.008*step*weight)).premultiply(inverse))
      }else{
        const greetingTime=time*(8.25+.29*character)+id*.68
        const sweep=(.371+.038*character+.241*quick)*style.arc*drive
        const pendulum=.131-.038*relax-sweep*swingPhase+.224*quick+.038*sway*s-.46*path.carry
        arm.rotation.set(mix(pendulum,-.95-.049*cos(greetingTime),greet),.075*s-.047*w*drive,
          s*(.065+.021*sway+.03*weight+.272*surprise+.438*greet+.019*relax+.021*casual*s+.113*abs(across))
          -.059*stride*across+.22*path.bank)
        fore.rotation.set(mix(-.224-.862*quick-(.149+.083*quick)*drive*lag-.031*breath,
          -1.688-.073*sin(greetingTime-.53),greet)-.561*surprise,
          -.101*s,greet*(.295*sin(greetingTime)-.079)-s*(.051+.065*relax-.024*drift*s+.076*quick))
        wrist.rotation.set(-.078+.082*lag*drive+.127*greet+.37*path.follow,
          .128*s+greet*1.132*s,.042*s+.308*greet*sin(greetingTime-.59))
      }
      const upper=arm.rotation,lower=fore.rotation,palm=wrist.rotation
      const strike=active&&!kick?swing:0,draw=active&&!kick?wind:0
      const engage=guard*(carrying?.217:1)
      if(engage>.001){
        const punch=hook?.734:1
        const out=s*(.206+.624*draw+(hook?.412:-.191)*strike)
        upper.set(mix(upper.x,-.704+.523*draw-(push?.893:1.087)*strike+.157*kickUp,engage),
          mix(upper.y,s*(-.29+.493*draw+(hook?-.174:.273)*strike),engage),
          mix(upper.z,out+.281*s*kickUp,engage))
        lower.set(mix(lower.x,-1.937+.609*draw+1.778*punch*strike-.112*kickUp,engage),
          lower.y,mix(lower.z,-s*(.228+(hook?.438:-.18)*strike),engage))
        palm.set(mix(palm.x,.147-.16*draw+(open?-.986:.011)*strike,engage),
          mix(palm.y,s*(.42+.64*strike)*(move==='backhand'?-1:1),engage),
          mix(palm.z,s*.054,engage))
      }
      if(hit>0||jolt){
        const wave=hit-.57*jolt
        const inward=1+.19*s*hurtSide
        upper.set(upper.x-.38*wave,upper.y+.108*s*jolt,upper.z+s*(recoil?.795:.581)*wave*inward)
        lower.x-=(recoil?.211:.465)*wave
        palm.z-=jolt*.271*s
      }
      if(fall>0){
        const brace=s===-hurtSide
        upper.set(mix(upper.x,brace?.857:-.51,fall),upper.y,mix(upper.z,brace?s*.32:s*.47,fall))
        lower.set(mix(lower.x,brace?-.342:-1.42,fall),lower.y,mix(lower.z,brace?0:-s*.265,fall))
      }
      fingers(b,s,this.grasp[i],max(greet,open?strike:0,fall*.65,hit*.44),
        0,carrying||open&&active?0:guard*(1-fall))
      if(s>0&&!adult&&id<8){
        if(strapArm){
          pole.set(.592,-1,.14)
          this.arm(s,strap,strapQ,strapWeight,.889)
        }else{
          const ease=smooth(.044,.812,sin(time*.727+.716+id*1.328))
          pole.set(.92,-.78,-.724)
          this.arm(s,waist,waistQ,ease*rest*busy*(1-surprise),.198)
        }
      }
      if(sit>.001&&bench){
        const book=id%2===1,scan=.5+.5*sin(time*1.31)
        target.copy(book?page[i]:lap[i])
        if(dock)target.multiplyScalar(.84)
        const arc=sin(PI*sit)
        target.x+=s*.056*arc
        target.y+=.102*arc
        target.z+=.073*arc
        if(book&&s>0)target.addScaledVector(axis,-.018*scan)
        target.applyQuaternion(b[0].quaternion).add(b[0].position)
        hand.multiplyQuaternions(b[0].quaternion,lapQ[i])
        this.reach(s,target,hand,smooth(.048,.518,sit)*(1-greet),book?.128:.078)
        if(book&&s>0)fingers(b,s,this.grasp[i],.01,sit*.73)
        if(response.cover>.001){
          const amount=response.hand(i,s,dock?.83:1,book,target,hand)
          pole.set(s*.728,-.89,-.246)
          this.arm(s,target,hand,amount,.19+.164*response.fold)
          fingers(b,s,.115+.239*response.fold,.505*(1-response.fold),0,0,amount)
        }
      }
      if(fall>.001){
        const settle=smooth(.098,.963,fall)
        // Brace the forward knee and let the other arm break the fall.
        // A carried case remains upright and clears the ground.
        if(carrying){
          target.set(-.312,load?.336:.248,.184)
          hand.identity()
          this.reach(s,target,hand,smooth(.035,.701,fall),1)
        }else if(s===-hurtSide){
          target.copy(b[k+1].position).applyQuaternion(b[k].quaternion)
            .add(b[k].position).applyQuaternion(b[0].quaternion).add(b[0].position)
          target.x+=s*.017;target.y+=.059*scale;target.z-=.039*scale
          this.reach(s,target,lapQ[i],settle,.141)
        }else{
          target.set(.202*s*legX,.084*scale,.372*scale)
          hand.setFromEuler(euler.set(-.557,.318*s,-.18*s))
          this.reach(s,target,hand,settle,.085)
          fingers(b,s,.08,.477*settle)
        }
      }
    }
  }
}
