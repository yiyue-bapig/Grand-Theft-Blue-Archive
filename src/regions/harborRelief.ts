import {Build,K,type Kind} from '../geometry'
import {sides} from '../craft'
import {cos,sin,TAU,tint,type Pt,type XZ} from '../math'

// Short mouldings are described in section. The back edge beds into the
// masonry, so no hidden side or coincident backing plane is needed.
export function ledge(g:Build,x:number,y:number,z:number,w:number,profile:XZ[],col:number,k:Kind){
  const p=(i:number,s:number):Pt=>[x+s*w*.5,y+profile[i][0],z+profile[i][1]]
  for(let i=1;i<profile.length;i++){
    const a=p(i-1,-1),b=p(i-1,1),c=p(i,1),d=p(i,-1)
    g.quad(a,b,c,d,col,k,[[0,0],[w,0],[w,.15],[0,.15]])
    if(i>1){
      g.tri(p(0,-1),d,a,col,k)
      g.tri(p(0,1),b,c,col,k)
    }
  }
}

// Cast lip with a true hole. The folded inner face stays dark at oblique
// angles. Use the same profile for a vertical bezel and a horizontal vent.
export function lip(g:Build,r:number,inset:number,h:number,col:number,n:number,flat=false){
  const p=(j:number,R:number,z:number):Pt=>{
    const x=R*cos(TAU*j/n),y=R*sin(TAU*j/n)
    return flat?[x,z,-y]:[x,y,z]
  }
  const inner=tint(col,.51),outer=tint(col,.82)
  for(let i=0;i<n;i++){
    g.quad(p(i,r,0),p(i+1,r,0),p(i+1,r,h),p(i,r,h),outer,K.panel)
    g.quad(p(i,r,h),p(i+1,r,h),p(i+1,inset,h),p(i,inset,h),col,K.car)
    g.quad(p(i,inset,h),p(i+1,inset,h),p(i+1,inset,0),p(i,inset,0),inner,K.panel)
  }
}

// A blind recess with tapered reveals and a dark return, used where a
// shallow metal pressing or an inset door panel meets its surround.
export function recess(g:Build,x:number,y:number,z:number,w:number,h:number,border:number,d:number,
  trim:number,back:number,k:Kind=K.panel){
  const x0=w*.5,b=x0-border,y0=y+border,t=y+h-border
  g.quad([x-b,y0,z],[x+b,y0,z],[x+b,t,z],[x-b,t,z],back,k)
  for(const s of sides){
    const v=s>0?y+h:y,u=s>0?t:y0
    g.quad([x-x0,v,z+d],[x+x0,v,z+d],[x+b,u,z],[x-b,u,z],tint(trim,s>0?.63:1.1),k)
    g.quad([x+x0*s,y,z+d],[x+b*s,y0,z],[x+b*s,t,z],[x+x0*s,y+h,z+d],trim,k)
  }
}
