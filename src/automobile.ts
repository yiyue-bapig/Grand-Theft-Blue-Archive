import * as T from 'three'
import {compact} from './build-mode'
import {streetWheel,streetSteering,trafficDetail} from './automobile-distance'
import {movingCursor,routeDisplay} from './automobile-cabin'
import type { CarKind, City } from './city'
import type { CarRig } from './contracts'
import { Build, GeometrySet, K } from './geometry'
import { abs, angle, clamp, damp, max, min, TAU } from './math'
import { type Car, bulb, glass, meterTicks, dimensions, sides, steering,
  leatherWheel, instrumentCase, disk, ring, ink, graphite, steel, alloy,wiperSpan } from './automobile-parts'
import { coachwork, canopy, frontDoor, paintFamily, hinge, pivot,dome } from './automobile-body'
import { doorMechanism } from './automobile-door'
import {coachSize,doorless,models,type Model} from './automobile-models'
import {beaconZ,patrolRoof} from './patrol-coach'
import {actionWheel,aerofoil,beltPitch,blade,coilOver,exposedMotor,monsterAxle,trackPads,undercarriage} from './automobile-action'
import {checker,lampsFor,localCab,specialBody,tailgate,taxiMark,tipOf,roofHeight} from './automobile-special'
import { bindTrim, clipTrim, VehicleWear } from './vehicle-wear'
import { coachFinish } from './vehicle-wear-paint'
import windowDamage from './shaders/car-window.glsl?raw'

// One draw for each opaque assembly. All car paint uses the same lighting,
// fog and shadow samplers as the environment, including in the water pass.
function assembly(city:City,fn:(g:Build)=>void){
  const geo=new GeometrySet(city.space,city.studio.atlas,true)
  fn(new Build(geo))
  return bindTrim(geo,geo.get(0,0,0).finish())
}
function attach(parent:T.Object3D,geometry:T.BufferGeometry,material:T.Material,name:string,shadow=false){
  const mesh=new T.Mesh(geometry,material)
  mesh.name=name;mesh.castShadow=shadow;mesh.receiveShadow=true
  parent.add(mesh)
  return mesh
}
type Channel={id:number;start:number;end:number}
const lightCount=bulb.meter-bulb.head+meterTicks
// The registration plates use the city's sign atlas, so the cache lifetime
// follows that atlas. Each model is meshed just once, including the LOD.
const fleet=new WeakMap<City,Map<string,ReturnType<typeof prototype>>>()
function prototype(city:City,kind:CarKind,id?:Model){
  const c=coachSize(kind,0xf700c1,id) // distinctive temporary paint for indexing
  // The default trim is exactly the same swatch as a shut line. Give it a
  // private key so repainting a rocker panel never recolours the door gap.
  if(!c.patrol)c.trim=0x2dfb06
  const cab=id&&id!=='taxi'?localCab(c):c
  const palette=c.patrol?[]:Object.values(paintFamily(c))
  const fxSet=new GeometrySet(city.space,city.studio.atlas,true),fx=new Build(fxSet)
  const build=(far:boolean)=>assembly(city,g=>{
    if(id&&id!=='taxi'){
      specialBody(g,far?undefined:fx,c,id)
      if(c.patrol)patrolRoof(g,c,id,far)
    }
    else{
      coachwork(g,c,far,id)
      if(!far)canopy(g,fx,c)
      if(id==='taxi')taxiMark(g)
    }
  })
  const shell=indexPaint(build(false),palette)
  const low=indexPaint(build(true),palette)
  const doors=doorless(id)?[]:sides.map(side=>({
    side,panel:indexPaint(assembly(city,g=>{
      const local=g.at(-side*pivot(c),c.seat.y-cab.seat.y,-hinge(cab))
      frontDoor(local,cab,side)
      if(id==='taxi')checker(local,c,side)
    }),palette)
  }))
  pools(fx,c,id)
  const motor=id==='dozer'?blade:id==='supercar'?aerofoil:undefined
  let open:T.BufferGeometry|undefined
  return {shell,low,doors,glass:fxSet.get(0,0,0).finish(),wheel:assembly(city,g=>actionWheel(g,c,id)),
    motor:()=>open??=assembly(city,g=>exposedMotor(g,c,id)),
    actuator:motor?indexPaint(assembly(city,g=>motor(g,c)),palette):undefined,
    tracks:id==='dozer'?{pads:assembly(city,g=>trackPads(g,c)),carrier:indexPaint(assembly(city,g=>undercarriage(g,c)),palette)}:undefined,
    axles:id==='monster'?{shaft:assembly(city,monsterAxle),coil:assembly(city,coilOver)}:undefined,
    gate:id==='truck'?indexPaint(assembly(city,g=>tailgate(g,c)),palette):undefined,
    street:doorless(id)||id==='monster'?undefined:
      {wheel:assembly(city,g=>streetWheel(g,c,id)),steering:assembly(city,g=>streetSteering(g,c))},
    steering:assembly(city,g=>steering(g,c))}
}
function commonParts(city:City,kind:CarKind,id?:Model){
  let cache=fleet.get(city)
  if(!cache)fleet.set(city,cache=new Map())
  const key=id?kind+':'+id:kind
  let pieces=cache.get(key)
  if(!pieces)cache.set(key,pieces=prototype(city,kind,id))
  return pieces
}
function indexPaint(geo:T.BufferGeometry,colors:number[]){
  const a=geo.getAttribute('paint').array
  const slots=colors.map(()=>[] as number[])
  const lookup=new Map(colors.map((color,index)=>[color,index]))
  const spans:Channel[]=[]
  for(let i=0;i<a.length;i+=4){
    const id=a[i+3]
    if(id>=bulb.head){
      const last=spans[spans.length-1]
      if(last?.id===id&&last.end===i)last.end+=4
      else spans.push({id,start:i,end:i+4})
    }else if(colors.length){
      const slot=lookup.get(a[i]<<16|a[i+1]<<8|a[i+2])
      if(slot!==undefined)slots[slot].push(i)
    }
  }
  return {geo,spans,slots:slots.map(indices=>new Uint32Array(indices))}
}
function paintedCopy(source:ReturnType<typeof indexPaint>,colors:number[]){
  const {geo}=source,copy=new T.BufferGeometry()
  copy.setIndex(geo.index)
  for(const k of ['position','uv','normal'])copy.setAttribute(k,geo.getAttribute(k))
  copy.boundingBox=geo.boundingBox;copy.boundingSphere=geo.boundingSphere
  const a=new Uint8Array(geo.getAttribute('paint').array)
  pigments(source.slots,a,colors)
  copy.setAttribute('paint',new T.BufferAttribute(a,4,true).setUsage(T.DynamicDrawUsage))
  return copy
}
function pigments(slots:Uint32Array[],a:Uint8Array,colors:number[]){
  for(let i=0;i<slots.length;i++){
    const color=colors[i],indices=slots[i]
    for(let j=0;j<indices.length;j++){
      const offset=indices[j]
      a[offset]=color>>>16;a[offset+1]=color>>>8;a[offset+2]=color
    }
  }
}
// Only changed light vertices upload. Instances share the immutable channel
// index and geometry buffers, but own both their switch state and pigments.
function channels(geo:T.BufferGeometry,spans:Channel[],wear:VehicleWear){
  const paint=geo.getAttribute('paint') as T.BufferAttribute
  const a=paint.array,previous=new Uint32Array(lightCount)
  const pos=geo.getAttribute('position').array
  // Three merges update ranges in place during upload. Own the reusable
  // ranges here and restore both fields when a buffer is queued again.
  const ranges:{start:number;count:number}[]=[]
  const queue=(start:number,end:number)=>{
    const i=paint.updateRanges.length
    let r=ranges[i]
    if(!r)ranges[i]=r={start,count:end-start}
    else{r.start=start;r.count=end-start}
    paint.updateRanges.push(r)
  }
  let prev=-1,revision=-1
  return (flags:number,styles:Uint32Array)=>{
    const dirty=revision!==wear.revision
    if(prev===flags&&!dirty)return
    revision=wear.revision
    prev=flags
    // A culled mesh may miss uploads for a long time. Keep at most one
    // pending range per span and preserve any earlier unflushed state.
    const deferred=paint.updateRanges.length>0
    const repaint=deferred&&paint.updateRanges[0].count===a.length
    if(deferred&&!repaint)paint.clearUpdateRanges()
    let changed=false
    for(const span of spans){
      const state=styles[span.id-bulb.head]
      if(!dirty&&state===previous[span.id-bulb.head]){
        if(deferred&&!repaint)queue(span.start,span.end)
        continue
      }
      for(let i=span.start;i<span.end;i+=4){
        const j=i/4*3,x=pos[j],z=pos[j+2]
        const health=wear.disabled?0:
          abs(z)>1.245&&abs(x)>.26?wear.lamps.getComponent((z>0?0:2)+(x>0?0:1)):1
        const scale=.17+.83*health
        a[i]=(state>>>16&255)*scale;a[i+1]=(state>>>8&255)*scale;a[i+2]=(state&255)*scale
        a[i+3]=wear.disabled?K.rubber:health<.38?K.darkGlass:state>>>24
      }
      if(!repaint)queue(span.start,span.end)
      changed=true
    }
    if(changed)paint.needsUpdate=true
    previous.set(styles)
  }
}
const lit=(K.spark<<24),dull=(K.plain<<24)

