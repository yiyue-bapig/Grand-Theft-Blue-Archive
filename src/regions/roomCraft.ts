import {Build,K} from '../geometry'
import {compact} from '../build-mode'
import {PI,TAU,sin,cos,type Pt} from '../math'
import {spin,sweep} from './harborForms'

// Curved bands on a floor or soffit. Two shared radii avoid the pinched
// mitres of a thin stroke on a regular polygon.
export function band(g:Build,y:number,r:number,w:number,color:number,segments=48,k:number=K.bronze,phase=0){
  const pool=g.geo.get(g.x,g.z,g.level),start=pool.count
  for(let i=0;i<segments;i++){
    const a=i*TAU/segments+phase,b=(i+1)%segments
    const dx=sin(g.yaw+a),dz=cos(g.yaw+a)
    for(const t of [r-w,r]){
      pool.point(g.x+t*dx,g.y+y,g.z+t*dz,0,1,0,color,k,t*sin(a),t*cos(a))
    }
    pool.face(start+2*i,start+2*i+1,start+2*b+1)
    pool.face(start+2*i,start+2*b+1,start+2*b)
  }
}

// Slips are stitched through the clapper. Use the existing wind phase
// per strip, keeping its top stationary even when the gust changes.
export function windBell(g:Build,celadon=false){
  const a=g.detail(1),b=g.detail(2),n=compact?12:18
  const body=celadon?0x77b7a4:0xb37640,trim=0xf3c370,ink=0x22424b
  const cord=celadon?0xa53725:0x197f77
  a.post(0,-.084,0,.085,.109,ink,8,K.bronze)
  a.post(0,-.427,0,.012,.383,cord,6,K.cloth)
  spin(a,[[.155,-.768,ink],[.194,-.803,ink],[.224,-.813,trim],[.231,-.79,trim],
    [.226,-.773],[.207,-.738],[.183,-.668],[.174,-.556],[.141,-.496],[.062,-.461],
    [.062,-.435,trim],[.037,-.392,trim],[0,-.385,trim]],body,celadon?K.enamel:K.bronze,n)
  spin(b,[[.204,-.741],[.221,-.731],[.202,-.713]],ink,K.enamel,n)
  for(let i=0;i<6;i++){
    const d=b.at(0,0,0,i*PI/3)
    d.quad([-.039,-.619,.181],[0,-.689,.192],[.039,-.619,.181],[0,-.541,.173],trim,K.bronze)
    d.tri([-.013,-.619,.186],[0,-.661,.193],[.013,-.619,.186],cord,K.enamel)
  }
  b.post(0,-.908,0,.011,.374,trim,6,K.bronze)
  b.oval(0,-.882,0,.058,.069,.058,body,K.enamel,8,4)
  b.post(0,-.995,0,.008,.085,cord,5,K.cloth)
  // Separate the paper slips from flowering vines in the shared wind pass.
  const seed=-310-Math.abs(Math.round(g.x*3+g.z))%10
  const p=(t:number,x:number):Pt=>[x+.053*t*t,-.987-.448*t,.015*sin(PI*t)+x*t*.36]
  const y=[0,.075,.85,.913,1]
  for(let i=0;i<4;i++){
    const u=y[i],v=y[i+1]
    b.quad(p(u,-.068),p(v,-.068),p(v,.068),p(u,.068),i===1||i===3?cord:trim,K.petal,
      [[seed,u],[seed,v],[seed,v],[seed,u]])
  }
}

// Bound tassel with a carved spacer and a fluted hem.
export function tassel(g:Build,length:number,col:number,accent:number){
  const n=compact?6:10
  spin(g,[[.06,-1],[.091,-.993],[.079,-.89],[.04,-.58],[.051,-.55,accent],
    [.052,-.516,accent],[.042,-.48],[.08,-.409],[.067,-.359],[.029,-.319],
    [.049,-.301,accent],[.032,-.274,accent],[.012,-.262],[.012,0]],col,K.cloth,n,length)
  if(!compact)for(let i=0;i<5;i++){
    const a=i*TAU/5
    const q=(t:number):Pt=>[(.043+.048*t)*length*cos(a),-(.55+.456*t)*length,(.043+.048*t)*length*sin(a)]
    g.rod(q(0),q(1),.005*length,accent,K.cloth,3)
  }
}

// Silk swags gathered at actual fixing points. The lining and piping
// conform to the same pleated surface all the way to each corner.
export function swag(g:Build,w:number,h:number,silk:number,thread:number,shadow:number){
  const steps=compact?12:20
  const p=(t:number,v:number):Pt=>{
    const sag=sin(t*PI)
    return [w*(t-.5),-h*(v*(.33+.57*sag)+.12*sag),.047*sag+.056*cos(t*TAU*5)*(.25+.75*v)]
  }
  for(let j=0;j<steps;j++){
    const a=j/steps,b=(j+1)/steps
    for(const [u,v,c] of [[0,.824,silk],[.824,.879,thread],[.879,1,shadow]]){
      g.quad(p(a,u),p(a,v),p(b,v),p(b,u),c,K.cloth,[[a*w,u],[a*w,v],[b*w,v],[b*w,u]])
    }
  }
  if(!compact)sweep(g.detail(3),t=>p(t,1),steps,.016,thread,K.cloth,4)
}
