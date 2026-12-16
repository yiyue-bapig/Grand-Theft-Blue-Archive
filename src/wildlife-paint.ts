import * as T from 'three'
import type {City} from './city'
import {Build,GeometrySet} from './geometry'
import headlights from './shaders/headlights.glsl?raw'
import {vec} from './math'

export function form(city:City,paint:(g:Build)=>void){
  const set=new GeometrySet(city.space,city.studio.atlas,true)
  paint(new Build(set))
  return set.get(0,0,0).finish()
}

const vert=`
#include <common>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
attribute vec4 paint;
varying vec3 fieldPoint,fieldNormal,fieldColor;
varying vec2 bristle;
varying vec3 markUV;
#ifdef WILD_BIRD
  attribute vec4 motion;
  mat2 hinge(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
#endif
void main(){
  vec3 transformed=position,objectNormal=normal;
  fieldColor=paint.rgb;
  #ifdef WILD_LEAF
    bristle=vec2(position.x*469.,position.z*109.);
    markUV=vec3(position.x*16.,(position.z+.024)*16.,0.);
  #elif defined(WILD_BIRD)
    bristle=vec2(abs(position.x)*261.+position.z*38.,position.z*63.+position.y*76.);
    markUV=vec3(abs(position.x)*3.125,position.z*5.,float(paint.w>.014));
  #else
    bristle=vec2(position.y*238.+position.x*109.,position.z*58.+position.x*27.);
    // Keep lashes and the tiny bead of light on the eye free of fur strokes.
    markUV=vec3(position.y*3.,position.z*3.,float(position.z>.25&&position.y>.31));
  #endif
  #ifdef WILD_BIRD
    int joint=int(255.*paint.w+.5);
    float span=motion.x,beat=motion.y;
    if(joint==1){
      mat2 nod=hinge(motion.z);
      vec2 atlas=vec2(.031,.045);
      transformed.yz=nod*(position.yz-atlas)+atlas;
      objectNormal.yz=nod*objectNormal.yz;
    }else if(joint==2){
      mat2 tuck=hinge(span*1.24);
      transformed.yz=tuck*(position.yz+vec2(.046,.003))-vec2(.046,.003);
      objectNormal.yz=tuck*objectNormal.yz;
    }else if(joint==3){
      mat2 fan=hinge(motion.w);
      transformed.yz=fan*(position.yz+vec2(.0,.066))-vec2(.0,.066);
      objectNormal.yz=fan*objectNormal.yz;
    }else if(joint==4){
      float s=sign(position.x);
      vec3 shoulder=vec3(s*.038,.015,.012);
      vec2 wrist=vec2(s*.162,.016);
      float outer=smoothstep(.125,.19,abs(position.x));
      mat2 bend=hinge(-s*(.45*beat+.14*span)*outer);
      transformed.xy=bend*(position.xy-wrist)+wrist;
      objectNormal.xy=bend*objectNormal.xy;
      mat2 flap=hinge(s*(beat+.166*(1.-span)));
      mat2 sweep=hinge(-s*(1.-span)*1.348);
      mat2 tuck=hinge(-(1.-span)*1.25);
      transformed-=shoulder;
      transformed.yz=tuck*transformed.yz;
      objectNormal.yz=tuck*objectNormal.yz;
      transformed.xy=flap*transformed.xy;
      objectNormal.xy=flap*objectNormal.xy;
      transformed.xz=sweep*transformed.xz;
      objectNormal.xz=sweep*objectNormal.xz;
      transformed+=shoulder;
    }
  #endif
  #ifdef USE_INSTANCING
    transformed=(instanceMatrix*vec4(transformed,1.)).xyz;
    objectNormal=mat3(instanceMatrix)*objectNormal;
  #endif
  #ifdef USE_INSTANCING_COLOR
    fieldColor*=instanceColor;
    #ifdef WILD_LEAF
      markUV.z=step(.55,instanceColor.b);
    #endif
  #endif
  #include <skinbase_vertex>
  #include <skinning_vertex>
  #include <skinnormal_vertex>
  vec4 worldPosition=modelMatrix*vec4(transformed,1.);
  vec3 transformedNormal=normalize(normalMatrix*objectNormal);
  fieldPoint=worldPosition.xyz;
  fieldNormal=inverseTransformDirection(transformedNormal,viewMatrix);
  gl_Position=projectionMatrix*viewMatrix*worldPosition;
  #include <shadowmap_vertex>
}`

