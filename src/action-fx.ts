import * as T from 'three'
import type {City} from './city'
import type {Car} from './motors-chassis'
import {clamp,cos,damp,max,min,random,sat,sin,smooth,TAU,vec} from './math'
import {effectStyle} from './effects-style'

// Two tapered volumes anchored in the two real tailpipes. The extra coordinate
// is the side of the car. Both are drawn together, even on banked roads.
const plumeVert=`
attribute float side;
uniform vec3 socket;
uniform vec4 burn; // left, right, intensity, time
uniform float viewMode,artStyle,artMix;
varying vec4 jet;
void main(){
  float distanceOut=side<0.?burn.x:burn.y;
  float t=burn.w, u=position.z;
  float wave=sin(t*43.-13.*u+side*1.7);
  float throat=.031+.047*smoothstep(0.,.30,u);
  float radius=throat*(1.-.994*pow(u,1.15))*(1.+.083*wave);
  radius*=.59+.41*burn.z;
  if(artStyle>=6.){
    float curl=sin(position.x*6.+position.y*8.+u*2.+side);
    float shape=artStyle==7.?1.37+u*(.39*curl+.126*wave):1.23+.21*curl*u;
    radius*=mix(1.,shape,artMix);
  }
  vec3 p=vec3(side*socket.x,socket.y,socket.z);
  p.xy+=position.xy*radius;
  p.z-=u*distanceOut;
  p.x+=u*u*(.024*side+.022*sin(t*29.-u*8.+side));
  p.y+=u*u*(.04+.023*wave);
  jet=vec4(position.xy,u,side);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  if(viewMode>.5||distanceOut<.032)gl_Position=vec4(2.,2.,2.,1.);
}`
const plumeFrag=`
${effectStyle}
uniform vec4 burn;
varying vec4 jet;
void main(){
  float p=jet.z;
  float licks=sin(p*17.-burn.w*33.+jet.w*1.4+jet.x*1.8+jet.y);
  float shimmer=sin(p*36.-burn.w*55.+jet.y*5.);
  float edge=p+p*p*(.111*licks+.053*shimmer);
  vec3 col=mix(vec3(.88,1.,1.),vec3(.085,.89,1.),smoothstep(.08,.39,edge));
  col=mix(col,vec3(.11,.39,1.),smoothstep(.46,.93,edge));
  float glow=.87+.08*licks+.05*shimmer;
  float rings=pow(.5+.5*cos(p*27.-burn.w*5.7+jet.w*.47),5.);
  float cells=rings*(1.-smoothstep(.21,.86,p))*smoothstep(.04,.16,p);
  col=mix(col,vec3(.93,1.,1.),cells*.61*burn.z);
  glow+=.12*cells;
  float a=glow*(1.-smoothstep(.50,.998,edge));
  if(paintFX()){
    float crest=p+.099*licks+.045*shimmer;
    float flank=jet.y*.52-jet.x*jet.w*.39;
    vec3 color;
    float density;
    if(brushFX()){
      // Ink runs along the actual exhaust volume and separates at the tips.
      float strand=bristleFX(flank,p*2.,.5+.36*licks);
      float dry=smoothstep(.23,.84,crest);
      float core=1.-smoothstep(.22,.37,crest+.117*flank);
      color=mix(mix(blackFX,sealFX,core),paperFX,.93*(1.-smoothstep(.028,.134,crest)));
      density=mix(1.,strand,dry)*(1.-smoothstep(.69,.985,crest));
    }else{
      float cap=smoothstep(.18,.209,crest+.067*flank);
      float streak=1.-smoothstep(.019,.087,abs(flank-.23+.058*licks));
      color=mix(pearlFX,apricotFX,cap);
      color=mix(color,lilacFX,smoothstep(.47,.525,crest+.125*flank));
      color+=vec3(.223,.223,.302)*(streak+.49*cells);
      density=(1.-smoothstep(.63,.97,crest))*(.86+.14*streak);
    }
    col=mix(col,color,artMix);
    a=mix(a,density,artMix);
  }
  gl_FragColor=vec4(col,a*burn.z);
}`
function makeJets(city:City){
  const pos:number[]=[],sides:number[]=[],indices:number[]=[]
  const steps=15,bands=14
  for(const side of [-1,1]){
    for(let j=0;j<=steps;j++){
      const base=sides.length
      for(let i=0;i<bands;i++){
        const a=TAU*i/bands
        pos.push(cos(a),sin(a),j/steps);sides.push(side)
        if(j){
          const k=base+i,l=base+(i+1)%bands
          indices.push(k-bands,k,l,l,l-bands,k-bands)
        }
      }
    }
    // Bright rim seen from a directly trailing or low camera.
    for(let i=1;i<bands-1;i++){
      const k=sides.length-bands*(steps+1)
      indices.push(k,k+i+1,k+i)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('side',new T.Float32BufferAttribute(sides,1))
  g.setIndex(indices)
  const socket=vec(),burn=new T.Vector4()
  const {artMix,artStyle,viewMode}=city.studio.u
  const material=new T.ShaderMaterial({
    vertexShader:plumeVert,fragmentShader:plumeFrag,
    uniforms:{socket:{value:socket},burn:{value:burn},viewMode,artMix,artStyle},
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true
  })
  const mesh=new T.Mesh(g,material)
  mesh.name='双尾喉 · 靛蓝焰芯'
  mesh.visible=false;mesh.renderOrder=13;mesh.frustumCulled=false
  return {mesh,socket,burn}
}

// All transient marks are drawn with depth testing. A streak has two world
// ends. Perspective, including foreshortening in a bend, comes from that eye.
const marksVert=`
attribute vec4 point;
attribute vec3 shape;
attribute vec4 ink;
attribute vec3 ray;
uniform float viewMode,mirrorPass,artStyle,artMix;
varying vec2 q;
varying vec4 tint;
flat varying int kind;
varying float pull;
void main(){
  kind=int(point.w+.5);
  q=position.xy;
  float c=cos(shape.z),s=sin(shape.z);
  vec2 local=mat2(c,s,-s,c)*(q*shape.xy);
  vec4 p=viewMatrix*vec4(point.xyz,1.);
  pull=0.;
  if(kind==3||kind==7){
    vec3 d=mat3(viewMatrix)*ray;
    vec2 n=normalize(vec2(-d.y,d.x)+vec2(.000001,0.));
    p.xyz+=d*q.y;
    float scale=artStyle>=6.?1.+artMix*(artStyle==7.?.83:.39):1.;
    p.xy+=n*q.x*shape.x*scale;
    pull=shape.y+q.y*shape.z;
  }else if(kind==6){
    vec3 tangent=normalize(cross(vec3(0.,1.,0.),ray)+vec3(.00001,0.,0.));
    p+=viewMatrix*vec4(tangent*local.x+cross(ray,tangent)*local.y,0.);
  }else if(kind==4){
    p+=viewMatrix*vec4(local.x,dot(q,ray.xy),local.y,0.);
  }else p.xy+=local;
  tint=vec4(ink.rgb,ink.a*smoothstep(.11,.39,-p.z));
  gl_Position=projectionMatrix*p;
  if(viewMode>.5||(mirrorPass>.5&&kind==4)||tint.a<.002||(kind==7&&(artStyle<6.||artMix<=0.)))
    gl_Position=vec4(2.,2.,2.,1.);
}`
const marksFrag=`
${effectStyle}
varying vec2 q;
varying vec4 tint;
varying float pull;
flat varying int kind;
float within(float p,float r){
  float aa=clamp(fwidth(p)*.54,.003,.27);
  return 1.-smoothstep(r-aa,r+aa,p);
}
void main(){
  float r=length(q),a=0.,cover=.51;
  vec3 color=tint.rgb;
  if(kind==0){
    // Soft light around a hot centre.
    a=exp(-5.1*r*r)*(1.-smoothstep(.64,1.,r));
    cover=.18;
  }else if(kind==1){
    // Wedge with a sharp white leading bevel and a tapering tail.
    float y=q.y*.5+.5;
    float blade=abs(q.x)+max(0.,.70-y)*1.27+max(0.,y-.70)*3.02;
    a=within(blade,.92);
    color=mix(color,vec3(1.,1.,.94),a*within(blade,.50));
    cover=.92;
  }else if(kind==2){
    // Two broken elliptical arcs delineate a block.
    float crescent=smoothstep(.26,.72,abs(q.x+.12*q.y));
    a=within(abs(r-.84),.036+.042*crescent)*crescent;
    cover=.74;
  }else if(kind==3||kind==7){
    float width=abs(q.x);
    a=exp(-3.9*width*width)*(1.-smoothstep(.89,1.,abs(q.y)));
    color=mix(color,vec3(.73,.98,1.),.54*within(width,.28));
    cover=.59;
  }else if(kind==4){
    a=exp(-3.74*r*r)*(1.-smoothstep(.68,1.,r));cover=.06;
  }else if(kind==6){
    float ring=abs(r-.734);
    a=(1.-smoothstep(.088,.256,ring))*(.82+.18*cos(54.*r));
    color=mix(color,vec3(1.,.712,.23),.45*(1.-smoothstep(0.,.14,ring)));
    cover=.27;
  }else{
    vec2 v=sqrt(abs(q));
    a=within(v.x+v.y,.93);cover=.86;
  }
  vec4 layer=vec4(color*a,cover*a);
  if(paintFX()){
    bool brush=brushFX();
    float intensity=artMix;
    float shape=a,blend=brush?1.:.61;
    vec3 hue=brush?sealFX:apricotFX;
    if(kind==3||kind==7){
      float taper=kind==7?1.-q.y*q.y:1.;
      float bend=sin(pull*17.6+.55);
      float d=abs(q.x+.087*bend);
      float bevel=within(d,.279*taper);
      if(brush){
        float strands=bristleFX(q.x,pull,.46+.32*bend);
        shape=within(d,.86*taper)*strands;
        hue=mix(blackFX,sealFX,bevel*(kind==7?.18:.92));
        blend=.964;
      }else{
        shape=within(d,.726*taper)*(.53+.42*bevel)+.1*within(d,.95*taper);
        hue=mix(lilacFX,pearlFX,.22+.78*bevel);
        blend=.78;
      }
      if(kind==7){
        shape*=1.-smoothstep(.69,.997,abs(q.y));
        layer=vec4(0.);
      }
    }else if(kind==0||kind==4){
      shape=within(r,.51)*.38+.53*a;
      if(brush){
        hue=kind==4?blackFX:sealFX;
        shape*=bristleFX(q.x,q.y,.51)*.74;
      }else{
        hue=mix(lilacFX,mix(apricotFX,pearlFX,.41),within(r,.39));
        blend=.26;
      }
    }else if(kind==2||kind==6){
      float pulse=.5+.5*sin(q.x*7.+q.y*5.);
      hue=brush?mix(blackFX,sealFX,pulse):mix(lilacFX,apricotFX,pulse);
      shape=brush?a*bristleFX((r-.8)*4.,q.y,pulse):a;
    }else{
      float tip=within(abs(q.x)+abs(q.y)*.69,.44);
      hue=brush?mix(blackFX,sealFX,tip):mix(apricotFX,pearlFX,tip);
      if(brush)shape=within(length(q*vec2(1.+q.y*.54,.77)),.64)*bristleFX(q.x,q.y,.43);
    }
    layer=mix(layer,vec4(hue,blend)*shape,intensity);
  }
  if((paintFX()?max(max(layer.r,layer.g),max(layer.b,layer.a)):a)*tint.a<.002)discard;
  // Colored cores remain legible over sunlit stone while glows add light
  // over dark ground. All shapes use the same premultiplied blend state.
  gl_FragColor=layer*tint.a;
}`
const capacity=224
const channel=(components:number)=>new T.InstancedBufferAttribute(new Float32Array(capacity*components),components).setUsage(T.DynamicDrawUsage)
class Marks {
  private point=channel(4)
  private ink=channel(4)
  private shape=channel(3)
  private ray=channel(3)
  private mesh:T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>
  private count=0
  constructor(city:City){
    const g=new T.InstancedBufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
    g.setIndex([0,1,2,0,2,3])
    g.setAttribute('point',this.point);g.setAttribute('shape',this.shape)
    g.setAttribute('ink',this.ink);g.setAttribute('ray',this.ray)
    const {viewMode,mirrorPass,artMix,artStyle}=city.studio.u
    const mat=new T.ShaderMaterial({uniforms:{viewMode,mirrorPass,artMix,artStyle},vertexShader:marksVert,fragmentShader:marksFrag,
      side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
      blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor})
    this.mesh=new T.Mesh(g,mat)
    this.mesh.visible=false;this.mesh.frustumCulled=false
    this.mesh.name='气流余光与接触火花';this.mesh.renderOrder=14
    city.dynamic.add(this.mesh)
  }
  draw(kind:number,p:T.Vector3,w:number,h:number,angle:number,rgb:number,a:number,x=0,y=0,z=0){
    if(a<.003||w<=0||this.count>=capacity)return
    const i=this.count++
    this.point.setXYZW(i,p.x,p.y,p.z,kind)
    this.shape.setXYZ(i,w,h,angle)
    this.ink.setXYZW(i,((rgb>>16)&255)/255,((rgb>>8)&255)/255,(rgb&255)/255,sat(a))
    this.ray.setXYZ(i,x,y,z)
  }
  finish(){
    const n=this.count
    this.mesh.visible=n>0;this.mesh.geometry.instanceCount=n
    if(n)for(const a of [this.point,this.shape,this.ink,this.ray]){
      a.clearUpdateRanges();a.addUpdateRange(0,n*a.itemSize);a.needsUpdate=true
    }
    this.count=0
  }
}

const spark=()=>({origin:vec(),age:1,life:0,kind:0,tone:0,radius:0,seed:0})
const knot=()=>({p:vec(),age:1,power:0})
const nozzle=()=>({at:vec(),before:vec(),path:Array.from({length:12},knot),step:0,first:true})
type Nozzle=ReturnType<typeof nozzle>
const stampTime=1/60,trailLife=.177

export class ActionFX{
  private marks:Marks
  private jets
  private current:Car|null=null
  private left=nozzle()
  private right=nozzle()
  private body?:T.Object3D
  private wheels:T.Object3D[]=[]
  private single=false
  private force=0
  private clock=0
  private flashes=Array.from({length:5},spark)
  private cursor=0
  private rng=random(218349)
  private temp=vec()
  private mid=vec()
  private across=vec()
  private up=vec()
  private back=vec()
  private leftEdge=vec()
  constructor(private city:City){
    this.jets=makeJets(city)
    this.marks=new Marks(city)
  }
  cue(name:string,p?:T.Vector3,v=1){
    if(!p)return
    const mode=name==='punchHit'?1:name==='punchHeavy'?2:name==='guardImpact'?3:name==='playerHit'?4:0
    if(!mode)return
    const f=this.flashes[this.cursor++%this.flashes.length]
    f.origin.copy(p);f.kind=mode;f.age=0
    f.life=mode===2?.262:mode===3?.215:.188
    f.tone=mode===1?0xffdd85:mode===2?0xffa536:mode===3?0x68ecff:0xff9958
    f.radius=(mode===2?.46:mode===3?.317:.283)*(.85+.15*sat(v))
    f.seed=this.rng()*TAU
  }
  private impacts(dt:number,eye:boolean){
    const camera=this.city.studio.camera
    this.across.set(1,0,0).applyQuaternion(camera.quaternion)
    this.up.set(0,1,0).applyQuaternion(camera.quaternion)
    for(const f of this.flashes){
      if(f.age>=f.life)continue
      const u=f.age/f.life
      f.age+=dt
      const dist=camera.position.distanceTo(f.origin)
      if(dist>34||dist<.18)continue
      const guard=f.kind===3,heavy=f.kind===2
      // Keep the flash just ahead of the fabric at the contact point.
      const p=this.mid.copy(f.origin).lerp(camera.position,min(.24,(eye?.112:.205)/dist))
      const strength=smooth(.17,.68,dist)*(1.-smooth(17,34,dist))
      const a=strength*(1.-smooth(.34,1,u)),b=strength*(1.-smooth(.02,.61,u))
      const r=f.radius*(eye?clamp(dist*.53,.39,1):1)
      const spread=1-(1-u)**2.7
      const w=r*(.68+.54*spread)
      this.marks.draw(0,p,w,w,0,f.tone,.58*b)
      this.marks.draw(5,p,w*.72,w,f.seed,0xfffdea,b)
      if(guard||heavy){
        const edge=r*(.35+.67*spread)
        this.marks.draw(2,p,edge,edge*(guard?1.05:.75),f.seed+.29*u,f.tone,a*(guard?.95:.59))
        if(guard)this.marks.draw(2,p,edge*.807,edge*.87,f.seed+.14-.2*u,0xeaffff,a*.54)
      }
      const n=heavy?13:guard?7:9
      for(let j=0;j<n;j++){
        const theta=f.seed+TAU*(j+.18*sin(j*9.37+f.seed))/n
        const k=.65+.28*sin(j*4.137+f.seed)
        const radius=r*k*(.29+1.14*spread)
        const tip=r*(1.-u*.91)*(.17+.41*k)
        this.temp.copy(p).addScaledVector(this.across,cos(theta)*radius)
          .addScaledVector(this.up,sin(theta)*radius-r*.22*u*u)
        this.marks.draw(1,this.temp,tip*(j%3?.102:.19),tip,theta-Math.PI/2,j%4?f.tone:0xfffeed,a*.97)
        if(j%3===1){
          this.temp.addScaledVector(this.up,r*.27*k)
          this.marks.draw(5,this.temp,r*.069,r*.12,theta+u*.37,0xffffff,a)
        }
      }
    }
  }
  private resetPath(head:Nozzle){
    head.first=true;head.step=0
    for(const k of head.path)k.age=1
  }
  private path(head:Nozzle,dt:number,on:number){
    if(head.first||head.at.distanceToSquared(head.before)>20){
      this.resetPath(head)
      head.before.copy(head.at);head.first=false
    }
    if(dt>0){
      // Evenly spaced in time, independent of render cadence. A release
      // leaves its last short wake in world space without welding to the car.
      for(const k of head.path)k.age+=dt
      head.step+=dt
      while(head.step>=stampTime){
        head.step-=stampTime
        const node=head.path.pop()!
        node.age=head.step;node.power=on
        node.p.copy(head.before).lerp(head.at,1.-head.step/dt)
        head.path.unshift(node)
      }
      head.before.copy(head.at)
    }
    let end=head.at
    for(let j=0;j<head.path.length;j++){
      const node=head.path[j]
      if(node.age>trailLife)break
      const past=node.p,age=node.age/trailLife
      const gap=end.distanceToSquared(past)
      if(node.power>.03&&gap>.00009&&gap<2){
        const f=node.power*(1.-age)*(1.-age)
        this.temp.copy(end).lerp(past,.5)
        const dx=(past.x-end.x)*.541,dy=(past.y-end.y)*.541,dz=(past.z-end.z)*.541
        const span=(j===0?head.step:stampTime)*.541/trailLife
        this.marks.draw(3,this.temp,(.034+.028*age)*node.power,age-span,span,0x30d6ff,.59*f,dx,dy,dz)
      }
      end=past
    }
  }
  private port(n:Nozzle,side:number,car:Car,dt:number){
    const {socket}=this.jets,frame=this.body!.matrixWorld
    const origin=n.at.set(socket.x*side,socket.y,socket.z-.014).applyMatrix4(frame)
    const current=this.force
    this.path(n,dt,current*smooth(1.4,9.4,car.speed))
    const heat=car.wear.jetHeat*(1-current)
    if(heat>.015){
      // 松开氮气后，喷口逐渐冷却。湿路上热气的散逸更明显。
      this.marks.draw(0,origin,.087,.082,0,0xff793b,heat*.69)
      const phase=(this.clock*2.74+side*.22+1)%1
      this.temp.copy(origin).addScaledVector(this.back,.047+phase*.31)
      this.temp.y+=phase*phase*.27
      this.marks.draw(0,this.temp,.082+phase*.11,.108+phase*.2,0,0xd4e3f2,
        heat*(1-phase)*(.119+.31*this.city.studio.u.wetness.value))
    }
    if(current<.009)return 0
    const {space}=this.city
    const flow=smooth(1,28,car.speed)
    let length=(.92+.78*flow+.57*car.jetKick)*(.20+.80*current)*(1.+.077*sin(this.clock*37+side*2)+.046*sin(this.clock*59))
    // Stop a stationary or tightly parked plume at the next curb or bumper.
    for(let d=.06;d<length+.06;d+=.14){
      this.temp.copy(origin).addScaledVector(this.back,d)
      if(space.obstacle(this.temp.x,this.temp.y-.043,this.temp.z,.054,.095,car.body)){
        length=max(0,d-.064);break
      }
    }
    if(length<.032)return 0
    // Glare and an elliptical spill sampled on the actual deck rather than
    // on a fixed horizontal plane. The two slopes are expressed per half axis.
    const glow=current*smooth(.03,.22,length)
    this.marks.draw(0,origin,.186,.168,0,0x8feeff,.77*glow)
    this.temp.copy(origin).addScaledVector(this.back,length*.35)
    this.marks.draw(0,this.temp,.271,.19,0,0x15beff,.49*glow)
    if(car.jetKick>.02){
      const pulse=car.jetKick*glow
      this.marks.draw(3,this.temp,.061,0,0,0xeaffff,pulse*.86,
        this.back.x*length*.34,this.back.y*length*.34,this.back.z*length*.34)
    }
    if(car.grounded){
      const d=this.mid.copy(origin).addScaledVector(this.back,.39*length)
      const g=space.ground(d.x,d.z,d.y+.046,car.body,false)
      const surface=g.body
      if(surface&&d.y-g.height<.53&&d.y-g.height>.025){
        const w=.31+.1*flow,h=.28+length*.69
        const dx=surface.height(d.x+this.leftEdge.x*w,d.z+this.leftEdge.z*w)-g.height
        const dz=surface.height(d.x+this.back.x*h,d.z+this.back.z*h)-g.height
        const wet=this.city.studio.u.wetness.value
        d.y=g.height+.038
        this.marks.draw(4,d,w,h,Math.atan2(this.leftEdge.z,this.leftEdge.x),0x20caff,(.37+.14*wet)*glow,dx,-dz)
      }
    }
    for(let j=0;j<6;j++){
      const phase=(this.clock*(3.5+.31*j)+j*.629+.31*side+1)%1
      const drift=sin(TAU*phase*.5)*current
      const spread=.046+.17*phase
      const a=j*4.32+side*1.7
      this.temp.copy(origin).addScaledVector(this.back,length*(.23+.79*phase))
        .addScaledVector(this.leftEdge,cos(a)*spread)
      this.temp.y+=spread*(.43+.59*sin(a))+.045*phase*phase
      const sz=(.023+.092*phase)*current
      this.marks.draw(3,this.temp,.013*drift,0,0,j%2===1?0xc0f9ff:0x51d5ff,drift*.92,
        this.back.x*sz,this.back.y*sz-.004,this.back.z*sz)
    }
    return length
  }
  private discs(car:Car){
    const heat=smooth(.17,.84,car.wear.brakeHeat)
    if(heat<=.003||car.wear.wrecked||car.tumbling)return
    // 随转向节的外轴确定盘面朝向，热色从轮辐间透出来。
    const {radius,tread}=car.tyres
    for(const wheel of this.wheels){
      wheel.updateWorldMatrix(true,false)
      const m=wheel.matrixWorld
      this.temp.set(tread*.385,0,0).applyMatrix4(m)
      const axis=this.across.set(1,0,0).transformDirection(m)
      const r=radius*.56*wheel.scale.y
      const front=wheel.name==='前轮'
      const power=heat*(front?.87:.64)
      this.marks.draw(6,this.temp,r,r,0,0xff4318,power,axis.x,axis.y,axis.z)
      if(heat>.42)this.marks.draw(0,this.temp,r*1.53,r*1.41,0,0xff6833,power*.196)
    }
  }
  // Swept side streamers live in the car's depth-tested body frame. A
  // wall, door or passing vehicle occludes them without a fullscreen pass.
  private ribbons(car:Car){
    const {u}=this.city.studio
    if(!(u.artStyle?.value>=6&&u.artMix?.value>0)||car.tumbling||car.wear.disabled||!this.body)return
    const speed=smooth(12,31,car.speed)
    if(speed<=.01)return
    this.body.updateWorldMatrix(true,false)
    const m=this.body.matrixWorld
    this.back.set(0,0,-1).transformDirection(m)
    const force=this.force
    for(let i=0;i<6;i++){
      const side=i%2?1:-1
      const t=(this.clock*(2.43+.183*i)+i*.373)%1
      const weight=sin(t*Math.PI)*speed*(.45+.46*force)
      const spread=.066+.072*(i>>1)+.13*t
      this.temp.set(side*(car.rig.width*.5+spread),.245+.185*(i>>1)+.144*t,
        car.rig.length*(.4-.91*t)).applyMatrix4(m)
      const len=(.27+.65*speed+.34*force)*(.58+.31*sin(t*Math.PI))
      this.marks.draw(7,this.temp,.012+.012*force,t,.166,0xffedcf,weight,
        this.back.x*len,this.back.y*len+.038,this.back.z*len)
    }
  }
  update(dt:number,t:number,car:Car|null,boost:number,firstPerson:boolean){
    const step=clamp(dt,0,.1)
    const jet=this.jets
    if(this.current!==car){
      this.current=car
      this.force=0;this.clock=t
      this.wheels.length=0
      this.resetPath(this.left);this.resetPath(this.right)
      jet.mesh.removeFromParent()
      if(car){
        this.body=car.rig.root.getObjectByName('车身与内饰')?.parent??car.rig.root
        car.rig.root.traverse(o=>{if(o.name==='前轮'||o.name==='后轮')this.wheels.push(o)})
        this.body.add(jet.mesh)
        const model=car.rig.root.userData.model
        const exhaust=car.rig.root.userData.exhaust
        this.single=!!exhaust?.single
        if(exhaust)jet.socket.set(exhaust.x,exhaust.y,exhaust.z)
        else if(model&&model!=='taxi')jet.socket.set(car.rig.width*.5-.28,model==='sports'?.205:.273,-car.rig.length*.5)
        else if(car.kind==='mini')jet.socket.set(.427,.176,-1.623)
        else jet.socket.set(.533,.165,-2.164)
      }else this.body=undefined
    }
    const target=car&&!car.tumbling&&!car.wear.disabled?sat(boost):0
    this.force=damp(this.force,target,target>this.force?36:19,step)
    if(this.force<.002&&target===0)this.force=0
    this.clock+=step
    jet.mesh.visible=false
    this.impacts(step,firstPerson)
    if(car)this.discs(car)
    if(car&&!firstPerson)this.ribbons(car)
    if(car&&this.body&&!car.wear.disabled&&(this.force>0||car.wear.jetHeat>.015||
      this.left.path[0].power>.003||this.right.path[0].power>.003)){
      this.body.updateWorldMatrix(true,false)
      this.back.set(0,0,-1).transformDirection(this.body.matrixWorld)
      this.leftEdge.set(1,0,0).transformDirection(this.body.matrixWorld)
      const a=this.single?0:this.port(this.left,-1,car,step),b=this.port(this.right,1,car,step)
      jet.burn.set(a,b,this.force,this.clock)
      jet.mesh.visible=max(a,b)>.032
    }else if(!this.left.first||!this.right.first){
      this.resetPath(this.left);this.resetPath(this.right)
    }
    this.marks.finish()
  }
}
