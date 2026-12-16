import {Matrix4,Vector4,type Object3D} from 'three'
import {clamp} from './math'
import type {Body,Space} from './space'

// Distances along the forward axis of a lamp, with the same slope samples
// as headlights.glsl. Two fans let a post obscure just one side of a beam.
const samples=17
function blocker(b:Body,x:number,z:number,dx:number,dz:number,max:number){
  const u=x-b.x,v=z-b.z
  if(b.radius){
    const t=u*dx+v*dz,l2=dx*dx+dz*dz
    const disc=t*t-l2*(u*u+v*v-b.radius*b.radius)
    return t<0&&disc>0?Math.max(0,(-t-Math.sqrt(disc))/l2):max
  }
  const cx=u*b.c-v*b.s,cz=u*b.s+v*b.c
  const vx=dx*b.c-dz*b.s,vz=dx*b.s+dz*b.c
  let start=0,end=max
  if(Math.abs(vx)<1e-6){if(Math.abs(cx)>b.hw)return max}
  else{
    const a=(-b.hw-cx)/vx,c=(b.hw-cx)/vx
    start=Math.max(start,Math.min(a,c));end=Math.min(end,Math.max(a,c))
  }
  if(Math.abs(vz)<1e-6){if(Math.abs(cz)>b.hd)return max}
  else{
    const a=(-b.hd-cz)/vz,c=(b.hd-cz)/vz
    start=Math.max(start,Math.min(a,c));end=Math.min(end,Math.max(a,c))
  }
  if(start>end)return max
  if(b.poly){
    for(let t=start;t<end;t+=.21)if(b.contains(x+t*dx,z+t*dz))return t
    return max
  }
  return start
}

export class VehicleLight {
  readonly uniforms={
    toVehicle:{value:new Matrix4()},
    headBulbs:{value:new Vector4()},rearBulbs:{value:new Vector4()},
    lampStrength:{value:new Vector4()},lampSteer:{value:0},driving:{value:0},
    lightStops:{value:Array.from({length:samples},()=>new Vector4(19,19,4,4))}
  }
  speed=0
  private root:Object3D|null=null
  private readonly occluders:Body[]=[]
  private readonly visited=new WeakMap<Body,number>()
  private visit=0
  set(car:Object3D|null,speed:number,headlamps:number,braking:number,steering:number,
    left:number,right:number,leftTail:number,rightTail:number,mini:boolean){
    if(!car&&!this.root)return
    this.root=car
    this.speed=car?Math.abs(speed):0
    const u=this.uniforms
    u.driving.value=car?1:0
    if(!car){this.occluders.length=0;u.lampStrength.value.setScalar(0);return}
    u.lampSteer.value=clamp(steering,-1,1)*.121
    if(mini){
      u.headBulbs.value.set(.477,.611,1.63,15.5)
      u.rearBulbs.value.set(.493,.602,-1.58,3.35)
    }else{
      u.headBulbs.value.set(.565,.55,2.15,18.5)
      u.rearBulbs.value.set(.55,.649,-2.16,3.78)
    }
    const lamps=car.userData?.customLamps
    if(lamps){
      u.headBulbs.value.set(lamps.x,lamps.y,lamps.z,18.5)
      u.rearBulbs.value.set(lamps.x,lamps.tail,-lamps.z,3.78)
    }
    if(headlamps>1)u.headBulbs.value.w=21
    const tail=clamp(headlamps*.314+braking*.96,0,1.16)
    u.lampStrength.value.set(left*headlamps,right*headlamps,leftTail*tail,rightTail*tail)
  }
  // A building can span many grid cells. Check it once per displayed pose,
  // keeping the original traversal order and all 17 rays of each lamp.
  private collect(list:Body[],m:readonly number[]){
    const x=m[12],y=m[13],z=m[14]
    for(let i=0;i<list.length;i++){
      const b=list[i]
      if(!b.active||!b.solid||b.bottom>y+2.7||b.top<y+.19||
        b.feature==='ground'||b.feature==='stairs'||b.feature==='roof')continue
      if(this.visited.get(b)===this.visit)continue
      this.visited.set(b,this.visit)
      if(b.feature==='vehicle'&&b.contains(x,z))continue
      const dx=b.x-x,dz=b.z-z
      const reach=Math.abs(m[2])*b.ez+Math.abs(m[0])*b.ex
      const side=Math.abs(m[0]*dx+m[2]*dz)-reach
      const length=Math.abs(m[10])*b.ez+Math.abs(m[8])*b.ex
      const fwd=m[8]*dx+m[10]*dz
      if(fwd+length< -6.4||fwd-length>21.2||side>1.2+Math.abs(fwd+length)*.72)continue
      this.occluders.push(b)
    }
  }
  sync(space?:Space){
    const car=this.root
    if(!car)return
    // Read the interpolated transform once for all views and both reflections.
    car.updateWorldMatrix(true,false)
    const u=this.uniforms,m=car.matrixWorld.elements
    u.toVehicle.value.copy(car.matrixWorld).invert()
    // The interpolated transform also drives the tyre tracks and motion
    // blur. Only skip the obstruction queries when no bulb emits light.
    const candidates=this.occluders
    candidates.length=0
    if(!space||!u.lampStrength.value.lengthSq())return
    const x=m[12],y=m[13],z=m[14]
    this.visit++
    for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
      this.collect(space.near(x+8*i,z+8*j),m)
    }
    this.collect(space.dynamic,m)
    for(let channel=0;channel<4;channel++){
      if(!u.lampStrength.value.getComponent(channel))continue
      const back=channel>=2,bulb=back?u.rearBulbs.value:u.headBulbs.value
      if(!candidates.length){
        for(let i=0;i<samples;i++)u.lightStops.value[i].setComponent(channel,bulb.w)
        continue
      }
      const side=channel%2===0?bulb.x:-bulb.x
      const ox=x+side*m[0]+bulb.y*m[4]+bulb.z*m[8]
      const oy=y+side*m[1]+bulb.y*m[5]+bulb.z*m[9]
      const oz=z+side*m[2]+bulb.y*m[6]+bulb.z*m[10]
      const sign=back?-1:1
      for(let i=0;i<samples;i++){
        const slope=(i/(samples-1)*2-1)*.72
        const dx=slope*m[0]+sign*m[8],dz=slope*m[2]+sign*m[10]
        let range=bulb.w
        for(let k=0;k<candidates.length;k++){
          const body=candidates[k]
          const hit=blocker(body,ox,oz,dx,dz,range)
          if(hit>=range)continue
          const h=oy+hit*(slope*m[1]+sign*m[9]-.028)
          if(body.bottom>h+.15||body.height(ox+hit*dx,oz+hit*dz)<h-.072)continue
          range=hit
        }
        u.lightStops.value[i].setComponent(channel,range)
      }
    }
  }
}
