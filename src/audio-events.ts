import {bus,stereo,type Synth} from './audio-synth'
import {GearCues,equipmentCue,gearCooldown,playerLoadCue} from './audio-gear'
import {VehicleAudio,carDamageCue} from './audio-vehicle'
import type {Vector3} from 'three'
import {clamp,mix,sat} from './math'
import type {Substance} from './space'
import type {Recordings} from './recordings'

// Impact pitch, sole contact, resonant tail, brightness. Footfall timing comes from animation.
const floor:Record<Substance,number[]>={
  paving:[142,1640,.12,.96],stone:[126,1210,.136,.91],wood:[177,920,.215,.85],
  metal:[205,2400,.172,.83],tile:[161,1970,.124,.94],road:[121,865,.15,.83],
  carpet:[96,587,.105,.54],sand:[102,1190,.21,.75],grass:[95,1860,.18,.65],
}
// Modest EQ on the real contact microphone, before the room return.
// Leave the brighter outside edge of stone audible against cloth and wood.
const shoeTone:Record<Substance,[number,number,number]>={
  paving:[1380,1.7,.89],stone:[865,2.28,.86],wood:[355,2.69,1.06],tile:[2530,1.94,1.18],
  metal:[3040,1.74,1.66],road:[442,1.82,.8],grass:[292,1.31,.68],
  carpet:[2530,-6.1,.54],sand:[1850,-2.24,.83]
}
const homeTakes:Record<string,[Parameters<Recordings['detail']>[0],number,number]>={
  'room:cup':['pot',.18,1.12],'room:sip':['sip',.21,1.021],
  'room:page':['paper',.16,1.059],'room:paper':['ink',.115,1.19],
  'room:brush':['ink',.165,.81],'room:leaf':['flick',.137,1.21],
  'room:crumb':['paper',.113,1.78]
}
const rand=Math.random
const pitch=()=>.94+.12*rand()
const contacts=new Set(['streetContact','cycleContact','hullContact','suspension','bump','scrape','fender'])
const objects=new Set(['box','basket','ball','cone','door'])
const scuffle=new Set(['punchSwing','punchHit','punchHeavy','guardImpact','playerHit','knockdown','dodge',
  'kickSwing','palmSwing','pushSwing','kickHit','palmHit','pushHit','meleeMiss','solePivot'])
const cooldown:Record<string,number>={
  step:.112,horn:.295,skid:.155,brake:.17,splash:.132,swim:.21,land:.1,bump:.112,
  bell:.86,cycleBell:.275,boatHorn:.375,climb:.165,swing:.72,joint:.077,ui:.081,
  punchSwing:.088,punchHit:.079,punchHeavy:.116,guardImpact:.09,playerHit:.083,
  npcStep:.127,npcChat:1.37,npcWave:.261,bagRustle:.219,hairChime:.425,clothRustle:.12,
  palmSwing:.072,kickSwing:.116,pushSwing:.085,palmHit:.076,kickHit:.12,pushHit:.128,
  solePivot:.148,meleeMiss:.12,propWood:.093,propMetal:.116,propPot:.097,propShatter:.139,
  propFruit:.076,propCrack:.123,propRight:.14,dialOpen:.093,dialSelect:.034,dialClose:.074,
  dodge:.16,knockdown:.22,doorLatch:.127,takeCar:.26,nitroStart:.224,nitroEnd:.21,streetContact:.139,cycleContact:.126,suspension:.28,scrape:.492,fender:.26,
}

