import * as T from 'three'
import type {Build} from './geometry'
import type {City} from './city'
import {WATER} from './render'
import {lite} from './build-mode'
import {TAU,atan2,cos,hypot,max,random,sin,smooth,tint,type Pt} from './math'
import {seaBed,sites,finds,buildSite,shoreFaces,chest,lid,treasure,waterMesh} from './water-sites'

// The landed fish and schooling fish share the same silhouette. The tail
// narrows towards a fork and the pectoral fins sit just behind the gills.
export function carp(g:Build,colour=0xfff6d4){
  const rows=[[-.341,.008],[-.264,.04],[-.172,.089],[0,.127],[.19,.112],[.28,.067],[.34,.011]]
  const p=(i:number,j:number):Pt=>[.79*rows[i][1]*cos(j*TAU/8),rows[i][1]*sin(j*TAU/8),rows[i][0]]
  for(let i=0;i<rows.length-1;i++)for(let j=0;j<8;j++){
    const tone=j<4?colour:j===5||j===6?0xfff7df:tint(colour,.9)
    g.quad(p(i,j),p(i,j+1),p(i+1,j+1),p(i+1,j),tone,60)
  }
  g.tri([0,.086,-.17],[0,.19,-.105],[0,.113,.138],colour,61)
  for(const s of [-1,1]){
    g.oval(.059*s,.034,.256,.017,.019,.019,0x24354c,0,5,3)
    g.oval(.068*s,.044,.264,.007,.007,.007,0xffffe2,0,4,3)
    g.tri([s*.08,.007,.138],[s*.189,-.072,-.027],[s*.095,-.042,.018],0xffbd69,61)
    g.quad([0,s*.021,-.272],[.008,s*.146,-.533],[.013,s*.049,-.471],[0,0,-.343],colour,61)
  }
}

function floorTile(g:Build){
  const rand=random(27368)
  g.flat(0,-.018,0,8.004,8.004,0x84a99a,63)
  for(let i=0;i<(lite?11:18);i++){
    const x=rand()*7.9-3.95,z=rand()*7.9-3.95,r=.122+.582*rand()
    g.oval(x,-.054,z,r,.074+r*.4,r*.782,tint(0x789d98,.63+.42*rand()),0,6,3,.24)
    if(i%3===0)continue
    const blades=g.at(x+.32,0,z-.28,rand()*TAU)
    for(let j=0;j<6;j++){
      const f=blades.at(0,0,0,j*2.4)
      const h=.54+rand()*1.45,w=.034+.067*rand(),d=.27+rand()*.44
      const tone=tint(j%2?0x57ba88:0x318e7a,.86+rand()*.28)
      const point=(a:number,k:number):Pt=>[a*w*(1-k*.9)+.13*sin(k*5),k*h-.049,k*k*d]
      for(let k=0;k<4;k++)f.quad(point(-1,k/4),point(1,k/4),point(1,(k+1)/4),point(-1,(k+1)/4),tint(tone,.61+.162*k),62)
    }
  }
}

