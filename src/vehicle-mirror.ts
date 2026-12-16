import * as T from 'three'
import {compact} from './build-mode'
import type {Studio} from './render'
import type {CarRig} from './contracts'
import type {CarKind} from './city'
import type {VehicleWear} from './vehicle-wear'
import {mirrorMotion} from './vehicle-wear-paint'

type MirrorCar={kind:CarKind;rig:CarRig;wear?:VehicleWear}
const PI=Math.PI

// The three optical surfaces are a single mesh in the sprung body's local
// frame. The small car's mirrors follow the convex glass, including its rim.
function glass(mini:boolean){
  const position:number[]=[],uv:number[]=[],side:number[]=[],index:number[]=[]
  function pane(sign:number,cx:number,cy:number,cz:number,yaw:number,w:number,h:number,r:number,bulge=0){
    const c=Math.cos(yaw),s=Math.sin(yaw),start=side.length
    const put=(x:number,y:number,z:number)=>{
      position.push(cx+c*x+s*z,cy+y,cz+c*z-s*x)
      uv.push(.5+x/w,.5+y/h)
      side.push(sign)
    }
    put(0,0,bulge)
    const arcs=bulge?8:5,points=arcs*4,rings=bulge?6:1
    for(let ring=1;ring<=rings;ring++){
      const angle=PI*.5*ring/rings
      for(let j=0;j<points;j++){
        if(bulge){
          const a=PI*2*j/points,t=Math.sin(angle)
          put(.5*w*t*Math.cos(a),.5*h*t*Math.sin(a),bulge*Math.cos(angle))
        }else{
          const q=Math.floor(j/arcs),a=(q+j%arcs/(arcs-1))*PI*.5
          put((q===0||q===3?1:-1)*(.5*w-r)+r*Math.cos(a),
            (q<2?1:-1)*(.5*h-r)+r*Math.sin(a),0)
        }
        const base=start+1+(ring-1)*points,u=base+j,v=base+(j+1)%points
        if(ring===1)index.push(start,u,v)
        else index.push(u-points,u,v,v,v-points,u-points)
      }
    }
  }
  pane(0,0,mini?1.315:1.358,mini?.2546:.2236,PI,.170,.043,.0147)
  for(const sign of [1,-1]){
    const yaw=PI-sign*.28,s=Math.sin(yaw),c=Math.cos(yaw)
    const z=mini?.0201:.0294
    pane(sign,sign*(mini?.815:.925)+s*z,.936,(mini?.418:.626)+c*z,yaw,
      mini?.1616:.180,mini?.1044:.082,.0296,mini?.0193:0)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('paneSide',new T.Float32BufferAttribute(side,1))
  g.setIndex(index)
  return g
}

const vertex=`
attribute float paneSide;
varying vec2 vUv;
flat varying float glassSide;
uniform float smallCar;
uniform vec4 cab;
uniform vec4 vibration;
${mirrorMotion}
void main(){
  glassSide=paneSide;
  vUv=uv;
  vec3 p=position;
  if(abs(paneSide)>.1){
    p+=vec3(paneSide*cab.x,cab.y,cab.z);
    p+=mirrorShift(p,paneSide,mix(.9,.79,smallCar)+cab.x,
      mix(.757,.549,smallCar)+cab.z,vibration.xy);
  }else p.yz+=vec2(cab.y,cab.w);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`
const fragment=`
uniform sampler2D rear;
uniform vec2 mounts;
uniform float smallCar,mirrorPass,viewMode;
uniform vec4 vibration;
varying vec2 vUv;
flat varying float glassSide;
void main(){
  if(mirrorPass>.5||viewMode>.5)discard;
  vec2 p=vUv-.5;
  vec2 crop=vec2(.664,.514);
  vec2 origin=vec2(.5,.536);
  if(abs(glassSide)>.1){
    if((glassSide>0.?mounts.x:mounts.y)<.5)discard;
    // Rear camera looks down local -Z. Positive car X is the driver's
    // left, the right half of that camera's image before reflection.
    crop=vec2(.454,mix(.622,.878,smallCar));
    origin=vec2(.5+.215*glassSide,.485);
    origin.x+=.59*(glassSide>0.?vibration.x:vibration.y);
    p*=.955+.094*dot(p,p);
  }
  vec3 c=texture2D(rear,origin+vec2(-p.x,p.y)*crop).rgb;
  float rim=smoothstep(.386,.5,max(abs(p.x),abs(p.y)));
  c=c*vec3(.916,.98,1.016)+vec3(.008,.018,.026);
  c+=vec3(.031,.044,.046)*smoothstep(.08,.49,p.y);
  gl_FragColor=vec4(c*(1.-.105*rim),1.);
}`

export class VehicleMirror{
  private target=new T.WebGLRenderTarget(1,1,{depthBuffer:true,stencilBuffer:false})
  private camera=new T.PerspectiveCamera(46,3,.12,510)
  private mini=glass(true)
  private sedan=glass(false)
  private surface?:T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  private current:MirrorCar|null=null
  private elapsed=0
  constructor(){
    this.target.texture.name='车尾后摄'
    this.target.texture.generateMipmaps=false
  }
  update(s:Studio,car:MirrorCar|null,dt:number):void{
    if(!car||!car.rig.root.visible||car.rig.root.userData.doorless){
      if(this.surface?.parent)this.surface.removeFromParent()
      if(this.surface)this.surface.visible=false
      this.current=null
      return
    }
    const root=car.rig.root
    const changed=this.current!==car
    if(changed){
      this.surface?.removeFromParent()
      const body=root.getObjectByName('车身与内饰')?.parent
      if(!body)return
      if(!this.surface){
        const mat=new T.ShaderMaterial({
          vertexShader:vertex,fragmentShader:fragment,
          uniforms:{rear:{value:this.target.texture},smallCar:{value:0},mirrorPass:s.u.mirrorPass,viewMode:s.u.viewMode,
            vibration:{value:new T.Vector4(0,0,0,0)},mounts:{value:new T.Vector2(1,1)},cab:{value:new T.Vector4()}},
          polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
        })
        this.surface=new T.Mesh(this.mini,mat)
        this.surface.name='实时后视镜'
      }
      const mini=car.kind==='mini'
      const d=root.userData
      this.surface.material.uniforms.cab.value.set(d.cabWidth??0,d.cabY??0,d.cabZ??0,d.mirrorZ??0)
      this.surface.material.uniforms.smallCar.value=mini?1:0
      this.surface.material.uniforms.vibration.value=car.wear?.trim??new T.Vector4(0,0,0,0)
      this.surface.material.uniforms.mounts.value=car.wear?.mirrors??new T.Vector2(1,1)
      this.surface.geometry=mini?this.mini:this.sedan
      this.surface.visible=true
      body.add(this.surface)
      this.surface.updateWorldMatrix(true,false)
      this.current=car
    }
    const body=this.surface?.parent
    if(!body)return
    const h=s.quality===0?96:s.quality===1?144:compact?224:288
    const interval=1/(s.quality===0?12:s.quality===1?18:22)
    this.elapsed+=Math.max(0,dt)
    if(!changed&&h===this.target.height&&this.elapsed<interval)return
    this.elapsed=changed?0:this.elapsed%interval
    if(this.target.height!==h)this.target.setSize(h*3,h)
    const cam=this.camera
    body.updateWorldMatrix(true,false)
    cam.position.set(0,1.27,-car.rig.length*.5+.26).applyMatrix4(body.matrixWorld)
    cam.quaternion.setFromRotationMatrix(body.matrixWorld)
    cam.rotateX(-.093)
    cam.updateMatrixWorld()
    const renderer=s.renderer,previous=renderer.getRenderTarget()
    const shadows=renderer.shadowMap.autoUpdate,visible=root.visible
    const oldWater=s.waterUniforms.reflectOn.value,oldWet=s.u.wetReflectOn.value
    const oldView=s.u.viewMode.value
    try{
      // Hide the entire source car, including the render-target sampler, so
      // the back camera cannot feed its own image into the attached texture.
      root.visible=false
      renderer.shadowMap.autoUpdate=false
      s.waterUniforms.reflectOn.value=0
      s.u.wetReflectOn.value=0
      s.u.viewMode.value=0
      s.worldPass.rear(cam,s.quality)
      renderer.setRenderTarget(this.target)
      renderer.render(s.scene,cam)
    }finally{
      renderer.setRenderTarget(previous)
      s.worldPass.restore()
      root.visible=visible
      renderer.shadowMap.autoUpdate=shadows
      s.waterUniforms.reflectOn.value=oldWater
      s.u.wetReflectOn.value=oldWet
      s.u.viewMode.value=oldView
    }
  }
}
