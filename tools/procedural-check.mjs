// Numeric QC on the synthetic arrays. Optional local test chart uses the
// same two array components under raking light, never the source photos.
import {makeSurface} from './procedural-surfaces.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const path='.cache/materials'
mkdirSync(path,{recursive:true})
const chart=process.argv.includes('--chart'),all={}
for(const n of [512,1024]){
  const hashes={minerals:createHash('sha256'),normals:createHash('sha256')}
  const rows=[],cell=256,side=4*cell
  const buf=chart?Buffer.alloc(side*side*3):null
  for(let j=0;j<16;j++){
    const maps=makeSurface(j,n)
    const {minerals:m,normals:r}=maps
    for(const [name,h] of Object.entries(hashes)){
      assert.equal(maps[name].length,n*n*4);h.update(maps[name])
    }
    let v=0,s=0,ang=0,ao=0,gloss=0,band=0,seam=0,maxNormal=0,minAO=255
    for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i+=4){
      const a=m[i+1],nx=r[i]-128,ny=r[i+1]-128
      v+=a;s+=a*a;ao+=m[i+3];gloss+=r[i+2];ang+=nx*nx+ny*ny
      minAO=Math.min(minAO,m[i+3]);maxNormal=Math.max(maxNormal,nx*nx+ny*ny)
      const X=Math.abs(a-m[x?i-3:i+4*(n-1)+1]),Y=Math.abs(a-m[y?i-4*n+1:i+4*n*(n-1)+1])
      if(!x)seam+=X;if(!y)seam+=Y
      band+=X+Y
    }
    const q=n*n,mean=v/q,sd=Math.sqrt(s/q-mean*mean),slope=Math.sqrt(ang/q)
    assert(Math.abs(mean-128)<2&&sd>3.5&&sd<40&&slope>.75&&maxNormal<128*128&&minAO>=83)
    const row=[j,mean,sd,slope,ao/q,gloss/q,seam*n/band].map(x=>+x.toFixed(2))
    // Only the fitted masonry layers intentionally put mortar on the seam.
    if(![0,2,13].includes(j))assert(row[6]<1.5,'Visible wrap discontinuity in layer '+j)
    rows.push(row)
    if(!chart)console.log(n,...row)
    if(chart){
      const subs=n/cell
      for(let y=0;y<cell;y++)for(let x=0;x<cell;x++){
        const col=[0,0,0]
        for(let a=0;a<subs;a++)for(let b=0;b<subs;b++){
          const p=((n-1-y*subs-a)*n+x*subs+b)*4
          const dx=(r[p]-128)/127,dy=(r[p+1]-128)/127
          const sun=Math.max(0,Math.sqrt(Math.max(0,1-dx*dx-dy*dy))*.39+dy*.46-dx*.8)
          const lighting=(.54+sun*1.19)*(.3+.7*m[p+3]/255)
          for(let i=0;i<3;i++)col[i]+=Math.max(0,Math.min(255,(153+1.44*(m[p+i]-128))*lighting))
        }
        const index=3*((Math.floor(j/4)*cell+y)*side+(j%4)*cell+x)
        for(let i=0;i<3;i++)buf[index+i]=Math.round(col[i]/(subs*subs))
      }
    }
  }
  all[n]={minerals:hashes.minerals.digest('hex'),normals:hashes.normals.digest('hex'),rows}
  if(chart){
    const {default:sharp}=await import('sharp')
    await sharp(buf,{raw:{width:side,height:side,channels:3}}).png().toFile(path+'/surface-'+n+'.png')
  }
}
writeFileSync(path+'/layers.json',JSON.stringify(all,null,2)+'\n')
console.log('PBR arrays OK at 512 and 1024')
