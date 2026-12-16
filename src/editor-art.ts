import {BufferGeometry,Group,LOD,Mesh,MeshBasicMaterial,Object3D} from 'three'
import {Build,GeometrySet,K} from './geometry'
import {Space} from './space'
import type {Campus} from './campus-api'
import {coachwork} from './automobile-body'
import {dimensions} from './automobile-parts'
import {PI,cos,sin,TAU,type Pt} from './math'
import {kit,movable,sports,marker,type Kind} from './editor-course'

const sky=0x39bdff,white=0xf2fbff,teal=0x33e7bc,gold=0xffbf40,blue=0x216dc5,navy=0x204266
const sides=[-1,1]
export const rampHeight=1.85
export function grade(z:number){return (.5+z/7)*rampHeight}
function arrows(g:Build,z:number,height:(v:number)=>number,w:number,c:number){
  for(const side of sides){
    const pt=(x:number,a:number):Pt=>[x*w*side,height(z+a*w)+.018,z+a*w]
    g.quad(pt(0,0),pt(1,-.45),pt(1,-.69),pt(0,-.24),c,K.lamp)
  }
}
function draw(g:Build,k:Kind|'pointer'|'runner'){
  if(k==='pointer'){
    for(let i=0;i<20;i++){
      const a=i*TAU/20,b=a+.275
      g.rod([cos(a),.04,sin(a)],[cos(b),.04,sin(b)],.024,i%5===0?gold:white,K.lamp)
    }
    arrows(g,1.46,()=>.09,.45,gold)
    g.post(0,.035,0,.037,.15,gold,6,K.lamp)
  }else if(k==='runner'){
    // A route beacon for a walking lap. It has no body, shadow or sounds.
    g.oval(0,1.35,0,.18,.2,.18,white)
    g.tube([0,.46,0],[0,1.12,0],.21,.135,white)
    arrows(g,.72,()=>.04,.46,white)
  }else if(k==='ramp'){
    g.at(0,0,0,PI).incline(0,.014,0,5.2,rampHeight,7,navy,K.plain,'road')
    for(const side of sides){
      const x=side*2.45
      g.beam([x,.04,-3.5],[x,rampHeight+.04,3.5],.18,.075,teal,K.lamp)
      for(let i=0;i<4;i++){
        const z=3.37-i*1.56
        g.post(x,0,z,.083,grade(z),blue,6,K.car)
      }
    }
    for(let i=0;i<4;i++)arrows(g,3.1-i*1.61,z=>grade(z)+.026,1.54,i===0?gold:white)
    g.box(0,rampHeight-.22,3.505,5.21,.18,.035,gold,K.lamp)
  }else if(k==='deck'||k==='platform'){
    const c=k==='deck'?sky:gold
    g.bevel(0,-.18,0,5.2,.19,5.2,navy,K.car,.052)
    g.box(0,.007,0,4.84,.014,4.84,blue)
    for(let i=0;i<4;i++){
      const f=g.at(0,0,0,i*PI/2)
      f.box(0,.007,2.48,4.99,.025,.11,c,K.lamp)
      f.box(0,-.125,2.6,2.35,.071,.025,white,K.lamp)
      f.box(2.23,.023,2.23,.23,.014,.23,white)
      f.box(0,.022,1.24,.04,.007,2.37,sky)
    }
    if(k==='platform')for(const side of sides)arrows(g.at(0,0,0,side<0?PI:0),1.14,()=>.02,.9,white)
  }else if(k==='boost'){
    g.bevel(0,0,0,3.8,.065,4.8,blue,K.car)
    for(const side of sides)g.box(side*1.76,.06,0,.125,.026,4.66,sky,K.lamp)
    for(let i=0;i<3;i++)arrows(g,2.02-1.52*i,()=>.065,1.43,i===0?teal:white)
  }else if(k==='bounce'){
    for(const [r,y,c] of [[1.72,0,navy],[1.67,.045,gold],[1.46,.079,blue],[.52,.104,white],[.39,.113,teal]]){
      g.post(0,y,0,r,y===0?.05:y<.07?.04:y<.1?.03:.012,c,24,K.car)
    }
    for(let i=0;i<8;i++)arrows(g.at(0,0,0,i*PI/4),1.26,()=>.107,.31,white)
  }else if(k==='target'){
    g.post(0,0,0,.47,.075,navy,14,K.rubber)
    g.post(0,.071,0,.067,1.3,gold,8,K.gold)
    for(let i=0;i<5;i++){
      const r=.74-i*.15,d=.047+i*.012
      g.tube([0,1.39,-d],[0,1.39,d],r,r,[navy,white,blue,white,gold][i],32,K.car)
    }
  }else if(marker(k)){
    const c=k==='start'?teal:k==='end'?gold:sky
    for(const s of sides){
      g.post(3*s,.01,0,.065,3.9,navy,8,K.car)
      g.post(3*s,.1,0,.087,.73,c,8,K.lamp)
      g.rod([s*3,.61,0],[s*3,3.48,0],.081,c,K.lamp)
      g.box(3.15*s,2.4,0,.35,1.2,.1,c,K.cloth)
      g.box(3.15*s,2.57,0,.36,.13,.115,white)
    }
    g.bevel(0,3.58,0,6.18,.34,.14,c,K.car)
    g.flat(0,.048,0,6,.2,c,K.lamp)
    if(k==='end'){
      for(let i=0;i<20;i++){
        const x=(i-9.5)*.3
        g.box(x,3.602,0,.3,.293,.153,i&1?white:navy)
        for(let j=0;j<2;j++)g.flat(x,.052,.3*j-.15,.3,.3,(i+j)&1?white:navy)
      }
    }else arrows(g,1.47,()=>.045,1.14,c)
  }else if(k==='mini'||k==='sedan')coachwork(g,dimensions(k,k==='mini'?teal:blue),true)
}

