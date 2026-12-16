import * as T from 'three'
import type {City} from './city'
import type {Kisaki} from './kisaki'
import {half,sat,smooth} from './math'
import {palmOffset} from './student-rig'
import {makeRelic,relicColors} from './relic-model'
import {exchangeContact,exchangePose,exchangeRotation,exchangeTiming,phase} from './relic-motion'
import {gearLoadTime} from './gear-profile'
import surfaces from './shaders/substrate.glsl?raw'

export {relicColors}

// Surface colour is stored on the mesh. All views share the same untextured material.

const vertex=`
#include <common>
#include <shadowmap_pars_vertex>
attribute vec4 paint;
varying vec3 worldPoint;
varying vec3 faceNormal;
varying vec3 pigment;
varying vec3 localPoint;
varying vec3 objectN;
flat varying int finish;
flat varying float bevelled;
void main(){
  int code=int(paint.a*255.+.5);
  finish=code%8;
  bevelled=code>=8?1.:0.;
  pigment=paint.rgb;
  localPoint=position;
  objectN=normal;
  vec4 worldPosition=modelMatrix*vec4(position,1.);
  worldPoint=worldPosition.xyz;
  vec3 transformedNormal=normalize(normalMatrix*normal);
  faceNormal=inverseTransformDirection(transformedNormal,viewMatrix);
  gl_Position=projectionMatrix*viewMatrix*worldPosition;
  #include <shadowmap_vertex>
}`

