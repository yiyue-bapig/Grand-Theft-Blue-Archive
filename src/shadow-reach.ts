import {Frustum,Matrix4,Vector3,type Box3,type PerspectiveCamera,type DirectionalLight} from 'three'

// A moving caster can be offscreen and still project onto a receiver.
// Intersect its entire swept volume along the sunlight direction with
// each eye. Never apply this test to a persistent static depth cache.
class Receiver {
  private readonly volume=new Frustum()
  private readonly slope=new Float64Array(6)
  set(clip:Matrix4,toSun:Vector3,plane?:number){
    const faces=this.volume.setFromProjectionMatrix(clip).planes
    for(let i=0;i<6;i++){
      const face=faces[i],n=face.normal
      if(plane!==undefined){
        // Reflect a plane into the virtual camera's half space.
        face.constant+=2*plane*n.y
        n.y=-n.y
      }
      this.slope[i]=n.dot(toSun)
    }
  }
  sees(b:Box3){
    let enter=0,leave=Infinity
    const faces=this.volume.planes,a=b.min,c=b.max
    for(let j=0;j<6;j++){
      const {normal:n,constant:k}=faces[j],s=this.slope[j]
      // The full PCF footprint, receiver bias and the camera near plane
      // are much narrower than this one metre expansion.
      const d=n.x*(n.x<0?a.x:c.x)+n.y*(n.y<0?a.y:c.y)+n.z*(n.z<0?a.z:c.z)+k+1
      if(s>1e-9)leave=Math.min(leave,d/s)
      else if(s< -1e-9)enter=Math.max(enter,d/s)
      else if(d<-.001)return false
      if(enter>leave)return false
    }
    return true
  }
}

export class ShadowReach {
  private readonly views=[new Receiver(),new Receiver(),new Receiver()]
  private readonly sun=new Vector3()
  private readonly matrix=new Matrix4()
  private readonly lens=new Matrix4()
  private count=0
  set(eye:PerspectiveCamera|undefined,light:DirectionalLight,lake?:number,wet?:number){
    this.count=0
    if(!eye)return
    const p=this.lens.copy(eye.projectionMatrix).elements
    // A portal projection is asymmetric. In that case the regular light
    // frustum alone remains authoritative.
    if(p[8]!==0||p[9]!==0)return
    this.sun.subVectors(light.position,light.target.position).normalize()
    const m=this.matrix.multiplyMatrices(this.lens,eye.matrixWorldInverse)
    this.views[this.count++].set(m,this.sun)
    if(lake===undefined&&wet===undefined)return
    // Cover the entire overscan, including distortion and highlight taps.
    p[0]*=.928;p[5]*=.928
    m.multiplyMatrices(this.lens,eye.matrixWorldInverse)
    if(lake!==undefined)this.views[this.count++].set(m,this.sun,lake)
    if(wet!==undefined)this.views[this.count++].set(m,this.sun,wet)
  }
  hidden(box:Box3){
    for(let i=0;i<this.count;i++)if(this.views[i].sees(box))return false
    return this.count>0
  }
}
