import type {Vector3} from 'three'
import type {Campus,Module} from './campus-api'
import {actionFrame,materialCue} from './audio-action'
import {abs,clamp,damp,max,min,sat} from './math'

type Heat={level:number;seconds:number;arrest:number;escaping:boolean}
type Flight={mode:string;height:number;speed:number;grounded:boolean;landing:boolean;thrust:number;rpm?:number}
type Breakage={kind:string;pos:Vector3;power:number;chain:number}
const tags=new Set(['ready','start','win','fail','event','bonus'])
const tricks=new Set(['drift','fly','air','near','roll','stunt','flip','collect'])
const num=(x:unknown)=>typeof x==='number'&&Number.isFinite(x)?x:0

export default function(h:Campus):Module{
  const state=actionFrame(),sound=h.g.sound
  let active=false,next=0,searching=false
  const editing=()=>h.call('editor:active')===true
  const recent=new Map<string,number>()
  const emit=(kind:string,p?:Vector3,level=1,interval=.12)=>{
    if(!active||editing()||!kind||!Number.isFinite(level)||level<=0)return false
    if(p&&!Number.isFinite(p.x+p.y+p.z))return false
    const t=h.time??0
    if((recent.get(kind)??-1)>t)return false
    recent.set(kind,t+interval)
    h.cue('action:'+kind,p,sat(level))
    return true
  }
  h.on('ready',()=>{
    active=true
    if(sound)sound.action=state
  })
  h.on('action:sfx',(kind:string,p?:Vector3,weight=1)=>{
    if(!tags.has(kind))return false
    return emit(kind,p,weight,kind==='event'?1.2:kind==='ready'?.19:.41)
  })
  h.on('action:pin',(key:string,p:Vector3|null)=>{
    if(key==='heat:air')state.sky=p&&Number.isFinite(p.x+p.y+p.z)?p:null
    if(key.startsWith('heat:car')||key==='heat:boat'){
      if(p&&Number.isFinite(p.x+p.y+p.z))state.sirens.set(key,p)
      else state.sirens.delete(key)
    }
  })
  h.on('world:smash',(hit:Breakage)=>{
    if(!hit)return
    const {kind,pos,power,chain}=hit
    if(!materialCue(kind)||!Number.isFinite(power))return
    emit('break:'+kind,pos,(.38+.62*sat(num(power)))/(1+.08*min(8,max(0,num(chain)-1))),.076)
  })
  h.on('world:shock',(pos:Vector3,power:number)=>{
    if(power>.32)emit('shock',pos,power,.27)
  })
  h.on('action:score',(kind:string,points:number,_:string,p?:Vector3)=>{
    if(!tricks.has(kind)||!(points>0)||!Number.isFinite(points)||!active||editing())return
    state.rush=max(state.rush,.32+.68*sat(points/280))
    emit(kind,p,state.rush,.49)
  })
  h.on('action:bank',(points:number,chain:number)=>{
    if(points>0&&chain>1)emit('bonus',undefined,.49+.51*sat(chain/8),.63)
  })
  h.on('heat:changed',(level:number,before:number)=>{
    if(!level)searching=false
    if(level>before)emit(level===5?'lockdown':'pursuit',undefined,.5+level*.09,.54)
  })
  h.on('heat:caught',()=>{emit('fail',undefined,.86,.69)})
  h.on('heat:escaped',()=>{emit('win',undefined,.82,.69)})
  h.on('storm:changed',(mode:string,seconds:number)=>{
    if(mode==='clear'||seconds>0&&(mode==='storm'||mode==='blackout'))emit(mode,undefined,.82,3.5)
  })
  function after(dt:number,t:number){
    if(!active||t<next)return
    const span=next?clamp(t-next+.05,.001,.21):dt
    next=t+.05
    const f=h.call<Flight|undefined>('flight:state')
    const mode=f?.mode??h.call<string>('action:fly')
    const editor=editing()
    state.mode=!editor&&mode==='heli'?mode:''
    const car=!editor&&!state.mode?h.g.fleet?.active:null
    state.driving=!!car
    state.road=car?.surface??'road'
    state.wheels=!car||car.grounded!==false&&!car.tumbling
    state.stalled=!!car?.wear?.disabled
    state.speed=state.mode?abs(num(f?.speed)):abs(num(car?.speed))
    state.height=max(0,num(f?.height))
    state.thrust=sat(num(f?.thrust))
    state.rpm=sat(num(f?.rpm??1))
    state.ground=!!f?.grounded
    state.landing=!!f?.landing
    const chase=h.call<Heat|undefined>('heat:state')
    const stars=clamp(num(chase?.level??h.g.fleet?.stars),0,5)
    state.rank=editor?0:stars
    if(!stars||editor){state.sky=null;state.sirens.clear()}
    const escape=state.rank&&chase?.escaping?1:0
    if(searching!==!!escape){
      searching=!!escape
      if(state.rank)emit(searching?'search':'resume',undefined,.64,2.5)
    }
    const target=!stars||editor?0:sat(.19+.116*stars+.12*sat(num(chase?.arrest))+
      .11*sat(num(chase?.seconds)/24))*(1-.43*escape)
    state.heat=damp(state.heat,target,target>state.heat?4.7:1.32,span)
    state.escape=damp(state.escape,escape,3.4,span)
    state.pace=damp(state.pace,sat((state.speed-5)/20),2.17,span)
    state.rush*=Math.exp(-1.23*span)
    if(state.heat<.002)state.heat=0
    if(state.rush<.002)state.rush=0
  }
  return {after,
    leave(){state.mode='';state.rush=0;state.driving=state.stalled=false;state.wheels=true;next=0},
    reset(){recent.clear();Object.assign(state,actionFrame());searching=false;next=0;sound?.resetAction?.()}
  }
}