// Glass, tire contact, headlamp pools and soft lens highlights share one
// transparent draw. Ground marks stay on the road as the sprung body leans.
function reflection(city:City,c:Car,root:T.Group,wear:VehicleWear,finish:ReturnType<typeof coachFinish>){
  const custom=root.userData.customLamps
  const hood=custom?c.seat.y+.615:dome(c,0,c.front)
  const rail=wiperSpan(c,c.W-(custom?.103:c.mini?.101:.117),custom?roofHeight(c,root.userData.model):c.mini?1.383:1.426,hood)
  const uniforms={
    floorMatrix:{value:root.matrixWorld},
    extent:{value:new T.Vector4(c.W,c.L,c.track,c.A)},
    neon:{value:root.userData.neon=new T.Vector4(0,0,0,0)},
    lamps:{value:new T.Vector4()},
    beamLength:{value:6.1},
    lampHealth:{value:wear.lamps},projectLamps:{value:1},
    wipe:{value:new T.Vector2()},paneSlope:{value:c.screenSlope},
    paneBase:{value:hood+.018},sweepRig:{value:rail},
    ...city.studio.u,...finish.glassUniforms
  }
  const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`
      attribute vec4 paint;
      varying vec2 tex;
      varying vec3 world;
      varying vec3 normalW;
      varying vec3 carLocal;
      flat varying int mode;
      flat varying float cabinEye;
      uniform mat4 floorMatrix;
      uniform float beamLength;
      uniform float paneBase;
      uniform vec4 extent;
      void main(){
        mode=int(paint.a*255.+.5);
        tex=uv;
        bool ground=mode>=2&&mode<=4;
        vec3 local=position;
        carLocal=position;
        cabinEye=0.;
        if(mode==1||mode==9||mode==10||mode==11){
          vec3 view=(cameraPosition-floorMatrix[3].xyz)*mat3(floorMatrix);
          cabinEye=(1.-smoothstep(extent.x-.213,extent.x+.016,abs(view.x)))
            *(1.-smoothstep(extent.y-.72,extent.y-.32,abs(view.z)))
            *(1.-smoothstep(.568,.876,view.y-paneBase));
        }
        if(mode==3){
          // Tuck the pool closer to the front axle when cresting a ramp.
          float reach=1.-.74*smoothstep(.019,.117,abs(floorMatrix[2].y));
          local.z=extent.y-.19+uv.y*beamLength*reach;
        }
        vec4 p=(ground?floorMatrix:modelMatrix)*vec4(local,1.);
        normalW=mode==11?(normalMatrix*normal)*mat3(viewMatrix):mat3(modelMatrix)*normal;
        world=p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 tex;
      varying vec3 world;
      varying vec3 normalW;
      varying vec3 carLocal;
      flat varying int mode;
      flat varying float cabinEye;
      uniform vec4 extent;
      uniform vec4 lamps;
      uniform vec4 neon;
      uniform vec4 lampHealth;
      uniform float projectLamps;
      uniform vec2 wipe;
      uniform vec3 sweepRig;
      uniform float paneSlope;
      uniform float paneBase;
      uniform vec3 horizon;
      uniform vec3 zenith;
      uniform vec3 sunDir;
      uniform highp sampler2DArray panoramas;
      uniform float envMix;
      uniform float wetness;
      uniform float clockSec;
      uniform float rain;
      uniform float night;
      uniform float dusk;
      uniform float mirrorPass;
      float scatter(vec2 cell){
        vec3 p=fract(cell.xyx*vec3(.111,.136,.157));
        p+=dot(p,p.yzx+32.4);
        return fract((p.x+p.y)*p.z);
      }
      ${windowDamage}
      void main(){
        vec3 ray=normalize(cameraPosition-world),n=normalize(normalW);
        vec3 color=vec3(0.);
        float strength=0.;
        if(mode==1||mode==9||mode==10||mode==11){
          vec3 r=reflect(-ray,n);
          float edge=1.-min(1.,abs(dot(n,ray)));
          float dist=distance(cameraPosition,world);
          // Evaluate the pixel footprint before any distance, weather or
          // fracture fades. It is shared by the seals, traces and droplets.
          vec2 pixelSpan=fwidth(tex);
          float sun=pow(clamp(dot(r,sunDir),0.,1.),180.)*(1.-night);
          sun*=1.-artMix*clamp(.86*cloudCover*cloudCover+.32*mist+.28*rain,0.,.987);
          color=paneSkyline(r,dist)+sun*vec3(.6,.49,.37);
          float nearGlass=1.-smoothstep(.52,1.47,dist);
          float interior=mix(nearGlass,max(cabinEye,nearGlass*.58),artMix);
          strength=(.18+.14*tex.y+.45*edge*edge+.24*sun)*(1.-.78*nearGlass);
          if(mode==9){
            color=mix(vec3(.087,.121,.16),color,.31+.34*edge+.15*tex.y);
            strength=.72+.2*edge;
          }
          windowFinish(color,strength,r,edge,interior,sun,dist);
          // Frit edging and a fine rear heater grid vanish at oblique angles.
          vec2 border=vec2((1.-abs(tex.x))*1.25,min(tex.y,1.-tex.y));
          float seal=1.-smoothstep(.023,.042+artMix*min(.041,length(pixelSpan)*.4),min(border.x,border.y));
          if(mode==11)seal*=.32*artMix;
          if(mode==10){
            float stripe=tex.y*9.6;
            float aa=max(.006,9.6*pixelSpan.y);
            float trace=(1.-smoothstep(.002,.011+aa,abs(fract(stripe)-.5)))*(1.-smoothstep(.058,.225,aa));
            color=mix(color,vec3(.175,.12,.11),trace*.44);
            strength+=trace*.12;
          }
          color=mix(color,vec3(.057,.078,.086),seal);
          strength=mix(strength,.88,seal);
          if(cover>.001&&artMix>.001&&dist<22.){
            float frost=(1.-smoothstep(.04,.163,min(border.x,border.y)))*(1.-seal)*cover;
            frost*=artMix*(.64+.36*artSurface)*(1.-smoothstep(12.,22.,dist))*(1.-.83*interior);
            color=mix(color,vec3(.854,.928,.979)*(1.-.56*night),frost*.61);
            strength+=.33*frost;
          }
          if(wetness>.01&&dist<16.){
            // Residual beads remain near the frame. The swept arcs
            // repopulate behind each blade instead of blinking all at once.
            vec2 pane=tex*vec2(.71,.623);
            float exposure=1.;
            if(mode==1&&wipe.y>.001){
              for(int i=0;i<2;i++){
                vec2 q=vec2(carLocal.x+sweepRig.y-(i==0?-sweepRig.x:sweepRig.x),
                  (carLocal.y-paneBase)*sqrt(1.+paneSlope*paneSlope));
                float theta=atan(q.y,q.x);
                float radius=length(q)/sweepRig.z;
                float swept=smoothstep(.078,.117,radius)*(1.-smoothstep(.97,1.01,radius))
                  *smoothstep(-.02,.09,theta)*(1.-smoothstep(1.18,1.27,theta));
                float refill=smoothstep(.03,.93,abs(theta-wipe.x));
                exposure*=1.-wipe.y*swept*(.97-.24*refill);
              }
            }
            vec2 cell=pane*54.;
            float seed=scatter(floor(cell));
            float track=scatter(vec2(floor(cell.x),1.));
            float drift=clockSec*(.17+.27*track)*rain;
            float t=fract(drift+track*8.);
            vec2 bead=fract(cell)-.25-.49*vec2(seed,fract(seed*31.));
            vec2 stream=vec2(abs(fract(cell.x)-.34-.27*track),abs(fract(pane.y*2.5+t)-.5));
            float trail=(1.-smoothstep(.021,.079,stream.x))*(1.-smoothstep(.015,.34,stream.y))
              *step(.79,track)*rain;
            float drop=(1.-smoothstep(.069,.212,length(bead)))*(.16+.84*seed);
            float water=(drop+.46*trail)*exposure*wetness*(.37+.63*rain)
              *(1.-smoothstep(.007,.026,length(pixelSpan*vec2(.71,.623))))*(1.-seal);
            water*=1.+artMix*((.674+.481*artSurface)*(1.-.38*interior)-1.);
            vec3 droplet=mix(vec3(.093,.159,.21),vec3(.879,.937,1.),smoothstep(-.07,.072,bead.y));
            if(artStyle==7.)droplet=mix(droplet,vec3(.115,.117,.119),artMix*.719);
            if(artStyle==6.)droplet=mix(droplet,vec3(1.,.886,.719),artMix*.332);
            color=mix(color,droplet,water*.77);
            strength+=water*(.44-.15*interior);
          }
          if(mode==11){
            color=mix(vec3(.275,.491,.659),color,artMix);
            strength=mix(.36,strength,artMix);
          }else brokenPane(color,strength,interior,pixelSpan);
        }else if(mode==2){
          if(mirrorPass>.5||projectLamps<-.5)discard;
          vec2 p=abs(tex),box=max(vec2(0.),p-extent.xy+vec2(.24,.29));
          float body=1.-smoothstep(.02,.53,length(box));
          vec2 q=(p-extent.zw)*vec2(4.6,3.6);
          float contact=1.-smoothstep(.16,1.,dot(q,q));
          color=vec3(.045,.052,.116);
          strength=body*.435+contact*.405;
          strength*=1.+artMix*(artAO-.5)*.63;
          if(artStyle==6.){
            float core=1.-smoothstep(.067,.242,length(box));
            color=mix(color,vec3(.103,.069,.151),artMix);
            strength*=1.+artMix*(.129*core+.039*contact);
          }else if(artStyle==7.){
            float stroke=1.-smoothstep(.061,.133,length(box)+.026*p.x);
            color=mix(color,vec3(.062,.059,.068),artMix);
            strength=mix(strength,.297*stroke+.217*body+.412*contact,artMix*(.49+.51*artAO));
          }
          if(neon.w>.5){
            vec2 edge=p-extent.xy+vec2(.255,.313);
            float line=length(max(edge,vec2(0.)))+min(max(edge.x,edge.y),0.)-.208;
            float fill=1.-smoothstep(.015,.409,abs(line));
            float intensity=fill*(.34+.54*night+.19*dusk+.16*wetness);
            intensity*=1.+artMix*(artGlow-.5)*.762;
            color=mix(color,neon.rgb,min(1.,intensity*1.65));
            strength=max(strength,intensity);
          }
        }else if(mode==3||mode==4){
          if(mirrorPass>.5||projectLamps<.5)discard;
          float range=tex.y;
          float radius=mode==3?.24+2.22*range:.19+1.51*range;
          vec2 spot=vec2((abs(tex.x)-.55-.20*range)/radius,range);
          float penumbra=1.-smoothstep(.24,1.,length(spot));
          vec2 pair=mode==3?lampHealth.xy:lampHealth.zw;
          strength=penumbra*smoothstep(0.,.153,range)*(1.-.49*range)
            *mix(pair.y,pair.x,smoothstep(-.33,.33,tex.x));
          if(mode==3){
            color=vec3(.844,.934,1.);
            float lens=1.-smoothstep(.018,.077,abs(spot.x));
            strength*=lamps.x*(.07+.43*night+.19*dusk)*(.93+.21*lens+.19*wetness);
          }else{
            color=vec3(1.,.096,.035);
            strength*=lamps.y*(.058+.269*night+.136*dusk)*(1.+.38*wetness);
          }
          if(artStyle==6.||artStyle==7.){
            vec3 warm=mode==3?vec3(1.,.904,.734):vec3(.972,.187,.093);
            float cut=1.-smoothstep(.574,.761,length(spot));
            strength*=1.+(.353*cut-.174)*artMix;
            color=mix(color,warm,artMix);
          }
        }else{
          float glow=pow(max(0.,1.-length(tex)),2.58);
          float star=max(0.,1.-abs(tex.y)*35.)*(1.-abs(tex.x));
          float amount=mode==5?lamps.x:mode==6?lamps.z:mode==8?lamps.y*.61:lamps.w;
          if(mode==5)amount*=carLocal.x>0.?lampHealth.x:lampHealth.y;
          if(mode==8)amount*=carLocal.x>0.?lampHealth.z:lampHealth.w;
          color=mode==5?vec3(.856,.96,1.):mode==7?vec3(.32,.72,1.):vec3(1.,.19,.13);
          if(artStyle==6.){
            vec3 pearl=mode==5?vec3(1.,.928,.786):mode==7?vec3(.607,.741,1.):vec3(1.,.282,.157);
            color=mix(color,pearl,artMix);
            float gem=1.-smoothstep(.133,.211,abs(tex.x)*.787+abs(tex.y)*1.47);
            glow=mix(glow,.671*glow+.459*gem,artMix);
          }else if(artStyle==7.){
            vec3 mark=mode==5?vec3(.994,.929,.758):mode==7?vec3(.481,.598,.673):vec3(.907,.136,.066);
            float tip=1.-smoothstep(.106,.171,abs(tex.y+.12*tex.x)+.221*tex.x*tex.x);
            color=mix(color,mark,artMix);
            glow=mix(glow,.422*glow+.557*tip,artMix);
          }
          strength=(glow+.2*star)*amount*(.65+.44*night)*max(0.,dot(n,ray));
          strength*=1.+artMix*(artGlow-.5)*.724;
        }
        if(strength<.002)discard;
        gl_FragColor=vec4(color,min(strength,.94));
      }`
  })
  mat.forceSinglePass=true
  return mat
}
function pools(fx:Build,c:Car,id?:Model){
  const {L,B,W,mini,patrol}=c
  const strip=(id:number,w:number,z:number,end:number,y:number,lo:number,hi:number)=>{
    fx.quad([-w,y,z],[w,y,z],[w,y,end],[-w,y,end],0xffffff,id,[[-w,lo],[w,lo],[w,hi],[-w,hi]])
  }
  strip(glass.ground,W+.36,-L-.37,L+.37,.022,-L-.37,L+.37)
  strip(glass.spill,2.51,L-.19,L+15.1,.047,0,1)
  strip(glass.stop,1.73,-L+.09,-L-1.45,.044,0,1)
  const halo=(x:number,y:number,z:number,t:number,id:number,dir=1)=>{
    const u=t*dir
    fx.quad([x-u,y-t,z],[x+u,y-t,z],[x+u,y+t,z],[x-u,y+t,z],0xffffff,id,[[-1,-1],[1,-1],[1,1],[-1,1]])
  }
  const custom=lampsFor(c,id)
  for(const s of sides){
    halo(s*(custom?.x??(mini?.477:.565)),custom?.y??(mini?.611:.55),custom?.z??B+(mini?.118:.074),.411,glass.head)
    halo(s*(custom?.x??(mini?.493:.55)),custom?.tail??(mini?.602:.649),-B-.073,.299,glass.tail,-1)
    if(patrol)for(const dir of sides)halo(s*.362,id?roofHeight(c,id)+.18:1.593,
      (id?beaconZ(id):-.516)+.122*dir,.48,s>0?glass.red:glass.blue,dir)
  }
}

