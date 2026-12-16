import type {Vector3} from 'three'
import type {City} from './city'
import type {Body} from './space'
import {bus,ease,stereo,type Synth} from './audio-synth'
import {ExchangeSound} from './audio-exchange'
export {cueLoadProgress,playerLoadCue} from './audio-exchange'
import {abs,clamp,hypot,max,min,sat,smooth} from './math'
import {gearCycle,gearLoadTime} from './gear-profile'
import type {GearTake,Recordings} from './recordings'

// Only the legacy event names cross the game boundary. All five sound sets
// are edited game assets, built from fireworks, mechanical foley and impacts.
type SetId=1|2|3|4|5
type Palette={
  attack:GearTake
  level:number
  room:number
  color:number
  tab:number
}
const palettes:Record<SetId,Palette>={
  1:{attack:'snap',level:.515,room:.096,color:1.078,tab:1.19},
  2:{attack:'body',level:.552,room:.116,color:.981,tab:.937},
  3:{attack:'fast',level:.465,room:.063,color:1.117,tab:1.337},
  4:{attack:'deep',level:.647,room:.194,color:.865,tab:.817},
  5:{attack:'sweep',level:.571,room:.126,color:.918,tab:.708},
}
const rand=Math.random
export const equipmentCue=(key:string)=>key.startsWith('relic')||key.startsWith('gear')
export const primaryCue=(key:string)=>/^relic[1-5]$/.test(key)
export function gearCooldown(key:string){
  if(primaryCue(key))return min(.041,gearCycle[Number(key[5])]*.286)
  if(key.startsWith('relicTouch'))return .028
  if(key==='gearBlast')return .073
  if(key==='gearEmpty')return .155
  return key.startsWith('gearLoad')?.29:.087
}

// A contact can carry its material directly. Otherwise listen for the closest
// physical surface around the supplied world-space point, including moving cars.
export function contactSurface(city:City,at:Vector3,water:number){
  const {x,y,z}=at
  let result=y<=water+.095?'water':'stone',best=.235
  const probe=(body:Body)=>{
    if(!body.active||!body.solid||y<body.bottom-best||y>body.top+best)return
    const u=x-body.x,v=z-body.z
    if(abs(u)>body.ex+best||abs(v)>body.ez+best)return
    if(body.poly&&!body.contains(x,z))return
    const lateral=body.radius?max(0,hypot(u,v)-body.radius):
      max(0,abs(u*body.c-v*body.s)-body.hw,abs(v*body.c+u*body.s)-body.hd)
    const gap=max(lateral,body.bottom-y,y-body.height(x,z))
    if(gap>=best)return
    best=gap
    result=body.feature==='vehicle'?'metal':body.feature==='tree'?'wood':body.surface
  }
  for(const body of city.space.dynamic)probe(body)
  for(const body of city.space.near(x,z))probe(body)
  return result
}

