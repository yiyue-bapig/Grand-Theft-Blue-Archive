import {type BufferAttribute,type BufferGeometry,DynamicDrawUsage} from 'three'
import {abs,max,min,mix,smooth} from './math'

// The seated cut uses more rows over the knees. Pair strips by their
// original UVs so the two patterns have a common row and column layout
// during the bend. The extra facing on the standing gold hem is internal.
type Cut={start:number,end:number,book:number,bookIndex:number}
type Strip={columns:number,rows:number}
function strip(uv:BufferAttribute,at:number,last:number):Strip{
  let columns=1
  while(at+columns<last&&uv.getX(at+columns)>0)columns++
  let rows=1
  while(at+columns*rows<last&&uv.getY(at+columns*rows)>0)rows++
  return {columns,rows}
}

const lanes=18
export class SeatDrape {
  readonly geometry:BufferGeometry
  private readonly points:Float32Array
  private readonly book:number
  private readonly bookIndex:number
  private lastSeat=-1
  private readonly updates:{attribute:BufferAttribute,range:{start:number,count:number}}[]=[]
  private changing(key:string,start:number,end:number){
    if(end<=start)return
    const attribute=this.geometry.attributes[key] as BufferAttribute
    attribute.setUsage(DynamicDrawUsage)
    this.updates.push({attribute,range:{start:start*attribute.itemSize,count:(end-start)*attribute.itemSize}})
  }
  constructor(private standing:BufferGeometry,private sitting:BufferGeometry,light:boolean){
    const a=standing.attributes,b=sitting.attributes
    const g=this.geometry=sitting.clone()
    const cut=standing.userData.cut as Cut,to=sitting.userData.cut as Cut
    this.book=to.book
    this.bookIndex=to.bookIndex
    // Dock readers wear trousers. Only the tablet changes between cuts.
    if(cut.start<0){
      this.points=new Float32Array()
      this.changing('position',this.book,b.position.count)
      return
    }
    const tail=to.book-cut.book
    const records:number[]=[]
    let first=to.book,last=0
    // Index, fitted rest position/normal, old and new weights, arc offset.
    // All unchanged face, arm, leg and prop vertices retain their buffers.
    const pair=(i:number,j:number,next=j,u=0)=>{
      const from=(key:string,k:number)=>mix(a[key].getComponent(j,k),a[key].getComponent(next,k),u)
      const x=from('position',0),y=from('position',1),z=from('position',2)
      const dx=b.position.getX(i)-x,dy=b.position.getY(i)-y,dz=b.position.getZ(i)-z
      if(abs(dx)+abs(dy)+abs(dz)<1e-7)return
      first=min(first,i)
      last=max(last,i+1)
      const indices:number[]=[],src=[0,0,0,0],dst=[0,0,0,0]
      const add=(w:number[],index:number,amount:number)=>{
        if(amount<1e-7)return
        let k=indices.indexOf(index)
        if(k<0){k=indices.length;indices.push(index)}
        if(k<4)w[k]+=amount
      }
      for(let k=0;k<4;k++){
        add(src,a.skinIndex.getComponent(j,k),a.skinWeight.getComponent(j,k)*(1-u))
        add(src,a.skinIndex.getComponent(next,k),a.skinWeight.getComponent(next,k)*u)
        add(dst,b.skinIndex.getComponent(i,k),b.skinWeight.getComponent(i,k))
      }
      const normalize=(w:number[])=>{
        const sum=w[0]+w[1]+w[2]+w[3]
        if(sum<1e-7){w[0]=1;return}
        for(let k=0;k<4;k++)w[k]/=sum
      }
      normalize(src);normalize(dst)
      g.attributes.skinIndex.setXYZW(i,indices[0]??0,indices[1]??0,indices[2]??0,indices[3]??0)
      const arc=smooth(.026,.209,Math.hypot(dy,dz))
      records.push(i,x,y,z,from('normal',0),from('normal',1),from('normal',2),...src,...dst,
        arc*.028*Math.sign(x)*smooth(.094,.19,abs(x)),arc*(1-smooth(-.047,.043,z)),arc*.052*smooth(.006,.17,z))
    }

    let src=cut.start,dst=cut.start,panel=0
    while(src<cut.end&&dst<cut.end+tail){
      const one=strip(a.uv as BufferAttribute,src,cut.end)
      const two=strip(b.uv as BufferAttribute,dst,cut.end+tail)
      if(!light||panel%4!==3){
        for(let r=0;r<two.rows;r++){
          const t=(one.rows-1)*r/max(1,two.rows-1),low=Math.floor(t)
          for(let col=0;col<two.columns;col++){
            const j=src+min(col,one.columns-1)+low*one.columns
            pair(dst+r*two.columns+col,j,low<one.rows-1?j+one.columns:j,t-low)
          }
        }
        dst+=two.rows*two.columns
      }
      src+=one.rows*one.columns
      panel++
    }
    for(let i=cut.end+tail;i<to.book;i++)pair(i,i-tail)
    this.points=new Float32Array(records)
    this.changing('position',first,b.position.count)
    this.changing('normal',first,last)
    this.changing('skinWeight',first,last)
  }
  matches(g:BufferGeometry){
    return this.standing===g||this.sitting===g
  }
  set(sit:number){
    if(sit===this.lastSeat)return this.geometry
    this.lastSeat=sit
    const changed=this.points,g=this.geometry.attributes,b=this.sitting.attributes
    const t=smooth(.088,.937,sit),arc=4*t*(1-t)
    // Clear the rolled bench edge before the rear hem hangs freely.
    const hem=.224*(1-t)**5
    const p=g.position,n=g.normal,w=g.skinWeight
    for(let k=0;k<changed.length;k+=lanes){
      const i=changed[k]
      p.setXYZ(i,mix(changed[k+1],b.position.getX(i),t)+arc*changed[k+15],
        mix(changed[k+2],b.position.getY(i),t)+arc*(.031+hem*changed[k+16]),
        mix(changed[k+3],b.position.getZ(i),t)+arc*changed[k+17])
      const x=mix(changed[k+4],b.normal.getX(i),t),y=mix(changed[k+5],b.normal.getY(i),t)
      const z=mix(changed[k+6],b.normal.getZ(i),t)
      const length=Math.hypot(x,y,z)
      if(length>.0001)n.setXYZ(i,x/length,y/length,z/length)
      else n.setXYZ(i,b.normal.getX(i),b.normal.getY(i),b.normal.getZ(i))
      w.setXYZW(i,mix(changed[k+7],changed[k+11],t),mix(changed[k+8],changed[k+12],t),
        mix(changed[k+9],changed[k+13],t),mix(changed[k+10],changed[k+14],t))
    }
    // Open the exercise book as the hands come together on the lap.
    const book=smooth(.485,.946,sit)
    const scale=changed.length?1:.82
    this.geometry.setDrawRange(0,book>.01?Infinity:this.bookIndex)
    if(book>.01)for(let i=this.book;i<p.count;i++){
      const x=b.position.getX(i),y=b.position.getY(i),z=b.position.getZ(i)
      p.setXYZ(i,mix(.173*scale,x,book),mix(.864*scale,y,book)+.056*arc*book,
        mix(.032*scale,z,book)+.039*arc*book)
    }
    // Only the moving hem and pages need fresh vertex data. A second
    // evaluation before drawing shares the same pending upload range.
    if(changed.length||book>.01)for(const {attribute,range} of this.updates){
      if(!attribute.updateRanges.length)attribute.updateRanges.push(range)
      attribute.needsUpdate=true
    }
    return this.geometry
  }
}
