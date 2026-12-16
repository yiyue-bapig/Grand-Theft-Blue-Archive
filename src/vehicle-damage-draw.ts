import * as T from 'three'
import type {City} from './city'
import {abs,cos,sat,sin,vec} from './math'
import {effectStyle} from './effects-style'

// All time-varying inputs come from the sampled vehicle state. The renderer
// can draw another camera or a paused photograph without ticking a shader.
export const FX={soot:0,fire:1,billow:2,streak:3,light:4,coal:5,glow:6} as const
const vertex=`
attribute vec4 anchor;
attribute vec4 across;
attribute vec4 rise;
attribute vec4 pigment;
uniform float viewMode,mirrorPass,night;
uniform float artStyle,artMix;
uniform vec3 highTint,ambientTint;
varying vec2 q,phase;
varying vec4 ink;
flat varying int kind;
void main(){
  gl_Position=vec4(2.,2.,2.,1.);
  if(viewMode>.5||mirrorPass>.5)return;
  kind=int(anchor.w+.5);
  q=position.xy;
  phase=vec2(across.w,rise.w);
  vec4 eye=viewMatrix*vec4(anchor.xyz,1.);
  vec3 offset=mat3(viewMatrix)*(across.xyz*q.x+rise.xyz*q.y);
  if(artStyle>=6.&&kind==3)offset+=mat3(viewMatrix)*across.xyz*q.x*artMix*.82;
  float a=pigment.a;
  if(kind==0){
    a*=smoothstep(.16,1.28,-eye.z);
    ink=vec4(pigment.rgb*mix(vec3(1.),mix(ambientTint,highTint,.65),.54),a);
  }else{
    if(kind!=4)a*=smoothstep(.09,.68,-eye.z);
    if(kind==2||kind==6){
      float r=max(length(across.xyz),length(rise.xyz));
      offset*=clamp(.63*max(.001,-eye.z)/(projectionMatrix[1][1]*max(.001,r)),.0,1.);
      a*=.94-.12*night;
    }
    ink=vec4(pigment.rgb,a);
  }
  eye.xyz+=offset;
  gl_Position=projectionMatrix*eye;
}`
const fragment=`
${effectStyle}
uniform sampler2D windNoise;
varying vec2 q,phase;
varying vec4 ink;
flat varying int kind;
float noiseAt(vec2 uv){return texture2D(windNoise,uv/256.).r;}
float within(float d){
  float w=clamp(.58*fwidth(d),.01,.25);
  return 1.-smoothstep(-w,w,d);
}
void main(){
  vec3 color=ink.rgb;
  float age=phase.x,seed=phase.y;
  float a=0.,cover=1.;
  if(kind==0||kind==2){
    // Coarse lobes keep a hand-painted outline. Fine curls roll upwards
    // through it; the underside remains cooler than the lit upper edge.
    vec2 st=q*3.35+vec2(seed*11.41,seed*23.1-age*1.61);
    float fold=noiseAt(st);
    float curls=noiseAt(st*2.07+vec2(fold,age));
    float grain=noiseAt(st*4.61);
    float edge=length(q)+.27*(fold-.5)+.16*(curls-.5)+.068*(grain-.5);
    float crest=smoothstep(-.17,.53,q.y-.23*q.x+.63*(fold-.5));
    float soft=1.-smoothstep(.46,.86,edge);
    float solid=1.-smoothstep(.62,.71,edge);
    if(kind==0){
      float plane=.68+.19*crest+.14*smoothstep(.32,.51,curls)+.15*fold;
      color*=plane;
      color+=vec3(.085,.08,.069)*crest*(1.-solid);
      a=(.74*soft+.26*solid)*(.77+.16*grain+.07*curls);
    }else{
      float heat=1.-smoothstep(.06,.64,edge+.25*age);
      vec3 outer=mix(vec3(.84,.287,.052),color,soft);
      vec3 core=mix(vec3(1.,.993,.865),vec3(1.,.672,.207),smoothstep(.24,.8,age));
      color=mix(outer,core,heat);
      a=(soft*.56+solid*.44)*(.9+.1*fold);
      cover=.61+.25*age;
    }
    a*=1.-smoothstep(.88,1.,length(q));
    if(paintFX()){
      // The old curls are Lagrangian coordinates on each billow. Both
      // the drying contour and its core follow the exact same turbulence.
      bool smoke=kind==0;
      float hot=smoke?0.:1.-smoothstep(.198,.284,edge+.112*age);
      float loaded=within(edge-.638);
      float stroke=within(abs(edge-.651)-.046);
      float mass;
      vec3 tint;
      if(brushFX()){
        float bleed=smoothstep(.27,.59,grain)*within(edge-.788);
        float twig=bristleFX(q.x+.11*fold,q.y,grain);
        mass=.21*bleed+.79*loaded*mix(1.,twig,.73)+.25*stroke*grain;
        tint=mix(blackFX,vec3(.534,.497,.466),.37*fold+.16*crest);
        if(!smoke){
          float burn=within(edge+.19*age-.495);
          tint=mix(tint,sealFX,burn*(1.-.61*age));
          tint=mix(tint,paperFX,hot);
        }
        cover=mix(cover,1.,artMix);
      }else{
        float plane=smoothstep(.46,.58,crest);
        float glow=stroke*plane*(.49+.42*fold);
        mass=.14*soft+.76*loaded+.26*glow;
        tint=mix(mix(lilacFX*.62,apricotFX,.46),pearlFX,.68*plane+.24*glow);
        if(smoke)tint*=.39+.68*dot(ink.rgb,vec3(.3,.54,.16));
        else{
          tint=mix(vec3(.77,.299,.251),apricotFX,within(edge-.516));
          tint=mix(tint,pearlFX,hot)+glow*.14;
        }
        cover=mix(cover,smoke?1.:.78,artMix);
      }
      a=mix(a,mass,artMix);
      color=mix(color,tint,artMix);
    }
  }else if(kind==1){
    float y=.5+.5*q.y;
    vec2 uv=vec2(q.x*1.67,y*4.34-age*4.94)+seed*11.45;
    float curl=noiseAt(uv)-.5;
    float fleck=noiseAt(uv*2.43+curl);
    float bend=.29*sin(6.1*y-4.1*age+seed)+.58*curl;
    float width=.64*(1.-y*y)*(.87+.39*curl);
    float x=abs(q.x-y*bend+.117*(fleck-.5));
    float d=x-width+.18*(fleck-.5)+.23*smoothstep(.67,.99,y);
    float mask=within(d)*smoothstep(0.,.14,y)*(1.-smoothstep(.89,1.,y));
    float heat=1.-smoothstep(.15,.85,x+.61*y+.19*curl);
    color=mix(color,vec3(1.,.72,.17),smoothstep(.12,.49,heat));
    color=mix(color,vec3(1.,.969,.698),smoothstep(.58,.72,heat));
    a=mask*(.69+.31*heat);
    cover=.79;
    if(paintFX()){
      float flame=within(x+.48*y+.12*curl-.413);
      if(brushFX()){
        float split=bristleFX(q.x-bend*y,y*1.77,curl);
        vec3 brush=mix(blackFX,sealFX,within(d+.046));
        color=mix(color,mix(brush,paperFX,flame),artMix);
        a*=mix(1.,split,artMix*.89);
        cover=mix(cover,.967,artMix);
      }else{
        vec3 tip=mix(vec3(.974,.47,.34),apricotFX,within(d+.118));
        color=mix(color,mix(tip,pearlFX,flame),artMix);
        a=mix(a,mask,artMix);
      }
    }
  }else if(kind==3){
    float y=.5+.5*q.y;
    float side=abs(q.x)/(.18+.82*y);
    a=(1.-smoothstep(.05,.97,side))*smoothstep(0.,.63,y)*(1.-smoothstep(.72,1.,y));
    color=mix(color,vec3(1.,.955,.718),within(side-.25)*y);
    cover=.46;
    if(paintFX()){
      float blade=within(abs(q.x)+.624*abs(q.y-.28)-.681);
      a=mix(a,blade,artMix);
      vec3 rim=brushFX()?blackFX:apricotFX;
      color=mix(color,mix(rim,brushFX()?sealFX:pearlFX,within(side-.418)),artMix);
      cover=mix(cover,brushFX()?1.:.79,artMix);
    }
  }else if(kind==4){
    // A diffuse pool over the sampled pavement; no changes to scene lights,
    // vehicle headlamps, exposure or the colour grade.
    float f=dot(q,q);
    float grain=noiseAt(q*9.2+seed);
    a=exp(-2.95*f)*(1.-smoothstep(.52,1.,f))*(.82+.24*grain);
    cover=.13;
    if(paintFX()){
      if(brushFX()){
        a=mix(a,.42*within(f+.39*grain-.55),artMix);
        color=mix(color,sealFX,artMix);
        cover=mix(cover,.89,artMix);
      }else color=mix(color,mix(lilacFX,apricotFX,within(f-.292)),artMix);
    }
  }else if(kind==5){
    float r=length(q);
    a=.71*within(r-.43)+.29*exp(-3.72*r*r);
    color=mix(color,vec3(1.,.93,.51),within(r-.24));
    cover=.48;
    if(paintFX()){
      a=mix(a,within(abs(q.x)+.64*abs(q.y)-.578),artMix);
      color=mix(color,brushFX()?sealFX:pearlFX,artMix);
      cover=mix(cover,.91,artMix);
    }
  }else{
    float r=length(q);
    a=exp(-4.1*r*r)*(1.-smoothstep(.55,.99,r));
    cover=.09;
    if(paintFX()){
      color=mix(color,brushFX()?sealFX:apricotFX,artMix);
      if(brushFX()){a*=1.-.46*artMix;cover=mix(cover,.69,artMix);}
    }
  }
  a=clamp(a*ink.a,0.,1.);
  if(a<.003)discard;
  gl_FragColor=vec4(color*a,cover*a);
}`

