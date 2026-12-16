import * as T from 'three'
import { Build, GeometrySet } from './geometry'
import type { City } from './city'
import { vec } from './math'
import { WATER } from './render'
import {effectStyle} from './effects-style'

// Small soft effects share one draw. Sizes are radii in world units. Shadow
// and ripple stamps lie on XZ, the other shapes turn with the camera.
export const FX={haze:0,drop:1,leaf:2,petal:3,glow:4,shadow:5,glint:6,ring:7,steam:8,foam:9,jet:10,
  groundLeaf:11,groundPetal:12,mist:13,landing:14,kettle:15} as const
const spriteVert=`
attribute vec4 origin;
attribute vec4 shape;
attribute vec3 ink;
uniform vec3 highTint,ambientTint;
uniform float mirrorPass,viewMode,blackout;
varying vec2 uvFx;
varying vec2 waterCoord;
varying vec4 shade;
flat varying int mode;
void main(){
  mode=int(origin.w+.5);
  uvFx=position.xy;
  float c=cos(shape.z),s=sin(shape.z);
  vec2 d=mat2(c,s,-s,c)*(position.xy*shape.xy);
  waterCoord=origin.xz+d;
  vec4 p=viewMatrix*vec4(origin.xyz,1.);
  if(mode==5||mode==7||mode==9||mode==11||mode==12||mode==14)p+=viewMatrix*vec4(d.x,0.,d.y,0.);
  else if(mode==10){
    // Jet ribbons interpolate both endpoints in 3D. Keep segments joined
    // even in foreshortened close-ups and in the reflected view.
    vec3 stepView=(viewMatrix*vec4(ink,0.)).xyz;
    p.xyz+=stepView*position.y;
    p.xy+=normalize(vec2(-stepView.y,stepView.x)+vec2(.000001))*shape.x*position.x;
  }else p.xy+=d;
  float alpha=shape.w*smoothstep(.22,.75,-p.z);
  vec3 light=mix(ambientTint,highTint,.74);
  if(mode==4){
    light=vec3(1.);
    if(origin.y>85.)alpha*=1.-.97*blackout;
  }
  if(mode==15)light=mix(vec3(.99,.944,.889),vec3(.33,.351,.435),blackout);
  if(mode==5)light=origin.y>85.?vec3(.89,.844,.816):ambientTint;
  if(mode==1||mode==6||mode==7||mode==9)light=mix(light,vec3(1.),.24);
  shade=vec4((mode==10?vec3(.695,.91,.97):ink)*light,alpha);
  gl_Position=projectionMatrix*p;
  if(viewMode>.5||alpha<.003||(mirrorPass>.5&&(mode==5||mode==7||mode==6||mode==1||mode==9||mode>=11)))
    gl_Position=vec4(2.,2.,2.,1.);
}`
const spriteFrag=`
${effectStyle}
varying vec2 uvFx;
varying vec2 waterCoord;
uniform sampler2D windNoise;
uniform float clockSec,night;
varying vec4 shade;
flat varying int mode;
float edge(float r,float limit){
  float a=clamp(fwidth(r)*.52,.012,.36);
  return 1.-smoothstep(limit-a,limit+a,r);
}
void main(){
  vec2 q=uvFx;
  vec3 paint=shade.rgb;
  float r=length(q),alpha=0.;
  if(mode==0||mode==8){
    float plume=r+.045*sin(q.y*10.+q.x*4.)+.058*cos(q.x*8.-q.y*5.);
    alpha=1.-smoothstep(.06,.95,plume);
    if(mode==8)alpha*=.7+.3*(1.-smoothstep(.5,.64,plume));
  }else if(mode==15){
    // Fine strands roll into a broad translucent plume. Keep the centre
    // transparent enough to see through a pot even at a seated eye height.
    vec2 flow=waterCoord*.31-vec2(.027,.116)*clockSec;
    float eddy=texture2D(windNoise,flow).r-.5;
    float curve=q.x+.28*sin(4.4*q.y+clockSec*2.31+eddy*2.)+.33*eddy;
    float ribbon=1.-smoothstep(.0,.93,abs(curve)*(.87-.32*q.y));
    float vapour=1.-smoothstep(.21,.98,length(q+vec2(eddy*.17,.0)));
    alpha=pow(ribbon,2.)*vapour*.71+vapour*.18;
  }else if(mode==1){
    q.x*=1.+.32*q.y;
    float tip=edge(length(q),.82);
    float shine=edge(length((q-vec2(-.22,-.32))*vec2(1.,1.35)),.26);
    paint=mix(paint,vec3(1.),.46*shine);
    alpha=tip*(.77+shine*.23);
  }else if(mode==2||mode==11){
    q.x+=.28*(q.y*q.y-.43);
    float blade=abs(q.x)+q.y*q.y;
    alpha=edge(blade,.92);
    paint*=.86+.17*step(.0,q.x)+.28*edge(abs(q.x),.052);
  }else if(mode==3||mode==12){
    q.x*=1.-q.y*.37;
    float notch=max(0.,.23-abs(q.x))*.99*smoothstep(.25,.72,q.y);
    alpha=edge(length(q)+notch,.85);
    paint=mix(paint,vec3(1.,.95,.88),.27*max(q.y+.4,0.));
  }else if(mode==4){
    float core=edge(r,.12);
    alpha=min(1.,core+.85*exp(-7.*r)+.21*exp(-4.1*r*r));
    paint=mix(paint,vec3(1.,1.,.84),core*.78);
  }else if(mode==5){
    alpha=1.-smoothstep(.23,1.,r);
  }else if(mode==6){
    vec2 p=sqrt(abs(q));
    alpha=edge(p.x+p.y,.95);
  }else if(mode==7){
    alpha=edge(abs(r-.85+.036*cos(13.*q.x+4.*q.y)),.065)*(.55+.45*cos(9.*q.x+3.*q.y));
  }else if(mode==9){
    // World-space eddies hide the joins between consecutive foam stamps.
    float swell=texture2D(windNoise,(waterCoord*7.1+clockSec*vec2(-1.62,1.13))/256.).r;
    float speck=texture2D(windNoise,(waterCoord*24.5+clockSec*vec2(1.71,-2.34))/256.).r;
    float foam=swell*.63+speck*.37;
    float strands=abs(q.x+.51*(swell-.5))+.78*q.y*q.y;
    alpha=(.13+.82*smoothstep(.31,.68,foam))*(1.-smoothstep(.08,.91,strands));
  }else if(mode==10){
    float shine=edge(abs(q.x-.33),.16);
    paint+=vec3(.14,.084,.036)*shine;
    alpha=edge(abs(q.x),.89)*(.76+.24*shine);
  }else if(mode==13){
    // Broad low ribbons over water. Sample the same field as the upper veil
    // without spreading a circular sprite over the camera.
    vec2 loc=waterCoord*vec2(.94,1.71);
    float curl=texture2D(windNoise,(loc-clockSec*vec2(.25,.13))/256.).r;
    float detail=texture2D(windNoise,(loc*2.91-clockSec*vec2(.53,.22))/256.).r;
    float plume=length(q+vec2(.0,(curl-.5)*.36));
    alpha=(1.-smoothstep(.05,.87,plume))*(.46+.37*curl+.17*detail);
  }
  if(paintFX()){
    bool brush=brushFX();
    float mask=alpha;
    float light=dot(shade.rgb,vec3(.25,.58,.17));
    vec3 tint=paint;
    if(mode==0||mode==8||mode==13||mode==15){
      // Tinted lobes for street dust. Mist and steam have a much more
      // transparent centre, so overlapping them still leaves a line of sight.
      float rough=texture2D(windNoise,uvFx*vec2(.033,.026)+.38).r;
      float cloud=r+.139*(rough-.5)+.066*sin(11.*q.y+6.*q.x)+.047*sin(q.x*13.);
      float fog=mode==0?1.:.5;
      if(brush){
        float edgeInk=edge(abs(cloud-.69),.046)*smoothstep(.33,.82,rough);
        mask=(edge(cloud,.747)*(.36+.64*rough)+.37*edgeInk)*fog;
        tint=mix(blackFX,paperFX,mode==0?.11+.23*rough:.95);
      }else{
        float core=1.-smoothstep(.3,.92,cloud);
        float rise=smoothstep(-.13,.03,q.y+.37*q.x+.21*rough);
        float veil=edge(abs(cloud-.618),.047)*rise;
        mask=(.39*core+.54*edge(cloud,.635)+.37*veil)*fog;
        tint=mix(lilacFX,mix(apricotFX,pearlFX,.51),.18+.72*rise);
        tint=mix(tint,shade.rgb,.38)+.13*veil;
      }
      if(mode!=0)mask=mix(alpha,mask,.31);
      if(mode==15)tint*=min(1.,light*1.18);
    }else if(mode==1){
      // Broad lower body and a pinched cap on the leading drop.
      float d=length(q*vec2(1.+.14*q.y,1.));
      float glint=edge(length((q-vec2(-.23,-.32))*vec2(1.,.75)),.196);
      float bevel=edge(abs(d-.686),.092);
      mask=edge(d,.817)*(.69+.31*bevel)+.14*glint;
      tint=brush?mix(blackFX,paperFX,.11+.85*glint):
        mix(mix(lilacFX,pearlFX,.34+.37*bevel),pearlFX,glint+.31*bevel);
    }else if(mode==2||mode==11||mode==3||mode==12){
      bool petal=mode==3||mode==12;
      float vein=edge(abs(q.x),.071)*(1.-smoothstep(.24,.88,abs(q.y)));
      float tip=smoothstep(-.11,.07,q.y+.42*q.x);
      if(brush){
        tint=mix(petal?sealFX:blackFX,paperFX,.043+.12*tip+.26*vein);
        mask=alpha*bristleFX(q.x,q.y,tip);
      }else{
        tint=petal?mix(vec3(.819,.495,.563),vec3(1.,.881,.78),tip):shade.rgb*(.71+.43*tip);
        tint+=vec3(.211,.158,.139)*vein;
      }
    }else if(mode==4||mode==6){
      float glint=edge(abs(q.x)+.49*abs(q.y),.23)+edge(abs(q.y)+.51*abs(q.x),.197);
      mask=max(alpha*.82,min(1.,glint)*(mode==6?1.:.56));
      tint=brush?mix(sealFX,paperFX,edge(r,.152)):mix(apricotFX,pearlFX,min(1.,glint));
    }else if(mode==5){
      tint=brush?blackFX:mix(paint,vec3(.227,.17,.289),.53);
    }else if(mode==7||mode==14){
      // Two incomplete strokes sweep away from a contact point. The wet
      // margin breaks up in the local wave, never at a screen-space edge.
      float wave=.78+.036*sin(10.*q.y+5.*q.x)+.029*cos(15.*q.x);
      float rim=r-wave;
      float pressure=.5+.5*sin(6.*q.y+2.*q.x);
      float inner=edge(abs(rim+.184),.025)*smoothstep(.13,.61,q.x-q.y);
      float outside=edge(abs(rim),.022+.061*pressure);
      if(brush){
        float tooth=texture2D(windNoise,q*vec2(.067,.082)+.57).r;
        float breaks=smoothstep(.29,.52,pressure*.61+.52*tooth);
        mask=(outside+.53*inner)*breaks*bristleFX(rim*8.,q.x+q.y,tooth);
        tint=mix(blackFX,vec3(.515,.495,.467),.31*tooth);
      }else{
        mask=outside*(.44+.56*pressure)+inner*.56+.15*edge(abs(rim),.136);
        tint=mix(lilacFX,mode==14?apricotFX:pearlFX,smoothstep(-.025,.027,rim)+.31*inner);
      }
    }else if(mode==9||mode==10){
      if(mode==9)mask=smoothstep(.11,.37,alpha)*(.31+.69*alpha);
      float shine=edge(abs(q.x-.34),.16);
      tint=brush?mix(blackFX,paperFX,mode==10?.62+.36*shine:smoothstep(.278,.48,alpha)):
        mix(vec3(.616,.711,.873),pearlFX,max(shine,mask));
    }
    if(mode!=4&&mode!=6&&mode!=15)tint*=mix(vec3(1.),vec3(.74,.75,.88),night*(brush?.51:.72));
    // Blend in coverage space. A cut-out must not leak its invisible tint
    // through an opaque part of the original sprite while moving the slider.
    float outA=mix(alpha,mask,artMix);
    if(outA<.002)discard;
    paint=mix(paint*alpha,tint*mask,artMix)/outA;
    alpha=outA;
  }
  if(alpha<.002)discard;
  gl_FragColor=vec4(paint,alpha*shade.a);
}`
function dynamic(count:number,n:number){
  return new T.InstancedBufferAttribute(new Float32Array(count*n),n).setUsage(T.DynamicDrawUsage)
}
function refresh(a:T.BufferAttribute,count:number){
  a.clearUpdateRanges()
  a.addUpdateRange(0,count*a.itemSize)
  a.needsUpdate=true
}
export class Stamps{
  private origin:T.InstancedBufferAttribute
  private shape:T.InstancedBufferAttribute
  private ink:T.InstancedBufferAttribute
  private mesh:T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>
  private right=vec()
  private up=vec()
  private count=0
  constructor(city:City,parent:T.Group,private capacity=1792,bounds?:T.Sphere){
    this.origin=dynamic(capacity,4)
    this.shape=dynamic(capacity,4)
    this.ink=dynamic(capacity,3)
    const geo=new T.InstancedBufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
    geo.setIndex([0,1,2,0,2,3])
    geo.setAttribute('origin',this.origin)
    geo.setAttribute('shape',this.shape)
    geo.setAttribute('ink',this.ink)
    const material=new T.ShaderMaterial({
      uniforms:city.studio.u,vertexShader:spriteVert,fragmentShader:spriteFrag,
      transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true
    })
    this.mesh=new T.Mesh(geo,material)
    city.studio.prepareEffect?.('stamps',this.mesh)
    this.mesh.name='流萤与轻尘'
    this.mesh.visible=false
    this.mesh.renderOrder=12
    this.mesh.frustumCulled=!!bounds
    if(bounds)geo.boundingSphere=bounds
    parent.add(this.mesh)
  }
  begin(camera:T.Camera){
    this.count=0
    this.right.set(1,0,0).applyQuaternion(camera.quaternion)
    this.up.set(0,1,0).applyQuaternion(camera.quaternion)
  }
  angle(vx:number,vy:number,vz:number){
    const r=this.right,u=this.up
    return Math.atan2(-vx*r.x-vy*r.y-vz*r.z,vx*u.x+vy*u.y+vz*u.z)
  }
  stream(x:number,y:number,z:number,vx:number,vy:number,vz:number,w:number,alpha:number){
    if(this.count>=this.capacity||alpha<.004)return
    const i=this.count++
    this.origin.setXYZW(i,x+vx*.5,y+vy*.5,z+vz*.5,FX.jet)
    this.shape.setXYZW(i,w,0,0,alpha)
    this.ink.setXYZ(i,vx*.512,vy*.512,vz*.512)
  }
  add(kind:number,x:number,y:number,z:number,w:number,h:number,rotation:number,color:number,opacity:number){
    if(this.count>=this.capacity||opacity<.004)return
    const i=this.count++
    this.origin.setXYZW(i,x,y,z,kind)
    this.shape.setXYZW(i,w,h,rotation,opacity)
    this.ink.setXYZ(i,(color>>>16&255)/255,(color>>>8&255)/255,(color&255)/255)
  }
  finish(){
    this.mesh.visible=this.count>0
    this.mesh.geometry.instanceCount=this.count
    if(!this.count)return
    refresh(this.origin,this.count)
    refresh(this.shape,this.count)
    refresh(this.ink,this.count)
  }
}

