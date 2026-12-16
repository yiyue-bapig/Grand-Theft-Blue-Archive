import * as T from 'three'
import {compact,lite} from './build-mode'
import vert from './shaders/student.vert?raw'
import frag from './shaders/student.frag?raw'
import eyePose from './shaders/student-eye.glsl?raw'
import inkVert from './shaders/student-ink.vert?raw'
import inkFrag from './shaders/student-ink.frag?raw'
import type { City } from './city'
import { Build, GeometrySet } from './geometry'
import { referencePortrait } from './streetlife-portrait'
import {drawStudentFace} from './student-head-art'
import {goldenUniform} from './student-gold'
import {blueUniform} from './student-blue'
import {guardSuit} from './student-guard'
import {shopUniform} from './student-shop'
import {referenceLimbs} from './student-limbs'
import {schoolLayer,schoolOutfit} from './student-outfit'
import { resolution } from './streetlife-curves'
import { abs, cos, max, min, mix, sin, smooth, TAU, tint, type Pt, vec } from './math'
import type {Reaction} from './streetlife-scuffle'
import {armLift,armSlope,boundsHeight,campusFits} from './streetlife-size'
import {aux,bindStudent,braid,fingers,fringeL,fringeR,front,haloJoint,head,isArm,neck,palmOffset,rear,sides,spine,tail,tip,type Skin} from './student-rig'
import {StudentMotion} from './student-rig-motion'
import {PatrolMotion,patrolTrim} from './student-rig-patrol'
import {SeatDrape} from './student-rig-seat'
import {limitStudentDraw,prepareStudentPasses,studentPasses} from './student-pass-geometry'

const gold=0xffcd7b,white=0xfff8e8
export type ReferenceStyle=0|1|2|3
// Gameplay IDs keep their original meaning. Only the visual style is shared.
export function referenceStyle(id:number,driver=false):ReferenceStyle{
  if(driver)return 0
  return id>=20?3:id>=12&&id<16?2:id%2===1?1:0
}
export const campusRole=referenceStyle

// One row of four face paintings, one matching row of irises.
function portraits(){
  const sheet=document.createElement('canvas')
  const n=512
  sheet.width=n*4
  sheet.height=n*2
  const c=sheet.getContext('2d')!
  for(let j=0;j<8;j++){
    const id=j%4,closed=j>=4
    c.save()
    c.translate((j%4)*n,Math.floor(j/4)*n)
    drawStudentFace(c,id,closed)
    c.restore()
  }
  const tex=new T.CanvasTexture(sheet)
  tex.flipY=false;tex.anisotropy=4
  return tex
}