const capacity=3072
const attribute=(n=capacity)=>new T.InstancedBufferAttribute(new Float32Array(n*4),4).setUsage(T.DynamicDrawUsage)
function upload(a:T.BufferAttribute,count:number){
  a.clearUpdateRanges()
  a.addUpdateRange(0,count*a.itemSize)
  a.needsUpdate=true
}
export class DamageDraw{
  private anchor=attribute()
  private across=attribute()
  private rise=attribute()
  private ink=attribute()
  private mesh:T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>
  private right=vec()
  private up=vec()
  private vertical=vec()
  private x=vec()
  private y=vec()
  private n=0
  constructor(city:City,group:T.Group){
    const geo=new T.InstancedBufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
    geo.setAttribute('anchor',this.anchor)
    geo.setAttribute('across',this.across)
    geo.setAttribute('rise',this.rise)
    geo.setAttribute('pigment',this.ink)
    geo.setIndex([0,1,2,0,2,3])
    const {viewMode,mirrorPass,night,ambientTint,highTint,windNoise,artStyle,artMix}=city.studio.u
    const material=new T.ShaderMaterial({
      uniforms:{viewMode,mirrorPass,night,ambientTint,highTint,windNoise,artStyle,artMix},vertexShader:vertex,fragmentShader:fragment,
      side:T.DoubleSide,transparent:true,depthWrite:false,depthTest:true,forceSinglePass:true,
      blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor
    })
    const mesh=this.mesh=new T.Mesh(geo,material)
    mesh.name='车体烟尘、火舌与余烬'
    geo.instanceCount=0
    mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=11
    group.add(mesh)
  }
  begin(camera:T.Camera){
    this.n=0
    this.right.set(1,0,0).applyQuaternion(camera.quaternion)
    this.up.set(0,1,0).applyQuaternion(camera.quaternion)
    this.vertical.set(0,1,0).lerp(this.up,.28).normalize()
  }
  private place(kind:number,p:T.Vector3,x:T.Vector3,y:T.Vector3,rgb:number,a:number,age:number,seed:number){
    if(a<.004||this.n>=capacity)return
    const i=this.n++
    this.anchor.setXYZW(i,p.x,p.y,p.z,kind)
    this.across.setXYZW(i,x.x,x.y,x.z,age)
    this.rise.setXYZW(i,y.x,y.y,y.z,seed)
    this.ink.setXYZW(i,(rgb>>16&255)/255,(rgb>>8&255)/255,(rgb&255)/255,sat(a))
  }
  face(kind:number,p:T.Vector3,w:number,h:number,angle:number,rgb:number,a:number,age:number,seed:number){
    if(a<.004||w<.0001||h<.0001)return
    const r=this.right,u=kind===FX.fire?this.vertical:this.up,c=cos(angle),s=sin(angle)
    this.x.copy(r).multiplyScalar(c*w).addScaledVector(u,s*w)
    this.y.copy(u).multiplyScalar(c*h).addScaledVector(r,-s*h)
    this.place(kind,p,this.x,this.y,rgb,a,age,seed)
  }
  streak(start:T.Vector3,end:T.Vector3,width:number,rgb:number,a:number){
    this.y.subVectors(end,start).multiplyScalar(.5)
    const u=this.y.dot(this.right),v=this.y.dot(this.up)
    if(abs(u)+abs(v)<.001)return
    this.x.copy(this.right).multiplyScalar(v).addScaledVector(this.up,-u).setLength(width)
    this.place(FX.streak,this.mid.copy(start).add(this.y),this.x,this.y,rgb,a,0,0)
  }
  private mid=vec()
  spill(center:T.Vector3,x:T.Vector3,z:T.Vector3,rgb:number,alpha:number,seed:number){
    this.place(FX.light,center,x,z,rgb,alpha,0,seed)
  }
  commit(){
    this.mesh.visible=this.n>0
    this.mesh.geometry.instanceCount=this.n
    if(this.n)for(const attr of [this.anchor,this.across,this.rise,this.ink])upload(attr,this.n)
  }
}

