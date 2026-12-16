import * as T from 'three'
import type {City} from './city'
import {sat} from './math'

// Screen-facing marks, thin strokes in space, and stamps on a real surface
// all share a depth-tested draw. Only the brief hot centres add light.
export const Mark={
  speed:0,flash:1,smoke:2,chip:3,spark:4,water:5,crack:6,drop:7,leaf:8,sliver:9,burst:10,plume:11,glow:12,char:13
} as const
const vertex=`
attribute vec4 center;
attribute vec4 axis;
attribute vec4 shape;
attribute vec4 ink;
uniform float viewMode,mirrorPass,invHeight;
uniform vec3 highTint,ambientTint;
varying vec2 q;
varying vec4 shade;
varying vec2 param;
flat varying int kind;
void main(){
  gl_Position=vec4(2.,2.,2.,1.);
  if(viewMode>.5||mirrorPass>.5)return;
  kind=int(center.w+.5);
  q=position.xy;
  param=vec2(axis.w,shape.w);
  vec3 eye=(viewMatrix*vec4(center.xyz,1.)).xyz;
  float pixel=2.*invHeight*max(.07,-eye.z)/projectionMatrix[1][1];
  float alpha=ink.a;
  if(kind==0||kind==4){
    vec3 head=(viewMatrix*vec4(axis.xyz,1.)).xyz;
    // Clip the segment as a unit before expanding its outline. Cutting
    // only the corner behind the camera would create a screen-wide wedge.
    if(eye.z>=-.072&&head.z>=-.072)return;
    if(eye.z>-.072)eye=mix(eye,head,(-.072-eye.z)/(head.z-eye.z));
    if(head.z>-.072)head=mix(head,eye,(-.072-head.z)/(eye.z-head.z));
    vec3 delta=head-eye;
    vec3 side=cross(delta,head+eye);
    if(dot(side,side)<.0000000001)return;
    eye=mix(eye,head,.5+.5*q.x);
    pixel=2.*invHeight*max(.072,-eye.z)/projectionMatrix[1][1];
    float width=min(max(shape.x,(kind==0?1.22:1.05)*pixel),.014*pixel/invHeight);
    eye+=normalize(side)*q.y*width;
  }else if(kind==5||kind==6||kind==13){
    eye+=mat3(viewMatrix)*(axis.xyz*q.x+shape.xyz*q.y);
  }else{
    float c=cos(axis.z),s=sin(axis.z);
    float major=max(axis.x,axis.y);
    float floorPx=kind==1?3.15:kind==2?1.74:1.08;
    float extent=max(major,floorPx*pixel);
    // In a narrow or first-person view, keep a nearby flash out of the
    // centre of the screen. A distant NPC still has a readable silhouette.
    if(shape.y>0.)extent=min(extent,pixel*shape.y/invHeight);
    vec2 local=q*axis.xy*(extent/max(.0001,major));
    eye.xy+=mat2(c,s,-s,c)*local;
  }
  alpha*=smoothstep(.06,.33,-eye.z);
  bool hot=kind==0||kind==1||kind==4||kind==10||kind==11||kind==12;
  vec3 light=hot?vec3(1.):mix(vec3(1.),mix(ambientTint,highTint,.63),kind==2?.63:.78);
  shade=vec4(ink.rgb*light,alpha);
  gl_Position=projectionMatrix*vec4(eye,1.);
}`
const fragment=`
uniform sampler2D windNoise;
varying vec2 q;
varying vec2 param;
varying vec4 shade;
flat varying int kind;
float inside(float d){
  float aa=clamp(fwidth(d)*.56,.009,.29);
  return 1.-smoothstep(-aa,aa,d);
}
float grain(vec2 uv){return texture2D(windNoise,uv/256.).r;}
float crack(vec2 p,float bend,float lengthOut){
  float x=p.x;
  float j=abs(x-.24)-.24;
  float h=bend*(j-.67*max(x-.41,0.)-.76*max(x-.62,0.));
  float d=abs(p.y-h)-(.057-.047*x);
  return inside(d)*smoothstep(-.07,.13,x)*(1.-smoothstep(lengthOut-.17,lengthOut,x));
}
void main(){
  vec3 color=shade.rgb;
  float opacity=0.,cover=1.;
  float seed=param.x,age=param.y;
  if(kind==0||kind==4){
    // A broken, tapered white stroke. The warmer edge falls away quickly.
    float reach=q.x*.5+.5;
    float w=abs(q.y)/(.23+.77*reach);
    opacity=(1.-smoothstep(.12,.99,w))*smoothstep(.0,.42,reach)*(1.-smoothstep(.79,1.,reach));
    float core=inside(w-.27);
    color=mix(color,vec3(1.,.984,.91),.81*core);
    cover=kind==4?.48:.75;
  }else if(kind==1){
    vec2 p=q;
    float x=clamp(.5+.5*p.x,.0,1.);
    float root=smoothstep(.04,.28,x);
    float flicker=sin(12.*x+seed+age*3.8);
    p.y+=.044*flicker*(1.-x);
    float core=abs(p.y)-root*(1.-x)*(.38+.19*flicker);
    float upper=abs(p.y+.19-.89*x)-root*(.69-x)*.36;
    float lower=abs(p.y-.21+.87*x)-root*(.81-x)*.27;
    float cut=min(core,min(upper,lower));
    float trim=(1.-smoothstep(.82,1.,length(p)))*root;
    float glow=exp(-3.97*dot(p,p));
    float fill=inside(cut)*trim;
    float outline=max(0.,inside(cut-.056)*trim-fill);
    color=mix(color,vec3(1.,.99,.94),.89*inside(cut+.068));
    color=mix(color,vec3(.41,.31,.22),.78*outline);
    opacity=min(1.,fill+.47*glow+.29*outline);
    cover=min(1.,.44+.31*fill+.59*outline);
  }else if(kind==10){
    // A creamy, irregular pocket of light in the larger smoke cloud.
    vec2 loc=q*3.43+vec2(seed*13.,seed*6.2-age*.86);
    float curl=grain(loc)*.63+grain(loc*2.43+age)*.37;
    float r=length(q)+.36*(curl-.5);
    color=mix(color,vec3(1.,.988,.942),1.-smoothstep(.09,.63,r));
    opacity=(1.-smoothstep(.13,.82,r))*(.82+.18*curl);
    cover=.65+.15*curl;
  }else if(kind==11){
    // Advect the lobes continuously. Each hot pocket darkens in place
    // instead of dissolving from an orange disc to unrelated smoke.
    vec2 uv=q*3.45+vec2(seed*15.7,seed*23.1-age*4.3);
    vec2 warp=texture2D(windNoise,(uv*.61+vec2(.75*age,0.))/256.).rg-.5;
    uv+=warp*1.96;
    float a=grain(uv);
    float b=grain(uv*2.39+vec2(age*1.2,-age*1.7));
    float c=grain(uv*5.8+age*2.7);
    float curl=(a-.5)*.54+(b-.5)*.29+(c-.5)*.17;
    float r=length(q)+.53*curl;
    float volume=(1.-smoothstep(.52,.94,r))*(1.-smoothstep(.86,1.,length(q)));
    float heat=clamp(1.38-age*3.26-r*.67+curl*1.21,0.,1.);
    float crest=clamp(.42+q.y*.46-q.x*.16+curl*.53,0.,1.);
    vec3 ash=mix(vec3(.093,.083,.082),vec3(.51,.493,.477),crest*(.67+.33*crest));
    ash*=mix(vec3(.68),shade.rgb,.78);
    vec3 ember=mix(vec3(.37,.048,.009),vec3(1.,.275,.023),smoothstep(.0,.47,heat));
    ember=mix(ember,vec3(1.33,.9,.28),smoothstep(.39,.86,heat));
    ember=mix(ember,vec3(1.44,1.32,.89),smoothstep(.78,1.,heat));
    color=mix(ash,ember,smoothstep(.0,.29,heat));
    opacity=volume*(.87+.13*a)*(1.-.38*smoothstep(.41,.99,age));
    cover=1.-.17*heat;
  }else if(kind==12){
    float r=dot(q,q);
    opacity=exp(-4.8*r)*(1.-smoothstep(.48,1.,r));
    cover=.085;
  }else if(kind==13){
    float r=length(q);
    float n=grain(q*5.+seed*13.)*.7+.3*grain(q*19.+seed);
    opacity=(1.-smoothstep(.19,.92,r+.38*(n-.5)))*(.6+.4*n)*(1.-smoothstep(.84,1.,r));
  }else if(kind==2){
    vec2 p=q;
    vec2 loc=p*3.6+vec2(seed*27.,seed*13.-age*.89);
    float a=grain(loc);
    float b=grain(loc*2.27+vec2(.41*age,age));
    float fine=grain(loc*5.31);
    float r=length(p)+.24*(a-.5)+.137*(b-.5)+.067*(fine-.5);
    float rim=1.-smoothstep(.48,.84,r);
    float crest=smoothstep(-.26,.67,p.y-.26*p.x+.22*(a-.5));
    color*=.69+.31*crest+.13*a+.075*b;
    color+=vec3(.075,.071,.062)*crest*(1.-rim);
    opacity=rim*(.7+.17*a+.13*b)+.12*(1.-smoothstep(.33,.95,r));
  }else if(kind==3||kind==9){
    // A few deliberately uneven planes on each fleck keep it legible
    // against both light paving and the night sky.
    vec2 p=q;
    float tilt=.33+.24*sin(seed*3.);
    float cut=max(abs(p.x+tilt*p.y)-(.59-.22*p.y),max(p.y+.27*p.x-.72,-p.y+.16*p.x-.78));
    float facet=inside(p.x+.19*p.y+.05);
    float glint=inside(abs(.33*p.x+p.y-.4)-.099);
    color*=.72+.37*facet;
    color+=glint*(kind==9?.41:.112);
    opacity=inside(cut)*(kind==9?.67+.26*facet:1.);
  }else if(kind==5){
    // Water alone has circular ripples. Break the rim into small wavelets.
    float r=length(q)+.027*sin(q.x*14.+q.y*8.+seed);
    float w=clamp(.57*fwidth(r),.012,.14);
    float h=1.-smoothstep(.013,.038+w,abs(r-.795));
    float wave=.57+.35*sin(7.*q.x+seed)+.13*sin(9.*q.y-2.*seed);
    opacity=h*max(.075,wave);
  }else if(kind==6){
    vec2 p=q;
    float grainy=grain(p*14.+seed);
    float jag=grainy-.5;
    float split=crack(p,.41,.91);
    split=max(split,crack(vec2(-p.x,p.y-.36*p.x),-.33,.64));
    split=max(split,crack(vec2(.35*p.x-p.y,.96*p.x+.31*p.y),.44,.59));
    split=max(split,.62*crack(vec2(-.19*p.x+p.y,-p.x-.13*p.y),-.59,.42));
    float pit=length(p*vec2(.83,1.21))+.17*jag;
    float chipped=inside(pit-.215);
    color=mix(color,vec3(.63,.6,.52),.37*inside(abs(pit-.23)-.036));
    opacity=max(.88*split,max(chipped,.33*(1.-smoothstep(.14,.47,pit))))*(.69+.29*grainy);
  }else if(kind==7){
    float r=length(q*vec2(.94+.31*q.y,1.));
    opacity=inside(r-.8);
    color+=vec3(.14)*inside(length(q-vec2(-.18,.24))-.24);
  }else{
    vec2 p=q+vec2(.23*(q.y*q.y-.55),0.);
    opacity=inside(abs(p.x)+p.y*p.y-.89);
    color*=.8+.31*step(0.,p.x);
  }
  float a=clamp(opacity*shade.a,0.,1.);
  if(a<.003)discard;
  gl_FragColor=vec4(color*a,cover*a);
}`

