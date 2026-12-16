import {Box3,Vector3,type Camera,type Frustum,type PerspectiveCamera} from 'three'

type Wall={x:number;z:number;y:number;top:number;ux:number;uz:number;half:number;thickness:number;bounds:Box3;weight:number}
const wallKinds=new Set([0,1,2,3,4,6,11,22,25,33,39,45,46,48])

// A proof of complete occlusion: the entire tested box must lie behind a
// single opaque wall and inside the four planes through its inset edges.
// A box touching any edge remains visible. This never uses last frame's eye.
class Wedge {
  private planes=new Float64Array(20)
  private plane(i:number,x:number,y:number,z:number,w:number,eye:Vector3){
    const p=this.planes
    p[i]=x;p[i+1]=y;p[i+2]=z;p[i+3]=w+x*eye.x+y*eye.y+z*eye.z
  }
  set(w:Wall,eye:Vector3,clip:number){
    const x=w.x-eye.x,z=w.z-eye.z,u=x*w.ux+z*w.uz
    const side=Math.sign(z*w.ux-x*w.uz)
    const fx=-side*w.uz,fz=side*w.ux,d=x*fx+z*fz
    const left=(u-w.half)/d,right=(u+w.half)/d
    const lower=(Math.max(clip+.12,w.y)-eye.y)/d,upper=(w.top-eye.y)/d
    this.plane(0,fx,0,fz,d+w.thickness,eye)
    this.plane(4,w.ux-left*fx,0,w.uz-left*fz,0,eye)
    this.plane(8,right*fx-w.ux,0,right*fz-w.uz,0,eye)
    this.plane(12,-lower*fx,1,-lower*fz,0,eye)
    this.plane(16,upper*fx,-1,upper*fz,0,eye)
  }
  covers(box:Box3){
    const p=this.planes,a=box.min,b=box.max
    for(let i=0;i<20;i+=4){
      const x=p[i],y=p[i+1],z=p[i+2]
      if(x*(x<0?b.x:a.x)+y*(y<0?b.y:a.y)+z*(z<0?b.z:a.z)<=p[i+3])return false
    }
    return true
  }
  // A downward lake ray inside the inset rectangle hits the wall above
  // the lake. Test all four corners at once by minimising each linear
  // inequality over the given screen rectangle. Leave edge pixels live.
  coversLake(cam:PerspectiveCamera,left:number,right:number,lo:number,hi:number){
    const m=cam.matrixWorld.elements,k=cam.projectionMatrix.elements,p=this.planes
    for(let i=4;i<20;i+=4){
      const x=p[i],y=p[i+1],z=p[i+2]
      const u=(x*m[0]+y*m[1]+z*m[2])/k[0],v=(x*m[4]+y*m[5]+z*m[6])/k[5]
      if(u*((u<0?right:left)+k[8])+v*((v<0?hi:lo)+k[9])-x*m[8]-y*m[9]-z*m[10]<.003)return false
    }
    return true
  }
}

export class SolidOcclusion {
  private walls:Wall[]=[]
  private chosen:Wall[]=[]
  private wedges=Array.from({length:8},()=>new Wedge())
  private count=0
  // Only actual, immutable, closed boxes in the permanent distance tier.
  // Collision proxies may cover windows or doors so cannot be used here.
  add(x:number,y:number,z:number,w:number,h:number,d:number,c:number,s:number,k:number){
    if(!wallKinds.has(k)||h*Math.max(w,d)<15)return
    const ux=w>=d?c:s,uz=w>=d?-s:c,half=Math.max(w,d)*.5-.12
    const ex=Math.abs(ux)*half,ez=Math.abs(uz)*half,top=y+h-.12
    const bounds=new Box3(new Vector3(x-ex,y+.12,z-ez),new Vector3(x+ex,top,z+ez))
    this.walls.push({x,y:y+.12,z,top,ux,uz,half,thickness:Math.min(w,d)*.5+.12,bounds,weight:0})
  }
  select(cam:Camera,frustum:Frustum,clip=-Infinity){
    this.count=0
    const lens=cam as PerspectiveCamera
    if(!lens.isPerspectiveCamera)return
    const eye=cam.position,chosen=this.chosen
    chosen.length=0
    const inv=lens.projectionMatrixInverse.elements
    const guard=Math.max(1,lens.near*Math.hypot(1,inv[0],inv[5])+.2)
    for(const wall of this.walls){
      if(wall.top<=clip+.5)continue
      const x=wall.x-eye.x,z=wall.z-eye.z,d2=x*x+z*z
      if(d2>90*90)continue
      const distance=Math.abs(z*wall.ux-x*wall.uz)
      if(distance<=wall.thickness+guard||!frustum.intersectsBox(wall.bounds))continue
      const y=(wall.top+wall.y)*.5-eye.y,dist2=d2+y*y
      const weight=wall.half*(wall.top-wall.y)*distance/(dist2*Math.sqrt(dist2))
      if(weight<.007)continue
      let at=chosen.length
      while(at&&chosen[at-1].weight<weight)at--
      if(at>=this.wedges.length)continue
      wall.weight=weight
      chosen.splice(at,0,wall)
      if(chosen.length>this.wedges.length)chosen.pop()
    }
    for(const w of chosen)this.wedges[this.count++].set(w,eye,clip)
  }
  hidden(box:Box3){
    for(let i=0;i<this.count;i++)if(this.wedges[i].covers(box))return true
    return false
  }
  coversLake(cam:PerspectiveCamera,left:number,right:number,lo:number,hi:number){
    for(let i=0;i<this.count;i++)if(this.wedges[i].coversLake(cam,left,right,lo,hi))return true
    return false
  }
}
