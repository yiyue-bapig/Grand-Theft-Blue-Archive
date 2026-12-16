import {Vector2,Vector4,type BufferGeometry,type BufferAttribute} from 'three'
import type {Build,GeometrySet} from './geometry'
import {abs,clamp,max,min,sat,sin,smooth} from './math'

// Face ±1 = driver's / passenger's side, ±2 = nose / tail. The distance
// along a panel is in the car's frame, so it survives yaw changes and saves.
export type Scar=[face:number,along:number,height:number,force:number,shear:number]
export const maxScars=12
export const ignitionThreshold=.18,fireDuration=5.5
// Apply this after grouping contacts. Panel flex, scuffs and other damage
// sources use their own strengths and stay independent of this tuning.
const collisionScale=.72
export const landingLoss=(speed:number)=>min(.28,max(0,speed-8)*.019)
export function impactLoss(speed:number,scrape:number,scale=1){
  const crush=max(0,speed-1.72)
  return min(.49,(crush*(.0023+.00052*crush)+.014*scrape)*scale)
}
export type Condition={integrity:number;fireLeft:number;blastAge:number;lost?:number;flat?:number;lamps?:number[];engine?:number;bogies?:number[]}
const fixed=(n:number)=>Math.round(n*1000)/1000
const faces=[1,-1,2,-2]
export const hoodBit=1024
export const doorBit=(side:number)=>side>0?256:512

// Identify real, contiguous patches of each common prototype at assembly
// time. No new mesh, material, UV channel or draw call on an intact vehicle.
type Patch={bit:number;from:number;end:number}
type Bay={y:number;z:number;half:number}
const ranges=new WeakMap<GeometrySet,Patch[]>()
const templates=new WeakMap<object,{index:BufferAttribute;patches:Patch[];mask:number;panelMask:number;bay?:Bay}>()
export function markTrim(g:Build){
  const batch=g.geo.get(0,0,0),from=batch.indexCount
  return (face:number)=>{
    if(batch.indexCount===from||face!==3&&!faces.includes(face))return
    let parts=ranges.get(g.geo)
    if(!parts)ranges.set(g.geo,parts=[])
    parts.push({bit:face===3?hoodBit:1<<faces.indexOf(face),from,end:batch.indexCount})
  }
}
export function bindTrim(set:GeometrySet,geo:BufferGeometry){
  const patches=ranges.get(set)
  if(patches&&geo.index){
    const panelMask=patches.reduce((v,p)=>v|p.bit,0)
    // 按已标记的机盖提取机舱位置。高底盘和后置机盖共用同一套烟气效果。
    let bay:Bay|undefined
    if(panelMask&hoodBit){
      const p=geo.getAttribute('position')
      let y=0,near=Infinity,far=-Infinity
      for(const part of patches)if(part.bit===hoodBit)for(let i=part.from;i<part.end;i++){
        const k=geo.index.array[i],z=p.getZ(k)
        y=max(y,p.getY(k));near=min(near,z);far=max(far,z)
      }
      bay={y,z:(near+far)*.5,half:(far-near)*.5}
    }
    templates.set(geo.getAttribute('uv'),{index:geo.index,patches,mask:panelMask&15,panelMask,bay})
  }
  return geo
}
export const trimTemplate=(geo:BufferGeometry)=>templates.get(geo.getAttribute('uv'))

export function clipTrim(geo:BufferGeometry){
  const template=trimTemplate(geo)
  if(!template)return
  const {index,patches,panelMask:mask}=template
  let old=0,local:BufferAttribute|undefined
  return (lost:number)=>{
    if((lost&mask)===old)return
    old=lost&mask
    if(!local)geo.setIndex(local=index.clone())
    let write=0,read=0
    for(const patch of patches){
      if(!(patch.bit&old))continue
      local.array.set(index.array.subarray(read,patch.from),write)
      write+=patch.from-read
      read=patch.end
    }
    local.array.set(index.array.subarray(read),write)
    geo.setDrawRange(0,write+index.count-read)
    local.needsUpdate=true
  }
}

