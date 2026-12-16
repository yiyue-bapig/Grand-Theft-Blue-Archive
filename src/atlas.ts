import * as T from 'three'
import {signs,signCells,signTile,type SignPacker} from './geometry'
import {lite} from './build-mode'
import {storefrontType} from './shop-lettering'

const css=(c:number)=>'#'+c.toString(16).padStart(6,'0')
export class Atlas implements SignPacker {
  readonly map=new Map<string,number>()
  readonly texture:T.CanvasTexture
  private ctx:CanvasRenderingContext2D
  private strips=0
  get cellsUsed(){return this.map.size-Math.floor(this.strips/2)}
  constructor(){
    const el=document.createElement('canvas')
    const scale=lite?0.5:1
    el.width=signs.width*signs.columns*scale;el.height=signs.height*signs.rows*scale
    this.ctx=el.getContext('2d',{alpha:true})!
    this.ctx.scale(scale,scale)
    this.texture=new T.CanvasTexture(el)
    this.texture.flipY=false
    this.texture.anisotropy=lite?4:8
  }
  strip(text:string,fg:number,bg:number){return this.slot(text,fg,bg,'plate',true)}
  slot(text:string,fg:number,bg:number,style:string,strip=false){
    const id=[text,fg,bg,style].join('|')
    if(this.map.has(id))return this.map.get(id)!
    if(this.cellsUsed>=signCells&&!(strip&&this.strips%2))throw new Error('本地招牌图集已满')
    const i=strip?signCells+this.strips++:this.map.size-this.strips
    this.map.set(id,i)
    const ctx=this.ctx
    ctx.save()
    const {x,y,h}=signTile(i)
    ctx.translate(x,y)
    if(strip)ctx.scale(1,h/signs.height)
    ctx.beginPath();ctx.rect(0,0,512,256);ctx.clip()
    if(bg>=0){ctx.fillStyle=css(bg);ctx.fillRect(0,0,512,256)}
    ctx.fillStyle=css(fg);ctx.strokeStyle=css(fg)
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round'
    const serif='"KaiTi","DFKai-SB","STKaiti","Noto Serif SC",serif'
    const sans='"Microsoft YaHei","Noto Sans SC",sans-serif'
    const seal=(x:number,y:number,r:number,n=8)=>{
      ctx.save();ctx.translate(x,y)
      ctx.lineWidth=Math.max(1,r/20)
      for(let j=0;j<n;j++){
        ctx.rotate(Math.PI*2/n)
        ctx.beginPath();ctx.moveTo(0,0)
        ctx.bezierCurveTo(-r*.4,r*.4,-r*.18,r*.8,0,r)
        ctx.bezierCurveTo(r*.18,r*.8,r*.4,r*.4,0,0);ctx.stroke()
      }
      ctx.beginPath();ctx.arc(0,0,r*.19,0,7);ctx.fill()
      ctx.restore()
    }
    if(style.startsWith('tenant/')){
      storefrontType(ctx,style.slice(7),text,css(fg),serif,sans)
    }else if(style==='seal'){
      ctx.save();ctx.translate(256,128);ctx.scale(2,1)
      ctx.lineWidth=4
      for(const r of [113,103]){ctx.beginPath();ctx.arc(0,0,r,0,7);ctx.stroke()}
      seal(0,0,97,8)
      ctx.beginPath();ctx.fillStyle=css(bg);ctx.arc(0,0,55,0,7);ctx.fill()
      ctx.fillStyle=css(fg);ctx.font='bold 84px '+serif;ctx.fillText(text,0,3)
      ctx.restore()
    }else if(style==='vertical'){
      ctx.save();ctx.translate(512,0);ctx.rotate(Math.PI/2);ctx.scale(1,2);ctx.lineWidth=3
      ctx.strokeRect(12,6,232,244)
      const step=210/text.length
      ctx.scale(1,1/text.length)
      ctx.font='bold 182px '+serif
      for(let n=0;n<text.length;n++)ctx.fillText(text[n],128,(25+step*(n+.5))*text.length,213)
      ctx.restore()
    }else if(style==='round'){
      ctx.save();ctx.translate(256,128);ctx.scale(2,1)
      ctx.lineWidth=6;ctx.beginPath();ctx.arc(0,0,116,0,7);ctx.stroke()
      ctx.font='bold 170px '+serif;ctx.fillText(text,0,4,194)
      ctx.restore()
    }else if(style==='pennant'){
      ctx.save();ctx.translate(256,128);ctx.scale(1.8,1)
      seal(0,0,107);ctx.restore()
    }else if(style==='text'){
      ctx.font='bold 202px '+serif
      ctx.fillText(text,256,131,482)
    }else if(style==='tech'){
      ctx.fillStyle=css(fg)
      ctx.fillRect(27,23,9,203)
      ctx.fillRect(49,23,3,202)
      ctx.font='bold 119px '+sans
      ctx.fillText(text,267,119,380)
      ctx.font='bold 24px Consolas'
      ctx.fillText('SH   /   W A T E R   L I N K',267,207,345)
      ctx.fillStyle='#ffdb25';ctx.fillRect(27,22,26,48)
      ctx.fillRect(454,34,32,8);ctx.fillRect(478,34,8,32)
    }else if(style==='modern'){
      ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(26,204);ctx.lineTo(488,204);ctx.stroke()
      ctx.font='bold 130px '+sans;ctx.fillText(text,256,120,455)
    }else if(style==='plate'){
      ctx.font='bold 169px '+sans;ctx.fillText(text,256,135,455)
    }else{
      ctx.lineWidth=5;ctx.strokeRect(12,12,488,232)
      ctx.lineWidth=2;ctx.strokeRect(22,23,468,210)
      for(const x of [27,485])for(const y of [26,230]){
        ctx.beginPath();ctx.arc(x,y,10,0,7);ctx.fill()
      }
      ctx.font='bold 161px '+serif
      ctx.fillText(text,256,135,424)
      ctx.lineWidth=2;ctx.strokeText(text,256,135,424)
      for(const x of [82,430]){
        ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x-40,47);ctx.lineTo(x+40,47);ctx.stroke()
      }
    }
    ctx.restore()
    this.texture.needsUpdate=true
    return i
  }
}
