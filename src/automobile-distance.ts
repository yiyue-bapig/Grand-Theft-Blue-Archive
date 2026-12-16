import * as T from 'three'
import {type Build,K} from './geometry'
import {cos,half,sin,TAU,type Pt} from './math'
import {type Car,alloy,amber,chrome,disk,graphite,ink,ring,sides,steel,tyre} from './automobile-parts'
import type {Model} from './automobile-models'
import {compact} from './build-mode'

// Match the close wheel's rolling radius, tread width and spoke positions.
// At street distance use continuous shoulders instead of individual tread
// cuts, fasteners and the recessed brake assembly.
export function streetWheel(g:Build,c:Car,id?:Model){
  const d=g.at(0,0,0,half),b=c.tread*.5,r=c.R,n=20
  d.tube([0,0,-b],[0,0,-.7*b],r*.84,r,tyre,n,K.rubber,false)
  d.tube([0,0,-.7*b],[0,0,.7*b],r,r,tyre,n,K.rubber,false)
  d.tube([0,0,.7*b],[0,0,b],r,r*.86,0x303441,n,K.rubber,false)
  disk(d,0,0,-b,r*.84,0,ink,K.rubber,n)
  ring(d,0,0,b,r*.86,r*.675,tyre,K.rubber,n)
  ring(d,0,0,b,r*.675,r*.59,chrome,K.car,n,-.002)
  ring(d,0,0,b-.002,r*.59,r*.54,steel,K.car,n,-.018)
  disk(d,0,0,b-.021,r*.56,0,ink,0,n)
  if(c.mini){
    for(let i=0;i<8;i++){
      const a=TAU*i/8
      const p=(t:number,v:number,z:number):Pt=>[r*t*cos(a+v),r*t*sin(a+v),b+z]
      d.quad(p(.236,-.206,.011),p(.236,.383,.011),p(.602,.646,.001),p(.606,.117,.001),i===2?alloy:chrome,K.car)
    }
  }else if(id||c.patrol){
    const heavy=id==='bus'||id==='tow'||id==='truck',low=id==='sports'||id==='supercar'
    const count=heavy?10:id==='rally'?12:id==='taxi'?7:id==='suv'||id==='supercar'?6:5
    const color=c.patrol||id==='suv'?graphite:heavy?steel:chrome
    disk(d,0,0,b-.019,r*.466,0,alloy,K.car,16)
    for(let i=0;i<count;i++){
      const a=TAU*i/count+.23,offset=low?.076:0,t=id==='rally'?.043:id==='suv'?.151:.084
      const p=(u:number,v:number,h:number):Pt=>[r*(cos(a)*u-sin(a)*v),r*(sin(a)*u+cos(a)*v),b+h]
      if(low){
        for(const j of sides)d.quad(p(.096,.014*j,.006),p(.166,.082*j,.008),
          p(.602,offset+.144*j,-.004),p(.572,offset+.061*j,.004),chrome,K.car)
      }else d.quad(p(.144,-t,.004),p(.601,-t*.72,.002),p(.601,t*.72,.002),p(.144,t,.004),color,K.car)
    }
    if(heavy)disk(d,0,0,b+.007,r*.299,0,alloy,K.car,14)
  }else{
    disk(d,0,0,b-.02,r*.476,0,alloy,K.car,16)
    for(let i=0;i<5;i++)for(const side of sides){
      const a=i*TAU/5+.23
      const p=(u:number,v:number,h:number):Pt=>[r*(cos(a)*u-sin(a)*v*side),r*(sin(a)*u+cos(a)*v*side),b+h]
      d.quad(p(.096,.014,.006),p(.166,.082,.008),p(.602,.151,-.004),p(.572,.085,.004),chrome,K.car)
    }
  }
  disk(d,0,0,b+.012,r*(c.mini?.266:.17),.014,c.mini?graphite:steel,K.car,12)
  disk(d,0,0,b+.015,r*(c.mini?.157:.104),0,ink,0,10)
}

export function streetSteering(g:Build,c:Car){
  const rim=c.mini?0x413937:0x293041
  ring(g,0,0,0,.242,.21,rim,0,18)
  g.tube([0,0,-.012],[0,0,.012],.228,.228,rim,18,0,false)
  for(const a of [0,Math.PI,Math.PI*1.5]){
    const p=(r:number,v:number):Pt=>[r*cos(a)-v*sin(a),r*sin(a)+v*cos(a),0]
    g.quad(p(.035,-.032),p(.223,-.016),p(.223,.016),p(.035,.032),graphite,K.car)
  }
  disk(g.at(0,0,0,Math.PI),0,0,.016,.061,.051,rim,0,10)
  g.box(0,.214,0,.04,.016,.016,amber)
}

// Select only interchangeable geometry. The ordinary body LOD, wheel
// transforms, steering and door animations keep their original owners.
// Evaluate on each camera pass so zooming or entering photo mode while
// paused restores the detailed geometry without waiting for simulation.
export function trafficDetail(lod:T.LOD,root:T.Group,main:T.Camera,
  wheels:{mesh:T.Mesh}[],steering:T.Mesh,parts:{wheel:T.BufferGeometry;steering:T.BufferGeometry},
  street:{wheel:T.BufferGeometry;steering:T.BufferGeometry},studio:{quality:number}){
  let reduced=false,mainReduced=false,mainDistant=false
  lod.update=function(camera){
    const data=root.userData
    const low=this.levels[1],normal=low.distance
    // A car 25 metres away in the secondary view covers only a few
    // dozen pixels. Draw its complete outer shell instead of the cabin,
    // steering wheel, doors and four separate wheels. Preserve the eye's
    // own hysteresis state when the mirror is followed by the main pass.
    if(camera===main)low.object.visible=mainDistant
    else if(compact&&camera.type==='PerspectiveCamera'&&!data.player&&!data.doorOpen&&!data.driverDoorOpen&&!data.driverExit){
      low.distance=Math.min(normal,(studio.quality===2?61:23)*Math.max(1,Math.abs(camera.projectionMatrix.elements[5])*.5))
    }
    T.LOD.prototype.update.call(this,camera)
    low.distance=normal
    if(camera===main)mainDistant=low.object.visible
    if(!this.levels[0].object.visible)return
    const a=this.matrixWorld.elements,b=camera.matrixWorld.elements,p=camera.projectionMatrix.elements
    const distance2=(a[12]-b[12])**2+(a[13]-b[13])**2+(a[14]-b[14])**2
    const range=studio.quality===2?(compact?51:74):compact?31:49
    const limit=(range-(camera===main&&mainReduced?4:0))*Math.max(1,Math.abs(p[5])*.5)
    const next=!data.player&&!data.doorOpen&&!data.driverDoorOpen&&!data.driverExit&&
      p[11]===-1&&distance2>=limit*limit
    if(camera===main)mainReduced=next
    if(next===reduced)return
    reduced=next
    for(const w of wheels)w.mesh.geometry=next?street.wheel:parts.wheel
    // The first-person leather steering wheel is a separate attachment.
    if(steering.geometry===parts.steering||steering.geometry===street.steering)
      steering.geometry=next?street.steering:parts.steering
  }
}
