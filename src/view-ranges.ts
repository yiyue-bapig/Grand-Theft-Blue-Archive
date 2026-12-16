import {Box3,type BufferGeometry,type Frustum,type Vector3,type Mesh,type Material} from 'three'
import type {SolidOcclusion} from './solid-occlusion'

// Spatial batches may straddle a street corner or a distance fade. Trim
// invisible runs at each end in the existing index order. No index uploads
// or sorting during play. Only split if a long internal gap pays for a draw.
const chunk=192*3
const group=12
type Break={mesh:Mesh,mat:Material[],groups:BufferGeometry['groups'],prior:BufferGeometry['groups']}
type Rows={fine:Float32Array;wide?:Float32Array;split?:Break}
export class ViewRanges {
  private readonly bounds=new WeakMap<BufferGeometry,Rows>()
  private readonly box=new Box3()
  private readonly modified:BufferGeometry[]=[]
  private readonly split:Break[]=[]
  add(g:BufferGeometry,wind:boolean,mesh?:Mesh){
    const index=g.index!
    if(index.count<chunk*3||g.drawRange.start!==0||g.drawRange.count!==Infinity)return
    const idx=index.array,p=g.attributes.position.array,margin=wind?.66:.025
    const data=new Float32Array(Math.ceil(index.count/chunk)*6)
    for(let i=0,j=0;i<idx.length;i+=chunk){
      const end=Math.min(i+chunk,idx.length)
      let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity
      for(let n=i;n<end;n++){
        const a=idx[n]*3,x=p[a],y=p[a+1],z=p[a+2]
        if(x<x0)x0=x;if(y<y0)y0=y;if(z<z0)z0=z
        if(x>x1)x1=x;if(y>y1)y1=y;if(z>z1)z1=z
      }
      data[j++]=x0-margin;data[j++]=y0-margin;data[j++]=z0-margin
      data[j++]=x1+margin;data[j++]=y1+margin;data[j++]=z1+margin
    }
    // Long rows of roof tiles, fences, cornices and shop interiors often
    // lie behind one wall. Skip those runs a dozen chunks at a time, while
    // retaining the original artist/draw order and all decal priorities.
    let wide:Float32Array|undefined
    if(data.length>=group*3*6){
      wide=new Float32Array(Math.ceil(data.length/(6*group))*6)
      for(let j=0,k=0;j<data.length;j+=group*6,k+=6){
        wide.set(data.subarray(j,j+6),k)
        const end=Math.min(j+group*6,data.length)
        for(let p=j+6;p<end;p+=6){
          for(let a=0;a<3;a++){
            wide[k+a]=Math.min(wide[k+a],data[p+a])
            wide[k+a+3]=Math.max(wide[k+a+3],data[p+a+3])
          }
        }
      }
    }
    const rows:Rows={fine:data,wide}
    if(mesh&&wide&&wide.length>=36&&!g.groups.length&&!Array.isArray(mesh.material)){
      rows.split={mesh,mat:[],prior:g.groups,groups:[
        {start:0,count:0,materialIndex:0},{start:0,count:0,materialIndex:0}
      ]}
    }
    this.bounds.set(g,rows)
  }
  private outside(data:Float32Array,j:number,view:Frustum,at:Vector3,limit2:number,
    clip:number,walls?:Pick<SolidOcclusion,'hidden'>){
    if(data[j+4]<clip)return true
    if(limit2<Infinity){
      const x=Math.max(0,data[j]-at.x,at.x-data[j+3])
      const y=Math.max(0,data[j+1]-at.y,at.y-data[j+4])
      const z=Math.max(0,data[j+2]-at.z,at.z-data[j+5])
      if(x*x+y*y+z*z>limit2)return true
    }
    const b=this.box
    b.min.fromArray(data,j);b.max.fromArray(data,j+3)
    if(!view.intersectsBox(b))return true
    return !!walls?.hidden(b)
  }
  // False means that no triangle in the cell can contribute to the image.
  trim(g:BufferGeometry,view:Frustum,at:Vector3,limit:number,clip:number,walls?:Pick<SolidOcclusion,'hidden'>){
    const rows=this.bounds.get(g)
    if(!rows)return true
    const {fine:data,wide}=rows,limit2=limit*limit
    let first=0,last=data.length-6,gap=0,tail=0
    if(wide){
      let left=0,right=wide.length-6
      while(left<=right&&this.outside(wide,left,view,at,limit2,clip,walls))left+=6
      if(left>right)return false
      while(right>left&&this.outside(wide,right,view,at,limit2,clip,walls))right-=6
      first=left*group
      last=Math.min(last,(right+6)*group-6)
      // Four consecutive wide blocks prove that at least 9,216 triangles
      // are entirely hidden. Bracket just the largest hole; the batches
      // on either side keep their original material and triangle order.
      if(rows.split&&right-left>=30){
        let run=0
        for(let j=left+6;j<right;j+=6){
          if(this.outside(wide,j,view,at,limit2,clip,walls)){
            run+=6
            if(run>gap){gap=run;tail=j+6}
          }else run=0
        }
      }
    }
    while(first<=last&&this.outside(data,first,view,at,limit2,clip,walls))first+=6
    if(first>last)return false
    while(last>first&&this.outside(data,last,view,at,limit2,clip,walls))last-=6
    const split=rows.split
    if(gap>=24&&split&&first<(tail-gap)*group&&last>=tail*group&&!Array.isArray(split.mesh.material)){
      const a=split.groups[0],b=split.groups[1]
      a.count=(tail-gap)/6*group*chunk
      b.start=tail/6*group*chunk
      b.count=g.index!.count-b.start
      split.mat[0]=split.mesh.material
      split.mesh.material=split.mat
      g.groups=split.groups
      this.split.push(split)
    }
    if(first!==0||last!==data.length-6){
      const start=first/6*chunk,end=Math.min((last/6+1)*chunk,g.index!.count)
      g.setDrawRange(start,end-start)
      this.modified.push(g)
    }
    return true
  }
  restore(){
    for(const s of this.split){
      s.mesh.material=s.mat[0]
      s.mesh.geometry.groups=s.prior
    }
    this.split.length=0
    for(const g of this.modified)g.setDrawRange(0,Infinity)
    this.modified.length=0
  }
}
