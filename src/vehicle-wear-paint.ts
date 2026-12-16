import {followStyle} from './style-programs'
import * as T from 'three'
import type {Car} from './automobile-parts'
import {abs,clamp,max,min,smooth} from './math'
import {clipTrim,fireDuration,maxScars,trimTemplate,type VehicleWear} from './vehicle-wear'
import finishPaint from './shaders/car-paint.glsl?raw'

// Index the actual panes in canopy(): windscreen, heated rear pane, then
// the +X and -X fixed quarter lights. Front door windows are rolled down.
// A crack follows one dominant contact on that pane across save/load and
// camera changes. An isolated scrape does not damage the opposite side.
function projectCracks(c:Car,wear:VehicleWear,panes:T.Vector4[],span:T.Vector3){
  const fault=(i:number,x:number,y:number,strain:number,seed:number)=>{
    if(strain>panes[i].z)panes[i].set(clamp(x,-.908,.908),clamp(y,.102,.866),strain,seed)
  }
  const width=(wear.sideEnd-wear.rear)/wear.sidePanes
  span.set(wear.rear+width*.5,wear.rear+width*.5,wear.sidePanes>1?width*.5+.001:0)
  for(let i=0;i<4;i++)panes[i].set(i%2?.718:-.73,.23+i*.106,0,9.62+i*8.69)
  for(const [face,u,y,f,shear] of wear.scars){
    const end=abs(face)===2,sign=face>0?1:-1
    const strength=smooth(.163,.926,f)*(.81+.19*smooth(.29,.711,y))*(1-.284*abs(shear))
    if(strength<.004)continue
    const seed=13.17*face+u*8.03+y*29.31
    const level=.14+.46*(y-.22)/.57+.083*Math.sin(seed)
    if(end){
      if(sign>0||!c.mini){
        const x=u/(c.W-.108)
        fault(sign>0?0:1,x+.081*Math.sin(seed*.4),level,strength,seed)
      }
      if(!c.mini&&sign<0&&abs(u)>.214)
        fault(u>0?2:3,.818,level,.729*strength*smooth(.214,.598,abs(u)),seed+3.2)
    }else{
      const front=smooth(-.342,c.front,u)
      fault(0,sign*(.673+.169*front),level,(.27+.51*front)*strength,seed)
      if(!c.mini){
        fault(1,sign*.839,level,.734*strength*(1-smooth(c.rear,-.141,u)),seed+7.8)
        const which=sign>0?2:3
        const k=clamp(Math.floor((wear.sideEnd-u)/width),0,wear.sidePanes-1)
        const centre=wear.sideEnd-(k+.5)*width
        const quarter=1-smooth(.05,.79,max(0,abs(u-centre)-.5*width))
        if(quarter*strength>panes[which].z)span.setComponent(which-2,centre)
        fault(which,2*(centre-u)/width,level,quarter*strength,seed+4.93)
      }
    }
  }
  for(let i=0;i<4;i++)if(wear.lost&(16<<i))panes[i].z=1.1
}

