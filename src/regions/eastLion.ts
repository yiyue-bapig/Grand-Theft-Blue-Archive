import { Build, K } from '../geometry'
import { sides } from '../craft'
import { half, PI, TAU, sin, cos, tint, sat, type XZ, type Pt } from '../math'
import { cord, lathe, ringFace, surface, type Station } from './eastCarve'

// Kept inline so both dev and packaged offline play use the same model and no
// network or loader is needed before collision and rendering are committed.
function meshData(){
  // Headless physics tests run the same placement functions outside Vite.
  if(typeof window==='undefined')return null
  const files=import.meta.glob<string>('./eastLion.bin',{query:'?url&inline',import:'default',eager:true})
  const asset=files['./eastLion.bin']
  const raw=Uint8Array.from(atob(asset.slice(asset.indexOf(',')+1)),c=>c.charCodeAt(0))
  return new DataView(raw.buffer)
}
const model=meshData()
const compactOffset=model?8+model.getUint32(0,true)*10+model.getUint32(4,true)*6:0
const limestone=0xe5ded2,aged=0xb7b3aa,brass=0xd1a45c,antique=0x916333,bright=0xffdb91

export function lionImpression(g:Build,width:number){
  if(!model)return
  // Cast the face of the compact carving into a thin bronze escutcheon.
  // At the jaw the surface sweeps back behind the plate, leaving undercuts
  // between cheek and mane and a real opening into the mouth.
  const data=model,count=data.getUint32(compactOffset,true),tris=data.getUint32(compactOffset+4,true)
  const body=g.geo.get(g.x,g.z,g.level),ids=new Int32Array(count).fill(-1)
  const coord=(i:number,k:number)=>data.getInt16(compactOffset+8+i*10+k,true)/9000
  const cast=(i:number)=>{
    if(ids[i]>=0)return ids[i]
    const at=compactOffset+8+i*10,s=width/2.13
    const t=sat((coord(i,2)-1.448)*6.15),scale=.483*t*t*(3-2*t)
    const x=coord(i,0)*s,y=(coord(i,2)-2.308)*s,z=(coord(i,4)*scale-.027)*s
    const nx=data.getInt8(at+6)*scale,ny=data.getInt8(at+7)*scale,nz=data.getInt8(at+8)
    const len=Math.hypot(nx,ny,nz)||1,ao=data.getUint8(at+9)/255
    return ids[i]=body.point(...g.p(x,y,z),(nx*g.c+nz*g.s)/len,ny/len,(nz*g.c-nx*g.s)/len,
      tint(0xfac276,.117+.956*ao),K.bronze,x,y)
  }
  const visible=(i:number)=>coord(i,2)>1.448&&coord(i,4)>.078
  for(let i=0,at=compactOffset+8+10*count;i<tris;i++,at+=6){
    const a=data.getUint16(at,true),b=data.getUint16(at+2,true),c=data.getUint16(at+4,true)
    if(visible(a)||visible(b)||visible(c))body.face(cast(a),cast(b),cast(c))
  }
}

function sculpture(g:Build,dir:number,size:number,compact:boolean){
  if(!model)return
  const start=compact?compactOffset:0,count=model.getUint32(start,true),tris=model.getUint32(start+4,true)
  const b=g.geo.get(g.x,g.z,1),root=b.count
  let at=start+8
  for(let i=0;i<count;i++,at+=10){
    const x=model.getInt16(at,true)/9000*size*dir,y=model.getInt16(at+2,true)/9000*size,z=model.getInt16(at+4,true)/9000*size
    const nx=model.getInt8(at+6)/127*dir,ny=model.getInt8(at+7)/127,nz=model.getInt8(at+8)/127
    const ao=model.getUint8(at+9)/255
    b.point(g.x+x*g.c+z*g.s,g.y+y,g.z-x*g.s+z*g.c,nx*g.c+nz*g.s,ny,nz*g.c-nx*g.s,
      tint(limestone,ao),K.carving,x+z*.37,y)
  }
  for(let i=0;i<tris;i++,at+=6){
    const a=root+model.getUint16(at,true),j=root+model.getUint16(at+2,true),k=root+model.getUint16(at+4,true)
    if(dir>0)b.face(a,j,k)
    else b.face(a,k,j)
  }
}

