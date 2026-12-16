import {bytes} from './resources'
import {bus,ease,stereo} from './audio-synth'
import {clamp,min,sat} from './math'

type Repeating={source:AudioBufferSourceNode,gain:GainNode,pan:StereoPannerNode,filter:BiquadFilterNode}
const variation=(width:number)=>1+(Math.random()-.5)*2*width
// Take counts mirror the edited microphones listed in sound/campus/sources.json.
const counts={
  palm:3,kick:3,press:3,flick:3,pivot:3,bag:3,bead:3,wood:3,metal:3,pot:3,
  fruit:3,detent:3,road:4,paving:4,crack:2,shatter:2,cone:2,door:2,ink:2,
  ball:3,football:1,sip:2,pour:2,paper:2,coin:2,flap:2,chime:2,bamboo:2,
  drop:2,bubble:1,eave:3,roof:3,
}
type Detail=keyof typeof counts
const gearTakes={
  snap:4,body:4,fast:5,deep:3,sweep:3,blast:3,return:3,
  tab:3,clack:4,travel:3,empty:2,chip:3,alloy:3,fibre:3,silica:3,pad:3,
}
export type GearTake=keyof typeof gearTakes
const flooring=new Set(['stone','tile','wood','metal','grass','sand','water','carpet'])
const floorBank=(material:string)=>material==='road'||material==='paving'?'campus/'+material:
  'steps/'+(flooring.has(material)?material:'stone')
const firstTake:Record<string,string>={
  punchSwing:'fight/swing',kickSwing:'fight/swing',palmSwing:'campus/flick',pushSwing:'fight/cloth',
  meleeMiss:'campus/flick',punchHit:'fight/hit',punchHeavy:'fight/heavy',playerHit:'fight/hit',
  guardImpact:'fight/guard',knockdown:'fight/fall',dodge:'fight/cloth',
  palmHit:'campus/palm',kickHit:'campus/kick',pushHit:'campus/press',
  propWood:'campus/wood',propMetal:'campus/metal',propPot:'campus/pot',
  propShatter:'campus/shatter',propCrack:'campus/crack',propFruit:'campus/fruit',
  propRight:'campus/pivot',propBall:'campus/ball',propCone:'campus/cone',box:'campus/wood',
  basket:'campus/wood',ball:'campus/ball',cone:'campus/cone',door:'campus/door',
  cycleContact:'street/soft',hullContact:'steps/wood',scrape:'bodywork/scrape',suspension:'bodywork/rattle',
  carBurn:'cars/surge',carBlast:'bodywork/crunch',
}

