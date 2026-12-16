import {BufferAttribute,type BufferGeometry,type Camera,type SkinnedMesh} from 'three'

// All passes use the original fitted vertices and four skin influences.
// Collapse nearby corners only within the same moving part. The colour
// mesh additionally keeps material, pigment and facial atlas boundaries.
function simplify(g:BufferGeometry,scale:number,colour:boolean,book:number,bookIndex:number){
  const v=g.attributes.position.array,j=g.attributes.skinIndex.array,w=g.attributes.skinWeight.array
  const paint=g.attributes.paint.array,src=g.index!.array,n=v.length/3
  const group=new Uint32Array(n),slots=new Map<number,number>()
  const best:number[]=[],error:number[]=[]
  for(let i=0;i<n;i++){
    const k=i*4,x=v[3*i],y=v[3*i+1],z=v[3*i+2],tag=paint[k+3]
    let a=k
    for(let b=k+1;b<k+4;b++)if(w[b]>w[a])a=b
    const bone=j[a],limb=bone>=7&&bone<=18||bone>=22&&bone<=65
    const density=scale*(bone===79?1.85:limb?1.29:colour&&tag>=30?1.58:1)
    const u=x*density,t=y*density,s=z*density
    const ix=Math.round(u),iy=Math.round(t),iz=Math.round(s)
    const tone=colour?tag*4+((paint[k]+paint[k+1]+paint[k+2])>>8):0
    // A separate lower edge preserves contact at the sole. A book must
    // never lend vertices to the coat while closing during a seat change.
    const key=((((ix*512+iy)*512+iz)*128+bone)*1024+tone)*4+(i>=book?2:0)+(y<.01?1:0)
    const d=(u-ix)**2+(t-iy)**2+(s-iz)**2+(y<.01?y*64:0)
    let slot=slots.get(key)
    if(slot===undefined){
      slot=best.length;slots.set(key,slot)
      best.push(i);error.push(d)
    }else if(d<error[slot]){
      best[slot]=i;error[slot]=d
    }
    group[i]=slot
  }
  const triangles:number[]=[],seen=new Set<number>()
  const stride=best.length
  let body=0
  for(let i=0;i<src.length;i+=3){
    if(i===bookIndex)body=triangles.length
    const a=group[src[i]],b=group[src[i+1]],c=group[src[i+2]]
    if(a===b||b===c||a===c)continue
    const lo=Math.min(a,b,c),hi=Math.max(a,b,c)
    const key=(lo*stride+(a+b+c-lo-hi))*stride+hi
    if(seen.has(key))continue
    seen.add(key)
    triangles.push(best[a],best[b],best[c])
  }
  return {triangles,body:bookIndex>=src.length?triangles.length:body}
}

interface PassRanges {
  main:number
  mirror:number
  mirrorCount:number
  mirrorBody:number
  shadow:number
  shadowBody:number
}

export function prepareStudentPasses(g:BufferGeometry,fine:boolean,close:boolean){
  const old=g.index
  if(!old)return
  const cut=g.userData.cut
  const book=cut?.book??g.attributes.position.count,bookIndex=cut?.bookIndex??old.count
  const shadow=simplify(g,16,false,book,bookIndex)
  const mirror=simplify(g,fine?(close?30:25):45,true,book,bookIndex)
  // The distant tier already serves as its own reflection. Keep full
  // resolution near the viewer and use the existing complementary fade.
  const main=fine?old.count:mirror.triangles.length
  const reflected=fine?main:0,cast=reflected+mirror.triangles.length
  const Index=old.array instanceof Uint32Array?Uint32Array:Uint16Array
  const indices=new Index(cast+shadow.triangles.length)
  if(fine)indices.set(old.array)
  indices.set(mirror.triangles,reflected)
  indices.set(shadow.triangles,cast)
  g.setIndex(new BufferAttribute(indices,1))
  g.setDrawRange(0,main)
  if(cut&&!fine)cut.bookIndex=mirror.body
  g.userData.studentRanges={main,mirror:reflected,mirrorCount:mirror.triangles.length,
    mirrorBody:mirror.body,shadow:cast,shadowBody:shadow.body} satisfies PassRanges
}

// The temporary seated garment clones the sitting cut. Its draw range
// can be restricted to the body or reset to Infinity by the cloth solver.
export function limitStudentDraw(g:BufferGeometry){
  const ranges=g.userData.studentRanges as PassRanges|undefined
  if(ranges)g.drawRange.count=Math.min(g.drawRange.count,ranges.main)
}

// Three has already chosen the geometry when these hooks run. Select the
// appropriate span of that same index buffer, never add a second caster.
export function studentPasses(mesh:SkinnedMesh,eye:Camera,outline=false){
  const before=mesh.onBeforeRender
  let current:BufferGeometry|undefined,start=0,count=0
  function select(g:BufferGeometry,shadow:boolean){
    const r=g.userData.studentRanges as PassRanges|undefined
    if(!r)return
    current=g;start=g.drawRange.start;count=g.drawRange.count
    const body=count<r.main
    if(shadow)g.setDrawRange(r.shadow,body?r.shadowBody:g.index!.count-r.shadow)
    else g.setDrawRange(r.mirror,outline?0:body?r.mirrorBody:r.mirrorCount)
  }
  function restore(){
    if(current){current.setDrawRange(start,count);current=undefined}
  }
  mesh.onBeforeShadow=(_renderer,_obj,_eye,_light,g)=>select(g,true)
  mesh.onAfterShadow=restore
  mesh.onBeforeRender=(renderer,scene,camera,geometry,material,group)=>{
    before.call(mesh,renderer,scene,camera,geometry,material,group)
    if(camera!==eye&&camera.type==='PerspectiveCamera')select(geometry,false)
  }
  mesh.onAfterRender=restore
}
