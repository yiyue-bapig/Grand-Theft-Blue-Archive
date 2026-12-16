import {abs,clamp,PI,TAU,cos,sin} from './math'
import {canColors,cans,dishes,flocks,plushColors,plushNames,plushPositions,prices,treasures} from './leisure-market'
import {species,scales as fishColor} from './leisure-water'
import {inks,inkColors,prismColor,scales,teaHues,teaNames} from './leisure-garden'
import {bellColors,blooms} from './leisure-studio'
import type {LeisureRound} from './leisure-rounds'

const paper='#f5fcff',gold='#ffe566',mint='#73f6de',fade='#baddf5',dark='#18375a',blue='#4e88b8',rose='#ff9b87'
const color=(v:number)=>'#'+v.toString(16).padStart(6,'0')
export class Board {
  private g:CanvasRenderingContext2D
  private sky:CanvasGradient
  private cached?:LeisureRound
  constructor(canvas:HTMLCanvasElement){
    const c=this.g=canvas.getContext('2d')!
    c.scale(3,3)
    c.lineCap=c.lineJoin='round'
    this.sky=c.createLinearGradient(0,0,337,170)
    this.sky.addColorStop(0,'#245a8a')
    this.sky.addColorStop(1,'#1c3861')
  }
  private box(x:number,y:number,w:number,h:number,c:string,k=3){
    if(w<=0||h<=0)return
    const g=this.g
    g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,k);g.fill()
  }
  private word(text:string,x:number,y:number,c=paper,size=13,weight=600){
    const g=this.g
    g.fillStyle=c;g.font=weight+' '+size+'px "Microsoft YaHei UI","Noto Sans SC",sans-serif'
    g.textAlign='center';g.textBaseline='middle';g.fillText(text,x,y)
  }
  private oval(x:number,y:number,rx:number,ry:number,c:string,rotation=0,stroke=0){
    const g=this.g
    g.fillStyle=g.strokeStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,rotation,0,TAU)
    if(stroke){g.lineWidth=stroke;g.stroke()}else g.fill()
  }
  private circle(x:number,y:number,r:number,c:string,stroke=0){this.oval(x,y,r,r,c,0,stroke)}
  private line(x:number,y:number,a:number,b:number,c:string,width=1){
    const g=this.g
    g.strokeStyle=c;g.lineWidth=width;g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke()
  }
  private cursor(x:number,y:number,rad=11,c=paper){
    this.circle(x,y,rad,dark,4);this.circle(x,y,rad,c,2)
    for(let i=0;i<4;i++){
      const a=i*PI/2
      this.line(x+(rad-3)*cos(a),y+(rad-3)*sin(a),x+(rad+5)*cos(a),y+(rad+5)*sin(a),c,2)
    }
    this.circle(x,y,1.8,c)
  }
  private gauge(value:number,lo:number,hi:number,y=140,label='力度',c=gold){
    this.word(label,35,y,fade,12)
    const x=64,w=253
    this.box(x,y-5,w,10,'#527daa',5)
    this.box(x+w*lo,y-5,w*(hi-lo),10,c,4)
    for(let i=1;i<20;i++)this.line(x+w*i/20,y-3,x+w*i/20,y+3,'#16427246')
    const a=x+clamp(value,0,1)*w
    this.box(a-3.5,y-11,7,22,dark,3);this.box(a-2,y-10,4,20,paper,2)
  }
  private waves(y:number,phase:number){
    for(let j=0;j<3;j++){
      const g=this.g
      g.beginPath();g.moveTo(-4,y)
      for(let x=-3;x<=340;x+=2)g.lineTo(x,y+j*11+(3+j)*sin(phase+j+x/19))
      g.lineTo(340,172);g.lineTo(-4,172);g.fillStyle=['#238ecd','#2270b2','#1d578f'][j];g.fill()
    }
  }
  private paperFlower(x:number,y:number,c:string,r:number){
    for(let i=0;i<5;i++){
      const a=i*TAU/5+.19
      this.oval(x+cos(a)*r*.51,y+sin(a)*r*.51,.53*r,.41*r,c,a)
    }
    this.circle(x,y,r*.22,'#b97836')
    this.circle(x-.5,y-.5,r*.14,gold)
  }
  private cards(names:string[],selected:number,seen:number,icon:(j:number,x:number,y:number)=>void,labels:string[]){
    names.forEach((name,j)=>{
      const x=63+j*105,k=j===selected
      this.box(x-48,14,96,142,k?gold:'#4b85ba',7)
      this.box(x-46,16,92,138,k?'#145d9c':dark,5)
      icon(j,x,64)
      this.word(name,x,111,k?paper:fade,14)
      this.word(labels[j],x,136,k?gold:fade,12)
      if(seen&(1<<j))this.word('✓',x+32,30,mint,15)
    })
  }
  private prize(x:number,y:number,i:number,large=false){
    const c=color(plushColors[i])
    const g=this.g
    g.save();g.translate(x,y);if(large)g.scale(1.36,1.36)
    for(const s of [-1,1]){
      if(i===0||i===4)this.oval(s*7,-10,4,9,c,s*.24)
      if(i===1)this.circle(s*9,-8,5,c)
      if(i===2)this.oval(s*8,-8,4,8,c,s*.44)
    }
    this.oval(0,1,14,12,c)
    for(const s of [-1,1]){
      this.oval(s*5,0,1.65,2.12,dark)
      this.oval(s*9,3,2.29,1.15,'#f7908b')
    }
    this.oval(0,3,i===3?5:2,i===3?2.8:1.3,i===3?'#e99422':dark)
    g.restore()
  }
  draw(r:LeisureRound,key:string){
    if(this.cached===r&&r.finished)return
    this.cached=r.finished?r:undefined
    const g=this.g,t=r.elapsed
    g.fillStyle=this.sky;g.fillRect(0,0,336,170)
    for(let y=12;y<170;y+=14)for(let x=13;x<336;x+=14){
      g.fillStyle='#c2efff21';g.fillRect(x,y,1.2,1.2)
    }
    switch(r.id){
      case 'feed':{
        const xy=(x:number,z:number)=>[168+x*67,83-(z-2.5)*52]
        for(let j=0;j<3;j++){
          const [x,y]=xy(...flocks[j]),lit=j===r.target,done=r.order.indexOf(j)<r.turn
          this.oval(x,y,44,35,lit?'#ffe54c20':'#56dbff19')
          this.oval(x,y,44,35,lit?gold:done?mint:blue,0,lit?2.4:1.2)
          for(const s of [-1,1]){
            const a=x+21*s,b=y+3*sin(t*2+j+s)+4
            this.oval(a,b,8.7,14,done?mint:'#b4c3d0',-.44*s)
            this.oval(a+2*s,b+2,6,10,done?'#409d91':'#8392aa',-.53*s)
            this.circle(a-6*s,b-9,6.7,dark);this.circle(a-6*s,b-10,6.1,done?mint:'#cfdae1')
            this.circle(a-7*s,b-12,1.53,dark);this.circle(a-11*s,b-9,2.2,'#e89b38')
          }
          if(done)this.word('✓',x,y+17,mint)
        }
        const [x,y]=xy(r.x,r.z)
        if(r.phase){
          for(let i=0;i<21;i++){
            const u=r.toss
            this.circle(168+(x-168)*u+19*cos(i*2.39)*u,170+(y-170)*u+12*sin(i*7)*u-71*u*(1-u),2.4,gold)
          }
        }else this.cursor(x,y,10.3)
        this.word('喂到 '+r.hits*2+' 只',168,148,mint,13)
        break
      }
      case 'vend':{
        this.cards(cans,r.choice,r.seen,(j,x,y)=>{
          const col=color(canColors[j])
          this.box(x-16,y-26,32,53,col,6)
          this.box(x-13,y-29,26,5,paper,3);this.box(x-13,y+24,26,4,paper,2)
          this.box(x-12,y-20,4,39,'#ffffff38',2)
          this.circle(x,y,11,'#fff3df');this.paperFlower(x,y,col,8)
        },['1 券','1 券','1 券'])
        break
      }
      case 'food':{
        this.cards(dishes,r.choice,r.seen,(j,x,y)=>{
          this.oval(x,y+6,32,23,j===2?'#b87a4a':paper)
          this.oval(x,y+2,29,18,j===0?'#ae6342':'#eee0c6')
          this.oval(x,y+1,26,15,'#d25735')
          for(let k=0;k<8;k++){
            const u=x+17*cos(k*2.39),v=y+9*sin(k*2.39)
            this.oval(u,v,j===1?7:5,j===1?4:2.11,j===1?'#ffe9b6':k%2?'#76ab71':'#f6bb64',k)
          }
          if(j===0){
            this.line(x,y-15,x+3,y+14,gold,2.2)
            for(let k=-1;k<=1;k++)this.line(x+k*11,y-18,x+k*11+3,y-28,'#f2e7c49c',2.2)
          }
        },prices.map(n=>r.trial?'免费试吃':n+' 券'))
        break
      }
      case 'kick':{
        this.box(0,111,336,13,'#236459',0)
        for(let i=0;i<19;i++)this.line(51+i*13,17,51+i*13,111,'#cee2df38')
        for(let j=0;j<8;j++)this.line(51,17+j*12,285,17+j*12,'#cee2df38')
        this.line(51,111,51,17,paper,5);this.line(51,17,285,17,paper,5);this.line(285,17,285,111,paper,5)
        const x=168+r.target*65
        this.circle(x,58,25,'#d44f41');this.circle(x,58,18,paper);this.circle(x,58,11,'#d44f41');this.circle(x,58,5,gold)
        const a=r.phase>=2?168-65*r.ballX:168+65*r.x
        const b=r.phase>=2?112-56*r.ballY:r.power?112-Math.max(.14,.14-.52+2.39*r.power**1.45)*56:58
        if(r.phase>=2){this.circle(a,b,8,paper);this.circle(a,b,3,dark)}
        else{this.line(a,15,a,114,'#8af4dd93',1.4);this.cursor(a,b,10,mint)}
        this.gauge(r.power,.61,.78,145)
        break
      }
      case 'goods':{
        const j=Math.min(2,r.turn)
        this.circle(101,87,62,'#336da6')
        this.circle(101,87,61,'#5a8987',1)
        for(let a=0;a<TAU;a+=PI/18){
          const b=a+r.angle
          this.line(101+53*sin(b),87-53*cos(b),101+59*sin(b),87-59*cos(b),fade)
        }
        if(!j){this.circle(101,87,31,mint,17);this.circle(101,87,31,'#288180',1)}
        else if(j===1){this.oval(101,93,32,19,'#b78b55');this.oval(101,76,29,6,'#e1b370');this.circle(101,69,7,gold)}
        else{this.box(73,73,56,33,'#bc573d');this.box(71,70,60,9,'#f7c367');this.circle(101,65,13,paper)}
        this.circle(101+55*sin(r.offset),87-55*cos(r.offset),6,gold)
        this.cursor(101,32,12,r.aligned?mint:paper)
        treasures.forEach((n,i)=>{
          this.word((i<r.turn?'✓　':'')+n,247,41+i*32,i===j?gold:i<j?mint:fade,i===j?16:13)
        })
        this.word(r.aligned?'藏印已显现':r.offset<0?'向右转 →':'← 向左转',247,137,r.aligned?mint:paper,13)
        break
      }
      case 'claw':{
        this.box(12,11,205,148,'#3473a8',7)
        this.box(17,16,195,138,dark,4)
        const x=115+94*r.clawX,y=84-64*r.clawY
        for(let i=0;i<5;i++){
          const [u,v]=plushPositions[i],j=(i+r.offset)%5
          const up=r.phase&&i===r.prize&&r.age>.96
          this.prize(up?x:115+94*u,up?y:84-64*v,j,!!up)
          this.circle(240,27+j*29,4,color(plushColors[j]))
          this.word(plushNames[j],273,27+j*29,(r.seen&(1<<j))?mint:paper,12)
          if(r.seen&(1<<j))this.word('✓',311,27+j*29,mint)
        }
        this.line(15,y,217,y,'#f9ead986');this.line(x,15,x,155,'#f9ead986')
        this.cursor(x,y,18-4*r.depth,gold)
        break
      }
      case 'fish':{
        this.waves(66,t*3)
        const on=r.phase===3
        const y=on?84:r.phase===2?46+5*sin(6*t)+(r.age>r.delay-.49?9*sin(18*t):0):47
        this.line(55,1,153,y,'#d1e8edb5',1)
        this.box(150,y-13,6,37,paper,3)
        this.oval(153,y+16,7,13,'#ef6452')
        this.oval(153,76,31+6*sin(t*5),5,'#b2e9ecaa',0,1.4)
        const x=135+58*sin(1.8*t)
        this.oval(x,99,18,8,r.finished&&r.landed?color(fishColor[r.kind]):'#122e3c')
        this.oval(x+19,99,4,9,'#122e3c')
        this.circle(x-11,97,1.4,mint)
        if(on)this.word('提竿！',232,40,gold,23)
        if(r.phase===4){
          this.word(Math.round(100*r.reeled)+'%',274,26,mint,19)
          this.gauge(r.strain,.27,.73,141,'拉力',r.bad>.42?rose:mint)
        }else{
          species.forEach((s,j)=>this.word((r.seen&(1<<j))?s:'— —',44+82*j,142,(r.seen&(1<<j))?mint:fade,12))
        }
        break
      }
      case 'skip':{
        this.waves(92,t*2.4)
        for(let i=0;i<6;i++)this.circle(33+i*19,25,5.2,i<r.count?gold:blue)
        this.word(r.z.toFixed(1)+' m',278,26,mint,15)
        const x=25+Math.min(283,(r.z-.39)*17.1)
        this.oval(x,95-12*r.height,10,4,paper,.19*sin(14*t))
        if(r.splashAge<.57)this.oval(25+Math.min(283,(r.splashZ-.39)*17.1),95,5+37*r.splashAge,5,paper,0,1.8)
        if(r.phase<3)this.gauge(r.power,.52,.85,142)
        else this.gauge(r.phase===4?1:r.tick,.62,1,142,'触水',r.ready?mint:gold)
        break
      }
      case 'view':{
        const target=r.target
        this.waves(87,.36*t)
        this.circle(272,41,21,'#e1ab68')
        for(let i=0;i<17;i++){
          const x=14+19*i,y=78+7*sin(i*1.8)
          this.line(x-16,89,x,y-12,'#31535a',5)
          this.line(x+16,89,x,y-12,'#31535a',5)
        }
        this.box(12,12,312,122,'#12283959',1)
        const u=168+151*target.x,v=73-144*target.y
        this.circle(u,v,12,'#ffe96a55')
        this.circle(u,v,5,gold)
        this.cursor(168+151*r.x,73-144*r.y,11,r.focused?mint:paper)
        this.word(r.focused?'已对准 · '+r.spot.name:'寻找 · '+r.spot.name,168,147,r.focused?mint:paper,14)
        break
      }
      case 'bell':{
        this.circle(103,85,66,gold,2);this.circle(103,85,55,'#ffe46155',1)
        this.circle(103,85,!r.turn?22:r.beat*66,mint,3)
        this.oval(103,78,21,24,'#bc8752');this.box(77,90,52,8,gold,4)
        this.circle(103,101,5,'#dcad5e');this.circle(103,55,4,gold)
        this.word(!r.turn?'首声':r.error<.16?'合拍':'等回声',250,62,r.error<.16?mint:paper,18)
        for(let j=0;j<4;j++)this.circle(220+20*j,98,5,j<r.hits?gold:blue)
        this.word('余韵',250,128,fade,12)
        break
      }
      case 'paint':{
        this.box(14,12,211,109,'#f8e9c9',5)
        const twig=(x:number,y:number,u:number,v:number,w:number)=>this.line(120-x*271,67-y*186,120-u*271,67-v*186,'#5d4437',w)
        twig(.355,-.231,.171,-.061,5);twig(.171,-.061,-.065,.026,4)
        twig(-.065,.026,-.257,.043,2.5);twig(-.143,.035,-.23,-.158,1.6)
        twig(-.226,.04,-.315,.12,1.8);twig(.178,-.061,.23,.121,2.6)
        twig(.129,-.04,.113,-.113,2);twig(.068,-.028,-.023,.209,2.1)
        twig(.01,.113,.116,.169,1.2);twig(-.065,.024,-.147,.139,1.5)
        blooms.forEach(([x,y],i)=>{
          const scale=i<r.turn?1:i===r.turn?r.stroke:0
          if(scale)this.paperFlower(120-x*271,67-y*186,color(inkColors[r.colors[i]??r.color]),13*scale)
          else if(i===r.turn)this.cursor(120-x*271,67-y*186,9,color(inkColors[r.color]))
        })
        inks.forEach((n,i)=>{
          this.circle(253,27+i*27,7,color(inkColors[i]))
          if(i===r.color)this.circle(253,27+i*27,10,gold,1.6)
          this.word(n,292,27+i*27,i===r.color?gold:fade)
        })
        this.gauge(r.amount,r.target-.145,r.target+.145,145,'墨量')
        break
      }
      case 'prism':{
        const colors=['#fa7453','#87ebbd','#79bdf9']
        colors.forEach((c,i)=>{
          const x=42+i*53
          if(i===r.selected)this.box(x-23,15,46,138,'#2478ad',5)
          this.word(['红','青','蓝'][i],x,33,r.selected===i?gold:fade)
          for(let j=0;j<4;j++)this.box(x-14,104-j*17,28,12,r.values[i]>j?c:'#405a66',3)
          this.word(r.values[i]+' / '+r.goal[i],x,136,r.selected===i?gold:paper,12)
        })
        this.line(184,26,184,141,blue)
        this.circle(228,71,27,color(prismColor(r.values)));this.circle(294,71,27,color(prismColor(r.goal)))
        this.word('当前',228,119,fade);this.word('目标',294,119,gold)
        break
      }
      case 'chime':{
        this.line(19,17,317,17,'#8e9d6a',5)
        for(let i=0;i<5;i++){
          const x=46+i*61+7*Math.exp(-r.strikes[i]*3)*sin(r.strikes[i]*14),y=48+7*(i%2)
          const c=color(bellColors[i])
          this.line(x,18,x,y,fade)
          this.oval(x,y,16,16,c)
          this.box(x-17,y+4,34,7,c)
          this.box(x-3,y+11,6,11,gold)
          this.word(scales[i],x,y,dark)
          this.word(['←','↑','↓','→',key][i],x,97,paper,14)
        }
        const song=r.song.length?r.song:r.last
        for(let j=0;j<8;j++){
          const current=r.phase&&r.playIndex===j+1,n=song[j]
          this.box(16+j*39,121,31,32,current?gold:'#356c9b',4)
          if(n!==undefined)this.word(scales[n],31+j*39,137,current?dark:color(bellColors[n]),14)
          else this.word('·',31+j*39,137,fade,16)
        }
        break
      }
      case 'tea':{
        if(!r.phase){
          this.cards(teaNames,r.choice,r.seen,(j,x,y)=>{
            this.oval(x,y+11,31,21,paper)
            this.oval(x,y+6,29,17,'#c1d7ca')
            this.oval(x,y+4,25,13,color(teaHues[j]))
            for(let i=0;i<3;i++)this.oval(x+9*cos(i*2.3),y+6*sin(i*1.4),6,2,'#62804c',i)
            this.line(x-6,y-18,x-4,y-26,'#c9ece8a6',2);this.line(x+3,y-14,x+7,y-24,'#c9ece8a6',2)
          },['清香','花香','蜜香'])
        }else{
          const x=70
          this.oval(x,92,46,15,'#87b5a8')
          this.oval(x,77,35,23,paper)
          this.oval(x,70,34,15,'#b5c5b4')
          this.oval(x,71,29,12,color(teaHues[r.choice]))
          for(let j=-1;j<2;j++)this.line(x+j*13,50,x+j*13+4*sin(t*5+j),27,'#c2ded0be',2.2)
          this.word(r.phase===1?'注水':r.phase===2?'候汤':'出汤',229,50,paper,19)
          this.word(r.phase===1?Math.round(r.amount*120)+' mL':(r.brew*r.time).toFixed(1)+' 秒',229,85,mint,16)
          if(r.phase===1)this.gauge(r.amount,r.target-.115,r.target+.115,140,'水量')
          else this.gauge(r.brew,.56,.78,140,'浓度')
        }
        break
      }
    }
  }
}