// Source position/normal arrays belong to a common prototype. Allocate
// instance buffers only on the first hit affecting a particular panel.
function skin(geo:T.BufferGeometry,c:Car,dx:number,dz:number){
  const original=geo.getAttribute('position') as T.BufferAttribute
  const uv=geo.getAttribute('uv').array
  const clip=clipTrim(geo)
  const normals=geo.getAttribute('normal') as T.BufferAttribute
  let position:T.BufferAttribute|undefined,normal:T.BufferAttribute|undefined
  return (wear:VehicleWear)=>{
    clip?.(wear.lost)
    const hits=wear.scars.filter(([face])=>!dx||face*dx>0&&abs(face)===1)
    const wreck=wear.wrecked
    if(!hits.length&&!wreck&&!position)return
    if(!position||!normal){
      geo.setAttribute('position',position=original.clone())
      geo.setAttribute('normal',normal=normals.clone())
    }
    position.copyArray(original.array);normal.copyArray(normals.array)
    const p=original.array,q=position.array
    const riseBy=max(0,(wear.bulbs?.y??0)-.66,(wear.bulbs?.tail??0)-.69)
    for(let i=0;i<p.length&&(hits.length||wreck);i+=3){
      const x=p[i]+dx,y=p[i+1],z=p[i+2]+dz
      if(y<.145||y>.923+riseBy||abs(x)<c.W-.21&&abs(z)<c.B-.706||uv[2*(i/3)]< -12)continue
      let sx=0,sy=0,sz=0,tx=0,ty=0,tz=0
      for(const [face,u,h,f,shear] of hits){
        const sign=face>0?1:-1,end=abs(face)===2
        const skin=end?smooth(c.B-.67,c.B-.068,sign*z):smooth(c.W-.21,c.W-.047,sign*x)
        if(skin===0)continue
        const a=(end?x:z)-u,b=y-h
        const w=(end?.46:.39)+f*.31+abs(shear)*.18,height=.39+f*.19
        const r=a*a/(w*w)+b*b/(height*height)
        if(r>=1)continue
        const rise=1-smooth(.704,.9,y-riseBy),hood=end?smooth(.582,.8,y-riseBy):0
        // A broken lens recedes into its housing. Smooth the difference
        // into the surrounding sheet metal, preserving the bezel normals.
        const lamp=end?wear.lamps.getComponent((sign>0?0:2)+(x>0?0:1)):1
        const light=wear.bulbs
        const level=light?sign>0?light.y:light.tail:c.mini?.608:sign>0?.55:.64
        const shell=abs(abs(x)-(light?.x??(c.mini?.483:.557)))+.89*abs(y-level)
        const cavity=(1-lamp)*(1-smooth(.057,.238,shell))
        const depth=(end?.092+.035*cavity:.05)*skin*f*(1-r)
        const offset=depth*(1-r)*rise
        // Gradients of the same quartic depression preserve the original
        // smooth normals and the hard edges on bezels, grilles and trim.
        const slope=4*depth*rise
        const du=slope*a/(w*w),dv=slope*b/(height*height)
        if(end){
          sz-=sign*offset
          // Partially torn lower mounts droop on the affected side only.
          // Keep this in the dent pass so a repair restores the shared shape.
          sy-=.047*skin*smooth(.4,.84,f)*(1-r)*(1-smooth(.31,.58,y-riseBy))
          // Pinch the longitudinal fold just behind the crushed valance.
          // Hold the windscreen base fixed and stay below the cabin sill.
          const crease=1-smooth(.018,.184,abs(c.B-sign*z-.261-.14*a-.038*Math.sin(9*a)))
          sy+=hood*(offset*.614+.073*crease*skin*f*(1-r))
          tx-=du;ty-=dv
        }else{
          sx-=sign*offset
          tz-=du;ty-=dv
        }
      }
      if(wreck&&!dx){
        const end=smooth(c.B-.694,c.B-.024,abs(z))
        const deck=end*smooth(.58,.739,y)
        const corner=smooth(c.W-.24,c.W-.07,abs(x))
        const wave=Math.sin(8.1*x+z*2.7)
        sz-=Math.sign(z)*end*(.066+.017*wave)
        sy+=deck*(.044*wave-.023)-end*corner*.034
        sx-=Math.sign(x)*end*corner*.033
        tx+=deck*.16*Math.cos(8.1*x+z*2.7)
      }
      if(!sx&&!sz&&!sy)continue
      const sideLimit=wreck?.082:.051,endLimit=wreck?.163:.095
      q[i]+=clamp(sx,-sideLimit,sideLimit);q[i+1]+=clamp(sy,-.078,.079)
      q[i+2]+=clamp(sz,-endLimit,endLimit)
      const j=i/3,nx=normals.getX(j)+tx,ny=normals.getY(j)+ty,nz=normals.getZ(j)+tz
      const k=1/max(.01,Math.sqrt(nx*nx+ny*ny+nz*nz))
      normal.setXYZ(j,nx*k,ny*k,nz*k)
    }
    position.needsUpdate=normal.needsUpdate=true
  }
}

// Mount and reflected pane must rotate about the very same hinge.
export const mirrorMotion=`
  vec3 mirrorShift(vec3 p,float s,float w,float z,vec2 angles){
    vec2 arm=p.xz-vec2(s*(w-.058),z-.131);
    float a=s>0.?angles.x:angles.y;
    float sn=sin(a),cs=cos(a)-1.;
    vec2 d=mat2(cs,-sn,sn,cs)*arm;
    return vec3(d.x,-.23*abs(a)*length(arm),d.y);
  }`

