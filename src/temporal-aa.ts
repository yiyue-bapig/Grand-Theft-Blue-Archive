import * as T from 'three'
import vertex from './shaders/grade.vert?raw'
import resolve from './shaders/temporal.frag?raw'
import present from './shaders/present.frag?raw'

export type Antialias=0|1|2 // off, FXAA, TAA
// Centred Halton(2,3). Subtract the actual 8-point centroid in X.
const xs=[.5,.25,.75,.125,.625,.375,.875,.0625]
const ys=[3,6,1,4,7,2,5,8]
const target=()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false,stencilBuffer:false})
const quad={vertexShader:vertex,depthWrite:false,depthTest:false,toneMapped:false}

// Only the primary scene samples a sub-pixel projection. Visibility, mirrors,
// HUD projection, motion blur and rear view always receive the original lens.
export class TemporalAA {
  private readonly current=target()
  private read=target()
  private write=target()
  private readonly priorVP=new T.Matrix4()
  private readonly projection=new T.Matrix4()
  private readonly inverse=new T.Matrix4()
  private readonly subject=new T.Vector3()
  private readonly eye=new T.Vector3()
  private readonly facing=new T.Quaternion()
  private fov=0
  private phase=0
  private age=0
  private active=false
  private readonly u={
    colour:{value:this.current.texture},historyMap:{value:this.read.texture},
    zBuffer:{value:null as T.Texture|null},texel:{value:new T.Vector2()},
    subpixel:{value:new T.Vector2()},clipRange:{value:new T.Vector2()},
    subjectShift:{value:new T.Vector4()},reproject:{value:new T.Matrix4()},trust:{value:0},fine:{value:0}
  }
  readonly resolve=new T.ShaderMaterial({...quad,fragmentShader:resolve,uniforms:this.u})
  readonly present=new T.ShaderMaterial({...quad,fragmentShader:present,uniforms:{
    imageMap:{value:this.write.texture},texel:this.u.texel,fine:this.u.fine,
    colour:this.u.colour,zBuffer:this.u.zBuffer,temporal:{value:0}
  }})
  bindMotion(grade:T.ShaderMaterial){
    for(const key of ['motionScale','motionLimit','previousClip','eyeShift','nearClip','farClip'])
      this.present.uniforms[key]=grade.uniforms[key]
  }
  reset(){this.age=0;this.phase=0}
  release(){
    this.reset()
    for(const t of [this.current,this.read,this.write])t.dispose()
    this.u.zBuffer.value=null
  }
  begin(cam:T.PerspectiveCamera,frame:T.WebGLRenderTarget,subject:T.Vector3,dt:number,fine:boolean){
    const {width:w,height:h}=frame,u=this.u
    if(this.read.width!==w||this.read.height!==h){
      this.read.setSize(w,h);this.write.setSize(w,h)
      this.reset()
    }
    if(dt<0||dt>.24||cam.position.distanceToSquared(this.eye)>25||
       Math.abs(this.facing.dot(cam.quaternion))<.953||Math.abs(cam.fov-this.fov)>6||
       cam.near!==u.clipRange.value.x||cam.far!==u.clipRange.value.y)this.reset()
    this.eye.copy(cam.position);this.facing.copy(cam.quaternion);this.fov=cam.fov
    this.projection.copy(cam.projectionMatrix)
    this.inverse.copy(cam.projectionMatrixInverse)
    u.reproject.value.multiplyMatrices(this.priorVP,cam.matrixWorld).multiply(this.inverse)
    // Root translation is shared by the player and followed ride. Keep
    // local pose and silhouette changes under the shader's rejection mask.
    const p=this.subject
    u.subjectShift.value.set(p.x-subject.x,p.y-subject.y,p.z-subject.z,0).applyMatrix4(this.priorVP)
    p.copy(subject)
    this.priorVP.multiplyMatrices(this.projection,cam.matrixWorldInverse)
    u.clipRange.value.set(cam.near,cam.far)
    u.trust.value=Math.min(fine?.895:.863,this.age/(this.age+1))
    const j=this.phase,s=this.age?(fine?.97:.88):0
    const off=u.subpixel.value.set((xs[j]-.4453125)*s/w,(ys[j]-4.5)*s/(9*h))
    cam.projectionMatrix.elements[8]+=2*off.x
    cam.projectionMatrix.elements[9]+=2*off.y
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
    this.active=true
  }
  restore(cam:T.PerspectiveCamera){
    if(!this.active)return
    cam.projectionMatrix.copy(this.projection)
    cam.projectionMatrixInverse.copy(this.inverse)
    this.active=false
  }
  // Both AA paths present from the same post-grade buffer. FXAA and
  // unfiltered views only need it while the shutter is actually open.
  input(frame:T.WebGLRenderTarget,fine:boolean){
    this.u.fine.value=fine?1:0
    this.current.setSize(frame.width,frame.height)
    this.u.texel.value.set(1/frame.width,1/frame.height)
    this.u.zBuffer.value=frame.depthTexture
    return this.current
  }
  finish(r:T.WebGLRenderer,scene:T.Scene,cam:T.Camera,plane:T.Mesh<T.PlaneGeometry,T.ShaderMaterial>,taa:boolean){
    const grade=plane.material
    try{
      if(taa){
        plane.material=this.resolve
        this.u.historyMap.value=this.read.texture
        r.setRenderTarget(this.write);r.render(scene,cam)
        const tmp=this.read;this.read=this.write;this.write=tmp
        if(this.age)this.phase=(this.phase+1)&7
        this.age=Math.min(16,this.age+1)
      }
      // Keep the shutter out of the feedback loop. The first stationary
      // frame can reuse sharp history without inheriting a camera streak.
      plane.material=this.present
      this.present.uniforms.temporal.value=taa?1:0
      this.present.uniforms.imageMap.value=(taa?this.read:this.current).texture
      r.setRenderTarget(null);r.render(scene,cam)
    }finally{
      plane.material=grade
      r.setRenderTarget(null)
    }
  }
}

