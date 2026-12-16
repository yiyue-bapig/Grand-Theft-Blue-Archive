import type {Vector3} from 'three'
import type {Body,Space} from './space'
import {abs,angle,clamp,cos,damp,max,min,mix,sin,smooth} from './math'
import {WATER} from './render'

// Closest horizontal clearance from the view arm to an actual deck edge.
// Use the oriented footprint on diagonal bridges and the true shoreline
// of an octagonal deck. Its bounding box alone covers navigable water.
function gap2(b:Body,x:number,z:number){
  const dx=x-b.x,dz=z-b.z
  if(b.poly){
    if(b.contains(x,z))return 0
    let best=Infinity
    const pts=b.poly
    for(let i=0,j=pts.length-1;i<pts.length;j=i++){
      const [a,c]=pts[j],u=pts[i][0]-a,v=pts[i][1]-c
      const t=clamp(((x-a)*u+(z-c)*v)/(u*u+v*v||1),0,1)
      best=min(best,(x-a-u*t)**2+(z-c-v*t)**2)
    }
    return best
  }
  if(b.radius)return max(0,Math.sqrt(dx*dx+dz*dz)-b.radius)**2
  return max(0,abs(dx*b.c-dz*b.s)-b.hw)**2+max(0,abs(dx*b.s+dz*b.c)-b.hd)**2
}