export class Events {
  private last=new Map<string,number>()
  private foot=1
  private stroke=1
  private wetUntil=0
  private wetSteps=0
  private under=false
  private gear:GearCues
  readonly vehicles:VehicleAudio
  constructor(private s:Synth,private recordings?:Recordings){
    this.gear=new GearCues(s,recordings)
    this.vehicles=new VehicleAudio(s,recordings)
  }
  stopPlayerLoad(at?:Vector3){this.gear.exchange.stop(at,this.s.c.currentTime)}
  stopAllLoads(){this.gear.stopAllLoads()}
  pruneLoads(now:number){this.gear.exchange.prune(now)}
  water(now:number,swimming:boolean,depth:number){
    if(swimming){
      this.wetUntil=now+6
      this.wetSteps=6
    }
    this.under=swimming&&depth>.14
  }
  private wetSole(to:AudioNode,t:number,material:string,force:number){
    if(material==='water'){
      this.wetUntil=t+4
      this.wetSteps=4
      return
    }
    if(!this.wetSteps||this.wetUntil<=t||!this.recordings)return
    const scale=material==='carpet'?.13:material==='grass'||material==='sand'?.49:1
    const film=Math.min(this.wetSteps/6,(this.wetUntil-t)/4)
    this.wetSteps--
    // Fade the moisture carried by the soles. A rainy surface already
    // includes a wet microphone in the primary recording.
    const k=scale*film*(1-this.recordings.wetness)
    if(k<.055)return
    this.recordings.event('step','water',bus(to,.294*k),t+.011,Math.min(2.4,force))
    if(this.wetSteps%2)this.recordings.detail('drop',to,t+.081,.078*k,1.24)
  }
  private sole(to:AudioNode,t:number,material:string,speed:number){
    if(material==='water'){this.slosh(to,t,.48+sat(speed/6)*.35);return}
    const [pitchHz,hz,tail,level]=floor[material as Substance]??floor.paving
    const p=pitch()*(this.foot>0?1:.964),f=pitchHz*p,s=this.s
    const force=sat(speed/5.8),weight=level*(.69+.61*force)*pitch()
    const front=mix(.074,.042,force)+.009*rand()
    s.puff(to,t,hz*p,.087,weight*.28,1.05,.003,hz*.48)
    s.tone(to,t,f*1.18,f*.52,tail,weight*.126,.005,s.soft,.62)
    s.puff(to,t+front,hz*1.27,tail*.92,weight*.158,.69,.009,hz*1.77)
    if(material==='grass'||material==='sand'||material==='road'){
      const high=material==='grass'?3100:material==='sand'?1800:1330
      for(let i=0;i<4;i++)s.puff(to,t+i*.029*rand()+.014,high*pitch(),.087,.097*weight,1.3,.01)
    }else if(material==='wood'||material==='metal'){
      const metal=material==='metal'
      s.tone(to,t+.005,f*(metal?3.4:1.7),f*(metal?3.4:1.64),metal?.39:.22,.052*weight)
      if(metal)s.tone(to,t+.013,f*5.13,f*5.13,.59,.017*weight)
    }else if(material!=='carpet'){
      s.tone(to,t+.002,f*3.1,f*2.92,.063,weight*.046)
    }
  }
  private slosh(to:AudioNode,t:number,strength:number){
    const s=this.s,k=strength
    s.puff(to,t,440,.49*k,.51*k,.84,.034,1320)
    s.puff(to,t+.056,2270,.62*k,.196*k,.72,.044,690)
    for(let i=0;i<3+4*k;i++){
      const u=rand(),freq=420+1460*rand()**2
      const when=t+.035+u*k*.48
      s.tone(to,when,freq,freq*(1.13+.46*rand()),.061+rand()*.074,(.047-.031*u)*k,.004)
    }
  }
  private bell(to:AudioNode,t:number,hz:number,tail:number,level:number){
    const s=this.s
    s.puff(to,t,hz*2.5,.074,.19*level,1.4)
    for(const [r,v,d] of [[1,.118,1],[1.004,.057,.83],[2.006,.055,.68],[2.613,.033,.44],[3.68,.023,.36],[5.15,.016,.21]]){
      s.tone(to,t,hz*r,hz*r,tail*d,v*level,.008)
    }
  }
  trigger(name:string,distance:number,pan:number,value?:number,target:AudioNode=this.s.fx,surface='stone',blocked=false,at?:Vector3){
    if(name==='carBurnStop'){this.vehicles.stop(at);return}
    if(carDamageCue(name)){this.vehicles.trigger(name,at,distance,pan,blocked,value??1,target);return}
    if(name==='gearLoadStop'){this.stopPlayerLoad(at);return}
    const stage=playerLoadCue(name)
    if(stage&&name.startsWith('gearLoadStart'))this.stopPlayerLoad(at)
    const s=this.s,now=s.c.currentTime,t=now+.005+Math.min(.09,distance/343)
    const gear=equipmentCue(name),separator=gear?name.indexOf(':'):-1
    const key=separator>=0?name.slice(0,separator):name.startsWith('step:')||name==='water'?'step':
      name.startsWith('npcStep:')?'npcStep':name
    const passing=key==='horn'&&(value??1)<.75
    const prop=key.startsWith('prop')
    const reach=passing?8:contacts.has(key)?8.8:key==='horn'||key==='boatHorn'||key==='bell'?16:
      key==='splash'||prop?6:key==='gearBlast'?21:key.startsWith('relicTouch')?9.8:
      key.startsWith('relic')?15.6:gear?6.8:key==='npcStep'?2.36:key==='npcChat'?3.21:4.5
    // A distant student must not steal the player's next footfall or the
    // other side of a conversation. Independent cooldowns bound crowd noise.
    const zone=!gear?'':distance<1.89?'local':(distance<10?'near':'far')+Math.round((pan+1)*2.5)
    const category=gear?key+zone:passing?'trafficHorn':key==='npcStep'||key==='npcChat'?
      key+(pan<-.16?'L':pan>.16?'R':'C')+(distance<3.5?'Near':'Far'):key
    const hold=gear?gearCooldown(key):passing?3.6:cooldown[key]??.064
    if(distance>reach*5){if(stage)this.stopPlayerLoad(at);return}
    // Different actors can cross the same landmark in a single frame.
    if(!stage){
      if(now-(this.last.get(category)??-10)<hold)return
      this.last.set(category,now)
    }
    const a=sat(value??1),p=pitch(),v=1/(1+(distance/reach)**2)
    if(key==='step')pan+=.065*(this.foot=-this.foot)
    if(key==='swim'&&distance<1.81)pan+=(.101+.108*a)*(this.stroke=-this.stroke)
    const side=stereo(target,pan)
    let channel:AudioNode=side
    if(distance>3||blocked){
      const air=s.c.createBiquadFilter()
      air.type='lowpass';air.Q.value=-1.5
      air.frequency.value=blocked?1290:Math.max(2850,15700/(1+.054*distance))
      air.connect(side)
      channel=air
    }
    const attenuation=v*(blocked?.414:1)
    let out=bus(channel,attenuation)
    if(stage){
      this.gear.exchange.stage(name,at,out,t,.42+.58*a)
      return
    }
    const material=separator>=0?name.slice(separator+1):name==='water'?name:
      key==='step'||key==='npcStep'?name.slice(name.indexOf(':')+1):surface
    const force=value??(key==='step'?3.6:1)
    if(key==='lampSwitch'){
      if(!this.recordings?.detail('detent',out,t,.146,a>.5?1.18:.91))
        s.puff(out,t,1770,.063,.088,1.45,.002,556)
      return
    }
    if(key.startsWith('room:')&&homeTakes[key]){
      const [id,volume,rate]=homeTakes[key]
      this.recordings?.detail(id,out,t,volume*a,rate)
      return
    }
    if(key==='door'&&material==='handle'){
      // Reaching for the handle and the actual panel motion are separate.
      if(!this.recordings?.detail('detent',out,t,.156,.97))s.puff(out,t,1840,.057,.083,1.2,.003,620)
      return
    }
    if(key==='step'||key==='land'||key==='solePivot'){
      const tone=shoeTone[material as Substance]
      if(tone&&this.recordings){
        const eq=s.c.createBiquadFilter()
        eq.type='peaking'
        eq.frequency.value=tone[0];eq.gain.value=tone[1];eq.Q.value=tone[2]
        eq.connect(out)
        out=bus(eq,.95)
      }
      if(distance<1.52&&key!=='solePivot')this.wetSole(out,t,material,force)
    }
    if(key==='jump'&&distance<1.42&&material!=='vehicle'&&material!=='water'&&this.recordings){
      this.recordings.event('step',material,bus(out,.38+.114*a),t,1.8)
    }
    if(this.recordings&&(key==='swim'||key==='splash')){
      if(this.under&&key==='swim'&&distance<1.81){
        this.recordings.detail('bubble',out,t,.09+.066*a,.74)
        return
      }
      if(key==='splash'||rand()<.38){
        this.recordings.detail('drop',out,t+.139+rand()*.091,.06+.048*a,.86+rand()*.37)
        if(key==='splash'&&a>.54)this.recordings.detail('bubble',out,t+.285,.104*a,.75)
      }
    }
    if(key.startsWith('dial')){
      this.gear.dial(key,out,t,a)
      return
    }
    if(gear){
      this.gear.trigger(key,zone,out,t,a,material,distance,pan,attenuation)
      return
    }
    if(key==='leisure:bell'){
      this.bell(out,t,293.665,2.75,.66+.55*a)
      this.bell(out,t+.03,146.832,3.41,.28+.24*a)
      return
    }
    if(key==='leisure:wind'){
      // The garden plays a second, tuned play:* note on the same frame.
      // Follow the saved five-note melody with the same pitch on replay.
      const hz=[392,440,493.883,587.33,659.255][clamp(Math.round((a-.24)/.05),0,4)]
      this.recordings?.detail('detent',out,t,.047,.794)
      this.bell(out,t+.013,hz*2,1.03,.42)
      return
    }
    if(key.startsWith('play:')){
      const cue=key.slice(5)
      const bamboo:Record<string,number>={do:392,re:440,mi:493.883,sol:587.33,la:659.255}
      if(bamboo[cue]){
        const hz=bamboo[cue]
        s.puff(out,t,1550,.105,.051,1.45,.014,2160)
        s.tone(out,t,hz*.991,hz,.53,.155,.029,s.reed)
        s.tone(out,t+.056,hz,hz*1.002,.7,.042,.044,s.soft)
      }else if(cue==='flip'){
        if(this.recordings?.detail('paper',out,t,.122,1.48))return
        s.puff(out,t,1650,.092,.11,.76,.006,3960)
        s.puff(out,t+.074,735,.038,.11,.72)
      }else if(cue==='tick'){
        s.tone(out,t,784,585,.062,.09,.003,s.soft)
      }else if(cue==='miss'){
        s.tone(out,t,370,232,.134,.084,.007,s.soft)
        s.puff(out,t,424,.084,.072,.4)
      }else if(cue==='chime'){
        for(const [i,hz] of [587.33,784,987.77,1174.66].entries())this.bell(out,t+i*.079,hz,.62,.46)
      }else if(cue==='start'){
        for(const hz of [587.33,1174.66])s.tone(out,t,hz,hz,.38,.093,.012,s.soft)
      }else if(cue==='count'){
        s.tone(out,t,392,392,.137,.141,.007,s.soft)
      }else{
        this.bell(out,t,784,.245,.64)
        s.tone(out,t+.056,986.4,987.8,.17,.064,.003,s.soft)
      }
      return
    }
    const sampled=this.recordings?.event(key,material,out,t,force,passing)
    if(sampled&&at&&(key==='fender'||key==='bump'||key==='scrape'||key==='suspension'))this.vehicles.contact(at)
    if(scuffle.has(key)||contacts.has(key)||prop||objects.has(key)){
      // Never route a physical contact through a synthetic hit or a
      // different source family, including on the first audio gesture.
      const r=this.recordings
      if(!sampled&&r)r.defer(key,material,out,t,force,passing)
      if(r||scuffle.has(key))return
    }
    if(sampled){
      const accent=key==='nitroStart'?.48:0
      if(!accent)return
      out=bus(out,accent)
    }
    switch(key){
      case 'nitroStart':
        s.puff(out,t,3280*p,.172,.218,.88,.006,1480)
        s.puff(out,t+.012,490,.419,.409,.82,.092,1870)
        s.tone(out,t,78*p,151,.335,.136,.021,s.motor,.71)
        s.tone(out,t+.036,231*p,627,.387,.046,.066,s.soft,.85)
        break
      case 'nitroEnd':
        s.puff(out,t,2390*p,.421,.246,1.13,.031,529)
        s.puff(out,t+.053,670,.308,.216,.82,.078,284)
        s.tone(out,t,559*p,203,.341,.035,.012,s.soft,.72)
        s.tone(out,t+.042,162*p,78,.281,.104,.029,s.motor,.62)
        break
      case 'doorLatch':
        s.puff(out,t,2370*p,.072,.189,1,.002,1050)
        s.tone(out,t,507*p,368,.068,.061,.002,s.soft)
        s.puff(out,t+.043,891*p,.146,.291,.89,.002,424)
        s.tone(out,t+.047,241*p,162,.123,.12,.003,s.soft,.49)
        s.puff(out,t+.073,586*p,.283,.12,1.32,.061,1230)
        break
      case 'takeCar':
        s.puff(out,t,1250*p,.364,.248,.96,.074,382)
        s.puff(out,t+.144,649*p,.212,.251,1.01,.031,1270)
        s.tone(out,t+.201,198*p,99,.153,.083,.014,s.soft,.56)
        s.puff(out,t+.248,1300*p,.196,.149,.91,.011,773)
        break
      case 'step':this.sole(out,t,name==='water'?name:name.slice(5),value??3.6);break
      case 'jump':
        s.puff(out,t,541,.16,.42*p,.78,.01,1690)
        s.puff(out,t+.035,1270,.24,.134,.71,.045,2400)
        s.tone(out,t,182,90,.122,.084)
        break
      case 'land':
        s.tone(out,t,128*p,55,.29,.105+.116*a,.007,s.soft,.48)
        s.puff(out,t,460,.192,.32+.35*a,.95,.004,270)
        s.puff(out,t+.034,1520,.175,.11+.16*a,.78,.012,765)
        break
      case 'splash':
        this.slosh(out,t,.68+.59*a)
        s.tone(out,t,201*p,69,.234,.12+.079*a,.014)
        s.puff(out,t+.093,271,.87,.38+.18*a,.66,.074,527)
        break
      case 'swim':this.slosh(out,t,.53+.33*a);break
      case 'climb':
        s.puff(out,t,1482*p,.228,.25,.92,.013,637)
        s.tone(out,t+.03,213*p,112,.138,.091)
        s.puff(out,t+.098,784,.31,.23,1.14,.056,1386)
        break
      case 'door':
        s.tone(out,t,272*p,184,.114,.12)
        s.puff(out,t+.022,613,.71,.36,1.39,.129,311)
        s.puff(out,t+.064,1640,.47,.099,1.62,.145,1180)
        s.tone(out,t+.424,157,92,.187,.151,.006,s.soft)
        s.puff(out,t+.425,920,.132,.256,1)
        break
      case 'bell':this.bell(out,t,329.63,5.48,1.23);break
      case 'lift':
        s.puff(out,t,237,.81,.22,.78,.104,123)
        this.bell(out,t+.16,659.25,1.09,.68)
        this.bell(out,t+.417,493.88,1.78,.81)
        break
      case 'sit':
        s.puff(out,t,1310,.37,.225,.81,.053,524)
        s.tone(out,t+.062,155*p,97,.22,.076,.025)
        break
      case 'spring':
        s.tone(out,t,169*p,642,.41,.12,.006,s.soft,.52)
        s.tone(out,t+.034,338*p,1024,.39,.039,.018)
        s.puff(out,t,536,.23,.25)
        break
      case 'slide':
        s.puff(out,t,2160,1.15,.31,1.35,.28,486)
        s.tone(out,t,538,177,.89,.049,.14)
        break
      case 'swing':
        s.puff(out,t,768,.59,.24*a,.93,.128,1632)
        s.tone(out,t+.11,728*p,970*p,.245,.034*a,.036,s.soft)
        s.tone(out,t+.148,1677*p,1770*p,.169,.016*a,.029)
        break
      case 'horn':case 'boatHorn':{
        const boat=key==='boatHorn',base=boat?247:a>.75?389:440
        const length=boat?.56:a>.75?.315:.21
        for(const f of [base,base*1.255]){
          const o=s.tone(out,t,f*.94,f,length,.08+.069*a,.017,s.reed,.105)
          o.frequency.setValueAtTime(f,t+length*.36)
          o.frequency.exponentialRampToValueAtTime(f*.966,t+length)
        }
        break
      }
      case 'cycleBell':
        this.bell(out,t,1190,1.16,.92)
        this.bell(out,t+.152,1202,1.29,.83)
        break
      case 'cycleIn':case 'cycleOut':
        for(let i=0;i<4;i++)s.puff(out,t+i*.027,2550*pitch(),.053,.15,1.29)
        s.tone(out,t+.044,530,506,.252,.05)
        break
      case 'boatIn':case 'boatOut':this.slosh(out,t,.735);break
      case 'carIn':case 'carOut':case 'enter':case 'exit':
        s.puff(out,t,1450,.12,.256,1.1)
        s.tone(out,t,381,282,.09,.078)
        s.puff(out,t+.137,416,.205,.46)
        s.tone(out,t+.14,128*p,53,.26,.184,.005,s.soft,.52)
        s.puff(out,t+.162,1704,.088,.173)
        break
      case 'engine':
        s.tone(out,t,44,137,.64,.106,.115,s.motor,.5)
        s.puff(out,t,250,.48,.39)
        break
      case 'brake':case 'skid':
        s.puff(out,t,965*p,.22+.19*a,.128+.234*a,1.4,.035,1606)
        s.tone(out,t,585*p,882*p,.192+.14*a,.023+.047*a,.045,s.soft)
        break
      case 'bump':case 'joint':
        for(const delay of key==='joint'?[0,.043]:[0]){
          const k=key==='joint'?.29+.17*a:.49+.76*a
          s.tone(out,t+delay,113*p,48,.205,.168*k,.006,s.soft)
          s.puff(out,t+delay,566*p,.211,.51*k,1,.006,211)
          s.tone(out,t+delay+.011,338*p,311,.124,.051*k)
        }
        break
      case 'box':case 'basket':case 'ball':case 'cone':{
        const k=clamp(.3+(value??3)/10,.33,1.25)
        const f=({box:156,basket:263,cone:218,ball:248}[key])*p
        s.tone(out,t,f,f*(key==='ball'?.46:.71),.217,.153*k,.004,s.soft,.45)
        s.puff(out,t,f*5.5,.176,.257*k)
        if(key==='basket'||key==='box')s.puff(out,t+.032,f*7.8,.097,.234*k)
        if(key==='ball')s.tone(out,t+.007,448*p,293*p,.109,.059*k)
        break
      }
      case 'shutter':
        for(const d of [0,.073]){
          s.puff(out,t+d,3382,.081,.261,1.05,.001,1226)
          s.tone(out,t+d,641,288,.077,.072,.001)
        }
        break
      case 'ui':
        s.tone(out,t,659.26,659.26,.18,.072,.006,s.soft)
        s.tone(out,t+.056,987.77,987.77,.245,.033)
        break
    }
  }
}
