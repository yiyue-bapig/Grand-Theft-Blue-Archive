import {K,type Build} from './geometry'
import {compact,lite} from './build-mode'
import type {RoofStyle} from './roofs'
import {abs,cos,sin,mix,min,max,hypot,clamp,tint,PI,TAU,type Pt} from './math'

// Segmented terracotta barrel covers. We intersect each vertical run with
// the triangulated hip and duplicate the eave only at its rolled-down lip.
// At distance the substrate uses the same centres and pitch as these ribs.
export function courses(g:Build,grid:Pt[][],base:number,width:number,rise:number,deep:number,style:RoofStyle){
  const n=grid.length-1,cols=grid[0].length-1,pitch=.299
  const main=abs(g.x)<62&&g.z>-158
  const master=main&&abs(g.x)<18&&g.z>-85
  const tier=main?2:3
  const div=lite?2:main?5:4
  const xlimit=Math.floor((width-.144)/pitch)
  // Within one cell v and u are the local barycentric weights of a
  // continuous bilinear patch, including at a clipped upper endpoint.
  function field(x:number,v:number){
    const row=min(n-1,Math.floor(v*n)),r=v*n-row
    const u=clamp((x/max(.0001,mix(base,width,v))+1)*cols*.5,0,cols)
    const i=min(cols-1,Math.floor(u)),t=u-i
    const A=grid[row],B=grid[row+1]
    return mix(mix(A[i][1],A[i+1][1],t),mix(B[i][1],B[i+1][1],t),r)
  }
  const lipColor=tint(style.edge,1.12)
  const angles=Array.from({length:div+1},(_,i)=>{
    const a=(i/div-.5)*PI
    return {x:sin(a),h:cos(a)}
  })
  const pool=g.geo.get(g.x,g.z,tier)
  const tip=g.detail(1),fine=g.detail(2)
  const start=grid[0][0][2],length=deep-start
  const centerColor=tint(style.tile,.965)
  for(let j=-xlimit;j<=xlimit;j++){
    const x=j*pitch
    const v0=clamp((abs(x)+.041-base)/(width-base),0,.999)
    const steps=max(1,Math.ceil((1-v0)*n))
    const col=tint(style.tile,1.03+.043*sin(155.31*j))
    const r=.084
    const eave=field(x,1)
    // Downward-facing cut end with a concentric fired-clay moulding.
    if(compact){
      // The roof hides the back. One fired-clay end replaces two nested
      // cylinders, keeping the same pitch, front plane and coloured rim.
      tip.tube([x,eave-.031,deep-.091],[x,eave-.031,deep+.146],.086,.105,lipColor,6,K.enamel)
    }else{
      tip.tube([x,eave-.031,deep-.091],[x,eave-.031,deep+.128],.086,.105,style.edge,8,K.enamel,false)
      tip.tube([x,eave-.031,deep+.128],[x,eave-.031,deep+.146],.109,.091,lipColor,8,K.enamel,true)
    }
    if(main){
      if(compact&&!master){
        // Glaze the exposed face on ordinary roofs. The master roof
        // keeps the raised medallion that supports its six relief lobes.
        const y=eave-.031,z=deep+.148,r=.067
        fine.quad([x+r,y,z],[x,y+r,z],[x-r,y,z],[x,y-r,z],centerColor,K.enamel)
      }else fine.tube([x,eave-.031,deep+.145],[x,eave-.031,deep+.154],.074,.067,centerColor,8,K.enamel)
      if(master){
        // Six low relief lobes folded into the centre of each tile end.
        const c=style.gold?0xbd965d:style.light
        for(let k=0;k<6;k++){
          const p=(t:number,u:number,z:number):Pt=>[x+u*sin((k+t)*PI/3),eave-.031+u*cos((k+t)*PI/3),deep+z]
          const a=p(0,0,.166),b=p(-.43,.032,.156),d=p(.43,.032,.156),t=p(0,.061,.162)
          fine.tri(a,b,t,c,K.bronze)
          fine.tri(a,t,d,tint(c,.85),K.bronze)
        }
      }
    }
    if(length<.33||v0>.95)continue
    for(let q=0;q<=steps;q++){
      const v=q===0?v0:1-(steps-q)/n
      const z=mix(start,deep,v)+(q===steps?.046:0)
      const slope=(field(x,min(1,v+.027))-field(x,max(0,v-.027)))/((min(1,v+.027)-max(0,v-.027))*length)
      const inv=1/hypot(slope,1)
      const f=(i:number)=>i/div
      for(let i=0;i<=div;i++){
        const {x:dx,h}=angles[i]
        const X=x+dx*r
        const y=field(X,v)-.011+r*h
        const nx=dx,ny=h*inv,nz=-slope*h*inv
        const id=pool.point(g.x+g.c*X+g.s*z,g.y+y,g.z-g.s*X+g.c*z,
          g.c*nx+g.s*nz,ny,g.c*nz-g.s*nx,col,K.capTile,f(i),z/.483)
        if(q>0&&i>0){
          pool.face(id-div-2,id-1,id)
          pool.face(id-div-2,id,id-div-1)
        }
      }
    }
  }
}
