// 16 local, seamless material recipes for the texture arrays in substrate.glsl.
// This function is also sent intact to short-lived workers. Keep it self-contained.
// UV origin is the bottom left; unlike a browser image no Y flip is required.
export function makeSurface(layer,size){
  if((size!==512&&size!==1024)||!Number.isInteger(layer)||layer<0||layer>=16)throw Error('Invalid material layer')
  const N=size*size,mask=size-1,scale=size/1024,full=size===1024,TAU=2*Math.PI
  const {min,max,abs,floor,sin,cos,sqrt}=Math
  const blank=()=>new Float32Array(N)
  const sat=x=>x<=0?0:x>=1?1:x
  const ease=x=>x*x*(3-2*x)
  const clampByte=x=>x<0?0:x>=255?255:(x+.5)|0
  const ridge=(x,w)=>{const a=max(0,1-abs(x)/w);return a*a*(3-2*a)}
  const wrapped=x=>x-floor(x+.5)
  const salt=(layer+1)*0x1d459f
  let state=0
  function seed(n){state=(salt^Math.imul(n,0x9e3779b9))>>>0}
  function rand(){
    let x=state;x^=x<<13;x^=x>>>17;x^=x<<5
    state=x
    return (x>>>0)/4294967296
  }

  // Separable periodic Catmull-Rom noise. The height field and grain remain
  // continuously differentiable at the atlas wrap, including rectangular bands.
  function cubic(a,b,c,d,u){
    return b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a)))
  }
  function field(id,bands){
    const out=blank()
    for(let k=0;k<bands.length;k+=3){
      seed(id*71+k)
      const w=bands[k],h=bands[k+1],strength=bands[k+2]
      const row=new Float32Array(w),strip=new Float32Array(size*h)
      const ox=rand(),oy=rand()
      for(let j=0;j<h;j++){
        for(let i=0;i<w;i++)row[i]=rand()*2-1
        for(let i=0,p=j*size;i<size;i++,p++){
          const u=i*w/size+ox,a=floor(u)
          strip[p]=cubic(row[(a-1+w)%w],row[a%w],row[(a+1)%w],row[(a+2)%w],u-a)
        }
      }
      for(let j=0;j<size;j++){
        const v=j*h/size+oy,b=floor(v),f=v-b
        const a0=(b-1+h)%h*size,a1=b%h*size,a2=(b+1)%h*size,a3=(b+2)%h*size
        for(let x=0,p=j*size;x<size;x++,p++)
          out[p]+=strength*cubic(strip[a0+x],strip[a1+x],strip[a2+x],strip[a3+x],f)
      }
    }
    return out
  }
  const cloud=field(1,[4,5,.89,9,11,.4,19,21,.21])
  const warp=field(2,[5,4,.72,14,13,.44,32,35,.27,77,68,.135])
  const chip=field(3,[36,39,.84,83,91,.55,161,173,.33])
  const grit=field(4,[137,137,.64,251,239,.74,419,431,full?.57:.27])
  seed(501)
  const dust=blank()
  for(let i=0;i<N;i++)dust[i]=(rand()+rand()+rand()-1.5)*(full?1:.62)
  const H=blank(),P=blank(),tint=blank(),pits=blank(),polish=blank()
  // Scatter small oriented staples, fibres, aggregate or pinholes. They can
  // pass through any of the four boundaries without a discontinuity.
  function mark(x,y,length,width,angle,lift,value,hue,hole,shine,blade=false){
    x*=size;y*=size
    const a=max(.61,length*scale),b=max(.56,width*scale),dx=cos(angle),dy=sin(angle)
    const xx=abs(dx)*a+abs(dy)*b,yy=abs(dy)*a+abs(dx)*b
    for(let j=floor(y-yy);j<=y+yy;j++)for(let i=floor(x-xx);i<=x+xx;i++){
      const u=((i-x)*dx+(j-y)*dy)/a,v=((j-y)*dx-(i-x)*dy)/b
      let q=1-u*u-v*v
      if(q<=0)continue
      const p=(j&mask)*size+(i&mask)
      q=blade?min(1,2.8*q)*(.7+.3*u):ease(q)
      H[p]+=lift*q;P[p]+=value*q;tint[p]+=hue*q;pits[p]+=hole*q;polish[p]+=shine*q
    }
  }
  // Calcite inclusions: tapering strands with short discoloured margins.
  // All distances are in reference texels, including for the small edition.
  // Keep the vein bed continuous across pieces, but interrupt floor veins
  // at the saw cuts. A dark inclusion is not a deep crack.
  function calcite(carved){
    const thread=blank(),bloom=blank(),width0=carved?2.28:2.04
    seed(carved?318:819)
    function stroke(x,y,angle,length,width,power,depth){
      const n=Math.ceil(length/(depth?5:8)),step=length/n
      let a=angle,drift=0,w=width,side=rand()<.5?-1:1
      for(let j=0;j<n;j++){
        const t=(j+.5)/n
        drift=drift*.72+(rand()-.5)*.145
        a+=drift+.18*(angle-a)+(rand()-.5)*.34
        if(rand()<.055)a+=side*(.28+.37*rand())
        const dx=cos(a),dy=sin(a),u=x+step*dx,v=y+step*dy
        w=.83*w+.17*width*(.23+1.48*rand())
        const rad=max(.7,w*(.64+.44*rand())*min(1,(1-t)*5))
        const density=power*min(1,(1-t)*6,depth?1:t*7)
        const reach=rad*3.45+1
        for(let py=floor((min(y,v)-reach)*scale);py<=(max(y,v)+reach)*scale;py++)
          for(let px=floor((min(x,u)-reach)*scale);px<=(max(x,u)+reach)*scale;px++){
            const k=(py&mask)*size+(px&mask)
            const rx=px/scale-x,ry=py/scale-y,foot=min(step,max(0,rx*dx+ry*dy))
            const lx=rx-dx*foot,ly=ry-dy*foot
            const d=sqrt(lx*lx+ly*ly)
            const sizeAt=rad*max(.53,1+.31*chip[k]+.26*grit[k])
            const core=ridge(d,sizeAt+.42/scale)*min(1,sizeAt*scale*1.29)
            const strength=density*sat(.69+.47*warp[k]+.64*chip[k]+.44*grit[k])
            thread[k]=max(thread[k],core*strength)
            bloom[k]=max(bloom[k],ridge(d,3.4*sizeAt)*strength)
          }
        if(!depth&&j>1&&t<.86&&rand()<.105){
          side=-side
          stroke(u,v,a+side*(.18+.97*rand()),min(length*.7,44+rand()*179),width*(.29+.36*rand()),power*(.39+.37*rand()),1)
        }
        x=u;y=v
      }
    }
    const lines=carved?16:14
    for(let j=0;j<lines;j++){
      const angle=(carved?-1.12:-.56)+(rand()-.5)*.78+(j%4===0?1.37:0)
      stroke((j+rand())/lines*1024,rand()*1024,angle,260+rand()*548,width0*(.56+.94*rand()),.68+.41*rand(),0)
    }
    for(let i=0;i<(carved?22:58);i++){
      stroke(rand()*1024,rand()*1024,(carved?-1.12:-.56)+rand()-.5,42+rand()*136,1+rand()*.76,.36+rand()*.32,1)
    }
    for(let i=0;i<N;i++){
      const bed=carved?1:1-.86*sat(pits[i]*3)
      const ink=bed*(thread[i]+.38*bloom[i])
      P[i]-=(carved?1.19:1.88)*ink
      H[i]-=(carved?.043:.025)*ink
      pits[i]+=.038*ink
      polish[i]-=.31*ink
      tint[i]+=.28*bloom[i]-.26*ink
    }
    // Fine, discontinuous mineral streaks and glints in the polished stone.
    seed(731)
    for(let i=0;i<3700;i++){
      const v=rand()-.52,angle=rand()*.98-(carved?1.48:1.09)
      mark(rand(),rand(),1.4+rand()**3*12,.48+.66*rand(),angle,.044*v,.85*v,.17*v,-.012*v,.27*v)
    }
  }

  // Warped, periodic Voronoi facets. Divide the squared distance difference
  // by twice the site spacing for a measured distance to the fracture.
  function fault(nx,ny,amount,lean){
    const count=nx*ny,X=new Float32Array(count),Y=new Float32Array(count),V=new Float32Array(count)
    // A one-dimensional cut through a random series gives the split planes
    // an irregular spacing while retaining the direction of the slab.
    const bands=layer===1?new Float32Array(256):null
    if(bands){
      seed(37)
      for(let j=0;j<256;j++)bands[j]=2*rand()-1
    }
    function plane(x){
      const j=floor(x)
      return bands[j&255]+(bands[(j+1)&255]-bands[j&255])*ease(x-j)
    }
    seed(27)
    for(let k=0;k<count;k++){X[k]=.12+.76*rand();Y[k]=.12+.76*rand();V[k]=rand()*2-1}
    for(let j=0,p=0;j<size;j++)for(let i=0;i<size;i++,p++){
      const x=i*nx/size+lean*j/size+amount*(warp[p]+.21*chip[p]+.04*grit[p])
      const y=j*ny/size+amount*(cloud[p]+.18*chip[p]-.046*grit[p])
      const a=floor(x),b=floor(y)
      let first=9,second=9,tone=0,ax=0,ay=0,bx=0,by=0
      for(let r=b-1;r<=b+1;r++)for(let c=a-1;c<=a+1;c++){
        // Crossing V also advances a whole number of sites in U.
        const m=((r+ny)%ny)*nx+(c-lean*floor(r/ny)+nx)%nx
        const dx=x-c-X[m],dy=y-r-Y[m],d=dx*dx+dy*dy
        if(d<first){
          second=first;bx=ax;by=ay
          first=d;ax=dx;ay=dy;tone=V[m]
        }else if(d<second){second=d;bx=dx;by=dy}
      }
      const gap=(second-first)*.5/sqrt((ax-bx)**2+(ay-by)**2+.0001)
      const cut=ridge(gap,.025+.024*sat(chip[p]+.4))
      const erode=ridge(gap,.19)
      const span=sat(gap*9)
      const face=(tone+.6*ax-.36*ay)*span
      const wet=sat(.5+.52*warp[p]+.3*grit[p])
      if(layer===1){
        // Fine split planes and sanding streaks rotate with each piece.
        const o=cloud[p],w=warp[p],m=chip[p],q=grit[p],d=dust[p]
        const az=tone*3.82,xx=ax*cos(az)+ay*sin(az)
        const fracture=sat(.35+.46*m+.25*q-.23*w)
        const seam=ridge(gap,(full?.009:.012)+.009*fracture)
        const worn=ridge(gap-.024,.022+.014*fracture)*sat(.48+.29*tone+.5*m-.14*w)
        const rake=xx*27+tone*192+.13*m+.055*q+.45*w
        const flake=plane(rake)+.59*plane(2.31*rake+.43*o)+.53*plane(.41*rake)
        const striae=flake*sat(.46+.46*w-.33*o+.26*tone+.17*m)*span
        const scuff=ridge(xx-.17,.074)*sat(.4+m+.27*q)*span
        const fleck=fracture*sat(1.8*q+.74*d-.86)
        const wash=.39*o+.23*w+.14*m
        const nick=sat(q+.58*d-.52)*ridge(gap,.056)
        P[p]=.68*face+wash+.19*q+.24*d+.39*striae+.46*scuff+.57*fleck
            +.96*worn-.53*seam-.096*erode+.61*nick
        H[p]=.6*face+.31*w+.083*m+.051*q+.034*d+.093*striae-.061*scuff
            +.066*worn-.225*seam-.061*erode-.086*nick
        tint[p]=.5*face+.24*wash-.41*w+.36*fleck+.34*worn
        pits[p]=.13*seam+.017*erode+.1*nick-.038*m-.067*q+.027*w-.046*worn
        polish[p]=.46*face+.55*o-.33*w+.51*worn+.39*scuff+.28*striae-.34*seam
      }else{
        const ledge=sin(TAU*(j/size*15+i/size*3+.34*cloud[p]+.24*warp[p]+.057*chip[p]))
        const split=ridge(ledge+.16,.24)*sat(.34+.61*warp[p])
        const deep=layer===6
        const fleck=(layer===14?.5:.175)*grit[p]+.072*dust[p]
        const fissure=(.31+.68*wet)*(erode+.73*cut)
        H[p]=1.38*face-.86*fissure+1.38*cloud[p]+.42*warp[p]+.19*chip[p]+.22*fleck-.29*split
        P[p]=.58*face+cloud[p]+.43*chip[p]-.84*fissure+fleck-.33*split+.21*ledge
        pits[p]=.73*fissure+.25*split-.19*chip[p]
        polish[p]=.27*face+.19*ledge-.55*fissure+.3*chip[p]
        tint[p]=deep?.55*cloud[p]-.35*face:.44*face+.28*warp[p]
        if(layer===14){
          const moss=ease(sat(.45+1.25*warp[p]-.73*cloud[p]+.38*chip[p]+.32*grit[p]))
          tint[p]=moss*2-1
          P[p]-=.65*moss
          H[p]+=.15*moss*grit[p]
          pits[p]+=.36*moss
        }
      }
    }
  }
  // Coursing and bevels follow the same UV pitch as fittedSurface().
  if(layer===0||layer===2||layer===13){
    const granite=layer===0,marble=layer===2
    const nx=marble?2:3,ny=marble?2:granite?2:4
    const stagger=[.141,.307,-.129,.398]
    const stone=new Float32Array(nx*ny)
    seed(7)
    for(let i=0;i<stone.length;i++)stone[i]=rand()*2-1
    const vein=marble?field(19,[7,16,.62,14,34,.31,31,58,.17,64,148,.09]):null
    for(let y=0,p=0;y<size;y++)for(let x=0;x<size;x++,p++){
      const v=y*ny/size,row=floor(v),u=x*nx/size-(layer===13?stagger[row]:0)
      const block=stone[row*nx+(floor(u)+nx)%nx]
      const edge=min(abs(wrapped(u))/nx,abs(wrapped(v))/ny)*1024
      const damage=sat(chip[p]+.39*grit[p]-.31)
      const width=marble?(full?1.67:2.53):granite?2.48+1.85*damage:6+2.4*grit[p]+5.6*damage
      const mortar=1-ease(sat((edge-width*.15)/max(1,width)))
      const lip=ridge(edge-width*1.22,width*.8)
      const slab=block*(1-mortar)
      const w=cloud[p],a=warp[p],b=chip[p],c=grit[p],d=dust[p]
      if(marble){
        const silk=vein[p],fleck=sat(.55*b+.87*c+.42*d-.52)
        const mica=ridge(w+.44*a+.28*silk+.045*b,.145)*sat(.34+.6*b)
        P[p]=.16*slab+.19*w+.13*silk+.138*a+.086*b+.087*c+.065*d+.19*fleck+.11*mica
        H[p]=.09*slab+.11*w+.037*b+.009*c+.004*d-.014*fleck
        tint[p]=.24*mica+.24*w-.23*a
        polish[p]=.34+.26*w+.13*a+.14*mica-.21*fleck
      }else if(granite){
        const dark=ridge(c+.63*d+.25*b+.71,.41)
        const quartz=sat((c+.39*b+.48*d-.38)*1.95)
        P[p]=.33*w+.21*slab+.26*b+.41*c+.62*d-.61*dark+.53*quartz
        H[p]=.29*w+.09*slab+.17*b+.066*c+.033*d-.048*dark+.018*quartz
        tint[p]=.66*quartz-.5*dark+.56*a
        polish[p]=.58*quartz-.45*dark+.3*a
      }else{
        const rub=ridge(b+.64*a+.26*c,.39)
        P[p]=.46*slab+.63*w+.41*b+.45*c+.42*d+.22*rub
        H[p]=.53*slab+.34*w+.2*b+.081*c+.032*d+.052*rub
        tint[p]=.45*a+.52*slab
        polish[p]=.51*rub+.4*slab+.21*w
      }
      P[p]+=lip*(marble?.11:.19)-mortar*(marble?.42:granite?1.03:1.5)
      H[p]+=.076*lip-mortar*(marble?.19:granite?.91:2.24)
      pits[p]=mortar*(marble?.24:1.12)+damage*.19-.074*b
      polish[p]+=.32*lip-.63*mortar
    }
  }else if(layer===1||layer===6||layer===14){
    if(layer===1){
      fault(5,4,.023,1)
      seed(617)
      for(let i=0;i<3400;i++){
        const val=rand()-.41
        mark(rand(),rand(),1.7+rand()**3*15,.69+rand()*.89,rand()*.87-.56,.061*val,1.24*val,.21*val,-.077*val,.68*val)
      }
    }
    else if(layer===6)fault(8,4,.29,1)
    else fault(11,10,.37,2)
  }else if(layer===3||layer===15||layer===4){
    // Lacquer runs along U, timber and cedar run along V. Growth contours
    // bend around an elliptical knot without a repeated sine-wave stripe.
    const lacquer=layer===3,bark=layer===4
    const f=field(41,lacquer?[5,65,.84,9,191,.46,27,372,.29]:
      bark?[51,6,.85,129,17,.56,171,32,.41]:[86,4,.84,207,10,.55,413,19,.32])
    const grain=field(42,lacquer?[6,29,.8,15,88,.67]:[38,4,.86,107,15,.47])
    const warpKnot=blank()
    seed(441)
    for(let i=0;i<(bark?8:lacquer?2:4);i++){
      const cx=rand()*size,cy=rand()*size,span=size*(.014+.018*rand()),reach=span*(1.48+1.27*rand())
      const sign=rand()<.5?1:-1
      for(let j=-Math.ceil(reach*2.4);j<=reach*2.4;j++)for(let k=-Math.ceil(span*2.4);k<=span*2.4;k++){
        const u=k/span,v=j/reach
        const len=sqrt(u*u+v*v)
        if(len>2.4)continue
        const col=(floor(cx)+(lacquer?j:k))&mask,row=(floor(cy)+(lacquer?k:j))&mask
        const p=row*size+col
        warpKnot[p]+=sign*2.2*u*ease(1-len/2.4)
        const kernel=sat(1-len+.069*grit[p]),contour=sin(len*18+.75*chip[p])
        H[p]-=kernel*(.23+.13*contour)
        P[p]-=kernel*(.57+.25*contour)
        pits[p]+=.25*kernel
      }
    }
    for(let y=0,p=0;y<size;y++)for(let x=0;x<size;x++,p++){
      const u=(lacquer?y:x)/size,v=(lacquer?x:y)/size
      const c=grit[p],g=grain[p],o=cloud[p],r=warp[p],m=chip[p]
      const phase=(bark?32:lacquer?29:44)*u+.4*sin(TAU*(u*4+v))+.62*o+.35*r+warpKnot[p]+.19*g
      const ring=sin(TAU*phase),thin=ridge(wrapped(phase),.11)
      const fibre=f[p]*.53+g*.42+.23*dust[p]
      if(bark){
        const split=sat((g+.81*f[p]+.18*m+.21*c-.35)*1.46)
        const cracks=ridge(wrapped(phase+.12*m+.059*c),.159)*sat(.53+r+.19*m)
        const crease=split+.62*cracks
        const peel=sat(.55*m+.48*f[p]-.21)*(.72+.42*c)
        H[p]+=.24*o+.4*fibre+.19*ring+.19*m+.067*c+.051*dust[p]-1.51*crease+.47*peel
        P[p]+=.43*r+.26*m+.24*c+.24*dust[p]+.37*fibre-.86*crease+.52*peel
        tint[p]=.48*o+.21*g-.42*peel
        pits[p]+=.66*crease-.2*peel
        polish[p]=-.5*crease+.47*fibre+.32*peel
      }else{
        const soft=sin(TAU*(7*u+.15*o+.16*r+.34*warpKnot[p]))
        const pore=sat((-f[p]-.32*g-.51)*2.8)
        P[p]+=.64*fibre+.31*soft+.097*ring-.35*thin-.23*pore+.31*o+.09*c+.1*dust[p]
        H[p]+=.58*fibre+.24*soft+.14*ring-.23*thin-.41*pore+.092*o+.042*c+.036*dust[p]
        tint[p]=-.29*g+.32*soft+.64*o
        pits[p]+=.4*pore+.13*thin-.16*fibre
        polish[p]=.4*g-.57*pore+.45*soft+.21*ring
      }
    }
    seed(40)
    for(let k=0;k<(bark?1350:2600);k++)
      mark(rand(),rand(),bark?7+rand()*17:2+rand()*9,.53+rand()*.77,(lacquer?0:1.571)+.063*(rand()-.5),-.19,-.33,0,.065,-.22)
  }else if(layer===5){
    // A turf bed seen through the actual lawn blades, with local currents
    // in the cut grass and a warm, partially exposed soil underlayer.
    for(let p=0;p<N;p++){
      const soil=sat(.51+.64*warp[p]+.43*cloud[p]-.32*chip[p])
      P[p]=.33*cloud[p]-.38*soil+.41*chip[p]+.47*grit[p]+.24*dust[p]
      H[p]=.34*cloud[p]-.46*soil+.28*chip[p]+.23*grit[p]+.14*dust[p]
      tint[p]=soil-.37*cloud[p]+.19*chip[p]
      pits[p]=.28*soil-.23*chip[p]
      polish[p]=.42*soil+.42*chip[p]
    }
    seed(23)
    for(let i=0;i<11600;i++){
      const x=rand(),y=rand(),p=floor(x*size)+size*floor(y*size)
      const arc=warp[p]*2.8+cloud[p]+rand()*1.5
      const seedHue=.7*rand()-.21+.25*cloud[p]
      const length=3+5*rand()
      for(let j=0;j<5;j++){
        const a=arc+(rand()-.5)*2.4,rise=length*(.42+rand()*.66)
        const hot=rand()-.28
        mark(x+cos(a)*rise/1024,y+sin(a)*rise/1024,rise,.52+.82*rand(),a,.16+.29*hot,.99*hot,seedHue,-.11,.13,true)
      }
    }
  }else if(layer===10){
    // Carved stone, broad mineral bands underneath the sharper inclusions.
    const sediment=field(119,[6,13,.92,14,37,.42,33,93,.21])
    for(let p=0;p<N;p++){
      const r=sediment[p],o=cloud[p],w=warp[p],m=chip[p],q=grit[p]
      const silk=ridge(r+.38*w+.24*o+.11*m,.21)*sat(.46-.58*o+.12*q)
      P[p]=.15*o+.18*r+.098*w+.07*m+.046*q+.041*dust[p]+.17*silk
      H[p]=.59*o+.29*r+.165*w+.09*m+.024*q+.01*dust[p]-.038*silk
      tint[p]=.27*w+.13*o-.17*silk
      pits[p]=.017*silk-.009*m
      polish[p]=.34*o+.15*silk-.26*r+.16*m
    }
  }else if(layer===9){
    const brush=field(7,[5,168,.96,19,359,.59])
    for(let p=0;p<N;p++){
      const stain=sat(.5+.74*cloud[p]+.36*warp[p]+.24*chip[p])
      const shine=brush[p]*.45-.9*stain
      P[p]=.29*warp[p]+.47*chip[p]+.26*grit[p]+.7*shine+.19*dust[p]
      H[p]=.42*cloud[p]+.16*chip[p]+.04*brush[p]+.033*grit[p]+.016*dust[p]
      tint[p]=.68*stain+.27*warp[p]
      pits[p]=.087*stain+.056*chip[p]
      polish[p]=shine+.44*warp[p]
    }
    seed(61)
    for(let i=0;i<590;i++)mark(rand(),rand(),4+rand()*32,.53+.62*rand(),(rand()-.5)*(i%8?.047:2.2),-.21,-.66,.16,.39,-1.29)
  }else{
    // Lime plaster, rolled asphalt, fair-faced concrete and fired ceramic.
    const plaster=layer===7,asphalt=layer===8,cast=layer===11
    const pass=plaster?field(14,[8,19,.76,33,62,.66,78,149,.38]):null
    for(let p=0;p<N;p++){
      const o=cloud[p],w=warp[p],m=chip[p],q=grit[p],d=dust[p]
      if(plaster){
        const drag=ridge(pass[p]+.42*w+.33*o+.057*m,.43)
        P[p]=.34*o+.18*w+.32*m+.21*drag+.47*q+.61*d
        H[p]=.53*o+.21*m+.15*drag+.16*q+.16*d
        polish[p]=.31*drag-.29*w-.29*m-.14*q
        pits[p]=-.25*m+.31*q-.36*d
        tint[p]=.14*w-.28*o
      }else if(asphalt){
        const gap=sat(-.57*q-.41*d+.11*m-.18)
        P[p]=.18*o+.22*m+.63*q+1.08*d-.41*gap
        H[p]=.21*w+.12*m+.36*q+.42*d-.27*gap
        pits[p]=gap*.42-.18*q-.13*d
        polish[p]=.3*q+.35*d-.37*m-.26*gap
        tint[p]=.45*w-.34*m
      }else if(cast){
        const water=sat(w+.5*m+.34*o)
        P[p]=.44*o+.5*w+.41*m+.37*q+.24*d-.54*water
        H[p]=.41*o+.35*w+.17*m+.074*q+.035*d-.16*water
        pits[p]=.18*water-.05*q
        tint[p]=.18*o-.24*water
        polish[p]=.42*m-.36*w+.42*water+.23*q
      }else{
        const fleck=ridge(q-.62,.26)*sat(.37+m+.3*d)
        P[p]=.32*o+.43*m+.55*q+.57*d-.63*fleck
        H[p]=.52*o+.49*m+.24*q+.21*d-.39*fleck
        pits[p]=.62*fleck-.17*m-.18*q
        tint[p]=.54*w-.26*m
        polish[p]=.24*w-.41*q+.4*fleck
      }
    }
    seed(90)
    const count=asphalt?41000:cast?2100:plaster?5200:13500
    for(let i=0;i<count;i++){
      const p=rand(),v=rand(),w=rand()
      const s=asphalt?1.02+2.56*w*w:cast?1.7+8*w**5:1.29+3*w*w
      const t=asphalt?rand()-.39:rand()-.71
      mark(p,v,s,s*(.42+rand()*.53),rand()*TAU,(cast?1.39:.61)*t,t*1.57,t*.4,-.72*t,.57*t)
    }
  }

  if(layer===2||layer===10)calcite(layer===10)
  // Local self-occlusion and slopes sampled in the same toroidal space
  // as the colour recipe. Wider taps keep flaked edges readable at distance.
  const xy=blank(),yy=blank()
  const broad=layer===6||layer===10||layer===1||layer===13
  const r=full?6:3,wide=broad?.41:.14
  let mean=0,sq=0,ox=0,oy=0,ao=0,asq=0,ro=0,rsq=0,tm=0
  for(let y=0,i=0;y<size;y++){
    const y0=size*y,u=((y+1)&mask)*size,d=((y-1)&mask)*size
    const up=((y+r)&mask)*size,dn=((y-r)&mask)*size
    for(let x=0;x<size;x++,i++){
      const a=H[y0+((x-1)&mask)],b=H[y0+((x+1)&mask)],c=H[d+x],e=H[u+x]
      const L=H[y0+((x-r)&mask)],R=H[y0+((x+r)&mask)],D=H[dn+x],U=H[up+x]
      const dx=(a-b)+wide*(L-R),dy=(c-e)+wide*(D-U)
      xy[i]=dx;yy[i]=dy
      const cavity=pits[i]+(.42*(a+b+c+e)+.58*(L+R+D+U))*.25-H[i]
      const finish=polish[i]-.53*cavity+.16*P[i]
      pits[i]=cavity;polish[i]=finish
      mean+=P[i];sq+=P[i]*P[i];tm+=tint[i]
      ox+=dx*dx;oy+=dy*dy
      ao+=cavity;asq+=cavity*cavity
      ro+=finish;rsq+=finish*finish
    }
  }
  mean/=N;tm/=N;ao/=N;ro/=N
  const sd=(ss,m)=>sqrt(max(.000001,ss/N-m*m))
  // Mean dye is neutral 128. The scene shader supplies the actual colour.
  // Each entry controls contrast, pore depth, gloss, and normal spread.
  const [pig,flat,ambient,depth,rough,spread,gx,gy,satC]=[
    [24,20,246,9,133,5,8,8,6],
    [12.5,11,220,8,116,12,8.5,9.5,5],
    [14.5,13,248,3.5,103,7,3.3,3.4,3],
    [10,8,248,3,91,5,2,2,5],
    [19,17,239,11,207,7,17,8,6],
    [13,11,222,11,196,8,13,14,11],
    [23,21,224,26,186,9,30,27,6],
    [16,13,201,12,191,6,11,10,2],
    [11,7,236,5,181,6,5,5,1.5],
    [7,6,247,9,97,24,5,4,5],
    [13,12,250,5.8,186,8,8,10,4],
    [9,8,245,10,179,5,10,11,3],
    [17,14,215,13,194,9,29,31,3],
    [14,12,236,10,184,6,10,11,6],
    [17,15,183,15,207,9,17,15,11],
    [14,12,225,14,153,7,3,4,5]
  ][layer]
  const k=(full?pig:flat)/sd(sq,mean)
  const t=(full?1:[.83,.91,.96,.82,.81,.67,.97,.7,.54,.87,.95,.83,.86,.84,.87,.83][layer])
  const xgain=gx*t/sqrt(max(.000001,ox/N)),ygain=gy*t/sqrt(max(.000001,oy/N))
  const ag=depth/sd(asq,ao),rg=spread/sd(rsq,ro)
  const minerals=new Uint8Array(N*4),normals=new Uint8Array(N*4)
  for(let i=0,p=0;i<N;i++,p+=4){
    const grey=128+max(-94,min(94,(P[i]-mean)*k))
    const tone=(tint[i]-tm)*satC
    minerals[p]=clampByte(grey+tone)
    minerals[p+1]=clampByte(grey+(layer===5?-.56:layer===14?.31:-.16)*tone)
    minerals[p+2]=clampByte(grey-(layer===14?1.68:.95)*tone)
    minerals[p+3]=max(83,clampByte(ambient-ag*(pits[i]-ao)))
    const dx=xgain*xy[i],dy=ygain*yy[i]
    const limit=124/sqrt(15376+dx*dx+dy*dy)
    normals[p]=clampByte(128+dx*limit)
    normals[p+1]=clampByte(128+dy*limit)
    normals[p+2]=max(24,min(248,clampByte(rough-(polish[i]-ro)*rg)))
    normals[p+3]=255
  }
  return {minerals,normals}
}