const vertex=`
  varying vec3 carPoint;
  uniform vec4 carShape,carVibration;
  uniform vec4 lensProfile;
  uniform int coachTier;
  uniform vec3 cabinMotion;
  uniform vec2 carPivot;
  uniform float wipeAngle;
  uniform vec4 axleShape,hubHeights,steeringAxes,unsprung;
  ${mirrorMotion}
  void main(){
    bodyVertex();
    vec3 p=position+vec3(carPivot.x,0.,carPivot.y);
    carPoint=p;
    if(coachTier!=0)return;
    vec3 travel=vec3(0.);
    if(uv.x< -12.){
      // The rotor spins with the rim. Calipers follow the actual hub and
      // Ackermann angle in chassis space, independently of body roll.
      bool fore=p.z>0.,left=p.x>0.;
      vec2 hinge=sign(p.xz)*axleShape.xy;
      vec2 spoke=p.xz-hinge;
      if(fore){
        vec2 dir=left?steeringAxes.zw:steeringAxes.xy;
        spoke=mat2(dir.x,-dir.y,dir.y,dir.x)*spoke;
      }
      float rise=fore?(left?hubHeights.w:hubHeights.z):(left?hubHeights.y:hubHeights.x);
      vec3 hub=vec3(spoke.x+sign(p.x)*axleShape.z,p.y+rise,spoke.y+hinge.y);
      vec3 delta=2.*cross(unsprung.xyz,hub);
      travel=uv.y*(hub+unsprung.w*delta+cross(unsprung.xyz,delta)-p);
    }else if(uv.x< -10.){
      float a=cabinMotion.x*.59,cs=cos(a)-1.,sn=sin(a);
      vec2 arm=p.yz-vec2(.476+lensProfile.w,carShape.x<.85?.092:carShape.z-.51);
      travel.yz=mat2(cs,sn,-sn,cs)*arm;
    }else if(uv.x< -7.){
      float slope=carShape.w;
      float a=wipeAngle,cs=cos(a)-1.,sn=sin(a);
      vec2 arm=vec2(p.x-(uv.x+8.),(p.y-uv.y-.018)*sqrt(1.+slope*slope));
      vec2 d=mat2(cs,sn,-sn,cs)*arm;
      travel.xy=vec2(d.x,d.y*inversesqrt(1.+slope*slope));
      // Bend the blade across the crowned lower edge while it travels
      // up the tapering glass. Preserve its thickness above that surface.
      bool mini=carShape.x<.85;
      float top=mini?1.383:1.426;
      vec2 at=p.xy+travel.xy;
      float t=(at.y-.86)/(top-.86);
      float u=at.x/((mini?.689:.783)-t*(mini?.063:.055));
      float base=(mini?.865:.881)-.036*u*u;
      float tip=(mini?.312:.281)+.024*(1.-u*u);
      travel.z=(tip-carShape.z)*(at.y-base)/(top+.016*(1.-u*u)-base)+(p.y-uv.y)*slope;
      // The raised cabs and the roadster have a flat inclined windscreen.
      if(abs(lensProfile.w)>.001)travel.z=-slope*travel.y;
    }else if(carShape.x<.85&&abs(p.x+.056)<.031&&abs(p.z-.266)<.021&&p.y>1.09&&p.y<1.294){
      // The hanging knot follows the apparent gravity in a turn or stop.
      float arm=max(0.,1.293-p.y);
      travel.xz=arm*cabinMotion.yz;
      travel.y=arm*.5*dot(cabinMotion.yz,cabinMotion.yz);
    }else if(p.y>.839+lensProfile.w&&p.y<1.026+lensProfile.w&&abs(p.x)>carShape.x-.085&&abs(p.z-carShape.z+.131)<.155){
      travel=mirrorShift(p,sign(p.x),carShape.x,carShape.z,carVibration.xy);
    }else if(p.y<.51&&abs(p.z)>carShape.y-.23){
      float f=smoothstep(carShape.y-.23,carShape.y,abs(p.z))*(1.-smoothstep(.358,.51,p.y));
      float d=p.z>0.?carVibration.z:carVibration.w;
      travel.yz=vec2(-.45,-sign(p.z))*f*d;
    }
    gl_Position+=projectionMatrix*(modelViewMatrix*vec4(travel,0.));
  }`

const fragment=`#define MAX_CAR_SCARS ${maxScars}\n`+finishPaint

// The launch queue and every car instance must share the same program key.
// No vehicle buffers, textures or deformation data are needed at link time.
const coachPrograms=new WeakMap<T.ShaderMaterial,T.ShaderMaterialParameters>()
export function coachProgram(base:T.ShaderMaterial){
  const cached=coachPrograms.get(base)
  if(cached)return cached
  const shaders={
    name:'车漆、雨痕与局部碰撞',
    vertexShader:'#define main bodyVertex\n'+base.vertexShader+'\n#undef main\n'+vertex,
    fragmentShader:'#define COACH_PARTS 1\n#define main bodyFragment\n'+base.fragmentShader+'\n#undef main\n'+fragment,
    side:base.side,shadowSide:base.shadowSide,lights:base.lights,alphaToCoverage:base.alphaToCoverage
  }
  coachPrograms.set(base,shaders)
  return shaders
}