// Paint and relief use object coordinates, including in the reflected
// view. A local contact term keeps the fingers seated on the surface.
const fragment=surfaces+`
uniform vec4 transition;
uniform vec4 support;
uniform bool part;
varying vec3 worldPoint;
varying vec3 faceNormal;
varying vec3 pigment;
varying vec3 localPoint;
varying vec3 objectN;
flat varying int finish;
flat varying float bevelled;
void main(){
  if(viewMode>.5)discard;
  if(mirrorPass>.5&&worldPoint.y<(mirrorPass>1.5?.17:-3.05))discard;
  float coverage=mirrorPass<.5?min(transition.z,1.-transition.w):transition.z;
  if(coverage<=.0||(coverage<.997&&hash21(floor(gl_FragCoord.xy))>coverage))discard;
  vec3 cameraRay=cameraPosition-worldPoint;
  vec3 eye=normalize(cameraRay);
  vec3 n=normalize(faceNormal);
  if(dot(n,eye)<0.)n=-n;
  float edge=1.-clamp(dot(eye,n),.0,1.);
  float rim=edge*edge;
  vec3 refl=reflect(-eye,n);
  float light=occlusion()*sunlightAt(worldPoint);
  float lambert=dot(n,sunDir);
  float sun=light*smoothstep(-.04,.115,lambert);
  vec4 field=probe(worldPoint,n*.61);
  vec3 shade=mix(ambientTint,vec3(.724,.772,.854),.37);
  vec3 key=mix(highTint,vec3(1.04,1.025,.992),.21);
  vec3 illum=mix(shade,key,sun*(.48+.52*max(.0,lambert)));
  illum*=(.86+.14*field.r+.108*n.y)*field.g;
  illum+=vec3(.946,.56,.292)*min(1.,field.a)*(.08+.38*night+.2*dusk);
  vec3 p=localPoint;
  float palm=1.-smoothstep(.48,1.18,length(p*vec3(21.,15.,17.)));
  float other=support.w*(1.-smoothstep(.018,.072,distance(worldPoint,support.xyz)));
  float contact=1.-max(part?0.:palm,other)*.492;
  float distanceToEye=length(cameraRay);
  float detail=1.-smoothstep(.89,3.72,distanceToEye);
  float prep=transition.y;
  float coat=finish==2?.11:finish==1?.38:finish==6?.22:finish==7?.51:.91;
  coat=mix(coat,1.,.29*wetness);
  vec3 c=pigment;
  vec3 axis=abs(objectN);
  vec2 brush=axis.x>max(axis.y,axis.z)?p.zy:axis.z>axis.y?p.xy:p.zx;
  float grain=wind(brush*vec2(355.,3450.)+13.16);
  float tooth=wind(brush*5370.);
  float fine=detail*(1.-smoothstep(.00046,.002,length(fwidth(p))));
  if(finish==2){
    vec2 u=vec2(brush.x+brush.y,brush.x-brush.y)*193.;
    float groove=min(abs(fract(u.x)-.5),abs(fract(u.y)-.5));
    c*=1.-.27*(1.-smoothstep(.02,.135,groove))*fine;
    c*=1.+fine*(tooth-.5)*.286;
  }else if(finish==7){
    float bend=wind(brush*vec2(31.,83.))*.23;
    float ray=sin(brush.y*753.+41.*bend+sin(brush.x*63.));
    float streak=wind(brush*vec2(48.,1138.)+bend*21.);
    c*=.93+.136*streak+detail*(.064*ray+.097*(grain-.5));
    c*=mix(vec3(1.),vec3(1.061,.982,.97),streak);
  }else{
    c*=1.+fine*(.111*(grain-.5)+.068*(tooth-.5));
  }
  vec3 rgb=c*illum;
  float flash=pow(max(.0,dot(refl,sunDir)),mix(31.,105.,coat));
  float strip=smoothstep(.17,.26,refl.y)-smoothstep(.26,.37,refl.y);
  float thin=smoothstep(.61,.648,refl.y)-smoothstep(.65,.735,refl.y);
  float pick=.43+.57*field.r;
  vec3 sky=mix(horizon,zenith,smoothstep(-.04,.9,refl.y));
  if(coat>.73&&envMix>.001&&distanceToEye<9.){
    float glassFace=finish==4?1.:0.;
    vec3 local=siteRadiance(worldPoint,refl,mix(4.45,1.64,glassFace));
    float close=1.-smoothstep(3.,9.,distanceToEye);
    sky=mix(sky,local,envMix*close*mix(.42,.79,glassFace));
  }
  vec3 reflected=sky*(.042+.061*strip+.12*thin+.148*rim);
  reflected+=highTint*(.427*flash*sun+.043*rim);
  reflected+=vec3(.099,.092,.076)*(1.-smoothstep(-.55,-.31,refl.y))*rim;
  if(finish==4){
    float band=smoothstep(.016,.115,refl.y)-smoothstep(.115,.276,refl.y);
    float fade=smoothstep(-.59,.86,refl.y);
    rgb*=.38+.53*fade;
    rgb+=sky*vec3(.214,.298,.371)*(.71+.38*rim);
    rgb+=vec3(.071,.147,.16)*band*pick*(1.-.72*night);
    reflected*=1.36;
  }
  // A fine, intermittent line on the rolled facets catches grazing light
  // without washing out the large dark panels or brightening the labels.
  float edgeWear=.4+.6*smoothstep(.19,.72,grain+.21*(tooth-.5));
  float line=(.048+.138*thin+.08*strip+.073*rim)*bevelled;
  reflected+=mix(highTint,sky,.343)*line*edgeWear;
  if(finish==5&&!part){
    // A short reflected highlight crosses only the small painted badges.
    float pass=1.-smoothstep(.0,.089,abs(p.z-(.86*prep-.129)));
    rgb+=highTint*(.087*pass*sin(3.14159*prep));
  }
  rgb+=reflected*(coat*pick);
  rgb+=vec3(.99,.73,.43)*(.064*transition.x*rim*coat);
  rgb*=contact;
  gl_FragColor=vec4(aerial(rgb,worldPoint,distanceToEye),mirrorPass<.5?76./255.:1.);
}`

