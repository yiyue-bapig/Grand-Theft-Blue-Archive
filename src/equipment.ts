import type * as T from 'three'
import type {City} from './city'
import type {Kisaki} from './kisaki'
import type {Walker} from './walker'
import type {Input} from './inputs'
import type {Combatant,FrameInput,GameCue} from './contracts'
import type {Combat} from './combat'
import type {Lens} from './lens'
import type {PropWorld} from './prop-world'
import type {StreetLife} from './streetlife'
import type {Body} from './space'
import type {VehicleDamage} from './vehicle-damage'
import {Relics} from './relic'
import {WorldPulses,effectDelay} from './world-pulses'
import {ArcadeState} from './arcade-state'
import {cabinClear,pickSeated} from './seated-contact'
import {gearCapacity,gearPower,gearIncoming,wideImpact} from './gear-profile'
import {cueLoadProgress} from './audio-gear'
import {WATER} from './render'
import './prism.css'
import {GearDial} from './gear-dial'
import {gearNames} from './gear-symbols'
import {vec,clamp,damp,max,min,sin,cos} from './math'

type Surface='air'|'wood'|'metal'|'glass'|'cloth'|'water'|'pot'|'grass'|'stone'
const extent=[0,32,49,24,87,56]
const focus=[1,1.35,1.54,1.27,4,1.25]
function sight(){
  const node=document.createElement('div')
  node.id='prism';node.hidden=true;node.setAttribute('aria-hidden','true')
  node.innerHTML=`<div class="glass">
    <svg viewBox="-200 -200 400 400" stroke-width=".75" fill="none" stroke="currentColor">
      <circle r="196" stroke-width="2" opacity=".75"/>
      <circle r="190" stroke-width=".7" opacity=".48"/>
      <path d="M-198 0H-7 M198 0H7 M0 -198V-7 M0 198V7"/>
      <path d="M-199 0H-93 M199 0H93 M0 199V105" stroke-width="3.5"/>
      <path d="M-178 -52A185 185 0 0 1 -49 -178" stroke="#fafdfc" opacity=".22"/>
      <circle r="1.35" fill="#fcbb43"/>
    </svg><div class="scope-info"><i>${gearNames[4]}</i><em></em></div></div>
    <svg viewBox="0 0 52 52" class="reticle">
      <g class="iris">
        <path class="bracket" d="M12 17V12H18 M34 12H40V17 M12 35V40H18 M34 40H40V35"/>
        <path class="cross" d="M26 10V17 M26 35V42 M10 26H17 M35 26H42"/>
      </g>
      <circle cx="26" cy="26" r="2.1"/>
      <g class="refill">
        <path d="M26 6a20 20 0 1 1 0 40a20 20 0 1 1 0-40" stroke="#182531" stroke-opacity=".64" stroke-width="3"/>
        <path d="M26 6a20 20 0 1 1 0 40a20 20 0 1 1 0-40" pathLength="100" stroke="#ffdf57" stroke-width="2.1" stroke-linecap="round" stroke-dasharray="100 100"/>
      </g>
      <path class="ring-hit" d="M12 12 19 19 M40 40 33 33 M12 40 19 33 M40 12 33 19"/>
    </svg><output class="impact-readout" hidden></output>`
  document.body.append(node)
  return node
}
type Pick={to:T.Vector3;person:Combatant|null;hit:boolean;surface:Surface;body:Body|null}
type Impact={at:number;from:T.Vector3;to:T.Vector3;style:number;own:boolean;player:boolean;person:Combatant|null;surface:Surface;body:Body|null;onPeer?:()=>void}
export class Equipment {
  readonly dial:GearDial
  readonly relics:Relics
  readonly fx:WorldPulses
  private readonly prism=sight()
  private readonly zoomText=this.prism.querySelector('em')!
  private readonly readout=this.prism.querySelector('output')!
  private readonly contact:{body:Body|null}={body:null}
  private readoutTime=0
  private readonly cycle=new ArcadeState()
  private readonly pending:Impact[]=[]
  private readonly spot=vec()
  private readonly normal=vec()
  private readonly from=vec()
  private readonly to=vec()
  private readonly ray=vec()
  private readonly tmp=vec()
  private readonly anchor=vec()
  private emptyBlink=0
  private highlight=0
  private face=0
  private swap=0
  private spin=1
  private readonly ghost=vec()
  private readonly originFX=vec()
  private readonly checkFX=vec()
  private displayStyle=-1
  private lastZoom=-1
  private ready=false
  private time=0
  zoom=4
  get style(){return this.cycle.style}
  get ammo(){return this.cycle.ammo}
  get reload(){return this.cycle.reload}
  get charging(){return this.cycle.charging}
  get pulse(){return this.actor.gearPose.pulse}
  get aim(){return this.actor.gearPose.aim}
  get hit(){return this.highlight}
  get shown(){return this.ready&&this.style>0&&this.actor.gearPose.weight>.16}
  constructor(private city:City,private actor:Kisaki,private life:StreetLife,private input:Input,
    private lens:Lens,private props:PropWorld,private combat:Combat,private vehicle:VehicleDamage,private cue:GameCue,help:()=>void){
    this.dial=new GearDial(input,cue,i=>this.select(i),help,i=>this.style===i&&this.charging?
      '换弹 '+Math.floor(this.reload*100)+'%':this.cycle.count(i)+' / '+gearCapacity[i])
    this.input.canHandleGear=()=>this.ready&&this.style>0&&!this.dial.waiting
    this.input.onTapR=()=>{
      if(this.shown&&!this.dial.waiting)this.cycle.manual()
    }
    this.fx=new WorldPulses(city)
    this.relics=new Relics(city,actor)
    this.life.onRelic=(a,b,s,player,onPeer)=>{
      if(this.life.mode==='peace'||!Number.isInteger(s)||s<1||s>5)return
      const visible=this.truncate(a,b,this.ghost)
      const body=visible?null:this.contact.body
      const surface=body?.feature==='vehicle'?'metal':visible?'cloth':this.contactSurface(this.ghost,this.normal.subVectors(b,a).normalize())
      this.fx.show(a,this.ghost,this.time,s,true,false,surface)
      this.cue('relic'+s,a,.57)
      this.schedule(a,this.ghost,s,false,visible&&player,null,surface,body,visible?onPeer:undefined)
      return true
    }
  }
  select(style:number){
    const old=this.style,loading=this.charging
    if(!this.cycle.select(style,this.input.down('Mouse0')))return
    if(loading)this.cue('gearLoadStop')
    const pose=this.actor.gearPose
    if(!old)pose.style=0
    this.swap=1;this.face=.44
    this.readoutTime=this.highlight=this.emptyBlink=pose.pulse=pose.reload=pose.aim=0
    this.lens.zoomFactor=1
    this.combat.enabled=!style
    if(this.ready)this.cue('gearSwap'+(style||old),this.actor.root.position,style?.79:.43)
  }
  snapshot(){return {style:this.style,zoom:this.zoom,ammo:this.cycle.snapshot()}}
  restore(state?:Partial<ReturnType<Equipment['snapshot']>>&{energy?:number[]}){
    this.clear()
    this.cycle.restore(state)
    this.zoom=Number.isFinite(state?.zoom)?clamp(state!.zoom!,2,8):4
    if(typeof state?.style==='number')this.select(state.style)
    this.actor.gearPose.style=this.style
    this.swap=0
  }
  clear(){
    if(this.charging)this.cue('gearLoadStop')
    this.dial.finish(true)
    this.ready=false;this.prism.hidden=true
    this.fx.clear()
    this.pending.length=0
    this.lens.clearKick()
    this.readoutTime=this.highlight=this.face=this.swap=this.emptyBlink=0
    this.cycle.cancel()
    this.lens.zoomFactor=1
    Object.assign(this.actor.gearPose,{style:this.style,weight:0,pulse:0,aim:0,swap:0,reload:0})
  }
  aimCamera(now:number,live:boolean){
    const h=this.input
    if(live)this.dial.tick(now)
    const focusing=live&&this.ready&&!!this.style&&!this.charging&&this.swap<.32&&!this.dial.active&&h.down('KeyI')&&!this.combat.busy
    if(focusing&&this.style===4&&h.scroll){
      this.zoom=clamp(this.zoom-h.scroll*.72,2,8)
      h.scroll=0
    }
    this.lens.zoomFactor=focusing?(this.style===4?this.zoom:focus[this.style]):1
  }
  before(t:number,w:Walker,h:FrameInput,restricted:boolean){
    this.time=t;this.combat.enabled=this.style===0
    w.lookPitch=this.lens.pitch
    w.firstPerson=this.lens.firstPerson
    const active=!restricted&&!!this.style&&(h.down('Mouse0')||h.tap('Mouse0')||this.face>0||h.down('KeyI'))
    w.faceCamera=this.lens.firstPerson||this.lens.zoomFactor>1||active
  }
  step(dt:number,t:number,w:Walker,h:FrameInput,restricted:boolean){
    this.time=t
    const pose=this.actor.gearPose,s=this.style
    pose.shoulder=this.lens.shoulderSide
    this.face=max(0,this.face-dt)
    this.swap=max(0,this.swap-dt*3.58)
    this.highlight=max(0,this.highlight-dt*4.25)
    this.readoutTime=max(0,this.readoutTime-dt)
    this.emptyBlink=max(0,this.emptyBlink-dt*4)
    for(let i=this.pending.length-1;i>=0;i--){
      const e=this.pending[i]
      if(t>=e.at){
        this.pending.splice(i,1)
        this.resolve(e)
      }
    }
    const aerial=w.motion.state==='jump'||w.motion.state==='fall'
    this.ready=!restricted&&!this.combat.busy&&(w.canBoard||aerial)&&!w.swimming&&!(w.motion.wave&&w.motion.wave>.1)
    pose.pulse=max(0,pose.pulse-dt*([0,6.25,7.8,9.15,4.1,3.78][s]??8))
    const show=!!s&&this.ready
    const previous=this.reload
    const intent=this.cycle.step(dt,this.ready,this.swap<.24&&!this.dial.active,
      h.tap('Mouse0')&&!this.dial.active,h.down('Mouse0')&&!this.dial.active)
    if(previous||this.charging)cueLoadProgress(this.cue,s,previous,intent==='full'?1:this.reload)
    pose.reload=this.reload
    const focused=show&&!this.charging&&this.swap<.32&&!this.dial.active&&h.down('KeyI')
    pose.aim=damp(pose.aim,focused?1:0,focused?16:23,dt)
    pose.weight=damp(pose.weight,show?1:0,show?18:32,dt)
    if(!show&&(restricted||this.combat.busy)){pose.weight=0;pose.aim=0;pose.pulse=0}
    pose.swap=Math.sin(Math.PI*this.swap)
    if(this.swap<.56)pose.style=s
    if(intent==='load'){
      this.lens.zoomFactor=1
    }else if(intent==='empty'){
      this.emptyBlink=1
      this.cue('gearEmpty',w.pos,.5)
    }else if(intent==='play'){
      this.face=.64
      pose.pulse=1
      this.play(w,t,s)
    }
  }
  // Project one interaction onto the centre of the actual, collision-adjusted
  // camera. Nearby cover must also be clear from the figure's own position.
  private locate(w:Walker,s:number):Pick{
    const cam=this.city.studio.camera,origin=cam.position,dir=cam.getWorldDirection(this.ray)
    const reach=extent[s]+origin.distanceTo(w.pos)
    const space=this.city.space
    let closest=this.props.pick(origin,dir,reach)
    let surface:Surface=this.props.pickedSurface as Surface
    if(dir.y<-.001&&origin.y>WATER){
      const surfaceDistance=(WATER-origin.y)/dir.y
      if(surfaceDistance<closest){closest=surfaceDistance;surface='water'}
    }
    let person:Combatant|null=null
    if(this.life.mode!=='peace'){
      for(const e of this.life.targets){
        if(e.hp<=0||e.down||e.live===false)continue
        const sitting=!!e.cabin||(e.seatedWeight??0)>0
        // Test seated actors relative to the player's eye plane. Their
        // floor position can be behind it during a close upward look.
        if(this.tmp.subVectors(e.pos,sitting?this.anchor:w.pos).dot(dir)+(sitting?.1:0)<-.18)continue
        const proj=this.tmp.copy(e.pos).sub(origin).dot(dir)
        if(proj<(sitting?-1.6:-.9)||proj>closest+1.6)continue
        if(sitting){
          const d=pickSeated(e,origin,dir,closest)
          if(d<closest){
            closest=d;person=e;surface='cloth'
          }
          continue
        }
        this.tmp.copy(origin).addScaledVector(dir,proj)
        const lift=clamp(this.tmp.y-e.pos.y,.22,1.42)
        const along=proj+lift*dir.y
        if(along<=.04||along>=closest)continue
        this.tmp.copy(origin).addScaledVector(dir,along).sub(e.pos)
        this.tmp.y-=lift
        const r=.31+min(.18,along*.008)
        const ds=this.tmp.lengthSq()
        if(ds<r*r){
          closest=max(.09,along-Math.sqrt(r*r-ds)*.56)
          person=e;surface='cloth'
        }
      }
    }
    if(person?.cabin&&s!==5){
      this.to.copy(origin).addScaledVector(dir,closest)
      if(cabinClear(space,origin,this.to,person)&&cabinClear(space,this.anchor,this.to,person))
        return {to:this.to,person,hit:true,surface:'cloth',body:null}
      // If only the camera could see the figure, let the regular world
      // query choose the nearer obstruction or the vehicle shell.
      person=null;surface='metal'
    }
    const wall=space.cameraDistance(origin,dir,closest,undefined,this.contact)
    let body:Body|null=null
    if(wall+.015<closest){closest=wall;person=null;surface='stone';body=this.contact.body}
    this.to.copy(origin).addScaledVector(dir,closest)
    const clear=this.truncate(this.anchor,this.to,this.to)
    if(!clear)body=this.contact.body
    if(s===5&&person?.cabin&&clear){body=person.cabin;person=null}
    if(body?.feature==='vehicle')surface='metal'
    else if(!clear||surface==='stone')surface=this.contactSurface(this.to,dir)
    return {to:this.to,person:clear?person:null,hit:closest<reach-.01||!clear,surface,body}
  }
  private contactSurface(end:T.Vector3,direction:T.Vector3):Surface{
    const p=this.spot.copy(end).addScaledVector(direction,.15)
    const b=this.city.space.obstacle(p.x,p.y-.16,p.z,.16,.33)
    if(!b)return end.y<=WATER+.035?'water':'stone'
    if(b.feature==='vehicle'||b.surface==='metal')return 'metal'
    if(b.feature==='tree'||b.surface==='wood')return 'wood'
    if(b.surface==='sand'||b.surface==='grass')return 'grass'
    if(b.surface==='carpet')return 'cloth'
    return 'stone'
  }
  private truncate(origin:T.Vector3,end:T.Vector3,out:T.Vector3){
    const len=origin.distanceTo(end)
    this.contact.body=null
    if(len<.01){out.copy(end);return true}
    const dir=this.tmp.subVectors(end,origin).multiplyScalar(1/len)
    const reach=this.city.space.cameraDistance(origin,dir,len,undefined,this.contact)
    out.copy(origin).addScaledVector(dir,reach)
    return reach+.17>=len
  }
  private play(w:Walker,t:number,s:number){
    this.anchor.copy(w.pos)
    this.anchor.y+=w.motion.crouch?.92:1.16
    const {to,person,hit,surface,body}=this.locate(w,s)
    this.lens.kick(s)
    if(!this.relics.playerTip(this.from)||this.from.distanceToSquared(this.anchor)>2.25){
      this.from.copy(this.anchor)
      this.from.x+=sin(w.yaw)*.51;this.from.z+=cos(w.yaw)*.51
    }
    if(this.aim>.54&&s===4){
      this.from.copy(this.city.studio.camera.position).addScaledVector(this.ray,.67)
      this.from.y-=.17
    }
    this.fx.show(this.from,to,t,s,hit,true,surface,body?.feature==='vehicle')
    this.cue('relic'+s,this.from,.92)
    if(hit)this.schedule(this.from,to,s,true,false,person,surface,body,undefined,w.pos)
  }
  private schedule(a:T.Vector3,b:T.Vector3,s:number,own:boolean,player:boolean,person:Combatant|null,
      surface:Surface,body:Body|null,onPeer?:()=>void,origin=a){
    const lag=effectDelay(a,b,s)
    // Keep presentation, sound, and object reactions on the same fixed clock,
    // including while the selector slows the world or a photo pauses it.
    const impact:Impact={at:this.time+lag,from:origin.clone(),to:b.clone(),style:s,own,player,person,surface,body,onPeer}
    if(lag>0)this.pending.push(impact)
    else this.resolve(impact)
  }
  private feedback(text:string,warning=false){
    this.highlight=1
    this.readoutTime=.76
    this.readout.textContent=text
    this.readout.classList.toggle('warning',warning)
  }
  // Unlike a chase-camera query, this path must test *other* vehicles
  // even when the initiating vehicle is ignored. Only the original burst
  // source and the receiving seat can overlap the ends of the segment.
  private exposed(a:T.Vector3,b:T.Vector3,distance:number,source?:Body,seat?:Body){
    const steps=Math.ceil(distance/.105)
    for(let i=1;i<steps;i++){
      const p=this.checkFX.lerpVectors(a,b,i/steps)
      const block=this.city.space.obstacle(p.x,p.y-.025,p.z,.027,.05,source)
      if(block&&block!==seat)return false
    }
    return true
  }
  private resolve(e:Impact){
    const {style:s,from,to,person,own,player,surface,onPeer}=e
    const peaceful=this.life.mode==='peace'
    if(!own&&peaceful)return
    const blast=own&&s===5&&!peaceful?{counted:false}:undefined
    // The cabin is vacated synchronously when the vehicle is removed.
    const occupant=blast&&e.body?.feature==='vehicle'?
      this.life.cabinTargets.find(q=>q.live&&!q.down&&q.cabin===e.body):undefined
    const vehicle=e.body?.feature==='vehicle'||s===5?this.vehicle.contact(e.body,to,s):null
    const instant=s===5&&vehicle?.wear.wrecked&&!!e.body&&(vehicle.body===e.body||'parts' in vehicle&&vehicle.parts.includes(e.body))
    // An immediate wreck already emitted its own audio, debris and scenery
    // impulse. Keep those one-shot effects on a single event.
    if(s===5){if(!instant)this.cue('gearBlast',to,own?.93:.59)}
    else this.cue('relicTouch'+s+':'+surface,to,own?.72:.48)
    if(own){
      if(instant&&occupant)this.life.onPlayerConflict?.(!!occupant.isPatrolMember,occupant,blast)
      if(vehicle){
        const wear=vehicle.wear
        const label='parts' in vehicle?'直升机':'车辆'
        this.feedback(wear.wrecked?label+'已爆炸':wear.burning?label+'起火':(label==='车辆'?'车况 ':'机体耐久 ')+max(1,Math.round(wear.integrity*100))+'%',wear.integrity<=.25)
      }
      if(!peaceful&&person&&(s!==5||person.pos.distanceToSquared(to)<12.25)){
        const before=person.hp
        if(this.life.relicHit(person,from,gearPower[s],this.spin,blast)){
          const tag=person.cabin?'司机 ':''
          this.feedback(tag+'−'+Math.round(before-person.hp))
        }
      }
      this.spin=-this.spin
      if(s===5&&!peaceful){
        const center=instant&&vehicle?this.originFX.copy(vehicle.pos):to
        if(instant)center.y+=.67
        for(const other of this.life.targets){
          if(other===person||other.hp<=0||other.down||other.live===false)continue
          if(other.pos.distanceToSquared(center)>(wideImpact.people+1.6)**2)continue
          const posed=other.pose
          if(posed)this.ghost.copy(posed.center)
          else{this.ghost.copy(other.pos);this.ghost.y+=.78}
          const d=this.ghost.distanceTo(center)
          if(d>=wideImpact.people||!this.exposed(center,this.ghost,d,instant?vehicle?.body:undefined,other.cabin))continue
          const falloff=1-d/wideImpact.people
          const loss=Math.ceil(7+53*falloff*falloff)
          if(this.life.relicHit(other,from,loss,this.spin,blast))this.highlight=1
        }
      }
    }else{
      if(player&&(s!==5||this.actor.root.position.distanceToSquared(to)<wideImpact.people**2))this.combat.pulseHit(from,gearIncoming[s])
      onPeer?.()
    }
    if(instant||surface==='air'||(s!==5&&(!own||surface==='cloth')))return
    const count=this.props.pulse(to,s===5?wideImpact.objects:.97,s===5?17:s===4?8:5)
    if(count&&own)this.highlight=max(this.highlight,.67)
    if(!peaceful&&(s===5||count))this.life.disturb(to,s===5?.87:.28)
  }
  render(t:number,first:boolean,exchange=this.actor.gearPose.reload){
    const pose=this.actor.gearPose
    this.relics.player(pose.style,pose.weight,pose.swap,pose.pulse,pose.aim,first,exchange,this.ammo>0)
    this.relics.begin();this.life.presentRelics(this.relics);this.relics.end()
    this.fx.update(t)
  }
  overlay(live:boolean){
    const el=this.prism
    el.hidden=!(live&&this.shown&&!this.dial.active)
    if(el.hidden)return
    this.readout.hidden=!this.readoutTime
    if(this.readoutTime)this.readout.style.opacity=String(min(1,this.readoutTime*5))
    if(this.displayStyle!==this.style){
      el.dataset.style=String(this.style)
      el.dataset.mirror=this.style===4?'yes':'no';this.displayStyle=this.style
    }
    if(this.lastZoom!==this.zoom){this.zoomText.textContent='× '+this.zoom.toFixed(1);this.lastZoom=this.zoom}
    el.style.setProperty('--dry',this.emptyBlink.toFixed(2))
    el.style.setProperty('--busy',this.charging?'.32':'1')
    el.classList.toggle('loading',this.charging)
    if(this.charging)el.style.setProperty('--rest',String((1-this.reload)*100))
    el.style.setProperty('--hit',this.highlight.toFixed(2))
    el.style.setProperty('--dust',this.pulse.toFixed(2))
    el.style.setProperty('--a',this.aim.toFixed(2))
  }
}