type Bind=(x:number,y:number,z:number)=>Skin
export class Pattern {
  g:Build
  joints:number[]=[]
  weights:number[]=[]
  readonly cut={start:-1,end:-1,book:0,bookIndex:0}
  constructor(city:City,public fine:boolean){
    this.g=new Build(new GeometrySet(city.space,city.studio.atlas,true))
  }
  get b(){return this.g.geo.get(0,0,0)}
  stitch(bone:number|Bind){
    const {b,joints,weights}=this
    for(let j=joints.length/4;j<b.count;j++){
      if(typeof bone==='number'){
        joints.push(bone,0,0,0);weights.push(1,0,0,0)
      }else{
        const [a,c,t,d=0,u=0]=bone(b.xyz[j*3],b.xyz[j*3+1],b.xyz[j*3+2])
        // Sustain the curvature between the waist, rib cage and neck.
        // Keep stiff pins and straps on their authored contact joints.
        if(a===0&&c===1||a===1&&c===head){
          const h=a===0?spine:neck
          joints.push(a,c,h,0)
          weights.push((1-t)**2,t*t,2*t*(1-t),0)
        }else{
          joints.push(a,c,d,0);weights.push(1-t-u,t,u,0)
        }
      }
    }
  }
  fitFoot(start:number,s:number){
    // Narrow the last around its own ankle, keeping stance width unchanged.
    const {xyz,normal,count}=this.b
    let floor=Infinity
    for(let i=start*3+1;i<count*3;i+=3)floor=min(floor,xyz[i])
    for(let i=start*3;i<count*3;i+=3){
      xyz[i]=.078*s+(xyz[i]-.078*s)*.853
      xyz[i+1]-=floor
      const x=normal[i]/.853,y=normal[i+1],z=normal[i+2]
      const scale=127/(Math.hypot(x,y,z)||1)
      normal[i]=Math.round(x*scale);normal[i+1]=Math.round(y*scale);normal[i+2]=Math.round(z*scale)
    }
  }
  skirt(){
    const {b,joints,weights}=this
    if(this.cut.start<0){this.cut.start=joints.length/4;this.cut.end=b.count}
    for(let j=joints.length/4;j<b.count;j++){
      const amount=1-smooth(.692,.854,b.xyz[3*j+1])
      const x=b.xyz[3*j],z=b.xyz[3*j+2]
      const forward=smooth(-.124,.124,z)
      const side=.68*smooth(.048,.184,abs(x))*(1-.58*smooth(.035,.185,abs(z)))
      joints.push(0,front,rear,aux(x<0?-1:1)+5)
      weights.push(1-amount,forward*amount*(1-side),(1-forward)*amount*(1-side),side*amount)
    }
  }
  finish(role:ReferenceStyle){
    const {skull,headAt,widthAt,heightAt,depthAt,widthSlope,heightSlope,depthSlope,axisAt,axisSlope}=campusFits[role]
    const g=this.b.finish()
    const pos=g.getAttribute('position'),uv=g.getAttribute('uv'),normal=g.getAttribute('normal')
    const n=vec(),halo=vec()
    let haloCount=0
    for(let i=0;i<pos.count;i++){
      const joint=this.joints[i*4]
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
      // Retain the painted portrait coordinates while shaping the temples,
      // nose bridge and jaw. The hanging locks keep their full length.
      const tag=this.b.paint[i*4+3]
      if(tag<15||tag>=24&&tag<=27)uv.setXY(i,x,y)
      else if(tag>=30&&tag<38){
        // The open eye is authored as geometry. Its paired closed-lid
        // Y/Z coordinates must be fitted by the identical head transform.
        const shutY=uv.getX(i),shutZ=uv.getY(i)
        uv.setXY(i,headAt(shutY),shutZ*skull[2]+axisAt(1.231))
      }
      const face=joint===head||joint===tail
      const sleeve=isArm(joint)
      if(face){
        pos.setXYZ(i,x*skull[0],headAt(y),z*skull[2]+axisAt(1.231))
        if(joint===tail){
          // A ribbon, clasp or bead on a moving braid follows the same
          // skin weights as the locks under it. Pin its root to the head.
          const braids=role===0||role===1
          const side=x<0?-1:1
          const root=role===3?1-smooth(.017,.099,abs(x-.011)):smooth(1.266,1.371,y)
          const end=braids?1-smooth(1.137,1.266,y):role===3?0:1-smooth(.875,1.206,y)
          if(braids)this.joints[i*4]=braid(side)
          this.joints[i*4+1]=root>0?head:braids?braid(side)+1:tip
          this.weights[i*4]=1-root-end
          this.weights[i*4+1]=root+end
        }else if(role===2&&tag===16&&z<-.005&&y<1.38){
          const amount=.316*(1-smooth(1.205,1.38,y))*smooth(.005,.053,-z)
          this.joints[i*4+1]=tail
          this.weights[i*4]=1-amount;this.weights[i*4+1]=amount
        }else if(tag===1||tag===16){
          const fringe=(1-smooth(1.164,1.356,y))*smooth(.033,.077,z)*smooth(.07,.104,abs(x))
          const wisp=role===3?.29*smooth(.105,.139,abs(x))*smooth(.098,.113,z)*(1-smooth(1.344,1.436,y)):0
          const amount=max(fringe,wisp)
          this.joints[i*4+1]=x<0?fringeL:fringeR
          this.weights[i*4]=1-amount;this.weights[i*4+1]=amount
        }
      }else{
        pos.setXYZ(i,x*widthAt(y),heightAt(y)+(sleeve?armLift(y):0),z*depthAt(y)+axisAt(y))
      }
      if(tag===28){
        this.joints[i*4]=haloJoint
        this.weights[i*4]=1
        this.weights[i*4+1]=this.weights[i*4+2]=this.weights[i*4+3]=0
        halo.add(n.fromBufferAttribute(pos,i))
        haloCount++
      }
      {
        const nx=normal.getX(i)/(face?skull[0]:widthAt(y))
        const nz=normal.getZ(i)/(face?skull[2]:depthAt(y))
        const ny=face?normal.getY(i)/skull[1]:(normal.getY(i)-x*widthSlope(y)*nx-(z*depthSlope(y)+axisSlope(y))*nz)/
          (heightSlope(y)+(sleeve?armSlope(y):0))
        n.set(nx,ny,nz).normalize()
        normal.setXYZ(i,n.x,n.y,n.z)
      }
    }
    if(haloCount)g.userData.haloAnchor=halo.multiplyScalar(1/haloCount).toArray()
    g.computeBoundingBox()
    g.computeBoundingSphere()
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(this.joints,4))
    g.setAttribute('skinWeight',new T.Float32BufferAttribute(this.weights,4))
    return g
  }
}

