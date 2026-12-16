import {Quaternion,type Bone,type Vector3} from 'three'
import type {Motion} from './kisaki'
import type {FootPlant} from './avatar-feet'
import {gestureTime,type FloorMotion} from './kisaki-motion'
import {abs,clamp,cos,max,min,mix,PI,sat,sin,smooth,TAU,vec} from './math'

type Aim=(side:number,x:number,y:number,z:number,weight:number,up:number,roll:number,pole:number,heading?:number,centre?:boolean)=>void
const axis=vec(0,1,0),target=vec()
const up=vec(),delta=vec(),goal=vec()
const rel=new Quaternion(),pose=new Quaternion()
const fade=(x:number,up:number,down:number)=>smooth(0,up,x)*(1-smooth(down,1,x))
const pulse=(x:number,a:number,b:number,d:number)=>smooth(a,b,x)*(1-smooth(b,d,x))
const danceRate=TAU*1.75
const stops=[
  // The furthest point of each contact patch in the compact roll.
  [4,.134],[6,.122],[7,.111],[9,.122],[23,.045],[52,.045],[25,.042],[54,.042],
  [100,.055],[104,.055],[101,.073],[105,.073]
]
// The loose strands flare away from the centreline below the shoulders.
// Reserve their width per joint so the tips can still settle naturally.
const tailRadius=[.023,.029,.033,.036,.057,.081,.112,.113,.107,.111,.057]
// Pairs of mirrored points on the sun hat, local to its pivot. The brim
// dips at the back and becomes the support as the crown rolls out of view.
const hatProfile=[
  [0,.004,.191],[.005,.102,.053],[.025,.106,.03],[.02,.109,-.002],
  [0,.106,-.042],[.038,.096,-.051],[.032,.081,-.078],[.018,.05,-.113],
  [.02,.037,-.12],[0,-.11,-.166],[.034,-.11,-.164],[.172,-.065,.013]
]

// Project the next joint onto the support plane, preserving the segment
// length. Transform the world-up vector down the chain after each solution.
export function drapeOnFloor(b:Bone[],start:number,last:number,floor:number){
  up.copy(axis).applyQuaternion(b[start].parent!.getWorldQuaternion(rel).invert())
  let y=b[start].getWorldPosition(target).y-floor
  for(let i=start;i<last;i++){
    const q=b[i].quaternion
    delta.copy(b[i+1].position).applyQuaternion(q)
    const v=delta.dot(up),pad=i===171?.177:i===170?.096:tailRadius[i-start]
    if(y+v<pad){
      const length=delta.length(),rise=clamp(pad-y,-length,length)
      goal.copy(delta).addScaledVector(up,-v)
      if(goal.lengthSq()<1e-10)goal.set(start===150?-1:1,0,0).projectOnPlane(up)
      goal.setLength(Math.sqrt(max(0,length*length-rise*rise))).addScaledVector(up,rise)
      y+=rise
      q.premultiply(rel.setFromUnitVectors(delta.normalize(),goal.normalize()))
    }else y+=v
    up.applyQuaternion(rel.copy(q).invert())
  }
}

