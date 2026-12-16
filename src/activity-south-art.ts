// All five places use a 360 x 206 drawing surface. The host sizes the panel.
export type Ink = string|CanvasGradient
export const tau = Math.PI * 2
export const gold = '#ffe566', cream = '#fcfbef', dim = '#193658'
const shapes=new Map<string,Path2D>()
export class Paper {
  readonly canvas=document.createElement('canvas')
  readonly c=this.canvas.getContext('2d',{alpha:false})!
  constructor(stage:HTMLElement,label:string){
    const el=this.canvas
    el.width=720;el.height=412
    Object.assign(el.style,{display:'block',width:'100%',height:'100%',position:'static',pointerEvents:'none'})
    el.setAttribute('role','img');el.setAttribute('aria-label',label)
    stage.replaceChildren(el)
    this.c.setTransform(2,0,0,2,0,0)
    this.c.lineJoin='round';this.c.lineCap='round';this.c.textBaseline='middle'
  }
  gradient(x:number,y:number,x2:number,y2:number,...colors:string[]){
    const l=this.c.createLinearGradient(x,y,x2,y2)
    colors.forEach((c,i)=>l.addColorStop(i/(colors.length-1),c))
    return l
  }
  wash(...colors:string[]){
    this.box(0,0,360,206,this.gradient(0,0,0,206,...colors))
  }
  glow(x:number,y:number,r:number,c:string){
    const g=this.c.createRadialGradient(x,y,.01,x,y,r)
    g.addColorStop(0,c);g.addColorStop(1,c.slice(0,7)+'00')
    this.box(x-r,y-r,2*r,2*r,g)
  }
  box(x:number,y:number,w:number,h:number,fill:Ink,r=0,edge?:Ink,line=1){
    const c=this.c;c.beginPath()
    if(r)c.roundRect(x,y,w,h,r)
    else c.rect(x,y,w,h)
    if(fill){c.fillStyle=fill;c.fill()}
    if(edge){c.strokeStyle=edge;c.lineWidth=line;c.stroke()}
  }
  oval(x:number,y:number,w:number,h:number,color:Ink,edge?:Ink,line=1,a=0){
    const c=this.c;c.beginPath();c.ellipse(x,y,w,h,a,0,tau)
    if(color){c.fillStyle=color;c.fill()}
    if(edge){c.lineWidth=line;c.strokeStyle=edge;c.stroke()}
  }
  path(svg:string,fill:Ink,edge?:Ink,line=1){
    let p=shapes.get(svg)
    if(!p){p=new Path2D(svg);shapes.set(svg,p)}
    if(fill){this.c.fillStyle=fill;this.c.fill(p)}
    if(edge){this.c.lineWidth=line;this.c.strokeStyle=edge;this.c.stroke(p)}
  }
  rule(x:number,y:number,a:number,b:number,col:Ink,w=1){
    const c=this.c;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.lineWidth=w;c.strokeStyle=col;c.stroke()
  }
  text(s:string,x:number,y:number,sz:number,col:Ink,align:CanvasTextAlign='center',serif=false){
    const c=this.c
    c.textAlign=align;c.fillStyle=col
    c.font=serif?'700 '+sz+'px KaiTi,STKaiti,"Noto Serif SC",serif':
      '600 '+sz+'px "Segoe UI","Microsoft YaHei UI","Noto Sans SC",sans-serif'
    c.fillText(s,x,y+.4)
  }
  at(x:number,y:number,a=0,sx=1,sy=sx){
    const c=this.c
    c.save();c.translate(x,y)
    if(a)c.rotate(a)
    if(sx!==1||sy!==1)c.scale(sx,sy)
  }
  end(){this.c.restore()}
  corners(x:number,y:number,w:number,h:number,col:Ink=gold,line=2,r=7){
    for(const a of [-1,1])for(const b of [-1,1]){
      const u=x+w*a*.5,v=y+h*b*.5
      this.rule(u,v,u-r*a,v,col,line);this.rule(u,v,u,v-r*b,col,line)
    }
  }
  blossom(x:number,y:number,r:number,petal:Ink,center:Ink,a=0){
    this.at(x,y,a,r/18)
    for(let i=0;i<5;i++){
      this.path('M0 2C-14 -7 -8 -21 0 -17C8 -21 14 -7 0 2',petal)
      this.rule(0,-3,0,-10,center,.8);this.oval(0,-9.6,1.1,1.1,center)
      this.c.rotate(tau/5)
    }
    this.oval(0,0,3.1,3.1,center)
    this.end()
  }
  sparkle(x:number,y:number,age:number,col:string=gold,size=1){
    if(age<0||age>.53)return
    const f=age/.53
    this.at(x,y);this.c.globalAlpha*=1-f
    for(let i=0;i<10;i++){
      const t=i*tau/10+f*.33,r=(17+23*f+(i%3)*4)*size
      this.at(Math.cos(t)*r,Math.sin(t)*r+f*f*7,t+1.57,(1-f*.47)*size)
      this.path('M0 -5L1 0L0 3L-1 0Z',col)
      this.end()
    }
    this.oval(0,0,(15+20*f)*size,(15+20*f)*size,'',col,1.4*(1-f))
    this.end()
  }
  hills(y:number,col:string,slide=0){
    this.at(slide,y)
    this.path('M-60 9L-14 -11L8 -7L29 -21L37 -19L46 -26L71 -9L91 -16L110 -9L143 -31L146 -28L151 -32L179 -5L201 -10L221 -5L236 -15L251 -17L266 -9L278 -12L303 -29L330 -17L339 -21L377 -4L432 -11V232H-60Z',col)
    this.end()
  }
  // Classroom pictures: flower, open book, kite, sun, fish and school bell.
  subject(s:number){
    switch(s){
      case 0:
        this.blossom(0,0,16,'#e66e83','#fff0b9',.2)
        this.oval(0,0,3,3,'#ae3f64')
        break
      case 1:
        this.path('M-17 -10L0 -6L17 -10V11L0 15L-17 11Z','#2d6880')
        this.path('M-15 -12Q-7 -13 0 -9Q7 -13 15 -12V7Q6 6 0 11Q-6 6 -15 7Z','#f9ebb2','#3998ae',1.6)
        this.rule(0,-9,0,10,'#3998ae',1.3)
        for(const d of [-1,1])for(let k=-6;k<=2;k+=4)this.rule(4*d,k+1,11*d,k,'#9e8067',1.2)
        break
      case 2:
        this.path('M-4 8Q-2 10 5 11T13 17','','#457988',1.5)
        this.path('M1 -17L13 -5L-4 10L-13 -10Z','#ed9460')
        this.path('M1 -17L13 -5L-1 -7ZM-1 -7L-4 10L-13 -10Z','#558bca')
        this.path('M1 -17L-4 10M-13 -10L13 -5','',cream,1.3)
        this.path('M5 9L9 13L5 14Z','#d85d4c')
        break
      case 3:
        for(let i=0;i<10;i++){
          this.at(0,0,i*tau/10);this.rule(0,12.5,0,16,'#d98230',2);this.end()
        }
        this.oval(0,0,9.8,9.8,'#ffc549','#db8d2b',1.2)
        this.oval(-2,-3,5,3,'#ffe5a1')
        break
      case 4:
        this.path('M-5 -5Q-2 -17 8 -11L6 -5M-13 -1Q-18 -5 -18 -9L-19 8L-11 3','#377968')
        this.path('M-14 1Q-2 -16 16 0Q5 14 -14 1','#45ab91','#397969',1.4)
        this.path('M-6 2Q-9 15 3 10L1 3','#337c73')
        this.oval(8,-2,2.6,2.6,cream);this.oval(9,-2,1.35,1.35,dim)
        break
      default:
        this.oval(0,-12,3.2,3.2,'','#a86839',2)
        this.oval(0,9,4.5,4.5,'#90644b')
        this.path('M-14 7Q-9 3 -9 -3C-9 -14 9 -14 9 -3Q9 3 14 7V9H-14Z','#e7ab41','#9f6429',1.54)
        this.rule(-9,4,9,4,'#ac7323',1.4)
        this.oval(-3,-4,1.6,3.7,'#ffe5aa')
        this.path('M-14 -9L-17 -4M13 -9L16 -4','','#c28141',1.8)
    }
  }
  leaf(x:number,y:number,rot:number,length:number,width:number,color:string,vein:string,side=1){
    this.at(x,y,rot,width*side,length)
    this.path('M0 0Q-1.22 -.43 .08 -1Q.94 -.38 0 0',color)
    this.path('M0 0Q-.09 -.6 .08 -1Q.94 -.38 0 0','#052d2848')
    this.end()
    const a=Math.sin(rot),b=Math.cos(rot)
    this.rule(x,y,x+(length*.85)*a,y-(length*.85)*b,vein,width>.6?.83:.5)
  }
}
