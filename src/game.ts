import * as T from 'three'
import {outageHours} from './outage'
import {City,type CarKind} from './city'
import type {DriverView, FrameInput, GameCue} from './contracts'
import {Input,type Choice, type Panel} from './inputs'
import {Lens} from './lens'
import {Fleet} from './motors'
import {VehicleMirror} from './vehicle-mirror'
import {VehicleDamage} from './vehicle-damage'
import {VehicleDamageFX} from './vehicle-damage-fx'
import {SideRides} from './rides'
import {Soundscape} from './audio'
import {Effects} from './effects'
import {Drizzle} from './drizzle'
import {StreetLife} from './streetlife'
import {Walker} from './walker'
import {Studio,WATER} from './render'
import {Kisaki} from './kisaki'
import {Combat} from './combat'
import {Nitro} from './nitro'
import {ActionFX} from './action-fx'
import {Presentation} from './presentation'
import {Equipment} from './equipment'
import type {Destination} from './guide'
import {Climate} from './climate'
import {exposed} from './climate-surfaces'
import {PropWorld} from './prop-world'
import {Leisure,leisureSites} from './leisure'
import {Hud,clockTime} from './hud'
import {CampusMap} from './map-ui'
import {JobDirector} from './job-director'
import {LocalPlay} from './local-play'
import {CampusLife} from './location-system'
import {home,stations} from './districts'
import type {LocalGame} from './challenges'
import {loadOptions,store,readSlot,type SaveSlot} from './options'
import {AutoScale} from './auto-scale'
import {compact} from './build-mode'
import {CampusCore} from './campus-core'
import {ActionTime,worldRuns} from './action-time'
import {isModel} from './automobile-models'
import {extraRide,tunes} from './rides-motion'
import {modules} from './campus-modules'
import {registerVenues} from './venue-plans'
import {RecoverySequence} from './care'
import {tickImpound} from './care-yard'
import {PI,clamp,max,min,cos,sin,hypot,abs,vec,type Pt} from './math'
type WorldSlot=SaveSlot&{
  health?:number
  props?:ReturnType<PropWorld['snapshot']>
  wear?:ReturnType<Fleet['wearSnapshot']>
  gear?:ReturnType<Equipment['snapshot']>
  sky?:number
  route?:Destination
}
const fixed=1/60
const empty:FrameInput={tap:()=>false,down:()=>false,x:0,y:0,slow:false,run:false}
const moments=[7.25,14.6,17.85,21.3]
export class Game {
  readonly input:Input
  readonly lens:Lens
  readonly walker:Walker
  readonly fleet:Fleet
  readonly damage:VehicleDamage
  readonly damageFX:VehicleDamageFX
  readonly vehicleMirror=new VehicleMirror()
  readonly rides:SideRides
  readonly life:StreetLife
  readonly sound:Soundscape
  readonly fx:Effects
  readonly weatherFX:Drizzle
  readonly hud:Hud
  readonly combat:Combat
  readonly nitro:Nitro
  readonly actionFX:ActionFX
  readonly presentation:Presentation
  readonly equipment:Equipment
  readonly props:PropWorld
  readonly climate:Climate
  private lastSky=-1
  readonly map:CampusMap
  readonly jobs:JobDirector
  readonly games:LocalPlay
  readonly leisure:Leisure
  readonly campus:CampusLife
  readonly live:CampusCore
  readonly care:RecoverySequence
  readonly actionTime=new ActionTime()
  private readonly autoScale=new AutoScale()
  readonly vehicles:DriverView[]
  elapsed=0
  frameAge=0
  private queuedRide=''
  private joining?:{site:LocalGame;from:Pt;yaw:number;age:number;duration:number}
  private perfTime=0
  private counter=0
  private fps=''
  private last=-1
  private ahead=0
  private nextSave=16
  private nextClock=0
  private dirty=true
  private focused=true
  private lastUnlock=0
  private requestedAutoLock=false
  private prompt=''
  private primary:Choice='home'
  private photoPose=false
  private wasPaused=false
  private paletteJob?:Promise<void>
  private paletteNotice?:HTMLElement
  private paletteId=-1
  private paletteDue=0
  private lastSafe:SaveSlot|null=null
  importing=false
  private readonly canvas:HTMLCanvasElement
  constructor(public studio:Studio,public city:City,public actor:Kisaki,readonly opt=loadOptions()){
    this.canvas=studio.renderer.domElement
    this.input=new Input(this.canvas,true)
    this.input.loadBindings(this.opt.keys)
    this.sound=new Soundscape(city)
    this.fx=new Effects(city)
    this.actionFX=new ActionFX(city)
    this.weatherFX=new Drizzle(city)
    const cue:GameCue=(k,p,v,driverLook)=>{
      if(k==='campusMap'){
        queueMicrotask(()=>{if(this.input.panel==='play')this.mode('map')})
        return
      }
      this.sound.cue(k,p,v)
      this.live?.call('cue',k,p,v)
      if(k==='gearBlast'&&p)this.live?.call('world:shock',p,.93)
      this.fx.cue(k,p,v)
      const effect=k==='palmHit'?'punchHit':k==='kickHit'?'punchHeavy':k==='pushHit'?((v??0)>.9?'punchHeavy':'punchHit'):k
      this.actionFX.cue(effect,p,v)
      if(k==='horn'&&p){
        this.life?.horn(p)
        if(this.fleet?.active?.pos===p)this.live?.call('action:horn',p)
      }
      if(k==='alight'&&p)this.life?.depart(p,v??0,undefined,driverLook)
    }
    this.life=new StreetLife(city,cue)
    this.life.onPlayerConflict=(guard,target,blast)=>this.live?.call('heat:incident',
      blast?'爆炸伤人':guard?'干扰玄龙门执勤':'街头冲突',guard?1.5:1,target,blast)
    this.walker=new Walker(city,cue)
    this.nitro=new Nitro(cue)
    this.combat=new Combat(city,this.walker,this.life,cue)
    this.presentation=new Presentation(actor)
    this.actor.onFoot=()=>{
      if(!this.active&&this.walker.grounded)cue('step:'+this.walker.surface,this.walker.pos,this.walker.motion.speed)
    }
    this.fleet=new Fleet(city,cue)
    this.input.piloting=()=>!!this.live?.call('action:fly')
    this.input.canToggleRun=()=>!this.input.piloting()&&!this.fleet.active&&!this.fleet.transferring&&this.input.panel==='play'
    this.fleet.people=this.life.positions
    this.life.cabinTargets=this.fleet.occupants
    this.fleet.onDisplaced=(at,yaw,look)=>this.life.depart(at,yaw,undefined,look)
    this.fleet.onDriverExit=(driver,at,yaw)=>this.life.depart(at,yaw,driver)
    this.rides=new SideRides(city,cue)
    this.vehicles=[...this.fleet.all,...this.rides.all]
    this.climate=new Climate(city)
    this.props=new PropWorld(city,cue,this.life.objects)
    studio.worldPass.moving(actor.root,city.dynamic,city.interactives)
    if(compact)studio.worldPass.secondaryItems(actor.outline,this.life.objects.map(item=>item.mesh),city.interactives)
    this.damage=new VehicleDamage(city,this.fleet,this.life,this.props,cue)
    this.damageFX=new VehicleDamageFX(city)
    this.props.onVehicleContact=(v,p,weight)=>{
      this.fleet.propContact(v,p,weight)
      if(v===this.fleet.active&&weight>.72)this.nitro.stop()
    }
    this.props.onDisturb=(at,strength)=>this.life.disturb(at,strength)
    // Both actors react to the same swept contact. Only the car currently
    // driven by the player affects their boost, brake assist and pursuit.
    this.life.onVehicleContact=(v,at,strength,actor)=>{
      if(v.kind==='cycle'){
        v.speed*=1-.48*strength
        if(this.rides.active===v)this.walker.vel.multiplyScalar(1-.48*strength)
      }else this.fleet.contact(v,strength,actor)
      if(v===this.fleet.active)this.nitro.stop()
      cue(v.kind==='cycle'?'cycleContact':'streetContact',at,strength)
    }
    this.life.onPlayerContact=(v,at,strength)=>{
      this.life.onVehicleContact(v,at,strength)
      if(this.live.call('action:fallen'))return
      if(strength>.29){
        const speed=clamp(v.speed*.58,-11,11)
        const shove=vec(sin(v.yaw)*speed,0,cos(v.yaw)*speed)
        if(this.live.call('action:flop',strength,shove,'collision')){
          this.combat.accident(2+29*strength,'交通事故')
          return
        }
      }
      this.combat.trafficHit(v.pos,at,strength)
    }
    this.lens=new Lens(city,actor,this.input)
    this.hud=new Hud(this.input,this.opt,this.action)
    registerVenues(city)
    this.map=new CampusMap(city,(i,room)=>this.travel(i,room),()=>this.mode('play'))
    this.jobs=new JobDirector(city,this.hud,cue,actor)
    this.damage.onLost=car=>{
      if(this.fleet.isCourseCar(car)&&this.jobs.run)this.jobs.vehicleLost()
      else if(this.walker.pos.distanceToSquared(car.pos)<7**2&&!this.jobs.run&&!this.games.site&&!this.leisure.active)
        this.hud.notify('车辆已损毁　可在沙盒菜单修复',2100)
    }
    this.games=new LocalPlay(actor,this.input,this.jobs,cue)
    this.campus=new CampusLife(city,this.hud,cue,this.games,this.jobs)
    this.leisure=new Leisure(city,actor,this.input,cue,this.lens)
    this.map.onVisit=id=>this.visit(id)
    this.map.guide.onArrive=name=>this.hud.notify('已抵达　'+name,1650)
    this.equipment=new Equipment(city,actor,this.life,this.input,this.lens,this.props,this.combat,this.damage,cue,()=>this.mode('menu','keys'))
    this.life.onFeedback=(msg,p)=>{
      if(this.input.panel==='play'&&!this.hud.isHidden&&!this.jobs.run&&!this.live?.task&&!this.games.site&&!this.leisure.active&&
        !this.transferring&&!this.equipment.dial.active&&p.distanceToSquared(this.walker.pos)<23*23)this.hud.notify(msg,1650)
    }
    this.input.onStart=()=>{this.sound.unlock()}
    this.input.onAction=this.key
    this.input.onPointerLost=()=>{
      this.lastUnlock=performance.now()
      this.mode('menu')
    }
    this.applyOptions()
    this.setHour(this.studio.hour)
    this.live=new CampusCore(this,cue)
    this.care=new RecoverySequence(this.live,()=>{
      if(this.jobs.run)this.endCourse()
      this.interrupt()
    })
    this.live.on('action:slow',(rate:number,seconds:number)=>this.actionTime.accent(rate,seconds))
    this.walker.doorGuests=()=>this.live.call('friend:walkers')
    this.live.init(modules)
    this.hud.booked=()=>this.live.pending?.title??''
    const last=this.opt.remember&&readSlot('auto')
    if(last)this.restore(last)
    else this.teleport(...home,PI)
    this.simulate()
    this.presentation.sample(1)
    this.lens.update(fixed,0,this.walker,this.view)
  }
  // Physics, traffic and the restored player can be assembled while the
  // driver finishes its work. Do not accept commands behind the load panel.
  start(){
    this.studio.resize()
    this.equipment.relics.prime(()=>this.render(0))
    this.input.connect()
    window.addEventListener('pagehide',()=>{
      if(!this.importing){this.live.call('action:save');this.persist('auto')}
    })
    window.addEventListener('blur',()=>{
      this.focused=false;this.input.clear()
      this.sound.mute(true)
      if(this.opt.remember)this.persist('auto')
    })
    window.addEventListener('focus',()=>{
      this.focused=true;this.last=-1
      this.sound.mute(!worldRuns(this.input.panel))
    })
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden){
        this.sound.mute(true)
        this.input.clear()
      }else{
        this.last=-1;this.sound.mute(!this.focused||!worldRuns(this.input.panel))
      }
    })
    window.addEventListener('resize',()=>{
      this.studio.resize()
      this.dirty=true
      if(this.input.panel==='map')this.drawMap()
    })
    this.hud.hint()
    // First playable frame and controls come before any alternate programs.
    this.studio.warmStyles()
  }
  get active():DriverView|null{return this.fleet.active??this.rides.active}
  get transferring(){return this.fleet.transferring||this.rides.transferring}
  get joiningActivity(){return !!this.joining}
  private get view(){return this.presentation.view(this.fleet.transferCar??this.rides.transferRide??this.active)}
  private snap(){
    this.studio.resetMotion()
    this.presentation.snap(this.fleet.all,this.rides.all,this.walker.pos,this.walker.yaw)
  }
  private showPalette(generic=false){
    const id=this.opt.style
    this.studio.setArt(id,this.opt.styles[id],generic)
    this.paletteNotice?.remove()
    this.paletteNotice=undefined
    this.dirty=true
  }
  private applyPalette(){
    const id=this.opt.style,needs=this.studio.needsStyle(id)
    if(this.paletteId!==id){
      this.paletteId=id
      this.paletteDue=performance.now()+500
    }
    if(!needs||this.studio.fastStyles)this.showPalette(needs)
    else if(!this.paletteNotice){
      const el=this.paletteNotice=document.createElement('div')
      el.id='art-link-notice';el.setAttribute('role','status')
      el.textContent='正在准备画风，完成后自动切换'
      document.body.append(el)
    }
    if(needs&&!this.paletteJob)this.paletteJob=this.changePalette()
  }
  private async changePalette(){
    // One compiler queue. While it works, every click can immediately
    // switch the full materials via uniforms, even with the menu closed.
    try{
      await this.studio.warmStyles()
      if(this.studio.fastStyles&&this.paletteNotice)this.showPalette(true)
      while(this.studio.needsStyle(this.opt.style)){
        const wait=this.paletteDue-performance.now()
        if(wait>0){await new Promise<void>(done=>setTimeout(done,wait));continue}
        const id=this.opt.style
        await this.studio.prepareStyle(id,()=>this.opt.style===id)
      }
    }catch{
      // If asynchronous linking fails, use Three's normal first draw.
    }finally{
      this.paletteJob=undefined
      this.showPalette()
    }
  }
  private applyOptions(){
    const o=this.opt
    this.input.sensitivity=o.sensitivity;this.input.toggleRun=o.toggleRun
    this.studio.resolution=o.resolution
    this.studio.scale=this.autoScale.configure(o.quality,o.renderScale,o.adaptive,o.resolution)
    this.studio.setQuality(o.quality);this.studio.setAA(o.aa[o.quality]);this.studio.resize()
    this.studio.final.uniforms.edgePower.value=o.edge?1:0
    this.studio.setLook(o.grade,o.motionBlur,o.bloom,o.bloomLow)
    this.applyPalette()
    const wasAuto=this.climate.auto
    this.climate.auto=o.autoWeather
    if(this.lastSky!==o.weather||wasAuto&&!o.autoWeather){
      this.lastSky=o.weather
      this.climate.set(o.weather,true)
    }
    this.hud.actualWeather=this.climate.mode
    this.life.mode=o.worldMode
    this.combat.invincible=o.invincible
    if(o.worldMode==='peace')this.combat.reset(false)
    this.lens.shake=o.shake;this.lens.dynamic=o.dynamic;this.lens.auto=o.auto
    this.fleet.density=this.jobs.race?0:o.traffic;this.life.density=o.density;this.fleet.freeResponse=!this.jobs.race&&o.flow
    this.dirty=true
  }
  setHour(h:number){
    const night=outageHours(this.studio.hour)
    this.studio.setTime((h+24)%24);this.dirty=true
    if(night&&!outageHours(this.studio.hour))this.live?.call('clock:daylight')
    this.map.updatePlate()
    if(this.input.panel!=='play')this.fleet.relight()
  }
  private moment(){
    let idx=0,d=24
    for(const [i,h]of moments.entries()){
      const delta=Math.abs(h-this.studio.hour)
      if(delta<d){d=delta;idx=i}
    }
    this.setHour(moments[(idx+1)%moments.length])
    if(this.input.panel==='photo')this.hud.photography(this.studio.hour)
    else this.hud.notify(clockTime(this.studio.hour)+'　'+['清晨','晴昼','夕照','夜色'][(idx+1)%4],1350)
  }
  area(){
    const p=this.walker.pos,inside=this.city.inside(p)
    if(inside)return inside.tag
    if(p.z< -69&&p.x< -25&&p.x> -125&&(p.z> -122||p.x<-48))return '西市长街'
    if(p.z< -69&&p.z> -162&&p.x>=-25&&p.x<87&&p.y>WATER+.65)return '玄武商会'
    if(p.z> -51&&p.z<7&&p.x< -92&&p.x> -146)return '梅花园主楼'
    if(p.x< -78&&p.x> -162&&p.z>14&&p.z<86&&p.y>WATER+.65)return '南埠旧街'
    if(p.x>=-74&&p.x<=69&&p.z>=-57&&p.z<=72&&p.y>WATER+.65)return '白虎公园'
    if(p.x>=-145&&p.x<=-90&&p.z>=86&&p.z<=133&&p.y>WATER+.65)return '炼丹术研究所'
    if(p.x>=-65&&p.x<=103&&p.z>=89&&p.z<=175&&p.y>WATER+.65)return '竹林'
    if(p.x>120&&p.x<221&&p.z> -82&&p.z<=54&&p.y>WATER+.65)return '六和阁'
    if(p.x>115&&p.z>54&&p.z<129)return '东岸水街'
    if(p.x> -78&&p.x<101&&p.z< -58&&p.z> -69)return '山海大道'
    let best=Infinity,name=''
    for(const s of this.city.spots){
      const q=(s.pos[0]-p.x)**2+(s.pos[2]-p.z)**2
      if(q<best){name=s.label;best=q}
    }
    if(p.y<WATER+.75&&best>1400)return '山海湖'
    return name
  }
  private interrupt(){
    this.actionTime.clear()
    this.presentation.restore()
    this.joining=undefined
    this.games.stop()
    this.leisure.stop()
    this.fleet.cancelTransfer();this.rides.cancelTransfer()
    this.queuedRide=''
    this.nitro.stop()
    this.combat.reset(false)
    this.equipment.clear()
    this.lens.transferring=false
  }
  private leave(){
    this.interrupt()
    this.live.leave()
    if(this.fleet.active)this.fleet.leave(this.walker)
    if(this.rides.active&&!this.rides.leave(this.walker)){
      this.rides.recover();this.rides.leave(this.walker)
    }
  }
  teleport(x:number,y:number,z:number,yaw:number){
    this.autoScale.resume()
    this.leave()
    this.live.call('venue:prepare',x,y,z)
    this.walker.teleport(x,y,z,yaw)
    this.lens.reset(yaw)
    this.actor.reset(yaw)
    this.input.clear();this.snap()
    this.dirty=true
  }
  private interiorLanding(name:string){
    const room=this.city.interiors.find(r=>r.tag===name)
    if(!room)return
    const {g,w,d}=room,space=this.city.space
    let best=-Infinity,landing:[number,number,number,number]|undefined
    // Select a free spot in an aisle with room for both the player's
    // capsule and the third-person camera. Recheck on each visit as doors
    // and movable furniture may have changed sides since the last visit.
    for(const v of [.18,.1,.02,.265,-.065,-.18,.32,-.29]){
      for(const u of [0,-.07,.07,-.13,.13,-.21,.21,.29,-.29,.36,-.36]){
        const [x,,z]=g.p(w*u,0,d*v)
        const hit=space.ground(x,z,g.y+.435)
        if(!hit.body||hit.height<g.y-.178||hit.body.feature==='stairs'||hit.body.feature==='prop')continue
        const y=hit.height
        if(space.obstacle(x,y+.024,z,.43,1.803))continue
        if(this.city.inside(vec(x,y+.01,z))!==room)continue
        const at=vec(x,y+1.225,z)
        for(const a of [0,PI,PI/2,-PI/2]){
          const yaw=g.yaw+PI+a
          const dir=vec(-sin(yaw)*.9935,.114,-cos(yaw)*.9935)
          const back=space.cameraDistance(at,dir,3.72)
          if(back<1.52)continue
          const forward=space.cameraDistance(at,dir.set(sin(yaw),0,cos(yaw)),7)
          const facing=name==='六和阁观景层'?PI:0
          const score=back*2.7+forward*.65-Math.abs(u)*4.8-Math.abs(v-.132)*4.15-(a===facing?0:2.45)
          if(score>best){best=score;landing=[x,y+.01,z,yaw]}
        }
      }
    }
    return landing
  }
  private get travelLocked(){
    const task=this.live.task
    return !!task&&(!task.travel||task.id==='incidents:gold'||task.id.startsWith('trial:'))
  }
  travel(i:number,room?:string){
    const s=this.city.spots[i]
    if(!s||this.jobs.run)return
    if(this.travelLocked){this.hud.notify('请先完成当前委托，或在活动页结束');return}
    this.map.guide.clear()
    this.mode('play')
    if(room){
      const spot=this.live.call<[number,number,number,number]|undefined>('venue:landing',room)??this.interiorLanding(room)
      if(spot){this.teleport(...spot);this.hud.notify(room,1380);return}
    }
    this.teleport(...s.pos,s.heading)
    this.hud.notify(room?'室内暂时没有空位，已抵达'+s.label:s.label,1380)
  }
  private transientPosition(){
    return this.care?.active||!!this.live?.task?.id.startsWith('rush:')||!!this.live?.call('action:fly')||!!this.live?.call('action:fallen')
  }
  private slot():SaveSlot|null{
    const w=this.walker,p=this.active?.pos??w.pos
    if(this.transientPosition())return this.lastSafe
    if(this.transferring||this.combat.busy||this.joining||this.games.site||this.leisure.active)return this.lastSafe
    if((!this.active&&!w.canBoard)||p.y<-8||!Number.isFinite(p.x+p.y+p.z))return this.lastSafe
    return {v:2,pos:[p.x,p.y,p.z],hour:this.studio.hour,yaw:w.yaw,permit:this.campus.permit,
      kind:this.active?.kind??'',rideModel:this.rides.active?.model,area:this.area(),date:new Date().toLocaleString('zh-CN',{hour12:false,month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'})}
  }
  persist(key='manual'){
    if(this.importing||this.transientPosition())return false
    if(key==='auto'&&!this.opt.remember)return false
    if(key==='manual'&&(this.transferring||this.combat.busy))return false
    const slot=this.slot()
    if(!slot)return false
    this.live.call('action:save')
    const data:WorldSlot={...slot,health:this.combat.hp,props:this.props.snapshot(),wear:this.fleet.wearSnapshot(),
      gear:this.equipment.snapshot(),sky:this.climate.mode,route:this.live.pending?undefined:this.map.guide.goal}
    return store(key,data)
  }
  restore(data:WorldSlot){
    if(this.care?.active)return
    this.combat.reset()
    this.live.cancel()
    this.live.call('heat:set',0)
    this.live.call('storm:reset')
    this.endCourse()
    this.damage.clear();this.damageFX.clear()
    if(data.permit===true)this.campus.approve(false)
    const [x,y,z]=data.pos
    const space=this.city.space
    this.leave()
    this.live.call('venue:prepare',x,y,z)
    const sill=!data.kind&&this.walker.restoreDoors(x,y,z)
    const h=space.ground(x,z,y+.42,undefined,false).height
    let ok=abs(x)<263&&abs(z)<234&&y<128&&y>-8
    if(!data.kind){
      ok=ok&&(abs(h-y)<.55||y<WATER+.31&&h<WATER-.5)
        &&!space.obstacle(x,y+(sill?.19:.1),z,.211,1.25)
      if(ok)this.teleport(x,y,z,data.yaw)
    }else if(ok){
      if(data.kind==='boat'||data.kind==='cycle'){
        this.teleport(x,y,z,data.yaw)
        ok=this.rides.spawn(data.kind,this.walker,false,data.rideModel)
      }else{
        ok=this.fleet.restore(data.kind,x,y,z,data.yaw,this.walker,data.wear)
      }
    }
    if(!ok&&!data.kind&&this.live.call('venue:inside'))ok=!!this.live.call('venue:go',this.live.call('venue:inside'))
    if(!ok){
      let nearest=0,dist=Infinity
      this.city.spots.forEach((s,i)=>{
        const d=hypot(x-s.pos[0],z-s.pos[2])
        if(d<dist){nearest=i;dist=d}
      })
      const s=this.city.spots[nearest]
      this.teleport(...s.pos,s.heading)
    }
    this.props.restore(data.props)
    this.map.guide.restore(data.route)
    this.fleet.restoreWear(data.wear,this.walker)
    this.equipment.restore(data.gear)
    if(Number.isFinite(data.health)&&data.health!>0)this.combat.hp=clamp(data.health!,1,100)
    if(this.opt.autoWeather&&Number.isInteger(data.sky)&&data.sky!>=0&&data.sky!<=8)this.climate.set(data.sky!,true)
    this.climate.clear();this.fx.clear()
    this.setHour(data.hour);this.lastSafe=this.slot()
    this.actor.reset(this.walker.yaw)
    if(this.active)for(let j=0;j<12;j++)this.actor.pose({...this.walker.motion,dt:.03},this.walker.pos)
    this.snap()
    this.lens.reset(this.walker.yaw)
    return ok
  }
  private recover(){
    if(this.live.call('rush:recover'))return
    if(this.live.call('action:fly')){this.live.call('flight:recover');return}
    if(this.live.call('venue:inside')){
      this.live.call('venue:go',this.live.call('venue:inside'));return
    }
    this.interrupt()
    if(this.fleet.active)this.fleet.recover()
    else if(this.rides.active)this.rides.recover()
    else this.walker.recover()
    this.lens.reset(this.walker.yaw)
    this.actor.reset(this.walker.yaw)
    this.snap()
    this.hud.notify('已回到安全位置')
  }
  private drawMap(){
    this.map.run=this.jobs.run
    this.map.activity=this.live.task||this.live.pending?this.live.display.mapTarget:undefined
    this.map.activityLocked=this.travelLocked
    this.map.open(this.walker)
    this.dirty=false
  }
  mode(next:Panel,tab:Choice='home'){
    if(this.care?.active&&next!=='play')return
    const previous=this.input.panel
    if(previous==='phone'&&next!=='phone')this.live.phone.close()
    if(next!=='play')this.live?.display.hide()
    if(previous==='map')this.map.close()
    if(previous==='photo'&&next!=='photo'){
      this.lens.photoStop()
      this.studio.final.uniforms.exposure.value=1
      this.studio.final.uniforms.aperture.value=0
    }
    if(previous==='play'&&next!=='play')this.requestedAutoLock=this.input.locked
    if(previous==='play'&&next!=='play')this.nitro.stop()
    this.equipment.dial.finish(true)
    if(next!=='play')this.map.update(this.walker,this.active,false)
    this.input.switchTo(next)
    if(next!=='play'){this.lens.zoomFactor=1;this.equipment.overlay(false)}
    this.games.show(next==='play')
    this.leisure.show(next==='play',!this.hud.isHidden)
    if(next!=='play')this.campus.guide(this.walker.pos,false)
    this.sound.mute(!this.focused||!worldRuns(next))
    this.hud.close()
    this.primary=tab
    this.last=-1;this.dirty=true;this.perfTime=performance.now();this.counter=0
    if(next==='menu')this.hud.open(tab,this.studio.hour,this.fleet.stars)
    if(next==='map')this.drawMap()
    if(next==='photo'){
      this.lens.photoStart();this.hud.photography(this.studio.hour)
    }
    if(next==='play'&&this.requestedAutoLock&&performance.now()-this.lastUnlock>1350){
      this.input.lock();this.requestedAutoLock=false
    }
  }
  private capture(){
    this.jobs.shutter(this.walker,this.active)
    this.studio.draw(this.elapsed,this.walker.pos)
    if(this.live.call('photo',this.canvas)){
      this.sound.cue('shutter',undefined,this.opt.volume)
      return
    }
    this.live.call('album:shutter',this.canvas)
    const a=document.createElement('a')
    a.download='GTA：山海经_'+this.area()+'_'+Date.now()+'.png'
    this.canvas.toBlob(blob=>{
      if(!blob){this.hud.notify('拍照失败');return}
      a.href=URL.createObjectURL(blob);a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),10000)
      this.hud.notify('已拍摄　'+this.area())
    })
    this.sound.cue('shutter',undefined,this.opt.volume)
  }
  summon(kind:CarKind,animate=true,model?:string){
    if(this.live.call('care:held',model??kind)){this.live.say('这辆车在南埠车辆保管场，请到服务台取车。');return false}
    if(this.live.call('action:fly')&&!this.live.call('action:land')){this.live.say('请先安全降落');return false}
    if(this.live.call('waters:diving')){this.live.say('请先浮出水面再换乘载具');return false}
    if(this.live.call('venue:inside')&&!this.live.call('venue:exit'))return false
    const w=this.walker
    this.joining=undefined
    this.games.stop()
    this.leisure.stop()
    this.presentation.restore()
    this.nitro.stop();this.combat.reset(false);this.equipment.clear()
    const ride=kind==='cycle'||kind==='boat'
    if(ride&&this.fleet.active&&!this.fleet.leave(w))return false
    if(!ride&&this.rides.active&&!this.rides.leave(w))return false
    const ok=ride?this.rides.spawn(kind,w,animate,model):this.fleet.spawn(kind,w,animate,model)
    if(!ok)this.hud.notify('请在空旷地面换乘')
    else if(kind==='boat'&&this.rides.spawnNotice)this.hud.notify(this.rides.spawnNotice,2400)
    this.lens.reset(w.yaw)
    this.actor.reset(w.yaw)
    this.snap()
    if(ok)this.live.call('spawn',kind,model)
    return ok
  }
  private visit(id:string){
    if(this.live.task){this.live.open('jobs');return}
    const extra=leisureSites.find(a=>a.id===id)
    const a=extra??stations.find(a=>a.id===id)
    if(!a||this.jobs.run)return
    this.map.guide.clear()
    this.mode('play')
    this.teleport(...a.pos,a.yaw)
    if(!extra)this.lens.frameStation(a.zone,a.yaw)
    this.hud.notify(a.title+'　按 '+this.input.label('KeyE')+' 开始',1940)
  }
  private join=(site:LocalGame)=>{
    const w=this.walker
    this.combat.reset(false)
    this.joining={site,age:0,from:w.pos.toArray(),yaw:w.yaw,
      duration:Math.max(.2,w.pos.distanceTo(vec(...site.pos))/3.25)}
  }
  private arrive(dt:number,t:number){
    const a=this.joining!,w=this.walker
    const u=clamp((a.age+=dt)/a.duration,0,1),[x,y,z]=a.from,[i,j,k]=a.site.pos
    const d=Math.atan2(sin(a.site.yaw-a.yaw),cos(a.site.yaw-a.yaw))
    w.pos.set(x+(i-x)*u,y+(j-y)*u,z+(k-z)*u)
    w.yaw=a.yaw+d*Math.min(1,u*1.45)
    const pace=hypot(x-i,z-k)/a.duration
    w.motion={state:pace>.35?'move':'idle',speed:pace,stride:pace,vy:0,yaw:w.yaw,dt,time:t}
    if(u<1)return
    w.teleport(...a.site.pos,a.site.yaw)
    this.joining=undefined
    if(this.lens.firstPerson)this.lens.reset(w.yaw)
    this.games.begin(a.site,t)
  }
  private endCourse(){
    this.jobs.stop()
    this.fleet.trafficLevel(this.opt.traffic)
    this.fleet.courseClear(false)
    this.fleet.freeResponse=this.opt.flow
  }
  private startCourse(id:string){
    if(this.live.task){this.live.open('jobs');return}
    const c=this.jobs.allCourses.find(a=>a.id===id)
    if(!c)return
    this.mode('play')
    this.jobs.stop()
    this.hud.notify('',0)
    this.teleport(...c.start,c.yaw)
    const w=this.walker
    if(!this.live.call('heat:suspend'))this.fleet.pursuit(0)
    this.fleet.trafficLevel(c.kind==='race'?0:this.opt.traffic)
    this.fleet.courseClear(c.kind==='race',true)
    this.fleet.freeResponse=c.kind!=='race'&&this.opt.flow
    let ok=true
    if(c.vehicle==='cycle'||c.vehicle==='boat'){
      ok=this.rides.spawn(c.vehicle,w)&&this.rides.active!.pos.distanceTo(vec(...c.start))<3.2
    }else if(c.vehicle!=='foot'){
      const [x,y,z]=c.start
      ok=false
      for(const q of [0,-3,-6,-9]){
        if(this.fleet.restore(c.vehicle,x+sin(c.yaw)*q,y,z+cos(c.yaw)*q,c.yaw,w)){ok=true;break}
      }
      this.nitro.readyRace()
    }
    if(!ok){
      this.endCourse()
      this.teleport(...c.start,c.yaw)
      this.hud.notify('起点被占用，请挪开附近的载具后重试。',3200)
      return
    }
    this.actor.reset(c.yaw)
    if(this.active)for(let i=0;i<12;i++)this.actor.pose({...w.motion,dt:.03},w.pos)
    this.snap()
    this.lens.reset(c.yaw)
    this.jobs.begin(c)
  }
  private menuVehicle(id:string){
    if(id==='heli'){
      if(this.live.call('action:fly')){this.hud.notify('已在驾驶直升机');return}
      this.live.call('flight:start',id,true)
      return
    }
    const model=isModel(id)||extraRide(id)?id:undefined
    const kind=isModel(id)?'sedan':extraRide(id)?(tunes[id].water?'boat':'cycle'):id
    if(kind!=='mini'&&kind!=='sedan'&&kind!=='patrol'&&kind!=='cycle'&&kind!=='boat')return
    this.summon(kind,true,model)
  }
  private action=(op:string,arg='')=>{
    switch(op){
      case 'phone':this.live.open(arg||'main');break
      case 'unbook':
        if(this.live.mission.cancel()){this.mode('menu','jobs');this.hud.notify('已取消接取，起点已移除')}
        break
      case 'jobStart':{
        const c=this.jobs.allCourses.find(a=>a.id===arg)
        if(c&&!this.jobs.run)this.live.book('course:'+c.id,c.name,c.start,()=>this.startCourse(c.id),c.vehicle==='foot'?1.85:2.8)
        break
      }
      case 'jobVisit':this.visit(arg);break
      case 'jobRetry':if(this.jobs.run)this.startCourse(this.jobs.run.course.id);break
      case 'jobCancel':
        this.endCourse();this.mode('play');this.hud.notify('已放弃任务，继续自由漫游');break
      case 'resume':this.mode('play');break
      case 'map':this.mode('map');break
      case 'photo':this.mode('photo');break
      case 'time':this.moment();break
      case 'hidePhoto':this.hud.togglePhoto();break
      case 'shutter':this.capture();break
      case 'rollL':this.lens.bank-=.047;break
      case 'rollR':this.lens.bank+=.047;break
      case 'roll0':this.lens.bank=0;break
      case 'options':this.applyOptions();break
      case 'setTime':this.setHour(Number(arg));break
      case 'preset':this.setHour(Number(arg));this.mode('menu');break
      case 'resetKeys':this.input.loadBindings();this.opt.keys={};this.hud.change();this.mode('menu','keys');break
      case 'save':{
        const ok=this.persist()
        this.hud.notify(ok?'当前位置已保存在本机':'请在安全位置保存')
        break
      }
      case 'resetProps':{
        this.live.reset()
        this.live.call('world:repair')
        this.props.reset();this.rides.restoreCycles();this.climate.clear();this.fx.clear();this.equipment.fx.clear()
        this.dirty=true;this.hud.notify('场景物品已复位，地面痕迹已清理');break
      }
      case 'repairVehicle':{
        this.damage.clear();this.damageFX.clear()
        this.live.call('flight:repair');this.fleet.resetDamage();this.dirty=true;this.hud.notify('车辆已修复');break
      }
      case 'load':{
        const slot=readSlot()
        if(slot){
          this.mode('play')
          this.hud.notify(this.restore(slot)?'已返回存档位置':'已回到附近的安全位置')
        }
        break
      }
      case 'spawn':{
        this.mode('play')
        if(this.jobs.run||this.live.task&&!this.live.task.travel){this.hud.notify('当前活动限定载具，可在活动页重试或结束。');break}
        const k=arg
        if(this.transferring){
          if(!this.active){this.presentation.restore();this.fleet.cancelTransfer();this.rides.cancelTransfer()}
          else {this.queuedRide=k;break}
        }
        if(this.active){
          this.queuedRide=k
          if(!this.fleet.stopping&&!this.rides.stopping)this.input.tapped.add('KeyF')
        }else this.menuVehicle(k)
        break
      }
      case 'pursuit':{
        if(this.live.task||this.jobs.run){this.hud.notify('请先结束当前活动');break}
        const level=clamp(Math.round(+arg||0),0,5)
        const actual=this.live.call<number>('heat:set',level)
        this.mode('play')
        this.hud.notify(!level?'本次追逐已结束':actual?actual+' 星追逐已开始':'当前模式不可开启追逐，请切回自由漫游')
        break
      }
      case 'recover':this.mode('play');this.recover();break
    }
  }
  private key=(code:string)=>{
    if(this.care?.active){this.care.key(code);return true}
    const p=this.input.panel
    if(code==='Escape'){
      if(p==='phone'){this.live.back();return true}
      if(performance.now()-this.lastUnlock>290)this.mode(p==='play'?'menu':'play')
      return true
    }
    if(this.equipment.dial.active)return true
    if(p!=='photo'&&(code==='KeyN'||code==='KeyJ'||code==='KeyK')){
      const id=code==='KeyN'?'main':code==='KeyJ'?'jobs':'editor'
      if(p==='phone'&&(code==='KeyN'||this.live.phone.id===id))this.mode('play')
      else this.live.open(id)
      return true
    }
    if(p==='play'&&this.live.editing)return ['Tab','F1','KeyM','KeyP','KeyB','KeyT','KeyR','KeyG','KeyV','KeyC'].includes(code)
    if(p==='play'&&this.live.call('action:fly')&&(code==='Tab'||code==='KeyC'))return true
    if(p==='play'&&this.walker.fallen&&(code==='KeyB'||code==='KeyC'||code==='Tab'))return true
    if(p==='play'&&this.live.call('object:held')&&(code==='Tab'||code==='KeyR'))return true
    if(code==='KeyM'&&p!=='photo'){this.mode(p==='map'?'play':'map');return true}
    if(code==='F1'||code==='KeyG'&&p!=='photo'){
      this.mode(p==='menu'&&this.primary==='garage'?'play':'menu','garage');return true
    }
    if(code==='KeyP'&&(p==='play'||p==='photo')){this.mode(p==='photo'?'play':'photo');return true}
    if(code==='KeyT'){this.moment();return true}
    if(code==='KeyV'&&p==='play'&&this.live.call('action:fly'))code='KeyB'
    if(code==='KeyV'){
      if(p==='photo')this.hud.togglePhoto()
      else if(!this.hud.toggle())this.hud.hint()
      return true
    }
    if(p==='photo'&&(code==='Enter'||code==='Space')){this.capture();return true}
    if(p!=='play')return false
    if(code==='KeyB'){
      this.studio.resetMotion()
      this.hud.notify(this.lens.toggleEye()?'第一人称':'第三人称',920)
      return true
    }
    if(code==='KeyC'){this.studio.resetMotion();this.lens.changeView(this.active);return true}
    if(code==='Tab'){
      if(this.games.site||this.leisure.active||this.joining){this.mode('menu','keys');return true}
      this.equipment.dial.start(this.equipment.style)
      return false
    }
    if(code==='KeyL'){this.hud.notify(this.persist()?'位置已保存':'请在安全位置保存');return true}
    if(code==='F3'){this.opt.stats=!this.opt.stats;this.hud.change();return true}
    return false
  }

  simulate(){
    const w=this.walker
    const dt=fixed,t=this.elapsed+=fixed
    this.presentation.begin()
    this.climate.update(dt,t,w,this.vehicles,this.active)
    tickImpound(this.city,this.active?.pos??w.pos,dt)
    this.life.rain=max(this.climate.rain,.62*this.climate.snow)
    w.animateWorld(dt,t)
    this.care.before()
    this.live.tick(dt,t)
    if(this.care.active)this.live.block()
    const flying=!!this.live.call('action:fly')
    const h=this.equipment.dial.active?empty:this.live.controls
    const wasDriving=this.active,wasTransferring=this.transferring
    const allowed=!wasTransferring&&!this.combat.busy&&!this.combat.guard
    const playing=this.leisure.active
    const walking=!!(!flying&&!playing&&!wasDriving&&allowed&&w.canBoard&&w.grounded&&!w.swimming&&!this.joining)
    const sideActivities=!this.live.task&&!this.live.controls.stopped
    this.campus.prepare(dt,t,w,walking&&sideActivities)
    const running=this.jobs.run
    this.leisure.prepare(dt,t,w,walking&&sideActivities&&!running&&!this.games.site&&!this.campus.prompt)
    let consumed=playing||this.jobs.step(dt,this.input,w,wasDriving,allowed&&(!!wasDriving||walking))
    if(running&&!this.jobs.run)this.endCourse()
    const inRound=!!this.games.site||!!this.joining||playing
    if(!inRound&&!running&&!consumed)this.live.interact(!!(this.campus.prompt||this.leisure.prompt||w.prompt&&w.promptKey==='E'))
    if(playing)this.leisure.step(dt,t,w)
    else if(inRound&&this.games.site)this.games.step(dt,t)
    else if(walking&&sideActivities&&h.tap('KeyE')&&!consumed){
      consumed=this.campus.use(this.join)||this.leisure.use(w,t)
      if(this.leisure.active)this.combat.reset(false)
    }
    if(walking&&h.tap('KeyE')&&!consumed&&!running&&!this.games.site&&!this.joining&&!w.prompt&&this.props.prompt(w.pos)){
      this.hud.notify(this.props.right(w.pos),1600);consumed=true
    }
    if(this.joining)this.arrive(dt,t)
    const occupied=flying||!!this.games.site||inRound||!!this.joining||this.leisure.active
    const controls=consumed||occupied?empty:h
    const riding=!!wasDriving||wasTransferring||occupied
    const handsBusy=!!this.live.call('object:held')||this.live.controls.stopped
    this.equipment.before(t,w,controls,riding||handsBusy)
    if(!riding)this.props.beginWalk(w.pos)
    this.combat.update(dt,t,controls,this.lens.yaw,this.lens.firstPerson,riding)
    if(!riding)this.props.endWalk()
    if(walking&&controls.tap('KeyQ'))this.life.wave(w.pos,w.yaw)
    if(occupied&&!this.joining){w.motion.time=t;w.motion.dt=dt}
    const motor=this.fleet.active,boat=this.rides.active
    let distA=Infinity,distB=Infinity
    if(!flying&&!wasDriving&&!wasTransferring&&!this.combat.busy&&w.canBoard){
      distA=this.fleet.canBoard(w);distB=this.rides.canBoard(w)
    }
    const autoFirst=motor!==null||this.fleet.transferring||!boat&&!this.rides.transferring&&distA<=distB
    const use=wasTransferring||this.combat.busy||this.combat.guard||!wasDriving&&!w.canBoard?empty:controls
    this.nitro.step(dt,motor,controls,this.fleet.stopping||this.fleet.yielding)
    const space=this.city.space
    space.beginMotion()
    try{
      this.fleet.update(dt,t,autoFirst?use:empty,w)
      this.rides.update(dt,t,autoFirst?empty:use,w)
      if(this.queuedRide&&!this.transferring){
        if(!this.active){
          const id=this.queuedRide;this.queuedRide=''
          this.menuVehicle(id)
        }else if(!this.fleet.stopping&&!this.rides.stopping){
          this.queuedRide=''
          this.hud.notify('当前无法下车，挪至空旷处后再换乘')
        }
      }
      if((this.transferring||this.fleet.active!==motor)&&this.nitro.power>0)this.nitro.stop()
      this.prompt=(autoFirst?this.fleet.prompt:this.rides.prompt)??''
      if(this.transferring||this.active||flying){
        if(this.combat.active)this.combat.reset(false)
        if(flying||this.fleet.scriptedDrive)this.prompt=''
        this.life.fightingAllowed=false
      }else if(this.combat.busy||this.combat.guard||!w.canBoard)this.prompt=''
      this.vehicles.length=0
      this.vehicles.push(...this.fleet.all,...this.rides.all)
      this.equipment.step(dt,t,w,controls,handsBusy||riding||this.transferring||!!this.active)
      this.life.update(dt,t,w,this.vehicles)
    }finally{space.endMotion()}
    this.props.update(dt,t,w,this.vehicles,this.active,!!this.jobs.run||occupied||this.transferring)
    this.damage.step(dt,t)
    this.care.impacts(motor)
    this.live.after(dt,t)
    this.care.after()
    if(this.fleet.active?.wear.disabled&&this.nitro.power)this.nitro.stop()
    if(!this.transferring&&!this.active&&!occupied)this.combat.pose()
    if(w.pos.y<-14||abs(w.pos.x)>265||abs(w.pos.z)>238){
      if(w.swimming||this.active?.kind==='boat'){
        const x=clamp(w.pos.x,-253,253),z=clamp(w.pos.z,-224,224)
        this.teleport(x,WATER-1,z,Math.atan2(-x,-z))
        this.hud.notify('已到湖区边缘')
      }else this.recover()
    }
    if(this.active!==wasDriving&&!wasTransferring&&!this.transferring){
      this.actor.reset(w.yaw)
    }
    if(this.input.consumeRecovery())this.recover()
    if(this.opt.autoCycle&&t>=this.nextClock){
      this.setHour(this.studio.hour+.0036)
      this.nextClock=t+.214
    }
    this.actor.root.position.copy(w.pos)
    if(this.active||this.transferring)w.motion.firstPerson=this.lens.firstPerson
    w.motion.rain=this.climate.rain>.01&&w.motion.state==='idle'&&exposed(this.city,w.pos.x,w.pos.z,w.pos.y)?this.climate.rain:0
    w.motion.surrender=this.care.surrender
    w.motion.guided=this.care.guided
    this.actor.pose(w.motion,w.pos)
    this.live.pose(dt,t)
    this.presentation.finish(this.fleet.all,this.rides.all)
    if(!this.transferring&&!this.combat.busy&&!occupied&&!this.jobs.run&&!this.transientPosition()&&(w.canBoard||this.active)){
      if((Math.floor(t*60)%60)===1)this.lastSafe=this.slot()
      if(t>=this.nextSave){this.persist('auto');this.nextSave=t+16}
    }
    this.input.tapped.clear()
  }
  private mirrorFrame=(dt:number)=>this.vehicleMirror.update(this.studio,
    this.input.panel==='play'&&this.lens.firstPerson&&!this.transferring?this.fleet.active:null,dt)
  private render(dt:number,frameDelta=dt){
    const c=this.active,w=this.walker,s=this.studio
    const riding=this.input.panel==='play'&&!this.transferring&&!this.hud.isHidden&&
      !this.leisure.active&&!this.games.site&&!this.joining&&!this.equipment.dial.active
    this.map.run=this.jobs.run
    this.map.activity=this.live.task||this.live.pending?this.live.display.mapTarget:undefined
    this.map.update(w,c,riding,dt)
    this.jobs.markers.update(this.elapsed,this.jobs.run,w,c,this.lens.firstPerson,this.input.panel==='play'&&!this.hud.isHidden)
    if(this.jobs.race){
      const elapsed=Math.max(0,this.jobs.run!.elapsed-fixed+clamp(this.ahead,0,fixed))
      this.jobs.ghost.update(elapsed,c,this.opt.ghost&&this.input.panel==='play'&&!this.hud.isHidden)
    }
    this.fx.update(dt,this.elapsed,w,this.vehicles,this.live.call('venue:portal'))
    this.actionFX.update(dt,this.elapsed,this.transferring?null:this.fleet.active,this.nitro.power,this.lens.firstPerson&&!this.transferring)
    this.damageFX.update(dt,this.elapsed,this.fleet.all,this.damage.aircraft)
    this.weatherFX.update(this.elapsed,s.u.rain.value>.001||this.climate.snow>.001)
    this.props.sample(clamp(this.ahead/fixed,0,1))
    s.u.stance.value=(!c||this.transferring)&&!w.swimming&&this.actor.root.visible?1:0
    if(s.u.stance.value){
      this.actor.bones[101].getWorldPosition(s.u.soleL.value)
      this.actor.bones[105].getWorldPosition(s.u.soleR.value)
    }
    const photo=this.input.panel==='photo'
    s.final.uniforms.freezeMotion.value=photo||this.input.panel!=='play'?1:0
    this.life.resolveView(this.elapsed,photo)
    this.care.pose()
    s.updatePatrolLights(this.fleet.all,this.elapsed,this.fleet.stars,this.fleet.stars>=4?this.live.call('heat:spot'):undefined)
    this.actor.detailFor(s.camera)
    this.equipment.render(this.elapsed,!photo&&this.lens.firstPerson,this.presentation.exchange)
    if(photo){
      const lens=this.hud.glass
      if(lens.automatic){
        s.camera.updateMatrixWorld()
        this.hud.focus(-vec(w.pos.x,w.pos.y+1.327,w.pos.z).applyMatrix4(s.camera.matrixWorldInverse).z)
      }
      s.final.uniforms.focusPlane.value=lens.distance
      s.final.uniforms.aperture.value=lens.aperture
      s.final.uniforms.exposure.value=Math.pow(2,lens.exposure*.5)
    }
    this.live.frame(dt,this.elapsed)
    const door=this.live.call('venue:portal')
    this.sound.portal=door
    s.setDoor(door,this.actor.root,door?this.live.call('object:held')?.mesh:undefined,door?this.live.call('venue:company'):undefined)
    const rear=this.input.panel==='play'&&this.lens.firstPerson&&!this.transferring&&this.fleet.active
    if(!rear)this.vehicleMirror.update(s,null,dt)
    s.followRide(this.fleet.active?.rig.root??this.rides.active?.rig.root??this.live.call('flight:mesh'))
    s.draw(this.elapsed,w.pos,false,rear?this.mirrorFrame:undefined,dt,frameDelta)
    if(dt>0&&this.focused)this.sound.update(dt,this.elapsed,s.camera,w,{
      speed:c?.speed??w.motion.speed,car:c?.kind??'',night:s.u.night.value,indoors:!!this.city.inside(w.pos),
      rain:this.climate.rain,wetness:this.climate.wetness,windStrength:this.climate.windStrength,
      swimming:!c&&w.swimming,stars:this.fleet.stars,volume:this.opt.volume*this.care.gain,music:this.opt.music,boost:this.nitro.power
    })
    this.dirty=false
  }
  private overlay(){
    const w=this.walker,tr=w.motion.transfer,combat=this.combat,n=this.nitro
    const playing=this.leisure.active
    const hint=!playing&&w.prompt&&w.promptKey&&!this.active&&!this.transferring&&!combat.busy
    const prop=!playing&&!hint&&!this.jobs.run&&!this.active&&!this.transferring&&!combat.active&&w.canBoard&&!w.swimming?this.props.prompt(w.pos):''
    const event=this.jobs.prompt||this.live.prompt||this.campus.prompt||this.leisure.prompt||prop
    const live=this.input.panel==='play'
    this.games.show(live)
    this.leisure.show(live,!this.hud.isHidden)
    this.campus.guide(w.pos,live&&!this.live.task&&!playing&&!this.leisure.prompt&&!this.hud.isHidden&&!this.transferring&&!combat.active&&!this.joining)
    this.hud.actualWeather=this.climate.mode
    this.equipment.overlay(live&&!this.hud.isHidden)
    this.hud.equipment(this.equipment.shown?this.equipment.style:0,this.equipment.ammo,this.equipment.aim,this.equipment.reload)
    this.hud.jobState(this.jobs.run)
    this.hud.update(this.area(),this.studio.hour,this.fleet.stars,this.active,
      this.jobs.held||playing?'':event||(hint?w.prompt:this.prompt),event?'E':hint?w.promptKey:'F',this.fps)
    const helicopter=this.damage.aircraft.find(air=>air.pilot)
    const condition=helicopter?.wear??this.fleet.active?.wear
    this.hud.actionState({
      aircraft:!!helicopter,car:!!helicopter||!!this.fleet.active&&!this.transferring,nitro:n.amount,boost:n.power,cooldown:n.cooldown,
      integrity:condition?.integrity,fireLeft:condition?.fireLeft,
      transition:this.transferring?(this.fleet.transferring?this.fleet.prompt:this.rides.prompt)||'正在换乘':'',
      phase:tr?.phase??0,combat:combat.active&&!this.transferring&&!this.active,hp:combat.hp,
      target:combat.target?.hp??-1,combo:combat.combo,guard:combat.guard,hit:combat.hit,hurt:combat.hurt,status:combat.status
    })
  }
  frame=(now:number)=>{
    if(document.hidden||!this.focused){this.last=now;return}
    const frameDelta=this.last<0?0:(now-this.last)*.001
    if(this.input.panel==='play'&&this.opt.adaptive){
      const scale=this.autoScale.update(frameDelta)
      if(this.studio.scale!==scale){
        this.studio.scale=scale
        this.studio.resize()
      }
    }
    const dt=clamp(this.last<0?fixed:frameDelta,0,.1)
    this.last=now
    const running=worldRuns(this.input.panel)
    if(running||this.input.panel==='photo'){
      this.lens.transferring=this.transferring
      this.lens.playingLocal=!!this.games.site||this.leisure.active
      this.equipment.aimCamera(now,this.input.panel==='play'&&!this.live.editing&&!this.live.call('object:held')&&!this.live.call('action:fly'))
      if(this.input.panel==='play'&&this.live.editing){
        this.live.call('editor:look',this.input.mouseX,this.input.mouseY,this.input.scroll)
        this.input.mouseX=this.input.mouseY=this.input.scroll=0
      }
      const piloting=this.input.panel==='play'&&!!this.live.call('action:fly')
      if(piloting&&(this.input.mouseX||this.input.mouseY))this.live.call('flight:orbit')
      if(this.input.panel==='play'||this.input.panel==='photo')this.lens.aim(dt,this.elapsed,this.view,piloting)
      const scaled=dt*(this.care.active?this.care.clock(dt):this.opt.timeScale*this.actionTime.rate(dt,this))
      if(running){
        this.ahead+=scaled
        while(this.ahead>=fixed-1e-7){
          this.simulate();this.ahead-=fixed
          if(!worldRuns(this.input.panel)){this.ahead=0;break}
        }
      }else this.input.tapped.clear()
      this.presentation.sample(this.ahead/fixed)
      this.lens.transferring=this.transferring
      this.lens.boost=this.nitro.power
      this.lens.pursuit=this.sound.action?.heat??0
      this.lens.strike=max(this.combat.hit,this.equipment.pulse*.19)
      this.lens.hurt=max(this.combat.hurt,this.damage.shake)
      this.lens.opponent=this.combat.active&&!this.equipment.style?this.combat.target?.pos??null:null
      this.lens.update(dt,this.elapsed,this.walker,this.view)
      if(this.input.panel==='play')this.equipment.fx.jolt(this.elapsed,this.lens.shake)
      this.render(worldRuns(this.input.panel)?scaled:0,frameDelta)
      this.counter++
      if(now-this.perfTime>600){
        this.fps=Math.round(this.counter*1000/(now-this.perfTime))+' FPS  '+this.canvas.width+' × '+this.canvas.height
        this.perfTime=now;this.counter=0
      }
    }else if(this.dirty&&this.input.panel!=='map'){
      this.render(0)
    }
    this.overlay()
  }
}
