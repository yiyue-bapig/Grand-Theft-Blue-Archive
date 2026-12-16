// Offline quadric error decimator for the guardian carving. The batches
// contain disjoint one-rings, so a cut cannot invalidate neighbours mid-pass.
export function simplify(positions,cells,target){
  const count=positions.length
  const points=positions.slice(),faces=cells.slice()
  const Q=new Float64Array(count*10),first=new Int32Array(count),next=new Int32Array(cells.length*3)
  const best=new Float32Array(count),mate=new Int32Array(count),lambda=new Float32Array(count)
  const locked=new Uint8Array(count),visited=new Int32Array(count),ids=new Uint32Array(count)
  const weights=points.map(p=>p[2]/185>.86&&p[1]/235>.53?2.5:1)
  function addQ(i,x,y,z,d){
    const a=i*10
    Q[a]+=x*x;Q[a+1]+=x*y;Q[a+2]+=x*z;Q[a+3]+=x*d
    Q[a+4]+=y*y;Q[a+5]+=y*z;Q[a+6]+=y*d
    Q[a+7]+=z*z;Q[a+8]+=z*d;Q[a+9]+=d*d
  }
  function edge(i,j){
    if(i>j)return
    const p=points[i],q=points[j],a=i*10,b=j*10
    const xx=Q[a]+Q[b],xy=Q[a+1]+Q[b+1],xz=Q[a+2]+Q[b+2],xd=Q[a+3]+Q[b+3]
    const yy=Q[a+4]+Q[b+4],yz=Q[a+5]+Q[b+5],yd=Q[a+6]+Q[b+6]
    const zz=Q[a+7]+Q[b+7],zd=Q[a+8]+Q[b+8],dd=Q[a+9]+Q[b+9]
    const dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2]
    const u=xx*dx+xy*dy+xz*dz,v=xy*dx+yy*dy+yz*dz,w=xz*dx+yz*dy+zz*dz
    const den=dx*u+dy*v+dz*w
    const t=den<1e-11?.5:Math.max(.035,Math.min(.965,-(u*p[0]+v*p[1]+w*p[2]+dx*xd+dy*yd+dz*zd)/den))
    const x=p[0]+dx*t,y=p[1]+dy*t,z=p[2]+dz*t
    const dist2=dx*dx+dy*dy+dz*dz
    const cost=(x*(x*xx+2*(y*xy+z*xz+xd))+y*(y*yy+2*(z*yz+yd))+z*(z*zz+2*zd)+dd
      +.0015*dist2+.000013*dist2*dist2)*(weights[i]+weights[j])
    if(cost<best[i]){best[i]=cost;mate[i]=j;lambda[i]=t}
    if(cost<best[j]){best[j]=cost;mate[j]=i;lambda[j]=1-t}
  }
  function valid(i,j,p){
    const a=points[i]
    for(let k=first[i];k!==-1;k=next[k]){
      const face=faces[(k/3)|0]
      const b=face[(k+1)%3],c=face[(k+2)%3]
      if(b===j||c===j)continue
      const t=points[b],s=points[c]
      const ex=s[0]-t[0],ey=s[1]-t[1],ez=s[2]-t[2]
      const x=a[0]-t[0],y=a[1]-t[1],z=a[2]-t[2],u=p[0]-t[0],v=p[1]-t[1],w=p[2]-t[2]
      const nx=y*ez-z*ey,ny=z*ex-x*ez,nz=x*ey-y*ex
      const mx=v*ez-w*ey,my=w*ex-u*ez,mz=u*ey-v*ex
      const d=nx*mx+ny*my+nz*mz
      if(d<.056*(nx*nx+ny*ny+nz*nz)||d*d<.147*(nx*nx+ny*ny+nz*nz)*(mx*mx+my*my+mz*mz))return false
    }
    return true
  }
  function mark(i){
    locked[i]=1
    for(let k=first[i];k!==-1;k=next[k]){
      const f=faces[(k/3)|0]
      locked[f[0]]=locked[f[1]]=locked[f[2]]=1
    }
  }
  let total=faces.length
  for(let pass=0;total>target&&pass<42;pass++){
    Q.fill(0);first.fill(-1);locked.fill(0);best.fill(Infinity);visited.fill(-1)
    for(let r=0;r<total;r++){
      const f=faces[r],a=points[f[0]],b=points[f[1]],c=points[f[2]]
      const ab=b[0]-a[0],ac=b[1]-a[1],ad=b[2]-a[2],u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2]
      let x=ac*w-ad*v,y=ad*u-ab*w,z=ab*v-ac*u
      const inv=1/(Math.sqrt(x*x+y*y+z*z)||1)
      x*=inv;y*=inv;z*=inv
      const d=-(x*a[0]+y*a[1]+z*a[2])
      for(let k=0;k<3;k++){
        const i=f[k];next[r*3+k]=first[i];first[i]=r*3+k
        addQ(i,x,y,z,d)
      }
    }
    for(let r=0;r<total;r++){
      const f=faces[r]
      edge(f[0],f[1]);edge(f[1],f[2]);edge(f[2],f[0])
    }
    let used=0
    for(let i=0;i<count;i++)if(best[i]<Infinity)ids[used++]=i
    ids.subarray(0,used).sort((a,b)=>best[a]-best[b])
    let cuts=0
    for(let k=0;k<used&&total-2*cuts>target;k++){
      const i=ids[k],j=mate[i]
      if(locked[i]||locked[j])continue
      let common=0
      for(let h=first[i];h!==-1;h=next[h])visited[faces[(h/3)|0][(h+1)%3]]=i
      for(let h=first[j];h!==-1;h=next[h])if(visited[faces[(h/3)|0][(h+1)%3]]===i)common++
      if(common!==2)continue
      const a=points[i],b=points[j],t=lambda[i]
      const p=[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),a[2]+t*(b[2]-a[2])]
      if(!valid(i,j,p)||!valid(j,i,p))continue
      mark(i);mark(j)
      points[i]=p;points[j]=null
      for(let h=first[j];h!==-1;h=next[h])faces[(h/3)|0][h%3]=i
      cuts++
    }
    let size=0
    for(let k=0;k<total;k++){
      const f=faces[k]
      if(f[0]!==f[1]&&f[0]!==f[2]&&f[1]!==f[2])faces[size++]=f
    }
    total=size
    if(!cuts)break
  }
  faces.length=total
  const verts=[]
  first.fill(-1)
  for(const f of faces)for(let k=0;k<3;k++){
    const i=f[k]
    if(first[i]===-1){first[i]=verts.length;verts.push(points[i])}
    f[k]=first[i]
  }
  return {points:verts,faces}
}
