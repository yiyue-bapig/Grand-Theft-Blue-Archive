import {type Build,K} from './geometry'
import {compact} from './build-mode'
import {PI,TAU,cos,sin,mix,abs,max,min,type Pt} from './math'
import type {Model} from './automobile-models'
import {plate} from './automobile-body'
import {type Car,ink,graphite,chrome,steel,alloy,optic,amber,ivory,sides,panel,disk,ring,bulb,lily} from './automobile-parts'
import {markTrim} from './vehicle-wear'

// A separate reflector, lens barrel and bright line prevent the whole light
// housing glowing when a bulb changes state.
function projector(d:Build,x:number,y:number,z:number,r:number,round:boolean){
  const n=round?24:12
  disk(d,x,y,z,r,r*.23,ink,K.rubber,n)
  ring(d,x,y,z+.001,r,r*.909,chrome,K.car,n,.003)
  ring(d,x,y,z+.004,r*.909,r*.64,0x3a495b,K.darkGlass,n,-.004)
  if(!compact)for(let j=0;j<n;j+=2){
    const pt=(a:number,h:number):Pt=>[x+r*cos(TAU*a/n)*h,y+r*sin(TAU*a/n)*h,z+.005]
    d.quad(pt(j,.761),pt(j+.82,.712),pt(j+1.04,.87),pt(j+.191,.886),j%4?steel:chrome,K.car)
  }
  disk(d,x,y,z+.005,r*.64,0,ivory,bulb.head,n)
  ring(d,x,y,z+.006,r*.593,r*.394,0x87b0c9,K.car,n,.004)
  disk(d,x,y,z+.011,r*.399,0,ivory,bulb.head,n)
  d.box(x,y+.103*r,z+.012,r*.864,.088*r,.003,ivory,K.car)
}
function beacon(d:Build,x:number,y:number){
  disk(d,x,y,.04,.15,.055,ink,K.rubber,24)
  ring(d,x,y,.041,.148,.131,steel,K.car,24,.007)
  disk(d,x,y,.044,.132,0,optic,K.darkGlass,24)
  const p=(a:number,r:number):Pt=>[x+r*cos(a),y+r*sin(a),.051]
  for(let i=0;i<24;i++){
    const a=i*TAU/24+.01,b=(i+1)*TAU/24-(i%6===5?.048:.011)
    d.quad(p(a,.117),p(a,.127),p(b,.127),p(b,.117),ivory,bulb.running)
  }
  projector(d,x,y,.052,.093,true)
  d.box(x,y-.006,.067,.218,.011,.005,ivory,bulb.running)
}

function splitLens(d:Build,s:number,x:number,y:number,head:boolean,sport:boolean,utility:boolean){
  const w=sport?.17:.182,h=sport?.047:.083
  const location=(u:number,v:number,k:number):Pt=>{
    const arc=1-.117*u*u
    return [s*(x+w*u),y+h*v*arc+(sport?.026:.008)*u,.047+k-.013*u*u]
  }
  const light=head?bulb.head:bulb.stop
  const layer=(x0:number,x1:number,l:number,r:number,z:number,t:number,col:number,kind:number,n=6)=>{
    for(let i=0;i<n;i++){
      const a=mix(x0,x1,i/n),b=mix(x0,x1,(i+1)/n)
      d.quad(location(a,l,z),location(b,l,z),location(b,r,t),location(a,r,t),col,kind)
    }
  }
  // The swept lens is recessed between two rolled, metal-edged lips.
  layer(-1,1,-1,1,-.003,-.003,head?0x25384a:0x501c2d,K.darkGlass)
  for(const u of sides){
    layer(-1,1,u*1.12,u,-.044,.003,ink,K.rubber)
    layer(-1,1,u,u*.887,.003,.004,head?alloy:0x8b3543,K.car)
    d.quad(location(u,-1,.003),location(u,1,.003),location(u,1.12,-.044),location(u,-1.12,-.044),ink,K.rubber)
  }
  layer(-.904,.94,.586,.764,.013,.016,ivory,head?bulb.running:bulb.tail)
  if(head){
    const r=sport?.029:utility?.042:.047
    for(const j of [-.51,.1]){
      const p=location(j,-.11,.004)
      projector(d,...p,r,false)
    }
    for(let i=0;i<3;i++){
      const a=.481+i*.143
      d.quad(location(a,-.591,.009),location(a+.072,-.591,.009),
        location(a+.117,.391,.009),location(a+.059,.391,.009),ivory,i===1?light:bulb.running)
    }
  }else{
    for(let i=0;i<5;i++){
      const x=-.924+.365*i
      d.quad(location(x,-.724,.003),location(x+.233,-.724,.004),
        location(x+.32,.311,.012),location(x+.09,.311,.012),ivory,light)
      d.quad(location(x+.09,.311,.012),location(x+.32,.311,.012),
        location(x+.32,.363,.006),location(x+.105,.363,.006),0xe06663,K.car)
    }
  }
  const v=sport?y-.088:y-.127
  panel(d,s*x,v,.031,.329,.049,.039,.019,ink,K.car,2)
  panel(d,s*(x+.069),v,.035,.147,.023,.008,.01,amber,s*(head?1:-1)>0?bulb.left:bulb.right,2)
  panel(d,s*(x-.074),v,.035,.113,.023,.008,.01,ivory,head?bulb.running:bulb.reverse,2)
}

