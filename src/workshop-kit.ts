import {Mesh,ShaderMaterial,DoubleSide,type Object3D} from 'three'
import {Build,GeometrySet,K} from './geometry'
import {half,PI,TAU,sin,cos,clamp,damp,type Pt} from './math'
import type {City} from './city'
import type {Car} from './motors-chassis'
import {chrome,graphite,ink,lily,ring,disk,panel,sides,steel,type Car as Shape} from './automobile-parts'
import {coachSize,dirt,doorless,modelOf,models,type GarageId,type VehicleId} from './automobile-models'
import {roofHeight,tipOf} from './automobile-special'
import {bindTrim,clipTrim,markTrim} from './vehicle-wear'

const tones={mini:0x53cabb,sedan:0x4173a8}
export function stock(id:VehicleId){
  const body=id==='dirtbike'?dirt:id==='mini'||id==='sedan'?coachSize(id,tones[id]):models[id]
  return {paint:body.tone,trim:body.trim,mark:0,rim:0,tire:0,wing:0,skirt:0,plate:id==='mini'?716:id==='sedan'?508:
    id==='dirtbike'?1012:1001+Object.keys(models).indexOf(id),beam:0,glass:0,engine:100,brake:100,steer:100,spring:100,boost:0,
    rise:0,wide:0,glow:0,charm:0,wiper:0}
}
export type Setup=ReturnType<typeof stock>
export function readSetup(id:VehicleId,input?:Partial<Setup>){
  const q=stock(id)
  if(input&&typeof input==='object'){
    const span:Setup={paint:0xffffff,trim:0xffffff,mark:4,rim:3,tire:3,wing:3,skirt:2,plate:9999,
      beam:3,glass:2,engine:130,brake:140,steer:125,spring:145,boost:2,rise:5,wide:2,glow:5,charm:3,wiper:3}
    for(const k of Object.keys(span) as (keyof Setup)[]){
      const v=input[k]
      if(typeof v==='number'&&Number.isFinite(v))q[k]=clamp(Math.round(v),
        k==='spring'?65:k==='engine'||k==='brake'||k==='steer'?75:k==='rise'?-5:0,span[k])
    }
    if(id==='truck'||id==='tow'||id==='dozer'||id==='dirtbike')q.wing=0
    if(doorless(id)||id==='dirtbike')q.glass=q.wide=q.mark=q.skirt=q.charm=q.wiper=0
    if(id==='dozer')q.tire=q.rim=0
    if(id==='dirtbike')q.glow=q.beam=q.boost=q.tire=q.rim=0
  }
  return q
}
// Always recompute from the unmodified numbers. Reapplying a saved build,
// suspending it in a race and loading it again must never compound gains.
export function tune(car:Car,q:Setup,standard=false){
  const d=car.rig.root.userData,id=modelOf(car)
  const first=d.baseSpec??={...car.spec}
  const out=car.spec
  d.tuned=out
  const trail=id==='suv'?.88:id==='monster'||id==='dozer'?1:id==='rally'?.63:0
  const width=standard?0:q.wide*.045
  if(!Number.isFinite(d.stockTrack))d.stockTrack=d.wheelDims?.track
  if(d.wheelDims)d.wheelDims.track=d.stockTrack+width
  car.widthExtra=width
  car.rideHeight=standard?0:q.rise*.01
  if(standard){
    Object.assign(out,first)
    car.spring=car.tireGrip=car.boostFactor=1
    d.boostDuration=1.35
    car.offroad=trail
    return
  }
  // Passenger and cargo load consume some of the available tractive and
  // braking force. Leave the rigid body's collision inertia consistent.
  const load=first.mass/(first.mass+(d.payload??0))
  out.power=first.power*q.engine*.01*load
  out.top=first.top*(1+(q.engine-100)*.004)
  out.brake=first.brake*q.brake*.01*load
  out.lock=first.lock*q.steer*.01
  out.turn=first.turn*(1+(q.steer-100)*.0019)
  car.spring=q.spring*.01
  car.tireGrip=[1,1.145,.973,.743][q.tire]
  car.offroad=Math.max(trail,[0,0,.917,.04][q.tire])
  if(width)car.tireGrip*=1+width*.47
  if(id==='supercar'&&d.aero){
    car.tireGrip*=1.17
    out.top*=.924
    out.brake*=1.09
  }else if(id==='rally'&&d.gravel){
    car.offroad=1
    car.spring*=.78
    car.tireGrip*=.94
    out.lock*=1.095
  }
  car.boostFactor=[1,.82,1.22][q.boost]
  d.boostDuration=[1.35,2.15,1.05][q.boost]
}

