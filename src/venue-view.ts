import * as T from 'three'
import type {Studio} from './render'
import {detailBands} from './geometry'
import {compact,lite} from './build-mode'
import {abs,clamp,cos,max,min,sin,vec} from './math'
import {across,depth,type DoorView} from './venue-door'
import {doorMatrix,DoorProjection,lensRange,reachesDoor} from './venue-view-math'

// The door is an opaque depth boundary in the main view. Its own leaves,
// the near jamb and any limbs reaching through it still win the depth test.
// Clip-space XY and W stay intact all the way through the near plane.
const vertex=`
varying vec4 openClip;
void main(){
  vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);
  openClip=p;
  p.z=0.;
  gl_Position=p;
}`
const fragment=`
uniform sampler2D outsideView;
uniform vec4 crop;
uniform vec4 viewport;
varying vec4 openClip;
void main(){
  vec2 screen=.5+.5*openClip.xy/openClip.w;
  vec2 point=(screen-crop.xy)/crop.zw*viewport.xy;
  gl_FragDepth=clamp(.5+.5*openClip.z/openClip.w,0.,1.);
  gl_FragColor=texture2D(outsideView,clamp(point,viewport.zw,viewport.xy-viewport.zw));
}`

// Only scene nodes move between passes. Physics, ownership and the fixed-step
// pose remain in their original coordinates. This works for carried objects
// with a transformed parent as well as for the two kinds of skinned mesh.
class Crossing{
  private node?:T.Object3D
  private p=vec()
  private q=new T.Quaternion()
  private s=vec()
  private mappedP=vec()
  private mappedQ=new T.Quaternion()
  private mappedS=vec()
  private local=new T.Matrix4()
  private visible=false
  private inside=false
  private bridges=false
  private mapped=false
  private rigs:T.Skeleton[]=[]
  private collect=(o:T.Object3D)=>{
    if(o instanceof T.SkinnedMesh&&o.skeleton&&!this.rigs.includes(o.skeleton))this.rigs.push(o.skeleton)
  }
  capture(n:T.Object3D,d:DoorView,inward:T.Matrix4,outward:T.Matrix4,side?:boolean){
    this.node=n
    this.visible=n.visible
    this.p.copy(n.position);this.q.copy(n.quaternion);this.s.copy(n.scale)
    n.updateWorldMatrix(true,false)
    const p=this.mappedP.setFromMatrixPosition(n.matrixWorld)
    this.inside=side??p.y>80
    const end=this.inside?d.room:d.outside
    this.bridges=this.visible&&abs(depth(end,p))<1.24&&abs(across(end,p))<d.width*.5+1.1
    this.mapped=false
    if(!this.bridges)return
    n.traverseVisible(this.collect)
    this.local.multiplyMatrices(this.inside?outward:inward,n.matrixWorld)
    if(n.parent)this.local.premultiply(inverseParent.copy(n.parent.matrixWorld).invert())
    this.local.decompose(this.mappedP,this.mappedQ,this.mappedS)
  }
  place(inside:boolean){
    const n=this.node!,opposite=inside!==this.inside
    n.visible=this.visible&&(!opposite||this.bridges)
    const mapped=opposite&&this.bridges
    if(mapped===this.mapped)return
    this.mapped=mapped
    n.position.copy(mapped?this.mappedP:this.p)
    n.quaternion.copy(mapped?this.mappedQ:this.q)
    n.scale.copy(mapped?this.mappedS:this.s)
    n.updateMatrixWorld(true)
    // A shadow pass can have submitted the skeleton in the previous
    // coordinate space under the same Three.js render frame. Rebase the
    // bone texture along with the mesh, once for each shared skeleton.
    for(const rig of this.rigs)rig.update()
  }
  release(){
    if(!this.node)return
    this.place(this.inside)
    this.rigs.length=0
    this.node=undefined
  }
}
const inverseParent=new T.Matrix4()
const outsideFar=1850,insideFar=58

/** One live opening and one reusable render target for the entire campus.
 * A scene.render call never recursively enters Studio.draw. */
