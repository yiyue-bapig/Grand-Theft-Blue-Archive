import * as T from 'three'
import {detailBands,type Cluster} from './geometry'
import type {SolidOcclusion} from './solid-occlusion'
import {compact} from './build-mode'
import {mirrorGeometry} from './mirror-cells'
import {ViewRanges} from './view-ranges'
import {ShadowReach} from './shadow-reach'
import {InstanceWindow} from './instance-window'

// Directional shadows visit scene children in tree order. The immutable
// buildings go first, followed by this boundary and then every moving
// caster. Copy just the building depths while the light projection changes.
// The copy never leaves the GPU. Stable frames start from those depths.
export class WorldPass {
  readonly stage=new T.Scene()
  private readonly surface=new T.PlaneGeometry(2,2)
  private readonly source={value:null as T.FramebufferTexture|null}
  private readonly stamp=new T.Mesh(this.surface,new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}))
  private readonly middleStamp=this.stamp.clone()
  private readonly bases=new Map<T.DirectionalLight,{matrix:T.Matrix4,texture?:T.FramebufferTexture}>()
  private casting?:T.DirectionalLight
  private readonly promoted:T.Mesh[]=[]
  private readonly projection=new T.Matrix4()
  private readonly view=new T.Frustum()
  private readonly hide:T.Mesh[]=[]
  private readonly show:T.Mesh[]=[]
  private readonly simplified=new WeakMap<T.Mesh,T.BufferGeometry>()
  private readonly originals=new WeakMap<T.Mesh,T.BufferGeometry>()
  private readonly swapped:T.Mesh[]=[]
  private readonly accessoryGroups:T.Group[]=[]
  private readonly accessories:T.Mesh[]=[]
  private silhouette?:T.Mesh
  private readonly sphere=new T.Sphere()
  private readonly receivers=new ShadowReach()
  private readonly actors:{mesh:T.Mesh;box:T.Box3}[]=[]
  private used=0
  private readonly masked:T.Mesh[]=[]
  private readonly masks:number[]=[]
  private readonly banks=new Set<InstanceWindow>()
  batch(mesh:T.InstancedMesh){
    const bank=new InstanceWindow(mesh)
    this.banks.add(bank)
    mesh.addEventListener('dispose',()=>{this.banks.delete(bank);bank.dispose()})
  }
  private instances(view:T.Frustum,clip:number,walls?:Pick<SolidOcclusion,'hidden'>,shadow=false){
    for(const b of this.banks)b.crop(view,clip,walls,shadow)
  }
  private actor?:T.Group
  private streets?:T.Group
  private fixtures?:T.Group
  moving(actor:T.Group,streets:T.Group,fixtures:T.Group){
    this.actor=actor;this.streets=streets;this.fixtures=fixtures
  }
  private mask(m:T.Mesh){
    if(!m.layers.mask)return
    // Children (carried props, passengers, hand animations) can extend
    // outside the parent's bound. Mask only this draw and leave the
    // hierarchy and the simulation's visible flag intact.
    this.masks.push(m.layers.mask)
    this.masked.push(m)
    m.layers.mask=0
  }
  private scan(n:T.Object3D){
    if(!n.visible||n instanceof T.Bone)return
    if(n instanceof T.Mesh&&n.frustumCulled&&n.layers.mask!==0&&!(n instanceof T.InstancedMesh)){
      const skin=n instanceof T.SkinnedMesh
      const ball=skin?n.boundingSphere:n.geometry.boundingSphere
      if(ball&&n.geometry.index&&n.geometry.index.count>=384){
        const item=this.actors[this.used]??={mesh:n,box:new T.Box3()}
        this.used++
        item.mesh=n
        if(!skin&&n.geometry.boundingBox){
          item.box.copy(n.geometry.boundingBox).applyMatrix4(n.matrixWorld).expandByScalar(.16)
        }else{
          // Use fitted student bounds with space for animated hems and hair.
          const b=this.sphere.copy(ball).applyMatrix4(n.matrixWorld)
          b.radius+=skin?.4:.16
          b.getBoundingBox(item.box)
        }
      }
    }
    for(let i=0;i<n.children.length;i++)this.scan(n.children[i])
  }
  poses(needed:boolean){
    this.used=0
    if(!needed)return
    if(this.streets)this.scan(this.streets)
    if(this.fixtures)this.scan(this.fixtures)
    if(this.actors.length>this.used+64)this.actors.length=this.used
  }
  private dynamicView(view:T.Frustum,clip:number,walls?:SolidOcclusion){
    // The lake typically samples a narrow band around the horizon.
    // Three's built-in frustum is for the full overscanned target.
    if(this.actor?.visible){
      const ball=this.sphere
      ball.center.set(0,.83,0)
      ball.radius=2.46
      ball.applyMatrix4(this.actor.matrixWorld)
      if(!view.intersectsSphere(ball)){
        for(const child of this.actor.children)if(child instanceof T.SkinnedMesh&&child.visible)this.mask(child)
      }
    }
    for(let i=0;i<this.used;i++){
      const {mesh,box}=this.actors[i]
      if(box.max.y<clip||!view.intersectsBox(box)||walls?.hidden(box))this.mask(mesh)
    }
  }
  secondaryGroup(group:T.Group){this.accessoryGroups.push(group)}
  secondaryItems(outline:T.Mesh,items:T.Mesh[],objects:T.Group){
    this.silhouette=outline
    this.accessories.push(...items)
    objects.traverse(o=>{if(o instanceof T.Mesh)this.accessories.push(o)})
  }
  private skipTiny(mesh:T.Mesh,camera:T.Camera,zoom:number,clip:number){
    if(!mesh.visible)return
    const geo=mesh.geometry
    if(!geo.boundingSphere)geo.computeBoundingSphere()
    const ball=this.sphere.copy(geo.boundingSphere!).applyMatrix4(mesh.matrixWorld)
    const limit=Math.max(13,Math.min(65,ball.radius*58))*zoom
    if(ball.center.y+ball.radius<clip||ball.center.distanceToSquared(camera.position)>limit*limit){
      this.hide.push(mesh)
      mesh.visible=false
    }
  }
  private readonly ranges=new ViewRanges()
  private readonly close:T.DirectionalLight
  private cells:readonly Cluster[]=[]
  private walls?:SolidOcclusion
  private closed=false
  private reuse=false

  constructor(scene:T.Scene,nearSun:T.DirectionalLight){
    this.close=nearSun
    this.stage.name='日照投影'
    scene.add(this.stage)
    const quad=this.stamp
    quad.name='固定建筑投影'
    quad.castShadow=true
    quad.frustumCulled=false
    quad.material.shadowSide=T.DoubleSide
    quad.customDepthMaterial=new T.ShaderMaterial({
      uniforms:{baseDepth:this.source},
      vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`
        #include <packing>
        uniform highp sampler2D baseDepth;
        void main(){
          vec4 base=texelFetch(baseDepth,ivec2(gl_FragCoord.xy),0);
          gl_FragDepth=unpackRGBAToDepth(base);
          gl_FragColor=base;
        }
      `
    })
    // A zero draw range keeps this mesh out of the colour pass, reflections
    // and the full island shadow. The middle stamp also includes foliage.
    this.surface.setDrawRange(0,0)
    quad.onBeforeShadow=(renderer,_object,_eye,camera)=>{
      const light=this.casting
      if(!light)return
      const shadow=light.shadow
      if(camera!==shadow.camera||!shadow.map||renderer.getRenderTarget()!==shadow.map)return
      let base=this.bases.get(light)
      if(!base)this.bases.set(light,base={matrix:new T.Matrix4()})
      const {width,height}=shadow.map
      if(this.reuse&&base.texture){
        this.source.value=base.texture
        ;(quad.customDepthMaterial as T.ShaderMaterial).uniformsNeedUpdate=true
        this.surface.setDrawRange(0,6)
        return
      }
      const old=base.texture
      if(!old||old.image.width!==width||old.image.height!==height){
        old?.dispose()
        base.texture=new T.FramebufferTexture(width,height)
        // copyTexSubImage2D must use the same channel count as the source.
        base.texture.format=shadow.map.texture.format
      }
      renderer.copyFramebufferToTexture(base.texture!)
      base.matrix.copy(shadow.matrix)
    }
    quad.onAfterShadow=()=>this.surface.setDrawRange(0,0)
    const last=this.middleStamp
    last.name='街区建筑与植被投影'
    last.castShadow=true;last.frustumCulled=last.visible=false
    last.customDepthMaterial=quad.customDepthMaterial
    last.onBeforeShadow=quad.onBeforeShadow;last.onAfterShadow=quad.onAfterShadow
  }

  attach(cells:readonly Cluster[],walls?:SolidOcclusion){
    this.invalidate()
    this.cells=cells
    this.walls=walls
    // Only the committed, immovable world is eligible. Interactive objects,
    // doors, character rigs and vehicle chassis remain in the live scene.
    const world=cells[0]?.mesh.parent
    if(!world||!cells.every(c=>c.wind!==undefined&&c.mesh.parent===world))return
    this.stage.add(world)
    for(const cell of cells){
      // Index runs are measured once, before the first quality toggle.
      // An instanced box has local unit coordinates and separate world
      // bounds for the whole cluster. Never trim its shared cube.
      if(!(cell.mesh instanceof T.InstancedMesh))this.ranges.add(cell.mesh.geometry,!!cell.wind,cell.mesh)
      if(!compact)continue
      const reduced=mirrorGeometry(cell)
      if(!reduced)continue
      if(reduced.index!.count)this.ranges.add(reduced,!!cell.wind,cell.mesh)
      this.simplified.set(cell.mesh,reduced)
      this.originals.set(cell.mesh,cell.mesh.geometry)
    }
    world.add(this.stamp)
    for(const c of cells)if(c.wind)world.add(c.mesh)
    world.add(this.middleStamp)
  }
  invalidate(){
    for(const base of this.bases.values())base.matrix.identity()
    this.reuse=false
  }
  interior(){
    if(this.stage.visible){
      this.stage.visible=false
      this.closed=true
    }
  }

  private simplify(mesh:T.Mesh){
    const coarse=this.simplified.get(mesh)
    if(!coarse)return
    mesh.geometry=coarse
    this.swapped.push(mesh)
  }

  private eyes(camera:T.Camera,walls?:SolidOcclusion,clip=-Infinity){
    this.projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    this.view.setFromProjectionMatrix(this.projection)
    walls?.select(camera,this.view,clip)
    return this.view
  }
  // Submit the light view independently. A roof behind the viewer still
  // casts a shadow, but can no longer force the whole roof into the colour
  // pass. Conversely, the main camera never shortens a shadow caster.
  shadows(farUpdate:boolean,eye?:T.PerspectiveCamera,lake?:number,wet?:number,light=this.close,live=true,inner?:T.Vector3,middle=false){
    const shadow=light.shadow,focus=live&&light!==this.close
    this.casting=live?light:undefined
    this.stamp.visible=!middle
    this.middleStamp.visible=middle
    shadow.updateMatrices(light)
    const sun=shadow.getFrustum(),map=shadow.map
    const reach=live&&!farUpdate&&eye?this.receivers:undefined
    reach?.set(eye,light,lake,wet)
    if(live&&!farUpdate)for(const bank of this.banks)bank.crop(sun,-Infinity,reach,true,focus,middle)
    // A projected point is invariant along a light ray. A caster entirely
    // inside the preceding projection's full-weight core cannot contribute.
    const core=middle?13.42:3.96
    if(inner&&this.actor?.visible){
      const ball=this.sphere
      ball.center.set(0,.83,0)
      ball.radius=2.46
      ball.applyMatrix4(this.actor.matrixWorld)
      if(ball.radius+ball.center.distanceTo(inner)<core){
        for(const child of this.actor.children)if(child instanceof T.SkinnedMesh&&child.visible)this.mask(child)
      }
    }
    if(reach)for(let i=0;i<this.used;i++){
      const {mesh,box}=this.actors[i]
      if(!mesh.castShadow)continue
      if(!sun.intersectsBox(box)||reach.hidden(box)){this.mask(mesh);continue}
      if(inner){
        const ball=box.getBoundingSphere(this.sphere)
        if(ball.radius+ball.center.distanceTo(inner)<core)this.mask(mesh)
      }
    }
    const base=this.bases.get(light)
    this.reuse=!!(live&&this.stamp.parent&&!farUpdate&&map&&base?.texture&&
      map.width===base.texture.image.width&&map.height===base.texture.image.height&&
      shadow.matrix.equals(base.matrix))
    for(const c of this.cells){
      const m=c.mesh
      if(!m.castShadow){
        // The six outer petals of the marble finial live in tier 2.
        // Include the same silhouette in all three local shadow caches.
        if(!live||this.reuse||c.tier!==2||c.wind!==false||
            !sun.intersectsBox(c.bounds??m.geometry.boundingBox!))continue
        m.castShadow=true
        this.promoted.push(m)
      }
      // A far refresh must include every tier of the island that casts.
      // Never store a clipped eye view in either static depth cache.
      const needed=farUpdate||((c.wind!==false&&!middle||!this.reuse)&&
        sun.intersectsBox(c.bounds??m.geometry.boundingBox!)&&
        this.ranges.trim(m.geometry,sun,shadow.camera.position,Infinity,-Infinity,c.wind&&!middle?reach:undefined))
      if(needed!==m.visible){
        if(needed)this.show.push(m)
        else this.hide.push(m)
        m.visible=needed
      }
    }
  }

  primary(camera:T.Camera,_farUpdate:boolean,bands?:readonly T.Vector4[],zoom=1){
    const solids=bands?this.walls:undefined,eye=this.eyes(camera,solids)
    this.instances(eye,-Infinity,solids)
    if(solids)this.dynamicView(eye,-Infinity,solids)
    for(const c of this.cells){
      const m=c.mesh
      if(!m.visible)continue
      const b=c.bounds??m.geometry.boundingBox!,walls=c.wind?undefined:solids
      const range=bands&&c.tier!==0&&c.tier!==4?bands[c.tier].y*zoom+.02:Infinity
      if(!eye.intersectsBox(b)||walls?.hidden(b)||
         bands&&!this.ranges.trim(m.geometry,eye,camera.position,range,-Infinity,walls)){
        m.visible=false;this.hide.push(m)
      }
    }
  }

  // The two reflection planes and the rear-view camera each have a
  // different view. Do not reuse a main-camera visibility mask for them.
  reflection(camera:T.Camera,eye:T.Vector3,bands:readonly T.Vector4[],zoom:number,minHeight:number,rows=1,bottom=0,left=0,right=1){
    const solids=this.walls
    const view=this.eyes(camera,solids,minHeight)
    if(rows<1||bottom>0||left>0||right<1){
      // Use the same four boundaries for geometry and rasterisation.
      // Do not alter the projection used to look up the reflection.
      const e=this.projection.elements,t=rows*2-1,b=bottom*2-1,l=left*2-1,r=right*2-1
      view.planes[0].setComponents(r*e[3]-e[0],r*e[7]-e[4],r*e[11]-e[8],r*e[15]-e[12]).normalize()
      view.planes[1].setComponents(e[0]-l*e[3],e[4]-l*e[7],e[8]-l*e[11],e[12]-l*e[15]).normalize()
      view.planes[2].setComponents(e[1]-b*e[3],e[5]-b*e[7],e[9]-b*e[11],e[13]-b*e[15]).normalize()
      view.planes[3].setComponents(t*e[3]-e[1],t*e[7]-e[5],t*e[11]-e[9],t*e[15]-e[13]).normalize()
    }
    const low=compact&&bands[1].w<=39&&zoom<1.6
    this.instances(view,minHeight,solids)
    if(low){
      if(this.silhouette?.visible){this.hide.push(this.silhouette);this.silhouette.visible=false}
      for(const m of this.accessories)this.skipTiny(m,camera,zoom,minHeight)
      for(const group of this.accessoryGroups)for(const m of group.children)
        if(m instanceof T.Mesh)this.skipTiny(m,camera,zoom,minHeight)
    }
    if(rows<1||bottom>0||left>0||right<1)this.dynamicView(view,minHeight,solids)
    for(const {mesh,tier,wind,bounds}of this.cells){
      if(!mesh.visible)continue
      const box=bounds??mesh.geometry.boundingBox!
      if(!(low&&(tier===2||tier===3))&&box.max.y>=minHeight&&view.intersectsBox(box)&&(wind||!solids?.hidden(box))){
        const range=tier===0||tier===4?Infinity:bands[tier].w*zoom+1
        const dx=Math.max(0,box.min.x-eye.x,eye.x-box.max.x)
        const dy=Math.max(0,box.min.y-eye.y,eye.y-box.max.y)
        const dz=Math.max(0,box.min.z-eye.z,eye.z-box.max.z)
        if(dx*dx+dy*dy+dz*dz<=range*range){
          if(low)this.simplify(mesh)
          if(this.ranges.trim(mesh.geometry,view,eye,range,minHeight,wind?undefined:solids))continue
        }
      }
      this.hide.push(mesh)
      mesh.visible=false
    }
  }
  rear(camera:T.Camera,quality=1){
    const high=quality===2,solids=this.walls
    const view=this.eyes(camera,solids)
    this.instances(view,-Infinity,solids)
    for(const {mesh,tier,center,radius,wind,bounds}of this.cells){
      if(!mesh.visible)continue
      const box=bounds??mesh.geometry.boundingBox!
      // The driver's mirror is much shorter than the screen. Scale the
      // high detail distances to that view, keeping close side-street
      // features and approaching traffic visible during a reverse turn.
      const range=tier===0||tier===4?Infinity:high?detailBands[2][tier].z*(compact?.68:.36):tier===1?36:0
      if(!range||center.distanceToSquared(camera.position)>(range+radius)**2||
        !view.intersectsBox(box)||!wind&&solids?.hidden(box)||
        high&&!this.ranges.trim(mesh.geometry,view,camera.position,range,-Infinity,wind?undefined:solids)){
        this.hide.push(mesh)
        mesh.visible=false
      }else if(compact&&!high)this.simplify(mesh)
    }
  }
  restore(){
    this.casting=undefined
    this.middleStamp.visible=false;this.stamp.visible=true
    for(const m of this.promoted)m.castShadow=false
    this.promoted.length=0
    if(this.closed){this.stage.visible=true;this.closed=false}
    for(const bank of this.banks)bank.restore()
    this.ranges.restore()
    for(let i=0;i<this.masked.length;i++)this.masked[i].layers.mask=this.masks[i]
    this.masked.length=this.masks.length=0
    for(const mesh of this.swapped)mesh.geometry=this.originals.get(mesh)!
    this.swapped.length=0
    for(const m of this.hide)m.visible=true
    for(const m of this.show)m.visible=false
    this.hide.length=this.show.length=0
    this.surface.setDrawRange(0,0)
  }
}
