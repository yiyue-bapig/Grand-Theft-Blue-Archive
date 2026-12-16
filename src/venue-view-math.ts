import {Matrix4,Plane,Quaternion,Vector3,Vector4,type PerspectiveCamera} from 'three'
import {across,depth,type DoorEnd,type DoorView} from './venue-door'
import {PI,abs,clamp,cos,max,min,mix,sin,vec} from './math'

// Both +Z axes face their respective visitor. Reversing the normal and X
// together gives a proper rotation, preserving handedness and camera roll.
export function doorMatrix(from:DoorEnd,to:DoorEnd,out=new Matrix4()){
  const a=to.yaw-from.yaw+PI,c=cos(a),s=sin(a),p=from.floor,q=to.floor
  return out.set(
    c,0,s,q[0]-c*p[0]-s*p[2],
    0,1,0,q[1]-p[1],
    -s,0,c,q[2]+s*p[0]-c*p[2],
    0,0,0,1)
}
export function lensRange(cam:PerspectiveCamera,near:number,far:number){
  // Alter only depth. The player's exact shoulder offset, roll, magnification
  // and projection centre must survive a temporary view of the other side.
  cam.near=near;cam.far=far
  const m=cam.projectionMatrix.elements
  m[10]=-(far+near)/(far-near)
  m[14]=-2*far*near/(far-near)
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
}
// Negative signed depth alone also includes a camera looking down an
// alley beside the shop. Only a sight line through the opening can cross.
export function reachesDoor(d:DoorView,p:Vector3,eye:Vector3){
  const e=d.inside?d.room:d.outside
  const a=depth(e,p),b=depth(e,eye)
  if(a<-.42||a>10.4||abs(across(e,p))>10.4)return false
  const t=a>b?clamp(a/(a-b),0,1):1
  const x=mix(across(e,p),across(e,eye),t)
  const y=mix(p.y+1.18,eye.y,t)-e.floor[1]
  return abs(x)<d.width*.5+.43&&y>-.21&&y<d.height+.31
}
const planeValue=(p:Vector4,n:number)=>n===0?p.w-.000001:
  n===1?p.w-p.x:n===2?p.w+p.x:n===3?p.w-p.y:p.w+p.y
const poly=()=>Array.from({length:12},()=>new Vector4())

export class DoorProjection{
  readonly portal=new Matrix4()
  readonly crop=new Vector4()
  private readonly clip=new Matrix4()
  private readonly panel=new Matrix4()
  private readonly plane=new Plane()
  private readonly normal=vec()
  private readonly origin=vec()
  private readonly corner=new Vector4()
  private readonly qa=new Quaternion()
  private readonly left=poly()
  private readonly right=poly()
  private readonly up=new Vector3(0,1,0)
  /** Clip the door in homogeneous coordinates *before* division by w.
   * Near a jamb two corners may already be behind the camera. */
  aperture(eye:PerspectiveCamera,end:DoorEnd,width:number,height:number){
    const p=end.floor
    this.portal.makeRotationY(end.yaw).scale(this.normal.set(width,height,1))
    this.portal.setPosition(p[0],p[1]+.5*height,p[2])
    this.clip.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse).multiply(this.portal)
    let a=this.left,b=this.right,count=4
    for(let i=0;i<4;i++)a[i].set(i===1||i===2?.5:-.5,i>=2?.5:-.5,0,1).applyMatrix4(this.clip)
    for(let side=0;side<5;side++){
      let n=0,last=a[count-1],d0=planeValue(last,side)
      for(let i=0;i<count;i++){
        const v=a[i],d1=planeValue(v,side)
        if((d1>=0)!==(d0>=0))b[n++].lerpVectors(last,v,d0/(d0-d1))
        if(d1>=0)b[n++].copy(v)
        d0=d1;last=v
      }
      if(n<3)return false
      const temp=a;a=b;b=temp;count=n
    }
    let lo=1,hi=-1,bottom=1,top=-1
    for(let i=0;i<count;i++){
      const p=a[i],x=p.x/p.w,y=p.y/p.w
      lo=min(lo,x);hi=max(hi,x);bottom=min(bottom,y);top=max(top,y)
    }
    if(!(hi-lo>.00001&&top-bottom>.00001))return false
    // Guard two texels at the edge of the live render region.
    lo=max(-1,lo-.007);hi=min(1,hi+.007)
    bottom=max(-1,bottom-.007);top=min(1,top+.007)
    this.crop.set((lo+1)*.5,(bottom+1)*.5,(hi-lo)*.5,(top-bottom)*.5)
    return true
  }
  /** The virtual eye sits behind the destination wall. Replace projection
   * row Z by its door plane, retaining the projected X, Y and W exactly. */
  partner(eye:PerspectiveCamera,cam:PerspectiveCamera,from:DoorEnd,to:DoorEnd,link:Matrix4,far:number){
    cam.position.copy(eye.position).applyMatrix4(link)
    this.qa.setFromAxisAngle(this.up,to.yaw-from.yaw+PI)
    cam.quaternion.multiplyQuaternions(this.qa,eye.quaternion)
    cam.fov=eye.fov;cam.aspect=eye.aspect;cam.zoom=eye.zoom
    cam.updateMatrixWorld(true)
    const c=this.crop
    this.panel.makeScale(1/c.z,1/c.w,1).setPosition((1-2*c.x-c.z)/c.z,(1-2*c.y-c.w)/c.w,0)
    cam.projectionMatrix.multiplyMatrices(this.panel,eye.projectionMatrix)
    lensRange(cam,eye.near,far)
    this.normal.set(sin(to.yaw),0,cos(to.yaw))
    this.origin.fromArray(to.floor).addScaledVector(this.normal,.0006)
    this.plane.setFromNormalAndCoplanarPoint(this.normal,this.origin).applyMatrix4(cam.matrixWorldInverse)
    const {normal:n,constant:d}=this.plane
    const q=this.corner.set(n.x<0?-1:1,n.y<0?-1:1,1,1).applyMatrix4(cam.projectionMatrixInverse)
    const denom=n.x*q.x+n.y*q.y+n.z*q.z+d*q.w
    if(!(denom>.000001&&d<0))return false
    const k=2/denom,e=cam.projectionMatrix.elements
    e[2]=k*n.x-e[3];e[6]=k*n.y-e[7]
    e[10]=k*n.z-e[11];e[14]=k*d-e[15]
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
    return true
  }
}