// A seated skirt drapes across the lap. Its front hem bends over the knees
// while the lining tucks under the hips, so the leg rig never folds it back.
export function lap(p:Pattern,navy:number){
  const n=p.fine?54:16,b=p.b,base=b.count
  // width, seat height, front height, back z, front z, colour
  const rings=[
    [.191,.702,.688,-.128,.412,tint(navy,.73)],
    [.199,.709,.697,-.131,.423,navy],
    [.201,.714,.705,-.131,.423,white],
    [.201,.717,.711,-.131,.423,white],
    [.201,.722,.717,-.131,.423,navy],
    [.201,.726,.728,-.131,.422,gold],
    [.201,.731,.731,-.131,.422,gold],
    [.201,.735,.737,-.131,.422,navy],
    [.198,.743,.781,-.132,.411,navy],
    [.191,.766,.823,-.133,.372,navy],
    [.175,.791,.835,-.129,.268,navy],
    [.157,.821,.843,-.116,.158,navy],
    [.124,.858,.851,-.091,.092,navy]
  ]
  for(let i=0;i<rings.length;i++){
    const [width,back,front,near,far,col]=rings[i]
    for(let j=0;j<n;j++){
      const s=sin(TAU*j/n),c=cos(TAU*j/n)
      const x=Math.sign(s)*abs(s)**.69,z=Math.sign(c)*abs(c)**.59
      const ripple=p.fine&&j%3===0?-.008:.003
      const rise=smooth(6,11,i)
      const ny=rise*max(.07,c+.25)*1.86
      const l=1/Math.sqrt(1+ny*ny)
      b.point(x*(width+ripple),mix(back,front,smooth(-.26,.86,c))+ripple*rise,
        mix(near,far,.5+.5*z)+ripple*z,s*l,ny*l,c*l,ripple<0?tint(col,.81):col,0,0,0)
      if(i>0){
        const id=base+i*n+j,next=j===n-1?id-n+1:id+1
        b.face(id-n,next-n,id);b.face(next-n,next,id)
      }
    }
  }
  p.stitch(0)
}