type Model=ReturnType<typeof makeRelic>
type Piece=T.Mesh<T.BufferGeometry,T.ShaderMaterial>
const v=new T.Vector3(),point=new T.Vector3(),orientation=new T.Quaternion(),relative=new T.Quaternion()
const turn=new T.Euler()
class Held {
  readonly mount=new T.Group()
  private readonly body:Piece
  private readonly previous:Piece
  private readonly replacement:Piece
  private readonly dropped:Piece
  private readonly transition=new T.Vector4()
  private readonly support=new T.Vector4()
  private readonly tip=new T.Vector3()
  private readonly grip=new T.Vector3()
  private readonly start=new T.Vector3()
  private readonly centre=new T.Vector3()
  private readonly velocity=new T.Vector3()
  private readonly initial=new T.Quaternion()
  private readonly floor=new T.Vector3()
  private flying=false
  private landed=false
  private style=0
  private prior=0
  readonly palm=new T.Vector3()
  wrist?:T.Bone
  frame=0
  constructor(material:T.ShaderMaterial,model:Model,private readonly student:boolean,private readonly space:City['space']){
    const mesh=(name:string,geometry:T.BufferGeometry,contact=false)=>{
      const obj=new T.Mesh(geometry,material)
      obj.name=name
      obj.castShadow=obj.receiveShadow=true
      obj.visible=false
      if(contact){
        const marker=new T.Object3D()
        marker.name='exchange-contact'
        obj.add(marker)
      }
      obj.onBeforeRender=()=>{
        const wrist=this.wrist
        if(wrist&&obj!==this.dropped)this.support.set(this.palm.x,this.palm.y,this.palm.z,1).applyMatrix4(wrist.matrixWorld)
        else this.support.set(0,0,0,0)
        material.uniforms.transition.value=this.transition
        material.uniforms.support.value=this.support
        material.uniforms.part.value=obj!==this.body
        material.uniformsNeedUpdate=true
      }
      this.mount.add(obj)
      return obj
    }
    this.body=mesh('held-prop',model.body)
    this.body.visible=true
    this.previous=mesh('exchange-old',model.exchange,true)
    this.replacement=mesh('exchange-new',model.exchange,true)
    this.dropped=mesh('exchange-drop',model.exchange)
    this.mount.visible=false
  }
  private change(style:number,model:Model){
    this.style=style
    this.mount.name='装备 · '+model.name
    this.body.geometry=model.body
    this.tip.copy(model.tip)
    this.previous.geometry=this.replacement.geometry=this.dropped.geometry=model.exchange
    exchangeContact(style,this.grip,this.student).sub(model.origin)
    this.previous.children[0].position.copy(this.grip)
    this.replacement.children[0].position.copy(this.grip)
    model.exchange.boundingBox!.getCenter(this.centre)
    this.prior=0
    this.flying=false
  }
  // The same marker is used by both character rigs. In the middle of a
  // gesture the actual solved hand, including any reach limit, wins.
  private pose(obj:Piece,model:Model,q:number,anchor?:T.Object3D){
    const {touch,land}=exchangeTiming[this.style]
    if(q<=touch||q>=land){
      obj.position.copy(model.origin)
      obj.quaternion.identity()
      return
    }
    exchangeRotation(this.style,q,obj.rotation,this.student)
    exchangePose(this.style,q,point,this.student)
    if(anchor){
      if(this.student)v.copy(this.palm)
      else v.setScalar(0)
      this.mount.worldToLocal(anchor.localToWorld(v))
      const blend=phase(touch,touch+.029,q)*(1-phase(land-.029,land,q))
      point.lerp(v,blend)
    }
    obj.position.copy(point).sub(v.copy(this.grip).applyQuaternion(obj.quaternion))
  }
  // Freeze the departing artwork in the scene frame. Walking, turning
  // and crouching must not drag a discarded mesh along with the hand.
  private drop(model:Model,q:number,root:T.Object3D){
    const {release,finish}=exchangeTiming[this.style]
    const t=(q-release)*gearLoadTime[this.style]
    if(t<0||q>=finish||t>.57){
      this.dropped.visible=this.flying=false
      return
    }
    if(this.flying&&this.landed)return
    this.mount.getWorldQuaternion(orientation)
    if(!this.flying){
      this.flying=true
      this.landed=false
      if(this.prior<=0||this.prior<release-.076)this.pose(this.previous,model,release)
      const old=this.previous
      this.start.copy(this.centre).applyQuaternion(old.quaternion).add(old.position)
      this.mount.localToWorld(this.start)
      this.initial.multiplyQuaternions(orientation,old.quaternion)
      this.velocity.set(this.student?-1.26:1.26,0,.29).applyQuaternion(orientation)
      this.velocity.y=-1.42
      root.getWorldPosition(this.floor)
      const terrain=this.space?.ground?.(this.start.x,this.start.z,this.floor.y+.16,undefined,false)
      if(terrain?.body)this.floor.y=terrain.height
    }
    point.copy(this.start).addScaledVector(this.velocity,t)
    point.y-=4.905*t*t
    const obj=this.dropped
    relative.setFromEuler(turn.set(t*6.81,t*3.41,(this.student?1:-1)*t*8.17))
      .premultiply(this.initial)
    const r=model.exchange.boundingSphere!.radius
    if(point.y<this.floor.y+r){
      const p=model.exchange.attributes.position
      let lowest=0
      for(let i=0;i<p.count;i++){
        v.fromBufferAttribute(p,i).sub(this.centre).applyQuaternion(relative)
        lowest=Math.min(lowest,v.y)
      }
      if(point.y+lowest<=this.floor.y){
        this.landed=true
        obj.visible=false
        return
      }
    }
    obj.visible=true
    obj.quaternion.multiplyQuaternions(orientation.invert(),relative)
    obj.position.copy(this.mount.worldToLocal(point)).sub(v.copy(this.centre).applyQuaternion(obj.quaternion))
  }
  set(style:number,model:Model,weight:number,pulse:number,reload:number,root:T.Object3D,
      anchor?:T.Object3D,swap=0,hidden=0,loaded=true){
    if(style!==this.style)this.change(style,model)
    const shown=smooth(.087,.475,weight)*(1-smooth(.722,.966,swap))
    if(shown<=.012){this.hide();return}
    this.mount.visible=true
    const q=sat(reload),{release,present}=exchangeTiming[style]
    this.transition.set(sat(pulse),q,shown,sat(hidden))
    if(q<this.prior)this.flying=false
    this.previous.visible=style===5?q===0&&loaded:q<release
    this.replacement.visible=q>=present
    if(this.previous.visible)this.pose(this.previous,model,q,anchor)
    if(this.replacement.visible)this.pose(this.replacement,model,q,anchor)
    if(style===5)this.dropped.visible=this.flying=false
    else this.drop(model,q,root)
    this.prior=q
  }
  hide(){
    this.mount.visible=this.dropped.visible=this.previous.visible=this.replacement.visible=false
    this.flying=false
    this.prior=0
  }
  point(out:T.Vector3){
    if(!this.mount.visible||!this.mount.parent)return false
    this.body.localToWorld(out.copy(this.tip))
    return true
  }
}
const active=(style:number,weight:number)=>weight>.087&&Number.isInteger(style)&&style>0&&style<relicColors.length

