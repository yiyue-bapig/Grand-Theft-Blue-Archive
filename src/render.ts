import {StylePrograms} from './style-programs'
import * as T from 'three'
import {compact,lite} from './build-mode'
import {artStyles,artUniforms,applyStyle,skyChannel,type ArtTune} from './art-direction'
import {TemporalAA,type Antialias} from './temporal-aa'
import {LightMeter} from './light-meter'
import {sceneSize,type Resolution} from './display'
import {shadowSizes} from './shadow-quality'
import {Atlas} from './atlas'
import {arborAtlas} from './arbor'
import {painterlyCanopy} from './painterly-canopy'
import {meadowAtlas} from './meadow'
import {LawnBlades,turfNoise} from './lawn-blades'
import {forestAtlas} from './skyline'
import {resource} from './resources'
import {SurfaceReader,loadSurface,blankSurface,skyVoxel,loadIrradiance,loadRelief} from './surfaces'
import {mix, vec, clamp, sin, cos, smooth, PI, type Pt} from './math'
import {gustWave,weatherPresets} from './climate-presets'
import {VehicleLight} from './vehicle-light'
import type {Car} from './motors-chassis'
import {beaconZ} from './patrol-coach'
import {beginPoseFrame,endPoseFrame} from './pose-frame'
import {WorldPass} from './world-pass'
import {WaterWindow} from './water-window'
import type {DoorView} from './venue-door'
import {VenueView} from './venue-view'
import {RoomIllumination,indoorRows} from './room-illumination'
import type {Drizzle} from './drizzle'
import type {Space} from './space'
import {detailBands,type GeometrySet} from './geometry'
import lighting from './shaders/light.glsl?raw'
import roomProgram from './shaders/room.glsl?raw'
import shadows from './shaders/shadow.glsl?raw'
import staticVert from './shaders/static.vert?raw'
import substrate from './shaders/substrate.glsl?raw'
import staticFrag from './shaders/static.frag?raw'
import portraitStyle from './shaders/portrait-style.glsl?raw'
import vehicleStyle from './shaders/vehicle-style.glsl?raw'
import districtStyle from './shaders/district-style.glsl?raw'
import paintedSurfaces from './shaders/painted-surfaces.glsl?raw'
import crowns from './shaders/crowns.glsl?raw'
import waterVert from './shaders/water.vert?raw'
import waterFrag from './shaders/water.frag?raw'
import screenVertex from './shaders/grade.vert?raw'
import combine from './shaders/grade.frag?raw'
import finishStyle from './shaders/finish-style.glsl?raw'
import ao from './shaders/ambient.frag?raw'
import bloom from './shaders/bloom.frag?raw'
import scatter from './shaders/scatter.frag?raw'
import headlights from './shaders/headlights.glsl?raw'
import foliage from './shaders/foliage.glsl?raw'
const shaderMode=(lite?'#define LITE_BUILD 1\n':'')+(compact?'#define COMPACT_BUILD 1\n':'')
const localLighting='#define INTERIOR_LIGHTS 1\n'+lighting.replace('#define ENCLOSURE_BINDINGS',roomProgram)
const artHeader=Object.keys(artUniforms()).map(name=>'uniform float '+name+';\n').join('')+
  'float artWeight(float id){return artStyle==id?artMix:0.;}\n'
const island=substrate+'\n'+vehicleStyle+'\n'+staticFrag
  .replace('#include <district_style>',districtStyle+'\n'+paintedSurfaces)
  .replace('#include <crowns>',crowns)
