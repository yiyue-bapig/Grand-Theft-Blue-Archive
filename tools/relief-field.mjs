// Pure generator shared by the offline texture baker and all three editions.
// Keep the same seed and sample order, including the blue-channel noise.
export function reliefRGB(slopesOnly=false){
  const W=1024,N=W*W,seed=142199
  let state=seed
  const rng=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
  const mix=(a,b,t)=>a+(b-a)*t,cap=t=>Math.max(0,Math.min(1,t)),s=x=>x*x*(3-2*x)
  const fb=new Float32Array(N),a=slopesOnly?null:new Float32Array(N)
  function noise(n,m=n){
    const pts=Float32Array.from({length:n*m},()=>rng()*2-1)
    return (x,y)=>{
      const u=x*n/W,v=y*m/W,xx=Math.floor(u),yy=Math.floor(v)
      const i=(xx+n*4)%n,j=(yy+m*4)%m,k=(i+1)%n,l=(j+1)%m
      return mix(mix(pts[i+n*j],pts[k+n*j],s(u-xx)),mix(pts[i+n*l],pts[k+n*l],s(u-xx)),s(v-yy))
    }
  }
  const oct=[noise(3),noise(7),noise(17),noise(34),noise(71),noise(140),noise(260),noise(540),noise(982)]
  const warp=noise(6),warp2=noise(6),wash=noise(9,5),streak=noise(67,4)
  for(let j=0;j<W;j++)for(let i=0;i<W;i++){
   const k=j*W+i
   const u=i+32*warp(i,j),v=j+32*warp2(i,j)
   let total=0,scale=.40
   for(const proc of oct){
     total+=scale*proc(u,v)
     scale*=.80
   }
   const vein=Math.pow(1-Math.abs(total),17)
   const grit=oct[7](u,v)*.24+oct[8](i,j)*.32+(rng()-.5)*.38
   const pits=Math.max(0,(rng()-.991)*65)
   fb[k]=total*.72+grit*.48+vein*.096-pits
   if(a){
     const film=wash(i,j)*.12+streak(i,j)*.035
     a[k]=total*.84+film+grit*.42+vein*.071-pits*.67
   }
  }
  const pixels=new Uint8Array(N*(slopesOnly?2:3))
  for(let j=0;j<W;j++)for(let i=0;i<W;i++){
   const k=j*W+i
   const nx=fb[j*W+(i+1)%W]-fb[j*W+(i+W-1)%W]
   const ny=fb[(j+1)%W*W+i]-fb[(j+W-1)%W*W+i]
   // Match the original TextureLoader flipY in the GPU-ready RG array.
   const off=slopesOnly?2*((W-1-j)*W+i):3*k
   pixels[off]=Math.round(cap(.5+nx*.63)*255)
   pixels[off+1]=Math.round(cap(.5+ny*.63)*255)
   if(a)pixels[off+2]=Math.round(cap(.5+a[k]*.48)*255)
  }
  return pixels
}
