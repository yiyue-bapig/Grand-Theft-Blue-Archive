import * as T from 'three'
import {sin,cos,hypot,max,min,TAU,tint,half,mix,type Pt,type XZ,vec} from './math'
import {Body,Space,type Feature,type Substance} from './space'
import {reserve as originalReserve} from './cell-sizes'
import {reserve as liteReserve} from './cell-sizes-lite'
import {reserve as compactReserve} from './cell-sizes-compact'
import {SceneryCells,boundPositions} from './scenery-cells'
import {compact,lite} from './build-mode'
import {SolidOcclusion} from './solid-occlusion'
import {rememberBox,collectBoxes} from './trim-instances'
import {joinPrecisionCells} from './compact-uv'

// One shader for the environment. Each vertex carries the colour in sRGB and a
// compact surface identifier. Distance tiers can be culled independently.
export const K={
  plain:0, tile:1, wood:2, plaster:3, brick:4, road:5, roof:6, gold:7, glass:8,
  leaf:9, lawn:10, stone:11, lamp:12, cloth:13, sign:14, petal:15, reeds:16,
  spark:17, mountains:18, foam:19, stream:20, bark:21, plasterLight:22,
  paving:23, pebble:24, panel:25, rubber:26, darkGlass:27, night:28, line:29,
  letter:30, hedge:31, flag:32, plasterDark:33, coloredGlass:34, leaves:35,
  bamboo:36, roofLine:37, opaque:38, tileDark:39, car:40, ground:41,
  carving:44, enamel:45, lacquer:46, bronze:47, ashlar:48, tessera:49, capTile:50, silk:51
} as const
export type Kind=number
export type Level=0|1|2|3|4

