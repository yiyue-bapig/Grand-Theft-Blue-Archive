import type {Bone} from 'three'
import type {Pattern} from './streetlife-model'
import {armSkin,head,sides,tieJoint} from './student-rig'
import {abs,clamp,cos,damp,max,min,PI,sin,smooth,TAU,tint,type Pt} from './math'
import {patch} from './streetlife-curves'

// One cut per duty, shared across the patrol. The bands use the same
// fitted sleeve weights as the suit, including the shoulder and elbow.
const cloth=17,leather=19,metal=3,gold=0xf8cd78,ivory=0xfff6e0,ink=0x202236
const trim=[0x37719b,0xe76b37,0x197872,0x9c2542]
const lining=[ivory,ivory,0x83e2d6,gold]
export function patrolTrim(p:Pattern,role:number){
  const {b,g}=p,colour=trim[role],edge=lining[role]
  for(const s of sides){
    if(s>0&&!role)continue
    const band=(h:number,v:number,dye:number,lift=0)=>{
      patch(b,16,2,dye,cloth,(u,f)=>{
        const a=TAU*u,y=h+v*f+.004*cos(a)
        const size=(y-1.02)*.086+lift
        return [s*(.188-(y-1.02)*.128)+(.053+size)*sin(a),y,(.058+size)*cos(a)]
      },true)
    }
    band(1.012,.081,colour)
    band(1.016,.007,edge,.0017)
    band(1.081,.008,edge,.0017)
    const count=1+role
    // Fold the markings over the sleeve rather than placing flat
    // insignia beside the moving arm.
    for(let i=0;i<count;i++)for(const dir of sides){
      patch(b,4,1,edge,role===3?metal:cloth,(u,f)=>{
        const a=(u-.5)*.91+(dir<0?PI:0)
        const y=1.046+(i-(count-1)*.5)*.012+.009*(1-abs(u*2-1))+.006*f
        const size=(y-1.02)*.086
        return [s*(.188-(y-1.02)*.128)+(.056+size)*sin(a),y,(.061+size)*cos(a)]
      })
    }
    p.stitch((x,y,z)=>armSkin(s<0?7:13,x,y,z,true))
  }
  if(!role)return
  const mobile=role===1,captain=role===3
  const peak=mobile?0x263e62:captain?0x842640:0x233550
  // Profile follows the bob above the temples. Keep both crown and bill
  // below the original floating ring, including the tilt on the rear edge.
  const rim=(a:number,h:number,r:number):Pt=>[
    r*sin(a),1.436+h+.013*cos(a)-(mobile?0:.011*sin(a)),r*1.04*cos(a)-.011
  ]
  const strip=(low:number,high:number,inner:number,outer:number,dye:number,tag:number)=>{
    patch(b,26,1,dye,tag,(u,v)=>rim(TAU*u,low+(high-low)*v,inner+(outer-inner)*v),true)
  }
  strip(-.004,0,.137,.163,ink,leather)
  strip(0,.039,.163,.151,mobile?colour:ink,cloth)
  strip(.004,.01,.163,.161,edge,metal)
  strip(.034,.039,.156,.153,edge,cloth)
  if(mobile){
    strip(.039,.04,.152,.127,ink,leather)
  }else{
    const segments=26
    patch(b,segments,9,peak,cloth,(u,v)=>{
      const a=u*TAU,t=v*PI*.468
      const full=sin(t*2),r=.152*cos(t)+.032*full+.005*full*sin(a*4+.15)
      const q=rim(a,.039+.107*sin(t),r)
      q[0]+=.029*sin(t);q[1]-=.024*sin(a)*full
      q[1]+=(.011*sin(a)-.013*cos(a))*sin(t)
      return [...q,tint(peak,1+.069*cos(a*6)*full+.12*v)]
    },true)
    const ring=b.count-segments-1
    const top=b.point(.029,1.582,-.011,0,1,0,tint(peak,1.12),cloth,0,0)
    for(let i=0;i<segments;i++)b.face(ring+i,ring+i+1,top)
  }
  if(mobile||captain){
    const lip=(u:number,v:number,under=0):Pt=>{
      const a=(u-.5)*2.26,rad=.158+.064*v*(1-.8*(2*u-1)**2)
      const q=rim(a,-v*.015-under,rad)
      q[1]+=.011*cos(a*2)
      return q
    }
    patch(b,18,3,peak,leather,(u,v)=>lip(u,1-v))
    patch(b,18,2,ink,leather,(u,v)=>lip(u,v,.006))
    patch(b,18,1,edge,metal,(u,v)=>lip(u,1,.006*(1-v)))
  }
  // Small brass blossom, with separate facets and an enamel centre.
  const badge=g.at(0,1.469,.156)
  for(let i=0;i<8;i++){
    const a=TAU*i/8
    const point=(n:number,r:number,z:number):Pt=>[sin(n)*r,cos(n)*r,z]
    badge.tri(point(a,.024,.003),point(a-.37,.011,.004),[0,0,.01],gold,metal)
    badge.tri(point(a+.37,.011,.004),point(a,.024,.003),[0,0,.01],edge,metal)
  }
  badge.oval(0,0,.01,.007,.007,.004,colour,metal,8,4)
  p.stitch(head)
}

// Additional carriage, layered on the normal foot plants. Integrate actual
// speed changes, so a stop reads even when a distant pose was decimated.
export class PatrolMotion {
  private last=-1
  private speed=0
  private bank=0
  private start=0
  private brake=0
  private strain=0
  private free=1
  pose(b:Bone[],role:number,speed:number,turn:number,injury:number,t:number,engaged:boolean){
    const dt=t-this.last
    if(this.last<0||dt<0||dt>.25){
      this.speed=speed;this.start=this.brake=this.bank=this.strain=0
      this.free=engaged?0:1
    }else if(dt>0){
      const change=speed-this.speed
      this.bank=damp(this.bank,clamp(turn,-1.1,1.1),9,dt)
      this.start=damp(this.start,clamp(change/(dt*17),0,1),8,dt)
      this.brake=min(1,this.brake*Math.exp(-6.6*dt)+max(0,-change-.7*dt)*.25)
      this.strain=damp(this.strain,clamp(injury,0,1),6,dt)
      this.free=damp(this.free,engaged?0:1,14,dt)
    }
    this.last=t;this.speed=speed
    const run=smooth(1.4,6.2,speed)
    const open=engaged?0:this.free,drive=run*open
    const lean=(role===1?.115:role===3?.053:.083)*run+.095*this.start-.154*this.brake
    const shift=this.strain*(.76+.24*sin(t*4.1))
    const swing=clamp((b[10].rotation.x-b[16].rotation.x)*.62,-1,1)
    b[1].rotation.x+=open*(lean+.089*shift)
    b[1].rotation.y+=open*(.16*this.bank-.044*swing*run)
    b[1].rotation.z+=open*(-.129*this.bank*run+.052*shift)
    b[2].rotation.x-=open*(.58*lean+.051*run-.014*this.brake)
    b[2].rotation.y+=open*.232*this.bank
    b[2].rotation.z+=open*.09*this.bank*run
    b[tieJoint].rotation.x-=open*(.082*run+.116*this.brake)
    for(const s of sides){
      const k=s<0?10:16
      const guard=shift*(s<0?1:.32)
      b[k].rotation.x-=drive*s*swing*.13+open*(.21*guard+.08*this.brake)
      b[k].rotation.z+=s*open*(.091*this.brake+.052*abs(this.bank)*run)
      b[k+1].rotation.x-=drive*(role===1?.24:.171)+open*(.32*guard+.157*this.brake)
    }
  }
}
