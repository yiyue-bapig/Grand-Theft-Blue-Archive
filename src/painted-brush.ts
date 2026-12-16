import {TAU,random,cos,sin,abs} from './math'

// A single 512-square impression of paper, washes and tapered ink. Each
// mark that crosses a side is stamped on the opposite side with the same
// seed and pressure profile, including the diagonal copy at a corner.
export function paintBrush(c:CanvasRenderingContext2D,data:Uint8Array){
  const n=c.canvas.width,r=random(240760)
  c.fillStyle='#808080'
  c.fillRect(0,0,n,n)
  function mark(radius:number,angle:number,draw:(rng:()=>number)=>void){
    const x=n*r(),y=n*r(),a=cos(angle),b=sin(angle),seed=(r()*2147483647)|0
    const x0=x+radius>n?-n:0,y0=y+radius>n?-n:0
    for(let v=y0;v<=(y<radius?n:0);v+=n)for(let u=x0;u<=(x<radius?n:0);u+=n){
      c.setTransform(a,b,-b,a,x+u,y+v)
      draw(random(seed))
    }
  }
  // Several transparent layers follow the same pools, but the second
  // layer stops short of the first tide line, with small backruns.
  for(let i=0;i<99;i++){
    const width=15+56*r(),height=24+54*r()
    const dark=r()<.54
    mark(1.44*Math.max(width,height),TAU*r(),j=>{
      const wave=j()*TAU,phase=j()*TAU
      const points=80,path=new Path2D()
      for(let t=0;t<points;t++){
        const a=TAU*t/points
        const p=.94+.132*sin(3*a+wave)+.09*cos(5*a+phase)+.063*sin(8*a+wave)+.095*(j()-.5)
        path.lineTo(width*cos(a)*p,height*sin(a)*p)
      }
      path.closePath()
      c.fillStyle=c.strokeStyle=dark?'#000':'#fff'
      c.globalAlpha=.073+.169*j()
      c.fill(path)
      c.lineWidth=1.1+2*j();c.lineJoin='round'
      c.globalAlpha=.077+.086*j();c.stroke(path)
      c.translate((j()-.5)*width*.18,(j()-.5)*height*.16)
      c.scale(.89,.913)
      c.globalAlpha=.039+.11*j();c.fill(path)
    })
  }
  c.resetTransform()
  const pools=c.getImageData(0,0,n,n).data
  c.clearRect(0,0,n,n)
  // Deposit a wide wash, release pressure into narrow tips, then pull
  // the brush dry to leave broken groups of unpainted paper fibres.
  const nib=(x:number,y:number,w:number,h:number,bend:number,p:number)=>{
    c.globalAlpha=p
    c.beginPath()
    c.moveTo(x-w*.44,y)
    c.quadraticCurveTo(x+w*.05,y-h*.076,x+w*.53,y+h*.09)
    c.bezierCurveTo(x+bend+w*.77,y+h*.26,x+bend+w*.17,y+h*.63,x,y+h)
    c.bezierCurveTo(x+bend-w*.34,y+h*.67,x+bend-w*.69,y+h*.34,x-w*.44,y)
    c.fill()
  }
  for(let i=0;i<145;i++){
    const broad=i<43,width=broad?11+22*r():4+10*r(),length=width*(1.45+2.39*r())
    const tilt=(r()-.5)*.75+(i%3===0?Math.PI:0)
    mark(length*.94+width,tilt,j=>{
      const dark=j()<.61,ink=dark?'#080808':'#fff',bend=(j()-.5)*width*.76
      c.fillStyle=ink
      nib(0,-length*.5,width,length,bend,broad?.14+.27*j():.06+.15*j())
      const count=broad?12:5
      for(let k=0;k<count;k++){
        const f=k/count-.5,t=length*(.27+.69*j())
        const x=f*width*1.5,y=length*(j()*.44-.54+f*.19)
        nib(x,y,.45+width*(.021+.084*j()),t,bend*(.67+.56*j()),.17+.49*j())
      }
      c.fillStyle=dark?'#fff':'#161616'
      const x=width*(j()-.5)*.52
      for(let k=0;k<(broad?6:2);k++){
        nib(x+(k-2.5)*1.12,length*(j()*.47-.42),.49+j()*.83,length*(.14+.47*j()),bend,.24+.49*j())
      }
    })
  }
  c.resetTransform()
  const src=c.getImageData(0,0,n,n).data
  // Wick water locally along paper fibres. The coarse displacements are
  // periodic across the sheet. The broken edge of a dry stroke stays sharp.
  const wick=Float32Array.from({length:1024},()=>r()-.5)
  const pull=(x:number,y:number)=>{
    const i=(x>>4)&31,j=((y>>4)&31)*32,a=(i+1)&31,b=(j+32)&1023
    const tx=(x&15)/16,ty=(y&15)/16
    return (wick[i+j]*(1-tx)+wick[a+j]*tx)*(1-ty)+(wick[i+b]*(1-tx)+wick[a+b]*tx)*ty
  }
  const at=(x:number,y:number)=>pools[((x&(n-1))+(y&(n-1))*n)*4]
  let total=0
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=(x+n*y)*4
    const grit=r()-.5
    const u=Math.round(x+13*pull(x,y)+4*pull(x*4,y*4)+1.8*grit)
    const v=Math.round(y+11*pull(y,x+59)+4*pull(y*4,x*4+59)+2*r()-1)
    const centre=at(u,v),bleed=(at(u,v+3)+at(u+3,v)+at(u,v-3)+at(u-3,v))*.25
    const wet=centre*.55+bleed*.45+grit*(12+.57*abs(bleed-centre))
    const pigment=wet+(src[i]-wet)*(src[i+3]/255)*(.9+.28*grit)
    data[i+3]=Math.max(0,Math.min(255,pigment))
    total+=data[i+3]
  }
  const mean=total/(n*n)
  for(let i=3;i<data.length;i+=4)data[i]=Math.max(0,Math.min(255,128+(data[i]-mean)*1.46))
}