type Transition={gain:GainNode;until:number}
export class GearCues {
  private previous=new Map<string,number>()
  private transitions=new Map<string,Transition>()
  readonly exchange:ExchangeSound
  constructor(private s:Synth,private bank?:Recordings){
    this.exchange=new ExchangeSound(bank)
  }
  stopAllLoads(){
    const now=this.s.c.currentTime
    this.exchange.stopAll(now)
    for(const zone of this.transitions.keys())this.endTransition(zone,now)
  }
  dial(key:string,out:AudioNode,t:number,value:number){
    const b=this.bank
    if(!b)return
    if(key==='dialSelect'){
      // Dry detents stay tactile at fast scroll speeds. No tuned chime.
      b.gear('tab',stereo(out,(value-.5)*.46),t,.167,.967+.213*value)
      b.detail('detent',out,t+.008,.086,.993+.22*value)
    }else{
      const open=key==='dialOpen'
      b.gear('clack',out,t,open?.183:.167,open?1.26:.922)
      b.gear('tab',out,t+(open?.051:.043),.122,open?1.087:.876,false)
    }
  }
  private endTransition(zone:string,t:number){
    const prev=this.transitions.get(zone)
    if(!prev)return
    if(prev.until>t)ease(prev.gain.gain,0,t,.008)
    this.transitions.delete(zone)
  }
  private change(zone:string,key:string,id:SetId,out:AudioNode,t:number,strength:number){
    const b=this.bank!,profile=palettes[id],ratio=profile.tab
    this.endTransition(zone,t)
    if(key.startsWith('gearSwap')){
      b.gear('clack',out,t,.229*strength,ratio)
      b.gear('tab',out,t+.086/ratio,.147*strength,ratio*.95,false)
      if(id===4||id===5)b.gear('travel',out,t+.044,.107*strength,ratio*1.24,false)
      return
    }
    const duration=gearLoadTime[id],track=bus(out,strength)
    this.transitions.set(zone,{gain:track,until:t+duration+.16})
    this.exchange.sequence(id,track,t)
  }
  private touch(material:string,out:AudioNode,t:number,level:number,rate:number){
    const b=this.bank!
    switch(material){
      case 'air':return
      case 'car':case 'vehicle':case 'alloy':case 'metal':
        b.gear('alloy',out,t,.268*level,rate)
        break
      case 'crate':case 'fibre':case 'wood':case 'tree':
        b.gear('fibre',out,t,.289*level,rate)
        break
      case 'china':case 'pot':case 'ceramic':case 'tile':
        b.detail('pot',out,t,.163*level,rate*.967)
        b.gear('silica',out,t+.011,.144*level,rate*.802)
        break
      case 'glass':
        b.gear('silica',out,t,.227*level,rate)
        break
      case 'water':
        b.event('swim','water',out,t,level)
        b.detail('drop',out,t+.08,.103*level,rate)
        break
      case 'grass':case 'sand':case 'earth':
        b.gear('chip',out,t,.117*level,rate*.733)
        b.gear('pad',out,t+.004,.139*level,rate*.855,false)
        break
      case 'person':case 'body':case 'soft':case 'carpet':case 'cloth':
        b.gear('pad',out,t,.252*level,rate)
        break
      default:
        b.gear('chip',out,t,.253*level,rate)
    }
  }
  trigger(key:string,zone:string,out:AudioNode,t:number,value:number,material:string,distance:number,pan:number,attenuation:number){
    const b=this.bank
    if(!b)return
    const strength=.42+.58*sat(value)
    if(key==='gearEmpty'){
      b.gear('empty',out,t,.235*strength)
      return
    }
    if(key==='gearBlast'){
      const water=material==='water',far=smooth(4,38,distance)
      b.gear('blast',out,t,(water?.56:.78)*strength,.91-.11*far)
      const tail=stereo(this.s.fx,pan*.36)
      b.gear('return',tail,t+.123+.079*far,.29*strength*attenuation,.72,false)
      if(water)this.touch(material,out,t+.104,.93*strength,1)
      else{
        this.touch(material,out,t+.057,.85*strength,.86)
        b.gear('chip',out,t+.27+rand()*.089,.145*strength,.81,false)
      }
      return
    }
    const id=clamp(Number(key.at(-1))||1,1,5) as SetId
    const profile=palettes[id]
    if(key.startsWith('gearSwap')||key.startsWith('gearLoad')){
      this.change(zone,key,id,out,t,strength)
      return
    }
    if(key.startsWith('relicTouch')){
      this.touch(material,out,t+.018,strength,profile.color)
      return
    }
    if(!primaryCue(key))return
    const stamp=key+zone,interval=t-(this.previous.get(stamp)??-10)
    this.previous.set(stamp,t)
    const busy=1-sat((interval-gearCycle[id])/.186)
    const room=sat((this.s.room.gain.value-.085)/.48)
    const far=sat(distance/34)
    const attack=profile.level*strength*(1-.108*busy)
    b.gear(profile.attack,out,t,attack)
    // Route the stereo room take separately. If it shared the direct panner
    // the dry mono event would be upmixed, then summed twice at the edges.
    if(busy<.52||id>3||rand()<.24){
      const gain=profile.room*strength*(1-.47*busy)*(1+.6*far-.45*room)
      b.gear('return',stereo(this.s.fx,pan*.36),t+.042+.037*far-.015*room,gain*attenuation,profile.color,false)
    }
    if(id<=3&&distance<9&&(busy<.51||rand()<.32)){
      b.gear('tab',out,t+.036+rand()*.02,.071*strength*(1-.47*busy),profile.tab,false)
    }
  }
}
