import {DataTexture,LinearFilter,LinearMipmapLinearFilter,RepeatWrapping} from 'three'
import {TAU,random,cos,sin,abs,clamp} from './math'
import {paintBrush} from './painted-brush'

// Match arbor.ts in row-major order. Alternating cells carry a dense and a
// sparse spray of each species, then two pendants, a blossom and pine tips.
// Draw the whole spray on its original card, including the attachment point.
function paintSpray(c:CanvasRenderingContext2D,tile:number,channel:number){
  const cel=channel===0,ink=channel===1,wet=channel===2
  const r=random(9137*tile+127*channel+713)
  const pine=tile<=1||tile===15,bloom=tile===4||tile===5
  const maple=tile===6||tile===7,ginkgo=tile===8||tile===9
  const willow=tile===10||tile===11,dense=tile%2===0
  const stem=(x:number,y:number,u:number,v:number,w:number)=>{
    c.globalAlpha=wet?.68:.96
    c.lineWidth=w
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
  }
  // A curved, pressure-tapered stroke. The broader side is at the heel.
  const stroke=(x:number,y:number,a:number,length:number,width:number)=>{
    const dx=sin(a),dy=-cos(a),v=length*.42,bend=width*(r()-.5)
    c.globalAlpha=wet?.48+.25*r():ink?.68+.32*r():1
    c.beginPath();c.moveTo(x,y)
    c.quadraticCurveTo(x+dx*v-dy*(width+bend),y+dy*v+dx*(width+bend),x+dx*length,y+dy*length)
    c.quadraticCurveTo(x+dx*v+dy*(width-bend),y+dy*v-dx*(width-bend),x,y)
    c.fill()
  }
  // Overlapping dabs deposit a dense centre and a ragged, translucent skirt.
  const dab=(x:number,y:number,w:number,h:number,a:number,opacity:number)=>{
    c.globalAlpha=opacity
    c.beginPath();c.ellipse(x,y,w,h,a,0,TAU);c.fill()
  }
  const wash=(x:number,y:number,a:number,l:number,w:number)=>{
    const dx=sin(a)*l,dy=-cos(a)*l
    dab(x+.5*dx,y+.5*dy,w*.61,l*.59,a,.23)
    for(let j=0;j<5;j++){
      const t=.23+.146*j,u=(r()-.5)*w*.48
      dab(x+t*dx+u*cos(a),y+t*dy+u*sin(a),w*(.26+.21*r()),l*(.19+.13*r()),a+.37*r(),.3+.34*r())
    }
    if(r()>.54)dab(x+dx*1.12,y+dy*1.12,w*.12,w*.21,a,.57)
  }
  const flower=(x:number,y:number,a:number,size:number)=>{
    for(let j=0;j<5;j++){
      const t=a+TAU*j/5,dx=sin(t),dy=-cos(t)
      const l=size*(.88+.11*r())
      if(wet){
        dab(x+dx*l*.53,y+dy*l*.53,l*.47,l*.51,t,.58)
        wash(x,y,t,l,l*.66)
      }else if(ink){
        stroke(x,y,t-.16,l,l*.61)
        stroke(x,y,t+.17,l*.98,l*.69)
      }else{
        dab(x+dx*l*.56,y+dy*l*.56,l*.407,l*.49,t,1)
      }
    }
    dab(x,y,size*.27,size*.27,0,.95)
  }
  if(tile===14){flower(64,64,.24,54);return}
  if(tile===12||tile===13){
    // Unlike other cards a willow pendant is attached at the TOP.
    const strands=tile===12?4:2
    for(let j=0;j<strands;j++){
      const knot=23+(j+.5)*82/strands,phase=TAU*r(),h=103+8*r()
      const px=(t:number)=>knot+9*sin(phase+3.8*t)+4*t
      for(let k=0;k<12;k++){
        const t=k/12,x=px(t),y=4+t*h
        stem(x,y,px(t+1/12),y+h/12,1.66-.82*t)
        const a=Math.PI+(k%2?1:-1)*(.35+r()*.53),l=(1-.36*t)*(20+r()*11)
        if(wet)wash(x,y,a,l,6)
        else{
          stroke(x,y,a,l,cel?7.2:4)
          if(ink)stroke(x,y,a-.36,l*.84,3)
        }
      }
    }
    return
  }
  const leaves=(x:number,y:number,a:number,l:number)=>{
    if(bloom){flower(x,y,a,l*.58);return}
    if(wet){
      if(pine||ginkgo){
        for(let j=-1;j<=1;j++){
          const t=a+j*(pine?.89:.68)
          wash(x,y,t,l*(.71+.21*r()),l*(pine?.4:.53))
        }
      }else{
        wash(x,y,a,l,l*(willow?.34:maple?.78:.71))
        if(maple)for(const side of [-1,1])stroke(x,y,a+side*.83,l*.82,l*.37)
      }
    }else if(pine){
      // Cel tufts have solid fans. Ink fans leave daylight between the needles.
      const m=ink?4:2
      for(let j=-m;j<=m;j++){
        const q=j/m
        stroke(x,y,a+q*.98,l*(.88-.21*abs(q)+.24*r()),ink?2.02:l*.46)
      }
    }else if(maple||ginkgo){
      if(maple){
        for(let j=-2;j<=2;j++)stroke(x,y,a+j*.49,l*(1-.114*abs(j)+.13*r()),l*(ink?.145:.39))
      }else if(ink){
        for(let j=-3;j<=3;j++)stroke(x,y,a+j*.29,l*(j===0?.59:.9+.15*r()),l*.129)
      }else{
        c.globalAlpha=1;c.beginPath();c.moveTo(x,y)
        for(let j=-5;j<=5;j++){
          const t=a+j*.195,q=l*(j===0?.66:.92+.08*cos(j*3))
          c.lineTo(x+q*sin(t),y-q*cos(t))
        }
        c.fill()
      }
    }else if(ink){
      for(let j=-1;j<=1;j++)stroke(x,y,a+j*.61,l*(.77+.37*r()),willow?2.65:3.95)
    }else{
      stroke(x,y,a,l,l*(willow?.329:.916))
      stroke(x,y,a+.58,l*.77,l*(willow?.21:.524))
    }
  }
  const arms=tile===15?4:dense?8:5,phase=r()*TAU
  const spine=(t:number)=>64+12*t*sin(phase+3.7*t)
  for(let j=0;j<12;j++)stem(spine(j/12),123-j*8,spine((j+1)/12),115-j*8,2.58-j*.128)
  for(let j=0;j<=arms;j++){
    const t=.044+.799*(j+r()*.22)/arms,sign=j%2?-1:1
    const bx=spine(t),by=123-96*t
    const ex=j===arms?spine(1):clamp(bx+sign*(36+r()*9)*(1-t*t*.44),23,105)
    const ey=j===arms?24:Math.max(28,by-21-r()*18)
    const angle=Math.atan2(ex-bx,by-ey),count=j===arms?2:cel?3:4
    const bend=(r()-.5)*12
    let u=bx,v=by
    for(let i=1;i<=count;i++){
      const f=i/count,x=bx+(ex-bx)*f,y=by+(ey-by)*f+bend*sin(Math.PI*f)
      stem(u,v,x,y,1.84-.85*f)
      u=x;v=y
      const size=bloom?(dense?19:16)+r()*3:tile===15?11+r()*5:
        (dense?15:12)+r()*4+(cel?1:0)
      if(pine)leaves(x,y,angle*.53+r()*.37-.17,Math.min(size,x-3,125-x,y-3))
      else for(const side of [-1,1]){
        const a=angle+side*(.52+r()*.61)*(i===count?.57:1)
        const pad=Math.min(x,128-x,y,128-y)-3
        leaves(x,y,a,Math.min(pad,size*(i===count?1:.89)))
      }
    }
  }
}

// R = cel clumps, G = mineral ink, B = watercolor. Keep coverage unassociated
// with alpha through mip generation. A is an independent tileable brush sheet.
export function painterlyCanopy(){
  const size=512,canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const c=canvas.getContext('2d',{willReadFrequently:true})!
  c.lineCap='round'
  const data=new Uint8Array(size*size*4)
  for(let layer=0;layer<3;layer++){
    c.clearRect(0,0,size,size)
    for(let i=0;i<16;i++){
      c.save()
      c.translate((i%4)*128,(i>>2)*128)
      c.beginPath();c.rect(3,3,122,122);c.clip()
      paintSpray(c,i,layer)
      c.restore()
    }
    const mask=c.getImageData(0,0,size,size).data
    for(let i=0;i<data.length;i+=4)data[i+layer]=mask[i+3]
  }
  paintBrush(c,data)
  const texture=new DataTexture(data,size,size)
  texture.flipY=false
  texture.wrapS=texture.wrapT=RepeatWrapping
  texture.generateMipmaps=true
  texture.minFilter=LinearMipmapLinearFilter
  texture.magFilter=LinearFilter
  texture.anisotropy=2
  texture.needsUpdate=true
  return texture
}