// Each numeral uses the same seven segments. A custom number cannot allocate
// an unlimited sequence of permanent entries in the campus sign atlas.
function plate(g:Build,n:number,accent:number){
  panel(g,0,0,0,.417,.152,.029,.012,ink)
  panel(g,0,0,.002,.393,.134,.006,.009,chrome,K.car,2)
  panel(g,0,0,.004,.38,.12,.004,.009,0x14335a)
  lily(g,-.142,-.005,.006,.041,accent,K.car)
  const bits=[63,6,91,79,102,109,125,7,127,111]
  for(let i=0;i<4;i++){
    const mask=bits[Math.floor(n/10**(3-i))%10],x=-.062+.071*i
    for(let j=0;j<7;j++){
      if(!(mask&1<<j))continue
      const hor=j===0||j===3||j===6
      const y=j===0?.041:j===3?-.041:j===6?0:j===1||j===5?.02:-.02
      const a=x+(hor?0:j===1||j===2?.022:-.022),w=hor?.023:.005,h=hor?.005:.021
      g.quad([a-w,y-h,.006],[a+w,y-h,.006],[a+w,y+h,.006],[a-w,y+h,.006],0xf2fcff,K.plain)
    }
  }
}
function accessories(g:Build,c:Shape,id:GarageId,q:Setup){
  const {W,B}=c,custom=id!=='mini'&&id!=='sedan'&&id!=='taxi'
  const low=id==='sports'||id==='mini'||id==='supercar'
  for(const s of sides){
    if(id==='dozer'&&s>0)continue
    const ends=markTrim(g)
    const y=id==='monster'?1.001:id==='dozer'?.749:id==='kart'?.171:custom?low?.333:.371:id==='mini'?s>0?.31:.48:s>0?.351:.444
    const z=B+(custom?.087:id==='mini'?s>0?.108:.046:s>0?.085:.074)
    plate(g.at(0,y,s*z,s>0?0:PI),q.plate,q.trim)
    if(q.skirt){
      const a=q.skirt===2?graphite:q.trim,h=low?.1:id==='monster'?.666:custom?.194:.14
      const d=g.at(0,h,s*(B-.024),s>0?0:PI)
      d.bevel(0,0,0,W*1.886,.066,.194,a,K.car,.013)
      d.box(0,.016,.104,W*1.616,.019,.016,q.paint,K.car)
      if(q.skirt===2)for(let i=-3;i<=3;i++)d.bevel(i*.19,-.037,.008,.016,.062,.167,ink,K.rubber,.006)
    }
    ends(2*s)
    if(q.skirt){
      const a=q.skirt===2?graphite:q.trim,h=low?.1:id==='monster'?.666:custom?.194:.14
      const length=(c.A-c.arch)*2
      g.bevel(s*(W-.034),h,0,.106,.092,length,a,K.car,.017)
      g.box(s*(W+.021),h+.019,0,.008,.013,length*.93,q.paint,K.car)
    }
  }
  if(q.wing&&id!=='truck'&&id!=='tow'&&id!=='supercar'){
    const tall=id==='suv'||id==='bus'||id==='rally'
    const base=tall?roofHeight(c,id)+(id==='rally'?.122:.014):id==='sports'?.737:id==='mini'?.781:id==='monster'?1.532:id==='kart'?.285:.847
    const z=tall?c.rear-.036:id==='monster'||id==='kart'?-B+.076:-B+.175
    const height=q.wing===1?.097:q.wing===3?.286:tall?.151:.261
    const width=W*(q.wing===1?1.512:1.8)
    for(const s of sides){
      g.beam([s*.366,base-.04,z+.063],[s*.366,base+height,z],.063,.042,ink,K.rubber)
      if(q.wing>1)g.bevel(s*width*.5,base+height-.036,z,.038,q.wing===3?.207:.12,.272,q.paint,K.car,.014)
    }
    g.bevel(0,base+height,z,width,.051,.226,q.trim,K.car,.021)
    g.box(0,base+height+.022,z-.108,width-.041,.025,.019,q.paint,K.car)
    if(q.wing===3)g.bevel(0,base+height+.107,z-.036,width,.042,.144,q.paint,K.car,.014)
  }
}