// The hip, shoes and hands are sampled separately so the leg solver sees
// the shifted centre of mass before it tries to pin a planted ankle.
export class StuntPose {
  active=false
  private weight=0
  private pickup=0
  private arc=0
  private accent=0
  private flourish=0
  trunk(m:Motion,b:Bone[]){
    const a=m.floor,g=m.gesture,c=m.carry,base=b[4].position
    this.weight=this.pickup=this.arc=this.accent=this.flourish=0
    if(a){
      const f=a.progress
      if(a.spill){
        const load=sat(a.down/.612),recover=sin(PI*a.recovery)
        const catchSelf=pulse(a.time,.037,.177,.427)
        const palm=pulse(a.recovery,.016,.247,.593),unfold=pulse(a.recovery,.31,.603,.917)
        this.weight=load
        base.y=.798-a.down
        base.z+=a.bend*.076+.071*recover+.031*unfold
        base.x+=a.side*(load*.059-.044*recover+.025*palm-.019*unfold)
        b[5].rotation.y-=a.side*(load*.18-.123*unfold)
        b[6].rotation.x+=.64*a.bend+.091*recover+.044*palm
        b[6].rotation.z+=.72*a.bank-.105*a.side*palm
        b[7].rotation.x+=.36*a.bend
        b[7].rotation.z+=.28*a.bank
        b[7].rotation.y+=a.side*(.127*catchSelf+.089*palm-.053*unfold)
        b[8].rotation.x+=.12*load-.44*a.bend+.137*catchSelf
        b[9].rotation.x+=.071*load-.17*a.bend+.112*a.bounce-.138*unfold
        b[9].rotation.y+=a.side*(.156*palm-.097*catchSelf)
        b[9].rotation.z-=a.bank*.43
      }else if(a.kind==='roll'){
        const w=this.weight=fade(f,.21,.77)
        const tuck=pulse(f,.074,.326,.719),open=pulse(f,.592,.807,.979)
        base.y-=.388*w-.027*open
        base.x+=.028*tuck-.019*open
        b[6].rotation.x+=.758*w+.066*tuck
        b[7].rotation.x+=.46*w
        b[8].rotation.x+=.37*w-.059*open
        b[9].rotation.x+=.21*w-.157*open+.033*tuck
        b[9].rotation.y+=.119*tuck-.081*open
        b[7].rotation.z-=.208*w
      }else{
        const w=this.weight=smooth(0,.185,a.time)*smooth(0,.225,a.duration-a.time)
        const sweep=pulse(f,.083,.321,.826)
        const release=pulse(f,.553,.789,1)
        base.y=mix(base.y,.209+.015*sin(PI*f),w)
        base.x-=.064*w-.024*release
        base.z-=.087*w-.037*release
        b[5].rotation.y+=.175*w+.105*sweep
        b[6].rotation.x-=w*(.296-.33*a.travel)-.094*release
        b[6].rotation.z+=w*(.23+a.bank)
        b[7].rotation.y-=.247*w+.119*sweep
        b[9].rotation.x+=w*.203-.099*release
        b[9].rotation.y+=.082*sweep
        b[9].rotation.z-=w*(.154+a.bank)
      }
      return
    }
    if(m.balance){
      const sway=(m.sway??0)*.146+.064*sin(3.6*m.time)+.027*sin(5.71*m.time+.16)
      const w=m.balance
      base.x-=sway*w*.23
      base.y-=w*(.029+.057*abs(sway))
      b[6].rotation.z+=sway*w
      b[8].rotation.x+=.093*w
      b[9].rotation.x+=.096*w
      b[9].rotation.z-=sway*w
      b[7].rotation.y+=.064*w*cos(m.time*2.937)
    }
    if(c){
      const w=sat(c.weight??1)
      const gait=smooth(.086,1.542,m.speed)
      const shift=w*(gait*sin((m.grounding?.phase??m.time*1.4)*TAU-.386)+.19*sin(1.319*m.time))
      if(c.kind==='push'){
        b[6].rotation.x+=(.096+.076*gait)*w
        b[7].rotation.z-=.037*shift
        b[7].rotation.y*=1-w
        base.z+=.036*w
        base.y-=.032*w
      }else if(c.kind==='box'){
        // A wide box needs a little more shoulder reach than a ball.
        // Shift the pelvis first, while planted ankles can still re-solve.
        const wide=c.left&&c.right?w*smooth(.42,.568,c.left.distanceTo(c.right)):0
        b[6].rotation.y*=1-w
        b[7].rotation.y*=1-w
        b[6].rotation.x+=.068*wide-.038*w-.021*gait*w
        b[7].rotation.z-=.029*shift
        b[9].rotation.x+=w*.056*(1-gait)
        base.z+=.034*wide
        base.y-=w*.023
      }else if(c.kind==='umbrella'){
        b[7].rotation.z+=.054*w-.043*shift
        b[7].rotation.y+=.061*w
        b[9].rotation.z-=.074*w
        b[9].rotation.x-=.037*w*(1-gait)
      }else{
        b[6].rotation.z+=.039*w
        b[7].rotation.y+=.043*w-.029*shift
        b[9].rotation.z-=.058*w
      }
    }
    if(!g)return
    const q=g.time/gestureTime[g.kind]
    const w=this.weight=fade(q,g.kind==='photo'?.224:g.kind==='dance'?.137:.27,
      g.kind==='photo'?.777:g.kind==='dance'?.829:.69)
    if(g.kind==='pick'){
      const h=g.target?max(0,g.target.y-b[4].parent!.getWorldPosition(target).y):.3
      const lift=c?sat(c.weight??1):0
      const depth=this.pickup=w*clamp((1.05-h)*1.25,.3,1)*(1-.932*lift)
      // For a small item below shin height the knees alone cannot bring
      // the wrist down. Fold the upper body while the planted feet solve.
      const low=depth*(1-smooth(.05,.293,h))*(1-smooth(.014,.47,lift))
      const sweep=pulse(q,.096,.361,.815)
      base.y-=.324*depth+.043*sweep+.066*low
      base.z+=.051*depth+.025*sweep-.046*low
      base.x-=.037*sweep
      b[6].rotation.x+=.483*depth+.079*sweep+.393*low
      b[7].rotation.x+=.217*depth+.278*low
      b[7].rotation.y+=.136*sweep
      b[8].rotation.x+=.104*depth+.156*pulse(q,.001,.174,.457)-.297*low
      b[9].rotation.x-=.189*pulse(q,.413,.647,.969)+.129*low
      b[9].rotation.y-=.139*sweep
    }else if(g.kind==='dance'){
      // A step-touch, a diagonal reach, then a two-handed flourish. The
      // shared beat stays in sync with the companion's dance.
      const t=g.time*danceRate,step=.5*t-.34,beat=sin(step),press=cos(t-.2)
      const arms=this.accent=fade(q,.461,.597)
      const finish=this.flourish=pulse(q,.597,.784,.957)
      this.arc=beat
      base.x+=w*(.065*sin(step+.22)+.017*finish)
      base.y-=w*(.024+.061*press*press+.017*finish)
      base.z+=w*(.024*arms-.018*press)
      b[5].rotation.y+=w*(.184*sin(step+.266)-.169*finish)
      b[6].rotation.x+=w*(.053*press+.063*arms-.066*finish)
      b[6].rotation.z-=w*(.121*beat+.069*finish)
      b[7].rotation.y+=w*(.197*cos(t-.192)+.194*arms-.348*finish)
      b[9].rotation.y-=w*(.089*cos(t-.421)+.101*arms-.254*finish)
      b[9].rotation.z-=.087*w*sin(step-.44)
    }else if(g.kind==='throw'){
      const whip=this.arc=smooth(.147,.584,q)
      const trail=this.flourish=pulse(q,.428,.641,.963)
      base.x+=w*(.047*whip-.027)
      base.z+=w*(.088*whip-.042)
      base.y-=w*(.066-.03*whip+.037*trail)
      b[5].rotation.y+=w*(.256*smooth(.06,.49,q)-.116)
      b[6].rotation.x+=w*(.38*whip-.147)+.084*trail
      b[7].rotation.y+=w*(.587*whip-.314)+.116*trail
      b[9].rotation.y-=w*(.496*whip-.26)
      b[9].rotation.x-=.156*trail
    }else if(g.kind==='five'){
      // Both participants touch at .375 s. Leave the contact pose
      // immediately after the clap instead of sticking their hands together.
      const load=this.arc=pulse(g.time,.038,.213,.356)
      const slap=this.accent=pulse(g.time,.188,.374,.617)
      const echo=this.flourish=pulse(g.time,.386,.523,.781)
      base.x+=.023*load-.034*slap+.018*echo
      base.z+=.031*slap-.014*load
      base.y-=.038*load+.024*echo
      b[6].rotation.x+=.118*slap-.054*echo
      b[7].rotation.y+=.182*slap-.095*load
      b[9].rotation.x-=.131*slap-.074*echo
      b[9].rotation.y-=.173*slap+.038*load
    }else if(g.kind==='photo'){
      const perk=this.accent=pulse(q,.21,.467,.683)
      const turn=this.arc=smooth(.47,.671,q)
      base.x+=.041*w-.014*perk
      base.y-=.014*w+.011*perk
      b[5].rotation.y-=.126*w
      b[6].rotation.z+=.073*w
      b[7].rotation.y+=.126*w
      b[9].rotation.x+=.073*perk
      b[9].rotation.z+=.123*w+.087*perk-.045*turn*w
      b[9].rotation.y-=.203*w-.048*turn*w
    }else{
      const fix=this.accent=pulse(q,.157,.424,.714)
      base.x-=w*.014
      b[6].rotation.x+=.077*fix
      b[7].rotation.y-=.079*fix
      b[8].rotation.x+=.113*w
      b[9].rotation.x+=.188*w+.092*fix
      b[9].rotation.y+=w*(.102-.224*smooth(.373,.704,q))
    }
  }

