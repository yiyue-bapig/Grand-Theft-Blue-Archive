import type {Batch} from './geometry'
import {blend,cos,PI,sin,TAU,tint,type Pt} from './math'
import {gaussian,patch,piping} from './streetlife-curves'

// Stored in the existing paint byte. Tags 17 and 23 remain plain and
// pinstriped cloth. No colour, world height or costume ID selects a finish.
export const knitCloth=15,silkCloth=18

const apricot={cut:0,trim:0xffb678,light:0xfff4d7,deep:0xce774d,bun:0xfff8e5}
const porcelain={cut:0,trim:0xffdfb5,light:0xfff4df,deep:0xba8353,bun:0x7abdec}
export function schoolStyle(id:number){return id%2?porcelain:apricot}
export type SchoolStyle=typeof apricot

// The same enamel set appears at different scales on the hair comb,
// bow centre or charm. Its local frame follows the slant of its mounting.
export function jewel(b:Batch,[x,y,z]:Pt,r:number,col:number,tag=19){
  patch(b,10,7,col,tag,(u,v)=>{
    const a=u*TAU,t=(.002+.996*v)*PI,h=-cos(t),w=r*sin(t)
    return [x+w*sin(a),y+r*h,z+w*cos(a),tint(col,.882+.166*h+.083*sin(t))]
  },true)
}

export function ornamentPin(b:Batch,origin:Pt,yaw:number,roll:number,r:number,style:SchoolStyle){
  const {cut,trim,light,deep}=style
  if(!cut)return
  const c=cos(yaw),s=sin(yaw),cr=cos(roll),sr=sin(roll)
  const at=(u:number,v:number,h:number):Pt=>{
    const x=cr*u-sr*v,y=sr*u+cr*v
    return [origin[0]+r*(c*x+s*h),origin[1]+r*y,origin[2]+r*(-s*x+c*h)]
  }
  if(cut===3){
    // A hollow four-point knot with bevelled gilt piping and a pearl.
    for(const direction of [-1,1]){
      const points:Pt[]=[]
      for(let j=0;j<=20;j++){
        const a=TAU*j/20
        points.push(at(.73*sin(a),direction*(.15+.657*cos(a)),.15+.078*sin(2*a)))
      }
      piping(b,points,.113*r,direction<0?deep:trim,19,24)
    }
    for(let j=0;j<4;j++){
      const a=j*PI/2
      jewel(b,at(.826*sin(a),.826*cos(a),.141),.126*r,0xffd58d,3)
    }
  }else{
    // Cupped plum petals, or three longer celadon leaves around a seed.
    const plum=cut===1
    for(let j=0;j<(plum?5:3);j++){
      const a=plum?TAU*j/5:(j-1)*1.02
      const length=plum?1:j===1?1.24:1
      patch(b,6,8,trim,19,(u,v)=>{
        const t=.007+.986*v,f=u*2-1,w=sin(PI*t)
        const x=(plum?.42:.32)*f*w**(plum?.47:.887)
        const y=length*t-(plum?.142*t**5*gaussian(f/.27):.09)
        const h=.062+.154*w+.132*f*f*w+.11*t*t-.062*gaussian(f/.26)
        const dye=blend(deep,trim,.18+.76*t)
        return [...at(x*cos(a)+y*sin(a),y*cos(a)-x*sin(a),h),
          blend(dye,light,.17+.414*t*t+.112*gaussian(f/.175))]
      })
      if(!plum)piping(b,[at(0,0,.17),at(.48*sin(a),.48*cos(a),.209),at(.84*sin(a),.84*cos(a),.2)],r*.039,light,3,6,.2)
    }
  }
  jewel(b,at(0,0,.21),.266*r,0xf3b95d,3)
  jewel(b,at(-.019,.023,.372),.169*r,light)
}