// Both the outer lip and the barrel grow from the existing wheel opening.
function fenders(g:Build,c:Shape,q:Setup){
  const w=.045*q.wide,r=c.arch
  for(const s of sides)for(const axle of sides){
    const point=(i:number,x:number,h:number):Pt=>{
      const a=i*PI/16
      return [s*(c.W+x),c.R+(r+h)*sin(a),c.A*axle+(r+h)*cos(a)]
    }
    for(let i=0;i<16;i++){
      const j=i+1
      const strip=(x:number,y:number,u:number,v:number,color:number)=>{
        g.quad(point(i,x,y),point(j,x,y),point(j,u,v),point(i,u,v),color,K.car)
      }
      strip(-.077,.029,w-.012,.044,q.paint)
      strip(w-.012,.044,w,.025,q.paint)
      strip(w,.025,w,0,q.wide===2?q.trim:q.paint)
      strip(w,0,-.102,.001,ink)
      if(q.wide===2&&i%3===0)g.oval(...point(i,w+.002,.021),.006,.011,.011,chrome,K.car,5,3)
    }
  }
}

function wheels(g:Build,c:Shape,q:Setup){
  const d=g.at(0,0,0,half),r=c.R,b=c.tread*.5
  if(q.rim){
    const z=b+.019,n=[0,6,10,5][q.rim],accent=q.rim===1?chrome:q.rim===2?0xd6a356:q.trim
    disk(d,0,0,z,r*.622,.014,0x202631,K.rubber,24)
    ring(d,0,0,z+.001,r*.68,r*.58,accent,K.car,24)
    for(let i=0;i<n;i++){
      const a=TAU*i/n
      const p=(k:number,u:number,h:number):Pt=>[r*k*cos(a+u),r*k*sin(a+u),z+h]
      const turn=q.rim===2?.376:.026,span=q.rim===1?.22:.127
      d.quad(p(.16,-.273,.006),p(.62,turn-span,.002),p(.62,turn+span,.002),p(.16,.273,.006),accent,K.car)
      if(q.rim===3)disk(d,...p(.453,0,.009),.013,0,chrome,K.car,6)
    }
    disk(d,0,0,z+.011,r*.207,.007,steel,K.car,12)
    disk(d,0,0,z+.012,r*.146,.004,q.paint,K.car,12)
    lily(d,0,-.005,z+.013,r*.106,chrome,K.car)
  }
  if(q.tire){
    const color=q.tire===1?0xe7dfcc:q.tire===2?0x3c444b:0xf35638
    ring(d,0,0,b+.004,r*.835,r*.791,color,K.rubber,28)
    if(q.tire===2)for(let i=0;i<24;i++){
      const a=TAU*i/24
      const p=(t:number,u:number,h:number):Pt=>[r*t*cos(a+u),r*t*sin(a+u),h*b]
      d.quad(p(.858,-.064,1.07),p(1.016,-.073,.818),p(1.016,.069,.818),p(.858,.062,1.07),graphite,K.rubber)
      d.quad(p(1.016,-.073,.818),p(1.016,-.02,-.828),p(1.016,.122,-.828),p(1.016,.069,.818),0x333842,K.rubber)
    }
  }
}
function decal(g:Build,side:number,q:Setup){
  if(q.mark===1){
    for(let i=-1;i<=1;i++){
      const x=i*.132
      g.quad([x-.117,-.093,0],[x-.018,-.093,0],[x+.117,.093,0],[x+.018,.093,0],q.trim,K.car)
    }
  }else if(q.mark===2){
    disk(g,0,0,0,.116,0,q.trim,K.car,20)
    ring(g,0,0,.001,.105,.094,q.paint,K.car,20)
    lily(g,0,-.005,.002,.079,chrome,K.car)
  }else if(q.mark===4){
    const gold=0xffd477
    const p=(i:number,r:number,z:number):Pt=>[cos(i*PI/8)*r,sin(i*PI/8)*r,z]
    for(let i=0;i<16;i++){
      const a=i%2?.073:i%4?.124:.163,b=(i+1)%2?.073:(i+1)%4?.124:.163
      g.tri([0,0,.003],p(i,a,0),p(i+1,b,0),i%2?gold:q.trim,K.car)
    }
    ring(g,0,0,.002,.118,.11,gold,K.car,24)
    disk(g,0,0,.004,.038,.003,chrome,K.car,12)
    for(const s of sides)for(let j=0;j<3;j++){
      const u=s*(.173+j*.06)
      g.quad([u-.027,0,0],[u,.029,0],[u+.027,0,0],[u,-.029,0],gold,K.car)
    }
  }else{
    for(let i=-5;i<5;i++){
      const x=i*.067,y=side*sin(i*.866)*.045,v=side*sin((i+1)*.866)*.045
      g.quad([x,y-.032,0],[x+.067,v-.032,0],[x+.067,v+.032,0],[x,y+.032,0],q.trim,K.car)
    }
  }
}

