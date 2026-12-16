import * as T from 'three'
import type {City} from './city'
import type {Body} from './space'
import {abs,cos,hypot,max,min,sin,smooth} from './math'
import {deck} from './climate-surfaces'
import {clearance} from './room-boundary'
import {effectStyle} from './effects-style'

// The world axes are measured on the supporting surface. Each tyre segment
// meets the previous one at the recorded contact, even on a banked bend.
const vertex=`
attribute vec4 anchor;
attribute vec3 across;
attribute vec3 along;
attribute vec4 marks;
uniform float mirrorPass,viewMode;
varying vec2 q;
varying vec3 world;
varying vec3 data;
flat varying int medium;
void main(){
  q=position.xy;
  medium=int(anchor.w+.5);
  world=anchor.xyz+across*q.x+along*q.y;
  data=vec3(marks.x,marks.y,marks.z+q.y*marks.w);
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  if(mirrorPass>.5||viewMode>.5)gl_Position=vec4(2.,2.,2.,1.);
}`
const fragment=`
${effectStyle}
uniform vec3 horizon,highTint,ambientTint;
uniform sampler2D windNoise;
varying vec2 q;
varying vec3 world;
varying vec3 data;
flat varying int medium;
float stroke(float d){
  float aa=clamp(.55*fwidth(d),.012,.35);
  return 1.-smoothstep(-aa,aa,d);
}
void main(){
  float opacity=data.x;
  float noise=texture2D(windNoise,world.xz*(35./256.)).r;
  float grit=texture2D(windNoise,world.xz*(128./256.)).r;
  float rough=.64*noise+.36*grit;
  vec3 color=vec3(.102,.145,.179);
  if(medium<2||medium==6){
    // A rounded forefoot, narrow inside waist and a separate heel. The
    // arch and the direction of the drainage grooves mirror with the foot.
    vec2 p=vec2(q.x*data.y,q.y);
    float toe=length((p-vec2(-.05,.48))*vec2(1.15,2.14))-1.;
    float ball=length((p-vec2(.086,.205))*vec2(1.31,2.95))-1.;
    float arc=length((p-vec2(.34,-.113))*vec2(2.47,4.18))-1.;
    float heel=length((p-vec2(.11,-.649))*vec2(1.58,3.25))-1.;
    float sole=min(min(toe,ball),min(arc,heel));
    float groove=abs(fract(p.y*5.28+abs(p.x)*.46)-.5);
    float stamp=stroke(sole+(rough-.5)*.32);
    float tread=1.-.34*stroke(groove-.093)*stroke(sole+.087);
    opacity*=stamp*tread*(.64+.46*rough);
    if(medium==6)color=mix(vec3(.29,.44,.58),vec3(.90,.962,1.),1.-stroke(sole+.22));
    else if(medium==1)color=vec3(.34,.208,.105);
    else color+=horizon*.135*(1.-stroke(sole+.19));
  }else{
    float u=abs(q.x);
    float edge=1.-smoothstep(.72,.98,u+.15*(rough-.5));
    float cut=1.-smoothstep(.01,.092,abs(u-.34));
    float chevron=abs(fract(data.z*10.5+u*.53)-.5);
    float nearView=1.-smoothstep(.28,.81,fwidth(data.z)*10.5);
    float tread=1.-.31*cut-.24*nearView*stroke(chevron-.122)*smoothstep(.32,.67,u);
    opacity*=edge*tread*(.56+.69*rough);
    if(medium==2)color=vec3(.048,.05,.067);
    if(medium==3)color+=horizon*.112*smoothstep(.52,.93,u);
    if(medium==4)color=vec3(.286,.188,.084);
    if(medium==5&&data.y<.5)color=vec3(.14,.224,.077);
    if(medium==5&&data.y>.5){
      float cutGrass=smoothstep(.29,.91,u+grit*.17);
      color=mix(vec3(.083,.144,.046),vec3(.39,.527,.162),cutGrass);
      opacity*=.83+.28*noise+.19*cutGrass;
    }
    if(medium==8){
      float rim=1.-smoothstep(.04,.135,abs(u-.38));
      color=mix(vec3(.066,.068,.085),vec3(.49,.467,.409),rim*grit);
      opacity*=.73+.32*rim;
    }
    if(medium==7)color=mix(vec3(.28,.426,.536),vec3(.949,.986,1.),smoothstep(.53,.86,u));
  }
  vec3 light=mix(ambientTint,highTint,.54);
  vec3 pigment=color*light;
  if(paintFX()){
    bool brush=brushFX();
    bool shoe=medium<2||medium==6;
    bool skid=medium==2||medium==8;
    bool snow=medium==6||medium==7;
    float x=abs(q.x);
    float fade=opacity;
    vec3 tint;
    if(brush){
      if(shoe){
        fade*=bristleFX(q.x,q.y,noise)*(.74+.83*rough);
        tint=mix(blackFX,vec3(.49,.45,.41),.34*grit);
      }else{
        // Material distance survives cornering and contact subdivision.
        float pull=sin(2.2*data.z+.67*noise);
        float side=q.x+.11*pull+.092*(grit-.5);
        float pressure=.816+.118*sin(4.1*data.z)+.103*(rough-.5);
        float margin=abs(side)-pressure;
        float spread=stroke(margin)*(.62+.69*noise)+.16*stroke(margin-.136);
        float split=bristleFX(side,data.z,grit);
        fade=data.x*spread*split*(skid?1.26:.82);
        tint=mix(blackFX,vec3(.447,.418,.389),.28*rough+.44*smoothstep(-.42,.05,margin));
      }
    }else{
      float lead=stroke(.62-x)*stroke(x-.813);
      float bevel=smoothstep(.57,.605,x)*.6+.31*lead;
      tint=mix(vec3(.126,.102,.171),snow?pearlFX:lilacFX,bevel);
      tint=mix(tint,color,.24)*light;
      if(!shoe)fade*=.74+.55*stroke(x-.746)+.25*lead;
    }
    float next=mix(opacity,fade,artMix);
    if(next<.005)discard;
    pigment=mix(pigment*opacity,tint*fade,artMix)/next;
    opacity=min(next,1.);
  }
  if(opacity<.005)discard;
  gl_FragColor=vec4(pigment,opacity);
}`
const makeMark=()=>({
  x:0,y:0,z:0,ax:0,ay:0,az:0,dx:0,dy:0,dz:0,
  kind:0,side:0,alpha:0,age:0,life:0,run:0,length:0,inside:false
})
const prints=72,rubber=352,tracks=464,total=prints+rubber+tracks
const channel=(n:number)=>new T.InstancedBufferAttribute(new Float32Array(total*n),n).setUsage(T.DynamicDrawUsage)