// The knees support an open exercise book, or a field tablet on the wharf.
// Keep it in pelvis space so a wave or a glance does not move the pages.
function notebook(p:Pattern,id:number){
  const {g,fine}=p,field=id>=8
  const cover=field?0x343c48:0x2c6264
  const page=field?0x396174:0xfff4d8
  const pt=(x:number,z:number,h:number):Pt=>[x,.825+z*.15+(field?0:abs(x)*.134)+h,.164+z]
  for(const s of sides){
    const rect=(x:number,y:number,w:number,d:number,h:number,c:number)=>{
      const f=(u:number,v:number)=>pt(u*s,v,h)
      g.quad(f(x,y),f(x+w,y),f(x+w,y+d),f(x,y+d),c)
    }
    rect(0,0,.127,.181,0,cover)
    rect(0,0,.127,.181,.012,cover)
    rect(.002,.006,.117,.169,.014,page)
    const edge=(x:number,z:number,w:number,d:number,c:number)=>{
      const a=pt(x*s,z,0),b=pt((x+w)*s,z+d,0)
      g.quad(a,b,pt((x+w)*s,z+d,.012),pt(x*s,z,.012),c)
    }
    edge(0,.181,.127,0,cover);edge(.127,0,0,.181,cover)
    if(!fine)continue
    rect(.01,.146,.094,.014,.015,field?0xa9f9f3:0xbf774b)
    if(s<0){
      rect(.011,.086,.092,.049,.015,field?0x7d9da5:0x92b8aa)
      for(let j=0;j<3;j++)rect(.021+j*.026,.093,.015,.015+j*.009,.016,field?0xffcf66:0x3c716b)
    }
    for(let j=0;j<(s>0?9:5);j++){
      rect(.013,.022+.013*j,.052+.034*abs(sin(j*4.525+id)),.003,.015,field?0xc8ecdc:0x918374)
    }
    if(!field&&s===1)rect(.08,-.018,.012,.072,.016,0xc44843)
  }
  p.stitch(0)
}