// One underwater program, with no per-pixel lighting or texture reads.
// Waving ribbons and the tail stroke are evaluated before instancing.
function submerged(city:City){
  return new T.ShaderMaterial({
    uniforms:{t:city.studio.u.clockSec,night:city.studio.u.night},side:T.DoubleSide,
    vertexShader:`
      uniform float t,night;
      attribute vec4 paint;
      varying vec3 tint;
      varying vec3 pos;
      varying float sand;
      void main(){
        float part=floor(paint.w*255.+.5);
        vec3 p=position,n=normal,c=paint.rgb;
        sand=part==63.?1.:0.;
        #ifdef USE_INSTANCING
          vec3 centre=instanceMatrix[3].xyz;
          if(part==62.){
            p.xz+=vec2(.127,.052)*sin(t*1.25+centre.x+p.z*1.91+p.y*1.94)*p.y;
          }else if(part==60.||part==61.){
            float tail=1.-smoothstep(-.53,.17,p.z);
            p.x+=.14*sin(t*7.96+centre.z*1.44-4.63*tail)*tail*tail;
            #ifdef USE_INSTANCING_COLOR
              c*=instanceColor;
              if(instanceColor.r>.97&&part==60.){
                float patchiness=sin(32.*p.z+cos(55.*p.x))+.31*sin(57.*p.z);
                c=mix(c,vec3(.98,.285,.106),smoothstep(.04,.45,patchiness)*step(-.05,p.y));
              }
            #endif
          }
          p=(instanceMatrix*vec4(p,1.)).xyz;
          n=normalize(mat3(instanceMatrix)*n);
        #endif
        pos=(modelMatrix*vec4(p,1.)).xyz;
        tint=c*(.82+.18*n.y+.083*n.z+.081*n.x)*(1.-night*.414);
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader:`
      varying vec3 pos,tint;
      varying float sand;
      void main(){
        float bands=sin(pos.z*8.3+sin(pos.x*2.1)+sin(pos.z*2.85));
        gl_FragColor=vec4(tint*(1.+sand*.094*bands),1.);
      }`
  })
}

function bubbles(city:City){
  const data=new Float32Array((lite?42:70)*3),rand=random(713)
  for(let i=0;i<data.length;i+=3){
    const spread=i<30?.151:5.2
    data[i]=(rand()-.5)*spread
    data[i+1]=rand()
    data[i+2]=(rand()-.5)*spread
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(data,3))
  const cloud=new T.Points(geo,new T.ShaderMaterial({
    uniforms:{t:city.studio.u.clockSec},transparent:true,depthWrite:false,
    vertexShader:`
      uniform float t;
      varying float strength;
      void main(){
        vec3 p=position;
        float life=fract(t*(.196+.134*position.y)+p.y*6.);
        p.x+=.073*sin(t*2.97+position.y*37.)+.38*life;
        p.y=.856+life*4.8;
        p.z+=.085*cos(t*3.11+life*4.);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        strength=smoothstep(.0,.15,life)*(1.-smoothstep(.63,1.,life));
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp((19.+17.*position.y)/max(.05,-eye.z),1.,18.);
      }`,
    fragmentShader:`
      varying float strength;
      void main(){
        vec2 uv=gl_PointCoord*2.-1.;
        float q=dot(uv,uv);
        float rim=smoothstep(.33,.65,q)*(1.-smoothstep(.68,.99,q));
        float shine=1.-smoothstep(.07,.29,length(uv+vec2(.33,.42)));
        gl_FragColor=vec4(.77,1.,1.,strength*(shine+.45*rim));
      }`
  }))
  cloud.name='浮升的气泡'
  cloud.frustumCulled=false
  return cloud
}

const fishTones=[0xfffdee,0xe6b462,0x7bd2cc,0x99bff1].map(c=>new T.Color(c).convertLinearToSRGB())

export class Lagoon {
  readonly root=new T.Group()
  private bed:T.InstancedMesh
  private fish:T.InstancedMesh
  private plume:T.Points
  private architecture:Array<T.Mesh|undefined>=[]
  private prizes:T.Mesh[]
  private lids:Array<T.Mesh|undefined>=[]
  private opened=new Float64Array(finds.length).fill(-Infinity)
  private unit=new T.Object3D()
  private ix=Infinity
  private iz=Infinity
  private next=0
  constructor(private city:City){
    const material=submerged(city)
    const tile=waterMesh(city,'水草石滩',floorTile,material)
    this.bed=new T.InstancedMesh(tile.geometry,material,49)
    this.bed.name=tile.name
    this.bed.frustumCulled=false
    const fish=waterMesh(city,'锦鲤与鱼群',carp,material)
    this.fish=new T.InstancedMesh(fish.geometry,material,lite?50:82)
    this.fish.name=fish.name
    this.fish.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.fish.frustumCulled=false
    this.plume=bubbles(city)
    const box=waterMesh(city,'宝箱',chest),top=waterMesh(city,'箱盖',lid)
    this.prizes=finds.map((o,i)=>{
      const m=o.box?box.clone():waterMesh(city,o.name,g=>treasure(g,i))
      if(o.box){
        const part=this.lids[i]=top.clone()
        part.position.set(0,.119,-.335)
        m.add(part)
      }
      m.name=o.name
      m.position.copy(o.pos)
      this.root.add(m)
      return m
    })
    this.root.name='潜水区'
    this.root.add(this.bed,shoreFaces(city,material),this.fish,this.plume)
    city.studio.scene.add(this.root)
  }
  private tile(x:number,z:number){
    const ix=Math.round(x/8),iz=Math.round(z/8)
    if(ix===this.ix&&iz===this.iz)return
    this.ix=ix;this.iz=iz
    let n=0
    const u=this.unit
    u.scale.setScalar(1)
    for(let i=ix-3;i<=ix+3;i++)for(let j=iz-3;j<=iz+3;j++){
      u.position.set(i*8,seaBed,j*8)
      u.rotation.set(0,((i^j)&3)*TAU*.25,0)
      u.updateMatrix()
      this.bed.setMatrixAt(n++,u.matrix)
    }
    this.bed.instanceMatrix.needsUpdate=true
  }
  private school(p:T.Vector3,t:number){
    const eye=this.city.studio.camera.position
    const ix=Math.round(eye.x/11),iz=Math.round(eye.z/11),u=this.unit
    let n=0
    const batches=lite?5:9
    for(let a=0;a<9;a++){
      // Nearest cells first. Fish use fixed world-space shoals so they do
      // not move with the camera as it pans, dives or orbits.
      const i=a===0?ix:ix+Math.round(cos(a*TAU/8))
      const j=a===0?iz:iz+Math.round(sin(a*TAU/8))
      const seed=(i*37+j*61)&255
      const x=i*11+sin(seed)*1.38,z=j*11+cos(seed)*1.62
      if((x-eye.x)**2+(z-eye.z)**2>18*18)continue
      const koi=seed%4===0||x>5&&x<39&&z>68&&z<96
      const depth=koi?1.44:2.4+(seed%29)*.127
      const phase=t*(koi?.377:.51)+seed
      const leaderX=x+3.52*sin(phase),leaderZ=z+2.64*cos(phase)
      if(this.city.space.obstacle(leaderX,WATER-depth-.28,leaderZ,.21,.52))continue
      for(let k=0;k<batches;k++){
        const s=seed+k*2.431
        let fx=leaderX+sin(s)*(.8+k*.18),fz=leaderZ+cos(s)*(.8+k*.167)
        const fy=WATER-depth+.37*sin(s)+.29*cos(phase*1.36+s*.13)
        const dx=fx-p.x,dz=fz-p.z,d=hypot(dx,dz)
        const dodge=(1-smooth(.4,2.7,hypot(d,fy-p.y-1.03)))/max(.04,d)
        fx+=dx*dodge*1.31;fz+=dz*dodge*1.31
        if((fx-leaderX)**2+(fz-leaderZ)**2>.74&&
          this.city.space.obstacle(fx,fy-.22,fz,.16,.414))continue
        u.position.set(fx,fy,fz)
        u.rotation.set(.092*cos(t*1.751+s),atan2(1.31*cos(phase)+dx*dodge*2,-sin(phase)+dz*dodge*2),
          .051*sin(t+s),'YXZ')
        u.scale.setScalar((koi?.61:.368)+.116*cos(s))
        u.updateMatrix()
        this.fish.setMatrixAt(n,u.matrix)
        this.fish.setColorAt(n++,fishTones[koi?0:1+(seed+k%3)%3])
      }
    }
    this.fish.count=n
    this.fish.instanceMatrix.needsUpdate=true
    if(this.fish.instanceColor)this.fish.instanceColor.needsUpdate=true
  }
  update(p:T.Vector3,t:number,found:number){
    this.root.visible=true
    const eye=this.city.studio.camera.position
    this.tile(eye.x,eye.z)
    this.plume.position.copy(p)
    if(t>=this.next){
      this.school(p,t)
      this.next=t+(lite?1/28:1/49)
    }
    for(let i=0;i<sites.length;i++){
      const site=sites[i],near=(site.x-eye.x)**2+(site.z-eye.z)**2<33*33
      if(near&&!this.architecture[i]){
        const m=this.architecture[i]=buildSite(this.city,i)
        this.root.add(m)
      }
      const m=this.architecture[i]
      if(m)m.visible=near
    }
    for(let i=0;i<finds.length;i++){
      const o=finds[i],m=this.prizes[i],taken=!!(found&1<<i)
      const part=this.lids[i]
      m.visible=(!!part||!taken)&&eye.distanceToSquared(o.pos)<22*22
      if(part&&taken){
        if(this.opened[i]===Infinity)this.opened[i]=t
        part.rotation.x=-1.85*smooth(0,.55,t-this.opened[i])
      }else if(part)this.opened[i]=Infinity
      if(m.visible&&!o.box){
        m.position.y=o.pos.y+.075*sin(t*2.4+i)
        m.rotation.y=t*.66
      }
    }
  }
}
