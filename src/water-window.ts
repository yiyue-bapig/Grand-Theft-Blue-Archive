import {Frustum,type Matrix4,type PerspectiveCamera,type Vector3} from 'three'
import type {Body} from './space'
import type {SolidOcclusion} from './solid-occlusion'
import {abs,max,min} from './math'

// Bound the visible water analytically in the CURRENT camera. Each column
// starts with all downward rays. From above an opaque deck, a ray which
// reaches the lake has to cross a deck edge before descending below its
// top. This remains true for concave islands and for a raised bridge.
const strips=16
export class WaterWindow {
  private lower=new Float64Array(strips)
  private upper=new Float64Array(strips)
  private distance=new Float64Array(strips)
  private view=new Frustum()
  left=-1;right=1;bottom=-1;top=1
  private floor(body:Body,eye:Vector3,camera:PerspectiveCamera){
    const h=eye.y-body.top+.024,p=camera.projectionMatrix.elements,m=camera.matrixWorld.elements
    // matrixWorld stores the camera axes in columns. Project each world
    // edge onto the right and forward axes used by the water rays below.
    const X=p[0]*m[0],Y=p[0]*m[1],Z=p[0]*m[2]
    const forwardX=-m[8],forwardY=-m[9],forwardZ=-m[10],offset=p[8]
    const depth=this.distance
    depth.fill(Infinity)
    const points=body.poly,n=points?points.length:4
    let ax=0,aw=0
    for(let j=-1;j<n;j++){
      const k=j<0?n-1:j
      const u=k===0||k===3?-body.hw:body.hw,v=k<2?-body.hd:body.hd
      const x=(points?points[k][0]:body.x+body.c*u+body.s*v)-eye.x
      const z=(points?points[k][1]:body.z-body.s*u+body.c*v)-eye.z
      const bx=x*X+z*Z,bw=x*forwardX+z*forwardZ
      if(j>=0&&max(aw,bw)+max(0,-forwardY*h)>-.05){
        // Clip each edge to a column. Use the most permissive point on
        // the vertical segment [deck,eye] for each clip plane separately.
        for(let i=0;i<strips;i++){
          const l=2*i/strips-1+offset,r=l+2/strips
          const a=max(0,(l*forwardY-Y)*h)+.032,b=max(0,(Y-r*forwardY)*h)+.032
          const al=ax-l*aw+a,bl=bx-l*bw+a,ar=r*aw-ax+b,br=r*bw-bx+b
          if((al<0&&bl<0)||(ar<0&&br<0))continue
          const from=max(al<0?al/(al-bl):0,ar<0?ar/(ar-br):0)
          const to=min(bl<0?al/(al-bl):1,br<0?ar/(ar-br):1)
          if(from<=to)depth[i]=min(depth[i],aw+(bw-aw)*(bw>=aw?from:to))
        }
      }
      ax=bx;aw=bw
    }
    for(let i=0;i<strips;i++){
      const d=depth[i]+min(0,-h*forwardY)-.037
      if(d<=0)continue
      const side=(p[8]+(2*i+1)/strips-1)*m[1]/p[0]+abs(m[1]/p[0])/strips
      this.lower[i]=max(this.lower[i],(m[9]-side-h/d)*p[5]/m[5]-p[9]-.006)
    }
  }
  visible(cam:PerspectiveCamera,matrix:Matrix4,level:number,floors:Body[],walls?:SolidOcclusion){
    this.left=this.bottom=-1;this.right=this.top=1
    const m=cam.matrixWorld.elements,p=cam.projectionMatrix.elements,eye=cam.position
    if(eye.y<level+.12||m[5]<.15||p[0]<=0||p[5]<=0)return true
    const drop=(eye.y-level-.03)/cam.far
    this.lower.fill(-1)
    for(let i=0;i<strips;i++){
      const side=(p[8]+(2*i+1)/strips-1)*m[1]/p[0]-abs(m[1]/p[0])/strips
      this.upper[i]=min(1,(m[9]-side-drop)*p[5]/m[5]-p[9]+.006)
    }
    const clearance=cam.near*Math.hypot(1,(1+abs(p[8]))/p[0],(1+abs(p[9]))/p[5])+.1
    for(const b of floors){
      if(b.top>level+.1&&eye.y>b.top+clearance&&b.contains(eye.x,eye.z))this.floor(b,eye,cam)
    }
    walls?.select(cam,this.view.setFromProjectionMatrix(matrix),level)
    this.bottom=this.left=1;this.top=this.right=-1
    for(let i=0;i<strips;i++){
      const a=2*i/strips-1,b=a+2/strips,l=this.lower[i],h=this.upper[i]
      if(l>h||walls?.coversLake(cam,a,b,l,h))continue
      this.left=min(this.left,a);this.right=max(this.right,b)
      this.bottom=min(this.bottom,l);this.top=max(this.top,h)
    }
    return this.top>=this.bottom
  }
}