function plinth(g:Build,s:number,compact:boolean){
  const shape:XZ[]=[[1.352,0],[1.413,.054],[1.416,.135],[1.378,.181],[1.277,.195],
    [1.254,.249],[1.253,.294],[1.194,.326],[1.158,.394],[1.149,.448],[1.181,.482],
    [1.207,.503],[1.209,.927],[1.174,.949],[1.142,.983],[1.18,1.049],
    [1.258,1.102],[1.336,1.116],[1.367,1.163],[1.377,1.221],[1.42,1.243],[1.418,1.299],[1.391,1.325]]
  // A continuous ogee moulding extruded around the chamfered granite base.
  const corner=(w:number,j:number):XZ=>{
    const vertex=Math.floor(j/4),turn=vertex*half
    const a=turn+(j%4)*PI/6
    const cornerX=vertex===0||vertex===1?1:-1,cornerZ=vertex===0||vertex===3?1:-1
    return [((w-.109)*cornerX+.109*sin(a))*s,((w-.161)*cornerZ+.109*cos(a))*s]
  }
  for(let j=0;j<shape.length-1;j++){
    const [lo,y]=shape[j],[up,y1]=shape[j+1]
    const c=j===8||j===13||j===16?0x96998f:lo<1.19?aged:limestone
    for(let i=0;i<16;i++){
      const a=corner(lo,i),b=corner(lo,(i+1)%16),p=corner(up,i),q=corner(up,(i+1)%16)
      const l=Math.hypot(a[0]-b[0],a[1]-b[1])
      g.quad([a[0],y*s,a[1]],[b[0],y*s,b[1]],[q[0],y1*s,q[1]],[p[0],y1*s,p[1]],
        c,K.carving,[[0,y],[l,y],[l,y1],[0,y1]])
    }
  }
  g.plate(Array.from({length:16},(_,i)=>corner(1.391,i)),1.325*s,limestone,K.carving)
  g.collider(0,0,0,2.815*s,1.325*s,2.719*s,'prop','stone')
  for(let i=0;i<4;i++){
    const f=g.at(0,.713*s,0,i*half,2).at(0,0,(i%2?1.207:1.156)*s)
    const a=(i%2?.956:1.023)*s
    f.bevel(0,-.188*s,.004*s,a*2,.376*s,.05*s,0x98968e,K.carving,.024*s)
    f.bevel(0,-.146*s,.027*s,a*2-.083*s,.292*s,.049*s,0xb1afa4,K.carving,.021*s)
    if(!compact&&i===0){
      // A pair of auspicious cloud scrolls carved in low relief on the front.
      const path:Station[]=[[.123,-.043,.065,.012],[.224,.017,.066,.022],[.299,.076,.064,.026],
        [.411,.091,.062,.031],[.51,-.038,.063,.029],[.459,-.08,.063,.025],
        [.383,-.055,.062,.019],[.408,-.019,.061,.012]]
      const tail:Station[]=[[.224,-.068,.064,.008],[.314,-.101,.062,.024],[.441,-.109,.066,.023],
        [.579,-.036,.061,.026],[.68,.066,.067,.027],[.795,.081,.066,.029],
        [.861,.006,.064,.026],[.793,-.071,.063,.025],[.723,-.047,.065,.019],[.74,.004,.065,.015]]
      for(const a of sides)for(const points of [path,tail])
        cord(f,points.map(([x,y,z,r])=>[x*s*a,y*s,z*s,r*s]),limestone,K.carving,5,3,.76)
      ringFace(f,0,0,.067*s,.112*s,.112*s,.023*s,limestone,18,K.carving)
      surface(f,32,4,(u,v)=>{
        const a=u*TAU,r=s*v*(.082+.016*cos(8*a))
        return [r*sin(a),r*cos(a),s*(.084+.025*(1-v))]
      },limestone,K.carving)
      continue
    }
    const count=compact?7:11
    for(let j=0;j<count;j++){
      const x=(j-(count-1)/2)*(a*1.78/count)
      const w=s*(compact?.128:.082),front=.066*s
      const rise=.144*s
      const p:Pt=[x,0,front+.043*s],b:Pt=[x,-rise,front],t:Pt=[x,rise,front]
      for(const side of sides){
        const q:Pt=[x+w*side,0,front]
        f.tri(b,p,q,aged,K.carving)
        f.tri(q,p,t,limestone,K.carving)
      }
    }
  }
}