const dialSweep=2.105
// A fixed face and a row of digit sprites share one texture. Changing speed
// moves the needle and the UVs of four quads, never a canvas upload.
function instruments(c:Car){
  const canvas=document.createElement('canvas')
  canvas.width=1536;canvas.height=1280
  const ctx=canvas.getContext('2d')!,mint=c.mini?'#97e7db':'#95dbfa',warm='#ffb45e'
  const scale=1536/.36
  const text=(value:string,x:number,y:number,size:number,color:string,weight=600)=>{
    ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.font=weight+' '+size+'px Arial, sans-serif'
    ctx.fillText(value,x,y)
  }
  const arc=(r:number,a:number,b:number,w:number,color:string)=>{
    ctx.lineWidth=w;ctx.beginPath();ctx.arc(0,0,r,a-Math.PI/2,b-Math.PI/2)
    ctx.strokeStyle=color;ctx.stroke()
  }
  for(const [x,r]of [[-.082,.0775],[.087,.0625]]){
    ctx.save()
    ctx.translate(768+x*scale,384)
    const radius=r*scale,gradient=ctx.createLinearGradient(0,-radius,0,radius)
    gradient.addColorStop(0,'#273747');gradient.addColorStop(.43,'#101c26');gradient.addColorStop(1,'#0d131e')
    ctx.fillStyle=gradient;ctx.beginPath();ctx.arc(0,0,radius,0,TAU);ctx.fill()
    arc(radius-7,0,TAU,4,'#355362')
    if(x<0){
      arc(307,-dialSweep,dialSweep*2/3-.012,6,mint);arc(307,dialSweep*2/3+.012,dialSweep,7,warm)
      arc(183,-dialSweep,dialSweep,3,'#435263')
      for(let i=0;i<=60;i++){
        const a=dialSweep*(i/30-1),major=i%10===0,half=i%5===0
        const length=major?41:half?30:16
        ctx.save();ctx.rotate(a)
        ctx.fillStyle=i>=50?warm:half?'#effdff':'#8aafbd'
        const w=major?12:half?8:5
        ctx.fillRect(-w/2,-299,w,length)
        ctx.restore()
        if(major)text(String(i*(c.mini?2:3)),209*Math.sin(a),-219*Math.cos(a),52,i>=50?warm:'#f6fdff')
      }
      text('km/h',0,118,44,'#d7e5e8')
      text(c.mini?'L-02':c.patrol?'P-06':'H-04',0,186,33,mint)
      for(const s of sides)for(let i=0;i<3;i++)ctx.fillRect(s*(84+16*i),179,7,16)
    }else{
      arc(232,-2.41,2.41,5,'#517483')
      for(let i=0;i<32;i++){
        const a=-2.39+i*.15
        arc(244,a,a+.097,11,i<25?mint:'#526373')
      }
      text('km/h',0,115,42,mint)
      text(c.patrol?'PATROL':c.mini?'LOTUS':'TOUR',0,-161,31,'#9fb7c8')
      ctx.fillStyle='#30535c'
      ctx.fillRect(-156,-101,312,3);ctx.fillRect(-94,165,188,3)
    }
    ctx.restore()
  }
  for(let i=0;i<12;i++){
    const label=i===10?'D':i===11?'R':String(i)
    text(label,i*128+64,904,152,i===11?warm:i===10?mint:'#f1fdff',700)
  }
  // Reuse the digit atlas for the indicators. Top strip holds the dim
  // symbols and bottom strip the illuminated versions, switched by UVs.
  for(let i=0;i<5;i++)for(const on of [0,1]){
    ctx.save()
    ctx.translate(128+256*i,1088+128*on)
    const color=on?['#71ffc3','#71ffc3','#ff6654','#78ceff',warm][i]:'#364958'
    ctx.fillStyle=ctx.strokeStyle=color;ctx.lineWidth=8;ctx.lineCap='round'
    if(i<2){
      if(i)ctx.scale(-1,1)
      ctx.beginPath();ctx.moveTo(-63,0);ctx.lineTo(-8,-43);ctx.lineTo(-8,-17)
      ctx.lineTo(59,-17);ctx.lineTo(59,17);ctx.lineTo(-8,17);ctx.lineTo(-8,43);ctx.fill()
    }else if(i===2){
      arc(38,0,TAU,7,color)
      for(const s of sides)arc(54,s*Math.PI/2-.665,s*Math.PI/2+.665,7,color)
      text('!',0,3,63,color,700)
    }else if(i===3){
      ctx.beginPath();ctx.moveTo(0,-35);ctx.lineTo(0,35);ctx.bezierCurveTo(81,35,81,-35,0,-35);ctx.stroke()
      for(const h of [-24,0,24]){
        ctx.beginPath();ctx.moveTo(-16,h);ctx.lineTo(-57,h+9);ctx.stroke()
      }
    }else{
      ctx.beginPath();ctx.moveTo(0,-48);ctx.lineTo(-54,40);ctx.lineTo(54,40);ctx.closePath();ctx.stroke()
      text('!',0,11,54,color,700)
    }
    ctx.restore()
  }
  const texture=new T.CanvasTexture(canvas)
  texture.anisotropy=4
  const material=new T.MeshBasicMaterial({map:texture,alphaTest:.28,toneMapped:false})
  const positions:number[]=[],indices:number[]=[],coords:number[]=[]
  const tile=(x:number,y:number,w:number,h:number,z:number)=>{
    const i=positions.length/3
    positions.push(x-w/2,y-h/2,z,x+w/2,y-h/2,z,x-w/2,y+h/2,z,x+w/2,y+h/2,z)
    indices.push(i,i+1,i+2,i+2,i+1,i+3)
  }
  tile(0,0,.36,.18,.0063)
  coords.push(0,.4,1,.4,0,1,1,1)
  for(let i=0;i<3;i++)tile(.087+(i-1)*.024,.003,.036,.070,.007)
  tile(.0105,.034,.018,.035,.007)
  for(const [x,y] of [[-.012,-.059],[.033,-.059],[.0105,-.036],[.0105,.005],[.0105,-.015]])
    tile(x,y,.03,.016,.007)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  const uv=new T.Float32BufferAttribute([...coords,...new Array(72).fill(0)],2)
  geometry.setAttribute('uv',uv);geometry.setIndex(indices)
  let last=-1
  const update=(kmh:number,reverse:boolean,signals:number)=>{
    const code=kmh+(reverse?1000:0)+signals*2000
    if(last===code)return
    last=code
    for(let i=0;i<4;i++){
      const digit=i===3?reverse?11:10:Math.floor(kmh/(i===0?100:i===1?10:1))%10
      const a=digit/12,b=(digit+1)/12,k=i*4+4
      uv.setXY(k,a,.2);uv.setXY(k+1,b,.2);uv.setXY(k+2,a,.4);uv.setXY(k+3,b,.4)
    }
    for(let i=0;i<5;i++){
      const a=i/6,b=(i+1)/6,k=20+i*4,h=signals&(1<<i)?0:.1
      uv.setXY(k,a,h);uv.setXY(k+1,b,h);uv.setXY(k+2,a,h+.1);uv.setXY(k+3,b,h+.1)
    }
    uv.needsUpdate=true
  }
  return {geometry,material,update}
}