function opening(d:Build,w:number,h:number,sport:boolean,offroad:boolean){
  const radius=sport?.133:offroad?.057:.093
  panel(d,0,0,.027,w,h,.039,radius,graphite,K.car)
  panel(d,0,0,.031,w-.035,h-.032,.013,radius*.83,ink,K.rubber)
  const inner=w*.5-.051
  if(offroad){
    for(let i=-3;i<=3;i++){
      const x=i*inner*.285
      d.bevel(x,-h*.386,.036,.047,h*.773,.026,steel,K.car,.01)
      d.box(x-.005,-h*.339,.051,.008,h*.678,.003,chrome,K.car)
    }
  }else if(sport){
    // Interlocked diamond grille, faceted upper edge in the cooling duct.
    const n=compact?9:12
    const mesh=(x:number,y:number):Pt=>[x,y,.034]
    const a=inner/n,b=(h*.5-.025)*.48
    for(let j=-1;j<=1;j++){
      const end=j?n-1:n
      for(let i=-end;i<end;i++){
        const x=i*a,y=j*b
        const step=((i+j)&1)?b:-b,bar=y+step
        if(abs(bar)>h*.5-.027)continue
        d.quad(mesh(x-.004,y),mesh(x+.004,y),mesh(x+a+.004,bar),mesh(x+a-.004,bar),
          step>0?graphite:alloy,K.car)
      }
    }
  }else{
    const n=compact?5:8
    for(let j=-n;j<=n;j++)d.box(j*inner/n,-.389*h,.036,.012,h*.778,.009,graphite)
    for(let j=-2;j<=2;j++){
      const y=j*.174*h
      const p=(u:number,v:number,z:number):Pt=>[u*(inner-.012*j*j),y+v,z]
      d.quad(p(-1,-.009,.04),p(1,-.009,.04),p(1,.006,.051),p(-1,.006,.051),steel,K.car)
      d.quad(p(-1,.006,.051),p(1,.006,.051),p(1,.009,.042),p(-1,.009,.042),chrome,K.car)
    }
  }
}
function trimEnd(d:Build,c:Car,dir:number,lip:number,sport:boolean,far:boolean){
  const end=markTrim(d),w=c.W-.072,h=sport?.118:.178,front=dir>0
  d.bevel(0,lip,-.016,w*2,h,.116,c.trim,K.car,.043)
  d.bevel(0,lip+.012,.043,w*1.668,.026,.052,graphite,K.rubber,.011)
  if(!far){
    // Splayed splitter with folded end plates. The return is on the same
    // breakable bumper patch as the lower lamps and plate mounts.
    for(const s of sides){
      const p=(u:number,v:number,t:number):Pt=>[s*w*u,lip+v,.049+t-.101*max(0,(u-.827)*5.473)**2]
      const edge=[.236,.573,.826,.881,.953,1]
      for(let i=1;i<edge.length;i++){
        const a=edge[i-1],b=edge[i],rise=(u:number)=>.023+.076*max(0,u-.79)*4.76
        d.quad(p(a,rise(a),.022),p(b,rise(b),.022),p(b,rise(b)+.014,.017),p(a,rise(a)+.014,.017),steel,K.car)
        d.quad(p(a,rise(a)+.014,.017),p(b,rise(b)+.014,.017),
          p(b,h+.006,-.061),p(a,h+.006,-.061),c.trim,K.car)
      }
      if(!sport){
        const x=s*w*.785
        panel(d,x,lip+.111,.064,.207,.059,.041,.019,ink,K.rubber,2)
        panel(d,x,lip+.112,.067,.158,.024,.012,.011,ivory,front?bulb.running:bulb.tail,1)
      }
      for(const u of [.354,.541])disk(d,s*u*w,lip+h*.571,.058,.016,.018,graphite,K.car,8)
    }
    plate(d,c,sport?.333:c.R>.5?1.001:.371,.069)
  }
  end(dir*2)
}