export class VehicleWear {
  readonly scars:Scar[]=[]
  readonly lamps=new Vector4(1,1,1,1) // +X, −X at front, then +X, −X at back
  readonly wheels=[0,0,0,0]
  // Mechanical faults survive when a new scrape replaces a cosmetic dent.
  // Wheel order matches the contact probes, rear right through front left.
  readonly bogies=[0,0,0,0]
  readonly hinges=new Vector2()
  engine=0
  strut=0
  private bend(i:number,severity:number){
    this.bogies[i]=max(this.bogies[i],severity)
    this.strut=max(this.strut,severity)
  }
  hardLanding(impact:number,pitch:number,roll:number){
    if(this.tracked||this.disabled||impact<=11)return
    const level=smooth(11,23,impact)
    for(let i=0;i<4;i++){
      const angle=(i>=2?pitch:-pitch)+(i%2?-roll:roll)
      this.bend(i,level*clamp(.42+angle*2.4,.07,1))
    }
    this.revision++
  }
  readonly trim=new Vector4(0,0,0,0) // two mirror yaw angles, nose and tail flex
  readonly pulse=new Vector4(0,0,0,0) // pitch, roll, compression, elapsed time
  readonly mirrors=new Vector2(1,1)
  // 车身载荷和车轮接地分开计算，避免制动点头改变地面探针。
  readonly load=new Vector4(0,0,0,0)
  rideHeight=0
  bay?:Bay
  axleHalf:number
  tireRadius=.314
  private readonly topStrike:number
  doorless=false
  tracked=false
  brakeHeat=0
  jetHeat=0
  roadWave=0
  playerCause=0
  flat=0
  private readonly pressure=[1,1,1,1]
  get hoodGone(){return !!(this.lost&hoodBit)}
  doorGone(side:number){return !!(this.lost&doorBit(side))}
  tireScale(i:number){return this.pressure[i]??1}
  puncture(i:number){
    if(!Number.isInteger(i)||i<0||i>3||this.tracked||this.wrecked||this.flat&(1<<i))return false
    this.flat|=1<<i
    this.pressure[i]=.91
    this.jolt(.54,i%2?1:-1,i>=2?1:-1)
    this.revision++
    return true
  }
  // Bits 0..3 are side mirrors and bumpers. Bits 4..7 are front, rear
  // and quarter panes. Only fresh fractures emit fragments, never a load.
  lost=0
  pending=0
  integrity=1
  fireLeft=0
  blastAge=-1
  get burning(){return this.fireLeft>0}
  get wrecked(){return this.blastAge>=0}
  get disabled(){return this.burning||this.wrecked}
  revision=0
  private shockTime=0
  private shockLoss=0
  private impulse=0
  private x=0
  private z=0
  private left=0
  private right=0
  private age=1
  private lastFace=0
  private lastU=0
  constructor(readonly width:number,readonly length:number,readonly mirrorZ=width<1.7?.418:.626,
    readonly bulbs?:{x:number;y:number;tail:number},readonly open=width<1.7,
    readonly rear=-1.319,readonly sideEnd=-.258,readonly sidePanes=1){
    this.axleHalf=width<1.7?1.02:1.31
    this.topStrike=max(.79,bulbs?.y??0,bulbs?.tail??0)
  }
  settle(){
    this.pending=0
    this.load.setScalar(0)
    this.brakeHeat=this.jetHeat=this.playerCause=this.roadWave=0
    for(let i=0;i<4;i++)this.pressure[i]=this.flat&(1<<i)?.69:1
    this.trim.set(0,0,0,0)
    this.pulse.set(0,0,0,0)
    this.wheels.fill(0)
    this.impulse=this.x=this.z=this.left=this.right=this.lastFace=0
    this.shockLoss=this.shockTime=0
    this.age=1
  }
  reset(){
    this.settle()
    if(this.scars.length||this.integrity<1||this.disabled||this.lost||this.flat||this.strut||this.engine){
      this.integrity=1;this.fireLeft=0;this.blastAge=-1
      this.flat=0;this.pressure.fill(1)
      this.lost=0;this.mirrors.set(1,1)
      this.engine=this.strut=0;this.bogies.fill(0);this.hinges.set(0,0)
      this.scars.length=0
      this.lamps.set(1,1,1,1)
      this.revision++
    }
  }
  condition():Condition{
    const state:Condition={integrity:this.integrity,fireLeft:this.fireLeft,blastAge:this.blastAge}
    if(this.lost)state.lost=this.lost
    if(this.flat)state.flat=this.flat
    if(this.engine)state.engine=this.engine
    if(this.strut)state.bogies=this.bogies.slice()
    if(!this.wrecked&&this.lamps.lengthSq()<4)state.lamps=this.lamps.toArray()
    return state
  }
  // Only the strongest contact in a short cluster damages the chassis.
  // A single impact can still scuff several panels and both bumper mounts.
  collision(loss:number){
    if(this.disabled||!Number.isFinite(loss)||loss<=0)return
    if(this.shockTime<=0){
      this.shockTime=.32
      this.shockLoss=0
    }
    if(loss<=this.shockLoss)return
    this.damage((loss-this.shockLoss)*collisionScale)
    this.shockLoss=loss
  }
  damage(loss:number){
    if(this.wrecked||!Number.isFinite(loss)||loss<=0)return
    this.integrity=max(0,this.integrity-loss)
    if(!this.burning&&this.integrity<=ignitionThreshold+1e-8){
      this.integrity=min(ignitionThreshold,this.integrity)
      this.fireLeft=fireDuration
    }
    this.revision++
  }
  // Simulation clock only. LOD, paused frames and relighting must never
  // speed up the countdown or repeat a blast that happened before saving.
  tick(dt:number){
    if(!(dt>0&&Number.isFinite(dt)))return false
    if(this.brakeHeat)this.brakeHeat=max(0,this.brakeHeat-dt*(.048+.127*this.brakeHeat))
    if(this.jetHeat)this.jetHeat=max(0,this.jetHeat-dt*(.121+.29*this.jetHeat))
    if(this.flat)for(let i=0;i<4;i++)if(this.flat&(1<<i))this.pressure[i]=max(.69,this.pressure[i]-dt*2.1)
    this.shockTime=max(0,this.shockTime-dt)
    if(this.playerCause>0)this.playerCause=max(0,this.playerCause-dt)
    if(this.roadWave>0)this.roadWave=max(0,this.roadWave-5.8*dt)
    if(this.wrecked){this.blastAge+=dt;return false}
    if(!this.burning)return false
    this.fireLeft=max(0,this.fireLeft-dt)
    if(this.fireLeft>1e-7)return false
    return this.wreck()
  }
  // Both the timed fire and an immediate game event enter the same terminal
  // state. A second contact cannot restart the burst or its audio.
  wreck(){
    if(this.wrecked)return false
    this.fireLeft=this.integrity=this.blastAge=0
    this.lamps.setScalar(0)
    this.jolt(1,0,.53)
    this.revision++
    return true
  }
  save():Scar[]{return this.scars.map(a=>[...a])}
  restore(data:unknown,condition?:Partial<Condition>){
    this.reset()
    if(!Array.isArray(data))return
    for(const row of data.slice(0,maxScars)){
      if(!Array.isArray(row)||row.length!==5)continue
      const [face,u,y,f,s]=row
      if(![face,u,y,f,s].every(Number.isFinite)||!faces.includes(face)||abs(u)>(abs(face)===1?this.length:this.width)*.5+.001||
        y<.22||y>this.topStrike||f<=0||f>1||abs(s)>1)continue
      this.scars.push([face,u,y,f,s])
    }
    if(this.scars.length){
      if(typeof condition?.lost==='number'&&Number.isInteger(condition.lost)&&condition.lost>0&&condition.lost<2048)
        this.lost=condition.lost&(this.doorless?hoodBit|12:2047)
      this.rebuild()
      const lights=condition?.lamps
      if(Array.isArray(lights)&&lights.length===4)for(let i=0;i<4;i++){
        const saved=lights[i]
        if(Number.isFinite(saved)&&saved>=0&&saved<=1)this.lamps.setComponent(i,min(this.lamps.getComponent(i),saved))
      }
      this.pending=0
    }
    const flat=condition?.flat
    const struts=condition?.bogies,motor=condition?.engine
    if(typeof motor==='number'&&Number.isFinite(motor))this.engine=max(this.engine,sat(motor))
    if(!this.tracked&&Array.isArray(struts)&&struts.length===4){
      for(let i=0;i<4;i++)if(Number.isFinite(struts[i]))this.bend(i,sat(struts[i]))
    }
    if(this.engine||this.strut)this.revision++
    if(!this.tracked&&typeof flat==='number'&&Number.isInteger(flat)&&flat>0&&flat<16){
      this.flat=flat
      for(let i=0;i<4;i++)if(flat&(1<<i))this.pressure[i]=.69
      this.revision++
    }
    const hp=condition?.integrity
    if(typeof hp!=='number'||!Number.isFinite(hp)||hp<0||hp>1)return
    this.integrity=hp
    const age=condition?.blastAge,time=condition?.fireLeft
    if(hp===0&&typeof age==='number'&&Number.isFinite(age)&&age>=0){
      // Retain the embers but skip the one-shot flash on reload.
      this.blastAge=clamp(age,3.1,120)
      this.lamps.setScalar(0)
    }else if(hp<=ignitionThreshold+1e-8){
      this.fireLeft=typeof time==='number'&&Number.isFinite(time)&&time>0?min(fireDuration,time):fireDuration
    }
    if(hp<1)this.revision++
  }
  private rebuild(){
    const mini=this.width<1.7
    const old=this.lost
    this.hinges.set(0,0)
    // 同一处凹痕被后一次撞击覆盖时，已经破损的车灯仍然要等到维修才能恢复。
    let mounts=0
    for(const [face,u,y,f,shear] of this.scars){
      const front=face===2||abs(face)===1&&u>0
      if(f>.42){
        const end=abs(face)===2,load=smooth(.42,1,f)*(1-.65*abs(shear))
        const edge=end?abs(u)/(.5*this.width):1
        const axle=end?smooth(.27,.87,edge)*.68:1-smooth(.12,.24+this.tireRadius,abs(abs(u)-this.axleHalf))
        if(!this.tracked&&axle>0){
          const i=(front?2:0)+((end?u:face)>0?1:0)
          this.bend(i,load*axle*(1-smooth(.51,.93,y)))
        }
        if(front===((this.bay?.z??1)>0)){
          const cover=end?1-.75*smooth(.26,1,edge):.36*smooth(this.axleHalf-.45,this.axleHalf,abs(u))
          this.engine=max(this.engine,load*cover)
        }
        if(!end&&!this.doorless){
          const i=face>0?0:1
          // A dent at the rear handle displaces the grip only. A strike
          // next to the front jamb also binds the hinge itself.
          const strain=load*(1-smooth(.22,.63,abs(u-this.mirrorZ)))
          this.hinges.setComponent(i,max(this.hinges.getComponent(i),strain))
        }
      }
      if(abs(face)===2){
        const wide=this.width*.5
        if(f>.865&&abs(u)<wide*.46||f>.96&&abs(u)<wide*.87)this.lost|=front?4:8
        if(!this.doorless&&f>.918&&(front||!this.open))this.lost|=front?16:32
        if(front!==this.tracked&&f>.74){
          if(abs(u)<wide*.32){
            if(f>.93&&y>.664)this.lost|=hoodBit
            if(f>.945)mounts|=1
          }else mounts|=u>0?2:4
        }
      }else if(!this.doorless){
        if(f>.936&&abs(shear)<.78&&abs(u-this.mirrorZ+.53)<.392&&(y>.575||f>.988))
          this.lost|=doorBit(face)
        if(f>.618&&abs(u-this.mirrorZ)<.76)this.lost|=face===1?1:2
        if(!this.open&&f>.76&&u>=this.rear-.25&&u<=this.sideEnd+.54)this.lost|=face===1?64:128
      }
      for(const s of [1,-1]){
        const x=s*(this.bulbs?.x??(mini?.485:.561))
        const off=abs(face)===2?abs(u-x)
          :face===s?this.length*.5-abs(u)+.07:2
        const level=front?this.bulbs?.y??(mini?.61:.55):this.bulbs?.tail??(mini?.6:.64)
        const reach=1-smooth(.12,.64+.13*f,off)
        const strain=f*reach*(1-.57*smooth(.12,.46,abs(y-level)))
        const index=(front?0:2)+(s>0?0:1)
        const health=1-smooth(.18,.71,strain)
        this.lamps.setComponent(index,min(this.lamps.getComponent(index),health))
      }
    }
    if(mounts===7)this.lost|=hoodBit
    this.pending|=this.lost&~old
    this.mirrors.set(this.lost&257?0:1,this.lost&514?0:1)
    this.revision++
  }
  // All inputs are body-local. The normal decides which face took a
  // corner hit, independently of which way the driver was travelling.
  strike(x:number,y:number,z:number,nx:number,nz:number,force:number,shear=0){
    if(this.wrecked||!Number.isFinite(x+y+z+nx+nz+force+shear)||force<.045)return
    // A rounded corner of the collision capsule is set back from the
    // painted valance. Include such witnesses when the nearer panel is
    // still the nose or tail (e.g. a post directly in front of a lamp).
    const end=abs(nz)>abs(nx)||abs(nz)>.5&&abs(z)*this.width>abs(x)*this.length,f=sat(force)
    const face=end?(nz>0?2:-2):nx>0?1:-1
    if(!end&&y<max(.34,this.tireRadius*1.863)&&abs(abs(z)-this.axleHalf)<max(.237,this.tireRadius*1.067)&&f>.71&&abs(shear)<.94)
      this.puncture((z>0?2:0)+(face>0?1:0))
    const half=(end?this.width:this.length)*.5
    const u=fixed(clamp(end?x:z,-half,half))
    // A simulation frame can contain several sweeps of the same post.
    // A sustained rub can still leave a trail as contact moves along a door.
    if(this.age<.22&&this.lastFace===face&&abs(u-this.lastU)<.36&&f<=this.impulse+.1)return
    this.lastFace=face;this.lastU=u
    this.jolt(f,end?clamp(x/half,-1,1)*.66:face,end?face*.5:clamp(z/half,-1,1)*.62)
    const row:Scar=[face,u,fixed(clamp(y,.22,this.topStrike)),fixed(f),fixed(clamp(shear,-1,1))]
    // Reserve three stations per face. Repeated impacts deepen a dent
    // without evicting unrelated damage on the other side of the car.
    const station=(v:number)=>v<-.34*half?-1:v>.34*half?1:0
    const i=this.scars.findIndex(a=>a[0]===face&&station(a[1])===station(u))
    if(i<0){
      if(this.scars.length===maxScars)return
      this.scars.push(row)
    }else{
      const old=this.scars[i]
      const combined=fixed(min(1,max(f,old[3])+.32*min(f,old[3])))
      if(f<old[3]*.73){
        if(old[3]===combined)return
        old[3]=combined
      }else{
        row[3]=combined
        this.scars[i]=row
      }
      // Contact effects use the most recently struck panel, including
      // when a new hit deepens an older dent.
      if(i<this.scars.length-1)this.scars.push(this.scars.splice(i,1)[0])
    }
    this.rebuild()
  }
  jolt(strength:number,x=0,z=0){
    this.age=0;this.impulse=sat(strength)
    this.x=x;this.z=z
    this.left=this.impulse*(.45+.55*x)
    this.right=this.impulse*(.45-.55*x)
  }
  advance(dt:number){
    if(this.age>=1||dt<=0)return
    const t=this.age=min(1,this.age+dt)
    if(t===1){
      this.trim.set(0,0,0,0);this.pulse.set(0,0,0,0)
      return
    }
    // Sample the damped response analytically, independent of frame rate.
    const load=this.impulse*Math.exp(-7.7*t)*sin(19*t)
    const flex=this.impulse*.032*Math.exp(-9.3*t)*sin(36*t)
    const mirror=.29*Math.exp(-7.9*t)*sin(44*t)
    this.pulse.set(.046*this.z*load,-.054*this.x*load,-.036*load,t)
    this.trim.set(mirror*this.left,-mirror*this.right,flex*max(0,this.z),flex*max(0,-this.z))
  }
}