const cap=3456
const channel=()=>new T.InstancedBufferAttribute(new Float32Array(4*cap),4).setUsage(T.DynamicDrawUsage)
export class PulseDraw {
  private center=channel()
  private axis=channel()
  private shape=channel()
  private ink=channel()
  private pixel={value:.001}
  readonly mesh:T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>
  count=0
  constructor(private city:City){
    const g=new T.InstancedBufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
    g.setIndex([0,1,2,0,2,3])
    g.setAttribute('center',this.center)
    g.setAttribute('axis',this.axis)
    g.setAttribute('shape',this.shape)
    g.setAttribute('ink',this.ink)
    const {viewMode,mirrorPass,windNoise,highTint,ambientTint}=city.studio.u
    const m=new T.ShaderMaterial({
      uniforms:{viewMode,mirrorPass,windNoise,highTint,ambientTint,invHeight:this.pixel},
      vertexShader:vertex,fragmentShader:fragment,transparent:true,depthTest:true,depthWrite:false,
      side:T.DoubleSide,forceSinglePass:true,blending:T.CustomBlending,
      blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor
    })
    this.mesh=new T.Mesh(g,m)
    this.mesh.name='瞬闪、烟尘与接触碎屑'
    this.mesh.visible=false;this.mesh.frustumCulled=false;this.mesh.renderOrder=13
    city.dynamic.add(this.mesh)
  }
  private write(mark:number,p:T.Vector3,rgb:number,opacity:number){
    if(opacity<.005||this.count===cap)return -1
    const i=this.count++
    this.center.setXYZW(i,p.x,p.y,p.z,mark)
    this.ink.setXYZW(i,(rgb>>16&255)/255,(rgb>>8&255)/255,(rgb&255)/255,sat(opacity))
    return i
  }
  stroke(kind:number,a:T.Vector3,b:T.Vector3,width:number,rgb:number,opacity:number){
    if(a.distanceToSquared(b)<.000004)return
    const i=this.write(kind,a,rgb,opacity)
    if(i<0)return
    this.axis.setXYZW(i,b.x,b.y,b.z,0)
    this.shape.setXYZW(i,width,0,0,0)
  }
  face(kind:number,p:T.Vector3,w:number,h:number,angle:number,rgb:number,opacity:number,seed=0,age=0,screenLimit=0){
    if(w<=.0005||h<=.0005)return
    const i=this.write(kind,p,rgb,opacity)
    if(i<0)return
    this.axis.setXYZW(i,w,h,angle,seed)
    this.shape.setXYZW(i,0,screenLimit,0,age)
  }
  stamp(kind:number,p:T.Vector3,across:T.Vector3,along:T.Vector3,radius:number,rgb:number,opacity:number,seed:number){
    const i=this.write(kind,p,rgb,opacity)
    if(i<0)return
    this.axis.setXYZW(i,across.x*radius,across.y*radius,across.z*radius,seed)
    this.shape.setXYZW(i,along.x*radius,along.y*radius,along.z*radius,0)
  }
  commit(){
    this.mesh.visible=this.count>0
    this.mesh.geometry.instanceCount=this.count
    if(!this.count)return
    this.pixel.value=1/Math.max(1,this.city.studio.renderer.domElement.height)
    for(const a of [this.center,this.axis,this.shape,this.ink]){
      a.clearUpdateRanges();a.addUpdateRange(0,this.count*4);a.needsUpdate=true
    }
  }
}