// The selected tier changes the startup geometry and shader budgets.
// The first two projections keep their original texel pitch. Moving
// objects now reach the third band, where the outer blend ends at 79.68 m.
const cascadeRadius=[6,20,96,322]
export const WATER=-3.1
export type Quality=0|1|2
export function noise(){
  const map=new T.DataTexture(turfNoise(),256,256,T.RGFormat)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.generateMipmaps=true
  map.needsUpdate=true
  return map
}
const v4=()=>new T.Vector4(0,0,0,0)
// Fixed lamps are indexed by the surface they can reach. A lamp crossing
// the edge of a camera-relative shortlist must never turn off mid-pan.
// In the first 12 rows each texel points to one cell's contiguous list.
function buildLampGrid(lamps:T.Vector4[],addresses:WeakMap<T.Vector4,number[]>){
  const nx=128,nz=96,size=4,reach=10,width=1024
  const buckets=Array.from({length:nx*nz},()=>[] as T.Vector4[])
  for(const light of lamps){
    const gx=light.x/size+nx/2,gz=light.z/size+nz/2
    const range=reach/size
    for(let z=Math.max(0,Math.floor(gz-range));z<=Math.min(nz-1,gz+range);z++){
      for(let x=Math.max(0,Math.floor(gx-range));x<=Math.min(nx-1,gx+range);x++){
        const dx=Math.max(0,Math.abs(x+.5-gx)-.5),dz=Math.max(0,Math.abs(z+.5-gz)-.5)
        if(dx*dx+dz*dz<range*range)buckets[z*nx+x].push(light)
      }
    }
  }
  const length=buckets.reduce((n,list)=>n+list.length,nx*nz)
  const height=Math.ceil(length/width)+indoorRows
  const data=new Float32Array(width*height*4)
  let cursor=nx*nz
  buckets.forEach((list,i)=>{
    data[4*i]=cursor
    data[4*i+1]=list.length
    for(const light of list){
      let cells=addresses.get(light)
      if(!cells)addresses.set(light,cells=[])
      cells.push(4*cursor+3)
      light.toArray(data,4*cursor++)
    }
  })
  const tex=new T.DataTexture(data,width,height,T.RGBAFormat,T.FloatType)
  tex.needsUpdate=true
  return tex
}
function createTarget(quality:Quality,renderer:T.WebGLRenderer){
  // Keep the original highlight precision independently of antialiasing.
  // The spatial and temporal modes both use a single sample per frame.
  const hdr=quality>=2&&renderer.extensions.has('EXT_color_buffer_float')
  const t=new T.WebGLRenderTarget(1,1,{depthBuffer:true,type:hdr?T.HalfFloatType:T.UnsignedByteType})
  t.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
  return t
}
function shoreMap(space:Space){
  // Rasterize only terrain that pierces the water, then blur a compact bank mask.
  const canvas=document.createElement('canvas'),el=document.createElement('canvas')
  canvas.width=canvas.height=el.width=el.height=2048
  const c=canvas.getContext('2d')!,d=el.getContext('2d')!
  c.fillStyle='black';c.fillRect(0,0,2048,2048)
  c.fillStyle='#fff';c.strokeStyle='#fff';c.lineWidth=.95;c.lineJoin='round'
  c.scale(4,4);c.translate(256,240)
  for(const body of space.all){
    if(body.bottom>WATER+.05||body.top<WATER||!body.solid)continue
    c.beginPath()
    if(body.poly){
      body.poly.forEach(([x,z],i)=>i?c.lineTo(x,z):c.moveTo(x,z))
      c.closePath()
    }else if(body.radius)c.arc(body.x,body.z,body.radius,0,PI*2)
    else{
      c.save();c.translate(body.x,body.z);c.rotate(-body.yaw)
      c.rect(-body.hw,-body.hd,body.hw*2,body.hd*2);c.restore()
    }
    c.fill();c.stroke()
  }
  d.filter='blur(13px)';d.drawImage(canvas,0,0)
  d.filter='blur(1.45px)';d.globalAlpha=.41;d.drawImage(canvas,0,0)
  d.globalCompositeOperation='lighter'
  d.globalAlpha=.66;d.drawImage(el,0,0)
  const t=new T.CanvasTexture(el)
  t.flipY=false
  return t
}
export class Studio {
  readonly renderer:T.WebGLRenderer
  readonly scene=new T.Scene()
  readonly lawn=new LawnBlades()
  private readonly grassReach={value:26}
  readonly camera=new T.PerspectiveCamera(50,1,.095,1850)
  readonly planCam=new T.OrthographicCamera(-225,225,142.857,-142.857,.5,1800)
  readonly mirrorCam=new T.PerspectiveCamera()
  readonly atlas=new Atlas()
  readonly scenery:T.ShaderMaterial
  private readonly detailMaterials:T.ShaderMaterial[]
  private readonly programs=new StylePrograms()
  private genericJob?:Promise<void>
  private launchLinks?:Set<string>
  private readonly detailZoom={value:1}
  private readonly coverageSamples={value:1}
  readonly postScene=new T.Scene()
  readonly quadCam=new T.OrthographicCamera(-1,1,1,-1,0,1)
  readonly final:T.ShaderMaterial
  readonly ambient:T.ShaderMaterial
  readonly radiance:T.ShaderMaterial
  readonly air:T.ShaderMaterial
  private readonly meter:LightMeter
  readonly art=artUniforms()
  readonly overlay:T.Mesh<T.PlaneGeometry,T.ShaderMaterial>
  readonly screenAO=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
  readonly bright=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
  readonly bloomBlur=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
  readonly wideGlow=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
  private glowPass=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
  readonly sunlight=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
  readonly fill=new T.HemisphereLight(0xffffee,0x9eb7ee,1.35)
  readonly contactSun=new T.DirectionalLight(0xffefd9,2)
  readonly nearSun=new T.DirectionalLight(0xffefd9,.001)
  readonly middleSun=new T.DirectionalLight(0xffefd9,.001)
  readonly farSun=new T.DirectionalLight(0xffefd9,.001)
  private readonly shadowStage=new T.Scene()
  private readonly shadowLights=[this.contactSun,this.nearSun,this.middleSun,this.farSun]
  private readonly passes=this.shadowLights.map(l=>[l])
  private shadowEye?:T.PerspectiveCamera
  private shadowLake?:number
  private shadowWet?:number
  readonly worldPass=new WorldPass(this.scene,this.nearSun)
  private readonly waterWindow=new WaterWindow()
  readonly echo=new T.WebGLRenderTarget(8,8)
  readonly wetEcho=new T.WebGLRenderTarget(8,8)
  readonly sky:T.Mesh
  readonly ocean:T.Mesh
  readonly waterUniforms={
    reflection:{value:this.echo.texture},
    mirrorMatrix:{value:new T.Matrix4()},
    lakeScreen:{value:new T.Vector4()},
    lakeBounds:{value:new T.Vector4()},
    reflectOn:{value:1},
    rings:{value:Array.from({length:12},v4)},
    shores:{value:null as T.Texture|null}
  }
  readonly lights:T.Vector4[]=[]
  readonly rooms=new RoomIllumination()
  // World to the restaurant's local volume. In region-only previews that
  // omit the market, keep the volume clear of all geometry.
  readonly diningRoom=new T.Matrix4().makeTranslation(0,-1024,0)
  private readonly carLight=new VehicleLight()
  private readonly patrolPool:Car[]=[]
  private readonly patrolOrder=new Float32Array(3)
  private readonly lampCentre=vec()
  readonly u={
    ...this.art,
    ...this.rooms.uniforms,
    artTag:{value:0},
    ...this.carLight.uniforms,
    patrolCount:{value:0},patrolLamps:{value:Array.from({length:3},v4)},patrolWash:{value:v4()},
    sunDir:{value:vec(-.64,.8,.43).normalize()},
    shadeCentre:{value:new T.Vector2(.5,.5)},contactCentre:{value:new T.Vector2(.5,.5)},
    middleCentre:{value:new T.Vector2(.5,.5)},cloudPhase:{value:0},
    horizon:{value:vec()},zenith:{value:vec()},ambientTint:{value:vec()},highTint:{value:vec()},
    lowSky:{value:vec()},highSky:{value:vec()},
    clockSec:{value:0},dusk:{value:0},night:{value:0},viewMode:{value:0},hazeScale:{value:1},
    cumulus:{value:null as T.Texture|null},windNoise:{value:noise()},
    calligraphy:{value:this.atlas.texture},subject:{value:vec()},mirrorPass:{value:0},
    arborMap:{value:null as T.Texture|null},
    paintedMap:{value:null as T.Texture|null},
    meadowMap:{value:null as T.Texture|null},
    minerals:{value:blankSurface()},normals:{value:blankSurface()},pbrReady:{value:0},
    panoramas:{value:blankSurface()},envMix:{value:0},
    irradiance:{value:skyVoxel()},
    wetness:{value:0},rain:{value:0},cloudCover:{value:0},mist:{value:0},snow:{value:0},cover:{value:0},
    windStrength:{value:weatherPresets[0].windStrength},breeze:{value:0},trample:{value:0},foliageGust:{value:0},
    stormWind:{value:vec()},shockWind:{value:v4()},rotorWind:{value:v4()},blackout:{value:0},
    portableLight:{value:0},backupCount:{value:0},backupLights:{value:Array.from({length:6},v4)},
    soleL:{value:vec(0,-50,0)},soleR:{value:vec(0,-50,0)},stance:{value:0},
    wetReflection:{value:null as T.Texture|null},wetMatrix:{value:new T.Matrix4()},wetReflectOn:{value:0},
    reliefMap:{value:null as T.Texture|null},
    lampGrid:{value:null as T.DataTexture|null}
  }
  frame:T.WebGLRenderTarget
  geo?:GeometrySet
  quality:Quality=1
  scale=1
  resolution?:Resolution
  hour=12
  post=true
  frameId=0
  lastCalls=0;lastTriangles=0
  private ring=0
  private changed=true
  private shadowCells=[vec(1e5,0,0),vec(1e5,0,0),vec(1e5,0,0)]
  private readonly shadowCentres=[this.u.contactCentre,this.u.shadeCentre,this.u.middleCentre]
  private shadowAnchor=vec()
  private shadowRight=vec()
  private shadowUp=vec()
  private lastTime=-10
  private weatherMode=0
  private aa:Antialias=2
  private readonly temporal=new TemporalAA()
  private readonly temporalTags={value:0}
  private motionAmount=.4
  private bloomAmount=1
  private lowBloomAmount=0
  private priorView=new T.Matrix4()
  private trackedRide?:T.Object3D
  private rideMeshes=new WeakSet<T.Object3D>()
  private priorEye=vec()
  private priorDir=vec()
  private priorFov=0
  private readonly viewClip=new T.Matrix4()
  private readonly waterQueryView=new T.Matrix4()
  private readonly waterResultView=new T.Matrix4()
  private waterSeen=true
  private waterPending=false
  private waterDrawing=false
  private waterQuery?:WebGLQuery
  private readonly direction=vec()
  private readonly reflectedAxes=new T.Matrix4()
  private width=0;private height=0
  constructor(canvas:HTMLCanvasElement,deferCanopy=false){
    this.renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:false,powerPreference:'high-performance',stencil:false})
    this.frame=createTarget(this.quality,this.renderer)
    this.renderer.info.autoReset=false
    this.renderer.shadowMap.enabled=true
    this.renderer.shadowMap.type=T.PCFSoftShadowMap
    this.renderer.setPixelRatio(1)
    // Three's depth materials need an active render state. This empty
    // stage supplies it without submitting a colour mesh or allocating a
    // render target. All views read the same completed cascade set.
    this.shadowStage.onAfterRender=(renderer,_stage,eye)=>{
      if(this.farSun.shadow.needsUpdate)this.middleSun.shadow.needsUpdate=true
      for(let i=3;i>=0;i--){
        const lamp=this.shadowLights[i],live=i<3
        if(!live&&!lamp.shadow.needsUpdate&&lamp.shadow.map)continue
        try{
          this.worldPass.shadows(i===3,this.shadowEye,this.shadowLake,this.shadowWet,lamp,live,i===1||i===2?this.shadowAnchor:undefined,i===2)
          renderer.shadowMap.render(this.passes[i],live?this.scene:this.worldPass.stage,eye)
        }finally{this.worldPass.restore()}
      }
    }
    for(const [i,sun] of this.shadowLights.entries()){
      this.scene.add(sun,sun.target)
      sun.castShadow=true
      const sh=sun.shadow
      const size=cascadeRadius[i]
      sh.camera.left=-size;sh.camera.right=size;sh.camera.top=size;sh.camera.bottom=-size
      sh.camera.near=1;sh.camera.far=i===3?1120:358
      sh.camera.updateProjectionMatrix()
      sh.autoUpdate=i<3
    }
    this.scene.add(this.fill)
    this.configureShadows(this.quality)
    const skyMat=new T.ShaderMaterial({
      side:T.BackSide,depthWrite:false,uniforms:this.u,defines:{SKY_RAYS:1},
      vertexShader:`varying vec3 vDir;
        void main(){vDir=position;gl_Position=(projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.)).xyww;}`,
      fragmentShader:lighting+'\nvarying vec3 vDir; void main(){gl_FragColor=vec4(cloudSky(normalize(vDir),true),1.);}'
    })
    this.sky=new T.Mesh(new T.SphereGeometry(1000,36,20),skyMat)
    this.sky.frustumCulled=false;this.sky.renderOrder=10;this.sky.name='夏云'
    this.scene.add(this.sky)
    // The whole world shares one set of textures across its render programs.
    // Keep a uniform branch per draw. Fixed cells already contain world
    // coordinates, and the vegetation is isolated from rigid architecture.
    const scenery=(tier:number,cellSpace:number)=>this.lit(staticVert,island,{
      alphaToCoverage:true,
      uniforms:{
        cellSpace:{value:cellSpace},motionOwner:{value:0},grassReach:this.grassReach,
        detailBand:{value:detailBands[this.quality][tier]},
        diningRoom:{value:this.diningRoom},
        detailZoom:this.detailZoom,coverageSamples:this.coverageSamples,temporalTags:this.temporalTags,
        detailEye:{value:this.camera.position}
      }
    })
    this.scenery=scenery(0,0)
    // One shared draw flag covers the actual panels, wheels and cabin,
    // without masking the road seen through open windows or bicycle spokes.
    const studio=this
    this.scenery.onBeforeRender=function(this:T.ShaderMaterial,_r,_s,eye,_geometry,object){
      const flag=this.uniforms.motionOwner
      const tracked=studio.trackedRide&&eye===studio.camera&&studio.rideMeshes.has(object)
      const owned=!tracked?0:studio.frame.samples&&studio.frame.texture.type===T.UnsignedByteType?2:1
      if(flag.value!==owned){flag.value=owned;this.uniformsNeedUpdate=true}
    }
    this.detailMaterials=Array.from({length:8},(_,i)=>scenery(i%4,i<4?1:2))
    // WebGLShadowMap mirrors alpha-to-coverage with a 0.5 cutout for
    // these casters. Link that exact variant on the loading screen.
    const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide,alphaTest:.5})
    depth.onBeforeCompile=shader=>{
      shader.uniforms.arborMap=this.u.arborMap
      shader.uniforms.paintedMap=this.u.paintedMap
      shader.uniforms.artStyle=this.u.artStyle
      shader.uniforms.artMix=this.u.artMix
      shader.uniforms.meadowMap=this.u.meadowMap
      for(const id of ['clockSec','windStrength','breeze','trample','foliageGust','shockWind','rotorWind','subject','driving','toVehicle','headBulbs'] as const){
        shader.uniforms[id]=this.u[id]
      }
      shader.vertexShader=foliage+'\nattribute vec4 paint; varying vec3 leafUV;\n'+shader.vertexShader
        .replace('#include <uv_vertex>','#include <uv_vertex>\nleafUV=vec3(uv,paint.a*255.);')
        .replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed+=foliageOffset(int(paint.a*255.+.5),position,normal,uv);')
      shader.fragmentShader='uniform sampler2D meadowMap; uniform float artStyle,artMix; varying vec3 leafUV;\n'+crowns+'\n'+shader.fragmentShader
        .replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
          if(leafUV.z>41.51&&leafUV.z<43.49&&leafImprint(leafUV.xy).a<.33)discard;
          if(abs(leafUV.z-16.)<.45&&leafUV.x>1.99&&texture2D(meadowMap,leafUV.xy-vec2(2.,0.)).a<.43)discard;`)
    }
    this.scenery.userData.depth=depth
    const water=this.lit(waterVert,waterFrag,{uniforms:this.waterUniforms,side:T.DoubleSide,defines:{SKY_RAYS:1}})
    this.ocean=new T.Mesh(new T.PlaneGeometry(2800,2800,1,1),water)
    this.ocean.receiveShadow=true
    this.ocean.position.y=WATER;this.ocean.rotation.x=-PI/2;this.ocean.renderOrder=5;this.ocean.name='莲池'
    // The ocean follows opaque terrain in the render list. Request a GPU
    // visibility hint on the real draw. Never block to fetch the result.
    const gl=this.renderer.getContext() as WebGL2RenderingContext
    this.ocean.onBeforeRender=(_renderer,_scene,camera)=>{
      if(camera!==this.camera||this.quality===0||this.waterPending||!gl.createQuery)return
      this.waterQuery??=gl.createQuery()??undefined
      if(!this.waterQuery)return
      gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE,this.waterQuery)
      this.waterQueryView.copy(this.viewClip)
      this.waterDrawing=true
    }
    this.ocean.onAfterRender=()=>{
      if(!this.waterDrawing)return
      gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE)
      this.waterDrawing=false;this.waterPending=true
    }
    canvas.addEventListener('webglcontextrestored',()=>{
      this.waterQuery=undefined;this.waterPending=false;this.waterSeen=true;this.changed=true
      this.meter.reset()
      this.worldPass.invalidate()
      this.farSun.shadow.needsUpdate=true
    })
    this.scene.add(this.ocean)
    this.final=new T.ShaderMaterial({
      uniforms:{...this.art,artTag:this.u.artTag,frame:{value:this.frame.texture},depthMap:{value:this.frame.depthTexture},pixel:{value:new T.Vector2()},
        subject:this.u.subject,stance:this.u.stance,soleL:this.u.soleL,soleR:this.u.soleR,roomEnclosure:this.rooms.enclosure,
        nearClip:{value:.1},farClip:{value:1800},night:this.u.night,dusk:this.u.dusk,ortho:this.u.viewMode,
        aaMode:{value:0},grade:{value:0},artInspect:{value:0},motionScale:{value:0},motionLimit:{value:.048*this.motionAmount},freezeMotion:{value:0},previousClip:{value:new T.Matrix4()},
        eyeShift:{value:new T.Vector4()},cloudCover:this.u.cloudCover,mist:this.u.mist,
        cameraWorld:{value:this.camera.matrixWorld},burstLight:{value:v4()},wetness:this.u.wetness,...this.carLight.uniforms,
        subtle:{value:1},edgePower:{value:1},frameTime:this.u.clockSec,sunPoint:{value:vec()},
        tangent:{value:new T.Vector2()},fullFx:{value:1},ambient:{value:this.screenAO.texture},
        bloom:{value:this.bloomBlur.texture},glow:{value:this.wideGlow.texture},bloomGain:{value:0},rain:this.u.rain,
        focusPlane:{value:4},aperture:{value:0},exposure:{value:1},sunlight:{value:this.sunlight.texture}},
      defines:{QUAD_SUN:1},vertexShader:shaderMode+screenVertex,
      fragmentShader:shaderMode+artHeader+headlights+'\n'+combine.replace('#include <finish_style>',finishStyle),
      depthTest:false,depthWrite:false
    })
    this.temporal.bindMotion(this.final)
    this.meter=new LightMeter(this.final)
    this.final.uniforms.eyeGain=this.meter.gain
    this.final.uniforms.eyeReading=this.meter.light
    this.ambient=new T.ShaderMaterial({
      uniforms:this.final.uniforms,vertexShader:this.final.vertexShader,fragmentShader:shaderMode+ao,depthWrite:false,depthTest:false
    })
    this.air=new T.ShaderMaterial({
      uniforms:{
        ...this.art,
        depths:this.final.uniforms.depthMap,clip:{value:new T.Vector2(this.camera.near,this.camera.far)},
        tangent:this.final.uniforms.tangent,eye:{value:this.camera.position},worldMatrix:{value:this.camera.matrixWorld},
        sunDir:this.u.sunDir,sunTone:this.u.highTint,night:this.u.night,dusk:this.u.dusk,irradiance:this.u.irradiance,
        blackout:this.u.blackout,roomEnclosure:this.rooms.enclosure,
        cloudCover:this.u.cloudCover,mist:this.u.mist,rain:this.u.rain,
        windNoise:this.u.windNoise,breeze:this.u.breeze,cloudPhase:this.u.cloudPhase,shadeCentre:this.u.shadeCentre,...this.carLight.uniforms,
        closeShadow:{value:this.nearSun.shadow.matrix},fieldShadow:{value:this.farSun.shadow.matrix},
        nearMap:{value:null},farMap:{value:null}
      },
      vertexShader:this.final.vertexShader,fragmentShader:shaderMode+headlights+'\n'+scatter,depthTest:false,depthWrite:false
    })
    this.radiance=new T.ShaderMaterial({
      uniforms:{...this.art,src:{value:this.frame.texture},night:this.u.night,prefilter:{value:1},axis:{value:new T.Vector2()},bloomBoost:{value:0}},
      vertexShader:this.final.vertexShader,fragmentShader:artHeader+bloom,depthWrite:false,depthTest:false
    })
    const plane=this.overlay=new T.Mesh(new T.PlaneGeometry(2,2),this.final)
    plane.frustumCulled=false
    this.postScene.add(plane)
    if(!deferCanopy)this.canopy()
    this.setTime(this.hour)
    this.setOrtho(1575,1000)
  }
  private canopy(){
    const u=this.u
    u.arborMap.value??=arborAtlas()
    if(!u.paintedMap.value){
      // Two equal-size RGBA atlases share one sampler, leaving four
      // shadow units even on a 16-sampler WebGL2 implementation.
      const a=painterlyCanopy(),b=forestAtlas() as T.DataTexture
      const data=new Uint8Array(2*512*512*4)
      data.set(a.image.data);data.set(b.image.data,512*512*4)
      const atlas=new T.DataArrayTexture(data,512,512,2)
      atlas.wrapS=atlas.wrapT=T.RepeatWrapping
      atlas.minFilter=T.LinearMipmapLinearFilter;atlas.magFilter=T.LinearFilter
      atlas.anisotropy=2;atlas.generateMipmaps=true;atlas.needsUpdate=true
      u.paintedMap.value=atlas
    }
    u.meadowMap.value??=meadowAtlas()
  }
  // Queue links before decoding materials and tessellating the city. Do not
  // fetch the shader uniforms before those asynchronous GPU jobs can finish.
  // The target is relevant since Three includes its colour space in the key.
  prepare(coach?:T.ShaderMaterial){
    this.launchLinks=new Set()
    const r=this.renderer,prev=r.getRenderTarget(),geo=this.overlay.geometry
    this.programs.start(this.art.artStyle.value)
    if(coach)this.programs.add(coach)
    r.setRenderTarget(this.echo)
    const queue=new T.Group()
    // All tiers instance lanterns and doors. The low tier also reuses
    // the same program on repeated facade elements.
    const instance=new T.InstancedMesh(geo,this.scenery,1)
    queue.add(instance)
    if(coach)queue.add(new T.Mesh(geo,coach))
    queue.add(new T.Mesh(geo,[this.scenery,this.sky.material as T.Material,
      this.ocean.material as T.Material,this.scenery.userData.depth]))
    this.programs.remember(queue)
    r.compile(queue,this.camera,this.scene)
    instance.dispose()
    r.compile(new T.Mesh(geo,[this.ambient,this.air,this.radiance,this.meter.material,this.temporal.resolve,...(this.aa===2?[this.final]:[])]),this.quadCam,this.postScene)
    r.setRenderTarget(prev)
    r.compile(new T.Mesh(geo,this.temporal.present),this.quadCam,this.postScene)
    r.compile(this.postScene,this.quadCam)
    r.getContext().flush()
  }
  async awaitScene(progress?:(done:number,total:number)=>void){
    // Poll only once CPU construction has finished. A single material may
    // have both an instanced and an ordinary program, so count actual links.
    const r=this.renderer,gl=r.getContext(),ext=gl.getExtension('KHR_parallel_shader_compile')
    if(!ext||!r.info.programs?.length)return
    const programs=r.info.programs.map(p=>p.program).filter(Boolean)
    const total=programs.length,until=performance.now()+15000
    let last=-1
    gl.flush()
    // If a driver stops reporting progress, fall back to the normal
    // synchronous WebGL first-use barrier. Never skip a required program.
    while(programs.length&&!gl.isContextLost()&&performance.now()<until){
      for(let i=programs.length-1;i>=0;i--){
        if(gl.getProgramParameter(programs[i],ext.COMPLETION_STATUS_KHR))programs.splice(i,1)
      }
      const done=total-programs.length
      if(done!==last){last=done;progress?.(done,total)}
      if(programs.length)await new Promise<void>(finish=>setTimeout(finish,40))
    }
  }
  prepareActor(root:T.Object3D){
    const r=this.renderer,prev=r.getRenderTarget()
    this.programs.remember(root)
    r.setRenderTarget(this.echo)
    r.compile(root,this.camera,this.scene)
    r.setRenderTarget(prev)
    r.getContext().flush()
  }
  // These transparent effects otherwise link synchronously at the end of
  // the very first colour pass. Submit each shared program just once.
  prepareEffect(key:string,object:T.Object3D){
    if(!this.launchLinks||this.launchLinks.has(key))return
    this.launchLinks.add(key)
    this.prepareActor(object)
  }
  needsStyle(style:number){
    return this.programs.needs(style)&&this.renderer.extensions.has('KHR_parallel_shader_compile')
  }
  get fastStyles(){return this.programs.generic}
  warmStyles(){
    if(this.needsStyle(-1))return this.genericJob??=this.prepareStyle(-1).catch(()=>{})
  }
  prepareStyle(style:number,wanted?:()=>boolean){
    return this.programs.prepare(style,this.renderer,this.camera,this.scene,this.echo,wanted)
  }
  lit(vertexShader:string,fragmentShader:string,extras:T.ShaderMaterialParameters={}){
    const surface=vertexShader===staticVert
    if(surface)vertexShader=foliage+'\n'+staticVert
    const portrait=fragmentShader.includes('#include <portrait_style>')
    if(portrait)fragmentShader=fragmentShader.replace('#include <portrait_style>',portraitStyle)
    return this.programs.add(new T.ShaderMaterial({
      vertexShader,fragmentShader:shaderMode+(portrait?'#define PORTRAIT_RECEIVER 1\n':'')+
        (surface||portrait?localLighting:lighting)+'\n'+shadows+'\n'+fragmentShader,
      side:T.DoubleSide,shadowSide:T.DoubleSide,lights:true,
      ...extras,uniforms:{...T.UniformsUtils.merge([T.UniformsLib.lights]),...this.u,...extras.uniforms}
    }))
  }
  async textures(){
    const loader=new T.TextureLoader(),reader=new SurfaceReader()
    // Enqueue each immutable array as soon as its own slices are ready.
    // Leave mutable lettering alone until the districts have drawn it.
    const ready=<V extends T.Texture>(texture:V)=>{
      this.renderer.initTexture(texture)
      return texture
    }
    const payload=Promise.all([
      loader.loadAsync(resource('art/cumulus.webp')),loadRelief(loader),
      loadSurface('minerals').then(ready),loadSurface('normals').then(ready),
      loadIrradiance().then(ready),loadSurface('reflections.webp',reader).then(ready)]).finally(()=>reader.close())
    // Let SurfaceReader hand all local blobs to its worker first.
    await Promise.resolve()
    this.canopy()
    const [cloud,relief,albedo,detail,field,panoramas]=await payload
    delete window.__shFields
    this.u.panoramas.value=panoramas;this.u.envMix.value=1
    this.u.irradiance.value=field
    this.u.minerals.value=albedo;this.u.normals.value=detail;this.u.pbrReady.value=1
    relief.wrapS=relief.wrapT=T.RepeatWrapping
    relief.anisotropy=4;this.u.reliefMap.value=relief
    cloud.flipY=false;cloud.wrapS=T.RepeatWrapping;cloud.anisotropy=4
    this.u.cumulus.value=cloud
    this.surfaceFiltering()
  }
  private surfaceFiltering(){
    const max=this.renderer.capabilities.getMaxAnisotropy()
    const {minerals,normals,reliefMap,calligraphy,meadowMap,arborMap}=this.u
    for(const tex of [minerals.value,normals.value,reliefMap.value,calligraphy.value,meadowMap.value,arborMap.value]){
      if(!tex)continue
      const ground=tex===minerals.value||tex===normals.value
      const basic=ground?(lite?2:4):tex===calligraphy.value&&!lite?8:4
      const next=Math.min(max||1,this.quality===2?(compact||!ground?8:16):basic)
      if(tex.anisotropy!==next){tex.anisotropy=next;tex.needsUpdate=true}
    }
  }
  useWorld(geo:GeometrySet){
    this.geo=geo;this.waterUniforms.shores.value=shoreMap(geo.space);this.changed=true
    this.u.lampGrid.value?.dispose()
    this.lampCells=new WeakMap()
    this.u.lampGrid.value=buildLampGrid(this.lights,this.lampCells)
    for(const {tier,mesh,wind} of geo.clusters){
      if(wind!==undefined)mesh.material=this.detailMaterials[(tier===4?0:tier)+(wind?4:0)]
    }
    this.worldPass.attach(geo.clusters,geo.walls)
    this.lawn.install(this.scene,this.detailMaterials[4])
    this.farSun.shadow.needsUpdate=true
  }
  lamp(p:Pt,power=1){this.lights.push(new T.Vector4(...p,power))}
  private lampCells=new WeakMap<T.Vector4,number[]>()
  switchLamp(light:T.Vector4,power:number){
    light.w=power
    const grid=this.u.lampGrid.value
    if(!grid)return
    for(const offset of this.lampCells.get(light)??[])grid.image.data[offset]=power
    grid.needsUpdate=true
    this.farSun.shadow.needsUpdate=true
  }
  splash(x:number,z:number,amount=1){
    this.waterUniforms.rings.value[this.ring++%12].set(x,z,this.u.clockSec.value,amount)
  }
  setOrtho(w:number,h:number){
    const cam=this.planCam
    const sx=225*Math.max(1,w/h/1.575),sy=sx*h/w
    cam.left=-sx;cam.right=sx;cam.top=sy;cam.bottom=-sy
    const target=vec()
    cam.position.set(-.5547*.82025,.572,.83205*.82025).normalize().multiplyScalar(675)
    cam.lookAt(target);cam.updateMatrixWorld()
    const off=vec((.5-850/1575)*450,(558/1000-.5)*285.714,0).applyQuaternion(cam.quaternion)
    cam.position.add(off);cam.updateMatrixWorld();cam.updateProjectionMatrix()
  }
  setBlackout(off:boolean){
    if(this.u.blackout.value===+off)return
    this.u.blackout.value=+off
    this.setTime(this.hour)
  }
  setTime(h:number){
    if(Math.abs(h-this.hour)>.16)this.temporal.reset()
    this.hour=h
    // Only city skyglow is lost in an outage. Sun position, dusk and the
    // direct light always follow the running clock, including at dawn.
    const t=Math.abs(12-h),a=smooth(4.1,6.66,t),b=smooth(6.14,7.75,t),d=a*(1-b)
    this.u.dusk.value=d;this.u.night.value=b
    const palette=(v:T.Vector3,noon:Pt,eve:Pt,dark:Pt)=>v.set(...noon).lerp(vec(...eve),a).lerp(vec(...dark),b)
    const dawn=h<12?smooth(1.75,5.35,t)*(1-b):0
    palette(this.u.zenith.value,[.134,.421,.704],[.195,.283,.494],[.024,.049,.118])
    palette(this.u.horizon.value,[.826,.92,.972],[1.,.699,.507],[.174,.252,.405])
    palette(this.u.highTint.value,[1.048,.993,.898],[1.18,.837,.596],[.417,.525,.733])
    palette(this.u.ambientTint.value,[.584,.687,.827],[.523,.547,.704],[.244,.333,.486])
    const lostGlow=this.u.blackout.value*b
    if(lostGlow){
      this.u.ambientTint.value.multiplyScalar(1-.16*lostGlow)
      this.u.horizon.value.multiplyScalar(1-.28*lostGlow)
    }
    if(dawn){
      this.u.horizon.value.lerp(vec(1.,.844,.756),dawn*.69)
      this.u.zenith.value.lerp(vec(.235,.493,.698),dawn*.46)
      this.u.highTint.value.lerp(vec(1.124,.964,.816),dawn*.82)
      this.u.ambientTint.value.lerp(vec(.561,.711,.812),dawn*.68)
    }
    const profile=artStyles[this.art.artStyle.value],amount=this.art.artMix.value
    const light=(value:T.Vector3,rgb:Pt)=>{
      value.x*=1+(rgb[0]-1)*amount
      value.y*=1+(rgb[1]-1)*amount
      value.z*=1+(rgb[2]-1)*amount
    }
    light(this.u.ambientTint.value,profile.shade)
    light(this.u.highTint.value,profile.sun)
    const style=this.art.artStyle.value
    for(let i=0;i<3;i++){
      this.u.lowSky.value.setComponent(i,skyChannel(style,amount,d,b,lostGlow,i,this.u.horizon.value.getComponent(i)))
      this.u.highSky.value.setComponent(i,skyChannel(style,amount,d,b,lostGlow,i+3,this.u.zenith.value.getComponent(i)))
    }
    const sun=this.u.sunDir.value
    const sx=sun.x,sy=sun.y,sz=sun.z
    const theta=(h-12)*PI/12
    sun.set(-sin(theta)*1.20,Math.max(.21,cos(theta)*.76),.28-.765*a)
    sun.normalize().lerp(vec(.33,.87,-.37).normalize(),b).normalize()
    // Sky colour and style sliders can change without moving either light.
    if(sx!==sun.x||sy!==sun.y||sz!==sun.z){
      this.farSun.target.position.set(0,2,-16)
      this.farSun.position.copy(this.farSun.target.position).addScaledVector(sun,540)
      this.farSun.shadow.needsUpdate=true
      this.worldPass.invalidate()
      for(const cell of this.shadowCells)cell.x=1e5
    }
    this.changed=true
  }
  get weather(){return this.weatherMode}
  setWeather(mode:number){
    if(this.weatherMode!==mode)this.temporal.reset()
    this.weatherMode=weatherPresets[mode]?mode:0
    const preset=weatherPresets[this.weatherMode]
    for(const name of Object.keys(preset) as (keyof typeof preset)[])this.u[name].value=preset[name]
    this.changed=true
  }
  // Bilinear sampling at the same texel centres as wind() in light.glsl.
  // Particle emission and the reflective puddle share a stationary mask.
  puddleAt(x:number,z:number){
    const pixels=this.u.windNoise.value.image.data as Uint8Array
    const wind=(frequency:number)=>{
      const a=x*frequency-.5,b=z*frequency-.5,i=Math.floor(a),j=Math.floor(b)
      const u=i&255,v=(i+1)&255,k=(j&255)<<8,l=((j+1)&255)<<8
      return mix(mix(pixels[(k+u)*2],pixels[(k+v)*2],a-i),mix(pixels[(l+u)*2],pixels[(l+v)*2],a-i),b-j)/255
    }
    return smooth(.422,.61,wind(.657)*.55+wind(1.737)*.33+wind(6.3)*.12)
  }
  setLook(grade=0,motionBlur=.2,bloom=1,bloomLow=0){
    if(this.final.uniforms.grade.value!==grade||this.bloomAmount!==bloom||this.lowBloomAmount!==bloomLow)this.temporal.reset()
    this.final.uniforms.grade.value=clamp(Math.round(grade),0,3)
    this.motionAmount=2*clamp(motionBlur,0,1)
    this.bloomAmount=clamp(bloom,0,2)
    this.lowBloomAmount=clamp(bloomLow,0,2)
    this.final.uniforms.motionLimit.value=.048*this.motionAmount
  }
  setArt(index:number,tune?:ArtTune,generic=false){
    const a=this.art,sky=a.artMix.value,mode=a.artStyle.value,mirror=a.artMirror.value
    const changed=applyStyle(a,index,tune)
    // Promoting the same palette to a linked program must not reset
    // exposure, motion history or reflection targets a second time.
    this.programs.select(generic?-1:a.artStyle.value)
    if(!changed)return
    // Updating a slider must never reset weather, vehicles or game time.
    if(mode!==a.artStyle.value||sky!==a.artMix.value)this.setTime(this.hour)
    if(mirror!==a.artMirror.value&&this.width)this.mirrorSize(this.width,this.height)
    this.resetMotion()
    this.changed=true
  }
  resetMotion(){this.priorFov=0;this.temporal.reset();this.meter.reset()}
  setAA(mode:Antialias){
    if(this.aa===mode)return
    if(this.aa===2)this.temporal.release()
    this.aa=mode
    this.temporal.reset()
  }
  followRide(root?:T.Object3D){
    if(this.trackedRide===root)return
    this.temporal.reset()
    this.trackedRide=root
    this.rideMeshes=new WeakSet()
    root?.traverse(child=>{if(child instanceof T.Mesh)this.rideMeshes.add(child)})
    this.priorFov=0
  }
  // One bounded set of emitters for all materials, including the two
  // reflected views. No new lights, texture passes or shadow casters.
  updatePatrolLights(cars:readonly Car[],time:number,stars:number,spot?:T.Vector3){
    const {patrolCount,patrolLamps,patrolWash}=this.u,eye=this.camera.position
    const pool=this.patrolPool,order=this.patrolOrder
    patrolCount.value=pool.length=0
    if(spot&&stars>=4&&spot.distanceToSquared(eye)<64*64)
      patrolWash.value.set(spot.x,spot.y,spot.z,stars===5?1:.84)
    else patrolWash.value.w=0
    if(!stars)return
    const limit=this.quality===2?3:2
    for(const c of cars){
      if(!c.police||!c.body.active||c.wear.disabled||c.tumbling)continue
      const root=c.rig.root,d=root.userData
      if(!root.visible||d.offDuty||d.driverExit===1)continue
      const dist=root.position.distanceToSquared(eye)
      if(dist>48*48)continue
      let i=pool.length
      while(i&&dist<order[i-1]){
        if(i<limit){pool[i]=pool[i-1];order[i]=order[i-1]}
        i--
      }
      if(i<limit){pool[i]=c;order[i]=dist}
    }
    for(let i=0;i<pool.length;i++){
      const c=pool[i],root=c.rig.root,d=root.userData,bike=d.patrolBike
      // These phases and offsets match the two existing beacon meshes.
      const red=bike?time%.68>=.34:(time+(d.lightOffset??0))%.688<.344
      const side=red?1:-1,frame:T.Object3D=d.passengerFrame?.()??root
      const p=this.lampCentre.set(side*(bike?.245:.362),bike?.771:c.rig.height-.055,
        bike?-.596:d.model?beaconZ(d.model):-.516)
      frame.localToWorld(p)
      const fade=1-smooth(30*30,48*48,order[i])
      patrolLamps.value[i].set(p.x,p.y,p.z,side*fade*(bike?.52:1))
    }
    patrolCount.value=pool.length
  }
  setVehicleLighting(car:T.Object3D|null,speed=0,headlamps=1,braking=0,steering=0,
    leftHealth=1,rightHealth=1,leftTailHealth=1,rightTailHealth=1,mini=false){
    this.carLight.set(car,speed,headlamps,braking,steering,leftHealth,rightHealth,leftTailHealth,rightTailHealth,mini)
  }
  private configureShadows(q:Quality){
    const sizes=shadowSizes(q)
    for(const [index,lamp] of this.shadowLights.entries()){
      const sh=lamp.shadow
      const res=Math.min(sizes[index],this.renderer.capabilities.maxTextureSize)
      if(sh.mapSize.x!==res){
        sh.map?.dispose()
        sh.map=null
        sh.mapSize.setScalar(res)
      }
      const pitch=cascadeRadius[index]*2/res
      sh.normalBias=pitch*[.46,.48,.53,.58][index]
      sh.bias=-pitch*.26/(sh.camera.far-sh.camera.near)
      // On the two broadest projections, the first two packed bytes resolve 5.45 mm
      // (17 mm for the island). Keep full RGBA precision in both live maps.
      // Offset the missing low bytes by half a depth step on the receiver.
      if(index>=2){
        sh.map??=new T.WebGLRenderTarget(res,res,{
          format:T.RGFormat,minFilter:T.NearestFilter,magFilter:T.NearestFilter,
          depthTexture:new T.DepthTexture(res,res,T.UnsignedShortType)
        })
        sh.bias-=.5/65536
      }
      sh.needsUpdate=true
    }
    for(const cell of this.shadowCells)cell.x=1e5
    this.worldPass.invalidate()
  }
  setQuality(q:Quality){
    if(q===this.quality)return
    this.temporal.reset()
    this.configureShadows(q)
    this.quality=q
    this.art.artQuality.value=q*.5
    this.meter.reset()
    this.detailMaterials.forEach((mat,i)=>mat.uniforms.detailBand.value=detailBands[q][i%4])
    this.surfaceFiltering()
    this.frame.dispose();this.frame=createTarget(q,this.renderer)
    this.final.uniforms.frame.value=this.frame.texture
    this.final.uniforms.depthMap.value=this.frame.depthTexture
    this.width=0;this.changed=true
  }
  resize(width=window.innerWidth,height=window.innerHeight){
    if(width<=0||height<=0)return
    const {w,h}=sceneSize(this.resolution??height,this.scale,width,height)
    if(w===this.width&&h===this.height)return
    this.temporal.reset()
    this.width=w;this.height=h
    this.renderer.setSize(w,h,false)
    this.frame.setSize(w,h)
    const aoScale=this.quality===0?.33:this.quality===2?.8:.5
    this.screenAO.setSize(Math.max(1,Math.round(w*aoScale)),Math.max(1,Math.round(h*aoScale)))
    const factor=this.quality===2?3:this.quality===0?5:4
    this.sunlight.setSize(Math.max(1,Math.round(w/factor)),Math.max(1,Math.round(h/factor)))
    this.bright.setSize(Math.round(w*.25),Math.round(h*.25));this.bloomBlur.setSize(this.bright.width,this.bright.height)
    this.wideGlow.setSize(Math.round(w*.125),Math.round(h*.125))
    this.glowPass.setSize(this.wideGlow.width,this.wideGlow.height)
    this.mirrorSize(w,h)
    this.final.uniforms.pixel.value.set(1/w,1/h)
    this.camera.aspect=w/h;this.camera.updateProjectionMatrix()
    this.setOrtho(w,h)
    this.changed=true
  }
  private mirrorSize(w:number,h:number){
    const quality=this.quality
    const enabled=quality>0&&this.art.artMirror.value>0
    const high=this.art.artMirror.value>.75
    const f=quality===2?(high?1:.85):(high?.42:.33)
    const wet=f
    const type=quality===2?this.frame.texture.type:T.UnsignedByteType
    for(const target of [this.echo,this.wetEcho])if(type!==target.texture.type){
      target.dispose()
      target.texture.type=type
    }
    this.echo.setSize(enabled?Math.max(1,Math.round(w*f)):1,enabled?Math.max(1,Math.round(h*f)):1)
    this.wetEcho.setSize(enabled?Math.max(1,Math.round(w*wet)):1,enabled?Math.max(1,Math.round(h*wet)):1)
    this.waterSeen=true
  }
  private mirror(cam:T.PerspectiveCamera,wet=false){
    const mirror=this.mirrorCam
    mirror.position.setFromMatrixPosition(cam.matrixWorld)
    mirror.position.y=2*(wet?.044:WATER)-mirror.position.y
    // Reflect the presented camera directly. Reverse its horizontal basis
    // as well, keeping a proper rotation even during roll or a steep dive.
    const axes=this.reflectedAxes.extractRotation(cam.matrixWorld),a=axes.elements
    a[0]*=-1;a[2]*=-1;a[5]*=-1;a[9]*=-1
    mirror.quaternion.setFromRotationMatrix(axes)
    mirror.near=cam.near;mirror.far=cam.far
    mirror.projectionMatrix.copy(cam.projectionMatrix)
    // Overscan by six percent to let refracted rays sample beyond the
    // visible edge without spilling the fallback sky into an underpass.
    const overscan=.929
    mirror.projectionMatrix.elements[0]*=overscan
    mirror.projectionMatrix.elements[5]*=overscan
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert()
    mirror.updateMatrixWorld()
    const target=wet?this.wetEcho:this.echo
    // Only rays pointing upward from the virtual camera can reach the
    // reflecting plane. Bound the horizon at both screen edges, then leave
    // room for ripples, refraction, the soft vertical lobe and filtering.
    const m=mirror.matrixWorld.elements,p=mirror.projectionMatrix.elements
    const slope=m[5]/p[5],side=m[1]/p[0]
    let rows=target.height
    if(slope<-.00001&&cam.position.y>(wet?.044:WATER)){
      const horizon=(Math.abs(side)+side*p[8]-m[9])/(-slope)-p[9]
      const over=wet?.16:.032
      rows=clamp(Math.ceil((.5+.5*horizon+over)*target.height)+4,1,target.height)
    }
    let first=0,left=0,right=target.width
    const u=.5-.5*(1+overscan)*p[8],v=.5-.5*(1-overscan)*p[9],scale=overscan*.5
    if(!wet&&this.geo&&cam.position.y>WATER+.12){
      const a=this.waterWindow,w=target.width,h=target.height
      // Plane rays have reversed X in the reflected camera. Leave the
      // full wave displacement plus the outermost highlight/filter taps.
      left=Math.max(0,Math.floor(w*(u-scale*a.right-.044))-7)
      right=Math.min(w,Math.ceil(w*(u-scale*a.left+.044))+7)
      first=Math.max(0,Math.floor(h*(v+scale*a.bottom-.032))-5)
      rows=Math.min(rows,Math.ceil(h*(v+scale*a.top+.032))+5)
      if(first>=rows||left>=right){first=left=0;rows=h;right=w}
    }
    target.scissorTest=first>0||rows<target.height||left>0||right<target.width
    target.scissor.set(left,first,right-left,rows-first)
    if(!wet){
      // Every flat water pixel has one exact reflected pixel in this draw.
      // Use the same off-axis projection for sampling and the scissor.
      this.waterUniforms.lakeScreen.value.set(-overscan/this.width,overscan/this.height,u+scale,v-scale)
      this.waterUniforms.lakeBounds.value.set(left/target.width,first/target.height,right/target.width,rows/target.height)
    }
    const plane=wet?this.u.wetMatrix.value:this.waterUniforms.mirrorMatrix.value
    plane.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    this.u.mirrorPass.value=wet?2:1
    if(wet)this.u.wetReflection.value=null
    const showWater=this.ocean.visible,auto=this.renderer.shadowMap.autoUpdate
    this.ocean.visible=false
    this.renderer.shadowMap.autoUpdate=false
    // Half-resolution reflections omit sub-pixel relief. Preserve all
    // silhouettes, lamp rows and traffic, and the fine tiers by the viewer.
    try{
      this.worldPass.reflection(mirror,cam.position,detailBands[this.quality],this.detailZoom.value,wet?.171:-3.05,
        rows/target.height,first/target.height,left/target.width,right/target.width)
      this.renderer.setRenderTarget(target)
      this.renderer.render(this.scene,mirror)
    }finally{
      this.worldPass.restore()
      this.renderer.shadowMap.autoUpdate=auto
      this.ocean.visible=showWater
      this.u.mirrorPass.value=0
    }
    if(wet)this.u.wetReflection.value=this.wetEcho.texture
  }
  private doorway?:VenueView
  doorWeather?:Pick<Drizzle,'beginDoor'|'endDoor'>
  setDoor(door:DoorView|undefined,actor:T.Object3D,item?:T.Object3D,company?:readonly T.Object3D[]){
    this.rooms.door(door)
    if(!door&&!this.doorway?.active)return
    ;(this.doorway??=new VenueView(this)).set(door,actor,item,company)
  }
  draw(clock:number,subject:T.Vector3,overview=false,rear?:(dt:number)=>void,viewDelta=0,frameDelta?:number){
    this.launchLinks=undefined
    const pass=this.doorway
    if(pass&&!pass.active&&pass.retire(clock))this.doorway=undefined
    if(overview||!pass?.active)return this.drawWorld(clock,subject,overview,rear,viewDelta,frameDelta)
    try{
      const at=pass.begin(subject)
      this.drawWorld(clock,at,false,rear,viewDelta,frameDelta,pass)
    }finally{pass.end()}
  }
  private onlyRoom(cam:T.Camera,overview:boolean,door?:VenueView){
    return !overview&&!door&&cam instanceof T.PerspectiveCamera&&cam.position.y>80&&
      cam.far<64&&this.rooms.isolated
  }
  private placeShadow(subject:T.Vector3,eye:T.Vector3){
    // Orbiting the character must not pan the depth atlas. A detached
    // camera picks up the focus smoothly as it leaves the follow radius.
    const focus=this.shadowAnchor.copy(subject).lerp(eye,smooth(10,26,eye.distanceTo(subject)))
    const sun=this.u.sunDir.value,side=this.shadowRight,up=this.shadowUp
    side.set(sun.z,0,-sun.x).normalize()
    up.crossVectors(sun,side)
    const x=focus.dot(side),y=focus.dot(up)
    for(let i=0;i<3;i++){
      const light=this.shadowLights[i],cell=this.shadowCells[i],extent=cascadeRadius[i]
      const target=light.target.position
      // Shift the cached projection only when the guard band is exhausted.
      // Keeping depth fixed also prevents tiny Z differences on static walls.
      if(cell.x===1e5||Math.abs(target.dot(side)-x)>extent*.15||Math.abs(target.dot(up)-y)>extent*.15||
          Math.abs(cell.dot(sun)-focus.dot(sun))>35){
        const step=2*extent/light.shadow.mapSize.x
        const depth=cell.x===1e5||Math.abs(cell.dot(sun)-focus.dot(sun))>35?focus.dot(sun):cell.dot(sun)
        cell.copy(sun).multiplyScalar(depth)
        target.copy(cell).addScaledVector(side,Math.round(x/step)*step)
          .addScaledVector(up,Math.round(y/step)*step)
        light.position.copy(target).addScaledVector(sun,164)
        light.shadow.needsUpdate=true
      }
      this.shadowCentres[i].value.set(.5+(x-target.dot(side))/(2*extent),.5+(y-target.dot(up))/(2*extent))
    }
  }
  private drawWorld(clock:number,subject:T.Vector3,overview:boolean,rear:((dt:number)=>void)|undefined,viewDelta:number,frameDelta?:number,door?:VenueView){
    const renderer=this.renderer,cam=overview?this.planCam:this.camera
    renderer.info.reset()
    const dt=clock-this.lastTime
    // Integrate the wind speed instead of scaling the full simulation time.
    // Changing weather must not jump the cloud layer or the foliage phase.
    this.u.breeze.value=this.lastTime<0||dt<0?clock:this.u.breeze.value+dt*(.806+.88*this.u.windStrength.value)
    this.u.clockSec.value=clock
    const wind=this.u.windStrength.value
    // Keep the sky animated in fair weather without a scrolling layer
    // of illumination on the street. Integrate to avoid weather-change jumps.
    if(this.lastTime>=0&&dt>0)this.u.cloudPhase.value+=dt*(.15+.42*wind)*smooth(.02,.55,this.u.cloudCover.value)
    this.u.foliageGust.value=wind>.68?smooth(.68,1,wind)*(gustWave(clock)-.02):0
    this.u.subject.value.copy(subject)
    this.u.viewMode.value=overview?1:0
    this.carLight.sync(this.geo?.space)
    cam.updateMatrixWorld()
    const at=cam.position
    this.rooms.view(at,subject,overview)
    const room=this.onlyRoom(cam,overview,door)
    const deferSun=room&&!!this.nearSun.shadow.map&&!!this.farSun.shadow.map
    if(!deferSun)this.placeShadow(subject,at)
    // A window mullion at 1440p or a long camera lens can cover more
    // pixels at the same distance. Both the CPU and shader share this band.
    // Never shrink a band when driving, zooming out or reducing resolution.
    const lens=Math.max(1,.46631/Math.tan(this.camera.fov*PI/360))
    const density=Math.sqrt(clamp(this.height/1080,1,1.34))
    const zoom=this.detailZoom.value=overview?1:clamp(lens*density,1,2.6)
    if(!deferSun)this.geo?.cull(at,this.quality,overview,zoom,this.farSun.shadow.needsUpdate)
    const look=cam.getWorldDirection(this.direction)
    this.viewClip.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    if(this.waterPending&&this.waterQuery){
      const gl=renderer.getContext() as WebGL2RenderingContext
      if(gl.getQueryParameter(this.waterQuery,gl.QUERY_RESULT_AVAILABLE)){
        this.waterSeen=!!gl.getQueryParameter(this.waterQuery,gl.QUERY_RESULT)
        this.waterResultView.copy(this.waterQueryView)
        this.waterPending=false
      }
    }
    // A negative visibility result belongs to the camera that produced it.
    // Never use it after a pan, roll, zoom, teleport or a moving shoreline.
    const art=this.art,style=art.artStyle.value
    const reflections=this.quality>0&&art.artMirror.value>0&&!overview&&at.y>WATER-.1&&at.y<235
    // Glass and clearcoat identify themselves in fully covered samples.
    // The HDR path uses values over one to keep alpha-to-coverage intact.
    this.u.artTag.value=this.post&&reflections&&art.artMix.value>0&&art.artMirror.value>.75&&
      (style===5||style===2||style===0)?
      this.frame.texture.type===T.HalfFloatType?1:this.frame.samples===0?-1:0:0
    const view=cam.matrixWorld.elements,proj=cam.projectionMatrix.elements
    const bottom=look.y+(view[1]*proj[8]-Math.abs(view[1]))/proj[0]+(view[5]*proj[9]-Math.abs(view[5]))/proj[5]
    const lowest=at.y+Math.min(0,bottom)*cam.far
    const lakeInView=overview||at.y<=WATER+.12||lowest<=WATER+.04&&
      (!this.geo||!reflections||this.waterWindow.visible(this.camera,this.viewClip,WATER,this.geo.decks,this.geo.walls))
    const water=reflections&&lakeInView&&(bottom<0||at.y<=WATER)&&
      (this.waterSeen||this.changed||!this.waterResultView.equals(this.viewClip))
    const wet=reflections&&this.u.wetness.value>.10&&at.y>.18&&at.y<49&&lowest<=.27&&(bottom<0||at.y<=.26)
    this.waterUniforms.reflectOn.value=water?1:0
    this.u.wetReflectOn.value=wet?1:0
    const output=this.final.uniforms
    const taa=this.post&&this.aa===2&&!overview&&!output.artInspect.value
    if(!taa)this.temporal.reset()
    output.aaMode.value=taa?2:this.aa===0?0:1
    const point:T.Vector3=output.sunPoint.value
    point.copy(at).addScaledVector(this.u.sunDir.value,1200).project(cam)
    point.x=point.x*.5+.5;point.y=point.y*.5+.5
    point.z=overview?0:smooth(.4,.93,look.dot(this.u.sunDir.value))*(1-.961*this.u.cloudCover.value)*(1-.79*this.u.mist.value)*(1-this.rooms.enclosure.value)
    output.nearClip.value=cam.near;output.farClip.value=cam.far
    this.air.uniforms.clip.value.set(cam.near,cam.far)
    output.subtle.value=overview?0:1
    // The interpolated pose is identical for every camera of a frame.
    // Keep viewpoint-specific culling separate, but traverse the hierarchy
    // for transforms just once, including before the rear-view mirror.
    const automatic=this.scene.matrixWorldAutoUpdate
    const ocean=this.ocean.visible
    const autoShadows=renderer.shadowMap.autoUpdate
    const freshLight=this.farSun.shadow.needsUpdate
    if(automatic)this.scene.updateMatrixWorld()
    this.scene.matrixWorldAutoUpdate=false
    const previousPose=beginPoseFrame(!door)
    try{
      this.worldPass.poses(!room&&!overview&&!door)
      // A closed annex only needs ceiling shadows. Retain pending exterior
      // updates until a door opens or the camera returns to a city view.
      if(deferSun)this.worldPass.interior()
      this.rooms.cast(renderer,this.scene,cam,this.quality)
      // Render the light list once, before submitting the different eye
      // lists. Even on a moving frame the mirror and main view now use
      // the same current depth map and independent geometry ranges.
      if(deferSun)renderer.shadowMap.autoUpdate=false
      else if(autoShadows&&renderer.shadowMap.enabled){
        const clear=renderer.autoClear
        try{
          this.shadowEye=door||overview||rear?undefined:this.camera
          this.shadowLake=water?WATER:undefined
          this.shadowWet=wet?.044:undefined
          renderer.autoClear=false
          renderer.render(this.shadowStage,cam)
          renderer.shadowMap.autoUpdate=false
        }finally{
          renderer.autoClear=clear
          this.worldPass.restore()
        }
      }
      rear?.(viewDelta)
      // Use the current pose even for a stationary camera. Boats, passers-by
      // and vehicles can move through its reflection on any displayed frame.
      if(wet)this.mirror(this.camera,true)
      if(water)this.mirror(this.camera)
      door?.paint(zoom)
      if(!lakeInView)this.ocean.visible=false
      if(!overview&&!room){
        this.grassReach.value=this.lawn.present(cam,this.quality,zoom)
      }
      if(room)this.worldPass.interior()
      else this.worldPass.primary(cam,freshLight,overview?undefined:detailBands[this.quality],zoom)
      this.coverageSamples.value=this.post?Math.max(1,this.frame.samples):1
      if(taa){
        this.temporalTags.value=1
        this.temporal.begin(this.camera,this.frame,subject,frameDelta??(viewDelta||dt),this.quality===2)
      }
      renderer.setRenderTarget(this.post?this.frame:null)
      renderer.render(this.scene,cam)
    }finally{
      this.temporal.restore(this.camera)
      this.temporalTags.value=0
      endPoseFrame(previousPose)
      this.lawn.root.visible=false
      this.ocean.visible=ocean
      this.worldPass.restore()
      this.scene.matrixWorldAutoUpdate=automatic
      renderer.shadowMap.autoUpdate=autoShadows
      this.coverageSamples.value=1
    }
    if(this.post){
      const detailed=this.quality>0&&!overview&&!output.artInspect.value
      output.fullFx.value=detailed?1:0
      const photoWeight=style===5?1:style===2?.47:0
      this.meter.update(renderer,this.postScene,this.quadCam,this.overlay,frameDelta??viewDelta,
        detailed?art.artMix.value*photoWeight:0)
      const f=Math.tan(this.camera.fov*PI/360)
      output.tangent.value.set(f*this.camera.aspect,f)
      // Interpolated camera motion continues between fixed simulation ticks.
      // Use the interval between presented poses, independent of game speed.
      const seconds=frameDelta??(viewDelta||dt)
      const continuous=this.motionAmount>0&&!overview&&!output.artInspect.value&&!output.freezeMotion.value&&this.priorFov>0&&
        seconds>0&&seconds<.24&&this.priorDir.dot(look)>.42&&this.priorEye.distanceToSquared(at)<81&&
        Math.abs(this.camera.fov-this.priorFov)<12&&!cam.matrixWorldInverse.equals(this.priorView)
      // Half travel matches the old full shutter and streak limit. Above
      // that point both scale linearly, so 100% gives exactly twice the reach.
      const shutter=this.motionAmount*(.027+.021*Math.min(1,this.motionAmount))
      output.motionScale.value=continuous?shutter/Math.max(seconds,1/240):0
      if(continuous){
        // Reproject using the current FOV at both ends. A zoom is a lens
        // adjustment, not a burst of radial movement. Keep the translation
        // column to separate camera panning from actual parallax.
        const clip=output.previousClip.value
        clip.multiplyMatrices(this.priorView,cam.matrixWorld).premultiply(cam.projectionMatrix)
        output.eyeShift.value.fromArray(clip.elements,12)
        clip.multiply(cam.projectionMatrixInverse)
      }
      if(!overview&&!output.artInspect.value&&art.artAO.value>0){
        this.overlay.material=this.ambient
        renderer.setRenderTarget(this.screenAO);renderer.render(this.postScene,this.quadCam)
      }
      if(detailed&&art.artAir.value>0&&this.rooms.enclosure.value<.999){
        this.air.uniforms.nearMap.value=this.nearSun.shadow.map?.texture
        this.air.uniforms.farMap.value=this.farSun.shadow.map?.texture
        this.overlay.material=this.air
        renderer.setRenderTarget(this.sunlight);renderer.render(this.postScene,this.quadCam)
      }
      // The display slider controls optical spread independently of the
      // per-material glow dial. Preserve the preset's original response
      // at 100%. Low quality opts into just the two narrow blur passes.
      const amount=overview||output.artInspect.value?0:this.quality===0?this.lowBloomAmount:this.bloomAmount
      const boost=Math.max(0,amount-1)
      const profile=mix(artStyles[0].defaults.bloom,artStyles[style].defaults.bloom,art.artMix.value)
      output.bloomGain.value=amount*profile+boost*boost*.63
      if(amount>0){
        this.overlay.material=this.radiance
        const blur=this.radiance.uniforms
        blur.bloomBoost.value=boost
        // Use the existing wide kernel for luminous windows and specular
        // points. Defocus is directional in the film treatment only.
        const film=style===2?art.artMix.value:0
        blur.src.value=this.frame.texture;blur.prefilter.value=1
        blur.axis.value.set(1.446/this.bright.width,0)
        renderer.setRenderTarget(this.bright);renderer.render(this.postScene,this.quadCam)
        blur.src.value=this.bright.texture;blur.prefilter.value=0
        blur.axis.value.set(0,1.446/this.bright.height)
        renderer.setRenderTarget(this.bloomBlur);renderer.render(this.postScene,this.quadCam)
        if(detailed){
          blur.src.value=this.bloomBlur.texture
          blur.axis.value.set((1.82+2.32*film)/this.wideGlow.width,0)
          renderer.setRenderTarget(this.glowPass);renderer.render(this.postScene,this.quadCam)
          blur.src.value=this.glowPass.texture
          blur.axis.value.set(0,(1.82-1.03*film)/this.wideGlow.height)
          renderer.setRenderTarget(this.wideGlow);renderer.render(this.postScene,this.quadCam)
        }
      }
      this.overlay.material=this.final
      const present=taa||output.motionScale.value>0
      renderer.setRenderTarget(present?this.temporal.input(this.frame,this.quality===2):null)
      renderer.render(this.postScene,this.quadCam)
      if(present)this.temporal.finish(renderer,this.postScene,this.quadCam,this.overlay,taa)
    }
    this.priorEye.copy(at)
    this.priorDir.copy(look)
    this.priorFov=overview||!this.post||output.freezeMotion.value?0:this.camera.fov
    this.priorView.copy(cam.matrixWorldInverse)
    this.lastCalls=renderer.info.render.calls
    this.lastTriangles=renderer.info.render.triangles
    this.changed=false;this.frameId++
    this.lastTime=clock
  }
}