// Store the decompressed samples once per AudioContext. Four concurrent
// requests read embedded data URLs in the standalone version. An unavailable
// codec only affects that sample and leaves the synthesizer fallback intact.
export class Recordings {
  readonly buffers=new Map<string,AudioBuffer>()
  readonly ready:Promise<void>
  readonly failures:string[]=[]
  private voices=new Map<string,Repeating>()
  // Count scheduled one-shots as well as audible ones. Reserve the final
  // eight slots for foreground sounds during collisions and crowds.
  private readonly tails=new Float64Array(32)
  private lastTake=new Map<string,number>()
  private squealUntil=0
  private squealGain=0
  private collisionAt=-100
  private dip=0
  private nextJingle=0
  private nextSleeve=0
  wetness=0
  private loaded=false
  private waiting=new Set<(time:number,id:string)=>boolean>()
  constructor(private c:BaseAudioContext){this.ready=this.load()}
  private async load(){
    try{
      const {files}=JSON.parse(new TextDecoder().decode(await bytes('sound/index.json'))) as {files:string[]}
      let next=0
      const worker=async()=>{
        while(next<files.length){
          const path=files[next++]
          try{
            const buffer=await this.c.decodeAudioData(await bytes('sound/'+path))
            const id=path.replace(/\.[a-z0-9]+$/,'')
            this.buffers.set(id,buffer)
            for(const retry of this.waiting)if(retry(this.c.currentTime,id))this.waiting.delete(retry)
          }catch{this.failures.push(path)}
        }
      }
      await Promise.all([worker(),worker(),worker(),worker()])
    }catch{this.failures.push('index.json')}
    finally{this.loaded=true;this.waiting.clear()}
  }
  // During the first gesture a single edited take is sufficient. Never wait
  // for a long stereo ambience to finish decoding before playing a contact.
  defer(key:string,material:string,to:AudioNode,t:number,value:number,passing:boolean){
    if(this.loaded||this.waiting.size>=10)return
    const group=key==='carBreak'?(value<.44?'bodywork/tap':'bodywork/crunch'):
      key==='solePivot'?floorBank(material):key==='streetContact'?
      (value<.31?'bodywork/tap':'street/hood'):key==='bump'||key==='fender'?
      (value<.65?'bodywork/tap':'bodywork/crunch'):firstTake[key]
    if(!group)return
    this.waiting.add((now,id)=>{
      if(now-t>.105||this.c.state==='closed')return true
      if(!id.startsWith(group))return false
      return this.event(key,material,to,now+.004,value,passing)
    })
  }
  clearPending(){this.waiting.clear()}
  private one(id:string,dest:AudioNode,when:number,gain:number,rate=1,duration=0){
    const clip=this.buffers.get(id)
    if(!clip)return false
    if(!(gain>0))return true
    const limit=gain<.13?24:32,now='startRendering' in this.c?when:this.c.currentTime
    let slot=0
    while(slot<limit&&this.tails[slot]>now)slot++
    // A deliberately culled layer must not also trigger the fallback synth.
    if(slot===limit)return true
    const node=this.c.createBufferSource()
    node.buffer=clip
    node.playbackRate.value=clamp(rate,.45,2.3)
    const level=bus(dest,gain)
    node.connect(level)
    const len=clip.duration/node.playbackRate.value
    this.tails[slot]=when+(duration>0?min(duration,len):len)+.005
    if(duration>0&&duration<len){
      const start=Math.random()*(len-duration)*node.playbackRate.value
      level.gain.setValueAtTime(0,when)
      level.gain.linearRampToValueAtTime(gain,when+(id==='campus/murmur'?.079:.009))
      level.gain.setValueAtTime(gain,when+duration*.58)
      level.gain.linearRampToValueAtTime(0,when+duration)
      node.start(when,start);node.stop(when+duration+.005)
    }else node.start(when)
    node.onended=()=>{node.disconnect();level.disconnect()}
    return true
  }
  private take(family:string,count:number,dest:AudioNode,t:number,level:number,rate=1,duration=0){
    const prev=this.lastTake.get(family)??0
    // Exclude the previous take. If the rest of the bank is still loading,
    // use a decoded take from this family, preserving the contact material.
    let n=1+Math.floor(Math.random()*(prev?count-1:count))
    if(prev&&n>=prev)n++
    if(!this.buffers.has(family+n)){
      for(let i=0;i<count;i++){
        n=n%count+1
        if(n!==prev&&this.buffers.has(family+n))break
      }
      if(!this.buffers.has(family+n))n=prev
      if(!n)return false
    }
    this.lastTake.set(family,n)
    return this.one(family+n,dest,t,level,rate*variation(.034),duration)
  }
  detail(id:Detail,to:AudioNode,t:number,level:number,rate=1){
    const count=counts[id]
    return count===1?this.one('campus/'+id,to,t,level,rate*variation(.035)):
      this.take('campus/'+id,count,to,t,level,rate)
  }
  // The UI, player and local characters share a single CC0 bank. Only the
  // dry transient needs to wait for its first decoded take on the initial gesture.
  gear(id:GearTake,to:AudioNode,t:number,level:number,rate=1,essential=true){
    const family='gear/'+id,count=gearTakes[id]
    if(this.take(family,count,to,t,level,rate))return true
    if(!essential||this.loaded||this.waiting.size>=20)return false
    this.waiting.add((now,decoded)=>{
      if(now>t+.09||this.c.state==='closed')return true
      return decoded.startsWith(family)&&this.take(family,count,to,Math.max(t,now+.003),level,rate)
    })
    return true
  }
  private step(key:string,material:string,to:AudioNode,t:number,value:number){
    const landing=key==='land',npc=key==='npcStep',turn=key==='solePivot'
    const force=sat(key==='step'?value/5.8:value)
    const surface=floorBank(material)
    const soft=material==='grass'||material==='sand'||material==='carpet'
    const volume=(material==='carpet'?.76:1)*(landing?.242+.196*force:turn?.076+.058*force:
      npc?.087+.079*force:.171+.137*force)
    const rate=landing?.87-.09*force:npc?1.062*variation(.103):.963+force*.082
    const contact=this.take(surface,4,to,t,volume,rate)
    if(!contact)return false
    if(turn){
      if(!soft&&material!=='water')this.detail('pivot',to,t+.006,.102+.119*force,1.05-.163*force)
      else this.take(surface,4,to,t+.064,.112+.036*force,1.33)
    }else if(landing){
      this.take(surface,4,to,t+.034+Math.random()*.025,.101+.078*force,rate+.17)
      this.take('fight/cloth',3,to,t+.038,.082+.079*force,.906)
      if(force>.5)this.detail('bead',to,t+.105,.036+.061*force,1.116)
    }else if(!npc&&force>.48){
      // A loose sleeve and a short bead ring follow inertia. A fixed beat
      // on every stride quickly turns into an unwanted percussion track.
      if(t>=this.nextSleeve){
        this.take('fight/cloth',3,to,t+.019,.036+.041*force,1.36)
        this.nextSleeve=t+.43+Math.random()*.86
      }
      if(t>=this.nextJingle&&force>.81){
        this.detail('bead',to,t+.061,.044+.026*force,1.073)
        this.nextJingle=t+1.73+Math.random()*1.97
      }
    }
    if(this.wetness>.042&&material!=='water'&&material!=='carpet'){
      const k=this.wetness*(npc?.56:soft?.48:1)
      this.take('steps/water',4,to,t+.012,k*(.056+.077*force),1.21)
      if(landing||turn)this.detail('drop',to,t+.068,k*(.063+.059*force),1.112)
    }
    return true
  }
  private object(key:string,to:AudioNode,t:number,amount:number){
    const a=sat(amount),weight=.41+.59*a
    const play=(k:Detail,gain:number,rate=1,d=0)=>this.detail(k,to,t+d,gain*weight,rate)
    switch(key){
      case 'propWood':case 'box':case 'basket':{
        const first=play('wood',.318,key==='basket'?1.12:1.04-.19*a)
        if(a>.58)play('wood',.107,1.25,.071+.048*Math.random())
        return first
      }
      case 'propMetal':return play('metal',.287,1.114-.24*a)
      case 'propPot':return play('pot',.264,1.085-.211*a)
      case 'propShatter':return play('shatter',.362,1.064-.096*a)
      case 'propCrack':return play('crack',.345,1.067-.113*a)
      case 'propFruit':return play('fruit',.241,1.21-.275*a)
      case 'propRight':{
        const raised=play('pivot',.181,.712)
        if(raised)play('wood',.19,1.14,.133)
        return raised
      }
      case 'propBall':case 'ball':return play('ball',.286,1.07-.1*a)
      case 'propCone':case 'cone':return play('cone',.26,1.158-.19*a)
    }
    return false
  }
  private leisure(key:string,to:AudioNode,t:number,a:number){
    const play=(k:Detail,gain:number,rate=1,d=0)=>this.detail(k,to,t+d,gain*(.58+.42*a),rate)
    switch(key){
      case 'leisure:feed':
        play('fruit',.117,1.46)
        return play('flap',.25,.956,.108)
      case 'leisure:kick':
        play('pivot',.132,1.12,.009)
        return play('football',.36)
      case 'leisure:vend':
        play('coin',.223,1.145)
        play('cone',.17,.892,.367)
        return play('metal',.195,1.21,.296)
      case 'leisure:sip':return play('sip',.275,1.056)
      case 'leisure:pay':return play('coin',.277,.982)
      case 'leisure:claw':
        play('detent',.242,1.06)
        return this.one('bodywork/rattle1',to,t+.09,.137,.729)
      case 'leisure:cast':
        play('bead',.121,.736,.072)
        return play('flick',.23,.83)
      case 'leisure:splash':
        play('drop',.132,.855,.162)
        return this.one('nature/splash2',to,t,.233,1.196)
      case 'leisure:ink':return play('ink',.239,.81)
      case 'leisure:bubble':
        play('bubble',.108,1.35,.161)
        return play('bubble',.215,.92)
      case 'leisure:pour':
        play('pot',.075,1.242,.907)
        return play('pour',.241)
    }
    return false
  }
  // The street and bodywork banks never share the sparring palette. An
  // outer panel, a soft contact and cabin vibration all have different tails.
  private collision(kind:string,out:AudioNode,t:number,a:number){
    const tap=(l:number,p:number)=>this.take('bodywork/tap',3,out,t,l,p)
    const rattle=(l:number,p:number,offset:number)=>this.take('bodywork/rattle',2,out,t+offset,l,p)
    const slide=(l:number,p:number,offset:number)=>this.one('street/slide',out,t+offset,l,p*variation(.073))
    this.collisionAt=t;this.dip=.13+.34*a
    if(kind==='hullContact'){
      const lead=this.take('steps/wood',4,out,t,.17+.166*a,.585)
      if(lead)this.one('nature/splash2',out,t+.062,.136+.17*a,.962*variation(.07))
      return lead
    }
    if(kind==='cycleContact'){
      const lead=this.one('street/soft',out,t,.16+.2*a,1.16*variation(.05))
      if(lead)rattle(.096+.16*a,1.24,.033)
      return lead
    }
    if(kind==='streetContact'){
      if(a<.31){
        const lead=tap(.126+.285*a,1.026)
        if(lead)slide(.146+.26*a,1.11,0)
        return lead
      }
      const lead=this.take('street/hood',4,out,t,.197+.247*a,1.07-.137*a)
      if(!lead)return false
      rattle(.06+.104*a,1.026-.065*a,.047+Math.random()*.027)
      slide(.098+.089*a,.91,.093)
      return lead
    }
    if(kind==='scrape'){
      const lead=this.take('bodywork/scrape',2,out,t,.175+.217*a,.94+.19*a)
      if(lead)rattle(.06+.088*a,.96,.117)
      return lead
    }
    if(kind==='suspension'){
      const lead=rattle(.208+.18*a,.79,.056)
      if(lead)tap(.097+.177*a,.805)
      return lead
    }
    const hard=sat((a-.21)/.44),other=kind==='fender'
    let ok=false
    if(hard<1)ok=tap((1-hard)*(.261+.26*a),1.045-.137*a)
    if(hard>0)ok=this.take('bodywork/crunch',3,out,t,hard*(.315+.219*a),other?1.056:.942)||ok
    if(!ok)return false
    if(other&&hard>.36)this.take('bodywork/tap',3,out,t+.04,.17,.835)
    rattle(.101+.136*a,.875+.177*Math.random(),.049+.067*a)
    return ok
  }
  event(key:string,material:string,to:AudioNode,t:number,value=1,passing=false){
    const amount=sat(value)
    if(key.startsWith('prop'))return this.object(key,to,t,amount)
    if(key.startsWith('leisure:'))return this.leisure(key,to,t,amount)
    const body=(k:string,level:number,rate=1,delay=0)=>this.take('fight/'+k,k==='fall'?2:3,to,t+delay,level,rate)
    const car=(k:string,v:number,rate=1,delay=0)=>this.one('cars/'+k,to,t+delay,v,rate*variation(.023))
    const water=(k:number,gain:number,rate:number)=>this.one('nature/splash'+k,to,t,gain,rate*variation(.087))
    const detail=(k:Detail,gain:number,rate=1,d=0)=>this.detail(k,to,t+d,gain,rate)
    switch(key){
      case 'step':case 'land':case 'npcStep':case 'solePivot':return this.step(key,material,to,t,value)
      case 'box':case 'basket':case 'ball':case 'cone':return this.object(key,to,t,value/9)
      case 'door':return material==='open'||material==='close'?
        this.one('campus/door'+(material==='open'?2:1),to,t,.252,variation(.03)):detail('door',.252,.972)
      case 'clothRustle':return body('cloth',.086+.137*amount,.931+.206*amount)
      case 'bagRustle':return detail('bag',.11+.132*amount,1.041-.117*amount)
      case 'hairChime':return detail('bead',.064+.113*amount,1.054)
      case 'npcWave':return detail('flick',.134+.046*amount,.838)
      case 'npcChat':
        detail('flick',.045+.028*amount,.893,.074)
        return this.one('campus/murmur',to,t,.123+.051*amount,variation(.074),.69+Math.random()*.711)
      case 'climb':return this.take('steps/metal',4,to,t,.135,.85)
      case 'jump':
        if(amount>.48)detail('bead',.055+.038*amount,1.203,.104)
        return body('cloth',.225,1.15)
      case 'sit':return body('cloth',.15,.94)
      case 'dodge':return body('cloth',.201,.956)
      case 'punchSwing':return body('swing',.091+.042*amount,1.086-.106*amount)
      case 'palmSwing':return detail('flick',.108+.049*amount,1.191)
      case 'kickSwing':return body('swing',.115+.073*amount,.821)
      case 'pushSwing':return body('cloth',.104+.063*amount,amount>.9?1.14:.918)
      case 'meleeMiss':return detail('flick',.086+.047*amount,.89+.17*amount,.018)
      case 'palmHit':{
        const hit=detail('palm',.215+.128*amount,amount>.58?1.112:.969)
        if(hit&&amount>.58)body('cloth',.094,1.31,.018)
        return hit
      }
      case 'kickHit':{
        const hit=detail('kick',.252+.164*amount,amount>.9?.894:1.046)
        if(hit&&amount>.9)detail('flick',.108,.827,.034)
        return hit
      }
      case 'pushHit':{
        const contact=detail('press',.179+.157*amount,1.055-.158*amount)
        if(contact&&amount>.9)detail('pivot',.126,.841,.142)
        return contact
      }
      case 'guardImpact':{
        const guard=body('guard',.226+.075*amount,amount>.86?1.127:.918)
        if(guard)body('cloth',amount>.86?.123:.071,1.22,.024)
        return guard
      }
      case 'punchHit':{
        const hit=body('hit',.191+.118*amount,amount<.6?1.129:amount<.78?.994:.929)
        if(hit){
          if(amount<.6)body('guard',.059,1.265,.007)
          else if(amount<.78)body('cloth',.084,1.305,.021)
          else body('swing',.075,.914,.037)
        }
        return hit
      }
      case 'punchHeavy':{
        const hit=body('heavy',.278+.109*amount,.937)
        if(hit)body('cloth',.117,.894,.051)
        return hit
      }
      case 'playerHit':return body('hit',.285+.046*amount,.909)
      case 'knockdown':return body('fall',.277,.948,.06)
      case 'carBreak':{
        // Small dents have a loose panel aftersound. Larger contacts add
        // tearing metal, with a sparse high clatter only at the strongest tier.
        const light=amount<.44
        const ok=this.take(light?'bodywork/tap':'bodywork/crunch',3,to,t,
          .137+.171*amount,light?1.137:.953-.192*amount)
        if(!ok)return false
        this.take('bodywork/rattle',2,to,t+.038+.032*amount,.078+.063*amount,1.182-.25*amount)
        if(!light)detail('metal',.086+.084*amount,.883,.071)
        if(amount>.76)this.take('bodywork/scrape',2,to,t+.104,.09,.961,.211)
        return true
      }
      case 'carBurn':{
        const ok=this.one('cars/surge',to,t,.129+.092*amount,.65,.285)
        if(ok)this.take('bodywork/rattle',2,to,t+.025,.098,.746)
        return ok
      }
      case 'carHiss':
        return this.one('nature/fall',to,t,.165*amount,.56*variation(.13),.337)
      case 'carCrackle':
        return this.take('campus/crack',2,to,t,.102*amount,.894*variation(.21),.104)
      case 'carBlast':{
        const k=.57+.43*amount
        if(!this.take('bodywork/crunch',3,to,t,.492*k,.692))return false
        this.one('cars/rumble',to,t+.013,.247*k,.56,.441)
        detail('metal',.223*k,.701,.068)
        detail('shatter',.156*k,.915,.118)
        this.take('bodywork/rattle',2,to,t+.258,.164*k,.799)
        return true
      }
      case 'streetContact':case 'cycleContact':case 'hullContact':case 'bump':case 'fender':case 'suspension':case 'scrape':
        return this.collision(key,to,t,amount)
      case 'splash':return water(amount>.66?3:2,.33+.19*amount,1)
      case 'swim':return water(1,.19+.1*amount,1)
      case 'boatIn':case 'boatOut':return water(2,.306,1.08)
      case 'takeCar':return this.one('street/slide',to,t,.153,.941)
      case 'doorLatch':return car('latch',.459,1.018)
      case 'carIn':{
        const shut=car('close',.464)
        car('starter',.305,1.007,.094)
        return shut
      }
      case 'engine':return car('starter',.33)
      case 'carOut':return car('close',.456,.96)
      case 'horn':return car('horn',passing?.228:.41,passing?.9:1)
      case 'nitroStart':return car('surge',.25,1.153)
      case 'joint':return this.take('steps/wood',4,to,t,.145+.065*amount,.69)
      case 'brake':return this.one('cars/skid',to,t,.126*amount,.915,.212)
      case 'skid':
        this.squealUntil=t+.277;this.squealGain=.062+.168*amount
        return this.buffers.has('cars/skid')
    }
    return false
  }
  // Keep phase through speed changes. Ramping a single looping source avoids
  // a string of detached transients while steering or holding the throttle.
  loop(id:string,dest:AudioNode,t:number,gain:number,rate:number,pan=0,hz=15700,channel=id){
    const clip=this.buffers.get(id)
    if(!clip)return false
    let v=this.voices.get(channel)
    if(gain<.00018){
      if(v){
        ease(v.gain.gain,0,t,.061)
        v.source.stop(t+.43)
        this.voices.delete(channel)
      }
      return true
    }
    if(!v){
      const level=bus(dest,0),side=stereo(level,pan)
      const filter=this.c.createBiquadFilter()
      filter.type='lowpass';filter.Q.value=.63;filter.frequency.value=hz
      filter.connect(side)
      const node=this.c.createBufferSource()
      node.buffer=clip;node.loop=true;node.playbackRate.value=rate
      node.connect(filter)
      node.onended=()=>{node.disconnect();filter.disconnect();side.disconnect();level.disconnect()}
      node.start(t,clip.duration*Math.random())
      v={source:node,gain:level,pan:side,filter}
      this.voices.set(channel,v)
    }
    ease(v.source.playbackRate,clamp(rate,.38,2.55),t,.087)
    ease(v.gain.gain,gain,t,id.startsWith('nature/')?.246:id.startsWith('campus/')?.178:.072)
    ease(v.pan.pan,clamp(pan,-.94,.94),t,.119)
    ease(v.filter.frequency,hz,t,.16)
    return true
  }
  engine(dest:AudioNode,t:number,kind:string,speed:number,rpm:number,throttle:number,boost:number){
    const auto=kind==='mini'||kind==='sedan'||kind==='patrol',mini=kind==='mini'
    const v=sat(speed/19),load=min(1,.54*v+.53*throttle+.4*boost)
    const duck=1-this.dip*sat(1-(t-this.collisionAt)/.491)
    const low=auto?(.251-.135*v)*(1-.18*throttle)*duck:0
    const high=auto?(.046+.241*load+.057*v)*duck:0
    const a=this.loop('cars/idle',dest,t,mini?low:0,.964+(rpm-31)*.014,.035,3800)
    const b=this.loop('cars/rumble',dest,t,mini?0:low,.92+(rpm-26)*.015,-.049,1210)
    const c=this.loop('cars/cruise',dest,t,mini?high:0,.54+rpm*.0094,.025,1340+load*1170)
    const d=this.loop('cars/drive',dest,t,mini?0:high,.483+rpm*.009,-.01,1500+load*1720)
    this.loop('cars/skid',dest,t,auto&&this.squealUntil>t?this.squealGain:0,.904+.173*v,-.072,4970)
    return auto&&(mini?a&&c:b&&d)
  }
}