  foot(m:Motion,leg:FootPlant){
    const a=m.floor,s=leg.side,w=this.weight
    if(a){
      const lead=a.spill?a.side!==s:s>0
      const roll=a.kind==='roll',rise=sin(PI*a.recovery)
      const x=roll?.103:lead?.152:.216
      // The hip reaches the ground before the leading leg fully extends.
      // Leave the knee bent through this contact instead of pulling its
      // ankle through the ground as the thigh changes direction.
      const extend=smooth(.069,.329,a.time)
      const z=roll?.044:lead?.247+.376*extend-.476*rise:.267-.196*smooth(.26,.73,a.recovery)
      const y=roll?.16:.081+(lead?.036+.043*(1-extend):0)+.042*a.bounce
      const foot=leg.target
      foot.x=mix(foot.x,s*x,w)
      foot.z=mix(foot.z,z,w)
      foot.y=mix(foot.y,y,w)
      leg.yaw+=s*w*(lead?.042:.32)
      leg.pitch=mix(leg.pitch,roll?.791:lead?-.439:.02,w)
      leg.plant=1-w
    }else if(m.gesture?.kind==='dance'){
      // Move only the unweighted shoe. During the tap the supporting
      // heel and toe remain at the contact found by the ground solver.
      const lift=w*smooth(.014,.981,-s*this.arc)
      const cross=sin(m.gesture.time*danceRate*.25-.71)
      leg.target.y+=lift*(.077+.028*this.accent)
      leg.target.x+=s*lift*(.087-.059*this.flourish)
      leg.target.z+=lift*(.104*cross+.047*this.accent)
      leg.pitch+=lift*(.196-.113*cross)
      leg.yaw+=s*lift*.179
      leg.plant*=1-lift
    }
  }