const fragmentVertex=`
attribute vec4 patina;
uniform vec3 ambientTint,highTint,sunDir;
uniform float mirrorPass,viewMode;
uniform float artStyle,artMix;
varying vec4 paint;
void main(){
  gl_Position=vec4(2.,2.,2.,1.);
  if(viewMode>.5||mirrorPass>.5)return;
  mat3 basis=mat3(instanceMatrix);
  vec3 sq=vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
  vec3 n=normalize(basis*(normal/max(sq,vec3(.0000001))));
  float lit=smoothstep(-.22,.41,dot(n,sunDir));
  vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
  vec3 ray=normalize(cameraPosition-p);
  float rim=pow(1.-min(1.,abs(dot(ray,n))),2.);
  vec3 pigment=patina.rgb*mix(ambientTint,highTint,lit)*(.89+.14*n.y);
  paint=vec4(pigment+rim*.16*highTint,patina.a);
  if(artStyle>=6.&&artMix>0.){
    float band=smoothstep(.44,.52,lit);
    vec3 tint=artStyle==7.?mix(vec3(.065,.073,.078),vec3(.914,.893,.852),band*step(.23,rim)):
      mix(patina.rgb*vec3(.528,.472,.686),mix(patina.rgb,vec3(1.,.84,.72),.47),band)+.35*step(.45,rim);
    paint.rgb=mix(paint.rgb,tint,artMix);
  }
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
const fragmentPixel=`
varying vec4 paint;
void main(){gl_FragColor=paint;}`

// Bent, chamfered flakes. Every broad face and every bevel carries a
// separate normal so a turning piece catches just one crisp band of light.
const limit=240
function flake(){
  const outline=[[-1,-.43],[-.72,-1],[.27,-.82],[1,-.18],[.61,.83],[-.53,1]]
  const v:number[]=[],tri:number[]=[]
  const n=outline.length
  for(const y of [-1,1])for(const [x,z] of outline){
    const s=y>0?.83:1
    v.push(x*s,y+x*z*.47,z*s)
  }
  for(let j=1;j<n-1;j++)tri.push(0,j,j+1,n,n+j+1,n+j)
  for(let j=0;j<n;j++){
    const k=(j+1)%n
    tri.push(j,n+j,k,n+j,n+k,k)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(v,3))
  g.setIndex(tri)
  const flat=g.toNonIndexed()
  flat.computeVertexNormals()
  return flat
}
export class Flakes{
  private ink=attribute(limit)
  private mesh:T.InstancedMesh
  private pose=new T.Object3D()
  private n=0
  constructor(city:City,group:T.Group){
    const {viewMode,mirrorPass,ambientTint,highTint,sunDir,artStyle,artMix}=city.studio.u
    const mat=new T.ShaderMaterial({
      uniforms:{viewMode,mirrorPass,ambientTint,highTint,sunDir,artStyle,artMix},
      vertexShader:fragmentVertex,fragmentShader:fragmentPixel,
      depthTest:true,depthWrite:false,transparent:true
    })
    const g=flake()
    g.setAttribute('patina',this.ink)
    this.mesh=new T.InstancedMesh(g,mat,limit)
    this.mesh.count=0
    this.mesh.name='车身漆片与折边碎屑'
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.mesh.renderOrder=12;this.mesh.frustumCulled=false;this.mesh.visible=false
    group.add(this.mesh)
  }
  add(p:T.Vector3,rx:number,ry:number,rz:number,w:number,h:number,d:number,rgb:number,a:number){
    if(this.n>=limit||a<.005)return
    const pose=this.pose
    pose.position.copy(p)
    pose.rotation.set(rx,ry,rz,'YXZ')
    pose.scale.set(w,h,d)
    pose.updateMatrix()
    this.mesh.setMatrixAt(this.n,pose.matrix)
    this.ink.setXYZW(this.n++,(rgb>>16&255)/255,(rgb>>8&255)/255,(rgb&255)/255,sat(a))
  }
  commit(){
    this.mesh.visible=this.n>0;this.mesh.count=this.n
    if(this.n){
      upload(this.mesh.instanceMatrix,this.n)
      upload(this.ink,this.n)
    }
    this.n=0
  }
}