function ornament(g:Build,dir:number,s:number,compact:boolean){
  const f=g.detail(1),n=g.detail(3)
  // Rolled edges return into the stone at each shoulder. The lip lifts over
  // the breast feathers so they cannot poke through its front at close range.
  const collar:XZ[]=[[-.026,0],[.007,.002],[.021,.015],[.014,.031],[.006,.037],
    [.006,.093],[.017,.1],[.022,.117],[.008,.128],[-.028,.127]]
  surface(f,compact?22:32,collar.length-1,(u,_v,_i,j)=>{
    const a=u*TAU,b=cos(a),[r,y]=collar[j]
    return [(.851+r)*sin(a)*s,(1.44+y-.094*b*b-.027*b)*s,(.043+(.753+r)*b)*s]
  },(_u,v)=>v<.32||v>.63?brass:antique,K.bronze)
  const bell=f.at(0,1.151*s,.817*s)
  const profile:XZ[]=[[0,-.203],[.098,-.198],[.154,-.151],[.183,-.047],[.187,-.009],
    [.197,.001],[.196,.035],[.176,.046],[.149,.115],[.103,.15],[.036,.169],[0,.17]]
  lathe(bell,profile.map(([x,y])=>[x*s,y*s]),(_u,v)=>v>.44&&v<.65?bright:brass,K.gold,compact?12:18)
  ringFace(bell,0,.201*s,0,.062*s,.09*s,.023*s,antique,12)
  for(const side of sides){
    const slot:Station[]=[[0,-.136,.148,.007],[.074,-.134,.145,.013],[.128,-.098,.106,.02]]
    cord(n.at(0,1.151*s,.817*s),slot.map(([x,y,z,r])=>[x*side*s,y*s,z*s,r*s]),0x45362c,K.panel,5,2)
  }
  // A woven brocade ball takes the weight of the raised foot. Diamond cells
  // are displaced radially so the pattern holds in silhouette and in shade.
  const ball=f.at(dir*.573*s,.343*s,.825*s)
  const sph=(a:number,b:number,r:number):Pt=>[r*sin(a)*cos(b)*s,r*sin(b)*s,r*cos(a)*cos(b)*s]
  surface(ball,compact?18:24,compact?10:14,(u,v)=>sph(u*TAU,(v-.5)*PI,.341),
    (_u,v)=>tint(0x705038,1+.23*cos(v*PI*2-PI)),K.bronze)
  for(let j=0;j<5;j++)for(const a of sides){
    surface(ball,compact?2:4,compact?12:24,(u,v)=>{
      const b=(v-.5)*PI,t=.347+.014*sin(PI*u)+a*.005*cos(9*b)
      return sph(j*TAU/5+a*b*1.139+.191*(u-.5),b,t)
    },(u)=>u===0||u===1?antique:bright,K.gold,false)
  }
  ringFace(ball,0,0,.345*s,.117*s,.117*s,.018*s,bright,compact?12:21)
  surface(ball,compact?16:32,4,(u,v)=>{
    const a=TAU*u,r=.128*s*v
    return [r*cos(a),r*sin(a),s*(.35+.025*cos(a*8)*sin(PI*v)+.018*(1-v))]
  },(u,v)=>tint(brass,.918+.29*cos(u*TAU*8)*sin(PI*v)),K.gold)
  ringFace(ball,0,0,.368*s,.036*s,.036*s,.013*s,bright,12)
}

/** Local +Z faces the path. The origin is the ground below the pedestal. */
export function guardian(g:Build,dir=1,scale=1,compact=false){
  plinth(g,scale,compact)
  const f=g.at(0,1.322*scale,0)
  f.disc(0,0,0,1.015*scale,3.11*scale,'prop','stone')
  sculpture(f,dir,scale,compact)
  ornament(f,dir,scale,compact)
}
