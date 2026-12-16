import * as T from 'three'
import type { City } from './city'
import { random } from './math'
import { WATER } from './render'
import {catchment,deck,shelter,maxUmbrellas,umbrellaUniforms} from './climate-surfaces'
import type {Substance} from './space'
import {effectStyle} from './effects-style'

// A rolling square of world-space columns. Crossing a cell boundary only
// replaces the far row/column, already faded out, so the rain never follows
// the camera, jumps at a doorway or advances while a photo is composed.
const cell=6,reach=4,grid=2*reach+1,perCell=84
const slots=grid*grid
const response:Record<Substance,number>={
  road:1,paving:1,stone:1,tile:1,wood:2,grass:3,metal:4,sand:5,carpet:0
}
const vertex=`
attribute vec4 column;
attribute vec3 surface;
uniform float rainTime,rain,night,dusk,mirrorPass,viewMode,pixelHeight,density;
uniform float artStyle,artMix;
uniform vec3 precipitation;
uniform vec3 stormWind;
uniform float blackout;
uniform float windStrength,wetness;
uniform int umbrellaCount;
uniform vec4 umbrellas[${maxUmbrellas}];
uniform vec4 playerUmbrella;
uniform vec3 subject;
uniform highp sampler3D irradiance;
varying vec2 uvDrop;
varying vec4 drop;
varying float age;
flat varying int impact;
flat varying int materialID;
float canopy(vec4 cap,vec2 xz,vec2 wind,float h){
  if(cap.y<=h||cap.w<=.01||cap.y>85.)return h;
  vec2 delta=xz-wind*min(5.,cap.y-h)-cap.xz;
  float d2=dot(delta,delta);
  return d2<cap.w*cap.w?max(h,cap.y-.315*sqrt(d2)):h;
}
void main(){
  gl_Position=vec4(2.,2.,2.,1.);
  if(mirrorPass>.5||viewMode>.5)return;
  float seed=abs(column.w);
  if(seed>density)return;
  materialID=int(surface.x+.5);
  vec2 xz=column.xy;
  float floorY=column.z;
  float r=distance(xz,cameraPosition.xz);
  if(r>23.5||floorY>cameraPosition.y+13.)return;
  float key=fract(seed*249.648);
  bool flake=precipitation.z>=1.||(precipitation.z>0.&&fract(seed*97.)<precipitation.z);
  if(flake&&position.z>.1)return;
  float speed=flake?.79+key*.82:5.17+key*2.72;
  float span=20.;
  float fall=fract(seed*13.973)*span-rainTime*speed;
  float offset=cameraPosition.y-7.;
  float y=offset+mod(fall-offset,span);
  float brightness=.63+.37*fract(seed*145.941);
  float opacity=(flake?precipitation.y:precipitation.x)*brightness*(1.-smoothstep(.94*density,density,seed));
  vec2 wind=vec2(.073,.021)*(.35+.73*windStrength)+
    vec2(.021,.009)*windStrength*sin(xz.x*.067+xz.y*.038-rainTime*.61);
  wind+=stormWind.xz*.0126;
  if(flake){
    float phase=seed*164.98+rainTime*(.87+.54*key);
    wind*=1.86;
    xz+=vec2(.22*sin(phase),.15*cos(phase*.91))*smoothstep(0.,2.,y-floorY);
  }
  // A gust may carry the top of a slanted streak metres behind its landing
  // point. Ease the wind inside the lee of the wall instead of killing the
  // outdoor rain when the eye crosses a sill. Leave space for snow sway,
  // the outer corners of the billboard and the leading end of the streak.
  if(surface.z<5.){
    float maxPixel=24.*pixelHeight/max(.01,projectionMatrix[1][1]);
    float edge=flake?.269+max(.062,3.*maxPixel):max(.01,2.18*maxPixel);
    float roomAllowance=max(0.,surface.z-edge);
    wind*=min(1.,roomAllowance*.188*inversesqrt(max(.000001,dot(wind,wind))));
  }
  float cutoff=canopy(playerUmbrella,xz,wind,floorY);
  // Intersect the slanted streak at canopy height, not directly under the
  // end of the drop. A shallow cone follows the profile of an open parasol.
  if(r<22.)for(int i=0;i<${maxUmbrellas};i++){
    if(i>=umbrellaCount)break;
    cutoff=max(cutoff,canopy(umbrellas[i],xz,wind,floorY));
  }
  float pooled=0.;
  vec3 center=vec3(xz.x,y,xz.y);
  uvDrop=position.xy;
  impact=int(position.z+.5);
  age=0.;
  if(impact==0){
    if(y<cutoff+.014)return;
    // The fall meets the sampled roof/ground column. Clamp the horizontal
    // offset high above the street so tall rooflines remain watertight.
    center.xz-=wind*min(5.,y-floorY);
    opacity*=smoothstep(-7.,-4.5,y-cameraPosition.y)*(1.-smoothstep(10.,13.,y-cameraPosition.y));
  }else{
    if(column.w<0.||r>13.||cutoff>floorY)return;
    pooled=materialID==6?1.:smoothstep(.12,.57,wetness)*smoothstep(.18,.78,surface.y-(1.-wetness)*.25);
    if(impact==2&&pooled<.04)return;
    float duration=impact==2?.39+.12*key:.123+.076*key;
    age=mod(floorY-fall,span)/(speed*duration);
    if(age>=1.)return;
    center.y=floorY+(impact==1?.028:.016);
  }
  vec4 view=viewMatrix*vec4(center,1.);
  float z=-view.z;
  if(z<.58||z>24.)return;
  vec2 extent=vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
  vec2 edge=abs(view.xy*extent-z*projectionMatrix[2].xy);
  if(max(edge.x,edge.y)>z+.43)return;
  float dist=distance(center,cameraPosition);
  if(dist>23.5)return;
  vec3 probePos=(center.xzy+vec3(240.,192.,5.25+.49))/vec3(480.,384.,48.);
  vec4 field=textureLod(irradiance,clamp(probePos,0.,1.),0.);
  float sky=probePos.z>1.?1.:smoothstep(.055,.39,field.r);
  opacity*=sky*smoothstep(.79,2.47,dist);
  if(opacity<.002)return;
  vec3 tint=mix(vec3(.844,.928,.966),vec3(.547,.714,.867),night);
  tint=mix(tint,vec3(1.,.87,.645),min(.74,(.23*dusk+field.a*(night+.54*dusk)))*(1.-blackout));
  if(flake){
    impact=3;
    float size=max(.016+key*.026,2.12*pixelHeight*z/extent.y);
    float wobble=.88+.12*sin(rainTime*3.+key*35.);
    view.xy+=position.xy*size*vec2(wobble,1.);
    tint=mix(tint,vec3(.96,.986,1.),.59);
    opacity*=.94*(1.-smoothstep(11.,23.5,dist))*smoothstep(.0,.25,y-cutoff);
  }else if(impact==0){
    float length=(.095+.138*key)*(.72+.38*rain);
    if(artStyle>=6.)length*=1.+artMix*(artStyle==7.?.58:.19);
    // Clip the leading end instead of driving streaks through the floor.
    float yy=max(cutoff+.008,center.y+position.y*length*.5)-center.y;
    vec3 axis=mat3(viewMatrix)*vec3(-wind.x,1.,-wind.y);
    vec2 screenDir=axis.xy+view.xy*(axis.z/z);
    vec2 side=normalize(vec2(-screenDir.y,screenDir.x)+vec2(.00001));
    float pixel=2.*pixelHeight*z/extent.y;
    float width=max(.00226+.0015*key,1.085*pixel);
    if(artStyle>=6.)width*=mix(1.,artStyle==7.?.926:1.14,artMix);
    view.xyz+=axis*yy;
    view.xy+=side*position.x*width;
    float clear=smoothstep(.35,1.35,distance(center,subject+vec3(0.,.93,0.)));
    opacity*=mix(.145,.36,key)*(.28+.72*clear);
    opacity*=(1.-smoothstep(9.,23.5,dist))*min(1.,.53+.0078/width);
  }else if(impact==1){
    float radius=(.042+.043*key)*(.74+.32*rain+.48*pooled);
    if(materialID==3||materialID==5)radius*=.65;
    if(materialID==4)radius*=1.23;
    view.xy+=vec2(position.x,position.y+.89)*radius;
    opacity*=.81*(1.-smoothstep(5.5,13.,dist))*(1.-age*age);
    tint=mix(tint,vec3(.9,.982,1.),.27);
    if(materialID==2)tint*=vec3(1.,.95,.81);
    if(materialID==3)tint*=vec3(.69,.93,.59);
    if(materialID==5)tint*=vec3(.84,.69,.46);
    uvDrop.x*=seed>.5?-1.:1.;
  }else{
    float radius=(.126+.079*key)*(.82+.29*pooled);
    view+=viewMatrix*vec4(position.x*radius,0.,position.y*radius,0.);
    opacity*=pooled*.64*smoothstep(0.,.075,age)*(1.-age)*(1.-smoothstep(6.,13.,dist));
    tint=mix(tint,vec3(.83,.978,1.),.2);
  }
  drop=vec4(tint,opacity);
  gl_Position=projectionMatrix*view;
}`