function pendant(g:Build,k:number,accent:number){
  const gold=0xf2c56e
  g.rod([0,0,0],[0,-.097,0],.0023,0x7c3542,K.cloth,5)
  g.oval(0,-.091,0,.009,.008,.009,gold,K.gold,8,4)
  const a=g.at(0,-.127,0,PI)
  if(k===1){
    disk(a,0,0,.006,.035,.012,accent,K.enamel,20)
    ring(a,0,0,.007,.036,.03,gold,K.gold,20)
    lily(a,0,-.003,.008,.024,chrome,K.car)
  }else if(k===2){
    const point=(i:number):Pt=>[sin(i*PI/5)*(i%2?.018:.041),cos(i*PI/5)*(i%2?.018:.041),0]
    for(let j=0;j<10;j++)for(const s of sides)a.tri(point(j),point(j+1),[0,0,s*.016],j%2?accent:gold,K.gold)
  }else{
    a.oval(0,0,0,.038,.033,.038,0xc23d31,K.cloth,12,7)
    for(const s of sides)a.post(0,s*.03-.004,0,.019,.008,gold,10,K.gold)
    for(let i=-2;i<=2;i++)a.rod([i*.005,.028,.004],[i*.017,0,.035],.0017,gold,K.gold,4)
  }
  a.post(0,-.051,0,.006,.021,gold,8,K.gold)
  a.post(0,-.089,0,.009,.041,k===3?0xcc3541:accent,8,K.cloth,.004)
}

