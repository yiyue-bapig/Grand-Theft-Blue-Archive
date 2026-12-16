import {Quaternion,ShapeUtils,Vector2} from 'three'
import R from '@dimforge/rapier3d-compat'
import type {City,Street} from './city'
import type {Body} from './space'
import {abs,cos,hypot,max,min,mix,sin,TAU,type XZ,vec} from './math'
import {nearCrossing} from './road-inlays'

// The vehicles continue to use Space's swept controller. Only their proxies
// touch this world's props. Fixed surfaces never collide with a proxy.
export const sceneryGroup=0x00010002,moverGroup=0x00040002
const up=vec(0,1,0)

// The paved streets have a thin tiled wearing surface above the land slab.
export function finishHeight(b:Body){
  return b.feature==='ground'?(b.surface==='paving'?.018:b.surface==='wood'?.011:.003):.001
}
class Surface{
  private xyz:number[]=[]
  private index:number[]=[]
  point(x:number,y:number,z:number){
    this.xyz.push(x,y,z)
    return this.xyz.length/3-1
  }
  tri(i:number,j:number,k:number){this.index.push(i,j,k)}
  quad(i:number,j:number,k:number,l:number){this.tri(i,j,k);this.tri(i,k,l)}
  shape(){
    return this.index.length?R.ColliderDesc.trimesh(new Float32Array(this.xyz),new Uint32Array(this.index)):null
  }
}

// Triangulate the actual concave quay and platform outlines. Using their
// bounding rectangles here would leave an invisible floor over the lake.
function prism(body:Body,outline:XZ[],extra:number){
  const mesh=new Surface(),n=outline.length
  for(const [x,z] of outline)mesh.point(x,max(body.bottom+.001,body.height(x,z)+extra),z)
  for(const [x,z] of outline)mesh.point(x,body.bottom,z)
  for(const [i,j,k] of ShapeUtils.triangulateShape(outline.map(p=>new Vector2(...p)),[])){
    mesh.tri(i,k,j)
    mesh.tri(i+n,j+n,k+n)
  }
  for(let i=0;i<n;i++){
    const j=(i+1)%n
    mesh.quad(i,j,j+n,i+n)
  }
  return mesh.shape()
}

// Use the same height function as the walking controller. The metre grid
// matches the triangles of the western hillside, including its diagonal.
function slope(b:Body,extra:number){
  const mesh=new Surface(),nx=max(1,Math.ceil(b.hw*2)),nz=max(1,Math.ceil(b.hd*2)),row=nz+1
  const pos=(i:number,j:number):XZ=>{
    const u=b.hw*(i*2/nx-1),v=b.hd*(j*2/nz-1)
    return [b.x+u*b.c+v*b.s,b.z-u*b.s+v*b.c]
  }
  const top=(x:number,z:number)=>max(b.bottom+.001,b.height(x,z)+extra)
  for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
    const [x,z]=pos(i,j)
    const p=mesh.point(x,top(x,z),z)
    if(i&&j&&(!b.poly||b.contains(...pos(i-.5,j-.5))))mesh.quad(p-row-1,p-row,p,p-1)
  }
  if(!b.poly){
    const edge=(i:number,j:number,s:number,t:number)=>{
      const [x,z]=pos(i,j),[u,v]=pos(s,t)
      const a=mesh.point(x,b.bottom,z),c=mesh.point(u,b.bottom,v)
      mesh.quad(a,c,s*row+t,i*row+j)
    }
    for(let i=0;i<nx;i++){edge(i,0,i+1,0);edge(i+1,nz,i,nz)}
    for(let j=0;j<nz;j++){edge(0,j+1,0,j);edge(nx,j,nx,j+1)}
  }
  return mesh.shape()
}

function solid(b:Body){
  const extra=finishHeight(b)
  if(b.cap&&!b.radius&&(b.hw>1||b.hd>1)&&(!b.poly||b.surface==='grass'))return slope(b,extra)
  if(b.poly)return prism(b,b.poly,extra)
  if(b.cap){
    const outline:XZ[]=b.radius?
      Array.from({length:12},(_,i)=>[b.x+cos(i*TAU/12)*b.radius,b.z+sin(i*TAU/12)*b.radius]):
      [[-b.hw,-b.hd],[b.hw,-b.hd],[b.hw,b.hd],[-b.hw,b.hd]].map(([x,z])=>[b.x+b.c*x+b.s*z,b.z-b.s*x+b.c*z])
    return prism(b,outline,extra)
  }
  const hh=max(.004,(b.top+extra-b.bottom)*.5)
  return (b.radius?R.ColliderDesc.cylinder(hh,b.radius):R.ColliderDesc.cuboid(b.hw,hh,b.hd))
    .setTranslation(b.x,b.top+extra-hh,b.z).setRotation(new Quaternion().setFromAxisAngle(up,b.yaw))
}