const grips=new WeakMap<City,Map<boolean,T.BufferGeometry>>()
function leather(city:City,c:Car){
  let shapes=grips.get(city)
  if(!shapes)grips.set(city,shapes=new Map())
  let geo=shapes.get(c.mini)
  if(!geo)shapes.set(c.mini,geo=assembly(city,g=>leatherWheel(g,c)))
  return geo
}
function driverCabin(city:City,c:Car){
  const frame=new T.Group(),cluster=new T.Group(),mat=city.studio.scenery
  frame.name='驾驶席精细内饰';frame.add(cluster)
  cluster.position.set(c.seat.x+.006,c.mini?.91:.903,c.front-.251)
  cluster.rotation.set(-.291,Math.PI,0,'YXZ')
  const dials=instruments(c)
  attach(cluster,assembly(city,g=>instrumentCase(g,c)),mat,'仪表罩和拨杆')
  attach(cluster,dials.geometry,dials.material,'时速表和挡位显示')
  const needle=attach(cluster,assembly(city,g=>{
    g.quad([-.0021,-.015,0],[.0021,-.015,0],[.001,.067,0],[-.001,.067,0],0xff6033,K.spark)
    g.quad([-.0009,.011,.0004],[.0009,.011,.0004],[.0006,.064,.0004],[-.0006,.064,.0004],0xffcc80,K.spark)
    disk(g,0,0,.001,.009,.002,ink,K.rubber,24)
    ring(g,0,0,.001,.008,.006,steel,K.car,24,.001)
    disk(g,0,0,.002,.004,.001,graphite,K.car,20)
  }),mat,'车速指针')
  needle.position.set(-.082,0,.0085)
  let marker=0
  const fascia=attach(frame,assembly(city,g=>{
    const top=g.at(0,.825,c.front-.123,Math.PI)
    const leather=c.mini?0x654c3c:0x344254
    for(let j=0;j<2;j++){
      const offset=j===0?-.021:.051
      top.box(0,.0002,offset,c.W*1.635,.0017,.004,leather,K.cloth)
      for(let i=-48;i<=48;i++)top.box(i*.013,.002,offset,.007,.0004,.0015,0xb8ada0)
    }
    for(const x of [-c.W*.71,c.W*.71,.013]){
      top.bevel(x,0,-.014,.136,.007,.05,c.mini?0xa28258:steel,K.car,.003)
      top.bevel(x,.005,-.014,.132,.003,.046,ink,K.rubber,.0013)
      for(let j=-2;j<=2;j++){
        const z=-.014+.008*j
        top.quad([x-.06,.0084,z-.003],[x-.06,.0102,z+.001],[x+.06,.0102,z+.001],[x+.06,.0084,z-.003],j===0?steel:graphite,K.car)
      }
      for(const s of sides)top.bevel(x+s*.053,.009,-.014,.004,.003,.045,alloy,K.car,.001)
    }
    const dash=g.at(0,.825,c.front-.192,Math.PI)
    dash.bevel(.13,-.011,0,.578,.013,.031,ink,K.rubber,.005)
    for(let i=0;i<34;i++)dash.box(-.114+.015*i,.0005,0,.008,.003,.021,graphite)
    const panel=g.at(c.W*-.397,.801,c.front-.191,Math.PI)
    for(const s of sides){
      panel.bevel(0,.003+s*.01,0,.386,.003,.017,s===1?leather:graphite,K.car,.001)
    }
    for(let j=0;j<4;j++)panel.box(.146-.017*j,-.004,.009,.008,.013,.003,j===0?0xf1ae42:steel,K.car)
    marker=routeDisplay(g,c,city)
  }),mat,'除雾格栅与饰面')
  const wheel=leather(city,c),cursor=movingCursor(fascia.geometry,marker)
  const setSpeed=(v:number,signals:number)=>{
    const speed=min(999,abs(v)*3.6)
    needle.rotation.z=dialSweep*(1-min(speed/(c.mini?60:90),2))
    dials.update(Math.round(speed),v<-.11,signals)
  }
  return {frame,wheel,setSpeed,cursor,cluster,fascia}
}
const cabins=new WeakMap<City,Map<CarKind,ReturnType<typeof driverCabin>>>()
function useCabin(city:City,kind:CarKind,c:Car){
  let cache=cabins.get(city)
  if(!cache)cabins.set(city,cache=new Map())
  let detail=cache.get(kind)
  if(!detail)cache.set(kind,detail=driverCabin(city,c))
  return detail
}

