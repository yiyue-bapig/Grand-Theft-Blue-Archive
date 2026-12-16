import {abs,hypot,max,min} from './math'
import type {Body,Space} from './space'

// Keep the ordinary kerb allowance. A hill is a series of small, connected
// changes in height, never permission to step onto another storey.
export const step=.24
const interval=.16,grade=1.23

// Editor decks live outside the immutable road grid. Only those few
// platforms participate in tyre probes, never the entire dynamic fleet.
const decks=new WeakMap<Space,Set<Body>>()
export function rideDecks(space:Space){return decks.get(space)}
export function movingDeck(space:Space,body:Body,active:boolean){
  let list=decks.get(space)
  if(!list)decks.set(space,list=new Set())
  if(active)list.add(body)
  else list.delete(body)
}

export function roadSurface(b:Body){
  if(b.feature==='ground'||b.feature==='platform')return true
  if(b.feature!=='stairs'||!b.cap||b.tread)return false
  // Build.incline also describes continuous ramps, as do the sandbanks.
  // The folding flights have no tread metadata: their deep, segmented
  // stringers extend 33 cm below the lowest tread, unlike the ramp skin.
  if(b.poly||b.surface==='road')return true
  const toe=min(b.height(b.x+b.s*b.hd,b.z+b.c*b.hd),b.height(b.x-b.s*b.hd,b.z-b.c*b.hd))
  return toe-b.bottom<=step
}

// One probe follows an established floor layer. Scratch fields keep the
// per-wheel and bumper queries independent of the walker's collision rules.
export class DriveGround {
  step=step
  x=0
  y=-20
  z=0
  body:Body|null=null
  private hit:Body|null=null
  get surface(){return this.hit?.surface}
  get curved(){return !!this.hit?.cap}
  private above=false
  private contactX=NaN
  private contactZ=0
  private contactY=0
  connected=false
  constructor(private space:Space){}

  private sample(x:number,z:number,limit:number){
    let y=-20,hit:Body|null=null
    this.above=false
    for(const b of this.space.near(x,z)){
      if(!b.active||b.top<y||!roadSurface(b)||!b.contains(x,z))continue
      const h=b.height(x,z)
      if(h>limit+.00001){
        if(h<limit+3)this.above=true
        continue
      }
      if(h>=y){y=h;hit=b}
    }
    const extra=decks.get(this.space)
    if(extra?.size)for(const b of extra){
      if(!b.active||!b.solid||b.top<y||!b.contains(x,z))continue
      const h=b.height(x,z)
      if(h<=limit+.00001){
        if(h>=y){y=h;hit=b}
      }else if(h<limit+3)this.above=true
    }
    this.hit=hit
    return y
  }
  locate(x:number,y:number,z:number){
    this.contactX=NaN
    this.y=this.sample(x,z,y+this.step)
    this.body=this.hit
    this.x=x;this.z=z
    this.connected=!!this.body&&y-this.y<=this.step
    return this.connected
  }
  follow(x:number,y:number,z:number,grounded:boolean){
    if(this.body&&grounded&&abs(x-this.x)+abs(z-this.z)<1.1&&abs(this.y-y)<.28){
      const h=this.height(x,z)
      if(this.connected){
        this.body=this.hit
        this.x=x;this.z=z;this.y=h
        return true
      }
    }
    this.locate(x,y,z)
    return false
  }
  height(x:number,z:number){
    this.contactX=NaN
    const step=this.step
    const floor=this.sample(x,z,this.y+step)
    this.connected=!!this.hit&&!!this.body&&abs(floor-this.y)<=step+.00001
    if(!this.body||this.connected&&!this.above&&!this.body.cap&&!this.hit?.cap)return floor
    const dx=x-this.x,dz=z-this.z,d=hypot(dx,dz)
    // Cut banks beside the mountain trail have a steeper continuous
    // triangle mesh than the prepared road. Probe those triangles more
    // frequently instead of raising the permitted vertical discontinuity.
    const hillside=this.body.cap&&this.body.feature==='ground'&&this.body.surface==='grass'&&!this.body.radius
    const n=max(1,Math.ceil(d/(hillside?.098:interval)))
    const rise=(hillside?2.12:grade)*d/n+.016
    let y=this.y,body=this.body,risers=0
    for(let i=1;i<=n;i++){
      const a=this.x+dx*i/n,b=this.z+dz*i/n
      // On a short step the first and last sample coincide. Reuse the
      // original floor only for identical coordinates and height limit.
      const h=i===1&&a===x&&b===z?floor:this.sample(a,b,y+step)
      const next=this.hit
      // Several short, flat risers do not constitute a continuous ramp.
      if(next!==body&&!body.cap&&!next?.cap)risers+=max(0,h-y)
      if(!next||risers>step+.00001||abs(h-y)>step+.00001||next===body&&body.cap&&abs(h-y)>rise){
        this.connected=false
        return floor
      }
      body=next;y=h
    }
    this.connected=true
    return y
  }

  // Several overlapping surfaces and the bumper support check may ask for
  // the very same point. A new floor, wheel or follow query invalidates it,
  // so hit, connected and the height always refer to the same sample.
  contactHeight(x:number,z:number){
    if(this.contactX!==x||this.contactZ!==z){
      this.contactY=this.height(x,z)
      this.contactX=x;this.contactZ=z
    }
    return this.contactY
  }

  // Evaluate the height at the actual overlap. On a crest the nose can
  // touch the upper deck a tyre radius before the leading disc's centre.
  passes(b:Body,x:number,z:number,r:number,dx:number,dz:number,top:number){
    if(!this.body)return false
    if(b===this.body&&!b.cap)return true
    if(!b.contains(x,z)){
      const k=max(0,(r+.001)/max(.000001,hypot(dx,dz))-1)
      x-=dx*k;z-=dz*k
    }
    const h=this.contactHeight(x,z)
    const y=this.connected?h:this.y
    if(b.bottom>=y+top)return true
    if(b.feature==='stairs'&&!roadSurface(b))return b.top<=y+min(step,this.step)
    const cap=b.height(x,z)
    // 只有可落轮的路面能提高通过高度。栏杆、墙、门与车不能被越野底盘忽略。
    return cap<=y+(roadSurface(b)?this.step:min(step,this.step))+.00001
  }
}