  // Positive return closes the fingers, negative opens them for balance,
  // the supporting palm, a high five or a photograph.
  hand(m:Motion,b:Bone[],s:number,origin:Vector3,aim:Aim){
    const a=m.floor,g=m.gesture,c=m.carry,t=m.time,w=this.weight
    if(a){
      if(a.spill){
        const brace=a.side===s
        const y=b[4].position.y
        const touchdown=abs(a.bank)
        if(brace){
          aim(s,s*(.303+.177*touchdown),max(.026,y-.188),.27*a.bend+.107*sin(PI*a.recovery),
            smooth(0,.15,a.time)*(1-smooth(.57,.96,a.recovery)),-.10,1.46,.24,s*.23,true)
        }else{
          const ease=pulse(a.recovery,.1,.391,.772)
          aim(s,s*(.177+.133*ease),y+.33+.116*a.bounce-.097*ease,.329+.053*ease,w,
            .26-.33*ease,.87+.26*ease,-.32,-s*.41)
        }
        return -w
      }
      if(a.kind==='roll'){
        aim(s,s*.163,b[4].position.y-.036,.292,w,-.064,1.27,.7,s*.24,true)
      }else if(s<0){
        aim(s,-.365,.061,-.163,w,-.071,1.42,.41,-1.07,true)
      }else{
        aim(s,.25,.369,.294,w,.089,1.13,-.62,-.24)
      }
      return -w
    }
    if(g&&(g.kind==='pick'||g.kind==='throw')){
      if(g.kind==='pick'){
        const reach=this.pickup
        if(g.target)target.copy(g.target).sub(origin).applyAxisAngle(axis,-m.yaw)
        else target.set(0,.27,.33)
        const width=c?.left&&c.right?clamp(.5*c.left.distanceTo(c.right),.087,.287):c?0:.131
        const x=clamp(target.x+width*s,-.31,.31),y=max(.079,target.y),z=clamp(target.z,.18,.41)
        const dst=s>0?c?.left:c?.right,lift=dst?sat(c?.weight??1):0
        if(dst)target.copy(dst).sub(origin).applyAxisAngle(axis,-m.yaw)
        const grip=max(w,smooth(.016,.132,lift))
        if(!c||dst){
          const delay=s>0?.077:0
          const hook=pulse(g.time,.146+delay,.239+delay,.393+delay)*(1-lift)
          // The held parcel follows an arched path during the handoff.
          // Match that same vertical excursion while it is being lifted.
          // Approach the box from above. This lets the elbows fold before
          // loading the shorter forearms and settles both palms on its rim.
          const approach=c?.kind==='box'?.096*(1-smooth(.01,.08,lift)):0
          const arc=c?.108*sin(PI*lift)+approach:.016*hook
          aim(s,mix(x,target.x,lift),mix(y,target.y,lift)+arc,mix(z,target.z,lift)+.015*hook,
            grip,mix(-.58*reach,.13,lift),.58,-.86,-s*.4,true)
          return (.295+.434*smooth(.048+delay,.219+delay,g.time))*grip
        }
      }else if(s<0){
        const q=this.arc,trail=this.flourish
        aim(s,-.253+.16*q+.099*trail,1.192+.211*sin(PI*q)-.123*q-.034*trail,
          -.096+.566*q-.076*trail,w,.37-.41*q-.18*trail,.81-.44*trail,-.43,.15+.19*trail)
        return w*(.662*(1-smooth(.14,.461,q))-smooth(.462,.817,q))
      }else if(!c){
        aim(s,.26+.084*this.arc,.96-.038*this.arc,.286-.324*this.arc,w*.74,-.243,.68,-.84,.235)
        return -.44*w
      }
    }
    if(c){
      const obj=s>0?c.left:c.right,box=c.kind==='box',push=c.kind==='push',rain=c.kind==='umbrella'
      if(!obj&&!box&&!push&&(s>0||c.left))return 0
      const strength=sat(c.weight??1)
      if(obj)target.copy(obj).sub(origin).applyAxisAngle(axis,-m.yaw)
      else if(rain)target.set(-.239,1.062,.17)
      else target.set(.19*s,push?.93:1.03,.33)
      aim(s,target.x,target.y,target.z,strength,push?-.29:rain?.021:.13,push?1.49:rain?.06:.31,
        -.79,push?-.034*s:rain?.362:-.41*s,true)
      return strength*(box?.54:.98)
    }
    if(g){
      if(g.kind==='dance'){
        const t=g.time*danceRate,beat=s*sin(t-.386),trail=s*sin(t-.815)
        const lift=this.accent,finish=this.flourish
        const eye=m.firstPerson?1:0
        const dx=(.294+.089*beat+.073*lift-.138*finish)*(1-.28*eye)
        const dy=1.097+(.194+.122*lift)*beat+.12*lift+.208*finish
        const dz=.147+.139*s*cos(t*.5)*(1-.65*eye)+.082*finish+.159*eye
        aim(s,s*dx,dy,dz,w,.228+.583*trail+.464*finish,
          .941+.37*trail-.225*lift,-.69+.36*lift,s*(.624+.286*beat-.396*finish))
        return -w
      }
      if(g.kind==='collar'){
        const t=g.time-(s>0?.084:0)
        const gather=smooth(.372,.835,t)*(1-smooth(1.012,1.341,t))
        const straighten=pulse(t,.754,1.038,1.382)
        target.set(s*(.081-.036*gather+.016*straighten),.119+.054*gather-.034*straighten,
          .091-.026*gather+.027*(1-w)+.025*straighten)
        b[7].localToWorld(target).sub(origin).applyAxisAngle(axis,-m.yaw)
        aim(s,target.x,target.y,target.z,w,.367-.19*straighten,.56+.17*gather,-.91,-s*1.37,true)
        return w*(.242+.361*gather)
      }
      if(s<0){
        if(g.kind==='five'){
          if(g.target)target.copy(g.target).sub(origin).applyAxisAngle(axis,-m.yaw)
          else target.set(-.16,1.39,.32)
          const recoil=this.flourish,load=this.arc
          aim(s,target.x-.068*load-.058*recoil,target.y-.072*load+.049*recoil,
            target.z-.166*load-.09*recoil,w,1.37-.218*load-.277*recoil,
            1.45+.173*recoil,-.33,-.16-.194*load,true)
          return -w
        }else if(g.kind==='photo'){
          const perk=this.accent,eye=m.firstPerson?1:0
          aim(s,-.197-.031*perk+.011*this.arc+.068*eye,1.335+.022*perk-.104*eye,.145-.016*perk+.172*eye,
            w,1.236+.088*perk,1.34-.141*perk,-.76,-.27-.179*perk)
          return -w
        }
      }else if(g.kind==='photo'){
        aim(s,.235,.874,.137+.024*this.accent,w*.69,.037,-.126,-.79,-.36)
        return .18*w
      }else if(g.kind==='five'){
        aim(s,.256+.061*this.accent,.918+.079*this.arc,.151-.21*this.accent,
          .614*w,-.37,.528,-.819,.189)
        return -.43*w
      }
    }
    if(m.balance){
      const reach=.568-.039*abs(m.sway??0),y=1.16+s*(.095*sin(t*3.65)+.129*(m.sway??0))
      aim(s,s*reach,y,.009+.09*s*sin(t*2.97),m.balance,.16,1.45,-1.06,s*1.44,true)
      return -m.balance
    }
    return 0
  }