export function coachFinish(base:T.ShaderMaterial,c:Car,wear:VehicleWear){
  const dents:ReturnType<typeof skin>[]=[]
  const scuff=Array.from({length:maxScars},()=>new T.Vector4())
  const wipeAngle={value:0},scarCount={value:0},cabinMotion={value:new T.Vector3()}
  const carShape={value:new T.Vector4(c.W,c.B,c.front,c.screenSlope)}
  const lensProfile={value:new T.Vector4(wear.bulbs?.x??.555,wear.bulbs?.y??.557,wear.bulbs?.tail??.637,c.seat.y-(c.mini?.237:.23))}
  const coachState={value:new T.Vector4(0,0,0,0)}
  const paneFaults={value:Array.from({length:4},()=>new T.Vector4())}
  const paneSpan={value:new T.Vector3()}
  const axleShape={value:new T.Vector4(c.track,c.A,c.track,0)},hubHeights={value:new T.Vector4(0,0,0,0)}
  const steeringAxes={value:new T.Vector4(1,0,1,0)},unsprung={value:new T.Quaternion()}
  const hubs=(rigs:readonly {mesh:T.Mesh}[],body:T.Group,track:number)=>{
    const a=rigs[2].mesh.rotation.y,b=rigs[3].mesh.rotation.y
    const y=c.R+body.position.y
    axleShape.value.z=track
    hubHeights.value.set(rigs[0].mesh.position.y-y,rigs[1].mesh.position.y-y,
      rigs[2].mesh.position.y-y,rigs[3].mesh.position.y-y)
    steeringAxes.value.set(Math.cos(a),Math.sin(a),Math.cos(b),Math.sin(b))
    unsprung.value.copy(body.quaternion).conjugate()
  }
  // 0 = coachwork and doors, 1 = distant coach, 2 = independent wheels
  // and steering. The latter share their original prototype buffers.
  const material=(geometry:T.BufferGeometry,x=0,z=0,tier:0|1|2=0)=>{
    if(!tier&&!x&&!z)wear.bay=trimTemplate(geometry)?.bay
    if(tier!==2)dents.push(skin(geometry,c,x,z))
    // CPU simulation tests and navigation probes can use a basic material.
    if(!base?.isShaderMaterial)return base
    const paint=followStyle(base,new T.ShaderMaterial({
      ...coachProgram(base),
      uniforms:{...base.uniforms,motionOwner:{value:0},carShape,lensProfile,coachState,coachTier:{value:tier},carPivot:{value:new T.Vector2(x,z)},
        axleShape,hubHeights,steeringAxes,unsprung,
        carVibration:{value:wear.trim},carHealth:{value:wear.lamps},wipeAngle,cabinMotion,scarCount,scuff:{value:scuff}},
    }))
    paint.onBeforeRender=base.onBeforeRender
    return paint
  }
  let last=-1
  const update=(angle:number,reverse:number,pitch:number,roll:number)=>{
    wipeAngle.value=angle
    cabinMotion.value.set(reverse,clamp(-roll*6,-.24,.24),clamp(pitch*7,-.265,.265))
    // Time belongs to VehicleWear. A paused view, a reflection or a light
    // refresh must never move the fire forward. Only geometry uses revision.
    const burn=wear.wrecked?1:wear.burning?1-.866*wear.fireLeft/fireDuration:0
    const heat=wear.wrecked?1-smooth(.29,9.1,wear.blastAge):+wear.burning
    coachState.value.set(1-wear.integrity,burn,+wear.wrecked,heat)
    if(last===wear.revision)return false
    last=wear.revision
    projectCracks(c,wear,paneFaults.value,paneSpan.value)
    scarCount.value=wear.scars.length
    for(let i=0;i<scarCount.value;i++){
      const [face,u,y,f,s]=wear.scars[i]
      scuff[i].set(u,y,f,Math.sign(face)*(abs(face)+.5+.45*s))
    }
    for(const deform of dents)deform(wear)
    return true
  }
  return {material,update,hubs,glassUniforms:{coachState,paneFaults,paneSpan}}
}