export class VenueView{
  private door?:DoorView
  private actor?:T.Object3D
  private item?:T.Object3D
  private company?:readonly T.Object3D[]
  private subjects:Crossing[]=[]
  private count=0
  private inward=new T.Matrix4()
  private outward=new T.Matrix4()
  private geometry=new DoorProjection()
  private proxy=new T.PerspectiveCamera()
  private cameraP=vec()
  private cameraQ=new T.Quaternion()
  private cameraProj=new T.Matrix4()
  private cameraInv=new T.Matrix4()
  private near=0
  private far=0
  private rotation=new T.Quaternion()
  private subject=vec()
  private hip=vec()
  private left=vec()
  private right=vec()
  private stance=0
  private front=false
  private room=false
  private primary=false
  private visible=false
  private target?:T.WebGLRenderTarget
  private surface?:T.Mesh<T.PlaneGeometry,T.ShaderMaterial>
  private idleAt?:number
  private area=new T.Vector4()
  constructor(private s:Studio){}
  get active(){return !!this.door}
  set(d:DoorView|undefined,actor:T.Object3D,item?:T.Object3D,company?:readonly T.Object3D[]){
    if(!d||!(d.fraction>.0001)){
      this.door=this.actor=this.company=this.item=undefined
      this.surface?.removeFromParent()
      return
    }
    this.idleAt=undefined
    this.door=d;this.actor=actor;this.item=item;this.company=company
  }
  // Keep a single buffer for nearby shops and immediate re-entry. A long
  // walk away from the door should cost neither draws nor GPU memory.
  retire(clock:number){
    if(this.door)return false
    const start=this.idleAt??=clock
    if(this.target&&clock>=start&&clock-start<12)return false
    this.target?.dispose()
    this.surface?.geometry.dispose()
    this.surface?.material.dispose()
    this.target=undefined;this.surface=undefined
    return true
  }
  private capture(n:T.Object3D,side?:boolean){
    if(!n.visible)return
    const i=this.count++
    ;(this.subjects[i]??=new Crossing()).capture(n,this.door!,this.inward,this.outward,side)
  }
  private place(inside:boolean){
    const d=this.door!,{u}=this.s
    d.group.visible=inside;d.front.visible=!inside
    for(let i=0;i<this.count;i++)this.subjects[i].place(inside)
    this.hip.copy(this.subject)
    u.soleL.value.copy(this.left);u.soleR.value.copy(this.right)
    if(inside!==d.inside){
      const matrix=inside?this.inward:this.outward
      this.hip.applyMatrix4(matrix)
      u.soleL.value.applyMatrix4(matrix);u.soleR.value.applyMatrix4(matrix)
    }
    u.subject.value.copy(this.hip)
    return this.hip
  }
  begin(subject:T.Vector3){
    const d=this.door!,{camera:cam,u}=this.s
    this.front=d.front.visible;this.room=d.group.visible
    this.near=cam.near;this.far=cam.far
    this.cameraP.copy(cam.position);this.cameraQ.copy(cam.quaternion)
    this.cameraProj.copy(cam.projectionMatrix);this.cameraInv.copy(cam.projectionMatrixInverse)
    this.subject.copy(subject)
    this.left.copy(u.soleL.value);this.right.copy(u.soleR.value);this.stance=u.stance.value
    this.count=0
    doorMatrix(d.outside,d.room,this.inward)
    doorMatrix(d.room,d.outside,this.outward)
    this.capture(this.actor!,d.inside)
    if(this.item)this.capture(this.item,d.inside)
    if(this.company)for(const n of this.company)this.capture(n)
    const home=d.inside?d.room:d.outside
    const gap=depth(home,cam.position)
    this.primary=gap<0&&reachesDoor(d,subject,cam.position)?!d.inside:d.inside
    const start=this.primary?d.room:d.outside,end=this.primary?d.outside:d.room
    // A trailing camera stays on the street while the player takes the
    // first few steps through the door. Its physical handoff comes later.
    if(this.primary!==d.inside){
      const link=this.primary?this.inward:this.outward
      cam.position.applyMatrix4(link)
      cam.quaternion.premultiply(this.rotation.setFromRotationMatrix(link))
    }
    const sameFace=gap>=0||d.inside!==this.primary
    const delta=sameFace?max(0,.0012-abs(gap)):0
    if(delta){
      cam.position.x+=delta*sin(start.yaw)
      cam.position.z+=delta*cos(start.yaw)
    }
    lensRange(cam,sameFace?clamp(abs(gap)*.17,.012,this.near):this.near,this.primary?insideFar:outsideFar)
    cam.updateMatrixWorld(true)
    const a=this.geometry
    // Leaves sit just in front of the sill. Drawing the full aperture
    // behind them also fills what is visible at oblique viewing angles.
    this.visible=sameFace&&a.aperture(cam,start,d.width+.008,d.height+.004)&&
      a.partner(cam,this.proxy,start,end,this.primary?this.outward:this.inward,this.primary?outsideFar:insideFar)
    this.s.doorWeather?.beginDoor(this.primary?(this.visible?this.proxy:undefined):cam,this.outward)
    return this.place(this.primary)
  }
  private allocate(){
    const s=this.s,{frame}=s
    const cap=s.quality===2?(compact?1600:2560):compact?1080:lite?1440:1920
    const scale=min(1,cap/max(frame.width,frame.height))
    const w=max(1,Math.ceil(frame.width*scale)),h=max(1,Math.ceil(frame.height*scale))
    if(!this.target){
      const target=this.target=new T.WebGLRenderTarget(w,h,{type:frame.texture.type,depthBuffer:true})
      target.texture.name='连通门洞 · 实时视野'
      target.scissorTest=true
      const material=new T.ShaderMaterial({
        vertexShader:vertex,fragmentShader:fragment,blending:T.NoBlending,toneMapped:false,
        uniforms:{outsideView:{value:target.texture},crop:{value:this.geometry.crop},viewport:{value:this.area}}
      })
      const m=this.surface=new T.Mesh(new T.PlaneGeometry(1,1),material)
      m.name='校园场馆 · 门内外'
      m.visible=false;m.frustumCulled=false
      m.matrixAutoUpdate=m.matrixWorldAutoUpdate=false
      m.renderOrder=-8
    }else{
      if(this.target.texture.type!==frame.texture.type){
        this.target.dispose()
        this.target.texture.type=frame.texture.type
      }
      if(this.target.width!==w||this.target.height!==h)this.target.setSize(w,h)
    }
    const c=this.geometry.crop,rt=this.target
    const width=min(w,max(8,Math.ceil(c.z*frame.width))),height=min(h,max(8,Math.ceil(c.w*frame.height)))
    rt.viewport.set(0,0,width,height)
    rt.scissor.copy(rt.viewport)
    this.area.set(width/w,height/h,.5/w,.5/h)
    return rt
  }
  /** Executed after the normal mirror passes, before the primary pass. */
  paint(zoom:number){
    if(!this.visible)return
    const s=this.s,r=s.renderer,cam=this.proxy,rt=this.allocate()
    const target=r.getRenderTarget(),face=r.getActiveCubeFace(),level=r.getActiveMipmapLevel()
    const shadows=r.shadowMap,auto=shadows.autoUpdate,dirty=shadows.needsUpdate
    const wet=s.u.wetReflectOn.value,water=s.waterUniforms.reflectOn.value,ocean=s.ocean.visible
    const world=s.geo?.clusters[0]?.mesh.parent,oldWorld=world?.visible
    const destinationInside=!this.primary
    try{
      this.place(destinationInside)
      shadows.autoUpdate=shadows.needsUpdate=false
      s.waterUniforms.reflectOn.value=s.u.wetReflectOn.value=0
      if(destinationInside){
        if(world)world.visible=false
        s.ocean.visible=false
        s.rooms.cast(r,s.scene,cam,s.quality,this.door!.group)
      }else{
        s.geo?.cull(cam.position,s.quality,false,zoom,false)
        s.worldPass.primary(cam,false,detailBands[s.quality],zoom)
      }
      r.setRenderTarget(rt)
      r.render(s.scene,cam)
    }finally{
      if(destinationInside){
        if(world)world.visible=oldWorld!
      }else{
        s.worldPass.restore()
        s.geo?.cull(s.camera.position,s.quality,false,zoom,s.farSun.shadow.needsUpdate)
      }
      r.setRenderTarget(target,face,level)
      shadows.autoUpdate=auto;shadows.needsUpdate=dirty
      s.waterUniforms.reflectOn.value=water;s.u.wetReflectOn.value=wet;s.ocean.visible=ocean
      this.place(this.primary)
    }
    const m=this.surface!
    if(!m.parent)s.scene.add(m)
    m.matrix.copy(this.geometry.portal)
    m.matrixWorld.copy(m.matrix)
    m.visible=true
  }
  end(){
    const d=this.door!,{camera:cam,u}=this.s
    this.s.doorWeather?.endDoor()
    if(this.surface)this.surface.visible=false
    d.front.visible=this.front;d.group.visible=this.room
    for(let i=0;i<this.count;i++)this.subjects[i].release()
    this.count=0
    cam.near=this.near;cam.far=this.far
    cam.position.copy(this.cameraP);cam.quaternion.copy(this.cameraQ)
    cam.projectionMatrix.copy(this.cameraProj);cam.projectionMatrixInverse.copy(this.cameraInv)
    cam.updateMatrixWorld(true)
    u.subject.value.copy(this.subject)
    u.soleL.value.copy(this.left);u.soleR.value.copy(this.right);u.stance.value=this.stance
  }
}