export class WaterCamera{
  private banks?:Body[]
  private decks?:Body[]
  private piers?:Body[]
  private overhead=0
  private drop=0
  reset(){this.overhead=this.drop=0}
  private shore(space:Space,p:Vector3,yaw:number,heading:number,length:number){
    // Measure how far the boat can move fore or aft before each point
    // on the boom reaches the bank. A corner sliding into a sideways
    // view must not cut several metres off the arm on the same step.
    const banks=this.banks??=space.all.filter(b=>b.solid&&b.camera&&b.poly&&b.bottom<WATER+.88&&b.top>WATER+.4)
    const s=sin(heading),c=cos(heading),u=sin(yaw-heading),v=cos(yaw-heading)
    let safe=length
    const radius=length*3.5+1,margin=length/3.8+.42
    for(const b of banks){
      if(!b.active||abs(p.x-b.x)>b.ex+radius||abs(p.z-b.z)>b.ez+radius)continue
      const poly=b.poly!
      const j=poly.length-1
      let x=p.x-poly[j][0],z=p.z-poly[j][1]
      let a=x*c-z*s,h=x*s+z*c
      for(const point of poly){
        x=p.x-point[0];z=p.z-point[1]
        const end=x*c-z*s,k=x*s+z*c
        const cross=abs(end-a)*3.8>abs(k-h)*.46
        const lo=min(a,end)-margin,hi=max(a,end)+margin
        for(let t=0;t<safe+.34;t+=.32){
          const across=t*u
          if(across<lo||across>hi)continue
          // Intersect the segment along the more strongly weighted axis.
          const fraction=clamp(cross?(across-a)/(end-a):(t*v-h)/(k-h||1),0,1)
          const along=abs(mix(h,k,fraction)-t*v)
          const side=max(0,abs(mix(a,end,fraction)-across)-.25)
          safe=min(safe,max(.32,t-.27+along*.46+side*3.8))
        }
        a=end;h=k
      }
    }
    return safe
  }
  private steer(poles:Body[],p:Vector3,yaw:number,heading:number,length:number){
    // Let the boom follow the hull through a narrow row of bridge piles.
    // The user's orbit angle stays intact. Only the displayed side that
    // would cross a pile is drawn in, before the obstacle meets the ray.
    const turn=angle(yaw-heading),side=abs(turn)
    if(side<.002||side>1.35)return yaw
    const s=sin(heading),c=cos(heading)
    const lead=6+12*min(.85,side)
    let correction=0
    for(const pole of poles){
      if(!pole.active)continue
      const dx=p.x-pole.x,dz=p.z-pole.z
      const along=dx*s+dz*c
      if(along< -lead||along>length+lead)continue
      const across=(dx*c-dz*s)*Math.sign(turn)
      if(across<=0||across>=length+pole.radius+.65)continue
      const limit=Math.asin(clamp((across-pole.radius-.28)/length,0,1))
      const fade=smooth(-lead,-.35,along)*(1-smooth(length+.5,length+lead,along))
      correction=max(correction,max(0,side-limit)*fade)
    }
    return yaw-Math.sign(turn)*correction*(1-smooth(.86,1.35,side))
  }
  private betweenPiers(poles:Body[],p:Vector3,yaw:number,heading:number,length:number){
    // Ease the boom in before it crosses a row of piles, including when
    // looking sideways or astern. Keep manual orbit and boat yaw independent.
    const s=sin(heading),c=cos(heading),side=sin(yaw-heading)
    if(abs(side)<.002)return length
    const projection=length*cos(yaw-heading),lead=16.5
    const from=min(0,projection)-1,to=max(0,projection)+1
    let safe=length
    for(const b of poles){
      if(!b.active)continue
      const dx=p.x-b.x,dz=p.z-b.z
      const along=dx*s+dz*c
      if(along<from-lead||along>to+lead)continue
      const across=(dx*c-dz*s)*Math.sign(side)
      if(across<=0||across>=length*abs(side)+b.radius+.29)continue
      const distance=max(.36,(across-b.radius-.29)/abs(side))
      const fade=smooth(from-lead,from,along)*(1-smooth(to,to+lead,along))
      safe=min(safe,mix(length,distance,fade))
    }
    return safe
  }
  fit(space:Space,focus:Vector3,dir:Vector3,distance:number,yaw:number,pitch:number,dt:number,snap:boolean,heading?:number){
    // Only static geometry participates in anticipation. The usual final
    // collision sweep still applies, including vehicles and moving props.
    const decks=this.decks??=space.all.filter(b=>b.solid&&b.feature!=='vehicle'&&b.bottom>=WATER+.88&&
      b.bottom<-.14&&(b.feature==='ground'||b.feature==='platform'||b.feature==='stairs'))
    let safe=distance
    if(heading!==undefined){
      const poles=this.piers??=space.all.filter(b=>b.solid&&b.camera&&b.radius>0&&b.bottom<WATER&&b.top>WATER+.9)
      yaw=this.steer(poles,focus,yaw,heading,distance)
      safe=min(this.betweenPiers(poles,focus,yaw,heading,distance),this.shore(space,focus,yaw,heading,distance))
    }
    const reach=distance+.64,span=9.3+.48*distance,margin=reach+span
    const count=Math.ceil(reach/1.04),ux=-sin(yaw),uz=-cos(yaw)
    let weight=0,drop=0
    // Sample the entire unshortened arm, including the space behind the
    // launch. Never spring back up when only the bow has cleared a bridge.
    for(const b of decks){
      if(!b.active||abs(focus.x-b.x)>b.ex+margin||abs(focus.z-b.z)>b.ez+margin)continue
      let nearest=span*span
      for(let i=0;i<=count&&nearest>.81;i++){
        const t=reach*i/count
        nearest=min(nearest,gap2(b,focus.x+t*ux,focus.z+t*uz))
      }
      const w=1-smooth(1.25,span,Math.sqrt(nearest))
      weight=max(weight,w)
      drop=max(drop,w*max(0,WATER+1.336-(b.bottom-.72)))
    }
    // Anticipate approach spatially. Relax more slowly on exit, including
    // when the player swivels the view away from the last span.
    const blend=this.overhead=snap?weight:max(weight,damp(this.overhead,weight,7,dt))
    const extra=this.drop=snap?drop:max(drop,damp(this.drop,drop,7,dt))
    if(blend<.0001){
      dir.set(ux*cos(pitch),sin(pitch),uz*cos(pitch))
      return safe
    }
    const short=min(distance,4.66),limit=WATER+1.336-extra
    const y=min(focus.y,limit-.30)
    focus.y=mix(focus.y,y,blend)
    const low=Math.asin(clamp((limit-y)/max(.01,short),0,1))
    const angle=mix(pitch,min(pitch,low),blend)
    dir.set(ux*cos(angle),sin(angle),uz*cos(angle))
    return min(safe,mix(distance,short,blend))
  }
}