// All dynamic channels share the existing vehicle paint array. No new
// texture, light, mesh or decal is created per lamp.
export function shapedEnds(g:Build,c:Car,id:Model,far:boolean,lamps:{x:number;y:number;tail:number}){
  const {W,B,trim}=c
  const sport=id==='sports'||id==='supercar',suv=id==='suv'||id==='monster'
  const utility=id==='truck'||id==='tow'||id==='bus'
  const lip=sport?.113:id==='monster'?.724:suv?.261:.232
  for(const dir of sides){
    const head=dir>0,y=head?lamps.y:lamps.tail
    const d=g.at(0,0,B*dir,head?0:PI)
    trimEnd(d,c,dir,lip,sport,far)
    if(head){
      const w=min(lamps.x*2-.393,W-.053)
      if(far)panel(d,0,y,.032,w,sport?.101:.31,.041,.043,ink,K.rubber,1)
      else{
        if(sport){
          opening(d.at(0,.31,0),W*1.171,.18,true,false)
          panel(d,0,y,.024,w,.096,.025,.037,ink,K.rubber,3)
          for(const s of sides){
            const p=(x:number,y:number,z:number):Pt=>[s*x,y,z]
            d.quad(p(.062,y-.015,.031),p(.062,y,.039),p(.368,y+.032,.035),p(.372,y+.016,.038),steel,K.car)
            const l=W-.103
            d.quad(p(.565,.184,.046),p(l,.198,.045),p(l-.049,.37,.035),p(.672,.37,.035),ink,K.rubber)
            for(let i=0;i<3;i++){
              const h=.208+.046*i
              d.quad(p(.626+.022*i,h,.05),p(l-.025-.013*i,h,.046),p(l-.023-.013*i,h+.016,.043),
                p(.635+.022*i,h+.016,.047),i===0?steel:graphite,K.car)
            }
          }
        }else opening(d.at(0,y,0),w,.334,false,suv)
        disk(d,0,y,.057,sport?.054:.073,.027,trim,K.car,16)
        ring(d,0,y,.057,sport?.054:.073,sport?.048:.066,chrome,K.car,16,.003)
        lily(d,0,y-.012,.061,sport?.042:.055,chrome,K.car)
      }
    }else{
      d.bevel(0,y-.062,.022,lamps.x*2-.074,.125,.035,0x2d1f2a,K.darkGlass,.014)
      d.box(0,y+.009,.047,lamps.x*2-.119,.022,.019,ivory,bulb.tail)
      if(!far){
        const q=lamps.x-.209
        for(const s of sides){
          d.quad([s*.101,y-.022,.046],[s*q,y-.013,.046],[s*q,y-.035,.047],[s*.105,y-.04,.048],steel,K.car)
          if(!sport)panel(d,s*.134,y-.067,.057,.071,.009,0,.004,ivory,bulb.running,1)
        }
        disk(d,0,y,.062,.057,.025,trim,K.car,16)
        lily(d,0,y-.01,.065,.047,chrome,K.car)
      }
    }
    for(const s of sides){
      const x=s*lamps.x
      if(far){
        if(head&&suv)disk(d,x,y,.057,.136,.06,ivory,bulb.head,12)
        else{
          d.box(x,y-(sport?.024:.058),.041,.33,sport?.056:.111,.063,ink,K.rubber)
          d.box(x,y-(sport?.017:.033),.074,.287,sport?.034:.069,.009,ivory,head?bulb.head:bulb.stop)
        }
        d.box(x+s*.063,y-(sport?.082:.132),.044,.134,.024,.049,amber,s*dir>0?bulb.left:bulb.right)
        if(!head)d.box(x-s*.07,y-(sport?.082:.132),.044,.098,.024,.049,ivory,bulb.reverse)
        continue
      }
      if(head&&suv){
        beacon(d,x,y)
        panel(d,x,y-.183,.051,.184,.031,.057,.014,amber,s>0?bulb.left:bulb.right,2)
      }else splitLens(d,s,lamps.x,y,head,sport,utility)
      if(sport&&!head){
        for(const offset of [-.067,.067]){
          disk(d,x+offset,.205,.066,.059,.121,graphite,K.car,14)
          ring(d,x+offset,.205,.066,.059,.052,chrome,K.car,16,.011)
          ring(d,x+offset,.205,.077,.052,.046,steel,K.car,16,-.003)
          disk(d,x+offset,.205,.075,.046,0,ink,K.rubber,16)
        }
      }
      if(id==='suv'&&head){
        d.post(x*.812,.306,.017,.037,.317,graphite,8,K.car)
        disk(d,x,.413,.081,.066,.021,ivory,bulb.running,12)
      }
    }
    if(!far&&id==='suv'&&head)d.rod([-.625,.591,.036],[.625,.591,.036],.034,graphite,K.car)
  }
}