// Reproduce strip()'s miter normals and the stone ramps in road-inlays.
// The shoulder is a physical lip to small rolling fruit, but stays lowered
// at crossings and absent on timber bridges and through junctions.
function curbs(road:Street,index:number){
  const {points,loop,width}=road,n=points.length,y=.055+index*.012
  const normals:XZ[]=points.map(([x,z],i)=>{
    const a=points[(i+n-1)%n],b=points[(i+1)%n]
    const l=hypot(x-a[0],z-a[1])||1,r=hypot(b[0]-x,b[1]-z)||1
    let u=(x-a[0])/l,v=(z-a[1])/l,s=(b[0]-x)/r,t=(b[1]-z)/r
    if(!loop&&!i){u=s;v=t}
    if(!loop&&i===n-1){s=u;t=v}
    const k=1/max(.62,1+u*s+v*t)
    return [(v+t)*k,-(u+s)*k]
  })
  const mesh=new Surface()
  for(let i=0;i<n-(loop?0:1);i++){
    const j=(i+1)%n,a=points[i],b=points[j],c=normals[i],d=normals[j]
    const pieces=Math.ceil(hypot(a[0]-b[0],a[1]-b[1])/2.1)
    const edge=(u:number,side:number)=>{
      const x=mix(a[0],b[0],u),z=mix(a[1],b[1],u)
      const h=nearCrossing(index,x,z,2.36)?.012:.043
      const p=(w:number,rise:number)=>{
        const l=side*(width*.5+w)
        return mesh.point(x+l*mix(c[0],d[0],u),y+rise,z+l*mix(c[1],d[1],u))
      }
      return [p(.184,.003),p(index===1?.686:.55,.003),p(index===1?.734:.598,h),p(.821,h),p(.867,-.061)]
    }
    for(let k=0;k<pieces;k++){
      const f=(k+.5)/pieces,x=mix(a[0],b[0],f),z=mix(a[1],b[1],f)
      if(index===0&&x>-185&&x< -153&&abs(x-z+126)<2.6)continue
      if(index===1?x< -80.7||x>127.5:abs(z+64)<6.7&&(abs(x+86)<13||abs(x-133)<8))continue
      for(const s of [-1,1]){
        const lo=edge(k/pieces,s),hi=edge((k+1)/pieces,s)
        for(let m=0;m<4;m++){
          if(s>0)mesh.quad(lo[m],hi[m],hi[m+1],lo[m+1])
          else mesh.quad(lo[m],lo[m+1],hi[m+1],hi[m])
        }
      }
    }
  }
  return mesh.shape()
}