export const driverWardrobes=new WeakMap<City,Wardrobe>()
// Portrait, garment and whole-student distances are independent. Spend
// the high preset on the two visible model transitions near the viewer
// without extending full-rate pedestrian AI to twice the city radius.
export const pedestrianRange=lite?[82,120,compact?162:204]:[105,158,204]
const garmentRange=lite?[17,24,compact?42:56]:[21,32,56],portraitRange=[10,15,compact?25:28]
const uniforms=[goldenUniform,blueUniform,guardSuit,shopUniform]
export class Wardrobe {
  private designs=new Map<number,T.BufferGeometry>()
  private ranks:T.BufferGeometry[]=[]
  patrol(rank:number){
    if(!this.ranks[rank]){
      const p=new Pattern(this.city,true)
      patrolTrim(p,rank)
      this.ranks[rank]=p.finish(2)
    }
    return this.ranks[rank]
  }
  readonly mat:T.ShaderMaterial
  readonly dissolve:T.ShaderMaterial
  readonly glasses:T.ShaderMaterial[]
  readonly fadingGlasses:T.ShaderMaterial[]
  readonly ink:T.ShaderMaterial
  get camera(){return this.city.studio.camera}
  get walkSpace(){return this.city.space}
  constructor(private city:City){
    const atlas=portraits()
    // Invert each wardrobe's fitted head coordinates after lid deformation.
    // Both detail meshes share the calibration and the exact same blink.
    const portraitFit=campusFits.map(f=>new T.Vector4(
      1/f.skull[0],1/f.skull[1],0,1.231-f.headAt(1.231)/f.skull[1]))
    // Halo alpha carries a material ID, never opacity. Only the guard wears
    // tinted glasses. Keep the common student draw entirely opaque.
    const dye=()=>city.studio.lit('uniform float clockSec;\n'+eyePose+'\n'+vert,eyePose+'\n'+frag,{
      blending:T.NoBlending,
      uniforms:{
        portraits:{value:atlas},portraitFit:{value:portraitFit},
        streetCoverage:{value:new T.Vector2(0,1)},streetExpression:{value:new T.Vector4(0,0,0,0)},
        streetMood:{value:new T.Vector4(0,0,0,0)}}})
    this.mat=dye()
    this.mat.name='山海经 · 制服与光环'
    this.dissolve=dye()
    this.dissolve.name='学园 · 衣料过渡'
    const withLenses=(body:T.ShaderMaterial)=>{
      const lenses=dye()
      lenses.uniforms=body.uniforms
      lenses.blending=T.CustomBlending
      lenses.blendSrc=T.SrcAlphaFactor
      lenses.blendDst=T.OneMinusSrcAlphaFactor
      lenses.blendSrcAlpha=T.OneFactor
      lenses.blendDstAlpha=T.OneMinusSrcAlphaFactor
      return [body,lenses]
    }
    this.glasses=withLenses(this.mat)
    this.fadingGlasses=withLenses(this.dissolve)
    const canvasSize=new T.Vector2(),faceMask={value:false}
    // In the colour target the visible face receives a small material ID.
    // A zero-alpha fragment keeps destination RGB intact and writes 11/255,
    // below the smallest 4-sample foliage coverage. Ink remains opaque.
    this.ink=new T.ShaderMaterial({
      name:'学园 · 近景勾线',vertexShader:inkVert,fragmentShader:inkFrag,
      side:T.DoubleSide,depthWrite:false,
      blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
      blendSrcAlpha:T.OneMinusConstantAlphaFactor,blendDstAlpha:T.ConstantAlphaFactor,blendAlpha:11/255,
      uniforms:{...city.studio.u,canvasSize:{value:canvasSize},faceMask}
    })
    this.ink.onBeforeRender=renderer=>{
      renderer.getDrawingBufferSize(canvasSize)
      // Never pass IDs to a raw canvas, photo export or mirror target.
      faceMask.value=renderer.getRenderTarget()===city.studio.frame
      this.ink.uniformsNeedUpdate=true
    }
    // Only the skinning flag and shaders are needed to start the link.
    // The material objects remain on real students after this proxy goes away.
    city.studio.prepareActor?.(new T.SkinnedMesh(undefined,[this.mat,this.ink]))
    driverWardrobes.set(city,this)
  }
  geometry(id:number,fine:boolean,seated=false,close=true,adult=false,role=referenceStyle(id,adult)){
    // Reception staff and the tea counters keep their role's silhouette
    // with a second dress code. Cabin occupants always use the base cut.
    const outfit=adult?0:role<2?schoolOutfit(id):Number(id===14||id===15||id===21)
    const carry=!adult&&(role===2&&(id===12||id===13)||role===3&&id===20)
    const reading=!adult&&seated&&role===1&&id<12
    const tablet=reading&&id>=8
    const key=role+4*outfit+(carry?16:0)+(reading?32:0)+(tablet?64:0)+
      (seated?128:0)+(fine?256:0)+(fine&&close?512:0)
    let g=this.designs.get(key)
    if(!g){
      const p=new Pattern(this.city,fine)
      if(!fine)resolution(p.b,.216)
      else if(!close)resolution(p.b,compact?.414:.57)
      // The four original patterns determine every facial feature, body
      // proportion and hair ornament. Props remain tied to occupations.
      const pattern=role<2?role:role===2?(carry?12:14):(carry?20:21)
      referencePortrait(p.b,role,n=>p.stitch(n))
      uniforms[role](p,seated,pattern,outfit)
      referenceLimbs(p,role,role<2?outfit:0)
      if(role<2&&outfit)schoolLayer(p,role,outfit)
      p.cut.book=p.b.count;p.cut.bookIndex=p.b.indexCount
      if(reading)notebook(p,tablet?9:1)
      g=p.finish(role)
      g.userData.look=role
      g.userData.outfit=outfit
      if(role<2)g.userData.cut=p.cut
      if(compact)prepareStudentPasses(g,fine,close)
      if(role===2){
        // Move the two lens patches behind the opaque eye and eyelids.
        // Preserve all indices past the main span. Compact mirror and
        // shadow passes select those spans with their own draw range.
        const index=g.index!.array,paint=g.attributes.paint.array
        const count=Math.min(g.drawRange.count,index.length)
        const glass:number[]=[]
        let end=0
        for(let i=0;i<count;i+=3){
          if(paint[index[i]*4+3]===29)glass.push(index[i],index[i+1],index[i+2])
          else{
            index[end++]=index[i]
            index[end++]=index[i+1]
            index[end++]=index[i+2]
          }
        }
        index.set(glass,end)
        g.addGroup(0,end,0)
        g.addGroup(end,index.length-end,1)
      }
      this.designs.set(key,g)
    }
    return g
  }
}

