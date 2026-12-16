import {Group,InstancedMesh,Mesh,ShaderMaterial,SkinnedMesh,type Object3D,type Camera,type Scene,type WebGLRenderer,type WebGLRenderTarget} from 'three'

// Per-Studio ownership also covers later car paints and wardrobe variants.
// A material may be in the launch queue before any of its geometry exists.
const owners=new WeakMap<ShaderMaterial,StylePrograms>()
// -1 leaves artStyle as a uniform (light.glsl). Only the specialised
// programs include a style number in the cache key.
function configure(mat:ShaderMaterial,style:number){
  if(style<0)delete mat.defines.CITY_PRESET
  else mat.defines.CITY_PRESET=style+'.'
  mat.needsUpdate=true
}
const idle=()=>new Promise<void>(done=>{
  if(window.requestIdleCallback)window.requestIdleCallback(()=>done(),{timeout:160})
  else setTimeout(done,32)
})
export function followStyle(parent:ShaderMaterial,child:ShaderMaterial){
  return owners.get(parent)?.add(child)??child
}
export class StylePrograms {
  private readonly materials=new Set<ShaderMaterial>()
  private current?:number
  private readonly templates:Mesh[]=[]
  private readonly keys=new Set<string>()
  private readonly ready=new Set<number>()
  generic=false
  // Save only the distinct shader signatures seen in the launch queue.
  // No city geometry, image, skeleton or uniform data needs to be copied.
  remember(root:Object3D){
    if(this.current===undefined)return
    root.traverse(o=>{
      if(!(o instanceof Mesh))return
      const skin=o instanceof SkinnedMesh,inst=o instanceof InstancedMesh
      for(const mat of Array.isArray(o.material)?o.material:[o.material]){
        if(!this.materials.has(mat))continue
        const defs={...mat.defines};delete defs.CITY_PRESET
        const color=inst&&!!o.instanceColor
        const key=[skin,inst,color,mat.side,mat.transparent,JSON.stringify(defs),mat.vertexShader,mat.fragmentShader].join('/')
        if(this.keys.has(key))continue
        this.keys.add(key)
        const proxy=new ShaderMaterial({
          name:mat.name,defines:defs,uniforms:mat.uniforms,vertexShader:mat.vertexShader,
          fragmentShader:mat.fragmentShader,side:mat.side,lights:mat.lights,
          transparent:mat.transparent,alphaToCoverage:mat.alphaToCoverage,
          forceSinglePass:mat.forceSinglePass,blending:mat.blending
        })
        const draw=skin?new SkinnedMesh(undefined,proxy):inst?new InstancedMesh(undefined,proxy,1):new Mesh(undefined,proxy)
        if(color&&draw instanceof InstancedMesh)draw.instanceColor=o.instanceColor
        this.templates.push(draw)
      }
    })
  }
  // Reuse a small set of proxy materials for all requested styles. Three
  // retains the linked programs by cache key. Changing a slider or returning
  // to a previously visited style needs no new compilation.
  needs(style:number){
    return !(style<0?this.generic:this.ready.has(style))&&this.templates.length>0
  }
  async prepare(style:number,r:WebGLRenderer,eye:Camera,scene:Scene,target:WebGLRenderTarget,wanted=()=>true){
    if(!this.needs(style))return
    // Submit only a few signatures per idle slice, never the full scene.
    // Leave live materials alone until the whole set has linked.
    const batch=new Group()
    for(let i=0;i<this.templates.length;i+=3){
      await idle()
      if(!wanted())return
      batch.clear()
      for(const child of this.templates.slice(i,i+3)){
        configure(child.material as ShaderMaterial,style)
        batch.add(child)
      }
      const previous=r.getRenderTarget()
      let job
      try{
        r.setRenderTarget(target)
        job=r.compileAsync(batch,eye,scene)
        r.getContext().flush()
      }finally{r.setRenderTarget(previous)}
      await job
    }
    if(style<0)this.generic=true
    else this.ready.add(style)
  }
  add(m:ShaderMaterial){
    if(this.materials.has(m))return m
    this.materials.add(m)
    owners.set(m,this)
    if(this.current!==undefined)configure(m,this.current)
    m.addEventListener('dispose',()=>{this.materials.delete(m);owners.delete(m)})
    return m
  }
  start(style:number){
    this.ready.add(style)
    this.select(style)
  }
  select(style:number){
    if(style===this.current)return
    this.current=style
    for(const mat of this.materials)configure(mat,style)
  }
}

