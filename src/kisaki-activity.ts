import {PI,cos,sin,mix,smooth,sat,abs,clamp} from './math'
import {routine} from './streetlife-routine'

export const activitySpan={
  stretch:16,pluck:2.25,sample:2.15,study:2.4,toss:1.3,turn:1.85,listen:2.4,
  feed:1.62,kick:1.22,sip:2.46,paint:2.94,cast:1.82,ring:1.59,lean:4.8
} as const
export type Activity=keyof typeof activitySpan|''
type Wrist={
  x:number;y:number;z:number;up:number;heading:number;roll:number;grip:number;pinch:number;weight:number;pole:number
}
function wrist(x:number,y:number,z:number,up:number,heading:number,roll:number,grip:number,pinch=0,weight=1):Wrist{
  return {x,y,z,up,heading,roll,grip,pinch,weight,pole:-1.19}
}

// Single-use activities run in clip time. Stretch follows the absolute
// school clock, allowing the player to join a class partway through a set.
export function activityFrame(name:Exclude<Activity,''>,seconds:number,join=1){
  const q=sat(seconds/activitySpan[name])
  const layer=(a:number,b:number,c:number,d:number)=>smooth(a,b,q)*(1-smooth(c,d,q))
  const w=name==='stretch'?sat(join):layer(0,.206,.81,1)
  const accent=(a:number,b:number,c:number)=>layer(a,b,b,c)
  const frame={
    name,w,drop:0,lean:0,roll:0,twist:0,shift:0,advance:0,pitch:0,look:0,
    breath:0,counter:0,eye:0,leftLift:0,rightLift:0,
    open:0,lift:0,knee:0,squat:0,mouth:0,smile:0,blink:0,focus:0,
    left:undefined as Wrist|undefined,right:undefined as Wrist|undefined,
    prop:0,taste:0,crumb:0,bookY:0,bookZ:0,bookPitch:0,page:0,release:0,wind:0,
    kick:0,backswing:0,follow:0,anchorPitch:0,anchorYaw:0,tipX:0,tipY:0,tipZ:0
  }
  if(name==='stretch'){
    const r=routine(seconds)
    const lead=routine(seconds+.062),trail=routine(seconds-.078)
    const k=abs(r.knee),spring=sin(r.beat*PI)
    frame.knee=r.knee;frame.squat=.64*r.squat+.36*lead.squat
    frame.open=.72*r.open+.28*trail.open;frame.lift=.62*r.lift+.38*trail.lift
    frame.drop=.179*r.squat+.035*k+.009*abs(r.bend)+.01*abs(r.twist)
    frame.lean=.185*r.squat+.064*k-.061*r.lift
    frame.roll=-.383*r.bend-.068*r.knee
    frame.twist=.586*r.twist
    frame.shift=-.029*r.bend-.041*r.knee-.048*lead.knee
    frame.advance=-.057*r.squat
    frame.look=.139*r.twist+.028*r.bend
    frame.pitch=.098*k-.119*r.lift-.073*r.squat
    frame.mouth=.10*r.lift+.062*spring*spring
    frame.smile=.19+.33*r.open
    // Attend to the next beat before the arms finish the current figure.
    frame.counter=.119*(trail.twist-lead.twist)
    frame.eye=.19*(lead.twist-r.twist)+.094*(lead.bend-r.bend)
    frame.breath=.084*(lead.squat-r.squat)-.042*(lead.lift-trail.lift)
    frame.blink=.52*smooth(6.09,6.25,r.beat)*(1-smooth(6.25,6.46,r.beat))
  }else if(name==='pluck'){
    const lean=layer(.055,.345,.486,.786),pinch=layer(.316,.422,.718,.846)
    const lift=smooth(.411,.651,q),inspect=layer(.493,.668,.763,.951)
    const touch=smooth(.112,.356,q)
    frame.drop=.164*lean+.022*w
    frame.lean=.588*lean+.105*inspect
    frame.shift=-.026*lean;frame.advance=.012*lean
    frame.twist=.172*lean-.118*inspect
    frame.roll=-.072*lean
    frame.pitch=.244*w+.043*lean+.113*inspect
    frame.look=-.114*lean+.057*inspect
    frame.focus=lean+.37*inspect
    frame.smile=.71*inspect
    frame.prop=layer(.346,.406,.757,.87)
    // The right hand pinches a bud, lifts it clear of the neighbouring
    // branch, then brings the stem over the waiting left palm.
    frame.right=wrist(-.155+.069*touch+.067*lift,
      .865-.131*touch+.363*lift+.038*sin(PI*lift)-.113*smooth(.72,.932,q),
      .19+.225*touch-.173*lift,-.529+.849*lift,.29+.141*lift,1.24-.852*lift,.183+.42*pinch,pinch)
    frame.left=wrist(.203-.128*lift,.783-.024*lean+.212*lift,.241+.042*lean-.029*lift,
      -.165+.496*lift,-.334,-.26-.923*lift,.132,0,.53+.47*lift)
    const twist=accent(.304,.396,.527),offer=accent(.487,.694,.834)
    frame.right.heading+=.286*twist-.12*offer
    frame.right.roll-=.379*twist
    frame.right.z-=.028*twist
    frame.right.x+=.022*offer
    frame.right.pole+=.493*lean
    frame.left.up+=.146*offer
    frame.left.y+=.026*offer
    frame.left.x-=.014*offer
    frame.left.grip+=.15*accent(.671,.752,.929)
    frame.rightLift=.067*lean+.037*twist
    frame.leftLift=.04*offer
    frame.eye=-.085*accent(.005,.211,.438)+.088*accent(.463,.595,.784)
    frame.breath=.052*accent(.058,.246,.454)-.044*accent(.412,.596,.717)
    frame.counter=-.064*twist+.058*offer
    frame.blink=.64*accent(.701,.744,.801)
  }else if(name==='sample'){
    const reach=layer(.04,.234,.283,.475),take=smooth(.254,.517,q),returning=smooth(.638,.892,q)
    const raised=take-returning,grip=layer(.153,.258,.77,.898)
    const nibble=layer(.473,.529,.571,.621)
    const chew=layer(.587,.634,.798,.912)
    const nod=sin((q-.59)*PI*14)*chew
    frame.drop=.074*reach+.031*returning*(1-returning)
    frame.lean=.413*reach+.072*raised+.13*returning*(1-returning)
    frame.twist=.118*reach+.037*raised
    frame.shift=-.016*reach
    frame.pitch=.23*reach+.077*raised+.068*nod
    frame.look=-.064*grip
    frame.blink=.67*layer(.515,.561,.622,.708)
    frame.mouth=.431*nibble+.098*chew*(.5+.5*nod)
    frame.smile=.795*chew
    frame.taste=raised
    frame.crumb=1-smooth(.532,.588,q)
    frame.prop=layer(.157,.248,.787,.904)
    frame.right=wrist(-.129+.058*raised,.926+.198*raised+.023*nibble,
      .208+.203*reach-.061*raised+.117*returning,-.19+.45*raised,.19,.49,.284+.397*grip,.73*grip)
    frame.left=wrist(.181-.093*raised,.82+.241*raised,.137+.059*raised,
      -.08+.421*raised,-.317,-1.057,.185,0,.27+.656*raised)
    const scoop=accent(.186,.345,.508),swallow=accent(.686,.775,.907)
    frame.right.x-=.052*scoop
    frame.right.z+=.041*scoop
    frame.right.roll+=.282*scoop-.096*nibble
    frame.right.up+=.074*nibble
    frame.right.pole+=.437*raised
    frame.left.y+=.028*nibble+.012*nod
    frame.left.pole+=.372*raised
    frame.leftLift=.058*raised
    frame.rightLift=.035*reach+.066*scoop+.048*nibble
    frame.roll+=.049*scoop-.031*swallow
    frame.eye=-.128*accent(.02,.184,.438)
    frame.counter=-.062*raised+.035*swallow
    frame.breath=.037*nibble-.068*swallow
    frame.pitch-=.068*swallow
    frame.mouth+=.041*swallow
  }else if(name==='toss'){
    const s=seconds
    const back=smooth(.02,.253,s)*(1-smooth(.253,.523,s))
    const launch=smooth(.241,.574,s),follow=smooth(.549,.706,s)
    const recover=smooth(.692,1.163,s),carried=launch-recover
    const swing=smooth(.257,.571,s)*(1-smooth(.57,.749,s))
    frame.prop=s<.56?smooth(.039,.182,s):0
    frame.release=launch
    frame.lean=.083+.053*back+.201*carried
    frame.drop=.033+.071*back+.073*carried
    frame.advance=-.041*back+.063*carried
    frame.shift=-.044*back+.025*carried
    frame.twist=-.295*back+.37*carried
    frame.roll=.083*back-.084*carried
    frame.pitch=-.056-.188*frame.lean-.092*follow*(1-recover)
    frame.look=.057*back-.098*carried
    frame.focus=.847*back+.468*carried
    frame.smile=.48*follow
    frame.mouth=.14*swing
    const grasp=1-smooth(.512,.566,s)
    frame.right=wrist(-.271-.079*back+.055*carried+.174*follow*(1-recover),
      .927-.165*back+.208*carried+.078*follow*(1-recover),
      .149-.117*back+.229*carried+.155*follow*(1-recover),
      -.408-.27*back+.615*carried,.149+.265*swing,.846-.584*carried,.104+.555*grasp,.82*grasp)
    frame.left=wrist(.211+.128*carried,.839+.08*back+.075*carried,.214+.082*back-.211*carried,
      -.48-.35*carried,-.085,.43,.136,0,.67)
    const wristRoll=accent(.374,.481,.729),drop=accent(.513,.691,.889)
    frame.leftLift=.083*back+.047*drop
    frame.rightLift=.116*carried-.044*back
    frame.right.pole+=.304*back+.253*carried
    frame.left.pole+=.427*carried
    frame.right.heading+=.179*wristRoll
    frame.right.roll+=.34*wristRoll
    frame.right.y-=.116*drop
    frame.right.x+=.083*drop
    frame.left.x-=.044*drop
    frame.left.heading+=.27*carried-.107*back
    frame.eye=.171*accent(.041,.134,.241)-.16*accent(.317,.517,.731)
    frame.counter=-.099*accent(.192,.279,.432)+.113*drop
    frame.breath=-.055*swing+.081*drop
    frame.drop+=.043*drop
    frame.blink=.45*accent(.754,.801,.879)
  }else if(name==='turn'){
    const hold=layer(.031,.215,.741,.921)
    const spin=smooth(.46,1.32,seconds)
    const angle=mix(-.644,.927,spin)+.033*sin(smooth(1.27,1.5,seconds)*PI)
    const torque=sin(spin*PI)
    frame.lean=.234*hold+.084*torque
    frame.drop=.054*hold+.029*torque
    frame.shift=.027*(spin-.5)*hold
    frame.twist=(spin-.5)*.233*hold
    frame.roll=.218*(spin-.5)*hold
    frame.pitch=.174*hold-.035*torque
    frame.look=.067*(spin-.5)*hold
    frame.focus=.674*hold
    frame.smile=.37*spin
    const x=.153*cos(angle),y=.153*sin(angle)
    frame.right=wrist(-x,1.041+y,.439,-.068,.129,.46+.543*spin,.265+.704*hold,.159*hold)
    frame.left=wrist(x,1.041-y,.439,-.068,-.129,.46+.543*spin,.265+.704*hold,.159*hold)
    const resistance=accent(.235,.322,.576),stop=accent(.655,.721,.826)
    frame.counter=-.119*resistance+.134*stop
    frame.breath=.059*resistance-.047*stop
    frame.eye=.104*accent(.28,.429,.619)-.087*stop
    frame.leftLift=.042*hold-.122*y
    frame.rightLift=.042*hold+.122*y
    frame.right.pole+=.282*torque+.201*spin
    frame.left.pole+=.324*torque+.183*(1-spin)
    frame.left.roll-=.096*resistance
    frame.right.roll+=.094*stop
    frame.pitch+=.073*stop
    frame.mouth=.136*torque
  }else if(name==='listen'){
    const lift=layer(.032,.235,.764,.939)
    const breeze=sin(PI*smooth(.106,.96,q))*(.694+.306*sin(8*PI*q))
    frame.wind=breeze
    frame.lean=.064*lift
    frame.drop=.027*lift
    frame.shift=-.023*lift
    frame.twist=-.145*lift
    frame.roll=.137*lift
    frame.pitch=-.068*lift+.037*breeze
    frame.look=.306*lift+.091*breeze
    frame.blink=.845*layer(.226,.322,.629,.749)
    frame.smile=.749*layer(.293,.491,.792,.919)
    frame.right=wrist(-.224-.013*lift,.914+.345*lift,.155-.143*lift,
      .263+1.064*lift,.125,.216,.111)
    frame.left=wrist(.165,.849+.12*lift,.186+.021*lift,-.117,-.16,.314,.29,0,.466)
    const cup=accent(.117,.333,.916),strain=accent(.37,.667,.842)
    frame.right.x-=.084*accent(.018,.159,.307)
    frame.right.pole+=.818*cup
    frame.right.up+=.115*strain
    frame.right.z+=.014*breeze
    frame.right.roll+=.41*cup
    frame.left.x+=.028*breeze
    frame.left.grip+=.092*cup
    frame.leftLift=-.026*cup
    frame.rightLift=.107*lift
    frame.breath=.052*strain-.039*breeze
    frame.eye=.132*accent(.006,.132,.313)-.081*accent(.626,.76,.913)
    frame.counter=.054*breeze
  }else if(name==='feed'){
    const scoop=layer(.03,.176,.218,.376),cast=layer(.214,.407,.478,.81)
    const spill=smooth(.364,.426,q),watch=layer(.415,.56,.764,.985)
    frame.drop=.062*scoop+.039*cast
    frame.lean=.16*scoop+.24*cast+.106*watch
    frame.twist=-.11*scoop+.246*cast
    frame.shift=-.031*scoop+.038*cast
    frame.pitch=.23*scoop+.12*cast+.24*watch
    frame.look=-.106*scoop+.136*watch
    frame.smile=.77*watch
    frame.right=wrist(-.181+.157*scoop+.077*cast,.926+.081*scoop+.171*cast,
      .169+.08*scoop+.266*cast,-.166+.25*cast-.26*spill,.14+.27*cast,1.36,.065+.41*(1-spill),scoop)
    frame.left=wrist(.095-.032*scoop,.95-.038*cast,.214,.043,-.376,-1.48,.247)
    const fan=accent(.316,.523,.714),bend=accent(.424,.62,.855)
    frame.right.x+=.132*fan
    frame.right.pole+=.524*fan
    frame.right.roll-=.531*fan
    frame.right.heading+=.274*fan
    frame.right.up-=.186*fan
    frame.left.z+=.041*scoop
    frame.left.x+=.037*fan
    frame.rightLift=.078*cast
    frame.leftLift=.058*scoop
    frame.eye=-.094*accent(.003,.113,.295)+.22*accent(.443,.613,.906)
    frame.breath=.071*bend
    frame.counter=.091*fan-.07*bend
    frame.pitch+=.082*bend
    frame.roll-=.057*bend
  }else if(name==='kick'){
    const back=layer(.012,.198,.231,.42),strike=layer(.223,.434,.488,.73)
    const follow=layer(.422,.562,.593,.806)
    frame.knee=layer(.049,.231,.613,.844)
    frame.kick=strike;frame.backswing=back;frame.follow=follow
    frame.shift=-.072*frame.knee
    frame.advance=-.026*back+.027*strike
    frame.drop=.063*back+.027*strike+.071*follow
    frame.twist=.226*back-.287*strike
    frame.roll=.113*frame.knee
    frame.lean=.15*back-.061*strike+.074*follow
    frame.pitch=.243*(1-follow)+.052*follow
    frame.look=.106*back+.032*strike
    frame.focus=.84*back+.57*strike;frame.smile=.51*follow
    frame.left=wrist(.26+.109*strike,.879+.083*strike,.171+.128*back-.263*strike,-.46,-.15,.51,.16)
    frame.right=wrist(-.237-.109*back,.87+.168*strike,.105-.194*back+.199*strike,-.35,.31,.54,.15)
    const shift=accent(.015,.177,.414),settle=accent(.641,.773,.974)
    frame.advance-=.021*shift
    frame.drop+=.027*shift+.032*settle
    frame.shift+=.022*settle-.019*shift
    frame.leftLift=.059*strike-.073*back
    frame.rightLift=.061*back+.083*follow
    frame.eye=.091*shift-.114*follow
    frame.counter=.069*shift-.118*accent(.445,.632,.855)
    frame.breath=.043*shift+.066*settle
    frame.left.pole+=.515*strike
    frame.right.pole+=.431*back
    frame.right.roll-=.387*follow
    frame.left.y+=.077*follow
    frame.right.z-=.109*settle
    frame.blink=.59*accent(.644,.721,.827)
  }else if(name==='sip'){
    const take=layer(.029,.168,.205,.39),lift=layer(.19,.416,.61,.831)
    const drink=layer(.399,.482,.554,.683)
    frame.prop=layer(.1,.21,.795,.92)
    frame.taste=lift;frame.release=drink
    frame.drop=.049*take+.018*(1-lift)
    frame.lean=.272*take+.038*lift
    frame.twist=.067*take-.036*drink
    frame.pitch=.21*take+.126*lift-.177*drink
    frame.look=-.063*take
    frame.blink=.88*layer(.425,.493,.569,.681)
    frame.smile=.616*layer(.581,.7,.82,.962)
    frame.mouth=.107*drink
    frame.right=wrist(-.127+.046*lift,1.01+.191*lift+.029*drink,
      .237+.12*take-.073*lift,.192+.177*lift,.42,.21,.684)
    frame.left=wrist(.095-.042*lift,.964+.19*lift+.036*drink,
      .201+.08*take-.026*lift,.134+.124*lift,-.86,-1.336,.164,0,.48+.52*lift)
    const cradle=accent(.146,.307,.48),swallow=accent(.528,.621,.776)
    const lowering=accent(.61,.741,.866)
    frame.right.pole+=.638*lift
    frame.left.pole+=.581*lift
    frame.right.grip=.188+.527*layer(.118,.211,.787,.899)
    frame.right.z+=.037*cradle+.066*lowering
    frame.left.z+=.051*cradle+.063*lowering
    frame.right.x-=.024*cradle+.03*lowering
    frame.left.x+=.014*cradle-.027*lowering
    frame.left.up+=.177*lift
    frame.left.y-=.018*lift
    frame.right.roll+=.177*drink
    frame.leftLift=.063*lift
    frame.rightLift=.084*lift
    frame.eye=-.08*accent(.006,.099,.24)+.058*swallow
    frame.counter=.049*cradle-.067*swallow
    frame.breath=-.052*swallow+.035*lowering
    frame.pitch-=.073*swallow
    frame.roll+=.038*drink
    frame.mouth+=.026*lowering
  }else if(name==='paint'){
    const work=layer(.087,.249,.787,.907)
    const stroke=smooth(.245,.791,q),ink=sin(PI*stroke)
    frame.prop=layer(.057,.187,.811,.957)
    frame.lean=.238*work+.075*ink;frame.drop=.041*work
    frame.shift=.048*(stroke-.5)*work
    frame.twist=.164*work+.052*ink
    frame.anchorPitch=.229+.079*sin(PI*stroke*4)
    frame.tipX=-.195+.372*stroke
    frame.tipY=1.202+.067*sin(5*PI*stroke)+.047*cos(2*PI*stroke)
    frame.tipZ=.566-.159*(1-work)
    frame.pitch=.074-.032*sin(PI*stroke*5)
    frame.look=frame.tipX*.86
    frame.focus=.902*work
    frame.right=wrist(frame.tipX-.047,frame.tipY+.023+.046*work,frame.tipZ-.226,
      -.063,.264,.693,.397,.804)
    frame.left=wrist(.198,.936,.237,.05,-.29,-.384,.181,0,.614)
    const touch=accent(.144,.272,.369),lift=accent(.722,.809,.924)
    const direction=cos(5*PI*stroke)*ink
    frame.right.pole+=.599*work
    frame.right.roll+=.143*direction
    frame.right.up-=.131*direction
    frame.right.z-=.053*lift
    frame.right.x-=.042*lift
    frame.left.x+=.063*ink
    frame.left.z-=.062*work
    frame.rightLift=.071*work+.079*direction
    frame.eye=.068*ink+.042*direction
    frame.breath=.054*touch-.067*lift
    frame.counter=.063*direction-.094*lift
    frame.roll-=.052*direction
    frame.blink=.66*accent(.794,.836,.912)
    frame.smile=.376*lift
  }else if(name==='cast'||name==='ring'){
    const pole=name==='cast'
    const pull=layer(.017,.193,.24,pole?.417:.465)
    const send=layer(.237,pole?.417:.465,pole?.497:.514,.719)
    const wait=pole?layer(.414,.591,.722,.934):0
    frame.drop=.063*pull+.044*send
    frame.lean=-.103*pull+.274*send+.122*wait
    frame.twist=-.226*pull+.184*send+.057*wait
    frame.shift=-.029*pull+.021*send
    frame.advance=.049*send-.019*pull
    frame.pitch=-.139*pull+.047*send+.092*wait
    frame.focus=.794*(pull+send)+.468*wait
    frame.smile=.357*wait
    frame.prop=pole?0:layer(.041,.184,.721,.916)
    frame.anchorPitch=-.32-(pole?1.23:.925)*pull+.31*send+.092*wait
    frame.anchorYaw=-.074*pull+.066*send
    frame.right=wrist(-.149-.112*pull+.077*send+.054*wait,
      1.026+.229*pull+(pole?.114:.082)*send+.018*wait,
      .202-.164*pull+.188*send+.103*wait,.082+.313*pull,.072,.169,.908)
    frame.left=wrist(.172-.106*wait,.949+.059*pull+.043*wait,
      .147+.055*pull+.139*wait,-.171+.39*wait,-.381,-.145,.319,0,.676)
    const stop=accent(.498,.569,.702),rest=accent(.652,.742,.88)
    frame.rightLift=.113*pull+.087*send
    frame.leftLift=.037*wait-.038*send
    frame.breath=.042*pull-.064*stop+.022*rest
    frame.eye=.093*accent(.02,.209,.433)-.124*stop
    frame.counter=-.084*pull+.086*rest
    frame.anchorPitch-=stop*(pole?.081:.296)
    frame.anchorYaw+=.09*stop
    frame.right.y+=.045*stop
    frame.right.z-=.092*stop
    frame.right.pole+=.512*pull+.377*stop
    frame.right.roll+=.124*pull-.33*stop
    frame.left.z-=.072*stop
    frame.left.x+=.042*stop
    frame.blink=(pole?.23:.72)*accent(.439,.506,.572)
  }else if(name==='lean'){
    const lean=layer(.049,.247,.764,.97)
    frame.lean=.434*lean
    frame.drop=.076*lean
    frame.shift=.029*lean*sin(q*PI*2)
    frame.advance=-.029*lean
    frame.pitch=.051*lean;frame.look=.297*lean*sin(q*PI*2)
    frame.twist=.056*lean*sin(q*PI*2)
    frame.smile=.317*lean
    frame.left=wrist(.202,.997,.261,-.194,-.178,1.464,.294)
    frame.right=wrist(-.208,.995,.261,-.194,.189,1.464,.334)
    const here=accent(.146,.324,.497),there=accent(.447,.716,.884)
    frame.shift+=.034*here-.027*there
    frame.eye=.092*accent(.07,.177,.362)-.126*accent(.321,.496,.731)
    frame.pitch+=.112*here-.124*there
    frame.counter=.079*here-.114*there
    frame.breath=.054*here-.036*there
    frame.leftLift=.063*here
    frame.rightLift=.067*there
    frame.left.pole+=.374*here
    frame.right.pole+=.374*there
    frame.blink=.75*accent(.41,.446,.501)
  }else{
    // Book and hands share a hinge and a tilted reading plane. The
    // fingertip describes a semicircle as the leaf crosses the spine.
    const open=layer(.146,.324,.734,.902),page=smooth(.342,.633,q)
    const reach=layer(.17,.339,.619,.774)
    const x=-.125*cos(page*PI),y=.125*sin(page*PI)
    const pitch=-.158-.374*open
    frame.bookY=.933+.109*open
    frame.bookZ=.412-.128*open
    frame.bookPitch=pitch;frame.page=page
    frame.prop=layer(.106,.212,.812,.932)
    frame.drop=.033+.027*(1-open)
    frame.lean=.356-.191*open
    frame.twist=.079*(1-page)-.14*page*reach
    frame.pitch=.432-.023*open+.045*sin(q*8*PI)*open
    frame.look=.123*(page*2-1)+.026*sin(q*14*PI)
    frame.focus=.79*open
    frame.smile=.22*smooth(.6,.763,q)
    frame.left=wrist(.123,frame.bookY-.042,frame.bookZ-.087,.288,-.269,-.971,.473)
    frame.right=wrist(mix(-.153,x-.047,reach),frame.bookY+.008+(.041+y*cos(pitch))*reach,
      frame.bookZ-.095+y*sin(pitch)*reach,-.276-.317*reach,.113+.473*reach,1.183,.171+.185*reach,reach*.591)
    const turn=sin(page*PI),curl=accent(.192,.351,.528),settle=accent(.594,.71,.846)
    frame.right.pole+=.61*turn+.215*reach
    frame.right.roll+=.571*turn-.163*settle
    frame.left.pole+=.279*open
    frame.left.grip+=.194*turn
    frame.rightLift=.021*open+.083*turn
    frame.leftLift=.033*open
    frame.eye=.137*accent(.25,.461,.699)-.089*settle
    frame.counter=-.057*curl+.066*settle
    frame.breath=-.044*turn+.041*settle
    frame.roll-=.061*turn
    frame.blink=.69*accent(.577,.634,.72)
  }
  frame.focus=sat(frame.focus)
  frame.mouth=sat(frame.mouth)
  // Clear the torso on the way up, then let the wrists unwind a little
  // later than the elbows. At full weight the prop trajectory stays exact.
  const reach=accent(0,.143,.294),lowering=accent(.721,.868,1)
  for(let i=0;i<2;i++){
    const p=i?frame.left:frame.right
    if(!p)continue
    const s=i?1:-1
    p.x+=s*(.058*reach+.041*lowering)
    p.y+=.009*reach-.035*lowering
    p.z+=.047*reach+.062*lowering
    p.pole=clamp(p.pole+.179*reach+.098*lowering,-1.32,.21)
    p.heading+=s*(.113*reach-.098*lowering)
    p.grip=sat(p.grip)
  }
  return frame
}
export type ActivityFrame=ReturnType<typeof activityFrame>
