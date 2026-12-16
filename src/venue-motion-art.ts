import {type BufferAttribute,type BufferGeometry} from 'three'
import type {Build} from './geometry'
import type {Studio} from './render'
import {compact} from './build-mode'
import {cos,mix,sin,smooth} from './math'
import {digits,numeral} from './venue-trim'

type Motion='pin'|'ball'|'bat'|'fabric'|'claw'|'parcel'|'scanner'|'equalizer'|'spin'|'cooler'
interface Track{
  start:number
  kind:Motion
  phase:number
  // Room vertices are in world coordinates. U is the tangent of a sign,
  // N its outward normal, even for cabinets on a rotated wall.
  c:number
  s:number
  rest:Float32Array
  weight?:Float32Array
  pivot?:{x:number;z:number;normal:Int8Array}
  sensor?:{x:number;y:number;z:number}
}
interface Sky{
  start:number
  rest:Uint8Array
}

// A venue is one merged static draw. Keep rest poses for just the animated
// vertices, not an extra copy of the room. Three uploads these narrow ranges
// only while that room is on screen, including views through a shop door.
export class VenueMotion{
  private tracks:Track[]=[]
  private skies:Sky[]=[]
  private clockStart=-1
  private minute=-1
  private position?:BufferAttribute
  private normal?:BufferAttribute
  private paint?:BufferAttribute
  private tick=-1
  private outside=-1
  private powered=true
  clock(g:Build){
    this.clockStart=g.geo.get(0,0,0).count*4
    // Eight illuminates all seven quads. Their original winding and the
    // common paint channel let the four digits change with one upload.
    for(const x of [-1.32,-.54,.54,1.32])numeral(g,x,0,0,8,1.157,0xffd580)
  }
  sky(g:Build,draw:()=>void){
    const b=g.geo.get(0,0,0),start=b.count*4
    draw()
    this.skies.push({start,rest:b.paint.slice(start,b.count*4)})
  }
  move(g:Build,kind:Motion,phase:number,draw:()=>void){
    const b=g.geo.get(0,0,0),start=b.count*3
    draw()
    const rest=b.xyz.slice(start,b.count*3)
    let weight:Float32Array|undefined
    if(kind==='fabric'){
      weight=new Float32Array(rest.length/3)
      for(let i=0;i<rest.length;i+=3){
        const h=g.y-rest[i+1]
        const t=(rest[i]-g.x)*g.c-(rest[i+2]-g.z)*g.s
        weight[i/3]=smooth(.17,2.39,h)*(.76+.24*cos(t*14))
      }
    }
    const pivot=kind==='spin'?{x:g.x,z:g.z,normal:b.normal.slice(start,b.count*3)}:undefined
    const sensor=kind==='cooler'?{x:g.x,y:g.y,z:g.z}:undefined
    this.tracks.push({start,kind,phase,rest,c:g.c,s:g.s,weight,pivot,sensor})
  }
  bind(geo?:BufferGeometry){
    if(!geo)return
    this.position=geo.attributes.position as BufferAttribute
    this.normal=geo.attributes.normal as BufferAttribute
    this.paint=geo.attributes.paint as BufferAttribute
  }
  update(t:number,studio:Studio){
    const {position,paint}=this
    if(!position||!paint)return
    const u=studio.u
    const powered=!(u?.blackout?.value??0)
    let painted=false
    if(this.skies.length){
      const night=Math.round((u?.night?.value??0)*64)
      const overcast=Math.round((u?.cloudCover?.value??0)*12)
      const dusk=Math.round((u?.dusk?.value??0)*24)
      const state=night*1024+overcast*32+dusk
      if(this.outside!==state){
        this.outside=state
        paint.clearUpdateRanges()
        const shade=1-overcast*.017,rose=dusk/24,moon=night/64
        for(const {start,rest} of this.skies){
          for(let i=0;i<rest.length;i+=4){
            const r=rest[i],g=rest[i+1],b=rest[i+2]
            // First quad is the sky, the capped disc that follows it is
            // identified by its pale ink. Let the disc turn silver at night.
            const disc=i>=16&&r>245&&g>231
            const k=(disc?1:shade)
            paint.array[start+i]=Math.min(255,k*mix(r*(1+rose*.17),disc?202:r*.11,moon))
            paint.array[start+i+1]=k*mix(g*(1-rose*.12),disc?224:g*.17,moon)
            paint.array[start+i+2]=k*mix(b*(1-rose*.18),disc?230:b*.33,moon)
          }
          paint.addUpdateRange(start,rest.length)
        }
        painted=true
      }
    }
    if(this.clockStart>=0){
      const now=Math.floor(((studio.hour??0)+24)%24*60)
      if(this.minute!==now||this.powered!==powered){
        this.minute=now
        const h=Math.floor(now/60),m=now%60
        let i=this.clockStart
        for(const digit of [Math.floor(h/10),h%10,Math.floor(m/10),m%10]){
          for(let j=0;j<7;j++){
            const on=powered&&!!(digits[digit]&(1<<j))
            for(let p=0;p<4;p++){
              paint.array[i++]=on?255:24
              paint.array[i++]=on?215:32
              paint.array[i++]=on?128:46
              i++
            }
          }
        }
        if(!painted)paint.clearUpdateRanges()
        paint.addUpdateRange(this.clockStart,i-this.clockStart)
        painted=true
      }
    }
    if(painted)paint.needsUpdate=true
    const switched=this.powered!==powered
    this.powered=powered
    if(!this.tracks.length)return
    const tick=Math.floor(t*(compact?20:30))
    if(tick===this.tick&&!switched)return
    this.tick=tick
    position.clearUpdateRanges()
    this.normal?.clearUpdateRanges()
    let changed=false
    for(const {kind,phase,rest,start,c,s,weight,pivot,sensor} of this.tracks){
      if(!powered&&kind!=='fabric')continue
      if(pivot&&this.normal){
        // Turn about the spindle, not the room origin. Keep signed byte
        // normals in step so that highlights stay fixed in world space.
        const a=cos(t*phase),b=sin(t*phase)
        const normal=this.normal.array
        for(let i=0;i<rest.length;i+=3){
          const x=rest[i]-pivot.x,z=rest[i+2]-pivot.z
          position.array[start+i]=pivot.x+a*x+b*z
          position.array[start+i+2]=pivot.z+a*z-b*x
          const u=pivot.normal[i],v=pivot.normal[i+2]
          normal[start+i]=Math.round(a*u+b*v)
          normal[start+i+2]=Math.round(a*v-b*u)
        }
        this.normal.addUpdateRange(start,rest.length)
        this.normal.needsUpdate=true
        position.addUpdateRange(start,rest.length)
        changed=true
        continue
      }
      let dx=0,dy=0,dz=0
      switch(kind){
        case 'cooler':{
          const p=u?.subject?.value
          if(sensor&&p&&Math.abs(p.y-sensor.y)<3){
            const d2=(p.x-sensor.x)**2+(p.z-sensor.z)**2
            dx=-.967*(1-smooth(.83,4.28,d2))
          }
          if(Math.abs(position.array[start]-rest[0]-dx)<.00002)continue
          break
        }
        case 'scanner':dz=.256*sin(t*4.2+phase);break
        case 'equalizer':dy=.102*sin(t*4.06+phase)+.041*cos(phase+t*2.79);break
        case 'fabric':
          dz=.029*sin(t*.911+phase)+.013*sin(t*1.57+phase*.67)
          dx=.015*cos(t*.789+phase)
          break
        case 'parcel':
          // The reset lies inside the covered ends of the belt.
          dz=((t/13+phase)%1-.5)*10
          break
        case 'claw':
          dx=.417*sin(t*.547+phase)
          break
        case 'bat':
          dx=.336*sin(t*1.86+phase)
          break
        case 'pin':
          dx=.362*sin(t*2.03+phase)
          dy=.47*Math.abs(sin(t*2.09+phase))-.072
          break
        case 'ball':
          dx=.441*sin(t*1.86+phase)
          dy=.61*Math.abs(sin(t*2.69+phase))-.145
          break
      }
      const x=c*dx+s*dz,z=c*dz-s*dx
      for(let i=0;i<rest.length;i+=3){
        const influence=weight?weight[i/3]:1
        position.array[start+i]=rest[i]+x*influence
        if(dy||kind==='pin'||kind==='ball'||kind==='equalizer')position.array[start+i+1]=rest[i+1]+dy
        if(z||weight||s||kind==='parcel'||kind==='scanner')position.array[start+i+2]=rest[i+2]+z*influence
      }
      position.addUpdateRange(start,rest.length)
      changed=true
    }
    if(changed)position.needsUpdate=true
  }
}