// A tier is an additional layer of construction (e.g. trim over the wall),
// never a second, coplanar copy of the building. Each band is in metres.
// XY is the main view's fully-detailed / invisible limit, ZW the equivalent
// range for the lower-resolution planar reflections. Tier 0 and the mountain
// skyline have no cut-off. A narrow photographic FOV also extends these bands.
const full=new T.Vector4(0,0,0,0)
// Use only this distribution's capacity table. A growing batch otherwise
// has to reallocate all of its position, normal, atlas and material buffers.
const reserve=compact?compactReserve:lite?liteReserve:originalReserve
// High uses the same viewing envelope in the original and fluent files.
// Architecture spans whole districts, thin mouldings and flowerheads only
// the foreground. Reflections keep the silhouette and the readable trim
// without replaying distant furniture that is smaller than a pixel.
const highDetail=compact?[
  full,new T.Vector4(155,256,85,153),new T.Vector4(79,149,37,77),new T.Vector4(40,90,18,40),full
]:[
  full,new T.Vector4(365,510,234,369),new T.Vector4(224,334,137,229),new T.Vector4(124,202,72,129),full
]
export const detailBands=compact?[
  [full,new T.Vector4(45,98,8,25),new T.Vector4(23,49,3,10),new T.Vector4(12,29,2,5),full],
  [full,new T.Vector4(76,156,16,46),new T.Vector4(37,80,7,20),new T.Vector4(18,42,4,10),full],
  highDetail
]:lite?[
  [full,new T.Vector4(60,124,28,68),new T.Vector4(28,62,12,35),new T.Vector4(12,32,6,17),full],
  [full,new T.Vector4(97,190,42,94),new T.Vector4(46,98,20,48),new T.Vector4(23,53,9,24),full],
  highDetail
]:[
  [full,new T.Vector4(136,216,80,134),new T.Vector4(82,134,36,66),new T.Vector4(43,78,16,34),full],
  [full,new T.Vector4(218,336,112,180),new T.Vector4(132,208,61,112),new T.Vector4(72,124,29,62),full],
  highDetail
]
const noUv:XZ=[0,0]
// Rails, columns, wheel rims and branches reuse a few regular profiles.
// Keep the duplicated seam sample and its exact UV, including 2*pi.
const profiles=new Map<number,Float64Array>()
const staggered=new Map<number,Float64Array>()
function circle(n:number,shift=false){
  const map=shift?staggered:profiles
  let row=map.get(n)
  if(!row){
    row=new Float64Array((Math.floor(n)+1)*3)
    for(let i=0;i<=n;i++){
      const a=TAU*i/n+(shift?.23:0)
      row[i*3]=a;row[i*3+1]=cos(a);row[i*3+2]=sin(a)
    }
    if(n<=128&&Number.isInteger(n))map.set(n,row)
  }
  return row
}
function normalOf(a:Pt,b:Pt,c:Pt):Pt{
  const ax=b[0]-a[0],ay=b[1]-a[1],az=b[2]-a[2],bx=c[0]-a[0],by=c[1]-a[1],bz=c[2]-a[2]
  const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,l=hypot(x,y,z)||1
  return [x/l,y/l,z/l]
}
function extend<TA extends Float32Array|Uint8Array|Int8Array|Uint32Array>(a:TA,n:number):TA{
  const b=new (a.constructor as {new(n:number):TA})(n)
  b.set(a);return b
}
export class Batch {
  hasFoliage=false
  count=0
  indexCount=0
  xyz:Float32Array
  uv:Float32Array
  normal:Int8Array
  paint:Uint8Array
  index:Uint32Array
  constructor([vertices,indices]:number[]=[1024,2048]){
    this.xyz=new Float32Array(vertices*3)
    this.uv=new Float32Array(vertices*2)
    this.normal=new Int8Array(vertices*3)
    this.paint=new Uint8Array(vertices*4)
    this.index=new Uint32Array(Math.max(indices,3))
  }
  point(x:number,y:number,z:number,nx:number,ny:number,nz:number,c:number,k:number,u:number,v:number){
    if(import.meta.env.DEV&&!Number.isFinite(x+y+z))throw new Error('无效顶点 '+[x,y,z,k].join('/'))
    const i=this.count++
    if(k===42||k===43||k===16&&u>1.99)this.hasFoliage=true
    if(i*3>=this.xyz.length){
      const m=max(1024,Math.ceil(i*1.55))
      this.xyz=extend(this.xyz,m*3)
      this.uv=extend(this.uv,m*2)
      this.normal=extend(this.normal,m*3)
      this.paint=extend(this.paint,m*4)
    }
    this.xyz[i*3]=x;this.xyz[i*3+1]=y;this.xyz[i*3+2]=z
    this.uv[i*2]=u;this.uv[i*2+1]=v
    this.normal[i*3]=nx*127;this.normal[i*3+1]=ny*127;this.normal[i*3+2]=nz*127
    this.paint[i*4]=c>>>16;this.paint[i*4+1]=c>>>8;this.paint[i*4+2]=c;this.paint[i*4+3]=k
    return i
  }
  face(i:number,j:number,k:number){
    let a=this.indexCount
    if(a+3>this.index.length)this.index=extend(this.index,Math.ceil(this.index.length*1.6))
    this.index[a++]=i;this.index[a++]=j;this.index[a++]=k
    this.indexCount=a
  }
  pair(i:number){this.face(i,i+1,i+2);this.face(i,i+2,i+3)}
  finish(){
    const g=new T.BufferGeometry()
    const packed=this.xyz.length===this.count*3
    const positions=packed?this.xyz:this.xyz.slice(0,this.count*3)
    g.setAttribute('position',new T.BufferAttribute(positions,3))
    g.setAttribute('normal',new T.BufferAttribute(packed?this.normal:this.normal.slice(0,this.count*3),3,true))
    g.setAttribute('uv',new T.BufferAttribute(packed?this.uv:this.uv.slice(0,this.count*2),2))
    g.setAttribute('paint',new T.BufferAttribute(packed?this.paint:this.paint.slice(0,this.count*4),4,true))
    g.setIndex(new T.BufferAttribute(this.count<65535?new Uint16Array(this.index.subarray(0,this.indexCount)):this.indexCount===this.index.length?this.index:this.index.slice(0,this.indexCount),1))
    boundPositions(g,positions)
    return g
  }
}
export interface SignPacker{
  slot(text:string,fg:number,bg:number,style:string):number
  strip?(text:string,fg:number,bg:number):number
}
// Tall artwork grows from the front of the page. Short plaques are packed
// two to a tile from the back. Slots never move after geometry has its UVs.
export const signs={columns:8,rows:24,width:512,height:256} as const
export const signCells=signs.columns*signs.rows
export function signTile(slot:number){
  const {columns,width,height}=signs
  const half=slot>=signCells
  const cell=half?signCells-1-((slot-signCells)>>1):slot
  return {x:cell%columns*width,y:Math.floor(cell/columns)*height+(half&&(slot-signCells)%2?height/2:0),
    h:half?height/2:height}
}
export function signUV(slot:number):[number,number,number,number]{
  const {columns,rows,width,height}=signs
  const {x,y,h}=signTile(slot)
  const pad=lite?1.4:.7
  return [(x+pad)/(columns*width),(y+pad)/(rows*height),(x+width-pad)/(columns*width),(y+h-pad)/(rows*height)]
}
export interface Cluster {
  mesh:T.Mesh; tier:Level; center:T.Vector3; radius:number
  wind?:boolean;bounds?:T.Box3
}
export class GeometrySet {
  walls?:SolidOcclusion
  // Only opaque permanent top faces, never invisible movement proxies.
  readonly decks:Body[]=[]
  private detailCasters:T.Mesh[]=[]
  private castingDetail=false
  batches=new Map<number,Batch>()
  clusters:Cluster[]=[]
  allocationHints?:Record<number,[number,number]>
  constructor(public space:Space,public atlas:SignPacker,public movable=false){}
  get(x:number,z:number,level:Level){
    const k=this.movable?0:level===4?262144+Math.floor((Math.atan2(z,x)+Math.PI)*4):(level*65536+(Math.floor(x/48)+128)*256+Math.floor(z/48)+128)
    let b=this.batches.get(k)
    if(!b)this.batches.set(k,b=new Batch(this.movable?undefined:reserve[k]))
    return b
  }
  finish(mat:T.Material,group:T.Object3D,shadow=true,world=false){
    const cells=world&&!this.movable?new SceneryCells():undefined
    const instances:Cluster[]=[]
    if(cells)this.allocationHints={}
    for(const [key,data]of this.batches){
      const tier=(key>>16)as Level
      let part=0
      const emit=(g:T.BufferGeometry,wind?:boolean)=>{
        const mesh=new T.Mesh(g,mat)
        mesh.name='cell.'+key+(part?'.'+part:'')
        part++
        mesh.castShadow=shadow&&tier!==4&&tier!==3&&!(lite&&cells&&tier===2)
        if(mat?.userData?.depth&&(wind??data.hasFoliage))mesh.customDepthMaterial=mat.userData.depth
        mesh.receiveShadow=true
        group.add(mesh)
        const s=g.boundingSphere!
        this.clusters.push({mesh,tier,center:s.center,radius:s.radius,wind})
      }
      if(cells){
        this.allocationHints![key]=[data.count,data.indexCount]
        // Do not hold every source buffer until all the output cells exist.
        this.batches.delete(key)
        if(compact&&tier>0&&tier<4)collectBoxes(data,tier,mat,group,shadow,instances)
        cells.build(data,emit,tier===4)
      }else emit(data.finish())
    }
    this.batches.clear()
    if(compact&&cells){
      joinPrecisionCells(this.clusters)
      this.clusters.push(...instances)
    }
    // Keep leaf cutouts, fixtures and the small structural features that
    // actually cast a useful shadow. The third layer contains fine relief
    // and deliberately stays out of the island-wide depth atlas.
    if(lite&&cells&&shadow)for(const c of this.clusters){
      if(c.tier===2&&(!compact||!c.wind))this.detailCasters.push(c.mesh)
    }
    return this.clusters
  }
  cull(camera:T.Vector3,quality:number,overview=false,zoom=1,bakeShadows=false){
    const bands=detailBands[quality]
    if(lite&&this.castingDetail!==(quality===2)){
      this.castingDetail=quality===2
      for(const m of this.detailCasters)m.castShadow=this.castingDetail
    }
    for(const c of this.clusters){
      if(overview){c.mesh.visible=c.tier!==4;continue}
      // The cached sun map must not depend on which side of the island
      // happened to be in range when the clock changed.
      if(c.tier===0||c.tier===4||bakeShadows&&c.mesh.castShadow){
        c.mesh.visible=true;continue
      }
      // No visible part of a cell is dropped until the *nearest* edge is
      // outside the fade. Allow for wind deflection and a small dead zone
      // beyond zero coverage to avoid toggling a batch on a cell boundary.
      const limit=bands[c.tier].y*zoom+(c.mesh.visible?6:1)
      const box=c.bounds??c.mesh.geometry.boundingBox!
      const dx=max(0,box.min.x-camera.x,camera.x-box.max.x)
      const dy=max(0,box.min.y-camera.y,camera.y-box.max.y)
      const dz=max(0,box.min.z-camera.z,camera.z-box.max.z)
      c.mesh.visible=dx*dx+dy*dy+dz*dz<limit*limit
    }
  }
}
export const horiz:XZ[]=[[0,0],[0,1],[1,1],[1,0]]
export class Build {
  readonly c:number;readonly s:number
  constructor(public geo:GeometrySet, public x=0,public y=0,public z=0, public yaw=0,public level:Level=0,
    private readonly reduction=compact?2:lite?1:0){
    this.c=cos(yaw);this.s=sin(yaw)
  }
  get space(){return this.geo.space}
  at(x=0,y=0,z=0,yaw=0,level=this.level){
    return new Build(this.geo,this.x+this.c*x+this.s*z,this.y+y,this.z+this.c*z-this.s*x,this.yaw+yaw,level,this.reduction)
  }
  detail(tier:Level=1){return this.at(0,0,0,0,tier)}
  // Furnishings are inspected at arm's length. Preserve their authored
  // profiles on balanced and high. Only the low tier takes the
  // normal fluent curve reduction on these branches of the building.
  finishing(){return new Build(this.geo,this.x,this.y,this.z,this.yaw,this.level,compact?1:0)}
  p(x:number,y:number,z:number):Pt{return [this.x+this.c*x+this.s*z,this.y+y,this.z+this.c*z-this.s*x]}
  v(x:number,y:number,z:number){return vec(...this.p(x,y,z))}
  xz(x:number,z:number):XZ{return [this.x+this.c*x+this.s*z,this.z+this.c*z-this.s*x]}
  local(x:number,z:number):XZ{
    x-=this.x;z-=this.z
    return [this.c*x-this.s*z,this.s*x+this.c*z]
  }
  private batch(x:number,z:number){return this.geo.get(this.x+this.c*x+this.s*z,this.z+this.c*z-this.s*x,this.level)}
  private emit(b:Batch,p:Pt,n:Pt,c:number,k:Kind,uv:XZ){
    return b.point(this.x+this.c*p[0]+this.s*p[2],this.y+p[1],this.z+this.c*p[2]-this.s*p[0],
      this.c*n[0]+this.s*n[2],n[1],this.c*n[2]-this.s*n[0],c,k,uv[0],uv[1])
  }
  tri(a:Pt,b:Pt,c:Pt,col:number,k:Kind=0,uv?:XZ[],nc?:Pt[],colors?:number[]){
    // All faces in a terminal leaf share the same normal. Thin entire
    // terminal clusters over the textured canopy, never half a leaf.
    if(compact&&this.reduction===2&&!this.geo.movable&&this.level===3&&k===K.leaves&&nc&&
      nc[0]===nc[1]&&nc[1]===nc[2]&&(Math.floor(nc[0][0]*209+nc[0][2]*127)&3)!==0)return
    const pool=this.batch(a[0],a[2])
    const n=nc?nc[0]:normalOf(a,b,c)
    const i=this.emit(pool,a,n,colors?.[0]??col,k,uv?.[0]??noUv)
    this.emit(pool,b,nc?.[1]??n,colors?.[1]??col,k,uv?.[1]??noUv)
    this.emit(pool,c,nc?.[2]??n,colors?.[2]??col,k,uv?.[2]??noUv)
    pool.face(i,i+1,i+2)
  }
  quad(a:Pt,b:Pt,c:Pt,d:Pt,col:number,k:Kind=0,uv?:XZ[],nc?:Pt[],colors?:number[]){
    // Fine grooves duplicate the trunk surface. Preserve the original
    // bark and branch rings, and omit only narrow vertical relief strips.
    if(compact&&this.reduction===2&&!this.geo.movable&&this.level===2&&k===K.bark&&uv&&nc&&
      uv[0][0]===uv[1][0]&&Math.abs(uv[2][0]-uv[0][0])<.028)return
    // Only standalone secondary sprays use a complete atlas tile here.
    // Leave the primary canopy and all connected willow strips intact.
    if(compact&&this.reduction===2&&!this.geo.movable&&this.level===2&&k===43&&uv&&nc&&
      Math.abs(uv[0][1]-uv[2][1])===.25&&
      (Math.floor(a[0]*177+a[1]*241+a[2]*137)&3)===0)return
    const pool=this.batch((a[0]+c[0])*.5,(a[2]+c[2])*.5)
    const n=nc?nc[0]:normalOf(a,b,c)
    const u=uv??horiz
    const i=this.emit(pool,a,n,colors?.[0]??col,k,u[0])
    this.emit(pool,b,nc?.[1]??n,colors?.[1]??col,k,u[1])
    this.emit(pool,c,nc?.[2]??n,colors?.[2]??col,k,u[2])
    this.emit(pool,d,nc?.[3]??n,colors?.[3]??col,k,u[3])
    pool.pair(i)
  }
  // y is the base of a box or a post. All dimensions refer to full extents.
  box(x:number,y:number,z:number,w:number,h:number,d:number,col:number,k:Kind=0){
    if(w<.0001||h<.0001||d<.0001)return
    const b=this.batch(x,z),cx=this.x+this.c*x+this.s*z,cz=this.z+this.c*z-this.s*x,base=this.y+y
    if(!this.geo.movable){
      if(this.level===0&&h>=2.3&&max(w,d)>=3.5){
        const walls=this.geo.walls??=new SolidOcclusion()
        walls.add(cx,base,cz,w,h,d,this.c,this.s,k)
      }
      if(compact&&this.level>0&&this.level<4)rememberBox(b,k,cx,base,cz,w,h,d,this.c,this.s)
    }
    const C=this.c,S=this.s
    const u=w*.5*C,v=w*.5*S,j=d*.5*S,l=d*.5*C
    const face=(px:number,py:number,pz:number,ax:number,ay:number,az:number,bx:number,by:number,bz:number,nx:number,ny:number,nz:number,du:number,dv:number)=>{
      const vertical=(k===K.wood||k===K.lacquer)&&du>dv
      const i=b.point(px,py,pz,nx,ny,nz,col,k,0,0)
      b.point(px+ax,py+ay,pz+az,nx,ny,nz,col,k,vertical?0:du,vertical?du:0)
      b.point(px+ax+bx,py+ay+by,pz+az+bz,nx,ny,nz,col,k,vertical?dv:du,vertical?du:dv)
      b.point(px+bx,py+by,pz+bz,nx,ny,nz,col,k,vertical?dv:0,vertical?0:dv)
      b.pair(i)
    }
    face(cx-u+j,base,cz+v+l,2*u,0,-2*v,0,h,0,S,0,C,w,h)
    face(cx+u-j,base,cz-v-l,-2*u,0,2*v,0,h,0,-S,0,-C,w,h)
    face(cx+u+j,base,cz-v+l,-2*j,0,-2*l,0,h,0,C,0,-S,d,h)
    face(cx-u-j,base,cz+v-l,2*j,0,2*l,0,h,0,-C,0,S,d,h)
    face(cx-u+j,base+h,cz+v+l,2*u,0,-2*v,-2*j,0,-2*l,0,1,0,w,d)
    face(cx-u-j,base,cz+v-l,2*u,0,-2*v,2*j,0,2*l,0,-1,0,w,d)
  }
  // Chamfered convex solid. Its 24 vertices each carry the normal of the
  // adjacent flat; tangent interpolation over bevels creates a rolled edge.
  bevel(x:number,y:number,z:number,w:number,h:number,d:number,col:number,k:Kind=0,radius=.025){
    if(w<.0001||h<.0001||d<.0001)return
    const r=min(w*.465,h*.465,d*.465,radius)
    // Keep the same closed solid and all six faces. Wide stair treads,
    // structural mouldings and rounded foreground furniture retain bevels.
    if(r<.0006||lite&&this.reduction&&!this.geo.movable&&this.level!==4&&
      !(w>=1&&d>=.18)&&(r<=.015||this.level>=1&&r<=.039||this.level>=2&&r<=.063||
        this.reduction===2&&this.level>=1&&r<=.095)){
      this.box(x,y,z,w,h,d,col,k)
      return
    }
    const b=this.batch(x,z),base=b.count
    for(let i=0;i<8;i++){
      const a=i&1?1:-1,c=i&2?1:-1,e=i&4?1:-1
      const A=x+a*(w*.5-r),B=y+h*.5+c*(h*.5-r),D=z+e*(d*.5-r)
      this.emit(b,[A+a*r,B,D],[a,0,0],col,k,[e*d*.5,c*h*.5])
      this.emit(b,[A,B+c*r,D],[0,c,0],col,k,[a*w*.5,e*d*.5])
      this.emit(b,[A,B,D+e*r],[0,0,e],col,k,[a*w*.5,c*h*.5])
    }
    for(const i of chamferIndices)b.face(base+i[0],base+i[1],base+i[2])
  }
  collider(x:number,y:number,z:number,w:number,h:number,d:number,feature:Feature='wall',surface:Substance='stone'){
    const [u,v]=this.xz(x,z)
    const body=new Body(u,v,w*.5,d*.5,this.y+y,this.y+y+h,this.yaw,surface,feature)
    return this.space.insert(body)
  }
  block(x:number,y:number,z:number,w:number,h:number,d:number,col:number,k:Kind=0,feature:Feature='wall',surface:Substance='stone'){
    this.box(x,y,z,w,h,d,col,k)
    const b=this.collider(x,y,z,w,h,d,feature,surface)
    if(!this.geo.movable&&this.level===0&&feature==='ground'&&w>=4&&d>=4&&h>.001&&
        (k===K.tile||k===K.paving||k===K.tileDark||k===K.road||k===K.wood))this.geo.decks.push(b)
    return b
  }
  disc(x:number,y:number,z:number,r:number,h:number,feature:Feature='prop',surface:Substance='stone'){
    const body=this.collider(x,y,z,2*r,h,2*r,feature,surface)
    body.radius=r
    if(feature==='tree'){body.noClimb=true}
    return body
  }
  flat(x:number,y:number,z:number,w:number,d:number,col:number,k:Kind=0){
    this.quad([x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2],col,k,[[0,0],[w,0],[w,d],[0,d]])
  }
  plate(poly:XZ[],y:number,col:number,k:Kind=0,uvScale=1){
    const tris=T.ShapeUtils.triangulateShape(poly.map(p=>new T.Vector2(...p)),[])
    for(const tri of tris){
      const a=poly[tri[0]],b=poly[tri[2]],c=poly[tri[1]]
      this.tri([a[0],y,a[1]],[b[0],y,b[1]],[c[0],y,c[1]],col,k,[a,b,c].map(([x,z])=>[x*uvScale,z*uvScale]))
    }
  }
  slab(poly:XZ[],y:number,top:number,col:number,k:Kind=0,solid?:Substance,feature:Feature='ground',side=col,sideKind:Kind=k){
    this.plate(poly,top,col,k)
    if(top>y){
      let u=0
      for(let i=0;i<poly.length;i++){
        const [x,z]=poly[i],[xx,zz]=poly[(i+1)%poly.length],v=u+hypot(xx-x,zz-z)
        this.quad([xx,y,zz],[x,y,z],[x,top,z],[xx,top,zz],side,sideKind,[[v,0],[u,0],[u,top-y],[v,top-y]])
        u=v
      }
    }
    if(solid){
      const b=this.space.polygon(poly.map(([x,z])=>this.xz(x,z)),this.y+y,this.y+top,solid,feature)
      if(!this.geo.movable&&this.level===0&&feature==='ground'&&b.ex>=2&&b.ez>=2&&
        (k===K.tile||k===K.paving||k===K.tileDark||k===K.road||k===K.wood||k===K.lawn))this.geo.decks.push(b)
      return b
    }
  }
  // +x along a segment, +z to its right on the site plan.
  span(a:XZ,b:XZ,y=0):[Build,number]{
    const dx=b[0]-a[0],dz=b[1]-a[1]
    return [this.at((a[0]+b[0])/2,y,(a[1]+b[1])/2,-Math.atan2(dz,dx)),hypot(dx,dz)]
  }
  // Capped tapered bars, with optional flat facets for carved timber or stone.
  tube(a:Pt,b:Pt,r:number,r2:number,col:number,n=8,k:Kind=0,caps=true,smooth=true){
    let tx=b[0]-a[0],ty=b[1]-a[1],tz=b[2]-a[2]
    const len=hypot(tx,ty,tz)
    if(len<.0001||r===0&&r2===0)return
    // Use the larger end of a taper to keep its silhouette. Intentionally
    // flat-sided architectural profiles keep their original facet angles.
    if(lite&&this.reduction&&!this.geo.movable&&this.level!==4&&smooth){
      const width=max(r,r2)
      const sides=this.reduction===2&&this.level>0?
        width<=.049?3:width<=.122?4:width<=.211?5:width<=.41?6:width<=.85?10:16:
        width<=.023?3:width<=.062?4:width<=.121?5:width<=.23?6:width<=.46?8:width<=.85?12:16
      n=min(n,sides+(this.level===0&&width>.023?2:0))
    }
    tx/=len;ty/=len;tz/=len
    let ux=1,uz=0
    if(Math.abs(ty)<.99999){const h=hypot(tx,tz);ux=tz/h;uz=-tx/h}
    const vx=ty*uz,vy=tz*ux-tx*uz,vz=-ty*ux
    const batch=this.batch(a[0],a[2])
    const tilt=(r-r2)/len,f=1/Math.sqrt(1+tilt*tilt)
    const base=batch.count
    const off=smooth?0:half*2/n
    const ring=circle(n),C=this.c,S=this.s,sides=smooth?1:2
    // These materials use world-space textures. Close their smooth rings
    // at the first pair of vertices instead of duplicating a UV seam.
    const wrap=compact&&smooth&&!this.geo.movable&&this.level!==4&&
      (k===K.plain||k===K.gold||k===K.enamel||k===K.bronze||k===K.car||k===K.panel)
    for(let i=0;i<=n;i++){
      if(wrap&&i===n){
        const u=base+(n-1)*2
        if(r!==0)batch.face(u,base,base+1)
        if(r2!==0)batch.face(u,base+1,u+1)
        break
      }
      const ang=ring[3*i],c=ring[3*i+1],s=ring[3*i+2]
      const x=ux*c+vx*s,y=vy*s,z=uz*c+vz*s
      const ax=a[0]+x*r,ay=a[1]+y*r,az=a[2]+z*r
      const bx=b[0]+x*r2,by=b[1]+y*r2,bz=b[2]+z*r2
      for(let q=0;q<sides;q++){
        const th=ang+off*(q===0?-1:1),co=smooth?c:cos(th),si=smooth?s:sin(th)
        const nx=(ux*co+vx*si+tx*tilt)*f,ny=(vy*si+ty*tilt)*f,nz=(uz*co+vz*si+tz*tilt)*f
        const wx=C*nx+S*nz,wz=C*nz-S*nx
        batch.point(this.x+C*ax+S*az,this.y+ay,this.z+C*az-S*ax,wx,ny,wz,col,k,r*ang,0)
        batch.point(this.x+C*bx+S*bz,this.y+by,this.z+C*bz-S*bx,wx,ny,wz,col,k,r*ang,len)
      }
      if(i>0){
        const u=base+i*2*sides
        if(r!==0)batch.face(u-2,u,u+1)
        if(r2!==0)batch.face(u-2,u+1,u-1)
      }
    }
    if(caps)for(let end=0;end<2;end++){
      const p=end?b:a,rr=end?r2:r
      if(rr<.001)continue
      const dir=end?1:-1
      const nx=C*(tx*dir)+S*(tz*dir),nz=C*(tz*dir)-S*(tx*dir)
      const root=batch.count
      for(let j=0;j<n;j++){
        const c=ring[j*3+1]*rr,s=dir*ring[j*3+2]*rr
        const x=p[0]+ux*c+vx*s,y=p[1]+vy*s,z=p[2]+uz*c+vz*s
        batch.point(this.x+C*x+S*z,this.y+y,this.z+C*z-S*x,nx,ty*dir,nz,col,k,c,s)
        if(j>=2)batch.face(root,root+j-1,root+j)
      }
    }
  }
  post(x:number,y:number,z:number,r:number,h:number,col:number,n=10,k:Kind=0,r2=r){
    this.tube([x,y,z],[x,y+h,z],r,r2,col,n,k)
  }
  rod(a:Pt,b:Pt,r:number,col:number,k:Kind=0,n=6){
    this.tube(a,b,r,r,col,n,k,false)
  }
  beam(a:Pt,b:Pt,w:number,h:number,col:number,k:Kind=0){
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],d=hypot(x,z),l=hypot(d,y)
    if(l<.001)return
    if(d<.0001){this.box(a[0],min(a[1],b[1]),a[2],w,Math.abs(y),h,col,k);return}
    if(Math.abs(y)<.0001){const [g,len]=this.span([a[0],a[2]],[b[0],b[2]],a[1]);g.box(0,-h/2,0,len,h,w,col,k);return}
    const f=(p:Pt,i:number,j:number):Pt=>[p[0]+i*w/2*z/d-j*h/2*x*y/d/l,p[1]+j*h/2*d/l,p[2]-i*w/2*x/d-j*h/2*z*y/d/l]
    const v=(p:Pt)=>[f(p,1,1),f(p,1,-1),f(p,-1,-1),f(p,-1,1)]
    const u=v(a),v2=v(b)
    this.quad(u[0],u[1],u[2],u[3],col,k)
    this.quad(v2[0],v2[3],v2[2],v2[1],col,k)
    for(let i=0;i<4;i++){const j=(i+1)%4,wide=i%2?w:h;this.quad(u[i],v2[i],v2[j],u[j],col,k,[[0,0],[0,l],[wide,l],[wide,0]])}
  }
  oval(x:number,y:number,z:number,rx:number,ry:number,rz:number,col:number,k:Kind=0,n=8,rows=5,irregular=0){
    if(lite&&this.reduction&&!this.geo.movable&&this.level!==4){
      const r=max(rx,ry,rz)
      const slices=r<.039?4:r<.114?5:r<.26?6:r<.52?8:r<1.25?10:14
      n=min(n,slices+(this.level===0?2:this.reduction===2&&slices>4?-1:0))
      rows=min(rows,max(3,Math.ceil(n*.5)))
    }
    const pool=this.batch(x,z),start=pool.count
    const even=circle(n),odd=circle(n,true),C=this.c,S=this.s
    for(let j=0;j<=rows;j++){
      const th=j*2*half/rows
      const sy=-cos(th),rad=sin(th),shade=k===K.leaf||k===K.hedge?tint(col,.91+.12*sy):col
      const ring=j%2?odd:even
      for(let i=0;i<n;i++){
        const sx=ring[3*i+1]*rad,sz=ring[3*i+2]*rad
        const f=irregular?1+irregular*sin(19.32*i+7.23*j+z)*rad:1
        const normX=sx/rx,normY=sy/ry,normZ=sz/rz,inv=1/(hypot(normX,normY,normZ)||1)
        const px=x+rx*sx*f,py=y+ry*sy*f,pz=z+rz*sz*f,nx=normX*inv,nz=normZ*inv
        const v=pool.point(this.x+C*px+S*pz,this.y+py,this.z+C*pz-S*px,C*nx+S*nz,normY*inv,C*nz-S*nx,shade,k,sx,sy)
        if(j>0){
          const next=i===n-1?start+j*n:v+1
          if(j>1)pool.face(v-n,v,next-n)
          if(j<rows)pool.face(next-n,v,next)
        }
      }
    }
  }
  // Label quads are part of the world geometry and share a single local texture.
  sign(x:number,y:number,z:number,w:number,h:number,text:string,fg:number,bg:number,style='plaque'){
    const atlas=this.geo.atlas
    const slot=style==='plate'&&h<=.30&&w<=1.5&&atlas.strip?
      atlas.strip(text,fg,bg):atlas.slot(text,fg,bg,style)
    const [u0,v0,u1,v1]=signUV(slot)
    const turn=style==='vertical'
    // RGB for signs comes from the lettering atlas. Use two of the spare
    // vertex channels to tell a powered marquee from a small printed label,
    // even when both occupy an identical area in the shared atlas.
    const marquee=(style==='modern'||style.startsWith('tenant/'))&&w>=2.4&&h>=.64
    const shop=!turn&&w>=2.6&&h>=.58&&(style==='plaque'||style==='plate')
    const tag=marquee?0xffeaff:shop?0xffffeb:0xffffff
    this.quad([x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z],tag,K.sign,
      turn?[[u0,v0],[u0,v1],[u1,v1],[u1,v0]]:[[u0,v1],[u1,v1],[u1,v0],[u0,v0]])
  }
  // Ramp and stairs ascend toward local -Z. Floors are continuous for movement.
  incline(x:number,y:number,z:number,w:number,rise:number,depth:number,col:number,k:Kind=0,sub:Substance='stone',steps=0,thickness=-1){
    const g=this.at(x,y,z)
    if(steps){
      for(let i=0;i<steps;i++){
        const front=depth/2-i*depth/steps
        const h=(i+1)*rise/steps
        const base=thickness>0?h-thickness:0
        g.bevel(0,base-.025,front-.5*depth/steps,w,h-base+.025,depth/steps+.008,col,k,.012)
        if(depth/steps>.15)g.detail(2).bevel(0,h-.039,front+.003,w+.015,.038,.045,tint(col,1.08),k,.007)
      }
    }else{
      const a:Pt=[-w/2,0,depth/2],b:Pt=[w/2,0,depth/2],c:Pt=[w/2,rise,-depth/2],d:Pt=[-w/2,rise,-depth/2]
      g.quad(a,b,c,d,col,k,[[0,0],[w,0],[w,depth],[0,depth]])
      for(const s of [-1,1])g.quad([w/2*s,-.12,depth/2],[w/2*s,0,depth/2],[w/2*s,rise,-depth/2],[w/2*s,thickness>0?rise-thickness:-.12,-depth/2],tint(col,.88),k)
      if(thickness<=0)g.box(0,0,-depth/2+.025,w,rise-.01,.05,col,k)
    }
    const bottom=thickness>0?-thickness:-.15
    const b=g.collider(0,bottom,0,w,rise-bottom,depth,'stairs',sub)
    b.cap=(xx,zz)=>g.y+rise*min(1,max(0,.5-((xx-g.x)*g.s+(zz-g.z)*g.c)/depth))
    if(steps)b.tread=rise/steps
    return b
  }
}
const chamferIndices=(()=>{
  const idx:Pt[]=[],q=(a:number,b:number,c:number,d:number)=>idx.push([a,b,c],[a,c,d])
  for(let i=0;i<8;i++){
    const a=i*3
    if(i===1||i===2||i===4||i===7)idx.push([a,a+1,a+2])
    else idx.push([a,a+2,a+1])
    for(let j=0;j<3;j++){
      const k=(j+1)%3,l=(j+2)%3
      if((i&(1<<j))===0){
        const b=(i|(1<<j))*3
        if(!!(i&(1<<k))===!!(i&(1<<l)))q(a+k,a+l,b+l,b+k)
        else q(a+k,b+k,b+l,a+l)
      }
      if(i===0||i===(1<<j)){
        const b=(i|(1<<k))*3+j,c=(i|(1<<l))*3+j,d=(i|(1<<k)|(1<<l))*3+j
        if(i)q(a+j,b,d,c)
        else q(a+j,c,d,b)
      }
    }
  }
  return idx
})()
export function along(poly:XZ[],fn:(a:XZ,b:XZ,i:number)=>void,close=true){
  for(let i=0;i<poly.length-(close?0:1);i++)fn(poly[i],poly[(i+1)%poly.length],i)
}
export function strip(g:Build,points:XZ[],width:number,y:number,col:number,k:Kind=0,closed=false){
  const left:XZ[]=[],right:XZ[]=[]
  const n=points.length
  for(let i=0;i<n;i++){
    const a=points[(i-1+n)%n],p=points[i],b=points[(i+1)%n]
    let ax=p[0]-a[0],az=p[1]-a[1],bx=b[0]-p[0],bz=b[1]-p[1]
    const la=hypot(ax,az)||1,lb=hypot(bx,bz)||1
    ax/=la;az/=la;bx/=lb;bz/=lb
    if(!closed&&i===0){ax=bx;az=bz}
    if(!closed&&i===n-1){bx=ax;bz=az}
    const off=.5*width/max(.62,1+ax*bx+az*bz)
    const dx=(az+bz)*off,dz=-(ax+bx)*off
    left.push([p[0]+dx,p[1]+dz]);right.push([p[0]-dx,p[1]-dz])
  }
  let u=0
  along(points,(a,b,i)=>{
    const j=(i+1)%n,v=u+hypot(b[0]-a[0],b[1]-a[1])
    const q=(p:XZ):Pt=>[p[0],y,p[1]]
    // A tightly folded offset path can taper to a point at an inside bend.
    // Emit only the supported wedge, leaving its original UV anchors intact.
    const w0=hypot(left[i][0]-right[i][0],left[i][1]-right[i][1])
    const w1=hypot(left[j][0]-right[j][0],left[j][1]-right[j][1])
    if(w0>.00001&&w1>.00001)g.quad(q(right[i]),q(right[j]),q(left[j]),q(left[i]),col,k,[[u,0],[v,0],[v,width],[u,width]])
    else if(w0>.00001)g.tri(q(right[i]),q(right[j]),q(left[i]),col,k,[[u,0],[v,0],[u,width]])
    else if(w1>.00001)g.tri(q(right[i]),q(right[j]),q(left[j]),col,k,[[u,0],[v,0],[v,width]])
    u=v
  },closed)
  return {left,right}
}
export function sample(a:Pt,b:Pt,t:number):Pt{return [mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]}