type Studio=City['studio']
function finishMaterial(studio:Studio){
  const material=studio.lit(vertex,fragment,{uniforms:{
    transition:{value:new T.Vector4()},support:{value:new T.Vector4()},part:{value:false}
  }})
  material.name='学院装备 · 彩绘与磨砂饰面'
  return material
}

// Start the actual shared program alongside the city, before the game exists.
// Drop the handoff as soon as the owning scene takes these same resources.
const loading=new WeakMap<Studio,{material:T.ShaderMaterial;designs:Model[]}>()
export function prepareRelics(studio:Studio){
  const material=finishMaterial(studio),designs:Model[]=[]
  loading.set(studio,{material,designs})
  let next=1
  function buildNext(){
    if(next>=relicColors.length)return
    const model=designs[next]=makeRelic(null,next)
    if(next===1)studio.prepareEffect('held',new T.Mesh(model.body,material))
    next++
  }
  buildNext()
  return buildNext
}

export class Relics {
  private readonly designs:Model[]
  private readonly material:T.ShaderMaterial
  private readonly crowd=new Map<T.SkinnedMesh,Held>()
  private readonly free:Held[]=[]
  private own?:Held
  private frame=0
  constructor(private city:City,private actor:Kisaki){
    const ready=loading.get(city.studio)
    this.material=ready?.material??finishMaterial(city.studio)
    this.designs=ready?.designs??[]
    if(ready){
      loading.delete(city.studio)
      for(let i=1;i<relicColors.length;i++)this.design(i)
      this.playerRig(this.designs[1])
    }
  }
  // compile() only links programs. A zero-index draw also prepares the real
  // vertex buffers, indices and attribute bindings. Use the launch frame's
  // lights and render target without drawing any pixels or casting shadows.
  prime(draw:()=>void){
    const batch=new T.Group(),restore:(()=>void)[]=[]
    for(let i=1;i<this.designs.length;i++){
      const model=this.designs[i]
      if(!model)continue
      for(const geometry of [model.body,model.exchange]){
        const mesh=new T.Mesh(geometry,this.material),count=geometry.drawRange.count
        mesh.frustumCulled=false
        mesh.receiveShadow=true
        mesh.onBeforeRender=()=>{geometry.drawRange.count=0}
        const reset=()=>{geometry.drawRange.count=count}
        mesh.onAfterRender=reset
        restore.push(reset)
        batch.add(mesh)
      }
    }
    this.city.studio.scene.add(batch)
    try{draw()}finally{
      batch.removeFromParent()
      for(const reset of restore)reset()
    }
  }
  private playerRig(model:Model){
    if(!this.own){
      this.own=new Held(this.material,model,false,this.city.space)
      this.own.wrist=this.actor.bones?.[25]
      this.own.palm.set(.036,-.056,.003)
      this.actor.gearAnchor.add(this.own.mount)
    }
    return this.own
  }
  private design(style:number){
    return this.designs[style]??=makeRelic(this.city,style)
  }
  player(style:number,weight:number,swap:number,pulse:number,aim:number,_first:boolean,reload=0,loaded=true){
    if(!active(style,weight)||!this.actor.root.visible||!this.actor.mesh.visible){
      this.own?.hide()
      return
    }
    const model=this.design(style),held=this.playerRig(model)
    // The full-screen view replaces the object in either camera mode.
    // Keep the real hand anchor, reflections and shadow intact.
    const hidden=style===4&&aim>.8?1:1-(this.actor.heldOpacity??1)
    held.set(style,model,weight,pulse,reload,this.actor.root,this.actor.exchangeAnchor,swap,hidden,loaded)
  }
  playerTip(out:T.Vector3){
    return !!this.actor.root.visible&&this.actor.mesh.visible&&!!this.own?.point(out)
  }
  begin(){this.frame++}
  npc(owner:T.SkinnedMesh,hand:T.Bone,style:number,weight:number,pulse:number,reload=0,loaded=true){
    let held=this.crowd.get(owner)
    if(!owner.visible||!active(style,weight)){
      held?.hide()
      return
    }
    const model=this.design(style)
    if(!held){
      held=this.free.pop()??new Held(this.material,model,true,this.city.space)
      this.crowd.set(owner,held)
    }
    if(held.mount.parent!==hand){
      hand.add(held.mount)
      const role=owner.userData.rigRole??0,side=hand===owner.skeleton.bones[12]?-1:1
      palmOffset(role,side,held.mount.position)
      held.wrist=owner.skeleton.bones[side===1?12:18]
      palmOffset(role,-side,held.palm)
      held.mount.rotation.x=half
    }
    held.frame=this.frame
    held.set(style,model,weight,pulse,reload,owner,held.wrist,0,0,loaded)
  }
  npcTip(owner:T.SkinnedMesh,out:T.Vector3){
    return owner.visible&&!!this.crowd.get(owner)?.point(out)
  }
  end(){
    for(const [owner,held] of this.crowd){
      if(held.frame===this.frame&&owner.visible&&held.mount.visible)continue
      held.hide()
      held.mount.removeFromParent()
      held.wrist=undefined
      this.crowd.delete(owner)
      this.free.push(held)
    }
  }
}