// The same bird, koi or damselfly mesh is posed independently for each
// instance. Geometry paint.a is the local articulated part number.
const faunaVert=`
attribute vec4 pose;
attribute vec4 paint;
uniform vec3 sunDir,highTint,ambientTint,horizon;
uniform float clockSec,mirrorPass,viewMode;
uniform float waterLevel;
varying vec4 shade;
varying vec4 spots;
flat varying int part;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void main(){
  part=int(paint.a*255.+.5);
  vec3 p=position,n=normal;
  vec3 color=paint.rgb;
  float opacity=1.;
  bool hide=false;
  spots=vec4(0.);
  #if defined(DOVE)
    // Spread the primaries, bank the inner wing, and then bend its tips.
    if(part==1){
      p.yz=rot(pose.z)*(p.yz-vec2(.025,.055))+vec2(.025,.055);
      n.yz=rot(pose.z)*n.yz;
    }else if(part==2){
      p.y+=pose.x*.084;
      p.z-=pose.x*.043;
    }else if(part==3){
      spots=vec4(position,0.);
      p.x*=1.-pose.x*.63;
      hide=pose.x>.8;
    }else if(part==4){
      float side=sign(position.x);
      if(n.y<0.)n=-n;
      float a=side*(pose.y+smoothstep(.18,.47,abs(p.x))*.29*cos(pose.y*1.59));
      vec2 hinge=vec2(.046*side,.024);
      p.x=(p.x-hinge.x)*pose.x+hinge.x;
      p.xy=rot(a)*(p.xy-hinge)+hinge;
      n.xy=rot(a)*n.xy;
      hide=pose.x<.035;
    }
    if(part!=2&&color.r>.3&&color.b>.38){
      color*=pose.w<.33?vec3(1.,.988,.974):(pose.w<.67?vec3(.71,.79,.88):vec3(.94,.85,.77));
    }
  #elif defined(KOI)
    float tail=1.-smoothstep(-.47,.065,position.z);
    float a=pose.y-tail*3.8;
    p.x+=sin(a)*tail*tail*.116;
    p.y+=cos(a)*tail*.013;
    if(part==2)p.y+=sin(pose.y)*abs(p.x)*.13;
    spots=vec4(position.x,position.z,pose.x,pose.w);
    if(part==2)opacity*=.73;
  #else
    spots=vec4(position,pose.x);
    if(part==4){
      float a=sign(p.x)*(.19+pose.y+position.z*3.7);
      p.xy=rot(a)*p.xy;n.xy=rot(a)*n.xy;
      opacity*=.63;
    }
    if(part==0&&pose.x>.5)color=vec3(1.,.35,.16);
  #endif
  vec3 world=(instanceMatrix*vec4(p,1.)).xyz;
  float dist=length(cameraPosition-world);
  vec3 normalW=normalize(mat3(instanceMatrix)*n);
  float direct=smoothstep(-.10,.13,dot(sunDir,normalW));
  vec3 light=mix(ambientTint*(.94+normalW.y*.078),highTint,direct*.86);
  float haze=smoothstep(20.,120.,dist);
  #ifdef KOI
    // The main pond is opaque. Refract each submerged vertex into a thin
    // depth-tested layer at the waterline. Leaves, piers and swimmers
    // still obscure the fish, and the reflection pass never sees this layer.
    hide=mirrorPass>.5;
    float depth=waterLevel-world.y;
    if(cameraPosition.y>waterLevel){
      float eye=max(0.,(cameraPosition.y-world.y)/max(.01,dist));
      opacity*=smoothstep(.07,.39,eye)*smoothstep(.0,.26,cameraPosition.y-waterLevel);
      world.y=waterLevel-depth*(.52+.21*eye);
      world=mix(world,cameraPosition,(waterLevel+.005-world.y)/max(.005,cameraPosition.y-world.y));
    }
    float wave=sin(world.x*17.+world.z*7.-clockSec*3.)+sin(world.z*24.+clockSec*2.);
    opacity*=clamp(.95-depth*1.06+.076*wave,0.,.95)*(1.-smoothstep(18.,29.,dist));
    light=mix(ambientTint,highTint,.64)*(.97+.047*wave);
    color*=.90+.10*direct;
    shade=vec4(color*light,opacity);
  #elif defined(DOVE)
    shade=vec4(mix(color*light,horizon,.52*haze),opacity);
  #else
    shade=vec4(color*light,opacity*pose.w*(1.-smoothstep(9.,17.,dist)));
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  if(hide||viewMode>.5)gl_Position=vec4(2.,2.,2.,1.);
}`
const faunaFrag=`
${effectStyle}
uniform float night;
varying vec4 shade;
varying vec4 spots;
flat varying int part;
void main(){
  vec3 color=shade.rgb;
  #ifdef DOVE
    if(part==3){
      float line=spots.z+.047-spots.y*.32;
      float bands=1.-smoothstep(.005,.009,min(abs(line),abs(line+.032)));
      color*=mix(vec3(1.),vec3(.41,.46,.57),bands*smoothstep(.07,.085,abs(spots.x)));
    }
  #endif
  #ifdef KOI
    float mark=0.;
    if(part==0){
      if(!gl_FrontFacing)discard;
      vec2 p=spots.xy;
      float seed=spots.z;
      float patternValue=sin(37.*p.x+seed*6.)*.33+sin(p.y*29.+p.x*11.+seed*17.)*.55+
        sin(p.y*63.-p.x*22.)*.18+cos(p.x*58.+p.y*47.-seed*12.)*.21;
      float vermilion=smoothstep(.01,.07,patternValue)+1.-smoothstep(.05,.056,length(p-vec2(0.,.176)));
      vec3 carp=seed<.65?vec3(1.,.323,.105):vec3(1.,.716,.148);
      mark=clamp(vermilion,0.,1.);
      color*=mix(vec3(1.),carp,min(1.,vermilion));
      if(spots.w>.45)color*=mix(vec3(1.),vec3(.19,.24,.34),smoothstep(.60,.73,-patternValue));
    }
    color=mix(color,vec3(.18,.64,.71),.10);
  #endif
  if(paintFX()){
    float value=dot(color,vec3(.26,.62,.12));
    float sun=smoothstep(.50,.59,value);
    vec3 tone=mix(blackFX,paperFX,.18+.71*sun);
    vec3 silk=mix(color*vec3(.834,.764,1.021),color*1.048+.059*apricotFX,sun);
    #ifdef KOI
      if(part==0){
        vec2 pt=spots.xy;
        float flank=abs(pt.x)+.369*max(0.,-pt.y-.12)+.218*max(0.,pt.y-.18);
        float fillet=1.-smoothstep(.042,.084,flank);
        float dabs=bristleFX(pt.x*4.,pt.y*6.,spots.z);
        tone=mix(blackFX,mix(paperFX,sealFX,mark),.89*fillet*dabs+.087);
        float spark=abs(pt.x-.023+.009*sin(pt.y*31.));
        silk=mix(silk,pearlFX,.36*fillet*(1.-smoothstep(.001,.011,spark)));
      }else if(part==2){
        tone=mix(blackFX,paperFX,.23+.46*bristleFX(spots.x*12.,spots.y*5.,spots.z));
        silk=mix(silk,apricotFX,.33);
      }
    #elif defined(DART)
      if(part==4){
        float glint=1.-smoothstep(.006,.017,abs(abs(spots.x)-.073));
        tone=mix(blackFX,paperFX,sun*.59);
        silk+=glint*pearlFX*.287;
      }else if(part==0)tone=spots.w>.5?sealFX:blackFX;
    #elif defined(DOVE)
      if(part==3||part==4)tone=mix(blackFX,paperFX,.11+.67*sun);
      if(part==2)tone=mix(blackFX,sealFX,.53);
    #endif
    color=mix(color,brushFX()?tone*(1.-.47*night):silk,artMix);
  }
  gl_FragColor=vec4(color,shade.a);
}`
const temp=new T.Object3D()
export class Species{
  private mesh:T.InstancedMesh
  private pose:T.InstancedBufferAttribute
  private count=0
  constructor(city:City,parent:T.Group,type:'DOVE'|'KOI'|'DART',name:string,max:number,model:(g:Build)=>void){
    const local=new GeometrySet(city.space,city.studio.atlas,true)
    model(new Build(local))
    const geometry=local.get(0,0,0).finish()
    this.pose=dynamic(max,4)
    geometry.setAttribute('pose',this.pose)
    const mat=new T.ShaderMaterial({
      uniforms:{...city.studio.u,waterLevel:{value:WATER}},defines:{[type]:1},
      vertexShader:faunaVert,fragmentShader:faunaFrag,side:T.DoubleSide,
      depthWrite:type==='DOVE',transparent:type!=='DOVE',forceSinglePass:true
    })
    this.mesh=new T.InstancedMesh(geometry,mat,max)
    city.studio.prepareEffect?.(type,this.mesh)
    this.mesh.name=name
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.mesh.visible=false
    this.mesh.frustumCulled=false
    this.mesh.renderOrder=type==='DOVE'?0:type==='KOI'?7:9
    parent.add(this.mesh)
  }
  add(x:number,y:number,z:number,yaw:number,pitch:number,roll:number,scale:number,a:number,b:number,c:number,d:number){
    if(this.count>=this.pose.count)return
    temp.position.set(x,y,z)
    temp.rotation.set(pitch,yaw,roll,'YXZ')
    temp.scale.setScalar(scale)
    temp.updateMatrix()
    this.mesh.setMatrixAt(this.count,temp.matrix)
    this.pose.setXYZW(this.count++,a,b,c,d)
  }
  finish(){
    this.mesh.count=this.count
    this.mesh.visible=this.count>0
    if(this.count){
      refresh(this.mesh.instanceMatrix,this.count)
      refresh(this.pose,this.count)
    }
    this.count=0
  }
}
