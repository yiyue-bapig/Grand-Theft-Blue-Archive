import {type Breakers,type Pinball,rails} from './pastime-arcade'
import {type Pairs,type Five,tileAt} from './pastime-table'

export type Round=Pinball|Breakers|Pairs|Five
const ink='#153d65',sea='#1975bc',light='#8be5ff',sun='#ffe567',paper='#f5fcff',pink='#ff9776',mint='#63ebd0'
const sets=['梅','兰','竹','菊','荷','桂','桃','松','茶']
const colors=[sun,pink,mint,light,'#cab5ff']
const coord=(i:number)=>[24+39*(i%9),24+39*Math.floor(i/9)]

export class Table{
  private sky:CanvasGradient
  constructor(private c:CanvasRenderingContext2D){
    c.setTransform(2,0,0,2,0,0)
    this.sky=c.createLinearGradient(0,0,0,384)
    this.sky.addColorStop(0,'#185e9a')
    this.sky.addColorStop(1,'#112e52')
    c.textAlign='center';c.textBaseline='middle'
    c.lineJoin=c.lineCap='round'
  }
  private line(x:number,y:number,u:number,v:number,color:string,w:number){
    const c=this.c
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v)
    c.strokeStyle=color;c.lineWidth=w;c.stroke()
  }
  private disk(x:number,y:number,r:number,fill:string,w=0){
    const c=this.c
    c.beginPath();c.arc(x,y,r,0,Math.PI*2)
    if(w){c.strokeStyle=fill;c.lineWidth=w;c.stroke()}
    else{c.fillStyle=fill;c.fill()}
  }
  private fill(x:number,y:number,w:number,h:number,color:string|CanvasGradient,r=4){
    const c=this.c
    c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill()
  }
  private word(x:number,y:number,s:string,color=paper,size=14){
    const c=this.c
    c.fillStyle=color
    c.font='bold '+size+'px "Segoe UI","Microsoft YaHei UI",sans-serif'
    c.fillText(s,x,y)
  }
  private pin(g:Pinball){
    for(const [a,b,d,e] of rails){
      this.line(a,b,d,e,'#071d35',10);this.line(a,b,d,e,light,5)
    }
    for(let j=0;j<3;j++){
      const x=122+58*j
      this.disk(x,49,13,g.lamps[j]?sun:ink)
      this.disk(x,49,13,g.lamps[j]?paper:light,1)
      this.word(x,49,'★',g.lamps[j]?ink:light)
    }
    for(let i=0;i<3;i++){
      const b=g.bumpers[i],color=b.pulse?paper:i===g.lit?sun:i===2?mint:pink
      this.disk(b.x,b.y+4,b.r+2,'#081e35')
      if(b.pulse)this.disk(b.x,b.y,b.r+13-50*b.pulse,paper,2)
      this.disk(b.x,b.y,b.r,color)
      this.disk(b.x,b.y,b.r-6,ink,2)
      this.word(b.x,b.y,i===g.lit?'★':'◆',ink,19)
    }
    this.word(180,244,'流 星 弹 珠 台',light,16)
    this.word(180,265,g.score+' 分',paper,20)
    for(const [a,b,d,e] of g.flippers){
      this.line(a,b+3,d,e+3,'#081e35',16)
      this.line(a,b,d,e,sun,13)
      this.line(a,b-3,d,e-3,paper,2)
      this.disk(a,b,4,ink)
    }
  }
  private brick(g:Breakers){
    this.fill(7,8,346,5,light)
    this.fill(5,8,5,365,light);this.fill(350,8,5,365,light)
    for(const b of g.bricks){
      if(!b.lives)continue
      const {x,y}=b
      this.fill(x,y+3,38,18,'#102e4e')
      this.fill(x,y,38,18,colors[b.row])
      this.fill(x+3,y+2,32,3,'#ffffff94')
      if(b.lives>1)this.line(x+8,y+10,x+30,y+10,ink,3)
      if(b.bonus)this.word(x+19,y+10,b.bonus===1?'宽':'护',ink,13)
    }
    if(g.shield)this.line(15,372,345,372,mint,4)
    this.fill(g.pad-g.half,344,2*g.half,12,'#081e35',8)
    this.fill(g.pad-g.half,340,2*g.half,12,g.wide?mint:sun,8)
    this.line(g.pad-19,343,g.pad+19,343,paper,2)
  }
  private pairs(g:Pairs){
    for(let i=9;i<55;i++){
      const n=g.cells[i]
      if(!n&&g.cursor!==i)continue
      const [x,y]=tileAt(i)
      if(g.cursor===i)this.fill(x-22,y-22,44,44,sea,9)
      if(!n){this.fill(x-19,y-19,38,38,paper,8);continue}
      const color=[sea,'#14745d','#a05069'][Math.floor((n-1)/3)]
      this.fill(x-19,y-17,38,38,'#83b9cc',8)
      this.fill(x-19,y-20,38,38,g.selected===i?sun:paper,8)
      this.disk(x,y-1,16,color,1.2)
      this.word(x,y,sets[n-1],color,20)
    }
    let prev:number[]|undefined
    for(const i of g.path){
      const [x,y]=tileAt(i)
      if(prev)this.line(prev[0],prev[1],x,y,'#fb8457',4)
      this.disk(x,y,5,'#fd7847')
      prev=[x,y]
    }
  }
  private five(g:Five){
    for(let k=24;k<340;k+=39){
      this.line(k,24,k,336,'#578da5',1.4)
      this.line(24,k,336,k,'#578da5',1.4)
    }
    for(const i of [20,24,40,56,60]){
      const [x,y]=coord(i)
      this.disk(x,y,3,ink)
    }
    for(let i=0;i<81;i++)if(g.cells[i]){
      const [x,y]=coord(i),black=g.cells[i]===1
      this.disk(x,y+2,17,'#76a8b8')
      this.disk(x,y,17,black?'#17324e':paper)
      this.disk(x,y,16,black?'#355876':'#a4c1d2',1.5)
      this.disk(x-5,y-6,5,black?'#345371':'white')
      if(i===g.moves.at(-1))this.disk(x,y,4,black?sun:'#e45553')
    }
    for(const i of [g.cursor,g.hint]){
      if(i<0||g.ended)continue
      const [x,y]=coord(i)
      this.disk(x,y,18,i===g.hint?'#ec950d':sea,2.5)
    }
    if(g.winning){
      const [x,y]=coord(g.winning[0]),[a,b]=coord(g.winning[4])
      this.line(x,y,a,b,'#ff7d5e',4)
    }
  }
  paint(g:Round,paused=false){
    const c=this.c,h=c.canvas.height/2
    if(g.kind==='pin'||g.kind==='brick'){
      this.fill(0,0,360,h,this.sky,0)
      for(let y=18;y<h;y+=24)for(let x=12;x<360;x+=24)this.disk(x,y,1,'#a8e4ff33')
      if(g.kind==='pin')this.pin(g)
      else this.brick(g)
      if(g.lives>0){
        this.disk(g.x,g.y+2,8,'#0004')
        this.disk(g.x,g.y,7,paper)
        this.disk(g.x-2,g.y-2,3,light)
      }
    }else{
      this.fill(0,0,360,h,'#d8edf4',0)
      this.fill(6,6,348,348,'#eaf7f8',10)
      if(g.kind==='pairs')this.pairs(g)
      else this.five(g)
    }
    if(paused){
      this.fill(0,0,360,h,'#0e2b4da6',0)
      this.word(180,h/2,'已暂停',paper,22)
    }
  }
}