// Only street actors request pose reuse. A held pose still follows the
// walking root. Keep the local transforms of the last committed skeleton,
// including roll helpers, rather than recomputing them on every draw.
const rootProbe=new T.Matrix4()
class CrowdMesh extends T.SkinnedMesh {
  private readonly lastWorld=new T.Matrix4()
  private ready=false
  private locked=false
  private childCount=0
  reuse=false
  changing(){
    this.ready=this.reuse=false
    if(this.locked){
      for(const b of this.skeleton.bones)b.matrixAutoUpdate=true
      this.locked=false
    }
  }
  override updateMatrixWorld(force?:boolean){
    // Multiple simulation steps can precede one draw. Commit a newly
    // sampled pose at least once before allowing the hierarchy to rest.
    if(this.reuse&&this.ready){
      rootProbe.compose(this.position,this.quaternion,this.scale)
      if(this.parent)rootProbe.premultiply(this.parent.matrixWorld)
      if(this.childCount===this.children.length&&this.lastWorld.equals(rootProbe)&&
        this.matrixWorld.equals(rootProbe))return
      if(!this.locked){
        for(const b of this.skeleton.bones)b.matrixAutoUpdate=false
        this.locked=true
      }
    }
    super.updateMatrixWorld(force)
    this.lastWorld.copy(this.matrixWorld)
    this.childCount=this.children.length
    this.ready=true
  }
}