export class GroundMarks{
  private marks=Array.from({length:total},makeMark)
  private shoe=0
  private brake=0
  private tyre=0
  private anchor=channel(4)
  private across=channel(3)
  private along=channel(3)
  private data=channel(4)
  private mesh:T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>
  constructor(private city:City,group:T.Group){
    const geo=new T.InstancedBufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
    geo.setIndex([0,1,2,0,2,3])
    geo.setAttribute('anchor',this.anchor)
    geo.setAttribute('across',this.across)
    geo.setAttribute('along',this.along)
    geo.setAttribute('marks',this.data)
    const mat=new T.ShaderMaterial({
      uniforms:city.studio.u,vertexShader:vertex,fragmentShader:fragment,
      transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
    })
    this.mesh=new T.Mesh(geo,mat)
    this.mesh.name='鞋底与轮胎 · 地面接触痕迹'
    this.mesh.visible=false
    this.mesh.frustumCulled=false
    this.mesh.renderOrder=6
    group.add(this.mesh)
  }
  clear(){
    for(const mark of this.marks)mark.life=0
    this.mesh.visible=false
    this.mesh.geometry.instanceCount=0
  }
  footprint(body:Body,x:number,y:number,z:number,yaw:number,side:number,load:number,snow=0){
    const sand=body.surface==='sand'
    const powder=snow>.1
    if(!sand&&!powder&&load<.055)return
    if(!powder&&body.surface==='grass'||body.surface==='carpet'||body.feature==='vehicle')return
    const w=.062,h=.132,s=sin(yaw),c=cos(yaw)
    // Do not bridge an open edge or draw a shoe hanging off a stair riser.
    if(!body.contains(x+s*h,z+c*h)||!body.contains(x-s*h,z-c*h))return
    const dy=deck(body,body.height(x+s*h,z+c*h))-y
    const ay=deck(body,body.height(x+c*w,z-s*w))-y
    if(body.tread&&(abs(dy)>.012||abs(ay)>.012||abs(deck(body,body.height(x-s*h,z-c*h))-y)>.012))return
    const m=this.marks[this.shoe++%prints]
    m.x=x;m.y=y+(powder||body.surface==='wood'?.033:.015);m.z=z
    m.ax=w*c;m.ay=ay;m.az=-w*s
    m.dx=h*s;m.dy=dy;m.dz=h*c
    m.kind=powder?6:sand?1:0;m.side=side
    m.inside=clearance(this.city,x,y,z)<=0
    m.age=0;m.life=powder?28:sand?18:4.5+6*load
    m.alpha=powder?.86:sand?.36+.13*load:.65*load
  }
  track(body:Body,x:number,y:number,z:number,px:number,py:number,pz:number,width:number,run:number,slip:number,moisture:number,snow=0,flat=false){
    const vx=x-px,vz=z-pz,len=hypot(vx,vz)
    if(len<.025||len>1.85||body.tread||abs(y-py)>.028+len*.42)return
    const sand=body.surface==='sand',grass=body.surface==='grass'
    const powder=snow>.1,skid=!sand&&!grass&&(slip>.055||flat)
    if(!skid&&!powder&&!grass&&!sand&&moisture<.075)return
    const k=skid?prints+this.brake++%rubber:prints+rubber+this.tyre++%tracks
    const m=this.marks[k]
    const vehicle=width>.09
    m.side=vehicle?1:0
    const w=.5*width*(skid?1+slip*.22:1)
    m.x=(x+px)*.5;m.z=(z+pz)*.5
    m.y=(y+py)*.5+(powder?.033:grass?.029:body.surface==='wood'?.032:.015)
    m.ax=w*vz/len;m.az=-w*vx/len
    m.ay=body.cap?body.height(m.x+m.ax,m.z+m.az)-body.height(m.x,m.z):0
    const overlap=.5+min(.048,.008/len)
    m.dx=vx*overlap;m.dy=(y-py)*overlap;m.dz=vz*overlap
    m.kind=powder?7:skid?flat?8:2:grass?5:sand?4:3
    m.inside=clearance(this.city,x,y,z)<=0
    m.run=run-len*.5;m.length=len*overlap
    m.age=0;m.life=powder?24:skid?26:sand?15:grass?vehicle?11+4*slip:6:3.8
    m.alpha=powder?.72+.18*slip:skid?flat?.69:.18+.49*slip:sand?.33:grass?vehicle?.35+.17*slip:.23:.41*moisture
  }
  update(dt:number){
    const {camera,u}=this.city.studio
    const p=camera.position
    let n=0
    for(const m of this.marks){
      if(m.age>=m.life)continue
      const ice=m.kind===6||m.kind===7
      if(ice&&u.cover.value<.01){m.life=0;continue}
      const wash=m.kind===2?.54:m.kind===0||m.kind===3?1.5:.75
      m.age+=dt*(m.inside?1:1+wash*u.rain.value)
      const distance=(m.x-p.x)**2+(m.y-p.y)**2+(m.z-p.z)**2
      const limit=m.kind<2||m.kind===6?21:41
      if(distance>=limit*limit||m.age>=m.life)continue
      const age=m.age/m.life
      const fade=(1-smooth(.17,1,age))*(1-smooth(.38,1,distance/(limit*limit)))
      const alpha=min(1,max(0,fade*m.alpha*(ice?u.cover.value:1)))
      if(alpha<.007)continue
      this.anchor.setXYZW(n,m.x,m.y,m.z,m.kind)
      this.across.setXYZ(n,m.ax,m.ay,m.az)
      this.along.setXYZ(n,m.dx,m.dy,m.dz)
      this.data.setXYZW(n++,alpha,m.side,m.run,m.length)
    }
    this.mesh.geometry.instanceCount=n
    this.mesh.visible=n>0
    if(n)for(const a of [this.anchor,this.across,this.along,this.data]){
      a.clearUpdateRanges();a.addUpdateRange(0,n*a.itemSize);a.needsUpdate=true
    }
  }
}