export class PropTerrain{
  private loaded=new Set<Body>()
  private cells=new Set<number>()
  private venueCells=new Set<number>()
  private rooms=new Map<Body,R.Collider>()
  private doorBodies=new Set<Body>()
  private doors:{body:Body,col:R.Collider,active:boolean,pos:R.Vector,half?:R.Vector}[]=[]
  private platforms=new Map<Body,{col:R.Collider,carrier?:R.RigidBody,seen:number,x:number,z:number,yaw:number,bottom:number,top:number,at:number,moving:boolean}>()
  private serial=0
  revision=0
  constructor(private city:City,private world:R.World){
    for(const a of city.actions)if(a.kind==='door'&&a.body)this.doorBodies.add(a.body)
    for(const [i,road] of city.roads.slice(0,3).entries()){
      const shape=curbs(road,i)
      if(shape)world.createCollider(shape.setCollisionGroups(sceneryGroup).setFriction(.71))
    }
  }
  // Space buckets are padded by 1.6 metres. Consult the four corners of a
  // wider square so an outstretched cart can tip against the next wall.
  cover(x:number,y:number,z:number){
    const i=Math.floor(x/2),j=Math.floor(z/2),k=Math.floor(y/2)
    const key=i*1048576+j*1024+k
    if(this.cells.has(key))return false
    const count=this.loaded.size
    this.cells.add(key)
    if(y>78)this.venueCells.add(key)
    for(const u of [-2,2])for(const v of [-2,2]){
      for(const b of this.city.space.near(2*i+1+u,2*j+1+v)){
        if(this.loaded.has(b)||!b.solid&&b.feature!=='ground'||b.feature==='vehicle'||b.name.startsWith('breakable:'))continue
        if(b.bottom>2*k+5||b.top<2*k-3||abs(b.x-2*i-1)>b.ex+4||abs(b.z-2*j-1)>b.ez+4)continue
        if(!b.active&&b.feature!=='gate'&&!b.giveWay)continue
        this.loaded.add(b)
        const shape=solid(b)
        if(!shape)continue
        const col=this.world.createCollider(shape.setCollisionGroups(sceneryGroup)
          .setFriction(b.surface==='grass'?.94:b.surface==='road'?.76:.63).setEnabled(b.active))
        if(b.name.startsWith('venue:')||b.bottom>80&&b.name.startsWith('storefront:'))this.rooms.set(b,col)
        if(b.feature==='gate'||b.giveWay||this.doorBodies.has(b)){
          const half=b.feature==='gate'&&!b.cap&&!b.poly&&!b.radius?
            {x:b.hw,y:max(.004,(b.top+finishHeight(b)-b.bottom)*.5),z:b.hd}:undefined
          this.doors.push({body:b,col,active:b.active,pos:col.translation(),half})
        }
      }
    }
    return this.loaded.size>count
  }
  leaveVenue(){
    for(const key of this.venueCells)this.cells.delete(key)
    this.venueCells.clear()
    for(const [body,col] of this.rooms){
      this.loaded.delete(body)
      this.world.removeCollider(col,true)
    }
    if(this.rooms.size){
      this.doors=this.doors.filter(door=>!this.rooms.has(door.body))
      this.rooms.clear()
      this.revision++
    }
  }
  sync(){
    // Only this adapter mutates the fixed colliders. Compare with the last
    // target locally rather than reading every stationary door back from WASM.
    let changed=false
    // Editor platforms are registered in Space.dynamic and may be removed
    // individually. Never turn a moving vehicle into a fixed collider here.
    const seen=++this.serial
    for(const b of this.city.space.dynamic){
      if(!b.active||!b.solid||b.name!=='movingDeck'&&b.name!=='sportsPost')continue
      const platform=this.platforms.get(b)
      if(platform){
        if(platform.x===b.x&&platform.z===b.z&&platform.yaw===b.yaw&&(platform.carrier||
          platform.bottom===b.bottom&&platform.top===b.top)){
          if(platform.carrier&&(platform.at!==b.top||platform.moving)){
            platform.carrier.setNextKinematicTranslation({x:0,y:b.top-platform.top,z:0})
            platform.moving=platform.at!==b.top
            platform.at=b.top
            changed=true
          }
          platform.seen=seen
          continue
        }
        if(platform.carrier)this.world.removeRigidBody(platform.carrier)
        else this.world.removeCollider(platform.col,true)
        this.platforms.delete(b)
        changed=true
      }
      const shape=solid(b)
      if(!shape)continue
      const carrier=b.name==='movingDeck'&&!b.cap?
        this.world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased()):undefined
      const col=this.world.createCollider(shape.setCollisionGroups(sceneryGroup).setFriction(.69),carrier)
      this.platforms.set(b,{col,carrier,seen,x:b.x,z:b.z,yaw:b.yaw,bottom:b.bottom,top:b.top,at:b.top,moving:false})
      changed=true
    }
    for(const [b,v] of this.platforms)if(v.seen!==seen){
      if(v.carrier)this.world.removeRigidBody(v.carrier)
      else this.world.removeCollider(v.col,true)
      this.platforms.delete(b)
      changed=true
    }
    for(const door of this.doors){
      const {body:b,col,pos,half}=door
      if(door.active!==b.active){
        door.active=b.active
        col.setEnabled(b.active)
        changed=true
      }
      if(!b.active)continue
      // A sliding panel moves into a pocket. Only the exposed strip of
      // panel remains solid, including when the first visit was fully open.
      if(half&&half.x!==b.hw){
        half.x=b.hw
        col.setHalfExtents(half)
        changed=true
      }
      if(abs(pos.x-b.x)+abs(pos.z-b.z)>.0001){
        pos.x=Math.fround(b.x);pos.z=Math.fround(b.z)
        col.setTranslation(pos)
        changed=true
      }
    }
    if(changed)this.revision++
    return changed
  }
}