const fragment=`
${effectStyle}
uniform float night;
varying vec2 uvDrop;
varying vec4 drop;
varying float age;
flat varying int impact;
flat varying int materialID;
float bead(vec2 uv,vec2 velocity,float radius){
  vec2 pt=velocity*age;
  pt.y-=4.88*age*age;
  vec2 d=(uv-pt)*vec2(1.,.8);
  float aa=min(.33,max(fwidth(d.x),fwidth(d.y))*.48);
  return 1.-smoothstep(radius-aa,radius+aa+.018,length(d));
}
void main(){
  vec2 p=uvDrop;
  float shape;
  if(impact==3){
    float r=length(p);
    shape=.64*(1.-smoothstep(.24,.79,r))+.36*(1.-smoothstep(.12,1.,r));
  }else if(impact==0){
    float tail=1.-smoothstep(.27,1.,abs(p.y));
    shape=tail*(1.-smoothstep(.0,.92,abs(p.x)))*(.87-.16*p.y);
  }else if(impact==1){
    p.y+=.89;
    // Three pinprick droplets thrown up by a single impact. Their phases
    // come from the very same falling column as the streak above them.
    float rebound=(materialID==2?.77:materialID==3?.65:materialID==5?.50:1.);
    shape=bead(p,vec2(-1.17,3.82)*rebound,.102);
    shape=max(shape,bead(p,vec2(.82,4.62)*rebound,.082));
    if(materialID==1||materialID==4||materialID==6)
      shape=max(shape,bead(p,vec2(.32,2.42),.126));
    shape=max(shape,(1.-smoothstep(.0,.64,length(p*vec2(.98,1.56))))*(1.-smoothstep(.0,.42,age)));
  }else{
    // A second weaker wave follows the spreading rim on standing water.
    float r=length(p);
    float gap=r-(.06+.86*age);
    float aa=clamp(fwidth(r)*.65,.015,.34);
    shape=1.-smoothstep(.012,.037+aa,abs(gap));
    shape+=.37*(1.-smoothstep(.0,.018+aa,abs(gap+.192)))*smoothstep(.24,.41,age);
    shape*=.69+.26*sin(11.*p.x+4.*p.y);
  }
  vec3 pigment=drop.rgb;
  if(paintFX()){
    bool brush=brushFX();
    float coverage=shape;
    vec3 accent=brush?mix(blackFX,paperFX,night*.83):mix(lilacFX,pearlFX,.55);
    if(impact==0){
      // Narrow trail and distinctly loaded tip. The stroke moves in the
      // slanted rain column, including the clipping underneath umbrellas.
      float pressure=1.-smoothstep(-.63,1.,p.y);
      float side=abs(p.x-.072*p.y);
      float tail=1.-smoothstep(.81,1.,abs(p.y));
      if(brush){
        coverage=(1.-smoothstep(.084,.32+.27*pressure,side))*tail*(.69+.25*pressure);
      }else{
        float body=1.-smoothstep(.219,.624,side);
        coverage=tail*body*(.44+.52*pressure);
        accent=mix(mix(lilacFX,drop.rgb,.54),pearlFX,pressure);
      }
    }else if(impact==1){
      coverage=smoothstep(.085,.68,shape);
      if(!brush)accent=mix(lilacFX,pearlFX,coverage);
    }else if(impact==2){
      float flick=.5+.5*sin(p.x*6.+p.y*3.);
      coverage=shape*(.46+.84*flick);
      if(!brush)accent=mix(lilacFX,pearlFX,flick);
    }else{
      float facet=max(abs(p.x),.54*abs(p.x)+.86*abs(p.y));
      coverage=(1.-smoothstep(.33,.61,facet))+.24*shape;
      accent=brush?mix(paperFX,blackFX,.52*smoothstep(.27,.46,facet)):pearlFX;
    }
    pigment=mix(pigment,accent,artMix);
    shape=mix(shape,coverage,artMix);
  }
  gl_FragColor=vec4(pigment,drop.a*shape);
}`