const frag=`
varying vec3 fieldPoint,fieldNormal,fieldColor;
varying vec2 bristle;
varying vec3 markUV;
void main(){
  vec3 n=normalize(fieldNormal);
  vec3 dir=normalize(cameraPosition-fieldPoint);
  if(dot(n,dir)<.0)n=-n;
  float grazing=1.-clamp(dot(dir,n),.0,1.);
  float rim=grazing*grazing;
  float light=dot(n,sunDir);
  float ss=sunlightAt(fieldPoint)*occlusion();
  vec4 env=probe(fieldPoint,n*.36);
  vec3 refl=reflect(-dir,n);
  float gleam=max(.0,dot(refl,sunDir));
  float key=.16+.82*smoothstep(-.37,.87,light);
  float received=key*ss;
  float direct=max(.0,light)*ss;
  float through=smoothstep(.09,.917,-dot(dir,sunDir))*ss*(1.-night);
  float falloff=.89+.11*env.r;
  vec3 fill=mix(ambientTint,vec3(.83,.84,.96),.26);
  vec3 coat=fieldColor;
  float surfaceWet=1.-.08*rain;
  #ifdef WILD_LEAF
    surfaceWet=1.-.18*wetness;
    float thin=.47;
  #elif defined(WILD_BIRD)
    float thin=.21;
  #else
    float thin=.117;
  #endif
  // Carry two stroke axes from bind space so fur, wings and fallen petals
  // keep their markings when the bones move or the flock changes direction.
  float spacing=abs(dFdx(bristle.x))+abs(dFdy(bristle.x));
  float drawnDetail=(1.-smoothstep(.75,2.78,spacing))*artSurface;
  float contrast=clamp(.57*fwidth(received),.018,.14);
  vec3 base=coat*mix(fill,highTint,received)*falloff;
  vec3 spot=vec3(1.,.89,.72)*rim*ss*.04;
  vec3 mark=vec3(0.);
  if(artMix<1.){
    spot+=pow(gleam,21.)*ss*(.033+.086*wetness)/surfaceWet;
  }
  if(artWeight(0.)>0.){
    float turn=.34*received+.27*smoothstep(.12,.27,received)+.39*smoothstep(.61,.78,received);
    vec3 lit=coat*mix(fill,highTint,turn)*falloff;
    float sheen=.08*smoothstep(.696,.831,gleam)+.13*smoothstep(.943,.976,gleam);
    mark=lit+highTint*(.052*rim+sheen*(.61+wetness))*ss;
    mark+=vec3(.037,.054,.089)*rim*env.r*(1.-night);
  }else if(artWeight(1.)>0.){
    float cut=smoothstep(.48-contrast,.48+contrast,received);
    vec3 shadow=coat*fill*vec3(.785,.791,1.037);
    mark=mix(shadow,coat*highTint,cut)*falloff;
    mark*=1.-.52*artInk*smoothstep(.37,.79,rim);
    mark+=highTint*.113*cut*smoothstep(.906,.956,gleam);
  }else if(artWeight(2.)>0.){
    vec3 lit=coat*mix(fill*.873,highTint,.07+.92*direct)*falloff;
    float fringe=smoothstep(.148,.819,grazing);
    vec3 scatter=mix(vec3(1.,.671,.329),vec3(.502,.638,.93),night);
    mark=lit+scatter*through*(.14+1.03*artAir)*(thin+.46*fringe);
    mark+=highTint*(.08+.21*wetness)*ss*pow(gleam,34.);
  }else if(artWeight(3.)>0.){
    float stroke=.5+.5*cos(bristle.x+.68*sin(bristle.y));
    float hatch=smoothstep(.721,.954,stroke)*drawnDetail*(1.-received);
    vec3 pigment=mix(coat,coat*vec3(.76,1.061,.925),.53);
    mark=pigment*mix(fill*.826,highTint,smoothstep(.31,.594,received));
    float ink=artInk*min(.93,.58*hatch+.716*smoothstep(.33,.912,grazing));
    mark=mix(mark,vec3(.056,.128,.155)*highTint,ink);
  }else if(artWeight(4.)>0.){
    float drift=.59*sin(.28*bristle.x+.68*cos(bristle.y))+.41*cos(bristle.y);
    float level=received+.172*drift*(.52+.48*drawnDetail);
    float edge=1.-smoothstep(.021,.133+contrast+.092*rain,abs(level-.458));
    vec3 wash=mix(coat,vec3(.983,.936,.784),.098+.123*smoothstep(.63,.969,level));
    mark=wash*mix(fill,highTint,smoothstep(.08,.868,level));
    mark*=1.-(.147+.177*artInk)*edge*(1.-.38*rain);
  }else if(artWeight(5.)>0.){
    // Diffuse energy and the velvet lobe meet only once. Wet coats have a
    // tighter highlight, whereas leaf and feather edges transmit more light.
    float fleece=.49+.51*cos(2.76*bristle.x+.68*sin(bristle.y));
    float strand=(fleece-.5)*drawnDetail*(1.-smoothstep(.42,1.04,spacing));
    float gloss=.046+.09*wetness;
    float fibre=pow(gleam,11.+32.*wetness)*ss*gloss;
    float sheen=(.067+.17*thin)*rim*(.37+.63*ss);
    vec3 diffuse=coat*coat*(fill*fill*(.49+.37*env.r)*env.g+highTint*highTint*direct*.91);
    vec3 energy=diffuse*(1.+.16*strand)*(1.-gloss);
    energy+=highTint*highTint*(fibre+sheen*(.91+strand*.31)+thin*through*grazing*.52);
    mark=sqrt(max(energy,vec3(0.)));
  }else if(artWeight(6.)>0.){
    // Warm ivory light cuts through a muted violet half-tone. Move the
    // sheen with the folded fan, wing coverts or crest of the fur.
    float penumbra=contrast+.012+.058*artShade;
    float mid=smoothstep(.236-penumbra,.236+penumbra,received);
    float sun=smoothstep(.616-penumbra,.616+penumbra,received);
    vec3 keyTone=mix(vec3(1.09,1.007,.898),vec3(.76,.8,.997),night);
    vec3 shadow=vec3(.496,.428,.623)*(.73+.27*env.r);
    vec3 lamp=mix(shadow,vec3(.841,.754,.873),mid);
    lamp=mix(lamp,keyTone,sun)*mix(1.,.57,night);
    float glint;
    #ifdef WILD_LEAF
      float ribs=cos(bristle.x*(1.3-.48*markUV.y));
      glint=.37+.63*smoothstep(.46,.91,markUV.y+.35*abs(markUV.x)+.12*ribs*drawnDetail);
      lamp+=through*vec3(.253,.151,.089);
    #elif defined(WILD_BIRD)
      float feathers=cos(markUV.x*65.-1.24*markUV.y);
      glint=.46+markUV.z*(.4+.14*feathers*drawnDetail);
    #else
      float ruff=sin(bristle.y+.35*cos(bristle.x));
      float furDetail=drawnDetail*(1.-smoothstep(.85,2.73,fwidth(bristle.y)));
      glint=mix(.48+.21*ruff*furDetail,1.,markUV.z);
    #endif
    float satin=smoothstep(.679,.805,gleam)*(1.-smoothstep(.915,.977,gleam));
    float shine=smoothstep(.912,.984,gleam);
    float edge=smoothstep(.39,.764,grazing)*(1.-smoothstep(.79,.951,grazing));
    float contour=artInk*smoothstep(.78,.971,grazing);
    vec3 glimmer=vec3(1.,.875,.672)*(.198*edge*max(through,direct)+.185*glint*satin*ss);
    glimmer+=vec3(.993,.957,.983)*glint*(.305+.179*wetness)*shine*ss;
    vec3 fleece=coat*lamp+vec3(.051,.035,.075)*(.94-.58*mid)*(1.-.47*night);
    mark=mix(fleece+glimmer,coat*.165+vec3(.054,.033,.082),contour);
  }else if(artWeight(7.)>0.){
    // Ink collects along the feather barbs and at the stem. Reserve the
    // light cheek, bib, paws and small glints as unpainted paper.
    float value=dot(coat,vec3(.266,.635,.099));
    float stamp;
    float dry;
    float brush;
    #ifdef WILD_LEAF
      float spoke=bristle.x*(1.23-.57*markUV.y);
      brush=spoke+.25*sin(2.63*spoke);
      dry=.16+.72*smoothstep(.037,.945,length(markUV.xy));
      stamp=markUV.z;
      value=.21+.41*dry+.087*value;
    #elif defined(WILD_BIRD)
      brush=bristle.x+sin(bristle.y*.886);
      dry=.23+.75*markUV.z*smoothstep(.19,.98,markUV.x);
      stamp=smoothstep(.19,.31,coat.r-coat.g);
    #else
      brush=bristle.y*1.72+.57*sin(bristle.x*.52);
      dry=(.26+.47*smoothstep(.35,1.06,markUV.x))*(1.-markUV.z);
      // Vermilion for either collar, a tiny red nose and the inner ear.
      stamp=max(smoothstep(.276,.368,coat.g-coat.r),
        smoothstep(.216,.346,coat.r-coat.b)*(1.-smoothstep(.021,.168,coat.g-coat.b)));
      stamp*=1.-markUV.z;
    #endif
    float nib=cos(brush);
    float detail=drawnDetail*(1.-smoothstep(.938,2.79,fwidth(brush)));
    float tooth=smoothstep(.264,.927,nib)*dry*detail*(1.-.72*wetness);
    float loaded=.34*(1.-received)+.68*(1.-value)+.093*rain;
    float feather=contrast*.55+.026+.074*artShade;
    float wash=smoothstep(.26-feather,.26+feather,loaded);
    float mass=smoothstep(.553-feather,.553+feather,loaded);
    float dense=smoothstep(.731-feather,.731+feather,loaded);
    float bleed=artInk*smoothstep(.515,.916,grazing+.08*nib*detail);
    float stroke=.178*loaded+.267*wash+.348*mass+.256*dense;
    stroke=clamp(max(stroke,bleed)-.32*tooth,0.,1.);
    vec3 paper=mix(vec3(.971,.951,.904),vec3(.536,.569,.611),night);
    vec3 ink=mix(vec3(.046,.048,.065),vec3(.026,.032,.051),night);
    vec3 cinnabar=mix(vec3(.856,.228,.161),vec3(.403,.069,.057),stroke);
    cinnabar=mix(cinnabar,paper,tooth*.61)*(1.-.32*night);
    mark=mix(mix(paper,ink,stroke),cinnabar,stamp*(1.-.67*bleed));
  }
  vec3 color=mix(base+spot,mark,artMix);
  vec3 bounce=mix(coat*vec3(1.,.61,.34),vec3(.43,.364,.294),artWeight(7.));
  color+=bounce*env.a*(.08+.31*night);
  color*=surfaceWet;
  #ifdef WILD_LEAF
    color=mix(color,vec3(.75,.78,.86)*fill,snow*.48);
  #endif
  if(driving>.5){
    vec3 diffuse=mix(coat,vec3(.46,.43,.394),artWeight(7.));
    color+=vehicleIllumination(fieldPoint,n,refl,diffuse,.78,wetness);
  }
  gl_FragColor=vec4(aerial(color,fieldPoint,distance(fieldPoint,cameraPosition)),1.);
}`