  // Roll about the hip, not the model origin at the soles. Derive the
  // current contact plane from the articulated joints and the hat, so the
  // shoulders, back and heels successively take the weight.
  roll(a:FloorMotion,b:Bone[]){
    const f=a.progress,t=smooth(.068,.935,f)
    const hip=b[4]
    hip.rotation.set(TAU*t,.169*sin(PI*t),-.216*sin(TAU*t),'YXZ')
    const base=hip.parent!.getWorldPosition(target).y
    let gap=Infinity
    for(let i=0;i<stops.length;i++){
      const [joint,radius]=stops[i]
      gap=min(gap,b[joint].getWorldPosition(target).y-base-radius)
    }
    for(const i of [101,105]){
      gap=min(gap,b[i+1].localToWorld(target.set(0,-.018,.051)).y-base,
        b[i+1].localToWorld(target.set(i===101?-.031:.031,-.019,.014)).y-base,
        b[i].localToWorld(target.set(0,-.07,-.028)).y-base)
    }
    // The brim is wider than the crown. Use their separate projections to
    // avoid lifting the whole roll by the radius of the widest silhouette.
    const hat=b[166],y=hat.getWorldPosition(target).y-base
    up.copy(axis).applyQuaternion(hat.getWorldQuaternion(rel).invert())
    const side=abs(up.x)
    for(const p of hatProfile)gap=min(gap,y+p[1]*up.y+p[2]*up.z-p[0]*side-.003)
    if(f>.43&&f<.79){
      // When the weight transfers to the lower back the raised edge of
      // the new webbing reaches the pavement before the waist does.
      gap=min(gap,b[6].localToWorld(target.set(.0701,.0923,-.1375)).y-base-.001)
      for(let i=247;i<=253;i++)gap=min(gap,b[i].getWorldPosition(target).y-base-.005,
        b[i+84].getWorldPosition(target).y-base-.003)
    }
    hip.position.y-=gap*fade(f,gap<0?.032:.16,.86)
    drapeOnFloor(b,138,149,base)
    drapeOnFloor(b,150,161,base)
    drapeOnFloor(b,170,172,base)
    if(f>.36&&f<.83){
      // Contact on the curved webbing depends on all four weights. Sample
      // its lower seam after the strap has settled against the ground.
      const seam=.61*b[6].localToWorld(target.set(.0527,.0602,-.1818)).y+
        .17*b[172].localToWorld(target.set(-.0487,.0992,.0024)).y+
        .16*b[5].localToWorld(target.set(.0527,.1122,-.1798)).y+
        .06*b[171].localToWorld(target.set(-.0013,-.0868,-.2098)).y
      hip.position.y+=max(0,base+.001-seam)
    }
    const w=fade(a.progress,.15,.84)
    // The free ring remains above the head as the shoulders turn under.
    b[9].getWorldQuaternion(rel).invert().multiply(b[4].parent!.getWorldQuaternion(pose))
    pose.identity().slerp(rel,w)
    b[169].position.applyQuaternion(pose)
    b[169].quaternion.premultiply(pose)
  }
  ground(a:FloorMotion,b:Bone[]){
    // On a hard change from sprint to slide, the knee rate limiter can
    // leave one shoe below its requested contact for the first few ticks.
    // Measure the articulated sole in the slope frame, not world Y.
    const root=b[4].parent!
    if(a.time<.23){
      let gap=0
      for(const i of [101,105]){
        gap=min(gap,root.worldToLocal(b[i].getWorldPosition(target)).y-.075,
          root.worldToLocal(b[i+1].localToWorld(target.set(0,-.018,.051))).y)
      }
      b[4].position.y-=gap
    }
    if(!a.spill||a.down>.36){
      const floor=root.getWorldPosition(target).y
      drapeOnFloor(b,138,149,floor)
      drapeOnFloor(b,150,161,floor)
      drapeOnFloor(b,170,172,floor)
    }
  }
}
