import * as T from 'three'
import source from './shaders/meter.frag?raw'

// Two texels of exposure history. They never contain scene pixels or a
// previous-frame reflection. Metering and adaptation stay entirely on GPU.
function cell(){
  return new T.WebGLRenderTarget(1,1,{depthBuffer:false,
    minFilter:T.NearestFilter,magFilter:T.NearestFilter})
}
export class LightMeter{
  private front=cell()
  private back=cell()
  private armed=false
  readonly material:T.ShaderMaterial
  readonly light={value:null as T.Texture|null}
  readonly gain={value:0}
  constructor(final:T.ShaderMaterial){
    const {night,dusk,cloudCover,frame}=final.uniforms
    this.material=new T.ShaderMaterial({
      uniforms:{night,dusk,cloudCover,frame,prior:{value:this.front.texture},stepTime:{value:0}},
      vertexShader:final.vertexShader,fragmentShader:source,depthTest:false,depthWrite:false
    })
    this.light.value=this.front.texture
  }
  reset(){this.armed=false;this.gain.value=0}
  update(r:T.WebGLRenderer,stage:T.Scene,cam:T.Camera,
    quad:T.Mesh<T.PlaneGeometry,T.ShaderMaterial>,dt:number,weight:number){
    if(weight<=0){this.reset();return}
    this.material.uniforms.stepTime.value=this.armed?Math.min(.14,Math.max(0,dt)):-1
    this.material.uniforms.prior.value=this.front.texture
    quad.material=this.material
    r.setRenderTarget(this.back)
    r.render(stage,cam)
    const old=this.front
    this.front=this.back;this.back=old
    this.light.value=this.front.texture
    this.gain.value=weight
    this.armed=true
  }
}