export function surface(city:City,kind:'BIRD'|'LEAF'|'CAT'){
  return city.studio.lit(vert,headlights+'\n'+frag,{defines:{['WILD_'+kind]:1}})
}

const q=new T.Quaternion(),basis=new T.Euler(),matrix=new T.Matrix4(),scale=vec(),color=new T.Color()
function update(a:T.InstancedBufferAttribute,count:number){
  a.clearUpdateRanges()
  a.addUpdateRange(0,count*a.itemSize)
  a.needsUpdate=true
}
export class Batch {
  readonly mesh:T.InstancedMesh<T.BufferGeometry,T.ShaderMaterial>
  private next=0
  constructor(parent:T.Group,name:string,shape:T.BufferGeometry,material:T.ShaderMaterial,capacity:number){
    const mesh=this.mesh=new T.InstancedMesh(shape,material,capacity)
    mesh.name=name
    // Only nearby instances are uploaded. The batch never retains bounds
    // from a previous district or a previous flight.
    mesh.boundingSphere=new T.Sphere()
    mesh.receiveShadow=true
    mesh.visible=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    // Every leaf supplies a tint. Expose its real vertex layout before
    // precompilation instead of compiling an unused colourless variant.
    if(material.defines.WILD_LEAF)mesh.setColorAt(0,color.setRGB(1,1,1))
    parent.add(mesh)
  }
  add(at:T.Vector3,yaw:number,pitch:number,roll:number,size:number,col?:number){
    if(this.next>=this.mesh.instanceMatrix.count)return -1
    const i=this.next++
    const bounds=this.mesh.boundingSphere!
    if(i===0)bounds.makeEmpty()
    bounds.expandByPoint(at)
    q.setFromEuler(basis.set(pitch,yaw,roll,'YXZ'))
    this.mesh.setMatrixAt(i,matrix.compose(at,q,scale.setScalar(size)))
    if(col!==undefined)this.mesh.setColorAt(i,color.setRGB((col>>16&255)/255,(col>>8&255)/255,(col&255)/255))
    return i
  }
  end(){
    const m=this.mesh,n=m.count=this.next
    this.next=0
    m.visible=n>0
    if(!n)return
    // The widest outstretched wing, scaled by the largest bird, fits
    // within this margin. A mirror uses the same updated world bounds.
    m.boundingSphere!.radius+=.58
    update(m.instanceMatrix,n)
    if(m.instanceColor)update(m.instanceColor,n)
    const pose=m.geometry.getAttribute('motion') as T.InstancedBufferAttribute
    if(pose)update(pose,n)
  }
  dispose(){
    this.mesh.removeFromParent()
    this.mesh.geometry.dispose()
    this.mesh.dispose()
  }
}

// Small contact ovals stay separate from the opaque articulated figures.
// All visible birds and cats share this one transparent draw.
export function contacts(parent:T.Group){
  const g=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
  const material=new T.ShaderMaterial({
    vertexShader:`varying vec2 c;
    void main(){
      c=uv*2.-1.;
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec2 c;
    void main(){
      gl_FragColor=vec4(.081,.088,.125,.39*(1.-smoothstep(.09,1.,dot(c,c))));
    }`,
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
  })
  const batch=new Batch(parent,'檐影与雀影',g,material,48)
  batch.mesh.receiveShadow=false
  return batch
}