export function makeCar(city:City,kind:CarKind,tone:number,id?:Model){
  const c=coachSize(kind,tone,id)
  if(id&&!c.patrol){c.tone=tone;c.trim=models[id].trim}
  if(c.patrol&&id)c.height=roofHeight(c,id)+.235
  const root=new T.Group(),near=new T.Group(),body=new T.Group(),lod=new T.LOD()
  const data=root.userData
  data.originalTone=c.tone;data.originalTrim=c.trim
  data.passengerFrame=()=>body
  const dims=data.wheelDims={track:c.track,radius:c.R,tread:c.tread}
  data.doorless=doorless(id)
  if(id==='kart')data.exhaust={x:.298,y:.259,z:-.968}
  if(id==='dozer')data.exhaust={x:.501,y:2.054,z:-1.35,single:true}
  if(id==='monster')data.exhaust={x:.487,y:.782,z:-c.B-.06}
  if(id){
    data.model=id;data.modelSpec=models[id].spec
    data.customLamps=lampsFor(c,id)
    data.cabY=c.seat.y-.23;data.cabZ=c.seat.z-.02;data.cabWidth=c.W-.9
    data.mirrorZ=id==='taxi'?0:tipOf(c,id)-.281
  }
  root.name=id?models[id].name:c.mini?'莲铃 · 双座敞篷':c.patrol?'学园巡逻 · 海棠':'海棠 · 四门轿车'
  root.add(lod);near.add(body)
  const mat=city.studio.scenery
  const wear=new VehicleWear(2*c.W,2*c.L,c.front-.131,data.customLamps,c.mini||id==='sports'||data.doorless,
    c.rear,c.seat.z-.278,id==='suv'||id==='rally'?2:id==='bus'?5:1),finish=coachFinish(mat,c,wear)
  const pieces=commonParts(city,kind,id),palette=Object.values(paintFamily(c))
  const shell=paintedCopy(pieces.shell,palette),low=paintedCopy(pieces.low,palette)
  const panels=attach(body,shell,finish.material(shell),'车身与内饰',true)
  // The distant mesh has no animated trim. Its undamaged paint and lights
  // use the standard city shader. Allocate a private finish only if needed.
  let farPaint=compact?undefined:finish.material(low,0,0,1)
  const distant=attach(lod,low,farPaint??mat,'远景车身',true)
  const lodRange=()=>city.studio.quality===0?57:city.studio.quality===1?96:compact?160:192
  lod.addLevel(near,0);lod.addLevel(distant,lodRange(),.135)
  distant.visible=false
  const lights=channels(shell,pieces.shell.spans,wear),farLights=channels(low,pieces.low.spans,wear),states=new Uint32Array(lightCount)
  const glow=reflection(city,c,root,wear,finish)
  const glassMesh=attach(body,pieces.glass,glow,'风挡与车灯')
  city.studio.prepareEffect?.('car-glass',glassMesh)
  // These local transforms are permanently identity. Parent world matrices
  // still propagate normally, including body roll and the wet reflection.
  lod.matrixAutoUpdate=near.matrixAutoUpdate=panels.matrixAutoUpdate=false
  distant.matrixAutoUpdate=glassMesh.matrixAutoUpdate=false
  glassMesh.renderOrder=3
  const wheelRigs:{mesh:T.Mesh;axle:number;side:number}[]=[]
  for(const axle of sides)for(const side of sides){
    const mesh=attach(near,pieces.wheel,mat,axle===1?'前轮':'后轮',true)
    mesh.position.set(c.track*side,c.R,c.A*axle)
    mesh.scale.x=side
    wheelRigs.push({mesh,axle,side})
  }
  const handwheel=attach(body,pieces.steering,mat,'方向盘')
  if(pieces.street)trafficDetail(lod,root,city.studio.camera,wheelRigs,handwheel,pieces,pieces.street,city.studio)
  handwheel.position.set(c.seat.x+.006,c.seat.y+.585,c.seat.z+.393)
  const doors=pieces.doors.map(({side,panel})=>{
    const geo=paintedCopy(panel,palette)
    const mesh=attach(body,geo,finish.material(geo,side*pivot(c),hinge(c)),side>0?'驾驶侧车门':'副驾侧车门',true)
    mesh.position.set(side*pivot(c),0,hinge(c))
    return {mesh,side}
  })
  const passenger=doorMechanism(city,c,root,body,doors,wear)
  const gate=pieces.gate?attach(body,paintedCopy(pieces.gate,palette),mat,'后栏板',true):undefined
  if(gate)gate.position.set(0,.884,-2.612)
  const crawler=id==='dozer'
  const actuator=pieces.actuator?attach(body,paintedCopy(pieces.actuator,palette),mat,crawler?'液压铲斗':'主动尾翼',true):undefined
  const dent=actuator&&clipTrim(actuator.geometry)
  const {tracks,axles}=pieces
  const frame=tracks?attach(near,paintedCopy(tracks.carrier,palette),mat,'履带底架',true):undefined
  const belts=tracks?sides.map(side=>{
    const lower=attach(near,tracks.pads,mat,'下行履带'),upper=attach(near,tracks.pads,mat,'上行履带')
    lower.position.set(side*c.track,.048,0)
    lower.scale.y=-1
    upper.position.set(side*c.track,c.R*2-.051,0)
    return {side,upper,lower,travel:0}
  }):undefined
  const suspension=axles?sides.map((direction,index)=>{
    const shaft=attach(near,axles.shaft,mat,direction<0?'后桥':'前桥',true)
    shaft.position.set(0,c.R,direction*c.A)
    const coils=sides.map(side=>{
      const strut=attach(near,axles.coil,mat,'螺旋弹簧',true)
      strut.position.set(side*.609,c.R,direction*c.A)
      return strut
    })
    return {shaft,coils,left:wheelRigs[index*2].mesh,right:wheelRigs[index*2+1].mesh}
  }):undefined
  let lift=0,oldYaw=0,differential=0,rearSpin=0,rearDiff=0
  if(actuator&&crawler)actuator.position.set(0,.641,.477)
  let paintTone=c.tone,paintTrim=c.trim
  if(!c.patrol)data.respray=(tone=c.tone,trim=c.trim)=>{
    if(paintTone===tone&&paintTrim===trim)return
    paintTone=tone;paintTrim=trim
    const colors=Object.values(paintFamily({...c,tone,trim}))
    const apply=(geo:T.BufferGeometry,piece:ReturnType<typeof indexPaint>)=>{
      const attr=geo.getAttribute('paint') as T.BufferAttribute
      pigments(piece.slots,attr.array as Uint8Array,colors)
      attr.clearUpdateRanges()
      attr.addUpdateRange(0,attr.array.length)
      attr.needsUpdate=true
    }
    apply(shell,pieces.shell);apply(low,pieces.low)
    for(let i=0;i<doors.length;i++)apply(doors[i].mesh.geometry,pieces.doors[i].panel)
    if(gate&&pieces.gate)apply(gate.geometry,pieces.gate)
    if(actuator&&pieces.actuator)apply(actuator.geometry,pieces.actuator)
    if(frame&&tracks)apply(frame.geometry,tracks.carrier)
  }
  const seat=c.seat.clone()
  let cabin:ReturnType<typeof driverCabin>|undefined
  let exposed:T.Mesh|undefined
  let scorchedParts:T.Material|undefined
  let spin=0,pitch=0,roll=0,oldSpeed=0,accel=0,bob=0,oldFlags=-1,wipe=0,phase=0,gear=0
  let resting=-1
  const contact=new T.Vector4()
  const resetPose=(speed:number)=>{
    resting=-1
    spin=pitch=roll=accel=bob=differential=rearSpin=rearDiff=0
    oldYaw=root.rotation.y
    if(belts)for(const belt of belts)belt.travel=belt.upper.position.z=belt.lower.position.z=0
    oldSpeed=speed;gear=speed<-.11?1:0
    body.position.y=wear.rideHeight;body.rotation.set(0,0,0)
    seat.copy(c.seat).add(body.position)
    passenger(0,false)
    for(const {mesh,side} of wheelRigs){
      mesh.position.setX(dims.track*side);mesh.position.y=c.R;mesh.rotation.set(0,0,0)
    }
    finish.hubs(wheelRigs,body,dims.track)
  }
  const update:CarRig['update']=(dt,speed,steer,brake,lightsOn,clock,occupied)=>{
    // Power is independent of the evacuation animation. The occupant may
    // still be leaving after the controls, display and lamps have gone dark.
    const disabled=wear.disabled,powered=occupied&&!disabled
    if(gate){
      const current=gate.rotation.x,target=data.gateOpen?-2.925:0
      if(current!==target){
        const next=damp(current,target,9,dt)
        gate.rotation.x=next===current&&dt>0?target:next
      }
    }
    if(data.operate)data.operate(dt,disabled)
    if(actuator){
      const target=crawler?+!!data.bladeRaised:+!!(data.aero||brake&&speed>4||speed>25)
      if(lift!==target){
        lift=damp(lift,target,crawler?5.8:8,dt)
        if(abs(lift-target)<.001)lift=target
      }
      if(crawler){
        actuator.rotation.x=-.416*lift
        dent?.(wear.lost)
        // Opposed track travel comes from actual yaw, including a pivot
        // at zero ground speed. A teleport or rollover does not spin them.
        const turn=dt>0&&!data.airborne?clamp(angle(root.rotation.y-oldYaw),-dt*4,dt*4)*c.track:0
        oldYaw=root.rotation.y
        if(belts&&(speed||turn)){
          differential=(differential+turn/c.R)%TAU
          for(const belt of belts){
            belt.travel=(belt.travel+speed*dt-belt.side*turn)%beltPitch
            belt.lower.position.z=-belt.travel
            belt.upper.position.z=belt.travel
          }
        }
      }else{
        actuator.position.set(0,.816+.203*lift+(data.aeroHeight??0),-c.B+.174)
        actuator.rotation.x=.238*lift
      }
    }
    wear.advance(dt)
    const both=data.indicator===2||data.tethered||data.flashUntil>clock
    const blink=clock%.72<.348&&!disabled&&(powered||both)
    lod.levels[1].distance=data.player||data.doorOpen||data.driverDoorOpen?1e6:lodRange()
    const parked=dt>0&&!occupied&&!disabled&&!speed&&!steer&&!lightsOn&&!brake&&!data.player&&
      !data.airborne&&!data.doorOpen&&!data.driverDoorOpen&&!data.driverExit&&!wear.pulse.w&&
      !(wear.load.w&&(wear.load.x||wear.load.y||wear.load.z))
    // Do not stop the physical simulation, window motors, gate, pulse clock,
    // hazard flash or damage updates. Only reuse a fully settled empty pose.
    const contacts=wear.wheels
    // Settle the cabin over the bent corner, keeping tyre contact and
    // the physical road normal independent of cosmetic sag.
    const d=wear.bogies,bent=wear.strut&&!data.airborne
    const restY=wear.rideHeight-(bent?.006*(d[0]+d[1]+d[2]+d[3]):0)
    glow.uniforms.neon.value.w=disabled?0:data.neonOn??0
    glow.uniforms.extent.value.z=dims.track
    if(parked&&resting===wear.revision&&oldFlags===(blink?24:0)&&abs(body.position.y-restY)<1e-8&&
       wheelRigs[1].mesh.position.x===dims.track&&
       contact.x===contacts[0]&&contact.y===contacts[1]&&contact.z===contacts[2]&&contact.w===contacts[3])return
    resting=-1
    if(powered&&data.beam)lightsOn=data.beam!==1
    const v=abs(speed),driverVisible=occupied&&!wear.wrecked&&root.userData.player===false
    if(disabled){
      lightsOn=brake=false
      phase=wipe=0
    }
    const rain=city.studio.u.rain?.value??0
    const mode=data.wiper??0
    const wiping=powered&&!data.doorless&&(mode===0?rain>.095:mode!==1)
    // A light shower changes the interval between sweeps. Blades finish
    // the whole arc and park against the lower seal when rain stops.
    wipe=damp(wipe,wiping?1:0,wiping?8:1.8,dt)
    if(wiping)phase=(phase+dt*(mode===3?1.93:1))%(mode?1.18:1.18+3.7*max(0,.91-rain))
    else if(phase>0)phase=phase+dt>=1.18?0:phase+dt
    const wiper=.586*(1-Math.cos(TAU*min(1,phase/1.18)))
    glow.uniforms.wipe.value.set(wiper,wipe)
    glow.uniforms.projectLamps.value=root.userData.airborne?-1:disabled||root.userData.player&&typeof city.studio.setVehicleLighting==='function'?0:1
    const spec=data.tuned??data.modelSpec
    const front=Math.tan(clamp(steer,-1,1)*(spec?.lock??(c.mini?.663:c.patrol?.609:.578)))/(1+(v/(spec?.turn??(c.mini?7.8:c.patrol?9.5:9.1)))**2)
    if(dt>0){
      accel=damp(accel,clamp((speed-oldSpeed)/max(.009,dt),-19,19),13,dt)
      oldSpeed=speed
    }
    const load=wear.load
    const accelerationLean=load.w?load.x:clamp(-accel*.00133,-.016,.026)
    const lateral=load.w?load.y:clamp(v*v*front*.002/(c.A*2),-.029,.029)
    pitch=damp(pitch,accelerationLean,10,dt)
    roll=damp(roll,lateral,8,dt)
    // Suspension movement follows the load and actual road contact, never
    // a periodic displacement while travelling on level paving.
    bob=damp(bob,occupied?-.007:0,12,dt)
    // Limit combined dive and outward roll by the available wheel travel.
    const dive=pitch+wear.pulse.x+(bent?.008*(d[2]+d[3]-d[0]-d[1]):0)
    const lean=roll+wear.pulse.y+(bent?.014*(d[0]+d[2]-d[1]-d[3]):0)
    // Inside suspension extends after the outside spring starts to load.
    // Retain the wheel-arch limit below and keep all contact points down.
    const extension=crawler?0:min(.029,max(0,abs(roll)*dims.track*.61-.007))
    const bounce=bob+wear.pulse.z+restY+extension+(load.w?load.z:0)
    if(data.swing)data.swing(dt,dive,lean,disabled)
    gear=damp(gear,speed<-.11?1:0,14,dt)
    // Register the distant panels before processing the first dent, so
    // both distances show the same damage on the very same frame.
    if(compact&&!farPaint&&wear.revision>0)farPaint=finish.material(low,0,0,1)
    const damageChanged=finish.update(wiper,gear,dive,lean)
    if(damageChanged){
      if(compact)distant.material=farPaint&&(wear.integrity<1||wear.scars.length)?farPaint:mat
      // The four tyres and the steering wheel normally use the shared city
      // material. Only a disabled vehicle needs a private soot treatment.
      if(disabled&&!scorchedParts)scorchedParts=finish.material(pieces.wheel,0,0,2)
      const parts=disabled&&scorchedParts?scorchedParts:mat
      if(wear.hoodGone&&id!=='kart'&&!exposed)exposed=attach(body,pieces.motor(),parts,'机舱管线与散热器')
      if(exposed){exposed.visible=wear.hoodGone;exposed.material=parts}
      for(const {mesh} of wheelRigs)mesh.material=parts
      handwheel.material=parts
    }
    const limit=clamp((c.arch-c.R-.006+bounce)/max(.001,abs(dive)*c.A+abs(lean)*c.W),0,1)
    body.position.y=bounce;body.rotation.set(dive*limit,0,lean*limit)
    seat.copy(c.seat).applyQuaternion(body.quaternion).add(body.position)
    handwheel.rotation.set(.092,0,-steer*.719,'XYZ')
    passenger(clock,driverVisible,dt,steer,speed)
    for(const {mesh,side} of doors){
      mesh.visible=!wear.doorGone(side)
      if(!mesh.visible)mesh.rotation.y=0
    }
    const signal=data.player?data.indicator||steer:data.trafficBlink??steer
    const left=blink&&(both||signal>.42),right=blink&&(both||signal<-.42),back=speed<-.11&&!disabled
    // No extra mesh or dial update on traffic, parked cars or far views.
    const atWheel=powered&&root.userData.player&&city.studio.camera.position.distanceToSquared(root.position)<(id==='bus'?11.2:5.76)
    if(atWheel&&!data.doorless){
      if(!cabin){
        cabin=useCabin(city,kind,id?dimensions(kind,0):c)
        // The cluster follows the handwheel. The centre stack and vents
        // follow the width of the cabin, not the offset of the driver.
        cabin.frame.position.set(0,data.cabY??0,data.cabZ??0)
        cabin.cluster.position.x=c.seat.x+.006
        cabin.fascia.scale.x=id?c.W/.9:1
        body.add(cabin.frame)
        handwheel.geometry=cabin.wheel
      }
      cabin.cursor(root)
      const lamps=wear.lamps
      const warning=!!wear.flat||wear.integrity<.47||wear.strut>.45||wear.engine>.45||min(lamps.x,lamps.y,lamps.z,lamps.w)<.65
      cabin.setSpeed(speed,+left+2*(+right)+4*(+brake)+8*(+lightsOn)+16*(+warning))
    }else if(data.doorless)handwheel.geometry=atWheel?leather(city,c):pieces.steering
    else if(cabin){
      if(cabin.frame.parent===body)body.remove(cabin.frame)
      handwheel.geometry=pieces.steering
      cabin=undefined
    }
    const advance=dt*speed/c.R
    spin=(spin+advance)%TAU
    if(!crawler){
      // Wheel travel differs across the track in a bend. A handbrake
      // slide locks the rear tyres while the front pair keep rolling.
      const turn=dt>0&&!data.airborne&&v>.08?clamp(angle(root.rotation.y-oldYaw),-dt*3,dt*3)*dims.track/c.R:0
      oldYaw=root.rotation.y
      const rolling=1-(data.rearLock??0)
      differential=(differential+turn)%TAU
      rearSpin=(rearSpin+advance*rolling)%TAU
      rearDiff=(rearDiff+turn*rolling)%TAU
    }
    let still=parked&&!phase&&max(abs(pitch),abs(roll),abs(accel),abs(bob),abs(gear),abs(wipe))<=Number.EPSILON
    for(const {mesh,axle,side}of wheelRigs){
      // Ackermann geometry gives the inside wheel the tighter turning radius.
      const angle=axle===1&&!crawler?Math.atan(front/(1-front*side*dims.track/(2*c.A))):0
      const i=(axle>0?2:0)+(side>0?1:0),target=wear.wheels[i]
      const rear=!crawler&&axle<0
      const camber=crawler?0:roll*limit*(rear?.11:.23)
      mesh.rotation.set(rear?rearSpin-side*rearDiff:spin-side*differential,angle+side*.031*d[i],side*.076*d[i]-camber,'YZX')
      mesh.scale.y=mesh.scale.z=wear.tireScale(i)
      mesh.position.x=side*dims.track
      const travel=c.arch-c.R-.005+bounce+limit*(lean*dims.track*side-dive*c.A*axle)
      const y=mesh.position.y
      mesh.position.y=min(c.R+travel,damp(y,c.R+target,35,dt))
      if(y!==mesh.position.y||wear.flat&(1<<i)&&mesh.scale.y>.691)still=false
    }
    if(!suspension&&!crawler)finish.hubs(wheelRigs,body,dims.track)
    if(suspension)for(const {shaft,coils,left,right} of suspension){
      const mid=(left.position.y+right.position.y)*.5
      const slope=(right.position.y-left.position.y)/(2*dims.track)
      shaft.position.y=mid
      shaft.rotation.z=Math.atan(slope)
      for(const part of coils){
        const p=part.position
        p.y=mid+slope*p.x
        const high=1.098+bounce+limit*(lean*p.x-dive*p.z)
        part.scale.y=clamp((high-p.y)/.487,.38,1.64)
      }
    }
    if(still){
      resting=wear.revision
      contact.set(contacts[0],contacts[1],contacts[2],contacts[3])
    }
    const flashing=c.patrol&&powered&&!data.offDuty
    const red=flashing&&(clock+(data.lightOffset??0))%.688<.344,blue=flashing&&!red
    glow.uniforms.beamLength.value=root.userData.player?12.2+min(2.8,v*.16):6.1
    const level=powered?1+Math.round((meterTicks-1)*min(1,v/(spec?.top??(c.mini?20.4:c.patrol?26.5:25.4)))):0
    const flags=+lightsOn+2*(+brake)+4*(+back)+8*(+left)+16*(+right)+32*(+red)+64*(+blue)+128*(+powered)+256*level
    if(flags===oldFlags&&!damageChanged)return
    oldFlags=flags
    states[0]=lightsOn?lit|0xe2f5ff:dull|0x8da5b3
    states[1]=brake?lit|0xff4140:lightsOn?lit|0xd82537:dull|0xa12a41
    states[2]=brake?lit|0xff947b:lightsOn?lit|0xef3338:dull|0xd53a47
    states[3]=back?lit|0xffffef:dull|0xdbe5ed
    states[4]=left?lit|0xffd044:dull|0xdc872b
    states[5]=right?lit|0xffd044:dull|0xdc872b
    states[6]=red?lit|0xff453c:dull|0xaa2042
    states[7]=blue?lit|0x50bfff:dull|0x354889
    states[8]=lightsOn||powered?lit|0xc4f3f9:dull|0x81939c
    states[9]=powered?lit|0x99e5df:dull|0x31464e
    for(let i=0;i<meterTicks;i++)states[bulb.meter-bulb.head+i]=i<level?lit|(i>6?0xff995b:0xa1f1ec):dull|0x506076
    lights(flags,states);farLights(flags&255,states)
    glow.uniforms.lamps.value.set(+lightsOn,brake?1:lightsOn?.28:0,+red,+blue)
  }
  update(0,0,0,false,false,0,false)
  return {root,seat,length:c.L*2,width:c.W*2,height:c.height,update,wear,resetPose}
}