// Keep optional pieces off all stock traffic. A kit is rebuilt only when
// its geometry or colour changes, never when the engine sliders move.
export class WorkshopKit{
  private exterior:Mesh[]=[]
  private arches:Mesh[]=[]
  private hanging:Mesh[]=[]
  private rims:Mesh[]=[]
  private decals:Mesh[]=[]
  private windows:Mesh<Mesh['geometry'],ShaderMaterial>[]=[]
  private damage?:ReturnType<typeof clipTrim>
  private disabled=false
  private brokenWindows=0
  private raised=0
  private previous?:Setup
  private factory=false
  private initial?:Setup
  private shape:Shape
  private body:Object3D
  constructor(private car:Car,private city:City,private id:GarageId){
    const root=car.rig.root
    if(id==='mini'||id==='sedan')this.initial=stock(id)
    this.shape=coachSize(car.kind,0,modelOf(car))
    this.body=root.getObjectByName('车身与内饰')!.parent!
    root.userData.operate=(dt:number,disabled:boolean)=>{
      this.damage?.(car.wear.lost)
      const changed=this.disabled!==disabled
      if(changed){
        for(const set of [this.exterior,this.rims,this.decals,this.arches])for(const item of set)item.visible=!disabled
        this.disabled=disabled
      }
      if(this.arches.length)this.arches[0].visible=!disabled&&car.widthExtra>0
      if(!this.windows.length)return
      const target=disabled?0:root.userData.windowLevel,broken=car.wear.lost&3
      if(!changed&&target===this.raised&&broken===this.brokenWindows)return
      this.brokenWindows=broken
      this.raised=damp(this.raised,target,8,dt)
      if(Math.abs(target-this.raised)<.003)this.raised=target
      if(!this.raised&&!root.userData.windowLevel){this.clearWindows();return}
      for(let i=0;i<this.windows.length;i++){
        const p=this.windows[i]
        p.scale.y=Math.max(.002,this.raised)
        p.visible=!disabled&&this.raised>.003&&!(broken&(i===0?2:1))
      }
    }
  }
  private geometry(fn:(g:Build)=>void){
    const set=new GeometrySet(this.city.space,this.city.studio.atlas,true)
    fn(new Build(set))
    return bindTrim(set,set.get(0,0,0).finish())
  }
  private add(set:Mesh[],parent:Object3D,geo:Mesh['geometry'],name:string){
    const mesh=new Mesh(geo,this.city.studio.scenery)
    mesh.name=name
    mesh.visible=!this.disabled
    mesh.matrixAutoUpdate=false
    parent.add(mesh)
    set.push(mesh)
  }
  private clear(set:Mesh[]){
    // Four wheel trims share their geometry. Door decals have separate
    // local frames. The city shader is not owned by any of these meshes.
    for(let i=0;i<set.length;i++){
      const mesh=set[i]
      mesh.removeFromParent()
      if(!i||mesh.geometry!==set[i-1].geometry)mesh.geometry.dispose()
    }
    set.length=0
  }
  private clearWindows(){
    if(this.windows.length)this.windows[0].material.dispose()
    this.clear(this.windows)
  }
  dispose(){
    this.clear(this.exterior)
    this.clear(this.arches)
    this.clear(this.hanging)
    this.clear(this.rims)
    this.clear(this.decals)
    this.clearWindows()
    this.damage=undefined
    this.car.rig.root.userData.operate=undefined
    this.car.rig.root.userData.swing=undefined
    this.car.rig.root.userData.neonOn=0
  }
  apply(q:Setup){
    const root=this.car.rig.root,data=root.userData,c=this.shape,id=this.id
    this.cabin(q)
    const old=this.previous,base=this.initial
    if(q.charm!==old?.charm||q.charm&&q.trim!==old.trim){
      this.clear(this.hanging)
      data.swing=undefined
      if(q.charm){
        this.add(this.hanging,this.body,this.geometry(g=>pendant(g,q.charm,q.trim)),'后视镜挂件')
        const item=this.hanging[0]
        item.position.set(.059,(c.mini?1.315:1.358)+(data.cabY??0)-.021,(c.mini?.271:.24)+(data.mirrorZ??0))
        item.matrixAutoUpdate=true
        let x=0,z=0
        data.swing=(dt:number,dive:number,lean:number,disabled:boolean)=>{
          item.visible=!disabled
          const step=Math.min(.034,dt),a=item.rotation
          x+=(clamp(-dive*9,-.41,.41)-a.x)*step*71-x*step*4.3
          z+=(clamp(lean*11,-.52,.52)-a.z)*step*71-z*step*4.3
          a.x+=x*step;a.z+=z*step
        }
      }
    }
    if(q.glow!==old?.glow||q.trim!==old.trim){
      const color=[0,0x159fff,0xfb398f,0xffbd21,0x19ffd6,q.trim][q.glow]
      data.neon?.set((color>>>16)/255,(color>>8&255)/255,(color&255)/255,+!!q.glow)
      data.neonOn=+!!q.glow
    }
    const factory=!!base&&q.paint===base.paint&&q.trim===base.trim&&q.plate===base.plate&&
      !q.mark&&!q.rim&&!q.tire&&!q.wing&&!q.skirt&&!q.wide
    const color=q.paint!==old?.paint,trim=q.trim!==old?.trim
    if(color||trim||factory!==this.factory){
      if(factory)data.respray()
      else data.respray(q.paint,q.trim)
    }
    if(factory!==this.factory||trim||q.plate!==old?.plate||q.wing!==old.wing||q.skirt!==old.skirt||
        color&&(q.wing||q.skirt)){
      this.clear(this.exterior)
      this.damage=undefined
      if(!factory){
        const geo=this.geometry(g=>accessories(g,c,id,q))
        this.damage=clipTrim(geo)
        this.damage?.(this.car.wear.lost)
        this.add(this.exterior,this.body,geo,'车牌与外饰')
        if(id==='supercar'){
          const foil=this.body.getObjectByName('主动尾翼')!
          foil.scale.x=[1,.819,1.116,1.118][q.wing]
          data.aeroHeight=[0,0,.077,.065][q.wing]
          if(q.wing===3)this.add(this.exterior,foil,this.geometry(g=>{
            g.bevel(0,.112,-.047,1.659,.039,.161,q.paint,K.car,.016)
            for(const s of sides)g.bevel(s*.811,.037,-.037,.027,.098,.122,q.trim,K.car,.01)
          }),'双层翼片')
        }
      }
    }
    if(q.wide!==old?.wide||q.wide&&(color||trim)){
      this.clear(this.arches)
      if(q.wide)this.add(this.arches,this.body,this.geometry(g=>fenders(g,c,q)),'宽体轮眉')
    }
    if(q.rim!==old?.rim||q.tire!==old.tire||color&&q.rim||trim&&q.rim===3){
      this.clear(this.rims)
      if(q.rim||q.tire){
        const wheel=this.geometry(g=>wheels(g,c,q))
        for(const name of ['前轮','后轮']){
          for(const w of root.getObjectsByProperty('name',name))this.add(this.rims,w,wheel,'选装轮组')
        }
      }
    }
    if(q.mark!==old?.mark||trim&&q.mark||color&&q.mark===2){
      this.clear(this.decals)
      if(q.mark&&!data.doorless){
        for(const s of sides){
          const parent=this.body.getObjectByName(s>0?'驾驶侧车门':'副驾侧车门')!
          const a=c.mini?.015:.191
          const geo=this.geometry(g=>decal(g.at(s*.042,.51+(data.cabY??0),a-parent.position.z+(data.cabZ??0),s*half),s,q))
          this.add(this.decals,parent,geo,'车门贴花')
        }
      }
    }
    this.factory=factory
    this.previous=old?Object.assign(old,q):{...q}
  }
  cabin(q:Setup){
    const data=this.car.rig.root.userData,c=this.shape,id=this.id
    data.beam=q.beam;data.windowLevel=data.doorless?0:q.glass*.5;data.wiper=q.wiper
    if(data.doorless)return
    if(!q.glass&&!this.raised&&this.windows.length)this.clearWindows()
    if(q.glass>0&&!this.windows.length){
      // Share the compiled program and live uniform references. Only this
      // small material wrapper belongs to the kit. ShaderMaterial.clone()
      // would copy the textures and disconnect future style changes.
      const fixed=this.body.getObjectByName('风挡与车灯') as Mesh<Mesh['geometry'],ShaderMaterial>
      const {uniforms,vertexShader,fragmentShader}=fixed.material
      const material=new ShaderMaterial({name:'升降侧窗',uniforms,vertexShader,fragmentShader,
        transparent:true,depthWrite:false,side:DoubleSide})
      material.forceSinglePass=true
      const h=id==='mini'?1.38:id==='taxi'||id==='sedan'?1.424:roofHeight(c,id)
      const tip=id==='mini'?.312:id==='taxi'||id==='sedan'?.281:tipOf(c,id)
      for(const s of sides){
        const door=this.body.getObjectByName(s>0?'驾驶侧车门':'副驾侧车门')!
        const a=(c.mini?-.558:-.253)+(data.cabZ??0),y=(c.mini?.82:.836)+(data.cabY??0)
        const geo=this.geometry(g=>{
          const x=s*(c.W-.09),u=s*(c.W-(h>1.6?.119:.168))
          // Glass mode 11 travels with the door. Its original loss bit,
          // independent of the fixed quarter light, still owns breakage.
          g.quad([x,0,a],[x,0,c.front-.043],[u,h-y,tip],[u,h-y,a-.02],chrome,11,[[-1,0],[1,0],[1,1],[-1,1]])
        })
        const pane=new Mesh(geo,material)
        pane.position.set(-door.position.x,y,-door.position.z)
        pane.name='升降侧窗';pane.visible=false;pane.renderOrder=4
        door.add(pane);this.windows.push(pane)
      }
    }
  }
}