// Detail tiers share one bind pose and one set of finger and cloth joints.
export class Student {
  readonly mesh:T.SkinnedMesh
  readonly bones:T.Bone[]=[]
  private fine=false
  private close=false
  private seated=false
  private overlay?:T.SkinnedMesh
  private ink?:T.SkinnedMesh
  private drape?:SeatDrape
  private density=1
  private blend=0
  private guard=0
  private closeEyes=0
  private readonly mood=new T.Vector4(0,0,0,0)
  private readonly motion:StudentMotion
  private readonly cached?:CrowdMesh
  private duty?:{mesh:T.SkinnedMesh;rank:number;motion:PatrolMotion}
  patrol(rank:number){
    if(!this.duty){
      const extra=new T.SkinnedMesh(this.kit.patrol(rank),this.kit.mat)
      extra.bind(this.mesh.skeleton,this.mesh.bindMatrix)
      extra.boundingSphere=this.mesh.boundingSphere
      extra.receiveShadow=true
      extra.name='玄龙门 · 值勤配饰'
      extra.onBeforeRender=()=>{
        if(extra.material===this.kit.dissolve)this.cover(0,this.density)
      }
      this.duty={mesh:extra,rank,motion:new PatrolMotion()}
    }
    const d=this.duty
    if(!d.mesh.parent){
      this.cached?.changing()
      this.mesh.add(d.mesh)
    }
    if(d.rank!==rank){
      d.mesh.geometry=this.kit.patrol(rank)
      d.rank=rank
    }
    d.mesh.material=!this.blend&&this.density<1?this.kit.dissolve:this.kit.mat
    return d.motion
  }
  clearPatrol(){
    if(!this.duty?.mesh.parent)return
    this.duty.mesh.removeFromParent()
    this.duty.motion=new PatrolMotion()
  }
  constructor(private kit:Wardrobe,public id:number,scale:number,readonly adult=false,street=false,readonly look:ReferenceStyle=referenceStyle(id,adult)){
    const geometry=kit.geometry(id,false,false,false,adult,look)
    const material=look===2?kit.glasses:kit.mat
    if(street)this.cached=new CrowdMesh(geometry,material)
    const m=this.mesh=this.cached??new T.SkinnedMesh(geometry,material)
    m.name='散步的同学'
    bindStudent(m,this.bones,look)
    this.motion=new StudentMotion(m,this.bones,id,look,adult,kit.walkSpace)
    m.scale.setScalar(scale)
    m.boundingSphere=new T.Sphere(vec(0,boundsHeight*.5,0),1.25)
    m.castShadow=m.receiveShadow=true
    m.visible=false
    m.onBeforeRender=()=>{
      if(m.material===kit.dissolve||m.material===kit.fadingGlasses)this.cover(0,this.density)
    }
    if(compact)studentPasses(m,kit.camera)
  }
  private cover(start:number,end:number){
    const m=this.kit.dissolve
    m.uniforms.streetCoverage.value.set(start,end)
    m.uniforms.streetExpression.value.set(this.guard,this.closeEyes,this.motion.gazeX,this.motion.gazeY)
    m.uniforms.streetMood.value.copy(this.mood)
    m.uniformsNeedUpdate=true
    if(this.look===2)this.kit.fadingGlasses[1].uniformsNeedUpdate=true
  }
  private secondPattern(g:T.BufferGeometry){
    if(!this.overlay){
      const extra=this.overlay=new T.SkinnedMesh(g,this.look===2?this.kit.fadingGlasses:this.kit.dissolve)
      extra.bind(this.mesh.skeleton,this.mesh.bindMatrix)
      extra.boundingSphere=this.mesh.boundingSphere
      extra.receiveShadow=true
      extra.name='衣料过渡'
      extra.onBeforeRender=()=>this.cover(1-this.blend,1)
      if(compact)studentPasses(extra,this.kit.camera)
    }
    if(!this.overlay.parent){
      this.cached?.changing()
      this.mesh.add(this.overlay)
    }
    this.overlay.visible=true
    this.overlay.geometry=g
  }
  private hideLayer(layer?:T.SkinnedMesh){
    if(!layer?.parent)return
    layer.visible=false
    layer.removeFromParent()
  }
  view(distance:number,quality:number,seated:boolean,reaction?:Reaction){
    this.motion.floor.distance=distance
    const edge=pedestrianRange[quality],fine=garmentRange[quality],near=portraitRange[quality]
    const closeMix=1-smooth(near-2.3,near+2.3,distance)
    const detailMix=1-smooth(fine-4.7,fine+4.7,distance)
    const distant=distance>edge-18
    const mid=detailMix===1,close=closeMix===1
    const secondary=mid?closeMix:detailMix
    this.blend=secondary===1?0:secondary
    if(this.seated!==seated||this.fine!==mid||this.close!==close){
      this.seated=seated
      this.fine=mid;this.close=close
      this.mesh.geometry=this.kit.geometry(this.id,mid,this.seated,close,this.adult,this.look)
    }
    this.density=distant?1-smooth(edge-18,edge,distance):1-this.blend
    this.guard=reaction?.guard??0
    this.closeEyes=reaction?min(1,.97*reaction.drop+reaction.hurt*1.6):0
    this.mood.set(reaction?.smile??0,reaction?.surprised??0,reaction?.worried??0,reaction?.talk??0)
    const steady=this.density===1&&!mid&&this.guard+this.closeEyes===0
    this.mesh.material=this.look===2?(steady?this.kit.glasses:this.kit.fadingGlasses):(steady?this.kit.mat:this.kit.dissolve)
    if(this.blend>0){
      this.secondPattern(this.kit.geometry(this.id,true,seated,mid,this.adult,this.look))
    }else this.hideLayer(this.overlay)
    // Limit the silhouette to the uninterrupted near cut. Share the exact
    // skeleton and vertex buffers even while the seated cloth is moving.
    const outline=distance<7.5 && close
    if(outline&&!this.ink){
      const shell=this.ink=new T.SkinnedMesh(this.mesh.geometry,this.kit.ink)
      shell.bind(this.mesh.skeleton,this.mesh.bindMatrix)
      shell.boundingSphere=this.mesh.boundingSphere
      shell.renderOrder=2
      shell.name='同学 · 近景勾线'
      if(compact)studentPasses(shell,this.kit.camera,true)
    }
    if(outline&&this.ink){
      if(!this.ink.parent){
        this.cached?.changing()
        this.mesh.add(this.ink)
      }
      this.ink.geometry=this.mesh.geometry
      this.ink.visible=true
    }else this.hideLayer(this.ink)
  }
  detail(fine:boolean,close=fine){
    if(this.fine!==fine||this.close!==close){
      this.mesh.geometry=this.kit.geometry(this.id,fine,this.seated,close,this.adult,this.look)
      this.fine=fine;this.close=close
    }
  }
  reusePose(){
    if(this.cached)this.cached.reuse=true
  }
  // A standing transition owns a mutable copy of the garment. A pooled
  // rider or sleeping reader should only retain the shared wardrobe.
  releaseDrape(){
    if(!this.drape)return
    this.mesh.geometry=this.kit.geometry(this.id,this.fine,this.seated,this.close,this.adult,this.look)
    if(this.ink)this.ink.geometry=this.mesh.geometry
    this.drape.geometry.dispose()
    this.drape=undefined
  }
  pose(time:number,phase:number,speed:number,look:number,tilt:number,wave:number,sit:number,surprise:number,fight?:Reaction){
    this.cached?.changing()
    if(this.seated!==(sit>.5)){
      this.seated=sit>.5
      this.mesh.geometry=this.kit.geometry(this.id,this.fine,this.seated,this.close,this.adult,this.look)
    }
    // Pair the two cuts on their actual seams. Only an actor who is
    // sitting down or rising needs a private deforming copy of the cloth.
    if(this.look<2&&sit>.088&&sit<.946){
      const standing=this.kit.geometry(this.id,this.fine,false,this.close,this.adult,this.look)
      if(!this.drape?.matches(standing)){
        this.drape?.geometry.dispose()
        this.drape=new SeatDrape(standing,this.kit.geometry(this.id,this.fine,true,this.close,this.adult,this.look),this.look===0)
      }
      this.mesh.geometry=this.drape.set(sit)
      if(compact)limitStudentDraw(this.mesh.geometry)
      this.blend=0;this.density=1
      if(this.overlay)this.overlay.visible=false
    }else if(this.drape)this.releaseDrape()
    this.motion.pose(time,phase,speed,look,tilt,wave,sit,surprise,fight)
    if(this.ink)this.ink.geometry=this.mesh.geometry
  }
  /** Grip centre in the wrist's local space. Held props use +Z as the grip axis. */
  gripOffset(side:number,out?:T.Vector3){
    return palmOffset(this.motion.role,side,out)
  }
  /** Align a hand to a grip in model space, after any activity has posed the chest. */
  reach(side:number,target:T.Vector3,orientation:T.Quaternion,strength=1,curl=1){
    this.motion.reach(side,target,orientation,strength,curl)
  }
  curlHand(side:number,strength=1){
    fingers(this.bones,side,strength)
  }
  channel(style:number,weight:number,power:number,flash:number,reload=0){
    this.motion.channel(style,weight,power,flash,reload)
  }
}

export function patrolPose(figure:Student,role:number,speed:number,turn:number,injury:number,time:number,engaged:boolean){
  if(figure.look!==2||role<0||role>3||!Number.isInteger(role))return
  figure.patrol(role).pose(figure.bones,role,speed,turn,injury,time,engaged)
}

export function clearPatrolPose(figure:Student){figure.clearPatrol()}
