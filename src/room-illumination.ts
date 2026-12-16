import * as T from 'three'
import {compact} from './build-mode'
import type {City} from './city'
import type {Space} from './space'
import type {DoorView} from './venue-door'
import type {Piece} from './home-plan'
import {venues,type Venue} from './venue-plans'
import {abs,clamp,max,min,rgb,smooth,type Pt} from './math'

// Every floor has its own practical lights, wall tint, exposure and diffuse
// openings. Coordinates are metres in the authored room frame. A positive
// opening admits daylight through the sides, a negative one from the front.
// Optional final lane controls dynamic spill without allocating extra lights.
// 1: fire, 2: phosphor display, 3: utility lamp on the backup circuit.
type Light=[number,number,number,number?,number?,(1|2|3)?]
interface Scheme{
  tint:number
  exposure:number
  opening:number
  bulbs:Light[]
}
const row=(xs:number[],y:number,zs:number[],power=1):Light[]=>xs.flatMap(x=>zs.map(z=>[x,y,z,power] as Light))
function scheme(tint:number,exposure:number,opening:number,...bulbs:Light[]):Scheme{
  return {tint,exposure,opening,bulbs}
}
const gallery='六和阁观景层',hall='六和阁大厅',cab='六和阁升降厅'
const layouts:Record<string,Scheme>={
  [hall]:scheme(0xffd9ac,1.02,-.55,...row([-6.3,6.3],5.46,[-11.41,-2.06,8.4,14.26],1.39),
    [0,2.49,5.4,1.25,0xffbc58],[-4.90,1.9,-2.46,.68],[6.58,1.9,-2.46,.68]),
  [gallery]:scheme(0xffe2b6,.97,.96,...[[3.07,13.56],[13.56,-3.07],[-3.07,-13.56],[-13.56,3.07]].map(([x,z])=>[x,3.75,z,1.4] as Light),
    [0,3.2,-4.4,.91]),
  [cab]:scheme(0xffdfbd,1.02,0,[0,5,0,1.34],[0,11,0,1.34]),
  梅花园教室:scheme(0xfff3da,1.1,.86,...row([-8,-2,4,9],3.2,[-3.2,3.32],.95)),
  炼丹术研究所:scheme(0xffdda6,.96,.35,...row([-3.85,.22],4.18,[-3.93,0,3.93],.93),
    [-7.92,3.56,-4.4,1,0xffb765,1],[4.3,2.35,0,1.42,0x86dadd]),
  丹鼎观测室:scheme(0xffd395,.92,.36,...row([-5.68,1.92],3.61,[-2.98,3.31]),
    [-1.92,2.08,.77,1.32,0xff7f36,1],[-1.73,.46,.46,.62,0xffac5d,1]),
  玄武珍藏馆:scheme(0xffe7c5,.93,-.4,...row([-6.91,6.91],5.75,[-6,0,6],1.49),
    ...row([-12.38,12.38],1.91,[-.4,5.7],.88),[0,6.52,0,1.43]),
  鱼跃面馆:scheme(0xffd8ac,1.05,-.77,...row([-3.327,3.327],3.09,[-3.536,0,3.536],.96),
    [6.88,1.5,-1.57,.83,0xffa552,1]),
  clothes:scheme(0xffeed1,1.09,.61,[0,3,-3.5,.94],...row([-6.14,6.14],2.46,[.39],.68)),
  mart:scheme(0xf0f6ff,1.16,.75,[-4.56,2.3,-4.85,.94,0xbeefff],[4.56,2.3,-4.85,.94,0xbeefff]),
  workshop:scheme(0xeaf4ff,1.04,-.87,...row([-4.317,4.317],3.1,[.25],1.48)),
  dealer:scheme(0xfff7ed,1.1,.87,...row([-5.39,5.39],3.65,[0],1.55)),
  garage:scheme(0xf2f7ff,1.02,0,...row([-8.28,0,8.28],3.95,[-6,6],1.32),
    [3.51,2.8,8.76,.94,0xffe3b5,3],[-4.5,1.98,-2,.61,0xa9ecff],[4.5,1.98,-2,.61,0xa9ecff]),
  furniture:scheme(0xffe2b9,1,.62,...row([-4,4],1.35,[5],.69)),
  tea:scheme(0xffcc99,.96,.56,...row([-3.593,3.593],2.9,[-1.694],1)),
  kitchen:scheme(0xffe3b7,1.09,.58,[0,3,-1,1.1],[2.75,1.22,-5.3,.59,0xffad68]),
  alchemy:scheme(0xffcb96,.94,.33,[0,1.85,-.711,1.6,0xff8638,1]),
  arcade:scheme(0xcbd2ff,.89,0,...[-1,1].flatMap(side=>[-1,0,1].map(i=>
    [side*3.228+i*1.6,1.8,-3.4,1.43,side<0?0xff608e:0x5ce6ff,2] as Light)),
    [-4.31,1.83,1.7,1.26,0x9b67ff],[4.31,1.83,1.7,1.26,0x62acff]),
  gym:scheme(0xe5f6ff,1.11,.75,...row([-9.94,9.94],10.72,[-9.75,-3.25,3.25,9.75],2.13)),
  photo:scheme(0xfff4df,1.06,.27,...row([-3.18,3.18],2.15,[-1.84],.92)),
  home:scheme(0xffdeb7,.97,.61,[-5.09,1.66,4.32,.98,0xffc27f],[2.125,1.18,4.18,.74,0xffbc70]),
  clinic:scheme(0xf6fffb,1.12,.88,[0,1.65,-3.1,.92,0xffedc6,3],
    [5.1,3.4,2.6,.89,0xfff7dd],[5.1,3.4,-2.6,.89,0xfff7dd]),
  station:scheme(0xffdeb4,1.01,.55,[-5.1,2.56,-3.46,1.32,0x8bd8f7],
    [5.69,1.34,2.52,.85,0xffac5a],[1.75,1.53,-3.1,1.04,0xffcf85,3]),
  impound:scheme(0xe4f0ff,1.02,-.62,[4.93,2.41,-3.79,1.24,0xc8ebff],
    [-5.16,2.15,-3.83,.78,0xffdeb2],[0,1.78,-3.1,.83,0xffbd75,3])
}
const fallback=scheme(0xffedda,1,-.53)
type Volume={
  name:string; x:number;y:number;z:number;h:number;w:number;d:number;c:number;s:number
  row:number;octagon:boolean;ready:boolean;plan:Scheme
}
function volume(name:string,x:number,y:number,z:number,w:number,h:number,d:number,c:number,s:number):Volume{
  const plan=layouts[name]??fallback
  const bulbs=plan.bulbs.slice()
  if(!bulbs.length||venues.some(v=>v.id===name)&&!['garage','gym'].includes(name)){
    const power=name==='arcade'?.33:name==='home'||name==='tea'?.79:.96
    bulbs.push(...row([-.276*w,.276*w],h-.28,[-.25*d,.25*d],power))
    if(!['arcade','workshop','impound'].includes(name))bulbs.push(...row([-.276*w,.276*w],h-1.02,[0],.83))
  }
  if(name===gallery)w=d=28.8
  return {name,x,y,z,w:w*.5,h,d:d*.5,c,s,row:0,octagon:name===gallery,ready:false,plan:{...plan,bulbs}}
}
function gap(r:Volume,p:T.Vector3){
  const dx=p.x-r.x,dz=p.z-r.z
  const x=abs(dx*r.c-dz*r.s),z=abs(dx*r.s+dz*r.c)
  return max(x-r.w,z-r.d,r.octagon?(x+z)*.70710678-r.w:-1e3,r.y-.09-p.y,p.y-r.y-r.h)
}

