// The game reads only the bundled Spring data. Its authoring tools and the
// optional interchange model never ship in the offline application.
export const motionUnit=.0875
// Orientation of the satchel in the re-bound Spring mesh.
export const satchelYaw=1.036
type Level={vertices:number;counts:number[];morphs:number[]}
type Manifest={names:string[];expressions:string[];bones:{name:string;parent:number;xyz:number[]}[];palette:number[];lod:Level[]}
const fail=():never=>{throw Error('春日角色数据不完整，请检查游戏文件')}
const finiteInt=(v:number,n:number)=>Number.isInteger(v)&&v>=0&&v<n

export function parseSpring(buffer:ArrayBuffer){
  const v=new DataView(buffer)
  if(v.byteLength<12||v.getUint32(0)!==0x53505231)fail()
  const bytes=v.getUint32(4,true)
  if(!bytes||bytes>524288||bytes+8>=buffer.byteLength)fail()
  const meta=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(buffer,8,bytes))) as Manifest
  const {palette,names,expressions}=meta
  if(meta.lod.length!==3||meta.bones.length!==341||expressions.length!==27||names.length!==11||
    !palette.length||palette.some(i=>!finiteInt(i,meta.bones.length))||new Set(palette).size!==palette.length)fail()
  const bones=meta.bones.map(({name,xyz,parent},i)=>{
    if(!name||xyz.length!==3||!xyz.every(Number.isFinite)||(i===0?parent!==-1:!finiteInt(parent,i)))fail()
    return {i,name,parent,xyz:xyz.map(x=>x/motionUnit)}
  })
  let off=8+bytes
  // Each channel occupies a contiguous plane. No per-vertex objects are
  // constructed. A DataView reads multi-byte channels at odd offsets too.
  function read(n:number){
    const start=off
    off+=n
    if(!Number.isSafeInteger(n)||n<0||off>v.byteLength)fail()
    return start
  }
  function colors(count:number,width:number){
    const start=read(count*width)
    const a=new Uint8Array(count*width)
    for(let k=0;k<width;k++){
      let i=start+k*count
      for(let j=k;j<a.length;j+=width)a[j]=v.getUint8(i++)
    }
    return a
  }
  function unpack(header:Level){
    const {vertices:n,counts}=header
    if(!finiteInt(n,250001)||n<500||counts.length!==names.length||counts.some(x=>!finiteInt(x,1500001)||x%3!==0))fail()
    const position=new Float32Array(n*3),normal=new Float32Array(n*3)
    for(let k=0;k<3;k++){
      let t=0,start=read(2*n)
      for(let j=k;j<n*3;j+=3){
        t=(t+v.getInt16(start,true))<<16>>16
        position[j]=(t/32768+(k===1?.94:0))/motionUnit
        start+=2
      }
    }
    let p=read(4*n)
    for(let i=0;i<normal.length;i+=3,p+=2){
      let x=v.getInt16(p,true)/32767,y=v.getInt16(p+2*n,true)/32767
      const z=1-Math.abs(x)-Math.abs(y)
      if(z<0){
        const old=x
        x=(1-Math.abs(y))*(old<0?-1:1)
        y=(1-Math.abs(old))*(y<0?-1:1)
      }
      const inv=1/Math.sqrt(x*x+y*y+z*z)
      normal[i]=x*inv;normal[i+1]=y*inv;normal[i+2]=z*inv
    }
    const pigment=colors(n,3),uv=new Float32Array(2*n)
    p=read(4*n)
    for(let j=0;j<uv.length;j+=2,p+=2){
      uv[j]=v.getUint16(p,true)/65535;uv[j+1]=v.getUint16(p+2*n,true)/65535
    }
    const detail=colors(n,4),relief=colors(n,2)
    const border=new Float32Array(n),line=read(n)
    for(let i=0;i<n;i++)border[i]=v.getUint8(line+i)*(2/255)
    const region=new Uint8Array(buffer,read(n),n).slice()
    const compact=palette.length<=256,step=compact?1:2
    const joints=compact?new Uint8Array(n*4):new Uint16Array(n*4)
    const skinIndex=new Uint16Array(n*4),skinWeight=new Float32Array(n*4)
    for(let k=0;k<4;k++){
      let s=read(n*step)
      for(let i=k;i<joints.length;i+=4,s+=step){
        const j=compact?v.getUint8(s):v.getUint16(s,true)
        if(j>=palette.length)fail()
        joints[i]=j;skinIndex[i]=palette[j]
      }
    }
    p=read(3*n)
    for(let j=0;j<n;j++){
      const a=v.getUint8(p+j),b=v.getUint8(p+n+j),c=v.getUint8(p+n*2+j)
      if(a+b+c>=255||region[j]<1||region[j]>27)fail()
      const i=j*4
      skinWeight[i]=(255-a-b-c)/255;skinWeight[i+1]=a/255;skinWeight[i+2]=b/255;skinWeight[i+3]=c/255
    }
    function indices(len:number){
      const narrow=n<=65535,step=narrow?2:4
      const a=narrow?new Uint16Array(len):new Uint32Array(len)
      let s=read(step*len),t=0
      for(let j=0;j<len;j++,s+=step){
        t=narrow?(t+v.getUint16(s,true))&65535:(t+v.getUint32(s,true))>>>0
        if(t>=n)fail()
        a[j]=t
      }
      return a
    }
    let start=0
    const materials=counts.map((length,i)=>{
      const result={name:names[i],start,length}
      start+=length
      return result
    })
    const index=indices(start)
    if(header.morphs.length!==expressions.length)fail()
    const morphs=header.morphs.map((len,id)=>{
      if(!finiteInt(len,n+1))fail()
      const rows=indices(len),deltas=new Float32Array(len*3)
      for(let k=0;k<3;k++){
        let s=read(len*2)
        for(let i=k;i<deltas.length;i+=3,s+=2)deltas[i]=v.getInt16(s,true)/(262144*motionUnit)
      }
      return {name:expressions[id],indices:rows,deltas}
    })
    return {position,normal,index,pigment,uv,detail,relief,region,border,skinIndex,joints,skinWeight,materials,morphs}
  }
  const lods=meta.lod.map(unpack)
  if(off!==v.byteLength)fail()
  return {...lods[0],model:'春日',bones,palette,lods}
}
export type SpringModel=ReturnType<typeof parseSpring>
export type SpringLevel=SpringModel['lods'][number]