export class Drizzle{
  private mesh:T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>
  private columns=new T.InstancedBufferAttribute(new Float32Array(slots*perCell*4),4).setUsage(T.DynamicDrawUsage)
  private surfaces=new T.InstancedBufferAttribute(new Float32Array(slots*perCell*3),3).setUsage(T.DynamicDrawUsage)
  private wind={margin:8}
  private occupied=new Int32Array(slots).fill(-1)
  private dirty=new Uint8Array(slots)
  private anchorX=Infinity
  private anchorZ=Infinity
  private clock={value:0}
  private pixel={value:.001}
  private density={value:1}
  private precipitation={value:new T.Vector3()}
  private viewer?:T.Camera
  private beforeDoor=false
  private doorBound=false
  private enabled=false
  private top=new T.Vector4()
  private worldTop=new T.Vector3()
  constructor(private city:City){
    city.studio.doorWeather=this
    // Keep any pending writes if simulation advances twice before a draw.
    this.columns.onUpload(()=>this.dirty.fill(0))
    const geometry=new T.InstancedBufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute([
      -1,-1,0, 1,-1,0, 1,1,0, -1,1,0,
      -1,-1,1, 1,-1,1, 1,1,1, -1,1,1,
      -1,-1,2, 1,-1,2, 1,1,2, -1,1,2
    ],3))
    geometry.setIndex([0,1,2,0,2,3,4,5,6,4,6,7,8,9,10,8,10,11])
    geometry.setAttribute('column',this.columns)
    geometry.setAttribute('surface',this.surfaces)
    geometry.instanceCount=slots*perCell
    const {u}=city.studio
    const material=new T.ShaderMaterial({
      uniforms:{...umbrellaUniforms(city),artMix:u.artMix,artStyle:u.artStyle,rain:u.rain,precipitation:this.precipitation,wetness:u.wetness,windStrength:u.windStrength,night:u.night,dusk:u.dusk,mirrorPass:u.mirrorPass,viewMode:u.viewMode,
        stormWind:u.stormWind,blackout:u.blackout,subject:u.subject,irradiance:u.irradiance,rainTime:this.clock,pixelHeight:this.pixel,density:this.density},
      vertexShader:vertex,fragmentShader:fragment,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true
    })
    this.mesh=new T.Mesh(geometry,material)
    this.mesh.name='檐外细雨'
    this.mesh.visible=false
    this.mesh.frustumCulled=false
    this.mesh.onBeforeRender=(_renderer,_scene,camera)=>{
      geometry.instanceCount=camera===(this.viewer??city.studio.camera)?slots*perCell:0
    }
    this.mesh.renderOrder=14
    city.dynamic.add(this.mesh)
  }
  private fill(i:number,j:number,slot:number){
    const rng=random((Math.imul(i,73856093)^Math.imul(j,19349663)^0xad173a)|0)
    const {space}=this.city
    for(let k=0;k<perCell;k++){
      const x=(i+rng())*cell,z=(j+rng())*cell
      // The separately indexed upper floors share street XZ coordinates.
      // They are not rooftops, even while attached for walking indoors.
      const hit=space.ground(x,z,85,undefined,false)
      const lake=hit.height<=WATER
      let altitude=lake?WATER:deck(hit.body!,hit.height)
      const feature=hit.body?.feature
      const material=lake?6:response[hit.body!.surface]
      let splash=lake||material>0&&(feature==='ground'||feature==='platform'||feature==='roof'||feature==='stairs'||feature==='prop')
      // A slanted drop can start behind an eave even when its theoretical
      // impact would be just outside. Suppress those columns under the lip.
      for(const body of space.near(x,z)){
        if(!body.active||body.top<altitude+.37||body.bottom<altitude-.05||body.bottom>85)continue
        if(body.feature!=='roof'&&body.feature!=='platform'&&body.feature!=='ground')continue
        const travel=Math.min(5,body.top-altitude)
        const a=x-.073*travel,b=z-.021*travel
        if(!body.contains(a,b,.105))continue
        const h=body.height(a,b)
        if(h>altitude+.37){altitude=h;splash=false}
      }
      // Some openable rooms have walk-through walls and separately modelled
      // ceilings. Use the declared, rotated room extent as a final shelter.
      const covered=shelter(this.city,x,z,altitude,this.wind)
      if(covered>altitude){altitude=covered;splash=false}
      const seed=.00001+.99998*rng()
      const id=slot*perCell+k
      this.columns.setXYZW(id,x,z,altitude,splash?seed:-seed)
      this.surfaces.setXYZ(id,material,lake||!splash?0:catchment(this.city,hit.body!,x,z),this.wind.margin)
    }
  }
  // The player may be through the opening while the third-person eye is
  // still outside. Bind precipitation only to the physical street camera.
  beginDoor(eye:T.Camera|undefined,street:T.Matrix4){
    this.doorBound=true
    this.beforeDoor=this.mesh.visible
    this.viewer=eye
    const player=umbrellaUniforms(this.city).playerUmbrella.value
    this.top.copy(player)
    if(eye&&this.enabled){
      if(player.w>0&&player.y>85){
        const p=this.worldTop.set(player.x,player.y,player.z).applyMatrix4(street)
        player.set(p.x,p.y,p.z,player.w)
      }
      this.update(this.clock.value,true)
    }else this.mesh.visible=false
  }
  endDoor(){
    if(!this.doorBound)return
    this.doorBound=false
    this.viewer=undefined
    this.mesh.visible=this.beforeDoor
    umbrellaUniforms(this.city).playerUmbrella.value.copy(this.top)
  }
  update(timeSeconds:number,enabled:boolean){
    const s=this.city.studio
    const rain=s.u.rain.value,snow=s.u.snow.value
    const eye=(this.viewer??s.camera).position
    this.clock.value=timeSeconds
    this.enabled=enabled
    this.mesh.visible=enabled&&eye.y<85&&(rain>.001||snow>.001)
    if(!this.mesh.visible)return
    this.precipitation.value.set(Math.sqrt(rain),Math.sqrt(snow),snow>.001?snow/(snow+rain):0)
    this.pixel.value=1/Math.max(1,s.renderer.domElement.height)
    this.density.value=(s.quality===0?.66:s.quality===1?.84:1)*(.26+.74*Math.min(1,rain+snow))
    this.mesh.geometry.setDrawRange(0,rain>.001?18:6)
    const x=Math.floor(eye.x/cell),z=Math.floor(eye.z/cell)
    if(this.anchorX===x&&this.anchorZ===z)return
    this.anchorX=x;this.anchorZ=z
    for(let i=x-reach;i<=x+reach;i++)for(let j=z-reach;j<=z+reach;j++){
      const id=(i+2048)*4096+j+2048
      const slot=((i%grid+grid)%grid)*grid+(j%grid+grid)%grid
      if(this.occupied[slot]===id)continue
      this.occupied[slot]=id
      this.dirty[slot]=1
      this.fill(i,j,slot)
    }
    this.columns.clearUpdateRanges()
    this.surfaces.clearUpdateRanges()
    // Adjacent slots form one contiguous upload. A full warp still takes
    // the ordinary full-buffer path, just like the initial allocation.
    for(let i=0;i<slots;){
      if(!this.dirty[i]){i++;continue}
      const first=i
      while(i<slots&&this.dirty[i])i++
      if(i-first===slots)break
      const start=first*perCell,count=(i-first)*perCell
      this.columns.addUpdateRange(start*4,count*4)
      this.surfaces.addUpdateRange(start*3,count*3)
    }
    this.columns.needsUpdate=true
    this.surfaces.needsUpdate=true
  }
}