// One contiguous block in the existing street-light lookup, keeping a
// sampler available for local shadows even on 16-unit WebGL2 devices.
// The first 63 samples hold fixtures. The other 31x31 store two layers of
// indirect irradiance and a filtered static accessibility value.
const resolution=31,head=1024-resolution*resolution
export const indoorRows=2*(venues.length+8)
function bake(room:Volume,space:Space,grid:T.DataTexture){
  const data=grid.image.data as unknown as Float32Array
  const {x,y,z,s,c,w,d,plan:{bulbs,tint,opening,exposure}}=room
  const offset=room.row*1024*4
  const direct=bulbs.slice(0,12)
  data.set([...rgb(tint),exposure],offset)
  // Side window centres follow the odd bay grid in the shop envelope.
  const bay=room.y>80&&opening>0&&room.name!=='gym'?2*d/Math.max(3,Math.floor(d/2)|1):0
  data.set([opening,direct.length,room.name==='arcade'?1:0,bay],offset+4)
  direct.forEach(([lx,ly,lz,power=1,tone=tint,mode=0],index)=>{
    data.set([lx,ly,lz,power,...rgb(tone),mode],offset+8+8*index)
  })
  // Exclude mobile props, doors and cross-storey floors. These probes
  // describe diffuse return from the shell and fixed furniture only.
  const mask=new Float32Array(resolution*resolution)
  for(let j=0;j<resolution;j++)for(let i=0;i<resolution;i++){
    const u=(i/15-1)*w,v=(j/15-1)*d,X=x+u*c+v*s,Z=z+v*c-u*s
    let top=0
    for(const b of space.near(X,Z)){
      if(!b.active||!b.solid||b.top<=y+.14||b.bottom>y+2||b.feature==='gate'||b.feature==='vehicle'||
        b.feature==='roof'||b.feature==='ground'||!b.contains(X,Z,.14))continue
      top=max(top,min(3,b.top-y))
    }
    mask[j*resolution+i]=top
  }
  for(let j=0;j<resolution;j++)for(let i=0;i<resolution;i++){
    const u=(i/15-1)*w,v=(j/15-1)*d
    for(let layer=0;layer<2;layer++){
      const h=layer?2.2:.14
      let red=0,green=0,blue=0,mass=0
      for(let by=max(0,j-1);by<=min(30,j+1);by++)for(let bx=max(0,i-1);bx<=min(30,i+1);bx++){
        const m=mask[by*31+bx]
        mass+=smooth(h-.1,h+.96,m)*(bx===i&&by===j?1.75:1)
      }
      for(const [lx,ly,lz,power=1,tone=tint] of bulbs){
        const du=lx-u,dv=lz-v,dy=ly-h
        let flux=power/(1+.085*(du*du+dv*dv+dy*dy))
        for(let k=1;k<=3;k++){
          const t=k*.21,px=clamp(Math.round(i+15*t*du/w),0,30),pz=clamp(Math.round(j+15*t*dv/d),0,30)
          if(mask[31*pz+px]>h+dy*t+.11){flux*=.43;break}
        }
        red+=flux*(tone>>16&255)/255
        green+=flux*(tone>>8&255)/255
        blue+=flux*(tone&255)/255
      }
      const base=offset+4*(head+layer*1024+j*resolution+i)
      data[base]=red/(red+1.63)
      data[base+1]=green/(green+1.63)
      data[base+2]=blue/(blue+1.63)
      data[base+3]=1-min(.32,mass*.049)
    }
  }
  room.ready=true
  grid.needsUpdate=true
}
const slots=9
const vectors=()=>Array.from({length:slots},()=>new T.Vector4())
export class RoomIllumination{
  private grid?:T.DataTexture
  private fixed:Volume[]=[]
  private annex=venues.map(v=>volume(v.id,...v.center,v.w,v.h,v.d,1,0))
  private groups=new WeakMap<T.Group,T.Mesh[]>()
  private live=new WeakMap<Volume,WeakRef<T.Group>>()
  private furnishing:T.Mesh[]=[]
  private layout?:readonly Piece[]
  private homeSpace?:Space
  private portal?:DoorView
  private local?:Volume
  private stage=new T.Scene()
  private lamp=new T.DirectionalLight()
  private list=[this.lamp]
  readonly uniforms={
    enclosureCount:{value:0},
    enclosureCentre:{value:vectors()},
    enclosureAxes:{value:vectors()},
    enclosureRow:{value:new Float32Array(slots)},
    ceilingRow:{value:-1},
    ceilingDepth:{value:null as T.Texture|null},
    ceilingMatrix:{value:this.lamp.shadow.matrix}
  }
  readonly enclosure={value:0}
  // A street-level interior can still see the city through nearby windows.
  get isolated(){return !!this.local&&this.local.y>80&&this.enclosure.value===1&&!this.portal}
  private scene?:T.Scene
  constructor(){
    this.lamp.name='室内顶灯'
    this.stage.onAfterRender=(renderer,_stage,eye)=>renderer.shadowMap.render(this.list,this.scene!,eye)
  }
  attach(interiors:City['interiors'],space:Space,grid:T.DataTexture){
    this.grid=grid
    this.fixed=[]
    for(const r of interiors){
      const g=r.g
      this.fixed.push(volume(r.tag,g.x,g.y,g.z,r.w,r.h,r.d,g.c,g.s))
      if(r.tag===hall){
        const [x,z]=g.xz(0,-8.31)
        this.fixed.push(volume(cab,x,g.y+6.77,z,4.7,11.24,4.7,g.c,g.s))
      }
    }
    if(this.fixed.length>=slots)throw Error('室内光照区域超出登记范围')
    let row=grid.image.height-indoorRows
    for(const r of [...this.fixed,...this.annex]){
      r.row=row
      r.ready=false
      row+=2
    }
    for(const r of this.fixed)bake(r,space,grid)
  }
  prepare(venue:Venue,group:T.Group,space:Space){
    const r=this.annex.find(f=>f.name===venue.id)
    if(!r)return
    this.live.set(r,new WeakRef(group))
    if(r.name==='home')this.homeSpace=space
    if(!r.ready&&this.grid)bake(r,space,this.grid)
    const meshes:T.Mesh[]=[]
    group.traverse(o=>{if(o instanceof T.Mesh&&!o.castShadow)meshes.push(o)})
    this.groups.set(group,meshes)
  }
  // Home furnishings move independently of the built room. Re-evaluate
  // only on a placement or lamp change. All lights contribute to bounce,
  // with up to four nearby practicals evaluated per fragment.
  furnish(all?:readonly Piece[],group?:T.Group){
    this.furnishing.length=0
    group?.traverse(o=>{if(o instanceof T.Mesh&&!o.castShadow)this.furnishing.push(o)})
    if(!all||this.layout===all||!this.grid||!this.homeSpace)return
    const r=this.annex.find(f=>f.name==='home')!
    this.layout=all
    const lamps=all.filter(p=>p.kind==='lamp'&&p.placed&&p.on)
    const extras=lamps.map(p=>[p.x,1.332,p.z,1.24,0xffba65] as Light)
    const original=r.plan
    r.plan={...original,bulbs:[...original.bulbs,...extras]}
    try{bake(r,this.homeSpace,this.grid)}
    finally{r.plan=original}
  }
  door(d?:DoorView){this.portal=d}
  private slot(r:Volume,index:number){
    const u=this.uniforms
    u.enclosureCentre.value[index].set(r.x,r.y,r.z,r.h)
    u.enclosureAxes.value[index].set(r.octagon?-r.w:r.w,r.d,r.c,r.s)
    u.enclosureRow.value[index]=r.row
  }
  view(eye:T.Vector3,subject:T.Vector3,map:boolean){
    const u=this.uniforms
    u.ceilingRow.value=-1
    let nearest=9,eyeGap=Infinity,count=0
    this.local=undefined
    if(!map&&this.grid){
      for(const r of this.fixed){
        const distance=gap(r,eye)
        if(distance>108&&gap(r,subject)>65)continue
        this.slot(r,count++)
        eyeGap=min(eyeGap,distance)
        const metric=min(distance,gap(r,subject))
        if(metric<nearest){nearest=metric;this.local=r}
      }
      const d=this.portal
      const shop=this.annex.find(f=>f.ready&&(d?f.name===d.id:eye.y>80&&gap(f,eye)<3))
      if(shop){
        this.slot(shop,count++)
        this.local=shop
        eyeGap=min(eyeGap,gap(shop,eye))
      }
    }
    this.enclosure.value=1-smooth(-.1,.68,eyeGap)
    u.enclosureCount.value=count
  }
  // The ceiling projection is independent of both sun cascades. Clip it
  // beneath the roof and pendants. This includes moving students and the
  // exact furniture layout, while excluding floors upstairs.
  cast(renderer:T.WebGLRenderer,scene:T.Scene,eye:T.Camera,quality:number,portal?:T.Group){
    const r=this.local
    if(!r||quality===0||!renderer.shadowMap.enabled||r.name===cab)return
    if(r.y>80&&this.portal&&this.portal.group!==portal&&!this.portal.group.visible)return
    const group=portal??this.live.get(r)?.deref()
    const meshes=group&&this.groups.get(group)
    const light=this.lamp,shadow=light.shadow,cam=shadow.camera
    const size=quality===2?(compact?1536:2048):compact?896:1152
    if(shadow.mapSize.x!==size){
      shadow.map?.dispose()
      shadow.map=null
      shadow.mapSize.setScalar(size)
    }
    const top=r.y+min(r.h-.66,3.46),pad=.4
    light.target.position.set(r.x,r.y,r.z)
    light.position.set(r.x,top+.16,r.z)
    light.target.updateMatrixWorld()
    light.updateMatrixWorld()
    cam.up.set(-r.s,0,-r.c)
    cam.left=-(cam.right=r.w+pad)
    cam.bottom=-(cam.top=r.d+pad)
    cam.near=.16
    cam.far=top-r.y+.55
    cam.updateProjectionMatrix()
    const clear=renderer.autoClear,auto=renderer.shadowMap.autoUpdate
    const dirty=renderer.shadowMap.needsUpdate
    try{
      this.scene=scene
      if(meshes)for(const m of meshes)m.castShadow=true
      if(r.name==='home')for(const m of this.furnishing)m.castShadow=true
      renderer.autoClear=false
      renderer.shadowMap.autoUpdate=true
      renderer.render(this.stage,eye)
      this.uniforms.ceilingDepth.value=shadow.map?.texture??null
      this.uniforms.ceilingRow.value=r.row
    }finally{
      if(meshes)for(const m of meshes)m.castShadow=false
      if(r.name==='home')for(const m of this.furnishing)m.castShadow=false
      renderer.autoClear=clear
      renderer.shadowMap.autoUpdate=auto
      renderer.shadowMap.needsUpdate=dirty
    }
  }
}