// Geometry is lazy and shared. The throwaway Space keeps the geometry
// builder's floor helpers out of the persistent static city grid.
export class EditorArt{
  private shapes=new Map<string,BufferGeometry>()
  constructor(private h:Campus){}
  private shape(k:Kind|'runner'|'pointer'){
    let geom=this.shapes.get(k)
    if(!geom){
      const batch=new GeometrySet(new Space(),this.h.g.studio.atlas,true)
      draw(new Build(batch),k)
      geom=batch.get(0,0,0).finish()
      this.shapes.set(k,geom)
    }
    return geom
  }
  model(k:Kind){
    const s=sports(k)
    const obj=s?this.h.call<Object3D>('sport:rig',s):movable(k)?
      this.h.call<Object3D>('object:preview',k):new Mesh(this.shape(k),this.h.g.studio.scenery)
    if(!obj)return null
    obj.name=kit[k]
    return obj
  }
  pointer(){return new Mesh(this.shape('pointer'),this.h.g.studio.scenery)}
  ghost(root:Object3D|undefined,friend:boolean){
    // Use the existing compact vehicle silhouette. Copying the hierarchy
    // would register unrelated lights, LOD callbacks, drivers and wear.
    const lod=root?.getObjectByProperty('isLOD',true) as LOD|undefined
    const src=lod?.levels.at(-1)?.object??root
    const node=new Group()
    const mat=new MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.29,
      color:friend?0xffbd62:0x68fdde,toneMapped:false})
    function clone(o:Object3D,parent:Object3D){
      if(o instanceof LOD)return
      const out=o instanceof Mesh?new Mesh(o.geometry,mat):new Group()
      if(o!==root){
        out.position.copy(o.position);out.quaternion.copy(o.quaternion);out.scale.copy(o.scale)
      }
      out.renderOrder=11
      parent.add(out)
      for(const child of o.children)if(child.visible)clone(child,out)
    }
    if(src)clone(src,node)
    else node.add(new Mesh(this.shape('runner'),mat))
    node.visible=false
    this.h.g.city.dynamic.add(node)
    return {node,mat}
  }
}
